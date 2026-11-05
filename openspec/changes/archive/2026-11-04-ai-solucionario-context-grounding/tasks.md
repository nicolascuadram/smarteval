# Tasks: Anclaje de Solucionarios e Instrumentos a Contexto de Apoyo Docente (RAG)

## 1. Contratos y Backend de IA (FastAPI, RAG y Prompts)

- [x] 1.1 `[feature-developer]` Añadir el campo opcional `archivos_ids: list[UUID] | None = None` a `GenerateInstrumentRequest` en `ai-service/api/v1/generate.py`.
- [x] 1.2 `[feature-developer]` En `run_instrument_pipeline` (`ai-service/api/v1/generate.py`), implementar la recuperación RAG condicional (`retrieval_service.retrieve_context`) cuando `archivos_ids` esté presente, configurando la consulta a partir de las preguntas base e instrucciones pedagógicas.
- [x] 1.3 `[feature-developer]` En `ai-service/services/prompt_service.py`, actualizar `build_instrument_prompt` para aceptar `support_chunks: list[dict[str, Any]] | None = None` e inyectar el bloque de contexto bibliográfico docente con la directiva vinculante para solucionarios.
- [x] 1.4 `[qa-tester]` Crear pruebas unitarias en `ai-service/tests/test_solucionario_rag.py` verificando el comportamiento del prompt con chunks de apoyo docente y el comportamiento fallback cuando no se proporcionan archivos de contexto. Ejecutar con pytest.

## 2. Integración en Frontend (DTOs, Orquestación y Modal)

- [x] 2.1 `[feature-developer]` Extender `GenerateInstrumentDTO` en `frontend/src/services/ai/AiService.ts` añadiendo `archivos_ids?: string[]` y verificar con `pnpm --dir frontend exec tsc --noEmit`.
- [x] 2.2 `[feature-developer]` En `frontend/src/components/ia/modals/GenerarInstrumentoModal.tsx`, implementar la sección opcional de selección de material de apoyo filtrando exclusivamente archivos de `tipo_documento === 'APOYO'`, con controles de selección rápida y notas explicativas.
- [x] 2.3 `[feature-developer]` En `frontend/src/services/ai/AiGenerationManager.ts`, extender `launchInstrument` para orquestar la pre-indexación de archivos de apoyo pendientes (`estado_indexacion !== 'SUCCESS'`) antes del encolamiento y transmitir `archivos_ids` a `AiService.startInstrument`.

## 3. Verificación Integral de Calidad y Diseño

- [x] 3.1 `[qa-tester]` Ejecutar la suite completa de pruebas unitarias y de integración en frontend con `pnpm --dir frontend test` y verificación estricta de TypeScript con `pnpm --dir frontend exec tsc --noEmit`.
- [x] 3.2 `[ui-ux-auditor]` Ejecutar la auditoría mecánica de diseño mediante `pnpm run design:detect` para verificar la ausencia de anti-patrones visuales (`[ai-color-palette]`, bordes inconsistentes o tipografías fuera de norma) en `GenerarInstrumentoModal.tsx`.

## Workflow follow-up

- Archivar el cambio en OpenSpec (`pnpm exec openspec archive ai-solucionario-context-grounding`) una vez implementado y verificado.
