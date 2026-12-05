/* Kahyon Çalışma Masası · service worker
   Önbellek adı sürümden gelir (js/cekirdek/surum.js → CM.SURUM). Yeni yayında yalnız surum.js değişir;
   tarayıcı sw.js'i ve importScripts ile gelen surum.js'i her denetimde bayt bayt karşılaştırır.
   Strateji: gezinme ve statik dosyalar "önce önbellek + arkada güncelle"; veri/ilanlar.json "önce ağ".
   Yalnız aynı kaynaktan (same-origin) GET istekleri önbelleğe alınır. skipWaiting yalnız kullanıcı "Yenile"ye basınca. */
importScripts('js/cekirdek/surum.js');

var ONBELLEK = self.CM.SURUM;
var ON_EK = 'cm-';

/* calisma/ altındaki bütün dosyalar (göreli yol). Yeni dosya eklenince bu listeye de eklenir.
   Eksik dosya kurulumu bozmaz: tek tek eklenir, hata yutulur. */
var DOSYALAR = [
  './',
  'manifest.webmanifest',
  'css/masa.css',
  'css/acilis.css',
  'css/ekran-takip.css',
  'css/ekran-gidisat.css',
  'css/ekran-paylas.css',
  'css/ekran-ilan.css',
  'css/veli.css',
  'css/ogretmen.css',
  'js/ogrenci/destek.js',
  'js/ogrenci/takvim.js',
  'veli/',
  'ogretmen/',
  'js/veli/veli.js',
  'js/ogretmen/ogretmen.js',
  'js/cekirdek/surum.js',
  'js/cekirdek/veri.js',
  'js/cekirdek/paylasim.js',
  'js/cekirdek/sinav.js',
  'js/cekirdek/arayuz.js',
  'js/cekirdek/qr.js',
  'js/ogrenci/kabuk.js',
  'js/ogrenci/acilis.js',
  'js/ogrenci/soz.js',
  'js/ogrenci/ilkgun.js',
  'js/ogrenci/bugun.js',
  'js/ogrenci/plan.js',
  'js/ogrenci/konu.js',
  'js/ogrenci/tekrar.js',
  'js/ogrenci/test.js',
  'js/ogrenci/analiz.js',
  'js/ogrenci/deneme.js',
  'js/ogrenci/hedef.js',
  'js/ogrenci/video.js',
  'js/ogrenci/notlar.js',
  'js/ogrenci/rozet.js',
  'js/ogrenci/odev.js',
  'js/ogrenci/ilan.js',
  'js/ogrenci/cikmis.js',
  'js/ogrenci/paylas.js',
  'js/ogrenci/ayarlar.js',
  'js/veli/veli.js',
  'js/ogretmen/ogretmen.js',
  'veli/',
  'ogretmen/',
  'veri/sinavlar.json',
  'veri/konular.json',
  'veri/sozler.json',
  'veri/sorular.json',
  'veri/ilanlar.json',
  '../kahyon-k-180.png',
  '../kahyon-k-512.png',
  '../kahyon-favicon.svg'
];

function kendiKaynagi(adres) { return adres.origin === self.location.origin; }
function saklanir(yanit) { return yanit && yanit.ok && yanit.type === 'basic'; }

self.addEventListener('install', function (olay) {
  olay.waitUntil(caches.open(ONBELLEK).then(function (kasa) {
    return Promise.all(DOSYALAR.map(function (yol) {
      var adres = new URL(yol, self.registration.scope).href;
      return fetch(new Request(adres, { cache: 'reload', credentials: 'same-origin' })).then(function (yanit) {
        if (saklanir(yanit)) return kasa.put(adres, yanit);
      }).catch(function () { /* eksik ya da çevrimdışı: kurulumu bozma */ });
    }));
  }));
});

self.addEventListener('activate', function (olay) {
  olay.waitUntil(caches.keys().then(function (adlar) {
    return Promise.all(adlar.map(function (ad) {
      if (ad.indexOf(ON_EK) === 0 && ad !== ONBELLEK) return caches.delete(ad);
    }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (olay) {
  if (olay.data && olay.data.tur === 'atla') self.skipWaiting();
});

function agdanAlSakla(istek, kasaAnahtari) {
  return fetch(istek).then(function (yanit) {
    if (saklanir(yanit)) {
      var kopya = yanit.clone();
      caches.open(ONBELLEK).then(function (kasa) { return kasa.put(kasaAnahtari || istek, kopya); }).catch(function () { });
    }
    return yanit;
  });
}

self.addEventListener('fetch', function (olay) {
  var istek = olay.request;
  if (istek.method !== 'GET') return;
  var adres = new URL(istek.url);
  if (!kendiKaynagi(adres)) return;                       // dış kaynak: dokunma, önbelleğe alma
  var kapsam = new URL(self.registration.scope).pathname;
  var kapsamda = adres.pathname.indexOf(kapsam) === 0;
  var simge = /\/kahyon-[a-z0-9-]+\.(png|svg|ico)$/.test(adres.pathname);
  if (!kapsamda && !simge) return;

  // İlanlar: önce ağ (güncel olsun), ağ yoksa önbellek
  if (/\/veri\/ilanlar\.json$/.test(adres.pathname)) {
    olay.respondWith(agdanAlSakla(istek).catch(function () {
      return caches.match(istek, { ignoreSearch: true }).then(function (y) { return y || Response.error(); });
    }));
    return;
  }

  // Gezinme: sayfanın kendisi (sorgu dizgesi yok sayılır); statik dosyalar: önce önbellek + arkada güncelle
  var anahtar = istek.mode === 'navigate' ? adres.origin + adres.pathname : istek;
  olay.respondWith(caches.open(ONBELLEK).then(function (kasa) {
    return kasa.match(anahtar, { ignoreSearch: true }).then(function (onbellekteki) {
      var agdan = agdanAlSakla(istek, anahtar);
      if (onbellekteki) { olay.waitUntil(agdan.catch(function () { })); return onbellekteki; }
      return agdan.catch(function () {
        if (istek.mode === 'navigate') return kasa.match(new URL('./', self.registration.scope).href).then(function (y) { return y || Response.error(); });
        return Response.error();
      });
    });
  }));
});
