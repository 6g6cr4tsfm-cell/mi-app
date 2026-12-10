/* Kit: primero intenta la red (así las actualizaciones llegan al toque) y si no hay, usa lo guardado */
const V = 'kit-v3';
const FILES = [
  './', './index.html', './app.css', './core.js', './t-docs.js', './t-money.js', './t-time.js', './t-quick.js', './t-extra.js',
  './t-study.js', './t-plata2.js', './t-games.js', './t-news.js', './data-futbol.js', './data-palabras.js', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png',
  './lib/pdf.min.js', './lib/pdf.worker.min.js', './lib/pdf-lib.min.js', './lib/qrcode.js', './lib/jsQR.js'
];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const isLib = u.pathname.includes('/lib/');
  if (isLib) { e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))); return; }
  e.respondWith((async () => {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 3500);
    try {
      const res = await fetch(e.request, { signal: ctl.signal, cache: 'no-cache' }); clearTimeout(t);
      if (res.ok) { const c = await caches.open(V); c.put(e.request, res.clone()); }
      return res;
    } catch {
      clearTimeout(t);
      return (await caches.match(e.request, { ignoreSearch: true })) || (await caches.match('./index.html'));
    }
  })());
});
