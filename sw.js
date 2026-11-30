// Despacho de Dirección Financiera · sw.js · P158b V0.2.2 · primero la red; sin conexión, la última copia guardada de la carcasa.
const CACHE = 'despacho-cfo-v022';
const SHELL = ['./', './index.html', './config.js', './cfo.js', './vendor/supabase.js', './manifest.webmanifest', './escudo.png', './icon-192.png',
  './fonts/newsreader-latin-400-normal.woff2', './fonts/newsreader-latin-500-normal.woff2', './fonts/schibsted-grotesk-latin-400-normal.woff2',
  './fonts/schibsted-grotesk-latin-500-normal.woff2', './fonts/schibsted-grotesk-latin-600-normal.woff2', './fonts/ibm-plex-mono-latin-500-normal.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('despacho-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Supabase y demás: siempre a la red
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html'))));
});
