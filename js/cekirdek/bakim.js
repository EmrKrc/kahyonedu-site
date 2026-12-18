/* Kahyon · bakım ekranı (yalnız elle açılır).
   Varsayılan KAPALI. Yönetim panelindeki Bakım ekranı anahtarı sunucuya yazar (GET /v1/bakim); sunucuya ulaşılamazsa sitenin kökündeki bakim.json ("acik": true / false) okunur.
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
  var LOGO = '<svg viewBox="2 2 44 44" width="84" height="84" aria-hidden="true" focusable="false"><rect x="2" y="2" width="44" height="44" rx="11" fill="#1E8A68"/><path d="M24 9.5 A14.5 14.5 0 0 0 24 38.5" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round"/><g fill="#CDEFE2"><circle cx="29.6" cy="10.6" r="2"/><circle cx="34.6" cy="13.8" r="2"/><circle cx="37.8" cy="18.7" r="2"/><circle cx="37.8" cy="29.3" r="2"/><circle cx="34.6" cy="34.2" r="2"/><circle cx="29.6" cy="37.4" r="2"/></g><circle class="lg-hale" cx="38.5" cy="24" r="2.7" fill="#CDEFE2" opacity="0"/><circle cx="38.5" cy="24" r="2.7" fill="#FFFFFF" stroke="#14664D" stroke-width="1.1"/><path d="M19.5 16 V32 M21 24.5 L28.5 16 M23.5 22.5 L29 32" fill="none" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var kutu = null, baslikP = null, altP = null, gosterildi = false;
  function stil(e, o) { for (var k in o) e.style[k] = o[k]; return e; }
  /* Sayfanın gerçek teması (Ayarlar'daki seçim cihaz ayarından önce gelir). Renkler masa.css / renk.css değişkenlerinden okunur; değişken yoksa eski sabitler. */
  function koyuEkran() { var t = ''; try { t = document.documentElement.getAttribute('data-tema') || ''; } catch (e) { t = ''; } return t === 'koyu' || t === 'kontrast' || (t !== 'acik' && koyuMu()); }
  function koyuMu() { try { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch (e) { return false; } }
  function sakin() { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function yaz(bas, alt) {
    var b = (typeof bas === 'string' && bas) ? bas : 'Kısa bir bakım yapılıyor';
    var a = (typeof alt === 'string') ? alt : 'Birazdan kendiliğinden açılacak.';
    if (!kutu) {
      if (!document.body) return;
      kutu = stil(document.createElement('div'), { position: 'fixed', top: '0', right: '0', bottom: '0', left: '0', zIndex: '2147483647',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '18px', padding: '24px',
        textAlign: 'center', overflow: 'auto',
        background: koyuEkran() ? 'radial-gradient(circle at 50% 38%, var(--yuzey2, #222D3B) 0%, var(--zemin, #141B24) 62%)' : 'radial-gradient(circle at 50% 38%, var(--yuzey, #FFFFFF) 0%, var(--zemin, #F7F5F0) 62%)', color: koyuEkran() ? 'var(--yazi, #ECE8DF)' : 'var(--yazi, #1C2733)',
        font: '17px/1.5 "Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif' });
      kutu.setAttribute('role', 'status'); kutu.setAttribute('aria-live', 'polite');
      kutu.setAttribute('data-kahyon-bakim', '');
      var logo = document.createElement('div'); logo.innerHTML = LOGO;
      stil(logo, { filter: 'drop-shadow(0 8px 28px rgba(30,138,104,.35))' });
      var hareket = !sakin();
      var logoAnim = [];
      if (hareket && logo.animate) {   // logo: noktalar dalga gibi parlar, mühür basılır, hale yayılır (3,9 sn döngü); sekme gizliyken durur
        var nk = logo.querySelectorAll('g circle'), mh = logo.querySelector('svg > circle:not(.lg-hale)'), hl = logo.querySelector('.lg-hale');
        var kare = function (e) { e.style.transformBox = 'fill-box'; e.style.transformOrigin = 'center'; };
        for (var d = 0; d < nk.length; d++) { kare(nk[d]); nk[d].style.fill = '#FFFFFF'; nk[d].style.opacity = '0.8'; logoAnim.push(nk[d].animate([{ offset: 0, opacity: 0.8, transform: 'scale(1)' }, { offset: 0.06, opacity: 1, transform: 'scale(1.25)' }, { offset: 0.13, opacity: 0.8, transform: 'scale(1)' }, { offset: 1, opacity: 0.8, transform: 'scale(1)' }], { duration: 3900, delay: d * 150, iterations: Infinity, easing: 'ease-in-out' })); }
        if (mh) { kare(mh); logoAnim.push(mh.animate([{ offset: 0, transform: 'scale(1)' }, { offset: 0.05, transform: 'scale(1.35)' }, { offset: 0.12, transform: 'scale(1)' }, { offset: 1, transform: 'scale(1)' }], { duration: 3900, delay: 900, iterations: Infinity, easing: 'ease-in-out' })); }
        if (hl) { kare(hl); logoAnim.push(hl.animate([{ offset: 0, opacity: 0.7, transform: 'scale(1)' }, { offset: 0.15, opacity: 0, transform: 'scale(3.6)' }, { offset: 1, opacity: 0, transform: 'scale(3.6)' }], { duration: 3900, delay: 950, iterations: Infinity, easing: 'ease-out' })); }
        document.addEventListener('visibilitychange', function () { logoAnim.forEach(function (x) { try { if (document.hidden) x.pause(); else x.play(); } catch (e) { /* yok say */ } }); });
      }
      if (hareket && logo.animate) {
        logo.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-6px)' }, { transform: 'translateY(0)' }], { duration: 2600, iterations: Infinity, easing: 'ease-in-out' });
      }
      baslikP = stil(document.createElement('p'), { margin: '0', maxWidth: '28em', fontSize: '20px', fontWeight: '600' });
      altP = stil(document.createElement('p'), { margin: '0', maxWidth: '30em', color: koyuEkran() ? 'var(--yazi2, #B4BCC7)' : 'var(--yazi2, #4F5D6B)', fontSize: '16px' });
      var noktalar = stil(document.createElement('div'), { display: 'flex', gap: '8px' });
      noktalar.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 3; i++) {
        var n = stil(document.createElement('span'), { width: '9px', height: '9px', borderRadius: '50%', background: '#1E8A68', display: 'block' });
        if (hareket && n.animate) n.animate([{ opacity: 0.3 }, { opacity: 1 }, { opacity: 0.3 }], { duration: 1200, delay: i * 200, iterations: Infinity });
        noktalar.appendChild(n);
      }
      kutu.appendChild(logo); kutu.appendChild(baslikP); kutu.appendChild(noktalar); kutu.appendChild(altP);
      document.body.appendChild(kutu);
    }
    baslikP.textContent = b; altP.textContent = a;
    gosterildi = true;
  }
  /* Önce sunucudaki bakım durumu (https://api.kahyonmasa.com.tr/v1/bakim; yönetim panelinden açılıp kapanır),
     ulaşılamazsa ya da sayfanın güvenlik ilkesi (CSP) izin vermiyorsa bakim.json. İkisi de olmazsa kutu çıkmaz. */
  var API = 'https://api.kahyonmasa.com.tr/v1/bakim';
  function apiIzinli() {
    try {
      var m = document.querySelector('meta[http-equiv="Content-Security-Policy"]'), c = m && m.getAttribute('content') || '';
      var k = /(?:^|;)\s*connect-src([^;]*)/.exec(c);
      return !k || k[1].indexOf('api.kahyonmasa.com.tr') >= 0 || k[1].indexOf('https:') >= 0;
    } catch (e) { return true; }
  }
  function oku(adres, siki) {
    return fetch(adres, { cache: 'no-store', credentials: 'omit' }).then(function (y) { if (!y.ok) throw 0; return y.json(); }).then(function (d) {
      if (!d || typeof d !== 'object' || (siki && typeof d.acik !== 'boolean')) throw 0;
      return d;
    });
  }
  function bak() {
    var oncelik;
    try {
      oncelik = apiIzinli() ? oku(API, true).catch(function () { return oku(KOK + 'bakim.json?t=' + Date.now(), false); }) : oku(KOK + 'bakim.json?t=' + Date.now(), false);
    } catch (e) { return plan(); }
    oncelik.then(function (d) {
      if (d.acik === true) { yaz(d.baslik, d.metin); plan(); }
      else if (gosterildi) { location.reload(); }
    }).catch(function () { if (gosterildi) plan(); });   // hata: hiçbir şey yapma (kutu zaten açıksa yalnız yeniden bak)
  }
  var sayac = null;
  function plan() { if (sayac) clearTimeout(sayac); sayac = setTimeout(bak, 60000); }
  bak();
})();
