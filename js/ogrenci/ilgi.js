/* Kahyon Çalışma Masası · "Kendini tanı" ilgi envanteri (veri ve hesap; ekran js/ogrenci/guclu.js içinde).
   Yaklaşım: RIASEC / Holland altı ilgi alanı. Kaynak notu: ABD Çalışma Bakanlığı'nın O*NET Mini Interest Profiler'ı
   (kamu malı, 30 madde, alan başına 5) yaklaşımından esinlenilmiştir. Madde metinleri bu uygulama için, yaşa uygun ve sade
   Türkçeyle YENİDEN YAZILMIŞTIR; resmî bir ölçek ya da O*NET çevirisi değildir. Bir test değil, kendini tanıma aracıdır.
   Sonuç puan değildir: "en çok ilgi duyulan 2–3 alan". Kayıt: ilgi = {t:'YYYY-AA-GG', c:'30 hane (0|1|2)', a:['ar','ya',…]}; yalnız bu cihazda.
   Dış istek yok; çevrimdışı çalışır. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};

  /* Madde, alan kodu: uy = yapmak-uygulamak · ar = araştırmak · ya = yaratmak · yd = insanlara yardım · gi = girişim-yönetim · du = düzen-planlama */
  var HAM = {
    uy: ['Bozuk bir eşyayı tamir etmek', 'Ahşaptan ya da kartondan bir şey yapıp birleştirmek', 'Bahçede, tarlada ya da hayvanlarla çalışmak', 'Bir makinenin nasıl çalıştığını inceleyip anlamak', 'Açık havada, elle yapılan bir işte çalışmak'],
    ar: ['Merak ettiğin bir şeyi deneyle sınamak', 'Gökyüzünü, uzayı ya da gezegenleri incelemek', 'Canlıların vücudunun nasıl çalıştığını öğrenmek', 'Bir sorunun nedenini adım adım araştırmak', 'Yeni bir yöntemin ya da ilacın nasıl bulunduğunu merak etmek'],
    ya: ['Resim ya da çizim yapmak', 'Hikâye, şiir ya da yazı yazmak', 'Bir müzik aleti çalmak ya da şarkı yazmak', 'Afiş, giysi ya da oda gibi bir şeyin tasarımını yapmak', 'Fotoğraf ya da video çekip düzenlemek'],
    yd: ['Birine bir konuyu anlatıp öğretmek', 'Sıkıntılı bir arkadaşını dinleyip destek olmak', 'Hasta ya da yaşlı birine yardım etmek', 'Küçük çocuklarla oyun oynamak ya da onlara bir şey öğretmek', 'Topluma yararlı bir etkinlikte gönüllü olmak'],
    gi: ['Bir grubu yönetmek, görev paylaştırmak', 'Bir şey satmak ya da birini bir fikre ikna etmek', 'Kendi küçük işini kurmayı hayal etmek', 'Bir etkinlik ya da kampanya düzenlemek', 'Bir toplantıda ya da sınıfta bir öneriyi savunmak'],
    du: ['Dosyaları, listeleri ya da defterleri düzenli tutmak', 'Tablo ya da hesap çizelgesi hazırlamak', 'Bir yazıdaki hataları bulup düzeltmek', 'Bir iş için adım adım plan ve takvim yapmak', 'Kayıtları eksiksiz tutmak (örneğin harcama ya da stok listesi)']
  };
  var KODLAR = ['uy', 'ar', 'ya', 'yd', 'gi', 'du'];
  /* Alanlar sırayla dönsün: art arda aynı alandan madde gelmez. */
  var MADDELER = [];
  (function () { var i, k; for (i = 0; i < 5; i++) for (k = 0; k < KODLAR.length; k++) MADDELER.push({ alan: KODLAR[k], metin: HAM[KODLAR[k]][i] }); })();

  var CEVAP = [{ d: 2, ad: 'Hoşlanırım' }, { d: 1, ad: 'Emin değilim' }, { d: 0, ad: 'Hoşlanmam' }];

  /* cevaplar: 30 elemanlı dizi (0|1|2) → {a: en çok ilgi duyulan 2–3 alan kodu | [] (belirgin ilgi çıkmadıysa)}.
     Kural: alan toplamı 0–10 (Hoşlanırım 2 · Emin değilim 1 · Hoşlanmam 0). Bir alan girmek için toplamı en az 4 olmalı VE en az iki maddede "Hoşlanırım" denmiş olmalı
     ("Emin değilim"ler tek başına ilgi sayılmaz). Alanlar arasında ayırt edici fark yoksa (en yüksek ile en düşük arası 3'ten az) belirgin ilgi çıkmaz.
     En çok 3 alan; üçüncü ve dördüncü eşitse eşit olanlar listeye alınmaz (sıra kod sırasına göre verilmez). Zorla sonuç üretilmez. */
  function hesapla(cevaplar) {
    var top = {}, hos = {}, sira, i;
    KODLAR.forEach(function (k) { top[k] = 0; hos[k] = 0; });
    MADDELER.forEach(function (m, i) { var c = cevaplar[i]; top[m.alan] += (c === 2 ? 2 : c === 1 ? 1 : 0); if (c === 2) hos[m.alan]++; });
    var yuksek = Math.max.apply(null, KODLAR.map(function (k) { return top[k]; })), dusuk = Math.min.apply(null, KODLAR.map(function (k) { return top[k]; }));
    if (yuksek - dusuk < 3) return { a: [] };
    sira = KODLAR.slice().sort(function (x, y) { return top[y] - top[x] || KODLAR.indexOf(x) - KODLAR.indexOf(y); });
    var a = sira.filter(function (k, i) { return top[k] >= 4 && hos[k] >= 2 && (i < 2 || top[sira[1]] - top[k] <= 1); });
    if (a.length > 3) { var e = top[a[2]]; a = a.filter(function (k, i) { return i < 2 || top[k] !== e; }); }
    return { a: a.slice(0, 3) };
  }

  function oku() { var x = CM.veri && CM.veri.al ? CM.veri.al('ilgi', null) : null; return x && typeof x === 'object' && Array.isArray(x.a) ? x : null; }
  function kaydet(cevaplar, bugun) {
    var r = hesapla(cevaplar);
    return CM.veri.koy('ilgi', { t: bugun, c: cevaplar.join(''), a: r.a });
  }
  function sil() { return CM.veri.koy('ilgi', undefined); }

  /* ---- Türkiye'deki gerçek seçeneklere genel bağlama (uydurma ayrıntı yok; resmî kaynağa gönderir) ---- */
  var LISE = {
    uy: 'Mesleki ve teknik Anadolu liselerinin makine, elektrik-elektronik, tarım ve yapı gibi alanları.',
    ar: 'Fen liseleri ve fen ağırlıklı Anadolu liseleri; mesleki ve teknik Anadolu liselerinde bilişim teknolojileri alanı.',
    ya: 'Güzel sanatlar liseleri; mesleki ve teknik Anadolu liselerinde grafik, fotoğraf ve moda tasarımı gibi alanlar.',
    yd: 'Sosyal bilimler liseleri ve Anadolu liseleri; mesleki ve teknik Anadolu liselerinde çocuk gelişimi ve sağlık hizmetleri alanları.',
    gi: 'Anadolu liseleri; mesleki ve teknik Anadolu liselerinde pazarlama, turizm ve muhasebe gibi alanlar.',
    du: 'Anadolu liseleri; mesleki ve teknik Anadolu liselerinde muhasebe ve finansman, büro yönetimi ve bilişim alanları.'
  };
  var YKS = {
    uy: 'Mühendislik, teknik ve uygulamalı bilimler alanları.',
    ar: 'Fen, matematik, sağlık ve bilişim alanları.',
    ya: 'Güzel sanatlar, mimarlık, tasarım ve iletişim alanları.',
    yd: 'Eğitim, sağlık, psikoloji ve sosyal hizmet alanları.',
    gi: 'İşletme, iktisat ve yönetim alanları.',
    du: 'İktisat, maliye, bankacılık ve bilgi-belge yönetimi alanları.'
  };
  var KAMU = {
    uy: 'Teknik, bakım-onarım ve saha görevleri.',
    ar: 'Araştırma, laboratuvar, bilişim ve analiz görevleri.',
    ya: 'Tasarım, yayın, iletişim ve kültür-sanat görevleri.',
    yd: 'Eğitim, sağlık, sosyal hizmet ve halkla birebir çalışılan görevler.',
    gi: 'Yönetim, halkla ilişkiler ve organizasyon görevleri.',
    du: 'Büro, muhasebe, kayıt ve mali işler görevleri.'
  };
  /* programdan grup: lgs → lise · yks → yks · kpss/ags/ales/dgs/yds → kamu · diğer (msu, seçilmemiş) → diger */
  function grup(program) {
    var p = String(program || '');
    if (p === 'lgs') return 'lise';
    if (p === 'yks') return 'yks';
    if (/^(kpss|ags|ales|dgs|yds)/.test(p)) return 'kamu';
    return 'diger';
  }
  /* yonlendirme(program, alanKodlari) → {grup, baslik, satirlar:[{alan, metin}], not, baglanti:{ad, adres|ekran}|null} | null */
  function yonlendirme(program, alanlar) {
    var g = grup(program), T = { lise: LISE, yks: YKS, kamu: KAMU }[g];
    if (!T || !alanlar || !alanlar.length) return null;
    var ad = function (k) { return (CM.paylasim && CM.paylasim.ILGI ? CM.paylasim.ILGI.filter(function (x) { return x.kod === k; })[0] : { ad: k }).ad; };
    var satirlar = alanlar.map(function (k) { return { alan: ad(k), metin: T[k] }; });
    if (g === 'lise') return { grup: g, baslik: 'Bu ilgilere yakın olabilecek lise türleri', satirlar: satirlar,
      not: 'Mesleki ve teknik Anadolu liseleri ilgine uyan alanlarda değerli bir yoldur.', ayrinti: '“Notu düşük olanların gittiği yer” değildir. Alan adları ve kontenjanlar her yıl değişebilir; güncel bilgi için MEB’in resmî sayfasına bak ve rehber öğretmeninle konuş.',
      baglanti: { ad: 'MEB resmî sayfası', adres: 'https://www.meb.gov.tr' } };
    if (g === 'yks') return { grup: g, baslik: 'Bu ilgilere yakın olabilecek üniversite alanları', satirlar: satirlar,
      not: 'Bu bir bölüm önerisi değildir.', ayrinti: 'Bölüm seçimi puanına, ilgine ve hayatına göre değişir. Bölümleri ve programları YÖK Atlas’tan inceleyebilirsin.',
      baglanti: { ad: 'YÖK Atlas', adres: 'https://yokatlas.yok.gov.tr' } };
    return { grup: g, baslik: 'Bu ilgilere yakın olabilecek kamu görev alanları', satirlar: satirlar,
      not: 'Bunlar genel alanlardır; bir ilan için “uygunsun” demez. Son karar için her zaman resmî ilanı oku.',
      baglanti: { ad: 'Kamu ilanları ekranına git', ekran: 'ilan' } };
  }

  CM.ilgi = { MADDELER: MADDELER, CEVAP: CEVAP, KODLAR: KODLAR, hesapla: hesapla, sonuc: oku, kaydet: kaydet, sil: sil, yonlendirme: yonlendirme, grup: grup };
})();
