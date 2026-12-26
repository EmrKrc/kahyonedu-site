/* Masadayım · örnek masanın uydurma kayıtları (madde 13). Yalnız ?ornek= kipinde iner (js/cekirdek/ornekkip.js; kabuk.js çağırır).
   Gerçek bir öğrenciye ait değildir; ad "Örnek öğrenci"dir. Sayılar kurallıdır (rastgele yok): aynı gün açan herkes aynı masayı görür.
   Kayıt biçimleri gerçek masayla aynıdır, ekranlar gerçek kodla çizilir. Yazmalar yalnız bellekte kalır. */
(function () {
  'use strict';
  var CM = window.CM, V = CM.veri, S = CM.sinav, ui = CM.ui, el = ui.el, T = ui.tarih;
  /* Deneme sonucu, gerçek deneme formunun girdiği birimlerle yazılır (deneme.js · yapi ile aynı kural): testin bütün derslerinin soru sayısı
     biliniyorsa ders ders (YKS'de Fen = Fizik, Kimya, Biyoloji), bilinmiyorsa test düzeyinde. Test koduyla yazılan "Fen" kaydını masa tanımaz:
     Hedef ekranı "deneme kaydı yok" derdi. → [{kod, soru}] */
  function denemeBirimleri(a) {
    var B = [];
    (a.oturumlar || []).forEach(function (o) {
      (o.testler || []).forEach(function (t) {
        var L = (t.dersler || []).filter(function (d) { return d && d.kod; }), ts = typeof t.soru === 'number' && isFinite(t.soru) ? t.soru : null;
        var sor = L.map(function (d) {
          if (typeof d.soru === 'number' && isFinite(d.soru)) return d.soru;
          if (typeof d.yuzde === 'number' && isFinite(d.yuzde) && ts != null) { var x = ts * d.yuzde / 100; return Math.abs(x - Math.round(x)) < 1e-9 ? Math.round(x) : null; }
          return null;
        });
        var top = sor.reduce(function (x, y) { return x + (y || 0); }, 0);
        if (L.length > 1 && sor.every(function (x) { return x != null; }) && (ts == null || top === ts)) L.forEach(function (d, i) { B.push({ kod: d.kod, soru: sor[i] }); });
        else B.push({ kod: L.length === 1 ? L[0].kod : t.kod, soru: ts != null ? ts : (L.length === 1 ? sor[0] : null) });
      });
    });
    return B;
  }
  function doldur() {
    var b = T.bugun(), yks = CM.ornekKip === 'yks', lgs = CM.ornekKip === 'lgs', GUN = 45, i;
    function g(n) { return T.ekle(b, -n); }
    var profil = { takmaAd: 'Örnek öğrenci', program: lgs ? 'lgs' : yks ? 'yks' : 'kpss-lisans', alan: yks ? 'say' : null, brans: null, alanTestleri: [], gunlukHedefDk: lgs ? 90 : 120, haftaHedefGun: 5, on8Alti: lgs,   // LGS örneği 18 yaş altıdır: yetişkinlere açık ekranlar örnekte de kapalı
      kurulum: g(GUN), hedefNet: {} };
    return V.koy('profil', profil).then(function () {
      var a = S.aktif(), D = a.dersler, gunler = {}, testler = [], konular = {}, yanlislar = [], denemeler = [], plan = {}, K = {};
      /* YKS örneğinin haftası: Sayısal öğrencisi gibi TYT ile AYT birlikte; son yedi günün kaydı bu plana uyar. */
      var IKI = yks ? [null, ['ayt-matematik', 'tyt-turkce'], ['ayt-fizik', 'tyt-matematik'], ['ayt-kimya', 'tyt-geometri'], ['ayt-biyoloji', 'tyt-turkce'], ['ayt-matematik', 'tyt-fizik'], ['ayt-geometri', 'tyt-tarih']].map(function (x) {
        var y = x && x.map(function (kod) { return D.filter(function (d) { return d.kod === kod; })[0]; }); return y && y[0] && y[1] ? y : null; }) : [];
      a.testler.forEach(function (t, j) { if (t.soru) profil.hedefNet[t.kod] = Math.round(t.soru * (j % 2 ? .7 : .75)); });
      D.forEach(function (d) { var A = S.konuAgaci(d.kod), L = []; (A ? A.uniteler : []).forEach(function (u) { u.konular.forEach(function (k) { L.push(k); }); }); K[d.kod] = L; });
      for (i = GUN - 1; i >= 0; i--) {
        var iso = g(i), hg = T.cozumle(iso).getDay();
        if (hg === 0 || i % 11 === 5) continue;                                   // Pazar dinlenme, arada boş gün
        var d1 = D[i % D.length], d2 = D[(i + 3) % D.length], dk1 = lgs ? 25 + (i * 7) % 20 : 40 + (i * 7) % 35, dk2 = lgs ? 15 + (i * 13) % 20 : 25 + (i * 13) % 40;
        if (i < 7 && IKI[hg]) { d1 = IKI[hg][0]; d2 = IKI[hg][1]; }
        if (i === 0) { dk1 = 25; dk2 = 0; }
        gunler[iso] = { dk: dk1 + dk2, oturumlar: [{ ders: d1.kod, dk: dk1, saat: '19:30', kaynak: 'sayac' }].concat(dk2 ? [{ ders: d2.kod, dk: dk2, saat: '20:45', kaynak: 'elle' }] : []) };
        if (i % 2 === 0 && i) {
          var L = K[d1.kod], k = L.length ? L[(i >> 1) % Math.min(L.length, 5)] : null, art = (GUN - i) / GUN, n = 20, dogru = Math.round(n * (.5 + .3 * art)) - (i % 3), y = Math.round((n - dogru) * .6);
          testler.push({ id: 'ot' + i, tarih: iso, ders: d1.kod, konu: k ? k.id : null, d: dogru, y: y, b: n - dogru - y, dk: 28, kaynak: i % 4 ? 'Örnek soru bankası' : null, neden: null });
          if (i < 24 && i % 4 === 0) yanlislar.push({ id: 'oy' + i, tarih: iso, ders: d1.kod, konu: k ? k.id : null, neden: ['bilgi', 'dikkat', 'islem', 'sure'][(i / 4) % 4], not: ['Soruyu iki kez oku.', 'Cevabı yazmadan önce yeniden bak.', 'Önce şıkları ele.', 'Benzer iki soru daha çöz.'][(i / 4) % 4], cozuldu: i > 16 ? g(i - 8) : null });
        }
      }
      D.forEach(function (d, j) { K[d.kod].slice(0, 7 - (j % 3)).forEach(function (k, n) { var cal = 3 + n * 3 + j; konular[k.id] = { d: n % 3 === 2 ? 2 : 1, b: n % 4, son: g(cal), sonraki: n < 2 && j < 2 ? b : g(cal - 9 - n * 4) }; }); });
      [38, 24, 10, 3].forEach(function (n, j) {
        var sonuc = {}; denemeBirimleri(a).forEach(function (t, q) { if (!t.soru) return; var dg = Math.round(t.soru * (.48 + .06 * j + [0, .04, -.02, .06, .02, -.04, .05][q % 7])), yn = Math.round((t.soru - dg) * .6); sonuc[t.kod] = { d: dg, y: yn, b: t.soru - dg - yn }; });
        denemeler.push({ id: 'od' + n, tarih: g(n), ad: (j + 1) + '. deneme', oturum: a.oturumlar.length > 1 ? 'tum' : a.oturumlar[0].kod, sonuc: sonuc, not: '', program: profil.program, kural: a.kural });
      });
      for (i = 1; i <= 6; i++) plan[i] = [{ ders: (IKI[i] ? IKI[i][0] : D[i % D.length]).kod, dk: lgs ? 30 : 45, bas: g(GUN) }, { ders: (IKI[i] ? IKI[i][1] : D[(i + 2) % D.length]).kod, dk: lgs ? 20 : 30, bas: g(GUN) }];
      plan[0] = [];
      var yaz = { profil: profil, gunler: gunler, testler: testler, konular: konular, yanlislar: yanlislar, denemeler: denemeler, plan: plan,
        dinlenme: { haftaGunleri: [0], tarihler: [] },
        kitaplar: [{ id: 'ok1', ad: 'Örnek soru bankası', ders: D[0].kod, birim: 'test', toplam: 60, elle: 6, eklendi: g(GUN), bitti: null }],
        notlar: [{ id: 'on1', tarih: g(6), guncel: g(6), baslik: 'Karıştırdığım iki kavram', metin: 'İkisini aynı cümlede kullanıp farkını yazdım.', ders: D[0].kod, sabit: true }],
        rozetler: { 'ilk-kayit': g(GUN - 1), 'hedef-net': g(GUN - 2), 'ilk-plan': g(GUN - 3) },
        ilkGun: { kapandi: true }, ayarlar: { bugunKarar: 1, bugunSecim: 1, bugunTumu: true } };
      return Object.keys(yaz).reduce(function (s, ad) { return s.then(function () { return V.koy(ad, yaz[ad]); }); }, Promise.resolve());
    }).then(function () { V.ic('yedekErtele', T.ekle(T.bugun(), 30)); serit(); });
  }
  function serit() {
    if (document.getElementById('ornekSerit')) return;
    var obur = [['kpss', 'KPSS'], ['yks', 'YKS'], ['lgs', 'LGS']].filter(function (x) { return x[0] !== CM.ornekKip; });
    var s = el('div', { id: 'ornekSerit', class: 'ornek-serit', role: 'region', 'aria-label': 'Örnek masa' },
      el('p', el('b', 'Örnek masa'), el('span', ' Uydurma kayıtlar; yazdıkların kaydedilmez.')),
      el('div', { class: 'ornek-dugmeler' },
        obur.map(function (x) { return el('a', { class: 'dugme sade kucuk', href: '?ornek=' + x[0], 'aria-label': x[1] + ' örneği' }, x[1], el('span', { class: 'ornek-soz' }, ' örneği')); }),
        ui.dugme('Kendi masamı kur', { tur: 'ana', sinif: 'kucuk', tikla: function () { CM.ornekCik(); } })));
    document.body.insertBefore(s, document.body.firstChild);
    var boy = function () { document.documentElement.style.setProperty('--ornek-boy', s.offsetHeight + 'px'); };
    boy(); window.addEventListener('resize', boy); if (document.fonts && document.fonts.ready) document.fonts.ready.then(boy);
  }
  CM.ornekDoldur = doldur;
})();
