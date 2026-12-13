/* Kahyon · stil koruması (13.12.2026)
   Sorun: yayın sırasında (GitHub Pages birkaç dakika sürer) bir stil dosyası bir an gelmezse sayfa stilsiz açılıyordu
   (kocaman logo, düz yazılar). Üç katman:
   1) Sayfanın başındaki küçük satır içi stil gövdeyi gizler; ana stil dosyası yüklenince görünür yapar. Hiçbir şey
      çalışmasa bile 6 sn sonra gövde kendiliğinden görünür (CSS animasyonu; JS gerekmez).
   2) Bu betik sayfa yüklenince bütün stil dosyalarının gerçekten yüklendiğini denetler. Eksik varsa kısa bir
      "güncelleniyor" yazısı gösterir, eksik dosyayı sayfayı yenilemeden yeni adresle yeniden bağlar (artan aralıklarla ~2,5 dk; sonra "Şimdi yenile").
   3) Servis çalışanı (sw.js) listedeki her dosya gelmeden yeni sürüme geçmez.
   Kişisel veri yok; yalnız sessionStorage'da deneme sayısı tutulur. */
(function () {
  'use strict';
  /* 13.12 gece: yayın 1–3 dk sürebildiği için yeniden deneme artan aralıklarla ~2,5 dk sürer; bu sırada logolu,
     sakin bir "güncelleniyor" ekranı görünür (stil dosyası olmadan da çalışır: biçim yalnız JS ile verilir). */
  var ANAHTAR = 'kahyon-stil-deneme', BEKLE = [2, 4, 7, 12, 20, 30, 40, 40];   // sn
  var LOGO = '<svg viewBox="2 2 44 44" width="84" height="84" aria-hidden="true" focusable="false"><rect x="2" y="2" width="44" height="44" rx="11" fill="#4FE3B1"/><path d="M24 9.5 A14.5 14.5 0 0 0 24 38.5" fill="none" stroke="#021219" stroke-width="3.4" stroke-linecap="round"/><g fill="#021219"><circle cx="29.6" cy="10.6" r="1.85"/><circle cx="34.6" cy="13.8" r="1.85"/><circle cx="37.8" cy="18.7" r="1.85"/><circle cx="37.8" cy="29.3" r="1.85"/><circle cx="34.6" cy="34.2" r="1.85"/><circle cx="29.6" cy="37.4" r="1.85"/></g><circle cx="38.5" cy="24" r="2.15" fill="#fff"/><path d="M19.5 16 V32 M21 24.5 L28.5 16 M23.5 22.5 L29 32" fill="none" stroke="#021219" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function al() { try { return +(sessionStorage.getItem(ANAHTAR) || 0); } catch (e) { return BEKLE.length; } }
  function koy(n) { try { if (n) sessionStorage.setItem(ANAHTAR, String(n)); else sessionStorage.removeItem(ANAHTAR); } catch (e) { /* yok say */ } }
  function stilDosyalari() {
    return [].filter.call(document.querySelectorAll('link[rel="stylesheet"]'), function (l) {
      // Yalnız sitenin kendi stil dosyaları: tarayıcı eklentilerinin (ör. çeviri, reklam engelleyici) eklediği
      // stiller denetlenmez; boş bir eklenti stili yüzünden ekran yanlışlıkla "güncelleniyor"da kalmasın.
      var kendi = false; try { kendi = new URL(l.href, location.href).origin === location.origin; } catch (e) { /* yok say */ }
      return kendi && !l.hasAttribute('data-gec') && !l.hasAttribute('data-kahyon-yeni') && !/^print$/i.test(l.getAttribute('media') || '');
    });
  }
  function yuklu(l) {
    try { return !!(l.sheet && l.sheet.cssRules && l.sheet.cssRules.length); } catch (e) { return true; }
  }
  function goster() { if (document.body) document.body.style.visibility = 'visible'; }
  var kutu = null, metinP = null, altP = null, noktalar = null, zamanlayici = null;
  function stil(e, o) { for (var k in o) e.style[k] = o[k]; return e; }
  function ekran(baslik, alt, dugme) {
    if (!document.body) return;
    if (!kutu) {
      kutu = stil(document.createElement('div'), { position: 'fixed', inset: '0', zIndex: '2147483647', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: '18px', padding: '24px', textAlign: 'center', visibility: 'visible',
        background: 'radial-gradient(circle at 50% 38%, #0b3a3a 0%, #011a21 62%)', color: '#F4F8F5',
        font: '17px/1.5 "Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif' });
      kutu.setAttribute('role', 'status'); kutu.setAttribute('aria-live', 'polite');
      var logo = document.createElement('div'); logo.innerHTML = LOGO;
      stil(logo, { filter: 'drop-shadow(0 8px 28px rgba(79,227,177,.35))' });
      if (logo.animate && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        logo.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-6px)' }, { transform: 'translateY(0)' }], { duration: 2600, iterations: Infinity, easing: 'ease-in-out' });
      }
      metinP = stil(document.createElement('p'), { margin: '0', maxWidth: '28em', fontSize: '19px', fontWeight: '600' });
      altP = stil(document.createElement('p'), { margin: '0', maxWidth: '30em', color: '#C9DCD6', fontSize: '15px' });
      noktalar = stil(document.createElement('div'), { display: 'flex', gap: '8px' });
      for (var i = 0; i < 3; i++) {
        var n = stil(document.createElement('span'), { width: '9px', height: '9px', borderRadius: '50%', background: '#4FE3B1', opacity: '.35' });
        if (n.animate) n.animate([{ opacity: .3 }, { opacity: 1 }, { opacity: .3 }], { duration: 1200, delay: i * 200, iterations: Infinity });
        noktalar.appendChild(n);
      }
      kutu.appendChild(logo); kutu.appendChild(metinP); kutu.appendChild(noktalar); kutu.appendChild(altP);
      document.body.appendChild(kutu);
    }
    metinP.textContent = baslik; altP.textContent = alt || '';
    noktalar.style.display = dugme ? 'none' : 'flex';
    var eski = kutu.querySelector('button'); if (eski) eski.remove();
    if (dugme) {
      var b = stil(document.createElement('button'), { minHeight: '48px', padding: '10px 24px', border: '0', borderRadius: '12px',
        background: '#4FE3B1', color: '#021219', font: '600 17px/1 "Segoe UI",system-ui,sans-serif', cursor: 'pointer' });
      b.type = 'button'; b.textContent = 'Şimdi yenile';
      b.addEventListener('click', function () { koy(0); location.reload(); });
      kutu.appendChild(b);
    }
  }
  function geriSay() {
    altP.textContent = 'Yeni sürüm yükleniyor. Birkaç saniye içinde kendiliğinden açılacak.';
  }
  /* Eksik stil dosyasını sayfayı yenilemeden, önbelleği aşan yeni bir adresle yeniden bağlar.
     Hepsi yüklenirse ekran kalkar; yüklenmeyen kalırsa artan aralıkla yeniden dener (~2,5 dk), sonra "Şimdi yenile". */
  function yenidenBagla(eksik) {
    return Promise.all(eksik.map(function (l) {
      return new Promise(function (coz) {
        var y = document.createElement('link'); y.rel = 'stylesheet'; y.setAttribute('data-kahyon-yeni', '');
        var adres = l.href.split('#')[0]; y.href = adres + (adres.indexOf('?') < 0 ? '?' : '&') + '_k=' + Date.now();
        var bitti = false;
        function son(ok) { if (bitti) return; bitti = true; if (ok && yuklu(y)) { l.parentNode && l.parentNode.removeChild(l); coz(true); } else { y.parentNode && y.parentNode.removeChild(y); coz(false); } }
        y.onload = function () { son(true); }; y.onerror = function () { son(false); };
        setTimeout(function () { son(false); }, 15000);
        l.parentNode.insertBefore(y, l.nextSibling);
      });
    }));
  }
  function dene(n) {
    if (n >= BEKLE.length) {
      ekran('Sayfa şu an açılamadı', 'İnternet bağlantını kontrol edip yenile. Sorun sürerse birkaç dakika sonra yeniden dene.', true);
      koy(0); return;
    }
    geriSay();
    setTimeout(function () {
      var eksik = stilDosyalari().filter(function (l) { return !yuklu(l); });
      if (!eksik.length) { kapat(); return; }
      yenidenBagla(eksik).then(function (s) { if (s.every(Boolean)) kapat(); else dene(n + 1); });
    }, BEKLE[n] * 1000);
  }
  function kapat() {
    koy(0); goster();
    if (kutu) { var k = kutu; kutu = null; if (k.animate) { k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).onfinish = function () { k.remove(); }; } else k.remove(); }
  }
  function denetle() {
    var eksik = stilDosyalari().filter(function (l) { return !yuklu(l); });
    if (!eksik.length) { koy(0); goster(); return; }
    ekran('Kısa bir güncelleme yapılıyor', '', false);
    dene(0);
  }
  function basla() { setTimeout(denetle, 250); }
  if (document.readyState === 'complete') basla(); else window.addEventListener('load', basla);
})();
