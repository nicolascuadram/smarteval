# Proposal: Hardening y Remediación Integral de Seguridad del Sistema

## Why

Para certificar y dar por finalizado el desarrollo de SmartEval como un producto de grado institucional, es imperativo subsanar las vulnerabilidades críticas y de alta severidad detectadas durante la auditoría integral de seguridad previa a producción. Esta intervención mitiga vectores de exfiltración de datos no autenticados en Supabase, escalación de privilegios en la base de datos, ejecución remota de código en frontend y ataques de inyección XML (XXE) en el pipeline de procesamiento de documentos docentes.

## What Changes

- **Habilitación y Blindaje de Row Level Security (RLS) en Tablas Públicas Huérfanas**:
  - Habilitar RLS en `public.tabla_vector`, `public.tabla_configuracion` y `public.tabla_registro`.
  - Crear políticas RLS restrictivas para aislar fragmentos vectoriales y trazas de auditoría según membresía de curso o rol de servicio (`service_role`).
  - Restringir la lectura y escritura de configuración global a administradores o llamadas de backend autorizadas.
- **Hardening de Funciones `SECURITY DEFINER` (Prevención de Secuestro de Esquema CWE-426)**:
  - Establecer explícitamente `SET search_path = public, pg_temp` en `handle_new_user`, `cambiar_dimension_embeddings`, `fn_es_docente_autorizado` y `fn_asignar_archivo_destacado`.
- **Protección contra Inyección XML y Ataques de Expansión de Entidades (XXE / Billion Laughs - CWE-20)**:
  - Reemplazar el uso inseguro de `xml.etree.ElementTree` por `defusedxml` en `ai-service/services/parsers/pptx_parser.py` y `ai-service/services/parsers/xlsx_parser.py`.
- **Actualización y Remediación de Cadena de Suministro (SCA)**:
  - Actualizar dependencias vulnerables en el backend Python (`pypdf>=6.21.4`, `pillow>=13.0.0`) solventando 57 CVEs conocidos.
  - Actualizar dependencias críticas en el frontend Astro / Node (`astro>=7.4.7`, `sharp>=0.35.0`) migrando la PWA a integración nativa (eliminando la dependencia externa `@vite-pwa/astro`), solventando la vulnerabilidad de ejecución remota de código (RCE) en procesamiento de imágenes AVIF (GHSA-26w7-cxv4-gfx2) y vulnerabilidades en libvips.
- **Institucionalización de la Suite de Auditoría Automatizada**:
  - Incorporar formalmente scripts nativos de auditoría de BD (`audit-db-security.mjs`), escáner de credenciales (`audit-secrets.mjs`) y comandos unificados en `package.json` respaldados por la skill de Cloudflare Security Audit.

## Capabilities

### New Capabilities
- `system-security-hardening`: Define los estándares duraderos, políticas de seguridad en reposo y en tránsito, gobernanza de privilegios PostgreSQL/Supabase, política de cero vulnerabilidades críticas/altas en dependencias y verificación estática obligatoria previa a releases.

### Modified Capabilities
- `ai-rag-service`: Se refuerza la extracción multimodal con sanitización estricta contra inyección XML (defusedxml) y el aislamiento estricto de vectores en `tabla_vector` bajo RLS.

## Impact

- **Base de Datos**:
  - Modificación de [`backend/dev/schema.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/schema.sql) y [`backend/dev/rls_policies.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/rls_policies.sql).
  - Nueva migración incremental [`backend/dev/migrations/021_security_hardening.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/migrations/021_security_hardening.sql).
- **Backend (`ai-service`)**:
  - `ai-service/requirements.txt`: bump de versiones para `pypdf`, `pillow` y adición de `defusedxml`.
  - `ai-service/services/parsers/pptx_parser.py` y `ai-service/services/parsers/xlsx_parser.py`.
- **Frontend (`frontend`)**:
  - `frontend/package.json`: actualización de `astro`, `@astrojs/*` y `sharp`.
- **Herramientas y Scripts**:
  - `package.json` raíz con comandos `pnpm run audit`, `audit:db`, `audit:secrets`, `audit:python`, `audit:pip`, `audit:deps`.
  - Integración permanente de la skill `.agents/skills/security-audit/`.
