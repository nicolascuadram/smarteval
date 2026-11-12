import type { APIRoute } from 'astro';
import { getAiServiceUrl } from '../../../utils/ai-service';


export const GET: APIRoute = async ({ url }) => {
    const aiUrl = getAiServiceUrl();
    const action = url.searchParams.get('action');

    try {
        if (action === 'catalog') {
            const forceRefresh = url.searchParams.get('force_refresh') === 'true';
            const catalogUrl = `${aiUrl}/api/v1/admin/openrouter-catalog${forceRefresh ? '?force_refresh=true' : ''}`;
            const res = await fetch(catalogUrl);
            const data = await res.json();
            return new Response(JSON.stringify(data), {
                status: res.status,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        // Por defecto: obtener configuración general
        const res = await fetch(`${aiUrl}/api/v1/admin/config`);
        const data = await res.json();
        return new Response(JSON.stringify(data), {
            status: res.status,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (err: any) {
        console.error('[Config-IA] Error en GET proxy a ai-service:', err);
        return new Response(
            JSON.stringify({ error: err.message || 'Error al comunicar con microservicio de IA' }),
            { status: 502, headers: { 'Content-Type': 'application/json' } }
        );
    }
};

export const PUT: APIRoute = async ({ request }) => {
    const aiUrl = getAiServiceUrl();
    try {
        const body = await request.json();
        const res = await fetch(`${aiUrl}/api/v1/admin/config`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
        const data = await res.json();
        return new Response(JSON.stringify(data), {
            status: res.status,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (err: any) {
        console.error('[Config-IA] Error en PUT proxy a ai-service:', err);
        return new Response(
            JSON.stringify({ error: err.message || 'Error al actualizar configuración de IA' }),
            { status: 502, headers: { 'Content-Type': 'application/json' } }
        );
    }
};

export const POST: APIRoute = async ({ request, url }) => {
    const aiUrl = getAiServiceUrl();
    const action = url.searchParams.get('action');

    try {
        const body = await request.json().catch(() => ({}));

        let endpoint = '';
        if (action === 'validate-key') {
            endpoint = `${aiUrl}/api/v1/admin/validate-key`;
        } else if (action === 'probe-embedding') {
            endpoint = `${aiUrl}/api/v1/admin/probe-embedding`;
        } else if (action === 'migrate-dimension') {
            endpoint = `${aiUrl}/api/v1/admin/migrate-dimension`;
        } else {
            return new Response(
                JSON.stringify({ error: `Acción '${action}' no reconocida.` }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });

        const data = await res.json();
        return new Response(JSON.stringify(data), {
            status: res.status,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (err: any) {
        console.error(`[Config-IA] Error en POST action=${action}:`, err);
        return new Response(
            JSON.stringify({ error: err.message || 'Error al procesar acción administrativa' }),
            { status: 502, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
