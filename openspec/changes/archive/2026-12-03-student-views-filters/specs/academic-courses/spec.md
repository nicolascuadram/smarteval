# Delta Specification: academic-courses (student-views-filters)

## MODIFIED Requirements

### Requirement: Visualización de Cursos y Ayudantías para Estudiantes
El sistema DEBE (SHALL) presentar a cada estudiante sus asignaturas ordenadas, destacando en primer lugar los cursos donde actúa como Ayudante de cátedra, permitiendo buscar por texto y filtrar por período académico ordenado cronológicamente con `comparePeriods`, y paginando la cuadrícula con reseteo automático a la página 1 ante cambios de filtro.

#### Scenario: Consulta de asignaturas del estudiante
- **WHEN** un estudiante carga su panel de cursos en `/estudiante/cursos`
- **THEN** el sistema lista las ayudantías con indicador prioritario `is_ayudante = true` seguidas por los cursos regulares en los que está matriculado o ha interactuado.

#### Scenario: Filtro por semestre o período académico en StudentCoursesView
- **WHEN** el estudiante selecciona un período específico en el selector de período de `StudentCoursesView.tsx` (cuyas opciones únicas se ordenan descendentemente mediante `comparePeriods`)
- **THEN** el listado muestra únicamente las asignaturas cuyo `periodo` coincide con la selección (combinado con el texto buscado), reseteando `usePagination` a la página 1 sin alterar el scroll.

#### Scenario: Estado vacío al combinar búsqueda y filtro de período sin coincidencias
- **WHEN** la combinación de `searchQuery` y `selectedPeriod` no produce asignaturas coincidentes
- **THEN** el sistema despliega un mensaje informativo de sin coincidencias junto a una acción para limpiar los filtros activos.

#### Scenario: Paginación de tarjetas de cursos del estudiante
- **WHEN** el estudiante está enrolado o participa en más de 6 asignaturas filtradas
- **THEN** la cuadrícula de cursos se pagina a 6 tarjetas por página utilizando el componente `ListPagination` y se reinicia a la página 1 cada vez que cambian `searchQuery` o `selectedPeriod`.
