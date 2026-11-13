# Tasks

## 1. Base de Datos y Migración SQL

- [x] 1.1 Crear la migración `backend/dev/migrations/024_support_high_dimensional_embeddings.sql` que reemplace `cambiar_dimension_embeddings(nueva_dimension INT)` eliminando previamente `idx_contexto_embeddings_hnsw` y recreándolo condicionalmente solo si `nueva_dimension <= 2000`.
- [x] 1.2 Sincronizar la función `public.cambiar_dimension_embeddings` en el archivo de esquema maestro `backend/dev/schema.sql` conforme a la Regla 2 del proyecto.

## 2. Microservicio de IA (FastAPI)

- [x] 2.1 Actualizar `MigrateDimensionDTO` en `ai-service/api/v1/admin.py` ampliando la restricción de validación a `ge=128, le=16000` y actualizar el diccionario `known_dimensions` con modelos de alta dimensionalidad comunes en OpenRouter.
- [x] 2.2 Actualizar las pruebas unitarias en `ai-service/tests/test_admin_config.py` para verificar que la validación y el endpoint de migración admitan dimensiones mayores a 2000 (ej. 2048, 4096).

## 3. Verificación Integral y Calidad

- [x] 3.1 Ejecutar la suite completa de pruebas unitarias de frontend (`pnpm --dir frontend test`) y comprobación de tipos TypeScript (`pnpm --dir frontend exec tsc --noEmit`).
- [x] 3.2 Ejecutar el detector de diseño de Impeccable (`pnpm run design:detect`) verificando que no existan violaciones en la interfaz de administración.
