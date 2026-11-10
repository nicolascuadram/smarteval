# Proposal: Onboarding Seguro, Configuración en .env y Cambio Obligatorio de Contraseña para el Administrador

## Why
Actualmente, la cuenta de Administrador de SmartEval se aprovisiona con credenciales fijas quemadas en código SQL (`admin@smarteval.cl` y `Admin1234!`), sin validar que el correo sea una casilla real ni permitir su parametrización al levantar el entorno. Esto impide utilizar la funcionalidad de recuperación de contraseñas por correo (Brevo) y vulnera principios de seguridad básica al mantener credenciales predecibles. Esta propuesta implementa la configuración de `ADMIN_EMAIL` en `.env`, la generación de una clave temporal criptográfica en consola durante `pnpm run setup`, y un flujo de onboarding obligatorio en 2 pasos (validación de casilla y asignación de nueva contraseña de al menos 12 caracteres) antes de otorgar acceso al panel administrativo.

## What Changes
- **Configuración Dinámica de Administrador en `.env`:** Incorporación de la variable `ADMIN_EMAIL` en `.env.example` y generación en `scripts/setup.mjs`. En `scripts/init-db.mjs` y `backend/dev/init_admin.sql`, el usuario administrador se crea con dicho correo y una contraseña aleatoria de 16 caracteres, imprimiendo las credenciales en consola con una advertencia de cambio obligatorio.
- **Persistencia de Estado de Primer Acceso (Migración 022):** Incorporación de la columna `requiere_cambio_clave BOOLEAN DEFAULT FALSE NOT NULL` en `public.tabla_usuario` mediante la migración `backend/dev/migrations/022_admin_onboarding_password_reset.sql`, sincronizada en `backend/dev/schema.sql` y `backend/dev/rls_policies.sql`. La cuenta admin generada se inicializa con `requiere_cambio_clave = TRUE`.
- **Separación de Validadores de Correo Electrónico:** En `AuthService.ts`, se mantiene `isInstitutionalEmail` exclusivamente para la comunidad UTalca (`@utalca.cl` y `@alumnos.utalca.cl`), y se implementa `isAdminEmailValid` que admite cualquier correo válido bajo estándar RFC 5322 para administradores.
- **Gating de Acceso Administrativo en `AuthGuard`:** Si un usuario con rol `ADMIN` presenta `requiere_cambio_clave === true`, se bloquea el acceso a todas las rutas operativas `/admin/*` y se redirige forzosamente a la ruta aislada `/admin/onboarding`.
- **Vista Aislada de Onboarding en 2 Pasos (`/admin/onboarding`):**
  - **Paso 1 (Validar Correo):** Muestra al administrador la necesidad de confirmar su casilla de correo con un botón para "Enviar Correo de Verificación", despachando un enlace transaccional vía Brevo/Supabase Auth hacia `/admin/onboarding?step=2`.
  - **Paso 2 (Nueva Contraseña Segura):** Al ingresar mediante el enlace del correo, se valida criptográficamente la posesión del buzón. Se despliega un formulario para definir una contraseña segura con política estricta de al menos 12 caracteres (incluyendo mayúsculas, minúsculas, números y caracteres especiales). Al confirmarse, se actualiza la clave en Supabase Auth, se desactiva `requiere_cambio_clave = false` y se redirige al dashboard.

## Capabilities

### Modified Capabilities
- `auth-access`: Modifica los criterios de validación de correo para desacoplar el dominio del administrador de los dominios institucionales de estudiantes y docentes, añade el control de acceso condicional por `requiere_cambio_clave` y formaliza el flujo de onboarding y reseteo inicial con contraseña segura de mínimo 12 caracteres.

## Impact
- **Base de Datos y Scripts de Inicialización:**
  - `backend/dev/migrations/022_admin_onboarding_password_reset.sql`
  - `backend/dev/schema.sql`, `backend/dev/rls_policies.sql`
  - `scripts/setup.mjs`, `scripts/init-db.mjs`, `backend/dev/init_admin.sql`
  - `.env.example`
- **Servicios y Vistas Frontend:**
  - `frontend/src/services/access/AuthService.ts`: Separación de `isInstitutionalEmail` y `isAdminEmailValid`, y función RPC/actualización de `requiere_cambio_clave`.
  - `frontend/src/core/types/database.types.ts`: Incorporación de `requiere_cambio_clave` en `Usuario`.
  - `frontend/src/components/auth/AuthGuard.tsx`: Intercepción de administradores con `requiere_cambio_clave`.
  - `frontend/src/pages/admin/onboarding.astro` y `frontend/src/components/admin/AdminOnboardingView.tsx`: Vista preliminar de 2 pasos.
