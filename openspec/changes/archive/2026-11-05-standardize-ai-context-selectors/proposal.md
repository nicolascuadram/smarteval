# Proposal: Estandarización de Selectores de Contexto de Apoyo y Restricción Exclusiva a Solucionarios

## Why
Actualmente se presentan dos divergencias de usabilidad y consistencia en los modales de generación asistida con IA:
1. En `GenerarInstrumentoModal.tsx`, la selección de documentos de contexto de apoyo se encuentra visible para todos los instrumentos (Rúbricas, Pautas de Cotejo y Solucionarios). Sin embargo, las rúbricas y pautas de cotejo no requieren ni deben admitir material de apoyo bibliográfico; dicha capacidad aplica exclusivamente para los **Solucionarios** y para los **Documentos de Evaluación** (pruebas, tareas, laboratorios).
2. Los selectores de contexto en `GenerarDocumentoModal.tsx` y `GenerarInstrumentoModal.tsx` poseen implementaciones y apariencias visuales dispares: mientras que en instrumentos se muestran badges de estado de indexación y se filtra por tipo `APOYO`, en documentos de evaluación no se filtra por tipo `APOYO` (mostrándose indebidamente evaluaciones y solucionarios previos como supuesto contexto) y se utiliza una lista con un diseño gráfico elemental sin badges de indexación.

Esta propuesta busca unificar la experiencia visual y funcional mediante un componente estandarizado de selección de material de apoyo conforme a las directrices de `DESIGN.md` (Impeccable), asegurando que ambos modales filtren estrictamente archivos de tipo `APOYO` y restringiendo la visibilidad del selector en instrumentos únicamente al Solucionario.

## What Changes
- **Condicionamiento en `GenerarInstrumentoModal.tsx`**:
  - La sección de material de apoyo y contexto docente se renderiza **única y exclusivamente cuando `tipoInstrumento === 'SOLUCIONARIO'`**.
  - Si el docente selecciona `RUBRICA` o `PAUTA_COTEJO`, el selector desaparece de la vista y se garantiza que no se envíen `archivos_ids` en la invocación a `launchInstrument`.
- **Estandarización y Creación del Componente Reutilizable `SelectorContextoApoyo.tsx`**:
  - Componente único en `frontend/src/components/ia/modals/SelectorContextoApoyo.tsx` utilizado por ambos modales (`GenerarDocumentoModal` y `GenerarInstrumentoModal`).
  - **Filtro estricto inviolable**: Solo acepta y lista archivos con `tipo_documento === 'APOYO'` (excluyendo enlaces de video multimedia).
  - **Mismo diseño visual y comportamiento**:
    - Cabecera con título de paso configurable y enlaces de acción rápida *"Seleccionar todos"* y *"Deseleccionar"*.
    - Contenedor con borde sobrio, fondo terciario sutil y scroll suave.
    - Ítem con checkbox estilizado, ícono de archivo representativo, nombre de archivo y badge de indexación semántico (`Indexado`, `Indexando`, `Pendiente`).
    - Pie de estado con contador dinámico y nota explícita de *"Modo autónomo general sin material complementario"* cuando la selección es cero.
    - Estado vacío sobrio cuando no existen archivos de tipo `APOYO` disponibles.
- **Refactorización de `GenerarDocumentoModal.tsx`**:
  - Reemplazo del listado manual por `SelectorContextoApoyo`, corrigiendo la anomalía que exponía pruebas y solucionarios previos en la lista de contexto.
- **Auditoría Visual Impeccable**:
  - Alineación a tokens de `DESIGN.md`: tipografía institucional, colores semánticos, espaciados consistentes y verificación con `pnpm run design:detect`.

## Capabilities

### Modified Capabilities
- `ai-material-generation`: Se actualiza la especificación de `Parametrización y Validación en Modales de Generación Asistida` para restringir la selección de material de apoyo en instrumentos exclusivamente a solucionarios y estandarizar el filtrado de archivos de apoyo (`APOYO`) en evaluaciones.

## Out of Scope
- Modificaciones en los endpoints backend FastAPI (los contratos de datos ya admiten `archivos_ids` opcionales).
- Modificaciones en la estructura de almacenamiento de archivos o migraciones SQL.

## Impact
- **Frontend**:
  - `frontend/src/components/ia/modals/SelectorContextoApoyo.tsx`: Nuevo componente estandarizado.
  - `frontend/src/components/ia/modals/GenerarDocumentoModal.tsx`: Integración del nuevo selector y corrección de filtrado.
  - `frontend/src/components/ia/modals/GenerarInstrumentoModal.tsx`: Integración del nuevo selector y renderizado condicional solo para solucionarios.
