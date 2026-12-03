# Delta Specification: system-admin

## MODIFIED Requirements

### Requirement: Gobernanza e Integridad de Modelos LLM Habilitados
La interfaz administrativa DEBE (SHALL) presentar íntegramente la nómina de modelos LLM habilitados (`availableModels`) sin discrepancias respecto a su contador numérico, alertando sobre modelos ausentes del catálogo activo y usando notificaciones institucionales.

#### Scenario: Visualización íntegra y saneamiento de modelos LLM habilitados
- **WHEN** el administrador accede a la pestaña "Habilitados" en `LlmCatalogSection.tsx`
- **THEN** renderiza exactamente la cantidad indicada en el contador y marca con advertencia los modelos ausentes en OpenRouter para permitir su deshabilitación.

#### Scenario: Confirmación institucional al modificar modelos habilitados
- **WHEN** `LlmCatalogSection.tsx` o `EmbeddingSection.tsx` notifican eventos de validación, éxito o error o solicitan confirmaciones destructivas
- **THEN** emplean `feedback` (`warning`/`success`/`error`) y `ConfirmDialog` de `@components/ui` en lugar de `alert()` o `window.confirm()`.

---

### Requirement: Sonda Dimensional y Migración Vectorial en Caliente
El subsistema DEBE (SHALL) listar modelos de embeddings de OpenRouter sin ingreso manual, validar compatibilidad dimensional (`128..16000`) y ejecutar `cambiar_dimension_embeddings` en PostgreSQL para modelos estándar o de alta dimensionalidad previa confirmación institucional.

#### Scenario: Sonda dimensional de modelo compatible
- **WHEN** el administrador selecciona un modelo de embeddings y ejecuta la sonda dimensional
- **THEN** el sistema evalúa la dimensión (`128..16000`) por inferencia en vivo o registro conocido y reporta `is_compatible`.

#### Scenario: Migración dimensional en caliente hasta 2000 dimensiones
- **WHEN** se confirma migración mediante `ConfirmDialog` a una dimensión en rango `128..2000` (ej. `1024` o `1536`)
- **THEN** `cambiar_dimension_embeddings` trunca `tabla_vector`, altera la columna a `VECTOR(nueva_dimension)`, recrea el índice HNSW y `match_documents`, actualiza `tabla_configuracion_ia`, marca archivos como `NOT_INDEXED` y notifica con `feedback.success(...)`.

#### Scenario: Migración dimensional superior a 2000 dimensiones
- **WHEN** se confirma migración mediante `ConfirmDialog` a una dimensión en rango `2001..16000` (ej. `3072` o `4096`)
- **THEN** `cambiar_dimension_embeddings` elimina el índice HNSW para evitar el error `54000`, altera a `VECTOR(nueva_dimension)`, habilita búsqueda exacta KNN acelerada por SIMD y notifica con `feedback.success(...)`.

#### Scenario: Selección directa de modelo de embeddings desde catálogo dinámico
- **WHEN** el administrador explora los modelos de embeddings en `EmbeddingSection.tsx`
- **THEN** selecciona el modelo desde tarjetas con búsqueda y filtro de gratuitos sin requerir campos de texto manuales.

#### Scenario: Confirmación y notificación institucional al migrar dimensión vectorial
- **WHEN** el administrador solicita migrar la dimensión de embeddings o ocurre un error durante la migración en `EmbeddingSection.tsx`
- **THEN** el sistema solicita confirmación mediante `ConfirmDialog` (`variant="danger"`) y reporta el resultado mediante `feedback.success(...)` o `feedback.error(...)` sin invocar `window.confirm()` ni `alert()`.
