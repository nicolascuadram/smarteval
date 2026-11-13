# Spec Delta: system-admin

## MODIFIED Requirements

### Requirement: Sonda Dimensional y Migración Vectorial en Caliente
El subsistema DEBE (SHALL) listar dinámicamente los modelos de embeddings provistos por OpenRouter permitiendo su selección directa sin requerir el ingreso manual de identificadores de texto, comprobar la compatibilidad dimensional contra la dimensión actual de `tabla_vector`, y proveer la ejecución segura del procedimiento almacenado `cambiar_dimension_embeddings` para adaptar PostgreSQL y `pgvector` tanto para modelos estándar como de alta dimensionalidad (> 2000 dimensiones).

#### Scenario: Sonda dimensional de modelo compatible
- **WHEN** el administrador selecciona un nuevo modelo de embeddings desde el catálogo dinámico de OpenRouter y ejecuta la sonda dimensional,
- **THEN** el sistema evalúa la dimensión mediante inferencia de prueba o registro conocido y certifica si es compatible con la dimensión actual de `tabla_vector`.

#### Scenario: Migración dimensional en caliente en base de datos
- **WHEN** el administrador confirma la migración hacia una nueva dimensión vectorial requerida por el modelo seleccionado menor o igual a 2000 dimensiones (ej: 1024 o 1536),
- **THEN** el backend ejecuta la función RPC `cambiar_dimension_embeddings`, la cual trunca `tabla_vector`, altera la columna a `VECTOR(nueva_dimension)`, recrea el índice HNSW `idx_contexto_embeddings_hnsw`, recrea la función `match_documents`, actualiza `tabla_configuracion_ia` e invalida el estado de indexación de todos los archivos (`NOT_INDEXED`).

#### Scenario: Migración dimensional hacia modelos de alta dimensionalidad (> 2000 dimensiones)
- **WHEN** el administrador confirma la migración hacia una dimensión vectorial superior a 2.000 dimensiones (ej: 2048, 3072, 4096 o hasta 16000),
- **THEN** la función RPC `cambiar_dimension_embeddings` elimina previamente el índice HNSW para prevenir el error `54000`, altera la columna a `VECTOR(nueva_dimension)` sin recrear HNSW, actualiza `tabla_configuracion_ia` y permite que las búsquedas vectoriales se ejecuten mediante búsqueda exacta KNN acelerada por hardware (SIMD) con 100% de precisión.

#### Scenario: Selección directa de modelo de embeddings desde catálogo dinámico
- **WHEN** el administrador explora los modelos de embeddings en el panel de configuración de IA,
- **THEN** el sistema presenta el catálogo dinámico de modelos de embeddings obtenido de OpenRouter con opciones de búsqueda y filtro por modelos gratuitos, permitiendo seleccionar el modelo activo con un solo clic sobre la tarjeta o fila correspondiente sin requerir campos de texto manuales.
