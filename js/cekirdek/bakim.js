/* Kahyon · bakım ekranı (yalnız elle açılır).
   Varsayılan KAPALI. Açmak için sitenin kökündeki bakim.json içinde "acik": true yapılıp yayınlanır, kapatmak için false.
   Sayfa açılınca bakim.json (önbelleği aşan sorgu parametresiyle, cache: no-store) okunur:
   - acik true ise tam ekran bakım kutusu gösterilir ve 60 saniyede bir yeniden bakılır; acik false olunca sayfa bir kez yenilenir.
   - İstek başarısızsa, ağ yoksa, dosya yoksa (404) ya da JSON bozuksa HİÇBİR ŞEY yapılmaz; sayfa asla engellenmez.
   Sayfa önceden gizlenmez; kutu yalnız yanıt acik:true gelirse eklenir. Kişisel veri yok, depolama yok. */
(function () {
  'use strict';
  /* bakim.json sitenin kökünde durur; bu betik js/cekirdek/ altındaysa o kısım atılır. */
  var KOK = (function () {
    try { var s = document.currentScript && document.currentScript.src; if (s) return s.replace(/[^\/]*(\?.*)?$/, '').replace(/js\/cekirdek\/$/, ''); } catch (e) { /* yok say */ }
    return '';
  })();
  var LOGO = '<svg viewBox="2 2 44 44" width="84" height="84" aria-hidden="true" focusable="false"><rect x="2" y="2" width="44" height="44" rx="11" fill="#4FE3B1"/><path d="M24 9.5 A14.5 14.5 0 0 0 24 38.5" fill="none" stroke="#021219" stroke-width="3.4" stroke-linecap="round"/><g fill="#021219"><circle cx="29.6" cy="10.6" r="1.85"/><circle cx="34.6" cy="13.8" r="1.85"/><circle cx="37.8" cy="18.7" r="1.85"/><circle cx="37.8" cy="29.3" r="1.85"/><circle cx="34.6" cy="34.2" r="1.85"/><circle cx="29.6" cy="37.4" r="1.85"/></g><circle cx="38.5" cy="24" r="2.15" fill="#fff"/><path d="M19.5 16 V32 M21 24.5 L28.5 16 M23.5 22.5 L29 32" fill="none" stroke="#021219" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var kutu = null, baslikP = null, altP = null, gosterildi = false;
  function stil(e, o) { for (var k in o) e.style[k] = o[k]; return e; }
  function sakin() { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function yaz(bas, alt) {
    var b = (typeof bas === 'string' && bas) ? bas : 'Kısa bir bakım yapılıyor';
    var a = (typeof alt === 'string') ? alt : 'Birazdan kendiliğinden açılacak.';
    if (!kutu) {
      if (!document.body) return;
      kutu = stil(document.createElement('div'), { position: 'fixed', top: '0', right: '0', bottom: '0', left: '0', zIndex: '2147483647',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '18px', padding: '24px',
        textAlign: 'center', overflow: 'auto',
        background: 'radial-gradient(circle at 50% 38%, #0b3a3a 0%, #011a21 62%)', color: '#F4F8F5',
        font: '17px/1.5 "Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif' });
      kutu.setAttribute('role', 'status'); kutu.setAttribute('aria-live', 'polite');
      kutu.setAttribute('data-kahyon-bakim', '');
      var logo = document.createElement('div'); logo.innerHTML = LOGO;
      stil(logo, { filter: 'drop-shadow(0 8px 28px rgba(79,227,177,.35))' });
      var hareket = !sakin();
      if (hareket && logo.animate) {
        logo.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-6px)' }, { transform: 'translateY(0)' }], { duration: 2600, iterations: Infinity, easing: 'ease-in-out' });
      }
      baslikP = stil(document.createElement('p'), { margin: '0', maxWidth: '28em', fontSize: '20px', fontWeight: '600' });
      altP = stil(document.createElement('p'), { margin: '0', maxWidth: '30em', color: '#C9DCD6', fontSize: '16px' });
      var noktalar = stil(document.createElement('div'), { display: 'flex', gap: '8px' });
      noktalar.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 3; i++) {
        var n = stil(document.createElement('span'), { width: '9px', height: '9px', borderRadius: '50%', background: '#4FE3B1', display: 'block' });
        if (hareket && n.animate) n.animate([{ opacity: 0.3 }, { opacity: 1 }, { opacity: 0.3 }], { duration: 1200, delay: i * 200, iterations: Infinity });
        noktalar.appendChild(n);
      }
      kutu.appendChild(logo); kutu.appendChild(baslikP); kutu.appendChild(noktalar); kutu.appendChild(altP);
      document.body.appendChild(kutu);
    }
    baslikP.textContent = b; altP.textContent = a;
    gosterildi = true;
  }
  function bak() {
    var adres = KOK + 'bakim.json?t=' + Date.now();
    var istek;
    try { istek = fetch(adres, { cache: 'no-store', credentials: 'omit' }); } catch (e) { return plan(); }
    istek.then(function (y) { if (!y.ok) throw 0; return y.json(); }).then(function (d) {
      if (!d || typeof d !== 'object') throw 0;
      if (d.acik === true) { yaz(d.baslik, d.metin); plan(); }
      else if (gosterildi) { location.reload(); }
    }).catch(function () { if (gosterildi) plan(); });   // hata: hiçbir şey yapma (kutu zaten açıksa yalnız yeniden bak)
  }
  var sayac = null;
  function plan() { if (sayac) clearTimeout(sayac); sayac = setTimeout(bak, 60000); }
  bak();
})();
