/* Masadayım · bakım ekranı (23.12, 2. sürüm; yalnız elle açılır).
   Varsayılan KAPALI. İki yoldan açılır: yönetim panelindeki Bakım ekranı anahtarı (GET /v1/bakim) ya da sitenin kökündeki bakim.json ("acik": true). Biri açıksa ekran görünür.
   - acik true: sayfanın üstüne tam ekran kutu gelir, arkaya geçilmez. 60 saniyede bir yeniden bakılır; false olunca sayfa bir kez yenilenir (yarım kalan iş varsa yenilenmez, kutu kalkar).
   - İstek başarısızsa, ağ yoksa, dosya yoksa (404) ya da JSON bozuksa HİÇBİR ŞEY yapılmaz; sayfa asla engellenmez. Çalışırken bakım açılırsa açık sayfa kapanmaz; kutu bir sonraki açılışta gelir.
   - Kayıtlara dokunulmaz: hepsi cihazda durur. Gizlilik ve kullanım sayfaları bakımda da açıktır (bu betiği yüklemezler).
   - Bizim girişimiz: logoya beş kez dokunulur; bu cihazda bakım kapanana kadar kutu çıkmaz, "Bakım açık" düğmesi durur. Cihazda yalnız bu işaret tutulur, bakım kapanınca silinir. */
(function () {
  'use strict';
  /* bakim.json sitenin kökünde durur; bu betik js/cekirdek/ altındaysa o kısım atılır. */
  var KOK = (function () {
    try { var s = document.currentScript && document.currentScript.src; if (s) return s.replace(/[^\/]*(\?.*)?$/, '').replace(/js\/cekirdek\/$/, ''); } catch (e) { /* yok say */ }
    return '';
  })();
  var LOGO = '<svg viewBox="0 0 512 512" width="96" height="96" aria-hidden="true" focusable="false"><defs><linearGradient id="mzBakim" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#6F63C6"/><stop offset="1" stop-color="#43378C"/></linearGradient></defs><rect width="512" height="512" rx="128" fill="url(#mzBakim)"/><circle class="lg-bas" cx="256" cy="167" r="46" fill="#FFC9A6"/><path d="M130 365V203l126 100 126-100v162" fill="none" stroke="#FFFAF4" stroke-width="52" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var MASA = !!document.getElementById('ekranKap'), SIZ = /\/(veli|ogretmen|okul)(\/|$)/.test(location.pathname), GEC = 'kahyon-bakim-gec', POSTA = 'merhaba@kahyonmasa.com.tr';
  /* Paneldeki yazı boş bırakılmışsa ya da eski varsayılansa sayfanın kendi sözü yazılır. */
  var ESKI = ['', 'Kısa bir bakım yapıyoruz', 'Kısa bir bakım yapılıyor', 'Kayıtların yerinde. Birazdan yeniden açılacak.', 'Birazdan kendiliğinden açılacak.'];
  var BAS = 'Masadayım’ı güncelliyoruz', ALT = 'Yeni hâlini hazırlıyoruz. Bitince burası kendiliğinden açılır.';
  var kutu = null, basEl = null, altEl = null, dugme = null, goz = null, stilEl = null, gosterildi = false, son = {};
  function CMal() { return (window.CM = window.CM || {}); }
  function icerdeMi() { try { return window.localStorage.getItem(GEC) === '1'; } catch (e) { return window.__bakimGec === true; } }
  function icerdeYap(v) { window.__bakimGec = v; try { if (v) window.localStorage.setItem(GEC, '1'); else window.localStorage.removeItem(GEC); } catch (e) { /* yok say */ } }
  function stil(e, o) { for (var k in o) e.style[k] = o[k]; return e; }
  function kur(ad, metin, o) { var e = document.createElement(ad); if (metin) e.textContent = metin; return stil(e, o || {}); }
  /* Sayfanın gerçek teması (Ayarlar'daki seçim cihaz ayarından önce gelir). */
  function koyuEkran() { var t = ''; try { t = document.documentElement.getAttribute('data-tema') || ''; } catch (e) { t = ''; } return t === 'koyu' || t === 'kontrast' || (t !== 'acik' && koyuMu()); }
  function koyuMu() { try { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch (e) { return false; } }
  function sakin() { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function kaldir() {
    if (goz) { goz.disconnect(); goz = null; }
    if (kutu) { var k = kutu; kutu = null; try { if (k.close) k.close(); } catch (e) { /* yok say */ } if (k.parentNode) k.parentNode.removeChild(k); }
    document.documentElement.removeAttribute('data-bakim');
    CMal().bakimda = false;   // eşitleme kendiliğinden sürer (esitle.js)
  }
  function dugmeKaldir() { if (dugme && dugme.parentNode) dugme.parentNode.removeChild(dugme); dugme = null; }
  function dugmeKoy() {
    if (dugme || !document.body) return;
    dugme = kur('button', 'Bakım açık', { display: 'block', position: 'relative', margin: '0 auto', zIndex: '2147483646', minHeight: '44px', padding: '0 16px', borderRadius: '0 0 14px 14px', background: '#14202B', color: '#F2F5F7', border: '1px solid #6B7A88', font: '600 16px/1.4 "Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif', cursor: 'pointer' });
    dugme.type = 'button'; dugme.setAttribute('aria-label', 'Bakım açık. Ziyaretçinin gördüğünü göster'); dugme.title = 'Ziyaretçinin gördüğünü göster';
    dugme.addEventListener('click', function () { icerdeYap(false); dugmeKaldir(); yaz(); });
    document.documentElement.insertBefore(dugme, document.body);   // sayfa akışında, en üstte: menünün ve düğmelerin üstüne binmez. Gövdeye değil: tanıtım açıkken gövdedeki öbür ögeler gizlenir
  }
  function soz(x, y) { return typeof x === 'string' && ESKI.indexOf(x.trim()) < 0 ? x.trim() : y; }
  function yaz() {
    if (!document.body) return;
    if (!kutu) {
      var koyu = koyuEkran(), yazi = koyu ? '#ECE8DF' : '#1C2733', sonuk = koyu ? '#B4BCC7' : '#4F5D6B', vurgu = koyu ? '#B9AFFF' : '#4A3E9B';
      var k = kutu = kur('dialog', '', { position: 'fixed', top: '0', right: '0', bottom: '0', left: '0', width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', margin: '0', border: '0', boxSizing: 'border-box', zIndex: '2147483647', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'safe center', gap: '18px', padding: '32px 24px', textAlign: 'center', overflow: 'auto', background: koyu ? '#141B24' : '#F7F5F0', color: yazi, font: '17px/1.55 "Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif' });
      kutu.setAttribute('data-kahyon-bakim', ''); kutu.setAttribute('aria-labelledby', 'kbBas'); kutu.setAttribute('aria-describedby', 'kbAlt');
      var logo = kur('div', '', { width: '96px', height: '96px', flex: 'none', touchAction: 'manipulation', userSelect: 'none', webkitUserSelect: 'none' }); logo.innerHTML = LOGO;
      var say = 0, ilk = 0;
      logo.addEventListener('click', function () { var t = Date.now(); if (t - ilk > 4000) { say = 0; ilk = t; } say += 1; if (say >= 5) { icerdeYap(true); kaldir(); dugmeKoy(); } });
      basEl = kur('h2', '', { margin: '4px 0 0', maxWidth: '20em', fontSize: 'clamp(24px,5vw,34px)', lineHeight: '1.25', fontWeight: '700', color: yazi, letterSpacing: 'normal' }); basEl.id = 'kbBas';
      altEl = kur('p', '', { margin: '0', maxWidth: '32em', color: sonuk, fontSize: '18px' }); altEl.id = 'kbAlt';
      var yol = kur('div', '', { position: 'relative', width: 'min(240px,60vw)', height: '4px', borderRadius: '4px', overflow: 'hidden', background: koyu ? 'rgba(255,255,255,.14)' : 'rgba(20,32,43,.12)', flex: 'none' }), dolu = kur('span', '', { position: 'absolute', top: '0', bottom: '0', left: '0', width: '38%', borderRadius: '4px', background: vurgu });
      yol.setAttribute('aria-hidden', 'true'); yol.appendChild(dolu);
      var L = [logo, basEl, altEl, yol];
      if (MASA || /\/(veli|ogretmen)(\/|$)/.test(location.pathname)) L.push(kur('p', SIZ ? 'Kayıtlarınız cihazınızda, yerinde duruyor.' : 'Kayıtların cihazında, yerinde duruyor.', { margin: '0', color: yazi, fontSize: '17px', fontWeight: '600' }));
      var alt = kur('p', '', { margin: '0', fontSize: '16px' });
      [[POSTA, 'mailto:' + POSTA], ['Gizlilik', KOK + 'gizlilik/']].forEach(function (x) { var a = kur('a', x[0], { display: 'inline-block', padding: '10px 12px', color: vurgu, textDecoration: 'underline', whiteSpace: 'nowrap' }); a.href = x[1]; alt.appendChild(a); });
      L.push(alt); L.forEach(function (x) { k.appendChild(x); });
      document.body.appendChild(k); document.documentElement.setAttribute('data-bakim', '');
      if (!stilEl) { stilEl = kur('style', 'html[data-bakim]{overflow:hidden!important;scrollbar-gutter:auto!important}html[data-bakim] body{overflow:hidden!important}'); document.head.appendChild(stilEl); }   // sayfa kendi kaydırmasını yeniden açsa da arkada çubuk kalmaz
      if (k.showModal) {   // arkadaki sayfaya klavye ve ekran okuyucuyla da geçilmez
        var one = function () { if (kutu !== k || !k.isConnected) return; try { if (k.open) k.close(); k.showModal(); } catch (e) { /* yok say */ } };
        k.addEventListener('cancel', function (o) { o.preventDefault(); });
        k.addEventListener('close', function () { setTimeout(function () { if (kutu === k && !k.open) one(); }, 0); });
        one();
        /* Sayfanın kendi pencereleri (karşılama, ekran kilidi) sonradan açılırsa kutu yeniden en üste gelir. */
        if (window.MutationObserver) { goz = new MutationObserver(function (D) { if (D.some(function (d) { return d.target !== k && d.target.nodeName === 'DIALOG' && d.target.hasAttribute('open'); })) one(); }); goz.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] }); }
        basEl.tabIndex = -1; basEl.style.outline = 'none'; try { basEl.focus({ preventScroll: true }); } catch (e) { /* yok say */ }
      } else k.setAttribute('open', '');
      if (!sakin() && dolu.animate) dolu.animate([{ transform: 'translateX(-110%)' }, { transform: 'translateX(290%)' }], { duration: 2400, iterations: Infinity, easing: 'ease-in-out' });
    }
    basEl.textContent = soz(son.baslik, BAS); altEl.textContent = soz(son.metin, ALT);
    gosterildi = true; CMal().bakimda = true;
  }
  /* Sunucudaki bakım durumu (https://api.kahyonmasa.com.tr/v1/bakim; yönetim panelinden açılıp kapanır) ve sitedeki bakim.json;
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
      var dosya = function () { return oku(KOK + 'bakim.json?t=' + Date.now(), false); };
      oncelik = apiIzinli() ? oku(API, true).then(function (d) { return d.acik ? d : dosya().then(function (y) { return y.acik === true ? y : d; }, function () { return d; }); }, dosya) : dosya();
    } catch (e) { return plan(); }
    oncelik.then(function (d) {
      son = d;
      if (d.acik === true) { if (icerdeMi()) { gosterildi = true; dugmeKoy(); } else yaz(); plan(); return; }
      if (icerdeMi()) icerdeYap(false);
      dugmeKaldir();
      if (!gosterildi) return;
      gosterildi = false; kaldir();
      var og = CMal().otoGuncel; if (!(og && og._guvenli && !og._guvenli())) location.reload();   // yarım kalan yazı, süren sayaç ya da açık pencere varken yenilenmez: kutu kalkar
    }).catch(function () { if (gosterildi) plan(); });   // hata: hiçbir şey yapma (kutu zaten açıksa yalnız yeniden bak)
  }
  var sayac = null;
  function plan() { if (sayac) clearTimeout(sayac); sayac = setTimeout(bak, 60000); }
  bak();
})();
