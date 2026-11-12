# Spec Delta: ai-material-generation

## MODIFIED Requirements

### Requirement: Parametrización y Validación en Modales de Generación Asistida
El sistema DEBE (SHALL) proveer modales de parametrización claros para la generación de evaluaciones e instrumentos, presentando instrucciones conceptuales precisas, omitiendo sugerencias numéricas prefabricadas y restringiendo los archivos seleccionables según su rol pedagógico.

#### Scenario: Generación de Instrumento restringida a documentos oficiales
- **WHEN** el docente abre el modal "Generar Instrumento de Evaluación" con IA
- **THEN** el selector de documento base filtra estrictamente archivos de tipo `DOCUMENTO` (pruebas, talleres, controles), impidiendo seleccionar otros instrumentos, e integra un selector opcional de material de apoyo restringido exclusivamente a archivos de tipo `APOYO` (diapositivas, apuntes o lecturas).

#### Scenario: Instrucciones y placeholders orientados a conceptos pedagógicos
- **WHEN** el docente interactúa con el campo de instrucciones de generación
- **THEN** el sistema presenta etiquetas, textos explicativos y placeholders orientados a contenidos y objetivos pedagógicos conceptuales, sin mostrar botones de sugerencias numéricas prefabricadas.

### Requirement: Generación de Solucionarios y Restricción de Alcance Pedagógico
El sistema DEBE (SHALL) generar solucionarios resolviendo exclusivamente preguntas de formato acotado a partir del documento base, absteniéndose de resolver proyectos integrales de software y anclando opcionalmente sus respuestas al material docente recuperado con RAG.

#### Scenario: Resolución de preguntas de examen delimitadas
- **WHEN** el documento base contiene preguntas de desarrollo conceptual, alternativas de selección múltiple o funciones simples de programación
- **THEN** el solucionario generado incluye las respuestas esperadas paso a paso, los criterios o puntajes asociados y se estructura en bloques de plantilla editables.

#### Scenario: Enunciado de proyecto de software sobredimensionado
- **WHEN** el documento base solicita la implementación de un proyecto completo de software o múltiples archivos interconectados
- **THEN** el sistema delimita la solución pedagógica proveyendo únicamente la estructura modular base o una función representativa individual, incorporando una nota explicativa pedagógica en lugar de desarrollar la solución completa del proyecto.

#### Scenario: Documento base proveniente de archivo subido
- **WHEN** el docente selecciona un archivo adjunto (PDF o DOCX) como documento base en lugar de una plantilla JSON
- **THEN** el sistema resuelve las preguntas mediante el analizador de documentos y genera las soluciones estructurándolas en bloques estándar de plantilla para permitir su posterior edición.

#### Scenario: Anclaje de respuestas al material de apoyo del docente (RAG)
- **WHEN** el docente selecciona uno o más archivos de tipo `APOYO` como contexto complementario
- **THEN** el sistema recupera mediante RAG los fragmentos pertinentes y vincula al LLM para formular las respuestas modelo, notación y justificaciones conforme a las enseñanzas de dicho material.

#### Scenario: Generación sin material de apoyo especificado (Fallback Autónomo)
- **WHEN** el docente no selecciona ningún archivo de apoyo en la parametrización
- **THEN** el sistema genera el solucionario resolviendo las preguntas a partir del documento base y el conocimiento general del modelo sin fallar ni bloquear el proceso.
