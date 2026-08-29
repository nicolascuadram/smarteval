import { supabase } from '../utils/supabase';
import type { Curso, CreateCourseDTO, UpdateCourseDTO } from '../types/database.types';

export class CourseService {
    // Obtiene los cursos donde el usuario es titular o gestor colaborador (o todos si no se especifica docente)
    static async getCoursesByTeacher(teacherId?: string): Promise<Curso[]> {
        if (!teacherId) {
            // Si no hay docente logueado, listar todos los cursos disponibles
            const { data, error } = await supabase
                .from('tabla_curso')
                .select(`
                    *,
                    docente:tabla_usuario!fk_curso_docente(*)
                `)
                .order('created_at', { ascending: false });

            if (error) {
                console.warn('Error al obtener cursos generales:', error.message);
                return [];
            }

            const courses = (data || []) as Curso[];
            for (const course of courses) {
                const { count } = await supabase
                    .from('tabla_evaluacion')
                    .select('*', { count: 'exact', head: true })
                    .eq('ref_curso', course.id);
                course.evaluaciones_count = count || 0;
            }
            return courses;
        }

        // 1. Obtener cursos donde es titular
        const { data: titularCourses, error: titularError } = await supabase
            .from('tabla_curso')
            .select(`
                *,
                docente:tabla_usuario!fk_curso_docente(*)
            `)
            .eq('ref_docente', teacherId)
            .order('created_at', { ascending: false });

        if (titularError) {
            console.warn('Error al obtener cursos titulares:', titularError.message);
        }

        // 2. Obtener cursos donde es gestor/colaborador
        const { data: gestorPivot, error: gestorError } = await supabase
            .from('tabla_gestor_curso')
            .select(`
                curso:tabla_curso(
                    *,
                    docente:tabla_usuario!fk_curso_docente(*)
                )
            `)
            .eq('ref_usuario', teacherId);

        if (gestorError) {
            console.warn('Error al obtener cursos colaboradores:', gestorError.message);
        }

        const collaboratorCourses = (gestorPivot || [])
            .map((item: any) => item.curso)
            .filter((c: any) => c !== null);

        // 3. Unir y desduplicar por ID
        const allCoursesMap = new Map<string, Curso>();
        for (const c of titularCourses || []) {
            allCoursesMap.set(c.id, c);
        }
        for (const c of collaboratorCourses) {
            allCoursesMap.set(c.id, c);
        }

        const coursesList = Array.from(allCoursesMap.values());

        // 4. Obtener conteo de evaluaciones por curso
        for (const course of coursesList) {
            const { count, error: countError } = await supabase
                .from('tabla_evaluacion')
                .select('*', { count: 'exact', head: true })
                .eq('ref_curso', course.id);

            course.evaluaciones_count = countError ? 0 : (count || 0);
        }

        return coursesList;
    }

    // Obtiene un curso específico por su ID
    static async getCourseById(courseId: string): Promise<Curso | null> {
        if (!courseId) return null;

        const { data, error } = await supabase
            .from('tabla_curso')
            .select(`
                *,
                docente:tabla_usuario!fk_curso_docente(*)
            `)
            .eq('id', courseId)
            .single();

        if (error || !data) {
            return null;
        }

        return data as Curso;
    }

    // Crea un nuevo curso
    static async createCourse(dto: CreateCourseDTO): Promise<Curso> {
        const cleanNombre = dto.nombre.trim();
        const cleanCodigo = dto.codigo.trim().toUpperCase();
        const cleanPeriodo = dto.periodo.trim();
        const cleanDescripcion = dto.descripcion.trim();

        if (!cleanNombre || !cleanCodigo || !cleanPeriodo) {
            throw new Error('El nombre, código y periodo del curso son obligatorios.');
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
        if (dto.codigo !== undefined) updates.codigo = dto.codigo.trim().toUpperCase();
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
}
