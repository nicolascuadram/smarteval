---
module: auth-access
subsystem: access-security
version: 1.1.0
status: stable
owner_agent_role: feature-developer
criticality: high
dependencies:
  - backend/dev/schema.sql#tabla_usuario
  - backend/dev/schema.sql#tabla_docente_autorizado
  - backend/dev/rls_policies.sql
  - supabase/auth
---

# Capacidad: Identidad, Autenticación y Control de Roles (auth-access)

## Purpose
Gestionar el ciclo de vida de identidad y seguridad de la plataforma SmartEval, incluyendo la autenticación mediante credenciales o proveedores institucionales (OAuth), la persistencia de sesiones en cliente y servidor (SSR), el control de acceso basado en roles (RBAC: `ADMIN`, `DOCENTE`, `ESTUDIANTE`) y la autorización contextual para ayudantes de cátedra.

---

## 1. Bounded Context y Límites de Responsabilidad

### Responsabilidades Primarias
- Validar y restringir el autoregistro público a correos institucionales de la Universidad de Talca (`@utalca.cl`, `@alumnos.utalca.cl`), admitiendo casillas RFC 5322 válidas en `signInWithPassword` para soportar cuentas `ADMIN`.
- Proveer los mecanismos de inicio de sesión con correo/contraseña y flujo OAuth con Microsoft Azure AD (PKCE).
- Administrar el autoregistro de estudiantes asignando el rol predeterminado `ESTUDIANTE`.
- Gestionar el alta docente mediante lista blanca (`tabla_docente_autorizado`) administrada por `ADMIN` y validada en registro/OAuth por `fn_es_docente_autorizado` y el trigger `handle_new_user`.
- Mantener la sincronización bidireccional entre `auth.users` y `public.tabla_usuario` (`handle_new_user`, `handle_user_deleted`, `handle_tabla_usuario_deleted`), incluyendo auto-curación de perfiles sintéticos con fallback seguro `'ESTUDIANTE'`.
- Sincronizar la cookie de sesión `sb-access-token` para autorizar solicitudes directas y procesamiento SSR en Astro.
- Controlar el acceso a páginas y componentes mediante `AuthGuard`, evaluando roles globales, `isAuthorizedForPath` y membresías contextuales como ayudante en `tabla_gestor_curso`.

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
  - `id UUID PRIMARY KEY`: Llave foránea hacia `auth.users(id)`.
  - `nombre_completo VARCHAR(255) NOT NULL`: Nombre legible del usuario.
  - `correo VARCHAR(255) NOT NULL UNIQUE`: Correo con restricción de formato `chk_correo`.
  - `rol public.rol_usuario NOT NULL DEFAULT 'ESTUDIANTE'`: Enum (`ADMIN`, `DOCENTE`, `ESTUDIANTE`).
  - `requiere_cambio_clave BOOLEAN NOT NULL DEFAULT false`: Bandera de onboarding obligatorio para `ADMIN`.
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- **Tabla:** `public.tabla_docente_autorizado`
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`: Identificador único de autorización.
  - `correo VARCHAR(255) NOT NULL UNIQUE`: Correo docente `@utalca.cl` pre-autorizado por `ADMIN`.
  - `nombre VARCHAR(255)`: Nombre referencial del docente.
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- **Triggers y Funciones RPC:**
  - `handle_new_user()`: Sincroniza inserciones desde `auth.users` hacia `public.tabla_usuario`, asignando `DOCENTE` si `fn_es_docente_autorizado(correo)` es verdadero.
  - `handle_user_deleted()` y `handle_tabla_usuario_deleted()`: Mantienen integridad referencial bidireccional entre `auth.users` y `public.tabla_usuario`.
  - `fn_es_docente_autorizado(p_correo TEXT)`: Verifica existencia normalizada del correo en `tabla_docente_autorizado`.

### Tokens, Cookies y Cabeceras
- **Cookie de Sesión:** `sb-access-token`
  - Atributos: `Path=/`, `SameSite=Lax`, `max-age` derivado de `session.expires_in` (fallback `604800`, 7 días).
  - Propósito: Permitir que solicitudes SSR de Astro y descargas de binarios/PDFs viajen autenticadas (`serverAuth.ts` también lee cookies `sb-*-auth-token`).
- **Cabecera HTTP:** `Authorization: Bearer <jwt_access_token>`.
- **Query Parameter:** `?token=<jwt_access_token>` (utilizado como fallback para enlaces directos y flujos SSE).

---

## 3. Invariantes Críticas del Sistema

> [!IMPORTANT]
> Las siguientes reglas de negocio no deben ser alteradas bajo ninguna refactorización o cambio de implementación:

- **INV-AUTH-01 (Dominio Institucional y Casilla Admin):** El autoregistro y reenvío de confirmación solo permiten correos institucionales de la Universidad de Talca (`@utalca.cl`, `@alumnos.utalca.cl`). En `signInWithPassword`, se acepta cualquier casilla válida RFC 5322 (`isAdminEmailValid`) para soportar el acceso `ADMIN`.
- **INV-AUTH-02 (Rol Docente vía Lista Blanca):** La interfaz pública de autoregistro asigna `ESTUDIANTE` por defecto; únicamente un correo `@utalca.cl` previamente incluido por `ADMIN` en `tabla_docente_autorizado` (vía `POST /api/admin/docentes`) obtiene el rol `DOCENTE` en `signUp`/OAuth y mediante el trigger `handle_new_user` + `fn_es_docente_autorizado`.
- **INV-AUTH-03 (Autorización Contextual de Ayudante):** Cuando un usuario con rol `ESTUDIANTE` intenta acceder a una vista de curso docente protegida por `AuthGuard`, se consulta si existe un registro en `tabla_gestor_curso` con `ref_curso = courseId` y `ref_usuario = user.id`. De existir, se le concede acceso inmediato sin elevar su rol global.
- **INV-AUTH-04 (Auto-Curación Segura de Perfil Sintético):** Si un usuario tiene sesión válida en `auth.users` pero carece de fila en `public.tabla_usuario`, `AuthService.ts` y `serverAuth.ts` construyen un perfil sintético en memoria con fallback seguro de rol `'ESTUDIANTE'` (nunca elevando implícitamente a `'DOCENTE'`) e inician el `insert` correctivo.
- **INV-AUTH-05 (Política Universal de Contraseñas):** Toda creación o actualización de contraseña en el sistema (para `ESTUDIANTE`, `DOCENTE` y `ADMIN`) exige al menos 12 caracteres y el cumplimiento simultáneo de los 5 criterios universales definidos en `password-validator.ts` (longitud >= 12, mayúscula, minúscula, dígito y carácter especial).
- **INV-AUTH-06 (Redirección Universal desde Landing `/`):** Todo usuario autenticado (`ADMIN`, `DOCENTE` o `ESTUDIANTE`) es redirigido desde `/` hacia su portal correspondiente (`getHomeRouteByRole`) tanto en SSR (`index.astro`) como en cliente (`LandingAuthRedirect.tsx`), manteniendo coherencia con `isAuthorizedForPath('/', rol)` en `auth-helpers.ts`.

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

### Requirement: Validación de Dominio Institucional y Credenciales
El sistema DEBE (SHALL) exigir correos `@utalca.cl` o `@alumnos.utalca.cl` en `signUp` y `resendConfirmation` mediante `isInstitutionalEmail`, mientras que `signInWithPassword` DEBE aceptar cualquier formato RFC 5322 válido (`isAdminEmailValid`) para soportar el acceso `ADMIN`.

#### Scenario: Rechazo de registro público con correo comercial no institucional
- **WHEN** un usuario intenta registrarse (`signUp`) o reenviar confirmación (`resendConfirmation`) con un correo comercial como `usuario@gmail.com`
- **THEN** el sistema rechaza la operación inmediatamente mediante `isInstitutionalEmail` sin consultar Supabase Auth.

#### Scenario: Inicio de sesión con credenciales RFC 5322 en login unificado
- **WHEN** un usuario ingresa en `signInWithPassword` con un correo institucional o una casilla `ADMIN` válida bajo RFC 5322 (`isAdminEmailValid`)
- **THEN** el sistema valida el formato y delega la comprobación de credenciales directamente a Supabase Auth.

#### Scenario: Recuperación de contraseña para cuenta de administrador con dominio no institucional
- **WHEN** un usuario solicita recuperar su contraseña en `/auth` ingresando un correo fuera de `@utalca.cl` / `@alumnos.utalca.cl`
- **THEN** el sistema verifica mediante `AuthService.getAdminEmail()` si coincide con la cuenta `ADMIN` activa; de coincidir despacha el enlace con `AuthService.resetPassword`, y en caso contrario exige correo institucional.

---

### Requirement: Autoregistro Público de Estudiantes
Cualquier estudiante con correo institucional DEBE (SHALL) poder registrarse autónomamente recibiendo el rol `ESTUDIANTE` y cumpliendo la política universal de contraseñas (mínimo 12 caracteres, mayúscula, minúscula, número y símbolo).

#### Scenario: Registro exitoso desde el formulario público
- **WHEN** un usuario completa el formulario de registro con un correo institucional válido y una contraseña que satisface los 5 criterios de `password-validator.ts`
- **THEN** se crea el usuario en Supabase Auth con metadatos `{ rol: 'ESTUDIANTE' }` y se envía el enlace de confirmación a su correo.

#### Scenario: Rechazo de autoregistro ante contraseña débil o incompleta
- **WHEN** un usuario intenta registrarse con una contraseña de menos de 12 caracteres o sin alguno de los 4 grupos requeridos
- **THEN** la interfaz bloquea el envío mediante `PasswordStrengthMeter` y `AuthService.signUp` rechaza la operación si es invocada directamente.

---

### Requirement: Alta Administrativa de Docentes vía Lista Blanca
El acceso con rol `DOCENTE` DEBE (SHALL) requerir inclusión previa del correo `@utalca.cl` en `tabla_docente_autorizado` por parte de `ADMIN`, habilitando su autoregistro o ingreso OAuth Microsoft con asignación automática de rol.

#### Scenario: Administrador autoriza un nuevo docente en lista blanca
- **WHEN** un usuario con rol `ADMIN` registra un correo `@utalca.cl` mediante `POST /api/admin/docentes`
- **THEN** el sistema almacena el correo en `tabla_docente_autorizado` habilitando al docente para crear su cuenta con rol `DOCENTE`.

#### Scenario: Intento de autorizar un docente con dominio no docente
- **WHEN** el administrador intenta autorizar un correo con dominio `@alumnos.utalca.cl` o un dominio comercial externo
- **THEN** la operación es rechazada indicando que los docentes deben pertenecer exclusivamente al dominio `@utalca.cl`.

#### Scenario: Autorregistro exitoso de docente presente en lista blanca
- **WHEN** un docente cuyo correo `@utalca.cl` existe en `tabla_docente_autorizado` se registra o ingresa vía Microsoft OAuth
- **THEN** `fn_es_docente_autorizado` y el trigger `handle_new_user` asignan el rol `DOCENTE` en `tabla_usuario` y redirigen al portal docente.

#### Scenario: Rechazo de registro o acceso para correo docente no autorizado
- **WHEN** un usuario con correo `@utalca.cl` intenta registrarse o iniciar sesión sin figurar en `tabla_docente_autorizado`
- **THEN** la operación es rechazada indicando que el correo no está habilitado como docente por la administración.

#### Scenario: Restablecimiento de contraseña para cuentas docentes
- **WHEN** un docente registrado solicita la recuperación de su contraseña desde `AuthForm`
- **THEN** el sistema despacha el enlace de recuperación y permite actualizar la contraseña en `/auth/reset-password` mediante `ResetPasswordForm`.

---

### Requirement: Protección de Rutas por Rol (RBAC)
Las vistas del sistema DEBEN (SHALL) estar segmentadas y protegidas según los privilegios del rol autenticado, interceptando prioritariamente a administradores con cambio de clave pendiente.

#### Scenario: Usuario no autenticado intenta acceder a panel docente
- **WHEN** una petición no autenticada solicita la ruta `/docente/cursos`
- **THEN** el sistema redirige al usuario hacia `/auth?redirect=%2Fdocente%2Fcursos`.

#### Scenario: Estudiante intenta acceder a panel administrativo
- **WHEN** un usuario con rol `ESTUDIANTE` accede a `/admin/configuracion-ia`
- **THEN** `AuthGuard` bloquea el acceso y redirige automáticamente a `/estudiante`.

#### Scenario: Administrador con cambio de clave pendiente intenta acceder al panel administrativo
- **WHEN** un usuario con rol `ADMIN` y `requiere_cambio_clave === true` intenta acceder a cualquier ruta `/admin/*` distinta de `/admin/onboarding`
- **THEN** `AuthGuard` bloquea el acceso operativo y redirige forzosamente hacia `/admin/onboarding`.

---

### Requirement: Precondición Operativa de Cuenta de Administrador
El sistema DEBE (SHALL) verificar que exista al menos una cuenta `ADMIN` en `tabla_usuario` antes de iniciar los entornos (`dev`, `prod`, `tunnel`), abortando el arranque si no se detecta ninguna.

#### Scenario: Intento de inicio de entorno sin cuenta administradora inicializada
- **WHEN** se ejecuta `pnpm run dev`, `pnpm run prod` o `pnpm run tunnel` y no existe ningún registro con `rol = 'ADMIN'` en `tabla_usuario`
- **THEN** `scripts/check-admin-exists.mjs` aborta con código 1 indicando configurar `ADMIN_EMAIL` y ejecutar `pnpm run init-admin`.

#### Scenario: Inicio de entorno exitoso con cuenta administradora existente
- **WHEN** se ejecuta un comando de entorno y existe al menos un administrador en `tabla_usuario`
- **THEN** la verificación pre-vuelo resulta exitosa y continúa el levantamiento de servicios.

---

### Requirement: Onboarding Obligatorio y Validación de Correo para Administrador
Todo `ADMIN` con `requiere_cambio_clave = true` DEBE (SHALL) completar la validación en dos pasos en `/admin/onboarding`: verificación de casilla por enlace transaccional y asignación de contraseña robusta (>= 12 caracteres y 5 criterios).

#### Scenario: Administrador en primer acceso intenta navegar fuera de la vista de onboarding
- **WHEN** un administrador con `requiere_cambio_clave = true` intenta ingresar a `/admin/docentes`
- **THEN** el sistema omite el layout administrativo y lo mantiene confinado en `/admin/onboarding`.

#### Scenario: Envío de enlace de validación a la casilla del administrador (Paso 1)
- **WHEN** el administrador pulsa "Enviar Correo de Verificación" en el Paso 1 de `/admin/onboarding`
- **THEN** el sistema despacha un correo con enlace hacia `/admin/onboarding?step=2` y muestra confirmación de envío.

#### Scenario: Verificación criptográfica de enlace y asignación de contraseña segura (Paso 2)
- **WHEN** el administrador accede al Paso 2 mediante el enlace recibido e introduce una contraseña válida de al menos 12 caracteres
- **THEN** el sistema actualiza la contraseña en Supabase Auth, establece `requiere_cambio_clave = false` mediante `fn_completar_onboarding_admin` y redirige a `/admin/docentes`.

#### Scenario: Rechazo de contraseña con longitud insuficiente o baja complejidad
- **WHEN** el administrador ingresa una contraseña que incumple los 5 criterios en el Paso 2
- **THEN** el sistema rechaza el envío, resalta los criterios faltantes e impide desactivar `requiere_cambio_clave`.

---

### Requirement: Autorización Contextual para Ayudantes de Curso
Los estudiantes designados como ayudantes en un curso específico DEBEN (SHALL) poder acceder a las herramientas docentes de ese curso sin elevar su rol global.

#### Scenario: Estudiante ayudante accede a un curso donde está asignado
- **WHEN** un `ESTUDIANTE` ingresa a `/docente/curso/[id_curso]/evaluaciones` y existe registro en `tabla_gestor_curso`
- **THEN** `AuthGuard` valida la membresía contextual y permite el acceso completo al curso.

#### Scenario: Estudiante accede a un curso docente donde no es ayudante
- **WHEN** un estudiante ingresa a una ruta de curso docente sin registro en `tabla_gestor_curso`
- **THEN** el acceso es denegado y se redirige a `/estudiante`.

---

### Requirement: Sincronización de Sesión SSR mediante Cookies
El estado de la sesión cliente DEBE (SHALL) propagarse al servidor mediante cookies para permitir que Astro SSR resuelva rutas protegidas sin parpadeo de contenido.

#### Scenario: Cambio de estado de autenticación a activo
- **WHEN** el cliente recibe `SIGNED_IN` o `TOKEN_REFRESHED` de Supabase
- **THEN** escribe la cookie `sb-access-token` con `max-age` equivalente a `session.expires_in` (fallback `604800`) y `SameSite=Lax`.

#### Scenario: Cierre de sesión voluntario o expiración
- **WHEN** se ejecuta `signOutAction` o llega el evento `SIGNED_OUT` en `authStore.ts`
- **THEN** `authStore` limpia el estado en memoria y destruye la cookie `sb-access-token`, delegando la redirección a `/auth` a `AuthGuard` o a los llamadores.

---

### Requirement: Redirección Universal de Usuarios Autenticados desde Landing
El sistema DEBE (SHALL) redirigir desde `/` hacia su portal correspondiente (`getHomeRouteByRole`) a todo usuario autenticado (`ADMIN`, `DOCENTE`, `ESTUDIANTE`), manteniendo consistencia entre SSR, cliente y `isAuthorizedForPath('/', rol)`.

#### Scenario: Acceso de usuario autenticado a la landing redirige a su portal
- **WHEN** un usuario autenticado (`ADMIN`, `DOCENTE` o `ESTUDIANTE`) solicita `/`
- **THEN** `index.astro` (SSR) y `LandingAuthRedirect.tsx` (cliente) interceptan la carga y redirigen inmediatamente a su ruta de inicio, y `isAuthorizedForPath('/', rol)` retorna `false`.

#### Scenario: Redirección post-autenticación nunca envía a la landing
- **WHEN** un usuario completa el inicio de sesión
- **THEN** el sistema lo redirige a `getHomeRouteByRole(rol)` o al recurso solicitado, omitiendo redirecciones hacia `/` o `/auth`.

---

### Requirement: Estandarización y Validación Estricta de Contraseñas
Todo flujo de creación o actualización de contraseñas DEBE (SHALL) exigir el cumplimiento simultáneo de los 5 criterios de `password-validator.ts` (mínimo 12 caracteres, mayúscula, minúscula, número y símbolo) tanto en UI como en servicios.

#### Scenario: Restablecimiento de contraseña exitoso con contraseña robusta
- **WHEN** un usuario en `/auth/reset-password` introduce una contraseña que satisface los 5 criterios y confirma coincidencia
- **THEN** `ResetPasswordForm` habilita el envío, invoca `AuthService.updatePassword` y notifica la actualización exitosa.

#### Scenario: Bloqueo de restablecimiento ante contraseña débil
- **WHEN** un usuario en `/auth/reset-password` introduce una contraseña que incumple cualquiera de los 5 criterios
- **THEN** el botón se mantiene deshabilitado y `AuthService.updatePassword` rechaza la operación si es invocada directamente.

#### Scenario: Consistencia de validación entre cliente y servicio
- **WHEN** `AuthService.signUp` o `AuthService.updatePassword` reciben una contraseña que no cumple los 5 criterios
- **THEN** el método arroja una excepción descriptiva sin delegar la solicitud a Supabase Auth.

---

### Requirement: Política Pública de Uso y Privacidad de Datos
El sistema DEBE (SHALL) proveer una página pública en `/privacidad` (`frontend/src/pages/privacidad.astro`) accesible tanto para visitantes anónimos como para usuarios autenticados, detallando el tratamiento de datos de SmartEval y enlazada desde `index.astro`, `auth.astro` y `StudentProfileView.tsx`.

#### Scenario: Acceso público a la política de privacidad sin autenticación
- **WHEN** un visitante anónimo o un usuario autenticado navega hacia `/privacidad`
- **THEN** el sistema renderiza `privacidad.astro` con estado HTTP 200 sin exigir inicio de sesión ni redirigir a `/auth` o al portal del rol.

#### Scenario: Contenido obligatorio de tratamiento de datos en /privacidad
- **WHEN** se renderiza la página `/privacidad`
- **THEN** presenta secciones claras que cubren: (1) identidad institucional `@utalca.cl` / `@alumnos.utalca.cl`, (2) trazabilidad QR anónima en cursos públicos, (3) notificaciones Web Push revocables, (4) procesamiento de documentos académicos con IA vía OpenRouter sin envío de datos personales de estudiantes, y (5) seguridad mediante cifrado TLS en tránsito y Row Level Security (RLS) en base de datos.

#### Scenario: Navegación hacia /privacidad desde landing, login y perfil estudiantil
- **WHEN** un usuario visita la landing (`index.astro`), la vista de autenticación (`auth.astro`) o su perfil de estudiante (`StudentProfileView.tsx`)
- **THEN** encuentra un enlace accesible (`href="/privacidad"`) claramente etiquetado que permite abrir la política de privacidad.

## 6. Hallazgos de Auditoría y Deuda Técnica (Audit Log)

- [ ] **DEBT-AUTH-01 (Seguridad de Cookies):** La cookie `sb-access-token` se escribe mediante JavaScript en el navegador (`document.cookie`), lo que impide marcarla con la bandera `HttpOnly`. Se recomienda evaluar un endpoint BFF en Astro (`/api/auth/session`) para gestionar cookies exclusivamente del lado del servidor.
- [x] **DEBT-AUTH-02 (Políticas RLS Permisivas en `tabla_usuario` — RESUELTA en `SEC-04`):** Las políticas permisivas (`USING (true)` / `WITH CHECK (true)`) sobre `tabla_usuario` se reemplazan en escrituras (`INSERT`/`UPDATE`/`DELETE`) por reglas restrictivas apoyadas en helpers `SECURITY DEFINER` (`fn_es_admin`, `fn_rol_usuario`) para aislar mutaciones por propietario (`auth.uid() = id`) o `ADMIN`, mientras `SELECT` permanece `TO authenticated USING (true)` para los joins de interfaz.
- [ ] **DEBT-AUTH-03 (Restricción de Dominio en Base de Datos):** La restricción de dominios institucionales (`@utalca.cl`, `@alumnos.utalca.cl`) reside en `AuthService.ts` y `POST /api/admin/docentes`; `tabla_usuario` solo posee `CONSTRAINT chk_correo CHECK (correo LIKE '%@%')`.

---

## 7. Mapeo de Código Fuente (Code Map)

- **Lógica de Servicio y Autenticación:**
  - [`frontend/src/services/access/AuthService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/access/AuthService.ts): Login, registro, reset de contraseña, OAuth y auto-curación con fallback seguro `'ESTUDIANTE'`.
- **Gestión de Estado Reactivo:**
  - [`frontend/src/core/stores/authStore.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/stores/authStore.ts): Átomos Nanostores (`$userProfile`, `$authStatus`), deduplicación de peticiones y sincronización de cookies.
  - [`frontend/src/core/hooks/useAuth.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/hooks/useAuth.ts): Hook de React para consumo del estado de autenticación en componentes.
- **Seguridad en Servidor y Validadores:**
  - [`frontend/src/core/utils/serverAuth.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/serverAuth.ts): Extracción de tokens Bearer/Cookies (`sb-access-token`, `sb-*-auth-token`) y resolución de usuario en SSR.
  - [`frontend/src/core/utils/auth-helpers.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/auth-helpers.ts): Mapeo de rutas de inicio por rol y `isAuthorizedForPath`.
  - [`frontend/src/core/utils/password-validator.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/password-validator.ts): Validador universal de 12+ caracteres y 5 criterios.
  - [`frontend/src/components/auth/AuthGuard.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/AuthGuard.tsx): Componente guardián con verificación contextual de ayudantes.
- **Páginas Astro y Vistas de Autenticación:**
  - [`frontend/src/pages/index.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/index.astro): Landing pública con redirección SSR para sesiones activas.
  - [`frontend/src/pages/auth.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/auth.astro): Página principal de acceso y registro.
  - [`frontend/src/pages/auth/callback.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/auth/callback.astro) y [`frontend/src/components/auth/AuthCallbackView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/AuthCallbackView.tsx): Resolución del callback OAuth PKCE.
  - [`frontend/src/pages/auth/confirm.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/auth/confirm.astro) y [`frontend/src/components/auth/ConfirmEmailView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/ConfirmEmailView.tsx): Confirmación de correo electrónico.
  - [`frontend/src/pages/auth/reset-password.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/auth/reset-password.astro) y [`frontend/src/components/auth/ResetPasswordForm.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/ResetPasswordForm.tsx): Actualización de contraseña tras enlace de recuperación.
  - [`frontend/src/pages/admin/onboarding.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/admin/onboarding.astro) y [`frontend/src/components/admin/AdminOnboardingView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/admin/AdminOnboardingView.tsx): Onboarding de administración en dos pasos.
  - [`frontend/src/components/auth/AuthSection.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/AuthSection.astro), [`frontend/src/components/auth/AuthForm.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/AuthForm.tsx), [`frontend/src/components/auth/PasswordStrengthMeter.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/PasswordStrengthMeter.tsx), [`frontend/src/components/auth/InstitutionalLoginButton.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/InstitutionalLoginButton.tsx) y [`frontend/src/components/auth/LandingAuthRedirect.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/LandingAuthRedirect.tsx).
- **Base de Datos y Scripts:**
  - [`backend/dev/schema.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/schema.sql): `tabla_usuario`, `tabla_docente_autorizado`, enum `rol_usuario`, triggers `handle_new_user`, `handle_user_deleted`, `handle_tabla_usuario_deleted` y RPCs `fn_es_docente_autorizado`, `fn_completar_onboarding_admin`.
  - [`backend/dev/rls_policies.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/rls_policies.sql): Políticas RLS endurecidas sobre `tabla_usuario` y `tabla_docente_autorizado`.
  - [`backend/dev/init_admin.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/init_admin.sql), [`scripts/init-admin.mjs`](file:///c:/Users/nikoc/Desktop/Github/smarteval/scripts/init-admin.mjs) y [`scripts/check-admin-exists.mjs`](file:///c:/Users/nikoc/Desktop/Github/smarteval/scripts/check-admin-exists.mjs): Aprovisionamiento y pre-vuelo de cuenta `ADMIN`.
- **Suites de Pruebas Automatizadas:**
  - [`frontend/src/test/AuthService.test.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/test/AuthService.test.ts), [`frontend/src/test/AdminOnboardingView.test.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/test/AdminOnboardingView.test.tsx), [`frontend/src/test/authHelpers.test.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/test/authHelpers.test.ts) y [`frontend/src/test/passwordValidator.test.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/test/passwordValidator.test.ts).
