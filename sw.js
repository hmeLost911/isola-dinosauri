/* L'isola dei dinosauri: funzionamento senza internet.
   A ogni aggiornamento dell'app cambia il numero di versione qui sotto. */
const PREFIX = 'isola-dei-dinosauri-';
const VECCHI = 'isola-dei-cuccioli-'; /* il nome di prima */
const CACHE = PREFIX + 'v2';
const FILES = [
  'index.html',
  'firebase-config.js',
  'manifest.webmanifest',
  'fonts/grandstander-700.woff2',
  'fonts/grandstander-800.woff2',
  'fonts/grandstander-900.woff2',
  'fonts/lexend-400.woff2',
  'fonts/lexend-500.woff2',
  'fonts/lexend-700.woff2',
  'icons/favicon.svg',
  'icons/favicon-32.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

/* cancella solo le proprie copie vecchie: sullo stesso indirizzo github.io possono esserci altre app */
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => (k.startsWith(PREFIX) || k.startsWith(VECCHI)) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* rete prima, con la copia salvata se internet manca o è lentissimo */
async function fresh(req, key) {
  const c = await caches.open(CACHE);
  const net = fetch(req, { cache: 'no-cache' }).then((r) => { if (r.ok) c.put(key, r.clone()); return r; });
  const slow = new Promise((ok) => setTimeout(ok, 4000));
  try {
    const r = await Promise.race([net, slow]);
    if (r && r.ok) return r;
  } catch (e) { /* senza rete */ }
  return (await c.match(key)) || net;
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; /* Firebase passa sempre dalla rete */
  if (e.request.mode === 'navigate') {
    const home = new URL('./', self.registration.scope).pathname;
    if (url.pathname === home || url.pathname === home + 'index.html') e.respondWith(fresh(new Request(home), 'index.html'));
    return;
  }
  if (url.pathname.endsWith('/firebase-config.js')) return e.respondWith(fresh(e.request, 'firebase-config.js'));
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request)).then((r) => r || fetch(e.request)));
});
