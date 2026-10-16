import type { APIRoute } from 'astro';
import { supabase } from '../../../utils/supabase';
import { getAiServiceUrl } from '../../../utils/ai-service';


export const queueContextIndexing = async (archivo_id: string, ref_evaluacion: string): Promise<Response> => {
    if (!archivo_id || !ref_evaluacion) {
        return new Response(
            JSON.stringify({ error: 'archivo_id y ref_evaluacion son requeridos.' }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
    }

    // 1. Actualizar estado en tabla_archivo a PROCESSING y es_contexto_ia = true
    const { error: dbError } = await supabase
        .from('tabla_archivo')
        .update({
            es_contexto_ia: true,
            estado_indexacion: 'PROCESSING',
            updated_at: new Date().toISOString(),
        })
        .eq('id', archivo_id);

    if (dbError) {
        return new Response(
            JSON.stringify({ error: `Error al actualizar base de datos: ${dbError.message}` }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }

    // 2. Notificar al microservicio de IA para encolar la indexación
    const aiUrl = getAiServiceUrl();
    try {
        const aiRes = await fetch(`${aiUrl}/api/v1/context/index`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                archivo_id,
                ref_evaluacion,
            }),
        });

        if (!aiRes.ok) {
            const errJson = await aiRes.json().catch(() => ({}));
            console.warn(`[AI-Service] Fallo al encolar en microservicio (${aiRes.status}):`, errJson);
        }
    } catch (fetchErr: any) {
        console.error('[AI-Service] No se pudo conectar con el microservicio de IA:', fetchErr.message);
    }

    return new Response(
        JSON.stringify({
            status: 'queued',
            message: 'Indexación iniciada exitosamente.',
            archivo_id,
        }),
        { status: 202, headers: { 'Content-Type': 'application/json' } }
    );
};

export const POST: APIRoute = async ({ request }) => {
    try {
        const body = await request.json().catch(() => ({}));
        const { archivo_id, ref_evaluacion } = body || {};
        return await queueContextIndexing(archivo_id, ref_evaluacion);
    } catch (error: any) {
        return new Response(
            JSON.stringify({ error: error.message || 'Error interno del servidor.' }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
