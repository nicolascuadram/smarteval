# Delta Spec: system-admin

## ADDED Requirements

### Requirement: Autorización estricta en proxy BFF /api/admin/config-ia
El endpoint `frontend/src/pages/api/admin/config-ia.ts` (`GET`, `PUT`, `POST`) DEBE (SHALL) validar la sesión del usuario y exigir `rol === 'ADMIN'`, reenviando la cabecera `X-Internal-Admin-Key` hacia `ai-service`.

#### Scenario: Rechazo de solicitudes sin sesión o sin rol ADMIN en /api/admin/config-ia
- **WHEN** un cliente sin sesión o autenticado con rol `DOCENTE` o `ESTUDIANTE` invoca `GET`, `PUT` o `POST` en `/api/admin/config-ia`
- **THEN** el BFF retorna `401 Unauthorized` (sin sesión) o `403 Forbidden` (rol distinto de `ADMIN`) sin contactar a `ai-service`.

#### Scenario: Reenvío autenticado desde BFF hacia ai-service
- **WHEN** un usuario autenticado con `rol === 'ADMIN'` invoca `/api/admin/config-ia`
- **THEN** el BFF adjunta la cabecera `X-Internal-Admin-Key` configurada en el entorno al realizar el proxy hacia `/api/v1/admin/*`.
