# Delta Specification: design-system

## MODIFIED Requirements

### Requirement: Gobernanza de Tokens y Paleta Institucional
El sistema de diseño DEBE (SHALL) centralizar los tokens de color, espaciado, elevación y tipografía en `DESIGN.md` y sincronizarlos con las variables `@theme` en `frontend/src/assets/styles/global.css`, anclando la identidad visual en el Azul Académico UTalca (`#004AC6`).

#### Scenario: Uso normativo del color primario y estado hover
- **WHEN** un componente renderiza botones primarios (`.btn-primary`), enlaces destacados o bordes de selección activa
- **THEN** utiliza `--color-primary` (`#004AC6`) y en `.btn-primary:hover:not(:disabled)` aplica explícitamente `var(--color-primary-hover)` (`#003A9E`), garantizando contraste accesible sobre fondos claros.

#### Scenario: Superficies limpias y niveles de sombra
- **WHEN** se estructuran tarjetas de contenido y paneles en la interfaz
- **THEN** se emplea fondo `--color-surface` (`#FFFFFF`) con bordes `border-border` (`#E5E7EB`) y sombras sutiles (`shadow-xs`, `shadow-sm` o `var(--shadow-card)`), evitando tarjetas anidadas sin jerarquía.

---

### Requirement: Tipografía Local Public Sans y Jerarquía Académica
La tipografía rectora del sistema DEBE (SHALL) servirse mediante 10 archivos locales WOFF2 de **Public Sans** (pesos 400 a 800, rangos `latin` y `latin-ext`) en `frontend/src/assets/fonts/` declarados en `global.css`, con **Inter** y fuentes de sistema como respaldo local.

#### Scenario: Carga local de fuentes sin dependencias externas
- **WHEN** se renderiza cualquier vista de SmartEval en el navegador
- **THEN** el CSS aplica los 10 `@font-face` locales de `Public Sans` (`400–800`, `latin` + `latin-ext`) con fallback a `Inter`, sin solicitudes a CDNs externos ni renderizadores matemáticos KaTeX en el frontend.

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
- **THEN** la regla global `:focus-visible` (`outline: 2px solid var(--color-primary); outline-offset: 2px;`) y las utilidades `outline-2 outline-primary outline-offset-2` o `ring-2 ring-primary` despliegan un anillo de foco visible.

---

### Requirement: Estados Vacíos Accionables y Diálogos Institucionales
Los estados vacíos y confirmaciones críticas DEBEN (SHALL) usar los componentes `TableEmptyState`, `feedback` y `ConfirmDialog` de `@components/ui`, prohibiendo diálogos bloqueantes nativos (`alert()`, `window.confirm()`).

#### Scenario: Renderizado de acción interactiva en TableEmptyState
- **WHEN** un contenedor o tabla renderiza `TableEmptyState` con un flujo de creación asociado
- **THEN** la ranura de acción o descripción renderiza un disparador accesible con color primario institucional y foco visible que abre el modal o formulario de alta.

#### Scenario: Reemplazo de diálogos nativos del navegador
- **WHEN** una vista operativa o administrativa (como `LlmCatalogSection.tsx` y `EmbeddingSection.tsx`) solicita confirmación destructiva o muestra notificaciones de estado
- **THEN** utiliza `ConfirmDialog` y `feedback` en lugar de `window.confirm()` o `alert()`.
