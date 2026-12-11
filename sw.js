/* لَمّة — يخلي الألعاب تشتغل بدون إنترنت (اللعب أونلاين يحتاج اتصال طبعًا) */
const CACHE = 'lamma-v6';
const V = '?v=6';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest',
  'css/style.css', 'css/games.css', 'css/online.css',
  'js/core.js', 'js/data.js', 'js/live.js', 'js/app.js',
  'js/games/quiz.js', 'js/games/outsider.js', 'js/games/math.js',
  'js/games/uno.js', 'js/games/jakaroo.js', 'js/games/xo.js',
  'js/games/piano.js', 'js/games/draw.js', 'js/games/memory.js',
  'js/games/balloons.js', 'js/games/simon.js', 'js/games/scramble.js',
  'js/online/room.js', 'js/online/o-outsider.js', 'js/online/o-quiz.js', 'js/online/o-uno.js',
  'js/online/o-jakaroo.js', 'js/online/o-math.js', 'js/online/o-xo.js'
].map((f) => (/\.(css|js)$/.test(f) ? f + V : f)).concat(['icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png']);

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

  /* الصفحة نفسها: من الشبكة أولًا عشان التحديثات توصل فورًا، ومن الكاش إذا ما فيه نت */
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put('index.html', copy));
      return res;
    }).catch(() => caches.match('index.html')));
    return;
  }

  /* باقي الملفات: من الشبكة أولًا، وإذا تأخرت ٣ ثواني أو ما فيه نت نرجع للكاش */
  e.respondWith(new Promise((resolve) => {
    let done = false;
    const fromCache = () => caches.match(req).then((hit) => hit || null);
    const timer = setTimeout(() => fromCache().then((hit) => { if (hit && !done) { done = true; resolve(hit); } }), 3000);
    fetch(req).then((res) => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      clearTimeout(timer);
      if (!done) { done = true; resolve(res); }
    }).catch(() => fromCache().then((hit) => { clearTimeout(timer); if (!done) { done = true; resolve(hit || Response.error()); } }));
  }));
});
