/* Masadayım · örnek masa kipi (madde 13, 20.12). index.html'in İLK betiğidir ve `defer` almaz: başka hiçbir kod çalışmadan önce
   ?ornek=kpss, ?ornek=yks ya da ?ornek=lgs adresinde tarayıcının bütün saklama ve gönderme kapılarını bu sekme için geçici bellekle değiştirir:
     localStorage · sessionStorage · indexedDB · sekmeler arası kanal · bildirim · masa sunucusuna istek · sendBeacon · kalıcı depolama isteği · önbelleğe kayıt.
   Böylece hangi dosya ne yazarsa yazsın cihazdaki gerçek kayda, sunucuya ya da başka sekmeye ulaşamaz; sayfa kapanınca her şey gider.
   Kapılardan biri değiştirilemezse örnek masa AÇILMAZ, sayfa normal adrese döner. Örnek kayıtlar: js/ogrenci/ornekmasa.js (yalnız bu kipte iner). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {}, m = /[?&]ornek(?:=([a-z]*))?(?:&|$)/.exec(window.location.search || '');
  if (!m) return;
  var gercekOturum = null; try { gercekOturum = window.sessionStorage; } catch (e) { /* kapalı */ }
  function Depo(ilk) { this._ = Object.create(null); for (var k in ilk) this._[k] = String(ilk[k]); }
  Depo.prototype = {
    getItem: function (k) { k = String(k); return k in this._ ? this._[k] : null; }, setItem: function (k, v) { this._[String(k)] = String(v); },
    removeItem: function (k) { delete this._[String(k)]; }, clear: function () { this._ = Object.create(null); },
    key: function (i) { return Object.keys(this._)[i] || null; }, get length() { return Object.keys(this._).length; }
  };
  function koy(nesne, ad, deger) { Object.defineProperty(nesne, ad, { configurable: true, writable: true, value: deger }); if (nesne[ad] !== deger) throw new Error(ad); }
  function bos() { }
  try {
    koy(window, 'localStorage', new Depo({ cm2_karsilama_cihaz: '1' }));
    koy(window, 'sessionStorage', new Depo({ 'cm-tanitim-oturum': '1' }));
    koy(window, 'indexedDB', undefined);
    if ('BroadcastChannel' in window) koy(window, 'BroadcastChannel', undefined), delete window.BroadcastChannel;
    if ('BroadcastChannel' in window) koy(window, 'BroadcastChannel', function () { this.postMessage = this.close = this.addEventListener = this.removeEventListener = bos; });
    /* Kod "'Notification' in window" diye baktığı için ad tümüyle kaldırılır; kaldırılamazsa hep "engelli" diyen boş karşılık konur. */
    ['Notification', 'PushManager'].forEach(function (a) { if (!(a in window)) return; koy(window, a, undefined); delete window[a]; if (a in window) koy(window, a, { permission: 'denied', requestPermission: function () { return Promise.resolve('denied'); } }); });
    if (window.fetch) {
      var gercekIste = window.fetch.bind(window), koken = window.location.origin;
      koy(window, 'fetch', function (istek, sec) {
        var a = new URL(istek && istek.url ? istek.url : String(istek), window.location.href), y = String((sec && sec.method) || (istek && istek.method) || 'GET').toUpperCase();
        return a.origin === koken && y === 'GET' ? gercekIste(istek, sec) : Promise.reject(new TypeError('ornek'));
      });
    }
    koy(window, 'XMLHttpRequest', undefined);
    try { koy(navigator, 'sendBeacon', function () { return false; }); } catch (e) { if (navigator.sendBeacon) throw e; }
    if (navigator.storage && navigator.storage.persist) { try { koy(navigator.storage, 'persist', function () { return Promise.resolve(false); }); } catch (e) { /* izin isteği kayıt değildir */ } }
    if (window.caches) {   // okuma serbest (internetsiz açılış); yazma, silme yok
      var kasa = window.caches, salt = function (c) { return { match: c.match.bind(c), matchAll: c.matchAll.bind(c), keys: c.keys.bind(c), put: function () { return Promise.resolve(); }, add: function () { return Promise.resolve(); }, addAll: function () { return Promise.resolve(); }, delete: function () { return Promise.resolve(false); } }; };
      koy(window, 'caches', { match: kasa.match.bind(kasa), has: kasa.has.bind(kasa), keys: kasa.keys.bind(kasa), delete: function () { return Promise.resolve(false); },
        open: function (ad) { return kasa.has(ad).then(function (v) { return v ? kasa.open(ad).then(salt) : { match: function () { return Promise.resolve(undefined); }, keys: function () { return Promise.resolve([]); }, put: function () { return Promise.resolve(); }, add: function () { return Promise.resolve(); }, delete: function () { return Promise.resolve(false); } }; }); } });
    }
  } catch (hata) { window.location.replace(window.location.pathname); return; }
  CM.ornekKip = m[1] === 'yks' || m[1] === 'lgs' ? m[1] : 'kpss';
  /* "Kendi masamı kur": gerçek oturuma yalnız "tanıtımı geçti" işareti konur (tanıtımdaki "Masama geç" ile aynı), sonra normal adres açılır. */
  CM.ornekCik = function () { try { if (gercekOturum) gercekOturum.setItem('cm-tanitim-oturum', '1'); } catch (e) { /* yok say */ } window.location.href = window.location.pathname; };
  document.documentElement.setAttribute('data-ornek', CM.ornekKip);
})();
