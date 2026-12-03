# Delta Spec: system-security-hardening (hidden-eval-file-visibility-ux)

## ADDED Requirements

### Requirement: Trigger de Validación de Transición de Visibilidad en tabla_archivo
El sistema DEBE (SHALL) hacer cumplir `INV-FILE-01` mediante `public.fn_validar_visibilidad_archivo()` (`SECURITY DEFINER SET search_path = public, pg_temp`) y `trg_validar_visibilidad_archivo` (`BEFORE INSERT OR UPDATE ON public.tabla_archivo`), delegando la autorización de actualización en la política RLS de `tabla_archivo` a `fn_puede_gestionar_evaluacion`, `fn_es_admin` o `service_role`.

#### Scenario: Bloqueo en trigger ante INSERT o nueva transición a VISIBLE con evaluación oculta
- **WHEN** una sentencia `INSERT` intenta crear una fila en `tabla_archivo` con `estado_visibilidad = 'VISIBLE'`, o una sentencia `UPDATE` intenta cambiar `estado_visibilidad` desde `'OCULTO'`/`'PROGRAMADO'` hacia `'VISIBLE'` (`OLD.estado_visibilidad IS DISTINCT FROM NEW.estado_visibilidad`) mientras `tabla_evaluacion.estado = 'OCULTO'`
- **THEN** `fn_validar_visibilidad_archivo()` lanza una excepción SQL rechazando la operación.

#### Scenario: Permiso en trigger y RLS para edición de metadatos sin cambio de visibilidad
- **WHEN** un gestor autorizado (`fn_puede_gestionar_evaluacion`) ejecuta `UPDATE` sobre `tabla_archivo` modificando columnas de metadatos (`nombre`, `tipo_documento`, `qr_inyectado`, `es_destacado`) sin alterar `estado_visibilidad` en una fila que ya tenía `estado_visibilidad = 'VISIBLE'` bajo una evaluación `OCULTO`
- **THEN** la política RLS `"Permitir actualizar archivos"` autoriza la escritura y `trg_validar_visibilidad_archivo` permite completar la transacción.
