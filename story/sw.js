// Bump version on deploy to invalidate old caches
const CACHE = 'you-are-a-weight-v11';
const CORE = [
  './',
  './index.html',
  './style.css',
  './sequence.css',
  './story.js',
  './model.js',
  './lib.js',
  './scenes/graph.js',
  './scenes/minimap.js',
  './scenes/story-views.js',
  './scenes/sketch.js',
  './emergence-worklet.js',
  './banner.png',
  './banner.svg',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Only handle same-origin requests; let analytics + CDN imports pass through.
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req).then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
