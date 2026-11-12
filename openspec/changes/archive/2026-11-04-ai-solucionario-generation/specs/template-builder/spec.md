# Spec Delta: template-builder

## MODIFIED Requirements

### Requirement: Inicialización y Aplicación de Presets Pedagógicos
El sistema DEBE (SHALL) permitir inicializar un nuevo instrumento evaluativo seleccionando presets prediseñados acordes a la normativa académica institucional.

#### Scenario: Creación desde Preset de Certamen/Control
- **WHEN** un docente selecciona el preset de prueba estándar para una evaluación existente
- **THEN** el sistema inicializa un `DocumentoPlantillaJSON` con encabezado institucional precargado con los datos del curso, sección de datos del estudiante, instrucciones generales y preguntas modelo.

#### Scenario: Creación desde Preset de Rúbrica Analítica
- **WHEN** el docente selecciona el preset de rúbrica
- **THEN** el lienzo se inicializa con una matriz estructurada de 4 niveles de desempeño y criterios base que totalizan el 100% de ponderación.

#### Scenario: Creación desde Preset de Solucionario
- **WHEN** el docente selecciona el preset de solucionario
- **THEN** el lienzo se inicializa con un `DocumentoPlantillaJSON` con `tipo_plantilla = 'SOLUCIONARIO'`, encabezado institucional con título "Solucionario y Pauta de Corrección", y bloques modelo de preguntas con sus respuestas esperadas.

## ADDED Requirements

### Requirement: Soporte y Renderizado de Plantillas de Tipo Solucionario
El sistema DEBE (SHALL) reconocer `'SOLUCIONARIO'` como tipo válido de plantilla en `DocumentoPlantillaJSON`, permitiendo su edición visual mediante bloques pedagógicos estándar (`ITEM_PREGUNTA`, `CODIGO_FUENTE`, `TEXTO_LIBRE`) y su compilación fiel a PDF vectorial.

#### Scenario: Carga y edición de documento de tipo Solucionario
- **WHEN** el docente abre en `TemplateEditor` un documento generado con `tipo_plantilla = 'SOLUCIONARIO'`
- **THEN** el editor carga los bloques de preguntas y soluciones, permitiendo su modificación e inserción de nuevos bloques sin errores de validación de esquema.
