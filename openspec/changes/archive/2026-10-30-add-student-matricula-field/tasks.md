# Tasks: Incorporación del Campo Matrícula en el Bloque de Datos del Estudiante

## 1. Tipos y Contratos en Frontend

- [x] 1.1 Actualizar la interfaz `DatosEstudiantePayload` en `frontend/src/core/types/template.types.ts` incorporando la propiedad opcional `mostrar_matricula?: boolean` y verificar que no genere errores de tipado TypeScript.
- [x] 1.2 Actualizar los valores por defecto en `frontend/src/services/documents/templatePresets.ts` (en las plantillas prediseñadas estándar) definiendo `mostrar_matricula: false`.
- [x] 1.3 Actualizar la inicialización del bloque en `frontend/src/components/plantillas/AddBlockMenu.tsx` para incluir `mostrar_matricula: false` al añadir manualmente un bloque de estudiante al lienzo.

## 2. Componentes UI y Renderizado PDF

- [x] 2.1 Agregar el control checkbox para "Matrícula" en `frontend/src/components/plantillas/bloques/DatosEstudianteBloque.tsx` en la grilla de campos de identificación y vincularlo a `handleChange('mostrar_matricula', e.target.checked)`.
- [x] 2.2 Actualizar el componente `frontend/src/components/plantillas/pdf/blocks/PdfDatosEstudiante.tsx` para renderizar condicionalmente la línea `MATRÍCULA: ______________________` cuando `contenido.mostrar_matricula` sea verdadero.

## 3. Sincronización en Microservicio de IA (`ai-service`)

- [x] 3.1 Actualizar el modelo Pydantic `DatosEstudiantePayload` en `ai-service/schemas/template_schemas.py` agregando `mostrar_matricula: bool = False`.
- [x] 3.2 Actualizar la generación determinista de scaffold en `ai-service/services/generation_service.py` (`scaffold_blocks`) para instanciar `DatosEstudiantePayload` con `mostrar_matricula=False`.
- [x] 3.3 Agregar prueba unitaria en `ai-service/tests/test_template_schemas.py` validando la serialización y deserialización de `DatosEstudiantePayload` con y sin `mostrar_matricula`.

## 4. Verificación y Pruebas Integrales

- [x] 4.1 Ejecutar suite de pruebas con Pytest en `ai-service` (`pytest ai-service/tests/test_template_schemas.py` y `pytest ai-service/tests/test_generation.py`) y verificar 100% de éxito.
- [x] 4.2 Ejecutar suite de pruebas y build de frontend con `pnpm --dir frontend test` y verificar que no existan regresiones.

## Workflow follow-up

- Aplicar el cambio con el flujo `openspec-apply-change`.
- Ejecutar `pnpm openspec archive add-student-matricula-field` tras la verificación exitosa para sincronizar los specs maestros.
