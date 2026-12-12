/* Kahyon Çalışma Masası · "Sınavdan sonra" — var olan parçaları tek yerde toplar; yeni içerik üretmez.
   Toplananlar: sınav takvimindeki sonuç tarihi (Sınav takvimi ekranı), resmî kılavuz bağlantısı (veri/sinavlar.json "kaynaklar.kilavuz";
   tercih ve yerleştirme kuralları orada yazar), kamu ilanları ve ilan profili (yalnız KPSS ailesi; ÖSYM merkezî yerleştirme açıklaması İlanlar ekranındadır).
   Bu masada YKS/LGS için ayrı bir tercih ekranı yoktur; o sınavlar için yalnız tarih ve resmî kılavuz bağlantısı gösterilir. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri, S = CM.sinav, T = ui.tarih;

  function sonucTarihi(P) {
    var bugun = T.bugun(), L = (P && P.tarihler || []).filter(function (x) { return x && typeof x.sonuc === 'string' && x.sonuc >= bugun; })
      .sort(function (a, b) { return a.sonuc < b.sonuc ? -1 : 1; });
    return L[0] || null;
  }

  function ciz(kap) {
    var pr = (V.al('profil', {}) || {}).program || '', P = null;
    try { P = pr && S.hazir ? S.program(pr) : null; } catch (e) { P = null; }
    if (!P) {
      kap.appendChild(ui.kart(null, ui.bos({ simge: 'hedef', baslik: 'Önce sınavını seç', metin: 'Sınavını seçersen sonuç, tercih ya da başvuru adımları için nereye bakacağını burada toplarız.', eylem: { ad: 'Sınavını seç', tikla: function () { CM.ekran.git('ayarlar', 'profil'); } } })));
      return;
    }
    var satirlar = [], son = sonucTarihi(P), kpss = pr.indexOf('kpss') === 0;
    if (son && CM.ekran.var('takvim')) satirlar.push(ui.satir({ simge: 'takvim', baslik: 'Sonuç tarihi: ' + T.trTarih(son.sonuc, { yil: true, gun: true }), alt: son.ad + ' · planlanan tarih; resmî duyuruyu izle', tikla: function () { CM.ekran.git('takvim'); } }));
    else if (CM.ekran.var('takvim')) satirlar.push(ui.satir({ simge: 'takvim', baslik: 'Sınav takvimi', alt: 'Sonuç tarihi açıklandıysa burada yazar', tikla: function () { CM.ekran.git('takvim'); } }));
    if (kpss && CM.ekran.var('ilan')) {
      satirlar.push(ui.satir({ simge: 'ilan', baslik: 'Kamu ilanları', alt: 'Kurumların kendi ilanları; şartlarına göre ayrılır', tikla: function () { CM.ekran.git('ilan'); } }));
      satirlar.push(ui.satir({ simge: 'kisi', baslik: 'İlan profilim', alt: 'Öğrenim, puan ve il tercihin; yalnız bu cihazda durur', tikla: function () { CM.ekran.git('ilan', 'profil'); } }));
    }
    var kil = P.kaynaklar && typeof P.kaynaklar.kilavuz === 'string' && /^https:\/\//.test(P.kaynaklar.kilavuz) ? P.kaynaklar.kilavuz : null;
    kap.appendChild(el('p', { class: 'gu-giris' }, 'Sınav bittikten sonra bakacağın yerler tek kartta. Yeni bir şey eklemedik; var olan ekranlara kısa yollar.'));
    var kart = el('section', { class: 'kart', 'aria-label': 'Sınavdan sonra' },
      el('h2', { class: 'kart-baslik' }, 'Sınavdan sonra'),
      el('p', { class: 'ikincil' }, (P.kisaAd || P.ad) + ' için'),
      el('div', { class: 'liste' }, satirlar),
      kil ? el('p', el('a', { href: kil, target: '_blank', rel: 'noopener noreferrer' }, 'Resmî kılavuz', el('span', { class: 'gizli' }, ' (yeni sekmede açılır)')), el('span', { class: 'ikincil' }, ' · ' + (kpss ? 'Tercih ve yerleştirme kuralları kılavuzda ve ÖSYM duyurularında yazar.' : 'Başvuru, tercih ve yerleştirme kuralları kılavuzda yazar.'))) : null,
      kpss ? el('p', { class: 'ikincil' }, 'ÖSYM’nin merkezî yerleştirmesi (KPSS tercih dönemi) kamu ilanları listesinde yoktur; açıklaması Kamu ilanları ekranındaki “ÖSYM merkezî yerleştirme” bölümündedir.') : el('p', { class: 'ikincil' }, 'Tercih ve yerleştirme tarihleri açıklanınca resmî duyurudan takip et; kuralı her zaman kılavuz belirler.'));
    kap.appendChild(kart);
  }

  CM.ekran.kaydet({ kod: 'sonra', ad: 'Sınavdan sonra', simge: 'ilan', sira: 128, grup: 'daha', ciz: ciz });
})();
