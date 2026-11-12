# Tasks: Estandarización de Selectores de Contexto de Apoyo y Restricción a Solucionarios

## 1. Componente Estandarizado de Selección de Contexto

- [x] 1.1 `[feature-developer]` Crear el componente reutilizable `frontend/src/components/ia/modals/SelectorContextoApoyo.tsx` con filtrado estricto a `tipo_documento === 'APOYO'`, acciones de selección rápida ("Seleccionar todos" / "Deseleccionar"), badges semánticos de indexación (`Indexado`, `Indexando`, `Pendiente`), footer con estado de modo autónomo y estado vacío académico.
- [x] 1.2 `[feature-developer]` Refactorizar `frontend/src/components/ia/modals/GenerarDocumentoModal.tsx` reemplazando la lista manual previa por `SelectorContextoApoyo`, corrigiendo el bug de filtrado para que no se expongan exámenes ni instrumentos previos como contexto.

## 2. Condicionamiento en Modal de Instrumentos y Limpieza de Parámetros

- [x] 2.1 `[feature-developer]` Integrar `SelectorContextoApoyo` en `frontend/src/components/ia/modals/GenerarInstrumentoModal.tsx` condicionando su renderizado **exclusivamente a `tipoInstrumento === 'SOLUCIONARIO'`**, de modo que permanezca completamente oculto al seleccionar Rúbrica Analítica o Lista de Cotejo.
- [x] 2.2 `[feature-developer]` Asegurar en el manejador de inicio de generación de `GenerarInstrumentoModal.tsx` que si el tipo seleccionado no es `SOLUCIONARIO`, se omitan deterministamente los archivos de apoyo y no se envíen `archivos_ids` a `AiGenerationManager.launchInstrument`.

## 3. Auditoría Visual Impeccable y Verificación de Calidad

- [x] 3.1 `[ui-ux-auditor]` Auditar el diseño y usabilidad de ambos modales completos aplicando las directrices de `DESIGN.md` (Impeccable), verificando tipografía, jerarquía de títulos, bordes, espaciados y ejecutando la comprobación mecánica con `pnpm run design:detect`.
- [x] 3.2 `[qa-tester]` Ejecutar la verificación estricta de TypeScript con `pnpm --dir frontend exec tsc --noEmit` y la suite de pruebas unitarias con `pnpm --dir frontend test`.

## Workflow follow-up

- Archivar el cambio en OpenSpec (`pnpm exec openspec archive standardize-ai-context-selectors`) una vez implementado y verificado.
