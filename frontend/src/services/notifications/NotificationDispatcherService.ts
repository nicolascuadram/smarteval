import webpush from 'web-push';
import { getAdminClient } from '../../utils/supabase';

import type { NotificationEventType } from '../../types/database.types';
export type { NotificationEventType };

export interface DispatchParams {
    tipo_evento: NotificationEventType;
    payload: {
        ref_evaluacion?: string | null;
        ref_curso?: string | null;
        ref_emisor?: string | null;
        titulo?: string;
        mensaje?: string;
        url_destino?: string;
        metadata?: Record<string, any>;
        // Atributos específicos según tipo de evento
        targetUserId?: string;
        gestorId?: string;
        docName?: string;
        urlEditor?: string;
        errorReason?: string;
        titulo_material?: string;
        tipo_documento?: string;
        file_id?: string;
    };
}

export interface DispatchResult {
    success: boolean;
    count: number;
    pushSent: number;
    error?: string;
}

/**
 * Servicio de despacho masivo de notificaciones y Web Push PWA.
 * Diseñado exclusivamente para su ejecución segura en el entorno del servidor (SSR Node.js).
 */
export class NotificationDispatcherService {
    private static vapidConfigured = false;

    private static ensureVapidConfigured() {
        if (this.vapidConfigured) return;

        const vapidSubject =
            process.env.VAPID_SUBJECT ||
            'mailto:soporte@smarteval.utalca.cl';
        const vapidPublicKey =
            process.env.VAPID_PUBLIC_KEY || '';
        const vapidPrivateKey =
            process.env.VAPID_PRIVATE_KEY || '';

        if (vapidPublicKey && vapidPrivateKey) {
            try {
                webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
                this.vapidConfigured = true;
            } catch (err) {
                console.warn('[NotificationDispatcherService] Error al configurar VAPID details:', err);
            }
        } else {
            console.warn('[NotificationDispatcherService] Claves VAPID no encontradas en el entorno del servidor.');
        }
    }

    /**
     * Resuelve los datos de presentación (título, mensaje, url_destino) según el tipo de evento.
     */
    private static resolveEventPresentation(
        tipo_evento: NotificationEventType,
        payload: DispatchParams['payload'],
        evalTitulo?: string,
        evalSlug?: string
    ): { titulo: string; mensaje: string; url_destino: string } {
        const evalContext = evalTitulo ? ` en "${evalTitulo}"` : '';
        const defaultEvalUrl = evalSlug
            ? `/e/${evalSlug}`
            : payload.ref_evaluacion
            ? `/e/${payload.ref_evaluacion}`
            : '/estudiante';

        switch (tipo_evento) {
            case 'PAUTA_PUBLICADA': {
                const docName = payload.titulo_material || payload.docName || 'Pauta de evaluación';
                return {
                    titulo: payload.titulo || `Pauta publicada: ${docName}`,
                    mensaje:
                        payload.mensaje ||
                        `Se ha publicado la pauta oficial${evalContext}. Ya puedes consultarla en la plataforma.`,
                    url_destino: payload.url_destino || defaultEvalUrl,
                };
            }

            case 'MATERIAL_PUBLICADO': {
                const docName = payload.titulo_material || payload.docName || 'Material de apoyo';
                return {
                    titulo: payload.titulo || `Nuevo material: ${docName}`,
                    mensaje:
                        payload.mensaje ||
                        `Se ha añadido nuevo material académico${evalContext}.`,
                    url_destino: payload.url_destino || defaultEvalUrl,
                };
            }

            case 'EVALUACION_INICIADA': {
                return {
                    titulo: payload.titulo || 'Evaluación iniciada',
                    mensaje:
                        payload.mensaje ||
                        `La evaluación${evalContext} ha iniciado. Revisa los recursos y pautas asignadas.`,
                    url_destino: payload.url_destino || defaultEvalUrl,
                };
            }

            case 'AVISO_DOCENTE': {
                return {
                    titulo: payload.titulo || 'Nuevo aviso docente',
                    mensaje:
                        payload.mensaje ||
                        `Tu docente ha publicado un nuevo comunicado${evalContext}.`,
                    url_destino: payload.url_destino || defaultEvalUrl,
                };
            }

            case 'IA_GENERACION_COMPLETA': {
                const docName = payload.docName || 'Documento académico';
                return {
                    titulo: payload.titulo || `Generación completada: ${docName}`,
                    mensaje:
                        payload.mensaje ||
                        `El asistente IA finalizó la estructuración de "${docName}". Haz clic para abrirlo en el editor.`,
                    url_destino:
                        payload.url_destino ||
                        payload.urlEditor ||
                        (payload.ref_curso && payload.ref_evaluacion
                            ? `/docente/curso/${payload.ref_curso}/evaluacion/${payload.ref_evaluacion}`
                            : '/docente/cursos'),
                };
            }

            case 'IA_GENERACION_ERROR': {
                const docName = payload.docName || 'Documento académico';
                const reason = payload.errorReason ? `: ${payload.errorReason}` : '';
                return {
                    titulo: payload.titulo || `Error en generación IA: ${docName}`,
                    mensaje:
                        payload.mensaje ||
                        `No fue posible completar la generación de "${docName}"${reason}. Intenta nuevamente.`,
                    url_destino:
                        payload.url_destino ||
                        (payload.ref_curso && payload.ref_evaluacion
                            ? `/docente/curso/${payload.ref_curso}/evaluacion/${payload.ref_evaluacion}/generar-ia`
                            : '/docente/cursos'),
                };
            }

            case 'GESTOR_ASIGNADO': {
                return {
                    titulo: payload.titulo || 'Asignación de ayudantía docente',
                    mensaje:
                        payload.mensaje ||
                        'Has sido asignado como gestor/ayudante en una asignatura.',
                    url_destino:
                        payload.url_destino ||
                        (payload.ref_curso ? `/docente/curso/${payload.ref_curso}/evaluaciones` : '/docente/cursos'),
                };
            }

            default: {
                return {
                    titulo: payload.titulo || 'Notificación del sistema',
                    mensaje:
                        payload.mensaje ||
                        'Tienes una nueva actualización en SmartEval.',
                    url_destino: payload.url_destino || defaultEvalUrl,
                };
            }
        }
    }

    /**
     * Despacha notificaciones en base de datos y Web Push PWA a los destinatarios pertinentes.
     */
    static async dispatch(params: DispatchParams): Promise<DispatchResult> {
        const { tipo_evento, payload } = params;
        const adminClient = getAdminClient();

        try {
            const recipientIds = new Set<string>();
            let evalTitulo: string | undefined;
            let evalSlug: string | undefined;
            let resolvedCourseId = payload.ref_curso || null;

            // 1. Obtención de destinatarios según categoría de evento
            if (payload.targetUserId) {
                recipientIds.add(payload.targetUserId);
            } else if (tipo_evento === 'IA_GENERACION_COMPLETA' || tipo_evento === 'IA_GENERACION_ERROR') {
                const targetGestor = payload.gestorId || payload.ref_emisor;
                if (targetGestor) {
                    recipientIds.add(targetGestor);
                }
            } else if (tipo_evento === 'GESTOR_ASIGNADO') {
                if (payload.gestorId) {
                    recipientIds.add(payload.gestorId);
                }
            } else {
                // Eventos de evaluación / curso para estudiantes (PAUTA_PUBLICADA, MATERIAL_PUBLICADO, etc.)
                const evalId = payload.ref_evaluacion;

                if (evalId) {
                    // Obtener datos de la evaluación si no se pasaron
                    const { data: evalData } = await adminClient
                        .from('tabla_evaluacion')
                        .select('id, titulo, ref_curso, slug_url')
                        .eq('id', evalId)
                        .maybeSingle();

                    if (evalData) {
                        evalTitulo = evalData.titulo;
                        evalSlug = evalData.slug_url || evalData.id;
                        if (!resolvedCourseId && evalData.ref_curso) {
                            resolvedCourseId = evalData.ref_curso;
                        }
                    }

                    // A. Estudiantes suscritos a la evaluación
                    const { data: subs } = await adminClient
                        .from('tabla_suscripcion')
                        .select('ref_usuario')
                        .eq('ref_evaluacion', evalId);

                    subs?.forEach((s) => {
                        if (s.ref_usuario) recipientIds.add(s.ref_usuario);
                    });

                    // Estudiantes que accedieron a la evaluación (escaneo QR o link)
                    try {
                        const { data: accessRows } = await adminClient
                            .from('tabla_acceso')
                            .select('ref_usuario')
                            .eq('ref_evaluacion', evalId)
                            .not('ref_usuario', 'is', null);

                        accessRows?.forEach((a) => {
                            if (a.ref_usuario) recipientIds.add(a.ref_usuario);
                        });
                    } catch {
                        // Ignorar si tabla_acceso no responde
                    }
                }

                // B. Estudiantes matriculados/autorizados en el curso
                if (resolvedCourseId) {
                    // Consulta preventiva en tabla_curso_estudiante si existiese
                    try {
                        const { data: ceRows } = await adminClient
                            .from('tabla_curso_estudiante')
                            .select('ref_usuario')
                            .eq('ref_curso', resolvedCourseId);

                        ceRows?.forEach((r) => {
                            if (r.ref_usuario) recipientIds.add(r.ref_usuario);
                        });
                    } catch {
                        // Ignorar si no existe la tabla
                    }

                    // Consulta en tabla_control_acceso (lista blanca por correo)
                    const { data: caRows } = await adminClient
                        .from('tabla_control_acceso')
                        .select('correo_autorizado')
                        .eq('ref_curso', resolvedCourseId);

                    if (caRows && caRows.length > 0) {
                        const correos = caRows
                            .map((c) => c.correo_autorizado?.toLowerCase().trim())
                            .filter(Boolean);

                        if (correos.length > 0) {
                            const { data: userMatches } = await adminClient
                                .from('tabla_usuario')
                                .select('id')
                                .in('correo', correos);

                            userMatches?.forEach((u) => {
                                if (u.id) recipientIds.add(u.id);
                            });
                        }
                    }
                }

                // Excluir al emisor para no autonotificarse
                if (payload.ref_emisor) {
                    recipientIds.delete(payload.ref_emisor);
                }
            }

            const recipients = Array.from(recipientIds);
            if (recipients.length === 0) {
                return { success: true, count: 0, pushSent: 0 };
            }

            // 2. Resolver textos y URL de destino
            const presentation = this.resolveEventPresentation(
                tipo_evento,
                payload,
                evalTitulo,
                evalSlug
            );

            // 3. Inserción masiva en tabla_notificacion
            const notifRecords = recipients.map((userId) => ({
                id: crypto.randomUUID(),
                ref_usuario: userId,
                ref_evaluacion: payload.ref_evaluacion || null,
                ref_curso: resolvedCourseId,
                ref_emisor: payload.ref_emisor || null,
                tipo_evento,
                titulo: presentation.titulo,
                mensaje: presentation.mensaje,
                url_destino: presentation.url_destino,
                metadata: payload.metadata || {},
                leido: false,
            }));

            const { error: insertError } = await adminClient
                .from('tabla_notificacion')
                .insert(notifRecords);

            if (insertError) {
                console.error('[NotificationDispatcherService] Error al insertar notificaciones:', insertError);
                return {
                    success: false,
                    count: 0,
                    pushSent: 0,
                    error: insertError.message,
                };
            }

            // 4. Despacho Web Push a suscripciones activas
            this.ensureVapidConfigured();
            let pushSent = 0;

            const { data: pushSubs, error: subsError } = await adminClient
                .from('tabla_push_subscription')
                .select('endpoint, p256dh, auth, ref_usuario')
                .in('ref_usuario', recipients);

            if (!subsError && pushSubs && pushSubs.length > 0) {
                const deadEndpoints: string[] = [];

                const pushPromises = pushSubs.map(async (sub) => {
                    const recipientNotif = notifRecords.find((r) => r.ref_usuario === sub.ref_usuario);
                    const notifId = recipientNotif?.id;

                    const pushPayload = JSON.stringify({
                        id: notifId,
                        titulo: presentation.titulo,
                        title: presentation.titulo,
                        mensaje: presentation.mensaje,
                        body: presentation.mensaje,
                        url_destino: presentation.url_destino,
                        url: presentation.url_destino,
                        tag: `notif-${tipo_evento.toLowerCase()}-${Date.now()}`,
                        data: {
                            id: notifId,
                            url: presentation.url_destino,
                            tipo_evento,
                        },
                    });

                    try {
                        await webpush.sendNotification(
                            {
                                endpoint: sub.endpoint,
                                keys: {
                                    p256dh: sub.p256dh,
                                    auth: sub.auth,
                                },
                            },
                            pushPayload,
                            {
                                TTL: 60 * 60 * 24, // 24 horas de vigencia
                                urgency: 'high',
                            }
                        );
                        pushSent++;
                    } catch (pushErr: any) {
                        const status = pushErr?.statusCode || pushErr?.status;
                        if (status === 404 || status === 410) {
                            // Endpoint expirado o revocado por el navegador del cliente
                            deadEndpoints.push(sub.endpoint);
                        } else {
                            console.warn('[NotificationDispatcherService] Fallo al enviar push a endpoint:', pushErr?.message || pushErr);
                        }
                    }
                });

                await Promise.allSettled(pushPromises);

                // Auto-purga de endpoints caducados
                if (deadEndpoints.length > 0) {
                    await adminClient
                        .from('tabla_push_subscription')
                        .delete()
                        .in('endpoint', deadEndpoints);
                }
            }

            return {
                success: true,
                count: recipients.length,
                pushSent,
            };
        } catch (err: any) {
            console.error('[NotificationDispatcherService] Excepción durante dispatch:', err);
            return {
                success: false,
                count: 0,
                pushSent: 0,
                error: err.message || 'Error inesperado durante el despacho',
            };
        }
    }

    /**
     * Revela de forma atómica los archivos con estado_visibilidad = 'PROGRAMADO'
     * cuya fecha_disponibilidad ya se cumplió y despacha las notificaciones correspondientes.
     */
    static async processScheduledFiles(): Promise<{
        success: boolean;
        processed: number;
        notificationsSent: number;
        pushSent: number;
        error?: string;
    }> {
        const adminClient = getAdminClient();
        const nowIso = new Date().toISOString();

        try {
            const { data: dueFiles, error: queryError } = await adminClient
                .from('tabla_archivo')
                .select(`
                    id, nombre, tipo_documento, ref_evaluacion, ref_gestor, fecha_disponibilidad,
                    evaluacion:tabla_evaluacion!fk_archivo_evaluacion(id, titulo, estado, ref_curso, ref_gestor)
                `)
                .eq('estado_visibilidad', 'PROGRAMADO')
                .eq('es_contexto_ia', false)
                .lte('fecha_disponibilidad', nowIso);

            if (queryError) {
                console.error('[NotificationDispatcherService.processScheduledFiles] Error al consultar archivos programados:', queryError);
                return {
                    success: false,
                    processed: 0,
                    notificationsSent: 0,
                    pushSent: 0,
                    error: queryError.message,
                };
            }

            if (!dueFiles || dueFiles.length === 0) {
                return {
                    success: true,
                    processed: 0,
                    notificationsSent: 0,
                    pushSent: 0,
                };
            }

            let processed = 0;
            let notificationsSent = 0;
            let pushSent = 0;
            const promotedEvaluations = new Set<string>();

            for (const file of dueFiles) {
                // Cascada Automática Desatendida: Si la evaluación padre está en estado OCULTO, promoverla a VISIBLE
                const evalData = (file as any).evaluacion;
                if (evalData && evalData.estado === 'OCULTO' && !promotedEvaluations.has(evalData.id)) {
                    promotedEvaluations.add(evalData.id);
                    console.log(`[NotificationDispatcherService.processScheduledFiles] Cascada automática: promoviendo evaluación ${evalData.id} a VISIBLE por archivo programado ${file.id}`);

                    const { error: evalUpdateError } = await adminClient
                        .from('tabla_evaluacion')
                        .update({
                            estado: 'VISIBLE',
                            updated_at: nowIso,
                        })
                        .eq('id', evalData.id);

                    if (!evalUpdateError) {
                        const evalDispatchRes = await this.dispatch({
                            tipo_evento: 'EVALUACION_INICIADA',
                            payload: {
                                ref_evaluacion: evalData.id,
                                ref_curso: evalData.ref_curso,
                                ref_emisor: evalData.ref_gestor,
                                titulo: 'Evaluación disponible: ' + (evalData.titulo || 'Evaluación'),
                                metadata: {
                                    origen: 'REVELACION_PROGRAMADA',
                                    ref_archivo: file.id,
                                },
                            },
                        });
                        notificationsSent += evalDispatchRes.count || 0;
                        pushSent += evalDispatchRes.pushSent || 0;
                    }
                }
                const { data: updated, error: updateError } = await adminClient
                    .from('tabla_archivo')
                    .update({
                        estado_visibilidad: 'VISIBLE',
                        updated_at: nowIso,
                    })
                    .eq('id', file.id)
                    .eq('estado_visibilidad', 'PROGRAMADO')
                    .select('id, nombre, tipo_documento, ref_evaluacion, ref_gestor');

                if (updateError) {
                    console.warn(`[NotificationDispatcherService.processScheduledFiles] Error al revelar archivo ${file.id}:`, updateError);
                    continue;
                }

                if (updated && updated.length > 0) {
                    processed++;
                    const tipoEvento: NotificationEventType =
                        file.tipo_documento === 'INSTRUMENTO' ? 'PAUTA_PUBLICADA' : 'MATERIAL_PUBLICADO';

                    const dispatchRes = await this.dispatch({
                        tipo_evento: tipoEvento,
                        payload: {
                            ref_evaluacion: file.ref_evaluacion,
                            ref_emisor: file.ref_gestor,
                            titulo_material: file.nombre,
                            docName: file.nombre,
                            tipo_documento: file.tipo_documento,
                            file_id: file.id,
                            metadata: {
                                origen: 'REVELACION_PROGRAMADA',
                            },
                        },
                    });

                    notificationsSent += dispatchRes.count || 0;
                    pushSent += dispatchRes.pushSent || 0;
                }
            }

            return {
                success: true,
                processed,
                notificationsSent,
                pushSent,
            };
        } catch (err: any) {
            console.error('[NotificationDispatcherService.processScheduledFiles] Excepción inesperada:', err);
            return {
                success: false,
                processed: 0,
                notificationsSent: 0,
                pushSent: 0,
                error: err.message || 'Error inesperado al procesar archivos programados',
            };
        }
    }
}
