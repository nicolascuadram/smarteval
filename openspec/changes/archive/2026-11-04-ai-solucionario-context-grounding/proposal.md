# Proposal: Anclaje de Solucionarios e Instrumentos a Contexto de Apoyo Docente (RAG)

## Why
Actualmente, al generar un Solucionario u otro instrumento evaluativo, el modelo de lenguaje resuelve las preguntas de la evaluación apoyándose exclusivamente en el documento base (prueba JSON o archivo parseado) y en su conocimiento paramétrico preentrenado. Esto puede ocasionar que el LLM genere respuestas válidas en general pero desalineadas de las convenciones pedagógicas, terminología, demostraciones o metodologías enseñadas por el docente en su cátedra.

Para garantizar que el solucionario refleje con fidelidad los contenidos impartidos en clases, el docente debe tener la libertad de seleccionar archivos de apoyo de la asignatura (`tipo_documento = 'APOYO'`), permitiendo que el sistema recupere fragmentos vectorizados (RAG) e instruya al modelo a fundamentar sus respuestas en dicho material. Si el docente decide no adjuntar archivos de apoyo, el sistema mantendrá la flexibilidad actual permitiendo al modelo responder de manera autónoma.

## What Changes
- **Selector de Material de Apoyo en Modal de Instrumentos**:
  - Incorporación de una sección de selección múltiple opcional en `GenerarInstrumentoModal.tsx` que filtra estrictamente archivos de tipo `APOYO` (diapositivas, apuntes, lecturas), excluyendo enlaces de video.
  - Compatibilidad total tanto para evaluaciones generadas en SmartEval como para pruebas subidas externamente en PDF o Word.
- **Orquestación e Indexación Previa Asíncrona**:
  - En `AiGenerationManager.launchInstrument`, si los archivos de apoyo seleccionados no han sido indexados previamente (`estado_indexacion !== 'SUCCESS'`), el cliente solicita su fragmentación y vectorización automática a través de `ContextService.indexFile` reflejando el avance en el widget flotante antes de contactar a FastAPI.
- **Extensión de Contratos de Datos**:
  - `GenerateInstrumentDTO` en `AiService.ts` incluye `archivos_ids?: string[]`.
  - `GenerateInstrumentRequest` en `ai-service/api/v1/generate.py` incluye `archivos_ids: list[UUID] | None`.
- **Pipeline RAG en el Microservicio de IA**:
  - En `run_instrument_pipeline`, si se envían `archivos_ids`, se invoca `retrieval_service.retrieve_context` para extraer los chunks pedagógicos más relevantes asociados a las preguntas del documento base.
  - En `prompt_service.py`, se inyectan los fragmentos bajo el encabezado `--- MATERIAL Y CONTEXTO ACADÉMICO DEL DOCENTE (RAG) ---` con una directiva explícita exigiendo fundamentar definiciones, fórmulas y procedimientos en dicho contexto.
- **Comportamiento Fallback (Zero-Shot)**:
  - Cuando no se especifican archivos de apoyo, el pipeline omite la etapa de recuperación vectorial y genera las soluciones a partir del documento base y el conocimiento general del modelo.

## Capabilities

### Modified Capabilities
- `ai-material-generation`: Se modifica para incorporar el anclaje contextual RAG opcional con archivos de apoyo (`APOYO`) en la generación de instrumentos, la orquestación de su indexación previa y la directiva vinculante en el prompt de solucionarios.

## Out of Scope
- Permitir la selección de archivos que no sean de tipo `APOYO` como contexto complementario (se restringe expresamente para evitar mezclar otras evaluaciones u otros instrumentos como contexto bibliográfico).
- Modificación en el almacenamiento o compilación de plantillas (cubierto por `template-builder`).

## Impact
- **Frontend**:
  - `frontend/src/components/ia/modals/GenerarInstrumentoModal.tsx`: Nuevo paso/sección colapsable o integrada para seleccionar archivos de apoyo con badges de estado de indexación.
  - `frontend/src/services/ai/AiService.ts`: Extensión de `GenerateInstrumentDTO` con `archivos_ids`.
  - `frontend/src/services/ai/AiGenerationManager.ts`: Soporte de indexación previa y transmisión de `archivos_ids` en `launchInstrument`.
- **Microservicio de IA (Python/FastAPI)**:
  - `ai-service/api/v1/generate.py`: Campo `archivos_ids` en `GenerateInstrumentRequest` y llamada condicional a `retrieval_service.retrieve_context`.
  - `ai-service/services/prompt_service.py`: Parámetro `support_chunks` en `build_instrument_prompt` e inyección de contexto RAG con directiva vinculante para solucionarios.
