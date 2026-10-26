import type { APIRoute } from 'astro';
import { getAdminClient } from '../../../utils/supabase';
import { getAuthenticatedUser } from '../../../utils/serverAuth';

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

    // 3. Procesar datos de registro del nuevo docente
    try {
        const body = await request.json();
        const { nombreCompleto, correo, password } = body;

        const cleanName = (nombreCompleto || '').trim();
        const cleanEmail = (correo || '').trim().toLowerCase();

        if (!cleanName || !cleanEmail || !password) {
            return new Response(
                JSON.stringify({ error: 'Todos los campos son obligatorios.' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        if (!cleanEmail.endsWith('@utalca.cl')) {
            return new Response(
                JSON.stringify({ error: 'Las cuentas de docentes deben pertenecer exclusivamente al dominio @utalca.cl.' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        if (password.length < 6) {
            return new Response(
                JSON.stringify({ error: 'La contraseña debe tener al menos 6 caracteres.' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        // 4. Verificar si ya existe un perfil activo con este correo en tabla_usuario
        const { data: existingProfile } = await adminClient
            .from('tabla_usuario')
            .select('id, nombre_completo, rol')
            .eq('correo', cleanEmail)
            .maybeSingle();

        if (existingProfile) {
            return new Response(
                JSON.stringify({ error: `Ya existe un usuario registrado con el correo ${cleanEmail}.` }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        // 5. Verificar si existe un usuario huérfano en auth.users (sin registro en tabla_usuario)
        const { data: authUsers } = await adminClient.auth.admin.listUsers();
        const orphanedAuth = authUsers?.users?.find(
            (u) => u.email?.toLowerCase() === cleanEmail
        );

        if (orphanedAuth) {
            console.warn(`[API Admin Docentes] Purgando usuario huérfano en auth.users (${orphanedAuth.id}) antes del nuevo registro.`);
            await adminClient.auth.admin.deleteUser(orphanedAuth.id);
        }

        // 6. Crear usuario en Supabase Auth mediante admin API (no altera la sesión del cliente en localStorage)
        const { data: newUserData, error: createErr } = await adminClient.auth.admin.createUser({
            email: cleanEmail,
            password: password,
            email_confirm: true,
            user_metadata: {
                nombre_completo: cleanName,
                rol: 'DOCENTE',
            },
        });

        if (createErr || !newUserData.user) {
            return new Response(
                JSON.stringify({ error: createErr?.message || 'Error al crear la cuenta en el servicio de autenticación.' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        // 7. Asegurar consistencia explícita en tabla_usuario
        await adminClient
            .from('tabla_usuario')
            .upsert({
                id: newUserData.user.id,
                nombre_completo: cleanName,
                correo: cleanEmail,
                rol: 'DOCENTE',
                updated_at: new Date().toISOString(),
            });

        return new Response(
            JSON.stringify({
                success: true,
                message: 'Docente registrado exitosamente',
                user: {
                    id: newUserData.user.id,
                    correo: cleanEmail,
                    nombre_completo: cleanName,
                    rol: 'DOCENTE',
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
        // 3. Extraer ID del docente a eliminar
        let targetId = url.searchParams.get('id');
        if (!targetId && request.headers.get('content-type')?.includes('application/json')) {
            const body = await request.json().catch(() => ({}));
            targetId = body.id;
        }

        if (!targetId) {
            return new Response(
                JSON.stringify({ error: 'El parámetro "id" del docente a eliminar es obligatorio.' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        // 4. Buscar usuario a eliminar en tabla_usuario
        const { data: targetProfile } = await adminClient
            .from('tabla_usuario')
            .select('id, nombre_completo, correo, rol')
            .eq('id', targetId)
            .maybeSingle();

        if (targetProfile) {
            // Prevenir que un admin borre cuentas con roles distintos a DOCENTE
            if (targetProfile.rol !== 'DOCENTE') {
                return new Response(
                    JSON.stringify({ error: 'Esta ruta solo permite eliminar cuentas con rol DOCENTE.' }),
                    { status: 400, headers: { 'Content-Type': 'application/json' } }
                );
            }

            // Validar si tiene cursos asociados
            const { count: cursosCount } = await adminClient
                .from('tabla_curso')
                .select('id', { count: 'exact', head: true })
                .eq('ref_docente', targetId);

            if (cursosCount && cursosCount > 0) {
                return new Response(
                    JSON.stringify({
                        error: `No se puede eliminar al docente "${targetProfile.nombre_completo}" porque tiene ${cursosCount} curso(s) asignado(s). Debe reasignar o eliminar los cursos antes de eliminar la cuenta.`
                    }),
                    { status: 400, headers: { 'Content-Type': 'application/json' } }
                );
            }
        }

        // 5. Eliminar de auth.users (la base de autenticación de Supabase)
        const { error: authDeleteErr } = await adminClient.auth.admin.deleteUser(targetId);
        if (authDeleteErr) {
            console.warn('[API Admin Docentes DELETE] Advertencia al eliminar de auth.users:', authDeleteErr.message);
        }

        // 6. Eliminar explícitamente de tabla_usuario para asegurar consistencia
        await adminClient
            .from('tabla_usuario')
            .delete()
            .eq('id', targetId);

        return new Response(
            JSON.stringify({
                success: true,
                message: 'Docente y credenciales de autenticación eliminados exitosamente.'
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
