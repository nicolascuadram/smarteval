# Diseño Técnico: Ajuste de Tema Institucional en Banner de Ayudante (`fix-helper-banner-theme`)

## 1. Mapeo de Tokens Visuales

El cambio sustituye el esquema invertido oscuro del banner condicional `isAyudante` en [`StudentCourseDetailView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/StudentCourseDetailView.tsx#L102-L130) por tokens semánticos claros de [`DESIGN.md`](file:///c:/Users/nikoc/Desktop/Github/smarteval/DESIGN.md).

```mermaid
flowchart LR
    Cond{"isAyudante === true"} -- "Antes (Oscuro)" --> Old["Contenedor: bg-heading border-heading text-white\nÍcono: bg-white/10 text-secondary\nCTA: bg-surface text-primary"]
    Cond -- "Después (Claro Institucional)" --> New["Contenedor: bg-tertiary border border-primary/25 text-heading\nÍcono: bg-primary/10 text-primary\nCTA: btn btn-primary"]
```

### Contrato de Clases CSS

| Elemento | Clases Actuales | Clases Objetivo |
| :--- | :--- | :--- |
| Contenedor banner | `bg-heading border border-heading text-white rounded-2xl ... shadow-md` | `bg-tertiary border border-primary/25 text-heading rounded-2xl ... shadow-2xs` |
| Contenedor ícono | `bg-white/10 border border-white/15 text-secondary` | `bg-primary/10 border border-primary/20 text-primary` |
| Etiqueta superior | `text-badge font-bold uppercase tracking-wider text-secondary` | `text-badge font-bold uppercase tracking-wider text-primary` |
| Título `h2` | `text-sm sm:text-base font-bold text-white leading-tight` | `text-sm sm:text-base font-bold text-heading leading-tight` |
| Descripción `p` | `text-xs text-secondary mt-1 leading-relaxed` | `text-xs text-neutral mt-1 leading-relaxed` |
| Botón CTA `<a>` | `bg-surface hover:bg-tertiary text-primary ...` | `btn btn-primary w-full sm:w-auto font-bold text-xs sm:text-sm py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shrink-0 no-underline shadow-2xs` |

## 2. Análisis de Impacto en RLS y Esquema de Base de Datos

- **Impacto en esquema (`backend/dev/schema.sql`):** **Nulo.**
- **Impacto en políticas RLS (`backend/dev/rls_policies.sql`):** **Nulo.** El cambio es exclusivamente presentacional sobre un bloque JSX condicional ya autorizado.
