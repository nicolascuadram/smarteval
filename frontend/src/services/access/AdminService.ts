import { supabase } from '../../utils/supabase';
import { AuthService } from './AuthService';
import type { Usuario } from '../../types/database.types';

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

    // Registra un nuevo docente mediante endpoint seguro de servidor (sin alterar la sesión activa del administrador)
    static async createDocente(nombreCompleto: string, correo: string, password: string): Promise<void> {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;

        const response = await fetch('/api/admin/docentes', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ nombreCompleto, correo, password }),
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'Error al registrar la cuenta del docente.');
        }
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

    // Elimina un docente mediante endpoint seguro de servidor (eliminando credenciales de autenticación y perfil público)
    static async deleteDocente(id: string): Promise<void> {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;

        const response = await fetch(`/api/admin/docentes?id=${encodeURIComponent(id)}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'Error al eliminar la cuenta del docente.');
        }
    }
}
