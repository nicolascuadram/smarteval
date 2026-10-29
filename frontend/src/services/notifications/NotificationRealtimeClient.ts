import { supabase } from '../../utils/supabase';
import type { Notificacion } from '../../types/database.types';

export type NotificationCallback = (notification: Notificacion) => void;
export type ChangeCallback = () => void;

interface ListenerCallbacks {
    onInsert?: NotificationCallback;
    onUpdate?: ChangeCallback;
    onDelete?: ChangeCallback;
}

interface ActiveUserChannel {
    channel: ReturnType<typeof supabase.channel>;
    listeners: Set<ListenerCallbacks>;
}

/**
 * Cliente reactivo para suscripción en tiempo real a notificaciones personales
 * a través de canales WebSocket de Supabase Realtime (postgres_changes).
 * Elimina la necesidad de realizar polling periódico a PostgreSQL.
 */
export class NotificationRealtimeClient {
    private static activeUserChannels = new Map<string, ActiveUserChannel>();

    /**
     * Se suscribe al canal en tiempo real de notificaciones para el usuario especificado.
     * Retorna una función de limpieza para cancelar la suscripción.
     */
    static subscribe(params: {
        userId: string;
        onInsert?: NotificationCallback;
        onUpdate?: ChangeCallback;
        onDelete?: ChangeCallback;
    }): () => void {
        const { userId, onInsert, onUpdate, onDelete } = params;
        if (!userId) {
            return () => {};
        }

        const listener: ListenerCallbacks = { onInsert, onUpdate, onDelete };
        const existing = this.activeUserChannels.get(userId);

        if (existing) {
            existing.listeners.add(listener);
            return () => {
                existing.listeners.delete(listener);
                if (existing.listeners.size === 0) {
                    supabase.removeChannel(existing.channel);
                    this.activeUserChannels.delete(userId);
                }
            };
        }

        const channelKey = `user-notifs:${userId}`;
        const channel = supabase
            .channel(channelKey)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'tabla_notificacion',
                    filter: `ref_usuario=eq.${userId}`,
                },
                (payload) => {
                    const newNotif = payload.new as Notificacion;
                    const current = this.activeUserChannels.get(userId);
                    current?.listeners.forEach((l) => l.onInsert?.(newNotif));

                    // Disparar evento global para sincronizar componentes
                    if (typeof window !== 'undefined') {
                        window.dispatchEvent(
                            new CustomEvent('notification-received', { detail: newNotif })
                        );
                        window.dispatchEvent(new CustomEvent('notifications-updated'));
                    }
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'tabla_notificacion',
                    filter: `ref_usuario=eq.${userId}`,
                },
                () => {
                    const current = this.activeUserChannels.get(userId);
                    current?.listeners.forEach((l) => l.onUpdate?.());

                    if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('notifications-updated'));
                    }
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'DELETE',
                    schema: 'public',
                    table: 'tabla_notificacion',
                    filter: `ref_usuario=eq.${userId}`,
                },
                () => {
                    const current = this.activeUserChannels.get(userId);
                    current?.listeners.forEach((l) => l.onDelete?.());

                    if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('notifications-updated'));
                    }
                }
            )
            .subscribe((status) => {
                if (status === 'SUBSCRIBED') {
                    // Suscripción establecida exitosamente
                } else if (status === 'CHANNEL_ERROR') {
                    console.warn('[NotificationRealtimeClient] Error en canal de notificaciones.');
                }
            });

        const activeChannel: ActiveUserChannel = {
            channel,
            listeners: new Set([listener]),
        };

        this.activeUserChannels.set(userId, activeChannel);

        return () => {
            const current = this.activeUserChannels.get(userId);
            if (current) {
                current.listeners.delete(listener);
                if (current.listeners.size === 0) {
                    supabase.removeChannel(current.channel);
                    this.activeUserChannels.delete(userId);
                }
            }
        };
    }
}

