# Tareas de Implementación: `remediate-files-templates-and-notifications`

## 1. Gestión de Archivos (`file-management` — `feature-developer`)
- [x] **1.1** En `frontend/src/services/academic/FileService.ts`:
  - Validar `file.size <= 52428800` (50 MB) al inicio de `uploadPhysicalFile`.
  - Ejecutar rollback completo eliminando `rawStoragePath` si falla la subida de `storagePath`, y eliminando `[storagePath, rawStoragePath].filter(Boolean)` si falla el `INSERT` en `tabla_archivo` (`BUG-05`).
  - Validar en `uploadPhysicalFile`, `registerExternalMedia` y `updateFile` que cuando `estado_visibilidad === 'PROGRAMADO'` exista `fecha_disponibilidad` y sea estrictamente futura (`new Date(fecha_disponibilidad).getTime() > Date.now()`) (`UX-04.1`).
  - Validar en `registerExternalMedia` que la URL sea HTTP(S) válida mediante `new URL(cleanUrl)` (`protocol === 'http:' || protocol === 'https:'`) (`UX-04.2`).
- [x] **1.2** En `frontend/src/components/archivos/UploadFileModal.tsx` y `FileMetadataForm.tsx`:
  - Validar tempranamente `f.size <= 52428800` en el `onChange` del `<input type="file">` de `UploadFileModal.tsx`, limpiando el input y mostrando `feedback.error` antes de leer el archivo (`UX-04.1`).
  - Agregar atributo `min` dinámico (fecha/hora local actual) a los inputs `datetime-local` en `UploadFileModal.tsx` (pestaña enlace) y `FileMetadataForm.tsx` (`UX-04.1`).
- [x] **1.3** En `frontend/src/components/archivos/FileSettingsModal.tsx`:
  - Corregir la condición del botón **"Descargar Original"** para ocultarlo únicamente cuando `file.origen === 'MANUAL'`, permitiéndolo en videos subidos físicamente (`UX-04.2`).

## 2. Constructor de Plantillas (`template-builder` — `feature-developer`)
- [x] **2.1** En `frontend/src/services/documents/TemplateService.ts`:
  - En `saveTemplateDocument`, limpiar `rawStoragePath` si falla la subida de `storagePath`, y ejecutar `supabase.storage.from(BUCKET_NAME).remove([storagePath, rawStoragePath])` también en el error de la rama `UPDATE` (`BUG-05`).
- [x] **2.2** En `frontend/src/components/plantillas/components/TemplateHeader.tsx` y `TemplateEditor.tsx`:
  - Eliminar las props muertas `isEvaluationDoc` y `onGenerateInstrument` de `TemplateHeaderProps` y de la invocación en `TemplateEditor.tsx` (`UX-05`).
- [x] **2.3** En `frontend/src/core/types/template.types.ts`, `frontend/src/services/documents/templatePresets.ts` y `frontend/src/components/plantillas/AddBlockMenu.tsx`:
  - Eliminar el campo muerto `mostrar_firma` de `DatosEstudiantePayload` y de los presets/menú de bloques, **preservando intacto** `mostrar_firma_evaluador` en `TablaListaCotejoPayload` (`TECH-01`).

## 3. Notificaciones y Tipos Base (`notification-center` — `feature-developer`)
- [x] **3.1** En `frontend/src/services/notifications/NotificationDispatcherService.ts`:
  - Eliminar el bloque de consulta preventiva a la tabla inexistente `tabla_curso_estudiante` (`BUG-05`).
- [x] **3.2** En `frontend/src/pages/api/push/diagnostico.ts`:
  - Resolver `url_destino` por defecto según el rol del usuario destinatario (`/docente/notificaciones` para `DOCENTE`/`ADMIN` y `/estudiante/notificaciones` para `ESTUDIANTE`) en lugar de `'/notificaciones'` (`BUG-05`).
- [x] **3.3** En `frontend/src/core/types/database.types.ts`:
  - Eliminar los 4 eventos muertos (`FECHA_LIMITE_ACTUALIZADA`, `RECORDATORIO_24H`, `RECORDATORIO_1H`, `FEEDBACK_LISTO`) de `NotificationEventType` y eliminar la interfaz muerta `EvaluationPedagogicalHealth` (`TECH-01`).

## 4. Pruebas y Verificación (`qa-tester`)
- [x] **4.1** Añadir/actualizar pruebas unitarias en Vitest (`frontend/src/test/`) cubriendo:
  - Rollback dual `[storagePath, rawStoragePath]` en `FileService.uploadPhysicalFile` y `TemplateService.saveTemplateDocument` (rama `UPDATE`).
  - Rechazo de tamaño > 50 MB, rechazo de `fecha_disponibilidad` pasada/presente y validación de URL HTTP(S) en `FileService`.
  - Ausencia de consulta a `tabla_curso_estudiante` en `NotificationDispatcherService` y resolución de `url_destino` por rol en `diagnostico.ts`.
- [x] **4.2** Ejecutar verificación técnica completa:
  - `pnpm --filter frontend test` (Vitest)
  - `pnpm --filter frontend build` (Astro build + verificación de tipos)
  - `pnpm run design:detect` (verificación de ausencia de anti-patrones visuales en componentes modificados)
  - `pnpm openspec validate remediate-files-templates-and-notifications`
