/* Kahyon Çalışma Masası · veli sayfası için kılavuz bağlantısı (içerik: veri/kilavuz.json, motor: js/cekirdek/kilavuz.js; "siz" dili).
   Kılavuz bu sayfada bir pencere olarak açılır; "Göster" pencereyi kapatır, doğru ekrana götürür ve adım çubuğunu bırakır. Kayıt tutmaz. */
(function () {
  'use strict';
  var CM = window.CM, K = CM.kilavuz;
  if (!K) return;
  var HASH = { veli: '#/', veliayar: '#/ayarlar', veliornek: '#/ornek' };
  function orada(ekran) {
    var h = HASH[ekran], simdi = window.location.hash || '';
    return !h || (h === '#/' ? (simdi === '' || simdi === '#' || simdi === '#/') : simdi === h);
  }
  K.kur({
    kime: 'veli', siz: true, kok: '../',
    git: function (ekran) { if (!orada(ekran)) window.location.hash = HASH[ekran]; },
    hazir: function (ekran) { return orada(ekran); },
    ac: function (o) { K.pencereAc(o); },
    ekranAdres: function () { return '#'; }
  });
})();
