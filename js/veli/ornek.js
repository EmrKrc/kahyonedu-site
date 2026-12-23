/* Masadayım · veli masası · "Örnekle gez" için velinin KENDİ bölümlerinin uydurma verisi (24.12). Çocuk kartı js/cekirdek/ornekveri.js'ten (CM.ornek.veli),
   Kendim için, Defterim ve tarihler js/cekirdek/kendim.js'ten (CM.kendim.ornekVeri) gelir; burada yalnız veliye özgü iki alan eklenir: haftalık adım ve evin düzeni.
   Hiçbir şey kaydetmez: nesne her çağrıda bellekte yeniden kurulur. Biçim gerçek kayıtla aynıdır (veli_ek._veli). Kişi ve okul adı yoktur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  if (!CM.ui || CM.veliOrnekEk) return;
  var T = CM.ui.tarih;
  CM.veliOrnekEk = function () {
    var hb = T.haftaBasi(), e = CM.kendim && CM.kendim.ornekVeri ? CM.kendim.ornekVeri('veli') : {};
    e.adimlar = [{ hb: T.ekle(hb, -14), kod: 'masa', sonuc: 'yaptim' }, { hb: T.ekle(hb, -7), kod: 'ses', sonuc: 'biraz' }, { hb: hb, kod: 'dinlenme', sonuc: '' }];
    e.ev = { calisma: 'Hafta içi 19.00–20.30', sessiz: 'Çalışma saatinde televizyon kapalı', telefon: 'Çalışırken herkesinki aynı rafta', dinlenme: 'Pazar', u: T.ekle(hb, -18) };
    e.evHafta = [{ id: T.ekle(hb, -14), d: 't' }, { id: T.ekle(hb, -7), d: 'k' }];
    return e;
  };
})();
