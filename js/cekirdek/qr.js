/* Kahyon Çalışma Masası · CM.qr
   Karekod (QR) üretici: ISO/IEC 18004, bayt kipi (UTF-8), düzey L ve M,
   sürüm 1-40 otomatik seçim. Kitaplık yok; çıktı SVG metni ya da boolean matris.

   CM.qr.matris(metin, {duzey:'L'|'M'})            → boolean[][] | null
   CM.qr.svg(metin, {kenar:4, boyut:240, duzey})   → SVG metni   | null
   CM.qr.bilgi(metin, {duzey})                     → {surum, boyut, duzey, maske} | null
   Veri hiçbir sürüme sığmazsa null döner; çağıran "bağlantıyı kopyala"ya düşer. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};

  /* ---- Tablolar (ISO/IEC 18004 Tablo 9): blok başına hata düzeltme kod sözcüğü ve blok sayısı ---- */
  var EC_BLOK = {
    L: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28,
        28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26,
        26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28]
  };
  var BLOK_SAYI = {
    L: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8,
        8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16,
        17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49]
  };
  var DUZEY_BIT = { L: 1, M: 0 };   // biçim bilgisindeki iki bit (L=01, M=00)

  /* ---- Sürüm ölçüleri ---- */
  // İşlev desenleri dışında kalan modül sayısı (veri + hata düzeltme + artık bitler).
  function hamModul(s) {
    var n = (16 * s + 128) * s + 64;
    if (s >= 2) {
      var h = Math.floor(s / 7) + 2;
      n -= (25 * h - 10) * h - 55;
      if (s >= 7) n -= 36;
    }
    return n;
  }
  function toplamKod(s) { return hamModul(s) >>> 3; }
  function veriKod(s, d) { return toplamKod(s) - EC_BLOK[d][s - 1] * BLOK_SAYI[d][s - 1]; }
  // Bayt kipinde sığan en çok bayt (kip 4 bit + uzunluk 8/16 bit düşülür).
  function kapasite(s, d) { return Math.floor((veriKod(s, d) * 8 - 4 - (s < 10 ? 8 : 16)) / 8); }

  // Hizalama deseni merkez koordinatları (Ek E).
  function hizalama(s) {
    if (s === 1) return [];
    var adet = Math.floor(s / 7) + 2;
    var adim = s === 32 ? 26 : Math.ceil((s * 4 + 4) / (adet * 2 - 2)) * 2;
    var kon = [6];
    for (var p = s * 4 + 10; kon.length < adet; p -= adim) kon.splice(1, 0, p);
    return kon;
  }

  /* ---- GF(256), ilkel çokterimli 0x11D ---- */
  var US = new Uint8Array(512), LOG = new Uint8Array(256);
  (function () {
    var x = 1, i;
    for (i = 0; i < 255; i++) { US[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; }
    for (i = 255; i < 512; i++) US[i] = US[i - 255];
  })();
  function carp(a, b) { return a && b ? US[LOG[a] + LOG[b]] : 0; }

  // Üreteç çokterimlisi ∏(x − α^i), i = 0..n-1; baş katsayı (1) atılmış, yüksek dereceden düşüğe.
  var uretecBellek = {};
  function uretec(n) {
    if (uretecBellek[n]) return uretecBellek[n];
    var g = [1], i, j;
    for (i = 0; i < n; i++) {
      var y = new Array(g.length + 1);
      for (j = 0; j <= g.length; j++) y[j] = 0;
      for (j = 0; j < g.length; j++) { y[j] ^= g[j]; y[j + 1] ^= carp(g[j], US[i]); }
      g = y;
    }
    return (uretecBellek[n] = g.slice(1));
  }
  // veri(x)·x^n bölü üreteç: kalan = hata düzeltme kod sözcükleri.
  function rsKalan(veri, ur) {
    var n = ur.length, k = new Uint8Array(n), i, j;
    for (i = 0; i < veri.length; i++) {
      var f = veri[i] ^ k[0];
      for (j = 0; j < n - 1; j++) k[j] = k[j + 1];
      k[n - 1] = 0;
      if (f) for (j = 0; j < n; j++) k[j] ^= carp(ur[j], f);
    }
    return k;
  }

  /* ---- BCH: biçim (15,5) ve sürüm (18,6) bilgisi ---- */
  function bicimBit(duzey, maske) {
    var veri = (DUZEY_BIT[duzey] << 3) | maske, k = veri, i;
    for (i = 0; i < 10; i++) k = (k << 1) ^ ((k >>> 9) * 0x537);
    return ((veri << 10) | k) ^ 0x5412;
  }
  function surumBit(s) {
    var k = s, i;
    for (i = 0; i < 12; i++) k = (k << 1) ^ ((k >>> 11) * 0x1F25);
    return (s << 12) | k;
  }

  /* ---- Metin → bayt (UTF-8) ---- */
  function utf8(metin) {
    if (typeof TextEncoder === 'function') return new TextEncoder().encode(metin);
    var s = unescape(encodeURIComponent(metin)), b = new Uint8Array(s.length), i;
    for (i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }

  /* ---- Veri kod sözcükleri: kip + uzunluk + veri + sonlandırıcı + dolgu ---- */
  function veriKodlari(bayt, s, d) {
    var kap = veriKod(s, d), cikti = new Uint8Array(kap), konum = 0, i;
    function yaz(deger, uz) {
      for (var b = uz - 1; b >= 0; b--) {
        if ((deger >>> b) & 1) cikti[konum >>> 3] |= 0x80 >>> (konum & 7);
        konum++;
      }
    }
    yaz(4, 4);                              // kip göstergesi 0100 = bayt
    yaz(bayt.length, s < 10 ? 8 : 16);      // karakter sayısı
    for (i = 0; i < bayt.length; i++) yaz(bayt[i], 8);
    konum = Math.min(konum + 4, kap * 8);   // sonlandırıcı (en çok 4 sıfır)
    konum = (konum + 7) & ~7;               // bayt sınırına tamamla
    var dolgu = 0xEC;
    for (i = konum >>> 3; i < kap; i++) { cikti[i] = dolgu; dolgu ^= 0xEC ^ 0x11; }
    return cikti;
  }

  /* ---- Bloklara böl, hata düzeltme ekle, serpiştir ---- */
  function sonDizi(veri, s, d) {
    var bs = BLOK_SAYI[d][s - 1], ec = EC_BLOK[d][s - 1], top = toplamKod(s);
    var kisaSay = bs - top % bs;                 // kısa blok sayısı (önce gelir)
    var kisaUz = Math.floor(top / bs) - ec;      // kısa bloğun veri uzunluğu
    var ur = uretec(ec), bloklar = [], k = 0, i, b;
    for (b = 0; b < bs; b++) {
      var uz = kisaUz + (b < kisaSay ? 0 : 1);
      var vb = veri.subarray(k, k + uz);
      k += uz;
      bloklar.push({ v: vb, e: rsKalan(vb, ur) });
    }
    var son = new Uint8Array(top), n = 0;
    for (i = 0; i <= kisaUz; i++)
      for (b = 0; b < bs; b++) if (i < bloklar[b].v.length) son[n++] = bloklar[b].v[i];
    for (i = 0; i < ec; i++)
      for (b = 0; b < bs; b++) son[n++] = bloklar[b].e[i];
    return son;
  }

  /* ---- Matris: işlev desenleri ---- */
  function iskelet(s) {
    var n = s * 4 + 17, m = new Uint8Array(n * n), f = new Uint8Array(n * n);
    function koy(x, y, koyu) { m[y * n + x] = koyu ? 1 : 0; f[y * n + x] = 1; }
    var i, x, y, dx, dy;

    // Zamanlama desenleri (6. satır ve 6. sütun)
    for (i = 0; i < n; i++) { koy(6, i, i % 2 === 0); koy(i, 6, i % 2 === 0); }

    // Üç konum bulma deseni + ayırıcı (8×8 alan)
    function bulucu(mx, my) {
      for (dy = -4; dy <= 4; dy++) for (dx = -4; dx <= 4; dx++) {
        x = mx + dx; y = my + dy;
        if (x < 0 || y < 0 || x >= n || y >= n) continue;
        var uzak = Math.max(Math.abs(dx), Math.abs(dy));
        koy(x, y, uzak !== 2 && uzak !== 4);
      }
    }
    bulucu(3, 3); bulucu(n - 4, 3); bulucu(3, n - 4);

    // Hizalama desenleri (bulucularla çakışan üç köşe hariç)
    var kon = hizalama(s), son = kon.length - 1, a, b;
    for (a = 0; a <= son; a++) for (b = 0; b <= son; b++) {
      if ((a === 0 && b === 0) || (a === 0 && b === son) || (a === son && b === 0)) continue;
      for (dy = -2; dy <= 2; dy++) for (dx = -2; dx <= 2; dx++)
        koy(kon[a] + dx, kon[b] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }

    // Biçim bilgisi alanlarını ayır (değerler maske seçilince yazılır) + koyu modül
    bicimYaz(m, f, n, 0);
    // Sürüm bilgisi (sürüm 7 ve üstü): 6×3 iki kopya
    if (s >= 7) {
      var bit = surumBit(s);
      for (i = 0; i < 18; i++) {
        var koyu = (bit >>> i) & 1, p = n - 11 + i % 3, q = Math.floor(i / 3);
        koy(p, q, koyu); koy(q, p, koyu);
      }
    }
    return { n: n, m: m, f: f };
  }

  // 15 bitlik biçim bilgisini iki kopya olarak yazar (bit 0 = en düşük anlamlı).
  function bicimYaz(m, f, n, bit) {
    function koy(x, y, i) { m[y * n + x] = (bit >>> i) & 1; f[y * n + x] = 1; }
    var i;
    for (i = 0; i <= 5; i++) koy(8, i, i);
    koy(8, 7, 6); koy(8, 8, 7); koy(7, 8, 8);
    for (i = 9; i < 15; i++) koy(14 - i, 8, i);
    for (i = 0; i < 8; i++) koy(n - 1 - i, 8, i);
    for (i = 8; i < 15; i++) koy(8, n - 15 + i, i);
    m[(n - 8) * n + 8] = 1; f[(n - 8) * n + 8] = 1;   // her zaman koyu modül
  }

  // Kod sözcüklerini sağ alttan başlayıp ikili sütunlarda zikzak yerleştirir.
  function veriYerlestir(isk, dizi) {
    var n = isk.n, m = isk.m, f = isk.f, i = 0, top = dizi.length * 8;
    for (var sag = n - 1; sag >= 1; sag -= 2) {
      if (sag === 6) sag = 5;                      // zamanlama sütunu atlanır
      for (var dik = 0; dik < n; dik++) {
        for (var j = 0; j < 2; j++) {
          var x = sag - j, yukari = ((sag + 1) & 2) === 0;
          var y = yukari ? n - 1 - dik : dik;
          if (f[y * n + x]) continue;
          if (i < top) m[y * n + x] = (dizi[i >>> 3] >>> (7 - (i & 7))) & 1;
          i++;                                     // artık bitler 0 kalır
        }
      }
    }
  }

  var MASKE = [
    function (y, x) { return (y + x) % 2 === 0; },
    function (y, x) { return y % 2 === 0; },
    function (y, x) { return x % 3 === 0; },
    function (y, x) { return (y + x) % 3 === 0; },
    function (y, x) { return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0; },
    function (y, x) { return (y * x) % 2 + (y * x) % 3 === 0; },
    function (y, x) { return ((y * x) % 2 + (y * x) % 3) % 2 === 0; },
    function (y, x) { return ((y + x) % 2 + (y * x) % 3) % 2 === 0; }
  ];
  function maskele(isk, no) {
    var n = isk.n, kural = MASKE[no], cikti = new Uint8Array(isk.m), x, y;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++)
      if (!isk.f[y * n + x] && kural(y, x)) cikti[y * n + x] ^= 1;
    return cikti;
  }

  /* ---- Ceza puanı (ISO/IEC 18004 §7.8.3) ---- */
  function ceza(m, n) {
    var puan = 0, x, y, yon, i;
    // N1: aynı renkten 5+ ardışık modül · N3: 1:1:3:1:1 deseni + 4 açık modül
    for (yon = 0; yon < 2; yon++) {
      for (i = 0; i < n; i++) {
        var onceki = -1, kosu = 0, gecmis = 0;
        for (var j = 0; j < n; j++) {
          var v = yon ? m[j * n + i] : m[i * n + j];
          if (v === onceki) { kosu++; if (kosu === 5) puan += 3; else if (kosu > 5) puan++; }
          else { onceki = v; kosu = 1; }
          gecmis = ((gecmis << 1) | v) & 0x7FF;
          if (j >= 10 && (gecmis === 0x5D0 || gecmis === 0x05D)) puan += 40;
        }
      }
    }
    // N2: 2×2 aynı renk blok
    for (y = 0; y < n - 1; y++) for (x = 0; x < n - 1; x++) {
      var r = m[y * n + x];
      if (r === m[y * n + x + 1] && r === m[(y + 1) * n + x] && r === m[(y + 1) * n + x + 1]) puan += 3;
    }
    // N4: koyu oranının %50'den sapması (her %5 için 10)
    var koyu = 0, top = n * n;
    for (i = 0; i < top; i++) koyu += m[i];
    var k = Math.ceil(Math.abs(koyu * 20 - top * 10) / top) - 1;
    return puan + (k > 0 ? k * 10 : 0);
  }

  /* ---- Üretim ---- */
  function uret(metin, sec) {
    sec = sec || {};
    var d = sec.duzey === 'M' ? 'M' : 'L';
    metin = metin == null ? '' : String(metin);
    if (!metin) return null;
    var bayt = utf8(metin), s;
    for (s = 1; s <= 40; s++) if (kapasite(s, d) >= bayt.length) break;
    if (s > 40) return null;                       // hiçbir sürüme sığmıyor

    var isk = iskelet(s);
    veriYerlestir(isk, sonDizi(veriKodlari(bayt, s, d), s, d));

    var enIyi = null, enPuan = Infinity, enNo = -1, no;
    var zorla = typeof sec.maske === 'number' && sec.maske >= 0 && sec.maske <= 7 ? Math.floor(sec.maske) : -1;
    for (no = 0; no < 8; no++) {
      if (zorla >= 0 && no !== zorla) continue;    // (yalnız sınama için) maske zorlanabilir
      var aday = maskele(isk, no);
      bicimYaz(aday, isk.f, isk.n, bicimBit(d, no));
      var p = ceza(aday, isk.n);
      if (p < enPuan) { enPuan = p; enIyi = aday; enNo = no; }
    }
    return { surum: s, boyut: isk.n, duzey: d, maske: enNo, m: enIyi };
  }

  function matris(metin, sec) {
    var u = uret(metin, sec);
    if (!u) return null;
    var n = u.boyut, cikti = [], x, y;
    for (y = 0; y < n; y++) {
      var satir = new Array(n);
      for (x = 0; x < n; x++) satir[x] = u.m[y * n + x] === 1;
      cikti.push(satir);
    }
    return cikti;
  }

  function bilgi(metin, sec) {
    var u = uret(metin, sec);
    return u ? { surum: u.surum, boyut: u.boyut, duzey: u.duzey, maske: u.maske } : null;
  }

  function kacis(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // SVG metni: beyaz zemin + koyu modüller tek <path>. kenar = sessiz bölge (modül), boyut = piksel (isteğe bağlı).
  function svg(metin, sec) {
    sec = sec || {};
    var u = uret(metin, sec);
    if (!u) return null;
    var kenar = Number(sec.kenar);
    if (!isFinite(kenar) || kenar < 0) kenar = 4;
    kenar = Math.floor(kenar);
    var n = u.boyut, t = n + kenar * 2, yol = '', x, y;
    for (y = 0; y < n; y++) {
      for (x = 0; x < n; x++) {
        if (!u.m[y * n + x]) continue;
        var bas = x;
        while (x + 1 < n && u.m[y * n + x + 1]) x++;
        var uz = x - bas + 1;
        yol += 'M' + (bas + kenar) + ' ' + (y + kenar) + 'h' + uz + 'v1h-' + uz + 'z';
      }
    }
    var boyut = Number(sec.boyut), olcu = '';
    if (isFinite(boyut) && boyut > 0) olcu = ' width="' + boyut + '" height="' + boyut + '"';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + t + ' ' + t + '"' + olcu +
      ' shape-rendering="crispEdges" role="img" aria-label="' + kacis(sec.etiket || 'Karekod') + '">' +
      '<rect width="' + t + '" height="' + t + '" fill="#fff"/>' +
      '<path fill="#000" d="' + yol + '"/></svg>';
  }

  CM.qr = {
    svg: svg,
    matris: matris,
    bilgi: bilgi,
    // Sınama için iç yardımcılar (uygulama kodu kullanmaz)
    _ic: {
      hizalama: hizalama, toplamKod: toplamKod, veriKod: veriKod, kapasite: kapasite,
      bicimBit: bicimBit, surumBit: surumBit, EC_BLOK: EC_BLOK, BLOK_SAYI: BLOK_SAYI
    }
  };
})();
