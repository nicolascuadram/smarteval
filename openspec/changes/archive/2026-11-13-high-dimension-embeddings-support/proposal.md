# Propuesta: Soporte de Alta Dimensionalidad para Modelos de Embeddings (> 2000 dimensiones)

## Por Qué (Why)
Actualmente, los modelos de embeddings gratuitos o modernos en OpenRouter (como NVIDIA Nemotron con 2048 dimensiones o Qwen 3 / Perplexity con 4096 dimensiones) no pueden ser utilizados en SmartEval. Al intentar adaptar la base de datos desde el panel de administración, PostgreSQL aborta la transacción con el error `54000: column cannot have more than 2000 dimensions for hnsw index`.

Esto ocurre porque `pgvector` impone un límite duro de 2.000 dimensiones para la construcción de índices HNSW en columnas vectoriales de precisión estándar, a pesar de que el tipo de datos `vector(n)` soporta nativamente hasta 16.000 dimensiones. Es indispensable permitir que el sistema opere con modelos de cualquier dimensionalidad sin restricciones de catálogo.

## Qué Cambia (What Changes)
- **Indexación Condicional Dinámica en PostgreSQL:**
  - En la función almacenada `cambiar_dimension_embeddings(nueva_dimension INT)`, se elimina previamente el índice HNSW (`idx_contexto_embeddings_hnsw`) antes de ejecutar el comando `ALTER TABLE`.
  - Si `nueva_dimension <= 2000`, se recrea el índice HNSW (`USING hnsw (embedding vector_cosine_ops)`).
  - Si `nueva_dimension > 2000`, se omite la creación del índice HNSW, permitiendo que PostgreSQL almacene los vectores y ejecute búsquedas exactas por similitud coseno (*Exact KNN Scan*) aceleradas por instrucciones vectoriales SIMD de la CPU (AVX-512/AVX2).
- **Ampliación de Límite en el Microservicio FastAPI (`ai-service`):**
  - En `MigrateDimensionDTO`, se amplía la validación de `new_dimension` pasando de `le=4096` a `le=16000` (el límite real de `pgvector`).
  - Se incorporan modelos conocidos de alta dimensionalidad en el registro de contingencia `known_dimensions` (Nemotron 2048/4096, Qwen3 2048/4096, text-embedding-3-large 3072).
- **Nueva Migración Incremental y Sincronización:**
  - Creación de la migración `backend/dev/migrations/024_support_high_dimensional_embeddings.sql`.
  - Sincronización obligatoria en `backend/dev/schema.sql`.

## Capacidades Impactadas (Capabilities)

### Nuevas Capacidades (New Capabilities)
*(Ninguna)*

### Capacidades Modificadas (Modified Capabilities)
- `system-admin`: Se modifica el requisito `Sonda Dimensional y Migración Vectorial en Caliente` para estipular el soporte de modelos con dimensionalidades superiores a 2.000 elementos mediante indexación condicional y búsqueda exacta KNN.

## Impacto (Impact)
- **Base de datos:** Función RPC `cambiar_dimension_embeddings` en PostgreSQL (Postgres 17 + pgvector 0.8.0).
- **Backend:** `ai-service/api/v1/admin.py` (DTO de validación y catálogo de contingencia).
- **Frontend:** Ningún cambio de interfaz requerido; el flujo visual de sonda y botón de adaptación permanece idéntico.
- **RAG / Recuperación:** Sin cambios en `match_documents_hybrid` ni `match_documents`, ya que operan sobre `VECTOR` genérico con o sin índice HNSW.
