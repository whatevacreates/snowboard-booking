// Minimal service worker: makes the app installable and opens the shell offline.
// Data always comes live from Firebase.
const CACHE = 'terminy-v3';
const SHELL = ['./', 'index.html', 'css/admin.css', 'js/app.js', 'js/config.js', 'img/w.webp', 'img/wojtek.webp', 'img/valley.webp', 'img/valley-s.webp', 'fonts/SCHABO-Condensed.otf', 'fonts/HKGroteskWide-Medium.otf', 'icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Network first for our own files, cache as fallback. Everything else passes through.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request)),
  );
});
