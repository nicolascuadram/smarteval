# Proposal: Configuración Flexible de Columnas en Bloque de Rúbrica (3 a 7 Niveles)

## Why
Actualmente, el bloque de matriz de rúbrica analítica (`MATRIZ_RUBRICA`) en el constructor de plantillas y en el servicio de generación con IA se encuentra limitado rígidamente a una escala canónica fija de 5 niveles de desempeño. Los docentes requieren adaptar sus instrumentos de evaluación a distintos propósitos pedagógicos (por ejemplo, rúbricas abreviadas de 3 o 4 niveles para evaluaciones formativas o talleres prácticos, o rúbricas exhaustivas de 6 o 7 niveles para proyectos terminales o defensas de tesis). Restringir la escala a 5 niveles obliga a los docentes a recurrir a herramientas externas o deja el instrumento subóptimo para sus criterios de corrección.

Esta mejora habilita al docente para seleccionar dinámicamente la cantidad de columnas/niveles en un rango seguro de 3 a 7, actualizando automáticamente la matriz con títulos y rangos de notas predefinidos según los estándares de la Universidad de Talca, preservando la capacidad de edición manual, sincronizando el esquema JSON persistido y adaptando la orquestación del modelo de lenguaje (LLM) para generar rúbricas con la dimensionalidad deseada.

## What Changes
- **Selector de Cantidad de Columnas (3 a 7):** Incorporación de un control ergonómico en la cabecera de `MatrizRubricaBloque` para elegir entre 3 y 7 niveles de desempeño.
- **Ajuste Reactivo de Niveles y Descriptores:** Al modificar la cantidad de columnas:
  - Si se incrementa el número de columnas, se generan los nuevos niveles canónicos con títulos y rangos de nota coherentes (3 a 7), agregando descriptores base o editables en los criterios existentes sin perder la información ya redactada.
  - Si se reduce el número de columnas, se recortan los niveles excedentes manteniendo intactos los descriptores de las columnas activas.
- **Catálogo de Presets por Dimensionalidad (3 a 7 niveles):** Definición de escalas estandarizadas de notas y descriptores para cada cardinalidad (3: Insuficiente, Aceptable, Sobresaliente; 4: Inicial, Básico, Competente, Avanzado; 5: Escala Canónica UTalca [Pésimo a Excelente]; 6 y 7: Variantes de alta granularidad).
- **Persistencia en Esquema JSON (`MatrizRubricaPayload`):** Soporte en `template.types.ts` y en los esquemas Pydantic de `ai-service` para almacenar explícitamente `cantidad_columnas?: number` (o inferirlo del tamaño de `niveles` garantizando validación `3 <= len(niveles) <= 7`).
- **Adaptación del Servicio de Generación IA (`ai-material-generation`):**
  - Desacoplamiento del prompt estricto de 5 niveles en `prompt_service.py`, permitiendo que el LLM proponga o reciba una configuración de 3 a 7 columnas según la complejidad del certamen o instrucción explícita del docente.
  - Soporte en `GenerarInstrumentoModal` para sugerir o parametrizar la cantidad de niveles deseada al solicitar una rúbrica.
- **Balanceo Vectorial en Compilador PDF (`PdfMatrizRubrica.tsx`):** Ajuste del cálculo proporcional de anchos de columna (`colWidthNivel`) y tipografías mínimas para que tablas de 3 a 7 columnas se rendericen armónicamente en páginas A4 y Letter sin desbordar los márgenes de página.

## Capabilities

### Modified Capabilities
- `template-builder`: Permite configurar y renderizar interactivamente matrices de rúbrica con entre 3 y 7 columnas de desempeño, soportando presets automáticos, edición de títulos y rangos de nota, y compilación PDF ajustada.
- `ai-material-generation`: Adapta los esquemas dinámicos, directrices del prompt del sistema y modal de generación para soportar la creación de rúbricas analíticas con una dimensionalidad flexible de 3 a 7 niveles.

## Impact
- **Frontend:**
  - `frontend/src/core/types/template.types.ts`: Ampliación tipada de `MatrizRubricaPayload` con campo opcional o validado `cantidad_columnas?: number`.
  - `frontend/src/components/plantillas/bloques/MatrizRubricaBloque.tsx`: Interfaz con selector de columnas, recalculador de niveles y conservador de descriptores.
  - `frontend/src/services/documents/templatePresets.ts`: Función auxiliar con presets graduados para 3, 4, 5, 6 y 7 niveles.
  - `frontend/src/components/plantillas/pdf/blocks/PdfMatrizRubrica.tsx`: Optimización de anchos proporcionales y tamaños de fuente para soportar legibilidad óptima entre 3 y 7 columnas.
  - `frontend/src/components/ia/modals/GenerarInstrumentoModal.tsx`: Parámetro opcional de número de niveles al seleccionar `RUBRICA`.
- **Backend / AI Service:**
  - `ai-service/schemas/template_schemas.py`: Validación Pydantic v2 en `MatrizRubricaPayload` (`min_length=3`, `max_length=7` en `niveles`).
  - `ai-service/services/prompt_service.py`: Actualización del prompt de rúbrica para generar esquemas válidos entre 3 y 7 niveles.
  - `ai-service/api/v1/generate.py`: Soporte para recibir `cantidad_columnas` opcional en la petición de instrumento.
