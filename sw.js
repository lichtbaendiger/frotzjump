// Einfacher Offline-Cache, damit das Spiel nach dem ersten Laden auch ohne Netz läuft.
const CACHE = 'frotzjump-v2';
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'js/font.js', 'js/sprites.js', 'js/audio.js', 'js/levels.js', 'js/game.js',
  'icons/icon-192.png', 'icons/icon-512.png'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // Netz zuerst (immer die neueste Version), bei Offline aus dem Cache
  e.respondWith(
    fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request))
  );
});
