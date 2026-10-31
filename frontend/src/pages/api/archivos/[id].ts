import type { APIRoute } from 'astro';
import { supabase, getAdminClient } from '../../../utils/supabase';

const BUCKET_NAME = 'material-evaluaciones';

interface StatusHtmlOptions {
    pageTitle: string;
    badgeText?: string;
    badgeVariant?: 'error' | 'neutral' | 'warning';
    heading: string;
    description: string;
    dateText?: string;
    actionText: string;
    actionHref: string;
}

function renderStatusHtml({
    pageTitle,
    badgeText,
    badgeVariant = 'neutral',
    heading,
    description,
    dateText,
    actionText,
    actionHref,
}: StatusHtmlOptions): string {
    const cardBorder = badgeVariant === 'error' ? '#FECACA' : '#E5E7EB';
    const badgeStyles =
        badgeVariant === 'error'
            ? 'background: #FEF2F2; color: #BA1A1A; border: 1px solid #FECACA;'
            : badgeVariant === 'warning'
              ? 'background: #FFFBEB; color: #BC4800; border: 1px solid #FDE68A;'
              : 'background: #F0F3FF; color: #434655; border: 1px solid #E5E7EB;';

    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${pageTitle} — SmartEval</title>
    <style>
        body { font-family: 'Public Sans', 'Inter', system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 1rem; background: #F9F9FF; color: #434655; box-sizing: border-box; }
        .card { background: #FFFFFF; padding: 2.5rem; border-radius: 1.5rem; border: 1px solid ${cardBorder}; text-align: center; max-width: 30rem; width: 100%; box-sizing: border-box; }
        .badge { display: inline-block; ${badgeStyles} font-size: 0.75rem; font-weight: 700; padding: 0.25rem 0.75rem; border-radius: 9999px; margin-bottom: 1rem; }
        h1 { font-size: 1.5rem; margin-top: 0; margin-bottom: 0.5rem; color: #111C2D; }
        p { font-size: 0.875rem; color: #434655; margin-bottom: 1.5rem; line-height: 1.5; }
        .date-box { display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; background: #F0F3FF; color: #111C2D; border: 1px solid #E5E7EB; padding: 0.75rem 1rem; border-radius: 0.75rem; font-size: 0.875rem; font-weight: 600; margin-bottom: 1.5rem; }
        a { display: inline-block; background: #004AC6; color: #FFFFFF; text-decoration: none; padding: 0.625rem 1.25rem; border-radius: 0.75rem; font-weight: 600; font-size: 0.875rem; }
    </style>
</head>
<body>
    <div class="card">
        ${badgeText ? `<span class="badge">${badgeText}</span>` : ''}
        <h1>${heading}</h1>
        <p>${description}</p>
        ${
            dateText
                ? `<div class="date-box"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v3M16 2v3"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/></svg><span>${dateText}</span></div><br>`
                : ''
        }
        <a href="${actionHref}">${actionText}</a>
    </div>
</body>
</html>`;
}

/**
 * Extrae el token de autenticación desde la cabecera Authorization (Bearer),
 * el parámetro de consulta ?token=, o la cookie de sesión (sb-access-token).
 */
function extractToken(request: Request, url: URL): string | null {
    // 1. Cabecera Authorization: Bearer <token>
    const authHeader = request.headers.get('Authorization') || request.headers.get('authorization');
    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
        const token = authHeader.substring(7).trim();
        if (token) return token;
    }

    // 2. Parámetro en URL: ?token=<token>
    const queryToken = url.searchParams.get('token');
    if (queryToken && queryToken.trim()) {
        return queryToken.trim();
    }

    // 3. Cookie de sesión del navegador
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

        // Fallback a cookies nativas de Supabase con prefijo sb- y sufijo -auth-token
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

export const GET: APIRoute = async ({ params, request }) => {
    const fileId = params.id;

    if (!fileId) {
        return new Response('Identificador de archivo no especificado.', { status: 400 });
    }

    const adminClient = getAdminClient();

    // 1. Consultar metadatos del archivo en la base de datos
    const { data: archivo, error: dbError } = await adminClient
        .from('tabla_archivo')
        .select(`
            *,
            gestor:tabla_usuario!fk_archivo_gestor(*),
            evaluacion:tabla_evaluacion!fk_archivo_evaluacion(*)
        `)
        .eq('id', fileId)
        .single();

    if (dbError || !archivo) {
        return new Response(
            renderStatusHtml({
                pageTitle: 'Archivo no encontrado',
                heading: 'Archivo no encontrado',
                description: 'El documento solicitado no existe o ha sido eliminado.',
                actionText: 'Volver al inicio',
                actionHref: '/',
            }),
            {
                status: 404,
                headers: { 'Content-Type': 'text/html; charset=utf-8' },
            }
        );
    }

    const url = new URL(request.url);
    const isDownload = url.searchParams.get('download') === '1' || url.searchParams.get('download') === 'true';

    // 2. Control de acceso: Verificar si el curso es restringido
    const courseId = archivo.evaluacion?.ref_curso;
    if (courseId) {
        const { count } = await adminClient
            .from('tabla_control_acceso')
            .select('id', { count: 'exact', head: true })
            .eq('ref_curso', courseId);

        const isRestricted = (count ?? 0) > 0;
        if (isRestricted) {
            const token = extractToken(request, url);
            let isAuthorized = false;

            if (token) {
                const { data: userData } = await supabase.auth.getUser(token);
                if (userData?.user) {
                    const userEmail = (userData.user.email || '').toLowerCase().trim();
                    const userId = userData.user.id;

                    // ¿Está el correo en la lista blanca del curso?
                    const { data: whitelistMatch } = await adminClient
                        .from('tabla_control_acceso')
                        .select('id')
                        .eq('ref_curso', courseId)
                        .ilike('correo_autorizado', userEmail)
                        .maybeSingle();

                    if (whitelistMatch) {
                        isAuthorized = true;
                    } else {
                        // ¿Es el docente titular, gestor o admin?
                        const { data: curso } = await adminClient
                            .from('tabla_curso')
                            .select('ref_docente')
                            .eq('id', courseId)
                            .single();

                        if (curso?.ref_docente === userId) {
                            isAuthorized = true;
                        } else {
                            const { data: gestorMatch } = await adminClient
                                .from('tabla_gestor_curso')
                                .select('id')
                                .eq('ref_curso', courseId)
                                .eq('ref_usuario', userId)
                                .maybeSingle();

                            if (gestorMatch) {
                                isAuthorized = true;
                            } else {
                                const { data: profile } = await adminClient
                                    .from('tabla_usuario')
                                    .select('rol')
                                    .eq('id', userId)
                                    .single();
                                if (profile?.rol === 'ADMIN') {
                                    isAuthorized = true;
                                }
                            }
                        }
                    }
                }
            }

            if (!isAuthorized) {
                return new Response(
                    renderStatusHtml({
                        pageTitle: 'Acceso Restringido',
                        badgeText: 'ACCESO RESTRINGIDO',
                        badgeVariant: 'error',
                        heading: 'Documento protegido',
                        description:
                            'Este material pertenece a una asignatura con lista de estudiantes autorizados. Inicia sesión con tu cuenta institucional para acceder.',
                        actionText: 'Ir a la evaluación',
                        actionHref: `/e/${archivo.ref_evaluacion}`,
                    }),
                    {
                        status: 403,
                        headers: { 'Content-Type': 'text/html; charset=utf-8' },
                    }
                );
            }
        }
    }

    // 2.5 Validación de visibilidad de la evaluación contenedora
    if (archivo.evaluacion?.estado === 'OCULTO') {
        const token = extractToken(request, url);
        let isGestorOrAdmin = false;

        if (token) {
            const { data: userData } = await supabase.auth.getUser(token);
            if (userData?.user) {
                const userId = userData.user.id;
                if (archivo.evaluacion.ref_gestor === userId) {
                    isGestorOrAdmin = true;
                } else if (courseId) {
                    const { data: curso } = await adminClient
                        .from('tabla_curso')
                        .select('ref_docente')
                        .eq('id', courseId)
                        .single();

                    if (curso?.ref_docente === userId) {
                        isGestorOrAdmin = true;
                    } else {
                        const { data: gestorMatch } = await adminClient
                            .from('tabla_gestor_curso')
                            .select('id')
                            .eq('ref_curso', courseId)
                            .eq('ref_usuario', userId)
                            .maybeSingle();

                        if (gestorMatch) {
                            isGestorOrAdmin = true;
                        } else {
                            const { data: profile } = await adminClient
                                .from('tabla_usuario')
                                .select('rol')
                                .eq('id', userId)
                                .single();
                            if (profile?.rol === 'ADMIN') {
                                isGestorOrAdmin = true;
                            }
                        }
                    }
                }
            }
        }

        if (!isGestorOrAdmin) {
            return new Response(
                renderStatusHtml({
                    pageTitle: 'Evaluación no disponible',
                    badgeText: 'EVALUACIÓN OCULTA',
                    badgeVariant: 'neutral',
                    heading: 'Evaluación no disponible',
                    description:
                        'Esta evaluación se encuentra actualmente en preparación o privada. El equipo docente la habilitará próximamente.',
                    actionText: 'Volver al inicio',
                    actionHref: '/',
                }),
                {
                    status: 403,
                    headers: {
                        'Content-Type': 'text/html; charset=utf-8',
                        'Cache-Control': 'private, no-cache, no-store, must-revalidate',
                        'Pragma': 'no-cache',
                        'Expires': '0',
                    },
                }
            );
        }
    }

    // 3. Validación de disponibilidad
    const estadoVisibilidad = archivo.estado_visibilidad || (archivo.fecha_disponibilidad ? 'PROGRAMADO' : 'VISIBLE');

    if (estadoVisibilidad === 'OCULTO') {
        return new Response(
            renderStatusHtml({
                pageTitle: 'Documento no disponible',
                badgeText: 'DOCUMENTO OCULTO',
                badgeVariant: 'neutral',
                heading: 'Documento no disponible',
                description:
                    'Este documento se encuentra actualmente oculto por el equipo docente de la evaluación.',
                actionText: 'Volver a la evaluación',
                actionHref: `/e/${archivo.ref_evaluacion}`,
            }),
            {
                status: 403,
                headers: {
                    'Content-Type': 'text/html; charset=utf-8',
                    'Cache-Control': 'private, no-cache, no-store, must-revalidate',
                    'Pragma': 'no-cache',
                    'Expires': '0',
                },
            }
        );
    }

    if (estadoVisibilidad === 'PROGRAMADO' && archivo.fecha_disponibilidad) {
        const availableTime = new Date(archivo.fecha_disponibilidad).getTime();
        const now = Date.now();

        if (now < availableTime) {
            const formattedDate = new Date(archivo.fecha_disponibilidad).toLocaleString('es-CL', {
                dateStyle: 'full',
                timeStyle: 'short',
            });

            return new Response(
                renderStatusHtml({
                    pageTitle: 'Documento no disponible',
                    badgeText: 'DOCUMENTO PROGRAMADO',
                    badgeVariant: 'warning',
                    heading: 'Documento no disponible',
                    description:
                        'El docente ha configurado este documento para ser liberado en la siguiente fecha:',
                    dateText: formattedDate,
                    actionText: 'Volver a la evaluación',
                    actionHref: `/e/${archivo.ref_evaluacion}`,
                }),
                {
                    status: 403,
                    headers: {
                        'Content-Type': 'text/html; charset=utf-8',
                        'Cache-Control': 'private, no-cache, no-store, must-revalidate',
                        'Pragma': 'no-cache',
                        'Expires': '0',
                    },
                }
            );
        }
    }

    // 4. Si es un enlace multimedia externo (YouTube/Vimeo)
    if (archivo.storage_path.startsWith('http://') || archivo.storage_path.startsWith('https://')) {
        return Response.redirect(archivo.storage_path, 302);
    }

    // 5. Si es un archivo físico en Supabase Storage, descargarlo en el servidor
    let { data: fileBlob, error: storageError } = await adminClient.storage
        .from(BUCKET_NAME)
        .download(archivo.storage_path);

    // Auto-recuperación y compilación on-demand si procede
    if (archivo.datos_plantilla && (!fileBlob || (fileBlob && fileBlob.size < 1000))) {
        try {
            const { TemplateService } = await import('../../../services/TemplateService');
            const compiledBlob = await TemplateService.compileToBlob(archivo.datos_plantilla);
            const compiledBuffer = await compiledBlob.arrayBuffer();

            adminClient.storage
                .from(BUCKET_NAME)
                .upload(archivo.storage_path, new Uint8Array(compiledBuffer), {
                    contentType: 'application/pdf',
                    upsert: true,
                })
                .catch((err: any) =>
                    console.error('[API /api/archivos/[id]] Error al actualizar Storage con PDF compilado:', err)
                );

            fileBlob = compiledBlob;
            storageError = null;
        } catch (compileErr) {
            console.error('[API /api/archivos/[id]] Error al compilar PDF on-demand:', compileErr);
        }
    }

    if (storageError || !fileBlob) {
        return new Response('Error al recuperar el archivo desde el almacenamiento seguro.', { status: 500 });
    }

    const fileBuffer = await fileBlob.arrayBuffer();
    const dispositionType = isDownload ? 'attachment' : 'inline';
    const safeFilename = encodeURIComponent(archivo.nombre).replace(/['()]/g, escape);

    return new Response(fileBuffer, {
        status: 200,
        headers: {
            'Content-Type': archivo.tipo_mime || 'application/octet-stream',
            'Content-Disposition': `${dispositionType}; filename="${archivo.nombre}"; filename*=UTF-8''${safeFilename}`,
            'Content-Length': fileBuffer.byteLength.toString(),
            'Cache-Control': 'private, no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0',
        },
    });
};
