import type { APIRoute } from 'astro';
import { getAiServiceUrl } from '../../../utils/ai-service';

export const POST: APIRoute = async ({ request }) => {
    const aiUrl = getAiServiceUrl();

    try {
        const body = await request.json();

        if (!body.ref_evaluacion || (!body.prueba_json && !body.ref_archivo_base)) {
            return new Response(
                JSON.stringify({ error: 'Faltan parámetros requeridos: ref_evaluacion y al menos prueba_json o ref_archivo_base' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const response = await fetch(`${aiUrl}/api/v1/generate/instrument`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(30_000), // 30 segundos para encolar trabajo en FastAPI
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
        console.error('[Generate-Instrument] Error en proxy a ai-service:', err);
        const error = err as { name?: string; message?: string; cause?: { code?: string } };
        const isTimeout = error?.name === 'TimeoutError' || error?.message?.includes('timeout') || error?.name === 'AbortError';
        const isConnRefused = error?.cause?.code === 'ECONNREFUSED' || error?.message?.includes('ECONNREFUSED') || error?.message?.includes('fetch failed');

        let errorMessage = error?.message || 'Error al comunicar con motor de generación de instrumentos';
        let statusCode = 502;

        if (isConnRefused) {
            errorMessage = 'No se pudo conectar con el microservicio de IA (ai-service). Verifica que el contenedor de Docker esté en ejecución.';
            statusCode = 503;
        } else if (isTimeout) {
            errorMessage = 'El servicio de IA tardó más de 30 segundos en responder para iniciar el trabajo. Por favor intenta nuevamente.';
            statusCode = 504;
        }

        return new Response(
            JSON.stringify({ error: errorMessage }),
            { status: statusCode, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
