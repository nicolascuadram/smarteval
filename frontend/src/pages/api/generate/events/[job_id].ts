import type { APIRoute } from 'astro';
import { getAiServiceUrl } from '../../../../utils/ai-service';

export const GET: APIRoute = async ({ params, request }) => {
    const { job_id } = params;

    if (!job_id || typeof job_id !== 'string') {
        return new Response(
            JSON.stringify({ error: 'Parámetro job_id es requerido' }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
    }

    const aiUrl = getAiServiceUrl();

    try {
        const response = await fetch(`${aiUrl}/api/v1/generate/events/${encodeURIComponent(job_id)}`, {
            method: 'GET',
            headers: {
                'Accept': 'text/event-stream',
            },
            signal: request.signal,
        });

        if (!response.ok) {
            const rawText = await response.text();
            let data: unknown;
            try {
                data = JSON.parse(rawText);
            } catch {
                data = { error: rawText || `Error HTTP ${response.status} recibido desde ai-service` };
            }

            return new Response(JSON.stringify(data), {
                status: response.status,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        if (!response.body) {
            return new Response(
                JSON.stringify({ error: 'No se recibió cuerpo de respuesta para el flujo de eventos' }),
                { status: 502, headers: { 'Content-Type': 'application/json' } }
            );
        }

        return new Response(response.body, {
            status: 200,
            headers: {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache, no-transform',
                'Connection': 'keep-alive',
                'X-Accel-Buffering': 'no',
            },
        });
    } catch (err: unknown) {
        if (request.signal.aborted) {
            return new Response(null, { status: 499 });
        }

        console.error('[Generate-Events] Error en proxy SSE a ai-service:', err);
        const error = err as { name?: string; message?: string; cause?: { code?: string } };
        const isConnRefused =
            error?.cause?.code === 'ECONNREFUSED' ||
            error?.message?.includes('ECONNREFUSED') ||
            error?.message?.includes('fetch failed');

        const errorMessage = isConnRefused
            ? 'No se pudo conectar con el microservicio de IA (ai-service). Verifica que el contenedor de Docker esté en ejecución.'
            : error?.message || 'Error al comunicar con flujo de eventos de generación';
        const statusCode = isConnRefused ? 503 : 502;

        return new Response(
            JSON.stringify({ error: errorMessage }),
            { status: statusCode, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
