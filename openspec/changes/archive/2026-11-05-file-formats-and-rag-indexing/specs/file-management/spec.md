# Spec Delta: file-management

## MODIFIED Requirements

### Requirement: Subida y Almacenamiento de Archivos Físicos
El sistema DEBE (SHALL) permitir a los gestores subir documentos de cualquier formato sin restricción de tipo MIME desde su dispositivo al bucket privado de almacenamiento (hasta 50 MB), sanitizando nombres de archivo e insertando el metadato correspondiente en la base de datos.

#### Scenario: Carga física exitosa de documento
- **WHEN** un gestor envía un archivo binario válido junto a su tipo pedagógico (`DOCUMENTO`, `INSTRUMENTO` o `APOYO`)
- **THEN** se almacena en el bucket `material-evaluaciones`, se genera su registro en `tabla_archivo` con origen `SUBIDO` y se vincula a la evaluación correspondiente.

#### Scenario: Carga física de formatos arbitrarios sin restricción MIME
- **WHEN** un gestor sube un archivo de cualquier formato válido (incluyendo documentos Word, presentaciones PowerPoint, planillas Excel, código fuente, archivos de texto plano o comprimidos) de hasta 50 MB
- **THEN** el bucket `material-evaluaciones` acepta el binario sin restricciones de tipo MIME y se registra en `tabla_archivo` con su tipo MIME correspondiente.

#### Scenario: Fallo de inserción en base de datos con limpieza de huérfano
- **WHEN** el archivo binario se almacena en Storage pero ocurre un fallo en la transacción de base de datos
- **THEN** el sistema elimina inmediatamente el archivo del bucket de almacenamiento y arroja una excepción al cliente.
