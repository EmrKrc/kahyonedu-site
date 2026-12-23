/* Masadayım · hata bildirimi (23.12). Masa açıldıktan sonra kendi dosyalarımızdan birinde hata olursa sunucuya yalnız dört şey gider:
     s  masanın sürüm numarası · e  açık ekranın kodu · h  hatanın adı ("TypeError" gibi) · y  "dosya.js:satır"
   Hata iletisi, yığın, adres, kayıt, ad GİTMEZ: ileti ve yığın öğrencinin yazdığı bir sözü taşıyabilir. Yığından yalnız en üstteki dosya adı ve satır okunur.
   Sınır: bir oturumda en çok 3; aynı hata aynı yerde bir kez. Çevrimdışıyken atılır, saklanmaz. "Günlük isimsiz sayım" kapalıysa, ayar daha okunamadıysa (sayim.js izin()) ve örnek masada hiç gitmez.
   Açılamayan masanın bekçisi ayrıdır (bekci.js). Veli ve öğretmen sayfasında yoktur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var EN_COK = 3, AD = 'cm-hata', acildi = false, giden = [];
  try { giden = JSON.parse(window.sessionStorage.getItem(AD) || '[]'); if (!Array.isArray(giden)) giden = []; } catch (e) { giden = []; }

  /* Yalnız masanın kendi dosyaları (js/… altında, bizim adlandırmamızla); tarayıcı eklentisi ve başka köken → '' */
  function yer(adres, satir) {
    adres = String(adres || '');
    var m = adres.indexOf(window.location.origin + '/') === 0 ? /\/([a-z0-9]{2,24})\.js(?:[?#].*)?$/.exec(adres) : null;
    return m && satir > 0 && satir < 100000 ? m[1] + '.js:' + satir : '';
  }
  function yigindan(e) {
    var y = String((e && e.stack) || ''), ileti = String((e && e.message) || ''), i = ileti ? y.indexOf(ileti) : -1;
    if (i >= 0) y = y.slice(i + ileti.length);                                       // iletinin içindeki adres dosya sanılmasın
    var m = /([a-z][a-z-]*:\/\/[^\s()]+?):(\d+)(?::\d+)?(?=[\s)]|$)/i.exec(y);
    return m ? yer(m[1], +m[2]) : '';
  }
  function adi(e) { var a = String((e && e.name) || ''); return /^[A-Z][A-Za-z]{2,40}$/.test(a) && /(Error|Exception)$/.test(a) ? a : 'Error'; }
  function gonder(h, y) {
    var S = CM.sayim, k = h + ' ' + y, e;
    if (!y || giden.length >= EN_COK || giden.indexOf(k) >= 0 || CM.ornekKip || !S || !S.izin()) return;
    giden.push(k);
    try { window.sessionStorage.setItem(AD, JSON.stringify(giden)); } catch (x) { /* yalnız bu sayfada sayılır */ }
    e = String((CM.ekran && CM.ekran.aktif && CM.ekran.aktif()) || '');
    S.iste('hata', { s: CM.SURUM, e: e, h: h, y: y }).then(null, function () { /* sessiz: hata bildirimi masayı yormaz */ });
  }
  function dene(fn) { try { fn(); } catch (e) { /* hata bildirimi hata üretmez */ } }

  window.addEventListener('error', function (o) { if (acildi) dene(function () { gonder(adi(o.error), yer(o.filename, o.lineno)); }); });
  window.addEventListener('unhandledrejection', function (o) { if (acildi) dene(function () { gonder(adi(o.reason), yigindan(o.reason)); }); });
  if (CM.olay) CM.olay.dinle('ekran', function () { acildi = true; });   // ilk ekran çizildi: masa açık
  /* Ekran çizilirken yakalanan hata pencereye düşmez; kabuk.js "Bu ekran açılamadı" derken buraya da söyler. */
  CM.hataBildir = function (e) { dene(function () { gonder(adi(e), yigindan(e)); }); };
})();
