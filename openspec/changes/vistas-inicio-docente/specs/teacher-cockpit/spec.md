# Spec Delta: teacher-cockpit

## Purpose
Proveer a los docentes tableros de mando consolidados ("Cockpits") en tres niveles jerárquicos (Global, Curso y Evaluación), guiando proactivamente la completitud pedagógica, visibilizando métricas clave de acceso estudiantil y ofreciendo atajos contextuales eficientes.

## ADDED Requirements

### Requirement: Tablero de Inicio Global del Docente
El sistema DEBE (SHALL) proveer una vista de inicio docente en la ruta `/docente` que consolide el período académico activo y los cursos del usuario ordenados por período descendente, ofreciendo un estado vacío proactivo cuando no existan cursos registrados.

#### Scenario: Visualización de cursos en inicio global
- **WHEN** un docente autenticado accede a la ruta `/docente`
- **THEN** el sistema presenta el período académico en curso y las tarjetas de sus asignaturas ordenadas cronológicamente por período de forma descendente, con acceso directo a cada curso.

#### Scenario: Estado vacío con acción asistida de creación
- **WHEN** el docente accede a `/docente` y no posee ningún curso creado ni asignado
- **THEN** el sistema despliega una tarjeta de estado vacío orientadora con un botón de llamada a la acción que redirige a `/docente/cursos` activando automáticamente el modal de creación de curso.

### Requirement: Tablero de Inicio a Nivel de Curso
El sistema DEBE (SHALL) proveer una vista de inicio de curso en la ruta `/docente/curso/[id_curso]` que consolide métricas de evaluaciones visibles, alertas proactivas de salud pedagógica y un generador del código QR del curso.

#### Scenario: Despliegue de métricas de acceso por evaluación
- **WHEN** el docente accede al inicio del curso y existen evaluaciones en estado visible
- **THEN** el sistema muestra el total de accesos estudiantiles de cada evaluación desglosando los ingresos originados por escaneo QR frente a enlaces directos.

#### Scenario: Detección proactiva de alertas pedagógicas
- **WHEN** el sistema detecta que el curso no tiene evaluaciones, todas las evaluaciones están ocultas, no cuenta con estudiantes en lista blanca o carece de ayudante de cátedra
- **THEN** el sistema despliega bloques de recomendación pedagógica específicos con botones de acceso directo a la acción sugerida.

#### Scenario: Generación y proyección de Código QR del curso
- **WHEN** el docente presiona el botón de Código QR del curso en el tablero de inicio
- **THEN** el sistema abre un modal interactivo con el código QR vectorial generado apuntando a la ruta pública del curso, permitiendo su descarga o proyección en pantalla completa para el aula.

### Requirement: Tablero de Inicio a Nivel de Evaluación y Completitud Pedagógica
El sistema DEBE (SHALL) proveer una vista de inicio de evaluación en la ruta `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]` centrada en dos Hero Cards para el Documento Oficial y el Instrumento Oficial, motivando el uso de rúbricas o pautas de corrección.

#### Scenario: Despliegue de Hero Cards para archivos destacados
- **WHEN** el docente ingresa al inicio de una evaluación con un Documento y un Instrumento marcados como destacados
- **THEN** el sistema presenta prominentemente ambos materiales en dos tarjetas Hero principales superiores, indicando su tipo, nombre, fecha y estado de disponibilidad.

#### Scenario: Alerta orientadora ante ausencia de Instrumento Oficial
- **WHEN** la evaluación dispone de un Documento Oficial pero no tiene asignado un Instrumento de evaluación destacado
- **THEN** la tarjeta Hero correspondiente al Instrumento muestra un estado pedagógico de atención motivando al docente a crear o vincular una rúbrica o pauta, proveyendo enlaces de un clic hacia el Generador con IA y el Constructor de Plantillas.

#### Scenario: Métricas complementarias de materiales de apoyo
- **WHEN** el tablero de evaluación carga los archivos complementarios
- **THEN** el sistema exhibe un contador de materiales de apoyo asociados y un enlace directo a la vista detallada de archivos en `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/archivos`.
