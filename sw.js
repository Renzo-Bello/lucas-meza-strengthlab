'use strict';
// Abre la app sin conexión en el gimnasio. Siempre pide primero la versión de la red,
// así la pauta publicada por Renzo llega igual que sin el service worker.
const CACHE = 'strengthlab-lucas-v1';
const NETWORK_TIMEOUT = 4000;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const response = await fetch('./', {cache: 'no-cache'});
    if (!response.ok) return;
    const html = await response.clone().text();
    await cache.put('./', response);
    // Guarda los archivos que carga index.html: estilos, scripts, manifiesto e íconos.
    const files = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map(match => match[1]);
    await Promise.allSettled([...new Set(files)].filter(file => !file.endsWith('.ics')).map(file => cache.add(file)));
  })());
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('strengthlab-lucas-') && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // El panel del entrenador comprueba la publicación con cache: 'no-store'.
  if (request.cache === 'no-store' || request.cache === 'reload') return;
  // Safari abre los calendarios por su cuenta.
  if (url.pathname.endsWith('.ics')) return;
  event.respondWith(networkFirst(event));
});

// La página principal se guarda con una sola clave, la abra Lucas como «./» o como «index.html».
function cacheKey(request) {
  const url = new URL(request.url);
  const home = new URL('./', self.registration.scope);
  if (request.mode === 'navigate' && (url.pathname === home.pathname || url.pathname === home.pathname + 'index.html')) {
    return './';
  }
  return request;
}

async function networkFirst(event) {
  const {request} = event;
  const key = cacheKey(request);
  const cache = await caches.open(CACHE);
  const network = fetch(request).then(response => {
    if (response.ok && response.type === 'basic') {
      const copy = response.clone();
      event.waitUntil(cache.put(key, copy));
    }
    return response;
  });
  event.waitUntil(network.then(() => {}, () => {}));
  try {
    return await Promise.race([
      network,
      new Promise((_resolve, reject) => setTimeout(() => reject(Error('timeout')), NETWORK_TIMEOUT)),
    ]);
  } catch {
    const cached = await cache.match(key);
    return cached || network;
  }
}
