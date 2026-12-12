/* echoes · 离线缓存
   改版本号会让所有旧缓存失效，重新拉一次 */
const CACHE = 'zika-v3.0.10';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icon.svg',
  './assets/css/style.css',
  './assets/js/data.js',
  './assets/js/store.js',
  './assets/js/imgstore.js',
  './assets/js/shell.js',
  './assets/js/ui.js',
  './assets/js/chat.js',
  './assets/js/library.js',
  './assets/js/letters.js',
  './assets/js/calls.js',
  './assets/js/tools.js',
  './assets/js/moments.js',
  './assets/js/home.js',
  './assets/js/album.js',
  './assets/js/capsule.js',
  './assets/js/settings.js',
  './assets/js/app.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== 'echoes-img-v1').map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  // 页面导航：先走网络，断了就用缓存
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // 图片仓库：只从 Cache Storage 取，不联网
  if (req.url.indexOf('/img/') !== -1) {
    e.respondWith(caches.match(req).then((r) => r || fetch(req)));
    return;
  }

  // 静态资源：先给缓存，同时后台更新
  e.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});


self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if ('focus' in c) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./#chat');
    })
  );
});
