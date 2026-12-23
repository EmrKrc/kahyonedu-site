/* Masadayım · veli · öğretmen sorusu (23.12): #tanis=<kod> ile gelen TEK soru ve 6 rakamlık yanıt. Hiçbir şey kaydetmez, hiçbir yere göndermez.
   veli.js'ten önce yüklenir: kod adresten hemen silinir (geçmişte kalmasın), soru sayfa hazır olunca açılır. Ekran kilitliyken de açılabilir: masadaki hiçbir kaydı göstermez. */
(function () {
  'use strict';
  var CM = window.CM, TN = CM && CM.tanisma, bekleyen = null, hazir = false;
  if (!TN || !TN.soruCoz) return;
  function al() {
    var m = /^#tanis=([A-Za-z0-9._-]{1,600})/.exec(window.location.hash);
    if (!m) return;
    try { window.history.replaceState(null, '', window.location.pathname + window.location.search + '#/'); } catch (e) { window.location.hash = '#/'; }
    bekleyen = m[1];
    if (hazir) ac();
  }
  function ac() {
    var ui = CM.ui, el = ui.el, kod = bekleyen, s; bekleyen = null;
    if (!kod) return;
    s = TN.soruCoz(kod);
    if (s.hata) { ui.pencere({ baslik: 'Bu soru açılamadı', icerik: el('p', s.hata), eylemler: [{ ad: 'Tamam', tur: 'ana' }] }); return; }
    TN.sor({ kart: s.kart, siz: true, son: 'Tanıyorum' }).then(function (y) {
      if (!y) return;
      return TN.yanitKodu(s.r, s.kart, y).then(function (k) {
        ui.pencere({ baslik: 'Çocuğunuza bu 6 rakamı söyleyin', icerik: [
          el('p', { class: 'tn-rakam', 'aria-label': k.split('').join(' ') }, k.slice(0, 3) + ' ' + k.slice(3)),
          el('p', y === 'hayir' ? 'Rakamları yazınca bu kişi eklenmez. Çocuğunuza onu nereden tanıdığını sorun.' : 'Rakamları yazınca ' + s.kart.ad + ' onun öğretmen listesine eklenir.'),
          el('p', { class: 'ikincil' }, 'Bu sayfa yanıtınızı saklamaz ve bize göndermez.')
        ], eylemler: [{ ad: 'Tamam', tur: 'ana' }] });
      });
    }).catch(function () { ui.bildir('Yanıt kodu hazırlanamadı. Sayfayı yenileyip yeniden deneyin.', { tur: 'uyari' }); });
  }
  function basla() { if (hazir) return; hazir = true; ac(); }
  al();
  window.addEventListener('hashchange', al);
  if (CM.olay) CM.olay.dinle('acilis-bitti', function () { setTimeout(basla, 50); });
  setTimeout(basla, 4000);
})();
