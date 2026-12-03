# Propuesta: Aviso de Autenticación Institucional en QR de Asignatura (`course-qr-guest-notice`)

## Why

Actualmente, cuando un estudiante sin sesión activa (`!user`) escanea el código QR de una asignatura (`/c/[id]` o `/c/[id]?src=qr`):
- En cursos **públicos**, `/c/[id].astro` redirige inmediatamente a `/estudiante/curso/[id]`, donde el layout estudiantil exige sesión y lo envía abruptamente a `/auth` sin contexto previo.
- En cursos **restringidos**, `/c/[id].astro` redirige silenciosamente a `/auth?redirect=...`, sin explicar por qué se solicita iniciar sesión.

Esta experiencia genera fricción y confusión en el aula, ya que los códigos QR de **evaluaciones** (`/e/[id]`) sí permiten acceso anónimo en cursos públicos, mientras que el portal de **asignatura** (`/c/[id]`) requiere autenticación institucional en todos los casos. Asimismo, el docente que proyecta o descarga el QR desde `CourseQrModal.tsx` no cuenta con un aviso explícito sobre este requisito.

## What Changes

- **Pantalla intermedia para visitantes sin sesión en `/c/[id].astro`:** Cuando `!user` (independiente de si la asignatura es pública o restringida), renderizar una vista intermedia informativa reutilizando el patrón visual de `EvaluationAccessGuard.tsx` (`LockIcon`, pill informativo, explicación clara del motivo de autenticación según modalidad del curso, caja informativa y botón `Iniciar Sesión Institucional` hacia `/auth?redirect=...` preservando `?src=qr`).
- **Aviso al docente en `CourseQrModal.tsx`:** Incorporar un aviso visible tanto en el modal estándar como en el **Modo Proyección en Aula**, indicando que el QR de asignatura exige inicio de sesión institucional (a diferencia del QR de evaluación).

## Capabilities

### Modified Capabilities
- `qr-fast-access`: Se actualiza el requerimiento `Código QR de Curso y Acceso Directo (/c/[id])` para exigir pantalla intermedia de autenticación en `/c/[id]` cuando `!user` y mostrar el aviso correspondiente al docente en `CourseQrModal.tsx`.

## Out of Scope

- Habilitar acceso anónimo (sin sesión) al portal de asignatura `/estudiante/curso/[id]`.
- Modificar el comportamiento de acceso anónimo de evaluaciones (`/e/[id]` y `EvaluationAccessGuard.tsx`).
- Cambios en esquema de base de datos, migraciones SQL o políticas RLS.
