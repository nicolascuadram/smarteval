# Tasks: Importación Resiliente de Estudiantes al Curso mediante Archivo CSV

## 1. Servicio y Lógica de Extracción Agnóstica

- [x] 1.1 Implementar el método estático `StudentAccessService.extractStudentEmailsFromText(rawText: string): string[]` en `frontend/src/services/academic/StudentAccessService.ts` utilizando la expresión regular `/[a-zA-Z0-9._%+-]+@alumnos\.utalca\.cl/gi`, con normalización a minúsculas y desduplicación mediante `Set`.
- [x] 1.2 Crear suite de pruebas unitarias en `frontend/src/test/StudentAccessService.test.ts` validando la extracción de correos en archivos CSV con delimitadores coma y punto y coma, columnas adicionales heterogéneas (RUT, nombre, notas), omisión estricta de dominios no autorizados (`@gmail.com`, `@utalca.cl`) y resiliencia ante saltos de línea y mayúsculas.

## 2. Interfaz de Usuario y Experiencia en `AddStudentsModal`

- [x] 2.1 Actualizar `frontend/src/components/estudiantes/AddStudentsModal.tsx` implementando selector de pestañas ("Subir Archivo CSV" y "Pegar Texto / Manual"), dropzone para arrastrar y soltar archivos `.csv` y `.txt`, y lectura en memoria mediante `file.text()`.
- [x] 2.2 Incorporar en `AddStudentsModal.tsx` la previsualización del archivo cargado (nombre, tamaño, contador de alumnos detectados y chips de vista previa) vinculando la confirmación de guardado con `StudentAccessService.addAuthorizedEmails`.

## 3. Verificación Técnica y Calidad de Código

- [x] 3.1 Ejecutar la suite completa de pruebas unitarias con `pnpm --dir frontend test` confirmando que todas las aserciones pasen.
- [x] 3.2 Ejecutar la verificación estricta de tipos de TypeScript con `pnpm --dir frontend exec tsc --noEmit` comprobando cero errores.

## Workflow follow-up

- Aplicar el cambio mediante el flujo `openspec-apply-change`.
- Ejecutar `pnpm openspec archive importacion-estudiantes-csv` tras la verificación técnica exitosa para consolidar las especificaciones maestras.
