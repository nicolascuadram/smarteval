# Diseño Técnico: `remediate-security-hardening`

## 1. Arquitectura de Seguridad y Flujos

### 1.1 Flujo de Autenticación BFF ↔ `ai-service` (`SEC-01`)

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Usuario / Cliente
    participant BFF as Astro SSR (/api/admin/config-ia.ts)
    participant Auth as serverAuth + tabla_usuario
    participant AI as FastAPI (/api/v1/admin/*)

    Admin->>BFF: GET/PUT/POST /api/admin/config-ia (Cookie / Bearer)
    BFF->>Auth: getAuthenticatedUserProfile(request, url)
    alt Sin sesión válida
        Auth-->>BFF: null
        BFF-->>Admin: 401 Unauthorized { error }
    else Sesión válida con rol != 'ADMIN'
        Auth-->>BFF: { user, rol: 'DOCENTE' | 'ESTUDIANTE' }
        BFF-->>Admin: 403 Forbidden { error }
    else Sesión válida con rol === 'ADMIN'
        Auth-->>BFF: { user, rol: 'ADMIN' }
        BFF->>AI: HTTP Request + Header "X-Internal-Admin-Key: <INTERNAL_ADMIN_KEY>"
        AI->>AI: verify_internal_admin_key() (hmac.compare_digest)
        alt Cabecera ausente o inválida
            AI-->>BFF: 401/403 { detail }
            BFF-->>Admin: 401/403 { error }
        else Cabecera válida
            AI-->>BFF: 200 OK (Payload sanitizado)
            BFF-->>Admin: 200 OK
        end
    end
```

### 1.2 Endurecimiento RLS sin Recursión (`SEC-04` y `SEC-05`)

Para evitar recursión infinita cuando las políticas de `tabla_usuario` o de otras tablas necesitan consultar el rol del usuario autenticado (`auth.uid()`), se introducen helpers `SECURITY DEFINER` con `SET search_path = public, pg_temp` que leen `public.tabla_usuario` y `public.tabla_gestor_curso` sin re-disparar las políticas RLS de `tabla_usuario`:

```mermaid
flowchart TD
    Req["Consulta PostgREST (auth.uid())"] --> Pol["Política RLS en tabla_usuario / tabla_curso / tabla_archivo / storage.objects"]
    Pol -->|"Verifica rol"| Helper1["fn_es_admin(auth.uid()) / fn_rol_usuario(auth.uid())\nSECURITY DEFINER + SET search_path = public, pg_temp"]
    Pol -->|"Verifica docencia/gestión"| Helper2["fn_es_gestor_o_docente(curso_id, auth.uid())\nSECURITY DEFINER + SET search_path = public, pg_temp"]
    Pol -->|"Guarda INV-FILE-01"| Guard["tabla_evaluacion.estado != 'OCULTO' cuando archivo es VISIBLE"]
    Helper1 -->|"Bypass RLS seguro"| TU["public.tabla_usuario"]
    Helper2 -->|"Bypass RLS seguro"| TC["public.tabla_curso + public.tabla_gestor_curso"]
```

---

## 2. Contratos de Datos, Cabeceras y Variables de Entorno

### 2.1 Cabeceras y Variables Nuevas (`SEC-01`, `SEC-07`)

| Elemento | Ubicación | Contrato / Comportamiento |
|---|---|---|
| `X-Internal-Admin-Key` | BFF `config-ia.ts` → `ai-service/api/v1/admin.py` | Cabecera HTTP obligatoria en todas las rutas de `router` (`/api/v1/admin/*`). Validada con comparación en tiempo constante (`hmac.compare_digest`). |
| `INTERNAL_ADMIN_KEY` | `ai-service/core/config.py` y `frontend` env (`process.env` / `import.meta.env`) | Secreto compartido para comunicación BFF ↔ `ai-service`. Si `INTERNAL_ADMIN_KEY` está vacío, hace fallback a `SUPABASE_SERVICE_ROLE_KEY`. Si ambos están vacíos, `verify_internal_admin_key` rechaza con `500`/`403` (fail-closed). |
| `ALLOWED_ORIGINS` | `ai-service/core/config.py` y `ai-service/main.py` | Lista separada por comas de orígenes permitidos para `CORSMiddleware` (ej. `https://smarteval.utalca.cl,http://localhost:4321`). Fallback: `[SITE_URL, "http://localhost:4321", "http://127.0.0.1:4321", "http://localhost:3000"]` deduplicado. |

### 2.2 Códigos HTTP y Reglas de Autorización por Endpoint

| Endpoint | Método | Regla de Autorización | Códigos de Error |
|---|---|---|---|
| `/api/admin/config-ia` | `GET`, `PUT`, `POST` | `getAuthenticatedUserProfile(request, url)` con `rol === 'ADMIN'` | `401` (sin sesión), `403` (rol != `'ADMIN'`) |
| `/api/v1/admin/*` (`ai-service`) | `GET`, `PUT`, `POST` | Dependencia `Depends(verify_internal_admin_key)` a nivel de `APIRouter` | `401` (falta cabecera), `403` (clave inválida) |
| `/api/docente/metricas` | `GET` | `callerProfile.rol === 'DOCENTE' \|\| callerProfile.rol === 'ADMIN'` | `401` (sin sesión), `403` (rol `'ESTUDIANTE'` o sin perfil) |
| `/api/notificaciones/mark-read` | `POST` | `getAuthenticatedUser(request, url)` obligatorio (incluso cuando se envía `body.id`); siempre filtra `.eq('ref_usuario', user.id)` | `401` (sin sesión), `400` (sin `id` ni `all`) |
| `/api/push/unsubscribe` | `POST` | `getAuthenticatedUser(request, url)` obligatorio; elimina filtrando `.eq('endpoint', endpoint).eq('ref_usuario', user.id)` | `401` (sin sesión), `400` (sin `endpoint`) |
| `/api/notificaciones/dispatch` | `POST` | Usuario autenticado debe ser `DOCENTE`, `ADMIN`, o estar asignado en `tabla_gestor_curso` para `payload.ref_curso` o para el curso de `payload.ref_evaluacion` | `401` (sin sesión), `403` (estudiante no gestor o sin curso/evaluación autorizada) |

### 2.3 Fallback Seguro en Perfil Sintético (`SEC-06`)

En `frontend/src/services/access/AuthService.ts` (`getUserProfile`) y `frontend/src/core/utils/serverAuth.ts` (`getAuthenticatedUserProfile`), cuando no existe fila en `tabla_usuario` ni `user_metadata.rol`, el rol asignado por defecto DEBE ser `'ESTUDIANTE'` (nunca `'DOCENTE'`).

---

## 3. Diseño de Migración SQL y Sincronización (`SEC-04`, `SEC-05`)

Archivo incremental: `backend/dev/migrations/025_security_rls_and_definer_hardening.sql`
Archivos maestros a sincronizar obligatoriamente: `backend/dev/schema.sql`, `backend/dev/rls_policies.sql`, `backend/dev/storage-bucket.sql`.

### 3.1 Nuevas Funciones Auxiliares `SECURITY DEFINER`

Todas definidas con `SECURITY DEFINER SET search_path = public, pg_temp`:
1. `public.fn_rol_usuario(p_user_id UUID) RETURNS public.rol_usuario`:
   - Retorna el `rol` desde `public.tabla_usuario` para `id = p_user_id` (o `NULL`).
2. `public.fn_es_admin(p_user_id UUID) RETURNS BOOLEAN`:
   - Retorna `TRUE` si `p_user_id IS NOT NULL` y existe en `public.tabla_usuario` con `rol = 'ADMIN'`.
3. `public.fn_es_gestor_o_docente(p_curso_id UUID, p_user_id UUID) RETURNS BOOLEAN`:
   - Retorna `TRUE` si `p_user_id` es `ADMIN`, docente titular (`tabla_curso.ref_docente = p_user_id`) o gestor asignado (`tabla_gestor_curso.ref_usuario = p_user_id`).

### 3.2 Corrección de las 8 Funciones `SECURITY DEFINER` Existentes (`SEC-05`)

Las siguientes 8 funciones reciben `SET search_path = public, pg_temp` tanto en `025_security_rls_and_definer_hardening.sql` (vía `ALTER FUNCTION ... SET search_path = public, pg_temp;` o `CREATE OR REPLACE FUNCTION`) como en `backend/dev/schema.sql` y `backend/dev/rls_policies.sql`:
1. `public.handle_user_deleted()`
2. `public.handle_tabla_usuario_deleted()`
3. `public.fn_es_curso_publico(UUID)`
4. `public.fn_puede_estudiante_acceder_curso(UUID, TEXT)`
5. `public.fn_puede_estudiante_acceder_evaluacion(UUID, TEXT)`
6. `public.fn_puede_ver_gestores_curso(UUID, UUID)`
7. `public.fn_es_titular_o_admin_curso(UUID, UUID)`
8. `public.fn_puede_gestionar_evaluacion(UUID, UUID)`

### 3.3 Políticas RLS Restrictivas (`SEC-04`)

1. **`public.tabla_usuario`:**
   - `SELECT`: usuario autenticado lee su propio perfil (`id = (SELECT auth.uid())`), `fn_es_admin((SELECT auth.uid()))`, o docentes/gestores pueden consultar perfiles básicos necesarios (o `auth.uid() IS NOT NULL` restringido según necesidad operativa: propio perfil, `ADMIN`, o `DOCENTE` para gestión académica; nunca anónimo `USING (true)`). Específicamente: `(SELECT auth.uid()) IS NOT NULL AND (id = (SELECT auth.uid()) OR public.fn_es_admin((SELECT auth.uid())) OR public.fn_rol_usuario((SELECT auth.uid())) = 'DOCENTE') OR CURRENT_USER = 'service_role'`.
   - `INSERT`: `((SELECT auth.uid()) IS NOT NULL AND id = (SELECT auth.uid()) AND rol = 'ESTUDIANTE') OR public.fn_es_admin((SELECT auth.uid())) OR CURRENT_USER = 'service_role'`. (Previene auto-asignación de rol `DOCENTE`/`ADMIN` vía PostgREST).
   - `UPDATE`: `((SELECT auth.uid()) IS NOT NULL AND id = (SELECT auth.uid()) AND rol = public.fn_rol_usuario((SELECT auth.uid()))) OR public.fn_es_admin((SELECT auth.uid())) OR CURRENT_USER = 'service_role'`. (Impide escalación de `rol` propio).
   - `DELETE`: `public.fn_es_admin((SELECT auth.uid())) OR CURRENT_USER = 'service_role'`.

2. **`public.tabla_curso`:**
   - `SELECT`: público para consulta básica de cursos existentes o autenticados (`(SELECT auth.uid()) IS NOT NULL OR CURRENT_USER = 'service_role' OR EXISTS (SELECT 1 FROM public.tabla_evaluacion e WHERE e.ref_curso = tabla_curso.id AND e.estado = 'VISIBLE')`) — evita `USING (true)` manteniendo acceso público a cursos con evaluaciones visibles (requerido por `/e/[id]` y `/c/[id]`).
   - `INSERT`: `(SELECT auth.uid()) IS NOT NULL AND ((ref_docente = (SELECT auth.uid()) AND public.fn_rol_usuario((SELECT auth.uid())) IN ('DOCENTE', 'ADMIN')) OR public.fn_es_admin((SELECT auth.uid()))) OR CURRENT_USER = 'service_role'`.
   - `UPDATE`: `public.fn_es_titular_o_admin_curso(id, (SELECT auth.uid())) OR CURRENT_USER = 'service_role'`.
   - `DELETE`: `public.fn_es_titular_o_admin_curso(id, (SELECT auth.uid())) OR CURRENT_USER = 'service_role'`.

3. **`public.tabla_archivo` (`INSERT`, `UPDATE`, `DELETE` + guarda `INV-FILE-01`):**
   - `SELECT`: se mantiene la política restrictiva existente.
   - `INSERT`: `WITH CHECK ((public.fn_puede_gestionar_evaluacion(ref_evaluacion, (SELECT auth.uid())) OR public.fn_es_admin((SELECT auth.uid())) OR CURRENT_USER = 'service_role') AND (estado_visibilidad != 'VISIBLE'::public.estado_visibilidad_archivo OR EXISTS (SELECT 1 FROM public.tabla_evaluacion e WHERE e.id = ref_evaluacion AND e.estado != 'OCULTO'::public.estado_evaluacion)))`.
   - `UPDATE`: `USING (public.fn_puede_gestionar_evaluacion(ref_evaluacion, (SELECT auth.uid())) OR public.fn_es_admin((SELECT auth.uid())) OR CURRENT_USER = 'service_role') WITH CHECK ((public.fn_puede_gestionar_evaluacion(ref_evaluacion, (SELECT auth.uid())) OR public.fn_es_admin((SELECT auth.uid())) OR CURRENT_USER = 'service_role') AND (estado_visibilidad != 'VISIBLE'::public.estado_visibilidad_archivo OR EXISTS (SELECT 1 FROM public.tabla_evaluacion e WHERE e.id = ref_evaluacion AND e.estado != 'OCULTO'::public.estado_evaluacion)))`.
   - `DELETE`: `USING (public.fn_puede_gestionar_evaluacion(ref_evaluacion, (SELECT auth.uid())) OR public.fn_es_admin((SELECT auth.uid())) OR CURRENT_USER = 'service_role')`.

4. **`storage.objects` (bucket `material-evaluaciones` en `rls_policies.sql` y `storage-bucket.sql`):**
   - Reemplazar la política `FOR ALL USING (bucket_id = 'material-evaluaciones')` y las políticas permisivas de `storage-bucket.sql` por políticas granulares para `authenticated` / `service_role`:
     - `SELECT`: `bucket_id = 'material-evaluaciones' AND (CURRENT_USER = 'service_role' OR public.fn_es_admin((SELECT auth.uid())) OR EXISTS (SELECT 1 FROM public.tabla_archivo a WHERE a.storage_path = name AND (public.fn_puede_gestionar_evaluacion(a.ref_evaluacion, (SELECT auth.uid())) OR ((a.estado_visibilidad = 'VISIBLE' OR (a.estado_visibilidad = 'PROGRAMADO' AND a.fecha_disponibilidad <= NOW())) AND public.fn_puede_estudiante_acceder_evaluacion(a.ref_evaluacion, (SELECT correo FROM public.tabla_usuario WHERE id = (SELECT auth.uid())))))))`.
     - `INSERT` / `UPDATE` / `DELETE`: `bucket_id = 'material-evaluaciones' AND (CURRENT_USER = 'service_role' OR public.fn_es_admin((SELECT auth.uid())) OR public.fn_rol_usuario((SELECT auth.uid())) = 'DOCENTE' OR EXISTS (SELECT 1 FROM public.tabla_gestor_curso gc WHERE gc.ref_usuario = (SELECT auth.uid())))`.

---

## 4. Corrección del Analizador Estático `scripts/audit-db-security.mjs` (`SEC-05`)

El script actual tiene 3 fallos de detección:
1. `funcRegex` solo escanea `schemaContent` (no `rlsContent`) y busca `SECURITY DEFINER` únicamente entre `RETURNS` y `AS $$` — por lo que ignora funciones donde `SECURITY DEFINER` aparece después del cuerpo (`$$ LANGUAGE plpgsql SECURITY DEFINER;`), como `handle_user_deleted` y `handle_tabla_usuario_deleted`.
2. Solo verifica `SET search_path`, sin exigir que incluya `pg_temp` (por lo que `SET search_path = public` pasaba sin alertas).
3. `policyRegex` solo evalúa `UPDATE` y `DELETE`, ignorando `INSERT`, `SELECT` y `ALL` con `USING (true)` o `WITH CHECK (true)`.

**Solución:**
- Extraer bloques completos de función `CREATE OR REPLACE FUNCTION ... $$;` (soportando delimitadores `$$`, `$func$`, `$body$`) sobre `combinedSql` (`schema.sql` + `rls_policies.sql`).
- Verificar que toda función con `SECURITY DEFINER` contenga `SET search_path` incluyendo `pg_temp` (e.g. `/SET\s+search_path\s*=\s*[^;]*pg_temp/i`).
- Extraer cada sentencia `CREATE POLICY ... ;` completa sobre `rlsContent` y verificar para **todas** las acciones (`SELECT`, `INSERT`, `UPDATE`, `DELETE`, `ALL`) si existe `USING\s*\(\s*true\s*\)` o `WITH\s+CHECK\s*\(\s*true\s*\)`.
