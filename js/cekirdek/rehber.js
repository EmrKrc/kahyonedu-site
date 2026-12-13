/* Kahyon Çalışma Masası · ekran rehberi (12.12 görsel dil).
   Ekran başlığının yanındaki "?" düğmesi bu tablodan okur (CM.ui.yardim; kabuk.js ekranı çizerken ekler).
   Anahtar = ekran kodu (CM.ekran.kaydet kod). Üç satır: ne (Bu ekran ne işe yarar?) · neden (Neden burada?) · baglanti (Buradaki bağlantılar neden var? — bağlantı yoksa yazılmaz).
   Kural: kısa, "sen" dili, ünlem ve kişi adı yok. Yeni ekran eklenince buraya da bir kayıt eklenir; kayıt yoksa "?" görünmez. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  CM.rehber = {
    EKRAN: {
      bugun: {
        ne: 'Bugün ne çalışacağını, ne kadar çalıştığını ve neyin yaklaştığını tek bakışta gösterir.',
        neden: 'Her gün aynı yerden başlayabilmen için. Karar vermekle uğraşmadan öneriyle başlarsın.',
        baglanti: 'Kartlardaki düğmeler seni ilgili ekrana götürür. Hiçbiri bir yere kayıt göndermez.'
      },
      sinavhaftasi: {
        ne: 'Sınava yakın günlerde belge, eşya ve uyku hazırlığını listelerle takip etmeni sağlar.',
        neden: 'Sınav sabahı aklında tutacağın şey azalsın, acele etmeden çıkabil.',
        baglanti: 'Resmî kılavuz bağlantısı kuralların asıl kaynağıdır ve yeni sekmede açılır. Geçerli olan her zaman kılavuzdur.'
      },
      destek: {
        ne: 'Çalışmak içinden gelmeyen günlerde küçük bir başlangıç, hafif gün ya da dinlenme seçeneği sunar.',
        neden: 'Zor günler olur. Bırakmak yerine hedefi küçültmek seni yolda tutar.',
        baglanti: 'Davet düğmesi, arkadaşına gönderebileceğin düz bir metin hazırlar. Göndermek senin elinde.'
      },
      ayarlar: {
        ne: 'Profilini, görünümü, yedeğini ve gizlilik seçeneklerini buradan yönetirsin. İstersen “Başka cihazımda devam et” ile kayıtlarını kilitli olarak başka cihazına da taşırsın.',
        neden: 'Masa senin cihazında çalışır; ayarların da yalnız bu cihazda durur.',
        baglanti: 'Veli ve öğretmen bağlantıları ayrı sayfalara götürür. Onlar senin kayıtlarına bu yolla erişemez.'
      },
      konu: {
        ne: 'Sınavının konularını ders ders gösterir; bitirdiğini işaretlersin.',
        neden: 'Neyi çalıştığını ve sırada ne olduğunu aklında tutmak zorunda kalmazsın.',
        baglanti: 'Resmî kaynak bağlantıları kurumun kendi sitesini yeni sekmede açar.'
      },
      test: {
        ne: 'Çözdüğün testlerin doğru, yanlış ve boş sayısını tutar; yanlış defterin de burada.',
        neden: 'Netini ve hangi konuya dönmen gerektiğini kendi kayıtlarından görürsün.',
        baglanti: 'Düğmeler yalnız masanın içindeki ekranlara götürür.'
      },
      deneme: {
        ne: 'Deneme sonuçlarını ders ders girersin; netin ve gidişin çizilir.',
        neden: 'Tek bir sonuca değil, kendi gidişine sakin bakabilmen için.',
        baglanti: 'Hedef bağlantısı, grafikte hedef çizgisini görmen için Hedef ekranını açar.'
      },
      plan: {
        ne: 'Hangi gün hangi derse ne kadar çalışacağını bir kez kurarsın.',
        neden: 'Bugün ekranı sıradaki dersi bu plandan okur; her gün yeniden karar vermezsin.',
        baglanti: 'Düğmeler yalnız masanın içindeki ekranlara götürür.'
      },
      karne: {
        ne: 'Haftanın çalışma süresini, çözdüğün soruyu ve gelecek haftaya tek öneriyi gösterir.',
        neden: 'Haftaya bir kez, sakin bir gözle bakman için. Kimseyle kıyas yok.',
        baglanti: 'Paylaş düğmesi yalnız sayılardan oluşan bir metin hazırlar; göndermek senin elinde.'
      },
      mektup: {
        ne: 'Kendine ya da ailene, ileride açılacak mektuplar yazarsın.',
        neden: 'Sınav sabahı ya da zor bir günde okuyacağın birkaç satır iyi gelir.'
      },
      rozet: {
        ne: 'İyi çalışma alışkanlıkların için kazandığın rozetleri gösterir.',
        neden: 'Küçük adımların görünür olsun diye. Puan ve sıralama yok.',
        baglanti: 'Rozet altındaki düğme, o rozeti kazanacağın ekrana götürür.'
      },
      disders: {
        ne: 'Özel ders, kurs ve etüt saatlerini, hocaya soracaklarını ve ders ödevlerini tutar.',
        neden: 'Plan o saatleri boş bırakır; ders günü ve ödevin Bugün ekranına düşer.',
        baglanti: 'Düğmeler yalnız masanın içindeki ekranlara götürür.'
      },
      kaynak: {
        ne: 'Çalıştığın soru bankası ve kitapların ilerlemesini tutar.',
        neden: 'Hangi kitabın neresinde kaldığını aklında tutmak zorunda kalmazsın.',
        baglanti: 'Resmî kaynak bağlantıları kurumun kendi sitesini yeni sekmede açar.'
      },
      odak: {
        ne: 'Tam ekran sayaçla, dikkatin dağılmadan çalışırsın.',
        neden: 'Süre tutulunca başlamak kolaylaşır; bitince süre kendiliğinden yazılır.'
      },
      kagit: {
        ne: 'Haftalık planını tek sayfa kâğıda basar, kâğıttaki işaretleri masaya yazarsın.',
        neden: 'Ekrana bakmadan çalışmak isteyenler için plan duvarda da durur.'
      },
      notlar: {
        ne: 'Formül, karıştırdığın şey ya da soracağın soru için kısa notlar tutarsın.',
        neden: 'Aradığın not tek yerde olur; ders ders süzebilirsin.'
      },
      takvim: {
        ne: 'Başvuru, sınav ve sonuç tarihlerini kendi tarihlerinle aynı sırada gösterir.',
        neden: 'Hiçbir başvuru gününü kaçırmaman için.',
        baglanti: 'Resmî takvim bağlantısı tarihlerin asıl kaynağıdır ve yeni sekmede açılır.'
      },
      sonra: {
        ne: 'Sınav bitince bakacağın yerleri tek kartta toplar.',
        neden: 'Sonuç, tercih ve başvuru için nereye bakacağını aramazsın.',
        baglanti: 'Kılavuz bağlantısı kurumun kendi sitesini açar; kuralı kılavuz belirler.'
      },
      tekrar: {
        ne: 'Çalıştığın konuları unutmadan önce yeniden önüne getirir.',
        neden: 'Araya zaman koyarak tekrar etmek bilgiyi kalıcı yapar.',
        baglanti: 'Düğmeler yalnız masanın içindeki ekranlara götürür.'
      },
      analiz: {
        ne: 'Test kayıtlarından hangi konuya bakman gerektiğini çıkarır.',
        neden: 'Vaktini en çok işe yarayacak konuya vermen için. Kıyas ve sıralama yok.',
        baglanti: 'Düğmeler ilgili konunun test ya da tekrar ekranını açar.'
      },
      hedef: {
        ne: 'Her test için hedef netini yazar, şu anki durumunla yan yana görürsün.',
        neden: 'Hedefin sayıyla durunca haftalık adımın belli olur.',
        baglanti: 'Kılavuz bağlantısı puanın nasıl hesaplandığının resmî kaynağıdır.'
      },
      odev: {
        ne: 'Öğretmeninin gönderdiği ek çalışmaları toplar; bitirdiğini işaretlersin.',
        neden: 'Ek çalışmaların dağılmasın, son günü gözünün önünde olsun.',
        baglanti: 'Özet düğmesi Paylaş ekranını açar; göndermek senin elinde.'
      },
      cikmis: {
        ne: 'Kısa alıştırma sorularını ipucu merdiveniyle kendin çözersin.',
        neden: 'İpucu cevabı söylemez, yön gösterir; soruyu çözen sen olursun.',
        baglanti: 'Resmî bağlantılar çıkmış soruların asıl sayfasını yeni sekmede açar.'
      },
      guclu: {
        ne: 'Kayıtlarından çıkan güçlü yanlarını ve ilgi alanlarını gösterir.',
        neden: 'Neyi iyi yaptığını görmek yola devam etmeyi kolaylaştırır. Kıyas yok.',
        baglanti: 'Paylaş düğmeleri özet hazırlar; göndermek senin elinde.'
      }
    }
  };
})();
