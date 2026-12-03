# Delta Specification: evaluation-lifecycle (student-views-filters)

## ADDED Requirements

### Requirement: Filtrado y Búsqueda en Vistas Estudiantiles de Evaluación
El sistema DEBE (SHALL) proveer búsqueda de texto y filtrado por tipo de evaluación (`PRUEBA`, `LABORATORIO`, `TAREA`, `PROYECTO`, `QUIZ`, `OTRO`) tanto en el historial de acceso rápido (`RecentEvaluationsList.tsx`) como en el detalle de asignatura estudiantil (`StudentCourseDetailView.tsx`), reiniciando la paginación a la página 1 ante cualquier cambio de criterio.

#### Scenario: Búsqueda y filtro por tipo en RecentEvaluationsList
- **WHEN** un estudiante ingresa texto en el buscador (coincidente con título de evaluación, nombre o código de curso) o selecciona un `TipoEvaluacion` en `RecentEvaluationsList.tsx`
- **THEN** el sistema filtra `visibleRecentItems` aplicando ambos criterios en conjunto y reinicia `usePagination` a la página 1 manteniendo el límite de 4 tarjetas por página.

#### Scenario: Búsqueda y filtro por tipo en StudentCourseDetailView
- **WHEN** un estudiante busca por título de evaluación o selecciona un `TipoEvaluacion` en `StudentCourseDetailView.tsx`
- **THEN** el sistema filtra `visibleEvaluaciones` manteniendo exclusivamente las evaluaciones `VISIBLE` que cumplen ambos criterios y reinicia `usePagination` a la página 1 con 5 tarjetas por página.

#### Scenario: Estado vacío por filtros sin resultados en vistas de evaluación
- **WHEN** existen evaluaciones visibles cargadas pero la combinación de búsqueda y filtro por tipo no arroja coincidencias
- **THEN** la vista muestra un estado vacío contextual diferenciándolo de la ausencia total de evaluaciones y ofrece un botón para restablecer los filtros a su estado inicial.
