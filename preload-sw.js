// Retire the old preloader for browsers that already installed it.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const key = `elven:${new URL(self.registration.scope).pathname}:preload-1`;
  await caches.delete(key).catch(() => {});
  await self.clients.claim();
  await self.registration.unregister();
})()));
