# Proposal: Estandarización de Políticas Estrictas de Seguridad de Contraseñas

## Why
Actualmente, el sistema implementa una política estricta de seguridad de contraseñas (mínimo 12 caracteres, mayúsculas, minúsculas, números y símbolos) de forma aislada en el flujo de onboarding del administrador (`/admin/onboarding`). Sin embargo, el formulario de restablecimiento de contraseña en `/auth/reset-password` y el formulario de autoregistro en `/auth` únicamente exigen un mínimo de 6 caracteres sin reglas de complejidad.

Esta discrepancia permite que administradores y usuarios del sistema restablezcan o creen credenciales débiles y vulnerables ante ataques de fuerza bruta o diccionario, debilitando la postura de seguridad institucional de SmartEval. Es necesario unificar y estandarizar la política de contraseñas robustas en todos los puntos de entrada del sistema.

## What Changes
- **Utilidad Unificada de Validación de Contraseñas:**
  - Creación de un validador centralizado (`validatePasswordStrength`) que evalúe rigurosamente los 5 criterios de robustez:
    1. Longitud mínima de 12 caracteres.
    2. Al menos una letra mayúscula (A-Z).
    3. Al menos una letra minúscula (a-z).
    4. Al menos un dígito numérico (0-9).
    5. Al menos un carácter especial (`!@#$%^&*()_+-=[]{};':"|,.<>/?`).
- **Endurecimiento del Formulario de Restablecimiento (`/auth/reset-password`):**
  - Actualización de `ResetPasswordForm.tsx` para incorporar el medidor visual de fortaleza y la lista de verificación reactiva de las 5 reglas.
  - Bloqueo de envío del formulario hasta que se cumplan el 100% de las reglas y ambas contraseñas coincidan.
- **Endurecimiento del Registro en Formulario Básico (`/auth`):**
  - Actualización de `AuthForm.tsx` para exigir los 5 criterios de seguridad en el autoregistro de usuarios (`handleSignUp`), notificando en caso de contraseñas débiles mediante el componente de retroalimentación global (`feedback.error`) sin modificar la interfaz visual principal de inicio de sesión ni agregar medidores en esa vista.
- **Validación en Capa de Servicio (`AuthService`):**
  - Actualización de `AuthService.updatePassword(password)` y `AuthService.signUp(email, password)` para validar formalmente el cumplimiento de las 5 reglas antes de despachar la petición a Supabase Auth.
- **Alineación del Onboarding:**
  - Refactorización de `AdminOnboardingView.tsx` para consumir el validador unificado, asegurando un único punto de verdad en todo el frontend.

## Capabilities

### New Capabilities
*(Ninguna)*

### Modified Capabilities
- `auth-access`: Se actualizan los requisitos de creación de cuenta y restablecimiento de contraseña para exigir el cumplimiento mandatorio de los 5 criterios de seguridad de contraseñas de 12 caracteres en lugar del umbral básico de 6 caracteres.

## Impact
- **Componentes Frontend:** `ResetPasswordForm.tsx`, `AuthForm.tsx`, `AdminOnboardingView.tsx`.
- **Servicios y Utilidades:** `AuthService.ts`, nueva utilidad `password-validator.ts`.
- **Pruebas:** Pruebas unitarias de Vitest para `password-validator.ts`, `AuthService.ts` y componentes de autenticación.
