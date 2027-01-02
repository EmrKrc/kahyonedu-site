/* Kahyon Çalışma Masası · Denemeler ekranı.
   Deneme kaydı (oturum → test/ders D-Y-B → net), liste + ayrıntı, net gidişi, "sakin bakış" ve deneme sonrası
   üç soruluk değerlendirme, deneme öncesi hazırlık listesi. Netten puan HESAPLANMAZ.
   Kayıt biçimi (mimari §2): denemeler = [{id, tarih, ad, oturum, sonuc:{kod:{d,y,b}}, not}]
   Ek alanlar: program (kayıt anındaki program kodu), kural (kaç yanlış bir doğruyu götürür),
               bakis:{sure:'yetti|ucu|yetmedi'|null, takildi: birim kodu|null, degisim:'', zaman:'ISO'}
   "oturum": programın oturum kodu ya da 'tum' (bütün oturumlar birlikte).
   Deneme soruları `testler`e kopyalanmaz; günlük soru sayısı CM.gidisat.denemeOzet().gunSoru'dan okunur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  var G = CM.gidisat = CM.gidisat || {};

  var secOturum = null;     // listede seçili oturum türü
  var secBirim = null;      // ders grafiğinde seçili ders
  var yeniKayit = null;     // az önce kaydedilen denemenin kimliği (değerlendirme kartı açık gelsin)

  function num(x) { return typeof x === 'number' && isFinite(x); }
  function yuv(x) { return Math.round(x * 100) / 100; }
  function netYaz(n) { return ui.sayi(yuv(n)); }
  function farkYaz(f) { return (f > 0 ? '+' : f < 0 ? '−' : '') + ui.sayi(Math.abs(yuv(f))); }
  function kisaAd(ad) { return String(ad || '').split(' · ')[0].split(' – ')[0].trim(); }
  /* Deneme kaynağı (isteğe bağlı; eski kayıtlarda alan yoktur → "belirtilmedi"). Yalnız cihazda durur, paylaşıma girmez. */
  var KAYNAKLAR = [{ deger: 'mebi', ad: 'MEBİ' }, { deger: 'okul', ad: 'Okul' }, { deger: 'yayin', ad: 'Yayınevi' }, { deger: 'diger', ad: 'Diğer' }];
  function kaynakKodu(x) { for (var i = 0; i < KAYNAKLAR.length; i++) if (KAYNAKLAR[i].deger === x) return x; return null; }
  function kaynakAd(x) { for (var i = 0; i < KAYNAKLAR.length; i++) if (KAYNAKLAR[i].deger === x) return KAYNAKLAR[i].ad; return 'belirtilmedi'; }
  function denemeler() { var L = V.al('denemeler', []); return Array.isArray(L) ? L : []; }
  var gosterDeneme = 20;   // liste çok uzarsa ilk çizim hızlı kalsın; "Daha eski" ile 30'ar açılır

  /* ---------- sınav yapısı: deneme hangi birimlerle girilir ---------- */
  function dersSoru(t, d) {
    if (num(d.soru)) return d.soru;
    if (num(d.yuzde) && num(t.soru)) { var x = t.soru * d.yuzde / 100; return Math.abs(x - Math.round(x)) < 1e-9 ? Math.round(x) : null; }
    return null;
  }
  /* {program, kural, oturumlar:[{kod, ad, kisa, sure, birimler:[{kod, ad, soru|null, test, testAd, oturum, tur:'ders|test'}]}], harita:{kod:birim}, testler:{testKod:{ad, soru, oturum}}} | null
     Kural: testin bütün derslerinin soru sayısı biliniyorsa ders ders, bilinmiyorsa test düzeyinde girilir. */
  function yapi() {
    if (!S.hazir) return null;
    var a = S.aktif(); if (!a) return null;
    var dersAd = {}; a.dersler.forEach(function (d) { dersAd[d.kod] = d.ad; });
    var harita = {}, testler = {}, adSay = {};
    var oturumlar = a.oturumlar.map(function (o) {
      var B = [];
      (o.testler || []).forEach(function (t) {
        var L = (t.dersler || []).filter(function (d) { return d && d.kod; });
        var sor = L.map(function (d) { return dersSoru(t, d); });
        var top = sor.reduce(function (x, y) { return x + (y || 0); }, 0);
        testler[t.kod] = { kod: t.kod, ad: t.ad, soru: num(t.soru) ? t.soru : null, oturum: o.kod };
        if (L.length > 1 && sor.every(function (x) { return x != null; }) && (!num(t.soru) || top === t.soru)) {
          L.forEach(function (d, i) { B.push({ kod: d.kod, ad: dersAd[d.kod] || d.ad || d.kod, soru: sor[i], yak: !num(d.soru), test: t.kod, testAd: t.ad, oturum: o.kod, tur: 'ders' }); });   // yak: sayı kılavuzdaki yaklaşık yüzdeden
        } else {
          var tek = L.length === 1, kod = tek ? L[0].kod : t.kod;
          B.push({ kod: kod, ad: tek ? (dersAd[kod] || t.ad) : t.ad, soru: num(t.soru) ? t.soru : (tek ? sor[0] : null), test: t.kod, testAd: t.ad, oturum: o.kod, tur: 'test' });
        }
      });
      return { kod: o.kod, ad: o.ad, kisa: kisaAd(o.ad), sure: num(o.sure) ? o.sure : null, birimler: B };
    }).filter(function (o) { return o.birimler.length > 0; });
    // Kısa oturum adı: "1. Oturum · Sözel Alan" → "Sözel Alan"; aynı kısa ad iki kez geçerse tam ad.
    oturumlar.forEach(function (o) { var p = String(o.ad || '').split(' · '); if (/^\d+\.\s*Oturum$/i.test(p[0]) && p[1]) o.kisa = p[1].trim(); });
    var ks = {}; oturumlar.forEach(function (o) { ks[o.kisa] = (ks[o.kisa] || 0) + 1; });
    oturumlar.forEach(function (o) { if (ks[o.kisa] > 1) o.kisa = o.ad; });
    oturumlar.forEach(function (o) { o.birimler.forEach(function (b) { adSay[b.ad] = (adSay[b.ad] || 0) + 1; }); });
    oturumlar.forEach(function (o) { o.birimler.forEach(function (b) { if ((adSay[b.ad] > 1 || Object.keys(adSay).some(function (a) { return a !== b.ad && a.slice(-b.ad.length - 1) === ' ' + b.ad; })) && b.ad.indexOf(o.kisa) !== 0) b.ad = o.kisa + ' ' + b.ad; harita[b.kod] = b; }); });
    return { program: a.program.kod, programAd: a.program.kisaAd || a.program.ad, kural: a.kural, oturumlar: oturumlar, harita: harita, testler: testler };
  }
  function oturumBul(Y, kod) { for (var i = 0; Y && i < Y.oturumlar.length; i++) if (Y.oturumlar[i].kod === kod) return Y.oturumlar[i]; return null; }
  function oturumAd(Y, kod) { if (kod === 'tum') return 'Tümü'; var o = oturumBul(Y, kod); return o ? o.kisa : (kod || 'Deneme'); }
  function oturumBirimleri(Y, kod) {
    if (!Y) return [];
    if (kod === 'tum') return Y.oturumlar.reduce(function (a, o) { return a.concat(o.birimler); }, []);
    var o = oturumBul(Y, kod); return o ? o.birimler : [];
  }
  function oturumSecenekleri(Y) {
    var L = Y.oturumlar.map(function (o) { return { deger: o.kod, ad: o.kisa }; });
    if (L.length > 1) L.push({ deger: 'tum', ad: 'Tümü' });
    return L;
  }
  function buProgramMi(k, Y) {
    if (!Y) return false;
    if (k.program) return k.program === Y.program;
    return Object.keys(k.sonuc || {}).some(function (kod) { return !!Y.harita[kod]; });
  }

  /* ---------- hesap ---------- */
  /* Bir deneme kaydının hesaplanmış hâli:
     {id, tarih, ad, gorunenAd, oturum, oturumAd, toplamNet, d, y, b, soru, birimler:[{kod, ad, test, soru, d, y, b, net}], testler:{testKod:net}, bakis, not} */
  function hamNet(d, y, kural) { return kural ? d - y / kural : d; }      // yuvarlanmamış net: toplam ve ortalamalar bundan
  function hesap(k, Y) {
    var kural = k.kural !== undefined ? k.kural : (Y ? Y.kural : null), sonuc = k.sonuc || {};
    var o = { id: k.id, tarih: String(k.tarih || '').slice(0, 10), ad: k.ad || '', oturum: k.oturum || null, oturumAd: oturumAd(Y, k.oturum),
      toplamNet: 0, ham: 0, d: 0, y: 0, b: 0, soru: 0, birimler: [], testler: {}, testHam: {}, oturumlar: [], bakis: k.bakis || null, not: k.not || '', kaynak: kaynakKodu(k.kaynak) };
    var sira = Y ? oturumBirimleri(Y, 'tum').map(function (b) { return b.kod; }) : [];
    Object.keys(sonuc).sort(function (a, b) {
      var i = sira.indexOf(a), j = sira.indexOf(b); if (i < 0) i = 9999; if (j < 0) j = 9999; return i - j;
    }).forEach(function (kod) {
      var r = sonuc[kod] || {}, d = +r.d || 0, y = +r.y || 0, b = +r.b || 0, bi = Y ? Y.harita[kod] : null;
      var net = S.net(d, y, kural);
      o.birimler.push({ kod: kod, ad: bi ? bi.ad : (S.dersAd(kod) || kod), test: bi ? bi.test : kod, soru: bi ? bi.soru : null, d: d, y: y, b: b, net: net });
      o.d += d; o.y += y; o.b += b;
      var tk = bi ? bi.test : kod; o.testHam[tk] = (o.testHam[tk] || 0) + hamNet(d, y, kural);
      if (bi && Y.oturumlar.length > 1) {
        var ot = o.oturumlar.filter(function (x) { return x.kod === bi.oturum; })[0];
        if (!ot) { ot = { kod: bi.oturum, ad: oturumAd(Y, bi.oturum), d: 0, y: 0, b: 0 }; o.oturumlar.push(ot); }
        ot.d += d; ot.y += y; ot.b += b;
      }
    });
    /* Toplam, ders netlerinin yuvarlanmış hâlinden değil doğru ve yanlış sayısından hesaplanır: LGS'de 55 D 20 Y = 48,33 (yuvarlanmışların toplamı 48,32 verirdi). */
    Object.keys(o.testHam).forEach(function (tk) { o.testler[tk] = yuv(o.testHam[tk]); });
    o.oturumlar.forEach(function (x) { x.net = S.net(x.d, x.y, kural); });
    o.ham = hamNet(o.d, o.y, kural); o.toplamNet = yuv(o.ham); o.soru = o.d + o.y + o.b;
    o.gorunenAd = o.ad || (o.oturumAd === 'Tümü' ? 'Genel deneme' : o.oturumAd + ' denemesi');
    return o;
  }
  /* Bu programın denemeleri, eskiden yeniye. */
  function sirali(Y) {
    return denemeler().filter(function (k) { return k && k.id && buProgramMi(k, Y); }).map(function (k) { return hesap(k, Y); })
      .sort(function (a, b) { return a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : 0; });
  }
  function ort(L) { return L.length ? L.reduce(function (a, x) { return a + x; }, 0) / L.length : null; }
  /* Bir denemenin, aynı oturum türündeki önceki en çok üç denemeyle karşılaştırması.
     {onceki: sayı, ortNet, fark, birimler:[{kod, ad, net, ort, fark, d, y, b}] (farka göre büyükten küçüğe)} | null */
  function karsilastir(h, L) {
    var i = L.map(function (x) { return x.id; }).indexOf(h.id);
    var once = L.slice(0, i < 0 ? L.length : i).filter(function (x) { return x.oturum === h.oturum && x.id !== h.id; }).slice(-3);
    if (!once.length) return null;
    var o = { onceki: once.length, ortNet: 0, birimler: [] }, ortHam = ort(once.map(function (x) { return x.ham; }));
    o.ortNet = yuv(ortHam); o.fark = yuv(h.ham - ortHam);
    // Üst üste düşüş: son iki önceki deneme ve bu deneme, her adımda en az bir net aşağı.
    var sonIki = once.slice(-2).map(function (x) { return x.toplamNet; });
    o.ustUste = sonIki.length === 2 && sonIki[1] <= sonIki[0] - 1 && h.toplamNet <= sonIki[1] - 1;
    h.birimler.forEach(function (b) {
      var es = []; once.forEach(function (x) { x.birimler.forEach(function (y) { if (y.kod === b.kod) es.push(y.net); }); });
      if (!es.length) return;
      var m = yuv(ort(es)); o.birimler.push({ kod: b.kod, ad: b.ad, net: b.net, ort: m, fark: yuv(b.net - m), d: b.d, y: b.y, b: b.b });
    });
    o.birimler.sort(function (a, b) { return b.fark - a.fark; });
    return o;
  }

  /* ---------- dışa açılan özet ---------- */
  G.denemeOzet = function () {
    var Y = yapi(), L = Y ? sirali(Y) : [], gunSoru = {}, otur = {}, dersOrt = {};
    denemeler().forEach(function (k) {
      if (!k || !k.sonuc) return;
      var iso = String(k.tarih || '').slice(0, 10), n = 0;
      Object.keys(k.sonuc).forEach(function (kod) { var r = k.sonuc[kod] || {}; n += (+r.d || 0) + (+r.y || 0) + (+r.b || 0); });
      if (T.gecerli(iso)) gunSoru[iso] = (gunSoru[iso] || 0) + n;
    });
    L.forEach(function (h) { (otur[h.oturum] = otur[h.oturum] || []).push(h); });
    var oturumlar = Object.keys(otur).map(function (kod) {
      var D = otur[kod], son = D[D.length - 1], kr = karsilastir(son, L), en = D.reduce(function (a, x) { return !a || x.toplamNet > a.toplamNet ? x : a; }, null);
      return { kod: kod, ad: oturumAd(Y, kod), sayi: D.length, sonNet: son.toplamNet, sonTarih: son.tarih,
        ort3: yuv(ort(D.slice(-3).map(function (x) { return x.ham; }))), oncekiOrt: kr ? kr.ortNet : null,
        enIyi: { id: en.id, tarih: en.tarih, net: en.toplamNet }, yon: kr ? (kr.fark >= 1 ? 'yukari' : kr.fark <= -1 ? 'asagi' : 'yatay') : null };
    });
    // Ders/test bazında son üç denemenin ortalaması (o birimi içeren denemelerden).
    var gor = {};
    L.slice().reverse().forEach(function (h) {
      h.birimler.forEach(function (b) { var g = gor[b.kod] = gor[b.kod] || { ad: b.ad, test: b.test, soru: b.soru, N: [] }; if (g.N.length < 3) g.N.push(b.net); });
    });
    Object.keys(gor).forEach(function (kod) { dersOrt[kod] = { ad: gor[kod].ad, test: gor[kod].test, soru: gor[kod].soru, net: yuv(ort(gor[kod].N)), n: gor[kod].N.length }; });
    var son = L.length ? L[L.length - 1] : null, sonOt = null;
    if (son) oturumlar.forEach(function (o) { if (o.kod === son.oturum) sonOt = o; });
    return { sayi: L.length, liste: L, son: son, yon: sonOt ? sonOt.yon : null, oturumlar: oturumlar, dersOrt: dersOrt, gunSoru: gunSoru };
  };
  /* Test düzeyinde "şu anki durum": o testi TAM içeren son üç denemenin ortalaması. {testKod:{net, n}} */
  G.testOrtalama = function () {
    var Y = yapi(), L = Y ? sirali(Y) : [], o = {};
    if (!Y) return o;
    Object.keys(Y.testler).forEach(function (tk) {
      var birim = oturumBirimleri(Y, 'tum').filter(function (b) { return b.test === tk; }).map(function (b) { return b.kod; }), N = [];
      L.slice().reverse().forEach(function (h) {
        if (N.length >= 3) return;
        var var_ = h.birimler.map(function (b) { return b.kod; });
        if (birim.every(function (k) { return var_.indexOf(k) >= 0; })) N.push(h.testHam[tk] || 0);
      });
      if (N.length) o[tk] = { net: yuv(ort(N)), ham: ort(N), n: N.length };
    });
    return o;
  };
  G._yapi = yapi;

  /* ---------- hedef (profil.hedefNet) ---------- */
  function oturumHedef(Y, kod) {
    var hn = (V.al('profil', {}) || {}).hedefNet || {}, tk = {}, top = 0, tam = true;
    oturumBirimleri(Y, kod).forEach(function (b) { tk[b.test] = 1; });
    Object.keys(tk).forEach(function (t) { if (num(hn[t])) top += hn[t]; else tam = false; });
    return Object.keys(tk).length && tam ? top : null;
  }

  /* ---------- kayıt işlemleri ---------- */
  function kayitBul(id) { var L = denemeler(); for (var i = 0; i < L.length; i++) if (L[i] && L[i].id === id) return L[i]; return null; }
  function sil(id, sonra) {
    var yedek = kayitBul(id); if (!yedek) return;
    yedek = JSON.parse(JSON.stringify(yedek));
    V.degistir('denemeler', function (L) { for (var i = L.length - 1; i >= 0; i--) if (L[i] && L[i].id === id) L.splice(i, 1); }, []).then(function () {
      ui.bildir('Deneme silindi.', { geriAl: function () { V.degistir('denemeler', function (L) { L.push(yedek); }, []).then(function () { CM.ekran.yenile(); }); } });
      if (sonra) sonra();
    });
  }
  function sonNot(haricId) {
    var L = denemeler().filter(function (k) { return k && k.id !== haricId && k.bakis && k.bakis.degisim; })
      .sort(function (a, b) { return a.tarih < b.tarih ? 1 : -1; });
    return L.length ? { tarih: String(L[0].tarih).slice(0, 10), metin: L[0].bakis.degisim } : null;
  }
  function geri() { return el('div', { class: 'geri-satir' }, ui.dugme('Denemelere dön', { tur: 'sade', simge: 'oksol', tikla: function () { CM.ekran.git('deneme'); } })); }

  /* ---------- sakin bakış ---------- */
  function okuma(b) {       // yanlış ile boş ayrı okunur
    if (b.b >= 3 && b.b >= b.y * 2) return 'boş çok: bu konular henüz eksik olabilir';
    if (b.y >= 3 && b.y > b.b) return 'yanlış çok: pekiştirme ya da dikkat işi olabilir';
    return null;
  }
  function sakinBakis(h, L) {
    var kr = karsilastir(h, L), P = [], neden = ((V.al('destek', {}) || {}).neden || '').trim();
    var bas = el('div', { class: 'gd-bakis-ust' },
      el('div', el('span', { class: 'buyuk-sayi' }, netYaz(h.toplamNet)), el('span', { class: 'ikincil' }, ' net')),
      h.oturumlar.length > 1 ? el('div', { class: 'gd-bakis-ot' }, h.oturumlar.map(function (x) { return el('span', x.ad + '\u00a0', el('b', { class: 'rakam' }, netYaz(x.net))); })) : null,
      el('div', { class: 'ikincil' }, h.gorunenAd + ' · ' + T.trTarih(h.tarih, { yil: true }) + ' · ' + h.d + '\u00a0doğru, ' + h.y + '\u00a0yanlış, ' + h.b + '\u00a0boş'));
    if (!kr) {
      P.push(el('p', (h.oturumAd === 'Tümü' ? 'Bu, bütün oturumları birlikte içeren ilk denemen.' : 'Bu, ' + h.oturumAd + ' türünde kayıttaki ilk denemen.') + ' Bir deneme tek bir günün fotoğrafıdır; gidişi görmek için birkaç deneme gerekir.'));
    } else {
      var n = kr.onceki === 1 ? 'önceki denemenden' : 'önceki ' + kr.onceki + ' denemenin ortalamasından (' + netYaz(kr.ortNet) + ')';
      var art = kr.birimler.filter(function (b) { return b.fark >= 0.5; }).slice(0, 2);
      var az = kr.birimler.filter(function (b) { return b.fark <= -0.5; }).slice(-2).reverse();
      if (kr.fark >= 1) {
        P.push(el('p', 'Bu deneme ' + n + ' ', el('b', ui.sayi(kr.fark) + '\u00a0net yukarıda'), '.'));
        if (art.length) P.push(el('p', 'Farkı en çok ' + art.map(function (b) { return b.ad + ' (' + farkYaz(b.fark) + ')'; }).join(' ve ') + ' getirdi.'));
        if (az.length) P.push(el('p', { class: 'ikincil' }, 'Geride kalan: ' + az.map(function (b) { return b.ad + ' (' + farkYaz(b.fark) + ')'; }).join(', ') + '.'));
      } else if (kr.fark <= -1) {
        // Üç deneme üst üste düştüyse "tek deneme" demek inandırıcı olmaz; düşüşü adıyla söyle, suçlamadan yol göster.
        P.push(el('p', 'Bu deneme ' + n + ' ', el('b', ui.sayi(-kr.fark) + '\u00a0net aşağıda'), kr.ustUste
          ? '. Son üç denemede netin her seferinde düştü; bu emeğinin boşa gittiğini göstermez.'
          : '. Bir deneme tek bir günün fotoğrafıdır; gidişi tek deneme belirlemez.'));
        if (kr.ustUste) P.push(ui.neden('Yeni denemeden önce birkaç gün aşağıdaki derslerin yanlışlarına bak.', 'Bu, üst üste deneme çözmekten daha çok işe yarar. Yorgunluk, uykusuzluk, denemenin zorluğu ya da yeni açılan konular da neti aşağı çeker.', { ad: 'Neden?' }));
        if (az.length) {
          P.push(el('p', 'Farkın çoğu ' + (az.length === 1 ? 'şu dersten' : 'şu iki dersten') + ' geliyor:'));
          P.push(el('ul', { class: 'madde-liste' }, az.map(function (b) {
            var ok = okuma(b);
            return el('li', ui.simge('oksag', { boyut: 18 }), el('span', el('b', b.ad), ' ' + farkYaz(b.fark) + '\u00a0net (', ui.dybOzet(b), ')' + (ok ? ' · ' + ok : '') + '.'));
          })));
          // Geri kalanların hepsi "yakın ya da üstünde" olmayabilir: yarım netten çok düşenleri ayrı say (alttaki tabloyla çelişmesin).
          var dusen = kr.birimler.filter(function (b) { return b.fark <= -0.5; }).length - az.length, kalan = kr.birimler.length - az.length - dusen;
          if (dusen > 0) P.push(el('p', { class: 'ikincil' }, dusen + ' derste daha küçük bir düşüş var' + (kalan > 0 ? '; ' + kalan + '\u00a0ders ortalamana yakın ya da üstünde.' : '.')));
          else if (kalan > 0) P.push(el('p', { class: 'ikincil' }, 'Diğer ' + kalan + '\u00a0ders ortalamana yakın ya da üstünde.'));
        }
        if (neden) P.push(el('blockquote', { class: 'gd-neden' }, el('span', { class: 'ikincil' }, 'Başlarken kendin yazmıştın:'), el('p', '“' + neden + '”')));
      } else {
        P.push(el('p', 'Bu deneme ' + n + ' ', el('b', 'bir netten az farklı'), '. Bu kadar küçük fark günden güne değişir; düzeyin yerinde duruyor.'));
        if (art.length && az.length) P.push(el('p', { class: 'ikincil' }, 'Yükselen: ' + art[0].ad + ' (' + farkYaz(art[0].fark) + '). Gerileyen: ' + az[0].ad + ' (' + farkYaz(az[0].fark) + ').'));
      }
    }
    return { ust: bas, govde: P, kr: kr };
  }

  /* ---------- deneme sonrası üç soru ---------- */
  var SURE = [{ deger: 'yetti', ad: 'Yetti' }, { deger: 'ucu', ad: 'Ucu ucuna' }, { deger: 'yetmedi', ad: 'Yetmedi' }];
  function sureAd(k) { for (var i = 0; i < SURE.length; i++) if (SURE[i].deger === k) return SURE[i].ad; return null; }
  function notMetni(bk, h) {
    var P = [];
    if (bk.sure) P.push('Süre: ' + sureAd(bk.sure).toLocaleLowerCase('tr'));
    if (bk.takildi) { var ad = bk.takildi; h.birimler.forEach(function (b) { if (b.kod === bk.takildi) ad = b.ad; }); P.push('En çok takıldığım: ' + ad); }
    if (bk.degisim) P.push('Bir dahaki sefere: ' + bk.degisim);
    return P.join(' · ');
  }
  function bakisFormu(h, bitince) {
    var bk = h.bakis || {}, ham = kayitBul(h.id);
    var sure = ui.cipSecim({ etiket: 'Süre yetti mi?', secenekler: SURE, secili: bk.sure || null, bosOlabilir: true });
    var takildi = ui.cipSecim({ etiket: 'En çok nerede takıldın?', secenekler: h.birimler.map(function (b) { return { deger: b.kod, ad: b.ad }; }), secili: bk.takildi || null, bosOlabilir: true });
    var degisim = ui.girdi({ en: 140, deger: bk.degisim || '' });
    return el('div', { class: 'yigin' },
      ui.alan('Süre yetti mi?', sure),
      ui.alan('En çok nerede takıldın?', takildi),
      ui.alan('Bir dahaki sefere tek değişiklik', degisim, { ipucu: 'Tek ve küçük bir şey yaz. Bir sonraki denemeni girerken sana hatırlatırız.' }),
      el('div', { class: 'dugmeler' },
        ui.dugme('Kaydet', { tur: 'ana', tikla: function () {
          var yeni = { sure: sure.al() || null, takildi: takildi.al() || null, degisim: degisim.value.trim(), zaman: new Date().toISOString() };
          var bos = !yeni.sure && !yeni.takildi && !yeni.degisim;
          V.degistir('denemeler', function (L) {
            V.yoksaKoy(L, ham);
            L.forEach(function (k) { if (k && k.id === h.id) { if (bos) { delete k.bakis; k.not = ''; } else { k.bakis = yeni; k.not = notMetni(yeni, h); } } });
          }, []).then(function () { ui.bildir(bos ? 'Değerlendirme boş bırakıldı.' : 'Değerlendirmen denemeye yazıldı.'); bitince(); });
        } }),
        ui.dugme('Şimdi değil', { tur: 'sade', tikla: bitince })));
  }

  /* ---------- yanlışların nedeni (ders ders) ----------
     denemeler[i].neden = {dersKod: {n:'bilgi'|'dikkat'|'sure', konu:id|null, cumle:''}}. "Bilgi eksiği" + konu → konu Tekrar listesine girer.
     Yalnız bu cihazda durur; paylaşıma girmez. */
  var YNEDEN = [{ deger: 'bilgi', ad: 'Bilgi eksiği' }, { deger: 'dikkat', ad: 'Dikkat / okuma' }, { deger: 'sure', ad: 'Süre yetmedi' }];
  function konuSecenekleri(kod) {
    var agac = null, L = [];
    try { agac = S.konuAgaci(kod); } catch (e) { agac = null; }
    ((agac && agac.uniteler) || []).forEach(function (u) { (u.konular || []).forEach(function (k) { L.push({ deger: k.id, ad: k.ad }); }); });
    return L;
  }
  function nedenKart(h, id) {
    var ham = kayitBul(id), eski = (ham && ham.neden && typeof ham.neden === 'object') ? ham.neden : {};
    var yanlis = h.birimler.filter(function (b) { return b.y > 0; });
    var kart = el('section', { class: 'kart', 'aria-label': 'Yanlışların nedeni' }, ui.baslik('soru', 'Yanlışların nedeni'));
    if (!yanlis.length) { kart.appendChild(el('p', { class: 'ikincil' }, 'Bu denemede yanlışın yok; işaretlenecek bir şey kalmadı.')); return kart; }
    kart.appendChild(ui.neden('İsteğe bağlı: yanlışın olduğu derste nedenini seç.', 'Son 30 günün toplamı Analiz ekranında görünür. Senin cihazlarında kalır, kimseyle paylaşılmaz.'));
    var satirlar = yanlis.map(function (b) {
      var e = eski[b.kod] || {}, konular = konuSecenekleri(b.kod);
      var sec = ui.cipSecim({ etiket: b.ad + ': yanlışların nedeni', secenekler: YNEDEN, secili: e.n || null, bosOlabilir: true, degisti: guncelle });
      var konu = konular.length ? ui.secim({ etiket: b.ad + ': hangi konu', secenekler: konular, bosAd: 'Hangi konu? (isteğe bağlı)', secili: e.konu || '' }) : null;
      var cumle = ui.girdi({ en: 140, deger: e.cumle || '', yer: 'Bir dahaki sefere…' });
      var konuKap = el('div', { class: 'yigin sik' }, konu ? ui.alan('Bu konu Tekrar listene eklensin', konu, { ipucu: 'Konuyu seçersen yarın tekrar sırasına girer.' }) : el('p', { class: 'ikincil' }, 'Bu ders için konu listesi yok; nedeni yine de kaydedebilirsin.'));
      var konuGit = konu && CM.ekran.var('konu') ? ui.dugme('Konuya git', { tur: 'sade', simge: 'kitap', etiket: b.ad + ': seçili konuya git', tikla: function () { if (konu.value) CM.ekran.git('konu', konu.value); } }) : null;
      if (konu && konuGit) { konuGit.hidden = !konu.value; konu.addEventListener('change', function () { konuGit.hidden = !konu.value; }); }
      var cumleKap = el('div', { class: 'yigin sik' }, ui.alan('Bir dahaki sefere şunu yapacağım', cumle, { ipucu: 'Tek cümle: örneğin “Soruyu bitirmeden önce son cümleyi bir kez daha okuyacağım.”' }));
      function guncelle() { var n = sec.al(); konuKap.hidden = n !== 'bilgi'; cumleKap.hidden = n !== 'dikkat'; }
      guncelle();
      return { b: b, sec: sec, konu: konu, cumle: cumle, oge: el('div', { class: 'yigin sik gu-neden-satir' }, el('h3', b.ad + ' · ' + b.y + '\u00a0yanlış'), sec, konuKap, konuGit, cumleKap) };
    });
    satirlar.forEach(function (x) { kart.appendChild(x.oge); });
    kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Kaydet', { tur: 'ana', tikla: function () {
      var yeni = {}, girecek = [];
      satirlar.forEach(function (x) {
        var n = x.sec.al(); if (!n) return;
        var o = { n: n, konu: n === 'bilgi' && x.konu && x.konu.value ? x.konu.value : null, cumle: n === 'dikkat' ? x.cumle.value.trim().slice(0, 140) : '' };
        yeni[x.b.kod] = o; if (o.konu) girecek.push(o.konu);
      });
      V.degistir('denemeler', function (L) { V.yoksaKoy(L, ham); L.forEach(function (k) { if (k && k.id === id) { if (Object.keys(yeni).length) k.neden = yeni; else delete k.neden; } }); }, []).then(function () {
        return Promise.all(girecek.map(function (kid) { return (CM.takip && CM.takip.tekrarGir) ? CM.takip.tekrarGir(kid) : false; }));
      }).then(function (r) {
        var n = r.filter(Boolean).length;
        ui.bildir(Object.keys(yeni).length ? 'Nedenler kaydedildi.' + (n ? ' ' + n + '\u00a0konu Tekrar listene eklendi.' : '') : 'İşaret kaldırıldı.');
      });
    } })));
    return kart;
  }

  /* ---------- ayrıntı ---------- */
  function ayrintiCiz(kap, id, Y) {
    var L = sirali(Y), h = null;
    L.forEach(function (x) { if (x.id === id) h = x; });
    if (!h) {       // başka programdan kalma kayıt da açılabilsin
      var ham = kayitBul(id);
      if (!ham) { kap.appendChild(geri()); kap.appendChild(ui.bos({ simge: 'test', baslik: 'Bu deneme bulunamadı', metin: 'Silinmiş olabilir.', eylem: { ad: 'Denemelere dön', tikla: function () { CM.ekran.git('deneme'); } } })); return; }
      h = hesap(ham, Y); L = [h];
    }
    var yeni = yeniKayit === id; yeniKayit = null;
    var sb = sakinBakis(h, L);
    kap.appendChild(geri());
    var bakisKart = el('section', { class: 'kart vurgu', 'aria-label': 'Sakin bakış' }, el('span', { class: 'etiket' }, 'Sakin bakış'), sb.ust, sb.govde);
    var hedef = oturumHedef(Y, h.oturum);
    if (hedef != null) bakisKart.appendChild(el('p', { class: 'ikincil' }, (h.oturum === 'tum' ? 'Bu deneme' : 'Bu oturum') + ' için hedefin ' + netYaz(hedef) + '\u00a0net. ' + (h.toplamNet >= hedef ? 'Bu denemede hedefinin üstündesin.' : 'Aradaki fark ' + netYaz(hedef - h.toplamNet) + '\u00a0net.')));
    var degKart = el('section', { class: 'kart', 'aria-label': 'Deneme değerlendirmesi' }, ui.baslik('kalem', 'Üç soruluk değerlendirme'));
    function degCiz(acik) {
      while (degKart.childNodes.length > 1) degKart.removeChild(degKart.lastChild);
      var guncel = kayitBul(id), bk = guncel && guncel.bakis;
      if (acik) { degKart.appendChild(el('p', { class: 'ikincil' }, 'Bir dakikanı alır. Neti değil, denemeyi nasıl çözdüğünü yazarsın.')); degKart.appendChild(bakisFormu(hesap(guncel, Y), function () { degCiz(false); })); return; }
      if (bk) {
        var takAd = null; h.birimler.forEach(function (b) { if (b.kod === bk.takildi) takAd = b.ad; });
        degKart.appendChild(el('dl', { class: 'gd-dl' },
          bk.sure ? [el('dt', 'Süre'), el('dd', sureAd(bk.sure))] : null,
          bk.takildi ? [el('dt', 'En çok takıldığın'), el('dd', takAd || bk.takildi)] : null,
          bk.degisim ? [el('dt', 'Bir dahaki sefere'), el('dd', bk.degisim)] : null));
        degKart.appendChild(el('div', ui.dugme('Düzelt', { tur: 'sade', simge: 'kalem', tikla: function () { degCiz(true); } })));
      } else {
        degKart.appendChild(ui.neden('Üç kısa soru: süre, takıldığın yer, bir dahaki değişiklik.', 'Yazarsan sonraki denemende kendi notunu sana hatırlatırız.'));
        degKart.appendChild(el('div', ui.dugme('Değerlendirmeyi yaz', { tur: 'ikinci', simge: 'kalem', tikla: function () { degCiz(true); } })));
      }
    }
    degCiz(yeni && !h.bakis);
    function dy(k, n) { return el('span', { class: 'dy-' + k }, String(n)); }      // sütun başlığında işaret, sayıda renk
    var tablo = ui.tablo({
      baslik: 'Ders ders sonuç', basliklar: ['Ders', { ad: 'Doğru', kisa: 'D', sayi: true, dyb: 'd' }, { ad: 'Yanlış', kisa: 'Y', sayi: true, dyb: 'y' }, { ad: 'Boş', kisa: 'B', sayi: true, dyb: 'b' }, { ad: 'Net', sayi: true }],
      satirlar: (h.oturumlar.length > 1 ? h.oturumlar : [null]).reduce(function (A, ot) {      // birden çok oturum: her oturumun toplamı kendi derslerinin üstünde
        if (ot) A.push([el('b', ot.ad), el('b', dy('d', ot.d)), el('b', dy('y', ot.y)), el('b', dy('b', ot.b)), el('b', netYaz(ot.net))]);
        return A.concat(h.birimler.filter(function (b) { return !ot || ((Y && Y.harita[b.kod]) || {}).oturum === ot.kod; })
          .map(function (b) { return [b.ad + (b.soru ? ' (' + b.soru + '\u00a0soru)' : ''), dy('d', b.d), dy('y', b.y), dy('b', b.b), netYaz(b.net)]; }));
      }, [])
        .concat([[el('b', 'Toplam'), el('b', dy('d', h.d)), el('b', dy('y', h.y)), el('b', dy('b', h.b)), el('b', netYaz(h.toplamNet))]])
    });
    var hamKural = (kayitBul(id) || {}).kural;
    var kaynakNot = el('p', { class: 'ikincil' }, 'Kaynak: ' + kaynakAd(h.kaynak) + (h.kaynak ? '' : ' (Düzelt ile ekleyebilirsin)') + '.');
    var sonucKart = ui.kart(ui.baslik('analiz', 'Ders ders sonuç'), tablo,
      kaynakNot,
      el('p', { class: 'ikincil' }, 'Net = doğru − yanlış' + kuralYaz(hamKural !== undefined ? hamKural : Y.kural) + ' Bu ekranda puan hesaplanmaz.'),
      el('div', { class: 'dugmeler' },
        ui.dugme('Düzelt', { tur: 'ikinci', simge: 'kalem', tikla: function () { CM.ekran.git('deneme', 'duzelt-' + id); } }),
        ui.dugme('Sil', { tur: 'sade', simge: 'cop', tikla: function () { sil(id, function () { CM.ekran.git('deneme'); }); } })));
    var sol = el('div', { class: 'yigin genis' }, bakisKart, degKart, nedenKart(h, id)), sag = el('div', { class: 'yigin genis' }, sonucKart);
    if (sb.kr && sb.kr.birimler.length) {
      sag.appendChild(ui.kart(ui.baslik('grafik', 'Önceki denemelerine göre'), el('div', { class: 'liste gd-onceki' }, sb.kr.birimler.map(function (b) {
        var tur = b.fark >= 0.5 ? 'iyi' : b.fark <= -0.5 ? 'sari' : null;
        return el('div', { class: 'satir' }, el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, b.ad),
          el('span', { class: 'satir-alt' }, 'bu deneme ' + netYaz(b.net) + ' · önceki ortalama ' + netYaz(b.ort))),
          ui.rozet(tur === 'iyi' ? 'yükseldi ' + farkYaz(b.fark) : tur === 'sari' ? 'geriledi ' + farkYaz(b.fark) : 'aynı düzey', tur));
      })), ui.neden(null, 'Karşılaştırma aynı oturum türündeki önceki ' + (sb.kr.onceki === 1 ? 'denemenle' : sb.kr.onceki + ' denemenin ortalamasıyla') + ' yapılır. Yarım netten küçük fark “aynı düzey” sayılır.', { ad: 'Nasıl karşılaştırılır?' })));
    }
    kap.appendChild(el('div', { class: 'izgara iki gd-ust-hiza' }, sol, sag));
  }
  function kuralYaz(k) { return k ? ' ÷ ' + k + '.' : ' (yanlışlar doğruyu götürmez).'; }

  /* ---------- giriş formu ---------- */
  function formCiz(kap, id, Y) {
    var eski = id ? kayitBul(id) : null, bugun = T.bugun();
    if (id && !eski) { CM.ekran.git('deneme'); return; }
    var secenekler = oturumSecenekleri(Y);
    var oturum = eski && secenekler.some(function (s) { return s.deger === eski.oturum; }) ? eski.oturum : (secOturum && secenekler.some(function (s) { return s.deger === secOturum; }) ? secOturum : secenekler[0].deger);
    var tarih = ui.girdi({ tur: 'date', deger: eski ? String(eski.tarih).slice(0, 10) : bugun, max: bugun, min: T.ekle(bugun, -1500) });
    var ad = ui.girdi({ en: 60, deger: eski ? (eski.ad || '') : '', yer: 'Yayın ya da deneme adı' });
    var kaynakSec = ui.cipSecim({ etiket: 'Kaynak', secenekler: KAYNAKLAR, secili: eski ? kaynakKodu(eski.kaynak) : null, bosOlabilir: true });
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    /* Kaydet'e basılınca çıkan söz, odağın gittiği yerin hemen altında durur (tarih: alanların altında · boş form: ilk dersin kutusunda).
       Form uzundur; formun sonundaki söz ekranın dışında kalıyor, neden kaydolmadığı anlaşılmıyordu. */
    var tarihUyari = el('p', { class: 'uyari-satir gd-db-uyari', role: 'alert' });
    tarih.addEventListener('input', function () { tarihUyari.textContent = ''; });
    function odakla(kutu, kap) { kutu.focus(); try { kap.scrollIntoView({ block: 'nearest' }); } catch (e) { /* yok say */ } }
    var satirKap = el('div', { class: 'gd-db' });
    var toplam = el('div', { class: 'gd-db-toplam', role: 'status', 'aria-live': 'polite' });
    var ozet = el('p', { class: 'ikincil gd-db-ozet', 'aria-hidden': 'true' });      // doğru/yanlış/boş dökümü: yapışık kutunun dışında, satırların altında (ekran okuyucu toplamla birlikte duyar)
    var kural = eski && eski.kural !== undefined ? eski.kural : Y.kural;
    var girisler = {};        // kod → {d, y, b: input, birim, net: çıktı, uyari}
    var deger = {};           // oturum değişse de yazılanlar kalsın
    if (eski) Object.keys(eski.sonuc || {}).forEach(function (k) {
      // Boş, soru sayısından kendiliğinden hesaplanmışsa kutu boş gelir (doğru/yanlış düzeltilince yeniden hesaplansın).
      var r = eski.sonuc[k] || {}, bi = Y.harita[k], oto = bi && bi.soru != null && (+r.d || 0) + (+r.y || 0) + (+r.b || 0) === bi.soru;
      deger[k] = { d: r.d != null ? String(r.d) : '', y: r.y != null ? String(r.y) : '', b: r.b != null && !oto ? String(r.b) : '' };
    });
    function oku(g) { var v = Math.round(+g.value); return g.value !== '' && isFinite(v) && v >= 0 ? v : null; }
    function durum(kod) {
      var x = girisler[kod], d = oku(x.d), y = oku(x.y), b = oku(x.b), soru = x.birim.soru;
      var var_ = d != null || y != null || b != null, D = d || 0, Yn = y || 0, B;
      if (b != null) B = b; else B = soru != null ? Math.max(0, soru - D - Yn) : 0;
      var asim = soru != null && D + Yn + (b != null ? b : 0) > soru;
      return { var: var_, d: D, y: Yn, b: B, asim: asim, soru: soru };
    }
    function guncelle() {
      var top = 0, d = 0, y = 0, b = 0, n = 0, hataVar = false;
      Object.keys(girisler).forEach(function (kod) {
        var x = girisler[kod], s = durum(kod);
        deger[kod] = { d: x.d.value, y: x.y.value, b: x.b.value };
        x.b.placeholder = s.var && oku(x.b) == null && s.soru != null ? String(s.b) : (s.soru != null ? 'boş' : '0');
        x.kok.classList.toggle('hata', s.asim);
        x.uyari.textContent = s.asim ? 'Toplam ' + s.soru + ' soruyu geçiyor.' : '';
        if (s.asim) hataVar = true;
        if (s.var && !s.asim) { var net = S.net(s.d, s.y, kural); x.net.textContent = netYaz(net); d += s.d; y += s.y; b += s.b; n++; }
        else x.net.textContent = '—';
      });
      top = S.net(d, y, kural);
      ui.bosalt(toplam);
      var dokum = n ? d + '\u00a0doğru, ' + y + '\u00a0yanlış, ' + b + '\u00a0boş' : 'henüz giriş yok';
      toplam.appendChild(el('b', { class: 'rakam' }, el('span', 'Toplam net'), el('span', netYaz(top))));
      toplam.appendChild(el('span', { class: 'gizli' }, ' · ' + dokum));
      ozet.textContent = n ? 'Toplam: ' + dokum + '.' : 'Henüz giriş yok.';
      return { n: n, hata: hataVar };
    }
    function vazgec() { CM.ekran.git('deneme', eski ? eski.id : undefined); }
    function satirlariCiz() {
      ui.bosalt(satirKap); girisler = {};
      var otL = oturum === 'tum' ? Y.oturumlar : [oturumBul(Y, oturum)];
      otL.forEach(function (o) {
        if (!o) return;
        if (otL.length > 1) satirKap.appendChild(el('h3', { class: 'gd-db-baslik' }, o.ad));
        var sonTest = null, sonTur = null;
        o.birimler.forEach(function (bi) {
          if (bi.tur === 'ders' && bi.test !== sonTest) satirKap.appendChild(el('div', { class: 'gd-db-test ikincil' }, bi.testAd + (Y.testler[bi.test] && Y.testler[bi.test].soru ? ' · ' + Y.testler[bi.test].soru + '\u00a0soru' : '')));
          else if (sonTest && bi.test !== sonTest && sonTur === 'ders') satirKap.appendChild(el('hr', { class: 'gd-db-ayrac', 'aria-hidden': 'true' }));      // grubu biten dersten sonra: “Temel Matematik”, Sosyal'in içinde sanılmasın
          sonTest = bi.test; sonTur = bi.tur;
          var v = deger[bi.kod] || {};
          function kutu(harf, uzun, sinif, val) {
            var g = el('input', { type: 'number', class: 'girdi', inputmode: 'numeric', min: 0, max: bi.soru != null ? bi.soru : 999, step: 1, value: val || '', placeholder: '0', 'aria-label': bi.ad + ' ' + uzun });
            g.addEventListener('input', guncelle);
            g.addEventListener('focus', function () { try { g.select(); } catch (e) { /* yok say */ } });
            return { g: g, kok: el('label', { class: 'gd-db-k ' + sinif }, el('span', { 'aria-hidden': 'true' }, ui.dybIsaret(sinif), uzun), g) };
          }
          var D = kutu('D', 'Doğru', 'd', v.d), Yk = kutu('Y', 'Yanlış', 'y', v.y), B = kutu('B', 'Boş', 'b', v.b);
          var net = el('output', { class: 'gd-db-net rakam', 'aria-label': bi.ad + '\u00a0net' }, '—'), uy = el('span', { class: 'uyari-satir gd-db-uyari', role: 'alert' });
          var kok = el('div', { class: 'gd-db-satir', role: 'group', 'aria-label': bi.ad },
            el('div', { class: 'gd-db-ad' }, el('b', bi.ad), el('span', { class: 'ikincil' }, bi.soru != null ? (bi.yak ? 'yaklaşık ' : '') + bi.soru + '\u00a0soru' : 'soru sayısı kılavuzda yok')),
            D.kok, Yk.kok, B.kok, el('div', { class: 'gd-db-netkap' }, el('span', { class: 'ikincil', 'aria-hidden': 'true' }, 'Net'), net), uy);
          girisler[bi.kod] = { d: D.g, y: Yk.g, b: B.g, net: net, uyari: uy, kok: kok, birim: bi };
          satirKap.appendChild(kok);
        });
      });
      guncelle();
    }
    function kaydet() {
      var iso = tarih.value; hata.textContent = ''; tarihUyari.textContent = '';
      if (!T.gecerli(iso) || iso > bugun) { tarihUyari.textContent = 'Tarih bugün ya da geçmiş bir gün olmalı.'; odakla(tarih, tarihUyari); return; }
      var g = guncelle();
      if (g.hata) {      // söz, hatalı satırın kendi içinde çıkar (form uzundur: formun sonundaki söz ekranın dışında kalıyordu); bir sayı düzeltilince kalkar (guncelle)
        var hk = Object.keys(girisler).filter(function (k) { return girisler[k].kok.classList.contains('hata'); })[0], hx = hk ? girisler[hk] : null;
        if (hx) { hx.uyari.textContent = 'Bir derste doğru, yanlış ve boş toplamı soru sayısını geçiyor. İşaretli satırı düzelt.'; odakla(hx.d, hx.kok); }
        return;
      }
      if (!g.n) { var x1 = girisler[Object.keys(girisler)[0]]; if (x1) { x1.uyari.textContent = 'En az bir ders için doğru ya da yanlış sayısı gir.'; odakla(x1.d, x1.kok); } return; }      // bir sayı yazılınca söz kalkar (guncelle)
      var sonuc = {};
      Object.keys(girisler).forEach(function (kod) { var s = durum(kod); if (s.var) sonuc[kod] = { d: s.d, y: s.y, b: s.b }; });
      var kid = eski ? eski.id : V.kimlik();
      secOturum = oturum;
      V.degistir('denemeler', function (L) {
        var k = null; L.forEach(function (x) { if (x && x.id === kid) k = x; });
        if (!k) { k = { id: kid, not: '' }; L.push(k); }
        k.tarih = iso; k.ad = ad.value.trim(); k.oturum = oturum; k.sonuc = sonuc; k.program = Y.program; k.kural = kural;
        var kay = kaynakSec.al(); if (kay) k.kaynak = kay; else delete k.kaynak;
        if (k.bakis && k.bakis.takildi && !sonuc[k.bakis.takildi]) k.bakis.takildi = null;
      }, []).then(function () {
        ui.bildir(eski ? 'Deneme düzeltildi.' : 'Deneme kaydedildi. Soruların bugünkü soru sayına eklendi; test kayıtlarına ayrıca yazılmadı.');
        if (!eski) yeniKayit = kid;
        CM.ekran.git('deneme', kid);
      });
    }
    var oturumSec = secenekler.length > 1 ? ui.cipSecim({ etiket: 'Oturum', secenekler: secenekler, secili: oturum, degisti: function (v) { if (v) { oturum = v; satirlariCiz(); } } }) : null;
    var hatirlat = eski ? null : sonNot(null);
    kap.appendChild(geri());
    if (hatirlat) kap.appendChild(ui.kutu('ipucu', T.trTarih(hatirlat.tarih) + ' denemesinden kendine notun', '“' + hatirlat.metin + '”'));
    kap.appendChild(el('section', { class: 'kart', 'aria-label': eski ? 'Denemeyi düzelt' : 'Yeni deneme' },
      ui.baslik('test', eski ? 'Denemeyi düzelt' : 'Yeni deneme'),
      (!eski && CM.bugun && CM.bugun.geceGunSec) ? CM.bugun.geceGunSec(tarih) : null,
      el('div', { class: 'form-izgara' }, ui.alan('Tarih', tarih), ui.alan('Deneme adı (isteğe bağlı)', ad)), tarihUyari,
      oturumSec ? ui.alan('Oturum', oturumSec) : null,
      ui.alan('Kaynak (isteğe bağlı)', kaynakSec, { ipucu: 'Denemeyi nereden aldın? Senin cihazlarında kalır; velinle ya da öğretmeninle paylaştığın özete girmez.' }),
      el('p', { class: 'ikincil' }, 'Yalnız doğru ve yanlışı yaz; boş kendiliğinden hesaplanır. Çözmediğin dersi boş bırak, kayda girmez.'),
      satirKap, ozet, hata,
      /* Yapışık kutu: tek sıra, "Toplam net" + "Kaydet". Vazgeç kutunun altında, formun sonunda durur (üstteki "Denemelere dön" de aynı işi yapar). */
      el('div', { class: 'gd-db-alt' }, toplam, ui.dugme('Vazgeç', { tur: 'sade', sinif: 'gd-vaz-ust', tikla: vazgec }), ui.dugme('Kaydet', { tur: 'ana', simge: 'tik', tikla: kaydet })),
      el('div', { class: 'dugmeler gd-vaz-alt' }, ui.dugme('Vazgeç', { tur: 'ikinci', tikla: vazgec }))));
    satirlariCiz();
  }

  /* ---------- hazırlık listesi ---------- */
  function hazirlik(Y) {
    var sureler = Y.oturumlar.filter(function (o) { return o.sure; }).map(function (o) { return o.kisa + ' ' + o.sure + '\u00a0dakika'; });
    var M = [
      ['saat', 'Süreyi tut', sureler.length ? 'Gerçek sınav süresiyle çöz: ' + sureler.join(', ') + '. Süre bitince bırak.' : 'Gerçek sınav süresiyle çöz; süre bitince bırak.'],
      ['tekrar', 'Turla', 'Önce yapabildiklerini çöz. Takıldığın soruyu işaretleyip geç, ikinci turda dön.'],
      ['ay', 'Uyku', 'Önceki gece her zamanki saatinde yat. Yorgun çözülen deneme gerçek durumunu göstermeyebilir.'],
      ['kalp', 'Su', 'Masana su koy. Çok aç ya da çok tok başlama.'],
      ['telefon', 'Ortam', 'Telefon başka odada, masa boş olsun. Sınav saatine yakın bir saatte başla.'],
      ['duraklat', 'Bitince', 'Netine bakmadan önce on dakika ara ver.']
    ];
    var not = sonNot(null);
    return ui.akordeon('Denemeden önce: kısa hazırlık', [
      not ? ui.kutu('iyi', 'Bu denemede deneyeceğin tek değişiklik', '“' + not.metin + '”') : null,
      el('ul', { class: 'madde-liste' }, M.map(function (m) { return el('li', ui.simge(m[0], { boyut: 20 }), el('span', el('b', m[1] + ': '), m[2])); }))
    ]);
  }
  function siklikNotu(L) {
    if (!L.length) return null;
    var bugun = T.bugun(), yedi = L.filter(function (h) { return T.gunFark(bugun, h.tarih) <= 6; }).length;
    var m = 'Deneme sıklığına sen karar verirsin; yanlışlarına bakacak zaman kalıyorsa yerindedir.';
    if (yedi >= 3) m = 'Son yedi günde ' + yedi + '\u00a0deneme girdin. Yanlışlarına bakacak vakit kalmıyorsa bir denemeyi çalışmaya çevir.';
    return el('p', { class: 'ikincil' }, m);
  }

  /* Grafiğin ekran okuyucu tablosu (table.gizli) genişleyip sayfayı yana kaydırmasın diye kırpan sarmalayıcı. */
  function grafikKap(g) { return el('div', { class: 'gd-grafik' }, g); }

  /* ---------- liste ekranı ---------- */
  function listeCiz(kap, Y) {
    var L = sirali(Y), baska = denemeler().filter(function (k) { return k && k.id && !buProgramMi(k, Y); });
    var yeniDugme = function (tur) { return ui.dugme('Deneme gir', { tur: tur || 'ana', simge: 'arti', tikla: function () { CM.ekran.git('deneme', 'yeni'); } }); };
    if (!L.length) {
      kap.appendChild(ui.kart(null, ui.bos({ simge: 'test', baslik: 'İlk denemenle başla', metin: 'Sonucu ders ders gir; netin ve gidişin burada görünsün.', eylem: { ad: 'İlk denemeni gir', tikla: function () { CM.ekran.git('deneme', 'yeni'); } } })));
      kap.appendChild(hazirlik(Y));
      baskaKart(kap, baska, Y);
      return;
    }
    var turler = [], say = {};
    L.forEach(function (h) { if (!say[h.oturum]) { say[h.oturum] = 0; turler.push(h.oturum); } say[h.oturum]++; });
    var sonTur = L[L.length - 1].oturum;
    if (!secOturum || turler.indexOf(secOturum) < 0) secOturum = sonTur;
    var D = L.filter(function (h) { return h.oturum === secOturum; }), son = D[D.length - 1];
    kap.appendChild(el('div', { class: 'sira ara' },
      turler.length > 1 ? ui.cipSecim({ etiket: 'Oturum türü', secili: secOturum, secenekler: turler.map(function (t) { return { deger: t, ad: oturumAd(Y, t) + ' (' + say[t] + ')' }; }), degisti: function (v) { if (v) { secOturum = v; secBirim = null; CM.ekran.yenile(); } } }) : el('span', { class: 'ikincil' }, oturumAd(Y, secOturum) === 'Tümü' ? L.length + '\u00a0deneme' : oturumAd(Y, secOturum) + ' · ' + L.length + '\u00a0deneme'),
      yeniDugme()));

    // son deneme · sakin bakış
    var sb = sakinBakis(son, L), hedef = oturumHedef(Y, secOturum);
    var sonKart = el('section', { class: 'kart vurgu', 'aria-label': 'Son deneme' }, el('span', { class: 'etiket' }, 'Son deneme · sakin bakış'), sb.ust, sb.govde);
    if (hedef != null) sonKart.appendChild(el('p', { class: 'ikincil' }, 'Hedefin ' + netYaz(hedef) + '\u00a0net. ' + (son.toplamNet >= hedef ? 'Son denemede hedefinin üstündesin.' : 'Aradaki fark ' + netYaz(hedef - son.toplamNet) + '\u00a0net.')));
    else if (CM.ekran.var('hedef')) sonKart.appendChild(el('p', { class: 'ikincil' }, 'Bu oturum için hedef netin yok. ', el('a', { href: '#/hedef' }, 'Hedef netini belirle'), '; grafikte çizgi olarak görürsün.'));
    sonKart.appendChild(el('div', { class: 'dugmeler' },
      ui.dugme('Ayrıntı', { tur: 'ikinci', tikla: function () { CM.ekran.git('deneme', son.id); } }),
      !son.bakis ? ui.dugme('Üç soruluk değerlendirme', { tur: 'sade', simge: 'kalem', tikla: function () { yeniKayit = son.id; CM.ekran.git('deneme', son.id); } }) : null));

    // grafik: toplam net
    var grafikKart = el('section', { class: 'kart', 'aria-label': 'Net gidişi' }, ui.baslik('grafik', 'Net gidişi'));
    if (D.length < 2) grafikKart.appendChild(el('p', { class: 'ikincil' }, 'Gidiş çizgisi ikinci denemeden sonra çizilir.'));
    else {
      var G10 = D.slice(-12), netler = G10.map(function (h) { return h.toplamNet; });
      var seri = [{ ad: 'Deneme neti', veri: G10.map(function (h) { return { ad: T.trTarih(h.tarih, { kisa: true }), deger: h.toplamNet }; }) }];
      if (D.length >= 4) seri.push({ ad: 'Son üç denemenin ortalaması', veri: G10.map(function (h) {
        var i = D.indexOf(h), P = D.slice(Math.max(0, i - 2), i + 1); return { ad: '', deger: P.length === 3 ? yuv(ort(P.map(function (x) { return x.ham; }))) : null };
      }) });
      var en = D.reduce(function (a, x) { return !a || x.toplamNet > a.toplamNet ? x : a; }, null);
      grafikKart.appendChild(grafikKap(ui.cizgiGrafik({
        baslik: 'Toplam net · ' + oturumAd(Y, secOturum), birim: 'net', hedef: hedef != null ? hedef : undefined, seriler: seri,
        ozet: 'Son ' + G10.length + ' denemede en düşük ' + netYaz(Math.min.apply(null, netler)) + ', en yüksek ' + netYaz(Math.max.apply(null, netler)) + '; son deneme ' + netYaz(son.toplamNet) + '.' + (hedef != null ? ' Kesik çizgi hedefin (' + netYaz(hedef) + ').' : '')
      })));
      grafikKart.appendChild(el('p', el('b', 'En iyi denemen: '), en.gorunenAd + ' · ' + T.trTarih(en.tarih, { yil: true }) + ' · ' + netYaz(en.toplamNet) + '\u00a0net.'));
      if (D.length >= 4) grafikKart.appendChild(ui.neden('Mavi çizgi son üç denemenin ortalamasıdır.', 'Ortalama, tek bir denemenin iniş çıkışından az etkilenir; gidişini daha doğru gösterir.'));
    }

    // grafik: ders bazında
    var birimler = [], gorB = {};
    D.forEach(function (h) { h.birimler.forEach(function (b) { if (!gorB[b.kod]) { gorB[b.kod] = 1; birimler.push({ deger: b.kod, ad: b.ad }); } }); });
    if (!secBirim || !gorB[secBirim]) secBirim = birimler.length ? birimler[0].deger : null;
    var dersKart = el('section', { class: 'kart', 'aria-label': 'Ders bazında net' }, ui.baslik('analiz', 'Ders bazında net'));
    var dersGovde = el('div', { class: 'yigin' });
    function dersCiz() {
      ui.bosalt(dersGovde);
      var P = [], adB = '', soruB = null;
      D.forEach(function (h) { h.birimler.forEach(function (b) { if (b.kod === secBirim) { P.push({ ad: T.trTarih(h.tarih, { kisa: true }), deger: b.net }); adB = b.ad; soruB = b.soru; } }); });
      P = P.slice(-12);
      if (P.length < 2) { dersGovde.appendChild(el('p', { class: 'ikincil' }, adB + ' için tek kayıt var: ' + (P[0] ? netYaz(P[0].deger) + '\u00a0net.' : '') + ' Çizgi ikinci kayıttan sonra çizilir.')); return; }
      var N = P.map(function (x) { return x.deger; });
      dersGovde.appendChild(grafikKap(ui.cizgiGrafik({ baslik: adB + (soruB ? ' · ' + soruB + '\u00a0soru' : ''), birim: 'net', veri: P, enAz: Math.min(0, Math.min.apply(null, N)),
        ozet: adB + ': son ' + P.length + ' denemede ' + netYaz(Math.min.apply(null, N)) + ' ile ' + netYaz(Math.max.apply(null, N)) + ' arasında; son deneme ' + netYaz(N[N.length - 1]) + '.' })));
    }
    if (birimler.length) {
      dersKart.appendChild(ui.alan('Ders', ui.secim({ secenekler: birimler, secili: secBirim, degisti: function (v) { secBirim = v; dersCiz(); } })));
      dersKart.appendChild(dersGovde); dersCiz();
    }

    // liste
    var listeKart = el('section', { class: 'kart', 'aria-label': 'Deneme kayıtları' },
      el('div', { class: 'kart-ust' }, ui.baslik('liste', 'Deneme kayıtların'), ui.rozet(D.length + '\u00a0kayıt')),
      el('div', { class: 'liste' }, D.slice().reverse().slice(0, gosterDeneme).map(function (h) {
        return ui.satir({ simge: 'test', baslik: h.gorunenAd, alt: [T.trTarih(h.tarih, { yil: true }) + ' · ', ui.dybOzet(h), ' · Kaynak: ' + kaynakAd(h.kaynak)], sag: netYaz(h.toplamNet),
          etiket: h.gorunenAd + ', ' + T.trTarih(h.tarih, { yil: true }) + ', kaynak ' + kaynakAd(h.kaynak) + ', ' + netYaz(h.toplamNet) + '\u00a0net: ayrıntı, düzelt ya da sil', tikla: function () { CM.ekran.git('deneme', h.id); } });
      })),
      D.length > gosterDeneme ? el('div', { class: 'dugmeler' }, ui.dugme('Daha eski denemeleri göster (' + (D.length - gosterDeneme) + ')', { tur: 'ikinci', tikla: function () { gosterDeneme += 30; CM.ekran.yenile(); } })) : null,
      siklikNotu(L));
    CM.acilir.kart(listeKart, { ekran: 'deneme', kod: 'kayitlar', ilk: true });
    kap.appendChild(el('div', { class: 'izgara iki gd-ust-hiza' },
      el('div', { class: 'yigin genis' }, sonKart, listeKart, hazirlik(Y)),
      el('div', { class: 'yigin genis' }, grafikKart, birimler.length ? dersKart : null)));
    baskaKart(kap, baska, Y);
  }
  function baskaKart(kap, baska, Y) {
    if (!baska.length) return;
    kap.appendChild(ui.akordeon('Başka sınav için girdiğin denemeler (' + baska.length + ')', [
      el('p', { class: 'ikincil' }, 'Bu kayıtlar şimdiki sınavının derslerine uymuyor; grafiklere katılmaz, burada durur.'),
      el('div', { class: 'liste' }, baska.map(function (k) {
        var h = hesap(k, Y);
        return ui.satir({ baslik: k.ad || 'Deneme', alt: T.gecerli(h.tarih) ? T.trTarih(h.tarih, { yil: true }) : '', sag: netYaz(h.toplamNet), tikla: function () { CM.ekran.git('deneme', k.id); } });
      }))]));
  }

  function ciz(kap, param) {
    if (!S.hazir) {
      kap.appendChild(ui.kutu('dikkat', 'Sınav bilgileri yüklenemedi', el('div', { class: 'yigin sik' }, el('p', 'İnternete bağlıyken yeniden dene.'), el('div', ui.dugme('Yeniden dene', { tikla: function () { S.yenidenYukle().then(function () { CM.ekran.yenile(); }); } })))));
      return;
    }
    var Y = yapi();
    if (!Y || !Y.oturumlar.length) {
      kap.appendChild(ui.kart(null, ui.bos({ simge: 'hedef', baslik: 'Önce sınavını seç', metin: 'Hangi sınava hazırlandığını söylersen deneme sonucunu o sınavın testleriyle girersin.', eylem: { ad: 'Sınavını seç', tikla: function () { CM.ekran.git('ayarlar', 'profil'); } } })));
      return;
    }
    if (typeof param === 'string' && param) {
      if (param === 'yeni') return formCiz(kap, null, Y);
      if (param.indexOf('duzelt-') === 0) return formCiz(kap, param.slice(7), Y);
      return ayrintiCiz(kap, param, Y);
    }
    listeCiz(kap, Y);
  }

  CM.ekran.kaydet({ kod: 'deneme', ad: 'Denemeler', kisaAd: 'Deneme', simge: 'grafik', sira: 40, grup: 'ana', ciz: ciz });
})();
