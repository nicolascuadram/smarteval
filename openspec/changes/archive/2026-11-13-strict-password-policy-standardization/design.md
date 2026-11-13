# Documento de Diseño: Estandarización de Políticas Estrictas de Seguridad de Contraseñas

## 1. Contexto y Definición del Problema

En la plataforma SmartEval, el administrador del sistema cuenta con un flujo obligatorio de primer acceso (`/admin/onboarding?step=2`) que exige una contraseña robusta de al menos 12 caracteres, verificando simultáneamente 5 reglas de complejidad (longitud, mayúsculas, minúsculas, números y símbolos).

Sin embargo, las demás vías de establecimiento o actualización de contraseñas:
1. **Formulario de restablecimiento (`/auth/reset-password`):** Solo valida `password.length >= 6` en el cliente y en `AuthService.updatePassword`.
2. **Formulario de registro público (`/auth`):** Solo valida `password.length < 6` en `AuthService.signUp`.
3. **Registro administrativo de docentes (`AuthService.registerDocente`):** Solo valida `password.length < 6`.

Esta discrepancia abre una brecha de seguridad que permite que cualquier usuario o administrador degrade su contraseña a una clave vulnerable (como `123456` o `password`), anulando los beneficios de seguridad establecidos durante el onboarding.

---

## 2. Metas y No-Metas (Goals & Non-Goals)

### Metas (Goals)
- **G-1 (Única Fuente de Verdad):** Crear un módulo puro y centralizado (`frontend/src/core/utils/password-validator.ts`) que defina formalmente los 5 criterios de seguridad y devuelva un análisis detallado (reglas cumplidas, porcentaje de fortaleza y validez global).
- **G-2 (Componente Reutilizable de Fortaleza):** Crear un componente UI reusable (`PasswordStrengthMeter.tsx`) que renderice la barra de progreso de fortaleza y la lista de verificación (checklist) con tokens de diseño `DESIGN.md`.
- **G-3 (Endurecimiento de `/auth/reset-password`):** Integrar la validación y el medidor interactivo en `ResetPasswordForm.tsx`, impidiendo el envío a menos que se cumplan las 5 reglas y coincidan las contraseñas.
- **G-4 (Endurecimiento de `/auth`):** Proteger el registro en `AuthForm.tsx`, mostrando retroalimentación en tiempo real cuando se intenta crear una cuenta con contraseña débil.
- **G-5 (Defensa en Profundidad en `AuthService`):** Aplicar validación estricta en los métodos `updatePassword`, `signUp` y `registerDocente` de `AuthService.ts` para rechazar cualquier contraseña insegura previo a su envío a Supabase Auth.
- **G-6 (Alineación de Onboarding):** Refactorizar `AdminOnboardingView.tsx` para consumir la utilidad centralizada, eliminando lógica duplicada.

### No-Metas (Non-Goals)
- No se modifica el esquema de base de datos ni RLS (las contraseñas residen cifradas con bcrypt/argon2 dentro de `auth.users` gestionado por Supabase Auth).
- No se altera el flujo de inicio de sesión (`signInWithPassword`): los usuarios con contraseñas históricas existentes aún podrán ingresar sin bloqueos forzados de login.
- No se alteran los estilos matemáticos ni librerías KaTeX.

---

## 3. Arquitectura de la Solución

### Diagrama de Dependencias y Flujo de Validación

```mermaid
flowchart TD
    subgraph Core["Capa Core"]
        PV["password-validator.ts<br/>(validatePasswordStrength)"]
    end

    subgraph UI["Componentes Frontend"]
        PSM["PasswordStrengthMeter.tsx<br/>(Barra + Checklist)"]
        RPF["ResetPasswordForm.tsx<br/>(/auth/reset-password)"]
        AF["AuthForm.tsx<br/>(/auth)"]
        AOV["AdminOnboardingView.tsx<br/>(/admin/onboarding)"]
    end

    subgraph Service["Capa de Servicios"]
        AS["AuthService.ts<br/>(signUp, updatePassword, registerDocente)"]
    end

    subgraph Backend["Infraestructura"]
        SB["Supabase Auth API<br/>(auth.users)"]
    end

    PV --> PSM
    PV --> AS
    PSM --> RPF
    PSM --> AF
    PSM --> AOV
    RPF --> AS
    AF --> AS
    AOV --> AS
    AS --> SB
```

---

## 4. Decisiones Técnicas y Contratos de Datos

### D-1: Contrato de la Utilidad `password-validator.ts`

```typescript
export interface PasswordRule {
    id: 'length' | 'uppercase' | 'lowercase' | 'number' | 'special';
    label: string;
    valid: boolean;
}

export interface PasswordValidationResult {
    isValid: boolean;
    passedCount: number;
    totalCount: number;
    rules: PasswordRule[];
}

export const PASSWORD_RULES_DEFINITIONS = [
    {
        id: 'length' as const,
        label: 'Mínimo 12 caracteres',
        test: (pwd: string) => (pwd || '').length >= 12,
    },
    {
        id: 'uppercase' as const,
        label: 'Al menos una letra mayúscula (A-Z)',
        test: (pwd: string) => /[A-Z]/.test(pwd || ''),
    },
    {
        id: 'lowercase' as const,
        label: 'Al menos una letra minúscula (a-z)',
        test: (pwd: string) => /[a-z]/.test(pwd || ''),
    },
    {
        id: 'number' as const,
        label: 'Al menos un dígito numérico (0-9)',
        test: (pwd: string) => /[0-9]/.test(pwd || ''),
    },
    {
        id: 'special' as const,
        label: 'Al menos un carácter especial (!@#$%^&*...)',
        test: (pwd: string) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pwd || ''),
    },
];

export function validatePasswordStrength(password: string): PasswordValidationResult;
```

### D-2: Componente UI `PasswordStrengthMeter.tsx`

Propiedades del componente:
- `password: string`: Contraseña actual para calcular y renderizar en tiempo real.
- `showRules?: boolean`: Bandera para mostrar la cuadrícula de las 5 reglas (por defecto `true`).
- `compact?: boolean`: Variante compacta para formularios reducidos (como `/auth`).

Garantías de Diseño (`DESIGN.md`):
- Uso estricto de clases semánticas: `bg-surface`, `border-border`, `text-heading`, `text-neutral`, `text-success`, `text-warning`, `text-error`.
- Prevención de anti-patrones Impeccable (sin gradientes no autorizados, sin bordes conflictivos en esquinas redondeadas).

### D-3: Comportamiento en `ResetPasswordForm.tsx`

1. Se reemplaza `isMinLength = password.length >= 6` por:
   ```typescript
   const passwordValidation = useMemo(() => validatePasswordStrength(password), [password]);
   const isMatch = password === confirmPassword && confirmPassword.length > 0;
   const canSubmit = passwordValidation.isValid && isMatch && !loading;
   ```
2. Debajo del campo de confirmación, se incrusta `<PasswordStrengthMeter password={password} />`.
3. Al intentar someter el formulario, si `!passwordValidation.isValid`, se emite `feedback.error` descriptivo y se bloquea el despacho.

### D-4: Comportamiento en `AuthForm.tsx`

1. La pantalla `/auth` está orientada primordialmente al inicio de sesión diario. Para preservar un diseño limpio y evitar sobrecargar la interfaz, no se incluirá `PasswordStrengthMeter` en esta vista.
2. Al pulsar "Crear Cuenta" (`handleSignUp`):
   - Se evalúa `validatePasswordStrength(password)`.
   - Si la contraseña no satisface los 5 criterios, se detiene inmediatamente el proceso y se emite una alerta descriptiva mediante `feedback.error('Contraseña no segura', 'La contraseña debe contener al menos 12 caracteres, incluir mayúsculas, minúsculas, números y un carácter especial.')`.
   - Si cumple con la totalidad de los requisitos, se procede a invocar `AuthService.signUp(cleanEmail, password)`.
3. Al pulsar "Iniciar Sesión", no se evalúan las políticas de 12 caracteres para garantizar compatibilidad con cuentas preexistentes.

### D-5: Defensa en Profundidad en `AuthService.ts`

En los métodos de mutación de credenciales:
- `signUp(cleanEmail, password, nombreCompleto)`
- `updatePassword(newPassword)`
- `registerDocente(cleanEmail, password, nombreCompleto)`

Se reemplaza la validación `password.length < 6` por:
```typescript
const validation = validatePasswordStrength(password);
if (!validation.isValid) {
    throw new Error('La contraseña debe cumplir con las políticas de seguridad (mínimo 12 caracteres, mayúscula, minúscula, número y carácter especial).');
}
```

---

## 5. Riesgos y Mitigaciones

| Riesgo | Impacto | Mitigación |
| :--- | :--- | :--- |
| **Usuarios existentes con contraseñas de menos de 12 caracteres no pueden ingresar** | Alto | El login (`signInWithPassword`) NO valida las 5 reglas, solo la creación o reseteo de claves. Los usuarios antiguos ingresan normalmente hasta que decidan cambiar su clave. |
| **Divergencia entre cliente y pruebas de backend** | Medio | Vitest ejecuta pruebas directas sobre `password-validator.ts` y sobre `AuthService.ts` validando contraseñas débiles, medias y seguras. |
| **Violación de tokens de diseño Impeccable** | Bajo | Ejecución de `pnpm run design:detect` tras la implementación para asegurar conformidad con la paleta UTalca `#004AC6`. |

---

## 6. Estrategia de Verificación y Criterios de Aceptación

1. **Pruebas Unitarias de Utilidad:**
   - Crear `frontend/src/test/password-validator.test.ts` con cobertura total de los 5 criterios y combinaciones de caracteres.
2. **Pruebas Unitarias de Servicio:**
   - Actualizar `frontend/src/test/AuthService.test.ts` verificando que `signUp`, `updatePassword` y `registerDocente` rechacen contraseñas de longitud < 12 o sin símbolos/mayúsculas/números.
3. **Pruebas de Componentes UI:**
   - Comprobar renderizado y reactividad en `AdminOnboardingView.test.tsx` y pruebas unitarias de `ResetPasswordForm`.
4. **Verificación Estática y Diseño:**
   - `pnpm run design:detect` (0 violaciones).
   - `pnpm exec tsc --noEmit` (0 errores de tipos).
   - `pnpm test` (100% pruebas pasando).
