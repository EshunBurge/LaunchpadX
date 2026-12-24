// Caches only public static files. Pages, API responses and uploads are never stored.
const CACHE = 'lpx-static-v2';
const BASE = new URL(self.registration.scope).pathname;
const SHELL = ['offline.html', 'icons/icon-192.png', 'brand/logo-mark.png'].map(p => BASE + p);
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('lpx-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => e.data === 'skip-waiting' && self.skipWaiting());
self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
  if (request.mode === 'navigate') { e.respondWith(fetch(request).catch(() => caches.match(BASE + 'offline.html'))); return; }
  // Hashed build files and icons never change under the same name: cache first.
  if (/^(assets|_next\/static|icons|brand)\//.test(url.pathname.slice(BASE.length))) {
    e.respondWith(caches.match(request).then(hit => hit || fetch(request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(request, copy)); }
      return res;
    })));
  }
});
