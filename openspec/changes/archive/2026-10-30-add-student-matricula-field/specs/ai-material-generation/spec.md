# Spec Delta: ai-material-generation

## ADDED Requirements

### Requirement: Compatibilidad de Esquemas de Plantillas con Campo Matrícula
El generador de scaffold y validador Pydantic del microservicio DEBE (SHALL) reconocer el campo `mostrar_matricula` en el bloque de datos del estudiante (`DatosEstudiantePayload`), asegurando coherencia bidireccional entre la estructura generada por el LLM y el lienzo del frontend.

#### Scenario: Generación determinista de scaffold con campo matrícula
- **WHEN** el servicio de generación crea los bloques deterministas institucionales para una evaluación o instrumento,
- **THEN** el bloque `DATOS_ESTUDIANTE` se instancia conforme al modelo Pydantic incluyendo `mostrar_matricula` con valor por defecto booleano.
