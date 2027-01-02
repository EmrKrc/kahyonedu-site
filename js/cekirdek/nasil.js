/* Kahyon Çalışma Masası · "Nasıl kullanılır?" — öğrenci, veli ve öğretmen için tek kaynak.
   Öğrenci uygulamasında ekran olarak (#/nasil), veli ve öğretmen için ayrı sayfada (nasil/index.html) aynı içerik çizilir.
   Yalnız kodda bulunan özellikler yazılır; yeni özellik eklenince buradaki ilgili madde de güncellenir.
   Bağımlılık yok (CM.ui gerekmez): içerik yalnız metin düğümü olarak yazılır. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var KENDI = CM.ROL_ESITLE ? 'sizin cihazlarınızda açılır' : 'sizin cihazınızda durur';   // veli ve öğretmen cihaz bağlama kapalıyken (surum.js) çoğul söylenmez

  var GRUPLAR = [
    { kod: 'ogrenci', ad: 'Öğrenci', alt: 'Masanı kurmaktan yedek almaya kadar.', bolumler: [
      { ad: 'İlk gün: masanı kur', m: [
        'İlk açılışta iki adımda kurulursun: sınavını seçersin, masan hazır olur; sınav tarihini ve günlük hedefini istersen sonra yazarsın. Altı adımlık kısa tur Kılavuz’un sonundaki “Ekranları tanı”dadır.',
        'Her adımı atlayabilirsin. Hepsini sonradan Ayarlar’dan değiştirirsin.',
        'Masana bir ad yazarsın; gerçek adın olması gerekmez, takma ad olur. Okulun, telefonun ve doğum tarihin sorulmaz; e-postanı yalnız 18 yaşından büyüksen, bize yazarken istersen yazarsın. Hesap açman gerekmez.',
        'Telefonda alttaki çubuktan, bilgisayarda soldaki menüden ekranlar arasında gezersin. Telefonda diğer ekranlar “Daha” altındadır.',
        'Sade menüde “Daha”nın üstünde bir arama kutusu ve “Sık kullandıkların” durur: paylaşım, temel ekranlar, menüne eklediklerin ve en çok açtıkların. “Menümü düzenle” ile hangi ekranların menünde duracağını seçersin; “Bitti” deyince menü bir kerede değişir, “Geri al” eskisine döndürür. Çok açtığın ekran üste kısa yol olarak gelir; “Tüm ekranlar”daki yeri değişmez. Arama alt çubuktaki ekranları da bulur; “veli”, “öğretmen” ya da “özet” yazınca paylaşım kutusu çıkar. KPSS dışında bir sınava hazırlanıyorsan Kamu ilanları, Merkezî atama ve KPSS sık sorulan sorular “Tüm ekranlar”ın en altındaki kapalı kutuda durur; hiçbiri silinmez. Hangi ekranı kaç kez açtığın yalnız bu cihazda durur.',
        'Kılavuz › Ekranları tanı: sınavına göre en çok işine yarayan ekranlar, her ekranın ne işe yaradığı ve masanın bağlandığı adresler. Tanıtımı oradan yeniden açarsın.',
        'Takılırsan Daha › Kılavuz ya da her ekran başlığındaki “?”: ne yapmak istediğini seçersin, masa adım adım gösterir.'
      ] },
      { ad: '“Bugün senin dersin” nasıl seçilir?', m: [
        'Haftalık planında bugüne ders yazdıysan önce o gelir.',
        'Plan boşsa iki şeye bakılır: dersin sınavdaki payı ve o derse en son ne zaman çalıştığın. Payı büyük olan ve uzun süredir bakmadığın ders öne çıkar.',
        'Bugün çalıştığın ders geriye düşer. Bir dersi üç kez ertelersen o ders öne alınır.',
        'Öneriyi beğenmezsen dersi kendin seçebilir ya da erteleyebilirsin. Karar her zaman senindir.'
      ] },
      { ad: 'Bugün ekranı: sade görünüm', m: [
        'Sade görünümde Bugün ekranı yukarıdan aşağıya şöyle durur: kayıtlarının durumu, bugünün dersi, sırası gelen tekrar ve yanlışlar, sınava kalan gün, bugün ne yaptığın.',
        'Öbür kartların hepsi en alttaki “Diğer kartlar”ın altındadır; dokununca açılır. Hiçbir kart silinmez; yalnız yedek hatırlatmasının yerini en üstteki kayıt satırı tutar.',
        'Bütün kartları hep görmek istersen “Hepsini göster”e bas; Ayarlar › Görünüm’den de değiştirirsin. Bütün kartlar açıkken “Sade görünüme geç” ile sadeye dönersin.',
        'Sade görünümde sayacı bitirince tek bir kutu çıkar: kaç soru çözdüğünü yazarsın (boş bırakabilirsin), istersen yarının ilk işini yazarsın, “Tamam” dersin; istemezsen “Atla”. Kutu bir kez çıkar; kapanınca yalnız “kaydedildi” satırı kalır. Süren o anda yazılmıştır; soru kaydı aynı süreyi ikinci kez eklemez.',
        '“Yarının ilk işi” ertesi gün Bugün ekranında dersinin üstünde “Dünden kalan notun” diye seni karşılar.'
      ] },
      { ad: 'Süre, test ve deneme kaydı', m: [
        'Süre: Bugün ekranında sayacı başlatırsın ya da çalıştığın süreyi sonradan elle eklersin.',
        'Test: Testler ekranında dersi seçip doğru ve yanlış sayını yazar, “Kaydet”e basarsın; kısa formda son seçtiğin ders hatırlanır. Konu, boş sayısı, süre, gün ve kaynak “Ayrıntı ekle”nin altındadır; bu alanları daha önce kullandıysan form açık gelir ve dersi her seferinde kendin seçersin. Çalışma bitince çıkan kutudan yazdığın sorular listede “Çalışma sonu” diye görünür. Yanlışlarını yanlış defterine alabilirsin.',
        'Deneme: Denemeler ekranında her test için doğru, yanlış ve boş sayını girersin; netin kendiliğinden hesaplanır.',
        'Yanlış girdiğin kaydı düzeltebilir ya da silebilirsin.'
      ] },
      { ad: 'Net nasıl hesaplanır?', m: [
        'Net, sınavının kendi kuralıyla hesaplanır. Kural “4 yanlış 1 doğruyu götürür” ise: net = doğru − yanlış ÷ 4.',
        'Kural “3 yanlış 1 doğruyu götürür” ise aynı hesap 3 ile yapılır: net = doğru − yanlış ÷ 3. Yanlışın doğruyu götürmediği sınavda netin, doğru sayındır.',
        'Hangi kuralın geçerli olduğu deneme ekranında yazar.',
        'Netten puan hesaplanmaz. Puan her yıl değişen katsayılara bağlıdır; yanlış bir sayı göstermek istemeyiz.'
      ] },
      { ad: 'Tekrar ve hedef', m: [
        'Çalıştığın konu Tekrar ekranında sırası gelince karşına çıkar. Konuyu hatırlayıp hatırlamadığına göre “Unuttum”, “Zor”, “İyi” ya da “Kolay”a basarsın; bir sonraki tekrar tarihi buna göre ayarlanır (herkese açık bir aralıklı tekrar yöntemi, adı FSRS; genel ayarlarla çalışır, sana özel öğrenmez).',
        '“Tahminle buldum” düğmesi, doğru bilsen bile konuyu öğrenilmemiş sayar ve yarın yeniden önüne koyar. Tahminle bulunan, bilinen değildir.',
        'Tekrar aralığı uzun bir süreye ulaşınca konu “pekişti” sayılır.',
        'Tekrar sırası gelmiş bir konudan en az 5 soruluk test kaydedersen masa “Bu test tekrarın sayılsın mı?” diye sorar. “Evet, sayılsın” dersen doğru oranına göre işlenir: %70 ve üstü “İyi”, %50–70 “Zor”, altı “Unuttum”; tahminle bulduğun doğrular sayılmaz. “Geri al”a basarsan ya da o testi silersen tekrar kaydın eski hâline döner. Testte yanlışın varsa önce yanlışların nedeni sorulur; “Geri al” o pencere kapanınca çıkar.',
        'Hedefini net olarak yazarsın (örnek: Türkçe 30 net). Hedef ekranı “şu anki durum” olarak son üç denemenin ortalamasını gösterir.'
      ] },
      { ad: 'Yanlış defteri ve 4 durak', m: [
        'Testler › Yanlış defteri: test kaydındaki yanlışlarını ya da “Yanlış ekle” ile tek tek sorularını yazarsın. İstersen sorunun fotoğrafını eklersin. Tam boyutlu fotoğraf yalnız cihazında durur; küçültülmüş kopyası yedeğe girer (yer sınırına sığanlar).',
        'Yanlışın nedenini seçersin: bilgi eksiği, kavram karıştı, işlem hatası, dikkat ya da okuma, süre yetmedi, tahmin.',
        'Her yanlış dört durak geçer: bugün, 1 gün sonra, 1 hafta sonra (kendi sorunu yeniden çözersin) ve 1 ay sonra son kontrol. Durak tarihlerini tekrar yöntemi ayarlar. Yine yanlış yaparsan ya da tahminle bulursan döngü baştan başlar.',
        'İlk durakta “kitabından bu konuya benzer bir soru bul, sayfasını yaz” denir. Yanlış defteri sana soru önermez, soru çözmez ve ders anlatmaz; düşünmeni kolaylaştırır.',
        'Doğru yaptığın ama emin olamadığın soruları da yazabilirsin: test kaydında sayısını girersin ya da “Yanlış ekle”de “Doğru ama emin değildim”i seçersin. Aynı duraklardan geçer; yanlış sayılmaz, netin ve istatistiklerin değişmez.'
      ] },
      { ad: 'Kendi kuralın', m: [
        'Aynı nedenle aynı konuda üç yanlışa ulaşınca “Bu üç hatada ortak olan ne?” diye sorulur. Tek cümleyle kendi kuralını yazarsın ya da “Şimdi değil” dersin.',
        'Yazdığın kural, o konunun bir sonraki test kaydından önce karşına çıkar. Kurallarını Yanlış defteri sekmesinde düzeltir ya da silersin.',
        'İstersen kaynaklı çalışma ipuçlarına bakarsın; hiçbir yöntem herkes için garanti değildir.'
      ] },
      { ad: 'Ders programım', m: [
        'Daha › Ders programım: okulunun ya da dershanenin programının fotoğrafını çekersin ya da sınıf grubundaki fotoğrafı / PDF’i seçersin. Bugün ekranındaki “Programı aç” ile tam ekran açılır.',
        'İstersen günlere kısaca yazarsın (örn. “Matematik, Fizik”); Bugün ekranı “Bugün okulda: …” der, akşam da yarının derslerini gösterir. El yazısını masa okumaya çalışmaz; yazdıklarını sen girersin.',
        'Fotoğraf ya da PDF yalnız senin cihazlarında durur. Cihazların bağlıysa küçültülmüş kopyası kilitli taşınır, yedeğe de girer. Büyük PDF’in (1 MB üstü) ilk sayfası resme çevrilip taşınır; tamamı eklediğin cihazda kalır.'
      ] },
      { ad: 'Dışarıdan aldığım dersler', m: [
        'Daha › Dışarıdan dersler: özel ders, kurs ya da dershane, etüt, okulun destek kursu ve online canlı dersini yazarsın (haftalık ya da tek seferlik; gün, saat, süre). Ücret, ödeme ve hoca telefonu yazılmaz.',
        'Ders saatleri planına sabit blok olarak girer; o saatler “müsait değilim” sayılır. Ders iptalini ya da ertelemeni tek dokunuşla yaparsın, plan kendini düzeltir.',
        '“Hocaya soracaklarım”: yanlış defterinden, testten ya da konudan tek dokunuşla soru işaretlersin; ders gününde Bugün ekranında hazır sorularını görürsün. Ders sonunda üç satır yazarsın: ne işlendi, verilen ödev ve teslim günü, bir sonraki derse kadar.',
        'Velin ya da öğretmenin özetinde yalnız “haftada şu kadar dışarıdan ders, bir ödev bekliyor” gibi bir satır olur (istersen kapatırsın); hoca adı özete girmez.'
      ] },
      { ad: 'Kaynak kitaplarım ve ücretsiz resmî kaynaklar', m: [
        'Daha › Kaynak kitaplarım: soru bankanı ya da kitabını (ad, ders, toplam test ya da sayfa) yazarsın. Test kaydında kaynağı seçince ilerleme dolar; bitince sakin bir kutlama görürsün. Sıralama ya da puan yoktur.',
        'Yeni bir kaynak eklerken elinde yarım kalan bir kaynak varsa “önce onu bitirmek ister misin?” diye sakin bir not çıkar; karar senindir.',
        'Aynı ekranda ücretsiz resmî kaynaklara (MEB ölçme değerlendirme, EBA, ÖSYM) bağlantılar vardır. Soru metni kopyalanmaz; bağlantılar kurumların kendi sitesine gider. Kitap takası ya da alım satım yoktur.'
      ] },
      { ad: 'Haftalık karne', m: [
        'Daha › Haftalık karne: Pazar akşamından itibaren Bugün ekranında hazır olur. Çalışma süren, çözdüğün soru, tekrar ettiğin konu, biten kaynak ve gelecek hafta için tek bir öneri yazar.',
        'Dil cesaret vericidir; kimseyle ya da önceki haftanla kıyas yoktur. İstersen velinle paylaşırsın: paylaşılan metinde yalnız sayılar ve genel bir öneri olur; ad, kaynak adı ve ders bilgisi girmez.'
      ] },
      { ad: 'Odak modu', m: [
        'Daha › Odak modu: tam ekran bir sayaç ve mola. Çalışma süresini (25, 45, 60 ya da 90 dakika) ve molayı seçersin; istersen konuyu da seçersin. Tarayıcı destekliyorsa ekran açık kalır; desteklemiyorsa ekranda bunu yazar.',
        'Çalışma bitince aynı ekranda bir kutu çıkar (mola seçtiysen mola ekranının içinde): kaç soru çözdüğünü yazarsın, konu seçtiysen “yarın tekrara gelsin” satırını ve yarının ilk işi için sıradaki konuyu görürsün (“Değiştir” ile kendin yazarsın); konu seçmediysen “Yarının ilk işini yaz”a basıp yazabilirsin. Mola bitse de yazdıkların kutuda durur; “Atla” ile hiçbirini yazmadan geçersin.',
        'Odak modu bildirim göndermez ve telefonunun “rahatsız etme” modunu açamaz; onu sen açarsın.',
        'Deneme çözerken mola ve duraklatma yoktur; sınavın gerçek süresi işler. Biten süre, sen istersen o günün çalışma süresine eklenir.'
      ] },
      { ad: 'Odam', m: [
        'Daha › Odam: kendi çalışma odan. Her eşya bir ekrana açılır ve kendi kaydını gösterir (lamba odak modu, kitaplık konular, kutu yanlışlar). “Odayı düzenle” ile manzarayı, masayı, bitkiyi, oda arkadaşını seçersin; hepsi baştan açık.'
      ] },
      { ad: 'Mektuplar', m: [
        'Daha › Mektuplarım: geleceğine ya da ailene mektup yazarsın; ailenden biri de sana yazabilir (telefonu ona uzatırsın). Mektup, senin seçtiğin anda açılır: seçtiğin gün, sınavdan 7 gün önce, sınav sabahı ya da sen istediğinde.',
        'Mektuplar yalnız senin cihazlarında durur; bağlı cihazların varsa kilitli olarak onlara da gelir. Hiçbir özete ya da paylaşım bağlantısına girmez. Kapalı zarf şifreleme değildir: yedek dosyası mektupları açık metin olarak içerir, dosyayı kimseye vermeden önce bunu bil.'
      ] },
      { ad: 'Kâğıt masa', m: [
        'Daha › Kâğıt masa: haftalık planını tek sayfa A4, siyah-beyaz olarak yazdırırsın; dışarıdan derslerin de kâğıtta görünür. Sayfadaki karekodu okutunca telefonda o haftanın ekranı açılır ve işaretlediğin blok günlük kaydına yazılır.',
        'Plan bir sayfaya sığmayacak kadar yoğunsa birkaç sayfaya bölünür; her sayfada başlık ve karekod olur.',
        'Öğretmen için aynı ekrandan 1–30 kopya boş çizelge tek yazdırma işi olarak hazırlanır; öğrenci bilgisi içermez.'
      ] },
      { ad: 'Alıştırma soruları ile resmî çıkmış sorular', m: [
        'Alıştırma soruları Kahyon’un hazırladığı sorulardır. Çıkmış soru değildir; konuyu pekiştirmek içindir.',
        'Çıkmış sorular ÖSYM’ye ve MEB’e aittir. Bunları uygulamada göstermeyiz; yalnız resmî sayfanın bağlantısını veririz.',
        'Resmî bağlantıya dokununca Kahyon’un dışına, kurumun kendi sitesine gidersin.',
        'Bir sınavın resmî sayfası elimizde yoksa bu açıkça yazar; uydurma bağlantı konmaz.'
      ] },
      { ad: 'KPSS ilan profili', m: [
        'Kamu ilanları ekranında öğrenim durumunu, puanını ve tercih ettiğin illeri girersin.',
        'İstersen “Özgeçmişimden doldur” ile özgeçmiş dosyanı (PDF, Word, metin) seçer ya da metnini yapıştırırsın; önerileri tek tek onaylarsın. Dosya ve metin yalnız o pencerede, cihazında okunur; saklanmaz, hiçbir yere gönderilmez.',
        'İlanlar bu profile göre süzülür. Hiçbir ilan için “uygunsun” denmez; son karar için her zaman resmî ilanı okursun.',
        'Profilin yalnız senin cihazlarında durur. Veliye ya da öğretmene giden özete hiçbir zaman girmez.'
      ] },
      { ad: 'Bu hafta bana nasıl destek olabilirsin?', m: [
        'Daha › Paylaş ekranında, evdekilerden bu hafta ne istediğini hazır seçeneklerden seçersin (ör. akşamları sessiz bir ortam, deneme kitabı, Cumartesi dinlenme); istersen kısa bir not yazarsın.',
        'Seçimin yalnız senin cihazlarında durur. Velinle paylaştığın özette “Bu hafta senden isteklerim” satırını açarsan velin masasında “Çocuğunuz bu hafta şunu istiyor” kartı çıkar; açmazsan velin görmez. Her hafta yeniden seçersin.'
      ] },
      { ad: 'Pazar 10 dakikası', m: [
        'Pazar günü Bugün ekranında üç soru çıkar: “Bu hafta neyi başardın?”, “Neyi zor buldun?”, “Gelecek hafta benden ne istersin?”. Puan ve kıyas yoktur; boş bırakabilirsin.',
        'Cevapların sen paylaşmadıkça yalnız sende kalır; paylaşmak istersen her hafta yeniden seçersin. Bunun için Paylaş ekranında “Pazar 10 dakikası cevapların” satırını açarsın. Velin masasında Pazar günü aynı üç soru, konuşmaya başlamak için görünür.'
      ] },
      { ad: 'Sınavdan sonra', m: [
        'Sınav takvimi › Sınavdan sonra: sonuç tarihi, resmî kılavuz bağlantısı ve (KPSS için) kamu ilanları ile ilan profilin tek kartta toplanır. Yeni bilgi eklemez; var olan ekranlara kısa yollar verir.'
      ] },
      { ad: 'Kartları açıp kapatmak', m: [
        'Ayarlar’daki her kartın başlığına dokununca kart açılır, yeniden dokununca kapanır; kapalıyken kısa bir özeti görünür. “Hepsini aç” ve “Hepsini kapat” en üsttedir. Test kayıtların gibi uzun kartlar da böyle kapanır. Seçimin yalnız bu cihazda hatırlanır.'
      ] },
      { ad: 'Okuma kolaylığı ve ağ durumu', m: [
        'Ayarlar › Okuma kolaylığı: daha geniş harf aralığı, daha geniş satır aralığı, yüksek kontrast ve büyük yazı. Bağlı cihazların varsa seçimlerin onlarda da aynı olur.',
        'Ayarlar › “Masa neye bağlanıyor?” (ve Gizlilik sayfası): masanın yaptığı ağ okumalarının listesi ve o sayfa açıldığından beri tarayıcının kaydettiği isteklerin hangi adrese gittiği.'
      ] },
      { ad: 'Güçlü yanlarım ve Kendini tanı', m: [
        'Güçlü yanlarım ekranı (Daha › Ben), kendi kayıtlarından çıkan olumlu cümleleri kanıtlarıyla gösterir. Yeterli kayıt yoksa bir şey söylemez.',
        'Zayıf yan listesi, sıralama ve başkasıyla karşılaştırma yoktur. Çalışma notların bu ekrana ve özete girmez.',
        '“Kendini tanı”, 30 maddelik isteğe bağlı bir ilgi envanteridir. Test değildir ve puan vermez; en çok ilgi duyduğun 2–3 alanı gösterir. Kesin yönlendirme için rehber öğretmenle konuş.',
        '18 yaşından küçüksen ya da yaşını belirtmediysen güçlü yanların ve ilgi alanların Paylaş ekranında kapalı başlar; yalnız sen açarsan gider. 18 yaşındaysan ya da büyüksen istersen çıkarırsın.'
      ] },
      { ad: 'Tekrarda önce hatırla', m: [
        'Tekrar sırası gelen konuda “Önce hatırla, sonra bak”a basarsın. Kitaba bakmadan aklında kalanı yazarsın; bu adım atlanabilir ve yazdıkların kaydedilmez.',
        'Sonra kitabına ya da notuna bakıp kontrol edersin ve “Hatırlamadım”, “Kısmen hatırladım”, “İyi hatırladım”, “Kolaydı” ya da “Tahminle buldum” dersin.',
        'Hatırlamadıysan ya da tahminle bulduysan konu yarın yeniden önüne gelir.'
      ] },
      { ad: 'Denemede yanlışların nedeni', m: [
        'Deneme ayrıntısında, yanlışı olan her ders için nedeni işaretlersin: bilgi eksiği, dikkat / okuma ya da süre yetmedi. Son 30 günün toplamı Analiz ekranında yazar.',
        'Dikkat / okuma için, bir dahaki sefere yapacağın tek şeyi yazarsın.',
        '“Bilgi eksiği” için konu seçersen o konu yarın Tekrar listene girer. Bu bilgiler yalnız senin cihazlarında durur.'
      ] },
      { ad: 'Bugün nasıl bir gün? (vaktin ve günün türü)', m: [
        'Aynı kartta günün türünü seçersin: Rahat (hedef yarıya iner), Normal, Yoğun ya da Dinlenme. Yalnız bugünü etkiler.',
        'Aynı kartta 15, 30, 45, 60 ya da 90 dakikadan birini seçersin.',
        'Önce sırası gelen tekrarlar, sonra Bugün senin dersin önerilir; 45 dakikadan uzun sürede kısa bir test de eklenir.',
        'Vaktin azsa az bir süre de hiç yoktan iyidir.',
        'Ara verdiysen “Kaldığın yerden devam” kartı çıkar: birikmiş tekrarların en çok üçü bugünde kalır, gerisi yayılır; kayıt silinmez, “Geri al” vardır.'
      ] },
      { ad: 'Başlangıç cümlesi ve yarın notu', m: [
        'Bugün ekranının başında “Ne zaman, nerede, ne kadar?” sorusunu tek cümleyle yazarsın (örnek: “Akşam yemeğinden sonra, masada, 25 dk matematik”).',
        'Gün sonunda “Yarına not bırak” ile tek satır yazarsın; ertesi gün Bugün ekranının başında seni karşılar.'
      ] },
      { ad: 'Sınav haftası, sınav günü listesi ve kaygı', m: [
        'Daha › Sınav altındaki “Sınav haftası ve uyku” sayfasında sade öneriler, kaygını yazma alanı ve sınav günü kontrol listesi vardır. Sınava 7 gün kala Bugün ekranında da bir kart çıkar.',
        'Sınav günü kontrol listesi (şu an YKS ve LGS için): giriş belgesi, kimlik, yanına alabileceğin ve alamayacağın eşyalar, kalem ve silgi, binaya giriş ve salondan çıkış saatleri. Kurallar yalnız resmî kılavuzdan (ÖSYM, MEB) yazılır; her kuralın yanında kaynak maddesi ve son kontrol tarihi görünür.',
        'Kılavuzdan doğrulayamadığımız ya da henüz yazmadığımız sınavlar için kural uydurmayız; o sınavın resmî kılavuzuna bağlanırız. Kurallar her yıl değişebilir: geçerli olan her zaman kılavuzdur, listeyi sınavdan önce kılavuzla karşılaştır.',
        'İstersen kaygını yazabilirsin. Yazdıkların senin cihazlarında kalır (bağlı cihazların varsa kilitli gider, yedeğe girer), kimseyle paylaşılmaz, istediğin zaman silersin. Yazmanın herkese iyi geleceğini söylemiyoruz; denemek istersen alan senin.',
        'Gece 00.00–04.00 arasında çalışmaya başlarken, gece başına bir kez, yargılamadan bir uyku hatırlatması görürsün.'
      ] },
      { ad: 'Takvime hatırlatma ekleme', m: [
        'Haftalık plan ekranının altındaki “Takvimine hatırlatma ekle” kartından, haftalık planın ve Pazar akşamı özet hatırlatması için bir takvim dosyası (.ics) indirirsin.',
        'Telefonda indirilen dosyaya dokunup “Takvime ekle”yi seçersin; bilgisayarda dosyayı takvim uygulamanda açarsın. Hatırlatmayı takvim uygulaman yapar.',
        'Bu hatırlatma için Masadayım bildirim göndermez ve bu dosyayla ilgili hiçbir şey kaydetmez. Planı değiştirirsen dosyayı yeniden indirirsin; olaylar aynı kimlikle güncellenir.'
      ] },
      { ad: 'Cihazlarım (telefon, tablet, bilgisayar)', m: [
        'İsteğe bağlıdır. Yeni cihazında Masadayım’ı aç ve ilk ekranda “Başka cihazımda var”a bas; bir karekod çıkar. Adın, sınavın ve şifren yeniden sorulmaz. Bu düğme yoksa masanı kur; sonra Ayarlar’daki “Cihazlarım”dan bağla.',
        'Kayıtlarının olduğu cihazda Ayarlar › Cihazlarım › “Cihaz bağla”ya, sonra “Bu cihazda”ya bas (daha önce cihaz bağladıysan “Yeni cihazını bağla”ya). “Kamerayla okut” ile karekodu okut. Telefonun kendi Kamera uygulamasını kullanma. Kameran yoksa “Kodu elle yaz”a bas. Kod 5 dakika geçerlidir.',
        'İlk bağlamanın sonunda kurtarma kodun çıkar; kâğıda yaz. Bütün cihazlarını kaybedersen masanı bu kodla geri getirirsin.',
        'Kayıtlar birleşir, hiçbiri silinmez. Bütün cihazlarını aynı yolla bağlarsın; sonra kendiliğinden aynı kalırlar, düğmeye basmazsın.',
        'Kayıtların cihazında kilitlenip öyle gönderilir. Kilidin anahtarı kurtarma kodundadır ve yalnız sende durur; biz içini okuyamayız. Kodu kaybedersen biz de açamayız: yalnız kâğıda yazıp sakla, fotoğrafını çekme, kimseye gösterme.',
        'Biri sana “sınıfa katıl” ya da başka bir nedenle böyle bir kod gönderirse kabul etme: o kişi bütün kayıtlarını görür ve değiştirebilir. Öğretmenin bu kodu istemez. Masa bu yüzden bağlanmadan önce hangi masaya bağlanacağını gösterir ve kodun senin olduğunu işaretlemeni ister.',
        'Masana yeni bir cihaz bağlanınca öbür cihazlarında Bugün ekranında bir kart çıkar. Sen bağlamadıysan karttaki düğmeyle bağlantıyı kesersin: kodun yenilenir, öbür cihazların bağı kopar, kayıtların bu cihazda kalır.',
        'Eşitleme için masanın 4 haneli şifresi olmalı; şifresiz masada önce “Masanı şifreyle koru” açılır. Kodu göstermek ve bağlantıyı kapatmak da şifre ister.',
        '18 yaşından küçüksen cihazlarını velinle birlikte bağlarsın.',
        'Soru fotoğrafların, ders programın, profil resmin ve görünüm ayarların da taşınır. Aynı şeyi iki cihazda değiştirdiysen en son değiştirdiğin geçerlidir. Aynı günün planını iki cihazda internetsizken değiştirdiysen hiçbir çalışma kaybolmaz: ikisi de görünür, fazlasını silersin. Yalnız “Veri tasarrufu” cihaza özgü kalır. Kilitli kutu sınırlı olduğu için çok sayıda fotoğrafta en eski çözülmüş soruların fotoğrafları yalnız çekildiği cihazda kalır; masa bunu Cihazlarım kartında yazar. Bağlantıyı kapatınca sunucudaki kilitli kopya silinir; kayıtların cihazlarında kalır.'
      ] },
      { ad: 'Videoda kaldığın yer', m: [
        'Videoyu masada “Burada oynat” ile izlersen kaldığın dakika kendiliğinden yazılır; bir dahaki sefere video oradan başlar. Oynatma listesinde hangi videoda kaldığın da tutulur.',
        'Dakika yazılamazsa oynatıcıyı kapatınca sorulur. “Aç” ile YouTube’da açarsan video da kaldığın dakikadan başlar.',
        'Yarım kalan video Bugün ekranında “Devam et” ile karşına çıkar. Eşitlemeyi açtıysan kaldığın yer diğer cihazına da gelir.',
        'Videolar ekranı kalan süreni toplar; günde kaç dakika izleyeceğini yazarsan tahmini bitiş gününü gösterir (süreleri sen yazarsın, dinlenme günlerin sayılmaz). Videoya dakikalı kısa not ekleyebilir, bitirince istersen kendi sözcüğünle üç satır yazabilirsin.'
      ] },
      { ad: 'İpucu merdiveni', m: [
        'Alıştırma sorularında cevaba bakmadan önce ipuçlarını sırayla açarsın: “Soru ne istiyor?”, “Hangi bilgi lazım?”, “İlk adım”. İlk adım, sen “Denedim” deyince açılır.',
        'Cevap ve her şıkkın açıklaması en sonda, sen istersen görünür. Kaç ipucuyla çözdüğün yalnız sende kayıtlı kalır; puan yoktur.',
        'Bugün ekranındaki “Bugün 1 soru” kartı her gün sınavına uygun bir soru önerir; istersen çözersin.'
      ] },
      { ad: 'Yedek al ve geri yükle', m: [
        'Ayarlar › Verin › “Yedek al”a basınca bütün kayıtların tek bir dosya olarak iner.',
        'Dosyayı kaybetmeyeceğin bir yere koy: kendine gönder ya da bulut klasörüne at.',
        'Sade Bugün ekranının en üstündeki satır kayıtlarının durumunu söyler. Cihazların bağlıysa: “Son eşitleme bugün.” ya da “Son eşitleme 3 gün önce.” (sırada bekliyorsa “İnternete bağlanınca yenilenir.” eklenir). Bağlı değilse: “Son yedeğin 3 gün önce. Dosyayı başka bir yerde de sakla.” ya da “Yedeğin yok. 1 dakikada al.” Yedeğin 14 günden eskiyse “Yenisini al.” yazar; yanındaki “Yedek al” düğmesiyle hemen alırsın. Eşitleme kendiliğinden yenilenmeyecek bir hâldeyse “Eşitleme durdu. Ayarlar › Cihazlarım’a bak.” yazar.',
        'Geri yüklemek için Ayarlar › Verin › “Yedekten geri yükle”ye basıp dosyayı seçersin.',
        'Cihazında kayıt varsa “Birleştir”i seç: buradaki kayıtların kalır, yedekte olup burada olmayanlar eklenir. Sonradan değiştirdiğin bir notun eski hâli de yedekteyse ikisi de kalır. Yanlışlıkla yüklersen “Geri al”a bas: yalnız yedekten gelenler çıkar, sonra yaptıkların durur.',
        'Birden fazla profil varsa yedek yalnız o anda açık olan profilin kayıtlarını kapsar; her profil kendi yedeğini almalıdır.',
        'Yanlış defterindeki soru fotoğraflarının ve ders programının küçültülmüş kopyası yedeğe de girer; yedekten dönersen fotoğraflar da gelir (yer sınırına sığanlar). Tam boyutlu hâli yalnız çekildiği cihazda kalır.'
      ] },
      { ad: 'Kardeşler aynı telefonda: profiller', m: [
        'Ayarlar › Bu cihazdaki profiller: her kardeş için ayrı profil açarsınız. Her profilin kayıtları, planı, yanlış defteri, soru fotoğrafları, mektupları ve ayarları ayrı durur; profiller birbirinin kayıtlarını görmez (her profilin kendi şifresi vardır). Şu anki kayıtların “ilk profil” olarak aynen kalır, hiçbiri silinmez ya da taşınmaz.',
        'Birden fazla profil varsa masa her açılışta “Kim çalışıyor?” diye sorar. Her profil 4 haneli bir şifreyle açılır; şifreyi kimseyle paylaşma. Şifre dosyaları şifrelemez: yalnız masayı açarken yanlışlıkla ya da merakla bakmayı engeller; telefonun ekran kilidi yerine geçmez.',
        'İstersen Ayarlar’dan “Parmak izi / yüzle aç”ı açabilirsin (cihazın destekliyorsa görünür). Parmak izin ya da yüzün bize gelmez; tanımayı cihazın kendisi yapar. Bu cihaza parmak izi ya da yüzü kayıtlı herkes masanı açabilir ve şifreni yenileyebilir. Şifren yedek olarak kalır.',
        'Profiline bir resim de koyabilirsin: Ayarlar’da “Resmini seç” ile hazır ikonlardan birini seç ya da kendi fotoğrafını ekle. Fotoğrafın kimseye gönderilmez ve paylaştığın özete girmez. Cihazında küçültülür; yedek dosyana girer, cihazların bağlıysa kilitli olarak diğer cihazına da gelir.',
        'Masaya bir süre dokunmazsan profil yeniden şifre ister (Ayarlar’da 5 dakika, 10 dakika, 30 dakika ya da 1 saat seçebilirsin). Çalışma sayacı işlerken ve video oynarken kilitlenmez.',
        'Şifreni unutursan: şifre ekranında “Şifremi unuttum”a bas. Şifre açma kodun varsa hemen, yoksa 7 gün bekleyerek yeni şifre koyarsın; kayıtların olduğu gibi kalır. Kodu Ayarlar › Bu cihazdaki profiller’den alırsın; kâğıda yazabilir ya da kendi e-postana gönderebilirsin. Kayıtların gizli kalsın diye başka bir profil şifreni yenileyemez. Profil silmek her zaman senden açık onay ister.'
      ] },
      { ad: 'Erişilebilirlik', m: [
        'Ayarlar › Görünüm: tema olarak “Yüksek kontrast” (siyah zemin, beyaz yazı, sarı vurgu) ve “Yazı boyutu: Büyük” seçilebilir. Cihazının “hareketi azalt” ayarı açıksa geçiş hareketleri azalır, sahneler daha sakin oynar.',
        'Ayarlar › Erişilebilirlik › Sesli okuma: açarsan üst çubukta “Bu ekranı sesli oku” düğmesi çıkar. Okuma cihazının kendi Türkçe sesiyle yapılır; masa hiçbir şeyi dışarı göndermez. Cihazında Türkçe ses yoksa ya da olan ses internet kullanıyorsa masa okumaz ve bunu açıkça söyler; başka dilde bir sesle Türkçe okutmaz.'
      ] },
      { ad: 'Rengi nasıl değiştiririm?', m: [
        'Ayarlar › Görünüm › Renk: dört seçenek var (Lavanta, Gök ve şeftali, Adaçayı ve bal, Klasik). Dokununca hemen değişir; açık ve koyu temada geçerlidir.',
        'Masanın kendi rengi Lavanta’dır: yeni masa onunla açılır. Eski renkler “Klasik” adıyla durur; kendi seçtiğin renge dokunulmaz.',
        'Cihazlarını bağladıysan seçtiğin renk onlarda da aynı olur. Veli masasının ve öğretmen masasının rengi kendi ayarlarından ayrıca seçilir.'
      ] },
      { ad: 'Kayıtların nerede durur?', m: [
        'Bütün kayıtların bu cihazda durur: uygulamada uygulamanın, sitede bu tarayıcının içinde. Aynı telefonu paylaşan kardeşler için her profil ayrı bir kayıt alanıdır.',
        'Eşitlemeyi açmadıysan kayıtların sunucumuza gitmez; başka telefonda ya da başka tarayıcıda da görünmez. Açtıysan kilitli bir kopya gider ve yalnız senin cihazlarında açılır. “Yalnız bu cihazda durur” yazanlar (örneğin çantaya kaydettiğin ses ve eklediğin dosyalar) eşitlemeye girmez.',
        'Uygulamayı ya da tarayıcı verilerini (site verisi, geçmiş) silersen kayıtların da silinir. Yedek dosyası tek kopyandır.',
        'iPhone ve iPad’de Safari, yedi gün açılmayan sitelerin kayıtlarını silebilir. App Store’daki Masadayım uygulamasını kullan ve ara sıra yedek al.'
      ] },
      { ad: 'Zor bir anda yazarsan', m: [
        'Bize ya da panoya yazıp “Gönder”e basınca cihazın yazına bakar: kendine zarar, birinin sana zarar vermesi ya da çok zor bir gün geçirdiğin yazıyorsa yardım yollarını gösterir. Her cümleyi tanıyamaz; kart çıkmasa da 112, 183 ve “Zor günler için” ekranı her zaman yerinde durur.',
        'Cihazın yalnız “Gönder”, “E-posta uygulamasında aç” ya da “Metni kopyala” düğmesine bastığın metne bakar; notlarına, hâl kayıtlarına, günlüğüne ve planına bakmaz, yazarken de bakmaz. Kart çıkarsa cihazın, yazında evinden ya da kaydettiğin birinden söz edip etmediğine de bakar; öyleyse o kişiyi öne çıkarmaz.',
        'Bunun sonucu cihazında saklanmaz ve bize ayrıca gönderilmez; gönderdiğin yazıyı ekibimiz okur.',
        'Gelen yazıya sunucumuz da kendiliğinden bakar; böyle bir ifade varsa ekibimize, içinde yazın olmayan bir uyarı gider.',
        'Biz ailene ya da okuluna haber vermeyiz. Kim ya da nerede olduğun yazından anlaşılıyorsa yardım gelsin diye haber verebiliriz: hayatın tehlikedeyse 112’ye, biri sana zarar veriyorsa 183’e. Yazında adın, yerin ya da iletişim bilgin yoksa seni bulamayız.',
        '18 yaşından küçüksen, yaşını belirtmediysen ya da tanıtımdan, örnek masadan veya “Nasıl kullanılır?” sayfasından yazıyorsan, böyle bir yazıdaki telefon numarasını ve e-posta adresini tanıyabildiğimiz kadarıyla cihazında çıkarırız; yine de yazmamanı öneririz.',
        'Gönderilemeyen yazın yalnız bu sayfanın belleğinde durur. Pencereyi kapattıysan en çok 10 dakika sonra ya da uygulamadan çıkınca silinir. Pencere açıkken çıkarsan en çok 10 dakika daha ekranda kalır. Yeniden denemek için beklemen istendiyse bu süreler uzar ve ekranda yazar. Telefonunu başkası da kullanıyorsa önce “Yazımı sil”e bas.',
        '“Bize yaz”da “Cevabı bu cihazda okumak istiyorum” seçeneğini görürsen ve işaretlersen, yazdığımız cevabı “Bize yaz”ı yeniden açınca okursun; adını ve iletişim bilgini vermezsin. Hemen cevap veremeyebiliriz. Bu cihazı kullanan herkes cevabı görebilir; okuyunca silebilirsin.',
        '“Güvendiğim kişiler”e yazdığın ad ve telefon yalnız bu cihazda durur; bize gelmez, yedeğe, eşitlemeye ve özetlere girmez. Bu cihazı kullanan herkes bu listeyi görebilir.',
        'Karttaki düğmeler hiçbir şeyi kendiliğinden aramaz ya da göndermez; yalnız telefonunun arama, mesaj ya da paylaşım ekranını açar.',
        'Burası acil yardım yeri değildir; sağlık hizmeti vermez. Acil durumda 112.',
        '“Zor günler için” ekranındaki “Biriyle konuşmak” bölümünde 112, 183 ve “Güvendiğim kişiler” her zaman durur; pano ve “Bize yaz” ekranlarının altındaki “Zor bir gün mü?” satırı oraya götürür.'
      ] },
      { ad: 'Rozetler', m: [
        'Rozetler az ve sadedir; her biri bir kez kazanılır. Yönteme ve düzene verilir: ilk kayıt, haftayı kurmak, bir konunun pekişmesi, ilk yedek gibi.',
        'Süre yarışına, günlük seriye, puana ya da sıralamaya rozet yoktur. Bir gün çalışamazsan hiçbir rozetin gitmez.',
        'Örnek: “Zor günde başladın” rozeti, içinden gelmeyen bir gün “Yalnız 5 dakika” ile başlayınca gelir.',
        'Rozetlerini menüde Daha › Rozetler ekranında görürsün; kimseyle paylaşılmaz.'
      ] },
      { ad: 'Öğretmeninden gelen ek çalışma', sirali: true, m: [
        'Öğretmenin isteğe bağlı bir ek çalışmanın karekodunu kâğıtta verir ya da kursta gösterir; istersen telefonunun kamerasıyla okutursun.',
        'Ne çalışacağını görürsün: ders, konu, soru sayısı ve son gün. Bağlantıyı kimin hazırladığını biz bilemeyiz; karekodu öğretmenin verdiyse ya da gösterdiyse “Ek çalışmayı masama al”a bas. Tanımadığın biri gönderdiyse “Alma”ya bas ve velinle konuş.',
        'Aldığın çalışma, menüde Daha › Ek çalışmalar ekranında durur. Gönderenin adı ve kendi yazdığı cümleler, güvenliğin için gösterilmez. Kitabın adını yalnız aynı kitap senin kitaplarında da varsa görürsün; sayfa ya da test numarası her zaman görünür.',
        'Bitirince “Bitirdim”e basarsın. Öğretmenin bunu ancak sen bir sonraki özetini paylaşınca görür.',
        'Takılırsan “Takıldım”a basar, istersen kısa bir not yazarsın. Bu not kendiliğinden gitmez; özetini hazırlarken “Takıldım” satırını açarsan gider.',
        'Ek çalışma isteğe bağlıdır; okulun resmî ödevleri okulun kendi kanalından gelir.'
      ] }
    ] },
    { kod: 'paylasim', ad: 'Paylaşım ve karekod', alt: 'Özet velinize ya da öğretmeninize nasıl ulaşır?', bolumler: [
      { ad: 'Öğrenci: özetini adım adım paylaş', sirali: true, m: [
        'Menüden “Paylaş”ı aç; “Velime” ya da “Öğretmenime”yi seç.',
        'Hangi satırların gideceğini sen seçersin. Kapattığın satır karşı tarafta hiç görünmez.',
        'Çalışma notların özete girmez; “Takıldım” notu, destek notu ve Pazar cevapları yalnız sen açarsan gider. Bu satırlar her paylaşımda kapalı başlar.',
        'Önizlemeye bak: karşı tarafın göreceği ekranın aynısıdır. İçinde olmayan hiçbir şey gitmez.',
        'Velin için: yanındaysa “Karekod göster”e bas; değilse bağlantıyı ailenin kullandığı yoldan ilet.',
        'Öğretmenin için: “Bağlantıyı kopyala”ya bas. Okulunun ya da kursunun resmî kanalından ilet. Özel mesajla gönderme, herkesin gördüğü bir gruba yazma. Böyle bir kanal yoksa göndermen gerekmez.',
        'Bağlantıyı elinde bulunduran herkes özeti açabilir; yalnız göndermek istediğin kişiye gönder.',
        'Uygulama kimseye kendiliğinden bir şey göndermez; bağlantıyı her zaman sen iletirsin.',
        'Son özetinin üstünden 7 gün geçince Bugün ekranında “Bu haftanın özeti” kartı çıkar (sade görünümde “Diğer kartlar”ın altında). Göndermek istemezsen “Bu hafta göndermeyeceğim”e bas; kart o hafta çıkmaz.'
      ] },
      { ad: 'Öğretmenini eklemek', sirali: true, m: [
        'Öğretmenin yanındayken “Paylaş”ta “Öğretmenimi ekle”ye bas, onun “Kartım” ekranındaki karekodu okut.',
        '18 yaşından küçüksen velin tek soruyu yanıtlar: bu öğretmeni tanıyor mu? Yanında değilse soruyu ona yollarsın; sana 6 rakam söyler, sen yazarsın.',
        'Öğretmenin listene eklenir. Hiçbir şey kendiliğinden gönderilmez; özetini her hafta sen gönderirsin. İstediğin an listeden kaldırırsın.'
      ] },
      { ad: 'Karekod nedir, nasıl okutulur?', sirali: true, m: [
        'Karekod, bağlantının resim hâlidir. İçinde bağlantıdan başka bir şey yoktur.',
        'Öğrenci kendi ekranında “Karekod göster”e basar; ekranda siyah beyaz kare bir desen çıkar.',
        'Veli ya da öğretmen kendi telefonunun kamerasını açar ve bu desene tutar. Ayrı bir uygulama gerekmez.',
        'Telefonun ekranında bir bağlantı belirir. Ona dokununca özet, veli masasında ya da öğretmen masasında açılır.',
        'Kamera karekodu okumazsa ya da özet karekoda sığmayacak kadar uzunsa, bağlantıyı kopyalayıp iletmek aynı işi görür: veline ailenin kullandığı yoldan, öğretmenine okulunun ya da kursunun resmî kanalından.'
      ] },
      { ad: 'Ne paylaşılır, ne hiç paylaşılmaz?', m: [
        'Yalnız öğrencinin açık bıraktığı satırlar gider: haftalık süre grafiği, dinlenme günleri, ders süreleri, bir süredir bakılmayan dersler, konu ilerlemesi, deneme gidişi (yalnız toplam net), haftalık test toplamı, ek çalışma durumu ve (varsa) dışarıdan aldığı derslerin haftalık süresi.',
        '“Zorlanılan konular” satırı yalnız öğretmene gönderilebilir.',
        'Öğrencinin kendi yazdıkları (“Takıldım” notu, destek notu ve Pazar cevapları) kapalı başlar; yalnız öğrenci açarsa gider.',
        'Hiç gitmeyenler: çalışma notları ve hâl notları, video adresleri, ilan profili, tek tek test kayıtları ve saat saat çalışma dökümü.',
        'Okul ve telefon gibi kimlik bilgileri hiç sorulmaz; e-posta yalnız 18 yaşından büyüklere, bize yazarken isteğe bağlı sorulur. Özet rastgele bir kimlik ve öğrencinin masaya yazdığı adı (takma ad olabilir) taşır; adı özette görmek istemiyorsan masana takma ad ver.',
        'Özet bir anlık görüntüdür: hazırlandığı andaki durumu taşır. Kimse öğrenciyi canlı izleyemez.'
      ] },
      { ad: 'Özet ne zaman güncellenir?', m: [
        'Bağlantı kendiliğinden güncellenmez. Öğrenci yeniden paylaşınca yeni özet gelir.',
        'Önerilen düzen haftada bir paylaşmaktır. Karşı taraf aynı öğrencinin haftalarını alt alta görür.'
      ] },
      { ad: 'Paylaşımı durdurmak ve silinmesini istemek', m: [
        'Durdurmak, yeni bağlantı göndermemek demektir. Öğrenci göndermedikçe kimse yeni bir şey göremez.',
        'Gönderilmiş bir bağlantı geri çağrılamaz; karşı cihazda kalır. Bunu göndermeden önce bilmek gerekir.',
        'Öğrenci, karşı taraftan kayıtlı özetleri silmesini isteyebilir. Veli masasının Ayarlar bölümünde bunun düğmesi vardır.',
        'Paylaş ekranında paylaşım kimliği yenilenebilir. Sonraki özetler karşı tarafta yeni bir öğrenci gibi görünür; eski kayıtlarla bağı kopar.',
        'Veli için hazırlanan özet yalnız veli masasında, öğretmen için hazırlanan özet yalnız öğretmen masasında açılır. Bu bir kilit değildir: bağlantıyı elinde bulunduran herkes özeti açabilir.'
      ] },
      { ad: '18 yaşından küçükler: veliyle birlikte', m: [
        'Paylaşıp paylaşmamak öğrencinin kararıdır.',
        '18 yaşından küçük öğrenciden, paylaşmadan önce neyin gideceğine velisiyle birlikte bakması istenir; bu karar yalnız öğrenciye kalmaz.',
        'Öğretmene özet gönderilmeden önce velinin de bilmesi istenir; ekranda bunu hatırlatan bir kutu çıkar.'
      ] }
    ] },
    { kod: 'veli', ad: 'Veli', alt: 'Çocuğunuzun özeti ve kendi masanız.', bolumler: [
      { ad: 'Masanızda neler var?', m: [
        'Bugün: sayfayı açınca ilk gördüğünüz yer. Son özet, bugünkü küçük adımınız ve yaklaşan tarih burada durur.',
        'Çocuğum: paylaşılan haftalık özetler. Birden çok çocuğunuz varsa her birinin kartı ayrıdır.',
        'Kendim için, Defterim, Evin düzeni, Takvim, Okumalar, Bu haftam ve Sessiz saat size aittir. Çocuğunuz masa kullanmasa da bunları kullanabilirsiniz.',
        'Telefonda alttaki “Daha”ya basınca bütün bölümler açılır; bilgisayarda soldaki menüde dururlar.'
      ] },
      { ad: 'Kendim için: her gün küçük bir adım', sirali: true, m: [
        '“Kendim için”i açın, öğrenmek ya da başlamak istediğiniz bir başlık seçin. Listede yoksa “Başka: kendim yazacağım” ile kendi başlığınızı yazın.',
        'Hazır başlıklarda her gün için küçük bir adım vardır. Yapınca işaretlersiniz; isterseniz o gün bir adım daha açarsınız.',
        'Aynı anda en çok üç başlık açık kalır. Bıraktığınız başlık silinmez, kaldığınız yerden sürer.',
        'Boş geçen gün için uyarı çıkmaz, sayı sıfırlanmaz.'
      ] },
      { ad: 'Defterim, Evin düzeni, Bu haftam', m: [
        'Defterim’e günden aklınızda kalan tek satırı ya da sormak istediklerinizi yazarsınız. Geçen ay aynı gün yazdığınız satır kendiliğinden görünür.',
        'Evin düzeni’nde dört satır vardır: çalışma saati, sessizlik, telefonların yeri, dinlenme günü. Birlikte doldurup yazdırabilirsiniz.',
        'Bu haftam, haftanızı bir arada gösterir; isterseniz gelecek hafta için tek bir şey yazarsınız.',
        'Bu bölümlere yazdıklarınız çocuğunuza, öğretmene ya da bize gönderilmez. Yedek dosyanıza girer.'
      ] },
      { ad: 'Çocuğunuz öğretmenini eklemek isterse', m: [
        '18 yaşından küçük öğrenci, öğretmeninin karekodunu okutunca size tek soru sorulur: Bu öğretmeni tanıyor musunuz? Yanındaysanız kendi telefonunda, değilseniz size yolladığı bağlantıda.',
        'Nereden tanıdığınızı seçersiniz; tanımıyorsanız “Tanımıyorum”a basarsınız. Bağlantıyla yanıtladıysanız çıkan 6 rakamı çocuğunuza söylersiniz.',
        'Öğretmenin adını kendisi yazar; Masadayım kimliğini doğrulamaz. Emin değilseniz önce okula sorun.',
        'Eklemek özet göndermek değildir; özeti her hafta çocuğunuz kendisi gönderir.'
      ] },
      { ad: 'Sayfanızı kurma', sirali: true, m: [
        'Çocuğunuzun gönderdiği özeti açın: bağlantıya dokunmanız yeter. Bağlantı başka yerde açıldıysa kopyalayıp veli masasında “Çocuğumun gönderdiği özeti aç”a basın.',
        'İsterseniz önceden “Çocuk ekle” ile kart açarsınız: çocuğunuzun adı ve isterseniz hazırlandığı sınav yeter. Kart yalnız ' + KENDI + '; ilk özet gelince bu karta bağlarsınız.',
        '“Daveti ve karekodu göster” ile Masadayım’ın adresini çocuğunuza iletirsiniz; isterse kendi masasını kurar.',
        'Önce nasıl göründüğüne bakmak isterseniz “Örneğe bak”a dokunun: uydurma bir özetle sayfa gezilir, hiçbir şey kaydedilmez.'
      ] },
      { ad: 'Bağlanma', sirali: true, m: [
        'Çocuğunuz kendi Masadayım uygulamasında “Paylaş › Velime” ile bir bağlantı ya da karekod hazırlar.',
        'Bağlantıya dokunursunuz ya da karekodu telefonunuzun kamerasıyla okutursunuz. Özet veli masasında açılır.',
        'Bir masadan ilk kez özet geldiğinde sayfa “Bu özet hangi çocuğunuzun?” diye sorar; kartı siz seçersiniz. Sonraki özetler kendiliğinden aynı karta gelir.',
        '“Bu özeti sakla”ya basarsanız özet sizin cihazınızda saklanır. Saklamazsanız sayfayı kapatınca gider.',
        'iPhone ve iPad’de özetler Masadayım uygulamasında saklanır. “Bu özeti sakla”ya basınca adımlar gösterilir: önce App Store’dan indirin (bir kez), sonra özeti uygulamada açın. Sonraki haftalarda yalnız bağlantıyı kopyalayıp uygulamada açarsınız.',
        'Bağlantı açılmazsa kopyalayın; veli masasında “Çocuğumun gönderdiği özeti aç”a basın ya da açılan kutuya yapıştırın. Düğme yalnız kopyaladığınız bağlantıyı panodan alır; tarayıcınız izin sorabilir.',
        'Ücretsiz ve reklamsız. Hesap yok.'
      ] },
      { ad: 'Neyi görürsünüz, neyi görmezsiniz?', m: [
        'Önce “Çocuğum”daki “Son özet” kartına bakın; dökümü “Ayrıntıları aç” ile görürsünüz.',
        'Yalnız çocuğunuzun açık bıraktığı satırları görürsünüz. Kapalı satır sizde görünmez.',
        'Öğretmen de yalnız çocuğunuzun kendi seçip gönderdiğini görür.',
        'Tek tek test kayıtlarını, saat saat çalışma dökümünü ve ilan profilini görmezsiniz.',
        'Çalışma notları özete girmez; çocuğunuz isterse kısa bir notunu ya da Pazar cevaplarını özete ekleyebilir.',
        'Süreler çocuğunuzun kendi girdiği kayıtlardır. Okuldaki ders, etüt ya da kaydetmeyi unuttuğu çalışma burada görünmez.',
        'Az görünen bir gün, az çalışılmış gün demek değildir. Süre tek başına başarı göstergesi sayılmamalıdır.'
      ] },
      { ad: 'Dinlenme günü önerisi', m: [
        'Çocuğunuza bir dinlenme günü önerebilirsiniz. Sayfa bir bağlantı ve karekod üretir.',
        'Bağlantıyı çocuğunuza kendiniz iletirsiniz (mesajla ya da karekodu göstererek).',
        'Karar çocuğunuzundur. Kabul ederse o gün planına dinlenme günü olarak girer.',
        'Yanıt bu sayfaya kendiliğinden gelmez; kabul ettiyse o haftanın özetinde dinlenme günü olarak görünür.'
      ] },
      { ad: 'Bu haftaki adımım', m: [
        'Haftada bir, kendiniz için küçük bir adım seçebilirsiniz: hazır önerilerden biri, çocuğunuzun paylaştığı istek ya da kendi cümleniz. Çocuğunuz özet göndermese de seçebilirsiniz.',
        'Pazar günü ya da sonraki hafta “Yaptım”, “Biraz” ya da “Olmadı” diye işaretlersiniz. İşaretlemediğiniz hafta için hatırlatma ya da uyarı çıkmaz.',
        'Adımlarınızı çocuğunuz, öğretmen ya da biz göremeyiz; ' + (CM.ROL_ESITLE === false ? '' : 'siz cihaz bağlamadıkça ') + 'yalnız bu cihazda durur. Yedek dosyanıza girer.'
      ] },
      { ad: 'Pazar özeti', m: [
        'Önerdiğimiz düzen: çocuğunuz haftanın özetini Pazar günü paylaşır, birlikte bakarsınız.',
        'Kaydettiğiniz özetler hafta hafta, iki yıl saklanır. Her hafta, çocuğunuzun kendi önceki haftasıyla yan yana görünür; başka çocukla kıyas yoktur.',
        'Sayfa bildirim göndermez. İsterseniz telefonunuzun takvimine her Pazar tekrar eden bir hatırlatma ekleyebilirsiniz.'
      ] },
      { ad: 'Gizlilik', m: [
        'Özet, bağlantının # işaretinden sonraki parçasında taşınır ve sunucumuzdan geçmez. Velin ya da öğretmenin kendi cihazlarını bağladıysa, kaydettiği özetin kilitli bir kopyası sunucumuzda durur; içini okuyamayız.',
        'Veli için hazırlanan özet yalnız veli masasında, öğretmen için hazırlanan özet yalnız öğretmen masasında açılır. Bağlantıyı elinde bulunduran herkes özeti açabilir; yalnız istediğiniz kişiyle paylaşın.',
        'Kaydettiğiniz özetler yalnız ' + KENDI + '.',
        'Kayıtlı özetleri veli masasının Ayarlar bölümünden silebilirsiniz.',
        'İsterseniz Ayarlar’dan veli masasına 4 haneli ekran kilidi koyabilirsiniz. Kilit ekranı örter; kayıtları şifrelemez. Şifreyi unutursanız açma kodunuzla hemen, kodunuz yoksa 7 gün bekleyerek yenisini koyarsınız; kayıtlarınız silinmez.',
        'Cihazı paylaşıyorsanız ekran kilidini kurun; önce yedek alın ve dosyayı kendinize alın, ortak cihazda bırakmayın. Yedek dosyası şifreli değildir.',
        'Bir özette ad öncekinden farklıysa sayfa “Aynı çocuğunuz mu?” diye sorar. “Hayır, başka biri” derseniz özet kaydedilmez; iki kardeş aynı masayı kullanıyorsa her biri Masadayım’da kendi profilini açsın.',
        'Mesajlaşma bilinçli olarak yoktur; çocuğunuzla iletişim sizin kendi kanallarınızda kalır.'
      ] },
      { ad: 'Çocuğunuz zor bir dönemden geçiyorsa', m: [
        'Veli masasının altında aynı adla kalıcı bir rehber durur: tehlike varsa ne yapılır, nasıl dinlenir, kimden destek alınır.',
        'Siz bize yazınca da cihazınız aynı biçimde bakar: yalnız “Gönder”, “E-posta uygulamasında aç” ya da “Metni kopyala” düğmesine bastığınız metne; kendine zarar, birinin zarar görmesi ya da çok zor bir gün geçiyorsa yardım yollarını gösterir. Her cümleyi tanıyamaz; kart çıkmaması her şeyin yolunda olduğu anlamına gelmez, 112 ve ALO 183 her zaman açıktır. Sonucu saklanmaz, bize ayrıca gönderilmez.',
        'Tanıtımdaki ya da “Nasıl kullanılır?” sayfasındaki “Bize yaz”dan yazarsanız böyle bir yazıdaki telefon numarasını ve e-posta adresini, tanıyabildiğimiz kadarıyla cihazınızda çıkarırız; oradan size cevap yazamayız. Cevap isterseniz merhaba@kahyonmasa.com.tr adresine kendi e-postanızdan yazın.',
        'Çocuğunuzun bize ya da panoya yazdığı hiçbir şey size gösterilmez, bunlar hakkında size haber gönderilmez. Buradan haber gelmemesi, her şeyin yolunda olduğu anlamına gelmez; en iyi yol ona sormaktır.',
        'Çocuğunuz zor bir anda güvendiği bir yetişkine kolayca yazabilir. Kimi seçeceği onun kararıdır; sizi seçip seçmediğini sormayın.',
        'Bir çocuğun zarar gördüğünü düşünüyorsanız ALO 183’ü arayabilirsiniz; ücretsizdir, gece gündüz açıktır. Acil durumda 112’yi arayın.',
        'Burası acil yardım yeri değildir; sağlık hizmeti vermez. Acil durumda 112.'
      ] },
      { ad: 'Birden fazla çocuk', m: [
        'Her çocuğunuz için ayrı kart açarsınız (“Çocuk ekle”); her birinin özetleri kendi kartında birikir.',
        'Sayfanın üstündeki “Hangi çocuğunuz?” seçimiyle aralarında geçersiniz.',
        'Her çocuğa listede görünecek bir ad verebilirsiniz. Bu ad yalnız ' + KENDI + '.',
        'Kardeşler birbirinin özetini görmez; her özet yalnız sizin ' + (CM.ROL_ESITLE ? 'cihazlarınızda' : 'cihazınızda') + ' bir araya gelir.'
      ] }
    ] },
    { kod: 'ogretmen', ad: 'Öğretmen', alt: 'Ders programınız, ders defteriniz ve sınıf özeti.', bolumler: [
      { ad: 'Masanızda neler var?', m: [
        'Bugün: bugünkü dersleriniz, yarın için yazdığınız ilk iş ve bakılacak öğrenciler tek ekranda durur.',
        'Ders programım: haftalık derslerinizi bir kez girersiniz; bugünkü dersler Bugün ekranına kendiliğinden gelir.',
        'Ders defterim: hangi sınıfta nerede kaldığınızı tarihli kısa satırlarla yazarsınız. Yarım kalanı sonraki derse kaydırabilirsiniz.',
        'Sınıflarım: öğrencilerinizin paylaştığı özetler ve ek çalışmalar. Özel ders veriyorsanız bu bölümün adı “Öğrencilerim” olur.',
        'Kendim için, Haftalık bakışım, Okumalar, Odak ve Notlarım size aittir. Öğrenciniz masa kullanmasa da kullanabilirsiniz.',
        'Yazdıklarınızı okul, öğrenci ya da biz göremeyiz; ' + (CM.ROL_ESITLE === false ? '' : 'siz cihaz bağlamadıkça ') + 'yalnız bu cihazda durur. Yedek dosyanıza girer.'
      ] },
      { ad: 'Kendim için: her gün küçük bir adım', sirali: true, m: [
        '“Kendim için”i açın ve bir başlık seçin; meslekle ilgili olanlar da vardır, ev ve uğraş başlıkları da. Listede yoksa kendi başlığınızı yazın.',
        'Hazır başlıklarda her gün için küçük bir adım vardır. Yapınca işaretlersiniz; isterseniz o gün bir adım daha açarsınız.',
        'Aynı anda en çok üç başlık açık kalır. Bıraktığınız başlık silinmez, kaldığınız yerden sürer.',
        'Boş geçen gün için uyarı çıkmaz, sayı sıfırlanmaz.'
      ] },
      { ad: 'Kartım: öğrenciniz sizi masasına eklesin', sirali: true, m: [
        '“Kartım”ı açın, adınızı yazıp dersinizi seçin; karekodunuz çıkar. Soyadınızı kısaltabilirsiniz.',
        'Öğrenciniz karekodu kendi masasında “Paylaş”tan okutur. 18 yaşından küçükse velisine tek soru sorulur: sizi tanıyor mu?',
        'Karekodu yüz yüze gösterin, gruplara göndermeyin. Karekod kim olduğunuzu kanıtlamaz.'
      ] },
      { ad: 'Öğrenciyi sınıfa ekleme', sirali: true, m: [
        'Öğretmen masasında bir sınıf oluşturursunuz. Önce bakmak isterseniz “Örneğe bak” uydurma bir sınıfı gösterir; hiçbir şey kaydedilmez.',
        'Okulda Masadayım’ın karekodunu yazdırıp verirsiniz; öğrenci evde okutur. Kursta ya da özel derste karekodu gösterebilirsiniz.',
        'Öğrenci kendi masasında “Paylaş › Öğretmenime” ile bağlantı ya da karekod hazırlar.',
        'Bağlantıyı açarsınız ya da karekodu telefonunuzun kamerasıyla okutursunuz; öğrenciyi sınıfınıza eklersiniz.',
        'Birçok bağlantıyı tek seferde de yapıştırabilirsiniz: “Gelen özetleri ekle”ye basın. Kopyalanmış karışık metin olur; bağlantılar içinden ayıklanır. Sınıfınız yoksa özetler, sınıfı oluşturunca eklenir.',
        'iPhone ve iPad’de sınıfınız Masadayım uygulamasında durur. Tarayıcıda açılan özette “Sınıfa ekle”ye basınca adımlar gösterilir: önce App Store’dan indirin (bir kez), sonra bağlantıyı kopyalayıp uygulamada “Gelen özetleri ekle”ye yapıştırın. Sonraki haftalarda yalnız kopyalayıp yapıştırırsınız.',
        'Öğrenci onayı esastır: bağlantı göndermeyen öğrenci eklenmez.'
      ] },
      { ad: 'Sınıf özeti', m: [
        'Öğrencilerin paylaştığı haftalık özetleri sınıf olarak tek ekranda görürsünüz.',
        'Öğrenci her hafta yeni bağlantı gönderdikçe haftaları birikir (iki yıl saklanır).',
        'Öğrenciye kendi verdiğiniz adı ve notunuzu yazabilirsiniz. Bunlar yalnız ' + KENDI + '; öğrenci ya da başkası görmez.',
        'Sınıf tablosunu kopyalayıp hesap tablosuna yapıştırabilirsiniz.',
        'Genel bakıştaki “Derste denediğim” kartında iki hafta deneyeceğiniz tek küçük şeyi seçersiniz; haftada bir “Denedim” ya da “Fırsat olmadı” dersiniz. Yalnız ' + KENDI + '; okul ya da öğrenci görmez, tabloya ve yazdırılan sayfaya girmez.',
        'Ekranı sınıfa yansıtmadan önce öğrenci tablosundaki “Adları gizle”yi açın; adlar “Öğrenci 1, Öğrenci 2…” diye görünür.'
      ] },
      { ad: 'Desteğe ihtiyacı olanı fark etme', m: [
        'Ekran, öğrencinin kendi düzenine göre iki yumuşak işaret gösterir: “Göz atın” ve “Görüşmek iyi olabilir”.',
        'İşaret yalnız en az iki özeti olan ve son özeti güncel olan öğrenci için hesaplanır. Karşılaştırma sınıfla değil, öğrencinin kendi önceki haftalarıyla yapılır.',
        'Üç sinyale bakılır: haftalık sürenin belirgin düşmesi, son günü geçmiş ek çalışmanın sürmesi, son denemelerde netin üst üste düşmesi. Biri varsa “Göz atın”, süreyle birlikte bir diğeri varsa “Görüşmek iyi olabilir”.',
        '“Görüştüm” dediğinizde işaret bir süre gizlenir ve notunuza tarihle yazılır.',
        'Bu bir tahmindir, karar değildir: öğrenciyle konuşmadan sonuç çıkarmayın ve öğrenciye ya da veliye “sistem böyle gösterdi” diye aktarmayın.'
      ] },
      { ad: 'Ek çalışma önerme ve takibi', sirali: true, m: [
        'Sınıfın içinde “Ek çalışma öner”e basar, listeden seçersiniz: ne yapılacak, ders, konu, soru sayısı, süre ve son tarih. “Öğrencinin ekranı” kutusu, öğrencinin ne göreceğini siz yazarken gösterir.',
        'Başlık ve kendi yazdığınız ders ya da konu öğrencide görünmez; kitap adı yalnız öğrencinin kitaplarında aynı ad varsa görünür. Bağlantıyı kimin hazırladığını bilemediğimiz için öğrencinin ekranına serbest yazı koymayız; açıklamanızı derste yaparsınız.',
        'Ekran bir bağlantı ve karekod üretir. Okulda fiş verin: “Fiş olarak yazdır” bir A4’e sekiz küçük fiş ya da tek büyük sayfa basar; fişte adınız ve sınıfın adı yazmaz. İsteyen öğrenci evde, masasının olduğu cihazla okutur. Kursta ya da özel derste karekodu gösterebilirsiniz. Okulun resmî ödev ve duyuruları için MEB’in belirlediği platformlar kullanılır; MEB’in 2026-2027 eğitim yılı genelgesi, ödev ve bilgilendirmede Bakanlığın belirlediği platformlar dışındaki araçlardan kaçınılmasını ister; bu yüzden mesajlaşma grubundan ek çalışma gönderilmez.',
        'Öğrenci karekodu okutunca çalışma kendi masasındaki Ek çalışmalar ekranına eklenir.',
        'Çalışmanın durumu size öğrencinin bir sonraki özetindeki “ek çalışma durumu” satırıyla döner. Anlık bildirim gelmez.'
      ] },
      { ad: 'Neyi görmezsiniz?', m: [
        'Öğrencinin kapalı tuttuğu satırları, tek tek test kayıtlarını ve saat saat çalışma dökümünü görmezsiniz.',
        'Çalışma notları özete girmez; öğrenci isterse “Takıldım” notunu ekleyebilir.',
        'Veli için hazırlanan özet yalnız veli masasında, öğretmen için hazırlanan özet yalnız öğretmen masasında açılır. Bağlantıyı elinde bulunduran herkes özeti açabilir; öğrencinizin bağlantısını kimseyle paylaşmayın.',
        'Öğrencinin okulu ve telefonu özetle gelmez; yalnız masasına yazdığı ad gelir.',
        'Özet göndermeyen öğrencinin hiçbir verisi sizde olmaz.',
        'Veriler sizin cihazınızda durur. Cihaz değiştirecekseniz öğretmen masasının “Ayarlar ve yedek” bölümünden ' + (CM.ROL_ESITLE ? 'cihazlarınızı bağlayın ya da yedek alın' : 'yedek alın') + '; ekran kilidi de oradadır. Kilidin şifresini unutursanız açma kodunuzla hemen, kodunuz yoksa 7 gün bekleyerek yenisini koyarsınız; kayıtlarınız silinmez.',
        'Bir sınıftan dört ay özet gelmezse ekran bir kez sorar: saklansın mı, yedeği alınsın mı, silinsin mi? Siz silmedikçe hiçbir kayıt silinmez.',
        'Cihazı paylaşıyorsanız ekran kilidini kurun; önce yedek alın ve dosyayı kendinize alın, ortak cihazda bırakmayın. Yedek dosyası şifreli değildir. Okulun ortak bilgisayarında kilit yerine işiniz bitince yedeği alıp kayıtları silin.',
        'Aynı öğrenciden farklı bir adla özet gelirse eklemeden önce “Aynı öğrenci mi?” diye sorulur. “Hayır, başka biri” derseniz özet eklenmez; aynı masayı iki kişi kullanıyorsa her biri kendi profilini açmalıdır.'
      ] },
      { ad: 'Bize yazdığınız metne cihazınız neden bakar?', m: [
        'Bize yazıp “Gönder”, “E-posta uygulamasında aç” ya da “Metni kopyala” düğmesine basınca cihazınız o metne bakar: kendine zarar, birinin zarar görmesi ya da çok zor bir gün geçiyorsa yardım yollarını gösterir. Yazarken bakmaz; öğrenci kayıtlarınıza ve notlarınıza hiç bakmaz.',
        'Her cümleyi tanıyamaz; kart çıkmaması her şeyin yolunda olduğu anlamına gelmez. 112 ve ALO 183 her zaman açıktır.',
        'Tanıtımdaki ya da “Nasıl kullanılır?” sayfasındaki “Bize yaz”dan yazarsanız böyle bir yazıdaki telefon numarasını ve e-posta adresini, tanıyabildiğimiz kadarıyla cihazınızda çıkarırız; oradan size cevap yazamayız. Cevap isterseniz merhaba@kahyonmasa.com.tr adresine kendi e-postanızdan yazın.',
        'Bunun sonucu cihazınızda saklanmaz ve bize ayrıca gönderilmez; gönderdiğiniz yazıyı ekibimiz okur.',
        'Gelen yazıya sunucumuz da kendiliğinden bakar; böyle bir ifade varsa ekibimize, içinde yazınız olmayan bir uyarı gider.',
        'Burası acil yardım yeri değildir; sağlık hizmeti vermez. Acil durumda 112.'
      ] },
      { ad: 'Mesajlaşma neden yok?', m: [
        'Mesajlaşma ve kurum paneli bilinçli olarak yoktur.',
        'Çocukların güvenliği için iletişim okulun ya da kursun kendi kanallarında kalır.',
        'Bu sayfa kimseye kendiliğinden bir şey göndermez; ek çalışma karekodunu siz verirsiniz.'
      ] }
    ] },
    { kod: 'sss', ad: 'Sık sorulanlar', alt: 'Farkımız ve en çok sorulan sorular.', bolumler: [
      { ad: 'Masadayım’ın farkı nedir?', m: [
        'Ücretsiz ve reklamsız. Hesap yok.',
        'Masa soruyu çözmez, ders anlatmaz. Çalışmanı, tekrarını ve yanlışlarını düzenler; düşünmeyi sen yaparsın, masa kolaylaştırır.',
        'Kayıtların, fotoğrafların ve mektupların cihazında durur; hesap istenmez. İstersen başka cihazınla kilitli olarak eşitlersin; biz içini okuyamayız.',
        'Kardeşlerin profilleri ayrıdır: aynı telefonu paylaşırsanız her biriniz kendi kayıtlarını görür, birbirinizi görmezsiniz. Her profil şifreyle açılır; şifreni kimseyle paylaşma.',
        'Kâğıt masa vardır: haftalık planını tek sayfa A4 olarak yazdırıp kâğıtta çalışabilir, karekodla telefonda işaretleyebilirsin.'
      ] },
      { ad: 'Telefon değişirse ne olur?', m: [
        'Kayıtlar eski cihazda kalır; yeni cihaza kendiliğinden geçmez.',
        'Yedek dosyasıyla: eski cihazda Ayarlar › Verin › “Yedek al” ile dosyayı indirip kendine gönder.',
        'Yeni cihazda Masadayım’ı açıp “Yedekten geri yükle” ile dosyayı seç.',
        'Eski cihazın yanındaysa yedeğe gerek kalmaz: yeni cihazda ilk ekranda “Başka cihazımda var”a basar, çıkan karekodu eski cihazınla okutursun. Soru fotoğraflarının küçültülmüş kopyası da gelir (yer sınırına sığanlar).'
      ] },
      { ad: 'İnternet yoksa çalışır mı?', m: [
        'Bir kez açıldıktan sonra uygulama internetsiz de açılır; süre, test ve deneme kaydı yapılır. Masanın dosyaları sıkıştırılmış hâliyle toplam yaklaşık 2 MB tutar; tarayıcı bunları ilk açılışta, internetsiz açılış için cihaza kaydeder. Yeni bir sürüm yayımlanınca değişen dosyalar arka planda bir kez yeniden iner.',
        'Veri tasarrufu: video oynatıcısı ve kamu ilanlarının güncellenmesi varsayılan olarak yalnız Wi-Fi’da yapılır (Ayarlar › Veri tasarrufu). Tarayıcın bağlantı türünü söylemiyorsa: bilgisayarda sormayız, telefonda ve tablette bir kez sorarız ve “bir daha sorma” dersen hatırlarız (Ayarlar’dan değiştirirsin). Mobil veri görünüyorsa önce sana sorarız; kararı sen verirsin. Sınav, söz ve konu listeleri gibi küçük veri dosyaları ise mobil veride de arka planda güncellenebilir (birkaç yüz KB).',
        'İnternet gerektirenler: videolar, resmî sayfa bağlantıları, kamu ilanlarının güncellenmesi ve bağlantının karşı tarafa gönderilmesi.',
        'Karekod yan yana iki cihaz arasında okutulabilir; karşı cihazın sayfayı açabilmesi için internet gerekebilir.'
      ] },
      { ad: 'Ücreti var mı?', m: [
        'Ücretsiz ve reklamsız. Hesap yok. Veli masası ve öğretmen masası da ücretsizdir.'
      ] },
      { ad: 'Hesap açmak gerekir mi?', m: [
        'Hayır. Hesap, e-posta ya da telefon numarası istenmez. Profiller ve eşitleme 4 haneli bir şifreyle korunur; şifre yalnız bu cihazda durur.',
        'Şifreni unutursan kayıtların silinmez: önceden aldığın şifre açma koduyla hemen, kodun yoksa 7 gün bekleyerek yeni şifre koyarsın. Şifreni biz bilmeyiz ve yenileyemeyiz. Cihazın bozulursa kayıtlarının güvencesi yedek dosyası ve (eşitleme açıksa) kurtarma kodudur.'
      ] },
      { ad: 'Veriler kimde durur?', m: [
        'Öğrencinin kayıtları öğrencinin cihazında durur.',
        'Velinin ve öğretmenin kaydettiği özetler kendi cihazlarında durur.',
        'Paylaşılan özet bağlantının içinde taşınır; bağlantı bizim sunucumuzdan geçmez.',
        (CM.ROL_ESITLE ? 'Öğrenci, veli ya da öğretmen kendi cihazlarını bağlarsa sunucumuzda yalnız kilitli bir kopya durur; anahtarı ondadır, biz içini okuyamayız.' : 'Öğrenci eşitlemeyi açarsa sunucumuzda yalnız kilitli bir kopya durur; anahtarı öğrencidedir, biz içini okuyamayız.') + ' 12 ay kullanılmayan kopya silinir.'
      ] },
      { ad: 'Öneri ya da hata nasıl iletilir?', m: [
        'Öğrenci: Ayarlar ekranındaki “Bize yaz” düğmesi (soru, öneri, sorun tek yerde).',
        'Veli ve öğretmen: sayfanın en altındaki “Bize yaz” düğmesi.',
        '“Gönder”e basınca mesajınız doğrudan bize (Türkiye’deki sunucumuza) gelir; isterseniz aynı pencereden e-postayla da yazabilirsiniz. Siz göndermedikçe bize bir şey ulaşmaz.',
        'Ekibimiz okur; cevap isterseniz e-postayla yazın.'
      ] }
    ] }
  ];
  /* Veli ve öğretmen cihazları (1.1): yalnız açıksa anlatılır (surum.js · CM.ROL_ESITLE). */
  if (CM.ROL_ESITLE) GRUPLAR.forEach(function (g) {
    if (g.kod !== 'veli' && g.kod !== 'ogretmen') return;
    var ogr = g.kod === 'ogretmen', yer = -1;
    g.bolumler.forEach(function (b, i) { if (b.ad === (ogr ? 'Neyi görmezsiniz?' : 'Gizlilik')) yer = i; });
    g.bolumler.splice(yer < 0 ? g.bolumler.length : yer, 0, { ad: 'Cihazlarım (telefon, tablet, bilgisayar)', m: [
      'İsteğe bağlıdır. Yeni cihazınızda Masadayım’ı açın ve ilk ekranda “Başka cihazımda var”a basın; bir karekod çıkar. Hiçbir şeyi yeniden yazmazsınız.',
      'Kayıtlarınızın olduğu cihazda “Ayarlar ve yedek” içindeki “Cihazlarım”dan “Cihaz bağla”ya, sonra “Bu cihazda”ya basın (daha önce bağladıysanız “Yeni cihazınızı bağlayın”a). “Kamerayla okut” ile karekodu okutun. Kamera yoksa kodu elle yazın. Kod 5 dakika geçerlidir.',
      (ogr ? 'Sınıflarınız, özetler ve kendi yazdıklarınız' : 'Çocuk kartlarınız, özetler ve kendi yazdıklarınız') + ' birleşir, hiçbiri silinmez; sonra bütün cihazlarınızda kendiliğinden aynı kalır.',
      'Kayıtlar cihazınızda kilitlenip öyle gönderilir; anahtar yalnız sizin cihazlarınızda ve kurtarma kodunuzdadır, içini biz okuyamayız. Kurtarma kodunu kâğıda yazın, kimseye göstermeyin.',
      'Aynı cihazda öğrenci masası da varsa ona dokunulmaz: öğrenci, veli ve öğretmen kayıtları ayrı ayrı bağlanır.'
    ] });
  });

  function el(ad, oz) {
    var e = document.createElement(ad), i, c;
    if (oz) Object.keys(oz).forEach(function (k) { if (oz[k] !== null && oz[k] !== undefined) e.setAttribute(k, oz[k]); });
    for (i = 2; i < arguments.length; i++) { c = arguments[i]; if (c === null || c === undefined) continue; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    return e;
  }
  function hareketsiz() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return true; } }

  /* En üstte karşılama sayfasının kısa hâli: Sözümüz + rol başına bir cümle + "Hakkında'yı aç". Metin CM.karsilama.ICERIK'ten gelir (tek kaynak). */
  function kisaOzet(rol) {
    var I = CM.karsilama && CM.karsilama.ICERIK;
    if (!I) return document.createDocumentFragment();
    var kart = el('section', { class: 'kart ns-kisa', 'aria-labelledby': 'nsKisaBaslik' }, el('h2', { id: 'nsKisaBaslik', class: 'kart-baslik' }, 'Masadayım'), el('p', null, I.ana));
    var soz = el('ul', { class: 'ns-liste' });
    I.soz.forEach(function (m) { soz.appendChild(el('li', null, m)); });
    kart.appendChild(el('h3', null, 'Sözümüz')); kart.appendChild(soz);
    var rl = el('ul', { class: 'ns-liste' });
    I.roller.forEach(function (r) { rl.appendChild(el('li', null, r.ozet)); });
    kart.appendChild(el('h3', null, 'Kimler için?')); kart.appendChild(rl);
    var d = el('button', { type: 'button', class: 'dugme ikinci' }, 'Hakkında’yı aç');
    d.addEventListener('click', function () { CM.karsilama.ac({ rol: rol === 'ogrenci' || rol === 'ogretmen' || rol === 'veli' ? rol : 'ogrenci', son: 'Kapat' }); });
    kart.appendChild(el('div', { class: 'dugmeler' }, d));
    return kart;
  }

  /* ciz(kap, rol): rol = 'ogrenci' | 'veli' | 'ogretmen'. Bölümler kapalı başlar; gruba tıklanınca o grubun ilk sorusu açılır. */
  function ac(kart, d) { kart.classList.toggle('acik', d); kart.firstChild.setAttribute('aria-expanded', d ? 'true' : 'false'); }
  function ciz(kap, rol) {
    rol = rol === 'veli' || rol === 'ogretmen' ? rol : 'ogrenci';
    while (kap.firstChild) kap.removeChild(kap.firstChild);
    var sira = GRUPLAR.slice().sort(function (a, b) { return (a.kod === rol ? 0 : 1) - (b.kod === rol ? 0 : 1); });
    var kutular = {};
    var giris = el('section', { class: 'kart ns-giris' },
      el('p', null, rol === 'ogrenci'
        ? 'Masadayım’ın nasıl çalıştığı burada kısa maddelerle anlatılır. Velin ve öğretmenin için olan bölümler de aynı sayfadadır; istersen onlara gösterebilirsin.'
        : 'Masadayım’ın nasıl çalıştığı burada kısa maddelerle anlatılır. Öğrenci, veli ve öğretmen bölümleri aynı sayfadadır.'),
      /* Tek uygulama, üç rol (22.12) */
      el('p', null, rol === 'ogrenci'
        ? 'Masadayım tek uygulamadır. İlk açılışta kimin kullanacağını sorar; sonra uygulamadan ya da ana ekranındaki simgeden doğrudan oraya açılır. Rolü çalışma masasında Bugün ekranından değiştirirsin: üstteki profil simgesine dokun, “Rol değiştir” en üsttedir. Veli masasında ve öğretmen masasında “Rol değiştir” üsttedir.'
        : 'Masadayım tek uygulamadır. İlk açılışta kimin kullanacağını sorar; sonra uygulamadan ya da ana ekranınızdaki simgeden doğrudan oraya açılır. Veli masasında ve öğretmen masasında “Rol değiştir” üsttedir. Çalışma masasında Bugün ekranında üstteki profil simgesine dokunun; “Rol değiştir” en üsttedir.'),
      el('nav', { class: 'ns-atla', 'aria-label': 'Bölümlere git' }));
    kap.appendChild(kisaOzet(rol));
    kap.appendChild(giris);
    /* "Telefonuna nasıl yüklenir?": sabit adres nasil/#yukle (gönderilerde ve sorulara cevapta verilen tek bağlantı). Adımlar tanıtımdaki bölümle aynı kaynaktan çizilir. */
    if (CM.karsilama && CM.karsilama.yukleCiz) {
      var yk = el('section', { class: 'kart ns-grup ns-yukle', id: 'yukle', tabindex: '-1', 'aria-labelledby': 'nsYukleBaslik' },
        el('h2', { id: 'nsYukleBaslik', class: 'kart-baslik' }, 'Telefonuna nasıl yüklenir?'), CM.karsilama.yukleCiz({ h: 'h3' }));
      kutular.yukle = yk;
      kap.appendChild(yk);
      giris.lastChild.appendChild(el('button', { type: 'button', class: 'dugme ikinci ns-git', 'data-ns': 'yukle' }, 'Telefonuna ekle'));
    }
    sira.forEach(function (g) {
      var kutu = el('section', { class: 'kart ns-grup', tabindex: '-1', 'aria-label': g.ad },
        el('h2', { class: 'kart-baslik' }, g.ad), el('p', { class: 'ikincil' }, g.alt));
      /* Bölümler, karşılamadaki sık sorulanlar gibi numaralı kartlardır; her kart yalnız kendisi açılır. */
      var izg = el('div', { class: 'ks-sk' });
      g.bolumler.forEach(function (b, i) {
        var liste = el(b.sirali ? 'ol' : 'ul', { class: 'ns-liste' });
        b.m.forEach(function (m) { liste.appendChild(el('li', null, m)); });
        var id = 'ns-' + g.kod + '-' + i;
        var dug = el('button', { type: 'button', 'aria-expanded': 'false', 'aria-controls': id },
          el('span', { class: 'ks-sk-no' }, ('0' + (i + 1)).slice(-2)), el('span', { class: 'ks-sk-q' }, b.ad), el('span', { class: 'ks-sk-arti', 'aria-hidden': 'true' }));
        var kart = el('article', { class: 'ks-sk-k ns-bolum' }, dug, el('div', { class: 'ks-sk-ic', id: id }, el('div', null, liste)));
        dug.addEventListener('click', function () { ac(kart, !kart.classList.contains('acik')); durum(); });
        izg.appendChild(kart);
      });
      kutu.appendChild(izg);
      if (CM.orgu) CM.orgu(izg, 14);
      kutular[g.kod] = kutu;
      kap.appendChild(kutu);
      giris.lastChild.appendChild(el('button', { type: 'button', class: 'dugme ikinci ns-git', 'data-ns': g.kod }, g.ad));
    });
    giris.lastChild.addEventListener('click', function (o) {
      var d = o.target && o.target.closest ? o.target.closest('[data-ns]') : null, k = d && kutular[d.getAttribute('data-ns')];
      if (!k) return;
      var ilk = k.querySelector('.ns-bolum');
      if (ilk) { ac(ilk, true); durum(); }
      k.scrollIntoView({ behavior: hareketsiz() ? 'auto' : 'smooth', block: 'start' });
      try { k.focus({ preventScroll: true }); } catch (e) { /* eski tarayıcı */ }
    });
    var hepsi = el('button', { type: 'button', class: 'dugme ikinci ns-hepsi', 'aria-expanded': 'false' }, 'Tümünü aç');
    giris.lastChild.appendChild(hepsi);
    function bolumler() { return kap.querySelectorAll('.ns-bolum'); }
    function durum() {
      var L = bolumler(), n = 0, i;
      for (i = 0; i < L.length; i++) if (L[i].classList.contains('acik')) n++;
      var tam = L.length > 0 && n === L.length;
      hepsi.setAttribute('aria-expanded', tam ? 'true' : 'false');
      hepsi.firstChild.nodeValue = tam ? 'Tümünü kapat' : 'Tümünü aç';
    }
    hepsi.addEventListener('click', function () {
      var tam = hepsi.getAttribute('aria-expanded') === 'true', L = bolumler(), i;
      for (i = 0; i < L.length; i++) ac(L[i], !tam);
      durum();
    });
    var ilet = el('section', { class: 'kart ns-iletisim', 'aria-label': 'Bize ulaş' },
      el('h2', { class: 'kart-baslik' }, 'Bize yaz'),
      el('p', null, 'Soru, öneri ya da bir sorun: kısaca yaz. Sorun bildirirken mesaja eklenecek cihaz bilgisini önce görürsün; istemezsen kutuyu kaldırırsın. Kayıtların, notların ve sınav sonuçların hiçbir zaman eklenmez.'),
      el('p', { class: 'ns-soz' }, 'Ekibimiz okur; cevap istersen e-postayla yaz.'),
      el('div', { class: 'dugmeler' },
        CM.sorun ? CM.sorun.dugme({ sinif: 'dugme ana' }) : null,
        el('a', { class: 'dugme ikinci', href: (CM.KOK || '../') + 'yenilikler/' }, 'Yenilikler ve bilinen sorunlar')));
    kap.appendChild(el('section', { class: 'kart ns-sinavlar', 'aria-label': 'Sınav sayfaları' },
      el('h2', { class: 'kart-baslik' }, 'Sınav sayfaları'),
      el('p', null, 'Her sınav için tarihler, sınav yapısı ve örnek haftalık plan:'),
      (function () { var p = el('p', null); [['kpss', 'KPSS'], ['yks', 'YKS'], ['lgs', 'LGS'], ['ales', 'ALES'], ['dgs', 'DGS'], ['yds', 'YDS'], ['ags', 'AGS'], ['msu', 'MSÜ']].forEach(function (x, i) { if (i) p.appendChild(document.createTextNode(' · ')); p.appendChild(el('a', { href: (CM.KOK || '../') + x[0] + '-calisma-programi/' }, x[1])); }); return p; })()));
    kap.appendChild(ilet);
    kap.appendChild(el('p', { class: 'ikincil ns-son' }, 'Masadayım · Bir Kahyon projesi · reklamsız' + (CM.SURUM_AD ? ' · sürüm ' + CM.SURUM_AD : '')));
  }

  CM.nasil = { ciz: ciz, GRUPLAR: GRUPLAR };

  // Öğrenci uygulaması: menüde "Ben" grubunda, Ayarlar'ın hemen üstünde.
  if (CM.ekran && typeof CM.ekran.kaydet === 'function') {
    CM.ekran.kaydet({ kod: 'nasil', ad: 'Nasıl kullanılır?', kisaAd: 'Nasıl?', simge: 'soru', sira: 980, grup: 'daha', ciz: function (kap) { ciz(kap, 'ogrenci'); } });
  }

  // Ayrı sayfa (nasil/index.html): #veli ya da #ogretmen ile ilgili bölüm öne gelir.
  document.addEventListener('DOMContentLoaded', function () {
    var kap = document.getElementById('nsKap');
    if (!kap) return;
    function capa() { return (window.location.hash || '').replace('#', ''); }
    function rol() { var h = capa(); if (h === 'ogretmen' || h === 'veli') return h; if (h === 'ogrenci' || h === 'yukle') return 'ogrenci'; return kayitliRol(); }
    /* çapasız gelen: bu cihazda seçilmiş rol varsa onun bölümü, yoksa öğrenci bölümü öne gelir (sınav sayfaları ve Masa Bülteni çapasız gönderir) */
    function kayitliRol() { var r = null; try { r = window.localStorage.getItem('cm2_rol'); } catch (e) { r = null; } return r === 'veli' || r === 'ogretmen' ? r : 'ogrenci'; }
    /* nasil/#yukle: sayfa betikle çizildiği için tarayıcı çapaya kendiliğinden inemez; çizimden sonra (ve yazı tipleri yerleşince bir kez daha) o başlığa inilir. */
    function yukleyeIn() {
      if (capa() !== 'yukle') return;
      var y = document.getElementById('yukle'); if (!y) return;
      try { y.scrollIntoView({ block: 'start' }); } catch (e) { y.scrollIntoView(true); }
      try { y.focus({ preventScroll: true }); } catch (e) { /* eski tarayıcı */ }
    }
    function hepsi() { ciz(kap, rol()); yukleyeIn(); if (window.requestAnimationFrame) window.requestAnimationFrame(yukleyeIn); }
    hepsi();
    if (document.readyState !== 'complete') window.addEventListener('load', yukleyeIn);
    window.addEventListener('hashchange', hepsi);
  });
})();
