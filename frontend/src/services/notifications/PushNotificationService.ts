import { supabase } from '../../utils/supabase';

/**
 * Convierte una clave pública VAPID codificada en Base64 URL-safe
 * a un ArrayBuffer (Uint8Array) requerido por el PushManager del navegador.
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
    const clean = base64String.trim().replace(/^["']|["']$/g, '');
    const padding = '='.repeat((4 - (clean.length % 4)) % 4);
    const base64 = (clean + padding)
        .replace(/-/g, '+')
        .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

function keysMatch(existingBuffer: ArrayBuffer | null | undefined, expectedArray: Uint8Array): boolean {
    if (!existingBuffer) return true;
    const existing = new Uint8Array(existingBuffer);
    if (existing.byteLength !== expectedArray.byteLength) return false;
    for (let i = 0; i < existing.byteLength; i++) {
        if (existing[i] !== expectedArray[i]) return false;
    }
    return true;
}

export class PushNotificationService {
    private static lastError: string | null = null;

    static getLastError(): string | null {
        return this.lastError;
    }

    /**
     * Determina si el entorno actual soporta Service Workers y Web Push Notifications.
     */
    static isSupported(): boolean {
        if (typeof window === 'undefined') return false;
        return (
            'serviceWorker' in navigator &&
            'PushManager' in window &&
            'Notification' in window
        );
    }

    /**
     * Retorna el estado actual del permiso de notificaciones en el navegador.
     */
    static getPermissionState(): NotificationPermission {
        if (typeof window === 'undefined' || !('Notification' in window)) {
            return 'denied';
        }
        return Notification.permission;
    }

    /**
     * Verifica si existe una suscripción activa a Web Push en este dispositivo.
     */
    static async isSubscribed(): Promise<boolean> {
        if (!this.isSupported()) return false;
        if (Notification.permission !== 'granted') return false;

        try {
            const reg = await navigator.serviceWorker.getRegistration();
            if (!reg) return false;
            const subscription = await reg.pushManager.getSubscription();
            return subscription !== null;
        } catch (err) {
            console.warn('[PushNotificationService] Error al verificar suscripción:', err);
            return false;
        }
    }

    /**
     * Garantiza que el Service Worker esté registrado y en estado activo ('activated').
     */
    private static async ensureActiveServiceWorker(): Promise<ServiceWorkerRegistration> {
        let reg = await navigator.serviceWorker.getRegistration('/');
        if (!reg) {
            reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        }

        if (reg.active) {
            return reg;
        }

        const pendingWorker = reg.installing || reg.waiting;
        if (pendingWorker) {
            await new Promise<void>((resolve) => {
                const timeout = setTimeout(() => resolve(), 4000);
                pendingWorker.addEventListener('statechange', () => {
                    if (pendingWorker.state === 'activated' || pendingWorker.state === 'redundant') {
                        clearTimeout(timeout);
                        resolve();
                    }
                });
            });
        }

        return await navigator.serviceWorker.ready;
    }

    /**
     * Solicita permiso al usuario, obtiene la clave VAPID pública del servidor,
     * registra la suscripción en el PushManager y la envía autenticada al backend.
     */
    static async subscribeUser(): Promise<boolean> {
        this.lastError = null;

        if (!this.isSupported()) {
            this.lastError = 'Tu navegador actual no soporta Web Push Notifications.';
            console.warn('[PushNotificationService] Web Push no es soportado en este navegador.');
            return false;
        }

        let currentStep = 'requestPermission';

        try {
            // 1. Solicitar permiso siempre dentro del gesto de usuario.
            // En Android 13+ (modo PWA instalada / WebAPK), Notification.permission puede
            // reportar 'granted' desde el origen de Chrome aunque el paquete Android WebAPK
            // aún requiera invocar requestPermission() para activar el permiso del sistema.
            let permission: NotificationPermission = Notification.permission;
            try {
                permission = await Notification.requestPermission();
            } catch {
                permission = Notification.permission;
            }

            if (permission !== 'granted') {
                this.lastError =
                    permission === 'denied'
                        ? 'El permiso de notificaciones está bloqueado en los ajustes del navegador o de la aplicación.'
                        : 'Debes aceptar el permiso de notificaciones cuando el navegador lo solicite.';
                console.info('[PushNotificationService] El usuario no concedió permiso de notificaciones.');
                return false;
            }

            // 2. Obtener clave pública VAPID desde el backend
            currentStep = 'fetchVapidKey';
            const keyRes = await fetch('/api/push/vapid-public-key');
            if (!keyRes.ok) {
                throw new Error('No se pudo obtener la clave VAPID pública del servidor.');
            }
            const { publicKey } = await keyRes.json();
            if (!publicKey) {
                throw new Error('La clave VAPID pública recibida está vacía.');
            }

            // 3. Asegurar Service Worker registrado y activo
            currentStep = 'ensureActiveServiceWorker';
            const reg = await this.ensureActiveServiceWorker();

            currentStep = 'getSubscription';
            const applicationServerKey = urlBase64ToUint8Array(publicKey);
            let subscription = await reg.pushManager.getSubscription();

            // Si existe una suscripción previa con una clave VAPID distinta, limpiarla primero
            if (subscription && !keysMatch(subscription.options?.applicationServerKey, applicationServerKey)) {
                await subscription.unsubscribe().catch(() => {});
                subscription = null;
            }

            // 4. Suscribir en PushManager (con reintento automático si había estado corrupto)
            if (!subscription) {
                currentStep = 'pushManager.subscribe';
                try {
                    subscription = await reg.pushManager.subscribe({
                        userVisibleOnly: true,
                        applicationServerKey: applicationServerKey as unknown as BufferSource,
                    });
                } catch (firstSubErr) {
                    const stale = await reg.pushManager.getSubscription().catch(() => null);
                    if (stale) {
                        await stale.unsubscribe().catch(() => {});
                    }
                    subscription = await reg.pushManager.subscribe({
                        userVisibleOnly: true,
                        applicationServerKey: applicationServerKey as unknown as BufferSource,
                    });
                    void firstSubErr;
                }
            }

            // 5. Enviar la suscripción al backend con token JWT Bearer + cookies
            currentStep = 'postSubscribeBackend';
            const { data: { session } } = await supabase.auth.getSession();
            const headers: Record<string, string> = {
                'Content-Type': 'application/json',
            };
            if (session?.access_token) {
                headers['Authorization'] = `Bearer ${session.access_token}`;
            }

            const subscribeRes = await fetch('/api/push/subscribe', {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    subscription: subscription.toJSON(),
                    userAgent: navigator.userAgent,
                }),
                credentials: 'include',
            });

            if (!subscribeRes.ok) {
                const errData = await subscribeRes.json().catch(() => ({}));
                throw new Error(errData.error || `Error HTTP ${subscribeRes.status} al guardar la suscripción.`);
            }

            return true;
        } catch (err: any) {
            const errName = err?.name || 'Error';
            const errMsg = err?.message || String(err);
            console.error(`[PushNotificationService] Error en paso "${currentStep}" (${errName}):`, err);

            const isStandalone =
                typeof window !== 'undefined' &&
                (window.matchMedia('(display-mode: standalone)').matches ||
                    (window.navigator as any).standalone === true);

            // Reportar telemetría de error al servidor para diagnóstico inmediato en logs de Docker
            fetch('/api/push/subscribe', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-push-client-error': '1',
                },
                body: JSON.stringify({
                    step: currentStep,
                    name: errName,
                    message: errMsg,
                    permission: typeof Notification !== 'undefined' ? Notification.permission : 'unknown',
                    isStandalone,
                    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
                }),
            }).catch(() => {});

            if (
                currentStep === 'pushManager.subscribe' &&
                (errName === 'AbortError' || errName === 'NotAllowedError' || errMsg.toLowerCase().includes('push service') || errMsg.toLowerCase().includes('permission'))
            ) {
                this.lastError = isStandalone
                    ? `El sistema bloqueó el registro Push (${errName}: ${errMsg}). En Android, abre Ajustes → Aplicaciones → SmartEval → Notificaciones y verifica que estén permitidas (si usas Brave, activa "Usar servicios de Google para mensajería push" en Privacidad).`
                    : `El navegador rechazó el servicio Push (${errName}: ${errMsg}). Si usas Brave, activa "Usar servicios de Google para mensajería push" en Configuración → Privacidad, o utiliza Google Chrome.`;
            } else {
                this.lastError = `No se pudo completar la suscripción (${currentStep} - ${errName}: ${errMsg}).`;
            }

            return false;
        }
    }

    /**
     * Desuscribe al usuario tanto en el PushManager local como en el backend.
     */
    static async unsubscribeUser(): Promise<boolean> {
        if (!this.isSupported()) return true;

        try {
            const reg = await navigator.serviceWorker.getRegistration();
            const subscription = await reg?.pushManager.getSubscription();

            if (subscription) {
                const endpoint = subscription.endpoint;
                const { data: { session } } = await supabase.auth.getSession();
                const headers: Record<string, string> = { 'Content-Type': 'application/json' };
                if (session?.access_token) {
                    headers['Authorization'] = `Bearer ${session.access_token}`;
                }

                // 1. Eliminar en backend
                await fetch('/api/push/unsubscribe', {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({ endpoint }),
                    credentials: 'include',
                }).catch((err) => console.warn('[PushNotificationService] Error al desuscribir en backend:', err));

                // 2. Desuscribir en navegador
                await subscription.unsubscribe();
            }

            return true;
        } catch (err) {
            console.error('[PushNotificationService] Error al desuscribir usuario:', err);
            return false;
        }
    }
}
