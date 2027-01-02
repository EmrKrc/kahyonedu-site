/* Kahyon Çalışma Masası · Testler ekranı — soru bankası / test kaydı ve yanlış defteri.
   Kayıt: testler[] = {id, tarih, ders, konu|null, d, y, b, dk|null, kaynak|null, neden|null, sureEklendi?, tekrarOnce?}
   tekrarOnce = {konu, once, sonra}: yalnız "Bu test tekrarın sayılsın mı?" sorusuna "Evet" denen testte. once = dereceden önceki konu kaydının TAM kopyası
   (yoksa null), sonra = derecenin yazdığı kayıt. Test silinir ya da konusu değişirse ve konu kaydı hâlâ "sonra" ile birebir aynıysa "once" geri konur.
   Yanlış defteri: yanlislar[] = {id, tarih, ders, konu|null, neden, not, cozuldu:'ISO'|null, test? (bağlı test), adet?, durak?, foto?} (ayrıntı: yanlis.js)
   Test kaydında "doğrulardan kaçında emin değildin?" → yanlislar[] içine {neden:'emin', adet, eminTest:<testId>}: tekrar düzenine girer, yanlış sayılmaz; testin d/y/b ve neti DEĞİŞMEZ.
   Test süresi çalışma süresine eklenirse gunler[tarih].oturumlar içine {…, kaynak:'elle', test:<testId>} yazılır (çift sayım olmasın
   diye yalnız onay kutusu açıksa); test silinince ya da düzeltilince bu oturum da güncellenir. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  var takip = CM.takip = CM.takip || {};

  var NEDEN = [['bilgi', 'Bilgi eksiği'], ['kavram', 'Kavram karıştı'], ['islem', 'İşlem hatası'], ['dikkat', 'Dikkat / okuma'], ['sure', 'Süre yetmedi'], ['tahmin', 'Tahmin']];
  var NEDEN_ACIKLAMA = { bilgi: 'Konuyu bilmiyordum ya da eksik biliyordum', dikkat: 'Biliyordum; soruyu yanlış okudum ya da yanlış işaretledim', sure: 'Yetişmedi ya da aceleye geldi', islem: 'Yol doğruydu, işlemde hata yaptım', kavram: 'İki kavramı ya da kuralı birbirine karıştırdım', tahmin: 'Bilmeden işaretledim; doğru çıksa bile öğrenmiş sayılmam' };
  var IC_KAYNAK = ['Tekrar testi', 'Kahyon alıştırma soruları', 'Çalışma sonu'];      // 'Çalışma sonu': çalışma bitince çıkan kutudan yazılan kayıt (odak.js · bittiKutu)
  /* Nedene göre sonraki adım: yazilar/yanlisin-sana-ne-soyluyor sayfasındaki cümlelerle aynıdır; biri değişirse öbürü de değişir. */
  var NEDEN_ADIM = { bilgi: 'Konuya dön; konuyu yeniden çalış.', kavram: 'İki kavramı yan yana yaz, farkını kendi cümlenle anlat.', islem: 'Soruyu yeniden, yavaş ve adım adım çöz.', dikkat: 'Soru kökünü altını çizerek yeniden oku; “değildir” gibi sözcüklere bak.', sure: 'Süre tutarak benzer soruları çözmeyi dene.', tahmin: 'Doğru çıksa da öğrenilmiş sayma; tekrar listesine ekle.' };
  takip.nedenAdim = function (k) { return NEDEN_ADIM[k] || ''; };
  takip.NEDEN = NEDEN;
  function nedenAd(k) { for (var i = 0; i < NEDEN.length; i++) if (NEDEN[i][0] === k) return NEDEN[i][1]; return null; }
  takip.nedenAd = nedenAd;

  var sekme = 'test';
  var suz = { ders: '', aralik: '30', bas: '', bit: '' };
  var gosterGun = 5;
  var taslak = { ders: '', konu: '', kaynak: '', sayactan: false };

  function kopya(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  function testler() { return V.al('testler', []) || []; }
  function yanlislar() { return V.al('yanlislar', []) || []; }
  function gunu(t) { return String(t && t.tarih || '').slice(0, 10); }
  function dersAd(kod) { return kod ? (S.dersAd(kod) || 'Ders') : 'Ders belirtilmedi'; }
  function konuAd(id) { var k = id ? S.konu(id) : null; return k ? k.ad : null; }
  function yenile() { CM.ekran.yenile(); }
  function bagli(x, id) { return !!x && (x.test === id || x.tahminTest === id || x.eminTest === id); }
  function topla(g) { g.dk = (g.oturumlar || []).reduce(function (a, o) { return a + (o && o.dk > 0 ? o.dk : 0); }, 0); }

  takip.sonra = ui.pencereSonrasi;      // ekran değiştiren iş, kapanan pencerenin geri adımı bitince (arayuz.js; pano da aynı kuralı kullanır)

  /* ════════ ortak: Doğru / Yanlış / Boş (büyük − + tuşlu) ════════ */
  takip.dyb = function (s) {
    s = s || {};
    var G = {}, kok;
    function oku(g) { var v = Math.round(+g.value); return isFinite(v) && v > 0 ? Math.min(999, v) : 0; }
    function haber() { if (s.degisti) s.degisti(kok.al()); }
    function kutu(kod, ad, deger) {
      var g = el('input', { type: 'number', class: 'girdi', inputmode: 'numeric', min: 0, max: 999, step: 1, value: deger > 0 ? deger : '', placeholder: '0', 'aria-label': ad + ' sayısı' });
      function koy(v) { v = Math.max(0, Math.min(999, v)); g.value = v || ''; haber(); }
      g.addEventListener('input', haber);
      g.addEventListener('focus', function () { try { g.select(); } catch (e) { /* yok say */ } });
      G[kod] = g;
      return el('div', { class: 'tk-dyb-kutu ' + kod, role: 'group', 'aria-label': ad },
        el('span', { class: 'tk-dyb-ad' }, ui.dybIsaret(kod), ad),
        el('button', { type: 'button', class: 'dugme ikinci simgeli', 'aria-label': ad + ': bir azalt', onclick: function () { koy(oku(g) - 1); } }, ui.simge('eksi')),
        g,
        el('button', { type: 'button', class: 'dugme ikinci simgeli', 'aria-label': ad + ': bir artır', onclick: function () { koy(oku(g) + 1); } }, ui.simge('arti')));
    }
    kok = el('div', { class: 'tk-dyb' }, el('div', { class: 'tk-dyb-ic' }, kutu('d', 'Doğru', s.d), kutu('y', 'Yanlış', s.y), kutu('b', 'Boş', s.b)));
    kok.al = function () { return { d: oku(G.d), y: oku(G.y), b: oku(G.b) }; };
    kok.koy = function (v) { G.d.value = v.d || ''; G.y.value = v.y || ''; G.b.value = v.b || ''; };
    kok.odak = function () { try { G.d.focus(); } catch (e) { /* yok say */ } };
    return kok;
  };

  function kuralCumle() {
    var a = S.aktif(), k = a ? a.kural : null;
    if (k > 0) return 'Bu sınavda ' + k + '\u00a0yanlış 1 doğruyu götürür.';
    if (k === 0) return 'Bu sınavda yanlışlar doğruyu götürmez; net, doğru sayındır.';
    return 'Bu sınavda yanlışların neti nasıl etkilediği bilgisi yok; net olarak doğru sayın gösterilir.';
  }
  function toplam(L) {
    var o = { kayit: L.length, n: 0, d: 0, y: 0, b: 0, net: 0, oran: null };
    L.forEach(function (t) { o.d += +t.d || 0; o.y += +t.y || 0; o.b += +t.b || 0; });
    o.n = o.d + o.y + o.b; o.net = S.net(o.d, o.y); o.oran = o.n ? o.d / o.n : null;
    return o;
  }
  takip.testToplam = toplam;
  function aralik_(L) { return L.reduce(function (A, x, i) { if (i) A.push(' · '); A.push(x); return A; }, []); }
  function dybYaz(t) { return (+t.d || 0) + '\u00a0D\u00a0·\u00a0' + (+t.y || 0) + '\u00a0Y\u00a0·\u00a0' + (+t.b || 0) + '\u00a0B'; }
  function dybUzun(t) { return (+t.d || 0) + '\u00a0doğru, ' + (+t.y || 0) + '\u00a0yanlış, ' + (+t.b || 0) + '\u00a0boş'; }

  /* ════════ kayıt işlemleri ════════ */
  function ertelemeSifirla(ders) {
    var e = V.al('erteleme'); if (!ders || !e || !e.sayac || !e.sayac[ders]) return;
    V.degistir('erteleme', function (x) { if (x.sayac) x.sayac[ders] = 0; });
  }
  function oturumYaz(t) {
    ertelemeSifirla(t.ders);
    return V.degistir('gunler', function (g) {
      var x = g[t.tarih] || (g[t.tarih] = { dk: 0, oturumlar: [] });
      if (!Array.isArray(x.oturumlar)) x.oturumlar = [];
      x.oturumlar.push({ ders: t.ders || null, dk: t.dk, saat: t.tarih === T.bugun() ? T.saat() : null, kaynak: 'elle', test: t.id });
      topla(x);
    }, {});
  }
  function oturumSil(testId) {
    var var_ = Object.keys(V.al('gunler', {}) || {}).some(function (iso) { return ((V.al('gunler')[iso] || {}).oturumlar || []).some(function (o) { return o && o.test === testId; }); });
    if (!var_) return Promise.resolve();
    return V.degistir('gunler', function (g) {
      Object.keys(g).forEach(function (iso) {
        var x = g[iso]; if (!x || !Array.isArray(x.oturumlar)) return;
        var n = x.oturumlar.filter(function (o) { return !(o && o.test === testId); });
        if (n.length !== x.oturumlar.length) { x.oturumlar = n; topla(x); if (!n.length) delete g[iso]; }
      });
    }, {});
  }
  function sureSigar(tarih, dk, testId) {
    var g = (V.al('gunler', {}) || {})[tarih], var_ = 0;
    if (g) (g.oturumlar || []).forEach(function (o) { if (o && o.dk > 0 && o.test !== testId) var_ += o.dk; });
    return var_ + dk <= 1440;
  }
  function temiz(k) {
    function s(x) { x = Math.round(+x); return isFinite(x) && x > 0 ? Math.min(999, x) : 0; }
    var dk = Math.round(+k.dk);
    var t = {
      id: k.id || V.kimlik(), tarih: T.gecerli(k.tarih) ? k.tarih : T.bugun(), ders: k.ders || null, konu: k.konu || null,
      d: s(k.d), y: s(k.y), b: s(k.b), dk: isFinite(dk) && dk > 0 ? Math.min(600, dk) : null,
      kaynak: k.kaynak ? String(k.kaynak).replace(/\s+/g, ' ').trim().slice(0, 60) || null : null, neden: nedenAd(k.neden) ? k.neden : null
    };
    if (t.kaynak && typeof k.kitap === 'string' && k.kitap) t.kitap = k.kitap.slice(0, 40);   // kitap kimliği isteğe bağlı; yoksa alan hiç yazılmaz
    return t;
  }
  /* ════════ test kaydı tekrar sayılsın ════════
     Kayıttan sonra, konu bugün ya da daha önce tekrar sırasındaysa ve en az 5 soru çözüldüyse sorulur. Derece doğru oranından: %70 ve üstü İyi (3),
     %50–70 Zor (2), altı Unuttum (1); "Kolay" hiç verilmez, tahminle bulunan doğrular orana katılmaz. Eski test kayıtları geriye dönük işlenmez.
     Test ile tekrar tek geri almaya bağlıdır: önceki konu kaydı testin kendisinde (tekrarOnce) durur; geri alma koşulu tarih değil, birebir eşitliktir. */
  function esitMi(a, b) {
    if (a === b) return true;
    if (a == null || b == null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    var ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every(function (k) { return Object.prototype.hasOwnProperty.call(b, k) && esitMi(a[k], b[k]); });
  }
  function konuKaydi(id) { var k = (V.al('konular', {}) || {})[id]; return k == null ? null : kopya(k); }
  function tekrarOnceGecerli(x) { return !!x && typeof x === 'object' && typeof x.konu === 'string' && !!x.konu && !!x.sonra && typeof x.sonra === 'object' && (x.once === null || typeof x.once === 'object'); }
  /* → {gr, kg} | null. tahmin: tahminle bulunan doğru sayısı (orana katılmaz). */
  takip.tekrarSayilirMi = function (t, tahmin) {
    if (!t || !t.konu || !takip.hesap || !takip.baglam || !CM.fsrs) return null;
    var bugun = T.bugun(), kg = gunu(t), n = (+t.d || 0) + (+t.y || 0) + (+t.b || 0), k = (V.al('konular', {}) || {})[t.konu];
    if (kg !== bugun && kg !== T.ekle(bugun, -1)) return null;                          // eski tarihli kayıt geriye dönük işlenmez (dün: gece yarısından sonra girilen kayıt)
    if (n < 5 || !k || +k.d !== 1 || typeof k.sonraki !== 'string' || k.sonraki > kg) return null;
    var c = takip.baglam(); if (c.gecerli && !c.gecerli(t.konu)) return null;
    var o = Math.max(0, (+t.d || 0) - Math.max(0, +tahmin || 0)) / n;
    return { gr: o >= 0.7 ? 3 : o >= 0.5 ? 2 : 1, kg: kg };
  };
  /* Dereceyi işler; önce testin kaydına tekrarOnce yazılır, sonra konu kaydı. → Promise<yeni konu kaydı | null> */
  takip.tekrarSay = function (testId, gr, kg) {
    var t = null; testler().forEach(function (x) { if (x && x.id === testId) t = x; });
    if (!t || !t.konu || [1, 2, 3].indexOf(gr) < 0) return Promise.resolve(null);
    var c = takip.baglam(), bugun = T.bugun(), ck = c;
    kg = kg || bugun;
    if (kg !== bugun && typeof c.kalan === 'number') { ck = {}; Object.keys(c).forEach(function (a) { ck[a] = c[a]; }); ck.kalan = c.kalan + takip.hesap.fark(bugun, kg); }
    var once = konuKaydi(t.konu), sonra = kopya(takip.hesap.derecele(once, gr, kg, ck)), konu = t.konu;
    return V.degistir('testler', function (L) { L.forEach(function (x) { if (x && x.id === testId) x.tekrarOnce = { konu: konu, once: kopya(once), sonra: kopya(sonra) }; }); }, [])
      .then(function () { return V.degistir('konular', function (G) { if (esitMi(G[konu] == null ? null : G[konu], once)) G[konu] = kopya(sonra); }, {}); })
      .then(function () { return konuKaydi(konu); });
  };
  /* Geri alma koşulu: konu kaydı bugün "sonra" ile BİREBİR aynıysa "once" geri konur (null ise kayıt silinir); arada başka tekrar yapıldıysa dokunulmaz. → Promise<bool> */
  function tekrarGeriKoy(tk) {
    if (!tekrarOnceGecerli(tk) || !esitMi(konuKaydi(tk.konu), tk.sonra)) return Promise.resolve(false);
    var yapildi = false;
    return V.degistir('konular', function (G) { if (!esitMi(G[tk.konu] == null ? null : G[tk.konu], tk.sonra)) return; if (tk.once) G[tk.konu] = kopya(tk.once); else delete G[tk.konu]; yapildi = true; }, {}).then(function () { return yapildi; });
  }
  /* Silmenin "Geri al"ı: konu kaydı geri alınmış "once" ile birebir aynıysa derece yeniden yerine konur. */
  function tekrarYenidenKoy(tk) {
    if (!tekrarOnceGecerli(tk) || !esitMi(konuKaydi(tk.konu), tk.once)) return Promise.resolve(false);
    return V.degistir('konular', function (G) { if (esitMi(G[tk.konu] == null ? null : G[tk.konu], tk.once)) G[tk.konu] = kopya(tk.sonra); }, {}).then(function () { return true; });
  }
  /* "Geri al" (soru bildirimi): derece geri alınır ve testteki alan kalkar; test kaydı yerinde kalır. */
  takip.tekrarGeri = function (testId) {
    var tk = null; testler().forEach(function (x) { if (x && x.id === testId && x.tekrarOnce) tk = kopya(x.tekrarOnce); });
    if (!tk) return Promise.resolve(false);
    return tekrarGeriKoy(tk).then(function (y) { return V.degistir('testler', function (L) { L.forEach(function (x) { if (x && x.id === testId) delete x.tekrarOnce; }); }, []).then(function () { return y; }); });
  };
  /* → Promise<null | {metin, geri}>. "Tekrar işlendi … [Geri al]" haberini çağıran verir (tekrarHaber): testte yanlış varsa hemen ardından
     "Yanlışların nedeni?" penceresi açılır; haber o anda verilseydi şerit pencerenin arkasında kalır, "Geri al"a dokunulamazdı. */
  function tekrarSor(t, tahmin) {
    var s = takip.tekrarSayilirMi(t, tahmin), haber = null;
    if (!s) return Promise.resolve(null);
    var p = ui.pencere({
      baslik: 'Kaydedildi',
      icerik: [el('p', el('b', 'Bu konu tekrar sırandaydı.'), ' Bu test tekrarın sayılsın mı?'), el('p', { class: 'ikincil' }, konuAd(t.konu) || '')],
      eylemler: [{ ad: 'Hayır', tur: 'ikinci', deger: false }, { ad: 'Evet, sayılsın', tur: 'ana', tikla: function () {
        return takip.tekrarSay(t.id, s.gr, s.kg).then(function (y) {
          if (!y) return;
          var kisa = +y.d === 2 ? 'Konu pekişti.' : y.sonraki ? 'Sıradaki tekrar: ' + T.trTarih(y.sonraki) + '.' : 'Sınavdan önce başka tekrar günü yok.';
          haber = { metin: 'Tekrar işlendi. ' + kisa, kisa: kisa,
            geri: function () { takip.tekrarGeri(t.id).then(yenile); } };
          yenile();
        });
      } }]
    });
    return p.bitti.then(function () { return haber; }, function () { return haber; });
  }
  /* Tekrar haberini verir. Açık bir pencere varsa (ör. "kendi kuralın" önerisi) kapanmasını bekler: şerit ve "Geri al" hep dokunulabilir yerde çıkar.
     on: önüne eklenecek söz (yanlış nedeni seçildiyse "Yanlış defterine eklendi. …"); o zaman düğmenin adı açık yazılır: "Tekrarı geri al".
     O hâlde "Tekrar işlendi." yinelenmez (düğmenin adı zaten söylüyor): dar ekranda şerit kısa kalır. */
  function tekrarHaber(haber, on) {
    if (!haber) return;
    function ver() {
      if (ui.pencereAcik && ui.pencereAcik()) { setTimeout(ver, 300); return; }
      ui.bildir(on ? on + ' ' + (haber.kisa || haber.metin) : haber.metin, on ? { eylem: { ad: 'Tekrarı geri al', tikla: haber.geri } } : { geriAl: haber.geri });
    }
    ver();
  }

  /* testEkle({tarih, ders, konu, d, y, b, dk, kaynak}, {sureEkle}) → Promise<kayıt> (ekranı yenilemez, bildirmez) */
  takip.testEkle = function (k, s) {
    s = s || {};
    var t = temiz(k);
    if (s.sureEkle && t.dk && sureSigar(t.tarih, t.dk, t.id)) t.sureEklendi = true;
    return V.degistir('testler', function (L) { L.push(t); }, []).then(function () { return t.sureEklendi ? oturumYaz(t) : null; }).then(function () { return t; });
  };
  /* testSil(id, {sessiz}) → Promise; bağlı çalışma süresi ve yanlış defteri kaydı da kalkar. sessiz değilse "Geri al" sunar. */
  takip.testSil = function (id, s) {
    s = s || {};
    var t = null, yl = [];
    testler().forEach(function (x) { if (x && x.id === id) t = kopya(x); });
    if (!t) return Promise.resolve(false);
    yanlislar().forEach(function (x) { if (bagli(x, id)) yl.push(kopya(x)); });
    return V.degistir('testler', function (L) { for (var i = L.length - 1; i >= 0; i--) if (L[i] && L[i].id === id) L.splice(i, 1); }, [])
      .then(function () { return oturumSil(id); })
      .then(function () { return yl.length ? V.degistir('yanlislar', function (L) { for (var i = L.length - 1; i >= 0; i--) if (bagli(L[i], id)) L.splice(i, 1); }, []) : null; })
      .then(function () { return t.tekrarOnce ? tekrarGeriKoy(t.tekrarOnce) : false; })      // bu testle işlenen tekrar derecesi de geri alınır (koşul: birebir eşitlik)
      .then(function (tekrarGeri) {
        if (!s.sessiz) {
          ui.bildir('Test kaydı silindi.', { geriAl: function () {
            V.degistir('testler', function (L) { L.push(t); }, [])
              .then(function () { return tekrarGeri ? tekrarYenidenKoy(t.tekrarOnce) : null; })
              .then(function () { return t.sureEklendi ? oturumYaz(t) : null; })
              .then(function () { return yl.length ? V.degistir('yanlislar', function (L) { yl.forEach(function (x) { L.push(x); }); }, []) : null; })
              .then(yenile);
          } });
          yenile();
        }
        return true;
      });
  };
  function testGuncelle(id, yeni, sureEkle) {
    var t = temiz(yeni); t.id = id;
    var eski = null; testler().forEach(function (x) { if (x && x.id === id) eski = x; });
    if (eski && eski.neden && !yeni.neden) t.neden = eski.neden;
    // Tekrar sayılmış test: doğru ya da yanlış sayısı değişse de verilmiş derece değişmez, yeniden sorulmaz (alan korunur).
    // Yalnız konu ya da ders değişirse test silinmiş gibi geri alma koşulu denenir ve alan kaldırılır.
    var tkEski = eski && tekrarOnceGecerli(eski.tekrarOnce) ? kopya(eski.tekrarOnce) : null, tkKalkar = !!tkEski && (t.konu !== eski.konu || t.ders !== eski.ders);
    if (tkEski && !tkKalkar) t.tekrarOnce = tkEski;
    if (sureEkle && t.dk && sureSigar(t.tarih, t.dk, id)) t.sureEklendi = true;
    return V.degistir('testler', function (L) { for (var i = 0; i < L.length; i++) if (L[i] && L[i].id === id) L[i] = t; }, [])
      .then(function () { return tkKalkar ? tekrarGeriKoy(tkEski) : null; })
      .then(function () { return oturumSil(id); })
      .then(function () { return t.sureEklendi ? oturumYaz(t) : null; })
      .then(function () {
        if (!yanlislar().some(function (x) { return bagli(x, id); })) return null;
        return V.degistir('yanlislar', function (L) { L.forEach(function (x) {
          if (x && x.test === id) { x.ders = t.ders; x.konu = t.konu; x.tarih = t.tarih; x.adet = t.y; }
          else if (bagli(x, id)) { x.ders = t.ders; x.konu = t.konu; x.tarih = t.tarih; if (x.eminTest && t.d > 0 && x.adet > t.d) x.adet = t.d; }
        }); }, []);
      }).then(function () { return t; });
  }
  /* Bir testin yanlış nedenini yazar; yanlış defterine düşer (aynı test için tek kayıt). */
  function nedenYaz(t, neden) {
    return V.degistir('testler', function (L) { L.forEach(function (x) { if (x && x.id === t.id) x.neden = neden; }); }, []).then(function () {
      return V.degistir('yanlislar', function (L) {
        var e = null; L.forEach(function (x) { if (x && x.test === t.id) e = x; });
        if (e) e.neden = neden;
        else L.push(takip.yeniYanlis({ tarih: gunu(t), ders: t.ders || null, konu: t.konu || null, neden: neden, not: '', test: t.id, adet: +t.y || 1 }));
      }, []);
    });
  }
  /* haber (isteğe bağlı): bu testle işlenen tekrarın haberi; pencere kapanınca (neden seçilsin ya da seçilmesin) "Geri al" ile birlikte verilir. */
  function nedenPencere(t, haber) {
    var secildi = false;
    var p = ui.pencere({
      baslik: 'Yanlışların nedeni?',
      icerik: [el('p', dersAd(t.ders) + (konuAd(t.konu) ? ' · ' + konuAd(t.konu) : '') + ' · ' + t.y + '\u00a0yanlış'),
        el('p', { class: 'ikincil' }, 'Çoğu için hangisi geçerliyse ona dokun; yanlış defterine düşer, sonra not ekleyebilirsin.'),
        el('div', { class: 'secenekler iki', role: 'group', 'aria-label': 'Yanlış nedeni' }, NEDEN.map(function (n, i) {
          return el('button', { type: 'button', class: 'secenek', 'data-ilk-odak': i === 0 ? '' : null, onclick: function () {
            secildi = true;
            nedenYaz(t, n[0]).then(function () {
              p.kapat(); ui.bildir('Yanlış defterine eklendi. ' + NEDEN_ADIM[n[0]]); yenile(); if (takip.kuralTeklifi) takip.sonra(takip.kuralTeklifi);
              if (haber) setTimeout(function () { tekrarHaber(haber, 'Yanlış defterine eklendi.'); }, 700);      // kural önerisi penceresi açılacaksa (300 ms sonra) onun kapanması beklenir
            });
          } }, el('span', { class: 'secenek-govde' }, el('b', n[1]), el('small', NEDEN_ACIKLAMA[n[0]])));
        }))],
      eylemler: [{ ad: 'Şimdi değil', tur: 'ikinci' }]
    });
    if (haber) p.bitti.then(function () { if (!secildi) tekrarHaber(haber); });
    return p;
  }

  /* ════════ konu seçimi (ders değişince dolar; konu çoksa aranır) ════════ */
  function konuSecim(ders, secili) {
    var deger = secili || '', sel = el('select', { class: 'girdi', 'aria-label': 'Konu' });
    var ara = ui.girdi({ tur: 'search', yer: 'Konu ara', 'aria-label': 'Konu ara', autocomplete: 'off' });
    var kok = el('div', { class: 'yigin sik' }, ara, sel);
    function doldur() {
      var q = takip.norm(ara.value), a = ders ? S.konuAgaci(ders) : null, say = 0, bulunan = 0, ilk = null;
      ui.bosalt(sel);
      sel.appendChild(el('option', { value: '' }, ders ? 'Konu belirtmeden' : 'Önce ders seç'));
      if (a) a.uniteler.forEach(function (u) {
        say += u.konular.length;
        var L = u.konular.filter(function (k) { return !q || k.id === deger || takip.norm(k.ad).indexOf(q) >= 0; });
        if (!L.length) return;
        L.forEach(function (k) { if (q && k.id !== deger) { bulunan++; if (!ilk) ilk = k.id; } });
        var ad = u.ad.length > 48 ? u.ad.slice(0, 46) + '…' : u.ad;
        sel.appendChild(el('optgroup', { label: ad }, L.map(function (k) { return el('option', { value: k.id }, k.ad); })));
      });
      ara.hidden = say <= 12;
      if (q && bulunan === 1 && ilk) deger = ilk;      // tek sonuç kaldıysa onu seç
      sel.value = deger; if (sel.value !== deger) { deger = ''; sel.value = ''; }
      sel.disabled = !ders;
    }
    ara.addEventListener('input', doldur);
    sel.addEventListener('change', function () { deger = sel.value; });
    doldur();
    kok.al = function () { return deger || null; };
    kok.dersDegisti = function (kod) { ders = kod; deger = ''; ara.value = ''; doldur(); };
    return kok;
  }
  takip.konuSecim = konuSecim;

  /* ════════ test formu (yeni kayıt: sayfada · düzeltme: pencerede) ════════ */
  function sonKaynaklar() {
    var L = [], gor = {};
    (V.al('kitaplar', []) || []).forEach(function (x) { if (x && x.ad) gor[x.ad] = true; });      // kitaplığındaki kitap aşağıda ilerlemesiyle zaten çıkar
    testler().slice().reverse().forEach(function (t) {
      var k = t && t.kaynak; if (!k || gor[k] || IC_KAYNAK.indexOf(k) >= 0) return;
      gor[k] = true; L.push(k);
    });
    return L.slice(0, 6);
  }
  function sayacVar(ders, iso) {
    var g = (V.al('gunler', {}) || {})[iso], dk = 0;
    if (g) (g.oturumlar || []).forEach(function (o) { if (o && o.kaynak === 'sayac' && o.ders === ders && o.dk > 0) dk += o.dk; });
    return dk;
  }
  /* Kısa test kaydı: yeni kayıtta açık alanlar ders + doğru + yanlış + Kaydet; konu, boş, tahmin, emin değildim, süre, gün ve kaynak "Ayrıntı ekle"nin altındadır.
     Bu alanları daha önce kullanmış kişide form açık gelir (var olan kayıtlardan okunur; yeni alan yok). Düzeltme penceresi her zaman tam formdur. */
  function ayrintiKullanir() {
    return testler().some(function (t) { return t && IC_KAYNAK.indexOf(t.kaynak) < 0 && (t.konu || +t.b > 0 || +t.dk > 0 || t.kaynak); }) ||
      yanlislar().some(function (x) { return x && (x.tahminTest || x.eminTest); });
  }
  /* Son ders hatırlanır: bu oturumda seçilen (taslak), yoksa son test kaydının dersi (ders hâlâ listedeyse).
     Son kayıttan okuma yalnız kısa formdadır: ayrıntılı formu kullanan kişide ders alanı eskisi gibi boş gelir (fark etmeden yanlış derse kayıt olmasın). */
  function sonDers() {
    var L = testler(), i, d;
    for (i = L.length - 1; i >= 0; i--) { d = L[i] && L[i].ders; if (d) return S.dersler().some(function (x) { return x.kod === d; }) ? d : ''; }
    return '';
  }
  function testForm(k, s) {
    s = s || {};
    var bugun = T.bugun(), yeni = !k;
    var kisa = yeni && !taslak.konu && !ayrintiKullanir();
    k = k || { ders: taslak.ders || (kisa ? sonDers() : ''), konu: taslak.konu, kaynak: taslak.kaynak, tarih: bugun };
    var kitapKutu = null;
    var ders = takip.dersSecim({ secili: k.ders || '', bosAd: 'Ders seç', degisti: function (v) { konu.dersDegisti(v); if (kitapKutu) kitapKutu.yenile(); if (yeni) { taslak.ders = v; taslak.konu = ''; } sureGuncelle(); kuralGuncelle(); } });
    var konu = konuSecim(k.ders || '', k.konu || '');
    var kuralKutu = el('div', { 'aria-live': 'polite' });
    function kuralGuncelle() {
      ui.bosalt(kuralKutu);
      var L = (yeni && takip.kuralMetni) ? takip.kuralMetni(ders.value, konu.al()) : [];
      if (L.length) kuralKutu.appendChild(ui.bilgi([el('b', L.length > 1 ? 'Kendi kuralların' : 'Kendi kuralın'), el('ul', { class: 'madde-liste' }, L.map(function (r) { return el('li', ui.simge('oksag', { boyut: 18 }), el('span', r.metin)); }))], 'iyi'));
    }
    konu.addEventListener('change', kuralGuncelle);
    var dyb = takip.dyb({ d: k.d, y: k.y, b: k.b, degisti: netGuncelle });
    var tahmin = yeni ? ui.girdi({ tur: 'number', min: 0, max: 999, step: 1, inputmode: 'numeric', yer: '0', deger: '' }) : null;
    var emin = yeni ? ui.girdi({ tur: 'number', min: 0, max: 999, step: 1, inputmode: 'numeric', yer: '0', deger: '' }) : null;
    var net = el('p', { class: 'tk-net', 'aria-live': 'polite' });
    var tarih = ui.girdi({ tur: 'date', deger: gunu(k) || bugun, max: bugun, min: T.ekle(bugun, -730) });
    var sure = ui.girdi({ tur: 'number', deger: k.dk > 0 ? k.dk : '', min: 0, max: 600, step: 1, inputmode: 'numeric', yer: 'dakika' });
    var lid = 'tk-kaynak-' + V.kimlik(), kaynaklar = sonKaynaklar();
    var kaynak = ui.girdi({ deger: k.kaynak && IC_KAYNAK.indexOf(k.kaynak) < 0 ? k.kaynak : (yeni ? '' : (k.kaynak || '')), en: 60, yer: 'Kitap ya da yayın adı', list: lid, autocomplete: 'off' });
    kitapKutu = CM.kaynak ? CM.kaynak.cipler(kaynak, function () { return ders.value || null; }) : null;
    if (k.kitap) kaynak.dataset.kitap = k.kitap;
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    var elleSure = false, sureAcik = yeni ? true : !!k.sureEklendi;
    var anahtar = ui.anahtar({ acik: sureAcik, etiket: 'Bu süreyi çalışma süreme ekle', degisti: function (v) { sureAcik = v; elleSure = true; } });
    var sureNot = el('small'), sureSatir = el('div', { class: 'ayar-satir tk-sure-ekle' }, el('div', el('span', 'Bu süreyi çalışma süreme ekle'), sureNot), anahtar);
    function netGuncelle() {
      var v = dyb.al(), n = v.d + v.y + v.b;
      net.textContent = n ? n + '\u00a0soru · net\u00a0' + ui.sayi(S.net(v.d, v.y)) + ' · %' + Math.round(v.d / n * 100) + '\u00a0doğru' : 'Sayıları girince netin burada görünür.';
    }
    function sureGuncelle() {
      var dk = Math.round(+sure.value) || 0, iso = tarih.value, sayacDk = ders.value ? sayacVar(ders.value, iso) : 0;
      sureSatir.hidden = !(dk > 0);
      if (yeni && !elleSure) {
        sureAcik = !(taslak.sayactan || sayacDk > 0);
        anahtar.setAttribute('aria-checked', sureAcik ? 'true' : 'false');
      }
      sureNot.textContent = sayacDk > 0 ? 'O gün bu derse sayaçla ' + T.dkYaz(sayacDk) + ' yazdın; aynı süre iki kez sayılmasın.' : taslak.sayactan && yeni ? 'Sayaçla kaydettiğin süre zaten yazıldı; aynı süre iki kez sayılmasın.' : 'Sayaç ya da “süre ekle” ile yazmadıysan açık kalsın.';
    }
    sure.addEventListener('input', sureGuncelle); tarih.addEventListener('change', sureGuncelle);
    netGuncelle(); sureGuncelle(); kuralGuncelle();
    // Ayrıntı alanları (sıra ve yer değişmez; kısa formda yalnız gizlenir, "Ayrıntı ekle" ile açılır)
    var konuAlan = ui.alan('Konu (isteğe bağlı)', konu);
    var tahminAlan = tahmin ? ui.alan('Doğrulardan kaçını tahminle buldun? (isteğe bağlı)', tahmin, { ipucu: 'Tahminle bulduğun doğru, öğrenilmiş sayılmaz: yanlış defterine düşer ve dört durakta yeniden önüne gelir.' }) : null;
    var eminAlan = emin ? ui.alan('Doğrulardan kaçında emin değildin? (isteğe bağlı)', emin, { ipucu: 'Doğru sayılır, netin değişmez. Yalnız dört durakta yeniden önüne gelir.' }) : null;
    var ikili = el('div', { class: 'tk-ikili' }, ui.alan('Süre (isteğe bağlı)', sure), ui.alan('Gün', tarih));
    var kaynakAlan = ui.alan('Kaynak (isteğe bağlı)', el('div', { class: 'yigin sik' }, kaynak, kitapKutu,
      el('datalist', { id: lid }, kaynaklar.map(function (x) { return el('option', { value: x }); })),
      yeni && kaynaklar.length ? el('div', { class: 'cipler', role: 'group', 'aria-label': 'Son kullandığın kaynaklar' }, kaynaklar.slice(0, 3).map(function (x) {
        return el('button', { type: 'button', class: 'cip', onclick: function () { kaynak.value = x; } }, x);
      })) : null));
    var AY = [konuAlan, tahminAlan, eminAlan, ikili, kaynakAlan].filter(Boolean), oge;
    var ayrintiDugme = kisa ? ui.dugme('Ayrıntı ekle', { tur: 'sade', simge: 'arti', sinif: 'tk-ayrinti-dugme', etiket: 'Ayrıntı ekle: konu, boş, süre, gün, kaynak', tikla: function () {
      kisa = false; AY.forEach(function (x) { x.hidden = false; }); oge.classList.remove('tk-kisa');
      if (ayrintiDugme.parentNode) ayrintiDugme.parentNode.removeChild(ayrintiDugme);
      try { if (ders.value) konu.querySelector('select').focus(); else ders.focus(); } catch (e) { /* yok say */ }      // ders seçilmediyse konu kutusu kapalıdır: odak derse gider
    } }) : null;
    if (kisa) AY.forEach(function (x) { x.hidden = true; });
    oge = el('div', { class: 'yigin' + (kisa ? ' tk-kisa' : '') },
      ui.alan('Ders', ders),
      konuAlan,
      kuralKutu,
      el('div', { class: 'alan', role: 'group', 'aria-label': 'Doğru, yanlış, boş' }, dyb, net, el('small', { class: 'alan-ipucu' }, kuralCumle())),
      tahminAlan,
      eminAlan,
      (yeni && CM.bugun && CM.bugun.geceGunSec) ? CM.bugun.geceGunSec(tarih) : null,
      ikili,
      sureSatir,
      kaynakAlan,
      ayrintiDugme,
      hata);
    return {
      oge: oge, dyb: dyb, ders: ders,
      /* → null (hata gösterildi) | {kayit, sureEkle} */
      oku: function () {
        var v = dyb.al(), iso = tarih.value, dk = Math.round(+sure.value) || 0;
        hata.textContent = '';
        if (!ders.value) { hata.textContent = 'Önce dersi seç.'; ders.focus(); return null; }
        if (v.d + v.y + v.b <= 0) { hata.textContent = kisa ? 'Doğru ya da yanlış sayını gir.' : 'Doğru, yanlış ya da boş sayısından en az birini gir.'; dyb.odak(); return null; }
        if (!T.gecerli(iso) || iso > bugun) { hata.textContent = 'Gün bugün ya da geçmiş bir gün olmalı.'; tarih.focus(); return null; }
        if (dk < 0 || dk > 600) { hata.textContent = 'Süre 0 ile 600 dakika arasında olmalı.'; sure.focus(); return null; }
        var th = tahmin ? Math.round(+tahmin.value) || 0 : 0;
        if (th < 0 || th > v.d) { hata.textContent = 'Tahminle bulduğun doğru sayısı, doğru sayından fazla olamaz.'; tahmin.focus(); return null; }
        var em = emin ? Math.round(+emin.value) || 0 : 0;
        if (em < 0 || th + em > v.d) { hata.textContent = 'Emin olmadığın ve tahminle bulduğun doğrular, doğru sayından fazla olamaz.'; emin.focus(); return null; }
        var ekle = dk > 0 && sureAcik;
        if (ekle && !sureSigar(iso, dk, k.id)) { hata.textContent = 'Bu süre eklenirse o gün 24 saati aşıyor. Süreyi düzelt ya da “çalışma süreme ekle”yi kapat.'; sure.focus(); return null; }
        return { kayit: { tarih: iso, ders: ders.value, konu: konu.al(), d: v.d, y: v.y, b: v.b, dk: dk, kaynak: kaynak.value, kitap: CM.kaynak && CM.kaynak.kimlikOku ? CM.kaynak.kimlikOku(kaynak, true) : null }, sureEkle: ekle, tahmin: th, emin: em };
      }
    };
  }

  function yeniKart() {
    var f = testForm(null), mesgul = false;
    function kaydet(ev) {
      if (ev) ev.preventDefault();
      if (mesgul) return;
      var r = f.oku(); if (!r) return;
      mesgul = true;
      takip.testEkle(r.kayit, { sureEkle: r.sureEkle }).then(function (t) {
        taslak.ders = t.ders || ''; taslak.konu = ''; taslak.kaynak = t.kaynak || ''; taslak.sayactan = false;
        var kn = CM.kaynak ? CM.kaynak.testSonrasi(t) : Promise.resolve(null);
        kn.then(function (kc) {
          ui.bildir(dersAd(t.ders) + ' · ' + (t.d + t.y + t.b) + '\u00a0soru · net\u00a0' + ui.sayi(S.net(t.d, t.y)) + ' kaydedildi.' + (t.sureEklendi ? ' ' + T.dkYaz(t.dk) + ' çalışma sürene eklendi.' : '') + (kc ? ' ' + kc + '.' : ''),
            { geriAl: function () { takip.testSil(t.id, { sessiz: true }).then(yenile); } });
          yenile(); odakla('.tk-form select');
        });
        var sonra = r.tahmin > 0 || r.emin > 0 ? V.degistir('yanlislar', function (L) {
          if (r.tahmin > 0) L.push(takip.yeniYanlis({ tarih: t.tarih, ders: t.ders || null, konu: t.konu || null, neden: 'tahmin', not: '', adet: r.tahmin, tahminTest: t.id }));
          if (r.emin > 0) L.push(takip.yeniYanlis({ tarih: t.tarih, ders: t.ders || null, konu: t.konu || null, neden: 'emin', not: '', adet: r.emin, eminTest: t.id }));
        }, []).then(function () { ui.bildir((r.tahmin > 0 ? 'Tahminle bulduğun ' + r.tahmin + '\u00a0doğru, yanlış defterine düştü. ' : '') + (r.emin > 0 ? 'Emin olmadığın ' + r.emin + '\u00a0doğru tekrar listene girdi; netin değişmedi.' : '')); yenile(); }) : Promise.resolve();
        sonra = sonra.then(function () { return tekrarSor(t, r.tahmin); });       // konu tekrar sırasındaysa: "Bu test tekrarın sayılsın mı?" (öbür pencerelerden önce)
        if (t.y > 0) sonra.then(function (haber) { nedenPencere(t, haber); });
        else sonra.then(function (haber) {
          if (r.tahmin > 0 && takip.kuralTeklifi) { takip.sonra(takip.kuralTeklifi); if (haber) setTimeout(function () { tekrarHaber(haber); }, 700); }
          else tekrarHaber(haber);
        });
      }, function () { mesgul = false; });
    }
    return el('section', { class: 'kart tk-form', 'aria-label': 'Test kaydı gir' },
      ui.baslik('test', 'Test kaydı gir'),
      el('form', { class: 'yigin', novalidate: '', on: { submit: kaydet } }, f.oge,
        ui.dugme('Kaydet', { tur: 'ana', simge: 'tik', tip: 'submit', sinif: 'tam' })));
  }
  /* Yanlışı olan ve konusu bilinen kayıt için "Bu konuya bak": Konular ekranında o konuyu vurgulu açar. */
  function konuyaBak(t, kapat) {
    if (!t || !(t.y > 0) || !t.konu || !konuAd(t.konu) || !CM.ekran.var('konu')) return null;
    return ui.dugme('Bu konuya bak', { tur: 'sade', simge: 'kitap', sinif: 'tk-konuya-bak', etiket: konuAd(t.konu) + ': bu konuya bak', tikla: function () { if (kapat) kapat(); CM.ekran.git('konu', t.konu); return false; } });
  }
  function duzenlePencere(t) {
    var f = testForm(t), nedenSatir = null, p;
    if (t.y > 0) nedenSatir = el('div', { class: 'sira ara' },
      el('span', { class: 'ikincil' }, t.neden ? 'Yanlış nedeni: ' + nedenAd(t.neden) : 'Yanlış nedeni seçilmedi.'),
      ui.dugme(t.neden ? 'Değiştir' : 'Nedenini seç', { tur: 'sade', tikla: function () { p.kapat(); nedenPencere(t); } }));
    var hocaDugme = null;
    if (CM.disders) {
      var hv = CM.disders.hocayaVarMi('test', t.id);
      hocaDugme = ui.dugme(hv ? 'Hocaya sormayacağım' : 'Hocaya soracağım', { tur: 'sade', simge: 'kisi', tikla: function () {
        CM.disders.hocayaIsaretle({ kaynak: 'test', ref: t.id, ders: t.ders, konu: t.konu, metin: dersAd(t.ders) + (konuAd(t.konu) ? ' · ' + konuAd(t.konu) : '') + ' testi · ' + T.trTarih(gunu(t)) + ' · ' + t.y + '\u00a0yanlış' }).then(function (s) {
          p.kapat(); ui.bildir(s === 'eklendi' ? 'Hocaya soracaklarına eklendi.' : 'Hocaya soracaklarından çıkarıldı.'); yenile();
        });
        return false;
      } });
    }
    p = ui.pencere({
      baslik: 'Test kaydını düzelt', icerik: [f.oge, nedenSatir, konuyaBak(t, function () { p.kapat(); }), hocaDugme],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' },
        { ad: 'Sil', tur: 'sade', tikla: function () { return takip.testSil(t.id); } },
        { ad: 'Kaydet', tur: 'ana', tikla: function () {
          var r = f.oku(); if (!r) return false;
          var duruyor = testler().some(function (x) { return x && x.id === t.id; });      // pencere açıkken öbür sekmede silinmişse geri konur: yazılan kaybolmaz
          return (duruyor ? Promise.resolve() : V.degistir('testler', function (L) { V.yoksaKoy(L, t); }, [])).then(function () { return testGuncelle(t.id, r.kayit, r.sureEkle); })
            .then(function () { ui.bildir('Test kaydı düzeltildi.'); yenile(); });
        } }]
    });
  }

  /* ════════ özet ve liste ════════ */
  function ozetKutu(ad, o) {
    return el('div', { class: 'tk-ozet-kutu' },
      el('span', { class: 'etiket sakin' }, ad),
      el('div', { class: 'tk-ozet-sayi' }, el('b', { class: 'rakam' }, String(o.n)), el('span', { class: 'ikincil' }, 'soru')),
      o.n ? el('p', { class: 'ikincil rakam' }, ui.dybOzet(o)) : el('p', { class: 'ikincil' }, 'Kayıt yok'),
      o.n ? el('p', { class: 'rakam' }, 'net\u00a0' + ui.sayi(o.net) + ' · %' + Math.round(o.oran * 100)) : null);
  }
  function aralik() {
    var bugun = T.bugun();
    if (suz.aralik === 'hafta') return [T.haftaBasi(bugun), bugun];
    if (suz.aralik === '30') return [T.ekle(bugun, -29), bugun];
    if (suz.aralik === 'ozel') return [T.gecerli(suz.bas) ? suz.bas : '0000-00-00', T.gecerli(suz.bit) ? suz.bit : '9999-99-99'];
    return ['0000-00-00', '9999-99-99'];
  }
  function listeKart(hepsi) {
    var bugun = T.bugun(), kart = el('section', { class: 'kart', 'aria-label': 'Test kayıtları' }, ui.baslik('liste', 'Test kayıtların'));
    var dersVar = {}; hepsi.forEach(function (t) { if (t.ders) dersVar[t.ders] = 1; });
    var dersSec = ui.secim({ etiket: 'Derse göre süz', bosAd: 'Bütün dersler', secili: dersVar[suz.ders] ? suz.ders : '',
      secenekler: Object.keys(dersVar).map(function (kod) { return [kod, dersAd(kod)]; }).sort(function (a, b) { return a[1].localeCompare(b[1], 'tr'); }),
      degisti: function (v) { suz.ders = v; gosterGun = 5; yenile(); odakla('.tk-suz select'); } });
    var cip = ui.cipSecim({ etiket: 'Tarih aralığı', secili: suz.aralik, secenekler: [['hafta', 'Bu hafta'], ['30', 'Son 30 gün'], ['hepsi', 'Hepsi'], ['ozel', 'Tarih seç']],
      degisti: function (v) { suz.aralik = v; gosterGun = 5; yenile(); odakla('.tk-suz .cip[aria-pressed="true"]'); } });
    var ozel = null;
    if (suz.aralik === 'ozel') {
      var bas = ui.girdi({ tur: 'date', deger: suz.bas, max: bugun }), bit = ui.girdi({ tur: 'date', deger: suz.bit, max: bugun });
      bas.addEventListener('change', function () { suz.bas = bas.value; yenile(); });
      bit.addEventListener('change', function () { suz.bit = bit.value; yenile(); });
      ozel = el('div', { class: 'form-izgara' }, ui.alan('Başlangıç', bas), ui.alan('Bitiş', bit));
    }
    kart.appendChild(el('div', { class: 'yigin tk-suz' }, dersSec, cip, ozel));
    var a = aralik(), L = hepsi.filter(function (t) { var g = gunu(t); return g >= a[0] && g <= a[1] && (!suz.ders || !dersVar[suz.ders] || t.ders === suz.ders); });
    if (!L.length) { kart.appendChild(el('p', { class: 'ikincil' }, 'Bu süzgece uyan test kaydı yok.')); return kart; }
    var o = toplam(L);
    kart.appendChild(el('p', { class: 'rakam' }, el('b', 'Toplam ' + o.n + '\u00a0soru'), ' · ', ui.dybOzet(o), ' · net\u00a0' + ui.sayi(o.net) + ' · %' + Math.round(o.oran * 100)));
    var gunler = {}, sira = [];
    L.forEach(function (t, i) { var g = gunu(t); if (!gunler[g]) { gunler[g] = []; sira.push(g); } gunler[g].push({ t: t, i: i }); });
    sira.sort().reverse();
    sira.slice(0, gosterGun).forEach(function (g) {
      var G = gunler[g].sort(function (x, y) { return y.i - x.i; }).map(function (x) { return x.t; }), go = toplam(G);
      kart.appendChild(el('div', { class: 'tk-gun' },
        el('div', { class: 'tk-gun-ust' }, el('h3', g === bugun ? 'Bugün' : T.trTarih(g, { gun: true, yil: g.slice(0, 4) !== bugun.slice(0, 4) })),
          el('span', { class: 'ikincil rakam' }, go.n + '\u00a0soru · ', ui.dybOzet(go), ' · net\u00a0' + ui.sayi(go.net) + ' · %' + Math.round(go.oran * 100))),
        el('div', { class: 'liste' }, G.map(function (t) {
          var n = t.d + t.y + t.b, alt = [n + '\u00a0soru', ui.dybOzet(t)];
          if (t.dk) alt.push(T.dkYaz(t.dk));
          if (t.kaynak) alt.push(t.kaynak);
          if (t.neden) alt.push('yanlış nedeni: ' + nedenAd(t.neden).toLocaleLowerCase('tr'));
          var satirEl = ui.satir({
            baslik: dersAd(t.ders) + (konuAd(t.konu) ? ' · ' + konuAd(t.konu) : ''), alt: aralik_(alt), sag: 'net\u00a0' + ui.sayi(S.net(t.d, t.y)),
            etiket: dersAd(t.ders) + (konuAd(t.konu) ? ', ' + konuAd(t.konu) : '') + ': ' + n + '\u00a0soru, ' + dybUzun(t) + ', net\u00a0' + ui.sayi(S.net(t.d, t.y)) + '. Düzelt',
            tikla: function () { duzenlePencere(t); }
          });
          var bak = konuyaBak(t, null);
          return bak ? el('div', { class: 'tk-satir-yan' }, satirEl, bak) : satirEl;
        }))));
    });
    if (sira.length > gosterGun) kart.appendChild(el('div', ui.dugme('Daha eski günleri göster (' + (sira.length - gosterGun) + '\u00a0gün)', { tur: 'ikinci', tikla: function () { gosterGun += 30; yenile(); } })));
    return kart;
  }
  function odakla(secici) { var o = document.querySelector('#ekranKap ' + secici); if (o) { try { o.focus({ preventScroll: true }); } catch (e) { /* yok say */ } } }

  function testSekme(kap) {
    var bugun = T.bugun(), hepsi = testler().filter(function (t) { return t && T.gecerli(gunu(t)); });
    var sol = el('div', { class: 'yigin genis' }, yeniKart()), sag = el('div', { class: 'yigin genis' });
    if (!hepsi.length) {
      sag.appendChild(el('section', { class: 'kart' }, ui.bos({ simge: 'test', baslik: 'İlk testinle başla', metin: 'Çözdüğün testi yaz; netini ve dönmen gereken konuyu burada gör.', eylem: { ad: 'İlk testi yaz', tikla: function () { var g = document.querySelector('#ekranKap .tk-iki input, #ekranKap .tk-iki select'); if (g) { try { g.focus(); } catch (e) { /* yok say */ } } } } })));
      /* Boş durumun altı boş kalmasın: kayıt girince ne olacağını üç satırla söyler (form sütunuyla aynı hizada biter). */
      sag.appendChild(ui.kart(ui.baslik('lamba', 'Kayıt girince'), el('ul', { class: 'madde-liste' },
        el('li', ui.simge('tik', { boyut: 20 }), el('span', el('b', 'Netin hesaplanır. '), 'Doğru, yanlış ve boş sayısını yazman yeter.')),
        el('li', ui.simge('grafik', { boyut: 20 }), el('span', el('b', 'Toplamın görünür. '), 'Bugün ve bu hafta kaç soru çözdüğünü izlersin.')),
        el('li', ui.simge('tekrar', { boyut: 20 }), el('span', el('b', 'Dönmen gereken konu belli olur. '), 'Konu seçersen Analiz ekranı hesaba katar.')))));
    } else {
      var hb = T.haftaBasi(bugun);
      sol.appendChild(el('section', { class: 'kart', 'aria-label': 'Günlük ve haftalık toplam' },      /* 1.1: özet formun altında; kayıt listesi sağ sütunu tek başına doldurur (telefonda sıra aynı: form, özet, liste) */
        el('div', { class: 'tk-ozet' },
          ozetKutu('Bugün', toplam(hepsi.filter(function (t) { return gunu(t) === bugun; }))),
          ozetKutu('Bu hafta', toplam(hepsi.filter(function (t) { return gunu(t) >= hb && gunu(t) <= bugun; })))),
        ui.neden(null, 'Başarı yüzdesi = doğru / (doğru + yanlış + boş). ' + kuralCumle(), { ad: 'Nasıl hesaplanır?' })));
      sag.appendChild(CM.acilir.kart(listeKart(hepsi), { ekran: 'test', kod: 'kayitlar', ilk: true, ozet: hepsi.length + '\u00a0kayıt' }));
    }
    kap.appendChild(el('div', { class: 'tk-kap' }, el('div', { class: 'tk-iki' }, sol, sag)));
  }

  /* ════════ yanlış defteri: durak, kayıt penceresi ve ekran js/ogrenci/yanlis.js'te; burada yalnız neden dağılımı ════════ */
  function nedenDagilim(L, baslik) {
    var say = {}, top = 0;
    L.forEach(function (k) { if (!nedenAd(k.neden)) return; var n = k.adet > 0 ? +k.adet : 1; say[k.neden] = (say[k.neden] || 0) + n; top += n; });
    if (!top) return null;
    return el('div', { class: 'yigin sik', role: 'group', 'aria-label': baslik },
      NEDEN.map(function (n) {
        var x = say[n[0]] || 0;
        return el('div', { class: 'tk-dagilim' }, el('span', n[1]), ui.cubuk(x / top, { etiket: n[1] + ': ' + top + ' yanlıştan ' + x, sinif: n[0] === 'bilgi' ? null : 'sari' }), el('b', { class: 'rakam' }, x + ' · %' + Math.round(x / top * 100)));
      }));
  }
  takip.nedenDagilim = nedenDagilim;
  function ciz(kap, param) {
    if (param && typeof param === 'object') {
      taslak.ders = param.ders || ''; taslak.konu = param.konu || ''; taslak.sayactan = !!param.ders && !param.kaynak;
    }
    sekme = param === 'yanlis' ? 'yanlis' : 'test';
    if (!S.aktif()) {
      kap.appendChild(ui.bos({ simge: 'test', baslik: 'Önce sınavını seç', metin: 'Sınavını seçtiğinde dersleri ve net kuralı buraya gelir; test kayıtlarını ona göre tutarsın.', eylem: CM.ekran.var('ayarlar') ? { ad: 'Sınavını seç', tikla: function () { CM.ekran.git('ayarlar', 'profil'); } } : null }));
      return;
    }
    if (taslak.ders && !S.dersler().some(function (d) { return d.kod === taslak.ders; })) { taslak.ders = ''; taslak.konu = ''; }
    var acikYanlis = yanlislar().filter(function (k) { return k && !k.cozuldu && k.neden !== 'emin'; }).length;
    kap.appendChild(ui.sekmeler({
      etiket: 'Testler', secili: sekme,
      sekmeler: [{ kod: 'test', ad: 'Test kayıtları' }, { kod: 'yanlis', ad: 'Yanlış defteri' + (acikYanlis ? ' (' + acikYanlis + ')' : '') }],
      degisti: function (k) { CM.ekran.git('test', k === 'yanlis' ? 'yanlis' : undefined); odakla('.sekme[aria-selected="true"]'); }
    }));
    var govde = el('div', { class: 'yigin genis', role: 'tabpanel', 'aria-label': sekme === 'yanlis' ? 'Yanlış defteri' : 'Test kayıtları' });
    if (sekme === 'yanlis') takip.yanlisSekme(govde); else testSekme(govde);
    if (sekme === 'test' && CM.arkadas && CM.arkadas.dugme) kap.appendChild(el('div', { class: 'dugmeler tk-takildim' }, CM.arkadas.dugme({ ders: taslak.ders, konu: taslak.konu })));
    kap.appendChild(govde);
  }

  CM.ekran.kaydet({ kod: 'test', ad: 'Testler', simge: 'test', sira: 30, grup: 'ana', ciz: ciz });
})();
