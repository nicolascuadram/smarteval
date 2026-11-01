import { supabase } from '../../utils/supabase';
import { StudentAccessService } from './StudentAccessService';
import type {
    Curso,
    Evaluacion,
    RecentEvaluationItem,
    StudentCourseItem,
    TipoAcceso,
} from '../../types/database.types';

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

            // Si es un estudiante registrado, auto-suscribir de forma silenciosa para recibir alertas
            if (userId) {
                Promise.resolve(
                    supabase
                        .from('tabla_suscripcion')
                        .upsert(
                            { ref_usuario: userId, ref_evaluacion: evalId },
                            { onConflict: 'ref_usuario,ref_evaluacion', ignoreDuplicates: true }
                        )
                )
                    .then(({ error: subError }) => {
                        if (subError && subError.code !== '23505') {
                            console.warn('[StudentService] No se pudo auto-suscribir:', subError.message);
                        }
                    })
                    .catch((err: unknown) => {
                        console.warn('[StudentService] Error inesperado en auto-suscripción:', err);
                    });
            }
        } catch (e) {
            console.warn('[StudentService] Error inesperado registrando acceso:', e);
        }
    }

    /**
     * Registra un acceso a un curso académico (vía QR o Enlace Directo).
     * Silencia fallos para no interrumpir la navegación del estudiante.
     */
    static async recordCourseAccess(params: {
        courseId: string;
        userId?: string | null;
        accessType?: TipoAcceso;
    }): Promise<void> {
        try {
            const { courseId, userId = null, accessType = 'DIRECT_LINK' } = params;
            if (!courseId) return;

            const { error } = await supabase.from('tabla_acceso').insert({
                ref_curso: courseId,
                ref_evaluacion: null,
                ref_usuario: userId || null,
                tipo_acceso: accessType,
            });

            if (error) {
                console.warn('[StudentService] No se pudo registrar acceso de curso:', error.message);
            }
        } catch (e) {
            console.warn('[StudentService] Error inesperado registrando acceso de curso:', e);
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
                if (evalData.estado === 'OCULTO') continue;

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
     * Obtiene las asignaturas a las que el estudiante tiene acceso:
     * 1. Cursos donde es Ayudante (en tabla_gestor_curso).
     * 2. Cursos restringidos donde su correo figura en la lista blanca (tabla_control_acceso).
     * 3. Cursos públicos descubiertos previamente por acceso a evaluaciones (tabla_acceso).
     */
    static async getDiscoveredCourses(userId: string, userEmail?: string): Promise<StudentCourseItem[]> {
        if (!userId) return [];

        try {
            // Resolver correo del estudiante si no se suministró explícitamente
            let studentEmail = userEmail ? userEmail.trim().toLowerCase() : '';
            if (!studentEmail) {
                const { data: uData } = await supabase
                    .from('tabla_usuario')
                    .select('correo')
                    .eq('id', userId)
                    .maybeSingle();
                if (uData?.correo) {
                    studentEmail = uData.correo.trim().toLowerCase();
                }
            }

            const courseMap = new Map<string, StudentCourseItem>();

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
                            es_restringido: false,
                        });
                    }
                }
            }

            // 2. Cursos donde su correo institucional figura en tabla_control_acceso (pre-autorizados)
            if (studentEmail) {
                const { data: accessListData } = await supabase
                    .from('tabla_control_acceso')
                    .select(`
                        ref_curso,
                        created_at,
                        curso:tabla_curso!fk_control_acceso_curso(
                            *,
                            docente:tabla_usuario!fk_curso_docente(*),
                            evaluaciones:tabla_evaluacion!fk_evaluacion_curso(count)
                        )
                    `)
                    .ilike('correo_autorizado', studentEmail);

                if (accessListData) {
                    for (const item of accessListData) {
                        const c = item.curso as any;
                        if (c && c.id && !courseMap.has(c.id)) {
                            const count = c.evaluaciones?.[0]?.count ?? 0;
                            const { evaluaciones, ...cleanCourse } = c;
                            courseMap.set(c.id, {
                                ...cleanCourse,
                                evaluaciones_count: count,
                                is_ayudante: false,
                                es_restringido: true,
                                autorizado_por_lista: true,
                                ultima_interaccion: item.created_at,
                            });
                        }
                    }
                }
            }

            // 3. Evaluaciones accedidas por el alumno para extraer cursos descubiertos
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

            if (accesosData && accesosData.length > 0) {
                // Identificar qué cursos descubiertos por acceso no están aún en el mapa
                const candidateCourses = new Map<string, { course: any; lastAccess: string }>();
                for (const item of accesosData) {
                    const evalObj = item.evaluacion as any;
                    const c = evalObj?.curso;
                    if (c && c.id && !courseMap.has(c.id) && !candidateCourses.has(c.id)) {
                        candidateCourses.set(c.id, { course: c, lastAccess: item.created_at });
                    }
                }

                if (candidateCourses.size > 0) {
                    const candidateIds = Array.from(candidateCourses.keys());
                    // Consultar cuáles de estos cursos tienen lista blanca (son restringidos)
                    const { data: restrictedRows } = await supabase
                        .from('tabla_control_acceso')
                        .select('ref_curso')
                        .in('ref_curso', candidateIds);

                    const restrictedSet = new Set((restrictedRows || []).map((r) => r.ref_curso));

                    for (const [cId, { course: c, lastAccess }] of candidateCourses.entries()) {
                        const isRestricted = restrictedSet.has(cId);
                        // Solo incluimos el curso descubierto si es PÚBLICO
                        // (Si es restringido y el alumno no estaba en la lista, no se incluye)
                        if (!isRestricted) {
                            const count = c.evaluaciones?.[0]?.count ?? 0;
                            const { evaluaciones, ...cleanCourse } = c;
                            courseMap.set(cId, {
                                ...cleanCourse,
                                evaluaciones_count: count,
                                is_ayudante: false,
                                es_restringido: false,
                                ultima_interaccion: lastAccess,
                            });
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
     * y comprobación de autorización (ayudantía, curso público o lista blanca).
     */
    static async getCourseDetail(courseId: string, userId: string, userEmail?: string): Promise<StudentCourseDetail | null> {
        if (!courseId) return null;

        try {
            // Resolver correo si no viene provisto
            let studentEmail = userEmail ? userEmail.trim().toLowerCase() : '';
            if (!studentEmail && userId) {
                const { data: uData } = await supabase
                    .from('tabla_usuario')
                    .select('correo')
                    .eq('id', userId)
                    .maybeSingle();
                if (uData?.correo) {
                    studentEmail = uData.correo.trim().toLowerCase();
                }
            }

            // 1. Verificar si el usuario es ayudante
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

            // 2. Si no es ayudante, verificar si tiene autorización para acceder al curso
            if (!isAyudante) {
                const hasAccess = await StudentAccessService.checkAccess(courseId, studentEmail);
                if (!hasAccess) {
                    console.warn(`[StudentService] Acceso denegado al curso '${courseId}' para correo: '${studentEmail}'`);
                    return null;
                }
            }

            // 3. Obtener datos del curso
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

            // 4. Obtener evaluaciones visibles del curso
            const { data: evalsData } = await supabase
                .from('tabla_evaluacion')
                .select(`
                    *,
                    archivos:tabla_archivo!fk_archivo_evaluacion(count)
                `)
                .eq('ref_curso', courseId)
                .eq('estado', 'VISIBLE')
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
