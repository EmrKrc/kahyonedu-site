/* Kahyon Çalışma Masası · bağlı cihazlar listesi (13.12).
   Her cihaz kendini 'cihazlar' kaydına yazar: {[cihaz kimliği]: {ad, tur, ilk, son}}. Kayıt diğer kayıtlar gibi kilitli taşınır;
   her cihaz yalnız kendi satırını yazdığı için çakışmaz. Yalnız kaba bilgi: cihaz türü, işletim sistemi, tarayıcı (tam tarayıcı kimliği yok).
   Cihazlarım kartı "N cihaz bağlı" listesini buradan çizer. Kod yenilenince ya da bağlantı kapanınca liste yalnız bu cihaza iner. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var V = CM.veri;
  if (!V || !V.al || !V.koy) return;
  var ANAHTAR = 'cihazlar', KIMLIK = 'cm2_cihaz_kimlik', TAZE = 6 * 3600 * 1000;

  function kimlik() {
    var k = null;
    try { k = localStorage.getItem(KIMLIK); } catch (e) { /* yok say */ }
    if (!k) {
      var a = new Uint8Array(8); (window.crypto || {}).getRandomValues ? window.crypto.getRandomValues(a) : a.forEach(function (x, i) { a[i] = Math.random() * 256; });
      k = 'c' + [].map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      try { localStorage.setItem(KIMLIK, k); } catch (e) { /* yok say */ }
    }
    return k;
  }
  function ua() { return String((navigator && navigator.userAgent) || ''); }
  function tur() {
    var s = ua(), dok = (navigator.maxTouchPoints || 0) > 1;
    if (/iPad|Tablet/i.test(s) || (/Macintosh/.test(s) && dok)) return 'tablet';
    if (/Android/i.test(s)) return /Mobile/i.test(s) ? 'telefon' : 'tablet';
    if (/iPhone|iPod|Mobile/i.test(s)) return 'telefon';
    return 'bilgisayar';
  }
  function sistem() {
    var s = ua(), dok = (navigator.maxTouchPoints || 0) > 1;
    if (/iPhone|iPod/.test(s)) return 'iPhone';
    if (/iPad/.test(s) || (/Macintosh/.test(s) && dok)) return 'iPad';
    if (/Android/i.test(s)) return 'Android';
    if (/Windows/i.test(s)) return 'Windows';
    if (/CrOS/.test(s)) return 'Chromebook';
    if (/Macintosh|Mac OS/i.test(s)) return 'Mac';
    if (/Linux/i.test(s)) return 'Linux';
    return '';
  }
  function tarayici() {
    var s = ua();
    if (/\bEdg(?:e|A|iOS)?\//.test(s)) return 'Edge';
    if (/\bOPR\//.test(s)) return 'Opera';
    if (/SamsungBrowser\//.test(s)) return 'Samsung Internet';
    if (/\b(?:Firefox|FxiOS)\//.test(s)) return 'Firefox';
    if (/\b(?:Chrome|CriOS)\//.test(s)) return 'Chrome';
    if (/Safari/.test(s)) return 'Safari';
    return '';
  }
  function anaEkran() {
    try { if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true; } catch (e) { /* yok say */ }
    return navigator.standalone === true;
  }
  function ad() {
    var t = tur(), si = sistem(), ta = tarayici();
    var bas = si === 'iPhone' || si === 'iPad' ? si : (si ? si + ' ' : '') + t;
    return bas + (anaEkran() ? ' · ana ekrandaki uygulama' : (ta ? ' · ' + ta : ''));
  }
  function kayit() { var m = V.al(ANAHTAR, {}); return m && typeof m === 'object' ? m : {}; }
  function bagli() { return !!(CM.esitle && CM.esitle.durum && CM.esitle.durum().acik); }

  /* Bu cihazın satırını yazar (bağlıyken; adı değiştiyse ya da 6 saatte bir) */
  function kaydet(zorla) {
    if (!bagli() && !zorla) return;
    var m = kayit(), id = kimlik(), b = m[id], simdi = Date.now(), a = ad();
    if (!zorla && b && b.ad === a && b.tur === tur() && simdi - (b.son || 0) < TAZE) return;
    var y = Object.assign({}, m); y[id] = { ad: a, tur: tur(), ilk: (b && b.ilk) || simdi, son: simdi };
    V.koy(ANAHTAR, y);
  }
  /* Kod yenilenince / bağlantı kapanınca: liste yalnız bu cihaz */
  function sifirla() {
    var id = kimlik(), y = {}; y[id] = { ad: ad(), tur: tur(), ilk: Date.now(), son: Date.now() };
    V.koy(ANAHTAR, y);
  }
  function cikar(id) { if (id === kimlik()) return; var y = Object.assign({}, kayit()); delete y[id]; V.koy(ANAHTAR, y); }
  /* [{id, ad, tur, son, bu}] — bu cihaz başta, sonra en son açılan */
  function liste() {
    var m = kayit(), id = kimlik();
    if (bagli() && !m[id]) { m = Object.assign({}, m); m[id] = { ad: ad(), tur: tur(), son: Date.now() }; }
    return Object.keys(m).filter(function (k) { return m[k] && typeof m[k] === 'object'; }).map(function (k) {
      return { id: k, ad: String(m[k].ad || 'Cihaz').slice(0, 60), tur: m[k].tur || 'bilgisayar', son: +m[k].son || 0, bu: k === id };
    }).sort(function (a, b) { return (b.bu - a.bu) || (b.son - a.son); });
  }

  if (CM.olay && CM.olay.dinle) CM.olay.dinle('esitle-durum', function () { setTimeout(function () { kaydet(false); }, 1500); });
  if (V.hazirla) V.hazirla().then(function () { setTimeout(function () { kaydet(false); }, 3000); }, function () { });
  CM.cihazlar = { liste: liste, kaydet: kaydet, sifirla: sifirla, cikar: cikar, kimlik: kimlik, ad: ad, tur: tur };
})();
