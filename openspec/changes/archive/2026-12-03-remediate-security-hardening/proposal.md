# Propuesta de Cambio: `remediate-security-hardening`

## Qué cambia

Este cambio implementa la remediación integral de los 7 hallazgos de seguridad y control de acceso identificados en la auditoría del sistema (`SEC-01` a `SEC-07`):

1. **`SEC-01` — Autenticación administrativa BFF ↔ `ai-service`:**
   - Exigir sesión autenticada y `rol === 'ADMIN'` (`401`/`403`) en `frontend/src/pages/api/admin/config-ia.ts` (`GET`, `PUT`, `POST`).
   - Proteger los endpoints `/api/v1/admin/*` en `ai-service/api/v1/admin.py` mediante la dependencia `verify_internal_admin_key` validando la cabecera `X-Internal-Admin-Key` contra `INTERNAL_ADMIN_KEY` (con respaldo a `SUPABASE_SERVICE_ROLE_KEY`).
2. **`SEC-02` — Control de rol en métricas docentes:**
   - Exigir `rol === 'DOCENTE' || rol === 'ADMIN'` en `frontend/src/pages/api/docente/metricas.ts`, retornando `403` a cuentas `ESTUDIANTE` (incluyendo ayudantes sin rol docente).
   - Mantener `DocenteLayout.astro` restringido al portal docente.
3. **`SEC-03` — Propiedad y rol en endpoints de notificaciones y Web Push:**
   - Exigir sesión autenticada (`401`) y filtrar por propiedad (`ref_usuario = user.id`) en `frontend/src/pages/api/notificaciones/mark-read.ts` y `frontend/src/pages/api/push/unsubscribe.ts`.
   - Restringir `frontend/src/pages/api/notificaciones/dispatch.ts` a usuarios con rol `DOCENTE`, `ADMIN` o gestores asignados en `tabla_gestor_curso` para el curso/evaluación destino (`403` si es estudiante común).
4. **`SEC-04` — Endurecimiento de políticas RLS en PostgreSQL y Storage:**
   - Eliminar las políticas permisivas `USING (true)` / `WITH CHECK (true)` en `tabla_usuario`, `tabla_curso`, `tabla_archivo` y `storage.objects` (`material-evaluaciones`) mediante la migración incremental `backend/dev/migrations/025_security_rls_and_definer_hardening.sql`.
   - Incorporar funciones auxiliares `SECURITY DEFINER` (`fn_es_admin`, `fn_rol_usuario`, `fn_es_gestor_o_docente`) para evitar recursión infinita en `tabla_usuario` y blindar la invariante `INV-FILE-01` en `INSERT`/`UPDATE` de `tabla_archivo`.
   - Sincronizar `backend/dev/schema.sql`, `backend/dev/rls_policies.sql` y `backend/dev/storage-bucket.sql`.
5. **`SEC-05` — Hardening de `SECURITY DEFINER` y auditoría estática:**
   - Fijar `SET search_path = public, pg_temp` en las 8 funciones `SECURITY DEFINER` existentes que carecían de `pg_temp` o `search_path` (`handle_user_deleted`, `handle_tabla_usuario_deleted`, `fn_es_curso_publico`, `fn_puede_estudiante_acceder_curso`, `fn_puede_estudiante_acceder_evaluacion`, `fn_puede_ver_gestores_curso`, `fn_es_titular_o_admin_curso`, `fn_puede_gestionar_evaluacion`).
   - Corregir el analizador de `scripts/audit-db-security.mjs` para inspeccionar `schema.sql` + `rls_policies.sql` y detectar sin falsos negativos tanto funciones `SECURITY DEFINER` sin `pg_temp` como políticas `USING (true)` / `WITH CHECK (true)` en cualquier operación.
6. **`SEC-06` — Fallback seguro de perfil sintético:**
   - Cambiar el rol de respaldo por defecto de `'DOCENTE'` a `'ESTUDIANTE'` en `frontend/src/services/access/AuthService.ts` y `frontend/src/core/utils/serverAuth.ts` (`INV-AUTH-04`).
7. **`SEC-07` — Restricción de orígenes CORS en `ai-service`:**
   - Reemplazar `allow_origins=["*"]` en `ai-service/main.py` por una lista explícita leída desde `ALLOWED_ORIGINS` en `ai-service/core/config.py` (con fallback a `SITE_URL` y orígenes locales de desarrollo).

## Por qué

La auditoría técnica detectó superficies críticas de exposición de privilegios y fuga de datos:
- Endpoints administrativos de configuración de IA expuestos sin verificación de sesión ni secreto interno.
- Políticas RLS permisivas (`USING (true)` / `WITH CHECK (true)`) en tablas centrales y Storage que permitían lectura o mutación arbitraria vía PostgREST.
- Funciones `SECURITY DEFINER` vulnerables a secuestro de ruta de búsqueda (CWE-426) y un script `audit-db-security.mjs` incapaz de detectarlas por limitaciones de regex.
- Escalamiento implícito de rol a `'DOCENTE'` en perfiles sintéticos y CORS abierto (`*`) en el microservicio de IA.

## Capacidades Impactadas

- `system-security-hardening` (remediación principal de RLS, `SECURITY DEFINER`, CORS y auditoría estática)
- `system-admin` (autenticación `ADMIN` en `/api/admin/config-ia` y `X-Internal-Admin-Key`)
- `auth-access` (fallback `'ESTUDIANTE'` en `INV-AUTH-04` y cierre de `DEBT-AUTH-02` en `tabla_usuario`)
- `analytics-metrics` (validación de rol `DOCENTE`/`ADMIN` en `/api/docente/metricas`)
- `notification-center` (propiedad en `mark-read.ts`/`unsubscribe.ts` y autorización en `dispatch.ts`)
- `file-management` (RLS restrictivo en `tabla_archivo`, `storage.objects`, guarda `INV-FILE-01` y cierre de `DEBT-FILE-02`)
- `ai-rag-service` (dependencia `verify_internal_admin_key` en `/api/v1/admin/*` y `ALLOWED_ORIGINS` en `CORSMiddleware`)
- `academic-courses` (RLS restrictivo en `tabla_curso`)

## Fuera de Alcance (Out of Scope)

- **`DEBT-AUTH-01` (Cookies `HttpOnly` para `sb-access-token`):** La migración completa de la cookie `sb-access-token` gestionada en cliente a flujo `HttpOnly` SSR queda diferida al backlog de `auth-access`.
- **`checkOrigin: false` en `frontend/astro.config.mjs`:** Se mantiene intencionalmente deshabilitado y documentado porque la aplicación opera detrás de proxy inverso (`Caddyfile`) y túneles de acceso externo.
- **`DEBT-AUTH-03`:** Deudas técnicas de autenticación diferidas explícitamente según el triaje `TECH-02` (Opción C).
