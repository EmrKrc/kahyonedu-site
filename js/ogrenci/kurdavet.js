/* Kahyon Çalışma Masası · "Ana ekrana ekle" daveti (ekranın altında sakin bir kart).
   Kurulum işlevleri kabuk.js'teki CM.kur'dan gelir (kurulu · istem · iste · ios). Ayarlar'daki kalıcı kart (ayarlar.js kurKart) hep durur.
   ZAMANLAMA
   · iPhone/iPad Safari: tanıtımdaki "Masama geç"ten hemen sonra, öğrenci kayıt girmeden. Ana ekrandaki uygulama Safari'den ayrı kayıt alanı
     kullanabilir; erken eklenirse kayıtlar bölünmez. Safari 7 gün açılmayan sitenin kayıtlarını silebilir; ana ekran bunu önler.
   · Android, Chrome/Edge ve diğer tarayıcılar:
       - masayı ilk kez kuran kişi: ilk kurulum biter bitmez bir kez (19.12; ilk gün çıkan geri gelmeyebilir);
       - kurulumu önceden yapılmış kişi: ilk anlamlı işten sonra (ilk kayıt ya da plan) ya da masa ikinci farklı günde açılınca;
         tanıtım gösterilen oturumda tanıtımın hemen ardından değil, o oturumda bir kayıt girilince.
   · Bir uygulamanın kendi penceresinde (Instagram, Facebook, LinkedIn…) kart HİÇ çıkmaz: o pencerede "Ana ekrana ekle" yoktur; kişi tanıtımdaki şeritle tarayıcıya yönlendirilir.
   SIKLIK: "Sonra" → en çok 7 gün sonra bir kez daha; ikinci "Sonra" ya da "Bir daha gösterme" → bir daha hiç.
   Araya GİRMEZ: pencere/diyalog, odak sayacı, açılış sahnesi, kısa tur (iPhone dışında), ilk kurulum rehberi, tanıtım, sınav haftası ekranı ya da sınav günü, bildirim şeridi.
   Durum cihazda (CM.veri.hizli 'kurDavet'): {gosterildi, sonraSayi, sonraTarih, kapali, tetik, gunler}. Kişisel veri yok. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el;
  var ANAHTAR = 'kurDavet', BEKLE_GUN = 7;
  var ISLER = { gunler: 1, plan: 1, testler: 1, denemeler: 1, yanlislar: 1, konular: 1, notlar: 1 };

  var kart = null, oncekiOdak = null, acildi = false, zaman = null;
  var ilkBekle = false, ilkBitti = false, oturumIs = false;   // ilk kurulum bekleniyor · bu oturumda bitti · bu oturumda kayıt girildi

  function h() { return CM.veri && CM.veri.hizli; }
  function oku() { var d = h() ? h().al(ANAHTAR, null) : null; return d && typeof d === 'object' ? d : {}; }
  function yaz(fn) { var d = oku(); fn(d); if (h()) h().koy(ANAHTAR, d); return d; }
  function bugun() { return ui.tarih.bugun(); }
  function gunFark(a, b) { return ui.tarih.gunFark(b, a); }   // b − a (gün)

  function kurulumVar() { try { var p = CM.veri.al('profil', null); return !!(p && p.kurulum); } catch (e) { return true; } }
  function tanitimGoruldu() { return !!(CM.kur && CM.kur.tanitim); }

  /* Platform: 'ios' · 'istem' (tarayıcının kendi kurulum penceresi var) · 'masaustuFirefox' · 'genel' */
  function tur() {
    if (CM.kur.ios) return 'ios';
    if (CM.kur.istem) return 'istem';
    var ua = navigator.userAgent || '';
    if (/Firefox\//.test(ua) && !/Android|Mobile|Tablet/.test(ua)) return 'masaustuFirefox';
    return 'genel';
  }

  /* Kayıt var mı? (iOS notu: kayıt girilmişse önce yedek) */
  function kayitVar() {
    var V = CM.veri;
    function dolu(a) { var x = V.al(a, null); return x && (Array.isArray(x) ? x.length > 0 : Object.keys(x).length > 0); }
    return ['gunler', 'plan', 'testler', 'denemeler', 'yanlislar', 'notlar'].some(dolu);
  }

  /* ---------- uygun mu / engel var mı ---------- */
  function uygun() {
    if (!CM.kur || CM.kur.kurulu()) return false;
    if (CM.kur.ic) return false;                     // uygulama içi pencere: olmayan menü tarif edilmez
    var d = oku();
    if (d.kapali || (d.sonraSayi || 0) >= 2) return false;
    if ((d.sonraSayi || 0) === 1 && d.sonraTarih && gunFark(d.sonraTarih, bugun()) < BEKLE_GUN) return false;
    return true;
  }
  function tetiklendi() {
    var d = oku();
    if (CM.kur.ios) return true;
    if (ilkBitti) return true;                       // ilk kurulum bu oturumda bitti: bir kez, hemen
    if (tanitimGoruldu() && !oturumIs) return false; // tanıtım gösterilen oturumda davet tanıtımın ardından gelmez; kişi bir kayıt girince gelir
    return !!d.tetik || (d.gunler || []).length >= 2;
  }
  function engel() {
    if (document.hidden || CM.ornekKip) return true;   // örnek masada ana ekrana ekleme önerilmez
    if (ui.pencereAcik()) return true;
    var b = document.body;
    if (!b || b.classList.contains('odak-acik') || b.classList.contains('ks-acik')) return true;
    if (!CM.kur.ios && (b.classList.contains('rehberde') || document.querySelector('.tur'))) return true;   // kısa tur sürerken araya girmez (iPhone'da eski davranış: kayıt girmeden önce)
    if (document.getElementById('acilis') || document.getElementById('kisiKapi') || document.querySelector('.rehber')) return true;
    if (CM.odak && CM.odak.devamVar && CM.odak.devamVar()) return true;
    if (document.querySelector('#cmSerit .serit')) return true;
    if (document.querySelector('.od-gelen, .b-oneri')) return true;   // karar bekleyen kart (gelen ek çalışma, veli önerisi) varken güvenlik uyarısının üstüne binmez
    var e = CM.ekran && CM.ekran.aktif && CM.ekran.aktif();
    if (e === 'kilavuz' || document.querySelector('.kl-serit')) return true;   // kılavuz açıkken araya girmez
    if (e === 'sinavhaftasi') return true;
    var k = CM.sinavHaftasi && CM.sinavHaftasi.kalan ? CM.sinavHaftasi.kalan() : null;
    if (k === 0) return true;                        // sınav günü
    return false;
  }
  function yaziliyor() { var a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); }

  /* ---------- görünüm ---------- */
  function paylasSimge() {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '22'); s.setAttribute('height', '22'); s.setAttribute('class', 'kd-paylas');
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    ['M12 15V3.5', 'M8.5 7 12 3.5 15.5 7', 'M8 10H6.5A1.5 1.5 0 0 0 5 11.5v7A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16'].forEach(function (dd) {
      var p = document.createElementNS(ns, 'path'); p.setAttribute('d', dd); s.appendChild(p);
    });
    return s;
  }

  /* Tarayıcının kendi kurulum penceresi yoksa: cihaza ve tarayıcıya göre doğru tarif ("Telefonuna ekle" anlatımıyla aynı adımlar). */
  function genelTarif() {
    var o = CM.ortam ? CM.ortam() : {};
    if (o.android && o.tarayici === 'samsung') return 'Alttaki üç çizgiye dokun › “Sayfayı şuraya ekle” › “Ana ekran”.';
    if (o.android && o.tarayici === 'firefox') return 'Üç noktaya (⋮) dokun › “Ana ekrana ekle”.';
    if (o.android && o.tarayici === 'chrome') return 'Sağ üstteki üç noktaya (⋮) dokun › “Ana ekrana ekle” (bazı telefonlarda “Uygulamayı yükle”) › “Yükle”.';
    if (o.cihaz === 'pc' && (o.tarayici === 'chrome' || o.tarayici === 'edge')) return 'Adres çubuğunun sağ ucundaki yükle simgesine tıkla › “Yükle”.';
    return 'Tarayıcının menüsünü aç (⋮ ya da ⋯) ve “Ana ekrana ekle” ya da “Uygulamayı yükle” seçeneğine bas.';
  }

  function icerik(t, kayit) {
    var yarar = ['Tek dokunuşla açılır.', 'İnternet olmadan da çalışır.'];
    if (t === 'ios') yarar.push('Kayıtların silinmeye karşı korunur.');
    var liste = el('ul', { class: 'kd-liste' }, yarar.map(function (y) { return el('li', y); }));
    var ek = [el('p', { class: 'kd-guven' }, 'Dosya inmez. Hesap ve ödeme istemez.')];
    if (t === 'ios') {
      ek.push(el('ol', { class: 'kd-adim' },
        el('li', 'Paylaş simgesine dokun ', paylasSimge(), ' (kare içinden yukarı çıkan ok; iPhone’da altta, iPad’de üstte).'),
        el('li', '“Ana Ekrana Ekle”yi seç.'),
        el('li', 'Sağ üstteki “Ekle”ye bas.')));
      ek.push(el('div', { class: 'kd-not' }, ui.neden(kayit
        ? 'Kayıt girdiysen önce Ayarlar’dan “Yedek al”; ekledikten sonra “Yedekten geri yükle”.'
        : 'Şimdi eklersen kayıtların tek yerde birikir.',
        kayit ? 'Ana ekrandaki uygulama Safari’den ayrı kayıt alanı kullanabilir.' : 'Ana ekrandaki uygulama Safari’den ayrı kayıt alanı kullanabilir. Safari, yedi gün açılmayan sitenin kayıtlarını silebilir; ana ekrana eklemek bunu önler.', { ad: 'Neden?' })));
    } else if (t === 'masaustuFirefox') {
      ek.push(el('p', { class: 'kd-not' }, 'Bu tarayıcıda uygulama olarak yükleme yok. Sayfayı yer imlerine ekle (Ctrl + D); böylece tek tıkla açarsın.'));
    } else if (t === 'genel') {
      ek.push(el('p', { class: 'kd-not' }, genelTarif()));
    }
    return [liste].concat(ek);
  }

  function kapat(geriOdak) {
    if (!kart) return;
    var k = kart; kart = null;
    if (k.parentNode) k.parentNode.removeChild(k);
    if (geriOdak !== false) {
      if (oncekiOdak && document.contains(oncekiOdak) && oncekiOdak.focus) { try { oncekiOdak.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
    }
    oncekiOdak = null;
  }
  function sonra() {
    yaz(function (d) { d.sonraSayi = (d.sonraSayi || 0) + 1; d.sonraTarih = bugun(); if (d.sonraSayi >= 2) d.kapali = true; });
    kapat();
  }
  function birDahaGosterme() { yaz(function (d) { d.kapali = true; }); kapat(); }
  /* Aynı anlatım kurulumdan ÖNCE pencerede gösterildi ve kişi “Burada devam et” dedi (kabuk.js sinavOnce, iPhone ve iPad). Bu bir “Sonra”dır:
     kart en erken 7 gün sonra bir kez daha gelir. O an profil henüz açılmadığı için kayıt masa açılınca yazılır; arada yalnız oturum işareti durur. */
  var ANLATIM = 'cm-kur-anlatildi', anlatimBellek = false;
  function anlatildi() { anlatimBellek = true; try { window.sessionStorage.setItem(ANLATIM, '1'); } catch (e) { /* yalnız bellekte kalır */ } }
  function anlatimIsle() {
    var v = anlatimBellek; anlatimBellek = false;
    try { if (window.sessionStorage.getItem(ANLATIM) === '1') v = true; window.sessionStorage.removeItem(ANLATIM); } catch (e) { /* yok say */ }
    if (!v) return;
    var d = oku();
    if (d.kapali || (d.sonraSayi || 0) >= 1) return;   // kişinin önceki kararı değişmez
    yaz(function (x) { x.gosterildi = true; x.sonraSayi = 1; x.sonraTarih = bugun(); });
  }
  function kuruldu() {
    yaz(function (d) { d.kapali = true; });
    if (CM.ilkgun) CM.ilkgun.isaretle('anaEkran');
    kapat(false);
  }

  function goster(zorla) {
    var t = zorla || tur();
    if (kart) kapat(false);
    var kayit = kayitVar();
    var baslikId = 'kdBaslik';
    var dugmeler = el('div', { class: 'kd-dugmeler' });
    if (t === 'istem') {
      dugmeler.appendChild(ui.dugme('Ana ekrana ekle', { tur: 'ana', simge: 'telefon', tikla: function () {
        CM.kur.iste().then(function (ok) { if (ok) kuruldu(); else if (!CM.kur.istem) sonra(); });
      } }));
    } else {
      dugmeler.appendChild(ui.dugme('Ekledim', { tur: 'ana', tikla: function () { kuruldu(); ui.bildir('Güzel. İlk gün listende işaretlendi.'); } }));
    }
    dugmeler.appendChild(ui.dugme('Sonra', { tur: 'ikinci', tikla: sonra }));
    dugmeler.appendChild(ui.dugme('Bir daha gösterme', { tur: 'sade', tikla: birDahaGosterme }));
    var baslik = el('h2', { id: baslikId, class: 'kd-baslik', tabindex: '-1' }, 'Masanı ana ekrana ekle');
    kart = el('section', { class: 'kd-kart', id: 'kurDavet', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': baslikId },
      el('div', { class: 'kd-ust' }, baslik,
        el('button', { type: 'button', class: 'dugme sade simgeli', 'aria-label': 'Kapat, daha sonra hatırlat', onclick: sonra }, ui.simge('carpi'))),
      icerik(t, kayit), dugmeler);
    kart.setAttribute('data-tur', t);
    kart.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); sonra(); } });
    document.body.appendChild(kart);
    if (!zorla) yaz(function (d) { d.gosterildi = true; });
    oncekiOdak = yaziliyor() ? null : document.activeElement;
    try { baslik.focus({ preventScroll: true }); } catch (e) { /* yok say */ }
    return kart;
  }

  /* ---------- döngü ---------- */
  function dene() {
    if (zaman) { clearTimeout(zaman); zaman = null; }
    if (!acildi) return;
    /* İlk kurulum bu oturumda bitti: davet bir kez, hemen (Android dahil). Kalıcı işaret de yazılır: kart bu oturumda çıkamazsa sonraki açılışta gelir. */
    if (ilkBekle && kurulumVar()) { ilkBekle = false; ilkBitti = true; yaz(function (x) { x.tetik = true; }); }
    var d = oku();
    if (kart && kart.getAttribute('data-zorla')) { /* elle denenen kart */ }
    else if (kart) {
      if (!uygun() || engel()) kapat(false);            // araya girmişse geri çekilir (kayıt tutulmaz); sonra yeniden gelir
      else if (tur() !== kart.getAttribute('data-tur')) goster();
    } else if (uygun() && tetiklendi() && !engel() && !yaziliyor()) {
      goster();
    }
    if (d.kapali) return;
    zaman = setTimeout(dene, 3000);
  }
  function tetikle() { yaz(function (d) { d.tetik = true; }); dene(); }

  function gunKaydet() {
    yaz(function (d) {
      var g = Array.isArray(d.gunler) ? d.gunler : [], b = bugun();
      if (g.indexOf(b) < 0) g.push(b);
      d.gunler = g.slice(-3);
    });
  }

  /* Tanıtım ("Masama geç") bu oturumda gösterildi mi? → CM.kur.tanitim (kabuk.js tanıtımı açarken işaretler).
     19.12'ye kadar burada karsilama.ac sarılıp 'karsilamaOgrenci2' anahtarına bakılıyordu; oturum tanıtımı anahtarsız açıldığı için işaret hiç doğru olmuyordu. */

  CM.olay.dinle('acilis-bitti', function () {
    anlatimIsle();
    gunKaydet();
    ilkBekle = !kurulumVar() && !oku().gosterildi;   // masayı ilk kez kuran kişi (kayıtlı kullanıcıda hiç doğru olmaz)
    acildi = true;
    if (zaman) clearTimeout(zaman);
    zaman = setTimeout(dene, 1500);
  });
  if (CM.veri && CM.veri.dinle) CM.veri.dinle(function (ad, b) {
    if (!ISLER[ad] || (b && b.dis)) return;
    if (acildi) oturumIs = true;
    if (!oku().tetik) { var x = CM.veri.al(ad, null); if (x && (Array.isArray(x) ? x.length : Object.keys(x).length)) { yaz(function (d) { d.tetik = true; }); } }
    if (acildi) dene();
  });
  CM.olay.dinle('kur', function (v) { if (v === false) { if (kart) kuruldu(); } else if (kart && !kart.getAttribute('data-zorla')) dene(); });
  window.addEventListener('appinstalled', function () { yaz(function (d) { d.kapali = true; }); if (CM.ilkgun) CM.ilkgun.isaretle('anaEkran'); kapat(false); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && acildi) dene(); });

  CM.kurDavet = {
    /* Deneme için: CM.kurDavet.goster('ios'|'istem'|'genel'|'masaustuFirefox'): kartı koşulsuz gösterir, kayıt tutmaz. */
    goster: function (t) { var k = goster(t || tur()); k.setAttribute('data-zorla', '1'); return k; },
    kapat: function () { kapat(false); },
    durum: oku, tetikle: tetikle,
    icerik: icerik,   // aynı anlatım, kurulumdan önce de gösterilir (kabuk.js sinavOnce, w063)
    anlatildi: anlatildi
  };
})();
