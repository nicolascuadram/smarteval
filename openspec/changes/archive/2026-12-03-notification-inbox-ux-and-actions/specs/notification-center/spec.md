## MODIFIED Requirements

### Requirement: Marcado de Lectura y Control de Estado
El sistema DEBE (SHALL) exigir sesión autenticada y verificar la propiedad del usuario en `mark-read.ts` y las consultas cliente antes de actualizar el estado de lectura de notificaciones individuales o masivas, garantizando la persistencia antes de redirigir al usuario y permitiendo marcar notificaciones individuales como leídas sin abandonar la bandeja (sin ofrecer reversión a estado no leído).

#### Scenario: Marcar notificación específica como leída con control de propiedad
- **WHEN** el usuario interactúa con una notificación no leída y llama a `/api/notificaciones/mark-read` con su token de sesión,
- **THEN** el endpoint valida la sesión (`401` si falta) y actualiza `leido = true` y `updated_at = NOW()` en `tabla_notificacion` filtrando por `id` y `.eq('ref_usuario', user.id)`.

#### Scenario: Persistencia garantizada antes de redirigir al hacer clic en notificación no leída
- **WHEN** un estudiante o docente hace clic en una notificación no leída dentro de su bandeja in-app,
- **THEN** el sistema actualiza el estado local, espera la confirmación acotada de `NotificationService.markAsRead(notif.id)` (con timeout máximo de respaldo) y solo entonces ejecuta la navegación hacia `destination`, evitando que la navegación aborte la actualización en base de datos.

#### Scenario: Marcado individual como leída sin navegar fuera de la bandeja
- **WHEN** un estudiante o docente presiona el botón individual "Marcar como leída" en una tarjeta no leída,
- **THEN** el evento detiene su propagación (`stopPropagation`), persiste `leido = true` mediante `NotificationService.markAsRead(notif.id)`, actualiza el contador global mediante `notifications-updated` y mantiene al usuario en la bandeja sin ofrecer botón para volver a marcarla como no leída.

#### Scenario: Marcar todas las notificaciones como leídas
- **WHEN** el usuario presiona la acción de marcar todo como leído en la vista de notificaciones,
- **THEN** se actualizan simultáneamente todas las filas con `ref_usuario = auth.uid()` y `leido = false`, reflejándose de inmediato el contador de no leídas en cero.

---

## ADDED Requirements

### Requirement: Eliminación Individual de Notificaciones en Bandeja
El sistema DEBE (SHALL) permitir a estudiantes y docentes eliminar notificaciones individuales desde sus bandejas in-app de forma segura bajo las políticas RLS de propiedad (`ref_usuario = auth.uid()`), actualizando de inmediato el listado, la paginación y el contador de no leídas.

#### Scenario: Eliminación individual desde la bandeja de estudiante o docente
- **WHEN** un usuario autenticado presiona el botón "Eliminar" en una notificación de su bandeja,
- **THEN** el sistema detiene la propagación del clic para no navegar, ejecuta `NotificationService.deleteNotification(notif.id)` sobre `tabla_notificacion`, remueve la notificación de la lista visible y dispara el evento `notifications-updated` para recalcular el badge de no leídas.

---

### Requirement: Resolución Segura de Rutas de Destino y Acciones Contextuales
El sistema DEBE (SHALL) resolver destinos válidos y etiquetas de acción contextuales (CTA) consistentes para cada tipo de notificación en ambas bandejas, evitando rutas inexistentes (404) en fallbacks tanto del frontend como de `ai-service`.

#### Scenario: Resolución de slug de evaluación en listado de notificaciones
- **WHEN** `NotificationService.getNotifications` consulta `tabla_notificacion`,
- **THEN** incluye `slug_url` dentro de la relación `evaluacion` para que el fallback de estudiante utilice `/e/{slug_url}` cuando esté disponible.

#### Scenario: Fallback seguro ante error de generación IA sin curso asociado
- **WHEN** `TemplatePersistenceService.notify_generation_error` en `ai-service` no logra resolver `course_id` para una evaluación,
- **THEN** asigna `url_destino = "/docente/cursos"` en lugar de una ruta inexistente (`/evaluacion/{eval_id}`), y si `course_id` existe dirige a `/docente/curso/{course_id}/evaluacion/{eval_id}/generar-ia`.

#### Scenario: Paridad visual de estado leído y CTA descriptivo en docente y estudiante
- **WHEN** se renderiza una tarjeta en `StudentNotificationsView` o `DocenteNotificationsView`,
- **THEN** las tarjetas leídas muestran el indicador `Leída` y ambas bandejas presentan una etiqueta CTA acorde al `tipo_evento` y destino resuelto (visible en móvil y escritorio).
