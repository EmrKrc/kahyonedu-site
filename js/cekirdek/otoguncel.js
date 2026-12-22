/* Kahyon Çalışma Masası · otomatik güncelleme (12.12).
   Masa açıkken yeni sürüm yayınlanınca kullanıcı "yenile" demeden kendiliğinden güncellenir; hiçbir düğme gösterilmez.
   Denetim: sekme görünürken 30 dk'da bir ve en az 10 dk gizli kaldıktan sonra görünür olunca service worker güncellenir;
   ayrıca js/cekirdek/surum.js önbelleksiz (no-store) okunup CM.SURUM ile karşılaştırılır. Fark varsa GÜVENLİ ANDA sayfa yenilenir:
   çalışan sayaç/odak oturumu yok, açık pencere ya da diyalog yok, odak bir yazı alanında değil, internet var. Uygun an gelene kadar 20 sn'de bir bakılır.
   Döngü olmaz: yenileme anı sessionStorage'a yazılır, 60 sn içinde ikinci kez yenilenmez (yazılamıyorsa hiç yenilenmez). Adres (#…) korunur.
   Kayıtlar IndexedDB'dedir; yalnız sayfa yenilenir. Yenilemeden sonra 3 sn'lik küçük bildirim: "Masa güncellendi."
   22.12: veli ve öğretmen sayfası da aynı dosyayı kullanır (yoksa açık kalan eski sekme yeni kayıt düzeltmelerini hiç almıyordu).
   Orada ayrıca kaydedilmemiş iş varsa (açılmış ama kaydedilmemiş özet, sınıf bekleyen özet, örnek gezisi) CM.otoEngel() true döner ve yenilenmez. */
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
    if (a.closest && a.closest('.ek-kilit')) return !!a.value;      // kilit ekranındaki boş şifre alanı engel değil; yazmaya başladıysa beklenir
    var t = (a.tagName || '').toLowerCase();
    return t === 'input' || t === 'textarea' || t === 'select' || a.isContentEditable === true;
  }
  /* Yazılmış ama henüz kaydedilmemiş metin (odak başka yere geçmiş olsa da) varken yenilenmez. Kaydedince ekran yeniden çizilir ya da alan boşalır. */
  var yazilan = [];
  document.addEventListener('input', function (o) {
    var a = o.target, t = a && (a.tagName || '').toLowerCase();
    if (!a || !(t === 'textarea' || a.isContentEditable === true || (t === 'input' && !/^(checkbox|radio|range|color|file|button|submit|search)$/.test(a.type)))) return;
    if (a.closest && a.closest('.ek-kilit')) return;
    if (yazilan.indexOf(a) < 0) yazilan.push(a);
  }, true);
  function kaydedilmemisYazi() {
    yazilan = yazilan.filter(function (a) { return a.isConnected !== false; });
    return yazilan.some(function (a) { return !!(a.isContentEditable === true ? a.textContent : a.value); });
  }
  /* Diske yazılamamış kayıt yalnız bellekteyse (cihaz dolu) hiçbir sayfa kendiliğinden yenilenmez: yenilenirse o kayıt gider. */
  function sayfaMesgul() { try { return !!(CM.veri && CM.veri.sonHata) || yalnizBellekte() || !!(CM.otoEngel && CM.otoEngel()); } catch (e) { return true; } }
  /* Kayıt deposu hiç açılamadıysa (gizli pencere, o an meşgul depo) yazma hatası oluşmaz ama yazılan her şey yalnız bellektedir: kayıt varken sayfa kendiliğinden
     yenilenmez; kişi yedek alabilir, isterse kendisi yeniler. Bellek boşsa yenilenir (depo belki açılır). Örnek masadaki uydurma kayıtlar sayılmaz. */
  function yalnizBellekte() {
    var V = CM.veri; if (!V || V.kalici !== false || CM.ornekKip) return false;
    return V.adlar().length > 0 || (V.ic('ogrSablonlar') || []).length > 0;              // öğretmenin kendi şablonları iç kayıttadır, adlar() vermez
  }
  /* Veli/öğretmen ekran kilidi açık bir penceredir ama altında iş yoksa yenilemek güvenlidir: yenilenince kilit yine gelir. */
  function kilitEkrani(e) { return !!(e && e.classList && e.classList.contains('ek-kilit')); }
  function sayacCaliyor() {
    try { var s = CM.veri && CM.veri.al ? CM.veri.al('sayac', null) : null; if (s && s.t0) return true; } catch (e) { /* yok say */ }
    try { if (document.body.classList.contains('odak-acik') || document.querySelector('.odak-kap')) return true; } catch (e) { /* yok say */ }
    return false;
  }
  function pencereAcik() {
    try { if (CM.ui && CM.ui.pencereAcik && CM.ui.pencereAcik()) return true; } catch (e) { /* yok say */ }
    /* Karşılama (ana sayfa) katmanı da role=dialog'dur ama içinde yazılmış bir şey yoksa yenilemek güvenlidir: yalnız ana sayfada bekleyen telefon eski sürümde takılı kalmasın. */
    var L = document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"]');
    for (var i = 0; i < L.length; i++) {
      if (kilitEkrani(L[i])) continue;
      if (L[i].id === 'karsilama') { var dolu = false, G = L[i].querySelectorAll('input,textarea'); for (var j = 0; j < G.length; j++) if (G[j].value) dolu = true; if (!dolu) continue; }
      return true;
    }
    return false;
  }
  /* Cihazlar arası eşitleme bir gönderim ya da birleştirme yaparken sayfa yenilenmez (CM.esitle.mesgul). */
  function esitleSuruyor() { try { return !!(CM.esitle && CM.esitle.mesgul && CM.esitle.mesgul()); } catch (e) { return false; } }
  function guvenli() { return cevrimici() && !yenileniyor && !sayacCaliyor() && !pencereAcik() && !yazanAlan() && !kaydedilmemisYazi() && !sayfaMesgul() && !esitleSuruyor(); }

  function yenile() {
    var once = 0;
    try { once = +window.sessionStorage.getItem(ANAHTAR) || 0; } catch (e) { return; }      // yazılamıyorsa döngü riski: yenileme yok
    if (Date.now() - once < 60000) return;
    try { window.sessionStorage.setItem(ANAHTAR, String(Date.now())); window.sessionStorage.setItem(BILDIR, '1'); window.sessionStorage.setItem('cm-oto-sessiz', '1'); } catch (e) { return; }
    yenileniyor = true;
    /* Tarayıcının HTTP önbelleği (service worker yoksa ya da henüz kurulmadıysa) eski dosyaları vermesin diye
       sayfanın kendi dosyaları önce ağdan tazelenir, sonra yenilenir (13.12: tazelemeden yenilenen sayfa eski sürümü açıyordu). */
    var adresler = [window.location.pathname || CM.KOK || '/'];
    [].forEach.call(document.querySelectorAll('script[src],link[rel="stylesheet"][href]'), function (e) {
      var u = e.getAttribute('src') || e.getAttribute('href');
      try { var t = new URL(u, window.location.href); if (t.origin === window.location.origin) adresler.push(t.pathname + t.search); } catch (x) { /* yok say */ }
    });
    var bitti = false;
    function git() { if (bitti) return; bitti = true; window.location.reload(); }               // adres (hash) aynen korunur
    setTimeout(git, 8000);
    Promise.all(adresler.map(function (u) { return fetch(u, { cache: 'reload', credentials: 'same-origin' }).catch(function () { }); })).then(git, git);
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
      if (!m || m[1] === CM.SURUM) return;
      var denendi = ''; try { denendi = window.sessionStorage.getItem(ANAHTAR + '-surum') || ''; } catch (e) { return; }
      if (denendi === m[1]) return;                                                       // bu sürüm için bu oturumda zaten denendi: döngü yok
      try { window.sessionStorage.setItem(ANAHTAR + '-surum', m[1]); } catch (e) { return; }
      bekle();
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
    var goster = function () { if (CM.ui && CM.ui.bildir) CM.ui.bildir(/\/(veli|ogretmen)(\/|$)/.test(window.location.pathname) ? 'Sayfa güncellendi.' : 'Masa güncellendi.', { sure: 3000 }); };
    if (CM.olay && CM.olay.dinle) { var kaldir = CM.olay.dinle('acilis-bitti', function () { if (kaldir) kaldir(); setTimeout(goster, 300); }); }
    else setTimeout(goster, 4000);
  }
  CM.otoGuncel = { denetle: denetle, _guvenli: guvenli };
})();
