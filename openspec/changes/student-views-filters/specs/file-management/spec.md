# Delta Specification: file-management (student-views-filters)

## ADDED Requirements

### Requirement: Filtrado de Materiales Complementarios en Vista Estudiantil
El sistema DEBE (SHALL) permitir al estudiante filtrar el listado inferior de materiales complementarios (`secondaryFiles`) en `EvaluationAccessGuard.tsx` por tipo de documento (`TODOS`, `DOCUMENTO`, `INSTRUMENTO`, `APOYO`), manteniendo siempre intactas y visibles las 2 *Hero Cards* oficiales superiores y reiniciando la paginación secundaria al cambiar el filtro.

#### Scenario: Preservación de Hero Cards al filtrar materiales complementarios
- **WHEN** el estudiante selecciona cualquier categoría (`DOCUMENTO`, `INSTRUMENTO` o `APOYO`) en los controles de filtro de la sección de materiales complementarios de `EvaluationAccessGuard.tsx`
- **THEN** las 2 *Hero Cards* superiores (`officialDoc` y `officialInst`) permanecen completamente intactas sin ocultarse ni alterarse, y el filtro actúa exclusivamente sobre `secondaryFiles`.

#### Scenario: Filtrado por tipo de material y reseteo de paginación secundaria
- **WHEN** el estudiante cambia el filtro de tipo de documento en `secondaryFiles` desde `'TODOS'` a `'APOYO'` (u otra categoría)
- **THEN** la lista inferior muestra únicamente los archivos secundarios cuyo `tipo_documento` coincide con la categoría elegida y `secondaryPagination` (`usePagination` de 5 elementos por página) se reinicia automáticamente a la página 1.

#### Scenario: Estado vacío cuando una categoría no tiene materiales complementarios
- **WHEN** existen archivos en `secondaryFiles` pero ninguno corresponde al `tipo_documento` seleccionado en el filtro
- **THEN** la sección inferior muestra un aviso claro de que no hay materiales complementarios para esa categoría con opción de volver a `'TODOS'`, conservando visibles los controles de filtro y las *Hero Cards* superiores.
