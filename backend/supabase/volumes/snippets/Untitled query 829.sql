-- 1. Añade la restricción sin validar las filas existentes inmediatamente
ALTER TABLE public.tabla_archivo
ADD CONSTRAINT chk_archivo_datos_plantilla
CHECK (datos_plantilla IS NULL OR origen IN ('PLANTILLA', 'IA'))
NOT VALID;
-- 2. Valida las filas existentes en segundo plano
ALTER TABLE public.tabla_archivo
VALIDATE CONSTRAINT chk_archivo_datos_plantilla;