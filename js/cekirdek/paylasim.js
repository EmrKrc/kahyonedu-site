/* Kahyon Çalışma Masası · CM.paylasim
   Sürümlü paylaşım şeması (v1): özet, ek çalışma, dinlenme önerisi.
   Kod biçimi: "1.d.<base64url>" (deflate-raw sıkıştırılmış JSON) ya da "1.j.<base64url>" (düz JSON).
   Veri adresin # parçasında taşınır; sunucuya gitmez. Şema belgesi: Ogrenci/paylasim_semasi_v1.md

   Bağlantıdan gelen veri GÜVENİLMEZDİR: coz() her alanı tür, uzunluk ve aralık olarak denetler,
   bilinmeyen alanları atar. Çözülen metinler ekrana yalnız textContent ile yazılmalıdır.
   CM.veri'ye yalnız ozetUret() bağımlıdır; veli ve öğretmen sayfaları bu dosyayı tek başına yükleyebilir. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};

  var SURUM = 1;
  var EN_UZUN_KOD = 12000;      // karakter; daha uzunu bağlantı olarak zaten taşınmaz
  var EN_BUYUK_JSON = 32768;    // bayt; açılmış veri sınırı (sıkıştırma bombasına karşı)

  var MESAJ = {
    eksik: 'Bu bağlantı eksik kopyalanmış görünüyor.',
    surum: 'Bu bağlantı uygulamanın daha yeni bir sürümüyle üretilmiş; sayfayı yenileyin.',
    sema: 'Bu bağlantının içeriği tanınmadı; yeni bir bağlantı isteyin.',
    destek: 'Bu tarayıcı bu bağlantıyı açamıyor; tarayıcınızı güncelleyin.',
    tur: 'Bu bağlantı başka bir iş için üretilmiş.',
    saat: 'Bu özetin tarihi ileride görünüyor. Cihazlardan birinin tarihi yanlış olabilir; düzeltip özeti yeniden isteyin.',
    uretim: 'Paylaşılacak bilgi hazırlanamadı.'
  };

  // Hata: Error + Türkçe .mesaj (ekranda gösterilecek) + .kod (eksik|surum|sema|destek|tur|saat|uretim) + .alan
  function hata(kod, alan) {
    var e = new Error(MESAJ[kod] || MESAJ.sema);
    e.mesaj = e.message;
    e.kod = kod;
    if (alan) e.alan = alan;
    return e;
  }

  /* ================= base64url ================= */
  var ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  var TERS = (function () {
    var t = {}, i;
    for (i = 0; i < 64; i++) t[ABC.charAt(i)] = i;
    return t;
  })();

  var b64url = {
    // Uint8Array → dolgusuz base64url metni
    yaz: function (bayt) {
      var s = '', i, n = bayt.length;
      for (i = 0; i + 2 < n; i += 3) {
        var u = (bayt[i] << 16) | (bayt[i + 1] << 8) | bayt[i + 2];
        s += ABC.charAt(u >>> 18) + ABC.charAt((u >>> 12) & 63) + ABC.charAt((u >>> 6) & 63) + ABC.charAt(u & 63);
      }
      if (n - i === 1) {
        s += ABC.charAt(bayt[i] >>> 2) + ABC.charAt((bayt[i] & 3) << 4);
      } else if (n - i === 2) {
        var k = (bayt[i] << 8) | bayt[i + 1];
        s += ABC.charAt(k >>> 10) + ABC.charAt((k >>> 4) & 63) + ABC.charAt((k & 15) << 2);
      }
      return s;
    },
    // base64url metni → Uint8Array; geçersiz karakter ya da uzunlukta null
    oku: function (metin) {
      if (typeof metin !== 'string') return null;
      var n = metin.length, kalan = n % 4;
      if (kalan === 1) return null;
      var cikti = new Uint8Array(Math.floor(n * 3 / 4)), yer = 0, tampon = 0, bit = 0, i;
      for (i = 0; i < n; i++) {
        var d = TERS[metin.charAt(i)];
        if (d === undefined) return null;
        tampon = (tampon << 6) | d;
        bit += 6;
        if (bit >= 8) { bit -= 8; cikti[yer++] = (tampon >>> bit) & 255; }
      }
      if (bit > 0 && (tampon & ((1 << bit) - 1)) !== 0) return null;   // artık bitler sıfır olmalı
      return cikti;
    }
  };

  /* ================= UTF-8 ve sıkıştırma ================= */
  function utf8Yaz(metin) { return new TextEncoder().encode(metin); }
  function utf8Oku(bayt) { return new TextDecoder('utf-8', { fatal: true }).decode(bayt); }

  function sikistirmaVar() {
    return typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
  }

  // Baytları bir dönüştürme akışından geçirir; çıktı sınırı aşılırsa reddeder.
  function akit(bayt, akis, sinir) {
    var yazar = akis.writable.getWriter();
    yazar.write(bayt).catch(function () {});
    yazar.close().catch(function () {});
    var okur = akis.readable.getReader(), parcalar = [], toplam = 0;
    function oku() {
      return okur.read().then(function (r) {
        if (r.done) {
          var cikti = new Uint8Array(toplam), yer = 0;
          parcalar.forEach(function (p) { cikti.set(p, yer); yer += p.length; });
          return cikti;
        }
        toplam += r.value.length;
        if (toplam > sinir) { okur.cancel().catch(function () {}); throw new Error('sinir'); }
        parcalar.push(r.value);
        return oku();
      });
    }
    return oku();
  }

  /* ================= Şema denetimi ================= */
  // Denetleyiciler hatalı değerde hata('sema', alan) fırlatır.
  var KONTROL = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060-\u2069\uFEFF]/g;
  var D_KIMLIK = /^[A-Za-z0-9_-]{1,40}$/;
  var D_KOD = /^[A-Za-z0-9_.-]{1,40}$/;
  var D_TARIH = /^(\d{4})-(\d{2})-(\d{2})$/;
  var D_ZAMAN = /^(\d{4})-(\d{2})-(\d{2})(T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?)?$/;

  function temizle(s) { return s.replace(KONTROL, '').replace(/\s+/g, ' ').trim(); }

  function metin(v, enCok, alan, bosOlur) {
    if (typeof v !== 'string') throw hata('sema', alan);
    var s = temizle(v);
    if (s.length > enCok || (!bosOlur && !s.length)) throw hata('sema', alan);
    return s;
  }
  function desenli(v, desen, alan) {
    if (typeof v !== 'string' || !desen.test(v)) throw hata('sema', alan);
    return v;
  }
  function tam(v, alt, ust, alan) {
    if (typeof v !== 'number' || !isFinite(v) || Math.floor(v) !== v || v < alt || v > ust) throw hata('sema', alan);
    return v;
  }
  function sayi(v, alt, ust, alan) {
    if (typeof v !== 'number' || !isFinite(v) || v < alt || v > ust) throw hata('sema', alan);
    return Math.round(v * 100) / 100;
  }
  function gunGecerli(y, a, g) {
    if (y < 2020 || y > 2100 || a < 1 || a > 12 || g < 1) return false;
    return g <= new Date(Date.UTC(y, a, 0)).getUTCDate();
  }
  function tarih(v, alan) {
    var m = typeof v === 'string' ? D_TARIH.exec(v) : null;
    if (!m || !gunGecerli(+m[1], +m[2], +m[3])) throw hata('sema', alan);
    return v;
  }
  function zaman(v, alan) {
    var m = typeof v === 'string' ? D_ZAMAN.exec(v) : null;
    if (!m || !gunGecerli(+m[1], +m[2], +m[3])) throw hata('sema', alan);
    return v;
  }
  function dizi(v, enCok, alan, fn) {
    if (!Array.isArray(v) || v.length > enCok) throw hata('sema', alan);
    return v.map(function (o, i) { return fn(o, alan + '[' + i + ']'); });
  }
  function demet(v, uz, alan) {
    if (!Array.isArray(v) || v.length !== uz) throw hata('sema', alan);
    return v;
  }
  function var_(n, ad) { return Object.prototype.hasOwnProperty.call(n, ad) && n[ad] !== undefined && n[ad] !== null; }


  /* ---------- Güçlü yanlar ve ilgi alanları (özetin isteğe bağlı bölümleri) ----------
     Güçlü yan: [kod, parametreler…]. Metin iki tarafta da AYNI şablondan üretilir (öğrenci "sen", veli/öğretmen üçüncü kişi);
     bağlantıda serbest metin yerine yalnız kod, sayı ve ders adı taşınır. Her cümlenin kanıtı vardır; olumsuz ya da kıyaslayan şablon yoktur.
     İlgi alanı: altı alandan en çok 3'ü (RIASEC yaklaşımı; puan taşınmaz). */
  function sy(n) { return String(n).replace('.', ','); }
  /* DERS ADI (23.12; O1). Özet imzasızdır ve ders adı bağlantıda yazı olarak gelir: sahte bir özet buraya istediği cümleyi koyup uygulamanın sözü gibi gösterebilirdi.
     Ad yalnız sınav verisindeki derslerden biriyse yazılır; değilse (ya da veri henüz inmediyse) cümle adsız kurulur. Kayıt ve bağlantı biçimi değişmez, eski özetler okunur. */
  var gyAd = { v: null, k: null, m: {} };
  function dersAdi(ad) {
    var S = CM.sinav, v = null, k = null;
    try { v = S && S.veri ? S.veri() : null; k = S && S.konuVerisi ? S.konuVerisi() : null; } catch (e) { v = null; }
    if (!v || !Array.isArray(v.programlar)) return null;
    if (gyAd.v !== v || gyAd.k !== k) {
      gyAd = { v: v, k: k, m: Object.create(null) };
      var ekle = function (a) { a = String(a || '').replace(/\s+/g, ' ').trim(); if (a) gyAd.m[a.length > 40 ? a.slice(0, 39).trim() + '…' : a] = 1; };      // guclu.js ile aynı kısaltma
      v.programlar.forEach(function (p) {
        if (!p) return;
        var O = (p.oturumlar || []).filter(Boolean), on = O.map(function (o) { return String(o.ad || '').split(' · ')[0].split(' – ')[0].trim(); }).filter(Boolean);
        function ders(x) { if (!x || !x.ad) return; ekle(x.ad); on.forEach(function (o) { ekle(o + ' ' + x.ad); }); }      // "AYT Fizik" gibi (sinav.js · aktif)
        O.forEach(function (o) { (o.testler || []).forEach(function (t) { ders(t); ((t && t.dersler) || []).forEach(ders); }); });
        (p.branslar || []).forEach(ders);
      });
      Object.keys((k && k.dersler) || {}).forEach(function (d) { ekle(k.dersler[d] && k.dersler[d].ad); });
    }
    return gyAd.m[ad] === 1 ? ad : null;
  }
  var GY_SABLON = {
    ist: { t: 'snn', f: function (p, sen) { return { c: (p[0] ? p[0] + ' dersinde' : 'Bir derste') + ' istikrarlı' + (sen ? 'sın.' : '.'), k: 'Son ' + p[2] + ' haftada bu derse ' + p[1] + '\u00a0hafta çalıştı' + (sen ? 'n.' : '.') }; } },
    duz: { t: 'n', f: function (p, sen) { return { c: sen ? 'Düzenli çalışıyorsun.' : 'Düzenli çalışıyor.', k: 'Üst üste ' + p[0] + ' haftadır haftada en az 3 gün çalıştı' + (sen ? 'n.' : '.') }; } },
    zor: { t: 'n', f: function (p, sen) { return sen
      ? { c: 'Zor günlerde de masaya oturabiliyorsun.', k: 'Zor ya da rahat gün dediğin ' + p[0] + ' günde yine de çalıştın.' }
      : { c: 'Zor günlerde de çalışmayı sürdürüyor.', k: 'Zor ya da rahat gün olarak işaretlediği ' + p[0] + ' günde yine de çalıştı.' }; } },
    hiz: { t: 'sn', f: function (p, sen) { return { c: (p[0] ? p[0] + ' konularında' : 'Bir dersin konularında') + ' hızlı ilerli' + (sen ? 'yorsun.' : 'yor.'), k: 'Son 14 günde bu dersten ' + p[1] + ' konuyu çalıştı' + (sen ? 'n.' : '.') }; } },
    tek: { t: 'n', f: function (p, sen) { return { c: sen ? 'Tekrarı aksatmıyorsun.' : 'Tekrarı aksatmıyor.', k: p[0] + ' konunun en az 2 tekrarını tamamla' + (sen ? 'dın.' : 'dı.') }; } },
    din: { t: 'nn', f: function (p, sen) { return { c: sen ? 'Çalışmayı dinlenmeyle dengeliyorsun.' : 'Çalışmayı dinlenmeyle dengeliyor.', k: 'Haftalık planında ' + p[0] + ' dinlenme günü var; son 14 günde ' + p[1] + '\u00a0gün çalıştı' + (sen ? 'n.' : '.') }; } },
    den: { t: 'snnn', f: function (p, sen) { return { c: (p[0] || 'Bir derste') + (sen ? ' netin' : ' neti') + ' yükseliyor.', k: 'Son ' + p[3] + ' denemede ' + sy(p[1]) + ' → ' + sy(p[2]) + '\u00a0net.' }; } },
    soru: { t: 'n', f: function (p, sen) { return { c: sen ? 'Soru çözmeyi alışkanlık edindin.' : 'Soru çözmeyi alışkanlık edinmiş.', k: 'Son 30 günde ' + p[0] + '\u00a0soru çözdü' + (sen ? 'n.' : '.') }; } },
    hdf: { t: 'n', f: function (p, sen) { return { c: sen ? 'Günlük hedefine sık ulaşıyorsun.' : 'Günlük hedefine sık ulaşıyor.', k: 'Son 14 günün ' + p[0] + ' gününde hedefine ulaştı' + (sen ? 'n.' : '.') }; } }
  };
  /* Hâl işaretinden doğan güçlü yan (“zor”) yalnız öğrencinin kendi ekranında görünür: özete konmaz, eskiden gelmiş özetlerde de gösterilmez (“hâl notların asla paylaşılmaz”). */
  function gyPaylas(L) { return (Array.isArray(L) ? L : []).filter(function (x) { return !(Array.isArray(x) && x[0] === 'zor'); }); }
  /* gyYaz([kod, …], sen) → {c: cümle, k: kanıt} | null (tanınmayan ya da eksik parametre) */
  function gyYaz(x, sen) {
    var sb = Array.isArray(x) && GY_SABLON[x[0]];
    if (!sb || x.length - 1 !== sb.t.length) return null;
    var p = x.slice(1), i;
    for (i = 0; i < p.length; i++) if ((sb.t.charAt(i) === 'n') !== (typeof p[i] === 'number')) return null;
    for (i = 0; i < p.length; i++) if (sb.t.charAt(i) === 's') p[i] = dersAdi(p[i]);
    return sb.f(p, !!sen);
  }
  var ILGI = [
    { kod: 'uy', ad: 'Yapmak ve uygulamak', s: 'Elinle bir şey yapmaktan, onarmaktan, makine ya da doğayla uğraşmaktan hoşlanırsın.', o: 'Elle bir şey yapmaktan, onarmaktan, makine ya da doğayla uğraşmaktan hoşlanıyor.' },
    { kod: 'ar', ad: 'Araştırmak ve merak etmek', s: 'Merak ettiğin şeyi araştırmaktan, deneyip nedenini anlamaktan hoşlanırsın.', o: 'Merak ettiği şeyi araştırmaktan, deneyip nedenini anlamaktan hoşlanıyor.' },
    { kod: 'ya', ad: 'Yaratmak', s: 'Resim, yazı, müzik ya da tasarım gibi kendini anlattığın işlerden hoşlanırsın.', o: 'Resim, yazı, müzik ya da tasarım gibi kendini anlattığı işlerden hoşlanıyor.' },
    { kod: 'yd', ad: 'İnsanlara yardım etmek', s: 'İnsanlara bir şey öğretmekten, onları dinlemekten ve destek olmaktan hoşlanırsın.', o: 'İnsanlara bir şey öğretmekten, onları dinlemekten ve destek olmaktan hoşlanıyor.' },
    { kod: 'gi', ad: 'Girişim ve yönetim', s: 'Bir grubu yönlendirmekten, bir fikri anlatıp ikna etmekten, bir şey kurmaktan hoşlanırsın.', o: 'Bir grubu yönlendirmekten, bir fikri anlatıp ikna etmekten, bir şey kurmaktan hoşlanıyor.' },
    { kod: 'du', ad: 'Düzen ve planlama', s: 'Düzenli kayıt tutmaktan, plan yapmaktan, liste ve tablolarla çalışmaktan hoşlanırsın.', o: 'Düzenli kayıt tutmaktan, plan yapmaktan, liste ve tablolarla çalışmaktan hoşlanıyor.' }
  ];
  /* "Bu hafta bana nasıl destek olabilirsin?" (yalnız veli özetinde, öğrenci açarsa): hazır seçenekler + en çok 120 karakterlik serbest not.
     Seçenek metinleri iki tarafta aynıdır; bağlantıda yalnız kod taşınır. "Pazar 10 dakikası": üç soru sabittir, bağlantıda yalnız öğrencinin cevapları gider. */
  var DESTEK = [
    { kod: 'sessiz', ad: 'Akşamları evde sessiz bir ortam' },
    { kod: 'kitap', ad: 'Deneme kitabı ya da kaynak' },
    { kod: 'servis', ad: 'Servise ya da okula bırakılma' },
    { kod: 'cumartesi', ad: 'Cumartesi günü dinlenme' },
    { kod: 'pazar', ad: 'Pazar günü 10 dakikalık sakin bir sohbet' }
  ];
  var DESTEK_KOD = {};
  DESTEK.forEach(function (x) { DESTEK_KOD[x.kod] = true; });
  var PAZAR_SORU = ['Bu hafta neyi başardın?', 'Neyi zor buldun?', 'Gelecek hafta benden ne istersin?'];
  var ILGI_KOD = {};
  ILGI.forEach(function (x) { ILGI_KOD[x.kod] = true; });
  /* Yaş kuralı (20.12): 18 yaşından küçük ya da yaşı belirtilmemiş öğrencide güçlü yanlar ve ilgi alanları her paylaşımda KAPALI başlar;
     yalnız öğrenci açarsa gider. 18 ve üstünde varsayılan açıktır, öğrenci çıkarabilir. Yaş yalnız açıkça "Hayır" denince 18 ve üstü sayılır.
     LGS'de ve "küçüğüm"den vazgeçeli 30 gün olmayanda da kapalı başlar (ortak kural: CM.kucukMu, veri.js). */
  function kapaliBaslar(profil) { return !profil || (CM.kucukMu ? CM.kucukMu(profil) : profil.on8Alti !== false); }

  // Özet v1: yalnız bilinen alanlar, denetlenmiş olarak yeni nesneye alınır.
  function ozetDenetle(n) {
    var c = { v: 1, tip: 'ozet' };
    if (n.kime !== 'v' && n.kime !== 'o') throw hata('sema', 'kime');
    c.kime = n.kime;
    c.k = desenli(n.k, D_KIMLIK, 'k');
    c.a = var_(n, 'a') ? metin(n.a, 30, 'a', true) : '';
    if (var_(n, 'pr')) c.pr = desenli(n.pr, D_KOD, 'pr');
    c.ut = zaman(n.ut, 'ut');
    c.hb = tarih(n.hb, 'hb');

    if (var_(n, 'g')) {
      if (!Array.isArray(n.g) || n.g.length !== 7) throw hata('sema', 'g');
      c.g = n.g.map(function (x) { return tam(x, 0, 1440, 'g'); });
    }
    if (var_(n, 'og')) c.og = tam(n.og, 0, 10080, 'og');
    if (var_(n, 'hd')) c.hd = tam(n.hd, 0, 1440, 'hd');
    if (var_(n, 'sr')) c.sr = tam(n.sr, 0, 7, 'sr');
    if (var_(n, 'dn')) {
      c.dn = dizi(n.dn, 7, 'dn', function (x, a) { return tam(x, 0, 6, a); });
      c.dn = c.dn.filter(function (x, i) { return c.dn.indexOf(x) === i; });
    }
    if (var_(n, 'ih')) c.ih = dizi(n.ih, 20, 'ih', function (x, a) {
      demet(x, 2, a);
      return [metin(x[0], 40, a), tam(x[1], -1, 9999, a)];
    });
    if (var_(n, 'ds')) c.ds = dizi(n.ds, 20, 'ds', function (x, a) {
      demet(x, 2, a);
      return [metin(x[0], 40, a), tam(x[1], 0, 10080, a)];
    });
    if (var_(n, 'de')) c.de = dizi(n.de, 6, 'de', function (x, a) {
      demet(x, 3, a);
      return [tarih(x[0], a), metin(x[1], 40, a, true), sayi(x[2], -200, 500, a)];
    });
    if (var_(n, 'ko')) c.ko = dizi(n.ko, 20, 'ko', function (x, a) {
      demet(x, 3, a);
      var b = tam(x[1], 0, 2000, a), t = tam(x[2], 0, 2000, a);
      if (b > t) throw hata('sema', a);
      return [metin(x[0], 40, a), b, t];
    });
    if (var_(n, 'ts')) {
      if (!Array.isArray(n.ts) || n.ts.length !== 4) throw hata('sema', 'ts');
      c.ts = n.ts.map(function (x) { return tam(x, 0, 99999, 'ts'); });
    }
    // Zayıf konular yalnız öğretmen özetinde taşınır; veli özetinde gelirse atılır.
    if (var_(n, 'zk') && c.kime === 'o') c.zk = dizi(n.zk, 5, 'zk', function (x, a) { return metin(x, 60, a); });
    if (var_(n, 'od')) c.od = dizi(n.od, 20, 'od', function (x, a) {
      demet(x, 3, a);
      if (x[1] !== 'bitti' && x[1] !== 'surer') throw hata('sema', a);
      return [desenli(x[0], D_KIMLIK, a), x[1], x[2] === '' ? '' : tarih(x[2], a)];
    });
    // "Takıldım" notu (ek çalışma kimliği, en çok 200 karakter): yalnız öğrenci açarsa öğretmen ya da veli özetine girer. Eski sürümler bu alanı yok sayar.
    if (var_(n, 'ot')) c.ot = dizi(n.ot, 10, 'ot', function (x, a) {
      demet(x, 2, a);
      return [desenli(x[0], D_KIMLIK, a), metin(x[1], 200, a, true)];
    });
    if (var_(n, 'dd')) { if (!Array.isArray(n.dd) || n.dd.length !== 2) throw hata('sema', 'dd'); c.dd = [tam(n.dd[0], 0, 10080, 'dd'), tam(n.dd[1], 0, 99, 'dd')]; }
    if (var_(n, 'gy')) c.gy = dizi(n.gy, 6, 'gy', function (x, a) {
      var sb = Array.isArray(x) && x.length >= 1 && x.length <= 5 && typeof x[0] === 'string' && Object.prototype.hasOwnProperty.call(GY_SABLON, x[0]) ? GY_SABLON[x[0]] : null;
      if (!sb || x.length - 1 !== sb.t.length) throw hata('sema', a);
      return [x[0]].concat(x.slice(1).map(function (v, i) { return sb.t.charAt(i) === 'n' ? sayi(v, -1000, 100000, a) : metin(v, 40, a); }));
    });
    if (var_(n, 'il')) {
      c.il = dizi(n.il, 3, 'il', function (x, a) { if (typeof x !== 'string' || !ILGI_KOD[x]) throw hata('sema', a); return x; });
      c.il = c.il.filter(function (x, i) { return c.il.indexOf(x) === i; });
    }
    if (var_(n, 'it')) c.it = tarih(n.it, 'it');
    // Destek isteği ve Pazar 10 dakikası yalnız veli özetinde taşınır; öğretmen özetinde gelirse atılır.
    if (c.kime === 'v') {
      if (var_(n, 'bd')) {
        c.bd = dizi(n.bd, 6, 'bd', function (x, a) { if (typeof x !== 'string' || !DESTEK_KOD[x]) throw hata('sema', a); return x; });
        c.bd = c.bd.filter(function (x, i) { return c.bd.indexOf(x) === i; });
      }
      if (var_(n, 'bn')) c.bn = metin(n.bn, 120, 'bn', true);
      if (var_(n, 'pz')) {
        if (!Array.isArray(n.pz) || n.pz.length !== 3) throw hata('sema', 'pz');
        c.pz = n.pz.map(function (x) { return metin(x, 300, 'pz', true); });
      }
    }
    return c;
  }

  /* Ek çalışmanın türü (22.12). Öğretmen listeden seçer, cümleyi uygulama kurar: gönderenin serbest yazısı öğrencinin ekranına konmaz. */
  var ODEV_TUR = {
    cozum: 'Soru çözümü', tekrar: 'Konu tekrarı', t137: '1., 3. ve 7. gün tekrar', deneme: 'Deneme çöz, yanlışlarının nedenini yaz', paragraf: 'Süre tutarak paragraf',
    yanlis: 'Yanlış defterinden yeniden çöz', ozet: 'Konu özeti çıkar', kart: 'Formül ya da kural kartı hazırla', okuma: 'Okuma', yazma: 'Yazma çalışması'
  };
  /* Türü olmayan eski bağlantılar: hazır şablonların başlığı türe çevrilir, anlam kaybolmaz. */
  var ESKI_BASLIK = { 'Konu tekrarı: 20 soru': 'tekrar', 'Deneme çöz, yanlışlarının nedenini yaz': 'deneme', 'Konuyu 1-3-7. gün tekrar et': 't137', 'Paragraf: 15 soru, süre tutarak': 'paragraf',
    'Yanlış defterinden 10 soruyu yeniden çöz': 'yanlis', 'Haftalık konu özeti çıkar': 'ozet', 'Formül ya da kural kartı hazırla': 'kart' };
  /* odevCumle({tur, soru, dk, kitapAd}, {ders, konu}) → öğrencinin göreceği başlık. ders/konu: listedeki adlar (gönderenin yazısı değil). */
  function odevCumle(k, ad) {
    ad = ad || {};
    var tur = k.tur && Object.prototype.hasOwnProperty.call(ODEV_TUR, k.tur) ? ODEV_TUR[k.tur] : '';
    var miktar = k.soru ? k.soru + '\u00a0soru' : (k.dk ? k.dk + '\u00a0dakika' : '');
    function yaz(p) { return (p.filter(Boolean).join(' · ') || (k.kitapAd ? 'Kitap çalışması' : 'Ek çalışma')) + (miktar ? ': ' + miktar : ''); }
    var t = yaz([ad.ders, ad.konu, tur]);
    if (t.length > 80) t = yaz([ad.konu, tur]);
    return t.length > 80 ? t.slice(0, 79) + '…' : t;
  }

  /* Eski sürümde alınmış kayıtta gönderenin kendi cümlesi durur. Kayda dokunulmaz; yalnız ekranda, içinde numara/hesap/bağlantı,
     çocuğu çağıran ya da kötü söz olan yazı hiç gösterilmez (kalan yarım cümle de yabancının cümlesi olurdu). Bugün ekranı ve özet de bunu kullanır: bu dosya açılışta gelir. */
  function kodAd(tur, k) { try { var S = CM.sinav, x = !k || k in {} ? null : tur === 'ders' ? S.dersAd(k) : S.konu(k); return x ? x.ad || (typeof x === 'string' ? x : '') : ''; } catch (e) { return ''; } }
  CM.odevGoster = function (o) {
    if (!o || o.beyan) return o;
    var y = null;
    ['baslik', 'ders', 'konu', 'ogretmen', 'sinif', 'kitapAd', 'aralik'].forEach(function (a) {
      if (typeof o[a] !== 'string' || !o[a] || ((a === 'ders' || a === 'konu') && kodAd(a, o[a]))) return;
      var t = CM.adKural.eskiGizle(o[a], a === 'baslik') || (a === 'aralik' && CM.adKural.bolukNumara(o.soru, o[a])) ? '' : o[a]; if (t) return;
      if (!y) { y = Object.assign({}, o); y.suzuldu = true; }
      y[a] = a === 'baslik' ? '' : null;
    });
    if (y && !y.baslik) y.baslik = odevCumle(y, { ders: kodAd('ders', y.ders), konu: kodAd('konu', y.konu) });
    return y || o;
  };

  function odevDenetle(n) {
    var c = { v: 1, tip: 'odev' };
    c.id = desenli(n.id, D_KIMLIK, 'id');
    c.og = var_(n, 'og') ? metin(n.og, 40, 'og', true) : '';
    c.sn = var_(n, 'sn') ? metin(n.sn, 40, 'sn', true) : '';
    c.bs = metin(n.bs, 80, 'bs');
    if (var_(n, 'pr')) c.pr = desenli(n.pr, D_KOD, 'pr');
    if (var_(n, 'ders')) c.ders = metin(n.ders, 40, 'ders', true);
    if (var_(n, 'konu')) c.konu = metin(n.konu, 80, 'konu', true);
    if (var_(n, 'soru')) c.soru = tam(n.soru, 0, 2000, 'soru');
    if (var_(n, 'dk')) c.dk = tam(n.dk, 0, 1440, 'dk');
    if (var_(n, 'son')) c.son = tarih(n.son, 'son');
    if (typeof n.tr === 'string' && Object.prototype.hasOwnProperty.call(ODEV_TUR, n.tr)) c.tr = n.tr;   // bilinmeyen tür atılır (ileride eklenirse eski masa yine açar)
    if (n.ty === 1 && !c.tr) c.ty = 1;
    if (n.el === 1) c.el = 1;
    // Kitap ödevi (20.12, isteğe bağlı): kt kitap adı · ar aralık ("34–41") · br 'test'|'sayfa'. Eski masa bu alanları atar, ek çalışma yine açılır.
    if (var_(n, 'kt')) {
      c.kt = metin(n.kt, 60, 'kt');
      if (var_(n, 'ar')) c.ar = metin(n.ar, 20, 'ar', true);
      if (var_(n, 'br')) { if (n.br !== 'test' && n.br !== 'sayfa') throw hata('sema', 'br'); c.br = n.br; }
    }
    return c;
  }

  function oneriDenetle(n) {
    if (n.kimden !== 'veli') throw hata('sema', 'kimden');
    return { v: 1, tip: 'oneri', k: desenli(n.k, D_KIMLIK, 'k'), tarih: tarih(n.tarih, 'tarih'), kimden: 'veli' };
  }

  // Sürüm ve tip denetimi + ilgili şema; temizlenmiş YENİ nesne döner.
  function dogrula(n) {
    if (!n || typeof n !== 'object' || Array.isArray(n)) throw hata('sema', 'kök');
    if (typeof n.v !== 'number') throw hata('sema', 'v');
    if (n.v > SURUM) throw hata('surum');
    if (n.v !== SURUM) throw hata('sema', 'v');
    if (n.tip === 'ozet') return ozetDenetle(n);
    if (n.tip === 'odev') return odevDenetle(n);
    if (n.tip === 'oneri') return oneriDenetle(n);
    throw hata('sema', 'tip');
  }

  /* ================= Kodlama / çözme ================= */
  // nesne → "1.d.<base64url>" ya da "1.j.<base64url>". sec.kip:'j' sıkıştırmayı kapatır.
  function kodla(nesne, sec) {
    return Promise.resolve().then(function () {
      var temiz;
      try { temiz = dogrula(nesne); }
      catch (e) { var u = hata('uretim', e.alan); u.neden = e; throw u; }
      var ham = utf8Yaz(JSON.stringify(temiz));
      var duz = SURUM + '.j.' + b64url.yaz(ham);
      if ((sec && sec.kip === 'j') || !sikistirmaVar()) return duz;
      return akit(ham, new CompressionStream('deflate-raw'), EN_BUYUK_JSON * 2).then(function (dar) {
        var sikisik = SURUM + '.d.' + b64url.yaz(dar);
        return sikisik.length <= duz.length ? sikisik : duz;
      }, function () { return duz; });
    });
  }

  /* Yapıştırılan metin → {tur: 'p'|'odev'|'oneri'|null, kod} | null (23.12, P9). Üç biçim tanınır: yalnız kod, tam adres, içinde bağlantı geçen ileti
     ("Bu haftaki özetim: https://…/#p=KOD iyi akşamlar"). tur yalnız metinde "#p=", "#odev=" ya da "#oneri=" görülürse dolar; yalnız kodda null'dır
     (tür, kod çözülünce içindeki tip alanından anlaşılır: yapistirCoz). Kod ilk yabancı harfte biter; sondaki nokta cümlenin noktasıdır. Hiçbir şey çözmez. */
  function metindenOku(metin) {
    var s = String(metin == null ? '' : metin), m = /#(p|odev|oneri)=([A-Za-z0-9._%-]+)/.exec(s), kod;
    if (m) {
      kod = m[2];
      try { kod = decodeURIComponent(kod); } catch (e) { /* olduğu gibi kalsın */ }
      kod = kod.replace(/[^A-Za-z0-9._-]/g, '').replace(/\.+$/, '');
      return kod ? { tur: m[1], kod: kod } : null;
    }
    m = /(?:^|[^A-Za-z0-9._-])(\d{1,4}\.[dj]\.[A-Za-z0-9_-]{4,})(?![A-Za-z0-9_-])/.exec(s);
    return m ? { tur: null, kod: m[1] } : null;
  }

  // kod (ya da kodu içeren tam bağlantı ya da ileti metni) → denetlenmiş nesne. sec.tip verilirse tip de eşleşmelidir.
  function coz(kod, sec) {
    return cozKodlu(kod).then(function (x) {
      if (sec && sec.tip && x.nesne.tip !== sec.tip) throw hata('tur');
      return x.nesne;
    });
  }
  /* Yapıştırılan metni çözer → Promise<{tur: 'p'|'odev'|'oneri', kod, nesne}>. tur, çözülen içeriğin tipinden gelir (adres parçasına güvenilmez);
     kod, çözülen yalın koddur. Öğrenci masasındaki “Bağlantı yapıştır” ve adresle gelen bağlantı aynı kodla aynı yoldan geçer. */
  function yapistirCoz(metin) {
    return cozKodlu(metin).then(function (x) {
      return { tur: x.nesne.tip === 'odev' ? 'odev' : x.nesne.tip === 'oneri' ? 'oneri' : 'p', kod: x.kod, nesne: x.nesne };
    });
  }
  /* Önce ayıklanan kod denenir (ileti metni içindeki bağlantı); okunamazsa eski yol: bütün boşluklar atılır (satıra bölünmüş kod). */
  function cozKodlu(metin) {
    var aday = typeof metin === 'string' ? metindenOku(metin) : null;
    if (!aday) return cozTek(metin);
    return cozTek(aday.kod).catch(function (e) { if (!e || e.kod !== 'eksik') throw e; return cozTek(metin); });
  }
  function cozTek(kod) {
    var yalin = '';
    return Promise.resolve().then(function () {
      if (typeof kod !== 'string') throw hata('eksik');
      kod = kod.replace(/\s+/g, '');
      var kare = kod.indexOf('#');
      if (kare >= 0) {
        var okunan = adrestenOku(kod.slice(kare));
        if (!okunan) throw hata('eksik');
        kod = okunan.kod;
      }
      if (!kod || kod.length > EN_UZUN_KOD) throw hata('eksik');
      yalin = kod;
      var parca = kod.split('.');
      if (parca.length !== 3 || !/^\d{1,4}$/.test(parca[0])) throw hata('eksik');
      var surum = parseInt(parca[0], 10);
      if (surum > SURUM) throw hata('surum');
      if (surum < 1) throw hata('eksik');
      var kip = parca[1];
      if (kip !== 'd' && kip !== 'j') throw hata('eksik');
      var bayt = b64url.oku(parca[2]);
      if (!bayt || !bayt.length) throw hata('eksik');
      if (kip === 'j') {
        if (bayt.length > EN_BUYUK_JSON) throw hata('eksik');
        return bayt;
      }
      if (!sikistirmaVar()) throw hata('destek');
      return akit(bayt, new DecompressionStream('deflate-raw'), EN_BUYUK_JSON)
        .catch(function () { throw hata('eksik'); });
    }).then(function (bayt) {
      var nesne;
      try { nesne = JSON.parse(utf8Oku(bayt)); }
      catch (e) { throw hata('eksik'); }
      nesne = dogrula(nesne);
      if (ileriTarihli(nesne)) throw hata('saat');
      return { kod: yalin, nesne: nesne };
    });
  }
  /* İleri tarihli özet (23.12; O1). Kartta en yeni tarihli özet gösterilir: tarihi yıllar sonrası olan sahte bir özet hep en üstte kalır, gerçeği "eski" sayılırdı.
     Yalnız yeni açılan bağlantıda bakılır; kayıtlı özet ve yedek (dogrula) bu süzgeçten geçmez, hiçbir kayıt düşmez. 2 gün pay: saat dilimi ve küçük saat farkı. */
  function ileriTarihli(n) {
    if (!n || n.tip !== 'ozet') return false;
    var s = Date.now(), ut = Date.parse(n.ut), hb = Date.parse(n.hb);
    return ut > s + 2 * 864e5 || hb > s + 2 * 864e5;
  }

  /* ================= Bağlantı ================= */
  // Sayfa yolundan /calisma/ kökünü bulur: dosya adını atar, veli/ ve ogretmen/ alt klasöründen çıkar.
  function kokYol(yol) {
    yol = String(yol || '/').split('#')[0].split('?')[0];
    var son = yol.lastIndexOf('/');
    var dosya = yol.slice(son + 1);
    if (dosya && dosya.indexOf('.') < 0) yol += '/';     // ".../veli" → ".../veli/"
    else yol = yol.slice(0, son + 1);
    return yol.replace(/\/(veli|ogretmen)\/$/, '/');
  }

  var YOLLAR = { veli: 'veli/#p=', ogretmen: 'ogretmen/#p=', odev: '#odev=', oneri: '#oneri=' };

  // tur: 'veli' | 'ogretmen' | 'odev' | 'oneri' → tam bağlantı
  function baglanti(tur, kod) {
    if (!Object.prototype.hasOwnProperty.call(YOLLAR, tur)) throw hata('uretim', 'tur');
    var l = window.location;
    return l.protocol + '//' + l.host + kokYol(l.pathname) + YOLLAR[tur] + kod;
  }

  // location.hash → {tur:'p'|'odev'|'oneri', kod} | null   (ekran adresleri "#/…" null döner)
  function adrestenOku(parca) {
    var h = typeof parca === 'string' ? parca : window.location.hash;
    var m = /^#?(p|odev|oneri)=([^&]+)/.exec(h || '');
    if (!m) return null;
    var kod = m[2];
    try { kod = decodeURIComponent(kod); } catch (e) { /* olduğu gibi kalsın */ }
    kod = kod.replace(/\s+/g, '');
    return kod ? { tur: m[1], kod: kod } : null;
  }

  /* ================= Tarih yardımcıları (yerel gün) ================= */
  function iki(n) { return (n < 10 ? '0' : '') + n; }
  function gunYaz(d) { return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate()); }
  function gunOku(s) {
    var m = D_TARIH.exec(String(s || '').slice(0, 10));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function gunEkle(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function gunFarki(a, b) {   // b − a, tam gün (yaz saati geçişinden etkilenmez)
    return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
      Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
  }
  function pazartesi(d) { return gunEkle(d, -((d.getDay() + 6) % 7)); }

  function kes(s, n) { s = temizle(String(s == null ? '' : s)); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; }
  function sinirla(x, alt, ust) { x = Math.round(Number(x) || 0); return x < alt ? alt : x > ust ? ust : x; }

  function rastgeleKimlik() {
    if (CM.veri && typeof CM.veri.kimlik === 'function') {
      var k = CM.veri.kimlik();
      if (D_KIMLIK.test(k)) return k;
    }
    var b = new Uint8Array(9);
    window.crypto.getRandomValues(b);
    return b64url.yaz(b);
  }

  /* ================= Özet üretimi (öğrenci tarafı) ================= */
  function sinavdan(ad) {
    try {
      if (CM.sinav && typeof CM.sinav[ad] === 'function')
        return CM.sinav[ad].apply(CM.sinav, Array.prototype.slice.call(arguments, 1));
    } catch (e) { /* sınav verisi yüklenmemiş olabilir */ }
    return null;
  }

  // Konu ağacından [{id, ad}] düz liste (ağaç {uniteler:[…]} ya da doğrudan ünite dizisi olabilir).
  function konuListesi(dersKod) {
    var agac = sinavdan('konuAgaci', dersKod), cikti = [];
    var uniteler = Array.isArray(agac) ? agac : (agac && Array.isArray(agac.uniteler) ? agac.uniteler : []);
    uniteler.forEach(function (u) {
      (u && Array.isArray(u.konular) ? u.konular : []).forEach(function (k) {
        if (k && k.id != null) cikti.push({ id: String(k.id), ad: String(k.ad || '') });
      });
    });
    return cikti;
  }

  /* ozetUret({kime:'v'|'o', satirlar:{sure,ihmal,dersSure,deneme,konu,test,zayif,odev,dinlenme}, simdi?})
     → özet v1 nesnesi (kodla()'ya verilmeye hazır). satirlar verilmezse güçlü yan ve ilgi dışındaki satırlar açıktır; bu ikisi yalnız açıkça istenince girer (yaş kuralını çağıran ekran uygular: kapaliBaslar).
     Öğrencinin kendi yazdıkları (satirlar.takildi, .destek, .pazar) HİÇBİR özete kendiliğinden girmez, öğretmen dahil; yalnız öğrenci o satırı açtıysa girer.
     simdi (Date) yalnız sınama içindir. */
  function ozetUret(sec) {
    sec = sec || {};
    if (!CM.veri || typeof CM.veri.al !== 'function') throw hata('uretim', 'veri');
    var kime = sec.kime === 'o' ? 'o' : 'v';
    var st = sec.satirlar || { sure: 1, ihmal: 1, dersSure: 1, deneme: 1, konu: 1, test: 1, zayif: 1, odev: 1, dinlenme: 1 };
    var simdi = sec.simdi instanceof Date ? sec.simdi : new Date();
    var bugun = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate());
    var hb = pazartesi(bugun), hbYazi = gunYaz(hb), hsYazi = gunYaz(gunEkle(hb, 6));

    var profil = CM.veri.al('profil', {}) || {};
    var gunler = CM.veri.al('gunler', {}) || {};
    var testler = CM.veri.al('testler', []) || [];

    // Paylaşım kimliği: yoksa üretilir ve profile yazılır (veli/öğretmen aynı öğrenciyi bundan tanır).
    var k = profil.paylasimKimligi;
    if (typeof k !== 'string' || !D_KIMLIK.test(k)) {
      k = rastgeleKimlik();
      if (typeof CM.veri.degistir === 'function') {
        var yazildi = CM.veri.degistir('profil', function (p) { p = p || {}; p.paylasimKimligi = k; return p; }, {});
        if (yazildi && typeof yazildi.catch === 'function') yazildi.catch(function () {});
      }
    }

    var ozet = {
      v: 1, tip: 'ozet', kime: kime, k: k, a: kes((CM.veri.kisi && CM.veri.kisi.aktif() ? CM.veri.kisi.aktif().ad : '') || profil.takmaAd, 30),
      ut: simdi.toISOString().slice(0, 16) + 'Z', hb: hbYazi
    };
    if (typeof profil.program === 'string' && D_KOD.test(profil.program)) ozet.pr = profil.program;

    // Ders adları ve aktif ders listesi
    var dersler = sinavdan('dersler') || [], adlar = {}, aktif = [];
    dersler.forEach(function (d) {
      if (!d || d.kod == null || adlar[d.kod] !== undefined) return;
      adlar[d.kod] = d.ad || d.kod;
      aktif.push(String(d.kod));
    });
    function dersAd(kod) { return kes(adlar[kod] !== undefined ? adlar[kod] : kod, 40); }

    // Her dersin son çalışıldığı gün (oturum ya da test), bugüne kadar
    var sonCalisma = {}, bugunYazi = gunYaz(bugun);
    function isle(kod, gun) {
      if (kod == null || !gun || gun > bugunYazi) return;
      if (!sonCalisma[kod] || gun > sonCalisma[kod]) sonCalisma[kod] = gun;
    }
    Object.keys(gunler).forEach(function (gun) {
      var kayit = gunler[gun];
      if (!D_TARIH.test(gun) || !kayit || !Array.isArray(kayit.oturumlar)) return;
      kayit.oturumlar.forEach(function (o) { if (o && (Number(o.dk) || 0) > 0) isle(o.ders, gun); });
    });
    testler.forEach(function (t) { if (t) isle(t.ders, String(t.tarih || '').slice(0, 10)); });
    if (!aktif.length) aktif = Object.keys(sonCalisma);   // sınav verisi yoksa: çalışılmış dersler

    // Süre: bu haftanın günleri, günlük hedef, önceki hafta toplamı, çalışılan gün sayısı
    if (st.sure) {
      var g = [], i, onceki = 0;
      for (i = 0; i < 7; i++) {
        var bu = gunler[gunYaz(gunEkle(hb, i))], es = gunler[gunYaz(gunEkle(hb, i - 7))];
        g.push(sinirla(bu && bu.dk, 0, 1440));
        onceki += sinirla(es && es.dk, 0, 1440);
      }
      ozet.g = g;
      ozet.og = onceki;
      ozet.sr = g.filter(function (x) { return x > 0; }).length;
      if (profil.gunlukHedefDk != null) ozet.hd = sinirla(profil.gunlukHedefDk, 0, 1440);
    }

    // Dinlenme günleri: haftalık günler + bu haftaya düşen tek tek tarihler (0=Pazar … 6=Cumartesi)
    if (st.dinlenme) {
      var din = CM.veri.al('dinlenme', {}) || {}, dn = [];
      (Array.isArray(din.haftaGunleri) ? din.haftaGunleri : []).forEach(function (x) {
        if (typeof x === 'number' && x >= 0 && x <= 6 && Math.floor(x) === x && dn.indexOf(x) < 0) dn.push(x);
      });
      (Array.isArray(din.tarihler) ? din.tarihler : []).forEach(function (t) {
        var gun = String(t || '').slice(0, 10), d = gunOku(gun);
        if (d && gun >= hbYazi && gun <= hsYazi && dn.indexOf(d.getDay()) < 0) dn.push(d.getDay());
      });
      ozet.dn = dn.sort();
    }

    // İhmal edilen dersler: son 7 günde (bugün dahil) oturumu/testi olmayan aktif dersler
    if (st.ihmal) {
      var ih = [];
      aktif.forEach(function (kod) {
        var son = gunOku(sonCalisma[kod]);
        var fark = son ? gunFarki(son, bugun) : -1;       // -1: hiç çalışılmadı
        if (fark === -1 || fark >= 7) ih.push([dersAd(kod), Math.min(fark, 9999)]);
      });
      ih.sort(function (x, y) { return (y[1] < 0 ? 1e9 : y[1]) - (x[1] < 0 ? 1e9 : x[1]); });
      ozet.ih = ih.slice(0, 12);
    }

    // Haftalık ders süreleri
    if (st.dersSure) {
      var toplam = {}, j;
      for (j = 0; j < 7; j++) {
        var kayit = gunler[gunYaz(gunEkle(hb, j))];
        (kayit && Array.isArray(kayit.oturumlar) ? kayit.oturumlar : []).forEach(function (o) {
          var dk = o ? Math.round(Number(o.dk) || 0) : 0;
          if (dk > 0 && o.ders != null) toplam[o.ders] = (toplam[o.ders] || 0) + dk;
        });
      }
      ozet.ds = Object.keys(toplam).map(function (kod) { return [dersAd(kod), Math.min(toplam[kod], 10080)]; })
        .sort(function (x, y) { return y[1] - x[1]; }).slice(0, 12);
    }

    // Deneme gidişi: son 6 denemenin toplam neti. Yanlış kuralı sınav verisinden; bilinmiyorsa satır yazılmaz.
    if (st.deneme) {
      var prog = profil.program ? sinavdan('program', profil.program) : null;
      var goturur = prog && typeof prog.yanlisGoturur === 'number' ? prog.yanlisGoturur : null;
      if (goturur !== null) {
        var den = (CM.veri.al('denemeler', []) || []).filter(function (x) {
          return x && D_TARIH.test(String(x.tarih || '').slice(0, 10)) && x.sonuc && typeof x.sonuc === 'object';
        }).sort(function (x, y) { return String(x.tarih) < String(y.tarih) ? -1 : 1; }).slice(-6);
        var de = [];
        den.forEach(function (x) {
          var d = 0, y = 0;
          Object.keys(x.sonuc).forEach(function (kod) {
            var s = x.sonuc[kod] || {};
            d += Number(s.d) || 0; y += Number(s.y) || 0;
          });
          var net = Math.round((d - (goturur > 0 ? y / goturur : 0)) * 100) / 100;
          var gun = String(x.tarih).slice(0, 10);
          if (gunOku(gun) && gunGecerli(+gun.slice(0, 4), +gun.slice(5, 7), +gun.slice(8, 10)) && net >= -200 && net <= 500)
            de.push([gun, kes(x.ad, 40), net]);
        });
        ozet.de = de;
      }
    }

    // Konu ilerlemesi: ders başına [ad, çalışılan ya da pekişen konu sayısı, toplam konu]
    var konuAdi = {};   // konu kimliği → ad (zayıf konular için de kullanılır)
    var gizli = CM.veri.al('gizliKonular', []) || [], ozel = CM.veri.al('ozelKonular', []) || [];
    var durum = CM.veri.al('konular', {}) || {};
    var ko = [];
    if (st.konu || (st.zayif && kime === 'o')) {
      aktif.forEach(function (kod) {
        var liste = konuListesi(kod);
        ozel.forEach(function (o) { if (o && o.ders === kod && o.id != null) liste.push({ id: String(o.id), ad: String(o.ad || '') }); });
        var bitti = 0, sayi = 0, gorulen = {};
        liste.forEach(function (kn) {
          if (gorulen[kn.id]) return;          // CM.sinav.konuAgaci özel konuları zaten içerebilir
          gorulen[kn.id] = true;
          konuAdi[kn.id] = kn.ad;
          if (gizli.indexOf(kn.id) >= 0) return;
          sayi++;
          if (durum[kn.id] && Number(durum[kn.id].d) >= 1) bitti++;
        });
        if (sayi > 0) ko.push([dersAd(kod), Math.min(bitti, 2000), Math.min(sayi, 2000)]);
      });
    }
    if (st.konu && ko.length) ozet.ko = ko.slice(0, 20);

    // Haftalık test toplamı [soru, doğru, yanlış, boş]
    if (st.test) {
      var ts = [0, 0, 0, 0];
      testler.forEach(function (t) {
        var gun = t ? String(t.tarih || '').slice(0, 10) : '';
        if (gun < hbYazi || gun > hsYazi) return;
        var d = Math.max(0, Math.round(Number(t.d) || 0)), y = Math.max(0, Math.round(Number(t.y) || 0)),
          b = Math.max(0, Math.round(Number(t.b) || 0));
        ts[0] += d + y + b; ts[1] += d; ts[2] += y; ts[3] += b;
      });
      ozet.ts = ts.map(function (x) { return Math.min(x, 99999); });
    }

    // Zayıf konular (yalnız öğretmene): son 30 günde ≥20 soru ve başarı < %50, en çok 5
    // Analiz ekranıyla aynı ölçüt (son 10 gün iki kat ağırlıklı): takip kolu yüklüyse CM.takip.zayifKonular().
    var zkHazir = null;
    if (st.zayif && kime === 'o' && !sec.simdi && CM.takip && typeof CM.takip.zayifKonular === 'function') {
      try { zkHazir = CM.takip.zayifKonular().slice(0, 5).map(function (k) { return kes(k.ad, 60); }).filter(Boolean); } catch (e) { zkHazir = null; }
    }
    if (zkHazir) ozet.zk = zkHazir;
    else if (st.zayif && kime === 'o') {
      var esik = gunYaz(gunEkle(bugun, -29)), konuToplam = {};
      testler.forEach(function (t) {
        var gun = t ? String(t.tarih || '').slice(0, 10) : '';
        if (!t || t.konu == null || gun < esik || gun > bugunYazi) return;
        var kt = konuToplam[t.konu] || (konuToplam[t.konu] = { d: 0, n: 0 });
        var d = Math.max(0, Number(t.d) || 0);
        kt.d += d; kt.n += d + Math.max(0, Number(t.y) || 0) + Math.max(0, Number(t.b) || 0);
      });
      ozet.zk = Object.keys(konuToplam).filter(function (id) {
        var kt = konuToplam[id];
        return kt.n >= 20 && kt.d / kt.n < 0.5 && konuAdi[id];
      }).sort(function (x, y) {
        return konuToplam[x].d / konuToplam[x].n - konuToplam[y].d / konuToplam[y].n;
      }).slice(0, 5).map(function (id) { return kes(konuAdi[id], 60); });
    }

    // Güçlü yanlar (kanıtlı, olumlu) ve ilgi alanları (envanter yapıldıysa): yalnız öğrencinin kayıtlarından; çalışma notları girmez.
    if (st.guclu && CM.guclu && typeof CM.guclu.hesapla === 'function') {
      try { var gy = gyPaylas(CM.guclu.hesapla(simdi)); if (gy.length) ozet.gy = gy; } catch (e) { /* güçlü yanlar hesaplanamadıysa özet yine gider */ }
    }
    if (st.ilgi && CM.ilgi && typeof CM.ilgi.sonuc === 'function') {
      try {
        var il = CM.ilgi.sonuc();
        if (il && Array.isArray(il.a) && il.a.length) { ozet.il = il.a.slice(0, 3); if (D_TARIH.test(String(il.t || '').slice(0, 10))) ozet.it = String(il.t).slice(0, 10); }
      } catch (e) { /* yok say */ }
    }

    // Bu hafta destek isteği ve Pazar 10 dakikası (yalnız veli özeti, yalnız bu haftanın kaydı)
    if (kime === 'v' && st.destek) {
      var di = CM.veri.al('destekIstek', {}) || {};
      if (di.hafta === hbYazi) {
        var kodlar = (Array.isArray(di.secim) ? di.secim : []).filter(function (x, i, A) { return typeof x === 'string' && DESTEK_KOD[x] && A.indexOf(x) === i; });
        var bnot = kes(di.not, 120);
        if (kodlar.length) ozet.bd = kodlar;
        if (bnot) ozet.bn = bnot;
      }
    }
    if (kime === 'v' && st.pazar) {
      var pz = CM.veri.al('pazar10', {}) || {};
      if (pz.hafta === hbYazi && Array.isArray(pz.cevap) && pz.cevap.some(function (x) { return typeof x === 'string' && x.trim(); })) {
        ozet.pz = [0, 1, 2].map(function (i) { return kes(pz.cevap[i], 300); });
      }
    }

    // Ek çalışma durumu (son 10 ek çalışma)
    if (st.odev) {
      var odSon = (CM.veri.al('odevler', []) || []).filter(function (o) {
        return o && typeof o.id === 'string' && D_KIMLIK.test(o.id);
      }).slice(-10);
      ozet.od = odSon.map(function (o) {
        var gun = o.bitti ? String(o.bitti).slice(0, 10) : '';
        if (gun && !(D_TARIH.test(gun) && gunOku(gun) && gunGecerli(+gun.slice(0, 4), +gun.slice(5, 7), +gun.slice(8, 10)))) gun = '';
        return [o.id, o.bitti ? 'bitti' : 'surer', gun];
      });
      // "Takıldım" notu (öğrencinin serbest yazısı): alıcı kim olursa olsun yalnız öğrenci satırı açtıysa girer. Biten ek çalışmanın notu gitmez.
      // 18 yaşından küçükte (CM.kucukMu) yalnız işaret gider: eskiden yazılmış not cihazda durur, özete girmez (23.12; O3).
      if (st.takildi) {
        var ot = odSon.filter(function (o) { return !o.bitti && o.takildi && typeof o.takildi === 'object'; })
          .map(function (o) { return [o.id, kapaliBaslar(CM.veri.al('profil', {})) ? '' : kes(o.takildi.not, 200)]; });
        if (ot.length) ozet.ot = ot;
      }
    }

    // Dışarıdan ders: yalnız haftalık süre ve bekleyen ödev sayısı (hoca adı, konu ve ödev metni girmez)
    if (st.dis && CM.disders && typeof CM.disders.ozetBilgi === 'function') {
      try { var db = CM.disders.ozetBilgi(); if (db) ozet.dd = [db.dk, db.od]; } catch (e) { /* özet dışarıdan ders satırı olmadan gider */ }
    }

    return dogrula(ozet);
  }

  /* Öğrenci, özetini öğretmenine nasıl iletir? Paylaşımın son adımı ve öğretmenin öğrenciye yazdığı yönerge AYNI cümleyi buradan okur.
     ("Nasıl kullanılır?" ayrı sayfadır, bu dosyayı yüklemez; aynı cümle js/cekirdek/nasil.js'te de yazılıdır.) */
  var KANAL = 'Okulunun ya da kursunun resmî kanalından ilet. Özel mesajla gönderme, herkesin gördüğü bir gruba yazma. Böyle bir kanal yoksa göndermen gerekmez.';

  /* ================= Ek çalışma ve öneri üretimi ================= */
  /* odevUret({id?, ogretmen, sinif, baslik, pr?, ders?, konu?, soru?, dk?, sonTarih?}) → ek çalışma v1 nesnesi.
     Kısa adlar (og, sn, bs, son) da kabul edilir. Geçersiz alanda hata fırlatır (kod 'uretim'). */
  function odevUret(o) {
    o = o || {};
    function sec() { for (var i = 0; i < arguments.length; i++) if (o[arguments[i]] != null) return o[arguments[i]]; return undefined; }
    var n = { v: 1, tip: 'odev', id: o.id != null ? o.id : rastgeleKimlik() };
    n.og = String(sec('og', 'ogretmen') || '');
    n.sn = String(sec('sn', 'sinif') || '');
    n.bs = String(sec('bs', 'baslik') || '');
    if (o.pr != null && o.pr !== '') n.pr = o.pr;
    if (o.ders != null && o.ders !== '') n.ders = String(o.ders);
    if (o.konu != null && o.konu !== '') n.konu = String(o.konu);
    if (o.soru != null && o.soru !== '') n.soru = Number(o.soru);
    if (o.dk != null && o.dk !== '') n.dk = Number(o.dk);
    var son = sec('son', 'sonTarih');
    if (son != null && son !== '') n.son = String(son).slice(0, 10);
    if (o.tur) n.tr = String(o.tur); else if (o.turYok) n.ty = 1;                 // öğretmen türü bilerek kaldırdı
    if (o.elle) n.el = 1;                                                          // ders ya da konu elle yazıldı: öğrencide görünmez, eldekini de silmez
    var kt = sec('kt', 'kitapAd'), ar = sec('ar', 'aralik');
    if (kt != null && kt !== '') { n.kt = String(kt); if (ar != null && ar !== '') n.ar = String(ar); n.br = sec('br', 'birim') === 'sayfa' ? 'sayfa' : 'test'; }
    try { return dogrula(n); }
    catch (e) { var u = hata('uretim', e.alan); u.neden = e; throw u; }
  }

  /* odevKaydi(odevV1) → öğrencinin `odevler` koleksiyonuna eklenecek kayıt (mimari §2 biçimi). */
  function odevKaydi(n) {
    n = odevDenetle(n);
    var k = {
      id: n.id, ogretmen: n.og, sinif: n.sn, baslik: n.bs, ders: n.ders || null, konu: n.konu || null,
      soru: n.soru != null ? n.soru : null, dk: n.dk != null ? n.dk : null, sonTarih: n.son || null,
      alindi: new Date().toISOString(), bitti: null
    };
    var tur = n.tr || (Object.prototype.hasOwnProperty.call(ESKI_BASLIK, n.bs) ? ESKI_BASLIK[n.bs] : null);
    if (tur) k.tur = tur; else if (n.ty) k.turYok = true;
    if (n.kt) { k.kitapAd = n.kt; k.aralik = n.ar || ''; k.birim = n.br || 'test'; }
    return k;
  }

  /* oneriUret({k, tarih}) → veli dinlenme önerisi v1. k = öğrencinin paylaşım kimliği, tarih = 'YYYY-AA-GG' ya da Date. */
  function oneriUret(o) {
    o = o || {};
    var t = o.tarih instanceof Date ? gunYaz(o.tarih) : String(o.tarih || '').slice(0, 10);
    try { return dogrula({ v: 1, tip: 'oneri', k: o.k, tarih: t, kimden: 'veli' }); }
    catch (e) { var u = hata('uretim', e.alan); u.neden = e; throw u; }
  }

  CM.paylasim = {
    SURUM: SURUM,
    kodla: kodla,
    coz: coz,
    dogrula: dogrula,
    ozetUret: ozetUret,
    odevUret: odevUret,
    ODEV_TUR: ODEV_TUR,
    odevCumle: odevCumle,
    odevEskiTur: function (b) { return typeof b === 'string' && Object.prototype.hasOwnProperty.call(ESKI_BASLIK, b) ? ESKI_BASLIK[b] : null; },
    odevKaydi: odevKaydi,
    oneriUret: oneriUret,
    baglanti: baglanti,
    adrestenOku: adrestenOku,
    metindenOku: metindenOku,
    yapistirCoz: yapistirCoz,
    gyYaz: gyYaz, gyPaylas: gyPaylas,
    ILGI: ILGI,
    DESTEK: DESTEK,
    PAZAR_SORU: PAZAR_SORU,
    KANAL: KANAL,
    kapaliBaslar: kapaliBaslar,
    // Sınama için saf yardımcılar
    _b64url: b64url,
    _kokYol: kokYol,
    _pazartesi: pazartesi
  };
})();
