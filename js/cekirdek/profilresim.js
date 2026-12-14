/* Kahyon Çalışma Masası · profil resmi (isteğe bağlı): 16 özgün ikon ya da kendi fotoğrafın.
   Resim cihazda durur (veri.js → CM.veri.kisi.resim / resimKoy / resimSil; localStorage 'cm2_profil_resim'); açık profilin resmi
   'profilResmi' kaydına da yazılır, cihazlar bağlıysa kilitli taşınır (kisi.js resimPaylas/resimEsle). Paylaşım özetlerine girmez. Fotoğraf cihazda kare kırpılıp 160×160 JPEG'e küçültülür;
   yeniden çizildiği için dosyadaki konum / çekim bilgisi (EXIF) kayda geçmez. Hiçbir yere gönderilmez.
   CM.profilResim = { IKONLAR:[{kod, ad}], ikon(kod) → <svg>|null, rozet(p, sira, sinif) → <span>, kucult(dosya) → Promise<{veri}|{hata}>, _saf } */
(function () {
  'use strict';
  var g = typeof window !== 'undefined' ? window : globalThis;
  var CM = g.CM = g.CM || {};
  var BOY = 160, HEDEF_BAYT = 25 * 1024, EN_BUYUK_DOSYA = 30 * 1024 * 1024;

  /* Renkler çizimin parçasıdır (her temada aynı): lacivert zemin, yeşil / açık mavi vurgu, birkaç yumuşak sıcak renk. */
  var Z = '#1C3B52', H = '#2C5A86', Y = '#5FC9A2', T = '#8DB3DD', S = '#EBC468', M = '#EE9A7C', K = '#F7F5F0', P = '#EDB6C9', A = '#8FD3A0', G = '#0F1720';
  function yildiz(cx, cy, R, r) {
    var s = [], i, a, q;
    for (i = 0; i < 10; i++) { a = -Math.PI / 2 + i * Math.PI / 5; q = i % 2 ? r : R; s.push((cx + q * Math.cos(a)).toFixed(2) + ',' + (cy + q * Math.sin(a)).toFixed(2)); }
    return s.join(' ');
  }
  var IKONLAR = [
    { kod: 'kitap', ad: 'Kitap', c: '<path d="M24 16c-3-2.2-7-2.8-11.5-2.2v18c4.5-.6 8.5 0 11.5 2.2z" fill="' + Y + '"/><path d="M24 16c3-2.2 7-2.8 11.5-2.2v18c-4.5-.6-8.5 0-11.5 2.2z" fill="' + K + '"/><path d="M27.5 19.5c1.8-.8 3.5-1.1 5-1.1M27.5 24c1.8-.8 3.5-1.1 5-1.1" stroke="' + T + '" stroke-width="1.6" stroke-linecap="round" fill="none"/>' },
    { kod: 'roket', ad: 'Roket', c: '<path d="M21 30h6l-3 8z" fill="' + S + '"/><path d="M18.5 23l-5.5 8h6zM29.5 23l5.5 8h-6z" fill="' + M + '"/><path d="M24 9c5.5 4.5 7.5 11 6.3 21H17.7C16.5 20 18.5 13.5 24 9z" fill="' + K + '"/><circle cx="24" cy="20" r="3.2" fill="' + T + '"/>' },
    { kod: 'gezegen', ad: 'Gezegen', c: '<circle cx="24" cy="24" r="9" fill="' + S + '"/><path d="M16.5 20.5c5 1.5 10 1.5 15-.5" stroke="' + M + '" stroke-width="2" stroke-linecap="round" fill="none"/><ellipse cx="24" cy="24" rx="16" ry="4.5" fill="none" stroke="' + Y + '" stroke-width="2.4" transform="rotate(-20 24 24)"/><circle cx="12" cy="13" r="1.2" fill="' + K + '"/><circle cx="36.5" cy="34" r="1" fill="' + K + '"/>' },
    { kod: 'kalem', ad: 'Kalem', c: '<g transform="rotate(40 24 24)"><rect x="20.5" y="9" width="7" height="5" rx="1.5" fill="' + P + '"/><rect x="20.5" y="14" width="7" height="16" fill="' + S + '"/><path d="M20.5 30h7L24 38z" fill="' + K + '"/><path d="M22.6 34.8h2.8L24 38z" fill="' + M + '"/></g>' },
    { kod: 'baykus', ad: 'Baykuş', c: '<path d="M15.5 17l1-6.5 5.5 4zM32.5 17l-1-6.5-5.5 4z" fill="' + M + '"/><ellipse cx="24" cy="26" rx="10.5" ry="11.5" fill="' + M + '"/><ellipse cx="24" cy="30.5" rx="6" ry="6" fill="' + S + '"/><circle cx="19.5" cy="22" r="4.6" fill="' + K + '"/><circle cx="28.5" cy="22" r="4.6" fill="' + K + '"/><circle cx="19.5" cy="22" r="2" fill="' + G + '"/><circle cx="28.5" cy="22" r="2" fill="' + G + '"/><path d="M22.3 25.5h3.4L24 28.5z" fill="' + S + '"/>' },
    { kod: 'ampul', ad: 'Ampul', c: '<path d="M24 11a9.5 9.5 0 0 0-5.5 17.2V30h11v-1.8A9.5 9.5 0 0 0 24 11z" fill="' + S + '"/><rect x="19.5" y="31" width="9" height="5" rx="1.8" fill="' + K + '"/><path d="M9.5 21h3M35.5 21h3M13.5 11l2 2M34.5 11l-2 2" stroke="' + Y + '" stroke-width="2" stroke-linecap="round"/>' },
    { kod: 'pusula', ad: 'Pusula', c: '<circle cx="24" cy="24" r="12.5" fill="none" stroke="' + K + '" stroke-width="2.6"/><path d="M29.5 18.5l-3.2 7.8-5.3-5.3z" fill="' + M + '"/><path d="M18.5 29.5l3.2-7.8 5.3 5.3z" fill="' + Y + '"/><circle cx="24" cy="24" r="1.6" fill="' + G + '"/>' },
    { kod: 'ucak', ad: 'Kâğıt uçak', c: '<path d="M9.5 23.5L38 12l-8.5 25-6.5-9z" fill="' + K + '"/><path d="M23 28L38 12 20.5 25.5V34z" fill="' + T + '"/>' },
    { kod: 'yildiz', ad: 'Yıldız', c: '<polygon points="' + yildiz(24, 24.8, 13.5, 5.8) + '" fill="' + S + '" stroke="' + S + '" stroke-width="2" stroke-linejoin="round"/>' },
    { kod: 'kupa', ad: 'Kupa', c: '<path d="M16.5 15h-4a4.5 4.5 0 0 0 4.5 6.5M31.5 15h4a4.5 4.5 0 0 1-4.5 6.5" stroke="' + S + '" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M16 12h16v8a8 8 0 0 1-16 0z" fill="' + S + '"/><rect x="22.3" y="27.5" width="3.4" height="5" fill="' + S + '"/><rect x="17" y="32" width="14" height="4" rx="1.8" fill="' + K + '"/>' },
    { kod: 'yapboz', ad: 'Yapboz', c: '<path d="M14 18h6.2a3.8 3.8 0 1 1 7.6 0H34v6.2a3.8 3.8 0 1 0 0 7.6V36H14v-4.2a3.8 3.8 0 1 0 0-7.6z" fill="' + Y + '"/>' },
    { kod: 'nota', ad: 'Müzik notası', c: '<path d="M21.5 31V15.5l12.5-3V28" stroke="' + P + '" stroke-width="2.6" fill="none" stroke-linejoin="round" stroke-linecap="round"/><ellipse cx="17.8" cy="31.5" rx="4.2" ry="3.2" fill="' + P + '"/><ellipse cx="30.3" cy="28.5" rx="4.2" ry="3.2" fill="' + P + '"/>' },
    { kod: 'kedi', ad: 'Kedi', c: '<path d="M14.5 21l.5-10.5 8 6zM33.5 21l-.5-10.5-8 6z" fill="' + S + '"/><circle cx="24" cy="26" r="10.5" fill="' + S + '"/><ellipse cx="20" cy="24.5" rx="1.5" ry="2.2" fill="' + G + '"/><ellipse cx="28" cy="24.5" rx="1.5" ry="2.2" fill="' + G + '"/><path d="M22.6 28.5h2.8L24 30.3z" fill="' + P + '"/><path d="M12.5 28h5M12.8 31l4.7-1M30.5 28h5M30.5 30l4.7 1" stroke="' + K + '" stroke-width="1.3" stroke-linecap="round"/>' },
    { kod: 'tilki', ad: 'Tilki', c: '<path d="M11.5 12.5l9 5h7l9-5-2 13.5L24 37.5 13.5 26z" fill="' + M + '"/><path d="M13.5 26L24 37.5 34.5 26l-6.5 1.5-4 5-4-5z" fill="' + K + '"/><circle cx="19.5" cy="23" r="1.7" fill="' + G + '"/><circle cx="28.5" cy="23" r="1.7" fill="' + G + '"/><circle cx="24" cy="35" r="1.8" fill="' + G + '"/>' },
    { kod: 'kaplumbaga', ad: 'Kaplumbağa', c: '<rect x="14.5" y="29" width="4.5" height="6" rx="2" fill="' + A + '"/><rect x="27" y="29" width="4.5" height="6" rx="2" fill="' + A + '"/><circle cx="36" cy="26" r="4" fill="' + A + '"/><circle cx="37.3" cy="25" r="1" fill="' + G + '"/><path d="M11 30a12 12.5 0 0 1 24 0z" fill="' + Y + '"/><path d="M23 17.5V30M16.5 21.5l3 8.5M29.5 21.5l-3 8.5" stroke="' + Z + '" stroke-width="1.6" stroke-linecap="round" fill="none"/>' },
    { kod: 'fidan', ad: 'Fidan', c: '<path d="M24 35V21" stroke="' + Y + '" stroke-width="2.6" stroke-linecap="round"/><path d="M24 26c-.8-6.5-5.5-9.5-12-9.5 0 6.5 4.5 10.5 12 9.5z" fill="' + Y + '"/><path d="M24 21.5c.8-5.5 4.8-8.5 11-8.5 0 5.8-3.8 9.3-11 8.5z" fill="' + A + '"/><path d="M14.5 37.5a9.5 4.5 0 0 1 19 0z" fill="' + M + '"/>' }
  ];
  var IKON_KOD = {}; IKONLAR.forEach(function (x) { IKON_KOD[x.kod] = x; });
  function ikonMetin(kod) {
    var x = Object.prototype.hasOwnProperty.call(IKON_KOD, kod) ? IKON_KOD[kod] : null;
    return x ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="23.2" fill="' + Z + '" stroke="' + H + '" stroke-width="1.6"/>' + x.c + '</svg>' : null;
  }
  /* Sabit, bu dosyada yazılı SVG metni ayrıştırılıp belgeye alınır (kullanıcı girdisi hiç karışmaz). */
  function ikon(kod) {
    var m = ikonMetin(kod);
    if (!m) return null;
    try {
      var d = new g.DOMParser().parseFromString(m, 'image/svg+xml'), s = d.documentElement;
      if (!s || s.nodeName !== 'svg') return null;
      return g.document.importNode(s, true);
    } catch (e) { return null; }
  }
  /* Profil rozeti: fotoğraf → <img>, ikon → <svg>, hiçbiri yoksa bugünkü baş harf dairesi. p = {id, ad}. */
  function rozet(p, sira, sinif) {
    var el = CM.ui.el, r = null, ic = null;
    try { r = CM.veri.kisi.resim(p.id); } catch (e) { r = null; }
    if (r && r.t === 'foto') ic = el('img', { src: r.v, alt: '', width: '40', height: '40', decoding: 'async', draggable: 'false' });
    else if (r && r.t === 'ikon') ic = ikon(r.k);
    if (ic) return el('span', { class: 'kk-rozet pr-dolu' + (sinif ? ' ' + sinif : ''), 'aria-hidden': 'true' }, ic);
    return el('span', { class: 'kk-rozet kk-r' + ((sira || 0) % 4) + (sinif ? ' ' + sinif : ''), 'aria-hidden': 'true' }, String(p.ad || '?').trim().charAt(0).toLocaleUpperCase('tr'));
  }

  /* ---------- fotoğraf: cihazda kare kırp + küçült ---------- */
  /* Saf: kaynak (en, boy) → ortadan en büyük kare {x, y, kenar} */
  function kareKirp(en, boy) {
    var k = Math.min(en, boy);
    return { x: Math.max(0, Math.floor((en - k) / 2)), y: Math.max(0, Math.floor((boy - k) / 2)), kenar: k };
  }
  /* Saf: "data:image/jpeg;base64,…" → bayt sayısı */
  function veriBayt(v) {
    var b = String(v).split(',')[1] || '', dolgu = /==$/.test(b) ? 2 : (/=$/.test(b) ? 1 : 0);
    return Math.floor(b.length * 3 / 4) - dolgu;
  }
  function gorselAc(dosya) {
    if (typeof g.createImageBitmap === 'function') {
      return g.createImageBitmap(dosya, { imageOrientation: 'from-image' }).then(null, function () { return g.createImageBitmap(dosya); }).then(null, function () { return resimleAc(dosya); });
    }
    return resimleAc(dosya);
  }
  function resimleAc(dosya) {
    return new Promise(function (coz, red) {
      var o = new g.FileReader();
      o.onerror = function () { red(new Error('oku')); };
      o.onload = function () { var r = new g.Image(); r.onload = function () { coz(r); }; r.onerror = function () { red(new Error('coz')); }; r.src = o.result; };
      o.readAsDataURL(dosya);
    });
  }
  /* Promise<{veri:'data:image/jpeg;base64,…', bayt}|{hata:'Türkçe ileti'}>. Dosyanın kendisi saklanmaz; yalnız yeniden çizilen 160×160 kare. */
  function kucult(dosya) {
    if (!dosya || !/^image\//.test(dosya.type || '')) return Promise.resolve({ hata: 'Bu bir resim dosyası değil.' });
    if (dosya.size > EN_BUYUK_DOSYA) return Promise.resolve({ hata: 'Bu resim çok büyük. Daha küçük bir resim seç.' });
    return gorselAc(dosya).then(function (gr) {
      var en = gr.naturalWidth || gr.width, boy = gr.naturalHeight || gr.height;
      if (!en || !boy) return { hata: 'Bu resim açılamadı. Başka bir resim dene.' };
      var k = kareKirp(en, boy), c = g.document.createElement('canvas'), x, v = null, kalite = [0.85, 0.75, 0.65, 0.55, 0.45, 0.35], i;
      c.width = BOY; c.height = BOY; x = c.getContext('2d');
      if (!x) return { hata: 'Bu tarayıcı resmi küçültemiyor.' };
      x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, BOY, BOY);                 // saydam resimde siyah zemin olmasın
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.drawImage(gr, k.x, k.y, k.kenar, k.kenar, 0, 0, BOY, BOY);
      if (gr.close) { try { gr.close(); } catch (e) { /* yok say */ } }
      for (i = 0; i < kalite.length; i++) { v = c.toDataURL('image/jpeg', kalite[i]); if (veriBayt(v) <= HEDEF_BAYT) break; }
      if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v || '')) return { hata: 'Bu tarayıcı resmi küçültemiyor.' };
      return { veri: v, bayt: veriBayt(v) };
    }, function () { return { hata: 'Bu resim açılamadı. Başka bir resim dene.' }; });
  }

  CM.profilResim = { IKONLAR: IKONLAR.map(function (x) { return { kod: x.kod, ad: x.ad }; }), ikon: ikon, rozet: rozet, kucult: kucult, BOY: BOY, _saf: { kareKirp: kareKirp, veriBayt: veriBayt, ikonMetin: ikonMetin } };
})();
