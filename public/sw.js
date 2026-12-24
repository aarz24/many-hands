// Lets the app open without signal. Group data never goes in here: the app keeps
// that itself, and deletes it when someone leaves.
const CACHE = 'many-hands-1';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add('/')).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('message', ({ data }) => {
  if (Array.isArray(data?.keep)) void caches.open(CACHE).then((cache) => cache.addAll(data.keep));
});

const keep = (key, response) => {
  if (response.ok) { const copy = response.clone(); void caches.open(CACHE).then((cache) => cache.put(key, copy)); }
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin || /^\/(api|_)\//.test(pathname)) return;
  if (request.mode === 'navigate') {
    // Every address is the same page, so one copy serves them all.
    event.respondWith(fetch(request).then((response) => keep('/', response)).catch(() => caches.match('/')));
  } else if (/^\/(_expo|assets)\//.test(pathname)) {
    // These names change whenever their contents do.
    event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request).then((response) => keep(request, response))));
  } else {
    event.respondWith(fetch(request).then((response) => keep(request, response)).catch(() => caches.match(request)));
  }
});
