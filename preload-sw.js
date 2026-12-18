const scope = new URL(self.registration.scope);
const prefix = `elven:${scope.pathname}:`;
const cacheName = `${prefix}preload-1`;

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  await Promise.all((await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const path = url.pathname.slice(scope.pathname.length);
  if (!/^(assets|vendor)\//.test(path)) return;
  event.respondWith((async () => {
    url.search = '';
    const cached = await (await caches.open(cacheName)).match(url.href);
    if (!cached) return fetch(request);
    const range = request.headers.get('range');
    if (!range) return cached;
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) return fetch(request);
    const body = await cached.blob();
    const start = match[1] ? Number(match[1]) : Math.max(0, body.size - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(Number(match[2]), body.size - 1) : body.size - 1;
    const headers = new Headers({ 'Accept-Ranges': 'bytes' });
    if (start >= body.size || start > end) {
      headers.set('Content-Range', `bytes */${body.size}`);
      return new Response(null, { status: 416, headers });
    }
    headers.set('Content-Type', body.type || 'application/octet-stream');
    headers.set('Content-Range', `bytes ${start}-${end}/${body.size}`);
    headers.set('Content-Length', String(end - start + 1));
    return new Response(body.slice(start, end + 1), { status: 206, headers });
  })().catch(() => fetch(request)));
});
