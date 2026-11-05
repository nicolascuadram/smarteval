# Tasks: file-formats-and-rag-indexing

## 1. Almacenamiento y Esquema de Base de Datos

- [x] 1.1 Crear migración incremental `backend/dev/migrations/020_free_storage_bucket_mime_types.sql` asignando `allowed_mime_types = NULL` en el bucket `material-evaluaciones` y verificar su sintaxis SQL.
- [x] 1.2 Sincronizar `backend/dev/storage-bucket.sql` reflejando `allowed_mime_types = NULL` en la creación y actualización del bucket `material-evaluaciones`.

## 2. Extractores Multimodales en AI Service

- [x] 2.1 Agregar `python-pptx==1.0.2` en `ai-service/requirements.txt` y verificar instalación limpia de dependencias.
- [x] 2.2 Implementar `PptxParser` en `ai-service/services/parsers/pptx_parser.py` extrayendo títulos de diapositivas, textos, notas al pie y tablas estructuradas a Markdown.
- [x] 2.3 Implementar `XlsxParser` en `ai-service/services/parsers/xlsx_parser.py` extrayendo hojas de cálculo y filas con `openpyxl` convertidas a tablas Markdown.
- [x] 2.4 Actualizar `ParserFactory` en `ai-service/services/parsers/factory.py` para enrutar extensiones `.pptx`, `.xlsx`, código fuente (`.py`, `.java`, `.c`, `.cpp`, `.cs`, `.js`, `.ts`, `.sql`, `.html`, `.css`, `.r`) y rechazar de forma segura binarios no indexables (audios, videos locales, comprimidos, ejecutables).
- [x] 2.5 Crear suite de pruebas en `ai-service/tests/test_extended_parsers.py` verificando el parsing de PPTX, XLSX, código fuente y el rechazo controlado de binarios no soportados.

## 3. Subida Libre y Clasificación en Frontend

- [x] 3.1 Implementar `frontend/src/core/utils/fileClassification.ts` con `getFileCategory` e `isIndexableFileType` junto con su suite de pruebas unitarias Vitest en `frontend/src/test/fileClassification.test.ts`.
- [x] 3.2 Modificar `UploadFileModal.tsx` eliminando la restricción `accept` del input de archivo y actualizando el texto orientativo de ayuda (máx 50MB).
- [x] 3.3 Actualizar `fileViewerUtils.ts` incorporando badges de formato para presentaciones, hojas de cálculo y código en el visor.

## 4. Selector de Contexto con Filtro de Indexación e Iconos Dinámicos

- [x] 4.1 Modificar `SelectorContextoApoyo.tsx` para filtrar archivos de apoyo estrictamente con `f.tipo_documento === 'APOYO' && isIndexableFileType(f)`.
- [x] 4.2 Incorporar renderizado dinámico de iconos en `SelectorContextoApoyo.tsx` según la categoría del archivo (`PDFIcon`, `FileTextIcon`, `TableIcon`, `FileCodeIcon`, `ImageIcon`).
- [x] 4.3 Actualizar y validar las pruebas en `frontend/src/test/SelectorContextoApoyo.test.tsx` asegurando que archivos de audio, video y comprimidos sean omitidos del selector.

## 5. Verificación de Calidad y Diseño

- [x] 5.1 Ejecutar suite completa de tests de frontend (`pnpm --dir frontend test:run`) asegurando 100% de éxito.
- [x] 5.2 Ejecutar detector de diseño Impeccable (`pnpm run design:detect`) asegurando 0 violaciones estéticas.

