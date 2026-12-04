# Tareas de Implementación: `remediate-security-hardening`

## 1. Base de Datos, RLS y Auditoría Estática (`feature-developer`)

- [x] **1.1 (`SEC-04`, `SEC-05`) Crear migración incremental `backend/dev/migrations/025_security_rls_and_definer_hardening.sql`:**
  - Crear funciones auxiliares `SECURITY DEFINER SET search_path = public, pg_temp`: `fn_rol_usuario(UUID)`, `fn_es_admin(UUID)` y `fn_es_gestor_o_docente(UUID, UUID)`.
  - Fijar `SET search_path = public, pg_temp` en las 8 funciones `SECURITY DEFINER` existentes (`handle_user_deleted`, `handle_tabla_usuario_deleted`, `fn_es_curso_publico`, `fn_puede_estudiante_acceder_curso`, `fn_puede_estudiante_acceder_evaluacion`, `fn_puede_ver_gestores_curso`, `fn_es_titular_o_admin_curso`, `fn_puede_gestionar_evaluacion`).
  - Reemplazar las políticas permisivas `USING (true)` / `WITH CHECK (true)` en `tabla_usuario`, `tabla_curso`, `tabla_archivo` (incluyendo guarda `INV-FILE-01` en `INSERT`/`UPDATE`) y `storage.objects` (`material-evaluaciones`).
- [x] **1.2 (`SEC-04`, `SEC-05`) Sincronizar archivos maestros de base de datos:**
  - Reflejar los helpers `SECURITY DEFINER` y los `SET search_path = public, pg_temp` en `backend/dev/schema.sql`.
  - Reflejar las políticas restrictivas de `tabla_usuario`, `tabla_curso`, `tabla_archivo` y `storage.objects` (y `SET search_path = public, pg_temp` en funciones definidas allí) en `backend/dev/rls_policies.sql`.
  - Actualizar las políticas de `storage.objects` en `backend/dev/storage-bucket.sql`.
- [x] **1.3 (`SEC-05`) Corregir `scripts/audit-db-security.mjs`:**
  - Analizar `schema.sql` y `rls_policies.sql` completos para detectar funciones `SECURITY DEFINER` (incluso cuando el modificador aparece tras el cuerpo `$$ LANGUAGE ... SECURITY DEFINER`) que no incluyan `pg_temp` en `SET search_path`.
  - Detectar políticas con `USING (true)` o `WITH CHECK (true)` en todas las operaciones (`SELECT`, `INSERT`, `UPDATE`, `DELETE`, `ALL`).

## 2. Hardening BFF Astro y `ai-service` (`feature-developer`)

- [x] **2.1 (`SEC-01`, `SEC-07`) Configurar variables y dependencias de seguridad en `ai-service`:**
  - Agregar `INTERNAL_ADMIN_KEY` y `ALLOWED_ORIGINS` (con fallback a `SITE_URL` y localhost de desarrollo) en `ai-service/core/config.py`.
  - Reemplazar `allow_origins=["*"]` en `ai-service/main.py` por `settings.resolved_allowed_origins` (o lista parseada desde `ALLOWED_ORIGINS`).
  - Implementar dependencia `verify_internal_admin_key` (comparación en tiempo constante `hmac.compare_digest` contra `INTERNAL_ADMIN_KEY` o fallback `SUPABASE_SERVICE_ROLE_KEY`) y aplicarla a nivel de `router` en `ai-service/api/v1/admin.py`.
- [x] **2.2 (`SEC-01`) Proteger proxy BFF `frontend/src/pages/api/admin/config-ia.ts`:**
  - Validar sesión y `rol === 'ADMIN'` usando `getAuthenticatedUserProfile(request, url)` en `GET`, `PUT` y `POST` (retornar `401` si no hay sesión y `403` si `rol !== 'ADMIN'`).
  - Enviar la cabecera `X-Internal-Admin-Key` en todas las llamadas `fetch` hacia `ai-service/api/v1/admin/*`.
- [x] **2.3 (`SEC-02`) Restringir rol en `frontend/src/pages/api/docente/metricas.ts`:**
  - Exigir `callerProfile.rol === 'DOCENTE' || callerProfile.rol === 'ADMIN'`, retornando `403 Forbidden` a cuentas `ESTUDIANTE`.
- [x] **2.4 (`SEC-03`) Blindar propiedad y rol en endpoints de notificaciones y push:**
  - En `frontend/src/pages/api/notificaciones/mark-read.ts`: exigir `user` autenticado (`401`) incluso cuando se envíe `body.id`, y aplicar siempre `.eq('ref_usuario', user.id)`.
  - En `frontend/src/pages/api/push/unsubscribe.ts`: exigir `user` autenticado (`401`) y filtrar `.eq('ref_usuario', user.id)` al eliminar la suscripción.
  - En `frontend/src/pages/api/notificaciones/dispatch.ts`: restringir la ejecución a `DOCENTE`, `ADMIN` o usuarios presentes en `tabla_gestor_curso` para el curso/evaluación destino (`403` en caso contrario).
- [x] **2.5 (`SEC-06`) Corregir fallback de perfil sintético a `'ESTUDIANTE'`:**
  - Cambiar el fallback por defecto de `'DOCENTE'` a `'ESTUDIANTE'` en `frontend/src/services/access/AuthService.ts` (`getUserProfile`) y `frontend/src/core/utils/serverAuth.ts` (`getAuthenticatedUserProfile`).

## 3. Pruebas Automatizadas y Verificación Integral (`qa-tester`)

- [x] **3.1 (`SEC-01`, `SEC-02`, `SEC-03`, `SEC-06`) Agregar y ejecutar tests unitarios en Frontend (Vitest):**
  - Cubrir `config-ia.ts` (`401`/`403` y reenvío de `X-Internal-Admin-Key`), `metricas.ts` (`403` a `ESTUDIANTE`), `mark-read.ts` (`401` anónimo y filtro `ref_usuario`), `unsubscribe.ts` (`401` anónimo y filtro `ref_usuario`), `dispatch.ts` (`403` a estudiante no gestor) y fallback `'ESTUDIANTE'` en `AuthService`/`serverAuth`.
  - Ejecutar `pnpm --dir frontend test:run` (o `pnpm --dir frontend exec vitest run`).
- [x] **3.2 (`SEC-01`, `SEC-07`) Agregar y ejecutar tests en `ai-service` (Pytest):**
  - Validar rechazo `401`/`403` en `/api/v1/admin/*` sin/con `X-Internal-Admin-Key` inválida y aceptación con clave válida; verificar configuración CORS desde `ALLOWED_ORIGINS`.
  - Ejecutar `pytest` en `ai-service/`.
- [x] **3.3 (`SEC-04`, `SEC-05`) Verificación de seguridad de BD y build final:**
  - Ejecutar `pnpm run audit:db` y confirmar `0` hallazgos críticos o altos.
  - Ejecutar `pnpm --dir frontend build` (`astro build`) para validar compilación SSR sin errores de tipos o bundling.
