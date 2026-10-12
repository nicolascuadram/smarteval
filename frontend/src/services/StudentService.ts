import { supabase } from '../utils/supabase';
import type {
    Curso,
    Evaluacion,
    RecentEvaluationItem,
    StudentCourseItem,
    TipoAcceso,
} from '../types/database.types';

export interface StudentCourseDetail {
    curso: Curso;
    isAyudante: boolean;
    evaluaciones: Evaluacion[];
}

export class StudentService {
    /**
     * Registra un acceso a un repositorio de evaluación (QR o Enlace Directo).
     * Silencia fallos para no interrumpir la experiencia del usuario.
     */
    static async recordAccess(params: {
        evalId: string;
        userId?: string | null;
        accessType?: TipoAcceso;
    }): Promise<void> {
        try {
            const { evalId, userId = null, accessType = 'DIRECT_LINK' } = params;
            if (!evalId) return;

            const { error } = await supabase.from('tabla_acceso').insert({
                ref_evaluacion: evalId,
                ref_usuario: userId || null,
                tipo_acceso: accessType,
            });

            if (error) {
                console.warn('[StudentService] No se pudo registrar acceso:', error.message);
            }
        } catch (e) {
            console.warn('[StudentService] Error inesperado registrando acceso:', e);
        }
    }

    /**
     * Obtiene el historial de evaluaciones recientemente abiertas por el estudiante.
     * Agrupa y deduplica por evaluación para mostrar la más reciente de cada una.
     */
    static async getRecentEvaluations(userId: string, limit = 6): Promise<RecentEvaluationItem[]> {
        if (!userId) return [];

        try {
            const { data, error } = await supabase
                .from('tabla_acceso')
                .select(`
                    id,
                    ref_evaluacion,
                    tipo_acceso,
                    created_at,
                    evaluacion:tabla_evaluacion!fk_acceso_evaluacion(
                        id,
                        titulo,
                        tipo,
                        slug_url,
                        estado,
                        ref_curso,
                        created_at,
                        curso:tabla_curso!fk_evaluacion_curso(
                            id,
                            nombre,
                            codigo,
                            periodo,
                            docente:tabla_usuario!fk_curso_docente(nombre_completo, correo)
                        )
                    )
                `)
                .eq('ref_usuario', userId)
                .order('created_at', { ascending: false })
                .limit(40);

            if (error || !data) {
                console.warn('[StudentService] Error obteniendo historial reciente:', error?.message);
                return [];
            }

            const seenEvals = new Set<string>();
            const items: RecentEvaluationItem[] = [];

            for (const row of data) {
                const evalData = row.evaluacion as any;
                if (!evalData || !evalData.id) continue;

                if (!seenEvals.has(evalData.id)) {
                    seenEvals.add(evalData.id);
                    items.push({
                        evaluacion: evalData as Evaluacion,
                        ultimo_acceso: row.created_at,
                        tipo_acceso: row.tipo_acceso as TipoAcceso,
                    });
                }

                if (items.length >= limit) break;
            }

            return items;
        } catch (e) {
            console.error('[StudentService] Error al obtener evaluaciones recientes:', e);
            return [];
        }
    }

    /**
     * Obtiene las asignaturas que el estudiante ha descubierto (por acceso previo a evaluaciones)
     * más los cursos donde está asignado como ayudante.
     */
    static async getDiscoveredCourses(userId: string): Promise<StudentCourseItem[]> {
        if (!userId) return [];

        try {
            // 1. Cursos donde es Ayudante (en tabla_gestor_curso)
            const { data: ayudantiasData } = await supabase
                .from('tabla_gestor_curso')
                .select(`
                    ref_curso,
                    curso:tabla_curso!fk_gestor_curso(
                        *,
                        docente:tabla_usuario!fk_curso_docente(*),
                        evaluaciones:tabla_evaluacion!fk_evaluacion_curso(count)
                    )
                `)
                .eq('ref_usuario', userId);

            // 2. Evaluaciones accedidas por el alumno para extraer cursos descubiertos
            const { data: accesosData } = await supabase
                .from('tabla_acceso')
                .select(`
                    created_at,
                    evaluacion:tabla_evaluacion!fk_acceso_evaluacion(
                        ref_curso,
                        curso:tabla_curso!fk_evaluacion_curso(
                            *,
                            docente:tabla_usuario!fk_curso_docente(*),
                            evaluaciones:tabla_evaluacion!fk_evaluacion_curso(count)
                        )
                    )
                `)
                .eq('ref_usuario', userId)
                .order('created_at', { ascending: false });

            const courseMap = new Map<string, StudentCourseItem>();

            // Procesar ayudantías primero
            if (ayudantiasData) {
                for (const item of ayudantiasData) {
                    const c = item.curso as any;
                    if (c && c.id) {
                        const count = c.evaluaciones?.[0]?.count ?? 0;
                        const { evaluaciones, ...cleanCourse } = c;
                        courseMap.set(c.id, {
                            ...cleanCourse,
                            evaluaciones_count: count,
                            is_ayudante: true,
                        });
                    }
                }
            }

            // Procesar cursos accedidos
            if (accesosData) {
                for (const item of accesosData) {
                    const evalObj = item.evaluacion as any;
                    const c = evalObj?.curso;
                    if (c && c.id) {
                        const existing = courseMap.get(c.id);
                        if (!existing) {
                            const count = c.evaluaciones?.[0]?.count ?? 0;
                            const { evaluaciones, ...cleanCourse } = c;
                            courseMap.set(c.id, {
                                ...cleanCourse,
                                evaluaciones_count: count,
                                is_ayudante: false,
                                ultima_interaccion: item.created_at,
                            });
                        } else if (!existing.ultima_interaccion) {
                            existing.ultima_interaccion = item.created_at;
                        }
                    }
                }
            }

            const courses = Array.from(courseMap.values());
            // Ordenar: ayudantías primero, luego por nombre
            courses.sort((a, b) => {
                if (a.is_ayudante && !b.is_ayudante) return -1;
                if (!a.is_ayudante && b.is_ayudante) return 1;
                return a.nombre.localeCompare(b.nombre);
            });

            return courses;
        } catch (e) {
            console.error('[StudentService] Error al obtener cursos del estudiante:', e);
            return [];
        }
    }

    /**
     * Obtiene el detalle de un curso para el portal estudiante con sus evaluaciones
     * y comprobación de rol de ayudante.
     */
    static async getCourseDetail(courseId: string, userId: string): Promise<StudentCourseDetail | null> {
        if (!courseId) return null;

        try {
            // 1. Obtener datos del curso
            const { data: cursoData, error: cursoError } = await supabase
                .from('tabla_curso')
                .select(`
                    *,
                    docente:tabla_usuario!fk_curso_docente(*)
                `)
                .eq('id', courseId)
                .single();

            if (cursoError || !cursoData) {
                console.warn('[StudentService] Curso no encontrado:', cursoError?.message);
                return null;
            }

            // 2. Verificar si el usuario es ayudante
            let isAyudante = false;
            if (userId) {
                const { data: gestorData } = await supabase
                    .from('tabla_gestor_curso')
                    .select('id')
                    .eq('ref_curso', courseId)
                    .eq('ref_usuario', userId)
                    .maybeSingle();

                isAyudante = !!gestorData;
            }

            // 3. Obtener evaluaciones del curso
            const { data: evalsData } = await supabase
                .from('tabla_evaluacion')
                .select(`
                    *,
                    archivos:tabla_archivo!fk_archivo_evaluacion(count)
                `)
                .eq('ref_curso', courseId)
                .order('created_at', { ascending: false });

            const cleanEvals = (evalsData || []).map((ev: any) => {
                const archivosCount = ev.archivos?.[0]?.count ?? 0;
                const { archivos, ...clean } = ev;
                return {
                    ...clean,
                    archivos_count: archivosCount,
                } as Evaluacion;
            });

            return {
                curso: cursoData as Curso,
                isAyudante,
                evaluaciones: cleanEvals,
            };
        } catch (e) {
            console.error('[StudentService] Error al cargar detalle del curso:', e);
            return null;
        }
    }
}
