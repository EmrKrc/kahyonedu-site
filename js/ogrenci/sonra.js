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
      kap.appendChild(ui.kart(null, ui.davet({ simge: 'hedef', metin: 'Önce sınavını seç; sonuç ve tercih adımları burada toplanır.', eylem: { ad: 'Sınavını seç', tur: 'ana', tikla: function () { CM.ekran.git('ayarlar', 'profil'); } } })));
      return;
    }
    var satirlar = [], son = sonucTarihi(P), kpss = pr.indexOf('kpss') === 0;
    if (son && CM.ekran.var('takvim')) satirlar.push(ui.satir({ simge: 'takvim', baslik: 'Sonuç tarihi: ' + T.trTarih(son.sonuc, { yil: true, gun: true }), alt: String(son.ad).replace(/\s+\d+\.\s*Oturum.*$/, '') + ' · planlanan tarih; resmî duyuruyu izle', tikla: function () { CM.ekran.git('takvim'); } }));
    else if (CM.ekran.var('takvim')) satirlar.push(ui.satir({ simge: 'takvim', baslik: 'Sınav takvimi', alt: 'Sonuç tarihi açıklandıysa burada yazar', tikla: function () { CM.ekran.git('takvim'); } }));
    if (kpss && CM.ekran.var('ilan')) {
      satirlar.push(ui.satir({ simge: 'ilan', baslik: 'Kamu ilanları', alt: 'Kurumların kendi ilanları; şartlarına göre ayrılır', tikla: function () { CM.ekran.git('ilan'); } }));
      satirlar.push(ui.satir({ simge: 'kisi', baslik: 'İlan profilim', alt: 'Öğrenim, puan ve il tercihin; yalnız senin cihazlarında durur', tikla: function () { CM.ekran.git('ilan', 'profil'); } }));
    }
    var kil = P.kaynaklar && typeof P.kaynaklar.kilavuz === 'string' && /^https:\/\//.test(P.kaynaklar.kilavuz) ? P.kaynaklar.kilavuz : null;
    var kart = el('section', { class: 'kart', 'aria-label': 'Sınavdan sonra' },
      ui.baslik('bayrak', (P.kisaAd || P.ad) + ' bitince bakacağın yerler'),
      el('div', { class: 'liste' }, satirlar));
    var resmi = ui.kutu('resmi', 'Kuralı kılavuz belirler',
      kil ? el('p', el('a', { href: kil, target: '_blank', rel: 'noopener noreferrer' }, 'Resmî kılavuzu aç', el('span', { class: 'gizli' }, ' (yeni sekmede açılır)'))) : el('p', 'Tarihleri resmî duyurudan takip et.'),
      { nedenAd: 'Ayrıntı', neden: kpss ? 'Tercih ve yerleştirme kuralları kılavuzda ve ÖSYM duyurularında yazar. Merkezî yerleştirme kamu ilanları listesinde yoktur; Kamu ilanları ekranındaki “ÖSYM merkezî yerleştirme” bölümüne bak.' : 'Başvuru, tercih ve yerleştirme kuralları kılavuzda yazar. Tarihler açıklanınca resmî duyurudan takip et.' });
    kap.appendChild(el('div', { class: 'tk-kap' }, el('div', { class: 'tk-iki' }, kart, resmi)));
  }

  CM.ekran.kaydet({ kod: 'sonra', ad: 'Sınavdan sonra', simge: 'bayrak', sira: 128, grup: 'daha', ciz: ciz });
})();
