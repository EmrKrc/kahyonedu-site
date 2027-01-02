/* Kahyon Çalışma Masası · CM.ui — ortak arayüz yardımcıları (üç sayfa da kullanır).
   Kural: kullanıcı metni yalnız textContent ile yazılır; bu dosyada da başka dosyalarda da innerHTML kullanılmaz.
   Ayrıntılı kullanım: Ogrenci/bilesen_rehberi.md */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var SVGNS = 'http://www.w3.org/2000/svg';
  var sira = 0;
  function kimlikUret(on) { sira++; return (on || 'cm') + '-' + sira; }

  /* ---------- el() ---------- */
  var OZELLIK = { value: 1, checked: 1, disabled: 1, selected: 1, hidden: 1, open: 1, required: 1, readOnly: 1, indeterminate: 1 };
  function ekle(ana, c) {
    if (c == null || c === false || c === true) return;
    if (Array.isArray(c)) { c.forEach(function (x) { ekle(ana, x); }); return; }
    /* Ayırıcı nokta satır başına düşmesin: önündeki boşluk bölünmez, nokta önceki parçanın yanında kalır (yalnız ekranda; veri değişmez). */
    ana.appendChild(c.nodeType ? c : document.createTextNode(String(c).replace(/ · /g, '\u00a0· ')));
  }
  function ozellikUygula(e, oz, svg) {
    var sonra = null;
    Object.keys(oz).forEach(function (k) {
      var v = oz[k];
      if (v == null || v === false) { if (OZELLIK[k] && !svg && v === false) e[k] = false; return; }
      if (k === 'class' || k === 'sinif') { if (svg) e.setAttribute('class', v); else e.className = v; }
      else if (k === 'text' || k === 'metin') e.textContent = String(v);
      else if (k === 'html') throw new Error('CM.ui.el: html özelliği yok; metin için "metin", yapı için çocuk öğe kullan.');
      else if (k === 'on') Object.keys(v).forEach(function (o) { e.addEventListener(o, v[o]); });
      else if (k === 'data') Object.keys(v).forEach(function (d) { if (v[d] != null) e.setAttribute('data-' + d, v[d]); });
      else if (k === 'style') { if (typeof v === 'string') e.setAttribute('style', v); else Object.keys(v).forEach(function (s) { if (s.indexOf('--') === 0) e.style.setProperty(s, v[s]); else e.style[s] = v[s]; }); }
      else if (typeof v === 'function' && k.slice(0, 2) === 'on') e.addEventListener(k.slice(2).toLowerCase(), v);
      else if (OZELLIK[k] && !svg) { if (k === 'value') sonra = v; else e[k] = v; }
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, String(v));
    });
    return sonra;
  }
  /* el('div', {class:'kart', onclick:fn}, 'metin', el('b', 'kalın'), [dizi]) — özellik nesnesi isteğe bağlı. */
  function el(tag, oz) {
    var e = document.createElement(tag), bas = 1, deger = null;
    if (oz != null && typeof oz === 'object' && !oz.nodeType && !Array.isArray(oz)) { deger = ozellikUygula(e, oz, false); bas = 2; }
    for (var i = bas; i < arguments.length; i++) ekle(e, arguments[i]);
    if (deger != null) e.value = deger;
    return e;
  }
  function svgEl(tag, oz) {
    var e = document.createElementNS(SVGNS, tag), bas = 1;
    if (oz != null && typeof oz === 'object' && !oz.nodeType && !Array.isArray(oz)) { ozellikUygula(e, oz, true); bas = 2; }
    for (var i = bas; i < arguments.length; i++) ekle(e, arguments[i]);
    return e;
  }
  function bosalt(e) { if (e.firstChild) e.textContent = ''; while (e.firstChild) e.removeChild(e.firstChild); return e; }      /* tek seferde boşaltılır: tek tek silmek uzun ekranda yavaş telefonu bekletiyordu (27.12) */

  /* ---------- simgeler (24×24, çizgi) ---------- */
  var SIMGE = {
    karekod: 'M4.5 4.5h5.5v5.5H4.5zM14 4.5h5.5v5.5H14zM4.5 14h5.5v5.5H4.5zM14 14h2v2h-2zM17.5 17.5h2v2h-2zM17.5 14h2M14 17.5v2M7.2 7.2h.1M16.7 7.2h.1M7.2 16.7h.1',
    ev: 'M4 11.5 12 4l8 7.5M6 10v9h4.5v-5h3v5H18v-9',
    kitap: 'M5 4.5h9a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h9M9 8.5h5',
    test: 'M6 3.5h9l3.5 3.5V20.5H6zM14.5 3.5V7.5h4M9 12l1.6 1.6L13.5 10.7M9 16.5h6',
    grafik: 'M4 20h16M6.5 16l3.5-4.5 3.5 2.5L19 7M19 7h-3.5M19 7v3.5',
    daha: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
    takvim: 'M5 6h14v13.5H5zM5 10h14M8.5 4v3.5M15.5 4v3.5M8.5 13.5h2M13.5 13.5h2M8.5 16.5h2',
    video: 'M4 6.5h16v11H4zM10.3 9.6v4.8l4-2.4z',
    tekrar: 'M19 12a7 7 0 1 1-2.3-5.2M19 4.5v3.8h-3.8',
    analiz: 'M5 20V10M10 20V5M15 20v-7M20 20V8',
    hedef: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
    not: 'M6 4h12v16H6zM9 8.5h6M9 12h6M9 15.5h3.5',
    rozet: 'M12 14.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11zM8.7 13.5 7.5 21l4.5-2.5 4.5 2.5-1.2-7.5',
    odev: 'M8 4.5h8M8 4.5a2 2 0 0 0-2 2V19a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 18 19V6.5a2 2 0 0 0-2-2M9.5 3h5v3h-5zM9 12l1.6 1.6 3.4-3.4M9 17h6',
    ilan: 'M4 10v4l10 4.5v-13zM14 8.5h2.5a3.5 3.5 0 0 1 0 7H14M6.5 14.5 8 20h2.5',
    arsiv: 'M4 5h16v4H4zM5.5 9v10.5h13V9M10 13h4',
    paylas: 'M8.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20.5 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20.5 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6',
    ayar: 'M4 7h8.5M17.5 7H20M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM4 17h2.5M11.5 17H20M9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    arti: 'M12 5.5v13M5.5 12h13',
    eksi: 'M5.5 12h13',
    tik: 'M5 12.5 10 17.5 19.5 7',
    carpi: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
    oksag: 'M9.5 5.5 16 12l-6.5 6.5',
    oksol: 'M14.5 5.5 8 12l6.5 6.5',
    okasagi: 'M5.5 9.5 12 16l6.5-6.5',
    saat: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2',
    oynat: 'M8 5.5v13l10.5-6.5z',
    canta: 'M5 8.5h14v11H5zM9 8.5V6.5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M5 13h14M12 11.8v2.6',
    mikrofon: 'M12 4a2.5 2.5 0 0 1 2.5 2.5v4a2.5 2.5 0 0 1-5 0v-4A2.5 2.5 0 0 1 12 4zM6.5 10.5a5.5 5.5 0 0 0 11 0M12 16v4M9 20h6',
    duraklat: 'M8.5 5.5v13M15.5 5.5v13',
    dur: 'M7 7h10v10H7z',
    ay: 'M19.5 14.2A8 8 0 0 1 9.8 4.5 8 8 0 1 0 19.5 14.2z',
    bilgi: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 11v5.5M12 7.8h.01',
    uyari: 'M12 4 21 19.5H3zM12 10v4.5M12 17h.01',
    indir: 'M12 4v11M7.5 11 12 15.5 16.5 11M5 19.5h14',
    yukle: 'M12 15.5v-11M7.5 9 12 4.5 16.5 9M5 19.5h14',
    cop: 'M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7M10.3 10.5v6M13.7 10.5v6',
    kalem: 'M4.5 19.5l1-4L16 5l3 3L8.5 18.5zM14 7l3 3',
    duzen: 'M5 19.5V15M10 19.5V11M15 19.5V7M20 19.5V4',
    lamba: 'M9.5 18h5M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
    kisi: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0',
    kilit: 'M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    telefon: 'M8 3.5h8a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 19V5A1.5 1.5 0 0 1 8 3.5zM11 17.5h2',
    tablet: 'M6 3.5h12a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5zM11 17.5h2',
    bilgisayar: 'M4.5 5.5A1.5 1.5 0 0 1 6 4h12a1.5 1.5 0 0 1 1.5 1.5V15h-15zM2.5 18.5h19M3 15h18l1 3.5H2z',
    kalp: 'M12 19.5 5 12.7a4.3 4.3 0 0 1 6.1-6.1l.9.9.9-.9A4.3 4.3 0 0 1 19 12.7z',
    bayrak: 'M6 20.5v-16M6 5h11l-2 3.5 2 3.5H6',
    baglanti: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1',
    liste: 'M8.5 7h11M8.5 12h11M8.5 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01',
    kupa: 'M7.5 4.5h9v5a4.5 4.5 0 0 1-9 0zM7.5 6H4.5v1.5a3 3 0 0 0 3 3M16.5 6h3v1.5a3 3 0 0 1-3 3M12 14v3.5M8.5 20h7M9.5 17.5h5'
  };
  /* 12.12 görsel dil: kontrol listesi, kutu ve ekran başlığı için ek simgeler (aynı 24×24 çizgi dili) */
  var EK = {
    kimlik: 'M3.5 6h17v12h-17zM8.5 12.2a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.8 16c.4-1.5 1.4-2.3 2.7-2.3s2.3.8 2.7 2.3M14 9.5h4M14 13h3',
    yol: 'M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10zM12 13a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z',
    su: 'M12 3.5s-5.5 6-5.5 10a5.5 5.5 0 0 0 11 0c0-4-5.5-10-5.5-10zM9.5 14a2.6 2.6 0 0 0 2 2.4',
    alarm: 'M12 20a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 9.5V13l2.2 1.4M4.5 5.5 6.8 3.5M19.5 5.5 17.2 3.5',
    yasak: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM6 6l12 12',
    goz: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    hava: 'M3.5 9h10a2.5 2.5 0 1 0-2.5-2.5M3.5 14h14a2.5 2.5 0 1 1-2.5 2.5M3.5 11.5h6',
    fincan: 'M5 8.5h11v5.5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h1.5a2 2 0 0 1 0 4H16M8 4.5v1.5M11.5 4.5v1.5',
    canta: 'M6 8.5h12l1 11.5H5zM9 8.5V7a3 3 0 0 1 6 0v1.5',
    belge: 'M6.5 3.5h8l3.5 3.5v13.5h-11.5zM14 3.5V7h3.5M9.5 12h5M9.5 15.5h5',
    yildiz: 'M12 3.5l2.2 5.3 5.8.5-4.4 3.8 1.4 5.6L12 15.6 7 18.7l1.4-5.6L4 9.3l5.8-.5z',
    bina: 'M3.5 9.5 12 4l8.5 5.5M5.5 10v8M9.5 10v8M14.5 10v8M18.5 10v8M3.5 20h17',
    soru: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.7.4-1 .9-1 1.6M12 16.5h.01',
    filiz: 'M12 20v-8M12 12c0-4 2.5-6.5 7-6.5 0 4-2.5 6.5-7 6.5zM12 14.5c0-3-2-5-5.5-5 0 3 2 5 5.5 5z',
    gunes: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4',
    kure: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM3.5 12h17M12 3.5c2.4 2.4 3.5 5.3 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.3-3.5-8.5s1.1-6.1 3.5-8.5z',
    erisim: 'M12 6a1.7 1.7 0 1 0 0-3.4A1.7 1.7 0 0 0 12 6zM5 8.5l7 1.6 7-1.6M12 10.1v4.4M9 21l3-6.5 3 6.5',
    ayak: 'M8 20.5c-1.4 0-2.5-1.3-2.5-3.2 0-2.5 1.2-5.8 3-5.8 1.4 0 2.2 1.4 2.2 3.4 0 3-1 5.6-2.7 5.6zM16 17.5c-1.4 0-2.5-1.3-2.5-3.2 0-2.5 1.2-5.8 3-5.8 1.4 0 2.2 1.4 2.2 3.4 0 3-1 5.6-2.7 5.6z',
    nefes: 'M3.5 12c2.5-4 5-4 7 0s4.5 4 7 0M3.5 17c2.5-4 5-4 7 0s4.5 4 7 0M3.5 7c2.5-4 5-4 7 0s4.5 4 7 0',
    konus: 'M4.5 5.5h15v10h-7l-4.5 4v-4h-3.5zM8.5 10.5h7',
    kaynak: 'M5 4.5h9a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3zM9 9h5M9 12.5h5',
    zil: 'M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5zM10 20.5h4',
    zarf: 'M3.5 6.5h17v11h-17zM4 7.5l8 6 8-6',
    /* 1.1: aynı simge iki ekranda kullanılmasın diye eklendi */
    hafta: 'M4.5 4.5h4v15h-4zM10 4.5h4v9.500h-4zM15.5 4.5h4V17h-4z',
    program: 'M4 5h16v14.5H4zM4 9.5h16M9.3 5v14.5M14.7 9.5v10M4 14.5h16',
    kitaplik: 'M4.5 5h4v14.5h-4zM8.5 7.5h4v12h-4zM13.4 6.4l3.7-1 3.5 13.1-3.7 1z',
    karne: 'M6 3.5h12v17H6zM9 16.5V14M12 16.5V10.5M15 16.5v-4M9 7h6',
    okuma: 'M12 7.2c-2-1.5-4.7-2-8.5-2v12.6c3.8 0 6.5 .5 8.5 2 2-1.5 4.7-2 8.5-2V5.2c-3.8 0-6.5 .5-8.5 2zM12 7.2v12.6',
    tabela: 'M12 3.5v17M12 5h6.5l2 2.2-2 2.2H12M12 11.5H5.5l-2 2.2 2 2.2H12M9 20.5h6',
    pusula: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM15.5 8.5l-2.2 4.8-4.8 2.2 2.2-4.8z',
    sss: 'M4.5 4.5h15v11.5h-7l-4.5 4v-4h-3.5zM10.2 8.7a1.9 1.9 0 1 1 2.7 1.7c-.6.3-.9.7-.9 1.3M12 13.7h.01'
  };
  Object.keys(EK).forEach(function (k) { if (!SIMGE[k]) SIMGE[k] = EK[k]; });
  /* simge('ev') ya da simge('M4 4h16…') — süs öğesidir (aria-hidden). */
  /* Menü öbeği → renk ailesi (css .mg-*). Aile her temada aynıdır, yalnız tonu değişir; yeşil, kırmızı ve sarı doğru, yanlış ve boş içindir, burada kullanılmaz. */
  var OBEK_RENK = { 'Çalışma': 'calisma', 'Dersler': 'calisma', 'Sınav': 'sinav', 'Paylaşım': 'paylas', 'Ben': 'ben', 'Masam': 'ben', 'Yardım': 'yardim' };
  function obekRenk(ad) { return ' mg mg-' + (OBEK_RENK[ad] || 'ana'); }
  function simge(ad, secenek) {
    var d = SIMGE[ad] || (typeof ad === 'string' && /^[Mm]/.test(ad) ? ad : SIMGE.bilgi);
    var b = (secenek && secenek.boyut) || 24;
    return svgEl('svg', { class: 'ik' + (secenek && secenek.sinif ? ' ' + secenek.sinif : ''), viewBox: '0 0 24 24', width: b, height: b, 'aria-hidden': 'true', focusable: 'false' }, svgEl('path', { d: d }));
  }

  /* ---------- tarih ---------- */
  var AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  var GUNK = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  function iki(n) { return ('0' + n).slice(-2); }
  var tarih = {
    AY: AY, GUN: GUN, GUN_KISA: GUNK,
    /* Yerel saatle 'YYYY-AA-GG' */
    iso: function (d) { d = d || new Date(); return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate()); },
    bugun: function () { return tarih.iso(new Date()); },
    /* Kayıtlı an ('2026-12-22T22:24:05.000Z') → o anın YEREL günü ('2026-12-23'). Yalnız gün yazılmışsa ('2026-12-23') aynen döner.
       Anın ilk on harfi UTC günüdür: gece 00.00–03.00 arasında bir önceki günü verir. Kayıtlı bir andan gün okuyan her yer bunu kullanır. */
    yerelGun: function (x) { var s = String(x == null ? '' : x), d; if (s.length > 10) { d = new Date(s); if (!isNaN(d.getTime())) return tarih.iso(d); } return s.slice(0, 10); },
    /* 'YYYY-AA-GG' → yerel gece yarısı Date */
    cozumle: function (iso) { var p = String(iso).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); },
    gecerli: function (iso) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) return false; return tarih.iso(tarih.cozumle(iso)) === iso; },
    ekle: function (iso, gun) { var d = tarih.cozumle(iso); d.setDate(d.getDate() + gun); return tarih.iso(d); },
    /* a − b (gün) */
    gunFark: function (a, b) { var x = tarih.cozumle(a), y = tarih.cozumle(b); return Math.round((Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) - Date.UTC(y.getFullYear(), y.getMonth(), y.getDate())) / 864e5); },
    /* Haftanın Pazartesi'si */
    haftaBasi: function (iso) { var d = tarih.cozumle(iso || tarih.bugun()), g = (d.getDay() + 6) % 7; d.setDate(d.getDate() - g); return tarih.iso(d); },
    /* trTarih('2026-12-05') → '5 Aralık' · {yil:true} → '5 Aralık 2026' · {gun:true} → '5 Aralık Cumartesi' · {kisa:true} → '5 Ara' */
    trTarih: function (x, s) {
      var d = x instanceof Date ? x : tarih.cozumle(x); s = s || {};
      var m = d.getDate() + '\u00a0' + (s.kisa ? AY[d.getMonth()].slice(0, 3) : AY[d.getMonth()]);      // gün, ay ve yıl satır sonunda ayrılmaz
      if (s.yil) m += '\u00a0' + d.getFullYear();
      if (s.gun) m += ' ' + GUN[d.getDay()];
      return m;
    },
    gunAd: function (iso, kisa) { var g = tarih.cozumle(iso).getDay(); return kisa ? GUNK[g] : GUN[g]; },
    saat: function (d) { d = d || new Date(); return iki(d.getHours()) + ':' + iki(d.getMinutes()); },
    /* '19:30' → '19.30': saklanan biçim iki noktalı, ekranda görünen noktalıdır */
    saatYaz: function (s) { return String(s || '').replace(':', '.'); },
    /* 'bugün' · 'dün' · '3 gün önce' · 'yarın' · '5 gün sonra' */
    goreli: function (iso) {
      var f = tarih.gunFark(iso, tarih.bugun());
      if (f === 0) return 'bugün'; if (f === -1) return 'dün'; if (f === 1) return 'yarın';
      return f < 0 ? (-f) + '\u00a0gün önce' : f + '\u00a0gün sonra';
    },
    /* 75 → '1 sa 15 dk' · 45 → '45 dk' · 120 → '2 sa' */
    dkYaz: function (dk) {
      dk = Math.max(0, Math.round(+dk || 0));
      if (dk < 60) return dk + '\u00a0dk';
      var s = Math.floor(dk / 60), k = dk % 60;
      return s + '\u00a0sa' + (k ? '\u00a0' + k + '\u00a0dk' : '');      // süre bölünmez
    }
  };
  /* 12.5 → '12,5' · sayi(12.256, 2) → '12,26' */
  function sayi(n, ondalik) {
    if (n == null || !isFinite(n)) return '—';
    var s = ondalik == null ? String(Math.round(n * 100) / 100) : (+n).toFixed(ondalik);
    return s.replace('.', ',');
  }

  /* ---------- pencere (dialog) ---------- */
  var acikPencereler = [], geriYoksay = 0;
  /* Geçmişte kendi eklediğimiz girdiden bir adım geri (karsilama.js kayittanIn): kişinin Geri'si sayılmaz, açık pencereyi kapatmaz. */
  function geriAdim() { geriYoksay++; window.history.back(); }
  window.addEventListener('popstate', function () {
    if (geriYoksay > 0) { geriYoksay--; return; }
    var p = acikPencereler[acikPencereler.length - 1];
    if (p && p.kapatilamaz) { if (!p.gecmissiz) { try { window.history.pushState({ cmPencere: 'zorunlu' }, ''); } catch (e) { /* yok say */ } } return; }   // kapatılamaz pencere geri tuşuyla kapanmaz; gecmissiz olan geçmişi de tutmaz
    if (p) p._kapat(undefined, true);
  });
  /* pencere({baslik, icerik, eylemler:[{ad, tur:'ana|ikinci|sade|tehlike', deger, tikla(p)}], kapatilabilir, genis, gecmissiz})
     → {dialog, govde, kapat(deger), bitti:Promise<deger>}
     eylem.tikla(p) false döndürürse pencere açık kalır; Promise döndürürse sonucu beklenir. Esc/geri/× → undefined.
     gecmissiz: pencere geçmişe kendi girdisini eklemez; tarayıcının Geri tuşu pencereyi değil sayfayı geri alır, kişi geldiği sayfaya döner
     (kapatılamayan bilgi pencereleri: “Önce tarayıcıda aç”, “Masanı ana ekrana ekle”). Şifre gibi zorunlu pencereler bunu vermez: onlarda Geri bir şey yapmaz. */
  function pencere(o) {
    o = o || {};
    var kapatilir = o.kapatilabilir !== false, bid = kimlikUret('pb'), coz, kapandi = false;
    var onceki = document.activeElement, oncekiIz = null;
    try { oncekiIz = CM.ekran && CM.ekran.odakAl ? CM.ekran.odakAl() : null; } catch (e) { oncekiIz = null; }      // pencere açıkken ekran baştan çizilirse açan düğme silinir: izi tutulur
    var govde = el('div', { class: 'pencere-govde' }, o.icerik);
    var alt = el('div', { class: 'pencere-alt' });
    var dlg = el('dialog', { class: 'pencere' + (o.genis ? ' genis' : ''), 'aria-labelledby': bid },
      el('div', { class: 'pencere-ust' },
        el('h2', { id: bid, tabindex: '-1' }, o.baslik || ''),
        kapatilir ? el('button', { type: 'button', class: 'dugme sade simgeli', 'aria-label': 'Kapat', onclick: function () { p.kapat(undefined); } }, simge('carpi')) : null),
      govde, alt);
    var p = {
      dialog: dlg, govde: govde, alt: alt, kapatilamaz: !kapatilir, gecmissiz: !!o.gecmissiz,
      bitti: new Promise(function (c) { coz = c; }),
      kapat: function (deger) { p._kapat(deger, false); },
      _kapat: function (deger, geridenGeldi) {
        if (kapandi) return; kapandi = true;
        var i = acikPencereler.indexOf(p); if (i >= 0) acikPencereler.splice(i, 1);
        var sk = document.getElementById('cmSerit');
        if (sk) seritAc(sk);
        if (sk && dlg.contains(sk)) (acikPencereler.length ? acikPencereler[acikPencereler.length - 1].dialog : document.body).appendChild(sk);
        try { if (dlg.open && dlg.close) dlg.close(); } catch (e) { /* yok say */ }
        if (dlg.parentNode) dlg.parentNode.removeChild(dlg);
        if (!geridenGeldi && window.history.state && window.history.state.cmPencere) { geriYoksay++; window.history.back(); }
        if (onceki && onceki.focus && document.contains(onceki)) { try { onceki.focus(); } catch (e) { /* yok say */ } }
        else if (oncekiIz && !acikPencereler.length) { try { CM.ekran.odakVer(oncekiIz); } catch (e) { /* yok say */ } }      // açan düğme yeniden çizildi: odak aynı düğmenin yenisine (yoksa sıradakine) döner
        coz(deger);
      }
    };
    /* "Sil" her pencerede solda, ana düğme hep sağda: çağıran hangi sırayla yazarsa yazsın yer değişmez (26.12). */
    var ey = o.eylemler || [], silMi = function (e) { return e.ad === 'Sil'; };
    ey.filter(silMi).concat(ey.filter(function (e) { return !silMi(e); })).forEach(function (e) {
      alt.appendChild(el('button', {
        type: 'button', class: 'dugme ' + (e.tur || 'ikinci'), disabled: !!e.kapali, 'aria-label': e.etiket || null,
        onclick: function () {
          var r = e.tikla ? e.tikla(p) : undefined;
          if (r === false) {      // uyarı pencerenin kaydırılan kısmında kaldıysa görünür yere gelir
            [].some.call(dlg.querySelectorAll('[role="alert"]'), function (h) { if (!h.textContent.trim() || !h.getClientRects().length) return false; try { h.scrollIntoView({ block: 'nearest' }); } catch (x) { /* yok say */ } return true; });
            return;
          }
          if (r && typeof r.then === 'function') { r.then(function (x) { if (x !== false) p.kapat(e.deger !== undefined ? e.deger : x); }, function () { }); return; }
          p.kapat(e.deger !== undefined ? e.deger : r);
        }
      }, e.ad));
    });
    if (!alt.firstChild) alt.hidden = true;
    dlg.addEventListener('cancel', function (ev) { ev.preventDefault(); if (kapatilir) p.kapat(undefined); });
    /* Tarayıcı Esc'i iki kez basınca iletişim kutusunu engellenemeden kapatabilir: kapatılamaz pencere hemen yeniden açılır (13.12); kapatılabilir pencere yarım kalmasın, düzgün kapatılır (23.12). */
    dlg.addEventListener('close', function () { if (kapandi || !dlg.isConnected) return; if (kapatilir) { p.kapat(undefined); return; } try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); } });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg && kapatilir) p.kapat(undefined); });
    document.body.appendChild(dlg);
    try { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); } catch (e) { dlg.setAttribute('open', ''); }
    if (CM.yer && CM.yer.pencere) { try { CM.yer.pencere(dlg, o.baslik); } catch (e) { /* yok say */ } }      // uygulama bu pencerede yazı yarımken kapanmışsa yazı geri gelir (yer.js)
    acikPencereler.push(p);
    if (!o.gecmissiz) { try { window.history.pushState({ cmPencere: bid }, ''); } catch (e) { /* yok say */ } }
    var ilk = govde.querySelector('[data-ilk-odak]') || govde.querySelector('input:not([type=hidden]),select,textarea') || dlg.querySelector('#' + bid);
    if (ilk && ilk.focus) { try { ilk.focus(); } catch (e) { /* yok say */ } }
    return p;
  }
  /* Kendi <dialog>'unu kuran dosyalar için (sorun.js "Bize yaz", öğretmenin tam ekran karekodu): pencere Geri tuşuyla kapanır, arkadaki ekran değişmez (337).
     → birak(): pencere kapanırken bir kez çağrılır; geçmişteki girdisini geri alır. kapatFn Geri tuşunda çağrılır. */
  function pencereKaydi(dlg, kapatFn) {
    var bitti = false;
    function birak(geridenGeldi) {
      if (bitti) return; bitti = true;
      var i = acikPencereler.indexOf(p); if (i >= 0) acikPencereler.splice(i, 1);
      var sk = document.getElementById('cmSerit');
      if (sk && dlg.contains(sk)) { seritAc(sk); (acikPencereler.length ? acikPencereler[acikPencereler.length - 1].dialog : document.body).appendChild(sk); }
      if (geridenGeldi !== true && window.history.state && window.history.state.cmPencere) { geriYoksay++; window.history.back(); }
    }
    var p = { dialog: dlg, kapatilamaz: false, gecmissiz: false, _kapat: function () { birak(true); kapatFn(); } };
    acikPencereler.push(p);
    try { window.history.pushState({ cmPencere: kimlikUret('pb') }, ''); } catch (e) { /* yok say */ }
    return birak;
  }
  function pencereAcik() { return acikPencereler.length > 0; }
  /* Pencere kapanırken tarayıcı geçmişinde bir adım geri gidilir (yukarıda); ekran değiştiren iş bu adım bitince yapılır, yoksa geri adım yeni ekranı geri alır. */
  function pencereSonrasi(fn) {
    var bitti = false;
    function calis() { if (bitti) return; bitti = true; window.removeEventListener('popstate', calis); fn(); }
    window.addEventListener('popstate', calis);
    setTimeout(calis, 300);
  }

  /* onayla({baslik, metin, evet:'Sil', hayir:'Vazgeç', tehlike:true, yazarak:'SİL', siz:true}) → Promise<bool>
     siz:true → veli/öğretmen sayfaları için "siz" dili (varsayılan öğrenci dili: "sen"). yazarakEtiket ile etiket ayrıca verilebilir. */
  function onayla(o) {
    o = typeof o === 'string' ? { metin: o } : (o || {});
    var girdi = null, ana;
    var icerik = [typeof o.metin === 'string' ? el('p', o.metin) : o.metin];
    if (o.yazarak) {
      girdi = el('input', { type: 'text', class: 'girdi', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Onay için ' + o.yazarak + (o.siz ? ' yazın' : ' yaz') });
      icerik.push(alan(o.yazarakEtiket || ('Onaylamak için ' + o.yazarak + (o.siz ? ' yazın' : ' yaz')), girdi));
    }
    var p = pencere({
      baslik: o.baslik || (o.siz ? 'Emin misiniz?' : 'Emin misin?'), icerik: icerik,
      eylemler: [
        { ad: o.hayir || 'Vazgeç', tur: 'ikinci', deger: false },
        { ad: o.evet || 'Evet', tur: o.tehlike ? 'tehlike' : 'ana', deger: true, tikla: function () { if (girdi && girdi.value.trim().toLocaleUpperCase('tr') !== String(o.yazarak).toLocaleUpperCase('tr')) { girdi.focus(); return false; } } }
      ]
    });
    if (girdi) {
      ana = p.alt.lastChild; ana.disabled = true;
      girdi.addEventListener('input', function () { ana.disabled = girdi.value.trim().toLocaleUpperCase('tr') !== String(o.yazarak).toLocaleUpperCase('tr'); });
    }
    return p.bitti.then(function (v) { return v === true; });
  }

  /* ---------- alt bildirim şeridi ---------- */
  var seritZaman = null, seritOnceki = null;   // seritOnceki: şerit çıktığı anda odaktaki öğe ve izi (şerit kapanınca odak oraya döner)
  function seritOdakGeri() {
    var o = seritOnceki || {}, h = o.el && o.el !== document.body && document.contains(o.el) && o.el.getClientRects().length ? o.el : null;
    if (!h && !acikPencereler.length) {
      var kat = document.querySelector('body > [aria-modal="true"]');      // odak modu gibi tam ekran katman: odak katmanın içinde kalır
      if (kat) h = kat.querySelector('[data-bt]') || kat.querySelector('button:not([disabled])') || kat.querySelector('[tabindex="-1"]');
      else { try { if (CM.ekran && CM.ekran.odakVer) CM.ekran.odakVer(o.iz || { kendi: null, sonra: [], once: [] }); } catch (e) { /* yok say */ } return; }
    }
    if (h) { try { h.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
  }
  /* Şerit açık pencerenin içine taşınır; pencerenin içeriğini gizleyen bir iş (destek kartı) onu da gizlemiş olabilir. */
  function seritAc(k) { k.hidden = false; k.classList.remove('dk-arka'); }
  /* bildir('Kaydedildi') · bildir('Silindi', {geriAl: fn}) · {sure: ms, eylem:{ad, tikla}} */
  function bildir(metin, s) {
    s = s || {};
    // Cihazda yer yokken kayıt yazılamaz; ardından gelen "kaydedildi" bildirimi uyarının yerine geçemez (22.12).
    var h = CM.veri && CM.veri.sonHata; if (h && s.tur !== 'uyari' && Date.now() - h.zaman < 400) return { kapat: function () {} };      // başarısız yazımın bildirimi en çok 90 ms sonra gelir; sonraki işler etkilenmez
    var kap = document.getElementById('cmSerit');
    if (!kap) { kap = el('div', { id: 'cmSerit', class: 'serit-kap', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(kap); }
    // Açık bir pencere varsa şerit onun içinde görünür (dialog üst katmandadır).
    var ust = acikPencereler.length ? acikPencereler[acikPencereler.length - 1].dialog : document.body;
    if (kap.parentNode !== ust) ust.appendChild(kap);
    seritAc(kap);
    /* Şeritteki düğmeye klavyeyle basılınca (ya da süresi dolunca, ya da yerine yeni şerit gelince) şerit silinir; odak onun içindeyse sayfanın
       başına düşmesin: bildirim verildiği anda odakta duran öğeye, o kalktıysa izine (sıradaki öğe, ekran başlığı), katman açıksa katmanın içine döner. */
    var icindeydi = kap.contains(document.activeElement);
    if (!icindeydi) {
      seritOnceki = { el: document.activeElement, iz: null };
      try { seritOnceki.iz = CM.ekran && CM.ekran.odakAl ? CM.ekran.odakAl() : null; } catch (e) { /* yok say */ }
    }
    bosalt(kap); clearTimeout(seritZaman);
    if (icindeydi) seritOdakGeri();
    function kapat() {
      var icinde = kap.contains(document.activeElement);
      bosalt(kap); clearTimeout(seritZaman);
      document.documentElement.style.removeProperty('--serit-boy');
      if (icinde) seritOdakGeri();
    }
    var eylem = s.geriAl ? { ad: 'Geri al', tikla: s.geriAl } : s.eylem;
    // Söz ile düğme adı birlikte uzunsa (52 harften çok) dar ekranda iki sıra çizilir (masa.css · .serit.iki): söz üstte, düğmeler altta.
    var iki = !!eylem && String(metin).length + String(eylem.ad).length > 52;
    kap.appendChild(el('div', { class: 'serit' + (s.tur ? ' ' + s.tur : '') + (iki ? ' iki' : '') },
      el('span', { class: 'serit-metin' }, metin),
      eylem ? el('button', { type: 'button', class: 'dugme sade', onclick: function () { kapat(); eylem.tikla(); } }, eylem.ad) : null,
      el('button', { type: 'button', class: 'dugme sade simgeli', 'aria-label': 'Bildirimi kapat', onclick: kapat }, simge('carpi', { boyut: 20 }))));
    if (s.sure !== 0) seritZaman = setTimeout(kapat, s.sure || (eylem ? 9000 : 5000));
    /* Şeride yer açan yerler için boyu (odak modu: masa.css). Bir kare sonra ölçülür: hemen ölçülünce, ardından yeniden çizilecek ekran boşuna bir kez daha yerleştiriliyordu (27.12). */
    window.requestAnimationFrame(function () { if (kap.firstChild) { try { document.documentElement.style.setProperty('--serit-boy', kap.offsetHeight + 'px'); } catch (e) { /* yok say */ } } });

    return { kapat: kapat };
  }

  /* ---------- form yardımcıları ---------- */
  /* alan('Ders', secimOgesi, {ipucu:'…'}) → .alan (tek kontrol → <label>, bileşik kontrol → grup) */
  function alan(etiket, kontrol, s) {
    s = s || {};
    var tek = kontrol && kontrol.nodeType === 1 && /^(INPUT|SELECT|TEXTAREA)$/.test(kontrol.tagName);
    var ipucu = s.ipucu ? el('small', { class: 'alan-ipucu', id: kimlikUret('ip') }, s.ipucu) : null;
    if (tek) {
      if (ipucu) kontrol.setAttribute('aria-describedby', ipucu.id);
      return el('label', { class: 'alan' }, el('span', { class: 'alan-etiket' }, etiket), kontrol, ipucu);
    }
    var eid = kimlikUret('et');
    return el('div', { class: 'alan', role: 'group', 'aria-labelledby': eid }, el('span', { class: 'alan-etiket', id: eid }, etiket), kontrol, ipucu);
  }
  /* girdi({tur:'text', deger, yer:'…', en:40, …}) → <input class="girdi"> */
  function girdi(s) {
    s = s || {};
    var oz = { type: s.tur || 'text', class: 'girdi' };
    Object.keys(s).forEach(function (k) {
      if (k === 'tur') return;
      if (k === 'deger') oz.value = s[k]; else if (k === 'yer') oz.placeholder = s[k]; else if (k === 'en') oz.maxlength = s[k]; else oz[k] = s[k];
    });
    return el('input', oz);
  }
  function metinAlani(s) {
    s = s || {};
    var t = el('textarea', { class: 'girdi', rows: s.satir || 4, maxlength: s.en || null, placeholder: s.yer || null });
    if (s.deger) t.value = s.deger;
    return t;
  }
  /* secim({secenekler:[{deger, ad}] | [[deger, ad]], secili, bosAd:'Seç…'}) → <select class="girdi"> */
  function secim(s) {
    var sel = el('select', { class: 'girdi', 'aria-label': s.etiket || null });
    if (s.bosAd) sel.appendChild(el('option', { value: '' }, s.bosAd));
    (s.secenekler || []).forEach(function (o) {
      var d = Array.isArray(o) ? o[0] : o.deger, a = Array.isArray(o) ? o[1] : o.ad;
      sel.appendChild(el('option', { value: d == null ? '' : d }, a));
    });
    if (s.secili != null) sel.value = s.secili;
    if (s.degisti) sel.addEventListener('change', function () { s.degisti(sel.value); });
    return sel;
  }
  /* sayiAlani({deger, min, max, adim, etiket, birim, degisti}) → .sayi öğesi; .al() sayı döner, .koy(v) yazar */
  function sayiAlani(s) {
    s = s || {};
    var min = s.min != null ? s.min : 0, max = s.max != null ? s.max : 9999, adim = s.adim || 1;
    var g = el('input', { type: 'number', class: 'girdi', inputmode: 'numeric', min: min, max: max, step: adim, 'aria-label': s.etiket || null, value: s.deger != null ? s.deger : min });
    function kis(v) { v = Math.round(+v); if (!isFinite(v)) v = min; return Math.max(min, Math.min(max, v)); }
    var izleyen = [];
    function duyur() { var v = +g.value; izleyen.forEach(function (f) { f(v); }); }
    function koy(v, haber) { g.value = kis(v); duyur(); if (haber && s.degisti) s.degisti(+g.value); }
    var kok = el('div', { class: 'sayi' },
      el('button', { type: 'button', class: 'dugme ikinci simgeli', 'aria-label': (s.etiket || 'Değer') + ': ' + adim + ' azalt', onclick: function () { koy((+g.value || 0) - adim, true); } }, simge('eksi')),
      g,
      s.birim ? el('span', { class: 'sayi-birim' }, s.birim) : null,
      el('button', { type: 'button', class: 'dugme ikinci simgeli', 'aria-label': (s.etiket || 'Değer') + ': ' + adim + ' artır', onclick: function () { koy((+g.value || 0) + adim, true); } }, simge('arti')));
    g.addEventListener('change', function () { koy(g.value, true); });
    g.addEventListener('input', duyur);
    kok.izle = function (f) { izleyen.push(f); f(+g.value); };
    kok.al = function () { return kis(g.value); };
    kok.koy = function (v) { koy(v, false); };
    kok.girdi = g;
    return kok;
  }
  /* hazirSure(sayiAlani, [15, 30], {once: fn}): kutunun yanındaki hazır süreler; kutudaki süreyle aynı olan seçili görünür */
  function hazirSure(alan, sureler, s) {
    s = s || {};
    var kok = el('div', { class: 'cipler hazir', role: 'group', 'aria-label': 'Hazır süreler' }, sureler.map(function (m) {
      return el('button', { type: 'button', class: 'cip', 'aria-pressed': 'false', onclick: function () { if (s.once) s.once(); alan.koy(m); } }, m + '\u00a0dk');
    }));
    alan.izle(function (v) { sureler.forEach(function (m, i) { kok.children[i].setAttribute('aria-pressed', v === m ? 'true' : 'false'); }); });
    return kok;
  }
  /* cipDuzen(.cipler): az seçenekli sırada sonuncusu alt satıra tek başına düşmez. Önce araları sıkışıp tek sıra olur; sığmazsa eşit kutulu iki sıraya bölünür. */
  function cipDuzen(kok) {
    if (!window.ResizeObserver || !window.requestAnimationFrame) return kok;
    var iz = '', n, sirada = false;
    function duzelt() {
      sirada = false;
      var tek = kok.classList.contains('cip-tek'); if (tek) kok.classList.remove('cip-tek');      // tek sıra kabı geniş tutar: gerçek en, sarılmış hâlde ölçülür
      var C = [].filter.call(kok.children, function (c) { return c.offsetWidth > 0; }), w = kok.clientWidth;
      if (tek) kok.classList.add('cip-tek');
      n = C.length;
      var yeni = w + '|' + n + '|' + (n ? window.getComputedStyle(C[0]).fontSize : '');      // en, seçenek sayısı ya da yazı boyutu değişince yeniden dizilir
      if (yeni === iz) return;
      iz = yeni;
      kok.classList.remove('cip-tek', 'cip-es'); kok.style.removeProperty('--cn');
      if (!w || n < 3 || n > 8) return;
      if (C[n - 1].offsetTop === C[n - 2].offsetTop) return;                       // sonuncusu yalnız değil
      kok.classList.add('cip-tek');
      if (kok.scrollWidth <= w + 1) return;
      kok.classList.remove('cip-tek');
      /* Üç seçenek yan yana, dört seçenek ikişerli (uzun ad iki satır); dörtten çoğunda yazı tek satıra sığmalı: sığmazsa sütun azaltılır, son sırada yine tek kutu kalacaksa kutular eşitlenmez. */
      var px = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16, ilk = n === 3 ? 3 : Math.ceil(n / 2), cn, oldu = false;
      kok.classList.add('cip-es');
      for (cn = ilk; cn >= 2 && !oldu; cn--) {
        if (cn < ilk && (n <= 4 || n % cn === 1)) continue;
        kok.style.setProperty('--cn', String(cn));
        oldu = !C.some(function (c) { return c.scrollWidth > c.clientWidth + 1 || c.offsetHeight > (n <= 4 ? 60 : 48) * px / 16; });
      }
      if (!oldu) { kok.classList.remove('cip-es'); kok.style.removeProperty('--cn'); }
    }
    new ResizeObserver(function () { if (!sirada) { sirada = true; window.requestAnimationFrame(duzelt); } }).observe(kok);
    kok._cipYeni = function () { kok.classList.remove('cip-tek'); iz = ''; duzelt(); };
    return kok;
  }
  /* Telefon yan çevrilip geri dönünce: tek sıraya alınmış düğmeler kabı geniş tuttuğu için kendi kendine daralamaz, burada yeniden dizilir. */
  var cipZ = 0;
  window.addEventListener('resize', function () {
    window.clearTimeout(cipZ);
    cipZ = window.setTimeout(function () { [].forEach.call(document.querySelectorAll('.cipler.cip-tek'), function (k) { if (k._cipYeni) k._cipYeni(); }); }, 60);
  });
  /* cipSecim({secenekler:[{deger, ad}], secili, coklu, degisti, etiket}) → .cipler; .al() değer (çokluysa dizi), .koy(v) */
  function cipSecim(s) {
    var secili = s.coklu ? (s.secili || []).slice() : s.secili;
    var yedi = (s.secenekler || []).length === 7 && s.secenekler.every(function (o) { return String(Array.isArray(o) ? o[1] : o.ad).length <= 3; });   // haftanın günleri: tek sıra
    var kok = el('div', { class: 'cipler' + (yedi ? ' yedi' : ''), role: 'group', 'aria-label': s.etiket || null });
    function ciz() {
      bosalt(kok);
      (s.secenekler || []).forEach(function (o) {
        var d = Array.isArray(o) ? o[0] : o.deger, a = Array.isArray(o) ? o[1] : o.ad, uzun = Array.isArray(o) ? o[2] : o.uzun;      // [değer, kısa ad, ekran okuyucuya tam ad]
        var basili = s.coklu ? secili.indexOf(d) >= 0 : secili === d;
        kok.appendChild(el('button', {
          type: 'button', class: 'cip', 'aria-pressed': basili ? 'true' : 'false', 'aria-label': uzun || null,
          onclick: function () {
            if (s.coklu) { var i = secili.indexOf(d); if (i >= 0) secili.splice(i, 1); else secili.push(d); }
            else secili = (secili === d && s.bosOlabilir) ? null : d;
            var odak = [].indexOf.call(kok.children, this); ciz();
            if (kok.children[odak]) kok.children[odak].focus();
            if (s.degisti) s.degisti(s.coklu ? secili.slice() : secili);
          }
        }, a));
      });
    }
    ciz();
    kok.al = function () { return s.coklu ? secili.slice() : secili; };
    kok.koy = function (v) { secili = s.coklu ? (v || []).slice() : v; ciz(); };
    return yedi ? kok : cipDuzen(kok);
  }
  /* renkSecim({secili, degisti}) → .renk-sec: renk seçenekleri (CM.renk.LISTE), her biri küçük canlı örnekle (css/renk.css · .renk-ornek kendi renklerini taşır).
     Seçili olan yalnız renkle değil, kalın çerçeve + onay işaretiyle belli olur (ekran okuyucuya aria-pressed). Tablo yoksa (eski sayfa) null döner. */
  function renkSecim(s) {
    var R = CM.renk; if (!R) return null;
    s = s || {};
    var secili = R.gecerli(s.secili) ? s.secili : R.VARSAYILAN;
    var kok = el('div', { class: 'renk-sec', role: 'group', 'aria-label': s.etiket || 'Renk' });
    function ciz() {
      bosalt(kok);
      R.LISTE.forEach(function (r) {
        var basili = secili === r.kod;
        kok.appendChild(el('button', {
          type: 'button', class: 'renk-oge', 'data-kod': r.kod, 'aria-pressed': basili ? 'true' : 'false',
          onclick: function () {
            if (secili === r.kod) return;
            secili = r.kod; ciz();
            var o = kok.querySelector('[data-kod="' + r.kod + '"]'); if (o) o.focus({ preventScroll: true });
            if (s.degisti) s.degisti(secili);
          }
        },
          el('span', { class: 'renk-ornek', 'data-renk': r.kod, 'aria-hidden': 'true' },
            el('span', { class: 'ro-kart' }, el('span', { class: 'ro-satir' }), el('span', { class: 'ro-satir kisa' }), el('span', { class: 'ro-dugme' })),
            el('span', { class: 'ro-yan' }, el('span', { class: 'ro-nokta' }), el('span', { class: 'ro-hap' }))),
          el('span', { class: 'renk-alt' },
            el('span', { class: 'renk-isaret', 'aria-hidden': 'true' }, basili ? simge('tik', { boyut: 16 }) : null),
            el('span', { class: 'renk-ad' }, el('b', r.ad), el('small', r.alt)))));
      });
    }
    ciz();
    kok.al = function () { return secili; };
    kok.koy = function (v) { if (R.gecerli(v)) { secili = v; ciz(); } };
    return kok;
  }
  /* Sonuç dili (1.1): her ekranda ve her temada aynı. Doğru yeşil ✓ · yanlış kırmızı ✕ · boş sarı –. Renk tek başına anlatmaz: işaret hep yanındadır (renk ayırt edemeyen ve siyah beyaz baskı için).
     dybIsaret('d'|'y'|'b') → işaret simgesi · dybOzet({d, y, b}) → satır içi özet; ekran okuyucu "12 doğru, 3 yanlış, 5 boş" okur. */
  var DYB = { d: ['tik', 'doğru'], y: ['carpi', 'yanlış'], b: ['eksi', 'boş'] };
  function dybIsaret(k) { return simge(DYB[k][0], { boyut: 16, sinif: 'dy-isaret' }); }
  function dybOzet(t) {
    return el('span', { class: 'dy-ozet' }, ['d', 'y', 'b'].map(function (k, i) {
      return el('span', { class: 'dy dy-' + k }, dybIsaret(k), String(+t[k] || 0), el('span', { class: 'gizli' }, '\u00a0' + DYB[k][1] + (i < 2 ? ', ' : '')));
    }));
  }
  /* dyb({d, y, b, degisti}) → .dyb (Doğru / Yanlış / Boş üçlü sayı girişi); .al() → {d, y, b} */
  function dyb(s) {
    s = s || {};
    function kutu(ad, sinif, deger) {
      var g = el('input', { type: 'number', class: 'girdi', inputmode: 'numeric', min: 0, max: 999, step: 1, value: deger != null ? deger : '', placeholder: '0' });
      g.addEventListener('input', function () { if (s.degisti) s.degisti(kok.al()); });
      g.addEventListener('focus', function () { try { g.select(); } catch (e) { /* yok say */ } });
      return { g: g, kok: el('label', { class: 'dyb-kutu ' + sinif }, el('span', dybIsaret(sinif), ad), g) };
    }
    var D = kutu('Doğru', 'd', s.d), Y = kutu('Yanlış', 'y', s.y), B = kutu('Boş', 'b', s.b);
    var kok = el('div', { class: 'dyb' }, D.kok, Y.kok, B.kok);
    function oku(g) { var v = Math.round(+g.value); return isFinite(v) && v > 0 ? Math.min(999, v) : 0; }
    kok.al = function () { return { d: oku(D.g), y: oku(Y.g), b: oku(B.g) }; };
    kok.koy = function (v) { D.g.value = v.d || ''; Y.g.value = v.y || ''; B.g.value = v.b || ''; };
    return kok;
  }
  /* anahtar({acik, etiket, degisti}) → <button role="switch" class="anahtar"> */
  function anahtar(s) {
    var b = el('button', { type: 'button', class: 'anahtar', role: 'switch', 'aria-checked': s.acik ? 'true' : 'false', 'aria-label': s.etiket || null });
    b.addEventListener('click', function () {
      var yeni = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', yeni ? 'true' : 'false');
      if (s.degisti) s.degisti(yeni);
    });
    return b;
  }
  /* sekmeler({sekmeler:[{kod, ad}], secili, degisti, etiket}) → .sekmeler (role=tablist); .sec(kod) */
  function sekmeler(s) {
    var kok = el('div', { class: 'sekmeler', role: 'tablist', 'aria-label': s.etiket || null }), secili = s.secili || (s.sekmeler[0] && s.sekmeler[0].kod);
    function ciz() {
      bosalt(kok);
      s.sekmeler.forEach(function (x, i) {
        kok.appendChild(el('button', {
          type: 'button', role: 'tab', class: 'sekme', 'aria-selected': x.kod === secili ? 'true' : 'false', tabindex: x.kod === secili ? '0' : '-1',
          onclick: function () { sec(x.kod, true); },
          onkeydown: function (ev) {
            var y = ev.key === 'ArrowRight' ? i + 1 : ev.key === 'ArrowLeft' ? i - 1 : -9;
            if (y === -9) return; ev.preventDefault();
            y = (y + s.sekmeler.length) % s.sekmeler.length; sec(s.sekmeler[y].kod, true);
          }
        }, x.ad));
      });
      if (window.requestAnimationFrame) window.requestAnimationFrame(gorunsun);
    }
    /* Dar ekranda sekmeler yana kayar: seçili sekme ekranın dışında kalırsa hangi bölümde olunduğu görünmez; ortaya alınır. */
    function gorunsun() {
      var b = kok.querySelector('[aria-selected="true"]');
      if (!b || kok.scrollWidth <= kok.clientWidth + 1) return;
      var k = kok.getBoundingClientRect(), r = b.getBoundingClientRect();
      kok.scrollLeft += r.left - k.left - (k.width - r.width) / 2;
    }
    function sec(kod, odak) {
      secili = kod; ciz();
      if (odak) { var b = kok.querySelector('[aria-selected="true"]'); if (b) b.focus(); }
      if (s.degisti) s.degisti(kod);
    }
    ciz();
    kok.sec = function (kod) { secili = kod; ciz(); };
    kok.al = function () { return secili; };
    return kok;
  }
  /* akordeon('Başlık', icerik, {acik:true}) → <details class="akordeon"> */
  function akordeon(baslik, icerik, s) {
    return el('details', { class: 'akordeon' + (Array.isArray(icerik) && icerik.length >= 4 ? ' ac-cok' : ''), open: !!(s && s.acik) }, el('summary', baslik, simge('okasagi', { boyut: 20 })), el('div', { class: 'akordeon-ic' }, icerik));
  }
  /* tablo({basliklar:['Tarih', {ad:'Doğru', kisa:'D', sayi:true}], satirlar:[[…]], baslik:'erişilebilir ad'}) → .tablo-kap > table.tablo; kisa: telefonda görünen başlık (ekran okuyucu tam adı okur) */
  function tablo(s) {
    var bas = (s.basliklar || []).map(function (b) { return typeof b === 'string' ? { ad: b } : b; });
    return el('div', { class: 'tablo-kap' }, el('table', { class: 'tablo' },
      s.baslik ? el('caption', { class: 'gizli' }, s.baslik) : null,
      el('thead', el('tr', bas.map(function (b) { return el('th', { scope: 'col', class: (b.sayi ? 'r' : '') + (b.dyb ? ' dy-' + b.dyb : '') || null }, b.dyb ? dybIsaret(b.dyb) : null, b.kisa ? [el('span', { class: 'tb-uzun' }, b.ad), el('span', { class: 'tb-kisa', 'aria-hidden': 'true' }, b.kisa)] : b.ad); }))),
      el('tbody', (s.satirlar || []).map(function (r) {
        return el('tr', r.map(function (h, i) { return el('td', { class: bas[i] && bas[i].sayi ? 'r' : null, 'data-baslik': bas[i] ? bas[i].ad : null }, h); }));
      }))));
  }
  /* cubuk(0.4, {etiket:'Tarih ilerlemesi'}) → .cubuk (role=progressbar) */
  function cubuk(oran, s) {
    oran = Math.max(0, Math.min(1, +oran || 0));
    return el('div', { class: 'cubuk' + (s && s.sinif ? ' ' + s.sinif : ''), role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(oran * 100), 'aria-label': (s && s.etiket) || null },
      el('i', { style: { transform: 'scaleX(' + oran + ')' } }));
  }
  function rozet(metin, tur) { return el('span', { class: 'rozet' + (tur ? ' ' + tur : '') }, metin); }
  function etiket(metin, tur) { return el('span', { class: 'etiket' + (tur ? ' ' + tur : '') }, metin); }
  /* kart('Başlık', …çocuklar) → <section class="kart"> ; başlık null ise başlıksız */
  function kart(baslik) {
    var k = el('section', { class: 'kart' });
    if (baslik != null) k.appendChild(typeof baslik === 'string' ? el('h2', { class: 'kart-baslik' }, baslik) : baslik);
    for (var i = 1; i < arguments.length; i++) ekle(k, arguments[i]);
    return k;
  }
  /* satir({baslik, alt, sag, simge, tikla, etiket}) → .satir (tikla varsa <button>) */
  function satir(s) {
    var ic = [s.simge ? el('span', { class: 'satir-simge' }, typeof s.simge === 'string' ? simge(s.simge) : s.simge) : null,
      el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, s.baslik), s.alt ? el('span', { class: 'satir-alt' }, s.alt) : null),
      s.sag != null ? el('span', { class: 'satir-sag' }, s.sag) : null,
      s.tikla ? simge('oksag', { boyut: 20, sinif: 'satir-ok' }) : null];
    return s.tikla ? el('button', { type: 'button', class: 'satir', 'aria-label': s.etiket || null, onclick: s.tikla }, ic) : el('div', { class: 'satir' }, ic);
  }
  /* bos({simge:'kitap', baslik, metin, eylem:{ad, tikla}}) → .bos
     Üstte küçük çizim (satır içi SVG, süs): yumuşak zemin + simge kutusu + birkaç ışıltı. Renkler CSS değişkenlerinden (.bc-*). */
  function bosCizim(ad) {
    var d = SIMGE[ad] || SIMGE.bilgi;
    return el('span', { class: 'bos-cizim', 'aria-hidden': 'true' },
      svgEl('svg', { viewBox: '0 0 160 100', width: 160, height: 100, focusable: 'false' },
        svgEl('ellipse', { class: 'bc-golge', cx: 80, cy: 91, rx: 50, ry: 5 }),
        svgEl('circle', { class: 'bc-zemin', cx: 80, cy: 46, r: 40 }),
        svgEl('path', { class: 'bc-arti', d: 'M28 22v10M23 27h10' }),
        svgEl('path', { class: 'bc-arti bc-sari', d: 'M137 52v8M133 56h8' }),
        svgEl('circle', { class: 'bc-nokta', cx: 131, cy: 24, r: 3 }),
        svgEl('circle', { class: 'bc-nokta bc-yesil', cx: 124, cy: 76, r: 2 }),
        svgEl('circle', { class: 'bc-halka', cx: 34, cy: 66, r: 3 }),
        svgEl('g', { class: 'bc-oynak' },
          svgEl('rect', { class: 'bc-kare', x: 52, y: 18, width: 56, height: 56, rx: 16 }),
          svgEl('path', { class: 'bc-simge', d: d, transform: 'translate(62 28) scale(1.5)' }))));
  }
  function bos(s) {
    return el('div', { class: 'bos' },
      bosCizim(s.simge || 'bilgi'),
      s.baslik ? el('h3', s.baslik) : null,
      s.metin ? el('p', s.metin) : null,
      s.eylem ? el('button', { type: 'button', class: 'dugme ana' + (s.eylem.sinif ? ' ' + s.eylem.sinif : ''), onclick: s.eylem.tikla }, s.eylem.ad) : null);
  }
  /* bilgi('metin' | öğe, 'bilgi|uyari|iyi') → .bilgi */
  function bilgi(icerik, tur) {
    tur = tur || 'bilgi';
    return el('div', { class: 'bilgi' + (tur !== 'bilgi' ? ' ' + tur : ''), role: 'note' }, simge(tur === 'uyari' ? 'uyari' : tur === 'iyi' ? 'tik' : 'bilgi', { boyut: 20 }), el('div', icerik));
  }
  /* iPhone ve iPad'de uygulamaya giden tek düğme (adres surum.js'te) */
  function appStore(ad) { return el('a', { class: 'dugme ana', href: CM.APPSTORE, target: '_blank', rel: 'noopener' }, simge('telefon'), ad || 'App Store’dan indir'); }
  /* dugme('Kaydet', {tur:'ana', simge:'tik', tikla: fn}) → <button class="dugme …"> */
  function dugme(ad, s) {
    s = s || {};
    return el('button', { type: s.tip || 'button', class: 'dugme ' + (s.tur || 'ikinci') + (s.sinif ? ' ' + s.sinif : ''), disabled: !!s.kapali, 'aria-label': s.etiket || null, onclick: s.tikla || null },
      s.simge ? simge(s.simge, { boyut: 20 }) : null, ad);
  }

  /* ---------- grafikler (yazılar HTML, en az 14 px; ekran okuyucu için gizli tablo) ---------- */
  function gizliTablo(baslik, sutun, satirlar) {
    /* Tablo, .gizli'nin 1 px genişliğini dinlemez (içeriği kadar yer ister) ve dar ekranda sayfayı yana kaydırır;
       bu yüzden kırpan bir div ile sarılır. */
    return el('div', { class: 'gizli' }, el('table', el('caption', baslik || 'Grafik verisi'),
      el('thead', el('tr', sutun.map(function (s) { return el('th', { scope: 'col' }, s); }))),
      el('tbody', satirlar.map(function (r) { return el('tr', r.map(function (h, i) { return i ? el('td', h) : el('th', { scope: 'row' }, h); })); }))));
  }
  /* cubukGrafik({baslik, veri:[{ad, deger, uzunAd, tur:'vurgu|soluk|bos', not}], birim:'dk', hedef, ozet, degerYaz:fn}) → <figure class="grafik"> */
  function cubukGrafik(s) {
    var veri = s.veri || [], enCok = Math.max.apply(null, veri.map(function (v) { return +v.deger || 0; }).concat([s.hedef || 0, 1]));
    var yaz = s.degerYaz || function (v) { return String(v); };
    var alanEl = el('div', { class: 'cubuklar', 'aria-hidden': 'true', style: { '--n': String(veri.length || 1) } },
      veri.map(function (v) {
        var d = +v.deger || 0, y = Math.round(d / enCok * 100);
        return el('div', { class: 'cubuk-sutun' + (v.tur ? ' ' + v.tur : '') },
          el('span', { class: 'cubuk-deger' }, v.not != null ? v.not : (d ? yaz(d) : '')),
          el('span', { class: 'cubuk-govde' }, el('i', { style: { height: (v.tur === 'bos' ? 100 : Math.max(d ? 4 : 0, y)) + '%' } })),
          el('span', { class: 'cubuk-ad' }, v.ad));
      }));
    if (s.hedef) alanEl.appendChild(el('span', { class: 'cubuk-hedef', style: { bottom: 'calc(28px + (100% - 56px) * ' + (s.hedef / enCok) + ')' } }));
    return el('figure', { class: 'grafik' },
      s.baslik ? el('figcaption', s.baslik) : null,
      alanEl,
      s.ozet ? el('p', { class: 'grafik-ozet' }, s.ozet) : null,
      gizliTablo(s.baslik, ['', s.birim || 'Değer'], veri.map(function (v) { return [v.uzunAd || v.ad, v.not != null && !v.deger ? String(v.not) : yaz(+v.deger || 0) + (s.birim ? ' ' + s.birim : '')]; })));
  }
  /* cizgiGrafik({baslik, veri:[{ad, deger}], seriler:[{ad, veri:[…]}], birim, hedef, taban, enAz, duz, ozet}) → <figure class="grafik">
     duz:true → eksenin üst sınırı yuvarlak bir sayıya çıkar (56 → 60); verilmezse eski davranış (%15 pay). */
  function cizgiGrafik(s) {
    var seriler = s.seriler || [{ ad: s.birim || 'Değer', veri: s.veri || [] }];
    var hepsi = [];
    seriler.forEach(function (r) { r.veri.forEach(function (v) { if (v.deger != null) hepsi.push(+v.deger); }); });
    if (s.hedef != null) hepsi.push(+s.hedef);
    if (s.taban != null) hepsi.push(+s.taban);   // eksenin kapsayacağı taban değer (ör. 0); çizgi çizilmez
    var mn = hepsi.length ? Math.min.apply(null, hepsi) : 0, mx = hepsi.length ? Math.max.apply(null, hepsi) : 1;
    var pay = (mx - mn) * 0.15 || 1, hamUst = mx; mn = Math.max(s.enAz != null ? s.enAz : -Infinity, mn - pay); mx = mx + pay;
    if (s.duz) { var ar = hamUst - mn, ad = ar <= 12 ? 1 : ar <= 30 ? 5 : ar <= 150 ? 10 : ar <= 400 ? 50 : 100; mx = Math.ceil((hamUst + ar * 0.03) / ad) * ad; if (s.taban == null) mn = Math.max(s.enAz != null ? s.enAz : -Infinity, Math.floor(mn / ad) * ad); if (!(mx > mn)) mx = mn + 1; }
    var n = Math.max.apply(null, seriler.map(function (r) { return r.veri.length; }).concat([1]));
    function X(i) { return n > 1 ? i / (n - 1) * 100 : 50; }
    function Y(v) { return 100 - (v - mn) / (mx - mn) * 100; }
    var cizim = svgEl('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' });
    var noktalar = [];
    seriler.forEach(function (r, ri) {
      var yol = '', ilk = null, son = null;
      r.veri.forEach(function (v, i) {
        if (v.deger == null) return;
        yol += (yol ? 'L' : 'M') + X(i).toFixed(2) + ' ' + Y(+v.deger).toFixed(2) + ' ';
        if (ilk == null) ilk = i; son = i;
        noktalar.push(el('span', { class: 'cizgi-nokta s' + ri + (i === r.veri.length - 1 ? ' son' : ''), style: { left: X(i) + '%', top: Y(+v.deger) + '%' } }));
      });
      if (!yol) return;
      if (ri === 0 && son > ilk) cizim.appendChild(svgEl('path', { class: 'cizgi-alan', d: yol + 'L' + X(son).toFixed(2) + ' 100 L' + X(ilk).toFixed(2) + ' 100Z' }));
      cizim.appendChild(svgEl('path', { class: 'cizgi-yol s' + ri, d: yol, 'vector-effect': 'non-scaling-stroke' }));
    });
    if (s.hedef != null) cizim.appendChild(svgEl('path', { class: 'cizgi-hedef', d: 'M0 ' + Y(+s.hedef).toFixed(2) + ' L100 ' + Y(+s.hedef).toFixed(2), 'vector-effect': 'non-scaling-stroke' }));
    var adlar = seriler[0].veri, adim = Math.ceil(adlar.length / 6);
    return el('figure', { class: 'grafik' },
      s.baslik ? el('figcaption', s.baslik) : null,
      el('div', { class: 'cizgi', 'aria-hidden': 'true' },
        el('div', { class: 'cizgi-eksen' }, el('span', sayi(mx, 0)), el('span', sayi(mn, 0))),
        el('div', { class: 'cizgi-govde' }, cizim, noktalar),
        el('div', { class: 'cizgi-adlar' }, adlar.map(function (v, i) { return el('span', { style: { left: X(i) + '%' }, class: (i % adim === 0 || i === adlar.length - 1) && !(i !== adlar.length - 1 && adlar.length - 1 - i < adim) ? null : 'sakli' }, v.ad); }))),
      seriler.length > 1 ? el('div', { class: 'cizgi-aciklama' }, seriler.map(function (r, ri) { return el('span', { class: 's' + ri }, el('i'), r.ad); })) : null,
      s.ozet ? el('p', { class: 'grafik-ozet' }, s.ozet) : null,
      gizliTablo(s.baslik, [''].concat(seriler.map(function (r) { return r.ad; })), adlar.map(function (v, i) {
        return [v.ad].concat(seriler.map(function (r) { var x = r.veri[i]; return x && x.deger != null ? sayi(+x.deger) : '—'; }));
      })));
  }
  /* halka({oran:0..1, buyuk:'45', kucuk:'/ 120 dk', etiket:'erişilebilir özet', boyut:132, tur:'dinlenme'}) → .halka */
  function halka(s) {
    var b = s.boyut || 132, r = 50, c = 2 * Math.PI * r, o = Math.max(0, Math.min(1, +s.oran || 0));
    return el('div', { class: 'halka' + (s.tur ? ' ' + s.tur : ''), role: 'img', 'aria-label': s.etiket || ((s.buyuk || '') + ' ' + (s.kucuk || '')), style: { width: b + 'px', height: b + 'px' } },
      svgEl('svg', { viewBox: '0 0 118 118', 'aria-hidden': 'true', focusable: 'false' },
        svgEl('circle', { class: 'halka-iz', cx: 59, cy: 59, r: r }),
        o > 0 ? svgEl('circle', { class: 'halka-dolu', cx: 59, cy: 59, r: r, 'stroke-dasharray': c.toFixed(2), 'stroke-dashoffset': (c * (1 - o)).toFixed(2) }) : null),
      el('div', { class: 'halka-ic', 'aria-hidden': 'true' }, el('b', s.buyuk != null ? String(s.buyuk) : ''), s.kucuk ? el('small', s.kucuk) : null));
  }

  /* ---------- dosya ---------- */
  /* dosyaIndir('ad.json', metin, 'application/json') */
  function dosyaIndir(ad, metin, tur) {
    var blob = new Blob([metin], { type: (tur || 'application/json') + ';charset=utf-8' });
    var adres = URL.createObjectURL(blob), a = el('a', { href: adres, download: ad, style: 'display:none' });
    document.body.appendChild(a); a.click();
    setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(adres); }, 4000);
  }
  /* dosyaSec({kabul:'.json,application/json', enCokBayt}) → Promise<{ad, metin} | null> (vazgeçilirse null) */
  function dosyaSec(s) {
    s = s || {};
    return new Promise(function (coz, ret) {
      var g = el('input', { type: 'file', accept: s.kabul || '.json,application/json', style: 'position:fixed;left:-999px;top:0' });
      var bitti = false;
      function son(v, hata) { if (bitti) return; bitti = true; if (g.parentNode) g.parentNode.removeChild(g); if (hata) ret(hata); else coz(v); }
      g.addEventListener('change', function () {
        var f = g.files && g.files[0];
        if (!f) return son(null);
        if (f.size > (s.enCokBayt || 20 * 1024 * 1024)) return son(null, new Error('Dosya çok büyük.'));
        var o = new FileReader();
        o.onload = function () { son({ ad: f.name, metin: String(o.result || '') }); };
        o.onerror = function () { son(null, new Error('Dosya okunamadı.')); };
        o.readAsText(f, 'utf-8');
      });
      g.addEventListener('cancel', function () { son(null); });
      document.body.appendChild(g); g.click();
    });
  }
  /* kopyala('metin') → Promise<bool> */
  function kopyala(metin) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(metin).then(function () { return true; }, function () { return false; });
    } catch (e) { /* yok say */ }
    return Promise.resolve(false);
  }

  /* oneriAc({rol:'Öğrenci|Veli|Öğretmen', ekran, sinav, siz, kucuk}) → "Öneri ve hata bildir" penceresi.
     Sunucu yok: ileti kişinin kendi e-posta uygulamasında açılır (mailto) ya da metin kopyalanır.
     Otomatik eklenenler görünür ve tek tek silinebilir. Çalışma kaydı ve kişisel bilgi hiç eklenmez; cihazda hiçbir şey saklanmaz. */
  var DESTEK = 'merhaba@kahyonmasa.com.tr';
  function oneriAc(o) {
    o = o || {};
    var siz = !!o.siz, tur = 'Hata', g = window.innerWidth || 0;
    var ekler = [
      ['Rol', o.rol || 'Öğrenci'], ['Ekran', o.ekran || ''], ['Sürüm', CM.SURUM_AD || ''], ['Sınav', o.sinav || ''],
      ['Cihaz', g < 700 ? 'telefon' : g < 1100 ? 'tablet' : 'bilgisayar'], ['Çevrimdışı', navigator.onLine === false ? 'evet' : 'hayır']
    ].filter(function (x) { return x[1]; });
    var metin = metinAlani({ en: 500, satir: 5, yer: siz ? 'Ne oldu, ne bekliyordunuz? (en çok 500 harf)' : 'Ne oldu, ne bekliyordun? (en çok 500 harf)' });
    metin.setAttribute('data-ilk-odak', '');
    var eklerEl = el('ul', { class: 'on-ekler' }), onizle = el('pre', { class: 'ikincil', style: 'white-space:pre-wrap;margin:0' });
    var gonder = el('a', { class: 'dugme ana', href: 'mailto:' + DESTEK }, 'E-posta uygulamasında aç');
    function govdeMetni() {
      var L = [tur, '', metin.value.trim().slice(0, 500), ''];
      if (ekler.length) { L.push('—'); ekler.forEach(function (x) { L.push(x[0] + ': ' + x[1]); }); }
      return L.join('\n');
    }
    function guncelle() {
      bosalt(eklerEl);
      ekler.forEach(function (x, i) {
        eklerEl.appendChild(el('li',
          el('span', x[0] + ': ' + x[1]),
          el('button', { type: 'button', class: 'dugme sade kucuk', 'aria-label': x[0] + ' bilgisini iletiden çıkar', onclick: function () { ekler.splice(i, 1); guncelle(); } }, 'Çıkar')));
      });
      if (!ekler.length) eklerEl.appendChild(el('li', el('span', 'Otomatik eklenen bilgi kalmadı.')));
      var m = govdeMetni();
      onizle.textContent = m;
      gonder.href = 'mailto:' + DESTEK + '?subject=' + encodeURIComponent('Masadayım · ' + tur) + '&body=' + encodeURIComponent(m);
    }
    metin.addEventListener('input', guncelle);
    guncelle();
    var p = pencere({
      baslik: 'Bize yaz', genis: true,
      icerik: [
        alan('Konu', cipSecim({ etiket: 'Konu', secili: tur, secenekler: ['Hata', 'Öneri', 'Anlamadığım bir yer'].map(function (a) { return { deger: a, ad: a }; }), degisti: function (v) { if (v) { tur = v; guncelle(); } } })),
        alan(siz ? 'İletiniz' : 'İletin', metin),
        siz ? bilgi('Öğrencinin adını yazmayınız. Okul, sınıf ve not bilgisi de gerekmez.', 'uyari') : null,
        el('div', { class: 'alan', role: 'group', 'aria-label': 'İletiye otomatik eklenenler' },
          el('span', { class: 'alan-etiket' }, 'İletiye otomatik eklenenler'),
          el('small', { class: 'alan-ipucu' }, siz ? 'Sorunu bulmamıza yarar. İstemediğinizi çıkarabilirsiniz.' : 'Sorunu bulmamıza yarar. İstemediğini çıkarabilirsin.'),
          eklerEl),
        akordeon(siz ? 'Gidecek metni görün' : 'Gidecek metni gör', onizle),
        bilgi((siz
          ? 'İleti kendi e-posta uygulamanızda açılır; göndermeden önce görür ve değiştirebilirsiniz. Ad, okul, sınıf, not, süre, net, ek çalışma ve paylaşım bilgileri hiçbir zaman eklenmez. Bu cihazda iletiyle ilgili hiçbir şey saklanmaz.'
          : 'İleti kendi e-posta uygulamanda açılır; göndermeden önce görür ve değiştirebilirsin. Adın, okulun, sınıfın, notların, sürelerin, netlerin, ek çalışmaların ve paylaşım bilgilerin hiçbir zaman eklenmez. Bu cihazda iletiyle ilgili hiçbir şey saklanmaz.')
          + ' E-postan yalnız yanıt vermek için kullanılır.'.replace('E-postan', siz ? 'E-postanız' : 'E-postan')),
        !siz && o.kucuk !== false ? bilgi('18 yaşından küçüksen göndermeden önce velinle birlikte bak.', 'uyari') : null,
        el('div', { class: 'dugmeler' }, gonder,
          dugme('Metni kopyala', { tur: 'ikinci', tikla: function () {
            kopyala(govdeMetni()).then(function (t) { bildir(t ? 'Metin kopyalandı. ' + DESTEK + ' adresine gönderebilir' + (siz ? 'siniz.' : 'sin.') : 'Kopyalanamadı; metni “Gidecek metni gör” bölümünden elle seç.', t ? null : { tur: 'uyari' }); });
          } })),
        el('p', { class: 'ikincil' }, 'Adres: ' + DESTEK)],
      eylemler: [{ ad: 'Kapat', tur: 'ikinci' }]
    });
    return p;
  }

  /* ---------- 12.12 görsel dil: kutu, simgeli liste, ekran yardımı, dengeli sütun ---------- */
  var KUTU = {
    ipucu: { simge: 'lamba', ad: 'İpucu' },
    dikkat: { simge: 'uyari', ad: 'Dikkat' },
    iyi: { simge: 'yildiz', ad: 'İyi haber' },
    resmi: { simge: 'bina', ad: 'Resmî kaynak' }
  };
  /* kutu('ipucu|dikkat|iyi|resmi', 'Kısa başlık', 'tek cümle' | öğe, {neden:'ayrıntı' | öğe}) → .kt
     Simge + kalın başlık + tek cümle; "Neden?" katlanır satırı isteğe bağlıdır (details/summary, klavyeyle açılır). */
  function kutu(tur, baslik, icerik, s) {
    var k = KUTU[tur] || KUTU.ipucu, ad = KUTU[tur] ? tur : 'ipucu';
    s = s || {};
    var ic = el('div', { class: 'kt-ic' },
      baslik ? el('b', { class: 'kt-baslik' }, baslik) : null,
      icerik != null && icerik !== '' ? (typeof icerik === 'string' ? el('p', icerik) : icerik) : null);
    if (s.neden) ic.appendChild(el('details', { class: 'kt-neden' }, el('summary', s.nedenAd || 'Neden?', simge('okasagi', { boyut: 18 })), el('div', { class: 'kt-neden-ic' }, typeof s.neden === 'string' ? el('p', s.neden) : s.neden)));
    return el('div', { class: 'kt kt-' + ad, role: 'note', 'aria-label': k.ad }, el('span', { class: 'kt-simge' }, simge(s.simge || k.simge, { boyut: 22 })), ic);
  }
  /* liste([{simge, metin, alt, anahtar}], {ilerleme:true, isaretli:[anahtar…], degisti:fn(anahtar, acik), etiket})
     Simgeli kontrol listesi. İşaretlerin nerede saklanacağı çağıran ekrana bırakılır (isaretli ile okunur, degisti ile yazılır). */
  function liste(ogeler, s) {
    s = s || {};
    var isl = Array.isArray(s.isaretli) ? s.isaretli : [], onek = kimlikUret('ls'), toplam = ogeler.length, girdiler = [];
    var say = s.ilerleme ? el('span', { class: 'ls-say', role: 'status' }) : null;
    var cb = s.ilerleme ? cubuk(0, { etiket: (s.etiket || 'Kontrol listesi') + ' ilerlemesi' }) : null;
    function guncelle() {
      var n = girdiler.filter(function (g) { return g.checked; }).length;
      if (say) say.textContent = n + '/' + toplam + ' hazır';
      if (cb) { cb.firstChild.style.transform = 'scaleX(' + (toplam ? n / toplam : 0) + ')'; cb.setAttribute('aria-valuenow', toplam ? Math.round(100 * n / toplam) : 0); }
      return n;
    }
    var ul = el('ul', { class: 'ls-liste' });
    ogeler.forEach(function (o, i) {
      var id = onek + '-' + i;
      var g = el('input', { type: 'checkbox', id: id, class: 'ls-girdi', checked: isl.indexOf(o.anahtar) >= 0 });
      g.addEventListener('change', function () { guncelle(); if (s.degisti) s.degisti(o.anahtar, g.checked); });
      girdiler.push(g);
      ul.appendChild(el('li', { class: 'ls-oge' }, el('label', { for: id, class: 'ls-etiket' },
        g, el('span', { class: 'ls-kutu', 'aria-hidden': 'true' }, simge('tik', { boyut: 18 })),
        o.simge ? el('span', { class: 'ls-simge' }, simge(o.simge, { boyut: 22 })) : null,
        el('span', { class: 'ls-metin' }, o.metin, o.alt ? el('small', { class: 'ls-alt' }, o.alt) : null)),
        o.ayrinti ? el('details', { class: 'kt-neden ls-ayr' }, el('summary', o.ayrinti.ad || 'Ayrıntı', simge('okasagi', { boyut: 18 })), el('div', { class: 'kt-neden-ic' }, o.ayrinti.icerik)) : null));
    });
    guncelle();
    return el('div', { class: 'ls' }, s.ilerleme ? el('div', { class: 'ls-ust' }, say, cb) : null, ul);
  }
  /* yardim('bugun') → ekran başlığının yanına konan "?" düğmesi + açılan 3 satırlık balon; rehber tablosunda (CM.rehber.EKRAN) yoksa null. */
  function yardim(anahtar) {
    var R = window.CM && CM.rehber && CM.rehber.EKRAN ? CM.rehber.EKRAN[anahtar] : null;
    if (!R) return null;
    var id = kimlikUret('yr'), acik = false;
    var satirlar = [['Bu ekran ne işe yarar?', R.ne], ['Neden burada?', R.neden], R.baglanti ? ['Buradaki bağlantılar neden var?', R.baglanti] : null].filter(function (x) { return x && x[1]; });
    /* "Masayı tanı": bütün ekranların tek cümlelik tanıtımı (öğrenci masasında ekran, veli/öğretmen sayfasından masaya bağlantı). */
    var masada = !!(CM.ekran && CM.ekran.var), taniBag = anahtar === 'tani' || (masada && !CM.ekran.var('tani')) ? null
      : el('a', { class: 'yb-tani', href: (masada ? '' : (CM.KOK || '../') + '?masa') + '#/tani' },   // veli/öğretmen sayfasından '?masa': rolü veli ya da öğretmen olan cihazda kök sayfa geri atmaz (rol.js)
        simge('soru', { boyut: 18 }), el('span', masada ? 'Masayı tanı: bütün ekranlar' : 'Öğrenci masasını tanı'));
    /* Kılavuz (veri/kilavuz.json): bu ekranın işlerine gider; kılavuz yüklü değilse (js/cekirdek/kilavuz.js) bağlantı çıkmaz. */
    var kilBag = window.CM && CM.kilavuz && CM.kilavuz.yardimBag ? CM.kilavuz.yardimBag(anahtar, function () { degis(false); }) : null;
    var panel = el('div', { class: 'yardim-balon', id: id, role: 'region', 'aria-label': 'Bu ekran hakkında', hidden: true },
      satirlar.map(function (x) { return el('div', { class: 'yb-satir' }, el('b', x[0]), el('p', x[1])); }),
      R.var && R.var.length ? el('div', { class: 'yb-satir yb-var' }, el('b', 'Burada bunlar da var'), el('ul', R.var.map(function (x) { return el('li', x); }))) : null,      // kolay görülmeyen özellikler (1.1)
      kilBag, taniBag);
    if (taniBag) taniBag.addEventListener('click', function () { degis(false); });
    var dugme = el('button', { type: 'button', class: 'yardim-dugme', 'aria-label': 'Bu ekran hakkında yardım', 'aria-expanded': 'false', 'aria-controls': id }, el('span', { class: 'yd-halka', 'aria-hidden': 'true' }, '?'));
    var kok = el('span', { class: 'yardim' }, dugme, panel);
    function disTik(e) { if (!kok.isConnected) { degis(false); return; } if (!kok.contains(e.target)) degis(false); }
    function tus(e) { if (e.key === 'Escape') { degis(false); try { dugme.focus(); } catch (x) { /* yok say */ } } }
    function degis(a) {
      acik = a; dugme.setAttribute('aria-expanded', a ? 'true' : 'false');
      clearTimeout(panel._yk); panel.classList.remove('yb-kapan');
      if (a || panel.hidden || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) panel.hidden = !a;
      else { panel.classList.add('yb-kapan'); panel._yk = setTimeout(function () { if (!acik) { panel.hidden = true; panel.classList.remove('yb-kapan'); } }, 200); }
      document.removeEventListener('click', disTik, true); document.removeEventListener('keydown', tus, true);
      if (a) { document.addEventListener('click', disTik, true); document.addEventListener('keydown', tus, true); }
    }
    dugme.addEventListener('click', function () { degis(!acik); });
    return kok;
  }
  /* baslik('ayar', 'Görünüm', {tabindex:'-1'}) → simgeli kart başlığı (h2.kart-baslik.kb) */
  function baslik(sim, metin, oz) {
    var o = { class: 'kart-baslik kb' };
    if (oz) Object.keys(oz).forEach(function (k) { o[k] = oz[k]; });
    /* Ekranın menüdeki simgesiyle aynı simgeyi taşıyan başlık, menüdeki öbek rengini alır (1.1): renk menüden ekrana kadar aynı kalır. ekranSimge: kabuk.js ve rolmasa.js yazar. */
    var em = CM.ui && CM.ui.ekranSimge;
    return el('h2', o, el('span', { class: 'kb-simge' + (em && em.simge === sim ? em.renk : '') }, simge(sim, { boyut: 20 })), el('span', metin));
  }
  /* davet({simge, metin, eylem:{ad, tikla, simge, tur}}) → boş durum: küçük simge + tek cümle + tek düğme (kart içinde tek satır). */
  function davet(s) {
    return el('div', { class: 'dv' },
      el('span', { class: 'dv-simge' }, simge(s.simge || 'bilgi', { boyut: 22 })),
      el('p', { class: 'dv-metin' }, s.metin),
      s.eylem ? dugme(s.eylem.ad, { tur: s.eylem.tur || 'ikinci', simge: s.eylem.simge, sinif: 'kucuk', tikla: s.eylem.tikla }) : null);
  }
  /* neden('tek cümle' | null, 'ayrıntı' | öğe, {ad:'Neden?'}) → tek cümle + katlanır ayrıntı (uzun gerekçe burada durur). */
  function neden(cumle, ayrinti, s) {
    return el('div', { class: 'nd' }, cumle ? el('p', cumle) : null,
      el('details', { class: 'kt-neden' }, el('summary', (s && s.ad) || 'Neden?', simge('okasagi', { boyut: 18 })),
        el('div', { class: 'kt-neden-ic' }, typeof ayrinti === 'string' ? el('p', ayrinti) : ayrinti)));
  }
  /* sutunlu([kart, kart…]) → iki sütuna yükseklik dengeli dağılan kartlar (CSS sütunları; okuma sırası = DOM sırası). */
  /* Dengeleyicinin (dengele.js) yüklü olmadığı sayfalarda (veli, öğretmen) CSS sütunları bir kart açılınca kartları sütunlar
     arasında yeniden dağıtıyordu (açılan kart başka sütuna atlıyordu). Burada kartlar sayfaya girince BİR KEZ iki sütuna yerleştirilir;
     sonra bir kart uzasa da hiçbir kart yer değiştirmez. Dar ekranda sütunlar kalkar, okuma sırası DOM sırasıdır (order). */
  function sutunlu(cocuklar) {
    var k = el('div', { class: 'sutunlu' }, cocuklar), n = 0;
    function bekle() {
      if (!k.isConnected) { if (n++ < 240) setTimeout(bekle, n < 20 ? 16 : 250); return; }
      if (CM.dengele || k.classList.contains('sabit')) return;
      dagit([].slice.call(k.children));
    }
    bekle();
    function dagit(C) {
      if (C.length < 2) return;
      var h = C.map(function (c) { return c.getBoundingClientRect().height || 0; });
      if (!k.offsetParent || !h.some(function (x) { return x > 0; })) { setTimeout(bekle, 250); return; }   // gizliyken (ör. tanıtım açık) ölçülemez; görününce yerleşir
      var s1 = el('div', { class: 'sutunlu-sutun' }), s2 = el('div', { class: 'sutunlu-sutun' }), t1 = 0, t2 = 0;
      C.forEach(function (c, i) { c.style.order = String(i); if (t1 <= t2) { s1.appendChild(c); t1 += h[i]; } else { s2.appendChild(c); t2 += h[i]; } });
      k.appendChild(s1); k.appendChild(s2); k.classList.add('sabit');
    }
    /* Bütün kartlar birden açılıp kapanınca (acilir.js · hepsi) sütunlar yeni boylara göre bir kez daha dağıtılır. */
    k._dagit = function () {
      if (!k.classList.contains('sabit') || !k.offsetParent) return;
      var S = [].slice.call(k.children), C = [];
      S.forEach(function (s) { C = C.concat([].slice.call(s.children)); });
      C.sort(function (a, b) { return a.style.order - b.style.order; });
      dagit(C); S.forEach(function (s) { k.removeChild(s); });
    };
    return k;
  }
  /* Klavye mi, işaretçi mi? (tabindex=-1 başlıklardaki odak çerçevesi yalnız klavyede görünür.) */
  (function () {
    var d = document.documentElement;
    document.addEventListener('keydown', function (e) { if (e.key === 'Tab' || (e.key && e.key.indexOf('Arrow') === 0)) d.setAttribute('data-girdi', 'klavye'); }, true);
    document.addEventListener('pointerdown', function () { d.setAttribute('data-girdi', 'isaret'); }, true);
  })();

  CM.ui = {
    el: el, svgEl: svgEl, bosalt: bosalt, simge: simge, SIMGE: SIMGE, kimlik: kimlikUret, geriAdim: geriAdim,
    tarih: tarih, sayi: sayi,
    pencere: pencere, pencereKaydi: pencereKaydi, pencereAcik: pencereAcik, pencereSonrasi: pencereSonrasi, onayla: onayla, bildir: bildir,
    alan: alan, girdi: girdi, metinAlani: metinAlani, secim: secim, sayiAlani: sayiAlani, hazirSure: hazirSure, cipSecim: cipSecim, cipDuzen: cipDuzen, renkSecim: renkSecim, dyb: dyb, obekRenk: obekRenk, dybIsaret: dybIsaret, dybOzet: dybOzet, anahtar: anahtar,
    sekmeler: sekmeler, akordeon: akordeon, tablo: tablo, cubuk: cubuk, rozet: rozet, etiket: etiket,
    kart: kart, satir: satir, bos: bos, bilgi: bilgi, dugme: dugme, appStore: appStore, kutu: kutu, baslik: baslik, liste: liste, yardim: yardim, sutunlu: sutunlu, davet: davet, neden: neden,
    cubukGrafik: cubukGrafik, cizgiGrafik: cizgiGrafik, halka: halka,
    dosyaIndir: dosyaIndir, dosyaSec: dosyaSec, kopyala: kopyala, oneriAc: oneriAc
  };
  /* Ekran döndürülünce yazılan alan görünür kalsın. Yalnız genişlik değişince çalışır (klavye açılması yüksekliği değiştirir). */
  var sonEn = window.innerWidth, donZaman = 0;
  window.addEventListener('resize', function () {
    if (window.innerWidth === sonEn) return;
    sonEn = window.innerWidth; clearTimeout(donZaman);
    donZaman = setTimeout(function () {
      var e = document.activeElement;
      if (!e || !/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || !e.scrollIntoView) return;
      var r = e.getBoundingClientRect();
      if (r.top < 64 || r.bottom > window.innerHeight - 64) e.scrollIntoView({ block: 'center' });
    }, 160);
  });
  CM.tarih = tarih;
})();
