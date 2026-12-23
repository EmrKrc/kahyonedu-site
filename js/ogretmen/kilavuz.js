/* Kahyon Çalışma Masası · öğretmen sayfası için kılavuz bağlantısı (içerik: veri/kilavuz.json, motor: js/cekirdek/kilavuz.js; "siz" dili).
   Kılavuz bu sayfada bir pencere olarak açılır; "Göster" pencereyi kapatır, doğru ekrana götürür ve adım çubuğunu bırakır. Kayıt tutmaz.
   Sınıf içi sekmeler (param: bakis | genel | odev | arac) için kayıtlı ilk sınıf açılır; sınıf yoksa bakis, genel ve odev "Sınıflarım"ı, arac "Yedek ve araçlar"ı açar.
   Öbür param'lar masanın bölüm adıdır (#/program, #/defter…). param yoksa Bugün açılır. */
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
    var on = ornekte() ? '#/ornek' : '#', id;
    if (!param) return ornekte() ? '#/ornek' : '#/';
    if (!/^(bakis|genel|odev|arac)$/.test(param)) return on + '/' + param;
    id = ilkSinif();
    return id ? on + '/s/' + id + (param === 'bakis' ? '' : '/' + param) : on + (param === 'arac' ? '/ayarlar' : '/siniflar');
  }
  K.kur({
    kime: 'ogretmen', siz: true, kok: '../',
    git: function (ekran, param) { var h = hedefAdres(param); if ((window.location.hash || '') !== h) window.location.hash = h; },
    hazir: function (ekran, param) { var simdi = window.location.hash || '', h = hedefAdres(param); return simdi === h || (h === '#/' && (simdi === '' || simdi === '#')); },
    /* Düğme şu an gerçekten yoksa (örnekteyiz ya da daha sınıf yok) neden olmadığı söylenir. */
    yok: function (a) {
      if (ornekte()) return 'Bu adım örnekte yok; kendi masanızda yapılır.';
      return /^(bakis|genel|odev)$/.test(a.param || '') && !ilkSinif() ? 'Bu düğme, ilk sınıfınızı oluşturunca çıkar.' : null;
    },
    ac: function (o) { K.pencereAc(o); },
    ekranAdres: function () { return '#'; }
  });
  function dugme() {
    var d = document.getElementById('ogrKilavuz');
    if (d) d.addEventListener('click', function () { K.pencereAc({ ekran: 'ogretmen' }); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', dugme); else dugme();
})();
