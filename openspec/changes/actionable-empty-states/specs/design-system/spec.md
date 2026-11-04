# Spec Delta: design-system

## ADDED Requirements

### Requirement: Estados Vacíos Accionables y Disparadores de Creación
Los componentes de estado vacío en tablas y contenedores DEBEN (SHALL) permitir invocar directamente la acción principal de creación o carga asociada, presentando un elemento interactivo resaltado que preserve la estética institucional y los requisitos de accesibilidad WCAG 2.1 AA.

#### Scenario: Renderizado de acción interactiva en TableEmptyState
- **WHEN** un contenedor o tabla renderiza el componente `TableEmptyState` y existe un flujo de creación asociado
- **THEN** la propiedad `description` o la ranura de acción renderiza un elemento interactivo resaltado (botón o enlace accesible con color primario institucional) que dispara la apertura del modal o formulario de alta.

#### Scenario: Accesibilidad y foco en disparadores de estados vacíos
- **WHEN** un usuario navega hacia el elemento interactivo dentro de un estado vacío mediante teclado o lector de pantalla
- **THEN** el disparador muestra el anillo de foco visible (`outline-2 outline-primary outline-offset-2`) y se activa mediante la tecla Enter o Espacio.
