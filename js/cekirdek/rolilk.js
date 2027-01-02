/* js/cekirdek/rolilk.js · VELİ VE ÖĞRETMENDE İLK KURULUM (1.1). Öğrencinin ilk kurulumuyla (ilkgun.js) aynı kalıp: üstte adım çubuğu ve “Şimdilik geç”, altta Geri / Devam.
   CM.rolIlk.dene({rol, gerek, adimlar, kaydet, sonra}) → true: açıldı
     gerek(): hiç kayıt yoksa true. Kaydı olan kişiye (eski kullanıcı, başka cihazından gelen) HİÇ sorulmaz.
     adimlar: en çok 3 işlev; her biri (t) → {baslik, oge:[…], denetle() → false ise geçilmez}. t: kişinin yazdıkları; Geri'ye basınca durur.
     kaydet(t) → Promise: yazılan varsa kaydeder; “Şimdilik geç”te de yazılmış olan saklanır, boş bırakılan için kayıt açılmaz.
   Bir kez çıkar: geçilirse bu cihazda yeniden açılmaz (görünüm seçimi: localStorage cm2_acikkart → <rol>.kur; yedeğe ve eşitlemeye girmez). Her şey sonradan kendi ekranından tamamlanır. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {}, ui = CM.ui, el = ui && ui.el, acik = false;
  if (!ui) return;
  function oku() { var o = null; try { o = JSON.parse(window.localStorage.getItem('cm2_acikkart') || '{}'); } catch (e) { o = null; } return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
  function goruldu(rol, yaz) {
    var o = oku();
    if (!o[rol] || typeof o[rol] !== 'object' || Array.isArray(o[rol])) o[rol] = {};
    if (!yaz) return o[rol].kur === 1;
    o[rol].kur = 1; try { window.localStorage.setItem('cm2_acikkart', JSON.stringify(o)); } catch (e) { /* saklanamazsa yalnız bu açılışta geçerlidir */ }
    return true;
  }
  function ac(o) {
    var t = {}, adim = 0, simdiki = null, bitiyor = false, birak = null;
    acik = true;
    var govde = el('div', { class: 'rehber-govde' }), noktalar = el('div', { class: 'rehber-adim', 'aria-hidden': 'true' }), sayac = el('span', { class: 'ikincil' });
    var geri = ui.dugme('Geri', { tur: 'ikinci', tikla: function () { git(adim - 1); } });
    var ileri = ui.dugme('Devam', { tur: 'ana', tikla: function () {
      if (simdiki.denetle && simdiki.denetle() === false) return;
      if (adim === o.adimlar.length - 1) bitir(); else git(adim + 1);
    } });
    var gec = ui.dugme('Şimdilik geç', { tur: 'sade', tikla: bitir });
    var kok = el('div', { class: 'rehber', role: 'region', 'aria-label': 'İlk kurulum' },
      el('div', { class: 'rehber-ust' }, el('div', { class: 'sira' }, noktalar, sayac), gec), govde, el('div', { class: 'rehber-alt' }, geri, ileri));
    function git(n) {
      adim = Math.max(0, Math.min(o.adimlar.length - 1, n));
      ui.bosalt(govde); ui.bosalt(noktalar);
      o.adimlar.forEach(function (_, i) { noktalar.appendChild(el('i', { class: i <= adim ? 'gecti' : null })); });
      sayac.textContent = (adim + 1) + ' / ' + o.adimlar.length;
      simdiki = o.adimlar[adim](t);
      var bas = el('h2', { tabindex: '-1' }, simdiki.baslik);
      govde.appendChild(bas);
      simdiki.oge.forEach(function (x) { if (x) govde.appendChild(x); });
      geri.hidden = adim === 0; ileri.textContent = adim === o.adimlar.length - 1 ? 'Masamı aç' : 'Devam'; gec.hidden = adim === o.adimlar.length - 1;
      window.scrollTo(0, 0);
      try { bas.focus({ preventScroll: true }); } catch (e) { /* yok say */ }
    }
    function bitir() {
      if (bitiyor) return; bitiyor = true;
      Promise.resolve(o.kaydet(t)).then(null, function (e) { console.error(e); }).then(function () {
        goruldu(o.rol, true); kapat();
        o.sonra(t);
        window.scrollTo(0, 0);
        var b = document.getElementById('ekranBaslik'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      });
    }
    function kapat() { acik = false; if (birak) birak(); document.body.classList.remove('rehberde'); if (kok.parentNode) kok.parentNode.removeChild(kok); }
    /* Kayıtlar bu arada geldiyse (başka cihazdan, yedekten) kurulum gereksizdir: kendiliğinden kapanır, yazılan hiçbir şey kaydedilmez. */
    birak = CM.veri.dinle(function () { if (acik && !bitiyor && !o.gerek()) { goruldu(o.rol, true); kapat(); o.sonra(t); } });
    document.body.classList.add('rehberde');
    document.body.appendChild(kok);
    git(0);
  }
  CM.rolIlk = {
    acikMi: function () { return acik; },
    dene: function (o) {
      if (acik || goruldu(o.rol) || !/^(#\/?)?$/.test(window.location.hash || '') || !CM.veri.kalici || !o.gerek()) return false;
      /* Tanıtım sayfası açıksa arkasında açılmaz: kişi “Veli masası / Öğretmen masası”na basınca başlar. */
      if (document.body.classList.contains('ks-acik')) {
        var g = new MutationObserver(function () { if (document.body.classList.contains('ks-acik')) return; g.disconnect(); setTimeout(function () { CM.rolIlk.dene(o); }, 0); });
        g.observe(document.body, { attributes: true, attributeFilter: ['class'] });
        return false;
      }
      if (ui.pencereAcik()) return false;
      ac(o); return true;
    },
    /* Adım 1'in altındaki satır: kaydı başka cihazda ya da yedek dosyasında olan kişi kurulumla uğraşmaz. */
    varMi: function (yedek) {
      return el('div', { class: 'kart sakin ri-var' }, el('p', el('b', 'Kayıtlarınız başka bir cihazınızda mı?'), ' Hepsi buraya gelir; yeniden yazmazsınız.'),
        el('div', { class: 'dugmeler' }, CM.rolCihaz ? ui.dugme('Başka cihazımda var', { tur: 'ikinci', simge: 'telefon', tikla: function () { CM.rolCihaz.getir(); } }) : null,
          yedek ? ui.dugme('Yedekten geri yükle', { tur: 'sade', simge: 'yukle', tikla: yedek }) : null));
    }
  };
})();
