const V = '20261202-212157';
const CACHE = 'tienen-' + V;
const ASSETS = ['./', 'index.html', 'style.css?v=' + V, 'js/main.js?v=' + V, 'js/world.js', 'js/audio.js', 'js/input.js', 'js/roster.js', 'vendor/three.module.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png',
  'snd/juich.mp3', 'snd/oeh.mp3', 'snd/b1.mp3', 'snd/b2.mp3', 'snd/b3.mp3', 'snd/b4.mp3', 'snd/b5.mp3', 'snd/au.mp3', 'fonts/fonts.css', 'fonts/lilita-one-400-lat.woff2', 'fonts/lilita-one-400-ext.woff2', 'fonts/nunito-700-lat.woff2', 'fonts/nunito-700-ext.woff2', 'img/street.jpg', 'img/roster/fenna.jpg', 'img/roster/fenna-sm.jpg', 'img/roster/memo.jpg', 'img/roster/memo-sm.jpg', 'img/roster/sanne.jpg', 'img/roster/sanne-sm.jpg', 'img/roster/jayden.jpg', 'img/roster/jayden-sm.jpg', 'img/roster/naomi.jpg', 'img/roster/naomi-sm.jpg', 'img/roster/pepijn.jpg', 'img/roster/pepijn-sm.jpg', 'img/roster/amira.jpg', 'img/roster/amira-sm.jpg'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => {})); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // HTML altijd eerst van het netwerk (zodat updates direct binnenkomen)
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(ca => ca.put('index.html', c)); return r; }).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); } return res; })));
});
