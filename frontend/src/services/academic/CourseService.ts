import { supabase } from '../../utils/supabase';
import type { Curso, CreateCourseDTO, UpdateCourseDTO } from '../../types/database.types';

export class CourseService {
    // Obtiene los cursos donde el usuario es titular o gestor colaborador (o todos si no se especifica docente)
    static async getCoursesByTeacher(teacherId?: string): Promise<Curso[]> {
        if (!teacherId) {
            // Si no hay docente logueado, listar todos los cursos disponibles
            const { data, error } = await supabase
                .from('tabla_curso')
                .select(`
                    *,
                    docente:tabla_usuario!fk_curso_docente(*),
                    evaluaciones:tabla_evaluacion!fk_evaluacion_curso(count)
                `)
                .order('created_at', { ascending: false });

            if (error) {
                console.warn('Error al obtener cursos generales:', error.message);
                return [];
            }

            return (data || []).map((course: any) => {
                const count = course.evaluaciones?.[0]?.count ?? 0;
                const { evaluaciones, ...cleanCourse } = course;
                return {
                    ...cleanCourse,
                    evaluaciones_count: count,
                } as Curso;
            });
        }

        // 1. Obtener cursos donde es titular con conteo relacional directo
        const { data: titularCourses, error: titularError } = await supabase
            .from('tabla_curso')
            .select(`
                *,
                docente:tabla_usuario!fk_curso_docente(*),
                evaluaciones:tabla_evaluacion!fk_evaluacion_curso(count)
            `)
            .eq('ref_docente', teacherId)
            .order('created_at', { ascending: false });

        if (titularError) {
            console.warn('Error al obtener cursos titulares:', titularError.message);
        }

        // 2. Obtener cursos donde es gestor/colaborador con conteo relacional directo
        const { data: gestorPivot, error: gestorError } = await supabase
            .from('tabla_gestor_curso')
            .select(`
                curso:tabla_curso(
                    *,
                    docente:tabla_usuario!fk_curso_docente(*),
                    evaluaciones:tabla_evaluacion!fk_evaluacion_curso(count)
                )
            `)
            .eq('ref_usuario', teacherId);

        if (gestorError) {
            console.warn('Error al obtener cursos colaboradores:', gestorError.message);
        }

        const mapCourseWithCount = (c: any): Curso => {
            const count = c.evaluaciones?.[0]?.count ?? 0;
            const { evaluaciones, ...clean } = c;
            return {
                ...clean,
                evaluaciones_count: count,
            } as Curso;
        };

        const collaboratorCourses = (gestorPivot || [])
            .map((item: any) => item.curso)
            .filter((c: any) => c !== null)
            .map(mapCourseWithCount);

        const titularMapped = (titularCourses || []).map(mapCourseWithCount);

        // 3. Unir y desduplicar por ID (sin bucles de conteo posteriores)
        const allCoursesMap = new Map<string, Curso>();
        for (const c of titularMapped) {
            allCoursesMap.set(c.id, c);
        }
        for (const c of collaboratorCourses) {
            allCoursesMap.set(c.id, c);
        }

        return Array.from(allCoursesMap.values());
    }

    // Obtiene un curso específico por su ID
    static async getCourseById(courseId: string): Promise<Curso | null> {
        if (!courseId) return null;

        const { data, error } = await supabase
            .from('tabla_curso')
            .select(`
                *,
                docente:tabla_usuario!fk_curso_docente(*),
                evaluaciones:tabla_evaluacion!fk_evaluacion_curso(count)
            `)
            .eq('id', courseId)
            .single();

        if (error || !data) {
            return null;
        }

        const count = (data as any).evaluaciones?.[0]?.count ?? 0;
        const { evaluaciones, ...clean } = data as any;
        return {
            ...clean,
            evaluaciones_count: count,
        } as Curso;
    }

    // Crea un nuevo curso
    static async createCourse(dto: CreateCourseDTO): Promise<Curso> {
        const cleanNombre = dto.nombre.trim();
        const cleanCodigo = dto.codigo && dto.codigo.trim() ? dto.codigo.trim().toUpperCase() : null;
        const cleanPeriodo = dto.periodo.trim();
        const cleanDescripcion = dto.descripcion.trim();

        if (!cleanNombre || !cleanPeriodo) {
            throw new Error('El nombre y periodo del curso son obligatorios.');
        }

        if (!dto.ref_docente) {
            throw new Error('Se requiere un ID de docente para crear el curso.');
        }

        const { data, error } = await supabase
            .from('tabla_curso')
            .insert({
                nombre: cleanNombre,
                descripcion: cleanDescripcion,
                codigo: cleanCodigo,
                periodo: cleanPeriodo,
                ref_docente: dto.ref_docente,
            })
            .select(`
                *,
                docente:tabla_usuario!fk_curso_docente(*)
            `)
            .single();

        if (error) {
            if (error.code === '23505') {
                throw new Error(`Ya existe un curso con el código "${cleanCodigo}" en el periodo "${cleanPeriodo}".`);
            }
            throw new Error(error.message);
        }

        return data as Curso;
    }

    // Actualiza la información de un curso existente
    static async updateCourse(courseId: string, dto: UpdateCourseDTO): Promise<Curso> {
        const updates: any = {};
        if (dto.nombre !== undefined) updates.nombre = dto.nombre.trim();
        if (dto.descripcion !== undefined) updates.descripcion = dto.descripcion.trim();
        if (dto.codigo !== undefined) {
            updates.codigo = dto.codigo && dto.codigo.trim() ? dto.codigo.trim().toUpperCase() : null;
        }
        if (dto.periodo !== undefined) updates.periodo = dto.periodo.trim();
        updates.updated_at = new Date().toISOString();

        const { data, error } = await supabase
            .from('tabla_curso')
            .update(updates)
            .eq('id', courseId)
            .select(`
                *,
                docente:tabla_usuario!fk_curso_docente(*)
            `)
            .single();

        if (error) {
            if (error.code === '23505') {
                throw new Error(`Ya existe un curso con ese código en el periodo especificado.`);
            }
            throw new Error(error.message);
        }

        return data as Curso;
    }

    // Elimina un curso
    static async deleteCourse(courseId: string): Promise<void> {
        const { error } = await supabase
            .from('tabla_curso')
            .delete()
            .eq('id', courseId);

        if (error) {
            throw new Error(error.message);
        }
    }

    // Obtiene las métricas integrales de salud pedagógica y accesos del curso
    static async getCourseHealthMetrics(courseId: string) {
        if (!courseId) {
            throw new Error('ID de curso requerido');
        }

        // 1. Obtener evaluaciones del curso
        const { data: evaluations, error: evalError } = await supabase
            .from('tabla_evaluacion')
            .select('*')
            .eq('ref_curso', courseId)
            .order('created_at', { ascending: false });

        if (evalError) {
            console.warn('[CourseService] Error al obtener evaluaciones:', evalError.message);
        }

        const evals = evaluations || [];
        const totalEvaluations = evals.length;
        const visibleEvaluations = evals.filter((e) => e.estado === 'VISIBLE').length;
        const hiddenEvaluations = totalEvaluations - visibleEvaluations;
        const evalIds = evals.map((e) => e.id);

        // 2. Obtener accesos a las evaluaciones del curso
        let evalAccesses: any[] = [];
        if (evalIds.length > 0) {
            const { data: accesses, error: accessError } = await supabase
                .from('tabla_acceso')
                .select('id, ref_evaluacion, tipo_acceso')
                .in('ref_evaluacion', evalIds);

            if (!accessError && accesses) {
                evalAccesses = accesses;
            }
        }

        // Totalizar métricas agregadas a partir de los accesos a las evaluaciones
        const totalAccessCount = evalAccesses.length;
        const qrAccessCount = evalAccesses.filter((a) => a.tipo_acceso === 'QR_SCAN').length;
        const directAccessCount = totalAccessCount - qrAccessCount;

        // Mapear evaluaciones con sus conteos de acceso
        const evaluationsWithAccess = evals.map((ev) => {
            const related = evalAccesses.filter((a) => a.ref_evaluacion === ev.id);
            const qr = related.filter((a) => a.tipo_acceso === 'QR_SCAN').length;
            const direct = related.length - qr;
            return {
                ...ev,
                totalAccesses: related.length,
                qrAccesses: qr,
                directAccesses: direct,
            };
        });

        // 4. Conteo de estudiantes en lista blanca
        const { count: enrolledCount } = await supabase
            .from('tabla_control_acceso')
            .select('id', { count: 'exact', head: true })
            .eq('ref_curso', courseId);

        const isPublic = (enrolledCount ?? 0) === 0;

        // 5. Verificar si tiene ayudante asignado (gestor con rol ESTUDIANTE)
        const { data: managers } = await supabase
            .from('tabla_gestor_curso')
            .select(`
                id,
                usuario:tabla_usuario!fk_gestor_usuario(rol)
            `)
            .eq('ref_curso', courseId);

        const hasTeachingAssistant = (managers || []).some(
            (m: any) => m.usuario && m.usuario.rol === 'ESTUDIANTE'
        );

        return {
            totalEvaluations,
            visibleEvaluations,
            hiddenEvaluations,
            totalAccessCount,
            qrAccessCount,
            directAccessCount,
            studentsEnrolledCount: enrolledCount ?? 0,
            hasTeachingAssistant,
            isPublic,
            evaluationsWithAccess,
        };
    }
}
