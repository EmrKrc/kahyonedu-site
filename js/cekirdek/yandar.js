/* Kahyon Çalışma Masası · sol menüyü daralt / genişlet (13.12, başkan: "yer kaplıyor, açılıp kapanabilsin").
   Yalnız geniş ekranda (≥1024 px) görünür; telefonda alt menü kullanılır. Tercih bu cihazda (localStorage 'cm2_yan_dar') tutulur.
   Daralınca yalnız simgeler kalır; her öğenin adı title ve aria-label olarak okunur. Ağ isteği yok. */
(function () {
  'use strict';
  var ANAHTAR = 'cm2_yan_dar', kok = document.documentElement;
  function dar() { try { return window.localStorage.getItem(ANAHTAR) === '1'; } catch (e) { return false; } }
  function uygula(d) {
    if (d) kok.setAttribute('data-yan', 'dar'); else kok.removeAttribute('data-yan');
    var b = document.getElementById('yanDaralt');
    if (b) { b.setAttribute('aria-expanded', d ? 'false' : 'true'); b.setAttribute('aria-label', d ? 'Menüyü genişlet' : 'Menüyü daralt'); b.title = d ? 'Menüyü genişlet' : 'Menüyü daralt'; }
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
    var b = document.getElementById('yanDaralt');
    if (b) b.addEventListener('click', function () {
      var d = !dar();
      try { window.localStorage.setItem(ANAHTAR, d ? '1' : '0'); } catch (e) { /* özel gezinme */ }
      uygula(d);
    });
    uygula(dar());
    var m = document.getElementById('yanMenu');
    if (m && typeof MutationObserver === 'function') new MutationObserver(adlar).observe(m, { childList: true });
    adlar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', kur); else kur();
})();
