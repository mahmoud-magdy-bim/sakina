var V = 'sakina-v4';
var FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'adhan.min.js', 'azkar.json', 'azkar2.json', 'tf-index.json', 'pages.json', 'quran.json', 'Amiri-Regular.ttf', 'Amiri-Bold.ttf', 'AmiriQuran.ttf', 'icons-icon-192.png', 'icons-icon-512.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(function (r) { return r || fetch(e.request).then(function (res) { var cp = res.clone(); caches.open(V).then(function (c) { c.put(e.request, cp); }); return res; }); }));
});
