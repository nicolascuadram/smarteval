## MODIFIED Requirements

### Requirement: Subida y Almacenamiento de Archivos Físicos
El sistema DEBE (SHALL) permitir a los gestores subir documentos de cualquier formato sin restricción de tipo MIME desde su dispositivo al bucket privado de almacenamiento (hasta 50 MB, validado tempranamente en cliente antes de leer el buffer y verificado en `FileService.uploadPhysicalFile`), sanitizando nombres, ejecutando rollback completo `[storagePath, rawStoragePath]` ante fallos e insertando el metadato en PostgreSQL.

#### Scenario: Carga física exitosa de documento
- **WHEN** un gestor envía un archivo binario válido junto a su tipo pedagógico (`DOCUMENTO`, `INSTRUMENTO` o `APOYO`)
- **THEN** se almacena en el bucket `material-evaluaciones`, se genera su registro en `tabla_archivo` con origen `SUBIDO` y se vincula a la evaluación correspondiente.

#### Scenario: Validación temprana de límite de 50 MB en UploadFileModal
- **WHEN** un gestor selecciona un archivo cuyo tamaño supera los 50 MB (`52428800` bytes) en `UploadFileModal.tsx`
- **THEN** el modal rechaza la selección inmediatamente antes de leer el buffer en memoria, limpia la selección y notifica el límite excedido.

#### Scenario: Carga física de formatos arbitrarios sin restricción MIME
- **WHEN** un gestor sube un archivo de cualquier formato válido (incluyendo documentos Word, presentaciones PowerPoint, planillas Excel, código fuente, archivos de texto plano o comprimidos) de hasta 50 MB
- **THEN** el bucket `material-evaluaciones` acepta el binario sin restricciones de tipo MIME y se registra en `tabla_archivo` con su tipo MIME correspondiente.

#### Scenario: Fallo de inserción en base de datos con limpieza de huérfanos
- **WHEN** el archivo binario (y su copia `_raw.pdf` si es PDF) se almacena en Storage pero falla la subida del binario activo o ocurre un fallo en la transacción de base de datos
- **THEN** el sistema elimina inmediatamente `[storagePath, rawStoragePath]` (los objetos efectivamente subidos) del bucket de almacenamiento y arroja una excepción descriptiva al cliente.

### Requirement: Registro de Enlaces Multimedia Externos
El sistema DEBE (SHALL) permitir la adición de cualquier URL HTTP(S) válida (YouTube, Vimeo u otros recursos web) como enlace externo sin consumir espacio en los buckets de almacenamiento, rechazando URLs con protocolo inválido o malformadas.

#### Scenario: Registro exitoso de enlace multimedia externo
- **WHEN** el docente ingresa cualquier URL HTTP(S) válida y un nombre descriptivo en `FileService.registerExternalMedia`
- **THEN** el sistema valida que la URL utilice protocolo `http:` o `https:`, registra la entidad en `tabla_archivo` con origen `MANUAL`, almacena la URL en `storage_path` y asigna `video/youtube`, `video/vimeo` o el tipo MIME de respaldo `video/mp4`.

#### Scenario: Rechazo de URL externa inválida
- **WHEN** se invoca `FileService.registerExternalMedia` con una cadena que no corresponde a una URL HTTP(S) válida
- **THEN** el servicio rechaza la operación con un error de validación sin insertar registros en `tabla_archivo`.

### Requirement: Control de Disponibilidad Programada y Revelación Automática
El sistema DEBE (SHALL) exigir una fecha estrictamente futura (`> Date.now()`) para archivos en estado `PROGRAMADO` tanto en interfaz (`min` en inputs `datetime-local`) como en `FileService.ts`, y retener el acceso de los estudiantes hasta que el reloj del sistema alcance `fecha_disponibilidad`.

#### Scenario: Rechazo de fecha pasada o presente al programar archivo
- **WHEN** un gestor intenta crear o actualizar un archivo en estado `PROGRAMADO` con una `fecha_disponibilidad` menor o igual a la fecha y hora actual
- **THEN** la interfaz (`UploadFileModal.tsx` y `FileMetadataForm.tsx`) restringe fechas pasadas mediante el atributo `min` y `FileService.ts` (`uploadPhysicalFile`, `registerExternalMedia`, `updateFile`) rechaza la operación con error de validación.

#### Scenario: Estudiante intenta descargar archivo con fecha futura
- **WHEN** un estudiante solicita el archivo a través del endpoint `/api/archivos/[id]` antes de alcanzada la `fecha_disponibilidad`
- **THEN** el endpoint retorna HTTP 403 con una tarjeta explicativa indicando la fecha exacta en que el material será liberado.

#### Scenario: Estudiante solicita archivo programado cuya fecha ya venció
- **WHEN** la solicitud ocurre después de que el tiempo actual ha superado `fecha_disponibilidad`
- **THEN** el sistema considera el archivo liberado y permite la previsualización o descarga normal.

### Requirement: Ergonomía y Visualización en Tabla de Archivos Académicos
El sistema DEBE (SHALL) optimizar el espacio visual de la tabla de archivos mediante un diseño de dos filas (nombre y badges), reservando ancho prioritario para el nombre, limitando los botones de acción a edición de plantilla y configuración, y proveyendo paginación interactiva en el pie de tabla.

#### Scenario: Presentación de nombre y badges en dos filas
- **WHEN** se renderiza un archivo con múltiples atributos (tipo, origen, QR inyectado o condición destacada)
- **THEN** el sistema muestra el ícono y nombre del archivo en la fila superior con soporte para dos líneas de texto (`line-clamp-2 break-words`) y los badges informativos en la fila inferior con flujo flexible (`flex-wrap`), evitando solapamientos o truncamientos prematuros del nombre.

#### Scenario: Paginación interactiva en pie de tabla de archivos
- **WHEN** la evaluación contiene más de 10 archivos registrados o filtrados
- **THEN** la tabla segmenta las filas a 10 archivos por página y habilita los controles de navegación anterior/siguiente en `TableFooter`, actualizando los registros visibles sin generar saltos de scroll.

#### Scenario: Acceso a gestión secundaria desde el modal de configuración
- **WHEN** el docente pulsa el botón de configuración de un archivo en `FileSettingsModal.tsx`
- **THEN** el modal ofrece controles integrados para alternar `es_destacado`, ejecutar la eliminación segura y mostrar el botón "Descargar Original" para todo recurso almacenado físicamente (`origen !== 'MANUAL'`, incluidos videos MP4/WebM), ocultando la descarga únicamente en enlaces externos (`origen === 'MANUAL'`).
