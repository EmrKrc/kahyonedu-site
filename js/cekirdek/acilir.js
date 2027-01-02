/* js/cekirdek/acilir.js · Açılır bölümler (details/summary) için tek ortak yumuşak açılış-kapanış (14.12).
   Bütün sayfalar (masa, veli, öğretmen, nasıl, yönetim paneli) aynı kodu kullanır; her ekrana ayrı kod yazılmaz.
   Açılış: kutunun yüksekliği kapalı boydan açık boya ~300 ms (ease-out), içerik opacity + hafif kayma ile belirir.
   Kapanış: yükseklik ~240 ms (ease-in) 0'a yakın boya iner, içerik solar; açık özelliği (open) animasyon BİTTİKTEN sonra kalkar.
   Animasyonda yalnız height + opacity/transform değişir; ölçüm tek seferde (açılış/kapanış başında) yapılır, kare başına okuma yoktur.
   Açılır kart (20.12): CM.acilir.kart(...) hazır bir .kart bölümünü aynı düzenekle açılır kapanır yapar (dosyanın alt yarısı).
   Hareket azaltılmışsa tarayıcının kendi (anında) davranışı kalır. İki sütun dengeleyici (dengele.js) animasyon sürerken CM.acAnim > 0 görür. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  if (CM.acilir) return;
  var azalt = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var SURE_AC = 300, SURE_KAPA = 240;
  CM.acAnim = 0;

  function hareket(d, ac) {
    var h0 = d.getBoundingClientRect().height, h1, eski = { h: d.style.height, o: d.style.overflow, b: d.style.boxSizing, t: d.style.transition };
    if (ac) { d.setAttribute('open', ''); h1 = d.getBoundingClientRect().height; }
    else { d.removeAttribute('open'); h1 = d.getBoundingClientRect().height; d.setAttribute('open', ''); }
    if (Math.abs(h1 - h0) < 2) { if (!ac) d.removeAttribute('open'); return; }
    var sure = ac ? SURE_AC : SURE_KAPA, bitti = false, tm = 0;
    d._acHareket = true; CM.acAnim++;
    d.classList.add(ac ? 'ac-gir' : 'ac-kapaniyor');
    d.style.boxSizing = 'border-box'; d.style.overflow = 'hidden'; d.style.height = h0 + 'px';
    void d.offsetHeight;   // başlangıç boyu çizime girsin
    d.style.transition = 'height ' + sure + 'ms ' + (ac ? 'cubic-bezier(0,0,.2,1)' : 'cubic-bezier(.4,0,1,1)');
    d.style.height = h1 + 'px';
    function son() {
      if (bitti) return; bitti = true; clearTimeout(tm); d._acBitir = null;
      d.removeEventListener('transitionend', bit);
      d.style.height = eski.h; d.style.overflow = eski.o; d.style.boxSizing = eski.b; d.style.transition = eski.t;
      d.classList.remove('ac-gir', 'ac-kapaniyor');
      if (!ac) d.removeAttribute('open');
      d._acHareket = false; CM.acAnim = Math.max(0, CM.acAnim - 1);
      if (CM.dengele && CM.dengele.yenile) CM.dengele.yenile(d);
    }
    function bit(e) { if (e.target === d && e.propertyName === 'height') son(); }
    d.addEventListener('transitionend', bit); d._acBitir = son;
    tm = setTimeout(son, sure + 90);
  }

  document.addEventListener('click', function (ev) {
    var t = ev.target, s = t && t.closest ? t.closest('summary') : null;
    if (!s || azalt.matches) return;
    var d = s.parentNode;
    if (!d || d.tagName !== 'DETAILS' || s !== d.firstElementChild) return;
    var ic = t.closest('a,button,input,select,textarea,label');   // başlığın içindeki gerçek denetimler kendi işini yapar
    if (ic && s.contains(ic) && ic !== s) return;
    ev.preventDefault();
    if (d._acHareket) return;   // animasyon sürerken yeni tıklama beklemeye alınmaz, yok sayılır (zıplama olmasın)
    var yon = !d.open;
    if (d._ack) kisiSecti(d, yon);
    hareket(d, yon);
  }, true);

  /* ---------- açılır kart ----------
     CM.acilir.kart(section.kart, { ekran, kod, ilk, hep, ozet }) → aynı section; ilk çocuğu (h2.kart-baslik ya da düğmesiz .kart-ust) başlık olur,
     gerisi <details> içine alınır. Kart içeriği taşınır, yeniden kurulmaz: yarım yazılan form kapanınca da yerinde durur.
       ekran + kod : görünüm seçiminin anahtarı. Yalnız bu cihazda (localStorage 'cm2_acikkart') durur; kayda, yedeğe, eşitlemeye girmez.
       ilk : telefon ve tablette ilk hâli açık mı. Bilgisayarda ilk hâl her zaman açıktır.
       kapali : bir kez okunup geçilen bilgi; ilk hâli bilgisayarda da kapalıdır, kişi açarsa açık kalır.
       acik, secildi(ac) : seçim kayıtta duruyorsa (ör. Bugün'ün öbekleri, öteki cihazlara da geçer) ilk hâl ve kişinin seçimini bildiren işlev.
       ozet : kapalıyken başlığın altındaki tek satır: 'metin' | { metin, uyari: true } | işlev (kapanınca yeniden okunur).
     CM.acilir.ozet(section, ozet) özeti sonradan değiştirir · ac(öğe, {kaydir, odak}) öğenin içinde durduğu kapalı bölümleri açar
     · hepsi(kap, açıkMı) · cubuk(kapİşlevi) "Hepsini aç / Hepsini kapat". */
  var ANAHTAR = 'cm2_acikkart', bellek = null, gecici = {}, gecYer = bolge();
  function bolge() { return String(window.location.hash || '').replace(/^#\/?/, '').split('/')[0]; }
  /* Bağlantıyla açılan kart, kişi o ekrandan çıkana kadar açık kalır (yeniden çizimde kapanmaz); kalıcı seçim sayılmaz. */
  window.addEventListener('hashchange', function () { var y = bolge(); if (y !== gecYer) { gecYer = y; gecici = {}; } });
  function oku() { if (bellek) return bellek; try { var o = JSON.parse(window.localStorage.getItem(ANAHTAR) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  function yaz(L) {
    var o = oku();
    L.forEach(function (x) { if (!o[x[0]] || typeof o[x[0]] !== 'object') o[x[0]] = {}; o[x[0]][x[1]] = x[2] ? 1 : 0; });
    try { window.localStorage.setItem(ANAHTAR, JSON.stringify(o)); } catch (e) { bellek = o; }      /* tarayıcı saklamaya izin vermiyorsa seçim sayfa açık kaldıkça bellekte durur */
  }
  /* Telefon ya da tablet mi? Cevap saklanır: ekran çizilirken her kart için yeniden sorulunca tarayıcı sayfayı her seferinde baştan ölçüyordu (27.12).
     Pencere boyu ya da dokunma biçimi değişince (yan çevirme, klavye takma) yeniden sorulur. */
  var eldeSon = null, dokunma = null;
  function eldeUnut() { eldeSon = null; }
  try { dokunma = window.matchMedia ? window.matchMedia('(pointer: coarse)') : null; if (dokunma) { if (dokunma.addEventListener) dokunma.addEventListener('change', eldeUnut); else if (dokunma.addListener) dokunma.addListener(eldeUnut); } } catch (e) { /* yok say */ }
  window.addEventListener('resize', eldeUnut, true);
  function elde() {
    if (eldeSon !== null) return eldeSon;
    var o = CM.ortam ? CM.ortam() : null;
    return (eldeSon = !!(o && o.cihaz !== 'pc') || window.innerWidth < 768 || !!(dokunma && dokunma.matches));
  }
  function ozetYaz(d) {
    var a = d._ack, o = a.ozet;
    try { if (typeof o === 'function') o = o(); } catch (e) { o = null; }
    if (typeof o === 'string') o = { metin: o };
    var m = o && o.metin ? o.metin : '', u = !!(o && o.uyari);
    if (a.ozetEl.textContent !== m) a.ozetEl.textContent = m;
    a.ozetEl.classList.toggle('uyari', u);
  }
  function durum(d, ac) { d._ack.acik = ac; d.parentNode.setAttribute('data-ack', ac ? 'acik' : 'kapali'); if (!ac) ozetYaz(d); }
  function kisiSecti(d, ac) {
    if (d._ack.acik === ac) return;
    durum(d, ac); delete gecici[d._ack.ekran + '/' + d._ack.kod]; yaz([[d._ack.ekran, d._ack.kod, ac]]);
    if (d._ack.secildi) { try { d._ack.secildi(ac); } catch (e) { console.error(e); } }
  }
  function kart(k, s) {
    if (!k || k.querySelector('.ack')) return k;
    var ui = CM.ui, el = ui.el, bas = k.firstElementChild, ic = el('div', { class: 'ack-ic' });
    if (!bas) return k;
    if (bas.classList.contains('kart-ust') && bas.querySelector('button,a,input,select')) bas = k.insertBefore(bas.querySelector('h2,h3'), bas);   // yanındaki düğmeler açılan bölümde kalır
    while (bas.nextSibling) ic.appendChild(bas.nextSibling);
    [bas].concat([].slice.call(bas.querySelectorAll('[tabindex]'))).forEach(function (x) { x.removeAttribute('tabindex'); });   // odak başlığa değil, düğme görevi gören özet satırına gider
    var ozetEl = el('span', { class: 'ack-ozet' }), hatir = (oku()[s.ekran] || {})[s.kod], ad = s.ekran + '/' + s.kod;
    var ac = gecici[ad] ? true : typeof s.acik === 'boolean' ? s.acik : hatir === 1 ? true : hatir === 0 ? false : s.kapali ? false : (elde() ? !!s.ilk : true);
    var d = el('details', { class: 'ack', open: ac }, el('summary', el('span', { class: 'ack-bas' }, bas, ozetEl), ui.simge('okasagi', { boyut: 22, sinif: 'ack-ok' })), ic);
    d._ack = { ekran: s.ekran, kod: s.kod, ozet: s.ozet, ozetEl: ozetEl, acik: ac, secildi: s.secildi || null };
    k.appendChild(d); k.classList.add('ack-kart'); durum(d, ac); if (ac) ozetYaz(d);
    /* Hareket azaltılmışsa ya da tarayıcı kendisi açarsa (sayfada bul) seçim buradan öğrenilir. */
    d.addEventListener('toggle', function () { if (!d._acHareket) kisiSecti(d, d.open); });
    return k;
  }
  function ayarla(d, ac) {   // animasyonsuz
    if (d._acBitir) d._acBitir();
    if (d._ack) durum(d, ac);
    d.open = ac;
  }
  function ac(h, s) {
    if (!h || !h.closest) return null;
    s = s || {};
    var k = h.closest('.ack-kart'), d, degisti = false;
    if (h === k) h = k.querySelector('.ack > summary');
    for (d = h.closest('details'); d; d = d.parentNode && d.parentNode.closest ? d.parentNode.closest('details') : null) {
      if (d.open && !d.classList.contains('ac-kapaniyor')) continue;
      if (d._ack) gecici[d._ack.ekran + '/' + d._ack.kod] = true;
      ayarla(d, true); degisti = true;
    }
    if (degisti && CM.dengele && CM.dengele.yenile) CM.dengele.yenile(h);
    function odakla() { if (s.odak !== false && k) { try { k.querySelector('.ack > summary').focus({ preventScroll: true }); } catch (e) { /* yok say */ } } }
    if (s.kaydir !== false) kaydir(k || h, odakla); else odakla();
    return k;
  }
  /* Kartı üst çubuğun hemen altına getirir. Ekran yeni açıldıysa kartlar birkaç karede yerleşir: kişi bu sırada kendisi kaydırmadıysa yer bir kez daha düzeltilir. */
  function kaydir(k, ilk) {
    var kes = false, n = 0;
    function dur() { kes = true; }
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (a) { window.addEventListener(a, dur, { passive: true, capture: true, once: true }); });
    function git() {
      if (!n && k.isConnected) ilk();   // kabuk yeni ekranda odağı önce sayfa başlığına verir; kartın başlığı ondan sonra alır
      if (kes || !k.isConnected) return;
      var pay = parseFloat(window.getComputedStyle(document.documentElement).scrollPaddingTop) || 0, y = Math.max(0, Math.round(k.getBoundingClientRect().top + window.scrollY - pay));
      if (Math.abs(y - window.scrollY) > 2) { if (CM.kay) CM.kay(y, false); else window.scrollTo(0, y); }
      if (++n < 4) setTimeout(git, n < 2 ? 60 : 350); else ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (a) { window.removeEventListener(a, dur, { capture: true }); });
    }
    window.requestAnimationFrame(git);
  }
  function hepsi(kap, acik) {
    var L = [].slice.call(kap.querySelectorAll('.ack')), y = window.scrollY;
    L.forEach(function (d) { delete gecici[d._ack.ekran + '/' + d._ack.kod]; ayarla(d, acik); });
    yaz(L.map(function (d) { return [d._ack.ekran, d._ack.kod, acik]; }));
    if (CM.dengele && CM.dengele.sifirla) CM.dengele.sifirla(kap);
    [].forEach.call(kap.querySelectorAll('.sutunlu'), function (s) { if (s._dagit) s._dagit(); });
    if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);
  }
  function cubuk(kapBul) {
    var ui = CM.ui;
    function d(ad, acik) { return ui.dugme(ad, { tur: 'sade', tikla: function () { var k = kapBul(); if (k) hepsi(k, acik); } }); }
    return ui.el('div', { class: 'ack-cubuk', role: 'group', 'aria-label': 'Bütün kartlar', 'data-dengele': 'tam' }, d('Hepsini aç', true), d('Hepsini kapat', false));
  }

  CM.acilir = { sureAc: SURE_AC, sureKapa: SURE_KAPA, kart: kart, ozet: function (k, o) { var d = k.querySelector('.ack'); if (d) { d._ack.ozet = o; ozetYaz(d); } }, ac: ac, hepsi: hepsi, cubuk: cubuk };
})();
