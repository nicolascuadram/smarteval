---
module: ai-rag-service
subsystem: ai-backend
version: 1.1.0
status: stable
owner_agent_role: feature-developer
criticality: high
dependencies:
  - backend/dev/schema.sql#tabla_vector
  - backend/dev/schema.sql#tabla_archivo
  - backend/dev/schema.sql#tabla_evaluacion
  - backend/dev/schema.sql#tabla_notificacion
  - backend/dev/schema.sql#tabla_configuracion_ia
  - openspec/specs/ai-material-generation/spec.md
  - openspec/specs/template-builder/spec.md
---

# Capacidad: Motor RAG e Ingesta Multiformato (ai-rag-service)

## Purpose
Microservicio backend en Python 3.12 (FastAPI 0.141, Pydantic v2, `AsyncOpenAI`, `langchain-text-splitters`, `pgvector`) encargado del ciclo de vida RAG V2: ingesta y extracción multimodal (PDF, DOCX, PPTX, XLSX, texto/código, imágenes VLM, YouTube), chunking jerárquico Small-to-Big, embeddings en lotes, búsqueda híbrida RRF (`match_documents_hybrid`), orquestación de prompts, auto-curación JSON, trazabilidad en disco y persistencia del instrumento generado.

---

## 1. Bounded Context y Límites de Responsabilidad

### Responsabilidades Primarias
- Ejecutar el pipeline de extracción multiformato mediante [`ParserFactory`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/parsers/factory.py):
  - **PDF:** Extracción de texto por página en `pdf_parser.py`, limpiando encabezados y pies de página repetidos (>=45% de páginas).
  - **DOCX:** Extracción de párrafos y conversión de tablas a Markdown con `docx_parser.py`.
  - **PPTX / XLSX:** Extracción de diapositivas, notas y hojas en Markdown con `pptx_parser.py` y `xlsx_parser.py` (con `defusedxml` en fallback ante XML inseguro).
  - **Texto / Markdown / Código:** Lectura directa UTF-8 / Latin-1 con `text_parser.py`.
  - **Imágenes:** Transcripción visual mediante VLM (`image_parser.py`) con soporte de notación matemática LaTeX `$`.
  - **YouTube:** Descarga de subtítulos con `youtube_parser.py` (disponible en backend; bloqueado en UI cliente por `fileClassification.ts`).
- Descargar binarios desde `material-evaluaciones` en Supabase Storage mediante [`storage_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/storage_service.py).
- Segmentar el texto en [`chunking_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/chunking_service.py) con arquitectura **Small-to-Big**: Parent Chunks (`1500/150` chars), Child Chunks (`350/50` chars) con breadcrumbs y fusión anti-ruido (`min_chunk_chars=120`).
- Computar embeddings en lotes (`EMBEDDING_BATCH_SIZE=25`) mediante [`embedding_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/embedding_service.py) y persistir en `tabla_vector` en lotes de 50 registros tras purgar vectores previos del archivo.
- Ejecutar recuperación RAG V2 en [`retrieval_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/retrieval_service.py): `query_transformer.transform_query` → embedding → `match_documents_hybrid` (**RRF `k=60`**, 60% coseno denso + 40% FTS español `tsv`, con fallback a `match_documents`) → deduplicación por `parent_id` + máx. 2 chunks/página → reensamblado **Small-to-Big** (`parent_content` ~1500 chars).
- Ensamblar prompts ([`prompt_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/prompt_service.py)) e invocar `AsyncOpenAI` (OpenRouter, `OPENROUTER_TIMEOUT_SECONDS=360.0`) con `response_format={"type": "json_object"}`, 1 reintento de autocorrección y `_assemble_document_with_scaffold`, validando contra [`DocumentoPlantillaJSON`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/schemas/template_schemas.py).
- Resolver documentos base JSON o binarios mediante [`document_resolver.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/document_resolver.py) y leer configuración con caché TTL 60s vía [`config_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/config_service.py).
- Transmitir eventos SSE (`step`, `pulse`, `completed`, `error`, `canceled`) con padding inicial de 2KB y `: ping` cada 15s vía [`generation_tracker.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/generation_tracker.py).
- Persistir el documento en `tabla_archivo`, subir un PDF placeholder de 1 página vía `pypdf` en Supabase Storage y emitir la notificación en `tabla_notificacion` mediante [`template_persistence_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/template_persistence_service.py).
- Registrar trazas `.json` y `.md` en disco (`/app/logs/generations/YYYY-MM-DD/`) y stdout mediante [`trace_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/trace_service.py).

### Fuera de Alcance (Non-Goals)
- No gestiona interfaz gráfica ni estado local en navegador (responsabilidad de `ai-material-generation`).
- No administra la interfaz del panel de administración ni la gestión de docentes (responsabilidad de `system-admin`).
- No gestiona sesiones de usuario de Supabase Auth en cookies (responsabilidad de `auth-access`).

---

## 2. Contratos de Datos e Interfaces

### Endpoints REST y Streaming (FastAPI - Puerto 8001, Límites Docker `1.5 CPU / 1024M`)
- **`POST /api/v1/generate/evaluation`:** Encola la generación de una evaluación (`202 Accepted`, `status: "INICIADO"`).
- **`POST /api/v1/generate/instrument`:** Encola la generación de rúbrica, pauta o solucionario (`202 Accepted`, `status: "INICIADO"`).
- **`POST /api/v1/generate/cancel/{job_id}`:** Cancela la `asyncio.Task` activa y emite evento SSE `canceled`.
- **`GET /api/v1/generate/events/{job_id}`:** Emite el stream SSE con padding 2KB y `: ping` cada 15s.
- **`GET /api/v1/generate/status/{job_id}`:** Consulta REST del estado en memoria del trabajo.
- **`POST /api/v1/context/index`:** Encola la indexación y vectorización de un archivo (`202 Accepted`).
- **`DELETE /api/v1/context/index/{archivo_id}`:** Purga vectores y restablece el archivo a `NOT_INDEXED`.
- **`GET /api/v1/context/status/{archivo_id}`:** Retorna el estado de indexación y el conteo de vectores.
- **`GET /api/v1/health`:** Comprobación básica de disponibilidad del contenedor (`status: "ok"`).
- **`GET /api/v1/db-health`:** Comprobación de conectividad leyendo la tabla legada `tabla_configuracion`.
- **`/api/v1/admin/*`:** Endpoints administrativos (`GET /config`, `PUT /config`, `POST /validate-key`, `POST /probe-embedding`, `POST /migrate-dimension`, `GET /openrouter-catalog`) protegidos con cabecera `X-Internal-Admin-Key` (`verify_internal_admin_key`).

### Seguridad de Red y CORS
- CORS en [`ai-service/main.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/main.py) restringido a los orígenes declarados en `ALLOWED_ORIGINS` ([`core/config.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/core/config.py)) con fallback a `SITE_URL` y localhost en desarrollo.

### Modelos de Entrada y Salida (Pydantic v2)
```python
class GenerateEvaluationRequest(BaseModel):
    ref_evaluacion: UUID
    instrucciones: str = ""
    tipo_evaluacion: Literal["PRUEBA", "LABORATORIO", "TAREA", "PROYECTO"] = "PRUEBA"
    num_preguntas: int | None = Field(default=None, ge=1, le=15)
    modalidad_preferida: Literal["MIXTA", "DESARROLLO", "SELECCION_MULTIPLE", "SUB_INCISOS"] | None = None
    modelo_override: str | None = None
    contexto_adicional: dict[str, Any] | None = Field(default_factory=dict)
    job_id: str | None = None
    ref_gestor: UUID | None = None
    nombre_docente: str | None = None
    archivos_ids: list[UUID] | None = None
    titulo_documento: str | None = None

class GenerateInstrumentRequest(BaseModel):
    ref_evaluacion: UUID
    tipo_instrumento: Literal["RUBRICA", "PAUTA_COTEJO", "SOLUCIONARIO"] = "RUBRICA"
    prueba_json: dict[str, Any]
    ref_archivo_base: UUID | None = None
    instrucciones: str | None = ""
    cantidad_columnas: int | None = Field(default=None, ge=3, le=7)
    modelo_override: str | None = None
    contexto_adicional: dict[str, Any] | None = Field(default_factory=dict)
    job_id: str | None = None
    ref_gestor: UUID | None = None
    nombre_docente: str | None = None
    titulo_documento: str | None = None
    archivos_ids: list[UUID] | None = None
```

### Contratos en PostgreSQL (`schema.sql`)
- **`public.tabla_vector`:**
  - `id UUID DEFAULT gen_random_uuid() PRIMARY KEY`.
  - `ref_archivo UUID NOT NULL REFERENCES public.tabla_archivo(id) ON DELETE CASCADE`.
  - `content TEXT NOT NULL`.
  - `embedding VECTOR(1536)`.
  - `metadata JSONB NOT NULL DEFAULT '{}'::jsonb`.
  - `tsv TSVECTOR GENERATED ALWAYS AS (to_tsvector('spanish', content)) STORED`.
- **Índices y Funciones RPC:**
  - `idx_tabla_vector_tsv` (GIN sobre `tsv`) e índice HNSW sobre `embedding` (cuando dimensión `<= 2000`).
  - `public.match_documents_hybrid(query_text, query_embedding, match_count, filter, rrf_k, archivos_filter)`: Fusión RRF (`k=60`, 60% denso + 40% FTS `tsv`).
  - `public.match_documents`: Fallback de similitud coseno denso.
  - `public.cambiar_dimension_embeddings(nueva_dimension INT)`: Trunca vectores, redimensiona `VECTOR(N)` y crea índice HNSW si `N <= 2000` o usa KNN SIMD si `N > 2000`.

---

## 3. Invariantes Críticas del Sistema

> [!IMPORTANT]
> Reglas técnicas y matemáticas inviolables del motor RAG:

- **INV-RAG-01 (Idempotencia en Indexación Vectorial):** Antes de insertar nuevos vectores en `tabla_vector`, el servicio borra los registros previos del `ref_archivo`, previniendo duplicación ante reindexaciones.
- **INV-RAG-02 (Aislamiento de Evaluaciones en Búsqueda):** Las RPC `match_documents_hybrid` y `match_documents` filtran por `metadata->>'ref_evaluacion'` y opcionalmente por `archivos_filter` (junto con RLS en `tabla_vector`).
- **INV-RAG-03 (Recuperación Híbrida RRF y Reensamblado Small-to-Big):** La recuperación combina búsqueda densa y léxica con RRF (`k=60`), deduplica por `parent_id`, limita a 2 fragmentos por página y entrega `parent_content` (~1500 chars) al LLM.
- **INV-RAG-04 (Auto-Curación de Anomalías Estructurales de JSON):** El pipeline repara desviaciones (`_auto_fix_common_block_anomalies`), normaliza bloques, asigna UUIDs, adapta claves dinámicas de rúbrica y normaliza pesos al 100% antes de validar con Pydantic v2.
- **INV-RAG-05 (Latidos de Progreso Pedagógico durante Inferencia):** Para inferencias mayores a 8 segundos, se emiten pulsos (`pulse`) incrementando el progreso y manteniendo activa la conexión SSE junto a `: ping` cada 15s.
- **INV-RAG-06 (Trazabilidad Integral en Disco y Stdout):** Todo intento de generación registra su bitácora `.json` y `.md` mediante `GenerationTracer` en `/app/logs/generations/YYYY-MM-DD/` y stdout, incluyendo modelo, latencia, tokens y chunks.

---

## 4. Diagramas de Flujo y Procesamiento

### Pipeline de Ingesta Multimodal y Vectorización Small-to-Big
```mermaid
flowchart TD
    Start["Gatillado de Indexación (index_file)"] --> SetProcessing["UPDATE tabla_archivo estado = 'PROCESSING'"]
    SetProcessing --> Download["storage_service.download_file(storage_path)"]
    Download --> SelectParser["ParserFactory.get_parser(mime_type, filename)"]
    SelectParser --> Parse["parser.parse(file_bytes) -> extracted_text"]

    Parse --> CheckText{"¿extracted_text >= 10 caracteres?"}
    CheckText -- "No" --> MarkFailed["UPDATE estado = 'FAILED'\n(Texto no legible o escaneo sin OCR)"]
    CheckText -- "Sí" --> Chunking["chunking_service: Small-to-Big\n(Parent 1500/150, Child 350/50, min 120)"]

    Chunking --> Embeddings["embedding_service (lotes de 25 embeddings)"]
    Embeddings --> PurgeOld["DELETE FROM tabla_vector WHERE ref_archivo = ..."]
    PurgeOld --> BatchInsert["INSERT en tabla_vector (lotes de 50 registros)"]
    BatchInsert --> MarkSuccess["UPDATE tabla_archivo estado = 'SUCCESS'"]
```

### Pipeline de Generación RAG V2 y Síntesis de Instrumentos
```mermaid
sequenceDiagram
    autonumber
    participant BFF as Astro BFF
    participant API as FastAPI Router (/generate)
    participant Tracker as generation_tracker
    participant RAG as retrieval_service
    participant Prompt as prompt_service
    participant LLM as AsyncOpenAI (OpenRouter)
    participant Persist as template_persistence_service
    participant DB as Supabase DB

    BFF->>API: POST /api/v1/generate/evaluation
    API->>Tracker: Registra job_id en estado 'INICIADO'
    API-->>BFF: Retorna 202 Accepted { job_id, status: 'INICIADO' }

    API->>Tracker: emit_step(15% - Recuperación RAG V2)
    API->>RAG: transform_query -> match_documents_hybrid (RRF k=60)
    DB-->>RAG: Candidatos híbridos (60% denso + 40% FTS)
    RAG-->>API: Parent chunks deduplicados (Small-to-Big)

    API->>Tracker: emit_step(30% - Ensamblado de Prompt)
    API->>Prompt: build_evaluation_prompt(chunks, metadata, instrucciones)

    API->>Tracker: emit_step(50% - Inferencia LLM)
    par Latidos cada 8s + : ping cada 15s
        API->>Tracker: emit_pulse(56% .. 74%)
    and Invocación json_object (timeout 360s)
        API->>LLM: chat.completions.create(response_format=json_object)
        LLM-->>API: Respuesta JSON (+ 1 reintento si falla)
    end

    API->>Tracker: emit_step(85% - Validación y Scaffold)
    API->>API: _auto_fix_common_block_anomalies + _assemble_document_with_scaffold

    API->>Tracker: emit_step(95% - Persistencia y Notificación)
    API->>Persist: INSERT tabla_archivo + PDF placeholder + tabla_notificacion
    API->>Tracker: complete_job(archivo_id, nombre_archivo)
```

---

## Requirements

### Requirement: Extracción Multimodal de Texto y Transcripciones
El sistema DEBE (SHALL) proveer extractores para PDF, DOCX, PPTX, XLSX, texto/código, imágenes VLM y YouTube, sanitizando XML inseguro y rechazando binarios no indexables.

#### Scenario: Procesamiento de documento PDF nativo
- **WHEN** se indexa un archivo `application/pdf`
- **THEN** `pdf_parser` extrae el texto por página eliminando encabezados y pies de página repetidos (>=45% de páginas).

#### Scenario: Procesamiento de Word (.docx), PowerPoint (.pptx) y Excel (.xlsx)
- **WHEN** se indexa un archivo `.docx`, `.pptx` o `.xlsx`
- **THEN** el parser correspondiente convierte tablas y diapositivas a formato Markdown; `pptx_parser` y `xlsx_parser` neutralizan XML malicioso con `defusedxml` en el fallback si ocurre error de análisis.

#### Scenario: Procesamiento de texto, imágenes VLM y YouTube
- **WHEN** se indexa texto/código, una imagen o un recurso `video/youtube`
- **THEN** `text_parser` decodifica en UTF-8/Latin-1, `image_parser` transcribe con VLM preservando fórmulas LaTeX `$`, y `youtube_parser` normaliza subtítulos.

#### Scenario: Rechazo seguro de binarios o formatos no indexables
- **WHEN** se solicita indexar un formato binario no admitido (como `.mp3`, `.mp4`, `.zip` o ejecutables)
- **THEN** el sistema rechaza la indexación arrojando un error descriptivo sin contaminar `tabla_vector`.

---

### Requirement: Segmentación Small-to-Big y Cómputo Idempotente de Embeddings
El sistema DEBE (SHALL) segmentar documentos con arquitectura Small-to-Big (`1500/150` parent, `350/50` child, `min=120`) e insertar embeddings de forma idempotente en `tabla_vector`.

#### Scenario: Reindexación idempotente de un archivo previamente cargado
- **WHEN** se vuelve a indexar un archivo con vectores existentes en `tabla_vector`
- **THEN** el sistema purga los vectores anteriores del `ref_archivo`, computa embeddings en lotes de 25 e inserta nuevos registros en lotes de 50.

#### Scenario: Aislamiento de vectores bajo Row Level Security
- **WHEN** los vectores son persistidos en `tabla_vector`
- **THEN** las políticas RLS restringen el acceso al `service_role` o usuarios autorizados del curso correspondiente.

---

### Requirement: Recuperación Híbrida RRF y Reensamblado Small-to-Big
El sistema DEBE (SHALL) recuperar contexto mediante transformación de consulta, búsqueda híbrida RRF (`match_documents_hybrid`) y reensamblado de `parent_content`.

#### Scenario: Búsqueda híbrida con deduplicación y cuota por página
- **WHEN** `retrieval_service.retrieve_context` ejecuta una consulta para `ref_evaluacion`
- **THEN** combina 60% similitud coseno y 40% FTS `tsv` (RRF `k=60`), deduplica por `parent_id` con máximo 2 fragmentos por página y retorna `parent_content` íntegro.

---

### Requirement: Generación Estructurada, Auto-Curación y Rúbricas Dinámicas
El sistema DEBE (SHALL) invocar al LLM con `json_object`, ejecutar hasta 1 reintento de autocorrección, ensamblar el scaffold institucional y adaptar rúbricas de 3 a 7 columnas con pesos normalizados al 100%.

#### Scenario: Reparación de JSON y rúbricas de N columnas
- **WHEN** el LLM responde con delimitadores markdown, nombres coloquiales o rúbricas de `N` columnas (`3 <= N <= 7`)
- **THEN** `_auto_fix_common_block_anomalies` limpia la estructura, asigna descriptores únicamente a las `N` claves reales de `niveles` y normaliza los pesos a 100%.

---

### Requirement: Transmisión de Progreso y Latidos de Inferencia Vía SSE
El sistema DEBE (SHALL) emitir etapas porcentuales (`15/30/50/85/95/100%`), latidos (`pulse`) y comentarios `: ping` cada 15 segundos a través de SSE con padding inicial de 2KB.

#### Scenario: Inferencia de larga duración
- **WHEN** la generación con el proveedor de IA supera los 8 segundos
- **THEN** la tarea en background emite pulsos pedagógicos rotativos y el stream SSE envía `: ping` cada 15s evitando cierres de proxy.

---

### Requirement: Persistencia del Artefacto, PDF Placeholder y Notificación
El sistema DEBE (SHALL) guardar el documento generado en `tabla_archivo` (`origen='IA'`), subir un PDF placeholder en blanco de 1 página y registrar la alerta en `tabla_notificacion`.

#### Scenario: Finalización exitosa del pipeline de generación
- **WHEN** la validación del documento concluye satisfactoriamente
- **THEN** `template_persistence_service` inserta en `tabla_archivo`, sube el PDF placeholder vía `pypdf` y crea una notificación con `url_destino = "/docente/curso/{curso_id}/evaluacion/{evaluacion_id}/plantilla?tipo={tipo}&archivoId={archivo_id}"`.

---

### Requirement: Registro y Auditoría de Trazas de Inferencia en Disco
El sistema DEBE (SHALL) registrar la bitácora cronológica de cada inferencia mediante `GenerationTracer` en archivos `.json` y `.md` bajo `/app/logs/generations/YYYY-MM-DD/` y stdout.

#### Scenario: Fallo durante la invocación al modelo de lenguaje
- **WHEN** ocurre una excepción al invocar al proveedor de IA
- **THEN** `GenerationTracer` registra la traza del fallo en disco (`/app/logs/generations/YYYY-MM-DD/`) y stdout sin depender de `tabla_registro`.

---

### Requirement: Interrupción y Cancelación Inmediata de Trabajos en Segundo Plano
El microservicio DEBE (SHALL) exponer `POST /api/v1/generate/cancel/{job_id}` para abortar tareas activas cancelando su `asyncio.Task` y evitando persistencia parcial.

#### Scenario: Cancelación de trabajo en ejecución activa
- **WHEN** se recibe `POST /api/v1/generate/cancel/{job_id}` sobre un trabajo en estado `GENERANDO`
- **THEN** el sistema cancela la `asyncio.Task`, emite el evento SSE `canceled`, actualiza el estado a `CANCELADO` y responde `HTTP 200 OK` sin persistir archivos parciales.

#### Scenario: Cancelación de trabajo inexistente o ya finalizado
- **WHEN** se solicita cancelar un `job_id` inexistente o en estado terminal (`COMPLETADO`, `ERROR`, `CANCELADO`)
- **THEN** responde `HTTP 404 Not Found` si no existe, o `HTTP 200 OK` indicando que ya finalizó.

---

### Requirement: Protección Interna de Endpoints Administrativos
El microservicio DEBE (SHALL) exigir la cabecera `X-Internal-Admin-Key` verificada por `verify_internal_admin_key` en todas las rutas `/api/v1/admin/*`.

#### Scenario: Petición administrativa sin clave interna válida
- **WHEN** una solicitud a `/api/v1/admin/*` omite o envía una cabecera `X-Internal-Admin-Key` inválida
- **THEN** FastAPI rechaza la petición con `HTTP 401` o `HTTP 403` sin exponer configuración ni ejecutar migraciones.

---

## 6. Hallazgos de Auditoría y Deuda Técnica (Audit Log)

- [ ] **DEBT-RAG-01 (Reranker Neuronal Cross-Encoder):** La recuperación actual combina búsqueda híbrida RRF (`k=60`) con reensamblado Small-to-Big y cuotas por página. Se recomienda evaluar un modelo cross-encoder ligero (como FlashRank o BGE-Reranker) para asignaturas de alta complejidad técnica.
- [ ] **DEBT-RAG-02 (Reintentos con Backoff Exponencial y Jitter):** Implementar una política formal de reintentos con retraso exponencial ante respuestas HTTP 429 de OpenRouter para amortiguar sobrecargas temporales de proveedores externos.

---

## 7. Mapeo de Código Fuente (Code Map)

- **Punto de Entrada y Configuración:**
  - [`ai-service/main.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/main.py): Aplicación FastAPI, CORS restringido vía `ALLOWED_ORIGINS` y registro de routers v1.
  - [`ai-service/core/config.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/core/config.py): Ajustes (`OPENROUTER_TIMEOUT_SECONDS=360.0`, `EMBEDDING_BATCH_SIZE=25`, `ALLOWED_ORIGINS`, `LOGS_GENERATIONS_DIR`).
  - [`ai-service/core/supabase_client.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/core/supabase_client.py): Cliente singleton de Supabase en Python.
- **Rutas de la API (v1):**
  - [`ai-service/api/v1/generate.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/api/v1/generate.py): Endpoints de generación asíncrona, cancelación, status y streaming SSE.
  - [`ai-service/api/v1/context.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/api/v1/context.py): Endpoints de indexación, purga y estado de vectores.
  - [`ai-service/api/v1/health.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/api/v1/health.py): Endpoints `/health` y `/db-health`.
  - [`ai-service/api/v1/admin.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/api/v1/admin.py): Endpoints administrativos `/admin/*` protegidos con `X-Internal-Admin-Key`.
- **Servicios de RAG, Configuración y Modelos de Lenguaje:**
  - [`ai-service/services/indexing_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/indexing_service.py): Orquestador del pipeline de indexación multimodal.
  - [`ai-service/services/chunking_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/chunking_service.py): Segmentador Small-to-Big (`1500/150`, `350/50`, `min=120`) con breadcrumbs.
  - [`ai-service/services/embedding_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/embedding_service.py): Generador de embeddings en lotes de 25.
  - [`ai-service/services/query_transformer.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/query_transformer.py): Expansión y transformación de consultas (`transform_query`).
  - [`ai-service/services/retrieval_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/retrieval_service.py): Búsqueda híbrida RRF `k=60`, cuotas por página y reensamblado Small-to-Big.
  - [`ai-service/services/prompt_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/prompt_service.py): Ensamblado de prompts pedagógicos y reglas de rúbricas/solucionarios.
  - [`ai-service/services/generation_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/generation_service.py): Clientes `AsyncOpenAI`, `json_object`, 1 reintento, auto-curación y scaffold.
  - [`ai-service/services/generation_tracker.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/generation_tracker.py): Colas en memoria, padding SSE 2KB y `: ping` cada 15s.
  - [`ai-service/services/trace_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/trace_service.py): `GenerationTracer` con salida `.json`/`.md` en `/app/logs/generations/YYYY-MM-DD/` y stdout.
  - [`ai-service/services/template_persistence_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/template_persistence_service.py): Persistencia en `tabla_archivo`, PDF placeholder `pypdf` y emisión en `tabla_notificacion`.
  - [`ai-service/services/document_resolver.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/document_resolver.py): Resolución de documentos base JSON o binarios.
  - [`ai-service/services/config_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/config_service.py): Caché TTL 60s de `tabla_configuracion_ia`.
  - [`ai-service/services/storage_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/storage_service.py): Descarga y carga de binarios en Supabase Storage.
- **Fábrica de Parsers Multimodales:**
  - [`ai-service/services/parsers/`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/parsers): `factory.py`, `pdf_parser.py`, `docx_parser.py`, `pptx_parser.py`, `xlsx_parser.py`, `image_parser.py`, `text_parser.py`, `youtube_parser.py`.
- **Esquemas Pydantic v2:**
  - [`ai-service/schemas/template_schemas.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/schemas/template_schemas.py): Modelo estricto de `DocumentoPlantillaJSON`.
- **Base de Datos y Extensiones:**
  - [`backend/dev/schema.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/schema.sql): `tabla_vector` (`UUID`, `tsv`, HNSW/GIN), `match_documents_hybrid`, `match_documents` y `cambiar_dimension_embeddings`.
- **Suites de Pruebas Pytest:**
  - [`ai-service/tests/`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/tests): Pruebas de salud, chunking, parsers, RAG, resiliencia, persistencia y [`test_admin_config.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/tests/test_admin_config.py) (16 funciones / 29 casos incluyendo `X-Internal-Admin-Key`).
