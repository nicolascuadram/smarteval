import type { APIRoute } from 'astro';
import { getAdminClient } from '../../../utils/supabase';
import { getAuthenticatedUserProfile } from '../../../utils/serverAuth';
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
        const profile = await getAuthenticatedUserProfile(request, url);
        if (!profile) {
            return new Response(
                JSON.stringify({ error: 'No autorizado. Se requiere iniciar sesión.' }),
                { status: 401, headers: { 'Content-Type': 'application/json' } }
            );
        }
        const { user, rol } = profile;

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

        // Verificar autorización para ESTUDIANTE: solo si es gestor asignado en tabla_gestor_curso
        if (rol === 'ESTUDIANTE') {
            const adminClient = getAdminClient();
            let targetCursoId = payload.ref_curso || null;

            if (!targetCursoId && payload.ref_evaluacion) {
                const { data: evalRow } = await adminClient
                    .from('tabla_evaluacion')
                    .select('ref_curso')
                    .eq('id', payload.ref_evaluacion)
                    .maybeSingle();
                targetCursoId = evalRow?.ref_curso || null;
            }

            if (!targetCursoId) {
                return new Response(
                    JSON.stringify({ error: 'Acceso denegado. No tienes permisos para despachar notificaciones.' }),
                    { status: 403, headers: { 'Content-Type': 'application/json' } }
                );
            }

            const { data: gestorRow } = await adminClient
                .from('tabla_gestor_curso')
                .select('id')
                .eq('ref_curso', targetCursoId)
                .eq('ref_usuario', user.id)
                .maybeSingle();

            if (!gestorRow) {
                return new Response(
                    JSON.stringify({ error: 'Acceso denegado. Solo docentes o gestores del curso pueden despachar notificaciones.' }),
                    { status: 403, headers: { 'Content-Type': 'application/json' } }
                );
            }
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
