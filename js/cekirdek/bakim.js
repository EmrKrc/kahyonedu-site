/* Kahyon · bakım ekranı (yalnız elle açılır).
   Varsayılan KAPALI. Yönetim panelindeki Bakım ekranı anahtarı sunucuya yazar (GET /v1/bakim); sunucuya ulaşılamazsa sitenin kökündeki bakim.json ("acik": true / false) okunur.
   Sayfa açılınca bakim.json (önbelleği aşan sorgu parametresiyle, cache: no-store) okunur:
   - acik true ise tam ekran bakım kutusu gösterilir ve 60 saniyede bir yeniden bakılır; acik false olunca sayfa bir kez yenilenir (masada yarım kalan iş varsa yenilenmez, kutu kalkar).
   - İstek başarısızsa, ağ yoksa, dosya yoksa (404) ya da JSON bozuksa HİÇBİR ŞEY yapılmaz; sayfa asla engellenmez.
   Sayfa önceden gizlenmez; kutu yalnız yanıt acik:true gelirse eklenir. Kişisel veri yok, depolama yok. */
(function () {
  'use strict';
  /* bakim.json sitenin kökünde durur; bu betik js/cekirdek/ altındaysa o kısım atılır. */
  var KOK = (function () {
    try { var s = document.currentScript && document.currentScript.src; if (s) return s.replace(/[^\/]*(\?.*)?$/, '').replace(/js\/cekirdek\/$/, ''); } catch (e) { /* yok say */ }
    return '';
  })();
  var LOGO = '<svg viewBox="0 0 512 512" width="84" height="84" aria-hidden="true" focusable="false"><defs><linearGradient id="mzBakim" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#6F63C6"/><stop offset="1" stop-color="#43378C"/></linearGradient></defs><rect width="512" height="512" rx="128" fill="url(#mzBakim)"/><circle class="lg-bas" cx="256" cy="167" r="46" fill="#FFC9A6"/><path d="M130 365V203l126 100 126-100v162" fill="none" stroke="#FFFAF4" stroke-width="52" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var kutu = null, baslikP = null, altP = null, gosterildi = false;
  /* Masa, veli ve öğretmen sayfası bakımda da çalışır (kayıtlar cihazda): orada kayıtların durduğu yazar ve "Çalışmaya devam et" vardır.
     Devam edilince bu sekmede kutu çıkmaz; CM.bakimda doğruyken eşitleme sunucuya gitmez, bakım bitince kendiliğinden sürer. */
  var MASA = !!document.getElementById('ekranKap'), SIZ = /\/(veli|ogretmen)(\/|$)/.test(location.pathname), DEVAM = 'cm-bakim-devam';
  function CMal() { return (window.CM = window.CM || {}); }
  function devamMi() { try { return window.sessionStorage.getItem(DEVAM) === '1'; } catch (e) { return CMal().bakimda === true; } }
  function devamEt() {
    try { window.sessionStorage.setItem(DEVAM, '1'); } catch (e) { /* yok say */ }
    CMal().bakimda = true; gosterildi = false;
    if (kutu && kutu.parentNode) kutu.parentNode.removeChild(kutu);
    kutu = null;
  }
  function stil(e, o) { for (var k in o) e.style[k] = o[k]; return e; }
  /* Sayfanın gerçek teması (Ayarlar'daki seçim cihaz ayarından önce gelir). Renkler masa.css / renk.css değişkenlerinden okunur; değişken yoksa eski sabitler. */
  function koyuEkran() { var t = ''; try { t = document.documentElement.getAttribute('data-tema') || ''; } catch (e) { t = ''; } return t === 'koyu' || t === 'kontrast' || (t !== 'acik' && koyuMu()); }
  function koyuMu() { try { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch (e) { return false; } }
  function sakin() { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  /* Varsayılan söz bakim.json ve sunucudaki varsayılanla aynıdır. */
  var ALT = 'Kayıtların yerinde. Birazdan yeniden açılacak.';
  function yaz(bas, alt) {
    var b = (typeof bas === 'string' && bas) ? bas : 'Kısa bir bakım yapıyoruz';
    var a = (typeof alt === 'string') ? alt : ALT;
    if ((MASA || SIZ) && a === ALT) a = 'Birazdan yeniden açılacak.';   // bu sayfalarda kayıtların yerinde durduğu hemen altta ayrı satırda yazar (veli ve öğretmene "siz" diliyle)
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
      stil(logo, { filter: 'drop-shadow(0 8px 28px rgba(91,87,166,.35))' });
      var hareket = !sakin();
      var logoAnim = [];
      if (hareket && logo.animate) {   // logo: baş arada bir yumuşakça kalkıp iner (5,2 sn döngü); sekme gizliyken durur
        var bs = logo.querySelector('.lg-bas'); bs.style.transformBox = 'fill-box';
        logoAnim.push(bs.animate([{ offset: 0, transform: 'translateY(0)' }, { offset: 0.09, transform: 'translateY(-14%)' }, { offset: 0.18, transform: 'translateY(0)' }, { offset: 1, transform: 'translateY(0)' }], { duration: 5200, iterations: Infinity, easing: 'ease-in-out' }));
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
        var n = stil(document.createElement('span'), { width: '9px', height: '9px', borderRadius: '50%', background: '#7C70D2', display: 'block' });
        if (hareket && n.animate) n.animate([{ opacity: 0.3 }, { opacity: 1 }, { opacity: 0.3 }], { duration: 1200, delay: i * 200, iterations: Infinity });
        noktalar.appendChild(n);
      }
      kutu.appendChild(logo); kutu.appendChild(baslikP); kutu.appendChild(noktalar); kutu.appendChild(altP);
      if (MASA || SIZ) {
        var kp = stil(document.createElement('p'), { margin: '0', maxWidth: '30em', fontSize: '16px' });
        kp.textContent = SIZ ? 'Kayıtlarınız cihazınızda, yerinde duruyor.' : 'Kayıtların cihazında, yerinde duruyor.';
        var db = stil(document.createElement('button'), { minHeight: '44px', padding: '10px 22px', borderRadius: '12px', border: '1px solid var(--kenar, #8A94A0)', background: 'transparent', color: 'inherit', font: 'inherit', fontWeight: '600', cursor: 'pointer' });
        db.type = 'button'; db.textContent = 'Çalışmaya devam et'; db.addEventListener('click', devamEt);
        kutu.appendChild(kp); kutu.appendChild(db);
      }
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
      if (d.acik === true) { if ((MASA || SIZ) && devamMi()) CMal().bakimda = true; else yaz(d.baslik, d.metin); plan(); }
      else if (gosterildi) { var og = CMal().otoGuncel; if ((MASA || SIZ) && og && og._guvenli && !og._guvenli()) { devamEt(); bak(); } else location.reload(); }   // yarım kalan yazı, süren sayaç ya da açık pencere varken yenilenmez: kutu kalkar
      else if (devamMi()) { CMal().bakimda = false; try { window.sessionStorage.removeItem(DEVAM); } catch (e) { /* yok say */ } }   // çalışırken sayfa yenilenmez
    }).catch(function () { if (gosterildi || CMal().bakimda) plan(); });   // hata: hiçbir şey yapma (kutu zaten açıksa yalnız yeniden bak)
  }
  var sayac = null;
  function plan() { if (sayac) clearTimeout(sayac); sayac = setTimeout(bak, 60000); }
  bak();
})();
