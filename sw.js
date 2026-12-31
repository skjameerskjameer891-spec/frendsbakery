const CACHE = 'friends-bakery-v27';
const ASSETS = ['./', './index.html', './404.html', './css/style.css', './css/front.css', './images/friends-bakery-hero.jpg', './images/bakery-celebration.jpg', './images/bakery-fresh.jpg', './js/app.js', './js/branch-access.js', './js/nav-shim.js', './js/front-page.js', './js/drawer.js', './js/india-clock.js', './js/clean-start.js', './js/site-fixes.js', './js/loyalty.js', './js/cross-device-sync.js', './js/delete-fix.js', './js/stable-product.js', './js/product-repair.js', './js/config.js', './manifest.webmanifest'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request).then(response => response || caches.match('./index.html'))));
});
