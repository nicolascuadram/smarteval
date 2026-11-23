# Tasks: Estandarización de Políticas Estrictas de Seguridad de Contraseñas

## 1. Core y Capa de Servicios

- [x] 1.1 Crear la utilidad `frontend/src/core/utils/password-validator.ts` exportando `validatePasswordStrength`, las interfaces `PasswordRule`, `PasswordValidationResult` y la constante de definiciones con los 5 criterios de seguridad (12+ caracteres, mayúscula, minúscula, número y símbolo).
- [x] 1.2 Actualizar `frontend/src/services/access/AuthService.ts` en `signUp`, `updatePassword` y `registerDocente`, reemplazando las comprobaciones `length < 6` por validación estricta con `validatePasswordStrength`.

## 2. Componentes de Interfaz de Usuario (UI)

- [x] 2.1 Crear el componente reutilizable `frontend/src/components/auth/PasswordStrengthMeter.tsx` con soporte para medidor de progreso por niveles, estados de texto (Débil, Aceptable, Excelente) y checklist interactivo de las 5 reglas alineado con los tokens de `DESIGN.md`.
- [x] 2.2 Actualizar `frontend/src/components/auth/ResetPasswordForm.tsx` para integrar `PasswordStrengthMeter`, reemplazando el umbral de 6 caracteres y bloqueando la acción de guardado hasta la satisfacción total de los 5 requisitos.
- [x] 2.3 Actualizar `frontend/src/components/auth/AuthForm.tsx` para validar las 5 reglas en `handleSignUp`, bloqueando el registro y mostrando la advertencia detallada mediante `feedback.error` sin alterar la interfaz visual de inicio de sesión ni agregar medidores en `/auth`.
- [x] 2.4 Refactorizar `frontend/src/components/admin/AdminOnboardingView.tsx` para delegar la evaluación de reglas a `password-validator.ts`, preservando su diseño visual y evitando código redundante.

## 3. Pruebas Automatizadas y Calidad

- [x] 3.1 Crear `frontend/src/test/password-validator.test.ts` cubriendo casos positivos, casos negativos por cada regla individual, combinaciones parciales y contraseñas seguras.
- [x] 3.2 Actualizar `frontend/src/test/AuthService.test.ts` para verificar que `signUp`, `updatePassword` y `registerDocente` lancen excepciones claras ante contraseñas que incumplan los 12 caracteres o reglas de complejidad.
- [x] 3.3 Ejecutar verificación estática de tipos TypeScript (`pnpm --dir frontend exec tsc --noEmit`) y la suite de pruebas unitarias (`pnpm --dir frontend test`).
- [x] 3.4 Ejecutar el detector de diseño de Impeccable (`pnpm run design:detect`) asegurando cero violaciones estéticas en los componentes modificados.
