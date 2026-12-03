# Propuesta: Ajuste de Tema Institucional en Banner de Ayudante (`fix-helper-banner-theme`)

## Why
En [`StudentCourseDetailView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/StudentCourseDetailView.tsx#L102-L130), el banner de Modo Ayudante (`isAyudante === true`) utiliza una superficie oscura inversa (`bg-heading border-heading text-white` con texto `text-secondary` y botón blanco `bg-surface text-primary`). Esto rompe la coherencia estética clara y sobria definida en [`DESIGN.md`](file:///c:/Users/nikoc/Desktop/Github/smarteval/DESIGN.md) y en `openspec/specs/design-system/spec.md`, donde la jerarquía visual institucional se construye sobre superficies claras con acento Azul Académico UTalca (`#004AC6`).

## What Changes
- **Rediseño del banner de ayudante en [`StudentCourseDetailView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/StudentCourseDetailView.tsx):**
  - Reemplazar el contenedor oscuro (`bg-heading border border-heading text-white`) por una superficie clara institucional (`bg-tertiary border border-primary/25 text-heading`).
  - Actualizar el contenedor del ícono `ShieldCheckIcon` a acento institucional suave (`bg-primary/10 text-primary` con borde sutil `border-primary/15` o limpio).
  - Ajustar la tipografía del subtítulo de contexto (`text-primary`), título (`text-heading`) y descripción (`text-neutral`) para garantizar contraste accesible sobre `bg-tertiary`.
  - Reemplazar el botón de acción hacia `/docente/curso/${curso.id}/evaluaciones` por la clase normativa `btn btn-primary` (Azul Académico `#004AC6` con hover `#003A9E`).

## Capabilities
- `design-system`: Alinear el banner contextual de ayudante en `StudentCourseDetailView.tsx` con los tokens de superficie clara y acento primario institucional.

## Out of Scope
- Cambios en la lógica de permisos de ayudante (`GestorService`, `StudentService`) o en la visibilidad condicional `isAyudante`.
- Modificaciones en la insignia `"Ayudante"` de las tarjetas en `StudentCoursesView.tsx` o en la cabecera del curso.
- Adición de filtros o buscadores en `StudentCourseDetailView.tsx` (gestionado en `student-views-filters`).
- Cambios en base de datos, migraciones SQL o políticas RLS.
