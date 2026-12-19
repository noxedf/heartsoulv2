// Unified static shell. Authentication and Firestore requests are never cached.
const CACHE_NAME = 'heartsoul-universos-v4::' + self.registration.scope;
const APP_SHELL = [
  './css/theme.css',
  './js/theme-palette.js',
  './js/theme.js',
  './',
  './index.html',
  './login.html',
  './biblioteca.html',
  './shared/hub.css',
  './shared/hub.js',
  './shared/portal.css',
  './shared/portal-plus.css',
  './shared/portal-fx.js',
  './shinigamis-hollows/fonts/shippori-mincho-latin-500-normal.woff2',
  './shinigamis-hollows/fonts/shippori-mincho-latin-700-normal.woff2',
  './shinigamis-hollows/fonts/hanken-grotesk-latin-400-normal.woff2',
  './shinigamis-hollows/fonts/hanken-grotesk-latin-500-normal.woff2',
  './shinigamis-hollows/fonts/hanken-grotesk-latin-600-normal.woff2',
  './shared/library.js',
  './shared/library-index.json',
  './shared/register.js',
  './minhas-fichas.html',
  './ficha-editor.html',
  './ficha-view.html',
  './master.html',
  './mesa.html',
  './dados.html',
  './livro-de-regras.html',
  './regras.json',
  './patch-notes.html',
  './patch-notes.json',
  './perfil.html',
  './offline.html',
  './css/style.css',
  './css/icons.css',
  './css/ui-icons.css',
  './js/ui-icons.js',
  './css/polish.css',
  './css/site.css',
  './css/ficha.css',
  './css/color.css',
  './css/midnight.css',
  './css/topbar.css',
  './css/atlas.css',
  './css/experience.css',
  './css/animations.css',
  './js/animations.js',
  './js/login.js',
  './js/editor-experience.js',
  './js/race-art.js',
  './js/sheet-media.js',
  './css/ficha-icons.css',
  './js/icons.js',
  './manifest.json',
  './assets/icon-192.png',
  './assets/icon-512.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names
    .filter(name => name.startsWith('heartsoul-universos-') && name.endsWith('::' + self.registration.scope) && name !== CACHE_NAME)
    .map(name => caches.delete(name)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url), scope = new URL(self.registration.scope);
  if (event.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(event.request);
      if (response.ok) event.waitUntil(cache.put(event.request, response.clone()).catch(() => {}));
      return response;
    } catch {
      const cached = await cache.match(event.request);
      if (cached) return cached;
      if (event.request.mode === 'navigate') {
        const fallback = await cache.match(new URL('offline.html', scope));
        if (fallback) return fallback;
      }
      return Response.error();
    }
  })());
});
