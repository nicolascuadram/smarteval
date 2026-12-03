# Diseño Técnico: Página de Error 404 Institucional (`custom-404-page`)

## Arquitectura y Flujo de Navegación

```mermaid
flowchart LR
    REQ["Petición a ruta inexistente"] --> ASTRO["Astro SSR Router (status 404)"]
    ASTRO --> PAGE["frontend/src/pages/404.astro (Layout.astro)"]
    PAGE --> ACT1["Ir al Inicio (/)"]
    PAGE --> ACT2["Escanear QR (/escaner)"]
    PAGE --> ACT3["Volver atrás (history.back() / fallback /)"]
```

## Estructura y Contratos de UI (`frontend/src/pages/404.astro`)

- **Layout:** Envuelve el contenido en `<Layout title="Página no encontrada — SmartEval">` (garantiza `Navbar`, `Footer`, fuente local `Public Sans` y `ClientRouter`).
- **Status HTTP:** Establece explícitamente `Astro.response.status = 404` en el frontmatter.
- **Contenedor principal:**
  - `<main class="flex-1 flex items-center justify-center px-4 py-12 sm:py-16">`
  - Tarjeta institucional (`bg-surface rounded-3xl border border-border p-8 sm:p-10 max-w-xl w-full text-center shadow-xs flex flex-col items-center gap-5`).
- **Elementos visuales (`DESIGN.md`):**
  - Badge numérico/icono sobrio (`404` con `bg-primary/10 text-primary border border-primary/20`).
  - Único `<h1>` (`text-2xl sm:text-3xl font-extrabold text-heading`): *"Página no encontrada"*.
  - Texto descriptivo (`text-sm text-neutral leading-relaxed`): explicación clara en español de que el enlace puede estar desactualizado o mal escrito.
- **Acciones (`min-h-[44px]`, `:focus-visible`):**
  - `<a href="/" class="btn btn-primary min-h-[44px] ...">Ir al Inicio</a>`
  - `<a href="/escaner" class="btn btn-secondary min-h-[44px] ...">Escanear QR</a>` (con `ScanQrCodeIcon.astro`).
  - `<button type="button" id="btn-go-back" class="btn btn-secondary min-h-[44px] ...">Volver atrás</button>` con script cliente seguro (`window.history.length > 1 ? window.history.back() : (window.location.href = '/')`) compatible con `astro:page-load`.

## Impacto en Base de Datos y Políticas RLS

- **Impacto Nulo:** No existen consultas a base de datos, migraciones SQL ni políticas RLS asociadas a la página `404.astro`.
