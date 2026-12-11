/* Kahyon Çalışma Masası · sürüm ve kök yol.
   Bu dosyayı sw.js de importScripts ile yükler: yalnız CM.SURUM değişince bütün önbellek yenilenir.
   Yeni yayında SURUM'u değiştirmek yeter. */
(function (g) {
  'use strict';
  var CM = g.CM = g.CM || {};
  CM.SURUM = 'cm-2026.12.11-11';          // önbellek adı
  CM.AG_ONCE = true;                     // sw.js 'önce ağ' çalışır: sayfa her açılışta yayındaki son hâlle gelir (06-10)
  CM.SURUM_AD = CM.SURUM.replace(/^cm-/, ''); // ekranda görünen sürüm adı
  // Açılışta gerekmeyen ekran stilleri ilk boyamayı bekletmesin (index.html: media="print" data-gec); betik çalışınca hepsi açılır.
  if (g.document) { try { [].forEach.call(g.document.querySelectorAll('link[data-gec]'), function (l) { l.media = 'all'; }); } catch (e) { /* yok say */ } }
  // CM.KOK: calisma/ klasörünün tam adresi (sonu "/"). veli/ ve ogretmen/ sayfalarında da doğru çıkar,
  // çünkü bu betiğin kendi adresinden hesaplanır (…/calisma/js/cekirdek/surum.js → …/calisma/).
  if (g.document && g.document.currentScript && g.document.currentScript.src) {
    try { CM.KOK = new URL('../../', g.document.currentScript.src).href; } catch (e) { CM.KOK = './'; }
  } else if (!CM.KOK) {
    CM.KOK = './';
  }
  // Küçük olay yolu (ekranlar arası haber): CM.olay.dinle('gun', fn) · CM.olay.yay('gun', veri)
  var dinleyen = {};
  CM.olay = {
    dinle: function (ad, fn) {
      (dinleyen[ad] = dinleyen[ad] || []).push(fn);
      return function () { var L = dinleyen[ad] || [], i = L.indexOf(fn); if (i >= 0) L.splice(i, 1); };
    },
    yay: function (ad, veri) {
      (dinleyen[ad] || []).slice().forEach(function (fn) { try { fn(veri); } catch (e) { if (g.console) console.error(e); } });
    }
  };
})(self);
