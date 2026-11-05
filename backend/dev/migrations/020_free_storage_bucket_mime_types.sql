-- =========================================================================
-- Migración 020: Permitir cualquier tipo de archivo (allowed_mime_types = NULL)
-- en el bucket privado material-evaluaciones
-- =========================================================================

UPDATE storage.buckets
SET allowed_mime_types = NULL
WHERE id = 'material-evaluaciones';
