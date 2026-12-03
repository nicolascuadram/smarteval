# Tareas de Implementación: `custom-404-page`

- [x] **1. [feature-developer]** Crear `frontend/src/pages/404.astro` utilizando `Layout.astro`, estableciendo `Astro.response.status = 404`, aplicando tokens normativos de `DESIGN.md`, mensaje claro en español y las acciones *Ir al Inicio* (`/`), *Escanear QR* (`/escaner`) y *Volver atrás* (con respaldo a `/` y soporte de `astro:page-load`).
- [x] **2. [qa-tester]** Verificar que `404.astro` no introduce anti-patrones ni errores de compilación mediante:
  - `pnpm test` (Vitest)
  - `pnpm build` (Astro SSR build)
  - `pnpm run design:detect` (verificación Impeccable sin errores)
