# Propuesta: Filtros y Buscadores en Vistas Estudiantiles (`student-views-filters`)

## Why
Actualmente las vistas del portal estudiantil presentan limitaciones de exploración cuando el alumno acumula múltiples asignaturas, evaluaciones recientes o materiales complementarios:
- [`StudentCoursesView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/StudentCoursesView.tsx) solo posee buscador de texto, sin permitir filtrar por semestre/período académico.
- [`RecentEvaluationsList.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/RecentEvaluationsList.tsx) y [`StudentCourseDetailView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/StudentCourseDetailView.tsx) carecen de buscador de texto y de filtro por tipo de evaluación (`PRUEBA`, `LABORATORIO`, `TAREA`, `PROYECTO`, `QUIZ`, `OTRO`).
- [`EvaluationAccessGuard.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx) no permite filtrar el listado inferior de materiales complementarios (`secondaryFiles`) por tipo de documento (`DOCUMENTO`, `INSTRUMENTO`, `APOYO`).

Incorporar filtros locales consistentes con reseteo automático de paginación mejora la usabilidad en aula y reduce el tiempo de búsqueda sin sobrecargar el backend.

## What Changes
- **Filtro por período en cursos del estudiante ([`StudentCoursesView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/StudentCoursesView.tsx)):**
  - Extraer los períodos únicos disponibles de `courses` y ordenarlos de más reciente a más antiguo usando `comparePeriods` de [`period.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/period.ts).
  - Agregar selector de período (`'TODOS'` por defecto) combinado con `searchQuery` y pasar `[searchQuery, selectedPeriod]` como `resetDeps` a `usePagination`.
- **Buscador y filtro por tipo en evaluaciones recientes ([`RecentEvaluationsList.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/RecentEvaluationsList.tsx)):**
  - Agregar campo de búsqueda por título de evaluación, nombre o código de asignatura, junto a selector/chips de tipo (`'TODOS' | TipoEvaluacion`).
  - Mostrar estado vacío específico cuando los filtros no arrojan coincidencias (con acción para limpiar filtros) y pasar `[searchQuery, selectedType]` a `usePagination`.
- **Buscador y filtro por tipo en detalle de curso estudiantil ([`StudentCourseDetailView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/StudentCourseDetailView.tsx)):**
  - Agregar buscador por título de evaluación y selector/chips de tipo (`'TODOS' | TipoEvaluacion`) sobre `visibleEvaluaciones`.
  - Mostrar estado vacío específico ante filtros sin resultados y pasar `[courseId, searchQuery, selectedType]` a `usePagination`.
- **Filtro por categoría en materiales complementarios ([`EvaluationAccessGuard.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx)):**
  - Agregar filtro por tipo de documento (`'TODOS' | 'DOCUMENTO' | 'INSTRUMENTO' | 'APOYO'`) aplicado **exclusivamente** sobre `secondaryFiles`, manteniendo intactas las 2 *Hero Cards* oficiales superiores (`officialDoc` y `officialInst`).
  - Pasar `[evaluacion.id, selectedFileType]` como `resetDeps` a `usePagination(filteredSecondaryFiles, 5, ...)`.

## Capabilities
- `academic-courses`: Filtro por período académico ordenado con `comparePeriods` y reseteo de paginación en `StudentCoursesView.tsx`.
- `evaluation-lifecycle`: Buscador de texto y filtro por `TipoEvaluacion` en `RecentEvaluationsList.tsx` y `StudentCourseDetailView.tsx` con reseteo de paginación.
- `file-management`: Filtro por `TipoDocumentoAcademico` exclusivamente sobre `secondaryFiles` en `EvaluationAccessGuard.tsx`, preservando intactas las 2 *Hero Cards* y reseteando paginación.

## Out of Scope
- Cambios en el esquema de base de datos PostgreSQL, migraciones SQL o políticas RLS.
- Implementación de filtrado o paginación *server-side* en `StudentService.ts`, `EvaluationService.ts`, `FileService.ts` o rutas BFF.
- Filtrado, ocultamiento o reubicación de las 2 *Hero Cards* oficiales (`officialDoc` y `officialInst`) en `EvaluationAccessGuard.tsx`.
- Rediseño visual del banner de ayudante en `StudentCourseDetailView.tsx` (gestionado en el cambio independiente `fix-helper-banner-theme`).
