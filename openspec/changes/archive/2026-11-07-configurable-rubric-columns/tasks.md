# Tasks: Configuración Flexible de Columnas en Bloque de Rúbrica (3 a 7 Niveles)

## 1. Contratos de Datos y Presets Canónicos

- [x] 1.1 Actualizar `MatrizRubricaPayload` en `frontend/src/core/types/template.types.ts` agregando `cantidad_columnas?: number` y validación de rango $[3, 7]$. Verificar con `pnpm --dir frontend exec tsc --noEmit`.
- [x] 1.2 Implementar en `frontend/src/services/documents/templatePresets.ts` la función `obtenerNivelesPorDefecto(cantidad: number): NivelDesempeno[]` con las escalas canónicas institucionales para 3, 4, 5, 6 y 7 niveles. Verificar creando pruebas unitarias en `frontend/src/test/templatePresets.test.ts`.
- [x] 1.3 Actualizar el modelo Pydantic v2 `MatrizRubricaPayload` en `ai-service/schemas/template_schemas.py` (`min_length=3`, `max_length=7` en `niveles` y campo `cantidad_columnas`). Verificar ejecutando validación Pydantic con pytest.

## 2. Interfaz del Bloque de Rúbrica en el Editor

- [x] 2.1 Incorporar en la barra superior de `MatrizRubricaBloque.tsx` el control selector de cantidad de columnas (3 a 7 niveles), con diseño académico y tokens Impeccable. Verificar con `pnpm run design:detect`.
- [x] 2.2 Implementar el manejador reactivo de redimensionamiento de columnas: al variar la cantidad, regenerar los niveles base del preset canónico y re-mapear los descriptores de los criterios existentes sin perder la información ya redactada.
- [x] 2.3 Mantener la total editabilidad manual de los títulos y rangos de nota de cada columna en `MatrizRubricaBloque.tsx` sobre la cantidad seleccionada. Verificar mediante interacción en el editor.

## 3. Adaptabilidad Vectorial del Compilador PDF

- [x] 3.1 Actualizar `PdfMatrizRubrica.tsx` para computar anchos horizontales dinámicos (`colWidthNivel`) y escalas tipográficas graduadas según la cardinalidad ($N \in [3, 7]$), evitando desbordes en A4 y Letter.
- [x] 3.2 Verificar la compilación PDF vectorial con matrices de 3, 5 y 7 columnas asegurando que la tabla se mantenga balanceada y legible.

## 4. Servicio de IA y Modal de Generación de Instrumentos

- [x] 4.1 Actualizar `ai-service/services/prompt_service.py` flexibilizando el prompt de rúbrica analítica para admitir entre 3 y 7 niveles y respetar `cantidad_columnas` cuando venga parametrizada en el request.
- [x] 4.2 Agregar en `GenerarInstrumentoModal.tsx` el selector opcional de niveles al elegir "Rúbrica Analítica" (3 a 7 columnas o autónomo por IA).
- [x] 4.3 Añadir pruebas unitarias en `ai-service` (`test_rubrica_generation.py`) validando la generación y validación de rúbricas con 3, 4, 5, 6 y 7 niveles.

## 5. Verificación Integral y Suite de Calidad

- [x] 5.1 Ejecutar la suite completa de pruebas unitarias de frontend (`pnpm --dir frontend test`).
- [x] 5.2 Ejecutar la verificación estricta de tipos de TypeScript (`pnpm --dir frontend exec tsc --noEmit`).
- [x] 5.3 Ejecutar el detector de sistema de diseño Impeccable (`pnpm run design:detect`) garantizando 0 infracciones.
- [x] 5.4 Ejecutar el build de producción (`pnpm --dir frontend build`) verificando compilación limpia.
