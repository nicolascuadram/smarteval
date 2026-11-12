# Proposal: file-formats-and-rag-indexing

## Why
Actualmente, los docentes están restringidos a subir únicamente archivos PDF, imágenes JPG/PNG, audio MP3 o video MP4 en las evaluaciones. Aunque los docentes necesitan compartir y utilizar materiales de cátedra en múltiples formatos pedagógicos habituales (documentos Word `.docx`, presentaciones PowerPoint `.pptx`, hojas de cálculo `.xlsx`, apuntes Markdown `.md`, texto plano `.txt`, código fuente o archivos comprimidos), el sistema bloquea su subida mediante el selector HTML y las políticas del bucket de almacenamiento de Supabase.

Adicionalmente, el motor RAG de generación asistida (`ai-service`) debe ser capaz de ingerir e indexar vectorialmente aquellos formatos ricos en contenido textual (Word, PowerPoint, Excel, texto plano, código), mientras que los selectores de contexto docente deben discriminar con precisión qué archivos son técnicamente aptos para alimentar al modelo de lenguaje (whitelist de formatos indexables), ocultando recursos multimedia binarios no convertibles a vectores (audios, videos, archivos comprimidos).

## What Changes
- **Almacenamiento y subida libre de archivos en evaluaciones:**
  - Se elimina la restricción de extensiones en el componente modal de carga docente (`UploadFileModal.tsx`), permitiendo la selección de cualquier archivo de cátedra (hasta el límite de 50MB).
  - Se actualiza la configuración del bucket privado de Supabase Storage (`material-evaluaciones`) para permitir cualquier tipo MIME (`allowed_mime_types = NULL`), sincronizando la migración SQL `020_free_storage_bucket_mime_types.sql` con `backend/dev/storage-bucket.sql`.
  - El visor de archivos (`FileViewerModal.tsx` y `fileViewerUtils.ts`) preserva el modo de contingencia (`fallback`) para ofrecer la descarga directa de aquellos formatos que no admiten previsualización nativa en el navegador.

- **Ampliación del motor de extracción RAG (`ai-service`):**
  - Incorporación de extractor para presentaciones PowerPoint (`PptxParser`) utilizando `python-pptx`, extrayendo títulos, contenido de diapositivas, notas del orador y tablas estructuradas a Markdown.
  - Incorporación de extractor para hojas de cálculo Excel (`XlsxParser`) utilizando `openpyxl`, convirtiendo filas y columnas en tablas tabulares Markdown.
  - Habilitación de ingestión de código fuente (`.py`, `.java`, `.c`, `.cpp`, `.cs`, `.js`, `.ts`, `.sql`, `.html`, `.css`) y formatos de texto enriquecido/plano (`.md`, `.txt`, `.csv`, `.json`) a través de `TextParser`.
  - Robustecimiento de `ParserFactory` para mapear los nuevos tipos y evitar procesar binarios no indexables (audios, videos, ejecutables, zips), arrojando un error descriptivo en lugar de intentar decodificarlos como texto plano.

- **Filtro estandarizado y tipado en selector de contexto (`SelectorContextoApoyo.tsx`):**
  - Implementación de la función utilitaria `isIndexableFileType` que valida contra la lista blanca oficial de formatos RAG indexables (PDF, DOCX, PPTX, XLSX, TXT, MD, CSV, JSON, Código e Imágenes).
  - El selector en los modales de generación de documentos e instrumentos filtra estrictamente archivos de tipo `APOYO` que cumplan `isIndexableFileType(f)`.
  - Renderizado dinámico de iconos en el selector según la categoría de archivo (`PDFIcon`, `FileTextIcon`, `TableIcon`, `FileCodeIcon`, `ImageIcon`), eliminando el ícono fijo de PDF para todos los elementos.

## Capabilities

### Modified Capabilities
- `file-management`: Se modifica el requisito de subida y almacenamiento de archivos físicos para admitir formatos libres de archivo en el bucket `material-evaluaciones` (hasta 50MB) sin restricción de MIME types.
- `ai-rag-service`: Se amplía el requisito de extracción multimodal de texto para soportar presentaciones PowerPoint (`.pptx`), hojas de cálculo (`.xlsx`) y archivos de código fuente, definiendo la taxonomía de formatos indexables vs no indexables.
- `ai-material-generation`: Se modifica el requisito de parametrización y gestión de contexto para aplicar el filtro de formatos indexables (`isIndexableFileType`) e iconografía dinámica en `SelectorContextoApoyo`.

## Impact
- **Backend / Base de datos:** Nueva migración `backend/dev/migrations/020_free_storage_bucket_mime_types.sql` y actualización sincronizada en `backend/dev/storage-bucket.sql`.
- **Microservicio IA (`ai-service`):** Nueva dependencia `python-pptx==1.0.2` en `requirements.txt`, nuevos parsers `PptxParser` y `XlsxParser`, actualización en `ParserFactory`.
- **Frontend (`frontend/src`):** `UploadFileModal.tsx` permite cualquier archivo; `SelectorContextoApoyo.tsx` aplica la whitelist de indexación con iconos dinámicos; `fileViewerUtils.ts` mapea insignias y badges correspondientes.
