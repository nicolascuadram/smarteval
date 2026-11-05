# Proposal: Generación Asistida de Solucionarios con IA

## Why
Actualmente los docentes en SmartEval pueden generar evaluaciones completas e instrumentos complementarios tales como Rúbricas Analíticas (`RUBRICA`) y Listas de Cotejo (`PAUTA_COTEJO`). Sin embargo, carecen de una herramienta automatizada para generar el **Solucionario oficial** (hoja de respuestas modelo y criterios de corrección) correspondiente a una evaluación ya diseñada.

La creación manual de solucionarios consume un tiempo considerable de los docentes y ayudantes de cátedra. Al incorporar la generación con IA de solucionarios basados en un documento previo (sea una evaluación creada en la plataforma o un archivo PDF/Word subido), se completa la suite de instrumentos docentes oficiales. Asimismo, se establecen salvaguardas explícitas para acotar las soluciones a preguntas pedagógicamente delimitadas (selección múltiple, V/F, desarrollo breve/medio y funciones atómicas de código), evitando abusos o intentos de resolver proyectos completos de software.

## What Changes
- **Extensión de Tipos de Instrumentos**: Inclusión de `'SOLUCIONARIO'` en los enumerados `TipoInstrumentoGenerativo` y `TipoPlantilla` en frontend (`AiService.ts`, `template.types.ts`) y backend IA (`template_schemas.py`, `generate.py`).
- **Parametrización en UI Docente**: Adición de la tarjeta/opción "Solucionario (Respuestas Modelo y Pauta de Corrección)" en `GenerarInstrumentoModal.tsx`, adaptando placeholders y recomendaciones pedagógicas.
- **Pipeline de Generación de Solucionario en Microservicio de IA**:
  - Nuevo prompt especializado en `prompt_service.py` para la síntesis de solucionarios a partir del documento base contextual.
  - Extracción y mapeo de preguntas tanto desde la estructura JSON de la plantilla (`ITEM_PREGUNTA`) como desde fragmentos de texto de archivos externos parseados (PDF/DOCX vía `document_resolver.py`).
  - Formateo estricto del solucionario generado como `DocumentoPlantillaJSON` estándar editable en el constructor visual de plantillas (`TemplateEditor`).
- **Salvaguardas Pedagógicas Anti-Abuso (Guardrails)**:
  - Directiva explícita en el LLM para restringir la resolución a formatos de preguntas directos y concretos (preguntas abiertas, selección múltiple, verdadero/falso, cálculo paso a paso, funciones de código elementales).
  - Rechazo/advertencia pedagógica ante requerimientos que soliciten resolver proyectos extensos de desarrollo de software (arquitecturas completas, múltiples módulos o repositorios de código).
- **Preset y Soporte en Template Builder**:
  - Incorporación de preset de solucionario (`crearPresetSolucionario`) y metadatos visuales correspondientes en `templatePresets.ts` y vistas del editor.

## Capabilities

### New Capabilities
*(Ninguna. La funcionalidad se integra armoniosamente dentro de las capacidades existentes).*

### Modified Capabilities
- `ai-material-generation`: Se modifica para incorporar el instrumento `SOLUCIONARIO` en el encolamiento asíncrono, la parametrización de modales, el prompt de resolución de preguntas y las reglas de restricción pedagógica ante enunciados sobredimensionados.
- `template-builder`: Se modifica para registrar el tipo de plantilla `'SOLUCIONARIO'` en el contrato de datos `DocumentoPlantillaJSON`, garantizando su renderizado, edición y compilación a PDF vectorial.

## Out of Scope
- Generación de solucionarios en el vacío sin un documento o archivo de evaluación de referencia.
- Generación de soluciones para proyectos integrales de software de múltiples archivos o aplicaciones cliente-servidor completas.
- Calificación o corrección automática directa de respuestas de estudiantes frente al solucionario (módulo futuro de corrección asistida).

## Impact
- **Frontend**:
  - `frontend/src/core/types/template.types.ts`: Actualización de unión de tipos `TipoPlantilla`.
  - `frontend/src/services/ai/AiService.ts`: Actualización de `TipoInstrumentoGenerativo`.
  - `frontend/src/components/ia/modals/GenerarInstrumentoModal.tsx`: Nuevo radio button e instrucciones para Solucionario.
  - `frontend/src/services/documents/templatePresets.ts`: Preset de solucionario base y etiquetas descriptivas.
  - `frontend/src/components/plantillas/PlantillasView.tsx`: Insignia y soporte visual para solucionarios.
- **Microservicio de IA (Python/FastAPI)**:
  - `ai-service/schemas/template_schemas.py`: Soporte de `SOLUCIONARIO` en esquemas Pydantic v2.
  - `ai-service/services/prompt_service.py`: Diseños de prompt para extracción de preguntas y resolución estructurada.
  - `ai-service/services/generation_service.py`: Bifurcación y validación del flujo generativo de solucionario.
- **Base de Datos**:
  - Sin migraciones requeridas (`datos_plantilla` es JSONB y `tabla_archivo.tipo_documento = 'INSTRUMENTO'` ya es soportado).
