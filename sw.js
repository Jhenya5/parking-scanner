const CACHE = 'parking-shell-v15';
const SHELL = [
  './', 'index.html', 'styles.css', 'app.js', 'app.webmanifest',
  'src/plate.js', 'src/data.js', 'src/match.js', 'src/store.js', 'src/api.js', 'src/endpoint.js', 'src/sheeturl.js', 'src/flow.js', 'src/render.js', 'src/problems.js', 'src/ocr.js', 'src/image.js',
  'vendor/tesseract.esm.min.js', 'vendor/worker.min.js',
  'vendor/tesseract-core-lstm.wasm.js', 'vendor/tesseract-core-simd-lstm.wasm.js', 'vendor/eng.traineddata.gz',
  'icons/app-192.png', 'icons/app-512.png', 'icons/app-maskable-512.png', 'icons/app-apple-180.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/resident/')) return; // the residents' page is not part of the council app
  // The page, manifest and icons are fetched fresh when online (so install and icon changes
  // are never stale); everything else is stale-while-revalidate. Cache is the offline fallback.
  const freshFirst = e.request.mode === 'navigate' || /[.]webmanifest$|[/]icons[/]/.test(url.pathname);
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      const net = fetch(e.request, freshFirst ? { cache: 'no-cache' } : undefined)
        .then((res) => { if (res.ok) cache.put(e.request, res.clone()); return res; })
        .catch(() => hit);
      return freshFirst ? net : hit || net;
    }),
  );
});
