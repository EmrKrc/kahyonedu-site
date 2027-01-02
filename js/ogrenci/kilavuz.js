/* Kahyon Çalışma Masası · Kılavuz ekranı (öğrenci). İçerik: veri/kilavuz.json (tek kaynak), motor: js/cekirdek/kilavuz.js.
   "Nasıl kullanılır?", "Masayı tanı" ve "KPSS sık sorulan sorular" ekranları AYNEN kalır; üstlerine bu ekrana geçiş kartı konur.
   Kayıt tutmaz, hiçbir ekranı değiştirmez. Adres: #/kilavuz · #/kilavuz/<iş kodu> · #/kilavuz/ekran:<ekran kodu> */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, K = CM.kilavuz;
  K.kur({
    kime: 'ogrenci', siz: false, kok: CM.KOK || '',
    git: function (ekran, param) { if (CM.ekran.var(ekran)) CM.ekran.git(ekran, typeof param === 'string' ? param : undefined); },
    hazir: function (ekran) { return CM.ekran.aktif() === ekran; },
    yok: function () { return CM.ornekKip ? 'Bu adım örnekte yok; kendi masanda yapılır.' : null; },
    ac: function (o) { CM.ekran.git('kilavuz', o && o.ekran ? 'ekran:' + o.ekran : undefined); },
    ekranAdres: function (kod) { return '#/kilavuz/' + encodeURIComponent('ekran:' + kod); }
  });

  function ciz(kap, param) {
    var o = {};
    if (param) { if (param.indexOf('ekran:') === 0) o.ekran = param.slice(6); else o.is = param; }
    kap.appendChild(el('p', { class: 'ikincil', role: 'status', id: 'klYukleniyor' }, 'Kılavuz açılıyor…'));
    K.yukle().then(function () {
      var y = document.getElementById('klYukleniyor'); if (y && y.parentNode) y.parentNode.removeChild(y);
      if (!kap.isConnected || CM.ekran.aktif() !== 'kilavuz') return;
      K.ciz(kap, o);
      if (!param) kap.appendChild(el('p', { class: 'kl-son' },
        el('a', { href: '#/tani' }, 'Ekranları tanı'), el('a', { href: '#/nasil' }, 'Sayfa sayfa anlatım')));
    }, function () {
      ui.bosalt(kap);
      kap.appendChild(ui.bos({ simge: 'uyari', baslik: 'Kılavuz şu an açılamadı', metin: 'İnternet gelince ya da sayfayı yenileyince açılır. “Nasıl kullanılır?” ekranı internetsiz de açılır.',
        eylem: { ad: 'Nasıl kullanılır?', tikla: function () { CM.ekran.git('nasil'); } } }));
    });
  }
  CM.ekran.kaydet({ kod: 'kilavuz', ad: 'Kılavuz', kisaAd: 'Kılavuz', simge: 'tabela', sira: 975, grup: 'daha', bolum: 'Yardım', ciz: ciz });

  /* Üç eski yardım ekranının üstüne geçiş kartı (ekranların kendi metni değişmez). */
  var KOPRU = { nasil: 'Aradığını bulamadın mı? Ne yapmak istediğini seç; adım adım götürelim.', tani: 'Bir işi adım adım yapmak istersen kılavuza geç.', kpssyardim: 'Bir işi adım adım yapmak istersen kılavuza geç.' };
  CM.olay.dinle('ekran', function (kod) {
    if (!KOPRU[kod]) return;
    var kap = document.getElementById('ekranKap');
    if (!kap || kap.querySelector('.kl-gecis')) return;
    var kart = el('section', { class: 'kart kl-gecis', 'aria-label': 'Kılavuz' },
      el('p', KOPRU[kod]),
      el('div', { class: 'dugmeler' }, ui.dugme('Kılavuza geç', { tur: 'ana', simge: 'soru', tikla: function () { CM.ekran.git('kilavuz'); } })));
    kap.insertBefore(kart, kap.firstChild);
    if (kod === 'tani') taniBesle(kap);
  });
  /* "Masayı tanı" kartlarına, kılavuzdaki işlerden beslenen tek satır: o ekranda ne yapılır (kartların kendi metni değişmez). */
  function taniBesle(kap) {
    K.yukle().then(function () {
      var ad = {};
      CM.ekran.liste().forEach(function (e) { ad[e.ad] = e.kod; });
      [].forEach.call(kap.querySelectorAll('.tn-kart'), function (k) {
        var kod = ad[k.getAttribute('aria-label')], L = kod ? K.ekranIsleri(kod) : [];
        if (!L.length || k.querySelector('.kl-tani')) return;
        k.appendChild(el('p', { class: 'kl-tani' }, el('a', { href: '#/kilavuz/' + encodeURIComponent('ekran:' + kod) }, 'Kılavuzda: ' + L[0].baslik)));
      });
    }, function () { /* kılavuz verisi yoksa kartlar olduğu gibi kalır */ });
  }
})();
