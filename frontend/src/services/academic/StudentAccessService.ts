import { supabase } from '../../utils/supabase';
import type { ControlAccesoCurso, Usuario } from '../../types/database.types';

export interface BatchAddResult {
    added: number;
    ignored: number;
    errors: string[];
}

export class StudentAccessService {
    /**
     * Obtiene la lista de correos autorizados para un curso específico,
     * enriqueciendo cada registro con los datos del perfil si el estudiante
     * ya tiene una cuenta creada en SmartEval.
     */
    static async getAccessListByCourse(courseId: string): Promise<ControlAccesoCurso[]> {
        if (!courseId) return [];

        try {
            // 1. Obtener registros de control de acceso para el curso
            const { data: accessRows, error: accessError } = await supabase
                .from('tabla_control_acceso')
                .select('*')
                .eq('ref_curso', courseId)
                .order('created_at', { ascending: false });

            if (accessError || !accessRows) {
                console.error('[StudentAccessService] Error obteniendo lista de acceso:', accessError?.message);
                return [];
            }

            if (accessRows.length === 0) {
                return [];
            }

            // 2. Extraer correos en minúsculas para buscar perfiles en tabla_usuario
            const emails = accessRows.map((row) => row.correo_autorizado.toLowerCase().trim());

            const { data: usersData, error: usersError } = await supabase
                .from('tabla_usuario')
                .select('*')
                .in('correo', emails);

            if (usersError) {
                console.warn('[StudentAccessService] Error al cruzar con tabla_usuario:', usersError.message);
            }

            const userMap = new Map<string, Usuario>();
            if (usersData) {
                for (const u of usersData) {
                    userMap.set(u.correo.toLowerCase().trim(), u as Usuario);
                }
            }

            // 3. Ensamblar lista enriquecida
            return accessRows.map((row) => {
                const normalizedEmail = row.correo_autorizado.toLowerCase().trim();
                return {
                    id: row.id,
                    ref_curso: row.ref_curso,
                    correo_autorizado: row.correo_autorizado,
                    created_at: row.created_at,
                    updated_at: row.updated_at,
                    usuario: userMap.get(normalizedEmail) || null,
                };
            });
        } catch (e) {
            console.error('[StudentAccessService] Error inesperado:', e);
            return [];
        }
    }

    /**
     * Comprueba si un curso es público (no tiene lista blanca de acceso definida).
     */
    static async isCoursePublic(courseId: string): Promise<boolean> {
        if (!courseId) return true;

        try {
            const { data, error } = await supabase.rpc('fn_es_curso_publico', {
                p_curso_id: courseId,
            });

            if (error) {
                // Fallback por conteo directo
                const { count } = await supabase
                    .from('tabla_control_acceso')
                    .select('id', { count: 'exact', head: true })
                    .eq('ref_curso', courseId);
                return (count ?? 0) === 0;
            }

            return !!data;
        } catch (e) {
            console.warn('[StudentAccessService] Error verificando estado público:', e);
            return true;
        }
    }

    /**
     * Verifica si un estudiante (mediante su correo) tiene autorización para acceder a un curso.
     */
    static async checkAccess(courseId: string, email?: string | null): Promise<boolean> {
        if (!courseId) return false;

        try {
            const cleanEmail = email ? email.trim().toLowerCase() : '';
            const { data, error } = await supabase.rpc('fn_puede_estudiante_acceder_curso', {
                p_curso_id: courseId,
                p_correo: cleanEmail,
            });

            if (error) {
                console.warn('[StudentAccessService] Error comprobando acceso vía RPC:', error.message);
                // Fallback: verificar si el curso es público
                const isPublic = await this.isCoursePublic(courseId);
                if (isPublic) return true;
                if (!cleanEmail) return false;

                const { data: match } = await supabase
                    .from('tabla_control_acceso')
                    .select('id')
                    .eq('ref_curso', courseId)
                    .ilike('correo_autorizado', cleanEmail)
                    .maybeSingle();

                return !!match;
            }

            return !!data;
        } catch (e) {
            console.error('[StudentAccessService] Excepción al comprobar acceso:', e);
            return false;
        }
    }

    /**
     * Agrega uno o múltiples correos electrónicos a la lista blanca del curso.
     * Sanitiza, valida formato de email y descarta duplicados existentes.
     */
    /**
     * Extrae de forma agnóstica y resiliente todos los correos institucionales
     * de estudiantes (@alumnos.utalca.cl) desde texto plano o contenido CSV.
     * Ignora celdas, encabezados, columnas ajenas y desduplica los resultados.
     */
    static extractStudentEmailsFromText(rawText: string): string[] {
        if (!rawText || typeof rawText !== 'string') {
            return [];
        }

        const studentEmailRegex = /[a-zA-Z0-9._%+-]+@alumnos\.utalca\.cl/gi;
        const matches = rawText.match(studentEmailRegex);

        if (!matches || matches.length === 0) {
            return [];
        }

        const uniqueEmails = new Set<string>();
        for (const email of matches) {
            const clean = email.trim().toLowerCase();
            if (clean) {
                uniqueEmails.add(clean);
            }
        }

        return Array.from(uniqueEmails);
    }

    static async addAuthorizedEmails(courseId: string, rawEmails: string[]): Promise<BatchAddResult> {
        const result: BatchAddResult = {
            added: 0,
            ignored: 0,
            errors: [],
        };

        if (!courseId || !rawEmails || rawEmails.length === 0) {
            return result;
        }

        const emailRegex = /^[a-zA-Z0-9._%+-]+@alumnos\.utalca\.cl$/i;
        const validEmails = new Set<string>();

        for (const raw of rawEmails) {
            const cleaned = raw.trim().toLowerCase();
            if (!cleaned) continue;

            if (!emailRegex.test(cleaned)) {
                result.errors.push(`Dominio o formato inválido (se requiere @alumnos.utalca.cl): "${raw}"`);
                continue;
            }

            validEmails.add(cleaned);
        }

        if (validEmails.size === 0) {
            return result;
        }

        try {
            // Consultar los correos que ya existen para este curso
            const { data: existingRows } = await supabase
                .from('tabla_control_acceso')
                .select('correo_autorizado')
                .eq('ref_curso', courseId);

            const existingSet = new Set(
                (existingRows || []).map((r) => r.correo_autorizado.trim().toLowerCase())
            );

            const emailsToInsert: { ref_curso: string; correo_autorizado: string }[] = [];

            for (const email of validEmails) {
                if (existingSet.has(email)) {
                    result.ignored++;
                } else {
                    emailsToInsert.push({
                        ref_curso: courseId,
                        correo_autorizado: email,
                    });
                }
            }

            if (emailsToInsert.length === 0) {
                return result;
            }

            const { data: inserted, error: insertError } = await supabase
                .from('tabla_control_acceso')
                .insert(emailsToInsert)
                .select('id');

            if (insertError) {
                console.error('[StudentAccessService] Error al insertar correos:', insertError.message);
                result.errors.push(`Error en base de datos: ${insertError.message}`);
                return result;
            }

            result.added = inserted?.length ?? emailsToInsert.length;
            return result;
        } catch (e: any) {
            console.error('[StudentAccessService] Excepción al agregar correos:', e);
            result.errors.push(e.message || 'Error desconocido');
            return result;
        }
    }

    /**
     * Elimina un estudiante de la lista blanca del curso por su ID de registro.
     */
    static async removeAuthorizedEmail(accessId: string): Promise<boolean> {
        if (!accessId) return false;

        try {
            const { error } = await supabase
                .from('tabla_control_acceso')
                .delete()
                .eq('id', accessId);

            if (error) {
                console.error('[StudentAccessService] Error eliminando registro:', error.message);
                return false;
            }

            return true;
        } catch (e) {
            console.error('[StudentAccessService] Excepción al eliminar registro:', e);
            return false;
        }
    }

    /**
     * Vacía la lista de acceso de un curso, transformándolo nuevamente en un curso público.
     */
    static async clearAccessList(courseId: string): Promise<boolean> {
        if (!courseId) return false;

        try {
            const { error } = await supabase
                .from('tabla_control_acceso')
                .delete()
                .eq('ref_curso', courseId);

            if (error) {
                console.error('[StudentAccessService] Error al vaciar lista de acceso:', error.message);
                return false;
            }

            return true;
        } catch (e) {
            console.error('[StudentAccessService] Excepción al vaciar lista de acceso:', e);
            return false;
        }
    }
}
