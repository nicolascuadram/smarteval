# teacher-cockpit Specification

## Purpose
Proveer a los docentes tableros de mando consolidados ("Cockpits") en tres niveles jerárquicos (Global, Curso y Evaluación), guiando proactivamente la completitud pedagógica, visibilizando métricas clave de acceso estudiantil y ofreciendo atajos contextuales eficientes.

## Requirements

### Requirement: Tablero de Inicio Global del Docente
El sistema DEBE (SHALL) proveer una vista de inicio docente en la ruta `/docente` que consolide el período académico activo y los cursos del usuario ordenados por período descendente, ofreciendo un estado vacío proactivo cuando no existan cursos registrados y paginación acotada para evitar scrolls masivos.

#### Scenario: Visualización de cursos en inicio global
- **WHEN** un docente autenticado accede a la ruta `/docente`
- **THEN** el sistema presenta el período académico en curso y las tarjetas de sus asignaturas ordenadas cronológicamente por período de forma descendente, con acceso directo a cada curso.

#### Scenario: Paginación de tarjetas de cursos del período activo
- **WHEN** el docente posee más de 6 asignaturas registradas en el semestre en curso en `/docente`
- **THEN** el sistema pagina la cuadrícula a un máximo de 6 tarjetas por página y despliega el componente desacoplado `ListPagination` con resumen y navegación estable sin alterar la posición del scroll.

#### Scenario: Estado vacío con acción asistida de creación
- **WHEN** el docente accede a `/docente` y no posee ningún curso creado ni asignado
- **THEN** el sistema despliega una tarjeta de estado vacío orientadora con un botón de llamada a la acción que redirige a `/docente/cursos` activando automáticamente el modal de creación de curso.

#### Scenario: Visualización de migas de pan en nivel raíz
- **WHEN** el docente se encuentra en la vista `/docente`
- **THEN** el componente de migas de pan renderiza visiblemente el elemento "Inicio" con su ícono y estado de página actual (`aria-current="page"`).

### Requirement: Modo Proyección en Aula para Códigos QR
El sistema DEBE (SHALL) proveer un modo de proyección a pantalla completa para códigos QR de cursos y evaluaciones diseñado para proyectores y pantallas horizontales, garantizando cero desbordes verticales (`100vh`), distribución en 2 columnas con instrucciones paso a paso, alternancia de pantalla completa nativa y salida rápida mediante la tecla Escape.

#### Scenario: Proyección en sala de clases sin cortes verticales
- **WHEN** el docente activa el modo proyección de un código QR (evaluación o curso) en un proyector de aula o pantalla horizontal
- **THEN** el sistema despliega una interfaz landscape en dos columnas (columna izquierda con pasos pedagógicos 1-2-3 y URL de respaldo, columna derecha con tarjeta QR acotada a `max-h-[50vh]`), garantizando que todo el contenido sea visible simultáneamente sin barras de desplazamiento vertical.

#### Scenario: Control de pantalla completa y salida con Escape
- **WHEN** el usuario pulsa el botón de pantalla completa o presiona la tecla Escape durante la proyección
- **THEN** el sistema conmuta el modo pantalla completa nativo del navegador o cierra inmediatamente la vista de proyección restaurando el foco.

### Requirement: Tablero de Inicio a Nivel de Curso
El sistema DEBE (SHALL) proveer una vista de inicio de curso en la ruta `/docente/curso/[id_curso]` que consolide métricas de evaluaciones visibles paginadas, alertas proactivas de salud pedagógica y un generador del código QR del curso.

#### Scenario: Despliegue de métricas de acceso por evaluación
- **WHEN** el docente accede al inicio del curso y existen evaluaciones en estado visible
- **THEN** el sistema muestra el total de accesos estudiantiles de cada evaluación desglosando los ingresos originados por escaneo QR frente a enlaces directos.

#### Scenario: Paginación de tarjetas de evaluaciones visibles
- **WHEN** existen más de 4 evaluaciones visibles en el inicio del curso
- **THEN** el sistema pagina las tarjetas a 4 unidades por página, mostrando controles desacoplados de navegación que no desplazan la ventana.

#### Scenario: Detección proactiva de alertas pedagógicas
- **WHEN** el sistema detecta que el curso no tiene evaluaciones, todas las evaluaciones están ocultas, no cuenta con estudiantes en lista blanca o carece de ayudante de cátedra
- **THEN** el sistema despliega bloques de recomendación pedagógica específicos con botones de acceso directo a la acción sugerida.

#### Scenario: Generación y proyección de Código QR del curso
- **WHEN** el docente presiona el botón de Código QR del curso en el tablero de inicio
- **THEN** el sistema abre un modal interactivo con el código QR vectorial generado apuntando a la ruta pública del curso, permitiendo su descarga o proyección en pantalla completa para el aula.

### Requirement: Tablero de Inicio a Nivel de Evaluación y Completitud Pedagógica
El sistema DEBE (SHALL) proveer una vista de inicio de evaluación en la ruta `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]` centrada en dos Hero Cards para el Documento Oficial y el Instrumento Oficial, motivando el uso de rúbricas o pautas de corrección, y paginando los recursos de apoyo.

#### Scenario: Despliegue de Hero Cards para archivos destacados
- **WHEN** el docente ingresa al inicio de una evaluación con un Documento y un Instrumento marcados como destacados
- **THEN** el sistema presenta prominentemente ambos materiales en dos tarjetas Hero principales superiores, indicando su tipo, nombre, fecha y estado de disponibilidad.

#### Scenario: Alerta orientadora ante ausencia de Instrumento Oficial
- **WHEN** la evaluación dispone de un Documento Oficial pero no tiene asignado un Instrumento de evaluación destacado
- **THEN** la tarjeta Hero correspondiente al Instrumento muestra un estado pedagógico de atención motivando al docente a crear o vincular una rúbrica o pauta, proveyendo enlaces de un clic hacia el Generador con IA y el Constructor de Plantillas.

#### Scenario: Paginación de materiales de apoyo y recursos complementarios
- **WHEN** el tablero de evaluación carga los archivos complementarios y existen más de 6 recursos
- **THEN** la cuadrícula pagina a 6 recursos por página permitiendo avanzar y retroceder sin scrolls abruptos ni desbordes.

#### Scenario: Métricas complementarias de materiales de apoyo
- **WHEN** el tablero de evaluación carga los archivos complementarios
- **THEN** el sistema exhibe un contador de materiales de apoyo asociados y un enlace directo a la vista detallada de archivos en `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/archivos`.
