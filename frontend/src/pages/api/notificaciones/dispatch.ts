import type { APIRoute } from 'astro';
import { getAuthenticatedUser } from '../../../utils/serverAuth';
import {
    NotificationDispatcherService,
    type NotificationEventType,
} from '../../../services/NotificationDispatcherService';

interface DispatchRequestBody {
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
}

export const POST: APIRoute = async ({ request, url }) => {
    try {
        const user = await getAuthenticatedUser(request, url);
        if (!user) {
            return new Response(
                JSON.stringify({ error: 'No autorizado. Se requiere iniciar sesión.' }),
                { status: 401, headers: { 'Content-Type': 'application/json' } }
            );
        }

        let body: DispatchRequestBody;
        try {
            body = await request.json();
        } catch {
            return new Response(
                JSON.stringify({ error: 'Cuerpo de solicitud JSON inválido.' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const { tipo_evento, payload = {} } = body;

        if (!tipo_evento) {
            return new Response(
                JSON.stringify({ error: 'El campo tipo_evento es obligatorio.' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        // Si el payload no tiene ref_emisor, se asigna el usuario autenticado
        const enrichedPayload = {
            ...payload,
            ref_emisor: payload.ref_emisor || user.id,
        };

        const result = await NotificationDispatcherService.dispatch({
            tipo_evento,
            payload: enrichedPayload,
        });

        if (!result.success) {
            return new Response(
                JSON.stringify({
                    error: result.error || 'Fallo al procesar el despacho de notificaciones.',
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
    } catch (error: any) {
        console.error('[API /api/notificaciones/dispatch] Error:', error);
        return new Response(
            JSON.stringify({
                error: error.message || 'Error interno del servidor al despachar notificación.',
            }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
