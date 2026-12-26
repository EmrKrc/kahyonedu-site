/* Masadayım · "Odam" kapısı: asıl ekran (odamsahne.js + odamhediye.js + ekran-oda.css) ilk açılışta yüklenir; sahnenin yeri önceden ayrılır.
   Günün hediyesi (19.12): burada yalnız "bugün gösterilecek hediye var mı" sorusu ve Bugün'deki tek satır durur; eşyalar ve çizimler odamhediye.js'tedir. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui;
  if (!ui || !CM.ekran) return;
  var el = ui.el, soz = null;

  if (ui.SIMGE && !ui.SIMGE.oda) ui.SIMGE.oda = 'M3.5 19.5h17M5.5 19.5v-6.5M18.5 19.5v-6.5M4 13h16M9 13V8.5l3.5-3M11 4l4 2-1.6 3L9.4 7z';
  if (CM.rehber && CM.rehber.EKRAN && !CM.rehber.EKRAN.odam) CM.rehber.EKRAN.odam = {
    ne: 'Kendi çalışma odan. Her eşya masanın bir ekranına açılır ve üstünde kendi kaydın durur.',
    neden: 'Masanı tek bakışta görmen için. Puan ve kilit yok.',
    nasil: 'Bir eşyaya dokun. Odayı “Odayı düzenle” ile kendine göre kur.'
  };

  function ekle(etiket, oz) {
    return new Promise(function (coz, ret) {
      var e = document.createElement(etiket);
      Object.keys(oz).forEach(function (k) { e[k] = oz[k]; });
      e.onload = function () { coz(); };
      e.onerror = function () { if (e.parentNode) e.parentNode.removeChild(e); ret(new Error('yuklenemedi')); };
      document.head.appendChild(e);
    });
  }
  function yukle() {
    if (CM.odam && CM.odam.ciz) return Promise.resolve();
    if (!soz) {
      soz = Promise.all([
        ekle('link', { rel: 'stylesheet', href: CM.KOK + 'css/ekran-oda.css' }),
        ekle('script', { src: CM.KOK + 'js/ogrenci/odamsahne.js' }),
        ekle('script', { src: CM.KOK + 'js/ogrenci/odamhediye.js' }).catch(function () { /* eşyalar yüklenemezse oda eşyasız açılır */ })
      ]).then(function () { if (!CM.odam || !CM.odam.ciz) throw new Error('eksik'); }).catch(function (e) { soz = null; throw e; });
    }
    return soz;
  }

  function ciz(kap) {
    if (CM.odam && CM.odam.ciz) return CM.odam.ciz(kap);
    var birakildi = false, temizle = null;
    var genis = !!(window.matchMedia && window.matchMedia('(min-width:1024px)').matches);
    var yer = el('div', { class: 'od-yer', role: 'status', style: 'aspect-ratio:800/560;' + (genis ? 'width:calc((100% - 16px)*7/12)' : 'width:100%;max-width:min(760px,max(320px,calc((100vh - 140px)*1.4286)));margin:0 auto') + ';border-radius:16px;border:1px solid var(--cizgi);background:var(--yuzey2);display:grid;place-items:center;color:var(--yazi2)' }, 'Odan hazırlanıyor…');
    kap.appendChild(yer);
    yukle().then(function () {
      if (birakildi || !yer.isConnected) return;
      ui.bosalt(kap);
      temizle = CM.odam.ciz(kap) || null;
    }, function () {
      if (birakildi || !yer.isConnected) return;
      ui.bosalt(kap);
      kap.appendChild(ui.bos({ simge: 'oda', baslik: 'Odan şu an açılamadı', metin: 'Yeniden dene. Kayıtların yerinde duruyor.', eylem: { ad: 'Yeniden dene', tikla: function () { CM.ekran.yenile(); } } }));
    });
    return function () { birakildi = true; if (typeof temizle === 'function') temizle(); };
  }

  /* Günün hediyesi Bugün'de gösterilsin mi? Günde bir kez; çalışma koşulu yok. Sayaç ya da odak sürerken, dinlenme gününde, sınava 7 gün kala ve
     "Sonra" denmişse sessizdir (paket yalnız Odam'da durur). HEDIYE_N = odamhediye.js'teki eşya sayısı (deneme: hediye_test.js). */
  var HEDIYE_N = 40;
  function sessiz(fn) { try { return !!fn(); } catch (e) { return false; } }
  function hediyeVar() {
    var V = CM.veri, T = ui.tarih, b = T.bugun(), d = V.al('destek', {}), h = d && typeof d === 'object' && d.hediye && typeof d.hediye === 'object' ? d.hediye : {}, sy = V.al('sayac');
    if ((V.al('ayarlar', {}) || {}).hediye === false || h.son === b || V.ic('hediyeBak') === b || !(V.al('profil', {}) || {}).kurulum) return false;
    if (h.al && typeof h.al === 'object' && Object.keys(h.al).length >= HEDIYE_N) return false;
    if ((sy && typeof sy.ilk === 'number') || sessiz(function () { return CM.odak.devamVar(); }) || sessiz(function () { return CM.sinav.dinlenmeMi(b); })) return false;
    return !sessiz(function () { var k = CM.sinavHaftasi.kalan(); return k !== null && k <= 7; });
  }
  function hediyeAc() { yukle().then(function () { if (CM.odam.hediye && CM.odam.hediye.pencere) CM.odam.hediye.pencere({ bitti: function () { if (CM.ekran.aktif() !== 'bugun') return; CM.ekran.yenile(); var o = document.querySelector('.b-hediye') || document.querySelector('.b-odam a'); if (o) { try { o.focus({ preventScroll: true }); } catch (e) { /* yok say */ } } } }); }, function () { ui.bildir('Hediye şu an açılamadı. Yeniden dene.', { tur: 'uyari' }); }); }

  /* Bugün'deki küçük bağlantı; "Gizle" → ayarlar.odaBag = false (Odam › Odayı düzenle'den geri gelir). Hediye varsa aynı satırda durur (yeni kart açılmaz). */
  CM.odam = CM.odam || {};
  CM.odam.HEDIYE_N = HEDIYE_N; CM.odam.hediyeVar = hediyeVar;
  CM.odam.bag = function () {
    var V = CM.veri;
    if ((V.al('ayarlar', {}) || {}).odaBag === false) return null;
    if (hediyeVar()) return el('p', { class: 'b-odam' }, el('a', { href: '#/odam' }, ui.simge('oda', { boyut: 20 }), el('span', 'Odam')),
      el('button', { type: 'button', class: 'b-hediye', onclick: hediyeAc }, 'Günün hediyesi'),
      el('button', { type: 'button', class: 'dugme sade simgeli', title: 'Bugün gösterme', 'aria-label': 'Günün hediyesini bugün gösterme; paket odanda bekler', onclick: function () { V.ic('hediyeBak', ui.tarih.bugun()); CM.ekran.yenile(); } }, ui.simge('carpi', { boyut: 18 })));
    return el('p', { class: 'b-odam' }, el('a', { href: '#/odam' }, ui.simge('oda', { boyut: 20 }), el('span', 'Odam')),
      el('button', { type: 'button', class: 'dugme sade simgeli', title: 'Bağlantıyı gizle', 'aria-label': 'Odam bağlantısını gizle', onclick: function () {
        V.degistir('ayarlar', function (a) { a.odaBag = false; }, {}).then(function () {
          CM.ekran.yenile();
          ui.bildir('Bağlantı kaldırıldı. Odam, Daha bölümünde.', { geriAl: function () { V.degistir('ayarlar', function (a) { delete a.odaBag; }, {}).then(CM.ekran.yenile); } });
        });
      } }, ui.simge('carpi', { boyut: 18 })));
  };

  CM.ekran.kaydet({ kod: 'odam', ad: 'Odam', simge: 'oda', sira: 108, grup: 'daha', bolum: 'Ben', ciz: ciz });
})();
