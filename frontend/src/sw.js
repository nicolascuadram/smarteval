// Reference self.__WB_MANIFEST so the injectManifest plugin has the required injection point.
// Since globPatterns is configured as [], this will be replaced by an empty array [].
const manifest = self.__WB_MANIFEST;

// Pass-through fetch handler: forces all requests to go directly to the network (online-only).
self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});
