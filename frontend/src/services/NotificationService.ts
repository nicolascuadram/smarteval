import { supabase } from '../utils/supabase';
import type { Notificacion } from '../types/database.types';

export class NotificationService {
    /**
     * Obtiene el listado de notificaciones de un usuario.
     */
    static async getNotifications(userId: string): Promise<Notificacion[]> {
        if (!userId) return [];

        try {
            const { data, error } = await supabase
                .from('tabla_notificacion')
                .select(`
                    id,
                    ref_usuario,
                    ref_evaluacion,
                    ref_curso,
                    ref_emisor,
                    tipo_evento,
                    url_destino,
                    metadata,
                    titulo,
                    mensaje,
                    leido,
                    created_at,
                    updated_at,
                    evaluacion:tabla_evaluacion!fk_notificacion_evaluacion(
                        id,
                        titulo,
                        ref_curso,
                        curso:tabla_curso!fk_evaluacion_curso(id, nombre, codigo)
                    )
                `)
                .eq('ref_usuario', userId)
                .order('created_at', { ascending: false });

            if (error) {
                console.warn('[NotificationService] Error al obtener notificaciones:', error.message);
                return [];
            }

            return (data || []) as unknown as Notificacion[];
        } catch (e) {
            console.error('[NotificationService] Error al cargar notificaciones:', e);
            return [];
        }
    }

    /**
     * Obtiene la cantidad de notificaciones pendientes (no leídas).
     */
    static async getUnreadCount(userId: string): Promise<number> {
        if (!userId) return 0;

        try {
            const { count, error } = await supabase
                .from('tabla_notificacion')
                .select('id', { count: 'exact', head: true })
                .eq('ref_usuario', userId)
                .eq('leido', false);

            if (error) {
                console.warn('[NotificationService] Error al contar notificaciones no leídas:', error.message);
                return 0;
            }

            return count ?? 0;
        } catch (e) {
            console.error('[NotificationService] Error inesperado en getUnreadCount:', e);
            return 0;
        }
    }

    /**
     * Marca una notificación específica como leída.
     */
    static async markAsRead(notificationId: string): Promise<void> {
        if (!notificationId) return;

        try {
            const { error } = await supabase
                .from('tabla_notificacion')
                .update({ leido: true, updated_at: new Date().toISOString() })
                .eq('id', notificationId);

            if (error) {
                throw new Error(error.message);
            }
        } catch (e: any) {
            console.error('[NotificationService] Error al marcar como leída:', e);
            throw e;
        }
    }

    /**
     * Marca todas las notificaciones pendientes de un usuario como leídas.
     */
    static async markAllAsRead(userId: string): Promise<void> {
        if (!userId) return;

        try {
            const { error } = await supabase
                .from('tabla_notificacion')
                .update({ leido: true, updated_at: new Date().toISOString() })
                .eq('ref_usuario', userId)
                .eq('leido', false);

            if (error) {
                throw new Error(error.message);
            }
        } catch (e: any) {
            console.error('[NotificationService] Error al marcar todas como leídas:', e);
            throw e;
        }
    }
}
