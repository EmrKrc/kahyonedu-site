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
      }
    }
  };
})();
