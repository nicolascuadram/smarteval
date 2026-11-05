# Spec Delta: ai-material-generation

## MODIFIED Requirements

### Requirement: Encolamiento Asíncrono de Instrumentos Complementarios
El sistema DEBE (SHALL) permitir generar rúbricas, pautas de cotejo o solucionarios vinculados a una evaluación existente previamente generada o estructurada en JSON.

#### Scenario: Generación de rúbrica a partir de examen existente
- **WHEN** el docente envía `ref_evaluacion`, `tipo_instrumento = 'RUBRICA'` y el contenido `prueba_json`
- **THEN** el sistema encola el trabajo de elaboración de matriz de rúbrica asociada y devuelve el `job_id` correspondiente.

#### Scenario: Generación de solucionario a partir de examen existente
- **WHEN** el docente envía `ref_evaluacion`, `tipo_instrumento = 'SOLUCIONARIO'`, y el contenido base `prueba_json` o identificador de archivo de referencia
- **THEN** el sistema encola el trabajo de generación del solucionario y retorna `HTTP 202` con el `job_id` asignado.

## ADDED Requirements

### Requirement: Generación de Solucionarios y Restricción de Alcance Pedagógico
El sistema DEBE (SHALL) generar solucionarios resolviendo exclusivamente preguntas de formato acotado (selección múltiple, V/F, desarrollo breve o funciones individuales de código) a partir del documento base, absteniéndose de resolver enunciados de proyectos integrales o sistemas de software de múltiples archivos.

#### Scenario: Resolución de preguntas de examen delimitadas
- **WHEN** el documento base contiene preguntas de desarrollo conceptual, alternativas de selección múltiple o funciones simples de programación
- **THEN** el solucionario generado incluye las respuestas esperadas paso a paso, los criterios o puntajes asociados y se estructura en bloques de plantilla editables.

#### Scenario: Enunciado de proyecto de software sobredimensionado
- **WHEN** el documento base solicita la implementación de un proyecto completo de software o múltiples archivos interconectados
- **THEN** el sistema delimita la solución pedagógica proveyendo únicamente la estructura modular base o una función representativa individual, incorporando una nota explicativa pedagógica en lugar de desarrollar la solución completa del proyecto.

#### Scenario: Documento base proveniente de archivo subido
- **WHEN** el docente selecciona un archivo adjunto (PDF o DOCX) como documento base en lugar de una plantilla JSON
- **THEN** el sistema resuelve las preguntas mediante el analizador de documentos y genera las soluciones estructurándolas en bloques estándar de plantilla para permitir su posterior edición.
