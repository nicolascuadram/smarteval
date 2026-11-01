# Spec Delta: ai-material-generation

## ADDED Requirements

### Requirement: Parametrización y Validación en Modales de Generación Asistida
El sistema DEBE (SHALL) proveer modales de parametrización claros para la generación de evaluaciones e instrumentos, presentando instrucciones conceptuales precisas, omitiendo sugerencias numéricas prefabricadas y restringiendo los archivos de contexto seleccionables según el tipo de recurso solicitado.

#### Scenario: Generación de Instrumento restringida a documentos oficiales
- **WHEN** el docente abre el modal "Generar Instrumento de Evaluación" con IA
- **THEN** el selector de archivos de referencia filtra estrictamente el material disponible mostrando únicamente archivos de tipo `DOCUMENTO` (pruebas, talleres, controles), impidiendo seleccionar otros instrumentos o archivos de apoyo.

#### Scenario: Instrucciones y placeholders orientados a conceptos pedagógicos
- **WHEN** el docente interactúa con el campo de instrucciones de generación
- **THEN** el sistema presenta etiquetas, textos explicativos y placeholders orientados a contenidos y objetivos pedagógicos conceptuales, sin mostrar botones de sugerencias numéricas prefabricadas.
