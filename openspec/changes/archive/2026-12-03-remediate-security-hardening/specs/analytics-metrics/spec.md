# Delta Spec: analytics-metrics

## ADDED Requirements

### Requirement: Restricción de rol DOCENTE o ADMIN en /api/docente/metricas
El endpoint `frontend/src/pages/api/docente/metricas.ts` DEBE (SHALL) verificar que el usuario autenticado posea `rol === 'DOCENTE'` o `rol === 'ADMIN'` en `tabla_usuario`, retornando `403 Forbidden` a cuentas `ESTUDIANTE`.

#### Scenario: Bloqueo de acceso de estudiantes a métricas docentes
- **WHEN** un usuario autenticado con `rol === 'ESTUDIANTE'` (incluso si es ayudante en `tabla_gestor_curso`) solicita `GET /api/docente/metricas`
- **THEN** el endpoint retorna HTTP `403 Forbidden` sin exponer KPIs ni rankings.

#### Scenario: Acceso permitido para docente titular o administrador
- **WHEN** un usuario autenticado con `rol === 'DOCENTE'` o `rol === 'ADMIN'` solicita `GET /api/docente/metricas`
- **THEN** el endpoint computa y retorna `DocenteMetricsDTO` con HTTP `200 OK`.
