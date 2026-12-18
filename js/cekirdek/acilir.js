/* js/cekirdek/acilir.js · Açılır bölümler (details/summary) için tek ortak yumuşak açılış-kapanış (14.12).
   Bütün sayfalar (masa, veli, öğretmen, nasıl, yönetim paneli) aynı kodu kullanır; her ekrana ayrı kod yazılmaz.
   Açılış: kutunun yüksekliği kapalı boydan açık boya ~300 ms (ease-out), içerik opacity + hafif kayma ile belirir.
   Kapanış: yükseklik ~240 ms (ease-in) 0'a yakın boya iner, içerik solar; açık özelliği (open) animasyon BİTTİKTEN sonra kalkar.
   Animasyonda yalnız height + opacity/transform değişir; ölçüm tek seferde (açılış/kapanış başında) yapılır, kare başına okuma yoktur.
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
      if (bitti) return; bitti = true; clearTimeout(tm);
      d.removeEventListener('transitionend', bit);
      d.style.height = eski.h; d.style.overflow = eski.o; d.style.boxSizing = eski.b; d.style.transition = eski.t;
      d.classList.remove('ac-gir', 'ac-kapaniyor');
      if (!ac) d.removeAttribute('open');
      d._acHareket = false; CM.acAnim = Math.max(0, CM.acAnim - 1);
      if (CM.dengele && CM.dengele.yenile) CM.dengele.yenile(d);
    }
    function bit(e) { if (e.target === d && e.propertyName === 'height') son(); }
    d.addEventListener('transitionend', bit);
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
    hareket(d, !d.open);
  }, true);

  CM.acilir = { sureAc: SURE_AC, sureKapa: SURE_KAPA };
})();
