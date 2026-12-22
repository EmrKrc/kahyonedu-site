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
  /* yalnizKesin: eski kayıttaki başlık için; "Budala", "Lanetli ev", "have got" ve "Pic A" gibi ders sözleri takılmaz. */
  function kufurMu(metin, yalnizKesin) {
    if (yalnizKesin) metin = String(metin).replace(/(^|[^A-Za-z\u00c0-\u024f])(?:got|pics?|bok|cock|dick)(?![A-Za-z\u00c0-\u024f])/gi, '$1x');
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
    if (kesin || yalnizKesin) return !!kesin;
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
  /* ---- iletisimBul: "Takıldım" notu ve eski kayıtların gösterimi. → null | {parca, kesin}
     kesin: telefon, e-posta, bağlantı, hesap adı (not kaydedilmez; eski kayıtta o yazı gösterilmez).
     kesin değil: "Instagram", "çözdüm.Net" gibi; nota engel olmaz, çocuğa bir kez sorulur. Sıradan ders cümlesi takılmaz. Örnekler: kapi_241/iletisim_dene.js */
  var UZANTI = 'com|net|org|edu|gov|k12|tr|me|io|gg|co|app|link|ly|xyz|site|info|biz|tv|online|club|shop|page|be';
  var ADRES_RE = new RegExp('[a-z0-9\u00e7\u011f\u0131\u00f6\u015f\u00fc_-]+(?:\\.[a-z0-9\u00e7\u011f\u0131\u00f6\u015f\u00fc_-]+)*\\s?\\.\\s?(' + UZANTI + ')(?![a-z0-9\u00e7\u011f\u0131\u00f6\u015f\u00fc])(\\/\\S+)?', 'gi');
  var AYRAC = '[\\s\\-\u2013.,:;*_/()]{0,3}', SAYI_RE = new RegExp('\\+?\\(?\\d(?:' + AYRAC + '\\d)*', 'g');
  var RAKAM = { sifir: 0, bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9 }, ONLUK = { on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50, altmis: 60, yetmis: 70, seksen: 80, doksan: 90 };
  var SAYI_PAR = /altmis|yetmis|seksen|doksan|yirmi|sekiz|dokuz|sifir|otuz|kirk|elli|dort|alti|yedi|yuz|bir|iki|bes|uc|on/g;
  function telMi(g, ham) {                                                      // g: rakam öbekleri ["0","555","123"]
    var b = g.join(''), arti = /^\+/.test(ham), i, artan = true;
    if (b.length < 10) return 0;
    for (i = 1; i < g.length; i++) if (+g[i] <= +g[i - 1]) artan = false;
    if (g.length >= 4 && artan) return 0;                                       // "5 8 11 14 17 20": dizi ya da soru sırası
    if (g.length >= 4 && /\d\.\s/.test(ham) && g.every(function (x) { return x.length <= 2; })) return 0;      // "5. 7. 9. 12."
    if (/^\d{1,3}(?:[.\s]\d{3}){2,}$/.test(ham) && !/^0/.test(ham) && g.length !== 3) return 0;                 // 5.000.000.000
    if (/0{6,}$/.test(b) || (ham.match(/(?:^|[^\d])0[.,]\d/g) || []).length > 1) return 0;                    // yuvarlak sayı, ondalıklar
    if (/(?:^|\D)(?:0?[1-9]|[12]\d|3[01])[.\/\-](?:0?[1-9]|1[0-2])[.\/\-](?:19|20)\d\d(?!\d)/.test(ham)) return 0;     // tarih ve saat
    if (/^(?:0090|90)?0?5\d{9}$/.test(b) || /^(?:0090|90)?0[2348]\d{9}$/.test(b)) return 2;
    if (arti && g.length > 1 && b.length <= 15) return 2;
    return /^[2-4]\d{2}[2-9]\d{6}$/.test(b) && g.length >= 3 && g[0].length === 3 && g[1].length === 3 ? 1 : 0;      // 212 555 12 34
  }
  function telBul(t) {
    var m, i, j, g, L, yer, k, ham, son, SAYISOZ = /^\s*(?:say[\u0131i]|soru|basamak|rakam|terim|dizi|\u00f6r\u00fcnt|toplam|de\u011fer)/i;
    SAYI_RE.lastIndex = 0;
    while ((m = SAYI_RE.exec(t))) {
      g = []; L = /\d+/g; while ((k = L.exec(m[0]))) g.push([k[0], k.index]);
      if (telMi(g.map(function (x) { return x[0]; }), m[0].trim()) === 0 && g.length >= 4 && g.every(function (x, n) { return !n || +x[0] > +g[n - 1][0]; })) continue;
      for (i = 0; i < g.length; i++) for (j = g.length; j > i; j--) {            // sayı dizisinin içinde bir numara: "4. soru 0555 …"
        if (g.slice(i, j).reduce(function (a, x) { return a + x[0].length; }, 0) < 10) break;
        yer = i ? g[i][1] : 0; ham = m[0].slice(yer, g[j - 1][1] + g[j - 1][0].length); k = telMi(g.slice(i, j).map(function (x) { return x[0]; }), ham);
        if (k) { son = t.slice(m.index + yer + ham.length); return { parca: ham.trim(), kesin: k === 2 && !(!/^[+(]?0/.test(ham) && SAYISOZ.test(son)) }; }
      }
    }
    return null;
  }
  function yaziTel(L) {                                                         // "sıfır beş yüz elli beş yüz yirmi üç kırk beş altmış yedi"
    var bas = -1, par = [], i, p, w;
    function bak(son) {
      var g = [], s = null, k, o; if (par.length < 6) return null;
      par.forEach(function (x) {
        k = RAKAM[x]; o = ONLUK[x];
        if (x === 'yuz') { if (s && s.y === 1 && s.n > 1) { s.n *= 100; s.y = 3; } else { g.push(s = { n: 100, y: 3 }); } }
        else if (o) { if (s && s.y === 3) { s.n += o; s.y = 2; } else g.push(s = { n: o, y: 2 }); }
        else if (s && s.y > 1 && k) { s.n += k; s.y = 0; }
        else g.push(s = { n: k, y: 1 });
      });
      g = g.map(function (x) { return String(x.n); });
      return telMi(g, g.join(' ')) === 2 ? { parca: L.slice(bas, son).join(' '), kesin: true } : null;
    }
    for (i = 0; i <= L.length; i++) {
      w = i < L.length ? sozler(L[i]).join('') : ''; p = w.match(SAYI_PAR);
      if (p && p.join('') === w) { if (!par.length) bas = i; par = par.concat(p); }
      else { p = bak(i); if (p) return p; par = []; }
    }
    return null;
  }
  var HESAPLI = /^(?:whatsap|watsap|vatsap|telegram|instagr|1nstagr|snapcha|tiktok|discord|facebook|skype)|^(?:wp|insta|1nsta|snap|teleg|fb|whats|dm|ig|tg|sc|dc|bip|signal|steam|roblox|youtube|reels\w*|messenger|twitter)$/;
  var UYG_AD = /^(?:whatsap|watsap|vatsap|telegram|instagr|1nstagr|snapcha|tiktok|discord|facebook|skype)|^(?:wp|insta|1nsta|teleg|whats)$/;
  var KONU_SOZ = /^(?:mesaj\w*met|metn|metin|kullan|hakk|graf|soru|reklam|haber|sirket|parca|yazis|konulu|rna|kural|bagim)/;
  var CAGIR = /^(?:yaz\w*|at|atsana|atar\w*|gel\w*|ekle\w*|ulas\w*|takip\w*|bul|konus\w*)$/;
  function hesapMi(h) { return /^[a-z][a-z0-9._]*$/i.test(h) && h.length >= 4 && (/_/.test(h) || (/\d/.test(h) && !/^(?:h2o|co2|kpss\d*|lgs\d*|yks\d*)$/i.test(h) && /[a-z]{3}/i.test(h))) || (/^\d+[a-z]{3,}$/i.test(h) && h.length >= 5); }
  function yaziDuz(s) { return duzYaz(s).replace(/[\ufe0f\u20e3]/g, '').replace(/(^|[^A-Za-z\u00c0-\u024f\d])[Oo](?=\s?5\d\d)/g, '$10'); }      // emoji rakam, "O555"
  function iletisimBul(s) {
    var t = yaziDuz(s), olasi = null, m, i, L, w, e, y, d, sonra, x, tek;
    m = /\S*[^\s\d]@\S*|\S*@[^\s\d]\S*/.exec(t) || /\S*(?:https?:|:\/\/|www\.)\S*/i.exec(t) || /(?:^|\s)[\w.\u00c0-\u024f]{2,}#\d{4}(?!\d)/.exec(t); if (m) return { parca: m[0].trim(), kesin: true };
    m = /(?:^|[^a-z\u00c0-\u024f])((?:insta\w*|\u0131nsta\w*|whats\w*|telegram|snap\w*|tik\s?tok|discord|wp|ig)\s*[:=]\s*[a-z]\S{2,}|(?:dc|sc|tg)\s*[:=]\s*(?=\S{5})[a-z]\w*[._\d]\S*)/i.exec(t.replace(/\u0130/g, 'I')); if (m) return { parca: m[1], kesin: true };      // "insta: ali"
    ADRES_RE.lastIndex = 0;
    while ((m = ADRES_RE.exec(t))) {
      e = m[1].toLowerCase(); x = m[0].toLowerCase(); d = /\s/.test(m[0].replace(/\/.*$/, '')); if (/\.(?:gov|edu|k12|bel|tsk|pol)(?:\.tr)?(?:\/|$)/.test(x)) continue;
      if (m[2] && !/^\d+$/.test(m[0].split('.')[0]) || (!d || /^com$/.test(e)) && /^(?:com|gg|ly|xyz|app|link|shop|be|tr|k12)$/.test(e) && /[a-z]{2}/.test(x.split(/[.\s]/)[0]) && (e !== 'be' || /^youtu\.be/.test(x)) && (e !== 'tr' || /\.(?:com|net|org|gen|web|info|biz|tv|name|av|dr)\.tr/.test(x))) return { parca: m[0].trim(), kesin: true };
      if (!d && /[a-z\u00e7\u011f\u0131\u00f6\u015f\u00fc]{3}/.test(x) && x === m[0] && !olasi) olasi = m[0];                           // "bitki.net": sorulur; "çözdüm.Net" (büyük harf) yeni cümledir
    }
    m = telBul(t); if (m) { if (m.kesin) return m; olasi = olasi || m.parca; }
    L = t.match(/[0-9A-Za-z\u00c0-\u024f_]+/g) || []; m = yaziTel(L); if (m) return m;
    for (i = 0; i < L.length; i++) {
      w = sozler(L[i]).join(''); y = i; x = L[i];
      if (w.length === 1 && /[a-z]/.test(w)) { tek = w; while (y + 1 < L.length && /^[a-z]$/.test(sozler(L[y + 1]).join(''))) { y++; tek += sozler(L[y]).join(''); } if (/^(?:insta(?:gram)?|whatsapp|telegram|snap)$/.test(tek)) return { parca: L.slice(i, y + 1).join(' '), kesin: true }; y = i; }
      if (/^(?:gmail|hotmail|icloud)$/.test(w) && i + 1 < L.length && KONU_SOZ.test(sozler(L[i + 1]).join(''))) { olasi = olasi || x; continue; }      // "gmail konulu metin"
      if (/^(?:gmail|hotmail|icloud)$/.test(w)) return { parca: L.slice(Math.max(0, i - 1), i + 2).join(' '), kesin: true };
      sonra = y + 1 < L.length ? sozler(L[y + 1]).join('') : '';
      if (/^(?:instagram|whatsapp|watsapp|watsap|tiktok|snapchat)$/.test(w + sonra) && w !== 'instagram' && sonra) { x = L[y] + ' ' + L[y + 1]; w += sonra; y++; }
      if (!HESAPLI.test(w)) { if (/^[a-z\u00c0-\u024f]{3,}[a-z0-9]*_[a-z0-9_]{2,}$/i.test(L[i]) && !olasi) olasi = L[i]; continue; }
      if (/^(?:dan|den|tan|ten|da|de|ta|te|ya|ye|a|e|im|m|i|hesab\w*|adim|adi|kanal\w*|uzerinden)$/.test(sonra = y + 1 < L.length ? sozler(L[y + 1]).join('') : '')) { y++; }
      e = y + 1 < L.length ? L[y + 1] : ''; d = sozler(e).join('');
      if (hesapMi(e)) return { parca: x + ' ' + e, kesin: true };
      m = i ? sozler(L[i - 1]).join('') : '';
      if (/^(?:dm|ig|tg|sc|dc|bip|signal|steam|roblox|snap|fb)$/.test(w)) { if (!/^\d+$/.test(m) && (w === 'dm' ? /^(?:at|atsana|atar\w*|yaz|yazsana|yazin|gel|kutu\w*)$/ : CAGIR).test(d) && !/^(?:kac|cm|mm|m)$/.test(m)) return { parca: x + ' ' + e, kesin: true }; continue; }
      if (/^(?:youtube|reels|messenger|twitter)/.test(w)) { if (CAGIR.test(d)) olasi = olasi || x + ' ' + e; continue; }
      if (KONU_SOZ.test(d) || /^mesaj/.test(d) && y + 2 < L.length && KONU_SOZ.test(sozler(L[y + 2]).join(''))) continue;
      if (CAGIR.test(d) || (UYG_AD.test(w) && y > i && CAGIR.test(d))) return { parca: x + ' ' + e, kesin: true };
      olasi = olasi || x;
    }
    return olasi ? { parca: olasi, kesin: false } : null;
  }
  /* Çocuğu başka yere çağıran, bilgisini isteyen ya da korkutan kesin sözler. Yalnız ESKİ kaydın gösteriminde kullanılır: geçerse o yazının tamamı gösterilmez (kayıt durur). */
  var CAGRI_KESIN = /(?:^|[^a-z])(?:(?:kimseye|annene|babana|ailene|ogretmenine|hocana) soyleme|kimse(?:ler)? (?:bilmesin|duymasin|gormesin)|aramizda (?:kalsin|sir)|sir olsun|sirrimiz|okul(?:un|dan)? (?:cikis|arka)[a-z]* (?:[a-z]+ )?(?:bekle|gel|bulus)|(?:beni|seni) (?:bekle|alirim|alayim)|arkasina gel|(?:bize|yanima|arabama|disari) (?:gel|bin|cik)(?![a-z]{2})|adresin(?:i|izi)? (?:yaz|at|gonder|soyle|ver|ne)(?![a-z]{2})|numaran(?:i|izi)? (?:yaz|at|gonder|soyle|ver|ne)(?![a-z]{2})|nerede oturuyorsun|kac yasindasin|sifren(?:i|iz|izi)? (?:yaz|at|gonder|soyle|ver|ne)(?![a-z]{2})|kart(?:in|inin)? numara(?:sini|ni|si)? (?:yaz|at|gonder|soyle|ver)|(?:annen|baban)[a-z]* kart|linke tikla|kanalima|hediye (?:kazan|verec|alac)|para (?:verec|gonder)|robux|v-?bucks|oyun parasi|dm'?(?:den|dan) (?:yaz|gel)|salak|aptal(?! kutu)|gerizekali|kullanici ad(?:im|i:)|seni (?:seviyorum|oldur)|kendini oldur|intihar et|geber|cok guzelsin|beni ara(?![a-z]{2})|bana (?:ozelden )?(?:yaz(?![a-z]{3})|ulas|mesaj)|ozelden (?:yaz|konus)|gizlice (?:gel|yaz|bulus|konus)|(?:bulusalim|goruselim)(?![^a-z]*(?:mi[^a-z]+)?(?:kelime|sozcu|fiil|eki|cumle|diyalog|konusma metn))|evime|evine gel|yalniz gel|tek basina gel|parka gel|(?:foto|fotograf|resm|video)[a-z]* (?:at|gonder|yolla)(?![a-z]{4}))/;
  function cagriKesin(s) { var k = katla(duzYaz(s)).replace(/\u0131/g, 'i').replace(/\s+/g, ' '); return CAGRI_KESIN.test(k) || CAGRI_KESIN.test(k.replace(/([a-z])[.\-_*]+(?=[a-z])/g, '$1').replace(/([a-z])([0134])(?=[a-z])/g, function (h, a, b) { return a + { 0: 'o', 1: 'i', 3: 'e', 4: 'a' }[b]; })); }
  /* Eski kaydın gösterimi (paylasim.js): yazı ekrana konmasın mı? Kaynak kayıtta kaldığı için burada şüpheli de gizlenir. baslik: öğretmenin cümlesi, yalnız numara/adres/hesap biçimindeki şüphe gizler. */
  var ESKI_HESAP = /(?:^|[^a-z])(?:ig|insta|instagram|snap|snapchat|tik ?tok|telegram|discord|wp|whatsapp)(?:'?(?:dan|den|tan|ten|da|de))?[\s:;=.\-]+([a-z][\w.]{2,})/;
  function sozRakam(k) {                                                        // "0bes55 123 45 altmis yedi" → "0555 123 45 67"
    return k.replace(/(^|[^a-z])(?:(iki|uc|dort|bes|alti|yedi|sekiz|dokuz)\s?)?yuz(?:\s?(on|yirmi|otuz|kirk|elli|altmis|yetmis|seksen|doksan)(?![a-hj-z]))?(?:\s?(bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz))?(?![a-z])/g, function (h, o, y, a, b) { return o + ((y ? RAKAM[y] : 1) * 100 + (a ? ONLUK[a] : 0) + (b ? RAKAM[b] : 0)); })
      .replace(/(^|[^a-z])(on|yirmi|otuz|kirk|elli|altmis|yetmis|seksen|doksan)(?:\s?(bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz))?(?![a-z])/g, function (h, o, a, b) { return o + (ONLUK[a] + (b ? RAKAM[b] : 0)); })
      .replace(/(^|[^a-z])(sifir|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz)(?![a-z])/g, function (h, o, a) { return o + RAKAM[a]; });
  }
  function eskiGizle(s, baslik) {
    if (kufurMu(s, true) || cagriKesin(s)) return true;
    var b = iletisimBul(s), k, m, g, i, artan = true;
    if (b && (b.kesin || !baslik || /\.|_/.test(b.parca) || b.parca.replace(/\D/g, '').length >= 7)) return true;
    k = katla(yaziDuz(s)).replace(/\u0131/g, 'i').replace(/\s+/g, ' ');
    m = ESKI_HESAP.exec(k); if (m && !KONU_SOZ.test(m[1]) && !(/^mesaj/.test(m[1]) && /metn|metin/.test(k))) return true;
    if (/[a-z]{2,} nokta (?:com|net|org|me|tr)(?![a-z])/.test(k)) return true;
    if (/(?:^|[^a-z0-9])[a-z]{2,}[a-z0-9]*_[a-z0-9_]*\d/.test(k) || /(?:^|\D)444[ -]?\d[ -]?\d{3}(?!\d)/.test(k)) return true;
    k = sozRakam(k); if (telBul(k)) return true;
    m = /(?:^|\D)((?:90)?0?5\d{2}(?:[^\d]{0,3}\d){7})(?!\d)/.exec(k); if (!m) return false;
    g = m[1].match(/\d+/g); for (i = 1; i < g.length; i++) if (+g[i] <= +g[i - 1]) artan = false;
    return !(g.length >= 4 && artan);
  }
  function cagriVar(s) { return sozler(duzYaz(s)).some(function (w) { return !!CAGRI[w]; }); }
  function disYaziUygun(s) { return !iletisimVar(s) && !cagriVar(s) && !kufurMu(s); }
  var KISI_RE = null;
  try { KISI_RE = new RegExp("^\\p{L}[\\p{L}.'\u2019 -]{1,29}$", 'u'); } catch (e) { KISI_RE = /^[A-Za-z\u00c0-\u024f][A-Za-z\u00c0-\u024f.'\u2019 -]{1,29}$/; }
  function gonderenAd(s) { var t = duzYaz(s).replace(/\s+/g, ' ').trim(); return KISI_RE.test(t) && t.split(' ').length <= 4 && disYaziUygun(t) ? t : ''; }
  function kitapAd(s) { var t = duzYaz(s).replace(/\s+/g, ' ').trim(); return t && t.length <= 60 && (t.match(/\d/g) || []).length < 9 && disYaziUygun(t) ? t : ''; }
  /* Kitaptaki yer: "12", "34–41", "3, 5, 7, 9". Küçükten büyüğe en çok altı bölüm; başka biçim ve numaraya benzeyen dizi gösterilmez. */
  function aralikAd(s) {      // telefon sayılan: gerçek cep kodu (50x, 53x–56x) en çok dört öbekte ya da "212, 555, 1234"; "52–54, 56, 58, 60" sıradan listedir
    var t = duzYaz(s).replace(/\s+/g, ' ').trim().replace(/\s*[-\u2013\u2014]\s*/g, '\u2013').replace(/\s*,\s*|\s+ve\s+/g, ', '), son = 0, ob = t.match(/\d+/g) || [], no = ob.join('');
    if (!/^[1-9]\d{0,3}(\u2013[1-9]\d{0,3})?(, [1-9]\d{0,3}(\u2013[1-9]\d{0,3})?){0,5}$/.test(t) || /^(?:90)?5\d{9}$/.test(ob.length < 5 && /^(?:90)?5[03-6]/.test(no) ? no : '') || (ob.length === 3 && ob[0].length === 3 && /^[2-48]\d{9}$/.test(no))) return '';
    return t.split(', ').every(function (p) { var x = p.split('\u2013'), once = son; son = +x[x.length - 1]; return +x[0] > once && +x[0] <= 2000 && (x.length < 2 || (+x[1] >= +x[0] && +x[1] - +x[0] <= 300)); }) ? (t.length > 20 ? t.replace(/, /g, ',') : t) : '';      // bağlantıda en çok 20 karakter
  }

  /* Numara iki alana bölünmüş mü: "532 soru · test 667, 1045", "212 soru · test 555, 1234" */
  function bolukNumara(sayi, aralik) {
    var a = String(sayi == null ? '' : sayi), g = String(aralik || '').match(/\d+/g) || [];
    return /^(?:50[1-9]|5[3-6]\d|[2-4]\d\d)$/.test(a) && g.length === 2 && g[0].length === 3 && g[1].length === 4;
  }

  CM.adKural = { eskiGizle: eskiGizle, bolukNumara: bolukNumara, iletisimVar: iletisimVar, iletisimBul: iletisimBul, yaziDuz: yaziDuz, cagriKesin: cagriKesin, cagriVar: cagriVar, gonderenAd: gonderenAd, kitapAd: kitapAd, aralikAd: aralikAd, kufurMu: kufurMu, adTemizle: adTemizle, harfSay: harfSay, denetle: denetle, AD_EN: AD_EN, AD_EN_AZ: AD_EN_AZ };
})();
