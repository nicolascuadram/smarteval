# Spec Delta: ai-material-generation

## MODIFIED Requirements

### Requirement: Parametrización y Validación en Modales de Generación Asistida
El sistema DEBE (SHALL) proveer modales de parametrización claros para la generación de evaluaciones e instrumentos, presentando instrucciones conceptuales precisas, omitiendo sugerencias numéricas prefabricadas y restringiendo los archivos seleccionables según su rol pedagógico y su compatibilidad técnica de indexación vectorial.

#### Scenario: Generación de Instrumento restringida a documentos oficiales
- **WHEN** el docente abre el modal "Generar Instrumento de Evaluación" con IA
- **THEN** el selector de documento base filtra estrictamente archivos de tipo `DOCUMENTO`, e integra un selector opcional de material de apoyo restringido exclusivamente a archivos de tipo `APOYO` que cumplan la lista blanca de formatos indexables (`isIndexableFileType`) que se muestra únicamente cuando el tipo de instrumento seleccionado sea `'SOLUCIONARIO'` (ocultándose para rúbricas y pautas de cotejo).

#### Scenario: Instrucciones y placeholders orientados a conceptos pedagógicos
- **WHEN** el docente interactúa con el campo de instrucciones de generación
- **THEN** el sistema presenta etiquetas, textos explicativos y placeholders orientados a contenidos y objetivos pedagógicos conceptuales, sin mostrar botones de sugerencias numéricas prefabricadas.

#### Scenario: Estandarización de selector de contexto de apoyo en documentos de evaluación
- **WHEN** el docente abre el modal "Generar Documento de Evaluación" con IA
- **THEN** el selector de documentos de contexto filtra estrictamente archivos con `tipo_documento = 'APOYO'` que pertenezcan a la lista blanca de formatos indexables (`isIndexableFileType`), utiliza el componente estandarizado con insignias de estado de indexación e iconografía dinámica según el formato, omitiendo documentos de evaluación, instrumentos previos y formatos no indexables (como audio, video local, video web o ejecutables).
