import type { APIRoute } from 'astro';
import { getAiServiceUrl } from '../../../utils/ai-service';

export const POST: APIRoute = async ({ request }) => {
    const aiUrl = getAiServiceUrl();

    try {
        const body = await request.json();

        if (!body.ref_evaluacion || !body.prueba_json) {
            return new Response(
                JSON.stringify({ error: 'Faltan parámetros requeridos: ref_evaluacion o prueba_json' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const response = await fetch(`${aiUrl}/api/v1/generate/instrument`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
        });

        const data = await response.json();

        return new Response(JSON.stringify(data), {
            status: response.status,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (err: any) {
        console.error('[Generate-Instrument] Error en proxy a ai-service:', err);
        return new Response(
            JSON.stringify({ error: err.message || 'Error al comunicar con motor de generación de instrumentos' }),
            { status: 502, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
