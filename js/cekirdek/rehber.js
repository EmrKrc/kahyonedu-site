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
      }
    }
  };
})();
