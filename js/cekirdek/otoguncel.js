/* Kahyon Çalışma Masası · otomatik güncelleme (12.12).
   Masa açıkken yeni sürüm yayınlanınca kullanıcı "yenile" demeden kendiliğinden güncellenir; hiçbir düğme gösterilmez.
   Denetim: sekme görünürken 30 dk'da bir ve en az 10 dk gizli kaldıktan sonra görünür olunca service worker güncellenir;
   ayrıca js/cekirdek/surum.js önbelleksiz (no-store) okunup CM.SURUM ile karşılaştırılır. Fark varsa GÜVENLİ ANDA sayfa yenilenir:
   çalışan sayaç/odak oturumu yok, açık pencere ya da diyalog yok, odak bir yazı alanında değil, internet var. Uygun an gelene kadar 20 sn'de bir bakılır.
   Döngü olmaz: yenileme anı sessionStorage'a yazılır, 60 sn içinde ikinci kez yenilenmez (yazılamıyorsa hiç yenilenmez). Adres (#…) korunur.
   Kayıtlar IndexedDB'dedir; yalnız sayfa yenilenir. Yenilemeden sonra 3 sn'lik küçük bildirim: "Masa güncellendi." */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(window.location.protocol)) return;
  var ANAHTAR = 'cm-oto-yenileme', BILDIR = 'cm-oto-bildir';
  var ARALIK = 30 * 60000, GIZLI_EN_AZ = 10 * 60000, BEKLE = 20000;
  var vardi = !!navigator.serviceWorker.controller;
  var bekleyen = null, gizlendi = null, sonDenetim = Date.now(), yenileniyor = false;

  function cevrimici() { return navigator.onLine !== false; }
  function yazanAlan() {
    var a = document.activeElement;
    if (!a || a === document.body) return false;
    var t = (a.tagName || '').toLowerCase();
    return t === 'input' || t === 'textarea' || t === 'select' || a.isContentEditable === true;
  }
  function sayacCaliyor() {
    try { var s = CM.veri && CM.veri.al ? CM.veri.al('sayac', null) : null; if (s && s.t0) return true; } catch (e) { /* yok say */ }
    try { if (document.body.classList.contains('odak-acik') || document.querySelector('.odak-kap')) return true; } catch (e) { /* yok say */ }
    return false;
  }
  function pencereAcik() {
    try { if (CM.ui && CM.ui.pencereAcik && CM.ui.pencereAcik()) return true; } catch (e) { /* yok say */ }
    return !!document.querySelector('dialog[open], [role="dialog"], [aria-modal="true"]');
  }
  function guvenli() { return cevrimici() && !yenileniyor && !sayacCaliyor() && !pencereAcik() && !yazanAlan(); }

  function yenile() {
    var once = 0;
    try { once = +window.sessionStorage.getItem(ANAHTAR) || 0; } catch (e) { return; }      // yazılamıyorsa döngü riski: yenileme yok
    if (Date.now() - once < 60000) return;
    try { window.sessionStorage.setItem(ANAHTAR, String(Date.now())); window.sessionStorage.setItem(BILDIR, '1'); } catch (e) { return; }
    yenileniyor = true;
    window.location.reload();                                                                // adres (hash) aynen korunur
  }
  function bekle() {
    if (bekleyen) return;
    function dene() { if (guvenli()) { clearInterval(bekleyen); yenile(); } }
    bekleyen = setInterval(dene, BEKLE);
    dene();
  }
  /* Yayındaki surum.js'i ağdan, önbelleksiz oku; sayfanın sürümünden farklıysa yenilemeyi sıraya al. */
  function surumBak() {
    if (!cevrimici() || !CM.KOK || !CM.SURUM) return Promise.resolve();
    return fetch(CM.KOK + 'js/cekirdek/surum.js', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      var m = /CM\.SURUM\s*=\s*'([^']+)'/.exec(t || '');
      if (m && m[1] !== CM.SURUM) bekle();
    }).catch(function () { /* ağ yok: sessiz */ });
  }
  function denetle() {
    if (!cevrimici() || document.hidden || yenileniyor) return Promise.resolve();
    sonDenetim = Date.now();
    return navigator.serviceWorker.getRegistration(CM.KOK).then(function (k) { return k ? k.update() : null; }).catch(function () { }).then(surumBak);
  }

  setInterval(function () { if (!document.hidden && Date.now() - sonDenetim >= ARALIK) denetle(); }, 60000);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { gizlendi = Date.now(); return; }
    if (gizlendi && Date.now() - gizlendi >= GIZLI_EN_AZ) denetle();
    gizlendi = null;
  });
  navigator.serviceWorker.addEventListener('controllerchange', function () { if (vardi) surumBak(); });

  /* Yenilemeden hemen sonra tek küçük bildirim. */
  var haber = null; try { haber = window.sessionStorage.getItem(BILDIR); window.sessionStorage.removeItem(BILDIR); } catch (e) { /* yok say */ }
  if (haber) {
    var goster = function () { if (CM.ui && CM.ui.bildir) CM.ui.bildir('Masa güncellendi.', { sure: 3000 }); };
    if (CM.olay && CM.olay.dinle) { var kaldir = CM.olay.dinle('acilis-bitti', function () { if (kaldir) kaldir(); setTimeout(goster, 300); }); }
    else setTimeout(goster, 4000);
  }
  CM.otoGuncel = { denetle: denetle };
})();
