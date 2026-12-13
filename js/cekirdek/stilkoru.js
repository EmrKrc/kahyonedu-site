/* Kahyon · stil koruması (sessiz, 13.12 gece).
   Önceki sürüm sayfayı gizleyip "güncelleme yapılıyor" ekranı gösteriyordu; bazı tarayıcılarda (eklentilerin eklediği adressiz
   stil bağlantıları yüzünden) yanlışlıkla tetiklendi. Kaldırıldı: artık hiçbir şey gizlenmez, ekrana hiçbir şey çıkmaz.
   Yalnız: sitenin KENDİ .css dosyalarından biri yüklenmemişse, onu sayfayı yenilemeden yeni adresle en çok 3 kez sessizce yeniden bağlar. */
(function () {
  'use strict';
  if (document.body) document.body.style.visibility = 'visible';
  function bizim(l) {
    var h = l.getAttribute('href') || '';
    if (!/\.css(\?|#|$)/i.test(h)) return false;
    try { return new URL(h, location.href).origin === location.origin; } catch (e) { return false; }
  }
  function yuklu(l) { try { return !!(l.sheet && l.sheet.cssRules && l.sheet.cssRules.length); } catch (e) { return true; } }
  function eksikler() {
    return [].filter.call(document.querySelectorAll('link[rel="stylesheet"]'), function (l) {
      return bizim(l) && !l.hasAttribute('data-gec') && !l.hasAttribute('data-kahyon-yeni') && !/^print$/i.test(l.getAttribute('media') || '') && !yuklu(l);
    });
  }
  var BEKLE = [2, 6, 15];
  function dene(n) {
    if (!eksikler().length || n >= BEKLE.length) return;
    setTimeout(function () {
      eksikler().forEach(function (l) {
        var y = document.createElement('link'); y.rel = 'stylesheet'; y.setAttribute('data-kahyon-yeni', '');
        var a = l.href.split('#')[0]; y.href = a + (a.indexOf('?') < 0 ? '?' : '&') + '_k=' + Date.now();
        y.onload = function () { if (yuklu(y) && l.parentNode) l.parentNode.removeChild(l); };
        y.onerror = function () { if (y.parentNode) y.parentNode.removeChild(y); };
        if (l.parentNode) l.parentNode.insertBefore(y, l.nextSibling);
      });
      dene(n + 1);
    }, BEKLE[n] * 1000);
  }
  function basla() { if (document.body) document.body.style.visibility = 'visible'; dene(0); }
  if (document.readyState === 'complete') basla(); else window.addEventListener('load', basla);
})();
