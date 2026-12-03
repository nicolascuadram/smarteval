# Delta Spec: ai-rag-service

## ADDED Requirements

### Requirement: Protección interna de rutas /api/v1/admin/* y CORS restringido en ai-service
El router administrativo `ai-service/api/v1/admin.py` DEBE (SHALL) exigir la dependencia `verify_internal_admin_key` mediante la cabecera `X-Internal-Admin-Key`, y `ai-service/main.py` DEBE (SHALL) restringir `CORSMiddleware` a `ALLOWED_ORIGINS`.

#### Scenario: Bloqueo de peticiones sin X-Internal-Admin-Key válida en /api/v1/admin/*
- **WHEN** una petición llega a cualquier ruta de `/api/v1/admin/*` sin cabecera `X-Internal-Admin-Key` o con una clave distinta a `INTERNAL_ADMIN_KEY` (o `SUPABASE_SERVICE_ROLE_KEY` como fallback)
- **THEN** FastAPI rechaza la solicitud con `401` o `403` antes de ejecutar el handler.

#### Scenario: Validación de origen CORS mediante ALLOWED_ORIGINS
- **WHEN** un navegador envía una solicitud cross-origin hacia `ai-service`
- **THEN** `CORSMiddleware` solo permite los orígenes declarados en `ALLOWED_ORIGINS` (o el fallback `SITE_URL`/localhost en desarrollo).
