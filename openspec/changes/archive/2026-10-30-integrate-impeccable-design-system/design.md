# Design: Integración del Sistema de Diseño Impeccable y Prevención de Anti-Patrones UI

## Architecture Overview

La integración de **Impeccable** con SmartEval crea un ciclo cerrado entre la especificación de producto (OpenSpec), las directrices de diseño (DESIGN.md / PRODUCT.md), la ejecución de código (Astro, React, Tailwind CSS) y la auditoría mecánica continua.

```mermaid
flowchart TD
    OS[OpenSpec: specs/design-system] -->|Define Requerimientos| P[PRODUCT.md]
    OS -->|Estandariza Tokens| D[DESIGN.md]
    
    subgraph Development [Flujo de Desarrollo Frontend]
        P --> FD[Subagente: feature-developer]
        D --> FD
        FD --> Code[Componentes React / Páginas Astro / CSS]
    end

    subgraph QualityGate [Filtro de Calidad Visual Impeccable]
        Code --> Det[impeccable detect / pnpm run design:detect]
        Det -->|Falla: Anti-patrones detectados| Fix[Corrección inmediata]
        Fix --> Code
        Det -->|Aprobado: Sin anti-patrones| UX[Subagente: ui-ux-auditor]
        UX --> Audit[impeccable audit & critique / WCAG AA]
    end

    Audit -->|Conforme| Commit[Build y Commit Limpio]
```

## Data Contracts & Tokens (`DESIGN.md`)

Los tokens normativos se estructuran en el bloque YAML de `DESIGN.md` y se sincronizan directamente con las variables `@theme` en `frontend/src/assets/styles/global.css`:

```css
@theme {
  /* Paleta Institucional SmartEval (Universidad de Talca) */
  --color-primary: #004AC6;
  --color-primary-hover: #003A9E;
  --color-secondary: #D0E1FB;
  --color-tertiary: #F0F3FF;
  --color-background: #F9F9FF;
  --color-surface: #FFFFFF;
  --color-border: #E5E7EB;
  
  /* Textos y Neutrales */
  --color-heading: #111C2D;
  --color-body: #434655;
  --color-placeholder: #737686;
  --color-neutral: #505F76;

  /* Semántica de Estados */
  --color-warning: #BC4800;
  --color-error: #BA1A1A;
  --color-success: #107C41;

  /* Sombras y Elevaciones */
  --shadow-card: 0 1px 3px 0 rgba(0, 0, 0, 0.04), 0 1px 2px -1px rgba(0, 0, 0, 0.03);
  --shadow-card-hover: 0 4px 12px 0 rgba(0, 0, 0, 0.06), 0 2px 4px -2px rgba(0, 0, 0, 0.04);
}
```

## Anti-Pattern Elimination Strategy

1. **`[ai-color-palette]` (Degradados Púrpura / Índigo en títulos IA y analítica):**
   - *Hallazgo:* `text-indigo-600` en `GenerarIaView.tsx`, `text-purple-900` en `AdminMetricsView.tsx`, `text-indigo-950` en `DocenteMetricsView.tsx`.
   - *Solución:* Reemplazar acentos generativos genéricos por tonalidades institucionales: `text-heading` para textos con acentos en `text-primary` (`#004AC6`) o insignias de estado sobrias.
2. **`[border-accent-on-rounded]` (Bordes gruesos sobre esquinas redondeadas):**
   - *Hallazgo:* `border-t-4` y `border-b-4` sobre contenedores con `rounded-2xl` en `QrScanner.tsx`.
   - *Solución:* Eliminar el choque entre el borde plano y la curvatura; utilizar marcadores de esquina (*corner targeting guides*) o divisores internos limpios.
3. **`[overused-font]` (Uso indiscriminado de Inter):**
   - *Hallazgo:* 10 declaraciones redundantes de Inter en `global.css`.
   - *Solución:* Estandarizar la jerarquía tipográfica, optimizar la carga WOFF2 y evaluar en el proceso de refactorización una tipografía secundaria con carácter institucional académico sin perder rendimiento ni romper LaTeX.
