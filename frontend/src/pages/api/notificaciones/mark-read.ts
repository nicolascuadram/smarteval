import type { APIRoute } from 'astro';
import { getAdminClient } from '../../../utils/supabase';
import { getAuthenticatedUser } from '../../../utils/serverAuth';

interface MarkReadBody {
    id?: string;
    all?: boolean;
}

export const POST: APIRoute = async ({ request, url }) => {
    try {
        const user = await getAuthenticatedUser(request, url);
        const body: MarkReadBody = await request.json().catch(() => ({}));
        const adminClient = getAdminClient();
        const nowIso = new Date().toISOString();

        if (!user && !body.id) {
            return new Response(
                JSON.stringify({ error: 'No autorizado. Se requiere iniciar sesión.' }),
                { status: 401, headers: { 'Content-Type': 'application/json' } }
            );
        }

        if (body.all) {
            if (!user) {
                return new Response(
                    JSON.stringify({ error: 'No autorizado. Se requiere iniciar sesión.' }),
                    { status: 401, headers: { 'Content-Type': 'application/json' } }
                );
            }
            const { error } = await adminClient
                .from('tabla_notificacion')
                .update({ leido: true, updated_at: nowIso })
                .eq('ref_usuario', user.id)
                .eq('leido', false);

            if (error) {
                console.error('[API-Notificaciones-MarkRead] Error al marcar todas:', error);
                return new Response(
                    JSON.stringify({ error: 'Error al actualizar notificaciones.' }),
                    { status: 500, headers: { 'Content-Type': 'application/json' } }
                );
            }
        } else if (body.id) {
            let updateQuery = adminClient
                .from('tabla_notificacion')
                .update({ leido: true, updated_at: nowIso })
                .eq('id', body.id);

            if (user) {
                updateQuery = updateQuery.eq('ref_usuario', user.id);
            }

            const { error } = await updateQuery;

            if (error) {
                console.error('[API-Notificaciones-MarkRead] Error al marcar notificación:', error);
                return new Response(
                    JSON.stringify({ error: 'Error al actualizar la notificación.' }),
                    { status: 500, headers: { 'Content-Type': 'application/json' } }
                );
            }
        } else {
            return new Response(
                JSON.stringify({ error: 'Debe especificarse "id" o "all: true".' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        return new Response(
            JSON.stringify({ success: true }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
    } catch (err: unknown) {
        console.error('[API-Notificaciones-MarkRead] Error inesperado:', err);
        const message = err instanceof Error ? err.message : 'Error interno del servidor';
        return new Response(
            JSON.stringify({ error: message }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
