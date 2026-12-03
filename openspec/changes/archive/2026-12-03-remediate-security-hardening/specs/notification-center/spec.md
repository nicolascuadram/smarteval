# Delta Spec: notification-center

## ADDED Requirements

### Requirement: Propiedad obligatoria en marcado de lectura y desuscripción Web Push
Los endpoints `/api/notificaciones/mark-read` y `/api/push/unsubscribe` DEBEN (SHALL) exigir sesión autenticada (`401`) y filtrar toda actualización o eliminación por `ref_usuario = user.id`.

#### Scenario: Rechazo anónimo y aislamiento por propietario en mark-read.ts y unsubscribe.ts
- **WHEN** un cliente sin sesión válida invoca `POST /api/notificaciones/mark-read` (incluso enviando `body.id`) o `POST /api/push/unsubscribe`
- **THEN** el servidor retorna `401 Unauthorized`; cuando hay sesión válida, solo modifica registros cuyo `ref_usuario` coincide con `user.id`.

### Requirement: Autorización docente, administrativa o de gestor en /api/notificaciones/dispatch
El endpoint `frontend/src/pages/api/notificaciones/dispatch.ts` DEBE (SHALL) restringir el despacho de notificaciones a usuarios con rol `DOCENTE`, `ADMIN` o gestores asignados en `tabla_gestor_curso` para el curso o evaluación destino.

#### Scenario: Bloqueo de estudiante no gestor en dispatch.ts
- **WHEN** un usuario con `rol === 'ESTUDIANTE'` que no figura en `tabla_gestor_curso` para el curso/evaluación destino invoca `POST /api/notificaciones/dispatch`
- **THEN** el endpoint retorna HTTP `403 Forbidden` sin ejecutar `NotificationDispatcherService.dispatch`.
