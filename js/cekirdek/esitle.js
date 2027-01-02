/* Kahyon Çalışma Masası · CM.esitle — isteğe bağlı, UÇTAN UCA ŞİFRELİ cihazlar arası eşitleme (13.12).
   Sunucu (api.kahyonmasa.com.tr) yalnız şifreli bir blok ve yazma anahtarının özetini tutar; içeriği okuyamaz.
   BÖLÜMLER
   1) Kurtarma kodu  : 16 bayt sır → Base32 (karışan harf yok) + 2 karakter denetim toplamı; HKDF ile kasa kimliği (k), yazma anahtarı (t), AES-GCM-256 anahtarı.
   2) Paket          : JSON → (varsa) deflate-raw → AES-GCM (her yazımda yeni IV) → [biçim | IV | şifreli] → base64.
   3) Birleştirme    : SAF işlevler (ağsız, DOM'suz). ÜÇ YÖNLÜ: son eşitlenen hâl (taban) + yerel + uzak. Kayıt silinmez:
                       · dizi kayıtları id ile (id yoksa içerik özetiyle) birleşir; iki yan da aynı kaydı farklı değiştirdiyse önce alan alan birleştirilir,
                         olmazsa güncelleme zamanı alanı (guncel…) yeniyi, yoksa YEREL kalanı seçer ve öbür kopya ayrı id'li "çakışan kopya" olarak SAKLANIR;
                       · silme: taban'da olup bir yanda silinmiş ve öbür yanda değişmemiş kayıt silinir; öbür yanda değişmişse kayıt KALIR (düzenleme silmeyi yener);
                         mezar taşı (id → zaman, içerik özeti) tabanı olmayan cihazda dirilmeyi önler;
                       · nesne koleksiyonları anahtar anahtar birleşir; çakışmada koleksiyonun son değişiklik zamanı yeniyi seçer; gün kayıtlarında oturumlar birleşir;
                       · 'videoKonum' (video id → {sn, sure, z} ya da saniye) için yeni yazılan (z) kazanır; z yoksa ya da eşitse en büyük saniye.
                       GÜVENLİK KİLİDİ: birleşik sonuç yerelden (silme kuralları dışında) kayıt eksiltiyorsa hiçbir şey yazılmaz.
   4) Motor          : aç → /surum → gerekirse /oku → birleştir → yerelde uygula (öncesinde yedek, en çok 3) → /yaz (409 ise en çok 3 kez yeniden).
                       Çözülemeyen/bilinmeyen sürümlü uzak veri için hiçbir şey yazılmaz.
                       GERİ GİTMİŞ KASA (20.12): sunucu yedekten dönmüş ya da kasa yeniden kurulmuşsa (sürüm bildiğimizden küçük, kasa çağı 'c' değişmiş ya da paketteki
                       'cag' işareti yeni) "uzakta yok" silinmiş demek DEĞİLDİR: taban yalnız bu cihazda silinenleri bilmek için kullanılır, yerel kayıt düşmez.
   5) Arayüz         : Ayarlar kartı, kod/karekod pencereleri, #bagla=KOD akışı, "kaldığın yer" önerisi.
   6) Öbür cihazdan bağla: yeni cihaz GEÇİCİ bir kod + karekod (#ver=KOD) gösterir; bağlı cihaz gerçek sırrı geçici koddan türetilen anahtarla
                       şifreleyip geçici kasaya yazar; yeni cihaz okur, kasayı siler, gerçek sırla katılır.
                       Geçici sır yalnız bellekte durur, 5 dakika geçerlidir, bir kez kullanılır. Sunucu yine yalnız şifreli blok görür.
   KALICI KOD (22.12): kurtarma kodu artık hiçbir karekoda ve adrese konmaz; yalnız yazı olarak, şifre sorulduktan sonra görünür. Fotoğrafı çekilmiş bir
                       karekod aylar sonra bile masayı açardı; geçici kod 5 dakikada biter. Eski #bagla=KOD bağlantıları okunmaya devam eder.
   KATILMA ONAYI (22.12): elle yazılan kod ve #bagla= bağlantısı AYNI ekrandan geçer (katilAkisi): kasa önce yalnız okunur (E.katilOnizle), hangi masaya
                       bağlanıldığı gösterilir, kutu işaretlenmeden hiçbir şey yazılmaz. Geçici kodla bekleyen cihaz (E.eslesBekle) bu ekranı göstermez:
                       orada onayı da şifreyi de VEREN cihaz verir (verAkisi); alan cihazın kodu başka kimsede yoktur.
   VELİ BİLGİSİ (23.12) : 18 yaşından küçük, cihaz bağlamanın HER yolunda velisinin bildiğini işaretler: açarken (acAkisi), kod yazarken (katilEkrani) ve
                       "buraya getir"de (getirDevam). Üçü de aynı kuralı okur (veliGerek).
   Fotoğraf deposu doğrudan eşitlenmez; küçültülmüş kopyalar 'fotoPaylas', görünüm 'gorunumPaylas', profil resmi 'profilResmi' kaydıyla gider. 'ayarlar' ve çalışan sayaç eşitlenmez.
   Sır ve türetilmiş değerler konsola yazılmaz; sunucuya yalnız k ve t gider. Ağ tek işlevden geçer (CM.esitle._ag) — denemelerde sahte sunucu takılır. */
(function () {
  'use strict';
  var g = typeof window !== 'undefined' ? window : globalThis;
  var CM = g.CM = g.CM || {};
  var E = CM.esitle = {};

  var API = 'https://api.kahyonmasa.com.tr';
  var ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';               // 24 harf (I ve O yok) + 2-9 (0 ve 1 yok) = 32
  var KOD_UZ = 28;                                              // 26 karakter sır + 2 karakter denetim
  var BICIM_DUZ = 0, BICIM_SIKISIK = 1, PAKET_SURUM = 1;
  var MAX_B64 = 5600000, HIZLI_B64 = 60000;
  var DISLA = ['ayarlar', 'sayac', '_guven_kisi', 'guven_kisi', '_cevap_kutusu', 'cevap_kutusu', '_tanisma', 'tanisma'];   // eşitlenmeyen koleksiyonlar; son altısı ("Güvendiğim kişiler", isimsiz cevap kutusu, öğretmen listesi) yalnız o cihazda durur (veri.js YALNIZ_CIHAZ)
  var EK_NESNE = ['videoKonum'];                                // veri.js listesi yüklenmese de eşitlenir; birleştirme kuralı burada yazılı
  var MEZAR_GUN = 180, MEZAR_EN = 1000, YEDEK_EN = 3;
  var AG_BEKLE = 25000, AG_TABAN_HIZ = 10000, AG_EN = 600000;   // yanıt bekleme: 25 sn + gönderilen boy / 10 KB/sn (yavaş mobil hat), en çok 10 dk
  var KALDI_ARALIK = 5 * 60000, CANLI_ARALIK = 5000, SAKIN_ARALIK = 30000, sonEtkilesim = Date.now(), sonSoru = 0;

  /* ------------------------------------------------------------------ 1) KOD ------------------------------------------------------------------ */
  function toplamDeger(s26) {
    var t = 0, i;
    for (i = 0; i < s26.length; i++) t += (ALFA.indexOf(s26.charAt(i)) + 1) * (i + 1);
    return t % 1024;
  }
  function denetimYaz(s26) { var t = toplamDeger(s26); return ALFA.charAt(t >> 5) + ALFA.charAt(t & 31); }
  function b32Yaz(bayt) {
    var bit = 0, dg = 0, s = '', i;
    for (i = 0; i < bayt.length; i++) {
      dg = (dg << 8) | bayt[i]; bit += 8;
      while (bit >= 5) { s += ALFA.charAt((dg >>> (bit - 5)) & 31); bit -= 5; }
      dg &= (1 << bit) - 1;
    }
    if (bit > 0) s += ALFA.charAt((dg << (5 - bit)) & 31);
    return s;
  }
  function b32Coz(s) {
    var bit = 0, dg = 0, out = [], i, v;
    for (i = 0; i < s.length; i++) {
      v = ALFA.indexOf(s.charAt(i)); if (v < 0) return null;
      dg = (dg << 5) | v; bit += 5;
      if (bit >= 8) { out.push((dg >>> (bit - 8)) & 255); bit -= 8; dg &= (1 << bit) - 1; }
    }
    if (dg !== 0) return null;                                  // artan bitler sıfır olmalı
    return out.length === 16 ? new Uint8Array(out) : null;
  }
  function grupla(s) { var o = [], i; for (i = 0; i < s.length; i += 4) o.push(s.slice(i, i + 4)); return o.join('-'); }
  function kodYap(sir) { var s = b32Yaz(sir); return grupla(s + denetimYaz(s)); }
  /* Yazılan kodu biçimler: büyük harf, yalnız izinli karakterler, 4'lü gruplar. */
  function kodBicimle(m) {
    var s = String(m == null ? '' : m).toLocaleUpperCase('en-US'), t = '', i;
    for (i = 0; i < s.length; i++) if (ALFA.indexOf(s.charAt(i)) >= 0) t += s.charAt(i);
    return grupla(t.slice(0, KOD_UZ));
  }
  /* → {sir:Uint8Array} | {hata:'bicim'|'toplam'} */
  function kodCoz(m) {
    var s = String(m == null ? '' : m).toLocaleUpperCase('en-US').replace(/[\s\-_.]/g, ''), i;
    if (s.length !== KOD_UZ) return { hata: 'bicim' };
    for (i = 0; i < s.length; i++) if (ALFA.indexOf(s.charAt(i)) < 0) return { hata: 'bicim' };
    var govde = s.slice(0, 26);
    if (denetimYaz(govde) !== s.slice(26)) return { hata: 'toplam' };
    var b = b32Coz(govde);
    return b ? { sir: b } : { hata: 'bicim' };
  }

  /* ------------------------------------------------------------------ 2) KRİPTO / PAKET ------------------------------------------------------------------ */
  function subtle() { return g.crypto && g.crypto.subtle ? g.crypto.subtle : null; }
  function hexYaz(buf) { var u = new Uint8Array(buf), s = '', i; for (i = 0; i < u.length; i++) s += ('0' + u[i].toString(16)).slice(-2); return s; }
  function hexBayt(h) { var u = new Uint8Array(h.length >> 1), i; for (i = 0; i < u.length; i++) u[i] = parseInt(h.substr(i * 2, 2), 16); return u; }
  function b64Yaz(u8) { var s = '', i, n = 0x8000; for (i = 0; i < u8.length; i += n) s += String.fromCharCode.apply(null, u8.subarray(i, i + n)); return g.btoa(s); }
  function b64Coz(b) { var s = g.atob(b), u = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  var TE = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  var TD = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;

  var turetOnbellek = { hex: null, soz: null };
  /* sır (Uint8Array | hex) → {k, t, anahtar} ; anahtar AES-GCM-256, çıkarılamaz (extractable:false) */
  function turet(sir) {
    var hex = typeof sir === 'string' ? sir : hexYaz(sir);
    if (turetOnbellek.hex === hex && turetOnbellek.soz) return turetOnbellek.soz;
    var ham = typeof sir === 'string' ? hexBayt(sir) : sir, S = subtle();
    var soz = S.importKey('raw', ham, 'HKDF', false, ['deriveBits', 'deriveKey']).then(function (h) {
      function par(bilgi) { return { name: 'HKDF', hash: 'SHA-256', salt: TE.encode('kahyon-kasa-v1'), info: TE.encode(bilgi) }; }
      return Promise.all([
        S.deriveBits(par('kimlik'), h, 256), S.deriveBits(par('sifre'), h, 256),
        S.deriveKey(par('anahtar'), h, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
      ]).then(function (r) { return { k: hexYaz(r[0]), t: hexYaz(r[1]), anahtar: r[2] }; });
    });
    turetOnbellek = { hex: hex, soz: soz };
    soz.catch(function () { if (turetOnbellek.soz === soz) turetOnbellek = { hex: null, soz: null }; });
    return soz;
  }
  function akisSikistir(u8, yon) {
    var ak = new Blob([u8]).stream().pipeThrough(yon === 'sik' ? new CompressionStream('deflate-raw') : new DecompressionStream('deflate-raw'));
    return new Response(ak).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function hataKodu(kod, bekle) { var e = new Error(kod); e.kod = kod; if (bekle) e.bekle = bekle; return e; }
  /* nesne → base64 paket */
  function sifrele(nesne, anahtar) {
    var duz = TE.encode(JSON.stringify(nesne));
    var sik = typeof CompressionStream === 'function' ? akisSikistir(duz, 'sik').then(function (u) { return { f: BICIM_SIKISIK, u: u }; }, function () { return { f: BICIM_DUZ, u: duz }; }) : Promise.resolve({ f: BICIM_DUZ, u: duz });
    return sik.then(function (x) {
      var iv = g.crypto.getRandomValues(new Uint8Array(12));
      return subtle().encrypt({ name: 'AES-GCM', iv: iv, additionalData: new Uint8Array([x.f]) }, anahtar, x.u).then(function (ct) {
        var c = new Uint8Array(ct), out = new Uint8Array(1 + 12 + c.length);
        out[0] = x.f; out.set(iv, 1); out.set(c, 13);
        return b64Yaz(out);
      });
    });
  }
  /* base64 paket → nesne ; hata.kod: 'bicim' | 'surum' | 'cozme' | 'destek' */
  function coz(b64, anahtar) {
    var u;
    try { u = b64Coz(b64); } catch (e) { return Promise.reject(hataKodu('bicim')); }
    if (u.length < 13 + 16) return Promise.reject(hataKodu('bicim'));
    var f = u[0];
    if (f !== BICIM_DUZ && f !== BICIM_SIKISIK) return Promise.reject(hataKodu('surum'));
    if (f === BICIM_SIKISIK && typeof DecompressionStream !== 'function') return Promise.reject(hataKodu('destek'));
    return subtle().decrypt({ name: 'AES-GCM', iv: u.subarray(1, 13), additionalData: new Uint8Array([f]) }, anahtar, u.subarray(13)).then(function (p) {
      return f === BICIM_SIKISIK ? akisSikistir(new Uint8Array(p), 'coz') : new Uint8Array(p);
    }, function () { throw hataKodu('cozme'); }).then(function (duz) {
      var n;
      try { n = JSON.parse(TD.decode(duz)); } catch (e) { throw hataKodu('cozme'); }
      if (!n || typeof n !== 'object' || Array.isArray(n)) throw hataKodu('cozme');
      if (typeof n.surum === 'number' && n.surum > PAKET_SURUM) throw hataKodu('surum');
      if (n.surum !== PAKET_SURUM || !n.veri || typeof n.veri !== 'object' || Array.isArray(n.veri)) throw hataKodu('cozme');
      return n;
    });
  }

  /* ------------------------------------------------------------------ 3) BİRLEŞTİRME (SAF) ------------------------------------------------------------------ */
  function duz(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function dizi(x) { return Array.isArray(x) ? x : []; }
  function kopya(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function kanon(x) {
    if (x === undefined) return 'u';
    if (x === null || typeof x !== 'object') return JSON.stringify(x);
    if (Array.isArray(x)) return '[' + x.map(kanon).join(',') + ']';
    return '{' + Object.keys(x).sort().filter(function (k) { return x[k] !== undefined; }).map(function (k) { return JSON.stringify(k) + ':' + kanon(x[k]); }).join(',') + '}';
  }
  function cyrb(s, tohum) {
    var h1 = 0xdeadbeef ^ tohum, h2 = 0x41c6ce57 ^ tohum, i, ch;
    for (i = 0; i < s.length; i++) { ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  function ozet(s) { return cyrb(s, 0) + cyrb(s, 7); }

  function koleksiyonlar() {
    var K = g.CM && CM.veri && CM.veri.koleksiyonlar ? CM.veri.koleksiyonlar : { nesne: [], dizi: [] };
    var nesne = K.nesne.concat(EK_NESNE).filter(function (a, i, L) { return DISLA.indexOf(a) < 0 && L.indexOf(a) === i; });
    var di = K.dizi.filter(function (a) { return DISLA.indexOf(a) < 0; });
    return { nesne: nesne, dizi: di, hepsi: di.concat(nesne) };
  }
  function ogeAnahtar(o) {
    if (duz(o) && ((typeof o.id === 'string' && o.id) || typeof o.id === 'number')) return 'i:' + o.id;
    if (o === null || typeof o !== 'object') return 'p:' + typeof o + ':' + String(o);
    return 'h:' + ozet(kanon(o));
  }
  function anahtarla(L) {
    var map = {}, sira = [], say = {};
    L.forEach(function (o) {
      var a = ogeAnahtar(o);
      if (say[a]) { say[a]++; a = a + '#' + say[a]; } else say[a] = 1;
      map[a] = o; sira.push(a);
    });
    return { map: map, sira: sira };
  }
  /* Sıradan bağımsız kanonik biçim: bellekteki diziler farklı sırada olsa da aynı içerik aynı özeti verir (gereksiz yazma ve ping-pong olmaz). */
  function kanonVeri(s) {
    var K = koleksiyonlar(), parca = [];
    K.hepsi.forEach(function (ad) {
      var v = s ? s[ad] : undefined;
      if (K.dizi.indexOf(ad) >= 0) {
        var A = anahtarla(dizi(v));
        parca.push(ad + '=[' + A.sira.slice().sort().map(function (k) { return k + '~' + kanon(A.map[k]); }).join('|') + ']');
      } else if (v !== undefined && !(duz(v) && !Object.keys(v).length)) parca.push(ad + '=' + kanon(v));
    });
    return parca.join('\n');
  }
  function veriOzet(s) { return ozet(kanonVeri(s)); }

  var ZAMAN_ALANLARI = ['guncel', 'guncelleme', 'guncellendi', 'degisti', 'zaman'];
  function zamanKarsilastir(l, r) {
    var i, f;
    if (!duz(l) || !duz(r)) return 0;
    for (i = 0; i < ZAMAN_ALANLARI.length; i++) {
      f = ZAMAN_ALANLARI[i];
      if (typeof l[f] === 'string' && typeof r[f] === 'string' && l[f] !== r[f]) return r[f] > l[f] ? 1 : -1;
    }
    return 0;
  }

  /* Üç yönlü değer birleştirme. b: taban (undefined olabilir), l: yerel, r: uzak, d: inilecek en çok derinlik.
     ctx.coz(l, r, yol) yaprak çakışmasını çözer; ctx.ozel(yol,b,l,r,ctx) → {v} | undefined; ctx.izinli: silme kuralıyla düşenler. */
  function m3(b, l, r, d, ctx, yol) {
    var kl = kanon(l), kr = kanon(r);
    if (kl === kr) return l;
    var kb = kanon(b);
    if (b !== undefined && kl === kb && !ctx.geri) {
      if (r === undefined) ctx.izinli[yol.join('/')] = 1;
      /* Bütün hâliyle uzaktaki alınırken onda olmayan alt kayıtlar orada silinmiştir. Bu yazılmayınca kayıp sanılıyor, silinen gün/plan/hal notu ve
         aynı turda silinen her şey geri geliyordu (22.12). */
      else if (duz(l) && duz(r)) Object.keys(l).forEach(function (k) { if (!(k in r)) ctx.izinli[yol.concat(k).join('/')] = 1; });
      return r;
    }
    if (b !== undefined && kr === kb) return l;                 // (geri gitmiş kasada da: uzak eski hâl, yerel değişmiş ya da bu cihazda silinmiş)
    var o = ctx.ozel ? ctx.ozel(yol, b, l, r, ctx) : undefined;
    if (o) return o.v;
    if (l === undefined) return r;                              // silme ile düzenleme: düzenleme kalır
    if (r === undefined) return l;
    if (d > 0 && duz(l) && duz(r) && (b === undefined || duz(b))) {
      var out = {}, bb = b || {}, anahtarlar = {};
      Object.keys(l).concat(Object.keys(r)).forEach(function (k) { anahtarlar[k] = 1; });
      Object.keys(anahtarlar).forEach(function (k) {
        var v = m3(bb[k], l[k], r[k], d - 1, ctx, yol.concat(k));
        if (v !== undefined) out[k] = v;
      });
      return out;
    }
    ctx.celiski.push(yol.join('/'));
    return ctx.coz(l, r, yol);
  }

  var ILERLEME = ['bitti', 'cozuldu', 'durak', 'elle', 'takildi', 'guncellendi'];      // yalnız bunlarda fark varsa aynı kaydın eski ve ileri hâlidir
  function ilerlemeFarki(l, r) {
    function yalin(o) { var c = {}; Object.keys(o).forEach(function (k) { if (ILERLEME.indexOf(k) < 0) c[k] = o[k]; }); return kanon(c); }
    if (yalin(l) !== yalin(r)) return null;
    if (l.takildi && r.takildi && kanon(l.takildi) !== kanon(r.takildi)) return null;      // iki ayrı "Takıldım" notu: ikisi de kalsın
    function puan(o) { return (o.bitti || o.cozuldu ? 1e6 : 0) + (o.durak ? (+o.durak.i || 0) * 1e4 + (o.durak.f && o.durak.f.n > 0 ? o.durak.f.n * 10 : 0) : 0) + (+o.elle || 0); }
    var ileri = puan(r) > puan(l) ? r : l, geri = ileri === l ? r : l;
    if (geri.takildi && !ileri.takildi) { ileri = kopya(ileri); ileri.takildi = kopya(geri.takildi); }
    return ileri;
  }
  /* Aynı cihazın iki sekmesi aynı kaydın AYRI alanlarını değiştirdiyse yalnız güncelleme zamanı çakışır: yenisi alınır, kayıt ikiye bölünmez. */
  function yeniZaman(yol, b, l, r) { return ZAMAN_ALANLARI.indexOf(yol[yol.length - 1]) >= 0 && typeof l === 'string' && typeof r === 'string' ? { v: r > l ? r : l } : undefined; }
  /* Aynı kaydın iki yanda da (tabana göre) farklı değiştirilmesi. → {v, kopya} */
  function ogeCakisma(b, l, r, sec) {
    if (sec.ilerle && duz(l) && duz(r)) { var il = ilerlemeFarki(l, r); if (il) return { v: il, kopya: null }; }
    var alt = { celiski: [], izinli: {}, ozel: sec.sekme ? yeniZaman : null, coz: function (a) { alt.celiski.push(1); return a; } };
    var m = (duz(l) && duz(r)) ? m3(b, l, r, 3, alt, ['oge']) : l;
    if (duz(l) && duz(r) && !alt.celiski.length) return { v: m, kopya: null };
    var kazanan = zamanKarsilastir(l, r) > 0 ? r : l, kaybeden = kazanan === l ? r : l, kop = null;
    if (sec.kopya && duz(kaybeden) && kaybeden.id !== undefined && kaybeden.id !== null) {
      kop = kopya(kaybeden);
      kop.id = String(kaybeden.id).replace(/~c[a-z0-9]+$/, '') + '~c' + ozet(kanon(kaybeden)).slice(0, 6);
    }
    return { v: kazanan, kopya: kop };
  }

  /* Dizi koleksiyonu üç yönlü birleşir. mezar: {anahtar: [zaman, özet]} (değiştirilir) | null. */
  function diziBirlestir(ad, B, L, R, mezar, ctx, sec) {
    var bA = anahtarla(B), lA = anahtarla(L), rA = anahtarla(R), sonuc = [], gorulen = {};
    function izin(k) { ctx.izinli[ad + '/' + k] = 1; }
    function ekle(o, k) { sonuc.push(o); if (k) gorulen[k] = 1; }
    lA.sira.forEach(function (k) {
      var l = lA.map[k], hasR = k in rA.map, hasB = k in bA.map, r = rA.map[k], b = bA.map[k], kl = kanon(l);
      if (ctx.geri && !hasR) {                                  // geri gitmiş kasa: uzakta olmaması silindiği anlamına gelmez
        if (ctx.geriZ && mezar && mezar[k] && mezar[k][1] === ozet(kl) && mezar[k][0] > ctx.geriZ) { izin(k); return; }   // ancak dönüşten SONRA, aynı hâliyle silindiği kayıtlıysa
        ekle(l, k); if (mezar) delete mezar[k]; return;
      }
      if (hasR) {
        if (kl === kanon(r)) { ekle(l, k); if (mezar) delete mezar[k]; return; }
        if (ctx.geri && hasB && kl === kanon(b)) {              // yerel eşitlenmişti, uzak başka: zaman alanı varsa yenisi, yoksa ikisi de kalır
          var zk = zamanKarsilastir(l, r);
          if (zk) { ekle(zk > 0 ? r : l, k); if (mezar) delete mezar[k]; return; }
          hasB = false;
        }
        if (hasB) {
          var kb = kanon(b);
          if (kl === kb) { ekle(r, k); return; }
          if (kanon(r) === kb) { ekle(l, k); return; }
        }
        var c = ogeCakisma(hasB ? b : undefined, l, r, sec);
        ekle(c.v, k); if (mezar) delete mezar[k];
        if (c.kopya) {
          var ck = ogeAnahtar(c.kopya);
          if (!(ck in lA.map) && !(ck in rA.map) && !gorulen[ck]) ekle(c.kopya, ck);
        }
        return;
      }
      if (hasB) {
        if (kl === kanon(b)) { izin(k); return; }               // uzakta silinmiş, yerelde değişmemiş → silinir
        ekle(l, k); return;                                     // yerelde değişmiş → kalır
      }
      if (mezar && mezar[k] && mezar[k][1] === ozet(kl)) { izin(k); return; }   // başka cihazda silinmiş ve o günden beri değişmemiş
      ekle(l, k);
    });
    rA.sira.forEach(function (k) {
      if (k in lA.map || gorulen[k]) return;
      var r = rA.map[k], hasB = k in bA.map;
      if (ctx.geri && !hasB && ctx.yMezar && ctx.yMezar[k] && ctx.yMezar[k][1] === ozet(kanon(r))) { izin(k); if (mezar) mezar[k] = ctx.yMezar[k]; return; }   // bu cihazda silinmişti, yedek geri getirdi
      if (hasB) {
        if (kanon(r) === kanon(bA.map[k])) { izin(k); if (mezar) mezar[k] = [ctx.simdi, ozet(kanon(r))]; return; }   // yerelde silinmiş, uzakta değişmemiş
        ekle(r, k); if (mezar) delete mezar[k]; return;         // uzakta değişmiş → kalır
      }
      ekle(r, k); if (mezar) delete mezar[k];
    });
    if (mezar) bA.sira.forEach(function (k) {                  // tabanda olup iki yanda da olmayan: silindiği kaydedilir (yedekten dönen kasa geri getirmesin)
      if (!(k in lA.map) && !(k in rA.map) && !mezar[k]) mezar[k] = [ctx.simdi, ozet(kanon(bA.map[k]))];
    });
    return sonuc;
  }

  function oturumToplam(o) { return Array.isArray(o.oturumlar) ? o.oturumlar.reduce(function (a, x) { return a + (x && x.dk > 0 ? x.dk : 0); }, 0) : null; }
  function gunBirlestir(b, l, r, ctx) {
    if (!duz(l) || !duz(r) || !Array.isArray(l.oturumlar) || !Array.isArray(r.oturumlar)) return undefined;
    var bb = duz(b) ? b : {};
    function bos(o) { var c = {}; Object.keys(o).forEach(function (k) { if (k !== 'oturumlar' && k !== 'dk') c[k] = o[k]; }); return c; }
    var out = m3(bos(bb), bos(l), bos(r), 1, ctx, ['gunler', 'gun', 'x']);
    if (!duz(out)) out = {};
    var ot = diziBirlestir('gun#oturum', dizi(bb.oturumlar), l.oturumlar, r.oturumlar, null, ctx, { kopya: false });
    out.oturumlar = ot;
    var top = ot.reduce(function (a, x) { return a + (x && x.dk > 0 ? x.dk : 0); }, 0);
    out.dk = (l.dk === oturumToplam(l) && r.dk === oturumToplam(r)) ? top : Math.max(+l.dk || 0, +r.dk || 0, top);
    return { v: out };
  }
  function konumSayi(x) { return typeof x === 'number' ? x : (duz(x) && typeof x.sn === 'number' ? x.sn : null); }
  function konumZaman(x) { return duz(x) && typeof x.z === 'string' ? x.z : ''; }
  /* destek.hediye (Günün hediyesi, js/ogrenci/odamhediye.js): toplananlar iki cihazın BİRLEŞİMİdir (aynı eşya iki yanda: erken tarih);
     yuva seçimi ve eşya notu anahtar anahtar, en yeni yazılan (z) kalır; son seçim günü büyük olandır. */
  function hediyeKural(alan, l, r) {
    var o = {}, k;
    if (alan === 'son') return typeof l === 'string' && typeof r === 'string' ? { v: r > l ? r : l } : undefined;
    if (!duz(l) || !duz(r) || (alan !== 'al' && alan !== 'yuva' && alan !== 'etiket')) return undefined;
    for (k in l) if (Object.prototype.hasOwnProperty.call(l, k)) o[k] = l[k];
    for (k in r) if (Object.prototype.hasOwnProperty.call(r, k)) {
      if (!(k in o) || kanon(o[k]) === kanon(r[k])) { o[k] = r[k]; continue; }
      if (alan === 'al') { if (typeof r[k] === 'string' && (typeof o[k] !== 'string' || r[k] < o[k])) o[k] = r[k]; continue; }
      if (konumZaman(r[k]) > konumZaman(o[k])) o[k] = r[k];
    }
    return { v: o };
  }
  /* Nesne içindeki listeler: iki yanda ayrı ayrı eklenenlerin hepsi kalır, tabana göre silinen gider (22.12: bir yanın listesi bütün kazanıyor, öbürünün eklediği düşüyordu). */
  var IC_DIZI = { takvimIsaret: ['ozel', 'gizli', 'izlenen'], dinlenme: ['tarihler'], destek: ['hafifGunler', 'yogunGunler', 'normalGunler'] };
  /* Doğal anahtarlı listeler: [anahtar alanı, karar alanı, "karar yok" değeri]; aynı anahtarda karar verilmiş olan kalır. */
  var ANAHTARLI = { dinlenme: { veliOnerileri: ['tarih', 'durum', 'bekliyor'] }, destek: { besDk: ['ilk', 'sonuc', null] } };
  function anahtarliBirlestir(yol, b, l, r, ctx, k) {
    function ek(L) { return dizi(L).filter(duz).map(function (x) { var y = kopya(x); y.id = '~' + x[k[0]]; return y; }); }
    var B = ek(b), L = ek(l), R = ek(r), hepsi = L.concat(R);
    return diziBirlestir(yol, B, L, R, null, ctx, { kopya: false }).map(function (x) {
      var bos = x[k[1]] === undefined || x[k[1]] === null || x[k[1]] === k[2], y = kopya(x);
      if (bos) hepsi.forEach(function (h) { if (h.id === x.id && h[k[1]] !== undefined && h[k[1]] !== null && h[k[1]] !== k[2]) y[k[1]] = h[k[1]]; });
      delete y.id; return y;
    });
  }
  /* Görünüm ayarları (gorunumPaylas: {ayar, z: {m, t: {alan: ms}}}): iki yan da dokunduysa alan alan EN SON seçilen kalır. Yalnız değere bakılırsa bu cihazda değiştirilip
     geri alınan seçim tabana eşit görünür, öbür cihazdaki daha ESKİ seçim kazanırdı (internet yokken; 2 Ocak 2027). Bir yanın alan zamanı yoksa (eski sürüm yazmıştır) genel kural.
     Alan zamanları da tek tek taşınır; yoksa üçüncü cihaz daha eski seçimle kazanabilir. Yalnız eşitlemede çalışır: dosyadan yüklemede bu cihazın, bağlanmada masanın görünümü kalır. */
  function gorunumKural(b, l, r, ctx) {
    function zt(x) { return duz(x) && duz(x.z) && duz(x.z.t) ? x.z.t : null; }
    function var_(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function an(o, k) { return var_(o, k) && typeof o[k] === 'number' ? o[k] : null; }
    var tl = zt(l), tr = zt(r), tb = zt(b) || {}, bb = duz(b) ? b : {}, out = {}, ks = {};
    if (!tl || !tr || !duz(l.ayar) || !duz(r.ayar)) return undefined;
    Object.keys(l).concat(Object.keys(r)).forEach(function (k) { ks[k] = 1; });
    Object.keys(ks).forEach(function (k) { var v = m3(bb[k], l[k], r[k], 1, ctx, ['gorunumPaylas', k]); if (v !== undefined) out[k] = v; });
    if (!duz(out.ayar) || !duz(out.z)) return undefined;
    out = kopya(out);
    if (!duz(out.z.t)) out.z.t = {};
    ks = {}; Object.keys(tl).concat(Object.keys(tr)).forEach(function (k) { ks[k] = 1; });
    Object.keys(ks).forEach(function (k) {
      var a = an(tl, k), c = an(tr, k), t = an(tb, k), y;
      if (a === null && c === null) return;
      if (a === null || c === null || a === c || a === t || c === t) {      // en çok bir yan dokunmuş: değeri genel kural verir, zamanı DEĞERİN geldiği yandan gelir
        var vl = var_(l.ayar, k) ? kanon(l.ayar[k]) : null, vr = var_(r.ayar, k) ? kanon(r.ayar[k]) : null, vo = var_(out.ayar, k) ? kanon(out.ayar[k]) : null;
        y = vl === vr ? (a === null || c === null ? (a === null ? c : a) : a > c ? a : c) : vo === vl ? a : c;
        if (y === null) delete out.z.t[k]; else out.z.t[k] = y;
        return;
      }
      y = c > a ? r : l;
      if (var_(y.ayar, k)) out.ayar[k] = kopya(y.ayar[k]); else delete out.ayar[k];
      out.z.t[k] = c > a ? c : a;
    });
    return { v: out };
  }
  function ozelKural(ad) {
    return function (yol, b, l, r, ctx) {
      if (ad === 'gorunumPaylas' && yol.length === 1 && !ctx.dosya && !ctx.katil && duz(l) && duz(r)) return gorunumKural(b, l, r, ctx);
      if (ad === 'destek' && yol.length === 3 && yol[1] === 'hediye') return hediyeKural(yol[2], l, r);
      if (ad === 'videoKonum' && yol.length === 2) {
        var a = konumSayi(l), c = konumSayi(r);
        if (a !== null && c !== null) {
          var za = konumZaman(l), zc = konumZaman(r);
          if (za && zc && za !== zc) return { v: zc > za ? r : l };      // son yazılan konum (başa sarıp yeniden izleme de korunur)
          return { v: c > a ? r : l };                                   // zaman yoksa: en büyük izlenen saniye
        }
      }
      if (ad === 'gunler' && yol.length === 2) return gunBirlestir(b, l, r, ctx);
      /* Kimliksiz öğe dizileri (haftalık plan: gün → blok dizisi; erteleme kayıtları): aynı dizi iki yanda da değiştiyse son yazan tümünü ezmesin (20.12).
         Taban ile üç yönlü KÜME birleştirme: iki yanın silmediği öğeler kalır, bir yanın sildiği (öbür yan dokunmadıysa) gider, iki yanın eklediği ya da değiştirdiği öğelerin
         hepsi kalır (düzenlenen blokta iki değer de görünür), aynı içerik tek kez. Taban yoksa hiçbir öğe atılmaz. Yalnız çakışma anında çalışır; kayıt biçimi aynı. */
      if (yol.length === 2 && Array.isArray(l) && Array.isArray(r)) {
        if (IC_DIZI[ad] && IC_DIZI[ad].indexOf(yol[1]) >= 0) return { v: diziBirlestir(ad + '/' + yol[1], dizi(b), l, r, null, ctx, { kopya: false }) };
        if (ANAHTARLI[ad] && ANAHTARLI[ad][yol[1]]) return { v: anahtarliBirlestir(ad + '/' + yol[1], b, l, r, ctx, ANAHTARLI[ad][yol[1]]) };
      }
      /* Tercih taslağı sıralıdır: bu yanın sırası korunur, öbür yanın eklediği kodlar sona gelir. */
      if (ad === 'ilanProfil' && yol.length === 3 && yol[1] === 'kadro' && yol[2] === 'taslak' && Array.isArray(l) && Array.isArray(r))
        return { v: diziBirlestir('ilanProfil/taslak', dizi(b), l, r, null, ctx, { kopya: false }) };
      if (((ad === 'plan' && yol.length === 2) || (ad === 'erteleme' && yol.length === 2 && yol[1] === 'kayit')) && Array.isArray(l) && Array.isArray(r))
        return { v: diziBirlestir(ad + '/' + yol[1], dizi(b), l, r, null, ctx, { kopya: false }) };
      return undefined;
    };
  }
  function mezarTemizle(m, simdi) {
    var o = {}, esik = Date.parse(simdi) - MEZAR_GUN * 86400000, ks;
    if (!duz(m)) return o;
    Object.keys(m).forEach(function (k) {
      var t = m[k];
      if (Array.isArray(t) && typeof t[0] === 'string' && typeof t[1] === 'string' && Date.parse(t[0]) >= esik) o[k] = [t[0], t[1]];
    });
    ks = Object.keys(o);
    if (ks.length > MEZAR_EN) ks.sort(function (a, b) { return o[a][0] < o[b][0] ? 1 : -1; }).slice(MEZAR_EN).forEach(function (k) { delete o[k]; });
    return o;
  }
  /* {koleksiyon: mezar} bütünü; boş olanlar yazılmaz. (Eskiden bütüne tek koleksiyon gibi bakılıyordu: silme kaydı varken her okuma gereksiz bir yazma doğuruyordu.) */
  function mezarHepsi(M, simdi) {
    var o = {};
    if (duz(M)) Object.keys(M).forEach(function (ad) { var m = mezarTemizle(M[ad], simdi); if (Object.keys(m).length) o[ad] = m; });
    return o;
  }
  function mezarBirlestir(a, c, simdi) {
    var o = mezarTemizle(a, simdi), k2 = mezarTemizle(c, simdi);
    Object.keys(k2).forEach(function (k) { if (!o[k] || o[k][0] < k2[k][0]) o[k] = k2[k]; });
    return o;
  }

  /* Bu cihazın silme kaydı olduğu hâlde kayıt yerelde duruyorsa kullanıcı onu GERİ ALMIŞTIR: o silme (ve daha eskisi) geçersizdir, kayıt yaşar. */
  function dirilt(mz, yMezar, L) {
    if (!yMezar) return;
    anahtarla(L).sira.forEach(function (k) { if (mz[k] && Array.isArray(yMezar[k]) && mz[k][0] <= yMezar[k][0]) delete mz[k]; });
  }
  /* Uzak kasa okunmayan turda (uzak = taban) bu cihazda silinenlerin mezar kaydı. */
  function silmeKaydi(taban, yerel, mezar, simdi) {
    var o = {};
    koleksiyonlar().dizi.forEach(function (ad) {
      var m = mezarTemizle(mezar[ad], simdi), Y = anahtarla(dizi(yerel[ad])), T = anahtarla(dizi(taban[ad]));
      Y.sira.forEach(function (k) { delete m[k]; });
      T.sira.forEach(function (k) { if (!(k in Y.map)) m[k] = [simdi, ozet(kanon(T.map[k]))]; });
      m = mezarTemizle(m, simdi);
      if (Object.keys(m).length) o[ad] = m;
    });
    return o;
  }

  /* Yerelden kayıt eksiltiyor mu? (silme kurallarıyla düşenler hariç) → sorun listesi */
  function kayipBul(yerel, veri, izinli) {
    var K = koleksiyonlar(), sorun = [];
    K.dizi.forEach(function (ad) {
      var L = anahtarla(dizi(yerel[ad])), M = anahtarla(dizi(veri[ad]));
      L.sira.forEach(function (k) { if (!(k in M.map) && !izinli[ad + '/' + k]) sorun.push(ad + '/' + k); });
    });
    K.nesne.forEach(function (ad) {
      var l = yerel[ad];
      if (!duz(l)) return;
      var m = veri[ad];
      Object.keys(l).forEach(function (k) {
        if ((!duz(m) || !(k in m)) && !izinli[ad + '/' + k] && !izinli[ad]) sorun.push(ad + '/' + k);
      });
    });
    return sorun;
  }

  /* giris: {taban|null, yerel, uzak, yerelMezar, uzakMezar, zY, zU, katil, geri, simdi} ; geri: uzak kasa geriye gitmiş (yedekten dönüş) → hiçbir yerel kayıt düşmez
     → {veri, mezar, z, celiski[], izinli, kayip[]} */
  function birlestir(gi) {
    var K = koleksiyonlar(), simdi = gi.simdi || new Date().toISOString();
    var ctx = { katil: !!gi.katil, geri: !!gi.geri && !gi.katil, geriZ: gi.geriZ || null, dosya: !!gi.dosya, yMezar: null, zY: gi.zY || {}, zU: gi.zU || {}, izinli: {}, celiski: [], simdi: simdi, ad: null, ozel: null, coz: null };
    var veri = {}, mezar = {}, z = {}, taban = gi.taban || null;
    K.hepsi.forEach(function (ad) {
      ctx.ad = ad;
      var Lv = gi.yerel ? gi.yerel[ad] : undefined, Rv = gi.uzak ? gi.uzak[ad] : undefined, Bv = taban ? taban[ad] : undefined;
      if (K.dizi.indexOf(ad) >= 0) {
        ctx.yMezar = gi.yerelMezar ? gi.yerelMezar[ad] : null;
        var mz = mezarBirlestir(gi.uzakMezar ? gi.uzakMezar[ad] : null, gi.yerelMezar ? gi.yerelMezar[ad] : null, simdi);
        if (!ctx.geri) dirilt(mz, ctx.yMezar, dizi(Lv));
        if (Rv === undefined) veri[ad] = kopya(dizi(Lv));       // uzakta bu koleksiyon hiç yok: bilgi yok, yerel aynen kalır
        else veri[ad] = kopya(diziBirlestir(ad, dizi(Bv), dizi(Lv), dizi(Rv), mz, ctx, { kopya: true, ilerle: !!gi.dosya, sekme: !!gi.sekme }));
        mezar[ad] = mz;
      } else {
        ctx.ozel = ozelKural(ad); ctx.yMezar = null;
        ctx.coz = function (l, r) {
          if (ctx.katil) return r;
          var a = ctx.zY[ad], c = ctx.zU[ad];
          if (ctx.geri) return a && c && c > a ? r : l;          // uzak eski olabilir: ancak açıkça daha yeniyse alınır
          if (a && c && a !== c) return c > a ? r : l;
          if (a && !c) return l;
          if (!a && c) return r;
          return kanon(r) > kanon(l) ? r : l;
        };
        var v = m3(Bv, Lv, Rv, 2, ctx, [ad]);
        if (v !== undefined) veri[ad] = kopya(v);
      }
      var za = ctx.zY[ad], zc = ctx.zU[ad];
      if (za || zc) z[ad] = za && zc ? (za > zc ? za : zc) : (za || zc);
    });
    Object.keys(mezar).forEach(function (a) { if (!Object.keys(mezar[a]).length) delete mezar[a]; });
    return { veri: veri, mezar: mezar, z: z, celiski: ctx.celiski, izinli: ctx.izinli, kayip: kayipBul(gi.yerel || {}, veri, ctx.izinli) };
  }
  /* Aynı cihazda iki sekmenin yazdığı aynı koleksiyon (veri.js · birleşerek yazma) eşitlemenin kurallarıyla birleşir. b: son ortak hâl, l: yazan sekme, r: depodaki (undefined: kayıt yok).
     Çakışan tek değerde yazan sekmedeki kalır. → {v} | null: eşitlenmeyen koleksiyon ya da beklenmeyen biçim; çağıran genel kuralı kullanır */
  E.ucYonlu = function (ad, b, l, r) {
    var K = koleksiyonlar(), di = K.dizi.indexOf(ad) >= 0, bos = di ? [] : {}, gi, s, v;
    if ((!di && K.nesne.indexOf(ad) < 0) || [b, l, r].some(function (x) { return x !== undefined && !(di ? Array.isArray(x) : duz(x)); })) return null;
    function tek(x) { var o = {}; o[ad] = x === undefined ? bos : x; return o; }
    gi = { taban: tek(b), yerel: tek(l), uzak: tek(r), zY: {}, sekme: true }; gi.zY[ad] = '1';
    s = birlestir(gi);
    if (s.kayip.length) { gi.geri = true; s = birlestir(gi); }               // açıklanamayan eksik: hiçbir kayıt düşmeden birleşir
    v = s.veri[ad];
    return { v: (l === undefined || r === undefined) && v && !Object.keys(v).length ? undefined : v };
  };

  /* ------------------------------------------------------------------ 4) DURUM (IndexedDB, profil başına) ------------------------------------------------------------------ */
  var dbSoz = null;
  function dbAc() {
    if (dbSoz) return dbSoz;
    dbSoz = new Promise(function (coz2, ret) {
      try {
        var ist = g.indexedDB.open(CM.veri.esitleDbAd(), 1);
        ist.onupgradeneeded = function () { if (!ist.result.objectStoreNames.contains('e')) ist.result.createObjectStore('e'); };
        ist.onsuccess = function () { var d = ist.result; d.onversionchange = function () { d.close(); dbSoz = null; }; coz2(d); };
        ist.onerror = ist.onblocked = function () { dbSoz = null; ret(ist.error || new Error('db')); };
      } catch (e) { dbSoz = null; ret(e); }
    });
    return dbSoz;
  }
  function idb(mod, fn) {
    return dbAc().then(function (d) {
      return new Promise(function (coz2, ret) {
        var tx, o, s;
        try { tx = d.transaction('e', mod); o = tx.objectStore('e'); s = fn(o); } catch (e) { ret(e); return; }
        tx.oncomplete = function () { coz2(s && typeof s === 'object' && 'result' in s ? s.result : s); };
        tx.onerror = tx.onabort = function () { ret(tx.error || new Error('tx')); };
      });
    });
  }
  function dbOku(k) { return idb('readonly', function (o) { return o.get(k); }); }
  function dbYaz(k, v) { return idb('readwrite', function (o) { o.put(v, k); }); }
  /* Okuma-değiştirme-yazma TEK işlemde: fn(eski) → yeni (undefined: dokunma) */
  function dbGuncelle(k, fn) {
    return idb('readwrite', function (o) {
      var q = o.get(k);
      q.onsuccess = function () { var y = fn(q.result); if (y !== undefined) o.put(y, k); };
      return q;
    });
  }
  function dbSilTum() {
    return new Promise(function (coz2) {
      var bitti = false; function son() { if (!bitti) { bitti = true; coz2(); } }
      /* Önce içi boşaltılır: donmuş bir sekme veritabanının silinmesini engellerse bile eski anahtar ve ortak hâl geride kalmaz. */
      var gecti = false; function sonra() { if (gecti) return; gecti = true;
      var p = dbSoz; dbSoz = null;
      function sil() { try { var i = g.indexedDB.deleteDatabase(CM.veri.esitleDbAd()); i.onsuccess = i.onerror = i.onblocked = son; setTimeout(son, 3000); } catch (e) { son(); } }
      if (p) p.then(function (d) { try { d.close(); } catch (e) { /* yok say */ } sil(); }, sil); else sil();
      }
      idb('readwrite', function (o) { o.clear(); }).then(sonra, sonra); setTimeout(sonra, 3000);
    });
  }
  function durumOku() { return dbOku('durum').then(function (d) { return d && typeof d === 'object' && typeof d.sir === 'string' ? d : null; }, function () { return null; }); }
  function durumYaz(d) { return dbYaz('durum', d); }
  function tabanOku() { return dbOku('taban').then(function (t) { return t && typeof t === 'object' ? t : null; }, function () { return null; }); }

  /* ------------------------------------------------------------------ ağ ------------------------------------------------------------------ */
  /* TEK AĞ KAPISI. Denemelerde bu işlev sahte sunucuyla değiştirilir. → Promise<{d: durum kodu, j: gövde|null}> ; ağ hatasında reddeder */
  E._ag = function (yol, govde, sec) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, zaman = null, metin = JSON.stringify(govde), bas = Date.now();
    function kur(ms) { if (!ctl) return; clearTimeout(zaman); zaman = setTimeout(function () { ctl.abort(); }, Math.max(1, Math.min(ms, AG_EN - (Date.now() - bas)))); }
    function bitir() { if (zaman) clearTimeout(zaman); }
    kur(AG_BEKLE + Math.ceil(metin.length / AG_TABAN_HIZ) * 1000);
    return g.fetch(API + yol, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: metin, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
      keepalive: !!(sec && sec.keepalive), signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      var b = 0;
      try { b = Math.max(0, Math.min(3600, parseInt(r.headers.get('Retry-After'), 10) || 0)); } catch (e) { b = 0; }
      return govdeOku(r, function () { kur(AG_BEKLE); }).then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) { /* yok say */ } bitir(); return { d: r.status, j: j, b: b }; });
    }).catch(function (e) { bitir(); throw e; });
  };
  /* Yanıt gövdesi: parça geldikçe bekleme süresi tazelenir (yavaş hatta büyük kasa yarıda kesilmesin; veri akmıyorsa 25 sn'de bırakılır). */
  function govdeOku(r, tazele) {
    tazele();
    var ok = null;
    try { ok = r.body && typeof r.body.getReader === 'function' && TD ? r.body.getReader() : null; } catch (e) { ok = null; }
    if (!ok) return r.text();
    var cozucu = new TextDecoder(), p = [];
    return (function sonraki() {
      return ok.read().then(function (x) {
        if (x.done) { p.push(cozucu.decode()); return p.join(''); }
        tazele(); p.push(cozucu.decode(x.value, { stream: true }));
        return sonraki();
      });
    })();
  }
  function istek(yol, govde, sec) { return CM.bakimda ? Promise.reject(new Error('bakim')) : E._ag(yol, govde, sec); }   // bakım ekranı açıkken ağ yokmuş gibi bekler

  /* ------------------------------------------------------------------ yerel anlık görüntü ------------------------------------------------------------------ */
  function yerelTopla() {
    /* haric: [] şart (22.12): "Mektuplarımı yedeğe koyma" yalnız yedek DOSYASINI ilgilendirir. Verilmezse mektuplar burada yok görünür, eşitleme onları silinmiş sayar. */
    var tum = CM.veri.disaAktar({ kapsam: 'ogrenci', haric: [] }).veri, K = koleksiyonlar(), s = {};
    K.hepsi.forEach(function (ad) {
      var v = tum[ad];
      if (K.dizi.indexOf(ad) >= 0) s[ad] = Array.isArray(v) ? v : [];
      else if (duz(v)) s[ad] = v;
    });
    return s;
  }
  function cihazEtiketi() {
    var w = 0; try { w = Math.min(g.screen.width || 0, g.screen.height || 0); } catch (e) { w = 0; }
    return w && w < 700 ? 'telefon' : (w && w < 1100 ? 'tablet' : 'bilgisayar');
  }
  function ekranAd(hash) {
    var m = /^#\/([a-z0-9]+)/.exec(hash || ''), l = CM.ekran && CM.ekran.liste ? CM.ekran.liste() : [], i;
    if (!m) return '';
    for (i = 0; i < l.length; i++) if (l[i].kod === m[1]) return l[i].ad || '';
    return '';
  }
  function hashGecerli(h) { return typeof h === 'string' && h.length <= 200 && /^#\/[a-z0-9]{1,24}(\/[A-Za-z0-9%_.~\-]{0,170})?$/.test(h); }

  function paketYap(veri, mezar, z, d) {
    var pa = null; try { pa = CM.veri.kisi.aktif(); } catch (e) { pa = null; }
    var k = d && d.kaldi && hashGecerli(d.kaldi.hash) ? { z: d.kaldi.z, hash: d.kaldi.hash, ekran: String(d.kaldi.ekran || '').slice(0, 40), cihaz: d.kaldi.cihaz || cihazEtiketi(), cid: d.cid || '' } : null;
    if (k && d.kaldi.odak !== undefined) k.odak = d.kaldi.odak;
    return { surum: PAKET_SURUM, mektupTam: 1, kol: koleksiyonlar().nesne, cag: (d && d.pcag) || undefined, gid: (d && d.gid) || undefined, profilAdi: pa ? pa.ad : undefined, zaman: new Date().toISOString(), veri: veri, mezar: mezar || {}, z: z || {}, kaldi: k || undefined };
  }

  /* ------------------------------------------------------------------ motor ------------------------------------------------------------------ */
  var durumBilgi = { acik: false, kod: 'kapali', son: 0, sorun: null };      // arayüz için bellek içi özet
  var GERI_SURE = 10 * 60000;                                                    // yedek yükledikten sonra "Geri al" süresi
  var doluIz = null;                                                             // cihaz doluyken son tamamlanan turun izi {s, v, c, ozet, k}: hiçbir şey değişmediyse kasa yeniden indirilmez
  var calisiyor = false, planZaman = null, aralikZaman = null, izinZaman = 0, hataSay = 0, baslatildi = false, sonOturum = {}, kurulu = false;
  var bellek = null;                                                            // {sir, v, tabanOzet, mezar, z, kaldi, cid} hızlı yazma için eşzamanlı kopya

  /* Gizlilik sayfasındaki ağ göstergesi için (başka sayfa, aynı kaynak): hangi profillerde eşitleme açık → localStorage işareti. Kayıt içeriği değil, yalnız "açık" bilgisi. */
  function bayrak(a) {
    try {
      var k = 'cm2_esitle_acik_' + CM.veri.esitleDbAd();
      if (a) g.localStorage.setItem(k, '1'); else g.localStorage.removeItem(k);
    } catch (e) { /* yok say */ }
  }
  function yay(kod, sorun) {
    durumBilgi.kod = kod; durumBilgi.sorun = sorun || null;
    try { CM.olay.yay('esitle-durum', E.durum()); } catch (e) { /* yok say */ }
  }
  E.durum = function () { return { acik: durumBilgi.acik, kod: durumBilgi.kod, son: durumBilgi.son, sorun: durumBilgi.sorun, calisiyor: calisiyor }; };
  E.mesgul = function () { return calisiyor; };
  E.destek = !!(g.crypto && g.crypto.subtle && typeof TextEncoder !== 'undefined' && g.indexedDB && typeof g.fetch === 'function' && g.btoa);

  function yedekEkle(yerel, neden) {
    return dbGuncelle('yedekler', function (L) {
      var a = Array.isArray(L) ? L.slice() : [];
      a.push({ z: Date.now(), neden: neden, veri: yerel });
      while (a.length > YEDEK_EN) a.shift();
      return a;
    });
  }
  function kopar(d) {
    return durumYaz(Object.assign({}, d, { kopuk: true })).then(function () { bayrak(false); yay('kopuk'); return { durum: 'kopuk' }; });
  }

  function cagAl(j) { return j && typeof j.c === 'string' && j.c ? j.c : null; }       // eski sunucu çağ göndermez → null: davranış eskisi gibi
  function yeniIsaret() { return new Date().toISOString() + '|' + hexYaz(g.crypto.getRandomValues(new Uint8Array(8))); }
  /* Tek eşitleme turu (kilit içinde). sec: {zorla, gizlenme} → {durum, ...} */
  /* Bu masanın kayıtları gerçekten okundu mu? Profil seçilmediyse, tarayıcı kayıt deposunu açamadıysa ya da profil başka bir sekmede silindiyse
     bellek boştur; boş bellek "hepsi silinmiş" diye gönderilirse öbür cihazların kayıtları da silinirdi (22.12). Böyle bir sayfa hiçbir şey göndermez. */
  function kayitlarOkundu() { var V = CM.veri; return V.kalici !== false && !V.bosaltildi && !(V.kisi && V.kisi.bekliyor && V.kisi.bekliyor()); }
  /* Öbür sekmenin ekleyip eşitlediği kayıt burada bilinmiyorsa "silinmiş" sayılıp öbür cihazlardan da gidiyordu. Ortak hâl okunduktan SONRA bellek depodan tazelenir (22.12).
     Okunamazsa tur durur, sonra yeniden denenir. */
  function bellekTazele() { return CM.veri.tazele ? CM.veri.tazele().catch(function () { throw hataKodu('depo'); }) : Promise.resolve(false); }
  /* Bağ başka bir sekmede kapatıldı ya da kayıtlar silindi: bu sekmenin belleğindeki eski anahtarla artık yazılmaz. */
  function bagDuruyor() { try { return g.localStorage.getItem('cm2_esitle_acik_' + CM.veri.esitleDbAd()) === '1'; } catch (e) { return true; } }

  async function tur(sec) {
    sec = sec || {};
    var d = await durumOku();
    if (!d) { durumBilgi.acik = false; return { durum: 'kapali' }; }
    durumBilgi.acik = true;
    if (d.duraklat) return { durum: 'duraklat' };
    if (d.kopuk) return { durum: 'kopuk' };
    /* Yedek yeni yüklendi: "Geri al" süresi dolmadan hiçbir şey gönderilmez (öbür cihazın KENDİ kaydı geri alırken silinmesin, 22.12). Kullanıcı "Şimdi güncelle" derse süre biter. */
    if (d.beklet) {
      var kalan = d.beklet - Date.now();
      if (!sec.elle && kalan > 0 && kalan <= GERI_SURE) { planla(kalan + 500); return { durum: 'bekliyor' }; }
      await bekletBitir(false); d = (await durumOku()) || d;
    }
    var K = await turet(d.sir), uzakV, yok, r, deneme, uzakKaldi = null;
    r = await istek('/v1/kasa/surum', { k: K.k, t: K.t });
    if (r.d === 403) return kopar(d);
    if (r.d === 429) throw hataKodu('hiz', r.b);
    if (r.d !== 200 || !r.j) throw hataKodu('sunucu', r.b);
    yok = !!r.j.yok; uzakV = yok ? 0 : (+r.j.v || 0);
    var mektupIz = null, pcagYeni = null, zorlaOku = false, uzakC = cagAl(r.j), geri = false, geriZ = null, pcag = d.pcag || null;
    for (deneme = 0; deneme < 3; deneme++) {
      if (!kayitlarOkundu()) return { durum: 'okunmadi' };
      var taban = d.v ? await tabanOku() : null, tabanOzet = taban ? veriOzet(taban) : null, yerel = yerelTopla(), yerelOzet = veriOzet(yerel);
      if (yerelOzet !== tabanOzet) { await bellekTazele(); yerel = yerelTopla(); yerelOzet = veriOzet(yerel); }
      d = (await durumOku()) || d;
      var yerelDegisti = yerelOzet !== tabanOzet;
      if (taban && d.v && !d.katil && (yok || uzakV < d.v || (uzakC && d.cag && uzakC !== d.cag))) geri = true;   // kasa geriye gitmiş ya da yeniden kurulmuş
      var kaldiGerek = !!(d.kaldi && hashGecerli(d.kaldi.hash) && d.kaldi.z > (d.kaldiYazilan || 0) + (sec.gizlenme ? 0 : KALDI_ARALIK));
      /* Cihaza yazılamayan kayıt varken ortak hâl ilerletilmez (tabanVeDurum); o yüzden her yoklamada bütün kasa iniyordu (22.12).
         Son turdan beri ne sunucu ne bu masa değiştiyse yapılacak iş yoktur. Bayrak sıfırlanmaz: "diskteki kayıt eksik" bilgisi sayfa kapanana kadar geçerlidir. */
      if (!yok && !zorlaOku && !sec.zorla && CM.veri.yazilamadi && doluIz && doluIz.s === K.k && doluIz.v === uzakV && doluIz.c === (uzakC || null) && doluIz.ozet === yerelOzet && !(kaldiGerek && d.kaldi.z > doluIz.k)) {
        durumBilgi.son = Date.now(); return { durum: 'tamam', degisti: false };
      }
      /* d.giden: son gönderimin yanıtı gelmedi; değişiklik görünmese de gönderim bir kez daha yapılır (silme kaydı ve "kaldığın yer" unutulmasın). */
      if (!yok && !geri && !zorlaOku && uzakV === d.v && taban && !yerelDegisti && !kaldiGerek && !sec.zorla && !(d.giden && !CM.veri.yazilamadi)) {
        await dbGuncelle('durum', function (x) { return x ? Object.assign({}, x, { son: Date.now() }, uzakC ? { cag: uzakC } : {}) : undefined; });
        if (bellek && uzakC) bellek.cag = uzakC;
        durumBilgi.son = Date.now(); return { durum: 'tamam', degisti: false };
      }
      var bolumEksik = false, kendiGeri = true, uzak = null, uzakVeri = null, uzakMezar = {}, uzakZ = {};
      if (!yok && (geri || zorlaOku || uzakV !== d.v || !taban || sec.zorla)) {
        var o = await istek('/v1/kasa/oku', { k: K.k, t: K.t });
        if (o.d === 403) return kopar(d);
        if (o.d === 429) throw hataKodu('hiz', o.b);
        if (o.d !== 200 || !o.j) throw hataKodu('sunucu', o.b);
        if (o.j.yok) { yok = true; uzakV = 0; }
        else {
          uzakV = +o.j.v || 0; uzakC = cagAl(o.j) || uzakC;
          if (taban && d.v && !d.katil && (uzakV < d.v || (uzakC && d.cag && uzakC !== d.cag))) geri = true;
          try { uzak = await coz(String(o.j.veri || ''), K.anahtar); }
          catch (e) { return { durum: e && e.kod === 'surum' ? 'yeni-surum' : 'okunamadi' }; }       // HİÇBİR ŞEY yazılmaz
          if (uzak.iptal === true) return kopar(d);                            // kod yenilenmiş ya da eşitleme başka cihazdan kapatılmış
          uzakVeri = uzak.veri; uzakMezar = uzak.mezar || {};
          /* Eski sürümlü cihaz tanımadığı kayıt bölümünü pakete koymaz: yokluğu silme değildir. Paket hangi bölümleri bildiğini söylemiyorsa yerel kalır ve geri gönderilir. */
          if (taban) koleksiyonlar().nesne.forEach(function (ad) {
            if (uzakVeri[ad] === undefined && taban[ad] !== undefined && !(Array.isArray(uzak.kol) && uzak.kol.indexOf(ad) >= 0)) { uzakVeri[ad] = taban[ad]; bolumEksik = true; }
          });
          var geriKonan = [];
          if (uzak.mektupTam !== 1) (CM.veri.MEKTUP_HARIC || []).forEach(function (ad) {   // eski sürüm: mektupların yokluğu silme sayılmaz
            var R = dizi(uzakVeri[ad]).slice(), rk = anahtarla(R).map, tk = anahtarla(dizi(taban && taban[ad])).map, m = Object.assign({}, uzakMezar[ad]);
            anahtarla(dizi(yerel[ad])).sira.forEach(function (k, i) { delete m[k]; if (k in tk && !(k in rk)) { R.push(dizi(yerel[ad])[i]); geriKonan.push(ad + '/' + k); } });
            uzakVeri[ad] = R; if (uzakMezar[ad]) uzakMezar[ad] = m;
          });
          /* Eski sürümlü cihazın düşürdüğü mektup sunucuya geri konur ki yeni bağlanan cihaza da gelsin; iki cihaz karşılıklı yazıp durmasın diye aynı eksik için günde bir kez. */
          if (geriKonan.length) { mektupIz = ozet(geriKonan.sort().join('|')) + '@' + new Date().toISOString().slice(0, 10); if (d.mektupIz !== mektupIz) bolumEksik = true; }
          uzakZ = uzak.z || {}; uzakKaldi = uzak.kaldi || null;
          /* Başka bir cihaz kasanın geri gittiğini görüp birleştirmişse pakete işaret koyar: sürüm bizimkini geçmiş olsa da tabansız birleştirilir. */
          var isaret = typeof uzak.cag === 'string' && uzak.cag ? uzak.cag.slice(0, 40) : null, yeniIs = isaret && isaret !== (d.pcag || null);
          geriZ = null;
          if (yeniIs && taban && d.v && !d.katil) { pcag = isaret; kendiGeri = false; if (!geri) geriZ = isaret.split('|')[0]; geri = true; }
          else if (geri) pcag = pcagYeni || (pcagYeni = yeniIsaret());
          else if (isaret) pcag = isaret;
          else if (d.pcag && taban && !d.katil) { geri = true; kendiGeri = false; geriZ = d.pcag.split('|')[0]; }      // işareti tanımayan eski sürüm yazmış: kendi eski hâliyle ezmiş olabilir, birleştirip işareti geri koy
          /* Sunucudaki paket bu cihazın SON gönderimi, yalnız yanıtı bize ulaşmamış: ortak hâl odur. Yoksa o arada silinen kendi kaydımız "uzakta yeni" sayılıp geri geliyordu (22.12).
             giden yalnız kayıtlar diskteyken yazılır (ortakHal); ortak hâl o günden beri değiştiyse (t) kullanılmaz. */
          if (!geri && taban && d.v && !d.katil && uzak.gid && d.giden && uzak.gid === d.giden.id && d.giden.t === tabanOzet) { taban = kopya(uzakVeri); tabanOzet = veriOzet(taban); }
        }
      }
      var yerelMezar = d.mezar || {}, zY = d.zamanlar || {};
      var sonuc, birOzet;
      if (uzakVeri) {
        var girdi = { taban: taban, yerel: yerel, uzak: uzakVeri, yerelMezar: yerelMezar, uzakMezar: uzakMezar, zY: zY, zU: uzakZ, katil: !!d.katil, geri: geri, geriZ: geriZ };
        try {
          sonuc = (E._birlestir || birlestir)(girdi);
          if (sonuc.kayip.length && !geri && taban) {            // uzak, silme kuralıyla açıklanamayan bir eksik taşıyor: durup kalmak yerine yereli koruyarak birleştir
            geri = true; pcag = pcagYeni || (pcagYeni = yeniIsaret()); girdi.geri = true; girdi.geriZ = null;
            sonuc = (E._birlestir || birlestir)(girdi);
          }
          birOzet = veriOzet(sonuc.veri);
        } catch (e) { return { durum: 'okunamadi' }; }           // çözüldü ama işlenemiyor (bozuk içerik): "internet yok" denmez, hiçbir şey yazılmaz
        if (sonuc.kayip.length) return { durum: 'guvenlik', kayip: sonuc.kayip.length };
      } else { sonuc = { veri: yerel, mezar: taban && !d.katil ? silmeKaydi(taban, yerel, yerelMezar, new Date().toISOString()) : yerelMezar, z: zY, celiski: [], izinli: {}, kayip: [] }; if (geri) pcag = pcagYeni || (pcagYeni = yeniIsaret()); }
      if (birOzet === undefined) birOzet = yerelOzet;                      // uzak okunmadı: birleşik hâl yerelin kendisi
      var yerelDegisir = birOzet !== yerelOzet;
      if (yerelDegisir) {
        await yedekEkle(yerel, 'eslestirme');
        if (veriOzet(yerelTopla()) !== yerelOzet) continue;                // birleştirirken kullanıcı değişiklik yaptı: yeniden dene
        var parcalar = {};
        koleksiyonlar().hepsi.forEach(function (ad) { if (kanonVeri(sonuc.veri) && ozet(kanon(sonuc.veri[ad])) !== ozet(kanon(yerel[ad]))) parcalar[ad] = sonuc.veri[ad]; });
        var tamamYaz = await CM.veri.esitleUygula(parcalar, function (ad, v) {      // koleksiyon hâlâ birleştirmeye giren hâl mi?
          return ozet(kanon(kopya(koleksiyonlar().dizi.indexOf(ad) >= 0 ? dizi(v) : duz(v) ? v : undefined))) === ozet(kanon(yerel[ad]));
        });
        if (tamamYaz === 'yaris') continue;                                  // öbür sekme bu arada yazdı: yeni hâlle baştan birleştir
        if (tamamYaz === false) throw hataKodu('depo');
        sonOturum.yerelDegisti = true;
      }
      var uzakOzet = uzakVeri ? veriOzet(uzakVeri) : null;
      var uzakKaldiZ = uzakKaldi && uzakKaldi.z ? uzakKaldi.z : 0;
      var yazGerek = !uzakVeri || bolumEksik || (geri && kendiGeri) || birOzet !== uzakOzet || (kaldiGerek && d.kaldi.z > uzakKaldiZ) || kanon(sonuc.mezar) !== kanon(mezarHepsi(uzakMezar, new Date().toISOString())) || uzak && kanon(sonuc.z) !== kanon(uzakZ);
      if (!yazGerek) {
        await tabanVeDurum(d, sonuc, uzakV, null, uzakC, pcag);
        if (CM.veri.yazilamadi) doluIz = { s: K.k, v: uzakV, c: uzakC || null, ozet: birOzet, k: kaldiGerek ? d.kaldi.z : (doluIz && doluIz.s === K.k ? doluIz.k : 0) };
        return { durum: 'tamam', degisti: yerelDegisir, kaldi: uzakKaldi };
      }
      /* Gönderimden ÖNCE: okunan ve bu cihaza işlenen sunucu hâli ortak hâl olarak saklanır. Eskiden yalnız /yaz yanıtı gelince saklanıyordu; bağlantı o an koparsa
         gelen kayıt cihazda olup ortak hâlde olmuyor, silinince "uzakta yeni" sayılıp geri geliyordu (22.12). Yanıt gelince her zamanki gibi birleşik hâl yazılır.
         Yalnız güvenli hâlde: ortak hâl zaten var, kasa geri gitmemiş, ilk bağlanma değil ve bu cihazın bütün yazmaları diske inmiş. Biri bile eksikse eski yol (fazlalık, kayıp değil). */
      var gid = null;
      if (taban && d.v && !d.katil && !geri && !yok && !CM.veri.yazilamadi && CM.veri.yazildiMi && await CM.veri.yazildiMi()) {
        gid = hexYaz(g.crypto.getRandomValues(new Uint8Array(8)));
        gid = await ortakHal(d.sir, uzakVeri, sonuc, uzakV, uzakC, gid, uzakVeri ? uzakOzet : tabanOzet).then(function (t) { return t ? gid : null; }, function () { return null; });
      }
      var paket = paketYap(sonuc.veri, sonuc.mezar, sonuc.z, Object.assign({}, d, { pcag: pcag, gid: gid }));
      var b64 = await sifrele(paket, K.anahtar);
      if (b64.length > MAX_B64) return { durum: 'buyuk' };
      var y = await istek('/v1/kasa/yaz', { k: K.k, t: K.t, v: uzakV, veri: b64, c: uzakC && !yok ? uzakC : undefined });
      if (y.d === 403) return kopar(d);
      if (y.d === 413) return { durum: 'buyuk' };
      if (y.d === 429) throw hataKodu('hiz', y.b);
      if (y.d === 409 && y.j) { uzakV = +y.j.v || 0; uzakC = cagAl(y.j) || uzakC; yok = false; zorlaOku = true; continue; }
      if (y.d !== 200 || !y.j) throw hataKodu('sunucu', y.b);
      await tabanVeDurum(d, sonuc, +y.j.v || 0, d.kaldi ? d.kaldi.z : null, cagAl(y.j) || uzakC, pcag);
      if (CM.veri.yazilamadi) doluIz = { s: K.k, v: +y.j.v || 0, c: cagAl(y.j) || uzakC || null, ozet: birOzet, k: d.kaldi ? d.kaldi.z : 0 };
      if (mektupIz) await dbGuncelle('durum', function (x) { return x ? Object.assign({}, x, { mektupIz: mektupIz }) : undefined; });
      return { durum: 'tamam', degisti: yerelDegisir, kaldi: uzakKaldi, yazildi: true };
    }
    return { durum: 'cakisma' };
  }
  /* Yanıt beklenmeden: ortak hâl = okunan sunucu hâli (uzakVeri; okunmadıysa var olan ortak hâl kalır) ve gönderimin kimliği. Tek işlemde yazılır; "son", "katil" ve "kaldığın yer" bilgisi
     ancak gönderim başarılı olunca değişir. sir: eşitleme bu arada kapatıldıysa ya da kod yenilendiyse hiçbir şey yazılmaz. → Promise<bool> */
  function ortakHal(sir, uzakVeri, sonuc, v, cag, gid, tabanOz) {
    var yazildi = null, veri = uzakVeri ? kopya(uzakVeri) : null;
    return idb('readwrite', function (o) {
      var q = o.get('durum');
      q.onsuccess = function () {
        var x = q.result, z, k;
        if (!duz(x) || x.sir !== sir || x.kopuk || x.duraklat || x.beklet) return;
        yazildi = Object.assign({}, x, { giden: { id: gid, t: tabanOz } });
        if (veri) {
          z = Object.assign({}, sonuc.z);
          for (k in x.zamanlar || {}) if (!z[k] || x.zamanlar[k] > z[k]) z[k] = x.zamanlar[k];      // bu arada yapılan değişikliğin zamanı geri alınmaz
          yazildi.v = v; yazildi.mezar = sonuc.mezar; yazildi.zamanlar = z; if (cag) yazildi.cag = cag;
          o.put(veri, 'taban');
        }
        o.put(yazildi, 'durum');
      };
      return q;
    }).then(function () { if (yazildi && veri) bellekGuncelle(yazildi, veri); return !!yazildi; });
  }
  /* Başarılı tur: taban = birleşik hâl, v, zamanlar, mezar kaydedilir. */
  async function tabanVeDurum(d, sonuc, v, kaldiYazilan, cag, pcag) {
    /* Cihazda yer yokken kayıt yalnız bellekte durur; gönderilir ama ortak hâle yazılmaz. Yoksa sayfa yenilenince burada bulunamayan kayıt "silindi" sayılıp öbür cihazdan da gidiyordu. */
    if (CM.veri.yazilamadi) { durumBilgi.son = Date.now(); return null; }
    await dbYaz('taban', kopya(sonuc.veri));
    var yeni = await dbGuncelle('durum', function (x) {
      if (!x) return undefined;
      var n = Object.assign({}, x, { v: v, son: Date.now(), katil: false, zamanlar: sonuc.z, mezar: sonuc.mezar });
      delete n.giden;                                                          // yanıt geldi: ortak hâl artık birleşik hâlin kendisi
      if (kaldiYazilan) n.kaldiYazilan = kaldiYazilan;
      if (cag) n.cag = cag;
      if (pcag) n.pcag = pcag;
      return n;
    });
    durumBilgi.son = Date.now();
    var dd = await durumOku();
    if (dd) bellekGuncelle(dd, sonuc.veri);
    return yeni;
  }
  function bellekGuncelle(d, tabanVeri) {
    bellek = { sir: d.sir, v: d.v || 0, cag: d.cag || null, pcag: d.pcag || null, tabanOzet: tabanVeri ? veriOzet(tabanVeri) : null, mezar: d.mezar || {}, z: d.zamanlar || {}, kaldi: d.kaldi || null, cid: d.cid, kopuk: !!d.kopuk, duraklat: !!d.duraklat, eskiSir: Array.isArray(d.eskiSir) && d.eskiSir.length ? d.eskiSir.length : 0 };
  }

  /* Elle (kullanıcı "Şimdi eşitle" dedi ya da başka bir işlem açıkça istedi) çağrı, o an arka planda kendiliğinden eşitleme sürüyorsa
     "meşgul" diye geri dönmez: o bitene kadar bekler (en çok 30 sn), sonra kendi turunu yapar (13.12: 5 sn'lik arka plan sorusuyla çakışmasın). */
  function bosalinca() {
    if (!calisiyor) return Promise.resolve();
    var bas = Date.now();
    return new Promise(function (coz) { (function bak() { if (!calisiyor || Date.now() - bas > 30000) coz(); else setTimeout(bak, 60); })(); });
  }
  function kilitli(fn, sec) {
    if (calisiyor && sec && sec.elle) return bosalinca().then(function () { return calisiyor ? { durum: 'mesgul' } : kilitli(fn, Object.assign({}, sec, { elle: false, bekle: true })); });
    if (calisiyor) return Promise.resolve({ durum: 'mesgul' });
    calisiyor = true;
    var bit = function () { calisiyor = false; };
    function is() { return fn(); }
    var p;
    try {
      if (g.navigator && g.navigator.locks && g.navigator.locks.request) {
        p = g.navigator.locks.request('kahyon-esitle-' + CM.veri.esitleDbAd(), { ifAvailable: !(sec && sec.bekle) }, function (k) { return k ? is() : { durum: 'mesgul' }; });
      } else p = is();
    } catch (e) { p = Promise.reject(e); }
    return Promise.resolve(p).then(function (x) { bit(); return x; }, function (e) { bit(); throw e; });
  }
  /* Dış kapı: hataları durum koduna çevirir, bekleme/geri çekilme uygular. */
  function esitle(sec) {
    sec = sec || {};
    if (!E.destek) return Promise.resolve({ durum: 'destek' });
    if (!sec.elle && Date.now() < izinZaman) return Promise.resolve({ durum: 'bekle' });
    if (!sec.elle && CM.bakimda) return Promise.resolve({ durum: 'bekle' });   // bakım ekranı açıkken (bakim.js) istek gitmez, geri çekilme de birikmez
    if (!sec.elle && g.navigator && g.navigator.onLine === false) { yay('cevrimdisi'); return Promise.resolve({ durum: 'cevrimdisi' }); }
    if (durumBilgi.acik && !kayitlarOkundu()) { yay('okunmadi'); return Promise.resolve({ durum: 'okunmadi' }); }
    yay('esitleniyor');
    sonOturum = {};
    return kilitli(function () { return tur(sec); }, sec).then(function (s) {
      hataSay = 0; izinZaman = 0;
      if ((s.durum === 'tamam' || s.durum === 'kopuk') && bellek && bellek.eskiSir) eskiKodlariKapat();   // yenilenmiş ama kapatılamamış eski kod: bu cihazın bağı kopsa da kapanana dek denenir
      if (s.durum === 'tamam') { durumBilgi.acik = true; yay('esitlendi'); sonrasi(s); }
      else if (s.durum === 'mesgul' || s.durum === 'okunmadi') yay(durumBilgi.kod === 'esitleniyor' ? 'esitlendi' : durumBilgi.kod);
      else if (s.durum === 'kapali') yay('kapali');
      else yay(s.durum, s);
      return s;
    }, function (e) {
      hataSay++;
      var ustel = Math.min(3600, 15 * Math.pow(2, hataSay)), bekle = e && e.bekle ? (hataSay <= 3 ? e.bekle : Math.max(e.bekle, ustel)) : ustel;   // sunucu süre söylediyse (Retry-After) ona uyulur
      if (e && e.bekle) bekle *= 1 + Math.random() / 2;                        // aynı okulun cihazları aynı anda dönmesin
      izinZaman = Date.now() + bekle * 1000;
      var kod = e && e.kod === 'hiz' ? 'bekliyor' : ((g.navigator && g.navigator.onLine === false) || !(e && e.kod) ? 'cevrimdisi' : 'bekliyor');
      yay(kod);
      return { durum: kod, hata: e && e.kod };
    });
  }
  E.esitle = function (sec) { return esitle(Object.assign({ elle: true }, sec || {})); };

  /* Birleştirmeden sonra: ekranı yenile, "kaldığın yer" önerisini göster. */
  function sonrasi(s) {
    try {
      if (sonOturum.yerelDegisti && CM.ekran && CM.ekran.yenile && CM.ui && !CM.ui.pencereAcik()) {
        var a = g.document && g.document.activeElement, yaziyor = (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || (CM.yarimYazi && CM.yarimYazi());
        if (!yaziyor) CM.ekran.yenile();
      }
    } catch (e) { /* yok say */ }
    if (s.kaldi) oneriDene(s.kaldi);
  }

  /* ------------------------------------------------------------------ kaldığın yer ------------------------------------------------------------------ */
  var oneriAcik = false, YARIM_EKRAN = ['odak', 'video', 'kagit', 'cikmis'];
  var acikHafiza = {};
  function oneriDene(uk) {
    if (oneriAcik || !uk || !hashGecerli(uk.hash) || !uk.z) return;
    durumOku().then(function (d) {
      if (!d || (uk.cid && uk.cid === d.cid)) return;
      var yerelZ = d.kaldi && d.kaldi.z ? d.kaldi.z : 0;
      if (uk.z <= yerelZ || uk.z <= (d.goruldu || 0)) return;
      if (!CM.ekran || !CM.ekran.var) return;
      var m = /^#\/([a-z0-9]+)/.exec(uk.hash);
      if (!m || !CM.ekran.var(m[1])) return;
      /* Yalnız gerçekten yarım kalan bir iş varsa önerilir (13.12): diğer cihazda odak sayacı ya da
         yarım video/alıştırma/kâğıt masa ekranı, son 30 dk içinde. Notlar, Bugün, Ayarlar gibi ekranlar için öneri çıkmaz. */
      var odakVar = uk.odak && typeof uk.odak === 'object';
      if (!odakVar && YARIM_EKRAN.indexOf(m[1]) < 0) return;
      if (Date.now() - uk.z > 30 * 60000) return;
      if (g.location.hash === uk.hash) return;
      (E._oneriGoster || oneriGoster)(uk, d);
    });
  }
  var KONUM_EK = { telefon: 'Telefonunda', tablet: 'Tabletinde', bilgisayar: 'Bilgisayarında' };
  function oneriGoster(uk, d) {
    if (!g.document || !CM.ui) return;
    oneriAcik = true;
    var ad = String(uk.ekran || ekranAd(uk.hash) || '').slice(0, 40), cihaz = KONUM_EK[uk.cihaz] || 'Başka cihazında';
    var odakVar = uk.odak && typeof uk.odak === 'object' && !(d && CM.veri.al('sayac', null));
    var metin = cihaz + (ad ? ' ' + ad + ' ekranında' : '') + ' kaldın.' + (odakVar ? ' Orada ' + (uk.odak.t0 ? 'sürüyor' : 'duraklatılmış') + ' bir odak sayacın da var.' : '') + ' Oradan devam et?';
    var kap = g.document.getElementById('cmOneri');
    if (kap && kap.parentNode) kap.parentNode.removeChild(kap);
    kap = CM.ui.el('div', { id: 'cmOneri', class: 'serit-kap', role: 'status', 'aria-live': 'polite' });
    function kapat() { oneriAcik = false; if (kap.parentNode) kap.parentNode.removeChild(kap); dbGuncelle('durum', function (x) { return x ? Object.assign({}, x, { goruldu: uk.z }) : undefined; }); }
    var devam = CM.ui.el('button', { type: 'button', class: 'dugme ana', onclick: function () {
      kapat();
      if (odakVar) { try { CM.veri.koy('sayac', uk.odak); } catch (e) { /* yok say */ } }
      g.location.hash = uk.hash;
    } }, 'Devam et');
    var kal = CM.ui.el('button', { type: 'button', class: 'dugme sade', onclick: kapat }, 'Burada kal');
    kap.appendChild(CM.ui.el('div', { class: 'serit' }, CM.ui.el('span', { class: 'serit-metin' }, metin), devam, kal));
    g.document.body.appendChild(kap);
  }
  function kaldiKaydet() {
    if (!durumBilgi.acik) return;
    var h = g.location.hash || '';
    if (!hashGecerli(h)) return;
    var sayac = CM.veri.al('sayac', null);
    dbGuncelle('durum', function (x) {
      if (!x) return undefined;
      return Object.assign({}, x, { kaldi: { z: Date.now(), hash: h, ekran: ekranAd(h), cihaz: cihazEtiketi(), odak: sayac && typeof sayac.ilk === 'number' ? sayac : null } });
    }).then(function () { return durumOku(); }).then(function (d) { if (d) bellekGuncelle(d, null); if (bellek) bellek.tabanOzet = bellek.tabanOzet; }).catch(function () { /* yok say */ });
    planla(KALDI_ARALIK + 1000);
  }

  /* ------------------------------------------------------------------ tetikleyiciler ------------------------------------------------------------------ */
  function planla(ms) {
    if (!durumBilgi.acik) return;
    clearTimeout(planZaman);
    planZaman = setTimeout(function () { esitle({}); }, ms);
  }
  function degisiklikGeldi(ad, b) {
    if (!durumBilgi.acik || !ad) return;
    if (ad === '*' && b && b.dis && bellek) bellek.tabanOzet = null;
    if (b && (b.dis || b.esitle)) return;
    if (ad === 'sayac') { kaldiKaydet(); return; }
    if (ad === '*' || DISLA.indexOf(ad) >= 0) return;
    var simdi = new Date().toISOString();
    if (!kayitlarOkundu()) return;                                             // saklanmayan değişiklik "en son yazan" sayılıp öbür cihazdakini ezmesin
    dbGuncelle('durum', function (x) { if (!x) return undefined; var z = Object.assign({}, x.zamanlar || {}); z[ad] = simdi; return Object.assign({}, x, { zamanlar: z }); }).catch(function () { /* yok say */ });
    if (bellek) { bellek.z = Object.assign({}, bellek.z); bellek.z[ad] = simdi; }
    if (!(bellek && (bellek.kopuk || bellek.duraklat))) yay(durumBilgi.kod === 'kapali' ? 'kapali' : 'bekliyor');   // duraklatılmış ya da bağı kopmuş cihaz "sırada bekliyor" demez (Bugün'deki kayıt satırı)
    if (g.document) planla(1500);                   // değişiklik 1,5 sn'de gider (13.12: "eşitleye basmayalım"; art arda yazımlar tek gönderimde toplanır)
  }
  /* Sayfa gizlenirken/kapanırken: bekleyen değişiklik varsa sürüm kontrollü hızlı yazma (keepalive). Tarayıcı keepalive isteğinde en çok 64 KB taşır; kaydı büyük masada (1.1)
     aynı yazma sıradan istekle bir kez denenir: başka uygulamaya geçen telefonda sayfa birkaç saniye daha çalışır, değişiklik gider. Sayfa gerçekten kapandıysa istek yarım
     kalır, sunucu yarım isteği almaz ve değişiklik bir sonraki açılışta gider. */
  var buyukGiden = '';
  function hizliYaz() {
    if (!kayitlarOkundu() || !bagDuruyor()) return;
    if (!bellek || bellek.kopuk || bellek.duraklat || calisiyor || !durumBilgi.acik || !bellek.tabanOzet) return;
    try {
      var yerel = yerelTopla();
      if (veriOzet(yerel) === bellek.tabanOzet) return;
      var b = bellek;
      turet(b.sir).then(function (K) {
        var d = { kaldi: b.kaldi, cid: b.cid, pcag: b.pcag };
        return sifrele(paketYap(yerel, b.mezar, b.z, d), K.anahtar).then(function (b64) {
          var buyuk = b64.length > HIZLI_B64, iz = b.v + ':' + veriOzet(yerel);
          if (buyuk && (b64.length > MAX_B64 || iz === buyukGiden)) return;      // visibilitychange ile pagehide art arda gelir: büyük kayıt iki kez gönderilmez
          if (buyuk) buyukGiden = iz;
          return istek('/v1/kasa/yaz', { k: K.k, t: K.t, v: b.v, veri: b64, c: b.cag || undefined }, buyuk ? undefined : { keepalive: true });
        });
      }).catch(function () { /* yok say: bir sonraki açılış yeniden dener */ });
    } catch (e) { /* yok say */ }
  }
  E._hizliYaz = hizliYaz;

  function baslat() {
    if (baslatildi || !E.destek) return Promise.resolve();
    baslatildi = true;
    return durumOku().then(function (d) {
      if (d) { bayrak(!d.kopuk); durumBilgi.acik = true; durumBilgi.son = d.son || 0; bellekGuncelle(d, null); tabanOku().then(function (t) { if (t && bellek) bellek.tabanOzet = veriOzet(t); }); }
      CM.veri.dinle(degisiklikGeldi);
      if (g.document) {
        g.document.addEventListener('visibilitychange', function () {
          if (g.document.hidden) hizliYaz(); else if (durumBilgi.acik) planla(1500);
        });
        g.addEventListener('pagehide', hizliYaz);
        g.addEventListener('focus', function () { if (durumBilgi.acik) planla(800); });
        ['pointerdown', 'keydown'].forEach(function (o) { g.addEventListener(o, function () { sonEtkilesim = Date.now(); }, { passive: true }); });
        g.addEventListener('online', function () { izinZaman = 0; planla(1500); });
        g.addEventListener('hashchange', function () { setTimeout(kaldiKaydet, 800); });
      }
      /* Kendiliğinden eşitleme: masa açık ve etkinse 5 sn'de bir sunucuya yalnız "yeni bir şey var mı?" diye
         küçük sürüm sorusu (/surum, birkaç bayt) gider; değişiklik varsa alınır. Açık ama boşta (10 dk dokunulmadı, sayaç/video yok): 30 sn. Sekme gizliyken hiç sormaz
         (görünür olunca hemen sorar). */
      aralikZaman = setInterval(function () {
        if (!durumBilgi.acik || calisiyor || !g.document || g.document.hidden) return;   // yalnız gerçek sayfada (denemelerde sayfa yok)
        var simdi = Date.now(), sy = CM.veri.al('sayac', null);
        /* Etkin: son 10 dk'da dokunuldu, odak sayacı çalışıyor ya da son 1 dk'da video oynadı (okuyan/izleyen öğrenci dokunmak zorunda değil). */
        var aktif = simdi - sonEtkilesim < 10 * 60000 || !!(sy && sy.t0) || simdi - (CM.videoOynuyorZaman || 0) < 60000;
        if (simdi - sonSoru < (aktif ? CANLI_ARALIK : SAKIN_ARALIK)) return;
        sonSoru = simdi; esitle({});
      }, 1000);
      if (d) esitle({ ilk: true });
    });
  }

  /* ------------------------------------------------------------------ açma / bağlanma / kapama ------------------------------------------------------------------ */
  function yeniSir() { return g.crypto.getRandomValues(new Uint8Array(16)); }
  function yeniCid() { return hexYaz(g.crypto.getRandomValues(new Uint8Array(6))); }

  /* Eşitlemeyi aç: yeni sır, ilk yükleme. → {durum:'tamam', kod} | {durum:hata} */
  E.ac = async function (onay) {
    if (!E.destek) return { durum: 'destek' };
    if (!kayitlarOkundu()) return { durum: 'okunmadi' };
    if (await durumOku()) return { durum: 'zaten' };
    var sir = yeniSir(), hex = hexYaz(sir);
    var d = { s: 1, sir: hex, v: 0, cid: yeniCid(), onay: onay || null, zamanlar: {}, mezar: {}, son: 0, kopuk: false };
    var listeGeri = cihazYeniBag();
    await durumYaz(d);
    var s = await esitle({ elle: true, zorla: true });
    if (s.durum !== 'tamam') { await dbSilTum(); durumBilgi.acik = false; yay('kapali'); listeGeri(); return s; }
    durumBilgi.acik = true; bayrak(true); baslat();
    return { durum: 'tamam', kod: kodYap(sir) };
  };
  /* Bağlı cihazlar listesi (cihazlar.js): yeni bir kasaya geçerken liste yalnız bu cihaza iner; eski bağdan kalan satırlar öbür cihazda
     yanlış "yeni cihaz bağlandı" kartı çıkarmasın. Dönen işlev, bağlantı kurulamazsa eski listeyi geri koyar. */
  function cihazYeniBag() { return CM.cihazlar && CM.cihazlar.yeniBag ? CM.cihazlar.yeniBag() : function () { }; }

  /* 18 yaş bilgisi (profil kaydından) → 'evet' | 'hayir' | 'belirsiz' (yaş yazılmamış; sınav da yazılmamış ya da yetişkin sınavı: kutu çıkmaz, tek satır yazar). */
  var YETISKIN_SINAV = /^(kpss|ags|ales|dgs|yds)/;
  /* "Küçüğüm"den çıkalı 30 gün olmadıysa beklemenin son günü. "Belirtmek istemiyorum"a geçmek de çıkmaktır: yetişkin sınavına hazırlanan için bekleme orada da sürer (2 Ocak 2027; önceden kutu hiç çıkmıyordu). */
  function bekleyen(p) {
    p = duz(p) ? p : {};
    var q = p.on8Alti === false ? p : p.on8Alti !== true && YETISKIN_SINAV.test(String(p.program || '')) ? Object.assign({}, p, { on8Alti: false }) : null;
    return q && CM.yasBekler ? CM.yasBekler(q) : null;
  }
  function veliGerek(p) {
    p = duz(p) ? p : {};
    if (p.on8Alti === false) return CM.kucukMu && CM.kucukMu(p) ? 'evet' : 'hayir';      // LGS ve "küçüğüm"den yeni dönen: ortak yaş kuralı (veri.js)
    if (p.on8Alti === true) return 'evet';
    var program = String(p.program || '');
    if (!program) return 'belirsiz';
    return YETISKIN_SINAV.test(program) ? (bekleyen(p) ? 'evet' : 'belirsiz') : 'evet';
  }
  /* "Küçüğüm"den yeni dönen: veli kutusu iki seçenekli olur, altında hangi güne kadar sorulacağı yazar (1.1). profiller: 'evet' diyenlerin hepsi böyleyse en geç gün, biri bile küçükse null. */
  function yeniDonen(profiller) {
    var L = profiller.filter(function (p) { return veliGerek(p) === 'evet'; }).map(bekleyen);
    return L.length && L.every(Boolean) ? L.sort().pop() : null;
  }
  function kutuSoz(gun) { return (gun ? '18 yaşından büyüğüm ya da velim' : 'Velim') + ' cihazlarımı bağladığımı biliyor.'; }
  function yasNot(gun) { return gun ? CM.ui.el('p', { class: 'ikincil' }, 'Yaş bilgini yeni değiştirdin; bu soruyu ' + CM.ui.tarih.trTarih(gun, { yil: true }) + ' gününe kadar soracağız.') : null; }
  /* Katılma ekranındaki veli satırı: iki profilin SIKI olanı geçerlidir. Yalnız pakete bakılsaydı, başkasının koduna katılan çocuğun ekranında
     satırın çıkıp çıkmayacağına kodun sahibi karar verirdi (22.12). Bu cihaz boşsa (yeni telefon) yalnız paket belirler: masasını getiren yetişkin takılmaz. */
  function katilVeli(paketProfil) {
    var burada = veliGerek(CM.veri.al('profil', {})), orada = veliGerek(paketProfil);
    if (burada === 'evet' || orada === 'evet') return 'evet';
    return orada === 'belirsiz' || (burada === 'belirsiz' && kayitVar()) ? 'belirsiz' : 'hayir';
  }
  function kayitVar() { var s = yerelTopla(); return koleksiyonlar().dizi.some(function (ad) { return s[ad].length > 0; }); }

  /* Bir masaya en çok 6 cihaz bağlanır (23.12). Yalnız son 30 günde açılanlar sayılır: eski telefonlar listeyi doldurup kurtarma kodunu işe yaramaz kılmasın.
     Sınır yeni bağlanana uygulanır; önceden bağlı cihazların hiçbiri düşmez. Listeye kendini yazmayan bir cihaz sayılamaz; onu Bugün'deki kart söyler (cihazlar.js). */
  var CIHAZ_EN = 6, CIHAZ_ACIK = 30 * 86400000;
  function cihazDolu(cz) {                                                  // cz: gelinen masanın listesi · verilmezse bu masanınki (veren cihaz)
    var CH = CM.cihazlar, ben = CH && CH.kimlik ? CH.kimlik() : null, sinir = Date.now() - CIHAZ_ACIK;
    if (cz === undefined) return !!(CH && CH.liste) && CH.liste().filter(function (c) { return c.bu || c.son > sinir; }).length >= CIHAZ_EN;
    cz = duz(cz) ? cz : {};
    if (ben && duz(cz[ben]) && cz[ben].son !== 0) return false;             // bu cihaz zaten listede: yeniden bağlanıyor
    return Object.keys(cz).filter(function (k) { return duz(cz[k]) && +cz[k].son > sinir; }).length >= CIHAZ_EN;
  }

  /* Kodun kasasını okur; bu cihaza HİÇBİR ŞEY yazmaz. → {durum:'tamam', paket} | {durum: 'destek'|'kod'|'zaten'|'yok'|'ag'|'okunamadi'|'yeni-surum'|'dolu', neden?, ayrinti?}
     ayrinti ('yogun' | 'sunucu'): internet var ama sunucu almadı; ekrandaki söz buna göre seçilir. */
  async function katilOku(kodMetin) {
    if (!E.destek) return { durum: 'destek' };
    var c = kodCoz(kodMetin);
    if (c.hata) return { durum: 'kod', neden: c.hata };
    if (!kayitlarOkundu()) return { durum: 'okunmadi' };
    if (await durumOku()) return { durum: 'zaten' };
    var K = await turet(c.sir), r, paket;
    try { r = await istek('/v1/kasa/oku', { k: K.k, t: K.t }); } catch (e) { return { durum: 'ag' }; }
    if (r.d === 403) return { durum: 'yok' };
    if (r.d === 429) return { durum: 'ag', ayrinti: 'yogun' };
    if (r.d !== 200 || !r.j) return { durum: 'ag', ayrinti: 'sunucu' };
    if (r.j.yok) return { durum: 'yok' };
    try { paket = await coz(String(r.j.veri || ''), K.anahtar); } catch (e) { return { durum: e && e.kod === 'surum' ? 'yeni-surum' : 'okunamadi' }; }
    if (paket.iptal === true || paket.tur === 'esles') return { durum: 'yok' };
    if (cihazDolu(duz(paket.veri) ? paket.veri.cihazlar : null)) return { durum: 'dolu' };
    return { durum: 'tamam', paket: paket, v: +r.j.v || 0 };
  }
  /* Katılma ekranının bilgisi. Yalnız okur. → {durum:'tamam', ad, cihazlar:[{tur}], veliGerek} | katilOku hataları
     Son başarılı önizleme bellekte kısa süre hatırlanır: E.katil aynı kod için bütün kasayı ikinci kez indirmez (yavaş hat), yalnız "hâlâ aynı mı" diye sorar;
     arada bir şey yazıldıysa (kod yenilenmiş ya da kapatılmış olabilir) kasayı yeniden okur. */
  var sonOniz = null, ONIZ_TAZE = 10 * 60000;
  E.katilOnizle = async function (kodMetin) {
    sonOniz = null;
    var x = await katilOku(kodMetin);
    if (x.durum !== 'tamam') return x;
    var v = x.paket.veri, cz = duz(v.cihazlar) ? v.cihazlar : {}, pr = duz(v.profil) ? v.profil : {};
    var ad = String(x.paket.profilAdi || pr.takmaAd || '').replace(/\s+/g, ' ').trim();
    sonOniz = { sir: hexYaz(kodCoz(kodMetin).sir), z: Date.now(), v: x.v };
    return {
      durum: 'tamam', ad: ad.length > 40 ? ad.slice(0, 39) + '…' : ad, veliGerek: katilVeli(pr), yasGun: yeniDonen([CM.veri.al('profil', {}), pr]),
      cihazlar: Object.keys(cz).filter(function (k) { return duz(cz[k]) && cz[k].son !== 0; }).map(function (k) { return { tur: String(cz[k].tur || '') }; })
    };
  };
  async function katilHalaAyni(sir, v, kodMetin) {
    if (await durumOku()) return { durum: 'zaten' };
    var K = await turet(sir), r;
    try { r = await istek('/v1/kasa/surum', { k: K.k, t: K.t }); } catch (e) { return { durum: 'ag' }; }
    if (r.d === 403) return { durum: 'yok' };
    if (r.d === 429) return { durum: 'ag', ayrinti: 'yogun' };
    if (r.d !== 200 || !r.j) return { durum: 'ag', ayrinti: 'sunucu' };
    if (r.j.yok) return { durum: 'yok' };
    return +r.j.v === v ? { durum: 'tamam' } : katilOku(kodMetin);
  }
  /* Koda göre bağlan. Önce yalnız doğrular (hiçbir şey yazılmaz); sonra birleştirir.
     onay: ekranda işaretlenen kutular ({kendi, veli} ya da geçici kod yolunda {yol:'esles', veli}); tarihle birlikte yalnız bu cihazdaki durum kaydına yazılır. */
  E.katil = async function (kodMetin, onay) {
    var c = kodCoz(kodMetin), hex = c.hata ? null : hexYaz(c.sir), b;
    if (hex && sonOniz && sonOniz.sir === hex && Date.now() - sonOniz.z < ONIZ_TAZE) b = await katilHalaAyni(c.sir, sonOniz.v, kodMetin);
    else b = await katilOku(kodMetin);
    sonOniz = null;
    if (b.durum !== 'tamam') return b;
    var listeGeri = cihazYeniBag();
    await durumYaz({ s: 1, sir: hex, v: 0, cid: yeniCid(), onay: onay ? Object.assign({ tarih: new Date().toISOString().slice(0, 10) }, onay) : null, zamanlar: {}, mezar: {}, son: 0, kopuk: false, katil: true });
    var s = await esitle({ elle: true, zorla: true });
    if (s.durum !== 'tamam') { await dbSilTum(); durumBilgi.acik = false; yay('kapali'); listeGeri(); return s.durum === 'kopuk' ? { durum: 'yok' } : s; }
    if (CM.cihazlar && CM.cihazlar.katildi) CM.cihazlar.katildi();          // katıldığın masanın cihazları ekranda yazıyordu; bunlar "yeni cihaz" sayılmaz
    durumBilgi.acik = true; bayrak(true); baslat();
    return { durum: 'tamam' };
  };

  /* ------------------------------------------------------------------ öbür cihazdan bağla (geçici kasa) ------------------------------------------------------------------ */
  var ESLES_ARALIK = 2000, ESLES_SURE = 5 * 60000, eslesKullanilan = {};
  function eslesPaketGecerli(p) { return !!p && p.tur === 'esles' && typeof p.sir === 'string' && /^[0-9a-f]{32}$/.test(p.sir); }
  function kasaSil(K) { try { return istek('/v1/kasa/sil', { k: K.k, t: K.t }).then(function () { return true; }, function () { return false; }); } catch (e) { return Promise.resolve(false); } }
  /* Geçici sırdan türetir; asıl kasanın türetme önbelleğine dokunmaz. */
  function turetGecici(sir) { var o = turetOnbellek, soz = turet(sir); turetOnbellek = o; return soz; }
  function uyu(ms) { return new Promise(function (c) { setTimeout(c, ms); }); }

  /* ALAN (yeni) cihaz: geçici kod üretir, geçici kasayı aralıklarla okur. Paket gelince kasayı siler ve gerçek sırla katılır.
     sec: {bildir(kod), veli: bekleyen cihazda "Velim biliyor" işaretlendiyse true, paket(bilgi)} ; kod: 'bekleniyor' | 'ag' | 'geliyor'.  (aralik, sure yalnız denemeler için)
     paket (1.1): veren onay verdikten SONRA, bu cihaza hiçbir şey yazılmadan önce bir kez çağrılır ({kod, ad, kilit, veli}); Promise<{veli}|null>, null → vazgeçildi.
     → {kod, bitis, bitti: Promise<{durum, ad, kilit}>, iptal()} ; durum: E.katil sonuçları | 'sure' | 'iptal' | 'okunamadi' | 'zaten' | 'destek' | 'sunucu'
     Geçici sır yalnız bu kapanımda (bellekte) durur; bittiğinde/iptalde bırakılır. Kod tek kullanımlıktır: ilk paketten sonra okuma durur. */
  E.eslesBekle = function (sec) {
    sec = sec || {};
    if (!E.destek) return { kod: null, bitis: 0, bitti: Promise.resolve({ durum: 'destek' }), iptal: function () { } };
    var aralik = sec.aralik || ESLES_ARALIK, sure = sec.sure || ESLES_SURE, bildir = typeof sec.bildir === 'function' ? sec.bildir : function () { };
    var onay = sec.veli === true ? { yol: 'esles', veli: true } : { yol: 'esles' };
    var sir = yeniSir(), kod = kodYap(sir), bitis = Date.now() + sure, bitti = false, zaman = null, K = null, cozumle;
    var soz = new Promise(function (c) { cozumle = c; });
    function son(s, sil) {
      if (bitti) return;
      bitti = true; clearTimeout(zaman);
      var k = K; sir = null; K = null;
      if (sil && k) kasaSil(k);                                             // öbür cihaz tam o sırada yazdıysa geride kalmasın
      cozumle(s);
    }
    async function bak() {
      if (bitti) return;
      if (Date.now() >= bitis) { son({ durum: 'sure' }, true); return; }
      var k = K, r = null, bekle = aralik;
      try { r = await istek('/v1/kasa/oku', { k: k.k, t: k.t }); } catch (e) { r = null; }
      if (bitti) { if (r && r.d === 200 && r.j && !r.j.yok) kasaSil(k); return; }
      if (!r) bildir('ag');
      else if (r.d === 429) { bekle = aralik * 4; bildir('bekleniyor'); }
      else if (r.d === 200 && r.j && !r.j.yok) {
        var p = null;
        try { p = await coz(String(r.j.veri || ''), k.anahtar); } catch (e) { p = null; }
        if (bitti) { kasaSil(k); return; }
        bitti = true; clearTimeout(zaman); sir = null; K = null;            // kod tükendi: bundan sonra bu kodla hiçbir şey okunmaz
        await kasaSil(k);
        if (!eslesPaketGecerli(p)) { cozumle({ durum: 'okunamadi' }); return; }
        /* Veli ve öğretmen kayıtları ayrı kasadadır (esitlerol.js). sec.rol: 'ilk' (ilk ekran: rol gelen paketten anlaşılır) | 'veli' | 'ogretmen' (o sayfa) | yok (öğrenci masası).
           Yanlış yerde okutulan kod hiçbir kaydı değiştirmez. */
        if (p.rol || (sec.rol && sec.rol !== 'ilk')) {
          if (!p.rol || !sec.rol || !CM.esitleRol || !CM.esitleRol.gelen) { cozumle({ durum: 'baska-rol', rol: p.rol || 'masa' }); return; }
          bildir('geliyor'); cozumle(await CM.esitleRol.gelen(p)); return;
        }
        bildir('geliyor');
        /* Katılma ekranı burada bilerek yok: onayı ve şifreyi veren cihaz az önce aldı (verAkisi); veli bilgisi bu pencereden önce alındı (getirDevam). */
        var gercek = kodYap(hexBayt(p.sir)), s, pk = { kod: gercek, ad: typeof p.ad === 'string' ? p.ad.slice(0, 40) : '', kilit: duz(p.kilit) ? p.kilit : null, veli: p.veli === true }, ek = {};
        if (typeof sec.paket === 'function') { ek = await sec.paket(pk); if (!ek) { cozumle({ durum: 'iptal' }); return; } }
        if (pk.veli || ek.veli === true) onay = Object.assign({}, onay, { veli: true });
        s = await E.katil(gercek, onay);
        if (s.durum === 'ag') { await uyu(Math.min(1500, aralik)); s = await E.katil(gercek, onay); }
        p = null; gercek = null;
        cozumle(s.durum === 'tamam' ? { durum: 'tamam', ad: pk.ad, kilit: pk.kilit } : s); return;
      }
      else if (r.d === 200 && r.j) bildir('bekleniyor');
      else if (r.d === 403) { son({ durum: 'okunamadi' }, false); return; }   // bu kasa başka bir anahtarla yazılmış: bu kod kullanılamaz
      else bildir('ag');
      if (Date.now() + bekle > bitis) bekle = Math.max(0, bitis - Date.now());
      zaman = setTimeout(basla, bekle);
    }
    function basla() { bak().catch(function () { son({ durum: 'sunucu' }, true); }); }
    (sec.rol && sec.rol !== 'ilk' ? Promise.resolve(null) : durumOku()).then(function (d) {      // veli ve öğretmen sayfasında öğrenci masasının bağına bakılmaz
      if (bitti) return;
      if (d) { son({ durum: 'zaten' }, false); return; }
      return turetGecici(sir).then(function (k) { if (bitti) return; K = k; basla(); });
    }).catch(function () { son({ durum: 'sunucu' }, false); });
    return { kod: kod, bitis: bitis, bitti: soz, iptal: function () { son({ durum: 'iptal' }, true); } };
  };

  /* VEREN cihaz (eşitlemesi açık olan): gerçek sırrı, geçici koddan türetilen anahtarla şifreleyip geçici kasaya yazar.
     Geçici kasa yalnız yokken (v:0) yazılır; aynı kod ikinci kez verilemez. 5 dakika sonra kasa bu cihazdan da silinmeye çalışılır.
     Çağıran, öncesinde profil şifresini ve "kendi cihazın mı" onayını almış olmalıdır (arayüz: verAkisi).
     → {durum: 'tamam' | 'kod' | 'kapali' | 'kopuk' | 'kullanilmis' | 'dolu' | 'ag' | 'sunucu' | 'destek', belki?: true} ; belki: kod sunucuya ulaşmış olabilir (yanıt gelmedi).
     Verme, karşı cihaz kendini listeye yazmasa da BU cihazda iz bırakır (cihazlar.js › iz): Bugün'de 7 gün sorulur. İz, gönderimden önce yazılır; sunucu almadıysa silinir. */
  E.eslesVer = async function (kodMetin, sec) {
    if (!E.destek) return { durum: 'destek' };
    var c = kodCoz(kodMetin);
    if (c.hata) return { durum: 'kod', neden: c.hata };
    var d = await durumOku();
    if (!d) return { durum: 'kapali' };
    if (d.kopuk) return { durum: 'kopuk' };
    if (hexYaz(c.sir) === d.sir) return { durum: 'kullanilmis' };           // kendi kurtarma kodu: geçici kod değil
    if (cihazDolu()) return { durum: 'dolu' };
    var K = await turetGecici(c.sir), r, y, iz = null, CH = CM.cihazlar;
    if (eslesKullanilan[K.k]) return { durum: 'kullanilmis' };
    try {
      r = await istek('/v1/kasa/surum', { k: K.k, t: K.t });
      if (r.d === 403 || (r.d === 200 && r.j && !r.j.yok)) return { durum: 'kullanilmis' };   // dolu kasa: kullanılmış geçici kod ya da gerçek bir kurtarma kodu
      if (r.d !== 200 || !r.j) return { durum: r.d === 429 ? 'ag' : 'sunucu' };
      /* Ad ve şifre özeti (1.1): yeni cihaz profilini aynı ad ve aynı 4 haneli şifreyle kurar. Eski sürüm bu alanları okumaz. Paket, geçici koddan türeyen anahtarla kilitlidir. */
      var V = CM.veri, kim = V.kisi && V.kisi.kilitVer ? V.kisi.kilitVer() : null, pk = { surum: PAKET_SURUM, tur: 'esles', sir: d.sir, z: Date.now(), veri: {} };
      if (kim) { pk.ad = kim.ad; pk.kilit = kim.kilit; }
      if (sec && sec.veli === true) pk.veli = true;
      var b64 = await sifrele(pk, K.anahtar);
      if (CH && CH.iz) iz = CH.iz('ver');
      y = await istek('/v1/kasa/yaz', { k: K.k, t: K.t, v: 0, veri: b64 });
    } catch (e) { if (!iz) return { durum: 'ag' }; CH.izBitir(iz, 'belki'); return { durum: 'ag', belki: true }; }
    if (y.d !== 200 && iz) CH.izBitir(iz, y.d >= 500 ? 'belki' : 'yok');
    if (y.d === 409 || y.d === 403) return { durum: 'kullanilmis' };
    if (y.d !== 200) return y.d === 429 ? { durum: 'ag' } : { durum: 'sunucu', belki: y.d >= 500 };
    eslesKullanilan[K.k] = 1;
    setTimeout(function () { kasaSil(K); }, (sec && sec.silSure) || ESLES_SURE);
    planla(1500);                                                           // yeni cihaz gelince kayıtlar hemen birleşsin
    return { durum: 'tamam' };
  };

  E.kod = async function () { var d = await durumOku(); return d ? kodYap(hexBayt(d.sir)) : null; };
  E.acikMi = function () { return durumOku().then(function (d) { return !!d; }); };
  E.durumOku = durumOku;

  /* Kodu yenile: önce güncel hâli yükle, yeni kasaya yaz, eski kasayı kapat. → {durum, kod, eski: 'kapandi' | 'bekliyor'}
     Eski kasa bu cihazdakilerle BİRLEŞMİYORSA (başka bir cihaz onu bozmuş, sürekli yazıyor ya da daha yeni bir sürümle yazmış) → {durum, yineDe: true}: hiçbir şey
     değişmemiştir. E.yenile({yineDe: true}) birleştirmeden, bu cihazdaki kayıtlarla yeniler: "bağlantıyı kes" düğmesi, kesilecek cihazın kasayı düzgün
     bırakmasına bağlı olamaz (22.12). Önce kişiye sorulur (kodYenile): kasada olup buraya gelmemiş kayıtlar yalnız onları yazan cihazda kalır.
     Eski kasa o an kapatılamazsa (internet tam o sırada koptu) eski sır 'eskiSir' olarak durur ve kapanana dek her başarılı turda yeniden denenir:
     yabancı bir cihaz eski kodla okumayı sürdürmesin. Kilit içinde yapılır; aynı anda süren bir arka plan turu yeni kasanın sürüm bilgisini bozmasın. */
  var BIRLESMEZ = { 'yeni-surum': 1, okunamadi: 1, guvenlik: 1, cakisma: 1 };
  E.yenile = async function (sec) {
    if (!(sec && sec.yineDe)) {
      var s = await esitle({ elle: true, zorla: true });
      if (s.durum !== 'tamam') return BIRLESMEZ[s.durum] ? Object.assign({}, s, { yineDe: true }) : s;
    }
    return kilitli(yenileIc, { elle: true, bekle: true });
  };
  async function yenileIc() {
    var d = await durumOku(); if (!d) return { durum: 'kapali' };
    if (d.kopuk) return { durum: 'kopuk' };
    if (!kayitlarOkundu()) return { durum: 'okunmadi' };
    var sir = yeniSir(), yeni = await turet(sir), taban = await tabanOku();
    await bellekTazele(); var yerel = yerelTopla();
    var mezar = taban && !d.katil ? silmeKaydi(taban, yerel, d.mezar || {}, new Date().toISOString()) : d.mezar || {};   // son eşitlemeden sonra silinenler: yeniden bağlanan cihazda dirilmesin
    var paket = paketYap(yerel, mezar, d.zamanlar, Object.assign({}, d, { pcag: null })), b64 = await sifrele(paket, yeni.anahtar);
    if (b64.length > MAX_B64) return { durum: 'buyuk' };
    var y;
    try { y = await istek('/v1/kasa/yaz', { k: yeni.k, t: yeni.t, v: 0, veri: b64 }); } catch (e) { return { durum: 'ag' }; }
    if (y.d !== 200 || !y.j) return y.d === 429 ? { durum: 'ag', ayrinti: 'yogun' } : { durum: y.d === 409 ? 'cakisma' : 'sunucu' };
    await dbYaz('taban', kopya(yerel));
    await dbYaz('durum', Object.assign({}, d, { sir: hexYaz(sir), v: +y.j.v || 0, cag: cagAl(y.j), pcag: null, son: Date.now(), kopuk: false, katil: false, mezar: mezar, eskiSir: (Array.isArray(d.eskiSir) ? d.eskiSir : []).concat(d.sir) }));
    turetOnbellek = { hex: null, soz: null };
    var eski = await eskiKodlariKapat();                                     // eski kodlu cihazlar bir sonraki turda iptal işaretini görür
    var dd = await durumOku(); if (dd) bellekGuncelle(dd, yerel);
    return { durum: 'tamam', kod: kodYap(sir), eski: eski };
  }
  /* Yenilenmiş ama henüz kapatılamamış eski kodlar. → 'kapandi' (bekleyen yok) | 'bekliyor' */
  var eskiSoz = null;
  function eskiKodlariKapat() {                                              // aynı anda iki istek gelirse ikisi de aynı işin sonucunu bekler
    if (!eskiSoz) { eskiSoz = eskiKapatIc(); eskiSoz.then(function () { eskiSoz = null; }); }
    return eskiSoz;
  }
  async function eskiKapatIc() {
    var olmayan = {}, kaldi = false;
    try {
      for (;;) {                                                             // liste her adımda yeniden okunur: bu sırada yenilenen kodun eski sırrı da işe girer; biri kapanmazsa ötekiler yine denenir
        var d = await durumOku(), sirada = (d && Array.isArray(d.eskiSir) ? d.eskiSir : []).filter(function (h) { return !olmayan[h]; })[0], r;
        if (!sirada) return kaldi ? 'bekliyor' : 'kapandi';
        try { r = await kasayiIptalEt(await turetGecici(sirada), 'yenile'); } catch (e) { r = 'ag'; }
        if (r !== 'tamam') { olmayan[sirada] = 1; kaldi = true; continue; }
        await dbGuncelle('durum', (function (h) { return function (x) { return x ? Object.assign({}, x, { eskiSir: (Array.isArray(x.eskiSir) ? x.eskiSir : []).filter(function (q) { return q !== h; }) }) : undefined; }; })(sirada));
        if (bellek && bellek.eskiSir) bellek.eskiSir--;
      }
    } catch (e) { return 'bekliyor'; }
  }
  /* Bağ kalkmadan ya da kayıtlar silinmeden önce çağrılır: eski sır yalnız durum kaydındadır, o silinirse eski kasa bir daha kapatılamaz ve eski kodu bilen
     cihaz okumayı sürdürür. En çok 12 sn beklenir. → 'kapandi' (bekleyen yok) | 'bekliyor' */
  E.eskiKapat = function () { return Promise.race([eskiKodlariKapat(), uyu(12000).then(function () { return 'bekliyor'; })]); };
  /* Aynı iş, açık OLMAYAN bir profil silinirken (veri.js kisi.sil): silmeden önce bir kez denenir; en çok 8 sn, silmeyi durdurmaz. */
  E.eskiBirak = function (dbAd) {
    var is = new Promise(function (coz2) {
      var i = g.indexedDB.open(dbAd);
      i.onerror = i.onblocked = function () { coz2([]); };
      i.onsuccess = function () {
        var d = i.result, q;
        function son(L) { d.close(); coz2(L); }
        try { q = d.transaction('e').objectStore('e').get('durum'); } catch (e) { son([]); return; }      // hiç bağlanmamış profil
        q.onsuccess = function () { son(q.result && Array.isArray(q.result.eskiSir) ? q.result.eskiSir : []); };
        q.onerror = function () { son([]); };
      };
    }).then(async function (L) { for (var i = 0; i < L.length; i++) await kasayiIptalEt(await turetGecici(L[i]), 'yenile'); });
    return Promise.race([is, uyu(8000)]).catch(function () { /* yok say */ });
  };
  /* Kasanın İÇERİĞİNİ siler: yerine yalnız "iptal" işareti taşıyan küçük şifreli paket yazılır (içerik yok). Kasayı büsbütün silmek (/sil) yetmez:
     sunucu "kasa yok" ile "kasa süresi doldu"yu ayırt etmez, eski kodlu bir cihaz kasayı kendi verisiyle yeniden yazardı. İşaret, öbür cihazların
     bağını kapatır; kasa 12 ay kullanılmayınca sunucuda kendiliğinden silinir. → 'tamam' | 'ag' | 'sunucu' */
  async function kasayiIptalEt(K, neden) {
    for (var i = 0; i < 3; i++) {
      var s = await istek('/v1/kasa/surum', { k: K.k, t: K.t });
      if (s.d === 403) return 'tamam';                                      // zaten başka anahtarla: bu kod geçerli değil
      if (s.d !== 200 || !s.j) return s.d === 429 ? 'ag' : 'sunucu';
      if (s.j.yok) return 'tamam';
      var b64 = await sifrele({ surum: PAKET_SURUM, iptal: true, neden: neden, zaman: new Date().toISOString(), veri: {} }, K.anahtar);
      var y = await istek('/v1/kasa/yaz', { k: K.k, t: K.t, v: +s.j.v || 0, veri: b64 });
      if (y.d === 200 || y.d === 403) return 'tamam';
      if (y.d !== 409) return y.d === 429 ? 'ag' : 'sunucu';
    }
    return 'sunucu';
  }
  /* Kapat: sunucudaki kayıt içeriği silinir (iptal işareti kalır); cihazdaki kayıtlar kalır. Yenilenmiş kodun eski kasası kapanmadan bağ kalkmaz ('eski-kod'). */
  E.kapat = async function () {
    var d = await durumOku();
    if (!d) return { durum: 'tamam' };
    if ((await E.eskiKapat()) !== 'kapandi') return { durum: 'eski-kod' };
    if (!d.kopuk) {
      var K = await turet(d.sir), r;
      try { r = await kasayiIptalEt(K, 'kapat'); } catch (e) { return { durum: 'ag' }; }
      if (r !== 'tamam') return { durum: r };
    }
    return E.cihazdanKaldir();
  };
  /* Yalnız bu cihazdaki eşitleme durumunu (sır, taban, yedekler) siler; sunucuya dokunmaz. */
  E.cihazdanKaldir = async function () {
    clearTimeout(planZaman); await dbSilTum();
    durumBilgi.acik = false; bellek = null; turetOnbellek = { hex: null, soz: null }; bayrak(false); yay('kapali');
    return { durum: 'tamam' };
  };
  /* Geri alma süresi bitti. geri: yükleme geri alındı → yüklemeden önceki taban yerine konur. */
  async function bekletBitir(geri) {
    var t = geri ? await dbOku('tabanOnce') : null;
    if (t) await dbYaz('taban', t);
    await idb('readwrite', function (o) { o.delete('tabanOnce'); });
    await dbGuncelle('durum', function (x) { if (!x) return undefined; var n = Object.assign({}, x); delete n.beklet; return n; });
  }
  /* Yedek yükleme/geri alma: süren tur biter, yenisi başlamaz. tabanSil (yükleme): taban kayıt yazılmadan ÖNCE sıfırlanır, gönderme GERI_SURE kadar bekler.
     Değilse (geri alma): yalnız henüz hiçbir şey gönderilmemişken yapılır; gönderildiyse {gec:true} hatası verir ve hiçbir kayıt değişmez. */
  E.yuklemeIci = function (fn, tabanSil) {
    return kilitli(async function () {
      var d = await durumOku(), v, onceki = null;
      if (d && !d.kopuk && !tabanSil && !(d.beklet > Date.now())) {
        var yol = (await E.yedekler()).some(function (x) { return x.neden === 'yukleme'; }) ? 'Yüklemeden önceki hâline Ayarlar › Cihazlarım › Daha fazlası › “Önceki hâle dön” ile dönebilirsin.' : 'İstemediğin kaydı tek tek silebilirsin.';
        var g2 = new Error('Bu kayıtlar öbür cihazlarına da gitti; buradan geri alınamaz. ' + yol); g2.gec = true; throw g2;
      }
      await bellekTazele();                                                     // yedek ve "geri al" öbür sekmenin son yazdığını da bilsin
      if (d) {
        if (tabanSil) {   // değişiklik zamanları (zamanlar) DURUR: henüz gönderilmemiş yeni değişiklik öbür cihazdaki eski hâle yenilmesin
          var t = await tabanOku(), surer = d.beklet > Date.now();
          onceki = { t: t, to: await dbOku('tabanOnce'), y: await dbOku('yedekler'), b: d.beklet, oz: bellek && bellek.tabanOzet };
          try { await yedekEkle(kopya(yerelTopla()), 'yukleme'); } catch (e) { /* yer yoksa yedeksiz sürer; "Geri al" yine çalışır */ }
          /* Süre dolmadan ikinci yükleme: sunucunun bildiği son hâl hâlâ ilk yüklemeden önceki tabandır, korunur. */
          await idb('readwrite', function (o) { if (t) o.put(t, 'tabanOnce'); else if (!surer) o.delete('tabanOnce'); o.delete('taban'); });
          await dbGuncelle('durum', function (x) { return x ? Object.assign({}, x, { beklet: Date.now() + GERI_SURE }) : undefined; });
        }
        if (bellek) bellek.tabanOzet = null;
      }
      /* Hiçbir şey yazılmadıysa (yer yok, başka sekmede cevaplanmış) eşitleme de yükleme hiç olmamış gibi sürer: gönderilmemiş silmeler geri gelmesin. */
      var eskiHal = async function () {
        if (!onceki) return;
        await idb('readwrite', function (o) { [['taban', onceki.t], ['tabanOnce', onceki.to], ['yedekler', onceki.y]].forEach(function (a) { if (a[1]) o.put(a[1], a[0]); else o.delete(a[0]); }); });
        await dbGuncelle('durum', function (x) { if (!x) return undefined; var n = Object.assign({}, x); if (onceki.b) n.beklet = onceki.b; else delete n.beklet; return n; });
        if (bellek) bellek.tabanOzet = onceki.oz;
      };
      try { v = await fn(); } catch (e) { try { await eskiHal(); } catch (x) { /* yer yok: asıl ileti görünsün */ } throw e; }
      if (v === 'yazilmadi') await eskiHal();
      if (d && !tabanSil) await bekletBitir(true);
      return { deger: v };
    }, { elle: true, bekle: true }).then(function (r) { planla(1500); if (r && r.durum === 'mesgul') throw new Error('Eşitleme sürüyor; biraz sonra yeniden dene.'); return r.deger; });
  };
  /* "Geri al": yalnız yüklemenin getirdiği çıkar. taban = yükleme sonrası hâl, bir yan = şimdiki hâl, öbür yan = yükleme öncesi hâl. */
  E.yuklemeyiGeriAl = function (onceki, sonra, simdi) {
    var K = koleksiyonlar(), u = Object.assign({}, onceki), veri = {};
    K.dizi.forEach(function (a) { if (!Array.isArray(u[a])) u[a] = []; });
    var r = birlestir({ taban: sonra, yerel: simdi, uzak: u });
    Object.keys(Object.assign({}, onceki, simdi)).forEach(function (k) {
      var v = K.hepsi.indexOf(k) >= 0 ? r.veri[k] : (kanon(simdi[k]) === kanon(sonra[k]) ? onceki[k] : simdi[k]);
      if (v !== undefined) veri[k] = kopya(v);
    });
    return veri;
  };
  /* Yedekten geri yükleme sonrası: taban sıfırlanır; sonraki tur birleşim olarak çalışır (hiçbir kayıt sunucudan silinmez). */
  E.tabaniSifirla = async function () {
    if (!(await durumOku())) return;
    await idb('readwrite', function (o) { o.delete('taban'); });
    if (bellek) bellek.tabanOzet = null;
    planla(1500);
  };
  /* Dosyadan yedek yükleme: bu cihazdaki kayıtlar + yedek = BİRLEŞİM (eşitlemenin kuralı, taban yok → hiçbir kayıt silinmiş sayılmaz).
     Aynı kimlikli kayıt iki yanda farklıysa ikisi de kalır; tek değerli alanlarda (sınav, ayar, aynı konunun işareti) bu cihazdaki kalır. Bir şey yazmaz → {veri, kayip[]} */
  E.yedekleBirlestir = function (yerel, yedek) {
    var r = birlestir({ taban: null, yerel: yerel, uzak: yedek, geri: true, dosya: true }), veri = {}, k;
    for (k in r.veri) if (k in yerel || k in yedek) veri[k] = r.veri[k];
    for (k in yerel) if (!(k in veri)) veri[k] = kopya(yerel[k]);
    for (k in yedek) if (!(k in veri) && k !== 'sayac') veri[k] = kopya(yedek[k]);
    if (duz(yerel.ayarlar) && duz(yedek.ayarlar)) veri.ayarlar = Object.assign({}, kopya(yedek.ayarlar), kopya(yerel.ayarlar));
    var kayip = r.kayip.slice();
    Object.keys(IC_DIZI).forEach(function (ad) {
      IC_DIZI[ad].forEach(function (alt) {
        var var_ = anahtarla(dizi(veri[ad] && veri[ad][alt])).map;
        [yerel, yedek].forEach(function (y) { anahtarla(dizi(y[ad] && y[ad][alt])).sira.forEach(function (a) { if (!(a in var_)) kayip.push(ad + '/' + alt + '/' + a); }); });
      });
    });
    return { veri: veri, kayip: kayip };
  };
  /* Eşitlemeden önceki hâl (en çok 3 yedek). */
  E.yedekler = function () { return dbOku('yedekler').then(function (L) { return Array.isArray(L) ? L.map(function (x, i) { return { i: i, z: x.z, neden: x.neden }; }) : []; }, function () { return []; }); };
  E.yedekIndirVeri = function (i) { return dbOku('yedekler').then(function (L) { var x = Array.isArray(L) ? L[i] : null; return x ? { uygulama: 'kahyon-cm', surum: CM.SURUM, tarih: new Date(x.z).toISOString(), veri: x.veri } : null; }); };
  /* Seçilen yedeğe dön: şu anki hâl de yedeğe eklenir (dönüş geri alınabilir). Taban = dönmeden önceki hâl yapılır; böylece sonraki eşitlemede
     "yedekten sonra eklenen/silinen" kayıtlar diğer cihazlara da yansır ve cihazlar bu hâle gelir. Diğer cihazlar kendi birleştirmelerinden önce kendi yedeğini alır. */
  E.oncekineDon = async function (i) {
    var L = await dbOku('yedekler'), x = Array.isArray(L) ? L[i] : null;
    if (!x || !x.veri) return { durum: 'yok' };
    if (!kayitlarOkundu()) return { durum: 'okunmadi' };
    try { await bellekTazele(); } catch (e) { return { durum: 'depo' }; }
    var simdiki = yerelTopla();
    await yedekEkle(simdiki, 'donus');
    var parcalar = {}, K = koleksiyonlar();
    var mektup = CM.veri.MEKTUP_HARIC || ['mektuplar', 'kapsul'];
    K.hepsi.forEach(function (ad) {
      if (ad === 'cihazlar') return;                                          // bağlı cihazlar listesi çalışma kaydı değildir: eski liste geri gelirse kopmuş bir cihaz yeniden "bağlandı" görünür
      /* Eski hâl mektupsuz alınmış olabilir (22.12 öncesi): mektup ve kapsül o hâlde yoksa cihazdakine dokunulmaz. */
      if (mektup.indexOf(ad) >= 0 && !(Array.isArray(x.veri[ad]) && x.veri[ad].length) && simdiki[ad] && simdiki[ad].length) return;
      parcalar[ad] = x.veri[ad] !== undefined ? x.veri[ad] : (K.dizi.indexOf(ad) >= 0 ? [] : undefined);
    });
    var t = await CM.veri.esitleUygula(parcalar);
    if (t === false) return { durum: 'depo' };
    await dbYaz('taban', kopya(simdiki));
    if (bellek) bellek.tabanOzet = veriOzet(simdiki);
    yay('bekliyor'); planla(1500);
    return { durum: 'tamam' };
  };
  /* Yedeğin kısa özeti: "124 test, 18 not, 32 gün çalışma" */
  E.yedekOzet = function (v) {
    var say = function (a) { return Array.isArray(a) ? a.length : 0; }, p = [];
    p.push(say(v && v.testler) + '\u00a0test'); p.push(say(v && v.notlar) + '\u00a0not');
    p.push((v && duz(v.gunler) ? Object.keys(v.gunler).length : 0) + '\u00a0gün çalışma');
    return p.join(', ');
  };
  E.yedekListe = function () {
    return dbOku('yedekler').then(function (L) {
      return Array.isArray(L) ? L.map(function (x, i) { return { i: i, z: x.z, neden: x.neden, ozet: E.yedekOzet(x.veri) }; }) : [];
    }, function () { return []; });
  };
  E.surdur = async function () {
    await dbGuncelle('durum', function (d) { return d ? Object.assign({}, d, { duraklat: false }) : undefined; });
    if (bellek) bellek.duraklat = false;
    return esitle({ elle: true, zorla: true });
  };

  /* ------------------------------------------------------------------ 5) ARAYÜZ ------------------------------------------------------------------ */
  function goreli(ms) {
    if (!ms) return 'henüz yok';
    var s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (s < 45) return 'az önce';
    if (s < 3600) return Math.round(s / 60) + '\u00a0dk önce';
    if (s < 86400) return Math.round(s / 3600) + '\u00a0saat önce';
    return Math.round(s / 86400) + '\u00a0gün önce';
  }
  var DURUM_METIN = {
    esitlendi: 'Eşitlendi', esitleniyor: 'Eşitleniyor…', bekliyor: 'Gönderim bekliyor', cevrimdisi: 'İnternet yok · kayıtların bu cihazda güvende, internet gelince gönderilecek', kapali: 'Kapalı',
    kopuk: 'Bağ kaldırıldı', okunamadi: 'Okunamadı', okunmadi: 'Kayıtlar açılamadı', 'yeni-surum': 'Masayı güncelle', guvenlik: 'Durduruldu', buyuk: 'Çok büyük', duraklat: 'Duraklatıldı', cakisma: 'Gönderim bekliyor'
  };
  var SORUN_METIN = {
    kopuk: 'Bu cihazın eşitleme bağı kaldırıldı. Kayıtların bu cihazda duruyor. Yeniden bağlamak için önce aşağıdaki düğmeye, sonra “Cihaz bağla”ya bas.',
    okunmadi: 'Kayıtların bu tarayıcıda şu an açılamadı; silinmedi. Eşitleme bekliyor, öbür cihazlarındaki kayıtlara dokunulmadı. Sayfayı yenile.',
    okunamadi: 'Sunucudaki kayıt okunamadı. Hiçbir şey değiştirilmedi; kayıtların bu cihazda aynen duruyor.',
    'yeni-surum': 'Sunucudaki kayıt masanın daha yeni bir sürümüyle yazılmış. Masayı güncelleyince devam eder; şimdilik hiçbir şey değiştirilmedi.',
    guvenlik: 'Birleştirme bazı kayıtları eksiltecek gibi göründü; güvenlik için durduruldu. Kayıtların bu cihazda aynen duruyor.',
    buyuk: 'Kayıtların taşımak için çok büyük. Yedek dosyasını kullanabilirsin.',
    cevrimdisi: 'Masa internetsiz de çalışır. Eşitleme, internet gelince kayıtlarını diğer cihazlara gönderir.',
    duraklat: 'Eşitleme duraklatıldı. Sürdürünce kayıtlar birleşir; hiçbir şey silinmez.'
  };
  E.metinler = { durum: DURUM_METIN, sorun: SORUN_METIN };

  /* Eşitlemenin hassas işlemleri (açma, başka cihazdan alma, kodu gösterme/yenileme, kapatma, önceki hâle dönme) YALNIZ şifreli profilde yapılır.
     Şifreli profil → profil şifresi yeniden sorulur. Şifresiz (temel) masa → düz onaya DÜŞÜLMEZ: önce "Masanı şifreyle koru" (kisi.js koru);
     şifre orada az önce girildiği için işlem kaldığı yerden sürer. Koruma yapılamayan sayfada (profil kartı yok) işlem yapılmaz. Promise<bool> */
  function sifreliMi() { var K = CM.veri.kisi, a = K.aktif(); return !!(K.var() && a && a.kilitli); }
  /* Yeni cihazda "masamı getir": orada henüz şifre yoksa ne istendiği açık söylenir (13.12). */
  var KATIL_KORU = { baslik: 'Bu cihazda masanı şifrele', not: 'Öbür cihazındaki masan buraya gelecek. Bu cihazda masanı açarken soracağımız 4 haneli şifreyi belirle; öbür cihazındakiyle aynı olursa hatırlaması kolay olur.' };
  function katilSifre() { if (sifreliMi() && CM.kisi && CM.kisi.yeniKuruldu && CM.kisi.yeniKuruldu()) return Promise.resolve(true); return sifreliMi() ? sifreSor('Masanı buraya getirmek için', 'Devam etmek için profil şifreni yaz.') : korumaIste(KATIL_KORU); }
  function korumaIste(op) {
    if (CM.kisi && typeof CM.kisi.koru === 'function') return CM.kisi.koru(op).then(function (v) { return v === true && sifreliMi(); });
    CM.ui.bildir('Bu işlem yalnız şifreli masada yapılır.', { tur: 'uyari' });
    return Promise.resolve(false);
  }
  function sifreSor(baslik, metin, ek) {
    var ui = CM.ui, el = ui.el, K = CM.veri.kisi, a = K.aktif();
    if (!sifreliMi()) return korumaIste(ek ? { not: 'Eşitleme için masana 4 haneli bir şifre koymalısın; kayıtların olduğu gibi kalır. ' + ek } : undefined);
    return new Promise(function (coz2) {
      var pin = ui.girdi({ tur: 'password', inputmode: 'numeric', pattern: '[0-9]*', en: 4, autocomplete: 'off', 'aria-label': 'Profil şifresi' }), hata = el('p', { class: 'kk-hata', role: 'alert' });
      pin.addEventListener('input', function () { pin.value = pin.value.replace(/\D/g, '').slice(0, 4); hata.textContent = ''; });
      var p = ui.pencere({ baslik: baslik, icerik: [el('p', metin), ek ? el('p', { class: 'ikincil' }, ek) : null, ui.alan('Profil şifren (4 rakam)', pin), hata],
        eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: false }, { ad: 'Devam', tur: 'ana', tikla: function () {
          if (!K.pinGecerli(pin.value)) { hata.textContent = 'Şifre 4 rakamdır.'; return false; }
          var gir = pin.value; pin.value = '';
          return K.pinDene(a.id, gir).then(function (r) {
            if (r.tamam && !r.sifresiz) return true;
            hata.textContent = r.bekle ? 'Çok fazla yanlış deneme. ' + r.bekle + ' saniye sonra yeniden dene.' : (r.hata || 'Şifre yanlış.');
            return false;
          });
        } }] });
      p.bitti.then(function (v) { coz2(v === true); });
    });
  }

  /* ---------- cihaz bağlama pencereleri (22.12) ----------
     Yeni cihaz  : eslesPencere (geçici kod + karekod gösterir) · kodGir (kâğıttaki kurtarma kodu) → katilAkisi
     Bağlı cihaz : yeniCihazPencere ("Kamerayla okut" ya da "Kodu elle yaz") → verAkisi · kodGoster (kurtarma kodu, yalnız yazı) */
  var YAS_SATIR = '18 yaşından küçüksen velinin bildiğinden emin ol.';            // yaşı yazılmamış profil (sınavı da yazılmamış ya da yetişkin sınavı): kutu yerine tek satır
  var KOD_HATA = { toplam: 'Kod hatalı görünüyor. Harfleri tek tek denetle.', bicim: 'Kod eksik ya da yanlış. 28 karakter olmalı.',
    acma: '12 haneli kod şifre açma kodudur; burada 28 karakterli kurtarma kodu gerekir.' };      // yalnız tam 12 hane yazılınca (iki kâğıt karışmış)
  /* Kod, okuması ve kâğıda yazması kolay olsun diye dörtlü gruplar bölünmeden sarılır. */
  function kodYazi(kod, etiket) {
    var el = CM.ui.el, p = el('p', { class: 'es-kod', role: 'group', 'aria-label': etiket }), L = String(kod || '').split('-');
    L.forEach(function (x, i) { p.appendChild(el('span', x + (i < L.length - 1 ? '-' : ''))); });
    return p;
  }
  /* 28 karakterlik kod alanı: iki satır, dar ekranda da kodun tamamı görünür. bitince(): Enter */
  function kodAlani(bitince) {
    var t = CM.ui.el('textarea', { class: 'girdi es-girdi', 'data-yer-yok': '', rows: 2, maxlength: 60, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'ABCD-EFGH-…' });
    t.addEventListener('input', function () { var y = kodBicimle(t.value); if (t.value !== y) t.value = y; });
    t.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); if (bitince) bitince(); } });
    return t;
  }
  function onayKutu(kimlik, metin, hata) {
    var el = CM.ui.el, kutu = el('input', { type: 'checkbox', id: kimlik });
    kutu.addEventListener('change', function () { hata.textContent = ''; });
    return { kutu: kutu, satir: el('label', { for: kimlik, class: 'es-onay' }, kutu, el('span', metin)) };
  }
  function esDugmeler() { var a = CM.ui.el('div', { class: 'dugmeler' }); [].slice.call(arguments).forEach(function (x) { if (x) a.appendChild(x); }); return a; }
  function turler(L) { return CM.cihazlar && CM.cihazlar.turYaz ? CM.cihazlar.turYaz(L) : ''; }

  /* KURTARMA KODU: yalnız yazı. Karekodu ve bağlantısı yoktur; pencere 5 dakika sonra kodu gizler. sec: {yeni, eski} (kod yenilendiyse) | {ilk} (cihaz ilk kez bağlanırken)
     Her gösterim bu cihazda iz bırakır: ekrana başkası baktıysa kişi Bugün'de görür (cihazlar.js › iz). Bağlarken ve yenilerken iz hemen değil, üç saat sonra sorulur. */
  function kodGoster(kod, sec) {
    var ui = CM.ui, el = ui.el; sec = sec || {};
    if (CM.cihazlar && CM.cihazlar.iz) CM.cihazlar.iz('kod', !!(sec.yeni || sec.ilk));
    var kodEl = kodYazi(kod, 'Kurtarma kodu'), gizle = el('p', { class: 'ikincil', 'aria-live': 'polite' }, 'Güvenliğin için kod 5 dakika sonra kendiliğinden gizlenir.');
    var p = ui.pencere({ baslik: 'Kurtarma kodunu kâğıda yaz', icerik: el('div', { class: 'yigin' },
      sec.yeni ? el('p', 'Kodun yenilendi. Öbür cihazların bağı koptu; kendi cihazlarını “Yeni cihazını bağla” ile yeniden bağla.') : null,
      sec.yeni && sec.eski === 'bekliyor' ? ui.bilgi('Eski kod henüz kapatılamadı. İnternet gelince kendiliğinden kapanır; o zamana kadar masanı açık tut.', 'uyari') : null,
      el('p', 'Bütün cihazlarını kaybedersen masanı bu kodla geri getirirsin.'),
      kodEl,
      ui.bilgi('Yalnız kâğıda yaz; fotoğrafını çekme, kimseye gönderme. Kodu alan kişi bütün kayıtlarını görür. Bu kodu biz de bilmeyiz.', 'uyari'),
      gizle), eylemler: [{ ad: 'Tamam', tur: 'ana' }] });
    var bitis = Date.now() + 300000, zaman = setInterval(function () {            // saate bakılır: telefon uyuyup uyanınca da kod hemen gizlenir
      if (Date.now() < bitis) return;
      clearInterval(zaman); if (!kodEl.isConnected) return;
      kodEl.textContent = 'Kod gizlendi.'; kodEl.classList.add('gizlendi');
      gizle.textContent = 'Yeniden görmek için Ayarlar › Cihazlarım › “Yeni cihazını bağla” › “Kurtarma kodunu göster”.';
    }, 1000);
    p.bitti.then(function () { clearInterval(zaman); });
    return p;
  }
  function kurtarmaGoster() {
    return sifreSor('Kurtarma kodunu görmek için', 'Bu kod yalnız senin içindir. Devam etmek için profil şifreni yaz.').then(function (ok) {
      if (ok) return E.kod().then(function (k) { if (k) kodGoster(k); });
    });
  }

  /* KATILMA EKRANI: elle yazılan kodda ve uygulama içi kamerayla okunan eski #bagla= karekodunda birebir aynıdır (dışarıdan gelen bağlantı buraya hiç gelmez). oz: E.katilOnizle sonucu. → Promise<{kendi, veli}|null>
     veliTamam: veli kutusu bu akışta az önce işaretlendi ("buraya getir" › "Kurtarma kodum var"); ikinci kez sorulmaz, kayda yine geçer.
     "Kodun sahibi bütün kayıtlarını görür" sözü burada durur: "sınıfa katıl" diye gönderilen yabancı bir kod sessizce kabul edilmesin. */
  function katilEkrani(oz, veliTamam) {
    var ui = CM.ui, el = ui.el, hata = el('p', { class: 'kk-hata', role: 'alert' });
    var say = oz.cihazlar.length, tur = turler(oz.cihazlar);
    var masa = [oz.ad ? '“' + oz.ad + '”' : '', say ? say + ' cihaz' + (tur ? ' (' + tur + ')' : '') : ''].filter(Boolean).join(' · ');
    var k1 = onayKutu('esKatOnay', 'Bu kod benim kendi cihazımın ekranında ya da kendi kâğıdımda yazıyor.', hata);
    var k2 = oz.veliGerek === 'evet' && !veliTamam ? onayKutu('esKatVeli', kutuSoz(oz.yasGun), hata) : null;
    var p = ui.pencere({
      baslik: 'Bu kod senin kendi cihazından mı?',
      icerik: [el('p', el('b', 'Bağlanırsan iki cihazdaki kayıtlar birleşir.'), ' Kodun sahibi bütün kayıtlarını görür ve değiştirebilir: mektupların, notların ve fotoğrafların da.'),
        masa ? el('p', 'Bağlanacağın masa: ', el('b', { class: 'es-masa' }, masa)) : null,
        oz.ad ? el('p', { class: 'ikincil' }, 'Bu adı kodun sahibi yazdı. Kendi masanın adı değilse vazgeç.') : null,   // yabancı, masasına “8-B Sınıfı” adını koyabilir
        k1.satir, k2 ? k2.satir : null, k2 ? yasNot(oz.yasGun) : null,
        oz.veliGerek === 'belirsiz' ? el('p', { class: 'ikincil' }, YAS_SATIR) : null,
        hata,
        ui.bilgi('Kodu sana başkası gönderdiyse vazgeç. Öğretmenin ya da kursun sana böyle bir kod vermez.', 'uyari')],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: null }, { ad: 'Evet, bağla', tur: 'ana', tikla: function () {
        var eksik = !k1.kutu.checked ? k1 : (k2 && !k2.kutu.checked ? k2 : null);
        if (!eksik) return { kendi: true, veli: !!k2 || veliTamam === true };
        hata.textContent = k2 && k1.kutu.checked === k2.kutu.checked ? 'Bağlanmak için iki kutuyu da işaretle.' : 'Bağlanmak için kutuyu işaretle.';
        eksik.kutu.focus(); if (eksik.satir.scrollIntoView) eksik.satir.scrollIntoView({ block: 'nearest' });
        return false;
      } }]
    });
    var bas = p.dialog.querySelector('h2'); if (bas) { try { bas.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }   // önce metin okunsun, odak kutuya atlamasın
    return p.bitti.then(function (v) { return v && v.kendi ? v : null; });
  }
  /* İki yolun ortak akışı: kasayı oku → katılma ekranı → (sorulmadıysa) profil şifresi → bağlan. → Promise<bool> */
  function katilAkisi(kod, sec) {
    var ui = CM.ui; sec = sec || {};
    ui.bildir('Masan aranıyor…', { sure: 1500 });
    return E.katilOnizle(kod).then(function (oz) {
      if (oz.durum !== 'tamam') return katilOlmadi(oz, kod, sec);
      return katilEkrani(oz, sec.veliTamam === true).then(function (onay) {
        if (!onay) return false;
        return (sec.sifreTamam ? Promise.resolve(true) : katilSifre()).then(function (ok) {
          if (!ok) return false;
          ui.bildir('Bağlanıyor…', { sure: 2500 });
          return E.katil(kod, onay).then(function (s) {
            if (s.durum === 'tamam') { katildiBildir(); return true; }
            return katilOlmadi(s, kod, { sifreTamam: true, veliTamam: onay.veli === true });
          });
        });
      });
    });
  }
  var YENIDEN = { ag: 1, sunucu: 1, bekliyor: 1, cevrimdisi: 1, mesgul: 1, cakisma: 1 };
  function katilOlmadi(s, kod, sec) {
    var ui = CM.ui, el = ui.el;
    return ui.pencere({ baslik: 'Bağlanamadı', icerik: [el('p', nedenMetni(s)), el('p', { class: 'ikincil' }, 'Kayıtların bu cihazda duruyor.')],
      eylemler: YENIDEN[s.durum] ? [{ ad: 'Kapat', tur: 'ikinci', deger: false }, { ad: 'Yeniden dene', tur: 'ana', deger: 'yeniden' }] : [{ ad: 'Tamam', tur: 'ana', deger: false }] })
      .bitti.then(function (v) { return v === 'yeniden' ? katilAkisi(kod, sec) : false; });
  }

  /* Kurtarma kodunu elle yazma. Çağıran önce katilSifre() almış olmalı. veliTamam: veli kutusu az önce işaretlendi. → Promise<bool>
     Kamera burada yalnız, henüz güncellenmemiş bir cihazın gösterdiği eski karekod (#bagla=) için durur; bu sürüm öyle bir karekod üretmez. */
  function kodGir(veliTamam, ilk) {
    var ui = CM.ui, el = ui.el, hata = el('p', { class: 'kk-hata', role: 'alert' }), p = null;
    function gonder() { var b = p && p.alt.lastChild; if (b) b.click(); }
    var girdi = kodAlani(gonder);
    girdi.addEventListener('input', function () { hata.textContent = ''; });
    var kam = kameraEk({ desen: /#bagla=([A-Za-z0-9\-]+)/, hata: hata, bulundu: function (k) { girdi.value = kodBicimle(k); gonder(); },
      yabanci: function (b) { return /#ver=/.test(b) ? 'Bu, kod bekleyen başka bir cihazın karekodu. Onu masanın açık olduğu cihazla okut.' : 'Bu karekodda masanın kodu yok.'; } });
    p = ui.pencere({
      baslik: 'Kurtarma kodunu yaz',
      icerik: [el('p', 'Kâğıda yazdığın 28 karakterli kodu yaz. Tireleri biz koyarız.'), ui.alan('Kurtarma kodu', girdi), hata,
        el('p', { class: 'ikincil' }, 'Öbür cihazının ekranında bir karekod görüyorsan:'), esDugmeler(kam.dugme), kam.video],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: null }, { ad: 'Devam', tur: 'ana', tikla: function () {
        var c = kodCoz(girdi.value);
        if (c.hata) { hata.textContent = KOD_HATA[girdi.value.replace(/[\s\-_.]/g, '').length === 12 ? 'acma' : c.hata]; girdi.focus(); return false; }
        return { kod: girdi.value };
      } }]
    });
    return p.bitti.then(function (v) {
      kam.kapat(); if (!(v && v.kod)) return false;
      function masaninki() { return katilAkisi(v.kod, { sifreTamam: true, veliTamam: veliTamam === true }); }
      if (!ilk || !CM.esitleRol || !CM.esitleRol.kodlaKatil) return masaninki();
      /* İlk ekran: kod bir öğrenci masasının değilse veli ya da öğretmen masasının olabilir; rol sorulmaz, koddan bulunur. */
      return E.katilOnizle(v.kod).then(function (oz) {
        if (oz.durum !== 'yok') return masaninki();
        return CM.esitleRol.kodlaKatil(v.kod).then(function (s) { if (s.durum === 'tamam') { ilk.geldi(s); return true; } return masaninki(); }, masaninki);
      });
    });
  }

  /* Karekod okuyucu: tarayıcının kendi okuyucusu (Android Chrome) varsa o; yoksa (iPhone Safari, Windows Chrome, Firefox)
     masanın içindeki açık kaynak okuyucu jsQR 1.4.0 (Apache-2.0, js/disari/jsQR.js) yalnız "Kamerayla okut"a basılınca yüklenir. */
  var jsqrSoz = null;
  function jsqrYukle() {
    if (typeof g.jsQR === 'function') return Promise.resolve(g.jsQR);
    if (jsqrSoz) return jsqrSoz;
    jsqrSoz = new Promise(function (coz, red) {
      var s = g.document.createElement('script');
      s.src = (CM.KOK || '') + 'js/disari/jsQR.js'; s.async = true;
      s.onload = function () { if (typeof g.jsQR === 'function') coz(g.jsQR); else { jsqrSoz = null; red(new Error('jsqr')); } };
      s.onerror = function () { jsqrSoz = null; red(new Error('jsqr')); };
      g.document.head.appendChild(s);
    });
    return jsqrSoz;
  }
  function okuyucuHazirla(video) {
    if (typeof g.BarcodeDetector === 'function') {
      var det = new g.BarcodeDetector({ formats: ['qr_code'] });
      return Promise.resolve(function () { return det.detect(video).then(function (r) { return r && r[0] ? r[0].rawValue : null; }); });
    }
    return jsqrYukle().then(function (jsQR) {
      var tuval = g.document.createElement('canvas'), ctx = tuval.getContext('2d', { willReadFrequently: true });
      return function () {
        var w = video.videoWidth, h = video.videoHeight;
        if (!w || !h || !ctx) return Promise.resolve(null);
        var o = Math.min(1, 640 / Math.max(w, h));
        tuval.width = Math.round(w * o); tuval.height = Math.round(h * o);
        ctx.drawImage(video, 0, 0, tuval.width, tuval.height);
        var d = ctx.getImageData(0, 0, tuval.width, tuval.height), r = jsQR(d.data, d.width, d.height, { inversionAttempts: 'dontInvert' });
        return Promise.resolve(r && r.data ? r.data : null);
      };
    });
  }
  /* "Kamerayla okut" düğmesi ve görüntüsü. Her cihazda görünür (telefon, tablet, bilgisayar); kamera yoksa ya da izin verilmediyse olmadi() çağrılır, kod elle yazılır.
     sec: {desen: bağlantıdan kodu ayıklar, hata: ileti satırı, bulundu(kod), yabanci(metin) → ipucu, olmadi()} → {dugme, video, kapat}
     sec.coz(metin) → sonuç | {hata}: okuyucu YALNIZ onun kabul ettiğini alır (öğretmen kartı: tanisma.js › kartCoz). desene ve çıplak 28 karakterli masa koduna hiç bakılmaz. */
  function kameraEk(sec) {
    var ui = CM.ui, el = ui.el, akis = null, tara = null, mesgul = false, nesil = 0;
    var yazi = el('span', 'Kamerayla okut');
    var video = el('video', { class: 'es-video', playsinline: '', muted: '', autoplay: '', 'aria-label': 'Kamera görüntüsü', hidden: true });
    video.muted = true; video.setAttribute('webkit-playsinline', '');
    function birak(ak) { try { ak.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* yok say */ } }
    function kapat() {
      nesil++;
      if (tara) { clearInterval(tara); tara = null; }
      if (akis) { birak(akis); akis = null; }
      video.hidden = true; yazi.textContent = 'Kamerayla okut';
    }
    function olmadi(metin) { kapat(); sec.hata.textContent = metin + (sec.coz ? '' : sec.siz ? ' Kodu elle yazın.' : ' Kodu elle yaz.'); if (sec.olmadi) sec.olmadi(); }
    var dugme = ui.dugme(yazi, { tur: sec.tur || 'ikinci', tikla: function () {
      if (akis) { kapat(); return; }
      sec.hata.textContent = '';
      var md = g.navigator.mediaDevices, ben = ++nesil;
      if (!(md && md.getUserMedia)) { olmadi('Bu tarayıcıda kamera açılamıyor.'); return; }
      md.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }).then(function (ak) {
        if (ben !== nesil) { birak(ak); return; }                           // izin beklenirken pencere kapandı: kamera açık kalmasın
        akis = ak; video.srcObject = ak; video.hidden = false; yazi.textContent = 'Kamerayı kapat';
        if (video.scrollIntoView) video.scrollIntoView({ block: 'nearest' });
        var oynat = video.play(); if (oynat && oynat.catch) oynat.catch(function () { /* yok say */ });
        return okuyucuHazirla(video).then(function (oku) {
          if (ben !== nesil) return;
          tara = setInterval(function () {
            if (mesgul || ben !== nesil) return;
            mesgul = true;
            oku().then(function (b) {
              mesgul = false;
              if (ben !== nesil || !b) return;
              if (sec.coz) {
                var s = sec.coz(b);
                if (!s || s.hata) { sec.hata.textContent = (s && s.hata) || 'Bu karekod okunamadı.'; return; }
                sec.hata.textContent = ''; kapat(); sec.bulundu(s); return;
              }
              var m = sec.desen.exec(b), kod = m ? m[1] : (!kodCoz(b).hata ? b : null);
              if (!kod) { sec.hata.textContent = sec.yabanci ? sec.yabanci(b) : 'Bu karekodda kod yok.'; return; }
              if (kodCoz(kod).hata) { sec.hata.textContent = 'Karekod tam okunamadı. Biraz ' + (sec.siz ? 'yaklaştırın.' : 'yaklaştır.'); return; }
              sec.hata.textContent = ''; kapat(); sec.bulundu(kod);
            }, function () { mesgul = false; });
          }, 300);
        }, function () { if (ben === nesil) olmadi('Karekod okuyucu açılamadı.'); });
      }, function (h) {
        if (ben !== nesil) return;
        olmadi(h && (h.name === 'NotFoundError' || h.name === 'OverconstrainedError') ? 'Bu cihazda kamera bulunamadı.' : 'Kamera açılamadı.');
      });
    } });
    return { dugme: dugme, video: video, kapat: kapat };
  }
  E.kamera = kameraEk;

  /* ALAN (yeni) cihazın ilk penceresi: geçici kod + karekod, geri sayım; öbür cihaz verince kendiliğinden kapanır. Çağıran önce katilSifre() almış olmalı.
     Pencere kapanınca ya da 5 dakika dolunca geçici kod iptal olur. Yalnız getirDevam'dan açılır: 18 yaşından küçükte veli bilgisi önce alınır. → Promise<bool> */
  /* Öbür cihazda nereye basılacağının küçük resmi (1.1): iki adım, masadaki gerçek adlar ve simgelerle. Ekran okuyucu tek cümle duyar. */
  function yolResmi() {
    var ui = CM.ui, el = ui.el;
    function satir(simge, ad, sinif) { return el('span', { class: 'es-tarif-satir' + (sinif ? ' ' + sinif : '') }, simge ? ui.simge(simge, { boyut: 18 }) : null, el('span', ad)); }
    return el('div', { class: 'es-tarif', role: 'img', 'aria-label': 'Öbür cihazında Ayarlar’ı, sonra Cihazlarım’ı aç; “Yeni cihazını bağla”ya ve “Kamerayla okut”a bas.' },
      el('div', { class: 'es-tarif-kutu', 'aria-hidden': 'true' }, el('b', { class: 'es-tarif-no' }, '1'), satir('ayar', 'Ayarlar'), satir('telefon', 'Cihazlarım', 'vurgulu'), el('span', { class: 'es-tarif-dugme' }, 'Yeni cihazını bağla')),
      el('div', { class: 'es-tarif-kutu', 'aria-hidden': 'true' }, el('b', { class: 'es-tarif-no' }, '2'), el('span', { class: 'es-tarif-mercek' }, ui.simge('karekod', { boyut: 34 })), el('span', { class: 'es-tarif-dugme' }, 'Kamerayla okut')));
  }
  /* ilk (1.1): "Başka cihazımda var" — bu tarayıcıda hiç profil yokken, profil açtırmadan önce. Ad, sınav ve şifre sorulmaz: öbür cihazdan gelir (E.ilkGetir). */
  function eslesPencere(veliTamam, ilk) {
    var ui = CM.ui, el = ui.el, yasSatiri = !ilk && veliGerek(CM.veri.al('profil', {})) === 'belirsiz';
    return new Promise(function (coz2) {
      var BEKLE = 'Öbür cihazın bekleniyor…';
      var durumEl = el('p', { class: 'es-bekle', role: 'status', 'aria-live': 'polite' }, BEKLE), sayacEl = el('p', { class: 'ikincil es-sayac' }, '');
      var agYok = false, bittiMi = false, kapandi = false, saat = null;
      var h = E.eslesBekle({ veli: veliTamam === true, rol: ilk ? 'ilk' : undefined, paket: ilk ? ilk.paket : undefined, bildir: function (k) {
        if (bittiMi) return;
        if (k === 'geliyor') { durumEl.textContent = 'Öbür cihazın onay verdi. Kayıtların getiriliyor…'; sayacEl.textContent = ''; clearInterval(saat); }
        else if (k === 'ag') { agYok = true; durumEl.textContent = 'İnternete ulaşılamıyor. Bağlantı gelince kendiliğinden sürer.'; }
        else if (agYok) { agYok = false; durumEl.textContent = BEKLE; }
      } });
      var qr = el('div', { class: 'es-qr', role: 'img', 'aria-label': 'Bağlama karekodu' });
      var svg = h.kod && CM.qr && CM.qr.svg ? CM.qr.svg('https://kahyonmasa.com.tr/#ver=' + h.kod, { kenar: 2, boyut: 220, duzey: 'M', etiket: 'Bağlama karekodu' }) : null;
      if (svg) qr.innerHTML = svg; else qr.hidden = true;
      var kodEl = kodYazi(h.kod || '', 'Geçici bağlama kodu');
      var kurtarma = el('div', { class: 'es-ayri' }, el('p', 'Öbür cihazın yanında değilse:'), esDugmeler(ui.dugme('Kurtarma kodum var', { tur: 'ikinci', tikla: function () { p.kapat({ kurtarma: true }); } })));
      var p = ui.pencere({ baslik: ilk ? 'Masanı öbür cihazından getir' : 'Öbür cihazımdan bağla', genis: true, icerik: el('div', { class: 'yigin' },
        el('p', 'Öbür cihazında Masadayım’ı aç ve bu karekodu okut:'),
        el('div', { class: 'es-getir' },
          el('div', { class: 'yigin sik' }, yolResmi(), ui.neden('', '“Yeni cihazını bağla” yoksa “Cihaz bağla”ya, sonra “Bu cihazda”ya bas.' + (CM.ROL_ESITLE ? ' Veli ve öğretmen masasında Cihazlarım, “Ayarlar ve yedek”in içindedir.' : '') + ' Kamerası yoksa kodu elle yaz.', { ad: 'Bulamadın mı?' })),
          el('div', { class: 'yigin sik' }, qr, kodEl, durumEl, sayacEl)),
        ui.bilgi('Yalnız kendi cihazınla okut. Başkası okutursa bütün kayıtlarını görür. Kod 5 dakika geçerlidir ve bir kez kullanılır.', 'uyari'),
        yasSatiri ? el('p', { class: 'ikincil' }, YAS_SATIR) : null,
        ilk && CM.ROL_ESITLE === false ? el('p', { class: 'ikincil' }, 'Bu yol öğrenci masası içindir. Veli ve öğretmen kayıtları yedek dosyasıyla taşınır.') : null,
        kurtarma), eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: null }] });
      function kalanYaz() {
        var sn = Math.max(0, Math.round((h.bitis - Date.now()) / 1000));
        sayacEl.textContent = 'Kalan süre: ' + Math.floor(sn / 60) + ':' + ('0' + (sn % 60)).slice(-2);
      }
      kalanYaz(); saat = setInterval(function () { if (!kodEl.isConnected) { clearInterval(saat); return; } kalanYaz(); }, 1000);
      h.bitti.then(function (s) {
        bittiMi = true; clearInterval(saat);
        if (s.durum === 'tamam') { if (ilk) ilk.geldi(s); p.kapat({ durum: 'tamam' }); if (!ilk) katildiBildir(); return; }   // pencere o arada kapatılmış olsa da bağlandığı söylenir
        if (s.durum === 'iptal' || kapandi) return;
        qr.hidden = true; kodEl.hidden = true; sayacEl.textContent = '';
        durumEl.textContent = s.durum === 'sure' ? 'Kodun süresi doldu.' : nedenMetni(s) + (ilk ? ' Öbür cihazındaki kayıtların yerinde duruyor.' : ' Kayıtların bu cihazda duruyor.');
        if (p.alt.firstChild) p.alt.firstChild.textContent = 'Kapat';
        if (s.durum !== 'zaten' && s.durum !== 'destek') p.alt.appendChild(ui.dugme('Yeni kod göster', { tur: 'ana', tikla: function () { p.kapat({ yeniden: true }); } }));
      });
      p.bitti.then(function (v) {
        kapandi = true; clearInterval(saat); h.iptal();
        if (v && v.yeniden) eslesPencere(veliTamam, ilk).then(coz2);
        else if (v && v.kurtarma) kodGir(veliTamam, ilk).then(coz2);
        else coz2(!!(v && v.durum === 'tamam'));
      });
    });
  }
  /* "Başka cihazımdaki masamı getir": yeni cihazın yolu her yerden (Ayarlar kartı, kapı) buradan geçer. Profili 18 yaşından küçük olan, karekod çıkmadan önce
     velisinin bildiğini işaretler; işaretlemezse kod üretilmez, hiçbir şey gitmez. Masada kayıt olup olmadığına bakılmaz: bundan sonra yazacakları da gider.
     Kapıdan yeni açılmış boş masada yaş ve sınav henüz yazılmamıştır → kutu yerine YAS_SATIR (kimse takılmaz). → Promise<bool> */
  function getirDevam() {
    if (veliGerek(CM.veri.al('profil', {})) !== 'evet') return eslesPencere(false);
    return veliPenceresi(true, yeniDonen([CM.veri.al('profil', {})])).then(function (v) { return v ? eslesPencere(true) : false; });
  }
  function masamiGetir() { return katilSifre().then(function (ok) { return ok ? getirDevam() : false; }); }

  /* "BAŞKA CİHAZIMDA VAR" (1.1): ilk açılışta, rol ve profil sorulmadan önce (karsilama.js) ve "Masanı kur" penceresinden (kisi.js). Bu tarayıcıda profil yoktur.
     Karekod → öbür cihaz okutur ve verir → 18 yaşından küçükse ve veren bunu söylemediyse veli kutusu → kayıtlar gelir → profil aynı ad ve aynı şifreyle kurulur → masa açılır.
     Veren eski sürümse ad ve şifre özeti gelmez: kayıtlar yine gelir, masa açılırken yalnız ad ve şifre sorulur (kisi.js · zorunluKur).
     Bu cihazda adı konmamış eski bir masa varsa çağıran önce "Bu masa benim" diye sorar; kayıtlar birleşir, hiçbiri silinmez. → Promise<bool>; true → sayfa masayla yeniden açılıyor */
  E.ilkGetir = function () {
    var V = CM.veri, geldi = null;
    if (V.kisi.var()) return Promise.resolve(false);
    return eslesPencere(false, {
      paket: function (pk) {
        if (pk.veli) return Promise.resolve({ veli: true });
        return E.katilOnizle(pk.kod).then(function (oz) {
          if (oz.durum !== 'tamam' || oz.veliGerek !== 'evet') return {};      // okunamadıysa E.katil aynı nedeni söyler
          return veliPenceresi(true, oz.yasGun).then(function (v) { return v ? { veli: true } : null; });
        });
      },
      geldi: function (s) { geldi = s; }
    }).then(function (ok) {
      if (!ok) return false;
      if (geldi && (geldi.rol === 'veli' || geldi.rol === 'ogretmen')) {              // gelen masa bir velinin ya da öğretmenin: o sayfa açılır
        try { g.sessionStorage.setItem('cm-rol-geldi', geldi.rol); } catch (e) { /* yok say */ }
        return V.yazildiMi().then(function () { return CM.rol.sec(geldi.rol, { sessiz: true, degistir: true }); }).then(function () { return true; });
      }
      var r = geldi && geldi.kilit ? V.kisi.kilitAl(geldi.ad, geldi.kilit) : null;
      if (CM.rol && CM.rol.yaz) CM.rol.yaz('masa');
      try { g.sessionStorage.setItem('cm-masa-geldi', r && r.tamam ? 'sifre' : 'ad'); g.sessionStorage.setItem('cm-tanitim-oturum', '1'); g.localStorage.setItem('cm2_karsilama_cihaz', '1'); } catch (e) { /* yok say */ }      // tanıtım bu cihazda görüldü
      return V.yazildiMi().then(function () { g.location.replace((CM.KOK || './') + '?masa'); return true; });      // yazmalar bitmeden sayfa değişmez
    });
  };

  /* BAĞLI cihazın penceresi: yeni cihazın ekranındaki geçici kodu kamerayla ya da elle alır. Gizli bir şey göstermez; şifre, vermeden önce sorulur. → Promise<bool> */
  function yeniCihazPencere(sifreTamam) {
    var ui = CM.ui, el = ui.el, hata = el('p', { class: 'kk-hata', role: 'alert' }), p = null;
    function devam() {
      var c = kodCoz(girdi.value);
      if (c.hata) { hata.textContent = KOD_HATA[c.hata]; girdi.focus(); return; }
      p.kapat({ kod: girdi.value });
    }
    var girdi = kodAlani(devam);
    girdi.addEventListener('input', function () { hata.textContent = ''; });
    var elle = el('div', { class: 'yigin sik', hidden: true }, ui.alan('Yeni cihazının ekranındaki kod', girdi), esDugmeler(ui.dugme('Devam', { tur: 'ana', tikla: devam })));
    var elleSor = el('div', { class: 'yigin sik' }, el('p', 'Kameran yoksa ya da açılmıyorsa:'), esDugmeler(ui.dugme('Kodu elle yaz', { tur: 'ikinci', tikla: function () { kam.kapat(); hata.textContent = ''; elleAc(); } })));
    function elleAc() { elleSor.hidden = true; elle.hidden = false; try { girdi.focus(); } catch (e) { /* yok say */ } }
    var kam = kameraEk({ tur: 'ana', desen: /#ver=([A-Za-z0-9\-]+)/, hata: hata, olmadi: elleAc, bulundu: function (k) { p.kapat({ kod: k }); },
      yabanci: function () { return 'Bu, yeni cihazının karekodu değil. Yeni cihazında “Başka cihazımda var”a bas, oradaki karekodu okut.'; } });
    kam.dugme.setAttribute('data-ilk-odak', '');
    p = ui.pencere({ baslik: 'Yeni cihazını bağla', icerik: el('div', { class: 'yigin' },
      el('ol', { class: 'es-adim' },
        el('li', 'Yeni cihazında Masadayım’ı aç ve “Başka cihazımda var”a bas.', el('small', 'Görünmüyorsa “Sınava hazırlanıyorum”a, sonra “Başka cihazımdaki masamı getir”e bas.'), el('small', 'Orada masan zaten kuruluysa: Ayarlar › Cihazlarım › “Cihaz bağla”. “Eski bağı kaldır” yazıyorsa önce ona bas.')),
        el('li', 'Ekrana gelen karekodu ', el('b', 'bu penceredeki “Kamerayla okut” ile'), ' okut. Telefonun kendi Kamera uygulamasını kullanma. Kod 5 dakika geçerlidir.')),
      esDugmeler(kam.dugme), kam.video, hata, elleSor, elle,
      el('div', { class: 'es-ayri' }, el('p', 'Kurtarma kodun ayrı durur:'), esDugmeler(ui.dugme('Kurtarma kodunu göster', { tur: 'ikinci', simge: 'kilit', tikla: function () { p.kapat({ kurtarma: true }); } })),
        el('p', { class: 'ikincil' }, 'Yalnız kâğıda yaz; fotoğrafını çekme, kimseye gönderme.'))),
      eylemler: [{ ad: 'Kapat', tur: 'ikinci', deger: null }] });
    return p.bitti.then(function (v) {
      kam.kapat();
      if (v && v.kod) return verAkisi(v.kod, sifreTamam === true);
      if (v && v.kurtarma) return kurtarmaGoster().then(function () { return false; });
      return false;
    });
  }

  /* VEREN cihaz akışı: YALNIZ yeniCihazPencere'de okunan ya da yazılan kod → "aynı kod mu" + "kendi cihazın mı" + veli kutusu → profil şifresi → E.eslesVer. → Promise<bool>
     sifreTamam: şifre bu akışta az önce yazıldı (ilk bağlama); ikinci kez sorulmaz.
     Veli kutusu (23.12): 18 yaşından küçükte katilma ekranındakinin aynısı; yaşı yazılmamış olanda büyük olan da dürüstçe işaretleyebilsin diye iki seçenekli. Kutu kilit değildir. */
  function verAkisi(kod, sifreTamam) {
    var ui = CM.ui, el = ui.el, hata = el('p', { class: 'kk-hata', role: 'alert' });
    var k = onayKutu('esVerOnay', 'Bu kod şu an kendi cihazımın ekranında yazıyor.', hata);
    var prof = CM.veri.al('profil', {}), gerek = veliGerek(prof), yasGun = yeniDonen([prof]);
    var k2 = gerek === 'evet' ? onayKutu('esVerVeli', kutuSoz(yasGun), hata)
      : gerek === 'belirsiz' || !CM.kucukMu || CM.kucukMu(prof) ? onayKutu('esVerVeli', '18 yaşından büyüğüm ya da velim cihazlarımı bağladığımı biliyor.', hata) : null;
    var p = ui.pencere({
      baslik: 'Masanı yeni cihazına ver',
      icerik: [el('p', 'Bu kod, yeni cihazının ekranındaki kodla aynı mı?'), kodYazi(kodBicimle(kod), 'Yeni cihazın kodu'), k.satir, k2 ? k2.satir : null, k2 ? yasNot(yasGun) : null, hata,
        ui.bilgi('Masanı yalnız kendi cihazına ver. Kodu ya da bağlantıyı sana başkası gönderdiyse vazgeç; o kişi bütün kayıtlarını görür.', 'uyari')],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: null }, { ad: 'Evet, ver', tur: 'ana', tikla: function () {
        var eksik = !k.kutu.checked ? k : (k2 && !k2.kutu.checked ? k2 : null);
        if (!eksik) return { tamam: true };
        hata.textContent = k2 && k.kutu.checked === k2.kutu.checked ? 'Vermek için iki kutuyu da işaretle.' : 'Vermek için kutuyu işaretle.';
        eksik.kutu.focus(); if (eksik.satir.scrollIntoView) eksik.satir.scrollIntoView({ block: 'nearest' });
        return false;
      } }]
    });
    var bas = p.dialog.querySelector('h2'); if (bas) { try { bas.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
    var gitmis = false;                                                     // ilk denemenin yanıtı gelmediyse sonraki denemede de "gönderilmedi" denmez
    function ver() {
      ui.bildir('Veriliyor…', { sure: 2000 });
      return E.eslesVer(kod, { veli: !!k2 && gerek === 'evet' }).then(function (s) {
        if (s.belki) gitmis = true;
        if (s.durum === 'tamam') { ui.bildir('Verildi. Yeni cihazın birkaç saniye içinde açılır.'); return true; }
        return ui.pencere({ baslik: 'Verilemedi', icerik: [el('p', nedenMetni(s.durum === 'kod' ? { durum: 'kullanilmis' } : s)), el('p', { class: 'ikincil' }, gitmis ? 'Masan verilmiş olabilir; yeni cihazına bak. Kayıtların yerinde duruyor.' : 'Hiçbir şey gönderilmedi; kayıtların yerinde duruyor.')],
          eylemler: YENIDEN[s.durum] ? [{ ad: 'Kapat', tur: 'ikinci', deger: false }, { ad: 'Yeniden dene', tur: 'ana', deger: 'yeniden' }] : [{ ad: 'Tamam', tur: 'ana', deger: false }] })
          .bitti.then(function (v) { return v === 'yeniden' ? ver() : false; });
      });
    }
    return p.bitti.then(function (v) {
      if (!v || !v.tamam) return false;
      if (sifreTamam) return ver();
      return sifreSor('Yeni cihazına vermek için', 'Masan yeni cihazında da açılacak. Devam etmek için profil şifreni yaz.').then(function (ok) { return ok ? ver() : false; });
    });
  }
  function sonucMetni(d) {
    return ({
      yok: 'Bu kodla kayıt bulunamadı. Kod yenilenmiş ya da bağlantı kapatılmış olabilir.',
      ag: 'İnternete ulaşılamıyor. Bağlantı gelince yeniden dene.', cevrimdisi: 'İnternete ulaşılamıyor. Bağlantı gelince yeniden dene.',
      yogun: 'Kısa sürede çok fazla denendi. Bir dakika sonra yeniden dene.',
      kod: 'Kod okunamadı. Harfleri tek tek denetle.',
      'baska-rol': 'Bu kod başka bir role ait: öğrenci, veli ve öğretmen masasının kayıtları ayrı durur. Hiçbir şey değiştirilmedi.',
      okunamadi: 'Kayıt okunamadı; hiçbir şey değiştirilmedi.', okunmadi: 'Kayıtların bu tarayıcıda şu an açılamadı. Sayfayı yenileyip yeniden dene.',
      'yeni-surum': 'Bu kayıt masanın daha yeni bir sürümüyle yazılmış. Masayı güncelleyip yeniden dene.',
      'rol-bagli': 'Bu cihazda bir veli ya da öğretmen masası zaten bağlı. İlk ekranda “Veliyim” ya da “Öğretmenim” düğmesine bas; kayıtların orada duruyor.',
      zaten: 'Bu cihaz zaten bağlı. Başka bir masaya bağlamak için önce Ayarlar › Cihazlarım › Daha fazlası › “Bağlantıyı kapat”.',
      guvenlik: 'Birleştirme güvenlik için durduruldu; kayıtların bu cihazda aynen duruyor.',
      buyuk: 'Kayıtlar eşitlemek için çok büyük.', destek: 'Bu tarayıcı eşitlemeyi desteklemiyor.',
      kullanilmis: 'Bu kod kullanılmış ya da geçerli değil. Yeni cihazında “Yeni kod göster”e ya da “Başka cihazımda var”a yeniden bas; yeni kod çıkar.',
      kapali: 'Bu cihaz bağlı değil. Masan hangi cihazdaysa onunla ver.', sure: 'Kodun süresi doldu.', duraklat: 'Eşitleme duraklatıldı. Önce Ayarlar › Cihazlarım › “Sürdür”.',
      dolu: 'Bu masada 6 cihaz bağlı; daha fazlası bağlanmaz. Bağlı cihazında Ayarlar › Cihazlarım › Daha fazlası › “Kodu yenile”ye bas, sonra yalnız kullandıklarını yeniden bağla.',
      'eski-kod': 'Yenilediğin eski kod henüz kapatılamadı. İnternetin açıkken biraz sonra yeniden dene.',
      kopuk: 'Bu cihazın bağı kaldırılmış. Yeniden bağlamak için Ayarlar › Cihazlarım’a bak.', sunucu: 'Sunucu şu an yanıt vermiyor. Biraz sonra yeniden dene.', bekliyor: 'Sunucuya şu an ulaşılamadı. Biraz sonra yeniden dene.',
      cakisma: 'Şu an başka bir cihaz yazıyor. Biraz sonra yeniden dene.', mesgul: 'Eşitleme şu an sürüyor. Biraz sonra yeniden dene.'
    })[d] || 'Bu işlem şu an yapılamadı. Biraz sonra yeniden dene.';
  }
  function nedenMetni(s) { return sonucMetni(s.ayrinti || s.durum); }
  function katildiBildir() {
    CM.ui.bildir('Kayıtların bu cihaza geldi ve birleşti.');
    if (CM.ekran && CM.ekran.yenile) CM.ekran.yenile();
  }

  /* getir: kayıtları öbür cihazdan getirme yolu ("buraya getir"); ne olacağı o yola göre söylenir. → Promise<bool> */
  function veliPenceresi(getir, gun) {      // gun: yeniDonen (kutu iki seçenekli)
    var ui = CM.ui, el = ui.el;
    return new Promise(function (coz2) {
      var kutu = el('input', { type: 'checkbox', id: 'esVeli' });
      var p = ui.pencere({
        baslik: gun ? 'Cihazlarını bağlamadan önce' : getir ? 'Velinle birlikte bağla' : 'Velinle birlikte aç',
        icerik: [getir || gun ? null : el('p', 'Bu özelliği velinle birlikte aç.'),
          el('p', getir ? 'Bağlanınca buradaki kayıtların öbür cihazındakilerle birleşir ve kilitli olarak sunucumuza gider. Biz içini okuyamayız.' : 'Kayıtların kilitli olarak sunucumuza gider; kilidin anahtarı yalnız sende kalır.'),
          el('label', { for: 'esVeli', class: 'es-onay' }, kutu, el('span', kutuSoz(gun))), yasNot(gun)],
        eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: false }, { ad: 'Devam', tur: 'ana', tikla: function () { if (!kutu.checked) { kutu.focus(); return false; } }, deger: true }]
      });
      var ana = p.alt.lastChild; ana.disabled = true;
      kutu.addEventListener('change', function () { ana.disabled = !kutu.checked; });
      p.bitti.then(function (v) { coz2(v === true); });
    });
  }
  async function acAkisi() {
    var ui = CM.ui, onay = { tarih: new Date().toISOString().slice(0, 10), veli: false };
    /* Yaşı da sınavı da yazılmamış masa (kurulumu atlayan yetişkin olabilir): katılma ekranındaki kural burada da geçerli, kutu yerine tek satır. */
    var gerek = veliGerek(CM.veri.al('profil', {}));
    if (!(await sifreSor('Cihazlarını bağlamak için', 'Şifreni yaz; sonra yeni cihazındaki karekodu okutursun.', gerek === 'belirsiz' ? YAS_SATIR : ''))) return false;
    if (gerek === 'evet') { if (!(await veliPenceresi(false, yeniDonen([CM.veri.al('profil', {})])))) return false; onay.veli = true; }
    ui.bildir('Bağlanıyor…', { sure: 2500 });
    var s = await E.ac(onay);
    if (s.durum !== 'tamam') { ui.pencere({ baslik: 'Bağlanamadı', icerik: [CM.ui.el('p', nedenMetni(s)), CM.ui.el('p', { class: 'ikincil' }, 'Kayıtların bu cihazda duruyor.')], eylemler: [{ ad: 'Tamam', tur: 'ana' }] }); return false; }
    /* Önce yeni cihaz (1.1): karekodu 5 dakika yaşar; 28 karakter kâğıda yazılırken süresi doluyordu. Kurtarma kodu en sonda gösterilir; yeni cihaz bağlanmasa da gösterilir, çünkü bağ açıldı. */
    await yeniCihazPencere(true);
    await kodGoster(s.kod, { ilk: true }).bitti;
    return true;
  }

  /* KODU YENİLE: Cihazlarım kartından ve Bugün'deki cihaz kartından ("Ben değilim", "Emin değilim"). Eski kodla bağlı bütün cihazların bağı kopar;
     bu cihazda hiçbir kayıt değişmez. sec.kart: düğmenin kendisi ne olacağını söylediği için ayrıca onay penceresi açılmaz; şifre penceresi anlatır. → Promise<bool> */
  function kodYenile(sec) {
    var ui = CM.ui, el = ui.el; sec = sec || {};
    var sor = sec.kart ? Promise.resolve(true) : ui.onayla({ baslik: 'Kod yenilensin mi?', metin: 'Bu cihazın dışındaki bütün cihazların bağı kopar; kendi cihazlarını yeniden bağlarsın. Kayıtların bu cihazda kalır. Eski kod artık çalışmaz.', evet: 'Kodu yenile', hayir: 'Vazgeç' });
    function yap(yineDe) {
      ui.bildir('Kod yenileniyor…', { sure: 2500 });
      return E.yenile({ yineDe: yineDe === true }).then(null, function () { return { durum: 'yapilamadi' }; }).then(function (s) {
        if (s.durum === 'tamam') {
          cihazYeniBag();
          if (CM.ekran && CM.ekran.yenile) CM.ekran.yenile();
          kodGoster(s.kod, { yeni: true, eski: s.eski });
          return true;
        }
        if (s.yineDe) return yineDeSor(s, sec.kart).then(function (e) { return e ? yap(true) : false; });
        if (s.durum === 'buyuk' || s.durum === 'duraklat') return ui.pencere({ baslik: 'Kod yenilenemedi',
          icerik: [el('p', nedenMetni(s)), el('p', el('b', 'Bağlı cihazların bağı henüz kopmadı.'), ' Koparmak için bağlantıyı kapat. Kayıtların bu cihazda kalır.')],
          eylemler: [{ ad: 'Şimdi değil', tur: 'ikinci', deger: false }, { ad: 'Bağlantıyı kapat', tur: 'tehlike', deger: 'kapat' }] })
          .bitti.then(function (v) { return v === 'kapat' ? kapatYap().then(function (t) { if (CM.ekran && CM.ekran.yenile) CM.ekran.yenile(); return t; }) : false; });
        return ui.pencere({ baslik: 'Kod yenilenemedi', icerik: [el('p', nedenMetni(s)), el('p', el('b', 'Bağlı cihazların bağı henüz kopmadı.'), ' Kayıtların bu cihazda duruyor.')],
          eylemler: YENIDEN[s.durum] ? [{ ad: 'Kapat', tur: 'ikinci', deger: false }, { ad: 'Yeniden dene', tur: 'ana', deger: 'yeniden' }] : [{ ad: 'Tamam', tur: 'ana', deger: false }] })
          .bitti.then(function (v) { return v === 'yeniden' ? yap() : false; });
      });
    }
    return sor.then(function (e) {
      if (!e) return false;
      return sifreSor(sec.kart ? 'Bağlantıyı kesmek için' : 'Kodu yenilemek için', sec.kart
        ? 'Kodun yenilenir, bu cihazın dışındaki bütün cihazların bağı kopar. Kayıtların bu cihazda kalır. Tanımadığın bir cihaz varsa bugüne kadarki kayıtlarını görmüş olabilir. Devam etmek için profil şifreni yaz.'
        : 'Devam etmek için profil şifreni yaz.').then(function (ok) { return ok ? yap() : false; });
    });
  }
  E.kodYenile = kodYenile;
  /* Sunucudaki son kayıt bu cihazdakilerle birleşmedi (E.yenile → yineDe): nedeni ne olursa olsun kişi bağı buradan kesebilir. → Promise<bool> */
  function yineDeSor(s, kart) {
    var ui = CM.ui, el = ui.el;
    return ui.onayla({ baslik: kart ? 'Bağlantı yine de kesilsin mi?' : 'Kod yine de yenilensin mi?', hayir: 'Vazgeç', evet: kart ? 'Evet, bağlantıyı kes' : 'Evet, kodu yenile',
      metin: el('div', { class: 'yigin sik' },
        el('p', s.durum === 'cakisma' ? 'Şu an başka bir cihaz sürekli yazıyor. Sunucudaki son kayıt buraya alınamadı.'
          : 'Sunucudaki son kayıt bu cihazda açılamadı. Bozulmuş ya da masanın daha yeni bir sürümüyle yazılmış olabilir.'),
        el('p', el('b', 'Devam edersen öbür cihazların bağı kopar.'), ' Bu cihazdaki kayıtların aynen kalır.'),
        el('p', { class: 'ikincil' }, 'Öbür cihazında yazıp buraya gelmemiş kayıtların o cihazda kalır; yeniden bağlayınca birleşir. O cihaz artık sende değilse önce vazgeç, masayı kapatıp yeniden aç ve bir kez daha dene.')) });
  }
  /* Bağlantıyı kapat (Cihazlarım ve kodu yenileyemeyen pencere). → Promise<bool> */
  function kapatYap() {
    CM.ui.bildir('Bağlantı kapatılıyor…', { sure: 2500 });
    return E.kapat().then(null, function () { return { durum: 'yapilamadi' }; }).then(function (s) {
      if (s.durum === 'tamam') CM.ui.bildir('Bağlantı kapatıldı; kayıtların bu cihazda duruyor.');
      else CM.ui.bildir('Şu an kapatılamadı: ' + sonucMetni(s.durum), { tur: 'uyari' });
      return s.durum === 'tamam';
    });
  }

  function nedenSatir(metin) {
    var ui = CM.ui, el = ui.el;
    return el('details', { class: 'kt-neden' }, el('summary', 'Neden?', ui.simge('okasagi', { boyut: 18 })), el('div', { class: 'kt-neden-ic' }, el('p', metin)));
  }
  /* Ayarlar kartı. İçerik, durum IndexedDB'den okunduktan sonra çizilir; durum olaylarıyla tazelenir. */
  E.kart = function () {
    var ui = CM.ui, el = ui.el;
    var kart = el('section', { class: 'kart', id: 'bolum-esitle', 'aria-label': 'Cihazlarım' });
    var govde = el('div', { class: 'yigin sik' }), sonDurum = null, iptal = null, saatZaman = null;
    kart.appendChild(ui.baslik('telefon', 'Cihazlarım', { tabindex: '-1' })); kart.appendChild(govde);

    function dugmeler() { var a = el('div', { class: 'dugmeler' }); [].slice.call(arguments).forEach(function (x) { if (x) a.appendChild(x); }); return a; }
    /* Kart her durum değişiminde yeniden çizilir; kullanıcının açtığı bölümler (Neden?, Daha fazlası) açık kalsın. */
    var sonImza = null, zamanEl = null, zamanD = null;
    function ciz(d, yedekL) {
      /* Değişen bir şey yoksa kart yeniden kurulmaz; yalnız "son güncelleme" yazısı tazelenir (kart titremez, sayfa atmaz). */
      var cz = CM.cihazlar ? CM.cihazlar.liste().map(function (c) { return c.id + c.ad; }).join(',') : '';
      var b0 = E.durum(), fp0 = CM.fotoPaylas && CM.fotoPaylas.durum ? CM.fotoPaylas.durum().kalan : 0;
      var imza = JSON.stringify([d && Object.assign({}, d, { son: 0 }), (yedekL || []).length, b0.kod, b0.sorun, fp0, cz]);
      if (imza === sonImza && zamanEl && zamanEl.isConnected) { zamanEl.textContent = goreli(Math.max((d && d.son) || 0, b0.son || 0)); cihazZaman(); return; }
      sonImza = imza;
      var eskiH = govde.offsetHeight; if (eskiH) govde.style.minHeight = eskiH + 'px';
      cizIc(d, yedekL);
      g.requestAnimationFrame(function () { govde.style.minHeight = ''; });
      [].forEach.call(govde.querySelectorAll('details'), function (x) {
        var s = x.querySelector('summary'), ad = s ? s.textContent.trim() : '';
        if (acikHafiza[ad]) x.open = true;
        x.addEventListener('toggle', function () { acikHafiza[ad] = x.open; });
      });
    }
    /* Bağlı cihazlar: "3 cihaz bağlı" + her biri (bu cihaz başta). Uzun süredir açılmayan cihaz listeden çıkarılabilir. */
    var cihazSatirlar = [];
    function cihazZaman() { cihazSatirlar.forEach(function (x) { x[0].textContent = x[1].bu ? 'bu cihaz' : 'son açılış: ' + goreli(x[1].son); }); }
    function cihazListesi() {
      var L = CM.cihazlar.liste(); cihazSatirlar = [];
      var ul = el('ul', { class: 'cihaz-liste', 'aria-label': 'Bağlı cihazlar' });
      L.forEach(function (c) {
        var alt = el('span', { class: 'cihaz-alt' });
        cihazSatirlar.push([alt, c]);
        var eski = !c.bu && c.son && Date.now() - c.son > 30 * 86400000;
        var cik = eski ? ui.dugme('Listeden çıkar', { tur: 'sade', tikla: function () { CM.cihazlar.cikar(c.id); ui.bildir('Listeden çıkarıldı. O cihaz yeniden açılırsa yine görünür; tamamen ayırmak için Daha fazlası › “Kodu yenile”.', { sure: 5000 }); yukle(); } }) : null;
        ul.appendChild(el('li', { class: 'cihaz' + (c.bu ? ' bu' : '') }, ui.simge(c.tur === 'telefon' ? 'telefon' : c.tur === 'tablet' ? 'tablet' : 'bilgisayar', { boyut: 22 }),
          el('span', { class: 'cihaz-yazi' }, el('b', c.ad), alt), cik));
      });
      cihazZaman();
      return el('div', { class: 'cihaz-kutu' }, el('p', { class: 'cihaz-say' }, el('b', L.length + ' cihaz bağlı')), ul);
    }
    function cizIc(d, yedekL) {
      yedekL = yedekL || []; sonDurum = d; ui.bosalt(govde);
      if (!d) {
        govde.appendChild(el('p', 'Masanı telefonda, tablette ve bilgisayarda aynı anda kullan. Bir kez bağla; sonra her şey kendiliğinden aynı kalır.'));
        govde.appendChild(dugmeler(ui.dugme('Cihaz bağla', { tur: 'ana', simge: 'telefon', tikla: function () { baglaSecim().then(yukle); } })));
        govde.appendChild(nedenSatir('Kayıtların bu cihazda kilitlenir, öyle gönderilir; anahtar yalnız sende. Biz bile içini okuyamayız. Soru fotoğrafların, ders programın, profil resmin ve görünüm ayarların da gider; en son değiştiren cihaz geçerlidir. Bağlı cihazlar listesinde her cihaz türü, tarayıcısı ve son açıldığı zamanla görünür (ör. “iPhone · Safari”, “2 saat önce”). İstediğin an kapatırsın.'));
        return;
      }
      var bilgi = E.durum(), kod = bilgi.kod, metin = DURUM_METIN[kod] || 'Eşitlendi';
      if (kod === 'kapali') metin = d.kopuk ? DURUM_METIN.kopuk : (d.duraklat ? DURUM_METIN.duraklat : 'Eşitlendi');
      if (d.kopuk) metin = DURUM_METIN.kopuk; else if (d.duraklat) metin = DURUM_METIN.duraklat;
      var sonMs = Math.max(d.son || 0, bilgi.son || 0);
      zamanEl = el('span', null, goreli(sonMs));
      govde.appendChild(el('p', { 'aria-live': 'polite' }, el('b', (d.duraklat || d.kopuk) ? metin : 'Bağlı'), ' · son güncelleme: ', zamanEl));
      var sorun = d.kopuk ? SORUN_METIN.kopuk : (d.duraklat ? SORUN_METIN.duraklat : SORUN_METIN[kod]);
      if (sorun) govde.appendChild(ui.bilgi(sorun, 'uyari'));
      if (d.kopuk) {
        govde.appendChild(dugmeler(ui.dugme('Eski bağı kaldır', { tur: 'ana', tikla: function () { kapatYap().then(yukle); } })));
        return;
      }
      if (CM.cihazlar) govde.appendChild(cihazListesi());
      if (!d.duraklat) govde.appendChild(el('p', { class: 'ikincil' }, 'Bütün cihazların kendiliğinden aynı kalır; düğmeye basman gerekmez.'));
      var fp = CM.fotoPaylas && CM.fotoPaylas.durum ? CM.fotoPaylas.durum() : null;
      if (fp && fp.kalan) govde.appendChild(ui.bilgi(fp.kalan + ' fotoğraf, kilitli kutuda yer kalmadığı için yalnız çekildiği cihazda duruyor (önce en eski çözülmüş sorular bırakılır). Yazılı kayıtların hepsi taşınıyor.', 'uyari'));
      var b = [];
      if (d.duraklat) b.push(ui.dugme('Sürdür', { tur: 'ana', tikla: function () { E.surdur().then(yukle); } }));
      else b.push(ui.dugme('Yeni cihazını bağla', { tur: 'ana', simge: 'telefon', tikla: function () { yeniCihazPencere().then(yukle); } }));
      govde.appendChild(dugmeler.apply(null, b));
      var daha = ui.akordeon('Daha fazlası', el('div', { class: 'yigin sik' },
        d.duraklat ? null : dugmeler(ui.dugme('Şimdi güncelle', { tur: 'ikinci', simge: 'tekrar', tikla: function () { ui.bildir('Güncelleniyor…', { sure: 1500 }); E.esitle().then(function (s) { yukle(); if (s.durum === 'tamam') ui.bildir('Güncel.'); }); } })),
        dugmeler(ui.dugme('Kodu yenile', { tur: 'ikinci', tikla: yenileAkis })),
        el('p', { class: 'ikincil' }, 'Kodu yenilersen öbür cihazların bağı kopar; onları “Yeni cihazını bağla” ile yeniden bağlarsın.'),
        yedekL.length ? el('p', 'Bir güncellemeden sonra bir şey yanlış göründüyse kayıtlarını önceki hâline döndürebilirsin.') : null,
        yedekL.length ? dugmeler(ui.dugme('Önceki hâle dön', { tur: 'ikinci', tikla: geriDonAkis })) : null,
        CM.cihazlar && CM.cihazlar.izListe ? CM.cihazlar.izListe() : null,
        dugmeler(ui.dugme('Bağlantıyı kapat', { tur: 'tehlike', tikla: kapatAkis }))));
      govde.appendChild(daha);
    }
    /* Bağlı değilken tek düğme: kayıtlar öbür cihazdaysa oradan alır (geçici kod gösterir), buradaysa bu cihazı ilk cihaz yapıp kurtarma kodunu yazdırır.
       Soru "kayıtların nerede?" diye sorulur: iki cihaz da "getir"i seçerse ikisi de beklemede kalırdı. */
    function baglaSecim() {
      return ui.pencere({ baslik: 'Cihaz bağla', icerik: [el('p', 'Çalışma kayıtların hangi cihazında?'), el('p', { class: 'ikincil' }, 'İkisinde de varsa birini seç; kayıtların birleşir, hiçbiri silinmez.')],
        eylemler: [{ ad: 'Bu cihazda', tur: 'ikinci', deger: 'ilk' }, { ad: 'Öbür cihazımda: buraya getir', tur: 'ana', deger: 'getir' }] })
        .bitti.then(function (v) { return v === 'ilk' ? acAkisi() : v === 'getir' ? masamiGetir() : false; });
    }
    function yukle() { return Promise.all([E.durumOku(), E.yedekListe()]).then(function (r) { ciz(r[0], r[1]); }); }
    function yenileAkis() { kodYenile().then(yukle); }
    function kapatAkis() {
      ui.onayla({ baslik: 'Bağlantı kapatılsın mı?', metin: 'Sunucudaki kilitli kopya silinir. Bu cihazdaki kayıtların yerinde kalır; diğer cihazlardakiler de kendi cihazlarında kalır ama artık eşitlenmez.', evet: 'Bağlantıyı kapat', hayir: 'Vazgeç', tehlike: true }).then(function (e) {
        if (!e) return; return sifreSor('Bağlantıyı kapatmak için', 'Devam etmek için profil şifreni yaz.').then(function (ok) { if (ok) return kapatYap().then(yukle); });
      });
    }
    function geriDonAkis() {
      E.yedekListe().then(function (L) {
        if (!L.length) return;
        var secili = String(L[L.length - 1].i), ul = el('div', { class: 'yigin sik', role: 'radiogroup', 'aria-label': 'Dönülecek hâl' });
        L.slice().reverse().forEach(function (x, n) {
          var tarih = new Date(x.z), ad = tarih.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) + ' ' + tarih.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
          var r = el('input', { type: 'radio', name: 'esYedek', value: String(x.i), checked: n === 0, style: 'width:22px;height:22px;flex:none' });
          r.addEventListener('change', function () { secili = r.value; });
          ul.appendChild(el('label', { style: 'display:flex;gap:12px;align-items:center;min-height:44px;cursor:pointer' }, r, el('span', ad + ' · ' + x.ozet + (x.neden === 'donus' ? ' (dönmeden önceki hâlin)' : x.neden === 'yukleme' ? ' (yedek yüklemeden önceki hâlin)' : ''))));
        });
        var p = ui.pencere({ baslik: 'Eşitlemeden önceki hâle dön', icerik: [ul,
          ui.bilgi('Bu cihazdaki kayıtlar bu hâline döner. Sonraki eşitlemede diğer cihazların da bu hâle gelir. Şu anki hâlin de yedeklenir; istersen geri alırsın.', 'uyari')],
          eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: false }, { ad: 'Bu hâle dön', tur: 'tehlike', deger: true }] });
        p.bitti.then(function (v) {
          if (v !== true) return;
          sifreSor('Önceki hâle dönmek için', 'Kayıtların seçtiğin hâle döner. Devam etmek için profil şifreni yaz.').then(function (ok) {
            if (!ok) return;
            E.oncekineDon(+secili).then(function (s) { if (s.durum === 'tamam') { ui.bildir('Kayıtların seçtiğin hâle döndü. Şu anki hâlin de yedeklendi.'); if (CM.ekran && CM.ekran.yenile) CM.ekran.yenile(); } else ui.bildir('Dönülemedi.', { tur: 'uyari' }); yukle(); });
          });
        });
      });
    }
    if (E.oncekiKartKapat) E.oncekiKartKapat();   /* ekran yeniden çizildiyse eski kartın dinleyicisi ve zamanlayıcısı bırakılır (kaldırılmış kart bellekte kalmasın) */
    iptal = CM.olay.dinle('esitle-durum', function () { if (!kart.isConnected) { iptal(); clearInterval(saatZaman); return; } yukle(); });
    saatZaman = setInterval(function () { if (!kart.isConnected) { clearInterval(saatZaman); if (iptal) iptal(); return; } if (sonDurum) yukle(); }, 30000);
    E.oncekiKartKapat = function () { E.oncekiKartKapat = null; if (iptal) iptal(); clearInterval(saatZaman); };
    yukle();
    return kart;
  };

  /* DIŞARIDAN GELEN #ver=KOD ve #bagla=KOD ADRESİ HİÇBİR İŞLEM BAŞLATMAZ (23.12; güvenlik denetimi Y1, Y2). Eskiden bağlantı, "masanı ver" ya da "bağlan" penceresini kendiliğinden
     açıyordu: yabancı biri kendi kodunu bağlantı ya da karekod olarak yollayıp bir kutuyla bütün masayı alabilirdi. Şimdi adresteki kod OKUNMAZ, SAKLANMAZ, hiçbir alana yazılmaz;
     yalnız türü bilinir ve ne yapılacağını söyleyen tek pencere çıkar (düğmesi yalnız kapatır). Bağlama yalnız masanın içinden başlar: Ayarlar › Cihazlarım, kapıdaki "masamı getir". */
  var gelenBag = null, acilisBitti = false;                      // gelenBag: 'ver' | 'bagla' | null
  var ROL_SAYFA = /\/(veli|ogretmen)(\/|$)/.test((g.location && g.location.pathname) || '');
  function adresOku() {
    if (ROL_SAYFA) return false;
    var h = g.location && typeof g.location.hash === 'string' ? g.location.hash : '', m = /^#(bagla|ver)=/.exec(h);
    if (!m) return false;
    gelenBag = m[1];
    try { g.history.replaceState(null, '', g.location.pathname + g.location.search); } catch (e) { g.location.hash = ''; }   // kod adreste kalmasın
    return true;
  }
  adresOku();
  /* Masa gelmediyse (vazgeçildi, bağlanamadı) ya da gelen masada kurulum yoksa ilk kurulum şimdi açılır; bağlanma sırasında üst üste binmesin diye bekletilmişti (kabuk.js). */
  function kurulumGerekirse() {
    if ((CM.veri.al('profil', {}) || {}).kurulum || !CM.ilkgun || !CM.ilkgun.ac || (CM.ui && CM.ui.pencereAcik())) return;
    CM.ilkgun.ac();
  }
  /* Bağlantının açıklaması. masa: 'var' (bu cihaz bağlı) | 'bagsiz' (masa var, bağlı değil) | 'yok' (bu tarayıcıda masa kurulmamış; iPhone'da Kamera uygulaması Safari'yi açar,
     masa ana ekrandaki uygulamadadır). Tek açıklama cümlesi + tek uyarı. → {baslik, icerik} */
  var BASKASI = 'Bu bağlantıyı sana başkası gönderdiyse bir şey yapma; hiçbir şey verilmedi.';
  var GELEN_SOZ = {
    ver: { var: 'Kendi yeni cihazını bağlıyorsan Ayarlar › Cihazlarım › “Yeni cihazını bağla”yı aç ve oradaki “Kamerayla okut”a bas.',
      yok: 'Masan ana ekrandaki Masadayım’daysa onu aç ve Ayarlar › Cihazlarım › “Yeni cihazını bağla”dan “Kamerayla okut”a bas.' },
    bagla: { var: 'Bu cihaz zaten bağlı; bir şey yapman gerekmez.', bagsiz: 'Öbür cihazındaki masanı buraya getirmek için Ayarlar › Cihazlarım › “Cihaz bağla”ya bas.',
      yok: 'Öbür cihazındaki masanı buraya getirmek için ana sayfadaki “Başka cihazımda var”a bas.' }
  };
  E.gelenAnlat = function (masa) {
    var t = GELEN_SOZ[gelenBag] ? gelenBag : 'ver', s = GELEN_SOZ[t];
    return { baslik: 'Bu bağlantı cihaz bağlamaz', icerik: [CM.ui.el('p', s[masa] || s.yok), CM.ui.bilgi(BASKASI, 'uyari')] };
  };
  E.getirVar = function () { try { return g.sessionStorage.getItem('cm-bagla-iste') === '1'; } catch (e) { return false; } };
  function gelenGoster() {
    if (!gelenBag || !CM.ui) return Promise.resolve();
    return durumOku().then(null, function () { return null; }).then(function (d) {
      if (!gelenBag || CM.ui.pencereAcik()) { gelenBag = null; return; }    // açık pencere bölünmez; bağlantı zaten hiçbir şey yapmaz
      var a = E.gelenAnlat(d && !d.kopuk ? 'var' : gelenBag === 'ver' ? 'yok' : 'bagsiz'); gelenBag = null;
      return CM.ui.pencere({ baslik: a.baslik, icerik: a.icerik, eylemler: [{ ad: 'Tamam', tur: 'ana' }] }).bitti;
    });
  }
  function acilisKoprusu() {
    acilisBitti = true;
    if (!E.destek) return;
    var iste = false; try { iste = g.sessionStorage.getItem('cm-bagla-iste') === '1'; g.sessionStorage.removeItem('cm-bagla-iste'); } catch (e) { /* yok say */ }
    if (iste) gelenBag = null;                                                // kişi kapıda "masamı getir"e bastı: yolu zaten doğru
    if (gelenBag) { setTimeout(function () { gelenGoster().then(kurulumGerekirse); }, 900); return; }
    if (!iste) return;
    setTimeout(function () {
      E.acikMi().then(function (acik) {
        if (acik) { kurulumGerekirse(); return; }
        /* Kapıdaki "Başka cihazımdaki masamı getir": profil az önce şifreyle açıldı, şifre yeniden sorulmaz. Şifresiz masada önce koruma. */
        (sifreliMi() ? Promise.resolve(true) : korumaIste(KATIL_KORU)).then(function (ok) { return ok ? getirDevam() : false; }).then(kurulumGerekirse);
      });
    }, 900);
  }

  /* Bağlama bağlantısıyla açıldıysa tanıtım, açılış sahnesi ve ilk gün turu beklenmez; açıklama hemen gelir. */
  E.bekleyenVar = function () { return !!gelenBag; };
  /* Masa açıkken aynı sekmede açılan bağlantı da aynı açıklamayı görür. */
  if (g.addEventListener) g.addEventListener('hashchange', function () { if (adresOku() && acilisBitti && E.destek) gelenGoster().then(null, function () { /* yok say */ }); });
  E.kodYap = kodYap; E.kodCoz = kodCoz; E.kodBicimle = kodBicimle;
  /* Veli ve öğretmen eşitlemesinin (esitlerol.js) ortak araçları: kod biçimi, şifreleme, ağ kapısı, kamera. Öğrenci masasının sırrı, durumu ve kayıtları burada YOKTUR. */
  E.cekirdek = { kodYap: kodYap, kodCoz: kodCoz, kodBicimle: kodBicimle, hexYaz: hexYaz, hexBayt: hexBayt, sifrele: sifrele, coz: coz, istek: istek, turetGecici: turetGecici,
    kodYazi: kodYazi, kodAlani: kodAlani, kameraEk: kameraEk, eslesBekle: E.eslesBekle, destek: E.destek };
  CM.esitleCekirdek = E.cekirdek;
  /* Rol sayfasında CM.esitle bırakılmaz: orada öğrenci masasının eşitlemesine bakan ortak dosyalar (veri, otoguncel, ayarpaylas) eskisi gibi davranır. */
  if (ROL_SAYFA) CM.esitle = undefined;
  /* Denemeler için iç işlevler (uygulama kodu kullanmaz) */
  E._saf = { kodYap: kodYap, kodCoz: kodCoz, kodBicimle: kodBicimle, turet: turet, sifrele: sifrele, coz: coz, birlestir: birlestir, kanonVeri: kanonVeri, veriOzet: veriOzet, kanon: kanon, kayipBul: kayipBul, mezarTemizle: mezarTemizle, hexYaz: hexYaz, tur: tur };
  E._sifirla = function () { dbSoz = null; calisiyor = false; bellek = null; baslatildi = false; turetOnbellek = { hex: null, soz: null }; izinZaman = 0; hataSay = 0; durumBilgi = { acik: false, kod: 'kapali', son: 0, sorun: null }; };
  E._kaldiKaydet = kaldiKaydet; E._baslat = baslat; E._acilisKoprusu = acilisKoprusu; E._eslesKullanilan = function () { return eslesKullanilan; }; E._durumBilgi = function () { return durumBilgi; };

  /* Veli ve öğretmen sayfasında yalnız ortak araçlar kullanılır: öğrenci masasının eşitlemesi orada HİÇ başlamaz. */
  if (!ROL_SAYFA && g.CM && CM.olay && CM.olay.dinle) {
    CM.olay.dinle('acilis-bitti', function () { baslat().then(acilisKoprusu); });
  }
})();
