const CACHE_NAME = 'cassavascan-v11';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/tfjs_wasm/tfjs-backend-wasm.wasm',
  '/tfjs_wasm/tfjs-backend-wasm-simd.wasm',
  '/tfjs_wasm/tfjs-backend-wasm-threaded-simd.wasm',
  '/tfjs_model/labels.txt',
  '/tfjs_model/tfjs_model/model.json',
  '/tfjs_model/tfjs_model/group1-shard1of3.bin',
  '/tfjs_model/tfjs_model/group1-shard2of3.bin',
  '/tfjs_model/tfjs_model/group1-shard3of3.bin',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  // No-op: used as a wake-up/ping channel from the client.
  if (event?.data?.type === 'PING') return;
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Always bypass cache for API calls.
  if (url.pathname.startsWith('/api/')) return;

  // Never cache Vite-built assets aggressively; they change between builds and can cause stale JS
  // that "locks in" old bugs. Prefer network-first here.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(() => caches.match(request))
    );
    return;
  }

  // SPA navigation: network-first, fallback to cached shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/', copy));
          return response;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  // Model files: cache-first for offline usage.
  if (url.pathname.startsWith('/tfjs_model/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        });
      })
    );
    return;
  }

  // Default: stale-while-revalidate (fast, but updates in background).
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => cached || caches.match('/'));

      return cached || networkFetch;
    })
  );
});
