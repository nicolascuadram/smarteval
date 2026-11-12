# Design: Configuración Flexible de Columnas en Bloque de Rúbrica (3 a 7 Niveles)

## Context
Ver `proposal.md` y `specs/template-builder/spec.md`. Actualmente, la matriz de rúbrica analítica (`MATRIZ_RUBRICA`) tiene una dimensionalidad prefijada a 5 columnas ("PÉSIMO", "INSATISFACTORIO", "REGULAR", "SATISFACTORIO", "EXCELENTE"). Los docentes necesitan poder utilizar rúbricas con entre 3 y 7 niveles según el tipo de instrumento (formativo, sumativo o proyecto complejo).

## Goals / Non-Goals

**Goals:**
- Proveer un selector interactivo (3 a 7 columnas) en el encabezado de `MatrizRubricaBloque.tsx`.
- Ofrecer presets institucionales preconfigurados (títulos de nivel y rangos de notas estándar) para cada cantidad de columnas (3, 4, 5, 6 y 7), manteniendo la total libertad del docente para editar sus textos y notas.
- Preservar coherentemente los descriptores existentes al cambiar la cantidad de columnas (añadir columnas no borra lo redactado; reducir columnas recorta con seguridad).
- Sincronizar el payload `MatrizRubricaPayload` tanto en TypeScript (`template.types.ts`) como en Pydantic v2 (`template_schemas.py`).
- Adaptar el servicio de generación con IA (`ai-service`) y el modal `GenerarInstrumentoModal.tsx` para permitir seleccionar la cantidad deseada o inferirla pedagógicamente entre 3 y 7 niveles.
- Ajustar el renderizado vectorial en `@react-pdf/renderer` (`PdfMatrizRubrica.tsx`) calculando anchos dinámicos y escalas tipográficas proporcionales según el número de niveles para garantizar legibilidad óptima.

**Non-Goals:**
- No se permiten rúbricas con menos de 3 columnas (se desnaturaliza la rúbrica analítica convirtiéndose en lista de cotejo o binaria).
- No se permiten rúbricas con más de 7 columnas (inviable en ancho de página estándar A4/Letter y pedagógicamente desaconsejado por saturación cognitiva).
- No se alteran las listas de cotejo (`TABLA_LISTA_COTEJO`) ni otros bloques del editor.

---

## Decisions

### 1. Catálogo Canónico de Presets de Niveles (3 a 7)
Para garantizar coherencia pedagógica con la escala de calificaciones de la Universidad de Talca (1.0 a 7.0), se implementa una función pura [`obtenerNivelesPorDefecto(cantidad: number): NivelDesempeno[]`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/documents/templatePresets.ts):

| Cardinalidad | Niveles Canónicos (Título, Rango, Puntos) |
| :--- | :--- |
| **3 Columnas** | 1. **INSUFICIENTE** `(1.0 – 3.9)` [1 pt]<br>2. **ACEPTABLE** `(4.0 – 5.9)` [2 pts]<br>3. **SOBRESALIENTE** `(6.0 – 7.0)` [3 pts] |
| **4 Columnas** | 1. **INICIAL** `(1.0 – 3.9)` [1 pt]<br>2. **BÁSICO** `(4.0 – 4.9)` [2 pts]<br>3. **COMPETENTE** `(5.0 – 5.9)` [3 pts]<br>4. **AVANZADO** `(6.0 – 7.0)` [4 pts] |
| **5 Columnas (Canónica UTalca)** | 1. **PÉSIMO** `(1.0)` [1 pt]<br>2. **INSATISFACTORIO** `(2.0 – 3.9)` [2 pts]<br>3. **REGULAR** `(4.0 – 4.9)` [3 pts]<br>4. **SATISFACTORIO** `(5.0 – 5.9)` [4 pts]<br>5. **EXCELENTE** `(6.0 – 7.0)` [5 pts] |
| **6 Columnas** | 1. **MUY DEFICIENTE** `(1.0 – 1.9)` [1 pt]<br>2. **DEFICIENTE** `(2.0 – 3.9)` [2 pts]<br>3. **ACEPTABLE** `(4.0 – 4.9)` [3 pts]<br>4. **BUENO** `(5.0 – 5.9)` [4 pts]<br>5. **MUY BUENO** `(6.0 – 6.5)` [5 pts]<br>6. **EXCELENTE** `(6.6 – 7.0)` [6 pts] |
| **7 Columnas** | 1. **PÉSIMO** `(1.0)` [1 pt]<br>2. **MUY INSATISFACTORIO** `(2.0 – 2.9)` [2 pts]<br>3. **INSATISFACTORIO** `(3.0 – 3.9)` [3 pts]<br>4. **REGULAR** `(4.0 – 4.9)` [4 pts]<br>5. **BUENO** `(5.0 – 5.9)` [5 pts]<br>6. **MUY BUENO** `(6.0 – 6.5)` [6 pts]<br>7. **EXCELENTE** `(6.6 – 7.0)` [7 pts] |

*Alternativas consideradas:* Permitir añadir/quitar columnas una a una con botones "+" y "-". Se descartó porque los docentes prefieren fijar una escala coherente de evaluación (ej. "quiero una rúbrica de 4 niveles") en lugar de tener que reconfigurar manualmente todos los rangos matemáticos de notas.

---

### 2. Flujo de Transición y Preservación de Datos al Cambiar Columnas
Al seleccionar una nueva cantidad $N \in [3, 7]$:
1. Se obtienen los $N$ niveles canónicos base de la escala.
2. Si la cantidad anterior era $M$:
   - Para los niveles que coinciden por índice $i < \min(M, N)$, si el usuario había personalizado el `titulo` o `rango_nota`, ¿se conserva o se actualiza?
   - **Regla:** Se actualizan las cabeceras con el nuevo preset canónico correspondiente a la nueva granularidad (para evitar que una escala de 3 mantenga etiquetas de 7 incongruentes), pero se preservan todos los textos de los descriptores de los criterios en cada fila para los índices activos.
   - En cada criterio de evaluación, se asignan los descriptores correspondientes a los nuevos `nivel.id`.
3. Se actualiza el payload con `cantidad_columnas: N` y la nueva lista `niveles`.

```mermaid
flowchart LR
    Change["Docente cambia columnas a N (ej. 4)"] --> Presets["Cargar Preset Canónico de N niveles"]
    Presets --> Map["Re-mapear descriptores de criterios existentes"]
    Map --> Emit["Disparar onChange(nuevoContenido)"]
    Emit --> LivePreview["Recompilar Canvas / PDF en tiempo real"]
```

---

### 3. Tipado y Validación de Esquemas

#### TypeScript (`frontend/src/core/types/template.types.ts`)
```typescript
export interface MatrizRubricaPayload {
    cantidad_columnas?: number; // Valor restringido entre 3 y 7
    niveles: NivelDesempeno[];  // Longitud entre 3 y 7
    criterios: CriterioRubrica[];
    mostrar_peso: boolean;
    mostrar_resumen_calificacion: boolean;
    espacio_retroalimentacion: boolean;
}
```

#### Pydantic v2 (`ai-service/schemas/template_schemas.py`)
```python
class MatrizRubricaPayload(BaseModel):
    cantidad_columnas: int | None = Field(default=None, ge=3, le=7)
    niveles: list[NivelDesempeno] = Field(default_factory=list, min_length=3, max_length=7)
    criterios: list[CriterioRubrica] = Field(default_factory=list)
    mostrar_peso: bool = True
    mostrar_resumen_calificacion: bool = True
    espacio_retroalimentacion: bool = True
```

---

### 4. Orquestación del Modelo IA (`ai-service`)
En `prompt_service.py`:
- Se reemplaza la sección rígida "ESCALA CANÓNICA DE LA UNIVERSIDAD DE TALCA (5 NIVELES OBLIGATORIOS)" por:
  - Si se solicita explícitamente $N$ columnas en `contexto_adicional["cantidad_columnas"]` o en instrucciones: "ESCALA REQUERIDA (EXACTAMENTE N NIVELES GRADUADOS)".
  - Si no se solicita una cantidad fija: "ESCALA GRADUADA (ENTRE 3 Y 7 NIVELES). Selecciona pedagógicamente la cantidad óptima de niveles según la complejidad de la evaluación (se recomienda la escala canónica de 5 niveles por defecto)".
- En `GenerarInstrumentoModal.tsx`:
  - Se añade un selector ergonómico de "Escala de la Rúbrica (Niveles)":
    - `5 Niveles (Canónica UTalca - Recomendada)` [Default]
    - `3 Niveles (Abreviada / Taller)`
    - `4 Niveles (Evaluación por Competencias)`
    - `6 Niveles (Granular)`
    - `7 Niveles (Exhaustiva)`
    - `Autónomo (La IA decide entre 3 y 7)`

---

### 5. Adaptabilidad Vectorial del PDF (`PdfMatrizRubrica.tsx`)
En `@react-pdf/renderer`:
- Con $N$ niveles y `mostrar_peso` activo:
  - Ancho de Criterio: 22% (para $N \le 5$) o 18% (para $N \ge 6$).
  - Ancho de Peso: 8% (para $N \le 5$) o 7% (para $N \ge 6$).
  - Espacio para niveles: $100\% - \text{Criterio} - \text{Peso} = 70\%$ o $75\%$.
  - Cada columna de nivel mide: `(espacioRestante / N)%`.
  - Tamaño tipográfico:
    - $N \in [3, 4]$: 8pt (cabecera), 7.5pt (descriptores).
    - $N = 5$: 7.5pt (cabecera), 7pt (descriptores).
    - $N \in [6, 7]$: 6.5pt (cabecera), 6pt (descriptores).
- Esto evita roturas o líneas huérfanas en hojas estándar A4 o Letter.

---

## Risks / Trade-offs

- **[Riesgo: Pérdida involuntaria de descriptores al reducir columnas]** → **Mitigación:** Si el docente reduce de 5 a 3 columnas, los descriptores de las columnas 4 y 5 se descartan solo para la visualización activa; si vuelve a subir a 5 en la misma sesión, se sugiere confirmación o se inicializan descriptores canónicos.
- **[Riesgo: Rúbricas históricas sin `cantidad_columnas` explícito]** → **Mitigación:** Compatibilidad retroactiva 100%. Si `cantidad_columnas` es `undefined`, se infiere como `niveles.length` (que por defecto es 5 en datos históricos).
- **[Riesgo: Alucinación del LLM en cantidad de niveles]** → **Mitigación:** En caso de que el LLM devuelva un número de niveles fuera de $[3, 7]$, el validador Pydantic rechaza y normaliza a 5 niveles canónicos antes de guardar.
