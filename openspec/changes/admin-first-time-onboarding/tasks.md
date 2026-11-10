# Tasks: Onboarding Seguro, Configuración en .env y Cambio Obligatorio de Contraseña para el Administrador

## 1. Migración de Base de Datos y Scripts de Aprovisionamiento

- [x] 1.1 Crear el archivo de migración `backend/dev/migrations/022_admin_onboarding_password_reset.sql` agregando la columna `requiere_cambio_clave BOOLEAN DEFAULT FALSE NOT NULL` en `tabla_usuario` y la función RPC `fn_completar_onboarding_admin()`.
- [x] 1.2 Sincronizar de forma declarativa `backend/dev/schema.sql` y `backend/dev/rls_policies.sql` incorporando la nueva columna y la función RPC `fn_completar_onboarding_admin()`.
- [x] 1.3 Incorporar la variable `ADMIN_EMAIL` en `.env.example` y documentar su propósito.
- [x] 1.4 Modificar `scripts/setup.mjs` y `scripts/init-db.mjs` para leer `ADMIN_EMAIL`, generar la contraseña criptográfica aleatoria de 16 caracteres e inyectarla en la inicialización sin credenciales hardcodeadas, imprimiendo las credenciales en consola con advertencia de cambio obligatorio.

## 2. Capa de Servicios y Validación de Correo (Frontend)

- [x] 2.1 Actualizar `frontend/src/core/types/database.types.ts` incorporando `requiere_cambio_clave: boolean` en la interfaz `Usuario`.
- [x] 2.2 Separar los validadores de correo en `frontend/src/services/access/AuthService.ts`: mantener `isInstitutionalEmail` estrictamente para `@utalca.cl` y `@alumnos.utalca.cl`, e implementar `isAdminEmailValid` que permita cualquier correo bajo estándar RFC 5322.
- [x] 2.3 Implementar en `frontend/src/services/access/AuthService.ts` los métodos `sendAdminVerificationEmail(email: string)` y `completeAdminOnboarding()`, este último invocando la RPC `fn_completar_onboarding_admin()`.
- [x] 2.4 Actualizar y expandir las pruebas unitarias en `frontend/src/test/AuthService.test.ts` verificando la separación de validadores y la invocación de los métodos de onboarding. Ejecutar con `pnpm --dir frontend test`.

## 3. Gating de Acceso y Vistas de Onboarding en 2 Pasos

- [x] 3.1 Actualizar `frontend/src/components/auth/AuthGuard.tsx` para interceptar a usuarios con rol `ADMIN` que tengan `requiere_cambio_clave === true`, redirigiéndolos forzosamente a `/admin/onboarding`.
- [x] 3.2 Desarrollar el componente interactivo `frontend/src/components/admin/AdminOnboardingView.tsx` implementando:
  - Paso 1: Tarjeta explicativa con botón "Enviar Correo de Verificación", manejo de estados de espera y reenvío.
  - Paso 2: Formulario de nueva contraseña con medidor y checklist de políticas de seguridad (mínimo 12 caracteres, mayúsculas, minúsculas, números y símbolos).
- [x] 3.3 Crear la página `frontend/src/pages/admin/onboarding.astro` con layout limpio y centrado, sin sidebar administrativo ni enlaces de escape.
- [x] 3.4 Crear pruebas unitarias en `frontend/src/test/AdminOnboardingView.test.tsx` validando las transiciones de estado, validación de contraseña de 12+ caracteres y despacho de acciones. Ejecutar con `pnpm --dir frontend test`.

## 4. Verificación Integral y Calidad de Código

- [x] 4.1 Ejecutar la suite completa de pruebas unitarias (`pnpm --dir frontend test`) certificando que el 100% de los tests aprueben.
- [x] 4.2 Ejecutar el comprobador estático de tipos de TypeScript (`pnpm --dir frontend exec tsc --noEmit`).
- [x] 4.3 Ejecutar el detector de sistema de diseño Impeccable (`pnpm run design:detect`) garantizando cero infracciones de estilos.
- [x] 4.4 Ejecutar la compilación de producción del frontend (`pnpm --dir frontend build`).
