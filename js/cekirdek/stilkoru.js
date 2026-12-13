/* Kahyon · stil koruması (13.12.2026)
   Sorun: yayın sırasında (GitHub Pages birkaç dakika sürer) bir stil dosyası bir an gelmezse sayfa stilsiz açılıyordu
   (kocaman logo, düz yazılar). Üç katman:
   1) Sayfanın başındaki küçük satır içi stil gövdeyi gizler; ana stil dosyası yüklenince görünür yapar. Hiçbir şey
      çalışmasa bile 6 sn sonra gövde kendiliğinden görünür (CSS animasyonu; JS gerekmez).
   2) Bu betik sayfa yüklenince bütün stil dosyalarının gerçekten yüklendiğini denetler. Eksik varsa kısa bir
      "güncelleniyor" yazısı gösterir, eksik dosyayı ağdan tazeler ve sayfayı yeniden yükler (en çok 3 kez, artan bekleme).
   3) Servis çalışanı (sw.js) listedeki her dosya gelmeden yeni sürüme geçmez.
   Kişisel veri yok; yalnız sessionStorage'da deneme sayısı tutulur. */
(function () {
  'use strict';
  var ANAHTAR = 'kahyon-stil-deneme', EN_COK = 3;
  function al() { try { return +(sessionStorage.getItem(ANAHTAR) || 0); } catch (e) { return EN_COK; } }
  function koy(n) { try { if (n) sessionStorage.setItem(ANAHTAR, String(n)); else sessionStorage.removeItem(ANAHTAR); } catch (e) { /* yok say */ } }
  function stilDosyalari() {
    return [].filter.call(document.querySelectorAll('link[rel="stylesheet"]'), function (l) {
      return !l.hasAttribute('data-gec') && !/^print$/i.test(l.getAttribute('media') || '');
    });
  }
  function yuklu(l) {
    try { return !!(l.sheet && l.sheet.cssRules && l.sheet.cssRules.length); } catch (e) { return true; }
  }
  function goster() { if (document.body) document.body.style.visibility = 'visible'; }
  var kutu = null;
  function mesaj(metin, dugme) {
    if (!document.body) return;
    if (!kutu) {
      kutu = document.createElement('div');
      kutu.setAttribute('role', 'status');
      var s = kutu.style;
      s.position = 'fixed'; s.inset = '0'; s.zIndex = '2147483647'; s.display = 'flex'; s.flexDirection = 'column';
      s.alignItems = 'center'; s.justifyContent = 'center'; s.gap = '16px'; s.padding = '24px'; s.textAlign = 'center';
      s.background = '#011a21'; s.color = '#F4F8F5'; s.font = '17px/1.5 "Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif';
      s.visibility = 'visible';
      document.body.appendChild(kutu);
    }
    kutu.textContent = '';
    var p = document.createElement('p'); p.style.margin = '0'; p.style.maxWidth = '30em'; p.textContent = metin; kutu.appendChild(p);
    if (dugme) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Şimdi yenile';
      var t = b.style; t.minHeight = '48px'; t.padding = '10px 22px'; t.border = '0'; t.borderRadius = '12px';
      t.background = '#4FE3B1'; t.color = '#021219'; t.font = '600 17px/1 "Segoe UI",system-ui,sans-serif'; t.cursor = 'pointer';
      b.addEventListener('click', function () { koy(0); location.reload(); });
      kutu.appendChild(b);
    }
  }
  function denetle() {
    var eksik = stilDosyalari().filter(function (l) { return !yuklu(l); });
    if (!eksik.length) { koy(0); goster(); return; }
    var n = al();
    if (n >= EN_COK) {
      mesaj('Sayfa tam yüklenemedi. İnternet bağlantını kontrol edip yenile.', true);
      koy(0);
      return;
    }
    mesaj('Kısa bir güncelleme yapılıyor; sayfa birkaç saniye içinde kendiliğinden açılacak.', false);
    setTimeout(function () {
      var tazele = eksik.map(function (l) {
        return fetch(l.href, { cache: 'reload', credentials: 'same-origin' }).then(function (y) { return y.ok; }, function () { return false; });
      });
      Promise.all(tazele).then(function () { koy(n + 1); location.reload(); });
    }, 1200 * (n + 1));
  }
  function basla() { setTimeout(denetle, 250); }
  if (document.readyState === 'complete') basla(); else window.addEventListener('load', basla);
})();
