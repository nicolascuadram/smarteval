# Diseño Técnico: Aviso de Autenticación Institucional en QR de Asignatura

## Arquitectura y Flujo de Datos

### Flujo SSR en `/c/[id].astro`

```mermaid
flowchart TD
    A["GET /c/[id] (?src=qr)"] --> B{"¿Existe curso?"}
    B -- No --> ERR["Renderizar tarjeta 'Asignatura no disponible'"]
    B -- Sí --> C["Evaluar isCoursePublic(course.id) y getAuthenticatedUser()"]
    C --> D{"¿Usuario autenticado (user)?"}
    D -- No --> GUEST["Renderizar pantalla intermedia de Login Institucional (LockIcon + Pill + Info + Botón /auth?redirect=...)"]
    D -- Sí --> E{"¿isPublic === true?"}
    E -- Sí --> REDIR["Astro.redirect('/estudiante/curso/' + course.id)"]
    E -- No --> F{"¿Titular, ADMIN, Gestor o Whitelist?"}
    F -- Sí --> REDIR
    F -- No --> DENIED["Renderizar tarjeta 'Acceso denegado' (modalidad restringida)"]
```

## Contratos e Interfaces

### 1. `frontend/src/pages/c/[id].astro`
- **Variables de estado SSR:**
  - `requiresAuth: boolean` (true cuando `course !== null && !user`).
  - `returnUrl: string = encodeURIComponent(\`/c/${course.id}${isQr ? "?src=qr" : ""}\`)`.
- **Patrón visual de pantalla intermedia (`requiresAuth === true`):**
  - Reutiliza la estructura de `EvaluationAccessGuard.tsx` (líneas 216–247):
    - Contenedor: `bg-surface rounded-3xl border border-border p-6 sm:p-10 text-center shadow-xs flex flex-col items-center gap-5 max-w-xl mx-auto`.
    - Icono principal: `w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center` con `LockIcon` (`LockIcon.astro` o SVG Lucide equivalente).
    - Pill informativo: `px-3 py-1 text-micro font-bold uppercase rounded-full bg-primary/10 text-primary border border-primary/20 self-center` (`Acceso Restringido` si `!isPublic`, `Acceso Institucional` si `isPublic`).
    - Encabezado `h1`: nombre de la asignatura o `"Inicia sesión para acceder a esta asignatura"`.
    - Párrafo explicativo diferenciando curso público vs. restringido e indicando que el portal del curso requiere cuenta institucional (`@utalca.cl` / `@alumnos.utalca.cl`).
    - Caja informativa (`bg-tertiary/70 border border-border rounded-xl`) con `InfoIcon` aclarando que, a diferencia del acceso rápido a evaluaciones puntuales, el portal de asignatura requiere sesión iniciada.
    - Acción primaria: `<a href={\`/auth?redirect=${returnUrl}\`} class="btn btn-primary min-h-[44px] ...">Iniciar Sesión Institucional <ArrowRightIcon /></a>`.

### 2. `frontend/src/components/cursos/CourseQrModal.tsx`
- **Props:** Sin cambios en `CourseQrModalProps` (`course: Curso | null`, `isOpen: boolean`, `onClose: () => void`).
- **Aviso en Modal estándar:** Debajo del contenedor del QR o como banner informativo (`bg-tertiary/70 border border-border rounded-xl p-3 flex items-start gap-2.5 text-xs text-neutral`) usando `InfoIcon` de `@components/icons/react/Icons`, explicando:
  > *"Este código QR dirige al portal de la asignatura y requiere que el estudiante inicie sesión con su cuenta institucional (a diferencia del QR de una evaluación, que permite acceso directo en cursos públicos)."*
- **Aviso en Modo Proyección en Aula:** En la columna izquierda (debajo de los 3 pasos o junto al enlace directo), incluir un aviso conciso y legible en proyector indicando que requiere inicio de sesión institucional.

## Impacto en Base de Datos y Políticas RLS

- **Impacto Nulo:** No se crean ni modifican tablas, funciones RPC, migraciones SQL ni políticas RLS. La lógica opera exclusivamente en la capa de presentación SSR (`c/[id].astro`) y en el componente cliente (`CourseQrModal.tsx`).
