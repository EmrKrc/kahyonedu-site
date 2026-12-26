/* Masadayım · öğretmen · "Kartım" (23.12): ad ve dersten karekod. Öğrenci bu karekodu Masadayım'ın içinden okutur.
   Kayıt: ogr_ek['.ayar'].kart = {id, ad, ders}; hiçbir yere gönderilmez. Kart her gösterimde o günün tarihiyle üretilir. Karekod kimlik kanıtı DEĞİLDİR ve öyle anlatılmaz.
   ekran(kap, {al, yaz, ornek}): al() → kart | undefined · yaz(kart) → Promise<bool> */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, TN = CM.tanisma, V = CM.veri;
  if (!TN) return;
  function gecerli(k) { return k && typeof k === 'object' && TN.kartYaz(k) ? k : null; }
  function dersAd(kod) { var d = TN.DERSLER.filter(function (x) { return x.kod === kod; })[0]; return d ? d.ad : ''; }
  function form(kap, d, eski, bitti) {
    var ad = ui.girdi({ en: 30, deger: eski ? eski.ad : '', yer: 'ör. Ayşe S.', autocomplete: 'off' });
    var ders = ui.secim({ bosAd: 'Dersinizi seçin', secenekler: TN.DERSLER.map(function (x) { return [x.kod, x.ad]; }), secili: eski ? eski.ders : '' });
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    kap.appendChild(el('section', { class: 'kart' }, ui.baslik('kisi', eski ? 'Kart bilgileriniz' : 'Kartınızı hazırlayın'),
      el('p', 'Öğrenciniz karekodunuzu bir kez okutur; sonra özetini size gönderirken adınızı hazır görür.'),
      ui.alan('Adınız ve soyadınız', ad, { ipucu: 'Soyadınızı kısaltabilirsiniz.' }), ui.alan('Dersiniz', ders), hata,
      el('div', { class: 'dugmeler' }, ui.dugme(eski ? 'Kaydet' : 'Kartımı hazırla', { tur: 'ana', tikla: function () {
        if (!ad.value.trim()) { hata.textContent = 'Adınızı ve soyadınızı yazın.'; ad.focus(); return; }
        var a = TN.kartAd(ad.value);
        if (!a.tamam) { hata.textContent = a.ileti; ad.focus(); return; }
        if (!ders.value) { hata.textContent = 'Dersinizi seçin.'; ders.focus(); return; }
        d.yaz({ id: eski ? eski.id : V.kimlik(), ad: a.ad, ders: ders.value }).then(function (t) { if (t !== false) bitti(); });
      } }), eski ? ui.dugme('Vazgeç', { tur: 'sade', tikla: bitti }) : null),
      el('p', { class: 'ikincil' }, 'Adınız ve dersiniz yalnız bu cihazda durur; karekodu okutan öğrenci görür.')));
  }
  function ekran(kap, d) {
    var ic = el('div', { class: 'yigin' }); kap.appendChild(ic);
    function ciz(duzelt) {
      var k = gecerli(d.al()), kutu;
      ui.bosalt(ic);
      if (d.ornek) {
        kutu = el('div', { class: 'tn-kod' }); kutu.innerHTML = CM.qr.svg('https://kahyonmasa.com.tr/ogretmen/', { kenar: 3, boyut: 280, duzey: 'M', etiket: 'Örnek karekod' });
        ic.appendChild(el('section', { class: 'kart tn-yuz' }, el('p', { class: 'tn-ad' }, el('b', 'Örnek öğretmen'), el('span', 'Matematik')), kutu,
          el('p', 'Öğrenciniz masasında “Paylaş › Öğretmenimi ekle” ile okutur.'), el('p', { class: 'ikincil' }, 'Bu örnek karekod kimseyi eklemez. Kendi masanızda adınızı ve dersinizi yazınca sizinki çıkar.')));
        return;
      }
      if (!k || duzelt) { form(ic, d, k, function () { ciz(false); }); return; }
      kutu = el('div', { class: 'tn-kod' }); kutu.innerHTML = CM.qr.svg(TN.kartYaz(k), { kenar: 3, boyut: 280, duzey: 'M', etiket: 'Öğretmen kartı karekodu' });
      ic.appendChild(el('section', { class: 'kart tn-yuz' },
        el('p', { class: 'tn-ad' }, el('b', k.ad), el('span', dersAd(k.ders))), kutu,
        el('p', 'Öğrenciniz masasında “Paylaş › Öğretmenimi ekle” ile okutur.'),
        el('p', { class: 'ikincil' }, 'Karekod kim olduğunuzu kanıtlamaz; öğrencinizin velisi sizi tanıyor olmalı. Kartı yüz yüze gösterin, gruplara göndermeyin.'),
        el('div', { class: 'dugmeler' }, ui.dugme('Bilgileri değiştir', { tur: 'ikinci', simge: 'kalem', tikla: function () { ciz(true); } }))));
    }
    ciz(false);
  }
  CM.kartim = { ekran: ekran };
})();
