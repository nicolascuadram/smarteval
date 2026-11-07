---
module: ai-rag-service
subsystem: ai-backend
version: 1.0.0
status: stable
owner_agent_role: feature-developer
criticality: high
dependencies:
  - backend/dev/schema.sql#tabla_vector
  - backend/dev/schema.sql#tabla_registro
  - backend/dev/schema.sql#tabla_configuracion_ia
  - openspec/specs/ai-material-generation/spec.md
  - openspec/specs/template-builder/spec.md
---

# Capacidad: Motor RAG e Ingesta Multiformato (ai-rag-service)

## Purpose
Microservicio backend en Python (FastAPI 3.11+, Pydantic v2, LangChain, pgvector) encargado del ciclo de vida RAG profundo: ingesta y extracción multimodal de documentos (PDF, DOCX, imágenes OCR/VLM, YouTube), chunking semántico, generación de embeddings vectoriales, búsqueda híbrida con diversificación Maximal Marginal Relevance (MMR), orquestación de prompts para LLMs, auto-curación de anomalías estructurales y persistencia del instrumento pedagógico generado.

---

## 1. Bounded Context y Límites de Responsabilidad

### Responsabilidades Primarias
- Ejecutar el pipeline de extracción multiformato mediante la fábrica de parsers ([`ParserFactory`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/parsers/factory.py)):
  - **PDF:** Extracción de texto y tablas estructuradas vía `pdf_parser.py`.
  - **DOCX:** Extracción de párrafos y metadatos con `docx_parser.py`.
  - **Texto / Markdown:** Lectura directa y sanitización con `text_parser.py`.
  - **Imágenes:** Extracción visual y transcripción mediante modelos de visión (VLM/OCR) en `image_parser.py`.
  - **YouTube:** Descarga y normalización de subtítulos sincronizados con `youtube_parser.py`.
- Descargar binarios de forma autenticada desde el bucket `material-evaluaciones` de Supabase Storage mediante [`storage_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/storage_service.py).
- Segmentar el texto extraído en fragmentos semánticos coherentes con solapamiento (*overlap*) y preservación de metadatos de archivo en [`chunking_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/chunking_service.py).
- Computar vectores de incrustación de alta dimensionalidad (por defecto 1536 dimensiones) utilizando [`embedding_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/embedding_service.py).
- Persistir vectores de forma idempotente en `tabla_vector` en lotes eficientes (batches de 50 registros) tras purgar vectores previos del archivo.
- Ejecutar la búsqueda de contexto vectorial invocando la función RPC `match_documents` en PostgreSQL, aplicando expansión semántica de la consulta con [`query_transformer.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/query_transformer.py) y diversificación con el algoritmo **Maximal Marginal Relevance (MMR, $\lambda=0.65$)** para evitar fragmentos redundantes.
- Ensamblar prompts pedagógicos enriquecidos ([`prompt_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/prompt_service.py)) e invocar modelos de lenguaje a través de clientes asíncronos con pool de conexiones (`AsyncOpenAI`).
- Aplicar auto-curación y corrección de anomalías en el JSON emitido por el LLM ([`generation_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/generation_service.py)), validando la salida contra el esquema Pydantic v2 [`DocumentoPlantillaJSON`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/schemas/template_schemas.py).
- Transmitir el avance paso a paso mediante canales SSE (`step`, `pulse`, `completed`, `error`) coordinados por [`generation_tracker.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/generation_tracker.py).
- Guardar el documento generado en `tabla_archivo` y compilar el binario en Supabase Storage mediante [`template_persistence_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/template_persistence_service.py).
- Registrar la traza cronológica completa de la inferencia en `tabla_registro` a través de [`trace_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/trace_service.py).

### Fuera de Alcance (Non-Goals)
- No gestiona los componentes de interfaz ni la captura de eventos en el navegador (responsabilidad de `ai-material-generation`).
- No administra la configuración administrativa manual de proveedores ni llaves encriptadas (responsabilidad de `system-admin`).
- No gestiona la sesión de usuario de Supabase Auth en cookies ni la visualización en Astro SSR (responsabilidad de `auth-access`).

---

## 2. Contratos de Datos e Interfaces

### Endpoints REST y Streaming (FastAPI - Puerto 8001)
- **`POST /api/v1/generate/evaluation`:** Encola la generación de un documento de evaluación (202 Accepted).
- **`POST /api/v1/generate/instrument`:** Encola la generación de una rúbrica o pauta sobre una prueba (202 Accepted).
- **`GET /api/v1/generate/events/{job_id}`:** Emite el stream SSE de eventos en tiempo real.
- **`GET /api/v1/generate/status?job_id=...`:** Consulta de sondeo REST del estado en memoria del trabajo.
- **`POST /api/v1/context/index`:** Encola la indexación y vectorización de un archivo adjunto.
- **`DELETE /api/v1/context/{archivo_id}`:** Purga vectores y restablece el archivo a `NOT_INDEXED`.
- **`GET /api/v1/context/{archivo_id}`:** Retorna el estado de indexación y el conteo de vectores.
- **`GET /api/v1/health`:** Comprobación de salud y latencia de conexión con Supabase.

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
    tipo_instrumento: Literal["RUBRICA", "PAUTA_COTEJO"] = "RUBRICA"
    prueba_json: dict[str, Any]
    ref_archivo_base: UUID | None = None
    instrucciones: str | None = ""
    modelo_override: str | None = None
    contexto_adicional: dict[str, Any] | None = Field(default_factory=dict)
    job_id: str | None = None
    ref_gestor: UUID | None = None
    nombre_docente: str | None = None
    titulo_documento: str | None = None
```

### Contratos en PostgreSQL (`schema.sql`)
- **`public.tabla_vector`:**
  - `id BIGSERIAL PRIMARY KEY`.
  - `ref_archivo UUID NOT NULL REFERENCES public.tabla_archivo(id) ON DELETE CASCADE`.
  - `content TEXT NOT NULL`.
  - `embedding VECTOR(1536)`.
  - `metadata JSONB NOT NULL DEFAULT '{}'::jsonb`.
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- **Función RPC `public.match_documents`:**
  - Calcula la distancia de similitud coseno (`1 - (embedding <=> query_embedding)`), filtrando por evaluación y archivo.

---

## 3. Invariantes Críticas del Sistema

> [!IMPORTANT]
> Reglas técnicas y matemáticas inviolables del motor RAG:

- **INV-RAG-01 (Idempotencia en Indexación Vectorial):** Antes de insertar los nuevos vectores de un archivo en `tabla_vector`, el servicio debe ejecutar un borrado explícito de los vectores existentes para ese `ref_archivo` (`DELETE FROM tabla_vector WHERE ref_archivo = ...`), previniendo duplicación de fragmentos ante reindexaciones.
- **INV-RAG-02 (Aislamiento de Cursos y Evaluaciones en Búsqueda):** La función `match_documents` y el `retrieval_service` deben aplicar filtros estrictos por `ref_evaluacion` y opcionalmente por `archivos_ids`. Ninguna consulta RAG puede recuperar fragmentos pertenecientes a otras evaluaciones o cursos.
- **INV-RAG-03 (Diversificación Semántica con Algoritmo MMR):** Para evitar que el contexto inyectado al LLM concentre párrafos casi idénticos de un mismo documento, la selección de chunks debe aplicar la fórmula de Maximal Marginal Relevance con factor de equilibrio $\lambda = 0.65$:
  $$\text{MMR} = \arg\max_{c \in R \setminus S} \left[ \lambda \cdot \text{Sim}(q, c) - (1 - \lambda) \max_{s \in S} \text{Sim}(c, s) \right]$$
- **INV-RAG-04 (Auto-Curación de Anomalías Estructurales de JSON):** El pipeline de generación debe incluir una fase de reparación y normalización (`_auto_fix_common_block_anomalies`) que elimine etiquetas markdown (````json ... ````), normalice nombres de bloques (`"PREGUNTA"` a `"ITEM_PREGUNTA"`), asigne identificadores UUID ausentes y asegure la envoltura bajo `contenido` antes de validar contra Pydantic v2.
- **INV-RAG-05 (Latidos de Progreso Pedagógico durante Inferencia):** Para llamadas al modelo que tomen más de 8 segundos, el servicio debe emitir pulsos periódicos de actividad (`pulse`) incrementando el porcentaje de progreso (56% a 74%) y rotando mensajes explicativos pedagógicos, garantizando que los proxies intermedios no corten la conexión por inactividad.
- **INV-RAG-06 (Trazabilidad Integral de Inferencia en Base de Datos):** Todo intento de generación, ya sea exitoso o fallido, debe registrar su bitácora cronológica mediante `GenerationTracer` en `tabla_registro`, documentando el modelo utilizado, latencia, recuento de tokens y chunks citados.

---

## 4. Diagramas de Flujo y Procesamiento

### Pipeline de Ingesta Multimodal y Vectorización
```mermaid
flowchart TD
    Start["Gatillado de Indexación (index_file)"] --> SetProcessing["UPDATE tabla_archivo estado = 'PROCESSING'"]
    SetProcessing --> Download["storage_service.download_file(storage_path)"]
    Download --> SelectParser["ParserFactory.get_parser(mime_type, filename)"]
    SelectParser --> Parse["parser.parse(file_bytes) -> extracted_text"]
    
    Parse --> CheckText{"¿extracted_text >= 10 caracteres?"}
    CheckText -- "No" --> MarkFailed["UPDATE estado = 'FAILED'\n(Texto no legible o escaneo sin OCR)"]
    CheckText -- "Sí" --> Chunking["chunking_service.split_text (chunks con overlap)"]
    
    Chunking --> Embeddings["embedding_service.generate_embeddings (lotes OpenRouter)"]
    Embeddings --> PurgeOld["DELETE FROM tabla_vector WHERE ref_archivo = ..."]
    PurgeOld --> BatchInsert["INSERT en tabla_vector (lotes de 50 registros)"]
    BatchInsert --> MarkSuccess["UPDATE tabla_archivo estado = 'SUCCESS'"]
```

### Pipeline de Generación RAG y Síntesis de Instrumentos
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
    participant DB as Supabase DB (tabla_vector / tabla_archivo)

    BFF->>API: POST /api/v1/generate/evaluation (Request DTO)
    API->>Tracker: Registra job_id en estado 'INICIADO'
    API-->>BFF: Retorna 202 Accepted { job_id }
    
    API->>Tracker: emit_step(Paso 1: 15% - Recuperación RAG)
    API->>RAG: retrieve_context(query, ref_evaluacion, top_k)
    RAG->>DB: RPC match_documents (Similitud Coseno)
    DB-->>RAG: Candidatos vectoriales
    RAG->>RAG: Reranking con Maximal Marginal Relevance (MMR lambda=0.65)
    RAG-->>API: Chunks seleccionados

    API->>Tracker: emit_step(Paso 2: 30% - Ensamblado de Prompt)
    API->>Prompt: build_evaluation_prompt(chunks, metadata, instrucciones)
    
    API->>Tracker: emit_step(Paso 3: 50% - Inferencia LLM)
    par Latidos en Paralelo
        loop Cada 8 segundos
            API->>Tracker: emit_pulse(56% .. 74% - Mensajes pedagógicos)
        end
    and Invocación al Modelo
        API->>LLM: chat.completions.create(system, user, json_schema)
        LLM-->>API: Respuesta de texto JSON
    end

    API->>Tracker: emit_step(Paso 4: 80% - Validación y Auto-Curación)
    API->>API: _auto_fix_common_block_anomalies + Validación Pydantic v2

    API->>Tracker: emit_step(Paso 5: 100% - Persistencia de Instrumento)
    API->>Persist: save_generated_document(DocumentoPlantillaJSON)
    Persist->>DB: INSERT tabla_archivo con origen 'IA'
    Persist-->>API: archivo_id generado

    API->>Tracker: emit_completed(job_id, archivo_id, url_editor)
```

---

## Requirements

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

### Requirement: Recuperación Vectorial Aislada y Diversificada con MMR
El sistema DEBE (SHALL) recuperar fragmentos semánticos aplicando la función de similitud en PostgreSQL y diversificando los resultados mediante el algoritmo Maximal Marginal Relevance.

#### Scenario: Consulta de contexto con fragmentos repetitivos
- **WHEN** la búsqueda vectorial en `match_documents` retorna múltiples fragmentos procedentes del mismo apartado
- **THEN** el algoritmo MMR penaliza la redundancia mutua y selecciona un conjunto diverso de fragmentos relevantes para alimentar el prompt.

---

### Requirement: Generación Estructurada y Auto-Curación de Anomalías JSON
El sistema DEBE (SHALL) reparar desviaciones sintácticas menores del modelo de lenguaje y validar estrictamente que la salida cumpla el contrato de bloques de `DocumentoPlantillaJSON`.

#### Scenario: Modelo incluye delimitadores markdown o nombres de bloques coloquiales
- **WHEN** el LLM responde con ````json ... ```` o utiliza etiquetas como `"PREGUNTA"` en lugar de `"ITEM_PREGUNTA"`
- **THEN** el método `_auto_fix_common_block_anomalies` normaliza la estructura y la valida exitosamente con Pydantic v2.

---

### Requirement: Transmisión de Progreso y Latidos de Inferencia Vía SSE
El sistema DEBE (SHALL) emitir eventos periódicos de latido pedagógico y etapas porcentuales a través del canal SSE para trabajos en curso.

#### Scenario: Inferencia de larga duración (+15 segundos)
- **WHEN** la generación con el proveedor de IA se prolonga más de 8 segundos
- **THEN** la tarea en background emite pulsos de latido (`pulse`) rotando mensajes explicativos pedagógicos para mantener viva la conexión del cliente.

---

### Requirement: Persistencia Automática del Artefacto Generado en Supabase
El sistema DEBE (SHALL) guardar directamente en la base de datos de Supabase el documento generado por la IA, registrándolo en `tabla_archivo` con origen `'IA'`.

#### Scenario: Finalización exitosa del pipeline de generación
- **WHEN** la validación del documento concluye satisfactoriamente
- **THEN** el servicio almacena la estructura en `tabla_archivo.datos_plantilla`, emite el evento `completed` con el `archivo_id` y habilita su apertura en el editor de plantillas.

---

### Requirement: Registro y Auditoría Integral de Trazas de Inferencia
El sistema DEBE (SHALL) registrar la bitácora completa de cada fase de inferencia en `tabla_registro` para auditoría técnica y supervisión docente.

#### Scenario: Fallo durante la invocación al modelo de lenguaje
- **WHEN** ocurre un error o excepción de cuota al invocar al proveedor de IA
- **THEN** `GenerationTracer` captura la traza completa del fallo, actualiza el estado a `ERROR` y registra la evidencia en `tabla_registro`.

---

### Requirement: Interrupción y Cancelación Inmediata de Trabajos en Segundo Plano
El microservicio DEBE (SHALL) exponer un endpoint `POST /api/v1/generate/cancel/{job_id}` capaz de abortar la ejecución de cualquier tarea de generación activa asociada al identificador provisto, cancelando la corrutina concurrente (`asyncio.Task`), interrumpiendo peticiones HTTP a proveedores de inferencia y liberando los recursos en memoria.

#### Scenario: Cancelación de trabajo en ejecución activa
- **WHEN** se recibe una petición `POST /api/v1/generate/cancel/{job_id}` para un trabajo cuyo estado actual es `GENERANDO`
- **THEN** el sistema cancela la `asyncio.Task` en ejecución, emite el evento SSE `canceled` hacia las colas de suscriptores, actualiza el estado interno a `CANCELADO` y responde con `HTTP 200 OK`.

#### Scenario: Cancelación de trabajo inexistente o ya finalizado
- **WHEN** se recibe una petición de cancelación para un `job_id` que no existe o cuyo estado ya es `COMPLETADO`, `ERROR` o `CANCELADO`
- **THEN** el sistema responde con `HTTP 404 Not Found` si el trabajo no existe, o con `HTTP 200 OK` indicando que el trabajo ya no se encontraba en ejecución.

#### Scenario: Aislamiento de almacenamiento ante cancelación
- **WHEN** una tarea de generación es cancelada durante cualquiera de sus etapas intermedias (RAG, inferencia o ensamblado)
- **THEN** el sistema captura `asyncio.CancelledError`, registra el estado de cancelación en la traza y asegura que no se persista ningún registro parcial en `tabla_archivo` ni en el bucket de almacenamiento.

## 6. Hallazgos de Auditoría y Deuda Técnica (Audit Log)

- [ ] **DEBT-RAG-01 (Reranker Neuronal Cross-Encoder):** La diversificación actual se basa en similitud coseno combinada con MMR. Se recomienda evaluar la adición de un modelo de re-clasificación cross-encoder local ligero (como FlashRank o BGE-Reranker) para optimizar la relevancia de preguntas en asignaturas de alta complejidad técnica.
- [ ] **DEBT-RAG-02 (Reintentos con Backoff Exponencial y Jitter):** Implementar una política formal de reintentos con retraso exponencial ante respuestas HTTP 429 de OpenRouter para amortiguar sobrecargas temporales de proveedores externos.
- [ ] **DEBT-RAG-03 (Alerta por Cambio de Dimensión de Embeddings):** Si el administrador altera el modelo de incrustación en `tabla_configuracion_ia` (ej. de OpenAI 1536 a modelo local de 384 dimensiones), la base de datos requiere ejecutar `cambiar_dimension_embeddings` y reindexar todos los documentos; debe incorporarse una advertencia explícita en el panel sobre la pérdida temporal de vectores.

---

## 7. Mapeo de Código Fuente (Code Map)

- **Punto de Entrada y Configuración:**
  - [`ai-service/main.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/main.py): Aplicación FastAPI, configuración CORS y enrutador principal.
  - [`ai-service/core/config.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/core/config.py): Ajustes del microservicio y variables de entorno.
  - [`ai-service/core/supabase_client.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/core/supabase_client.py): Cliente singleton de Supabase en Python.
- **Rutas de la API (v1):**
  - [`ai-service/api/v1/generate.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/api/v1/generate.py): Endpoints de generación asíncrona y streaming SSE.
  - [`ai-service/api/v1/context.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/api/v1/context.py): Endpoints de indexación y consulta de vectores.
  - [`ai-service/api/v1/health.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/api/v1/health.py): Comprobación de salud y latencia.
- **Servicios de RAG y Modelos de Lenguaje:**
  - [`ai-service/services/indexing_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/indexing_service.py): Orquestador del pipeline de indexación multimodal.
  - [`ai-service/services/chunking_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/chunking_service.py): Segmentador de texto con metadatos contextuales.
  - [`ai-service/services/embedding_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/embedding_service.py): Generador de vectores de incrustación.
  - [`ai-service/services/retrieval_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/retrieval_service.py): Búsqueda semántica, filtro RPC y diversificación MMR.
  - [`ai-service/services/generation_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/generation_service.py): Clientes AsyncOpenAI, llamadas al modelo y auto-curación de JSON.
  - [`ai-service/services/generation_tracker.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/generation_tracker.py): Gestor de colas en memoria y distribución de eventos SSE.
  - [`ai-service/services/trace_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/trace_service.py): Trazabilidad cronológica persistida en `tabla_registro`.
  - [`ai-service/services/template_persistence_service.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/template_persistence_service.py): Persistencia directa en base de datos.
- **Fábrica de Parsers Multimodales:**
  - [`ai-service/services/parsers/`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/services/parsers) (`pdf_parser.py`, `docx_parser.py`, `image_parser.py`, `text_parser.py`, `youtube_parser.py`).
- **Esquemas Pydantic v2:**
  - [`ai-service/schemas/template_schemas.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/schemas/template_schemas.py): Modelo estricto de `DocumentoPlantillaJSON`.
- **Base de Datos y Extensiones:**
  - [`backend/dev/schema.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/schema.sql): `tabla_vector` con pgvector, funciones `match_documents` y `cambiar_dimension_embeddings`.
- **Suites de Pruebas Pytest:**
  - [`ai-service/tests/`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/tests): Pruebas de salud, chunking, parsers, RAG, resiliencia y persistencia.
