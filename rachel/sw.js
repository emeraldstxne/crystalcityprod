// Lets the game open without a connection after the first visit.
// Files with a hash in their name never change, so the saved copy is used first. Everything else is fetched fresh when possible.
const CACHE = 'ukulele-run';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || e.request.headers.has('range')) return;
  const saved = () => caches.match(e.request, { ignoreSearch: true, ignoreVary: true });
  const fresh = () => fetch(e.request).then((r) => {
    if (r.status === 200) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return r;
  });
  const hashed = /-[\w-]{8}\.(js|css|woff2?)$/.test(url.pathname);
  e.respondWith(hashed ? saved().then((r) => r || fresh()) : fresh().catch(() => saved().then((r) => r || Response.error())));
});
