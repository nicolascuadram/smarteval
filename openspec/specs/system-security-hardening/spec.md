# system-security-hardening Specification

## Purpose
Define y hace cumplir las políticas normativas de seguridad, protección de datos, aislamiento mediante Row Level Security (RLS) en las 16 tablas públicas y `storage.objects`, mitigación de escalación de privilegios en funciones `SECURITY DEFINER`, hardening de red/proxy y auditoría automatizada para SmartEval.

## Requirements

### Requirement: Cobertura universal de Row Level Security (RLS) en esquemas públicos y Storage
Las 16 tablas del esquema `public` (incluida `_schema_migrations`) y `storage.objects` (`material-evaluaciones`) DEBEN (SHALL) tener RLS habilitado con políticas explícitas, sin cláusulas permisivas `USING (true)` ni `WITH CHECK (true)` en operaciones de escritura (`INSERT`, `UPDATE`, `DELETE`, `ALL`).

#### Scenario: Excepciones controladas de lectura SELECT en tablas de catálogo y perfiles
- **WHEN** se evalúan las políticas `FOR SELECT` en `tabla_usuario` y `tabla_curso`
- **THEN** `tabla_usuario` permite `SELECT` a `authenticated` (`USING (true)`) para joins de perfiles y `tabla_curso` permite lectura pública (`USING (true)`) para resolución de metadatos en `/c/[id]` y `/e/[id]`, manteniendo bloqueadas las escrituras.

#### Scenario: Bloqueo de acceso anónimo o no autorizado en tablas y migraciones
- **WHEN** un cliente anónimo o sin privilegios consulta `tabla_usuario`, `tabla_curso`, `tabla_archivo`, `tabla_vector`, `tabla_configuracion_ia` o `_schema_migrations` vía PostgREST
- **THEN** PostgreSQL aplica las políticas restrictivas (apoyadas en `fn_es_admin`, `fn_rol_usuario` y `fn_es_gestor_o_docente`) y revoca acceso a `_schema_migrations` para `anon` y `authenticated`.

#### Scenario: Protección de objetos en bucket material-evaluaciones
- **WHEN** un usuario autenticado sube o elimina objetos en `storage.objects` para el bucket `material-evaluaciones`
- **THEN** las políticas de `rls_policies.sql` y `storage-bucket.sql` validan su autorización docente/gestora o `ADMIN` antes de permitir la operación.

#### Scenario: Acceso de servicio seguro con rol administrativo
- **WHEN** `ai-service` o el BFF Astro operan con `service_role`
- **THEN** la base de datos permite la lectura y escritura conforme a los privilegios de servicio asignados.

---

### Requirement: Sanitización de entorno de ejecución en funciones SECURITY DEFINER
Toda función almacenada definida con `SECURITY DEFINER` DEBE (SHALL) declarar explícitamente `SET search_path = public, pg_temp` para neutralizar vectores de secuestro de ruta de búsqueda (CWE-426).

#### Scenario: Ejecución de funciones y triggers de identidad y acceso
- **WHEN** el sistema dispara `handle_new_user`, `handle_user_deleted`, `handle_tabla_usuario_deleted` o invoca `fn_es_curso_publico`, `fn_puede_estudiante_acceder_curso`, `fn_puede_estudiante_acceder_evaluacion`, `fn_puede_ver_gestores_curso`, `fn_es_titular_o_admin_curso` y `fn_puede_gestionar_evaluacion`
- **THEN** la resolución de objetos y operadores queda confinada estrictamente a `public` y `pg_temp`.

#### Scenario: Ejecución de funciones administrativas y de dominio
- **WHEN** se invocan `fn_es_docente_autorizado`, `fn_asignar_archivo_destacado`, `fn_es_admin`, `fn_rol_usuario` o `fn_es_gestor_o_docente`
- **THEN** todas operan bajo `SET search_path = public, pg_temp` sin exposición a esquemas secundarios.

---

### Requirement: Hardening de Red, CORS, Proxy y BFF
La comunicación entre navegador, Caddy, Astro SSR y `ai-service` DEBE (SHALL) restringir orígenes CORS mediante `ALLOWED_ORIGINS`, proteger rutas internas administrativas con `X-Internal-Admin-Key` y documentar las excepciones necesarias para túneles.

#### Scenario: Restricción CORS en ai-service mediante ALLOWED_ORIGINS
- **WHEN** `ai-service/main.py` configura `CORSMiddleware`
- **THEN** lee los orígenes permitidos desde `ALLOWED_ORIGINS` en `ai-service/core/config.py` (con fallback a `SITE_URL` y localhost en desarrollo) en lugar de `allow_origins=["*"]`.

#### Scenario: Hardening de proxy Caddy y soporte de túneles en Astro
- **WHEN** el tráfico HTTP/SSE atraviesa `proxy/Caddyfile` hacia `frontend:3000`, `kong:8000` o `ai-service:8001`
- **THEN** Caddy suprime la cabecera `Server` (`header -Server`), exige `basic_auth` en Studio (`8443`/subdominio), limita payloads a `100MB` y aplica `flush_interval -1` para SSE; `frontend/astro.config.mjs` mantiene `checkOrigin: false` documentado para operar tras proxy/túneles.

---

### Requirement: Umbral de cero vulnerabilidades críticas o altas en dependencias
El sistema DEBE (SHALL) mantener una política de cero vulnerabilidades conocidas de severidad crítica o alta en dependencias de producción del frontend (Astro/Node) y backend (FastAPI/Python).

#### Scenario: Verificación automatizada de dependencias en build
- **WHEN** se ejecuta la suite de auditoría (`pnpm run audit` o pipelines de release)
- **THEN** `pnpm audit` y `pip_audit` validan que no existan vulnerabilidades activas con severidad crítica o alta en el grafo de dependencias de producción.

---

### Requirement: Auditoría automatizada y detección estática de credenciales y BD
El repositorio DEBE (SHALL) contar con scripts de verificación estática para auditar `schema.sql`, `rls_policies.sql`, secretos, SAST Python y SCA de dependencias de forma secuencial y reproducible.

#### Scenario: Detección estática integral y secuencial con pnpm run audit
- **WHEN** un desarrollador o agente ejecuta `pnpm run audit` (`scripts/audit-all.mjs`)
- **THEN** el orquestador ejecuta **secuencialmente** (`spawnSync`) `audit-db-security.mjs`, `audit-secrets.mjs`, Bandit SAST, `pip_audit` y `pnpm audit`, consolidando el resultado de cada vector.

#### Scenario: Auditoría estricta de RLS y SECURITY DEFINER en BD
- **WHEN** se ejecuta `pnpm run audit:db` (`scripts/audit-db-security.mjs`)
- **THEN** el parser analiza `backend/dev/schema.sql` y `backend/dev/rls_policies.sql` detectando cualquier función `SECURITY DEFINER` sin `SET search_path = public, pg_temp` (o `''`) y cualquier política permisiva (`USING (true)` o `WITH CHECK (true)`) en operaciones de escritura (`INSERT`, `UPDATE`, `DELETE`, `ALL`).

---

### Requirement: Trigger de Validación de Transición de Visibilidad en tabla_archivo
El sistema DEBE (SHALL) hacer cumplir `INV-FILE-01` mediante `public.fn_validar_visibilidad_archivo()` (`SECURITY DEFINER SET search_path = public, pg_temp`) y `trg_validar_visibilidad_archivo` (`BEFORE INSERT OR UPDATE ON public.tabla_archivo`), delegando la autorización de actualización en la política RLS de `tabla_archivo` a `fn_puede_gestionar_evaluacion`, `fn_es_admin` o `service_role`.

#### Scenario: Bloqueo en trigger ante INSERT o nueva transición a VISIBLE con evaluación oculta
- **WHEN** una sentencia `INSERT` intenta crear una fila en `tabla_archivo` con `estado_visibilidad = 'VISIBLE'`, o una sentencia `UPDATE` intenta cambiar `estado_visibilidad` desde `'OCULTO'`/`'PROGRAMADO'` hacia `'VISIBLE'` (`OLD.estado_visibilidad IS DISTINCT FROM NEW.estado_visibilidad`) mientras `tabla_evaluacion.estado = 'OCULTO'`
- **THEN** `fn_validar_visibilidad_archivo()` lanza una excepción SQL rechazando la operación.

#### Scenario: Permiso en trigger y RLS para edición de metadatos sin cambio de visibilidad
- **WHEN** un gestor autorizado (`fn_puede_gestionar_evaluacion`) ejecuta `UPDATE` sobre `tabla_archivo` modificando columnas de metadatos (`nombre`, `tipo_documento`, `qr_inyectado`, `es_destacado`) sin alterar `estado_visibilidad` en una fila que ya tenía `estado_visibilidad = 'VISIBLE'` bajo una evaluación `OCULTO`
- **THEN** la política RLS `"Permitir actualizar archivos"` autoriza la escritura y `trg_validar_visibilidad_archivo` permite completar la transacción.

## Audit & Code Mapping

| Componente / Archivo | Rol en el Módulo |
| :--- | :--- |
| `backend/dev/schema.sql` | Definición de las 16 tablas públicas (incluida `_schema_migrations`) y funciones `SECURITY DEFINER` con `SET search_path = public, pg_temp`. |
| `backend/dev/rls_policies.sql` | Políticas RLS restrictivas para las 16 tablas públicas, `_schema_migrations` (`REVOKE ALL`) y `storage.objects`. |
| `backend/dev/storage-bucket.sql` | Configuración del bucket `material-evaluaciones` y políticas de almacenamiento. |
| `backend/dev/migrations/025_security_rls_and_definer_hardening.sql` | Migración incremental de endurecimiento RLS (`SEC-04`) y `search_path` (`SEC-05`). |
| `scripts/audit-db-security.mjs` | Auditor estático de `schema.sql` y `rls_policies.sql` (RLS permisivo y `SECURITY DEFINER`). |
| `scripts/audit-secrets.mjs` | Escáner estático de secretos y credenciales expuestas en el repositorio. |
| `scripts/audit-all.mjs` | Orquestador secuencial (`spawnSync`) de las 5 auditorías de seguridad (`pnpm run audit`). |
| `ai-service/main.py` | Configuración de `CORSMiddleware` usando `ALLOWED_ORIGINS`. |
| `ai-service/core/config.py` | Definición de `ALLOWED_ORIGINS` y `INTERNAL_ADMIN_KEY`. |
| `proxy/Caddyfile` | Terminación TLS, `header -Server`, `basic_auth` en Studio, límite `100MB` y `flush_interval -1`. |
| `frontend/astro.config.mjs` | Configuración SSR de Astro con `checkOrigin: false` documentado para proxy/túneles. |
