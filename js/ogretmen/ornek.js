/* Masadayım · öğretmen masası · "Örnekle gez" için öğretmenin KENDİ bölümlerinin uydurma verisi (24.12). Örnek sınıf js/cekirdek/ornekveri.js'ten gelir (CM.ornek.sinif).
   Hiçbir şey kaydetmez: nesne her çağrıda bellekte yeniden kurulur. Biçim gerçek kayıtla aynıdır (js/ogretmen/kayit.js). Kişi adı, okul adı yoktur.
   CM.ornek.ogretmenEk tanımlanırsa o kullanılır. → { ek: kişi nesnesi, denemeler: [deneme] } */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  if (!CM.ui || CM.ogretmenOrnekEk) return;
  var T = CM.ui.tarih;
  /* [gün, başlangıç, bitiş, sınıf, ders] */
  var DERS = [
    [1, '08:30', '09:10', '8-A', 'Matematik'], [1, '09:20', '10:00', '8-A', 'Matematik'], [1, '11:10', '11:50', '8-B', 'Matematik'],
    [2, '09:20', '10:00', '7-C', 'Matematik'], [2, '10:20', '11:00', '8-B', 'Matematik'], [2, '13:30', '14:10', '8-A', 'Seçmeli matematik'],
    [3, '08:30', '09:10', '8-B', 'Matematik'], [3, '09:20', '10:00', '8-B', 'Matematik'], [3, '11:10', '11:50', '7-C', 'Matematik'],
    [4, '10:20', '11:00', '8-A', 'Matematik'], [4, '11:10', '11:50', '8-A', 'Matematik'], [4, '13:30', '14:10', '7-C', 'Matematik'],
    [5, '08:30', '09:10', '7-C', 'Matematik'], [5, '10:20', '11:00', '8-B', 'Matematik'], [5, '13:30', '14:10', '8-A', 'Matematik'],
    [6, '10:00', '11:30', 'Hafta sonu kursu', 'Matematik']
  ];
  var KONU = {
    '8-A': ['Çarpanlar ve katlar', 'EBOB ve EKOK', 'Üslü ifadeler', 'Üslü ifadelerde işlemler', 'Kareköklü ifadeler', 'Kareköklü ifadelerde çarpma', 'Veri analizi'],
    '8-B': ['EBOB ve EKOK', 'Üslü ifadeler', 'Üslü ifadelerde işlemler', 'Kareköklü ifadeler', 'Kareköklü ifadelerde bölme', 'Veri analizi'],
    '7-C': ['Tam sayılarla işlemler', 'Rasyonel sayılar', 'Rasyonel sayılarla işlemler', 'Cebirsel ifadeler', 'Eşitlik ve denklem'],
    'Seçmeli matematik': ['Tablo ve grafik okuma', 'Veri analizi', 'Olası durumlar'],
    'Hafta sonu kursu': ['Üslü ifadeler tekrarı', 'Kareköklü ifadeler tekrarı']
  };
  CM.ogretmenOrnekEk = function () {
    var bugun = T.bugun(), hb = T.haftaBasi(), P = [], D = [], say = {}, i, g, n, son;
    DERS.forEach(function (d, k) { P.push({ id: 'ornekders' + (k + 1), gun: d[0], bas: d[1], bit: d[2], etiket: d[3], ders: d[4], sinif: d[3] === '8-A' ? 'orneksinif' : null }); });
    /* Son iki haftanın defteri: gün başına her sınıfa bir satır; konular bugüne doğru dizilir, son satır en son ders günündedir. */
    for (i = 16; i >= 1; i--) {
      g = T.ekle(bugun, -i); n = (T.cozumle(g).getDay() + 6) % 7 + 1;
      P.forEach(function (p) { var a = p.ders === 'Matematik' ? p.etiket : p.ders; if (p.gun !== n) return; say[a] = say[a] || []; if (!say[a].some(function (x) { return x.g === g; })) say[a].push({ g: g, p: p }); });
    }
    Object.keys(say).forEach(function (a) {
      var K = KONU[a], L = say[a].slice(-(K.length - 1)), ilk = K.length - 1 - L.length;
      L.forEach(function (x, k) { D.push({ id: '', g: x.g, etiket: x.p.etiket, ders: x.p.ders, sinif: x.p.sinif, pid: x.p.id, ne: K[ilk + k], sonra: K[ilk + k + 1], hazirla: '', bitti: 1 }); });
    });
    D.sort(function (x, y) { return x.g < y.g ? -1 : x.g > y.g ? 1 : 0; }).forEach(function (x, k) { x.id = 'ornekdefter' + (k + 1); });
    son = D.filter(function (x) { return x.etiket === '8-B'; }).pop();      // bir yarım kalan ders: "sonraki derse kaydır" görünsün
    if (son) { son.bitti = 0; son.sonra = ''; }
    son = D.filter(function (x) { return x.etiket === '8-A' && x.ders === 'Matematik'; }).pop();
    if (son) son.hazirla = 'Kareköklü ifadeler çalışma kâğıdını çoğalt';
    var ek = {
      tur: 'sinif', program: P, defter: D, tatil: [],
      yarin: [{ id: 'ornekyarin1', g: T.ekle(bugun, -1), metin: '8-A çalışma kâğıdını çoğalt' }],
      sayim: [{ id: 'orneksayim1', g: T.ekle(bugun, -4), soru: 14, bekleme: 6 }, { id: 'orneksayim2', g: T.ekle(bugun, -2), soru: 11, bekleme: 7 }]
    }, kendi = null;
    try { kendi = CM.kendim && CM.kendim.ornekVeri ? CM.kendim.ornekVeri('ogretmen') : null; } catch (e) { kendi = null; }
    if (kendi && typeof kendi === 'object') Object.keys(kendi).forEach(function (k) { if (!(k in ek)) ek[k] = kendi[k]; });
    return { ek: ek, denemeler: [
      { bas: T.ekle(bugun, -34), kod: 'iki', haftalar: [{ hb: T.ekle(hb, -28), d: 1 }, { hb: T.ekle(hb, -21), d: 1 }], karar: 'degistir', not: 'İki soru uzun sürdü; tek soruya indirdim.' },
      { bas: T.ekle(bugun, -5), kod: 'bekle', haftalar: [], karar: '', not: '' }] };
  };
})();
