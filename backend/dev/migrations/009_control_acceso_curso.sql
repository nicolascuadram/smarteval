-- =========================================================================
-- MIGRACIÓN 009: CONTROL DE ACCESO A NIVEL DE CURSO
-- =========================================================================
-- Reestructura tabla_control_acceso para asociar las listas de estudiantes
-- autorizados directamente a un curso (ref_curso) en lugar de una evaluación.
--
-- Un curso sin registros en esta tabla se considera PÚBLICO (cualquier estudiante
-- o invitado puede acceder a sus evaluaciones y descubrirlo por QR/enlace).
--
-- Si un curso tiene registros en esta tabla, se considera RESTRINGIDO y solo
-- los estudiantes cuyo correo esté en la lista (además de los gestores del curso
-- y administradores) podrán acceder a sus evaluaciones y visualizarlo en su panel.
-- =========================================================================

-- 1. Recrear tabla_control_acceso referenciando a tabla_curso
DROP TABLE IF EXISTS public.tabla_control_acceso CASCADE;

CREATE TABLE public.tabla_control_acceso (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ref_curso UUID NOT NULL,
    correo_autorizado VARCHAR(255) NOT NULL, -- Correo del estudiante autorizado (incluso si aún no se registra)
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    CONSTRAINT fk_control_acceso_curso
        FOREIGN KEY (ref_curso) 
        REFERENCES public.tabla_curso(id) 
        ON DELETE CASCADE,

    CONSTRAINT chk_correo_autorizado 
        CHECK (correo_autorizado LIKE '%@%'),

    -- Evita duplicar el mismo correo en el mismo curso
    CONSTRAINT uq_curso_correo 
        UNIQUE (ref_curso, correo_autorizado)
);

COMMENT ON TABLE public.tabla_control_acceso IS 'Lista blanca de correos institucionales autorizados para visualizar un curso restringido y sus evaluaciones.';

-- 2. Índices de optimización
CREATE INDEX IF NOT EXISTS idx_control_acceso_curso ON public.tabla_control_acceso(ref_curso);
CREATE INDEX IF NOT EXISTS idx_control_acceso_correo ON public.tabla_control_acceso(correo_autorizado);

-- 3. Funciones auxiliares con SECURITY DEFINER
-- Verifica si un curso no posee restricciones (es público)
CREATE OR REPLACE FUNCTION public.fn_es_curso_publico(p_curso_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT NOT EXISTS (
        SELECT 1 
        FROM public.tabla_control_acceso 
        WHERE ref_curso = p_curso_id
    );
$$;

-- Determina si un estudiante específico puede acceder a un curso
CREATE OR REPLACE FUNCTION public.fn_puede_estudiante_acceder_curso(p_curso_id UUID, p_correo TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Si el curso es público (no tiene lista blanca), se permite el acceso
    IF NOT EXISTS (SELECT 1 FROM public.tabla_control_acceso WHERE ref_curso = p_curso_id) THEN
        RETURN TRUE;
    END IF;

    -- Si el curso es restringido, se requiere un correo válido
    IF p_correo IS NULL OR TRIM(p_correo) = '' THEN
        RETURN FALSE;
    END IF;

    -- Verificar coincidencia insensible a mayúsculas/minúsculas
    RETURN EXISTS (
        SELECT 1 
        FROM public.tabla_control_acceso 
        WHERE ref_curso = p_curso_id 
          AND LOWER(TRIM(correo_autorizado)) = LOWER(TRIM(p_correo))
    );
END;
$$;

-- Determina si un estudiante específico puede acceder a una evaluación dada
CREATE OR REPLACE FUNCTION public.fn_puede_estudiante_acceder_evaluacion(p_eval_id UUID, p_correo TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_curso_id UUID;
BEGIN
    SELECT ref_curso INTO v_curso_id
    FROM public.tabla_evaluacion
    WHERE id = p_eval_id;

    IF v_curso_id IS NULL THEN
        RETURN FALSE;
    END IF;

    RETURN public.fn_puede_estudiante_acceder_curso(v_curso_id, p_correo);
END;
$$;

-- 4. Políticas RLS para tabla_control_acceso
ALTER TABLE public.tabla_control_acceso ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de control de acceso de curso" ON public.tabla_control_acceso;
DROP POLICY IF EXISTS "Solo titular o admin puede agregar estudiantes a control de acceso" ON public.tabla_control_acceso;
DROP POLICY IF EXISTS "Solo titular o admin puede remover estudiantes de control de acceso" ON public.tabla_control_acceso;
DROP POLICY IF EXISTS "Solo titular o admin puede actualizar control de acceso" ON public.tabla_control_acceso;

CREATE POLICY "Lectura de control de acceso de curso"
ON public.tabla_control_acceso
FOR SELECT
USING (
    (SELECT auth.uid()) IS NOT NULL AND (
        -- El docente titular, co-docentes o ayudantes del curso pueden ver la lista
        public.fn_puede_ver_gestores_curso(ref_curso, (SELECT auth.uid()))
        -- El estudiante puede verificar si su propio correo figura en la lista
        OR EXISTS (
            SELECT 1 FROM public.tabla_usuario u
            WHERE u.id = (SELECT auth.uid()) 
              AND LOWER(TRIM(u.correo)) = LOWER(TRIM(tabla_control_acceso.correo_autorizado))
        )
        -- Administrador
        OR EXISTS (
            SELECT 1 FROM public.tabla_usuario 
            WHERE id = (SELECT auth.uid()) AND rol = 'ADMIN'
        )
    )
);

CREATE POLICY "Solo titular o admin puede agregar estudiantes a control de acceso"
ON public.tabla_control_acceso
FOR INSERT
WITH CHECK (
    public.fn_es_titular_o_admin_curso(ref_curso, (SELECT auth.uid()))
);

CREATE POLICY "Solo titular o admin puede remover estudiantes de control de acceso"
ON public.tabla_control_acceso
FOR DELETE
USING (
    public.fn_es_titular_o_admin_curso(ref_curso, (SELECT auth.uid()))
);

CREATE POLICY "Solo titular o admin puede actualizar control de acceso"
ON public.tabla_control_acceso
FOR UPDATE
USING (
    public.fn_es_titular_o_admin_curso(ref_curso, (SELECT auth.uid()))
)
WITH CHECK (
    public.fn_es_titular_o_admin_curso(ref_curso, (SELECT auth.uid()))
);

-- 5. Actualizar política de lectura de tabla_archivo para respetar cursos restringidos
DROP POLICY IF EXISTS "Permitir lectura de archivos disponibles o gestionados" ON public.tabla_archivo;

CREATE POLICY "Permitir lectura de archivos disponibles o gestionados" 
ON public.tabla_archivo 
FOR SELECT 
USING (
    (
        (fecha_disponibilidad IS NULL OR fecha_disponibilidad <= NOW())
        AND public.fn_puede_estudiante_acceder_evaluacion(
            ref_evaluacion, 
            (SELECT correo FROM public.tabla_usuario WHERE id = (SELECT auth.uid()))
        )
    )
    OR
    (
        auth.uid() IS NOT NULL AND (
            ref_gestor = auth.uid()
            OR public.fn_puede_gestionar_evaluacion(ref_evaluacion, auth.uid())
        )
    )
);
