# Spec Delta: file-management

## MODIFIED Requirements

### Requirement: Ergonomía y Visualización en Tabla de Archivos Académicos
El sistema DEBE (SHALL) optimizar el espacio visual de la tabla de archivos mediante un diseño de dos filas (nombre y badges), reservando ancho prioritario para el nombre, limitando los botones de acción a edición de plantilla y configuración, y proveyendo paginación interactiva en el pie de tabla.

#### Scenario: Presentación de nombre y badges en dos filas
- **WHEN** se renderiza un archivo con múltiples atributos (tipo, origen, QR inyectado o condición destacada)
- **THEN** el sistema muestra el ícono y nombre del archivo en la fila superior con soporte para dos líneas de texto (`line-clamp-2 break-words`) y los badges informativos en la fila inferior con flujo flexible (`flex-wrap`), evitando solapamientos o truncamientos prematuros del nombre.

#### Scenario: Paginación interactiva en pie de tabla de archivos
- **WHEN** la evaluación contiene más de 10 archivos registrados o filtrados
- **THEN** la tabla segmenta las filas a 10 archivos por página y habilita los controles de navegación anterior/siguiente en `TableFooter`, actualizando los registros visibles sin generar saltos de scroll.

#### Scenario: Acceso a gestión secundaria desde el modal de configuración
- **WHEN** el docente pulsa el botón de configuración de un archivo
- **THEN** el modal de configuración ofrece controles integrados para alternar la condición de material oficial destacado, descargar directamente el archivo original y ejecutar la eliminación segura mediante diálogo de confirmación.
