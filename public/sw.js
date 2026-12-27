// Offline support. The build fills in the version and file list below (see vite.config.ts).
const VERSION = 'pasado-__BUILD__';
const FILES = __FILES__;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Only this app's old caches: other apps may share the origin (GitHub Pages).
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pasado-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Cache first, and never written at runtime: one version's files always belong together.
// A new deploy changes this file, which installs a new worker with a new cache.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(cache => cache.match(e.request, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
