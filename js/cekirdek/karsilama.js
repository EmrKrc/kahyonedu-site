/* Kahyon Çalışma Masası · karşılama sayfası (css/karsilama.css ile birlikte).
   İlk ziyarette açılış sahnesinden ÖNCE gösterilir; "Hakkında" bağlantısıyla istenen zaman yeniden açılır.
   Yalnız bugün kodda var olan özellikler yazılır; olmayanın yanına "Yakında" etiketi konur (özellik açılınca `yakinda` işareti kaldırılır).
   Kayıt gerekmez; görüldü bilgisi cihazda (CM.veri.hizli) tutulur. Dış istek yok; karekod yerel üretilir (CM.qr).
   CM.karsilama.ac({anahtar, rol, son}) → Promise (kapanınca çözülür) · CM.karsilama.ICERIK (nasil.js kısa özet için). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};

  var ANA = 'Sınava hazırlanan herkes için ücretsiz çalışma masası. LGS’den KPSS’ye, uygulamadaki bütün sınavlar için.';

  /* Sınav grupları: uygulamadaki gerçek listeye göre (veri/sinavlar.json programları). Tarih yazılmaz; tarihler uygulamada ÖSYM ve MEB takviminden gelir. */
  var SINAVLAR = [
    { ad: 'LGS', alt: '8. sınıf', m: 'Altı dersin konu listesi. Üç yanlış bir doğruyu götürür; net buna göre hesaplanır.' },
    { ad: 'YKS', alt: 'TYT · AYT · YDT', m: 'Sayısal, Eşit Ağırlık, Sözel ve Dil alanlarına göre konu listeleri. Dört yanlış bir doğruyu götürür.' },
    { ad: 'KPSS', alt: 'Lisans · Ön lisans · Ortaöğretim · A grubu', m: 'Genel Yetenek–Genel Kültür konuları; A grubunda branşına göre. Kamu ilanlarını profiline göre süzer.' },
    { ad: 'AGS', alt: 'MEB-AGS · AGS-ÖABT', m: 'Branşına göre konu listeleri; iki sınavın tarihi de takvimde.' },
    { ad: 'ALES', alt: 'ALES/1 · ALES/2 · ALES/3', m: 'Konu listeleri ve yaklaşan ALES döneminin tarihine geri sayım.' },
    { ad: 'DGS', alt: 'Dikey Geçiş Sınavı', m: 'Konu listeleri ve sınav tarihine geri sayım.' },
    { ad: 'YDS', alt: 'YDS · e-YDS', m: 'Yanlış doğruyu götürmez; net buna göre hesaplanır. İki sınavın tarihi takvimde.' },
    { ad: 'MSÜ', alt: 'Milli Savunma Üniversitesi', m: 'Askerî öğrenci aday belirleme sınavı için konu listeleri ve geri sayım.' }
  ];

  /* Her sınavda masanın yaptıkları (hepsi uygulamada var). */
  var HER_SINAV = [
    { b: 'Konu listesi ve tekrar', m: 'Çalıştığın konuları işaretlersin; tekrar günleri kendiliğinden önüne gelir.' },
    { b: 'Test ve deneme', m: 'Doğru, yanlış, boşunu yazarsın; net, sınavın kendi kuralıyla hesaplanır. Yanlışlarının nedenini işaretlersin.' },
    { b: 'Bugün senin dersin', m: 'Uzun süredir bakmadığın ders öne çıkar. Vaktin kısıtlıysa vaktine göre öneri alırsın.' },
    { b: 'Güçlü yanların', m: 'Kayıtlarından çıkan olumlu cümleleri kanıtlarıyla görürsün. İstersen “Kendini tanı” ile ilgi alanlarını keşfedersin.' },
    { b: 'Sınav haftası ve uyku', m: 'Sınava yaklaşırken sade öneriler, isteğe bağlı kaygı notu ve sınav sabahı listesi. Sınava kalan gün hep görünür.' },
    { b: 'Süre, hedef ve hatırlatma', m: 'Çalışma süreni, hedef netini ve haftalık planını tutarsın; takvimine hatırlatma ekleyebilirsin.' }
  ];

  /* y: true → bugün henüz yok, "Yakında" etiketi alır. */
  var ROLLER = [
    { kod: 'ogrenci', ad: 'Öğrenciyim', baslik: 'Öğrenci için', ozet: 'Öğrenci: bugün hangi derse bakacağını görür; konu, test ve denemelerini tek yerde tutar.', m: [
      { t: 'Bugün senin dersin: uzun süredir bakmadığın ders öne çıkar. Son kararı sen verirsin.' },
      { t: 'Konu, test, deneme, video ve tekrar takibin tek yerde. Hedefini sen koyarsın.' },
      { t: 'Kayıtlarından güçlü yanlarını görürsün. İstersen “Kendini tanı” ile ilgi alanlarını da keşfedersin; bu bir test değildir.' },
      { t: 'Özetini istediğin kişiyle sen paylaşırsın. Kimse seni kıyaslamaz; kayıtların cihazında durur, hesap açmazsın.' }
    ] },
    { kod: 'yetiskin', ad: 'Yetişkin adayım', baslik: 'Yetişkin aday için', ozet: 'Yetişkin aday: KPSS, ALES, DGS, YDS ve AGS için, kısıtlı vaktine göre çalışma önerisi alır; veli onayı gerekmez.', m: [
      { t: 'Vaktin kısıtlıysa “Bugün ne kadar vaktin var?” diye sorar: 15 ile 90 dakikaya sığan tek bir yol çıkar. Az bir süre de hiç yoktan iyidir.' },
      { t: 'Kamu ilanlarını profiline göre süzersin. “Uygunsun” denmez; son karar için resmî ilanı sen okursun.' },
      { t: 'Haftalık planın ve Pazar özeti için takvimine hatırlatma ekleyebilirsin. Bildirim ve hesap yoktur.' },
      { t: 'Veli onayı gerekmez. Özetini yalnız istersen paylaşırsın; güçlü yanların ve ilgi alanların da senin kararındır.' }
    ] },
    { kod: 'veli', ad: 'Veliyim', baslik: 'Veli için', ozet: 'Veli: çocuğunun paylaştığı haftalık özetten ne kadar çalıştığını, dinlenip dinlenemediğini ve güçlü yanlarını görür.', m: [
      { t: 'Çocuğunuzun haftasını özet olarak görürsünüz: ne kadar çalıştı, hangi derse ne kadar zaman ayırdı, dinlenebildi mi.' },
      { t: 'Özeti çocuğunuz seçip paylaşır. Kendi notları ona kalır. 18 yaşından küçükse güçlü yanları ve ilgi alanları özette her zaman yer alır; onu doğru yönlendirebilirsiniz.' },
      { t: 'Özette, sorgulamadan konuşmaya başlamanız için hazır sorular vardır. Dinlenme günü de önerebilirsiniz; kabul etmek çocuğun kararıdır.' },
      { t: 'Onayınızı vermeniz ve özetin size kendiliğinden ulaşması, Ocak’ta gelecek sunucuyla mümkün olacak.', y: true }
    ] },
    { kod: 'ogretmen', ad: 'Öğretmenim', baslik: 'Öğretmen için', ozet: 'Öğretmen: öğrencilerin paylaştığı özetlerle sınıfın gidişatını, öğrencilerin güçlü yanlarını ve ilgi alanlarını görür, isteğe bağlı ek çalışma önerir.', m: [
      { t: 'Öğrencilerin paylaştığı özetlerle sınıfın gidişatını, güçlü yanlarını ve ilgi alanlarını tek tabloda görürsünüz. Öğrenciler birbirinin bilgisini görmez.' },
      { t: 'İsteğe bağlı ek çalışma önerirsiniz; öğrencinin Bugün ekranında görünür. Bu, okulun resmî ödevinin yerine geçmez.' },
      { t: 'Okul onayıyla sınıf açarsınız ve soru paylaşırsınız.', y: true },
      { t: 'Zorlanan öğrenciye sessizce ek çalışma verirsiniz; öğrencinin ekranında sıradan bir ek çalışma gibi görünür.', y: true }
    ] },
    { kod: 'yonetici', ad: 'Okul yöneticisiyim', baslik: 'Okul yöneticisi için', ozet: 'Okul yöneticisi: öğretmen hesapları okulun e-postasıyla onaylanır; ücretsiz, reklamsız, öğrenci bilgisi satılmaz.', m: [
      { t: 'Öğretmen hesapları okulun resmî e-postasıyla onaylanır. Okulun haberi olmadan kimse öğretmen olamaz.', y: true },
      { t: 'Ücretsizdir, reklam yoktur. Öğrenci bilgisi satılmaz, kimseyle paylaşılmaz.' },
      { t: 'Sıralama, liste ve öğrenciler arası mesaj yoktur. Öğrencinin bilgilerini yalnız kendisi, paylaştığı öğretmeni ve velisi görür.' },
      { t: 'Rehber öğretmenleriniz, öğrencinin paylaştığı güçlü yanlar ve ilgi alanlarıyla görüşmeye hazırlanabilir. Veli toplantısı için aşağıda yazdırılabilir tek sayfa var.' }
    ] }
  ];

  /* Sık sorulanlar: uygulamanın bugünkü gerçeğine göre. y: true → bugün henüz yok, "Yakında" etiketi alır. */
  var SSS = {
    ogrenci: [
      { q: 'Hesap açmam gerekir mi?', a: 'Hayır. Hesap, parola ya da e-posta yok. Adresi açar, kullanmaya başlarsın.' },
      { q: 'Kayıtlarım nerede durur? Telefonumu değiştirirsem ne olur?', a: 'Kayıtların yalnız bu cihazda, tarayıcının içinde durur; bizim sunucumuza gitmez. Telefon değiştireceksen eski telefonda Ayarlar › Verin › “Yedek al” ile bir dosya indir. Yenisinde “Yedekten geri yükle” de.' },
      { q: 'İnternet olmadan çalışır mı?', a: 'Bir kez açtıktan sonra çoğu bölüm internetsiz de açılır. Video ve resmî sayfa bağlantıları internet ister.' },
      { q: 'Hangi sınavı seçeceğim? Sonra değiştirebilir miyim?', a: 'İlk açılışta hazırlandığın sınavı seçersin; istersen bu adımı atlarsın. Ayarlar’dan istediğin zaman değiştirirsin.' },
      { q: 'Sınav kaygısı ve uyku için bir şey var mı?', a: 'Evet. “Sınav haftası ve uyku” sayfasında sade öneriler, isteğe bağlı bir kaygı notu (cihazında kalır, istediğinde silersin) ve sınav sabahı listesi var. Gece geç çalışırken seni bir kez, yargılamadan hatırlatır. Bugün ekranından ya da Daha menüsünden ulaşırsın.' },
      { q: 'Ücretli bir bölümü var mı? Masrafı kim karşılıyor?', a: 'Hayır. Hepsi ücretsiz, hiçbir yerde reklam yok. Masrafını Kahyon karşılar.' },
      { q: 'Güçlü yanlarım ve “Kendini tanı” bir test mi?', a: 'Hayır. Kendini tanıma aracıdır; doğru ya da yanlış cevap yok, puan da yok. Güçlü yanların yalnız kendi kayıtlarından çıkar. Kesin yönlendirme için rehber öğretmenle konuş.' },
      { q: 'Güçlü yanlarımı ve ilgi alanlarımı kim görür?', a: 'Sen. Özet bağlantısı hazırlarsan, bağlantıyı açan kişi de görür. 18 yaşından küçüksen velin ve öğretmenin seni doğru yönlendirebilsin diye bu bölümler paylaştığın her özette yer alır. 18 yaşındaysan ya da büyüksen çıkarabilirsin. Notların hiçbir zaman gitmez.' },
      { q: 'Öğretmenim ya da ailem neyi görür?', a: 'Yalnız senin paylaştığını. Paylaş ekranında hangi bilgilerin gideceğini sen işaretlersin ve göndermeden önce özeti görürsün. Notların özete girmez.' }
    ],
    yetiskin: [
      { q: 'Çalışıyorum, vaktim kısıtlı. Nasıl kullanırım?', a: 'Bugün ekranında 15, 30, 45, 60 ya da 90 dakikadan birini seçersin; o süreye sığan tek bir yol çıkar. Haftalık planını takvimine de ekleyebilirsin.' },
      { q: 'Veli onayı ya da hesap gerekir mi?', a: 'Hayır. Hesap, parola ve veli onayı yoktur. Kayıtların yalnız bu cihazda durur; özetini yalnız istersen paylaşırsın.' },
      { q: 'Kamu ilanlarını nasıl kullanırım?', a: 'Öğrenim durumunu, puanını ve tercih ettiğin illeri girersin; ilanlar buna göre süzülür. “Uygunsun” denmez; son karar için resmî ilanı okursun.' },
      { q: 'Ücretli bir bölümü var mı?', a: 'Hayır. Hepsi ücretsiz, hiçbir yerde reklam yok.' },
      { q: 'Güçlü yanlar ve “Kendini tanı” bana ne sağlar?', a: 'Güçlü yanların kendi kayıtlarından çıkar; “Kendini tanı” ise isteğe bağlı bir ilgi envanteridir ve bir test değildir. Sonuçlar cihazında durur; paylaşmak senin kararındır.' }
    ],
    veli: [
      { q: 'Çocuğumun neyi paylaştığını nasıl görürüm?', a: 'Çocuğunuz “Paylaş → Velime” ile bir bağlantı ya da karekod hazırlar. Açtığınızda özette yalnız çocuğunuzun seçtiği bilgiler bulunur.' },
      { q: 'Özeti nasıl alırım?', a: 'Çocuğunuz bağlantıyı size mesajla gönderir ya da karekodu telefonunuzla okutursunuz. Hesap açmanız gerekmez. Önerimiz, haftada bir Pazar günü birlikte bakmanızdır.' },
      { q: 'Çocuğumun notlarını görebilir miyim?', a: 'Hayır. Notlar çocuğun kendi çalışma defteridir ve özete girmez; çocuk rahat yazsın diye böyle tasarlandı. Siz haftalık özeti görürsünüz.' },
      { q: 'Güçlü yanlar ve ilgi alanları nedir? Görür müyüm?', a: 'Çocuğunuzun kendi çalışma kayıtlarından çıkan olumlu cümleler ve isteğe bağlı bir ilgi envanteri; puan, sıralama ve karşılaştırma yoktur. Çocuğunuz özet bağlantısını paylaştığında görürsünüz; 18 yaşından küçükse bu bölümler her paylaşımda yer alır. Özet kendiliğinden gelmez; bu, Ocak’ta gelecek sunucuyla mümkün olacak.', y: true },
      { q: 'Ücret ya da reklam var mı?', a: 'Hayır. Çalışma Masası her zaman ücretsizdir ve reklam göstermez.' },
      { q: 'Bilgiler satılıyor mu?', a: 'Hayır. Çocuğunuzun bilgileri satılmaz, kimseyle paylaşılmaz. Kayıtlar cihazlarda durur; bizim sunucumuza gitmez.' },
      { q: 'Çocuğum 18 yaşından küçükse?', a: 'Çocuk, paylaşmadan önce sizin bildiğinizi onaylar. Onayı sizin vermeniz ve dilediğinizde geri almanız yakında.', y: true }
    ],
    ogretmen: [
      { q: 'Öğrencim tabloma nasıl eklenir?', a: 'Öğretmen ekranında sınıf oluşturursunuz. Öğrenci kendi masasında “Paylaş → Öğretmenime” ile bağlantı ya da karekod hazırlar; siz açınca öğrenci sınıfınıza eklenir. Bağlantı göndermeyen öğrenci eklenmez.' },
      { q: 'Ek çalışma nasıl öneririm? Bu bir ödev mi?', a: 'Öğretmen ekranında ek çalışma hazırlayınca bir karekod ve bağlantı oluşur; sınıfta karekodu gösterirsiniz, isteyen öğrenci okutur ve çalışma Bugün ekranında görünür. Bitirdiğinde sonraki özetinde size yansır. Bu, okulun resmî ödevi değildir. Okulun resmî ödev ve duyuruları için MEB’in belirlediği platformlar kullanılır; mesajlaşma grubundan ek çalışma gönderilmez (MEB 2026-2027 genelgesi).' },
      { q: 'Öğrencilerin özel bilgilerini görür müyüm?', a: 'Hayır. Yalnız öğrencinin sizinle paylaşmayı seçtiği özeti görürsünüz: çalışma süreleri, konu, test ve deneme özetleri gibi. Adı, okulu, telefonu ve notları özette yer almaz; öğrenciyi takma adıyla ya da sizin verdiğiniz adla görürsünüz.' },
      { q: 'Güçlü yanları ve ilgi alanlarını nerede görürüm?', a: 'Öğrenci özetini size paylaşınca, sınıf tablosunda “İlgi alanları” sütununda ve öğrencinin sayfasında “Güçlü yanlar” ile “İlgi alanları” kartlarında. 18 yaşından küçük öğrencide bu bölümler her paylaşımda yer alır.' },
      { q: 'Ücret var mı?', a: 'Hayır. Çalışma Masası ücretsizdir ve reklam göstermez.' },
      { q: 'Sınıfım nerede durur, kaybolur mu?', a: 'Sınıfınız yalnız sizin cihazınızda, bu tarayıcıda durur. Tarayıcı verisini silerseniz silinir; öğretmen ekranından yedek alıp geri yükleyebilirsiniz.' },
      { q: 'Sınıf açmak için okul onayı gerekiyor mu?', a: 'Bugün sınıfı kendi cihazınızda hemen açarsınız. Okul onayıyla sınıf açma yakında.', y: true }
    ],
    yonetici: [
      { q: 'Okulumuzda nasıl kullanılır?', a: 'Öğrenciler adresi kendi telefon ya da bilgisayarından açar; kurulum, okul sunucusu ya da hesap gerekmez. Öğretmenler ayrı bir ekran kullanır; veliler çocuklarından gelen bağlantıyla bakar.' },
      { q: 'Velilere nasıl anlatırız?', a: 'Bu sayfanın en altındaki “Yazdır” düğmesi tek sayfalık bir özet hazırlar: sözümüz, kimler için olduğu ve karekod. Veli toplantısında dağıtabilirsiniz.' },
      { q: 'Öğrenci bilgisi nerede durur?', a: 'Öğrencinin kendi cihazında. Bizim sunucumuza gitmez, okula da kendiliğinden ulaşmaz. Öğretmen yalnız öğrencinin paylaştığını görür.' },
      { q: 'Kurumsal anlaşma ya da ödeme gerekir mi?', a: 'Hayır. Sözleşme, kayıt ya da ödeme yoktur; her zaman ücretsizdir.' },
      { q: 'Rehber öğretmenlerimiz güçlü yanları ve ilgi alanlarını nasıl kullanır?', a: 'Öğrenci özetini rehber öğretmene de paylaşabilir. Bu bölümler görüşmeye başlamak için bir zemin sağlar; bir test ya da tanı değildir.' },
      { q: 'Öğrenciler birbirinin bilgisini görür mü?', a: 'Hayır. Sıralama, liste ve öğrenciler arası mesaj yoktur.' },
      { q: 'MEB genelgesiyle nasıl bir arada kullanılır?', a: 'Çalışma Masası öğrencinin kendi çalışma aracıdır; okulun resmî ödev ve duyuru kanalının yerine geçmez. Okulun resmî ödev ve duyuruları için MEB’in belirlediği platformlar kullanılır; mesajlaşma grubundan ek çalışma gönderilmez (MEB 2026-2027 genelgesi).' },
      { q: 'Öğretmen hesapları nasıl doğrulanır?', a: 'Okulun resmî e-postasıyla onay yakında. Bugün öğretmen ekranı hesap gerektirmez.', y: true }
    ]
  };

  var SOZ = [
    'Her zaman ücretsiz: masrafını Kahyon karşılar. Reklam yok, satılmaz.',
    'Öğrencinin bilgileri satılmaz, kimseyle paylaşılmaz. Kayıtlar öğrencinin cihazında durur; neyi kime göstereceğine öğrenci karar verir.',
    'Herkes kendi yolunda: sıralama, liste ve öğrenciler arası mesaj yok. Öğrenciler birbirinin bilgisini görmez.',
    'Hedefimiz: Çalışma Masası’nı bir eğitim vakfına bağlayıp bu sözleri kalıcı kılmak.'
  ];


  /* ---- Sayfa sayfa anlatım (06.12, başkan: "web sitesi gibi, her sekme kendi sayfası, soru işareti kalmasın") ---- */
  var NEDEN = [
    { b: 'Nereden başlayacağını bilmek', m: 'Sınava hazırlanmak çoğu zaman yalnız yapılan bir iş. Ne çalıştığını görmek ve bugün nereden başlayacağını bilmek yükü hafifletir. Masa bunun için var.' },
    { b: 'Herkese aynı imkân', m: 'Ücretli bir uygulamaya ya da kursa erişemeyen öğrenci de aynı düzenle çalışabilsin diye her zaman ücretsiz ve reklamsız.' },
    { b: 'Bilgi öğrencinin elinde', m: 'Hesap açtırmıyoruz. Kayıtlar öğrencinin cihazında durur; neyin kime gideceğine öğrenci karar verir.' },
    { b: 'Kıyas yok, kendi yolun var', m: 'Sıralama, liste ve öğrenciler arası mesaj yok. Herkes yalnız kendi dünüyle karşılaştırılır.' }
  ];
  var ADIMLAR = [
    { b: 'Sınavını seç', m: 'Masayı açınca hazırlandığın sınavı seçersin. Konu listesi ve sınav tarihi kendiliğinden gelir.' },
    { b: 'Her gün masaya otur', m: 'Bugün ekranı ne çalışacağını önerir: tekrar sırası gelen konu, uzun süredir bakmadığın ders, vaktine uyan kısa yol.' },
    { b: 'Kaydet ve gör', m: 'Konu, test ve denemelerini yazarsın. Netin, gidişatın ve güçlü yanların kendi kayıtlarından çıkar.' },
    { b: 'İstersen paylaş', m: 'Haftalık özetini velinle ya da öğretmeninle bağlantı veya karekodla paylaşırsın. Göndermeden önce neyin gideceğini görürsün.' }
  ];
  /* Rol sayfaları: neden + nasıl başlanır (hepsi bugün uygulamada var). */
  var ROL_EK = {
    ogrenci: { neden: 'Sınava giden yolu, her gün atılabilecek küçük adımlara bölmek için.', adim: [
      'Adresi aç. Hesap, parola ya da e-posta yok.',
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
    veli: { neden: 'Çocuğunuzla sorgulamadan, onun paylaştığı özet üzerinden haftasını konuşabilmeniz için.', adim: [
      'Çocuğunuz kendi masasında “Paylaş › Velime” ile bir bağlantı ya da karekod hazırlar.',
      'Bağlantıyı açarsınız ya da karekodu telefonunuzla okutursunuz. Hesap gerekmez.',
      'Özette çalışma süresi, derslere ayrılan zaman, dinlenme ve güçlü yanlar yer alır.',
      'Özetteki hazır sorularla, örneğin Pazar günü birlikte konuşursunuz.'
    ] },
    ogretmen: { neden: 'Sınıfınızın gidişatını, öğrencinin kendi isteğiyle paylaştığı özetle görebilmeniz için.', adim: [
      'Öğretmen ekranını açıp bir sınıf oluşturursunuz (aşağıdaki bağlantı).',
      'Öğrenci kendi masasında “Paylaş › Öğretmenime” ile bağlantı hazırlayıp size gönderir.',
      'Sınıf tablosunda gidişatı, güçlü yanları ve ilgi alanlarını görürsünüz.',
      'İsterseniz ek çalışma hazırlayıp karekodunu sınıfta gösterirsiniz; okutan öğrencinin Bugün ekranına düşer. Okulun resmî ödev ve duyuruları için MEB’in belirlediği platformlar kullanılır; mesajlaşma grubundan ek çalışma gönderilmez (MEB 2026-2027 genelgesi).'
    ] },
    yonetici: { neden: 'Okulunuz kurulum, sözleşme ve ücret olmadan öğrencilerine düzenli bir çalışma aracı sunabilsin diye.', adim: [
      'Adresi ya da karekodu öğrencilerle paylaşın.',
      'Öğretmenlerinize öğretmen ekranını tanıtın.',
      'Veli toplantısında aşağıdaki “Yazdır” ile tek sayfalık özeti dağıtın.',
      'Rehber öğretmenleriniz görüşmeye öğrencinin paylaştığı özetle hazırlanabilir.'
    ] }
  };
  var SOZ_NEDEN = [
    'Sunucu, alan adı ve geliştirme masrafını Kahyon kendi bütçesinden karşılar; öğrenciden, veliden ya da okuldan para alınmaz. Ücretli bölüm ya da reklam olursa öğrencinin dikkati satılan bir şeye dönüşür; masa, çalışmak için var.',
    'Hesap açtırmadığımız için elimizde öğrenci bilgisi yoktur; satılacak bir şey de yoktur. Paylaşım, öğrencinin kendi hazırladığı bağlantıyla olur.',
    'Kıyaslama çoğu zaman çalışma isteğini değil kaygıyı artırır. Her öğrenci yalnız kendi gidişatını görür.',
    'Bir vakfa bağlanınca bu sözler tek bir kişinin ya da şirketin kararına bağlı kalmaz.'
  ];
  /* Sınav grupları → sinavlar.json program kodları (tek kaynak: veri/sinavlar.json). */
  var GRUP = { LGS: ['lgs'], YKS: ['yks'], KPSS: ['kpss-lisans', 'kpss-onlisans', 'kpss-ortaogretim', 'kpss-a'], AGS: ['ags'], ALES: ['ales'], DGS: ['dgs'], YDS: ['yds'], 'MSÜ': ['msu'] };
  var SAYFALAR = [['ana', 'Ana sayfa'], ['sinav', 'Sınavlar'], ['ogrenci', 'Öğrenci'], ['yetiskin', 'Yetişkin'], ['veli', 'Veli'], ['ogretmen', 'Öğretmen'], ['yonetici', 'Okul'], ['soz', 'Sözümüz']];
  CM.karsilama = { ICERIK: { ana: ANA, roller: ROLLER, soz: SOZ, sinavlar: SINAVLAR, sss: SSS } };

  function el(ad, oz) {
    var e = document.createElement(ad), i, c;
    if (oz) Object.keys(oz).forEach(function (k) { if (oz[k] !== null && oz[k] !== undefined) e.setAttribute(k, oz[k]); });
    for (i = 2; i < arguments.length; i++) { c = arguments[i]; if (c === null || c === undefined) continue; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    return e;
  }
  var LOGO = '<svg viewBox="2 2 44 44" aria-hidden="true" focusable="false"><rect x="2" y="2" width="44" height="44" rx="11" fill="#4FE3B1"/><path d="M24 9.5 A14.5 14.5 0 0 0 24 38.5" fill="none" stroke="#021219" stroke-width="3.4" stroke-linecap="round"/><g fill="#021219"><circle cx="29.6" cy="10.6" r="1.85"/><circle cx="34.6" cy="13.8" r="1.85"/><circle cx="37.8" cy="18.7" r="1.85"/><circle cx="37.8" cy="29.3" r="1.85"/><circle cx="34.6" cy="34.2" r="1.85"/><circle cx="29.6" cy="37.4" r="1.85"/></g><circle cx="38.5" cy="24" r="2.15" fill="#fff"/><path d="M19.5 16 V32 M21 24.5 L28.5 16 M23.5 22.5 L29 32" fill="none" stroke="#021219" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function logo(sinif) { var s = el('span', { class: sinif, 'aria-hidden': 'true' }); s.innerHTML = LOGO; return s; }
  function adres() { return CM.KOK && /^https?:/.test(CM.KOK) ? CM.KOK : (window.location.origin + window.location.pathname.replace(/(veli|ogretmen|nasil)\/(index\.html)?$/, '')); }
  function qrYap(url, boyut) {
    var k = el('span', { class: 'ks-qr', role: 'img', 'aria-label': 'Çalışma Masası adresinin karekodu' });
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


  /* Açılış canlandırması (süs; aria-hidden): öğrenci → Paylaş → veli ve öğretmen → okul. 4–5 sn, bir kez, son karede durur.
     Yalnız transform / opacity / stroke-dashoffset. Hareketsiz tercihte hiç hareket yok (son kare). Ekrandan çıkınca ve sekme gizliyken durur. */
  var SAHNE = '<svg viewBox="0 0 480 200" focusable="false" aria-hidden="true">'
    + '<rect x="1" y="1" width="478" height="198" rx="16" fill="#06262f" stroke="#17414b" stroke-width="2"/>'
    + '<g class="a-okul" fill="none" stroke="#70E4C0" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" opacity=".4"><path d="M196 54 L240 26 L284 54Z"/><rect x="206" y="54" width="68" height="26"/><rect x="232" y="64" width="16" height="16"/><path d="M214 62 V72 M266 62 V72"/></g>'
    + '<g class="a-masa" fill="none" stroke="#70E4C0" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 170 H156"/><circle cx="46" cy="116" r="9"/><path d="M28 168 C28 138 64 138 64 168"/><rect x="72" y="110" width="56" height="38" rx="4" fill="#0a303a"/><path d="M64 152 H136"/></g>'
    + '<g class="a-ekran"><rect x="78" y="117" width="44" height="18" rx="4" fill="#70E4C0" fill-opacity=".22" stroke="#70E4C0" stroke-width="1.5"/><path d="M84 124 H110 M84 129 H100" stroke="#F4F8F5" stroke-width="2" stroke-linecap="round"/></g>'
    + '<g class="a-btn"><rect x="138" y="121" width="30" height="20" rx="10" fill="#70E4C0"/><path d="M147 131 L158 126 M147 131 L158 136" stroke="#021219" stroke-width="2" stroke-linecap="round"/><circle cx="147" cy="131" r="2.4" fill="#021219"/><circle cx="159" cy="126" r="2.4" fill="#021219"/><circle cx="159" cy="136" r="2.4" fill="#021219"/></g>'
    + '<g fill="none" stroke="#70E4C0" stroke-width="2" stroke-linecap="round"><path class="a-cizgi" pathLength="1" d="M168 131 C236 131 282 150 350 150"/><path class="a-cizgi" pathLength="1" d="M168 131 C236 131 282 87 346 87"/></g>'
    + '<g class="a-tablo" fill="none" stroke="#70E4C0" stroke-width="2" stroke-linecap="round"><rect x="346" y="48" width="108" height="66" rx="7" fill="#0a303a"/><path d="M356 60 H400"/><rect x="354" y="72" width="92" height="9" rx="3" stroke-opacity=".5" stroke-width="1.5"/><rect class="a-satir" x="354" y="83" width="92" height="9" rx="3" fill="#70E4C0" stroke-width="1.5"/><rect x="354" y="94" width="92" height="9" rx="3" stroke-opacity=".5" stroke-width="1.5"/></g>'
    + '<g class="a-tel" fill="none" stroke="#70E4C0" stroke-width="2" stroke-linecap="round"><rect x="352" y="118" width="46" height="74" rx="9" fill="#0a303a"/><path d="M366 125 H384"/><g class="a-pkart"><rect x="358" y="136" width="34" height="26" rx="5" fill="#70E4C0" fill-opacity=".22"/><path d="M364 144 H384 M364 151 H376" stroke="#F4F8F5"/></g></g>'
    + '</svg>';

  function sahneYap() {
    var k = el('div', { class: 'ks-sahne', 'aria-hidden': 'true' });
    k.innerHTML = SAHNE;
    var alt = el('div', { class: 'ks-alt' }, el('span', { class: 'ks-c1' }, 'Bugün senin dersin'), el('span', { class: 'ks-c2' }, 'Özetini sen paylaşırsın'));
    k.appendChild(alt);
    return k;
  }

  var acik = false;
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
      var kok = el('div', { id: 'karsilama', class: 'ks', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Kahyon Çalışma Masası tanıtımı' });
      var ic = el('div', { class: 'ks-ic' });
      var gec = el('button', { type: 'button', class: 'dugme ana ks-gec-ust' }, o.son || 'Masama geç');
      var nav = el('nav', { class: 'ks-nav', 'aria-label': 'Sayfalar' });
      var navDugme = {}, etkin = null;
      SAYFALAR.forEach(function (x) {
        var d = el('button', { type: 'button', class: 'ks-nav-dugme' }, x[1]);
        d.addEventListener('click', function () { sayfaAc(x[0], true); });
        navDugme[x[0]] = d; nav.appendChild(d);
      });
      kok.appendChild(el('div', { class: 'ks-bar' }, el('div', { class: 'ks-bar-ic' },
        el('button', { type: 'button', class: 'ks-bar-ad', 'aria-label': 'Ana sayfa' }, logo('ks-logo-k'), el('span', null, 'Kahyon', el('span', { class: 'ks-bar-alt' }, ' Çalışma Masası'))),
        nav, gec)));
      kok.querySelector('.ks-bar-ad').addEventListener('click', function () { sayfaAc('ana', true); });
      kok.appendChild(ic);
      var ekran = el('div', { class: 'ks-ekran' });
      ic.appendChild(ekran);

      /* ---- ortak parçalar ---- */
      function baslik(ust, h, alt) {
        var k = el('header', { class: 'ks-sayfa-bas' });
        if (ust) k.appendChild(el('p', { class: 'ks-ust-etiket' }, ust));
        k.appendChild(el('h1', { class: 'ks-h1', tabindex: '-1' }, h));
        if (alt) k.appendChild(el('p', { class: 'ks-ana' }, alt));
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
          if (m.y) li.appendChild(el('span', { class: 'ks-yakinda' }, 'Yakında'));
          ul.appendChild(li);
        });
        return ul;
      }
      function sss(L, h) {
        var k = el('div', { class: 'ks-ss-kap' }, el('h2', null, h || 'Sık sorulanlar'));
        L.forEach(function (x) {
          var cvp = el('p', null, x.a);
          if (x.y) cvp.appendChild(el('span', { class: 'ks-yakinda' }, 'Yakında'));
          k.appendChild(el('details', { class: 'ks-ss' }, el('summary', null, x.q), cvp));
        });
        return k;
      }
      function payYap(h) {
        var pay = bolum(h || 'Öğretmenine ve velilere göster', 'ks-pay');
        pay.appendChild(el('p', null, 'Bağlantıyı gönderin ya da karekodu telefonla okutun. Veli toplantısı için tek sayfalık özeti yazdırabilirsiniz.'));
        var durum = el('p', { class: 'ks-durum', role: 'status' });
        var dk = el('button', { type: 'button', class: 'dugme ikinci' }, 'Bağlantıyı kopyala');
        dk.addEventListener('click', function () { kopyala(url).then(function (t) { durum.textContent = t ? 'Bağlantı kopyalandı.' : 'Kopyalanamadı. Adres: ' + url; }); });
        var yd = el('button', { type: 'button', class: 'dugme ikinci' }, 'Yazdır (toplantı için tek sayfa)');
        yd.addEventListener('click', function () { try { window.print(); } catch (e) { durum.textContent = 'Bu tarayıcı yazdırmayı açamadı.'; } });
        pay.appendChild(el('div', { class: 'ks-pay-ic' }, qrYap(url, 160), el('div', { class: 'ks-pay-yan' }, el('p', { class: 'ks-url' }, url), el('div', { class: 'dugmeler' }, dk, yd), durum)));
        return pay;
      }
      function gecis(hedef, metin) {
        var d = el('button', { type: 'button', class: 'ks-ileri' }, el('span', { class: 'ks-ileri-ust' }, metin || 'Sıradaki sayfa'), el('span', { class: 'ks-ileri-ad' }, hedef[1] + ' →'));
        d.addEventListener('click', function () { sayfaAc(hedef[0], true); });
        return d;
      }
      function sayfaSonu(kod) {
        var i = SAYFALAR.map(function (x) { return x[0]; }).indexOf(kod);
        var son = el('div', { class: 'ks-son' });
        if (i >= 0 && i < SAYFALAR.length - 1) son.appendChild(gecis(SAYFALAR[i + 1]));
        var gec2 = el('button', { type: 'button', class: 'dugme ana ks-gec' }, o.son || 'Masama geç');
        gec2.addEventListener('click', kapat);
        son.appendChild(gec2);
        son.appendChild(el('nav', { class: 'ks-baglar', 'aria-label': 'Diğer sayfalar' },
          el('a', { href: (CM.KOK || '') + 'nasil/' }, 'Nasıl kullanılır?'),
          el('a', { href: (CM.KOK || '') + 'veli/' }, 'Veli sayfası'),
          el('a', { href: (CM.KOK || '') + 'ogretmen/' }, 'Öğretmen ekranı')));
        return son;
      }
      function rolBul(kod) { return ROLLER.filter(function (x) { return x.kod === kod; })[0]; }

      /* ---- sayfalar ---- */
      var CIZ = {};
      CIZ.ana = function (s) {
        var sahne = sahneYap();
        if (!hareketsiz()) {
          sahne.classList.add('ks-anim', 'ks-oyna');
          gizliDinle = function () { sahne.classList.toggle('ks-dur', document.hidden); };
          document.addEventListener('visibilitychange', gizliDinle);
        }
        s.appendChild(el('div', { class: 'ks-hero' },
          el('div', { class: 'ks-hero-yazi' },
            el('div', { class: 'ks-ust' }, logo('ks-logo'), el('p', { class: 'ks-ust-etiket' }, 'Her zaman ücretsiz · reklamsız · hesapsız')),
            el('h1', { class: 'ks-h1 ks-h1-buyuk', tabindex: '-1' }, 'Kahyon Çalışma Masası'),
            el('p', { class: 'ks-ana' }, ANA),
            el('p', { class: 'ks-amac' }, 'Amacımız: her öğrencinin, nereden başlayacağını bilerek ve kimseyle kıyaslanmadan, kendi masasında düzenli çalışabilmesi.'),
            (function () { var d = el('div', { class: 'ks-hero-dugme' }); var a = el('button', { type: 'button', class: 'dugme ana' }, o.son || 'Masama geç'); a.addEventListener('click', kapat); var b = el('button', { type: 'button', class: 'dugme ikinci' }, 'Sınavları incele'); b.addEventListener('click', function () { sayfaAc('sinav', true); }); d.appendChild(a); d.appendChild(b); return d; })()),
          el('div', { class: 'ks-hero-sahne' }, sahne, el('p', { class: 'ks-sahne-son' }, 'Herkes kendi yerinde, bilgi öğrencinin elinde.'))));

        var n = bolum('Neden yaptık?');
        var nk = el('ul', { class: 'ks-kartlar ks-kartlar-4' });
        NEDEN.forEach(function (x) { nk.appendChild(el('li', { class: 'ks-kart' }, el('h3', null, x.b), el('p', null, x.m))); });
        n.appendChild(nk); s.appendChild(n);

        var a = bolum('Masa nasıl çalışır?');
        a.appendChild(adimlar(ADIMLAR)); s.appendChild(a);

        var k = bolum('Kimin için?');
        k.appendChild(el('p', { class: 'ks-not' }, 'Kendinize uyan karta dokunun; o sayfada neyi nasıl yapacağınız adım adım anlatılıyor.'));
        var kk = el('div', { class: 'ks-kartlar ks-rol-kartlar' });
        ROLLER.forEach(function (r) {
          var d = el('button', { type: 'button', class: 'ks-kart ks-kart-dugme' }, el('h3', null, r.baslik), el('p', null, r.ozet.replace(/^[^:]+:\s*/, '')), el('span', { class: 'ks-kart-git' }, 'Ayrıntılar →'));
          d.addEventListener('click', function () { sayfaAc(r.kod, true); });
          kk.appendChild(d);
        });
        k.appendChild(kk); s.appendChild(k);

        s.appendChild(sss([SSS.ogrenci[0], SSS.ogrenci[1], SSS.ogrenci[2], SSS.ogrenci[5]], 'Önce bunları merak edebilirsiniz'));
      };

      CIZ.sinav = function (s) {
        s.appendChild(baslik('Sınavlar', 'Hangi sınava hazırlanıyorsun?', 'Masada sekiz sınav grubu var. Sınavına dokun: oturumları, süreleri, soru sayılarını, yanlış kuralını ve yaklaşan tarihleri gör. Bilgiler resmî takvimden alınır.'));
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
            if (v.kaynakNotu) ayrinti.appendChild(el('p', { class: 'ks-not' }, v.kaynakNotu));
          }).catch(function () {
            if (secili !== ad) return;
            yuk.textContent = 'Ayrıntılar şu an yüklenemedi; internet bağlantını kontrol edip sayfayı yenile. Masayı açınca sınav bilgileri uygulamada da var.';
          });
        }
        function programCiz(p) {
          var k = el('div', { class: 'ks-program' });
          var yg = p.yanlisGoturur ? p.yanlisGoturur + ' yanlış 1 doğruyu götürür' : 'Yanlış doğruyu götürmez';
          k.appendChild(el('dl', { class: 'ks-bilgi' },
            el('div', null, el('dt', null, 'Sınavın adı'), el('dd', null, p.ad)),
            el('div', null, el('dt', null, 'Düzenleyen'), el('dd', null, p.kurum)),
            el('div', null, el('dt', null, 'Net hesabı'), el('dd', null, yg))));
          if (p.durumNotu) k.appendChild(el('p', { class: 'ks-uyari' }, p.durumNotu));
          var ot = el('div', { class: 'ks-oturumlar' });
          (p.oturumlar || []).forEach(function (o2) {
            var T = o2.testler || [], fazla = T.length > 8 ? T.length - 8 : 0;
            var ul = el('ul', null);
            T.slice(0, 8).forEach(function (t) { ul.appendChild(el('li', null, el('span', null, t.ad), el('b', null, t.soru + ' soru'))); });
            if (fazla) ul.appendChild(el('li', { class: 'ks-fazla' }, el('span', null, 've ' + fazla + ' branş daha (masada hepsi var)')));
            ot.appendChild(el('div', { class: 'ks-oturum' }, el('h3', null, o2.ad), o2.sure ? el('p', { class: 'ks-kart-alt' }, o2.sure + ' dakika') : null, ul));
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
        Object.keys(GRUP).forEach(function (ad) {
          var d = el('button', { type: 'button', class: 'ks-cip', 'aria-pressed': 'false' }, ad);
          d.addEventListener('click', function () { grupSec(ad); });
          cipD[ad] = d; cipler.appendChild(d);
        });
        s.appendChild(cipler); s.appendChild(ayrinti);
        grupSec('LGS');
        var her = el('div', { class: 'ks-her' }, el('h2', null, 'Her sınavda masa şunları yapar'));
        var hl = el('ul', { class: 'ks-her-liste' });
        HER_SINAV.forEach(function (x) { hl.appendChild(el('li', null, el('b', null, x.b), el('span', null, x.m))); });
        her.appendChild(hl); s.appendChild(her);
        s.appendChild(el('p', { class: 'ks-not' }, 'Özet paylaşmak öğrencinin kendi kararıdır. 18 yaşından küçüklerde güçlü yanlar ve ilgi alanları paylaşılan özette her zaman yer alır; yetişkin adaylarda hepsi isteğe bağlıdır.'));
      };

      function rolSayfa(kod) {
        return function (s) {
          var r = rolBul(kod), ek = ROL_EK[kod] || {};
          s.appendChild(baslik(r.ad, r.baslik, ek.neden));
          var iki = el('div', { class: 'ks-iki' });
          var b1 = bolum('Neler yapar?'); b1.appendChild(maddeler(r.m)); iki.appendChild(b1);
          var b2 = bolum('Nasıl başlanır?'); b2.appendChild(adimlar(ek.adim || [])); iki.appendChild(b2);
          s.appendChild(iki);
          if (kod === 'ogretmen') s.appendChild(el('p', null, el('a', { class: 'ks-dis', href: (CM.KOK || '') + 'ogretmen/' }, 'Öğretmen ekranını aç')));
          if (kod === 'veli') s.appendChild(el('p', null, el('a', { class: 'ks-dis', href: (CM.KOK || '') + 'veli/' }, 'Veli sayfasını aç')));
          s.appendChild(sss(SSS[kod] || []));
          if (kod === 'yonetici' || kod === 'ogretmen' || kod === 'veli') s.appendChild(payYap(kod === 'yonetici' ? 'Okulunuzda tanıtın' : null));
        };
      }
      ROLLER.forEach(function (r) { CIZ[r.kod] = rolSayfa(r.kod); });

      CIZ.soz = function (s) {
        s.appendChild(baslik('Sözümüz', 'Bu masa kimseye satılmaz', 'Çalışma Masası’nı neden böyle kurduğumuzu, her sözün arkasındaki nedenle birlikte anlatıyoruz.'));
        var ul = el('ul', { class: 'ks-soz-liste' });
        SOZ.forEach(function (x, i) { ul.appendChild(el('li', { class: 'ks-kart' }, el('h3', null, x), el('p', null, SOZ_NEDEN[i] || ''))); });
        s.appendChild(ul);
        s.appendChild(payYap());
      };

      function sayfaAc(kod, odak) {
        if (!CIZ[kod]) kod = 'ana';
        etkin = kod;
        Object.keys(navDugme).forEach(function (x) { if (x === kod) navDugme[x].setAttribute('aria-current', 'page'); else navDugme[x].removeAttribute('aria-current'); });
        var d = navDugme[kod];
        if (d && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = d.offsetLeft - (nav.clientWidth - d.offsetWidth) / 2;
        if (gizliDinle) { document.removeEventListener('visibilitychange', gizliDinle); gizliDinle = null; }
        while (ekran.firstChild) ekran.removeChild(ekran.firstChild);
        var s = el('div', { class: 'ks-sayfa ks-sayfa-' + kod });
        CIZ[kod](s);
        s.appendChild(sayfaSonu(kod));
        ekran.appendChild(s);
        if (!hareketsiz()) { s.classList.add('ks-gecis'); }
        window.scrollTo(0, 0);
        if (odak) { var h = s.querySelector('.ks-h1'); if (h) { try { h.focus({ preventScroll: true }); } catch (e) { /* yok say */ } } }
      }

      /* ---- yazdırılabilir tek sayfa ---- */
      var yz = el('div', { class: 'ks-yazdir' }, el('div', { class: 'ks-yz-ust' }, logo('ks-logo'), el('div', null, el('p', { class: 'ks-yz-ad' }, 'Kahyon Çalışma Masası'), el('p', null, ANA))));
      yz.appendChild(el('h2', null, 'Sözümüz'));
      var yul = el('ul', null); SOZ.forEach(function (x) { yul.appendChild(el('li', null, x)); }); yz.appendChild(yul);
      yz.appendChild(el('h2', null, 'Kimler için?'));
      var rul = el('ul', null); ROLLER.forEach(function (r) { rul.appendChild(el('li', null, r.ozet)); }); yz.appendChild(rul);
      yz.appendChild(el('div', { class: 'ks-yz-alt' }, qrYap(url, 150), el('p', null, 'Karekodu telefonla okutun ya da şu adrese gidin: ', el('b', null, url))));
      ic.appendChild(yz);

      /* ---- aç / kapat ---- */
      var bitti = false;
      function kapat() {
        if (bitti) return; bitti = true; acik = false;
        document.removeEventListener('keydown', tus, true);
        if (gizliDinle) document.removeEventListener('visibilitychange', gizliDinle);
        document.body.classList.remove('ks-acik');
        if (kok.parentNode) kok.parentNode.removeChild(kok);
        if (o.anahtar && CM.veri && CM.veri.hizli) CM.veri.hizli.koy(o.anahtar, new Date().toISOString().slice(0, 10));
        window.scrollTo(0, y0);
        if (onceki && onceki.focus && document.body.contains(onceki)) { try { onceki.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
        coz();
      }
      function tus(e) {
        if (e.key === 'Escape') { e.preventDefault(); kapat(); return; }
        if (e.key !== 'Tab') return;
        var L = [].filter.call(kok.querySelectorAll('button:not([disabled]),a[href],summary,[tabindex="0"]'), function (x) { return x.offsetParent !== null; });
        if (!L.length) return;
        var a = document.activeElement, i = L.indexOf(a);
        if (e.shiftKey && (i <= 0)) { e.preventDefault(); L[L.length - 1].focus(); }
        else if (!e.shiftKey && (i === L.length - 1 || i < 0)) { e.preventDefault(); L[0].focus(); }
      }
      gec.addEventListener('click', kapat);
      document.addEventListener('keydown', tus, true);

      /* Karşılama belgenin kendi kaydırmasını kullanır: açıkken uygulama gövdesi gizlidir (CSS: body.ks-acik), kapanınca eski düzen ve kaydırma konumu geri gelir. */
      document.body.classList.add('ks-acik');
      document.body.appendChild(kok);
      var ilk = o.sayfa || (o.rol && o.rol !== 'ogrenci' && CIZ[o.rol] ? o.rol : 'ana');
      sayfaAc(ilk, true);
    });
  };

  /* Veli ve öğretmen sayfaları: ilk ziyarette kendiliğinden, ilgili sekme seçili. (Öğrenci uygulamasında kabuk.js çağırır.) */
  function sayfaBaslat() {
    var b = document.body && document.body.getAttribute('data-ks');
    if (!b) return;
    var anahtar = b === 'veli' ? 'karsilamaVeli' : 'karsilamaOgretmen';
    if (CM.veri && CM.veri.hizli && CM.veri.hizli.al(anahtar, null)) return;
    CM.karsilama.ac({ anahtar: anahtar, rol: b, sayfa: b, son: b === 'veli' ? 'Veli sayfasına geç' : 'Öğretmen ekranına geç' });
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
  function basla() { dugmeBagla(); sayfaBaslat(); yazdirKancasi(); }
  if (document.readyState === 'complete' || document.readyState === 'interactive') basla(); else document.addEventListener('DOMContentLoaded', basla);
})();
