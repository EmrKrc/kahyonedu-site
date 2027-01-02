/* Kahyon Çalışma Masası · ekran rehberi (12.12 görsel dil).
   Ekran başlığının yanındaki "?" düğmesi bu tablodan okur (CM.ui.yardim; kabuk.js ekranı çizerken ekler).
   "Masayı tanı" ekranı (js/ogrenci/tani.js) da kartlarını buradan kurar: tek kaynak.
   Anahtar = ekran kodu (CM.ekran.kaydet kod). Satırlar: ne (Bu ekran ne işe yarar?) · neden (Neden burada?) · nasil (Nasıl başlanır? — yalnız "Masayı tanı"da)
   · baglanti (Buradaki bağlantılar neden var? — bağlantı yoksa yazılmaz) · var (Burada bunlar da var: kolay görülmeyen özellikler, en çok dört kısa satır).
   Kural: her satır tek kısa cümle, "sen" dili (veli ve öğretmen sayfalarında "siz"), ünlem ve kişi adı yok.
   Yeni ekran eklenince buraya da bir kayıt eklenir; kayıt yoksa "?" görünmez. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  CM.rehber = {
    EKRAN: {
      bugun: {
        ne: 'Bugün ne çalışacağını, ne kadar çalıştığını ve neyin yaklaştığını tek bakışta gösterir.',
        neden: 'Her gün aynı yerden başlarsın; neye çalışacağına masa öneri verir.',
        nasil: 'Sayacı başlat ya da çalıştığın süreyi elle ekle.',
        baglanti: 'Kartlardaki düğmeler seni ilgili ekrana götürür. Hiçbiri bir yere kayıt göndermez.',
        var: ['“Son 7 gün”: her gün ne kadar çalıştığın.', 'Sınava 30 gün kala “Son 30 gün” kartı gelir; “Haftayı böl” bu haftan için yeni konu, tekrar ve deneme blokları önerir.', '“Geçmiş sen”: bir ay önceki hâlinle şimdiki hâlin.', 'Selam satırındaki hediye kutusu: Odam’ın için günün hediyesi.']
      },
      konu: {
        ne: 'Sınavının konularını ders ders gösterir; bitirdiğini işaretlersin.',
        neden: 'Neyi çalıştığını ve sırada ne olduğunu aklında tutmak zorunda kalmazsın.',
        nasil: 'Bir dersi aç, çalıştığın konuya dokun.',
        baglanti: 'Resmî kaynak bağlantıları kurumun kendi sitesini yeni sekmede açar.',
        var: ['“Bu konuyu zaten biliyorum”: bildiğin konu sıraya girmez.', 'Kendi konunu ekleyebilir, çalışmayacağını gizleyebilirsin.']
      },
      test: {
        ne: 'Çözdüğün testlerin doğru, yanlış ve boş sayısını tutar; yanlış defterin de burada.',
        neden: 'Netini ve hangi konuya dönmen gerektiğini kendi kayıtlarından görürsün.',
        nasil: 'Dersi seç, doğru, yanlış ve boş sayını yaz.',
        baglanti: 'Düğmeler yalnız masanın içindeki ekranlara götürür.'
      },
      deneme: {
        ne: 'Deneme sonuçlarını ders ders girersin; netin ve gidişin çizilir.',
        neden: 'Tek bir sonuca değil, kendi gidişine sakin bakabilmen için.',
        nasil: 'Denemeden sonra her testin doğru ve yanlışını gir.',
        baglanti: 'Hedef bağlantısı, grafikte hedef çizgisini görmen için Hedef ekranını açar.',
        var: ['“Denemeden önce: kısa hazırlık”: bir sonraki denemede deneyeceğin tek değişiklik.']
      },
      plan: {
        ne: 'Hangi gün hangi derse ne kadar çalışacağını bir kez kurarsın.',
        neden: 'Bugün ekranı sıradaki dersi bu plandan okur; her gün yeniden karar vermezsin.',
        nasil: 'Bir güne dokun, ders ve süre ekle.',
        baglanti: 'Düğmeler yalnız masanın içindeki ekranlara götürür.',
        var: ['“Planı uyarla”: geride kalınca haftanın kalanını yeniden dağıtır.', '“Vardiyalı çalışıyorum”: vardiyanı yaz, plan ona göre kurulsun.']
      },
      disders: {
        ne: 'Özel ders, kurs ve etüt saatlerini, hocaya soracaklarını ve ders ödevlerini tutar.',
        neden: 'Plan o saatleri boş bırakır; ders günü ve ödevin Bugün ekranına düşer.',
        nasil: 'Ders gününü ve saatini ekle.',
        baglanti: 'Düğmeler yalnız masanın içindeki ekranlara götürür.'
      },
      dersprogrami: {
        ne: 'Okulunun ya da dershanenin ders programını tutar: fotoğrafı ya da PDF\'i ve istersen günlere yazdığın dersler.',
        neden: 'Bugün ekranı o gün okulda hangi derslerin olduğunu, akşam da yarının derslerini gösterir.',
        nasil: 'Programının fotoğrafını çek ya da gruptaki fotoğrafı / PDF\'i seç.',
        baglanti: 'Fotoğraf yalnız senin cihazlarında durur; kimseyle paylaşılmaz.'
      },
      kaynak: {
        ne: 'Çalıştığın soru bankası ve kitapların ilerlemesini tutar.',
        neden: 'Hangi kitabın neresinde kaldığını aklında tutmak zorunda kalmazsın.',
        nasil: 'Kitabının adını ve kaç test olduğunu yaz.',
        baglanti: 'Resmî kaynak bağlantıları kurumun kendi sitesini yeni sekmede açar.',
        var: ['“İçindekiler olarak kaydet”: kitabın içindekilerini bir kez gir, hangi sayfada kaldığın belli olsun.']
      },
      canta: {
        ne: 'Yarın yolda bakacağın en çok 3 şeyi hazırlar; internetsiz açılır.',
        neden: 'Yolda “neye baksam” diye düşünmezsin.',
        nasil: 'Akşam seç, istersen kendi sesinle kısa bir özet kaydet; ses yalnız bu cihazda durur.',
        var: ['“Yanında olsun”: kendi ses ya da video dosyanı ekle, yolda internetsiz aç.']
      },
      karne: {
        ne: 'Haftanın çalışma süresini, çözdüğün soruyu ve gelecek haftaya tek öneriyi gösterir.',
        neden: 'Haftaya bir kez, sakin bir gözle bakman için. Kimseyle kıyas yok.',
        nasil: 'Hafta bitince aç; öneriyi oku.',
        baglanti: 'Paylaş düğmesi yalnız sayılardan oluşan bir metin hazırlar; göndermek senin elinde.',
        var: ['“30 ve 90 günlük gelişimin”: yalnız kendinle kıyas.']
      },
      odak: {
        ne: 'Tam ekran sayaçla, dikkatin dağılmadan çalışırsın.',
        neden: 'Süre tutulunca başlamak kolaylaşır; bitince süre kendiliğinden yazılır.',
        nasil: 'Süreyi seç, başlat; mola zamanı gelince haber verir.',
        var: ['Odam’daki radyo: yağmur, dalga ya da derin uğultu sesi; internet istemez.', 'Çalışırken 60 saniyelik mola: nefes, göz ya da esneme.', 'Sessiz kütüphane: kaç kişinin seninle çalıştığını görürsün; kimse kimseyi görmez.', 'Çalışma daveti: arkadaşına aynı saatte çalışmak için gönderebileceğin bir metin.']
      },
      kagit: {
        ne: 'Haftalık planını tek sayfa kâğıda basar, kâğıttaki işaretleri masaya yazarsın.',
        neden: 'Ekrana bakmadan çalışmak isteyenler için plan duvarda da durur.',
        nasil: 'Planını kur, sonra buradan yazdır.'
      },
      video: {
        ne: 'Ders videolarını ve oynatma listelerini tek yerde tutar; kaldığın dakikayı hatırlar.',
        neden: 'Video ararken dikkatin dağılmaz; kaldığın yerden devam edersin.',
        nasil: 'Videonun ya da listenin bağlantısını yapıştır.',
        baglanti: 'Videolar yalnız “Burada oynat” deyince YouTube’un çerezsiz oynatıcısında açılır.'
      },
      tekrar: {
        ne: 'Çalıştığın konuları unutmadan önce yeniden önüne getirir.',
        neden: 'Araya zaman koyarak tekrar etmek bilginin kalıcı olmasına yardım eder.',
        nasil: 'Konular ekranında bir konuyu çalıştım diye işaretle; sırası gelince burada çıkar.',
        baglanti: 'Düğmeler yalnız masanın içindeki ekranlara götürür.'
      },
      analiz: {
        ne: 'Test kayıtlarından hangi konuya bakman gerektiğini çıkarır.',
        neden: 'Vaktini en çok işe yarayacak konuya vermen için. Kıyas ve sıralama yok.',
        nasil: 'Birkaç test kaydı gir; analiz kendiliğinden dolar.',
        baglanti: 'Düğmeler ilgili konunun test ya da tekrar ekranını açar.',
        var: ['“Bu hafta neye bakmalı”: kayıtlarından çıkan en çok üç öneri ve nedeni.']
      },
      hedef: {
        ne: 'Her test için hedef netini yazar, şu anki durumunla yan yana görürsün.',
        neden: 'Hedefin sayıyla durunca haftalık adımın belli olur.',
        nasil: 'Her testin karşısına hedef netini yaz.',
        baglanti: 'Kılavuz bağlantısı puanın nasıl hesaplandığının resmî kaynağıdır.'
      },
      notlar: {
        ne: 'Formül, karıştırdığın şey ya da soracağın soru için kısa notlar tutarsın.',
        neden: 'Aradığın not tek yerde olur; ders ders süzebilirsin.',
        nasil: '“Not ekle”ye bas, kısa yaz.',
        var: ['Hazır kalıplar: formül, karıştırdığım, sorulacak.']
      },
      takvim: {
        ne: 'Başvuru, sınav ve sonuç tarihlerini kendi tarihlerinle aynı sırada gösterir.',
        neden: 'Hiçbir başvuru gününü kaçırmaman için.',
        nasil: 'Sınavını seçtiysen tarihler hazır; kendi tarihini de ekleyebilirsin.',
        baglanti: 'Resmî takvim bağlantısı tarihlerin asıl kaynağıdır ve yeni sekmede açılır.'
      },
      sinavhaftasi: {
        ne: 'Sınava yakın günlerde belge, eşya ve uyku hazırlığını listelerle takip etmeni sağlar.',
        neden: 'Sınav sabahı aklında tutacağın şey azalsın, acele etmeden çıkabilesin.',
        nasil: 'Sınava bir hafta kala aç, listeyi işaretle.',
        baglanti: 'Resmî kılavuz bağlantısı kuralların asıl kaynağıdır ve yeni sekmede açılır. Geçerli olan her zaman kılavuzdur.'
      },
      cikmis: {
        ne: 'Kısa alıştırma sorularını ipucu merdiveniyle kendin çözersin.',
        neden: 'İpucu cevabı söylemez, yön gösterir; soruyu çözen sen olursun.',
        nasil: 'Bir soru aç; takılırsan “Bir ipucu”ya bas.',
        baglanti: 'Resmî bağlantılar çıkmış soruların asıl sayfasını yeni sekmede açar.'
      },
      sonra: {
        ne: 'Sınav bitince bakacağın yerleri tek kartta toplar.',
        neden: 'Sonuç, tercih ve başvuru için nereye bakacağını aramazsın.',
        nasil: 'Sınavdan sonra aç; sıradaki adımı oku.',
        baglanti: 'Kılavuz bağlantısı kurumun kendi sitesini açar; kuralı kılavuz belirler.'
      },
      ilan: {
        ne: 'Açık kamu ilanlarını listeler; profiline göre “neden aday, neden değil” yazar.',
        neden: 'Son başvuru gününü kaçırmaman ve şartını bir bakışta görmen için.',
        nasil: 'Profilini gir ya da özgeçmiş metnini yapıştır; ilanlar sana göre ayrılır.',
        baglanti: '“Resmî ilanı aç” kurumun asıl ilanını yeni sekmede açar. Geçerli olan her zaman resmî ilandır.'
      },
      kadro: {
        ne: 'Merkezî atama tercih döneminde açılan kadroları gösterir; şartı sana uyanları ayırır.',
        neden: 'Uzun listede sana uyan kadroyu tek tek aramazsın.',
        nasil: 'Öğrenimini ve puanını bir kez gir; kadroları süz.',
        baglanti: 'Resmî bağlantılar kılavuzun asıl sayfasını yeni sekmede açar. Tercihi sen, kurumun kendi sisteminden yaparsın.',
        var: ['“Tercih taslağı”: beğendiğin kadroları sıraya koy, kodları tek seferde kopyala.']
      },
      odam: {
        ne: 'Çalıştıkça güzelleşen kendi odan: eşyaları sen seçer, sen yerleştirirsin.',
        neden: 'Küçük emeklerin göze görünsün diye. Yarış ve sıralama yok.',
        nasil: 'Odadaki bir eşyaya dokun; ne işe yaradığını söyler.',
        var: ['Radyoya dokun: yağmur, dalga ya da derin uğultu sesi çalar; internet istemez.']
      },
      paylas: {
        ne: 'Haftalık özetini velinle ya da öğretmeninle bağlantıyla paylaşırsın.',
        neden: 'Neyin gideceğini sen seçersin; kimse seni canlı izleyemez.',
        nasil: '“Velime” ya da “Öğretmenime” dokun, satırları seç.',
        baglanti: 'Bağlantıyı sen iletirsin: veline ailenin kullandığı yoldan, öğretmenine okulunun ya da kursunun resmî kanalından. Masa kimseye bir şey göndermez.'
      },
      odev: {
        ne: 'Öğretmeninin gönderdiği ek çalışmaları toplar; bitirdiğini işaretlersin.',
        neden: 'Ek çalışmaların dağılmasın, son günü gözünün önünde olsun.',
        nasil: 'Derste öğretmeninin gösterdiği karekodu okut; ne çalışacağını görür, istersen masana alırsın.',
        baglanti: 'Özet düğmesi Paylaş ekranını açar; göndermek senin elinde.'
      },
      mektup: {
        ne: 'Kendine ya da ailene, ileride açılacak mektuplar yazarsın.',
        neden: 'Sınav sabahı ya da zor bir günde okuyacağın birkaç satır iyi gelir.',
        nasil: 'Bir kart seç, birkaç satır yaz, açılacağı günü belirle.'
      },
      guclu: {
        ne: 'Kayıtlarından çıkan güçlü yanlarını ve ilgi alanlarını gösterir.',
        neden: 'Neyi iyi yaptığını görmek yola devam etmeyi kolaylaştırır. Kıyas yok.',
        nasil: 'Birkaç gün kayıt gir; güçlü yanların kendiliğinden görünür.',
        baglanti: 'Paylaş düğmeleri özet hazırlar; göndermek senin elinde.',
        var: ['“Gelecekteki bana not yaz”: bir ay sonra karşına çıkar.']
      },
      destek: {
        ne: 'Çalışmak içinden gelmeyen günlerde küçük bir başlangıç, rahat gün ya da dinlenme seçeneği sunar.',
        neden: 'Zor günler olur. Bırakmak yerine hedefi küçültmek seni yolda tutar.',
        nasil: 'Zor bir gün aç, “5 dakikayla başla”ya bas.',
        baglanti: 'Davet düğmesi, arkadaşına gönderebileceğin düz bir metin hazırlar. Göndermek senin elinde.',
        var: ['“Çalışma daveti hazırla”: arkadaşınla aynı saatte, herkes kendi masasında.', '“Bu haftanın hikâyesi”: her hafta kısa, yeni bir hikâye.', '“Bugün nasıldı?” ve “Kendine bakış”: haftan nasıl geçmiş, kendin gör.']
      },
      rozet: {
        ne: 'İyi çalışma alışkanlıkların için kazandığın rozetleri gösterir.',
        neden: 'Küçük adımların görünür olsun diye. Puan ve sıralama yok.',
        nasil: 'İlk kaydını gir; ilk rozetin gelir.',
        baglanti: 'Rozet altındaki düğme, o rozeti kazanacağın ekrana götürür.'
      },
      nasil: {
        ne: 'Masanın her özelliğini uzun uzun, adım adım anlatır.',
        neden: 'Bir şeyin tam nasıl çalıştığını merak edince bakacağın yer.',
        nasil: 'Merak ettiğin başlığı aç.'
      },
      tani: {
        ne: 'Masadaki her ekranın ne işe yaradığını tek cümleyle gösterir.',
        neden: 'Neyin nerede durduğunu aramadan bulman için.',
        nasil: 'Sınavını seç; sana en çok yarayan ekranlar öne gelir.',
        baglanti: 'Kartlardaki düğmeler o ekranı açar. Dış bağlantılar kartı, masanın hangi siteye neden bağlandığını yazar.'
      },
      kilavuz: {
        ne: 'Ne yapmak istediğini seçersin; masa adımları kısa kısa gösterir.',
        neden: 'Hangi ekranda ne yapılacağını aramak zorunda kalmazsın.',
        nasil: 'Bir iş seç; bir adımda “Göster”e bas, doğru düğme çerçevelenir.'
      },
      ayarlar: {
        ne: 'Profilini, görünümü, yedeğini ve gizlilik seçeneklerini buradan yönetirsin. İstersen “Cihazlarım” ile telefonunu, tabletini ve bilgisayarını bağlarsın.',
        neden: 'Masa senin cihazında çalışır; neyin açık, neyin kapalı olacağına buradan sen karar verirsin.',
        nasil: 'Sınavını, hedefini ve görünümü buradan değiştir.',
        baglanti: 'Veli ve öğretmen bağlantıları ayrı sayfalara götürür. Onlar senin kayıtlarına bu yolla erişemez.',
        var: ['“Yedeğimi denetle”: yedeğini yüklemeden içinde ne olduğunu gör.', '“Bildirim”: istersen telefonuna sakin bir hatırlatma; kapalı gelir.']
      },
      /* veli ve öğretmen sayfaları ("siz" dili) */
      veli: {
        ne: 'Çocuğunuzun paylaştığı haftalık özeti ve size ait küçük adımları, defteri ve takvimi bir arada tutar.',
        neden: 'Sormadan, sorgulamadan haberdar olmanız için. Canlı izleme yoktur.',
        baglanti: 'Özet, çocuğunuzun gönderdiği bağlantıyla gelir. Resmî bağlantılar kurumun kendi sitesini yeni sekmede açar.'
      },
      veliayar: {
        ne: 'Çocuk kartlarını, hitap adınızı, ekran kilidini, görünümü ve yedeğinizi buradan yönetirsiniz.',
        neden: CM.ROL_ESITLE ? 'Kayıtlar sizin cihazınızda durur; başka cihazınızı bağlamak, silmek ve yedeklemek sizin elinizde.' : 'Kayıtlar yalnız sizin cihazınızda durur; silmek de yedeklemek de sizin elinizde.'
      },
      ogretmen: {
        ne: 'Ders programınızı, ders defterinizi ve öğrencilerinizin paylaştığı özetleri bir arada tutar.',
        neden: 'Kimden haber olmadığını ve sınıfın hangi konuda zorlandığını tek bakışta görmeniz için.',
        baglanti: 'Özetler öğrencinin gönderdiği bağlantıyla gelir; ek çalışma bağlantısını siz paylaşırsınız. Sayfa kimseye bir şey göndermez.'
      }
    }
  };
})();
