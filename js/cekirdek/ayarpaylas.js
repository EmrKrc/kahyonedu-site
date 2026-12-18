/* Kahyon Çalışma Masası · görünüm ayarlarını bağlı cihazlarda aynı tutar (13.12).
   'ayarlar' kaydı eşitlenmez (veri tasarrufu gibi cihaza özgü ayarlar orada); ama kişinin kendi tercihi olan görünüm ayarları
   'gorunumPaylas' kaydına da yazılır ve kilitli taşınır: {ayar: {tema, yazi, harfGenis, satirGenis, acilisKisa, sesli, hatirlatmaSaat, menuSabit, renk}, z: ms}.
   En son değiştiren cihaz kazanır (eşitlemede koleksiyonun son değişiklik zamanı). Başka cihazdan gelen görünüm bu cihazın 'ayarlar'ına uygulanır.
   'renk' (18.12, listenin SONUNDA: eski sürümle alan sırası aynı kalır): gelen kayıtta 'renk' yoksa (eski sürümlü cihaz yazmıştır) bu cihazın rengi
   SİLİNMEZ ve yalnız bu fark yüzünden yeniden yazılmaz (iki sürüm arasında gidip gelme olmaz); eski kullanıcının "klasik" kararı da tek başına gönderilmez. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var V = CM.veri;
  if (!V || !V.dinle) return;
  var PAY = ['tema', 'yazi', 'harfGenis', 'satirGenis', 'acilisKisa', 'sesli', 'hatirlatmaSaat', 'menuSabit', 'renk'], ANAHTAR = 'gorunumPaylas';
  var RN = CM.renk || null;
  function renkGecerli(r) { return !!RN && RN.gecerli(r); }
  function yerel() { var a = V.al('ayarlar', {}) || {}, o = {}; PAY.forEach(function (k) { if (k in a && (k !== 'renk' || renkGecerli(a[k]))) o[k] = a[k]; }); return o; }
  function renksiz(o) { var c = {}; Object.keys(o || {}).forEach(function (k) { if (k !== 'renk') c[k] = o[k]; }); return c; }
  function ayni(a, b) { return JSON.stringify(a || {}) === JSON.stringify(b || {}); }
  function yaz() {
    var o = yerel(), v = V.al(ANAHTAR, null);
    if (v && v.ayar && ayni(v.ayar, o)) return;
    if (v && v.ayar && !('renk' in v.ayar) && RN && o.renk === RN.ESKI && ayni(v.ayar, renksiz(o))) return;   // "klasik" = renk alanı olmayan eski kaydın anlamı: tek başına gönderilmez
    V.koy(ANAHTAR, { ayar: o, z: Date.now() });
  }
  function oku() {
    var v = V.al(ANAHTAR, null);
    if (!v || typeof v !== 'object' || !v.ayar) { if (Object.keys(yerel()).length) yaz(); return; }
    var y = yerel(), renkVar = 'renk' in v.ayar && renkGecerli(v.ayar.renk);
    if (renkVar ? ayni(y, v.ayar) : ayni(renksiz(y), renksiz(v.ayar))) return;
    V.degistir('ayarlar', function (a) {
      PAY.forEach(function (k) {
        if (k === 'renk') { if (renkVar) { a.renk = v.ayar.renk; a.renkKarar = 1; delete a.renkEski; } return; }   // gelen kayıtta renk yoksa buradaki renk kalır
        if (k in v.ayar) a[k] = v.ayar[k]; else delete a[k];
      });
    }, {});
  }
  V.dinle(function (ad, bilgi) {
    if (ad === 'ayarlar' && !(bilgi && bilgi.esitle)) setTimeout(yaz, 0);
    else if (ad === ANAHTAR || ad === '*') setTimeout(oku, 0);
  });
  if (V.hazirla) V.hazirla().then(function () { setTimeout(oku, 400); }, function () { });
  CM.ayarPaylas = { PAY: PAY, _yaz: yaz, _oku: oku };
})();
