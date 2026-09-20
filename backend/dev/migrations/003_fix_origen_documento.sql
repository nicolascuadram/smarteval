-- =========================================================================
-- MIGRACIÓN: CORRECCIÓN DE ENUM origen_documento Y VALOR POR DEFECTO
-- =========================================================================

-- 1. Agregar el valor 'SUBIDO' al enum origen_documento (requiere commit antes de su uso)
ALTER TYPE public.origen_documento ADD VALUE IF NOT EXISTS 'SUBIDO';

-- 2. Actualizar el valor predeterminado de la columna origen en tabla_archivo
ALTER TABLE public.tabla_archivo ALTER COLUMN origen SET DEFAULT 'SUBIDO'::public.origen_documento;
