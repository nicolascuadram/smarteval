# Delta Spec: design-system — Página de Error 404 Institucional

## ADDED Requirements

### Requirement: Página de Error 404 Institucional
El sistema DEBE (SHALL) proveer una página SSR personalizada `frontend/src/pages/404.astro` integrada con `Layout.astro` y los tokens normativos de `DESIGN.md`, presentando un mensaje claro en español y acciones de recuperación accesibles ante rutas inexistentes.

#### Scenario: Navegación a ruta inexistente en SmartEval
- **WHEN** un usuario solicita una ruta inexistente en el servidor Astro SSR
- **THEN** el servidor responde con código HTTP `404` renderizando `frontend/src/pages/404.astro` dentro de `Layout.astro`, utilizando superficie `bg-surface`, borde `border-border`, tipografía `Public Sans` con un único `h1` y sin anti-patrones detectados por `pnpm run design:detect`.

#### Scenario: Acciones de recuperación y accesibilidad en 404
- **WHEN** el usuario visualiza la página `404.astro` en escritorio o dispositivo móvil
- **THEN** dispone de un mensaje claro en español y tres controles accionables con área táctil mínima de `44px` (`min-h-[44px]`) y foco visible: *Ir al Inicio* (`href="/"`), *Escanear QR* (`href="/escaner"`) y *Volver atrás* (`history.back()` con respaldo a `/`).
