# Spec Delta: template-builder

## MODIFIED Requirements

### Requirement: Inicialización y Aplicación de Presets Pedagógicos
El sistema DEBE (SHALL) permitir inicializar un nuevo instrumento evaluativo seleccionando presets prediseñados acordes a la normativa académica institucional.

#### Scenario: Creación desde Preset de Certamen/Control
- **WHEN** un docente selecciona el preset de prueba estándar para una evaluación existente
- **THEN** el sistema inicializa un `DocumentoPlantillaJSON` con encabezado institucional precargado con los datos del curso, sección de datos del estudiante, instrucciones generales y preguntas modelo.

#### Scenario: Creación desde Preset de Rúbrica Analítica
- **WHEN** el docente selecciona el preset de rúbrica
- **THEN** el lienzo se inicializa con una matriz estructurada con la escala predeterminada (por defecto 5 niveles canónicos de la Universidad de Talca: Pésimo a Excelente) y criterios base que totalizan el 100% de ponderación.

#### Scenario: Creación desde Preset de Solucionario
- **WHEN** el docente selecciona el preset de solucionario
- **THEN** el lienzo se inicializa con encabezado institucional de pauta de corrección, directrices docentes y bloques modelo de preguntas y respuestas justificadas.

## ADDED Requirements

### Requirement: Selección Dinámica de Columnas en Matriz de Rúbrica
El bloque `MATRIZ_RUBRICA` DEBE (SHALL) proveer un control interactivo que permita al docente seleccionar la cantidad de niveles de desempeño en un rango restringido entre 3 y 7 columnas inclusive.

#### Scenario: Cambio en la cantidad de columnas de la rúbrica
- **WHEN** el docente selecciona una nueva cantidad de columnas (entre 3 y 7) en el selector del bloque de rúbrica
- **THEN** el sistema regenera la lista de niveles cargando los títulos y rangos de nota predefinidos según la escala institucional correspondiente a dicha cardinalidad, manteniendo la posibilidad de editar sus textos manualmente.

#### Scenario: Preservación de descriptores al redimensionar columnas
- **WHEN** el docente cambia la cantidad de columnas de la rúbrica
- **THEN** los criterios de evaluación existentes conservan sus descripciones en los niveles que se mantienen activos, inicializando descripciones base o vacías en columnas añadidas y descartando las columnas recortadas.

#### Scenario: Restricción de límites de cardinalidad
- **WHEN** se intenta definir una cantidad de columnas inferior a 3 o superior a 7
- **THEN** la interfaz bloquea la selección e impide la persistencia de rúbricas con un número inválido de niveles.

### Requirement: Compilación Vectorial de Rúbricas con Columnas Flexibles
El compilador PDF DEBE (SHALL) calcular dinámicamente el ancho proporcional de cada columna de nivel de desempeño en base al total de niveles presentes (3 a 7), asegurando legibilidad tipográfica y distribución balanceada sin desbordes de página.

#### Scenario: Compilación de rúbrica de 3 a 7 columnas en PDF
- **WHEN** se compila un documento que contiene un bloque `MATRIZ_RUBRICA` con entre 3 y 7 niveles en hoja A4 o Letter
- **THEN** el compilador distribuye el ancho horizontal total entre el nombre del criterio, las columnas de niveles calculadas dinámicamente y la columna de peso si está activa, evitando truncamientos o saltos ilegibles.
