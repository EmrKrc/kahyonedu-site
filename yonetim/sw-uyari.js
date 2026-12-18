/* Kahyon Masa · yönetim uyarı service worker'ı (yalnız /yonetim/ kapsamı; masanın kök sw.js'ine dokunmaz).
   Yüksüz Web Push: sunucu içerik göndermez, kurucunun oturumu bu worker'da olmadığı için bildirim metni sabit ve geneldir.
   Dokununca /yonetim/ açılır; hangi uyarıların beklediği panel açılınca Genel bakış'ın üstünde görünür. Önbellek ve fetch yok. */
'use strict';
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('push', function (e) {
  e.waitUntil(self.registration.showNotification('Masadayım Yönetim', {
    body: 'Masadayım: panelde bakman gereken bir şey var',
    icon: '/yonetim/simge-192.png',
    badge: '/yonetim/simge-192.png',
    tag: 'km-yonetim-uyari',
    renotify: true,
    data: { git: '/yonetim/' }
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (L) {
    for (var i = 0; i < L.length; i++) {
      if (L[i].url.indexOf('/yonetim/') >= 0 && 'focus' in L[i]) return L[i].focus();
    }
    return self.clients.openWindow('/yonetim/');
  }));
});
