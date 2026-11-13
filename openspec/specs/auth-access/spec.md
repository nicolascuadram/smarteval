---
module: auth-access
subsystem: access-security
version: 1.0.0
status: stable
owner_agent_role: feature-developer
criticality: high
dependencies:
  - backend/dev/schema.sql#tabla_usuario
  - backend/dev/rls_policies.sql
  - supabase/auth
---

# Capacidad: Identidad, Autenticación y Control de Roles (auth-access)

## Purpose
Gestionar el ciclo de vida de identidad y seguridad de la plataforma SmartEval, incluyendo la autenticación mediante credenciales o proveedores institucionales (OAuth), la persistencia de sesiones en cliente y servidor (SSR), el control de acceso basado en roles (RBAC: `ADMIN`, `DOCENTE`, `ESTUDIANTE`) y la autorización contextual para ayudantes de cátedra.

---

## 1. Bounded Context y Límites de Responsabilidad

### Responsabilidades Primarias
- Validar y restringir el acceso exclusivamente a usuarios con correos institucionales de la Universidad de Talca (`@utalca.cl`, `@alumnos.utalca.cl`) y administradores del sistema (`@smarteval.cl`).
- Proveer los mecanismos de inicio de sesión con correo/contraseña y flujo OAuth con Microsoft Azure AD (PKCE).
- Administrar el autoregistro de estudiantes asignando de forma inmutable el rol predeterminado `ESTUDIANTE`.
- Proveer el mecanismo exclusivo de alta de cuentas docentes por parte del rol `ADMIN`.
- Mantener la sincronización bidireccional entre la identidad en Supabase Auth (`auth.users`) y la tabla pública de perfiles (`public.tabla_usuario`), incluyendo auto-curación de perfiles sintéticos en caso de inconsistencia.
- Sincronizar la cookie de sesión `sb-access-token` para autorizar solicitudes directas y procesamiento del lado del servidor (SSR) en Astro.
- Controlar el acceso a páginas y componentes mediante el componente guardián (`AuthGuard`), evaluando roles globales y membresías contextuales como ayudante en `tabla_gestor_curso`.

### Fuera de Alcance (Non-Goals)
- No gestiona la creación ni configuración de cursos (responsabilidad de `academic-courses`).
- No administra los parámetros de evaluaciones ni calificaciones (responsabilidad de `evaluation-lifecycle`).
- No gestiona el catálogo de modelos de lenguaje ni llaves de proveedores de IA (responsabilidad de `system-admin`).

---

## 2. Contratos de Datos e Interfaces

### Tipos de Dominio (TypeScript)
```typescript
export type RolUsuario = 'ADMIN' | 'DOCENTE' | 'ESTUDIANTE';

export interface Usuario {
    id: string; // UUID v4 vinculado a auth.users.id
    nombre_completo: string;
    correo: string;
    rol: RolUsuario;
    requiere_cambio_clave?: boolean;
    created_at: string;
    updated_at: string;
}

export type AuthStatus = 'INITIALIZING' | 'AUTHENTICATED' | 'UNAUTHENTICATED';
```

### Contratos de Persistencia (PostgreSQL / Supabase)
- **Tabla:** `public.tabla_usuario`
  - `id UUID PRIMARY KEY`: Llave foránea implícita hacia `auth.users(id)`.
  - `nombre_completo VARCHAR(255) NOT NULL`: Nombre legible del usuario.
  - `correo VARCHAR(255) NOT NULL UNIQUE`: Correo institucional con restricción de formato.
  - `rol public.rol_usuario NOT NULL DEFAULT 'ESTUDIANTE'`: Enum (`ADMIN`, `DOCENTE`, `ESTUDIANTE`).
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.

### Tokens, Cookies y Cabeceras
- **Cookie de Sesión:** `sb-access-token`
  - Atributos: `Path=/`, `SameSite=Lax`, `max-age=604800` (7 días).
  - Propósito: Permitir que solicitudes SSR de Astro y descargas de binarios/PDFs viajen autenticadas.
- **Cabecera HTTP:** `Authorization: Bearer <jwt_access_token>`.
- **Query Parameter:** `?token=<jwt_access_token>` (utilizado como fallback para enlaces directos y flujos SSE).

---

## 3. Invariantes Críticas del Sistema

> [!IMPORTANT]
> Las siguientes reglas de negocio no deben ser alteradas bajo ninguna refactorización o cambio de implementación:

- **INV-AUTH-01 (Dominio Institucional y Casilla Admin):** Solo se permiten correos institucionales de la Universidad de Talca (`@utalca.cl`, `@alumnos.utalca.cl`) para estudiantes y docentes. La cuenta con rol `ADMIN` puede utilizar cualquier casilla válida bajo estándar RFC 5322.
- **INV-AUTH-02 (Rol Docente Restringido):** La interfaz pública de autoregistro solo puede crear usuarios con rol `ESTUDIANTE`. Las cuentas con rol `DOCENTE` solo pueden ser dadas de alta por un usuario autenticado con rol `ADMIN` a través de `AuthService.registerDocente`, forzando el dominio `@utalca.cl`.
- **INV-AUTH-03 (Autorización Contextual de Ayudante):** Cuando un usuario con rol `ESTUDIANTE` intenta acceder a una vista de curso docente protegida por `AuthGuard`, se consulta si existe un registro en `tabla_gestor_curso` con `ref_curso = courseId` y `ref_usuario = user.id`. De existir, se le concede acceso inmediato sin elevar su rol global.
- **INV-AUTH-04 (Auto-Curación de Perfil Sintético):** Si un usuario tiene sesión válida en `auth.users` pero no posee registro correspondiente en `public.tabla_usuario`, el sistema construye un perfil sintético en memoria para no interrumpir la navegación e inicia en segundo plano un `insert` correctivo en `tabla_usuario`.
- **INV-AUTH-05 (Longitud y Políticas de Contraseña):** Toda contraseña nueva o actualización estándar exige un mínimo de 6 caracteres. Para el rol `ADMIN`, el onboarding exige una contraseña robusta de al menos 12 caracteres (con mayúsculas, minúsculas, dígitos y caracteres especiales).
- **INV-AUTH-06 (Restricción de Landing para Estudiantes):** Los usuarios autenticados con rol `ESTUDIANTE` tienen restringido el acceso a la landing pública (`/`); cualquier intento de navegación hacia la raíz redirige automáticamente tanto en servidor (SSR) como en cliente a su vista de inicio `/estudiante`, salvo que cierren sesión.

---

## 4. Diagramas de Flujo y Estados

### Máquina de Estados del Cliente (`authStore`)
```mermaid
stateDiagram-v2
    [*] --> INITIALIZING
    INITIALIZING --> AUTHENTICATED: Sesión y perfil válidos encontrados
    INITIALIZING --> UNAUTHENTICATED: Sin sesión o token expirado
    AUTHENTICATED --> UNAUTHENTICATED: Evento SIGNED_OUT o expiración de token
    UNAUTHENTICATED --> AUTHENTICATED: Evento SIGNED_IN o carga exitosa de credenciales
    AUTHENTICATED --> [*]: Cierre de ventana
    UNAUTHENTICATED --> [*]: Cierre de ventana
```

### Flujo de Autorización en Guardián de Rutas (`AuthGuard`)
```mermaid
flowchart TD
    Start["Usuario ingresa a ruta protegida"] --> CheckSession{"¿Existe sesión activa en authStore?"}
    CheckSession -- "No / UNAUTHENTICATED" --> RedirectLogin["Redirigir a /auth?redirect=..."]
    CheckSession -- "Sí / AUTHENTICATED" --> CheckDirectRole{"¿El rol del usuario está en allowedRoles?"}
    CheckDirectRole -- "Sí" --> AllowAccess["Permitir Renderizado de la Vista"]
    CheckDirectRole -- "No" --> CheckAyudante{"¿Es ESTUDIANTE y la ruta provee courseId?"}
    CheckAyudante -- "No" --> RedirectHome["Redirigir a ruta home del rol (getHomeRouteByRole)"]
    CheckAyudante -- "Sí" --> QueryGestor["Consultar tabla_gestor_curso para ref_curso y user.id"]
    QueryGestor --> IsAyudante{"¿Registrado como gestor?"}
    IsAyudante -- "Sí" --> AllowAccess
    IsAyudante -- "No" --> RedirectHome
```

---

## Requirements

### Requirement: Validación de Dominio Institucional
El sistema DEBE (SHALL) validar rigurosamente que las direcciones de correo de estudiantes y docentes pertenezcan a la Universidad de Talca (`@utalca.cl`, `@alumnos.utalca.cl`) antes de procesar su acceso, mientras que para la administración del sistema DEBE validar de forma separada que la casilla cumpla el formato RFC 5322 permitiendo cualquier dominio.

#### Scenario: Intento de autenticación con correo comercial no autorizado
- **WHEN** un usuario intenta iniciar sesión o registrarse en los flujos generales de estudiantes o docentes con un correo comercial no institucional como `usuario@gmail.com` o `test@yahoo.com`
- **THEN** el sistema rechaza la operación inmediatamente mediante `isInstitutionalEmail` lanzando un error explicativo sin consultar la base de datos de autenticación.

#### Scenario: Autenticación con correo institucional válido
- **WHEN** un estudiante o docente ingresa con un correo que finaliza en `@utalca.cl` o `@alumnos.utalca.cl`
- **THEN** el sistema valida el dominio mediante `isInstitutionalEmail` y procede a validar las credenciales contra el servicio de Supabase Auth.

#### Scenario: Autenticación de administrador con casilla de cualquier dominio
- **WHEN** un usuario intenta autenticarse en el panel administrativo y su correo cumple el formato estándar RFC 5322 mediante el validador `isAdminEmailValid`
- **THEN** el sistema aprueba la verificación de formato y procede a comprobar las credenciales en Supabase Auth con independencia del dominio de la casilla.

#### Scenario: Recuperación de contraseña para cuenta de administrador con dominio no institucional
- **WHEN** un usuario solicita recuperar su contraseña en `/auth` ingresando un correo que no pertenece a los dominios institucionales (`@utalca.cl` o `@alumnos.utalca.cl`)
- **THEN** el sistema consulta la base de datos mediante `AuthService.getAdminEmail()` para verificar si el correo coincide exactamente con la cuenta activa de rol `ADMIN`; de coincidir, despacha el enlace de recuperación mediante `AuthService.resetPassword`, y en caso contrario rechaza la solicitud exigiendo un correo institucional.

---

### Requirement: Autoregistro Público de Estudiantes
Cualquier estudiante con correo institucional DEBE (SHALL) poder registrarse en la plataforma de forma autónoma, garantizando que el rol asignado sea exclusivamente `ESTUDIANTE` y que la contraseña cumpla con las políticas estrictas de seguridad (mínimo 12 caracteres, mayúscula, minúscula, número y símbolo).

#### Scenario: Registro exitoso desde el formulario público
- **WHEN** un usuario completa el formulario de registro con un correo institucional válido y una contraseña de al menos 12 caracteres que satisface los 5 criterios de complejidad
- **THEN** se crea el usuario en Supabase Auth con metadatos `{ rol: 'ESTUDIANTE' }` y se envía el enlace de confirmación a su correo.

#### Scenario: Rechazo de autoregistro ante contraseña débil o incompleta
- **WHEN** un usuario intenta registrarse con una contraseña de menos de 12 caracteres o que carece de variedad requerida (mayúsculas, minúsculas, números o caracteres especiales)
- **THEN** el sistema bloquea el envío, emite un mensaje de error mediante el componente de feedback indicando los criterios de seguridad requeridos y `AuthService.signUp` rechaza la operación si es invocada directamente.

### Requirement: Alta Administrativa de Docentes
El registro y acceso con facultades docentes DEBE (SHALL) requerir autorización previa del administrador mediante inclusión en la lista blanca de correos institucionales `@utalca.cl`, permitiendo al docente autorregistrarse de forma autónoma con credenciales propias o mediante acceso institucional OAuth de Microsoft y utilizar el servicio de recuperación de contraseña.

#### Scenario: Administrador registra un nuevo docente
- **WHEN** un usuario con rol `ADMIN` ingresa un correo institucional `@utalca.cl` en la lista blanca de docentes autorizados
- **THEN** el sistema registra el correo en `tabla_docente_autorizado` habilitando al docente para crear su cuenta autónomamente con rol `DOCENTE`.

#### Scenario: Intento de registrar un docente con dominio no docente
- **WHEN** el administrador o un usuario intenta registrar o autorizar un docente con dominio `@alumnos.utalca.cl` o `@smarteval.cl`
- **THEN** la operación es rechazada indicando que los docentes deben pertenecer exclusivamente al dominio `@utalca.cl`.

#### Scenario: Autorregistro exitoso de docente presente en lista blanca
- **WHEN** un docente cuyo correo `@utalca.cl` fue previamente autorizado en la lista blanca se registra con correo y contraseña propia o ingresa vía Microsoft OAuth
- **THEN** el sistema completa el registro, asigna el rol `DOCENTE` en `tabla_usuario` y redirige al usuario a su portal docente tras la confirmación.

#### Scenario: Rechazo de registro o acceso para correo docente no autorizado
- **WHEN** un usuario con correo `@utalca.cl` intenta registrarse o iniciar sesión sin haber sido incluido previamente en la lista blanca por el administrador
- **THEN** la operación es rechazada con un mensaje de acceso denegado indicando que el correo no está habilitado como docente por la administración.

#### Scenario: Restablecimiento de contraseña para cuentas docentes
- **WHEN** un docente registrado solicita la recuperación de su contraseña a través de su correo institucional `@utalca.cl`
- **THEN** el sistema despacha el correo con el enlace de recuperación y permite al docente actualizar su contraseña a través de `ResetPasswordForm`.

### Requirement: Protección de Rutas por Rol (RBAC)
Las vistas del sistema DEBEN (SHALL) estar segmentadas y protegidas según los privilegios del rol del usuario autenticado, interceptando de forma prioritaria a los administradores que tengan pendiente su configuración inicial de seguridad.

#### Scenario: Usuario no autenticado intenta acceder a panel docente
- **WHEN** una petición no autenticada solicita la ruta `/docente/cursos`
- **THEN** el sistema redirige al usuario hacia `/auth?redirect=%2Fdocente%2Fcursos`.

#### Scenario: Estudiante intenta acceder a panel administrativo
- **WHEN** un usuario con rol `ESTUDIANTE` accede a la ruta `/admin/configuracion-ia`
- **THEN** el guardia de seguridad bloquea el acceso y lo redirige automáticamente a su portal en `/estudiante`.

#### Scenario: Administrador con cambio de clave pendiente intenta acceder al panel administrativo
- **WHEN** un usuario con rol `ADMIN` y `requiere_cambio_clave === true` intenta acceder a cualquier ruta operativa `/admin/*` que no sea `/admin/onboarding`
- **THEN** el guardia de seguridad `AuthGuard` bloquea el acceso al panel operativo y redirige forzosamente hacia `/admin/onboarding`.

---

### Requirement: Precondición Operativa de Cuenta de Administrador
El sistema DEBE (SHALL) verificar que exista al menos una cuenta con rol `ADMIN` en la base de datos antes de permitir el inicio de los entornos de ejecución (`dev`, `prod`, `tunnel`), interrumpiendo el arranque y orientando al usuario a ejecutar `pnpm run init-admin` si no se detecta ninguna cuenta administrativa.

#### Scenario: Intento de inicio de entorno sin cuenta administradora inicializada
- **WHEN** el usuario ejecuta `pnpm run dev`, `pnpm run prod` o `pnpm run tunnel` y no existe ningún registro con `rol = 'ADMIN'` en `tabla_usuario`
- **THEN** el script pre-vuelo aborta el proceso inmediatamente con código de salida 1 e imprime un mensaje indicando que debe configurarse `ADMIN_EMAIL` en `.env` y ejecutarse `pnpm run init-admin`.

#### Scenario: Inicio de entorno exitoso con cuenta administradora existente
- **WHEN** el usuario ejecuta un comando de entorno y se detecta al menos un administrador en `tabla_usuario`
- **THEN** la verificación pre-vuelo es satisfactoria y el comando continúa con el levantamiento de los servicios y contenedores.

---

### Requirement: Onboarding Obligatorio y Validación de Correo para Administrador
El sistema DEBE (SHALL) exigir a todo usuario con rol `ADMIN` que posea la bandera `requiere_cambio_clave = true` completar un proceso de validación en dos pasos antes de habilitar su acceso al panel de administración: verificación de posesión de la casilla de correo mediante enlace transaccional y establecimiento obligatorio de una contraseña robusta de al menos 12 caracteres.

#### Scenario: Administrador en primer acceso intenta navegar fuera de la vista de onboarding
- **WHEN** un administrador con `requiere_cambio_clave = true` intenta ingresar directamente a `/admin/docentes` o interactuar con el sidebar administrativo
- **THEN** el sistema no renderiza el layout administrativo y lo mantiene confinado en `/admin/onboarding`.

#### Scenario: Envío de enlace de validación a la casilla de correo del administrador (Paso 1)
- **WHEN** el administrador pulsa "Enviar Correo de Verificación" en el Paso 1 de `/admin/onboarding`
- **THEN** el sistema genera y despacha un correo transaccional de verificación con un enlace seguro direccionado a `/admin/onboarding?step=2`, presentando un estado de espera y confirmación visual de envío.

#### Scenario: Verificación criptográfica de enlace y asignación de contraseña segura (Paso 2)
- **WHEN** el administrador accede mediante el enlace recibido en su correo hacia el Paso 2 de onboarding e introduce una contraseña de al menos 12 caracteres que cumple las políticas de complejidad (mayúsculas, minúsculas, números y símbolos)
- **THEN** el sistema actualiza la contraseña en Supabase Auth, cambia `requiere_cambio_clave = false` en `tabla_usuario` mediante función segura y redirige al administrador a su dashboard principal `/admin/docentes`.

#### Scenario: Rechazo de contraseña con longitud insuficiente o baja complejidad
- **WHEN** el administrador ingresa una contraseña con menos de 12 caracteres o que carezca de variedad de caracteres en el formulario del Paso 2
- **THEN** el sistema rechaza el envío, resalta los criterios de seguridad no cumplidos en tiempo real e impide la desactivación del flag `requiere_cambio_clave`.

---

### Requirement: Autorización Contextual para Ayudantes de Curso
Los estudiantes designados como ayudantes en un curso específico DEBEN (SHALL) poder acceder a las herramientas docentes de ese curso.

#### Scenario: Estudiante ayudante accede a un curso donde está asignado
- **WHEN** un usuario con rol `ESTUDIANTE` ingresa a `/docente/curso/[id_curso]/evaluaciones` y existe un registro coincidente en `tabla_gestor_curso`
- **THEN** el `AuthGuard` valida positivamente la autorización contextual y permite el acceso completo al curso.

#### Scenario: Estudiante accede a un curso docente donde no es ayudante
- **WHEN** un estudiante ingresa a una ruta de curso docente en el que no está registrado como ayudante
- **THEN** el acceso es denegado y se redirige al estudiante a su panel `/estudiante`.

---

### Requirement: Sincronización de Sesión SSR mediante Cookies
El estado de la sesión cliente DEBE (SHALL) propagarse al servidor para permitir que Astro SSR resuelva rutas protegidas sin parpadeo de contenido.

#### Scenario: Cambio de estado de autenticación a activo
- **WHEN** el cliente recibe el evento `SIGNED_IN` o `TOKEN_REFRESHED` de Supabase
- **THEN** se escribe la cookie `sb-access-token` con tiempo de expiración equivalente y atributos `SameSite=Lax`.

#### Scenario: Cierre de sesión voluntario o expiración
- **WHEN** se dispara la acción `signOut` o el evento `SIGNED_OUT`
- **THEN** se destruye la cookie `sb-access-token`, se limpia el `authStore` y se redirige a `/auth`.

---

### Requirement: Restricción de Landing y Redireccionamiento de Sesión Estudiantil
El sistema DEBE (SHALL) validar la sesión del usuario al acceder a la raíz (`/`), impidiendo que usuarios autenticados con rol `ESTUDIANTE` visualicen la landing pública y redirigiéndolos de forma automática tanto en servidor (SSR) como en cliente a su vista de inicio `/estudiante`.

#### Scenario: Acceso de estudiante a la landing redirige a su portal
- **WHEN** un estudiante con sesión activa intenta acceder a la ruta `/`
- **THEN** el sistema intercepta la solicitud en servidor o cliente y lo redirige inmediatamente a `/estudiante`.

#### Scenario: Redirección post-autenticación nunca envía a la landing
- **WHEN** un estudiante completa el inicio de sesión
- **THEN** el sistema lo redirige a su vista `/estudiante` o al recurso específico solicitado, omitiendo cualquier parámetro que intente regresarlo a `/` o `/auth`.

---

### Requirement: Estandarización y Validación Estricta de Contraseñas
Todo flujo de creación o actualización de contraseñas en el sistema DEBE (SHALL) exigir el cumplimiento simultáneo de 5 reglas de seguridad: mínimo 12 caracteres, mayúscula, minúscula, número y símbolo especial, tanto en la interfaz de usuario como en la capa de servicios.

#### Scenario: Restablecimiento de contraseña exitoso con contraseña robusta
- **WHEN** un usuario en `/auth/reset-password` introduce una contraseña que satisface los 5 criterios y confirma su coincidencia exacta
- **THEN** el sistema habilita el botón de acción, invoca exitosamente `AuthService.updatePassword` y notifica al usuario del cambio completado.

#### Scenario: Bloqueo de restablecimiento ante contraseña débil
- **WHEN** un usuario en `/auth/reset-password` introduce una contraseña de menos de 12 caracteres o carente de alguno de los 4 grupos de caracteres obligatorios
- **THEN** el botón de envío se mantiene deshabilitado, la interfaz muestra el estado incompleto de los requisitos en la lista de verificación y `AuthService.updatePassword` rechaza la solicitud arrojando un error descriptivo si se invoca.

#### Scenario: Consistencia de validación entre cliente y servicio
- **WHEN** cualquier llamada a `AuthService.signUp`, `AuthService.updatePassword` o `AuthService.registerDocente` recibe una contraseña que no cumple los 5 criterios
- **THEN** el método de servicio arroja inmediatamente una excepción explicativa sin delegar la solicitud a Supabase Auth.

## 6. Hallazgos de Auditoría y Deuda Técnica (Audit Log)

- [ ] **DEBT-AUTH-01 (Seguridad de Cookies):** La cookie `sb-access-token` se escribe mediante JavaScript en el navegador (`document.cookie`), lo que impide marcarla con la bandera `HttpOnly`. Se recomienda evaluar un endpoint BFF en Astro (`/api/auth/session`) para gestionar cookies de sesión exclusivamente del lado del servidor.
- [ ] **DEBT-AUTH-02 (Políticas RLS Permisivas en tabla_usuario):** En [`rls_policies.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/rls_policies.sql), las políticas para `INSERT` y `UPDATE` sobre `tabla_usuario` utilizan `WITH CHECK (true)`. Aunque la capa de servicios de la aplicación valida los datos, a nivel de base de datos debería restringirse para que solo el propio usuario autenticado (`auth.uid() = id`) o un `ADMIN` puedan modificar perfiles.
- [ ] **DEBT-AUTH-03 (Restricción de Dominio en Base de Datos):** La restricción de dominios permitidos (`@utalca.cl`, `@alumnos.utalca.cl`) reside actualmente en la lógica TypeScript de `AuthService.ts`. La tabla `tabla_usuario` solo tiene `CONSTRAINT chk_correo CHECK (correo LIKE '%@%')`. Se sugiere endurecer la restricción con una expresión regular o trigger en PostgreSQL.

---

## 7. Mapeo de Código Fuente (Code Map)

- **Lógica de Servicio y Autenticación:**
  - [`frontend/src/services/access/AuthService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/access/AuthService.ts): Métodos de login, registro, reset de contraseña, OAuth y auto-curación de perfiles.
- **Gestión de Estado Reactivo:**
  - [`frontend/src/core/stores/authStore.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/stores/authStore.ts): Átomos Nanostores (`$userProfile`, `$authStatus`), deduplicación de peticiones y sincronización de cookies.
  - [`frontend/src/core/hooks/useAuth.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/hooks/useAuth.ts): Hook de React para consumo del estado de autenticación en componentes.
- **Seguridad en Servidor y Rutas:**
  - [`frontend/src/core/utils/serverAuth.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/serverAuth.ts): Extracción de tokens Bearer/Cookies y resolución de usuario en SSR.
  - [`frontend/src/core/utils/auth-helpers.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/auth-helpers.ts): Mapeo de rutas de inicio por rol y validación de paths.
  - [`frontend/src/components/auth/AuthGuard.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/AuthGuard.tsx): Componente guardián con soporte para verificación contextual de ayudantes.
- **Interfaces de Usuario:**
  - [`frontend/src/components/admin/AdminOnboardingView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/admin/AdminOnboardingView.tsx): Vista interactiva de onboarding para el administrador en dos pasos (verificación de correo sin atajos de bypass y contraseña de 12+ caracteres).
  - [`frontend/src/pages/admin/onboarding.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/admin/onboarding.astro): Página de aterrizaje dedicada al onboarding de administración en pantalla completa sin scroll.
  - [`frontend/src/components/auth/LandingAuthRedirect.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/LandingAuthRedirect.tsx): Isla de control cliente para redireccionar estudiantes y usuarios con sesión activa desde la landing page hacia sus portales.
  - [`frontend/src/components/auth/AuthForm.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/AuthForm.tsx): Formulario unificado de inicio de sesión y registro.
  - [`frontend/src/components/auth/ResetPasswordForm.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/ResetPasswordForm.tsx): Solicitud y actualización de contraseña.
  - [`frontend/src/components/auth/InstitutionalLoginButton.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/InstitutionalLoginButton.tsx): Botón de acceso OAuth con Microsoft Azure AD.
- **Base de Datos y Seguridad:**
  - [`backend/dev/schema.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/schema.sql): Definición de `tabla_usuario` (con `requiere_cambio_clave`), enum `rol_usuario` y función RPC `fn_completar_onboarding_admin`.
  - [`backend/dev/rls_policies.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/rls_policies.sql): Políticas de Row Level Security y funciones auxiliares con `SECURITY DEFINER`.
  - [`scripts/init-admin.mjs`](file:///c:/Users/nikoc/Desktop/Github/smarteval/scripts/init-admin.mjs): Inicialización segura y aprovisionamiento dedicado del administrador.
  - [`scripts/check-admin-exists.mjs`](file:///c:/Users/nikoc/Desktop/Github/smarteval/scripts/check-admin-exists.mjs): Verificación pre-vuelo de presencia de administrador en entornos operativos.
- **Suites de Pruebas Automatizadas:**
  - [`frontend/src/test/AuthService.test.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/test/AuthService.test.ts): Pruebas unitarias de validación de correos institucionales y flujos de recuperación.
  - [`frontend/src/test/AdminOnboardingView.test.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/test/AdminOnboardingView.test.tsx): Pruebas unitarias del flujo de onboarding y verificación obligatoria de contraseña.
