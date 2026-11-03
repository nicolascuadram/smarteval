import { supabase } from '../../utils/supabase';
import { NotificationService } from '../NotificationService';
import type { Usuario, Curso, GestorCurso } from '../../types/database.types';

export interface CourseTeam {
    titular: Usuario | null;
    coDocentes: GestorCurso[];
    ayudantes: GestorCurso[];
    curso: Curso | null;
}

export interface UserCoursePermissions {
    isTitular: boolean;
    isCoDocente: boolean;
    isAyudante: boolean;
    isGestor: boolean;
    canManageGestores: boolean;
    canEditCourse: boolean;
    rolEnCurso: 'TITULAR' | 'CO_DOCENTE' | 'AYUDANTE' | 'ADMIN' | 'SIN_ACCESO';
}

export class GestorService {
    /**
     * Valida si un correo tiene formato institucional válido (@utalca.cl o @alumnos.utalca.cl).
     */
    static isInstitutionalEmail(email: string): boolean {
        const clean = email.trim().toLowerCase();
        return clean.endsWith('@utalca.cl') || clean.endsWith('@alumnos.utalca.cl');
    }

    /**
     * Obtiene el equipo docente y ayudantes completo de un curso.
     */
    static async getGestoresByCourse(courseId: string): Promise<CourseTeam> {
        if (!courseId) {
            return { titular: null, coDocentes: [], ayudantes: [], curso: null };
        }

        // 1. Obtener información del curso y su docente titular
        const { data: cursoData, error: cursoErr } = await supabase
            .from('tabla_curso')
            .select(`
                *,
                docente:tabla_usuario!fk_curso_docente(*)
            `)
            .eq('id', courseId)
            .single();

        if (cursoErr || !cursoData) {
            console.error('[GestorService] Error al obtener curso:', cursoErr);
            return { titular: null, coDocentes: [], ayudantes: [], curso: null };
        }

        const titular = (cursoData as any).docente as Usuario;

        // 2. Obtener lista de gestores asignados en tabla_gestor_curso
        const { data: gestoresData, error: gestoresErr } = await supabase
            .from('tabla_gestor_curso')
            .select(`
                id,
                ref_usuario,
                ref_curso,
                usuario:tabla_usuario!fk_gestor_usuario(*)
            `)
            .eq('ref_curso', courseId);

        if (gestoresErr) {
            console.error('[GestorService] Error al obtener gestores de curso:', gestoresErr);
            return { titular, coDocentes: [], ayudantes: [], curso: cursoData as Curso };
        }

        const allGestores = (gestoresData || []) as unknown as GestorCurso[];

        // 3. Clasificar entre Co-Docentes (rol DOCENTE) y Ayudantes (rol ESTUDIANTE)
        const coDocentes: GestorCurso[] = [];
        const ayudantes: GestorCurso[] = [];

        for (const g of allGestores) {
            if (g.usuario?.rol === 'DOCENTE') {
                coDocentes.push(g);
            } else {
                ayudantes.push(g);
            }
        }

        return {
            titular,
            coDocentes,
            ayudantes,
            curso: cursoData as Curso,
        };
    }

    /**
     * Agrega un nuevo gestor (co-docente o ayudante) al curso a través de su correo institucional.
     */
    static async addGestorByEmail(courseId: string, email: string): Promise<GestorCurso> {
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanEmail) {
            throw new Error('Debes ingresar un correo institucional.');
        }

        if (!this.isInstitutionalEmail(cleanEmail)) {
            throw new Error('El correo debe pertenecer a los dominios @utalca.cl o @alumnos.utalca.cl.');
        }

        // 1. Verificar si el usuario existe en el sistema
        const { data: usuario, error: userError } = await supabase
            .from('tabla_usuario')
            .select('*')
            .ilike('correo', cleanEmail)
            .maybeSingle();

        if (userError || !usuario) {
            throw new Error(
                `El correo "${cleanEmail}" no está registrado en SmartEval. El usuario debe ingresar a la plataforma al menos una vez para registrar su cuenta.`
            );
        }

        // 2. Verificar que no sea el titular del curso
        const { data: curso, error: cursoError } = await supabase
            .from('tabla_curso')
            .select('ref_docente, nombre, codigo')
            .eq('id', courseId)
            .single();

        if (cursoError || !curso) {
            throw new Error('No se encontró el curso especificado.');
        }

        if (curso.ref_docente === usuario.id) {
            throw new Error(`El usuario "${usuario.nombre_completo}" ya es el Docente Titular de este curso.`);
        }

        // 3. Verificar que no esté previamente asignado
        const { data: existingGestor } = await supabase
            .from('tabla_gestor_curso')
            .select('id')
            .eq('ref_curso', courseId)
            .eq('ref_usuario', usuario.id)
            .maybeSingle();

        if (existingGestor) {
            throw new Error(`El usuario "${usuario.nombre_completo}" ya forma parte del equipo de este curso.`);
        }

        // 4. Insertar en tabla_gestor_curso
        const { data: inserted, error: insertError } = await supabase
            .from('tabla_gestor_curso')
            .insert({
                ref_curso: courseId,
                ref_usuario: usuario.id,
            })
            .select(`
                id,
                ref_usuario,
                ref_curso,
                usuario:tabla_usuario!fk_gestor_usuario(*)
            `)
            .single();

        if (insertError) {
            throw new Error(`Error al asignar gestor: ${insertError.message}`);
        }

        const roleLabel = usuario.rol === 'DOCENTE' ? 'co-docente' : 'ayudante';
        NotificationService.dispatch({
            tipo_evento: 'GESTOR_ASIGNADO',
            payload: {
                gestorId: usuario.id,
                ref_curso: courseId,
                titulo: `Asignado como ${roleLabel}: ${curso.nombre}`,
                mensaje: `Has sido incorporado al equipo docente como ${roleLabel} en el curso "${curso.nombre}"${curso.codigo ? ` (${curso.codigo})` : ''}. Ya puedes gestionar sus evaluaciones y material.`,
                url_destino: `/docente/curso/${courseId}/evaluaciones`,
            },
        }).catch((err) => {
            console.warn('[GestorService] Error no bloqueante al despachar notificación de gestor:', err);
        });

        return inserted as unknown as GestorCurso;
    }

    /**
     * Revoca los permisos de un gestor (co-docente o ayudante) del curso.
     */
    static async removeGestor(gestorCursoId: string): Promise<void> {
        if (!gestorCursoId) throw new Error('ID de gestor no válido.');

        const { error } = await supabase
            .from('tabla_gestor_curso')
            .delete()
            .eq('id', gestorCursoId);

        if (error) {
            throw new Error(`Error al remover gestor: ${error.message}`);
        }
    }

    /**
     * Determina los permisos y nivel de rol de un usuario respecto a un curso.
     */
    static async getUserCoursePermissions(courseId: string, userId: string): Promise<UserCoursePermissions> {
        if (!courseId || !userId) {
            return {
                isTitular: false,
                isCoDocente: false,
                isAyudante: false,
                isGestor: false,
                canManageGestores: false,
                canEditCourse: false,
                rolEnCurso: 'SIN_ACCESO',
            };
        }

        // Consultar usuario para verificar si es ADMIN
        const { data: userProfile } = await supabase
            .from('tabla_usuario')
            .select('rol')
            .eq('id', userId)
            .single();

        const isAdmin = userProfile?.rol === 'ADMIN';

        // Consultar curso para verificar titularidad
        const { data: curso } = await supabase
            .from('tabla_curso')
            .select('ref_docente')
            .eq('id', courseId)
            .single();

        const isTitular = curso?.ref_docente === userId;

        if (isTitular) {
            return {
                isTitular: true,
                isCoDocente: false,
                isAyudante: false,
                isGestor: true,
                canManageGestores: true,
                canEditCourse: true,
                rolEnCurso: 'TITULAR',
            };
        }

        // Consultar si es gestor en tabla_gestor_curso
        const { data: gestorPivot } = await supabase
            .from('tabla_gestor_curso')
            .select('id, ref_usuario')
            .eq('ref_curso', courseId)
            .eq('ref_usuario', userId)
            .maybeSingle();

        const isGestor = !!gestorPivot || isAdmin;
        const isCoDocente = isGestor && userProfile?.rol === 'DOCENTE';
        const isAyudante = isGestor && userProfile?.rol === 'ESTUDIANTE';

        let rolEnCurso: UserCoursePermissions['rolEnCurso'] = 'SIN_ACCESO';
        if (isAdmin) rolEnCurso = 'ADMIN';
        else if (isCoDocente) rolEnCurso = 'CO_DOCENTE';
        else if (isAyudante) rolEnCurso = 'AYUDANTE';

        return {
            isTitular: false,
            isCoDocente,
            isAyudante,
            isGestor,
            canManageGestores: isAdmin,
            canEditCourse: isAdmin,
            rolEnCurso,
        };
    }

    /**
     * Obtiene los cursos asignados a un estudiante en su calidad de Ayudante.
     */
    static async getAyudantiasByStudent(studentId: string): Promise<Curso[]> {
        if (!studentId) return [];

        const { data, error } = await supabase
            .from('tabla_gestor_curso')
            .select(`
                curso:tabla_curso!fk_gestor_curso(
                    *,
                    docente:tabla_usuario!fk_curso_docente(*),
                    evaluaciones:tabla_evaluacion!fk_evaluacion_curso(count)
                )
            `)
            .eq('ref_usuario', studentId);

        if (error || !data) {
            console.warn('[GestorService] Error al obtener ayudantías:', error?.message);
            return [];
        }

        return (data || [])
            .map((item: any) => item.curso)
            .filter((c: any) => c !== null)
            .map((c: any) => {
                const count = c.evaluaciones?.[0]?.count ?? 0;
                const { evaluaciones, ...clean } = c;
                return {
                    ...clean,
                    evaluaciones_count: count,
                } as Curso;
            });
    }
}
