var V = 'sakina-v25';
var FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'adhan.min.js', 'azkar.json', 'azkar2.json', 'tf-index.json', 'th-index.json', 'pages.json', 'quran.json', 'stories.json', 'Amiri-Regular.ttf', 'Amiri-Bold.ttf', 'AmiriQuran.ttf', 'icons-icon-192.png', 'icons-icon-512.png'];
var FRESH = /(\.html|\.css|\/app\.js|\.webmanifest|azkar2?\.json|pages\.json|tf-index\.json)$|\/$/;
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    return Promise.all(FILES.map(function (f) { return fetch(f, { cache: 'reload' }).then(function (r) { if (r.ok) return c.put(f, r); }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V && k !== 'sakina-pages'; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var q = e.request; if (q.method !== 'GET') return;
  var u = new URL(q.url);
  if (u.hostname === 'cdn.jsdelivr.net' && u.pathname.indexOf('/quran-svg@') > -1) {
    e.respondWith(caches.open('sakina-pages').then(function (c) { return c.match(q).then(function (r) { return r || fetch(q).then(function (res) { if (res.ok) c.put(q, res.clone()); return res; }); }); }));
    return;
  }
  if (u.origin !== location.origin) return;
  if (q.mode === 'navigate' || FRESH.test(u.pathname)) {
    e.respondWith(fetch(q, { cache: 'no-cache' }).then(function (res) { if (res.ok) { var cp = res.clone(); caches.open(V).then(function (c) { c.put(q, cp); }); } return res; }).catch(function () { return caches.match(q).then(function (r) { return r || caches.match('index.html'); }); }));
    return;
  }
  e.respondWith(caches.match(q).then(function (r) { return r || fetch(q).then(function (res) { if (res.ok) { var cp = res.clone(); caches.open(V).then(function (c) { c.put(q, cp); }); } return res; }); }));
});
