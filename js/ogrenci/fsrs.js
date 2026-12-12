/* Kahyon Çalışma Masası · FSRS-5 (aralıklı tekrar zamanlayıcı) ve yanlış soruların "4 durak"ı.
   Saf hesap: CM.veri / ekran bilmez, yalnız sayı ve tarih döndürür (tekrar.js ve yanlis.js kullanır).
   Kart: {s: kalıcılık (gün), z: zorluk 1–10, n: tekrar sayısı, l: unutma sayısı, son: 'ISO'}.
   Parametreler FSRS-5'in yayımlanmış varsayılanlarıdır; öğrencinin kendi verisiyle ayarlanmaz (bu masada yapay zekâ ve sunucu yok).
   Kaynak: open-spaced-repetition/fsrs4anki (FSRS-5 formülleri). Hedef hatırlama oranı %90. */
(function (g) {
  'use strict';
  var CM = g.CM = g.CM || {};

  var W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  var DECAY = -0.5, FACTOR = Math.pow(0.9, 1 / DECAY) - 1;     // 19/81
  var HEDEF = 0.9, EN_COK_S = 36500;

  function sinirla(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function iki(n) { return ('0' + n).slice(-2); }
  function coz(iso) { var p = String(iso).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function isoYaz(d) { return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate()); }
  function ekle(iso, gun) { var d = coz(iso); d.setDate(d.getDate() + gun); return isoYaz(d); }
  function fark(a, b) { var x = coz(a), y = coz(b); return Math.round((Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) - Date.UTC(y.getFullYear(), y.getMonth(), y.getDate())) / 864e5); }

  /* t gün sonra hatırlama olasılığı */
  function hatirlama(t, s) { return Math.pow(1 + FACTOR * Math.max(0, t) / s, DECAY); }
  /* hedef hatırlama oranına karşılık gelen aralık (gün, ondalıklı) */
  function aralikHam(s, r) { return s / FACTOR * (Math.pow(r || HEDEF, 1 / DECAY) - 1); }
  function baslangicS(gr) { return Math.max(0.1, W[gr - 1]); }
  function baslangicZ(gr) { return W[4] - Math.exp(W[5] * (gr - 1)) + 1; }
  function zSinir(z) { return sinirla(z, 1, 10); }
  function sonrakiZ(z, gr) {
    var yeni = z + (-W[6] * (gr - 3)) * (10 - z) / 9;
    return zSinir(W[7] * baslangicZ(4) + (1 - W[7]) * yeni);
  }

  /* Yeni kart: ilk değerlendirme gr = 1 Unuttum · 2 Zor · 3 İyi · 4 Kolay */
  function baslat(gr, bugun) {
    return { s: Math.min(EN_COK_S, baslangicS(gr)), z: zSinir(baslangicZ(gr)), n: 1, l: gr === 1 ? 1 : 0, son: bugun };
  }
  /* Var olan kartın yeni değerlendirmesi → yeni kart (eskisini değiştirmez) */
  function gecerliKart(k) { return !!k && typeof k.s === 'number' && isFinite(k.s) && k.s > 0 && typeof k.z === 'number' && isFinite(k.z) && typeof k.son === 'string' && /^\d{4}-\d{2}-\d{2}/.test(k.son) && !isNaN(coz(k.son).getTime()); }
  function isle(k, gr, bugun) {
    if (!gecerliKart(k)) return baslat(gr, bugun);   // bozuk kart (yedek, elle düzenleme): baştan türet
    var t = Math.max(0, fark(bugun, k.son || bugun)), r = hatirlama(t, k.s), s;
    if (t < 1) {
      s = k.s * Math.exp(W[17] * (gr - 3 + W[18]));
      if (gr >= 3) s = Math.max(s, k.s);
    } else if (gr === 1) {
      s = Math.min(k.s, W[11] * Math.pow(k.z, -W[12]) * (Math.pow(k.s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]));
    } else {
      s = k.s * (1 + Math.exp(W[8]) * (11 - k.z) * Math.pow(k.s, -W[9]) * (Math.exp((1 - r) * W[10]) - 1) * (gr === 2 ? W[15] : 1) * (gr === 4 ? W[16] : 1));
    }
    return { s: sinirla(s, 0.01, EN_COK_S), z: sonrakiZ(k.z, gr), n: (k.n || 0) + 1, l: (k.l || 0) + (gr === 1 ? 1 : 0), son: bugun };
  }
  /* Kartın şimdiki önerilen aralığı: tam gün, en az 1 */
  function aralik(k) { return Math.max(1, Math.round(aralikHam(k.s))); }

  /* ════════ Konu tekrarı: konular[id] = {d, b, son, sonraki, f:{s,z,n,l}} ════════
     b (0–5) kalıcılığın basamağı: önerilen aralığın 3 / 7 / 14 / 30 / 60 gün eşiğini geçtiği sayı; 5 olunca konu pekişir. */
  var ESIK = [3, 7, 14, 30, 60], SON = ESIK.length;
  function basamakOf(gun) { var b = 0; ESIK.forEach(function (e) { if (gun >= e) b++; }); return b; }

  /* Sınava kalan güne göre aralık sınırı: aralık, kalan günün beşte birini geçmez; 14 günden az kala en çok 3 gün. */
  function sinirliGun(gun, kalan) {
    var tavan = null, son = false;
    if (typeof kalan === 'number' && isFinite(kalan) && kalan >= 0) {
      tavan = Math.max(1, Math.floor(kalan / 5));
      if (kalan < 14) { son = true; tavan = Math.min(tavan, 3); }
    }
    var x = tavan == null ? gun : Math.min(gun, tavan);
    return { gun: x, tavan: tavan, kisildi: x < gun, sonDonem: son };
  }

  /* Kayıtlı konudan kart çıkar (eski merdiven kaydında f yoktur: son aralık kalıcılık sayılır). */
  function konuKarti(k) {
    if (!k || !(+k.d > 0)) return null;
    if (k.f && typeof k.f.s === 'number' && k.f.s > 0) return { s: k.f.s, z: zSinir(+k.f.z || 5), n: k.f.n || 0, l: k.f.l || 0, son: k.son };
    var eski = [1, 3, 7, 14, 30], b = Math.max(0, Math.min(4, Math.round(+k.b) || 0));
    return { s: Math.max(1, eski[Math.max(0, b - 1)]), z: 5, n: b, l: 0, son: k.son };
  }

  g.CM.fsrs = {
    W: W, HEDEF: HEDEF, ESIK: ESIK, SON: SON,
    ekle: ekle, fark: fark, hatirlama: hatirlama, aralikHam: aralikHam, baslat: baslat, isle: isle, aralik: aralik,
    basamakOf: basamakOf, sinirliGun: sinirliGun, konuKarti: konuKarti,
    /* "Çalışıldı" işaretlenen yeni konu: kalıcılık 1 gün, ilk tekrar yarın */
    konuIlk: function () { return { s: 1, z: zSinir(baslangicZ(3)), n: 0, l: 0 }; }
  };

  /* ════════ Yanlış soru: "4 durak" ════════
     yanlis.durak = {i: 0..3 (şimdiki durak) | 4 (bitti), sonraki: 'ISO'|null, f: kart|null}
     0 Bugün: doğrusunu anla, nedenini yaz, kitabından benzer soru bul
     1 · 1 gün sonra · 2 · 1 hafta sonra · 3 · 1 ay sonra: öğrenci kendi sorusunu yeniden çözer, nasıl geçtiğini söyler.
     Durak tarihlerini FSRS ayarlar: önerilen aralık, durağın "olağan" aralığının yarısı ile iki katı arasında kalır. */
  var DURAK = [
    { ad: 'Bugün', uzun: 'Bugün: doğrusunu anla', gun: 0 },
    { ad: '1 gün', uzun: '1 gün sonra: yeniden çöz', gun: 1 },
    { ad: '1 hafta', uzun: '1 hafta sonra: yeniden çöz', gun: 7 },
    { ad: '1 ay', uzun: '1 ay sonra: son kontrol', gun: 30 }
  ];
  var OLAGAN = [0, 1, 6, 23];      // bir önceki duraktan sonra olağan aralık (gün): 0 → 1 → 7 → 30. günler

  /* Yeni yanlış kaydı: bugün durağı */
  function durakIlk(bugun) { return { i: 0, sonraki: bugun, f: null }; }
  /* Kayıttaki durak; eski kayıtta (durak alanı yok) yoksa 1. durak, bugün sırada */
  function durakAl(y, bugun) {
    if (y && y.durak && typeof y.durak.i === 'number') return y.durak;
    return { i: 1, sonraki: bugun, f: null, eski: true };
  }
  function araGun(gun, olagan) { return sinirla(gun, Math.max(1, Math.ceil(olagan / 2)), olagan * 2); }

  /* Durak sonucu. sonuc: 'oku' (0. durak tamam) | 1 Yine yanlış | 2 Zor çözdüm | 3 Çözdüm | 4 Kolay çözdüm | 'tahmin' (tahminle buldum)
     ayar = {tarih(bugun, gun) → ISO|null (dinlenme kayması ve sınav sınırı dahil)}
     → {i, sonraki, f, bitti, basaDon, ileri} */
  function durakIsle(d, sonuc, bugun, ayar) {
    var planla = ayar && ayar.tarih ? ayar.tarih : function (b, gun) { return ekle(b, gun); };
    var kart = gecerliKart(d.f) ? { s: d.f.s, z: d.f.z, n: d.f.n, l: d.f.l, son: d.f.son } : null;
    if (sonuc === 'oku') {
      var k0 = isle(kart, 1, bugun);                 // hata yapıldı: ilk görülme "Unuttum" sayılır
      return { i: 1, sonraki: planla(bugun, 1), f: k0, bitti: false, ileri: true };
    }
    if (sonuc === 'tahmin' || sonuc === 1) {
      var k1 = isle(kart, 1, bugun);
      return { i: 0, sonraki: bugun, f: k1, bitti: false, basaDon: true };
    }
    var k = isle(kart, sonuc, bugun);
    if (sonuc === 2) {                               // zor: aynı durakta kal, kısa aralıkla
      var gun = araGun(aralik(k), Math.max(2, OLAGAN[d.i] || 1));
      return { i: d.i, sonraki: planla(bugun, Math.min(gun, Math.max(1, Math.round((OLAGAN[d.i] || 2) / 2)))), f: k, bitti: false, ayni: true };
    }
    if (d.i >= 3) return { i: 4, sonraki: null, f: k, bitti: true };
    var yeni = d.i + 1;
    return { i: yeni, sonraki: planla(bugun, araGun(aralik(k), OLAGAN[yeni])), f: k, bitti: false, ileri: true };
  }

  /* Kayıtsız (yetim) fotoğraf süpürme kararı — saf işlev.
     girdi: {saglikli (ana veri tabanı gerçekten okundu), adlar (foto deposundaki kimlikler), kullanilan {kimlik:1}, korunan {kimlik:1}, yetim {kimlik:'ISO'} önceki işaretler, bugun 'ISO', gun (en az yetim kalma süresi, varsayılan 7)}
     → {sil:[kimlik], yetim:{kimlik:'ISO'}}. Veri tabanı sağlıksızsa hiçbir şey silinmez ve işaretler olduğu gibi kalır. */
  function fotoKarar(g) {
    var onceki = g.yetim || {}, yeni = {}, sil = [], gun = g.gun > 0 ? g.gun : 7;
    if (!g.saglikli) return { sil: [], yetim: onceki };
    (g.adlar || []).forEach(function (id) {
      if ((g.kullanilan || {})[id] || (g.korunan || {})[id]) return;
      var ilk = onceki[id] || g.bugun;
      yeni[id] = ilk;
      if (onceki[id] && fark(g.bugun, ilk) >= gun) sil.push(id);
    });
    return { sil: sil, yetim: yeni };
  }
  g.CM.fsrs.fotoKarar = fotoKarar;
  g.CM.fsrs.DURAK = DURAK;
  g.CM.fsrs.durakIlk = durakIlk;
  g.CM.fsrs.durakAl = durakAl;
  g.CM.fsrs.durakIsle = durakIsle;
})(typeof self !== 'undefined' ? self : this);
