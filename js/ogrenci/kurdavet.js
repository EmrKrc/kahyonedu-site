/* Kahyon Çalışma Masası · "Ana ekrana ekle" daveti (ekranın altında sakin bir kart).
   Kurulum işlevleri kabuk.js'teki CM.kur'dan gelir (kurulu · istem · iste · ios). Ayarlar'daki kalıcı kart (ayarlar.js kurKart) hep durur.
   ZAMANLAMA
   · iPhone/iPad Safari: tanıtımdaki "Masama geç"ten hemen sonra, öğrenci kayıt girmeden. Ana ekrandaki uygulama Safari'den ayrı kayıt alanı
     kullanabilir; erken eklenirse kayıtlar bölünmez. Safari 7 gün açılmayan sitenin kayıtlarını silebilir; ana ekran bunu önler.
   · Chrome/Edge (istem var) ve diğer tarayıcılar: ilk anlamlı işten sonra (ilk kayıt ya da plan) ya da masa ikinci farklı günde açılınca; hangisi önce gelirse.
   SIKLIK: "Sonra" → en çok 7 gün sonra bir kez daha; ikinci "Sonra" ya da "Bir daha gösterme" → bir daha hiç.
   Araya GİRMEZ: pencere/diyalog, odak sayacı, açılış sahnesi, ilk kurulum rehberi, tanıtım, sınav haftası ekranı ya da sınav günü, bildirim şeridi.
   Durum cihazda (CM.veri.hizli 'kurDavet'): {gosterildi, sonraSayi, sonraTarih, kapali, tetik, gunler}. Kişisel veri yok. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el;
  var ANAHTAR = 'kurDavet', BEKLE_GUN = 7;
  var ISLER = { gunler: 1, plan: 1, testler: 1, denemeler: 1, yanlislar: 1, konular: 1, notlar: 1 };

  var kart = null, oncekiOdak = null, acildi = false, tanitimOturumda = false, zaman = null;

  function h() { return CM.veri && CM.veri.hizli; }
  function oku() { var d = h() ? h().al(ANAHTAR, null) : null; return d && typeof d === 'object' ? d : {}; }
  function yaz(fn) { var d = oku(); fn(d); if (h()) h().koy(ANAHTAR, d); return d; }
  function bugun() { return ui.tarih.bugun(); }
  function gunFark(a, b) { return ui.tarih.gunFark(b, a); }   // b − a (gün)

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
    var d = oku();
    if (d.kapali || (d.sonraSayi || 0) >= 2) return false;
    if ((d.sonraSayi || 0) === 1 && d.sonraTarih && gunFark(d.sonraTarih, bugun()) < BEKLE_GUN) return false;
    return true;
  }
  function tetiklendi() {
    var d = oku();
    if (CM.kur.ios) return true;
    if (tanitimOturumda) return false;               // tanıtım gösterilen oturumda başka davet yok
    return !!d.tetik || (d.gunler || []).length >= 2;
  }
  function engel() {
    if (document.hidden) return true;
    if (ui.pencereAcik()) return true;
    var b = document.body;
    if (!b || b.classList.contains('odak-acik') || b.classList.contains('ks-acik')) return true;
    if (document.getElementById('acilis') || document.getElementById('kisiKapi') || document.querySelector('.rehber')) return true;
    if (CM.odak && CM.odak.devamVar && CM.odak.devamVar()) return true;
    if (document.querySelector('#cmSerit .serit')) return true;
    var e = CM.ekran && CM.ekran.aktif && CM.ekran.aktif();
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

  function icerik(t, kayit) {
    var yarar = ['Tek dokunuşla açılır.', 'İnternet olmadan da çalışır.'];
    if (t === 'ios') yarar.push('Kayıtların silinmeye karşı korunur.');
    var liste = el('ul', { class: 'kd-liste' }, yarar.map(function (y) { return el('li', y); }));
    var ek = [];
    if (t === 'ios') {
      ek.push(el('ol', { class: 'kd-adim' },
        el('li', 'Paylaş simgesine dokun ', paylasSimge(), ' (kare içinden yukarı çıkan ok; iPhone’da altta, iPad’de üstte).'),
        el('li', '“Ana Ekrana Ekle”yi seç.'),
        el('li', 'Sağ üstteki “Ekle”ye bas.')));
      ek.push(el('p', { class: 'kd-not' }, kayit
        ? 'Ana ekrandaki uygulama Safari’den ayrı kayıt alanı kullanabilir. Kayıt girdiğin için önce Ayarlar’dan “Yedek al”, ekledikten sonra “Yedekten geri yükle”.'
        : 'Ana ekrandaki uygulama Safari’den ayrı kayıt alanı kullanabilir; şimdi eklersen kayıtların bölünmez. Safari, yedi gün açılmayan sitenin kayıtlarını silebilir; ana ekrana eklemek bunu önler.'));
    } else if (t === 'masaustuFirefox') {
      ek.push(el('p', { class: 'kd-not' }, 'Bu tarayıcıda uygulama olarak yükleme yok. Sayfayı yer imlerine ekle (Ctrl + D); böylece tek tıkla açarsın.'));
    } else if (t === 'genel') {
      ek.push(el('p', { class: 'kd-not' }, 'Tarayıcının menüsünü aç (⋮ ya da ⋯) ve “Ana ekrana ekle” ya da “Uygulamayı yükle” seçeneğine bas.'));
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

  /* Tanıtım ("Masama geç") bu oturumda gösterildi mi? */
  if (CM.karsilama && typeof CM.karsilama.ac === 'function') {
    var asil = CM.karsilama.ac;
    CM.karsilama.ac = function (o) {
      var p = asil.apply(this, arguments);
      if (o && o.anahtar === 'karsilamaOgrenci2') tanitimOturumda = true;
      return p;
    };
  }

  CM.olay.dinle('acilis-bitti', function () {
    gunKaydet();
    acildi = true;
    if (zaman) clearTimeout(zaman);
    zaman = setTimeout(dene, 1500);
  });
  if (CM.veri && CM.veri.dinle) CM.veri.dinle(function (ad, b) {
    if (!ISLER[ad] || (b && b.dis)) return;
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
    durum: oku, tetikle: tetikle
  };
})();
