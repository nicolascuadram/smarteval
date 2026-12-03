# Propuesta de Cambio: `remediate-academic-qr-and-metrics`

## 1. Qué y Por Qué

Este cambio consolida la remediación de bugs funcionales, brechas de UX/validación y limpieza de código muerto detectados en la auditoría integral de SmartEval para los dominios académicos, acceso rápido QR, analítica de métricas y control de acceso por ruta/rol.

### Problemas a Resolver
1. **`BUG-02` — Trazabilidad QR incompleta (`?src=qr`):**
   - `EvaluationQrModal.tsx`, `UploadFileModal.tsx`, `FileSettingsModal.tsx` y `plantilla/index.astro` generan o estampan URLs `/e/[id]` sin el parámetro `?src=qr`. Esto impide que `EvaluationAccessGuard` distinga accesos vía QR (`QR_SCAN`) de accesos por enlace directo (`DIRECT_LINK`), distorsionando las métricas de adopción QR.
2. **`BUG-06` — Permisos de ayudantes y registro en evaluaciones ocultas:**
   - En `EvaluationsTable.tsx`, el estado vacío no habilita el CTA interactivo para ayudantes (`ESTUDIANTE` en `tabla_gestor_curso`), mientras que en `StudentAccessManager.tsx` el banner de solo lectura omite o confunde los permisos reales de co-docentes frente a titular/`ADMIN`.
   - En `/c/[id].astro` y `EvaluationAccessGuard.tsx`, un docente titular, gestor (`tabla_gestor_curso`) o `ADMIN` queda bloqueado en cursos restringidos si su correo no figura en `tabla_control_acceso`.
   - En `EvaluationAccessGuard.tsx`, cuando una evaluación está en estado `OCULTO`, se ejecuta `recordAccess` antes de bloquear la vista, contaminando `tabla_acceso` con visitas a material no publicado.
3. **`BUG-07` — Métricas omiten `origen = 'MANUAL'`:**
   - `/api/docente/metricas.ts`, `/api/admin/metricas.ts`, `MetricsService.ts`, `DocenteMetricsView.tsx` y `AdminMetricsView.tsx` solo contabilizan `IA`, `PLANTILLA` y `SUBIDO`, excluyendo `MANUAL` (enlaces externos), por lo que la suma porcentual de orígenes no alcanza el 100%.
4. **`UX-04.3` — Validación estricta `@alumnos.utalca.cl` en nómina de estudiantes:**
   - `StudentAccessService.addAuthorizedEmails` valida correos con una expresión regular genérica (`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`) en lugar de exigir estrictamente el dominio `@alumnos.utalca.cl`, permitiendo el ingreso manual de correos externos o no estudiantiles, inconsistente con `AddStudentsModal.tsx` y la importación CSV.
5. **`UX-05` (parcial) — Controles incompletos en Escáner, Auth y Métricas:**
   - `QrScanner.tsx` calcula `isTorchSupported` pero renderiza siempre el botón Flash aunque el dispositivo/cámara no soporte antorcha.
   - `auth-helpers.ts` (`isAuthorizedForPath`) y `DocenteMetricsView.tsx` (estado vacío sin onboarding guiado cuando el docente no tiene cursos) presentan inconsistencias menores de UX y autorización de ruta raíz `/`.
6. **`TECH-01` (parcial) — Eliminación de código muerto:**
   - Eliminar `EvaluationService.generateSlug` en `frontend/src/services/academic/EvaluationService.ts` (reemplazado por `crypto.randomUUID()`).
   - Eliminar `EvaluationPedagogicalHealth` en `frontend/src/core/types/database.types.ts` (interfaz huérfana sin consumidores).

---

## 2. Capacidades Impactadas

| Capacidad OpenSpec | Tipo de Cambio | Ítems Asociados |
| :--- | :--- | :--- |
| `qr-fast-access` | Refactorización / Corrección | `BUG-02`, `BUG-06`, `UX-05` |
| `evaluation-lifecycle` | Refactorización / Corrección | `BUG-02`, `BUG-06`, `TECH-01` |
| `academic-courses` | Refactorización / Corrección | `BUG-06`, `UX-04.3` |
| `analytics-metrics` | Refactorización / Mejora UX | `BUG-07`, `UX-05` |
| `teacher-cockpit` | Limpieza de Contratos | `TECH-01` |
| `auth-access` | Alineación de Rutas | `UX-05` |

---

## 3. Fuera de Alcance (Out of Scope)

- **Cambios de esquema SQL o políticas RLS:** No se crean ni modifican migraciones en `backend/dev/migrations/`, `backend/dev/schema.sql` ni `backend/dev/rls_policies.sql`.
- **Hardening de seguridad backend/SSR (`SEC-01`..`SEC-07`):** Se aborda en el cambio separado `remediate-security-hardening`.
- **Bugs de IA, rúbricas adaptativas y sistema de diseño (`BUG-01`, `BUG-03`, `BUG-04`, `UX-01`, `UX-02`, `UX-03`):** Se abordan en `remediate-ai-and-design-system`.
- **Gestión de archivos `_raw.pdf`, notificaciones y `TemplateHeader` (`BUG-05`, `UX-04.1`, `UX-04.2`, parte de `UX-05`):** Se abordan en `remediate-files-templates-and-notifications`.
- **CTA de ayudantes en `FilesTable.tsx`:** Cubierto en el dominio `file-management` (`remediate-files-templates-and-notifications`).
- **Deuda técnica diferida (`TECH-02`):** Se mantienen diferidas `DEBT-CRS-01`, `DEBT-CRS-02` (server-side `.range()`), `DEBT-CRS-03`, `DEBT-EVAL-01`, `DEBT-EVAL-02`.
