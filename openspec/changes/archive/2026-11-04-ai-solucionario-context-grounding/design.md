# Design: Anclaje de Solucionarios e Instrumentos a Contexto de Apoyo Docente (RAG)

## Context
En la generación de solucionarios, la precisión conceptual y metodológica depende fuertemente de los contenidos específicos enseñados en la cátedra (diapositivas, apuntes de clase y guías de ejercicios). Al integrar la recuperación vectorial RAG con archivos de tipo `APOYO`, el sistema fundamenta las respuestas canónicas y los criterios de asignación de puntaje en la bibliografía real del curso.

Ver motivación y antecedentes en [proposal.md](file:///c:/Users/nikoc/Desktop/Github/smarteval/openspec/changes/ai-solucionario-context-grounding/proposal.md).

## Goals / Non-Goals

**Goals:**
- Extender `GenerarInstrumentoModal.tsx` con un selector múltiple de material de apoyo restringido estrictamente a `tipo_documento === 'APOYO'`.
- Soportar archivos de apoyo tanto si la prueba base fue creada en la plataforma como si fue subida externamente (PDF/Word).
- Orquestar la pre-indexación de archivos de apoyo no vectorizados en `AiGenerationManager.launchInstrument` antes de enviar la solicitud al microservicio.
- Extender contratos de datos (`GenerateInstrumentDTO` en TS y `GenerateInstrumentRequest` en Pydantic) incorporando `archivos_ids`.
- Ejecutar `retrieval_service.retrieve_context` en `run_instrument_pipeline` cuando se especifiquen archivos de apoyo y nutrir `prompt_service.build_instrument_prompt` con fragmentos vectoriales y directiva vinculante.
- Mantener la ejecución autónoma (fallback zero-shot) sin fallos cuando el docente decida no adjuntar material de apoyo.

**Non-Goals:**
- No permite seleccionar archivos de tipo `DOCUMENTO` o `INSTRUMENTO` como contexto de apoyo (se mantiene la estricta separación de roles de archivo).
- No altera la persistencia final de plantillas ni requiere migraciones en PostgreSQL.

---

## Architecture & Data Flow

### Diagrama de Secuencia: Flujo RAG para Solucionarios e Instrumentos
```mermaid
sequenceDiagram
    autonumber
    actor Docente
    participant Modal as GenerarInstrumentoModal
    participant Manager as AiGenerationManager
    participant BFF as Astro BFF (/api/generate/instrument)
    participant FastApi as FastAPI (ai-service)
    participant Resolver as DocumentResolver
    participant RAG as RetrievalService
    participant PromptSvc as PromptService
    participant LLM as Modelo IA (OpenRouter)
    participant Editor as TemplateEditor

    Docente->>Modal: Elige prueba base y selecciona archivos de apoyo (APOYO)
    Modal->>Manager: launchInstrument(..., baseFile, selectedSupportFiles)

    opt Existen archivos de apoyo sin indexar (estado_indexacion !== 'SUCCESS')
        loop Por cada archivo pendiente
            Manager->>Manager: ContextService.indexFile() y espera estado SUCCESS
            Manager->>Docente: Emite progreso de indexación en widget
        end
    end

    Manager->>BFF: POST /api/generate/instrument {..., archivos_ids }
    BFF->>FastApi: POST /api/v1/generate/instrument
    FastApi-->>BFF: 202 Accepted { job_id }
    BFF-->>Manager: 202 Accepted (Inicia SSE y Widget)

    FastApi->>Resolver: resolve_base_document() -> resumen_preguntas

    alt Se proporcionaron archivos_ids (Docente seleccionó material de apoyo)
        FastApi->>RAG: retrieve_context(query=resumen_preguntas, archivos_ids)
        RAG-->>FastApi: Chunks académicos del docente
        FastApi->>PromptSvc: build_instrument_prompt(..., support_chunks=chunks)
        Note over PromptSvc: Inyecta chunks y directiva vinculante de cátedra
    else No se seleccionaron archivos_ids (Fallback Autónomo)
        FastApi->>PromptSvc: build_instrument_prompt(..., support_chunks=[])
        Note over PromptSvc: Genera a partir de conocimiento general y documento base
    end

    FastApi->>LLM: Inferencia estructurada con salvaguardas
    LLM-->>FastApi: Bloques JSON de Solución
    FastApi->>FastApi: Ensambla scaffold institucional y guarda archivo
    FastApi-->>BFF: Evento SSE 'completed' { archivo_id }
    BFF-->>Manager: Widget 'COMPLETADO'
    Docente->>Manager: Clic en "Abrir en Editor"
    Manager->>Editor: Abre solucionario editable
```

---

## Data Contracts & Type Schemas

### 1. TypeScript Contract (`AiService.ts`)
```typescript
export interface GenerateInstrumentDTO {
    ref_evaluacion: string;
    tipo_instrumento: TipoInstrumentoGenerativo;
    prueba_json: Record<string, unknown>;
    ref_archivo_base?: string;
    instrucciones?: string;
    modelo_override?: string;
    contexto_adicional?: Record<string, unknown>;
    job_id?: string;
    ref_gestor?: string;
    nombre_docente?: string;
    titulo_documento?: string;
    archivos_ids?: string[]; // IDs de archivos de apoyo (APOYO)
}
```

### 2. Pydantic Schema (`generate.py`)
```python
class GenerateInstrumentRequest(BaseModel):
    ref_evaluacion: UUID
    tipo_instrumento: Literal["RUBRICA", "PAUTA_COTEJO", "SOLUCIONARIO"] = Field(default="RUBRICA")
    prueba_json: dict[str, Any]
    ref_archivo_base: UUID | None = None
    instrucciones: str | None = ""
    modelo_override: str | None = None
    contexto_adicional: dict[str, Any] | None = Field(default_factory=dict)
    job_id: str | None = None
    ref_gestor: UUID | None = None
    nombre_docente: str | None = None
    titulo_documento: str | None = None
    archivos_ids: list[UUID] | None = Field(
        default=None,
        description="Lista opcional de UUIDs de archivos de apoyo docente para recuperación RAG",
    )
```

---

## Decisions & Alternatives Considered

### Decision 1: Selector en Modal de Instrumentos
- **Elección:** Añadir una sección colapsable o paso opcional: "Material de Apoyo y Contexto Docente (Opcional)", filtrando exclusivamente `f.tipo_documento === 'APOYO'`.
- **Razón:** Es intuitivo, mantiene consistencia con `GenerarDocumentoModal` y previene que el docente seleccione inadvertidamente archivos de tipo `INSTRUMENTO` u otras pruebas como contexto bibliográfico.
- **Alternativa Descartada:** Reutilizar automáticamente los mismos archivos usados en la prueba previa sin consultar al docente. Se descartó porque la prueba pudo haber sido subida en PDF externamente (sin metadatos previos) o el docente puede querer incluir un apunte nuevo específico para las soluciones.

### Decision 2: Construcción de la Consulta (Query) RAG
- **Elección:** La consulta para `retrieval_service.retrieve_context` combina las instrucciones del docente con el `resumen_preguntas` extraído de la prueba:
  `query = f"{instrucciones} {resumen_preguntas}".strip()[:500]`.
- **Razón:** Maximiza la similitud semántica con los tópicos exactos evaluados en las preguntas del certamen.

### Decision 3: Directiva Vinculante en el Prompt de Solucionario
- **Elección:** Cuando `support_chunks` está presente, inyectar:
  ```markdown
  --- MATERIAL Y CONTEXTO ACADÉMICO DEL DOCENTE (RAG) ---
  {context_text}
  --- FIN CONTEXTO ACADÉMICO ---

  DIRECTIVA VINCULANTE DE CÁTEDRA:
  Fundamenta las respuestas, fórmulas, justificaciones y métodos de resolución canónicos en el material docente adjunto. Respeta la notación, terminología y convenciones enseñadas por el profesor en este material.
  ```
- **Razón:** Fuerza al LLM a priorizar el contexto recuperado sobre su entrenamiento general, garantizando coherencia pedagógica con las clases.

---

## Risks / Trade-offs

| Riesgo | Mitigación |
| :--- | :--- |
| **Archivos de apoyo seleccionados no vectorizados** | `AiGenerationManager.launchInstrument` detecta `estado_indexacion !== 'SUCCESS'` y ejecuta la indexación antes de enviar el trabajo a FastAPI, actualizando el progreso visual en el widget. |
| **Saturación de tokens si la prueba es extensa y se suman chunks** | El límite de fragmentos recuperados para instrumentos se establece en un `top_k = 6` (~1.500 tokens), manteniendo el payload total muy por debajo del límite de contexto de los modelos OpenRouter (mínimo 32k tokens). |
| **Docente no selecciona material de apoyo** | El sistema entra de forma transparente en modo Fallback Autónomo (zero-shot), sin fallar ni requerir archivos obligatorios. |
