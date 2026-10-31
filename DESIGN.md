---
name: SmartEval Design System
description: Sistema de diseño institucional, sobrio y accesible optimizado para evaluación académica universitaria, escaneo QR de baja latencia y PWA.
colors:
  primary: "#004AC6"
  primary-hover: "#003A9E"
  secondary: "#D0E1FB"
  tertiary: "#F0F3FF"
  background: "#F9F9FF"
  surface: "#FFFFFF"
  border: "#E5E7EB"
  heading: "#111C2D"
  body: "#434655"
  placeholder: "#646878"
  neutral: "#505F76"
  warning: "#BC4800"
  warning-bg: "#FFFBEB"
  warning-border: "#FDE68A"
  error: "#BA1A1A"
  error-bg: "#FEF2F2"
  error-border: "#FECACA"
  success: "#107C41"
  success-bg: "#ECFDF5"
  success-border: "#A7F3D0"
typography:
  display:
    fontFamily: '"Public Sans", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif'
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  headline:
    fontFamily: '"Public Sans", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif'
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  section:
    fontFamily: '"Public Sans", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif'
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  title:
    fontFamily: '"Public Sans", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif'
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0em"
  body:
    fontFamily: '"Public Sans", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif'
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: '"Public Sans", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif'
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.01em"
  caption:
    fontFamily: '"Public Sans", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif'
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.01em"
  micro:
    fontFamily: '"Public Sans", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif'
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0.02em"
  badge:
    fontFamily: '"Public Sans", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif'
    fontSize: "10px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.04em"
  pdf-heading:
    fontFamily: "Helvetica-Bold"
    fontSize: "12pt"
  pdf-body:
    fontFamily: "Helvetica"
    fontSize: "10pt"
  pdf-code:
    fontFamily: "Courier"
    fontSize: "9pt"
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  "2xl": "24px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  "2xl": "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#FFFFFF"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.heading}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  button-danger:
    backgroundColor: "{colors.error}"
    textColor: "#FFFFFF"
    rounded: "{rounded.md}"
    padding: "8px 16px"
---

# SmartEval Design System

## Overview

El sistema de diseño de **SmartEval** está concebido bajo el principio de **sobriedad operativa y precisión académica**. No busca el impacto ornamental de una landing de consumo, sino la máxima legibilidad, eficiencia en tareas de alta concentración (diseño de exámenes y rúbricas) y respuesta instantánea en dispositivos móviles durante situaciones de aula (escaneo QR de evaluaciones).

El modo de interacción preponderante es **Operate** (para docentes en gestión y edición) y **Read / Fast-Access** (para estudiantes descargando y consultando material).

## Colors

La paleta institucional está anclada en el Azul Académico UTalca (`#004AC6`), proyectando rigor, formalidad y alta confiabilidad.

- **Primary (`#004AC6`):** Acciones principales, estados activos en navegación, marcas de selección, botones primarios y acentos en paneles de IA y analítica.
- **Primary Hover (`#003A9E`):** Estado *hover* y *pressed* de botones primarios.
- **Secondary (`#D0E1FB`):** Superficies de acento suave, chips informativos, selección de texto (`::selection`) y fondos de soporte.
- **Tertiary (`#F0F3FF`):** Resaltado sutil en tablas, filas seleccionadas, bloques de ayuda y fondos de campos inactivos.
- **Background (`#F9F9FF`):** Fondo global de la aplicación; un tono blanco frío que reduce la fatiga visual en comparación con el blanco puro.
- **Surface (`#FFFFFF`):** Tarjetas, contenedores de contenido, modales, cabeceras de tabla y barras laterales de navegación.
- **Border (`#E5E7EB`):** Delimitación nítida de componentes sin generar ruido visual.
- **Text & Neutrales:**
  - `heading` (`#111C2D`): Títulos de alto contraste y jerarquía.
  - `body` (`#434655`): Texto de lectura con relación de contraste > 7:1 sobre fondo claro.
  - `placeholder` (`#646878`): Pistas de texto en campos de formulario con contraste ≥ 4.8:1 sobre superficies claras (`#FFFFFF`, `#F9F9FF`, `#F0F3FF`).
  - `neutral` (`#505F76`): Metadatos, etiquetas secundarias e iconos de soporte.
- **Semántica de Estado:**
  - `warning` (`#BC4800`), `warning-bg` (`#FFFBEB`), `warning-border` (`#FDE68A`): Alertas de fecha de entrega, modificaciones pendientes y advertencias de sesión.
  - `error` (`#BA1A1A`), `error-bg` (`#FEF2F2`), `error-border` (`#FECACA`): Fallas de validación, acciones destructivas, error de red y advertencias críticas.
  - `success` (`#107C41`), `success-bg` (`#ECFDF5`), `success-border` (`#A7F3D0`): Guardado exitoso, evaluaciones publicadas y sincronización PWA completa.

> [!IMPORTANT]
> **Anti-Patrón Prohibido:** No utilizar degradados violeta/azul ("AI Purple") ni neones sobre fondos oscuros en cabeceras, tarjetas o botones. Las herramientas de Inteligencia Artificial (RAG) y los paneles de analítica emplean la paleta institucional (`#004AC6`, `primary/10`, `tertiary`) con tipografía `heading` neutra.

## Typography

La tipografía rectora del sistema es **Public Sans** (apoyada en Inter y pilas de fuentes del sistema como respaldo local), aportando personalidad institucional y diseño geométrico riguroso.

- **Display (36px / 2.25rem / 700):** Títulos principales de páginas institucionales y pantallas de bienvenida.
- **Headline (28px / 1.75rem / 700):** Cabeceras de módulo (Constructor de Plantillas, Métricas, Cursos).
- **Section (24px / 1.5rem / 700):** Subtítulos de sección y KPIs destacados.
- **Title (20px / 1.25rem / 600):** Nombres de tarjetas, secciones de acordeón y títulos de modales.
- **Body (16px / 1rem / 400):** Párrafos de instrucción, enunciados de preguntas y descripciones.
- **Label (14px / 0.875rem / 500):** Botones, controles de formulario y celdas principales de tablas.
- **Caption (12px / 0.75rem / 500):** Textos de ayuda, subtítulos de modales y notas al pie.
- **Micro (11px / 600):** Cabeceras de columna en tablas densas (`uppercase tracking-wider`), metadatos secundarios y etiquetas de navegación inferior móvil.
- **Badge (10px / 700):** Insignias de rol (`DOCENTE`, `AYUDANTE`, `ADMIN`), chips de estado (`PWA`) y contadores numéricos de notificaciones. No utilizar tamaños inferiores a `10px`.
- **Notación Matemática:** Expresiones en LaTeX renderizadas mediante KaTeX con fuentes tipográficas estándar AMS/TeX (`cmr`, `cmsy`) de escala óptica estricta.
- **Compilador PDF (`@react-pdf/renderer`):** Utiliza fuentes estándar PostScript Vectorial: `Helvetica`, `Helvetica-Bold` y `Courier` para bloques de código fuente.

## Layout

- **Estructura Base:** Cuadrícula fluida con contenedor centrado (`max-w-7xl px-4 sm:px-6 lg:px-8`).
- **Navegación Docente / Admin:** Barra lateral fija de 256px (`w-64`, colapsable a `w-20`) con área de trabajo principal desplazable.
- **Navegación Móvil / Estudiante:** Barra superior adhesiva (`h-16`) y barra inferior fija (`h-16`) con botón central prominente de escaneo QR (56×56px).
- **Ritmo Vertical:** Escala modular basada en múltiplos de 8px (`gap-2`, `gap-4`, `gap-6`, `gap-8`).
- **Lienzo de Edición (Plantillas):** Pantalla dividida (*split-screen*) de 2 paneles en escritorio (panel de bloques a la izquierda, visor Canvas de PDF a la derecha) colapsable a pestañas en pantallas < 1024px.

## Elevation & Depth

SmartEval favorece la estructuración por **delimitación de bordes y contraste tonal** por sobre sombras densas o flotantes, evitando interfaces infladas.

- **Nivel 0 (Base):** Fondo general `#F9F9FF`.
- **Nivel 1 (Superficies de Contenido):** `#FFFFFF` con borde `1px` o `1.5px border-border` y sombra sutil `var(--shadow-card)`: `0 1px 3px 0 rgba(0, 0, 0, 0.04), 0 1px 2px -1px rgba(0, 0, 0, 0.03)`.
- **Nivel 2 (Hover e Interacción):** `var(--shadow-card-hover)`: `0 4px 12px 0 rgba(0, 0, 0, 0.06), 0 2px 4px -2px rgba(0, 0, 0, 0.04)`.
- **Nivel 3 (Modales y Diálogos Flotantes):** Fondo blanco elevado con `shadow-2xl` y telón oscuro semitransparente (`bg-black/50 backdrop-blur-xs`).

## Shapes

- **Radio de Esquinas:**
  - `rounded-lg` (8px / `md`): Botones estándar, chips rectangulares e inputs compactos.
  - `rounded-xl` (12px / `lg`): Campos de búsqueda, enlaces de navegación lateral y botones móviles.
  - `rounded-2xl` (16px / `xl`): Tarjetas de evaluación, tablas, contenedores de alertas y modales.
  - `rounded-3xl` (24px / `2xl`): Contenedores heroicos o tarjetas de estado a pantalla completa.
  - `rounded-full`: Chips de estado, avatares, contadores y botón central de escaneo QR.
- **Regla Estricta de Bordes:** No combinar bordes direccionales gruesos (`border-t-2`, `border-t-4`, `border-b-4`, `border-l-4`) sobre tarjetas que posean esquinas redondeadas.
- **Retículas de Escáner QR:** Para visores de cámara y marcos de enfoque, utilizar esquinas de 90° limpias y nítidas (`border-t-2 border-l-2 border-primary` sin curvatura distorsionada) que transmiten precisión óptica.

## Components

### Botones (`.btn`)
- `.btn`: `inline-flex items-center justify-center gap-2 font-semibold rounded-lg text-base px-4 py-2 border-[1.5px] border-border`. Altura táctil mínima de 40px en escritorio y 44px en móvil.
- `.btn-primary`: Fondo `#004AC6`, texto blanco, borde `#004AC6`. En *hover*: `color-mix(in srgb, var(--color-primary) 85%, black)`.
- `.btn-secondary`: Fondo blanco, texto `#111C2D`, borde `#E5E7EB`. En *hover*: fondo `#F0F3FF`.
- `.btn-danger`: Fondo `#BA1A1A`, texto blanco, borde `#BA1A1A`. En *hover*: `color-mix(in srgb, var(--color-error) 85%, black)`.
- `.btn-filter`: Botón compacto de filtrado con foco visible `ring-2 ring-primary`.

### Modales y Diálogos (`Modal`, `ConfirmDialog`)
- Contenedor `rounded-2xl border border-border bg-surface shadow-2xl`, cabecera blanca con botón de cierre accesible (mínimo 36×36px en escritorio, 44×44px en móvil) y soporte de cierre con tecla `Escape`.

### Tablas de Datos (`Table`)
- Cabecera `bg-background border-b border-border text-micro font-bold text-neutral uppercase tracking-wider`.
- Celdas con alineación numérica tabular (`tabular-nums`) para métricas, fechas y calificaciones.

### Alertas y Feedback (`FeedbackContainer`)
- Emplean estrictamente los tokens semánticos (`bg-success-bg border-success-border text-success`, `bg-error-bg border-error-border text-error`, `bg-tertiary border-secondary text-primary`) e iconografía vectorial SVG consistente (`CircleCheckIcon`, `AlertCircleIcon`, `InfoIcon`).

### Escáner QR Móvil
- Visor de cámara centrado en tarjeta con retículas de enfoque en las 4 esquinas sin redondez contradictoria y contraste alto sobre el feed de video.

### Visor de PDF y Lienzo
- Fondo neutro grisáceo para aislar la hoja A4/Carta blanca del documento con una sombra ligera de página física. Barra de desplazamiento sutil `.custom-scrollbar` basada en `color-mix` de `--color-neutral`.

## Do's and Don'ts

### Do's:
- Mantener la jerarquía de títulos limpia y concisa: un único `h1` por vista operativa.
- Asegurar que todo elemento interactivo tenga un anillo de foco visible (`outline-2 outline-primary outline-offset-2`).
- Personalizar las superficies nativas del navegador (`::selection`, `caret-color`, `.custom-scrollbar`, `tabular-nums`) con los tokens de la paleta.
- Usar estados vacíos (*empty states*) informativos con ilustraciones o iconos institucionales y llamadas claras a la acción.
- Respetar los contratos de LaTeX sin alterar su formateo dentro de los bloques de evaluación.
- Ejecutar el detector de anti-patrones antes de dar por terminada una tarea UI (`pnpm run design:detect`).

### Don'ts:
- No aplicar degradados morados ni violetas típicos de herramientas de IA en cabeceras o tarjetas.
- No anidar tarjetas dentro de tarjetas con el mismo color de fondo sin delimitación de jerarquía.
- No usar glifos Unicode o letras sueltas (como `"i"`) en lugar de iconos SVG de trazo uniforme.
- No utilizar tamaños de fuente inferiores a `10px` (`text-badge`).
- No colocar bordes de acento superior/inferior/lateral en contenedores con bordes redondeados pronunciados.
- No usar `npm` ni `yarn` en ningún comando de instalación o build; utilizar siempre `pnpm`.
