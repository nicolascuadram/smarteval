# Diseño Técnico: Mejoras de UX, Acciones y Redirección en Bandejas de Notificaciones

## Arquitectura y Flujo de Interacción

```mermaid
sequenceDiagram
    actor U as Usuario (Estudiante / Docente)
    participant V as NotificationsView
    participant H as notificationHelpers
    participant S as NotificationService
    participant DB as Supabase (tabla_notificacion)

    alt Clic en tarjeta (no leída)
        U->>V: Clic en tarjeta
        V->>V: Optimistic update (leido = true) + dispatch 'notifications-updated'
        V->>S: await Promise.race([markAsRead(id), timeout(1500)])
        S->>DB: UPDATE leido=true WHERE id=id (RLS)
        V->>H: resolveNotificationDestination(notif, role)
        V->>U: window.location.href = destination
    else Clic en botón "Marcar como leída"
        U->>V: Clic en botón (e.stopPropagation)
        V->>S: await markAsRead(id)
        S->>DB: UPDATE leido=true WHERE id=id (RLS)
        V->>V: Actualiza estado local + dispatch 'notifications-updated'
    else Clic en botón "Eliminar"
        U->>V: Clic en botón (e.stopPropagation)
        V->>S: await deleteNotification(id)
        S->>DB: DELETE FROM tabla_notificacion WHERE id=id (RLS)
        V->>V: Remueve de estado local + dispatch 'notifications-updated'
    end
```

## Decisiones de Diseño

### 1. Servicio Cliente (`frontend/src/services/notifications/NotificationService.ts`)
- **`getNotifications(userId)`**: agregar `slug_url` al join de `evaluacion:tabla_evaluacion!fk_notificacion_evaluacion(...)`:
  ```ts
  evaluacion:tabla_evaluacion!fk_notificacion_evaluacion(
      id,
      titulo,
      slug_url,
      ref_curso,
      curso:tabla_curso!fk_evaluacion_curso(id, nombre, codigo)
  )
  ```
- **`deleteNotification(notificationId: string): Promise<void>`**:
  - Ejecuta `supabase.from('tabla_notificacion').delete().eq('id', notificationId)`.
  - Se apoya en la política RLS existente `"Eliminacion de notificaciones propias"` (`backend/dev/rls_policies.sql:671-680`), que restringe `DELETE` a `ref_usuario = auth.uid()`.
  - Lanza error explícito si Supabase retorna error para permitir rollback/aviso en la UI.

### 2. Helpers Compartidos (`frontend/src/components/notificaciones/notificationHelpers.ts`)
Centraliza la lógica pura y testeable de redirección y etiquetado para ambas bandejas:

- **`resolveNotificationDestination(notif: Notificacion, role: 'ESTUDIANTE' | 'DOCENTE'): string`**
  1. Si `notif.url_destino` existe, no está vacío tras `.trim()` y es distinto de `'/'`, retorna `notif.url_destino`.
  2. Si `role === 'ESTUDIANTE'`:
     - Si `notif.evaluacion?.slug_url`, retorna `/e/${notif.evaluacion.slug_url}`.
     - Si `notif.ref_evaluacion`, retorna `/e/${notif.ref_evaluacion}`.
     - En otro caso, retorna `'/estudiante'`.
  3. Si `role === 'DOCENTE'`:
     - Si `notif.ref_curso && notif.ref_evaluacion`, retorna `/docente/curso/${notif.ref_curso}/evaluacion/${notif.ref_evaluacion}`.
     - Si `notif.ref_curso`, retorna `/docente/curso/${notif.ref_curso}/evaluaciones`.
     - En otro caso, retorna `'/docente/cursos'`.

- **`resolveNotificationCtaLabel(notif: Notificacion, role: 'ESTUDIANTE' | 'DOCENTE'): string`**
  - `GESTOR_ASIGNADO`: `'Ir al panel del curso'`
  - `IA_GENERACION_COMPLETA`: `'Abrir en editor'`
  - `IA_GENERACION_ERROR`: `'Reintentar generación IA'` si el destino resuelto termina en `/generar-ia`; si no, `'Ver evaluación'`
  - `PAUTA_PUBLICADA`: `'Ver pauta'`
  - `MATERIAL_PUBLICADO`: `'Ver material'`
  - `EVALUACION_INICIADA`: `'Ver evaluación'`
  - `AVISO_DOCENTE`: `'Ver aviso'` si el destino resuelto apunta a `/estudiante/notificaciones` o `/docente/notificaciones`; `'Ver evaluación'` si tiene `ref_evaluacion`; `'Ver detalle'` en otro caso.
  - Fallback por defecto: `role === 'DOCENTE' ? 'Ir al curso' : 'Ver detalle'`.

### 3. Bandejas UI (`StudentNotificationsView.tsx` y `DocenteNotificationsView.tsx`)
- **Prevención de race condition en navegación:**
  - `handleNotificationClick` será `async`.
  - Si `!notif.leido`: aplica actualización optimista local, emite `notifications-updated` y espera `await Promise.race([NotificationService.markAsRead(notif.id).catch(...), new Promise(r => setTimeout(r, 1500))])` antes de ejecutar `window.location.href = destination`.
- **Acciones individuales por tarjeta:**
  - **Botón "Marcar como leída"**: visible únicamente cuando `!notif.leido`. Usa `type="button"`, `CheckIcon`, `e.stopPropagation()`, `aria-label="Marcar como leída"`, `title="Marcar como leída"`. Actualiza en BD y estado local sin navegar.
  - **Botón "Eliminar"**: visible en todas las tarjetas (leídas y no leídas). Usa `type="button"`, `TrashIcon` de `@components/icons/react/Icons`, `e.stopPropagation()`, `aria-label="Eliminar notificación"`, `title="Eliminar notificación"`. Remueve la tarjeta del estado local tras confirmar en BD y emite `notifications-updated`.
  - **Protección contra doble clic (`busyIds`)**: un `Set<string>` en estado local deshabilita temporalmente los botones de la tarjeta mientras una operación de lectura o eliminación está en curso.
  - **No existe botón para volver a marcar como no leída.**
- **Accesibilidad de teclado:**
  - En el `onKeyDown` de la tarjeta (`role="button"`), validar `if (e.target !== e.currentTarget) return;` para evitar que pulsar `Enter` o `Space` sobre los botones internos dispare `handleNotificationClick`.
- **Paridad visual (`DESIGN.md`):**
  - Ambas bandejas muestran badge `Leída` (`CircleCheckIcon`) cuando `notif.leido === true`.
  - Ambas bandejas muestran la etiqueta CTA devuelta por `resolveNotificationCtaLabel` junto a `ArrowRightIcon`, visible tanto en móvil como en escritorio.
  - Los botones de acción mantienen contraste y tokens semánticos del sistema (`border-border`, `text-neutral`, `hover:text-primary`, `hover:text-error`, `bg-surface`), sin gradientes ni anti-patrones.

### 4. Corrección de Fallback en `ai-service`
- Archivo: `ai-service/services/template_persistence_service.py`, método `notify_generation_error` (línea 243).
- Cambio:
  ```python
  "url_destino": (
      f"/docente/curso/{course_id}/evaluacion/{eval_id}/generar-ia"
      if course_id
      else "/docente/cursos"
  ),
  ```
- De este modo, si `course_id` no pudo resolverse, el docente es dirigido a `/docente/cursos` en lugar de la ruta inexistente `/evaluacion/{eval_id}` (404), y cuando sí existe `course_id`, va directo a la vista de generación IA para reintentar.
