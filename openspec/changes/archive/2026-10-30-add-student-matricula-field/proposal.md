# Proposal: Incorporación del Campo Matrícula en el Bloque de Datos del Estudiante

## Why

Actualmente, el bloque tipado de identificación formal del estudiante (`DATOS_ESTUDIANTE`) en el módulo de plantillas (`template-builder`) permite configurar la visualización de Nombre, RUT, Sección/Grupo y Número de Copia/Asiento. Sin embargo, en diversas carreras y evaluaciones universitarias es mandatorio que el estudiante consigne su número de Matrícula institucional como identificador unívoco para el control de entrega o corrección ciega.

Asimismo, al actualizar el esquema de bloques de plantillas en el frontend, es imperativo sincronizar el esquema Pydantic y el generador de scaffold en el microservicio de IA (`ai-service`), asegurando que las plantillas generadas o interpretadas por los modelos LLM reconozcan y respeten la propiedad `mostrar_matricula` de forma consistente.

## What Changes

- **Extensión del Contrato de Datos del Bloque Estudiante:** Incorporación del campo booleano opcional `mostrar_matricula?: boolean` (valor por defecto: `false`) en la interfaz `DatosEstudiantePayload` de TypeScript y en el modelo `DatosEstudiantePayload` de Pydantic v2 en `ai-service`.
- **Actualización de la Interfaz del Bloque (`DatosEstudianteBloque`):** Adición de un control interactivo (checkbox) para activar o desactivar la casilla "Matrícula" dentro de la configuración del recuadro formal.
- **Soporte en el Motor de Renderizado PDF (`PdfDatosEstudiante`):** Renderizado condicional de la línea formal `"MATRÍCULA: ______________________"` en la portada o encabezado de la evaluación cuando la opción esté activa.
- **Sincronización en Presets y Creación Rápida:** Actualización de las plantillas base en `templatePresets.ts` y en el menú de agregar bloques `AddBlockMenu.tsx`.
- **Actualización del Microservicio de IA (`ai-service`):**
  - Actualización del esquema `DatosEstudiantePayload` en `ai-service/schemas/template_schemas.py` con `mostrar_matricula: bool = False`.
  - Actualización del constructor de bloques en `ai-service/services/generation_service.py`.
  - Actualización de las suites de pruebas unitarias en `test_template_schemas.py` y `test_generation.py`.

## Capabilities

### New Capabilities
<!-- Ninguna nueva capacidad; se refina el comportamiento de capacidades existentes -->

### Modified Capabilities
- `template-builder`: Se modifica el requerimiento de catálogo de bloques tipados y renderizado PDF para soportar el campo "Matrícula" en el recuadro formal de identificación del estudiante.
- `ai-material-generation`: Se actualiza el contrato canónico de esquemas de plantillas (`DatosEstudiantePayload`) compartido con los prompts y validadores Pydantic del motor generativo.

## Impact

- **Frontend:**
  - `frontend/src/core/types/template.types.ts`: Ampliación de la interfaz `DatosEstudiantePayload`.
  - `frontend/src/components/plantillas/bloques/DatosEstudianteBloque.tsx`: Nuevo switch/checkbox de UI.
  - `frontend/src/components/plantillas/pdf/blocks/PdfDatosEstudiante.tsx`: Inclusión de la fila de Matrícula en React-PDF.
  - `frontend/src/services/documents/templatePresets.ts` y `AddBlockMenu.tsx`: Valores por defecto.
- **Backend / AI Service:**
  - `ai-service/schemas/template_schemas.py`: Modelo Pydantic `DatosEstudiantePayload`.
  - `ai-service/services/generation_service.py`: Generación determinista de scaffold.
  - `ai-service/tests/test_template_schemas.py`: Verificación de serialización y deserialización.
- **Compatibilidad hacia atrás:** 100% retrocompatible. Las evaluaciones existentes que no posean `mostrar_matricula` asumirán `false` por defecto sin alterar el diseño visual existente.
