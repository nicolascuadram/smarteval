# Tareas de Implementación: `notification-inbox-ux-and-actions`

## Fase 1: Servicio y Helpers Compartidos (Frontend)
- [x] **1.1** Actualizar `NotificationService.getNotifications()` en `frontend/src/services/notifications/NotificationService.ts` para incluir `slug_url` en el join de `evaluacion:tabla_evaluacion!fk_notificacion_evaluacion(...)`.
- [x] **1.2** Implementar `NotificationService.deleteNotification(notificationId: string)` en `frontend/src/services/notifications/NotificationService.ts` con manejo de errores explícito.
- [x] **1.3** Verificar la interfaz `Notificacion` en `frontend/src/core/types/database.types.ts` (reutiliza `Evaluacion` con `slug_url`) y actualizar la spec al archivar.
- [x] **1.4** Crear `frontend/src/components/notificaciones/notificationHelpers.ts` con `resolveNotificationDestination`, `resolveNotificationCtaLabel` y `markNotificationReadBeforeNavigate` para los 7 tipos de `NotificationEventType` en roles `ESTUDIANTE` y `DOCENTE`.

## Fase 2: Bandejas UI Estudiante y Docente
- [x] **2.1** Actualizar `frontend/src/components/notificaciones/StudentNotificationsView.tsx`:
  - Hacer `handleNotificationClick` asíncrono con espera acotada (`Promise.race` con timeout de 1500 ms) sobre `NotificationService.markAsRead(notif.id)` antes de `window.location.href = destination`.
  - Agregar botón individual `"Marcar como leída"` (`CheckIcon`, solo en no leídas, `e.stopPropagation()`). Sin botón de "Marcar como no leída".
  - Agregar botón individual `"Eliminar"` (`TrashIcon`, `e.stopPropagation()`, estado `busyIds`).
  - Proteger `onKeyDown` con `if (e.target !== e.currentTarget) return;`.
  - Usar `resolveNotificationDestination` y `resolveNotificationCtaLabel`.
- [x] **2.2** Actualizar `frontend/src/components/notificaciones/DocenteNotificationsView.tsx`:
  - Aplicar exactamente la misma espera acotada en `handleNotificationClick` y fallbacks de destino mediante `resolveNotificationDestination`.
  - Agregar botón individual `"Marcar como leída"` (solo en no leídas) y botón individual `"Eliminar"` con `busyIds` y `e.stopPropagation()`.
  - Proteger `onKeyDown` con `if (e.target !== e.currentTarget) return;`.
  - Mostrar badge `Leída` en tarjetas leídas y etiqueta CTA de `resolveNotificationCtaLabel` + `ArrowRightIcon` visible en móvil y escritorio.

## Fase 3: Fallback en `ai-service`
- [x] **3.1** Actualizar `notify_generation_error` en `ai-service/services/template_persistence_service.py` para usar `f"/docente/curso/{course_id}/evaluacion/{eval_id}/generar-ia"` cuando existe `course_id` y `"/docente/cursos"` cuando no existe `course_id` (eliminando `/evaluacion/{eval_id}`).

## Fase 4: Pruebas y Verificación Técnica
- [x] **4.1** Crear pruebas unitarias en `frontend/src/test/notificationHelpers.test.ts` (resolución de destinos, fallbacks, etiquetas CTA, `markNotificationReadBeforeNavigate`, `deleteNotification` y `getNotifications` con `slug_url`).
- [x] **4.2** Actualizar/agregar test en `ai-service/tests/test_template_persistence_notifications.py` verificando el fallback `"/docente/cursos"` cuando `course_id` es `None` y `/generar-ia` cuando sí existe `course_id`.
- [x] **4.3** Ejecutar validaciones completas:
  - `pnpm exec vitest run` (27 archivos, 292 tests)
  - `pytest tests/test_template_persistence_notifications.py` en `ai-service` (4 tests)
  - `pnpm exec tsc --noEmit` (0 errores)
  - `pnpm build` (build completo)
  - `pnpm run design:detect` (0 hallazgos)
