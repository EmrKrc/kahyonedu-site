/* Kahyon Çalışma Masası · görünüm ayarlarını bağlı cihazlarda aynı tutar (13.12).
   'ayarlar' kaydı eşitlenmez (veri tasarrufu gibi cihaza özgü ayarlar orada); ama kişinin kendi tercihi olan görünüm ayarları
   'gorunumPaylas' kaydına da yazılır ve kilitli taşınır: {ayar: {tema, yazi, harfGenis, satirGenis, acilisKisa, sesli, hatirlatmaSaat, menuSabit, renk}, z: {m: ms, t: {alan: ms}}}.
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
  /* Bekleyen alan: {alan: {d: değer, t: düzenleme zamanı (bu cihazın saati), ta: düzenlemenin yapıldığı andaki taban değeri}}. Yeni anahtar 'gorunumBekleyen2'.
     Eski biçim (cm-201..203; düz değer, zaman yok) 'gorunumBekleyen'de kalır, burada okunur ve zamansız sayılır: zamansız bekleyen HER ZAMAN kazanır (eski davranış, güvenli kural).
     Eşitlemede aynı alanı iki cihaz değiştirdiyse SON DEĞİŞTİREN kazanır, bağlanma sırası önemli değildir:
       - uzak değer tabandan farklı DEĞİLSE (kimse dokunmadıysa) ya da bekleyenle aynıysa: bekleyen kazanır (çakışma yok);
       - ikisi de değiştirdiyse: bekleyen düzenleme zamanı (sunucu farkıyla düzeltilmiş, "şimdi"yi geçemez) ile uzak kaydın zamanı (sunucunun son yazma damgasını geçemez) karşılaştırılır; bekleyen yalnız kesin daha yeniyse kazanır.
     Cihaz saati yanlışsa (ileri ya da geri) etkisi sınırlıdır: sunucu farkı son yazma yanıtından ölçülür (V.ic 'sunucuSaat'), uzak zaman sunucu damgasından büyük sayılmaz. Kaydın alanları değişmez (yalnız z, artık sunucu zaman çizgisinde). */
  var BEK = 'gorunumBekleyen2';
  function bek() {
    var s = {}, o = V.ic(BEK), eski = V.ic('gorunumBekleyen');
    if (o && typeof o === 'object' && !Array.isArray(o)) Object.keys(o).forEach(function (k) { var x = o[k]; if (x && typeof x === 'object' && 'd' in x) { s[k] = { d: x.d, t: typeof x.t === 'number' ? x.t : null }; if ('ta' in x) s[k].ta = x.ta; } });
    if (eski && typeof eski === 'object' && !Array.isArray(eski)) Object.keys(eski).forEach(function (k) { if (!(k in s)) s[k] = { d: eski[k], t: null }; });
    return s;
  }
  function bekYaz(o) { V.ic(BEK, Object.keys(o).length ? o : null); if (V.ic('gorunumBekleyen')) V.ic('gorunumBekleyen', null); }
  function bekSade(o, b) { var c = {}; Object.keys(o || {}).forEach(function (k) { if (!(k in b)) c[k] = o[k]; }); return c; }
  function sunucuOz() { var o = V.ic('sunucuSaat'); return o && typeof o === 'object' ? o : {}; }
  function fark() { var f = sunucuOz().f; return typeof f === 'number' && isFinite(f) ? f : 0; }
  function simdi() { return Date.now() + fark(); }
  /* Sunucunun yanıtındaki z (saniye): yazma yanıtında "şimdi", okuma yanıtında "son yazma". Eşitleme koduna dokunmadan ağ kapısı sarılır. */
  function saatSar(yol, r) {
    if (!r || r.d !== 200 || !r.j || typeof r.j.z !== 'number' || !(r.j.z > 0)) return;
    var z = r.j.z * 1000, o = sunucuOz(), n = { f: o.f, kz: z };
    if (/\/kasa\/yaz$/.test(String(yol))) n.f = z - Date.now();
    if (n.kz !== o.kz || (typeof n.f === 'number' && Math.abs(n.f - (o.f || 0)) > 1500)) V.ic('sunucuSaat', n);
  }
  (function () {
    var E = CM.esitle; if (!E || typeof E._ag !== 'function' || E._agSarildi) return;
    var og = E._ag; E._agSarildi = true;
    E._ag = function (yol) { return og.apply(this, arguments).then(function (r) { try { saatSar(yol, r); } catch (e) { /* yok say */ } return r; }); };
  })();
  /* Kaydın zamanı: z = {m: kaydın zamanı, t: {alan: ms}}. Eski sürümler (cm-203 ve öncesi) z'yi hiç OKUMAZ, yazarken düz sayı koyar; düz sayı "bütün alanlar o anda" demektir.
     Alan zamanları ayrı bir üst anahtar DEĞİL z'nin içindedir: eski sürüm yazınca üst anahtar düşmez, eski ya da yeni hiçbir cihazın kayıp denetimi ("güvenlik" durdurması) yanlış çalışmaz. */
  function zOku(v) {
    var z = v && v.z, o = { m: 0, t: {} };
    if (typeof z === 'number' && isFinite(z)) o.m = z;
    else if (z && typeof z === 'object') {
      if (typeof z.m === 'number' && isFinite(z.m)) o.m = z.m;
      if (z.t && typeof z.t === 'object') Object.keys(z.t).forEach(function (k) { if (typeof z.t[k] === 'number' && isFinite(z.t[k])) o.t[k] = z.t[k]; });
    }
    return o;
  }
  function bekleyenYaz() {
    var b = bek(), bk = Object.keys(b); if (!bk.length) return;
    var v = V.al(ANAHTAR, null), taban = v && v.ayar ? v.ayar : {}, m = {}, tm = {}, oz = sunucuOz(), s = simdi(), zo = zOku(v), rz = zo.m;
    var ust = typeof oz.f === 'number' ? s : (typeof oz.kz === 'number' ? oz.kz + 300000 : s);   // sunucu farkı bilinmiyorsa düzenleme zamanı sunucunun son yazma damgasının 5 dk ötesini geçemez
    Object.keys(taban).forEach(function (k) { m[k] = taban[k]; });
    Object.keys(zo.t).forEach(function (k) { tm[k] = zo.t[k]; });
    bk.forEach(function (k) {
      var e = b[k], r = k in taban ? taban[k] : null, pt = typeof e.t === 'number' ? Math.min(e.t + fark(), ust) : s;
      /* Uzak değer bekleyenin başladığı değerle aynıysa bile alan zamanı daha yeni olabilir: öbür cihazda sonradan değiştirilip geri alınmıştır; son seçim odur (1.1). */
      var cakisma = typeof e.t === 'number' && 'ta' in e && JSON.stringify(r) !== JSON.stringify(e.d) && (JSON.stringify(r) !== JSON.stringify(e.ta) || typeof tm[k] === 'number');
      if (cakisma) {
        var rt = typeof tm[k] === 'number' ? tm[k] : rz;   // uzak değerin alan zamanı (yoksa kaydın zamanı: eski sürüm yazmıştır)
        if (typeof oz.kz === 'number' && rt > oz.kz) rt = oz.kz;   // uzak zaman, sunucunun son yazma damgasını geçemez
        if (!(pt > rt)) return;   // uzak daha yeni ya da eşit: uzak kazanır, bekleyen düşer
      }
      if (e.d === null) delete m[k]; else m[k] = e.d;
      tm[k] = pt;
    });
    bekYaz({});
    if (!(v && v.ayar && ayni(m, v.ayar))) V.koy(ANAHTAR, { ayar: m, z: { m: s, t: tm } });
    oku();   // yerel görünüm son hâle gelsin (kaybeden bekleyen alan uzak değeri alır)
  }
  if (CM.olay) CM.olay.dinle('esitle-durum', function (d) {
    if (!d || d.kod !== 'esitlendi' || esitleOkundu) return;
    esitleOkundu = true;
    setTimeout(function () { oku(); bekleyenYaz(); yaz(); }, 0);
  });
  function yaz() {
    var o = yerel(), v = V.al(ANAHTAR, null), bekle = esitleOkunmadi();
    if (renkSistem() && v && v.ayar && renkGecerli(v.ayar.renk)) o.renk = v.ayar.renk;   // sistem rengi başka cihazın seçimini ezmesin: kayıttaki renk aynen taşınır
    if (bekle && v && v.ayar) {   // beklerken eski hâline döndürülen seçim: vazgeçilen değer bağlanınca geri gelmez; dönülen değer kişinin SON seçimidir, zamanıyla bekler (öbür cihazın daha eski seçimi onu ezmesin)
      var eb = bek(), deg = false, an = Date.now();
      Object.keys(eb).forEach(function (k) {
        var d = k in v.ayar ? v.ayar[k] : null;
        if (JSON.stringify(k in o ? o[k] : null) !== JSON.stringify(d) || JSON.stringify(eb[k].d) === JSON.stringify(d)) return;
        if (typeof eb[k].t === 'number') eb[k] = { d: d, t: an, ta: d }; else delete eb[k];
        deg = true;
      });
      if (deg) bekYaz(eb);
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
      if (Object.keys(f).length) { var b = bek(), t = Date.now(); Object.keys(f).forEach(function (k) {
          var o = b[k];
          if (o && JSON.stringify(o.d) === JSON.stringify(f[k])) return;   // aynı değer yeniden görüldü (açılış, yenileme): düzenleme zamanı KORUNUR, yeniden damgalanmaz
          b[k] = { d: f[k], t: t, ta: o && 'ta' in o ? o.ta : (k in v.ayar ? v.ayar[k] : null) };
        });
        bekYaz(b);
      }
      return;
    }
    var s = simdi(), ay = v && v.ayar ? v.ayar : {}, tm = {}, zo = zOku(v);   // alan zamanları: hangi alan ne zaman değişti
    Object.keys(zo.t).forEach(function (k) { tm[k] = zo.t[k]; });
    PAY.forEach(function (k) { if ((k in o || k in ay) && JSON.stringify(o[k]) !== JSON.stringify(ay[k])) tm[k] = s; });
    V.koy(ANAHTAR, { ayar: o, z: { m: s, t: tm } });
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
    if (ad === 'ayarlar' && !(bilgi && bilgi.esitle)) { if (acilisOkundu) setTimeout(function () { yaz(); if (V.temaSecAl) V.temaSecAl(); }, 0); }      // seçim yazıldı: izi kalmasın
    else if (ad === ANAHTAR || ad === '*') setTimeout(oku, 0);
  });
  /* Öğretmen sayfasında ya da masa açılırken basılan tema düğmesi (veri.js · temaSecAl), eşitlenmiş kayıt okunmadan ÖNCE "bekleyen" olarak alınır: oku() onu ezmez,
     eşitleme açılınca öbür cihazlara gider. Bu masada bilinen son seçim daha yeniyse iz düşer. Hata masanın açılışını durdurmaz. */
  function secimiAl() { try { secimiAlIc(); } catch (e) { /* yok say: tema masadaki hâliyle kalır */ } }
  function secimiAlIc() {
    var s = V.temaSecAl ? V.temaSecAl() : null, v = V.al(ANAHTAR, null), a = V.al('ayarlar', {}) || {}, b, zo;
    if (!s) return;
    if (v && v.ayar) { zo = zOku(v); if ((typeof zo.t.tema === 'number' ? zo.t.tema : zo.m) > s.t + fark()) return; }
    if (a.tema !== s.d) V.degistir('ayarlar', function (x) { x.tema = s.d; }, {});
    if (!v || !v.ayar || v.ayar.tema === s.d) return;            // kayıt hiç yoksa yaz() bu cihazdaki hâli zaten alır
    b = bek(); b.tema = { d: s.d, t: s.t, ta: 'tema' in v.ayar ? v.ayar.tema : null }; bekYaz(b);
  }
  if (V.hazirla) V.hazirla().then(function () { secimiAl(); acikOgren().then(function () { setTimeout(function () { secimiAl(); oku(); acilisOkundu = true; if (!esitleOkunmadi()) bekleyenYaz(); yaz(); }, 400); }); }, function () { acilisOkundu = true; });
  CM.ayarPaylas = { PAY: PAY, _yaz: yaz, _oku: oku, _bekleyenYaz: bekleyenYaz, _bek: bek, _z: zOku };
})();
