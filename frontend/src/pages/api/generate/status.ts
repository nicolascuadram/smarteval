import type { APIRoute } from 'astro';
import { getAiServiceUrl } from '../../../utils/ai-service';

export const GET: APIRoute = async ({ url }) => {
    const aiUrl = getAiServiceUrl();
    const jobId = url.searchParams.get('job_id');

    if (!jobId) {
        return new Response(
            JSON.stringify({ error: 'Falta el parámetro job_id' }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
    }

    try {
        const response = await fetch(`${aiUrl}/api/v1/generate/status/${encodeURIComponent(jobId)}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            },
            signal: AbortSignal.timeout(10_000), // Timeout corto de 10s para polling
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
    } catch (err: any) {
        return new Response(
            JSON.stringify({
                job_id: jobId,
                status: 'UNKNOWN',
                error: err.message || 'No se pudo consultar el estado del trabajo',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
