# Proposal: Onboarding Seguro, Configuración en .env y Cambio Obligatorio de Contraseña para el Administrador

## Why
Actualmente, la cuenta de Administrador de SmartEval se aprovisionaba con credenciales fijas quemadas en código SQL (`admin@smarteval.cl` y `Admin1234!`), sin validar que el correo sea una casilla real ni permitir su parametrización al levantar el entorno. Adicionalmente, al ejecutar `pnpm run setup` se creaba de inmediato dicha cuenta antes de que el usuario pudiera configurar las variables de entorno en `.env` (como SMTP de Brevo, Azure, OpenRouter y `ADMIN_EMAIL`). Esta propuesta desacopla la creación del administrador de `pnpm run setup`, introduce el comando dedicado `pnpm run init-admin` (que lee el correo definido en `.env` y genera una clave aleatoria en consola), añade validación pre-vuelo en los comandos de arranque (`dev`, `prod`, `tunnel`) para exigir la existencia del administrador, y establece un flujo de onboarding obligatorio en 2 pasos (validación de casilla y asignación de contraseña segura de al menos 12 caracteres) antes de otorgar acceso al panel administrativo.

## What Changes
- **Desacoplamiento de la Creación de Administrador de `pnpm run setup`:** El script `setup.mjs` y `init-db.mjs` se limitan a instalar dependencias, generar `.env`, levantar servicios base de base de datos/backend e inicializar esquemas y migraciones, omitiendo por completo la creación de la cuenta administrador. Al término de `setup.mjs`, se lista explícitamente en consola las configuraciones pendientes en `.env` (Azure sin Redirect URI, SMTP Brevo, OpenRouter y `ADMIN_EMAIL`), instruyendo ejecutar `pnpm run init-admin`.
- **Comando Dedicado de Creación `pnpm run init-admin` ([`scripts/init-admin.mjs`](file:///c:/Users/nikoc/Desktop/Github/smarteval/scripts/init-admin.mjs)):** Lee `ADMIN_EMAIL` desde `.env`, valida su formato (RFC 5322), genera una clave temporal criptográfica aleatoria de 16 caracteres, crea la cuenta en `auth.users`, `auth.identities` y `public.tabla_usuario` con `requiere_cambio_clave = TRUE`, e imprime las credenciales en consola con advertencia de verificación obligatoria.
- **Validación Pre-Vuelo al Levantar Entornos (`pnpm run dev`, `prod`, `tunnel`):** Verificación que comprueba la existencia de al menos una cuenta con `rol = 'ADMIN'` en la base de datos antes de arrancar los contenedores y servidores de aplicación. Si no existe, finaliza inmediatamente la ejecución explicando al usuario que debe ejecutar `pnpm run init-admin`.
- **Persistencia de Estado de Primer Acceso (Migración 022):** Incorporación de la columna `requiere_cambio_clave BOOLEAN DEFAULT FALSE NOT NULL` en `public.tabla_usuario` mediante la migración `backend/dev/migrations/022_admin_onboarding_password_reset.sql`, sincronizada en `backend/dev/schema.sql` y `backend/dev/rls_policies.sql`.
- **Separación de Validadores de Correo Electrónico:** En `AuthService.ts`, se mantiene `isInstitutionalEmail` exclusivamente para la comunidad UTalca (`@utalca.cl` y `@alumnos.utalca.cl`), y se implementa `isAdminEmailValid` que admite cualquier correo válido bajo estándar RFC 5322 para administradores.
- **Gating de Acceso Administrativo en `AuthGuard`:** Si un usuario con rol `ADMIN` presenta `requiere_cambio_clave === true`, se bloquea el acceso a todas las rutas operativas `/admin/*` y se redirige forzosamente a la ruta aislada `/admin/onboarding`.
- **Vista Aislada de Onboarding en 2 Pasos (`/admin/onboarding`):**
  - **Paso 1 (Validar Correo):** Muestra al administrador la necesidad de confirmar su casilla de correo con un botón para "Enviar Correo de Verificación", despachando un enlace transaccional vía Brevo/Supabase Auth hacia `/admin/onboarding?step=2`.
  - **Paso 2 (Nueva Contraseña Segura):** Al ingresar mediante el enlace del correo, se valida criptográficamente la posesión del buzón. Se despliega un formulario para definir una contraseña segura con política estricta de al menos 12 caracteres (incluyendo mayúsculas, minúsculas, números y caracteres especiales). Al confirmarse, se actualiza la clave en Supabase Auth, se desactiva `requiere_cambio_clave = false` y se redirige al dashboard.

## Capabilities

### Modified Capabilities
- `auth-access`: Modifica los criterios de validación de correo para desacoplar el dominio del administrador de los dominios institucionales de estudiantes y docentes, añade el control de acceso condicional por `requiere_cambio_clave`, formaliza el flujo de onboarding y reseteo inicial con contraseña segura de mínimo 12 caracteres, e incorpora la precondición de cuenta administradora inicializada antes de la ejecución de entornos.

## Impact
- **Base de Datos y Scripts de Inicialización:**
  - `backend/dev/migrations/022_admin_onboarding_password_reset.sql`
  - `backend/dev/schema.sql`, `backend/dev/rls_policies.sql`
  - `scripts/setup.mjs`, `scripts/init-db.mjs`, `scripts/init-admin.mjs`, `scripts/check-admin-exists.mjs`
  - `package.json` (`dev`, `prod`, `tunnel`)
  - `.env.example`
- **Servicios y Vistas Frontend:**
  - `frontend/src/services/access/AuthService.ts`: Separación de `isInstitutionalEmail` y `isAdminEmailValid`, y función RPC/actualización de `requiere_cambio_clave`.
  - `frontend/src/core/types/database.types.ts`: Incorporación de `requiere_cambio_clave` en `Usuario`.
  - `frontend/src/components/auth/AuthGuard.tsx`: Intercepción de administradores con `requiere_cambio_clave`.
  - `frontend/src/pages/admin/onboarding.astro` y `frontend/src/components/admin/AdminOnboardingView.tsx`: Vista preliminar de 2 pasos.
