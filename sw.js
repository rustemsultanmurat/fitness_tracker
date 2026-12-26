const CACHE = 'masa-v168';
const FILES = ['./', 'index.html', 'styles.css', 'data.js', 'config.js', 'cloud.js', 'body-data.js', 'body-data-f.js', 'body.js', 'app.js', 'manifest.json', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'img/body-front.webp', 'img/body-back.webp', 'img/body-front-s.webp', 'img/body-back-s.webp', 'img/body-f-front.webp', 'img/body-f-back.webp', 'img/body-f-front-s.webp', 'img/body-f-back-s.webp'];
// при установке новой версии берём файлы мимо HTTP-кэша браузера (GitHub Pages отдаёт их с max-age=10 мин): иначе рядом с новым кодом
// могла остаться старая картинка тела, и подсветка мышц «съезжала»
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, {cache: 'reload'}))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
// Картинки схем тела (img/) не меняются без смены версии кэша — берём сразу из кэша, без обращения к сети (быстро и в слабой сети).
// Остальное — сначала сеть (чтобы после обновления сразу была новая версия), но если сеть отвечает дольше 1,5 с — показываем из кэша, а свежее докачивается в фоне.
const SLOW = 1500;
const keep = (req, r) => { if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)).catch(() => {}); } return r; };
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || /\/(rest|auth)\/v1\//.test(req.url)) return;   // запросы к облаку не кэшируем
  if (new URL(req.url).pathname.includes('/img/')) {
    e.respondWith(caches.match(req).then(m => m || fetch(req, {cache: 'reload'}).then(r => keep(req, r))));
    return;
  }
  e.respondWith(new Promise(resolve => {
    let done = false;
    const give = (r) => { if (!done && r) { done = true; resolve(r); } };
    const timer = setTimeout(() => caches.match(req).then(give), SLOW);
    fetch(req, {cache: 'no-cache'}).then(r => { clearTimeout(timer); keep(req, r); give(r); })
      .catch(() => { clearTimeout(timer); caches.match(req).then(m => m || (req.mode === 'navigate' ? caches.match('index.html') : undefined)).then(m => give(m || Response.error())); });
  }));
});
