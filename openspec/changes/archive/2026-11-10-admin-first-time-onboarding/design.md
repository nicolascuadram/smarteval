# Design: Onboarding Seguro, Configuración en .env y Cambio Obligatorio de Contraseña para el Administrador

## Context
Ver `proposal.md` para la motivación de esta iniciativa.
En el flujo previo, el script `scripts/setup.mjs` ejecutaba de forma monolítica la creación de la cuenta de administrador antes de que el usuario tuviera oportunidad de editar el archivo `.env` recién generado. Como resultado, la cuenta siempre se creaba con el correo por defecto `admin@smarteval.cl` y la clave fija `Admin1234!`.

Para resolver esto, se rediseña el ciclo de vida operativo desacoplando la creación del administrador de `pnpm run setup`, introduciendo el comando `pnpm run init-admin` (que lee el correo configurado por el usuario en `.env`), agregando una validación pre-vuelo en los scripts de entorno (`dev`, `prod`, `tunnel`) que impida arrancar el sistema si no existe un administrador, y manteniendo la protección de onboarding en dos pasos con clave de 12+ caracteres.

## Goals / Non-Goals

**Goals:**
- Desacoplar `pnpm run setup` para que NO cree la cuenta del administrador: solo instala dependencias, genera `.env`, levanta los servicios base e inicializa el esquema y migraciones.
- Mostrar al final de `pnpm run setup` la lista clara de configuraciones pendientes en `.env`:
  - Azure AD: `AZURE_CLIENT_ID` y `AZURE_SECRET` (omitiendo la Redirect URI que se calcula automáticamente).
  - Servidor SMTP Brevo: `SMTP_ADMIN_EMAIL`, `SMTP_USER` y `SMTP_PASS`.
  - Inteligencia Artificial: `OPENROUTER_API_KEY`.
  - Administrador: `ADMIN_EMAIL`.
- Implementar [`scripts/init-admin.mjs`](file:///c:/Users/nikoc/Desktop/Github/smarteval/scripts/init-admin.mjs) (`pnpm run init-admin`):
  - Valida que `ADMIN_EMAIL` esté definido en `.env` y sea un formato válido RFC 5322.
  - Genera una clave aleatoria de 16 caracteres criptográficos.
  - Ejecuta el aprovisionamiento en la base de datos con `requiere_cambio_clave = TRUE`.
  - Imprime las credenciales generadas en consola con advertencia de cambio obligatorio.
- Implementar verificación pre-vuelo [`scripts/check-admin-exists.mjs`](file:///c:/Users/nikoc/Desktop/Github/smarteval/scripts/check-admin-exists.mjs) en los comandos de arranque (`pnpm run dev`, `prod`, `tunnel`):
  - Verifica si existe al menos un usuario con `rol = 'ADMIN'` en `tabla_usuario`.
  - Si no existe, detiene la ejecución inmediatamente con mensaje explícito indicando ejecutar `pnpm run init-admin`.
- Incorporar la columna `requiere_cambio_clave BOOLEAN DEFAULT FALSE NOT NULL` en `tabla_usuario` mediante la migración `022_admin_onboarding_password_reset.sql`, sincronizada con `schema.sql` y `rls_policies.sql`.
- Separar las validaciones de correo en `AuthService.ts`:
  - `isInstitutionalEmail(email)`: Exclusivo para estudiantes y docentes (`@utalca.cl` y `@alumnos.utalca.cl`).
  - `isAdminEmailValid(email)`: Exclusivo para administradores, aceptando cualquier correo que cumpla con el estándar RFC 5322.
- Implementar la vista de onboarding en dos pasos en `/admin/onboarding` sin sidebar ni elementos distractores:
  - **Paso 1:** Envío de correo de verificación al email del administrador.
  - **Paso 2:** Cambio obligatorio de contraseña con política estricta de al menos 12 caracteres (mayúsculas, minúsculas, números y símbolos).
- Proteger rutas en [`AuthGuard.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/auth/AuthGuard.tsx) para confinar al administrador en `/admin/onboarding` mientras `requiere_cambio_clave === true`.

**Non-Goals:**
- No se altera la autenticación institucional de docentes y estudiantes vía Microsoft Azure AD.
- No se modifica el catálogo de modelos de IA ni los pipelines generativos.

---

## Decisions

### 1. Desacoplamiento Operativo: Setup vs. Init-Admin
- **Decisión:** Remover la invocación de `init_admin.sql` de `scripts/init-db.mjs` y `scripts/setup.mjs`.
- **Razón:** El usuario necesita clonar el repositorio, ejecutar `pnpm run setup` para que se generen las llaves criptográficas y la plantilla `.env`, luego editar `.env` con sus credenciales reales de Azure, Brevo, OpenRouter y `ADMIN_EMAIL`, y recién entonces aprovisionar la cuenta admin con `pnpm run init-admin`.
- **Flujo en Consola:** Al terminar `setup.mjs`, se imprimen las 4 áreas de configuración pendientes y el llamado a la acción: `pnpm run init-admin`.

### 2. Guardián Pre-Vuelo de Entornos (`check-admin-exists.mjs`)
- **Decisión:** Crear el script `scripts/check-admin-exists.mjs` e integrarlo en `package.json` para los comandos `dev`, `prod` y `tunnel`.
- **Comportamiento:**
  1. Comprueba si el contenedor `db` responde a `pg_isready`. Si no, levanta temporalmente `docker compose up -d db` y espera hasta 30 segundos.
  2. Ejecuta `SELECT COUNT(*) FROM public.tabla_usuario WHERE rol = 'ADMIN';`.
  3. Si el conteo es 0, imprime un banner de error bloqueante y finaliza con `process.exit(1)`, impidiendo que la aplicación se levante sin un administrador válido.
  4. Si existe al menos un administrador, finaliza con código 0 y permite que el comando principal continúe.

### 3. Estado en Base de Datos y Función RPC de Desactivación
- **Decisión:** Agregar la columna `requiere_cambio_clave BOOLEAN DEFAULT FALSE NOT NULL` en `public.tabla_usuario` y una función RPC segura `public.fn_completar_onboarding_admin()`.
- **Justificación:** Al estar en `tabla_usuario`, el valor viaja en `$userProfile` automáticamente tras el login. `AuthGuard` puede leerlo de inmediato sin latencia ni peticiones HTTP adicionales.
- **Seguridad:** La función RPC utiliza `SECURITY DEFINER` y verifica que el usuario autenticado (`auth.uid()`) posea el rol `ADMIN`, evitando que un usuario común altere este flag.

### 4. Separación de Validadores de Correo en el Frontend
- **Decisión:** Mantener `isInstitutionalEmail` estricto para estudiantes y profesores, y crear `isAdminEmailValid(email: string): boolean` en `AuthService.ts`.
- **Regla:**
  ```typescript
  static isAdminEmailValid(email: string): boolean {
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      return emailRegex.test(email.trim());
  }
  ```

### 5. Política Estricta de Contraseña de 12+ Caracteres
- **Decisión:** Exigir como mínimo 12 caracteres para la nueva contraseña del administrador.
- **Criterios de Aceptación:**
  1. Mínimo 12 caracteres.
  2. Al menos una letra mayúscula (`[A-Z]`).
  3. Al menos una letra minúscula (`[a-z]`).
  4. Al menos un dígito numérico (`[0-9]`).
  5. Al menos un carácter especial (`[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]`).
- **Feedback Visual:** La interfaz del Paso 2 incluye un medidor de fortaleza y checklist interactivo en tiempo real que valida cada regla conforme el administrador escribe.

---

## Diagramas de Flujo y Secuencia

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Operador / Desarrollador
    actor Admin as Administrador
    participant Setup as pnpm run setup
    participant Env as Archivo .env
    participant InitAdmin as pnpm run init-admin
    participant Start as pnpm run prod / dev
    participant Check as check-admin-exists.mjs
    participant UI as SmartEval UI
    participant Supabase as Supabase DB & Auth

    Dev->>Setup: 1. Clona repo y ejecuta pnpm run setup
    Setup->>Env: Genera .env con llaves criptográficas y plantillas
    Setup->>Supabase: Levanta contenedores e inicializa esquema base
    Setup-->>Dev: Muestra lista de variables pendientes y avisa correr init-admin

    Dev->>Env: 2. Edita .env (agrega ADMIN_EMAIL, SMTP, Azure, OpenRouter)

    Dev->>InitAdmin: 3. Ejecuta pnpm run init-admin
    InitAdmin->>Env: Lee ADMIN_EMAIL
    InitAdmin->>InitAdmin: Genera clave aleatoria de 16 caracteres
    InitAdmin->>Supabase: Crea Admin en auth.users y tabla_usuario (requiere_cambio_clave = TRUE)
    InitAdmin-->>Dev: Imprime credenciales temporales en consola

    Dev->>Start: 4. Ejecuta pnpm run prod / dev
    Start->>Check: Valida pre-vuelo: SELECT 1 FROM tabla_usuario WHERE rol = 'ADMIN'
    Check-->>Start: Verificación exitosa (Admin existe) -> Levanta contenedores y app

    Admin->>UI: 5. Inicia sesión con credenciales temporales
    UI->>UI: AuthGuard detecta requiere_cambio_clave -> Confinado en /admin/onboarding
    Note over UI: Paso 1: Envío de correo de validación vía Brevo
    Note over UI: Paso 2: Nueva contraseña segura (12+ caracteres)
    UI->>Supabase: updateUser + rpc('fn_completar_onboarding_admin')
    UI->>Admin: Redirige a /admin/docentes (Onboarding finalizado)
```

---

## Contratos de Datos y Esquemas

### 1. Migración SQL `backend/dev/migrations/022_admin_onboarding_password_reset.sql`
```sql
ALTER TABLE public.tabla_usuario 
ADD COLUMN IF NOT EXISTS requiere_cambio_clave BOOLEAN DEFAULT FALSE NOT NULL;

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

---

## Risks / Trade-offs

- **[Riesgo] El usuario intenta levantar `dev`, `prod` o `tunnel` antes de correr `init-admin`:**
  - *Mitigación:* `check-admin-exists.mjs` intercepta la llamada, aborta el arranque con código 1 e imprime instrucciones paso a paso para ejecutar `pnpm run init-admin`.
- **[Riesgo] Ausencia o fallo de configuración SMTP en entornos locales de desarrollo:**
  - *Mitigación:* Si la llamada a `resetPasswordForEmail` falla por falta de credenciales SMTP en `.env`, el Paso 1 de onboarding presenta un mensaje orientando a configurar `SMTP_USER` y `SMTP_PASS` en `.env`.
- **[Riesgo] Contraseñas débiles ingresadas por el administrador:**
  - *Mitigación:* Se implementa validación con regex y checklist visual en tiempo real en el formulario, bloqueando el botón de confirmación hasta satisfacer el 100% de las 5 reglas de complejidad y los 12 caracteres mínimos.
