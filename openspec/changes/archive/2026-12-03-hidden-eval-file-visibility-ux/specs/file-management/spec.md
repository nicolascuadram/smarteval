# Delta Spec: file-management (hidden-eval-file-visibility-ux)

## MODIFIED Requirements

### Requirement: Guarda de Dependencia de Visibilidad de Archivos
El sistema DEBE (SHALL) bloquear cualquier intento de crear un archivo en estado `VISIBLE` o de realizar una **nueva transición** hacia `VISIBLE` si la evaluación contenedora se encuentra en estado `OCULTO`, pero DEBE permitir la edición de metadatos (`nombre`, `tipo_documento`, `qr_inyectado`, `es_destacado`) sobre archivos que ya se encontraban en estado `VISIBLE` sin alterar su visibilidad, mediante la separación explícita entre mutaciones de metadatos (`FileService.updateFileMetadata`) y mutaciones de visibilidad (`FileService.updateFileVisibility`).

#### Scenario: Intento de subir o actualizar archivo a VISIBLE en evaluación oculta
- **WHEN** un usuario solicita insertar un archivo con `estado_visibilidad = 'VISIBLE'` o transicionar un archivo desde `OCULTO` o `PROGRAMADO` hacia `VISIBLE` mientras la evaluación contenedora tiene `estado = 'OCULTO'`
- **THEN** la operación es rechazada en la capa de servicios (`FileService.updateFileVisibility` / `uploadPhysicalFile` / `registerExternalMedia`) y por el trigger `trg_validar_visibilidad_archivo` en `tabla_archivo` (incluido el guardado desde `TemplateService.ts`).

#### Scenario: Edición de metadatos de un archivo ya VISIBLE en evaluación oculta
- **WHEN** un docente edita únicamente metadatos (`nombre`, `tipo_documento`, `qr_inyectado` o `es_destacado`) en `FileSettingsModal.tsx` o mediante `FileService.updateFileMetadata` sobre un archivo que ya posee `estado_visibilidad = 'VISIBLE'` dentro de una evaluación en `OCULTO`
- **THEN** el sistema actualiza los metadatos exitosamente sin modificar `estado_visibilidad`, preservando su configuración para cuando la evaluación sea publicada.

#### Scenario: Re-procesamiento de QR en archivo ya VISIBLE con evaluación oculta
- **WHEN** el docente ejecuta `FileService.reprocessPdfQr` sobre un PDF con `estado_visibilidad = 'VISIBLE'` cuya evaluación está en `OCULTO`
- **THEN** `reprocessPdfQr` invoca `FileService.updateFileMetadata` actualizando `qr_inyectado` sin intentar una transición de visibilidad ni ser bloqueado por RLS o trigger.

---

## ADDED Requirements

### Requirement: Indicadores No Destructivos de Visibilidad Retenida en Evaluación Oculta
Al ocultar una evaluación, el sistema DEBE (SHALL) conservar intactos los estados `VISIBLE` y `PROGRAMADO` de sus archivos en base de datos y reflejar dicha retención contextual en la interfaz docente (`FileRowItem.tsx` y `FilesTable.tsx`) sin destruir la configuración previa.

#### Scenario: Badge de advertencia en archivo Visible dentro de evaluación oculta
- **WHEN** `evaluationEstado === 'OCULTO'` y un archivo en `FileRowItem.tsx` tiene estado `'Visible'`
- **THEN** el botón de estado muestra el indicador `[ ! Visible ]` con clases de advertencia (`bg-warning-bg text-warning border-warning-border`), ícono `AlertCircleIcon` y un tooltip accesible indicando que el archivo está marcado como visible pero oculto para estudiantes mientras la evaluación no sea publicada.

#### Scenario: Tooltip JIT en archivo Programado dentro de evaluación oculta
- **WHEN** `evaluationEstado === 'OCULTO'` y un archivo en `FileRowItem.tsx` tiene estado `'Programado'`
- **THEN** el botón de estado muestra un tooltip accesible JIT informando que el archivo está programado pero permanecerá inaccesible para estudiantes mientras la evaluación siga oculta.

#### Scenario: Franja contextual compacta con acción rápida de publicación en tabla de archivos
- **WHEN** la evaluación tiene `estado === 'OCULTO'` y existe al menos 1 archivo (`>= 1`) con `estado_visibilidad === 'VISIBLE'` en `FilesTable.tsx`
- **THEN** se renderiza una franja contextual compacta sobre la tabla advirtiendo que hay materiales visibles retenidos por el estado oculto de la evaluación, incluyendo un botón `"Publicar evaluación"` que al pulsarse ejecuta la publicación de la evaluación.

#### Scenario: Ocultamiento de franja contextual cuando la evaluación es visible o no hay archivos visibles
- **WHEN** la evaluación cambia a `estado === 'VISIBLE'` o ninguno de sus archivos tiene `estado_visibilidad === 'VISIBLE'`
- **THEN** la franja contextual compacta no se renderiza en `FilesTable.tsx` y los archivos visibles muestran su badge estándar `Visible`.
