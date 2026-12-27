// Offline support. The build fills in the version and file list below (see vite.config.ts).
const VERSION = 'pasado-__BUILD__';
const FILES = __FILES__;
const DATA = 'pasado-data'; // the video and podcast lists, which change every day

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Only this app's old caches: other apps may share the origin (GitHub Pages).
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pasado-') && k !== VERSION && k !== DATA).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Cache first, and never written at runtime: one version's files always belong together.
// A new deploy changes this file, which installs a new worker with a new cache.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // The daily lists come from the network; the last copy is kept for when there is none.
  if (/\/(videos|podcasts)\.json$/.test(new URL(e.request.url).pathname)) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
      if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(DATA).then(c => c.put(e.request, copy))); }
      return r;
    }).catch(() => caches.open(DATA).then(c => c.match(e.request)).then(hit => hit || Response.error())));
    return;
  }
  e.respondWith(caches.open(VERSION).then(cache => cache.match(e.request, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
