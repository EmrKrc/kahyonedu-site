/* Masadayım · VELİ ve ÖĞRETMEN kayıtlarının cihazlar arası eşitlemesi (1.1)
   Öğrenci masasının eşitlemesinden (esitle.js) AYRIDIR: ayrı kasa, ayrı anahtar türetmesi, ayrı durum kaydı. Biri öbürünün kayıtlarını okumaz, yazmaz.
   · Kasa: kişinin cihazında üretilen 128 bitlik sırdan HKDF-SHA256 ile türeyen AES-GCM-256 anahtarıyla kilitlenir; anahtar sunucuya gitmez, sunucu içeriği okuyamaz.
     Türetme bilgisinde rol adı geçer: bir öğrenci masasının kodu veli kasasını, veli kodu öğretmen kasasını açmaz (eski sürüm de açamaz).
   · Birleşme: veri.js'in iki sekme için kullandığı üç yönlü kural (V.ucYonlu): iki yanda eklenen kalır, bir yanda silinen gider, düzenleme silmeyi yener.
     Birleşmeden sonra ayrı bir denetim iki yanın da hiçbir kaydının açıklanamadan düşmediğine bakar; düşüyorsa hiçbir şey silinmeden birleşir, o da olmazsa yazılmaz.
   · Cihaza yazmadan önce buradaki hâl yedeklenir (son 3).
   Kayıt adları: veli_* ya da ogr_* ile başlayan bütün koleksiyonlar; öğretmende ayrıca kendi şablonları (V.ic 'ogrSablonlar', pakette ogr_sablonlar).
   Bu dosya esitle.js'ten sonra yüklenir; oradan yalnız kod biçimi, şifreleme, ağ kapısı ve kamera alınır (CM.esitleCekirdek). */
(function () {
  'use strict';
  if (window.CM && window.CM.ROL_ESITLE === false) return;
  var g = window, CM = g.CM = g.CM || {}, R = CM.esitleRol = {}, V = CM.veri, C = CM.esitleCekirdek;
  if (!C || !V) { R.destek = false; return; }
  var ON = { veli: 'veli_', ogretmen: 'ogr_' }, SABLON = 'ogr_sablonlar', SABLON_IC = 'ogrSablonlar', KOK = CM.KOK || './';
  var PAKET = 1, MAX_B64 = 5600000, CIHAZ_EN = 6, GUN30 = 30 * 86400000, YEDEK_EN = 3, GECICI_SURE = 5 * 60000;
  var yol = (g.location && g.location.pathname) || '', rol = /\/veli(\/|$)/.test(yol) ? 'veli' : /\/ogretmen(\/|$)/.test(yol) ? 'ogretmen' : null;
  R.destek = !!C.destek; R.rol = function () { return rol; };

  /* ------------------------------------------------------------------ küçük yardımcılar ------------------------------------------------------------------ */
  function duz(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function kopya(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  /* Alan sırasından bağımsız yazım: iki cihazın aynı içeriği aynı metni verir. Boş liste/nesne "yok" ile aynıdır. */
  function kanon(x) {
    if (x === undefined) return 'u';
    if (x === null || typeof x !== 'object') return JSON.stringify(x);
    if (Array.isArray(x)) return '[' + x.map(kanon).join(',') + ']';
    return '{' + Object.keys(x).sort().filter(function (k) { return x[k] !== undefined; }).map(function (k) { return JSON.stringify(k) + ':' + kanon(x[k]); }).join(',') + '}';
  }
  function bosMu(v) { return v === undefined || v === null || (typeof v === 'object' && !Object.keys(v).length); }
  function iz(s) { return s ? Object.keys(s).sort().filter(function (k) { return !bosMu(s[k]); }).map(function (k) { return k + '=' + kanon(s[k]); }).join('\n') : null; }
  function ayni(a, b) { return !!a && !!b && iz(a) === iz(b); }
  function hata(kod, bekle) { var e = new Error(kod); e.kod = kod; if (bekle) e.bekle = bekle; return e; }
  function uyu(ms) { return new Promise(function (c) { setTimeout(c, ms); }); }

  /* ------------------------------------------------------------------ anahtar ------------------------------------------------------------------ */
  var anahtarlar = {};
  /* sır (hex) + rol → {k, t, anahtar}: öğrenci kasasıyla aynı tuz, ayrı bilgi metni */
  function turet(hex, r) {
    var ad = r + ':' + hex; if (anahtarlar[ad]) return anahtarlar[ad];
    var S = g.crypto.subtle, TE = new TextEncoder();
    var soz = S.importKey('raw', C.hexBayt(hex), 'HKDF', false, ['deriveBits', 'deriveKey']).then(function (h) {
      function par(b) { return { name: 'HKDF', hash: 'SHA-256', salt: TE.encode('kahyon-kasa-v1'), info: TE.encode(b + ':' + r) }; }
      return Promise.all([S.deriveBits(par('kimlik'), h, 256), S.deriveBits(par('sifre'), h, 256), S.deriveKey(par('anahtar'), h, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])])
        .then(function (x) { return { k: C.hexYaz(x[0]), t: C.hexYaz(x[1]), anahtar: x[2] }; });
    });
    anahtarlar = {}; anahtarlar[ad] = soz;
    soz.catch(function () { delete anahtarlar[ad]; });
    return soz;
  }

  /* ------------------------------------------------------------------ durum (bu cihazda) ------------------------------------------------------------------ */
  var dbler = {};
  function dbAd(r) { return 'kahyon-cm-esitle-rol-' + r; }
  function dbAc(r) {
    if (dbler[r]) return dbler[r];
    dbler[r] = new Promise(function (coz, ret) {
      try {
        var i = g.indexedDB.open(dbAd(r), 1);
        i.onupgradeneeded = function () { if (!i.result.objectStoreNames.contains('e')) i.result.createObjectStore('e'); };
        i.onsuccess = function () { var d = i.result; d.onversionchange = function () { d.close(); delete dbler[r]; }; coz(d); };
        i.onerror = i.onblocked = function () { delete dbler[r]; ret(hata('depo')); };
      } catch (e) { delete dbler[r]; ret(hata('depo')); }
    });
    return dbler[r];
  }
  function idb(r, mod, fn) {
    return dbAc(r).then(function (d) {
      return new Promise(function (coz, ret) {
        var tx, s;
        try { tx = d.transaction('e', mod); s = fn(tx.objectStore('e')); } catch (e) { ret(hata('depo')); return; }
        tx.oncomplete = function () { coz(s && 'result' in s ? s.result : undefined); };
        tx.onerror = tx.onabort = function () { ret(hata('depo')); };
      });
    });
  }
  function oku(r, k) { return idb(r, 'readonly', function (o) { return o.get(k); }); }
  function guncelle(r, k, fn) { return idb(r, 'readwrite', function (o) { var q = o.get(k); q.onsuccess = function () { var y = fn(q.result); if (y !== undefined) o.put(y, k); }; return q; }); }
  function durumOku(r) { return oku(r, 'durum').then(function (d) { return duz(d) && /^[0-9a-f]{32}$/.test(String(d.sir)) ? d : null; }); }
  function temizle(r) { return idb(r, 'readwrite', function (o) { o.clear(); return null; }); }
  R.acikMi = function (r) { r = r || rol; return r && R.destek ? durumOku(r).then(function (d) { return !!d && !d.kopuk; }, function () { return false; }) : Promise.resolve(false); };

  /* ------------------------------------------------------------------ kayıtlar ------------------------------------------------------------------ */
  /* Depo açılamadıysa ya da başka sekmede boşaltıldıysa bellek boştur: boş bellek "hepsi silinmiş" sayılıp öbür cihazların kayıtlarını silmesin. */
  function okundu() { return V.kalici !== false && !V.bosaltildi && !CM.ornekKip; }
  function topla(r) {
    var s = {}, sb;
    V.adlar().forEach(function (k) { if (k.indexOf(ON[r]) === 0 && k !== SABLON) { var v = V.al(k, undefined); if (v && typeof v === 'object') s[k] = kopya(v); } });
    if (r === 'ogretmen') { sb = V.ic(SABLON_IC); if (Array.isArray(sb)) s[SABLON] = kopya(sb); }
    return s;
  }
  function suz(veri, r) { var s = {}; Object.keys(duz(veri) ? veri : {}).forEach(function (k) { if (k.indexOf(ON[r]) === 0 && /^[a-z_A-Z0-9]{1,40}$/.test(k) && veri[k] && typeof veri[k] === 'object') s[k] = veri[k]; }); return s; }

  /* KOLEKSİYON HİÇ KAYBOLMAZ, yalnız BOŞALIR. Kişi son kaydını silince liste [] olarak durur ve öbür cihaza da [] gider; adı pakette hiç yoksa bu "silindi" demek değildir.
     (Ek kayıtlar, yanlarındaki ana listenin depoda HİÇ olmamasını "hepsi silinmiş" diye okur: ortakrol.js temizle.)
     kayip: ortak hâlde dolu olup bu yanda adı bile bulunmayanlar; depo dışarıdan boşaltılmıştır. Silme sayılmaz, kayıtlar geri gelir. */
  function kayip(taban, yan) { return Object.keys(taban).filter(function (k) { return !bosMu(taban[k]) && yan[k] === undefined; }); }
  function kokAl(taban, r, yanlar) { var k = suz(taban, r); yanlar.forEach(function (y) { kayip(k, y).forEach(function (a) { delete k[a]; }); }); return k; }
  /* Üç yönlü birleşme. taban {} → iki yanın hepsi. once: çakışan tek değerde kimin yazdığı kalır (katılırken gelinen masa, sonra bu cihaz). */
  function birlestir(taban, yerel, uzak, uzakOnce) {
    var s = {}, ad = {};
    Object.keys(yerel).concat(Object.keys(uzak), Object.keys(taban)).forEach(function (k) { ad[k] = 1; });
    Object.keys(ad).forEach(function (k) {
      var b = kopya(taban[k]), l = kopya(uzakOnce ? uzak[k] : yerel[k]), r = kopya(uzakOnce ? yerel[k] : uzak[k]), v;
      if (l === undefined && r === undefined) return;
      v = V.ucYonlu(k === SABLON ? SABLON_IC : k, b, l, r);
      s[k] = !bosMu(v) ? kopya(v) : Array.isArray(l === undefined ? r : l) ? [] : {};
    });
    return s;
  }
  /* DENETİM: l yanının kayıtlarından m'de bulunmayan ve "ortak hâlden beri dokunulmamış, öbür yan silmiş" diye açıklanamayan kaç şey var? Birleştiren kuraldan bağımsız yazılmıştır. */
  function kimlik(x) { return duz(x) ? x.kimlik || x.id || x.hb || null : null; }
  function bul(L, x) {
    var k = kimlik(x), i;
    if (!Array.isArray(L)) return undefined;
    for (i = 0; i < L.length; i++) if (k ? kimlik(L[i]) === k || (Array.isArray(L[i].eski) && L[i].eski.indexOf(k) >= 0) : kanon(L[i]) === kanon(x)) return L[i];
    return undefined;
  }
  function eksik(l, b, m) {
    if (bosMu(l) || l === '' || kanon(l) === kanon(m)) return 0;
    if (b !== undefined && kanon(l) === kanon(b)) return 0;                       // bu yan dokunmadı: öbür yanın düzeltmesi ya da silmesi geçerli
    if (bosMu(m) || m === '') return 1;
    if (Array.isArray(l)) {
      if (!Array.isArray(m)) return 1;
      if (!l.some(duz)) return 0;                                                 // gün sayıları, yazı listeleri: bütün olarak biri kalır
      return l.reduce(function (n, x) { if (!duz(x)) return n; var y = bul(m, x), t = bul(b, x); return n + (y === undefined ? (t !== undefined && kanon(t) === kanon(x) ? 0 : 1) : eksik(x, t, y)); }, 0);
    }
    if (duz(l)) {
      if (!duz(m)) return 1;
      if (l.hb && m.hb) return 0;                                                 // haftanın özeti bölünmez: yenisi kalır
      return Object.keys(l).reduce(function (n, k) { return n + eksik(l[k], duz(b) ? b[k] : undefined, m[k]); }, 0);
    }
    return 0;                                                                     // tek değer: ikisinden biri kalır
  }
  function eksikSay(yan, taban, son) { return Object.keys(yan).reduce(function (n, k) { return n + eksik(yan[k], taban[k], son[k]); }, 0); }
  R._saf = { birlestir: birlestir, kokAl: kokAl, eksikSay: eksikSay, iz: iz, turet: turet, topla: topla };

  /* ------------------------------------------------------------------ cihaz listesi: kasanın içinde, kilitli ------------------------------------------------------------------ */
  function turu() {
    var o = CM.ortam ? CM.ortam() : null, w = 0;
    if (o && o.cihaz === 'pc') return 'bilgisayar';
    try { w = Math.min(g.screen.width || 0, g.screen.height || 0); } catch (e) { w = 0; }
    return w >= 600 ? 'tablet' : 'telefon';
  }
  function cihazlar(uzak, d) {
    var o = {}, simdi = Date.now();
    [duz(d.cihazlar) ? d.cihazlar : {}, duz(uzak) ? uzak : {}].forEach(function (L) {
      Object.keys(L).forEach(function (k) { var c = L[k]; if (/^[0-9a-f]{12}$/.test(k) && duz(c) && typeof c.son === 'number' && c.son <= simdi + 86400000 && (!o[k] || o[k].son < c.son)) o[k] = { tur: String(c.tur || '').slice(0, 12), son: c.son }; });
    });
    if (!o[d.cid] || simdi - o[d.cid].son > 20 * 3600000) o[d.cid] = { tur: turu(), son: simdi };      // günde bir: her dakika yeni sürüm doğmasın
    Object.keys(o).sort(function (a, b) { return o[b].son - o[a].son; }).slice(20).forEach(function (k) { delete o[k]; });
    return o;
  }
  function acikCihaz(L) { var s = Date.now() - GUN30; return Object.keys(duz(L) ? L : {}).filter(function (k) { return L[k].son > s; }).length; }

  /* ------------------------------------------------------------------ motor ------------------------------------------------------------------ */
  var hal = { kod: 'kapali', son: 0 }, calisiyor = false, bekle = 0, hataSay = 0, zaman = null, basladi = false, sonSoru = 0, sonDokunus = Date.now();
  function yay(kod) { hal.kod = kod; try { CM.olay.yay('esitle-rol', { kod: kod, son: hal.son }); } catch (e) { /* yok say */ } }
  R.durum = function () { return { kod: hal.kod, son: hal.son }; };
  R.mesgul = function () { return calisiyor; };
  function bayrak(r, a) { try { var k = 'cm2_esitle_acik_' + dbAd(r); if (a) g.localStorage.setItem(k, '1'); else g.localStorage.removeItem(k); } catch (e) { /* yok say */ } }
  function bagDuruyor(r) { try { return g.localStorage.getItem('cm2_esitle_acik_' + dbAd(r)) === '1'; } catch (e) { return true; } }
  function cag(j) { return j && typeof j.c === 'string' && j.c ? j.c : null; }
  /* Sunucu yanıtı: 403 kasa kapatılmış ya da anahtar değişmiş; öbürleri sonra yeniden denenir. */
  function denetle(r) { if (r.d === 403) return 'kopuk'; if (r.d === 413) return 'buyuk'; if (r.d === 429) throw hata('hiz', r.b); if (r.d !== 200 || !r.j) throw hata('sunucu', r.b); return null; }
  function kopar(r) { return guncelle(r, 'durum', function (x) { return x ? Object.assign({}, x, { kopuk: true }) : undefined; }).then(function () { bayrak(r, false); return { durum: 'kopuk' }; }); }

  async function tur(r, sec) {
    sec = sec || {};
    var d = await durumOku(r);
    if (!d) return { durum: 'kapali' };
    if (d.kopuk) return { durum: 'kopuk' };
    if (!okundu()) return { durum: 'okunmadi' };
    if (V.yazilamadi) return { durum: 'yer' };                                    // cihaza yazılamayan kayıt varken ortak hâl ilerletilmez
    var K = await turet(d.sir, r), y = await C.istek('/v1/kasa/surum', { k: K.k, t: K.t }), s = denetle(y);
    if (s) return s === 'kopuk' ? kopar(r) : { durum: s };
    var yok = !!y.j.yok, uV = yok ? 0 : +y.j.v || 0, uC = cag(y.j), zorla = !!sec.zorla, degisti = false, i;
    for (i = 0; i < 4; i++) {
      var taban = d.v ? await oku(r, 'taban') : null, yerel = topla(r), uzak = null, geri, kok, son, cz;
      if (!duz(taban)) taban = null;
      if (!ayni(yerel, taban || {})) { if (V.tazele) await V.tazele().catch(function () { throw hata('depo'); }); yerel = topla(r); }      // öbür sekmenin yazdığı "silinmiş" sayılmasın
      if (!okundu()) return { durum: 'okunmadi' };
      geri = !!(taban && !d.katil && (yok || uV < d.v || (uC && d.cag && uC !== d.cag)));                                                   // kasa geriye gitmiş: hiçbir şey silinmeden birleşir
      var bosaldi = !!(taban && kayip(suz(taban, r), yerel).length);              // depo dışarıdan boşaltılmış (kişinin "hepsini sil"i önce bağı keser): kasa okunur, kayıp olan geri gelir
      cz = cihazlar(null, d);
      if (!yok && !geri && !zorla && taban && uV === d.v && !d.giden && ayni(yerel, taban) && kanon(cz) === kanon(d.cihazlar)) { await guncelle(r, 'durum', function (x) { return x && x.sir === d.sir ? Object.assign({}, x, { son: Date.now() }) : undefined; }); hal.son = Date.now(); return { durum: 'tamam', degisti: degisti }; }
      if (!yok && (zorla || geri || bosaldi || d.giden || !taban || uV !== d.v)) {
        y = await C.istek('/v1/kasa/oku', { k: K.k, t: K.t }); s = denetle(y); if (s) return s === 'kopuk' ? kopar(r) : { durum: s };
        if (y.j.yok) { yok = true; uV = 0; }
        else {
          uV = +y.j.v || 0; uC = cag(y.j) || uC;
          try { uzak = await C.coz(String(y.j.veri || ''), K.anahtar); } catch (e) { return { durum: e && e.kod === 'surum' ? 'yeni-surum' : 'okunamadi' }; }      // hiçbir şey yazılmaz
          if (uzak.iptal === true) return kopar(r);
          if (uzak.rol !== r || uzak.tur !== 'rol') return { durum: 'okunamadi' };
          geri = !!(taban && !d.katil && (uV < d.v || (uC && d.cag && uC !== d.cag)));
          /* Son gönderimin yanıtı gelmemişti ve kasadaki paket odur: ortak hâl, o gün gönderilen hâldir (aradaki silme geri gelmesin). */
          if (d.giden && uzak.gid === d.giden) { var gv = await oku(r, 'giden'); if (duz(gv)) { taban = gv; geri = false; } }
        }
      }
      if (uzak) {
        var uv = suz(uzak.veri, r); cz = cihazlar(uzak.cihazlar, d);
        kok = taban && !geri && !d.katil ? kokAl(taban, r, [yerel, uv]) : {};
        son = birlestir(kok, yerel, uv, !!d.katil);
        if (eksikSay(yerel, kok, son) || eksikSay(uv, kok, son)) { son = birlestir({}, yerel, uv, !!d.katil); if (eksikSay(yerel, {}, son) || eksikSay(uv, {}, son)) return { durum: 'guvenlik' }; }
      } else son = bosaldi ? birlestir({}, yerel, suz(taban, r)) : yerel;
      if (!ayni(son, yerel)) {
        await guncelle(r, 'yedekler', function (L) { var a = Array.isArray(L) ? L.slice() : []; a.push({ z: Date.now(), veri: yerel }); while (a.length > YEDEK_EN) a.shift(); return a; });
        if (!ayni(topla(r), yerel)) continue;                                     // birleştirirken kişi bir şey yazdı: yeni hâlle baştan
        var w = await yaz(r, son, yerel);
        if (w === 'yaris') continue;
        if (w !== true) throw hata('depo');
        degisti = true;
      }
      if (V.yazildiMi && !(await V.yazildiMi())) throw hata('depo');
      if (!uzak || geri || !ayni(son, suz(uzak.veri, r)) || kanon(cz) !== kanon(uzak.cihazlar || {})) {
        var gid = C.hexYaz(g.crypto.getRandomValues(new Uint8Array(8)));
        var b64 = await C.sifrele({ surum: PAKET, tur: 'rol', rol: r, gid: gid, zaman: new Date().toISOString(), veri: son, cihazlar: cz }, K.anahtar);
        if (b64.length > MAX_B64) return { durum: 'buyuk' };
        if (!(await halaBagli(r, d.sir))) return { durum: 'kapali' };
        /* Gönderimden ÖNCE: okunan ve bu cihaza işlenen kasa içeriği ortak hâl olur (esitle.js ortakHal ile aynı kural). Yoksa gönderim yarıda kalınca buraya yalnızca GELMİŞ bir değer
           "bu cihaz değiştirdi" sayılır ve öbür cihazın sonradan yazdığı yeni değeri ezer. Birleşik hâl o an diske inmiştir (yazildiMi); bu cihazın kendi değişikliği yine fark olarak kalır. */
        await idb(r, 'readwrite', function (o) {
          var q = o.get('durum');
          q.onsuccess = function () {
            if (!q.result || q.result.sir !== d.sir) return;
            var x = Object.assign({}, q.result, { giden: gid });
            if (uzak) { x.v = uV; x.cag = uC || x.cag || null; x.katil = false; o.put(suz(uzak.veri, r), 'taban'); }
            o.put(son, 'giden'); o.put(x, 'durum');
          };
          return null;
        });
        y = await C.istek('/v1/kasa/yaz', { k: K.k, t: K.t, v: uV, veri: b64, c: uC && !yok ? uC : undefined });
        if (y.d === 409 && y.j) { uV = +y.j.v || 0; uC = cag(y.j) || uC; yok = false; zorla = true; d = (await durumOku(r)) || d; continue; }
        s = denetle(y); if (s) return s === 'kopuk' ? kopar(r) : { durum: s };
        uV = +y.j.v || 0; uC = cag(y.j) || uC;
      }
      hal.son = Date.now();
      await idb(r, 'readwrite', function (o) {
        var q = o.get('durum');
        q.onsuccess = function () {
          var x = q.result; if (!x || x.sir !== d.sir) return;                     // bu arada bağ kaldırıldı
          x = Object.assign({}, x, { v: uV, cag: uC || x.cag || null, son: hal.son, katil: false, cihazlar: cz }); delete x.giden;
          o.put(son, 'taban'); o.delete('giden'); o.put(x, 'durum');
        };
        return null;
      });
      return { durum: 'tamam', degisti: degisti };
    }
    return { durum: 'cakisma' };
  }
  function halaBagli(r, sir) { return durumOku(r).then(function (x) { return !!x && x.sir === sir && !x.kopuk; }); }
  /* Birleşik hâl cihaza: koleksiyonlar tek işlemde, yalnız hâlâ birleştirmeye giren hâldeyse. → true | 'yaris' | false */
  async function yaz(r, son, yerel) {
    var p = {}, t = true;
    Object.keys(Object.assign({}, yerel, son)).forEach(function (k) { if (k !== SABLON && kanon(son[k]) !== kanon(yerel[k])) p[k] = son[k]; });
    if (Object.keys(p).length) t = await V.esitleUygula(p, function (ad, v) { return kanon(bosMu(v) ? undefined : kopya(v)) === kanon(bosMu(yerel[ad]) ? undefined : yerel[ad]); }, ON[r]);
    if (t === true && r === 'ogretmen' && kanon(son[SABLON]) !== kanon(yerel[SABLON])) V.ic(SABLON_IC, kopya(son[SABLON]) || []);
    return t;
  }

  function kilitli(r, fn, sec) {
    if (calisiyor && !(sec && sec.elle)) return Promise.resolve({ durum: 'mesgul' });
    var bas = Date.now();
    return (async function () {
      while (calisiyor) { if (Date.now() - bas > 30000) return { durum: 'mesgul' }; await uyu(80); }
      calisiyor = true;
      try {
        if (g.navigator && g.navigator.locks && g.navigator.locks.request) return await g.navigator.locks.request('kahyon-esitle-rol-' + r, { ifAvailable: !(sec && sec.elle) }, function (k) { return k ? fn() : { durum: 'mesgul' }; });
        return await fn();
      } finally { calisiyor = false; }
    })();
  }
  function esitle(r, sec) {
    sec = sec || {};
    if (!r || !R.destek) return Promise.resolve({ durum: 'destek' });
    if (!sec.elle && (Date.now() < bekle || CM.bakimda)) return Promise.resolve({ durum: 'bekle' });
    if (!sec.elle && g.navigator && g.navigator.onLine === false) { yay('cevrimdisi'); return Promise.resolve({ durum: 'cevrimdisi' }); }
    return kilitli(r, function () { return tur(r, sec); }, sec).then(function (s) {
      hataSay = 0; bekle = s.durum === 'buyuk' ? Date.now() + 600000 : 0;      // sığmayan kayıt 5 saniyede bir yeniden kilitlenmez; kişi bir şey değiştirince hemen denenir
      if (s.durum !== 'mesgul') yay(s.durum);
      return s;
    }, function (e) {
      hataSay++;
      var ust = Math.min(3600, 15 * Math.pow(2, hataSay)), kod = e && e.kod ? (e.kod === 'depo' ? 'yer' : 'bekliyor') : 'cevrimdisi';
      bekle = Date.now() + Math.max(ust, (e && e.bekle) || 0) * 1000;
      yay(kod); return { durum: kod, ag: kod !== 'yer' };
    });
  }
  R.esitle = function () { return esitle(rol, { elle: true }); };
  function planla(ms) { clearTimeout(zaman); zaman = setTimeout(function () { R.acikMi().then(function (a) { if (a) esitle(rol, {}); }); }, ms); }

  /* Yalnız veli ve öğretmen sayfasında çalışır: açılışta, değişiklikten 1,5 sn sonra, sayfa açık ve etkinken 5 sn'de bir (boşta 30 sn), sayfaya dönünce. */
  function baslat() {
    if (basladi || !rol || !R.destek) return; basladi = true;
    V.dinle(function (ad, b) { if (b && (b.dis || b.esitle)) return; if (ad === '*' || String(ad).indexOf(ON[rol]) === 0) { bekle = Math.min(bekle, Date.now() + 1500); planla(1500); } });
    g.document.addEventListener('visibilitychange', function () { if (g.document.hidden) { if (bagDuruyor(rol)) esitle(rol, {}); } else planla(600); });
    g.addEventListener('online', function () { bekle = 0; planla(1000); });
    ['pointerdown', 'keydown'].forEach(function (o) { g.addEventListener(o, function () { sonDokunus = Date.now(); }, { passive: true }); });
    setInterval(function () {
      if (g.document.hidden || calisiyor || !bagDuruyor(rol)) return;
      var s = Date.now(); if (s - sonSoru < (s - sonDokunus < 600000 ? 5000 : 30000)) return;
      sonSoru = s; esitle(rol, {});
    }, 1000);
    durumOku(rol).then(function (d) { if (d && !d.kopuk) { bayrak(rol, true); hal.son = d.son || 0; if (d.kilit) kilitKoy(rol); esitle(rol, {}); } else if (d) yay('kopuk'); else setTimeout(function () { durumOku(rol).then(function (x) { if (!x) bayrak(rol, false); }, function () { /* yok say */ }); }, 1500); }, function () { /* depo açılamadı */ });      // bir kez daha okunur: öbür sekme tam o an bağ kuruyor olabilir
  }
  R.baslat = baslat;

  /* ------------------------------------------------------------------ bağ ------------------------------------------------------------------ */
  function yeniDurum(hex, ek) { return Object.assign({ s: 1, sir: hex, v: 0, cid: C.hexYaz(g.crypto.getRandomValues(new Uint8Array(6))), son: 0, kopuk: false, gun: new Date().toISOString().slice(0, 10) }, ek || {}); }
  function kaydet(r, d) { return idb(r, 'readwrite', function (o) { o.clear(); o.put(d, 'durum'); return null; }); }
  /* Yeni bağ. Bayrak ÖNCE konur: sayfa tam bu sırada kapanırsa cihaz arkada bağlı, ekranda "yalnız bu cihaz" kalmasın; sonraki açılış işi tamamlar. */
  function bagKur(r, d) { bayrak(r, true); return kaydet(r, d).then(null, function (e) { bayrak(r, false); throw e; }); }
  /* Bu cihazdaki kayıtlarla yeni kasa açar. → {durum: 'tamam' | …} */
  R.ac = async function () {
    var r = rol, d = await durumOku(r);
    if (d && !d.kopuk) { bayrak(r, true); return { durum: 'tamam' }; }
    if (!okundu()) return { durum: 'okunmadi' };
    await bagKur(r, yeniDurum(C.hexYaz(g.crypto.getRandomValues(new Uint8Array(16)))));
    var s = await esitle(r, { elle: true, zorla: true });
    if (s.durum !== 'tamam') { bayrak(r, false); await temizle(r); yay('kapali'); return s; }
    bayrak(r, true); return s;
  };
  /* Kasa var mı, bu sürümle okunuyor mu? Hiçbir şey yazılmaz. → {durum:'tamam', cihazlar} | {durum} */
  async function bak(r, hex) {
    var K = await turet(hex, r), y, p;
    try { y = await C.istek('/v1/kasa/oku', { k: K.k, t: K.t }); } catch (e) { return { durum: 'ag' }; }
    if (y.d === 403) return { durum: 'yok' };
    if (y.d !== 200 || !y.j) return { durum: y.d === 429 ? 'yogun' : 'sunucu' };
    if (y.j.yok) return { durum: 'yok' };
    try { p = await C.coz(String(y.j.veri || ''), K.anahtar); } catch (e) { return { durum: e && e.kod === 'surum' ? 'yeni-surum' : 'okunamadi' }; }
    if (p.iptal === true || p.tur !== 'rol' || p.rol !== r) return { durum: 'yok' };
    return acikCihaz(p.cihazlar) >= CIHAZ_EN ? { durum: 'dolu' } : { durum: 'tamam' };
  }
  /* Var olan kasaya bağlanır. r verilmişse o rolün kayıtları gelir (ilk ekrandan gelirken sayfa henüz rolün sayfası değildir). Bu cihazdaki kayıtlar silinmez, birleşir. */
  R.katil = async function (r, hex, kilit) {
    if (!ON[r]) return { durum: 'yok' };
    var d = await durumOku(r), b, s;
    if (d && !d.kopuk) {
      bayrak(r, true); if (d.sir !== hex) return { durum: 'zaten' };
      s = await esitle(r, { elle: true, zorla: true });                            // aynı kasa: yarıda kalan bağlanma ilk ekrandan yeniden denendi; tamamlanır, bağ ve kayıtlar durur
      return s.durum === 'kopuk' ? { durum: 'yok' } : s;
    }
    if (!okundu()) return { durum: 'okunmadi' };
    b = await bak(r, hex); if (b.durum !== 'tamam') return b;
    await bagKur(r, yeniDurum(hex, duz(kilit) ? { katil: true, kilit: kilit } : { katil: true }));
    s = await esitle(r, { elle: true, zorla: true });
    if (s.durum !== 'tamam') { bayrak(r, false); await temizle(r); yay('kapali'); return s.durum === 'kopuk' ? { durum: 'yok' } : s; }
    bayrak(r, true); return { durum: 'tamam' };
  };
  /* Kurtarma koduyla: kod hangi rolünse o bulunur (ilk ekranda rol bilinmez). → {durum, rol} */
  R.kodlaKatil = async function (metin, r) {
    var c = C.kodCoz(metin), L = r ? [r] : ['veli', 'ogretmen'], i, s = { durum: 'yok' };
    if (c.hata) return { durum: 'kod' };
    for (i = 0; i < L.length; i++) { s = await R.katil(L[i], C.hexYaz(c.sir)); if (s.durum !== 'yok') return Object.assign({ rol: L[i] }, s); }
    return s;
  };
  /* Kart için: bağ, cihazlar (bu cihaz başta), son güncelleme. → null | {kopuk, son, cihazlar: [{id, tur, son, bu}]} */
  R.bilgi = function () {
    return durumOku(rol).then(function (d) {
      if (!d) return null;
      var L = duz(d.cihazlar) ? d.cihazlar : {}, c = Object.keys(L).map(function (k) { return { id: k, tur: L[k].tur, son: L[k].son, bu: k === d.cid }; });
      if (!c.some(function (x) { return x.bu; })) c.push({ id: d.cid, tur: turu(), son: Date.now(), bu: true });
      c.sort(function (a, b) { return a.bu ? -1 : b.bu ? 1 : b.son - a.son; });
      return { kopuk: !!d.kopuk, son: Math.max(d.son || 0, hal.son || 0), cihazlar: c };
    });
  };
  function ozetYaz(v) {
    function n(k) { return Array.isArray(v[k]) ? v[k].length : 0; }
    var ek = Object.keys(v).filter(function (k) { return !/ogrenciler$|siniflar$/.test(k) && !bosMu(v[k]); }).length;
    return rol === 'veli' ? n('veli_ogrenciler') + ' çocuk kartı' + (ek ? ' ve kendi kayıtlarınız' : '') : n('ogr_siniflar') + ' sınıf' + (ek ? ' ve kendi kayıtlarınız' : '');
  }
  R.yedekListe = function () { return oku(rol, 'yedekler').then(function (L) { return (Array.isArray(L) ? L : []).map(function (x, i) { return { i: i, z: x.z, ozet: ozetYaz(x.veri || {}) }; }); }, function () { return []; }); };
  /* Birleşmeden önceki bir hâle döner: şu anki hâl de yedeklenir. Dönüş yeni bir değişiklik gibi öbür cihazlara da gider. */
  R.geriDon = function (i) {
    return kilitli(rol, async function () {
      var L = await oku(rol, 'yedekler'), x = Array.isArray(L) ? L[i] : null, yerel = topla(rol), t;
      if (!x || !duz(x.veri) || !iz(x.veri)) return { durum: 'yapilamadi' };
      await guncelle(rol, 'yedekler', function (a) { a = Array.isArray(a) ? a.slice() : []; a.push({ z: Date.now(), veri: yerel }); while (a.length > YEDEK_EN) a.shift(); return a; });
      t = await yaz(rol, birlestir({}, x.veri, Object.keys(yerel).reduce(function (o, k) { if (x.veri[k] === undefined) o[k] = Array.isArray(yerel[k]) ? [] : {}; return o; }, {})), yerel);      // o günden sonra açılan liste de boş olarak durur
      return { durum: t === true ? 'tamam' : 'yapilamadi' };
    }, { elle: true }).then(function (s) { planla(300); return s; }, function () { return { durum: 'yer' }; });
  };
  R.kod = function () { return durumOku(rol).then(function (d) { return d && !d.kopuk ? C.kodYap(C.hexBayt(d.sir)) : null; }); };
  /* Bu cihazın bağını kaldırır: kayıtlar bu cihazda kalır, öbür cihazlar eşitlenmeye devam eder. */
  R.ayril = function (r) { r = r || rol; return kilitli(r, function () { bayrak(r, false); return temizle(r).then(function () { return { durum: 'tamam' }; }); }, { elle: true }).then(function (s) { yay('kapali'); return s; }); };
  /* Bütün cihazların bağını keser: kasanın içi boşaltılır, öbür cihazlar "bağ kaldırıldı" görür; herkesin kayıtları kendi cihazında kalır. */
  R.hepsiniKes = function () {
    return kilitli(rol, async function () {
      var d = await durumOku(rol); if (!d) return { durum: 'tamam' };
      var K = await turet(d.sir, rol), i, y, v = d.v || 0, c = d.cag || undefined, b64 = await C.sifrele({ surum: PAKET, tur: 'rol', rol: rol, iptal: true, zaman: new Date().toISOString(), veri: {} }, K.anahtar);
      for (i = 0; i < 4; i++) {
        y = await C.istek('/v1/kasa/yaz', { k: K.k, t: K.t, v: v, veri: b64, c: c });
        if (y.d === 409 && y.j) { v = +y.j.v || 0; c = cag(y.j) || undefined; continue; }
        if (y.d === 200 || y.d === 403) { bayrak(rol, false); await temizle(rol); return { durum: 'tamam' }; }
        return { durum: 'yapilamadi' };
      }
      return { durum: 'yapilamadi' };
    }, { elle: true }).then(function (s) { if (s.durum === 'tamam') yay('kapali'); return s; }, function () { return { durum: 'yapilamadi' }; });
  };

  /* ------------------------------------------------------------------ cihazdan cihaza: veren ------------------------------------------------------------------ */
  function kilitNesnesi(r) { return V.kisi && (r === 'veli' ? V.kisi.veliKilit : V.kisi.ozelKilit); }
  /* Öbür cihazdan gelen ekran kilidi: bu cihazda kilit yoksa aynı 4 haneli şifre konur. Bağlanma yarıda kalmışsa sonraki açılışta konur; konunca durumdan silinir. */
  function kilitKoy(r) {
    return durumOku(r).then(function (d) {
      var kn = kilitNesnesi(r); if (!d || !d.kilit) return null;
      if (kn && kn.al) kn.al(d.kilit);
      return guncelle(r, 'durum', function (x) { if (!x || x.sir !== d.sir) return undefined; x = Object.assign({}, x); delete x.kilit; return x; });
    }).catch(function () { return null; });
  }
  /* Öbür cihazın ekranındaki geçici kodu (karekod) okuttuktan sonra: gerçek sır, rol adı ve varsa ekran kilidinin özeti o kodla kilitlenip 5 dakikalık geçici kasaya konur. */
  R.ver = async function (metin) {
    var c = C.kodCoz(metin), d = await durumOku(rol), K, y, p, kn = kilitNesnesi(rol), b64;
    if (c.hata) return { durum: 'kod' };
    if (!d || d.kopuk) return { durum: 'kapali' };
    if (C.hexYaz(c.sir) === d.sir) return { durum: 'kullanilmis' };
    if (acikCihaz(d.cihazlar) >= CIHAZ_EN) return { durum: 'dolu' };
    K = await C.turetGecici(c.sir);
    p = { surum: 1, tur: 'esles', rol: rol, sir: d.sir, z: Date.now(), veri: {} };
    if (kn && kn.ver && kn.ver()) p.kilit = kn.ver();
    b64 = await C.sifrele(p, K.anahtar);
    try {
      y = await C.istek('/v1/kasa/surum', { k: K.k, t: K.t });
      if (y.d === 403 || (y.d === 200 && y.j && !y.j.yok)) return { durum: 'kullanilmis' };
      if (y.d !== 200 || !y.j) return { durum: y.d === 429 ? 'yogun' : 'sunucu' };
      y = await C.istek('/v1/kasa/yaz', { k: K.k, t: K.t, v: 0, veri: b64 });
    } catch (e) { return { durum: 'ag' }; }
    if (y.d === 409 || y.d === 403) return { durum: 'kullanilmis' };
    if (y.d !== 200) return { durum: y.d === 429 ? 'yogun' : 'sunucu' };
    setTimeout(function () { C.istek('/v1/kasa/sil', { k: K.k, t: K.t }).catch(function () { /* yok say */ }); }, GECICI_SURE);
    planla(3000);
    return { durum: 'tamam' };
  };
  /* ALAN: geçici kasadan bir veli ya da öğretmen paketi çıktı (esitle.js · eslesBekle). → {durum, rol} */
  R.gelen = async function (p) {
    if (!ON[p.rol]) return { durum: 'yok' };
    if (rol && rol !== p.rol) return { durum: 'baska-rol', rol: p.rol };
    var s = await R.katil(p.rol, p.sir, p.kilit);
    if (s.durum === 'ag') { await uyu(1500); s = await R.katil(p.rol, p.sir, p.kilit); }
    if (s.durum === 'tamam') await kilitKoy(p.rol);
    if (s.durum === 'zaten' && !rol) s = { durum: 'rol-bagli' };                  // ilk ekran: bu cihazda o rolün başka bir kasası bağlı
    return Object.assign({ rol: p.rol }, s);
  };
})();
