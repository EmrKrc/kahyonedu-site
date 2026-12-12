/* Kahyon Çalışma Masası · evdeki destek: "Bu hafta bana nasıl destek olabilirsin?" ve "Pazar 10 dakikası".
   Sunucu yok. Koleksiyonlar (yalnız cihazda):
     destekIstek = {hafta:'YYYY-AA-GG' (pazartesi), secim:[kod], not:'' }   — her hafta yeniden başlar
     pazar10     = {hafta:'YYYY-AA-GG', cevap:[a, b, c]}                   — her hafta yeniden başlar
   Hiçbiri kendiliğinden paylaşılmaz: veli özetine yalnız Paylaş ekranında "Bu hafta senden isteklerim" ve
   "Pazar 10 dakikası cevapların" satırları açıksa girer (CM.paylasim.ozetUret). Kıyas, puan ve sıralama yoktur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih;

  function hafta() { return T.haftaBasi(); }
  function destekKayit() { var d = V.al('destekIstek', {}) || {}; return d.hafta === hafta() ? d : { hafta: hafta(), secim: [], not: '' }; }
  function pazarKayit() { var d = V.al('pazar10', {}) || {}; return d.hafta === hafta() && Array.isArray(d.cevap) ? d : { hafta: hafta(), cevap: ['', '', ''] }; }
  function soru() { return (CM.paylasim && CM.paylasim.PAZAR_SORU) || ['Bu hafta neyi başardın?', 'Neyi zor buldun?', 'Gelecek hafta benden ne istersin?']; }
  function secenekler() { return (CM.paylasim && CM.paylasim.DESTEK) || []; }

  function destekVar() { var d = destekKayit(); return (d.secim && d.secim.length > 0) || !!String(d.not || '').trim(); }
  function pazarVar() { return pazarKayit().cevap.some(function (x) { return typeof x === 'string' && x.trim(); }); }

  /* ---------- "Bu hafta bana nasıl destek olabilirsin?" (Paylaş ekranı) ---------- */
  function destekKart() {
    var d = destekKayit(), L = secenekler();
    var secim = ui.cipSecim({ etiket: 'Bu hafta senden isteklerim', coklu: true, secili: (d.secim || []).slice(), secenekler: L.map(function (x) { return { deger: x.kod, ad: x.ad }; }) });
    var not = ui.metinAlani({ satir: 3, en: 120, deger: d.not || '', yer: 'İstersen kısa bir not yaz (en çok 120 karakter)' });
    var durum = el('p', { class: 'ikincil', role: 'status', 'aria-live': 'polite' });
    function kaydet() {
      var yeni = { hafta: hafta(), secim: secim.al(), not: not.value.trim().slice(0, 120) };
      return V.koy('destekIstek', yeni).then(function () {
        durum.textContent = yeni.secim.length || yeni.not ? 'Kaydedildi. Velinle paylaşmak için “Velime” akışında “Bu hafta senden isteklerim” satırını açman gerekir; açmazsan velin görmez.' : 'Boş olduğu için bir şey saklanmadı.';
      });
    }
    return el('section', { class: 'kart', 'aria-label': 'Bu hafta bana nasıl destek olabilirsin?' },
      el('h2', { class: 'kart-baslik' }, 'Bu hafta bana nasıl destek olabilirsin?'),
      el('p', 'Evdekilerden bu hafta ne istediğini seç. Bu yalnız bir rica; velin istersen görür, istemezsen görmez.'),
      ui.alan('Seçenekler', secim),
      ui.alan('Kısa not (isteğe bağlı)', not, { ipucu: 'Kaydettiğin şey bu cihazda durur ve yalnız sen paylaşırsan velinin sayfasında görünür. Her hafta yeniden seçersin.' }),
      el('div', { class: 'dugmeler' },
        ui.dugme('Kaydet', { tur: 'ana', simge: 'tik', tikla: kaydet }),
        ui.dugme('Temizle', { tur: 'sade', simge: 'cop', tikla: function () {
          V.koy('destekIstek', undefined).then(function () { secim.koy([]); not.value = ''; durum.textContent = 'Bu haftanın seçimleri silindi.'; });
        } })),
      durum,
      el('p', { class: 'ikincil' }, 'Velinin sayfasında bu kart “Öğrenciniz bu hafta şunu istiyor” başlığıyla görünür.'));
  }

  /* ---------- "Pazar 10 dakikası" (Bugün ekranı, yalnız Pazar) ---------- */
  function pazarMi() { return new Date().getDay() === 0; }
  function pazarKart() {
    if (!pazarMi()) return null;
    var k = pazarKayit(), S = soru();
    var alanlar = S.map(function (s, i) {
      var a = ui.metinAlani({ satir: 3, en: 300, deger: k.cevap[i] || '', yer: 'İstersen yaz; boş bırakabilirsin' });
      return { s: s, a: a };
    });
    var durum = el('p', { class: 'ikincil', role: 'status', 'aria-live': 'polite' });
    return el('section', { class: 'kart vurgu b-pazar', 'aria-label': 'Pazar 10 dakikası' },
      el('h2', { class: 'kart-baslik' }, 'Pazar 10 dakikası'),
      el('p', 'Haftayı kapatırken üç sakin soru. Doğru ya da yanlış cevap yok; puan da yok. Yalnız sana kalır.'),
      el('div', { class: 'yigin' }, alanlar.map(function (x) { return ui.alan(x.s, x.a); })),
      el('div', { class: 'dugmeler' },
        ui.dugme('Cevaplarımı kaydet', { tur: 'ana', simge: 'tik', tikla: function () {
          var cevap = alanlar.map(function (x) { return x.a.value.trim().slice(0, 300); });
          var bos = !cevap.some(Boolean);
          V.koy('pazar10', bos ? undefined : { hafta: hafta(), cevap: cevap }).then(function () {
            durum.textContent = bos ? 'Boş olduğu için bir şey saklanmadı.' : 'Kaydedildi. Cevapların bu cihazda duruyor; velin ancak sen paylaşırsan görür.';
          });
        } }),
        CM.ekran.var('paylas') ? ui.dugme('Velimle paylaş', { tur: 'ikinci', simge: 'paylas', tikla: function () { CM.ekran.git('paylas', 'veli'); } }) : null),
      durum,
      el('p', { class: 'ikincil' }, 'Velin de Pazar günü kendi sayfasında aynı üç soruyu görür. Cevapların, “Velime” özetinde “Pazar 10 dakikası cevapların” satırını açmazsan paylaşılmaz.'));
  }

  CM.aile = { destekKart: destekKart, pazarKart: pazarKart, destekVar: destekVar, pazarVar: pazarVar };
})();
