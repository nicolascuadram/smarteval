# Tareas de Implementación: hidden-eval-file-visibility-ux

## 1. Base de Datos y Políticas RLS
- [x] (`feature-developer`) Crear migración `backend/dev/migrations/026_allow_metadata_edit_on_hidden_eval.sql` con `public.fn_validar_visibilidad_archivo()` (`SECURITY DEFINER SET search_path = public, pg_temp`), el trigger `trg_validar_visibilidad_archivo` (`BEFORE INSERT OR UPDATE ON public.tabla_archivo`) y la actualización de la política `"Permitir actualizar archivos"` en `tabla_archivo`.
- [x] (`feature-developer`) Sincronizar la función y trigger en `backend/dev/schema.sql` y la política `UPDATE` actualizada en `backend/dev/rls_policies.sql`.

## 2. Capa de Servicios y Modales
- [x] (`feature-developer`) Separar `FileService.ts` en `updateFileMetadata(fileId, dto)` (sin `estado_visibilidad`/`fecha_disponibilidad`) y `updateFileVisibility(fileId, dto)` (con validación de fecha futura, evaluación `OCULTO` y despacho de notificaciones), actualizando `reprocessPdfQr` para usar `updateFileMetadata`.
- [x] (`feature-developer`) Actualizar `FileSettingsModal.tsx` para invocar `updateFileMetadata` al guardar cambios de metadatos y solo invocar `updateFileVisibility` cuando exista un cambio efectivo de visibilidad o fecha programada.

## 3. Interfaz de Usuario No Destructiva
- [x] (`feature-developer`) Actualizar `FileRowItem.tsx` recibiendo `evaluationEstado`: mostrar `[ ! Visible ]` (`bg-warning-bg text-warning border-warning-border` + `AlertCircleIcon`) con tooltip accesible cuando `evaluationEstado === 'OCULTO'` y el archivo es `'Visible'`, y añadir tooltip JIT en `'Programado'` cuando la evaluación está oculta.
- [x] (`feature-developer`) Actualizar `FilesTable.tsx` para pasar `evaluationEstado` a `FileRowItem` y renderizar la franja contextual compacta con botón `"Publicar evaluación"` cuando `evaluation?.estado === 'OCULTO'` y exista `>= 1` archivo `VISIBLE`.

## 4. Pruebas y Verificación Técnica
- [x] (`qa-tester`) Agregar pruebas unitarias/componentes en `frontend/src/test/` cubriendo `FileService.updateFileMetadata` vs `updateFileVisibility`, `FileSettingsModal` y el renderizado condicional de `FileRowItem` / `FilesTable` en evaluación oculta.
- [x] (`qa-tester`) Ejecutar verificación completa: `pnpm --filter frontend test`, `pnpm --filter frontend build`, `pnpm run design:detect` y `pnpm run audit:db`.
