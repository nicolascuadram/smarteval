# Tasks: Vistas de Inicio del Docente y Repositorio Destacado

## 1. Base de Datos y Modelos de Persistencia (Rol: `feature-developer`)

- [x] 1.1 Crear migración `backend/dev/migrations/018_archivo_destacado_y_acceso_curso.sql` agregando la columna `es_destacado` con índice único parcial en `tabla_archivo`, y adaptando `tabla_acceso` para admitir `ref_curso` opcional.
- [x] 1.2 Sincronizar esquemas maestros en `backend/dev/schema.sql` y `backend/dev/rls_policies.sql`, verificando que las nuevas columnas e índices queden fielmente reflejados para entornos limpios.
- [x] 1.3 Actualizar contratos de dominio TypeScript en `frontend/src/types/database.types.ts` incorporando `es_destacado` en `Archivo`, `ref_curso` en `AccesoRecord` y los tipos `CourseHealthMetrics` y `EvaluationPedagogicalHealth`.

## 2. Servicios y Utilidades del Dominio Académico (Rol: `feature-developer`)

- [x] 2.1 Implementar utilidad de períodos canónicos `getAvailablePeriods()` en `frontend/src/utils/period.ts` con cobertura de pruebas unitarias verificando formato `YYYY-S` y orden cronológico.
- [x] 2.2 Actualizar `FileService` con métodos `setFeaturedFile(fileId, evalId, tipoDoc)` y `getFeaturedFiles(evalId)` para alternar atómicamente el documento e instrumento destacados.
- [x] 2.3 Actualizar `StudentAccessService` y `StudentService` para soportar el registro de accesos a nivel de curso (`recordCourseAccess`) distinguiendo escaneo QR de enlaces directos.

## 3. Estandarización de Formularios de Cursos y QR de Curso (Rol: `feature-developer`)

- [x] 3.1 Actualizar `CreateCourseModal.tsx` y `EditCourseModal.tsx` sustituyendo el campo de texto libre `periodo` por un `<select>` alimentado con `getAvailablePeriods()`, preservando valores históricos existentes.
- [x] 3.2 Construir componente `CourseQrModal.tsx` con opciones para previsualizar, proyectar en pantalla completa y descargar el código QR vectorial del curso.
- [x] 3.3 Crear página SSR de resolución de acceso a curso en `frontend/src/pages/c/[id].astro`, resolviendo visibilidad pública o membresía en lista blanca y auditando el ingreso.

## 4. Vistas de Inicio del Docente y Navegación del Sidebar (Rol: `feature-developer`)

- [x] 4.1 Actualizar `DocenteSidebar.tsx` apuntando las pestañas "Inicio" a las rutas base canónicas (`/docente`, `/docente/curso/[id_curso]`, `/docente/curso/[id_curso]/evaluacion/[id_evaluacion]`) y ajustando el enlace de archivos a `.../archivos`.
- [x] 4.2 Reorganizar páginas Astro creando `frontend/src/pages/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/archivos/index.astro` para renderizar `FilesTable`.
- [x] 4.3 Construir componente `DocenteInicioView.tsx` y página `frontend/src/pages/docente/index.astro` con período activo, cursos recientes ordenados por período descendente y estado vacío proactivo con modal de creación.
- [x] 4.4 Construir componente `CursoInicioView.tsx` y página `frontend/src/pages/docente/curso/[id_curso]/index.astro` con métricas de evaluaciones visibles, desglose de accesos QR vs. directo, alertas proactivas de salud pedagógica y gatillo de QR de curso.
- [x] 4.5 Construir componente `EvaluacionInicioView.tsx` y página `frontend/src/pages/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/index.astro` con Hero Cards para Documento Oficial e Instrumento Oficial, alerta motivacional de rúbrica, contador de materiales de apoyo y atajos a Plantillas e IA.

## 5. Hero Cards en Repositorio Estudiantil y Gestión de Destacados (Rol: `feature-developer`)

- [x] 5.1 Crear componente `HeroFileCard.tsx` y actualizar `EvaluationAccessGuard.tsx` en `/e/[id]` para mostrar de forma prominente el Documento Oficial y el Instrumento Oficial destacados antes de los materiales de apoyo.
- [x] 5.2 Incorporar acción y badge para alternar `es_destacado` en `FilesTable.tsx` / `FileItem.tsx` permitiendo al docente designar los materiales oficiales de forma directa.

## 6. Verificación de Calidad, Diseño y Pruebas (Roles: `qa-tester` y `ui-ux-auditor`)

- [x] 6.1 Ejecutar validación de tipos TypeScript y suite de pruebas unitarias (`pnpm --dir frontend exec tsc --noEmit` y `pnpm --dir frontend test`), verificando que no existan errores ni regresiones.
- [x] 6.2 Ejecutar detector visual Impeccable (`pnpm run design:detect`) asegurando cumplimiento estricto de tokens de color (#004AC6), bordes y ausencia de anti-patrones visuales.

## Workflow follow-up

- Validar la especificación con `pnpm openspec validate vistas-inicio-docente`.
- Presentar el plan al usuario para su aprobación antes de iniciar la implementación mediante subagentes.
