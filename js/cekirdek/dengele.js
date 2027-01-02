/* js/cekirdek/dengele.js · İki sütunlu ekranlarda sütun boylarını dengeler; kart ızgaralarında yarım satır bırakmaz.
   Kartların DOM sırası DEĞİŞMEZ (ekran okuyucu ve Tab sırası aynı kalır): yalnız ızgara konumu (--dg-k sütun, --dg-b satır,
   --dg-s boy) yazılır. Kural: her kart kendi sütununda kalır; uzun sütunun SON kartı, farkı azaltıyorsa kısa sütunun altına
   iner (o sığmıyorsa sondan başa doğru ilk uygun kart; düz listede en dengeli dağılım). Kalan küçük fark yalnız kısa sütunun en alttaki kartına verilir (kart araları eşit kalır); boş durum kartı
   ve form uzatılmaz. Dar ekranda (tek sütun) hiçbir şey yazılmaz; ekranın kendi düzeni geçerlidir.
   Dip kart (1.1): taşımayla kapanmayan büyük fark kalırsa uzun sütunun SON kartı iki sütunun altında tam satır olur (--dg-k: 1 / -1); yarısı boş ekran kalmaz.
   data-dengele="dip" taşıyan uzun kart (Gizlilik) iki sütunda HEP en altta tam satırdır: açılınca yanında bomboş sütun kalmaz (2 Ocak 2027).
   Çıkış: kaba data-dengele="hayir". Tam genişlik başlık: data-dengele="tam". Uzamasın: data-dengele-uzama="hayir".
   Düz kart listesi (.sutunlu: Ayarlar, veli ve öğretmen ayarları …) kişi ekrandayken de dengede tutulur (yenidenDagit, 20.12): görünen kartlar ve dokunulan
   kart yerinde kalır, yalnız ekranın altında kalan kartlar kısa sütuna geçer. Veli ve öğretmen sayfalarında bu düz liste ve ortak iki sütun (.kn-iki) dengelenir.
   Yapışkan (sticky) sütun kısa olan sütunsa kap ellenmez (form, uzun listenin yanında görünür kalır). Stil: css/masa.css "G6 · denge". */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var KAP = '.bugun,.tk-iki,.izgara.iki,.sutunlu,.tk-duzen,.kn-iki';
  var SAR = '.yigin,.bugun-kol,.tk-kol,.dp-kol,.kn-kol';
  var TAM = '.b-selam,[data-dengele="tam"]', DIP = '[data-dengele="dip"]';
  var UZAMAZ = '.bos,.tk-form,form,[data-dengele-uzama="hayir"],[data-ack="kapali"]';
  var IZ_ESNEK = '.tn-izgara,.tn-one,.rz-izgara,.mk-zarflar,.nt-izgara';
  var IZ_SABIT = '.daha-izgara';
  var SATIR_SINIR = 9000;
  var UZAT_SINIR = 90;     // bir kart en çok bu kadar (px) uzatılır; daha fazlası gerekiyorsa hiç uzatılmaz  // tarayıcıların ızgara satır sınırının altında kalmak için birim büyütülür

  var kok = null, ro = null, mo = null, sira = 0, kirli = [], tara = false, kaplar = [];

  /* Aynı ekran yeniden çizilince (başka cihazdan güncelleme, ekran tazelenmesi) kartlar eski sütunlarında kalsın: son yerleşim hatırlanır.
     Anahtar: ekran adresi + kabın sırası; kart: id / aria-label / başlık. Başka ekrana geçince unutulur. */
  var hafiza = {}, hafizaYer = '';
  function yerAnahtar(kap, en) {      // en: az önce okunan genişlik (yazdıktan sonra yeniden sormak tarayıcıya düzeni bir kez daha kurdurur)
    if (hafizaYer !== location.hash) { hafiza = {}; hafizaYer = location.hash; }
    var L = kok ? [].slice.call(kok.querySelectorAll(KAP)) : [];
    return location.hash + '#' + L.indexOf(kap) + '@' + Math.round(en / 40);
  }
  window.addEventListener('hashchange', function () { hafiza = {}; });   // başka ekrana geçince unutulur: aynı ekrana dönünce sütunlar o anki boylara göre kurulur
  function kartAnahtar(el) {
    var h = el.id || el.getAttribute('aria-label') || '';
    if (!h) { var b = el.querySelector('h2,h3'); h = b ? b.textContent.trim().slice(0, 40) : ''; }
    return h;
  }
  function px(x) { var n = parseFloat(x); return isFinite(n) ? n : 0; }
  function gorunur(el) { return el.offsetWidth > 0 || el.offsetHeight > 0; }
  function izler(cs) { return String(cs.gridTemplateColumns || '').split(' ').map(px).filter(function (n) { return n > 0; }); }

  /* ---------- iki sütun ---------- */
  function topla(kap) {
    var O = [], S = [], no = 0, duz = true, i, j, c, d;
    for (i = 0; i < kap.children.length; i++) {
      c = kap.children[i];
      if (c.matches(TAM)) { O.push({ el: c, tam: true }); continue; }
      if (c.matches(SAR) && !c.classList.contains('kart')) {
        duz = false; S.push(c);
        for (j = 0; j < c.children.length; j++) { d = c.children[j]; O.push({ el: d, kol: Math.min(no, 1) }); }
        no++;
      } else { O.push({ el: c, kol: Math.min(no, 1), tek: true }); no++; }
    }
    if (duz) O.forEach(function (o) { if (!o.tam) o.kol = null; });
    else if (no > 2) return null;   // ikiden çok sütun sarmalı: bu düzen bize göre değil
    return { ogeler: O, sarmal: S };
  }
  function soy(kap) {
    var d = kap._dg;
    if (!kap.classList.contains('dengeli')) return;
    kap.classList.remove('dengeli', 'dg-uzat');
    kap.style.removeProperty('--dg-u');
    [].forEach.call(kap.children, function (c) { c.classList.remove('dg-kol'); });
    ((d && d.els) || []).forEach(function (el) {
      el.classList.remove('dg-uza', 'dg-dip'); el.style.removeProperty('--dg-k'); el.style.removeProperty('--dg-b'); el.style.removeProperty('--dg-s');
      el.style.removeProperty('--dg-g'); el._dgK = null; el._dgBek = null; el._dgAyr = null; el._dgSira = null;
    });
    if (d) d.imza = '';
  }
  function dogal(kap, T) {
    /* Kap, kendi stiliyle iki sütun mu? (Sınıf sökülmüş hâlde okunur.) */
    var cs = window.getComputedStyle(kap), w = null, i, p;
    if (cs.display.indexOf('grid') >= 0) { w = izler(cs); if (w.length !== 2) return null; }
    else if (cs.columnCount === '2') { p = (kap.clientWidth - px(cs.columnGap)) / 2; w = [p, p]; }
    else return null;
    /* Yapışkan sütun (uzun listenin yanında görünür kalan form/liste): o sütun kısa olan sütunsa kap ellenmez. */
    var yap = -1, no = 0, c;
    for (i = 0; i < kap.children.length; i++) {
      c = kap.children[i];
      if (c.matches(TAM)) continue;
      if (window.getComputedStyle(c).position === 'sticky') yap = Math.min(no, 1);
      no++;
    }
    return { w: w, bosluk: px(cs.columnGap) || 20, yap: yap };
  }
  function kolYaz(k) { return k === 2 ? '1 / -1' : String(k + 1); }
  function uzar(el) {
    if (el.matches(UZAMAZ)) return false;
    var ilk = el.firstElementChild;
    return !(ilk && el.children.length === 1 && ilk.classList.contains('bos'));
  }
  /* Kişi ekrandayken düz kart listesi dengesini korur. Kart kapatılıp açıldıkça sütunlardan biri kısalır; sütunlar hep kilitli kalsaydı aşağı inen kişi
     boş bir sütun görürdü. Oynatılabilen kartlar:
       1. Ekranın altında kalanlar: kişi görmeden yer değiştirir, dokunduğu kart ve gördüğü hiçbir kart oynamaz.
       2. Fark hâlâ en uzun karttan büyükse ve kişi az önce bir karta dokunduysa, o karttan aşağıda başlayanlar (görünse de).
     Açılma-kapanma sürerken beklenir (acilir.js bitince haber verir). Yine de kapanmayan fark (sayfanın dibinde) kaydırma durunca yeniden denenir. */
  function yenidenDagit(kap, d, S, bas, toplam, boy, g, serbest) {
    d.egik = false;
    if (CM.acAnim > 0) return;
    var enUzun = Math.max.apply(null, S[0].concat(S[1]).map(function (o) { return o.h; })) + g, ustSinir = window.innerHeight - kap.getBoundingClientRect().top, ust = 0;
    bas.forEach(function (o) { ust += o.h + g; });
    function fark(A) { return Math.abs(toplam(A[0], 0) - toplam(A[1], 1)); }
    function dene(sinir) {
      var A = [[], []], bos = [], H = [0, 0];
      [0, 1].forEach(function (k) {
        var y = ust;
        S[k].forEach(function (o) { (y > sinir ? bos : A[k]).push(o); y += boy(o, k) + g; });
        H[k] = toplam(A[k], k);
      });
      if (!bos.length) return null;
      var D = [].slice.call(kap.children);
      bos.sort(function (a, b) { return D.indexOf(a.el) - D.indexOf(b.el); });   // okuma sırası korunur
      function yer(L) { var h = H.slice(), B = [[], []]; L.forEach(function (o) { var k = h[0] <= h[1] ? 0 : 1; B[k].push(o); h[k] += boy(o, k) + g; }); return [A[0].concat(B[0]), A[1].concat(B[1])]; }
      var R = yer(bos);
      if (fark(R) > enUzun / 2) {   // uzun kart sona kaldıysa: önce uzunlar paylaşılır, her sütunun içi yine okuma sırasında kalır
        var U = yer(bos.slice().sort(function (a, b) { return b.h - a.h; }));
        if (fark(U) < fark(R) - 40) R = [0, 1].map(function (k) { return A[k].concat(U[k].slice(A[k].length).sort(function (a, b) { return bos.indexOf(a) - bos.indexOf(b); })); });
      }
      return R;
    }
    function al(R) { if (R && fark(R) < fark(S) - 40) { S[0] = R[0]; S[1] = R[1]; } }
    if (fark(S) > 60) al(dene(ustSinir));
    var t = d.dokunulan;
    if (fark(S) > enUzun && serbest && t && t.nodeType === 1) [0, 1].forEach(function (k) {
      var y = ust; S[k].slice().some(function (o) { if (o.el.contains(t)) { al(dene(y)); return true; } y += boy(o, k) + g; return false; });
    });
    d.egik = fark(S) > enUzun;
  }
  /* Aynı kartlar, aynı boylar: son yerleşim geçerlidir; yeniden ölçüp yazmak tarayıcıya düzeni üç kez daha kurdurur (2 Ocak 2027 hız ölçümü). */
  function ayniMi(d, T) {
    if (!d.imza || d.els.length !== T.ogeler.length) return false;
    return T.ogeler.every(function (o, i) { var e = o.el; return e === d.els[i] && (e.nodeType !== 1 || (e._dgBek != null && Math.abs(e.getBoundingClientRect().height - e._dgBek) < 1.01)); });
  }
  /* Dört adım: oku, yaz, ölç, yerleştir. Her adım sonrakini döndürür (iş bittiyse hiçbir şey). Aynı ekrandaki kaplar adım adım birlikte yürür (topluca):
     tarayıcı düzeni kap başına değil, adım başına kurar. İç içe kaplarda önce içteki biter, çünkü dıştakinin boyu ona bağlıdır. */
  function topluca(L) {
    L = L.slice();
    while (L.length) {
      var grup = L.filter(function (k) { return !L.some(function (x) { return x !== k && k.contains(x); }); }), is = grup.map(adim1);
      L = L.filter(function (k) { return grup.indexOf(k) < 0; });
      while (is.some(Boolean)) is = is.map(function (f) { return f ? f() : null; });
    }
  }
  function adim1(kap) {
    var d = kap._dg || (kap._dg = { en: -1, els: [], imza: '', say: 0, an: 0 });
    if (kap.getAttribute('data-dengele') === 'hayir' || !gorunur(kap)) { soy(kap); return; }
    var T = topla(kap), en = kap.clientWidth, simdi = Date.now();
    if (!T) { soy(kap); return; }
    if (simdi - d.an > 1000) { d.an = simdi; d.say = 0; }
    if (!(CM.acAnim > 0) && ++d.say > 12) {   // güvenlik: kendi kendini tetikleyen döngü olursa dur; ama kartın içi büyüdüyse düzen bir saniye sonra yeniden kurulur (üst üste binmesin)
      if (!d.bekle) d.bekle = setTimeout(function () { d.bekle = 0; if (kirli.indexOf(kap) < 0) kirli.push(kap); planla(); }, 1100);
      return;
    }
    var geri = null;
    if (d.en !== en || !d.duzen) {
      var yeniKap = d.en < 0 && !d.kuruldu;
      soy(kap); d.duzen = dogal(kap, T) || { yok: true }; d.en = en; d.ilkAn = simdi; d.kilit = false; d.kuruldu = true;
      /* Bu ekranın bu kabı az önce çizildiyse eski sütunlar geri yüklenir ve kilitlenir. */
      var es = hafiza[yerAnahtar(kap, en)];
      if (es && yeniKap && !d.duzen.yok) geri = function () {   // yalnız yeniden çizilen kap; pencere ya da yön değişince sütunlar yeni boylara göre baştan kurulur
        var hepsi = true, yerler = {}, yerSay = 0;
        T.ogeler.forEach(function (o) { if (o.tam || o.el.nodeType !== 1) return; var k = kartAnahtar(o.el); if (k && es[k]) { o.el._dgK = es[k][0]; o.el._dgSira = es[k][1]; o.el._dgAyr = es[k][2]; o.el.style.setProperty('--dg-k', kolYaz(es[k][0])); yerler[es[k][0]] = 1; yerSay++; } else hepsi = false; });
        /* Kartlardan biri bu çizimde yoksa (adım değişti) kalanların hepsi tek sütuna düşebilir: yarısı boş ekran geri yüklenmez, baştan kurulur. */
        if (yerSay > 1 && Object.keys(yerler).length === 1) { hepsi = false; T.ogeler.forEach(function (o) { if (o.tam || o.el.nodeType !== 1) return; o.el._dgK = o.el._dgSira = o.el._dgAyr = null; o.el.style.removeProperty('--dg-k'); o.el.classList.remove('dg-dip'); }); }
        if (hepsi) d.kilit = true;
      };
    }
    /* Ekran ilk kurulduktan kısa süre sonra (ya da kişi bir şeye dokununca) kartlar sütun değiştirmez: bir bölümü açınca kart yer değiştirip
       sayfa "geri atmasın" (13.12). Yalnız boylar yeniden dengelenir. Genişlik değişince (döndürme, pencere) düzen baştan kurulur. */
    if (!d.kilit && simdi - d.ilkAn > 1500) d.kilit = true;
    if (!d.dinle) { d.dinle = true; ['toggle', 'click', 'input'].forEach(function (ad) { kap.addEventListener(ad, function (ev) { if (!(d.serbest && Date.now() - d.serbest < 1500)) (d.els || []).forEach(function (e) { if (e.nodeType === 1) e._dgDok = Math.ceil(e.getBoundingClientRect().height - 0.01); }); d.kilit = true; d.dokunulan = ev.target; d.serbest = Date.now(); }, true); }); }
    var D = d.duzen;
    if (D.yok) { soy(kap); return; }
    var O = T.ogeler.filter(function (o) { return o.el.nodeType === 1; });
    if (!d.kilit && ayniMi(d, T)) return;
    d.els = T.ogeler.map(function (o) { return o.el; });
    return function () {
    if (geri) geri();
    /* 1) sınıflar + ölçüm sütunu (yazma) */
    kap.classList.add('dengeli'); kap.classList.remove('dg-uzat');
    T.sarmal.forEach(function (s) { s.classList.add('dg-kol'); });
    O.forEach(function (o, i) {
      if (!ro || o.el._dgKap === kap) return;
      o.el._dgKap = kap; ro.observe(o.el);
    });
    O.forEach(function (o, i) {
      if (o.dipte = !o.tam && o.el.matches(DIP)) { if (o.el._dgK !== 2) { o.el._dgK = 2; o.el.style.setProperty('--dg-k', kolYaz(2)); } o.simdi = 2; return; }
      o.ilk = o.tam ? -1 : (o.kol == null ? i % 2 : o.kol);
      if (o.el._dgK === 2 && !d.kilit) { o.el._dgK = null; o.el.classList.remove('dg-dip'); }      // dip kart her kurulumda yarım genişlikte yeniden ölçülür
      o.simdi = o.el._dgK != null ? o.el._dgK : o.ilk;
      if (o.el._dgK == null) { o.el.style.setProperty('--dg-k', o.tam ? '1 / -1' : String(o.simdi + 1)); o.el._dgK = o.simdi; }
    });
    return function () {
    /* 2) ölçüm (okuma) */
    O.forEach(function (o) { o.h = gorunur(o.el) ? Math.ceil(o.el.getBoundingClientRect().height - 0.01) : 0; if (!o.h) o.el._dgBek = 0; });
    return function () {
    /* Kilitliyken (kişi dokunduktan sonra) bir kart önceki boyundan küçülmez: altındaki kart yukarı kaymaz, sayfa atmaz. Dokunulan kart serbest. */
    /* İstisna (14.12): kişi bir bölümü açıp KAPATINCA kutular da kapanmalı; dokunma anından sonraki 1,5 sn'de hiçbir kart eski boyuna zorlanmaz (sütun yerleri yine kilitli kalır). */
    var serbest = d.serbest && simdi - d.serbest < 1500;
    /* 14.12 akşam: serbest anda da diğer kartlar DOKUNMA ANINDAKİ boylarının altına inmez (yoksa uzatılmış kartlar küçülür, bütün sütun yukarı kayar). */
    if (d.kilit) O.forEach(function (o) { o.zorUza = false; var alt = serbest ? o.el._dgDok : o.el._dgAyr; if (o.h > 0 && alt > o.h && alt - o.h <= UZAT_SINIR && uzar(o.el) && !(d.dokunulan && o.el.contains(d.dokunulan))) { o.h = alt; o.zorUza = true; } });
    var G = O.filter(function (o) { return o.h > 0; }), g = D.bosluk, w = D.w, esit = Math.abs(w[0] - w[1]) < 1.5;
    var bas = G.filter(function (o) { return o.tam; }), K = G.filter(function (o) { return !o.tam && o.simdi !== 2; }), dip = G.filter(function (o) { return o.simdi === 2; })[0] || null;
    function boy(o, k) { return esit || o.simdi === k || o.simdi < 0 ? o.h : Math.round(o.h * w[o.simdi] / w[k]); }
    function toplam(L, k) { var t = 0; L.forEach(function (o) { t += boy(o, k) + g; }); return t; }
    /* 3) yerleşim */
    var S = [[], []];
    var tur, uzun, kisa, fark, son;
    if (d.kilit && K.every(function (o) { return o.el._dgK != null && o.simdi >= 0; })) {
      K.forEach(function (o) { S[o.simdi].push(o); });
      /* sütun içindeki sıra da korunur (alta taşınmış kart yine altta kalır) */
      [0, 1].forEach(function (k) { S[k].sort(function (a, b) { return (a.el._dgSira == null ? 1e6 : a.el._dgSira) - (b.el._dgSira == null ? 1e6 : b.el._dgSira); }); });
      if (K.length > 2 && K[0].kol == null) yenidenDagit(kap, d, S, bas, toplam, boy, g, serbest);
    } else if (K.length && K[0].kol == null) {
      /* düz liste: "en kısa sütuna ekle" ile "ilk k kart sola, kalanı sağa" yerleşimlerinden farkı küçük olan */
      K.forEach(function (o) { var k = toplam(S[0], 0) <= toplam(S[1], 1) ? 0 : 1; S[k].push(o); });
      var enIyi = Math.abs(toplam(S[0], 0) - toplam(S[1], 1)), kes = -1, a, b;
      for (tur = 1; tur < K.length; tur++) {
        a = toplam(K.slice(0, tur), 0); b = toplam(K.slice(tur), 1);
        if (Math.abs(a - b) <= enIyi) { enIyi = Math.abs(a - b); kes = tur; }
      }
      if (kes > 0) S = [K.slice(0, kes), K.slice(kes)];
      /* Fark hâlâ büyükse bütün dağılımlara bakılır (en çok 12 kart): ilk kart solda, her sütunun içi okuma sırasında kalır. */
      if (enIyi > UZAT_SINIR && K.length > 2 && K.length <= 12) {
        var B = K.map(function (o) { return [boy(o, 0) + g, boy(o, 1) + g]; }), enMaske = -1, m, f;
        for (m = 0; m < 1 << (K.length - 1); m++) {
          a = B[0][0]; b = 0;
          for (tur = 1; tur < K.length; tur++) if (m >> (tur - 1) & 1) b += B[tur][1]; else a += B[tur][0];
          f = Math.abs(a - b); if (f < enIyi - 20) { enIyi = f; enMaske = m; }
        }
        if (enMaske >= 0) S = [0, 1].map(function (k) { return K.filter(function (o, i) { return (i ? enMaske >> (i - 1) & 1 : 0) === k; }); });
      }
    } else K.forEach(function (o) { S[o.kol].push(o); });
    /* Uzun sütunun son kartı aşağıda tam satır olunca fark belirgin azalıyor mu? (Kilitliyken yeni dip kart seçilmez: kişi dokunduktan sonra kart yer değiştirmez.) */
    function dipDene() {
      if (d.kilit || dip) return false;
      var f = toplam(S[0], 0) - toplam(S[1], 1), a = f > 0 ? 0 : 1, f2;
      f = Math.abs(f); if (f <= UZAT_SINIR || S[a].length < 2) return false;
      f2 = Math.abs(toplam(S[a].slice(0, -1), a) - toplam(S[1 - a], 1 - a));
      if (f2 > f - 60 || f2 > f * .6) return false;
      dip = S[a].pop(); return true;
    }
    /* Yapışkan sütun yanında uzun liste: sütun ekrana sığıyorsa olduğu gibi kalır; sığmıyorsa zaten görünür kalamaz, uzun liste alta iner. */
    if (D.yap >= 0 && !dip && toplam(S[D.yap], D.yap) <= toplam(S[1 - D.yap], 1 - D.yap) && !(toplam(S[D.yap], D.yap) > window.innerHeight - 80 && dipDene())) { soy(kap); return; }
    function tasi() { for (tur = 0; tur < (d.kilit ? 0 : K.length); tur++) {
      fark = toplam(S[0], 0) - toplam(S[1], 1); uzun = fark > 0 ? 0 : 1; kisa = 1 - uzun; fark = Math.abs(fark);
      if (S[uzun].length < 2) break;
      /* önce son kart; o büyükse sondan başa doğru, farkı azaltan ilk kart (ilk kart yerinde kalır) */
      for (son = S[uzun].length - 1; son > 0; son--) if (boy(S[uzun][son], uzun) + boy(S[uzun][son], kisa) + 2 * g < 2 * fark) break;
      if (son < 1) break;   // taşımak farkı azaltmıyor
      S[kisa].push(S[uzun].splice(son, 1)[0]);
    } }
    function kalan() { return Math.abs(toplam(S[0], 0) - toplam(S[1], 1)); }
    /* Önce yalnız taşıma; fark kapanmıyorsa baştan: uzun sütunun son kartı alta iner, kalanlar yeniden dengelenir (kartlar boşuna sütun değiştirmez). */
    var ilkYer = [S[0].slice(), S[1].slice()]; tasi();
    if (!dip && !d.kilit && kalan() > UZAT_SINIR) {
      var tasinmis = [S[0].slice(), S[1].slice()], kalanT = kalan();
      S[0] = ilkYer[0]; S[1] = ilkYer[1];
      if (dipDene()) tasi();
      if (!dip || kalan() > kalanT) { if (dip) { dip = null; } S[0] = tasinmis[0]; S[1] = tasinmis[1]; dipDene(); }
    }
    if (dip && dip.simdi !== 2) {
      dip.el.style.setProperty('--dg-k', kolYaz(2)); dip.el._dgK = 2; dip.simdi = 2; dip.el.classList.add('dg-dip'); d.imza = '';
      dip.h = Math.ceil(dip.el.getBoundingClientRect().height - 0.01);
    } else if (dip) dip.el.classList.add('dg-dip');
    /* sütunu değişen kartlar (eşit olmayan genişlikte boyu yeniden ölç) */
    var degisen = [];
    [0, 1].forEach(function (k) { S[k].forEach(function (o) { o.yeni = k; if (o.simdi !== k) degisen.push(o); }); });
    if (degisen.length) {
      degisen.forEach(function (o) { o.el.style.setProperty('--dg-k', String(o.yeni + 1)); o.el._dgK = o.yeni; o.simdi = o.yeni; });
      d.imza = '';
      if (!esit) degisen.forEach(function (o) { o.h = Math.ceil(o.el.getBoundingClientRect().height - 0.01); });
    }
    /* 4) satırlar */
    var H = [toplam(S[0], 0) - g, toplam(S[1], 1) - g], ust = 0;
    bas.forEach(function (o) { ust += o.h + g; });
    var u = Math.max(1, Math.ceil((ust + Math.max(H[0], H[1]) + (dip ? dip.h + g : 0)) / SATIR_SINIR));
    kisa = H[0] <= H[1] ? 0 : 1; fark = Math.abs(H[0] - H[1]);
    var uzayan = S[kisa].filter(function (o) { return uzar(o.el); }), ek = 0;
    /* Fark yalnız kısa sütunun EN ALTTAKİ kartına verilir: kart araları her zaman eşit kalır, üstteki kartlar yerinden oynamaz (19.12).
       En alttaki öge çerçeveli bir kart değilse hiç uzatılmaz (çerçevesiz satır uzayınca boşluk gibi görünür). */
    var enAlt = S[kisa][S[kisa].length - 1];
    uzayan = enAlt && uzayan.indexOf(enAlt) >= 0 && enAlt.el.classList.contains('kart') ? [enAlt] : [];
    if (fark >= 1 && uzayan.length) ek = fark / uzayan.length;
    /* Boş kutu olmasın (13.12): fark büyükse kartlar uzatılmaz; sütunlar farklı yerde biter ama içi boş kocaman kutu çıkmaz. */
    if (ek > UZAT_SINIR) ek = 0;
    var imza = [u], y = 0, yaz = [];
    function koy(o, k, yy, h, uza) {
      var b = Math.round(yy / u) + 1, s = Math.max(1, Math.ceil(h / u));
      yaz.push([o, b, s, uza, h]); imza.push(k + ':' + b + ':' + s + (uza ? 'u' + (o.sonMu ? 's' : '') : ''));
      return (b - 1 + s) * u;
    }
    bas.forEach(function (o) { y = koy(o, -1, y, o.h + g, false); });
    ust = y;
    [0, 1].forEach(function (k) {
      var yy = ust, pay = 0;
      S[k].forEach(function (o, i) {
        var uza = ek > 0 && k === kisa && uzayan.indexOf(o) >= 0, h = o.h, sonMu = i === S[k].length - 1;
        if (uza) { pay += ek; h += Math.floor(pay); pay -= Math.floor(pay); if (o === uzayan[uzayan.length - 1]) h = Math.max(h, ust + Math.max(H[0], H[1]) - yy); }
        /* Kilitliyken (kişi dokunduktan sonra) bir kart önceki boyundan küçülmez: altındaki kart yukarı kaymaz, sayfa atmaz. */
        if (o.zorUza) uza = true;
        o.el._dgAyr = h;
        o.bek = uza ? h : o.h; o.sonMu = sonMu;
        yy = koy(o, k, yy, h + (sonMu ? 0 : g), uza);
      });
    });
    if (dip) { dip.bek = dip.h; dip.sonMu = true; dip.el._dgAyr = dip.h; koy(dip, 2, ust + Math.max(H[0], H[1]) + g, dip.h, !!dip.zorUza); S[2] = [dip]; }
    var kayit = {}; S.forEach(function (L, k) { L.forEach(function (o, i) { o.el._dgSira = i; var a = kartAnahtar(o.el); if (a) kayit[a] = [k, i, o.el._dgAyr]; }); });
    hafiza[yerAnahtar(kap, en)] = kayit;
    imza = imza.join(',');
    var uzaVar = yaz.some(function (r) { return r[3]; });      // boyu korunan kart da görünür biçimde uzar: kart araları eşit kalır
    if (imza === d.imza) { if (uzaVar) kap.classList.add('dg-uzat'); return; }
    d.imza = imza;
    kap.style.setProperty('--dg-u', u + 'px');
    yaz.forEach(function (r) {
      var el = r[0].el;
      el.style.setProperty('--dg-b', String(r[1])); el.style.setProperty('--dg-s', String(r[2]));
      el.classList.toggle('dg-uza', !!r[3]); el._dgBek = r[0].bek != null ? r[0].bek : r[0].h;
      /* Uzatılan kart esnemez (stretch) değil, en az boy alır: içi büyürse (açılan bölüm) kutusu da büyür, gözcü fark eder, düzen yeniden kurulur; alttaki kartın üstüne taşmaz. */
      if (r[3]) el.style.setProperty('--dg-h', Math.max(0, r[4] - (r[0].sonMu ? 0 : g)) + 'px'); else el.style.removeProperty('--dg-h');
      if (r[3] && !r[0].sonMu) el.style.setProperty('--dg-g', g + 'px'); else el.style.removeProperty('--dg-g');
    });
    if (uzaVar) kap.classList.add('dg-uzat');
    }; }; };
  }

  /* ---------- kart ızgaraları: yarım satır ---------- */
  function izTemizle(g) {
    var d = g._dg;
    if (!d || !d.dokunulan) return;
    g.classList.remove('dg-iz'); g.style.removeProperty('--dg-n');
    d.dokunulan.forEach(function (c) { c.style.removeProperty('grid-column'); c.style.removeProperty('grid-column-start'); });
    d.dokunulan = null;
  }
  function izgara(g, sabit) {
    var d = g._dg || (g._dg = { en: -1, n: -1 });
    var C = [].filter.call(g.children, gorunur), n = C.length, en = g.clientWidth, ilk = C[0];
    if (d.en === en && d.n === n && d.ilk === ilk) return;
    izTemizle(g);
    d.en = en; d.n = n; d.ilk = ilk; d.dokunulan = [];
    if (!en || n < 1) return;
    var c = izler(window.getComputedStyle(g)).length;
    if (c < 2) return;
    var satir = Math.ceil(n / c), cc = Math.ceil(n / satir), r = n - cc * (satir - 1), i;
    if (sabit) {   // kutu boyu sabit kalır; yalnız satırlar eşitlenir (10 → 5+5)
      if (satir < 2 || cc === c) return;
      for (i = cc; i < n; i += cc) { C[i].style.gridColumnStart = '1'; d.dokunulan.push(C[i]); }
      return;
    }
    if (cc === c && r === cc) return;
    g.classList.add('dg-iz'); g.style.setProperty('--dg-n', String(2 * cc));
    if (r < cc) {
      if ((2 * cc) % r === 0 && 2 * r >= cc) for (i = n - r; i < n; i++) { C[i].style.gridColumn = 'span ' + (2 * cc / r); d.dokunulan.push(C[i]); }
      else if (cc === 3 && r === 1 && n > 4) for (i = n - 4; i < n; i++) { C[i].style.gridColumn = 'span 3'; d.dokunulan.push(C[i]); }      // 13 kart: 3+3+3+2+2; son kart yalnız kalmaz
      else { C[n - r].style.gridColumn = (cc - r + 1) + ' / span 2'; d.dokunulan.push(C[n - r]); }
    }
  }

  /* ---------- tetikleme ---------- */
  function bul() {
    if (!kok) return;
    [].forEach.call(kok.querySelectorAll(IZ_SABIT), function (g) { if (ro && !g._dgGoz) { g._dgGoz = 1; ro.observe(g); } izgara(g, true); });
    [].forEach.call(kok.querySelectorAll(IZ_ESNEK), function (g) { if (ro && !g._dgGoz) { g._dgGoz = 1; ro.observe(g); } izgara(g, false); });
    var L = [].slice.call(kok.querySelectorAll(KAP)).reverse();   // içteki kap önce
    L.forEach(function (k) { if (ro && !k._dgGoz) { k._dgGoz = 1; ro.observe(k); } });
    kaplar = L;
  }
  function hepsi() { bul(); topluca(kaplar); }
  function isle() {
    sira = 0;
    if (!kok || !kok.isConnected) return;
    var L = kirli; kirli = [];
    if (tara) { tara = false; bul(); kaplar.forEach(function (k) { if (L.indexOf(k) < 0 && degisti(k)) L.push(k); }); }
    L = L.filter(function (k) { return k.isConnected; });
    topluca(L.filter(function (k) { if (k.matches(KAP)) return true; izgara(k, k.matches(IZ_SABIT)); return false; }));
  }
  function degisti(kap) {
    var d = kap._dg, T, i;
    if (!d || !d.duzen) return true;
    if (d.duzen.yok) return false;
    T = topla(kap);
    if (!T || T.ogeler.length !== d.els.length) return true;
    for (i = 0; i < d.els.length; i++) if (T.ogeler[i].el !== d.els[i]) return true;
    return false;
  }
  /* Kare beklenir; sekme arka plandaysa kare gelmeyebilir: 300 ms içinde gelmezse yine de bir kez işlenir. */
  function planla() {
    if (sira) return;
    var id = sira = window.requestAnimationFrame(isle);
    setTimeout(function () { if (sira === id) { window.cancelAnimationFrame(id); isle(); } }, 300);
  }
  function boyutDegisti(girisler) {
    var i, t, k, h, var_ = false;
    for (i = 0; i < girisler.length; i++) {
      t = girisler[i].target;
      if (t._dgGoz) {   // kap ya da ızgara: yalnız genişlik değişimi
        if (t._dg && t._dg.en === t.clientWidth) continue;
        if (kirli.indexOf(t) < 0) kirli.push(t); var_ = true; continue;
      }
      k = t._dgKap;
      if (!k || !k.isConnected) continue;
      h = girisler[i].borderBoxSize && girisler[i].borderBoxSize[0] ? girisler[i].borderBoxSize[0].blockSize : t.offsetHeight;
      if (t._dgBek != null && Math.abs(h - t._dgBek) < 1.01) continue;   // kendi yazdığımız boy
      if (kirli.indexOf(k) < 0) kirli.push(k); var_ = true;
    }
    if (var_) planla();
  }
  var kayZaman = 0;
  function kur() {
    kok = document.getElementById('ekranKap');
    if (!kok) {   // veli ve öğretmen sayfası: düz kart listesi, ortak iki sütun (.kn-iki) ve çocuk ekranı (.bugun)
      kok = document.getElementById('vlKap') || document.getElementById('ogrKap');
      KAP = '.sutunlu,.kn-iki,.bugun'; IZ_ESNEK = IZ_SABIT = '.dg-yok';
      if (kok) kok.classList.add('dg-kok');
    }
    if (!kok || !window.requestAnimationFrame) return;
    if (window.ResizeObserver) ro = new window.ResizeObserver(boyutDegisti);
    if (window.MutationObserver) { mo = new window.MutationObserver(function () { tara = true; planla(); }); mo.observe(kok, { childList: true, subtree: true }); }
    /* Yazı boyu ya da harf/satır aralığı değişince eski boylar geçersizdir: kartlar sütununda kalır, boylar yeniden okunur. */
    function yaziHal() { return document.documentElement.getAttribute('data-yazi') + ['okuma-harf', 'okuma-satir'].map(function (c) { return document.body.classList.contains(c); }); }
    var yaziSon = yaziHal(), yaziGoz = window.MutationObserver && new window.MutationObserver(function () {
      if (yaziHal() === yaziSon) return; yaziSon = yaziHal();
      Object.keys(hafiza).forEach(function (a) { Object.keys(hafiza[a]).forEach(function (b) { hafiza[a][b][2] = null; }); });
      kaplar.forEach(function (k) { if (!k._dg) return; k._dg.els.forEach(function (e) { if (e.nodeType === 1) e._dgAyr = e._dgDok = null; }); if (kirli.indexOf(k) < 0) kirli.push(k); });
      planla();
    });
    if (yaziGoz) { yaziGoz.observe(document.documentElement, { attributes: true, attributeFilter: ['data-yazi'] }); yaziGoz.observe(document.body, { attributes: true, attributeFilter: ['class'] }); }
    window.addEventListener('scroll', function () {
      if (!kaplar.some(function (k) { return k._dg && k._dg.egik; })) return;
      clearTimeout(kayZaman);
      kayZaman = setTimeout(function () { kaplar.forEach(function (k) { if (k._dg && k._dg.egik && k.isConnected && kirli.indexOf(k) < 0) kirli.push(k); }); planla(); }, 200);
    }, { passive: true });
    /* Yapışkan sütun kuralı ekran yüksekliğine de bağlı: pencere boyu değişince düzen yeniden okunur. */
    var sonBoy = window.innerHeight;
    window.addEventListener('resize', function () {
      if (window.innerHeight === sonBoy) return;
      sonBoy = window.innerHeight;
      kaplar.forEach(function (k) { if (k._dg) k._dg.en = -1; if (kirli.indexOf(k) < 0) kirli.push(k); });
      planla();
    });
    if (CM.olay && CM.olay.dinle) CM.olay.dinle('ekran', hepsi);
    hepsi();
  }
  /* Uzatılmış kutu kendi içeriği küçülünce boyunu değiştirmez (min-height tutar): gözcü bunu görmez. Bölüm açılıp kapanınca (acilir.js, toggle) düzen yeniden okunur. */
  function yenile(oge) {
    var kap = oge && oge.closest ? oge.closest(KAP) : null;
    if (kap) { if (kap._dg && kirli.indexOf(kap) < 0) kirli.push(kap); }
    else kaplar.forEach(function (k) { if (kirli.indexOf(k) < 0) kirli.push(k); });
    planla();
  }
  document.addEventListener('toggle', function (ev) { yenile(ev.target); }, true);
  /* "Hepsini aç / Hepsini kapat" (acilir.js): bütün boylar birden değişir; hatırlanan yerleşim unutulur, sütunlar baştan dengelenir. */
  function sifirla(kok2) {
    hafiza = {};
    kaplar.forEach(function (k) { if (!kok2.contains(k)) return; if (k._dg) { k._dg.en = -1; k._dg.say = 0; } if (kirli.indexOf(k) < 0) kirli.push(k); });
    planla();
  }
  CM.dengele = { calistir: hepsi, yenile: yenile, sifirla: sifirla };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', kur); else kur();
})();
