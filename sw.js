// Service worker PARKIR LIAR: cache-first untuk aset, network-first untuk halaman.
const V = 2; // samakan dengan MODEL_V di src/main.js
const CACHE = 'parkirliar-v' + (V + 1);
const MODELS = ['motor', 'mobil', 'angkot', 'gerobak', 'becak', 'tukang_parkir', 'minimarket'].map(m => `/models/${m}.glb?v=${V}`);
const CORE = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', ...MODELS];
// cache: 'reload' = ambil langsung dari server, jangan dari cache browser lama
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { caches.open(CACHE).then(c => c.put('/', r.clone())); return r; }).catch(() => caches.match('/')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
    return r;
  })));
});
