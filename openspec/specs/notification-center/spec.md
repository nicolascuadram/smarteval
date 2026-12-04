---
module: notification-center
subsystem: communication
criticality: high
status: living
tags:
  - webpush
  - realtime
  - notifications
  - pwa
---

# Centro de Notificaciones y Web Push (notification-center)

## Purpose

El módulo de Centro de Notificaciones y Web Push (`notification-center`) provee una infraestructura integral e híbrida de mensajería asíncrona y en tiempo real para SmartEval. Su objetivo principal es alertar a estudiantes, docentes y gestores sobre hitos académicos relevantes (publicación de pautas, liberación de material de apoyo, inicio de evaluaciones, asignación de cursos y finalización de tareas de IA).

El sistema desacopla la comunicación en dos capas concurrentes:
1. **Bandeja de Entrada In-App en Tiempo Real:** Persistencia en PostgreSQL (`tabla_notificacion`) protegida por RLS y transmitida en vivo al navegador mediante WebSockets a través de Supabase Realtime (`NotificationRealtimeClient`).
2. **Notificaciones Push Web (PWA):** Despacho en segundo plano conforme al estándar W3C Push API / VAPID (`NotificationDispatcherService` y `PushNotificationService`), permitiendo alertar al usuario incluso cuando la aplicación web o PWA se encuentra cerrada.

---

### Bounded Context y Responsabilidades

- **Despacho Multicanal y Deduplicación:** Identificación dinámica de destinatarios combinando listas blancas (`tabla_control_acceso`), suscripciones activas (`tabla_suscripcion`) y registros de acceso (`tabla_acceso`), sin referencias a tablas inexistentes (`BUG-05`).
- **Exclusión de Auto-Notificación en Broadcast:** Supresión del usuario emisor (`ref_emisor`) en despachos masivos a estudiantes para evitar alertas redundantes por sus propias acciones.
- **Cascada de Revelación Automática:** Motor de tareas en segundo plano (`processScheduledFiles`) que desoculta evaluaciones y archivos con disponibilidad temporal vencida (`PROGRAMADO` -> `VISIBLE`) y dispara automáticamente las notificaciones a la comunidad.
- **Gestión Criptográfica de Claves VAPID:** Aislamiento de la clave privada VAPID en variables de entorno del servidor SSR y distribución de la clave pública (`VAPID_PUBLIC_KEY` o `PUBLIC_VAPID_KEY`) mediante `/api/push/vapid-public-key`.
- **Limpieza Resiliente de Endpoints:** Detección y auto-purga inmediata de registros de suscripción push ante respuestas HTTP `404 Not Found` o `410 Gone` emitidas por los proveedores push de los navegadores (Google FCM, Apple WebPush, Mozilla Autopush).

---

### Invariantes del Sistema

- `INV-NOTIF-01 (Exclusión del Emisor en Broadcast):` En despachos broadcast hacia estudiantes, el usuario emisor es excluido (`ref_usuario != ref_emisor`). Esta regla no aplica a notificaciones dirigidas explícitamente (`targetUserId`), alertas personales de IA (`IA_GENERACION_COMPLETA`, `IA_GENERACION_ERROR`) ni asignaciones de gestor (`GESTOR_ASIGNADO`).
- `INV-NOTIF-02 (Entrega Híbrida No Bloqueante):` El fallo en la entrega de una notificación Web Push a un dispositivo específico o proveedor externo jamás debe interrumpir ni hacer rollback de la inserción in-app en `tabla_notificacion`.
- `INV-NOTIF-03 (Cascada de Revelación):` Si un archivo programado vence y su evaluación padre está en estado `OCULTO`, el motor de despacho DEBE promover primero la evaluación a `VISIBLE` (disparando `EVALUACION_INICIADA`) antes de revelar el archivo y disparar `MATERIAL_PUBLICADO` o `PAUTA_PUBLICADA`.
- `INV-NOTIF-04 (Aislamiento Criptográfico VAPID):` La clave privada VAPID (`VAPID_PRIVATE_KEY`) nunca debe transmitirse al cliente ni exponerse en endpoints públicos; únicamente la clave pública (`VAPID_PUBLIC_KEY` / `PUBLIC_VAPID_KEY`) es accesible vía `/api/push/vapid-public-key`.
- `INV-NOTIF-05 (Throttle de Chequeo Programado):` La invocación client-side de verificación de archivos programados (`triggerScheduledCheck`) debe limitar su frecuencia mediante un throttle en memoria de al menos 15 segundos para proteger la base de datos de sobrecargas de red.

---

### Contratos de Datos e Interfaces

```typescript
export type NotificationEventType =
    | 'PAUTA_PUBLICADA'
    | 'MATERIAL_PUBLICADO'
    | 'EVALUACION_INICIADA'
    | 'AVISO_DOCENTE'
    | 'IA_GENERACION_COMPLETA'
    | 'IA_GENERACION_ERROR'
    | 'GESTOR_ASIGNADO';

export interface DispatchParams {
    tipo_evento: NotificationEventType;
    payload: {
        ref_evaluacion?: string | null;
        ref_curso?: string | null;
        ref_emisor?: string | null;
        titulo?: string;
        mensaje?: string;
        url_destino?: string;
        metadata?: Record<string, any>;
        targetUserId?: string;
        gestorId?: string;
        docName?: string;
        urlEditor?: string;
        errorReason?: string;
        titulo_material?: string;
        tipo_documento?: string;
        file_id?: string;
    };
}

export interface DispatchResult {
    success: boolean;
    count: number;
    pushSent: number;
    error?: string;
}

export interface Notificacion {
    id: string;
    ref_usuario: string;
    ref_evaluacion?: string | null;
    ref_curso?: string | null;
    ref_emisor?: string | null;
    tipo_evento: NotificationEventType;
    titulo: string;
    mensaje: string;
    url_destino: string;
    metadata?: Record<string, any>;
    leido: boolean;
    created_at: string;
    updated_at: string;
    evaluacion?: {
        id: string;
        titulo: string;
        ref_curso: string;
        curso?: { id: string; nombre: string; codigo: string };
    };
}
```

---

## Requirements

### Requirement: Resolución Dinámica y Deduplicación de Destinatarios
El subsistema de despacho de notificaciones DEBE (SHALL) consolidar la lista de destinatarios únicos combinando suscripciones activas a evaluaciones, registros de acceso de estudiantes y listas blancas del curso, garantizando que cada usuario reciba una sola notificación y omitiendo estrictamente al emisor.

#### Scenario: Notificación de publicación de material a estudiantes inscritos
- **WHEN** un docente publica un material o pauta en una evaluación asociada a un curso con estudiantes suscritos (`tabla_suscripcion`) y estudiantes en lista blanca (`tabla_control_acceso`),
- **THEN** el despachador resuelve el conjunto único de identificadores de usuario, excluye el ID del docente emisor e inserta un único registro en `tabla_notificacion` para cada estudiante destinatario.

#### Scenario: Omisión de emisor en despacho masivo
- **WHEN** el docente `ref_emisor` está registrado en la lista de gestores o suscritos del curso,
- **THEN** el despachador elimina su ID de los destinatarios antes de realizar la inserción masiva y el envío push.

---

### Requirement: Entrega In-App y Sincronización en Tiempo Real
El sistema DEBE (SHALL) permitir que los clientes conectados reciban alertas inmediatas mediante WebSockets de Supabase Realtime, mantengan sincronizada su bandeja de entrada ante inserciones, actualizaciones y eliminaciones, y consulten las notificaciones de forma paginada para evitar scrolls infinitos.

#### Scenario: Recepción reactiva de notificación in-app
- **WHEN** se inserta un nuevo registro en `tabla_notificacion` para un usuario con sesión abierta,
- **THEN** el cliente `NotificationRealtimeClient` recibe el evento de réplica vía canal `user-notifs:{userId}`, ejecuta los callbacks locales y propaga los eventos DOM `notification-received` y `notifications-updated` para actualizar el contador de badge.

#### Scenario: Paginación de bandeja de notificaciones en docente y estudiante
- **WHEN** el usuario consulta su bandeja de notificaciones en `/docente/notificaciones` o `/estudiante/notificaciones` con más de 8 elementos
- **THEN** el sistema segmenta el listado a 8 notificaciones por página utilizando `ListPagination` con resumen cuantitativo y navegación sin desplazamiento vertical.

### Requirement: Despacho Web Push PWA con Criptografía VAPID
El subsistema de despacho DEBE (SHALL) transmitir cargas útiles Web Push firmadas criptográficamente con VAPID a todos los navegadores que tengan suscripciones registradas en `tabla_push_subscription` para los destinatarios resueltos.

#### Scenario: Envío exitoso de Web Push a dispositivos registrados
- **WHEN** se dispara un evento de notificación para un usuario que posee suscripciones activas con claves `p256dh` y `auth`,
- **THEN** el servicio invoca la librería WebPush utilizando los detalles VAPID configurados en el servidor, emite el payload con TTL de 24 horas y retorna el número de envíos confirmados.

---

### Requirement: Auto-Purga Resiliente de Suscripciones Web Push Caducadas
El despachador DEBE (SHALL) identificar respuestas HTTP 404 o 410 devueltas por los servicios de push de los fabricantes y eliminar de forma inmediata los endpoints inválidos de la base de datos sin abortar el proceso general.

#### Scenario: Purga de endpoints obsoletos tras cambio de dispositivo o revocación
- **WHEN** el intento de envío Web Push a un endpoint retorna código de estado HTTP 410 (Gone) o 404 (Not Found),
- **THEN** el servicio registra el endpoint como inválido y ejecuta una eliminación en lote sobre `tabla_push_subscription`, sin interrumpir el envío hacia los restantes dispositivos.

---

### Requirement: Registro y Ciclo de Vida de Suscripciones Web Push
El sistema DEBE (SHALL) proporcionar interfaces en el frontend (`NotificationPermissionPrompt` solo para `ESTUDIANTE`, incluyendo guía para iOS Safari) y endpoints autenticados para registrar Service Workers, solicitar permisos y gestionar suscripciones Web Push.

#### Scenario: Suscripción de dispositivo en cliente
- **WHEN** un estudiante acepta el diálogo de permisos en `NotificationPermissionPrompt.tsx` (web o PWA instalada),
- **THEN** `PushNotificationService` obtiene la clave pública VAPID (`VAPID_PUBLIC_KEY` / `PUBLIC_VAPID_KEY`) desde `/api/push/vapid-public-key`, registra la suscripción con `userVisibleOnly: true` en el `PushManager`, y la envía autenticada mediante Bearer token a `/api/push/subscribe`.

#### Scenario: Desuscripción voluntaria y autenticada de notificaciones push
- **WHEN** el usuario desactiva las notificaciones en sus ajustes personales,
- **THEN** `PushNotificationService.unsubscribeUser` invoca primero `POST /api/push/unsubscribe` con token `Authorization: Bearer` (donde el servidor exige sesión `401` y filtra `.eq('ref_usuario', user.id)`) y luego ejecuta `subscription.unsubscribe()` en el Service Worker.

---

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

### Requirement: Autorización de Despacho Manual de Notificaciones
El endpoint `/api/notificaciones/dispatch` DEBE (SHALL) restringir el despacho de notificaciones a usuarios autenticados con rol `DOCENTE`, `ADMIN` o ayudante asignado en `tabla_gestor_curso` para el curso o evaluación destino (`SEC-03`).

#### Scenario: Rechazo de despacho por estudiante sin rol de gestor
- **WHEN** un estudiante común (no perteneciente a `tabla_gestor_curso` del curso/evaluación destino) invoca `POST /api/notificaciones/dispatch`,
- **THEN** el endpoint rechaza la solicitud con HTTP `403 Forbidden` sin ejecutar inserciones ni envíos push.

---

### Requirement: Cascada Automática de Revelación de Archivos y Evaluaciones Programadas
El servicio DEBE (SHALL) inspeccionar periódicamente los archivos programados vencidos, promover automáticamente a visible su evaluación contenedora si se encontraba oculta, actualizar la visibilidad del archivo y emitir las notificaciones correspondientes a los estudiantes.

#### Scenario: Ejecución de verificación programada con desocultamiento en cascada
- **WHEN** el endpoint `/api/notificaciones/cron-scheduled` procesa archivos en estado `PROGRAMADO` cuya `fecha_disponibilidad` es menor o igual a la fecha actual,
- **THEN** si la evaluación padre tiene estado `OCULTO`, la actualiza a `VISIBLE` y emite `EVALUACION_INICIADA`; luego actualiza el archivo a `VISIBLE` y emite `PAUTA_PUBLICADA` (para instrumentos) o `MATERIAL_PUBLICADO` (para otros materiales).

---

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

## Audit & Code Mapping

| Componente / Archivo | Rol en el Módulo |
| :--- | :--- |
| `frontend/src/services/notifications/NotificationDispatcherService.ts` | Despacho masivo en el servidor (SSR), resolución de destinatarios (`tabla_suscripcion`, `tabla_acceso`, `tabla_control_acceso`), VAPID Web Push y revelación programada. |
| `frontend/src/services/notifications/NotificationService.ts` | Fachada cliente para consulta de notificaciones, conteo de no leídas, marcado de lectura y throttle de verificación. |
| `frontend/src/services/notifications/PushNotificationService.ts` | Gestión en el navegador: permisos, Service Worker (`sw.js`), suscripción con `PushManager` y desuscripción autenticada. |
| `frontend/src/services/notifications/NotificationRealtimeClient.ts` | Suscriptor reactivo a canales WebSocket de Supabase Realtime (`postgres_changes` sobre `tabla_notificacion`). |
| `frontend/src/pages/api/notificaciones/dispatch.ts` | Endpoint REST autenticado (`DOCENTE`, `ADMIN` o gestor en `tabla_gestor_curso`, `403` si estudiante común) para delegar despachos (`SEC-03`). |
| `frontend/src/pages/api/notificaciones/cron-scheduled.ts` | Endpoint de ejecución de tareas programadas para desocultar archivos y evaluaciones vencidas. |
| `frontend/src/pages/api/notificaciones/mark-read.ts` | Endpoint autenticado de marcado de lectura filtrando estrictamente por `ref_usuario = user.id` (`SEC-03`). |
| `frontend/src/pages/api/push/subscribe.ts` | Endpoint para registrar o actualizar tokens Web Push (`tabla_push_subscription`). |
| `frontend/src/pages/api/push/unsubscribe.ts` | Endpoint autenticado para revocar suscripciones Web Push filtrando por `ref_usuario = user.id` (`SEC-03`). |
| `frontend/src/pages/api/push/vapid-public-key.ts` | Endpoint público que expone `VAPID_PUBLIC_KEY` / `PUBLIC_VAPID_KEY` a los navegadores clientes. |
| `frontend/src/pages/api/push/diagnostico.ts` | Endpoint de diagnóstico VAPID y prueba push con `url_destino` resuelta según rol (`/docente/notificaciones` o `/estudiante/notificaciones`, `BUG-05`). |
| `frontend/public/sw.js` | Service Worker nativo para recepción de eventos `push`, despliegue de notificaciones y `notificationclick`. |
| `frontend/public/manifest.webmanifest` | Manifiesto Web App (PWA instalable: nombre, iconos, `display: standalone`). |
| `frontend/src/layouts/Layout.astro` | Registro del manifiesto PWA y metadatos Apple/WebPush globales. |
| `frontend/src/pages/docente/notificaciones.astro` | Página SSR de bandeja de notificaciones para docentes. |
| `frontend/src/pages/estudiante/notificaciones/index.astro` | Página SSR de bandeja de notificaciones para estudiantes. |
| `frontend/src/components/notificaciones/DocenteNotificationsView.tsx` | Interfaz de bandeja de notificaciones y filtros para el cuerpo docente. |
| `frontend/src/components/notificaciones/StudentNotificationsView.tsx` | Interfaz de notificaciones de evaluaciones y descargas para estudiantes. |
| `frontend/src/components/notificaciones/NotificationPermissionPrompt.tsx` | Componente de UI interactivo para solicitar permisos Web Push a `ESTUDIANTE` (incluye guía iOS Safari). |
| `backend/dev/schema.sql` (L290-391, L478-487) | Definición DDL de `tabla_notificacion`, `tabla_suscripcion`, `tabla_push_subscription` y publicación `supabase_realtime`. |
| `backend/dev/rls_policies.sql` (L634-763) | Reglas RLS para lectura/escritura de notificaciones y suscripciones push. |
| `frontend/src/test/NotificationDispatcherService.test.ts` | Suite de pruebas unitarias con Vitest para validación de despacho, purga 410/404 y revelación en cascada. |
| `frontend/src/test/pushApi.test.ts` | Suite de 22 pruebas unitarias para endpoints `/api/push/*`, autenticación y validación VAPID. |
| `frontend/src/test/pwa.test.ts` | Suite de 7 pruebas unitarias para manifiesto PWA y Service Worker (`sw.js`). |
