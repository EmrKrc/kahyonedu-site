/* Kahyon Çalışma Masası · Belge okuyucu (PDF, Word .docx, düz metin).
   CM.belgeOku.metin(dosya) → Promise<{metin, tur:'pdf'|'docx'|'txt', uyari?, sayfa?}>
   Dosya yalnız bu cihazın belleğinde okunur: hiçbir yere gönderilmez, hiçbir yere yazılmaz. Dış kitaplık yoktur.
   Hata: Error (message = kullanıcıya gösterilecek Türkçe cümle, kod = 'boyut|tur|parola|taranmis|zaman|destek|bozuk').
   PDF  : nesneler dosyadan taranır (xref tablosuna güvenilmez), nesne akışları (/ObjStm) açılır; sayfa ağacı gezilir;
          içerik akışlarında BT…ET içindeki Tj, TJ, ', " okunur; yazı tipi /ToUnicode (bfchar, bfrange) ya da
          WinAnsi/MacRoman + /Differences ile Unicode'a çevrilir; satır ve boşluk, yazının sayfadaki konumundan çıkarılır.
   DOCX : zip merkezi dizini → word/document.xml → <w:t> metinleri, <w:p> paragraf sonu; tablo satırı tek satır.
   TXT  : UTF-8; bozuksa windows-1254.
   Sınırlar: 10 MB, 40 sayfa, 15 saniye; uzun döngüler ara ara ana iş parçacığını bırakır (ekran donmaz). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var EN_BAYT = 10 * 1024 * 1024, EN_SURE = 15000, EN_SAYFA = 40, EN_METIN = 60000, EN_ISLEC = 3000000, EN_AKIS = 24 * 1024 * 1024;
  var ILETI = {
    boyut: 'Dosya 10 MB’tan büyük. Daha küçük bir dosya seç ya da metni kopyalayıp buraya yapıştır.',
    tur: 'Bu dosya türü okunamıyor. PDF, Word (.docx) ya da metin (.txt) dosyası seç.',
    eskiWord: 'Eski Word dosyası (.doc) okunamıyor. Word’de “Farklı kaydet” ile .docx ya da PDF yap; ya da metni kopyalayıp buraya yapıştır.',
    parola: 'Bu PDF parola korumalı; açıp metni kopyalayıp yapıştır.',
    taranmis: 'Bu PDF resim gibi taranmış; metni okunamadı. PDF’yi açıp metni kopyalayıp buraya yapıştır.',
    zaman: 'Dosya 15 saniyede okunamadı. Dosyayı açıp metni kopyalayıp buraya yapıştır.',
    destek: 'Bu tarayıcı dosyayı açamıyor. Dosyayı açıp metni kopyalayıp buraya yapıştır.',
    bozukPdf: 'Bu PDF okunamadı. PDF’yi açıp metni kopyalayıp buraya yapıştır.',
    bozukWord: 'Bu Word dosyası okunamadı. Dosyayı açıp metni kopyalayıp buraya yapıştır.',
    bos: 'Dosyada okunacak metin yok.'
  };
  function hata(kod, ileti) { var e = new Error(ileti || ILETI[kod]); e.kod = kod; return e; }

  /* ---------- ortak yardımcılar ---------- */
  function saat() { return Date.now(); }
  /* Süre sınırı + ana iş parçacığını bırakma: is.denetle() eşzamanlı döngüde, await is.nefes() döngü aralarında. */
  function isBaslat(sure) {
    var bitis = saat() + (sure || EN_SURE), sonNefes = saat();
    return {
      denetle: function () { if (saat() > bitis) throw hata('zaman'); },
      nefes: function () {
        if (saat() > bitis) return Promise.reject(hata('zaman'));
        if (saat() - sonNefes < 24) return null;
        return new Promise(function (c) { setTimeout(function () { sonNefes = saat(); c(); }, 0); });
      }
    };
  }
  function latin1(b, bas, son) {
    var c = '', i, ADIM = 0x8000;
    bas = bas || 0; son = son == null ? b.length : son;
    for (i = bas; i < son; i += ADIM) c += String.fromCharCode.apply(null, b.subarray(i, Math.min(son, i + ADIM)));
    return c;
  }
  function baytlar(dz) { var b = new Uint8Array(dz.length), i; for (i = 0; i < dz.length; i++) b[i] = dz.charCodeAt(i) & 255; return b; }
  function birlestir(L) {
    var n = 0, i, k = 0, c;
    for (i = 0; i < L.length; i++) n += L[i].length;
    c = new Uint8Array(n);
    for (i = 0; i < L.length; i++) { c.set(L[i], k); k += L[i].length; }
    return c;
  }
  /* Sıkıştırma açıcı: bicim 'deflate' (zlib) | 'deflate-raw'. Yarım kalan akışta o ana dek çıkan veri döner (kismi). */
  function sisir(b, bicim) {
    if (typeof DecompressionStream !== 'function') return Promise.reject(hata('destek'));
    var ds;
    try { ds = new DecompressionStream(bicim); } catch (e) { return Promise.reject(hata('destek')); }
    var yazar = ds.writable.getWriter(), okur = ds.readable.getReader(), L = [], toplam = 0;
    yazar.write(b).then(function () { return yazar.close(); }).catch(function () { /* okuma tarafı bildirir */ });
    function don() {
      return okur.read().then(function (r) {
        if (r.done) return birlestir(L);
        L.push(r.value); toplam += r.value.length;
        if (toplam > EN_AKIS) { try { okur.cancel(); } catch (e) { /* yok say */ } return birlestir(L); }
        return don();
      });
    }
    return don().catch(function (e) {
      if (e && e.kod) throw e;
      if (L.length) { var k = birlestir(L); k.kismi = true; return k; }
      throw hata('bozuk', 'açılamadı');
    });
  }
  function metinTemizle(m) {
    m = String(m || '');
    try { m = m.normalize('NFKC'); } catch (e) { /* yok say */ }
    return m.replace(/\r\n?/g, '\n').replace(/[\u00ad\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060\ufeff\ufffd\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
      .replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  /* ---------- düz metin ---------- */
  function txtCoz(b) {
    if (b.length >= 2 && b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b.subarray(2));
    if (b.length >= 2 && b[0] === 0xFE && b[1] === 0xFF) { try { return new TextDecoder('utf-16be').decode(b.subarray(2)); } catch (e) { /* aşağıda */ } }
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { /* UTF-8 değil */ }
    var gevsek = new TextDecoder('utf-8').decode(b), bozuk = (gevsek.match(/\ufffd/g) || []).length;
    /* Birkaç bozuk bayt (kesilmiş dosya) UTF-8 sayılır; çoksa eski Türkçe Windows kodlamasıdır. */
    if (bozuk * 200 < gevsek.length && /[çğıöşüÇĞİÖŞÜ]/.test(gevsek)) return gevsek;
    try { return new TextDecoder('windows-1254').decode(b); } catch (e) { return gevsek; }
  }

  /* ---------- Word (.docx) ---------- */
  function k16(b, i) { return b[i] | (b[i + 1] << 8); }
  function k32(b, i) { return (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0; }
  /* zipDizin(bayt) → [{ad, yontem, boy, acik, yer}] (merkezi dizinden; yoksa yerel başlıklardan) */
  function zipDizin(b) {
    var L = [], i, n = b.length, son = -1, k, adet, ad;
    for (i = n - 22; i >= 0 && i >= n - 22 - 65535; i--) if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 5 && b[i + 3] === 6) { son = i; break; }
    if (son >= 0) {
      adet = k16(b, son + 10); k = k32(b, son + 16);
      for (i = 0; i < adet && k + 46 <= n && k32(b, k) === 0x02014b50; i++) {
        ad = latin1(b, k + 46, k + 46 + k16(b, k + 28));
        L.push({ ad: ad, yontem: k16(b, k + 10), boy: k32(b, k + 20), acik: k32(b, k + 24), yer: k32(b, k + 42) });
        k += 46 + k16(b, k + 28) + k16(b, k + 30) + k16(b, k + 32);
      }
    }
    if (!L.length) {   /* merkezi dizin yok/bozuk: yerel başlıkları sırayla gez (boyu başlıkta yazanlar) */
      k = 0;
      while (k + 30 <= n && k32(b, k) === 0x04034b50) {
        ad = latin1(b, k + 30, k + 30 + k16(b, k + 26));
        L.push({ ad: ad, yontem: k16(b, k + 8), boy: k32(b, k + 18), acik: k32(b, k + 22), yer: k });
        if ((k16(b, k + 6) & 8) && !k32(b, k + 18)) break;
        k += 30 + k16(b, k + 26) + k16(b, k + 28) + k32(b, k + 18);
      }
    }
    return L;
  }
  function zipAc(b, g) {
    var k = g.yer;
    if (k + 30 > b.length || k32(b, k) !== 0x04034b50) return Promise.reject(hata('bozuk', ILETI.bozukWord));
    var bas = k + 30 + k16(b, k + 26) + k16(b, k + 28), veri = b.subarray(bas, bas + g.boy);
    if (g.acik > EN_AKIS) return Promise.reject(hata('boyut'));
    if (g.yontem === 0) return Promise.resolve(veri);
    if (g.yontem !== 8) return Promise.reject(hata('bozuk', ILETI.bozukWord));
    return sisir(veri, 'deflate-raw');
  }
  var XML_AD = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'' };
  function xmlAc(s) {
    return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-z]+);/g, function (t, a) {
      if (a.charAt(0) !== '#') return XML_AD[a] || t;
      var v = a.charAt(1) === 'x' ? parseInt(a.slice(2), 16) : parseInt(a.slice(1), 10);
      try { return String.fromCodePoint(v); } catch (e) { return ''; }
    });
  }
  /* word/document.xml → düz metin. Paragraf = satır; tablo satırında her hücre tek paragrafsa hücreler aynı satıra yazılır
     ("Ehliyet | B" gibi etiket–değer tabloları), çok paragraflı hücreler (iki sütunlu özgeçmiş şablonu) alt alta kalır. */
  function docxMetin(xml) {
    xml = xml.replace(/<mc:Fallback[\s>][\s\S]*?<\/mc:Fallback>/g, '');   /* metin kutusunun eski biçimli ikinci kopyası */
    var re = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(tab|br|cr|noBreakHyphen)(?:\s[^>]*)?\/?>|<(\/?)w:(p|tbl|tr|tc)(?:\s[^>]*?)?(\/?)>/g;
    var m, cikti = [], yigin = [], satir = '';
    /* hedef: tablo dışında cikti; hücre içinde hücrenin paragraf listesi */
    function hedef() { var t = yigin[yigin.length - 1]; return t && t.hucre ? t.hucre : cikti; }
    function paragrafBitir() { hedef().push(satir); satir = ''; }
    while ((m = re.exec(xml))) {
      if (m[1] != null) satir += xmlAc(m[1]);
      else if (m[2]) satir += m[2] === 'tab' ? ' ' : m[2] === 'noBreakHyphen' ? '-' : '\n';
      else if (m[5]) { /* kendini kapatan boş etiket */ if (m[4] === 'p') paragrafBitir(); }
      else if (!m[3]) {
        if (m[4] === 'tbl') { if (satir) paragrafBitir(); yigin.push({ satirlar: [], hucreler: null, hucre: null }); }
        else if (m[4] === 'tr' && yigin.length) yigin[yigin.length - 1].hucreler = [];
        else if (m[4] === 'tc' && yigin.length) yigin[yigin.length - 1].hucre = [];
      } else {
        var t = yigin[yigin.length - 1];
        if (m[4] === 'p') paragrafBitir();
        else if (m[4] === 'tc' && t && t.hucre) { if (satir) paragrafBitir(); (t.hucreler = t.hucreler || []).push(t.hucre.filter(function (x) { return x.trim(); })); t.hucre = null; }
        else if (m[4] === 'tr' && t && t.hucreler) {
          var H = t.hucreler.filter(function (h) { return h.length; });
          if (H.every(function (h) { return h.length === 1 && h[0].indexOf('\n') < 0; })) t.satirlar.push(H.map(function (h) { return h[0]; }).join(' '));
          else H.forEach(function (h) { h.forEach(function (x) { t.satirlar.push(x); }); });
          t.hucreler = null;
        } else if (m[4] === 'tbl' && t) {
          yigin.pop();
          var D = hedef();
          t.satirlar.forEach(function (x) { D.push(x); });
        }
      }
    }
    if (satir) cikti.push(satir);
    while (yigin.length) { yigin.pop().satirlar.forEach(function (x) { cikti.push(x); }); }
    return cikti.join('\n');
  }
  function docxOku(b) {
    var D = zipDizin(b), g = null, i;
    for (i = 0; i < D.length; i++) if (D[i].ad === 'word/document.xml') g = D[i];
    if (!g) return Promise.reject(hata('tur', D.length ? 'Bu dosya bir Word belgesi (.docx) değil. PDF, Word (.docx) ya da metin (.txt) dosyası seç.' : ILETI.bozukWord));
    return zipAc(b, g).then(function (x) {
      var m = metinTemizle(docxMetin(new TextDecoder('utf-8').decode(x)));
      if (m.replace(/\s+/g, '').length < 1) throw hata('bos', 'Bu Word dosyasında okunacak metin yok.');
      return { metin: m, tur: 'docx' };
    }, function (e) { throw e && e.kod && e.kod !== 'bozuk' ? e : hata('bozuk', ILETI.bozukWord); });
  }

  /* ---------- PDF: sözdizimi ---------- */
  var BOS = { 0: 1, 9: 1, 10: 1, 12: 1, 13: 1, 32: 1 };
  var AYRAC = { 40: 1, 41: 1, 60: 1, 62: 1, 91: 1, 93: 1, 123: 1, 125: 1, 47: 1, 37: 1 };
  var SAYI_RE = /[+-]?(?:\d+\.?\d*|\.\d+)/y, REF_RE = /[\0\t\n\f\r ]+(\d+)[\0\t\n\f\r ]+R(?![A-Za-z0-9])/y;
  var DIZI_SON = { op: ']' };
  /* Okur: PDF nesne/işleç okuyucu. Değerler: sayı · {ad} · {dz: bayt dizgisi} · {ref} · dizi · sözlük (düz nesne) · {op} */
  function Okur(s, i, belge) { this.s = s; this.i = i || 0; this.belge = !!belge; this.derin = 0; }
  Okur.prototype.bosluk = function () {
    var s = this.s, n = s.length, i = this.i, c;
    while (i < n) {
      c = s.charCodeAt(i);
      if (BOS[c]) i++;
      else if (c === 37) { while (i < n && (c = s.charCodeAt(i)) !== 10 && c !== 13) i++; }
      else break;
    }
    this.i = i;
  };
  Okur.prototype.bitti = function () { this.bosluk(); return this.i >= this.s.length; };
  Okur.prototype.deger = function () {
    this.bosluk();
    var s = this.s, n = s.length, i = this.i, c = s.charCodeAt(i), bas, v, m, d, a;
    if (i >= n) return null;
    if (c === 60) {                               /* < */
      if (s.charCodeAt(i + 1) === 60) {           /* << sözlük >> */
        this.i = i + 2; d = {};
        if (++this.derin > 40) { this.derin--; return d; }
        for (;;) {
          this.bosluk();
          if (this.i >= n) break;
          if (s.charCodeAt(this.i) === 62) { this.i += s.charCodeAt(this.i + 1) === 62 ? 2 : 1; break; }
          bas = this.i; a = this.deger();
          if (!a || a.ad === undefined) { if (this.i === bas) this.i++; continue; }
          bas = this.i; this.bosluk();
          if (s.charCodeAt(this.i) === 62 && s.charCodeAt(this.i + 1) === 62) { d[a.ad] = null; continue; }
          v = this.deger();
          if (v && v.op !== undefined) v = null;
          d[a.ad] = v;
        }
        this.derin--;
        return d;
      }
      bas = i + 1; i = s.indexOf('>', bas); if (i < 0) i = n;
      this.i = Math.min(n, i + 1);
      v = s.slice(bas, i).replace(/[^0-9a-fA-F]/g, ''); if (v.length % 2) v += '0';
      a = '';
      for (i = 0; i < v.length; i += 2) a += String.fromCharCode(parseInt(v.substr(i, 2), 16));
      return { dz: a };
    }
    if (c === 40) {                               /* ( düz dizgi ) */
      a = ''; d = 1; i++;
      while (i < n) {
        c = s.charCodeAt(i);
        if (c === 92) {                           /* \ kaçış */
          c = s.charCodeAt(++i);
          if (c === 110) a += '\n'; else if (c === 114) a += '\r'; else if (c === 116) a += '\t'; else if (c === 98) a += '\b'; else if (c === 102) a += '\f';
          else if (c >= 48 && c <= 55) {          /* sekizlik: en çok üç hane */
            v = c - 48;
            if ((c = s.charCodeAt(i + 1)) >= 48 && c <= 55) { v = v * 8 + c - 48; i++; if ((c = s.charCodeAt(i + 1)) >= 48 && c <= 55) { v = v * 8 + c - 48; i++; } }
            a += String.fromCharCode(v & 255);
          } else if (c === 13) { if (s.charCodeAt(i + 1) === 10) i++; }   /* satır sürdürme */
          else if (c === 10) { /* satır sürdürme */ }
          else if (i < n) a += s.charAt(i);
          i++; continue;
        }
        if (c === 40) d++;
        else if (c === 41 && --d === 0) { i++; break; }
        a += s.charAt(i); i++;
      }
      this.i = i;
      return { dz: a };
    }
    if (c === 91) {                               /* [ dizi ] */
      this.i = i + 1; a = [];
      if (++this.derin > 40) { this.derin--; return a; }
      for (;;) {
        this.bosluk();
        if (this.i >= n) break;
        bas = this.i; v = this.deger();
        if (v === DIZI_SON) break;
        if (this.i === bas) { this.i++; continue; }
        a.push(v);
      }
      this.derin--;
      return a;
    }
    if (c === 93) { this.i = i + 1; return DIZI_SON; }
    if (c === 47) {                               /* /Ad */
      bas = ++i;
      while (i < n && !BOS[c = s.charCodeAt(i)] && !AYRAC[c]) i++;
      this.i = i;
      v = s.slice(bas, i);
      if (v.indexOf('#') >= 0) v = v.replace(/#([0-9a-fA-F]{2})/g, function (t, h) { return String.fromCharCode(parseInt(h, 16)); });
      return { ad: v };
    }
    if ((c >= 48 && c <= 57) || c === 43 || c === 45 || c === 46) {
      SAYI_RE.lastIndex = i; m = SAYI_RE.exec(s);
      if (m) {
        this.i = i + m[0].length; v = +m[0];
        if (this.belge && c >= 48 && c <= 57 && m[0].indexOf('.') < 0) {
          REF_RE.lastIndex = this.i; d = REF_RE.exec(s);
          if (d) { this.i += d[0].length; return { ref: v }; }
        }
        return v;
      }
    }
    if (AYRAC[c]) { this.i = i + 1; return { op: s.charAt(i) }; }
    bas = i;
    while (i < n && !BOS[c = s.charCodeAt(i)] && !AYRAC[c]) i++;
    if (i === bas) i++;
    this.i = i;
    v = s.slice(bas, i);
    return v === 'true' ? true : v === 'false' ? false : v === 'null' ? null : { op: v };
  };

  /* ---------- PDF: yazı tipi → Unicode ---------- */
  function utf16(h) {
    h = h.replace(/[^0-9a-fA-F]/g, '');
    var c = '', i;
    if (h.length <= 2) return h ? String.fromCharCode(parseInt(h, 16)) : '';
    if (h.length % 4) h += '0000'.slice(h.length % 4);
    for (i = 0; i < h.length; i += 4) c += String.fromCharCode(parseInt(h.substr(i, 4), 16));
    return c;
  }
  /* cmapCoz(ToUnicode CMap metni) → {harita:{kod: dizgi}, bayt: kod uzunluğu (hepsi aynıysa) | 0} */
  function cmapCoz(t) {
    var H = {}, adet = 0, boylar = {}, m, a, i, re = /begincodespacerange([\s\S]*?)endcodespacerange|beginbfchar([\s\S]*?)endbfchar|beginbfrange([\s\S]*?)endbfrange/g;
    var HX = /<([0-9a-fA-F\s]*)>/g, AR = /<([0-9a-fA-F\s]*)>\s*<([0-9a-fA-F\s]*)>\s*(?:<([0-9a-fA-F\s]*)>|\[([^\]]*)\])/g;
    while ((m = re.exec(t)) && adet < 200000) {
      if (m[1] != null) { a = m[1].match(HX) || []; for (i = 0; i < a.length; i += 2) boylar[Math.ceil(a[i].replace(/[^0-9a-fA-F]/g, '').length / 2)] = 1; }
      else if (m[2] != null) {
        a = m[2].match(HX) || [];
        for (i = 0; i + 1 < a.length; i += 2, adet++) H[parseInt(a[i].replace(/[^0-9a-fA-F]/g, ''), 16)] = utf16(a[i + 1]);
      } else {
        AR.lastIndex = 0;
        while ((a = AR.exec(m[3])) && adet < 200000) {
          var alt = parseInt(a[1].replace(/\s/g, ''), 16), ust = parseInt(a[2].replace(/\s/g, ''), 16), k;
          if (!(alt >= 0) || !(ust >= alt) || ust - alt > 65535) continue;
          if (a[3] != null) {
            var taban = utf16(a[3]), on = taban.slice(0, -1), sonKod = taban.charCodeAt(taban.length - 1) || 0;
            for (k = alt; k <= ust; k++, adet++) H[k] = on + String.fromCharCode((sonKod + k - alt) & 0xFFFF);
          } else {
            var L = a[4].match(HX) || [];
            for (k = 0; k < L.length && alt + k <= ust; k++, adet++) H[alt + k] = utf16(L[k]);
          }
        }
      }
    }
    var B = Object.keys(boylar);
    return { harita: H, bayt: B.length === 1 ? +B[0] : 0, adet: adet };
  }
  /* Glif adı → harf (Adobe glif listesinin özgeçmişte geçen bölümü; Türkçe harfler tam). */
  var GLIF = (function () {
    var G = {}, s = 'space: |exclam:!|quotedbl:"|numbersign:#|dollar:$|percent:%|ampersand:&|quotesingle:\'|parenleft:(|parenright:)|asterisk:*|plus:+|comma:,|hyphen:-|minus:-|period:.|slash:/|' +
      'zero:0|one:1|two:2|three:3|four:4|five:5|six:6|seven:7|eight:8|nine:9|colon::|semicolon:;|less:<|equal:=|greater:>|question:?|at:@|bracketleft:[|backslash:\\|bracketright:]|' +
      'asciicircum:^|underscore:_|grave:`|braceleft:{|braceright:}|asciitilde:~|nbspace: |nonbreakingspace: |sfthyphen:-|softhyphen:-|' +
      'ccedilla:ç|Ccedilla:Ç|gbreve:ğ|Gbreve:Ğ|dotlessi:ı|Idotaccent:İ|Idot:İ|odieresis:ö|Odieresis:Ö|scedilla:ş|Scedilla:Ş|scommaaccent:ş|Scommaaccent:Ş|udieresis:ü|Udieresis:Ü|' +
      'acircumflex:â|Acircumflex:Â|icircumflex:î|Icircumflex:Î|ucircumflex:û|Ucircumflex:Û|adieresis:ä|Adieresis:Ä|aacute:á|Aacute:Á|agrave:à|Agrave:À|aring:å|Aring:Å|atilde:ã|Atilde:Ã|' +
      'eacute:é|Eacute:É|egrave:è|Egrave:È|ecircumflex:ê|Ecircumflex:Ê|edieresis:ë|Edieresis:Ë|iacute:í|Iacute:Í|igrave:ì|Igrave:Ì|idieresis:ï|Idieresis:Ï|ntilde:ñ|Ntilde:Ñ|' +
      'oacute:ó|Oacute:Ó|ograve:ò|Ograve:Ò|ocircumflex:ô|Ocircumflex:Ô|otilde:õ|Otilde:Õ|oslash:ø|Oslash:Ø|uacute:ú|Uacute:Ú|ugrave:ù|Ugrave:Ù|yacute:ý|Yacute:Ý|ydieresis:ÿ|' +
      'germandbls:ß|ae:æ|AE:Æ|oe:œ|OE:Œ|eth:ð|Eth:Ð|thorn:þ|Thorn:Þ|quoteleft:‘|quoteright:’|quotedblleft:“|quotedblright:”|quotesinglbase:‚|quotedblbase:„|guillemotleft:«|guillemotright:»|' +
      'guilsinglleft:‹|guilsinglright:›|endash:–|emdash:—|bullet:•|periodcentered:·|ellipsis:…|degree:°|section:§|paragraph:¶|copyright:©|registered:®|trademark:™|Euro:€|euro:€|sterling:£|yen:¥|cent:¢|' +
      'currency:¤|lira:₺|turkishlira:₺|multiply:×|divide:÷|plusminus:±|onehalf:½|onequarter:¼|threequarters:¾|onesuperior:¹|twosuperior:²|threesuperior:³|ordfeminine:ª|ordmasculine:º|' +
      'exclamdown:¡|questiondown:¿|acute:´|dieresis:¨|cedilla:¸|macron:¯|circumflex:ˆ|tilde:˜|breve:˘|dotaccent:˙|caron:ˇ|mu:µ|logicalnot:¬|brokenbar:¦|dagger:†|daggerdbl:‡|perthousand:‰|' +
      'fi:fi|fl:fl|ff:ff|ffi:ffi|ffl:ffl|f_i:fi|f_l:fl|f_f:ff|f_f_i:ffi|f_f_l:ffl|florin:ƒ|fraction:/|scaron:š|Scaron:Š|zcaron:ž|Zcaron:Ž|Ydieresis:Ÿ|lslash:ł|Lslash:Ł';
    s.split('|').forEach(function (x) { var k = x.indexOf(':'); G[x.slice(0, k)] = x.slice(k + 1); });
    G.bar = '|';
    return G;
  })();
  function glifHarf(ad) {
    if (GLIF[ad] !== undefined) return GLIF[ad];
    if (/^[A-Za-z]$/.test(ad)) return ad;
    var m;
    if ((m = /^uni((?:[0-9A-Fa-f]{4})+)$/.exec(ad))) return utf16(m[1]);
    if ((m = /^u([0-9A-Fa-f]{4,6})$/.exec(ad))) { try { return String.fromCodePoint(parseInt(m[1], 16)); } catch (e) { return null; } }
    var k = ad.indexOf('.');
    if (k > 0) return glifHarf(ad.slice(0, k));
    return null;
  }
  var TABAN = {};
  function tabanKodlama(ad) {
    var kod = ad === 'MacRomanEncoding' ? 'macintosh' : 'windows-1252';
    if (TABAN[kod]) return TABAN[kod];
    var b = new Uint8Array(256), i, t;
    for (i = 0; i < 256; i++) b[i] = i;
    try { t = new TextDecoder(kod).decode(b); } catch (e) { t = latin1(b); }
    if (t.length !== 256) t = latin1(b);
    return (TABAN[kod] = t);
  }

  /* ---------- PDF: belge ---------- */
  function carp(m, n) {   /* önce m, sonra n uygulanır */
    return [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3],
      m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]];
  }
  function sozluk(v) { return !!v && typeof v === 'object' && !Array.isArray(v) && v.ad === undefined && v.dz === undefined && v.ref === undefined && v.op === undefined; }
  function sayi(v, yoksa) { return typeof v === 'number' && isFinite(v) ? v : yoksa; }

  function pdfOku(b, is) {
    var s = latin1(b), N = {}, sifreli = false, okunmayan = 0, okunan = 0;
    function coz(v) { var i = 0; while (v && v.ref !== undefined && i++ < 12) { v = N[v.ref] ? N[v.ref].deger : null; } return v === undefined ? null : v; }
    function adi(v) { v = coz(v); return v && v.ad !== undefined ? v.ad : null; }

    /* 1) Nesneleri dosyadan tara: "n g obj … [stream … endstream]" */
    function tara() {
      var re = /(\d{1,10})[\0\t\n\f\r ]+(\d{1,5})[\0\t\n\f\r ]+obj(?![A-Za-z0-9])/g, m, o, d, k, uz, son, e, say = 0, n = s.length, kesin;
      function adim() {
        var kota = 400;
        while (kota-- > 0 && (m = re.exec(s))) {
          o = new Okur(s, re.lastIndex, true);
          try { d = o.deger(); } catch (x) { continue; }
          o.bosluk(); k = o.i;
          if (sozluk(d) && s.substr(k, 6) === 'stream') {
            k += 6;
            if (s.charCodeAt(k) === 13) k++;
            if (s.charCodeAt(k) === 10) k++;
            uz = d.Length; son = -1; kesin = false;
            if (typeof uz === 'number' && uz >= 0 && k + uz <= n && /^[\0\t\n\f\r ]*endstream/.test(s.substr(k + uz, 24))) { son = k + uz; kesin = true; }
            if (son < 0) { e = s.indexOf('endstream', k); son = e < 0 ? n : e; }
            N[+m[1]] = { deger: d, akis: { bas: k, son: son, kesin: kesin } };
            re.lastIndex = son;
          } else {
            N[+m[1]] = { deger: d === undefined ? null : d };
            re.lastIndex = Math.max(re.lastIndex, o.i);
          }
          if (sozluk(d) && d.Encrypt !== undefined && (adi(d.Type) === 'XRef' || d.Root !== undefined)) sifreli = true;
          if (++say > 400000) return null;
        }
        if (!m) return null;
        is.denetle();
        var bekle = is.nefes();
        return bekle ? bekle.then(adim) : adim();
      }
      return Promise.resolve(adim());
    }

    /* 2) Akış açma: süzgeç zinciri (Flate, ASCIIHex, ASCII85). Uzunluk dolaylıysa/yanlışsa 'endstream'e kadar okunur. */
    function a85(x) {
      var c = [], i, k = 0, v = 0, ch, t = latin1(x), n = t.indexOf('~>');
      if (n < 0) n = t.length;
      for (i = t.slice(0, 2) === '<~' ? 2 : 0; i < n; i++) {
        ch = t.charCodeAt(i);
        if (BOS[ch]) continue;
        if (ch === 122 && k === 0) { c.push(0, 0, 0, 0); continue; }
        if (ch < 33 || ch > 117) continue;
        v = v * 85 + (ch - 33);
        if (++k === 5) { c.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); v = 0; k = 0; }
      }
      if (k > 1) { for (i = k; i < 5; i++) v = v * 85 + 84; for (i = 0; i < k - 1; i++) c.push((v >>> (24 - 8 * i)) & 255); }
      return new Uint8Array(c);
    }
    function aHex(x) {
      var t = latin1(x).split('>')[0].replace(/[^0-9a-fA-F]/g, ''), c = new Uint8Array(Math.ceil(t.length / 2)), i;
      if (t.length % 2) t += '0';
      for (i = 0; i < c.length; i++) c[i] = parseInt(t.substr(2 * i, 2), 16);
      return c;
    }
    function flate(x, kesin) {
      /* 'endstream'e kadar okunan veride sondaki satır sonu sıkıştırılmış veriye ait değildir; açıcı fazla baytı hata sayar. */
      var aday = [x], u = x.length;
      if (!kesin) {
        if (u > 1 && x[u - 1] === 10) { aday.unshift(x.subarray(0, u - 1)); if (u > 2 && x[u - 2] === 13) aday.unshift(x.subarray(0, u - 2)); }
        else if (u > 1 && x[u - 1] === 13) aday.unshift(x.subarray(0, u - 1));
      }
      var eniyi = null;
      function dene(i) {
        if (i >= aday.length) { if (eniyi) return eniyi; throw hata('bozuk', 'akış'); }
        return sisir(aday[i], 'deflate').then(function (r) {
          if (!eniyi || r.length > eniyi.length) eniyi = r;
          return r.kismi ? dene(i + 1) : r;
        }, function (e) { if (e && e.kod && e.kod !== 'bozuk') throw e; return dene(i + 1); });
      }
      return dene(0);
    }
    function akisAc(n) {
      if (!n || !n.akis) return Promise.resolve(null);
      if (n.acik !== undefined) return Promise.resolve(n.acik);
      var d = n.deger, a = n.akis, son = a.son, kesin = a.kesin, uz = coz(d.Length);
      if (!kesin && typeof uz === 'number' && uz >= 0 && a.bas + uz <= son && /^[\0\t\n\f\r ]*$/.test(s.slice(a.bas + uz, son))) { son = a.bas + uz; kesin = true; }
      var veri = b.subarray(a.bas, son), F = coz(d.Filter), P = Promise.resolve(veri);
      F = F == null ? [] : Array.isArray(F) ? F.map(coz) : [F];
      F.forEach(function (f, i) {
        var ad = f && f.ad;
        P = P.then(function (x) {
          if (x == null) return null;
          if (ad === 'FlateDecode' || ad === 'Fl') return flate(x, kesin || i > 0);
          if (ad === 'ASCII85Decode' || ad === 'A85') return a85(x);
          if (ad === 'ASCIIHexDecode' || ad === 'AHx') return aHex(x);
          return null;   /* LZW, resim süzgeçleri: metin için gerekmez */
        });
      });
      return P.then(function (x) { n.acik = x; return x; }, function (e) { if (e && e.kod && e.kod !== 'bozuk') throw e; n.acik = null; return null; });
    }

    /* 3) Nesne akışları (/Type /ObjStm): içindeki nesneler haritaya eklenir (doğrudan yazılmış aynı numara varsa o kalır). */
    function nesneAkislari() {
      var L = Object.keys(N).filter(function (k) { return N[k].akis && sozluk(N[k].deger) && adi(N[k].deger.Type) === 'ObjStm'; });
      var i = 0;
      function sonraki() {
        if (i >= L.length) return null;
        var n = N[L[i++]];
        return akisAc(n).then(function (x) {
          if (x) {
            var t = latin1(x), adet = sayi(coz(n.deger.N), 0), ilk = sayi(coz(n.deger.First), 0), o = new Okur(t, 0, false), C = [], j, no, yer, v;
            for (j = 0; j < adet && j < 100000; j++) { no = o.deger(); yer = o.deger(); if (typeof no !== 'number' || typeof yer !== 'number') break; C.push([no, yer]); }
            for (j = 0; j < C.length; j++) {
              if (N[C[j][0]] && !N[C[j][0]].icten) continue;
              o = new Okur(t, ilk + C[j][1], true);
              try { v = o.deger(); } catch (e) { continue; }
              if (v && v.op !== undefined) continue;
              N[C[j][0]] = { deger: v === undefined ? null : v, icten: true };
              if (sozluk(v) && v.Encrypt !== undefined && v.Root !== undefined) sifreli = true;
            }
          }
          is.denetle();
          var bekle = is.nefes();
          return bekle ? bekle.then(sonraki) : sonraki();
        });
      }
      return Promise.resolve(sonraki());
    }

    /* 4) Yazı tipi: kod → harf, kod → genişlik */
    var fontBellek = new Map();
    function fontYap(fd) {
      fd = coz(fd);
      if (!sozluk(fd)) return Promise.resolve(null);
      if (fontBellek.has(fd)) return Promise.resolve(fontBellek.get(fd));
      var F = { bayt: 1, harita: null, kod: null, gen: null, ilk: 0, vg: 0, aralik: null, genYok: false, okunmaz: false }, fark = {}, winAnsi = false;
      var tur = adi(fd.Subtype), enc = coz(fd.Encoding), i, k;
      if (tur === 'Type0') {
        F.bayt = 2;
        var alt = coz(fd.DescendantFonts); alt = coz(Array.isArray(alt) ? alt[0] : alt);
        F.vg = 1000; F.aralik = []; F.gen = {};
        if (sozluk(alt)) {
          F.vg = sayi(coz(alt.DW), 1000);
          var W = coz(alt.W);
          if (Array.isArray(W)) {
            for (i = 0; i < W.length;) {
              var c0 = coz(W[i]), w1 = coz(W[i + 1]);
              if (Array.isArray(w1)) { for (k = 0; k < w1.length; k++) F.gen[c0 + k] = sayi(coz(w1[k]), F.vg); i += 2; }
              else { F.aralik.push([c0, w1, sayi(coz(W[i + 2]), F.vg)]); i += 3; }
            }
          }
        }
      } else {
        var tabanAd = sozluk(enc) ? adi(enc.BaseEncoding) : (enc && enc.ad), taban = tabanKodlama(tabanAd);
        winAnsi = tabanAd !== 'MacRomanEncoding';
        F.kod = [];
        for (i = 0; i < 256; i++) F.kod[i] = taban.charAt(i);
        if (sozluk(enc)) {
          var D = coz(enc.Differences);
          if (Array.isArray(D)) {
            k = 0;
            D.forEach(function (x) {
              x = coz(x);
              if (typeof x === 'number') k = x;
              else if (x && x.ad !== undefined) { if (k >= 0 && k < 256) { F.kod[k] = glifHarf(x.ad); fark[k] = 1; } k++; }
            });
          }
        }
        var G = coz(fd.Widths);
        if (Array.isArray(G) && tur !== 'Type3') {
          F.ilk = sayi(coz(fd.FirstChar), 0); F.gen = {};
          var ft = coz(fd.FontDescriptor);
          F.vg = sozluk(ft) ? sayi(coz(ft.MissingWidth), 0) : 0;
          for (i = 0; i < G.length; i++) F.gen[F.ilk + i] = sayi(coz(G[i]), 0);
        } else F.genYok = true;
      }
      var tu = fd.ToUnicode, tn = tu && tu.ref !== undefined ? N[tu.ref] : null;
      return akisAc(tn).then(function (x) {
        if (x) {
          var c = cmapCoz(latin1(x));
          if (c.adet) { F.harita = c.harita; if (tur === 'Type0' && (c.bayt === 1 || c.bayt === 2)) F.bayt = c.bayt; }
        }
        if (tur === 'Type0' && !F.harita) F.okunmaz = true;
        /* Eski Türkçe yazı tipleri: kodlar windows-1254, bildirim WinAnsi, ToUnicode yok. Bu durumda ğ ş ı İ Ş Ğ başka türlü
           yazılamaz; Ð Ý Þ ð ý þ konumları Türkçe harf sayılır. */
        if (F.kod && !F.harita && winAnsi) [[0xD0, 'Ğ'], [0xDD, 'İ'], [0xDE, 'Ş'], [0xF0, 'ğ'], [0xFD, 'ı'], [0xFE, 'ş']].forEach(function (x) { if (!fark[x[0]]) F.kod[x[0]] = x[1]; });
        fontBellek.set(fd, F);
        return F;
      });
    }
    function genislik(F, kod) {
      if (F.genYok) return 500;
      var w = F.gen[kod], i;
      if (w !== undefined) return w;
      if (F.aralik) for (i = 0; i < F.aralik.length; i++) if (kod >= F.aralik[i][0] && kod <= F.aralik[i][1]) return F.aralik[i][2];
      return F.vg;
    }

    /* 5) İçerik akışı yorumlayıcı */
    var cikti = [], sonHarf = '\n', uzunluk = 0, islec = 0, kesildi = false;
    function ekle(t) { if (!t) return; cikti.push(t); uzunluk += t.length; sonHarf = t.charAt(t.length - 1); }

    function yorumla(t, kaynak, ctm0, derin, D) {
      var o = new Okur(t, 0, false), Y = [], v, op, G = [];
      var ctm = ctm0, font = null, boyut = 1, tc = 0, tw = 0, tz = 1, tl = 0, tm = [1, 0, 0, 1, 0, 0], tlm = tm;
      var fontlar = coz(kaynak && kaynak.Font), xnesne = coz(kaynak && kaynak.XObject);

      function goster(dz) {
        if (!font || !dz) return;
        var M = carp(tm, ctm), nu = Math.hypot(M[0], M[1]) || 1, nv = Math.hypot(M[2], M[3]) || 1, fs = Math.abs(boyut) * nv || 1;
        var m = '', gen = 0, adet = 0, bosAdet = 0, i, kod, h, n = dz.length, F = font;
        if (F.bayt === 2) {
          for (i = 0; i + 1 < n; i += 2) {
            kod = (dz.charCodeAt(i) << 8) | dz.charCodeAt(i + 1);
            h = F.harita ? F.harita[kod] : undefined;
            if (h === undefined) okunmayan++; else { m += h; okunan++; }
            gen += genislik(F, kod); adet++;
          }
        } else {
          for (i = 0; i < n; i++) {
            kod = dz.charCodeAt(i);
            h = F.harita ? F.harita[kod] : undefined;
            if (h === undefined && F.kod) h = F.kod[kod];
            if (h === undefined || h === null) okunmayan++; else { m += h; okunan++; }
            gen += genislik(F, kod); adet++;
            if (kod === 32) bosAdet++;
          }
        }
        if (m) {
          if (D.son) {
            var dx = M[4] - D.son.x, dy = M[5] - D.son.y, olcu = Math.max(fs, D.son.fs);
            var boyunca = (dx * M[0] + dy * M[1]) / nu, dik = Math.abs(dx * M[2] + dy * M[3]) / nv;
            if (dik > 0.5 * olcu) { if (sonHarf !== '\n') ekle('\n'); }
            else if (D.son.belirsiz ? (D.tasindi || D.itildi) : (boyunca > 0.2 * olcu || boyunca < -0.5 * olcu)) { if (sonHarf !== ' ' && sonHarf !== '\n' && m.charAt(0) !== ' ') ekle(' '); }
          }
          ekle(m);
        }
        tm = carp([1, 0, 0, 1, (gen * boyut / 1000 + adet * tc + bosAdet * tw) * tz, 0], tm);
        if (m) { M = carp(tm, ctm); D.son = { x: M[4], y: M[5], fs: fs, belirsiz: F.genYok }; D.tasindi = false; D.itildi = false; }
      }
      function satirBasi(tx, ty) { tlm = carp([1, 0, 0, 1, tx, ty], tlm); tm = tlm; D.tasindi = true; }

      function adim() {
        var kota = 4000;
        while (kota-- > 0) {
          if (o.bitti()) return null;
          v = o.deger();
          if (!v || v.op === undefined) { if (Y.length < 200) Y.push(v); continue; }
          op = v.op;
          if (++islec > EN_ISLEC || uzunluk > EN_METIN) { kesildi = true; return null; }
          switch (op) {
            case 'Tj': if (Y.length && Y[Y.length - 1] && Y[Y.length - 1].dz !== undefined) goster(Y[Y.length - 1].dz); break;
            case 'TJ':
              v = Y[Y.length - 1];
              if (Array.isArray(v)) v.forEach(function (x) {
                if (typeof x === 'number') { tm = carp([1, 0, 0, 1, -x / 1000 * boyut * tz, 0], tm); if (x < -200) D.itildi = true; }
                else if (x && x.dz !== undefined) goster(x.dz);
              });
              break;
            case '\'': satirBasi(0, -tl); if (Y.length && Y[Y.length - 1] && Y[Y.length - 1].dz !== undefined) goster(Y[Y.length - 1].dz); break;
            case '"':
              if (Y.length >= 3) { tw = sayi(Y[Y.length - 3], tw); tc = sayi(Y[Y.length - 2], tc); }
              satirBasi(0, -tl); if (Y.length && Y[Y.length - 1] && Y[Y.length - 1].dz !== undefined) goster(Y[Y.length - 1].dz); break;
            case 'Td': if (Y.length >= 2) satirBasi(sayi(Y[Y.length - 2], 0), sayi(Y[Y.length - 1], 0)); break;
            case 'TD': if (Y.length >= 2) { tl = -sayi(Y[Y.length - 1], 0); satirBasi(sayi(Y[Y.length - 2], 0), sayi(Y[Y.length - 1], 0)); } break;
            case 'T*': satirBasi(0, -tl); break;
            case 'Tm': if (Y.length >= 6) { tlm = tm = Y.slice(-6).map(function (x) { return sayi(x, 0); }); D.tasindi = true; } break;
            case 'BT': tlm = tm = [1, 0, 0, 1, 0, 0]; D.tasindi = true; break;
            case 'TL': tl = sayi(Y[Y.length - 1], tl); break;
            case 'Tc': tc = sayi(Y[Y.length - 1], tc); break;
            case 'Tw': tw = sayi(Y[Y.length - 1], tw); break;
            case 'Tz': tz = sayi(Y[Y.length - 1], 100) / 100; break;
            case 'cm': if (Y.length >= 6) ctm = carp(Y.slice(-6).map(function (x) { return sayi(x, 0); }), ctm); break;
            case 'q': if (G.length < 64) G.push([ctm, font, boyut, tc, tw, tz, tl]); break;
            case 'Q': if (G.length) { v = G.pop(); ctm = v[0]; font = v[1]; boyut = v[2]; tc = v[3]; tw = v[4]; tz = v[5]; tl = v[6]; } break;
            case 'BI':   /* satır içi resim: ham veriyi atla */
              v = /[\0\t\n\f\r ]EI(?=[\0\t\n\f\r ]|$)/g; v.lastIndex = o.i; v = v.exec(t);
              o.i = v ? v.index + 3 : t.length; break;
            case 'Tf':
              if (Y.length >= 2 && Y[Y.length - 2] && Y[Y.length - 2].ad !== undefined) {
                boyut = sayi(Y[Y.length - 1], 1);
                var fd = sozluk(fontlar) ? coz(fontlar[Y[Y.length - 2].ad]) : null;
                Y.length = 0;
                if (fd && fontBellek.has(fd)) { font = fontBellek.get(fd); break; }
                return fontYap(fd).then(function (F) { font = F; return adim(); });
              }
              break;
            case 'Do':
              if (Y.length && Y[Y.length - 1] && Y[Y.length - 1].ad !== undefined && sozluk(xnesne) && derin < 6) {
                var xr = xnesne[Y[Y.length - 1].ad], xn = xr && xr.ref !== undefined ? N[xr.ref] : null;
                Y.length = 0;
                if (xn && xn.akis && sozluk(xn.deger) && adi(xn.deger.Subtype) === 'Form') {
                  return akisAc(xn).then(function (x) {
                    if (!x) return null;
                    var mt = coz(xn.deger.Matrix), kay = coz(xn.deger.Resources);
                    mt = Array.isArray(mt) && mt.length >= 6 ? mt.slice(0, 6).map(function (q) { return sayi(coz(q), 0); }) : [1, 0, 0, 1, 0, 0];
                    return yorumla(latin1(x), sozluk(kay) ? kay : kaynak, carp(mt, ctm), derin + 1, D);
                  }).then(adim);
                }
              }
              break;
          }
          Y.length = 0;
        }
        is.denetle();
        var bekle = is.nefes();
        return bekle ? bekle.then(adim) : adim();
      }
      return Promise.resolve(adim());
    }

    /* 6) Sayfalar: Catalog → Pages → Kids (kaynaklar miras alınır); ağaç bozuksa /Type /Page nesneleri sırayla. */
    function sayfalar() {
      var L = [], gorulen = {}, kok = null, k, anahtar = Object.keys(N);
      for (k = 0; k < anahtar.length; k++) { var d = N[anahtar[k]].deger; if (sozluk(d) && adi(d.Type) === 'Catalog' && d.Pages !== undefined) kok = d; }
      function gez(r, kaynak, derin) {
        if (L.length >= 2000 || derin > 40) return;
        if (r && r.ref !== undefined) { if (gorulen[r.ref]) return; gorulen[r.ref] = 1; }
        var d = coz(r);
        if (!sozluk(d)) return;
        var kay = coz(d.Resources); kay = sozluk(kay) ? kay : kaynak;
        var kids = coz(d.Kids);
        if (Array.isArray(kids) && adi(d.Type) !== 'Page') kids.forEach(function (x) { gez(x, kay, derin + 1); });
        else if (d.Contents !== undefined || adi(d.Type) === 'Page') L.push({ d: d, kaynak: kay });
      }
      if (kok) gez(kok.Pages, null, 0);
      if (!L.length) anahtar.map(Number).sort(function (a, c) { return a - c; }).forEach(function (no) {
        var d = N[no].deger;
        if (sozluk(d) && adi(d.Type) === 'Page') { var kay = coz(d.Resources); L.push({ d: d, kaynak: sozluk(kay) ? kay : null }); }
      });
      return L;
    }
    function sayfaOku(sf) {
      var C = sf.d.Contents, L = [];
      var c = coz(C);
      if (Array.isArray(c)) c.forEach(function (x) { if (x && x.ref !== undefined && N[x.ref]) L.push(N[x.ref]); });
      else if (C && C.ref !== undefined && N[C.ref]) L.push(N[C.ref]);
      var P = Promise.resolve(), parca = [];
      L.forEach(function (n) { P = P.then(function () { return akisAc(n); }).then(function (x) { if (x) parca.push(latin1(x)); }); });
      return P.then(function () {
        if (!parca.length) return null;
        return yorumla(parca.join('\n'), sf.kaynak, [1, 0, 0, 1, 0, 0], 0, { son: null, tasindi: true, itildi: false });
      });
    }

    return tara().then(nesneAkislari).then(function () {
      var tk = -1, td;
      while (!sifreli && (tk = s.indexOf('trailer', tk + 1)) >= 0) {   /* klasik xref tablosunun sözlüğü */
        try { td = new Okur(s, tk + 7, true).deger(); } catch (e) { td = null; }
        if (sozluk(td) && td.Encrypt !== undefined) sifreli = true;
      }
      if (sifreli) throw hata('parola');
      var S = sayfalar(), i = 0, okunanSayfa = 0;
      if (!S.length) throw hata('bozuk', ILETI.bozukPdf);
      function sonraki() {
        if (i >= S.length || i >= EN_SAYFA || kesildi) return null;
        var sf = S[i++];
        return sayfaOku(sf).then(function () {
          okunanSayfa++;
          if (sonHarf !== '\n') ekle('\n');
          var bekle = is.nefes();
          return bekle ? bekle.then(sonraki) : sonraki();
        });
      }
      return Promise.resolve(sonraki()).then(function () {
        var m = cikti.join('');
        /* Eski Türkçe yazı tipleri (kodlar windows-1254, bildirim WinAnsi): ð þ ý Ý Þ Ð aslında ğ ş ı İ Ş Ğ'dir. */
        if (/[ðþýÝÞÐ]/.test(m) && !/[ğşıİŞĞ]/.test(m)) m = m.replace(/[ðþýÝÞÐ]/g, function (h) { return { 'ð': 'ğ', 'þ': 'ş', 'ý': 'ı', 'Ý': 'İ', 'Þ': 'Ş', 'Ð': 'Ğ' }[h]; });
        m = metinTemizle(m);
        var harf = (m.match(/[A-Za-zÇĞİÖŞÜçğıöşü0-9]/g) || []).length;
        if (harf < 12) throw hata('taranmis', okunmayan > 20 ? 'Bu PDF’nin yazı tipi okunamıyor. PDF’yi açıp metni kopyalayıp buraya yapıştır.' : ILETI.taranmis);
        var U = [];
        if (S.length > EN_SAYFA || kesildi) U.push('Dosya uzun: yalnız ilk ' + (kesildi ? okunanSayfa : EN_SAYFA) + '\u00a0sayfa okundu.');
        if (okunmayan > 20 && okunmayan > okunan / 4) U.push('Bazı yazılar okunamadı; metni gözden geçir.');
        var r = { metin: m, tur: 'pdf', sayfa: S.length };
        if (U.length) r.uyari = U.join(' ');
        return r;
      });
    });
  }

  /* ---------- giriş ---------- */
  function baytAl(dosya) {
    if (dosya instanceof Uint8Array) return Promise.resolve(dosya);
    if (dosya && typeof dosya.arrayBuffer === 'function') return dosya.arrayBuffer().then(function (a) { return new Uint8Array(a); });
    return new Promise(function (coz, ret) {
      var o = new FileReader();
      o.onload = function () { coz(new Uint8Array(o.result)); };
      o.onerror = function () { ret(hata('bozuk', 'Dosya okunamadı.')); };
      o.readAsArrayBuffer(dosya);
    });
  }
  function turBul(b, ad, mime) {
    var bas = latin1(b, 0, Math.min(b.length, 1024)), uz = (/\.([a-z0-9]+)$/i.exec(ad || '') || [])[1];
    uz = uz ? uz.toLowerCase() : '';
    if (bas.indexOf('%PDF-') >= 0) return 'pdf';
    if (b[0] === 0x50 && b[1] === 0x4b && (b[2] === 3 || b[2] === 5) && (b[3] === 4 || b[3] === 6)) return 'docx';
    if (b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0) return 'eskiWord';
    if (/^\s*\{\\rtf/.test(bas)) return 'yok';
    if (uz === 'pdf' || mime === 'application/pdf') return 'pdf';
    if (uz === 'docx') return 'docx';
    if (uz === 'doc') return 'eskiWord';
    /* ikili dosya (resim, tablo…): ilk bölümde boş bayt varsa metin değildir (UTF-16 imzalı metin dışında) */
    if (bas.indexOf('\0') >= 0 && !((b[0] === 0xFF && b[1] === 0xFE) || (b[0] === 0xFE && b[1] === 0xFF))) return 'yok';
    return 'txt';
  }
  function metin(dosya, secenek) {
    secenek = secenek || {};
    if (!dosya) return Promise.reject(hata('tur'));
    if (typeof dosya.size === 'number' && dosya.size > EN_BAYT) return Promise.reject(hata('boyut'));
    var is = isBaslat(secenek.sure), zamanlayici;
    var asil = baytAl(dosya).then(function (b) {
      if (b.length > EN_BAYT) throw hata('boyut');
      if (!b.length) throw hata('bos');
      var tur = turBul(b, dosya.name || secenek.ad || '', dosya.type || '');
      if (tur === 'pdf') return pdfOku(b, is).catch(function (e) { throw e && e.kod ? (e.kod === 'bozuk' ? hata('bozuk', ILETI.bozukPdf) : e) : hata('bozuk', ILETI.bozukPdf); });
      if (tur === 'docx') return docxOku(b);
      if (tur === 'eskiWord') throw hata('tur', ILETI.eskiWord);
      if (tur === 'yok') throw hata('tur');
      var m = metinTemizle(txtCoz(b));
      if (!m) throw hata('bos');
      return { metin: m, tur: 'txt' };
    });
    var sinir = new Promise(function (c, ret) { zamanlayici = setTimeout(function () { ret(hata('zaman')); }, (secenek.sure || EN_SURE) + 250); });
    return Promise.race([asil, sinir]).then(function (r) { clearTimeout(zamanlayici); return r; }, function (e) { clearTimeout(zamanlayici); throw e && e.kod ? e : hata('bozuk', 'Dosya okunamadı. Metni kopyalayıp buraya yapıştır.'); });
  }

  CM.belgeOku = {
    metin: metin, EN_BAYT: EN_BAYT, KABUL: '.pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain',
    _saf: { Okur: Okur, cmapCoz: cmapCoz, docxMetin: docxMetin, zipDizin: zipDizin, txtCoz: txtCoz, glifHarf: glifHarf, metinTemizle: metinTemizle, turBul: turBul }
  };
})();
