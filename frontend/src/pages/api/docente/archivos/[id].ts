import type { APIRoute } from 'astro';
import { supabase, getAdminClient } from '../../../../utils/supabase';

const BUCKET_NAME = 'material-evaluaciones';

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

/**
 * Genera una respuesta visual amigable para errores en el panel de gestión.
 */
function renderErrorHtml(title: string, message: string, status: number): string {
    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title} — SmartEval</title>
    <style>
        body { font-family: 'Public Sans', 'Inter', system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 1rem; background-color: #F9F9FF; color: #111C2D; box-sizing: border-box; }
        .card { background-color: #FFFFFF; padding: 2.5rem; border-radius: 1.5rem; border: 1px solid #E5E7EB; text-align: center; max-width: 28rem; width: 100%; box-sizing: border-box; }
        .badge { display: inline-block; background-color: #FEF2F2; color: #BA1A1A; font-size: 0.75rem; font-weight: 700; padding: 0.25rem 0.75rem; border-radius: 9999px; margin-bottom: 1rem; border: 1px solid #FECACA; }
        h1 { font-size: 1.5rem; font-weight: 700; margin-top: 0; margin-bottom: 0.5rem; color: #111C2D; }
        p { font-size: 0.875rem; color: #434655; margin-bottom: 1.5rem; line-height: 1.5; }
        a { display: inline-block; background-color: #004AC6; color: #FFFFFF; text-decoration: none; padding: 0.625rem 1.25rem; border-radius: 0.75rem; font-weight: 600; font-size: 0.875rem; }
        a:hover { background-color: #003A9E; }
    </style>
</head>
<body>
    <div class="card">
        <span class="badge">PANEL DE GESTIÓN</span>
        <h1>${title}</h1>
        <p>${message}</p>
        <a href="/docente/cursos">Volver a mis cursos</a>
    </div>
</body>
</html>`;
}

export const GET: APIRoute = async ({ params, request }) => {
    const fileId = params.id;
    const url = new URL(request.url);
    const isDownload = url.searchParams.get('download') === '1' || url.searchParams.get('download') === 'true';

    if (!fileId) {
        return new Response('Identificador de archivo no especificado.', { status: 400 });
    }

    // 1. Extracción de token de autenticación
    const token = extractToken(request, url);
    if (!token) {
        return new Response(
            renderErrorHtml(
                'Sesión requerida',
                'Debes iniciar sesión con una cuenta docente o de gestor autorizada para previsualizar este archivo.',
                401
            ),
            {
                status: 401,
                headers: { 'Content-Type': 'text/html; charset=utf-8' },
            }
        );
    }

    // 2. Validación de identidad con Supabase Auth
    const { data: userData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !userData?.user) {
        return new Response(
            renderErrorHtml(
                'Sesión no válida',
                'Tu sesión ha expirado o no es válida. Por favor inicia sesión nuevamente en la plataforma.',
                401
            ),
            {
                status: 401,
                headers: { 'Content-Type': 'text/html; charset=utf-8' },
            }
        );
    }
    const user = userData.user;
    const adminClient = getAdminClient();

    // 3. Consultar metadatos del archivo con su evaluación, curso y lista de co-docentes/ayudantes
    const { data: archivo, error: dbError } = await adminClient
        .from('tabla_archivo')
        .select(`
            *,
            gestor:tabla_usuario!fk_archivo_gestor(*),
            evaluacion:tabla_evaluacion!fk_archivo_evaluacion(
                id,
                ref_gestor,
                ref_curso,
                curso:tabla_curso!fk_evaluacion_curso(
                    id,
                    ref_docente,
                    gestores:tabla_gestor_curso(ref_usuario)
                )
            )
        `)
        .eq('id', fileId)
        .single();

    if (dbError || !archivo) {
        return new Response(
            renderErrorHtml('Archivo no encontrado', 'El archivo solicitado no existe o ha sido eliminado.', 404),
            {
                status: 404,
                headers: { 'Content-Type': 'text/html; charset=utf-8' },
            }
        );
    }

    // 4. Obtener rol del usuario desde tabla_usuario (con fallback a user_metadata)
    const { data: userProfile } = await adminClient
        .from('tabla_usuario')
        .select('rol')
        .eq('id', user.id)
        .single();
    const userRole = userProfile?.rol || (user.user_metadata?.rol as string) || '';

    // 5. Validación de autorización como gestor:
    //    - Creador del archivo
    //    - Creador de la evaluación
    //    - Docente titular del curso
    //    - Co-docente o Ayudante registrado en tabla_gestor_curso
    //    - Administrador del sistema
    const isFileCreator = archivo.ref_gestor === user.id;
    const isEvalCreator = archivo.evaluacion?.ref_gestor === user.id;
    const isCourseDocente = archivo.evaluacion?.curso?.ref_docente === user.id;
    const isCourseGestor =
        Array.isArray(archivo.evaluacion?.curso?.gestores) &&
        archivo.evaluacion.curso.gestores.some((g: any) => g.ref_usuario === user.id);
    const isAdmin = userRole === 'ADMIN';

    const isAuthorizedManager = isFileCreator || isEvalCreator || isCourseDocente || isCourseGestor || isAdmin;

    if (!isAuthorizedManager) {
        return new Response(
            renderErrorHtml(
                'Acceso denegado',
                'No tienes permisos de gestión (docente titular, co-docente o ayudante) para acceder a los archivos de esta evaluación.',
                403
            ),
            {
                status: 403,
                headers: { 'Content-Type': 'text/html; charset=utf-8' },
            }
        );
    }

    // Si es un enlace multimedia externo (YouTube/Vimeo)
    if (archivo.storage_path.startsWith('http://') || archivo.storage_path.startsWith('https://')) {
        return Response.redirect(archivo.storage_path, 302);
    }

    // 6. Descarga del archivo físico desde Supabase Storage
    let { data: fileBlob, error: storageError } = await adminClient.storage
        .from(BUCKET_NAME)
        .download(archivo.storage_path);

    // Auto-recuperación y compilación on-demand si el PDF no existe o es un placeholder
    if (archivo.datos_plantilla && (!fileBlob || (fileBlob && fileBlob.size < 1000))) {
        try {
            const { TemplateService } = await import('../../../../services/TemplateService');
            const compiledBlob = await TemplateService.compileToBlob(archivo.datos_plantilla);
            const compiledBuffer = await compiledBlob.arrayBuffer();

            // Guardar binario en Storage en segundo plano
            adminClient.storage
                .from(BUCKET_NAME)
                .upload(archivo.storage_path, new Uint8Array(compiledBuffer), {
                    contentType: 'application/pdf',
                    upsert: true,
                })
                .catch((err: any) =>
                    console.error('[API /api/docente/archivos/[id]] Error al actualizar Storage con PDF compilado:', err)
                );

            fileBlob = compiledBlob;
            storageError = null;
        } catch (compileErr) {
            console.error('[API /api/docente/archivos/[id]] Error al compilar PDF on-demand:', compileErr);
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
