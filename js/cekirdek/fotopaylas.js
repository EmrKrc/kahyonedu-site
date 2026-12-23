/* Kahyon Çalışma Masası · soru fotoğrafları ve ders programı dosyası bağlı cihazlarda da açılsın (13.12).
   Dosyalar cihazda CM.veri.foto deposunda durur. Ayrıca küçültülmüş kopyaları 'fotoPaylas' kaydına yazılır; bu kayıt diğer kayıtlar gibi
   kilitli taşınır (biz içini göremeyiz) ve yedek dosyasına da girer. {[kimlik]: {v: 'data:…', z: ms}}
   Sınır: kilitli kutunun boyu sınırlı olduğu için toplam BUTCE karakter. Öncelik: ders programı → çözülmemiş sorular (yeniden eskiye) →
   çözülmüş sorular (yeniden eskiye). Sığmayanlar yalnız çekildiği cihazda kalır; CM.fotoPaylas.durum() bunu söyler.
   Başka cihazdan gelen kopya, bu cihazda o fotoğraf yoksa foto deposuna yazılır.
   PDF ders programı 1,2 MB'a kadar olduğu gibi; daha büyükse ilk sayfası resme çevrilip (pdfresim.js) taşınır. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var V = CM.veri;
  if (!V || !V.dinle || !V.foto) return;
  var ANAHTAR = 'fotoPaylas', BUTCE = 2400000, SORU_EN = 90000, PROGRAM_EN = 450000, PDF_EN = 1200000, KAPAK_EN = 50000, ICINDEKI_EN = 90000;
  var son = { tasinan: 0, kalan: 0 }, zaman = null, mesgul = false, bekleyen = false;
  /* Kısa parmak izi: dosya değişti mi? (boy + baştan/sondan parçalar) */
  function iz(v) { v = String(v || ''); return v.length + ':' + v.slice(100, 180) + v.slice(-160); }

  function kucult(veri, en, ust) {
    return new Promise(function (coz) {
      if (!veri || veri.length <= en || !/^data:image\//.test(veri)) return coz(veri && veri.length <= en ? veri : null);
      var img = new Image();
      img.onerror = function () { coz(null); };
      img.onload = function () {
        try {
          var boy = ust, d = null;
          for (var tur = 0; tur < 4; tur++, boy = Math.round(boy * 0.8)) {
            var o = Math.min(1, boy / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(img.naturalWidth * o)); c.height = Math.max(1, Math.round(img.naturalHeight * o));
            var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
            for (var q = 0.75; q >= 0.45; q -= 0.1) { d = c.toDataURL('image/jpeg', q); if (d.length <= en) return coz(d); }
          }
          coz(null);
        } catch (e) { coz(null); }
      };
      img.src = veri;
    });
  }
  /* Taşınacak dosyalar, öncelik sırasıyla: [{id, en, ust}] */
  function adaylar() {
    var L = [], dp = V.al('dersProgrami', null);
    if (dp && dp.dosya && dp.dosya.id) L.push({ id: dp.dosya.id, en: dp.dosya.tur === 'pdf' ? PDF_EN : PROGRAM_EN, ust: 1600, pdf: dp.dosya.tur === 'pdf' });
    var Y = (V.al('yanlislar', []) || []).filter(function (y) { return y && y.foto; });
    function sira(a, b) { return String(b.tarih || '').localeCompare(String(a.tarih || '')); }
    Y.filter(function (y) { return !y.cozuldu; }).sort(sira).concat(Y.filter(function (y) { return y.cozuldu; }).sort(sira))
      .forEach(function (y) { L.push({ id: y.foto, en: SORU_EN, ust: 1000 }); });
    /* Kitap kapak ve içindekiler fotoğrafları EN SONA: bütçe dolarsa yalnız bu cihazda kalır (ders programı ve yanlış sorular önce taşınır). */
    (V.al('kitaplar', []) || []).forEach(function (k) {
      if (k && typeof k.kapak === 'string' && k.kapak) L.push({ id: k.kapak, en: KAPAK_EN, ust: 700 });
      if (k && typeof k.icFoto === 'string' && k.icFoto) L.push({ id: k.icFoto, en: ICINDEKI_EN, ust: 1000 });
    });
    return L;
  }
  /* Bu cihazdaki dosyalardan paylaşılan kaydı kurar. Başka cihazın eklediği ama bu cihazda olmayan dosyalar korunur. */
  function yaz() {
    if (mesgul) { planla(); return Promise.resolve(); }
    mesgul = true;
    var eski = Object.assign({}, V.al(ANAHTAR, {}) || {}), yeni = {}, top = 0, kalan = 0, A = adaylar(), gecerli = {};
    A.forEach(function (a) { gecerli[a.id] = 1; });
    return A.reduce(function (p, a) {
      return p.then(function () {
        return V.foto.al(a.id).then(function (veri) {
          var e = eski[a.id];
          /* bu cihazda yok (henüz gelmedi) ya da değişmedi: paylaşılan kopya aynen kalır */
          if (e && e.v && (!veri || e.h === iz(veri) || iz(e.v) === iz(veri))) { if (top + e.v.length <= BUTCE) { yeni[a.id] = e; top += e.v.length; } else kalan++; return; }
          if (!veri) return;
          /* Büyük PDF: ilk sayfası resme çevrilip taşınır (okuyucu yalnız burada yüklenir). Çevrilemezse yalnız bu cihazda kalır. */
          var buyukPdf = a.pdf && /^data:application\/pdf/.test(veri) && veri.length > a.en && typeof CM.pdfResim === 'function';
          var hazir = buyukPdf ? CM.pdfResim(veri, a.ust).then(function (r) { return kucult(r, PROGRAM_EN, a.ust); }, function () { return null; }) : kucult(veri, a.en, a.ust);
          return hazir.then(function (k) {
            if (k && top + k.length <= BUTCE) { yeni[a.id] = { v: k, h: iz(veri), z: Date.now() }; top += k.length; } else kalan++;
          });
        });
      });
    }, Promise.resolve()).then(function () {
      son = { tasinan: Object.keys(yeni).length, kalan: kalan };
      var ayni = Object.keys(yeni).length === Object.keys(eski).filter(function (k) { return gecerli[k]; }).length &&
        Object.keys(yeni).every(function (k) { return eski[k] && eski[k].v === yeni[k].v; }) &&
        Object.keys(eski).every(function (k) { return gecerli[k]; });
      mesgul = false; bekleyen = false;
      if (!ayni) return V.farkiKoy(ANAHTAR, eski, yeni);                       // hesap sürerken öbür sekmenin ya da cihazın eklediği fotoğraf kalır
    }, function () { mesgul = false; bekleyen = false; });
  }
  /* Başka cihazdan gelenleri bu cihazın foto deposuna yazar: bu cihazda yoksa ya da başka cihazda değiştirildiyse
     (bu cihazda kaydedilmeyi bekleyen bir değişiklik varken üzerine yazılmaz). */
  function oku() {
    var m = V.al(ANAHTAR, {}) || {};
    var K = Object.keys(m).filter(function (k) { return m[k] && typeof m[k].v === 'string' && /^data:/.test(m[k].v); });
    var yazilan = 0;
    return K.reduce(function (p, k) {
      return p.then(function () {
        return V.foto.al(k).then(function (yerel) {
          if (yerel && (bekleyen || m[k].h === iz(yerel) || iz(m[k].v) === iz(yerel))) return;
          yazilan++; return V.foto.koy(k, m[k].v);
        });
      });
    }, Promise.resolve()).then(function () { if (yazilan && CM.ekran && CM.ekran.yenile) CM.ekran.yenile(); });
  }
  function planla(yerelDegisti) { if (yerelDegisti) bekleyen = true; clearTimeout(zaman); zaman = setTimeout(function () { yaz(); }, 2500); }
  V.dinle(function (ad, bilgi) {
    if (ad === ANAHTAR || ad === '*') { setTimeout(function () { oku().then(function () { if (!(bilgi && bilgi.esitle)) planla(); }); }, 0); return; }
    if ((ad === 'yanlislar' || ad === 'dersProgrami' || ad === 'kitaplar') && !(bilgi && bilgi.esitle)) planla(true);
  });
  if (V.hazirla) V.hazirla().then(function () { setTimeout(function () { oku().then(planla); }, 1500); }, function () { });
  CM.fotoPaylas = { durum: function () { return son; }, _yaz: yaz, _oku: oku, BUTCE: BUTCE };
})();
