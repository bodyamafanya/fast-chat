/* Service worker «Быстрого чата».
 * Кэширует оболочку и статику. Запросы к API не кэшируются.
 * Регистрируется только по HTTPS или на localhost.
 */

const CACHE = 'fast-chat-v10';
const ROOT = new URL('./', self.location).href;
const SHELL = [
  ROOT,
  new URL('./manifest.webmanifest', self.location).href,
  new URL('./favicon.svg', self.location).href,
  new URL('./icons/icon-192.png', self.location).href,
  new URL('./icons/icon-512.png', self.location).href,
  new URL('./icons/apple-touch-icon.png', self.location).href,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(ROOT, copy));
          return response;
        })
        .catch(() => caches.match(ROOT)),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});

