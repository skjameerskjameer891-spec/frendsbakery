const CACHE = 'friends-bakery-v53';
const ASSETS = ['./', './index.html', './404.html', './css/style.css', './css/front.css', './images/friends-bakery-hero.jpg', './images/bakery-celebration.jpg', './images/bakery-fresh.jpg', './js/app.js', './js/dialogs.js', './js/branch-access.js', './js/clean-start.js', './js/safe.js', './js/site-fixes.js', './js/loyalty.js', './js/cross-device-sync.js', './js/drawer.js', './js/front-page.js', './js/delete-fix.js', './js/stable-product.js', './js/config.js', './manifest.webmanifest'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request, { ignoreSearch: true }).then(response => {
    if (response) return response;
    return event.request.mode === 'navigate' ? caches.match('./index.html') : Response.error();
  })));
});
