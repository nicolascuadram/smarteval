# Tasks: Onboarding Seguro, Configuración en .env y Cambio Obligatorio de Contraseña para el Administrador

## 1. Desacoplamiento de Inicialización y Scripts Operativos

- [x] 1.1 Modificar `scripts/init-db.mjs` para remover la creación de la cuenta de administrador, limitando su alcance a la inicialización de esquemas, almacenamiento, RLS y migraciones.
- [x] 1.2 Actualizar `scripts/setup.mjs` para omitir la creación de la cuenta admin, listar en el resumen final las configuraciones pendientes en `.env` (Azure sin Redirect URI, SMTP Brevo, OpenRouter y `ADMIN_EMAIL`) e instruir la ejecución de `pnpm run init-admin`.
- [x] 1.3 Actualizar `scripts/init-admin.mjs` para leer `ADMIN_EMAIL` desde `.env`, validar formato RFC 5322, generar contraseña aleatoria de 16 caracteres criptográficos, ejecutar `backend/dev/init_admin.sql` con `requiere_cambio_clave = TRUE` e imprimir las credenciales en consola.
- [x] 1.4 Crear el script pre-vuelo `scripts/check-admin-exists.mjs` y conectarlo a los comandos `dev`, `prod` y `tunnel` en `package.json`, asegurando que la ejecución se detenga con mensaje explícito si no existe una cuenta con `rol = 'ADMIN'`.
- [x] 1.5 Modificar `scripts/reset-db.mjs` para remover la recreación automática del administrador por defecto, delegando exclusivamente la inicialización al comando `pnpm run init-admin`.

## 2. Migración de Base de Datos y Capa de Servicios (Frontend)

- [x] 2.1 Crear el archivo de migración `backend/dev/migrations/022_admin_onboarding_password_reset.sql` agregando la columna `requiere_cambio_clave BOOLEAN DEFAULT FALSE NOT NULL` en `tabla_usuario` y la función RPC `fn_completar_onboarding_admin()`.
- [x] 2.2 Sincronizar de forma declarativa `backend/dev/schema.sql` y `backend/dev/rls_policies.sql` incorporando la nueva columna y la función RPC `fn_completar_onboarding_admin()`.
- [x] 2.3 Actualizar `frontend/src/core/types/database.types.ts` incorporando `requiere_cambio_clave: boolean` en la interfaz `Usuario`.
- [x] 2.4 Separar los validadores de correo en `frontend/src/services/access/AuthService.ts`: mantener `isInstitutionalEmail` estrictamente para `@utalca.cl` y `@alumnos.utalca.cl`, e implementar `isAdminEmailValid` que permita cualquier correo bajo estándar RFC 5322.
- [x] 2.5 Implementar en `frontend/src/services/access/AuthService.ts` los métodos `sendAdminVerificationEmail(email: string)` y `completeAdminOnboarding()`.

## 3. Gating de Acceso y Vistas de Onboarding en 2 Pasos

- [x] 3.1 Actualizar `frontend/src/components/auth/AuthGuard.tsx` para interceptar a usuarios con rol `ADMIN` que tengan `requiere_cambio_clave === true`, redirigiéndolos forzosamente a `/admin/onboarding`.
- [x] 3.2 Desarrollar el componente interactivo `frontend/src/components/admin/AdminOnboardingView.tsx` con flujo de dos pasos, medidor visual de fortaleza y checklist de 5 reglas de seguridad (mínimo 12 caracteres).
- [x] 3.3 Crear la página `frontend/src/pages/admin/onboarding.astro` con layout limpio y centrado, sin sidebar administrativo ni enlaces de escape.
- [x] 3.4 Crear pruebas unitarias en `frontend/src/test/AdminOnboardingView.test.tsx` y `frontend/src/test/AuthService.test.ts`.

## 4. Verificación Integral y Calidad de Código

- [x] 4.1 Validar el comportamiento de `scripts/check-admin-exists.mjs` tanto cuando no existe administrador como cuando sí existe.
- [x] 4.2 Ejecutar la suite completa de pruebas unitarias (`pnpm --dir frontend test`) certificando que el 100% de los tests aprueben.
- [x] 4.3 Ejecutar el comprobador estático de tipos de TypeScript (`pnpm --dir frontend exec tsc --noEmit`).
- [x] 4.4 Ejecutar el detector de sistema de diseño Impeccable (`pnpm run design:detect`) garantizando cero infracciones de estilos.
- [x] 4.5 Ejecutar la compilación de producción del frontend (`pnpm --dir frontend build`).
