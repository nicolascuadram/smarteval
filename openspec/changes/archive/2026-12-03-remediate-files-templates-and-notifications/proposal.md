# Propuesta: Remediación de Archivos, Plantillas y Notificaciones (`remediate-files-templates-and-notifications`)

## 1. Qué y Por Qué

Este cambio consolida la remediación de defectos funcionales (`BUG-05`), mejoras de validación y experiencia de usuario (`UX-04.1`, `UX-04.2`, `UX-05` en `TemplateHeader`) y limpieza de código muerto (`TECH-01`) en el frontend de SmartEval sobre tres capacidades ya existentes: **`file-management`**, **`template-builder`** y **`notification-center`**.

Se trata de una **refactorización y corrección de defectos** (sin nuevas capacidades de negocio ni cambios de esquema SQL) motivada por los hallazgos de la auditoría técnica del proyecto:

1. **Rollback incompleto de copias `_raw.pdf` (`BUG-05`):**
   - `FileService.uploadPhysicalFile` solo elimina `[storagePath]` cuando falla la inserción en `tabla_archivo`, dejando huérfano el archivo `_raw.pdf` en Supabase Storage (y tampoco limpia `rawStoragePath` si falla la subida del binario activo).
   - `TemplateService.saveTemplateDocument` ejecuta rollback `[storagePath, rawStoragePath]` en la rama `INSERT`, pero lo omite en la rama `UPDATE` (y si falla la subida del activo tras subir `_raw.pdf`).
2. **Consultas y rutas muertas en notificaciones (`BUG-05`):**
   - `NotificationDispatcherService.dispatch` realiza una consulta preventiva a una tabla inexistente (`tabla_curso_estudiante`).
   - `/api/push/diagnostico` usa `'/notificaciones'` como `url_destino` por defecto, ruta que no existe en Astro (debe resolverse según rol a `/docente/notificaciones` o `/estudiante/notificaciones`).
3. **Validaciones tempranas y enlaces multimedia (`UX-04.1`, `UX-04.2`):**
   - `UploadFileModal.tsx` no valida tempranamente el límite de 50 MB (`52428800` bytes) antes de leer el archivo en memoria.
   - `UploadFileModal.tsx`, `FileMetadataForm.tsx` y `FileService.ts` no exigen que `fecha_disponibilidad` sea estrictamente futura (`> Date.now()`) cuando `estado_visibilidad === 'PROGRAMADO'`.
   - `FileService.registerExternalMedia` debe aceptar cualquier URL HTTP(S) válida y `FileSettingsModal.tsx` oculta erróneamente el botón **"Descargar Original"** a videos subidos físicamente (`origen !== 'MANUAL'`).
4. **Limpieza de props y tipos muertos (`UX-05`, `TECH-01`):**
   - `TemplateHeader.tsx` y `TemplateEditor.tsx` declaran y pasan props sin uso (`isEvaluationDoc`, `onGenerateInstrument`).
   - `DatosEstudiantePayload` (`template.types.ts`), `templatePresets.ts` y `AddBlockMenu.tsx` mantienen el campo muerto `mostrar_firma`.
   - `database.types.ts` conserva 4 eventos muertos en `NotificationEventType` (`FECHA_LIMITE_ACTUALIZADA`, `RECORDATORIO_24H`, `RECORDATORIO_1H`, `FEEDBACK_LISTO`) y la interfaz sin uso `EvaluationPedagogicalHealth`.

---

## 2. Capacidades Impactadas

- **`file-management`** (`openspec/specs/file-management/spec.md`)
- **`template-builder`** (`openspec/specs/template-builder/spec.md`)
- **`notification-center`** (`openspec/specs/notification-center/spec.md`)

---

## 3. Fuera de Alcance (Out of Scope)

- **Preservación de firma en lista de cotejo:** Se preserva intacto el campo funcional `mostrar_firma_evaluador` en `TablaListaCotejoPayload` (`template.types.ts`, `templatePresets.ts`, `AddBlockMenu.tsx`, `PdfTablaCotejo` y `TablaListaCotejoBloque`).
- **Deuda técnica diferida (`TECH-02`):** Se mantienen diferidos al backlog documentado `DEBT-TPL-01`, `DEBT-TPL-02`, `DEBT-TPL-03` y `DEBT-FILE-03` (verificación de *magic bytes* en servidor).
- **Cambios en `ai-service`:** La eliminación de `mostrar_firma` en `template_schemas.py` y `generation_service.py` pertenece al cambio paralelo `remediate-ai-and-design-system`.
- **Hardening de seguridad y RLS:** Las políticas RLS y endpoints de seguridad corresponden a `remediate-security-hardening`.
- **Permisos de ayudantes, QR y métricas:** Los ajustes en `FilesTable.tsx` para ayudantes (`BUG-06`), `?src=qr` (`BUG-02`) y métricas (`BUG-07`) corresponden a `remediate-academic-qr-and-metrics`.
