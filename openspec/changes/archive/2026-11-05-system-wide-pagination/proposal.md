# Proposal: system-wide-pagination

## Why
A medida que la plataforma SmartEval acumula períodos académicos, cursos, certámenes, archivos de apoyo y notificaciones, las vistas principales presentan listas no paginadas que generan scrolls verticales extensos, sobrecarga visual y degradación de la experiencia de usuario. Es necesario implementar un sistema integral de paginación universal en todas las tablas, cuadrículas de tarjetas y listados de la plataforma, garantizando navegación predecible, estabilidad visual absoluta (cero desplazamientos de scroll al paginar) y respeto estricto al sistema de diseño institucional.

## What Changes
- **Arquitectura de Componentes de Paginación en `design-system`:**
  - Creación del hook reutilizable `usePagination<T>` que gestiona el estado de página actual, cantidad total de páginas, índices de partición (`startIndex`, `endIndex`), ítems paginados y reseteo reactivo a la primera página ante cambios en filtros o términos de búsqueda.
  - Componente de **Paginación Integrada en Tablas** (extensión de `TableFooter` en `@components/ui/Table.tsx`): barra continua acoplada al borde inferior de la tabla (`px-6 py-3.5 bg-surface border-t border-border`), mostrando el resumen "Mostrando X a Y de Z registros" y botones accesibles con `ChevronLeftIcon` y `ChevronRightIcon`.
  - Componente de **Paginación Desacoplada para Cards y Listados** (`ListPagination.tsx` en `@components/ui/ListPagination.tsx`): barra independiente con separación visual superior (`mt-6`), superficie sutil (`bg-surface border border-border rounded-2xl px-5 py-3 shadow-xs`), resumen contextual y controles compactos de navegación.
  - **Invariante de Estabilidad Visual e Inmutabilidad de Scroll:** Queda estrictamente prohibido disparar animaciones de scroll o reubicar la posición de la ventana al cambiar de página. Los controles deben mantener dimensiones fijas táctiles (mínimo 32×32px) y posición predecible para que el usuario pueda alternar páginas con clics sucesivos sin desplazamiento del cursor.

- **Estandarización de Densidad de Elementos por Página:**
  - **Tablas de datos (10 filas/página):**
    - Tabla de Evaluaciones en `/docente/curso/[id_curso]/evaluaciones` (`EvaluationsTable.tsx`).
    - Tabla de Control de Acceso de Estudiantes en `/docente/curso/[id_curso]/estudiantes` (`StudentAccessManager.tsx`).
    - Tabla de Archivos en `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/archivos` (`FilesTable.tsx`).
    - Tabla de Docentes Autorizados en `/admin/docentes` (`DocentesList.tsx`).
  - **Cuadrículas de Cards en 2 o 3 columnas (6 cards/página):**
    - Cards de Cursos del Semestre Actual en `/docente` (`DocenteInicioView.tsx`).
    - Cards de Cursos en `/docente/cursos` (`CoursesList.tsx`).
    - Cards de Materiales de Apoyo y Recursos Complementarios en `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]` (`EvaluacionInicioView.tsx`).
    - Cards de Asignaturas en `/estudiante/cursos` (`StudentCoursesView.tsx`).
  - **Cuadrículas de Cards Compactas (4 cards/página):**
    - Cards de Evaluaciones Visibles en `/docente/curso/[id_curso]` (`CursoInicioView.tsx`).
    - Cards de Acceso Rápido en `/estudiante` (`RecentEvaluationsList.tsx`).
  - **Listados de Evaluaciones y Recursos Estudiantiles (5 cards/página):**
    - Cards de Evaluaciones de la Asignatura en `/estudiante/curso/[id_curso]` (`StudentCourseDetailView.tsx`).
    - Cards de Materiales Complementarios y de Apoyo en `/e/[id_evaluacion]` (`EvaluationAccessGuard.tsx`).
  - **Listados Verticales de Notificaciones (8 notificaciones/página):**
    - Bandeja de Notificaciones Docente en `/docente/notificaciones` (`DocenteNotificationsView.tsx`).
    - Bandeja de Notificaciones Estudiante en `/estudiante/notificaciones` (`StudentNotificationsView.tsx`).

## Capabilities

### Modified Capabilities
- `design-system`: Especificación del estándar de componentes de paginación dual (`TableFooter` interactivo y `ListPagination` desacoplado) y la invariante de inmutabilidad de scroll sin saltos de cursor.
- `teacher-cockpit`: Paginación en el tablero de inicio docente (`/docente`), listado de cursos (`/docente/cursos`), tablero de curso (`/docente/curso/[id]`) y tablero de evaluación (`/docente/curso/[id]/evaluacion/[id]`).
- `evaluation-lifecycle`: Paginación en la tabla de evaluaciones de curso, acceso rápido de estudiantes, detalle de evaluaciones de asignatura y repositorio público `/e/[id]`.
- `file-management`: Paginación interactiva en la tabla de archivos académicos.
- `academic-courses`: Paginación en la tabla de lista blanca de estudiantes y en la nómina de cursos de estudiante.
- `notification-center`: Paginación en las bandejas de notificaciones docente y estudiantil.
- `system-admin`: Paginación en la tabla de nómina docente autorizada.

## Impact
- **Componentes UI compartidos:** Extensión de `@components/ui/Table.tsx` y adición de `@components/ui/ListPagination.tsx` y hook `@core/hooks/usePagination.ts`.
- **Vistas del Docente:** Actualización de 6 componentes clave (`DocenteInicioView`, `CoursesList`, `CursoInicioView`, `EvaluationsTable`, `EvaluacionInicioView`, `FilesTable`).
- **Vistas del Estudiante:** Actualización de 5 componentes (`RecentEvaluationsList`, `StudentCoursesView`, `StudentCourseDetailView`, `EvaluationAccessGuard`, `StudentNotificationsView`).
- **Vistas de Administración:** Actualización de `DocentesList`.
- **Dependencias y estilos:** Cero dependencias externas adicionales; se emplean utilidades nativas de React y tokens semánticos de Tailwind CSS conformes a `DESIGN.md`.
