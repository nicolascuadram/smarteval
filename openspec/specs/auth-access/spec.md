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

- **INV-AUTH-01 (Dominio Institucional Estricto):** Solo se permiten correos que finalicen en `@utalca.cl`, `@alumnos.utalca.cl` o `@smarteval.cl`. Todo intento de autenticación o registro con un dominio ajeno es rechazado antes de invocar los servicios de Supabase.
- **INV-AUTH-02 (Rol Docente Restringido):** La interfaz pública de autoregistro solo puede crear usuarios con rol `ESTUDIANTE`. Las cuentas con rol `DOCENTE` solo pueden ser dadas de alta por un usuario autenticado con rol `ADMIN` a través de `AuthService.registerDocente`, forzando el dominio `@utalca.cl`.
- **INV-AUTH-03 (Autorización Contextual de Ayudante):** Cuando un usuario con rol `ESTUDIANTE` intenta acceder a una vista de curso docente protegida por `AuthGuard`, se consulta si existe un registro en `tabla_gestor_curso` con `ref_curso = courseId` y `ref_usuario = user.id`. De existir, se le concede acceso inmediato sin elevar su rol global.
- **INV-AUTH-04 (Auto-Curación de Perfil Sintético):** Si un usuario tiene sesión válida en `auth.users` pero no posee registro correspondiente en `public.tabla_usuario`, el sistema construye un perfil sintético en memoria para no interrumpir la navegación e inicia en segundo plano un `insert` correctivo en `tabla_usuario`.
- **INV-AUTH-05 (Longitud Mínima de Contraseña):** Toda contraseña nueva o actualización exige un mínimo de 6 caracteres.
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
El sistema DEBE (SHALL) validar rigurosamente que toda dirección de correo electrónico pertenezca a la Universidad de Talca o a la administración antes de procesar cualquier operación de acceso.

#### Scenario: Intento de autenticación con correo comercial no autorizado
- **WHEN** un usuario intenta iniciar sesión o registrarse con un correo como `usuario@gmail.com` o `test@yahoo.com`
- **THEN** el sistema rechaza la operación inmediatamente lanzando un error explicativo sin consultar la base de datos de autenticación.

#### Scenario: Autenticación con correo institucional válido
- **WHEN** un usuario ingresa con un correo que finaliza en `@utalca.cl`, `@alumnos.utalca.cl` o `@smarteval.cl`
- **THEN** el sistema procede a validar las credenciales contra el servicio de Supabase Auth.

---

### Requirement: Autoregistro Público de Estudiantes
Cualquier estudiante con correo institucional DEBE (SHALL) poder registrarse en la plataforma de forma autónoma, garantizando que el rol asignado sea exclusivamente `ESTUDIANTE`.

#### Scenario: Registro exitoso desde el formulario público
- **WHEN** un usuario completa el formulario de registro con un correo institucional y una contraseña de al menos 6 caracteres
- **THEN** se crea el usuario en Supabase Auth con metadatos `{ rol: 'ESTUDIANTE' }` y se envía el enlace de confirmación a su correo.

---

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
Las vistas del sistema DEBEN (SHALL) estar segmentadas y protegidas según los privilegios del rol del usuario autenticado.

#### Scenario: Usuario no autenticado intenta acceder a panel docente
- **WHEN** una petición no autenticada solicita la ruta `/docente/cursos`
- **THEN** el sistema redirige al usuario hacia `/auth?redirect=%2Fdocente%2Fcursos`.

#### Scenario: Estudiante intenta acceder a panel administrativo
- **WHEN** un usuario con rol `ESTUDIANTE` accede a la ruta `/admin/configuracion-ia`
- **THEN** el guardia de seguridad bloquea el acceso y lo redirige automáticamente a su portal en `/estudiante`.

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
  - [`frontend/src/components/auth/LandingAuthRedirect.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/LandingAuthRedirect.tsx): Isla de control cliente para redireccionar estudiantes y usuarios con sesión activa desde la landing page hacia sus portales.
  - [`frontend/src/components/auth/AuthForm.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/AuthForm.tsx): Formulario unificado de inicio de sesión y registro.
  - [`frontend/src/components/auth/ResetPasswordForm.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/ResetPasswordForm.tsx): Solicitud y actualización de contraseña.
  - [`frontend/src/components/auth/InstitutionalLoginButton.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/InstitutionalLoginButton.tsx): Botón de acceso OAuth con Microsoft Azure AD.
- **Base de Datos y Seguridad:**
  - [`backend/dev/schema.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/schema.sql): Definición de `tabla_usuario` y enum `rol_usuario`.
  - [`backend/dev/rls_policies.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/rls_policies.sql): Políticas de Row Level Security y funciones auxiliares con `SECURITY DEFINER`.
- **Suites de Pruebas Automatizadas:**
  - [`frontend/src/test/AuthService.test.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/test/AuthService.test.ts): Pruebas unitarias de validación de correos institucionales y flujos de recuperación.
