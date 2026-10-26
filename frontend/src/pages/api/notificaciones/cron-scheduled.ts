import type { APIRoute } from 'astro';
import { NotificationDispatcherService } from '../../../services/NotificationDispatcherService';

const handleCronScheduled: APIRoute = async () => {
    try {
        const result = await NotificationDispatcherService.processScheduledFiles();

        return new Response(
            JSON.stringify({
                success: result.success,
                processed: result.processed,
                notificationsSent: result.notificationsSent,
                pushSent: result.pushSent,
                ...(result.error ? { error: result.error } : {}),
            }),
            {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
            }
        );
    } catch (error: any) {
        console.error('[API /api/notificaciones/cron-scheduled] Error:', error);
        return new Response(
            JSON.stringify({
                success: false,
                processed: 0,
                notificationsSent: 0,
                pushSent: 0,
                error: error.message || 'Error interno al procesar archivos programados.',
            }),
            {
                status: 500,
                headers: { 'Content-Type': 'application/json' },
            }
        );
    }
};

export const GET: APIRoute = handleCronScheduled;
export const POST: APIRoute = handleCronScheduled;
