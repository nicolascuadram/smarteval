# Spec Delta: evaluation-lifecycle

## ADDED Requirements

### Requirement: Creación Rápida desde Estado Vacío de Evaluaciones
La tabla de evaluaciones del curso DEBE (SHALL) proveer un disparador interactivo en su mensaje de estado vacío que permita a los docentes y gestores autorizados abrir el modal de creación de evaluación directamente.

#### Scenario: Disparo de creación desde mensaje de tabla vacía
- **WHEN** un docente o gestor visualiza la lista de evaluaciones de un curso y no existen evaluaciones creadas
- **THEN** el componente de estado vacío presenta una llamada a la acción interactiva que, al ser activada, abre el modal de creación de evaluación sin requerir que el usuario busque el botón superior.
