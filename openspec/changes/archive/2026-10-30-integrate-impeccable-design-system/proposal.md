# Proposal: Integración del Sistema de Diseño Impeccable y Prevención de Anti-Patrones UI

## Why

SmartEval es una plataforma académica de misión crítica utilizada por docentes y estudiantes en situaciones de alta presión (aula, exámenes presenciales). Con la incorporación acelerada de vistas y componentes generados mediante modelos de lenguaje (LLMs), la interfaz corre el riesgo recurrente de converger hacia patrones repetitivos, genéricos y descontextualizados ("AI slop"): degradados violeta/azul sin justificación de marca, tipografías clónicas sobreutilizadas (Inter sin refinamiento), esquinas de tarjetas con bordes contrastantes fracturados y falta de ritmo visual propio.

Para garantizar una experiencia institucional de primer nivel, distintiva, accesible y fiel a la Universidad de Talca, integramos **Impeccable** (`pbakaus/impeccable`) como la autoridad de vocabulario, auditoría heurística y detección mecánica de anti-patrones dentro del flujo de trabajo de desarrollo y en sincronía con OpenSpec.

## What Changes

- **Integración de Tooling Impeccable en el Repositorio:**
  - Incorporación del skill y scripts del motor Impeccable en `.agents/skills/impeccable/`.
  - Configuración del detector en `.impeccable/config.json` con soporte específico para componentes Astro y Tailwind CSS v4.
  - Script ejecutable multiplataforma `scripts/impeccable.mjs` y comandos en `package.json`: `pnpm run design:detect` e `pnpm run impeccable`.
- **Artefactos Centrales de Verdad Visual y de Producto:**
  - `PRODUCT.md`: Documento de contexto durable del producto (roles: docente, estudiante, ayudante, admin; entorno de aula; cero fricción QR; restricciones LaTeX y offline PWA).
  - `DESIGN.md`: Documento normativo del sistema de diseño (tokens de color institucionales `#004AC6`, escala tipográfica, niveles de elevación tonal, radios de curvatura, directrices Do's and Don'ts).
- **Formalización de la Capacidad `design-system` en OpenSpec:**
  - Nueva especificación viva en `openspec/specs/design-system/spec.md` estableciendo requerimientos formales para tokens semánticos, prevención de sesgos visuales de IA, accesibilidad WCAG AA y ergonomía táctil en aula.
- **Actualización de Reglas Operativas (`AGENTS.md`):**
  - Protocolo para los subagentes `ui-ux-auditor` y `feature-developer`, obligando a ejecutar y verificar `pnpm run design:detect` antes de concluir cualquier paquete de trabajo en el frontend.

## Capabilities

### New Capabilities
- `design-system`: Especifica los estándares visuales, contratos de tokens, reglas de elevación y jerarquía, criterios de prevención de sesgos estéticos generativos y heurísticas de accesibilidad para toda la interfaz de SmartEval.

### Modified Capabilities
*(Ninguna)*

## Impact

- **Frontend:**
  - Detección temprana y eliminación de 15 anti-patrones detectados en `global.css`, `QrScanner.tsx`, `GenerarIaView.tsx`, `AdminMetricsView.tsx` y `DocenteMetricsView.tsx`.
  - Aseguramiento de contratos de diseño en componentes clave: lienzo de plantillas PDF, escáner QR móvil, barras laterales y paneles de métricas.
- **Desarrollo y CI/Agent Workflow:**
  - Comandos directos en terminal mediante `pnpm` para auditar la UI.
  - Todos los agentes y subagentes cuentan con acceso a la guía de diseño normativo sin alucinaciones de estilo.
