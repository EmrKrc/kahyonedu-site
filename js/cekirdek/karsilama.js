/* Kahyon Çalışma Masası · karşılama sayfası (css/karsilama.css ile birlikte).
   İlk ziyarette açılış sahnesinden ÖNCE gösterilir; "Hakkında" bağlantısıyla istenen zaman yeniden açılır.
   Yalnız bugün kodda var olan özellikler yazılır; gelecek için söz verilmez (19.12: "Planlandı" maddeleri kaldırıldı).
   Kayıt gerekmez; görüldü bilgisi cihazda (CM.veri.hizli) tutulur. Karekod yerel üretilir (CM.qr).
   Panelden yayınlanan kısa içerik (duyuru şeridi, ana cümle, görsel bandı) varsa CM.icerik'in son kopyasından gelir; yoksa sayfanın kendi metni kalır.
   CM.karsilama.ac({anahtar, rol, son}) → Promise (kapanınca çözülür) · CM.karsilama.ICERIK (nasil.js kısa özet için). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  /* Okul içeriğinin kendi adresi var: okul/ (23.12). Eski ?tanitim=yonetici bağlantısı oraya götürür.
     CM.rol.yonleniyor: kabuk bunu görünce tanıtımı çizmez, cihaza ve oturuma hiçbir işaret yazmaz (rol yönlendirmesiyle aynı kalıp: js/cekirdek/rol.js). */
  try { if (/[?&]tanitim=yonetici(?:&|$)/.test(window.location.search || '')) { if (CM.rol) CM.rol.yonleniyor = true; window.location.replace((CM.KOK || './') + 'okul/'); } } catch (e) { if (CM.rol) CM.rol.yonleniyor = false; }
  /* Panelden değişebilen görünen yazılar: M('anahtar', 'sayfadaki metin'). Panelde yazılmış bir metin YALNIZ sayfadaki metnin özeti kayıtlıyla aynıysa kullanılır
     (sayfanın kendi metni değişmişse eski özel metin basılmaz); sunucu kapalıysa ya da kayıt yoksa sayfadaki metin aynen kalır. Anahtarlar katalog_uret.py ile kataloğa alınır. */
  function M(k, t) { try { return CM.icerik && CM.icerik.m ? CM.icerik.m(k, t) : t; } catch (e) { return t; } }

  var ANA = 'Sınava hazırlananlar için çalışma masası: bugün ne çalışacağını gösterir; konu, test ve denemelerini tek yerde tutar.';

  /* Sınav grupları: uygulamadaki gerçek listeye göre (veri/sinavlar.json programları). Tarih yazılmaz; tarihler uygulamada ÖSYM ve MEB takviminden gelir. */
  var SINAVLAR = [
    { ad: 'KPSS', alt: 'Lisans · Ön lisans · Ortaöğretim · A grubu', m: 'Genel Yetenek–Genel Kültür konuları; A grubunda branşına göre. Kamu ilanlarını profiline göre süzer.' },
    { ad: 'YKS', alt: 'TYT · AYT · YDT', m: 'Sayısal, Eşit Ağırlık, Sözel ve Dil alanlarına göre konu listeleri. Dört yanlış bir doğruyu götürür.' },
    { ad: 'LGS', alt: '8. sınıf', m: 'Altı dersin konu listesi. Üç yanlış bir doğruyu götürür; net buna göre hesaplanır.' },
    { ad: 'ALES', alt: 'ALES/1 · ALES/2 · ALES/3', m: 'Konu listeleri ve yaklaşan ALES döneminin tarihine geri sayım.' },
    { ad: 'DGS', alt: 'Dikey Geçiş Sınavı', m: 'Konu listeleri ve sınav tarihine geri sayım.' },
    { ad: 'YDS', alt: 'YDS · e-YDS', m: 'Yanlış doğruyu götürmez; net buna göre hesaplanır. İki sınavın tarihi takvimde.' },
    { ad: 'AGS', alt: 'MEB-AGS · AGS-ÖABT', m: 'Branşına göre konu listeleri; iki sınavın tarihi de takvimde.' },
    { ad: 'MSÜ', alt: 'Millî Savunma Üniversitesi', m: 'Askerî öğrenci aday belirleme sınavı için konu listeleri ve geri sayım.' }
  ];

  /* Sekiz sınavın tek satırlık sırası (kahraman, paylaşım görseli ve sosyal medya ile aynı). Adlar SINAVLAR'dan gelir; listeye eklenen sınav sona yazılır. */
  var SINAV_SIRA = ['KPSS', 'YKS', 'LGS', 'ALES', 'DGS', 'YDS', 'AGS', 'MSÜ'];
  function sinavAdlari() {
    var adlar = SINAVLAR.map(function (x) { return x.ad; });
    return SINAV_SIRA.filter(function (a) { return adlar.indexOf(a) >= 0; }).concat(adlar.filter(function (a) { return SINAV_SIRA.indexOf(a) < 0; }));
  }

  /* Örnek ilk iş (kapı 276, ana sayfadaki denetme bölümü). Kaynak: her sınavın çalışma programı sayfasındaki "Örnek haftalık plan" tablosunun İLK günü
     (Pazartesi satırı), sırasıyla ders ve dakika. Bu tablo o sayfaların ikinci kopyasıdır; ikisi ayrışırsa kapı denemesi (kapi_276/w276_dene.js) kırmızı olur.
     Haftanın gününe bağlanmaz. ornek: "Önce örnek masaya bak" bağlantısının açtığı örnek masa; üç örnek masa var: kpss, yks, lgs (js/cekirdek/ornekkip.js).
     Öbür beş sınav en yakın örneği, etiketiyle açar. ek: düğmenin altındaki ilk satır. KPSS'de düzey; 18 yaşından küçüklerin de girdiği üç sınavda (YKS, LGS, MSÜ)
     kullanım koşullarının sözü, aynı sözcüklerle ve aynı koşulla (kullanim/index.html: "18 yaşından küçüksen masayı velinle birlikte kullanmanı … isteriz"). */
  var VELI_EK = '18 yaşından küçüksen masayı velinle birlikte kullanmanı isteriz.';
  var ORNEK_ILK = {
    kpss: { is: [['Matematik', 45], ['Türkçe', 30]], ornek: 'kpss', ek: 'Düzeyini (Lisans, Ön lisans, Ortaöğretim, A grubu) kurulumda seçersin.' },
    yks: { is: [['Temel Matematik', 45], ['Türkçe (paragraf)', 30]], ornek: 'yks', ek: VELI_EK },
    lgs: { is: [['Matematik', 40], ['Türkçe', 30]], ornek: 'lgs', ek: VELI_EK },
    ales: { is: [['Sayısal', 45], ['Sözel', 30]], ornek: 'kpss' },
    dgs: { is: [['Sayısal', 45], ['Sözel', 30]], ornek: 'kpss' },
    yds: { is: [['Okuduğunu anlama', 40], ['Sözcük bilgisi', 20]], ornek: 'kpss' },
    ags: { is: [['Eğitim bilimleri', 45], ['Sözel yetenek', 30]], ornek: 'kpss' },
    msu: { is: [['Temel Matematik', 45], ['Türkçe', 30]], ornek: 'yks', ek: VELI_EK }
  };
  var ORNEK_VAKIT = [15, 30, 60];
  /* Kural: seçilen vakit, planın ilk günündeki derslere sırayla dağıtılır; hiçbir derse plandaki süresinden fazlası verilmez; 15 dakikadan kısa artık yazılmaz.
     Yan etkisizdir: hiçbir şey saklamaz, hiçbir yere istek göndermez. */
  function ornekIs(kod, dk) {
    var p = ORNEK_ILK.hasOwnProperty(kod) ? ORNEK_ILK[kod] : null, kalan = dk, L = [];
    if (!p || ORNEK_VAKIT.indexOf(dk) < 0) return L;
    p.is.forEach(function (x) {
      var s = Math.min(x[1], kalan);
      if (s < 15) return;
      L.push({ ad: x[0], dk: s });
      kalan -= s;
    });
    return L;
  }

  /* Masanın gerçek ekran görselleri: TEK TABLO (dosya adı ve ölçü yalnız burada durur; ana sayfadaki şerit ve Öğrenci sayfasındaki telefon buradan okur).
     Görseller önbellek listesinde (sw.js) YOKTUR ve ilk açılışta inmez: <img loading="lazy"> ile, yalnız görünecek olan (seçili temanınki) gerektiğinde yüklenir.
     Bütün görseller aynı ölçüdedir (telefon ekranı): <img> ölçüsü en × boy (390 × 844 CSS pikseli); dosyalar "kat" kat çekilir (2 kat: 780 × 1688 piksel).
     Her ekranın iki dosyası vardır: [açık tema, koyu tema].
     Sınava göre ayrı takım konabilir (kpss, yks, lgs): yeni takım "sinav" altına aynı beş ekranla yazılır, dosyaları img/tur/ altına konur.
     Bir sınavın takımı yoksa ya da beş ekranı tam değilse KPSS takımı görünür ve şeridin notu bunu söyler ("… örnektir (KPSS)").
     Yayından önce görseller son sürümden yeniden çekilir; dosya adı ya da ölçü değişirse yalnız bu tablo değişir. */
  var EKRAN_GORSEL = {
    yol: 'img/tur/', en: 390, boy: 844, kat: 2, varsayilan: 'kpss',
    ekranlar: ['deneme', 'plan', 'konu', 'odak', 'paylas'],
    sinav: {
      kpss: { ad: 'KPSS', deneme: ['deneme.webp', 'deneme-koyu.webp'], plan: ['plan.webp', 'plan-koyu.webp'], konu: ['konu.webp', 'konu-koyu.webp'], odak: ['odak.webp', 'odak-koyu.webp'], paylas: ['paylas.webp', 'paylas-koyu.webp'] },
      yks: { ad: 'YKS', deneme: ['yks-deneme.webp', 'yks-deneme-koyu.webp'], plan: ['yks-plan.webp', 'yks-plan-koyu.webp'], konu: ['yks-konu.webp', 'yks-konu-koyu.webp'], odak: ['odak.webp', 'odak-koyu.webp'], paylas: ['paylas.webp', 'paylas-koyu.webp'] },
      lgs: { ad: 'LGS', deneme: ['lgs-deneme.webp', 'lgs-deneme-koyu.webp'], plan: ['lgs-plan.webp', 'lgs-plan-koyu.webp'], konu: ['lgs-konu.webp', 'lgs-konu-koyu.webp'], odak: ['lgs-odak.webp', 'lgs-odak-koyu.webp'], paylas: ['lgs-paylas.webp', 'lgs-paylas-koyu.webp'] }
    },
    /* Veli ve Öğretmen sekmesindeki tur (23.12): örnek masadan, uygulamanın alt çubuğundaki dört ekran ve sıra. Dosya adı: <rol>-<ekran>[-koyu].webp */
    rol: { veli: ['bugun', 'cocugum', 'kendim', 'defterim'], ogretmen: ['bugun', 'siniflar', 'defter', 'kendim'] }
  };
  /* Verilen sınav kodu için hangi takımın görüneceği: kendi takımı tamsa o; değilse o sınavın örnek masasının takımı (ALES → KPSS, MSÜ → YKS); o da yoksa KPSS. */
  function gorselTakim(kod) {
    var S = EKRAN_GORSEL.sinav;
    function tam(k) { return !!k && S.hasOwnProperty(k) && EKRAN_GORSEL.ekranlar.every(function (r) { return Array.isArray(S[k][r]) && S[k][r].length === 2; }); }
    if (tam(kod)) return kod;
    var o = kod && ORNEK_ILK.hasOwnProperty(kod) ? ORNEK_ILK[kod].ornek : null;
    return tam(o) ? o : EKRAN_GORSEL.varsayilan;
  }
  function gorselYol(takim, ekran, koyu) { return (CM.KOK || '') + EKRAN_GORSEL.yol + EKRAN_GORSEL.sinav[takim][ekran][koyu ? 1 : 0]; }
  function rolGorselYol(rol, ekran, koyu) { return (CM.KOK || '') + EKRAN_GORSEL.yol + rol + '-' + ekran + (koyu ? '-koyu' : '') + '.webp'; }

  /* Mağaza cümlesi (2 Ocak 2027: iPhone ve iPad App Store'da; Android Google Play'e çıkana kadar ana ekrana ekler). Sitede her yerde aynı cümle. */
  var MAGAZA = 'Masadayım iPhone ve iPad’de App Store’dan indirilir. Android’de kahyonmasa.com.tr’yi aç, ana ekranına ekle. Bilgisayarda siteden açılır.';
  var MAGAZA_KISA = MAGAZA;

  /* "Telefonuna ekle": cihaza göre üç adım. Tanıtım ana sayfası ve "Nasıl kullanılır?" (nasil/#yukle) aynı listeyi çizer (CM.karsilama.yukleCiz). */
  var YUKLE = {
    cihazlar: [
      { kod: 'android', ad: 'Android', alt: 'Chrome ile', adim: [
        ['Sağ üstteki üç noktaya dokun', 'Chrome’da adres çubuğunun yanındaki ⋮ düğmesi.'],
        ['“Ana ekrana ekle”yi seç', 'Bazı telefonlarda “Uygulamayı yükle” yazar.'],
        ['“Yükle”ye bas', 'Mor M simgesi ana ekranına gelir; dokununca masa tam ekran açılır.']
      ], not: 'Samsung Internet’te: alttaki üç çizgi › “Sayfayı şuraya ekle” › “Ana ekran”. Menü adları telefona göre biraz değişebilir.' },
      { kod: 'ios', ad: 'iPhone ve iPad', kisa: 'iPhone', alt: 'App Store’dan', magaza: 1, adim: [
        ['App Store’da Masadayım’ı aç', 'Aşağıdaki düğme doğrudan oraya götürür.'],
        ['“Al”a bas', 'Ücretsiz ve reklamsız; hesap da istemez.'],
        ['Mor M simgesine dokun', 'İlk açılışta kimin kullanacağını sorar.']
      ], not: 'Daha önce tarayıcıda kayıt girdiysen: önce Ayarlar’dan “Yedek al”, uygulamada Ayarlar’dan “Yedekten geri yükle”.' },
      { kod: 'pc', ad: 'Bilgisayar', alt: 'Chrome ya da Edge ile', adim: [
        ['Adres çubuğundaki yükle simgesine tıkla', 'Adres çubuğunun sağ ucunda durur.'],
        ['“Yükle”ye bas', 'Tarayıcı küçük bir pencereyle sorar.'],
        ['Masa kendi penceresinde açılır', 'Bilgisayarındaki uygulamalar arasında “Masadayım” adıyla durur.']
      ], not: 'Firefox’ta bu simge yok; sayfayı yer imlerine ekle (Ctrl + D).' }
    ],
    guven: [
      'Dosya inmez. Hesap ve ödeme istemez.',
      '“Bilinmeyen kaynak” izni gerekmez.',
      'Eklerken kamera, konum ya da rehber izni istemez.'
    ],
    /* Tek uygulama (22.12): veli ve öğretmen de aynı Masadayım'ı ekler; rol ilk açılışta sorulur. */
    tek: 'Tek uygulama, herkes için: öğrenci, veli ve öğretmen aynı Masadayım’ı ekler. İlk açılışta kimin kullanacağını sorar.',
    /* Kaldırma uyarısı cihaza göre: bu cihazdaki öğrenci, veli ve öğretmen kayıtları aynı yerde durur. */
    kaldir: {
      android: 'İstemezsen simgeye basılı tutup kaldırırsın. Kaldırırken “site verilerini de sil” gibi bir seçenek çıkarsa işaretleme: bu cihazdaki öğrenci, veli ve öğretmen kayıtları aynı yerde durur, hepsi birlikte silinir. Önce herkes kendi yedeğini alsın: öğrenci masasında Ayarlar’dan, veli ve öğretmen masasında “Ayarlar ve yedek”ten.',
      pc: 'İstemezsen kaldırırsın. Kaldırırken “verileri de sil” gibi bir seçenek çıkarsa işaretleme: bu cihazdaki öğrenci, veli ve öğretmen kayıtları aynı yerde durur, hepsi birlikte silinir. Önce herkes kendi yedeğini alsın: öğrenci masasında Ayarlar’dan, veli ve öğretmen masasında “Ayarlar ve yedek”ten.',
      ios: 'Uygulamayı silmek bu cihazdaki öğrenci, veli ve öğretmen kayıtlarını da silebilir. Önce herkes kendi yedeğini alsın: öğrenci masasında Ayarlar’dan, veli ve öğretmen masasında “Ayarlar ve yedek”ten.'
    },
    simge: 'Telefonun “uygulama simgesi güncellensin mi?” diye sorarsa onaylayabilirsin; iPhone ve iPad’de eski simge kalabilir. Uygulamayı silme; kayıtların gidebilir.',
    adres: 'Tek adres kahyonmasa.com.tr. Biri sana dosya gönderirse yükleme.'
  };

  /* Her sınavda masanın yaptıkları (hepsi uygulamada var). */
  var HER_SINAV = [
    { b: 'Konu listesi ve tekrar', m: 'Çalıştığın konuları işaretlersin; tekrar günleri kendiliğinden önüne gelir.' },
    { b: 'Test ve deneme', m: 'Doğru, yanlış, boşunu yazarsın; net, sınavın kendi kuralıyla hesaplanır. Yanlışlarının nedenini işaretlersin.' },
    { b: 'Bugün senin dersin', m: 'Uzun süredir bakmadığın ders öne çıkar. Vaktin kısıtlıysa vaktine göre öneri alırsın.' },
    { b: 'Güçlü yanların', m: 'Kayıtlarından çıkan olumlu cümleleri kanıtlarıyla görürsün. İstersen “Kendini tanı” ile ilgi alanlarını keşfedersin.' },
    { b: 'Sınav haftası ve uyku', m: 'Sınava yaklaşırken sade öneriler, isteğe bağlı kaygı notu ve sınav sabahı listesi. Sınava kalan gün hep görünür.' },
    { b: 'Süre, hedef ve hatırlatma', m: 'Çalışma süreni, hedef netini ve haftalık planını tutarsın; takvimine hatırlatma ekleyebilirsin.' }
  ];

  /* Ana sayfa (kapı 276, KESIN.md): iki akış, "Kimin için?" satırları, "Kayıt nerede durur, kim görür?" satırları. Öğrenciye "sen"; veli, öğretmen ve okula "siz".
     Gizlilik sözleri koddan ileri gitmez: her satırın dayanağı KESIN.md bölüm 4.6 ve 4.7'de yazılı (kisi.js, bugun.js yedekKart, gizlilik/ ve kullanim/ sayfaları). */
  var IKI_AKIS = [
    { b: 'Bugün', m: ['Sevdiğin dersi açarsın.', 'Zor olan yine yarına kalır.', 'Hafta biter, nereye gittiğini bilemezsin.'] },
    { b: 'Masadayım’la', masa: true, m: ['Masa, uzun süredir bakmadığın dersi öne çıkarır.', '15 dakikan varsa 15 dakikalık iş verir.', 'Hafta sonunda ne yaptığını görürsün. Son karar yine senin.'] }
  ];
  /* "Bu ne?" sorusunun tek cümlelik cevabı: denetme başlığının altında durur. Panelden gelen alt cümle (yi.alt_cumle) varsa onun yerine yazılır; tanımın tek yeri burasıdır. */
  var TANIM = 'Masadayım bugün hangi derse bakılacağını gösterir; konu, test ve denemeler tek yerde durur.';
  var GUVEN = [
    ['Kayıt cihazda durur; biz okuyamayız', 'Çalışma kayıtları öğrencinin kendi cihazında durur: uygulamada uygulamanın, sitede tarayıcının içinde. Cihazlarını birbirine bağlarsa bizde yalnız kilitli bir kopya durur. 18 yaşından küçükler bunu velisiyle birlikte açar.'],
    ['Neyi kiminle paylaşacağına öğrenci karar verir', 'Veli ve öğretmen yalnız öğrencinin seçip gönderdiği özeti görür. Bağlantıyı elinde bulunduran herkes özeti açabilir; öğrenci yalnız göndermek istediği kişiye gönderir. Öğrenci 18 yaşından küçükse bu kararı velisiyle birlikte verir. Öğrenciler birbirinin kaydını görmez.'],
    ['Hesap yok; bir ad ve 4 haneli şifre yeter', 'Masa kurulurken bir ad (takma ad olur) ve 4 haneli bir şifre yazılır; ad, paylaşılan özette de görünür. Masayı kurarken e-\u2060posta, telefon numarası ve okul sorulmaz.']   // U+2060: "e-" ile "posta" satır sonunda ayrılmaz (görünmez, okunuşu değiştirmez)
  ];
  /* Ana sayfadaki soru listesi (8 soru): beş zor soru + Öğrenci sorularından ikisi + koç sorusu. Kayıtlar SORU METNİNE göre seçilir (sıra numarasına güvenilmez).
     Kapı 287 (KESIN.md bölüm 13, kısaltma sırası 2): "Öğretmenim ya da ailem neyi görür?", "İnternet olmadan çalışır mı?" ve "Müfredata uygun mu?" ana sayfa listesinden çıktı;
     üçü de Öğrenci sayfasında aynen durur (SSS.ogrenci). Bilgileri ana sayfada da açıktadır: kimin neyi gördüğü rol notunda ve güven satırlarında, resmî kaynak sözü sınav sayfalarında. */
  var ANA_SORU = ['Kayıtlarım nerede durur? Telefonumu değiştirirsem ne olur?'];

  var ROLLER = [
    { kod: 'ogrenci', ad: 'Öğrenciyim', baslik: 'Öğrenci için', ozet: 'Öğrenci: bugün hangi derse bakacağını görür; konu, test ve denemelerini tek yerde tutar.', m: [
      { t: 'Bugün senin dersin: uzun süredir bakmadığın ders öne çıkar. Son kararı sen verirsin.' },
      { t: 'Konu, test, deneme, video ve tekrar takibin tek yerde. Hedefini sen koyarsın.' },
      { t: 'Kayıtlarından güçlü yanlarını görürsün. İstersen “Kendini tanı” ile ilgi alanlarını da keşfedersin; bu bir test değildir.' },
      { t: 'Özetini istediğin kişiyle sen paylaşırsın. Kimse seni kıyaslamaz; kayıtların cihazında durur, hesap açman gerekmez.' }
    ] },
    { kod: 'yetiskin', ad: 'Çalışan adayım', baslik: 'Çalışan aday için', ozet: 'Çalışan aday: KPSS, ALES, DGS, YDS ve AGS için, kısıtlı vaktine göre çalışma önerisi alır; veli onayı gerekmez.', m: [
      { t: 'Vaktin kısıtlıysa “Bugün ne kadar vaktin var?” diye sorar: 15 ile 90 dakikaya sığan tek bir yol çıkar. Az bir süre de hiç yoktan iyidir.' },
      { t: 'Kamu ilanlarını profiline göre süzersin. “Uygunsun” denmez; son karar için resmî ilanı sen okursun.' },
      { t: 'Haftalık planın ve Pazar özeti için takvimine hatırlatma ekleyebilirsin. Hatırlatmayı takvim uygulaman yapar; hesap gerekmez.' },
      { t: 'Veli onayı gerekmez. Özetini yalnız istersen paylaşırsın; güçlü yanların ve ilgi alanların da senin kararındır.' }
    ] },
    { kod: 'veli', ad: 'Veliyim', baslik: 'Veli için', ozet: 'Veli: kendi masasında küçük adımlarını, defterini ve evin düzenini tutar; çocuğunun paylaştığı haftalık özetten ne kadar çalıştığını ve dinlenip dinlenemediğini görür.', m: [
      { t: 'Kendiniz için bir başlık seçer, kısa adımlarla ilerler ve kısa okumalara bakarsınız.' },
      { t: 'Defteriniz, evin düzeni, takvim ve haftalık bakışınız aynı masada durur.' },
      { t: 'Çocuğunuzun haftasını özet olarak görürsünüz: ne kadar çalıştı, hangi derse ne kadar zaman ayırdı, dinlenebildi mi.' },
      { t: 'Özeti çocuğunuz seçip paylaşır. Çalışma notları özete girmez; çocuğunuz isterse kısa bir notunu ya da Pazar cevaplarını özete ekleyebilir. Güçlü yanları ve ilgi alanları, çocuğunuz açarsa özette görünür.' },
      { t: 'Özette, sorgulamadan konuşmaya başlamanız için hazır sorular vardır. Dinlenme günü de önerebilirsiniz; kabul etmek çocuğun kararıdır.' }
    ] },
    { kod: 'ogretmen', ad: 'Öğretmenim', baslik: 'Öğretmen için', ozet: 'Öğretmen: ders programını ve ders defterini tutar; öğrencilerin paylaştığı özetlerle sınıfın gidişatını görür, isteğe bağlı ek çalışma önerir.', m: [
      { t: 'Ders programınız, ders defteriniz ve derste denediğiniz küçük şey aynı masada durur.' },
      { t: 'Kendiniz için kısa adımlar, okumalar, notlar, takvim ve odak bölümü vardır.' },
      { t: 'Öğrencilerin paylaştığı özetlerle sınıfın gidişatını tek tabloda görürsünüz; güçlü yanlar ve ilgi alanları, öğrenci paylaşmayı seçtiyse görünür. Öğrenciler birbirinin bilgisini görmez.' },
      { t: 'İsteğe bağlı ek çalışma önerirsiniz; öğrencinin Bugün ekranında görünür. Bu, okulun resmî ödevinin yerine geçmez.' }
    ] },
    /* Okul içeriğinin tek kopyası okul/ sayfasındadır (23.12): burada yalnız dört cümle ve o sayfanın bağlantısı kalır. h1: sayfa başlığı (kartta 'baslik' görünür). */
    { kod: 'yonetici', ad: 'Okul yöneticisiyim', baslik: 'Okul yöneticisi için', h1: 'İnceleyin; karar okulunuzun.', ozet: 'Okul yöneticisi: Masadayım’ın ne olduğunu kahyonmasa.com.tr/okul sayfasından inceler. Okuldan öğrenci listesi alınmaz, okula hesap açılmaz.', m: [
      { t: 'Masadayım, öğrencinin evde, kendi zamanında kullandığı ücretsiz ve reklamsız bir çalışma masasıdır.' },
      { t: 'Okuldan öğrenci listesi almayız, okula hesap açmayız; kayıtlar öğrencinin kendi cihazında, gönderdiği özet de onu kaydeden kişinin cihazında durur.' },
      { t: 'Masadayım okulun resmî ödev ve duyuru yolunun, EBA’nın ve MEBİ’nin yerine geçmez.' },
      { t: 'Sorunuz olursa bize yazın, döneriz: e-posta merhaba@kahyonmasa.com.tr, Instagram’da ve LinkedIn’de Masadayım.' }
    ] }
  ];

  /* Sık sorulanlar: uygulamanın bugünkü gerçeğine göre. */
  var SSS = {
    /* Beş zor soru (w066, onaylı metin): ana sayfada soruların en üstünde durur. "Ücreti var mı?" sorusu ana sayfada ilk soruyla birleşti.
       Kapı 276: ilk sorunun başlığı "Neden ücretsiz ve reklamsız?" (ücret sözü yalnız bu kalıpla); beşinci cevapta "puan tablosu" (sitenin kendi sözü: SOZ, ROLLER.yonetici).
       Üçüncü tur: beşinci cevap 18 yaş altı koşulunu da söyler (güven satırı, Sözümüz ve gizlilik/ ile aynı kural; KESIN.md bölüm 10, karar 10). */
    zor: [
      { q: 'Neden ücretsiz ve reklamsız?', a: 'Reklam almayız, bilgi satmayız. Masrafını Kahyon karşılıyor. Biz de adımızı iyi bir işle duyurmak istiyoruz. Dershaneye imkânı olmayan öğrenci de düzenli çalışabilsin.' },
      { q: 'Siz kimsiniz?', a: 'Masadayım, Kahyon’un öğrenciler için yaptığı bir projedir.' },
      { q: 'Siz kapanırsanız?', a: 'Kayıtların kendi cihazında durur. Eşitlemeyi açtıysan bizde yalnız kilitli bir kopyası bulunur, içini okuyamayız. Böyle bir gün gelirse önceden haber verir, yedeğini almanı isteriz.' },
      { q: 'Çocuğum için güvenli mi?', a: 'Reklam, puan tablosu ve özel mesaj yok. Neyi paylaşacağına çocuğunuz karar verir; 18 yaşından küçükse sizinle birlikte. Siz yalnız paylaştığını görürsünüz.' }
    ],
    ogrenci: [
      { q: 'Hesap açmam gerekir mi?', a: 'Hayır. Hesap ya da e-posta gerekmez; adresi açar, masana bir ad ve 4 haneli bir şifre yazıp kullanmaya başlarsın. İstersen kayıtlarını başka cihazınla kilitli olarak eşitlersin; 18 yaşından küçüksen bunu velinle birlikte açarsın.' },
      { q: 'Kayıtlarım nerede durur? Telefonumu değiştirirsem ne olur?', a: 'Kayıtların bu cihazda durur: uygulamada uygulamanın, sitede tarayıcının içinde. Telefon değiştireceksen eski telefonda Ayarlar › Verin › “Yedek al” ile bir dosya indir, yenisinde “Yedekten geri yükle” de. Ya da Ayarlar › Cihazlarım ile cihazlarını bağla: kayıtların kilitli gider, biz içini okuyamayız. 18 yaşından küçüksen bunu velinle birlikte açarsın. Telefon, tablet ve bilgisayar tek karekodla bağlanır; nerede kaldıysan oradan sürer. Yedek almadıysan ve cihazlarını bağlamadıysan, telefon bozulursa kayıtlar gider.' },
      { q: 'İnternet olmadan çalışır mı?', a: 'Bir kez açtıktan sonra çoğu bölüm internetsiz de açılır. Masanın dosyaları sıkıştırılmış hâliyle toplam yaklaşık 2 MB tutar; tarayıcı bunları ilk açılışta, internetsiz de açılabilsin diye cihaza kaydeder ve sonraki açılışlarda yeniden indirmez. Video ve resmî sayfa bağlantıları internet ister.' },
      { q: 'Hangi sınavı seçeceğim? Sonra değiştirebilir miyim?', a: 'İlk açılışta hazırlandığın sınavı seçersin; istersen bu adımı atlarsın. Ayarlar’dan istediğin zaman değiştirirsin.' },
      { q: 'Sınav kaygısı ve uyku için bir şey var mı?', a: 'Evet. “Sınav haftası ve uyku” sayfasında sade öneriler, isteğe bağlı bir kaygı notu (senin cihazlarında kalır, kimseyle paylaşılmaz, istediğinde silersin) ve sınav sabahı listesi var. Gece geç çalışırken seni bir kez, yargılamadan hatırlatır. Bugün ekranından ya da Daha menüsünden ulaşırsın.' },
      { q: 'Ücreti var mı?', a: 'Hayır, ücretsiz ve reklamsız. Hesap açman gerekmez.' },
      { q: 'Güçlü yanlarım ve “Kendini tanı” bir test mi?', a: 'Hayır. Kendini tanıma aracıdır; doğru ya da yanlış cevap yok, puan da yok. Güçlü yanların yalnız kendi kayıtlarından çıkar. Kesin yönlendirme için rehber öğretmenle konuş.' },
      { q: 'Güçlü yanlarımı ve ilgi alanlarımı kim görür?', a: 'Sen. Özet bağlantısı hazırlarsan, bağlantıyı açan kişi de görür. 18 yaşından küçüksen ya da yaşını belirtmediysen bu bölümler kapalı başlar; yalnız sen açarsan gider. 18 yaşındaysan ya da büyüksen çıkarabilirsin. Çalışma notların özete girmez; “Takıldım” notu, destek notu ve Pazar cevapları yalnız sen açarsan gider.' },
      { q: 'Öğretmenim ya da ailem neyi görür?', a: 'Yalnız senin paylaştığını. Paylaş ekranında hangi bilgilerin gideceğini sen işaretlersin ve göndermeden önce özeti görürsün. Çalışma notların özete girmez; “Takıldım” notu, destek notu ve Pazar cevapları yalnız sen açarsan gider.' },
      { q: 'Günde ne kadar çalışmalıyım?', a: 'Bunu sen belirlersin. İlk gün günlük hedefini yazarsın; Plan ekranı haftalık vaktini derslere dengeli dağıtır ve yaşına göre fazla yüklemez. Haftada bir dinlenme günü de önerilir.' },
      { q: 'Bir gün çalışamazsam ne olur?', a: 'Hiçbir şey kaybolmaz; puan düşmez, kimse uyarılmaz. Ertesi gün Bugün ekranı kaldığın yerden önerir, tekrar sırası gelen konular sıraya girer. İçinden gelmeyen bir günde “Yalnız 5 dakika” ile başlayabilirsin.' },
      { q: 'Sohbet uygulamalarından farkı ne?', a: 'Masa, sınav tarihine ve konu listene göre her gün ne çalışacağını düzenler; konu, test, deneme ve tekrar kayıtların tek yerde birikir. Hesap gerekmez, kayıtlar cihazında kalır; istersen veline ve öğretmenine gösterirsin. Tarihler ve kurallar resmî kaynaktan gelir; masa soru çözmez, tahmin yürütmez. Alıştırma soruları Kahyon’un hazırladığı, çıkmış soru olmayan örneklerdir. Sohbet uygulamalarını yasaklamıyoruz: masada düzen ve takip vardır.' },
      { q: 'Müfredata uygun mu?', a: 'Konu listeleri ÖSYM kılavuzlarına ve MEB öğretim programlarına göre hazırlandı. LGS için MEB’in 26 Kasım 2026’da yayımladığı örnek sorular 8. sınıf öğretim programlarındaki konu ve kazanımlara göre hazırlandı; masadaki liste de ona göre. Yeni Maarif Modeli’ne geçiş resmî takvime göre güncellenecek. Son söz her zaman MEB ve ÖSYM’nin resmî duyurusudur.' },
      { q: 'Telefonuma uygulama gibi kurabilir miyim?', a: 'Evet. ' + MAGAZA_KISA + ' Adımlar ana sayfadaki “Telefonuna ekle” bölümünde.' }
    ],
    /* Koç ve özel öğretmen (kapı 276): ana sayfanın son sorusu. Cümleler Öğrenci sayfasındaki kocBolumu() ile aynı bilgidir. */
    koc: [
      { q: 'Koçum ya da özel öğretmenim var. Masayı birlikte kullanabilir miyiz?', a: 'Evet. Masa koçunun ya da özel öğretmeninin yerine geçmez; onun verdiği programı her gün uygulamana yardım eder. Koçunun verdiği haftalık programı Haftalık plan’a, birebir derslerini Dışarıdan dersler’e eklersin. Çalıştıkça konu, test ve denemelerin masada birikir. Haftalık özetini Paylaş ekranından bağlantı ya da karekodla gönderirsin; koçun yalnız senin paylaştığını görür.' }
    ],
    yetiskin: [
      { q: 'Çalışıyorum, vaktim kısıtlı. Nasıl kullanırım?', a: 'Bugün ekranında 15, 30, 45, 60 ya da 90 dakikadan birini seçersin; o süreye sığan tek bir yol çıkar. Haftalık planını takvimine de ekleyebilirsin.' },
      { q: 'Veli onayı ya da hesap gerekir mi?', a: 'Hayır. Hesap ve veli onayı gerekmez. Kayıtların bu cihazda durur; özetini yalnız istersen paylaşırsın. İstersen başka cihazınla kilitli olarak eşitlersin.' },
      { q: 'Kamu ilanlarını nasıl kullanırım?', a: 'Öğrenim durumunu, puanını ve tercih ettiğin illeri girersin; ilanlar buna göre süzülür. “Uygunsun” denmez; son karar için resmî ilanı okursun.' },
      { q: 'Ücretli bir bölümü var mı?', a: 'Ücretsiz ve reklamsız. Hesap yok.' },
      { q: 'Güçlü yanlar ve “Kendini tanı” bana ne sağlar?', a: 'Güçlü yanların kendi kayıtlarından çıkar; “Kendini tanı” ise isteğe bağlı bir ilgi envanteridir ve bir test değildir. Sonuçlar cihazında durur; paylaşmak senin kararındır.' },
      { q: 'Hangi sınavlara hazırlanabilirim?', a: 'KPSS (Lisans, Ön lisans, Ortaöğretim ve A grubu), ALES, DGS, YDS ve AGS. Her birinin konu listesi ve net kuralı masada hazırdır; açıklanmış sınav tarihleri resmî takvimden gelir.' }
    ],
    veli: [
      { q: 'Çocuğumun neyi paylaştığını nasıl görürüm?', a: 'Çocuğunuz “Paylaş › Velime” ile bir bağlantı ya da karekod hazırlar. Açtığınızda özette yalnız çocuğunuzun seçtiği bilgiler bulunur.' },
      { q: 'Özeti nasıl alırım?', a: 'Çocuğunuz bağlantıyı size iletir ya da karekodu telefonunuzla okutursunuz. Hesap açmanız gerekmez. Önerimiz, haftada bir Pazar günü birlikte bakmanızdır.' },
      { q: 'Çocuğumun notlarını görebilir miyim?', a: 'Hayır. Çalışma notları özete girmez; çocuğunuz isterse kısa bir notunu ya da Pazar cevaplarını özete ekleyebilir. Çocuk rahat yazsın diye böyle tasarlandı.' },
      { q: 'Güçlü yanlar ve ilgi alanları nedir? Görür müyüm?', a: 'Çocuğunuzun kendi çalışma kayıtlarından çıkan olumlu cümleler ve isteğe bağlı bir ilgi envanteri; puan, sıralama ve karşılaştırma yoktur. Çocuğunuz bu bölümleri açıp özetini paylaşırsa görürsünüz; 18 yaşından küçükse ya da yaşını belirtmediyse kapalı başlar. Özet kendiliğinden güncellenmez; çocuğunuz yeni bağlantı gönderince güncellenir.' },
      { q: 'Ücret ya da reklam var mı?', a: 'Ücretsiz ve reklamsız. Hesap yok. Veli masası da ücretsiz ve reklamsızdır.' },
      { q: 'Bilgiler satılıyor mu?', a: 'Hayır. Çocuğunuzun bilgileri satılmaz; reklam ya da pazarlama için kimseyle paylaşılmaz. Kayıtlar cihazlarda durur; öğrenci eşitlemeyi açarsa bile kilitli gider, biz içini okuyamayız.' },
      { q: 'Çocuğum 18 yaşından küçükse?', a: 'Çocuğunuzdan, özetini paylaşmadan önce sizinle birlikte bakması istenir. Güçlü yanları ve ilgi alanları kapalı başlar; yalnız çocuğunuz açarsa size gelir.' },
      { q: 'Çocuğuma nasıl destek olabilirim?', a: 'Özetteki hazır sorularla, sorgulamadan konuşmaya başlayabilirsiniz. Yorgun görünüyorsa dinlenme günü önerebilirsiniz; sınav yaklaşırken uyku ve sakin bir sabah, ek çalışmadan daha çok işe yarar.' },
      { q: 'Özete ne sıklıkla bakmalıyım?', a: 'Haftada bir yeterli; Pazar günü birlikte bakmanızı öneririz. Her gün kontrol etmek çocuğunuzu baskı altında hissettirebilir.' },
      { q: 'Çocuğum az çalışıyor görünüyorsa ne yapmalıyım?', a: 'Önce nedenini dinleyin: okul sınavı, yorgunluk ya da kaygı olabilir. Veli masasının altındaki “Çocuğunuz zor bir dönemden geçiyorsa” bölümü yol gösterir; gerekirse okulun rehber öğretmeniyle görüşün.' },
      { q: 'Hesap ya da uygulama gerekir mi?', a: 'Hayır. Çocuğunuzun gönderdiği bağlantıyı açmanız yeterli; özet tarayıcıda açılır. İsterseniz özetleri bu cihazda saklarsınız; iPhone ve iPad’de kaybolmaması için ücretsiz Masadayım uygulamasında saklamanızı öneririz.' },
      { q: 'Birden fazla çocuğum var, olur mu?', a: 'Evet. Her çocuğunuzun gönderdiği özet ayrı saklanır; veli masasında hepsini ayrı ayrı görürsünüz.' }
    ],
    ogretmen: [
      { q: 'Öğrencim tabloma nasıl eklenir?', a: 'Öğretmen masasında sınıf oluşturursunuz. Öğrenci kendi masasında “Paylaş › Öğretmenime” ile bağlantı ya da karekod hazırlar; siz açınca öğrenci sınıfınıza eklenir. Bağlantı göndermeyen öğrenci eklenmez.' },
      { q: 'Ek çalışma nasıl öneririm? Bu bir ödev mi?', a: 'Öğretmen masasında ek çalışma hazırlayınca bir karekod ve bağlantı oluşur; kursta ya da özel derste karekodu gösterirsiniz, isteyen öğrenci okutur ve çalışma Bugün ekranında görünür. Bitirdiğinde sonraki özetinde size yansır. Bu, okulun resmî ödevi değildir. Okulun resmî ödev ve duyuruları için MEB’in belirlediği platformlar kullanılır; MEB’in 2026-2027 eğitim yılı genelgesi, ödev ve bilgilendirmede Bakanlığın belirlediği platformlar dışındaki araçlardan kaçınılmasını ister; bu yüzden mesajlaşma grubundan ek çalışma gönderilmez.' },
      { q: 'Öğrencilerin özel bilgilerini görür müyüm?', a: 'Hayır. Yalnız öğrencinin sizinle paylaşmayı seçtiği özeti görürsünüz: çalışma süreleri, konu, test ve deneme özetleri gibi. Okulu ve telefonu özette yer almaz. Çalışma notları özete girmez; öğrenci isterse “Takıldım” notunu ekleyebilir. Öğrenciyi masasına yazdığı adla ya da sizin verdiğiniz adla görürsünüz.' },
      { q: 'Güçlü yanları ve ilgi alanlarını nerede görürüm?', a: 'Öğrenci özetini size paylaşınca, sınıf tablosunda “İlgi alanları” sütununda ve öğrencinin sayfasında “Güçlü yanlar” ile “İlgi alanları” kartlarında. 18 yaşından küçük ya da yaşını belirtmemiş öğrencide bu bölümler kapalı başlar; son özetinde açmadıysa görünmez.' },
      { q: 'Ücret var mı?', a: 'Ücretsiz. Öğretmen masası hesap ve reklam içermez.' },
      { q: 'Sınıfım nerede durur, kaybolur mu?', a: CM.ROL_ESITLE === false ? 'Sınıfınız sizin cihazınızda durur. Uygulamayı ya da tarayıcı verisini silerseniz sınıf da silinir; yedek alıp geri yükleyebilirsiniz.' : 'Sınıfınız sizin cihazınızda durur. Öğretmen masasında “Cihazlarım”dan telefonunuzu, tabletinizi ve bilgisayarınızı bağlarsanız hepsinde aynı kalır. Bağlamazsanız uygulama ya da tarayıcı verisi silinince sınıf da silinir; yedek alıp geri yükleyebilirsiniz.' },
      { q: 'Sınıf açmak için okul onayı gerekiyor mu?', a: 'Hayır. Sınıfı ya da tek öğrenciyi kendi cihazınızda hemen açarsınız; öğrenci özetini size kendisi gönderir.' },
      { q: 'Hangi öğrencinin desteğe ihtiyacı olduğunu nasıl anlarım?', a: 'Sınıf tablosu, öğrencinin kendi düzenine göre üç sinyale bakar: haftalık sürenin belirgin düşmesi, son günü geçmiş ek çalışma ve üst üste düşen denemeler. Birden çok sinyal varsa “Görüşmek iyi olabilir”, biri varsa “Göz atın” yazar. Bu bir not değil, konuşmaya başlamak için bir işarettir.' },
      { q: 'Birden fazla sınıfım var, olur mu?', a: 'Evet. İstediğiniz kadar sınıf açarsınız; her sınıfın öğrencileri ve ek çalışmaları ayrı durur.' },
      { q: 'Öğrenci özet göndermeyi bırakırsa ne olur?', a: 'Yeni özet gelmez; son özetin tarihi tabloda durur. Paylaşım öğrencinin kararıdır; onu zorlayamazsınız. Sınıfa genel bir hatırlatma yapabilirsiniz; tek öğrenciyi adıyla sormayın.' },
      { q: 'Sınıf tablosunu dışa aktarabilir miyim?', a: 'Evet. Tabloyu kopyalayıp bir hesap tablosuna yapıştırabilir ya da öğretmen masasından yedek alabilirsiniz.' },
      { q: 'Öğrencilerle mesajlaşabilir miyim?', a: 'Hayır, mesajlaşma bilerek yoktur. Öğrenciler de birbirine özel mesaj atamaz. İletişim okulun resmî kanalından sürer; MEB’in 2026-2027 genelgesi de ödevde Bakanlığın belirlediği platformlar dışındaki araçlardan kaçınılmasını ister.' }
    ]
  };

  /* Sözümüz kartı: ücretsiz, hesap ve reklam yok. Gelecekteki ücretten söz edilmez (site sahibi, 14.12). */
  var BUNLAR = [[
    'Çalışma daveti: arkadaşını aynı saatte çalışmaya çağırırsın; herkes kendi masasında çalışır.',
    '60 saniyelik mola: Odak sayacı sürerken nefes, göz ya da esneme seçersin.',
    'Planı uyarla: haftalık planda geride kalan süreyi önündeki günlere dağıtır.',
    'Haftayı böl: sınava son 30 gün kala Bugün ekranına gelir; haftanı yeni konu, tekrar ve deneme arasında böler.',
    'Vardiyamı yaz: vardiyalı çalışıyorsan plan, her gün sana uygun aralığı gösterir.',
    'Bu hafta neye bakmalı: Analiz, kayıtlarından öncelikli dersi gösterir.'
  ], [
    'Geçmiş sen: bugünkü hâlini başkasıyla değil, geçmişteki seninle karşılaştırırsın.',
    'Gelecekteki bana not yaz: notun bir ay sonra önüne gelir.',
    'Radyo: Odam’da odak sesleri açarsın; ses cihazında üretilir, internet gerekmez.',
    'Yanında olsun: Yarının çantasına kendi ses ya da video dosyanı koyarsın.',
    'Bu haftanın hikâyesi: Zor günler için ekranında her hafta kısa bir hikâye vardır.',
    'Yedeğimi denetle: yedeğini yüklemeden önce sağlam mı diye bakarsın.'
  ]];
  var UCRET = {
    baslik: 'Sözümüz',
    giris: 'Ücretsiz ve reklamsız. Hesap yok.',
    maddeler: [
      ['Kayıtların senin.', 'Kayıtların cihazında durur; yedeğini istediğin zaman alırsın.'],
      ['Veli ve öğretmen için de ücretsiz.', 'Veli masası ve öğretmen masası da ücretsizdir.'],
      ['Reklam yok, bilgi satışı yok.', 'Masada reklam olmaz. Bilgilerin satılmaz; reklam ya da pazarlama için kimseyle paylaşılmaz.']
    ]
  };

  var SOZ = [
    'Senin yerine düşünmez, düşünmeni kolaylaştırır: masa senin yerine soru çözmez; cevabı bulmak, hatanı anlamak ve karar vermek sende kalır.',
    'Ücretsiz ve reklamsız.',
    'Öğrencinin bilgileri satılmaz; reklam ya da pazarlama için kimseyle paylaşılmaz. Kayıtlar öğrencinin cihazında durur; neyi kime göstereceğine öğrenci karar verir; 18 yaşından küçükse velisiyle birlikte.',
    'Herkes kendi yolunda: öğrenciler birbirinin kayıtlarını görmez ve sıralanmaz; puan tablosu ve özel mesaj yok.',
    'Amacımız: Kahyon’un eğitim vakfını kurmak ve masa ile öğrenci desteğini zamanla bu çatı altında sürdürmek.',
    'Doğru bilgi: sınav tarihleri ve ilanlar resmî kaynaktan gelir; uydurma bilgi, söz ya da vaat yoktur.'
  ];


  /* ---- Sayfa sayfa anlatım (06.12: her sekme kendi sayfası) ----
     Kapı 276: ana sayfadaki "Neden yaptık?" (NEDEN) ve "Masa nasıl çalışır?" (ADIMLAR) kartları kaldırıldı; bilgileri denetme, iki akış, "Kimin için?",
     ekran şeridi ve sorulara dağıtıldı (KESIN.md bölüm 5). */
  /* Rol sayfaları: neden + nasıl başlanır (hepsi bugün uygulamada var). */
  var ROL_EK = {
    ogrenci: { neden: 'Sınava giden yolu, her gün atılabilecek küçük adımlara bölmek için.', adim: [
      'Masadayım’ı aç; masana bir ad ve 4 haneli bir şifre yaz. Hesap ya da e-posta gerekmez.',
      'Hazırlandığın sınavı seç; istersen sınav tarihini ve günlük hedefini de yaz.',
      'Her gün Bugün ekranından başla: önerilen dersi çalış, bitince kaydet.',
      'Haftada bir gidişatına ve güçlü yanlarına bak; istersen özetini paylaş.'
    ] },
    yetiskin: { neden: 'İşi, evi ve sınavı aynı anda taşıyan adayın da düzenli ilerleyebilmesi için.', adim: [
      'Sınavını seç: KPSS, ALES, DGS, YDS ya da AGS.',
      '“Bugün ne kadar vaktin var?” sorusuna 15 ile 90 dakika arasında bir süre seç; o süreye sığan tek yol çıkar.',
      'KPSS’ye hazırlanıyorsan kamu ilanlarını öğrenim durumuna, puanına ve illerine göre süz.',
      'Haftalık planını takvimine hatırlatma olarak ekle.'
    ] },
    veli: { neden: 'Çocuğunuzun haftasını sorgulamadan konuşabilmeniz, kendinize de her gün küçük bir adım ayırabilmeniz için.', adim: [
      'Çocuğunuz kendi masasında “Paylaş › Velime” ile bir bağlantı ya da karekod hazırlar.',
      'Bağlantıyı açarsınız ya da karekodu telefonunuzla okutursunuz. Hesap gerekmez.',
      'Özette çalışma süresi, derslere ayrılan zaman ve dinlenme yer alır; güçlü yanlar, çocuğunuz açtıysa görünür.',
      'Özetteki hazır sorularla, örneğin Pazar günü birlikte konuşursunuz.'
    ] },
    ogretmen: { neden: 'Kendi ders düzeniniz ile öğrencilerinizin kendi isteğiyle paylaştığı özetler bir arada dursun diye.', adim: [
      'Öğretmen masasını açıp bir sınıf oluşturursunuz (aşağıdaki bağlantı).',
      'Öğrenci kendi masasında “Paylaş › Öğretmenime” ile bağlantı hazırlayıp size gönderir.',
      'Sınıf tablosunda gidişatı görürsünüz; güçlü yanlar ve ilgi alanları, öğrenci açtıysa görünür.',
      'İsterseniz ek çalışma hazırlarsınız; karekodu okutan öğrencinin Bugün ekranına düşer. Okulun resmî ödevi değildir.'   // uzun MEB cümlesi öğretmen sorularında (SSS.ogretmen[1]) durur (w069)
    ] },
    yonetici: { neden: 'Öğrencileriniz ya da öğretmenleriniz Masadayım’ı kullanıyorsa ne olduğunu bilin diye.' }
  };
  var SOZ_NEDEN = [
    'Sınavda da hayatta da düşünen sensin. Masa ne çalışacağını görmeni ve düzenli çalışmanı kolaylaştırır; cevabı bulmak, hatanı anlamak ve karar vermek sende kalır. Kendi başına düşünme alışkanlığı, her sınavdan daha uzun yaşar.',
    'Masa ücretsiz ve reklamsızdır; veli ve okuldan para alınmaz. Uygulama içi satış yoktur: öğrencinin dikkati satılan bir şeye dönüşmez; masa, çalışmak için var.',
    'Hesap yoktur; kayıtlar öğrencinin cihazında durur. İleride isteğe bağlı hesap gelirse o bilgi de satılmaz; reklam ya da pazarlama için kimseyle paylaşılmaz. Paylaşım, öğrencinin kendi hazırladığı bağlantıyla olur.',
    'Kıyaslama çoğu zaman çalışma isteğini değil kaygıyı artırır. Her öğrenci yalnız kendi gidişatını görür.',
    'Masadayım, Kahyon’un eğitim projesinin ilk adımıdır. Uzun vadeli amacımız, bir vakıf kurup imkânı kısıtlı gençlere de açık vakıf okulları ve bir vakıf üniversitesi hedefine çalışmaktır.',
    'Yanlış bir tarih ya da yanlış bir bilgi, aylarca emeği boşa çıkarabilir. Bu yüzden sınav tarihlerini ÖSYM ve MEB takviminden, ilanları resmî kaynaktan alırız; günün sözünün kaynağı yazılıdır. Kesin olmayanı kesinmiş gibi göstermeyiz; başvurudan önce resmî duyuruyu okumanı her zaman hatırlatırız.'
  ];
  var MEKTUP = [
    'Ben de sınavlara hazırlandım. En zor anlarımdan biri, masaya oturup “bugün hangi dersten başlayacağım?” sorusuna cevap bulamamaktı. Sevdiğim derse kayıyor, ötekini erteliyordum; emeğimin nereye gittiğini göremiyordum.',
    'Masadayım’ı bunun için kurduk. Her gün nereden başlayacağını göstersin, emeğin kaybolmasın, ama düşünmek ve karar vermek hep sende kalsın.',
    'Herkesin dershaneye, özel derse imkânı yok; biliyorum. Bu yüzden masa ücretsiz ve reklamsız. Bilgilerin satılmaz; kayıtların senin cihazında durur.',
    'Hedefimiz büyük: bir gün bu masayı, imkânı kısıtlı gençlere de açık bir eğitim vakfının çatısı altına taşımak.',
    'Sana kolay gelsin. Yolun açık olsun.'
  ];
  /* Sınav grupları → sinavlar.json program kodları (tek kaynak: veri/sinavlar.json). */
  /* Sekiz sınavın çalışma programı sayfaları, her yerde aynı sırada (altbilgi ve Sınavlar sayfası buradan okur). */
  var SINAV_SAYFA = [['KPSS', 'kpss'], ['YKS', 'yks'], ['LGS', 'lgs'], ['ALES', 'ales'], ['DGS', 'dgs'], ['YDS', 'yds'], ['AGS', 'ags'], ['MSÜ', 'msu']];
  function sinavSayfaYol(kod) { return (CM.KOK || '') + kod + '-calisma-programi/'; }
  var GRUP = { LGS: ['lgs'], YKS: ['yks'], KPSS: ['kpss-lisans', 'kpss-onlisans', 'kpss-ortaogretim', 'kpss-a'], AGS: ['ags'], ALES: ['ales'], DGS: ['dgs'], YDS: ['yds'], 'MSÜ': ['msu'] };
  var SAYFALAR = [['ana', 'Ana sayfa'], ['sinav', 'Sınavlar'], ['ogrenci', 'Öğrenci'], ['yetiskin', 'Çalışan aday'], ['veli', 'Veli'], ['ogretmen', 'Öğretmen'], ['yonetici', 'Okul'], ['soz', 'Sözümüz']];
  /* Satır hizalı kart ızgarası: kartlar sırayla satır satır dizilir (01 02 03 / 04 05 06); ızgara alt-ızgarayla (subgrid)
     aynı satırdaki kartların başlıklarını ve açık cevaplarını aynı boyda tutar. Son satırda tek kart kalmasın diye
     gerekirse sütun azaltılır (4 kart 3+1 değil 2+2). Sütun sayısı CSS'ten okunur, genişlik değişince yeniden bakılır. */
  CM.orgu = function (kap) {
    var L = kap.children.length;
    function diz() {
      if (!kap.isConnected) return;
      kap.style.gridTemplateColumns = '';
      var m = getComputedStyle(kap).gridTemplateColumns.split(' ').filter(function (x) { return x && x !== 'none'; }).length || 1;
      var c = Math.min(m, Math.max(1, L)), k;
      if (c === m && m > 2 && L % m === 1) { for (k = m - 1; k >= 2; k--) { if (L % k !== 1 && Math.ceil(L / k) - Math.ceil(L / m) <= 1) { c = k; break; } } }
      if (c !== m) kap.style.gridTemplateColumns = 'repeat(' + c + ',minmax(0,1fr))';
    }
    /* yalnız genişlik değişince yeniden hesaplanır: ızgaranın kendi yükseklik değişimi (kart açılınca) ikinci bir düzen hesabını tetiklemesin (14.12) */
    var sonW = -1;
    var bekle = function () { var w = kap.clientWidth; if (w === sonW) return; sonW = w; setTimeout(diz, 0); };
    if (window.ResizeObserver) new ResizeObserver(bekle).observe(kap); else window.addEventListener('resize', bekle);
    var dene = 0;
    (function ilk() { if (kap.isConnected) { diz(); return; } if (++dene < 200) setTimeout(ilk, 0); })();
  };
  function anaSorular() {
    return SSS.zor.concat(ANA_SORU.map(function (q) { return SSS.ogrenci.filter(function (x) { return x.q === q; })[0]; }).filter(Boolean));
  }
  CM.karsilama = { ICERIK: { ana: ANA, roller: ROLLER, soz: SOZ, ucret: UCRET, sinavlar: SINAVLAR, sss: SSS, sinavAdlari: sinavAdlari, magaza: MAGAZA, yukle: YUKLE, ornekIlk: ORNEK_ILK, ornekIs: ornekIs, ekranGorsel: EKRAN_GORSEL, gorselTakim: gorselTakim, ikiAkis: IKI_AKIS, guven: GUVEN, anaSorular: anaSorular } };

  function el(ad, oz) {
    var e = document.createElement(ad), i, c;
    if (oz) Object.keys(oz).forEach(function (k) { if (oz[k] !== null && oz[k] !== undefined) e.setAttribute(k, oz[k]); });
    for (i = 2; i < arguments.length; i++) { c = arguments[i]; if (c === null || c === undefined) continue; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    return e;
  }
  /* Masadayım simgesi (masadayim-m1.svg ile aynı çizim); renk geçişinin kimliği her kopyada ayrı. */
  var LOGO = '<svg viewBox="0 0 512 512" aria-hidden="true" focusable="false"><defs><linearGradient id="mzKs#" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#6F63C6"/><stop offset="1" stop-color="#43378C"/></linearGradient></defs><rect width="512" height="512" rx="128" fill="url(#mzKs#)"/><circle class="lg-bas" cx="256" cy="167" r="46" fill="#FFC9A6"/><path d="M130 365V203l126 100 126-100v162" fill="none" stroke="#FFFAF4" stroke-width="52" stroke-linecap="round" stroke-linejoin="round"/></svg>', logoNo = 0;
  function logo(sinif) { var s = el('span', { class: sinif, 'aria-hidden': 'true' }); s.innerHTML = LOGO.split('mzKs#').join('mzKs' + (++logoNo)); return s; }
  function adres() { return CM.KOK && /^https?:/.test(CM.KOK) ? CM.KOK : (window.location.origin + window.location.pathname.replace(/(veli|ogretmen|nasil)\/(index\.html)?$/, '')); }
  function qrYap(url, boyut) {
    var k = el('span', { class: 'ks-qr', role: 'img', 'aria-label': 'Masadayım adresinin karekodu' });
    var svg = CM.qr && CM.qr.svg ? CM.qr.svg(url, { kenar: 2, boyut: boyut, duzey: 'M' }) : null;
    if (svg) k.innerHTML = svg; else k.hidden = true;
    return k;
  }
  function kopyala(metin) {
    return new Promise(function (coz) {
      try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(metin).then(function () { coz(true); }, function () { coz(yedek()); }); return; } } catch (e) { /* yedek yol */ }
      coz(yedek());
      function yedek() {
        var t = el('textarea', { 'aria-hidden': 'true', tabindex: '-1', style: 'position:fixed;opacity:0;left:-9999px' }); t.value = metin;
        document.body.appendChild(t); t.select(); var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        document.body.removeChild(t); return ok;
      }
    });
  }
  function hareketsiz() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return true; } }
  function ortam() { try { return CM.ortam ? CM.ortam() : { cihaz: 'pc', ic: null }; } catch (e) { return { cihaz: 'pc', ic: null }; } }

  /* ---- uygulama içi pencere (Instagram, Facebook, LinkedIn, TikTok, X…) ----
     O pencerede "Ana ekrana ekle" yoktur; orada girilen kayıt tarayıcıya geçmez. Kişi masaya kayıt girmeden önce tarayıcıya yönlendirilir.
     Menünün adı uygulamaya ve telefona göre değişir; bu yüzden iki yaygın ad birlikte yazılır. */
  function icTarif(ort) {
    var yer = ort.ic === 'Facebook' || ort.ic === 'Messenger' ? '' : 'sağ üstteki ';
    return yer + 'üç nokta (' + (ort.ios ? '⋯' : '⋮') + ') › “Tarayıcıda aç”';   // menü adı uygulamaya göre değişir: icDigerAd ikinci yaygın adı verir
  }
  function icDigerAd(ort) { return ort.ios ? '“Safari’de aç”' : '“Chrome’da aç”'; }
  var IC_ANAHTAR = 'cm-ic-serit', icKapandi = false;
  /* kapatsiz: pencere içinde kullanılır (kabuk.js, '?sinav' ile gelen yeni masa); kapatma düğmesi çizilmez.
     Tanıtımdaki şeridi daha önce kapatmış kişide de çizilir: masa kurulmadan hemen önceki uyarı bir kez her durumda gösterilir. */
  function icSerit(ort, kopyaAdres, kapatsiz) {
    try { if (window.sessionStorage.getItem(IC_ANAHTAR) === '1') icKapandi = true; } catch (e) { /* yok say */ }
    if (!ort || !ort.ic || (icKapandi && !kapatsiz)) return null;
    var durum = el('p', { class: 'ks-ic-alt', role: 'status' });   // kopyalayınca dolar
    var kp = el('button', { type: 'button', class: 'dugme ikinci ks-ic-kopya' }, 'Adresi kopyala');
    var kapa = el('button', { type: 'button', class: 'ks-ic-kapat', 'aria-label': 'Bu öneriyi kapat' });
    kapa.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    var serit = el('aside', { class: 'ks-ic-serit', 'aria-label': 'Tarayıcıda açma önerisi' },
      el('p', { class: 'ks-ic-ana' }, el('b', null, 'En rahat hâli tarayıcıda: '), icTarif(ort) + ' ya da ' + icDigerAd(ort) + '.'), durum, kp, kapatsiz ? null : kapa);
    kp.addEventListener('click', function () {
      kopyala(CM.sayim && CM.sayim.tasi ? CM.sayim.tasi(kopyaAdres) : kopyaAdres).then(function (ok) {   // tarayıcıda açılan masa da nereden gelindiğini bilsin (sayim.js)
        durum.textContent = ok ? 'Adres kopyalandı. Tarayıcını aç, adres çubuğuna yapıştır.' : 'Kopyalanamadı. Tarayıcını açıp şu adresi yaz: ' + kopyaAdres.replace(/^https?:\/\//, '').replace(/\/$/, '');
        if (ok) kp.textContent = 'Kopyalandı';
      });
    });
    kapa.addEventListener('click', function () {
      icKapandi = true;
      try { window.sessionStorage.setItem(IC_ANAHTAR, '1'); } catch (e) { /* yok say */ }
      var sonraki = serit.parentNode && serit.parentNode.querySelector('.ks-h1');
      if (serit.parentNode) serit.parentNode.removeChild(serit);
      if (sonraki) { try { sonraki.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
    });
    return serit;
  }

  /* ---- "Telefonuna ekle": kişi önce kendi cihazını görür, öbürüne geçebilir ---- */
  /* o.kisa (kapı 276, ana sayfa): üç adım ve kaldırma uyarısı açıkta; "tek uygulama" cümlesi, üç güven maddesi, simge notu ve adres tek dokunuşla açılan bölümde.
     Bilgisayar seçiliyken karekod çıkar. Hiçbir cümle silinmez; hepsi YUKLE ve MAGAZA tablolarından gelir. o.kisa verilmezse (nasil/#yukle) çizim eskisi gibidir. */
  var ykSayac = 0, ykBaskiBirak = null;
  function yukleCiz(o) {
    o = o || {};
    var ort = ortam(), no = ++ykSayac, kisa = !!o.kisa;
    var kap = el('div', { class: 'ks-yk' });
    if (!kisa) kap.appendChild(el('p', { class: 'ks-yk-tek' }, YUKLE.tek));
    kap.appendChild(el('p', { class: 'ks-yk-giris' }, MAGAZA));
    if (ort.ic) kap.appendChild(el('p', { class: 'ks-yk-once' }, el('b', null, 'Önce tarayıcıda aç: '), icTarif(ort) + ' (adı ' + icDigerAd(ort) + ' da olabilir). Bu pencerede ana ekrana ekleme yok.'));
    var sira = YUKLE.cihazlar.slice().sort(function (a, b) { return (a.kod === ort.cihaz ? 0 : 1) - (b.kod === ort.cihaz ? 0 : 1); });
    var cipler = el('div', { class: 'ks-cipler ks-yk-cipler', role: 'group', 'aria-label': 'Cihazını seç' });
    var panel = el('div', { class: 'ks-yk-panel', id: 'ksYkPanel' + no, 'aria-live': 'polite' });
    var dug = {}, kaldirLi = el(kisa ? 'span' : 'li', null, ''), qr = null;
    /* Cihaz notu (kapı 287; KESIN.md bölüm 13, kısaltma sırası 3). Kısa hâlde (ana sayfa) not, YALNIZ adımlar kişinin kendi tarayıcısı için yazılmışsa kapalı bölüme iner
       (Android'de Chrome, bilgisayarda Chrome ya da Edge): o kişi için not başka tarayıcının yoludur. Öbür her durumda açıkta kalır: Samsung Internet ve Firefox kullanan
       kendi yolunu adımların hemen altında görür; başka cihazın düğmesine basan da (tarayıcısı bilinmez). iPhone notu HER ZAMAN açıktadır: kayıt koruyan sözdür ("önce Yedek al"). */
    var notKapali = el('p', { class: 'ks-not' }, '');
    function notAcikMi(c) { return !kisa || c.kod === 'ios' || c.kod !== ort.cihaz || !(c.kod === 'android' ? ort.tarayici === 'chrome' : ort.tarayici === 'chrome' || ort.tarayici === 'edge'); }
    if (kisa && CM.qr && CM.qr.svg) {
      try {
        var qs = CM.qr.svg('https://kahyonmasa.com.tr/', { kenar: 2, boyut: 132, duzey: 'M', etiket: 'kahyonmasa.com.tr karekodu' });
        if (qs) {
          var qk = el('div', { class: 'ks-tur-qr' }); qk.innerHTML = qs;
          qr = el('div', { class: 'dn-yk-qr' }, qk, el('p', null, el('b', null, 'Telefonunda aç'), el('span', null, 'Kamerayla okut; masa telefonunda açılır.')));   // "ana ekranına ekle" aynı bölümün giriş cümlesinde (MAGAZA) yazıyor
        }
      } catch (e) { qr = null; /* karekod çizilemezse yalnız adımlar kalır */ }
    }
    function sec(kod) {
      var c = YUKLE.cihazlar.filter(function (x) { return x.kod === kod; })[0] || sira[0];
      Object.keys(dug).forEach(function (k) { dug[k].setAttribute('aria-pressed', k === c.kod ? 'true' : 'false'); });
      while (panel.firstChild) panel.removeChild(panel.firstChild);
      panel.appendChild(el(o.h || 'h3', { class: 'ks-yk-b' }, c.ad, el('span', null, ' · ' + c.alt)));
      var ol = el('ol', { class: 'ks-yk-adim' });
      c.adim.forEach(function (a, i) { ol.appendChild(el('li', null, el('span', { class: 'ks-yk-no', 'aria-hidden': 'true' }, String(i + 1)), el('div', null, el('b', null, a[0]), el('span', null, a[1])))); });
      panel.appendChild(ol);
      if (c.magaza && CM.APPSTORE) panel.appendChild(el('p', { class: 'ks-yk-magaza' }, el('a', { class: 'dugme ana', href: CM.APPSTORE, target: '_blank', rel: 'noopener' }, 'App Store’da aç')));
      var notAcik = notAcikMi(c);
      if (notAcik) panel.appendChild(el('p', { class: 'ks-not' }, c.not));
      notKapali.textContent = notAcik ? '' : c.not; notKapali.hidden = notAcik;
      kaldirLi.textContent = YUKLE.kaldir[c.kod] || YUKLE.kaldir.android;
      if (qr) qr.hidden = c.kod !== 'pc';   // karekod yalnız "Bilgisayar" seçiliyken
    }
    sira.forEach(function (c) {
      var d = el('button', { type: 'button', class: 'ks-cip ks-cip-kucuk', 'aria-pressed': 'false', 'aria-controls': panel.id, 'aria-label': c.ad }, c.kisa || c.ad);
      d.addEventListener('click', function () { sec(c.kod); });
      dug[c.kod] = d; cipler.appendChild(d);
    });
    sec(sira[0].kod);
    kap.appendChild(cipler); kap.appendChild(panel);
    var gv = el('ul', { class: 'ks-yk-guven' });
    YUKLE.guven.forEach(function (x) { gv.appendChild(el('li', null, x)); });
    var simgeNot = el('p', { class: 'ks-not' }, el('b', null, 'Zaten ekli mi? '), YUKLE.simge), adresNot = el('p', { class: 'ks-yk-adres' }, YUKLE.adres);
    var git = o.baglanti ? el('p', { class: 'ks-yk-git' }, el('a', { class: 'ks-dis', href: (CM.KOK || '') + 'nasil/#yukle' }, 'Bu anlatımı ayrı sayfada aç')) : null;
    if (kisa) {
      if (qr) kap.appendChild(qr);
      kap.appendChild(el('p', { class: 'dn-yk-uyari' }, el('b', null, 'Kaldırma ve yedek'), kaldirLi));   // kayıt kaybettiren şey açıkta durur
      var det = el('details', { class: 'dn-yk-ek' },
        el('summary', null, 'Güvenli mi? Simge değişirse ne olur?', el('span', { class: 'ks-sk-arti', 'aria-hidden': 'true' })),
        el('div', { class: 'dn-yk-ek-ic' }, el('p', { class: 'ks-yk-tek' }, YUKLE.tek), gv, simgeNot, adresNot, notKapali, git));
      kap.appendChild(det);
      /* Yazdırma (üçüncü tur): kapalı bölüm kâğıtta da okunur. Baskıdan önce açılır, sonra kişinin bıraktığı hâle döner. Aynı anda tek çift dinleyici durur:
         bölüm yeniden çizilince öncekinin dinleyicileri bırakılır; sayfa değişince ve tanıtım kapanınca da bırakılır (CIZ.ana › gizliDinle); yine de sayfadan çıkmış bölüm ilk baskıda kendini bırakır. */
      if (ykBaskiBirak) ykBaskiBirak();
      var acikti = null;
      var basOnce = function () { if (!det.isConnected) { birak(); return; } if (acikti === null) { acikti = det.hasAttribute('open'); det.setAttribute('open', ''); } };
      var basSonra = function () { if (acikti === false && det.isConnected) det.removeAttribute('open'); acikti = null; if (!det.isConnected) birak(); };
      var birak = function () { window.removeEventListener('beforeprint', basOnce); window.removeEventListener('afterprint', basSonra); if (ykBaskiBirak === birak) ykBaskiBirak = null; };
      window.addEventListener('beforeprint', basOnce); window.addEventListener('afterprint', basSonra);
      ykBaskiBirak = birak;
      return kap;
    }
    gv.appendChild(kaldirLi);
    kap.appendChild(gv);
    kap.appendChild(simgeNot);
    kap.appendChild(adresNot);
    if (git) kap.appendChild(git);
    return kap;
  }
  CM.karsilama.yukleCiz = yukleCiz; CM.karsilama.icSerit = icSerit; CM.karsilama.kayittanIn = kayittanIn;
  /* Tanıtım sayfasının kendi adresi (w065): paylaşım kartındaki "Bağlantıyı kopyala", karekod ve yazılı adres üçü de o sayfayı gösterir (veli → veli/, öğretmen → ogretmen/, okul → okul/;
     öbür sayfalarda sitenin kökü). Yazdırılan tek sayfalık özet bütün roller içindir: orada adres ve karekod sitenin köküdür. kok: sitenin kök adresi. */
  var SAYFA_YOLU = { veli: 'veli/', ogretmen: 'ogretmen/', yonetici: 'okul/' };
  function sayfaAdresi(kok, kod) { return String(kok || '').replace(/[^\/]*$/, '') + (SAYFA_YOLU.hasOwnProperty(kod) ? SAYFA_YOLU[kod] : ''); }
  CM.karsilama.sayfaAdresi = sayfaAdresi;


  /* Pencere saate duyarlıdır (cihazın yerel saati): sabah 06–11, gündüz 11–17, akşam 17–20, gece 20–06. */
  function vakitBul() {
    var h = new Date().getHours();
    return h >= 6 && h < 11 ? 'sabah' : h >= 11 && h < 17 ? 'gunduz' : h >= 17 && h < 20 ? 'aksam' : 'gece';
  }
  function pencere(v, hareket) {
    var GOK = { sabah: ['#8FD3F2', '#FBE3B4'], gunduz: ['#5DB7E8', '#BFE7F8'], aksam: ['#6A5AA6', '#F5A46E'], gece: ['#172040', '#33437A'] }[v];
    function bulut(x, y, s, sure) {
      var b = '<g opacity=".92"><path d="M' + x + ' ' + y + ' a' + (7 * s) + ' ' + (7 * s) + ' 0 0 1 ' + (12 * s) + ' -6 a' + (9 * s) + ' ' + (9 * s) + ' 0 0 1 ' + (16 * s) + ' 4 a' + (6 * s) + ' ' + (6 * s) + ' 0 0 1 ' + (4 * s) + ' ' + (10 * s) + ' h-' + (32 * s) + ' z" fill="#FFFFFF"/>';
      if (hareket) b += '<animateTransform attributeName="transform" type="translate" dur="' + sure + 's" repeatCount="indefinite" values="-30 0;150 0"/>';
      return b + '</g>';
    }
    function yildiz(x, y, r, sure, ilk) {
      return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#DCE6F2">' + (hareket ? '<animate attributeName="opacity" dur="' + sure + 's" repeatCount="indefinite" values="' + ilk + '"/>' : '') + '</circle>';
    }
    var ic = '';
    if (v === 'sabah') {
      ic = '<circle cx="74" cy="112" r="22" fill="#FFE7A3" opacity=".55"/><circle cx="74" cy="112" r="12" fill="#FFC95C"/>' + bulut(120, 62, 0.9, 40);
    } else if (v === 'gunduz') {
      ic = '<circle cx="146" cy="56" r="20" fill="#FFF3B0" opacity=".5"/><circle cx="146" cy="56" r="11" fill="#FFD95C"/>' + bulut(56, 60, 1, 34) + bulut(96, 104, 0.8, 46);
    } else if (v === 'aksam') {
      ic = '<circle cx="92" cy="128" r="26" fill="#FFB26B" opacity=".45"/><circle cx="92" cy="128" r="15" fill="#FF9A4A"/>' + yildiz(150, 50, 1.4, 3.2, '.2;.9;.2');
    } else {
      ic = '<circle cx="146" cy="58" r="10" fill="#F2C46B" opacity=".85"/><circle cx="141" cy="55" r="9" fill="' + GOK[0] + '"/>'
        + yildiz(62, 54, 1.8, 3, '.2;1;.2') + yildiz(84, 104, 1.5, 2.4, '1;.2;1') + yildiz(128, 108, 1.6, 3.6, '.4;1;.4');
    }
    return '<defs><clipPath id="ksPencere"><rect x="40" y="34" width="132" height="96"/></clipPath>'
      + '<linearGradient id="ksGok" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + GOK[0] + '"/><stop offset="1" stop-color="' + GOK[1] + '"/></linearGradient></defs>'
      // ahşap kasa, cam, kayıtlar, denizlikte saksı, korniş ve iki yana toplanmış perde
      + '<rect class="qg" x="38" y="142" width="154" height="6" rx="3"/><rect class="q2" x="32" y="26" width="148" height="112" rx="5"/>'
      + '<g clip-path="url(#ksPencere)"><rect x="40" y="34" width="132" height="96" fill="url(#ksGok)"/>' + ic + '<rect class="qw" x="40" y="34" width="132" height="96"/></g>'
      + '<path class="q1" d="M104 34 h4 v96 h-4z M40 80 h132 v4 h-132z"/>'
      + '<path class="qb" d="M152 122 c-9 -8 -9 -18 -5 -24 c7 6 8 15 5 24z M153 122 c1 -12 6 -18 13 -19 c1 9 -4 16 -13 19z"/><path class="qf" d="M144 121 h18 l-2.5 13 h-13z"/>'
      + '<rect class="q1" x="26" y="134" width="160" height="8" rx="3"/><path class="w3" d="M14 20 H198" stroke-width="4"/>'
      + '<path class="qp" d="M20 22 H52 C50 60 56 100 48 150 q-6 4 -10 0 q-6 4 -12 0 q-4 3 -8 -1 C22 100 24 60 20 22Z M160 22 H192 C190 60 194 100 192 150 q-6 4 -11 0 q-6 4 -11 0 q-4 3 -8 -1 C166 100 162 60 160 22Z"/>'
      + '<path class="wj" d="M30 26 C32 70 28 110 30 148 M40 26 C44 70 40 110 40 150 M170 26 C168 70 172 110 170 148 M181 26 C183 70 180 110 182 150" stroke-width="1.5"/>';
  }

  /* Ana sayfa sahnesi (süs; aria-hidden): öğrenci masasında çalışır → ekrandan çıkan akış sırayla üç kartı açar
     (Bugün listesi tiklenir · gidişat çubukları yükselir · güçlü yan yıldızı parlar) → Paylaş → veli (telefon) ve öğretmen (tablet).
     12 sn'lik döngü, SVG'nin kendi zamanıyla (SMIL; Safari dahil). Hareketsiz tercihte animasyon öğeleri hiç eklenmez: sahne son karede durur.
     Sahnenin altındaki 4 adım (HTML, okunur yazı) aynı saate bağlıdır (svg.getCurrentTime). Sekme gizliyken saat durur. */
  var DONGU = 12;
  var ADIM_ZAMAN = [[1.4, 3.1], [3.1, 5.0], [5.0, 6.5], [6.5, 11.3]];
  var SAHNE_ADIM = ['Bugün ne çalışacağını görürsün', 'Çalışır, kaydedersin; gidişatın görünür', 'Güçlü yanını keşfedersin', 'İstersen veline ve öğretmenine gösterirsin'];
  function sahneSvg(hareket, vakit) {
    var T = DONGU;
    function kt(L) { return L.map(function (x) { return (Math.round(x / T * 10000) / 10000).toString(); }).join(';'); }
    /* a: belirip kalan öğe (opaklık). bas: görünme anı, sonda hepsi birlikte söner. */
    function bel(bas, sure) {
      if (!hareket) return '';
      sure = sure || 0.4;
      return '<animate attributeName="opacity" dur="' + T + 's" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="' + kt([0, bas, bas + sure, 11.2, 11.7, T]) + '"/>';
    }
    function kay(bas, dy) {
      if (!hareket) return '';
      return '<animateTransform attributeName="transform" type="translate" dur="' + T + 's" repeatCount="indefinite" values="0 ' + dy + ';0 ' + dy + ';0 0;0 0;0 ' + dy + '" keyTimes="' + kt([0, bas, bas + 0.45, 11.7, T]) + '"/>';
    }
    function ciz(bas, sure) {   // çizgi çizilir (pathLength=1)
      if (!hareket) return '';
      return '<animate attributeName="stroke-dashoffset" dur="' + T + 's" repeatCount="indefinite" values="1;1;0;0;1;1" keyTimes="' + kt([0, bas, bas + sure, 11.2, 11.7, T]) + '"/>';
    }
    function nokta(yol, bas, sure) {   // akış ışığı yol boyunca gider
      if (!hareket) return '';
      return '<circle r="6" fill="#B8FFE6"><animate attributeName="opacity" dur="' + T + 's" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="' + kt([0, bas, bas + 0.05, bas + sure, bas + sure + 0.15, T]) + '"/>'
        + '<animateMotion dur="' + T + 's" repeatCount="indefinite" path="' + yol + '" keyPoints="0;0;1;1" keyTimes="' + kt([0, bas, bas + sure, T]) + '" calcMode="linear"/></circle>';
    }
    function cubuk(x, h, bas) {
      var y = 108 - h;
      var a = hareket ? '<animate attributeName="height" dur="' + T + 's" repeatCount="indefinite" values="0;0;' + h + ';' + h + ';0" keyTimes="' + kt([0, bas, bas + 0.5, 11.7, T]) + '"/>'
        + '<animate attributeName="y" dur="' + T + 's" repeatCount="indefinite" values="108;108;' + y + ';' + y + ';108" keyTimes="' + kt([0, bas, bas + 0.5, 11.7, T]) + '"/>' : '';
      return '<rect x="' + x + '" y="' + y + '" width="14" height="' + h + '" rx="3" fill="#70E4C0">' + a + '</rect>';
    }
    function tik(x, y, bas) {
      return '<g opacity="1">' + bel(bas, 0.25) + '<circle cx="' + x + '" cy="' + y + '" r="7" fill="#70E4C0"/><path d="M' + (x - 3.5) + ' ' + y + ' l2.5 2.6 l4.6 -5" fill="none" stroke="#032027" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>';
    }
    var L1 = 'M318 258 C 350 258, 362 190, 418 128';
    var L2 = 'M474 82 L 496 82';
    var L3 = 'M610 82 L 632 82';
    var L4 = 'M688 128 C 690 185, 640 214, 566 214';
    var L5 = 'M532 214 C 512 218, 504 236, 503 264';
    var L6 = 'M566 228 C 610 236, 640 248, 662 270';
    var yaz = function (bas) {   // dizüstü ekranı: satırlar sırayla dolar
      return bel(bas, 0.3);
    };
    var isikli = vakit === 'aksam' || vakit === 'gece';
    var s = '<svg class="ks-ciz" viewBox="0 0 760 410" focusable="false" aria-hidden="true">'
      + '<defs><radialGradient id="ksLamba" cx="50%" cy="0%" r="100%"><stop offset="0" stop-color="#FFF4C8" stop-opacity=".5"/><stop offset="1" stop-color="#FFF4C8" stop-opacity="0"/></radialGradient>'
      + '<radialGradient id="ksIsik" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#B8FFE6" stop-opacity=".55"/><stop offset="1" stop-color="#B8FFE6" stop-opacity="0"/></radialGradient>'
      + '<radialGradient id="ksGece" gradientUnits="userSpaceOnUse" cx="330" cy="250" r="520"><stop offset="0" stop-color="#0B1026" stop-opacity="0"/><stop offset=".3" stop-color="#0B1026" stop-opacity=".1"/><stop offset="1" stop-color="#0B1026" stop-opacity=".36"/></radialGradient>'
      + '<radialGradient id="ksHale" gradientUnits="userSpaceOnUse" cx="337" cy="232" r="150"><stop offset="0" stop-color="#FFDF9E" stop-opacity=".5"/><stop offset=".45" stop-color="#FFDF9E" stop-opacity=".2"/><stop offset="1" stop-color="#FFDF9E" stop-opacity="0"/></radialGradient>'
      + '<linearGradient id="ksGun" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF" stop-opacity=".45"/><stop offset="1" stop-color="#FFF" stop-opacity="0"/></linearGradient></defs>'
      // oda (Odam ekranının diliyle): duvar, pencereden düşen gün ışığı, süpürgelik, ahşap zemin, halı. Işık sol üstten (pencere); gölgeler sağ alta.
      + '<rect class="qd" width="760" height="336"/>' + (vakit === 'gece' ? '' : '<path class="qu" d="M180 30 L430 336 H124 L34 138Z" fill="url(#ksGun)"/>')
      + '<rect class="qe" y="330" width="760" height="8"/><rect class="qy" y="338" width="760" height="72"/>'
      + '<path class="wz" d="M0 360 H760 M0 386 H760 M90 338 V360 M300 338 V360 M520 338 V360 M700 338 V360 M190 360 V386 M410 360 V386 M620 360 V386 M60 386 V410 M330 386 V410 M560 386 V410"/>'
      + '<ellipse class="qh" cx="212" cy="393" rx="198" ry="13"/><ellipse class="wk" cx="212" cy="393" rx="182" ry="9" stroke-width="1.5" opacity=".7"/>'
      + '<g class="qg"><ellipse cx="222" cy="392" rx="160" ry="5"/><ellipse cx="456" cy="391" rx="30" ry="4.5"/><ellipse cx="734" cy="391" rx="28" ry="4.5"/><ellipse cx="602" cy="392" rx="26" ry="4"/><ellipse cx="394" cy="392" rx="24" ry="4"/></g>'
      // pencere: cihazın saatine göre sabah / gündüz / akşam / gece
      + pencere(vakit, hareket)
      // duvar rafı: kitaplar ve saksı
      + '<rect class="qg" x="210" y="119" width="120" height="5" rx="2.5"/><rect class="q2" x="204" y="112" width="124" height="7" rx="2"/>'
      + '<rect class="qn" x="214" y="78" width="11" height="34" rx="1.5"/><rect class="qv" x="226" y="86" width="9" height="26" rx="1.5"/><rect class="qf" x="236" y="74" width="12" height="38" rx="1.5"/><rect class="qh" x="249" y="90" width="8" height="22" rx="1.5"/><rect class="q3" x="258" y="82" width="10" height="30" rx="1.5"/><rect class="qn" x="271" y="80" width="9" height="33" rx="1.5" transform="rotate(14 275 112)"/>'
      + '<path class="wk" d="M216 86 h7 M238 82 h8 M260 90 h6" stroke-width="2"/>'
      + '<path class="qb" d="M308 97 c-14 -4 -17 -18 -11 -27 c9 6 13 17 11 27z M308 97 c2 -14 10 -23 21 -23 c0 13 -8 21 -21 23z M307 97 c-4 -11 -2 -23 4 -31 c6 9 4 22 -4 31z"/><path class="qk" d="M298 96 h20 l-3 16 h-14z"/>'
      // sandalye
      + '<path class="q3" d="M64 310 h7 l-2 82 h-5z M130 310 h7 l2 82 h-5z"/><path class="q2" d="M58 227 q0 -6 5.5 -6 t5.5 6 V300 H141 q5 0 5 5 v2 q0 5 -5 5 H58Z"/><rect class="qn" x="69" y="238" width="7" height="46" rx="3.5"/>'
      // öğrenci: bacaklar
      + '<path class="wi" d="M98 300 H176" stroke-width="17"/><path class="wi" d="M178 304 V380" stroke-width="14"/><path class="qm" d="M170 379 h15 q15 1 17 11 h-32z"/><path class="wk" d="M171 390 h31" stroke-width="2"/>'
      // masa: ayaklar, çekmece, ön yüz, üst tabla
      + '<rect class="q3" x="158" y="312" width="8" height="80"/><rect class="q3" x="354" y="312" width="8" height="80"/>'
      + '<rect class="q2" x="302" y="312" width="52" height="58" rx="2"/><path class="w3" d="M306 341 H350 M322 327 h12 M322 355 h12" stroke-width="2"/>'
      + '<rect class="q2" x="150" y="302" width="218" height="11" rx="2"/><rect class="q1" x="146" y="298" width="226" height="6" rx="3"/>'
      // gövde
      + '<path class="qv" d="M104 252 q-3 -14 12 -14 l10 7z"/><path class="qv" d="M90 304 C 84 272, 96 246, 120 242 L 138 244 C 152 258, 152 284, 148 304 Z"/>'
      // baş
      + '<rect class="qt" x="122" y="228" width="11" height="14" rx="4"/><circle class="qt" cx="130" cy="214" r="20"/>'
      + '<path class="qc" d="M110 217 C 106 192, 126 184, 142 189 C 152 192, 156 201, 153 209 C 146 203, 136 202, 128 206 C 124 212, 121 221, 116 229 C 112 227, 110 222, 110 217 Z"/>'
      + '<circle cx="142" cy="215" r="1.8" fill="#2A2630"/><circle cx="145" cy="222" r="3" fill="#E58F7C" opacity=".4"/><path d="M140 224 Q 144 227 148 224" fill="none" stroke="#2A2630" stroke-width="1.5" stroke-linecap="round"/>'
      // sırt çantası, yer saksısı
      + '<path class="wn" d="M385 350 q6 -10 12 0" stroke-width="3"/><path class="qn" d="M375 392 V365 q0 -16 16 -16 t16 16 V392Z"/><rect class="qh" x="380" y="372" width="22" height="14" rx="4"/>'
      + '<path class="qb" d="M598 359 C580 345 578 323 586 307 C598 321 602 341 598 359Z M598 359 C600 335 612 319 628 315 C628 335 616 351 598 359Z M598 359 C592 341 596 317 604 301 C612 319 610 343 598 359Z"/><path class="qf" d="M581 358 h34 v6 h-3 l-4 28 h-20 l-4 -28 h-3z"/>'
      // kitaplar
      + '<rect class="qn" x="298" y="289" width="44" height="10" rx="2"/><rect class="qk" x="334" y="291" width="8" height="6"/><rect class="qf" x="302" y="279" width="36" height="10" rx="2"/><rect class="qk" x="331" y="281" width="7" height="6"/><rect class="qh" x="300" y="272" width="34" height="7" rx="2"/>'
      // lamba (ışığı: akşam, gece ve koyu temada)
      + '<g class="ql' + (isikli ? ' qx' : '') + '"><circle cx="337" cy="232" r="150" fill="url(#ksHale)"/><path d="M323 224 L345 230 L380 298 H262Z" fill="url(#ksLamba)"/></g>'
      + '<rect class="qn" x="344" y="294" width="24" height="5" rx="2.5"/><path class="wn" d="M356 294 V238 L343 222" stroke-width="3.5"/><circle class="qk" cx="356" cy="238" r="2.5"/><path class="qn" d="M327 208 L353 214 L346 230 L322 223Z"/><path d="M324 224 L345 230 q-11 7 -21 -6z" fill="#FFE39A"/>'
      // dizüstü
      + '<rect x="196" y="293" width="104" height="7" rx="2" fill="#0a303a" stroke="#70E4C0" stroke-width="2"/>'
      + '<rect x="226" y="226" width="92" height="66" rx="6" fill="#0a303a" stroke="#70E4C0" stroke-width="2.5"/>'
      + '<rect x="236" y="236" width="40" height="5" rx="2.5" fill="#70E4C0" opacity=".9"/>'
      + '<rect x="236" y="248" width="72" height="8" rx="3" fill="#70E4C0" opacity=".35">' + yaz(0.2) + '</rect>'
      + '<rect x="236" y="260" width="60" height="8" rx="3" fill="#70E4C0" opacity=".35">' + yaz(0.5) + '</rect>'
      + '<rect x="236" y="272" width="66" height="8" rx="3" fill="#70E4C0" opacity=".35">' + yaz(0.8) + '</rect>'
      + '<circle cx="272" cy="259" r="44" fill="url(#ksIsik)" opacity=".45"/>'
      // kol (yazıyor)
      + '<path class="wv" d="M128 254 L 160 284" stroke-width="12"/>'
      + '<g>' + (hareket ? '<animateTransform attributeName="transform" type="rotate" dur=".55s" repeatCount="indefinite" values="0 160 284;-4 160 284;0 160 284"/>' : '') + '<path class="wv" d="M160 284 L 206 292" stroke-width="10"/><circle class="qt" cx="210" cy="292" r="5.5"/></g>'
      // veli ve öğretmen (gövdeler; ellerindeki ekranlar gece katmanının üstünde çizilir)
      + '<g transform="translate(48 0)"><path class="wi" d="M395 346 V384 M413 346 V384" stroke-width="8"/><path class="qm" d="M387 384 h12 v6 h-16 q0 -5 4 -6z M409 384 h12 q4 1 4 6 h-16z"/>'
      + '<path class="qf" d="M386 302 C 386 284, 394 277, 404 277 C 414 277, 422 284, 422 302 L 426 350 H 382 Z"/><path class="qk" d="M398 278 l6 8 l6 -8z"/>'
      + '<circle class="qc" cx="391" cy="253" r="6.5"/><circle class="qt" cx="404" cy="262" r="14"/><path class="qc" d="M389 265 C 386 246, 402 240, 416 247 C 421 251, 421 258, 419 263 C 413 254, 400 254, 394 262 q-2 6 -5 3z"/>'
      + '<circle cx="411" cy="263" r="1.5" fill="#2A2630"/><path d="M408 270 q4 3 8 0" fill="none" stroke="#2A2630" stroke-width="1.4" stroke-linecap="round"/>'
      + '<path class="wf" d="M418 297 L 438 306" stroke-width="8"/><circle class="qt" cx="440" cy="307" r="4.5"/></g>'
      + '<path class="wi" d="M721 346 V384 M739 346 V384" stroke-width="8"/><path class="qm" d="M715 384 h12 v6 h-16 q0 -5 4 -6z M733 384 h12 v6 h-16 q0 -5 4 -6z"/>'
      + '<path class="qn" d="M712 300 C 712 280, 718 266, 728 266 C 740 266, 746 280, 746 300 L 748 350 H 710 Z"/><path class="qk" d="M722 267 l6 9 l6 -9z"/>'
      + '<circle cx="728" cy="250" r="14" fill="#C9966E"/><path class="qc" d="M714 251 C 712 236, 728 229, 740 237 L 743 247 C 735 242, 723 242, 717 253 q-3 2 -3 -2z"/>'
      + '<g fill="none" stroke="#2A2630" stroke-width="1.6"><circle cx="722" cy="251" r="4"/><circle cx="733" cy="251" r="4"/><path d="M726 251 H729"/></g>'
      // gece katmanı (yalnız koyu temada): lambadan uzaklaştıkça oda kararır
      + '<rect class="qo" width="760" height="410" fill="url(#ksGece)"/>'
      // akış çizgileri
      + '<g fill="none" stroke="#70E4C0" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="0">'
      + '<path pathLength="1" d="' + L1 + '">' + ciz(0.8, 0.7) + '</path><path pathLength="1" d="' + L2 + '">' + ciz(3.1, 0.25) + '</path>'
      + '<path pathLength="1" d="' + L3 + '">' + ciz(4.9, 0.25) + '</path><path pathLength="1" d="' + L4 + '">' + ciz(6.5, 0.8) + '</path>'
      + '<path pathLength="1" d="' + L5 + '">' + ciz(7.6, 0.7) + '</path><path pathLength="1" d="' + L6 + '">' + ciz(7.6, 0.7) + '</path></g>'
      // kart 1: Bugün listesi
      + '<g>' + bel(1.4) + '<g>' + kay(1.4, 10) + '<rect class="qg" x="363" y="45" width="114" height="88" rx="12"/><rect x="360" y="40" width="114" height="88" rx="12" fill="#0a303a" stroke="#70E4C0" stroke-width="2"/>'
      + '<rect x="372" y="52" width="46" height="6" rx="3" fill="#70E4C0"/>'
      + '<rect x="392" y="70" width="70" height="7" rx="3" fill="#70E4C0" opacity=".35"/><rect x="392" y="88" width="58" height="7" rx="3" fill="#70E4C0" opacity=".35"/><rect x="392" y="106" width="64" height="7" rx="3" fill="#70E4C0" opacity=".35"/>'
      + tik(379, 73, 2.0) + tik(379, 91, 2.4) + tik(379, 109, 2.8) + '</g></g>'
      // kart 2: gidişat
      + '<g>' + bel(3.2) + '<g>' + kay(3.2, 10) + '<rect class="qg" x="499" y="45" width="114" height="88" rx="12"/><rect x="496" y="40" width="114" height="88" rx="12" fill="#0a303a" stroke="#70E4C0" stroke-width="2"/>'
      + '<rect x="508" y="52" width="40" height="6" rx="3" fill="#70E4C0"/><path d="M508 108 H598" stroke="#17414b" stroke-width="2"/>'
      + cubuk(512, 18, 3.6) + cubuk(533, 28, 3.85) + cubuk(554, 24, 4.1) + cubuk(575, 40, 4.35) + '</g></g>'
      // kart 3: güçlü yan
      + '<g>' + bel(5.0) + '<g>' + kay(5.0, 10) + '<rect class="qg" x="635" y="45" width="112" height="88" rx="12"/><rect x="632" y="40" width="112" height="88" rx="12" fill="#0a303a" stroke="#F2C46B" stroke-width="2"/>'
      + '<rect x="644" y="52" width="44" height="6" rx="3" fill="#F2C46B"/>'
      + '<g>' + (hareket ? '<animateTransform attributeName="transform" type="rotate" dur="' + T + 's" repeatCount="indefinite" values="0 688 92;0 688 92;72 688 92;72 688 92" keyTimes="' + kt([0, 5.4, 6.1, T]) + '"/>' : '')
      + '<path d="M688 70 L694 85 L710 86 L697 96 L702 112 L688 103 L674 112 L679 96 L666 86 L682 85 Z" fill="#F2C46B"/></g>'
      + '<circle cx="714" cy="66" r="2.5" fill="#FFF4C8">' + bel(5.9, 0.2) + '</circle><circle cx="662" cy="114" r="2" fill="#FFF4C8">' + bel(6.0, 0.2) + '</circle></g></g>'
      // paylaş düğümü
      + '<g>' + bel(6.9, 0.3) + '<circle cx="549" cy="214" r="18" fill="#70E4C0"/><path d="M542 214 L556 206 M542 214 L556 222" stroke="#032027" stroke-width="2.4" stroke-linecap="round"/><circle cx="542" cy="214" r="3.4" fill="#032027"/><circle cx="557" cy="206" r="3.4" fill="#032027"/><circle cx="557" cy="222" r="3.4" fill="#032027"/>'
      + (hareket ? '<circle cx="549" cy="214" r="18" fill="none" stroke="#70E4C0" stroke-width="2"><animate attributeName="r" dur="' + T + 's" repeatCount="indefinite" values="18;18;34;34" keyTimes="' + kt([0, 7.2, 7.9, T]) + '"/><animate attributeName="opacity" dur="' + T + 's" repeatCount="indefinite" values="0;0;.9;0;0" keyTimes="' + kt([0, 7.2, 7.25, 7.9, T]) + '"/></circle>' : '') + '</g>'
      // veli: telefon elinde
      + '<g transform="translate(48 0)"><rect x="436" y="266" width="38" height="66" rx="8" fill="#0a303a" stroke="#70E4C0" stroke-width="2.5"/>'
      + '<rect x="442" y="278" width="26" height="40" rx="4" fill="#70E4C0" opacity=".85">' + bel(8.3, 0.35) + '</rect>'
      + '<path d="M448 300 l4 4 l8 -9" fill="none" stroke="#032027" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' + bel(8.6, 0.3) + '</path></g>'
      // öğretmen: tablet elinde
      + '<g><rect x="646" y="270" width="78" height="56" rx="7" fill="#0a303a" stroke="#70E4C0" stroke-width="2.5"/>'
      + '<rect x="654" y="278" width="62" height="40" rx="4" fill="#70E4C0" opacity=".85">' + bel(8.3, 0.35) + '</rect>'
      + '<g>' + bel(8.6, 0.3) + '<rect x="660" y="285" width="34" height="5" rx="2.5" fill="#032027"/><rect x="660" y="296" width="48" height="5" rx="2.5" fill="#032027" opacity=".6"/><rect x="660" y="307" width="40" height="5" rx="2.5" fill="#032027" opacity=".6"/></g>'
      + '<path class="wn" d="M714 296 L 722 307" stroke-width="8"/><circle cx="722" cy="309" r="4.5" fill="#C9966E"/></g>'
      // akış ışıkları
      + nokta(L1, 0.8, 0.7) + nokta(L2, 3.1, 0.25) + nokta(L3, 4.9, 0.25) + nokta(L4, 6.5, 0.8) + nokta(L5, 7.6, 0.7) + nokta(L6, 7.6, 0.7)
      + '</svg>';
    return s;
  }

  function sahneYap() {
    var YAVAS = hareketsiz() ? 0.6 : 1;   /* Sahne her zaman oynar (23.12); cihazda hareketi azaltma açıksa daha yavaş */
    var k = el('div', { class: 'ks-sahne', 'aria-hidden': 'true' });
    k.innerHTML = sahneSvg(true, vakitBul());
    var ol = el('ol', { class: 'ks-akis', 'aria-label': 'Masadayım nasıl işler' });
    var li = SAHNE_ADIM.map(function (t, i) { var x = el('li', null, el('span', { class: 'ks-akis-no', 'aria-hidden': 'true' }, String(i + 1)), el('span', null, t)); ol.appendChild(x); return x; });
    var svg = k.querySelector('svg'), saat = null, gizli = null;
    /* Sahne görünür olduğu sürece hiç durmadan döner; durdurma düğmesi yoktur. Ekranda değilken ya da sekme gizliyken bekler, görününce sürer (ayarla). */
    /* SMIL saati elle ilerletilir (en çok ~30 kare/sn; cihaz zorlanıyorsa ~15): tarayıcı her ekran karesinde (60 Hz) bütün sahneyi yeniden hesaplamasın, işlemci yükü yarıya iner. */
    var rid = 0, sonT = 0, ort = 16, aralik = 33;
    function adim(ts) {
      rid = 0;
      if (!svg) return;
      rid = window.requestAnimationFrame(adim);
      if (!sonT) { sonT = ts; return; }
      var dt = ts - sonT;
      if (dt < aralik - 3) return;
      sonT = ts; ort = ort * 0.8 + Math.min(dt, 200) * 0.2; aralik = ort > 48 ? 66 : 33;
      try { svg.setCurrentTime(svg.getCurrentTime() + Math.min(dt, 100) * YAVAS / 1000); } catch (e) { /* yok say */ }
    }
    function saatBas() { if (!rid && window.requestAnimationFrame) { sonT = 0; rid = window.requestAnimationFrame(adim); } }
    function saatDur() { if (rid) { window.cancelAnimationFrame(rid); rid = 0; } }
    function isaretle() {
      if (!svg || !svg.getCurrentTime) return;
      var t = svg.getCurrentTime() % DONGU, a = -1;
      ADIM_ZAMAN.forEach(function (z, i) { if (t >= z[0] && t < z[1]) a = i; });
      li.forEach(function (x, i) { x.classList.toggle('etkin', i === a); });
    }
    /* Sahne yalnız görünürken oynar: sekme gizliyse ya da sahne ekranın dışına kaydırıldıysa canlandırma ve işaretleme durur
       (zayıf telefonlarda boşuna işlemci harcanmaz, sayfa takılmaz); görününce kaldığı yerden sürer. */
    /* Görünürlük sahnenin ekrandaki konumundan hesaplanır (kaydırma/boyut değişince); sahne henüz sayfaya eklenmemişse oynar sayılır. */
    var bekleyen = null, ilkBakis = null;   // ilkBakis: aşağıdaki 700 ms'lik ikinci bakışın zamanlayıcısı; durdur() iptal eder (sayfadan hemen çıkılırsa sahne arkada oynamasın)
    function ekranda() {
      if (!k.isConnected) return true;
      var b = k.getBoundingClientRect(), h = window.innerHeight || document.documentElement.clientHeight;
      return b.bottom > 0 && b.top < h && b.width > 0;
    }
    function ayarla() {
      var oyna = ekranda() && !document.hidden;
      try { svg.pauseAnimations(); } catch (e) { /* yok say */ }
      if (oyna) saatBas(); else saatDur();
      if (oyna && !saat) { saat = setInterval(isaretle, 200); isaretle(); }
      else if (!oyna && saat) { clearInterval(saat); saat = null; }
    }
    function kaydi() { if (bekleyen) return; bekleyen = setTimeout(function () { bekleyen = null; ayarla(); }, 150); }
    gizli = ayarla;
    document.addEventListener('visibilitychange', gizli);
    window.addEventListener('scroll', kaydi, { passive: true, capture: true });
    window.addEventListener('resize', kaydi);
    window.addEventListener('focus', kaydi);
    window.addEventListener('pageshow', kaydi);
    ayarla(); ilkBakis = setTimeout(function () { ilkBakis = null; ayarla(); }, 700);   /* sahne sayfaya yerleştikten sonra bir kez daha bakılır */
    return { sahne: k, adimlar: ol, durdur: function () {
      saatDur(); if (saat) clearInterval(saat); saat = null; if (bekleyen) clearTimeout(bekleyen); if (ilkBakis) { clearTimeout(ilkBakis); ilkBakis = null; }
      window.removeEventListener('scroll', kaydi, { capture: true }); window.removeEventListener('resize', kaydi);
      window.removeEventListener('focus', kaydi); window.removeEventListener('pageshow', kaydi);
      if (gizli) document.removeEventListener('visibilitychange', gizli);
    } };
  }


  /* Alt sayfa çizimleri (js/cekirdek/karsilamaciz.js): açılışta yüklenmez; tanıtım açıldıktan sonra boşta ya da ilk alt sayfada bir kez istenir. */
  var cizSoz = null;
  function cizYukle() {
    return cizSoz || (cizSoz = new Promise(function (coz, ret) {
      var e = el('script', { src: (CM.KOK || '') + 'js/cekirdek/karsilamaciz.js' });
      e.onload = function () { if (CM.karsilamaCiz) coz(); else ret(); };
      e.onerror = function () { cizSoz = null; if (e.parentNode) e.parentNode.removeChild(e); ret(); };
      document.head.appendChild(e);
    }));
  }
  /* Sayfa tamamen yüklendikten 1,5 sn sonra önden istenir: alt sayfaya geçildiğinde çizim hazır olur, açılışla yarışmaz. */
  function cizOnden() {
    if (CM.karsilamaCiz || cizSoz) return;
    var f = function () { setTimeout(function () { if (!CM.karsilamaCiz) cizYukle().then(null, function () { /* çevrimdışı: çizimsiz */ }); }, 1500); };
    if (document.readyState === 'complete') f(); else window.addEventListener('load', f, { once: true });
  }

  var acik = false;
  /* Sekme kaydından iniş (kapı 286, ikinci tur). Tanıtımda sekme değişince geçmişe bir girdi eklenir ({ ksSayfa }, gecmisYaz). Tanıtım kapalıyken o girdinin üstünde DURULMAZ:
     durulsa kişinin ilk Geri'si ekranda hiçbir şey değiştirmez, "Hakkında" her açılışta bir boş adım daha biriktirirdi. Bir adım geri, tanıtımın açıldığı girdiye inilir.
     Girdiye üç yoldan gelinir: tanıtım orada kapanır (kapat); kişi İleri der; sayfa orada yeniden yüklenir ("Hakkında" açıkken yenileme ya da "Veli masası →" deyip Geri dönme: kabuk.js, basla).
     kayittanIn(bekle) → Promise, iniş bitince çözülür: ardından açılan pencere ("Masanı kur") kendi girdisini ancak o zaman ekler, iki iş yarışmaz.
     bekle: girdinin üstünde bir pencere vardı, onun kapanırken yaptığı geri adımı sürüyor; önce o biter. Adres değişmez, hiçbir kayıt yazılmaz. */
  var inisBekler = [];
  function girdiDurumu() { try { return window.history.state; } catch (e) { return null; } }
  function sekmeKaydinda() { var g = girdiDurumu(); return !!(g && (g.ksSayfa || g.ksHak)); }   // ksHak: “Hakkında”nın açılış girdisi (aşağıda gecmisYaz); tanıtım kapalıyken onun üstünde de durulmaz
  function birGeri() { if (CM.ui && CM.ui.geriAdim) CM.ui.geriAdim(); else window.history.back(); }
  /* Girdinin ilerisinde başka bir sayfa var mı ("Hakkında"daki bağlantıyla gidilip dönülmüş)? Buraya aynı sayfada yalnız İleri ile gelinir; öyleyse o sayfaya geçilir, İleri de boşa gitmez.
     Tarayıcı bunu bildirmiyorsa (navigation yok) hayır sayılır: açılış girdisinde kalınır. */
  function ilerideSayfa() { try { var n = window.navigation, s = n.entries()[n.currentEntry.index + 1]; return !!s && !s.sameDocument; } catch (e) { return false; } }
  function kayittanIn(bekle) {
    return new Promise(function (coz) {
      if (acik || !(sekmeKaydinda() || (bekle && girdiDurumu()))) { coz(); return; }
      inisBekler.push(coz); setTimeout(coz, 1000);   // geçmiş adımı gelmezse açılış yine de sürer
      if (sekmeKaydinda()) birGeri();
    });
  }
  window.addEventListener('popstate', function () {
    if (acik) return;
    if (sekmeKaydinda()) { if (ilerideSayfa()) window.history.forward(); else birGeri(); return; }
    inisBekler.splice(0).forEach(function (coz) { coz(); });
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) kayittanIn(); });   // tarayıcı sayfayı bellekten getirdi
  function trTarih(s) {
    if (!s) return '';
    try { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return s; }
  }
  function bugunStr() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  var sinavVeri = null;
  function sinavYukle() {
    if (sinavVeri) return Promise.resolve(sinavVeri);
    var yol = (CM.KOK || './') + 'veri/sinavlar.json';
    return fetch(yol).then(function (y) { if (!y.ok) throw new Error('yok'); return y.json(); }).then(function (v) { sinavVeri = v; return v; });
  }

  CM.karsilama.ac = function (o) {
    o = o || {};
    if (acik) return Promise.resolve();
    acik = true;
    return new Promise(function (coz) {
      var url = adres();
      var onceki = document.activeElement;
      var y0 = window.pageYOffset || 0;
      var gizliDinle = null;
      var kok = el('div', { id: 'karsilama', class: 'ks', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Masadayım tanıtımı' });
      var ic = el('div', { class: 'ks-ic' });
      /* "Geç" düğmeleri okunan sekmeye göre değişir: Veli → veli masası, Öğretmen → öğretmen masası, öğrenci sekmeleri → masa.
         Gidilecek yer bulunduğumuz sayfaysa karşılama kapanır; değilse o sayfaya gidilir (veli öğretmen masasına yönlendirilmez). */
      var EV = (document.body && document.body.getAttribute('data-ks')) || 'masa';
      /* Rol sorusu (22.12): o.rolSoru = {zorunlu, kayitli}. zorunlu: tanıtımı ana ekrandaki uygulama, cihazda masa yokken açtı; çıkış yalnız rol seçimidir
         (üst çubukta "Masama geç" çizilmez, Esc kapatmaz: kimse rol seçmeden "Masanı kur" şifre penceresine düşmez). kayitli: veli ve öğretmen düğmesi "Bu cihazda kaydınız var" diye işaretlenir. */
      var RS = o.rolSoru || {}, ZOR = !!RS.zorunlu, R = CM.rol || null;
      function gorulduYaz() { try { if (o.anahtar && CM.veri && CM.veri.hizli) CM.veri.hizli.koy(o.anahtar, new Date().toISOString().slice(0, 10)); } catch (e) { /* yok say */ } }
      function rolSec(rol) {
        if (!R) { if ((rol === 'masa' ? 'masa' : rol) === EV) kapat(); else window.location.href = (CM.KOK || './') + (rol === 'masa' ? '' : rol + '/'); return; }
        if (rol === 'masa' && EV === 'masa') { masaSecKok(true); return; }
        if (rol === EV) { R.yaz(rol); kapat(); return; }
        gorulduYaz();
        R.sec(rol, { degistir: ZOR, sessiz: true });
      }
      /* Kök sayfada masa seçildi ("Sınava hazırlanıyorum" ya da "Masama geç"). Bu cihazda veli ya da öğretmen kaydı (ya da rolü) varsa ve profil yoksa önce sorulur:
         masa yoksa "Kendi masanız"; adı konmamış eski bir masa varsa uyarı (velinin adı çocuğun kayıtlarına konmasın). Kayıt yalnız okunur.
         bilincli: rol sorusunun yanıtı (işaret yazılır); değilse işaret yalnız hiç yokken yazılır (seçilmiş bir rolü "Masama geç" değiştirmez). */
      function masaSecKok(bilincli) {
        /* Masa zaten varsa (profil) işaret şimdi yazılır. Yoksa yalnız oturum onayı konur; 'masa' işareti masa gerçekten kurulunca yazılır (kisi.js):
           "Masanı kur"u yarıda bırakan kişi sonraki açılışta yine rol sorusunu görür. */
        function gec() { if (R) { if (R.profilVar()) { if (bilincli || !R.al()) R.yaz('masa'); } else R.masaOnay.yaz(); } kapat(); }
        var V = CM.veri;
        if (!R || CM.ornekKip || R.profilVar() || !V || !V.hazirla) { gec(); return; }
        V.hazirla().then(function () {
          var once = R.al(), baskasi = once === 'veli' || once === 'ogretmen' || R.kayitVar('veli') || R.kayitVar('ogretmen');
          if (V.kalici === false || !baskasi) { gec(); return; }
          var adsiz = V.masaVar();
          (adsiz ? R.adsizSor() : R.kendiMasaSor(true)).then(function (evet) { if (evet) { if (adsiz) R.adsizOnay = true; bilincli = true; gec(); } });
        }, gec);
      }
      var ETIKET = { masa: 'Masama geç →', veli: 'Veli masası →', ogretmen: 'Öğretmen masası →' };
      function hedefi(kod) { return kod === 'veli' ? 'veli' : kod === 'ogretmen' ? 'ogretmen' : (kod === 'yonetici' || kod === 'soz') ? EV : 'masa'; }
      /* Zorunlu rol sorusunda ilk ekrana (rol sorusuna) dönüş: Esc ve rol seçimi sayılmayan sayfaların sonundaki düğme. */
      function ilkEkranaDon() {
        if (etkin !== 'ana') { sayfaAc('ana', true); return; }
        if (CM.kay) CM.kay(0, false); else window.scrollTo(0, 0);
        var rh = kok.querySelector('.ks-h1'); if (rh) { try { rh.focus({ preventScroll: true }); } catch (e2) { /* yok say */ } }
      }
      function gecis2(kod) {
        var h = hedefi(kod);
        /* Zorunlu kipte yalnız öğrenci, yetişkin, veli ve öğretmen sayfasının düğmesi rol yanıtıdır. Ana sayfa, sınavlar, okullar ve sözümüz sayfasının
           sonundaki düğme rol SEÇMEZ: rol sorusuna döndürür (okul yöneticisi rol seçmeden "Masanı kur"a düşmesin). */
        if (ZOR && !/^(ogrenci|yetiskin|veli|ogretmen)$/.test(kod)) return { ad: 'Rol seçimine dön', f: ilkEkranaDon };
        /* "Masama geç": henüz rol seçilmemişse (ya da tanıtım rol sorusu için açıldıysa) bu da bir rol yanıtıdır. Seçilmiş bir rolü değiştirmez. */
        if (h === EV) return { ad: o.son || ETIKET[h], f: function () { if (EV === 'masa' && !o.son) masaSecKok(ZOR); else kapat(); } };
        return { ad: ETIKET[h], f: function () {
          gorulduYaz();
          if (ZOR && R) { R.sec(h, { degistir: true, sessiz: true }); return; }
          /* Veli masasından ya da öğretmen masasından masaya: "Rol değiştir"deki aynı soru (masa yoksa "Kendi masanız", adı konmamış eski masa varsa uyarı). Seçilmiş rol değişmez. */
          if (h === 'masa' && R && EV !== 'masa') { R.sec('masa', { yazma: true }); return; }
          if (h !== 'masa') { try { window.sessionStorage.setItem('cm-tanitim-goruldu', h); } catch (e) { /* yok say */ } }   // aynı tanıtım öbür sayfada ikinci kez açılmasın
          /* Masaya '?masa' ile gidilir: rolü veli ya da öğretmen olan cihazda kök sayfa geri atmaz. Tanıtım az önce görüldü: kök sayfa yeniden göstermez. */
          if (h === 'masa') { try { window.sessionStorage.setItem('cm-tanitim-oturum', '1'); } catch (e) { /* yok say */ } }
          window.location.href = (CM.KOK || './') + (h === 'masa' ? '?masa' : h + '/');
        } };
      }
      var gec = el('button', { type: 'button', class: 'dugme ana ks-gec-ust' }, o.son || ETIKET[EV]);
      var gecF = function () { kapat(); };
      var nav = el('nav', { class: 'ks-nav', 'aria-label': 'Sayfalar' });
      var navDugme = {}, etkin = null;
      SAYFALAR.forEach(function (x) {
        var d = el('button', { type: 'button', class: 'ks-nav-dugme' }, x[1]);
        d.addEventListener('click', function () { sayfaAc(x[0], true); });
        d.addEventListener('focus', function () { var n = nav.getBoundingClientRect(), r = d.getBoundingClientRect(); if (r.right > n.right - 8) nav.scrollLeft += r.right - n.right + 8; else if (r.left < n.left + 8) nav.scrollLeft -= n.left + 8 - r.left; });   // klavyeyle gelinen sekme kenarda yarım kalmaz
        navDugme[x[0]] = d; if (x[0] !== 'ana' && x[0] !== 'yetiskin') nav.appendChild(d);   // ana sayfaya soldaki logo, çalışan adaya Öğrenci sayfasının sonu götürür
      });
      var atlaD = el('button', { type: 'button', class: 'atla ks-atla' }, 'İçeriğe geç');   // klavyede ilk durak; öbür sayfalardaki bağlantının aynısı
      atlaD.addEventListener('click', function () { var h = ekran.querySelector('.ks-h1'); if (h) { h.focus(); } });
      kok.appendChild(atlaD);
      kok.appendChild(el('div', { class: 'ks-bar' }, el('div', { class: 'ks-bar-ic' },
        el('button', { type: 'button', class: 'ks-bar-ad', 'aria-label': 'Ana sayfa' }, logo('ks-logo-k'), el('span', null, 'Masadayım')),
        nav, el('div', { class: 'ks-bar-sag' }, ZOR ? null : gec, CM.veri && CM.veri.temaDugmesi ? CM.veri.temaDugmesi() : null))));   // belgede de ekrandaki sıra: önce düğme, sonra tema (Tab sırası)
      kok.querySelector('.ks-bar-ad').addEventListener('click', function () { sayfaAc('ana', true); });
      kok.appendChild(ic);
      var ekran = el('div', { class: 'ks-ekran' });
      var seritIc = icSerit(ortam(), url + (EV === 'masa' ? '' : EV + '/'));   // uygulama içi pencere: kayıt girmeden önce tarayıcıya yönlendir
      if (seritIc) ic.appendChild(seritIc);
      ic.appendChild(ekran);

      /* ---- ortak parçalar ---- */
      /* ciz: alt sayfanın başlık çizimi (süs). Kutunun yeri baştan ayrılıdır (CSS: .ks-res, 3/2); çizim dosyası tembel gelir, gelmezse kutu boş kalır. */
      function baslik(ust, h, alt, ciz) {
        var k = el('header', { class: 'ks-sayfa-bas' }), y = ciz ? el('div', { class: 'ks-bas-yazi' }) : k;
        if (ust) y.appendChild(el('p', { class: 'ks-ust-etiket' }, ust));
        y.appendChild(el('h1', { class: 'ks-h1', tabindex: '-1' }, h));
        if (alt) y.appendChild(el('p', { class: 'ks-ana' }, alt));
        if (ciz) {
          var r = el('div', { class: 'ks-res', 'aria-hidden': 'true' });
          k.classList.add('ks-resli'); k.appendChild(y); k.appendChild(r);
          if (CM.karsilamaCiz) r.innerHTML = CM.karsilamaCiz(ciz);
          else cizYukle().then(function () { r.innerHTML = CM.karsilamaCiz(ciz); }, function () { /* çizimsiz kalır */ });
        }
        return k;
      }
      function bolum(h2, sinif) { var s = el('section', { class: 'ks-bolum' + (sinif ? ' ' + sinif : '') }); if (h2) s.appendChild(el('h2', null, h2)); return s; }
      function adimlar(L) {
        var ol = el('ol', { class: 'ks-adimlar' });
        L.forEach(function (a, i) {
          var b = typeof a === 'string' ? null : a.b, m = typeof a === 'string' ? a : a.m;
          ol.appendChild(el('li', null, el('span', { class: 'ks-adim-no', 'aria-hidden': 'true' }, String(i + 1)), el('div', null, b ? el('b', null, b) : null, el('span', null, m))));
        });
        return ol;
      }
      function maddeler(L) {
        var ul = el('ul', { class: 'ks-madde' });
        L.forEach(function (m) {
          var li = el('li', null, el('span', null, m.t || m));
          if (m.y) li.appendChild(el('span', { class: 'ks-yakinda' }, 'Planlandı'));
          ul.appendChild(li);
        });
        return ul;
      }
      /* Sık sorulanlar: vitrindeki departman kartları gibi numaralı kartlar; her kart yalnız kendisi açılır, "Tümünü aç" hepsini açar. */
      var skSay = 0;
      function sss(L, h) {
        var k = el('div', { class: 'ks-ss-kap' });
        var tum = el('button', { type: 'button', class: 'ks-sk-tum', 'aria-pressed': 'false' }, 'Tümünü aç');
        k.appendChild(el('div', { class: 'ks-sk-bas' }, el('div', null, el('h2', null, h || 'Sık sorulanlar')), tum));
        var izg = el('div', { class: 'ks-sk' }), kartlar = [];
        function ac(kart, d) { kart.classList.toggle('acik', d); kart.firstChild.setAttribute('aria-expanded', d ? 'true' : 'false'); }
        function tumYaz() { var hep = kartlar.every(function (x) { return x.classList.contains('acik'); }); tum.setAttribute('aria-pressed', hep ? 'true' : 'false'); tum.textContent = hep ? 'Tümünü kapat' : 'Tümünü aç'; }
        L.forEach(function (x, i) {
          var id = 'ksSk' + (++skSay), no = ('0' + (i + 1)).slice(-2);
          var cvp = el('p', null, x.a);
          if (x.y) cvp.appendChild(el('span', { class: 'ks-yakinda' }, 'Planlandı'));
          var dug = el('button', { type: 'button', 'aria-expanded': 'false', 'aria-controls': id },
            el('span', { class: 'ks-sk-no' }, no), el('span', { class: 'ks-sk-q' }, x.q), el('span', { class: 'ks-sk-arti', 'aria-hidden': 'true' }));
          var kart = el('article', { class: 'ks-sk-k' }, dug, el('div', { class: 'ks-sk-ic', id: id }, el('div', null, cvp)));
          dug.addEventListener('click', function () { ac(kart, !kart.classList.contains('acik')); tumYaz(); });
          kartlar.push(kart); izg.appendChild(kart);
        });
        tum.addEventListener('click', function () { var d = tum.getAttribute('aria-pressed') !== 'true'; kartlar.forEach(function (x) { ac(x, d); }); tumYaz(); });
        k.appendChild(izg);
        CM.orgu(izg, 14);
        k.appendChild(bizeYaz());
        return k;
      }
      /* Tek kanal "Bize yaz" (13.12): soru, öneri ve sorun aynı pencerede (sorun.js). E-posta kişinin kendi uygulamasında açılır;
         açılmazsa pencerede metni kopyalama yolu var. sorun.js yüklenmediyse düz e-posta bağlantısı. */
      /* Pencere ve destek kartı kime "siz" der? Veli ve öğretmen sayfasının tanıtımında sayfanın kendisi belirler; ana sayfanın tanıtımında Veli, Öğretmen ve Okul sekmesi.
         Bu cihazda kurulu öğrenci masası varsa ana sayfanın tanıtımı hep öğrenci metniyle açılır: yazan büyük olasılıkla öğrencidir, onun yardım yolu eksilmesin.
         Tanıtımda kimin yazdığı bilinmez: hiçbirinde e-posta sorulmaz. */
      function yazanKim() {
        if (EV === 'veli') return { ekran: 'veli', siz: true, rehber: CM.veliRehber ? function () { kapat(); CM.veliRehber(); } : null };
        if (EV === 'ogretmen') return { ekran: 'ogretmen', siz: true };
        var masa = false;
        try { masa = CM.rol && CM.rol.masaVar ? CM.rol.masaVar() : !!(CM.veri && CM.veri.masaVar && CM.veri.masaVar()); } catch (e) { masa = false; }
        return !masa && /^(veli|ogretmen|yonetici)$/.test(etkin || '') ? { ekran: 'tanitim', siz: true } : { ekran: 'tanitim' };
      }
      function bizeYaz() {
        var ADR = 'merhaba@kahyonmasa.com.tr', kim = yazanKim();
        var d = CM.sorun ? CM.sorun.dugme(Object.assign({ sinif: 'dugme ana', ad: 'Bize yaz' }, kim))
          : el('a', { class: 'dugme ana', href: 'mailto:' + ADR + '?subject=' + encodeURIComponent('Masadayım') }, 'Bize yaz');
        return el('div', { class: 'ks-yaz' },
          el('div', null, el('h3', null, kim.siz ? 'Sorunuzun cevabı burada yok mu?' : 'Sorunun cevabı burada yok mu?'),
            el('p', null, 'Soru, öneri ya da bir sorun: hepsini tek yerden ' + (kim.siz ? 'yazın' : 'yaz') + '. Sık gelen soruları bu listeye ekleriz.')),
          el('div', { class: 'dugmeler' }, d),
          el('p', { class: 'ks-yaz-soz' }, kim.siz ? 'Ekibimiz okur; cevap isterseniz e-postayla yazın.' : 'Ekibimiz okur; cevap istersen e-postayla yaz.'));
      }
      function payYap(h, kod) {
        var kopya = sayfaAdresi(url, kod);   // kartın tek adresi: kopyalanan bağlantı, karekod ve yazılı adres aynıdır (veli → /veli/, öğretmen → /ogretmen/, okul → /okul/)
        var pay = bolum(h || 'Masadayım’ı göstermek için', 'ks-pay');
        pay.appendChild(el('p', null, 'Bağlantıyı gönderin ya da karekodu telefonla okutun. İsterseniz tek sayfalık özeti yazdırın.'));
        var durum = el('p', { class: 'ks-durum', role: 'status' });
        var dk = el('button', { type: 'button', class: 'dugme ikinci' }, 'Bağlantıyı kopyala');
        dk.addEventListener('click', function () { kopyala(kopya).then(function (t) { durum.textContent = t ? (kopya === url ? 'Bağlantı kopyalandı.' : 'Bağlantı kopyalandı: ' + kopya.replace(/^https?:\/\//, '')) : 'Kopyalanamadı. Adres: ' + kopya; }); });
        var yd = el('button', { type: 'button', class: 'dugme ikinci' }, 'Yazdır (tek sayfa)');
        yd.addEventListener('click', function () {
          /* yalnız tek sayfalık özet basılsın (CSS: body.ks-tek); yazdırma bitince sayfanın kendi baskısına dönülür */
          document.body.classList.add('ks-tek');
          var geri = function () { document.body.classList.remove('ks-tek'); window.removeEventListener('afterprint', geri); };
          window.addEventListener('afterprint', geri);
          try { window.print(); } catch (e) { geri(); durum.textContent = 'Bu tarayıcı yazdırmayı açamadı.'; }
          setTimeout(geri, 60000);
        });
        pay.appendChild(el('div', { class: 'ks-pay-ic' }, qrYap(kopya, 160), el('div', { class: 'ks-pay-yan' }, el('p', { class: 'ks-url' }, kopya), el('div', { class: 'dugmeler' }, dk, yd), durum)));
        return pay;
      }
      function gecis(hedef, metin) {
        var d = el('button', { type: 'button', class: 'ks-ileri' }, el('span', { class: 'ks-ileri-ust' }, metin || 'Sıradaki sayfa'), el('span', { class: 'ks-ileri-ad' }, hedef[1] + ' →'));
        d.addEventListener('click', function () { sayfaAc(hedef[0], true); });
        return d;
      }
      /* Seçilen sınavın örnek masası: [kod, ad]. Üç örnek masa var (kpss, yks, lgs); öbür sınavlar en yakın örneği açar, seçim yoksa KPSS. */
      function ornekHedef(kod) {
        var o2 = ORNEK_ILK.hasOwnProperty(kod) ? ORNEK_ILK[kod].ornek : 'kpss';
        return [o2, SINAV_SAYFA.filter(function (x) { return x[1] === o2; })[0][0]];
      }
      var sonOrnekYaz = null;   // yalnız ana sayfa çizilince dolar (sayfaSonu); sayfa değişince boşalır (sayfaAc)
      function sayfaSonu(kod) {
        var i = SAYFALAR.map(function (x) { return x[0]; }).indexOf(kod);
        var son = el('div', { class: 'ks-son' });
        if (i >= 0 && i < SAYFALAR.length - 1) son.appendChild(gecis(SAYFALAR[i + 1]));
        var g2 = gecis2(kod), gec2 = el('button', { type: 'button', class: 'dugme ana ks-gec' }, g2.ad);
        var gecKurKod = null;   // yalnız ana sayfada dolar (aşağıda): doluyken düğme denetmedeki "<AD> masamı kur" ile aynı adrese gider
        gec2.addEventListener('click', function () { if (gecKurKod) window.location.href = (CM.KOK || './') + '?sinav=' + gecKurKod; else g2.f(); });
        son.appendChild(gec2);
        /* Ana sayfa (dördüncü tur): denetmede sınav seçildiyse asıl düğme de denetmedekiyle aynı ada ve aynı adrese geçer ("LGS masamı kur" → ?sinav=lgs); yanındaki örnek düğmesi
           seçimi bilirken asıl düğme düşürmesin. YALNIZ kök sayfada, zorunlu rol kipi ve örnek kip dışında, düğmenin adı "Masama geç →" iken ve cihazda profil YOKKEN
           (rol.js profilVar; denetmedeki düğmenin kuruluma vardığı durum). Öbür her durumda düğme bugünkü gibidir. Yeni düğüm eklenmez: aynı düğmenin adı ve gittiği yer değişir;
           hiçbir şey saklanmaz, adreste ne olacağına rol.js karar verir (sinavIsle). */
        var gecKurOlur = kod === 'ana' && EV === 'masa' && !ZOR && !o.son && !!R && !CM.ornekKip;
        if (hedefi(kod) === 'masa') {   // kurulum yapmadan, uydurma kayıtlarla
          var sonOrn = el('a', { class: 'dugme ks-ornek', href: (CM.KOK || './') + '?ornek=kpss' }, 'Örnek masaya bak');
          /* Ana sayfa (üçüncü tur): sayfadaki üç örnek masa bağlantısı aynı masayı açar ve adını yazar. Denetmede seçilen sınavın örneği; seçilmediyse KPSS (ornekHedef). */
          if (kod === 'ana') {
            sonOrnekYaz = function (k2) {
              var h = ornekHedef(k2); sonOrn.textContent = h[1] + ' örnek masasına bak'; sonOrn.setAttribute('href', (CM.KOK || './') + '?ornek=' + h[0]);
              if (!gecKurOlur) return;
              var ad2 = k2 && ORNEK_ILK.hasOwnProperty(k2) ? (SINAV_SAYFA.filter(function (x) { return x[1] === k2; })[0] || [])[0] : null, kur2 = false;
              try { kur2 = !!ad2 && !R.profilVar(); } catch (e) { kur2 = false; }
              gecKurKod = kur2 ? k2 : null;
              var ad3 = kur2 ? ad2 + ' masamı kur' : g2.ad;
              if (gec2.textContent !== ad3) gec2.textContent = ad3;
            };
            sonOrnekYaz(null);
          }
          son.appendChild(sonOrn);
        }
        /* Alt bilgi: gruplu, sade (13.12) */
        function grup(baslik, L, sinif) {
          var ul = el('ul', null);
          L.forEach(function (x) { ul.appendChild(el('li', null, el('a', x[2] ? { href: x[0], target: '_blank', rel: 'noopener' } : { href: x[0] }, x[1]))); });
          return el('div', { class: 'ks-alt-grup' + (sinif ? ' ' + sinif : '') }, el('p', { class: 'ks-alt-baslik' }, baslik), ul);
        }
        /* Ana sayfa (kapı 287; KESIN.md bölüm 13, kısaltma sırası 1): telefonda sekiz çalışma programı bağlantısı kapalı bölümdür (telKapali), öbür üç grup iki sütuna dizilir (CSS .dn-baglar-sik).
           Öbür tanıtım sayfalarında sayfa sonu eskisi gibidir: ne düğme eklenir ne sınıf. Geniş ekranda ana sayfada da görünüş aynıdır. */
        var gSinav = grup('Sınavlar', SINAV_SAYFA.map(function (x) { return [sinavSayfaYol(x[1]), x[0] + ' çalışma programı']; }), 'ks-alt-sinav');
        if (kod === 'ana') telKapali(gSinav, gSinav.lastChild, 'Sekiz sınavın çalışma programı');
        son.appendChild(el('nav', { class: 'ks-baglar' + (kod === 'ana' ? ' dn-baglar-sik' : ''), 'aria-label': 'Diğer sayfalar' },
          gSinav,
          grup('Masa', [[(CM.KOK || '') + 'nasil/#' + (kod === 'veli' ? 'veli' : kod === 'ogretmen' || kod === 'yonetici' ? 'ogretmen' : 'ogrenci'), 'Nasıl kullanılır?'], [(CM.KOK || '') + 'yazilar/', 'Masa Bülteni'], [(CM.KOK || '') + 'yenilikler/', 'Yenilikler']]),
          grup('Veli ve öğretmen', [[(CM.KOK || '') + 'veli/', 'Veli masası'], [(CM.KOK || '') + 'ogretmen/', 'Öğretmen masası']]),
          grup('Güven', [[(CM.KOK || '') + 'gizlilik/', 'Gizlilik ve KVKK'], [(CM.KOK || '') + 'kullanim/', 'Kullanım koşulları'], ['https://kahyon.com.tr/', 'Kahyon’u tanı', 1]])));
        /* Sosyal: yalnız iki logo düğmesi (yazısız; adı aria-label ve title'da) */
        function sosyal(ad, href, etiket, svg) { var a = el('a', { class: 'ks-sosyal-dugme', href: href, target: '_blank', rel: 'noopener', 'aria-label': etiket + ', yeni sekmede açılır', title: etiket }); a.innerHTML = svg; return a; }
        son.appendChild(el('div', { class: 'ks-sosyal' }, el('span', { class: 'ks-sosyal-yazi' }, 'Bizi takip et'),
          sosyal('ig', 'https://kahyonmasa.com.tr/instagram/', 'Instagram’da Masadayım', '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor"/></svg>'),
          sosyal('li', 'https://www.linkedin.com/showcase/masadayim', 'LinkedIn’de Masadayım', '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="3.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="8.3" r="1.3" fill="currentColor"/><path d="M6.9 10.6h2.2V17H6.9z" fill="currentColor"/><path d="M11 10.6h2.1v.9c.4-.7 1.2-1.1 2.2-1.1 1.9 0 2.7 1.2 2.7 3.1V17h-2.2v-3.1c0-.9-.3-1.5-1.1-1.5-.9 0-1.5.6-1.5 1.7V17H11z" fill="currentColor"/></svg>')));
        return son;
      }
      function rolBul(kod) { return ROLLER.filter(function (x) { return x.kod === kod; })[0]; }

      /* ---- telefon turu: masanın gerçek ekranları (13.12) ----
         Solda 5 adım, ortada telefon çerçevesinde gerçek ekran görüntüsü, sağda açıklama + PC'de karekod.
         Görünürken 5 sn'de bir kendiliğinden ilerler; bir adıma dokunulunca durur. Hareket azaltılmışsa hiç ilerlemez.
         Kapı 276: telefon turu Öğrenci sayfasındadır (rolSayfa). Ana sayfada aynı beş ekran kısa şerit olarak durur (ekranSeridi):
         başlık b, cümle s (ana sayfa cümlesi; anlamı tek başına taşır). k ve m telefon turunun metinleridir, değişmedi. Dosya adları ve ölçüler EKRAN_GORSEL tablosunda. */
      var TUR = [
        { r: 'deneme', b: 'Denemeler', s: 'Doğru ve yanlışını yaz; netini masa hesaplasın.', k: 'Denemeni gir, değişimi gör.', m: 'Doğru, yanlış ve boşunu yazarsın; masa netini hesaplar, önceki denemelerinle karşılaştırır ve en çok ilerlediğin dersi söyler. Kimseyle kıyaslamaz.' },
        { r: 'plan', b: 'Haftalık plan', s: 'Planı masa önersin, sen düzelt.', k: 'Planı masa önersin, sen düzelt.', m: 'Sınavına ve boş günlerine göre haftalık planı çıkarır. Çalıştıkça çubuklar dolar; yetişmeyen gün sonraki haftaya yük olmaz.' },
        { r: 'konu', b: 'Konular', s: 'Bitirdiğini işaretle; tekrar gününü masa hatırlatsın.', k: 'Bitirdiğin konuyu işaretle.', m: 'Sınavının bütün konuları hazır. Bitirdiğini işaretlersin; masa tekrar günlerini sana hatırlatır.' },
        { r: 'odak', b: 'Odak modu', s: 'Sayacı başlat, telefonu bırak.', k: 'Sayacı başlat, telefonu bırak.', m: 'Süreyi ve molayı seçersin. Süre bitince çalışman kendiliğinden kaydedilir ve bugünkü çalışmana eklenir.' },
        { r: 'paylas', b: 'Paylaş', s: 'İstersen veline ya da öğretmenine göster.', k: 'İstersen veline ya da öğretmenine göster.', m: 'Ne gideceğini sen seçersin. Veli ve öğretmen yalnız senin paylaştığını görür; paylaşmazsan kimse görmez.' }
      ];
      var TUR_SIMGE = {
        deneme: '<path d="M4 19V5 M4 19h16"/><path d="M8 15l3.5-4 3 2.5L19 8"/>',
        plan: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16 M9 3v4 M15 3v4"/>',
        konu: '<path d="M5 4.5h11a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M9 9h6 M9 13h4"/>',
        odak: '<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2.5 2 M10 3h4"/>',
        paylas: '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4 M8.2 13.2l7.6 4"/>'
      };
      var TUR_KENDIM = { r: 'kendim', ad: 'Kendim', b: 'Kendim için', k: 'Bir başlık seçin, kısa adımlarla ilerleyin.', m: 'Hazır bir yol seçersiniz ya da kendi başlığınızı yazarsınız. Masa size sıradaki küçük adımı gösterir.' };
      var ROL_TUR = {
        veli: [
          { r: 'bugun', ad: 'Bugün', b: 'Bugün', k: 'Masayı açınca ilk bunu görürsünüz.', m: 'Kendiniz için seçtiğiniz küçük adım ve çocuğunuzun son paylaştığı özet aynı ekranda durur.' },
          { r: 'cocugum', ad: 'Çocuğum', b: 'Çocuğum', k: 'Haftasını, paylaştığı kadar görürsünüz.', m: 'Ne kadar çalıştığı, hangi derse zaman ayırdığı ve dinlenip dinlenemediği tek sayfadadır. Özeti çocuğunuz seçip gönderir.' },
          TUR_KENDIM,
          { r: 'defterim', ad: 'Defterim', b: 'Defterim', k: 'Aklınızda kalanı tek satırla yazın.', m: 'Kendinize not, öğretmene sorulacak soru, haftadan kalan bir an. Yazdıklarınız cihazınızda durur; kimseye gönderilmez.' }
        ],
        ogretmen: [
          { r: 'bugun', ad: 'Bugün', b: 'Bugün', k: 'Bugünkü dersleriniz sırayla durur.', m: 'Dersten çıkınca “İşlendi” ya da “Yarım kaldı”ya basarsınız. Bir sonraki derste nerede kaldığınız yazar.' },
          { r: 'siniflar', ad: 'Sınıflar', b: 'Sınıflarım', k: 'Paylaşılan özetler tek yerde.', m: 'Öğrencilerin gönderdiği haftalık özetlerle sınıfın gidişatını görürsünüz. Öğrenciler birbirinin bilgisini görmez.' },
          { r: 'defter', ad: 'Defterim', b: 'Ders defterim', k: 'Hangi sınıfta nerede kaldınız?', m: 'İşlediğiniz konu, yarım kalan yer ve kısa notunuz sınıf sınıf durur.' },
          TUR_KENDIM
        ]
      };
      var EV_CIZ = '<path d="M4 11.5 12 4l8 7.5M6 10v9h4.5v-5h3v5H18v-9"/>', KISI_CIZ = '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0"/>';
      TUR_SIMGE.bugun = EV_CIZ; TUR_SIMGE.cocugum = KISI_CIZ; TUR_SIMGE.siniflar = KISI_CIZ;
      TUR_SIMGE.kendim = '<path d="M12 20v-8M12 12c0-4 2.5-6.5 7-6.5 0 4-2.5 6.5-7 6.5zM12 14.5c0-3-2-5-5.5-5 0 3 2 5 5.5 5z"/>';
      TUR_SIMGE.defterim = '<path d="M6 4h12v16H6zM9 8.5h6M9 12h6M9 15.5h3.5"/>'; TUR_SIMGE.defter = '<path d="M5 4.5h9a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h9M9 8.5h5"/>';
      function telefonTur(rol) {   // rol: 'veli' | 'ogretmen'; boşsa öğrencinin beş ekranı
        var TUR_L = rol ? ROL_TUR[rol] : TUR;
        var bol = bolum('Masada neler var?', 'ks-tur');
        bol.appendChild(el('p', { class: 'ks-not' }, rol ? 'Bunlar masanın gerçek ekranları; içindeki kayıtlar örnektir. Telefonun altındaki sekmelere dokunun, ekranı değiştirin.' : 'Bunlar masanın gerçek ekranları; içindeki kayıtlar örnektir (' + EKRAN_GORSEL.sinav[gorselTakim(null)].ad + '). Telefonun altındaki sekmelere dokun, ekranı değiştir.'));
        var izgara = el('div', { class: 'ks-tur-izgara' });
        var ekran = el('div', { class: 'ks-tur-ekran' });
        var sekmeler = el('div', { class: 'ks-tur-sekmeler', role: 'tablist', 'aria-label': 'Masa ekranları' });
        var yanB = el('h3', { class: 'ks-tur-yan-b' }), yanK = el('p', { class: 'ks-tur-yan-k' }), yanM = el('p', { class: 'ks-tur-yan-m' });
        var noktalar = el('div', { class: 'ks-tur-noktalar', 'aria-hidden': 'true' });
        var dug = [], res = [], nok = [], sira = 0, dur = false, zaman = null, gorunur = false, gozcu = null;
        var az = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        sekmeler.style.setProperty('--tur-n', String(TUR_L.length));
        TUR_L.forEach(function (x, i) {
          var b = el('button', { type: 'button', class: 'ks-tur-sekme', role: 'tab', 'aria-selected': 'false', 'aria-controls': 'ksTurEkran', tabindex: '-1', 'aria-label': x.b, title: x.b });
          var s = el('span', { class: 'ks-tur-sekme-simge', 'aria-hidden': 'true' }); s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + TUR_SIMGE[x.r] + '</svg>';
          b.appendChild(s); b.appendChild(el('span', { class: 'ks-tur-sekme-ad' }, x.ad || { deneme: 'Deneme', plan: 'Plan', konu: 'Konular', odak: 'Odak', paylas: 'Paylaş' }[x.r]));
          b.appendChild(el('span', { class: 'ks-tur-ilerleme', 'aria-hidden': 'true' }));
          b.addEventListener('click', function () { elleDur(); sec(i, true); });
          b.addEventListener('keydown', function (e) { var k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (k) { e.preventDefault(); elleDur(); sec((i + k + TUR_L.length) % TUR_L.length, true); dug[sira].focus(); } });
          dug.push(b); sekmeler.appendChild(b);
          /* İki sürüm: açık ve koyu ekran; hangisinin görüneceğini CSS sitenin temasına göre seçer (tema düğmesiyle anında değişir). Yalnız görünen sürüm indirilir. */
          var koyuMu = (function () { var t = document.documentElement.getAttribute('data-tema'); return t === 'koyu' || (t !== 'acik' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); })();
          ['acik', 'koyu'].forEach(function (tm) {
            var im = el('img', { class: 'tur-' + tm, src: rol ? rolGorselYol(rol, x.r, tm === 'koyu') : gorselYol(gorselTakim(null), x.r, tm === 'koyu'), alt: tm === 'acik' ? 'Masada ' + x.b + ' ekranı' : '', width: String(EKRAN_GORSEL.en), height: String(EKRAN_GORSEL.boy), loading: i === 0 && (tm === 'koyu') === koyuMu ? 'eager' : 'lazy', decoding: 'async', draggable: 'false' });
            if (tm === 'koyu') im.setAttribute('aria-hidden', 'true');
            res.push(im); ekran.appendChild(im);
          });
          var n = el('span'); nok.push(n); noktalar.appendChild(n);
        });
        ekran.id = 'ksTurEkran'; ekran.setAttribute('role', 'tabpanel');
        function sec(i, elle) {
          sira = i;
          dug.forEach(function (b, j) { b.setAttribute('aria-selected', j === i ? 'true' : 'false'); b.tabIndex = j === i ? 0 : -1; b.classList.toggle('oto', j === i && !dur && !az); });
          res.forEach(function (im, j) { im.classList.toggle('acik', (j >> 1) === i); });   // her adımın iki görseli var (açık, koyu)
          nok.forEach(function (n, j) { n.classList.toggle('acik', j === i); });
          yanB.textContent = TUR_L[i].b; yanK.textContent = TUR_L[i].k; yanM.textContent = TUR_L[i].m;
          ekran.setAttribute('aria-label', TUR_L[i].b + ': ' + TUR_L[i].k);
          if (elle) bol.classList.add('elle');
        }
        /* telefonun ekranına dokunmak/kaydırmak da ekran değiştirir */
        var bx = null;
        ekran.addEventListener('pointerdown', function (e) { bx = e.clientX; });
        ekran.addEventListener('pointerup', function (e) { if (bx == null) return; var dx = e.clientX - bx; bx = null; elleDur(); sec((sira + (dx > 30 ? -1 : 1) + TUR_L.length) % TUR_L.length, true); });
        function tik() {
          if (!bol.isConnected) { clearInterval(zaman); zaman = null; if (gozcu) gozcu.disconnect(); return; }
          if (dur || az || !gorunur || document.hidden) return;
          sec((sira + 1) % TUR_L.length);
        }
        var telefon = el('div', { class: 'ks-tur-telefon' }, el('div', { class: 'ks-tur-cerceve' }, el('span', { class: 'ks-tur-centik', 'aria-hidden': 'true' }), ekran, sekmeler));
        /* Canlı bölge (üçüncü tur): tur kendiliğinden ilerlerken KAPALIDIR ('off'); yoksa ekran okuyucu her 5 saniyede başlığı ve iki açıklamayı yeniden okur, okunan cümle bölünür.
           Kişi bir sekmeye, ok tuşuna ya da ekrana dokununca (elleDur) tur durur ve bölge açılır ('polite'): kendi seçtiği ekranın açıklaması okunur. Az harekette tur hiç ilerlemez; bölge baştan açıktır. */
        var yan = el('div', { class: 'ks-tur-yan', 'aria-live': az ? 'polite' : 'off' }, noktalar, yanB, yanK, yanM);
        function elleDur() { dur = true; yan.setAttribute('aria-live', 'polite'); }
        if (!rol && CM.qr && CM.qr.svg) {   // veli ve öğretmende paylaşım kutusu zaten karekodludur
          try {
            var q = el('div', { class: 'ks-tur-qr' });
            q.innerHTML = CM.qr.svg('https://kahyonmasa.com.tr/', { kenar: 2, boyut: 132, duzey: 'M', etiket: 'kahyonmasa.com.tr karekodu' });
            yan.appendChild(el('div', { class: 'ks-tur-qr-kap' }, q, el('p', null, el('b', null, 'Telefonunda aç'), el('span', null, 'Kamerayla okut; masa telefonunda açılır.'))));
          } catch (e) { /* karekod çizilemezse yalnız açıklama kalır */ }
        }
        izgara.appendChild(telefon); izgara.appendChild(yan);
        bol.appendChild(izgara);
        sec(0);
        if ('IntersectionObserver' in window) { gozcu = new IntersectionObserver(function (E) { gorunur = E[0].isIntersecting; }, { threshold: 0.35 }); gozcu.observe(izgara); } else gorunur = true;
        if (!az) zaman = setInterval(tik, 5000);
        return bol;
      }

      /* ---- ana sayfa bölümleri (kapı 276; KESIN.md bölüm 4) ----
         "Masayı farklı kılan" kartları (FARK) kaldırıldı: bilgileri güven satırlarında, sorularda ve "Telefonuna ekle"de durur (KESIN.md bölüm 5). */

      /* Denetme: soru · tek cümlelik tanım · sınav · vakit · örnek ilk iş · "<AD> masamı kur".
         BU İŞLEV HİÇBİR ŞEY SAKLAMAZ VE HİÇBİR YERE İSTEK GÖNDERMEZ (kayıt deposu, tarayıcı deposu, ağ çağrısı yok; kapı denemesi gövdeyi tarar).
         Seçim yalnız bu sayfanın belleğinde durur. rolSec ve gorulduYaz çağrılmaz. "<AD> masamı kur" düz bir bağlantıdır: sınav kodu adresle (?sinav=) kuruluma taşınır;
         orada ne olacağına rol.js (sinavIsle) karar verir: masası olan cihazda hiçbir şey yazılmaz, kendi masası açılır.
         DOM bir kez kurulur; seçim değişince yalnız metin, adres ve hidden değişir. Canlı bölge yalnız karttır; düğme ve bağlantılar dışındadır.
         Seçenekler düğmedir (radyo girdisi değil): tanıtımın odak kapanı (tus) yalnız düğme, bağlantı ve summary sayar.
         secildi(kod): seçilen sınav dışarıya bildirilir (ekran şeridi o sınavın görsel takımına geçer; takım yoksa hiçbir şey değişmez). */
      var dnSay = 0;
      function denetBolumu(secildi, tanim) {
        var bid = 'dnSoru' + (++dnSay), secili = null, vakit = 30, sDug = {}, vDug = {}, sAd = {};
        var sinavKap = el('div', { class: 'dn-sinavlar' }), vakitKap = el('div', { class: 'dn-vakitler' });
        var bos = el('p', { class: 'dn-bos' }, 'Sınavını seç; örnek ilk işin burada görünür.');
        var kim = el('span', { class: 'dn-kart-kim' }), ust = el('div', { class: 'dn-kart-ust' }, el('span', { class: 'dn-etiket' }, 'Örnek'), kim);
        var isAd = el('p', { class: 'dn-is-ad' }), isDk = el('p', { class: 'dn-is-dk' }), isSonra = el('p', { class: 'dn-is-sonra' });
        var kart = el('div', { class: 'dn-kart', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }, bos, ust, isAd, isDk, isSonra);
        var kur = el('a', { class: 'dugme ana dn-kur', href: CM.KOK || './' }, 'Masamı kur');   // adı sınav seçilince yazılır: "LGS masamı kur" (sınav sayfalarındaki düğmeyle aynı ad, aynı adres)
        var kaynak = el('p', { class: 'dn-kaynak' }), ek = el('p', { class: 'dn-kaynak' });
        /* Düğmenin altındaki sıra (üçüncü tur): ek (kişiye özel tek söz) → kurNot (düğmeden sonra ne isteneceği) → kaynak (karttaki işin nereden geldiği). */
        var kurNot = el('p', { class: 'dn-kaynak' }, 'Bir ad ve 4 haneli bir şifre yazarsın; hesap gerekmez. Düğmeye basınca yalnız seçtiğin sınav kuruluma taşınır; bu tarayıcıda devam edersen hazır gelir, sonra Ayarlar’dan değiştirirsin.');   // düğmeyle birlikte görünür (sınav seçilince). Dördüncü tur: "yeni masana yazılır" denmez; iPhone'da ana ekrandaki uygulamanın deposu ayrıdır, seçim oraya geçmez (kabuk.js sinavOnce)
        var hafta = el('a', { class: 'ks-dis', href: CM.KOK || './' }), ornek = el('a', { class: 'ks-dis', href: CM.KOK || './' });
        var alt = el('div', { class: 'dn-alt' }, ek, kurNot, kaynak, el('div', { class: 'dn-baglar' }, ornek, hafta));   // örnek masa, örnek haftadan önce
        [ust, isAd, isDk, isSonra, kur, ek, alt].forEach(function (x) { x.hidden = true; });   // boş hâl: yalnız "Sınavını seç…" görünür; düğmenin yeri baştan ayrılıdır (CSS)
        function bas(D, deger) { Object.keys(D).forEach(function (k) { D[k].setAttribute('aria-pressed', k === String(deger) ? 'true' : 'false'); }); }
        function ciz() {
          bas(sDug, secili); bas(vDug, vakit);
          if (!secili) return;
          var p = ORNEK_ILK[secili], ad = sAd[secili], L = ornekIs(secili, vakit);
          kart.classList.add('dn-dolu');
          bos.hidden = true; ust.hidden = false; isAd.hidden = false; isDk.hidden = false;
          kim.textContent = ad + ' · ' + vakit + '\u00a0dakika';
          isAd.textContent = L[0].ad;
          isDk.textContent = L[0].dk + '\u00a0dk';
          if (L[1]) { /* U+00A0: "· 15 dk" bölünmez; satır sonunda nokta tek başına kalmaz, sayı ile birimi ayrılmaz */ isSonra.textContent = 'Sonra: ' + L[1].ad + '\u00a0·\u00a0' + L[1].dk + '\u00a0dk'; isSonra.hidden = false; }
          else { isSonra.textContent = ''; isSonra.hidden = true; }
          kur.hidden = false;
          kur.textContent = ad + ' masamı kur';
          kur.setAttribute('href', (CM.KOK || './') + '?sinav=' + secili);
          alt.hidden = false;
          kaynak.textContent = 'Karttaki iş, ' + ad + ' örnek haftalık planının ilk gününden alındı. Kendi masanda öneri, kayıtlarına ve vaktine göre değişir.';
          if (p.ek) { ek.textContent = p.ek; ek.hidden = false; } else { ek.textContent = ''; ek.hidden = true; }
          hafta.textContent = ad + ' örnek haftasının tamamı';
          hafta.setAttribute('href', sinavSayfaYol(secili));
          ornek.textContent = p.ornek === secili ? 'Önce ' + ad + ' örnek masasına bak' : 'Önce örnek masaya bak (' + sAd[p.ornek] + ' örneği)';
          ornek.setAttribute('href', (CM.KOK || './') + '?ornek=' + p.ornek);
          if (secildi) secildi(secili);
        }
        SINAV_SAYFA.forEach(function (x) {   // sıra her yerde aynı: KPSS · YKS · LGS · ALES · DGS · YDS · AGS · MSÜ
          if (!ORNEK_ILK.hasOwnProperty(x[1])) return;
          var d = el('button', { type: 'button', class: 'ks-cip', 'aria-pressed': 'false', 'data-sinav': x[1] }, x[0]);
          d.addEventListener('click', function () { secili = x[1]; ciz(); });
          sAd[x[1]] = x[0]; sDug[x[1]] = d; sinavKap.appendChild(d);
        });
        ORNEK_VAKIT.forEach(function (dk) {
          var d = el('button', { type: 'button', class: 'ks-cip', 'aria-pressed': 'false', 'data-dk': String(dk) }, dk + '\u00a0dk');
          d.addEventListener('click', function () { vakit = dk; ciz(); });
          vDug[dk] = d; vakitKap.appendChild(d);
        });
        ciz();
        return el('section', { class: 'dn-denet', id: 'denet', 'aria-labelledby': bid },
          el('div', { class: 'dn-denet-bas' }, el('p', { class: 'dn-ust' }, 'Sınava hazırlanıyorsan önce dene'), el('h2', { class: 'dn-soru', id: bid }, 'Masaya oturdun. Hangi dersten başlayacaksın?'),
            el('p', { class: 'dn-tanim' }, tanim || TANIM)),   // "bu ne?" sorusunun tek cümlelik cevabı: hitapsız (öğrenci de veli de okur); panelden cümle gelirse o yazılır
          el('div', { class: 'dn-secim' },
            el('fieldset', { class: 'dn-grup' }, el('legend', { class: 'dn-grup-ad' }, 'Sınavın'), sinavKap),
            el('fieldset', { class: 'dn-grup' }, el('legend', { class: 'dn-grup-ad' }, 'Ne kadar vaktin var?'), vakitKap)),
          el('div', { class: 'dn-cikti' }, kart, el('div', { class: 'dn-eylem' }, kur), alt),
          el('p', { class: 'dn-gizli' }, 'Burada denerken seçtiklerin kaydedilmez, gönderilmez.'));
      }
      /* Telefonda kapalı bölüm (kapı 287; KESIN.md bölüm 13: sayfa boyu). kap: dış kutu · ic: kapanan içerik (kap'ın doğrudan çocuğu) · ad: düğmenin yazısı.
         Düğme YALNIZ dar ekranda görünür (CSS: 700 px altı, .dn-kapanir > .dn-ac); geniş ekranda içerik hep açıktır ve düğme çizilmez (Tab durağı da olmaz). Tek ayrık: düğme odaktayken ekran genişlerse düğme odak ondan çıkana kadar görünür kalır (CSS :not(:focus)); gizlenseydi odak sayfanın başına düşerdi.
         Hiçbir söz silinmez: içerik sayfanın içindedir, tek dokunuşla açılır; yazdırırken açıktır (CSS). Hiçbir şey saklanmaz: seçim yalnız bu sayfanın belleğinde durur.
         Odak içeriğe girdiyse (geniş ekranda Tab ile) bölüm açık sayılır: ekran sonradan daralırsa odaktaki bağlantı gizlenmez, klavye odağı kaybolmaz. */
      var dnAcSay = 0;
      function telKapali(kap, ic, ad) {
        var id = 'dnAc' + (++dnAcSay);
        var d = el('button', { type: 'button', class: 'dn-ac', 'aria-expanded': 'false', 'aria-controls': id }, el('span', null, ad), el('span', { class: 'ks-sk-arti', 'aria-hidden': 'true' }));
        function yaz(acik) { kap.classList.toggle('dn-acik', acik); d.setAttribute('aria-expanded', acik ? 'true' : 'false'); }
        ic.id = id; ic.classList.add('dn-kapanan'); kap.classList.add('dn-kapanir');
        d.addEventListener('click', function () { yaz(!kap.classList.contains('dn-acik')); });
        ic.addEventListener('focusin', function () { yaz(true); });
        kap.insertBefore(d, ic);
        return kap;
      }
      /* İki akış (onaylı metin, birebir): "Bugün" sönük çerçeve, "Masadayım’la" dolu çerçeve; yazı rengi ikisinde de tam.
         Kapı 287: telefonda kapalı bölümdür (telKapali); iki kutunun sözü aynen sayfadadır. Düğmenin adı iki kutunun başlığından gelir. */
      function ikiAkis() {
        var k = el('div', { class: 'dn-akis2' });
        IKI_AKIS.forEach(function (x) {
          var ul = el('ul', null);
          x.m.forEach(function (m) { ul.appendChild(el('li', null, m)); });
          k.appendChild(el('div', { class: 'dn-akis2-k' + (x.masa ? ' dn-masa' : '') }, el('h3', null, x.b), ul));
        });
        return telKapali(el('div', { class: 'dn-akis2-kap' }, k), k, IKI_AKIS[0].b + ' nasıl, ' + IKI_AKIS[1].b + ' nasıl?');
      }
      /* Masada neler var? Beş gerçek ekran; her genişlikte yana kayar, KENDİLİĞİNDEN İLERLEMEZ. Görüntü kanıttır; anlamı alttaki cümle (TUR[i].s) tek başına taşır.
         Her kartta iki görsel (açık, koyu) vardır; hangisinin görüneceğini CSS temaya göre seçer (.dn-ekran-res), gizlenen görsel lazy olduğu için inmez.
         Klavye durağı (tabindex) yalnız şerit gerçekten kayıyorsa konur. Ölçüm, parça sayfaya BAĞLANDIKTAN sonra yapılır: CIZ.ana(s) çalışırken s henüz sayfada değildir
         (scrollWidth 0). ResizeObserver öğe boyut alınca ve boyutu değişince ölçer; pencereye kalıcı dinleyici eklenmez. birak(): sayfa değişince gözlem bırakılır (gizliDinle).
         sinav(kod): denetmede seçilen sınavın görsel takımı varsa şerit ona geçer; yoksa KPSS kalır ve not bunu söyler. */
      function ekranSeridi() {
        var bol = bolum('Masada neler var?', 'dn-ekran-bol'), takim = gorselTakim(null), res = [];   // dn-ekran-bol: yana kayan şerit bölümü ve sayfayı genişletemez (CSS)
        var not = el('p', { class: 'ks-not dn-ekran-not' });
        var kap = el('div', { class: 'dn-ekranlar', role: 'group', 'aria-label': 'Masanın beş ekranı; yana kaydırılır' });
        TUR.forEach(function (x) {
          var cift = ['acik', 'koyu'].map(function (tm) {
            return el('img', { class: 'tur-' + tm, alt: 'Masada ' + x.b + ' ekranı', width: String(EKRAN_GORSEL.en), height: String(EKRAN_GORSEL.boy), loading: 'lazy', decoding: 'async', draggable: 'false' });
          });
          res.push([x.r, cift[0], cift[1]]);
          kap.appendChild(el('article', { class: 'dn-ekran' }, el('div', { class: 'dn-ekran-res' }, cift[0], cift[1]), el('h3', null, x.b), el('p', null, x.s)));
        });
        function takimYaz(t) {
          var metin = 'Bunlar masanın gerçek ekranları; içindeki kayıtlar örnektir (' + EKRAN_GORSEL.sinav[t].ad + ').';
          if (not.textContent !== metin) not.textContent = metin;
          res.forEach(function (r) { [1, 2].forEach(function (i) { var y = gorselYol(t, r[0], i === 2); if (r[i].getAttribute('src') !== y) r[i].setAttribute('src', y); }); });
        }
        takimYaz(takim);
        bol.appendChild(not); bol.appendChild(kap);
        /* Örnek masa yolu HER ZAMAN açıkta (veli, öğretmen ve okul da sınav seçmeden görür): denetmede sınav seçildiyse onun örneği, seçilmediyse KPSS örneği. */
        var orn = el('a', { class: 'ks-dis' });
        function ornekYaz(kod) {
          var h = ornekHedef(kod);
          orn.textContent = h[1] + ' örnek masasını aç'; orn.setAttribute('href', (CM.KOK || './') + '?ornek=' + h[0]);
        }
        ornekYaz(null);
        bol.appendChild(el('p', { class: 'dn-ekran-ornek' }, orn, el('span', null, 'Uydurma kayıtlarla açılır; içinde yazılanlar kaydedilmez.')));
        var ro = null, eski = false, zm = 0;
        function ayar() { if (kap.scrollWidth > kap.clientWidth + 1) kap.setAttribute('tabindex', '0'); else kap.removeAttribute('tabindex'); }
        if (window.ResizeObserver) { ro = new window.ResizeObserver(ayar); ro.observe(kap); }
        else { eski = true; window.addEventListener('resize', ayar); zm = window.setTimeout(ayar, 0); }   // eski tarayıcı: bir kez ölç, boyut değişince yeniden
        return { bolum: bol,
          birak: function () { if (ro) ro.disconnect(); if (eski) window.removeEventListener('resize', ayar); if (zm) window.clearTimeout(zm); },
          sinav: function (kod) { var t = gorselTakim(kod); if (t !== takim) { takim = t; takimYaz(t); } ornekYaz(kod); } };
      }
      /* Veli ve öğretmenin hazır örneği (dördüncü tur): uydurma özet ve uydurma sınıf; ikisi de yalnız bellekte durur, cihaza hiçbir şey kaydetmez (veli.js, ogretmen.js: #/ornek).
         Düz bağlantıdır. Tanıtım o sayfanın ÜSTÜNDE açıksa (veli masasında "Hakkında") adres yalnız # ile değişir, sayfa yenilenmez: örnek görünsün diye tanıtım kapanır. */
      function ornekBag(rol, ad) {
        var a = el('a', { class: 'ks-dis', href: (CM.KOK || './') + rol + '/#/ornek' }, ad);
        a.addEventListener('click', function () { if (EV === rol) kapat(); });
        return a;
      }
      /* Kayıt nerede durur, kim görür? Açık durur (kapalı soru içinde değil). Altında amaç cümlesi ve iki bağlantı. */
      function guvenBolumu() {
        var b = bolum('Kayıt nerede durur, kim görür?'), ul = el('ul', { class: 'dn-guven' });
        GUVEN.forEach(function (x) { ul.appendChild(el('li', null, el('b', null, x[0]), el('span', null, x[1]))); });
        b.appendChild(ul);
        var soz = el('button', { type: 'button', class: 'dn-bag-d' }, 'Sözümüz →');
        soz.addEventListener('click', function () { sayfaAc('soz', true); });
        b.appendChild(el('div', { class: 'dn-guven-bag' }, el('a', { class: 'ks-dis', href: (CM.KOK || '') + 'gizlilik/' }, 'Gizlilik ve KVKK'), soz));
        return b;
      }
      /* "Sayılarla masa": varsayılan KAPALI. Sunucu açmadıkça sayfada hiç iz yok (boşluk, zıplama, konsol hatası yok). İstek sayfa oturduktan sonra ve yalnız bölüm görünür alana yaklaşınca yapılır. */
      var SAYI_ETIKET = [['cihaz', 'Masayı kullanmaya başlayan cihaz'], ['acilis_30gun', 'Son 30 günde masanın açılışı'], ['calisma_30gun', 'Son 30 günde başlayan çalışma oturumu'], ['bagli', 'Cihazlarını birbirine bağlayan kullanıcı']];
      function sayilarIzle(s, onceki) {
        try {
          if (!('IntersectionObserver' in window) || !CM.icerik || !CM.icerik.sayilar) return;
          var go = new IntersectionObserver(function (L) {
            if (!L.some(function (x) { return x.isIntersecting; })) return;
            go.disconnect();
            CM.icerik.sayilar().then(function (r) { if (r && onceki.isConnected) onceki.parentNode.insertBefore(sayilarBolumu(r), onceki.nextSibling); }).catch(function () { /* iz bırakma */ });
          }, { rootMargin: '600px 0px' });
          go.observe(onceki);
        } catch (e) { /* iz bırakma */ }
      }
      function sayilarBolumu(r) {
        var b = bolum('Sayılarla masa', 'ks-sayilar'), ul = el('ul', { class: 'ks-sayi-liste' }), t = r.zaman, ad = 'ksSayilarB';
        b.setAttribute('aria-labelledby', ad); b.firstChild.id = ad;
        SAYI_ETIKET.forEach(function (x) {
          if (r.sayilar[x[0]] == null) return;
          ul.appendChild(el('li', { class: 'ks-sayi' }, el('span', { class: 'ks-sayi-on' }, 'en az'), el('b', null, r.sayilar[x[0]].toLocaleString('tr-TR')), el('span', { class: 'ks-sayi-ad' }, x[1])));
        });
        b.appendChild(ul);
        b.appendChild(el('p', { class: 'ks-not' }, 'Bunlar gerçek sayılardır; aşağı yuvarlanır, küçük sayılar gösterilmez. Kimlik, cihaz ya da konum bilgisi toplanmaz; IP adresini kaydetmeyiz; sunucu yalnız günlük toplam sayıyı tutar. ', el('a', { class: 'ks-dis', href: (CM.KOK || '') + 'gizlilik/' }, 'Gizlilik')));
        if (t) b.appendChild(el('p', { class: 'ks-not' }, 'Son güncelleme: ' + t.toLocaleDateString('tr-TR') + ' ' + t.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })));
        return b;
      }
      function yukleBolumu() {
        var b = bolum(M('ana.yukle.1', 'Telefonuna ekle'), 'ks-yukle');
        b.id = 'ksYukle';
        b.appendChild(yukleCiz({ baglanti: true, kisa: true }));
        return b;
      }
      function kocBolumu() {
        var b = bolum(M('ana.koc.1', 'Koçunla ya da özel öğretmeninle birlikte'), 'ks-koc');
        b.appendChild(el('p', { class: 'ks-koc-giris' }, M('ana.koc.2', 'Masa koçunun ya da özel öğretmeninin yerine geçmez; onun verdiği programı her gün uygulamana yardım eder.')));
        var ol = el('ol', { class: 'ks-koc-adim' });
        [[M('ana.koc.3', 'Programı masaya yaz'), M('ana.koc.4', 'Koçunun verdiği haftalık programı Haftalık plan’a, birebir derslerini Dışarıdan dersler’e eklersin.')],
         [M('ana.koc.5', 'Çalıştıkça kaydet'), M('ana.koc.6', 'Konu, test ve denemelerin masada birikir; neyi ne kadar yaptığın kendiliğinden görünür.')],
         [M('ana.koc.7', 'Haftalık özeti gönder'), 'Paylaş ekranından bağlantı ya da karekodla gönderirsin. Koçun yalnız senin paylaştığını görür.']
        ].forEach(function (x, i) { ol.appendChild(el('li', null, el('span', { class: 'ks-koc-no', 'aria-hidden': 'true' }, String(i + 1)), el('div', null, el('b', null, x[0]), el('span', null, x[1])))); });
        b.appendChild(ol);
        var d = el('button', { type: 'button', class: 'dugme ikinci ks-koc-git' }, M('ana.koc.8', 'Koç ve öğretmenler için ayrıntılar\u00a0→'));
        d.addEventListener('click', function () { sayfaAc('ogretmen', true); });
        b.appendChild(d);
        return b;
      }

      /* ---- sayfalar ---- */
      var CIZ = {};
      CIZ.ana = function (s) {
        /* Kapı 276 (KESIN.md bölüm 2). Belge sırası rol → sahne → denetme (klavye ve ekran okuyucu); GÖRÜNEN sıra ızgara alanlarıyla verilir (.dn-ilk):
           dar ekranda rol → denetme → iki akış → sahne; 1100 px ve üstünde, ayrıca yatay telefonda rol ile sahne yan yana, denetme altlarında. */
        var sh = sahneYap(), yi = null, serit = ekranSeridi();
        gizliDinle = function () { sh.durdur(); serit.birak(); if (ykBaskiBirak) ykBaskiBirak(); };   // dördüncü tur: "Telefonuna ekle"nin baskı dinleyicileri de sayfa değişince ve tanıtım kapanınca bırakılır (kapanmış tanıtım bellekte tutulmasın)
        try { yi = CM.icerik ? CM.icerik.al() : null; } catch (e) { yi = null; }
        if (yi && yi.serit) { var yb = yi.serit.baglanti ? el('a', { href: yi.serit.baglanti, rel: 'noopener' }, yi.serit.baglanti_metni) : null; s.appendChild(el('p', { class: 'ks-yuva-serit', role: 'note' }, el('span', null, yi.serit.metin), yb)); }
        /* İlk ekran (22.12): rol sorusu. İkinci bir kapı değildir; var olan ana sayfanın en üstüdür. Hitapsız yazılır (öğrenci de veli de görür).
           "Sınava hazırlanıyorum" eski "Masama geç" yolunu izler. Kayıtlı rol varsa o düğmede "Geçen seferki seçim" yazar; hiçbir seçenek kendiliğinden tıklanmaz. */
        function rolDugme(rol, ad, aciklama, ana) {
          var isaret = R && R.al() === rol ? 'Geçen seferki seçim' : (RS.kayitli && rol !== 'masa' ? 'Bu cihazda kaydınız var' : '');
          var b = el('button', { type: 'button', class: 'ks-rol-d' + (ana ? ' ks-rol-ana' : ''), 'data-rol': rol },
            isaret ? el('span', { class: 'ks-rol-isaret' }, isaret) : null, el('b', null, ad), el('span', { class: 'ks-rol-ne' }, aciklama));
          b.addEventListener('click', function () { rolSec(rol); });
          return b;
        }
        /* "Başka cihazımda var" (1.1): rolden ve profilden ÖNCE. Bu tarayıcıda profil yokken çıkar; ad, sınav ve şifre sorulmaz, masa öbür cihazdan gelir (esitle.js · ilkGetir). */
        var E = CM.esitle, getirVar = EV === 'masa' && R && !R.profilVar() && !CM.ornekKip && !!(E && E.destek && E.ilkGetir), getirD = null;
        function baskaCihaz() {
          var V = CM.veri;
          V.hazirla().then(function () {
            if (V.kalici === false) { CM.ui.bildir('Kayıtların bu tarayıcıda şu an açılamadı. Sayfayı yenileyip yeniden dene.', { tur: 'uyari' }); return false; }
            return V.masaVar() ? R.adsizSor() : true;                                     // adı konmamış eski masa: kayıtlar birleşecek, sahibi bilsin
          }).then(function (t) { if (t) return E.ilkGetir(); });
        }
        if (getirVar) {
          getirD = el('button', { type: 'button', class: 'ks-rol-d ks-rol-getir' }, el('b', null, 'Başka cihazımda var'), el('span', { class: 'ks-rol-ne' }, 'Masan öbür cihazından gelir; ad ve şifre yeniden sorulmaz.'));
          getirD.addEventListener('click', baskaCihaz);
        }
        var okul = el('button', { type: 'button', class: 'ks-rol-okul-d' }, 'Okullar için');
        okul.addEventListener('click', function () { sayfaAc('yonetici', true); });
        var rolKutu = el('div', { class: 'ks-hero-rol' },
          el('div', { class: 'ks-hero-yazi' },
            el('div', { class: 'ks-ust' }, logo('ks-logo'), el('div', { class: 'ks-ust-yazi' },
              el('h1', { class: 'ks-h1 ks-h1-buyuk', tabindex: '-1' }, 'Masadayım'),
              el('p', { class: 'ks-rol-alt' }, 'Ücretsiz ve reklamsız çalışma masası.'))),
            getirD,
            el('div', { class: 'ks-rol', role: 'group', 'aria-labelledby': 'ksRolSoru' },
              el('h2', { class: 'ks-rol-soru', id: 'ksRolSoru' }, getirD ? el('span', { class: 'ks-rol-ilk' }, 'İlk kez açıyorsan:') : null, ' Masadayım’ı kim kullanacak?'),
              rolDugme('masa', 'Sınava hazırlanıyorum', 'Öğrenci, mezun ya da çalışan aday: çalışmamı burada tutacağım.', true),
              rolDugme('veli', 'Veliyim', 'Çocuğumun gönderdiği özeti okuyacağım; kendi masamı da kullanacağım.'),
              rolDugme('ogretmen', 'Öğretmenim', 'Ders programım, defterim ve öğrencilerimin gönderdiği özetler tek yerde.'),
              el('p', { class: 'ks-rol-okul ks-rol-ornek' }, el('span', null, 'Örnekler:'), ornekBag('veli', 'Veli masası'), ornekBag('ogretmen', 'Öğretmen masası')),
              el('p', { class: 'ks-rol-okul' }, 'Okul yöneticileri için: ', okul)),
            el('p', { class: 'ks-rol-not' }, 'Kayıtlar bu cihazda durur. Veli ve öğretmen yalnız öğrencinin kendi seçip gönderdiğini görür.'),
            /* Sekiz sınav: geniş ekranda tek satır, dar ekranda dengeli iki satır (4 + 4). Öbekler bölünmez; satır başına düşen ayırıcı kırpılır (CSS). */
            (function () {
              var A = sinavAdlari(), yari = Math.ceil(A.length / 2), ic = el('span', { class: 'ks-hero-sinav-ic' });
              [A.slice(0, yari), A.slice(yari)].forEach(function (g) { if (g.length) ic.appendChild(el('span', null, g.join(' · '))); });
              return el('p', { class: 'ks-hero-sinav' }, ic);
            })(),
            null));
        /* Sahne ve dört adımı. Tek sütunlu düzende üstünde "Masa nasıl işler?" başlığı durur (yan yana düzende gizlenir). Durdurma düğmesi yoktur: sahne her zaman oynar. */
        var sahneKutu = el('div', { class: 'ks-hero-sahne' }, el('h2', { class: 'dn-sahne-b' }, 'Masa nasıl işler?'), sh.sahne, sh.adimlar);
        /* Panelden ana cümle gelirse denetme başlığının altındaki tanım cümlesinin YERİNE yazılır (tanımın tek yeri orası). */
        s.appendChild(el('div', { class: 'dn-ilk' }, rolKutu, sahneKutu,
          el('div', { class: 'dn-denet-kap' }, denetBolumu(function (k2) { serit.sinav(k2); if (sonOrnekYaz) sonOrnekYaz(k2); }, yi && yi.alt_cumle ? yi.alt_cumle : null), ikiAkis())));
        if (yi && yi.bant) {
          var yk = el('div', { class: 'ks-yuva-bant' });
          yi.bant.forEach(function (x) { var im = el('img', { alt: x.alt, width: String(x.en), height: String(x.boy), decoding: 'async' }); CM.icerik.gorsel(im, x.dosya); yk.appendChild(el('figure', null, im, x.aciklama ? el('figcaption', null, x.aciklama) : null)); });
          s.appendChild(yk);
        }

        s.appendChild(serit.bolum);
        sayilarIzle(s, serit.bolum);
        s.appendChild(guvenBolumu());
        s.appendChild(sss(anaSorular(), 'Önce merak edilenler'));
        s.appendChild(yukleBolumu());
      };

      CIZ.sinav = function (s) {
        s.appendChild(baslik('Sınavlar', 'Hangi sınava hazırlanıyorsun?', 'Masada sekiz sınav grubu var. Sınavına dokun: oturumları, süreleri, soru sayılarını, yanlış kuralını ve yaklaşan tarihleri gör. Bilgiler resmî takvimden alınır.', 'sinav'));
        var cipler = el('div', { class: 'ks-cipler', role: 'group', 'aria-label': 'Sınav seç' });
        var ayrinti = el('div', { class: 'ks-sinav-ayrinti', 'aria-live': 'polite' });
        var secili = null, cipD = {};
        function grupSec(ad) {
          secili = ad;
          Object.keys(cipD).forEach(function (k) { cipD[k].setAttribute('aria-pressed', k === ad ? 'true' : 'false'); });
          while (ayrinti.firstChild) ayrinti.removeChild(ayrinti.firstChild);
          var tanim = SINAVLAR.filter(function (x) { return x.ad === ad; })[0];
          var bas = el('div', { class: 'ks-sinav-bas' }, el('h2', null, ad), tanim ? el('p', { class: 'ks-kart-alt' }, tanim.alt) : null, tanim ? el('p', null, tanim.m) : null);
          ayrinti.appendChild(bas);
          var yuk = el('p', { class: 'ks-not' }, 'Sınav bilgileri yükleniyor…');
          ayrinti.appendChild(yuk);
          sinavYukle().then(function (v) {
            if (secili !== ad) return;
            yuk.remove();
            var kodlar = GRUP[ad] || [];
            var P = (v.programlar || []).filter(function (p) { return kodlar.indexOf(p.kod) >= 0; });
            if (P.length > 1) {
              var alt = el('div', { class: 'ks-alt-cip', role: 'group', 'aria-label': ad + ' türü' }), kutu = el('div');
              var altD = {};
              P.forEach(function (p) {
                var d = el('button', { type: 'button', class: 'ks-cip ks-cip-kucuk', 'aria-pressed': 'false' }, p.kisaAd);
                d.addEventListener('click', function () { Object.keys(altD).forEach(function (k) { altD[k].setAttribute('aria-pressed', k === p.kod ? 'true' : 'false'); }); while (kutu.firstChild) kutu.removeChild(kutu.firstChild); kutu.appendChild(programCiz(p)); });
                altD[p.kod] = d; alt.appendChild(d);
              });
              ayrinti.appendChild(alt); ayrinti.appendChild(kutu);
              altD[P[0].kod].click();
            } else if (P.length) ayrinti.appendChild(programCiz(P[0]));
            var sy = SINAV_SAYFA.filter(function (x) { return x[0] === ad; })[0];
            if (sy) ayrinti.appendChild(el('p', null, el('a', { class: 'ks-dis', href: sinavSayfaYol(sy[1]) }, ad + ' çalışma programı: tarihler, örnek haftalık plan, sık sorulanlar')));
            if (v.kaynakNotu) ayrinti.appendChild(el('p', { class: 'ks-not' }, v.kaynakNotu));
          }).catch(function () {
            if (secili !== ad) return;
            yuk.textContent = 'Ayrıntılar şu an yüklenemedi; internet bağlantını kontrol edip sayfayı yenile. Masayı açınca sınav bilgileri uygulamada da var.';
          });
        }
        function programCiz(p) {
          var k = el('div', { class: 'ks-program' });
          var yg = p.yanlisGoturur ? p.yanlisGoturur + '\u00a0yanlış 1 doğruyu götürür' : 'Yanlış doğruyu götürmez';
          k.appendChild(el('dl', { class: 'ks-bilgi' },
            el('div', null, el('dt', null, 'Sınavın adı'), el('dd', null, p.ad)),
            el('div', null, el('dt', null, 'Düzenleyen'), el('dd', null, p.kurum)),
            el('div', null, el('dt', null, 'Net hesabı'), el('dd', null, yg))));
          if (p.durumNotu) k.appendChild(el('p', { class: 'ks-uyari' }, p.durumNotu));
          var ot = el('div', { class: 'ks-oturumlar' });
          (p.oturumlar || []).forEach(function (o2) {
            var T = o2.testler || [], fazla = T.length > 8 ? T.length - 8 : 0;
            var ul = el('ul', null);
            T.slice(0, 8).forEach(function (t) { ul.appendChild(el('li', null, el('span', null, t.ad), el('b', null, t.soru + '\u00a0soru'))); });
            if (fazla) ul.appendChild(el('li', { class: 'ks-fazla' }, el('span', null, 've ' + fazla + ' branş daha (masada hepsi var)')));
            ot.appendChild(el('div', { class: 'ks-oturum' }, el('h3', null, o2.ad), o2.sure ? el('p', { class: 'ks-kart-alt' }, o2.sure + '\u00a0dakika') : null, ul));
          });
          k.appendChild(el('h3', { class: 'ks-ara-bas' }, 'Oturumlar ve soru dağılımı'));
          k.appendChild(ot);
          var bugun = bugunStr();
          var T2 = (p.tarihler || []).filter(function (t) { return !t.tarih || t.tarih >= bugun; }).slice(0, 4);
          k.appendChild(el('h3', { class: 'ks-ara-bas' }, 'Yaklaşan tarihler'));
          if (!T2.length) k.appendChild(el('p', { class: 'ks-not' }, 'Yeni tarih açıklanınca masaya eklenir.'));
          else {
            var tl = el('ul', { class: 'ks-tarihler' });
            T2.forEach(function (t) {
              var bas = t.basvuru && t.basvuru[0] ? 'Başvuru: ' + trTarih(t.basvuru[0]) + (t.basvuru[1] ? ' – ' + trTarih(t.basvuru[1]) : '') : null;
              tl.appendChild(el('li', null, el('span', { class: 'ks-tarih' }, t.tarih ? trTarih(t.tarih) : 'Tarih henüz açıklanmadı'), el('span', null, t.ad), bas ? el('span', { class: 'ks-not' }, bas) : null));
            });
            k.appendChild(tl);
          }
          var kaynak = (p.tarihler || []).map(function (t) { return t.duyuru || t.kaynak; }).filter(Boolean)[0];
          if (kaynak && /^https:\/\//.test(kaynak)) k.appendChild(el('p', null, el('a', { class: 'ks-dis', href: kaynak, target: '_blank', rel: 'noopener noreferrer' }, 'Resmî kaynağı aç (yeni sekmede)')));
          return k;
        }
        SINAV_SAYFA.map(function (x) { return x[0]; }).forEach(function (ad) {
          var d = el('button', { type: 'button', class: 'ks-cip', 'aria-pressed': 'false' }, ad);
          d.addEventListener('click', function () { grupSec(ad); });
          cipD[ad] = d; cipler.appendChild(d);
        });
        s.appendChild(cipler); s.appendChild(ayrinti);
        var pk = ''; try { pk = String((CM.veri && CM.veri.al ? CM.veri.al('profil', {}) || {} : {}).program || ''); } catch (e) { pk = ''; }      // masası kurulu olan kendi sınavını açık bulur
        grupSec(Object.keys(GRUP).filter(function (g) { return GRUP[g].indexOf(pk) >= 0; })[0] || SINAV_SAYFA[0][0]);
        var her = el('div', { class: 'ks-her' }, el('h2', null, 'Her sınavda masa şunları yapar'));
        var hl = el('ul', { class: 'ks-her-liste' });
        HER_SINAV.forEach(function (x) { hl.appendChild(el('li', null, el('b', null, x.b), el('span', null, x.m))); });
        her.appendChild(hl); s.appendChild(her);
        s.appendChild(el('p', { class: 'ks-not' }, 'Özet paylaşmak öğrencinin kendi kararıdır. 18 yaşından küçüklerde ve yaşını belirtmeyenlerde güçlü yanlar ve ilgi alanları kapalı başlar; yalnız öğrenci açarsa gider.'));
      };

      function rolSayfa(kod) {
        return function (s) {
          var r = rolBul(kod), ek = ROL_EK[kod] || {};
          s.appendChild(baslik(r.ad, r.h1 || r.baslik, ek.neden, kod));
          if (kod === 'yonetici') {   // okul: dört cümle + okul/ sayfası. Adımlar, sorular ve veli notu orada düz yazıdır; burada yazdırma ve karekod kutusu ÇİZİLMEZ.
            var bo = bolum('Kısaca'); bo.appendChild(maddeler(r.m)); s.appendChild(bo);
            s.appendChild(el('p', null, el('a', { class: 'dugme ana', href: (CM.KOK || '') + 'okul/' }, 'Okullar için sayfayı aç')));
            return;
          }
          var iki = el('div', { class: 'ks-iki' });
          var b1 = bolum('Neler yapar?'); b1.appendChild(maddeler(r.m)); iki.appendChild(b1);
          var b2 = bolum('Nasıl başlanır?'); b2.appendChild(adimlar(ek.adim || [])); iki.appendChild(b2);
          s.appendChild(iki);
          if (kod === 'ogrenci') {      /* 1.1: masada olup sitede hiç yazmayan kolaylıklar (özellik listesi, 2 Ocak 2027); sözler ekrandaki adlarla aynıdır */
            var iki2 = el('div', { class: 'ks-iki' });
            var b3 = bolum('Çalışırken bunlar da var'); b3.appendChild(maddeler(BUNLAR[0])); iki2.appendChild(b3);
            var b4 = bolum('Kendin için bunlar da var'); b4.appendChild(maddeler(BUNLAR[1])); iki2.appendChild(b4);
            s.appendChild(iki2);
          }
          if (kod === 'ogrenci') { s.appendChild(telefonTur()); s.appendChild(kocBolumu()); }   // kapı 276: ana sayfadan taşındı (beş ekranın uzun açıklaması, koç ve özel öğretmen)
          if (kod === 'ogretmen' || kod === 'veli') s.appendChild(telefonTur(kod));
          if (kod === 'ogretmen' || kod === 'veli') {   // önce hazır örnek (cihaza hiçbir şey kaydetmez), yanında gerçek masa
            var orn = ornekBag(kod, 'Örneğe bak'); orn.className = 'dugme ana';
            s.appendChild(el('p', { class: 'ks-rol-git' }, orn, el('a', { class: 'ks-dis', href: (CM.KOK || '') + kod + '/' }, kod === 'veli' ? 'Veli masasını aç' : 'Öğretmen masasını aç')));
          }
          s.appendChild(sss(SSS[kod] || []));
          if (kod === 'ogretmen' || kod === 'veli') s.appendChild(payYap(null, kod));
        };
      }
      ROLLER.forEach(function (r) { CIZ[r.kod] = rolSayfa(r.kod); });

      CIZ.soz = function (s) {
        s.appendChild(baslik('Sözümüz', 'Bilgilerin satılmaz', 'Masadayım’ı neden böyle kurduğumuzu, her sözün arkasındaki nedenle birlikte anlatıyoruz.', 'soz'));
        s.appendChild(el('h2', { class: 'gizli' }, 'Sözlerimiz ve nedenleri'));
        var ul = el('ul', { class: 'ks-soz-liste' });
        SOZ.forEach(function (x, i) { ul.appendChild(el('li', { class: 'ks-kart' }, el('h3', null, x), el('p', null, SOZ_NEDEN[i] || ''))); });
        s.appendChild(ul);
        var uc = el('section', { class: 'ks-kart ks-ucret', 'aria-labelledby': 'ksUcretB' }, el('h3', { id: 'ksUcretB' }, UCRET.baslik), el('p', null, UCRET.giris));
        var ucl = el('ul', { class: 'ks-madde' });
        UCRET.maddeler.forEach(function (x) { ucl.appendChild(el('li', null, el('b', null, x[0] + ' '), x[1])); });
        uc.appendChild(ucl);
        uc.appendChild(el('p', { class: 'ks-imza' }, el('b', null, 'Kurucu'), el('br'), 'Kahyon'));
        var ikili = el('div', { class: 'ks-soz-ikili' });
        ikili.appendChild(uc);
        var mk = el('section', { class: 'ks-kart ks-mektup', 'aria-labelledby': 'ksMektupB' }, el('h3', { id: 'ksMektupB' }, 'Masayı neden kurduk'));
        MEKTUP.forEach(function (x) { mk.appendChild(el('p', /^Herkesin dershaneye/.test(x) ? { class: 'ks-vurgu' } : null, x)); });
        mk.appendChild(el('p', { class: 'ks-imza' }, el('b', null, 'Kurucu'), el('br'), 'Kahyon'));
        ikili.appendChild(mk);
        s.appendChild(ikili);
        s.appendChild(payYap());
      };

      function sayfaAc(kod, odak, sessiz) {
        if (!CIZ[kod]) kod = 'ana';
        gecmisYaz(kod);
        etkin = kod;
        try { window.sessionStorage.setItem('cm-tanitim-sayfa', kod); } catch (e) { /* yok say */ }   // yenilenirse aynı sayfa gelsin
        var gg = gecis2(kod); gec.textContent = gg.ad; gecF = gg.f; satirDenetle();
        Object.keys(navDugme).forEach(function (x) { if (x === kod) navDugme[x].setAttribute('aria-current', 'page'); else navDugme[x].removeAttribute('aria-current'); });
        seciliGorunsun();
        if (gizliDinle) { gizliDinle(); gizliDinle = null; }
        sonOrnekYaz = null;
        while (ekran.firstChild) ekran.removeChild(ekran.firstChild);
        var s = el('div', { class: 'ks-sayfa ks-sayfa-' + kod });
        CIZ[kod](s);
        s.appendChild(sayfaSonu(kod));
        ekran.appendChild(s);
        if (!hareketsiz() && !sessiz) { s.classList.add('ks-gecis'); }      // sessiz: panelden yeni yazı geldi, giriş hareketi yeniden oynamaz
        if (CM.kay) CM.kay(0, false); else window.scrollTo(0, 0);
        if (odak) { var h = s.querySelector('.ks-h1'); if (h) { try { h.focus({ preventScroll: true }); } catch (e) { /* yok say */ } } }
      }

      /* Geri tuşu (kapı 286): sekmeler tam sayfa gibi değişir ama adres aynı kalır; geçmişe kayıt eklenmediği için Geri kişiyi siteden çıkarıyordu.
         İlk sekme değişiminde geçmişe TEK kayıt eklenir ({ ksSayfa, ksIlk }); sonraki değişimler o kaydı günceller (her sekme için ayrı kayıt birikmez).
         Geri: açılıştaki sekmeye döner; zaten o sekmedeyse (ya da bir daha basılırsa) bugünkü gibi önceki sayfaya gider. İleri: son bakılan sekme geri gelir.
         Yalnız durumu boş olan ya da kendi kaydımız olan girdiye dokunulur: pencere ({ cmPencere }, arayuz.js) ve "Masanı kur" ({ masaKur }, kabuk.js) girdileri olduğu gibi kalır.
         gecmisUstte: kişi bizim eklediğimiz kayıtta duruyor. Bir pencerenin kapanırken yaptığı geri adımı bununla ayrılır (o adım açılış girdisine iner; siteden çıkarılmaz).
         Adres değişmez, hiçbir kayıt yazılmaz. Tanıtım kapanınca dinleyici kalkar ve kendi kaydımızın üstünden açılış girdisine inilir (kayittanIn): Geri boşa gitmez, yeniden açılan tanıtım eski sekmeyi devralmaz. */
      /* “Hakkında” (o.son: 'Kapat'; kapı 286, üçüncü tur): tanıtım bir ekranın ÜSTÜNDE açılır ve geçmişe kendi açılış girdisini ekler ({ ksHak }). Eklenmezse Geri arkadaki ekranı
         değiştirir (Daha → Plan), tanıtım ise ekranda kalırdı. Açılış sekmesinde Geri o girdiden iner ve tanıtımı “Kapat” gibi kapatır: arkadaki ekran, kaydırma yeri ve odak yerinde kalır.
         Sekme değişince bugünkü tek kayıt ({ ksSayfa }) bu girdinin üstüne eklenir: Geri önce açılış sekmesine, bir daha basılınca kapanışa götürür. hakTaban: tanıtımın açıldığı girdinin durumu;
         Geri ile YALNIZ ona inildiğinde kapanır. İlk giriş tanıtımı girdi eklemez: kök sayfada (o.son yok) da, veli ve öğretmen sayfasında (sayfaBaslat; o.son 'Veli masası →' / 'Öğretmen masası →') da
         Geri bugünkü gibi önceki sayfaya çıkar. Bu yüzden ölçü 'son' yazısının varlığı DEĞİL, 'Kapat' olmasıdır (ustte). Eklenirse: bağlantıyla gelen kişinin Geri'si boş sayfada kalır, her yenileme bir boş adım biriktirir.
         Açılışta zaten { ksHak } girdisinde duruluyorsa (iniş bitmeden açıldı) ikincisi eklenmez, duran girdi devralınır (hakTaban '*': altındaki girdinin durumu bilinmez, bizim olmayan ilk girdide kapanır).
         Adres değişmez, hiçbir kayıt yazılmaz. */
      var dokundu = false, dokunduF = function () { dokundu = true; };
      var gecmisIlk = null, gecmisGeri = false, gecmisUstte = false, hak = false, hakTaban = '', geridenKapandi = false, ustte = o.son === 'Kapat';
      function durumYazi(st) { try { return JSON.stringify(st === undefined ? null : st); } catch (e) { return '?'; } }
      function gecmisYaz(kod) {
        try {
          var st = window.history.state, bizim = !!(st && st.ksSayfa);
          if (gecmisIlk === null && ustte) {
            gecmisIlk = kod; hak = true;
            if (st && st.ksHak) hakTaban = '*'; else { hakTaban = durumYazi(st); window.history.pushState({ ksHak: 1 }, ''); }
            return;
          }
          if (gecmisIlk === null) { gecmisIlk = bizim && CIZ[st.ksIlk] ? st.ksIlk : kod; gecmisUstte = bizim; return; }   // açılış: geçmişe dokunulmaz (yenilenen sayfada kayıt bizimse açılış sekmesi ondan okunur)
          if (gecmisGeri || kod === etkin) return;
          if (bizim) window.history.replaceState({ ksSayfa: kod, ksIlk: gecmisIlk }, '');
          else if (!st || (hak && st.ksHak)) { window.history.pushState({ ksSayfa: kod, ksIlk: gecmisIlk }, ''); gecmisUstte = true; }
        } catch (e) { /* geçmişe yazılamadı: Geri bugünkü gibi çalışır */ }
      }
      function geriGel(e) {
        if (bitti) return;
        var st = e.state, bizim = !!(st && st.ksSayfa), hakta = hak && !!(st && st.ksHak), ustteydi = gecmisUstte;
        if (hak && !bizim && !hakta) { if (hakTaban === '*' || durumYazi(st) === hakTaban) { geridenKapandi = true; kapat(); } return; }   // “Hakkında”nın açıldığı girdiye inildi: “Kapat” gibi kapanır (başka girdi: dokunulmaz)
        var taban = hak ? hakta : !st, k = bizim ? st.ksSayfa : taban ? gecmisIlk : null;
        if (bizim) gecmisUstte = true; else if (taban) gecmisUstte = false;
        if (!k || !CIZ[k]) return;
        if (k === etkin) { if (taban && ustteydi) { try { window.history.back(); } catch (e2) { /* yok say */ } } return; }   // açılış sekmesine menüden dönülmüştü: Geri boşa gitmesin
        gecmisGeri = true; try { sayfaAc(k, true); } finally { gecmisGeri = false; }
      }
      window.addEventListener('popstate', geriGel);

      /* ---- yazdırılabilir tek sayfa ---- */
      var yz = el('div', { class: 'ks-yazdir' }, el('div', { class: 'ks-yz-ust' }, logo('ks-logo'), el('div', null, el('p', { class: 'ks-yz-ad' }, 'Masadayım'), el('p', null, ANA))));
      yz.appendChild(el('h2', null, 'Sözümüz'));
      var yul = el('ul', null); SOZ.forEach(function (x) { yul.appendChild(el('li', null, x)); }); yz.appendChild(yul);
      yz.appendChild(el('h2', null, 'Kimler için?'));
      var rul = el('ul', null); ROLLER.forEach(function (r) { rul.appendChild(el('li', null, r.ozet)); }); yz.appendChild(rul);
      yz.appendChild(el('div', { class: 'ks-yz-alt' }, qrYap(url, 150), el('p', null, 'Karekodu telefonla okutun ya da şu adrese gidin: ', el('b', null, url))));
      ic.appendChild(yz);

      /* ---- aç / kapat ---- */
      var bitti = false;
      /* Son işaretçi basışının anı: kapanış bir parmak/fare tıklamasından mı geldi, onu ayırmak için (Esc ve klavye bunu ayarlamaz). */
      var sonBasis = 0;
      function basisAni() { sonBasis = Date.now(); }
      ['pointerdown', 'touchstart', 'mousedown'].forEach(function (ad) { kok.addEventListener(ad, basisAni, true); });
      function kapat() {
        if (bitti) return; bitti = true; acik = false;
        window.removeEventListener('popstate', geriGel);
        if (CM.icerik) CM.icerik.degisince = null;
        kok.removeEventListener('pointerdown', dokunduF, true); kok.removeEventListener('keydown', dokunduF, true);
        /* Sağ üstteki "… geç" düğmesinin altında sayfanın kendi düğmesi durur (velide Ayarlar). Parmak iki kez değerse ikinci dokunuş ona gitmesin:
           tanıtım bir işaretçi basışıyla kapandıysa, kısa süre yalnız işaretçiyle gelen tıklama yutulur; klavye (detail 0) etkilenmez.
           Esc ya da klavyeyle kapanınca yutma hiç kurulmaz: hemen ardından gelen ilk tıklama kaybolmaz. */
        if (Date.now() - sonBasis < 1000) {
          var yut = function (e) { if (e.detail > 0) { e.preventDefault(); e.stopPropagation(); } };
          document.addEventListener('click', yut, true);
          setTimeout(function () { document.removeEventListener('click', yut, true); }, 700);
        }
        document.removeEventListener('keydown', tus, true);
        window.removeEventListener('pageshow', bellektenDon);
        window.removeEventListener('resize', satirDenetle);
        if (gizliDinle) gizliDinle();
        document.body.classList.remove('ks-acik');
        if (CM.renk && CM.renk.site) CM.renk.site(false);
        if (kok.parentNode) kok.parentNode.removeChild(kok);
        if (o.anahtar && CM.veri && CM.veri.hizli) CM.veri.hizli.koy(o.anahtar, new Date().toISOString().slice(0, 10));
        window.scrollTo(0, y0);
        if (onceki && onceki.focus && document.body.contains(onceki)) { try { onceki.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
        /* Sekme kaydından inerken tarayıcı o girdinin eski kaydırma yerini (tanıtımınkini) geri verir; ekran kişinin bıraktığı yerde kalsın diye inişten sonra yeniden konur. */
        var inis = !geridenKapandi && (gecmisUstte || hak);   // Geri ile kapandıysa zaten açılış girdisindeyiz: inilecek adım yok
        kayittanIn(inis).then(function () {
          if (inis || geridenKapandi) { window.scrollTo(0, y0); requestAnimationFrame(function () { window.scrollTo(0, y0); }); }
          coz();
        });
      }
      function tus(e) {
        /* Tanıtımın üstünde bir pencere açıksa ("Bize yaz", destek kartı) tuşlar onundur: Tab karttaki düğmelerde gezer, Esc tanıtımı değil üsttekini kapatır. */
        if (document.querySelector('dialog[open]')) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          if (!ZOR) { kapat(); return; }
          /* Rol seçilmeden kapanmaz: ilk ekrana (rol sorusuna) döner. */
          ilkEkranaDon();
          return;
        }
        if (e.key !== 'Tab') return;
        var L = [].filter.call(kok.querySelectorAll('button:not([disabled]),a[href],summary,[tabindex="0"]'), function (x) { return x.offsetParent !== null; });
        if (!L.length) return;
        var a = document.activeElement, i = L.indexOf(a);
        if (e.shiftKey && (i <= 0)) { e.preventDefault(); L[L.length - 1].focus(); }
        else if (!e.shiftKey && (i === L.length - 1 || i < 0)) { e.preventDefault(); L[0].focus(); }
      }
      gec.addEventListener('click', function () { gecF(); });
      document.addEventListener('keydown', tus, true);
      /* Bellekten dönüş (kapı 276): ana sayfadaki "… masamı kur" bu sayfayı '?sinav=' ile yeniden yükler; o yükleme oturumu "masada" ('1') yapar ve sınav isteğini yazar.
         Kişi "Masanı kur" penceresinden geri basınca tarayıcı bu sayfayı bellekten getirirse betik yeniden çalışmaz: ekranda tanıtım durur, oturum işareti ise "masada" kalır;
         ardından yenileyen ya da siteye dönen kişi yine "Masanı kur" penceresine düşerdi. Bu yüzden bellekten dönüşte, YALNIZ kök sayfada, profil listesi boş, rol işareti yok,
         oturumda sınav isteği var ve kayıtlar okununca cihazda masa, veli kaydı ya da öğretmen kaydı YOKSA oturum "tanıtım açık" yapılır ve sınav isteği silinir.
         Masası, veli ya da öğretmen kaydı olan cihazda hiçbir şey yapmaz. Hiçbir kayıt yazılmaz (yalnız bu sekmenin oturum işareti). kapat() dinleyiciyi kaldırır. */
      function bellektenDon(e) {
        try {
          /* Üçüncü tur: bu sayfa bellekteyken AYNI SEKMEDE masa kuruldu (ana sayfa → "… masamı kur" → ad ve şifre → geri). Bellekten dönen sayfanın betiği hâlâ "profil yok"
             durumundadır (açık profil yok, şifre kapısı beklemiyor); "Sınava hazırlanıyorum"a basılırsa kapı şifre sormadan geçilir, o oturumda otomatik kilit ve "Çıkış" da olmaz.
             Bu yüzden sayfa YENİDEN YÜKLENİR: yeni sayfa kayıtları baştan okur ve bugünkü kapıdan geçer (masa kilitliyse şifre sorar). Yalnız profil listesinin dolu olduğuna bakılır (aşağıdaki koşulla aynı ölçü); hiçbir kayıt yazılmaz.
             Sayfa yüklenirken masası zaten olan cihazda koşul çalışmaz: orada ya açık profil vardır ya da kapı beklemektedir. Veli ve öğretmen sayfasında, örnek masada çalışmaz. */
          if (e && e.persisted && !bitti && EV === 'masa' && !CM.ornekKip && R && R.profilVar() && CM.veri && CM.veri.kisi && !CM.veri.kisi.aktif() && !CM.veri.kisi.bekliyor()) { window.location.reload(); return; }
          if (!e || !e.persisted || bitti || EV !== 'masa' || CM.ornekKip || !R || !R.sinavIstek || R.profilVar() || R.al() || !R.sinavIstek.al() || !CM.veri || !CM.veri.hazirla) return;
          CM.veri.hazirla().then(function () {
            if (bitti || CM.veri.kalici === false || CM.veri.masaVar() || R.kayitVar('veli') || R.kayitVar('ogretmen')) return;
            R.sinavIstek.sil();
            try { window.sessionStorage.setItem('cm-tanitim-oturum', 'acik'); } catch (e2) { /* yok say */ }
          }, function () { /* kayıtlar okunamadı: hiçbir şey değişmez */ });
        } catch (e1) { /* yok say */ }
      }
      window.addEventListener('pageshow', bellektenDon);
      /* Dar telefonda ad ile sağdaki düğme arasında en az 10 px kalır (düğmenin 3 px'lik halkası hariç). Sığmıyorsa önce düğmenin yazısı kısalır; yine sığmıyorsa yalnız logo kalır. */
      function adDenetle(bar) {
        var ad = kok.querySelector('.ks-bar-ad'); if (!ad || !gec.isConnected) return;
        var dar = function () { return gec.getBoundingClientRect().left - ad.getBoundingClientRect().right < 13; }, tam = gec.textContent;
        if (!dar()) return;
        var L = [tam.replace(/ →$/, '')]; if (hedefi(etkin) === EV && tam === ETIKET[EV]) L.push(ETIKET.masa, 'Masam →');   // kendi masasına giden düğme "Masama geç" de olabilir; 320 px'te "Masam"
        for (var i = 0; i < L.length; i++) { gec.textContent = L[i]; if (!dar()) return; }
        gec.textContent = tam;
        bar.classList.add('ks-bar-adsiz');
      }
      /* Menü yana taşıyorsa kenarı yumuşakça solar: sağda devamı var, kaydırınca solda da (CSS maskesi; renge ve temaya bağlı değildir). */
      function navKenar() {
        var tasar = nav.scrollWidth > nav.clientWidth + 1;
        nav.classList.toggle('ks-nav-sol', tasar && nav.scrollLeft > 4);
        nav.classList.toggle('ks-nav-sag', tasar && nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4);
      }
      nav.addEventListener('scroll', navKenar, { passive: true });
      /* Menü yana taşıyorsa seçilen düğme, kenardaki solmanın (40 px, CSS) dışında tam görünür; zaten öyleyse menü yerinde kalır, düğmeler parmağın altından kaçmaz. */
      var navEn = '';
      function navOlcu() { return nav.clientWidth + '/' + nav.scrollWidth; }   // yazı tipi geç yerleşince çerçeve aynı kalır, içerik genişler
      function seciliGorunsun() {
        var d = navDugme[etkin], PAY = 46; navEn = navOlcu();
        if (d && nav.scrollWidth > nav.clientWidth) {
          var sol = d.offsetLeft, sag = sol + d.offsetWidth;   // nav position:relative: offsetLeft menüye göre
          if (sol - PAY < nav.scrollLeft) nav.scrollLeft = Math.max(0, sol - PAY); else if (sag + PAY > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = sag - nav.clientWidth + PAY;
        }
        navKenar();
      }
      /* Menü tek satıra sığmıyorsa (uzun düğme yazısı, yakın görünüm) ikinci satıra iner; sığdığı sürece tek satırda kalır. */
      function satirDenetle() {
        var b0 = kok.querySelector('.ks-bar'); if (!b0) return;
        b0.classList.remove('ks-bar-adsiz'); var tamAd = etkin ? gecis2(etkin).ad : ''; if (tamAd && gec.isConnected && gec.textContent !== tamAd) gec.textContent = tamAd;   // ekran genişleyince ok geri gelir
        satirIc(); adDenetle(b0);
        if (navOlcu() !== navEn) seciliGorunsun();   // ekran döndü ya da yazı tipi yerleşti; kişinin kendi kaydırması (genişlik aynı) bozulmaz
      }
      function satirIc() {
        var bar = kok.querySelector('.ks-bar'); if (!bar) return;
        bar.classList.remove('ks-bar-iki', 'ks-bar-sik');
        if (nav.scrollWidth <= nav.clientWidth + 1) { navKenar(); return; }
        bar.classList.add('ks-bar-sik');
        /* yatay telefon (alçak ekran): yükseklik az, tek satırda kalır; menü yana kaydırılır */
        if (window.innerHeight <= 520 && window.innerWidth >= 640) { navKenar(); return; }
        if (nav.scrollWidth > nav.clientWidth + 1) bar.classList.add('ks-bar-iki');
        navKenar();
      }
      window.addEventListener('resize', satirDenetle);
      /* Yazı tipi sonradan yerleşince genişlikler değişir; çubuk bir kez daha ölçülür. */
      try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!bitti) satirDenetle(); }); } catch (e) { /* yok say */ }

      /* Karşılama belgenin kendi kaydırmasını kullanır: açıkken uygulama gövdesi gizlidir (CSS: body.ks-acik), kapanınca eski düzen ve kaydırma konumu geri gelir. */
      if (CM.renk && CM.renk.site) CM.renk.site(true);   // site hep kendi rengimizde; içeride seçilen renk kapanınca geri gelir
      document.body.classList.add('ks-acik');
      document.body.appendChild(kok);
      /* Sağ üst düğmenin yazısı sayfaya göre değişir; genişliği değişince ortadaki menü kayıyor, peş peşe basışlar boşa geliyordu (13.12).
         Düğme en uzun yazının genişliğinde sabitlenir. */
      (function () {
        var L = [o.son].concat(Object.keys(ETIKET).map(function (k) { return ETIKET[k]; })).filter(Boolean), enGenis = 0, ilkYazi = gec.textContent;
        L.forEach(function (y) { gec.textContent = y; enGenis = Math.max(enGenis, gec.getBoundingClientRect().width); });
        gec.textContent = ilkYazi; if (enGenis) gec.style.minWidth = Math.ceil(enGenis) + 'px';
      })();
      var ilk = o.sayfa || (o.rol && o.rol !== 'ogrenci' && CIZ[o.rol] ? o.rol : 'ana');
      sayfaAc(ilk, true);
      cizOnden();
      /* Panelde yeni yayın varsa bu açılışta görünür: yazılar yerinde değişir. Şerit, ana cümle ya da bant değiştiyse ana sayfa yeniden çizilir; kişi dokunduysa ya da kaydırdıysa çizilmez,
         ana sayfaya yeniden gelince görünür (elindeki iş bölünmez). */
      kok.addEventListener('pointerdown', dokunduF, true); kok.addEventListener('keydown', dokunduF, true);
      if (CM.icerik && CM.icerik.tazele) {
        CM.icerik.degisince = function (D, ust) {
          if (bitti) return;
          if (ust && etkin === 'ana' && !dokundu && (window.pageYOffset || 0) < 40) { sayfaAc('ana', true, true); return; }
          var g = document.createTreeWalker(ekran, NodeFilter.SHOW_TEXT, null), n, i;
          while ((n = g.nextNode())) for (i = 0; i < D.length; i++) if (n.nodeValue === D[i][0]) { n.nodeValue = D[i][1]; break; }
        };
        CM.icerik.tazele();
      }
    });
  };

  /* İnternetsiz açılış (19.12): veli ve öğretmen sayfası servis çalışanını YALNIZ cihazda kayıt varsa kaydeder
     (ilk çocuk kartı, ilk sınıf ya da kaydedilen ilk özet; veli.js ve ogretmen.js çağırır). Yalnız bakıp çıkan ziyaretçiye
     bütün masa paketi indirilmez. Kayıt birkaç saniye sonra yapılır; birden çok çağrı tek kayıttır. */
  /* hemen (22.12): "Uygulamayı yükle" kabul edildiği anda beklemeden kaydedilir; kurulan uygulama internetsiz ilk açılışta da gelsin. */
  var swIstendi = false, swHemen = false;
  CM.swKaydet = function (hemen) {
    if (swIstendi && (!hemen || swHemen)) return;
    try {
      if (!('serviceWorker' in navigator) || !/^https?:$/.test(window.location.protocol) || !CM.KOK) return;
      swIstendi = true; if (hemen) swHemen = true;
      setTimeout(function () {
        try { navigator.serviceWorker.register(CM.KOK + 'sw.js', { scope: CM.KOK, updateViaCache: 'none' }).catch(function () { /* internetsiz destek kurulamadı; sayfa yine çalışır */ }); } catch (e) { /* yok say */ }
      }, hemen ? 0 : 4000);
    } catch (e) { /* yok say */ }
  };
  /* Veli ve öğretmen sayfaları: ilk ziyarette kendiliğinden, ilgili sekme seçili. (Öğrenci uygulamasında kabuk.js çağırır.) */
  function sayfaBaslat() {
    var b = document.body && document.body.getAttribute('data-ks');
    if (!b) return;
    function acma() { if (CM.renk && CM.renk.site) CM.renk.site(false); }                                        // tanıtım açılmıyor: ekran kendi renginde
    try { if (CM.ortam && CM.ortam().kurulu) CM.swKaydet(); } catch (e) { /* yok say */ }   // ana ekrana eklenmişse, daha kayıt yokken de internetsiz açılır
    var anahtar = b === 'veli' ? 'karsilamaVeli' : 'karsilamaOgretmen';
    if (CM.veri && CM.veri.hizli && CM.veri.hizli.al(anahtar, null)) { acma(); return; }
    /* Çocuğunun ya da öğrencisinin bağlantısıyla gelip kaydeden kişi tanıtımı hiç görmemiştir: bir sonraki açılışta kaydının yerine tanıtım çıkmasın (337).
       Bu sayfanın kaydı oluştuğu an "görüldü" yazılır; daha önce kaydetmiş olanda rol işareti (rol.js, kayitIsareti) aynı işi görür. Örnekle gezen kayıtlı sayılmaz. */
    function kayitliysa() { try { if (!/^#\/ornek/.test(window.location.hash || '') && CM.veri.kalici !== false && !CM.veri.hizli.al(anahtar, null) && CM.rol && CM.rol.kayitVar(b)) CM.veri.hizli.koy(anahtar, bugunStr()); } catch (e) { /* yok say */ } }
    try {
      if (CM.veri && CM.veri.hizli && CM.rol && CM.rol.al() === b) { CM.veri.hizli.koy(anahtar, bugunStr()); acma(); return; }
      if (CM.veri && CM.veri.hizli && CM.veri.hazirla && CM.veri.dinle) { CM.veri.dinle(kayitliysa); CM.veri.hazirla().then(kayitliysa, function () { /* kayıtlar okunamadı: hiçbir şey yazılmaz */ }); }
    } catch (e) { /* yok say */ }
    try {
      if (window.sessionStorage.getItem('cm-tanitim-goruldu') === b) {
        window.sessionStorage.removeItem('cm-tanitim-goruldu');
        if (CM.veri && CM.veri.hizli) CM.veri.hizli.koy(anahtar, new Date().toISOString().slice(0, 10));
        acma(); return;
      }
    } catch (e) { /* yok say */ }
    /* Öğrencinin paylaştığı bağlantıyla gelen (#p=…) doğrudan özeti görsün; tanıtım araya girmesin (Hakkında'dan açılabilir). */
    if (/^#(p=|\/ornek)/.test(window.location.hash || '')) { acma(); return; }   // örnekle gezmeye gelen de doğrudan örneği görsün
    CM.karsilama.ac({ anahtar: anahtar, rol: b, sayfa: b, son: b === 'veli' ? 'Veli masası →' : 'Öğretmen masası →' });
  }
  /* "Hakkında" düğmeleri: data-ks-hakkinda="rol" */
  function dugmeBagla() {
    [].forEach.call(document.querySelectorAll('[data-ks-hakkinda]'), function (d) {
      d.addEventListener('click', function () { CM.karsilama.ac({ rol: d.getAttribute('data-ks-hakkinda') || 'ogrenci', son: 'Kapat' }); });
    });
  }
  /* Yalnız yazdırma denetimi için: ?karsilama&yazdir adresi karşılamayı sayfa yüklenirken hemen açar (PDF çıktısı almak için). Ziyaretçiye görünmez. */
  function yazdirKancasi() {
    if (/[?&]karsilama/.test(window.location.search) && /[?&]yazdir/.test(window.location.search) && !document.body.getAttribute('data-ks')) CM.karsilama.ac({ rol: 'ogrenci', son: 'Kapat' });
  }
  function basla() {
    dugmeBagla(); sayfaBaslat(); yazdirKancasi();
    if (!document.getElementById('ekranKap')) kayittanIn();   // veli, öğretmen ve kılavuz sayfası; kök sayfada tanıtımın açılıp açılmayacağı belli olunca kabuk.js çağırır
  }
  if (document.readyState === 'complete' || document.readyState === 'interactive') basla(); else document.addEventListener('DOMContentLoaded', basla);
})();
