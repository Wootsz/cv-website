// Lets the app open without a connection. Online, it always uses the latest
// files; the copies kept here are for when the network fails or is very slow.
const CACHE = 'notes-4';
const FILES = [
  '/notes/', '/notes/boot.js', '/notes/app.js', '/notes/store.js', '/notes/markdown.js', '/notes/text.js', '/notes/zip.js',
  '/notes/wishlist.js', '/notes/wish.js', '/notes/todo.js', '/notes/films.js', '/notes/film.js', '/notes/ui.js', '/notes/tmdb.svg',
  '/notes/notes.css', '/notes/icon.svg', '/notes/manifest.webmanifest',
  '/css/styles.css?v=2', '/css/themes.css?v=2', '/js/site.js?v=2', '/js/themes.js?v=2',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(names => Promise.all(names.filter(n => n.startsWith('notes-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function answer(event, key) {
  const cache = await caches.open(CACHE);
  const network = fetch(event.request).then(async res => {
    // Not a redirect or an error page, e.g. from hotel wifi.
    if (res.ok && !res.redirected && res.type === 'basic') await cache.put(key, res.clone());
    return res;
  });
  event.waitUntil(network.catch(() => {}));
  const slow = new Promise(resolve => setTimeout(resolve, 2500));
  const res = await Promise.race([network.catch(() => null), slow]);
  if (res && res.status < 500) return res;
  return await cache.match(key) || network;
}

self.addEventListener('fetch', event => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  const key = url.pathname + url.search;
  if (FILES.includes(key)) event.respondWith(answer(event, key));
  else if (request.mode === 'navigate' && url.pathname === '/notes/') event.respondWith(answer(event, '/notes/'));
});
