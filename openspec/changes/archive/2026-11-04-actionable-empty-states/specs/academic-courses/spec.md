# Spec Delta: academic-courses

## ADDED Requirements

### Requirement: Acciones de Creación en Estados Vacíos Académicos
Las vistas de cursos y gestión de equipo DEBEN (SHALL) permitir al usuario autenticado con permisos iniciar la creación o adición correspondiente interactuando directamente sobre el mensaje central cuando no existen elementos registrados.

#### Scenario: Disparo de alta de curso desde estado vacío en CoursesList
- **WHEN** un docente accede a su catálogo de cursos y la lista se encuentra vacía
- **THEN** el mensaje central renderiza un elemento interactivo que al ser pulsado abre inmediatamente el modal de creación de curso.

#### Scenario: Disparo de alta de gestores desde estado vacío en GestoresManager
- **WHEN** un docente titular o administrador visualiza la nómina de gestores y no hay co-docentes o ayudantes asignados
- **THEN** el mensaje descriptivo de la sección vacía incluye un disparador interactivo que abre el modal para agregar colaboradores al curso.
