import type { APIRoute } from 'astro';
import { getAdminClient } from '../../../utils/supabase';
import { getAuthenticatedUser } from '../../../utils/serverAuth';

interface SubscribeBody {
    subscription: {
        endpoint: string;
        keys?: {
            p256dh?: string;
            auth?: string;
        };
    };
    userAgent?: string;
    clientError?: {
        step?: string;
        name?: string;
        message?: string;
        permission?: string;
        isStandalone?: boolean;
        userAgent?: string;
    };
}

export const POST: APIRoute = async ({ request, url }) => {
    try {
        if (request.headers.get('x-push-client-error') === '1') {
            const errPayload = await request.json().catch(() => ({}));
            console.error('[API-Push-Subscribe] Error reportado por el navegador del cliente:', JSON.stringify(errPayload));
            return new Response(
                JSON.stringify({ logged: true }),
                { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const user = await getAuthenticatedUser(request, url);
        if (!user) {
            return new Response(
                JSON.stringify({ error: 'No autorizado. Se requiere iniciar sesión.' }),
                { status: 401, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const body: SubscribeBody = await request.json();
        const { subscription, userAgent } = body;

        if (!subscription || !subscription.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
            return new Response(
                JSON.stringify({ error: 'Estructura PushSubscription inválida o incompleta.' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const adminClient = getAdminClient();
        const nowIso = new Date().toISOString();

        const { error } = await adminClient
            .from('tabla_push_subscription')
            .upsert(
                {
                    ref_usuario: user.id,
                    endpoint: subscription.endpoint,
                    p256dh: subscription.keys.p256dh,
                    auth: subscription.keys.auth,
                    user_agent: userAgent || request.headers.get('user-agent') || null,
                    last_used_at: nowIso,
                    updated_at: nowIso,
                },
                { onConflict: 'endpoint' }
            );

        if (error) {
            console.error('[API-Push-Subscribe] Error al registrar suscripción:', error);
            return new Response(
                JSON.stringify({ error: 'Error al persistir la suscripción push en base de datos.' }),
                { status: 500, headers: { 'Content-Type': 'application/json' } }
            );
        }

        return new Response(
            JSON.stringify({ success: true }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
    } catch (err: unknown) {
        console.error('[API-Push-Subscribe] Error inesperado:', err);
        const message = err instanceof Error ? err.message : 'Error interno del servidor';
        return new Response(
            JSON.stringify({ error: message }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
