# Spec Delta: academic-courses

## MODIFIED Requirements

### Requirement: Gestión de la Lista Blanca de Estudiantes
El sistema DEBE (SHALL) proveer capacidades para enrolar listas de estudiantes tanto por ingreso manual como mediante la importación de archivos CSV y texto delimitado, aplicando una extracción resiliente de correos institucionales de alumnos (`@alumnos.utalca.cl`) y desplegando la nómina en una tabla paginada.

#### Scenario: Carga masiva con correos válidos y repetidos
- **WHEN** el docente envía una lista de correos con espacios, mayúsculas y algunos correos previamente existentes
- **THEN** el sistema normaliza cada correo a minúsculas, inserta exclusivamente los nuevos registros en `tabla_control_acceso` y devuelve el resumen `{ added, ignored, errors }`.

#### Scenario: Paginación de la tabla de estudiantes autorizados
- **WHEN** el curso posee más de 10 estudiantes autorizados en su lista de acceso
- **THEN** la tabla segmenta a 10 estudiantes por página e integra controles de paginación en `TableFooter` que permiten navegar sin alterar el scroll.

#### Scenario: Importación resiliente desde archivo CSV con columnas heterogéneas
- **WHEN** el docente carga un archivo CSV que contiene múltiples columnas (tales como RUT, nombres, matrículas, notas) y delimitadores variados (comas o puntos y comas)
- **THEN** el sistema analiza el archivo en el navegador, extrae todos los correos que contengan el patrón `@alumnos.utalca.cl` sin importar la posición de la columna, los desduplica y muestra una vista previa con el conteo de alumnos detectados.

#### Scenario: Ignorado estricto de celdas no estudiantiles o dominios ajenos
- **WHEN** el archivo CSV contiene celdas de texto arbitrario, números, encabezados o correos comerciales (ej. `@gmail.com`) o docentes (`@utalca.cl`)
- **THEN** el extractor ignora todo contenido que no corresponda al dominio de estudiantes `@alumnos.utalca.cl`, omitiéndolo silenciosamente sin abortar el procesamiento de los correos válidos.

#### Scenario: Confirmación y resumen tras la ingesta de archivo CSV
- **WHEN** el docente confirma la importación de la nómina detectada en el archivo CSV
- **THEN** el sistema enrola en lote los correos nuevos a la lista blanca del curso, preserva los preexistentes sin duplicar y retroalimenta al docente con el número de estudiantes agregados e ignorados.

### Requirement: Visualización de Cursos y Ayudantías para Estudiantes
El sistema DEBE (SHALL) presentar a cada estudiante sus asignaturas ordenadas, destacando en primer lugar los cursos donde actúa como Ayudante de cátedra y paginando la cuadrícula para evitar scrolls extensos.

#### Scenario: Consulta de asignaturas del estudiante
- **WHEN** un estudiante carga su panel de cursos en `/estudiante/cursos`
- **THEN** el sistema lista las ayudantías con indicador prioritario `is_ayudante = true` seguidas por los cursos regulares en los que está matriculado o ha interactuado.

#### Scenario: Paginación de tarjetas de cursos del estudiante
- **WHEN** el estudiante está enrolado o participa en más de 6 asignaturas
- **THEN** la cuadrícula de cursos se pagina a 6 tarjetas por página utilizando el componente `ListPagination`.
