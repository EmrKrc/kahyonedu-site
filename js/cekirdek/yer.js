/* js/cekirdek/yer.js · GERİ GELİNCE KALDIĞI YER (1.1). Öğrenci, veli ve öğretmen masası aynı kodu kullanır (kabuk.js, rolmasa.js).
   Kişi bir ekrandan çıkıp geri dönünce (ekrandaki geri, tarayıcının gerisi, kenardan kaydırma, başka sayfadan dönüş, yenileme, telefonun uygulamayı bellekten atması)
   aynı ekran, aynı kaydırma yeri, aynı sekme, aynı süzgeç, aynı açık bölümler ve yarım kalan yazı yerinde olur. Menüden ya da bir bağlantıyla YENİ gidilen ekran baştan açılır.

   Nasıl: her geçmiş girdisine bir sıra no konur (history.state.cmYer). Ekrandan çıkarken o girdinin hâli alınır; aynı girdiye dönülünce geri verilir. Aynı ekranın iki girdisi karışmaz.
   Hâl = kaydırma + kişinin O ZİYARETTE değiştirdiği görünüm seçimleri (sekme, çip, açılır liste, kutu, arama, açılan bölüm) + kaydedilmemiş yazı.
   KURAL 1: kayıt yazan hiçbir şey dönüşte kendiliğinden yapılmaz. Bir basışın ardından kayıt yazıldıysa o ana kadarki seçimler "kaydedildi" sayılır ve izden düşer.
   KURAL 2: kişi dokunduğu an geri verme durur; sayfa elinden çekilmez.
   KURAL 3: yarım yazı yalnız boş alana konur. Şifre, kod ve [data-yer-yok] alanları hiç tutulmaz.
   Nerede: oturum içinde sessionStorage (sekme kapanınca gider, profil değişince okunmaz). Uygulama bellekten atılırsa son ekranın adresi ve yeri localStorage'da (en çok 2 saat, aynı gün),
   yarım yazı kişinin kendi kayıt deposunda (V.ic; öbür kayıtlarla aynı yerde, en çok 24 saat). Hiçbiri sunucuya ya da öbür cihazlara gitmez. */
(function () {
  'use strict';
  var g = window, D = g.document, CM = g.CM = g.CM || {}, Y = CM.yer = {};
  var yol = (g.location && g.location.pathname) || '', sayfa = /\/veli(\/|$)/.test(yol) ? 'veli' : /\/ogretmen(\/|$)/.test(yol) ? 'ogretmen' : 'ogrenci';
  var TASLAK = { ogrenci: 'yerTaslak', veli: 'veliTaslak', ogretmen: 'ogrTaslak' }[sayfa], SN = 'cm-yer-' + sayfa, SON = 'cm2_yer_son';
  var EN = 24, SOGUK = 2 * 3600000, GUN = 24 * 3600000, OLAY = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  var SEC = {
    s: '[role="tab"]', c: '.cipler button[aria-pressed]', b: 'button[aria-expanded]', d: 'details:not(.ack)>summary', l: 'select',
    k: 'input[type="checkbox"],input[type="radio"]', q: 'input[type="search"]', y: 'textarea,input[type="text"],input[type="number"],input:not([type])'
  };
  var kap = null, no = null, hal = {}, iz = [], yazilan = [], surum = 0, suren = null, sonTik = 0, kayitAn = 0, eski = [], sonTaslak = '', sonArama = null, zaman = null, ilk = true;

  /* ---------- adlar ---------- */
  function adres() { return g.location.hash || '#/'; }
  function ornek() { return !!CM.ornekKip || /^#\/ornek/.test(g.location.hash || ''); }
  function kim() { if (sayfa !== 'ogrenci') return sayfa; try { var p = CM.veri.kisi.aktif(); return p ? p.id : null; } catch (e) { return null; } }
  function gun() { try { return CM.ui.tarih.bugun(); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function duz(s) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, 60); }
  function adi(e, t) {
    if (t === 'd') return duz(e.textContent);
    var a = e.getAttribute('aria-label');
    if (!a && e.labels && e.labels[0]) a = e.labels[0].textContent;
    return duz(a || (t === 's' || t === 'c' || t === 'b' ? e.textContent : e.getAttribute('placeholder') || e.name || e.id));
  }
  function grubu(e) {
    var k = e.closest('[role="tablist"],[role="group"],[role="radiogroup"],fieldset'), c = e.closest('.kart,section,dialog'), b = c && c.querySelector('h2,h3');
    return duz(k && k.getAttribute('aria-label')) + '/' + duz(b && b.textContent);
  }
  /* Şifre ve kod hiçbir zaman saklanmaz. Kural tek bir sınıf adına bağlı değildir: kilit ekranındayken açılan pencere, adında "şifre" ya da "kod" geçen alan ve kod gibi
     büyük harf isteyen alan da dışarıdadır. Başkasının özetini taşıyan yapıştırma kutuları data-yer-yok taşır. */
  function kilitte() { return !!(D.body && D.body.classList.contains('ek-kilitli')) || !!D.getElementById('kisiKapi'); }
  function gizliAlan(e, t) { return /characters/.test(e.getAttribute('autocapitalize') || '') || /şifre|parola|(^|\s)kod(u|unu|unuz|unuzu|un)?(?=\s|$|,)(?!\s+ara)/i.test(adi(e, t) + ' ' + (e.getAttribute('placeholder') || '')); }
  function uygun(e, t) {
    if (e.closest('[data-yer-yok],#kisiKapi,.ek-kilit')) return false;
    if (t !== 'y') return true;
    if (gizliAlan(e, t) || (e.closest('dialog') && kilitte())) return false;
    return !e.readOnly && !(e.maxLength > 0 && e.maxLength <= 8 && /numeric/.test(e.inputMode || '')) && !/one-time-code|password/.test(e.autocomplete || '') && !/(^|[\s-])kod(\s|-|$)/.test(e.className || '');
  }
  /* Açılır bölümde de kartın başlığı ada girer: listede aynı adlı bölümler ("Ayrıntı") süzgeç değişince karışmasın. */
  function anahtar(e, t) { return grubu(e) + '|' + adi(e, t); }
  function hepsi(kok, t, a) { return [].filter.call(kok.querySelectorAll(SEC[t]), function (e) { return uygun(e, t) && anahtar(e, t) === a; }); }
  function kunye(kok, e, t) { var a = anahtar(e, t); return { t: t, a: a, i: Math.max(0, hepsi(kok, t, a).indexOf(e)) }; }
  function durum(e, t) {
    if (t === 's') return e.getAttribute('aria-selected') === 'true';
    if (t === 'c') return e.getAttribute('aria-pressed') === 'true';
    if (t === 'b') return e.getAttribute('aria-expanded') === 'true';
    if (t === 'd') return e.parentNode.open;
    return t === 'k' ? e.checked : e.value;
  }

  /* ---------- kişinin bu ziyarette değiştirdikleri ---------- */
  function ekle(k) {
    var gr = k.a.split('|')[0];
    iz = iz.filter(function (x) { return !(x.t === k.t && (k.t === 's' ? x.a.split('|')[0] === gr : x.a === k.a && x.i === k.i)); });
    iz.push({ t: k.t, a: k.a, i: k.i, v: k.v }); if (iz.length > 40) iz.shift();
  }
  D.addEventListener('click', function (o) {
    sonTik = Date.now();
    var h = o.target && o.target.closest ? o.target : null, e = null, t = null;
    if (!h || !kap || !kap.contains(h)) return;
    ['s', 'c', 'd', 'b'].some(function (x) { e = h.closest(SEC[x]); if (e && kap.contains(e)) { t = x; return true; } return false; });
    if (!t || !uygun(e, t)) return;
    var k = kunye(kap, e, t), once = durum(e, t), ben = surum, tik = sonTik;
    setTimeout(function () {
      if (ben !== surum || (CM.ui && CM.ui.pencereAcik && CM.ui.pencereAcik())) return;      // ekran değişti ya da basış bir pencere açtı: görünüm seçimi değildir
      if (t === 'c' && kayitAn >= tik) return;      // basış kaydı hemen yazdı (tema seçimi gibi): görünüm seçimi değil, kayıttır; dönüşte yeniden basılmaz
      var y = hepsi(kap, t, k.a)[k.i];
      var p = t === 'd' && y ? y.parentNode : null;      // açılış-kapanış hareketi (acilir.js) basışı bizden önce işlemiş olabilir: gidilen hâl okunur
      k.v = t === 's' ? true : p ? (p._acHareket ? !p.classList.contains('ac-kapaniyor') : p.open) : !y ? !once : durum(y, t);
      if (t === 's' || t === 'd' || k.v !== once) ekle(k);
    }, 0);
  }, true);
  D.addEventListener('change', function (o) {
    sonTik = Date.now();
    var e = o.target, t = e && e.matches ? (e.matches(SEC.l) ? 'l' : e.matches(SEC.k) ? 'k' : null) : null;
    if (!t || !kap || !kap.contains(e) || !uygun(e, t)) return;
    var k = kunye(kap, e, t); k.v = durum(e, t); ekle(k);
  }, true);
  D.addEventListener('input', function (o) {
    var e = o.target; if (!e || !e.matches || !kap) return;
    if (e.matches(SEC.q)) { if (kap.contains(e) && uygun(e, 'q')) { var k = kunye(kap, e, 'q'); k.v = e.value; ekle(k); planla(); } return; }
    if (!e.matches(SEC.y) || !uygun(e, 'y')) return;
    yazilan = yazilan.filter(function (x) { return x.e !== e; }); yazilan.push({ e: e, t: Date.now() });
    planla();
  }, true);
  /* Bir basışın ardından kayıt yazıldı: form seçimleri ve yazılanlar saklanmıştır, geri verilmez (sekme, arama ve açık bölüm durur). Zamanlayıcıların ve öbür cihazların yazdıkları sayılmaz. */
  function yazildi(ad, b) {
    if ((b && (b.dis || b.esitle)) || Date.now() - sonTik > 1500) return;
    kayitAn = sonTik; iz = iz.filter(function (x) { return /[sdqb]/.test(x.t); }); planla();
  }

  /* ---------- ekranın hâli ---------- */
  function yarim(kok) {
    return yazilan.filter(function (x) { return x.t > kayitAn && x.e.isConnected && kok.contains(x.e) && duz(x.e.value); }).map(function (x) { var k = kunye(kok, x.e, 'y'); k.v = x.e.value; return k; });
  }
  function gorunuyor() { return !!kap && kap.getClientRects().length > 0 && !D.getElementById('karsilama') && !D.getElementById('kisiKapi'); }
  /* Ekranın kendi belleğinden gelen arama yazısı ve açık bölüm de hâle girer (kişi bu ziyarette dokunmamış olsa da): sayfa yenilenince o bellek gider. */
  function gorunen() {
    var L = iz.slice(), say = 0;
    if (!kap) return L;
    [].forEach.call(kap.querySelectorAll(SEC.q + ',details[open]:not(.ack)>summary'), function (e) {
      var t = e.tagName === 'SUMMARY' ? 'd' : 'q';
      if (say >= 12 || !uygun(e, t) || (t === 'q' && !e.value) || !e.getClientRects().length) return;
      var k = kunye(kap, e, t); say++;
      if (L.some(function (x) { return x.t === t && x.a === k.a && x.i === k.i; })) return;
      k.v = t === 'q' ? e.value : true; L.push(k);
    });
    return L;
  }
  function cek(y) { if (suren) { hal[no] = suren; return; } hal[no] = { h: adres(), y: Math.round(y), b: kap ? Math.round(kap.offsetHeight) : 0, i: gorunen(), z: kap ? yarim(kap) : [], t: Date.now() }; }

  /* Ekran değişiyor. y: çıkılan ekranın kaydırma yeri · taze: kişi bu ekrana yeniden, baştan gidiyor. → dönülen ekranın hâli | null (baştan açılır).
     Çağrıldığında ekranda hâlâ eski içerik vardır ama adres yenidir; bu yüzden hâlin adresi girişte yazılandan alınır. */
  var sonAdres = null;
  Y.gec = function (y, taze) {
    var st = null, n = null, r = null;
    try { st = g.history.state; } catch (e) { st = null; }
    if (st && typeof st.cmYer === 'number') n = st.cmYer;
    if (no !== null) { cek(y); hal[no].h = sonAdres; }
    if (n === null) {
      n = no === null ? 0 : no + 1;
      try { var yeni = {}; Object.keys(st || {}).forEach(function (k) { yeni[k] = st[k]; }); yeni.cmYer = n; g.history.replaceState(yeni, ''); } catch (e) { /* yazılamazsa her ekran baştan açılır */ }
      Object.keys(hal).forEach(function (k) { if (+k >= n) delete hal[k]; });
    } else if (n === no && taze) delete hal[n];
    else r = hal[n] || null;
    if (r && r.h !== adres()) r = null;
    if (suren && kap) kap.style.minHeight = '';      // geri verme bitmeden başka ekrana geçildi: eski ekranın boyu yenisinde kalmasın
    no = n; sonAdres = adres(); iz = []; yazilan = yazilan.filter(function (x) { return !kap || !kap.contains(x.e); }); suren = null; surum++;
    return r;
  };
  Y.oncekiVar = function () { return no > 0; };

  /* ---------- geri verme ---------- */
  function yap(x) {
    var e = hepsi(kap, x.t, x.a)[x.i], d;
    if (!e) return false;
    d = durum(e, x.t);
    if (d !== x.v && !e.disabled) {
      if (x.t === 'd') e.parentNode.open = x.v;
      else if (x.t === 'l') { if ([].some.call(e.options, function (o) { return o.value === x.v; })) { e.value = x.v; e.dispatchEvent(new Event('change', { bubbles: true })); } }
      else if (x.t === 'q') { e.value = x.v; e.dispatchEvent(new Event('input', { bubbles: true })); }
      else e.click();
    }
    ekle(x); return true;
  }
  function doldur(kok, z) {
    var e = hepsi(kok, 'y', z.a)[z.i];
    if (!e) return false;
    if (!e.value) { e.value = z.v; e.dispatchEvent(new Event('input', { bubbles: true })); z.oldu = true; }
    return true;
  }
  function soyle() { if (CM.ui && CM.ui.bildir) CM.ui.bildir(sayfa === 'ogrenci' ? 'Yarım kalan yazın duruyor.' : 'Yarım kalan yazınız duruyor.', { sure: 4000 }); }
  /* h: Y.gec'in verdiği hâl (null olabilir; o zaman yalnız uygulama kapanmadan önce yarım kalan yazıya bakılır) · kay(y): kabuğun kaydırma işlevi */
  Y.gir = function (h, kay) {
    var ben = surum, bas = Date.now(), L = h ? h.i.slice() : [], Z = h ? h.z.slice() : [], B = [], W = [], kes = false, sonBoy = -1, durgun = 0, odak = D.activeElement, UZUN = ilk ? 2000 : 0;      // sayfa yeni açıldıysa listeler geç dolar: biraz daha beklenir
    var E = eski.filter(function (x) { return x.y === 'e|' + adres(); });
    if (!kap || (!h && !E.length)) return;
    suren = h || null; ilk = false;
    function dur() { kes = true; }
    function birakOlay() { OLAY.forEach(function (o) { g.removeEventListener(o, dur, { capture: true }); }); }
    /* Ekran, betiği ya da listesi gelince kendini bir kez daha çizebilir; geri konan yazı, arama ve açık bölüm o çizimde gitmesin (en çok iki kez yeniden konur). */
    function yokla() {
      var oldu = false;
      B.forEach(function (w) { var e = w.n < 2 && hepsi(kap, w.x.t, w.x.a)[w.x.i]; if (e && durum(e, w.x.t) !== w.x.v) { w.n++; yap(w.x); oldu = true; } });
      W.forEach(function (w) { var e = w.n < 2 && hepsi(kap, 'y', w.x.a)[w.x.i]; if (e && !e.value) { w.n++; doldur(kap, w.x); oldu = true; } });
      return oldu;
    }
    function gozle(bitis) { if (kes || ben !== surum || Date.now() > bitis) { birakOlay(); return; } if (yokla() && h) kay(h.y); setTimeout(function () { gozle(bitis); }, 250); }
    function bitir() {
      if (UZUN && !kes && ben === surum && (B.length || W.length)) setTimeout(function () { gozle(bas + 8000); }, 250); else birakOlay();
      if (ben !== surum) return;
      kap.style.minHeight = ''; suren = null;
      if (E.some(function (z) { return z.oldu; })) soyle();
      if (E.length) { eski = eski.filter(function (x) { return !x.bitti; }); planla(); }      // alanı hiç gelmeyen yazı atılmaz, bir sonraki açılışta yeniden denenir (24 saat)
    }
    OLAY.forEach(function (o) { g.addEventListener(o, dur, { passive: true, capture: true }); });
    if (h && h.b > kap.offsetHeight) kap.style.minHeight = h.b + 'px';      // içerik parça parça gelirken sayfa kısa kalıp yukarı atmasın
    (function adim() {
      if (kes || ben !== surum) { bitir(); return; }
      var gecen = Date.now() - bas, a = kap.lastElementChild, boy = a ? Math.round(a.getBoundingClientRect().bottom - kap.getBoundingClientRect().top) : 0, n = L.length + Z.length;
      while (L.length) { var o = yap(L[0]); if (!o && gecen <= 900 + UZUN) break; if (o && /[sdq]/.test(L[0].t)) B.push({ x: L[0], n: 0 }); L.shift(); }
      Z = Z.filter(function (z) { if (doldur(kap, z)) { W.push({ x: z, n: 0 }); return false; } return gecen < 1500 + UZUN; });
      E.forEach(function (z) { if (!z.bitti && doldur(kap, z)) { z.bitti = true; W.push({ x: z, n: 0 }); } });
      if (!L.length && yokla()) durgun = 0;
      if (n !== L.length + Z.length && odak && odak.isConnected && D.activeElement !== odak) { try { odak.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      if (h) kay(h.y);
      durgun = !L.length && !Z.length && boy === sonBoy && (gecen > 1500 + UZUN || E.every(function (z) { return z.bitti; })) ? durgun + 1 : 0; sonBoy = boy;      // yazı alanı geç çizilen ekranda yarım yazı beklenir
      if ((durgun > 4 && gecen > 300) || gecen > 1900 + UZUN) { bitir(); if (h) kay(h.y); return; }
      setTimeout(adim, 60);
    })();
  };

  /* ---------- saklama: sayfa gizlenince, kapanınca ---------- */
  function sakla() {
    var k = kim(), h;
    if (!kap || no === null || !k || ornek()) return;
    if (gorunuyor()) cek(g.scrollY);
    if (!hal[no]) return;
    hal[no].h = adres();
    Object.keys(hal).sort(function (a, b) { return hal[b].t - hal[a].t; }).slice(EN).forEach(function (x) { if (+x !== no) delete hal[x]; });
    try { g.sessionStorage.setItem(SN, JSON.stringify({ k: k, t: Date.now(), hal: hal })); } catch (e) { /* yer yok: yalnız bu sayfada geçerli */ }
    h = hal[no];
    try { g.localStorage.setItem(SON, JSON.stringify({ s: sayfa, k: k, g: gun(), t: Date.now(), hal: { h: h.h, y: h.y, b: h.b, i: h.i.filter(function (x) { return x.t !== 'q'; }), z: [], t: h.t } })); } catch (e) { /* yok say */ }
    taslakYaz(); aramaYaz();
  }
  g.addEventListener('pagehide', sakla);
  D.addEventListener('visibilitychange', function () { if (D.hidden) sakla(); });

  /* ---------- yarım yazı: uygulama bellekten atılırsa ---------- */
  function planla() { if (zaman || !kap) return; zaman = setTimeout(function () { zaman = null; taslakYaz(); aramaYaz(); }, 400); }
  function pencereler() { return [].slice.call(D.querySelectorAll('dialog[open]')).filter(function (d) { return d._yer; }); }
  function taslakYaz() {
    if (!kap || ornek() || !CM.veri || CM.veri.kalici === false || !CM.veri.ic) return;
    var simdi = Date.now(), L = eski.filter(function (x) { return simdi - x.z < GUN; }), m;
    if (gorunuyor()) yarim(kap).forEach(function (k) { L.push({ y: 'e|' + adres(), a: k.a, i: k.i, v: k.v, z: simdi }); });
    pencereler().forEach(function (d) { yarim(d).forEach(function (k) { L.push({ y: d._yer.y, o: d._yer.o, a: k.a, i: k.i, v: k.v, z: simdi }); }); });
    m = JSON.stringify(L.map(function (x) { return [x.y, x.a, x.i, x.v]; }));
    if (m === sonTaslak) return;
    sonTaslak = m; try { CM.veri.ic(TASLAK, L.length ? L.slice(-12) : undefined); } catch (e) { /* yok say */ }
  }
  /* Arama yazısı uygulama bellekten atılınca da kalır: kişinin kendi kayıt deposunda durur, açık tarayıcı deposuna (localStorage) yazılmaz. */
  function aramaYaz() {
    if (!kap || suren || ornek() || !CM.veri || CM.veri.kalici === false || !CM.veri.ic) return;
    var L = (gorunuyor() ? gorunen() : iz).filter(function (x) { return x.t === 'q' && x.v; }), m = JSON.stringify([adres(), L]);
    if (m === sonArama || (!L.length && !sonArama)) return;
    sonArama = L.length ? m : ''; try { CM.veri.ic(TASLAK + 'Ara', L.length ? { h: adres(), i: L, z: Date.now() } : undefined); } catch (e) { /* yok say */ }
  }
  function onDeger(d) { return [].filter.call(d.querySelectorAll(SEC.y), function (e) { return uygun(e, 'y'); }).map(function (e) { return e.value; }).join('\n'); }
  /* Pencere açıldı (arayuz.js). Uygulama, aynı pencerede yazı yarımken kapanmışsa yazı geri gelir. Pencere kişi eliyle kapanınca yarım yazı tutulmaz. */
  Y.pencere = function (d, baslik) {
    if (!kap || ornek()) return;
    d._yer = { y: 'p|' + duz(baslik), o: onDeger(d) };
    var E = eski.filter(function (x) { return x.y === d._yer.y && x.o === d._yer.o; });
    if (E.length) { E.forEach(function (z) { doldur(d, z); }); eski = eski.filter(function (x) { return E.indexOf(x) < 0; }); if (E.some(function (z) { return z.oldu; })) soyle(); planla(); }
    d.addEventListener('close', function () { yazilan = yazilan.filter(function (x) { return !d.contains(x.e); }); planla(); });
  };

  /* ---------- açılış ----------
     Kabuk, kayıtlar okunduktan ve kilit açıldıktan sonra, ilk çizimden önce bir kez çağırır. Adres boşsa ve uygulama az önce (2 saat, aynı gün) bu kişinin elinden gitmişse son ekran açılır. */
  Y.basla = function (k) {
    if (kap) return; kap = k;
    var o = null, s = null, st = null, simdi = Date.now(), ben = kim();
    try { st = g.history.state; } catch (e) { st = null; }
    try { o = JSON.parse(g.sessionStorage.getItem(SN) || 'null'); s = JSON.parse(g.localStorage.getItem(SON) || 'null'); } catch (e) { /* okunamadı: baştan */ }
    if (CM.veri && CM.veri.dinle) CM.veri.dinle(yazildi);
    if (!ben || ornek()) return;
    if (o && o.k === ben && simdi - o.t < GUN && o.hal && typeof o.hal === 'object') hal = o.hal;
    if (!(st && typeof st.cmYer === 'number') && !g.location.hash && /^(\?masa)?$/.test(g.location.search || '') && s && s.s === sayfa && s.k === ben && s.g === gun() && simdi - s.t < SOGUK && s.hal && /^#\/[^=]*$/.test(s.hal.h || '')) {
      try { g.history.replaceState({ cmYer: 0 }, '', g.location.pathname + (g.location.search || '') + (s.hal.h === '#/' ? '' : s.hal.h)); hal = { 0: s.hal }; var a = CM.veri.ic(TASLAK + 'Ara'); if (a && a.h === s.hal.h && Array.isArray(a.i) && simdi - a.z < SOGUK) { s.hal.i = s.hal.i.concat(a.i); sonArama = 'x'; } } catch (e) { /* baştan */ }
    }
    try { var L = CM.veri.ic(TASLAK); eski = Array.isArray(L) ? L.filter(function (x) { return x && typeof x.v === 'string' && typeof x.a === 'string' && simdi - x.z < GUN; }) : []; if (Array.isArray(L) && L.length !== eski.length) CM.veri.ic(TASLAK, eski.length ? eski : undefined); } catch (e) { eski = []; }
    try { var A = CM.veri.ic(TASLAK + 'Ara'); if (A && simdi - A.z >= SOGUK) CM.veri.ic(TASLAK + 'Ara', undefined); if (s && !(simdi - s.t < SOGUK)) g.localStorage.removeItem(SON); } catch (e) { /* yok say */ }      // süresi dolan iz cihazda durmaz
  };
  Y._hal = function () { return { no: no, hal: hal, iz: iz, eski: eski, suren: !!suren }; };
})();
