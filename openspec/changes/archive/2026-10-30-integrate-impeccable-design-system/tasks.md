# Tasks: Integración del Sistema de Diseño Impeccable y Prevención de Anti-Patrones UI

- [x] **Tarea 1: Integración de Motor y Skill Impeccable** (`owner: software-architect`)
  - [x] Instalar skill Impeccable en `.agents/skills/impeccable/`.
  - [x] Crear runner multiplataforma `scripts/impeccable.mjs` y comandos en `package.json` (`design:detect`, `impeccable`).
  - [x] Configurar `.impeccable/config.json` con soporte para archivos `.astro`.

- [x] **Tarea 2: Documentación de Contexto y Sistema de Diseño** (`owner: software-architect`)
  - [x] Redactar `PRODUCT.md` basado en el contexto institucional de las 11 especificaciones vivas de OpenSpec.
  - [x] Generar `DESIGN.md` con tokens YAML y las 8 secciones normativas de Impeccable.
  - [x] Verificar resolución limpia de contexto mediante `pnpm run impeccable context --target frontend`.

- [x] **Tarea 3: Formalización en OpenSpec y Actualización de Reglas de Agentes** (`owner: software-architect`)
  - [x] Crear especificación viva `openspec/specs/design-system/spec.md`.
  - [x] Actualizar `AGENTS.md` con directrices de calidad visual y responsabilidades para `ui-ux-auditor` y `feature-developer`.

- [x] **Tarea 4: Análisis Heurístico y Consulta Interactiva de Refactorización** (`owner: ui-ux-auditor`)
  - [x] Ejecutar escaneo estático del frontend identificando los 15 anti-patrones iniciales.
  - [x] Consultar al usuario mediante preguntas guiadas sobre decisiones de estilo clave: tipografía distintiva (`Public Sans`), acentos institucionales para IA y analítica, y jerarquía de superficies.

- [x] **Tarea 5: Corrección de los 15 Anti-Patrones Iniciales** (`owner: feature-developer`)
  - [x] Corregir bordes gruesos sobre esquinas redondeadas en `QrScanner.tsx`.
  - [x] Eliminar colores violeta/índigo de IA en `GenerarIaView.tsx`, `AdminMetricsView.tsx` y `DocenteMetricsView.tsx`.
  - [x] Verificar limpieza del detector con `pnpm run design:detect` (salida 0 anti-patrones).

- [x] **Tarea 6 (Fase 1): Normalización de Tokens y Componentes Fundacionales** (`owner: feature-developer`)
  - [x] Formalizar tokens semánticos (`surface`, `primary-hover`, `success*`, `warning*`, `error*`), contraste AA de `placeholder` (`#646878`), escala tipográfica (`text-micro`, `text-badge`) y tematización de navegador (`::selection`, `caret-color`, `tabular-nums`, `.custom-scrollbar`) en `DESIGN.md` y `global.css`.
  - [x] Normalizar `frontend/src/components/ui/*` (`FeedbackContainer.tsx`, `ConfirmDialog.tsx`, `Modal.tsx`, `SearchInput.tsx`, `Table.tsx`, `Sidebar.tsx`, `Icons.tsx`).
  - [x] Normalizar `frontend/src/components/navigation/*` y `Layout.astro` (`DocenteSidebar.tsx`, `AdminSidebar.tsx`, `StudentTopBar.tsx`, `StudentBottomNav.tsx`, `Navbar.astro`).
  - [x] Verificar `0 anti-patterns` y `0 advisory notes` en todos los archivos de Fase 1 + `116/116` tests Vitest pasando.

- [x] **Tarea 7 (Fase 2): Dominio "Estudiante & Flujo de Aula (PWA)"** (`owner: ui-ux-auditor`, `feature-developer`)
  - [x] Auditar y refinar `/escaner`, `/e/[id].astro`, `/estudiante/cursos`, `/estudiante/notificaciones`, `/estudiante/perfil` y páginas de error en `/api/archivos/[id].ts`.

- [x] **Tarea 8 (Fase 3): Dominio "Autoría Docente & Generación IA"** (`owner: ui-ux-auditor`, `feature-developer`)
  - [x] Auditar y refinar `/plantillas/*`, `/ia/*`, `/docente/cursos`, `/docente/curso/[id]/*` y `EvaluationAccessGuard.tsx` (respetando inmutabilidad de KaTeX).

- [x] **Tarea 9 (Fase 4): Dominio "Analítica, Administración & Landing"** (`owner: ui-ux-auditor`, `feature-developer`)
  - [x] Auditar y refinar `/docente/metricas`, `/admin/*`, `/index.astro` y `/auth.astro`.
