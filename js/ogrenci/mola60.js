/* Masadayım · 60 saniyelik mola (20.12). TEMBEL yüklenir: js/ogrenci/odak.js (çalışma sürerken) ve js/ogrenci/destek.js (Mola ve uyku kartı) ister; css/mola60.css birlikte gelir.
   Üç seçenek: Nefes (4 al · 6 ver) · Göz (uzağa bak) · Esne (boyun, omuz, bilek). Son seçim bu cihazda hatırlanır (V.ic 'mola60'; yedeğe girmez).
   Puan, seri, uyarı yok; istenen an çıkılır. Süre Date farkıyla ölçülür (sekme arkada kalsa da şaşmaz).
   Odak sayacını bu dosya DURDURMAZ ve çalışma süresine dokunmaz: odak.js var olan duraklatma yolunu kullanır, mola bitince sürdürür. Sağlık sözü verilmez. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri;
  if (!ui || !V) return;
  var M = CM.mola60 = {};
  var SURE = 60000;

  var TURLER = [
    { kod: 'nefes', ad: 'Nefes', kisa: '4 saniye al, 6 saniye ver. Altı tur.', simge: 'nefes' },
    { kod: 'goz', ad: 'Göz', kisa: 'Uzağa bak, göz kırp, gözlerini dinlendir.', simge: 'goz' },
    { kod: 'esne', ad: 'Esne', kisa: 'Boyun, omuz, bilek: üç kısa adım.', simge: 'ayak' }
  ];
  var ADIMLAR = {
    goz: [
      ['Uzağa bak', 'Pencereden ya da odanın en uzak köşesine bak.'],
      ['Göz kırp', 'Birkaç kez yavaşça göz kırp.'],
      ['Gözlerini dinlendir', 'Gözlerini kapat, bir süre öyle kal.']
    ],
    esne: [
      ['Boyun', 'Başını yavaşça sağa, sonra sola eğ. Ağrı olursa bırak.'],
      ['Omuz', 'Omuzlarını kulaklarına doğru kaldır, yavaşça bırak. Ağrı olursa bırak.'],
      ['Bilek', 'Bileklerini iki yöne yavaşça çevir, parmaklarını aç kapa.']
    ]
  };
  function turBul(kod) { return TURLER.filter(function (t) { return t.kod === kod; })[0] || TURLER[0]; }
  function azHareket() { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function sonSecim() { var o = V.ic('mola60'); return o && typeof o === 'object' && turBul(o.son).kod === o.son ? o.son : 'nefes'; }
  function sureYaz(ms) { var sn = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(sn / 60) + ':' + ('0' + (sn % 60)).slice(-2); }

  /* panel({devam:'Devam et', bitti:fn}) → öğe. bitti: mola bitince ya da öğrenci çıkınca bir kez çağrılır. panel.temizle() zamanlayıcıyı bırakır. */
  M.panel = function (o) {
    o = o || {};
    var kap = el('div', { class: 'ml-kap' }), secili = sonSecim(), sayac = null, bas = 0, adim = -1, kapandi = false;
    var canli = el('div', { class: 'gizli', role: 'status', 'aria-live': 'polite' });
    function durdur() { if (sayac) { clearInterval(sayac); sayac = null; } }
    function cik(tamam) {
      if (kapandi) return; kapandi = true; durdur();
      if (typeof o.bitti === 'function') o.bitti(!!tamam);
    }
    kap.temizle = durdur;
    function odakla(d) { if (d && d.isConnected) { try { d.focus({ preventScroll: true }); } catch (e) { /* yok say */ } } }
    /* Panel sayfaya eklendikten sonra çağrılır (ilk çizim, öğe henüz bağlı değilken odak alamaz). pencere() de [data-ilk-odak] öğesini kendisi odaklar. */
    kap.odak = function () { odakla(kap.querySelector('[data-ilk-odak]')); };

    function secimEkrani() {
      durdur(); ui.bosalt(kap); kap.appendChild(canli);
      var acik = el('p', { class: 'ml-acik ikincil', role: 'status' }, turBul(secili).kisa);
      var cipler = ui.cipSecim({ etiket: 'Mola türü', secenekler: TURLER.map(function (t) { return [t.kod, t.ad]; }), secili: secili, degisti: function (v) {
        if (!v) return; secili = v; acik.textContent = turBul(v).kisa; V.ic('mola60', { son: v });
      } });
      var basla = ui.dugme('Başlat', { tur: 'ana', simge: 'oynat', tikla: function () { V.ic('mola60', { son: secili }); calis(); } });
      basla.setAttribute('data-ilk-odak', '');
      kap.appendChild(el('div', { class: 'ml-ic' },
        el('p', { class: 'ml-baslik' }, '60 saniye mola'),
        el('p', { class: 'ml-metin' }, 'Birini seç. İstediğin an çıkabilirsin.'),
        cipler, acik,
        el('div', { class: 'dugmeler ml-dugme' }, ui.dugme('Vazgeç', { tur: 'ikinci', tikla: function () { cik(false); } }), basla)));
      odakla(basla);
    }

    function calis() {
      durdur(); ui.bosalt(kap); kap.appendChild(canli);
      var t = turBul(secili), az = azHareket(), nefes = t.kod === 'nefes', yazi = el('p', { class: 'ml-adim', 'aria-hidden': 'true' }), alt = el('p', { class: 'ml-metin', 'aria-hidden': 'true' });
      var daire = nefes && !az ? el('div', { class: 'ml-daire', 'aria-hidden': 'true' }) : null, sure = el('div', { class: 'ml-sure rakam', 'aria-hidden': 'true' }, '1:00');
      var cubuk = el('div', { class: 'ml-cubuk', 'aria-hidden': 'true' }, el('i'));
      var cikis = ui.dugme('Çık', { tur: 'ikinci', tikla: function () { cik(false); } });
      cikis.setAttribute('data-ilk-odak', '');
      var not = nefes ? el('p', { class: 'ml-not ikincil' }, 'Baş dönerse bırak, normal nefes al.') : t.kod === 'esne' ? el('p', { class: 'ml-not ikincil' }, 'Ağrı olursa o adımı bırak.') : null;
      kap.appendChild(el('div', { class: 'ml-ic' }, el('p', { class: 'ml-baslik' }, t.ad), daire, yazi, alt, sure, cubuk, not, el('div', { class: 'dugmeler ml-dugme' }, cikis)));
      canli.textContent = nefes ? 'Nefes molası başladı. Dört saniye al, altı saniye ver.' : t.ad + ' molası başladı.';
      bas = Date.now(); adim = -1;
      var sonDurum = '';
      function tik() {
        if (!kap.isConnected) { durdur(); return; }
        var gecen = Date.now() - bas;
        if (gecen >= SURE) { bitis(); return; }
        sure.textContent = sureYaz(SURE - gecen);
        cubuk.firstChild.style.transform = 'scaleX(' + Math.min(1, gecen / SURE) + ')';
        if (nefes) {
          var d = (gecen % 10000), al = d < 4000, durum = al ? 'al' : 'ver';
          if (durum !== sonDurum) {
            sonDurum = durum; yazi.textContent = al ? 'Nefes al' : 'Nefes ver'; alt.textContent = al ? 'Dört saniye' : 'Altı saniye';
            if (daire) { void daire.offsetWidth; daire.style.transition = 'transform ' + (al ? 4 : 6) + 's ease-in-out'; daire.style.transform = 'scale(' + (al ? 1 : 0.55) + ')'; }
          }
        } else {
          var a = Math.min(2, Math.floor(gecen / (SURE / 3)));
          if (a !== adim) { adim = a; var s = ADIMLAR[t.kod][a]; yazi.textContent = s[0]; alt.textContent = s[1]; canli.textContent = (a + 1) + '. adım, 3 adımın ' + (a + 1) + '’i. ' + s[0] + '. ' + s[1]; }
        }
      }
      sayac = setInterval(tik, 200); tik();
      odakla(cikis);
    }

    function bitis() {
      durdur(); ui.bosalt(kap); kap.appendChild(canli);
      var d = ui.dugme(o.devam || 'Kapat', { tur: 'ana', simge: o.devam ? 'oynat' : null, tikla: function () { cik(true); } });
      d.setAttribute('data-ilk-odak', '');
      kap.appendChild(el('div', { class: 'ml-ic' }, el('p', { class: 'ml-baslik' }, 'Mola bitti'), el('p', { class: 'ml-metin' }, 'İstersen bir 60 saniye daha alabilirsin.'),
        el('div', { class: 'dugmeler ml-dugme' }, d, ui.dugme('Bir daha', { tur: 'ikinci', tikla: function () { secimEkrani(); } }))));
      canli.textContent = 'Mola bitti.';
      odakla(d);
    }
    secimEkrani();
    return kap;
  };

  /* Odak dışından açılış (Destek › Mola ve uyku): pencerede. */
  M.ac = function () {
    var panel = M.panel({ devam: 'Kapat', bitti: function () { if (p) p.kapat(); } }), p = ui.pencere({ baslik: '60 saniye mola', icerik: panel, genis: false });
    p.bitti.then(function () { panel.temizle(); });
    return p;
  };
})();
