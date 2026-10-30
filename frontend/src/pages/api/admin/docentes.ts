import type { APIRoute } from 'astro';
import { getAdminClient } from '../../../utils/supabase';
import { getAuthenticatedUser } from '../../../utils/serverAuth';

export interface DocenteItemDTO {
    id: string;
    correo: string;
    nombre_completo: string;
    registrado: boolean;
    cursos_count: number;
    created_at: string;
}

/**
 * GET: Obtener la nómina unificada de docentes autorizados y registrados.
 */
export const GET: APIRoute = async ({ request, url }) => {
    // 1. Validar autenticación del usuario solicitante
    const callerUser = await getAuthenticatedUser(request, url);
    if (!callerUser) {
        return new Response(
            JSON.stringify({ error: 'No autorizado. Debe iniciar sesión como Administrador.' }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
    }

    const adminClient = getAdminClient();

    // 2. Validar que el rol sea ADMIN
    const { data: callerProfile, error: profileErr } = await adminClient
        .from('tabla_usuario')
        .select('rol')
        .eq('id', callerUser.id)
        .single();

    if (profileErr || callerProfile?.rol !== 'ADMIN') {
        return new Response(
            JSON.stringify({ error: 'Acceso denegado. Se requiere rol de Administrador.' }),
            { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
    }

    try {
        // 3. Obtener docentes de la lista blanca autorizada
        const { data: autorizados, error: errAut } = await adminClient
            .from('tabla_docente_autorizado')
            .select('id, correo, nombre, created_at, updated_at')
            .order('created_at', { ascending: false });

        if (errAut) {
            console.error('[API Admin Docentes GET] Error al consultar lista blanca:', errAut);
            return new Response(
                JSON.stringify({ error: 'Error al consultar la lista de docentes autorizados.' }),
                { status: 500, headers: { 'Content-Type': 'application/json' } }
            );
        }

        // 4. Obtener docentes registrados en tabla_usuario con conteo de cursos
        const { data: usuariosDocentes, error: errUsu } = await adminClient
            .from('tabla_usuario')
            .select(`
                id,
                correo,
                nombre_completo,
                created_at,
                cursos:tabla_curso!fk_curso_docente(count)
            `)
            .eq('rol', 'DOCENTE');

        if (errUsu) {
            console.error('[API Admin Docentes GET] Error al consultar tabla_usuario:', errUsu);
            return new Response(
                JSON.stringify({ error: 'Error al consultar usuarios docentes registrados.' }),
                { status: 500, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const registeredMap = new Map<string, any>();
        (usuariosDocentes || []).forEach((u: any) => {
            registeredMap.set(u.correo.toLowerCase(), u);
        });

        const result: DocenteItemDTO[] = [];
        const processedEmails = new Set<string>();

        // 5. Procesar docentes de la lista blanca
        for (const aut of autorizados || []) {
            const emailLower = aut.correo.toLowerCase();
            processedEmails.add(emailLower);
            const reg = registeredMap.get(emailLower);

            if (reg) {
                result.push({
                    id: reg.id,
                    correo: aut.correo,
                    nombre_completo: reg.nombre_completo || aut.nombre || aut.correo.split('@')[0],
                    registrado: true,
                    cursos_count: reg.cursos?.[0]?.count ?? 0,
                    created_at: reg.created_at || aut.created_at,
                });
            } else {
                result.push({
                    id: aut.id,
                    correo: aut.correo,
                    nombre_completo: aut.nombre || aut.correo.split('@')[0],
                    registrado: false,
                    cursos_count: 0,
                    created_at: aut.created_at,
                });
            }
        }

        // 6. Incluir docentes registrados previos a la lista blanca
        for (const [emailLower, reg] of registeredMap.entries()) {
            if (!processedEmails.has(emailLower)) {
                result.push({
                    id: reg.id,
                    correo: reg.correo,
                    nombre_completo: reg.nombre_completo || reg.correo.split('@')[0],
                    registrado: true,
                    cursos_count: reg.cursos?.[0]?.count ?? 0,
                    created_at: reg.created_at,
                });
            }
        }

        // Ordenar por fecha de creación descendente
        result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

        return new Response(
            JSON.stringify(result),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
    } catch (err: any) {
        console.error('[API Admin Docentes GET] Error inesperado:', err);
        return new Response(
            JSON.stringify({ error: err.message || 'Error interno del servidor.' }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};

/**
 * POST: Pre-autorizar un correo institucional docente en la lista blanca (sin requerir contraseña).
 */
export const POST: APIRoute = async ({ request, url }) => {
    // 1. Validar autenticación del usuario solicitante
    const callerUser = await getAuthenticatedUser(request, url);
    if (!callerUser) {
        return new Response(
            JSON.stringify({ error: 'No autorizado. Debe iniciar sesión como Administrador.' }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
    }

    const adminClient = getAdminClient();

    // 2. Validar que el rol del usuario solicitante sea efectivamente ADMIN
    const { data: callerProfile, error: profileErr } = await adminClient
        .from('tabla_usuario')
        .select('rol')
        .eq('id', callerUser.id)
        .single();

    if (profileErr || callerProfile?.rol !== 'ADMIN') {
        return new Response(
            JSON.stringify({ error: 'Acceso denegado. Se requiere rol de Administrador.' }),
            { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
    }

    // 3. Procesar datos para autorizar el correo docente
    try {
        const body = await request.json();
        const { nombreCompleto, correo } = body;

        const cleanName = (nombreCompleto || '').trim();
        const cleanEmail = (correo || '').trim().toLowerCase();

        if (!cleanEmail) {
            return new Response(
                JSON.stringify({ error: 'El correo electrónico institucional es obligatorio.' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        if (!cleanEmail.endsWith('@utalca.cl')) {
            return new Response(
                JSON.stringify({ error: 'Las cuentas de docentes deben pertenecer exclusivamente al dominio @utalca.cl.' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        // 4. Verificar si ya se encuentra en la lista blanca
        const { data: existingAut } = await adminClient
            .from('tabla_docente_autorizado')
            .select('id, correo')
            .ilike('correo', cleanEmail)
            .maybeSingle();

        if (existingAut) {
            return new Response(
                JSON.stringify({ error: `El correo institucional ${cleanEmail} ya se encuentra autorizado.` }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        // 5. Verificar si ya existe en tabla_usuario
        const { data: existingProfile } = await adminClient
            .from('tabla_usuario')
            .select('id, nombre_completo, rol')
            .ilike('correo', cleanEmail)
            .maybeSingle();

        if (existingProfile) {
            return new Response(
                JSON.stringify({ error: `El usuario ya se encuentra registrado con rol ${existingProfile.rol}.` }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        // 6. Insertar en tabla_docente_autorizado
        const { data: inserted, error: insertErr } = await adminClient
            .from('tabla_docente_autorizado')
            .insert({
                correo: cleanEmail,
                nombre: cleanName || null,
                ref_autorizado_por: callerUser.id,
            })
            .select()
            .single();

        if (insertErr) {
            console.error('[API Admin Docentes POST] Error al insertar en tabla_docente_autorizado:', insertErr);
            return new Response(
                JSON.stringify({ error: insertErr.message || 'Error al autorizar el correo docente.' }),
                { status: 500, headers: { 'Content-Type': 'application/json' } }
            );
        }

        return new Response(
            JSON.stringify({
                success: true,
                message: 'Docente autorizado exitosamente. Ya puede autorregistrarse con su correo institucional.',
                user: {
                    id: inserted.id,
                    correo: cleanEmail,
                    nombre_completo: cleanName || cleanEmail.split('@')[0],
                    rol: 'DOCENTE',
                    registrado: false,
                },
            }),
            { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
    } catch (err: any) {
        console.error('[API Admin Docentes POST] Error inesperado:', err);
        return new Response(
            JSON.stringify({ error: err.message || 'Error interno del servidor al registrar docente.' }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};

/**
 * DELETE: Revocar autorización o dar de baja a un docente (siempre que no tenga cursos asignados).
 */
export const DELETE: APIRoute = async ({ request, url }) => {
    // 1. Validar autenticación del usuario solicitante
    const callerUser = await getAuthenticatedUser(request, url);
    if (!callerUser) {
        return new Response(
            JSON.stringify({ error: 'No autorizado. Debe iniciar sesión como Administrador.' }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
    }

    const adminClient = getAdminClient();

    // 2. Validar que el rol del solicitante sea ADMIN
    const { data: callerProfile, error: profileErr } = await adminClient
        .from('tabla_usuario')
        .select('rol')
        .eq('id', callerUser.id)
        .single();

    if (profileErr || callerProfile?.rol !== 'ADMIN') {
        return new Response(
            JSON.stringify({ error: 'Acceso denegado. Se requiere rol de Administrador.' }),
            { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
    }

    try {
        // 3. Extraer ID del docente o autorización a revocar
        let targetId = url.searchParams.get('id');
        if (!targetId && request.headers.get('content-type')?.includes('application/json')) {
            const body = await request.json().catch(() => ({}));
            targetId = body.id;
        }

        if (!targetId) {
            return new Response(
                JSON.stringify({ error: 'El parámetro "id" del docente a revocar/eliminar es obligatorio.' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        let targetProfile: any = null;
        let targetAuthDoc: any = null;

        // 4. Buscar si targetId corresponde a tabla_usuario
        const { data: userProfile } = await adminClient
            .from('tabla_usuario')
            .select('id, nombre_completo, correo, rol')
            .eq('id', targetId)
            .maybeSingle();

        if (userProfile) {
            targetProfile = userProfile;
            const { data: aut } = await adminClient
                .from('tabla_docente_autorizado')
                .select('id, correo')
                .ilike('correo', userProfile.correo)
                .maybeSingle();
            targetAuthDoc = aut;
        } else {
            // Buscar si targetId corresponde a tabla_docente_autorizado
            const { data: aut } = await adminClient
                .from('tabla_docente_autorizado')
                .select('id, correo, nombre')
                .eq('id', targetId)
                .maybeSingle();

            if (aut) {
                targetAuthDoc = aut;
                const { data: userByEmail } = await adminClient
                    .from('tabla_usuario')
                    .select('id, nombre_completo, correo, rol')
                    .ilike('correo', aut.correo)
                    .maybeSingle();
                targetProfile = userByEmail;
            }
        }

        if (!targetProfile && !targetAuthDoc) {
            return new Response(
                JSON.stringify({ error: 'No se encontró el registro del docente o autorización a revocar.' }),
                { status: 404, headers: { 'Content-Type': 'application/json' } }
            );
        }

        // 5. Si existe cuenta registrada en tabla_usuario, verificar cursos y restricciones
        if (targetProfile) {
            if (targetProfile.rol !== 'DOCENTE') {
                return new Response(
                    JSON.stringify({ error: 'Esta ruta solo permite eliminar cuentas con rol DOCENTE.' }),
                    { status: 400, headers: { 'Content-Type': 'application/json' } }
                );
            }

            const { count: cursosCount } = await adminClient
                .from('tabla_curso')
                .select('id', { count: 'exact', head: true })
                .eq('ref_docente', targetProfile.id);

            if (cursosCount && cursosCount > 0) {
                return new Response(
                    JSON.stringify({
                        error: `No se puede eliminar al docente "${targetProfile.nombre_completo}" porque tiene ${cursosCount} curso(s) asignado(s). Debe reasignar o eliminar los cursos antes de eliminar la cuenta.`
                    }),
                    { status: 400, headers: { 'Content-Type': 'application/json' } }
                );
            }

            // Eliminar de auth.users
            const { error: authDeleteErr } = await adminClient.auth.admin.deleteUser(targetProfile.id);
            if (authDeleteErr) {
                console.warn('[API Admin Docentes DELETE] Advertencia al eliminar de auth.users:', authDeleteErr.message);
            }

            // Eliminar de tabla_usuario
            await adminClient
                .from('tabla_usuario')
                .delete()
                .eq('id', targetProfile.id);
        }

        // 6. Eliminar de tabla_docente_autorizado
        if (targetAuthDoc) {
            await adminClient
                .from('tabla_docente_autorizado')
                .delete()
                .eq('id', targetAuthDoc.id);
        } else if (targetProfile) {
            await adminClient
                .from('tabla_docente_autorizado')
                .delete()
                .ilike('correo', targetProfile.correo);
        }

        return new Response(
            JSON.stringify({
                success: true,
                message: 'Docente y autorización eliminados exitosamente.'
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
    } catch (err: any) {
        console.error('[API Admin Docentes DELETE] Error inesperado:', err);
        return new Response(
            JSON.stringify({ error: err.message || 'Error interno al eliminar el docente.' }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
