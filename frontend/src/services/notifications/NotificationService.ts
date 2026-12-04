import { supabase } from '../../utils/supabase';
import type { Notificacion, NotificationEventType } from '../../types/database.types';

export class NotificationService {
    private static lastScheduledCheckAt = 0;

    /**
     * Dispara en segundo plano la verificación y revelación de archivos programados vencidos,
     * con un throttle en memoria de 15 segundos para evitar sobrecarga de red.
     */
    static triggerScheduledCheck(): void {
        if (typeof window === 'undefined') return;

        const now = Date.now();
        if (now - this.lastScheduledCheckAt < 15000) return;
        this.lastScheduledCheckAt = now;

        fetch('/api/notificaciones/cron-scheduled', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
        }).catch(() => {});
    }

    /**
     * Despacha una notificación invocando la API segura del servidor (/api/notificaciones/dispatch).
     * Inyecta de forma transparente el JWT de autenticación de la sesión activa en el navegador.
     */
    static async dispatch(params: {
        tipo_evento: NotificationEventType;
        payload?: {
            ref_evaluacion?: string | null;
            ref_curso?: string | null;
            ref_emisor?: string | null;
            titulo?: string;
            mensaje?: string;
            url_destino?: string;
            metadata?: Record<string, any>;
            gestorId?: string;
            docName?: string;
            urlEditor?: string;
            errorReason?: string;
            titulo_material?: string;
            tipo_documento?: string;
            file_id?: string;
        };
    }): Promise<{ success: boolean; count?: number; pushSent?: number; error?: string }> {
        if (typeof window === 'undefined') {
            return { success: false, error: 'dispatch solo puede invocarse en el cliente' };
        }

        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const headers: Record<string, string> = {
                'Content-Type': 'application/json',
            };
            if (token) {
                headers['Authorization'] = `Bearer ${token}`;
            }

            const response = await fetch('/api/notificaciones/dispatch', {
                method: 'POST',
                headers,
                credentials: 'include',
                body: JSON.stringify(params),
            });

            const data = await response.json();
            if (!response.ok) {
                console.warn('[NotificationService.dispatch] Fallo HTTP en despacho:', data.error || response.statusText);
                return { success: false, error: data.error || response.statusText };
            }

            return data;
        } catch (error: any) {
            console.warn('[NotificationService.dispatch] Error al despachar notificación:', error.message || error);
            return { success: false, error: error.message || 'Error de red' };
        }
    }

    /**
     * Obtiene el listado de notificaciones de un usuario.
     */
    static async getNotifications(userId: string): Promise<Notificacion[]> {
        if (!userId) return [];

        this.triggerScheduledCheck();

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
                        slug_url,
                        ref_curso,
                        curso:tabla_curso!fk_evaluacion_curso(id, nombre, codigo)
                    ),
                    curso:tabla_curso(id, nombre, codigo)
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

        this.triggerScheduledCheck();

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

    /**
     * Elimina una notificación específica del usuario autenticado (protegido por RLS).
     */
    static async deleteNotification(notificationId: string): Promise<void> {
        if (!notificationId) return;

        try {
            const { error } = await supabase
                .from('tabla_notificacion')
                .delete()
                .eq('id', notificationId);

            if (error) {
                throw new Error(error.message);
            }
        } catch (e: any) {
            console.error('[NotificationService] Error al eliminar notificación:', e);
            throw e;
        }
    }
}
