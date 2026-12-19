/* Masadayım · "Odam" ekranı (19.12). TEMBEL yüklenir: js/ogrenci/odam.js ekran ilk açıldığında bu dosyayı ve css/ekran-oda.css'i ister.
   Öğrencinin kendi çalışma odası: tek SVG sahne + aynı eşyaların gerçek düğmelerden oluşan listesi (ekran okuyucu ve klavye listeyi kullanır; sahne süstür).
   Her eşya masanın var olan bir ekranına açılır ve üstünde o ekranın gerçek kaydı durur. Burada yeni öğüt, puan, kilit, seri ya da kaybedilecek bir şey YOKTUR.
   VERİ  ayarlar.oda = {v:1, manzara:'sehir|deniz|dag', masa:'mese|ceviz|beyaz', bitki:'sukulent|kilic|deve|sarmasik', bitkiYer:'pencere|masa|zemin',
                       hayvan:'kedi|kus|yok', hayvanAd:'' (en çok 20 harf), ton:0-3}
         'ayarlar' yedek dosyasına girer, cihazlar arası eşitlemeye GİRMEZ (esitle.js · DISLA): hayvanın adı hiçbir sunucuya gitmez. Eksik ya da bozuk alan varsayılana düşer.
   IŞIK  Açık temada pencereden gelen gün ışığı; koyu temada masa lambası (oda kararır, lambanın çevresi aydınlık kalır). Odak sürüyorsa lamba iki temada da yanar.
   SES   Radyo: dosyasız, cihazda üretilen üç ses (WebAudio). Kayıt tutmaz; masa açık kaldıkça çalar.
   Hareket çok az ve yavaştır (lamba ışığı, hayvanın nefesi, perde); hareketi azalt tercihinde ve sekme/sahne görünmezken durur (css/ekran-oda.css · .od-dur). */
(function () {
  'use strict';
  var g = typeof window !== 'undefined' ? window : globalThis;
  var CM = g.CM = g.CM || {};
  var ui = CM.ui || {}, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  var O = CM.odam = CM.odam || {};

  /* ════════ 1) mantık (DOM'suz; birim denemesi yapılır) ════════ */
  var MANZARA = [['sehir', 'Şehir akşamı'], ['deniz', 'Deniz kıyısı'], ['dag', 'Dağ ve çam']];
  var MASA = [['mese', 'Meşe'], ['ceviz', 'Ceviz'], ['beyaz', 'Beyaz']];
  var BITKI = [['sukulent', 'Sukulent'], ['kilic', 'Paşa kılıcı'], ['deve', 'Deve tabanı'], ['sarmasik', 'Sarmaşık']];
  var BITKI_YER = [['pencere', 'Pencere önü'], ['masa', 'Masa üstü'], ['zemin', 'Yerde']];
  var HAYVAN = [['kedi', 'Kedi'], ['kus', 'Kuş'], ['yok', 'Hiçbiri']];
  var TON = [[0, 'Rengine uygun'], [1, 'Kum'], [2, 'Serin'], [3, 'Sade']];
  var VARSAYILAN = { v: 1, manzara: 'sehir', masa: 'mese', bitki: 'sukulent', bitkiYer: 'pencere', hayvan: 'kedi', hayvanAd: '', ton: 0 };
  var AD_EN = 20;
  function icinde(L, d) { for (var i = 0; i < L.length; i++) if (L[i][0] === d) return true; return false; }

  /* ---- hayvan adı süzgeci: masa sunucusundaki pano süzgecinin küfür kuralının istemci karşılığı (ad sunucuya gitmediği için burada denetlenir).
     Katlama aynıdır: küçük harf; ş ç ğ ö ü şapkasız; 'ı' korunur. Sayı-harf kaçamağı (s1kt1r), araya konan işaret (s.i.k), harf tekrarı (siktirrr) çözülür.
     Listeler düz yazıyla durmasın diye 13 harf kaydırılmıştır (sunucudaki PANO_RED_* ve PANO_SUPHE_* ile aynı sözcükler). */
  function r13(s) { return s.replace(/[a-z]/g, function (c) { return String.fromCharCode((c.charCodeAt(0) - 97 + 13) % 26 + 97); }); }
  function kume(s) { var o = {}; r13(s).split(' ').forEach(function (w) { o[w] = 1; }); return o; }
  var RED_TAM = kume('bebfch bebfchaha bebfchyne xnucr crmrirax tning voar lneenx gnfnx gnffnx nzpvx nzpıx nzvan nzvav nzvanxblvz nzvanxblnlvz nzx fvx fvxvx fvxvz fvxrlvz fvxrevz fvxgvz fvxgve fıxgıe lnifnx qnylnenx xnygnx snuvfr xnapvx xnapıx frersfvm anzhffhm shpx shpxvat zbgureshpxre ovgpu nffubyr phag qvpxurnq');
  var RED_ONEK = r13('fvxgve fvxrlvz fvxrevz fvxgvz fvxvx bebfch tbgirera tbgyrx tbgha nzvanxbl lnifnx').split(' ');
  var RED_ICERIR = r13('bebfch crmrirax fvxgve fıxgıe lneenx nzpvx nzpıx xnucr tbgirera lnifnx qnylnenx nzvanxbl shpx').split(' ');
  var SUPHE_TAM = kume('fnynx ncgny trevmrxnyv trevmrxnyı qnatnynx rzorfvy nuznx ohqnyn hyna obx obxgna obxh ynarg ynargyv qrsby cvfyvx ermvy xnuergfva');
  var SUPHE_ONEK = r13('fnynx ncgny trevmrxny qnatnynx rzorfvy ohqnyn nuznx obxgna').split(' ');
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
    var a = katla(String(metin).replace(/ş[iıİI]k/gi, 'şxk')), b = belirtecler(a), b2 = belirtecler(a.replace(/\u0131/g, 'i'));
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
  /* → {tamam, ad, ileti} ; boş ad geçerlidir (adı kaldırır). */
  function adDenetle(s) {
    var ad = adTemizle(s);
    if (!ad) return { tamam: true, ad: '' };
    if (kufurMu(ad)) return { tamam: false, ad: ad, ileti: 'Bu ad olmadı. Başka bir ad dene.' };
    return { tamam: true, ad: ad };
  }
  /* Kayıttaki oda (ayarlar.oda) → eksiksiz, geçerli oda. Eski kayıt, eksik alan, bozuk tür: hepsi varsayılana düşer; kayda dokunmaz. */
  function odaOku(a) {
    var k = a && typeof a === 'object' && a.oda && typeof a.oda === 'object' && !Array.isArray(a.oda) ? a.oda : {}, o = {}, ad;
    o.v = 1;
    o.manzara = icinde(MANZARA, k.manzara) ? k.manzara : VARSAYILAN.manzara;
    o.masa = icinde(MASA, k.masa) ? k.masa : VARSAYILAN.masa;
    o.bitki = icinde(BITKI, k.bitki) ? k.bitki : VARSAYILAN.bitki;
    o.bitkiYer = icinde(BITKI_YER, k.bitkiYer) ? k.bitkiYer : VARSAYILAN.bitkiYer;
    o.hayvan = icinde(HAYVAN, k.hayvan) ? k.hayvan : VARSAYILAN.hayvan;
    o.ton = icinde(TON, k.ton) ? k.ton : VARSAYILAN.ton;
    ad = typeof k.hayvanAd === 'string' ? adDenetle(k.hayvanAd) : { tamam: true, ad: '' };
    o.hayvanAd = ad.tamam ? ad.ad : '';
    return o;
  }
  /* Raf: [{p:1|0}] — önce pekişen, sonra çalışılan konular; en çok SIGAR kitap çizilir (gerçek sayı listede yazar). */
  var RAF_BOY = 8, RAF_SAYI = 3, SIGAR = RAF_BOY * RAF_SAYI;
  function kitapDizisi(pekisti, calisildi) {
    var L = [], i, p = Math.max(0, pekisti | 0), c = Math.max(0, calisildi | 0);
    for (i = 0; i < p && L.length < SIGAR; i++) L.push({ p: 1 });
    for (i = 0; i < c && L.length < SIGAR; i++) L.push({ p: 0 });
    return L;
  }
  /* Sıradaki en küçük adım: YENİ öğüt üretmez; Bugün ekranının kullandığı sırayı okur (sayaç › dinlenme › yanlış › tekrar › günün dersi).
     d: durum() çıktısı. → {metin, git:[ekran, param]} */
  function yon(d) {
    d = d || {};
    if (d.sayac) return { metin: 'Sayacın açık. Bitince süren yazılır.', git: ['bugun'] };
    if (d.odak) return { metin: 'Odak sürüyor.', git: ['odak'] };
    if (d.dinlenme) return { metin: 'Bugün dinlenme günün.', git: ['bugun'] };
    if (d.yanlis > 0) return { metin: 'Bugün sırası gelen ' + d.yanlis + ' yanlışın var.', git: ['tekrar'] };
    if (d.emin > 0) return { metin: 'Emin olamadığın ' + d.emin + ' doğru bugün yeniden sırada.', git: ['tekrar'] };
    if (d.tekrar > 0) return { metin: 'Bugün tekrar zamanı gelen ' + d.tekrar + ' konun var.', git: ['tekrar'] };
    if (d.ders) return { metin: 'Bugün senin dersin: ' + d.ders.ad + '.', git: ['bugun'] };
    return { metin: 'Bugün için sırada bekleyen bir şey yok.', git: ['bugun'] };
  }
  /* Işık ve gök: açık tema → gün ışığı, gök saate göre; koyu tema → lamba ışığı, gök akşamüstü ya da gece. */
  function isikHesap(koyu, donem) {
    if (!koyu) return { isik: 'gun', gok: donem };
    return { isik: 'gece', gok: donem === 'aksam' ? 'aksam' : 'gece' };
  }
  O.hesap = { odaOku: odaOku, adTemizle: adTemizle, adDenetle: adDenetle, kufurMu: kufurMu, kitapDizisi: kitapDizisi, yon: yon, isikHesap: isikHesap, VARSAYILAN: VARSAYILAN, SIGAR: SIGAR };
  if (typeof document === 'undefined' || !el) return;      // birim denemesi: yalnız mantık

  /* ════════ 2) radyo: cihazda üretilen odak sesi (dosya ve ağ yok) ════════ */
  var SESLER = [['yagmur', 'Yağmur'], ['ugultu', 'Derin uğultu'], ['dalga', 'Dalga']];
  var DUZEY = [[0.12, 'Kısık'], [0.25, 'Orta'], [0.45, 'Yüksek']];
  var ses = (function () {
    var ctx = null, kaynak = null, kazanc = null, lfo = null, lfoK = null, tur = null, duzey = 0.12;
    function tampon(c, kahve) {
      var n = Math.floor(c.sampleRate * 4), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), son = 0, i, w, fark;
      for (i = 0; i < n; i++) {
        w = Math.random() * 2 - 1;
        if (kahve) { son = (son + 0.02 * w) / 1.02; d[i] = son * 3.5; } else d[i] = w * 0.5;
      }
      fark = d[n - 1] - d[0];                                   // döngü dikişi duyulmasın: uçlar eşitlenir
      for (i = 0; i < n; i++) d[i] -= fark * i / (n - 1);
      return b;
    }
    function sesAyar() {
      if (!kazanc) return;
      if (tur === 'dalga') { kazanc.gain.value = duzey * 0.6; if (lfoK) lfoK.gain.value = duzey * 0.4; } else kazanc.gain.value = duzey;
    }
    function durdur() {
      try { if (kaynak) kaynak.stop(); } catch (e) { /* yok say */ }
      try { if (lfo) lfo.stop(); } catch (e) { /* yok say */ }
      kaynak = null; lfo = null; lfoK = null; kazanc = null; tur = null;
      try { if (ctx && ctx.suspend) ctx.suspend(); } catch (e) { /* yok say */ }
    }
    function cal(t) {
      var AC = g.AudioContext || g.webkitAudioContext, f, f2;
      if (!AC || !icinde(SESLER, t)) return false;
      try {
        durdur();
        ctx = ctx || new AC();
        if (ctx.resume) ctx.resume();
        kaynak = ctx.createBufferSource(); kaynak.buffer = tampon(ctx, t !== 'yagmur'); kaynak.loop = true;
        f = ctx.createBiquadFilter(); kazanc = ctx.createGain();
        if (t === 'yagmur') {
          f.type = 'highpass'; f.frequency.value = 800;
          f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 6500;
          kaynak.connect(f); f.connect(f2); f2.connect(kazanc);
        } else {
          f.type = 'lowpass'; f.frequency.value = t === 'dalga' ? 800 : 450;
          kaynak.connect(f); f.connect(kazanc);
        }
        tur = t;
        if (t === 'dalga') { lfo = ctx.createOscillator(); lfo.frequency.value = 0.11; lfoK = ctx.createGain(); lfo.connect(lfoK); lfoK.connect(kazanc.gain); lfo.start(); }
        sesAyar();
        kazanc.connect(ctx.destination);
        kaynak.start();
        return true;
      } catch (e) { durdur(); return false; }
    }
    return {
      destek: function () { return !!(g.AudioContext || g.webkitAudioContext); },
      cal: cal, durdur: durdur,
      tur: function () { return tur; },
      duzey: function (v) { if (typeof v === 'number') { duzey = v; sesAyar(); } return duzey; },
      ad: function (t) { for (var i = 0; i < SESLER.length; i++) if (SESLER[i][0] === t) return SESLER[i][1]; return ''; }
    };
  })();
  O.ses = ses;
  /* Ses açıkken her ekranda küçük "Kapat" düğmesi: üst çubukta durur (çubuğun boyu değişmez, içerik kaymaz); odak modu açıkken onun köşesine geçer. */
  var sesDugme = null, sesGozcu = null;
  function sesYer() {
    if (!sesDugme) return;
    var odak = document.querySelector('.odak-kap'), hedef = odak || document.querySelector('.ust');
    if (hedef && sesDugme.parentNode !== hedef) hedef.appendChild(sesDugme);
    sesDugme.classList.toggle('od-ses-odak', !!odak);
  }
  function sesGoster() {
    if (!ses.tur()) {
      if (sesGozcu) { sesGozcu.disconnect(); sesGozcu = null; }
      if (sesDugme && sesDugme.parentNode) sesDugme.parentNode.removeChild(sesDugme);
      return;
    }
    if (!sesDugme) sesDugme = el('button', {
      type: 'button', class: 'od-ses-dugme', 'aria-label': 'Odak sesi açık. Kapat', title: 'Odak sesini kapat',
      onclick: function () { ses.durdur(); sesGoster(); ui.bildir('Odak sesi kapandı.'); if (CM.ekran.aktif() === 'odam') CM.ekran.yenile(); }
    }, ui.simge('ses', { boyut: 20 }), el('span', 'Sesi kapat'));
    sesYer();
    if (!sesGozcu && g.MutationObserver) { sesGozcu = new g.MutationObserver(sesYer); sesGozcu.observe(document.body, { childList: true }); }
  }
  O.sesGoster = sesGoster;

  /* ════════ 3) sahne (SVG, 800×560) ════════
     Tek kaçış noktası (400,150): masa üstü, kitaplık yan yüzü, kutu, halı ve döşeme çizgileri aynı noktaya gider.
     Işık soldaki pencereden gelir: pencereye bakan yüzler açık, öbür yüzler koyu; gölgeler sağa ve öne düşer. */
  var NS = 'http://www.w3.org/2000/svg', sayac_ = 0;
  function n(v) { return Math.round(v * 10) / 10; }
  function s(ad, oz, cocuk) {
    var e = document.createElementNS(NS, ad), k;
    for (k in oz) if (oz[k] != null) e.setAttribute(k, oz[k]);
    if (cocuk) cocuk.forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  /* dolgu: '#hex' | 'url(#…)' | değişken adı ('duvar' → var(--od-duvar)) | null (dolgusuz) */
  function boya(oz, dolgu) {
    if (!dolgu) oz.fill = 'none';
    else if (dolgu.charAt(0) === '#' || dolgu.indexOf('url(') === 0) oz.fill = dolgu;
    else oz.style = 'fill:var(--od-' + dolgu + ')';
    return oz;
  }
  function Y(d, dolgu, oz) { oz = boya(oz || {}, dolgu); oz.d = d; return s('path', oz); }
  function D(x, y, w, h, dolgu, oz) { oz = boya(oz || {}, dolgu); oz.x = n(x); oz.y = n(y); oz.width = n(w); oz.height = n(h); return s('rect', oz); }
  function E(cx, cy, rx, ry, dolgu, oz) { oz = boya(oz || {}, dolgu); oz.cx = n(cx); oz.cy = n(cy); oz.rx = n(rx); oz.ry = n(ry); return s('ellipse', oz); }
  function C(P, dolgu, oz) { return Y('M' + P.map(function (p) { return n(p[0]) + ' ' + n(p[1]); }).join('L') + 'Z', dolgu, oz); }
  function Z(d, renk, kalin, oz) {                              // çizgi
    oz = oz || {}; oz.d = d; oz.fill = 'none'; oz['stroke-width'] = kalin; oz['stroke-linecap'] = 'round'; oz['stroke-linejoin'] = 'round';
    if (renk.charAt(0) === '#') oz.stroke = renk; else oz.style = 'stroke:var(--od-' + renk + ')';
    return s('path', oz);
  }
  function G(sinif, cocuk, oz) { oz = oz || {}; if (sinif) oz['class'] = sinif; return s('g', oz, cocuk); }
  function durak(o, renk, op) {
    var oz = { offset: o, 'stop-opacity': op == null ? 1 : op };
    if (renk.charAt(0) === '#') oz['stop-color'] = renk; else oz.style = 'stop-color:var(--od-' + renk + ')';
    return s('stop', oz);
  }
  var KX = 400, KY = 150, DUVAR = 400;
  function px(x0, y0, y) { return KX + (x0 - KX) * (y - KY) / (y0 - KY); }     // (x0,y0) noktasını kaçış ışını boyunca y'ye taşır

  /* ---- pencere manzaraları (cam: 70..242 × 66..268) ---- */
  function manzara(tur, id) {
    var k = [D(70, 66, 172, 202, 'url(#' + id + 'g)')], i;
    k.push(G('od-yildizlar', [[92, 84], [118, 104], [140, 78], [176, 92], [204, 80], [224, 112], [100, 128], [190, 126], [132, 116]].map(function (p, j) { return s('circle', { cx: p[0], cy: p[1], r: j % 3 ? 1 : 1.5, fill: '#FFFFFF' }); })));
    k.push(E(tur === 'deniz' ? 196 : 206, tur === 'dag' ? 96 : 104, 12, 12, 'gunes'));
    k.push(G('od-bulut', [E(112, 100, 20, 6, 'bulut'), E(126, 95, 14, 6, 'bulut'), E(196, 138, 16, 5, 'bulut'), E(186, 134, 10, 5, 'bulut')]));
    if (tur === 'deniz') {
      k.push(D(70, 190, 172, 78, 'su'));
      k.push(D(70, 190, 172, 3, '#FFFFFF', { opacity: 0.35 }));
      k.push(Y('M70 190C84 180 104 178 122 184C130 187 136 189 142 190Z', 'uzak'));
      [[196, 198, 16], [192, 206, 26], [198, 215, 20], [188, 225, 34], [196, 236, 24]].forEach(function (q) { k.push(D(q[0] - q[2] / 2, q[1], q[2], 2, 'gunes', { opacity: 0.55, rx: 1 })); });
      k.push(Y('M150 187L163 187L160 191L153 191Z', 'yakin')); k.push(Y('M156 187L156 172L164 185Z', '#FBF8F0')); k.push(Y('M155 187L155 175L150 185Z', '#FBF8F0', { opacity: 0.85 }));
      k.push(Y('M70 268L70 246C96 238 128 240 156 250C186 260 214 262 242 256L242 268Z', 'kum'));
      k.push(Y('M70 268L70 256C92 250 116 252 136 262L142 268Z', 'yakin', { opacity: 0.5 }));
      [[84, 250], [92, 247], [100, 252], [222, 256], [230, 253]].forEach(function (q) { k.push(Z('M' + q[0] + ' ' + (q[1] + 8) + 'C' + (q[0] - 1) + ' ' + (q[1] + 2) + ' ' + (q[0] + 2) + ' ' + q[1] + ' ' + (q[0] + 4) + ' ' + (q[1] - 3), 'cam', 1.6)); });
    } else if (tur === 'dag') {
      k.push(Y('M70 214L100 164L118 186L150 136L186 190L206 168L242 210L242 268L70 268Z', 'uzak'));
      k.push(Y('M150 136L141 150L147 148L151 154L156 147L161 153Z', 'kar')); k.push(Y('M100 164L94 174L99 172L103 177L107 173Z', 'kar')); k.push(Y('M206 168L200 176L205 175L209 180L213 176Z', 'kar'));
      k.push(Y('M70 232C96 214 122 218 150 228C180 238 212 222 242 226L242 268L70 268Z', 'orta'));
      [[86, 268, 1.25], [112, 268, 0.85], [214, 268, 1.1], [232, 268, 0.75], [136, 268, 0.6]].forEach(function (q) {
        var b = q[2];
        k.push(D(q[0] - 1.5 * b, q[1] - 12 * b, 3 * b, 12 * b, 'cam'));
        k.push(Y('M' + q[0] + ' ' + n(q[1] - 62 * b) + 'L' + n(q[0] + 9 * b) + ' ' + n(q[1] - 42 * b) + 'L' + n(q[0] + 5 * b) + ' ' + n(q[1] - 42 * b) + 'L' + n(q[0] + 13 * b) + ' ' + n(q[1] - 24 * b) + 'L' + n(q[0] + 7 * b) + ' ' + n(q[1] - 24 * b) + 'L' + n(q[0] + 16 * b) + ' ' + n(q[1] - 8 * b) +
          'L' + n(q[0] - 16 * b) + ' ' + n(q[1] - 8 * b) + 'L' + n(q[0] - 7 * b) + ' ' + n(q[1] - 24 * b) + 'L' + n(q[0] - 13 * b) + ' ' + n(q[1] - 24 * b) + 'L' + n(q[0] - 5 * b) + ' ' + n(q[1] - 42 * b) + 'L' + n(q[0] - 9 * b) + ' ' + n(q[1] - 42 * b) + 'Z', 'cam'));
      });
    } else {
      k.push(Y('M70 268V206H82V196H96V210H108V186H124V202H136V192H146V178H150V192H160V206H176V188H192V200H206V182H220V198H232V190H242V268Z', 'uzak'));
      k.push(Y('M70 268V226H90V214H112V232H126V208H150V224H166V236H184V212H206V230H222V218H242V268Z', 'orta'));
      k.push(Y('M70 268V244H98V236H118V250H140V232H168V246H190V240H214V252H242V268Z', 'yakin'));
      k.push(G('od-isiklar', [[76, 232], [84, 232], [76, 240], [98, 222], [104, 230], [130, 216], [138, 216], [130, 226], [142, 240], [154, 232], [190, 220], [198, 220], [190, 230], [198, 238], [226, 226], [234, 234], [80, 252], [104, 246], [150, 242], [176, 254], [200, 248], [224, 258]]
        .map(function (p, j) { return D(p[0], p[1], 3.2, 4, j % 4 === 1 ? '#FFE9B0' : '#FFD27A'); })));
      k.push(Z('M148 178V166', 'uzak', 1.4));
    }
    return G('od-manzara', k, { 'clip-path': 'url(#' + id + 'c)' });
  }

  /* ---- saksı bitkisi (yerel: saksının tabanı y=0) ---- */
  function bitki(tur, x, y, olcek) {
    var k = [], Y1 = '#5A9A72', Y2 = '#6FAE83', Y3 = '#3F7D55';
    if (tur === 'sarmasik') {
      [['M-12 -38C-36 -34 -40 -12 -34 12', [[-26, -33], [-36, -20], [-37, -5], [-34, 9]]], ['M14 -38C38 -32 36 -8 40 6', [[26, -33], [35, -20], [37, -7], [40, 5]]]].forEach(function (v, vi) {
        k.push(Z(v[0], '#4C8F62', 2));
        v[1].forEach(function (p, i) { k.push(E(p[0], p[1], 7, 5.2, (i + vi) % 2 ? Y1 : Y2, { transform: 'rotate(' + (vi ? 30 : -30) + ' ' + p[0] + ' ' + p[1] + ')' })); });
      });
    }
    k.push(C([[-20, 0], [20, 0], [25, -32], [-25, -32]], '#C9785A'));
    k.push(C([[5, 0], [20, 0], [25, -32], [11, -32]], '#000000', { opacity: 0.12 }));
    k.push(D(-27, -40, 54, 9, '#D98C6C', { rx: 3 }));
    k.push(D(6, -40, 21, 9, '#000000', { opacity: 0.1, rx: 3 }));
    k.push(E(0, -39, 21, 3, '#5B4636'));
    if (tur === 'sukulent') {
      [-72, 72, -48, 48, -24, 24, 0].forEach(function (a, i) {
        k.push(Y('M0 0C-9 -14 -7 -36 0 -50C7 -36 9 -14 0 0Z', i % 2 ? Y2 : Y1, { transform: 'translate(0 -38) rotate(' + a + ')' }));
        k.push(Z('M0 -8L0 -40', '#8FC69A', 1.2, { opacity: 0.7, transform: 'translate(0 -38) rotate(' + a + ')' }));
      });
    } else if (tur === 'kilic') {
      [[-27, 58], [24, 66], [-15, 84], [13, 92], [-2, 102]].forEach(function (q) {
        var L = q[1], t = 'translate(0 -38) rotate(' + q[0] + ')';
        k.push(Y('M-6 0C-9 ' + n(-L * 0.5) + ' -4 ' + n(-L * 0.92) + ' 0 ' + (-L) + 'C4 ' + n(-L * 0.92) + ' 9 ' + n(-L * 0.5) + ' 6 0Z', Y3, { transform: t }));
        k.push(Z('M0 -6L0 ' + (-L + 10), '#9CCB8F', 1.8, { opacity: 0.75, transform: t }));
      });
    } else if (tur === 'deve') {
      [[-32, -80, -24], [6, -108, 4], [36, -76, 28], [-6, -62, -10]].forEach(function (q, i) {
        k.push(Z('M0 -38Q' + n(q[0] * 0.3) + ' ' + n(q[1] * 0.75) + ' ' + q[0] + ' ' + (q[1] + 12), '#4C8F62', 2.4));
        var t = 'translate(' + q[0] + ' ' + q[1] + ') rotate(' + q[2] + ') scale(1.2)';
        k.push(Y('M0 15C-20 11 -25 -10 -12 -18C-6 -22 -1 -18 0 -12C1 -18 6 -22 12 -18C25 -10 20 11 0 15Z', i % 2 ? Y2 : '#4C8F62', { transform: t }));
        k.push(Z('M0 13L0 -11M-14 -3L-6 0M14 -3L6 0M-12 6L-5 5M12 6L5 5', '#2F6B4A', 1.2, { transform: t, opacity: 0.8 }));
      });
    } else {
      [[-14, -48], [0, -54], [14, -48], [-7, -44], [8, -43], [-20, -42], [20, -42]].forEach(function (p, i) { k.push(E(p[0], p[1], 8, 6, i % 2 ? Y1 : Y2, { transform: 'rotate(' + (i * 37 % 60 - 30) + ' ' + p[0] + ' ' + p[1] + ')' })); });
      k.push(Z('M-2 -38C-8 -22 -18 -8 -14 22', '#4C8F62', 2));
      [[-5, -26], [-12, -11], [-16, 5], [-14, 20]].forEach(function (p, i) { k.push(E(p[0], p[1], 7, 5.2, i % 2 ? Y2 : Y1, { transform: 'rotate(-20 ' + p[0] + ' ' + p[1] + ')' })); });
    }
    return G('od-bitki', k, { transform: 'translate(' + x + ' ' + y + ') scale(' + olcek + ')' });
  }

  /* ---- hayvanlar (yerel: bastığı yer y=0). Yalnız oturur, uyur, bakar. ---- */
  function kedi(x, y, uyur) {
    var G1 = '#E3A35C', G2 = '#C9853F', AK = '#FBEBD3', k = [];
    if (uyur) {
      k.push(G('od-nefes', [
        E(4, -17, 42, 18, G1),
        Z('M-12 -30Q0 -36 12 -31M-2 -34Q8 -39 20 -33', G2, 2.2, { opacity: 0.8 })]));
      k.push(Z('M42 -12C50 0 30 6 2 2C-12 0 -24 -2 -30 -6', G1, 9));
      k.push(E(-24, -17, 16, 14, G1));
      k.push(Y('M-38 -24L-37 -39L-27 -30Z', G1)); k.push(Y('M-22 -30L-14 -41L-11 -27Z', G1));
      k.push(Y('M-35 -27L-35 -35L-30 -30Z', '#F1B9A6')); k.push(Y('M-19 -31L-15 -37L-14 -29Z', '#F1B9A6'));
      k.push(Z('M-32 -16q3 3 6 0M-21 -16q3 3 6 0', '#3A2E26', 1.5));
      k.push(Y('M-25 -12l2 2l2 -2Z', '#D4847A'));
    } else {
      k.push(Z('M26 -8C50 -6 56 -24 44 -32', G1, 9));
      k.push(G('od-nefes', [
        Y('M-27 0C-36 -24 -25 -54 -2 -58C22 -60 35 -30 30 0Z', G1),
        Z('M18 -44Q26 -40 29 -30M22 -32Q28 -28 30 -19', G2, 2.4, { opacity: 0.8 }),
        Y('M-13 -3C-17 -22 -11 -40 0 -45C8 -37 10 -18 6 -3Z', AK)]));
      k.push(E(-10, -3, 8, 4.5, AK)); k.push(E(6, -3, 8, 4.5, AK));
      k.push(E(-4, -68, 23, 19, G1));
      k.push(Y('M-25 -76L-21 -98L-8 -84Z', G1)); k.push(Y('M2 -86L13 -99L17 -78Z', G1));
      k.push(Y('M-21 -80L-19 -91L-12 -84Z', '#F1B9A6')); k.push(Y('M6 -86L12 -93L14 -82Z', '#F1B9A6'));
      k.push(Z('M-9 -85L-8 -79M-4 -86L-4 -80M1 -85L0 -79', G2, 1.8, { opacity: 0.8 }));
      k.push(Y('M-13 -58C-12 -52 2 -52 4 -58C2 -62 -11 -62 -13 -58Z', AK));
      k.push(E(-13, -68, 3.2, 4.2, '#2B2F3A')); k.push(E(5, -68, 3.2, 4.2, '#2B2F3A'));
      k.push(s('circle', { cx: -12, cy: -69.5, r: 1, fill: '#FFFFFF' })); k.push(s('circle', { cx: 6, cy: -69.5, r: 1, fill: '#FFFFFF' }));
      k.push(Y('M-6.5 -62l2.5 2.5l2.5 -2.5Z', '#D4847A'));
      k.push(Z('M-4 -59.5q-3 3.5 -6 1.5M-4 -59.5q3 3.5 6 1.5', '#3A2E26', 1.2));
      k.push(Z('M-18 -60L-32 -62M-18 -57L-31 -55M10 -60L24 -62M10 -57L23 -55', '#FFFFFF', 0.9, { opacity: 0.8 }));
    }
    return G('od-hayvan', k, { transform: 'translate(' + x + ' ' + y + ')' });
  }
  function kus(x, y, uyur) {
    var k = [];
    k.push(Z('M-3 -2L-4 4M5 -2L5 4', '#B58A5A', 1.6));
    k.push(Y('M-9 -10L-27 0L-13 -3Z', '#5E93BD'));
    k.push(G('od-nefes', [E(0, -15, 13, 14.5, '#7FB2D9'), E(4, -11, 8.5, 10, '#FBEBD3'), E(-5, -15, 7, 10.5, '#5E93BD', { transform: 'rotate(-14 -5 -15)' })]));
    k.push(s('circle', { cx: 5, cy: -31, r: 10, fill: '#7FB2D9' }));
    k.push(Y('M14 -33L21 -30L14 -27Z', '#E9A65A'));
    if (uyur) k.push(Z('M6 -32q2.5 2 5 0', '#2B2F3A', 1.3));
    else { k.push(s('circle', { cx: 8.5, cy: -33, r: 1.8, fill: '#2B2F3A' })); k.push(s('circle', { cx: 9, cy: -33.6, r: 0.6, fill: '#FFFFFF' })); }
    k.push(E(4, -26, 4, 2.5, '#FBEBD3', { opacity: 0.7 }));
    return G('od-hayvan', k, { transform: 'translate(' + x + ' ' + y + ')' });
  }

  var KITAP_RENK = ['ana', 'vurgu', '#D9A441', '#C96F5A', '#7C8FB0', '#8FAE8B', '#B58DB6'];
  var KITAP_EN = [12, 10, 14, 11, 13, 10, 12, 14], KITAP_BOY = [56, 62, 50, 58, 64, 52, 60, 54];

  /* oda: odaOku çıktısı · d: durum çıktısı → <svg> */
  function sahneKur(oda, d) {
    d = d || {};
    var id = 'od' + (++sayac_), alt = [], ust = [], vurus = [], i, x, hd = null;
    try { hd = d.hediye && O.hediye && O.hediye.sahne ? O.hediye.sahne(oda, d) : null; } catch (e) { hd = null; }      // hediye eşyaları (js/ogrenci/odamhediye.js); hata odayı bozmaz
    var svg = s('svg', { 'class': 'od-sahne', viewBox: '0 0 800 560', 'aria-hidden': 'true', focusable: 'false' });
    var tanim = s('defs', {}, [
      s('linearGradient', { id: id + 'g', x1: 0, y1: 0, x2: 0, y2: 1 }, [durak(0, 'gok1'), durak(1, 'gok2')]),
      s('clipPath', { id: id + 'c' }, [D(70, 66, 172, 202, '#000000')]),
      s('radialGradient', { id: id + 'w', gradientUnits: 'userSpaceOnUse', cx: 156, cy: 190, r: 360 }, [durak(0, '#FFFFFF', 0.5), durak(0.45, '#FFFFFF', 0.16), durak(1, '#FFFFFF', 0)]),
      s('linearGradient', { id: id + 't', x1: 0, y1: 0, x2: 0, y2: 1 }, [durak(0, '#000000', 0.1), durak(1, '#000000', 0)]),
      s('linearGradient', { id: id + 'p', gradientUnits: 'userSpaceOnUse', x1: 160, y1: 400, x2: 250, y2: 560 }, [durak(0, '#FFF6DC', 0.5), durak(1, '#FFF6DC', 0.12)]),
      s('radialGradient', { id: id + 'n', gradientUnits: 'userSpaceOnUse', cx: 509, cy: 262, r: 560 }, [durak(0, '#0A1020', 0.06), durak(0.2, '#0A1020', 0.2), durak(0.55, '#0A1020', 0.56), durak(1, '#0A1020', 0.74)]),
      s('radialGradient', { id: id + 'm', gradientUnits: 'userSpaceOnUse', cx: 509, cy: 270, r: 540 }, [durak(0, '#FFF4DC'), durak(0.16, '#E9DCCB'), durak(0.4, '#8A8FB8'), durak(0.7, '#4E5788'), durak(1, '#333A66')]),
      s('radialGradient', { id: id + 'l', gradientUnits: 'userSpaceOnUse', cx: 499, cy: 280, r: 230 }, [durak(0, '#FFD98A', 0.5), durak(0.5, '#FFD98A', 0.16), durak(1, '#FFD98A', 0)]),
      s('linearGradient', { id: id + 'k', gradientUnits: 'userSpaceOnUse', x1: 514, y1: 246, x2: 484, y2: 338 }, [durak(0, '#FFE9B0', 0.6), durak(1, '#FFE9B0', 0.05)]),
      s('filter', { id: id + 'b', x: '-20%', y: '-20%', width: '140%', height: '160%' }, [s('feGaussianBlur', { stdDeviation: 4 })])
    ]);
    svg.appendChild(tanim);

    /* duvar, süpürgelik */
    alt.push(D(0, 0, 800, 400, 'duvar'));
    alt.push(D(0, 0, 800, 400, 'url(#' + id + 'w)', { 'class': 'od-gun' }));
    alt.push(D(0, 0, 800, 70, 'url(#' + id + 't)'));
    alt.push(D(0, 384, 800, 16, '#F6F1E8')); alt.push(D(0, 384, 800, 2.5, '#FFFFFF', { opacity: 0.8 })); alt.push(D(0, 397, 800, 3, '#000000', { opacity: 0.12 }));

    /* pencere */
    alt.push(D(53, 49, 206, 238, '#000000', { opacity: 0.1, rx: 4 }));
    alt.push(manzara(oda.manzara, id));
    alt.push(D(70, 66, 172, 202, '#FFFFFF', { opacity: 0.06 }));
    alt.push(G('od-gun', [C([[84, 66], [108, 66], [70, 132], [70, 100]], '#FFFFFF', { opacity: 0.16 }), C([[170, 66], [184, 66], [120, 180], [108, 176]], '#FFFFFF', { opacity: 0.1 })], { 'clip-path': 'url(#' + id + 'c)' }));
    alt.push(Y('M58 54H254V280H58ZM70 66V268H242V66Z', '#FBF7EF', { 'fill-rule': 'evenodd' }));
    alt.push(D(152, 66, 8, 202, '#FBF7EF')); alt.push(D(70, 158, 172, 7, '#FBF7EF'));
    alt.push(Z('M70 268V66H242', '#000000', 2, { opacity: 0.14 })); alt.push(Z('M160 66V268M70 165H242', '#000000', 1.2, { opacity: 0.1 }));
    alt.push(D(46, 298, 220, 6, '#000000', { opacity: 0.12, rx: 2 }));
    alt.push(C([[50, 280], [262, 280], [270, 292], [42, 292]], '#FFFFFF')); alt.push(D(42, 292, 228, 6, '#E4DCCD', { rx: 1.5 }));
    if (oda.bitkiYer === 'pencere') alt.push(bitki(oda.bitki, 190, 289, 0.6));
    alt.push(Z('M34 42H278', '#8A6B4A', 4)); alt.push(s('circle', { cx: 32, cy: 42, r: 5, fill: '#8A6B4A' })); alt.push(s('circle', { cx: 280, cy: 42, r: 5, fill: '#8A6B4A' }));
    alt.push(G(null, [Y('M40 44H100C97 120 92 210 98 300L94 322H38C45 230 43 130 40 44Z', 'perde'),
      Z('M56 46C58 140 54 230 52 320M72 46C73 130 70 220 70 320M88 46C87 130 83 230 84 320', 'perde2', 1.6)]));
    alt.push(G('od-perde', [Y('M212 44H274C272 130 278 230 272 322H220C226 230 215 130 212 44Z', 'perde'),
      Z('M226 46C228 140 232 230 234 320M242 46C243 130 246 220 248 320M258 46C259 130 262 230 262 320', 'perde2', 1.6)]));

    /* duvardaki eşyalar: önce gölgeleri (ışık soldan: gölge sağa ve aşağı) */
    alt.push(G('od-golge', [D(286, 92, 80, 92, '#000000', { rx: 3 }), D(390, 80, 140, 110, '#000000', { rx: 4 }), D(554, 88, 60, 80, '#000000', { rx: 2 })], { filter: 'url(#' + id + 'b)', opacity: 0.16 }));
    /* takvim */
    alt.push(s('circle', { cx: 320, cy: 80, r: 2.6, fill: '#6B5B4B' }));
    alt.push(D(280, 84, 80, 92, '#FBF8F0', { rx: 3 }));
    alt.push(Y('M283 84H357A3 3 0 0 1 360 87V108H280V87A3 3 0 0 1 283 84Z', 'ana'));
    alt.push(s('circle', { cx: 300, cy: 86, r: 3.2, fill: '#E9E3D6' })); alt.push(s('circle', { cx: 340, cy: 86, r: 3.2, fill: '#E9E3D6' }));
    alt.push(Z('M296 166H344', '#C9C2B4', 2));
    /* not panosu */
    alt.push(D(384, 72, 140, 110, '#B88A5E', { rx: 4 })); alt.push(D(390, 78, 128, 98, '#DDB68E', { rx: 2 }));
    alt.push(Z('M390 176V78H518', '#000000', 1.5, { opacity: 0.12 }));
    [[404, 166], [432, 120], [470, 170], [506, 124], [452, 92], [398, 110]].forEach(function (p) { alt.push(s('circle', { cx: p[0], cy: p[1], r: 1.2, fill: '#C49A72' })); });
    var NOTLAR = [[398, 86, 38, 36, -4, '#FFE9A8'], [444, 84, 34, 30, 3, '#CFE3F4'], [482, 88, 30, 38, -2, '#F9D3C4'], [414, 130, 42, 38, 5, '#FFFDF6'], [466, 132, 40, 36, -5, '#D8EBD2']];
    var notSay = Math.min(NOTLAR.length, d.not ? d.not.adet : 0);
    for (i = 0; i < notSay; i++) (function (q) {
      var cx = q[0] + q[2] / 2, cy = q[1] + q[3] / 2, k = [D(q[0] + 1.5, q[1] + 2, q[2], q[3], '#000000', { opacity: 0.12 }), D(q[0], q[1], q[2], q[3], q[5])], j;
      for (j = 0; j < 3; j++) k.push(Z('M' + (q[0] + 5) + ' ' + (q[1] + 12 + j * 7) + 'H' + (q[0] + q[2] - (j === 2 ? 14 : 6)), '#8A8F99', 1.3, { opacity: 0.7 }));
      k.push(s('circle', { cx: cx, cy: q[1] + 4, r: 2.6, fill: i % 2 ? '#5E7FB2' : '#D46A5A' }));
      alt.push(G(null, k, { transform: 'rotate(' + q[4] + ' ' + cx + ' ' + cy + ')' }));
    })(NOTLAR[i]);
    if (!notSay) { alt.push(s('circle', { cx: 420, cy: 100, r: 2.6, fill: '#D46A5A' })); alt.push(s('circle', { cx: 486, cy: 96, r: 2.6, fill: '#5E7FB2' })); }
    /* çerçeve */
    alt.push(D(548, 80, 60, 80, '#8A6B4A', { rx: 2 })); alt.push(D(553, 85, 50, 70, '#FBF8F0')); alt.push(Z('M553 155V85H603', '#000000', 1.2, { opacity: 0.14 }));
    if (d.neden) {
      alt.push(Z('M561 100q5 -4 10 0t10 0t10 0M561 111q5 -4 10 0t10 0t8 0M561 122q5 -4 10 0t10 0t10 0M561 133q5 -4 10 0t9 0', '#6B7686', 1.5));
      alt.push(Y('M589 142c-2.6 -3.4 -7 -1 -5 2.4c1 1.8 3 3 5 4.6c2 -1.6 4 -2.8 5 -4.6c2 -3.4 -2.4 -5.8 -5 -2.4Z', 'vurgu'));
    } else alt.push(D(561, 93, 34, 54, null, { stroke: '#C9C2B4', 'stroke-width': 1.4, 'stroke-dasharray': '4 4', rx: 2 }));

    /* döşeme */
    alt.push(D(0, 400, 800, 160, '#D9BC94'));
    for (x = -320, i = 0; x <= 1120; x += 56, i++) {
      alt.push(Z('M' + x + ' 400L' + n(px(x, 400, 560)) + ' 560', '#C2A27A', 1.4));
      [[430, 500], [452, 530], [418, 476]][i % 3].forEach(function (yy) { alt.push(Z('M' + n(px(x, 400, yy)) + ' ' + yy + 'H' + n(px(x + 56, 400, yy)), '#C2A27A', 1.2)); });
    }
    alt.push(D(0, 400, 800, 26, 'url(#' + id + 't)'));
    /* pencereden yere düşen ışık (kayıt çıtalarının gölgesiyle dört parça) */
    function isikX(k, yy) { var t = (yy - 402) / 158; return k === 0 ? 74 + 46 * t : k === 1 ? 156 + 90 * t : k === 2 ? 164 + 98 * t : 250 + 142 * t; }
    var isikP = [];
    [[402, 462], [472, 560]].forEach(function (r) { [[0, 1], [2, 3]].forEach(function (c) { isikP.push(C([[isikX(c[0], r[0]), r[0]], [isikX(c[1], r[0]), r[0]], [isikX(c[1], r[1]), r[1]], [isikX(c[0], r[1]), r[1]]], 'url(#' + id + 'p)')); }); });
    alt.push(G('od-gun', isikP));

    /* halı */
    var hx1 = 236, hx2 = 640, hy1 = 470, hy2 = 546, hA = px(hx1, hy1, hy2), hB = px(hx2, hy1, hy2);
    alt.push(Y('M' + (hx1 + 8) + ' ' + hy1 + 'H' + (hx2 - 8) + 'Q' + hx2 + ' ' + hy1 + ' ' + n(hx2 + 4) + ' ' + (hy1 + 8) + 'L' + n(hB - 4) + ' ' + (hy2 - 8) + 'Q' + n(hB) + ' ' + hy2 + ' ' + n(hB - 10) + ' ' + hy2 + 'H' + n(hA + 10) + 'Q' + n(hA) + ' ' + hy2 + ' ' + n(hA + 4) + ' ' + (hy2 - 8) + 'L' + (hx1 - 4) + ' ' + (hy1 + 8) + 'Q' + hx1 + ' ' + hy1 + ' ' + (hx1 + 8) + ' ' + hy1 + 'Z', 'hali'));
    alt.push(Z('M' + n(px(hx1 + 22, hy1, hy1 + 9)) + ' ' + (hy1 + 9) + 'H' + n(px(hx2 - 22, hy1, hy1 + 9)) + 'L' + n(px(hx2 - 22, hy1, hy2 - 10)) + ' ' + (hy2 - 10) + 'H' + n(px(hx1 + 22, hy1, hy2 - 10)) + 'Z', 'hali2', 3.5));
    alt.push(C([[px(hx1 + 70, hy1, hy1 + 22), hy1 + 22], [px(hx2 - 70, hy1, hy1 + 22), hy1 + 22], [px(hx2 - 70, hy1, hy2 - 24), hy2 - 24], [px(hx1 + 70, hy1, hy2 - 24), hy2 - 24]], 'hali2', { opacity: 0.4 }));

    /* yer gölgeleri (gün ışığı: sağa ve öne) */
    alt.push(G('od-golge', [
      C([[238, 404], [650, 404], [672, 458], [232, 458]], '#000000', { opacity: 0.7 }),
      C([[200, 502], [212, 482], [252, 482], [240, 504]], '#000000'),
      E(548, 508, 74, 11, '#000000'),
      oda.hayvan === 'kedi' ? E(312, 513, 44, 7, '#000000') : null,
      oda.bitkiYer === 'zemin' ? E(72, 535, 46, 8, '#000000') : null
    ], { filter: 'url(#' + id + 'b)', opacity: 0.2 }));

    /* kitaplık (ön yüz 668..786 × 96..424; yan yüzü pencereye bakar: aydınlık) */
    var kk = (DUVAR - KY) / (424 - KY);
    function arka(p) { return [KX + (p[0] - KX) * kk, KY + (p[1] - KY) * kk]; }
    alt.push(C([[668, 96], arka([668, 96]), arka([668, 424]), [668, 424]], '#DDBB8F'));
    alt.push(D(668, 96, 118, 328, '#8A6746'));
    var raf = kitapDizisi(d.kitap ? d.kitap.pekisti : 0, d.kitap ? d.kitap.calisildi : 0), sira = 0;
    for (i = 0; i < 4; i++) {
      var ry = 104 + i * 79.5, rh = 73.5, rb = KY + (ry + rh - KY) * kk, sagArka = KX + (778 - KX) * kk, taban = ry + rh - (ry + rh - rb) * 0.3, j;
      alt.push(C([[778, ry], [sagArka, KY + (ry - KY) * kk], [sagArka, rb], [778, ry + rh]], '#B48A5E'));
      alt.push(C([[676, ry + rh], [778, ry + rh], [sagArka, rb], [676, rb]], '#CFA97C'));
      if (i === 0) alt.push(C([[676, ry], [778, ry], [sagArka, KY + (ry - KY) * kk], [676, KY + (ry - KY) * kk]], '#6F5238'));
      if (i < RAF_SAYI) {
        var bx = 680;
        for (j = 0; j < RAF_BOY && sira < raf.length; j++, sira++) {
          var en = KITAP_EN[(sira * 3 + i) % 8], boy = KITAP_BOY[(sira * 5 + i * 2) % 8], renk = KITAP_RENK[(sira * 2 + i) % KITAP_RENK.length];
          alt.push(D(bx, taban - boy, en, boy, renk, { rx: 1.2 }));
          alt.push(D(bx + en - 2.5, taban - boy, 2.5, boy, '#000000', { opacity: 0.14 }));
          if (raf[sira].p) alt.push(D(bx, taban - boy + 9, en, 4, '#F1D58A')); else alt.push(D(bx + 2.5, taban - boy + 10, en - 5, 1.6, '#FFFFFF', { opacity: 0.55 }));
          bx += en + 0.8;
        }
      } else {
        if (!(hd && hd.rafDolu)) {
          alt.push(D(682, taban - 34, 46, 34, '#D9B98C', { rx: 4 })); alt.push(Z('M682 ' + n(taban - 24) + 'H728M682 ' + n(taban - 14) + 'H728M694 ' + n(taban - 34) + 'V' + n(taban) + 'M706 ' + n(taban - 34) + 'V' + n(taban) + 'M718 ' + n(taban - 34) + 'V' + n(taban), '#B9976A', 1.3));
          alt.push(D(682, taban - 38, 46, 6, '#C7A375', { rx: 3 }));
        }
        alt.push(D(736, taban - 9, 34, 9, '#8FAE8B', { rx: 1.5 })); alt.push(D(739, taban - 17, 30, 8, '#C96F5A', { rx: 1.5 })); alt.push(D(737, taban - 24, 32, 7, '#7C8FB0', { rx: 1.5 }));
      }
    }
    alt.push(Y('M668 96H786V424H668ZM676 104V177.5H778V104ZM676 183.5V257H778V183.5ZM676 263V336.5H778V263ZM676 342.5V416H778V342.5Z', '#C39A6C', { 'fill-rule': 'evenodd' }));
    alt.push(D(668, 96, 118, 3, '#FFFFFF', { opacity: 0.25 }));
    alt.push(D(668, 424, 118, 4, '#000000', { opacity: 0.16 }));
    if (hd && hd.hayvanAlt && oda.hayvan === 'kus') alt.push(hd.hayvanAlt);
    if (oda.hayvan === 'kus') alt.push(kus(724, 96, !!d.uyku));

    /* yanlış kutusu (ön yüz 100..200 × 436..502) */
    var kf = (420 - KY) / (436 - KY), kxa = KX + (100 - KX) * kf, kxb = KX + (200 - KX) * kf, kag = Math.min(3, d.yanlis || 0);
    alt.push(C([[100, 436], [200, 436], [kxb, 420], [kxa, 420]], '#6F5238'));
    [[[118, 404], [146, 400], [150, 436], [122, 438]], [[146, 398], [176, 404], [172, 436], [144, 432]], [[130, 410], [160, 408], [162, 438], [132, 438]]].slice(0, kag).forEach(function (P, j) {
      alt.push(C(P, j === 2 ? '#F4EFE4' : '#FFFDF6'));
      alt.push(Z('M' + (P[0][0] + 17) + ' ' + (P[0][1] + 14) + 'a5.5 5.5 0 1 1 -1.7 -4m0.2 -4.4v4.6h-4.6', 'ana', 1.7, { opacity: 0.85 }));      // "yeniden bak" oku; çarpı ve kırmızı yok
      alt.push(Z('M' + (P[0][0] + 6) + ' ' + (P[0][1] + 24) + 'h14', '#8A8F99', 1.2, { opacity: 0.6 }));
    });
    alt.push(C([[200, 436], [kxb, 420], [kxb, 420 + 66 * kf], [200, 502]], '#B48A5E'));
    alt.push(D(100, 436, 100, 66, '#DDB483')); alt.push(D(100, 436, 100, 5, '#FFFFFF', { opacity: 0.22 }));
    alt.push(Z('M100 470H112M188 470H200', '#B48A5E', 2)); alt.push(D(142, 436, 16, 12, '#EAD3AE'));

    /* masa (üst yüz: arka 250..606 @312, ön @345) */
    var mA = px(250, 312, 345), mB = px(606, 312, 345), cekSag = px(334, 345, 312);
    alt.push(D(256, 353, 8, 49, 'masa-yan')); alt.push(D(592, 353, 8, 49, 'masa-yan'));
    alt.push(D(238, 365, 392, 37, '#000000', { opacity: 0.1 }));
    alt.push(C([[334, 353], [cekSag, 353], [cekSag, KY + (431 - KY) * 162 / 195], [334, 431]], 'masa-yan'));
    alt.push(D(238, 353, 96, 78, 'masa-on', { rx: 2 }));
    alt.push(D(244, 361, 84, 30, null, { stroke: '#000000', 'stroke-opacity': 0.16, 'stroke-width': 1.4, rx: 2 })); alt.push(D(244, 396, 84, 30, null, { stroke: '#000000', 'stroke-opacity': 0.16, 'stroke-width': 1.4, rx: 2 }));
    alt.push(D(278, 373, 16, 5, '#FBF8F0', { rx: 2.5, opacity: 0.9 })); alt.push(D(278, 408, 16, 5, '#FBF8F0', { rx: 2.5, opacity: 0.9 }));
    alt.push(D(334, 353, 296, 11, 'masa-yan'));
    alt.push(D(226, 353, 12, 100, 'masa-ayak')); alt.push(D(630, 353, 12, 100, 'masa-ayak')); alt.push(D(634, 353, 8, 100, '#000000', { opacity: 0.12 }));
    alt.push(C([[250, 312], [606, 312], [mB, 345], [mA, 345]], 'masa-ust'));
    alt.push(D(mA, 345, mB - mA, 8, 'masa-on')); alt.push(D(mA, 345, mB - mA, 1.6, '#FFFFFF', { opacity: 0.35 }));
    /* masa üstü gölgeleri */
    alt.push(G('od-golge', [E(306, 336, 40, 5, '#000000'), E(412, 342, 54, 4, '#000000'), E(568, 336, 30, 5, '#000000'), E(492, 332, 14, 3.5, '#000000')], { filter: 'url(#' + id + 'b)', opacity: 0.22 }));
    /* radyo */
    alt.push(Z('M322 293L342 262', '#8C939E', 2)); alt.push(s('circle', { cx: 342, cy: 262, r: 2.4, fill: '#8C939E' }));
    alt.push(Z('M276 293Q296 279 316 293', '#6B5B4B', 3));
    alt.push(D(262, 292, 68, 42, 'radyo', { rx: 8 })); alt.push(D(262, 292, 68, 42, '#000000', { rx: 8, opacity: 0.06 }));
    alt.push(D(262, 322, 68, 12, '#000000', { opacity: 0.12, rx: 6 }));
    alt.push(s('circle', { cx: 285, cy: 313, r: 14, fill: '#2F3440' })); alt.push(s('circle', { cx: 285, cy: 313, r: 9.5, fill: 'none', stroke: '#565D6C', 'stroke-width': 1.4 })); alt.push(s('circle', { cx: 285, cy: 313, r: 4.5, fill: '#565D6C' }));
    alt.push(D(304, 300, 20, 10, '#FBF8F0', { rx: 2 })); alt.push(Z('M312 301V309', '#D46A5A', 1.6));
    alt.push(s('circle', { cx: 308, cy: 322, r: 3.6, fill: '#FBF8F0' })); alt.push(s('circle', { cx: 320, cy: 322, r: 3.6, fill: '#FBF8F0' }));
    /* defter + kalem */
    alt.push(C([[352, 318], [448, 318], [px(448, 318, 343), 343], [px(352, 318, 343), 343]], 'ana'));
    alt.push(C([[356, 320], [400, 320], [400, 340], [px(356, 320, 340), 340]], '#FFFDF6')); alt.push(C([[400, 320], [444, 320], [px(444, 320, 340), 340], [400, 340]], '#F4EFE4'));
    alt.push(Z('M400 320V340', '#C9C2B4', 1.4));
    [325, 330, 335].forEach(function (yy) { alt.push(Z('M' + n(px(362, 320, yy)) + ' ' + yy + 'H394M406 ' + yy + 'H' + n(px(438, 320, yy)), '#9AA3B2', 1.1, { opacity: 0.75 })); });
    alt.push(Z('M426 320V327l3 -2l3 2V320', 'vurgu', 1.6));
    alt.push(Z('M456 339L474 327', '#D46A5A', 3.2)); alt.push(Z('M474 327L477 325', '#3A2E26', 2));
    /* kalemlik */
    alt.push(Z('M482 308L478 287M488 308V283M494 308L499 289', '#E3B04B', 2.6)); alt.push(Z('M488 287V283', '#D46A5A', 2.6)); alt.push(Z('M478.6 290L478 287M498.3 291.6L499 289', '#3A2E26', 2.6));
    alt.push(D(476, 306, 24, 26, '#7C8FB0', { rx: 3 })); alt.push(D(491, 306, 9, 26, '#000000', { opacity: 0.12, rx: 3 })); alt.push(D(476, 306, 24, 4, '#FFFFFF', { opacity: 0.25, rx: 2 }));
    /* lamba: gövde */
    alt.push(E(560, 334, 25, 7, '#39424F')); alt.push(E(560, 331.5, 25, 7, '#566277')); alt.push(E(556, 330.5, 12, 3, '#FFFFFF', { opacity: 0.16 }));
    alt.push(Z('M560 330L578 262L536 228', '#566277', 5.5)); alt.push(Z('M558 330L576 262', '#FFFFFF', 1.2, { opacity: 0.25 }));
    alt.push(s('circle', { cx: 578, cy: 262, r: 5.5, fill: '#39424F' }));
    alt.push(C([[526, 214], [547, 229], [534, 259], [495, 239]], 'ana'));
    alt.push(C([[537, 222], [547, 229], [534, 259], [524, 254]], '#000000', { opacity: 0.16 }));
    alt.push(E(514.5, 249, 21.5, 6, '#FFF3CF', { transform: 'rotate(27 514.5 249)' }));
    if (oda.bitkiYer === 'masa') alt.push(hd && hd.masaDolu ? bitki(oda.bitki, 246, 339, 0.5) : bitki(oda.bitki, 617, 334, 0.5));      // masa yuvası doluysa bitki radyonun yanına kayar

    /* sandalye (arkadan: önce oturak ve uzak ayaklar, sonra sırtlık) */
    alt.push(D(486, 444, 7, 44, '#A9825A')); alt.push(D(567, 444, 7, 44, '#A9825A'));
    alt.push(C([[480, 436], [580, 436], [588, 451], [472, 451]], 'vurgu')); alt.push(C([[480, 436], [580, 436], [582, 440], [478, 440]], '#FFFFFF', { opacity: 0.18 }));
    alt.push(D(472, 451, 116, 7, '#B88A5E', { rx: 2 }));
    alt.push(D(472, 368, 8, 146, '#C9A073', { rx: 3 })); alt.push(D(580, 368, 8, 146, '#C9A073', { rx: 3 })); alt.push(D(584, 368, 4, 146, '#000000', { opacity: 0.12, rx: 2 }));
    alt.push(D(476, 374, 108, 19, '#C9A073', { rx: 8 })); alt.push(D(476, 374, 108, 5, '#FFFFFF', { opacity: 0.22, rx: 3 })); alt.push(D(480, 404, 100, 10, '#C9A073', { rx: 4 }));

    if (hd && hd.hayvanAlt && oda.hayvan === 'kedi') alt.push(hd.hayvanAlt);
    if (oda.hayvan === 'kedi') alt.push(kedi(304, 516, !!d.uyku));
    if (oda.bitkiYer === 'zemin') alt.push(bitki(oda.bitki, 58, 536, 1.3));
    if (hd) hd.alt.forEach(function (p) { alt.push(p); });

    /* gece: lamba ışığı. Oda kararır, lambanın çevresi aydınlık kalır; üstündeki katman karartılmaz. */
    ust.push(D(0, 0, 800, 560, 'url(#' + id + 'n)', { 'class': 'od-gece' }));
    ust.push(D(0, 0, 800, 560, 'url(#' + id + 'm)', { 'class': 'od-gece2' }));
    ust.push(G('od-isik', [
      D(0, 0, 800, 560, 'url(#' + id + 'l)'),
      C([[495, 239], [534, 259], [572, 338], [404, 338]], 'url(#' + id + 'k)'),
      E(488, 338, 84, 9, '#FFE9B0', { opacity: 0.4 }),
      E(514.5, 249, 21.5, 6, '#FFF6D8', { transform: 'rotate(27 514.5 249)' })]));
    if (hd) hd.ust.forEach(function (p) { ust.push(p); });
    if (ses.tur()) ust.push(G('od-ses', [Z('M252 302Q246 313 252 324', 'ana', 2.2), Z('M244 296Q234 313 244 330', 'ana', 2.2, { opacity: 0.6 })]));
    /* rakamlar (karartılmaz; en az 40 birim: 288 px genişlikte bile 14 px'in altına inmez) */
    var gun = d.sinav && typeof d.sinav.gun === 'number' && d.sinav.gun >= 0 && d.sinav.gun <= 999 ? String(d.sinav.gun) : null, t;
    if (gun) { t = s('text', { x: 320, y: gun.length > 2 ? 151 : 154, 'text-anchor': 'middle', 'font-size': gun.length > 2 ? 40 : 44, 'class': 'od-rakam', fill: '#26303C' }); t.textContent = gun; ust.push(t); }
    else ust.push(Z('M308 140H332', '#8A8F99', 4));
    ust.push(D(116, 446, 68, 48, 'etiket', { rx: 5 }));
    if (d.yanlis > 0) { t = s('text', { x: 150, y: 485, 'text-anchor': 'middle', 'font-size': 40, 'class': 'od-rakam', style: 'fill:var(--od-etiket-yazi)' }); t.textContent = d.yanlis > 99 ? '99' : String(d.yanlis); ust.push(t); }
    else ust.push(Z('M138 471l8 8l16 -17', 'etiket-yazi', 4, { opacity: 0.75 }));

    /* dokunma alanları: en dar telefonda da 44 px (≥108 birim). Hediye eşyalarının alanları altta kalır: odanın kendi eşyaları önceliklidir. */
    if (hd) hd.vurus.forEach(function (p) { vurus.push(p); });
    [['takvim', 266, 62, 108, 124], ['pano', 378, 62, 150, 128], ['cerceve', 532, 62, 108, 124], ['radyo', 232, 244, 108, 108], ['defter', 342, 244, 116, 108], ['lamba', 484, 200, 116, 152],
      ['kitaplik', 644, 138, 146, 290], ['kutu', 88, 398, 124, 112]].forEach(function (h) { vurus.push(D(h[1], h[2], h[3], h[4], '#000000', { 'class': 'od-es', 'data-es': h[0], rx: 12, 'fill-opacity': 0 })); });
    if (oda.hayvan === 'kedi') vurus.push(D(246, 414, 116, 110, '#000000', { 'class': 'od-es', 'data-es': 'hayvan', rx: 12, 'fill-opacity': 0 }));
    if (oda.hayvan === 'kus') vurus.push(D(668, 28, 120, 110, '#000000', { 'class': 'od-es', 'data-es': 'hayvan', rx: 12, 'fill-opacity': 0 }));

    if (hd) hd.vurusUst.forEach(function (p) { vurus.push(p); });
    svg.appendChild(G('od-oda', alt)); svg.appendChild(G('od-ust', ust)); svg.appendChild(G('od-vuruslar', vurus));
    return svg;
  }
  O._sahne = sahneKur;
  O._ciz = { s: s, Y: Y, D: D, E: E, C: C, Z: Z, G: G, n: n };      // hediye eşyaları aynı çizim işlevlerini kullanır

  /* ════════ 4) ekran ════════ */
  function ayarlar() { return (V.al('ayarlar', {}) || {}); }
  function dene(fn, yoksa) { try { var r = fn(); return r === undefined ? yoksa : r; } catch (e) { return yoksa; } }
  function notBaslik(nt) {
    if (nt.baslik && String(nt.baslik).trim()) return String(nt.baslik).trim();
    var ilk = String(nt.metin || '').trim().split('\n')[0];
    return ilk ? (ilk.length > 60 ? ilk.slice(0, 57).trim() + '…' : ilk) : 'Başlıksız not';
  }
  /* Eşyaların üstünde duran gerçek kayıtlar (hepsi var olan ekranların kendi işlevlerinden okunur). */
  function durum() {
    var bugun = T.bugun(), d = {};
    var sy = V.al('sayac');
    d.sayac = !!(sy && typeof sy.ilk === 'number');
    d.odak = !!dene(function () { return CM.odak && CM.odak.devamVar && CM.odak.devamVar(); }, false);
    d.dinlenme = !!dene(function () { return S.dinlenmeMi(bugun); }, false);
    var ko = dene(function () { return CM.takip.konuOzet(); }, null);
    d.kitap = ko ? { pekisti: ko.pekisti, calisildi: ko.calisildi } : { pekisti: 0, calisildi: 0 };
    var st = dene(function () { return S.hazir && S.aktif() ? S.siradakiTarih() : null; }, null);
    d.sinav = st && st.tarih ? { gun: st.gun, tarih: st.tarih, ad: st.elle ? 'Sınavın' : (st.ad || 'Sınav') } : null;
    var N = (V.al('notlar', []) || []).filter(function (x) { return x && typeof x === 'object'; }), son = null;
    N.forEach(function (x) { var z = String(x.guncel || x.tarih || ''); if (!son || z >= son.z) son = { z: z, n: x }; });
    d.not = { adet: N.length, son: son ? notBaslik(son.n) : null };
    var yb = dene(function () { return CM.takip.yanlisBugun(); }, null);
    d.emin = yb && !yb.dinlenme && yb.emin > 0 ? yb.emin : 0;                    // doğru ama emin olunmayanlar: yanlış sayılmaz
    d.yanlis = yb && !yb.dinlenme && yb.liste ? yb.liste.length - d.emin : 0;
    var tb = dene(function () { return CM.takip.tekrarBugun(); }, null);
    d.tekrar = tb && !tb.dinlenme && tb.liste ? tb.liste.length : 0;
    d.neden = dene(function () { return CM.destek.neden(); }, '') || '';
    var on = d.dinlenme || d.sayac ? null : dene(function () { return CM.bugun.oneri(); }, null);
    d.ders = on && on.ders ? { kod: on.ders.kod, ad: on.ders.ad } : null;
    d.uyku = dene(function () { return CM.sahne.donem(); }, 'gunduz') === 'gece';
    d.hediye = dene(function () { return O.hediye && O.hediye.durum ? O.hediye.durum() : null; }, null);
    return d;
  }
  function git(kod, param) { if (!CM.ekran.git(kod, param)) CM.ekran.git('bugun'); }
  function dersBaslat(ders) {
    var a = ayarlar(), dk = typeof a.sonSure === 'number' ? a.sonSure : 25;
    CM.ekran.git('bugun');
    if (CM.bugun && CM.bugun.sayacBaslat) CM.bugun.sayacBaslat(ders.kod, dk);
  }
  function dersPencere(d) {
    if (!d.ders) return git('bugun');
    ui.pencere({
      baslik: 'Bugünün dersi',
      icerik: [el('p', 'Bugün senin dersin: ', el('b', d.ders.ad), '.'), el('p', { class: 'ikincil' }, 'Başla dersen sayaç açılır ve Bugün ekranına geçersin.')],
      eylemler: [{ ad: 'Kapat', tur: 'ikinci' }, { ad: 'Bugün’e git', tur: 'ikinci', tikla: function () { git('bugun'); } }, { ad: 'Başla', tur: 'ana', tikla: function () { dersBaslat(d.ders); } }]
    });
  }
  function nedenPencere(d) {
    ui.pencere({
      baslik: 'Buna neden başladım?',
      icerik: [d.neden ? el('blockquote', { class: 'gd-neden' }, el('span', { class: 'ikincil' }, 'Kendi cümlen:'), el('p', '“' + d.neden + '”')) : el('p', 'Henüz yazmadın. Bu sınava neden hazırlandığını kendi cümlenle yazabilirsin.'),
        el('p', { class: 'ikincil' }, 'Bu cümleyi yalnız sen görürsün; hiçbir paylaşıma girmez.')],
      eylemler: [{ ad: 'Kapat', tur: 'ikinci' }, { ad: d.neden ? 'Değiştir' : 'Cümleni yaz', tur: 'ana', tikla: function () { git('destek'); } }]
    });
  }
  function radyoPencere(yenile) {
    var durumP = el('p', { role: 'status', 'aria-live': 'polite' });
    function yaz() { durumP.textContent = ses.tur() ? 'Çalıyor: ' + ses.ad(ses.tur()) + '.' : 'Radyo kapalı.'; }
    var secim = ui.cipSecim({
      etiket: 'Odak sesi', secili: ses.tur() || 'kapali', secenekler: [['kapali', 'Kapalı']].concat(SESLER),
      degisti: function (v) {
        if (v === 'kapali') ses.durdur();
        else if (!ses.cal(v)) { ui.bildir('Ses başlatılamadı. Cihazının sesini kontrol edip yeniden dene.', { tur: 'uyari' }); secim.koy('kapali'); }
        yaz(); sesGoster(); yenile();
      }
    });
    var seviye = ui.cipSecim({ etiket: 'Ses düzeyi', secili: ses.duzey(), secenekler: DUZEY, degisti: function (v) { if (typeof v === 'number') ses.duzey(v); } });
    yaz();
    ui.pencere({
      baslik: 'Radyo · odak sesleri',
      icerik: ses.destek() ? [ui.alan('Odak sesi', secim), ui.alan('Ses düzeyi', seviye), durumP,
        el('p', { class: 'ikincil' }, 'Ses bu cihazda üretilir; internet ve dosya gerekmez. Sen kapatana kadar çalar; çalarken her ekranın üstünde “Sesi kapat” düğmesi durur.')]
        : [el('p', 'Bu tarayıcı ses üretemiyor.')],
      eylemler: [{ ad: 'Kapat', tur: 'ikinci' }]
    });
  }
  function hayvanAdi(oda) { return oda.hayvanAd || (oda.hayvan === 'kus' ? 'Kuşun' : 'Kedin'); }

  /* Eşya listesi: sahnedeki her eşyanın gerçek düğmesi. → [{kod, ad, simge, metin, ac()}] */
  function esyalar(oda, d, araclar) {
    var n2 = d.kitap.pekisti + d.kitap.calisildi, L = [];
    if (d.hediye && d.hediye.bekliyor) L.push({ kod: 'paket', ad: 'Günün hediyesi', simge: 'hediye', metin: 'İki eşyadan birini seç.', eylem: 'Pakete bak', ac: function () { araclar.hediyeAc(); } });
    L.push({ kod: 'defter', ad: 'Masadaki defter', simge: 'kalem',
      metin: d.sayac ? 'Sayacın açık. Bugün ekranında sürüyor.' : d.dinlenme ? 'Bugün dinlenme günün.' : d.ders ? 'Bugün senin dersin: ' + d.ders.ad + '.' : 'Bugün için ders önerisi yok.',
      eylem: d.ders ? 'Başla' : 'Bugün’e git', ac: function () { if (d.ders) dersBaslat(d.ders); else git('bugun'); }, sahne: function () { dersPencere(d); } });
    L.push({ kod: 'lamba', ad: 'Lamba', simge: 'lamba', metin: d.odak ? 'Yanıyor: odak sürüyor.' : 'Odak modu şu an kapalı.', eylem: d.odak ? 'Odağa dön' : 'Odak modunu aç', ac: function () { git('odak'); } });
    L.push({ kod: 'kutu', ad: 'Yanlış kutusu', simge: 'arsiv', metin: (d.yanlis > 0 ? 'Bugün sırası gelen ' + d.yanlis + ' yanlışın var.' : 'Bugün sırası gelen yanlış yok.') + (d.emin > 0 ? ' Emin olamadığın ' + d.emin + ' doğru da sırada.' : ''),
      eylem: d.yanlis + d.emin > 0 ? 'Yeniden çöz' : 'Yanlış defterini aç', ac: function () { if (d.yanlis + d.emin > 0) git('tekrar'); else git('test', 'yanlis'); } });
    L.push({ kod: 'kitaplik', ad: 'Kitaplık', simge: 'kitap',
      metin: n2 ? n2 + ' konu rafta: ' + d.kitap.pekisti + ' pekişti, ' + d.kitap.calisildi + ' çalışıldı.' : 'Raflar boş. İşaretlediğin her konu rafa bir kitap olarak gelir.',
      eylem: 'Konuları aç', ac: function () { git('konu'); } });
    L.push({ kod: 'takvim', ad: 'Duvar takvimi', simge: 'takvim',
      metin: d.sinav ? (d.sinav.gun === 0 ? d.sinav.ad + ': bugün.' : d.sinav.ad + ': ' + d.sinav.gun + ' gün kaldı · ' + T.trTarih(d.sinav.tarih, { yil: true })) : 'Sınav tarihi henüz belli değil.',
      eylem: 'Takvimi aç', ac: function () { git('takvim'); } });
    L.push({ kod: 'pano', ad: 'Not panosu', simge: 'not', metin: d.not.adet ? 'Son not: ' + d.not.son : 'Pano boş. Kendine bir not bırakabilirsin.', eylem: d.not.adet ? 'Notları aç' : 'Not yaz', ac: function () { git('notlar'); } });
    L.push({ kod: 'radyo', ad: 'Radyo', simge: 'ses', metin: ses.tur() ? 'Çalıyor: ' + ses.ad(ses.tur()) + '.' : 'Odak sesi kapalı.', eylem: 'Ses seç', ac: function () { radyoPencere(araclar.yenile); } });
    L.push({ kod: 'cerceve', ad: 'Çerçeve', simge: 'kalp', metin: d.neden ? '“' + d.neden + '”' : 'Buna neden başladın? Cümleni buraya asabilirsin.', eylem: d.neden ? 'Cümleni gör' : 'Cümleni yaz', ac: function () { nedenPencere(d); } });
    if (oda.hayvan !== 'yok') {
      var y = yon(d);
      L.push({ kod: 'hayvan', ad: hayvanAdi(oda), simge: 'yol', metin: 'Sıradaki küçük adım: ' + y.metin, eylem: 'Oraya git', ac: function () { git(y.git[0], y.git[1]); }, sahne: function () { araclar.yonGoster(y); } });
    }
    return L;
  }

  function ciz(kap) {
    var oda = odaOku(ayarlar()), d = durum(), birakildi = false, gozcu = null;
    var kok = el('div', { class: 'od-kap' });
    var sahneKap = el('div', { class: 'od-sahne-kap' });
    var yonP = el('div', { class: 'od-yon', role: 'status', 'aria-live': 'polite', hidden: true });
    var listeKap = el('ul', { class: 'od-liste', 'aria-label': 'Odandaki eşyalar' });
    var arkadasKap = el('ul', { class: 'od-liste od-arkadas', 'aria-label': 'Bugün odanda' });   // oda arkadaşı: sahnenin hemen altında
    if (ui.SIMGE && !ui.SIMGE.ses) ui.SIMGE.ses = 'M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11';

    function isikAyarla() {
      var h = isikHesap(!!dene(function () { return V.temaKoyuMu(); }, false), dene(function () { return CM.sahne.donem(); }, 'gunduz'));
      kok.setAttribute('data-isik', h.isik); kok.setAttribute('data-gok', h.gok);
    }
    function yonGoster(y) {
      ui.bosalt(yonP);
      yonP.appendChild(el('span', el('b', hayvanAdi(oda) + ' · '), 'Sıradaki küçük adım: ' + y.metin));
      yonP.appendChild(ui.dugme('Oraya git', { tur: 'ikinci', sinif: 'kucuk', tikla: function () { git(y.git[0], y.git[1]); } }));
      yonP.hidden = false; yonHediye = false;
    }
    /* hediye eşyası: adı ve (varsa) öğrencinin notu aynı şeritte; işi olan eşya küçük işini yapar */
    function hediyeDokun(kod) {
      var Hd = O.hediye, e = Hd ? Hd.hesap.bul(kod) : null, svg = sahneKap.querySelector('svg'), nt, soz;
      if (!e) return;
      nt = d.hediye && d.hediye.o.etiket[kod]; soz = Hd.isYap(svg, kod);
      ui.bosalt(yonP);
      yonP.appendChild(el('span', el('b', e.ad), nt ? ' · “' + nt + '”' : '', soz ? ' · ' + soz : (nt ? '' : ' · ' + e.c)));
      yonP.hidden = false; yonHediye = true;
    }
    var esyaBolum = null, yonHediye = false;
    var araclar = { yenile: function () { boya_(); if (esyaBolum) esyaBolum.yenile(); }, yonGoster: yonGoster, dokun: hediyeDokun,
      hediyeAc: function () { if (O.hediye) O.hediye.pencere({ bitti: function () { boya_(); if (esyaBolum) esyaBolum.yenile(); if (O.hediye.yeniBitti) setTimeout(O.hediye.yeniBitti, 900); } }); } };
    function boya_() {
      if (birakildi) return;
      d = durum();
      kok.setAttribute('data-ton', String(oda.ton)); kok.setAttribute('data-masa', oda.masa); kok.setAttribute('data-odak', d.odak ? '1' : '0');
      isikAyarla();
      var L = esyalar(oda, d, araclar), harita = {};
      L.forEach(function (e) { harita[e.kod] = e; });
      ui.bosalt(sahneKap);
      var svg = sahneKur(oda, d);
      svg.addEventListener('click', function (o) {
        var h = o.target && o.target.getAttribute ? o.target.getAttribute('data-es') : null, e = h ? harita[h] : null, hk = !e && o.target && o.target.getAttribute ? o.target.getAttribute('data-hd') : null;
        if (e) (e.sahne || e.ac)(); else if (hk) hediyeDokun(hk);
      });
      sahneKap.appendChild(svg);
      var odakKod = document.activeElement && (listeKap.contains(document.activeElement) || arkadasKap.contains(document.activeElement)) ? document.activeElement.getAttribute('data-es') : null;
      ui.bosalt(listeKap); ui.bosalt(arkadasKap);
      L.forEach(function (e) {
        (e.kod === 'hayvan' || e.kod === 'paket' ? arkadasKap : listeKap).appendChild(el('li', el('button', { type: 'button', class: 'od-oge', 'data-es': e.kod, onclick: e.ac },
          el('span', { class: 'od-oge-simge' }, ui.simge(e.simge, { boyut: 22 })),
          el('span', { class: 'od-oge-govde' }, el('b', e.ad), el('span', { class: 'od-oge-metin' }, e.metin)),
          el('span', { class: 'od-oge-eylem' }, e.eylem, ui.simge('oksag', { boyut: 18 })))));
      });
      if (odakKod) { var o2 = kok.querySelector('.od-liste [data-es="' + odakKod + '"]'); if (o2) { try { o2.focus({ preventScroll: true }); } catch (x) { /* yok say */ } } }
      if (oda.hayvan === 'yok' && !yonHediye) yonP.hidden = true;
    }
    function yaz(fn) {
      return V.degistir('ayarlar', function (a) { var o = odaOku(a); fn(o); a.oda = o; }, {}).then(function () { oda = odaOku(ayarlar()); boya_(); });
    }

    /* ---- odayı düzenle (hepsi baştan açık; kilit yok) ---- */
    function secim(etiket, liste, alan_, ipucu) {
      return ui.alan(etiket, ui.cipSecim({ etiket: etiket, secili: oda[alan_], secenekler: liste, degisti: function (v) { if (v != null) yaz(function (o) { o[alan_] = v; }).then(adGoster); } }), ipucu ? { ipucu: ipucu } : null);
    }
    var adGirdi = ui.girdi({ en: AD_EN, deger: oda.hayvanAd, autocomplete: 'off', yer: 'Örneğin Pamuk' });
    var adHata = el('p', { class: 'uyari-satir', role: 'alert' });
    function adKaydet() {
      var r = adDenetle(adGirdi.value);
      if (!r.tamam) { adHata.textContent = r.ileti; adGirdi.focus(); return; }
      adHata.textContent = ''; adGirdi.value = r.ad;
      yaz(function (o) { o.hayvanAd = r.ad; }).then(function () { ui.bildir(r.ad ? 'Adı ' + r.ad + ' oldu.' : 'Ad kaldırıldı.'); });
    }
    adGirdi.addEventListener('keydown', function (o) { if (o.key === 'Enter') { o.preventDefault(); adKaydet(); } });
    var adAlan = el('div', { class: 'od-ad' },
      ui.alan('Adı (isteğe bağlı)', adGirdi, { ipucu: 'En çok 20 harf. Yalnız bu cihazda durur.' }),
      ui.dugme('Adı kaydet', { tur: 'ikinci', tikla: adKaydet }), adHata);
    function adGoster() { adAlan.hidden = oda.hayvan === 'yok'; }
    adGoster();
    var duzenle = ui.akordeon('Odayı düzenle', [
      el('p', { class: 'ikincil' }, 'Hepsi baştan açık; istediğini seç. Seçimin hemen odana yansır.'),
      secim('Pencere manzarası', MANZARA, 'manzara', 'Gökyüzü günün saatine uyar.'),
      secim('Masa', MASA, 'masa'),
      secim('Duvar ve halı', TON, 'ton', 'Tonlar masanın rengine uyar.'),
      secim('Saksı bitkisi', BITKI, 'bitki'),
      secim('Bitkinin yeri', BITKI_YER, 'bitkiYer'),
      secim('Oda arkadaşı', HAYVAN, 'hayvan', 'Yalnız oturur, uyur, bakar. Dokununca sıradaki küçük adımı gösterir.'),
      adAlan,
      ui.alan('Bugün ekranındaki Odam bağlantısı', ui.cipSecim({ etiket: 'Bugün ekranındaki Odam bağlantısı', secili: ayarlar().odaBag !== false, secenekler: [[true, 'Göster'], [false, 'Gizle']],
        degisti: function (v) { if (typeof v === 'boolean') V.degistir('ayarlar', function (a) { if (v) delete a.odaBag; else a.odaBag = false; }, {}); } }))]);
    if (O.hediye && O.hediye.duzen) { esyaBolum = dene(function () { return O.hediye.duzen(araclar); }, null); if (esyaBolum) duzenle.querySelector('.akordeon-ic').appendChild(esyaBolum); }
    duzenle.classList.add('od-duzenle');

    boya_();
    kok.appendChild(el('div', { class: 'od-sol' }, sahneKap, yonP, el('p', { class: 'ikincil od-ipucu' }, el('span', { class: 'od-genis' }, 'Bir eşyaya dokun; ilgili ekran açılır.'), el('span', { class: 'od-dar' }, 'Eşyalar aşağıdaki listede; dokununca ilgili ekran açılır.')), arkadasKap));
    kok.appendChild(el('section', { class: 'kart od-liste-kart', 'aria-label': 'Odandaki eşyalar' }, ui.baslik('oda', 'Odandaki eşyalar'), listeKap));
    kok.appendChild(duzenle);
    kap.appendChild(kok);

    /* tema değişince ışık; sekme ya da sahne görünmezken hareket durur */
    var birak = V.dinle(function (ad) { if (ad === 'ayarlar' || ad === '*') setTimeout(function () { if (!birakildi) isikAyarla(); }, 0); });
    var mq = g.matchMedia ? g.matchMedia('(prefers-color-scheme: dark)') : null;
    function mqDegisti() { setTimeout(function () { if (!birakildi) isikAyarla(); }, 0); }
    if (mq && mq.addEventListener) mq.addEventListener('change', mqDegisti);
    var gorunur = true;
    function hareket() { kok.classList.toggle('od-dur', document.hidden || !gorunur); }
    document.addEventListener('visibilitychange', hareket);
    if (g.IntersectionObserver) { gozcu = new g.IntersectionObserver(function (K) { gorunur = K[K.length - 1].isIntersecting; hareket(); }); gozcu.observe(sahneKap); }
    hareket();
    return function () {
      birakildi = true;
      birak();
      if (mq && mq.removeEventListener) mq.removeEventListener('change', mqDegisti);
      document.removeEventListener('visibilitychange', hareket);
      if (gozcu) gozcu.disconnect();
    };
  }
  O.ciz = ciz;
})();
