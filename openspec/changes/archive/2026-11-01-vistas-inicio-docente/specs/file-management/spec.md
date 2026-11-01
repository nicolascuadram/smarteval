# Spec Delta: file-management

## ADDED Requirements

### Requirement: Archivos Destacados y Unicidad de Materiales Oficiales
El sistema DEBE (SHALL) permitir a los gestores marcar exactamente un archivo de tipo `DOCUMENTO` y un archivo de tipo `INSTRUMENTO` como destacados (`es_destacado = true`) por evaluación, garantizando la unicidad a nivel de persistencia.

#### Scenario: Asignación de Documento Oficial Destacado
- **WHEN** un docente marca un archivo de tipo `DOCUMENTO` como destacado en una evaluación que ya contaba con otro documento destacado
- **THEN** el sistema actualiza la designación convirtiendo al nuevo archivo en el destacado oficial y removiendo la marca de destacado del anterior.

#### Scenario: Asignación de Instrumento Oficial Destacado
- **WHEN** un docente marca un archivo de tipo `INSTRUMENTO` (rúbrica o pauta) como destacado
- **THEN** el sistema registra `es_destacado = true` para dicho instrumento asegurando que no coexista otro instrumento destacado en la misma evaluación.

#### Scenario: Deselección de archivo destacado
- **WHEN** un docente remueve la condición de destacado de un archivo
- **THEN** el sistema actualiza `es_destacado = false`, quedando la posición oficial de dicho tipo vacante hasta una nueva designación.

### Requirement: Hero Cards Pedagógicas en Vista Estudiantil
El sistema DEBE (SHALL) organizar la vista pública del repositorio de evaluación `/e/[id]` priorizando los dos materiales oficiales destacados en tarjetas Hero superiores antes del listado de materiales complementarios.

#### Scenario: Visualización jerárquica de materiales oficiales y de apoyo
- **WHEN** un estudiante ingresa al repositorio `/e/[id]` de una evaluación visible
- **THEN** el sistema despliega en primer orden dos Hero Cards destacadas para el Documento Oficial y el Instrumento Oficial, ubicando los archivos complementarios y de apoyo en una sección inferior separada.

### Requirement: Ergonomía y Visualización en Tabla de Archivos Académicos
El sistema DEBE (SHALL) optimizar el espacio visual de la tabla de archivos mediante un diseño de dos filas (nombre y badges), reservando ancho prioritario para el nombre y limitando los botones de acción a edición de plantilla y configuración, delegando las acciones secundarias al modal de configuración.

#### Scenario: Presentación de nombre y badges en dos filas
- **WHEN** se renderiza un archivo con múltiples atributos (tipo, origen, QR inyectado o condición destacada)
- **THEN** el sistema muestra el ícono y nombre del archivo en la fila superior con soporte para dos líneas de texto (`line-clamp-2 break-words`) y los badges informativos en la fila inferior con flujo flexible (`flex-wrap`), evitando solapamientos o truncamientos prematuros del nombre.

#### Scenario: Acceso a gestión secundaria desde el modal de configuración
- **WHEN** el docente pulsa el botón de configuración de un archivo
- **THEN** el modal de configuración ofrece controles integrados para alternar la condición de material oficial destacado, descargar directamente el archivo original y ejecutar la eliminación segura mediante diálogo de confirmación.
