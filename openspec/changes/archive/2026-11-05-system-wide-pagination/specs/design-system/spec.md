# Spec Delta: design-system

## ADDED Requirements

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
