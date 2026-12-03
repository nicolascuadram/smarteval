# Tareas de Implementación: `remediate-ai-and-design-system`

> [!NOTE]
> Ejecutar las tareas secuencialmente por bloque. No alterar la sintaxis LaTeX en prompts ni en el contenido generado por `ai-service` (no existe KaTeX en frontend). Usar exclusivamente `pnpm` en proyectos Node.js.

---

## Fase 1: Remediación Backend Python (`ai-service`)

### 1.1 Corrección de `url_destino` en Notificaciones (`BUG-01`)
- [x] **`[feature-developer]`** En `ai-service/services/template_persistence_service.py`:
  - Obtener `tipo_plantilla = getattr(doc, "tipo_plantilla", None) or tipo_documento`.
  - Reemplazar `url_destino` en `notification_payload` por `f"/docente/curso/{ref_curso}/evaluacion/{eval_id}/plantilla?tipo={tipo_plantilla}&archivoId={saved_record['id']}"` cuando `ref_curso` esté disponible (con fallback `f"/docente/evaluacion/{eval_id}"` si `ref_curso` fuese nulo).

### 1.2 Rúbricas Dinámicas 3–7 Columnas y Normalización al 100% (`BUG-03`)
- [x] **`[feature-developer]`** En `ai-service/services/generation_service.py`:
  - En `_auto_fix_common_block_anomalies` (bloque `MATRIZ_RUBRICA`), iterar sobre `level_ids = [lvl["id"] for lvl in contenido["niveles"] if isinstance(lvl, dict) and lvl.get("id")]` en lugar de `utalca_niveles_canonicos`, preservando/completando `descriptores_por_nivel` únicamente para las claves en `level_ids`.
  - Normalizar `peso_porcentaje` de `cleaned_crits` para que la suma total sea exactamente `100.0` (ajustando el residuo de redondeo en el último criterio).
  - En `_assemble_document_with_scaffold`, adaptar la instrucción de niveles en `instrucciones_map["RUBRICA"]` para reflejar la cantidad real de columnas cuando `cantidad_columnas != 5` (evitando hardcodear `"5 niveles canónicos"`).

### 1.3 Limpieza de Código Muerto en `ai-service` (`TECH-01`)
- [x] **`[feature-developer]`** Eliminar `CHUNK_SIZE` y `CHUNK_OVERLAP` de `ai-service/core/config.py`.
- [x] **`[feature-developer]`** Eliminar `cosine_similarity()` y `apply_mmr()` (e import `math` si queda sin uso) de `ai-service/services/retrieval_service.py`.
- [x] **`[feature-developer]`** Eliminar `generate_hyde_expansion()` de `ai-service/services/query_transformer.py`.
- [x] **`[feature-developer]`** Eliminar `mostrar_firma: bool = False` de `DatosEstudiantePayload` en `ai-service/schemas/template_schemas.py` y su argumento en `_assemble_document_with_scaffold` en `ai-service/services/generation_service.py` (**preservar** `mostrar_firma_evaluador` en `TablaListaCotejoPayload`).

### 1.4 Pruebas Unitarias Python (`ai-service`)
- [x] **`[qa-tester]`** Actualizar `ai-service/tests/test_retrieval.py` (remover tests de `apply_mmr`/`cosine_similarity`) y `ai-service/tests/test_query_transformer.py` (remover test de `generate_hyde_expansion`).
- [x] **`[qa-tester]`** Agregar/actualizar casos en `ai-service/tests/` verificando:
  - `TemplatePersistenceService`: `url_destino` completo con `ref_curso`, `eval_id`, `tipo_plantilla` y `archivoId`.
  - `generation_service`: rúbricas de 3, 4, 6 y 7 columnas con claves exactas en `descriptores_por_nivel` y suma de `peso_porcentaje == 100.0`.
  - `DatosEstudiantePayload` sin `mostrar_firma` y `TablaListaCotejoPayload` conservando `mostrar_firma_evaluador`.

---

## Fase 2: Remediación Frontend — Modales IA, Tipografía, CSS y Admin IA

### 2.1 Filtrado Estricto de Contexto Indexable (`BUG-04`)
- [x] **`[feature-developer]`** En `frontend/src/components/ia/modals/GenerarDocumentoModal.tsx` y `frontend/src/components/ia/modals/GenerarInstrumentoModal.tsx`:
  - Importar `isIndexableFileType` desde `@core/utils/fileClassification`.
  - Reemplazar el filtro ad-hoc de `supportFiles` por `files.filter((f) => f.tipo_documento === 'APOYO' && isIndexableFileType(f))`.

### 2.2 Empaquetado Local de Tipografía `Public Sans` y Tokens CSS (`UX-01`, `UX-02`)
- [x] **`[feature-developer]`** Descargar los 10 archivos WOFF2 de **Public Sans** (`400, 500, 600, 700, 800` para `latin` y `latin-ext`) en `frontend/src/assets/fonts/` (conservando los 10 `inter-*.woff2` existentes).
- [x] **`[feature-developer]`** En `frontend/src/assets/styles/global.css`:
  - Declarar las 10 reglas `@font-face` para `"Public Sans"` con `font-display: swap` y `unicode-range` correspondiente (`latin` y `latin-ext`).
  - Actualizar `.btn-primary:hover:not(:disabled)` para usar `var(--color-primary-hover)` en `background-color` y `border-color`.
  - Agregar regla global `:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }`.
- [x] **`[feature-developer]`** Verificar ausencia de referencias falsas a KaTeX en `DESIGN.md`, `AGENTS.md`, `openspec/config.yaml` y `openspec/specs/design-system/spec.md` (`UX-01.2`).

### 2.3 Diálogos Institucionales en Panel Admin IA (`UX-03`)
- [x] **`[feature-developer]`** En `frontend/src/components/ia/admin/LlmCatalogSection.tsx`:
  - Importar `feedback` de `@components/ui` y reemplazar ambos `alert(...)` en `handleToggleModel` por `feedback.warning(...)`.
- [x] **`[feature-developer]`** En `frontend/src/components/ia/admin/EmbeddingSection.tsx`:
  - Importar `ConfirmDialog` y `feedback` de `@components/ui`.
  - Reemplazar `window.confirm(...)` por estado controlado + `<ConfirmDialog variant="danger" ... />` y los `alert(...)` por `feedback.success(...)` / `feedback.error(...)`.

### 2.4 Pruebas Frontend (`vitest`)
- [x] **`[qa-tester]`** Agregar o actualizar pruebas en `frontend/src/test/` verificando:
  - Filtrado de `supportFiles` con `isIndexableFileType` en `GenerarDocumentoModal` y `GenerarInstrumentoModal` (excluyendo `.mp3`, `.mp4`, `.zip`, YouTube/Vimeo).
  - Uso de `ConfirmDialog` y `feedback` (sin `alert`/`window.confirm`) en `LlmCatalogSection` y `EmbeddingSection`.

---

## Fase 3: Verificación Técnica Integral

- [x] **`[qa-tester]`** Ejecutar suite Python en `ai-service`:
  ```bash
  cd ai-service && pytest
  ```
- [x] **`[qa-tester]`** Ejecutar pruebas unitarias Frontend con Vitest:
  ```bash
  pnpm --filter frontend test
  ```
- [x] **`[qa-tester]`** Ejecutar build de producción Astro para verificar tipos TypeScript y empaquetado de fuentes WOFF2:
  ```bash
  pnpm --filter frontend build
  ```
- [x] **`[qa-tester]`** Ejecutar detector estático de anti-patrones de diseño:
  ```bash
  pnpm run design:detect
  ```
