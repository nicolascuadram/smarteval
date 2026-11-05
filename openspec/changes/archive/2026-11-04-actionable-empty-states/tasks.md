# Tasks

## 1. Fundamentos del Sistema de Diseño (`design-system`)

- [x] 1.1 Modificar la interfaz `TableEmptyStateProps` en `frontend/src/components/ui/Table.tsx` para tipar `description?: React.ReactNode` y verificar que el compilador de TypeScript valide exitosamente con `pnpm --dir frontend exec tsc --noEmit`.

## 2. Disparadores en Módulos Académicos (`academic-courses`)

- [x] 2.1 Modificar el estado vacío en `frontend/src/components/cursos/CoursesList.tsx` incorporando un botón semántico accesible `"Crea tu primer curso"` que active `setIsCreateOpen(true)`.
- [x] 2.2 Incorporar disparadores interactivos en las secciones vacías de Co-Docentes y Ayudantes en `frontend/src/components/cursos/GestoresManager.tsx` para abrir directamente `AddGestorModal` cuando `canManage` sea verdadero.
- [x] 2.3 Actualizar el estado vacío en `frontend/src/components/cursos/CursoInicioView.tsx` incorporando un enlace directo hacia la creación/listado de evaluaciones.

## 3. Disparadores en Evaluaciones y Archivos (`evaluation-lifecycle` & `file-management`)

- [x] 3.1 Actualizar `TableEmptyState` en `frontend/src/components/evaluaciones/EvaluationsTable.tsx` para renderizar el disparador interactivo `"Crea tu primera evaluación"` que invoque `setIsCreateOpen(true)` condicionado a los permisos del docente.
- [x] 3.2 Actualizar `TableEmptyState` en `frontend/src/components/archivos/FilesTable.tsx` para renderizar el disparador interactivo `"sube tu primer archivo o enlace multimedia"` que invoque `setIsUploadOpen(true)` condicionado a los permisos del docente.

## 4. Vistas Complementarias de Cockpit Docente y Administración

- [x] 4.1 Modificar la tarjeta de cursos vacíos del semestre en `frontend/src/components/docente/DocenteInicioView.tsx` para incluir un botón interactivo que active `setIsCreateOpen(true)`.
- [x] 4.2 Actualizar `TableEmptyState` en `frontend/src/components/admin/DocentesList.tsx` para incluir el disparador `"Autoriza al primer docente"` que invoque `setIsCreateOpen(true)`.

## 5. Verificación Integral y Calidad UI/UX

- [x] 5.1 Ejecutar comprobación estática de tipos TypeScript con `pnpm --dir frontend exec tsc --noEmit` y suite de pruebas con `pnpm --dir frontend test`.
- [x] 5.2 Ejecutar el detector estático de anti-patrones Impeccable con `pnpm run design:detect` para verificar la conformidad con `DESIGN.md` y la paleta institucional.
