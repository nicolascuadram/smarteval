import { supabase } from '../../utils/supabase';

export interface DocenteWithStats {
    id: string;
    correo: string;
    nombre_completo: string;
    rol?: string;
    registrado: boolean;
    cursos_count: number;
    created_at: string;
    updated_at?: string;
}

export type DocenteItem = DocenteWithStats;

export class AdminService {
    // Obtiene la nómina consolidada de docentes (autorizados y registrados)
    static async getDocentes(): Promise<DocenteWithStats[]> {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;

        const response = await fetch('/api/admin/docentes', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error || 'Error al obtener lista de docentes.');
        }

        const data = await response.json();
        return data as DocenteWithStats[];
    }

    // Pre-autoriza a un docente institucional en la lista blanca (sin requerir contraseña)
    static async authorizeDocente(correo: string, nombreCompleto?: string): Promise<void> {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;

        const response = await fetch('/api/admin/docentes', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ correo, nombreCompleto }),
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'Error al autorizar correo docente.');
        }
    }

    // Método de compatibilidad para registrar/autorizar docente
    static async createDocente(nombreCompleto: string, correo: string, _password?: string): Promise<void> {
        return this.authorizeDocente(correo, nombreCompleto);
    }

    // Actualiza los datos de un docente
    static async updateDocente(id: string, nombreCompleto: string): Promise<void> {
        const cleanName = nombreCompleto.trim();
        // Intentar actualizar en tabla_usuario
        const { data: updatedUser, error: errUser } = await supabase
            .from('tabla_usuario')
            .update({
                nombre_completo: cleanName,
                updated_at: new Date().toISOString(),
            })
            .eq('id', id)
            .select()
            .maybeSingle();

        if (errUser) {
            throw new Error(errUser.message);
        }

        // Si no estaba en tabla_usuario, actualizar en tabla_docente_autorizado
        if (!updatedUser) {
            const { error: errAut } = await supabase
                .from('tabla_docente_autorizado')
                .update({
                    nombre: cleanName,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', id);

            if (errAut) {
                throw new Error(errAut.message);
            }
        }
    }

    // Elimina o revoca la autorización de un docente mediante endpoint seguro de servidor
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
            throw new Error(data.error || 'Error al eliminar la cuenta o revocar autorización del docente.');
        }
    }
}
