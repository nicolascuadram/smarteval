# Spec Delta: file-management

## ADDED Requirements

### Requirement: Carga Rápida desde Estado Vacío de Archivos
La tabla de archivos y recursos de evaluación DEBE (SHALL) ofrecer una llamada a la acción interactiva en su mensaje de estado vacío que permita a los gestores abrir directamente el modal de subida de material.

#### Scenario: Disparo de subida desde mensaje de tabla vacía
- **WHEN** un docente o gestor accede a la pestaña de archivos de una evaluación sin recursos registrados
- **THEN** el componente de estado vacío incluye un enlace o botón interactivo resaltado que al ser pulsado abre el modal de subida o nuevo archivo.
