# Tareas de Implementación: `student-views-filters`

## Fase 1: Implementación de Filtros en Vistas Estudiantiles (`feature-developer`)

- [x] **1.1 Filtro por período en `StudentCoursesView.tsx`** (`feature-developer`)
  - Importar `comparePeriods` desde `@core/utils/period`.
  - Calcular `availablePeriods` con `useMemo` ordenados descendentemente (`comparePeriods(b, a)`).
  - Agregar estado `selectedPeriod` (`'TODOS'` por defecto) y control `<select>` accesible junto al buscador existente (mostrando los controles cuando `courses.length > 0`).
  - Combinar `selectedPeriod` y `searchQuery` en `filteredCourses`, actualizar `usePagination(filteredCourses, 6, [searchQuery, selectedPeriod])` y ofrecer botón para limpiar filtros en el estado vacío sin coincidencias.

- [x] **1.2 Buscador y filtro por tipo en `RecentEvaluationsList.tsx`** (`feature-developer`)
  - Agregar estados `searchQuery` y `selectedType` (`'TODOS' | TipoEvaluacion`).
  - Renderizar barra de búsqueda (por título de evaluación, nombre o código de curso) y selector de tipo de evaluación cuando `visibleRecentItems.length > 0`.
  - Pasar `[searchQuery, selectedType]` como `resetDeps` a `usePagination(filteredRecentItems, 4, ...)` e incluir estado vacío específico cuando el filtro no arroja resultados.

- [x] **1.3 Buscador y filtro por tipo en `StudentCourseDetailView.tsx`** (`feature-developer`)
  - Agregar estados `searchQuery` y `selectedType` (`'TODOS' | TipoEvaluacion`).
  - Renderizar buscador de título y selector de tipo cuando `visibleEvaluaciones.length > 0`.
  - Filtrar `visibleEvaluaciones` manteniendo solo evaluaciones `VISIBLE` coincidentes, actualizar `usePagination(filteredEvaluaciones, 5, [courseId, searchQuery, selectedType])` y renderizar estado vacío de filtros con botón de limpieza.

- [x] **1.4 Filtro por tipo de material en `EvaluationAccessGuard.tsx`** (`feature-developer`)
  - Agregar estado `selectedFileType` (`'TODOS' | TipoDocumentoAcademico`).
  - Renderizar controles de filtro (`Todos`, `Documento`, `Instrumento`, `Apoyo`) exclusivamente en la cabecera de la sección `"Materiales Complementarios y de Apoyo"` cuando `secondaryFiles.length > 0`.
  - Aplicar el filtro únicamente a `filteredSecondaryFiles` (manteniendo intactas las 2 *Hero Cards* `officialDoc` y `officialInst`), actualizar `usePagination(filteredSecondaryFiles, 5, [evaluacion.id, selectedFileType])` y mostrar estado vacío cuando una categoría secundaria no tenga archivos.

## Fase 2: Pruebas Automatizadas (`qa-tester`)

- [x] **2.1 Pruebas unitarias / de componente para filtros y reseteo de paginación** (`qa-tester`)
  - Agregar o ampliar pruebas en `frontend/src/test/` verificando:
    - Ordenamiento descendente de períodos con `comparePeriods` y filtrado en `StudentCoursesView`.
    - Filtrado combinado por texto y `TipoEvaluacion` con reseteo a página 1 en `RecentEvaluationsList` y `StudentCourseDetailView`.
    - Filtrado exclusivo de `secondaryFiles` en `EvaluationAccessGuard` preservando intactas las 2 *Hero Cards* y reseteando `secondaryPagination`.

## Fase 3: Verificación Técnica Obligatoria (`qa-tester` / `feature-developer`)

- [x] **3.1 Ejecutar suite de pruebas unitarias** (`qa-tester`)
  - Ejecutar `pnpm --filter frontend test:run` y confirmar que todas las pruebas pasan sin errores ni regresiones.

- [x] **3.2 Ejecutar build de producción y detector de diseño** (`feature-developer`)
  - Ejecutar `pnpm --filter frontend build` para validar compilación TypeScript y bundle Astro.
  - Ejecutar `pnpm run design:detect` y confirmar 0 infracciones de anti-patrones visuales.
