/* js/cekirdek/ornekveri.js · "Örnekle gez" için uydurma veri (19.12). Yalnız veli ve öğretmen sayfaları yükler.
   Hiçbir şey kaydetmez: nesneler her çağrıda bellekte yeniden kurulur ve CM.paylasim.dogrula() süzgecinden geçer
   (gerçek bir özetle aynı şema; ekran gerçek veriyle aynı kodla çizilir).
   CM.ornek.veli()  → [çocuk kartı]  (veli_ogrenciler biçimi, 3 hafta)
   CM.ornek.sinif() → [sınıf]        (ogr_siniflar biçimi, 6 öğrenci, 2 ek çalışma)
   Adlar bilerek kişi adı değildir ("Örnek öğrenci 1"). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var P = CM.paylasim, T = CM.ui.tarih;

  function toplam(g) { return g.reduce(function (a, x) { return a + (x > 0 ? x : 0); }, 0); }
  /* Ders süreleri haftanın toplamından pay edilir: örnekteki sayılar haftanın hangi günü bakılırsa bakılsın birbirini tutar. */
  function dersler(g, haric) {
    var t = toplam(g), kalan = t, D = [['Matematik', .4], ['Türkçe', .25], ['Fen Bilimleri', .35]].filter(function (d) { return !haric || haric.indexOf(d[0]) < 0; });
    var pay = D.reduce(function (a, d) { return a + d[1]; }, 0);
    return D.map(function (d, i) { var dk = i === D.length - 1 ? kalan : Math.min(kalan, Math.round(t * d[1] / pay / 5) * 5); kalan -= dk; return [d[0], dk]; }).filter(function (x) { return x[1] > 0; });
  }
  function ozet(kime, k, ad, haftaOnce, gunler, ek) {
    var hb = T.ekle(T.haftaBasi(), -7 * haftaOnce);
    // Geçmiş haftalar Pazar akşamı, bu hafta bugün hazırlanmış görünür.
    var gun = haftaOnce ? T.ekle(hb, 6) : T.bugun();
    var n = { v: 1, tip: 'ozet', kime: kime, k: k, a: ad, pr: 'lgs', ut: gun + 'T17:30Z', hb: hb, g: gunler, og: 240, hd: 100, ds: dersler(gunler),
      sr: gunler.filter(function (x) { return x > 0; }).length };
    Object.keys(ek || {}).forEach(function (a) { n[a] = ek[a]; });
    return P.dogrula(n);
  }
  // Bu haftanın günleri bugünden sonrası için boş kalır (gerçek özet de öyledir).
  function buHafta(g) { var bugunSira = (new Date().getDay() + 6) % 7; return g.map(function (x, i) { return i <= bugunSira ? x : 0; }); }

  function veli() {
    var k = 'ornekcocuk1', ad = 'Örnek öğrenci';
    var L = [
      ozet('v', k, ad, 2, [60, 0, 75, 40, 0, 90, 0], { dn: [0], ko: [['Matematik', 4, 18], ['Türkçe', 3, 14]] }),
      ozet('v', k, ad, 1, [80, 60, 0, 90, 45, 100, 0], { dn: [0], og: 265, ko: [['Matematik', 6, 18], ['Türkçe', 5, 14], ['Fen Bilimleri', 3, 16]],
        de: [[T.ekle(T.haftaBasi(), -9), 'Genel deneme', 52.5], [T.ekle(T.haftaBasi(), -2), 'Genel deneme', 56]], ts: [180, 121, 44, 15] }),
      ozet('v', k, ad, 0, buHafta([90, 70, 85, 60, 95, 80, 0]), { dn: [0], og: 375, ko: [['Matematik', 8, 18], ['Türkçe', 6, 14], ['Fen Bilimleri', 5, 16]],
        de: [[T.ekle(T.haftaBasi(), -9), 'Genel deneme', 52.5], [T.ekle(T.haftaBasi(), -2), 'Genel deneme', 56]], ts: [210, 150, 45, 15],
        gy: [['duz', 3], ['hiz', 'Matematik', 4]], il: ['ar', 'ya'], bd: ['sessiz', 'pazar'], bn: 'Cumartesi sabahı beni erken kaldırma lütfen.' })
    ];
    return [{ kimlik: k, takmaAd: ad, program: 'lgs', etiket: '', ozetler: L, not: '' }];
  }

  /* Sınıf örneği (19.12 denetim): ekranın bütün bölümleri dolu görünsün diye
     · iki ek çalışma (biri son günü geçmiş, biri bu hafta), "bitti / sürüyor / takıldı / bilgi yok" durumlarıyla,
     · bir "Görüşmek iyi olabilir" (Örnek öğrenci 4: süre düşüşü + son günü geçmiş ek çalışma), bir "Göz atın" (Örnek öğrenci 5: üç denemede düşüş),
     · bu hafta özeti bekleyen bir öğrenci (4) ve iki haftadır özeti gelmeyen bir öğrenci (6) vardır.
     Kurallar ogretmen.js'teki gerçek kurallardır; burada yalnız veri vardır. Tarihlerin hepsi hafta başına göredir:
     haftanın hangi günü bakılırsa bakılsın sayılar birbirini tutar (önceki hafta = bir önceki özetin toplamı, ders süreleri = gün toplamı). */
  function sinif() {
    var hb0 = T.haftaBasi(), OD1 = 'ornekodev1', OD2 = 'ornekodev2';
    function gun(n) { return T.ekle(hb0, n); }
    var DENEME_GUN = [gun(-16), gun(-9), gun(-2)];   // üç Cumartesi
    // [kimlik, {hafta önce: günler}, deneme netleri (eskiden yeniye; null = girmedi), zorlanılan konular, ilgi alanları, ilk özetteki "önceki hafta"]
    var ogr = [
      ['ornekogr1', { 1: [70, 60, 0, 80, 50, 90, 0], 0: [80, 70, 60, 0, 90, 85, 0] }, [null, 48, 53], ['Üslü İfadeler', 'Sözcükte Anlam'], ['ar', 'ya'], 330],
      ['ornekogr2', { 1: [40, 0, 50, 0, 60, 0, 0], 0: [45, 0, 55, 30, 0, 70, 0] }, [null, 50, 51], ['Üslü İfadeler'], ['yd'], 160],
      ['ornekogr3', { 1: [90, 80, 70, 60, 0, 100, 40], 0: [95, 85, 0, 75, 80, 110, 0] }, [null, 52, 57], [], ['ar', 'du'], 420],
      ['ornekogr4', { 4: [70, 60, 50, 0, 80, 40, 0], 3: [60, 55, 0, 65, 50, 50, 0], 2: [40, 0, 30, 0, 40, 0, 0], 1: [30, 0, 0, 45, 0, 0, 0] }, [null, 54, 55], ['Üslü İfadeler', 'Kareköklü İfadeler'], ['uy'], 310],
      ['ornekogr5', { 1: [60, 50, 55, 0, 65, 70, 0], 0: [20, 0, 0, 30, 0, 0, 0] }, [58, 54, 51], ['Kareköklü İfadeler'], ['gi', 'ya'], 290],
      ['ornekogr6', { 4: [50, 45, 0, 60, 55, 0, 0], 3: [55, 50, 40, 0, 60, 65, 0], 2: [50, 40, 0, 55, 45, 60, 0] }, [46, 47, null], ['Üslü İfadeler'], ['du'], 200]
    ];
    // Ek çalışma durumu: {öğrenci sırası: {hafta önce: [[ek çalışma, durum, bitiş günü]]}}; "takıldım" notu ayrı
    var OD = {
      0: { 1: [[OD1, 'bitti', gun(-4)]], 0: [[OD1, 'bitti', gun(-4)], [OD2, 'bitti', gun(0)]] },
      1: { 1: [[OD1, 'bitti', gun(-3)]], 0: [[OD1, 'bitti', gun(-3)], [OD2, 'surer', '']] },
      2: { 1: [[OD1, 'bitti', gun(-5)]], 0: [[OD1, 'bitti', gun(-5)], [OD2, 'bitti', gun(0)]] },
      3: { 1: [[OD1, 'surer', '']] },
      4: { 1: [[OD1, 'bitti', gun(-3)]], 0: [[OD1, 'bitti', gun(-3)], [OD2, 'surer', '']] }
    };
    var TAKILDI = { 1: { 0: [[OD2, 'Ana düşünceyi bulmakta zorlanıyorum.']] } };
    // Son özette "bir süredir bakılmayan ders" (o hafta o derse süre yazılmaz)
    var IHMAL = { 1: { 0: [['Fen Bilimleri', 9]] }, 3: { 1: [['Türkçe', 10]] }, 4: { 0: [['Türkçe', 8]] } };
    var ogrenciler = ogr.map(function (x, i) {
      var ad = 'Örnek öğrenci ' + (i + 1), L = [], haftalar = Object.keys(x[1]).map(Number).sort(function (a, b) { return b - a; }), onceki = x[5];
      haftalar.forEach(function (haftaOnce, j) {
        var g = haftaOnce ? x[1][haftaOnce] : buHafta(x[1][haftaOnce]);
        var sonGun = haftaOnce ? T.ekle(hb0, -7 * haftaOnce + 6) : T.bugun();
        var ih = (IHMAL[i] && IHMAL[i][haftaOnce]) || (j === haftalar.length - 1 ? [] : null);
        var ek = { og: onceki, dn: g[6] > 0 ? [] : [0], ko: [['Matematik', 4 + i + j, 18], ['Türkçe', 3 + j, 14]],
          ds: dersler(g, ih ? ih.map(function (d) { return d[0]; }) : []),
          de: x[2].map(function (net, n) { return net == null || DENEME_GUN[n] > sonGun ? null : [DENEME_GUN[n], 'Genel deneme', net]; }).filter(Boolean),
          ts: [120 + i * 15, 80 + i * 10, 30, 10 + i * 5], zk: x[3], il: x[4] };
        if (ih) ek.ih = ih;
        if (OD[i] && OD[i][haftaOnce]) ek.od = OD[i][haftaOnce];
        if (TAKILDI[i] && TAKILDI[i][haftaOnce]) ek.ot = TAKILDI[i][haftaOnce];
        if (i === 0 || i === 2) ek.gy = [['duz', 3]];
        L.push(ozet('o', x[0], ad, haftaOnce, g, ek));
        onceki = toplam(g);
      });
      return { kimlik: x[0], takmaAd: ad, ad: '', ozetler: L, not: '', eklenme: new Date().toISOString() };
    });
    var odevler = [
      { id: OD1, baslik: 'Üslü ifadeler tekrar testi', ders: 'lgs-matematik', dersAd: 'Matematik', konu: 'lgs-matematik.uslu-ifadeler', konuAd: 'Üslü İfadeler', tur: 'cozum', soru: 20, dk: 40, sonTarih: gun(-3), olusturma: gun(-8) + 'T09:00:00.000Z', kod: '' },
      { id: OD2, baslik: 'Paragraf: ana düşünce', ders: 'lgs-turkce', dersAd: 'Türkçe', konu: 'lgs-turkce.paragrafta-konu-ana-fikir-ve-yardimci', konuAd: 'Paragrafta Konu, Ana Fikir ve Yardımcı Fikirler', tur: 'paragraf', soru: 15, dk: 30, kitapAd: 'Sınıftaki soru bankası', aralik: '12–14', birim: 'test', sonTarih: gun(6), olusturma: gun(-2) + 'T09:00:00.000Z', kod: '' }
    ];
    var s = { id: 'orneksinif', ad: 'Örnek sınıf (8-A)', program: 'lgs', ogretmen: '', olusturma: new Date().toISOString(), ogrenciler: ogrenciler, odevler: odevler };
    // Bağlantı kodu gerçek ek çalışmayla aynı yoldan üretilir ("Bağlantı ve karekod" penceresi örnekte de çalışsın diye).
    odevler.forEach(function (od) {
      try {
        P.kodla(P.odevUret({ id: od.id, ogretmen: '', sinif: '', baslik: P.odevCumle(od, { ders: od.dersAd, konu: od.konuAd }), tur: od.tur, pr: s.program, ders: od.ders, konu: od.konu, soru: od.soru, dk: od.dk, sonTarih: od.sonTarih, kitapAd: od.kitapAd, aralik: od.aralik, birim: od.birim }))
          .then(function (kod) { od.kod = kod; }, function () { /* kodsuz kalır */ });
      } catch (e) { /* kodsuz kalır */ }
    });
    return [s];
  }

  CM.ornek = { veli: veli, sinif: sinif };
})();
