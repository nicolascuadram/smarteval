# Design: file-formats-and-rag-indexing

## Context
Ver motivación en `proposal.md`. Actualmente, la plataforma SmartEval restringe la subida de archivos en tres capas: el selector HTML del cliente (`accept` en `UploadFileModal.tsx`), el bucket de Supabase Storage (`allowed_mime_types` en `backend/dev/storage-bucket.sql`) y la falta de extractores especializados en `ai-service` para presentaciones (.pptx) y hojas de cálculo (.xlsx).

Adicionalmente, el componente selector de contexto de apoyo (`SelectorContextoApoyo.tsx`) filtra únicamente enlaces de video de YouTube/Vimeo, pero no valida si un archivo subido de tipo `APOYO` es técnicamente convertible a vectores o si se trata de un binario no indexable (audio local, video MP4, archivo comprimido, etc.).

## Goals / Non-Goals

**Goals:**
- Permitir la subida de cualquier formato de archivo en la vista de evaluación (hasta 50 MB) eliminando el filtro `accept` y configurando `allowed_mime_types = NULL` en el bucket `material-evaluaciones`.
- Implementar `PptxParser` en `ai-service` mediante `python-pptx` para extraer diapositivas, títulos, viñetas, notas del docente y tablas hacia Markdown.
- Implementar `XlsxParser` en `ai-service` mediante `openpyxl` para convertir hojas de cálculo a tablas Markdown.
- Habilitar la ingestión de código fuente y texto plano (`.py`, `.java`, `.c`, `.cpp`, `.cs`, `.js`, `.ts`, `.sql`, `.html`, `.css`, `.md`, `.txt`, `.csv`, `.json`) mediante `TextParser`.
- Crear una utilidad unificada `isIndexableFileType` en el frontend (`fileClassification.ts`) que determine si un archivo puede ser procesado por el motor RAG.
- Integrar `isIndexableFileType` en `SelectorContextoApoyo.tsx` para mostrar exclusivamente archivos indexables con iconografía dinámica según la categoría del archivo.
- Rechazar de forma segura la indexación de formatos binarios no indexables (audios, videos locales, archivos comprimidos, ejecutables) en `ParserFactory`, arrojando una excepción descriptiva.

**Non-Goals:**
- No se implementa previsualización nativa en el navegador para archivos binarios de Office (Word, PowerPoint, Excel); estos se gestionan mediante descarga directa a través de `FallbackDownloadCard` en `FileViewerModal.tsx`.
- No se realiza transcripción automática de archivos de audio locales (.mp3, .wav) ni extracción de cuadros de videos (.mp4); estos quedan como material descargable fuera de la lista de indexación RAG.
- No se alteran los estilos de bloques de examen ni KaTeX.

## Decisions

### 1. Desbloqueo del bucket de Supabase Storage (`allowed_mime_types = NULL`)
- **Decisión:** Modificar el bucket `material-evaluaciones` ejecutando `UPDATE storage.buckets SET allowed_mime_types = NULL WHERE id = 'material-evaluaciones'`.
- **Razón:** Supabase Storage permite subir cualquier binario cuando este campo es nulo, preservando la cuota máxima de 50MB (`file_size_limit = 52428800`).
- **Alternativas consideradas:** Mantener una lista exhaustiva de cientos de MIME types. Se descartó por ser frágil ante extensiones atípicas o MIME types variables enviados por navegadores en Windows y macOS.
- **Sincronización:** Se crea la migración `backend/dev/migrations/020_free_storage_bucket_mime_types.sql` y se sincroniza en `backend/dev/storage-bucket.sql`.

### 2. Extractor de Presentaciones PowerPoint (`PptxParser`)
- **Decisión:** Incorporar la librería `python-pptx==1.0.2` en `ai-service/requirements.txt` y crear `services/parsers/pptx_parser.py`.
- **Estructuración del contenido extraído:**
  ```markdown
  ## Diapositiva {índice}: {título}
  {párrafos de texto y viñetas}

  ### Tabla {n}
  | Columna 1 | Columna 2 |
  | --- | --- |
  | Valor 1 | Valor 2 |

  > Notas del docente: {notas_orador}
  ```
- **Razón:** Los docentes universitarios concentran gran parte de su materia en presentaciones de diapositivas. Extraer títulos y notas de diapositiva preserva la jerarquía pedagógica para el chunking semántico.

### 3. Extractor de Hojas de Cálculo Excel (`XlsxParser`)
- **Decisión:** Utilizar `openpyxl` (ya instalado en el entorno) para recorrer las hojas de trabajo activas y convertir filas/columnas con datos en tablas Markdown.
- **Razón:** Permite que pautas numéricas, matrices o tablas de datos sean vectorizadas como texto estructurado.

### 4. Soporte Ampliado para Código Fuente y Texto en `TextParser`
- **Decisión:** Extender `ParserFactory` para enrutar extensiones de código (`.py`, `.java`, `.c`, `.cpp`, `.cs`, `.js`, `.ts`, `.sql`, `.html`, `.css`, `.r`) directamente hacia `TextParser`.
- **Razón:** Son archivos UTF-8 puros. No requieren librerías de terceros y son de vital importancia para evaluaciones en carreras de ingeniería e informática.

### 5. Whitelist de Formatos Indexables y Helper en Frontend
- **Decisión:** Crear `src/core/utils/fileClassification.ts` con funciones puras:
  ```typescript
  export type CategoriaFormatoArchivo = 'pdf' | 'document' | 'presentation' | 'spreadsheet' | 'code' | 'text' | 'image' | 'media' | 'archive' | 'other';

  export function getFileCategory(filename: string, mimeType?: string): CategoriaFormatoArchivo;
  export function isIndexableFileType(file: { nombre: string; tipo_mime?: string }): boolean;
  ```
- **Formatos Indexables (Whitelist):**
  - Documentos / Texto: `.pdf`, `.docx`, `.doc`, `.txt`, `.md`, `.json`, `.csv`.
  - Presentaciones: `.pptx`.
  - Hojas de cálculo: `.xlsx`.
  - Código fuente: `.py`, `.java`, `.c`, `.cpp`, `.cs`, `.js`, `.ts`, `.sql`, `.html`, `.css`, `.r`.
  - Imágenes: `.png`, `.jpg`, `.jpeg`, `.webp`.
- **Formatos Excluidos de Indexación (No Indexables):**
  - Audio: `.mp3`, `.wav`, `.ogg`, `.m4a`, etc.
  - Video local: `.mp4`, `.webm`, `.avi`, etc.
  - Video web: `youtube`, `vimeo`.
  - Comprimidos: `.zip`, `.rar`, `.7z`, `.tar`, `.gz`.
  - Ejecutables / binarios: `.exe`, `.bin`, `.iso`, `.dll`.

### 6. Iconografía Dinámica en `SelectorContextoApoyo.tsx`
- **Decisión:** En lugar de forzar `<PDFIcon size={14} />`, renderizar condicionalmente según `getFileCategory`:
  - `pdf` → `PDFIcon`
  - `document` | `presentation` | `text` → `FileTextIcon`
  - `spreadsheet` → `TableIcon`
  - `code` → `FileCodeIcon`
  - `image` → `ImageIcon`

## Architecture & Data Flow

```mermaid
flowchart TD
    subgraph Docente["Docente en Navegador"]
        A[UploadFileModal: Cualquier Archivo] -->|Multipart POST| B[FileService.uploadPhysicalFile]
        C[SelectorContextoApoyo] -->|Filtra con isIndexableFileType| D[Lista Archivos Indexables]
    end

    subgraph Supabase["Infraestructura Supabase"]
        B -->|allowed_mime_types = NULL| E[(Bucket: material-evaluaciones)]
        B -->|INSERT| F[(tabla_archivo)]
    end

    subgraph RAG["Microservicio ai-service"]
        D -->|POST /api/v1/context/index| G[ParserFactory.get_parser]
        G -->|application/pdf| H[PdfParser]
        G -->|docx / doc| I[DocxParser]
        G -->|pptx| J[PptxParser]
        G -->|xlsx| K[XlsxParser]
        G -->|code / txt / md / json| L[TextParser]
        G -->|images| M[ImageParser]
        G -->|audio / video / zip / binario| N[UnsupportedFileTypeError - 400]
        H & I & J & K & L & M --> O[Chunking & Embeddings]
        O --> P[(tabla_vector)]
    end
```

## Risks / Trade-offs

- **[Riesgo] Subida de archivos muy pesados o no visualizables:**
  - *Mitigación:* Se mantiene la cuota máxima estricta de 50MB en Storage y frontend. Si el navegador no puede previsualizarlo nativamente, `FileViewerModal` presenta la tarjeta de descarga directa `FallbackDownloadCard`.
- **[Riesgo] Presentaciones PPTX con diapositivas basadas exclusivamente en imágenes:**
  - *Mitigación:* `PptxParser` extraerá todo el texto disponible en formas y notas. Si una diapositiva es puramente un gráfico sin texto, no generará texto espurio.
- **[Riesgo] Ingestión accidental de binarios en RAG si el usuario forza una llamada API directa:**
  - *Mitigación:* `ParserFactory` detecta extensiones/MIME types no soportados y arroja `UnsupportedFileTypeError`, impidiendo que `TextParser` intente decodificar bytes binarios con caracteres inválidos.
