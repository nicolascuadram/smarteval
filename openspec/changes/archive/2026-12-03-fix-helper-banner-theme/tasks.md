# Tareas de Implementación: `fix-helper-banner-theme`

## Fase 1: Actualización Visual (`feature-developer`)

- [x] **1.1 Migrar banner de ayudante a superficie clara institucional en `StudentCourseDetailView.tsx`** (`feature-developer`)
  - Reemplazar las clases del contenedor del banner (`isAyudante && (...)`) por `bg-tertiary border border-primary/25 text-heading`.
  - Actualizar el contenedor del ícono `ShieldCheckIcon` a `bg-primary/10 text-primary` (con borde sutil `border-primary/20`).
  - Actualizar etiqueta (`text-primary`), título (`text-heading`) y descripción (`text-neutral`).
  - Reemplazar el enlace CTA `"Ir al Panel de Gestor"` por `btn btn-primary` manteniendo sus dimensiones táctiles y accesibilidad.

## Fase 2: Pruebas y Verificación Técnica (`qa-tester` / `feature-developer`)

- [x] **2.1 Validar renderizado del banner en pruebas de componente** (`qa-tester`)
  - Verificar en `frontend/src/test/` que cuando `isAyudante` es `true`, `StudentCourseDetailView` renderiza el banner con `bg-tertiary`, `border-primary/25`, `text-heading`, `bg-primary/10`, `text-primary` y `btn-primary` (sin `bg-heading`).

- [x] **2.2 Verificación mecánica de diseño, tests y build** (`feature-developer` / `qa-tester`)
  - Ejecutar `pnpm run design:detect` y confirmar 0 infracciones.
  - Ejecutar `pnpm --filter frontend test:run` y confirmar que toda la suite pasa.
  - Ejecutar `pnpm --filter frontend build` y confirmar compilación exitosa.
