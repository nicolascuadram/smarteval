-- =========================================================================
-- POLÍTICAS RLS (Row Level Security) PARA SMARTEVAL
-- =========================================================================

-- 1. Tabla Usuario
DROP POLICY IF EXISTS "Permitir lectura de perfiles a todos" ON public.tabla_usuario;
DROP POLICY IF EXISTS "Permitir insertar perfil" ON public.tabla_usuario;
DROP POLICY IF EXISTS "Permitir actualizar perfil" ON public.tabla_usuario;
DROP POLICY IF EXISTS "Permitir eliminar perfil" ON public.tabla_usuario;

CREATE POLICY "Permitir lectura de perfiles a todos" ON public.tabla_usuario FOR SELECT USING (true);
CREATE POLICY "Permitir insertar perfil" ON public.tabla_usuario FOR INSERT WITH CHECK (true);
CREATE POLICY "Permitir actualizar perfil" ON public.tabla_usuario FOR UPDATE USING (true);
CREATE POLICY "Permitir eliminar perfil" ON public.tabla_usuario FOR DELETE USING (true);

-- 2. Tabla Curso
DROP POLICY IF EXISTS "Permitir lectura de cursos a todos" ON public.tabla_curso;
DROP POLICY IF EXISTS "Permitir crear cursos" ON public.tabla_curso;
DROP POLICY IF EXISTS "Permitir actualizar cursos" ON public.tabla_curso;
DROP POLICY IF EXISTS "Permitir eliminar cursos" ON public.tabla_curso;

CREATE POLICY "Permitir lectura de cursos a todos" ON public.tabla_curso FOR SELECT USING (true);
CREATE POLICY "Permitir crear cursos" ON public.tabla_curso FOR INSERT WITH CHECK (true);
CREATE POLICY "Permitir actualizar cursos" ON public.tabla_curso FOR UPDATE USING (true);
CREATE POLICY "Permitir eliminar cursos" ON public.tabla_curso FOR DELETE USING (true);

-- 3. Tabla Gestor Curso
DROP POLICY IF EXISTS "Permitir todo en tabla_gestor_curso" ON public.tabla_gestor_curso;
CREATE POLICY "Permitir todo en tabla_gestor_curso" ON public.tabla_gestor_curso FOR ALL USING (true);

-- 4. Tabla Evaluación
DROP POLICY IF EXISTS "Permitir lectura de evaluaciones a todos" ON public.tabla_evaluacion;
DROP POLICY IF EXISTS "Permitir crear evaluaciones" ON public.tabla_evaluacion;
DROP POLICY IF EXISTS "Permitir actualizar evaluaciones" ON public.tabla_evaluacion;
DROP POLICY IF EXISTS "Permitir eliminar evaluaciones" ON public.tabla_evaluacion;

CREATE POLICY "Permitir lectura de evaluaciones a todos" ON public.tabla_evaluacion FOR SELECT USING (true);
CREATE POLICY "Permitir crear evaluaciones" ON public.tabla_evaluacion FOR INSERT WITH CHECK (true);
CREATE POLICY "Permitir actualizar evaluaciones" ON public.tabla_evaluacion FOR UPDATE USING (true);
CREATE POLICY "Permitir eliminar evaluaciones" ON public.tabla_evaluacion FOR DELETE USING (true);

-- 5. Tabla Archivo
DROP POLICY IF EXISTS "Permitir lectura de archivos" ON public.tabla_archivo;
DROP POLICY IF EXISTS "Permitir insertar archivos" ON public.tabla_archivo;
DROP POLICY IF EXISTS "Permitir actualizar archivos" ON public.tabla_archivo;
DROP POLICY IF EXISTS "Permitir eliminar archivos" ON public.tabla_archivo;

CREATE POLICY "Permitir lectura de archivos" ON public.tabla_archivo FOR SELECT USING (true);
CREATE POLICY "Permitir insertar archivos" ON public.tabla_archivo FOR INSERT WITH CHECK (true);
CREATE POLICY "Permitir actualizar archivos" ON public.tabla_archivo FOR UPDATE USING (true);
CREATE POLICY "Permitir eliminar archivos" ON public.tabla_archivo FOR DELETE USING (true);

-- 6. Bucket Storage material-evaluaciones
INSERT INTO storage.buckets (id, name, public)
VALUES ('material-evaluaciones', 'material-evaluaciones', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Acceso a material-evaluaciones" ON storage.objects;
CREATE POLICY "Acceso a material-evaluaciones" ON storage.objects FOR ALL USING (bucket_id = 'material-evaluaciones');
