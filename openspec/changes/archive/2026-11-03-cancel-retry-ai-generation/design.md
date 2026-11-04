# Technical Design: Cancelación y Reintento de Generación de Material con IA

## Context

El sistema cuenta con un motor asíncrono para la generación asistida de evaluaciones e instrumentos pedagógicos. Actualmente, la invocación genera un `job_id` y encola la ejecución en el microservicio FastAPI (`ai-service`), mientras que el cliente Astro/React se suscribe al canal SSE `/api/generate/events/[job_id]` y mantiene un espejo reactivo en `localStorage` a través de `aiGenerationStore.ts`.

Sin embargo, el pipeline en FastAPI se encolaba sin exponer mecanismos para interrumpir la corrutina en vuelo, y el estado del trabajo en el cliente no guardaba los parámetros de invocación para permitir reintentos una vez que el estado pasaba a `ERROR`.

Para la motivación y antecedentes de este cambio, ver `proposal.md`.

---

## Goals / Non-Goals

### Goals
- Proveer cancelación cooperativa y real en FastAPI (`ai-service`) mediante `asyncio.Task.cancel()`, interrumpiendo solicitudes de red en curso a OpenRouter/Supabase sin dejar archivos huérfanos o inconsistentes.
- Exponer el endpoint BFF `POST /api/generate/cancel` y el endpoint backend `POST /api/v1/generate/cancel/{job_id}`.
- Emitir el evento SSE `canceled` y reflejar el cese de actividad en todos los clientes conectados.
- Almacenar el payload original (`retryPayload`) en `AiGenerationJob` para permitir el reintento íntegro de la generación fallida con un solo clic.
- Integrar botones "Cancelar" y "Volver a intentar" en `AiGenerationWidget.tsx`, respetando los tokens y directrices de diseño institucional de `DESIGN.md`.

### Non-Goals
- No requiere modificaciones en la base de datos (PostgreSQL/Supabase) ni nuevas migraciones, dado que los trabajos de generación en vuelo se coordinan exclusivamente en memoria (`GenerationTracker`) y en el almacenamiento local del cliente (`localStorage`).
- No altera los prompts del sistema ni los esquemas Pydantic v2 de las plantillas generadas.

---

## Decisions

### 1. Manejo de Tareas con `asyncio.create_task` y `GenerationTracker`

- **Decisión:** Al recibir una petición en `/api/v1/generate/evaluation` o `/api/v1/generate/instrument`, se crea una tarea explícita mediante `task = asyncio.create_task(...)` y se registra en `generation_tracker.register_task(job_id, task)`.
- **Cancelación:** Cuando se invoca `POST /api/v1/generate/cancel/{job_id}`, el tracker busca la tarea activa y ejecuta `task.cancel()`.
- **Manejo de Excepción:** Los pipelines capturan explícitamente `asyncio.CancelledError`. Al capturarla:
  1. Se cancela y espera la tarea auxiliar del latido (`heartbeat_task`).
  2. Se registra el evento en la traza (`tracer.save_trace_to_disk(status="CANCELADO")`).
  3. Se notifica a los suscriptores SSE mediante `generation_tracker.cancel_job(job_id)`.
  4. Se aborta la ejecución antes de llamar a `template_persistence_service.persist_generated_template`, garantizando que no se cree un archivo vacío o defectuoso en `tabla_archivo` ni en Storage.
- **Alternativas consideradas:** Usar una bandera booleana `is_cancelled`. *Descartada* porque no interrumpe un `await client.chat.completions.create(...)` en curso, dejando colgada la conexión con el LLM hasta que termine o expire el timeout.

### 2. Estructura de `retryPayload` y Ciclo de Reintento

- **Decisión:** En `aiGenerationStore.ts`, se extiende la interfaz `AiGenerationJob`:
  ```typescript
  export type EstadoGeneracion = 'GENERANDO' | 'COMPLETADO' | 'ERROR' | 'CANCELADO';

  export interface AiGenerationJob {
      // ... campos existentes ...
      retryPayload?: LaunchEvaluationParams | LaunchInstrumentParams;
  }
  ```
- **Flujo de Reintento:**
  1. Al fallar un trabajo (`estado === 'ERROR'`), el widget despliega el botón "Volver a intentar".
  2. Al pulsar el botón, se invoca `AiGenerationManager.retryGeneration(job.id)`.
  3. El gestor extrae `job.retryPayload`, descarta el trabajo fallido actual y llama a `launchEvaluation` o `launchInstrument` pasando el payload idéntico.
  4. Esto crea un nuevo ciclo limpio con un nuevo `job_id`, pre-suscripción SSE y temporizador reiniciado.
- **Alternativas consideradas:** Reabrir el modal con los valores precargados. *Descartada* porque rompe el flujo fluido del widget global y requiere que el docente navegue a la vista donde se ubica el modal.

### 3. Tokens Visuales y Ergonomía de `AiGenerationWidget`

- **Decisión:** 
  - Durante `GENERANDO`: Se incluye un botón de texto sutil o icono accesible "Cancelar" con estilo secundario/peligro suave (`text-error hover:bg-error-bg`), evitando clics accidentales pero ofreciendo salida rápida.
  - Durante `ERROR`: Se añade un botón de acción destacada "Volver a intentar" (`bg-primary hover:bg-primary-hover text-white text-xs`) en el pie de la tarjeta, junto a la opción de descartar.
  - Se valida el cumplimiento estético con `pnpm run design:detect`.

---

## Diagramas de Arquitectura

### Máquina de Estados del Trabajo (`AiGenerationJob`)

```mermaid
stateDiagram-v2
    [*] --> GENERANDO: startAiGeneration (202 Accepted)
    GENERANDO --> GENERANDO: Evento step / pulse / polling update
    GENERANDO --> COMPLETADO: Evento completed\n[archivo_id persistido]
    GENERANDO --> ERROR: Excepción de pipeline / timeout
    GENERANDO --> CANCELADO: Docente presiona "Cancelar"\n[task.cancel() en FastAPI]
    
    ERROR --> GENERANDO: Docente presiona "Volver a intentar"\n[reutiliza retryPayload]
    
    COMPLETADO --> [*]: Docente descarta o abre editor
    ERROR --> [*]: Docente descarta notificación
    CANCELADO --> [*]: Auto-cierre o descarte manual
```

### Secuencia de Cancelación Cooperativa

```mermaid
sequenceDiagram
    autonumber
    actor Docente
    participant Widget as AiGenerationWidget
    participant Store as aiGenerationStore
    participant BFF as Astro BFF (/api/generate/cancel)
    participant AIService as FastAPI (/api/v1/generate)
    participant Tracker as generation_tracker
    participant LLM as AsyncOpenAI (OpenRouter)

    Docente->>Widget: Clic en "Cancelar Generación"
    Widget->>Store: cancelAiGeneration(jobId)
    Store->>BFF: POST /api/generate/cancel { job_id }
    BFF->>AIService: POST /api/v1/generate/cancel/{job_id}
    AIService->>Tracker: cancel_job(job_id)
    Tracker->>Tracker: task.cancel()
    Tracker-->>LLM: Interrupción HTTP (CancelledError)
    Tracker->>Tracker: emite evento SSE 'canceled'
    AIService-->>BFF: 200 OK { success: true, status: 'CANCELADO' }
    BFF-->>Store: 200 OK
    Store->>Store: Marca estado = 'CANCELADO'
    Widget-->>Docente: Feedback "Generación cancelada"
```

---

## Risks / Trade-offs

- **[Riesgo] Cancelación tardía cuando el archivo ya se estaba persistiendo:** Si el usuario pulsa cancelar exactamente en el milisegundo en que la persistencia comenzó, podría crearse el archivo.
  - *Mitigación:* Se verifica `task.cancelling()` / bandera antes de ejecutar la persistencia en `template_persistence_service`.
- **[Riesgo] Conexiones SSE huérfanas tras cancelar:**
  - *Mitigación:* Al cancelar el trabajo en `generation_tracker`, se envía un marcador `None` a todas las colas activas suscritas, forzando la terminación limpia del generador SSE.
