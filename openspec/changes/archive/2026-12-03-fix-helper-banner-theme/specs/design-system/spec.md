# Delta Specification: design-system (fix-helper-banner-theme)

## ADDED Requirements

### Requirement: Banner Contextual de Ayudante con Superficie Clara Institucional
El banner de Modo Ayudante en [`StudentCourseDetailView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/StudentCourseDetailView.tsx) DEBE (SHALL) renderizarse sobre una superficie clara institucional con acento Azul Académico UTalca, prohibiendo fondos oscuros invertidos (`bg-heading text-white`).

#### Scenario: Renderizado del banner de ayudante con tokens claros institucionales
- **WHEN** un estudiante con rol de ayudante (`isAyudante === true`) visualiza `/estudiante/curso/[id]` en `StudentCourseDetailView.tsx`
- **THEN** el banner utiliza superficie `bg-tertiary border border-primary/25 text-heading`, el contenedor del ícono aplica `bg-primary/10 text-primary`, los textos mantienen contraste legible (`text-primary`, `text-heading`, `text-neutral`) y el enlace `"Ir al Panel de Gestor"` utiliza `btn btn-primary`.

#### Scenario: Cumplimiento con detector estático de diseño
- **WHEN** se ejecuta `pnpm run design:detect` tras actualizar el banner de ayudante
- **THEN** la verificación estática finaliza sin infracciones ni anti-patrones visuales.
