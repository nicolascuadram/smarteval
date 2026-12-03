# Propuesta: Mejoras de UX, Acciones y Redirección en Bandejas de Notificaciones

## Resumen y Motivación

A partir de la revisión técnica de las bandejas de notificaciones in-app de estudiante (`StudentNotificationsView.tsx`) y docente (`DocenteNotificationsView.tsx`), junto con sus servicios y generadores de eventos asociados, se identificaron cuatro brechas operativas y de experiencia de usuario:

1. **Condición de carrera (*race condition*) al marcar como leída antes de navegar:** En ambas bandejas, `handleNotificationClick` invoca `NotificationService.markAsRead(notif.id)` sin `await` inmediatamente antes de asignar `window.location.href = destination`. La navegación completa aborta en ocasiones el `PATCH` hacia Supabase, haciendo que la notificación vuelva a figurar como no leída al regresar a la bandeja.
2. **Ausencia de acciones individuales sin salir de la bandeja:** Actualmente no existe un botón para marcar una notificación individual como leída sin navegar fuera de la vista, ni un botón para eliminar notificaciones ya revisadas o irrelevantes. La política RLS `"Eliminacion de notificaciones propias"` ya está activa en `backend/dev/rls_policies.sql` (líneas 671-680), por lo que no se requieren migraciones de base de datos.
3. **Asimetría visual y etiquetas CTA poco descriptivas:** La bandeja docente carece de badge `Leída` y de etiqueta CTA descriptiva (solo muestra un icono de flecha oculto en móvil); la bandeja de estudiante muestra `"Ver evaluación"` fijo para casi todos los tipos de evento (incluso avisos sin evaluación).
4. **Fallbacks de ruta rotos o incompletos:**
   - `ai-service/services/template_persistence_service.py` (línea 243) construye `/evaluacion/{eval_id}` cuando `course_id` no está disponible en `IA_GENERACION_ERROR`, ruta inexistente que deriva en error 404.
   - `NotificationService.getNotifications()` no selecciona `slug_url` dentro del join `evaluacion:tabla_evaluacion!fk_notificacion_evaluacion(...)`, dejando el fallback por slug siempre indefinido.
   - `DocenteNotificationsView.tsx` hace fallback directo a `/docente/cursos` sin intentar resolver `ref_curso` / `ref_evaluacion`.

## Alcance

### Incluido
- Garantizar la persistencia acotada de `markAsRead` antes de ejecutar la redirección al hacer clic en una notificación no leída.
- Incorporar botón individual **"Marcar como leída"** en tarjetas no leídas (con `stopPropagation()` para no navegar).
- Incorporar botón individual **"Eliminar"** en cada notificación (protegido por RLS existente `ref_usuario = auth.uid()`).
- Extraer lógica compartida de resolución de destinos y etiquetas CTA (`notificationHelpers.ts`) y homologar el badge `Leída` y visibilidad de CTAs entre ambas bandejas conforme a `DESIGN.md`.
- Seleccionar `slug_url` en `NotificationService.getNotifications()` y agregar `NotificationService.deleteNotification()`.
- Corregir el fallback de `IA_GENERACION_ERROR` en `ai-service/services/template_persistence_service.py` para eliminar la ruta 404 `/evaluacion/{eval_id}`.
- Añadir cobertura unitaria en frontend (Vitest) y `ai-service` (Pytest).

### Excluido explícitamente
- **No** se incluirá un botón para "Volver a marcar como no leída" (decisión explícita del producto).
- **No** se requieren cambios de esquema SQL ni nuevas políticas RLS.

## Capacidades Afectadas
- `notification-center` ([spec.md](file:///c:/Users/nikoc/Desktop/Github/smarteval/openspec/specs/notification-center/spec.md))
