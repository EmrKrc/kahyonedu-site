/* Kahyon Çalışma Masası · görünüm ayarlarını bağlı cihazlarda aynı tutar (13.12).
   'ayarlar' kaydı eşitlenmez (veri tasarrufu gibi cihaza özgü ayarlar orada); ama kişinin kendi tercihi olan görünüm ayarları
   'gorunumPaylas' kaydına da yazılır ve kilitli taşınır: {ayar: {tema, yazi, harfGenis, satirGenis, acilisKisa, sesli, hatirlatmaSaat, menuSabit, renk}, z: ms}.
   En son değiştiren cihaz kazanır (eşitlemede koleksiyonun son değişiklik zamanı). Başka cihazdan gelen görünüm bu cihazın 'ayarlar'ına uygulanır.
   'renk' (18.12, listenin SONUNDA: eski sürümle alan sırası aynı kalır): gelen kayıtta 'renk' yoksa (eski sürümlü cihaz yazmıştır) bu cihazın rengi
   SİLİNMEZ ve yalnız bu fark yüzünden yeniden yazılmaz (iki sürüm arasında gidip gelme olmaz); eski kullanıcının "klasik" kararı da tek başına gönderilmez.
   'bugunTumu' (S1, 20.12; Bugün ekranında bütün kartlar, bool, SONDA): aynı kural. Gelen kayıtta yoksa buradaki karar SİLİNMEZ ve yalnız bu fark yüzünden
   yeniden yazılmaz. Yalnız kişinin kendi seçimi (ayarlar.bugunSecim=1: kurulum, "Hepsini göster / Sade görünüme dön", Ayarlar anahtarı) gönderilir; sistemin
   verdiği ilk karar (kayıtlı profilde bugunEski, yeni cihazda varsayılan sade) hiçbir zaman yazılmaz: boş bir cihaz, eşitlenmiş kaydın üstüne yazmasın. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var V = CM.veri;
  if (!V || !V.dinle) return;
  var PAY = ['tema', 'yazi', 'harfGenis', 'satirGenis', 'acilisKisa', 'sesli', 'hatirlatmaSaat', 'menuSabit', 'renk', 'bugunTumu'], ANAHTAR = 'gorunumPaylas';
  var RN = CM.renk || null;
  function renkGecerli(r) { return !!RN && RN.gecerli(r); }
  /* renkSistem = 1: rengi sistem verdi (eski kullanıcının lavantaya geçişi), kişi seçmedi. Böyle renk eşitlemeye YAZILMAZ; kişi seçince ya da eşitlemeyle renk gelince bayrak silinir. */
  function renkSistem() { var a = V.al('ayarlar', {}) || {}; return a.renkSistem === 1; }
  function yerel() { var a = V.al('ayarlar', {}) || {}, o = {}; PAY.forEach(function (k) { if (k in a && (k !== 'renk' || (renkGecerli(a[k]) && a.renkSistem !== 1)) && (k !== 'bugunTumu' || (typeof a[k] === 'boolean' && a.bugunSecim === 1))) o[k] = a[k]; }); return o; }
  function renksiz(o) { var c = {}; Object.keys(o || {}).forEach(function (k) { if (k !== 'renk') c[k] = o[k]; }); return c; }
  function bugunsuz(o) { var c = {}; Object.keys(o || {}).forEach(function (k) { if (k !== 'bugunTumu') c[k] = o[k]; }); return c; }
  function bugunVar(a) { return !!a && typeof a.bugunTumu === 'boolean'; }
  function ayni(a, b) { return JSON.stringify(a || {}) === JSON.stringify(b || {}); }
  function yaz() {
    var o = yerel(), v = V.al(ANAHTAR, null);
    if (renkSistem() && v && v.ayar && renkGecerli(v.ayar.renk)) o.renk = v.ayar.renk;   // sistem rengi başka cihazın seçimini ezmesin: kayıttaki renk aynen taşınır
    if (v && v.ayar && ayni(v.ayar, o)) return;
    if (v && v.ayar && !('renk' in v.ayar) && RN && o.renk === RN.ESKI && ayni(v.ayar, renksiz(o))) return;   // "klasik" = renk alanı olmayan eski kaydın anlamı: tek başına gönderilmez
    V.koy(ANAHTAR, { ayar: o, z: Date.now() });
  }
  function oku() {
    var v = V.al(ANAHTAR, null);
    if (!v || typeof v !== 'object' || !v.ayar) { if (Object.keys(yerel()).length) yaz(); return; }
    var y = yerel(), renkVar = 'renk' in v.ayar && renkGecerli(v.ayar.renk), bugVar = bugunVar(v.ayar);
    function kes(o) { o = renkVar ? o : renksiz(o); return bugVar ? o : bugunsuz(o); }   // gelen kayıtta olmayan alan karşılaştırmaya girmez
    if (ayni(kes(y), kes(v.ayar))) return;
    V.degistir('ayarlar', function (a) {
      PAY.forEach(function (k) {
        if (k === 'renk') { if (renkVar) { a.renk = v.ayar.renk; a.renkKarar = 1; delete a.renkEski; delete a.renkSistem; } return; }   // gelen kayıtta renk yoksa buradaki renk kalır
        if (k === 'bugunTumu') { if (bugVar) { a.bugunKarar = 1; a.bugunSecim = 1; a.bugunTumu = v.ayar.bugunTumu; delete a.bugunEski; } return; }   // gelen kayıtta yoksa buradaki karar kalır
        if (k in v.ayar) a[k] = v.ayar[k]; else delete a[k];
      });
    }, {});
  }
  /* Açılışta (sistemin kendi renk kararı gibi) cihazın kendi yaptığı ayar değişiklikleri, eşitlenmiş kaydı okumadan ÖNCE yazılmaz: eski sürümlü cihaz geç açılınca daha yeni seçimi ezmesin. */
  var acilisOkundu = false;
  V.dinle(function (ad, bilgi) {
    if (ad === 'ayarlar' && !(bilgi && bilgi.esitle)) { if (acilisOkundu) setTimeout(yaz, 0); }
    else if (ad === ANAHTAR || ad === '*') setTimeout(oku, 0);
  });
  if (V.hazirla) V.hazirla().then(function () { setTimeout(function () { oku(); acilisOkundu = true; yaz(); }, 400); }, function () { acilisOkundu = true; });
  CM.ayarPaylas = { PAY: PAY, _yaz: yaz, _oku: oku };
})();
