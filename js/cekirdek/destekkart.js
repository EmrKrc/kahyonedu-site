/* Masadayım · destek kartı (23.12). Zor bir anda yazan kişi doğru yardım yolunu hemen görsün diye.
   Bağımsızdır (sorun.js gibi): ana sayfa, "Nasıl kullanılır?", veli ve öğretmen sayfasında yüklenir; yüklenmezse gönderim yine sürer.
   NE ZAMAN: yalnız kişinin göndermek için bir düğmeye bastığı metinde (Gönder · "E-posta uygulamasında aç" · "Metni kopyala" · panoda Gönder).
   Notlar, hâl kaydı, günlük, plan ve taslak buraya HİÇ verilmez; yazarken çalışmaz. Sonuç hiçbir yerde saklanmaz, sunucuya ayrı bir alanla gitmez.
   Kart onay istemez, soru sormaz; hiçbir şeyi kendiliğinden aramaz ya da göndermez: düğmeler yalnız telefonun kendi arama, mesaj ya da paylaşım ekranını açar.
   Dört metin: A (kendine zarar) · B (biri ona zarar veriyor; "ailen", "velin" geçmez, kayıtlı kişi öne çıkmaz) · C (zor bir gün) · D (veli ve öğretmen sayfası, "siz").
   A ve C'de de yazıda ev, aile ya da kayıtlı kişinin adı geçiyorsa kişi öne çıkmaz: düğme seçim listesini açar (yakin; yalnız evet/hayır, yazı karta verilmez).
   "Güvendiğim kişiler": en çok üç kişi, YALNIZ bu cihazda ve profil başına, ayrı iç kayıtta (_guven_kisi). Yedeğe, eşitlemeye, taşımaya, özete girmez
   (veri.js ve esitle.js'te kalıcı dışlama); eski sürüm bu kaydı hiç yazmaz, bu yüzden ezemez.
     CM.destekKart.bak(metin)   → null | {kademe:'acik'|'zarar'|'genis', acikDa, vuran}   (vuran: kişi kendisinin birine vurduğunu ya da vurmaktan korktuğunu yazıyor; yalnız evet/hayır)
     CM.destekKart.cikar(metin) → {metin, numara, adres}   (telefon ve e-posta cihazda çıkarılır; yalnız destek ifadeli gönderide kullanılır)
     CM.destekKart.yakinGecer(metin) → true | false   (ev, aile ya da kayıtlı kişinin adı geçiyor mu)
     CM.destekKart.ac({kap, kademe, acikDa, vuran, yakin, siz, yetiskin, yer, zorGunler, rehber, yenidenDene, kapandi}) → {durum(kod, ek), acik(), kapat()}
     CM.destekKart.kisiler() · kisiEkle(et, tel, sira) · kisiSil(i) · yazPaneli({kisi, metin, sonra, geri, acildi}) */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ADR = 'merhaba@kahyonmasa.com.tr';
  var KAYIT = '_guven_kisi', EN_COK = 3, ET_EN = 20;
  /* Açık karttaki 183 satırı ve düğmesi: hattın bu durumda ne yaptığı telefonla teyit edilmedi (tasarım 9/2). Teyit olumsuz çıkarsa false yapılır. */
  var ACIK_KARTTA_183 = true;

  /* Altı yerde aynı cümle (destek.js, ayarlar.js, sinavhaftasi.js, ogretmen.js, veli.js, veri/yardim.json). Hattın adı yazılmaz, işi yazılır. */
  var S183_SEN = 'Biri sana zarar veriyorsa ALO 183’ü arayabilirsin; ücretsizdir, gece gündüz açıktır. Acil durumda 112’yi ara.';
  var S183_SIZ = 'Bir çocuğun zarar gördüğünü düşünüyorsanız ALO 183’ü arayabilirsiniz; ücretsizdir, gece gündüz açıktır. Acil durumda 112’yi arayın.';

  var ISTISNA = 'Kim ya da nerede olduğun yazından anlaşılıyorsa yardım gelsin diye haber verebiliriz: hayatın tehlikedeyse 112’ye, biri sana zarar veriyorsa 183’e.';

  var M = {
    A: {
      baslik: 'Yazdığın iyi oldu.',
      c1: 'Kendine zarar verebileceğini düşünüyorsan ya da biri sana zarar veriyorsa şimdi 112’yi ara.',
      c2: 'Bunu tek başına taşımak zorunda değilsin. Güvendiğin bir yetişkine söyle: şimdi yazabilir ya da arayabilirsin.',
      c2y: 'Bunu tek başına taşımak zorunda değilsin. Güvendiğin birine söyle: şimdi yazabilir ya da arayabilirsin.',
      /* Düğmelerin üstünde durur: arkadaşı ya da annesi için korkan çocuk da ilk bakışta ne yapacağını okur. "Onu yalnız bırakma" denmez (çocuğa yük olur); önce 112 söylenir. */
      arkadas: 'Bunu bir arkadaşın ya da yakının için yazdıysan: şu an tehlikedeyse 112’yi ara ve bir yetişkine hemen söyle; bu onu ele vermek değildir.',
      arkadasY: 'Bunu bir arkadaşın ya da yakının için yazdıysan: şu an tehlikedeyse 112’yi ara ve güvendiğin birine hemen söyle; bu onu ele vermek değildir.',
      s183: 'Konuşacak bir yetişkin bulamıyorsan ALO 183’ü arayabilirsin; ücretsizdir, gece gündüz açıktır.',
      s183y: 'Konuşacak birini bulamıyorsan ALO 183’ü arayabilirsin; ücretsizdir, gece gündüz açıktır.'
    },
    B: {
      baslik: 'Bunu yazman iyi oldu.',
      c1: 'Bu senin suçun değil.',
      c2: 'Sen ya da başka biri şu an tehlikedeyse 112’yi ara.',
      c2acik: 'Kendine zarar verebileceğini düşünüyorsan şimdi 112’yi ara. Sen ya da başka biri şu an tehlikedeyse de 112’yi ara.',     // yazıda kendine zarar da varsa: ana düğme de 112 olur
      /* Zarar veren öğretmen ya da okuldaki biri olabilir: rehber öğretmen ve "okuldaki telefon" bu kartta hiç kimseye önerilmez. */
      c3: 'Biri sana ya da bir yakınına zarar veriyorsa ALO 183’ü arayabilirsin; ücretsizdir, gece gündüz açıktır. Güvendiğin bir yetişkine de söyleyebilirsin; evin ya da okulun dışından biri de olabilir.',
      c3y: 'Biri sana ya da bir yakınına zarar veriyorsa ALO 183’ü arayabilirsin; ücretsizdir, gece gündüz açıktır. Güvendiğin birine de söyleyebilirsin; evin dışından biri de olabilir.',
      gecmis: 'Aramalar ve mesajlar telefonun geçmişinde kalır; istersen güvendiğin birinin telefonundan ara.',
      arkadas: 'Bunu bir arkadaşın için yazdıysan bir yetişkine hemen söyle; bu onu ele vermek değildir.',
      arkadasY: 'Bunu bir arkadaşın için yazdıysan güvendiğin birine hemen söyle; bu onu ele vermek değildir.'
    },
    C: {
      baslik: 'Zor bir gün gibi görünüyor.',
      /* Yazıda ev ya da aile geçiyorsa (her gün hakaret, sürekli kavga) "zor bir gün" demek yazılanı küçültür. */
      baslikYakin: 'Yazdığın iyi oldu.',
      c1: 'Bunu tek başına taşımak zorunda değilsin; güvendiğin birine söylemek iyi gelebilir.',
      c2a: 'Kendine zarar verebileceğini düşünüyorsan ', c2b: '’yi ara.',
      yakinA: 'Biri sana zarar veriyorsa ALO ', yakinB: '’ü arayabilirsin; ücretsizdir, gece gündüz açıktır.'
    },
    /* Kendisinin birine vurduğunu ya da vurmaktan korktuğunu yazan: suçlamadan, önce karşıdakinin güvenliği. Metinler uzman okumasına özellikle sunulacak. */
    V: {
      baslik: 'Yazdığın iyi oldu.',
      c1a: 'Biri şu an tehlikedeyse ', c1b: '’yi ara.',
      c2: 'Öfken yükselince oradan uzaklaş ve bugün güvendiğin bir yetişkine söyle.',
      c2y: 'Öfken yükselince oradan uzaklaş; karşındaki bir çocuksa yanında güvendiğin başka bir yetişkin kalsın. Bugün güvendiğin birine söyle.',
      siz1: 'Kendinizi durduramayacağınızı hissederseniz onun yanından ayrılın; bir çocuksa yanında güvendiğiniz başka bir yetişkin kalsın.',
      siz2: 'Biri yaralandıysa ya da tehlikedeyse 112’yi arayın.',
      siz2acik: 'Biri yaralandıysa, siz ya da çocuk tehlikedeyseniz ya da kendinize zarar verebilecekseniz 112’yi arayın.',
      siz3: 'Danışmak için ALO 183’ü arayabilirsiniz; ücretsizdir, gece gündüz açıktır.'
    },
    D: {
      baslik: 'Yazdığınız iyi oldu.',
      c1: 'Çocuk şu an tehlikedeyse yalnız bırakmayın ve 112’yi arayın.',
      c2: 'Önce dinleyin; bugün okulun rehber öğretmeniyle ya da bir ruh sağlığı uzmanıyla görüşün.',
      c1zarar: 'Siz ya da bir çocuk şu an tehlikedeyseniz 112’yi arayın.',
      c2zarar: 'Biri size ya da bir çocuğa zarar veriyorsa ALO 183’ü arayabilirsiniz; ücretsizdir, gece gündüz açıktır.',
      /* Yazıda hem zarar hem kendine zarar varsa: ilk cümle yazan yetişkini ve çocuğu birlikte karşılar. */
      c1ikisi: 'Siz ya da çocuk şu an tehlikedeyseniz ya da kendinize zarar verebilecekseniz 112’yi arayın; çocuğu yalnız bırakmayın.',
      c3ikisi: 'Önce dinleyin; bugün bir ruh sağlığı uzmanıyla ya da okulun rehber öğretmeniyle görüşün.',
      /* Telefonu denetlenen yetişkin aramadan ÖNCE okusun: düğmelerin hemen üstünde. */
      gecmis: 'Aramalar telefonun geçmişinde kalır; isterseniz güvendiğiniz birinin telefonundan arayın.',
      /* Geniş (zor bir gün): önce konuşmak; 112 cümle içi bağlantıdır (tasarımda kademe ayrımı yoktu, 23.12 düzeltmesi). */
      genisA: 'Çocuk şu an tehlikedeyse yalnız bırakmayın ve ', genisB: '’yi arayın.',
      c3: 'Bunu kendiniz için yazdıysanız ve kendinize zarar verebileceğinizi düşünüyorsanız 112’yi arayın.'
    },
    dugme: { d112: '112’yi ara', d183: '183’ü ara', kisi: 'Güvendiğim kişiye yaz', birine: 'Birine yaz', baska: 'Başka birine ›', zor: 'Zor günler için ›', rehber: 'Rehberi aç ›', kapat: 'Kapat', yeniden: 'Yeniden dene', sil: 'Yazımı sil' },
    arama: 'Önce telefonun arama ekranı açılır; aramayı sen başlatırsın.',
    aramaSiz: 'Önce telefonun arama ekranı açılır; aramayı siz başlatırsınız.',
    durum: {
      gidiyor: 'Gönderiliyor…',
      ulasti: 'Mesajın bize ulaştı. Okuyacağız ama hemen okuyamayabiliriz ve sana buradan cevap yazamayız; yardım için bizi bekleme.',
      ulastiKutu: 'Mesajın bize ulaştı. Okuyacağız ama hemen okuyamayabiliriz; yardım için bizi bekleme. Cevap yazarsak bu cihazda, “Bize yaz”ı açınca görürsün.',
      ulastiAdres: ['Mesajın bize ulaştı. Okuyacağız ama hemen okuyamayabiliriz; yardım için bizi bekleme. Cevabımız ', ' adresine gelir.'],
      ulastiSiz: 'Mesajınız bize ulaştı. Okuyacağız ama hemen okuyamayabiliriz ve size buradan cevap yazamayız; yardım için bizi beklemeyin.',
      ulastiAdresSiz: ['Mesajınız bize ulaştı. Okuyacağız ama hemen okuyamayabiliriz; yardım için bizi beklemeyin. Cevabımız ', ' adresine gelir.'],
      panoSaklandi: 'Yazın bize ulaştı; panoda yayınlanmayacak. Okuyacağız ama sana buradan cevap yazamayız. Bu bir ders sorusuysa ifadeyi değiştirip yeniden gönderebilirsin.',
      panoSaklanmadi: 'Bu yazı bize kaydedilmedi ve panoda yayınlanmadı. Yukarıdaki yollar senin için açık.',
      panoSaklanmadiForm: 'Bu yazı bize kaydedilmedi ve panoda yayınlanmadı. Yardım yolları “Zor günler için” ekranında açık.',      // kart kapandıktan sonra formda ya da kısa bildirimde
      /* Sunucunun bugünkü (eski) hâli: "panoda yayınlanmayacak" sözünü o sunucu tutamaz; bu yüzden yalnız olan söylenir. */
      panoInceleme: 'Yazın bize ulaştı; kontrol edilmeden panoda görünmez. Okuyacağız ama sana buradan cevap yazamayız. Bu bir ders sorusuysa ifadeyi değiştirip yeniden gönderebilirsin.',
      panoYayinda: 'Yazın panoda yayınlandı; panoyu açan herkes görebilir.',
      hata: 'Mesajın bize ulaşmadı.', hataPano: 'Yazın bize ulaşmadı.', hataSiz: 'Mesajınız bize ulaşmadı.',
      /* E-posta uygulaması ve kopyalama: hiçbir şey gönderilmiş değildir; kart gerçek sonucu söyler. */
      eposta: 'Mesajın henüz gönderilmedi: e-posta uygulamanda sen gönderene kadar bize ulaşmaz. Gelen kutusuna hemen bakamayabiliriz.',
      epostaSiz: 'Mesajınız henüz gönderilmedi: e-posta uygulamanızda siz gönderene kadar bize ulaşmaz. Gelen kutusuna hemen bakamayabiliriz.',
      kopya: 'Metin kopyalandı, henüz gönderilmedi. Bize ulaşması için kendi e-postandan göndermen gerekir; gelen kutusuna hemen bakamayabiliriz.',
      kopyaSiz: 'Metin kopyalandı, henüz gönderilmedi. Bize ulaşması için kendi e-postanızdan göndermeniz gerekir; gelen kutusuna hemen bakamayabiliriz.',
      kopyaYok: 'Kopyalanamadı; yazın bize gitmedi. Kartı kapatınca metni formdaki kutudan elle seçebilirsin.',
      kopyaYokSiz: 'Kopyalanamadı; yazınız bize gitmedi. Kartı kapatınca metni formdaki kutudan elle seçebilirsiniz.',
      /* Sunucu yazıyı aldı ama yanıtı okunamadı: "ulaştı" da "ulaşmadı" da denmez. */
      panoBilinmiyor: 'Sonucu öğrenemedik; yazın bize ulaşmış olabilir. Panoya bakıp gerekirse yeniden dene.',
      silindi: 'Yazın silindi.', silindiSiz: 'Yazınız silindi.'
    },
    gizli: 'Adını sormuyoruz; ailene ya da okuluna haber gitmedi.',
    gizliAdres: 'Ailene ya da okuluna haber gitmedi.',
    /* Zarar kartında "ailen" sözcüğü geçmez (sorunun kaynağı ev olabilir): aynı güvence "evine" diye söylenir. */
    gizliZarar: 'Adını sormuyoruz; evine ya da okuluna haber gitmedi.',
    gizliZararAdres: 'Evine ya da okuluna haber gitmedi.',
    gizliY: 'Adını sormuyoruz; bizden başka kimseye haber gitmedi.', gizliAdresY: 'Bizden başka kimseye haber gitmedi.',      // 18+: okulu olmayabilir, yakını söylenmez
    /* Yazı bize kaydedilmediyse "bizden başka" denmez; yayınlandıysa bu satır hiç yazılmaz (panoyu açan herkes görür). */
    gizliYok: 'Adını sormuyoruz; kimseye haber vermedik.',
    /* 183 için hayati tehlike aranmaz (tasarım 4.6): cümle iki durumu ayrı söyler. */
    istisna: ISTISNA + ' Anlaşılmıyorsa seni bulamayız.',
    /* Numara ya da e-posta bize gittiyse "seni bulamayız" denmez. */
    istisnaIletisim: ISTISNA,
    numara: 'Numaranı bize göndermedik; seni arayamayız.',
    numaraKaldi: 'Yazdığın numarayı aramıyoruz.', numaraKaldiSiz: 'Yazdığınız numarayı aramıyoruz.', numaraSiz: 'Numaranızı bize göndermedik; sizi arayamayız.',
    numaraEposta: 'Yazındaki telefon numarasını metinden çıkardık; seni arayamayız.', adresEposta: 'Yazındaki e-posta adresini metinden çıkardık.',
    numaraEpostaSiz: 'Yazınızdaki telefon numarasını metinden çıkardık; sizi arayamayız.', adresEpostaSiz: 'Yazınızdaki e-posta adresini metinden çıkardık.',
    adresSiz: 'E-posta adresinizi bize göndermedik; size cevap yazamayız. Cevap isterseniz ' + ADR + ' adresine kendi e-postanızdan yazın.',
    adresHatali: 'Yazdığın e-posta adresi eksik görünüyor; göndermedik.', adresHataliSiz: 'Yazdığınız e-posta adresi eksik görünüyor; göndermedik.',
    kaldir: ['Kaldırmamızı istersen ', ' adresine yaz.'], kaldirDugme: 'Kaldırmamızı iste',
    adres: 'E-posta adresini bize göndermedik.',
    adresYas: 'E-posta adresini göndermedik, çünkü yaşını bilmiyoruz. 18 yaşından büyüksen ve cevap istersen ' + ADR + ' adresine kendi e-postandan yazabilirsin.',
    son: 'İstediğin zaman kapatabilirsin.',
    sonZor: 'İstediğin zaman kapatabilirsin. Bunlar “Zor günler için”de her zaman durur.',
    sonSiz: 'İstediğiniz zaman kapatabilirsiniz.',
    /* zarar: evde zarar gören çocuğun yanında telefonun çalması ya da kapıya birinin gelmesi onu ele verebilir. Mesaj aramayı istemez, yer adı vermez, "zor durumdayım" demez: başkası okursa bir şey anlatmasın; evde de okulda da internette de geçerli olsun.
       zararAcik: yazıda kendine zarar da varsa mesaj aramayı yine istemez ama bugün ilgilenilmesi gerektiğini söyler.
       ekran: "Zor günler için" ekranında yazanın durumu bilinmez; o mesaj da aramayı ve yanına gelmeyi istemez. Evin geçtiği C kartı ve vuran kartı da bunu kullanır.
       haber: önceden kurulan anlaşma da aramayı istemez; zor günde evde telefon çalmasın. */
    hazir: { agir: 'Çok zor bir gündeyim ve yalnız kalmak istemiyorum. Bunu görünce beni hemen arar mısın ya da yanıma gelir misin?', zarar: 'Seninle konuşmam gereken önemli bir şey var. Bunu görünce bana yazar mısın? Nerede ve ne zaman görüşeceğimize birlikte karar verelim.', zararAcik: 'Bugün çok zor bir gündeyim ve seninle konuşmam gerekiyor. Bunu görünce bana hemen yazar mısın?', ekran: 'Zor bir gündeyim ve seninle konuşmam gerekiyor. Bunu görünce bana yazar mısın?', hafif: 'Bugün zor geçiyor. Müsait olunca beni arar mısın?', haber: 'Seni zor bir günümde yazabileceğim kişi olarak seçtim. Yazarsam önce bana yazar mısın?' },
    yaz: {
      baslik: 'Güvendiğin birine yaz', etiket: 'Mesajın (değiştirebilirsin)',
      not: 'Bu mesajı sen gönderirsin; biz göndermeyiz ve kime yazdığını bilmeyiz.',
      sonra: 'Gönderdiysen hemen görmeyebilir. Beklerken başka birini de arayabilirsin; kendine zarar verebileceğini düşünüyorsan 112.',
      sonraZarar: 'Gönderdiysen hemen görmeyebilir. Beklerken başka birine de söyleyebilirsin; şu an tehlikedeysen 112.',
      sonraEkran: 'Gönderdiysen hemen görmeyebilir. Beklerken başka birine de söyleyebilirsin; kendine zarar verebileceğini düşünüyorsan ya da şu an tehlikedeysen 112.',
      ara: 'Ara', mesaj: 'Mesaj yaz', paylas: 'Başka uygulamayla gönder', gonder: 'Gönder', kopyala: 'Metni kopyala', geri: 'Geri', baskaBiri: 'Başka biri',
      kopyalandi: 'Metin kopyalandı, henüz gönderilmedi. Mesaj uygulamana yapıştırıp gönder.', kopyalanamadi: 'Kopyalanamadı; metni yukarıdaki kutudan elle seçebilirsin.',
      secBaslik: 'Kime yazmak istersin?'
    },
    kisi: {
      baslik: 'Güvendiğim kişiler',
      aciklama: 'Zor bir anda buradan arayabileceğin ya da yazabileceğin en çok üç kişi. Yalnız bu cihazda durur; bize gelmez, yedeğe girmez. İstediğinde silersin.',
      herkes: 'Bu cihazı kullanan herkes bu listeyi görebilir.',
      genc: 'Yanında kendini güvende hissettiğin bir yetişkin seç. Evden biri olmak zorunda değil: bir yakının ya da rehber öğretmenin de olur.',
      ad: 'Ona ne diyorsun?', adOrnek: 'Teyzem', tel: 'Telefonu (isteğe bağlı)', ekle: 'Ekle', sil: 'Sil', haber: 'Ona haber ver', birine: 'Güvendiğin birine yaz',
      zaten: 'Bu kişi zaten listende.', olmadi: 'Kaydedilemedi. Yeniden dene.', yok: 'Bu kişi listede değildi; liste yenilendi.', silinemedi: 'Silinemedi. Yeniden dene.', gecici: 'Bu tarayıcı kayıt tutmuyor; liste yalnız bu sekme kapanana kadar durur.', yerYok: 'Geri alınamadı: listede üç kişi var.',
      dolu: 'En çok üç kişi ekleyebilirsin; yeni birini eklemek için önce birini sil.'
    },
    /* "Bize yaz" penceresinde ve pano ekranında her zaman duran satırlar (kural bir cümleyi kaçırsa da yardım yolu elle açılır). */
    acilDegil: 'Burası acil yardım yeri değildir; acil durumda 112.',
    zorSatir: ['Zor bir gün mü? ', 'Zor günler için ›']
  };
  /* "Nasıl kullanılır?" (nasil.js) ve gizlilik sayfası (gizlilik/index.html) bu cümleleri HARFİ HARFİNE taşır; deneme üç yeri karşılaştırır. */
  var ANLATIM = [
    'Bize ya da panoya yazıp “Gönder”e basınca cihazın yazına bakar: kendine zarar, birinin sana zarar vermesi ya da çok zor bir gün geçirdiğin yazıyorsa yardım yollarını gösterir. Her cümleyi tanıyamaz; kart çıkmasa da 112, 183 ve “Zor günler için” ekranı her zaman yerinde durur.',
    'Cihazın yalnız “Gönder”, “E-posta uygulamasında aç” ya da “Metni kopyala” düğmesine bastığın metne bakar; notlarına, hâl kayıtlarına, günlüğüne ve planına bakmaz, yazarken de bakmaz. Kart çıkarsa cihazın, yazında evinden ya da kaydettiğin birinden söz edip etmediğine de bakar; öyleyse o kişiyi öne çıkarmaz.',
    'Bunun sonucu cihazında saklanmaz ve bize ayrıca gönderilmez; gönderdiğin yazıyı ekibimiz okur.',
    'Biz ailene ya da okuluna haber vermeyiz. ' + ISTISNA + ' Yazında adın, yerin ya da iletişim bilgin yoksa seni bulamayız.',
    '18 yaşından küçüksen, yaşını belirtmediysen ya da tanıtımdan, örnek masadan veya “Nasıl kullanılır?” sayfasından yazıyorsan, böyle bir yazıdaki telefon numarasını ve e-posta adresini tanıyabildiğimiz kadarıyla cihazında çıkarırız; yine de yazmamanı öneririz.',
    'Gönderilemeyen yazın yalnız bu sayfanın belleğinde durur. Pencereyi kapattıysan en çok 10 dakika sonra ya da uygulamadan çıkınca silinir. Pencere açıkken çıkarsan en çok 10 dakika daha ekranda kalır. Yeniden denemek için beklemen istendiyse bu süreler uzar ve ekranda yazar. Telefonunu başkası da kullanıyorsa önce “Yazımı sil”e bas.',
    '“Güvendiğim kişiler”e yazdığın ad ve telefon yalnız bu cihazda durur; bize gelmez, yedeğe, eşitlemeye ve özetlere girmez. Bu cihazı kullanan herkes bu listeyi görebilir.',
    'Karttaki düğmeler hiçbir şeyi kendiliğinden aramaz ya da göndermez; yalnız telefonunun arama, mesaj ya da paylaşım ekranını açar.',
    'Burası acil yardım yeri değildir; sağlık hizmeti vermez. Acil durumda 112.'
  ];

  function el(ad, oz) {
    var e = document.createElement(ad), i;
    if (oz) Object.keys(oz).forEach(function (k) { if (oz[k] !== null && oz[k] !== undefined && oz[k] !== false) e.setAttribute(k, oz[k]); });
    function ekle(c) { if (c === null || c === undefined || c === false) return; if (Array.isArray(c)) { c.forEach(ekle); return; } e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    for (i = 2; i < arguments.length; i++) ekle(arguments[i]);
    return e;
  }
  function dugme(ad, sinif, tikla) { var b = el('button', { type: 'button', class: 'dugme ' + sinif }, ad); if (tikla) b.addEventListener('click', tikla); return b; }
  function telDugme(no, ad, sinif) { return el('a', { class: 'dugme ' + sinif, href: 'tel:' + no }, ad); }
  function pcMi() {
    try { if (CM.ortam) return CM.ortam().cihaz === 'pc'; } catch (e) { /* yok say */ }
    return !(navigator.maxTouchPoints > 0);
  }
  function iosMi() { try { return !!(CM.ortam && CM.ortam().ios); } catch (e) { return false; } }

  /* ---------- kural: yalnız gönderilen metin ---------- */
  var VURAN = /^g-(vuruyorum|vurmaktan|vurmaktan-2|tokat-attim)$/;      // kural adları: kapi_282/destek_kural.json
  function bak(metin) {
    try {
      if (!CM.destekIfade || typeof metin !== 'string' || !metin) return null;
      var a = CM.destekIfade.ayrinti(metin);
      var K = (a && a.kurallar) || [], vuran = K.some(function (k) { return VURAN.test(k); }), kademe = a && a.kademe;
      // Yazan kişi birine vurduğunu yazdıysa ve "zarar gören" sonucu yalnız puandan geldiyse kart ona göre konuşur: önce karşıdaki için 112, sonra uzaklaşmak.
      if (vuran && kademe === 'zarar' && !K.some(function (k) { return /^z-/.test(k); })) kademe = a.acikDa ? 'acik' : 'genis';
      return kademe === 'acik' || kademe === 'zarar' || kademe === 'genis' ? { kademe: kademe, acikDa: !!a.acikDa, vuran: vuran } : null;
    } catch (e) { return null; }
  }

  /* Yazıda ev, aile ya da kayıtlı kişinin adı geçiyor mu? Geçiyorsa zor anın nedeni o kişi olabilir: kart onu öne çıkarmaz.
     Yanlış "evet" yalnız bir seçim adımı ekler; bu yüzden geniş tutulur. Yazı saklanmaz, karta yalnız evet/hayır gider. */
  var YAKIN = /^(anne|anam|anan|baba|bubam|abi|agabey|abla|kardes|dede|ninem|nene|babaanne|anneanne|halam|halas|teyze|amca|dayi|yenge|eniste|uvey|aile|ebeveyn|velim|evde|evden|evimiz|evdeki|bizimkiler|esim|kocam|karim|sevgili|nisanli|kuzen)/;
  function katla(s) { return String(s == null ? '' : s).toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, function (h) { return { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' }[h]; }); }
  function kelimeler(s) { return katla(s).split(/[^a-z]+/).filter(function (x) { return x.length >= 3; }); }
  function yakinGecer(metin) {
    var W = kelimeler(metin), ad = [];
    kisiler().forEach(function (k) { kelimeler(k.et).forEach(function (x) { ad.push(x.slice(0, Math.max(3, x.length - 2))); }); });
    return W.some(function (w) { return YAKIN.test(w) || ad.some(function (a) { return w.indexOf(a) === 0; }); });
  }

  /* ---------- telefon ve e-posta çıkarma (cihazda; çıkarılan hiçbir yerde tutulmaz) ----------
     Yalnız destek ifadeli gönderide çalışır; bu yüzden kural geniştir: fazladan çıkarılan bir sayı, gözden kaçan bir numaradan iyidir. Harfle yazılan numara tanınmaz. */
  var KENDI = /[\w.+-]+@kahyon(?:masa)?\.com(?:\.tr)?(?![\w-]|\.\w)/gi;
  var TARIH = /(^|\D)(\d{1,2}[.\/-]\d{1,2}[.\/-](?:20)?\d{2}|20\d{2}[.\/-]\d{1,2}[.\/-]\d{1,2}(?:-\d+)?)(?!\d)/g;
  var EPOSTA = [/[^\s@]+@[^\s@]+\.[^\s@]+/g, /[a-z0-9_.+-]+\s{0,3}@\s{0,3}[a-z0-9-]+\s{0,2}\.\s{0,2}(?:com|net|org|edu|gov|tr|co|me|io|de)\b(?:\.[a-z]{2,3}\b)?/gi];
  /* AR: iki rakam arasında en çok dört ayraç (boşluk, nokta, virgül, tire, alt çizgi, eğik çizgi, parantez …). */
  var AR = '[\\s().,;:\\/\\\\|*_\\-\\u2010-\\u2015]';
  var TELEFON = [
    new RegExp('(^|\\D)((?:(?:(?:\\+|00)?90|0)' + AR + '{0,4})?5\\d{2}' + AR + '{0,4}\\d{3}' + AR + '{0,4}\\d{2}' + AR + '{0,4}\\d{2})(?!\\d)', 'g'),   // 0532 123 45 67 · 0532, 123, 45, 67 · 532–123–45–67
    new RegExp('(^|\\D)((?:(?:\\+|00)90|0)' + AR + '{0,4}[2-58]' + AR + '{0,4}\\d' + AR + '{0,4}\\d(?:' + AR + '{0,4}\\d){7})(?!\\d)', 'g'),              // 0 (232) 123 45 67 · 0 5 3 2 1 …
    new RegExp('(^|\\D)([2-4]\\d{2}' + AR + '{1,4}\\d{3}' + AR + '{1,4}\\d{2}' + AR + '{0,4}\\d{2})(?!\\d)', 'g'),                                       // 212 555 44 33
    new RegExp('()(\\+\\d{1,3}(?:' + AR + '{0,4}\\d){9,})', 'g'),
    new RegExp('(^|\\D)(\\d(?:' + AR + '{1,4}\\d(?!\\d)){9,})', 'g'),                                                                                    // rakam rakam: 5 3 2 1 2 3 …
    /()(\d{10,})/g
  ];
  var NUM_YER = '[numara çıkarıldı]', ADR_YER = '[adres çıkarıldı]';
  function cikar(metin) {
    var s = String(metin == null ? '' : metin), sakli = [], numara = false, adres = false, i;
    function sakla(x) { sakli.push(x); return '\uE000' + (sakli.length - 1) + '\uE001'; }
    s = s.replace(/[\uE000\uE001]/g, '');
    s = s.replace(KENDI, function (x) { return sakla(x); });
    EPOSTA.forEach(function (r) { s = s.replace(r, function () { adres = true; return ADR_YER; }); });
    s = s.replace(TARIH, function (hepsi, once, t) { return once + sakla(t); });
    for (i = 0; i < TELEFON.length; i++) s = s.replace(TELEFON[i], function (hepsi, once) { numara = true; return (once || '') + NUM_YER; });
    s = s.replace(/\[numara çıkarıldı\]\d+/g, NUM_YER);
    s = s.replace(/\uE000(\d+)\uE001/g, function (hepsi, n) { return sakli[+n]; });
    return { metin: s, numara: numara, adres: adres };
  }

  /* ---------- güvendiğim kişiler (yalnız masada, yalnız bu cihazda) ---------- */
  function depo() { var V = CM.veri; return V && V.al && V.koy && CM.ekran && CM.ekran.var && !CM.ornekKip ? V : null; }
  function temizKisi(x) {
    if (!x || typeof x !== 'object' || typeof x.et !== 'string') return null;
    var et = x.et.replace(/\s+/g, ' ').trim().slice(0, ET_EN), tel = typeof x.tel === 'string' ? x.tel.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '').slice(0, 16) : '';
    return et ? { et: et, tel: tel.replace(/\D/g, '').length >= 3 ? tel : '' } : null;
  }
  function kisiler() {
    var V = depo(), o;
    if (!V) return [];
    try { o = V.al(KAYIT, null); } catch (e) { o = null; }
    return (o && Array.isArray(o.kisiler) ? o.kisiler : []).map(temizKisi).filter(Boolean).slice(0, EN_COK);
  }
  /* → true | 'gecici' (tarayıcı kayıt tutmuyor: liste sekme kapanana kadar bellekte) | false (yazılamadı; bellek de eski listeye döner, aynı kişi her denemede çoğalmaz) */
  function kisiYaz(L) {
    var V = depo(), eski;
    if (!V) return Promise.resolve(false);
    eski = V.al(KAYIT, undefined);
    return V.koy(KAYIT, L.length ? { v: 1, kisiler: L } : undefined).then(function (t) {
      if (t) return true;
      if (V.kalici === false) return 'gecici';
      return V.koy(KAYIT, eski).then(function () { return false; }, function () { return false; });
    });
  }
  /* sira: "Geri al" kişiyi eski yerine koyar (karttaki düğme listenin ilk kişisidir). Aynı ad ve numara ikinci kez eklenmez → 'var'. */
  function kisiEkle(et, tel, sira) {
    var L = kisiler(), k = temizKisi({ et: String(et || ''), tel: String(tel || '') });
    if (!k) return Promise.resolve(false);
    if (L.some(function (x) { return x.tel === k.tel && katla(x.et) === katla(k.et); })) return Promise.resolve('var');
    if (L.length >= EN_COK) return Promise.resolve(false);
    if (sira >= 0 && sira < L.length) L.splice(sira, 0, k); else L.push(k);
    return kisiYaz(L);
  }
  /* Kişinin listedeki yeri (ad ve numara birlikte) → 0, 1, 2 | -1. Ekrandaki sıra güvenilir değildir: çift dokunuş ya da başka bir sekme listeyi değiştirmiş olabilir. */
  function kisiSira(k) { var t = temizKisi(k), L = kisiler(), i; for (i = 0; t && i < L.length; i++) if (L[i].tel === t.tel && katla(L[i].et) === katla(t.et)) return i; return -1; }
  /* Sıra numarasıyla değil kişinin kendisiyle siler; listede yoksa hiçbir şey silinmez → 'yok'. */
  function kisiSil(k) { var L = kisiler(), i = kisiSira(k); if (i < 0) return Promise.resolve('yok'); L.splice(i, 1); return kisiYaz(L); }
  /* "Teyzem" → "Teyzeme yaz" (yönelme eki ünlü uyumuyla); harfle bitmeyen ya da ünlüsüz yazıda ek konmaz. */
  function kisiyeYaz(et) {
    var s = String(et || '').trim(), u = s.match(/[aeıioöuüAEIİOÖUÜâîû]/g), h = s.charAt(s.length - 1);
    if (!u || !/[a-zçğıöşüâîûA-ZÇĞİÖŞÜ]/.test(h)) return '“' + s + '”: yaz';
    return s + (/[aeıioöuüAEIİOÖUÜâîû]/.test(h) ? 'y' : '') + ('aıouAIOUâû'.indexOf(u[u.length - 1]) >= 0 ? 'a' : 'e') + ' yaz';
  }

  /* ---------- hazır mesaj paneli: mesajı kişi kendi gönderir ----------
     o: {kisi|null, metin, sonra: metin|null, uyari: metin|null (düğmelerin üstünde: aramalar ve mesajlar geçmişte kalır), geri: fn|null, acildi: fn|null} → eleman. Hiçbir şey kaydedilmez; düzenlenen metin pencereyle birlikte yok olur.
     Mesajın gidip gitmediği bilinmez: panel hiçbir düğmeden sonra kapanmaz, öbür yollar ekranda kalır. "Hemen görmeyebilir" cümlesi (sonra) yalnız mesaj ya da paylaşım ekranı açılınca, koşullu yazılır. */
  function yazPaneli(o) {
    var kisi = o.kisi || null, pc = pcMi(), uid = 'dk' + Math.floor(Math.random() * 1e6);
    var kutu = el('textarea', { class: 'girdi', id: uid, rows: 3, maxlength: 160 });
    kutu.value = String(o.metin || '').slice(0, 160);
    var bilgi = el('p', { class: 'dk-bilgi', role: 'status' });
    function metin() { return String(kutu.value || '').trim().slice(0, 160); }
    function acildi() { bilgi.textContent = o.sonra || ''; if (o.acildi) { try { o.acildi(); } catch (e) { /* yok say */ } } }
    var L = [], sms = null;
    if (kisi && kisi.tel) {
      L.push(el('a', { class: 'dugme ana', href: 'tel:' + kisi.tel }, M.yaz.ara));
      if (!pc) {
        sms = el('a', { class: 'dugme ikinci', href: 'sms:' + kisi.tel }, M.yaz.mesaj);
        var smsYaz = function () { sms.setAttribute('href', 'sms:' + kisi.tel + (iosMi() ? '&' : '?') + 'body=' + encodeURIComponent(metin())); };
        smsYaz(); kutu.addEventListener('input', smsYaz);
        sms.addEventListener('click', function () { smsYaz(); acildi(); });
        L.push(sms);
      }
    }
    if (!pc && navigator.share) {
      L.push(dugme(kisi ? M.yaz.paylas : M.yaz.gonder, kisi && kisi.tel ? 'ikinci' : 'ana', function () {
        try { var s = navigator.share({ text: metin() }); if (s && s.then) s.then(acildi, function () { /* vazgeçti */ }); else acildi(); } catch (e) { bilgi.textContent = M.yaz.kopyalanamadi; }
      }));
    }
    L.push(dugme(M.yaz.kopyala, L.length ? 'ikinci' : 'ana', function () {
      var s = null;
      try { s = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(metin()) : null; } catch (e) { s = null; }
      if (!s) { bilgi.textContent = M.yaz.kopyalanamadi; try { kutu.focus(); kutu.select(); } catch (e) { /* yok say */ } return; }
      s.then(function () { bilgi.textContent = M.yaz.kopyalandi; }, function () { bilgi.textContent = M.yaz.kopyalanamadi; });
    }));
    return el('div', { class: 'dk-adim' },
      el('h3', { class: 'dk-adim-baslik', tabindex: '-1' }, kisi ? kisi.et : M.yaz.baslik),
      kisi && kisi.tel ? el('p', { class: 'dk-tel' }, 'Telefonu: ' + kisi.tel) : null,
      el('label', { class: 'alan-etiket', for: uid }, M.yaz.etiket), kutu,
      o.uyari ? el('p', { class: 'dk-uyari' }, o.uyari) : null,
      el('div', { class: 'dk-ana' }, L),
      bilgi,
      el('p', { class: 'dk-not' }, M.yaz.not),
      o.geri ? el('div', { class: 'dk-yan' }, dugme(M.yaz.geri, 'sade', o.geri)) : null);
  }

  /* Numara ve adres satırları. Kart kapalıyken sonuç başka yere yazılıyorsa orada da aynı cümleler kullanılır. */
  function ekMetin(kod, ek, siz) {
    var L = [], e = /^(eposta|kopya|kopya-yok)$/.test(kod);
    if (ek.numara) L.push(e ? (siz ? M.numaraEpostaSiz : M.numaraEposta) : siz ? M.numaraSiz : M.numara);
    if (ek.numaraKaldi && kod !== 'hata' && kod !== 'gidiyor') L.push(siz ? M.numaraKaldiSiz : M.numaraKaldi);
    if (ek.adresCikti) L.push(e ? (siz ? M.adresEpostaSiz : M.adresEposta) : siz ? M.adresSiz : ek.adresCikti === 'kucuk' ? M.adres : M.adresYas);
    if (ek.adresHatali && !e) L.push(siz ? M.adresHataliSiz : M.adresHatali);
    return L;
  }

  /* ---------- kart ---------- */
  function ac(o) {
    o = o || {};
    var kap = o.kap;
    if (!kap || !kap.appendChild) return null;
    var siz = !!o.siz, kademe = o.kademe === 'zarar' ? 'zarar' : o.kademe === 'acik' ? 'acik' : 'genis';
    var surum = siz ? 'D' : kademe === 'zarar' ? 'B' : kademe === 'acik' ? 'A' : 'C';
    var yetiskin = !!o.yetiskin, pano = o.yer === 'pano';
    /* Vuran kartı: zarar kademesinde yazan kişi de zarar görüyordur, orada kart değişmez. */
    var vuran = !!o.vuran && kademe !== 'zarar', evde = surum === 'C' && !vuran && !!o.yakin;
    var K = siz ? [] : kisiler();
    var uid = 'dkb' + Math.floor(Math.random() * 1e6), acikMi = true, teslim = null;
    var baslik = el('h2', { class: 'dk-baslik', id: uid, tabindex: '-1' }, vuran && surum === 'C' ? M.V.baslik : evde ? M.C.baslikYakin : M[surum].baslik);
    var ust = el('div', { class: 'dk-ust' }), ana = el('div', { class: 'dk-ana' }), yan = el('div', { class: 'dk-yan' }), adim = el('div', { class: 'dk-adim-kap', hidden: '' });
    var alt = el('div', { class: 'dk-alt' });
    /* Sonuç satırı ve ek satırlar (numara, gizlilik) aynı canlı bölgededir: ekran okuyucu ikisini birlikte okur. */
    var durumSatir = el('p', { class: 'dk-durum' }), ekSatir = el('div', { class: 'dk-ek' }), canli = el('div', { class: 'dk-canli', role: 'status', tabindex: '-1' }, durumSatir, ekSatir);
    var yeniden = dugme(M.dugme.yeniden, 'ikinci', function () { if (o.yenidenDene) o.yenidenDene(); });
    yeniden.hidden = true;
    /* Gönderilemeyen yazı ekranda dururken telefonu başkası eline alabilir: silme düğmesi kartın üstündedir, formda aramak gerekmez. */
    var silD = dugme(M.dugme.sil, 'sade', function () { if (o.yaziSil) o.yaziSil(); });
    silD.hidden = true;
    var sonraMetin = kademe === 'zarar' ? (o.acikDa ? M.yaz.sonraEkran : M.yaz.sonraZarar) : evde ? M.yaz.sonraEkran : M.yaz.sonra, sonraSatir = el('p', { hidden: '' }, sonraMetin), mesajAcildi = false;
    var kapatD = dugme(M.dugme.kapat, 'sade', function () { kapat(); });
    var hazir = kademe === 'genis' ? (evde || vuran ? M.hazir.ekran : M.hazir.hafif) : kademe === 'zarar' ? (o.acikDa ? M.hazir.zararAcik : M.hazir.zarar) : M.hazir.agir;
    /* Yazıda ev, aile ya da kayıtlı kişinin adı geçiyorsa kişi öne çıkmaz; kime yazacağını listeden kendisi seçer. */
    var one = K.length && !o.yakin ? K[0] : null, gecmis = M.B.gecmis;

    function p(m) { return el('p', null, m); }
    function anaGoster(goster) { ust.hidden = !goster; ana.hidden = !goster; yan.hidden = !goster; adim.hidden = goster; }
    function adimAc(icerik) {
      while (adim.firstChild) adim.removeChild(adim.firstChild);
      adim.appendChild(icerik); anaGoster(false); sonraSatir.hidden = true;
      var h = adim.querySelector('h3'); if (h) { try { h.focus(); } catch (e) { /* yok say */ } }
    }
    function adimKapat() { anaGoster(true); sonraSatir.hidden = !mesajAcildi; try { baslik.focus(); } catch (e) { /* yok say */ } }
    function yazAc(kisi) { adimAc(yazPaneli({ kisi: kisi, metin: hazir, sonra: sonraMetin, uyari: surum === 'B' || evde ? gecmis : null, geri: adimKapat, acildi: function () { mesajAcildi = true; } })); }
    /* Kime yazılacağını kişi seçer: kayıtlı kişiler ad sırasıyla, hiçbiri öne çıkmadan; sonda "Başka biri". Seçilecek kimse yoksa boş bir soru sorulmaz. */
    function secAc(L) {
      if (!L.length) { yazAc(null); return; }
      adimAc(el('div', { class: 'dk-adim' },
        el('h3', { class: 'dk-adim-baslik', tabindex: '-1' }, M.yaz.secBaslik),
        el('div', { class: 'dk-ana' },
          L.map(function (k) { return dugme(k.et, 'ikinci', function () { yazAc(k); }); }),
          dugme(M.yaz.baskaBiri, 'ikinci', function () { yazAc(null); })),
        el('div', { class: 'dk-yan' }, dugme(M.yaz.geri, 'sade', adimKapat))));
    }
    function zorDugme() { return o.zorGunler ? dugme(M.dugme.zor, 'sade', function () { var f = o.zorGunler; kapat(true); f(); }) : null; }
    function yanEkle(x) { if (x) yan.appendChild(x); }
    function pTel(once, no, sonra) { return el('p', null, once, el('a', { href: 'tel:' + no, class: 'dk-tel-bag' }, no), sonra); }     // sakin kartta 112 ve 183 düğme değil, cümle içinde bağlantı
    function p112(once, sonra) { return pTel(once, '112', sonra); }
    function rehberDugme(sinif) { return o.rehber ? dugme(M.dugme.rehber, sinif, function () { var f = o.rehber; kapat(true); f(); }) : null; }
    function kisiDugme(sinif) { return one ? dugme(kisiyeYaz(one.et), sinif, function () { yazAc(one); }) : dugme(M.dugme.kisi, sinif, function () { secAc(K); }); }

    if (surum === 'A') {
      ust.appendChild(p(M.A.c1)); ust.appendChild(p(yetiskin ? M.A.c2y : M.A.c2)); ust.appendChild(p(yetiskin ? M.A.arkadasY : M.A.arkadas));
      ana.appendChild(telDugme('112', M.dugme.d112, 'ana'));
      ana.appendChild(kisiDugme('ikinci'));
      if (ACIK_KARTTA_183) ana.appendChild(el('p', { class: 'dk-not' }, yetiskin ? M.A.s183y : M.A.s183));
      if (one) yanEkle(dugme(M.dugme.baska, 'sade', function () { secAc(K.slice(1)); }));
      if (ACIK_KARTTA_183) yanEkle(telDugme('183', M.dugme.d183, 'sade'));
      yanEkle(zorDugme()); yanEkle(kapatD);
      if (vuran) alt.appendChild(p(yetiskin ? M.V.c2y : M.V.c2));
    } else if (surum === 'B') {
      ust.appendChild(p(M.B.c1)); ust.appendChild(p(o.acikDa ? M.B.c2acik : M.B.c2)); ust.appendChild(p(yetiskin ? M.B.c3y : M.B.c3));
      ust.appendChild(p(gecmis));     // düğmelerin hemen üstünde: telefonu denetlenen çocuk aramadan ÖNCE okusun
      ana.appendChild(o.acikDa ? telDugme('112', M.dugme.d112, 'ana') : telDugme('183', M.dugme.d183, 'ana'));
      ana.appendChild(o.acikDa ? telDugme('183', M.dugme.d183, 'ikinci') : telDugme('112', M.dugme.d112, 'ikinci'));
      ana.appendChild(dugme(M.dugme.birine, 'ikinci', function () { secAc(K); }));
      yanEkle(kapatD);
      alt.appendChild(p(yetiskin ? M.B.arkadasY : M.B.arkadas));
    } else if (surum === 'C' && vuran) {
      ust.appendChild(p112(M.V.c1a, M.V.c1b)); ust.appendChild(p(yetiskin ? M.V.c2y : M.V.c2));
      ana.appendChild(kisiDugme('ana'));
      ana.appendChild(el('p', { class: 'dk-not' }, yetiskin ? M.A.s183y : M.A.s183));
      if (one) yanEkle(dugme(M.dugme.baska, 'sade', function () { secAc(K.slice(1)); }));
      yanEkle(zorDugme()); yanEkle(kapatD);
    } else if (surum === 'C') {
      if (evde) ust.appendChild(pTel(M.C.yakinA, '183', M.C.yakinB));
      ust.appendChild(p(M.C.c1));
      ust.appendChild(p112(M.C.c2a, M.C.c2b));
      ana.appendChild(kisiDugme('ana'));
      if (one) yanEkle(dugme(M.dugme.baska, 'sade', function () { secAc(K.slice(1)); }));
      yanEkle(zorDugme()); yanEkle(kapatD);
    } else {
      if (vuran) {
        /* Tehlikenin kaynağı yazan kişinin kendisi olabilir: "yalnız bırakmayın" bu kartta hiç geçmez. */
        ust.appendChild(p(M.V.siz1)); ust.appendChild(p(kademe === 'acik' ? M.V.siz2acik : M.V.siz2)); ust.appendChild(p(M.V.siz3));
        ana.appendChild(telDugme('112', M.dugme.d112, 'ana')); ana.appendChild(telDugme('183', M.dugme.d183, 'ikinci'));
        yanEkle(rehberDugme('sade'));
      } else if (kademe === 'genis') {
        ust.appendChild(p(M.D.c2)); ust.appendChild(p112(M.D.genisA, M.D.genisB)); ust.appendChild(p(M.D.c3));
        ana.appendChild(rehberDugme('ana') || telDugme('112', M.dugme.d112, 'ikinci'));      // öğretmende ve tanıtımda rehber yok: 112 ikincil düğme olarak durur
      } else if (kademe === 'zarar') {
        ust.appendChild(p(o.acikDa ? M.D.c1ikisi : M.D.c1zarar)); ust.appendChild(p(M.D.c2zarar)); ust.appendChild(p(o.acikDa ? M.D.c3ikisi : M.D.c3)); ust.appendChild(p(M.D.gecmis));
        ana.appendChild(telDugme('112', M.dugme.d112, 'ana')); ana.appendChild(telDugme('183', M.dugme.d183, 'ikinci'));
        yanEkle(rehberDugme('sade'));
      } else {
        ust.appendChild(p(M.D.c1)); ust.appendChild(p(M.D.c2)); ust.appendChild(p(M.D.c3));
        ana.appendChild(telDugme('112', M.dugme.d112, 'ana'));
        yanEkle(rehberDugme('sade'));
      }
      yanEkle(kapatD);
    }
    alt.appendChild(p(siz ? M.aramaSiz : M.arama));
    if (!siz) alt.appendChild(sonraSatir);
    alt.appendChild(canli);
    alt.appendChild(el('div', { class: 'dk-yan' }, yeniden, silD));
    alt.appendChild(p(siz ? M.sonSiz : o.zorGunler ? M.sonZor : M.son));

    var kart = el('section', { class: 'kart sakin dk-kart', role: 'group', 'aria-labelledby': uid }, baslik, ust, ana, yan, adim, alt);

    /* Form silinmez, yalnız kartın arkasında gizlenir: kart açıkken ekranda formun hiçbir cümlesi ("velin" dahil), ön izleme ve "Başka yolla gönder" görünmez. */
    var arka = [];
    [].forEach.call(kap.children, function (c) { if (c.id === 'cmSerit') return;      // bildirim şeridi pencerenin içine taşınmış olabilir: kart açıkken de sonra da görünür kalır
      arka.push([c, !!c.hidden]); c.hidden = true; if (c.classList) c.classList.add('dk-arka'); });
    kap.appendChild(kart);
    function escTut(ev) { if (!acikMi) return; ev.preventDefault(); if (ev.stopImmediatePropagation) ev.stopImmediatePropagation(); kapat(); }
    function perdeTut(ev) { if (acikMi && ev.target === kap && ev.stopImmediatePropagation) ev.stopImmediatePropagation(); }
    try { kap.addEventListener('cancel', escTut, true); kap.addEventListener('click', perdeTut, true); } catch (e) { /* yok say */ }
    try { baslik.focus(); } catch (e) { /* yok say */ }

    function kapat(sessiz) {
      if (!acikMi) return;
      acikMi = false;
      try { kap.removeEventListener('cancel', escTut, true); kap.removeEventListener('click', perdeTut, true); } catch (e) { /* yok say */ }
      if (kart.parentNode) kart.parentNode.removeChild(kart);
      arka.forEach(function (a) { a[0].hidden = a[1]; if (a[0].classList) a[0].classList.remove('dk-arka'); });
      if (o.kapandi) { try { o.kapandi(teslim, sessiz === true); } catch (e) { /* yok say */ } }
    }
    /* kod: 'gidiyor' | 'ulasti' | 'pano-saklandi' | 'pano-saklanmadi' | 'pano-inceleme' | 'pano-yayinda' | 'pano-bilinmiyor' | 'hata' | 'eposta' (e-posta uygulaması açıldı) | 'kopya' | 'kopya-yok' | 'silindi' (gönderilemeyen yazı silindi)
       ek: {adres: cevap adresi (gönderildiyse), kutu: isimsiz cevap kutusu bu mesaj için açıldı (cevapkutusu.js), numara: metinden numara çıkarıldı, numaraKaldi: numara metinde duruyor (18+, veli, öğretmen),
            adresCikti: 'kucuk'|'belirsiz', adresHatali: cevap adresi eksik yazıldığı için gönderilmedi, kilitli: bu cihazdan yeniden göndermek işe yaramaz, kaldir: kaldırma isteği adresi} */
    function durum(kod, ek) {
      ek = ek || {};
      var D = M.durum, m = '', gitti = false;
      teslim = kod;
      if (kod === 'gidiyor') m = D.gidiyor;
      else if (kod === 'ulasti') { gitti = true; m = ek.adres ? (siz ? D.ulastiAdresSiz : D.ulastiAdres).join(ek.adres) : siz ? D.ulastiSiz : ek.kutu ? D.ulastiKutu : D.ulasti; }
      else if (kod === 'pano-saklandi') { gitti = true; m = D.panoSaklandi; }
      else if (kod === 'pano-inceleme') { gitti = true; m = D.panoInceleme; }
      else if (kod === 'pano-yayinda') { gitti = true; m = D.panoYayinda; }
      else if (kod === 'pano-saklanmadi') m = D.panoSaklanmadi;
      else if (kod === 'pano-bilinmiyor') m = D.panoBilinmiyor;
      else if (kod === 'silindi') m = siz ? D.silindiSiz : D.silindi;
      else if (kod === 'eposta') m = siz ? D.epostaSiz : D.eposta;
      else if (kod === 'kopya') m = siz ? D.kopyaSiz : D.kopya;
      else if (kod === 'kopya-yok') m = siz ? D.kopyaYokSiz : D.kopyaYok;
      else m = siz ? D.hataSiz : pano ? D.hataPano : D.hata;
      durumSatir.textContent = m;
      var gizle = (kod !== 'hata' && kod !== 'pano-bilinmiyor') || !o.yenidenDene || !!ek.kilitli;
      if (gizle && !yeniden.hidden && document.activeElement === yeniden) { try { canli.focus(); } catch (e) { /* yok say */ } }     // gizlenen düğme odağı yutmasın
      yeniden.hidden = gizle;
      var silGizle = !/^(hata|pano-bilinmiyor|eposta|kopya|kopya-yok)$/.test(kod) || !o.yaziSil;      // e-posta ve kopyalama yolunda da yazı ekranda kalır: silinebilsin
      if (silGizle && !silD.hidden && document.activeElement === silD) { try { canli.focus(); } catch (e) { /* yok say */ } }
      silD.hidden = silGizle;
      while (ekSatir.firstChild) ekSatir.removeChild(ekSatir.firstChild);
      if (kod === 'silindi') return;
      if (siz) { if (kod !== 'gidiyor' && kod !== 'hata') ekMetin(kod, ek, true).forEach(function (x) { ekSatir.appendChild(p(x)); }); return; }
      if (kod === 'pano-yayinda' && ek.kaldir) {
        ekSatir.appendChild(p(M.kaldir.join(ek.kaldir)));
        ekSatir.appendChild(el('div', { class: 'dk-yan' }, el('a', { class: 'dugme sade', href: 'mailto:' + ek.kaldir + '?subject=' + encodeURIComponent('Soru panosu: gönderimi kaldırın') }, M.kaldirDugme)));
      }
      if (kod === 'pano-saklanmadi') ekSatir.appendChild(p(M.gizliYok));
      else if (gitti && kod !== 'pano-yayinda') ekSatir.appendChild(p(yetiskin ? (ek.adres ? M.gizliAdresY : M.gizliY) : surum === 'B' ? (ek.adres ? M.gizliZararAdres : M.gizliZarar) : ek.adres ? M.gizliAdres : M.gizli));
      if (gitti && kod !== 'pano-yayinda') ekSatir.appendChild(p(ek.adres || ek.numaraKaldi ? M.istisnaIletisim : M.istisna));
      ekMetin(kod, ek).forEach(function (x) { ekSatir.appendChild(p(x)); });
    }
    return { durum: durum, acik: function () { return acikMi; }, kapat: kapat, eleman: kart, teslim: function () { return teslim; } };
  }

  CM.destekKart = {
    bak: bak, cikar: cikar, yakinGecer: yakinGecer, ekMetin: ekMetin, ac: ac, yazPaneli: yazPaneli,
    kisiler: kisiler, kisiEkle: kisiEkle, kisiSira: kisiSira, kisiSil: kisiSil, kisiyeYaz: kisiyeYaz, kisiVar: function () { return !!depo(); },
    M: M, ANLATIM: ANLATIM, S183_SEN: S183_SEN, S183_SIZ: S183_SIZ, KAYIT: KAYIT, EN_COK: EN_COK, ET_EN: ET_EN
  };
})();
