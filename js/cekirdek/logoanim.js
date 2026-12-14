/* Kahyon Çalışma Masası · logo canlandırması yardımcısı: animasyon yalnız görünürken oynasın.
   Sekme gizliyse <html data-gizli> (CSS animasyonları durdurur); logo ekran dışındaysa .lg-dur sınıfı. Veri okumaz, ağa bağlanmaz. */
(function () {
  'use strict';
  var kok = document.documentElement;
  function gizli() { if (document.hidden) kok.setAttribute('data-gizli', ''); else kok.removeAttribute('data-gizli'); }
  document.addEventListener('visibilitychange', gizli); gizli();
  if (!('IntersectionObserver' in window)) return;
  var gozcu = new IntersectionObserver(function (L) { L.forEach(function (e) { e.target.classList.toggle('lg-dur', !e.isIntersecting); }); });
  function tara() {
    var L = document.querySelectorAll('.ks-logo,.ks-logo-k,.marka,.yn-logo,.yn-giris-logo');
    for (var i = 0; i < L.length; i++) if (!L[i].__lg) { L[i].__lg = 1; gozcu.observe(L[i]); }
  }
  function basla() { tara(); try { new MutationObserver(tara).observe(document.body, { childList: true, subtree: true }); } catch (e) { /* yok say */ } }
  if (document.body) basla(); else document.addEventListener('DOMContentLoaded', basla);
})();
