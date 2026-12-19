/* Kahyon Çalışma Masası · öğretmen sayfası için kılavuz bağlantısı (içerik: veri/kilavuz.json, motor: js/cekirdek/kilavuz.js; "siz" dili).
   Kılavuz bu sayfada bir pencere olarak açılır; "Göster" pencereyi kapatır, doğru ekrana götürür ve adım çubuğunu bırakır. Kayıt tutmaz.
   Sınıf içi sekmeler (param: bakis | genel | odev | arac) için kayıtlı ilk sınıf açılır; sınıf yoksa sınıf listesi açılır ve düğmenin adı yazılır. */
(function () {
  'use strict';
  var CM = window.CM, K = CM.kilavuz;
  if (!K) return;
  function ornekte() { return /^#\/ornek(\/|$)/.test(window.location.hash || ''); }
  function ilkSinif() {
    if (ornekte()) return 'orneksinif';
    var L = [];
    try { L = CM.veri.al('ogr_siniflar', []) || []; } catch (e) { L = []; }
    return L[0] && L[0].id ? L[0].id : null;
  }
  function hedefAdres(param) {
    var on = ornekte() ? '#/ornek' : '#', id = param ? ilkSinif() : null;
    return id ? on + '/s/' + id + (param === 'bakis' ? '' : '/' + param) : (ornekte() ? '#/ornek' : '#/');
  }
  K.kur({
    kime: 'ogretmen', siz: true, kok: '../',
    git: function (ekran, param) { var h = hedefAdres(param); if ((window.location.hash || '') !== h) window.location.hash = h; },
    hazir: function (ekran, param) { var simdi = window.location.hash || '', h = hedefAdres(param); return simdi === h || (h === '#/' && (simdi === '' || simdi === '#')); },
    ac: function (o) { K.pencereAc(o); },
    ekranAdres: function () { return '#'; }
  });
  function dugme() {
    var d = document.getElementById('ogrKilavuz');
    if (d) d.addEventListener('click', function () { K.pencereAc({ ekran: 'ogretmen' }); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', dugme); else dugme();
})();
