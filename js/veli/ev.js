/* Masadayım · veli masası · "Evin düzeni" (#/ev, 23.12). Dört satır (çalışma saati, sessiz saat, telefonların yeri, dinlenme günü), haftada tek işaret, buzdolabına asılacak tek sayfa.
   Kayıt velinin kişi nesnesindedir (veli_ek._veli), yalnız bu cihazda durur, yedeğe girer:
     ev      {calisma, sessiz, telefon, dinlenme, u}      her satır en çok 120 harf, hepsi isteğe bağlı · u: son değişiklik günü
     evHafta [{id: haftanın Pazartesisi, d: 't' tuttu | 'k' kısmen | 'y' tutmadı}]   en çok 520 hafta
   Sınır: uyku ya da ekran süresi ölçüsü yazılmaz (sağlık öğüdü); ad istenmez; işaretlenmeyen hafta için uyarı, sayı, renk yoktur.
   CM.veliEv.kur({al, degistir, git, ornek}) → { ekran(kap), isaret(hb) → 'Tuttu'|'Kısmen'|'Tutmadı'|'', varMi(), temiz(kisi) → {ev, evHafta}|null, birlestir(gelen) → Promise<{tamam, satir, hafta}> } */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {}, ui = CM.ui;
  if (!ui || CM.veliEv) return;
  var el = ui.el, T = ui.tarih, EN = 120, HAFTA_EN = 520;
  var SATIR = [
    { k: 'calisma', ad: 'Çalışma saati', simge: 'saat', yer: 'ör. Hafta içi 19.00–20.30', oneri: ['Hafta içi 19.00–20.30', 'Yemekten bir saat sonra', 'Cumartesi sabahı'] },
    { k: 'sessiz', ad: 'Sessizlik', simge: 'kulaklik', yer: 'ör. Çalışma saatinde televizyon kapalı', oneri: ['Çalışma saatinde televizyon kapalı', '20.00–21.00 arası evde ses az'] },
    { k: 'telefon', ad: 'Telefonların yeri', simge: 'telefon', yer: 'ör. Çalışırken herkesinki aynı rafta', oneri: ['Çalışırken herkesinki aynı rafta', 'Yemekte masada telefon yok'] },
    { k: 'dinlenme', ad: 'Dinlenme günü', simge: 'gunes', yer: 'ör. Pazar', oneri: ['Pazar', 'Cumartesi öğleden sonra', 'Cuma akşamı'] }
  ];
  if (!ui.SIMGE || !ui.SIMGE.kulaklik) SATIR[1].simge = 'ay';
  var DURUM = { t: 'Tuttu', k: 'Kısmen', y: 'Tutmadı' };
  var OKUMA = ['V1', 'V2', 'V5'], okumaSoz = null;
  function kirp(x, n) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n); }
  function nesne(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }

  function kur(s) {
    var duzen = false, degis = null;      // geçici hâl: form açık mı · işareti değiştirilen hafta
    function ev() { var e = s.al('ev', null), y = {}; SATIR.forEach(function (x) { y[x.k] = nesne(e) ? kirp(e[x.k], EN) : ''; }); y.u = nesne(e) && T.gecerli(e.u) ? e.u : ''; return y; }
    function dolu(e) { return SATIR.some(function (x) { return !!e[x.k]; }); }
    function haftalar() { var L = s.al('evHafta', []); return (Array.isArray(L) ? L : []).filter(function (x) { return x && T.gecerli(x.id) && DURUM.hasOwnProperty(x.d); }).slice().sort(function (a, b) { return a.id < b.id ? 1 : -1; }); }
    function bul(hb) { return haftalar().filter(function (x) { return x.id === hb; })[0] || null; }
    function saklanamadi() { ui.bildir('Kaydedilemedi. Yazdıklarınız ekranda duruyor; yeniden deneyin.', { tur: 'uyari' }); }
    function isaretle(hb, d) {
      return s.degistir(function (k) {
        if (!Array.isArray(k.evHafta)) k.evHafta = [];
        var x = k.evHafta.filter(function (y) { return y && y.id === hb; })[0];
        if (x) x.d = d; else { k.evHafta.push({ id: hb, d: d }); if (k.evHafta.length > HAFTA_EN) k.evHafta.shift(); }
      });
    }

    /* ---------- yazdırma: tek sayfa; ad, karekod, adres yok ---------- */
    function yazdir() {
      var e = ev(), eski = document.getElementById('vlEvBas'); if (eski && eski.parentNode) eski.parentNode.removeChild(eski);
      var uzun = SATIR.reduce(function (a, x) { return a + String(e[x.k] || '').length; }, 0) > 250;      // uzun yazılan düzen de tek yaprağa sığsın (337)
      var kagit = el('div', { id: 'vlEvBas', class: 'vl-ev-bas' + (uzun ? ' uzun' : ''), 'aria-hidden': 'true' },
        el('h1', 'Evimizin çalışma düzeni'),
        el('dl', SATIR.map(function (x) { return el('div', el('dt', ui.simge(x.simge, { boyut: 30 }), x.ad), el('dd', { class: e[x.k] ? '' : 'bos' }, e[x.k])); })),
        el('p', 'Birlikte karar verdik. Değişirse yenisini asarız.'));
      function bitti() { document.body.classList.remove('vl-ev-basiyor'); if (kagit.parentNode) kagit.parentNode.removeChild(kagit); window.removeEventListener('afterprint', bitti); }
      document.body.appendChild(kagit); document.body.classList.add('vl-ev-basiyor');
      window.addEventListener('afterprint', bitti);
      setTimeout(function () { try { window.print(); } catch (x) { bitti(); ui.bildir('Bu tarayıcı yazdırma penceresini açamadı.', { tur: 'uyari' }); } }, 80);
    }

    /* ---------- kartlar ---------- */
    function form(yenile) {
      var e = ev(), G = {}, hata = el('p', { class: 'uyari-satir', role: 'alert', hidden: true });
      var kart = el('section', { class: 'kart vl-ev-form', 'aria-label': 'Evimizin çalışma düzeni' }, ui.baslik('liste', 'Evimizin çalışma düzeni', { tabindex: '-1' }),
        el('p', { class: 'ikincil' }, 'Hepsi isteğe bağlı. Boş bıraktığınız satır kâğıtta boş durur; elle doldurabilirsiniz.'));
      SATIR.forEach(function (x) {
        var g = G[x.k] = ui.girdi({ en: EN, deger: e[x.k], yer: x.yer, autocomplete: 'off' });
        kart.appendChild(el('div', { class: 'vl-ev-alan' }, ui.alan(x.ad, g),
          el('div', { class: 'vl-ev-oneriler', role: 'group', 'aria-label': x.ad + ' için örnekler' }, x.oneri.map(function (m) { return el('button', { type: 'button', class: 'cip', onclick: function () { g.value = m; g.dispatchEvent(new Event('input', { bubbles: true })); g.focus(); } }, m); }))));
      });
      kart.appendChild(el('p', { class: 'ikincil' }, 'Buraya kişi adı yazmanız gerekmez.'));
      kart.appendChild(hata);
      kart.appendChild(el('div', { class: 'dugmeler' },
        ui.dugme('Kaydet', { tur: 'ana', simge: 'tik', tikla: function () {
          var y = {}, var_ = dolu(e);
          SATIR.forEach(function (x) { y[x.k] = kirp(G[x.k].value, EN); });
          if (!dolu(y) && !var_) { hata.textContent = 'Önce bir satır yazın; örneklerden de seçebilirsiniz.'; hata.hidden = false; G.calisma.focus(); return; }
          s.degistir(function (k) { if (!nesne(k.ev)) k.ev = {}; SATIR.forEach(function (x) { k.ev[x.k] = y[x.k]; }); k.ev.u = T.bugun(); })
            .then(function (t) { if (t === false) { saklanamadi(); return; } duzen = false; yenile('.vl-ev-kagit h2'); ui.bildir('Evin düzeni kaydedildi.'); });
        } }),
        ui.dugme('Vazgeç', { tur: 'sade', tikla: function () { duzen = false; yenile(dolu(ev()) ? '.vl-ev-kagit h2' : null); } })));
      return kart;
    }
    function kagitKart(yenile) {
      var e = ev();
      return el('section', { class: 'kart vl-ev-kagit', 'aria-label': 'Evimizin çalışma düzeni' }, ui.baslik('liste', 'Evimizin çalışma düzeni', { tabindex: '-1' }),
        el('dl', { class: 'vl-ev-liste' }, SATIR.map(function (x) {
          return el('div', el('dt', el('span', { class: 'kb-simge' }, ui.simge(x.simge, { boyut: 22 })), x.ad), el('dd', { class: e[x.k] ? '' : 'ikincil' }, e[x.k] || 'Henüz yazılmadı'));
        })),
        el('div', { class: 'dugmeler' },
          ui.dugme('Yazdır', { tur: 'ana', simge: 'indir', etiket: 'Evin düzenini tek sayfa olarak yazdır', tikla: yazdir }),
          ui.dugme('Düzenle', { tur: 'ikinci', simge: 'kalem', etiket: 'Evin düzenini değiştir', tikla: function () { duzen = true; yenile('.vl-ev-form h2'); } })),
        el('p', { class: 'ikincil' }, (e.u ? 'Son değişiklik: ' + T.trTarih(e.u, { yil: true }) + '. ' : '') + 'Kâğıtta ad ve adres yazmaz.'));
    }
    /* Haftada tek işaret: Pazar günü bu hafta için; Pazartesi ve Salı, işaretlenmediyse geçen hafta için sorulur. */
    function haftaKart(yenile) {
      var bu = T.haftaBasi(), gecen = T.ekle(bu, -7), gun = T.cozumle(T.bugun()).getDay(), e = ev();
      var hb = degis || (gun === 0 ? bu : (gun === 1 || gun === 2) && !bul(gecen) && e.u && e.u < bu ? gecen : null), x = hb ? bul(hb) : null, L = haftalar();
      var kart = el('section', { class: 'kart vl-ev-hafta', 'aria-label': 'Bu hafta evde' }, ui.baslik('ev', 'Bu hafta evde', { tabindex: '-1' }));
      if (hb && (!x || degis)) {
        kart.appendChild(el('p', { id: 'vlEvSoru' }, hb === bu ? 'Bu hafta düzen tuttu mu?' : hb === gecen ? 'Geçen hafta düzen tuttu mu?' : haftaAd(hb) + ' haftasında düzen tuttu mu?'));
        kart.appendChild(el('div', { class: 'dugmeler', role: 'group', 'aria-labelledby': 'vlEvSoru' }, ['t', 'k', 'y'].map(function (d) {
          return ui.dugme(DURUM[d], { tur: 'ikinci', tikla: function () { isaretle(hb, d).then(function (t) { if (t === false) { saklanamadi(); return; } degis = null; yenile('.vl-ev-hafta h2'); }); } });
        })));
      } else if (x) {
        kart.appendChild(el('p', 'Bu haftanın işareti: ' + DURUM[x.d] + '.'));
        kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Değiştir', { tur: 'sade', simge: 'kalem', etiket: 'Bu haftanın işaretini değiştir', tikla: function () { degis = hb; yenile('.vl-ev-hafta h2'); } })));
      }
      L = L.filter(function (y) { return y.id !== hb; });
      if (!L.length && !hb) return null;      // sorulacak hafta da geçmiş de yoksa kart çizilmez
      if (L.length) kart.appendChild(ui.akordeon('Önceki haftalar', el('ul', { class: 'vl-adim-gecmis' }, L.slice(0, 26).map(function (y) { return el('li', el('span', { class: 'vl-adim-hafta' }, haftaAd(y.id)), el('span', DURUM[y.d])); }))));
      return kart;
    }
    function haftaAd(hb) { return CM.ozetCiz && CM.ozetCiz.haftaAd ? CM.ozetCiz.haftaAd(hb) : T.trTarih(hb); }
    /* "Neden?": ilgili kısa okumalar. Başlıklar okuma dosyasından gelir; dosya yoksa kart çizilmez. */
    function nedenKart() {
      var kutu = el('section', { class: 'kart sakin vl-ev-neden', 'aria-label': 'Neden?', hidden: true }, ui.baslik('kitap', 'Neden?'));
      if (!CM.okuma) return null;
      if (!okumaSoz) okumaSoz = fetch((CM.KOK || '../') + 'veri/okumalar.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { okumaSoz = null; return null; });
      okumaSoz.then(function (n) {
        var L = [], G = n && (Array.isArray(n) ? n : n.okumalar || n.veli || []);
        (Array.isArray(G) ? G : []).forEach(function (o) { if (o && OKUMA.indexOf(o.kod) >= 0 && typeof o.baslik === 'string') L.push(o); });
        if (!L.length) return;
        kutu.appendChild(el('div', { class: 'liste' }, L.map(function (o) {
          return el('button', { type: 'button', class: 'satir', onclick: function () { s.git('okumalar', o.kod); } }, el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, o.baslik)), ui.simge('oksag', { boyut: 20 }));
        })));
        kutu.hidden = false;
      });
      return kutu;
    }
    function ekran(kap) {
      var kok = el('div', { class: 'vl-ev' });
      function ciz(odak) {
        ui.bosalt(kok);
        var d = dolu(ev());
        if (duzen) kok.appendChild(form(ciz));
        else if (!d) {
          kok.appendChild(el('section', { class: 'kart vurgu vl-ev-bos', 'aria-label': 'Evin düzeni' }, ui.baslik('liste', 'Evimizin çalışma düzeni', { tabindex: '-1' }),
            el('p', 'Evde çalışma için ortak bir saat ve yer belirlemek ister misiniz? Dört satırı çocuğunuzla birlikte doldurun.'),
            el('ul', { class: 'vl-ev-onizle', 'aria-label': 'Dört satır' }, SATIR.map(function (x) { return el('li', ui.simge(x.simge, { boyut: 22 }), el('span', x.ad)); })),
            el('div', { class: 'dugmeler' }, ui.dugme('Başla', { tur: 'ana', tikla: function () { duzen = true; ciz('.vl-ev-form .girdi'); } }))));
        } else kok.appendChild(kagitKart(ciz));
        var yan = el('div', { class: 'vl-ev-yan' }, d && !duzen ? haftaKart(ciz) : null, nedenKart());
        if (yan.firstChild) kok.appendChild(yan);
        if (odak) { var h = kok.querySelector(odak); if (h) { try { h.focus({ preventScroll: true }); } catch (e) { /* yok say */ } } }
      }
      ciz(); kap.appendChild(kok);
      return function () { duzen = false; degis = null; };
    }

    /* ---------- yedek ---------- */
    function temiz(kisi) {
      if (!nesne(kisi)) return null;
      var y = {}, e = nesne(kisi.ev) ? kisi.ev : {}, H = {}, L = [];
      SATIR.forEach(function (x) { y[x.k] = typeof e[x.k] === 'string' ? kirp(e[x.k], EN) : ''; });
      if (T.gecerli(e.u)) y.u = e.u;
      (Array.isArray(kisi.evHafta) ? kisi.evHafta.slice(-HAFTA_EN) : []).forEach(function (x) { if (x && T.gecerli(x.id) && DURUM.hasOwnProperty(x.d) && !H[x.id]) { H[x.id] = 1; L.push({ id: x.id, d: x.d }); } });
      return dolu(y) || L.length ? { ev: dolu(y) ? y : null, evHafta: L } : null;
    }
    /* Cihazdaki satır ezilmez: yalnız boş olan satır ve olmayan hafta yedekten gelir. */
    function birlestir(gelen) {
      var g = temiz(gelen), r = { tamam: true, satir: 0, hafta: 0 };
      if (!g) return Promise.resolve(r);
      return s.degistir(function (k) {
        r.satir = 0; r.hafta = 0;
        if (g.ev) {
          var e = nesne(k.ev) ? k.ev : {};
          SATIR.forEach(function (x) { if (!kirp(e[x.k], EN) && g.ev[x.k]) { e[x.k] = g.ev[x.k]; r.satir++; } });
          if (r.satir) { if (!T.gecerli(e.u)) e.u = g.ev.u || T.bugun(); k.ev = e; }
        }
        var L = Array.isArray(k.evHafta) ? k.evHafta : [];
        g.evHafta.forEach(function (x) { if (!L.some(function (y) { return y && y.id === x.id; })) { L.push(x); r.hafta++; } });
        if (r.hafta) { L.sort(function (a, b) { return String(a && a.id) < String(b && b.id) ? -1 : 1; }); k.evHafta = L; }
      }).then(function (t) { if (t === false) r.tamam = false; return r; });
    }
    return { ekran: ekran, isaret: function (hb) { var x = bul(hb); return x ? DURUM[x.d] : ''; }, varMi: function () { return dolu(ev()) || haftalar().length > 0; }, temiz: temiz, birlestir: birlestir, yazdir: yazdir };
  }
  CM.veliEv = { kur: kur };
})();
