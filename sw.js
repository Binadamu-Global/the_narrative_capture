/* Basic service worker for offline shell */
const CACHE_NAME = 'narrative-cache-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './css/tailwind.css',
  './css/styles.css',
  './css/fonts.css',
  './js/main.js',
  './js/dom.js',
  './js/state.js',
  './js/translations.js',
  './js/i18n.js',
  './js/utils.js',
  './js/recorder.js',
  './fonts/roboto-400.woff2',
  './fonts/poppins-600.woff2',
  './fonts/playfairdisplay-600.woff2',
  './img/logo-wide-300.webp',
  './img/logo-wide.webp'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  // Network-first for HTML to get updates; cache-first for other static assets
  if (request.mode === 'navigate' || (request.destination === 'document')) {
    e.respondWith(
  fetch(request).then(res => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(request, copy));
        return res;
  }).catch(() => caches.match(request).then(r => r || caches.match('./index.html')))
    );
  } else if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(request).then(cached => cached || fetch(request).then(res => {
        if (res.ok && ['style','script','image','font'].includes(request.destination)) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(request, copy));
        }
        return res;
      }))
    );
  }
});
