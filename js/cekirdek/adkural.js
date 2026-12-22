/* Masadayım · ad kuralı (ortak, küçük): arkadaş/hayvan adı ve odadaki not için küfür süzgeci ve ad uzunluğu.
   Odam ekranı tembel yüklenir; bu dosya açılışta gelir, böylece ad başka yerden yazılsa da aynı süzgeç çalışır. Ad hiçbir sunucuya gitmez.
   KURAL  Yeni yazılan ad: 2–20 harf (harf, boşluk, tire, kesme işareti); öneri ad yoktur; boş bırakılırsa ad kalkar.
          Kayıttaki eski ad bu uzunluk kuralına göre değiştirilmez (1 harfli eski ad aynen kalır): kayıt okurken denetle(ad),
          yeni yazılırken denetle(ad, {yeni:true}) çağrılır; küfür süzgeci ikisinde de çalışır. */
(function () {
  'use strict';
  var g = typeof window !== 'undefined' ? window : globalThis;
  var CM = g.CM = g.CM || {};
  var AD_EN = 20, AD_EN_AZ = 2;

  /* ---- hayvan adı süzgeci: masa sunucusundaki pano süzgecinin küfür kuralının istemci karşılığı (ad sunucuya gitmediği için burada denetlenir).
     Katlama aynıdır: küçük harf; ş ç ğ ö ü şapkasız; 'ı' korunur. Sayı-harf kaçamağı (s1kt1r), araya konan işaret (s.i.k), harf tekrarı (siktirrr) çözülür.
     Listeler düz yazıyla durmasın diye 13 harf kaydırılmıştır (sunucudaki PANO_RED_* ve PANO_SUPHE_* ile aynı sözcükler). */
  function r13(s) { return s.replace(/[a-z]/g, function (c) { return String.fromCharCode((c.charCodeAt(0) - 97 + 13) % 26 + 97); }); }
  function kume(s) { var o = {}; r13(s).split(' ').forEach(function (w) { o[w] = 1; }); return o; }
  var RED_TAM = kume('bebfch bebfchaha bebfchyne xnucr crmrirax tning voar lneenx gnfnx gnffnx nzpvx nzpıx nzvan nzvav nzvanxblvz nzvanxblnlvz nzx fvx fvxvx fvxvz fvxrlvz fvxrevz fvxgvz fvxgve fıxgıe lnifnx qnylnenx xnygnx snuvfr xnapvx xnapıx frersfvm anzhffhm shpx shpxvat zbgureshpxre ovgpu nffubyr phag qvpxurnq tbg cvp nd nzıan');
  var RED_ONEK = r13('fvxgve fvxrlvz fvxrevz fvxgvz fvxvx bebfch tbgirera tbgyrx tbgha nzvanxbl lnifnx crmrir nzıanx nzvanx fvxgvt').split(' ');
  var RED_ICERIR = r13('bebfch crmrirax fvxgve fıxgıe lneenx nzpvx nzpıx xnucr tbgirera lnifnx qnylnenx nzvanxbl shpx').split(' ');
  var SUPHE_TAM = kume('fnynx ncgny trevmrxnyv trevmrxnyı qnatnynx rzorfvy nuznx ohqnyn hyna obx obxgna obxh ynarg ynargyv qrsby cvfyvx ermvy xnuergfva');
  var SUPHE_ONEK = r13('fnynx ncgny trevmrxny qnatnynx rzorfvy ohqnyn nuznx obxgna obxx obxo obxt').split(' ');
  var LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' };
  function sik3(t) { return t.replace(/(.)\1{2,}/g, '$1'); }
  function sik2(t) { return t.replace(/(.)\1+/g, '$1'); }
  var RED_TAM2 = {};
  Object.keys(RED_TAM).forEach(function (w) { if (w.length >= 3) RED_TAM2[sik2(w)] = 1; });
  function katla(s) {
    s = String(s).replace(/[\u200b-\u200f\u2060\u2066-\u2069\ufeff\u00ad]/g, '').replace(/\u0130/g, 'i').replace(/I/g, '\u0131').toLowerCase();
    try { s = s.normalize('NFKD'); } catch (e) { /* eski tarayıcı: şapkalar aşağıda elle katlanır */ }
    return s.replace(/[\u0300-\u036f]/g, '').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ö/g, 'o').replace(/ü/g, 'u');
  }
  function belirtecler(a) {
    var a2 = a.replace(/([a-z\u01310-9])[@$!](?=[a-z\u01310-9])/g, function (m, once) { return once + LEET[m.charAt(1)]; });
    var duz = a2.match(/[a-z\u01310-9]+/g) || [], coz = duz.map(function (t) {
      return /[a-z\u0131]/.test(t) && /[013457]/.test(t) ? t.replace(/[013457]/g, function (c) { return LEET[c]; }) : t;
    });
    var ek = [], seri = [], i;
    coz.concat(['']).forEach(function (t) {
      if (t.length === 1 && /[a-z\u0131]/.test(t)) { seri.push(t); return; }
      if (seri.length >= 3) ek.push(seri.join(''));
      seri = [];
    });
    for (i = 0; i < coz.length - 1; i++) {
      if (coz[i].length <= 3 && /^[a-z\u0131]+$/.test(coz[i]) && /^[a-z\u0131]+$/.test(coz[i + 1]) && coz[i].length + coz[i + 1].length >= 5) ek.push(coz[i] + coz[i + 1]);
    }
    return { duz: duz, coz: coz, ek: ek };
  }
  /* true → ad kullanılamaz (küfür ya da hakaret). */
  function kufurMu(metin) {
    var a = katla(String(metin).replace(/(^|[^a-zçğıöşüİ0-9])ş[iıİI]k(?![a-zçğıöşü0-9])/gi, '$1şxk')), b = belirtecler(a), b2 = belirtecler(a.replace(/\u0131/g, 'i'));
    var kesin = b.coz.concat(b.ek, b.duz).some(function (t) {
      var v = [t, sik3(t)], j, k;
      for (j = 0; j < v.length; j++) {
        if (RED_TAM[v[j]]) return true;
        for (k = 0; k < RED_ONEK.length; k++) if (v[j].indexOf(RED_ONEK[k]) === 0) return true;
        for (k = 0; k < RED_ICERIR.length; k++) if (v[j].indexOf(RED_ICERIR[k]) >= 0) return true;
      }
      return t.length >= 3 && !!RED_TAM2[sik2(t)];
    });
    if (kesin) return true;
    return b.coz.concat(b2.coz, b.ek).some(function (t) {
      if (SUPHE_TAM[t]) return true;
      for (var k = 0; k < SUPHE_ONEK.length; k++) if (t.indexOf(SUPHE_ONEK[k]) === 0) return true;
      return false;
    });
  }
  /* Adı temizler: görünmez/denetim karakterleri atılır, boşluklar tek boşluğa iner, en çok 20 harf. */
  function adTemizle(s) {
    var t = String(s == null ? '' : s).replace(/[\u200b-\u200f\u2060\u2066-\u2069\ufeff\u00ad]/g, '').replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim();
    var harf = Array.from ? Array.from(t) : t.split('');
    return harf.slice(0, AD_EN).join('').trim();
  }

  var HARF_RE = null;
  try { HARF_RE = new RegExp('\\p{L}', 'u'); } catch (e) { HARF_RE = /[A-Za-z\u00c0-\u024f]/; }
  function harfMi(c) { return HARF_RE.test(c); }
  function harfSay(s) { var n = 0; Array.from ? Array.from(String(s)).forEach(function (c) { if (harfMi(c)) n++; }) : String(s).split('').forEach(function (c) { if (harfMi(c)) n++; }); return n; }
  /* → {tamam, ad, ileti}. Boş ad geçerlidir (adı kaldırır). o.yeni: 2–20 harf kuralı da aranır. */
  function denetle(s, o) {
    var ad = adTemizle(s), harf, i, c;
    if (!ad) return { tamam: true, ad: '' };
    if (o && o.yeni) {
      harf = Array.from ? Array.from(ad) : ad.split('');
      for (i = 0; i < harf.length; i++) { c = harf[i]; if (!harfMi(c) && c !== ' ' && c !== '-' && c !== '\'' && c !== '\u2019') return { tamam: false, ad: ad, ileti: 'Adda yalnız harf olsun.' }; }
      if (harfSay(ad) < AD_EN_AZ) return { tamam: false, ad: ad, ileti: 'Ad en az 2 harf olsun.' };
    }
    if (kufurMu(ad)) return { tamam: false, ad: ad, ileti: 'Bu ad olmadı. Başka bir ad dene.' };
    return { tamam: true, ad: ad };
  }
  /* ---- 22.12: dışarıdan gelen kısa yazılar (ek çalışmanın kitap adı, gönderenin adı) ve öğretmene giden "Takıldım" notu.
     Gönderenin kim olduğu bilinemediği için süzgeç ÖĞRENCİNİN cihazında çalışır. iletisimVar: telefon, e-posta, bağlantı, sosyal medya adı.
     cagriVar: başka yerde konuşmaya çağıran sözler. gonderenAd / kitapAd: uygun değilse '' döner (yazı ekrana hiç konmaz). */
  var SAYI_SOZ = {}, UYG_TAM = {}, CAGRI = {};
  'sifir bir iki uc dort bes alti yedi sekiz dokuz on yirmi otuz kirk elli altmis yetmis seksen doksan yuz'.split(' ').forEach(function (w) { SAYI_SOZ[w] = 1; });
  'wp dm ig insta snap teleg tg fb whats'.split(' ').forEach(function (w) { UYG_TAM[w] = 1; });
  var UYG_ONEK = 'whatsap watsap vatsap telegram instagr snapcha tiktok discord facebook messenger skype'.split(' ');
  'ara arasana arayin beni bana sana seni mesaj numara numaram numarani telefon telefonum tel cep gel gelsene bulus bulusalim bulusuruz gorusalim goruselim goruselim konusalim konus konusuruz adres adresin adresini kimseye soyleme gizli gizlice foto fotograf fotografini resmini kamera canim askim tatlim guzelim ozelden yazsana evime evine'.split(' ').forEach(function (w) { CAGRI[w] = 1; });
  function sozler(s) { return katla(s).replace(/\u0131/g, 'i').match(/[a-z0-9]+/g) || []; }
  function duzYaz(s) { s = String(s == null ? '' : s).replace(/[\u200b-\u200f\u2060\u2066-\u2069\ufeff\u00ad]/g, ''); try { s = s.normalize('NFKC'); } catch (e) { /* eski tarayıcı */ } return s.replace(/[\u0660-\u0669]/g, function (c) { return c.charCodeAt(0) - 0x660; }); }
  function iletisimVar(s) {
    var t = duzYaz(s), sik = t.replace(/\s*\.\s*/g, '.').toLowerCase(), seri = 0;
    if (/@/.test(t) || /https?:|:\/\/|www\.|(^|[^a-z])t\.me(?![a-z])/.test(sik)) return true;
    if (/[a-z0-9\u00e7\u011f\u0131\u00f6\u015f\u00fc-]{2,}\.(com|net|org|edu|gov|tr|me|io|gg|co|app|link|ly|xyz|site|info|biz|tv|online|club|shop|page)(?![a-z\u00e7\u011f\u0131\u00f6\u015f\u00fc])/.test(sik)) return true;
    if (/(?:\d[\s\-.()\/+]{0,3}){7,}/.test(t)) return true;                     // "0 555 123 45 67"; virgülle ayrılan soru numaraları takılmaz
    return sozler(t).some(function (w, i, L) {
      if (i && UYG_ONEK.some(function (o) { return (L[i - 1] + w).indexOf(o) === 0; })) return true;      // "insta gram"
      seri = SAYI_SOZ[w] ? seri + 1 : 0;
      return seri >= 5 || !!UYG_TAM[w] || UYG_ONEK.some(function (o) { return w.indexOf(o) === 0; });
    });
  }
  function cagriVar(s) { return sozler(duzYaz(s)).some(function (w) { return !!CAGRI[w]; }); }
  function disYaziUygun(s) { return !iletisimVar(s) && !cagriVar(s) && !kufurMu(s); }
  var KISI_RE = null;
  try { KISI_RE = new RegExp("^\\p{L}[\\p{L}.'\u2019 -]{1,29}$", 'u'); } catch (e) { KISI_RE = /^[A-Za-z\u00c0-\u024f][A-Za-z\u00c0-\u024f.'\u2019 -]{1,29}$/; }
  function gonderenAd(s) { var t = duzYaz(s).replace(/\s+/g, ' ').trim(); return KISI_RE.test(t) && t.split(' ').length <= 4 && disYaziUygun(t) ? t : ''; }
  function kitapAd(s) { var t = duzYaz(s).replace(/\s+/g, ' ').trim(); return t && t.length <= 60 && (t.match(/\d/g) || []).length < 9 && disYaziUygun(t) ? t : ''; }
  /* Kitaptaki yer: "12", "34–41", "3, 5, 7". Başka hiçbir biçim gösterilmez. */
  function aralikAd(s) {
    var t = duzYaz(s).replace(/\s+/g, ' ').trim().replace(/\s*[-\u2013\u2014]\s*/g, '\u2013').replace(/\s*,\s*/g, ', ');
    if (!/^[1-9]\d{0,3}(\u2013[1-9]\d{0,3})?(, [1-9]\d{0,3}(\u2013[1-9]\d{0,3})?){0,2}$/.test(t)) return '';
    return t.split(', ').every(function (p) { var x = p.split('\u2013'); return +x[0] <= 2000 && (x.length < 2 || (+x[1] >= +x[0] && +x[1] - +x[0] <= 300)); }) ? t : '';
  }

  CM.adKural = { iletisimVar: iletisimVar, cagriVar: cagriVar, gonderenAd: gonderenAd, kitapAd: kitapAd, aralikAd: aralikAd, kufurMu: kufurMu, adTemizle: adTemizle, harfSay: harfSay, denetle: denetle, AD_EN: AD_EN, AD_EN_AZ: AD_EN_AZ };
})();
