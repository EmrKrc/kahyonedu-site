/* Kahyon Çalışma Masası · Haftalık plan ekranı.
   plan = {0..6: [{ders, dk}]} haftalık şablon (0 = Pazar); Bugün ekranı bu biçimi okur.
   Blok nesnesine ek alanlar: bas:'ISO' → bloğun plana yazıldığı gün (öncesi "yapılmadı" sayılmaz);
   hafta:'ISO Pazartesi' → yalnız o hafta geçerli ek blok ("planı bu haftaya uyarla");
   haftası geçen ek bloklar kendiliğinden silinir.
   Günlük süre sınırı ("müsait değilim"): destek.planSinir = {gün(0-6): dk}.
   Öneri kural tabanlıdır ve gerekçesiyle gösterilir; öğrenci onaylamadan hiçbir şey yazılmaz. Vardiya eki: vardiya.js (ekran açılınca yüklenir). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  var G = CM.gidisat = CM.gidisat || {};
  var SIRA = [1, 2, 3, 4, 5, 6, 0];       // Pazartesi → Pazar
  var elleAcik = false;

  function profil() { return V.al('profil', {}) || {}; }
  function lgsMi() { return profil().program === 'lgs'; }
  function hedefDk() { var h = profil().gunlukHedefDk; return h >= 15 ? h : 120; }
  function bes(x) { return Math.max(5, Math.round(x / 5) * 5); }
  function dersAd(kod) { return kod ? (S.dersAd(kod) || 'Ders') : 'Ders belirtilmedi'; }
  function planAl() {
    var p = V.al('plan', {}) || {}, o = {};
    SIRA.forEach(function (g) { o[g] = Array.isArray(p[g]) ? p[g].filter(function (b) { return b && b.dk > 0; }) : []; });
    return o;
  }
  /* "Haftayı böl" (son30.js) blokları tür taşır: yeni konu · tekrar · deneme. Etiket yalnız gösterimdir; kayıt biçimi aynı. */
  var TUR_AD = { konu: 'yeni konu', tekrar: 'tekrar', deneme: 'deneme' };
  function blokAd(b) { return b && b.tur && TUR_AD[b.tur] ? (b.tur === 'deneme' ? 'Deneme' : (b.ders ? dersAd(b.ders) + ' · ' : '') + TUR_AD[b.tur]) : dersAd(b && b.ders); }
  function planVar(p) { return SIRA.some(function (g) { return p[g].length > 0; }); }
  function sinirlar() { var s = (V.al('destek', {}) || {}).planSinir; return s && typeof s === 'object' ? s : {}; }
  function sinir(g) { var x = sinirlar()[g]; return typeof x === 'number' && x >= 0 ? x : null; }
  function dinlenmeGunleri() { return ((V.al('dinlenme', {}) || {}).haftaGunleri || []).slice(); }
  function gunTop(L) { return L.reduce(function (a, b) { return a + (b.dk > 0 ? b.dk : 0); }, 0); }
  function planYaz(fn) { return V.degistir('plan', function (p) { SIRA.forEach(function (g) { p[g] = Array.isArray(p[g]) ? p[g].filter(function (b) { return b && b.dk > 0; }) : []; }); fn(p); }, {}); }

  /* Haftası geçmiş "yalnız bu hafta" bloklarını siler. */
  function temizle() {
    var hb = T.haftaBasi(T.bugun()), p = V.al('plan'), eski = false;
    if (!p || typeof p !== 'object') return;
    SIRA.forEach(function (g) { if (Array.isArray(p[g]) && p[g].some(function (b) { return b && b.hafta && !b.bol && b.hafta < hb; })) eski = true; });
    if (eski) V.degistir('plan', function (x) { SIRA.forEach(function (g) { if (Array.isArray(x[g])) x[g] = x[g].filter(function (b) { return !(b && b.hafta && !b.bol && b.hafta < hb); }); }); }, {});   // "Haftayı böl" blokları kendiliğinden silinmez (yalnız sayılmaz: V.planBloklari)
  }

  /* {var, hb, planDk, yapilanDk, gunler:[Pzt..Paz {gun, iso, bloklar:[{ders, dersAd, dk, hafta}], planDk, yapilanDk, dinlenme, sinir}],
      dersler:[{ders, ad, planDk, yapilanDk}], planDisi:[{ders, ad, dk}], gecmisEksik: dk} */
  G.haftaPlani = function () {
    var bugun = T.bugun(), hb = T.haftaBasi(bugun), p = planAl(), h = S.haftaDk(hb), bugunIdx = T.gunFark(bugun, hb);
    var o = { var: planVar(p), hb: hb, planDk: 0, disDk: 0, disAdet: 0, yapilanDk: h.toplam, gunler: [], dersler: [], planDisi: [], gecmisEksik: 0 }, dm = {}, gecmis = {};
    SIRA.forEach(function (g, i) {
      var iso = T.ekle(hb, i), L = p[g].filter(function (b) { return !b.hafta || b.hafta === hb; });
      var dis = CM.disders ? CM.disders.olaylar(iso, iso) : [];
      var gun = { gun: g, iso: iso, dis: dis, disDk: dis.reduce(function (a, d) { return a + d.sure; }, 0), bloklar: L.map(function (b) { return { ders: b.ders || null, dersAd: dersAd(b.ders), dk: b.dk, hafta: b.hafta || null }; }), planDk: gunTop(L), yapilanDk: h.gunler[i], dinlenme: !!S.dinlenmeMi(iso), sinir: sinir(g) };
      o.planDk += gun.planDk; o.disDk += gun.disDk; o.disAdet += dis.length; o.gunler.push(gun);
      L.forEach(function (b) {
        var k = b.ders || '_genel';
        dm[k] = (dm[k] || 0) + b.dk;
        if (i < bugunIdx && !b.hafta && !(b.bas && b.bas > iso)) gecmis[k] = (gecmis[k] || 0) + b.dk;   // plana sonradan eklenen blok geçmiş günü borçlandırmaz
      });
    });
    Object.keys(dm).forEach(function (k) { o.dersler.push({ ders: k === '_genel' ? null : k, ad: dersAd(k === '_genel' ? null : k), planDk: dm[k], yapilanDk: h.dersler[k] || 0 }); });
    o.dersler.sort(function (a, b) { return b.planDk - a.planDk; });
    Object.keys(h.dersler).forEach(function (k) { if (!dm[k] && h.dersler[k] > 0) o.planDisi.push({ ders: k === '_genel' ? null : k, ad: dersAd(k === '_genel' ? null : k), dk: h.dersler[k] }); });
    Object.keys(gecmis).forEach(function (k) { o.gecmisEksik += Math.max(0, gecmis[k] - (h.dersler[k] || 0)); });
    o._gecmis = gecmis; o._yapilan = h.dersler;
    return o;
  };

  /* ---------- öneri ---------- */
  function zayifDersler() {
    var o = {};
    try {
      var Z = CM.takip && typeof CM.takip.zayifKonular === 'function' ? CM.takip.zayifKonular() : null;
      (Array.isArray(Z) ? Z : []).forEach(function (z) {
        if (!z) return;
        var d = z.ders || z.dersKod || null;
        if (!d) { var k = S.konu(typeof z === 'string' ? z : (z.id || z.konu || z.konuId)); d = k ? k.ders : null; }
        if (d) o[d] = (o[d] || 0) + 1;
      });
    } catch (e) { /* takip kolu yoksa ya da biçimi farklıysa zayıf konu bilgisi kullanılmaz */ }
    return o;
  }
  function sonIkiHafta() {
    var gunler = V.al('gunler', {}) || {}, bugun = T.bugun(), o = { toplam: 0, dersler: {} }, i;
    for (i = 0; i < 14; i++) ((gunler[T.ekle(bugun, -i)] || {}).oturumlar || []).forEach(function (x) { if (x && x.dk > 0) { o.toplam += x.dk; if (x.ders) o.dersler[x.ders] = (o.dersler[x.ders] || 0) + x.dk; } });
    return o;
  }
  /* ayar: {gunlukDk, blokDk} → {gunler:{g:[{ders, dk}]}, aciklama:[{ders, ad, blok, dk, nedenler:[]}], notlar:[], disarda:[ad], toplamDk} */
  function oner(ayar) {
    var dersler = S.dersler(), lgs = lgsMi(), tavan = lgs ? 180 : 360, enCokBlok = lgs ? 4 : 6, din = dinlenmeGunleri();
    var notlar = [], gunler = {}, kalan = {}, boylar = {}, toplamBlok = 0, uzadi = false;
    function boyTop(g) { return (boylar[g] || []).reduce(function (a, m) { return a + m; }, 0); }
    SIRA.forEach(function (g) {
      gunler[g] = [];
      if (din.indexOf(g) >= 0) { kalan[g] = 0; return; }
      var s = sinir(g), dis = CM.disders ? CM.disders.sablonDk(g) : 0, vt = VR('tavan') ? CM.vardiya.tavan(g) : null;
      var kap = Math.max(0, Math.min(ayar.gunlukDk, tavan, s != null ? s : 9999, vt != null ? vt : 9999) - dis);   // dışarıdan ders saatleri "müsait değilim" sayılır
      /* Bloklar seçilen boydadır; artan süre 15 dakika ve üstüyse kısa bir blok olur. Blok sayısı sınırı aşılırsa süre bloklara eşit bölünür. Günlük süre hiç aşılmaz. */
      var tam = Math.floor(kap / ayar.blokDk), ek = kap - tam * ayar.blokDk, n = kap < 15 ? 0 : tam + (ek >= 15 ? 1 : 0), i;
      boylar[g] = [];
      if (n > enCokBlok) { n = enCokBlok; uzadi = true; for (i = 0; i < n; i++) boylar[g].push(Math.floor(kap / n / 5) * 5); }
      else { for (i = 0; i < tam; i++) boylar[g].push(ayar.blokDk); if (n > tam) boylar[g].push(Math.floor(ek / 5) * 5); }
      kalan[g] = n; toplamBlok += n;
    });
    // Öğrencinin seçtiği haftalık gün sayısı aşılmaz: fazla günler boş kalır (önce süresi en kısa, eşitse haftanın sonundaki gün).
    var hedefGun = (V.al('profil', {}) || {}).haftaHedefGun; hedefGun = hedefGun >= 1 && hedefGun <= 7 ? Math.round(hedefGun) : 5;
    var acik = SIRA.filter(function (g) { return kalan[g] > 0; }), bosGun = [];
    if (acik.length > hedefGun) {
      acik.slice().sort(function (g1, g2) { return boyTop(g1) - boyTop(g2) || SIRA.indexOf(g2) - SIRA.indexOf(g1); })
        .slice(0, acik.length - hedefGun).forEach(function (g) { toplamBlok -= kalan[g]; kalan[g] = 0; bosGun.push(g); });
      bosGun.sort(function (g1, g2) { return SIRA.indexOf(g1) - SIRA.indexOf(g2); });
      notlar.push('Haftada ' + hedefGun + '\u00a0gün çalışmayı seçtiğin için ' + bosGun.map(function (g) { return T.GUN[g]; }).join(', ') + '\u00a0boş bırakıldı. Gün sayısını Ayarlar › Günlük hedef’ten değiştirebilirsin.');
    }
    if (ayar.gunlukDk > tavan) notlar.push('Öneride bir güne en çok ' + T.dkYaz(tavan) + ' yazdım' + (lgs ? '; okul ve ödevin yanında bu yaşta daha fazlası yorucu olur' : '') + '. İstersen sonra elle artırabilirsin.');
    if (uzadi) notlar.push('Bir güne en çok ' + enCokBlok + '\u00a0blok yazılır; süre bu yüzden daha uzun bloklara bölündü.');
    if (din.length) notlar.push('Dinlenme günlerin (' + din.map(function (g) { return T.GUN[g]; }).join(', ') + ') boş bırakıldı.');
    if (CM.disders && SIRA.some(function (g) { return CM.disders.sablonDk(g) > 0; })) notlar.push('Dışarıdan dersin olan günlerde çalışma süresi, ders süresi kadar azaltıldı; ders çalışma süresine sayılmaz.');
    if (SIRA.some(function (g) { return sinir(g) != null && din.indexOf(g) < 0; })) notlar.push('Müsait olmadığını söylediğin günlerde sınırın aşılmadı.');
    if (VR('oneriNotu') && CM.vardiya.oneriNotu()) notlar.push(CM.vardiya.oneriNotu());
    notlar.push('Plan yalnız çalışma süresini sayar. Bloklar arasına ' + (lgs ? '10' : '10–15') + '\u00a0dakika mola koy.');
    if (!dersler.length || !toplamBlok) return { gunler: gunler, aciklama: [], notlar: notlar, disarda: [], toplamDk: 0 };

    var iki = sonIkiHafta(), zayif = zayifDersler(), ortPay = 1 / dersler.length;
    var A = dersler.map(function (d) {
      var ihmal = iki.toplam > 0 && !(iki.dersler[d.kod] > 0), w = d.pay * (ihmal ? 1.5 : 1) * (zayif[d.kod] ? 1.3 : 1), N = [];
      if (d.payBilinen) { var y = Math.round(d.pay * 100); N.push(d.pay >= ortPay ? 'sınavdaki payı yüksek (yaklaşık %' + y + ')' : 'sınavdaki payı küçük (yaklaşık %' + (y < 1 ? '1’den az' : y) + ')'); }
      else N.push('soru sayısı kılavuzda ders ders verilmiyor; payı testin içinde eşit sayıldı');
      if (ihmal) N.push('son iki haftada hiç çalışılmadı');
      if (zayif[d.kod]) N.push('zayıf görünen ' + zayif[d.kod] + ' konun var');
      return { ders: d.kod, ad: d.ad, w: w, blok: 0, nedenler: N };
    }).sort(function (a, b) { return b.w - a.w; });
    var disarda = [], aktif = A;
    if (toplamBlok < A.length) { aktif = A.slice(0, toplamBlok); disarda = A.slice(toplamBlok).map(function (x) { return x.ad; }); }
    aktif.forEach(function (x) { x.blok = 1; });
    var artan = toplamBlok - aktif.length, wTop = aktif.reduce(function (a, x) { return a + x.w; }, 0) || 1;
    var paylar = aktif.map(function (x) { var p = artan * x.w / wTop; return { x: x, tam: Math.floor(p), kesir: p - Math.floor(p) }; });
    paylar.forEach(function (p) { p.x.blok += p.tam; artan -= p.tam; });
    paylar.sort(function (a, b) { return b.kesir - a.kesir; }).forEach(function (p) { if (artan > 0) { p.x.blok++; artan--; } });
    // yerleştir: aynı ders farklı günlere yayılır; en boş güne
    var kay = 0;
    aktif.slice().sort(function (a, b) { return b.blok - a.blok; }).forEach(function (x) {
      for (var i = 0; i < x.blok; i++) {
        var aday = SIRA.map(function (g, j) { return { g: g, j: (j + kay) % 7 }; }).filter(function (c) { return kalan[c.g] > 0; })
          .sort(function (c1, c2) {
            var v1 = gunler[c1.g].some(function (b) { return b.ders === x.ders; }) ? 1 : 0, v2 = gunler[c2.g].some(function (b) { return b.ders === x.ders; }) ? 1 : 0;
            return v1 - v2 || kalan[c2.g] - kalan[c1.g] || c1.j - c2.j;
          });
        if (!aday.length) break;
        var g = aday[0].g; gunler[g].push({ ders: x.ders, dk: boylar[g].shift(), bas: T.bugun(), _w: x.w }); kalan[g]--; kay += 2;
      }
    });
    var toplamDk = 0;
    SIRA.forEach(function (g) { gunler[g].sort(function (a, b) { return b._w - a._w; }); gunler[g].forEach(function (b) { delete b._w; toplamDk += b.dk; }); });
    aktif.forEach(function (x) { x.dk = 0; SIRA.forEach(function (g) { gunler[g].forEach(function (b) { if (b.ders === x.ders) x.dk += b.dk; }); }); });
    return { gunler: gunler, aciklama: aktif, notlar: notlar, disarda: disarda, toplamDk: toplamDk };
  }
  function onerPencere() {
    var lgs = lgsMi(), mevcut = planVar(planAl());
    var blokDk = lgs ? 30 : 45, oneri = null;
    var gunluk = ui.sayiAlani({ deger: hedefDk(), min: 15, max: 600, adim: 15, etiket: 'Günlük çalışma süresi', birim: 'dakika', degisti: ciz });
    var blok = ui.cipSecim({ etiket: 'Bir blok', secili: blokDk, secenekler: (lgs ? [20, 30, 40] : [30, 45, 60]).map(function (m) { return { deger: m, ad: m + '\u00a0dk' }; }), degisti: function (v) { if (v) { blokDk = v; ciz(); } } });
    var sonuc = el('div', { class: 'yigin', 'aria-live': 'polite' });
    function ciz() {
      oneri = oner({ gunlukDk: gunluk.al(), blokDk: blokDk });
      ui.bosalt(sonuc);
      if (!oneri.toplamDk) { sonuc.appendChild(ui.bilgi('Bu ayarlarla plana yazılacak süre çıkmadı. Günlük süreyi artır ya da gün sınırlarını gözden geçir.', 'uyari')); return; }
      sonuc.appendChild(el('h3', 'Önerilen hafta · toplam ' + T.dkYaz(oneri.toplamDk)));
      sonuc.appendChild(el('div', { class: 'gd-oneri-gunler' }, SIRA.map(function (g) {
        var L = oneri.gunler[g];
        return el('div', { class: 'gd-oneri-gun' }, el('b', T.GUN[g]),
          L.length ? el('ul', L.map(function (b) { return el('li', dersAd(b.ders) + '\u00a0·\u00a0' + b.dk + '\u00a0dk'); })) : el('span', { class: 'ikincil' }, dinlenmeGunleri().indexOf(g) >= 0 ? 'Dinlenme günü' : 'Boş'));
      })));
      sonuc.appendChild(ui.akordeon('Neden bu dağılım?', [
        el('ul', { class: 'madde-liste' }, oneri.aciklama.map(function (x) { return el('li', ui.simge('oksag', { boyut: 18 }), el('span', el('b', x.ad + ' · ' + x.blok + '\u00a0blok (' + T.dkYaz(x.dk) + '): '), x.nedenler.join('; ') + '.')); })),
        oneri.disarda.length ? el('p', { class: 'ikincil' }, 'Bu hafta yer kalmayan dersler: ' + oneri.disarda.join(', ') + '. Günlük süreyi artırırsan ya da blokları kısaltırsan onlar da girer.') : null,
        el('ul', { class: 'yigin sik ikincil' }, oneri.notlar.map(function (n) { return el('li', n); }))
      ], { acik: true }));
    }
    ciz();
    ui.pencere({
      baslik: 'Planı benim için öner', genis: true,
      icerik: [
        ui.neden('Onaylamadan hiçbir şey yazılmaz; sonra her bloğu değiştirebilirsin.', 'Öneri; günlük süreni, dinlenme günlerini, derslerin sınavdaki payını ve son iki haftadaki çalışmanı kullanır. Önce her derse bir blok yazılır; artan bloklar payı yüksek ve geride kalan derslere gider.', { ad: 'Nasıl önerilir?' }),
        el('div', { class: 'form-izgara' }, ui.alan('Günlük çalışma süresi', gunluk), ui.alan('Bir blok', blok)),
        sonuc],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: mevcut ? 'Planımın yerine koy' : 'Bu planı kullan', tur: 'ana', tikla: function () {
        if (!oneri || !oneri.toplamDk) return false;
        var yedek = JSON.parse(JSON.stringify(V.al('plan', {}) || {})), yeni = {};
        SIRA.forEach(function (g) { yeni[g] = oneri.gunler[g]; });
        var yazilan = JSON.parse(JSON.stringify(yeni));
        return V.koy('plan', yeni).then(function () {
          ui.bildir('Haftalık planın yazıldı.', { geriAl: function () { V.farkiKoy('plan', yazilan, yedek).then(function () { CM.ekran.yenile(); }); } });
          CM.ekran.yenile();
        });
      } }]
    });
  }

  /* ---------- planı bu haftaya uyarla ---------- */
  function uyarlaHesap() {
    var hp = G.haftaPlani(), bugun = T.bugun(), bugunIdx = T.gunFark(bugun, hp.hb), lgs = lgsMi();
    var blokDk = lgs ? 30 : 45, ekTavan = lgs ? 40 : 60, gunTavan = lgs ? 180 : 360, eksik = [], ekler = [], sigmadi = 0;
    Object.keys(hp._gecmis).forEach(function (k) { var e = hp._gecmis[k] - (hp._yapilan[k] || 0); if (e >= 10) eksik.push({ ders: k === '_genel' ? null : k, dk: bes(e) }); });
    eksik.sort(function (a, b) { return b.dk - a.dk; });
    var kap = {};
    hp.gunler.forEach(function (g, i) {
      if (i < bugunIdx || g.dinlenme) return;
      var sabit = g.bloklar.filter(function (b) { return !b.hafta; }).reduce(function (a, b) { return a + b.dk; }, 0);
      var ust = Math.max(0, Math.min(g.sinir != null ? g.sinir : 9999, gunTavan) - (g.disDk || 0));
      kap[i] = Math.max(0, Math.min(ekTavan, ust - Math.max(sabit, i === bugunIdx ? g.yapilanDk : 0)));
    });
    eksik.forEach(function (e) {
      var kalan = e.dk, kullanilan = {};
      while (kalan >= 10) {
        var aday = Object.keys(kap).filter(function (i) { return kap[i] >= 10 && !kullanilan[i]; }).sort(function (a, b) { return kap[b] - kap[a] || a - b; });
        if (!aday.length) break;
        var i = +aday[0], dk = Math.min(kalan, blokDk, kap[i]);
        dk = Math.max(10, Math.floor(dk / 5) * 5);
        ekler.push({ i: i, gun: hp.gunler[i].gun, iso: hp.gunler[i].iso, ders: e.ders, dk: dk });
        kap[i] -= dk; kalan -= dk; kullanilan[i] = 1;
      }
      if (kalan > 0) sigmadi += kalan;
    });
    ekler.sort(function (a, b) { return a.i - b.i; });
    return { hb: hp.hb, eksik: eksik, ekler: ekler, sigmadi: sigmadi };
  }
  function uyarlaPencere() {
    var u = uyarlaHesap();
    var icerik;
    if (!u.ekler.length) {
      icerik = [el('p', u.eksik.length ? 'Kalan süre var ama bu haftada yer yok; yeni hafta Pazartesi başlar.' : 'Haftanın geçen günlerinde planından geride kalan bir ders yok.')];
    } else {
      icerik = [
        ui.neden('Yapılamayan süre, kalan günlere küçük bloklar olarak eklenir.', 'Şablonun değişmez; bu bloklar yalnız bu hafta geçerlidir.', { ad: 'Şablonum değişir mi?' }),
        el('ul', { class: 'madde-liste' }, u.ekler.map(function (e) { return el('li', ui.simge('arti', { boyut: 18 }), el('span', el('b', T.gunAd(e.iso) + ': '), dersAd(e.ders) + '\u00a0·\u00a0' + e.dk + '\u00a0dk')); })),
        u.sigmadi >= 10 ? el('p', { class: 'ikincil' }, T.dkYaz(u.sigmadi) + ' bu haftaya sığmadı. Sorun değil; yeni hafta Pazartesi başlar.') : null];
    }
    ui.pencere({
      baslik: 'Planı bu haftaya uyarla', icerik: icerik,
      eylemler: u.ekler.length ? [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Kalan günlere ekle', tur: 'ana', tikla: function () {
        var yedek = JSON.parse(JSON.stringify(V.al('plan', {}) || {})), yazilan;
        return planYaz(function (p) {
          SIRA.forEach(function (g) { p[g] = p[g].filter(function (b) { return !(b && b.hafta === u.hb && !b.bol); }); });
          u.ekler.forEach(function (e) { p[e.gun].push({ ders: e.ders, dk: e.dk, hafta: u.hb }); });
          yazilan = JSON.parse(JSON.stringify(p));
        }).then(function () {
          ui.bildir('Bu haftaya ' + u.ekler.length + ' ek blok yazıldı.', { geriAl: function () { V.farkiKoy('plan', yazilan, yedek).then(function () { CM.ekran.yenile(); }); } });
          CM.ekran.yenile();
        });
      } }] : [{ ad: 'Tamam', tur: 'ana' }]
    });
  }

  /* ---------- blok ekle / düzelt ---------- */
  function blokPencere(gun, indeks) {
    var p = planAl(), eski = indeks != null ? p[gun][indeks] : null, lgs = lgsMi();
    var dersler = S.dersler().map(function (d) { return { deger: d.kod, ad: d.ad }; });
    if (eski && eski.ders && !dersler.some(function (d) { return d.deger === eski.ders; })) dersler.push({ deger: eski.ders, ad: dersAd(eski.ders) });
    var ders = ui.secim({ secenekler: dersler, bosAd: 'Ders belirtmeden', secili: eski ? (eski.ders || '') : '' });
    var kitapSec = CM.kaynak && CM.kaynak.blokKitap ? CM.kaynak.blokKitap(ders, eski && eski.kitap) : null;   // isteğe bağlı kitap (kaynak.js)
    var dk = ui.sayiAlani({ deger: eski ? eski.dk : (lgs ? 30 : 45), min: 10, max: 240, adim: 5, etiket: 'Süre', birim: 'dakika' });
    var hizli = ui.hazirSure(dk, lgs ? [20, 30, 40] : [30, 45, 60, 90]);
    var gunSec = ui.secim({ secenekler: SIRA.map(function (g) { return { deger: String(g), ad: T.GUN[g] }; }), secili: String(gun) });
    var siraSec = eski && p[gun].length > 1 ? ui.secim({ secenekler: p[gun].map(function (b, i) { return { deger: String(i), ad: (i + 1) + '. sırada' }; }), secili: String(indeks) }) : null;
    var eylemler = [{ ad: 'Vazgeç', tur: 'ikinci' }];
    function cikar(x) { var i = x[gun].indexOf(eski); if (i >= 0) x[gun].splice(i, 1); }      // sıra numarasıyla değil kendisiyle: pencere açıkken öbür sekmede silinen blok sırayı kaydırır
    if (eski) eylemler.push({ ad: 'Sil', tur: 'sade', tikla: function () {
      var yedek = JSON.parse(JSON.stringify(eski));
      return planYaz(cikar).then(function () {
        ui.bildir('Blok silindi.', { geriAl: function () { planYaz(function (x) { x[gun].splice(Math.min(indeks, x[gun].length), 0, yedek); }).then(function () { CM.ekran.yenile(); }); } });
        CM.ekran.yenile();
      });
    } });
    eylemler.push({ ad: eski ? 'Kaydet' : 'Ekle', tur: 'ana', tikla: function () {
      var yg = +gunSec.value, b = { ders: ders.value || null, dk: dk.al(), bas: eski ? (eski.bas || undefined) : T.bugun() };
      if (!b.bas) delete b.bas;
      if (eski && eski.hafta) b.hafta = eski.hafta;
      if (eski && eski.tur) b.tur = eski.tur;
      if (eski && eski.bol) b.bol = eski.bol;
      var kid = kitapSec ? kitapSec.al() : null; if (kid) b.kitap = kid;
      return planYaz(function (x) {
        if (eski) cikar(x);
        if (eski && yg === gun) x[gun].splice(siraSec ? Math.min(+siraSec.value, x[gun].length) : indeks, 0, b);
        else x[yg].push(b);
      }).then(function () {
        ui.bildir(eski ? (yg !== gun ? 'Blok ' + T.GUN[yg] + ' gününe taşındı.' : 'Blok düzeltildi.') : T.GUN[yg] + ' gününe ' + (b.ders ? dersAd(b.ders) : b.dk + '\u00a0dk’lık blok') + ' eklendi.');
        CM.ekran.yenile();
      });
    } });
    ui.pencere({
      baslik: eski ? 'Bloğu düzelt' : T.GUN[gun] + ' gününe blok ekle',
      icerik: [ui.alan('Ders', ders), kitapSec ? kitapSec.oge : null, ui.alan('Süre', el('div', { class: 'yigin' }, dk, hizli)),
        el('div', { class: 'form-izgara' }, ui.alan('Gün', gunSec), siraSec ? ui.alan('Gün içindeki sırası', siraSec) : null),
        eski ? el('p', { class: 'ikincil' }, 'Günü değiştirirsen blok o güne taşınır.') : null,
        eski && eski.hafta ? el('p', { class: 'ikincil' }, 'Bu blok yalnız bu hafta için eklendi; hafta bitince kendiliğinden kalkar.') : null],
      eylemler: eylemler
    });
  }

  /* ---------- kartlar ---------- */
  function gecmisSay(hp) { return Math.max(1, Object.keys(hp._gecmis).filter(function (k) { return hp._gecmis[k] > (hp._yapilan[k] || 0); }).length); }
  /* Blok geçen bir güne bugün (ya da o günden sonra) yazıldıysa o gün için borç sayılmaz (haftaPlani); cümle de öyle desin. */
  function yeniPlanMi(hp, bugunIdx) { var p = planAl(); return hp.gunler.some(function (g, i) { return i < bugunIdx && (p[g.gun] || []).some(function (b) { return b && !b.hafta && b.bas && b.bas > g.iso; }); }); }
  function haftaKart(hp) {
    var bugun = T.bugun(), bugunIdx = T.gunFark(bugun, hp.hb);
    var kart = el('section', { class: 'kart', 'aria-label': 'Bu hafta: plan ve gerçekleşen' }, ui.baslik('takvim', 'Bu hafta'));
    var planli = hp.dersler.reduce(function (a, d) { return a + Math.min(d.planDk, d.yapilanDk); }, 0);
    kart.appendChild(el('p', 'Planın ', el('b', T.dkYaz(hp.planDk)), '; şimdiye kadar ', el('b', T.dkYaz(hp.yapilanDk)), ' çalıştın.' + (bugunIdx < 6 ? ' Haftanın bitmesine ' + (6 - bugunIdx) + '\u00a0gün var.' : '')));
    kart.appendChild(ui.cubuk(hp.planDk ? planli / hp.planDk : 0, { etiket: 'Planın gerçekleşen bölümü' }));
    if (hp.disAdet) kart.appendChild(el('p', { class: 'gd-plan-dis' }, ui.simge('kisi', { boyut: 18 }), el('span', el('b', 'Dışarıdan ders: ' + T.dkYaz(hp.disDk)), ' (' + hp.disAdet + '\u00a0ders). Ayrı satırdır; çalışma süreni ve plan oranını etkilemez.')));
    function dersSatir(d) {
      var tamam = d.yapilanDk >= d.planDk;
      return el('div', { class: 'satir gd-plan-ders' },
        el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, d.ad), ui.cubuk(d.planDk ? d.yapilanDk / d.planDk : 0, { etiket: d.ad + ' planının gerçekleşen bölümü' })),
        el('span', { class: 'satir-sag' }, d.yapilanDk + ' / ' + d.planDk + '\u00a0dk', tamam ? ui.simge('tik', { boyut: 18 }) : el('span', { class: 'gd-tik-yer', 'aria-hidden': 'true' }), tamam ? el('span', { class: 'gizli' }, ' tamam') : null));
    }
    // Önce çalışılanlar, sonra planı büyük olanlar; uzun liste açılır bölümde kalır.
    var D = hp.dersler.slice().sort(function (a, b) { return (b.yapilanDk > 0) - (a.yapilanDk > 0) || b.planDk - a.planDk; });
    kart.appendChild(el('div', { class: 'liste' }, D.slice(0, 6).map(dersSatir)));
    if (D.length > 6) kart.appendChild(ui.akordeon('Diğer ' + (D.length - 6) + '\u00a0ders', el('div', { class: 'liste' }, D.slice(6).map(dersSatir))));
    if (hp.planDisi.length) kart.appendChild(el('p', { class: 'ikincil' }, 'Plan dışında çalıştıkların: ' + hp.planDisi.map(function (d) { return d.ad + ' ' + T.dkYaz(d.dk); }).join(', ') + '.'));
    if (hp.gecmisEksik >= 15 && bugunIdx <= 6) {
      kart.appendChild(ui.kutu('ipucu', T.dkYaz(bes(hp.gecmisEksik)) + ' planda kaldı', el('div', { class: 'yigin sik' },
        el('p', 'Geçen günlerin planından ' + gecmisSay(hp) + '\u00a0derste kalan süre. İstersen önündeki günlere dağıtalım.'),
        el('div', ui.dugme('Planı uyarla', { tur: 'ikinci', simge: 'duzen', tikla: uyarlaPencere })))));
    } else if (hp.planDk && bugunIdx > 0) kart.appendChild(el('p', { class: 'ikincil' }, yeniPlanMi(hp, bugunIdx) ? 'Planın yeni; yazdığın günden önceki günler geride kalmış sayılmaz.' : 'Haftanın geçen günlerinde planından geride kalan ders yok.'));
    return kart;
  }
  function sablonKart(hp) {
    var bugun = T.bugun(), din = dinlenmeGunleri(), P0 = planAl();
    var sablonDk = SIRA.reduce(function (a, g) { return a + gunTop((P0[g] || []).filter(function (b) { return b && !b.hafta; })); }, 0), ekDk = hp.planDk - sablonDk;      // yalnız bu haftaya eklenen bloklar şablona sayılmaz
    var kart = el('section', { class: 'kart', 'aria-label': 'Haftalık şablon' },
      el('div', { class: 'kart-ust' }, ui.baslik('duzen', 'Haftalık şablonun'), ui.rozet('Haftada ' + T.dkYaz(sablonDk))),
      el('p', { class: 'ikincil' }, 'Bir bloğa dokun: değiştir, taşı ya da sil.' + (ekDk > 0 ? ' Yalnız bu haftaya eklenen: ' + T.dkYaz(ekDk) + '.' : '')));
    kart.appendChild(el('div', { class: 'gd-plan-gunler' }, hp.gunler.map(function (g) {
      var p = planAl()[g.gun], asim = g.sinir != null && g.planDk > g.sinir, dinGun = din.indexOf(g.gun) >= 0;
      return el('div', { class: 'gd-plan-gun' + (g.iso === bugun ? ' gd-simdi' : ''), role: 'group', 'aria-label': T.GUN[g.gun] },
        el('div', { class: 'gd-plan-gun-ust' },
          el('h3', T.GUN[g.gun]),
          g.iso === bugun ? ui.rozet('bugün', 'iyi') : null,
          dinGun ? ui.rozet('dinlenme', 'mavi') : null,
          el('span', { class: 'ikincil' }, g.planDk ? T.dkYaz(g.planDk) : 'boş')),
        g.dis && g.dis.length ? el('div', { class: 'gd-plan-bloklar' }, g.dis.map(function (o) {
          var ad = o.ders && o.ders.ders ? dersAd(o.ders.ders) : null, tur = CM.disders.turAd(o.ders);
          return el('button', { type: 'button', class: 'gd-plan-blok dis', 'aria-label': T.GUN[g.gun] + ', ' + T.saatYaz(o.saat) + ', ' + tur.toLocaleLowerCase('tr') + (ad ? ', ' + ad : '') + ', ' + o.sure + '\u00a0dakika: aç', onclick: function () { CM.disders.dersPencere(o); } },
            el('span', { class: 'gd-plan-blok-ad' }, T.saatYaz(o.saat) + ' · ' + tur + (ad ? ' · ' + ad : '')), el('span', { class: 'gd-plan-blok-dk rakam' }, o.sure + '\u00a0dk'), el('span', { class: 'ikincil' }, 'dışarıdan ders'));
        })) : null,
        g.sinir != null ? el('span', { class: asim ? 'uyari-satir' : 'ikincil' }, asim ? 'Sınırın ' + g.sinir + '\u00a0dk; plan ' + g.planDk + '\u00a0dk.' : 'Sınır ' + g.sinir + '\u00a0dk') : null,
        p.length ? el('div', { class: 'gd-plan-bloklar' }, p.map(function (b, i) {
          if (b.hafta && b.hafta !== hp.hb) return null;
          return el('button', { type: 'button', class: 'gd-plan-blok' + (b.hafta ? ' ek' : ''), 'aria-label': T.GUN[g.gun] + ', ' + blokAd(b) + ', ' + b.dk + '\u00a0dakika' + (b.hafta ? ', yalnız bu hafta' : '') + ': düzelt, taşı ya da sil', onclick: function () { blokPencere(g.gun, i); } },
            el('span', { class: 'gd-plan-blok-ad' }, blokAd(b)), el('span', { class: 'gd-plan-blok-dk rakam' }, b.dk + '\u00a0dk'), b.hafta ? el('span', { class: 'ikincil' }, 'yalnız bu hafta') : null, b.kitap && CM.kaynak && CM.kaynak.blokEtiket && CM.kaynak.blokEtiket(b.kitap) ? el('span', { class: 'ikincil' }, CM.kaynak.blokEtiket(b.kitap)) : null);
        })) : null,
        VR('gunEk') ? CM.vardiya.gunEk(g) : null,
        ui.dugme('Blok ekle', { tur: 'sade', simge: 'arti', etiket: T.GUN[g.gun] + ' gününe blok ekle', tikla: function () { blokPencere(g.gun, null); } }));
    })));
    kart.appendChild(el('div', { class: 'dugmeler' },
      ui.dugme('Planı benim için öner', { tur: 'ikinci', simge: 'lamba', tikla: onerPencere }),
      hp.var ? ui.dugme('Planı temizle', { tur: 'sade', simge: 'cop', tikla: function () {
        var yedek = JSON.parse(JSON.stringify(V.al('plan', {}) || {}));
        ui.onayla({ baslik: 'Plan temizlensin mi?', metin: 'Haftalık planındaki bütün bloklar silinir. Çalışma kayıtların yerinde kalır.', evet: 'Temizle', hayir: 'Vazgeç', tehlike: true }).then(function (e) { if (e) V.koy('plan', {}).then(function () { elleAcik = false; ui.bildir('Haftalık plan temizlendi.', { geriAl: function () { V.farkiKoy('plan', {}, yedek).then(function () { CM.ekran.yenile(); }); } }); CM.ekran.yenile(); }); });
      } }) : null));
    return kart;
  }
  /* Çalışma planı yokken de dışarıdan dersler haftada sabit blok olarak görünür */
  function disDersKart(hp) {
    var kart = el('section', { class: 'kart', 'aria-label': 'Bu hafta dışarıdan derslerin' },
      el('div', { class: 'kart-ust' }, ui.baslik('kisi', 'Dışarıdan derslerin'), ui.rozet('Bu hafta ' + T.dkYaz(hp.disDk), 'mavi')),
      el('p', { class: 'ikincil' }, 'Bu saatler sabittir; öneri ve plan bu saatlerde çalışma yazmaz.'));
    kart.appendChild(el('div', { class: 'liste' }, [].concat.apply([], hp.gunler.map(function (g) { return g.dis; })).map(function (o) {
      return ui.satir({ simge: 'kisi', baslik: CM.disders.turAd(o.ders) + (o.ders.ders ? ' · ' + dersAd(o.ders.ders) : ''), alt: T.gunAd(o.tarih) + ' · ' + T.saatYaz(o.saat) + ' · ' + o.sure + '\u00a0dk', tikla: function () { CM.disders.dersPencere(o); } });
    })));
    return kart;
  }
  function sinirKart() {
    var S0 = sinirlar(), dolu = SIRA.some(function (g) { return sinir(g) != null; });
    var sec = [['', 'Sınır yok'], ['0', 'Hiç müsait değilim'], ['30', '30 dk'], ['45', '45 dk'], ['60', '1 saat'], ['90', '1 sa 30 dk'], ['120', '2 saat'], ['180', '3 saat'], ['240', '4 saat']];
    return ui.akordeon('Müsait olmadığım günler (okul, ' + (CM.kucukMu && CM.kucukMu(V.al('profil', {}) || {}) ? '' : 'iş, ') + 'kurs)', [
      ui.neden('Bir günde en çok ne kadar çalışabileceğini seç.', 'Öneri bu sınırı aşmaz; elle eklediğin bloklar aşarsa o günde küçük bir not görürsün.'),
      el('div', { class: 'form-izgara' }, SIRA.map(function (g) {
        return ui.alan(T.GUN[g], ui.secim({ secenekler: sec, secili: S0[g] != null ? String(S0[g]) : '', degisti: function (v) {
          V.degistir('destek', function (d) { if (!d.planSinir || typeof d.planSinir !== 'object') d.planSinir = {}; if (v === '') delete d.planSinir[g]; else d.planSinir[g] = +v; }, {}).then(function () { CM.ekran.yenile(); });
        } }));
      })), VR('giris') ? CM.vardiya.giris() : null], { acik: dolu });
  }

  function VR(ad) { return !!(CM.vardiya && CM.vardiya[ad]); }
  var vSoz = null;
  function ciz(kap, param, vDenendi) {
    if (!VR('kart') && !vDenendi) {
      vSoz = vSoz || new Promise(function (coz) {
        var b = document.createElement('script'); b.src = CM.KOK + 'js/ogrenci/vardiya.js';
        b.onload = b.onerror = function () { if (!VR('kart')) { vSoz = null; if (b.parentNode) b.parentNode.removeChild(b); } coz(); };
        document.head.appendChild(b);
      });
      vSoz.then(function () { if (kap.isConnected && CM.ekran.aktif() === 'plan') { ui.bosalt(kap); ciz(kap, param, true); } });
      return;
    }
    temizle();
    if (!S.hazir) {
      kap.appendChild(ui.kutu('dikkat', 'Sınav bilgileri yüklenemedi', el('div', { class: 'yigin sik' }, el('p', 'İnternete bağlıyken yeniden dene.'), el('div', ui.dugme('Yeniden dene', { tikla: function () { S.yenidenYukle().then(function () { CM.ekran.yenile(); }); } })))));
      return;
    }
    if (!S.aktif()) {
      kap.appendChild(ui.kart(null, ui.bos({ simge: 'hedef', baslik: 'Önce sınavını seç', metin: 'Haftalık plan, hazırlandığın sınavın derslerinden kurulur.', eylem: { ad: 'Sınavını seç', tikla: function () { CM.ekran.git('ayarlar', 'profil'); } } })));
      return;
    }
    var hp = G.haftaPlani(), vk = VR('kart') ? CM.vardiya.kart() : null;
    if (!hp.var && !elleAcik) {
      kap.appendChild(ui.kart(null,
        ui.bos({ simge: 'takvim', baslik: 'Haftanı bir kez kur', metin: 'Hangi gün hangi derse çalışacağını bir kez yaz; her gün yeniden düşünme.', eylem: { ad: 'Planı benim için öner', tikla: onerPencere } }),
        el('div', { class: 'gd-orta' }, ui.dugme('Günleri kendim doldurayım', { tur: 'sade', tikla: function () { elleAcik = true; CM.ekran.yenile(); } }))));
      if (hp.disAdet) kap.appendChild(disDersKart(hp));
      if (vk) kap.appendChild(vk);
      kap.appendChild(sinirKart());
      return;
    }
    var hk = hp.var && CM.hatirlat ? CM.hatirlat.kart() : null;   // geniş ekranda sağ sütun boş kalmasın: hatırlatma kartı sağda durur
    if (hp.var) kap.appendChild(el('div', { class: 'izgara iki gd-ust-hiza gd-plan-ust' }, haftaKart(hp),
      el('div', { class: 'yigin genis' }, sinirKart(), ui.kutu('ipucu', 'Plan bir çerçevedir, sınav değil', 'Tutmayan haftada planı küçültmek de bir çözümdür.', { neden: 'Tutmayan hafta, planın sana uymadığını gösterir; küçük ama tutan plan daha çok işe yarar.' }), hk)));
    if (vk) kap.appendChild(vk);
    kap.appendChild(hp.var ? CM.acilir.kart(sablonKart(hp), { ekran: 'plan', kod: 'sablon', ilk: true }) : sablonKart(hp));
    if (!hp.var) kap.appendChild(sinirKart());
  }

  if (V && V.hazirla) { try { V.hazirla().then(temizle, function () { }); } catch (e) { /* yok say */ } }
  if (CM.olay) CM.olay.dinle('gun', temizle);
  CM.ekran.kaydet({ kod: 'plan', ad: 'Haftalık plan', kisaAd: 'Plan', simge: 'takvim', sira: 50, grup: 'daha', ciz: ciz });
})();
