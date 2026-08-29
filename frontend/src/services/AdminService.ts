import { supabase } from '../utils/supabase';
import { AuthService } from './AuthService';
import type { Usuario } from '../types/database.types';

export interface DocenteWithStats extends Usuario {
    cursos_count?: number;
}

export class AdminService {
    // Obtiene la lista de todos los docentes registrados con su conteo de cursos
    static async getDocentes(): Promise<DocenteWithStats[]> {
        const { data, error } = await supabase
            .from('tabla_usuario')
            .select('*')
            .eq('rol', 'DOCENTE')
            .order('created_at', { ascending: false });

        if (error) {
            throw new Error(`Error al obtener lista de docentes: ${error.message}`);
        }

        const docentes = (data || []) as DocenteWithStats[];

        // Contar cursos a cargo por cada docente
        for (const doc of docentes) {
            const { count } = await supabase
                .from('tabla_curso')
                .select('*', { count: 'exact', head: true })
                .eq('ref_docente', doc.id);

            doc.cursos_count = count || 0;
        }

        return docentes;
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
