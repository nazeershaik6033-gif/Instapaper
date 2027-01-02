/* Evolve PWA service worker — offline app shell + runtime caching */
/* redeploy trigger: retry Pages deploy after a transient GitHub Pages failure */
const CACHE = 'instapaper-shell-v253';
/* big libraries fetched on demand (the PDF reader) live in their own cache so app updates don't re-download them */
const LIB_CACHE = 'insta-libs-v1';
const SHELL = ['./', './index.html', './skins.js', './app.js', './shields.js', './social.js', './insights.js', './edition.js', './browser.js', './books.js', './ocr.js', './routine-social.js', './routine-tabs.js', './feeddeck.js', './trending.js', './trend-widget.js', './home-widgets.js', './favorites.js', './home-topics.js', './paper-shorts.js', './trend-all.js', './front-page.js', './watch.js', './manifest.json', './icon-180.png', './icon-192.png', './icon-512.png', './logo-mark.svg',
  './newspaper.html', './newspaper.js', './newspaper.manifest.json',
  'https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js'];
const RUNTIME_HOSTS = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      /* cache: 'reload' skips the phone's web cache, so a new version never caches old files */
      .then(c => Promise.allSettled(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  /* old app shells go; downloaded ad-block lists (insta-filters-*) outlive app updates */
  e.waitUntil(
    caches.keys()
      /* also kept: today's newspaper saved on the phone (insta-day-*: e-paper pages, full stories; paper-shorts.js clears old days) */
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== LIB_CACHE && !k.startsWith('insta-filters') && !k.startsWith('insta-day-')).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function staleWhileRevalidate(req, navFallback) {
  const c = await caches.open(CACHE);
  const cached = await c.match(req, { ignoreSearch: navFallback });
  /* always check the server for a newer file (a navigation request can't take options, so use its URL) */
  const net = fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' }).then(res => {
    if (res && res.ok) c.put(req, res.clone()).catch(() => {});
    return res;
  }).catch(() => null);
  if (cached) { net.catch(() => {}); return cached; }
  const fresh = await net;
  if (fresh) return fresh;
  if (navFallback) {
    const shell = await c.match('./index.html');
    if (shell) return shell;
  }
  return Response.error();
}

async function cacheFirst(req) {
  const c = await caches.open(/\/pdf\.js\/|tesseract|@tesseract\.js-data|html2canvas|jspdf/.test(req.url) ? LIB_CACHE : CACHE);
  const cached = await c.match(req);
  if (cached) return cached;
  try {
    const res = await fetch(req);
    if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    return Response.error();
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin === location.origin) {
    e.respondWith(staleWhileRevalidate(req, req.mode === 'navigate'));
  } else if (RUNTIME_HOSTS.includes(url.hostname)) {
    e.respondWith(cacheFirst(req));
  } else if (url.hostname.endsWith('.cloudfront.net')) {
    /* e-paper page pictures: the copy saved on the phone (insta-day-*) when there is one, else the network */
    e.respondWith(caches.match(req.url, { ignoreVary: true }).then(r => r || fetch(req)).catch(() => fetch(req)));
  }
  /* everything else (article download proxies etc.) goes straight to the network */
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
