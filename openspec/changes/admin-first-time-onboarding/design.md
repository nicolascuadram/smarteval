# Design: Onboarding Seguro, Configuración en .env y Cambio Obligatorio de Contraseña para el Administrador

## Context
Ver `proposal.md` para la motivación de esta iniciativa.
Actualmente, el archivo [`backend/dev/init_admin.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/init_admin.sql) crea la cuenta de administrador con el correo fijo `admin@smarteval.cl` y la contraseña `Admin1234!`. Esto genera dos problemas:
1. Si dicho correo no existe, el administrador no puede utilizar el canal de recuperación de contraseña vía Brevo (SMTP).
2. Cualquier instancia desplegada mantiene credenciales predecibles si el usuario no modifica manualmente los scripts SQL internos antes de ejecutar `pnpm run setup`.

Adicionalmente, la validación de correo en [`AuthService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/access/AuthService.ts) restringía todas las cuentas a dominios institucionales de la UTalca o `@smarteval.cl`, impidiendo que el administrador configure una casilla de correo corporativa o personal estándar.

## Goals / Non-Goals

**Goals:**
- Configurar la variable `ADMIN_EMAIL` en `.env` (con fallback dinámico a `admin@smarteval.cl` si no se especifica).
- Generar una contraseña temporal aleatoria criptográficamente segura de 16 caracteres durante `scripts/setup.mjs` / `scripts/init-db.mjs` e imprimirla claramente en consola.
- Incorporar la columna `requiere_cambio_clave BOOLEAN DEFAULT FALSE NOT NULL` en `tabla_usuario` mediante la migración `022_admin_onboarding_password_reset.sql`, inicializándola en `TRUE` exclusivamente para la cuenta de administrador inicial.
- Sincronizar el esquema maestro en `backend/dev/schema.sql` y `backend/dev/rls_policies.sql`.
- Separar las validaciones de correo en `AuthService.ts`:
  - `isInstitutionalEmail(email)`: Exclusivo para estudiantes y docentes (`@utalca.cl` y `@alumnos.utalca.cl`).
  - `isAdminEmailValid(email)`: Exclusivo para administradores, aceptando cualquier correo que cumpla con el estándar RFC 5322.
- Implementar la vista de onboarding en dos pasos en `/admin/onboarding` sin sidebar ni elementos distractores:
  - **Paso 1:** Envío de correo de verificación al email del administrador.
  - **Paso 2:** Cambio obligatorio de contraseña con política estricta de al menos 12 caracteres (mayúsculas, minúsculas, números y símbolos).
- Proteger rutas en [`AuthGuard.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/AuthGuard.tsx) para confinar al administrador en `/admin/onboarding` mientras `requiere_cambio_clave === true`.

**Non-Goals:**
- No se modifica el flujo de inicio de sesión de estudiantes ni de docentes regulares.
- No se altera la autenticación institucional con Microsoft Azure AD (OAuth).
- No se implementa autenticación multifactor (MFA/TOTP) en esta fase (queda como evolución futura).

---

## Decisions

### 1. Estado en Base de Datos y Función RPC de Desactivación
- **Decisión:** Agregar la columna `requiere_cambio_clave BOOLEAN DEFAULT FALSE NOT NULL` en `public.tabla_usuario` y una función RPC segura `public.fn_completar_onboarding_admin()`.
- **Justificación:** Al estar en `tabla_usuario`, el valor viaja en `$userProfile` automáticamente tras el login. `AuthGuard` puede leerlo de inmediato sin latencia ni peticiones HTTP adicionales.
- **Seguridad:** La función RPC utiliza `SECURITY DEFINER` y verifica que el usuario autenticado (`auth.uid()`) posea el rol `ADMIN`, evitando que un usuario común altere este flag.

### 2. Separación de Validadores de Correo en el Frontend
- **Decisión:** Mantener `isInstitutionalEmail` estricto para estudiantes y profesores, y crear `isAdminEmailValid(email: string): boolean` en `AuthService.ts`.
- **Regla:**
  ```typescript
  static isAdminEmailValid(email: string): boolean {
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      return emailRegex.test(email.trim());
  }
  ```
- **Justificación:** Los estudiantes y docentes de la Universidad de Talca deben estar obligatoriamente sujetos a las cuentas institucionales `@utalca.cl` o `@alumnos.utalca.cl`. El administrador del sistema, en cambio, puede pertenecer a un departamento externo, consultor o tener una cuenta técnica de cualquier dominio.

### 3. Generación Criptográfica en Setup e Inyección SQL
- **Decisión:** En `scripts/setup.mjs` y `scripts/init-db.mjs`:
  - Leer `ADMIN_EMAIL` del archivo `.env`.
  - Generar la contraseña inicial con `crypto.randomBytes(12).toString('base64url').slice(0, 16)`.
  - Pasar los valores de forma segura a `init_admin.sql` mediante variables `psql -v admin_email='...' -v admin_pass='...'`.
  - Imprimir en consola una tarjeta destacada con las credenciales y la advertencia de cambio obligatorio.

### 4. Política Estricta de Contraseña de 12+ Caracteres
- **Decisión:** Exigir como mínimo 12 caracteres para la nueva contraseña del administrador.
- **Criterios de Aceptación:**
  1. Mínimo 12 caracteres.
  2. Al menos una letra mayúscula (`[A-Z]`).
  3. Al menos una letra minúscula (`[a-z]`).
  4. Al menos un dígito numérico (`[0-9]`).
  5. Al menos un carácter especial (`[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]`).
- **Feedback Visual:** La interfaz del Paso 2 incluirá un medidor de fortaleza y checklist interactivo en tiempo real que valide cada regla conforme el administrador escribe.

### 5. Flujo de Navegación y Confinamiento en `AuthGuard`
- **Decisión:** Si `user.rol === 'ADMIN'` y `user.requiere_cambio_clave === true`:
  - Cualquier ruta que comience con `/admin` diferente a `/admin/onboarding` redirige de inmediato a `/admin/onboarding`.
  - La ruta `/admin/onboarding` utiliza un layout aislado sin sidebar para impedir navegación prematura.
  - Al completar el Paso 2, se actualiza el perfil en `$userProfile` (`requiere_cambio_clave = false`) y se redirige automáticamente al dashboard principal `/admin/docentes`.

---

## Diagramas de Flujo y Secuencia

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Administrador
    participant CLI as pnpm run setup
    participant UI as SmartEval UI (/auth)
    participant Guard as AuthGuard
    participant Onboarding as /admin/onboarding
    participant Supabase as Supabase Auth & DB
    participant SMTP as Brevo (SMTP Relay)

    CLI->>Supabase: 1. Aprovisiona Admin con ADMIN_EMAIL y clave aleatoria (requiere_cambio_clave = TRUE)
    CLI-->>Admin: Muestra credenciales temporales en consola

    Admin->>UI: 2. Inicia sesión con credenciales temporales
    UI->>Supabase: signInWithPassword(ADMIN_EMAIL, tempPass)
    Supabase-->>UI: Sesión autenticada (rol: ADMIN, requiere_cambio_clave: true)
    UI->>Guard: Intenta entrar a /admin/docentes
    Guard->>Onboarding: Detecta requiere_cambio_clave === true -> Redirige a /admin/onboarding

    Note over Onboarding: Paso 1: Confirmación de Correo
    Admin->>Onboarding: Clic en "Enviar Correo de Verificación"
    Onboarding->>Supabase: resetPasswordForEmail(ADMIN_EMAIL, redirect: /admin/onboarding?step=2)
    Supabase->>SMTP: Despacha correo transaccional
    SMTP-->>Admin: Entrega correo con enlace seguro

    Admin->>Onboarding: 3. Abre enlace del correo (/admin/onboarding?step=2#access_token=...)
    Note over Onboarding: Supabase emite evento PASSWORD_RECOVERY (correo confirmado)
    Note over Onboarding: Paso 2: Establecer Nueva Contraseña
    Admin->>Onboarding: Ingresa nueva contraseña (12+ caracteres robustos)
    Onboarding->>Supabase: updateUser({ password: newPassword })
    Onboarding->>Supabase: rpc('fn_completar_onboarding_admin')
    Supabase-->>Onboarding: requiere_cambio_clave = FALSE
    Onboarding->>UI: Redirige al Dashboard (/admin/docentes)
```

---

## Contratos de Datos y Esquemas

### 1. Migración SQL `backend/dev/migrations/022_admin_onboarding_password_reset.sql`
```sql
-- Migración 022: Onboarding de Administrador y Control de Cambio Obligatorio de Clave
ALTER TABLE public.tabla_usuario 
ADD COLUMN IF NOT EXISTS requiere_cambio_clave BOOLEAN DEFAULT FALSE NOT NULL;

-- Función RPC segura para completar el onboarding y desbloquear el panel
CREATE OR REPLACE FUNCTION public.fn_completar_onboarding_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_user_rol public.rol_usuario;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Usuario no autenticado.';
    END IF;

    SELECT rol INTO v_user_rol FROM public.tabla_usuario WHERE id = v_user_id;

    IF v_user_rol != 'ADMIN' THEN
        RAISE EXCEPTION 'Solo los administradores pueden completar este onboarding.';
    END IF;

    UPDATE public.tabla_usuario
    SET 
        requiere_cambio_clave = FALSE,
        updated_at = NOW()
    WHERE id = v_user_id;

    RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.fn_completar_onboarding_admin() TO authenticated;
```

### 2. Actualización de Tipos TypeScript (`database.types.ts`)
```typescript
export interface Usuario {
    id: string;
    nombre_completo: string;
    correo: string;
    rol: RolUsuario;
    requiere_cambio_clave: boolean;
    created_at: string;
    updated_at: string;
}
```

---

## Risks / Trade-offs

- **[Riesgo] Ausencia o fallo de configuración SMTP en entornos locales de desarrollo:**
  - *Mitigación:* Si la llamada a `resetPasswordForEmail` falla por falta de credenciales SMTP en `.env`, el Paso 1 de onboarding presentará un mensaje de diagnóstico orientando a configurar `SMTP_USER` y `SMTP_PASS` en `.env`.
- **[Riesgo] Contraseñas débiles ingresadas por el administrador:**
  - *Mitigación:* Se implementa validación con regex y checklist visual en tiempo real en el formulario, bloqueando el botón de confirmación hasta satisfacer el 100% de las 5 reglas de complejidad y los 12 caracteres mínimos.
- **[Riesgo] Sesión de recuperación expirada o enlace reutilizado:**
  - *Mitigación:* Si el enlace en el correo caduca, la vista del Paso 2 detecta la invalidez de la sesión y muestra un botón para volver al Paso 1 y solicitar un nuevo enlace de forma segura.
