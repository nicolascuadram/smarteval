# Proposal: Importación de Estudiantes al Curso mediante Archivo CSV

## Why

Actualmente los docentes deben ingresar manualmente los correos de sus estudiantes uno a uno o pegando texto, lo cual resulta tedioso y propenso a errores al gestionar cursos numerosos. Permitir la importación directa mediante archivos CSV agiliza el enrolamiento; sin embargo, las nóminas provistas por los docentes suelen contener estructuras heterogéneas, encabezados dispares y columnas accesorias (como RUT, nombres o matrículas). Se requiere un mecanismo de ingesta resiliente capaz de detectar y extraer todos los correos institucionales de alumnos (`@alumnos.utalca.cl`) presentes en el archivo sin importar la posición de las columnas ni la rigidez de su formato.

## What Changes

- **Extracción Inteligente y Agnóstica de Correos Estudiantiles:** Se implementa una utilidad en `StudentAccessService` que procesa el contenido textual de archivos CSV (o texto delimitado) utilizando expresiones regulares para capturar todo correo que termine en `@alumnos.utalca.cl`, ignorando celdas, encabezados o columnas irrelevantes.
- **Soporte de Carga de Archivos en Modal de Autorización:** Se actualiza `AddStudentsModal` para permitir la selección o arrastre (*drag and drop*) de archivos CSV/texto, analizando el archivo en el navegador del cliente y mostrando una vista previa del total de estudiantes detectados antes de confirmar la carga.
- **Filtrado y Desduplicación Automática:** Se garantiza la desduplicación interna de correos extraídos y la omisión transparente de aquellos alumnos que ya figuren autorizados en la lista blanca del curso.
- **Reporte Resumido de Ingesta:** Al completar la importación se informa al docente la cantidad de correos nuevos agregados, correos preexistentes omitidos y registros inválidos o no coincidentes.

## Capabilities

### New Capabilities

*(Ninguna)*

### Modified Capabilities

- `academic-courses`: Se expande el requisito de *Gestión de la Lista Blanca de Estudiantes* para estipular la importación de nóminas desde archivos CSV mediante escaneo agnóstico de columnas y filtrado estricto por dominio institucional `@alumnos.utalca.cl`.

## Impact

- **Código Afectado:**
  - `frontend/src/services/academic/StudentAccessService.ts`: Nueva función de utilidad `extractStudentEmailsFromText` y soporte para carga batch desde CSV.
  - `frontend/src/components/estudiantes/AddStudentsModal.tsx`: Interfaz con selector de archivo CSV/texto, drag & drop, vista previa y contador dinámico.
  - `frontend/src/test/StudentAccessService.test.ts`: Suite de pruebas unitarias cubriendo escenarios con diversos formatos de CSV (separadores coma/punto y coma, columnas adicionales, mayúsculas, espacios y caracteres especiales).
- **APIs y Base de Datos:** No requiere cambios estructurales en el esquema de base de datos; aprovecha la tabla existente `tabla_control_acceso` y la función RPC existente de enrolamiento.
- **Ruptura de compatibilidad (Breaking Changes):** Ninguna. El ingreso manual de texto o pegado de correos preexistente se mantiene 100% operativo.
