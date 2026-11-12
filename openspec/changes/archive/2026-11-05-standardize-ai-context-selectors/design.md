# Design: Estandarización de Selectores de Contexto de Apoyo y Restricción a Solucionarios

## Context
Actualmente la selección de archivos de apoyo para la asistencia con IA presenta asimetrías de diseño y alcance entre los modales `GenerarDocumentoModal.tsx` y `GenerarInstrumentoModal.tsx`. Asimismo, el selector de material de apoyo en instrumentos debe reservarse exclusivamente para el instrumento `SOLUCIONARIO`, ocultándose en `RUBRICA` y `PAUTA_COTEJO`.

Ver antecedentes y justificación en [proposal.md](file:///c:/Users/nikoc/Desktop/Github/smarteval/openspec/changes/standardize-ai-context-selectors/proposal.md).

## Goals / Non-Goals

**Goals:**
- Restringir la visibilidad del selector de contexto de apoyo en `GenerarInstrumentoModal.tsx` de forma que aparezca **única y exclusivamente cuando `tipoInstrumento === 'SOLUCIONARIO'`**.
- Garantizar que al generar rúbricas o listas de cotejo no se transmitan `archivos_ids` al backend.
- Extraer un componente compartido reutilizable `SelectorContextoApoyo.tsx` que unifique el diseño, filtrado y comportamiento en ambos modales.
- Filtrar **estrictamente archivos con `tipo_documento === 'APOYO'`** en ambos casos (excluyendo enlaces multimedia), asegurando que evaluaciones o solucionarios previos nunca figuren como contexto.
- Proveer la misma experiencia visual rica: badges de indexación semánticos (`Indexado`, `Indexando`, `Pendiente`), acciones rápidas ("Seleccionar todos" / "Deseleccionar"), scroll sobrio, footer reactivo y estado vacío académico.
- Validar mediante Impeccable y `pnpm run design:detect` que ambos modales cumplan las normas de `DESIGN.md`.

**Non-Goals:**
- No requiere alteraciones en los endpoints de FastAPI ni en la base de datos de Supabase.

---

## Component Architecture & UI Flow

```mermaid
flowchart TD
    subgraph Modales de Generación IA
        DocModal["GenerarDocumentoModal.tsx\n(Pruebas, Tareas, etc.)"]
        InstModal["GenerarInstrumentoModal.tsx\n(Rúbricas, Pautas, Solucionarios)"]
    end

    subgraph Componente Compartido
        Selector["SelectorContextoApoyo.tsx\n(Filtra estrictamente tipo_documento === 'APOYO')"]
    end

    DocModal -->|"Siempre renderiza en Paso 2"| Selector
    InstModal -->|¿tipoInstrumento === 'SOLUCIONARIO'?| Check{¿Es Solucionario?}
    Check -- "Sí" --> Selector
    Check -- "No (Rúbrica o Pauta)" --> Hide["Ocultar Paso de Contexto\n(archivos_ids = undefined)"]

    Selector --> ItemList["Lista Escroleable con Checkboxes"]
    ItemList --> BadgeStatus["Badges: Indexado | Indexando | Pendiente"]
    Selector --> FooterState["Footer: Conteo dinámico y aviso de modo autónomo"]
```

---

## Contrato de Componente: `SelectorContextoApoyo.tsx`

```typescript
export interface SelectorContextoApoyoProps {
    files: Archivo[];
    selectedIds: string[];
    onToggle: (id: string) => void;
    onSelectAll: () => void;
    onDeselectAll: () => void;
    tituloPaso?: string; // Default: "Documentos de Contexto (Opcional)"
    descripcion?: string; // Texto descriptivo pedagógico orientado al caso
}
```

### Invariantes del Componente
1. **Filtrado Interno Inviolable:**
   ```typescript
   const supportFiles = useMemo(() => {
       return files.filter(
           (f) => f.tipo_documento === 'APOYO' && !f.tipo_mime.includes('youtube') && !f.tipo_mime.includes('vimeo')
       );
   }, [files]);
   ```
2. **Badges de Estado de Indexación (Impeccable):**
   - `SUCCESS`: `bg-success-bg text-success border border-success-border` con texto "Indexado".
   - `PROCESSING`: `bg-warning-bg text-warning border border-warning-border` con texto "Indexando".
   - `PENDING` / otros: `bg-tertiary text-neutral border border-border/60` con texto "Pendiente".
3. **Resumen y Modo Autónomo:**
   - Si `selectedIds.length === 0`: Se muestra la nota discreta en cursiva `(Modo autónomo general sin material complementario)`.
   - Si `selectedIds.length > 0`: Se indica `N documento(s) de apoyo seleccionado(s)`.
4. **Estado Vacío:**
   - Si no existen archivos de tipo `APOYO` en la evaluación, se renderiza una tarjeta sobria indicando que no hay material de apoyo cargado y que el asistente IA utilizará directrices curriculares generales.

---

## Decisions & Alternatives Considered

### Decision 1: Componente Único `SelectorContextoApoyo.tsx` vs Duplicación de Código
- **Elección:** Extraer el componente a `frontend/src/components/ia/modals/SelectorContextoApoyo.tsx`.
- **Razón:** Elimina la duplicación de código (~80 líneas repetidas) y garantiza que cualquier futura mejora de indexación o presentación visual impacte idénticamente a ambos modales.

### Decision 2: Visibilidad Condicional en `GenerarInstrumentoModal`
- **Elección:** Renderizar el selector únicamente cuando `tipoInstrumento === 'SOLUCIONARIO'`, y limpiar/omitir `archivos_ids` si el docente cambia a `RUBRICA` o `PAUTA_COTEJO`.
- **Razón:** Mantiene el modal simple y directo para rúbricas y pautas de cotejo (las cuales se derivan del examen base y no requieren diapositivas de clase).

### Decision 3: Filtrado en `GenerarDocumentoModal`
- **Elección:** Sustituir la lógica laxa `!f.tipo_mime.includes('youtube')` por la restricción canónica `f.tipo_documento === 'APOYO'`.
- **Razón:** Resuelve el bug visual evidenciado en las capturas del usuario, donde evaluaciones generadas previamente aparecían incorrectamente como opciones de contexto para crear nuevas evaluaciones.

---

## Risks / Trade-offs

| Riesgo | Mitigación |
| :--- | :--- |
| **Evaluaciones antiguas sin archivos de apoyo** | El componente maneja elegantemente el estado vacío sin romper la navegación ni bloquear el botón de generación. |
| **Cambio de tipo de instrumento con archivos seleccionados** | Al lanzar el instrumento, se verifica `tipoInstrumento === 'SOLUCIONARIO'`; si no lo es, se pasa `selectedSupportFiles: []` de forma determinista. |
