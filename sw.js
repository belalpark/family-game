/* لَمّة — يخلي الألعاب تشتغل بدون إنترنت */
const CACHE = 'lamma-v1';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest',
  'css/style.css?v=1', 'css/games.css?v=1',
  'js/core.js?v=1', 'js/data.js?v=1', 'js/app.js?v=1',
  'js/games/quiz.js?v=1', 'js/games/outsider.js?v=1', 'js/games/math.js?v=1',
  'js/games/uno.js?v=1', 'js/games/jakaroo.js?v=1', 'js/games/xo.js?v=1',
  'js/games/piano.js?v=1', 'js/games/draw.js?v=1', 'js/games/memory.js?v=1',
  'js/games/balloons.js?v=1', 'js/games/simon.js?v=1', 'js/games/scramble.js?v=1',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== location.origin && !isFont) return;
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => hit || caches.match('index.html'));
      return hit || net;
    })
  );
});
