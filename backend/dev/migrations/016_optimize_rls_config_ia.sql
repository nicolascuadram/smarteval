-- Migración 016: Optimización de subconsulta RLS en tabla_configuracion_ia
DROP POLICY IF EXISTS admin_manage_config_ia ON public.tabla_configuracion_ia;

CREATE POLICY admin_manage_config_ia ON public.tabla_configuracion_ia
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.tabla_usuario
            WHERE tabla_usuario.id = (SELECT auth.uid()) AND tabla_usuario.rol = 'ADMIN'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.tabla_usuario
            WHERE tabla_usuario.id = (SELECT auth.uid()) AND tabla_usuario.rol = 'ADMIN'
        )
    );
