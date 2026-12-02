/* ==========================================================================
   Progress Track - service worker
   App shell (index.html with all libraries inlined, manifest, icons) is cached
   on install, so the app opens and reloads with NO internet.
   Strategy: stale-while-revalidate (cached copy first, update in background;
   a new index.html is used on the next launch).
   Map tiles are NOT handled here: the app stores them itself in IndexedDB.
   Bump VERSION whenever you upload a new index.html or change the file list.
   ========================================================================== */
const VERSION = 'v1.9.1';
const SHELL_CACHE = 'progress-shell-' + VERSION;
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './eng_logo_dikey.png'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // cache: 'reload' bypasses the HTTP cache so a fresh copy is stored
    await Promise.all(SHELL.map(async url => {
      try { const res = await fetch(new Request(url, { cache: 'reload' })); if (res.ok) await cache.put(url, res); }
      catch (e) { /* optional files (icons) may be missing - the app still works */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('progress-shell-') && k !== SHELL_CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname)) { event.respondWith(shell(event, './index.html')); return; }
    if (SHELL.some(s => new URL(s, self.location).pathname === url.pathname)) { event.respondWith(shell(event, req)); return; }
    return;
  }
});

/** Stale-while-revalidate for the app shell. */
async function shell(event, key) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(key, { ignoreSearch: true });
  const network = fetch(typeof key === 'string' ? new Request(key, { cache: 'no-cache' }) : new Request(key.url, { cache: 'no-cache' }))
    .then(res => { if (res && res.ok) cache.put(key, res.clone()); return res; })
    .catch(() => null);
  if (cached) { event.waitUntil(network); return cached; }
  const res = await network;
  return res || new Response('<h1>Offline</h1><p>The app has not been cached yet. Open it once while online.</p>', { status: 503, headers: { 'Content-Type': 'text/html' } });
}
