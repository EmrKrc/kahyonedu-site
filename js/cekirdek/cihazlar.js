/* Kahyon Çalışma Masası · bağlı cihazlar listesi (13.12).
   Her cihaz kendini 'cihazlar' kaydına yazar: {[cihaz kimliği]: {ad, tur, ilk, son}}. Kayıt diğer kayıtlar gibi kilitli taşınır;
   her cihaz yalnız kendi satırını yazdığı için çakışmaz. Yalnız kaba bilgi: cihaz türü, işletim sistemi, tarayıcı (tam tarayıcı kimliği yok).
   Cihazlarım kartı "N cihaz bağlı" listesini buradan çizer. Yeni bir bağda (aç, katıl, kodu yenile) liste yalnız bu cihaza iner.
   BUGÜN KARTI (22.12): bu cihazın daha önce görmediği bir cihaz listeye girince "Masana yeni bir cihaz bağlandı" bir kez sorulur.
   Görülen cihaz kimlikleri 'gorulenCihaz' (cm2_hizli, dizi) içinde yalnız bu cihazda durur: eşitlenmez, yedeğe girmez, eski sürüm dokunmaz.
   Bu kayıt hiç yoksa (kart gelmeden önce bağlanmış kullanıcı) ve listede başka cihaz varsa bir kez "Hepsi senin mi?" sorulur.
   KESİLEN CİHAZLAR (22.12): bağ yenilenirken listedeki satırlar 'kesilenCihaz' (cm2_hizli, {"kimlik:ilk": son}; yalnız bu cihazda) içine yazılır. 237 ve öncesi yeniden
   bağlanırken kendi eski listesini de getirir; bağı kesilmiş cihaz "yeni bağlandı" görünür, kişi boşuna yeniden keserdi. Kesildiği günkü hâliyle ya da daha
   eskisiyle geri gelen satır gösterilmez ve son:0 ile işaretlenir. son:0 = "bağlı değil": hiçbir cihazda görünmez. Gerçekten bağlı cihaz kendi satırında son:0 görünce
   (237 de: 6 saat kuralı) onu hemen yeniden yazar ve listeye döner. Satır SİLİNMEZ: eski sürüm silineni "eksik" sayıp geri getirir, iki cihaz birbirini boşuna yazardı.
   'ilk' ile 'son' hep o cihazın kendi saatindendir; iki cihazın saati farklıysa da sonuç değişmez.
   GÜVENLİK İZİ (23.12; Y1, D1): masa bu cihazdan yeni bir cihaza verildiğinde ve kurtarma kodu bu cihazda gösterildiğinde iz yazılır: 'guvenIz' (cm2_hizli, dizi:
   {t:'ver'|'kod', z: an, k: 'Ben yaptım' denen an, b: 1 → belki, e: 1 → eski bağ}). Yalnız bu cihazda; eşitlenmez, yedeğe girmez, adres ya da kod taşımaz. Liste kartından farkı:
   karşı cihaz kendini listeye HİÇ yazmasa da çıkar. Bugün'de 7 gün durur. İlk üç saatte verilen "Ben yaptım" yalnız erteler: telefonu birkaç dakika eline alan kişi izi
   kapatamasın, sahibi sonra bir kez görsün. Saat ileri alınıp kapatılan ya da süresi geçirilen iz, saat düzelince geri gelir; satır silinmez. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var V = CM.veri;
  if (!V || !V.al || !V.koy) return;
  var ANAHTAR = 'cihazlar', KIMLIK = 'cm2_cihaz_kimlik', GORULEN = 'gorulenCihaz', KESILEN = 'kesilenCihaz', KESILEN_EN = 60, TAZE = 6 * 3600 * 1000;
  var IZ = 'guvenIz', IZ_EN = 30, IZ_SURE = 7 * 86400000, IZ_ERTE = 3 * 3600000;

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
    if (CM.UYG) return bas + (si === 'Android' ? ' · telefon uygulaması' : ' · App Store uygulaması');      // aynı cihazda site ve uygulama ayrı satırdır: adları da ayrı olur
    return bas + (anaEkran() ? ' · ana ekrandaki uygulama' : (ta ? ' · ' + ta : ''));
  }
  function kayit() { var m = V.al(ANAHTAR, {}); return m && typeof m === 'object' ? m : {}; }
  function bagli() { return !!(CM.esitle && CM.esitle.durum && CM.esitle.durum().acik); }

  function satirMi(s) { return !!s && typeof s === 'object'; }
  function kesilen() { var k = V.hizli.al(KESILEN, null); return k && typeof k === 'object' && !Array.isArray(k) ? k : {}; }
  function satirAd(id, s) { return id + ':' + (+s.ilk || 0); }
  function bagsiz(s) { return satirMi(s) && s.son === 0; }
  function hayalet(K, id, s) { var e = id !== kimlik() && satirMi(s) ? K[satirAd(id, s)] : undefined; return typeof e === 'number' && (+s.son || 0) <= e; }

  /* Bu cihazın satırını yazar (bağlıyken; adı değiştiyse, işaretlendiyse ya da 6 saatte bir) ve geri gelmiş kesik satırları işaretler.
     İşaretlenen satır "kesilenler"den çıkar: o cihaz gerçekten bağlıysa bir sonraki yazdığı hep geçerlidir (saati geri alınmış olsa da), iki cihaz çekişmez. */
  function kaydet(zorla) {
    if (!bagli() && !zorla) return;
    var m = kayit(), id = kimlik(), b = m[id], simdi = Date.now(), a = ad(), K = kesilen();
    var kesik = Object.keys(m).filter(function (k) { return hayalet(K, k, m[k]); });
    var taze = !zorla && b && b.ad === a && b.tur === tur() && !bagsiz(b) && simdi - (b.son || 0) < TAZE;
    if (taze && !kesik.length) return;
    var y = Object.assign({}, m);
    if (kesik.length) {
      var K2 = Object.assign({}, K);
      kesik.forEach(function (k) { delete K2[satirAd(k, m[k])]; y[k] = Object.assign({}, m[k], { son: 0 }); });
      V.hizli.koy(KESILEN, K2);
    }
    if (!taze) y[id] = { ad: a, tur: tur(), ilk: (b && b.ilk) || simdi, son: simdi };
    V.koy(ANAHTAR, y);
  }
  /* Liste yalnız bu cihaz */
  function sifirla() {
    var id = kimlik(), y = {}; y[id] = { ad: ad(), tur: tur(), ilk: Date.now(), son: Date.now() };
    V.koy(ANAHTAR, y);
  }
  /* Yeni bir kasaya geçerken (esitle.js: aç, katıl, kodu yenile): eski bağın cihazları listeden ve "görülenler"den çıkar, "kesilenler"e yazılır.
     Dönen işlev hepsini geri koyar (bağlantı kurulamadıysa hiçbir şey değişmemiş olur). */
  function yeniBag() {
    var liste0 = V.al(ANAHTAR, null), gorulen0 = V.hizli.al(GORULEN, undefined), kesilen0 = V.hizli.al(KESILEN, undefined), iz0 = V.hizli.al(IZ, undefined);
    var m = kayit(), K = Object.assign({}, kesilen()), y = {};
    Object.keys(m).forEach(function (k) { if (k !== kimlik() && satirMi(m[k])) { var a = satirAd(k, m[k]), e = Math.max(K[a] || 0, +m[k].ilk || 0, +m[k].son || 0); delete K[a]; K[a] = e; } });
    Object.keys(K).slice(-KESILEN_EN).forEach(function (a) { y[a] = K[a]; });
    sifirla(); V.hizli.koy(GORULEN, []); V.hizli.koy(KESILEN, y);
    if (izler().length) V.hizli.koy(IZ, izler().map(function (x) { return Object.assign({}, x, { e: 1 }); }));      // eski kod artık çalışmaz: sorulmaz, listede durur
    return function () { V.koy(ANAHTAR, liste0 === null ? undefined : liste0); V.hizli.koy(GORULEN, gorulen0); V.hizli.koy(KESILEN, kesilen0); V.hizli.koy(IZ, iz0); };
  }
  /* Az önce katılınan masanın cihazları katılma ekranında yazıyordu: görülmüş ve bağlı sayılır (bu cihazın eski listesinde de duran satır "kesik" kalmasın). */
  function katildi() {
    var m = kayit(), K = Object.assign({}, kesilen());
    Object.keys(m).forEach(function (k) { if (satirMi(m[k])) delete K[satirAd(k, m[k])]; });
    V.hizli.koy(KESILEN, K); goruldu();
  }
  function cikar(id) { var m = kayit(); if (id === kimlik() || !satirMi(m[id])) return; var y = Object.assign({}, m); y[id] = Object.assign({}, m[id], { son: 0 }); V.koy(ANAHTAR, y); }
  /* [{id, ad, tur, ilk, son, bu}] — bu cihaz başta, sonra en son açılan */
  function liste() {
    var m = kayit(), id = kimlik(), K = kesilen();
    if (bagli() && !m[id]) { m = Object.assign({}, m); m[id] = { ad: ad(), tur: tur(), son: Date.now() }; }
    return Object.keys(m).filter(function (k) { return satirMi(m[k]) && (k === id || !bagsiz(m[k])) && !hayalet(K, k, m[k]); }).map(function (k) {
      return { id: k, ad: String(m[k].ad || 'Cihaz').slice(0, 60), tur: m[k].tur || 'bilgisayar', ilk: +m[k].ilk || 0, son: +m[k].son || 0, bu: k === id };
    }).sort(function (a, b) { return (b.bu - a.bu) || (b.son - a.son); });
  }

  /* ---------- güvenlik izi ---------- */
  function izler() { var L = V.hizli.al(IZ, null); return (Array.isArray(L) ? L : []).filter(function (x) { return satirMi(x) && (x.t === 'ver' || x.t === 'kod') && +x.z > 0; }); }
  /* sessiz: işi yapan kişi zaten ekranın başında (ilk bağlama, kod yenileme): ilk üç saat sorulmaz. → izin kimliği */
  function iz(t, sessiz) {
    var L = izler(), z = Date.now(), y;
    while (L.some(function (x) { return x.z === z; })) z++;
    y = { t: t === 'ver' ? 'ver' : 'kod', z: z }; if (sessiz) y.k = z;
    V.hizli.koy(IZ, L.concat(y).slice(-IZ_EN)); return z;
  }
  /* sonuc: 'yok' → olmadı, iz kalkar · 'belki' → sunucuya ulaşmış olabilir */
  function izBitir(z, sonuc) {
    V.hizli.koy(IZ, izler().filter(function (x) { return !(x.z === z && sonuc === 'yok'); }).map(function (x) { return x.z === z && sonuc === 'belki' ? Object.assign({}, x, { b: 1 }) : x; }));
  }
  function izKapat(L) {
    var simdi = Date.now(), z = L.map(function (x) { return x.z; });
    V.hizli.koy(IZ, izler().map(function (x) { return z.indexOf(x.z) >= 0 ? Object.assign({}, x, { k: simdi }) : x; }));
  }
  /* Şimdi sorulacak izler, yenisi başta. İleri bir saatle verilmiş "Ben yaptım" sayılmaz ve kayıttan kalkar. */
  function izGor() {
    if (!bagAcik()) return [];
    var simdi = Date.now(), L = izler();
    if (L.some(function (x) { return x.k > simdi + 60000; })) { L = L.map(function (x) { if (!(x.k > simdi + 60000)) return x; var y = Object.assign({}, x); delete y.k; return y; }); V.hizli.koy(IZ, L); }
    return L.filter(function (x) {
      if (x.e || simdi - x.z >= IZ_SURE) return false;
      return !(x.k && (x.k - x.z >= IZ_ERTE || Math.abs(simdi - x.z) < IZ_ERTE));
    }).reverse();
  }
  function izYaz(x) { return x.t === 'kod' ? 'kurtarma kodun gösterildi' : x.b ? 'masan yeni bir cihaza verilmiş olabilir' : 'masan yeni bir cihaza verildi'; }
  function izKart(L) {
    var ui = CM.ui, el = ui.el, kart = null, kod = L.some(function (x) { return x.t === 'kod'; }), ver = L.some(function (x) { return x.t === 'ver'; });
    function tamam() {
      izKapat(L);
      if (kart && kart.parentNode) kart.parentNode.removeChild(kart);
      var h = document.getElementById('ekranBaslik'); if (h) { try { h.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      ui.bildir('Tamam.');
    }
    kart = el('section', { class: 'kart vurgu b-cihaz', 'aria-label': 'Masanın güvenliği', 'data-imza': izImza(L) },
      ui.baslik('kilit', kod && ver ? 'Bunları sen mi yaptın?' : ver ? 'Masanı yeni bir cihaza sen mi verdin?' : 'Kurtarma kodunu sen mi açtın?'),
      el('ul', { class: 'b-cihaz-liste' }, L.slice(0, 3).map(function (x) { return el('li', el('b', bas(zamanYaz(x.z))), el('span', { class: 'ikincil' }, bas(izYaz(x)))); })),
      el('p', 'Sen yaptıysan bir şey yapmana gerek yok.'),
      el('div', { class: 'dugmeler' }, ui.dugme('Ben yaptım', { tur: 'ana', tikla: tamam }),
        ui.dugme('Ben değilim: bağlantıyı kes ve kodu yenile', { tur: 'ikinci', tikla: function () { if (CM.esitle && CM.esitle.kodYenile) CM.esitle.kodYenile({ kart: true }); } })));
    return kart;
  }
  function bas(s) { s = String(s || ''); return s ? s.charAt(0).toLocaleUpperCase('tr') + s.slice(1) : s; }
  function izImza(L) { return L.length ? 'iz:' + L.map(function (x) { return x.z; }).join(',') : ''; }
  /* Cihazlarım › Daha fazlası: bu cihazdaki son üç iz (kapatılmış ya da eskimiş olsa da). → öğe | null */
  function izListe() {
    var L = izler().slice(-3).reverse(); if (!L.length) return null;
    return CM.ui.el('p', { class: 'ikincil' }, 'Bu cihazda: ' + L.map(function (x) { return izYaz(x) + ' (' + zamanYaz(x.z) + ')'; }).join(', ') + '.');
  }

  /* ---------- Bugün kartı ---------- */
  function gorulen() { var g = V.hizli.al(GORULEN, null); return Array.isArray(g) ? g : null; }
  /* L (kartta yazan cihazlar; verilmezse listedekilerin hepsi) görülmüş sayılır: yeniler eklenir, eskiler düşmez. */
  function goruldu(L) {
    var g = gorulen() || [], y = g.slice();
    (Array.isArray(L) ? L : liste()).forEach(function (c) { if (!c.bu && y.indexOf(c.id) < 0) y.push(c.id); });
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
  function kartImza() { var b = bekleyen(); return b ? imza(b) : izImza(izGor()); }
  function bugunKart() {
    var b = bekleyen(); if (!b) { var L = izGor(); return L.length ? izKart(L) : null; }      // önce listeye giren cihaz; o yoksa bu cihazdaki izler
    var ui = CM.ui, el = ui.el, yeni = b.tur === 'yeni', cok = b.liste.length > 1, kart = null;
    function tamam() {
      goruldu(b.liste);                                           // yalnız kartta yazanlar: o sırada bağlanan bir cihaz sorulmadan onaylanmasın
      izKapat(izGor().filter(function (x) { return x.t === 'ver'; }));      // aynı iş ikinci kez hemen sorulmaz (ilk üç saatteki yanıt yalnız erteler)
      if (kart && kart.parentNode) kart.parentNode.removeChild(kart);
      var h = document.getElementById('ekranBaslik'); if (h) { try { h.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      ui.bildir('Tamam. Bağlı cihazların Ayarlar › Cihazlarım’da görünür.');
      if (kartImza() && CM.ekran && CM.ekran.yenile) CM.ekran.yenile();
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
    var im = kartImza();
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
  CM.cihazlar = { liste: liste, kaydet: kaydet, sifirla: sifirla, yeniBag: yeniBag, katildi: katildi, cikar: cikar, kimlik: kimlik, ad: ad, tur: tur, turYaz: turYaz, goruldu: goruldu, bekleyen: bekleyen, sorulacak: function () { return !!kartImza(); }, bugunKart: bugunKart,
    iz: iz, izBitir: izBitir, izGor: izGor, izListe: izListe,
    bagli: function () { return bagAcik() && liste().some(function (c) { return !c.bu; }); } };
})();
