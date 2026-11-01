# Tasks: Vistas de Inicio del Docente y Repositorio Destacado

## 1. Base de Datos y Modelos de Persistencia (Rol: `feature-developer`)

- [x] 1.1 Crear migración `backend/dev/migrations/018_archivo_destacado.sql` agregando la columna `es_destacado` con índice único parcial en `tabla_archivo` y función RPC atómica `fn_asignar_archivo_destacado`, manteniendo `tabla_acceso` intacta y enfocada exclusivamente en evaluaciones.
- [x] 1.2 Sincronizar esquemas maestros en `backend/dev/schema.sql` y `backend/dev/rls_policies.sql` con DDL idempotente (`ADD COLUMN IF NOT EXISTS`) para soportar reinicializaciones sin fallos.
- [x] 1.3 Implementar script de migraciones incrementales `scripts/migrate.mjs` y registrar comandos `pnpm run db:migrate` y `pnpm run migrate` para aplicar cambios en desarrollo sin pérdida de datos.
- [x] 1.4 Actualizar contratos de dominio TypeScript en `frontend/src/types/database.types.ts` incorporando `es_destacado` en `Archivo` y los tipos `CourseHealthMetrics` y `EvaluationPedagogicalHealth`.

## 2. Servicios y Utilidades del Dominio Académico (Rol: `feature-developer`)

- [x] 2.1 Implementar utilidad de períodos canónicos `getAvailablePeriods()` en `frontend/src/utils/period.ts` con cobertura de pruebas unitarias verificando formato `YYYY-S` y orden cronológico.
- [x] 2.2 Actualizar `FileService` con métodos `setFeaturedFile(fileId, evalId, tipoDoc)` y `getFeaturedFiles(evalId)` para alternar atómicamente el documento e instrumento destacados.
- [x] 2.3 Actualizar `CourseService.getCourseHealthMetrics` totalizando accesos a partir de las evaluaciones del curso, y gestionar el acceso a curso en `/c/[id].astro` mediante redirección autorizada.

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

## 7. Refinamiento en Modales de Generación Asistida con IA (Rol: `feature-developer`)

- [x] 7.1 Retirar botones de sugerencias numéricas prefabricadas en modales de generación de documentos e instrumentos, reemplazándolos por instrucciones conceptuales y placeholders pertinentes.
- [x] 7.2 Filtrar archivos de contexto seleccionables en el modal de generación de instrumentos para admitir exclusivamente archivos de tipo `DOCUMENTO` oficiales.

## 8. Ergonomía en Proyección QR y Tabla de Archivos (Rol: `ui-ux-auditor` y `feature-developer`)

- [x] 8.1 Rediseñar el modo de proyección en aula para `EvaluationQrModal` y `CourseQrModal` en 2 columnas landscape con pasos 1-2-3, ajuste estricto `100vh` sin cortes verticales, alternancia de pantalla completa y soporte de tecla <kbd>ESC</kbd>.
- [x] 8.2 Reestructurar la celda de nombre en `FileRowItem.tsx` en 2 filas (nombre completo con `line-clamp-2` y badges flex-wrap debajo).
- [x] 8.3 Ajustar proporciones de columnas en `FilesTable.tsx` (Nombre al 46%, Acciones al 10%) y descongestionar la columna de acciones conservando únicamente "Editar Plantilla" y "Configuración".
- [x] 8.4 Reubicar controles de alternar material oficial destacado, descarga directa de archivo original y eliminación destructiva en `FileSettingsModal.tsx`.
- [x] 8.5 Habilitar visualización de migas de pan en `/docente` cuando no existan ancestros, renderizando visiblemente "Inicio".

## Workflow follow-up

- Validar la especificación con `pnpm openspec validate vistas-inicio-docente`.
- Presentar el plan al usuario para su aprobación antes de iniciar la implementación mediante subagentes.
