import { supabase } from '../utils/supabase';
import { AuthService } from './AuthService';
import type { Usuario } from '../types/database.types';

export interface DocenteWithStats extends Usuario {
    cursos_count?: number;
}

export class AdminService {
    // Obtiene la lista de todos los docentes registrados con su conteo de cursos (agregación directa)
    static async getDocentes(): Promise<DocenteWithStats[]> {
        const { data, error } = await supabase
            .from('tabla_usuario')
            .select(`
                *,
                cursos:tabla_curso!fk_curso_docente(count)
            `)
            .eq('rol', 'DOCENTE')
            .order('created_at', { ascending: false });

        if (error) {
            throw new Error(`Error al obtener lista de docentes: ${error.message}`);
        }

        return (data || []).map((doc: any) => {
            const count = doc.cursos?.[0]?.count ?? 0;
            const { cursos, ...cleanDoc } = doc;
            return {
                ...cleanDoc,
                cursos_count: count,
            } as DocenteWithStats;
        });
    }

    // Registra un nuevo docente mediante AuthService
    static async createDocente(nombreCompleto: string, correo: string, password: string): Promise<void> {
        await AuthService.registerDocente(correo, password, nombreCompleto);
    }

    // Actualiza los datos de un docente
    static async updateDocente(id: string, nombreCompleto: string): Promise<Usuario> {
        const { data, error } = await supabase
            .from('tabla_usuario')
            .update({
                nombre_completo: nombreCompleto.trim(),
                updated_at: new Date().toISOString(),
            })
            .eq('id', id)
            .select()
            .single();

        if (error) {
            throw new Error(error.message);
        }

        return data as Usuario;
    }

    // Elimina un docente de tabla_usuario
    static async deleteDocente(id: string): Promise<void> {
        const { error } = await supabase
            .from('tabla_usuario')
            .delete()
            .eq('id', id);

        if (error) {
            throw new Error(error.message);
        }
    }
}
