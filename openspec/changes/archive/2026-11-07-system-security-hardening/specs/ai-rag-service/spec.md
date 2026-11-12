# Spec Delta: ai-rag-service

## MODIFIED Requirements

### Requirement: Extracción Multimodal de Texto y Transcripciones
El sistema DEBE (SHALL) proveer extractores especializados capaces de procesar documentos PDF, Word (.docx), presentaciones PowerPoint (.pptx), hojas de cálculo (.xlsx), archivos de texto plano, código fuente, imágenes y videos de YouTube, sanitizando de forma estricta los documentos XML contra vulnerabilidades de inyección externa (XXE) y bombas lógicas (Billion Laughs), y rechazando de forma segura archivos binarios no indexables.

#### Scenario: Procesamiento de documento PDF nativo
- **WHEN** se indexa un archivo con tipo MIME `application/pdf`
- **THEN** el sistema extrae el texto de todas las páginas mediante `pdf_parser` preservando la estructura semántica de párrafos.

#### Scenario: Procesamiento de presentaciones PowerPoint (.pptx)
- **WHEN** se indexa un archivo de presentación `.pptx` o tipo MIME `application/vnd.openxmlformats-officedocument.presentationml.presentation`
- **THEN** el sistema invoca `pptx_parser`, procesando el XML mediante analizadores inmunes a ataques XXE (`defusedxml`), extrayendo títulos de diapositivas, textos de viñetas, notas al pie y tablas convertidas a formato Markdown.

#### Scenario: Procesamiento de hojas de cálculo Excel (.xlsx)
- **WHEN** se indexa un archivo `.xlsx` o tipo MIME `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- **THEN** el sistema invoca `xlsx_parser`, procesando las celdas y filas mediante analizadores seguros (`defusedxml`) para convertirlas en tablas estructuradas en Markdown sin riesgo de expansión de entidades.

#### Scenario: Detección y neutralización de payload XML malicioso (XXE)
- **WHEN** un archivo `.pptx` o `.xlsx` incluye entidades XML externas o expansión exponencial de entidades
- **THEN** el parser neutraliza la entidad o rechaza la operación de forma segura sin resolver llamadas externas ni agotar la memoria del servidor.

#### Scenario: Procesamiento de archivos de texto plano y código fuente
- **WHEN** se indexa un archivo de texto o código fuente (`.txt`, `.md`, `.csv`, `.json`, `.py`, `.java`, `.c`, `.cpp`, `.js`, `.ts`, `.sql`)
- **THEN** el sistema utiliza `text_parser` decodificando el contenido en UTF-8 o Latin-1 y prefijando el identificador del archivo.

#### Scenario: Procesamiento de enlace multimedia de YouTube
- **WHEN** se indexa un recurso con tipo MIME `video/youtube`
- **THEN** el sistema invoca `youtube_parser`, extrae los subtítulos automáticos en español y los normaliza como texto plano.

#### Scenario: Rechazo seguro de binarios o formatos no indexables
- **WHEN** se solicita indexar un archivo binario no admitido en el pipeline RAG (como audios `.mp3`, videos locales `.mp4`, archivos comprimidos `.zip` o ejecutables)
- **THEN** el sistema rechaza la indexación arrojando un error descriptivo sin contaminar la base vectorial con decodificaciones corruptas.

### Requirement: Segmentación Semántica y Cómputo Idempotente de Embeddings
El sistema DEBE (SHALL) segmentar el texto en fragmentos con solapamiento y generar vectores de incrustación garantizando que no queden vectores duplicados de versiones anteriores y que la tabla de almacenamiento vectorial esté protegida con Row Level Security (RLS).

#### Scenario: Reindexación de un archivo previamente cargado
- **WHEN** se vuelve a invocar la indexación sobre un archivo que ya tenía vectores en `tabla_vector`
- **THEN** el sistema ejecuta una purga previa de los vectores anteriores del archivo antes de insertar los nuevos fragmentos en lotes.

#### Scenario: Aislamiento de vectores bajo Row Level Security
- **WHEN** los vectores son persistidos en `tabla_vector`
- **THEN** las políticas RLS garantizan que únicamente el backend autenticado con `service_role` o los usuarios con membresía autorizada en el curso correspondiente puedan acceder a los fragmentos vectoriales.
