/* Kahyon Çalışma Masası · otomatik güncelleme (12.12).
   Masa açıkken yeni sürüm yayınlanınca kullanıcı "yenile" demeden kendiliğinden güncellenir; hiçbir düğme gösterilmez.
   Denetim: sekme görünürken 30 dk'da bir ve en az 10 dk gizli kaldıktan sonra görünür olunca service worker güncellenir;
   ayrıca js/cekirdek/surum.js önbelleksiz (no-store) okunup CM.SURUM ile karşılaştırılır. Fark varsa GÜVENLİ ANDA sayfa yenilenir:
   çalışan sayaç/odak oturumu yok, açık pencere ya da diyalog yok, odak bir yazı alanında değil, internet var. Uygun an gelene kadar 20 sn'de bir bakılır.
   22.12 (aşağı inerken sayfa kendiliğinden yenileniyordu): güvenli olması YETMEZ, kişi o an sayfayı kullanmıyor olmalı. Yalnız üç anda yenilenir:
   (1) başka uygulamadan/sekmeden en az 5 dk sonra dönüldüğü an, daha hiç dokunulmamışken (şifreli masa da bu sürede kilitlenir); (2) sayfaya 10 dk hiç dokunulmamışsa;
   (3) kodu sonradan inen bir ekran ilk kez açılırken (kabuk.js, CM.otoGuncel.simdi). Kaydırma yeri korunur. Yeni sürüm tam inmeden yenilenmez.
   Şifreyle açılan masada ve kilidi açık veli/öğretmen ekranında (2) çalışmaz: kilit süresi baştan başlamasın; kilit gelince sayfa zaten yeni sürümle açılır.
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
  var YER = 'cm-oto-yer', DONUS_EN_AZ = 5 * 60000, DONUS_AN = 1500, DURGUN = 10 * 60000;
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
  CM.yarimYazi = kaydedilmemisYazi;      // öbür sekmeden değişiklik gelince ekranı yenileyenler de bakar (kabuk.js, veli.js, ogretmen.js, esitle.js)
  /* Ekranda duran, belki henüz kaydedilmemiş seçim (çip, onay kutusu, açılır liste): öğe ekrandan kalkana kadar yenilenmez. Kaydedince ya da
     başka ekrana geçince öğe kalkar. En çok 12 saat beklenir; yoksa hiç kapatılmayan sayfa eski sürümde kalırdı. */
  var secilen = [];
  function secimGor(e) {
    /* Yalnız ekranın ve pencerelerin içindekiler: üst çubuktaki sesli okuma düğmesi ya da tanıtım çipleri güncellemeyi bekletmez. */
    if (!e || e.closest('#karsilama') || !e.closest('#ekranKap,#vlKap,#ogrKap,dialog,[role="dialog"]')) return;
    secilen = secilen.filter(function (x) { return x.e !== e && x.e.isConnected !== false; }); secilen.push({ e: e, t: Date.now() });
  }
  document.addEventListener('click', function (o) { var a = o.target; secimGor(a && a.closest ? a.closest('[aria-pressed],[aria-checked],input[type="checkbox"],input[type="radio"]') : null); }, true);
  document.addEventListener('change', function (o) { var a = o.target; if (a && (a.tagName || '').toLowerCase() === 'select') secimGor(a); }, true);
  function secimVar() {
    secilen = secilen.filter(function (x) { return x.e.isConnected !== false && Date.now() - x.t < 12 * 3600000; });
    return secilen.length > 0;
  }
  /* Telefonun dosya/fotoğraf seçicisi sayfayı gizler: seçim dönüp kaydedilene kadar yenilenmez (vazgeçildiği bildirilmezse 10 dk). */
  var seciciSonu = 0;
  function seciciMi(o) { var a = o.target; return !!a && (a.tagName || '').toLowerCase() === 'input' && a.type === 'file'; }
  document.addEventListener('click', function (o) { if (seciciMi(o)) seciciSonu = Date.now() + 10 * 60000; }, true);
  ['change', 'cancel'].forEach(function (t) { document.addEventListener(t, function (o) { if (seciciMi(o)) seciciSonu = Date.now() + 60000; }, true); });
  /* Örnek masa gezilirken yenilenmez (veli ve öğretmen örneğindeki kural): denenenler sıfırlanmasın. Yalnız kodu sonradan inen ekran açılırken yenilenir (26.12):
     yoksa yeni ekran eski çekirdekle açılıyor, düğmesi çalışmıyordu.
     Diske yazılamamış kayıt yalnız bellekteyse (cihaz dolu) hiçbir sayfa kendiliğinden yenilenmez: yenilenirse o kayıt gider. */
  function sayfaMesgul(yeniEkran) { try { if (CM.ornekKip) return !yeniEkran; return !!(CM.veri && CM.veri.sonHata) || yalnizBellekte() || !!(CM.otoEngel && CM.otoEngel()); } catch (e) { return true; } }
  /* Cihazın deposu hiç açılamadıysa (gizli pencere, tarayıcı engeli) yazılan her şey yalnız bu sayfadadır; yenilenirse gider. Kişi kendisi yenileyebilir ya da yedek alabilir. */
  function yalnizBellekte() { var V = CM.veri; return !!V && V.kalici === false && (V.adlar().length > 0 || (V.ic('ogrSablonlar') || []).length > 0); }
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
  function esitleSuruyor() { try { return !!(CM.esitle && CM.esitle.mesgul && CM.esitle.mesgul()) || !!(CM.esitleRol && CM.esitleRol.mesgul && CM.esitleRol.mesgul()); } catch (e) { return false; } }
  /* "Bize yaz" ya da pano gönderimi sürüyor, gönderilemeyen bir yazı bellekte duruyor (pencere kapalı olabilir): yenilenirse yazı ve sonuç yok olur. Yazının süresi dolunca ya da uygulamadan çıkılınca biter. */
  function gonderimSuruyor() { try { return !!(CM.sorun && CM.sorun.mesgul && CM.sorun.mesgul()); } catch (e) { return false; } }
  /* Video, ses dosyası ya da sesli okuma çalıyor; tam ekran açık: kişi dokunmasa da sayfayı kullanıyordur. (Çantanın ses kaydı: canta.js › CM.otoEngel.) */
  function izliyor() {
    var a = document.activeElement;
    if (a && (a.tagName || '').toLowerCase() === 'iframe') return true;
    if (document.fullscreenElement || Date.now() - (+CM.videoOynuyorZaman || 0) < 60000) return true;
    try { if (window.speechSynthesis && window.speechSynthesis.speaking) return true; } catch (e) { /* yok say */ }
    return [].some.call(document.querySelectorAll('video,audio'), function (m) { return !m.paused && !m.ended; });
  }
  /* Kişinin sayfaya son dokunduğu an. Kaydırma, fare, parmak ve tuş sayılır. */
  var sonDokunus = Date.now(), donus = 0, donusOncesi = 0;
  ['pointerdown', 'pointermove', 'touchstart', 'touchmove', 'wheel', 'keydown', 'scroll'].forEach(function (t) {
    window.addEventListener(t, function () { sonDokunus = Date.now(); }, { capture: true, passive: true });
  });
  function kilitSuresiIsler() {
    try { if (CM.kisi && CM.veri.kisi.var() && CM.veri.kisi.aktif()) return true; } catch (e) { /* yok say */ }
    return false;
  }
  function kilitAcik() { try { return !!(CM.ekranKilitAcik && CM.ekranKilitAcik()); } catch (e) { return true; } }
  /* Kişi şu an sayfayı kullanmıyor mu? */
  function uygunAn() {
    if (document.hidden || izliyor() || kilitAcik()) return false;
    var su = Date.now();
    if (donus && su - donus <= DONUS_AN && donusOncesi >= DONUS_EN_AZ && sonDokunus < donus) return true;
    return !kilitSuresiIsler() && su - sonDokunus >= DURGUN;
  }
  function guvenli(yeniEkran) { return cevrimici() && !yenileniyor && !sayacCaliyor() && !pencereAcik() && !yazanAlan() && !kaydedilmemisYazi() && !secimVar() && Date.now() >= seciciSonu && !sayfaMesgul(yeniEkran === true) && !esitleSuruyor() && !gonderimSuruyor(); }

  var bekleyenSurum = '';
  /* Okunan yerin adı: adres + tanıtım açık mı (tanıtım ile masa aynı adrestedir). */
  function yerAdi() { return window.location.pathname + window.location.hash + (document.getElementById && document.getElementById('karsilama') ? '|tanitim' : ''); }
  /* Yeniler; yenileme başladıysa true. zorunluAn: çağıran yer uygun anı kendi seçti (yeni ekran açılırken). */
  function yenile(zorunluAn) {
    var once = 0;
    try { once = +window.sessionStorage.getItem(ANAHTAR) || 0; } catch (e) { return false; }      // yazılamıyorsa döngü riski: yenileme yok
    if (Date.now() - once < 60000) return false;
    function git() {
      try {
        window.sessionStorage.setItem(ANAHTAR, String(Date.now())); window.sessionStorage.setItem(BILDIR, '1'); window.sessionStorage.setItem('cm-oto-sessiz', '1');
        window.sessionStorage.setItem(ANAHTAR + '-surum', bekleyenSurum || '');
        window.sessionStorage.setItem(YER, JSON.stringify({ a: yerAdi(), y: zorunluAn ? 0 : Math.round(window.scrollY || 0) }));
      } catch (e) { yenileniyor = false; return false; }
      window.location.reload();               // adres (hash) aynen korunur
      return true;
    }
    yenileniyor = true;
    if (navigator.serviceWorker.controller) return git();      // yeni sürüm cihaza indi (hazirMi): beklemeden açılır
    /* Tarayıcının HTTP önbelleği (service worker yoksa ya da henüz kurulmadıysa) eski dosyaları vermesin diye
       sayfanın kendi dosyaları önce ağdan tazelenir, sonra yenilenir (13.12: tazelemeden yenilenen sayfa eski sürümü açıyordu). */
    var adresler = [window.location.pathname || CM.KOK || '/'];
    [].forEach.call(document.querySelectorAll('script[src],link[rel="stylesheet"][href]'), function (e) {
      var u = e.getAttribute('src') || e.getAttribute('href');
      try { var t = new URL(u, window.location.href); if (t.origin === window.location.origin) adresler.push(t.pathname + t.search); } catch (x) { /* yok say */ }
    });
    var bitti = false, basladi = Date.now();
    /* Dosyalar tazelenirken kişi sayfaya dokunduysa vazgeçilir; sıradaki uygun an beklenir. */
    function son() { if (bitti) return; bitti = true; yenileniyor = false; if (sonDokunus < basladi && !document.hidden && guvenli()) { yenileniyor = true; git(); } }
    setTimeout(son, 8000);
    Promise.all(adresler.map(function (u) { return fetch(u, { cache: 'reload', credentials: 'same-origin' }).catch(function () { }); })).then(son, son);
    return true;
  }
  function dene() { if (bekleyen && uygunAn() && guvenli()) yenile(); }
  function bekle() {
    if (!bekleyen) bekleyen = setInterval(dene, BEKLE);
    dene();
  }
  /* Yeni sürüm cihaza tam indi mi? İnmeden yenilenirse eski sürüm yeniden açılır, kişi boşuna beklemiş olur.
     Önbelleğin ADINA bakılmaz: yarım kalan kurulum da o adı bırakır. Etkin service worker'a sorulur: surum.js'i kendi önbelleğinden verir (sw.js, 'no-store' dışında). */
  function hazirMi(surum) {
    if (!navigator.serviceWorker.controller) return Promise.resolve(true);
    return fetch(CM.KOK + 'js/cekirdek/surum.js').then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      if (t.indexOf("CM.SURUM = '" + surum + "'") < 0) return false;
      return window.caches ? window.caches.has(surum) : true;      // değilse iniyordur: etkinleşince 'controllerchange' yeniden sorar
    }).catch(function () { return false; });
  }
  /* Yayındaki surum.js'i ağdan, önbelleksiz oku; sayfanın sürümünden farklıysa yenilemeyi sıraya al. */
  function surumBak() {
    if (!cevrimici() || !CM.KOK || !CM.SURUM) return Promise.resolve();
    return fetch(CM.KOK + 'js/cekirdek/surum.js', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      var m = /CM\.SURUM\s*=\s*'([^']+)'/.exec(t || '');
      if (!m || m[1] === CM.SURUM) return;
      return hazirMi(m[1]).then(function (hazir) { if (hazir) sirayaAl(m[1]); });
    }).catch(function () { /* ağ yok: sessiz */ });
  }
  function sirayaAl(surum) {
    /* Bu sürüm için az önce yenilendi ama sayfa hâlâ eskiyse hemen yeniden denenmez: döngü yok. 6 saat sonra bir kez daha denenir. */
    try { if (window.sessionStorage.getItem(ANAHTAR + '-surum') === surum && Date.now() - (+window.sessionStorage.getItem(ANAHTAR) || 0) < 6 * 3600000) return; } catch (e) { return; }
    bekleyenSurum = surum;
    bekle();
    /* Saklanamayan kayıt varken sayfa kendini yenilemez; kişiye "önce yedek al, sonra yenile" şeridi çıkar (kayitkoru.js). */
    try { if (CM.olay && CM.olay.yay) CM.olay.yay('surum-bekliyor', surum); } catch (e) { /* yok say */ }
  }
  function denetle() {
    if (!cevrimici() || document.hidden || yenileniyor) return Promise.resolve();
    sonDenetim = Date.now();
    return navigator.serviceWorker.getRegistration(CM.KOK).then(function (k) { return k ? k.update() : null; }).catch(function () { }).then(surumBak);
  }

  setInterval(function () { if (!document.hidden && Date.now() - sonDenetim >= ARALIK) denetle(); }, 60000);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { gizlendi = Date.now(); return; }
    donus = Date.now(); donusOncesi = gizlendi ? donus - gizlendi : 0;
    if (bekleyen) { setTimeout(dene, 0); setTimeout(dene, 900); }   // önce sayfanın kendi kilidi karar versin; ikinci deneme o an meşgul olan sayfa için
    if (gizlendi && donusOncesi >= GIZLI_EN_AZ) denetle();
    gizlendi = null;
  });
  navigator.serviceWorker.addEventListener('controllerchange', function () { if (vardi) surumBak(); vardi = true; });

  /* Yenilemeden hemen sonra tek küçük bildirim. */
  var haber = null; try { haber = window.sessionStorage.getItem(BILDIR); window.sessionStorage.removeItem(BILDIR); } catch (e) { /* yok say */ }
  if (haber) {
    var goster = function () { if (CM.ui && CM.ui.bildir) CM.ui.bildir(/\/(veli|ogretmen)(\/|$)/.test(window.location.pathname) ? 'Sayfa güncellendi.' : 'Masa güncellendi.', { sure: 3000 }); };
    if (CM.olay && CM.olay.dinle) { var kaldir = CM.olay.dinle('acilis-bitti', function () { if (kaldir) kaldir(); setTimeout(goster, 300); }); }
    else setTimeout(goster, 4000);
  }
  /* Yenilemeden önce okunan yere dönülür; kişi bu sırada dokunursa ona karışılmaz. */
  var yer = null; try { yer = JSON.parse(window.sessionStorage.getItem(YER) || 'null'); window.sessionStorage.removeItem(YER); } catch (e) { yer = null; }
  if (yer && yer.y > 0) (function () {
    var tamam = false;
    function koy() {
      var t0 = Date.now(), oturdu = 0, karisti = false;
      function dur() { karisti = true; }
      ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach(function (t) { window.addEventListener(t, dur, { capture: true, passive: true, once: true }); });
      (function adim() {
        var su = Date.now();
        if (tamam || karisti) return;
        if (su - t0 > 8000) { if (!oturdu && yer.a === yerAdi()) window.scrollTo(0, Math.min(yer.y, Math.max(0, document.documentElement.scrollHeight - window.innerHeight))); return; }      // açılmış bölümler kapandıysa sayfa kısadır: en yakın yere inilir
        if (oturdu && su - oturdu > 1500) { tamam = true; return; }
        if (yer.a === yerAdi() && document.documentElement.scrollHeight - window.innerHeight >= yer.y - 2) {
          if (Math.abs(window.scrollY - yer.y) > 2) window.scrollTo(0, yer.y);
          if (!oturdu) oturdu = su;
        }
        setTimeout(adim, 60);
      })();
    }
    koy();
    /* Şifre ya da açılış yüzünden içerik geç çizildiyse bir kez daha (yalnız ilk 2 dakikada). */
    var bas = Date.now(), birak = CM.olay && CM.olay.dinle ? CM.olay.dinle('acilis-bitti', function () { if (birak) birak(); if (!tamam && Date.now() - bas < 120000) koy(); }) : null;
  })();
  /* Yeni sürüm bekliyorsa ve güvenliyse hemen yeniler (true). Kabuk, kodu sonradan inen ekranı açarken çağırır: eski sayfaya yeni dosya karışmaz. */
  function simdi() { return !!bekleyen && !!navigator.serviceWorker.controller && !izliyor() && !kilitAcik() && guvenli(true) && yenile(true); }
  CM.otoGuncel = { denetle: denetle, simdi: simdi, bekliyor: function () { return !!bekleyen; }, _guvenli: guvenli, _uygunAn: uygunAn };
})();
