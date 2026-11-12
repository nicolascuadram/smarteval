# Design: Incorporación del Campo Matrícula en el Bloque de Datos del Estudiante

## Context

El bloque de datos del estudiante (`DATOS_ESTUDIANTE`) representa el recuadro formal de identificación colocado en la portada o primera página de instrumentos evaluativos impresos. Actualmente gestiona:
- `mostrar_nombre: boolean`
- `mostrar_rut: boolean`
- `mostrar_seccion: boolean`
- `mostrar_numero_copia: boolean`
- `mostrar_firma: boolean`
- `texto_nombre_placeholder: string`
- `etiqueta_seccion: string`

Para satisfacer el requerimiento de control institucional en exámenes presenciales, se incorpora la propiedad opcional `mostrar_matricula`. Dado que las plantillas se almacenan como documentos JSONB en PostgreSQL (`tabla_evaluacion.plantilla`) y son ensambladas/validadas por el microservicio `ai-service`, la actualización del contrato debe ser consistente entre TypeScript y Python.

```mermaid
flowchart TD
    subgraph UI ["Editor de Plantillas (Frontend)"]
        A["DatosEstudianteBloque.tsx\n(Checkbox Matrícula)"] --> B["Estado del Documento\n(useTemplateDocument)"]
        B --> C["Previsualización y Compilador PDF\n(PdfDatosEstudiante.tsx)"]
    end

    subgraph Backend ["Microservicio de IA (ai-service)"]
        D["Scaffold Determinista\n(generation_service.py)"] --> E["DatosEstudiantePayload\n(template_schemas.py)"]
        E --> F["Validación Pydantic v2\n(BloqueDatosEstudiante)"]
    end

    B -.->|Persistencia JSONB| G[("tabla_evaluacion.plantilla\n(PostgreSQL)")]
    F -.->|Entrega SSE a Frontend| B
```

---

## Goals / Non-Goals

**Goals:**
- Extender la interfaz TypeScript `DatosEstudiantePayload` con `mostrar_matricula?: boolean`.
- Añadir un control interactivo (checkbox con estilo Tailwind) en `DatosEstudianteBloque.tsx` manteniendo la grilla responsiva.
- Renderizar la fila de Matrícula en `PdfDatosEstudiante.tsx` utilizando estilos consistentes con `pdfStyles.studentFieldLabel`.
- Sincronizar el modelo Pydantic v2 `DatosEstudiantePayload` en `ai-service/schemas/template_schemas.py` con `mostrar_matricula: bool = False`.
- Actualizar `ai-service/services/generation_service.py` para instanciar el bloque con el nuevo campo.
- Garantizar 100% de compatibilidad hacia atrás con plantillas guardadas previamente.

**Non-Goals:**
- No se modifica el esquema relacional de PostgreSQL (la columna `plantilla` es JSONB schemaless).
- No se altera la nómina de estudiantes (`tabla_control_acceso`) ni la identidad (`tabla_usuario`); el campo es puramente visual en el instrumento de evaluación físico/digital.
- No se tocan otros bloques pedagógicos (preguntas, rúbricas, código, etc.).

---

## Decisions

### 1. Valor por defecto `false`
- **Decisión:** Configurar `mostrar_matricula` por defecto en `false` tanto en frontend como en backend.
- **Razón:** No todas las evaluaciones requieren matrícula obligatoria. Dejarlo inactivo por defecto evita alterar el diseño visual de plantillas ya en uso o de presets estándar, permitiendo al docente activarlo según su conveniencia.
- **Alternativa considerada:** Activarlo por defecto en `PRUEBA`. Descartado para evitar discrepancias de espacio vertical en instrumentos compactos preexistentes.

### 2. Tipado Opcional y Resiliencia en Renderizado
- **Decisión:** En TypeScript definir `mostrar_matricula?: boolean` y en el renderizador PDF comprobar `Boolean(contenido.mostrar_matricula)`.
- **Razón:** Permite que cualquier evaluación previa almacenada en base de datos o en `localStorage` (donde la propiedad no existe) se deserialice y renderice sin errores de tipo ni excepciones en runtime.
- **Alternativa considerada:** Migración masiva de JSONB en base de datos. Descartada por innecesaria y riesgosa.

### 3. Sincronización en Pydantic v2
- **Decisión:** Añadir `mostrar_matricula: bool = False` en `template_schemas.py`.
- **Razón:** Pydantic v2 valida estrictamente los payloads generados por el LLM o devueltos al cliente; declarar el campo con valor por defecto garantiza que tanto payloads con o sin la clave sean válidos.

---

## Contratos de Interfaces

### TypeScript (`frontend/src/core/types/template.types.ts`)
```typescript
export interface DatosEstudiantePayload {
    mostrar_seccion: boolean;
    mostrar_nombre: boolean;
    mostrar_rut: boolean;
    mostrar_matricula?: boolean; // Nuevo campo
    mostrar_numero_copia: boolean;
    mostrar_firma: boolean;
    texto_nombre_placeholder: string;
    etiqueta_seccion: string;
}
```

### Python / Pydantic v2 (`ai-service/schemas/template_schemas.py`)
```python
class DatosEstudiantePayload(BaseModel):
    mostrar_seccion: bool = True
    mostrar_nombre: bool = True
    mostrar_rut: bool = True
    mostrar_matricula: bool = False # Nuevo campo
    mostrar_numero_copia: bool = True
    mostrar_firma: bool = False
    texto_nombre_placeholder: str = "NOMBRE (NO LLENAR):"
    etiqueta_seccion: str = "SECCION:"
```

---

## Risks / Trade-offs

- **[Riesgo]** Discrepancias de renderizado si el PDF desborda el margen vertical en la primera página cuando todos los campos están activos.
  - **Mitigación:** `PdfDatosEstudiante.tsx` mantiene un tamaño de fuente compacto (8.5pt) y márgenes ajustados (`marginBottom: 2`), asegurando que la adición de la línea "MATRÍCULA:" no empuje las preguntas a una página no deseada.
- **[Riesgo]** Desincronización en pruebas automatizadas de generación en `ai-service`.
  - **Mitigación:** Ejecución de la suite `pytest ai-service/tests/test_template_schemas.py` y `pytest ai-service/tests/test_generation.py` tras la actualización.
