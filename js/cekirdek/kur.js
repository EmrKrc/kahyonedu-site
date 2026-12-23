/* Masadayım · veli sayfası ve öğretmen ekranında kurulum kartı (22.12, P8). Yalnız bu iki sayfada yüklenir; masadaki davet (js/ogrenci/kurdavet.js) değişmez.
   Kurulan uygulama AYNI tek Masadayım'dır: iki sayfa da kök manifest.webmanifest dosyasını gösterir (start_url ve scope './' = kök); ikinci manifest yoktur.
   ZAMAN: bu sayfada ilk gerçek kayıttan sonra (en az bir çocuk kartı / bir sınıf). Araya GİRMEZ: kaydedilmemiş özet, örnek gezisi (CM.otoEngel),
          kilit ekranı, açık pencere, tanıtım, yazı yazılırken, bildirim şeridi dururken. Ana ekrandan açılmışsa hiç çıkmaz.
   SIKLIK (masadaki ölçü): "Sonra" → en çok 7 gün sonra bir kez daha; ikinci "Sonra" → bir daha hiç. "Anladım" → bir daha hiç.
   DURUM: cihaza özgü hızlı ayar (CM.veri.hizli) 'kurDavetVeli' / 'kurDavetOgretmen' = {sonraSayi, sonraTarih, kapali}. Kurulum cihaza özgüdür:
          veli_ayar / ogr_ayar'a yazılmaz, yedeğe ve eşitlemeye girmez. Öğrencinin ilkGun kaydına da yazılmaz.
   YANIT BEKLENİRKEN (tarayıcının kurulum penceresi açık): karta dokunulmaz; kart arkada kapanmaz, "kurulu olabilir"e dönmez. Pencerede vazgeçmek "Sonra" sayılır.
          "Kurulu olabilir" kartı yalnız bu sayfada kurulum penceresi HİÇ gelmediyse çıkar.
   iPhone ve iPad'de bu kart çıkmaz: orada ana ekrandaki uygulamanın kayıt alanı ayrıdır; yol js/cekirdek/kayitkoru.js kartındadır (önce yedek). */
(function () {
  'use strict';
  var w = window, d = document, CM = w.CM = w.CM || {};
  var ui = CM.ui, V = CM.veri, R = CM.rol;
  var BU = d.body && d.body.getAttribute('data-ks');
  if (!ui || !V || (BU !== 'veli' && BU !== 'ogretmen')) return;
  var el = ui.el, T = ui.tarih;
  var ANAHTAR = BU === 'veli' ? 'kurDavetVeli' : 'kurDavetOgretmen', BEKLE_GUN = 7, ISTEM_BEKLE = 15000;
  var ROL_AD = BU === 'veli' ? 'Veliyim' : 'Öğretmenim', KAPI_AD = BU === 'veli' ? 'Veli masası' : 'Öğretmen masası', SAYFA = BU === 'veli' ? 'veli masanız' : 'öğretmen masanız', SAYFAYA = BU === 'veli' ? 'veli masanıza' : 'öğretmen masanıza';
  var istem = null, kart = null, oncekiOdak = null, acildi = false, zaman = null, t0 = Date.now(), kuruldu = false, bekliyor = false, bekSonra = false, istemGeldi = false;

  function ortam() { try { return CM.ortam ? CM.ortam() : {}; } catch (e) { return {}; } }
  function oku() { var x = V.hizli.al(ANAHTAR, null); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function yaz(fn) { var x = oku(); fn(x); V.hizli.koy(ANAHTAR, x); return x; }
  function kayitVar() { if (CM.rol && CM.rol.kayitVar) return CM.rol.kayitVar(BU); try { var L = V.al(BU === 'veli' ? 'veli_ogrenciler' : 'ogr_siniflar', []); return Array.isArray(L) && L.length > 0; } catch (e) { return false; } }
  function yaziliyor() { var a = d.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); }
  function pcMi() { return ortam().cihaz === 'pc'; }

  /* Hangi kart? 'istem' (tarayıcının kurulum penceresi var) · 'ic' (bir uygulamanın kendi penceresi) · 'olabilir' (Android, pencere gelmedi) · null (kart yok) */
  function tur() {
    var o = ortam();
    if (o.kurulu || o.ios) return null;
    if (o.ic) return 'ic';
    if (istem) return 'istem';
    if (o.android && !istemGeldi && Date.now() - t0 >= ISTEM_BEKLE) return 'olabilir';   // pencere gelmedi: uygulama zaten kurulu olabilir ya da tarayıcı desteklemiyor
    return null;                                                           // bilgisayarda pencere yoksa: kurulu ya da tarayıcıda bu özellik yok; kart çıkmaz
  }
  function uygun() {
    if (kuruldu || !V.kalici || !kayitVar()) return false;
    var s = oku();
    if (s.kapali || (s.sonraSayi || 0) >= 2) return false;
    if ((s.sonraSayi || 0) === 1 && s.sonraTarih && T.gunFark(T.bugun(), s.sonraTarih) < BEKLE_GUN) return false;
    return true;
  }
  function engel() {
    var b = d.body;
    if (d.hidden || !b) return true;
    try { if (CM.otoEngel && CM.otoEngel()) return true; } catch (e) { return true; }   // kaydedilmemiş özet ya da örnek gezisi
    if (b.classList.contains('ek-kilitli') || b.classList.contains('ks-acik') || ui.pencereAcik()) return true;
    if (d.querySelector('#cmSerit .serit') || d.querySelector('.kl-serit')) return true;
    return false;
  }

  function kapat(geriOdak) {
    if (!kart) return;
    var k = kart; kart = null;
    if (k.parentNode) k.parentNode.removeChild(k);
    if (geriOdak !== false && oncekiOdak && d.contains(oncekiOdak) && oncekiOdak.focus) { try { oncekiOdak.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
    oncekiOdak = null;
  }
  function sonra() { if (bekliyor) bekSonra = true; yaz(function (s) { s.sonraSayi = (s.sonraSayi || 0) + 1; s.sonraTarih = T.bugun(); if (s.sonraSayi >= 2) s.kapali = true; }); kapat(); }
  function bitti() { yaz(function (s) { s.kapali = true; }); kapat(); }

  /* "Açınca doğrudan … gelir" yalnız doğruysa yazılır: rol zaten bu ya da (rol seçilmemiş ve cihazda öğrenci masası yok; o durumda yüklemeyi kabul etmek rol seçimidir). */
  function dogrudan() { var r = R ? R.al() : null; return r === BU || (!r && R && !R.masaVar()); }
  function kopyala(metin) {
    return new Promise(function (coz) {
      try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(metin).then(function () { coz(true); }, function () { coz(false); }); return; } } catch (e) { /* aşağıda */ }
      coz(false);
    });
  }
  function yukle() {
    var i = istem; if (!i || bekliyor) return;
    istem = null; bekliyor = true; bekSonra = false;           // yanıt gelene kadar dene() karta dokunmaz
    var dgr = dogrudan();
    function acilamadi() { bekliyor = false; dene(); }         // pencere açılamadı: bekleme kalkar, kart kurala göre çizilir
    try {
      var soz = i.prompt();
      if (soz && soz.then) soz.then(null, function () { if (bekliyor) acilamadi(); });
      i.userChoice.then(function (c) {
        var elle = bekSonra; bekliyor = false; bekSonra = false;
        if (!c || c.outcome !== 'accepted') { if (!elle) sonra(); dene(); return; }   // vazgeçmek "Sonra"dır: kart ekranda olsun olmasın sayılır (bir kez)
        if (CM.swKaydet) CM.swKaydet(true);                                  // kurulan uygulama internetsiz ilk açılışta da gelsin: beklemeden
        if (dgr && R && !R.al()) R.yaz(BU);                                  // karttaki söz: açınca doğrudan bu sayfa
        eklendi();
      }, acilamadi);
    } catch (e) { acilamadi(); }
  }
  function eklendi() {
    if (kuruldu) return;
    kuruldu = true; bekliyor = false; yaz(function (s) { s.kapali = true; }); kapat(false);
    ui.bildir(pcMi() ? 'Eklendi. Masadayım’ı bilgisayarınızdaki uygulamalar arasından açabilirsiniz.' : 'Eklendi. Ana ekranınızdaki Masadayım simgesinden açabilirsiniz.', { sure: 6000 });
  }
  /* Kart üst çubuğu ve "Masaya geç" şeridini örtmez (320 px): gerekirse boyu sınırlanır, içerik kartın içinde kayar. */
  function sigdir() {
    if (!kart) return;
    kart.style.maxHeight = ''; kart.style.overflowY = '';
    var ust = 0, s = d.getElementById('rolSerit'), h = d.querySelector('.vl-ust, .ogr-ust'), r, k = kart.getBoundingClientRect();
    [h, s].forEach(function (e) { if (e) { r = e.getBoundingClientRect(); if (r.height && r.bottom > ust && r.top < k.bottom && r.right > k.left && r.left < k.right) ust = r.bottom; } });
    if (k.top >= ust + 8) return;
    var en = Math.floor(k.bottom - ust - 8);
    if (en < 160) return;                                                   // çok kısa ekran: sınır konmaz, yatay telefon kuralı (css) geçerli
    kart.style.maxHeight = en + 'px'; kart.style.overflowY = 'auto';
  }

  function goster(t) {
    if (kart) kapat(false);
    var bid = 'kurBaslik', pc = pcMi(), ekle = 'Masadayım’ı ' + (pc ? 'bilgisayarınıza' : 'telefonunuza') + ' ekleyin', baslik, govde = [], dugmeler = el('div', { class: 'kd-dugmeler' });
    if (t === 'istem') {
      baslik = ekle;
      govde.push(el('p', (pc ? 'Kendi penceresinde, tek simgeyle açılır' : 'Ana ekranınızda tek simgeyle durur') +
        (dogrudan() ? '; açınca doğrudan ' + SAYFA + ' gelir.' : '. Açılınca “Rol değiştir”den ' + SAYFAYA + ' geçersiniz.') + ' Mağaza gerekmez.'));
      dugmeler.appendChild(ui.dugme('Uygulamayı yükle', { tur: 'ana', simge: 'telefon', tikla: yukle }));
      dugmeler.appendChild(ui.dugme('Sonra', { tur: 'ikinci', tikla: sonra }));
    } else if (t === 'ic') {
      baslik = ekle;
      var durum = el('p', { class: 'kd-not', role: 'status' }), adres = (CM.KOK || '../') + BU + '/';
      govde.push(el('p', 'Eklemek için bu sayfayı tarayıcınızda açın.'), durum);
      dugmeler.appendChild(ui.dugme('Adresi kopyala', { tur: 'ana', tikla: function () {
        kopyala(adres).then(function (ok) { durum.textContent = ok ? 'Adres kopyalandı. Tarayıcınızı açıp adres çubuğuna yapıştırın.' : 'Kopyalanamadı. Tarayıcınızı açıp şu adresi yazın: ' + adres.replace(/^https?:\/\//, '').replace(/\/$/, ''); });
      } }));
      dugmeler.appendChild(ui.dugme('Sonra', { tur: 'ikinci', tikla: sonra }));
    } else {
      baslik = 'Masadayım bu telefonda kurulu olabilir';
      /* Açılınca ne görülür? Rol sorusu ya da (cihazda çalışma masası varsa) şifre ekranı; ikisinde de bu sayfanın düğmesi kaydırmadan görünür. */
      govde.push(el('p', 'Ana ekranınızdaki Masadayım simgesinden açın. Kim olduğunuz sorulursa “' + ROL_AD + '”i, şifre ekranı gelirse “' + KAPI_AD + '”nı seçin.'));
      govde.push(el('p', 'Kurulu değilse tarayıcı menüsünden “Ana ekrana ekle”yi seçin.'));
      govde.push(el('p', { class: 'kd-not' }, BU === 'veli' ? 'Çocuğunuzun masası ayrıdır; siz yalnız onun gönderdiği özeti görürsünüz.' : 'Öğrencilerinizin masası ayrıdır; siz yalnız onların gönderdiği özetleri görürsünüz.'));
      dugmeler.appendChild(ui.dugme('Anladım', { tur: 'ana', tikla: bitti }));
    }
    var h = el('h2', { id: bid, class: 'kd-baslik', tabindex: '-1' }, baslik);
    kart = el('section', { class: 'kd-kart kur-kart', id: 'kurKart', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': bid },
      el('div', { class: 'kd-ust' }, h, el('button', { type: 'button', class: 'dugme sade simgeli', 'aria-label': t === 'olabilir' ? 'Kapat' : 'Kapat, daha sonra hatırlat', onclick: t === 'olabilir' ? bitti : sonra }, ui.simge('carpi'))),
      govde, dugmeler);
    kart.setAttribute('data-tur', t);
    kart.addEventListener('keydown', function (o) { if (o.key === 'Escape') { o.stopPropagation(); if (t === 'olabilir') bitti(); else sonra(); } });
    d.body.appendChild(kart);
    oncekiOdak = d.activeElement;
    sigdir();
    return kart;
  }

  function dene() {
    if (zaman) { clearTimeout(zaman); zaman = null; }
    if (!acildi) return;
    if (bekliyor) { zaman = setTimeout(dene, 3000); return; }   // tarayıcının kurulum penceresi açık: karta dokunulmaz
    var t = tur(), ok = !!t && uygun();
    if (kart && !kart.getAttribute('data-zorla')) {
      if (!ok || engel()) kapat(false);                       // araya girmişse geri çekilir (kayıt tutulmaz); sonra yeniden gelir
      else if (t !== kart.getAttribute('data-tur')) goster(t);
    } else if (!kart && ok && !engel() && !yaziliyor()) goster(t);
    sigdir();
    var s = oku();
    if (kuruldu || s.kapali || ortam().kurulu || ortam().ios) return;
    zaman = setTimeout(dene, 3000);
  }

  w.addEventListener('beforeinstallprompt', function (o) { o.preventDefault(); istem = o; istemGeldi = true; dene(); });
  w.addEventListener('appinstalled', function () { istem = null; eklendi(); });
  w.addEventListener('resize', sigdir);
  d.addEventListener('visibilitychange', function () { if (!d.hidden) dene(); });
  if (CM.olay && CM.olay.dinle) CM.olay.dinle('acilis-bitti', function () { acildi = true; zaman = setTimeout(dene, 1500); });
  if (V.dinle) V.dinle(function (ad) { if (acildi && (ad === '*' || ad === 'veli_ogrenciler' || ad === 'ogr_siniflar' || ad === 'veli_ek' || ad === 'ogr_ek')) dene(); });

  CM.kurKart = {
    /* Deneme için: kartı koşulsuz gösterir, kayıt tutmaz. tur: 'istem' | 'ic' | 'olabilir' */
    goster: function (t) { var k = goster(t || 'olabilir'); k.setAttribute('data-zorla', '1'); return k; },
    kapat: function () { kapat(false); }, durum: oku, _dene: dene, _tur: tur, _istemKoy: function (o) { istem = o; if (o) istemGeldi = true; }, _bekle: function (ms) { ISTEM_BEKLE = ms; }
  };
})();
