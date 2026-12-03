import type { APIRoute } from 'astro';
import { getAiServiceUrl } from '../../../utils/ai-service';
import { getAuthenticatedUserProfile } from '../../../utils/serverAuth';

async function requireAdmin(request: Request, url: URL): Promise<Response | null> {
    const profile = await getAuthenticatedUserProfile(request, url);
    if (!profile) {
        return new Response(
            JSON.stringify({ error: 'No autorizado. Se requiere iniciar sesión.' }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
    }
    if (profile.rol !== 'ADMIN') {
        return new Response(
            JSON.stringify({ error: 'Acceso denegado. Se requiere rol de Administrador.' }),
            { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
    }
    return null;
}

function getInternalAdminHeaders(includeJsonContentType = false): Record<string, string> {
    const internalKey =
        process.env.INTERNAL_ADMIN_KEY ||
        process.env.SERVICE_ROLE_KEY ||
        (import.meta as any).env?.INTERNAL_ADMIN_KEY ||
        (import.meta as any).env?.SERVICE_ROLE_KEY ||
        '';

    const headers: Record<string, string> = {
        'X-Internal-Admin-Key': internalKey,
    };
    if (includeJsonContentType) {
        headers['Content-Type'] = 'application/json';
    }
    return headers;
}

export const GET: APIRoute = async ({ request, url }) => {
    const authError = await requireAdmin(request, url);
    if (authError) return authError;

    const aiUrl = getAiServiceUrl();
    const action = url.searchParams.get('action');

    try {
        if (action === 'catalog') {
            const forceRefresh = url.searchParams.get('force_refresh') === 'true';
            const catalogUrl = `${aiUrl}/api/v1/admin/openrouter-catalog${forceRefresh ? '?force_refresh=true' : ''}`;
            const res = await fetch(catalogUrl, {
                headers: getInternalAdminHeaders(false),
            });
            const data = await res.json();
            return new Response(JSON.stringify(data), {
                status: res.status,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        // Por defecto: obtener configuración general
        const res = await fetch(`${aiUrl}/api/v1/admin/config`, {
            headers: getInternalAdminHeaders(false),
        });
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

export const PUT: APIRoute = async ({ request, url }) => {
    const authError = await requireAdmin(request, url);
    if (authError) return authError;

    const aiUrl = getAiServiceUrl();
    try {
        const body = await request.json();
        const res = await fetch(`${aiUrl}/api/v1/admin/config`, {
            method: 'PUT',
            headers: getInternalAdminHeaders(true),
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
    const authError = await requireAdmin(request, url);
    if (authError) return authError;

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
            headers: getInternalAdminHeaders(true),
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
