const CACHE = 'masa-v105';
const FILES = ['./', 'index.html', 'styles.css', 'data.js', 'config.js', 'cloud.js', 'body-data.js', 'body.js', 'app.js', 'manifest.json', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'img/body-front.webp', 'img/body-back.webp', 'img/body-front-s.webp', 'img/body-back-s.webp'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || /\/(rest|auth)\/v1\//.test(e.request.url)) return;   // запросы к облаку не кэшируем
  e.respondWith(fetch(e.request, {cache: 'no-cache'}).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)).catch(() => {}); } return r; })   // в кэш — только успешные ответы
    .catch(() => caches.match(e.request).then(m => m || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined))));
});
