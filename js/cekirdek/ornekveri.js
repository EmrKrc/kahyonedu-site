/* js/cekirdek/ornekveri.js · "Örnekle gez" için uydurma veri (19.12). Yalnız veli ve öğretmen sayfaları yükler.
   Hiçbir şey kaydetmez: nesneler her çağrıda bellekte yeniden kurulur ve CM.paylasim.dogrula() süzgecinden geçer
   (gerçek bir özetle aynı şema; ekran gerçek veriyle aynı kodla çizilir).
   CM.ornek.veli()  → [çocuk kartı]  (veli_ogrenciler biçimi, 3 hafta)
   CM.ornek.sinif() → [sınıf]        (ogr_siniflar biçimi, 6 öğrenci)
   Adlar bilerek kişi adı değildir ("Örnek öğrenci 1"). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var P = CM.paylasim, T = CM.ui.tarih;

  function ozet(kime, k, ad, haftaOnce, gunler, ek) {
    var hb = T.ekle(T.haftaBasi(), -7 * haftaOnce);
    // Geçmiş haftalar Pazar akşamı, bu hafta bugün hazırlanmış görünür.
    var gun = haftaOnce ? T.ekle(hb, 6) : T.bugun();
    var n = { v: 1, tip: 'ozet', kime: kime, k: k, a: ad, pr: 'lgs', ut: gun + 'T17:30Z', hb: hb, g: gunler, og: 600, hd: 100,
      sr: gunler.filter(function (x) { return x > 0; }).length };
    Object.keys(ek || {}).forEach(function (a) { n[a] = ek[a]; });
    return P.dogrula(n);
  }
  // Bu haftanın günleri bugünden sonrası için boş kalır (gerçek özet de öyledir).
  function buHafta(g) { var bugunSira = (new Date().getDay() + 6) % 7; return g.map(function (x, i) { return i <= bugunSira ? x : 0; }); }

  function veli() {
    var k = 'ornekcocuk1', ad = 'Örnek öğrenci';
    var L = [
      ozet('v', k, ad, 2, [60, 0, 75, 40, 0, 90, 0], { dn: [6], ds: [['Matematik', 110], ['Türkçe', 85], ['Fen Bilimleri', 70]], ko: [['Matematik', 4, 18], ['Türkçe', 3, 14]] }),
      ozet('v', k, ad, 1, [80, 60, 0, 90, 45, 100, 0], { dn: [6], ds: [['Matematik', 150], ['Türkçe', 95], ['Fen Bilimleri', 130]], ko: [['Matematik', 6, 18], ['Türkçe', 5, 14], ['Fen Bilimleri', 3, 16]],
        de: [[T.ekle(T.haftaBasi(), -9), 'Genel deneme', 52.5], [T.ekle(T.haftaBasi(), -2), 'Genel deneme', 56]], ts: [180, 121, 44, 15] }),
      ozet('v', k, ad, 0, buHafta([90, 70, 85, 60, 95, 80, 0]), { dn: [6], ds: [['Matematik', 140], ['Türkçe', 90], ['Fen Bilimleri', 120]], ko: [['Matematik', 8, 18], ['Türkçe', 6, 14], ['Fen Bilimleri', 5, 16]],
        de: [[T.ekle(T.haftaBasi(), -9), 'Genel deneme', 52.5], [T.ekle(T.haftaBasi(), -2), 'Genel deneme', 56]], ts: [210, 150, 45, 15],
        gy: [['duz', 3], ['hiz', 'Matematik', 4]], il: ['ar', 'ya'], bd: ['sessiz', 'pazar'], bn: 'Cumartesi sabahı beni erken kaldırma lütfen.' })
    ];
    return [{ kimlik: k, takmaAd: ad, program: 'lgs', etiket: '', ozetler: L, not: '' }];
  }

  function sinif() {
    var ogr = [
      ['ornekogr1', [[70, 60, 0, 80, 50, 90, 0], [80, 70, 60, 0, 90, 85, 0]], ['Üslü İfadeler', 'Sözcükte Anlam']],
      ['ornekogr2', [[40, 0, 50, 0, 60, 0, 0], [45, 0, 55, 30, 0, 70, 0]], ['Üslü İfadeler']],
      ['ornekogr3', [[90, 80, 70, 60, 0, 100, 40], [95, 85, 0, 75, 80, 110, 0]], []],
      ['ornekogr4', [[30, 0, 0, 45, 0, 0, 0], null], ['Üslü İfadeler', 'Kareköklü İfadeler']],
      ['ornekogr5', [[60, 50, 55, 0, 65, 70, 0], [0, 20, 0, 0, 30, 0, 0]], ['Kareköklü İfadeler']],
      ['ornekogr6', [[50, 45, 0, 60, 55, 0, 0], [55, 50, 40, 0, 60, 65, 0]], ['Üslü İfadeler']]
    ];
    var ogrenciler = ogr.map(function (x, i) {
      var ad = 'Örnek öğrenci ' + (i + 1), L = [];
      [1, 0].forEach(function (haftaOnce, j) {
        var g = x[1][j];
        if (!g) return;
        L.push(ozet('o', x[0], ad, haftaOnce, haftaOnce ? g : buHafta(g), {
          ds: [['Matematik', 120 + i * 10], ['Türkçe', 80], ['Fen Bilimleri', 60 + i * 5]], ko: [['Matematik', 4 + i + j, 18], ['Türkçe', 3 + j, 14]],
          de: [[T.ekle(T.haftaBasi(), -9), 'Genel deneme', 48 + i * 2], [T.ekle(T.haftaBasi(), -2), 'Genel deneme', 50 + i * 2 + (i % 2 ? -1 : 3)]],
          ts: [120 + i * 15, 80 + i * 10, 30, 10 + i * 5], zk: x[2] }));
      });
      return { kimlik: x[0], takmaAd: ad, ad: '', ozetler: L, not: '', eklenme: new Date().toISOString() };
    });
    return [{ id: 'orneksinif', ad: 'Örnek sınıf (8-A)', program: 'lgs', ogretmen: '', olusturma: new Date().toISOString(), ogrenciler: ogrenciler, odevler: [] }];
  }

  CM.ornek = { veli: veli, sinif: sinif };
})();
