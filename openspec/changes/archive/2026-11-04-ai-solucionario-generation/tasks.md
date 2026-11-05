# Tasks: Implementación de Generación Asistida de Solucionarios con IA

## 1. Contratos de Datos y Esquemas Base (Pydantic y TypeScript)

- [x] 1.1 `[feature-developer]` Actualizar el discriminador de tipos en `frontend/src/core/types/template.types.ts` y `frontend/src/services/ai/AiService.ts` incorporando `'SOLUCIONARIO'` en `TipoPlantilla` y `TipoInstrumentoGenerativo`. Verificar con `pnpm --dir frontend exec tsc --noEmit`.
- [x] 1.2 `[feature-developer]` Extender `ai-service/schemas/template_schemas.py` añadiendo `SOLUCIONARIO` a `TipoPlantilla`, definiendo la unión `BloqueSolucionario`, los modelos `RespuestaBloquesSolucionarioJSON` y `DocumentoSolucionarioJSON`, y actualizando `get_dynamic_json_schema("SOLUCIONARIO")`. Verificar ejecutando `pytest ai-service/tests/test_template_schemas.py`.
- [x] 1.3 `[feature-developer]` Actualizar `GenerateInstrumentRequest` en `ai-service/api/v1/generate.py` para permitir `Literal["RUBRICA", "PAUTA_COTEJO", "SOLUCIONARIO"]` y ajustar la asignación del schema dinámico en el encolamiento.

## 2. Pipeline de Generación con IA y Salvaguardas en FastAPI

- [x] 2.1 `[feature-developer]` Implementar el system prompt especializado para Solucionarios en `ai-service/services/prompt_service.py` (`build_instrument_prompt`), incorporando directivas de resolución por tipo de pregunta (selección múltiple explicada, desarrollo con criterios de puntaje, código atómico) y la **salvaguarda pedagógica anti-abuso** que delimita proyectos extensos a funciones individuales con nota pedagógica orientativa.
- [x] 2.2 `[feature-developer]` Integrar en `ai-service/api/v1/generate.py` y `ai-service/services/generation_service.py` el flujo de inferencia y ensamblado institucional determinista para documentos de tipo `SOLUCIONARIO`, asegurando la normalización de bloques y persistencia en `tabla_archivo` con compilación a PDF.
- [x] 2.3 `[qa-tester]` Crear pruebas unitarias en `ai-service/tests/test_solucionario_generation.py` validando la construcción del prompt de solucionario, la aplicación de la salvaguarda anti-abuso y la validación del esquema con `RespuestaBloquesSolucionarioJSON`.

## 3. Integración en Interfaz de Usuario y Presets

- [x] 3.1 `[feature-developer]` Añadir la tarjeta de selección "Solucionario Oficial" en `frontend/src/components/ia/modals/GenerarInstrumentoModal.tsx` reconfigurando la cuadrícula a `grid-cols-1 sm:grid-cols-3`, adaptando placeholders de instrucciones y advertencias de alcance pedagógico según el tipo seleccionado.
- [x] 3.2 `[feature-developer]` Implementar la función de preset `crearPresetSolucionario` en `frontend/src/services/documents/templatePresets.ts` y registrar el soporte visual para plantillas de solucionario en `frontend/src/components/plantillas/PlantillasView.tsx` (insignia de color y metadatos).
- [x] 3.3 `[feature-developer]` Asegurar que el componente `AiGenerationWidget.tsx` y la redirección post-generación reconozcan los solucionarios completados y permitan su apertura inmediata en `TemplateEditor.tsx`.

## 4. Verificación Integral de Calidad, Diseño y Build

- [x] 4.1 `[qa-tester]` Ejecutar suite de pruebas de frontend con `pnpm --dir frontend run test` y verificación estricta de TypeScript con `pnpm --dir frontend exec tsc --noEmit`.
- [x] 4.2 `[ui-ux-auditor]` Ejecutar la auditoría mecánica de diseño mediante `pnpm run design:detect` para verificar que no se hayan introducido anti-patrones visuales (`[ai-color-palette]`, fuentes no autorizadas, incompatibilidad de bordes) en los modales y vistas.

## Workflow follow-up

- Archivar el cambio en OpenSpec (`pnpm exec openspec archive ai-solucionario-generation`) una vez implementado y verificado.
