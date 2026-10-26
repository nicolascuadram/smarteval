// Keep Workbox injection placeholder exactly once
self.__SMARTEVAL_PRECACHES = self.__WB_MANIFEST;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Pass-through fetch handler: forces GET requests to go directly to the network (online-only).
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(fetch(event.request));
});

// Listener de eventos Web Push
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { mensaje: event.data.text() };
    }
  }

  const titulo = data.titulo || data.title || 'SmartEval';
  const mensaje = data.mensaje || data.body || 'Tienes una nueva notificación académica.';
  const urlDestino = data.url_destino || data.url || (data.data && data.data.url) || '/';
  const id = data.id || (data.data && data.data.id) || null;
  const tag = data.tag || id || 'smarteval-notification';

  const options = {
    body: mensaje,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    data: {
      url: urlDestino,
      id: id,
    },
    tag: tag,
    renotify: true,
    vibrate: [100, 50, 100],
  };

  event.waitUntil(self.registration.showNotification(titulo, options));
});

// Listener de interacción al hacer clic en una notificación
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const notificationData = event.notification.data || {};
  const targetUrl = notificationData.url || '/';
  const notificationId = notificationData.id;

  const promiseChain = (async () => {
    // 1. Si viene id, marcar en segundo plano como leída en la API
    if (notificationId) {
      try {
        await fetch('/api/notificaciones/mark-read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: notificationId }),
          credentials: 'include',
        });
      } catch (err) {
        console.warn('[SW] Error al marcar notificación como leída en click:', err);
      }
    }

    // 2. Enfocar ventana existente que coincida o abrir ventana nueva
    const windowClients = await clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    });

    for (const client of windowClients) {
      const clientUrl = new URL(client.url, self.location.origin);
      const target = new URL(targetUrl, self.location.origin);
      if (clientUrl.pathname === target.pathname && 'focus' in client) {
        return client.focus();
      }
    }

    if (windowClients.length > 0 && 'navigate' in windowClients[0]) {
      const client = windowClients[0];
      await client.navigate(targetUrl);
      return client.focus();
    }

    if (clients.openWindow) {
      return clients.openWindow(targetUrl);
    }
  })();

  event.waitUntil(promiseChain);
});
