import type { APIRoute } from 'astro';
import { getAiServiceUrl } from '../../../utils/ai-service';

export const POST: APIRoute = async ({ request, url }) => {
    const aiUrl = getAiServiceUrl();

    let jobId = url.searchParams.get('job_id');

    try {
        if (!jobId) {
            const body = await request.json().catch(() => ({}));
            jobId = body.job_id || body.jobId;
        }
    } catch {
        // Ignorar si el body no era JSON válido
    }

    if (!jobId) {
        return new Response(
            JSON.stringify({ error: 'Falta el parámetro job_id requerido para cancelar la generación.' }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
    }

    try {
        const response = await fetch(`${aiUrl}/api/v1/generate/cancel/${encodeURIComponent(jobId)}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            signal: AbortSignal.timeout(15_000), // 15 segundos para abortar
        });

        const rawText = await response.text();
        let data;
        try {
            data = JSON.parse(rawText);
        } catch {
            data = { error: rawText || `Error HTTP ${response.status} recibido desde ai-service` };
        }

        return new Response(JSON.stringify(data), {
            status: response.status,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (err: unknown) {
        console.error('[Generate-Cancel] Error en proxy a ai-service:', err);
        const error = err as { name?: string; message?: string; cause?: { code?: string } };
        const isTimeout = error?.name === 'TimeoutError' || error?.message?.includes('timeout') || error?.name === 'AbortError';
        const isConnRefused = error?.cause?.code === 'ECONNREFUSED' || error?.message?.includes('ECONNREFUSED') || error?.message?.includes('fetch failed');

        let errorMessage = error?.message || 'Error al comunicar con motor de generación para cancelar el trabajo';
        let statusCode = 502;

        if (isConnRefused) {
            errorMessage = 'No se pudo conectar con el microservicio de IA (ai-service). El trabajo podría no haberse cancelado en el backend.';
            statusCode = 503;
        } else if (isTimeout) {
            errorMessage = 'El servicio de IA tardó demasiado en confirmar la cancelación.';
            statusCode = 504;
        }

        return new Response(
            JSON.stringify({ error: errorMessage, job_id: jobId }),
            { status: statusCode, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
