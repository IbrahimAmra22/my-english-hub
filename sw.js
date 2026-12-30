/* Service Worker: يخزّن ملفات التطبيق للعمل بدون إنترنت.
   غيّر رقم CACHE عند نشر أي تحديث جديد حتى يتجدد التخزين تلقائيًا. */
const CACHE = 'my-english-hub-v2';
const FILES = [
  './',
  'index.html',
  'manifest.json',
  'css/style.css',
  'js/icons.js',
  'js/i18n.js',
  'js/store.js',
  'js/ui.js',
  'js/app.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Stale-while-revalidate للسرعة مع التحديث في الخلفية
  event.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req).then(res => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, clone));
        }
        return res;
      }).catch(() => cached || (req.mode === 'navigate' ? caches.match('index.html') : undefined));

      return cached || network;
    })
  );
});
