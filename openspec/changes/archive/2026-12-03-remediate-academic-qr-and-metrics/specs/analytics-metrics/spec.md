# Delta de Especificación: `analytics-metrics`

## MODIFIED Requirements

### Requirement: Consolidación y Autorización de Métricas Docentes por Curso
El sistema DEBE (SHALL) restringir `GET /api/docente/metricas` a roles `DOCENTE` o `ADMIN` (`SEC-02`) y calcular KPIs agregados o filtrados por `?cursoId` sobre los cursos donde el usuario es titular o colaborador, presentando onboarding en estado vacío (`UX-05`).

#### Scenario: Docente consulta métricas de todas sus asignaturas
- **WHEN** un docente autenticado accede a `/docente/metricas` sin seleccionar un curso específico
- **THEN** `/api/docente/metricas` retorna `DocenteMetricsDTO` con KPIs consolidados de todos sus cursos titulares y colaboraciones (`totalEstudiantesEnrolados` es `0` para cursos públicos sin lista blanca).

#### Scenario: Docente filtra métricas por una asignatura específica
- **WHEN** el docente selecciona un curso en el selector y envía `?cursoId=<uuid>`
- **THEN** el sistema recalcula los indicadores exclusivamente para dicho curso (o retorna `403` si el curso no pertenece al usuario).

#### Scenario: Usuario no autenticado o estudiante intenta consultar métricas docentes
- **WHEN** una petición sin sesión o con rol `ESTUDIANTE` solicita `/api/docente/metricas`
- **THEN** el endpoint deniega el acceso retornando `401 Unauthorized` o `403 Forbidden` respectivamente (`SEC-02`), y `DocenteLayout.astro` mantiene el portal `/docente` restringido a `DOCENTE`.

#### Scenario: Docente sin cursos asignados consulta panel de métricas
- **WHEN** un docente recién incorporado sin asignaturas creadas accede a `/docente/metricas`
- **THEN** `DocenteMetricsView` presenta los indicadores en cero junto a mensajes de onboarding y un llamado a la acción invitando a crear su primer curso y evaluaciones (`UX-05`).

### Requirement: Desglose de Origen y Visibilidad de Documentos
El sistema DEBE (SHALL) clasificar los archivos en `IA`, `PLANTILLA`, `SUBIDO` (multi-formato) y `MANUAL` (`manuales`, enlaces externos) para que los porcentajes sumen 100% (`BUG-07`), junto a su estado en `tabla_archivo` (`VISIBLE`, `OCULTO`, `PROGRAMADO`).

#### Scenario: Cuantificación de adopción de herramientas de autoría incluyendo enlaces manuales
- **WHEN** el docente o administrador visualiza el desglose de origen de documentos
- **THEN** el sistema computa cantidades y porcentajes para `IA`, `PLANTILLA`, `SUBIDO` (cualquier formato subido) y `manuales` (`origen_documento = 'MANUAL'`) sobre el total de materiales (`BUG-07`).

#### Scenario: Balance de visibilidad y archivos programados
- **WHEN** el docente examina el estado de sus recursos académicos
- **THEN** el sistema reporta la distribución directa de `estado_visibilidad` en `VISIBLE`, `OCULTO` y `PROGRAMADO` (sin evaluar vencimiento JIT en la consulta analítica).
