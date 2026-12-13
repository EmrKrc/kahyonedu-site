/* Kahyon Çalışma Masası · görünüm ayarlarını bağlı cihazlarda aynı tutar (13.12).
   'ayarlar' kaydı eşitlenmez (veri tasarrufu gibi cihaza özgü ayarlar orada); ama kişinin kendi tercihi olan görünüm ayarları
   'gorunumPaylas' kaydına da yazılır ve kilitli taşınır: {ayar: {tema, yazi, harfGenis, satirGenis, acilisKisa, sesli, hatirlatmaSaat, menuSabit}, z: ms}.
   En son değiştiren cihaz kazanır (eşitlemede koleksiyonun son değişiklik zamanı). Başka cihazdan gelen görünüm bu cihazın 'ayarlar'ına uygulanır. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var V = CM.veri;
  if (!V || !V.dinle) return;
  var PAY = ['tema', 'yazi', 'harfGenis', 'satirGenis', 'acilisKisa', 'sesli', 'hatirlatmaSaat', 'menuSabit'], ANAHTAR = 'gorunumPaylas';
  function yerel() { var a = V.al('ayarlar', {}) || {}, o = {}; PAY.forEach(function (k) { if (k in a) o[k] = a[k]; }); return o; }
  function ayni(a, b) { return JSON.stringify(a || {}) === JSON.stringify(b || {}); }
  function yaz() {
    var o = yerel(), v = V.al(ANAHTAR, null);
    if (v && v.ayar && ayni(v.ayar, o)) return;
    V.koy(ANAHTAR, { ayar: o, z: Date.now() });
  }
  function oku() {
    var v = V.al(ANAHTAR, null);
    if (!v || typeof v !== 'object' || !v.ayar) { if (Object.keys(yerel()).length) yaz(); return; }
    if (ayni(yerel(), v.ayar)) return;
    V.degistir('ayarlar', function (a) { PAY.forEach(function (k) { if (k in v.ayar) a[k] = v.ayar[k]; else delete a[k]; }); }, {});
  }
  V.dinle(function (ad, bilgi) {
    if (ad === 'ayarlar' && !(bilgi && bilgi.esitle)) setTimeout(yaz, 0);
    else if (ad === ANAHTAR || ad === '*') setTimeout(oku, 0);
  });
  if (V.hazirla) V.hazirla().then(function () { setTimeout(oku, 400); }, function () { });
  CM.ayarPaylas = { PAY: PAY, _yaz: yaz, _oku: oku };
})();
