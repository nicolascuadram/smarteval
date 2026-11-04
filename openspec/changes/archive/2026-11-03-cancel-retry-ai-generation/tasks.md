# Tasks: Cancelación y Reintento de Generación de Material con IA

## 1. Backend FastAPI (`ai-service`): Cancelación de Procesos y Control de Tareas

- [x] 1.1 Modificar `GenerationTracker` en `ai-service/services/generation_tracker.py` para registrar instancias `asyncio.Task` (`register_task`), implementar método `cancel_job(job_id)` que ejecute `task.cancel()`, actualice el estado a `CANCELADO`, emita el evento SSE `canceled` y envíe marcador de fin a las colas suscritas.
- [x] 1.2 Actualizar los endpoints `POST /evaluation` y `POST /instrument` en `ai-service/api/v1/generate.py` para crear las corrutinas mediante `asyncio.create_task(...)` y registrarlas en el tracker.
- [x] 1.3 Implementar el endpoint `POST /api/v1/generate/cancel/{job_id}` en `ai-service/api/v1/generate.py` y agregar captura explícita de `asyncio.CancelledError` en `run_evaluation_pipeline` y `run_instrument_pipeline`, asegurando que no se persistan archivos incompletos en base de datos.
- [x] 1.4 Agregar pruebas unitarias con Pytest en `ai-service/tests/test_generation_resilience.py` validando la cancelación y aborto cooperativo de un trabajo activo.

## 2. Capa BFF (Astro): Proxy de Cancelación

- [x] 2.1 Crear el endpoint proxy `frontend/src/pages/api/generate/cancel.ts` para reenviar peticiones de cancelación hacia `ai-service/api/v1/generate/cancel/{job_id}` con validación de parámetros y manejo de errores de conexión.

## 3. Estado Reactivo y Servicios de Frontend

- [x] 3.1 Actualizar `frontend/src/core/stores/aiGenerationStore.ts` incorporando el estado `'CANCELADO'` a `EstadoGeneracion`, añadiendo `retryPayload?: LaunchEvaluationParams | LaunchInstrumentParams` a `AiGenerationJob` y creando la acción reactiva `cancelAiGenerationLocal`.
- [x] 3.2 Extender `frontend/src/services/ai/AiService.ts` agregando `cancelGeneration(jobId: string)` y soporte para el evento SSE `canceled` en `subscribeToJobEvents`.
- [x] 3.3 Modificar `frontend/src/services/ai/AiGenerationManager.ts` para almacenar `retryPayload` al llamar a `startAiGeneration`, implementar `cancelGeneration(jobId: string)` que consuma el BFF y `retryGeneration(jobId: string)` que relance el proceso con los parámetros guardados.

## 4. Componente de Interfaz (`AiGenerationWidget.tsx`)

- [x] 4.1 Incorporar en `AiGenerationWidget.tsx` el botón "Cancelar" visible durante `job.estado === 'GENERANDO'` con estilo accesible y seguro contra clics accidentales.
- [x] 4.2 Incorporar en `AiGenerationWidget.tsx` el botón "Volver a intentar" visible exclusivamente durante `job.estado === 'ERROR'`.
- [x] 4.3 Añadir retroalimentación interactiva mediante toasts (`feedback.info`, `feedback.success`, `feedback.error`) y transiciones de estado limpias.

## 5. Verificación Técnica y Calidad

- [x] 5.1 Ejecutar `pnpm --dir frontend exec tsc --noEmit` validando que no existan errores de compilación ni discrepancias de tipos.
- [x] 5.2 Ejecutar las pruebas unitarias del frontend con `pnpm --dir frontend test`.
- [x] 5.3 Ejecutar el detector de anti-patrones de diseño `pnpm run design:detect` asegurando total conformidad con `DESIGN.md`.
