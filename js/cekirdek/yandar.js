/* Kahyon Çalışma Masası · sol menüyü daralt / genişlet (13.12, başkan: "yer kaplıyor, açılıp kapanabilsin").
   Geniş ekranda (≥1024 px) sol menünün logosuna basınca menü daralır/genişler; telefonda alt menü kullanılır. Tercih bu cihazda (localStorage 'cm2_yan_dar') tutulur.
   Daralınca yalnız simgeler kalır; her öğenin adı title ve aria-label olarak okunur. Ağ isteği yok. */
(function () {
  'use strict';
  var ANAHTAR = 'cm2_yan_dar', kok = document.documentElement;
  function dar() { try { return window.localStorage.getItem(ANAHTAR) === '1'; } catch (e) { return false; } }
  function genis() { return !window.matchMedia || window.matchMedia('(min-width:1024px)').matches; }
  function marka() { return document.querySelector('.yan .marka'); }
  function uygula(d) {
    if (d) kok.setAttribute('data-yan', 'dar'); else kok.removeAttribute('data-yan');
    var m = marka(); if (!m) return;
    if (genis()) {
      var ad = d ? 'Menüyü genişlet' : 'Menüyü daralt';
      m.setAttribute('role', 'button'); m.setAttribute('aria-expanded', d ? 'false' : 'true'); m.setAttribute('aria-controls', 'yanMenu'); m.setAttribute('aria-label', ad); m.title = ad;
    } else { ['role', 'aria-expanded', 'aria-controls', 'aria-label', 'title'].forEach(function (a) { m.removeAttribute(a); }); }
  }
  function adlar() {
    var m = document.getElementById('yanMenu'); if (!m) return;
    [].forEach.call(m.querySelectorAll('a.yan-oge'), function (a) {
      var s = a.querySelector('span'), ad = s ? s.textContent : '';
      if (ad && a.title !== ad) { a.title = ad; a.setAttribute('aria-label', ad); }
    });
  }
  uygula(dar());
  function kur() {
    /* Logo, geniş ekranda menüyü daraltıp genişletir (13.12 başkan: ayrı düğme kalabalık yapıyordu). "Bugün" menünün ilk öğesidir. */
    var m = marka();
    if (m) m.addEventListener('click', function (e) {
      if (!genis()) return;                       // telefonda logo eskisi gibi Bugün'e gider
      e.preventDefault();
      var d = !dar();
      try { window.localStorage.setItem(ANAHTAR, d ? '1' : '0'); } catch (x) { /* özel gezinme */ }
      uygula(d);
    });
    if (window.matchMedia) { var mq = window.matchMedia('(min-width:1024px)'); if (mq.addEventListener) mq.addEventListener('change', function () { uygula(dar()); }); }
    uygula(dar());
    var m = document.getElementById('yanMenu');
    if (m && typeof MutationObserver === 'function') new MutationObserver(adlar).observe(m, { childList: true });
    adlar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', kur); else kur();
})();
