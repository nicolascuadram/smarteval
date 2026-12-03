# Delta Spec: qr-fast-access — Aviso de Autenticación en QR de Asignatura

## MODIFIED Requirements

### Requirement: Código QR de Curso y Acceso Directo (/c/[id])
El sistema DEBE (SHALL) proveer `CourseQrModal` para proyectar y descargar el código QR de una asignatura (`/c/[id]?src=qr`) informando al docente que el acceso al curso exige autenticación institucional, y la ruta SSR `/c/[id].astro` DEBE (SHALL) exigir sesión mediante una pantalla intermedia explicativa para visitantes sin autenticar antes de resolver el acceso estudiantil según visibilidad pública o restringida.

#### Scenario: Proyección y descarga de QR de curso
- **WHEN** un docente abre `CourseQrModal.tsx` desde el detalle de su asignatura o activa el "Modo Proyección en Aula"
- **THEN** se genera un QR PNG de 480px (`#004AC6`) apuntando a `/c/[id]?src=qr` con soporte de Modo Proyección en Aula, descarga `QR_<CODIGO>_<PERIODO>.png` y copia de enlace, y tanto el modal como la vista de proyección muestran un aviso claro explicando que el QR de asignatura exige autenticación institucional (a diferencia del QR de evaluación).

#### Scenario: Visitante sin sesión escanea QR de curso público o restringido (/c/[id])
- **WHEN** un usuario sin sesión activa (`!user`) accede a `/c/[id]` o `/c/[id]?src=qr` (sea el curso público o restringido)
- **THEN** `/c/[id].astro` no redirige abruptamente a `/auth` ni a `/estudiante/curso/[id]`, sino que renderiza una pantalla intermedia siguiendo el patrón visual de `EvaluationAccessGuard.tsx` con `LockIcon`, pill informativo (`Acceso Institucional` o `Acceso Restringido`), explicación contextual en español y botón primario `Iniciar Sesión Institucional` apuntando a `/auth?redirect=<returnUrl>` (preservando `?src=qr` si estaba presente).

#### Scenario: Acceso a curso público o restringido vía /c/[id]
- **WHEN** un estudiante autenticado escanea el QR de un curso y accede a `/c/[id]?src=qr`
- **THEN** si `StudentAccessService.isCoursePublic` es verdadero redirige inmediatamente a `/estudiante/curso/[id]`; si el curso tiene lista blanca en `tabla_control_acceso`, valida titularidad, rol `ADMIN`, membresía en `tabla_gestor_curso` o presencia en `tabla_control_acceso` antes de redirigir a `/estudiante/curso/[id]` o mostrar acceso denegado.
