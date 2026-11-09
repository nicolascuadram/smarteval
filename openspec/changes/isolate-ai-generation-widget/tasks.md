# Tasks: Aislamiento Contextual y Restricción de Visibilidad del Widget de Generación IA

## 1. Estado y Ciclo de Vida en Stores

- [x] 1.1 Incorporar `userId?: string` en la interfaz `AiGenerationJob` de `frontend/src/core/stores/aiGenerationStore.ts`. Verificar con `pnpm --dir frontend exec tsc --noEmit`.
- [x] 1.2 Implementar la función `clearAiGenerations()` en `frontend/src/core/stores/aiGenerationStore.ts` que detenga el `timerInterval`, resetee `$activeAiGenerations` y elimine la clave de `localStorage`.
- [x] 1.3 Conectar `clearAiGenerations()` en `frontend/src/core/stores/authStore.ts` dentro de `signOutAction()` y en el manejador del evento `SIGNED_OUT`.
- [x] 1.4 Actualizar `frontend/src/services/ai/AiGenerationManager.ts` para resolver el `user.id` del docente autenticado e incluirlo como `userId` al crear trabajos en `launchEvaluation` y `launchInstrument`.

## 2. Aislamiento y Renderizado en AiGenerationWidget

- [x] 2.1 Agregar estado reactivo y suscripción a la ruta activa (`pathname`) en `frontend/src/components/ia/AiGenerationWidget.tsx` mediante los eventos `astro:page-load` y `popstate`.
- [x] 2.2 Integrar consumo de `$userProfile` y `$authStatus` en `AiGenerationWidget.tsx`, asegurando que el componente retorne `null` si la ruta no inicia con `/docente` o si el usuario no tiene rol `DOCENTE`.
- [x] 2.3 Filtrar los trabajos en `AiGenerationWidget.tsx` para presentar exclusivamente aquellos asociados al `user.id` del docente en sesión (manteniendo compatibilidad transicional si `job.userId` no está definido).

## 3. Pruebas Unitarias y Verificación Integral

- [x] 3.1 Crear pruebas unitarias en `frontend/src/test/AiGenerationWidget.test.tsx` validando que el widget se oculte en rutas no docentes (`/admin`, `/estudiante`), con roles no docentes (`ADMIN`), en sesiones desautenticadas y cuando no haya trabajos pertenecientes al docente.
- [x] 3.2 Crear pruebas unitarias en `frontend/src/test/aiGenerationStore.test.ts` validando la asignación de `userId` y la purga con `clearAiGenerations()`.
- [x] 3.3 Ejecutar la suite completa de pruebas unitarias (`pnpm --dir frontend test`).
- [x] 3.4 Ejecutar la verificación de tipos de TypeScript (`pnpm --dir frontend exec tsc --noEmit`).
- [x] 3.5 Ejecutar el detector de sistema de diseño Impeccable (`pnpm run design:detect`).
- [x] 3.6 Ejecutar la compilación de producción (`pnpm --dir frontend build`).
