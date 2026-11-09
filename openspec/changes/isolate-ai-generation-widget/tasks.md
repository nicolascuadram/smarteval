# Tasks: Aislamiento Contextual, Notificaciones Autónomas y Persistencia Multisesión del Widget de Generación IA

## 1. Aislamiento Contextual y Restricción de Visibilidad en Frontend

- [x] 1.1 Incorporar `userId?: string` en la interfaz `AiGenerationJob` de `frontend/src/core/stores/aiGenerationStore.ts`. Verificar con `pnpm --dir frontend exec tsc --noEmit`.
- [x] 1.2 Actualizar `frontend/src/services/ai/AiGenerationManager.ts` para resolver el `user.id` del docente autenticado e incluirlo como `userId` al crear trabajos en `launchEvaluation` y `launchInstrument`.
- [x] 1.3 Agregar estado reactivo y suscripción a la ruta activa (`pathname`) en `frontend/src/components/ia/AiGenerationWidget.tsx` mediante los eventos `astro:page-load` y `popstate`.
- [x] 1.4 Integrar consumo de `$userProfile` y `$authStatus` en `AiGenerationWidget.tsx`, asegurando que el componente retorne `null` si la ruta no inicia con `/docente` o si el usuario no tiene rol `DOCENTE`.
- [x] 1.5 Filtrar los trabajos en `AiGenerationWidget.tsx` para presentar exclusivamente aquellos asociados al `user.id` del docente en sesión (manteniendo compatibilidad transicional si `job.userId` no está definido).

## 2. Persistencia Multisesión y Rehidratación en Inicio de Sesión

- [x] 2.1 Reemplazar `clearAiGenerations()` por `resetActiveGenerationsMemory()` en `frontend/src/core/stores/aiGenerationStore.ts`, deteniendo los temporizadores y limpiando `$activeAiGenerations` en memoria sin remover la clave de `localStorage`.
- [x] 2.2 Implementar la función `hydrateUserAiGenerations(userId: string)` en `frontend/src/core/stores/aiGenerationStore.ts`, recuperando los trabajos filtrados por `userId`, purgando registros con más de 24 horas y disparando `pollActiveJobsStatus()` si hay trabajos en estado `GENERANDO`.
- [x] 2.3 Actualizar `frontend/src/core/stores/authStore.ts` para invocar `resetActiveGenerationsMemory()` en `signOutAction()` y en el evento `SIGNED_OUT`, e invocar `hydrateUserAiGenerations(user.id)` cuando se inicialice o cargue un perfil docente (`rol === 'DOCENTE'`).
- [x] 2.4 Actualizar pruebas unitarias en `frontend/src/test/aiGenerationStore.test.ts` verificando que el cierre de sesión no borre `localStorage` y que `hydrateUserAiGenerations` restaure y filtre correctamente los trabajos por usuario. Ejecutar con `pnpm --dir frontend test`.

## 3. Emisión Autónoma de Notificaciones en Backend (`ai-service`)

- [x] 3.1 Actualizar `ai-service/services/template_persistence_service.py` para consultar `ref_curso` desde `tabla_evaluacion` e insertar un registro en `tabla_notificacion` con `tipo_evento = 'IA_GENERACION_COMPLETA'`, `ref_usuario = ref_gestor`, `ref_evaluacion`, `ref_curso`, el enlace al editor de plantillas y metadatos del archivo tras persistir exitosamente en `tabla_archivo`.
- [x] 3.2 Actualizar el manejo de errores en `ai-service/api/v1/generate.py` para registrar una notificación en `tabla_notificacion` con `tipo_evento = 'IA_GENERACION_ERROR'` ante excepciones no controladas en pipelines con `ref_gestor` y `eval_id`.
- [x] 3.3 Remover o silenciar la invocación de `dispatchAiNotification` para eventos completados/error en `frontend/src/services/ai/AiGenerationManager.ts`, evitando duplicar notificaciones en base de datos mientras se conservan las alertas visuales locales (toasts).
- [x] 3.4 Crear pruebas unitarias en `ai-service/tests/test_template_persistence_notifications.py` usando mocks de Supabase para validar la inserción correcta de las notificaciones de éxito y error. Ejecutar con pytest.

## 4. Verificación Integral y Calidad de Código

- [x] 4.1 Ejecutar la suite completa de pruebas unitarias de frontend (`pnpm --dir frontend test`) y verificar que todos los tests pasen sin fallos.
- [x] 4.2 Ejecutar las pruebas del backend de IA con pytest (`.\venv\Scripts\pytest.exe ai-service/tests/test_template_persistence_notifications.py`).
- [x] 4.3 Ejecutar el validador estático de TypeScript (`pnpm --dir frontend exec tsc --noEmit`).
- [x] 4.4 Ejecutar el detector de sistema de diseño Impeccable (`pnpm run design:detect`) para certificar cero transgresiones de diseño.
- [x] 4.5 Ejecutar la compilación de producción del frontend (`pnpm --dir frontend build`).
