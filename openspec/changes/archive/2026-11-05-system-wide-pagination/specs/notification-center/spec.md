# Spec Delta: notification-center

## MODIFIED Requirements

### Requirement: Entrega In-App y Sincronización en Tiempo Real
El sistema DEBE (SHALL) permitir que los clientes conectados reciban alertas inmediatas mediante WebSockets de Supabase Realtime, mantengan sincronizada su bandeja de entrada ante inserciones, actualizaciones y eliminaciones, y consulten las notificaciones de forma paginada para evitar scrolls infinitos.

#### Scenario: Recepción reactiva de notificación in-app
- **WHEN** se inserta un nuevo registro en `tabla_notificacion` para un usuario con sesión abierta,
- **THEN** el cliente `NotificationRealtimeClient` recibe el evento de réplica vía canal `user-notifs:{userId}`, ejecuta los callbacks locales y propaga los eventos DOM `notification-received` y `notifications-updated` para actualizar el contador de badge.

#### Scenario: Paginación de bandeja de notificaciones en docente y estudiante
- **WHEN** el usuario consulta su bandeja de notificaciones en `/docente/notificaciones` o `/estudiante/notificaciones` con más de 8 elementos
- **THEN** el sistema segmenta el listado a 8 notificaciones por página utilizando `ListPagination` con resumen cuantitativo y navegación sin desplazamiento vertical.
