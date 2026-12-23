/* Kahyon Çalışma Masası · veli sayfası için kılavuz bağlantısı (içerik: veri/kilavuz.json, motor: js/cekirdek/kilavuz.js; "siz" dili).
   Kılavuz bu sayfada bir pencere olarak açılır; "Göster" pencereyi kapatır, doğru ekrana götürür ve adım çubuğunu bırakır. Kayıt tutmaz. */
(function () {
  'use strict';
  var CM = window.CM, K = CM.kilavuz;
  if (!K) return;
  /* 24.12: çocuğun özetiyle ilgili işler artık “Çocuğum” bölümünde. */
  var HASH = { veli: '#/cocugum', veliayar: '#/ayarlar', veliornek: '#/ornek', velibugun: '#/', velikendim: '#/kendim', velidefter: '#/defterim', veliev: '#/ev', velitakvim: '#/takvim', velihafta: '#/haftam', velisessiz: '#/sessiz' };
  function orada(ekran) {
    var h = HASH[ekran], simdi = window.location.hash || '';
    return !h || simdi === h || (h === '#/ornek' && simdi.indexOf(h + '/') === 0);
  }
  K.kur({
    kime: 'veli', siz: true, kok: '../',
    git: function (ekran) { if (!orada(ekran)) window.location.hash = HASH[ekran]; },
    hazir: function (ekran) { return orada(ekran); },
    yok: function () { return /^#\/ornek(\/|$)/.test(window.location.hash || '') ? 'Bu adım örnekte yok; kendi masanızda yapılır.' : null; },
    ac: function (o) { K.pencereAc(o); },
    ekranAdres: function () { return '#'; }
  });
})();
