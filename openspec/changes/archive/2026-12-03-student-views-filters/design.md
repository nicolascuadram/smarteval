# Diseño Técnico: Filtros y Buscadores en Vistas Estudiantiles (`student-views-filters`)

## 1. Arquitectura de Filtrado y Paginación en Cliente

Todas las vistas estudiantiles reciben sus colecciones ya autorizadas desde Supabase/BFF mediante `StudentService` y `FileService`. El filtrado y la paginación se ejecutan de forma determinista y reactiva en memoria dentro de cada componente React, aprovechando el parámetro `resetDeps` de [`usePagination`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/hooks/usePagination.ts) para devolver `currentPage` a `1` sin alterar el scroll (`CLS ~ 0`).

```mermaid
flowchart TD
    Data["Colección autorizada en memoria\n(courses / visibleRecentItems / visibleEvaluaciones / secondaryFiles)"] --> FilterSearch["Filtro de texto\n(searchQuery: título, nombre o código)"]
    FilterSearch --> FilterCategory["Filtro categórico / temporal\n(selectedPeriod | selectedType | selectedFileType)"]
    FilterCategory --> CheckEmpty{"¿filteredItems.length === 0?"}
    CheckEmpty -- "Sí (con datos base > 0)" --> EmptyState["Estado vacío contextual\n+ Botón 'Limpiar filtros'"]
    CheckEmpty -- "No" --> Paginate["usePagination(filteredItems, pageSize, resetDeps)"]
    Paginate --> RenderItems["Renderizar paginatedItems"]
    Paginate --> ListPag["ListPagination\n(sin window.scrollTo)"]
```

### Aislamiento de Hero Cards en `EvaluationAccessGuard.tsx`

```mermaid
flowchart LR
    Visible["visibleFiles (archivos VISIBLE o PROGRAMADO vencido)"] --> HeroDoc["officialDoc\n(HeroFileCard DOCUMENTO)"]
    Visible --> HeroInst["officialInst\n(HeroFileCard INSTRUMENTO)"]
    Visible --> Secondary["secondaryFiles\n(excluye officialDoc y officialInst)"]
    Secondary --> FileTypeFilter["Filtro selectedFileType\n('TODOS' | 'DOCUMENTO' | 'INSTRUMENTO' | 'APOYO')"]
    FileTypeFilter --> SecPag["usePagination(filteredSecondaryFiles, 5, [evaluacion.id, selectedFileType])"]
```

## 2. Contratos de Estado y Tipos (TypeScript)

### A. `StudentCoursesView.tsx`
- **Estado nuevo:** `const [selectedPeriod, setSelectedPeriod] = useState<string>('TODOS');`
- **Opciones disponibles:** Derivadas con `useMemo` desde `courses.map(c => c.periodo)`, desduplicadas y ordenadas descendentemente mediante `comparePeriods(b, a)` de [`period.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/period.ts).
- **Predicado de filtrado:**
  - Coincidencia de período: `selectedPeriod === 'TODOS' || c.periodo === selectedPeriod`.
  - Coincidencia de texto: `c.nombre`, `c.codigo` o `c.docente?.nombre_completo`.
- **Paginación:** `usePagination(filteredCourses, 6, [searchQuery, selectedPeriod])`.

### B. `RecentEvaluationsList.tsx`
- **Estado nuevo:**
  - `const [searchQuery, setSearchQuery] = useState<string>('');`
  - `const [selectedType, setSelectedType] = useState<'TODOS' | TipoEvaluacion>('TODOS');`
- **Predicado de filtrado sobre `visibleRecentItems`:**
  - Coincidencia de tipo: `selectedType === 'TODOS' || item.evaluacion.tipo === selectedType`.
  - Coincidencia de texto: `item.evaluacion.titulo`, `curso?.nombre` o `curso?.codigo`.
- **Paginación:** `usePagination(filteredRecentItems, 4, [searchQuery, selectedType])`.

### C. `StudentCourseDetailView.tsx`
- **Estado nuevo:**
  - `const [searchQuery, setSearchQuery] = useState<string>('');`
  - `const [selectedType, setSelectedType] = useState<'TODOS' | TipoEvaluacion>('TODOS');`
- **Predicado de filtrado sobre `visibleEvaluaciones`:**
  - Coincidencia de tipo: `selectedType === 'TODOS' || ev.tipo === selectedType`.
  - Coincidencia de texto: `ev.titulo`.
- **Paginación:** `usePagination(filteredEvaluaciones, 5, [courseId, searchQuery, selectedType])`.

### D. `EvaluationAccessGuard.tsx`
- **Estado nuevo:** `const [selectedFileType, setSelectedFileType] = useState<'TODOS' | TipoDocumentoAcademico>('TODOS');`
- **Alcance exclusivo:** Se aplica **solo** sobre `secondaryFiles` (`filteredSecondaryFiles = selectedFileType === 'TODOS' ? secondaryFiles : secondaryFiles.filter(f => f.tipo_documento === selectedFileType)`).
- **Invariante visual:** `officialDoc` y `officialInst` se calculan antes desde `visibleFiles` y se renderizan intactos en sus `HeroFileCard` superiores independientemente de `selectedFileType`.
- **Paginación:** `usePagination(filteredSecondaryFiles, 5, [evaluacion.id, selectedFileType])`.

### Lineamientos UI/UX (`DESIGN.md` / Impeccable)
- Todos los inputs, selects y botones de filtro deben usar tokens semánticos (`bg-surface`, `border-border`, `text-heading`, `text-neutral`, `focus:ring-primary/40`, `focus:border-primary`), áreas táctiles mínimas (`min-h-[44px]` en móvil o `min-h-[36px]`/`38px` en escritorio según contexto) y cero anti-patrones detectables por `pnpm run design:detect`.

## 3. Análisis de Impacto en RLS y Esquema de Base de Datos

- **Impacto en esquema (`backend/dev/schema.sql`):** **Nulo.** No se añaden ni modifican tablas, columnas, índices o funciones RPC.
- **Impacto en políticas RLS (`backend/dev/rls_policies.sql`):** **Nulo.** El filtrado ocurre exclusivamente en memoria sobre los registros que el usuario ya está autorizado a consultar según las políticas vigentes de `tabla_curso`, `tabla_evaluacion`, `tabla_archivo`, `tabla_acceso` y `tabla_control_acceso`.
