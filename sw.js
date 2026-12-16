// Кэш для работы без интернета. При каждом обновлении игры меняй номер версии.
const VERSION = 'v0.3.3';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'cards.js', 'card.js', 'card.css', 'parchment.webp', 'fonts/ruslan-display-cyrillic-400-normal.woff2', 'fonts/ruslan-display-latin-400-normal.woff2', 'fonts/cormorant-cyrillic-700-normal.woff2', 'fonts/cormorant-latin-700-normal.woff2', 'manifest.json', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  // все 127 портретов (≈2,3 МБ) сохраняются сразу — потом открываются мгновенно и без интернета
  const PORTRAITS = Array.from({ length: 127 }, (_, i) => 'p/' + String(i + 1).padStart(3, '0') + '.webp');
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES).then(() => c.addAll(PORTRAITS).catch(() => {}))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))));
  self.clients.claim();
});

// Сначала сеть (чтобы обновления приходили сразу), без сети — из кэша.
self.addEventListener('fetch', e => {
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(r => {
      const copy = r.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request))
  );
});
