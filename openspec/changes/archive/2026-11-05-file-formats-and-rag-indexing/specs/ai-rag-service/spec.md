# Spec Delta: ai-rag-service

## MODIFIED Requirements

### Requirement: Extracción Multimodal de Texto y Transcripciones
El sistema DEBE (SHALL) proveer extractores especializados capaces de procesar documentos PDF, Word (.docx), presentaciones PowerPoint (.pptx), hojas de cálculo (.xlsx), archivos de texto plano, código fuente, imágenes y videos de YouTube, rechazando de forma segura archivos binarios no indexables.

#### Scenario: Procesamiento de documento PDF nativo
- **WHEN** se indexa un archivo con tipo MIME `application/pdf`
- **THEN** el sistema extrae el texto de todas las páginas mediante `pdf_parser` preservando la estructura semántica de párrafos.

#### Scenario: Procesamiento de presentaciones PowerPoint (.pptx)
- **WHEN** se indexa un archivo de presentación `.pptx` o tipo MIME `application/vnd.openxmlformats-officedocument.presentationml.presentation`
- **THEN** el sistema invoca `pptx_parser`, extrayendo títulos de diapositivas, textos de viñetas, notas al pie y tablas convertidas a formato Markdown.

#### Scenario: Procesamiento de hojas de cálculo Excel (.xlsx)
- **WHEN** se indexa un archivo `.xlsx` o tipo MIME `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- **THEN** el sistema invoca `xlsx_parser`, procesando las celdas y filas de cada hoja para convertirlas en tablas estructuradas en Markdown.

#### Scenario: Procesamiento de archivos de texto plano y código fuente
- **WHEN** se indexa un archivo de texto o código fuente (`.txt`, `.md`, `.csv`, `.json`, `.py`, `.java`, `.c`, `.cpp`, `.js`, `.ts`, `.sql`)
- **THEN** el sistema utiliza `text_parser` decodificando el contenido en UTF-8 o Latin-1 y prefijando el identificador del archivo.

#### Scenario: Procesamiento de enlace multimedia de YouTube
- **WHEN** se indexa un recurso con tipo MIME `video/youtube`
- **THEN** el sistema invoca `youtube_parser`, extrae los subtítulos automáticos en español y los normaliza como texto plano.

#### Scenario: Rechazo seguro de binarios o formatos no indexables
- **WHEN** se solicita indexar un archivo binario no admitido en el pipeline RAG (como audios `.mp3`, videos locales `.mp4`, archivos comprimidos `.zip` o ejecutables)
- **THEN** el sistema rechaza la indexación arrojando un error descriptivo sin contaminar la base vectorial con decodificaciones corruptas.
