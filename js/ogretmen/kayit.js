/* Masadayım · öğretmen masası · kayıt kuralları (24.12). Ekrana bir şey çizmez, depoya kendisi yazmaz; yalnız saf işlevler.
   Yeni alanlar öğretmenin ek kaydındadır: ogr_ek['.ayar'] (js/ogretmen/ogretmen.js). Var olan sınıf kayıtlarının (`ogr_siniflar`) biçimi DEĞİŞMEZ.
     tur      'sinif' | 'ozel'                                   yalnız görünümü değiştirir
     program  [{id, gun: 1..7 (Pazartesi 1), bas: 'SS:DD', bit: 'SS:DD', etiket (≤40), ders (≤30), sinif: <sınıf id> | null, ogr?: <öğrenci kimliği>}]      en çok 60
     defter   [{id, g: 'YYYY-AA-GG', etiket, ders, sinif | null, ogr?, pid?: <program id>, ne (≤400), sonra (≤300), hazirla (≤200), bitti: 0 | 1}]           en çok 1500
     yarin    [{id, g (yazıldığı gün), metin (≤200), bitti?: 1}]    en çok 400
     tatil    [{id, g, ad? (≤40)}]                                  id = gün; aynı gün iki kez girmez · en çok 400
     sayim    [{id, g, soru, bekleme}]                              öğretmenin kendi elle sayımı · en çok 1000
     kart     {id, ad, ders}                                        js/ogretmen/kartim.js yazar; burada yalnız yedekle taşınır (kuralı: CM.tanisma.kartYaz)
   Sınır dolunca eski kayıt SİLİNMEZ; yeni yazma yapılmaz ve bu söylenir. Yedek `id` ile birleşir: iki yerde de olan kayıtta cihazdaki kalır.
   Bağlantıyla ya da yedekle gelen veri güvenilmezdir: tür, uzunluk ve adet denetlenir; ekrana yalnız metin olarak yazılır. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {}, T = CM.ui && CM.ui.tarih;
  if (!T || CM.ogrKayit) return;
  var D_KIMLIK = /^[A-Za-z0-9_-]{1,40}$/, D_SAAT = /^([01]\d|2[0-3]):[0-5]\d$/;
  var EN = { program: 60, defter: 1500, yarin: 400, tatil: 400, sayim: 1000 }, ALANLAR = ['program', 'defter', 'yarin', 'tatil', 'sayim'];
  var BOY = { etiket: 40, ders: 30, ne: 400, sonra: 300, hazirla: 200, yarin: 200, tatil: 40 };
  function kirp(x, n) { return (typeof x === 'string' || typeof x === 'number' ? String(x) : '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
  function katla(x) { return String(x == null ? '' : x).toLocaleLowerCase('tr').replace(/[’'`]/g, '').replace(/\s+/g, ' ').trim(); }
  function nesne(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function sayi(x) { x = Math.round(+x); return isFinite(x) && x >= 0 && x <= 999 ? x : null; }

  /* ---------- temizlik ---------- */
  function kimlikMi(x) { return (typeof x === 'string' || typeof x === 'number') && D_KIMLIK.test(x); }      // null ve undefined "null" yazısına dönüşüp kimlik sayılmaz
  function ortak(x, y) {
    y.sinif = kimlikMi(x.sinif) ? String(x.sinif) : null;
    if (y.sinif && kimlikMi(x.ogr)) y.ogr = String(x.ogr);
    return y;
  }
  var TEMIZ = {
    program: function (x) {
      var gun = +x.gun, e = kirp(x.etiket, BOY.etiket);
      if (!(gun >= 1 && gun <= 7) || gun % 1 || !D_SAAT.test(x.bas) || !D_SAAT.test(x.bit) || x.bit <= x.bas || !e) return null;
      return ortak(x, { id: String(x.id), gun: gun, bas: x.bas, bit: x.bit, etiket: e, ders: kirp(x.ders, BOY.ders) });
    },
    defter: function (x) {
      var e = kirp(x.etiket, BOY.etiket), y;
      if (!T.gecerli(x.g) || !e) return null;
      y = { id: String(x.id), g: x.g, etiket: e, ders: kirp(x.ders, BOY.ders), ne: kirp(x.ne, BOY.ne), sonra: kirp(x.sonra, BOY.sonra), hazirla: kirp(x.hazirla, BOY.hazirla), bitti: x.bitti === 1 || x.bitti === true ? 1 : 0 };
      if (!y.ne && !y.sonra && !y.hazirla) return null;
      if (kimlikMi(x.pid)) y.pid = String(x.pid);
      return ortak(x, y);
    },
    yarin: function (x) { var m = kirp(x.metin, BOY.yarin), y; if (!T.gecerli(x.g) || !m) return null; y = { id: String(x.id), g: x.g, metin: m }; if (x.bitti === 1) y.bitti = 1; return y; },
    tatil: function (x) { var a = kirp(x.ad, BOY.tatil), y; if (!T.gecerli(x.g)) return null; y = { id: x.g, g: x.g }; if (a) y.ad = a; return y; },
    sayim: function (x) { var s = sayi(x.soru), b = sayi(x.bekleme); if (!T.gecerli(x.g) || s === null) return null; return { id: String(x.id), g: x.g, soru: s, bekleme: b === null ? 0 : Math.min(b, s) }; }
  };
  function temizListe(ad, L) {
    var gor = {};
    return (Array.isArray(L) ? L : []).map(function (x) { if (!nesne(x) || !(ad === 'tatil' || kimlikMi(x.id))) return null; return TEMIZ[ad](x); })
      .filter(function (y) { if (!y || gor['_' + y.id]) return false; gor['_' + y.id] = 1; return true; });
  }
  function kartTemiz(k) { var TN = CM.tanisma, y = nesne(k) && kimlikMi(k.id) ? { id: String(k.id), ad: kirp(k.ad, 40), ders: kirp(k.ders, 20) } : null; try { return y && TN && TN.kartYaz && TN.kartYaz(y) ? y : null; } catch (e) { return null; } }
  /* Kişi nesnesinden (cihazdaki ya da yedekteki) temiz kopya: {program, defter, yarin, tatil, sayim, tur, kart} */
  function temiz(a) {
    var y = {}; a = nesne(a) ? a : {};
    ALANLAR.forEach(function (k) { y[k] = temizListe(k, a[k]).slice(0, EN[k]); });
    y.tur = a.tur === 'sinif' || a.tur === 'ozel' ? a.tur : null;
    y.kart = kartTemiz(a.kart);
    return y;
  }
  function adet(t) { return ALANLAR.reduce(function (n, k) { return n + (t && Array.isArray(t[k]) ? t[k].length : 0); }, t && t.kart ? 1 : 0); }

  /* ---------- yedekle birleştirme ---------- */
  function icerik(k, x) { return k === 'program' ? [x.gun, x.bas, x.bit, katla(x.etiket), katla(x.ders)].join('|') : k === 'tatil' ? x.g : null; }
  /* a: kişi nesnesi (yerinde değişir) · G: temiz() çıktısı → {program, defter, yarin, tatil, sayim, tur, sigmayan}: eklenen sayıları.
     Aynı ders programda başka kimlikle duruyorsa ikinci kez eklenmez. */
  function birlestir(a, G) {
    var r = { tur: 0, sigmayan: 0 };
    ALANLAR.forEach(function (k) {
      r[k] = 0;
      if (!G[k] || !G[k].length) return;
      if (!Array.isArray(a[k])) a[k] = [];
      var L = a[k], id = {}, ic = {};
      L.forEach(function (x) { if (!nesne(x)) return; id['_' + (k === 'tatil' ? x.g : x.id)] = 1; var i = icerik(k, x); if (i) ic[i] = 1; });
      G[k].forEach(function (y) {
        var i = icerik(k, y);
        if (id['_' + y.id] || (i && ic[i])) return;
        if (L.length >= EN[k]) { r.sigmayan++; return; }
        L.push(JSON.parse(JSON.stringify(y))); id['_' + y.id] = 1; if (i) ic[i] = 1; r[k]++;
      });
    });
    if (G.tur && a.tur !== 'sinif' && a.tur !== 'ozel') { a.tur = G.tur; r.tur = 1; }
    r.kart = G.kart && !a.kart ? 1 : 0; if (r.kart) a.kart = { id: G.kart.id, ad: G.kart.ad, ders: G.kart.ders };
    return r;
  }
  /* Geri al: yedeğin getirdiği ve o günden beri değişmemiş satırlar çıkar; cihazda olan ve sonradan yazılan durur. once/sonra: kişi nesnesinin yüklemeden önceki ve sonraki hâli */
  function cikar(a, sonra, once, alanlar) {
    var J = JSON.stringify;
    alanlar.forEach(function (k) {
      if (!Array.isArray(a[k])) return;
      var O = {}, S = {};
      function kim(x) { return nesne(x) ? '_' + x.id : typeof x === 'string' ? '=' + x : null; }
      (Array.isArray(once[k]) ? once[k] : []).forEach(function (x) { var n = kim(x); if (n) O[n] = x; });
      (Array.isArray(sonra[k]) ? sonra[k] : []).forEach(function (x) { var n = kim(x); if (n) S[n] = J(x); });
      a[k] = a[k].map(function (x) { var n = kim(x); return !n || S[n] !== J(x) ? x : O[n] || null; }).filter(Boolean);      // yedeğin eklediği çıkar, doldurduğu eski hâline döner; sonradan değiştirdiğiniz durur
      if (!a[k].length && !Array.isArray(once[k])) delete a[k];
    });
  }
  function geriCikar(a, sonra, once) {
    var k, sk, ok, eskiYol;
    sonra = nesne(sonra) ? sonra : {}; once = nesne(once) ? once : {};
    cikar(a, sonra, once, ALANLAR.concat(['tarihler', 'hafta']));
    if (once.tur === undefined && sonra.tur !== undefined && a.tur === sonra.tur) delete a.tur;
    if (once.kart === undefined && sonra.kart !== undefined && JSON.stringify(a.kart) === JSON.stringify(sonra.kart)) delete a.kart;
    k = a.kendim; if (!nesne(k)) return;
    sk = nesne(sonra.kendim) ? sonra.kendim : {}; ok = nesne(once.kendim) ? once.kendim : {}; eskiYol = Array.isArray(k.yollar) ? k.yollar.slice() : [];
    cikar(k, sk, ok, ['kayit', 'satir', 'notlar', 'yildiz', 'yollar']);
    /* Sonradan bu yola kayıt yazdıysanız yol yerinde kalır. */
    eskiYol.forEach(function (y) { if (nesne(y) && !(k.yollar || []).some(function (z) { return z && z.id === y.id; }) && (k.kayit || []).some(function (r) { return r && r.yol === y.id; })) { k.yollar = k.yollar || []; k.yollar.push(y); } });
    ['gun', 'gunler'].forEach(function (d) { if (ok[d] === undefined && sk[d] !== undefined && JSON.stringify(k[d]) === JSON.stringify(sk[d])) delete k[d]; });
    if (!nesne(once.kendim) && !Object.keys(k).length) delete a.kendim;
  }

  /* ---------- ders grubu, gün, saat ---------- */
  /* Aynı dersin zinciri mi? (sınıf ya da öğrenci aynı ya da kısa adı aynı; ders adı ikisinde de yazılıysa o da aynı) */
  function ayniGrup(a, b) {
    var da = katla(a.ders), db = katla(b.ders);
    if (da && db && da !== db) return false;
    if (a.sinif && b.sinif) return a.sinif === b.sinif && (a.ogr || '') === (b.ogr || '');
    return katla(a.etiket) === katla(b.etiket);
  }
  function gunNo(iso) { return (T.cozumle(iso).getDay() + 6) % 7 + 1; }
  function dersSira(a, b) { return a.bas < b.bas ? -1 : a.bas > b.bas ? 1 : a.bit < b.bit ? -1 : a.bit > b.bit ? 1 : 0; }
  function gunDersleri(P, iso) { var n = gunNo(iso); return P.filter(function (x) { return x.gun === n; }).sort(dersSira); }
  function dk(s) { return +s.slice(0, 2) * 60 + +s.slice(3); }
  function saat(d) { d = Math.max(0, Math.min(1439, d)); return ('0' + Math.floor(d / 60)).slice(-2) + ':' + ('0' + d % 60).slice(-2); }
  /* Art arda gelen aynı ders (ikinci saat; arada en çok 30 dakika) tek satırda görünür: [{bas, bit, ders: ilk program satırı, L: [program satırları]}] */
  function blokla(L) {
    var B = [];
    L.forEach(function (x) {
      var s = B[B.length - 1];
      if (s && ayniGrup(s.ders, x) && dk(x.bas) - dk(s.bit) <= 30 && dk(x.bas) >= dk(s.bas)) { s.L.push(x); if (x.bit > s.bit) s.bit = x.bit; return; }
      B.push({ bas: x.bas, bit: x.bit, ders: x, L: [x] });
    });
    return B;
  }
  function tatilde(H, iso) { return H.filter(function (x) { return x.g === iso; })[0] || null; }
  /* Bir grubun defterdeki kayıtları, yeniden eskiye */
  function gruptan(D, p) { return D.map(function (x, i) { return { x: x, i: i }; }).filter(function (o) { return ayniGrup(o.x, p); }).sort(function (a, b) { return a.x.g < b.x.g ? 1 : a.x.g > b.x.g ? -1 : b.i - a.i; }).map(function (o) { return o.x; }); }
  function sirali(D) { return D.map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) { return a.x.g < b.x.g ? 1 : a.x.g > b.x.g ? -1 : b.i - a.i; }).map(function (o) { return o.x; }); }
  /* Son kayda göre sıradaki konu: {metin, yarim, kayit} | null */
  function siradaki(k) {
    if (!k) return null;
    var m = k.sonra || (k.bitti ? '' : k.ne);
    return m ? { metin: m, yarim: !k.bitti, kayit: k } : null;
  }
  /* Bu dersin defter satırı yazılmış mı? pid tutuyorsa o ders; pid yoksa (elle yazılmış) aynı gün aynı grup */
  function yazilan(D, blok, iso) {
    var id = {}; blok.L.forEach(function (x) { id[x.id] = 1; });
    var G = D.filter(function (x) { return x.g === iso; });
    return G.filter(function (x) { return x.pid && id[x.pid]; })[0] || G.filter(function (x) { return !x.pid && ayniGrup(x, blok.ders); })[0] || null;
  }
  /* (iso, saat) sonrasındaki ilk ders. p verilirse o grubun ilk dersi. Tatil günleri atlanır; en çok 60 gün aranır. {g, blok} | null */
  function sonrakiDers(P, H, iso, s, p) {
    var i, g, B, j;
    if (!P.length) return null;
    for (i = 0; i <= 60; i++) {
      g = T.ekle(iso, i); if (tatilde(H, g)) continue;
      B = blokla(gunDersleri(P, g));
      for (j = 0; j < B.length; j++) if ((i > 0 || B[j].bas > s) && (!p || ayniGrup(B[j].ders, p))) return { g: g, blok: B[j] };
    }
    return null;
  }
  /* Programdan ve defterden ayrı ders grupları (seçicide bir kez): [{etiket, ders, sinif, ogr}] */
  function gruplar(P, D) {
    var G = [];
    P.concat(sirali(D)).forEach(function (x) {
      var v = G.filter(function (g) { return ayniGrup(g, x); })[0];
      if (v) { if (!v.ders && x.ders) v.ders = x.ders; if (!v.sinif && x.sinif) { v.sinif = x.sinif; if (x.ogr) v.ogr = x.ogr; } return; }
      v = { etiket: x.etiket, ders: x.ders || '', sinif: x.sinif || null }; if (x.ogr) v.ogr = x.ogr; G.push(v);
    });
    return G;
  }
  /* "Yarın ilk işim": en son yazılan ve kapatılmamış satır, yazıldığı günün ertesinden başlayarak bir hafta en üstte durur */
  function ilkIs(L, bugun) {
    var S = L.filter(function (x) { return x.bitti !== 1 && x.g < bugun && T.gunFark(bugun, x.g) <= 7; }).sort(function (a, b) { return a.g < b.g ? 1 : a.g > b.g ? -1 : 0; });
    return S[0] || null;
  }

  CM.ogrKayit = { EN: EN, BOY: BOY, ALANLAR: ALANLAR, temiz: temiz, temizListe: temizListe, adet: adet, birlestir: birlestir, geriCikar: geriCikar, kirp: kirp, katla: katla,
    ayniGrup: ayniGrup, gunNo: gunNo, gunDersleri: gunDersleri, blokla: blokla, tatilde: tatilde, gruptan: gruptan, sirali: sirali, siradaki: siradaki, yazilan: yazilan,
    sonrakiDers: sonrakiDers, gruplar: gruplar, ilkIs: ilkIs, dk: dk, saat: saat, dersSira: dersSira };
})();
