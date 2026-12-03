# Delta de Especificación: `academic-courses`

## MODIFIED Requirements

### Requirement: Gestión de la Lista Blanca de Estudiantes
El sistema DEBE (SHALL) permitir enrolar listas de estudiantes por ingreso manual o importación CSV/texto delimitado, exigiendo estrictamente el dominio `@alumnos.utalca.cl` en ambos canales, desplegando la nómina paginada y permitiendo volver a modalidad pública.

#### Scenario: Carga manual con validación estricta de dominio estudiantil
- **WHEN** el docente o administrador ingresa correos manualmente en `AddStudentsModal` y ejecuta `StudentAccessService.addAuthorizedEmails`
- **THEN** el sistema normaliza a minúsculas, acepta exclusivamente correos `@alumnos.utalca.cl`, rechaza o reporta correos de otros dominios, inserta los nuevos en `tabla_control_acceso` y devuelve `{ added, ignored, errors }`.

#### Scenario: Banner de solo lectura para colaboradores no titulares
- **WHEN** un co-docente o ayudante visualiza `StudentAccessManager` sin ser titular ni administrador
- **THEN** el sistema oculta los controles de edición y muestra un banner informativo indicando que solo el docente titular o un administrador puede modificar la lista blanca.

#### Scenario: Conversión de curso restringido a modalidad pública
- **WHEN** el docente titular o administrador presiona `"Hacer Público"` en `StudentAccessManager`
- **THEN** el sistema invoca `StudentAccessService.clearAccessList` eliminando todos los registros de `tabla_control_acceso` para el curso y habilitando el acceso público.

#### Scenario: Paginación de la tabla de estudiantes autorizados
- **WHEN** el curso posee más de 10 estudiantes autorizados en su lista de acceso
- **THEN** la tabla segmenta a 10 estudiantes por página mediante `usePagination` e integra controles de paginación en `TableFooter` sin alterar el scroll.

#### Scenario: Importación resiliente desde archivo CSV con columnas heterogéneas
- **WHEN** el docente carga un archivo CSV que contiene múltiples columnas (tales como RUT, nombres, matrículas, notas) y delimitadores variados (comas o puntos y comas)
- **THEN** el sistema analiza el archivo en el navegador, extrae todos los correos que contengan el patrón `@alumnos.utalca.cl` sin importar la posición de la columna, los desduplica y muestra una vista previa con el conteo de alumnos detectados.

#### Scenario: Ignorado estricto de celdas no estudiantiles o dominios ajenos
- **WHEN** el archivo CSV contiene celdas de texto arbitrario, números, encabezados o correos comerciales (ej. `@gmail.com`) o docentes (`@utalca.cl`)
- **THEN** el extractor ignora todo contenido que no corresponda al dominio de estudiantes `@alumnos.utalca.cl`, omitiéndolo silenciosamente sin abortar el procesamiento de los correos válidos.

#### Scenario: Confirmación y resumen tras la ingesta de archivo CSV
- **WHEN** el docente confirma la importación de la nómina detectada en el archivo CSV
- **THEN** el sistema enrola en lote los correos nuevos a la lista blanca del curso, preserva los preexistentes sin duplicar y retroalimenta al docente con el número de estudiantes agregados e ignorados.

### Requirement: Resolución de Acceso a Asignaturas mediante Código QR
El sistema DEBE (SHALL) resolver el acceso mediante códigos QR y enlaces `/c/[id]`, validando modalidad pública, matrícula en lista blanca o membresía docente/gestor (`BUG-06`), sin insertar registros en `tabla_acceso` (tabla vinculada exclusivamente a evaluaciones).

#### Scenario: Escaneo de código QR en curso con acceso público
- **WHEN** un usuario escanea el código QR de un curso público (`/c/[id]?src=qr`)
- **THEN** la página `c/[id].astro` detecta `isPublic = true` y redirige directamente a `/estudiante/curso/[id]` sin escribir en `tabla_acceso`.

#### Scenario: Escaneo de código QR en curso restringido por usuario autorizado
- **WHEN** un estudiante matriculado en `tabla_control_acceso`, el docente titular, un gestor en `tabla_gestor_curso` o un `ADMIN` accede a `/c/[id]` de un curso restringido
- **THEN** el sistema valida su membresía o rol de gestión y redirige a `/estudiante/curso/[id]`.

#### Scenario: Intento de acceso a curso restringido por usuario no autorizado
- **WHEN** un usuario sin matrícula ni rol de gestión en el curso accede a `/c/[id]` de un curso restringido
- **THEN** el sistema bloquea la redirección mostrando un aviso de acceso restringido con opciones para cambiar de cuenta o volver al listado de cursos.
