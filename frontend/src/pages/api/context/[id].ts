import type { APIRoute } from 'astro';
import { supabase } from '../../../utils/supabase';
import { getAiServiceUrl } from '../../../utils/ai-service';
import { queueContextIndexing } from './index';

export const POST: APIRoute = async ({ params, request }) => {
    try {
        const body = await request.json().catch(() => ({}));
        const fileId = params.id === 'index' ? body.archivo_id : (params.id || body.archivo_id);
        const ref_evaluacion = body.ref_evaluacion;

        return await queueContextIndexing(fileId, ref_evaluacion);
    } catch (error: any) {
        return new Response(
            JSON.stringify({ error: error.message || 'Error interno del servidor.' }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};


export const DELETE: APIRoute = async ({ params }) => {
    const fileId = params.id;

    if (!fileId) {
        return new Response(
            JSON.stringify({ error: 'Identificador de archivo no especificado.' }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
    }

    try {
        // 1. Desmarcar en tabla_archivo
        const { error: dbError } = await supabase
            .from('tabla_archivo')
            .update({
                es_contexto_ia: false,
                estado_indexacion: 'NOT_INDEXED',
                updated_at: new Date().toISOString(),
            })
            .eq('id', fileId);

        if (dbError) {
            return new Response(
                JSON.stringify({ error: `Error en base de datos: ${dbError.message}` }),
                { status: 500, headers: { 'Content-Type': 'application/json' } }
            );
        }

        // 2. Invocar al microservicio para purgar vectores en tabla_vector
        const aiUrl = getAiServiceUrl();
        try {
            const aiRes = await fetch(`${aiUrl}/api/v1/context/index/${fileId}`, {
                method: 'DELETE',
            });

            if (!aiRes.ok) {
                const errJson = await aiRes.json().catch(() => ({}));
                console.warn(`[AI-Service] Fallo al desindexar en microservicio (${aiRes.status}):`, errJson);
            }
        } catch (fetchErr: any) {
            console.error('[AI-Service] No se pudo conectar con el microservicio de IA:', fetchErr.message);
        }

        return new Response(
            JSON.stringify({
                status: 'unindexed',
                message: 'Vectores eliminados y estado restablecido a NOT_INDEXED.',
                archivo_id: fileId,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
    } catch (error: any) {
        return new Response(
            JSON.stringify({ error: error.message || 'Error interno del servidor.' }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};

export const GET: APIRoute = async ({ params }) => {
    const fileId = params.id;

    if (!fileId) {
        return new Response(
            JSON.stringify({ error: 'Identificador de archivo no especificado.' }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
    }

    try {
        const aiUrl = getAiServiceUrl();
        const aiRes = await fetch(`${aiUrl}/api/v1/context/status/${fileId}`);

        if (!aiRes.ok) {
            // Fallback a consultar directamente tabla_archivo si ai-service no responde
            const { data, error } = await supabase
                .from('tabla_archivo')
                .select('id, nombre, estado_indexacion, es_contexto_ia')
                .eq('id', fileId)
                .single();

            if (error || !data) {
                return new Response(
                    JSON.stringify({ error: 'Archivo no encontrado.' }),
                    { status: 404, headers: { 'Content-Type': 'application/json' } }
                );
            }

            return new Response(
                JSON.stringify({
                    archivo_id: fileId,
                    nombre: data.nombre,
                    estado_indexacion: data.estado_indexacion,
                    es_contexto_ia: data.es_contexto_ia,
                    chunks_count: 0,
                }),
                { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const data = await aiRes.json();
        return new Response(JSON.stringify(data), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (error: any) {
        return new Response(
            JSON.stringify({ error: error.message || 'Error interno del servidor.' }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
