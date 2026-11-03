import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { RolUsuario } from '@core/types/database.types';

/**
 * Extrae el token JWT de acceso desde la cabecera Authorization (Bearer),
 * parámetro de URL ?token=, o cookies de sesión (sb-access-token o sb-*-auth-token).
 */
export function extractToken(request: Request, url?: URL): string | null {
    const authHeader = request.headers.get('Authorization') || request.headers.get('authorization');
    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
        const token = authHeader.substring(7).trim();
        if (token) return token;
    }

    if (url) {
        const queryToken = url.searchParams.get('token');
        if (queryToken && queryToken.trim()) {
            return queryToken.trim();
        }
    }

    const cookieHeader = request.headers.get('cookie');
    if (cookieHeader) {
        const cookies = Object.fromEntries(
            cookieHeader
                .split(';')
                .map((c) => c.trim().split('='))
                .filter((pair) => pair.length >= 2)
                .map(([key, ...val]) => [key, decodeURIComponent(val.join('='))])
        );

        if (cookies['sb-access-token']) {
            return cookies['sb-access-token'];
        }

        for (const [key, val] of Object.entries(cookies)) {
            if (key.startsWith('sb-') && key.endsWith('-auth-token')) {
                try {
                    const parsed = JSON.parse(val);
                    if (parsed?.access_token) return parsed.access_token;
                    if (Array.isArray(parsed) && parsed[0]) return parsed[0];
                } catch {
                    if (val) return val;
                }
            }
        }
    }

    return null;
}

/**
 * Resuelve y valida el usuario autenticado para solicitudes SSR.
 */
export async function getAuthenticatedUser(request: Request, url?: URL): Promise<User | null> {
    const token = extractToken(request, url);
    if (!token) return null;

    try {
        const { data, error } = await supabase.auth.getUser(token);
        if (error || !data.user) return null;
        return data.user;
    } catch {
        return null;
    }
}

/**
 * Resuelve y valida el usuario autenticado junto con su rol institucional para solicitudes SSR.
 */
export async function getAuthenticatedUserProfile(
    request: Request,
    url?: URL
): Promise<{ user: User; rol: RolUsuario } | null> {
    const user = await getAuthenticatedUser(request, url);
    if (!user) return null;

    let rol: RolUsuario | null = null;

    try {
        const { data, error } = await supabase
            .from('tabla_usuario')
            .select('rol')
            .eq('id', user.id)
            .maybeSingle();

        if (!error && data?.rol) {
            rol = data.rol as RolUsuario;
        }
    } catch {
        // Fallback en caso de error transitorio
    }

    if (!rol) {
        const metaRol = user.user_metadata?.rol as RolUsuario | undefined;
        const email = user.email?.toLowerCase().trim() || '';
        rol = metaRol || (email.endsWith('@alumnos.utalca.cl') ? 'ESTUDIANTE' : 'DOCENTE');
    }

    return { user, rol };
}
