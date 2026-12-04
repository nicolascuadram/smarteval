# Delta Spec: file-management

## ADDED Requirements

### Requirement: Aislamiento RLS en tabla_archivo y storage.objects con guarda INV-FILE-01
Las operaciones de escritura sobre `public.tabla_archivo` y `storage.objects` (`material-evaluaciones`) DEBEN (SHALL) restringirse a gestores autorizados de la evaluación, docentes o `ADMIN`, haciendo cumplir `INV-FILE-01` en base de datos (`DEBT-FILE-02` cerrada).

#### Scenario: Mutación de archivos restringida a gestores y guarda INV-FILE-01 en PostgreSQL
- **WHEN** un usuario no autorizado intenta insertar, actualizar o eliminar filas en `tabla_archivo` o binarios en `storage.objects` (`material-evaluaciones`), o un gestor intenta publicar un archivo `VISIBLE` bajo una evaluación `OCULTO`
- **THEN** PostgreSQL deniega la operación por violación de política RLS.
