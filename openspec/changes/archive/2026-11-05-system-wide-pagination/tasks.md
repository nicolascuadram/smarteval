# Tasks: system-wide-pagination

## 1. Fundamentos y Componentes de Paginación (`design-system`)

- [x] 1.1 Implementar el hook `usePagination<T>` en `frontend/src/core/hooks/usePagination.ts` gestionando páginas, partición y reseteo reactivo, y verificar con su suite unitaria en `frontend/src/test/usePagination.test.ts`.
- [x] 1.2 Extender `TableFooter` en `frontend/src/components/ui/Table.tsx` para soportar paginación interactiva accesible con `ChevronLeftIcon` y `ChevronRightIcon`.
- [x] 1.3 Crear el componente `ListPagination` en `frontend/src/components/ui/ListPagination.tsx` para cuadrículas y listados, y verificar su renderizado accesible en `frontend/src/test/ListPagination.test.tsx`.

## 2. Paginación en Vistas Docente (`teacher-cockpit` & `evaluation-lifecycle` & `file-management`)

- [x] 2.1 Integrar `usePagination` (6 cards/pág) y `ListPagination` en las tarjetas de cursos del semestre actual en `frontend/src/components/docente/DocenteInicioView.tsx`.
- [x] 2.2 Integrar `usePagination` (6 cards/pág) y `ListPagination` en la cuadrícula de asignaturas en `frontend/src/components/cursos/CoursesList.tsx`.
- [x] 2.3 Integrar `usePagination` (4 cards/pág) y `ListPagination` en las tarjetas de evaluaciones visibles en `frontend/src/components/cursos/CursoInicioView.tsx`.
- [x] 2.4 Integrar `usePagination` (6 cards/pág) y `ListPagination` en los materiales de apoyo en `frontend/src/components/evaluaciones/EvaluacionInicioView.tsx`.
- [x] 2.5 Integrar `usePagination` (10 filas/pág) y controles interactivos en `TableFooter` dentro de `frontend/src/components/evaluaciones/EvaluationsTable.tsx`.
- [x] 2.6 Integrar `usePagination` (10 filas/pág) y controles interactivos en `TableFooter` dentro de `frontend/src/components/archivos/FilesTable.tsx`.

## 3. Paginación en Vistas Estudiante (`academic-courses` & `evaluation-lifecycle` & `notification-center`)

- [x] 3.1 Integrar `usePagination` (4 cards/pág) y `ListPagination` en las tarjetas de acceso rápido en `frontend/src/components/evaluaciones/RecentEvaluationsList.tsx`.
- [x] 3.2 Integrar `usePagination` (6 cards/pág) y `ListPagination` en las tarjetas de asignaturas en `frontend/src/components/cursos/StudentCoursesView.tsx`.
- [x] 3.3 Integrar `usePagination` (5 cards/pág) y `ListPagination` en el listado de evaluaciones en `frontend/src/components/cursos/StudentCourseDetailView.tsx`.
- [x] 3.4 Integrar `usePagination` (5 cards/pág) y `ListPagination` en los materiales complementarios y de apoyo en `frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx`.
- [x] 3.5 Integrar `usePagination` (8 notificaciones/pág) y `ListPagination` en la bandeja estudiantil en `frontend/src/components/notificaciones/StudentNotificationsView.tsx`.

## 4. Paginación en Notificaciones Docente, Equipo y Administración (`notification-center`, `academic-courses`, `system-admin`)

- [x] 4.1 Integrar `usePagination` (8 notificaciones/pág) y `ListPagination` en la bandeja docente en `frontend/src/components/notificaciones/DocenteNotificationsView.tsx`.
- [x] 4.2 Integrar `usePagination` (10 filas/pág) y controles interactivos en `TableFooter` en `frontend/src/components/estudiantes/StudentAccessManager.tsx`.
- [x] 4.3 Integrar `usePagination` (10 filas/pág) y controles interactivos en `TableFooter` en `frontend/src/components/admin/DocentesList.tsx`.

## 5. Verificación de Calidad, Tipos y Diseño

- [x] 5.1 Ejecutar suite completa de tests unitarios de frontend con `pnpm --dir frontend test` asegurando 100% de pruebas pasadas.
- [x] 5.2 Comprobar compilación de tipos TypeScript con `pnpm --dir frontend exec tsc --noEmit` asegurando cero errores.
- [x] 5.3 Ejecutar detector de diseño Impeccable con `pnpm run design:detect` asegurando cero anti-patrones visuales.

