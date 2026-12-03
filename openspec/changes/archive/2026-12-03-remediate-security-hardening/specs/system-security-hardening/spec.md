# Delta Spec: system-security-hardening

## MODIFIED Requirements

### Requirement: Cobertura universal de Row Level Security (RLS) en esquemas públicos y Storage
Las 16 tablas del esquema `public` (incluida `_schema_migrations`) y `storage.objects` (`material-evaluaciones`) DEBEN (SHALL) tener RLS habilitado con políticas explícitas y restrictivas sin cláusulas permisivas `USING (true)` ni `WITH CHECK (true)`, apoyadas en helpers `SECURITY DEFINER` (`fn_es_admin`, `fn_rol_usuario`, `fn_es_gestor_o_docente`) y la guarda `INV-FILE-01` en `tabla_archivo`.

#### Scenario: Bloqueo de acceso anónimo o no autorizado en tablas y migraciones
- **WHEN** un cliente anónimo o sin privilegios consulta `tabla_usuario`, `tabla_curso`, `tabla_archivo`, `tabla_vector`, `tabla_configuracion_ia` o `_schema_migrations` vía PostgREST
- **THEN** PostgreSQL aplica las políticas restrictivas (apoyadas en `fn_es_admin`, `fn_rol_usuario` y `fn_es_gestor_o_docente`) y revoca acceso a `_schema_migrations` para `anon` y `authenticated`.

#### Scenario: Protección de objetos en bucket material-evaluaciones
- **WHEN** un usuario autenticado sube o elimina objetos en `storage.objects` para el bucket `material-evaluaciones`
- **THEN** las políticas de `rls_policies.sql` y `storage-bucket.sql` validan su autorización docente/gestora o `ADMIN` antes de permitir la operación.

#### Scenario: Acceso de servicio seguro con rol administrativo
- **WHEN** `ai-service` o el BFF Astro operan con `service_role`
- **THEN** la base de datos permite la lectura y escritura conforme a los privilegios de servicio asignados.

#### Scenario: Eliminación de políticas permisivas en tablas centrales y Storage
- **WHEN** se aplica la migración `025_security_rls_and_definer_hardening.sql` sincronizada en `schema.sql`, `rls_policies.sql` y `storage-bucket.sql`
- **THEN** `tabla_usuario`, `tabla_curso`, `tabla_archivo` y `storage.objects` reemplazan toda cláusula `USING (true)` y `WITH CHECK (true)` por validaciones de identidad, rol y pertenencia.

#### Scenario: Guarda INV-FILE-01 en RLS de tabla_archivo
- **WHEN** un gestor intenta insertar o actualizar un archivo en `tabla_archivo` con `estado_visibilidad = 'VISIBLE'` mientras su evaluación padre está `'OCULTO'`
- **THEN** PostgreSQL rechaza la operación mediante la cláusula `WITH CHECK` de RLS.

### Requirement: Sanitización de entorno de ejecución en funciones SECURITY DEFINER
Toda función almacenada definida con `SECURITY DEFINER` DEBE (SHALL) declarar explícitamente `SET search_path = public, pg_temp` para neutralizar vectores de secuestro de ruta de búsqueda (CWE-426).

#### Scenario: Ejecución de funciones y triggers de identidad y acceso
- **WHEN** el sistema dispara `handle_new_user`, `handle_user_deleted`, `handle_tabla_usuario_deleted` o invoca `fn_es_curso_publico`, `fn_puede_estudiante_acceder_curso`, `fn_puede_estudiante_acceder_evaluacion`, `fn_puede_ver_gestores_curso`, `fn_es_titular_o_admin_curso` y `fn_puede_gestionar_evaluacion`
- **THEN** la resolución de objetos y operadores queda confinada estrictamente a `public` y `pg_temp`.

#### Scenario: Ejecución de funciones administrativas y de dominio
- **WHEN** se invocan `fn_es_docente_autorizado`, `fn_asignar_archivo_destacado`, `fn_es_admin`, `fn_rol_usuario` o `fn_es_gestor_o_docente`
- **THEN** todas operan bajo `SET search_path = public, pg_temp` sin exposición a esquemas secundarios.

### Requirement: Hardening de Red, CORS, Proxy y BFF
La comunicación entre navegador, Caddy, Astro SSR y `ai-service` DEBE (SHALL) restringir orígenes CORS mediante `ALLOWED_ORIGINS`, proteger rutas internas administrativas con `X-Internal-Admin-Key` y documentar las excepciones necesarias para túneles.

#### Scenario: Restricción CORS en ai-service mediante ALLOWED_ORIGINS
- **WHEN** `ai-service/main.py` configura `CORSMiddleware`
- **THEN** lee los orígenes permitidos desde `ALLOWED_ORIGINS` en `ai-service/core/config.py` (con fallback a `SITE_URL` y localhost en desarrollo) en lugar de `allow_origins=["*"]`.

#### Scenario: Hardening de proxy Caddy y soporte de túneles en Astro
- **WHEN** el tráfico HTTP/SSE atraviesa `proxy/Caddyfile` hacia `frontend:3000`, `kong:8000` o `ai-service:8001`
- **THEN** Caddy suprime la cabecera `Server` (`header -Server`), exige `basic_auth` en Studio (`8443`/subdominio), limita payloads a `100MB` y aplica `flush_interval -1` para SSE; `frontend/astro.config.mjs` mantiene `checkOrigin: false` documentado para operar tras proxy/túneles.

### Requirement: Auditoría automatizada y detección estática de credenciales y BD
El repositorio DEBE (SHALL) contar con scripts de verificación estática para auditar `schema.sql`, `rls_policies.sql`, secretos, SAST Python y SCA de dependencias de forma secuencial y reproducible.

#### Scenario: Detección estática integral y secuencial con pnpm run audit
- **WHEN** un desarrollador o agente ejecuta `pnpm run audit` (`scripts/audit-all.mjs`)
- **THEN** el orquestador ejecuta **secuencialmente** (`spawnSync`) `audit-db-security.mjs`, `audit-secrets.mjs`, Bandit SAST, `pip_audit` y `pnpm audit`, consolidando el resultado de cada vector.

#### Scenario: Auditoría estricta de RLS y SECURITY DEFINER en BD
- **WHEN** se ejecuta `pnpm run audit:db` (`scripts/audit-db-security.mjs`)
- **THEN** el parser analiza `backend/dev/schema.sql` y `backend/dev/rls_policies.sql` detectando cualquier función `SECURITY DEFINER` sin `SET search_path = public, pg_temp` (incluyendo definiciones tras el cuerpo de la función) y cualquier política con `USING (true)` o `WITH CHECK (true)` en todas las operaciones.
