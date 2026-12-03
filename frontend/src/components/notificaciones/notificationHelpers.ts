import type { Notificacion } from '@core/types/database.types';
import { NotificationService } from '@services/NotificationService';

export type NotificationInboxRole = 'ESTUDIANTE' | 'DOCENTE';

/**
 * Resuelve la URL de destino válida para una notificación según el rol de la bandeja.
 */
export function resolveNotificationDestination(
    notif: Notificacion,
    role: NotificationInboxRole
): string {
    const explicitDestination = notif.url_destino?.trim();
    if (explicitDestination && explicitDestination !== '/') {
        return explicitDestination;
    }

    if (role === 'ESTUDIANTE') {
        if (notif.evaluacion?.slug_url) {
            return `/e/${notif.evaluacion.slug_url}`;
        }
        if (notif.ref_evaluacion) {
            return `/e/${notif.ref_evaluacion}`;
        }
        return '/estudiante';
    }

    if (notif.ref_curso && notif.ref_evaluacion) {
        return `/docente/curso/${notif.ref_curso}/evaluacion/${notif.ref_evaluacion}`;
    }
    if (notif.ref_curso) {
        return `/docente/curso/${notif.ref_curso}/evaluaciones`;
    }
    return '/docente/cursos';
}

/**
 * Devuelve la etiqueta CTA descriptiva para el pie de la tarjeta de notificación.
 */
export function resolveNotificationCtaLabel(
    notif: Notificacion,
    role: NotificationInboxRole
): string {
    const destination = resolveNotificationDestination(notif, role);

    switch (notif.tipo_evento) {
        case 'GESTOR_ASIGNADO':
            return 'Ir al panel del curso';
        case 'IA_GENERACION_COMPLETA':
            return 'Abrir en editor';
        case 'IA_GENERACION_ERROR':
            return destination.endsWith('/generar-ia')
                ? 'Reintentar generación IA'
                : 'Ver evaluación';
        case 'PAUTA_PUBLICADA':
            return 'Ver pauta';
        case 'MATERIAL_PUBLICADO':
            return 'Ver material';
        case 'EVALUACION_INICIADA':
            return 'Ver evaluación';
        case 'AVISO_DOCENTE':
            if (
                destination === '/estudiante/notificaciones' ||
                destination === '/docente/notificaciones'
            ) {
                return 'Ver aviso';
            }
            return notif.ref_evaluacion ? 'Ver evaluación' : 'Ver detalle';
        default:
            return role === 'DOCENTE' ? 'Ir al curso' : 'Ver detalle';
    }
}

/**
 * Espera de forma acotada a que se persista la lectura antes de navegar,
 * evitando que window.location.href aborte el PATCH hacia Supabase.
 */
export async function markNotificationReadBeforeNavigate(
    notificationId: string,
    timeoutMs = 1500
): Promise<void> {
    if (!notificationId) return;

    await Promise.race([
        NotificationService.markAsRead(notificationId).catch((e) =>
            console.warn('Error marcando como leída:', e)
        ),
        new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
}
