/* Kahyon Çalışma Masası · bağlı cihazlar listesi (13.12).
   Her cihaz kendini 'cihazlar' kaydına yazar: {[cihaz kimliği]: {ad, tur, ilk, son}}. Kayıt diğer kayıtlar gibi kilitli taşınır;
   her cihaz yalnız kendi satırını yazdığı için çakışmaz. Yalnız kaba bilgi: cihaz türü, işletim sistemi, tarayıcı (tam tarayıcı kimliği yok).
   Cihazlarım kartı "N cihaz bağlı" listesini buradan çizer. Yeni bir bağda (aç, katıl, kodu yenile) liste yalnız bu cihaza iner.
   BUGÜN KARTI (22.12): bu cihazın daha önce görmediği bir cihaz listeye girince "Masana yeni bir cihaz bağlandı" bir kez sorulur.
   Görülen cihaz kimlikleri 'gorulenCihaz' (cm2_hizli, dizi) içinde yalnız bu cihazda durur: eşitlenmez, yedeğe girmez, eski sürüm dokunmaz.
   Bu kayıt hiç yoksa (kart gelmeden önce bağlanmış kullanıcı) ve listede başka cihaz varsa bir kez "Hepsi senin mi?" sorulur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var V = CM.veri;
  if (!V || !V.al || !V.koy) return;
  var ANAHTAR = 'cihazlar', KIMLIK = 'cm2_cihaz_kimlik', GORULEN = 'gorulenCihaz', TAZE = 6 * 3600 * 1000;

  function kimlik() {
    var k = null;
    try { k = localStorage.getItem(KIMLIK); } catch (e) { /* yok say */ }
    if (!k) {
      var a = new Uint8Array(8); (window.crypto || {}).getRandomValues ? window.crypto.getRandomValues(a) : a.forEach(function (x, i) { a[i] = Math.random() * 256; });
      k = 'c' + [].map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      try { localStorage.setItem(KIMLIK, k); } catch (e) { /* yok say */ }
    }
    return k;
  }
  function ua() { return String((navigator && navigator.userAgent) || ''); }
  function tur() {
    var s = ua(), dok = (navigator.maxTouchPoints || 0) > 1;
    if (/iPad|Tablet/i.test(s) || (/Macintosh/.test(s) && dok)) return 'tablet';
    if (/Android/i.test(s)) return /Mobile/i.test(s) ? 'telefon' : 'tablet';
    if (/iPhone|iPod|Mobile/i.test(s)) return 'telefon';
    return 'bilgisayar';
  }
  function sistem() {
    var s = ua(), dok = (navigator.maxTouchPoints || 0) > 1;
    if (/iPhone|iPod/.test(s)) return 'iPhone';
    if (/iPad/.test(s) || (/Macintosh/.test(s) && dok)) return 'iPad';
    if (/Android/i.test(s)) return 'Android';
    if (/Windows/i.test(s)) return 'Windows';
    if (/CrOS/.test(s)) return 'Chromebook';
    if (/Macintosh|Mac OS/i.test(s)) return 'Mac';
    if (/Linux/i.test(s)) return 'Linux';
    return '';
  }
  function tarayici() {
    var s = ua();
    if (/\bEdg(?:e|A|iOS)?\//.test(s)) return 'Edge';
    if (/\bOPR\//.test(s)) return 'Opera';
    if (/SamsungBrowser\//.test(s)) return 'Samsung Internet';
    if (/\b(?:Firefox|FxiOS)\//.test(s)) return 'Firefox';
    if (/\b(?:Chrome|CriOS)\//.test(s)) return 'Chrome';
    if (/Safari/.test(s)) return 'Safari';
    return '';
  }
  function anaEkran() {
    try { if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true; } catch (e) { /* yok say */ }
    return navigator.standalone === true;
  }
  function ad() {
    var t = tur(), si = sistem(), ta = tarayici();
    var bas = si === 'iPhone' || si === 'iPad' ? si : (si ? si + ' ' : '') + t;
    return bas + (anaEkran() ? ' · ana ekrandaki uygulama' : (ta ? ' · ' + ta : ''));
  }
  function kayit() { var m = V.al(ANAHTAR, {}); return m && typeof m === 'object' ? m : {}; }
  function bagli() { return !!(CM.esitle && CM.esitle.durum && CM.esitle.durum().acik); }

  /* Bu cihazın satırını yazar (bağlıyken; adı değiştiyse ya da 6 saatte bir) */
  function kaydet(zorla) {
    if (!bagli() && !zorla) return;
    var m = kayit(), id = kimlik(), b = m[id], simdi = Date.now(), a = ad();
    if (!zorla && b && b.ad === a && b.tur === tur() && simdi - (b.son || 0) < TAZE) return;
    var y = Object.assign({}, m); y[id] = { ad: a, tur: tur(), ilk: (b && b.ilk) || simdi, son: simdi };
    V.koy(ANAHTAR, y);
  }
  /* Liste yalnız bu cihaz */
  function sifirla() {
    var id = kimlik(), y = {}; y[id] = { ad: ad(), tur: tur(), ilk: Date.now(), son: Date.now() };
    V.koy(ANAHTAR, y);
  }
  /* Yeni bir kasaya geçerken (esitle.js: aç, katıl, kodu yenile): eski bağın cihazları listeden ve "görülenler"den çıkar.
     Dönen işlev ikisini de geri koyar (bağlantı kurulamadıysa hiçbir şey değişmemiş olur). */
  function yeniBag() {
    var liste0 = V.al(ANAHTAR, null), gorulen0 = V.hizli.al(GORULEN, undefined);
    sifirla(); V.hizli.koy(GORULEN, []);
    return function () { V.koy(ANAHTAR, liste0 === null ? undefined : liste0); V.hizli.koy(GORULEN, gorulen0); };
  }
  function cikar(id) { if (id === kimlik()) return; var y = Object.assign({}, kayit()); delete y[id]; V.koy(ANAHTAR, y); }
  /* [{id, ad, tur, ilk, son, bu}] — bu cihaz başta, sonra en son açılan */
  function liste() {
    var m = kayit(), id = kimlik();
    if (bagli() && !m[id]) { m = Object.assign({}, m); m[id] = { ad: ad(), tur: tur(), son: Date.now() }; }
    return Object.keys(m).filter(function (k) { return m[k] && typeof m[k] === 'object'; }).map(function (k) {
      return { id: k, ad: String(m[k].ad || 'Cihaz').slice(0, 60), tur: m[k].tur || 'bilgisayar', ilk: +m[k].ilk || 0, son: +m[k].son || 0, bu: k === id };
    }).sort(function (a, b) { return (b.bu - a.bu) || (b.son - a.son); });
  }

  /* ---------- Bugün kartı ---------- */
  function gorulen() { var g = V.hizli.al(GORULEN, null); return Array.isArray(g) ? g : null; }
  /* Listedeki bütün cihazlar görülmüş sayılır (yeniler eklenir, eskiler düşmez). */
  function goruldu() {
    var g = gorulen() || [], y = g.slice();
    liste().forEach(function (c) { if (!c.bu && y.indexOf(c.id) < 0) y.push(c.id); });
    V.hizli.koy(GORULEN, y);
  }
  /* Eşitleme açık mı: ilk çizimde (durum daha okunmadan) da bilinsin diye esitle.js'in bıraktığı işarete bakılır. Bağı kopmuş cihazda işaret yoktur. */
  function bagAcik() { try { return !!V.esitleDbAd && localStorage.getItem('cm2_esitle_acik_' + V.esitleDbAd()) === '1'; } catch (e) { return false; } }
  /* → null | {tur:'yeni', liste:[görülmemiş cihazlar]} | {tur:'eski', liste:[bu cihaz + ötekiler]} */
  function bekleyen() {
    if (!bagAcik()) return null;
    var L = liste(), baska = L.filter(function (c) { return !c.bu; }), g = gorulen();
    if (!baska.length) return null;
    if (!g) return { tur: 'eski', liste: L };
    var y = baska.filter(function (c) { return g.indexOf(c.id) < 0; });
    return y.length ? { tur: 'yeni', liste: y } : null;
  }
  function turAd(t) { return t === 'telefon' || t === 'tablet' || t === 'bilgisayar' ? t : 'cihaz'; }
  /* "telefon, bilgisayar" · aynı türden birkaç tane: "2 telefon, bilgisayar" · bu cihaz listedeyse başta: "bu telefon, bir telefon daha, bilgisayar" */
  function turYaz(L) {
    var say = {}, sira = [], bu = null;
    (L || []).forEach(function (c) { var t = turAd(c.tur); if (c.bu) { bu = t; return; } if (!say[t]) { say[t] = 0; sira.push(t); } say[t]++; });
    return (bu ? ['bu ' + bu] : []).concat(sira.map(function (t) {
      return t === bu ? (say[t] > 1 ? say[t] : 'bir') + ' ' + t + ' daha' : (say[t] > 1 ? say[t] + ' ' : '') + t;
    })).join(', ');
  }
  function iki(n) { return ('0' + n).slice(-2); }
  /* "bugün 21.40" · "dün 21.40" · "18 Aralık 21.40" */
  function zamanYaz(ms) {
    if (!ms) return '';
    var T = CM.ui.tarih, d = new Date(ms), iso = T.iso(d), bugun = T.bugun();
    return (iso === bugun ? 'bugün' : iso === T.ekle(bugun, -1) ? 'dün' : T.trTarih(d)) + ' ' + iki(d.getHours()) + '.' + iki(d.getMinutes());
  }
  function imza(b) { return b ? b.tur + ':' + b.liste.map(function (c) { return c.id; }).join(',') : ''; }
  function bugunKart() {
    var b = bekleyen(); if (!b) return null;
    var ui = CM.ui, el = ui.el, yeni = b.tur === 'yeni', cok = b.liste.length > 1, kart = null;
    function tamam() {
      goruldu();
      if (kart && kart.parentNode) kart.parentNode.removeChild(kart);
      var h = document.getElementById('ekranBaslik'); if (h) { try { h.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      ui.bildir('Tamam. Bağlı cihazların Ayarlar › Cihazlarım’da görünür.');
    }
    function yenile() { if (CM.esitle && CM.esitle.kodYenile) CM.esitle.kodYenile({ kart: true }); }
    var ic = yeni
      ? [ui.baslik('telefon', cok ? 'Masana yeni cihazlar bağlandı' : 'Masana yeni bir cihaz bağlandı'),
        el('ul', { class: 'b-cihaz-liste' }, b.liste.map(function (c) {
          var z = zamanYaz(c.ilk);
          return el('li', el('b', turAd(c.tur) + (z ? ' · ' + z : '')), c.ad ? el('span', { class: 'ikincil' }, c.ad) : null);
        })),
        el('p', 'Sen bağladıysan bir şey yapmana gerek yok.'),
        el('div', { class: 'dugmeler' }, ui.dugme('Ben bağladım', { tur: 'ana', tikla: tamam }), ui.dugme('Ben değilim: bağlantıyı kes ve kodu yenile', { tur: 'ikinci', tikla: yenile }))]
      : [ui.baslik('telefon', 'Masana bağlı cihazlar'),
        el('p', el('b', turYaz(b.liste) + '.'), ' Hepsi senin mi?'),
        el('div', { class: 'dugmeler' }, ui.dugme('Hepsi benim', { tur: 'ana', tikla: tamam }), ui.dugme('Emin değilim: kodu yenile', { tur: 'ikinci', tikla: yenile })),
        el('p', { class: 'ikincil' }, 'Kodu yenilersen öbür cihazların bağı kopar; kayıtların bu cihazda kalır. Kendi cihazlarını yeniden bağlarsın.'),
        el('p', { class: 'ikincil' }, 'Listede görmediğin bir cihazdan kuşkulanıyorsan da kodu yenile.')];
    kart = el('section', { class: 'kart vurgu b-cihaz', 'aria-label': yeni ? 'Yeni bağlanan cihaz' : 'Bağlı cihazlar', 'data-imza': imza(b) }, ic);
    return kart;
  }
  /* Eşitleme arkada bitince: kart gerekiyorsa ve ekranda yoksa Bugün bir kez yeniden çizilir (pencere açıkken ya da yazı yazılırken değil). */
  var denenen = '';
  function kartTazele() {
    var im = imza(bekleyen());
    if (!im || im === denenen || !CM.ekran || !CM.ekran.aktif || CM.ekran.aktif() !== 'bugun' || !CM.ui || CM.ui.pencereAcik()) return;
    if (document.body.classList.contains('rehberde')) return;
    var a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    var v = document.querySelector('.b-cihaz'); denenen = im;
    if (!v || v.getAttribute('data-imza') !== im) CM.ekran.yenile();
  }

  if (CM.olay && CM.olay.dinle) CM.olay.dinle('esitle-durum', function (d) {
    setTimeout(function () { kaydet(false); }, 1500);
    /* Tek cihazlı bağda liste baştan "görülmüş" sayılır; sonra gelen ilk cihaz "yeni cihaz" kartıyla sorulur. */
    if (d && d.kod === 'esitlendi' && d.acik && bagAcik() && !gorulen() && !liste().some(function (c) { return !c.bu; })) V.hizli.koy(GORULEN, []);
    try { kartTazele(); } catch (e) { /* yok say */ }
  });
  if (V.hazirla) V.hazirla().then(function () { setTimeout(function () { kaydet(false); }, 3000); }, function () { });
  CM.cihazlar = { liste: liste, kaydet: kaydet, sifirla: sifirla, yeniBag: yeniBag, cikar: cikar, kimlik: kimlik, ad: ad, tur: tur, turYaz: turYaz, goruldu: goruldu, bekleyen: bekleyen, bugunKart: bugunKart,
    bagli: function () { return bagAcik() && liste().some(function (c) { return !c.bu; }); } };
})();
