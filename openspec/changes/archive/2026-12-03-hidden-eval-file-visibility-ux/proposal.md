# Propuesta de Cambio: UX No Destructiva de Visibilidad en Evaluaciones Ocultas y Edición Segura de Metadatos

## Why

Actualmente, cuando un docente oculta una evaluación (`tabla_evaluacion.estado = 'OCULTO'`), los archivos contenidos en `tabla_archivo` conservan su `estado_visibilidad` previo (`VISIBLE` o `PROGRAMADO`) para no destruir la configuración del docente al republicar la evaluación. Sin embargo, esto genera dos problemas críticos:

1. **Desconexión visual en la UI:** `FileRowItem.tsx` sigue mostrando el badge verde estándar `"Visible"` aunque la evaluación esté oculta y los estudiantes no puedan acceder al material, sin advertir al docente ni ofrecer un acceso directo para publicar la evaluación desde la tabla.
2. **Bloqueo de edición de metadatos en BD/RLS:** La política RLS `UPDATE` vigente en `tabla_archivo` (`backend/dev/rls_policies.sql`) exige en su cláusula `WITH CHECK` que `estado_visibilidad != 'VISIBLE'` o que la evaluación padre esté `VISIBLE`. Debido a que las políticas RLS no distinguen entre valores `OLD` y `NEW`, cualquier intento de editar metadatos (`nombre`, `tipo_documento`, `qr_inyectado`, `es_destacado`) sobre un archivo que ya estaba en `VISIBLE` mientras su evaluación está `OCULTO` es rechazado por PostgreSQL, y además `FileService.updateFile` mezcla metadatos y visibilidad en una misma operación.

## What Changes

- **UI no destructiva en tabla de archivos (`FileRowItem.tsx`, `FilesTable.tsx`):**
  - Al ocultar una evaluación, se conservan intactos los estados `VISIBLE` y `PROGRAMADO` de sus archivos en base de datos.
  - En `FileRowItem.tsx`, cuando `evaluationEstado === 'OCULTO'` y el archivo tiene estado `'Visible'`, el badge cambia a `[ ! Visible ]` con estilo de advertencia (`bg-warning-bg text-warning border-warning-border` + `AlertCircleIcon`) y un tooltip accesible que informa que el archivo está visible pero retenido para estudiantes hasta que se publique la evaluación.
  - En `FileRowItem.tsx`, cuando el archivo tiene estado `'Programado'` y `evaluationEstado === 'OCULTO'`, se añade un tooltip JIT explicando que su liberación automática queda supeditada a que la evaluación sea visible.
  - En `FilesTable.tsx`, cuando `evaluation.estado === 'OCULTO'` y existe al menos 1 archivo con `estado_visibilidad === 'VISIBLE'`, se renderiza una franja contextual compacta con el botón `"Publicar evaluación"` para habilitar la visibilidad de la evaluación en un clic.
- **Separación de queries y endurecimiento BD/RLS (`026_allow_metadata_edit_on_hidden_eval.sql`, `FileService.ts`, `FileSettingsModal.tsx`):**
  - Nueva migración `backend/dev/migrations/026_allow_metadata_edit_on_hidden_eval.sql` (sincronizada en `backend/dev/schema.sql` y `backend/dev/rls_policies.sql`) que crea la función `public.fn_validar_visibilidad_archivo()` (`SECURITY DEFINER SET search_path = public, pg_temp`) y el trigger `trg_validar_visibilidad_archivo` (`BEFORE INSERT OR UPDATE ON public.tabla_archivo`):
    - En `INSERT`: bloquea crear un archivo directamente como `VISIBLE` si la evaluación padre está `OCULTO`.
    - En `UPDATE`: bloquea **únicamente** transiciones nuevas hacia `VISIBLE` (`OLD.estado_visibilidad IS DISTINCT FROM NEW.estado_visibilidad AND NEW.estado_visibilidad = 'VISIBLE'`) cuando la evaluación está `OCULTO`, permitiendo editar metadatos (`nombre`, `tipo_documento`, `qr_inyectado`, `es_destacado`) sin tocar la visibilidad.
  - Ajuste de la política RLS `"Permitir actualizar archivos"` en `tabla_archivo` para validar autorización vía `fn_puede_gestionar_evaluacion` / `fn_es_admin` / `service_role`, delegando la guarda de transición `VISIBLE` al trigger.
  - Separación explícita en `FileService.ts` entre `updateFileMetadata` y `updateFileVisibility` (manteniendo compatibilidad), y adaptación en `FileSettingsModal.tsx` para invocar actualización de metadatos sin reenviar `estado_visibilidad` cuando no hubo cambio de visibilidad.

## Capabilities

### Modified Capabilities
- `file-management`: Actualización de la guarda de dependencia de visibilidad para permitir edición de metadatos en archivos ya `VISIBLE` bajo evaluaciones ocultas, separación de métodos en `FileService.ts` / `FileSettingsModal.tsx`, e indicadores visuales no destructivos en `FileRowItem.tsx` y `FilesTable.tsx`.
- `system-security-hardening`: Incorporación de `fn_validar_visibilidad_archivo()` (`SECURITY DEFINER SET search_path = public, pg_temp`), trigger `trg_validar_visibilidad_archivo` y ajuste de política RLS `UPDATE` en `tabla_archivo`.

## Out of Scope

- Modificación automática en cascada del `estado_visibilidad` de los archivos cuando el docente oculta o publica una evaluación (el comportamiento no destructivo es un requisito explícito).
- Cambios en `UploadFileModal.tsx` o `TemplateService.ts` respecto al bloqueo de creación inicial en `VISIBLE` sobre evaluaciones ocultas.
- Cambios en las políticas RLS `SELECT` de estudiantes o en la vista pública `/e/[id]`, las cuales continúan exigiendo que tanto la evaluación como el archivo estén disponibles.
