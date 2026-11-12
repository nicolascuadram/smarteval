# Design: Refactorización de la Selección de Modelos de IA en Configuración del Administrador

## Context

En SmartEval, la configuración de Inteligencia Artificial se gestiona mediante el Singleton `tabla_configuracion_ia` (id=1). La vista `/admin/configuracion-ia` permite al administrador:
1. Validar la API Key de OpenRouter.
2. Definir los modelos generativos (LLMs) disponibles para docentes y el modelo por defecto.
3. Configurar el modelo de embeddings para la ingestión RAG y la dimensión vectorial de PostgreSQL (`pgvector`).
4. Seleccionar el modelo de visión computacional (VLM) para transcribir material visual pedagógico.

Para los detalles motivacionales y problemas identificados, ver `proposal.md`.

## Goals / Non-Goals

**Goals:**
- **Catálogo Unificado Autenticado:** Actualizar el microservicio `ai-service` para consultar en paralelo `/api/v1/models` y `/api/v1/embeddings/models` inyectando la clave `Authorization: Bearer <api_key>` y soportando `force_refresh=true`.
- **Corrección Definitiva del Bug de Conteo LLM:** Renderizar los modelos habilitados directamente desde `availableModels`, garantizando coincidencia 1:1 entre el contador `(N)` y las filas mostradas, marcando advertencias en modelos desactualizados.
- **Selección Dinámica de Embeddings:** Reemplazar los 3 presets estáticos por un listado dinámico filtrable (todos / gratuitos), eliminando el campo de texto manual de ID.
- **Preservación de Migración Dimensional:** Mantener intacto el flujo de sonda dimensional y la ejecución RPC de `cambiar_dimension_embeddings` ante discrepancias dimensionales.
- **Selección Dinámica de VLM:** Reemplazar los 2 presets fijos por un listado dinámico de modelos de visión, eliminando el campo de texto manual de ID.
- **Diseño Ergonómico Impeccable:** Estilos consistentes con `DESIGN.md` (azul UTalca `#004AC6`, bordes limpios, estados activos y badges informativos).

**Non-Goals:**
- Modificar el esquema de base de datos de `tabla_configuracion_ia` ni `tabla_vector`.
- Alterar la lógica interna de chunking, generación de rúbricas o indexación vectorial en el servicio RAG.

## Decisions

### 1. Consulta Concurrente de Modelos en `ai-service`
- **Decisión:** En `ai-service/api/v1/admin.py`, el endpoint `GET /openrouter-catalog` utilizará `asyncio.gather` con `httpx.AsyncClient` para consultar simultáneamente:
  - `https://openrouter.ai/api/v1/models` (para LLMs y VLMs)
  - `https://openrouter.ai/api/v1/embeddings/models` (para Embeddings)
- **Cabeceras:** Si existe una API Key activa configurada en el sistema, se adjuntará `Authorization: Bearer <api_key>`.
- **Refresco Forzado:** El endpoint aceptará el parámetro `force_refresh: bool = False`. Si es `true`, invalidará la caché `_catalog_cache` antes de consultar.
- **Alternativas consideradas:** Mantener llamadas separadas desde el frontend. Se descartó porque sobrecargaría el frontend con múltiples roundtrips y lógica de agregación que pertenece al microservicio.

### 2. Clasificación Unificada de Modelos
Cada modelo devuelto por el backend contendrá las siguientes banderas discriminatorias:
- `is_embedding`: `True` si proviene de `/embeddings/models` o su arquitectura especifica `embeddings`.
- `is_vision`: `True` si `'image'` está presente en `input_modalities`.
- `is_free`: `True` si su precio de prompt y completion es `0.0` o incluye el sufijo `:free`.
- `context_length`: Tamaño de contexto en tokens.
- `pricing`: Tarifas de prompt y completion.

### 3. Saneamiento y Presentación de Modelos Habilitados (Bugfix)
- **Decisión:** En `LlmCatalogSection.tsx`, cuando la pestaña seleccionada sea `"enabled"`, la lista a renderizar iterará sobre `availableModels`:
  - Para cada modelo habilitado, se busca su correspondencia en `catalog`. Si existe, se enriquece su información (contexto, descripción actualizada).
  - Si no existe en el catálogo activo (modelo descontinuado o id modificado), se renderiza con un badge `No encontrado en OpenRouter` y el botón de acción para deshabilitarlo.
  - El contador del botón `Habilitados ({availableModels.length})` coincide exactamente con la cantidad de elementos en pantalla.
- **Alternativas consideradas:** Filtrar silenciosamente los modelos que no están en el catálogo. Se descartó porque causaba precisamente el bug reportado (5 en contador pero solo 2 visibles) y dejaba al administrador sin control para remover los modelos obsoletos.

### 4. Eliminación de Inputs de Texto Manuales en Embeddings y VLM
- **Decisión:** Se eliminan los elementos `<input id="embedding-model">` y `<input id="vlm-model">`.
- La selección se realiza haciendo clic directamente sobre la tarjeta o fila del modelo en la grilla interactiva.
- Para Embeddings: al hacer clic en un modelo de embedding, se actualiza el estado `embeddingModel` y se activa automáticamente la sonda dimensional (`handleProbe(model.id)`) para verificar compatibilidad inmediata con `currentDbDimension`. Si requiere ajuste, se presenta la alerta y el botón de migración dimensional existente.

### Diagrama de Flujo Arquitectónico

```mermaid
flowchart TD
    subgraph Frontend["Frontend (Configuración IA Admin)"]
        UI["ConfiguracionIaView"]
        BTN["Actualizar Catálogo (force_refresh=true)"]
        TAB_LLM["LlmCatalogSection (LLMs)"]
        TAB_EMB["EmbeddingSection (Embeddings Dinámicos)"]
        TAB_VLM["VlmSection (VLMs Dinámicos)"]
    end

    subgraph Backend["AI Service (FastAPI)"]
        API["GET /api/v1/admin/openrouter-catalog"]
        AUTH_HDR["Inyectar Authorization: Bearer <key>"]
    end

    subgraph OpenRouter["OpenRouter API"]
        OR_MODELS["GET /api/v1/models (LLMs + Vision)"]
        OR_EMB["GET /api/v1/embeddings/models (Embeddings)"]
    end

    subgraph Database["PostgreSQL / Supabase"]
        CFG_DB["tabla_configuracion_ia"]
        RPC_MIG["RPC cambiar_dimension_embeddings"]
    end

    BTN -->|Refresco forzado| API
    API --> AUTH_HDR
    AUTH_HDR --> OR_MODELS
    AUTH_HDR --> OR_EMB
    OR_MODELS -->|Unificación & Clasificación| API
    OR_EMB -->|Unificación & Clasificación| API
    API --> UI
    UI --> TAB_LLM
    UI --> TAB_EMB
    UI --> TAB_VLM

    TAB_EMB -->|Selección directa + Sonda| RPC_MIG
    UI -->|Guardar Configuración| CFG_DB
```

## Risks / Trade-offs

- **[Risk] Latencia al consultar dos endpoints de OpenRouter en paralelo**  
  → *Mitigación:* Se ejecutan concurrentemente con `asyncio.gather` dentro de un único cliente HTTP asíncrono con timeout de 15 segundos y reutilización de conexiones. La caché de 5 minutos protege las solicitudes subsiguientes.
- **[Risk] Modelos de embeddings sin dimensión conocida en metadatos**  
  → *Mitigación:* Se preserva el registro de dimensiones conocidas (`known_dimensions`) y la sonda dimensional en vivo (`/probe-embedding`) que genera un vector de prueba sintético.
- **[Risk] Volumen de modelos de visión (+300 modelos)**  
  → *Mitigación:* Se implementa un buscador en tiempo real y filtro de modelos gratuitos para que la interfaz se mantenga ágil y responsiva.
