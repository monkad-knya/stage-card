// Keeps the whole card on the phone so it opens without a network. Raise V whenever any file changes.
const V = 'card-1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'assets/stage.webp', 'assets/figure.webp', 'assets/eyes.webp',
  'assets/petals.webp', 'assets/stage.woff2', 'assets/lime.woff2', 'assets/icon-180.png', 'assets/icon-192.png', 'assets/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('card-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
