/* Masadayım · "Günün hediyesi" ve oda eşyaları (19.12). TEMBEL yüklenir: js/ogrenci/odam.js, Odam açılınca ya da Bugün'deki "Günün hediyesi"ne basılınca ister.
   Günde bir kez (yerel gün) iki eşya yan yana gösterilir; öğrenci birini seçer, öbürü başka bir gün yine gelir. KOŞUL YOKTUR: çalışma, süre, net aranmaz.
   Seri, sayaç, geri sayım, şans kutusu, "kaçırdın", kıyas, paylaşma YOKTUR; gelinmeyen gün için hiçbir şey kaybedilmez ve bundan söz edilmez.
   VERİ  destek.hediye = {v:1, al:{eşya:'YYYY-AA-GG'}, son:'YYYY-AA-GG', yuva:{yuva:{e:eşya|'', z:an}}, etiket:{eşya:{m:'…', z:an}}, gizli:true|false}
         'destek' yedeğe ve (açıksa) cihazlar arası eşitlemeye girer; eşitlemede toplananlar BİRLEŞİR, yuva seçimi ve not en yeni olandır (esitle.js · hediyeKural).
         Veli ve öğretmen özetine girmez. Bozuk ya da eksik kayıt odayı bozmaz: okunamayan alan yok sayılır.
         "Bugün gösterme" bu cihazın iç kaydıdır (V.ic 'hediyeBak'); anahtar ayarlar.hediye === false ise hediye hiç gösterilmez (toplananlar odada kalır).
   YUVA  Her eşyanın tek yuvası vardır, bir yuvada aynı anda bir eşya durur: odada üst üste binme olmaz.
   Çizimler js/ogrenci/odamsahne.js'in çizim işlevlerini (CM.odam._ciz) kullanır; ışık soldan, gölge sağa. Hareket yalnız dokununca, en çok 2 sn, transform/opacity. Ses yok. */
(function () {
  'use strict';
  var g = typeof window !== 'undefined' ? window : globalThis;
  var CM = g.CM = g.CM || {};
  var O = CM.odam = CM.odam || {};
  var H = O.hediye = O.hediye || {};

  /* ════════ 1) mantık (DOM'suz; birim denemesi yapılır) ════════ */
  var YUVA = [['masa', 'Masa üstü'], ['lamba', 'Lambanın altı'], ['pencere', 'Pencere önü'], ['duvar', 'Duvar'], ['ust', 'Duvarın üstü'], ['raf', 'Kitaplık rafı'], ['zemin', 'Yer'], ['hali', 'Halının üstü'], ['hayvan', 'Oda arkadaşının yanı']];
  /* k: kod · y: yuva · ad · c: tek cümle · is: dokununca yaptığı iş · m: mevsimi (yalnız o mevsimde önerilir; başka eşya kalmayınca her zaman) · q: küçük resim kutusu [x, y, en, boy] */
  var ESYA = [
    { k: 'kar', y: 'masa', ad: 'Kar küresi', c: 'Dokununca içinde kar yağar.', is: 'kar', q: [-25.4, -46.9, 50.7, 50.7] },
    { k: 'termos', y: 'masa', ad: 'Çay termosu', c: 'Uzun çalışmalarda yanında sıcak bir şey.', q: [-24.9, -53.4, 57.8, 57.8] },
    { k: 'kumsaati', y: 'masa', ad: 'Kum saati', c: 'Zamanı sessizce gösterir.', q: [-27.1, -50.1, 54.3, 54.3] },
    { k: 'kupa', y: 'masa', ad: 'Kupa', c: 'Dokununca buharı tüter.', is: 'buhar', q: [-21.5, -48, 51.9, 51.9] },
    { k: 'kure', y: 'masa', ad: 'Dünya küresi', c: 'Dokununca döner.', is: 'don', q: [-34, -62.2, 68, 68] },
    { k: 'cay', y: 'lamba', ad: 'İnce belli çay', c: 'Tabağında bir bardak demli çay.', q: [-17.3, -30.6, 34.7, 34.7] },
    { k: 'kaktus', y: 'lamba', ad: 'Küçük kaktüs', c: 'Az suyla yetinir, sabırla büyür.', q: [-25.1, -47.7, 51.7, 51.7] },
    { k: 'tas', y: 'lamba', ad: 'Denge taşları', c: 'Üst üste duran dört sakin taş.', q: [-17.1, -31.4, 34.2, 34.2] },
    { k: 'origami', y: 'lamba', ad: 'Kâğıt turna', c: 'Tek kâğıttan katlanmış bir kuş.', q: [-24.9, -39.9, 50.7, 50.7] },
    { k: 'hokka', y: 'lamba', ad: 'Hokka ve tüy kalem', c: 'Eski usul yazı takımı.', q: [-24.1, -50.1, 54.3, 54.3] },
    { k: 'ruzgar', y: 'pencere', ad: 'Rüzgâr gülü', c: 'Dokununca döner.', is: 'don', q: [-36.8, -68, 73.6, 73.6] },
    { k: 'cini', y: 'pencere', ad: 'Çini desenli saksı', c: 'Mavi desenli saksıda üç lale.', q: [-33.6, -62.1, 67.3, 67.3] },
    { k: 'fanus', y: 'pencere', ad: 'Cam fanus', c: 'Camın içinde küçük, yeşil bir bahçe.', q: [-25.3, -46.7, 50.5, 50.5] },
    { k: 'dal', y: 'pencere', ad: 'Çiçekli dal', c: 'Vazoda baharın ilk dalı.', m: 'bahar', q: [-38.1, -72.8, 78.8, 78.8] },
    { k: 'yaprak', y: 'duvar', ad: 'Yaprak çerçevesi', c: 'Kurutulmuş bir sonbahar yaprağı.', m: 'sonbahar', q: [-45.1, -45.1, 93.2, 93.2] },
    { k: 'harita', y: 'duvar', ad: 'Dünya haritası', c: 'Gitmek istediğin yerleri işaretlemek için.', q: [-56.9, -58.9, 116.8, 116.8] },
    { k: 'saat', y: 'duvar', ad: 'Duvar saati', c: 'Odana her girişinde o anki saati gösterir.', q: [-36.9, -36.9, 76.7, 76.7] },
    { k: 'tablo', y: 'duvar', ad: 'Deniz feneri tablosu', c: 'Suluboya bir kıyı ve bir fener.', q: [-41.6, -41.6, 86.1, 86.1] },
    { k: 'foto', y: 'duvar', ad: 'İpte fotoğraflar', c: 'Mandalla asılmış üç küçük anı.', q: [-68.4, -74.3, 136.9, 136.9] },
    { k: 'isik', y: 'ust', ad: 'Duvar ışıkları', c: 'Dokununca yanar.', is: 'isik', q: [391, -41.7, 150, 150] },
    { k: 'yildiz', y: 'ust', ad: 'Kâğıt yıldızlar', c: 'İpte sallanan beş yıldız.', q: [346, -46.4, 150, 150] },
    { k: 'fenerler', y: 'ust', ad: 'Kâğıt fenerler', c: 'Bir ipe dizili renkli kâğıt toplar.', q: [382, -40.3, 150, 150] },
    { k: 'ay', y: 'ust', ad: 'Ay ve bulut süsü', c: 'Tavandan sarkan bir ay, iki bulut.', q: [532.8, -27.6, 106.9, 106.9] },
    { k: 'gemi', y: 'raf', ad: 'Gemi maketi', c: 'Rafta demirlemiş küçük bir yelkenli.', q: [-26.5, -49, 53.1, 53.1] },
    { k: 'fener', y: 'raf', ad: 'Gemici feneri', c: 'İçinde sıcak, sarı bir ışık.', q: [-24.8, -45.8, 49.6, 49.6] },
    { k: 'kabuk', y: 'raf', ad: 'Deniz kabukları', c: 'Bir kavanoz kum ve yazdan kalan kabuklar.', m: 'yaz', q: [-21.8, -40.3, 43.7, 43.7] },
    { k: 'robot', y: 'raf', ad: 'Kurmalı robot', c: 'Anahtarı arkasında, eski bir oyuncak.', q: [-27.3, -50.4, 54.5, 54.5] },
    { k: 'kamera', y: 'raf', ad: 'Eski fotoğraf makinesi', c: 'Filmli günlerden kalma.', q: [-21.2, -35.2, 42.5, 42.5] },
    { k: 'teleskop', y: 'zemin', ad: 'Küçük teleskop', c: 'Üç ayaklı; gökyüzüne bakmak için.', q: [-48.9, -94, 101.7, 101.7] },
    { k: 'plak', y: 'zemin', ad: 'Pikap', c: 'Dokununca plağı döner.', is: 'don', q: [-44.8, -75.1, 89.7, 89.7] },
    { k: 'battaniye', y: 'zemin', ad: 'Battaniye sepeti', c: 'Kış günleri için örgü bir battaniye.', m: 'kis', q: [-34.2, -58.7, 68.4, 68.4] },
    { k: 'baglama', y: 'zemin', ad: 'Bağlama', c: 'Köşede duran, telleri gergin bir saz.', q: [-63, -120.7, 137.7, 137.7] },
    { k: 'satranc', y: 'hali', ad: 'Satranç takımı', c: 'Yarım kalmış bir oyun, sırası sende.', q: [-43.7, -57.7, 87.3, 87.3] },
    { k: 'puf', y: 'hali', ad: 'Ponponlu puf', c: 'Örgü, yumuşak bir oturak.', q: [-34.6, -51.7, 69.1, 69.1] },
    { k: 'kitaplar', y: 'hali', ad: 'Okunacak kitaplar', c: 'Sırada bekleyen küçük bir yığın.', q: [-34.2, -56.2, 68.4, 68.4] },
    { k: 'tren', y: 'hali', ad: 'Tahta tren', c: 'Bir lokomotif, iki vagon.', q: [-47.2, -61.4, 94.4, 94.4] },
    { k: 'minder', y: 'hayvan', ad: 'Yumuşak minder', c: 'Oda arkadaşının altına serilir.', q: [-67.3, -72, 134.5, 134.5] },
    { k: 'top', y: 'hayvan', ad: 'Çıngıraklı top', c: 'Oda arkadaşının oyuncağı.', q: [-11.8, -21.8, 23.6, 23.6] },
    { k: 'kap', y: 'hayvan', ad: 'Su kabı', c: 'Oda arkadaşının yanında temiz su.', q: [-16.5, -23.1, 33, 33] },
    { k: 'papyon', y: 'hayvan', ad: 'Papyon', c: 'Oda arkadaşının boynuna küçük bir süs.', q: [-13, -21, 26, 26] }
  ];
  var N = ESYA.length, NOT_EN = 40, GUN_RE = /^\d{4}-\d{2}-\d{2}$/;
  function duz(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function bul(k) { for (var i = 0; i < N; i++) if (ESYA[i].k === k) return ESYA[i]; return null; }
  function yuvaAd(y) { for (var i = 0; i < YUVA.length; i++) if (YUVA[i][0] === y) return YUVA[i][1]; return ''; }
  function mevsim(gun) { var a = +String(gun).slice(5, 7); return a === 12 || a <= 2 ? 'kis' : a <= 5 ? 'bahar' : a <= 8 ? 'yaz' : 'sonbahar'; }

  /* Not süzgeci: görünmez karakterler atılır, boşluklar tek boşluğa iner, en çok 40 harf; küfür kuralı hayvan adındakiyle aynıdır (odamsahne.js). */
  function notTemizle(s) {
    var t = String(s == null ? '' : s).replace(/[\u200b-\u200f\u2060\u2066-\u2069\ufeff\u00ad]/g, '').replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim();
    var harf = Array.from ? Array.from(t) : t.split('');
    return harf.slice(0, NOT_EN).join('').trim();
  }
  function notDenetle(s) {
    var m = notTemizle(s), kufur = O.hesap && O.hesap.kufurMu;
    if (!m) return { tamam: true, m: '' };
    if (kufur && kufur(m)) return { tamam: false, m: m, ileti: 'Bu not olmadı. Başka bir şey yaz.' };
    return { tamam: true, m: m };
  }

  /* Kayıttaki hediye (destek.hediye) → eksiksiz, geçerli görünüm. Kayda dokunmaz; tanınmayan eşya ve yuva yok sayılır (yeni sürümün kaydı eski sürümde bozulmaz). */
  function oku(h) {
    var k = duz(h) ? h : {}, o = { v: 1, al: {}, son: '', yuva: {}, etiket: {}, gizli: k.gizli === true, say: 0 }, al = duz(k.al) ? k.al : {}, yv = duz(k.yuva) ? k.yuva : {}, et = duz(k.etiket) ? k.etiket : {};
    ESYA.forEach(function (e) { if (typeof al[e.k] === 'string' && al[e.k]) { o.al[e.k] = GUN_RE.test(al[e.k]) ? al[e.k] : '0000-00-00'; o.say++; } });
    if (typeof k.son === 'string' && GUN_RE.test(k.son)) o.son = k.son;
    YUVA.forEach(function (y) {
      var v = yv[y[0]], e = duz(v) && typeof v.e === 'string' ? v.e : null, son = null;
      if (e === '') { o.yuva[y[0]] = ''; return; }
      if (e && o.al[e] && bul(e).y === y[0]) { o.yuva[y[0]] = e; return; }
      ESYA.forEach(function (x) { if (x.y === y[0] && o.al[x.k] && (!son || o.al[x.k] >= o.al[son])) son = x.k; });      // seçim yoksa ya da bozuksa: o yuvaya en son gelen
      o.yuva[y[0]] = son || '';
    });
    ESYA.forEach(function (e) {
      var v = et[e.k], d;
      if (!o.al[e.k] || !duz(v) || typeof v.m !== 'string') return;
      d = notDenetle(v.m);
      if (d.tamam && d.m) o.etiket[e.k] = d.m;
    });
    return o;
  }
  /* Profil tohumu: aynı profil iki cihazda aynı çifti görsün ('profil' eşitlenir). */
  function tohum(profil) { var p = duz(profil) ? profil : {}; return String(p.kurulum || '') + '|' + String(p.program || '') + '|' + String(p.takmaAd || ''); }
  function karma(s) { var h = 2166136261, i; for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rastgele(t) {
    return function () { t = (t + 0x6D2B79F5) | 0; var r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  }
  /* Günün çifti: toplanmamış eşyalardan, tohum + gün ile belirlenir (şans kutusu değildir: ikisi de açıkça gösterilir). İkincisi mümkünse başka yuvadan seçilir.
     → [kod, kod] | [kod] (tek eşya kaldıysa) | [] (hepsi toplandı) */
  function cift(o, tohum_, gun) {
    var m = mevsim(gun), havuz = ESYA.filter(function (e) { return !o.al[e.k]; }), asil = havuz.filter(function (e) { return !e.m || e.m === m; });
    if (!asil.length) asil = havuz;
    if (!asil.length) return [];
    var r = rastgele(karma(String(tohum_) + '|' + gun)), L = asil.slice(), i, j, t, a, b = null;
    for (i = L.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = L[i]; L[i] = L[j]; L[j] = t; }
    a = L[0];
    for (i = 1; i < L.length; i++) if (L[i].y !== a.y) { b = L[i]; break; }
    if (!b && L.length > 1) b = L[1];
    return b ? [a.k, b.k] : [a.k];
  }
  /* Bugün seçilecek hediye var mı? (anahtar açık, bugün seçilmemiş, toplanacak eşya kalmış) */
  function bekliyor(o, gun, acik) { return acik !== false && GUN_RE.test(String(gun)) && o.son !== gun && o.say < N; }
  /* Kayda yazan saf işlevler: h = ham kayıt (yerinde değişir). Tanınmayan alanlara dokunmaz. */
  function hazir(h) { ['al', 'yuva', 'etiket'].forEach(function (a) { if (!duz(h[a])) h[a] = {}; }); if (!(h.v > 1)) h.v = 1; return h; }
  function secYaz(h, kod, gun, an) {
    var e = bul(kod); if (!e) return false;
    hazir(h);
    if (!(typeof h.al[kod] === 'string' && h.al[kod])) h.al[kod] = gun;
    h.son = gun; h.yuva[e.y] = { e: kod, z: an };
    return true;
  }
  function yuvaYaz(h, yuva, kod, an) {
    var e = kod ? bul(kod) : null;
    if (!yuvaAd(yuva) || (kod && (!e || e.y !== yuva))) return false;
    hazir(h); h.yuva[yuva] = { e: kod || '', z: an };
    return true;
  }
  function notYaz(h, kod, m, an) { if (!bul(kod)) return false; hazir(h); h.etiket[kod] = { m: m, z: an }; return true; }
  H.N = N; H.YUVA = YUVA; H.ESYA = ESYA;
  H.hesap = { oku: oku, cift: cift, tohum: tohum, mevsim: mevsim, bekliyor: bekliyor, secYaz: secYaz, yuvaYaz: yuvaYaz, notYaz: notYaz, notDenetle: notDenetle, bul: bul, yuvaAd: yuvaAd, NOT_EN: NOT_EN };
  var ui = CM.ui || {}, el = ui.el, V = CM.veri;
  if (typeof document === 'undefined' || !el) return;      // birim denemesi: yalnız mantık

  /* ════════ 2) çizimler (yerel: eşyanın bastığı yerin ortası 0,0; yukarı eksi) ════════ */
  var s, Y, D, E, C, Z, G;
  function araclar() { var c = O._ciz; if (!c) return false; s = c.s; Y = c.Y; D = c.D; E = c.E; C = c.C; Z = c.Z; G = c.G; return true; }
  function daire(x, y, r, renk, oz) { oz = oz || {}; oz.cx = x; oz.cy = y; oz.r = r; if (renk.charAt(0) === '#') oz.fill = renk; else oz.style = 'fill:var(--od-' + renk + ')'; return s('circle', oz); }
  function yildizYol(x, y, r) {
    var p = [], i, a, rr;
    for (i = 0; i < 10; i++) { a = -Math.PI / 2 + i * Math.PI / 5; rr = i % 2 ? r * 0.45 : r; p.push((Math.round((x + Math.cos(a) * rr) * 10) / 10) + ' ' + (Math.round((y + Math.sin(a) * rr) * 10) / 10)); }
    return 'M' + p.join('L') + 'Z';
  }
  var SICAK = ['#FFD27A', '#F1B9A6', '#BFD9F0', '#CFE8C8'];
  var CIZ = {
    kar: function () {
      return [D(-15, -9, 30, 9, '#8A6B4A', { rx: 3 }), D(-15, -9, 30, 3, '#FFFFFF', { opacity: 0.2, rx: 2 }), D(4, -9, 11, 9, '#000000', { opacity: 0.12, rx: 3 }),
        daire(0, -25, 18, '#DCEBF5', { opacity: 0.92 }), Y('M-15 -15Q0 -23 15 -15Q9 -8 0 -8Q-9 -8 -15 -15Z', '#FFFFFF'),
        Y('M0 -38L8 -21L-8 -21Z', '#4E8A66'), Y('M0 -32L6 -19L-6 -19Z', '#5A9A72'), D(-1.5, -19, 3, 5, '#7A5A3C'),
        G('odh-kar', [[-9, -30], [5, -34], [10, -26], [-4, -24], [-11, -22], [2, -28]].map(function (p) { return daire(p[0], p[1], 1.3, '#FFFFFF'); })),
        G('odh-kar odh-kar2', [[-6, -34], [8, -31], [-10, -27], [4, -22], [11, -21], [-2, -30]].map(function (p) { return daire(p[0], p[1], 1.1, '#FFFFFF'); })),
        Z('M-11 -34Q-7 -41 0 -42', '#FFFFFF', 2, { opacity: 0.7 })];
    },
    termos: function () {
      return [D(-9, -40, 18, 40, 'vurgu', { rx: 4 }), D(2, -40, 7, 40, '#000000', { opacity: 0.14, rx: 4 }), D(-9, -29, 18, 5, '#F6EDDF', { opacity: 0.85 }), D(-9, -40, 4, 40, '#FFFFFF', { opacity: 0.16, rx: 3 }),
        D(-7, -49, 14, 11, '#E9E3D6', { rx: 3 }), D(1, -49, 6, 11, '#000000', { opacity: 0.08, rx: 3 }), Z('M9 -33q8 2 8 9t-8 9', '#8C939E', 2.6)];
    },
    kumsaati: function () {
      return [D(-11, -46, 22, 5, '#8A6B4A', { rx: 2 }), D(-11, -5, 22, 5, '#8A6B4A', { rx: 2 }), Z('M-9.5 -41V-5M9.5 -41V-5', '#A9825A', 1.8),
        Y('M-7 -41H7C7 -32 2 -27 1.5 -23C2 -19 7 -14 7 -5H-7C-7 -14 -2 -19 -1.5 -23C-2 -27 -7 -32 -7 -41Z', '#E4F0F6', { opacity: 0.88 }),
        Y('M-4.6 -34H4.6C4 -30 1.5 -27 0 -25C-1.5 -27 -4 -30 -4.6 -34Z', '#E3B04B'), Y('M-6.4 -5C-5.6 -10 -3 -12.5 0 -13.5C3 -12.5 5.6 -10 6.4 -5Z', '#E3B04B'), Z('M0 -25V-13', '#E3B04B', 1),
        Z('M-4.5 -38V-31', '#FFFFFF', 1.2, { opacity: 0.7 })];
    },
    kupa: function () {
      return [Z('M11 -17q9 0 9 6.5t-9 6.5', '#F4EFE4', 3.4), D(-11, -23, 22, 23, '#FBF8F0', { rx: 4 }), D(-11, -15, 22, 6, 'ana', { opacity: 0.85 }), D(4, -23, 7, 23, '#000000', { opacity: 0.1, rx: 4 }),
        E(0, -23, 11, 2.8, '#6B4A36'), E(-2, -23.4, 6, 1.2, '#8A6248'),
        G('odh-buhar', [Z('M-4 -28q-3 -4 0 -8t0 -8', '#FFFFFF', 1.8), Z('M4 -29q3 -4 0 -8t0 -7', '#FFFFFF', 1.8)])];
    },
    kure: function () {
      return [E(0, -3, 14, 3.6, '#7A5A3C'), E(0, -4.4, 14, 3.2, '#A9825A'), D(-2, -13, 4, 9, '#8A6B4A'), s('circle', { cx: 0, cy: -34, r: 21, fill: 'none', stroke: '#B58A5A', 'stroke-width': 2.2 }),
        G(null, [G('odh-don', [daire(0, -34, 17, '#7FB2D9'),
          Y('M-9 -44q5 -5 10 -1q2 4 -2 6q-4 1 -5 5q-5 -3 -3 -10Z', '#8FBF8B'), Y('M3 -32q6 -2 8 3q0 6 -5 8q-5 -3 -3 -11Z', '#8FBF8B'), Y('M-12 -29q4 0 5 4q-1 5 -5 3Z', '#A8C98F'), Y('M6 -45q4 1 5 4q-3 1 -5 -1Z', '#A8C98F')])]),
        E(-6, -42, 6, 3.4, '#FFFFFF', { opacity: 0.3 }), daire(0, -55, 2, '#B58A5A')];
    },
    cay: function () {
      return [E(0, -2.4, 14, 3.8, '#FBF8F0'), E(0, -2.9, 10, 2.3, '#D46A5A', { opacity: 0.75 }), E(0, -3.2, 6.4, 1.5, '#FBF8F0'),
        Y('M-6.5 -28C-6.5 -20 -3.2 -18 -3.2 -15C-3.2 -11 -7.4 -9.6 -6.4 -3.6H6.4C7.4 -9.6 3.2 -11 3.2 -15C3.2 -18 6.5 -20 6.5 -28Z', '#EAF3F6', { opacity: 0.8 }),
        Y('M-5.8 -24.5C-5.2 -20 -3.2 -18 -3.2 -15C-3.2 -11 -6.8 -9.6 -6 -4.4H6C6.8 -9.6 3.2 -11 3.2 -15C3.2 -18 5.2 -20 5.8 -24.5Z', '#B5532F'),
        Z('M-6.5 -28H6.5', '#FFFFFF', 1.2, { opacity: 0.85 }), Z('M-3.8 -22.5V-8', '#FFFFFF', 1.1, { opacity: 0.5 })];
    },
    kaktus: function () {
      return [C([[-9, 0], [9, 0], [11.5, -13], [-11.5, -13]], '#D98C6C'), C([[2, 0], [9, 0], [11.5, -13], [5, -13]], '#000000', { opacity: 0.12 }), D(-12.5, -17, 25, 5.5, '#E2A083', { rx: 2 }),
        Z('M7 -23q7 -1 7 -9', '#5A9A72', 5.5), Y('M-7.5 -16C-9.5 -31 -5 -40 0 -40C5 -40 9.5 -31 7.5 -16Z', '#5A9A72'), Y('M1 -40C5 -39 9.5 -31 7.5 -16H3C5 -26 4 -35 1 -40Z', '#000000', { opacity: 0.1 }),
        Z('M-3 -34v6M2.5 -31v8M-1 -23v4M-4.5 -26v3', '#CFE8C8', 1.1), daire(0, -41, 2.8, '#F1B9A6'), daire(0, -41, 1.1, '#E79AAE')];
    },
    tas: function () {
      return [E(0, -5, 14, 5.2, '#9AA3B2'), E(3, -5, 9, 4.4, '#000000', { opacity: 0.1 }), E(1, -13.2, 10.5, 4.2, '#B9B2A6'), E(-1, -20.4, 7.8, 3.4, '#C9A9A0'), E(0, -26.2, 5.2, 2.6, '#8FAE8B'),
        E(-4, -6.6, 5, 1.6, '#FFFFFF', { opacity: 0.3 }), E(-2, -14.6, 4, 1.3, '#FFFFFF', { opacity: 0.3 }), E(-3, -21.4, 3, 1, '#FFFFFF', { opacity: 0.3 })];
    },
    origami: function () {
      return [C([[-14, -4], [-21, -15], [-7, -8]], '#E9E3D6'), C([[-14, -4], [0, -13], [13, -6], [2, -1]], '#FFFDF6'), C([[-5, -10], [-13, -26], [3, -11]], '#E9E3D6'), C([[-3, -10], [5, -28], [9, -8]], 'ana'),
        C([[1, -18], [5, -28], [9, -8]], '#000000', { opacity: 0.12 }), C([[10, -7], [17, -23], [13, -7]], '#F4EFE4'), C([[17, -23], [22, -19.5], [15.6, -19.6]], '#F4EFE4'), Z('M-14 -4L13 -6', '#C9C2B4', 0.8)];
    },
    hokka: function () {
      return [Y('M4 -15C9 -27 9 -39 15 -46C14 -35 13 -24 6 -15Z', '#FBF8F0'), Z('M5 -15C9 -27 11 -37 15 -46', '#C9C2B4', 1), Z('M10 -30l4 -1M9 -25l4 -1M11 -35l3 -1', '#C9C2B4', 0.8),
        D(-9, -13, 18, 13, '#39424F', { rx: 3 }), D(-9, -13, 5, 13, '#FFFFFF', { opacity: 0.12, rx: 3 }), D(-4.5, -17.5, 9, 5.5, '#566277', { rx: 1.5 }), D(-5.5, -9.5, 11, 5.5, '#FBF8F0', { rx: 1 }), Z('M-3.5 -6.8h7', '#8A8F99', 1)];
    },
    ruzgar: function () {
      var kanat = ['ana', 'vurgu', '#E3B04B', '#F1B9A6'].map(function (r, i) { return Y('M0 0C2 -11 11 -16 18 -13C13 -6 7 -2 0 0Z', r, { transform: 'rotate(' + (i * 90) + ')' }); });
      return [D(-8, -11, 16, 11, '#E9E3D6', { rx: 2.5 }), D(1, -11, 7, 11, '#000000', { opacity: 0.08, rx: 2.5 }), D(-8, -8, 16, 2.4, 'ana', { opacity: 0.6 }), Z('M0 -9V-44', '#B58A5A', 2.6),
        G(null, [G('odh-don', kanat.concat([s('circle', { cx: 0, cy: 0, r: 18.4, fill: 'none' })]))], { transform: 'translate(0 -44)' }), daire(0, -44, 2.6, '#FFFFFF'), daire(0, -44, 1.1, '#B58A5A')];
    },
    cini: function () {
      var k = [Z('M0 -22V-45M-6 -22q-2 -9 -6 -15M6 -22q2 -9 6 -15', '#4C8F62', 2), Y('M-1 -24q-9 -4 -11 -12q8 1 11 9Z', '#5A9A72'), Y('M1 -24q9 -4 11 -12q-8 1 -11 9Z', '#6FAE83'),
        Y('M-4.2 -45c0 -7 2 -10 4.2 -12c2.2 2 4.2 5 4.2 12c-2 3 -6.4 3 -8.4 0Z', '#D4605A'), Y('M-15.4 -38c0 -5.4 1.6 -8 3.4 -9.6c1.8 1.6 3.4 4.2 3.4 9.6c-1.6 2.4 -5.2 2.4 -6.8 0Z', '#E38A7A'), Y('M8.6 -38c0 -5.4 1.6 -8 3.4 -9.6c1.8 1.6 3.4 4.2 3.4 9.6c-1.6 2.4 -5.2 2.4 -6.8 0Z', '#E38A7A'),
        C([[-11, 0], [11, 0], [14.5, -20], [-14.5, -20]], '#FBF8F0'), C([[3, 0], [11, 0], [14.5, -20], [6, -20]], '#000000', { opacity: 0.08 }), D(-15.5, -24, 31, 5.5, '#FBF8F0', { rx: 2 }), D(-15.5, -19.4, 31, 1.2, '#2F6DA8', { opacity: 0.85 }),
        Z('M-10 -7q2.5 -7 5 0t5 0t5 0t5 0', '#2F6DA8', 1.5), Z('M-9 -3.4h18', '#2FA7A0', 1.3)];
      [[-7.5, -14], [-2.5, -14], [2.5, -14], [7.5, -14]].forEach(function (p, i) { k.push(daire(p[0], p[1], 1.5, i % 2 ? '#C7503F' : '#2FA7A0')); });
      return k;
    },
    fanus: function () {
      return [D(-17, -5, 34, 5, '#8A6B4A', { rx: 2 }), D(-17, -5, 34, 1.6, '#FFFFFF', { opacity: 0.25, rx: 1 }), E(0, -6.5, 12.5, 3.6, '#6FAE83'), E(4, -6.5, 7, 2.6, '#5A9A72'),
        Z('M-5 -8q-2 -9 -7 -11M-5 -8q1 -9 4 -13M4 -8q0 -10 5 -14', '#3F7D55', 1.9), E(-12, -19.6, 3.2, 1.9, '#5A9A72'), E(-1, -21.6, 3.2, 1.9, '#6FAE83'), E(9.4, -22.4, 3.4, 2, '#5A9A72'),
        D(5.4, -12.5, 1.8, 5, '#FBF8F0'), E(6.3, -13, 3.6, 2.3, '#D46A5A'),
        Y('M-14.5 -5V-25A14.5 14.5 0 0 1 14.5 -25V-5Z', '#DCEBF5', { opacity: 0.5 }), Z('M-14.5 -5V-25A14.5 14.5 0 0 1 14.5 -25V-5', '#FFFFFF', 1.2, { opacity: 0.7 }), Z('M-9.5 -31q3 -6 8 -7', '#FFFFFF', 1.8, { opacity: 0.8 }), daire(0, -40.6, 2.2, '#8A6B4A')];
    },
    dal: function () {
      var k = [Z('M0 -25C-2 -39 4 -47 2 -63M1 -41q8 -4 12 -13M0 -35q-8 -4 -11 -13', '#7A5A3C', 2)];
      [[2, -63], [5, -53], [-1, -48], [13, -54], [8, -47], [-11, -48], [-6, -41], [1, -33], [10, -42]].forEach(function (p, i) { k.push(daire(p[0], p[1], i % 3 ? 3.2 : 3.8, i % 2 ? '#F6C9D2' : '#FBDDE3')); k.push(daire(p[0], p[1], 1.1, '#E79AAE')); });
      k.push(Y('M-7 0C-10.5 -8 -9.5 -16 -4 -20.5V-27H4V-20.5C9.5 -16 10.5 -8 7 0Z', '#9CC1D4'), Y('M2 0C5.5 -8 5 -16 1 -20.5V-27H4V-20.5C9.5 -16 10.5 -8 7 0Z', '#000000', { opacity: 0.1 }), Z('M-5.5 -15q-1.5 5 -0.5 10', '#FFFFFF', 1.4, { opacity: 0.6 }));
      return k;
    },
    yaprak: function () {
      return [D(-27, -35, 60, 76, '#000000', { opacity: 0.14, rx: 2 }), D(-30, -38, 60, 76, '#8A6B4A', { rx: 2 }), D(-25, -33, 50, 66, '#FBF8F0'), Z('M-25 33V-33H25', '#000000', 1.2, { opacity: 0.14 }),
        Y('M2 20C-15 9 -15 -11 2 -25C19 -11 19 9 2 20Z', '#C9853F'), Z('M2 20V-22M2 8L-7 0M2 8L11 0M2 -4L-5 -10M2 -4L9 -10', '#8A5A2C', 1.2), Z('M2 20v7', '#8A5A2C', 1.7),
        Y('M-14 22C-20 16 -19 8 -13 3C-8 9 -9 17 -14 22Z', '#D9A441'), Z('M-14 22V7', '#A9782C', 1)];
    },
    harita: function () {
      return [D(-45, -30, 96, 66, '#000000', { opacity: 0.12, rx: 2 }), D(-48, -33, 96, 66, '#F3E7D2', { rx: 2 }), D(-44, -29, 88, 58, null, { stroke: '#C9B48C', 'stroke-width': 1.2 }),
        Y('M-37 -15q6 -8 16 -6q4 4 -2 8q-3 6 2 10q-1 9 -7 8q-2 -9 -8 -11Z', '#A8C98F'), Y('M-5 -17q10 -6 22 -2q11 0 15 6q-2 7 -11 6q-4 7 -10 4q-2 9 -8 9q-5 -6 -2 -13q-6 -3 -6 -10Z', '#8FBF8B'), Y('M24 11q7 -2 11 2q-2 6 -9 5Z', '#A8C98F'),
        Z('M-40 2q4 -2 8 0M-2 17q4 -2 8 0M14 -24q4 -2 8 0', '#9CC1D4', 1.2), daire(-28, -9, 2.2, '#D46A5A'), daire(10, -8, 2.2, '#D46A5A'), daire(28, 12, 2.2, '#5E7FB2'), Z('M-28 -9Q-8 -20 10 -8', '#C96F5A', 0.9, { 'stroke-dasharray': '2 3' }),
        D(-10, -37, 20, 7, '#FFE9A8', { opacity: 0.9 })];
    },
    saat: function () {
      var t = new Date(), sa = (t.getHours() % 12 + t.getMinutes() / 60) * 30, dk = t.getMinutes() * 6, k = [daire(3, 3, 31, '#000000', { opacity: 0.14 }), daire(0, 0, 31, 'ana'), daire(0, 0, 26, '#FBF8F0')], i;
      for (i = 0; i < 12; i++) k.push(Z('M0 -23V' + (i % 3 ? -21 : -19), '#6B7686', i % 3 ? 1.2 : 2, { transform: 'rotate(' + (i * 30) + ')' }));
      k.push(Z('M0 2V-13', '#26303C', 3, { transform: 'rotate(' + Math.round(sa) + ')' }), Z('M0 3V-19', '#26303C', 2, { transform: 'rotate(' + dk + ')' }), daire(0, 0, 2.6, '#D46A5A'));
      return k;
    },
    tablo: function () {
      return [D(-32, -25, 70, 56, '#000000', { opacity: 0.14, rx: 2 }), D(-35, -28, 70, 56, '#C9A073', { rx: 2 }), D(-30, -23, 60, 46, '#D3E8F8'), D(-30, 6, 60, 17, '#7FB2D9'), Z('M-30 23V-23H30', '#000000', 1.1, { opacity: 0.14 }),
        daire(-17, -11, 6, '#FFE9B0'), Y('M-4 23C0 10 14 4 30 6V23Z', '#8FBF8B'), C([[10, 6], [18, 6], [16.5, -13], [11.5, -13]], '#FBF8F0'), D(11, -4.6, 7.4, 4, '#D46A5A'), D(10.6, -16, 7, 3.4, '#39424F'), Y('M11 -16L14 -21L17 -16Z', '#D46A5A'),
        C([[10.4, -14.6], [-16, -19], [-16, -10]], '#FFF4C4', { opacity: 0.5 }), Z('M-26 13q4 -2 8 0M-12 17q4 -2 8 0', '#FFFFFF', 1.2, { opacity: 0.7 })];
    },
    foto: function () {
      var k = [Z('M-58 -27Q0 -15 58 -27', '#8A6B4A', 1.4)];
      [[-36, -22, -6, '#8FB8D9'], [0, -19, 3, '#F2C28C'], [36, -22, 7, '#A9CFA8']].forEach(function (q, i) {
        var ic = [D(-12, 2, 27, 32, '#000000', { opacity: 0.12 }), D(-13.5, 0, 27, 32, '#FFFDF6'), D(-10.5, 3, 21, 19, q[3])];
        if (i === 0) ic.push(Y('M-10.5 22L-3 10L2 17L5 13L10.5 22Z', '#5E7FB2'), daire(5, 8, 2.4, '#FFF4C4'));
        else if (i === 1) ic.push(daire(0, 13, 5, '#FFF4C4'), Z('M-10.5 18q5 -3 10.5 0t10.5 0', '#D9825C', 1.6));
        else ic.push(D(-1, 14, 2, 8, '#7A5A3C'), daire(0, 11, 5.5, '#5A9A72'));
        ic.push(D(-2, -4, 4, 8, '#E3B04B', { rx: 1 }));
        k.push(G(null, ic, { transform: 'translate(' + q[0] + ' ' + q[1] + ') rotate(' + q[2] + ')' }));
      });
      return k;
    },
    /* duvarın üstü: sahne koordinatlarıyla çizilir (290..640 × 0..60) */
    isik: function () {
      var k = [Z('M292 20Q350 52 408 20Q466 52 524 20Q582 52 640 20', '#6B5B4B', 1.4)], p = isikNokta();
      [292, 408, 524, 640].forEach(function (x) { k.push(daire(x, 20, 2.2, '#6B5B4B')); });
      p.forEach(function (q, i) { k.push(D(q[0] - 1.8, q[1], 3.6, 3.4, '#6B5B4B'), E(q[0], q[1] + 8, 4, 5.4, SICAK[i % 4])); });
      return k;
    },
    yildiz: function () {
      var k = [];
      [[312, 30, 9, '#FFE9A8'], [384, 44, 11, '#FBF8F0'], [458, 26, 8, 'ana'], [540, 46, 12, '#FFE9A8'], [612, 32, 9, '#F1B9A6']].forEach(function (q) {
        k.push(Z('M' + q[0] + ' 0V' + (q[1] - q[2]), '#8A8F99', 1, { opacity: 0.8 }), Y(yildizYol(q[0] + 1.5, q[1] + 1.5, q[2]), '#000000', { opacity: 0.12 }), Y(yildizYol(q[0], q[1], q[2]), q[3]));
      });
      return k;
    },
    fenerler: function () {
      var k = [Z('M292 14Q466 40 640 14', '#8A6B4A', 1.3)];
      [[318, 0, '#F1B9A6'], [372, 1, '#BFD9F0'], [428, 2, '#FFE9A8'], [486, 2, 'ana'], [542, 1, '#CFE8C8'], [600, 0, '#F6C9D2']].forEach(function (q, i) {
        var t = (q[0] - 292) / 348, y = 14 + 52 * t * (1 - t), r = i % 2 ? 10 : 12, cy = y + r + 5;
        k.push(Z('M' + q[0] + ' ' + (Math.round(y * 10) / 10) + 'V' + (cy - r), '#8A6B4A', 1), daire(q[0], cy, r, q[2]), E(q[0], cy, r * 0.45, r, '#FFFFFF', { opacity: 0.22 }), Z('M' + (q[0] - r) + ' ' + cy + 'H' + (q[0] + r), '#000000', 0.8, { opacity: 0.12 }), D(q[0] - 2.5, cy - r - 1.5, 5, 3, '#8A6B4A', { rx: 1 }));
      });
      return k;
    },
    ay: function () {
      return [Z('M586 0V12M548 12H626', '#8A6B4A', 1.6), Z('M554 12V26M586 12V22M620 12V30', '#8A8F99', 1),
        Y('M592 24A14 14 0 1 0 598 49A11 11 0 1 1 592 24Z', '#FFE9A8'), E(554, 33, 11, 6, '#FBF8F0'), E(547, 35.5, 6, 4.4, '#FBF8F0'), E(561, 35.5, 6.4, 4.6, '#FBF8F0'),
        E(620, 37, 9.5, 5.4, '#FBF8F0'), E(614, 39, 5.4, 4, '#FBF8F0'), E(626, 39, 5.6, 4, '#FBF8F0'), Y(yildizYol(606, 28, 4), '#FFD27A')];
    },
    gemi: function () {
      return [D(-13, -3, 26, 3, '#8A6B4A', { rx: 1 }), Z('M-7 -3V-8M7 -3V-8', '#8A6B4A', 1.8), Y('M-21 -15H21L15 -6H-15Z', '#7A5A3C'), Y('M-21 -15H21L19.6 -12.6H-19.4Z', '#F4EFE4'),
        Z('M-4 -15V-45M11 -15V-36', '#6B5B4B', 1.4), Y('M-5.4 -43V-18H-20Z', '#FBF8F0'), Y('M-2.6 -43L7.4 -19H-2.6Z', '#F4EFE4'), Y('M12.4 -35V-18H21Z', '#FBF8F0'), Z('M-20 -18L-4 -45L21 -18', '#C9C2B4', 0.6)];
    },
    fener: function () {
      return [D(-10, -5, 20, 5, '#39424F', { rx: 2 }), D(-8, -27, 16, 22, '#FFE9B0', { opacity: 0.85, rx: 3 }), E(0, -15, 3.4, 6, '#FFD27A'), E(0, -14, 1.6, 3.4, '#FFF6D8'),
        Z('M-8 -20H8M-8 -12H8M0 -27V-5M-8 -27V-5M8 -27V-5', '#39424F', 1.2), Y('M-10.5 -27H10.5L5.5 -34H-5.5Z', '#39424F'), s('circle', { cx: 0, cy: -38, r: 4, fill: 'none', stroke: '#39424F', 'stroke-width': 1.6 })];
    },
    kabuk: function () {
      return [D(-12.5, -31, 25, 31, '#DCEBF5', { opacity: 0.6, rx: 5 }), Y('M-11.5 -9Q0 -13 11.5 -9V-4Q11.5 -1 8.5 -1H-8.5Q-11.5 -1 -11.5 -4Z', '#EBDAB2'),
        Y('M-8 -9a4.4 4.4 0 0 1 8.8 0Z', '#F6C9D2'), Z('M-3.6 -9V-13M-6 -9l1 -3.4M-1.2 -9l-1 -3.4', '#E79AAE', 0.8), Y(yildizYol(5.5, -13, 4.2), '#E9A65A'), E(3, -6, 3, 1.8, '#FBF8F0'),
        Z('M-12.5 -26V-6A5 5 0 0 0 -7.5 -1H7.5A5 5 0 0 0 12.5 -6V-26', '#FFFFFF', 1.1, { opacity: 0.7 }), D(-10.5, -37, 21, 7.5, '#C9A073', { rx: 2 }), D(2, -37, 8.5, 7.5, '#000000', { opacity: 0.1, rx: 2 }), Z('M-8 -24V-12', '#FFFFFF', 1.4, { opacity: 0.6 })];
    },
    robot: function () {
      return [D(-7.5, -8, 5.5, 8, '#8C939E', { rx: 1 }), D(2, -8, 5.5, 8, '#8C939E', { rx: 1 }), D(-14.5, -25, 4.5, 12, '#8C939E', { rx: 2 }), D(10, -25, 4.5, 12, '#8C939E', { rx: 2 }),
        D(-10, -27, 20, 19, 'ana', { rx: 3 }), D(3, -27, 7, 19, '#000000', { opacity: 0.12, rx: 3 }), D(-5.5, -22, 11, 8, '#FBF8F0', { rx: 1.5 }), daire(-2.4, -18, 1.4, '#D46A5A'), daire(2.4, -18, 1.4, '#E3B04B'),
        D(-7.5, -38.5, 15, 11, '#9AA9C4', { rx: 3 }), daire(-3.2, -33.4, 2, '#FFE9A8'), daire(3.2, -33.4, 2, '#FFE9A8'), Z('M-2.4 -29.6h4.8', '#39424F', 1.1), Z('M0 -38.5V-43', '#8C939E', 1.4), daire(0, -44.4, 1.8, '#D46A5A')];
    },
    kamera: function () {
      return [D(-8, -28, 15, 7, '#566277', { rx: 1.5 }), D(-18, -23, 36, 23, '#39424F', { rx: 3 }), D(-18, -17, 36, 10, '#7A5A3C'), D(6, -23, 12, 23, '#000000', { opacity: 0.12, rx: 3 }),
        daire(0, -11.5, 8.6, '#2B2F3A'), daire(0, -11.5, 5.6, '#566277'), daire(0, -11.5, 2.6, '#9DBBE0'), daire(-1.2, -12.8, 0.9, '#FFFFFF'), D(9.5, -21, 5.5, 3.2, '#FBF8F0', { rx: 0.8 }), daire(-12.5, -25, 1.8, '#D46A5A')];
    },
    teleskop: function () {
      return [Z('M0 -54L-25 0M0 -54L25 0', '#7A5A3C', 3.6), Z('M0 -54L3 -3', '#63422C', 3.2), Z('M-13 -26H13', '#7A5A3C', 2), daire(0, -54, 5.5, '#39424F'),
        G(null, [D(-32, -65, 62, 15, 'ana', { rx: 3 }), D(-32, -55, 62, 5, '#000000', { opacity: 0.14, rx: 2 }), D(-30, -63.6, 56, 3, '#FFFFFF', { opacity: 0.28, rx: 1.5 }), D(-38, -67, 11, 19, '#39424F', { rx: 2 }), D(29, -61, 11, 7, '#39424F', { rx: 1.5 }), D(-12, -71, 22, 4.6, '#566277', { rx: 2 })],
          { transform: 'rotate(26 0 -57)' })];
    },
    plak: function () {
      return [Z('M-30 -30L-34 0M30 -30L34 0', '#A9825A', 3.6), Z('M-24 -30L-22 -6M24 -30L22 -6', '#8A6746', 3), D(-38, -46, 76, 17, '#B88A5E', { rx: 3 }), D(-38, -34.5, 76, 5.5, '#000000', { opacity: 0.12, rx: 3 }),
        C([[-33, -58], [33, -58], [38, -46], [-38, -46]], '#D9B98C'), daire(-27, -37.5, 2.6, '#F4EFE4'), daire(-19, -37.5, 2.6, '#F4EFE4'),
        G(null, [G('odh-don', [daire(0, 0, 23, '#2B2F3A'), s('circle', { cx: 0, cy: 0, r: 16, fill: 'none', stroke: '#565D6C', 'stroke-width': 1.2 }), s('circle', { cx: 0, cy: 0, r: 11.5, fill: 'none', stroke: '#565D6C', 'stroke-width': 1 }),
          Y('M0 0L22 -7A23 23 0 0 1 22.6 4Z', '#FFFFFF', { opacity: 0.2 }), Y('M0 0L-22 7A23 23 0 0 1 -22.6 -4Z', '#FFFFFF', { opacity: 0.1 }), daire(0, 0, 7.5, 'vurgu'), daire(0, 0, 1.6, '#FBF8F0')])], { transform: 'translate(-5 -52) scale(1 0.24)' }),
        Z('M27 -57L12 -51', '#E9E3D6', 2.2), daire(28, -57.6, 3, '#8C939E')];
    },
    battaniye: function () {
      return [Y('M-25 -32C-25 -47 -10 -51 0 -47C12 -53 27 -45 25 -32Z', '#C96F5A'), Z('M-18 -40q9 -5 18 -1t17 -3', '#F6EDDF', 1.8, { opacity: 0.85 }), Z('M-21 -35q10 -4 21 -1t20 -2', '#F6EDDF', 1.4, { opacity: 0.7 }),
        Y('M-27 -30H27L22.5 0H-22.5Z', '#C9A073'), Y('M6 -30H27L22.5 0H9Z', '#000000', { opacity: 0.1 }), Z('M-25 -20H25M-24 -10H24M-14 -30L-12 0M0 -30V0M14 -30L12 0', '#A9825A', 1.3), D(-29, -34.5, 58, 7.5, '#B88A5E', { rx: 3 }),
        Y('M9 -35C16 -31 24 -22 22 -9L11 -11C13 -21 9 -29 2 -35Z', '#C96F5A'), Z('M12 -30q4 6 3 16', '#F6EDDF', 1.6, { opacity: 0.8 }), Z('M12 -10.6v4M15 -10v4M18 -9.4v4M21 -8.8v4', '#F6EDDF', 1.2)];
    },
    baglama: function () {
      return [G(null, [D(-3.2, -100, 6.4, 62, '#8A6746', { rx: 1 }), D(-4.4, -109, 8.8, 11, '#6F5238', { rx: 2 }), Z('M-6.5 -106h2.4M-6.5 -101h2.4M4.2 -104h2.4', '#C9A073', 1.8),
        Y('M0 -43C-17 -41 -21 -18 -15 -6C-9 3 9 3 15 -6C21 -18 17 -41 0 -43Z', '#C9853F'), Y('M0 -43C17 -41 21 -18 15 -6C11 0 4 2.4 0 2.6C8 -8 9 -30 0 -43Z', '#000000', { opacity: 0.14 }), E(0, -20, 11.5, 16, '#E6C9A2'),
        daire(0, -25, 2.4, '#8A6746'), Z('M-1.6 -98V-8M0 -98V-8M1.6 -98V-8', '#F4EFE4', 0.7), D(-5.5, -9.5, 11, 2.2, '#6F5238')], { transform: 'translate(-6 0) rotate(13)' })];
    },
    satranc: function () {
      var k = [C([[-30, -15], [30, -15], [37, 0], [-37, 0]], '#E6C9A2'), D(-37, 0, 74, 4, '#A98759', { rx: 1 }), D(0, 0, 37, 4, '#000000', { opacity: 0.1 })], i, j, y0, y1, x0, x1;
      for (j = 0; j < 3; j++) for (i = 0; i < 6; i++) {
        if ((i + j) % 2) continue;
        y0 = -15 + j * 5; y1 = y0 + 5; x0 = -30 + i * 10; x1 = x0 + 10;
        k.push(C([[x0 * (1 + (y0 + 15) / 64), y0], [x1 * (1 + (y0 + 15) / 64), y0], [x1 * (1 + (y1 + 15) / 64), y1], [x0 * (1 + (y1 + 15) / 64), y1]], '#B48A5E'));
      }
      function tas(x, y, renk, boy, tac) {
        k.push(E(x, y, 4.4, 1.6, renk), Y('M' + (x - 3.4) + ' ' + y + 'C' + (x - 2.6) + ' ' + (y - boy * 0.5) + ' ' + (x - 1.4) + ' ' + (y - boy * 0.7) + ' ' + (x - 1.6) + ' ' + (y - boy) + 'H' + (x + 1.6) + 'C' + (x + 1.4) + ' ' + (y - boy * 0.7) + ' ' + (x + 2.6) + ' ' + (y - boy * 0.5) + ' ' + (x + 3.4) + ' ' + y + 'Z', renk), daire(x, y - boy - 2, 2.8, renk));
        if (tac) k.push(Z('M' + x + ' ' + (y - boy - 5) + 'v-4M' + (x - 1.8) + ' ' + (y - boy - 7.2) + 'h3.6', renk, 1.3));
      }
      tas(-18, -11, '#FBF8F0', 12, 1); tas(-4, -4, '#FBF8F0', 8); tas(-27, -3, '#FBF8F0', 8); tas(9, -10, '#39424F', 12, 1); tas(22, -5, '#39424F', 8); tas(2, -12.5, '#39424F', 7);
      return k;
    },
    puf: function () {
      var k = [Y('M-28 -7C-33 -23 -23 -37 0 -37C23 -37 33 -23 28 -7C24 3 -24 3 -28 -7Z', 'vurgu'), Y('M4 -37C24 -36 33 -23 28 -7C26 -1 18 1.6 10 2.4C19 -8 18 -28 4 -37Z', '#000000', { opacity: 0.12 }),
        Z('M-25 -22q12 6 25 6t25 -6M-28 -12q14 6 28 6t28 -6M-17 -32q8 4 17 4t17 -4', '#FFFFFF', 1.5, { opacity: 0.3 }), E(-9, -32, 9, 2.4, '#FFFFFF', { opacity: 0.2 })];
      [-24, -14, -4, 6, 16, 25].forEach(function (x, i) { k.push(daire(x, -1 + (i === 0 || i === 5 ? -3 : 0), 3.8, i % 2 ? '#FBF8F0' : '#FFE9A8')); });
      return k;
    },
    kitaplar: function () {
      return [D(-29, -9, 58, 9, '#7C8FB0', { rx: 1.5 }), D(-29, -3, 58, 1.4, '#FFFFFF', { opacity: 0.5 }), D(-25, -18, 52, 9, '#C96F5A', { rx: 1.5 }), D(-25, -16, 9, 5, '#FBF8F0', { opacity: 0.7 }),
        D(-27, -26, 50, 8, '#8FAE8B', { rx: 1.5 }), D(-27, -20.6, 50, 1.3, '#FFFFFF', { opacity: 0.5 }), D(-21, -34.5, 44, 8.5, 'ana', { rx: 1.5 }), D(-16, -32.5, 22, 2, '#FFFFFF', { opacity: 0.55 }),
        D(14, -34.5, 9, 34.5, '#000000', { opacity: 0.08 }), Y('M9 -34.5v8l2.6 -2.4l2.6 2.4v-8Z', '#E3B04B'),
        E(-2, -35.4, 5, 1.6, '#FBF8F0'), D(-7, -42.5, 10, 7.5, '#FBF8F0', { rx: 2 }), E(-2, -42.5, 5, 1.5, '#6B4A36'), Z('M3 -40.5q4 0 4 2.6t-4 2.6', '#FBF8F0', 1.8)];
    },
    tren: function () {
      var k = [Z('M-40 -1H40', '#B48A5E', 2), D(-39, -19, 25, 14, '#D46A5A', { rx: 3 }), D(-22, -28, 13, 23, '#C7503F', { rx: 2.5 }), D(-19.5, -25, 8, 7, '#FFF4C4', { rx: 1.2 }), D(-35.5, -26, 5.5, 8, '#39424F', { rx: 1 }), D(-36.8, -28.4, 8, 3, '#566277', { rx: 1 }),
        Z('M-9 -9H-5M14 -9H18', '#6B5B4B', 2), D(-5, -17, 20, 12, '#E3B04B', { rx: 2.5 }), D(18, -17, 20, 12, '#7FB2D9', { rx: 2.5 }), D(-2, -20, 14, 4, '#B9976A', { rx: 1.5 }), D(21, -20.6, 14, 4.6, '#8FAE8B', { rx: 2 })];
      [-33, -21, 0, 10, 23, 33].forEach(function (x) { k.push(daire(x, -4.4, 4.4, '#7A5A3C'), daire(x, -4.4, 1.5, '#E6C9A2')); });
      return k;
    },
    minder: function () {
      return [Y('M-54 -6C-54 -18 54 -18 54 -6C54 7 -54 7 -54 -6Z', 'ana'), Y('M0 -15C40 -15 54 -12 54 -6C54 4 30 5.4 10 5.6C30 0 34 -8 0 -15Z', '#000000', { opacity: 0.1 }),
        Z('M-50 -5C-46 4 46 4 50 -5', '#FFFFFF', 1.6, { opacity: 0.35 }), E(-18, -11, 20, 2.6, '#FFFFFF', { opacity: 0.2 }), daire(-54, -6, 3, '#FFE9A8'), daire(54, -6, 3, '#FFE9A8')];
    },
    top: function () {
      return [daire(0, -10, 10, '#E9A65A'), Y('M-9.4 -13.4Q0 -6 9.4 -13.4A10 10 0 0 1 8 -4Q0 2 -8 -4A10 10 0 0 1 -9.4 -13.4Z', '#7FB2D9'), Z('M-9.4 -13.4Q0 -6 9.4 -13.4M-8 -4Q0 2 8 -4', '#FBF8F0', 1.3), E(-3.6, -15, 3.4, 2, '#FFFFFF', { opacity: 0.45 })];
    },
    kap: function () {
      return [Y('M-14 -10H14L10 0H-10Z', '#7FB2D9'), Y('M2 -10H14L10 0H4Z', '#000000', { opacity: 0.12 }), E(0, -10, 14, 3.2, '#5E93BD'), E(0, -10, 11.4, 2.3, '#DCEBF5'), E(-3, -10.4, 4, 0.8, '#FFFFFF', { opacity: 0.7 }),
        daire(0, -4.4, 1.5, '#FBF8F0'), daire(-2.4, -6.6, 0.9, '#FBF8F0'), daire(0, -7.4, 0.9, '#FBF8F0'), daire(2.4, -6.6, 0.9, '#FBF8F0')];
    },
    papyon: function () {
      return [Y('M0 -8L-11 -14.5V-1.5Z', '#D46A5A'), Y('M0 -8L11 -14.5V-1.5Z', '#C7503F'), D(-2.6, -11, 5.2, 6, '#E38A7A', { rx: 1.5 }), Z('M-9 -11.4v6.8M9 -11.4v6.8', '#FFFFFF', 0.9, { opacity: 0.45 })];
    }
  };
  function isikNokta() {
    var p = [], b, t, x0;
    for (b = 0; b < 3; b++) { x0 = 292 + b * 116; [0.2, 0.4, 0.6, 0.8].forEach(function (tt) { t = tt; p.push([Math.round(x0 + 116 * t), Math.round((20 + 64 * t * (1 - t)) * 10) / 10]); }); }
    return p;
  }
  function paket() {
    return [E(1, 0.6, 17, 3.4, '#000000', { opacity: 0.16 }), D(-14, -19, 28, 19, '#F6EDDF', { rx: 2 }), D(4, -19, 10, 19, '#000000', { opacity: 0.08, rx: 2 }), D(-3, -19, 6, 19, 'vurgu'), D(-14, -12.5, 28, 4.6, 'vurgu'),
      Y('M0 -19C-4 -27 -12 -27 -10.4 -21.6C-9.4 -18.6 -4 -18.6 0 -19Z', 'vurgu'), Y('M0 -19C4 -27 12 -27 10.4 -21.6C9.4 -18.6 4 -18.6 0 -19Z', 'vurgu'), daire(0, -19.4, 2.4, 'vurgu'), D(-14, -19, 28, 2, '#FFFFFF', { opacity: 0.3, rx: 1 })];
  }

  /* Yuvaların sahnedeki yeri (sahne 800×560). Hayvanın yanı: hayvana ve eşyaya göre değişir. */
  var YER = { masa: [610, 336, 1.18], lamba: [516, 329, 1.12], pencere: [134, 289, 1.15], duvar: [414, 242, 1], ust: [0, 0, 1], raf: [705, 409, 1.12], zemin: [730, 534, 1.12], hali: [412, 536, 1.1] };
  var GOLGE = { masa: [20, 3.4], lamba: [15, 3], pencere: [17, 2.6], raf: [16, 2.4], zemin: [40, 6], hali: [38, 5] };
  var HAYVAN_YER = {
    kedi: { minder: [304, 519, 1], top: [236, 536, 1], kap: [234, 536, 1], papyon: [300, 472, 1], papyonUyku: [286, 510, 0.8] },
    kus: { minder: [724, 97, 0.36], top: [764, 96, 0.6], kap: [765, 96, 0.55], papyon: [730, 78, 0.5], papyonUyku: [730, 78, 0.5] }
  };
  /* Dokunma alanları: var olan eşyaların alanlarının ALTINA konur (onlar öncelikli); her işin 44 px'lik düğmesi ayrıca "Eşyalarım" bölümündedir. */
  var VURUS = { masa: [580, 244, 68, 108], pencere: [81, 196, 108, 108], duvar: [354, 190, 120, 54], ust: [290, 0, 350, 62], zemin: [681, 428, 109, 112], hali: [358, 440, 108, 108] };

  /* oda: odaOku çıktısı · d: durum çıktısı (d.hediye = H.durum()) → sahneye eklenecek parçalar */
  function sahne(oda, d) {
    var hd = d.hediye, cik = { alt: [], ust: [], vurus: [], vurusUst: [], hayvanAlt: null, rafDolu: false, masaDolu: false };
    if (!hd || !araclar()) return cik;
    function sar(kod, parca, donusum) {
      var ic = G(hd.yeni === kod ? 'odh-yeni' : null, parca);
      return G('odh-esya', [ic], { transform: donusum, 'data-hk': kod });
    }
    if (!hd.o.gizli) YUVA.forEach(function (yv) {
      var y = yv[0], kod = hd.o.yuva[y], e = kod ? bul(kod) : null, fn = e ? CIZ[kod] : null, p, hy, parca;
      if (!fn) return;
      if (y === 'hayvan') {
        hy = HAYVAN_YER[oda.hayvan]; if (!hy) return;
        p = hy[kod === 'papyon' && d.uyku ? 'papyonUyku' : kod]; if (!p) return;
        parca = sar(kod, fn(), 'translate(' + p[0] + ' ' + p[1] + ')' + (p[2] !== 1 ? ' scale(' + p[2] + ')' : ''));
        if (kod === 'minder') cik.hayvanAlt = parca; else cik.alt.push(parca);
        return;
      }
      p = YER[y]; parca = fn();
      if (GOLGE[y]) parca.unshift(E(GOLGE[y][0] * 0.12, 0.8, GOLGE[y][0], GOLGE[y][1], '#000000', { opacity: 0.16 }));
      cik.alt.push(sar(kod, parca, y === 'ust' ? null : 'translate(' + p[0] + ' ' + p[1] + ')' + (p[2] !== 1 ? ' scale(' + p[2] + ')' : '')));
      if (y === 'raf') cik.rafDolu = true;
      if (y === 'masa') cik.masaDolu = true;
      if (kod === 'isik') cik.ust.push(G('odh-parla', isikNokta().map(function (q, i) { return G(null, [daire(q[0], q[1] + 8, 12, SICAK[i % 4], { opacity: 0.32 }), E(q[0], q[1] + 8, 4, 5.4, '#FFF6D8'), E(q[0], q[1] + 8, 2.4, 3.4, SICAK[i % 4], { opacity: 0.7 })]); })));
      if (kod === 'fener') cik.ust.push(G('od-isik', [daire(p[0], p[1] - 15, 20, '#FFD27A', { opacity: 0.3 }), E(p[0], p[1] - 15, 3.4, 6, '#FFF6D8')]));
      if (VURUS[y]) cik.vurus.push(D(VURUS[y][0], VURUS[y][1], VURUS[y][2], VURUS[y][3], '#000000', { 'class': 'od-es', 'data-hd': kod, rx: 12, 'fill-opacity': 0 }));
    });
    if (hd.bekliyor) {
      var yerde = cik.masaDolu || oda.bitkiYer === 'masa';      // masa doluysa paket, hep boş duran sol ön zeminde bekler: hiçbir eşyanın önünü kapatmaz
      cik.alt.push(G('odh-paket', paket(), { transform: yerde ? 'translate(50 484) scale(1.7)' : 'translate(610 339) scale(1.3)' }));
      cik.vurusUst.push(D(yerde ? 0 : 588, yerde ? 398 : 262, yerde ? 100 : 108, 108, '#000000', { 'class': 'od-es', 'data-es': 'paket', rx: 12, 'fill-opacity': 0 }));
    }
    return cik;
  }
  /* Küçük resim (seçim penceresi ve liste): eşyanın kendi çizimi, yakın kadraj (q). */
  function kucuk(kod, sinif) {
    var e = bul(kod), fn = e ? CIZ[kod] : null;
    if (!fn || !araclar()) return el('span', { class: 'odh-kucuk' + (sinif ? ' ' + sinif : '') });
    var svg = s('svg', { 'class': 'odh-kucuk' + (sinif ? ' ' + sinif : ''), viewBox: e.q.join(' '), 'aria-hidden': 'true', focusable: 'false' });
    svg.appendChild(G(null, fn()));
    return svg;
  }
  H.sahne = sahne; H.kucuk = kucuk; H._paket = paket; H._CIZ = CIZ;

  /* ════════ 3) kayıt ════════ */
  function ham() { var d = V.al('destek', {}); return duz(d) && duz(d.hediye) ? d.hediye : null; }
  function gun() { return ui.tarih.bugun(); }
  function acik() { return (V.al('ayarlar', {}) || {}).hediye !== false; }
  var yeniKod = null;      // az önce seçilen eşya: odada bir kez yumuşakça yerine konur
  /* → {o: geçerli kayıt, gun, bekliyor, cift:[kod…], yeni} */
  function durum() {
    var o = oku(ham()), g_ = gun(), b = bekliyor(o, g_, acik());
    return { o: o, gun: g_, bekliyor: b, cift: b ? cift(o, tohum(V.al('profil', null)), g_) : [], yeni: yeniKod };
  }
  function yaz(fn) {
    return V.degistir('destek', function (d) {
      if (!duz(d)) d = {};
      var h = duz(d.hediye) ? d.hediye : {};
      if (fn(h) === false) return d;
      d.hediye = h; return d;
    }, {});
  }
  function simdi() { return new Date().toISOString(); }
  function sec(kod) { return yaz(function (h) { return secYaz(h, kod, gun(), simdi()); }).then(function () { yeniKod = kod; }); }
  function yuvaKoy(yuva, kod) { return yaz(function (h) { return yuvaYaz(h, yuva, kod, simdi()); }); }
  function notKoy(kod, m) { return yaz(function (h) { return notYaz(h, kod, m, simdi()); }); }
  function gizle(v) { return yaz(function (h) { hazir(h); h.gizli = !!v; }); }
  H.durum = durum; H.sec = sec; H.yeniBitti = function () { yeniKod = null; };

  /* ════════ 4) dokununca yapılan küçük iş ════════ */
  function azalt() { try { return !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  /* → kullanıcıya söylenecek kısa cümle | '' */
  function isYap(svg, kod) {
    var e = bul(kod), gr;
    if (!e || !e.is || !svg) return '';
    if (e.is === 'isik') {      // koyu temada (lamba ışığı) kendiliğinden yanar; dokunmak durumu çevirir
      var kap = svg.parentNode, gece = false, cevrik;
      while (kap && kap.getAttribute) { if (kap.getAttribute('data-isik')) { gece = kap.getAttribute('data-isik') === 'gece'; break; } kap = kap.parentNode; }
      cevrik = !svg.classList.contains('odh-isik-cevir'); svg.classList.toggle('odh-isik-cevir', cevrik);
      return gece !== cevrik ? 'Işıklar yandı.' : 'Işıklar söndü.';
    }
    gr = svg.querySelector('[data-hk="' + kod + '"]');
    if (!gr) return '';
    if (azalt() && e.is === 'don') return '';                    // hareketi azalt: dönme yok; kar ve buhar kıpırdamadan 2 sn görünür
    gr.classList.remove('odh-oyna');
    try { void gr.getBoundingClientRect(); } catch (x) { /* yok say */ }
    gr.classList.add('odh-oyna');
    setTimeout(function () { gr.classList.remove('odh-oyna'); }, 2100);
    return e.is === 'kar' ? 'Kar yağıyor.' : e.is === 'buhar' ? 'Buharı tütüyor.' : 'Dönüyor.';
  }
  H.isYap = isYap;
  H.isAd = function (e) { return e.is === 'kar' ? 'Kar yağdır' : e.is === 'buhar' ? 'Buharı tütsün' : e.is === 'isik' ? 'Yak / söndür' : 'Döndür'; };

  /* ════════ 5) seçim penceresi ════════ */
  if (ui.SIMGE && !ui.SIMGE.hediye) ui.SIMGE.hediye = 'M4 10h16v10H4zM3 6.5h18V10H3zM12 6.5V20M12 6.5C10 3 6.5 3.5 7.5 5.5S12 6.5 12 6.5zM12 6.5c2-3.5 5.5-3 4.5-1S12 6.5 12 6.5z';
  var acikPencere = null;
  /* s: {bitti(kod|null)} · pencere yalnız öğrenci isteyince açılır (Bugün'deki satır ya da odadaki paket). */
  function pencere(sn) {
    sn = sn || {};
    if (acikPencere) return acikPencere;
    var d = durum(), govde = el('div', { class: 'odh-pencere' }), p;
    function kapandi(kod) { acikPencere = null; if (sn.bitti) sn.bitti(kod || null); }
    function secildi(e) {
      ui.bosalt(govde);
      govde.appendChild(el('div', { class: 'odh-tamam', role: 'status' }, kucuk(e.k, 'odh-buyuk'),
        el('p', el('b', e.ad), ' odana kondu.')));
      ui.bosalt(p.alt); p.alt.hidden = false;
      p.alt.appendChild(el('button', { type: 'button', class: 'dugme ikinci', onclick: function () { p.kapat(e.k); } }, 'Kapat'));
      if (!(CM.ekran.aktif && CM.ekran.aktif() === 'odam')) p.alt.appendChild(el('button', { type: 'button', class: 'dugme ana', 'data-ilk-odak': '', onclick: function () { CM.ekran.git('odam'); p.kapat(e.k); } }, 'Odana git'));      // önce geçiş: pencere kapanırken geri adım atılmaz
      var ilk = p.alt.querySelector('.ana') || p.alt.querySelector('button'); if (ilk) { try { ilk.focus(); } catch (x) { /* yok say */ } }
    }
    if (!d.bekliyor || !d.cift.length) {
      govde.appendChild(el('p', d.o.say >= N ? 'Bütün eşyalar odanda.' : acik() ? 'Bugünün eşyasını seçtin.' : 'Günün hediyesi kapalı.'));
      p = ui.pencere({ baslik: 'Günün hediyesi', icerik: govde, eylemler: [{ ad: 'Kapat', tur: 'ikinci' }] });
    } else {
      var L = d.cift.map(bul);
      govde.appendChild(el('p', L.length > 1 ? 'Birini seç; öbürü bir başka gün yine gelir.' : 'Bugün odan için bir eşya var.'));
      govde.appendChild(el('div', { class: 'odh-cift' + (L.length === 1 ? ' tek' : '') }, L.map(function (e) {
        return el('div', { class: 'odh-sec' }, kucuk(e.k), el('b', e.ad), el('span', e.c),
          el('button', { type: 'button', class: 'dugme ana', 'aria-label': e.ad + ' · bunu seç', onclick: function () { sec(e.k).then(function () { secildi(e); }, function () { ui.bildir('Seçimin kaydedilemedi. Yeniden dene.', { tur: 'uyari' }); }); } }, 'Bunu seç'));
      })));
      p = ui.pencere({ baslik: 'Günün hediyesi', icerik: govde, eylemler: [{ ad: 'Sonra seçerim', tur: 'ikinci', tikla: function () { V.ic('hediyeBak', d.gun); } }] });
    }
    acikPencere = p;
    p.bitti.then(kapandi);
    return p;
  }
  H.pencere = pencere;

  /* ════════ 6) "Odayı düzenle › Eşyalarım" ════════ */
  /* ar: {yenile(), dokun(kod)} → bölüm öğesi; .yenile() kendi içeriğini yeniden kurar */
  function duzen(ar) {
    var kok = el('div', { class: 'odh-duzen' });
    function kur() {
      var d = durum(), o = d.o, odak = document.activeElement && kok.contains(document.activeElement) ? document.activeElement.getAttribute('data-odh') : null;
      ui.bosalt(kok);
      kok.appendChild(el('h3', { class: 'odh-baslik' }, 'Eşyalarım'));
      if (!o.say) { kok.appendChild(el('p', { class: 'ikincil' }, acik() ? 'Günün hediyesinden seçtiklerin burada toplanır.' : 'Günün hediyesi kapalı.')); return; }
      kok.appendChild(el('p', { class: 'ikincil' }, 'Her yerde bir eşya durur.'));
      kok.appendChild(ui.alan('Eşyalar odada', ui.cipSecim({ etiket: 'Eşyalar odada', secili: !o.gizli, secenekler: [[true, 'Görünsün'], [false, 'Hepsini gizle']], degisti: function (v) { if (typeof v === 'boolean') gizle(!v).then(ar.yenile); } })));
      YUVA.forEach(function (yv) {
        var L = ESYA.filter(function (e) { return e.y === yv[0] && o.al[e.k]; });
        if (!L.length) return;
        kok.appendChild(ui.alan(yv[1], ui.cipSecim({ etiket: yv[1], secili: o.yuva[yv[0]] || '', secenekler: L.map(function (e) { return [e.k, e.ad]; }).concat([['', 'Boş']]), degisti: function (v) { if (typeof v === 'string') yuvaKoy(yv[0], v).then(ar.yenile); } }),
          null));
      });
      var isli = ESYA.filter(function (e) { return e.is && o.yuva[e.y] === e.k && !o.gizli; });
      if (isli.length) kok.appendChild(el('div', { class: 'alan', role: 'group', 'aria-label': 'Dokununca iş yapanlar' }, el('span', { class: 'alan-etiket' }, 'Dokununca iş yapanlar'),
        el('div', { class: 'cipler' }, isli.map(function (e) { return el('button', { type: 'button', class: 'cip', 'data-odh': 'is-' + e.k, onclick: function () { ar.dokun(e.k); } }, e.ad + ': ' + H.isAd(e).toLocaleLowerCase('tr')); }))));
      /* not: eşya neyi hatırlatsın */
      var toplanan = ESYA.filter(function (e) { return o.al[e.k]; }), secili = toplanan[0].k;
      var girdi = ui.girdi({ en: NOT_EN, deger: o.etiket[secili] || '', autocomplete: 'off', yer: 'Örneğin ilk denemem', 'data-odh': 'not' }), hata = el('p', { class: 'uyari-satir', role: 'alert' });
      var liste = ui.secim({ etiket: 'Not yazılacak eşya', secenekler: toplanan.map(function (e) { return [e.k, e.ad + (o.etiket[e.k] ? ' · notlu' : '')]; }), secili: secili, degisti: function (v) { secili = v; girdi.value = o.etiket[v] || ''; hata.textContent = ''; } });
      function kaydet() {
        var r = notDenetle(girdi.value);
        if (!r.tamam) { hata.textContent = r.ileti; girdi.focus(); return; }
        hata.textContent = '';
        notKoy(secili, r.m).then(function () { ui.bildir(r.m ? 'Not kaydedildi.' : 'Not kaldırıldı.'); ar.yenile(); });
      }
      girdi.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); kaydet(); } });
      kok.appendChild(el('div', { class: 'odh-not' }, ui.alan('Eşyana not (isteğe bağlı)', el('div', { class: 'odh-not-ic' }, liste, girdi), { ipucu: 'Eşyaya dokununca görünür.' }), ui.dugme('Notu kaydet', { tur: 'ikinci', tikla: kaydet }), hata));
      if (odak) { var o2 = kok.querySelector('[data-odh="' + odak + '"]'); if (o2) { try { o2.focus({ preventScroll: true }); } catch (x) { /* yok say */ } } }
    }
    kur();
    kok.yenile = kur;
    return kok;
  }
  H.duzen = duzen;
})();
