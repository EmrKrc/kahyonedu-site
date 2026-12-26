/* Kahyon Çalışma Masası · "Bugün nasıl bir gün?" (Bugün ekranı kartı; 19.12'de "Bugün ne kadar vaktin var?" kartıyla birleşti).
   Üstte günün türü (Rahat · Normal · Yoğun · Dinlenme; kurallar destek.js · gunTuru). Altta vakit seçimi (15 / 30 / 45 / 60 / 90 dk); o süreye sığan öneri çıkar. Öncelik: sırası gelen tekrarlar → Bugün senin dersin → (45 dk ve üstünde) kısa test.
   Vakit seçimi yeni kayıt yazmaz; yalnız ekranda durur. Çalışan yetişkin adaylar için de, çocuklar için de aynı kural. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih;
  var SECENEKLER = [15, 30, 45, 60, 90], TEKRAR_DK = 5, TEST_DK = 10;
  var TURLER = [['rahat', 'Rahat'], ['normal', 'Normal'], ['yogun', 'Yoğun'], ['dinlenme', 'Dinlenme']];
  var secili = null;

  function turCumle(tur, hedef, ozel, n) {
    if (ozel) return 'Bugünlük hedefin ' + T.dkYaz(ozel) + '. Bir gün türü seçersen bu hedef kalkar.';
    if (tur === 'dinlenme') return 'Bugün ders önerilmez, hedef beklenmez. Haftalık düzenin bozulmaz.';
    var ek = n > 0 ? ' En çok ' + n + '\u00a0tekrar öne çıkar.' : '';
    if (tur === 'rahat') return 'Hedefin bugünlük ' + T.dkYaz(hedef) + '.' + ek + ' Çalıştığın gün yine sayılır.';
    if (tur === 'yogun') return 'Hedefin bugünlük ' + T.dkYaz(hedef) + '.' + ek + ' Molalarını atlama.';
    return 'Hedefin ' + T.dkYaz(hedef) + '.' + ek;
  }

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
    var kap = el('section', { class: 'kart b-vakit', 'aria-label': 'Bugün nasıl bir gün?' }, ui.baslik('gunes', 'Bugün nasıl bir gün?'));
    var D = CM.destek && CM.destek.gunTuru && CM.destek.gunTuruKoy ? CM.destek : null;
    if (D) {
      var bugun = T.bugun(), tur = D.gunTuru(bugun), ozel = D.ozelHedef(bugun), gh = (V.al('profil', {}) || {}).gunlukHedefDk;
      if (CM.sinav && CM.sinav.dinlenmeMi(bugun) === 'hafta') { kap.appendChild(el('p', 'Bugün haftalık dinlenme günün. Ders önerilmez, hedef beklenmez.')); return kap; }
      kap.appendChild(ui.cipSecim({
        etiket: 'Günün türü', secili: ozel ? null : tur, secenekler: TURLER,
        degisti: function (v) {
          if (!v) return;
          D.gunTuruKoy(v).then(function () {
            CM.ekran.yenile();
            var o = document.querySelector('#ekranKap .b-vakit .cip[aria-pressed="true"]');
            if (o) { try { o.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
          });
        }
      }));
      kap.appendChild(el('p', { class: 'ikincil', 'aria-live': 'polite' }, turCumle(tur, D.gunHedefi(bugun, gh >= 15 ? gh : 120), ozel, tekrar && tekrar.sinir)));
      if (!ozel && D.vardiyaRahat && D.vardiyaRahat(bugun)) kap.appendChild(el('p', { class: 'ikincil' }, 'Gece vardiyası çıkışı: bugün Rahat önerildi. İstersen değiştir.'));
      if (tur === 'dinlenme') return kap;
      kap.appendChild(el('h3', 'Ne kadar vaktin var?'));
    }
    var sonuc = el('div', { class: 'yigin sik', 'aria-live': 'polite' });
    var cip = ui.cipSecim({ etiket: 'Bugünkü vaktin', secenekler: SECENEKLER.map(function (m) { return { deger: m, ad: m <= 90 ? m + '\u00a0dk' : T.dkYaz(m) }; }), secili: secili, bosOlabilir: true, degisti: function (v) { secili = v; ciz(); } });
    function ciz() {
      while (sonuc.firstChild) sonuc.removeChild(sonuc.firstChild);
      if (!secili) { sonuc.appendChild(el('p', { class: 'ikincil' }, 'Vaktini seç; sana o süreye sığan tek bir yol önerelim. Az bir süre de hiç yoktan iyidir.')); return; }
      var P = plan(secili, liste.length, !!ders), ul = el('ul', { class: 'vk-liste' });
      P.forEach(function (x) {
        var ad, alt = null, eylem = null;
        if (x.tur === 'tekrar') {
          ad = x.adet + '\u00a0konu tekrarı';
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

  /* "Kaldığın yerden devam" kartı (tek seferde çizilir); düğmelerin işi toparla.js'te. Koşul: dinlenme hariç en az 2 gün kayıtsız, ara başına bir kez. */
  var tpSoz = null;
  function tpYukle() {
    if (CM.toparla.sec) return Promise.resolve();
    return tpSoz || (tpSoz = new Promise(function (coz, ret) {
      var b = document.createElement('script');
      b.src = CM.KOK + 'js/ogrenci/toparla.js'; b.onload = coz; b.onerror = function () { tpSoz = null; ret(); };
      document.head.appendChild(b);
    }));
  }
  function tpIs(ad, a, b) {
    return function () { tpYukle().then(function () { CM.toparla[ad](a, b); }, function () { ui.bildir('Şu an yapılamadı. Yeniden dene.', { tur: 'uyari' }); }); };
  }
  function toparlaDurum() {
    var S = CM.sinav, bugun = T.bugun(), k = (V.al('destek', {}) || {}).toparla, G = V.al('gunler', {}) || {}, son = null, n = 0, i = 0, d;
    if (!CM.takip || !S || !S.hazir || !(V.al('profil', {}) || {}).kurulum) return null;
    if (k && k.tarih === bugun && k.secim && !k.geri) return k.secim !== 'normal' || (k.tasinan && k.tasinan.length) ? { ozet: k } : null;
    if (V.al('sayac', null) || S.dinlenmeMi(bugun)) return null;
    Object.keys(G).forEach(function (x) { if (x <= bugun && G[x] && G[x].dk > 0 && (!son || x > son)) son = x; });
    if (!son || son === bugun || (k && k.son === son)) return null;
    for (d = T.ekle(son, 1); d < bugun && i < 400; d = T.ekle(d, 1), i++) if (!S.dinlenmeMi(d)) n++;
    return n >= 2 ? { son: son } : null;
  }
  function toparlaKart() {
    var u = null, n = 0, k, t, dk;
    try { u = toparlaDurum(); } catch (e) { u = null; }
    if (!u) return null;
    tpYukle().catch(function () { });
    var ust = ui.baslik('filiz', 'Kaldığın yerden devam'), oz = { class: 'kart sakin b-toparla', 'aria-label': 'Kaldığın yerden devam' };
    if (u.ozet) {
      k = u.ozet; t = Array.isArray(k.tasinan) ? k.tasinan.length : 0; dk = k.secim === '10' ? 10 : k.secim === '25' ? 25 : 0;
      return el('section', oz, ust,
        el('p', (dk ? 'Bugün ' + dk + '\u00a0dakika.' : 'Bugün normal gün.') + (t ? ' ' + (k.bugunde || 0) + '\u00a0tekrar bugünde, ' + t + '\u00a0tekrar önümüzdeki günlere yayıldı.' : '')),
        el('div', { class: 'dugmeler' },
          ui.dugme('Ne değişti?', { tur: 'ikinci', sinif: 'kucuk', tikla: tpIs('neDegisti', k) }),
          ui.dugme('Geri al', { tur: 'sade', sinif: 'kucuk', tikla: tpIs('geri') })));
    }
    try { n = CM.takip.tekrarBugun().toplam; } catch (e) { n = 0; }
    try { n += CM.takip.yanlisBugun().toplam; } catch (e) { n += 0; }
    return el('section', oz,
      el('div', { class: 'kart-ust' }, ust, el('button', { type: 'button', class: 'dugme sade simgeli', 'aria-label': 'Bu kartı kapat', onclick: tpIs('kapat', u) }, ui.simge('carpi'))),
      el('p', 'Bugün ne kadar olsun?'),
      n > 3 ? el('p', { class: 'ikincil' }, 'Sırada ' + n + '\u00a0tekrar birikmiş. Bugüne en çok 3 tanesi kalır; gerisi önümüzdeki günlere yayılır. Hiçbir kayıt silinmez.') : null,
      el('div', { class: 'dugmeler' }, [['10 dakika', '10'], ['25 dakika', '25'], ['Normal gün', 'normal']].map(function (x) { return ui.dugme(x[0], { tur: 'ikinci', tikla: tpIs('sec', x[1], u) }); })));
  }
  CM.toparla = CM.toparla || {};
  CM.toparla.kart = toparlaKart; CM.toparla.durum = toparlaDurum;

  CM.vakit = { kart: kart, plan: plan, turCumle: turCumle };
})();
