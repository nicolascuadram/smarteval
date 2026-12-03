-- 1. Crear bucket privado
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'material-evaluaciones',
    'material-evaluaciones',
    false, -- Privado (requiere URLs firmadas)
    52428800, -- 50MB
    NULL -- Permitir cualquier formato de archivo (allowed_mime_types = NULL)
)
ON CONFLICT (id) DO UPDATE
SET allowed_mime_types = NULL,
    file_size_limit = 52428800;

-- 2. Políticas RLS para storage.objects
DROP POLICY IF EXISTS "Acceso a material-evaluaciones" ON storage.objects;
DROP POLICY IF EXISTS "Permitir subida a usuarios autenticados" ON storage.objects;
DROP POLICY IF EXISTS "Permitir lectura a usuarios autenticados" ON storage.objects;
DROP POLICY IF EXISTS "Permitir eliminacion a usuarios autenticados" ON storage.objects;
DROP POLICY IF EXISTS "Permitir actualizacion a usuarios autenticados" ON storage.objects;

CREATE POLICY "Permitir lectura a usuarios autenticados"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'material-evaluaciones');

CREATE POLICY "Permitir subida a usuarios autenticados"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
    bucket_id = 'material-evaluaciones'
    AND (
        public.fn_es_gestor_o_docente((SELECT auth.uid()))
        OR CURRENT_USER = 'service_role'
    )
);

CREATE POLICY "Permitir actualizacion a usuarios autenticados"
ON storage.objects FOR UPDATE TO authenticated
USING (
    bucket_id = 'material-evaluaciones'
    AND (
        public.fn_es_gestor_o_docente((SELECT auth.uid()))
        OR CURRENT_USER = 'service_role'
    )
)
WITH CHECK (
    bucket_id = 'material-evaluaciones'
    AND (
        public.fn_es_gestor_o_docente((SELECT auth.uid()))
        OR CURRENT_USER = 'service_role'
    )
);

CREATE POLICY "Permitir eliminacion a usuarios autenticados"
ON storage.objects FOR DELETE TO authenticated
USING (
    bucket_id = 'material-evaluaciones'
    AND (
        public.fn_es_gestor_o_docente((SELECT auth.uid()))
        OR CURRENT_USER = 'service_role'
    )
);
