# Propuesta de Cambio: `remediate-ai-and-design-system`

## Resumen Ejecutivo
Este cambio consolida la remediación técnica de los bugs funcionales del flujo de generación con IA (`BUG-01`, `BUG-03`, `BUG-04`), la limpieza de código muerto en `ai-service` (`TECH-01`) y las mejoras de sistema de diseño, tipografía, accesibilidad y diálogos institucionales en el frontend (`UX-01.1 Opción B`, `UX-01.2`, `UX-02`, `UX-03`).

---

## Qué Cambia y Por Qué

1. **Enlace roto en notificaciones de IA generada (`BUG-01`):**
   - **Problema:** `ai-service/services/template_persistence_service.py` resuelve `ref_curso` desde `tabla_evaluacion`, pero construye `url_destino` como `/plantilla?archivoId={id}` (ruta inexistente en Astro), provocando 404 al abrir notificaciones `IA_GENERACION_COMPLETA`.
   - **Solución:** Construir `url_destino = f"/docente/curso/{ref_curso}/evaluacion/{eval_id}/plantilla?tipo={tipo_plantilla}&archivoId={saved_record['id']}"` (con fallback seguro si `ref_curso` fuese nulo).

2. **Rúbricas IA de 3/4/6/7 columnas con 5 claves fijas y pesos sin normalizar (`BUG-03`):**
   - **Problema:** En `ai-service/services/generation_service.py`, `_auto_fix_common_block_anomalies` rellena `descriptores_por_nivel` iterando siempre sobre `utalca_niveles_canonicos` (5 claves fijas) aunque `contenido["niveles"]` tenga 3, 4, 6 o 7 niveles, no normaliza `peso_porcentaje` a 100%, y `_assemble_document_with_scaffold` inyecta `"los 5 niveles canónicos"` en las instrucciones de `RUBRICA` sin considerar `cantidad_columnas`.
   - **Solución:** Iterar dinámicamente sobre `[lvl["id"] for lvl in contenido["niveles"]]` (conservando solo claves válidas), normalizar `peso_porcentaje` al 100% ajustando el residuo de redondeo en el último criterio, y adaptar la instrucción del scaffold cuando `cantidad_columnas != 5`.

3. **Archivos `APOYO` no indexables en modales de generación IA (`BUG-04`):**
   - **Problema:** `GenerarDocumentoModal.tsx` y `GenerarInstrumentoModal.tsx` filtran `supportFiles` excluyendo únicamente `youtube` y `vimeo`, permitiendo que archivos binarios no indexables (audio, video local, `.zip`, etc.) se seleccionen y fallen en el paso 1/6 de pre-indexación.
   - **Solución:** Filtrar `supportFiles` estrictamente mediante `isIndexableFileType(f)` de `@core/utils/fileClassification`.

4. **Tipografía local `Public Sans`, limpieza de KaTeX, `:focus-visible` y hover primario (`UX-01`, `UX-02`):**
   - **Problema:** `global.css` declara `"Public Sans"` en `--font-sans` sin archivos WOFF2 ni reglas `@font-face` locales (cayendo a `Inter`), `.btn-primary:hover:not(:disabled)` usa `color-mix(...)` en vez de `var(--color-primary-hover)` (`#003A9E`), falta una regla global `:focus-visible`, y aún existen menciones erróneas a KaTeX en documentación.
   - **Solución (`UX-01.1 Opción B`, `UX-01.2`, `UX-02`):** Descargar y empaquetar localmente los 10 archivos WOFF2 de `Public Sans` (`400–800`, `latin` + `latin-ext`) en `frontend/src/assets/fonts/`, declarar sus `@font-face` en `frontend/src/assets/styles/global.css` manteniendo `Inter` como fallback, conectar `.btn-primary:hover:not(:disabled)` a `var(--color-primary-hover)`, añadir `:focus-visible` global y asegurar la ausencia de referencias falsas a KaTeX.

5. **Reemplazo de diálogos nativos en Panel Admin IA (`UX-03`):**
   - **Problema:** `LlmCatalogSection.tsx` y `EmbeddingSection.tsx` utilizan `alert()` y `window.confirm()`, bloqueando el hilo del navegador y rompiendo la consistencia visual institucional.
   - **Solución:** Reemplazar `alert()` por `feedback` (`success`/`error`/`warning`) y `window.confirm()` por `ConfirmDialog` de `@components/ui`.

6. **Eliminación de código muerto en `ai-service` (`TECH-01`):**
   - **Problema:** Existen símbolos sin uso productivo: `apply_mmr()` y `cosine_similarity()` en `retrieval_service.py`, `generate_hyde_expansion()` en `query_transformer.py`, `CHUNK_SIZE` y `CHUNK_OVERLAP` en `core/config.py`, y `mostrar_firma` en `DatosEstudiantePayload` (`template_schemas.py` y `generation_service.py`).
   - **Solución:** Remover dichos símbolos muertos y sus pruebas unitarias obsoletas, **preservando intacto** `mostrar_firma_evaluador` en `TablaListaCotejoPayload`.

---

## Capacidades Impactadas
- `ai-material-generation` (Refactorización / Bugfix: `BUG-01`, `BUG-03`, `BUG-04`)
- `ai-rag-service` (Refactorización / Bugfix / Limpieza: `BUG-01`, `BUG-03`, `TECH-01`)
- `design-system` (Refactorización / Tokens / Tipografía / Accesibilidad: `UX-01`, `UX-02`, `UX-03`)
- `system-admin` (Refactorización UI Admin IA: `UX-03`)

---

## Fuera de Alcance (Out of Scope)
- **`INV-GEN-06` (rutas BFF pendientes):** El mapeo de `ECONNREFUSED` en `/api/context/index.ts`, `/api/context/[id].ts` y `/api/generate/status.ts` queda diferido al backlog documentado (`TECH-02`).
- **`DEBT-GEN-01` y `DEBT-GEN-03`:** Estimación de tokens de contexto en modales y sincronización de cronómetro entre pestañas (`storage` event) quedan diferidos.
- **`DEBT-RAG-01` y `DEBT-RAG-02`:** Reranker neuronal Cross-Encoder y backoff exponencial con jitter ante HTTP 429 quedan diferidos.
- **Limpieza de `mostrar_firma` en el editor frontend (`template-builder`):** Se aborda en el cambio `remediate-files-templates-and-notifications`; en este cambio se limpia únicamente `ai-service`.
- **Migraciones DDL / RLS:** No se modifican tablas ni políticas RLS en PostgreSQL.
