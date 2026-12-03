# Plan de Tareas: `remediate-academic-qr-and-metrics`

> [!NOTE]
> Ejecutar exclusivamente con **`pnpm`**. No modificar archivos SQL ni políticas RLS (`backend/dev/`). Consultar `DESIGN.md` antes de ajustar cualquier clase o componente visual.

## Paquete 1 — Trazabilidad QR `?src=qr` (`BUG-02`)
- [x] **1.1 (`feature-developer`):** En `frontend/src/components/evaluaciones/EvaluationQrModal.tsx`, generar la URL del QR con `?src=qr` (`getQrUrl`) para `QRCode.toDataURL` y descarga PNG, manteniendo `handleCopyLink` sin `?src=qr` (`DIRECT_LINK`).
- [x] **1.2 (`feature-developer`):** En `frontend/src/components/archivos/UploadFileModal.tsx` (L82) y `frontend/src/components/archivos/FileSettingsModal.tsx` (L103), anexar `?src=qr` a `evalUrl` antes de invocar `uploadPhysicalFile` / `reprocessPdfQr`.
- [x] **1.3 (`feature-developer`):** En `frontend/src/pages/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/plantilla/index.astro` (L86-L88), anexar `?src=qr` a `fullEvalUrl`.

## Paquete 2 — Permisos de Ayudantes, Cursos Restringidos y Guarda `OCULTO` (`BUG-06`)
- [x] **2.1 (`feature-developer`):** En `frontend/src/components/evaluaciones/EvaluationsTable.tsx`, verificar que `canManage` habilite el CTA interactivo en `TableEmptyState` para ayudantes (`ESTUDIANTE` en `tabla_gestor_curso`) además de titulares y co-docentes.
- [x] **2.2 (`feature-developer`):** En `frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx`:
  - Permitir acceso en cursos restringidos si el usuario autenticado es `ADMIN`, docente titular del curso o gestor en `tabla_gestor_curso` (`GestorService.getUserCoursePermissions` o consulta equivalente).
  - Omitir `recordUserAccess` / `StudentService.recordAccess` cuando `evaluacion.estado === 'OCULTO'` (tanto en cursos públicos como restringidos).
- [x] **2.3 (`feature-developer`):** En `frontend/src/pages/c/[id].astro`, conceder acceso y redirigir en cursos restringidos cuando el usuario autenticado sea `ADMIN`, titular del curso (`course.ref_docente === user.id`) o gestor en `tabla_gestor_curso`, antes de evaluar `StudentAccessService.checkAccess`.
- [x] **2.4 (`feature-developer`):** En `frontend/src/components/estudiantes/StudentAccessManager.tsx` (L163-L171), corregir el texto del banner de solo lectura para indicar que solo el Docente Titular o Administrador puede modificar la lista blanca de estudiantes autorizados.

## Paquete 3 — Métricas `MANUAL` y Onboarding (`BUG-07`, `UX-05`)
- [x] **3.1 (`feature-developer`):** Actualizar `OrigenDocumentosStats` en `frontend/src/services/metrics/MetricsService.ts`, `frontend/src/pages/api/docente/metricas.ts` y `frontend/src/pages/api/admin/metricas.ts` para incluir `manuales` (`origen === 'MANUAL'`) y `porcentajeManuales` sobre `totalMateriales`.
- [x] **3.2 (`feature-developer`):** Actualizar `frontend/src/components/metricas/DocenteMetricsView.tsx` y `frontend/src/components/metricas/AdminMetricsView.tsx` para renderizar la categoría `"Enlaces externos"` (`manuales` / `porcentajeManuales%`) en la barra segmentada y tarjetas de origen.
- [x] **3.3 (`feature-developer`):** En `frontend/src/components/metricas/DocenteMetricsView.tsx`, agregar un bloque de onboarding guiado con CTA hacia `/docente` cuando `metrics.kpis.totalCursos === 0` (`UX-05`).

## Paquete 4 — Validación `@alumnos.utalca.cl`, Escáner Flash, Auth y Limpieza (`UX-04.3`, `UX-05`, `TECH-01`)
- [x] **4.1 (`feature-developer`):** En `frontend/src/services/academic/StudentAccessService.ts` (`addAuthorizedEmails`) y `frontend/src/components/estudiantes/AddStudentsModal.tsx`, exigir estrictamente `/^[a-zA-Z0-9._%+-]+@alumnos\.utalca\.cl$/i` en el alta manual, alineado con la importación CSV.
- [x] **4.2 (`feature-developer`):** En `frontend/src/components/escaner/QrScanner.tsx` (L288-L306), ocultar o deshabilitar el botón de Flash cuando `!isTorchSupported`.
- [x] **4.3 (`feature-developer`):** En `frontend/src/core/utils/auth-helpers.ts` (`isAuthorizedForPath`), retornar `false` para `pathname === '/' || pathname === ''` en cualquier usuario autenticado (`ADMIN`, `DOCENTE`, `ESTUDIANTE`) manteniendo coherencia con `INV-AUTH-06`.
- [x] **4.4 (`feature-developer`):** Eliminar `private static generateSlug` en `frontend/src/services/academic/EvaluationService.ts` y `export interface EvaluationPedagogicalHealth` en `frontend/src/core/types/database.types.ts` (`TECH-01`).

## Paquete 5 — Verificación y Pruebas (`qa-tester`)
- [x] **5.1 (`qa-tester`):** Actualizar/agregar pruebas unitarias en Vitest (`frontend/src/test/`) cubriendo:
  - `OrigenDocumentosStats` con `manuales` y suma de porcentajes en `MetricsService.test.ts`.
  - Rechazo de correos no `@alumnos.utalca.cl` en `StudentAccessService.addAuthorizedEmails`.
  - `isAuthorizedForPath('/', rol)` para los 3 roles en `auth-helpers`.
  - Omisión de `StudentService.recordAccess` cuando `evaluacion.estado === 'OCULTO'` en `EvaluationAccessGuard`.
- [x] **5.2 (`qa-tester`):** Ejecutar la suite de pruebas unitarias:
  ```bash
  pnpm --filter frontend test
  ```
- [x] **5.3 (`qa-tester`):** Ejecutar compilación completa de producción Astro + verificación de diseño:
  ```bash
  pnpm --filter frontend build
  pnpm run design:detect
  ```
- [x] **5.4 (`qa-tester`):** Validar coherencia de la especificación OpenSpec ejecutando `pnpm openspec validate remediate-academic-qr-and-metrics` (si está disponible en CLI).
