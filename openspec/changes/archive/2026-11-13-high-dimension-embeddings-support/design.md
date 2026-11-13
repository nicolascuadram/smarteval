# Diseño Técnico: Soporte de Alta Dimensionalidad para Embeddings

## Contexto
En el flujo de configuración de IA (`ai-service` y panel de administración), el usuario puede seleccionar modelos de embeddings provistos por OpenRouter. Cuando la dimensión del modelo difiere de la almacenada en la base de datos (`dimension_embedding` en `tabla_configuracion_ia`), el sistema invoca la función RPC `cambiar_dimension_embeddings(nueva_dimension INT)`.

PostgreSQL con `pgvector` soporta columnas `vector(n)` de hasta 16.000 dimensiones. Sin embargo, el índice `HNSW` (`idx_contexto_embeddings_hnsw`) tiene un límite duro de 2.000 dimensiones (`SQLSTATE 54000`). Al intentar alterar la columna a dimensiones comunes en modelos modernos (2048, 3072, 4096), PostgreSQL intenta reconstruir el índice HNSW existente y aborta la transacción con error fatal.

```mermaid
flowchart TD
    A["Solicitud de Migración (nueva_dimension)"] --> B["TRUNCATE TABLE tabla_vector"]
    B --> C["DROP INDEX IF EXISTS idx_contexto_embeddings_hnsw"]
    C --> D["ALTER TABLE tabla_vector ALTER COLUMN embedding TYPE VECTOR(nueva_dimension)"]
    D --> E{"¿nueva_dimension <= 2000?"}
    E -- "Sí (ej. 768, 1024, 1536)" --> F["CREATE INDEX idx_contexto_embeddings_hnsw USING hnsw"]
    E -- "No (ej. 2048, 3072, 4096)" --> G["Omitir índice HNSW<br/>(Búsqueda Exacta KNN SIMD)"]
    F --> H["Recrear RPC match_documents"]
    G --> H
    H --> I["Actualizar tabla_configuracion_ia y marcar NOT_INDEXED en tabla_archivo"]
```

## Objetivos / No-Objetivos

**Objetivos:**
- Habilitar la migración fluida de la base de datos hacia modelos de embeddings de alta dimensionalidad (> 2000 dimensiones) sin fallos en PostgreSQL.
- Implementar una estrategia de **Indexación Condicional Dinámica**: preservar el índice HNSW para dimensiones $\le 2000$ y operar con búsqueda exacta KNN acelerada por SIMD para dimensiones $> 2000$.
- Ampliar el límite superior de validación en el DTO de FastAPI de `le=4096` a `le=16000`.
- Sincronizar de forma estricta los esquemas maestros del proyecto (`backend/dev/schema.sql` y migración incremental).

**No-Objetivos:**
- Modificar la interfaz visual de administración (el componente React `EmbeddingSection.tsx` ya es compatible dinámicamente).
- Alterar la lógica de búsqueda híbrida en `match_documents_hybrid`, la cual opera transparentemente sobre el tipo `VECTOR` genérico con o sin índice HNSW.
- Implementar cuantización de vectores o compresión a `halfvec`, ya que la escala de documentos académicos no justifica la pérdida de fidelidad semántica.

## Decisiones Técnicas

### Decisión 1: Eliminar el índice HNSW antes de `ALTER TABLE` y recrearlo condicionalmente
* **Elección:** En el cuerpo de `cambiar_dimension_embeddings`, ejecutar `DROP INDEX IF EXISTS public.idx_contexto_embeddings_hnsw;` previo a modificar el tipo de columna. Luego, mediante un bloque `IF nueva_dimension <= 2000 THEN`, recrear el índice HNSW solo si está dentro del límite de `pgvector`.
* **Alternativas consideradas:**
  - *Usar índice IVFFlat:* Descartado; IVFFlat en `pgvector` también tiene un límite de 2.000 dimensiones y requiere entrenamiento previo con datos poblados.
  - *Convertir a `halfvec`:* Descartado; añade complejidad en las consultas RPC de búsqueda (`<=>`) y reduce la precisión de punto flotante a la mitad.

### Decisión 2: Búsqueda exacta KNN (*Sequential Scan* acelerado por SIMD) para $> 2000$ dimensiones
* **Elección:** Para dimensiones como 2048 o 4096, permitir que PostgreSQL opere sin índice HNSW en la columna `embedding`.
* **Justificación:** Los instrumentos académicos y rúbricas en SmartEval generan típicamente entre 50 y 1.500 fragmentos (*chunks*) por curso/evaluación. En PostgreSQL 17 con `pgvector 0.8.0`, el escaneo secuencial exacto para miles de vectores toma menos de 2 milisegundos gracias a la vectorización SIMD nativa de la CPU (AVX-512/AVX2). Además, garantiza un **100% de precisión y exhaustividad (*recall* perfecto)**, evitando la pérdida de contexto en la generación de evaluaciones.

### Decisión 3: Ampliación de validación en `MigrateDimensionDTO` a 16.000
* **Elección:** Cambiar `ge=128, le=4096` por `ge=128, le=16000` en [`ai-service/api/v1/admin.py`](file:///c:/Users/nikoc/Desktop/Github/smarteval/ai-service/api/v1/admin.py).
* **Justificación:** `16.000` es el límite arquitectónico oficial del tipo `vector(n)` en `pgvector`, asegurando compatibilidad futura con cualquier modelo que OpenRouter incorpore.

## Riesgos y Mitigaciones

| Riesgo | Mitigación |
| :--- | :--- |
| **Degradación de latencia en colecciones de millones de vectores** | En SmartEval, la búsqueda vectorial está siempre particionada por `ref_evaluacion` y `archivos_filter` (máximo miles de chunks). Para esta escala, la búsqueda exacta es prácticamente instantánea. |
| **Inconsistencia si el usuario vuelve a un modelo pequeño ($\le 2000$)** | La lógica condicional recrea automáticamente `idx_contexto_embeddings_hnsw` al migrar de regreso a modelos estándar (ej. 1536 o 1024 dims). |
| **Persistencia de vectores antiguos incompatibles** | Se mantiene `TRUNCATE TABLE public.tabla_vector;` y la invalidación de estado en `tabla_archivo` (`estado_indexacion = 'NOT_INDEXED'`) para garantizar coherencia dimensional. |

## Plan de Migración y Sincronización
1. **Migración Incremental:** Crear `backend/dev/migrations/024_support_high_dimensional_embeddings.sql`.
2. **Esquema Maestro:** Actualizar `public.cambiar_dimension_embeddings` en `backend/dev/schema.sql`.
3. **Microservicio FastAPI:** Actualizar DTO y catálogo de contingencia en `ai-service/api/v1/admin.py`.
