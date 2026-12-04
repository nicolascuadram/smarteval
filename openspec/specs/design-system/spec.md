# design-system Specification

## Purpose
Formalizar los contratos visuales, tokens semánticos, directrices de interacción y estándares mecánicos de calidad UI/UX para la plataforma SmartEval, integrando la metodología de Impeccable para asegurar interfaces sobrias, accesibles y libres de anti-patrones generativos.

## Requirements

### Requirement: Gobernanza de Tokens y Paleta Institucional
El sistema de diseño DEBE (SHALL) centralizar los tokens de color, espaciado, elevación y tipografía en `DESIGN.md` y sincronizarlos con las variables `@theme` en `frontend/src/assets/styles/global.css`, anclando la identidad visual en el Azul Académico UTalca (`#004AC6`).

#### Scenario: Uso normativo del color primario y estado hover
- **WHEN** un componente renderiza botones primarios (`.btn-primary`), enlaces destacados o bordes de selección activa
- **THEN** utiliza `--color-primary` (`#004AC6`) y en `:hover` aplica `var(--color-primary-hover)` (`#003A9E`), garantizando contraste accesible sobre fondos claros.

#### Scenario: Superficies limpias y niveles de sombra
- **WHEN** se estructuran tarjetas de contenido y paneles en la interfaz
- **THEN** se emplea fondo `--color-surface` (`#FFFFFF`) con bordes `border-border` (`#E5E7EB`) y sombras sutiles (`shadow-xs`, `shadow-sm` o `var(--shadow-card)`), evitando tarjetas anidadas sin jerarquía.

---

### Requirement: Prevención Determinista de Anti-Patrones de IA
La base de código DEBE (SHALL) superar sin errores las reglas regex estáticas de `pnpm run design:detect`, prohibiendo clichés visuales generados por LLMs y respetando las excepciones explícitas registradas en `.impeccable/config.json`.

#### Scenario: Detección de paletas artificiales de IA
- **WHEN** un desarrollador o agente incorpora degradados violeta/cyan o tonos índigo descontextualizados en cabeceras o botones
- **THEN** el comando `pnpm run design:detect` falla señalando la regla `[ai-color-palette]` e indicando su sustitución por la paleta institucional sobria.

#### Scenario: Detección de bordes incompatibles con esquinas redondeadas
- **WHEN** se aplican bordes gruesos direccionales (`border-t-4`, `border-b-4`) sobre contenedores con radio de curvatura pronunciado
- **THEN** el detector estático reporta `[border-accent-on-rounded]`, exigiendo el retiro del borde grueso o el uso de marcadores de esquina simétricos.

---

### Requirement: Tipografía Local Public Sans y Jerarquía Académica
La tipografía rectora del sistema DEBE (SHALL) servirse mediante archivos locales WOFF2 de **Public Sans** (pesos 400 a 800, rangos `latin` y `latin-ext`) en `frontend/src/assets/fonts/` declarados en `global.css`, con **Inter** y fuentes de sistema como respaldo local.

#### Scenario: Carga local de fuentes sin dependencias externas
- **WHEN** se renderiza cualquier vista de SmartEval en el navegador
- **THEN** el CSS aplica `@font-face` locales de `Public Sans` (`400–800`, `latin` + `latin-ext`) con fallback a `Inter`, sin solicitudes a CDNs externos ni renderizadores matemáticos KaTeX en el frontend.

#### Scenario: Jerarquía tipográfica consistente
- **WHEN** se estructura una vista operativa o formulario
- **THEN** se respeta la jerarquía de un único `h1` Display, subtítulos Headline/Title proporcionales y textos de cuerpo Body de 16px con contraste superior a 4.5:1.

---

### Requirement: Ergonomía PWA Online-Only y Operación Móvil
La interfaz DEBE (SHALL) adaptarse ergonómicamente a smartphones en aula mediante un Service Worker **online-only** (`frontend/public/sw.js` pass-through sin caché offline ni `vite-pwa`) y áreas táctiles mínimas diferenciadas por contexto.

#### Scenario: Áreas táctiles mínimas en móvil y escritorio
- **WHEN** el usuario interactúa en navegación móvil (`StudentBottomNav.tsx`) o en controles compactos de escritorio
- **THEN** los controles de navegación y acción móvil garantizan un mínimo de `44×44px` (`min-h-[44px]`), mientras que botones de tablas y paginación en escritorio mantienen un mínimo de `32×32px`.

#### Scenario: Indicadores visibles de foco global
- **WHEN** se navega mediante teclado o dispositivos de asistencia sobre cualquier control interactivo
- **THEN** la regla global `:focus-visible` y las utilidades `outline-2 outline-primary outline-offset-2` o `ring-2 ring-primary` despliegan un anillo de foco visible.

---

### Requirement: Estados Vacíos Accionables y Diálogos Institucionales
Los estados vacíos y confirmaciones críticas DEBEN (SHALL) usar los componentes `TableEmptyState`, `feedback` y `ConfirmDialog` de `@components/ui`, prohibiendo diálogos bloqueantes nativos (`alert()`, `window.confirm()`).

#### Scenario: Renderizado de acción interactiva en TableEmptyState
- **WHEN** un contenedor o tabla renderiza `TableEmptyState` con un flujo de creación asociado
- **THEN** la ranura de acción o descripción renderiza un disparador accesible con color primario institucional y foco visible que abre el modal o formulario de alta.

#### Scenario: Reemplazo de diálogos nativos del navegador
- **WHEN** una vista operativa o administrativa solicita confirmación destructiva o muestra notificaciones de estado
- **THEN** utiliza `ConfirmDialog` y `feedback` en lugar de `window.confirm()` o `alert()`.

---

### Requirement: Componentes y Estándares de Paginación Universal
El sistema DEBE (SHALL) proveer paginación universal desacoplada de scroll mediante `TableFooter`, `ListPagination` y el hook `usePagination`, con controles mínimos de `32×32px` y estabilidad visual (`CLS ~ 0`).

#### Scenario: Paginación integrada en pie de tabla
- **WHEN** una tabla utiliza `TableFooter` con datos paginados
- **THEN** muestra a la izquierda `"Mostrando X–Y de Z {label}"` (con en-dash `–` y `label` por defecto `"elementos"`) y a la derecha controles `"Página anterior"` y `"Página siguiente"` de `32×32px`.

#### Scenario: Paginación desacoplada para cuadrículas y listados
- **WHEN** una vista presenta tarjetas o listados paginados con `ListPagination` y `usePagination`
- **THEN** renderiza un contenedor independiente (`mt-6 bg-surface border border-border rounded-2xl`) con el mismo resumen `"Mostrando X–Y de Z {label}"` y botones accesibles.

#### Scenario: Inmutabilidad estricta de scroll al cambiar de página
- **WHEN** el usuario acciona los botones de página anterior o siguiente en `TableFooter` o `ListPagination`
- **THEN** el sistema no invoca `window.scrollTo` ni altera la posición de desplazamiento de la ventana.

### Requirement: Banner Contextual de Ayudante con Superficie Clara Institucional
El banner de Modo Ayudante en [`StudentCourseDetailView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/cursos/StudentCourseDetailView.tsx) DEBE (SHALL) renderizarse sobre una superficie clara institucional con acento Azul Académico UTalca, prohibiendo fondos oscuros invertidos (`bg-heading text-white`).

#### Scenario: Renderizado del banner de ayudante con tokens claros institucionales
- **WHEN** un estudiante con rol de ayudante (`isAyudante === true`) visualiza `/estudiante/curso/[id]` en `StudentCourseDetailView.tsx`
- **THEN** el banner utiliza superficie `bg-tertiary border border-primary/25 text-heading`, el contenedor del ícono aplica `bg-primary/10 text-primary`, los textos mantienen contraste legible (`text-primary`, `text-heading`, `text-neutral`) y el enlace `"Ir al Panel de Gestor"` utiliza `btn btn-primary`.

#### Scenario: Cumplimiento con detector estático de diseño
- **WHEN** se ejecuta `pnpm run design:detect` tras actualizar el banner de ayudante
- **THEN** la verificación estática finaliza sin infracciones ni anti-patrones visuales.

### Requirement: Página de Error 404 Institucional
El sistema DEBE (SHALL) proveer una página SSR personalizada `frontend/src/pages/404.astro` integrada con `Layout.astro` y los tokens normativos de `DESIGN.md`, presentando un mensaje claro en español y acciones de recuperación accesibles ante rutas inexistentes.

#### Scenario: Navegación a ruta inexistente en SmartEval
- **WHEN** un usuario solicita una ruta inexistente en el servidor Astro SSR
- **THEN** el servidor responde con código HTTP `404` renderizando `frontend/src/pages/404.astro` dentro de `Layout.astro`, utilizando superficie `bg-surface`, borde `border-border`, tipografía `Public Sans` con un único `h1` y sin anti-patrones detectados por `pnpm run design:detect`.

#### Scenario: Acciones de recuperación y accesibilidad en 404
- **WHEN** el usuario visualiza la página `404.astro` en escritorio o dispositivo móvil
- **THEN** dispone de un mensaje claro en español y tres controles accionables con área táctil mínima de `44px` (`min-h-[44px]`) y foco visible: *Ir al Inicio* (`href="/"`), *Escanear QR* (`href="/escaner"`) y *Volver atrás* (`history.back()` con respaldo a `/`).
