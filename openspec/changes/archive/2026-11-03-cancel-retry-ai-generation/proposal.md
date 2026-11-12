# Proposal: Cancelación y Reintento de Generación de Material con IA

## Why

Actualmente, cuando un docente inicia la generación de una evaluación o instrumento con IA, el proceso se ejecuta en segundo plano sin mecanismos para detenerlo si el usuario detecta un error en su configuración o prompt, lo que consume tiempo y cuota de tokens innecesariamente en el proveedor de LLM. Asimismo, si ocurre un fallo transitorio de red o de inferencia, la interfaz marca el trabajo como fallido sin ofrecer una vía directa de recuperación, forzando al usuario a volver a abrir el modal, seleccionar los archivos de contexto nuevamente y redactar el prompt desde cero.

Esta propuesta introduce dos controles esenciales en el ciclo de vida de generación en el widget flotante (`AiGenerationWidget`):
1. **Cancelar Generación:** Permite al usuario interrumpir de forma inmediata un trabajo activo, comunicando la cancelación al microservicio FastAPI (`ai-service`) para abortar la corrutina en ejecución y liberar recursos.
2. **Volver a Intentar:** Permite relanzar de forma automática una generación que haya resultado en error, reutilizando exactamente la misma configuración, prompt, archivos de contexto y metadatos previamente seleccionados.

---

## What Changes

- **Microservicio IA (FastAPI / `ai-service`):**
  - Nuevo endpoint `POST /api/v1/generate/cancel/{job_id}` para cancelar el trabajo en segundo plano.
  - Registro y gestión de referencias a `asyncio.Task` dentro de `generation_tracker.py` para permitir la interrupción inmediata de corrutinas activas mediante `task.cancel()`.
  - Manejo explícito de `asyncio.CancelledError` en los pipelines de evaluación e instrumento para evitar persistir archivos incompletos o registrar falsos errores no controlados.
  - Emisión de evento SSE `canceled` hacia los clientes suscritos y transición del estado interno del trabajo a `CANCELADO`.

- **Capa BFF / Astro:**
  - Nueva ruta proxy `POST /api/generate/cancel` que reenvía la solicitud de cancelación hacia `ai-service` con validación de identificador de trabajo.

- **Frontend y Estado Reactivo (`aiGenerationStore.ts` y `AiGenerationManager.ts`):**
  - Inclusión del estado `'CANCELADO'` en el tipo `EstadoGeneracion`.
  - Almacenamiento serializable de los parámetros originales de lanzamiento (`retryPayload`) dentro de cada objeto `AiGenerationJob`.
  - Nueva función `cancelAiGeneration(jobId)` que consume el endpoint de cancelación y actualiza el estado local del trabajo.
  - Nueva función `retryAiGeneration(jobId)` que recupera los parámetros almacenados del trabajo fallido y re-invoca `launchEvaluation` o `launchInstrument` de forma transparente.

- **Componente de Interfaz (`AiGenerationWidget.tsx`):**
  - Incorporación de botón accesible "Cancelar" durante el estado `GENERANDO`.
  - Incorporación de botón accesible "Volver a intentar" durante el estado `ERROR`.
  - Transición visual de estado cuando una generación es cancelada o relanzada.

---

## Capabilities

### New Capabilities
<!-- Ninguna nueva capacidad de primer nivel requerida -->

### Modified Capabilities
- `ai-material-generation`: Incorpora la capacidad de cancelar generaciones en vuelo y de reintentar generaciones fallidas preservando contexto pedagógico y directrices en `AiGenerationWidget` y su capa gestora.
- `ai-rag-service`: Incorpora el endpoint `POST /api/v1/generate/cancel/{job_id}`, el control y aborto de corrutinas concurrentes `asyncio.Task`, y el manejo de estados de cancelación y liberación de memoria.

---

## Impact

- **APIs afectadas:**
  - `ai-service`: `POST /api/v1/generate/cancel/{job_id}` (nuevo).
  - Astro BFF: `POST /api/generate/cancel` (nuevo).
- **Código y Almacenamiento:**
  - `frontend/src/core/stores/aiGenerationStore.ts`: ampliación de `AiGenerationJob` con `retryPayload` y estado `CANCELADO`.
  - `frontend/src/services/ai/AiGenerationManager.ts`: funciones de orquestación `cancelAiGeneration` y `retryAiGeneration`.
  - `frontend/src/components/ia/AiGenerationWidget.tsx`: nuevos botones de acción interactiva siguiendo Impeccable tokens.
- **Riesgo:** Bajo. Los cambios son aditivos y compatibles hacia atrás con las ejecuciones existentes.
