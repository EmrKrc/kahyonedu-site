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
  /* Eşitleme açıkken uzak kayıt BU oturumda en az bir kez okunmadan 'gorunumPaylas' YAZILMAZ (eski ya da boş cihaz, daha yeni uzak seçimi ezmesin).
     "Bekleyen" yalnız kişinin gerçek değişikliği varsa tutulur: yerel görünüm, yereldeki son bilinen kayıtla (taban) karşılaştırılır; fark yoksa hiçbir işaret konmaz.
     Fark varsa yalnız DEĞİŞEN alanların adı ve değeri V.ic('gorunumBekleyen')'de durur (yenilemede kaybolmaz, yedeğe girmez). Eşitleme ilk kez tamamlanınca uzak kayıt
     temel alınır, yalnız bu alanlar üstüne konur ve bir kez yazılır; uzak kayıtta olan öbür alanlar (yeni renk, tema…) ezilmez. Eşitleme hiç başarılı olmazsa yerel seçim geçerli kalır.
     Sistem kaynaklı ayarlar (renkKarar, renkSistem, bugunKarar…) PAY listesinde olmadığı ya da yerel() dışında kaldığı için bekleyen sayılmaz. Kayıt hiç yoksa bekleyen konmaz;
     uzak okunduktan sonra hâlâ yoksa yazılır. */
  var esitleOkundu = false, esitleAcikVar = null;   // esitleAcikVar: null = eşitlemenin açık olup olmadığı henüz bilinmiyor (modül açılırken); bilinene kadar yazılmaz
  function esitleOkunmadi() {
    var E = CM.esitle;
    if (!E || !E.acikMi) return false;
    if (esitleAcikVar === null) return true;
    var d = E.durum ? E.durum() : null;
    if (!(esitleAcikVar || (d && d.acik))) return false;
    return !(esitleOkundu || (d && d.kod === 'esitlendi'));
  }
  function acikOgren() {
    var E = CM.esitle;
    return (E && E.acikMi ? E.acikMi() : Promise.resolve(false)).then(function (v) { return !!v; }, function () { return false; }).then(function (v) { esitleAcikVar = v; });
  }
  function bek() { var o = V.ic('gorunumBekleyen'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
  function bekYaz(o) { V.ic('gorunumBekleyen', Object.keys(o).length ? o : null); }
  function bekSade(o, b) { var c = {}; Object.keys(o || {}).forEach(function (k) { if (!(k in b)) c[k] = o[k]; }); return c; }
  function bekleyenYaz() {
    var b = bek(), bk = Object.keys(b); if (!bk.length) return;
    var v = V.al(ANAHTAR, null), m = {};
    if (v && v.ayar) Object.keys(v.ayar).forEach(function (k) { m[k] = v.ayar[k]; });
    bk.forEach(function (k) { if (b[k] === null) delete m[k]; else m[k] = b[k]; });
    bekYaz({});
    if (v && v.ayar && ayni(m, v.ayar)) return;
    V.koy(ANAHTAR, { ayar: m, z: Date.now() });
  }
  if (CM.olay) CM.olay.dinle('esitle-durum', function (d) {
    if (!d || d.kod !== 'esitlendi' || esitleOkundu) return;
    esitleOkundu = true;
    setTimeout(function () { oku(); bekleyenYaz(); yaz(); }, 0);
  });
  function yaz() {
    var o = yerel(), v = V.al(ANAHTAR, null), bekle = esitleOkunmadi();
    if (renkSistem() && v && v.ayar && renkGecerli(v.ayar.renk)) o.renk = v.ayar.renk;   // sistem rengi başka cihazın seçimini ezmesin: kayıttaki renk aynen taşınır
    if (bekle && v && v.ayar) {   // beklerken eski hâline döndürülen seçim artık bekleyen değildir (vazgeçilen seçim bağlanınca geri gelmesin)
      var eb = bek(), en = Object.keys(eb).length;
      Object.keys(eb).forEach(function (k) { if (JSON.stringify(k in o ? o[k] : null) === JSON.stringify(k in v.ayar ? v.ayar[k] : null)) delete eb[k]; });
      if (Object.keys(eb).length !== en) bekYaz(eb);
    }
    if (v && v.ayar && ayni(v.ayar, o)) return;
    if (v && v.ayar && !('renk' in v.ayar) && RN && o.renk === RN.ESKI && ayni(v.ayar, renksiz(o))) return;   // "klasik" = renk alanı olmayan eski kaydın anlamı: tek başına gönderilmez
    if (bekle) {
      if (!v || !v.ayar) return;   // kayıt hiç yok: uzak okunduktan sonra hâlâ yoksa yazılır
      var f = {};
      PAY.forEach(function (k) {
        if (!(k in o) && !(k in v.ayar)) return;
        if (k === 'renk' && !('renk' in v.ayar)) return;                 // gelen kayıtta olmayan alan karşılaştırmaya girmez (eski sürüm kuralı)
        if (k === 'bugunTumu' && !bugunVar(v.ayar)) return;
        if (JSON.stringify(o[k]) !== JSON.stringify(v.ayar[k])) f[k] = k in o ? o[k] : null;
      });
      if (Object.keys(f).length) { var b = bek(); Object.keys(f).forEach(function (k) { b[k] = f[k]; }); bekYaz(b); }
      return;
    }
    V.koy(ANAHTAR, { ayar: o, z: Date.now() });
  }
  function oku() {
    var v = V.al(ANAHTAR, null), b = bek();
    if (!v || typeof v !== 'object' || !v.ayar) { if (Object.keys(yerel()).length) yaz(); return; }
    var y = bekSade(yerel(), b), vv = bekSade(v.ayar, b), renkVar = 'renk' in vv && renkGecerli(vv.renk), bugVar = bugunVar(vv);
    function kes(o) { o = renkVar ? o : renksiz(o); return bugVar ? o : bugunsuz(o); }   // gelen kayıtta olmayan alan karşılaştırmaya girmez
    if (ayni(kes(y), kes(vv))) return;
    V.degistir('ayarlar', function (a) {
      PAY.forEach(function (k) {
        if (k in b) return;   // kişinin bekleyen kendi değişikliği: uzak kayıt ezmez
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
  if (V.hazirla) V.hazirla().then(function () { acikOgren().then(function () { setTimeout(function () { oku(); acilisOkundu = true; if (!esitleOkunmadi()) bekleyenYaz(); yaz(); }, 400); }); }, function () { acilisOkundu = true; });
  CM.ayarPaylas = { PAY: PAY, _yaz: yaz, _oku: oku };
})();
