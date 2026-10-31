# Proposal: Refactorización de la Selección de Modelos de IA en Configuración del Administrador

## Why

La gestión de modelos de IA en el panel de administración (`/admin/configuracion-ia`) presenta varias deficiencias operativas y de coherencia visual que degradan la experiencia del administrador:

1. **Desconexión con la disponibilidad real de la API Key:** La consulta del catálogo de OpenRouter en `ai-service` se realizaba sin adjuntar la cabecera `Authorization` de la API Key activa y mantenía una caché en memoria estricta de 5 minutos que ignoraba la acción interactiva de "Actualizar Catálogo".
2. **Modelos de embeddings hardcodeados:** OpenRouter aloja sus modelos de embeddings en un endpoint dedicado (`/api/v1/embeddings/models`). Al consultar únicamente `/api/v1/models`, el backend no recibía modelos vectoriales, forzando al frontend a mostrar 3 presets estáticos y obligando al usuario a digitar manualmente el ID del modelo en un campo de texto redundante.
3. **Modelos de visión (VLM) estáticos:** La selección de modelos de visión multimodales estaba restringida a solo 2 presets fijos y un campo de texto libre, a pesar de que OpenRouter dispone de más de 300 modelos con soporte de imagen para transcripción de gráficos escolares y diagramas de evaluaciones.
4. **Discrepancia en contador de modelos habilitados (Bug visual):** El botón de pestaña indicaba "Habilitados (5)" pero solo mostraba 2 modelos en el listado. Esto ocurre porque la interfaz filtra el array devuelto por el catálogo de OpenRouter en lugar de presentar la nómina real de `availableModels`. Si un modelo almacenado en la base de datos ya no figura en el catálogo activo (o su identificador difiere), se convierte en un "modelo fantasma" invisible e imposible de remover por el administrador.

Refactorizar este módulo permite sincronizar el catálogo con la cuenta real de OpenRouter, consultar dinámicamente tanto modelos LLM como VLM y Embeddings, eliminar campos de texto manuales innecesarios, corregir el contador de modelos y asegurar la compatibilidad continua con la migración dimensional vectorial de PostgreSQL (`pgvector`).

## What Changes

- **Consulta y Actualización Real del Catálogo con API Key:**
  - El backend (`ai-service`) consultará en paralelo los endpoints de OpenRouter `https://openrouter.ai/api/v1/models` (generativos y visión) y `https://openrouter.ai/api/v1/embeddings/models` (embeddings), inyectando la cabecera `Authorization: Bearer <api_key>` de la clave configurada.
  - Soporte de parámetro `force_refresh=true` para omitir la caché en memoria cuando el administrador presiona el botón "Actualizar Catálogo".
- **Corrección del Listado y Contador de LLMs Habilitados:**
  - En la pestaña "Habilitados", la visualización se basará directamente en la lista de modelos configurados (`availableModels`), garantizando coincidencia 1:1 entre el contador y las filas mostradas.
  - Los modelos habilitados que no se encuentren en el catálogo activo de OpenRouter se marcarán con un estado advertencia ("No encontrado en catálogo / Desactualizado") y ofrecerán la opción de deshabilitarlos para sanear la configuración.
- **Selección Dinámica de Modelos de Embeddings:**
  - Reemplazo de los 3 presets estáticos por un catálogo dinámico filtrable (todos / gratuitos) obtenido de OpenRouter.
  - Eliminación del campo de texto de entrada libre para el ID del modelo; la selección se realiza directamente haciendo clic en el modelo deseado.
  - Detección automática o sonda dimensional del modelo seleccionado para contrastar contra la dimensión activa de `tabla_vector`.
  - **Preservación inalterada** de la funcionalidad de migración dimensional (`cambiar_dimension_embeddings`) si el modelo seleccionado difiere de la dimensión de la base de datos.
- **Selección Dinámica de Modelos de Visión (VLM):**
  - Reemplazo de los 2 presets fijos por un listado dinámico de modelos multimodales con capacidad de entrada de imagen (`input_modalities: ['image', ...]`), con buscador y filtro de gratuitos.
  - Eliminación del campo de texto libre para el ID del modelo VLM; la selección se realiza de manera directa y visual.
- **Consistencia Visual con Impeccable y DESIGN.md:**
  - Estructuración limpia mediante tarjetas o filas interactivas con estados de selección nítidos (`border-primary`, badges de gratuito/de pago y compatibilidad de base de datos).

## Capabilities

### Modified Capabilities
- `system-admin`: Se actualizan los requerimientos de gobernanza y catálogo de IA, ampliando la consulta hacia modelos de embeddings y visión dinámicos, eliminando campos de entrada manual y sincronizando el catálogo con la API Key activa.

## Impact

- **Microservicio de IA (`ai-service`):**
  - Actualización de `ai-service/api/v1/admin.py` en el endpoint `/openrouter-catalog` para consultar ambos endpoints de OpenRouter con autenticación Bearer y refresco forzado.
  - Robustecimiento del endpoint `/probe-embedding` para detectar dimensiones de la lista ampliada de modelos de embeddings.
- **Servicio y API Frontend:**
  - Actualización de `frontend/src/pages/api/admin/config-ia.ts` para propagar el parámetro `force_refresh`.
  - Actualización de `frontend/src/services/ai/AdminIaService.ts` y tipos en `frontend/src/core/types/database.types.ts`.
- **Componentes React:**
  - Refactorización de `frontend/src/components/ia/admin/LlmCatalogSection.tsx` (solución al bug del contador y modelos fantasma).
  - Refactorización de `frontend/src/components/ia/admin/EmbeddingSection.tsx` (catálogo dinámico de embeddings y eliminación de input de texto manual).
  - Refactorización de `frontend/src/components/ia/admin/VlmSection.tsx` (catálogo dinámico de modelos de visión y eliminación de input de texto manual).
  - Adaptación de `frontend/src/components/ia/admin/ConfiguracionIaView.tsx` para coordinar el estado de catálogo unificado y refresco.
