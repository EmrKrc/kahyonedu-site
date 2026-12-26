/* Masadayım · "Kaldığın yerden devam" (19.12): birkaç gün ara verdikten sonra Bugün ekranında TEK sakin kart.
   TEMBEL yüklenir: kartı js/ogrenci/vakit.js çizer (toparlaKart); bu dosya kart görününce arkada istenir, düğmeye basılınca çalışır.
   Koşul: son çalışma kaydından bu yana, dinlenme günleri sayılmadan, en az 2 gün kayıtsız geçmiş. Kart bir kez çıkar (aynı ara için bir daha çıkmaz), kapatılabilir.
   Seçenekler: 10 dakika · 25 dakika (yalnız bugünün hedefi: destek.gunHedef) · Normal gün. Üçünde de birikmiş tekrarlar bugüne YIĞILMAZ:
     sırası gelmiş konu tekrarları ve yanlışlar (tekrar.js · tekrarBugun, yanlis.js · yanlisBugun) en eski tarihli önce sıralanır, en çok 3'ü bugünde kalır,
     gerisi önümüzdeki günlere günde en çok 3 olacak biçimde dağıtılır (dinlenme günleri atlanır, sınav gününe ve sonrasına taşınmaz).
   Hiçbir kayıt silinmez; yalnız "sıradaki tekrar günü" alanı değişir (konular[id].sonraki, yanlislar[].durak.sonraki). Haftalık plan değişmez.
   Ne taşındığı kayıtta durur: destek.toparla = {v, son (ara öncesi son çalışma günü), tarih, secim:'10'|'25'|'normal'|null, tasinan:[{t:'k'|'y', id, eski, yeni, ad}], bugunde, yerinde, onceki, geri}
   "Ne değişti?" bu kaydı gösterir; "Geri al" her kaydı eski gününe döndürür (o arada elle değişmiş kayda dokunmaz). */
(function () {
  'use strict';
  var g = typeof window !== 'undefined' ? window : globalThis;
  var CM = g.CM = g.CM || {};
  var P = CM.toparla = CM.toparla || {};
  var BUGUNE = 3, GUN_BASI = 3, UFUK = 60;

  /* ════════ saf hesap (DOM'suz; birim denemesi yapılır) ════════ */
  function iki(n) { return ('0' + n).slice(-2); }
  function ekle(iso, gun) { var p = String(iso).split('-'), d = new Date(+p[0], +p[1] - 1, +p[2] + gun); return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate()); }
  function kopya(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }

  /* Son çalışılan gün ve o günle bugün arasında kayıtsız geçen, dinlenme olmayan gün sayısı. → {son:'ISO'|null, kacirilan} */
  function bosluk(gunler, bugun, dinlenmeMi) {
    var son = null, n = 0, i = 0, d;
    Object.keys(gunler || {}).forEach(function (k) { if (k <= bugun && gunler[k] && gunler[k].dk > 0 && (!son || k > son)) son = k; });
    if (!son || son === bugun) return { son: son, kacirilan: 0 };
    for (d = ekle(son, 1); d < bugun && i < 400; d = ekle(d, 1), i++) if (!(dinlenmeMi && dinlenmeMi(d))) n++;
    return { son: son, kacirilan: n };
  }
  /* g: {bugun, isler:[{t:'k'|'y', id, sonraki, eski?}] (öncelik sırasında), mevcut:{iso: o güne zaten planlı iş}, tavan, dinlenmeMi(iso), son:'ISO'|null (taşınabilecek son gün)}
     → {bugun:[iş], tasinan:[{t, id, eski, yeni}], yerinde:[iş]} · hiçbir iş kaybolmaz: bugun + tasinan + yerinde = isler */
  function dagit(g) {
    var isler = (g.isler || []).slice(), kalan = isler.slice(BUGUNE), o = { bugun: isler.slice(0, BUGUNE), tasinan: [], yerinde: [] };
    if (!kalan.length) return o;
    var gunler = [], kap = [], i, iso, tavan = g.tavan > 0 ? g.tavan : 5, gi = 0, dolu = 0, tur = 0;
    for (i = 1; i <= UFUK; i++) {
      iso = ekle(g.bugun, i);
      if (g.son && iso > g.son) break;
      if (g.dinlenmeMi && g.dinlenmeMi(iso)) continue;
      gunler.push(iso); kap.push(Math.max(1, Math.min(GUN_BASI, tavan - ((g.mevcut || {})[iso] || 0))));
    }
    if (!gunler.length) { o.yerinde = kalan; return o; }             // sınav yarın ya da bugün: taşınacak gün yok, kayıt olduğu gibi kalır
    kalan.forEach(function (x) {
      if (gi < gunler.length && dolu >= kap[gi]) { gi++; dolu = 0; }
      var hedef = gi < gunler.length ? gunler[gi] : gunler[tur++ % gunler.length];     // günler dolduysa (sınav yakın) eşit yayılır; yine de bugüne yığılmaz
      dolu++;
      o.tasinan.push({ t: x.t, id: x.id, eski: x.eski === undefined ? x.sonraki : x.eski, yeni: hedef });
    });
    return o;
  }
  /* Taşımayı kayda uygular; yalnız tarih alanı değişir. K: konular nesnesi, Y: yanlislar dizisi (verilen yerinde değişir). */
  function uygula(K, Y, tasinan) {
    (tasinan || []).forEach(function (m) {
      if (m.t === 'k') { if (K && K[m.id]) K[m.id].sonraki = m.yeni; return; }
      (Y || []).forEach(function (y) {
        if (!y || y.id !== m.id) return;
        if (y.durak && typeof y.durak.i === 'number') y.durak.sonraki = m.yeni; else y.durak = { i: 1, sonraki: m.yeni, f: null };
      });
    });
  }
  /* Geri alır: taşındığı günde duran kayıt eski hâline birebir döner; o arada değişmiş kayda dokunulmaz. → geri dönen kayıt sayısı */
  function geriAl(K, Y, tasinan) {
    var n = 0;
    (tasinan || []).forEach(function (m) {
      if (m.t === 'k') { if (K && K[m.id] && K[m.id].sonraki === m.yeni) { K[m.id].sonraki = m.eski; n++; } return; }
      (Y || []).forEach(function (y) {
        if (!y || y.id !== m.id || !y.durak || y.durak.sonraki !== m.yeni) return;
        if (m.eski) y.durak = kopya(m.eski); else delete y.durak;
        n++;
      });
    });
    return n;
  }
  P.hesap = { bosluk: bosluk, dagit: dagit, uygula: uygula, geriAl: geriAl, ekle: ekle, BUGUNE: BUGUNE, GUN_BASI: GUN_BASI };
  if (typeof document === 'undefined' || !CM.ui || !CM.veri) return;

  /* ════════ kayıt ve kart ════════ */
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  function kayit() { var t = (V.al('destek', {}) || {}).toparla; return t && typeof t === 'object' ? t : null; }
  function dinMi(iso) { return !!S.dinlenmeMi(iso); }
  function tip(L, t) { return L.some(function (m) { return m.t === t; }); }
  function yanlisAd(y) { var k = y.konu ? S.konu(y.konu) : null; return (k && k.ad) || (y.ders && S.dersAd(y.ders)) || 'Soru'; }
  /* Sırası gelmiş işler, en eski tarihli önce (var olan iki listenin tamamı: öne çıkanlar + sırada bekleyenler). */
  function isler() {
    var L = [], r;
    try { r = CM.takip.tekrarBugun(); r.liste.concat(r.sirada || []).forEach(function (x) { L.push({ t: 'k', id: x.id, sonraki: x.sonraki, ad: x.ad }); }); } catch (e) { /* tekrar kolu yok */ }
    try {
      r = CM.takip.yanlisBugun();
      r.liste.concat(r.sirada || []).forEach(function (x) { L.push({ t: 'y', id: x.y.id, sonraki: x.d.sonraki, eski: x.y.durak && typeof x.y.durak.i === 'number' ? kopya(x.y.durak) : null, ad: yanlisAd(x.y), e: x.y.neden === 'emin' ? 1 : undefined }); });
    } catch (e) { /* yanlış defteri yok */ }
    return L.sort(function (a, b) { return a.sonraki < b.sonraki ? -1 : a.sonraki > b.sonraki ? 1 : a.t < b.t ? -1 : a.t > b.t ? 1 : a.id < b.id ? -1 : 1; });
  }
  /* Önümüzdeki günlere zaten planlı tekrar sayıları: taşınan işler dolu güne yığılmasın. */
  function mevcutYuk(bugun) {
    var m = {}, K = V.al('konular', {}) || {};
    Object.keys(K).forEach(function (id) { var k = K[id]; if (k && +k.d === 1 && typeof k.sonraki === 'string' && k.sonraki > bugun) m[k.sonraki] = (m[k.sonraki] || 0) + 1; });
    (V.al('yanlislar', []) || []).forEach(function (y) { var s = y && !y.cozuldu && y.durak ? y.durak.sonraki : null; if (typeof s === 'string' && s > bugun) m[s] = (m[s] || 0) + 1; });
    return m;
  }
  function yenile() {
    CM.ekran.yenile();
    var o = document.querySelector('#ekranKap .b-toparla button, #ekranKap .b-ders [data-odak]');
    if (o) { try { o.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
  }

  function sec(secim, b) {
    if (kayit() && kayit().son === b.son) return Promise.resolve();      // çift dokunuş: aynı ara için ikinci kez dağıtılmaz
    var bugun = T.bugun(), L = isler(), st = null, adlar = {};
    try { st = S.siradakiTarih(); } catch (e) { st = null; }
    var plan = dagit({
      bugun: bugun, isler: L, mevcut: mevcutYuk(bugun), tavan: (V.al('profil', {}) || {}).program === 'lgs' ? 3 : 5, dinlenmeMi: dinMi,
      son: st && typeof st.gun === 'number' && st.gun >= 0 ? ekle(bugun, st.gun - 1) : null
    });
    L.forEach(function (x) { adlar[x.t + x.id] = x.ad || ''; if (x.e) adlar['e' + x.id] = 1; });
    var tas = plan.tasinan.map(function (m) { return { t: m.t, id: m.id, eski: m.eski, yeni: m.yeni, ad: adlar[m.t + m.id], e: m.t === 'y' ? adlar['e' + m.id] : undefined }; });
    var dk = secim === '10' ? 10 : secim === '25' ? 25 : 0, is = Promise.resolve();
    if (tip(tas, 'k')) is = is.then(function () { return V.degistir('konular', function (K) { uygula(K, null, tas); }, {}); });
    if (tip(tas, 'y')) is = is.then(function () { return V.degistir('yanlislar', function (Y) { uygula(null, Y, tas); }, []); });
    return is.then(function () {
      return V.degistir('destek', function (d) {
        var H = d.gunHedef && typeof d.gunHedef === 'object' ? d.gunHedef : null, onceki = H && H[bugun] != null ? H[bugun] : null, esik = ekle(bugun, -30);
        if (dk) { if (!H) H = d.gunHedef = {}; H[bugun] = dk; Object.keys(H).forEach(function (k) { if (k < esik) delete H[k]; }); }
        d.toparla = { v: 1, son: b.son, tarih: bugun, secim: secim, tasinan: tas, bugunde: plan.bugun.length, yerinde: plan.yerinde.length, onceki: onceki, geri: false };
      }, {});
    }).then(function () {
      ui.bildir((dk ? 'Bugün ' + dk + '\u00a0dakika.' : 'Bugün normal gün.') + (tas.length ? ' ' + tas.length + '\u00a0tekrar önümüzdeki günlere yayıldı.' : ''));
      yenile();
    });
  }
  function kapat(b) {
    return V.degistir('destek', function (d) { d.toparla = { v: 1, son: b.son, tarih: T.bugun(), secim: null, tasinan: [], geri: false }; }, {}).then(yenile);
  }
  function geri() {
    var k = kayit(); if (!k || k.geri) return Promise.resolve();
    var tas = Array.isArray(k.tasinan) ? k.tasinan : [], is = Promise.resolve();
    if (tip(tas, 'k')) is = is.then(function () { return V.degistir('konular', function (K) { geriAl(K, null, tas); }, {}); });
    if (tip(tas, 'y')) is = is.then(function () { return V.degistir('yanlislar', function (Y) { geriAl(null, Y, tas); }, []); });
    return is.then(function () {
      return V.degistir('destek', function (d) {
        if ((k.secim === '10' || k.secim === '25') && d.gunHedef && typeof d.gunHedef === 'object') {
          if (k.onceki != null) d.gunHedef[k.tarih] = k.onceki; else delete d.gunHedef[k.tarih];
          if (!Object.keys(d.gunHedef).length) delete d.gunHedef;
        }
        if (d.toparla) { d.toparla.geri = true; d.toparla.tasinan = []; }
      }, {});
    }).then(function () { ui.bildir('Geri alındı. Tekrar günlerin eski hâline döndü.'); yenile(); });
  }
  function neDegisti(k) {
    var tas = Array.isArray(k.tasinan) ? k.tasinan : [], dk = k.secim === '10' ? 10 : k.secim === '25' ? 25 : 0;
    ui.pencere({
      baslik: 'Ne değişti?',
      icerik: [
        dk ? el('p', 'Bugünkü hedefin ' + T.dkYaz(dk) + ' oldu. Yalnız bugün için; yarın olağan hedefine dönersin.') : null,
        tas.length ? el('p', (k.bugunde || 0) + '\u00a0tekrar bugünde kaldı. Şunlar yeni günlerine taşındı:') : el('p', 'Taşınan tekrar yok.'),
        tas.length ? el('ul', { class: 'yigin sik tp-liste' }, tas.slice(0, 30).map(function (m) {
          return el('li', el('b', (m.t === 'k' ? 'Konu tekrarı: ' : m.e ? 'Emin olamadığın doğru: ' : 'Yanlış: ') + (m.ad || '')), ' → ' + T.trTarih(m.yeni, { gun: true }));
        }), tas.length > 30 ? el('li', 've ' + (tas.length - 30) + '\u00a0tekrar daha') : null) : null,
        k.yerinde ? el('p', { class: 'ikincil' }, k.yerinde + '\u00a0tekrar için sınavdan önce boş gün kalmadı; onlar yerinde duruyor.') : null,
        ui.neden('Hiçbir kayıt silinmedi; yalnız tekrar günleri değişti.', 'Haftalık planın aynı duruyor; geçen günlerin planı bugüne eklenmedi.', { ad: 'Ayrıntı' })],
      eylemler: [{ ad: 'Kapat', tur: 'ikinci' }, { ad: 'Geri al', tur: 'ikinci', tikla: function () { geri(); } }]
    });
  }

  /* Kartı vakit.js çizer (toparlaKart); buradakiler düğmelerin işidir. */
  P.sec = sec; P.kapat = kapat; P.geri = geri; P.neDegisti = neDegisti; P._isler = isler;
})();
