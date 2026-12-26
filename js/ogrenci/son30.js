/* Masadayım · "Son 30 gün" kartı ve "Haftayı böl" (20.12). TEMBEL yüklenir: js/ogrenci/sinavhaftasi.js, sınava 30–8 gün kala Bugün'de bu kartı ister.
   Üç satır yalnız öğrencinin kendi kayıtlarından: en çok yanlış yapılan 3 konu (test sonuçları ve yanlış defteri, son 30 gün) · sırası gelen tekrar sayısı · son denemeden bu yana gün.
   Kayıt yoksa o satır çıkmaz; uydurma öneri yazılmaz. Sonuç vaadi ya da geri sayım baskısı yok.
   "Haftayı böl": kalan hafta sayısına göre yalnız İÇİNDEKİ HAFTA için hafif ek bloklar önerir (yeni konu azalır, tekrar ve deneme artar).
   Önce ön izleme ve onay; plana yalnız "bu hafta" bloğu olarak (hafta + bol işaretli) eklenir, var olan plan silinmez ya da üstüne yazılmaz; geri alınır.
   Dinlenme günü, "müsait değilim" sınırı, dışarıdan ders ve vardiya tavanı korunur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri, S = CM.sinav, T = ui.tarih;
  if (!ui || !V || !S) return;
  var K = CM.son30 = {};
  var SIRA = [1, 2, 3, 4, 5, 6, 0];
  var TUR_AD = { konu: 'yeni konu', tekrar: 'tekrar', deneme: 'deneme' };

  function takip() { return CM.takip || {}; }
  function profil() { return V.al('profil', {}) || {}; }
  function lgsMi() { return profil().program === 'lgs'; }
  function dene(f, yedek) { try { var r = f(); return r === undefined ? yedek : r; } catch (e) { return yedek; } }
  function gunu(x) { return String(x && x.tarih || '').slice(0, 10); }
  function kalan() { return CM.sinavHaftasi && CM.sinavHaftasi.kalan ? CM.sinavHaftasi.kalan() : null; }
  function sinavAd() { var t = dene(function () { return S.siradakiTarih(); }, null); return t && t.ad ? t.ad : null; }

  /* ---------- kendi kayıtlarından üç veri ---------- */
  /* En çok yanlış yapılan konular: son 30 günün test sonuçları (yanlış sayısı) ile yanlış defteri kayıtlarından büyük olan. → [{id, ad, ders, n}] en çok 3 */
  K.enYanlis = function () {
    var bugun = T.bugun(), esik = T.ekle(bugun, -29), G = dene(function () { return takip().gecerliKonular(); }, {}) || {}, m = {};
    (dene(function () { return takip().konuDegerlendir(); }, []) || []).forEach(function (k) { if (k && k.y > 0 && G[k.id]) m[k.id] = { id: k.id, ad: k.ad, ders: k.ders, n: k.y }; });
    var defter = {};
    (V.al('yanlislar', []) || []).forEach(function (y) {
      if (!y || !y.konu || !G[y.konu] || y.neden === 'emin') return;
      var g = gunu(y); if (g < esik || g > bugun) return;
      defter[y.konu] = (defter[y.konu] || 0) + (y.adet > 0 ? +y.adet : 1);
    });
    Object.keys(defter).forEach(function (id) {
      var k = G[id];
      if (!m[id]) m[id] = { id: id, ad: k.ad, ders: k.ders, n: defter[id] }; else if (defter[id] > m[id].n) m[id].n = defter[id];
    });
    return Object.keys(m).map(function (id) { return m[id]; }).sort(function (a, b) { return b.n - a.n || String(a.ad).localeCompare(String(b.ad), 'tr'); }).slice(0, 3);
  };
  K.tekrarSayisi = function () { var r = dene(function () { return takip().tekrarBugun(); }, null); return r && Array.isArray(r.liste) ? r.liste.length : 0; };
  /* Son denemeden bu yana gün; deneme kaydı yoksa null. */
  K.denemedenBeri = function () {
    var bugun = T.bugun(), son = null;
    (V.al('denemeler', []) || []).forEach(function (d) { var g = gunu(d); if (d && T.gecerli(g) && g <= bugun && (!son || g > son)) son = g; });
    return son ? T.gunFark(bugun, son) : null;
  };

  /* ---------- kart ---------- */
  function satir(sim, baslik, alt, dugmeAd, etiket, git) {
    return el('div', { class: 'satir s30-satir' }, el('span', { class: 'satir-simge' }, ui.simge(sim)),
      el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, baslik), el('span', { class: 'satir-alt' }, alt)),
      el('span', { class: 'satir-sag' }, ui.dugme(dugmeAd, { tur: 'ikinci', sinif: 'kucuk', etiket: etiket, tikla: git })));
  }
  K.kart = function () {
    var g = kalan(); if (g === null || g < 8 || g > 30) return null;
    var ad = sinavAd(), kart = el('section', { class: 'kart b-son30', 'aria-label': 'Son 30 gün' }, ui.baslik('takvim', 'Son 30 gün'),
      el('p', (ad ? ad + ': ' : 'Sınavına ') + g + '\u00a0gün var. Kendi kayıtlarından üç şey:'));
    var liste = el('div', { class: 'liste' });
    var Y = K.enYanlis(), n = K.tekrarSayisi(), d = K.denemedenBeri();
    if (Y.length && CM.ekran.var('konu')) liste.appendChild(satir('kitap', 'En çok yanlış yaptığın konular', Y.map(function (k) { return k.ad + ' (' + k.n + ')'; }).join(' · '), 'Konu', 'Konu: ' + Y[0].ad + ' konusuna git', function () { CM.ekran.git('konu', Y[0].id); }));
    if (n > 0 && CM.ekran.var('tekrar')) liste.appendChild(satir('tekrar', 'Sırası gelen tekrar', n + '\u00a0konu', 'Tekrar', 'Sırası gelen tekrarlara git', function () { CM.ekran.git('tekrar'); }));
    if (d !== null && CM.ekran.var('deneme')) liste.appendChild(satir('test', 'Son denemeden bu yana', d === 0 ? 'Bugün deneme girdin' : d + '\u00a0gün', 'Deneme', 'Denemeler ekranına git', function () { CM.ekran.git('deneme'); }));
    if (liste.firstChild) kart.appendChild(liste);
    else kart.appendChild(el('p', { class: 'ikincil' }, 'Test, yanlış, tekrar ve deneme kaydın oldukça burada görünür.'));
    var dg = el('div', { class: 'dugmeler' });
    if (CM.ekran.var('plan')) dg.appendChild(ui.dugme('Haftayı böl', { tur: 'ikinci', simge: 'duzen', tikla: K.bol }));
    dg.appendChild(ui.dugme('Bu sınavda gösterme', { tur: 'sade', tikla: function () {
      if (CM.sinavHaftasi && CM.sinavHaftasi.son30Gizle) CM.sinavHaftasi.son30Gizle(true);
      CM.ekran.yenile();
      ui.bildir('Kart gizlendi.', { geriAl: function () { if (CM.sinavHaftasi.son30Gizle) CM.sinavHaftasi.son30Gizle(false); CM.ekran.yenile(); } });
    } }));
    kart.appendChild(dg);
    kart.appendChild(ui.neden ? ui.neden('Yalnız kendi kayıtların; kayıt yoksa satır çıkmaz.', 'Konu sayıları son 30 günün test sonuçlarından ve yanlış defterinden gelir. Tekrar sayısı Tekrar ekranındaki listeyle aynıdır.', { ad: 'Bu satırlar nereden geliyor?' }) : null);
    return kart;
  };

  /* ---------- Haftayı böl ---------- */
  /* Kalan hafta sayısı → [yeni konu, tekrar, deneme] payı (yüzde). Yeni konu azalır, tekrar ve deneme artar. Kart yalnız 30–8 gün kala çıktığı için hafta sayısı 2–5 arasıdır;
     son haftada (7 gün ve altı) bu kart yoktur, "Sınav haftası" kartı vardır. */
  K.paylar = function (hafta) {
    if (hafta >= 5) return [50, 35, 15];
    if (hafta === 4) return [40, 40, 20];
    if (hafta === 3) return [30, 45, 25];
    return [15, 55, 30];
  };
  /* n blok için en büyük kalan yöntemiyle tür dağılımı: [konu, tekrar, deneme] */
  function dagit(n, pay) {
    var x = pay.map(function (p) { return n * p / 100; }), t = x.map(Math.floor), art = n - t.reduce(function (a, b) { return a + b; }, 0), i;
    var sira = [0, 1, 2].sort(function (a, b) { return (x[b] - t[b]) - (x[a] - t[a]) || b - a; });
    for (i = 0; i < art; i++) t[sira[i % 3]]++;
    return t;
  }
  function vardiyaYukle() {
    if (CM.vardiya && CM.vardiya.tavan) return Promise.resolve();
    return new Promise(function (coz) {
      var b = document.createElement('script'); b.src = CM.KOK + 'js/ogrenci/vardiya.js';
      b.onload = b.onerror = function () { coz(); };
      document.head.appendChild(b);
    });
  }
  function dersAd(kod) { return kod ? (S.dersAd(kod) || 'Ders') : null; }
  /* Önerilen blokların dersi öğrencinin kendi kaydından: zayıf konuların dersi (yeni konu), sırası gelen tekrarların dersi (tekrar). Kayıt yoksa ders yazılmaz. */
  function dersler() {
    var zayif = [], tekrar = [];
    (dene(function () { return takip().konuDegerlendir(); }, []) || []).forEach(function (k) { if (k && k.ders && (k.durum === 'oncelikli' || k.durum === 'gelisiyor') && zayif.indexOf(k.ders) < 0) zayif.push(k.ders); });
    K.enYanlis().forEach(function (k) { if (k.ders && zayif.indexOf(k.ders) < 0) zayif.push(k.ders); });
    var r = dene(function () { return takip().tekrarBugun(); }, null);
    if (r) (r.liste || []).concat(r.sirada || []).forEach(function (k) { if (k && k.ders && tekrar.indexOf(k.ders) < 0) tekrar.push(k.ders); });
    return { zayif: zayif, tekrar: tekrar };
  }
  /* → {hafta, gun, paylar, bloklar:[{gun, iso, tur, ders, dk}], toplam} */
  K.hesapla = function () {
    var g = kalan(), hafta = Math.max(1, Math.ceil((g === null ? 7 : g) / 7)), pay = K.paylar(hafta), lgs = lgsMi();
    var hp = CM.gidisat && CM.gidisat.haftaPlani ? CM.gidisat.haftaPlani() : null, o = { hafta: hafta, gun: g, paylar: pay, bloklar: [], toplam: 0, hb: hp ? hp.hb : T.haftaBasi(T.bugun()) };
    if (!hp) return o;
    var bugun = T.bugun(), bugunIdx = T.gunFark(bugun, hp.hb), blokDk = lgs ? 30 : 45, gunTavan = lgs ? 180 : 360, plan = V.al('plan', {}) || {}, adaylar = [];
    hp.gunler.forEach(function (x, i) {
      if (i < bugunIdx || x.dinlenme) return;
      var onceki = (Array.isArray(plan[x.gun]) ? plan[x.gun] : []).filter(function (b) { return b && b.bol && b.hafta === hp.hb; }).reduce(function (a, b) { return a + (b.dk > 0 ? b.dk : 0); }, 0);
      var vt = CM.vardiya && CM.vardiya.tavan ? CM.vardiya.tavan(x.gun) : null;
      var ust = Math.max(0, Math.min(x.sinir != null ? x.sinir : 9999, gunTavan, vt != null ? vt : 9999) - (x.disDk || 0));
      var dolu = Math.max(x.planDk - onceki, i === bugunIdx ? x.yapilanDk : 0), bos = ust - dolu;
      if (bos >= 15) adaylar.push({ gun: x.gun, iso: x.iso, dk: Math.max(15, Math.floor(Math.min(bos, blokDk) / 5) * 5) });
    });
    adaylar = adaylar.slice(0, 5);
    if (!adaylar.length) return o;
    var sayi = dagit(adaylar.length, pay), turler = [], D = dersler(), kz = 0, kt = 0;
    ['konu', 'tekrar', 'deneme'].forEach(function (t, i) { for (var j = 0; j < sayi[i]; j++) turler.push(t); });
    adaylar.forEach(function (a, i) {
      var tur = turler[i], ders = null;
      if (tur === 'konu' && D.zayif.length) ders = D.zayif[kz++ % D.zayif.length];
      else if (tur === 'tekrar' && D.tekrar.length) ders = D.tekrar[kt++ % D.tekrar.length];
      o.bloklar.push({ gun: a.gun, iso: a.iso, tur: tur, ders: ders, dk: a.dk }); o.toplam += a.dk;
    });
    return o;
  };
  function blokYaz(b) { return (b.tur === 'deneme' ? 'Deneme' : (dersAd(b.ders) ? dersAd(b.ders) + ' · ' : '') + TUR_AD[b.tur]) + ' · ' + b.dk + '\u00a0dk'; }
  K.bol = function () {
    vardiyaYukle().then(function () {
      var h = K.hesapla(), icerik;
      if (!h.bloklar.length) {
        icerik = [el('p', 'Bu haftada ek blok için yer kalmadı. Yeni hafta Pazartesi başlar; dinlenme günlerin ve sınırların korunur.')];
        ui.pencere({ baslik: 'Haftayı böl', icerik: icerik, eylemler: [{ ad: 'Tamam', tur: 'ana' }] });
        return;
      }
      var yuzde = el('li', ui.simge('oksag', { boyut: 18 }), el('span', el('b', (h.gun !== null && h.gun !== undefined ? h.gun + '\u00a0gün kaldı: ' : h.hafta + '\u00a0hafta kaldı: ')), 'yeni konu %' + h.paylar[0] + ', tekrar %' + h.paylar[1] + ', deneme %' + h.paylar[2] + ' olacak şekilde hafifçe kaydırıldı.'));
      icerik = [
        ui.neden('Bu haftaya küçük bloklar eklenir; planın değişmez.', 'Bloklar yalnız bu hafta geçerlidir, hafta bitince kendiliğinden kalkar. Dinlenme günlerin, müsait olmadığın günler, dışarıdan derslerin ve vardiyan korunur. Onaylamadan hiçbir şey yazılmaz; geri alabilirsin.', { ad: 'Planım değişir mi?' }),
        el('ul', { class: 'madde-liste' }, h.bloklar.map(function (b) { return el('li', ui.simge('arti', { boyut: 18 }), el('span', el('b', T.gunAd(b.iso) + ': '), blokYaz(b))); })),
        el('ul', { class: 'madde-liste' }, yuzde),
        el('p', { class: 'ikincil' }, 'Toplam ' + T.dkYaz(h.toplam) + '. Kendi kayıtlarında zayıf ya da sırası gelen konu yoksa ders yazılmaz; istersen bloğu plan ekranında düzeltirsin.')];
      ui.pencere({
        baslik: 'Haftayı böl', icerik: icerik,
        eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Bu haftaya yaz', tur: 'ana', tikla: function () {
          var yedek = JSON.parse(JSON.stringify(V.al('plan', {}) || {}));
          return V.degistir('plan', function (p) {
            SIRA.forEach(function (x) { p[x] = Array.isArray(p[x]) ? p[x].filter(function (b) { return b && b.dk > 0 && !(b.bol && b.hafta === h.hb); }) : []; });
            h.bloklar.forEach(function (b) { var y = { ders: b.ders || null, dk: b.dk, bas: T.bugun(), hafta: h.hb, tur: b.tur, bol: 1 }; p[b.gun].push(y); });
          }, {}).then(function () {
            ui.bildir('Bu haftaya ' + h.bloklar.length + '\u00a0blok yazıldı.', { geriAl: function () {
              /* Yalnız bu bölmenin bloklarına dokunur: aradaki başka plan değişiklikleri korunur; önceki "böl" blokları geri konur. */
              var eskiBol = {}; SIRA.forEach(function (x) { eskiBol[x] = (Array.isArray(yedek[x]) ? yedek[x] : []).filter(function (b) { return b && b.bol && b.hafta === h.hb; }); });
              V.degistir('plan', function (p) {
                SIRA.forEach(function (x) { p[x] = (Array.isArray(p[x]) ? p[x] : []).filter(function (b) { return !(b && b.bol && b.hafta === h.hb); }).concat(eskiBol[x]); });
              }, {}).then(function () { CM.ekran.yenile(); });
            } });
            CM.ekran.yenile();
          });
        } }]
      });
    });
  };
})();
