import type { APIRoute } from 'astro';
import { getAdminClient } from '../../../utils/supabase';

interface UnsubscribeBody {
    endpoint: string;
}

export const POST: APIRoute = async ({ request }) => {
    try {
        const body: UnsubscribeBody = await request.json();
        const { endpoint } = body;

        if (!endpoint || typeof endpoint !== 'string') {
            return new Response(
                JSON.stringify({ error: 'Endpoint requerido.' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const adminClient = getAdminClient();
        const { error } = await adminClient
            .from('tabla_push_subscription')
            .delete()
            .eq('endpoint', endpoint);

        if (error) {
            console.error('[API-Push-Unsubscribe] Error al eliminar suscripción:', error);
            return new Response(
                JSON.stringify({ error: 'Error al desuscribir endpoint en base de datos.' }),
                { status: 500, headers: { 'Content-Type': 'application/json' } }
            );
        }

        return new Response(
            JSON.stringify({ success: true }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
    } catch (err: unknown) {
        console.error('[API-Push-Unsubscribe] Error inesperado:', err);
        const message = err instanceof Error ? err.message : 'Error interno del servidor';
        return new Response(
            JSON.stringify({ error: message }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
