# Design: Generación Asistida de Solucionarios con IA y Salvaguardas Pedagógicas

## Context
Actualmente SmartEval implementa la generación asíncrona no bloqueante de evaluaciones e instrumentos complementarios (Rúbricas Analíticas y Listas de Cotejo) coordinando el frontend Astro/React, el BFF SSR y el microservicio FastAPI (`ai-service`). El usuario requiere incorporar un tercer instrumento: **Solucionarios** (`SOLUCIONARIO`), el cual extrae las preguntas de una evaluación base y genera las respuestas modelo oficiales estructuradas en el esquema de bloques de plantilla de SmartEval.

Ver motivación y antecedentes en [proposal.md](file:///c:/Users/nikoc/Desktop/Github/smarteval/openspec/changes/ai-solucionario-generation/proposal.md).

## Goals / Non-Goals

**Goals:**
- Extender los contratos de datos en frontend y backend para soportar `SOLUCIONARIO` como instrumento generativo y tipo de plantilla.
- Diseñar el flujo de resolución de preguntas a partir de dos modalidades de documento base:
  1. Documento de plantilla JSON existente (`prueba_json` con bloques `ITEM_PREGUNTA`).
  2. Archivo adjunto subido en PDF o DOCX resuelto mediante `document_resolver.py` y `resumen_preguntas`.
- Formular prompts especializados en `prompt_service.py` con directivas claras de respuesta modelo (alternativa correcta explicada, desarrollo con criterios de asignación de puntaje parcial, código atómico).
- Implementar **salvaguardas pedagógicas anti-abuso**: rechazar o acotar la resolución de proyectos de software extensos (múltiples módulos o repositorios), limitando la generación de código a funciones o algoritmos atómicos individuales con nota pedagógica aclaratoria.
- Garantizar que el payload resultante cumpla el 100% de la especificación `DocumentoPlantillaJSON` para permitir su visualización, edición y compilación a PDF vectorial en `TemplateEditor`.

**Non-Goals:**
- No incluye calificación automatizada ni comparación de entregas reales de estudiantes contra el solucionario.
- No incluye generación de solucionarios "en blanco" o desacoplados de una evaluación o archivo base.
- No modifica las políticas de seguridad RLS ni agrega tablas a PostgreSQL.

---

## Architecture & Data Flow

### Diagrama de Secuencia: Flujo de Generación de Solucionario
```mermaid
sequenceDiagram
    autonumber
    actor Docente
    participant Modal as GenerarInstrumentoModal
    participant Manager as AiGenerationManager
    participant BFF as Astro BFF (/api/generate/instrument)
    participant FastApi as FastAPI (ai-service)
    participant Resolver as DocumentResolver
    participant PromptSvc as PromptService
    participant LLM as Modelo IA (OpenRouter)
    participant Validator as Pydantic Validator
    participant DB as Supabase DB & Storage
    participant Editor as TemplateEditor

    Docente->>Modal: Selecciona "Solucionario", archivo base e instrucciones
    Modal->>Manager: launchInstrument(tipo='SOLUCIONARIO', baseDoc, prompt)
    Manager->>BFF: POST /api/generate/instrument
    BFF->>FastApi: POST /api/v1/generate/instrument (Job encolado)
    FastApi-->>BFF: 202 Accepted { job_id }
    BFF-->>Manager: 202 Accepted (Inicia SSE y Widget)

    Note over FastApi, Resolver: Paso 1: Extracción de Preguntas Base
    alt Documento Base es Plantilla JSON
        FastApi->>Resolver: Extraer preguntas desde bloques ITEM_PREGUNTA
    else Documento Base es Archivo Subido (PDF/DOCX)
        FastApi->>Resolver: Parsear texto y resumir preguntas mediante analizador
    end
    Resolver-->>FastApi: resumen_preguntas

    Note over FastApi, PromptSvc: Paso 2: Construcción de Prompt con Salvaguardas
    FastApi->>PromptSvc: build_instrument_prompt(tipo='SOLUCIONARIO', resumen_preguntas, instrucciones)
    PromptSvc-->>FastApi: (System Prompt, User Prompt) con directiva anti-abuso

    Note over FastApi, LLM: Paso 3: Inferencia del Modelo IA
    FastApi->>LLM: Generación estructurada de respuestas esperadas en JSON
    LLM-->>FastApi: Bloques de Solución (SECCION_TITULO, ITEM_PREGUNTA, TEXTO_LIBRE, CODIGO_FUENTE)

    Note over FastApi, Validator: Paso 4: Ensamblaje y Validación Pydantic
    FastApi->>Validator: Ensambla DocumentoPlantillaJSON (versión 1) y valida esquema
    Validator-->>FastApi: Documento validado exitosamente

    Note over FastApi, DB: Paso 5: Persistencia
    FastApi->>DB: Guarda registro en tabla_archivo (origen='IA', datos_plantilla JSONB) y compila PDF
    FastApi-->>BFF: Evento SSE 'completed' { archivo_id, url_editor }
    BFF-->>Manager: Actualiza Widget a COMPLETADO
    Docente->>Manager: Hace clic en "Abrir en Editor"
    Manager->>Editor: Redirige a /plantilla?archivoId=...
```

---

## Data Contracts & Type Schemas

### 1. TypeScript Contracts (Frontend)

En `frontend/src/core/types/template.types.ts`:
```typescript
export type TipoPlantilla = 
    | 'PRUEBA' 
    | 'RUBRICA' 
    | 'PAUTA_COTEJO' 
    | 'SOLUCIONARIO' 
    | 'PERSONALIZADA';
```

En `frontend/src/services/ai/AiService.ts`:
```typescript
export type TipoInstrumentoGenerativo = 'RUBRICA' | 'PAUTA_COTEJO' | 'SOLUCIONARIO';
```

### 2. Python / Pydantic Schemas (ai-service)

En `ai-service/schemas/template_schemas.py`:
```python
TipoPlantilla = Literal["PRUEBA", "RUBRICA", "PAUTA_COTEJO", "SOLUCIONARIO", "PERSONALIZADA"]

BloqueSolucionario = Annotated[
    Union[
        BloqueSeccionTitulo,
        BloqueItemPregunta,
        BloqueCodigoFuente,
        BloqueTextoLibre,
        BloqueInstruccionesGenerales,
    ],
    Field(discriminator="tipo"),
]

class RespuestaBloquesSolucionarioJSON(BaseModel):
    """
    Estructura simplificada requerida al LLM para Solucionarios y Pautas de Corrección.
    """
    bloques: list[BloqueSolucionario] = Field(
        default_factory=list,
        description="Lista de bloques con preguntas, respuestas modelo y criterios de corrección",
    )

class DocumentoSolucionarioJSON(BaseModel):
    version: Literal[1] = 1
    tipo_plantilla: Literal["SOLUCIONARIO"] = "SOLUCIONARIO"
    titulo_documento: str
    configuracion_global: ConfiguracionGlobal = Field(default_factory=ConfiguracionGlobal)
    bloques: list[BloqueSolucionario] = Field(default_factory=list)
```

En `ai-service/api/v1/generate.py`:
```python
class GenerateInstrumentRequest(BaseModel):
    ref_evaluacion: UUID
    tipo_instrumento: Literal["RUBRICA", "PAUTA_COTEJO", "SOLUCIONARIO"] = Field(default="RUBRICA")
    prueba_json: dict[str, Any]
    ref_archivo_base: UUID | None = None
    instrucciones: str | None = ""
    modelo_override: str | None = None
    contexto_adicional: dict[str, Any] | None = Field(default_factory=dict)
    job_id: str | None = None
    ref_gestor: UUID | None = None
    nombre_docente: str | None = None
    titulo_documento: str | None = None
```

---

## Prompt Engineering & Guardrails

### System Prompt Especializado (`SOLUCIONARIO`) en `prompt_service.py`
El system prompt para solucionarios instruye al modelo a comportarse como un **Docente y Corrector Experto de la Universidad de Talca**:
1. **Identificación de Preguntas:** Analizar cada una de las preguntas presentes en la evaluación base.
2. **Formato de Respuestas por Tipo de Pregunta:**
   - **Selección Múltiple:** Conservar el enunciado y las alternativas originales, indicar explícitamente la alternativa correcta (ej: `"respuesta_correcta": "B"`), y añadir un bloque `TEXTO_LIBRE` con estilo `DESTACADO` justificando por qué esa alternativa es la correcta y descartando los distractores comunes.
   - **Verdadero o Falso:** Indicar el valor de verdad (V/F) y redactar la justificación pedagógica obligatoria.
   - **Desarrollo Conceptual y Ejercicios Numéricos:** Presentar la solución canónica esperada paso a paso, junto con un desglose de asignación de puntaje parcial (desglose de criterios de corrección para el evaluador).
   - **Preguntas de Programación:** Proveer una función o algoritmo atómico en un bloque `CODIGO_FUENTE` con sintaxis limpia, comentarios pedagógicos y casos de prueba representativos.
3. **Salvaguarda Pedagógica Anti-Abuso (Inviolable):**
   - El sistema NO desarrollará proyectos de software completos, arquitecturas multi-módulo ni aplicaciones cliente-servidor extensas.
   - Si la evaluación base describe un enunciado de proyecto complejo, el modelo resolverá únicamente una función elemental clave o la especificación técnica resumida, incorporando de manera obligatoria el bloque:
     > `[NOTA PEDAGÓGICA: SmartEval provee solucionarios modelo para preguntas y ejercicios concretos. En proyectos extensos, se presenta únicamente la firma y lógica de la función núcleo para orientar la corrección docente.]`

---

## Decisions & Alternatives Considered

### Decision 1: Reutilizar la ruta `POST /api/v1/generate/instrument` vs Crear `/generate/solucionario`
- **Elección:** Reutilizar `POST /api/v1/generate/instrument` pasando `tipo_instrumento = 'SOLUCIONARIO'`.
- **Razón:** El solucionario es conceptualmente un instrumento complementario que depende de una evaluación base (`ref_archivo_base` o `prueba_json`). Toda la infraestructura de tracking SSE, heartbeat, resolución de documento base con `document_resolver.py` y persistencia ya está unificada en este endpoint.
- **Alternativa Descartada:** Crear un endpoint separado duplicaría el 90% de la lógica de encolamiento, streaming y resolución de archivos.

### Decision 2: Representación de Soluciones en el Lienzo de Plantillas
- **Elección:** Utilizar bloques nativos de SmartEval (`ITEM_PREGUNTA`, `TEXTO_LIBRE` con estilo `DESTACADO`, `CODIGO_FUENTE`, `SECCION_TITULO`).
- **Razón:** Permite al docente abrir de inmediato el solucionario en `TemplateEditor`, editar cualquier respuesta, ajustar puntajes o reordenar bloques con el mismo motor de renderizado y compilación PDF existente, sin requerir nuevos componentes gráficos de bloques.
- **Alternativa Descartada:** Crear un bloque especial monolítico `BLOQUE_SOLUCIONARIO` habría requerido nuevos componentes de renderizado Canvas y PDF, complicando innecesariamente la arquitectura.

### Decision 3: Interfaz de Selección en `GenerarInstrumentoModal`
- **Elección:** Reorganizar la cuadrícula de selección de 2 columnas a 3 columnas responsivas (`grid-cols-1 sm:grid-cols-3`):
  1. Rúbrica Analítica (Azul UTalca con ícono de tabla)
  2. Lista de Cotejo (Ícono de checklist)
  3. Solucionario Oficial (Ícono de archivo con respuestas/medalla)
- **Razón:** Mantiene una jerarquía visual sobria, sin saturación, alineada a `DESIGN.md` y coherente con las directrices de Impeccable.

---

## Risks / Trade-offs

| Riesgo | Mitigación |
| :--- | :--- |
| **Documentos base con enunciados extensos de proyectos de software** que agotan tokens de salida del LLM | Instrucción estricta en el System Prompt delimitando la respuesta a funciones elementales atómicas e inyectando la nota pedagógica orientativa. |
| **Archivos base externos en PDF o Word con preguntas mal delimitadas** | `document_resolver.py` extrae el texto y genera un resumen estructurado previo. Si no detecta preguntas numeradas, el prompt formula respuestas a los temas principales detectados. |
| **Confusión visual entre la prueba original y el solucionario** | El encabezado institucional del solucionario se titula explícitamente "SOLUCIONARIO Y PAUTA DE CORRECCIÓN", y las respuestas esperadas utilizan el estilo semántico `DESTACADO`. |

---

## Database & Security Impact

- **Esquema de Base de Datos:** Cero cambios en tablas de Supabase. La columna `datos_plantilla` en `tabla_archivo` es `JSONB` y almacena el documento con `tipo_plantilla = 'SOLUCIONARIO'`. La restricción `chk_archivo_datos_plantilla` acepta `origen IN ('PLANTILLA', 'IA')`, lo cual se cumple rigurosamente.
- **Políticas RLS:** Los archivos generados se crean con `tipo_documento = 'INSTRUMENTO'` y `estado_visibilidad = 'OCULTO'`, accesibles únicamente para el docente creador y ayudantes autorizados según las políticas vigentes de `tabla_archivo`.
