import type { APIRoute } from 'astro';
import { getAdminClient } from '../../../utils/supabase';
import { getAuthenticatedUser, getAuthenticatedUserProfile } from '../../../utils/serverAuth';
import { NotificationDispatcherService } from '../../../services/NotificationDispatcherService';

interface DiagnosticPushBody {
    targetUserId?: string;
    titulo?: string;
    mensaje?: string;
    url_destino?: string;
}

export const GET: APIRoute = async ({ request, url }) => {
    try {
        const user = await getAuthenticatedUser(request, url);
        if (!user) {
            return new Response(
                JSON.stringify({ error: 'No autorizado. Se requiere iniciar sesión.' }),
                { status: 401, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const publicKey =
            process.env.VAPID_PUBLIC_KEY ||
            import.meta.env.VAPID_PUBLIC_KEY ||
            process.env.PUBLIC_VAPID_KEY ||
            import.meta.env.PUBLIC_VAPID_KEY;
        const privateKey =
            process.env.VAPID_PRIVATE_KEY ||
            import.meta.env.VAPID_PRIVATE_KEY;

        const vapidConfigured = Boolean(publicKey && privateKey);

        const adminClient = getAdminClient();
        const { data, error } = await adminClient
            .from('tabla_push_subscription')
            .select('id, endpoint, user_agent, created_at')
            .eq('ref_usuario', user.id);

        if (error) {
            return new Response(
                JSON.stringify({ error: error.message }),
                { status: 500, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const subscriptions = data || [];

        return new Response(
            JSON.stringify({
                authenticated: true,
                userId: user.id,
                vapidConfigured,
                subscriptionsCount: subscriptions.length,
                subscriptions,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Error interno del servidor';
        return new Response(
            JSON.stringify({ error: message }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};

export const POST: APIRoute = async ({ request, url }) => {
    try {
        const profile = await getAuthenticatedUserProfile(request, url);
        if (!profile) {
            return new Response(
                JSON.stringify({ error: 'No autorizado. Se requiere iniciar sesión.' }),
                { status: 401, headers: { 'Content-Type': 'application/json' } }
            );
        }
        const { user, rol } = profile;

        let body: DiagnosticPushBody = {};
        try {
            body = await request.json();
        } catch {
            body = {};
        }

        const targetUserId = body.targetUserId || user.id;
        const defaultUrlDestino =
            rol === 'ESTUDIANTE' ? '/estudiante/notificaciones' : '/docente/notificaciones';

        const result = await NotificationDispatcherService.dispatch({
            tipo_evento: 'AVISO_DOCENTE',
            payload: {
                targetUserId,
                ref_emisor: user.id,
                titulo: body.titulo || 'Notificación de Diagnóstico SmartEval',
                mensaje: body.mensaje || 'Prueba de verificación de conectividad Web Push PWA.',
                url_destino: body.url_destino || defaultUrlDestino,
            },
        });

        if (!result.success) {
            return new Response(
                JSON.stringify({
                    success: false,
                    count: result.count,
                    pushSent: result.pushSent,
                    error: result.error || 'Error al despachar notificación de diagnóstico.',
                }),
                { status: 500, headers: { 'Content-Type': 'application/json' } }
            );
        }

        return new Response(
            JSON.stringify({
                success: true,
                count: result.count,
                pushSent: result.pushSent,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Error interno del servidor';
        return new Response(
            JSON.stringify({ error: message }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
