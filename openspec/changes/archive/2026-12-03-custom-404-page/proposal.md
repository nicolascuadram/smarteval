# Propuesta: Página de Error 404 Institucional (`custom-404-page`)

## Why

Actualmente SmartEval no cuenta con una página `404.astro` personalizada. Cuando un estudiante o docente navega hacia una ruta inexistente o un enlace mal formado, Astro sirve una respuesta 404 genérica sin la identidad visual de SmartEval ni opciones de recuperación directa (como volver al inicio o abrir el escáner QR en el aula).

## What Changes

- **Nueva página SSR `frontend/src/pages/404.astro`:** Construida sobre `Layout.astro` utilizando los tokens semánticos de `DESIGN.md` (`bg-surface`, `border-border`, `text-heading`, `text-neutral`, `btn-primary`, `btn-secondary`, `#004AC6`), estableciendo `Astro.response.status = 404`.
- **Contenido y acciones de recuperación en español:** Mensaje claro explicando que la página solicitada no existe o fue movida, junto con tres acciones accesibles (`min-h-[44px]`):
  1. *Ir al Inicio* (`/`)
  2. *Escanear QR* (`/escaner`)
  3. *Volver atrás* (navegación hacia atrás en el historial con respaldo a `/`).

## Capabilities

### Added Capabilities
- `design-system`: Incorpora el requerimiento de página de error 404 institucional alineada al sistema de diseño y ergonomía móvil en aula.

## Out of Scope

- Páginas personalizadas para otros códigos HTTP (`500.astro`, `403.astro`).
- Registro o telemetría en base de datos de rutas 404 visitadas.
- Cambios en esquema de base de datos, migraciones SQL o políticas RLS.
