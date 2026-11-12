# design-system Specification

## Purpose
Formalizar los contratos visuales, tokens semánticos, directrices de interacción y estándares mecánicos de calidad UI/UX para la plataforma SmartEval, integrando la metodología de Impeccable para asegurar interfaces sobrias, accesibles y libres de anti-patrones generativos.

## Requirements

### Requirement: Gobernanza de Tokens y Paleta Institucional
El sistema de diseño DEBE (SHALL) centralizar los tokens de color, espaciado, elevación y tipografía en `DESIGN.md` y sincronizarlos unívocamente con las variables `@theme` en `frontend/src/assets/styles/global.css`, anclando la identidad visual en el Azul Académico UTalca (`#004AC6`).

#### Scenario: Uso normativo del color primario y estados interactivos
- **WHEN** un componente renderiza botones primarios, enlaces destacados o bordes de selección activa
- **THEN** utiliza el token `--color-primary` (`#004AC6`) con su correspondiente estado hover (`#003A9E`) calculado mediante oscurecimiento controlado, garantizando contraste accesible sobre fondos claros.

#### Scenario: Superficies limpias y delimitación tonal
- **WHEN** se estructuran tarjetas de contenido y paneles en la interfaz
- **THEN** se emplea fondo `--color-surface` (`#FFFFFF`) con bordes nítidos `border-border` (`#E5E7EB`) y elevación sutil `var(--shadow-card)`, evitando fondos saturados o tarjetas anidadas sin jerarquía.

---

### Requirement: Prevención Determinista de Anti-Patrones de IA
La base de código DEBE (SHALL) superar sin errores las reglas del detector estático de Impeccable (`pnpm run design:detect`), prohibiendo la introducción de clichés visuales propios de código generado por LLMs.

#### Scenario: Detección de paletas artificiales de IA
- **WHEN** un desarrollador o agente incorpora degradados violeta/cyan o tonos índigo descontextualizados en cabeceras o botones
- **THEN** el comando `pnpm run design:detect` falla señalando la regla `[ai-color-palette]` e indicando su sustitución por la paleta institucional sobria.

#### Scenario: Detección de bordes incompatibles con esquinas redondeadas
- **WHEN** se intentan aplicar bordes gruesos direccionales (`border-t-4`, `border-b-4`) sobre contenedores con radio de curvatura pronunciado
- **THEN** el detector reporta `[border-accent-on-rounded]`, exigiendo el retiro del borde grueso o el uso de marcadores de esquina simétricos.

---

### Requirement: Jerarquía Tipográfica y Rigor Académico
La tipografía del sistema DEBE (SHALL) garantizar legibilidad óptima para lectura prolongada de instrumentos evaluativos y convivir de manera armónica con el renderizado de fórmulas matemáticas en LaTeX (KaTeX).

#### Scenario: Preservación de la precisión en fórmulas LaTeX
- **WHEN** se visualizan bloques de enunciados con notación matemática, física o química
- **THEN** las fuentes del sistema no alteran el interlineado ni sustituyen los glifos matemáticos nativos de KaTeX/TeX.

#### Scenario: Jerarquía tipográfica consistente
- **WHEN** se estructura una vista operativa o formulario
- **THEN** se respeta la jerarquía de un único `h1` Display, subtítulos Headline/Title proporcionales y textos de cuerpo Body de 16px con contraste superior a 4.5:1.

---

### Requirement: Ergonomía PWA y Operación Móvil en Aula
La interfaz DEBE (SHALL) adaptarse ergonómicamente a smartphones en situaciones de baja conectividad o alta prisa en el aula (escaneo de códigos QR para descarga de certámenes).

#### Scenario: Áreas táctiles mínimas para escaneo móvil
- **WHEN** el usuario interactúa con la aplicación en pantallas táctiles móviles
- **THEN** todos los controles interactivos, botones de acción y zonas de escaneo poseen una dimensión mínima de 44×44 píxeles.

#### Scenario: Indicadores visibles de foco
- **WHEN** se navega mediante teclado o dispositivos de asistencia
- **THEN** todos los elementos interactivos despliegan un anillo de foco visible de dos píxeles (`outline-2 outline-primary outline-offset-2`).

### Requirement: Estados Vacíos Accionables y Disparadores de Creación
Los componentes de estado vacío en tablas y contenedores DEBEN (SHALL) permitir invocar directamente la acción principal de creación o carga asociada, presentando un elemento interactivo resaltado que preserve la estética institucional y los requisitos de accesibilidad WCAG 2.1 AA.

#### Scenario: Renderizado de acción interactiva en TableEmptyState
- **WHEN** un contenedor o tabla renderiza el componente `TableEmptyState` y existe un flujo de creación asociado
- **THEN** la propiedad `description` o la ranura de acción renderiza un elemento interactivo resaltado (botón o enlace accesible con color primario institucional) que dispara la apertura del modal o formulario de alta.

#### Scenario: Accesibilidad y foco en disparadores de estados vacíos
- **WHEN** un usuario navega hacia el elemento interactivo dentro de un estado vacío mediante teclado o lector de pantalla
- **THEN** el disparador muestra el anillo de foco visible (`outline-2 outline-primary outline-offset-2`) y se activa mediante la tecla Enter o Espacio.

### Requirement: Componentes y Estándares de Paginación Universal
El sistema de diseño DEBE (SHALL) proveer patrones y componentes de paginación universales desacoplados de scroll que garanticen estabilidad visual absoluta (`CLS ~ 0`), dimensiones táctiles mínimas accesibles (32x32px) y una distinción clara entre paginación integrada en pie de tabla y paginación desacoplada para cuadrículas y listados.

#### Scenario: Paginación integrada en pie de tabla
- **WHEN** un componente de tabla utiliza el pie de tabla (`TableFooter`) con datos paginados
- **THEN** presenta a la izquierda el resumen "Mostrando X a Y de Z registros" y a la derecha los botones accesibles "Página anterior" y "Página siguiente", deshabilitando los controles en extremos sin desplazar la posición del cursor.

#### Scenario: Paginación desacoplada para cuadrículas y listados
- **WHEN** una vista presenta tarjetas o listados en múltiples páginas
- **THEN** renderiza un contenedor independiente con margen superior (`mt-6`), superficie sutil (`bg-surface border border-border rounded-2xl`), resumen numérico contextual y botones de avance/retroceso con estado deshabilitado accesible.

#### Scenario: Inmutabilidad estricta de scroll al cambiar de página
- **WHEN** el usuario acciona los botones de página anterior o página siguiente en cualquier tabla, cuadrícula o listado
- **THEN** el sistema no ejecuta animaciones de scroll ni altera la posición de desplazamiento de la ventana (`window.scrollTo`), permitiendo clics repetidos sin pérdida de foco ni movimiento del cursor.
