# Tasks: Refactorización de la Selección de Modelos de IA en Configuración del Administrador

## 1. Backend y Catálogo Unificado en AI Service

- [x] 1.1 Actualizar el endpoint `GET /api/v1/admin/openrouter-catalog` en `ai-service/api/v1/admin.py` para consultar en paralelo `https://openrouter.ai/api/v1/models` y `https://openrouter.ai/api/v1/embeddings/models` mediante `asyncio.gather`, inyectando la cabecera `Authorization: Bearer <api_key>` si existe una clave activa, y soportando el parámetro `force_refresh: bool = False` para invalidar la caché.
- [x] 1.2 Extender la clasificación de modelos procesados en `ai-service/api/v1/admin.py` (`is_embedding`, `is_vision`, `is_free`, `context_length`, `pricing`) y enriquecer el diccionario de dimensiones conocidas en `/api/v1/admin/probe-embedding` para los modelos vectoriales comunes de OpenRouter.
- [x] 1.3 Actualizar y ejecutar la suite de pruebas unitarias en `ai-service/tests/test_admin_config.py` validando la consulta paralela autenticada del catálogo, la respuesta ante refresco forzado y la clasificación de modelos.

## 2. Capa de Servicios y API Proxy en Frontend

- [x] 2.1 Actualizar las interfaces de tipado en `frontend/src/core/types/database.types.ts` extendiendo `OpenRouterCatalogModel` con `is_vision`, `pricing` y metadatos complementarios.
- [x] 2.2 Actualizar el endpoint proxy `frontend/src/pages/api/admin/config-ia.ts` y la clase cliente `frontend/src/services/ai/AdminIaService.ts` para propagar el parámetro `force_refresh` hacia `ai-service` al solicitar la actualización del catálogo.

## 3. Componentes React y Experiencia de Usuario (Frontend)

- [x] 3.1 Refactorizar `frontend/src/components/ia/admin/LlmCatalogSection.tsx` para resolver el bug de conteo: en la pestaña "Habilitados", renderizar los elementos directamente desde `availableModels` asegurando coincidencia 1:1 con el contador `Habilitados ({n})`, mostrando una advertencia en modelos que no figuren en el catálogo activo de OpenRouter y permitiendo su deshabilitación.
- [x] 3.2 Refactorizar `frontend/src/components/ia/admin/EmbeddingSection.tsx` para desplegar el catálogo dinámico de modelos de embeddings de OpenRouter (con buscador y filtro de gratuitos), eliminar el campo de texto libre de ID del modelo, implementar la selección directa por clic y conservar la sonda dimensional y el botón de migración dimensional de PostgreSQL (`cambiar_dimension_embeddings`).
- [x] 3.3 Refactorizar `frontend/src/components/ia/admin/VlmSection.tsx` para desplegar el catálogo dinámico de modelos de visión multimodal de OpenRouter (con buscador y filtro de gratuitos), eliminar el campo de texto libre de ID del modelo y permitir la selección directa por clic.
- [x] 3.4 Actualizar `frontend/src/components/ia/admin/ConfiguracionIaView.tsx` para orquestar la obtención compartida del catálogo unificado y asegurar que el botón "Actualizar Catálogo" invoque el refresco con `force_refresh=true`.

## 4. Pruebas y Verificación Integral

- [x] 4.1 Ejecutar la suite de pruebas del frontend con `pnpm --dir frontend test` y verificar que todas las pruebas pasen sin regresiones.
- [x] 4.2 Ejecutar la comprobación estricta de tipos de TypeScript con `pnpm --dir frontend exec tsc --noEmit` garantizando 0 errores de compilación.

## Workflow follow-up

- Presentar la propuesta al usuario para su revisión y confirmación.
- Aplicar las tareas con el subagente correspondiente mediante el flujo `openspec-apply-change`.
- Ejecutar `pnpm openspec archive refactor-seleccion-modelos-ia` tras completar la implementación y verificación.
