# Spec Delta: ai-material-generation

## MODIFIED Requirements

### Requirement: Encolamiento Asíncrono de Instrumentos Complementarios
El sistema DEBE (SHALL) permitir generar rúbricas, pautas de cotejo o solucionarios vinculados a una evaluación existente previamente generada o estructurada en JSON.

#### Scenario: Generación de rúbrica a partir de examen existente
- **WHEN** el docente envía `ref_evaluacion`, `tipo_instrumento = 'RUBRICA'`, el contenido `prueba_json` y opcionalmente `cantidad_columnas` (entre 3 y 7)
- **THEN** el sistema encola el trabajo de elaboración de matriz de rúbrica asociada con la dimensionalidad requerida y devuelve el `job_id` correspondiente.

#### Scenario: Generación de solucionario a partir de examen existente
- **WHEN** el docente envía `ref_evaluacion`, `tipo_instrumento = 'SOLUCIONARIO'`, y el contenido base `prueba_json` o identificador de archivo de referencia
- **THEN** el sistema encola el trabajo de generación del solucionario y retorna `HTTP 202` con el `job_id` asignado.

## ADDED Requirements

### Requirement: Generación de Rúbricas Analíticas con Dimensionalidad Adaptativa (3 a 7 Niveles)
El servicio de IA DEBE (SHALL) adaptar las directrices del prompt del sistema y la validación del esquema JSON para que el LLM genere matrices de rúbrica con entre 3 y 7 niveles de desempeño, respetando la cardinalidad solicitada por el docente o deduciendo autónomamente la cantidad óptima en dicho rango según la complejidad evaluativa.

#### Scenario: Generación de rúbrica con cantidad explícita de niveles
- **WHEN** el docente o el payload de generación especifica una cantidad de columnas N (donde 3 <= N <= 7)
- **THEN** el prompt de IA instruye estrictamente generar una matriz con N niveles de desempeño graduados, validando que el objeto JSON resultante contenga exactamente N elementos en la lista `niveles` y que cada criterio tenga descriptores asociados para cada uno de dichos N niveles.

#### Scenario: Generación autónoma de rúbrica dentro del rango seguro
- **WHEN** no se especifica una cantidad fija de columnas para la rúbrica
- **THEN** el LLM selecciona pedagógicamente la cantidad de niveles adecuada entre 3 y 7 (priorizando la escala canónica de 5 niveles de la Universidad de Talca por defecto), garantizando que la suma de ponderaciones de los criterios totalice exactamente 100%.

#### Scenario: Rechazo de estructuras con cardinalidad fuera de rango
- **WHEN** la salida del LLM produce una matriz de rúbrica con menos de 3 o más de 7 niveles de desempeño
- **THEN** la capa de validación Pydantic del servicio de IA rechaza la estructura e instruye la autocorrección o fallback con la escala estándar de 5 niveles.
