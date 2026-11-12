# Proposal: Aislamiento Contextual, Notificaciones Autónomas y Persistencia Multisesión del Widget de Generación IA

## Why
Actualmente se presentan tres problemas interconectados en el ciclo de vida de la generación con IA:
1. **Fuga visual y falta de aislamiento:** El widget flotante de generación con IA (`AiGenerationWidget`) permanece visible en todas las páginas de la aplicación debido a su persistencia en el layout raíz y a que no valida el rol ni la ruta activa, permitiendo que tras el cierre de sesión de un docente los trabajos previos se muestren a usuarios con rol Administrador o Estudiante.
2. **Pérdida de notificaciones ante desconexión o logout:** El registro de notificaciones (`IA_GENERACION_COMPLETA` / `IA_GENERACION_ERROR`) dependía exclusivamente de llamadas en el cliente frontend (`AiGenerationManager` invocando `/api/notificaciones/dispatch` al recibir eventos SSE). Si el docente cierra sesión, navega fuera o cierra el navegador mientras la IA procesa, la conexión SSE se rompe y el endpoint BFF responde `401 Unauthorized`, impidiendo que la notificación quede registrada en `tabla_notificacion`.
3. **Pérdida de visibilidad de trabajos completados en segundo plano:** Al cerrar sesión, la aplicación purgaba destructivamente el `localStorage`, eliminando los identificadores de trabajo (`job_id`). Si el docente vuelve a iniciar sesión, el widget no se vuelve a mostrar con sus trabajos completados ni permite acceder al editor de plantillas.

## What Changes
- **Restricción de Renderizado por Ruta:** `AiGenerationWidget` valida activamente que la ruta del navegador comience con `/docente` (`pathname.startsWith('/docente')`), ocultándose de inmediato en vistas no docentes (`/admin`, `/estudiante`, `/auth`, etc.).
- **Discriminación por Rol y Sesión:** El widget se suscribe a `$userProfile` y `$authStatus`, renderizándose exclusivamente si el usuario está autenticado y su rol es `DOCENTE`.
- **Aislamiento de Trabajos por Identidad (`userId`):** Se asocia el `user.id` del docente autenticado en `AiGenerationJob` durante `AiGenerationManager.launchEvaluation` y `AiGenerationManager.launchInstrument`. El widget filtra y despliega únicamente los trabajos pertenecientes al docente en sesión.
- **Emisión Autónoma de Notificaciones en Backend (`ai-service`):** El microservicio de IA (`template_persistence_service.py`), tras persistir el PDF en `tabla_archivo` con la Service Role Key de Supabase, inserta de forma autónoma e independiente de la sesión del cliente el registro correspondiente en `tabla_notificacion` con `tipo_evento = 'IA_GENERACION_COMPLETA'`. En caso de fallo fatal no recuperable en el pipeline, se emite `IA_GENERACION_ERROR`. Se remueve el despacho redundante en el cliente frontend para evitar duplicidad.
- **Ciclo de Vida Multisesión y Rehidratación:** En lugar de destruir el almacenamiento local en logout, se implementa `resetActiveGenerationsMemory()` para desvincular el estado en memoria de la UI. Al volver a iniciar sesión un docente (`user.rol === 'DOCENTE'`), `hydrateUserAiGenerations(userId)` restaura los trabajos de dicho usuario y sincroniza de inmediato su estado con `/api/generate/status?job_id=...`, mostrando el widget con el estado real (`COMPLETADO`, `GENERANDO` o `ERROR`).

## Capabilities

### Modified Capabilities
- `ai-material-generation`: Modifica la persistencia de trabajos para asociarlos al `userId` del docente, traslada la emisión de notificaciones de generación al backend (`ai-service`), establece el reseteo no destructivo de memoria en logout y agrega la rehidratación y sincronización de estado al iniciar sesión.

## Impact
- **Componentes Frontend Afectados:**
  - `frontend/src/components/ia/AiGenerationWidget.tsx`: Filtros reactivos por ruta (`/docente`), rol (`DOCENTE`) y propiedad (`userId`).
  - `frontend/src/core/stores/aiGenerationStore.ts`: Campo `userId` en `AiGenerationJob`, reemplazo de `clearAiGenerations()` por `resetActiveGenerationsMemory()`, e incorporación de `hydrateUserAiGenerations(userId)`.
  - `frontend/src/core/stores/authStore.ts`: Invocación de `resetActiveGenerationsMemory()` en logout y de `hydrateUserAiGenerations(user.id)` tras autenticación/carga de perfil de docente.
  - `frontend/src/services/ai/AiGenerationManager.ts`: Asignación de `userId` al crear trabajos y supresión de la emisión manual de notificaciones hacia `/api/notificaciones/dispatch`.
- **Componentes Backend Afectados (`ai-service`):**
  - `ai-service/services/template_persistence_service.py`: Inserción directa en `tabla_notificacion` tras persistir exitosamente en `tabla_archivo`.
  - `ai-service/api/v1/generate.py`: Inserción de notificación `IA_GENERACION_ERROR` ante excepciones fatales no controladas.
- **Riesgo:** Bajo. Utiliza la clave Service Role existente en `ai-service` para la persistencia en `tabla_notificacion`, sin modificar esquemas SQL ni alterar políticas RLS existentes.
