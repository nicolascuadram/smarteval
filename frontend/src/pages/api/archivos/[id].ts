import type { APIRoute } from 'astro';
import { supabase, getAdminClient } from '../../../utils/supabase';

const BUCKET_NAME = 'material-evaluaciones';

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
            `<!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <title>Archivo no encontrado — SmartEval</title>
                <style>
                    body { font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #F8FAFC; color: #1E293B; }
                    .card { background: white; padding: 2.5rem; border-radius: 1.5rem; border: 1px solid #E2E8F0; text-align: center; max-width: 28rem; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.05); }
                    h1 { font-size: 1.5rem; margin-bottom: 0.5rem; color: #0F172A; }
                    p { font-size: 0.875rem; color: #64748B; margin-bottom: 1.5rem; }
                    a { display: inline-block; background: #004AC6; color: white; text-decoration: none; padding: 0.5rem 1.25rem; border-radius: 0.5rem; font-weight: 600; font-size: 0.875rem; }
                </style>
            </head>
            <body>
                <div class="card">
                    <h1>Archivo no encontrado</h1>
                    <p>El documento solicitado no existe o ha sido eliminado.</p>
                    <a href="/">Volver al inicio</a>
                </div>
            </body>
            </html>`,
            {
                status: 404,
                headers: { 'Content-Type': 'text/html; charset=utf-8' },
            }
        );
    }

    // 2. Validación de disponibilidad en tiempo real
    const url = new URL(request.url);
    const isDownload = url.searchParams.get('download') === '1' || url.searchParams.get('download') === 'true';

    // Verificar si el archivo está programado para una fecha futura
    if (archivo.fecha_disponibilidad) {
        const availableTime = new Date(archivo.fecha_disponibilidad).getTime();
        const now = Date.now();

        if (now < availableTime) {
            const formattedDate = new Date(archivo.fecha_disponibilidad).toLocaleString('es-CL', {
                dateStyle: 'full',
                timeStyle: 'short',
            });

            return new Response(
                `<!DOCTYPE html>
                <html lang="es">
                <head>
                    <meta charset="UTF-8">
                    <title>Documento no disponible — SmartEval</title>
                    <style>
                        body { font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #F8FAFC; color: #1E293B; }
                        .card { background: white; padding: 2.5rem; border-radius: 1.5rem; border: 1px solid #E2E8F0; text-align: center; max-width: 30rem; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.05); }
                        .badge { display: inline-block; background: #FEF3C7; color: #92400E; font-size: 0.75rem; font-weight: 700; padding: 0.25rem 0.75rem; border-radius: 9999px; margin-bottom: 1rem; border: 1px solid #FDE68A; }
                        h1 { font-size: 1.5rem; margin-bottom: 0.5rem; color: #0F172A; }
                        p { font-size: 0.875rem; color: #64748B; margin-bottom: 1.25rem; line-height: 1.5; }
                        .date-box { background: #F1F5F9; padding: 0.75rem 1rem; border-radius: 0.75rem; font-size: 0.875rem; font-weight: 600; color: #334155; margin-bottom: 1.5rem; }
                        a { display: inline-block; background: #004AC6; color: white; text-decoration: none; padding: 0.5rem 1.25rem; border-radius: 0.5rem; font-weight: 600; font-size: 0.875rem; }
                    </style>
                </head>
                <body>
                    <div class="card">
                        <span class="badge">DOCUMENTO PROGRAMADO</span>
                        <h1>Documento no disponible</h1>
                        <p>El docente ha configurado este documento para ser liberado en la siguiente fecha:</p>
                        <div class="date-box">📅 ${formattedDate}</div>
                        <a href="/e/${archivo.ref_evaluacion}">Volver a la evaluación</a>
                    </div>
                </body>
                </html>`,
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

    // 3. Si es un enlace multimedia externo (YouTube/Vimeo)
    if (archivo.storage_path.startsWith('http://') || archivo.storage_path.startsWith('https://')) {
        return Response.redirect(archivo.storage_path, 302);
    }

    // 4. Si es un archivo físico en Supabase Storage, descargarlo en el servidor
    let { data: fileBlob, error: storageError } = await adminClient.storage
        .from(BUCKET_NAME)
        .download(archivo.storage_path);

    // Auto-recuperación y compilación on-demand:
    // Si el archivo tiene datos_plantilla (generado por IA o plantilla) y el PDF en Storage
    // no existe o es un placeholder vacío (< 1000 bytes):
    if (archivo.datos_plantilla && (!fileBlob || (fileBlob && fileBlob.size < 1000))) {
        try {
            const { TemplateService } = await import('../../../services/TemplateService');
            const compiledBlob = await TemplateService.compileToBlob(archivo.datos_plantilla);
            const compiledBuffer = await compiledBlob.arrayBuffer();

            // Actualizar Storage en segundo plano para que las siguientes descargas sean inmediatas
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
    // Codificar nombre de archivo para compatibilidad RFC 5987 / UTF-8
    const safeFilename = encodeURIComponent(archivo.nombre).replace(/['()]/g, escape);

    return new Response(fileBuffer, {
        status: 200,
        headers: {
            'Content-Type': archivo.tipo_mime || 'application/octet-stream',
            'Content-Disposition': `${dispositionType}; filename="${archivo.nombre}"; filename*=UTF-8''${safeFilename}`,
            'Content-Length': fileBuffer.byteLength.toString(),
            // Cabeceras estrictas anti-caché para forzar validación en tiempo real
            'Cache-Control': 'private, no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0',
        },
    });
};
