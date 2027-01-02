/* Kahyon Çalışma Masası · kaydırma yardımcısı ve "yukarı çık" düğmesi (13.12).
   Dokunmatik yüzey ya da parmakla sayfa hâlâ kayarken yapılan kaydırma tarayıcıda iptal ediliyor ya da sayfa yeniden aşağı kayıyordu
   (menüye basınca yeni sayfa aşağıda açılıyor, yukarı düğmesi ilk basışta çalışmıyor gibi görünüyordu). CM.kay(y, yumusak): önce süren
   kayma bir karede durdurulur, sonra kaydırma kare kare yapılır; her basış kesin işler. Kişi bu sırada kendisi kaydırırsa durulur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  function azHareket() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  var calisan = 0;
  CM.kay = function (y, yumusak) {
    var h = document.documentElement, no = ++calisan;
    h.style.overflow = 'hidden';
    requestAnimationFrame(function () {
      h.style.overflow = '';
      if (no !== calisan) return;
      var bas = window.scrollY, fark = (y || 0) - bas, sure = (!yumusak || azHareket()) ? 0 : Math.min(600, Math.max(260, Math.abs(fark) * 0.25)), t0 = performance.now(), dur = false;
      function kes() { dur = true; }
      window.addEventListener('wheel', kes, { passive: true, once: true });
      window.addEventListener('touchstart', kes, { passive: true, once: true });
      function bitir() { window.removeEventListener('wheel', kes); window.removeEventListener('touchstart', kes); }
      function adim(an) {
        if (dur || no !== calisan) { bitir(); return; }
        var o = sure ? Math.min(1, (an - t0) / sure) : 1, e = o < 0.5 ? 4 * o * o * o : 1 - Math.pow(-2 * o + 2, 3) / 2;
        window.scrollTo(0, Math.round(bas + fark * e));
        if (o < 1) requestAnimationFrame(adim); else bitir();
      }
      adim(performance.now());
    });
  };

  /* Yukarı çık: bir ekran aşağı inince belirir; tanıtım sayfalarında ve masada. */
  function kur() {
    if (document.getElementById('basaDon')) return;
    var d = document.createElement('button');
    d.type = 'button'; d.id = 'basaDon'; d.className = 'basa-don'; d.setAttribute('aria-label', 'Sayfanın başına çık'); d.title = 'Başa çık';
    d.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    d.addEventListener('click', function () {
      CM.kay(0, true);
      var h = document.querySelector('#karsilama .ks-h1, #ekranBaslik, h1');
      if (h) setTimeout(function () { try { h.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }, 650);
    });
    document.body.appendChild(d);
    var bekle = false, onceki = window.scrollY, yon = 0, sus = null;
    function guncelle() { bekle = false; var y = window.scrollY, f = y - onceki;
      /* aşağı okurken sağdaki artıların üstünü örtmez: yukarı kaydırınca ya da sayfanın en altında belirir (19.12) */
      if (Math.abs(f) > 6) { yon = f > 0 ? 1 : -1; onceki = y; }
      var dip = y + window.innerHeight >= document.documentElement.scrollHeight - 48;
      var acik = y > window.innerHeight * 0.9 && (yon < 0 || dip) && !document.querySelector('dialog[open]:not(.ks)'); d.classList.toggle('gorunur', acik); d.tabIndex = acik ? 0 : -1;
      /* Kaydırma durunca iki buçuk saniye sonra çekilir: altındaki grafiği, düğmeyi örtülü bırakmaz (1.1). Sayfanın sonunda kendi yeri ayrıldığı için durur. */
      clearTimeout(sus); if (acik && !dip) sus = setTimeout(function () { if (d.matches(':hover') || document.activeElement === d) return; yon = 0; d.classList.remove('gorunur'); d.tabIndex = -1; }, 2500);
      /* Okun durduğu yer sayfanın sonunda boş kalsın (23.12): son satırdaki düğmenin üstünü örtmez. Yer, ok çıkmadan önce ayrılır; sayfanın başına dönünce kalkar (ikisi de görünmeyen yerde). */
      if (y > window.innerHeight * 0.5) document.body.classList.add('bd-yer'); else if (y < window.innerHeight * 0.2) document.body.classList.remove('bd-yer'); }
    window.addEventListener('scroll', function () { if (!bekle) { bekle = true; requestAnimationFrame(guncelle); } }, { passive: true });
    window.addEventListener('resize', guncelle);
    guncelle();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', kur); else kur();
})();
