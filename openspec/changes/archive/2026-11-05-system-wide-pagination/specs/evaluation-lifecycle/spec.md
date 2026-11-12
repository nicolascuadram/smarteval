# Spec Delta: evaluation-lifecycle

## ADDED Requirements

### Requirement: Paginación en Vistas y Repositorios de Evaluación
El sistema DEBE (SHALL) proveer navegación paginada en la tabla docente de evaluaciones y en las vistas de acceso estudiantil para prevenir desbordes de scroll y mantener la estabilidad de los controles de navegación.

#### Scenario: Paginación en tabla docente de evaluaciones
- **WHEN** un docente o gestor visualiza la nómina de evaluaciones del curso en `/docente/curso/[id_curso]/evaluaciones`
- **THEN** la tabla segmenta los registros a 10 evaluaciones por página, integrando controles accesibles en el `TableFooter` que permiten navegar sin desplazamientos de scroll.

#### Scenario: Paginación de tarjetas de acceso rápido para estudiantes
- **WHEN** un estudiante ingresa a su portal `/estudiante` con evaluaciones recientes
- **THEN** las tarjetas de acceso rápido se paginan a 4 elementos por página utilizando `ListPagination` con resumen cuantitativo.

#### Scenario: Paginación de evaluaciones en detalle de asignatura estudiantil
- **WHEN** un estudiante consulta las evaluaciones de una asignatura en `/estudiante/curso/[id]`
- **THEN** el listado segmenta las evaluaciones a 5 tarjetas por página con controles desacoplados y dimensiones táctiles accesibles.

#### Scenario: Paginación de recursos complementarios en vista de evaluación
- **WHEN** un estudiante accede al repositorio digital `/e/[id]` con múltiples archivos secundarios
- **THEN** la sección de materiales complementarios y de apoyo pagina a 5 tarjetas por página, preservando las Hero Cards principales intactas en la cabecera.
