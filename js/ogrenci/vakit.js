/* Kahyon Çalışma Masası · "Bugün ne kadar vaktin var?" (Bugün ekranı kartı).
   Süre seçilir (15 / 30 / 45 / 60 / 90 dk); o süreye sığan öneri çıkar. Öncelik: sırası gelen tekrarlar → Bugün senin dersin → (45 dk ve üstünde) kısa test.
   Yeni kayıt ya da veri yazmaz; seçim yalnız ekranda durur. Çalışan yetişkin adaylar için de, çocuklar için de aynı kural. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih;
  var SECENEKLER = [15, 30, 45, 60, 90], TEKRAR_DK = 5, TEST_DK = 10;
  var secili = null;

  /* plan(dakika, tekrarSayisi, dersVar) → [{tur:'tekrar'|'ders'|'test', dk, adet?}]  (saf işlev) */
  function plan(dk, tekrarSayisi, dersVar) {
    var P = [], kalan = dk, n = Math.min(tekrarSayisi, Math.floor((dk * 0.5) / TEKRAR_DK));
    if (n > 0) { P.push({ tur: 'tekrar', dk: n * TEKRAR_DK, adet: n }); kalan -= n * TEKRAR_DK; }
    var test = dk >= 45 && dersVar && kalan - TEST_DK >= 15 ? TEST_DK : 0;
    if (dersVar && kalan - test > 0) P.push({ tur: 'ders', dk: kalan - test });
    if (test) P.push({ tur: 'test', dk: test });
    if (!dersVar && !P.length) P.push({ tur: 'ders', dk: dk });
    return P;
  }

  function kart() {
    if (!CM.takip || !CM.bugun || V.al('sayac', null)) return null;
    var tekrar = null, oneri = null;
    try { tekrar = CM.takip.tekrarBugun(); } catch (e) { tekrar = null; }
    try { oneri = CM.bugun.oneri(); } catch (e) { oneri = null; }
    var liste = tekrar && !tekrar.dinlenme ? tekrar.liste : [], ders = oneri && oneri.ders ? oneri.ders : null;
    var kap = el('section', { class: 'kart b-vakit', 'aria-label': 'Bugün ne kadar vaktin var?' }, el('h2', { class: 'kart-baslik' }, 'Bugün ne kadar vaktin var?'));
    var sonuc = el('div', { class: 'yigin sik', 'aria-live': 'polite' });
    var cip = ui.cipSecim({ etiket: 'Bugünkü vaktin', secenekler: SECENEKLER.map(function (m) { return { deger: m, ad: T.dkYaz(m) }; }), secili: secili, bosOlabilir: true, degisti: function (v) { secili = v; ciz(); } });
    function ciz() {
      while (sonuc.firstChild) sonuc.removeChild(sonuc.firstChild);
      if (!secili) { sonuc.appendChild(el('p', { class: 'ikincil' }, 'Vaktini seç; sana o süreye sığan tek bir yol önereyim. Az bir süre de hiç yoktan iyidir.')); return; }
      var P = plan(secili, liste.length, !!ders), ul = el('ul', { class: 'vk-liste' });
      P.forEach(function (x) {
        var ad, alt = null, eylem = null;
        if (x.tur === 'tekrar') {
          ad = x.adet + ' konu tekrarı';
          alt = liste.slice(0, x.adet).map(function (k) { return k.ad; }).join(' · ');
          eylem = ui.dugme('Tekrarlara git', { tur: 'sade', tikla: function () { CM.ekran.git('tekrar'); } });
        } else if (x.tur === 'ders') {
          ad = ders ? ders.ad + ' dersi' : 'Çalışacağın ders';
          alt = ders ? 'Bugün senin dersin' : 'Dersini kendin seç';
          eylem = ders && CM.bugun.sayacBaslat ? ui.dugme('Sayacı başlat', { tur: 'ikinci', simge: 'oynat', tikla: function () { CM.bugun.sayacBaslat(ders.kod, x.dk); } }) : null;
        } else {
          ad = 'Kısa test';
          alt = 'Yaklaşık 10 soru; sonucu Testler ekranına yaz';
          eylem = CM.ekran.var('test') ? ui.dugme('Testlere git', { tur: 'sade', tikla: function () { CM.ekran.git('test'); } }) : null;
        }
        ul.appendChild(el('li', el('div', el('b', T.dkYaz(x.dk) + ' · ' + ad), alt ? el('span', { class: 'ikincil vk-alt' }, alt) : null), eylem));
      });
      sonuc.appendChild(ul);
      if (secili <= 15) sonuc.appendChild(el('p', { class: 'ikincil' }, 'Yorgun bir gün de olsa bu kadarı seni masaya bağlar; devamı gelirse güzel.'));
    }
    kap.appendChild(cip); kap.appendChild(sonuc); ciz();
    return kap;
  }

  CM.vakit = { kart: kart, plan: plan };
})();
