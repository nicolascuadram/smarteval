# Proposal: Aislamiento Contextual y Restricción de Visibilidad del Widget de Generación IA

## Why
Actualmente, el widget flotante de generación con IA (`AiGenerationWidget`) permanece visible en todas las páginas de la aplicación debido a su persistencia en el layout raíz y a que no valida el rol ni la ruta activa, permitiendo que tras el cierre de sesión de un docente los trabajos previos se muestren a usuarios con rol Administrador o Estudiante. Esta modificación aísla el widget para que opere única y exclusivamente en rutas docentes, bajo sesiones autenticadas de docentes y filtrando estrictamente los trabajos pertenecientes al docente en curso.

## What Changes
- **Restricción de Renderizado por Ruta:** `AiGenerationWidget` validará activamente que la ruta del navegador corresponda al prefijo docente (`pathname.startsWith('/docente')`), ocultándose de inmediato en vistas no docentes (`/admin`, `/estudiante`, `/auth`, etc.).
- **Discriminación por Rol y Sesión:** El widget se suscribirá a `$userProfile` y `$authStatus`, renderizándose exclusivamente si el usuario está autenticado y su rol es `DOCENTE`.
- **Aislamiento de Trabajos por Identidad (`userId`):** Se incorporará la propiedad `userId` en `AiGenerationJob` y se asociará el identificador del usuario autenticado en `AiGenerationManager.launchEvaluation` y `AiGenerationManager.launchInstrument`. El widget filtrará los trabajos para mostrar solo aquellos que correspondan al usuario activo.
- **Purga y Detención en Cierre de Sesión (Logout):** Se creará la función `clearAiGenerations()` en `aiGenerationStore.ts` para cancelar los temporizadores en segundo plano y vaciar el estado en memoria y persistencia local, invocándose en `authStore.ts` durante `signOutAction()` y en el evento `SIGNED_OUT`.

## Capabilities

### Modified Capabilities
- `ai-material-generation`: Modifica la persistencia de trabajos para asociarlos al `userId` del docente y agrega los requisitos de restricción de visibilidad del widget por ruta, rol y purga en logout.

## Impact
- **Componentes Afectados:**
  - `frontend/src/components/ia/AiGenerationWidget.tsx`: Incorporación de filtros de ruta, rol y propietario.
  - `frontend/src/core/stores/aiGenerationStore.ts`: Campo `userId` en `AiGenerationJob`, función `clearAiGenerations()` y detención de temporizadores.
  - `frontend/src/core/stores/authStore.ts`: Invocación de `clearAiGenerations()` en `signOutAction` y listener `SIGNED_OUT`.
  - `frontend/src/services/ai/AiGenerationManager.ts`: Asignación de `userId` al crear trabajos de evaluación e instrumentos.
- **Riesgo:** Bajo. No altera esquemas de base de datos ni contratos del microservicio de IA.
