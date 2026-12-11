// Self-destructing service worker to clear legacy PWA caches in in-app browsers
self.addEventListener('install', function (event) {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (cacheNames) {
        return Promise.all(
          cacheNames.map(function (cacheName) {
            return caches.delete(cacheName);
          })
        );
      })
      .then(function () {
        return self.registration.unregister();
      })
      .then(function () {
        return self.clients.claim();
      })
      .then(function () {
        return self.clients.matchAll({ type: 'window' });
      })
      .then(function (clients) {
        for (var i = 0; i < clients.length; i++) {
          try {
            clients[i].navigate(clients[i].url);
          } catch (e) {
            // Ignore navigation errors
          }
        }
      })
  );
});
