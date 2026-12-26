/* Kahyon Çalışma Masası · Analiz ekranı — zayıf konu analizi, ders dağılımı, eğilim, yanlış nedenleri, haftalık öneri.
   Ölçüt (ekranda da yazar): başarı = doğru / (doğru + yanlış + boş); yalnız son 30 günde en az 20 sorusu olan konu
   değerlendirilir; son 10 günün kayıtları iki kat sayılır. %50 altı öncelikli · %50–70 gelişiyor · %70 ve üstü iyi.
   Yalnız öğrencinin kendi kayıtları; başkasıyla kıyas, sıralama, puan tahmini yoktur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  var takip = CM.takip = CM.takip || {};

  var PENCERE = 30, ESIK = 20, YAKIN = 10;
  var donem = 7, egilimDers = '';

  function gunu(t) { return String(t && t.tarih || '').slice(0, 10); }
  function testler() { return (V.al('testler', []) || []).filter(function (t) { return t && T.gecerli(gunu(t)); }); }
  function yuz(x) { return '%' + Math.round(x * 100); }
  function yenile() { CM.ekran.yenile(); }
  function odakla(secici) { var o = document.querySelector('#ekranKap ' + secici); if (o) { try { o.focus({ preventScroll: true }); } catch (e) { /* yok say */ } } }

  /* Konu konu değerlendirme (son 30 gün). → [{id, ad, ders, dersAd, soru, d, y, b, oran (ağırlıklı, 0–1), ham (0–1),
     durum:'oncelikli'|'gelisiyor'|'iyi'|'veriaz', eksik (20'ye kaç soru kaldı), ipucu:'bos'|'yanlis'|'dikkat'|null}] */
  takip.konuDegerlendir = function () {
    var bugun = T.bugun(), esik = T.ekle(bugun, -(PENCERE - 1)), yakin = T.ekle(bugun, -(YAKIN - 1));
    var G = takip.gecerliKonular(), m = {}, L = [];
    testler().forEach(function (t) {
      var g = gunu(t); if (!t.konu || !G[t.konu] || g < esik || g > bugun) return;
      var x = m[t.konu] || (m[t.konu] = { d: 0, y: 0, b: 0, ad: 0, an: 0 }), w = g >= yakin ? 2 : 1;
      var d = +t.d || 0, y = +t.y || 0, b = +t.b || 0;
      x.d += d; x.y += y; x.b += b; x.ad += w * d; x.an += w * (d + y + b);
    });
    var neden = {};
    (V.al('yanlislar', []) || []).forEach(function (k) {
      if (!k || !k.konu || k.neden === 'emin' || gunu(k) < esik) return;
      var x = neden[k.konu] || (neden[k.konu] = { dikkat: 0, hepsi: 0 }), n = k.adet > 0 ? +k.adet : 1;
      x.hepsi += n; if (k.neden === 'dikkat' || k.neden === 'sure') x.dikkat += n;
    });
    Object.keys(m).forEach(function (id) {
      var x = m[id], n = x.d + x.y + x.b, k = G[id]; if (!n) return;
      var oran = x.an ? x.ad / x.an : 0, durum = n < ESIK ? 'veriaz' : oran < 0.5 ? 'oncelikli' : oran < 0.7 ? 'gelisiyor' : 'iyi', ipucu = null;
      if (n >= ESIK) {
        if (x.b / n > 0.3) ipucu = 'bos';
        else if (x.y / n > 0.3) ipucu = neden[id] && neden[id].hepsi >= 3 && neden[id].dikkat / neden[id].hepsi > 0.5 ? 'dikkat' : 'yanlis';
      }
      L.push({ id: id, ad: k.ad, ders: k.ders, dersAd: k.dersAd, soru: n, d: x.d, y: x.y, b: x.b, oran: oran, ham: x.d / n, durum: durum, eksik: Math.max(0, ESIK - n), ipucu: ipucu });
    });
    return L.sort(function (a, b) { return a.oran - b.oran || b.soru - a.soru; });
  };
  /* Rozet kolu için: öncelikli konular, başarısı en düşük olan önce.
     → [{id, ad, ders, dersAd, soru, d, y, b, oran, ham, durum:'oncelikli', eksik:0, ipucu}] */
  takip.zayifKonular = function () { return takip.konuDegerlendir().filter(function (k) { return k.durum === 'oncelikli'; }); };

  /* Ders bazında süre ve soru (son "gun" gün). → {dersKod|'_genel': {sure, n, d, y, b}} */
  function dersVeri(gun) {
    var bugun = T.bugun(), esik = T.ekle(bugun, -(gun - 1)), m = {}, gunler = V.al('gunler', {}) || {};
    function al(k) { return m[k] || (m[k] = { sure: 0, n: 0, d: 0, y: 0, b: 0 }); }
    Object.keys(gunler).forEach(function (iso) {
      if (iso < esik || iso > bugun) return;
      ((gunler[iso] || {}).oturumlar || []).forEach(function (o) { if (o && o.dk > 0) al(o.ders || '_genel').sure += o.dk; });
    });
    testler().forEach(function (t) {
      var g = gunu(t); if (g < esik || g > bugun || !t.ders) return;
      var x = al(t.ders); x.d += +t.d || 0; x.y += +t.y || 0; x.b += +t.b || 0; x.n = x.d + x.y + x.b;
    });
    return m;
  }
  function ipucuCumle(k) {
    if (k.ipucu === 'bos') return 'Boş çok: konu eksik olabilir. Önce konuyu çalış, sonra soru çöz.';
    if (k.ipucu === 'yanlis') return 'Yanlış çok: bilgi var ama pekişmemiş olabilir. Kısa testlerle pekiştir.';
    if (k.ipucu === 'dikkat') return 'Yanlışların çoğunu dikkat ya da süre diye işaretledin. Süre tutarak, soru kökünü işaretleyerek çözmeyi dene.';
    return '';
  }
  function hesapCumle(k) {
    var c = 'Son 30 günde ' + k.soru + '\u00a0soru: ' + k.d + '\u00a0doğru, ' + k.y + '\u00a0yanlış, ' + k.b + '\u00a0boş → ' + yuz(k.ham) + '.';
    if (Math.round(k.ham * 100) !== Math.round(k.oran * 100)) c += ' Son 10 gün iki kat sayılınca ' + yuz(k.oran) + '.';
    return c;
  }
  function konuyaGit(k) { return function () { CM.ekran.git('konu', k.ders); }; }
  function testeGit(k) { return function () { CM.ekran.git('test', { ders: k.ders, konu: k.id || null, kaynak: 'analiz' }); }; }

  /* ---------- bu hafta neye bakmalı? (en çok 3, kural tabanlı) ---------- */
  /* Aynı dersin konularından karışık test: yalnız işlem dersleri; son 14 günde en az üç konusu çalışılmış, son 7 günde deneme yok (deneme zaten karışıktır). */
  var ISLEM_DERSI = /matematik|geometri|fizik|kimya|biyoloji|fen bil/;
  function karisik() {
    var bugun = T.bugun(), esik = T.ekle(bugun, -13), hafta = T.ekle(bugun, -6), G = takip.gecerliKonular(), K = V.al('konular', {}) || {}, son = {}, ders = {}, secilen = null;
    if ((V.al('denemeler', []) || []).some(function (d) { var g = gunu(d); return g >= hafta && g <= bugun; })) return null;
    function gor(id, g) { if (G[id] && g >= esik && g <= bugun && (!son[id] || g > son[id])) son[id] = g; }
    testler().forEach(function (t) { if (t.konu) gor(t.konu, gunu(t)); });
    Object.keys(K).forEach(function (id) { if (K[id] && K[id].d > 0 && K[id].son) gor(id, String(K[id].son).slice(0, 10)); });
    Object.keys(son).forEach(function (id) { var k = G[id]; if (ISLEM_DERSI.test(String(k.dersAd || '').toLocaleLowerCase('tr'))) (ders[k.ders] = ders[k.ders] || []).push(id); });
    Object.keys(ders).forEach(function (kod) { if (ders[kod].length >= 3 && (!secilen || ders[kod].length > ders[secilen].length)) secilen = kod; });
    if (!secilen) return null;
    var uc = ders[secilen].sort(function (a, b) { return son[a] < son[b] ? 1 : son[a] > son[b] ? -1 : 0; }).slice(0, 3).map(function (id) { return G[id]; });
    return { baslik: 'Üç konudan karışık bir test çöz', neden: uc[0].dersAd + ' · ' + uc.map(function (k) { return k.ad; }).join(', ') + '. Sınavda sorular konu adıyla gelmez.',
      eylemler: [['Test kaydı gir', 'test', function () { CM.ekran.git('test', { ders: secilen, kaynak: 'analiz' }); }]] };
  }
  function oneriler(konular) {
    var O = [], bugun = T.bugun();
    var onc = konular.filter(function (k) { return k.durum === 'oncelikli'; });
    if (onc.length) {
      var k = onc[0];
      O.push({ baslik: k.ad + ' konusuna bak', neden: k.dersAd + ' · son 30 günde ' + k.soru + ' soruda başarın ' + yuz(k.oran) + '. ' + (ipucuCumle(k) || 'Önce konuyu gözden geçir, sonra kısa bir testle dene.'),
        eylemler: [['Konuya git', 'kitap', konuyaGit(k)], ['Test kaydı gir', 'test', testeGit(k)]] });
    }
    var tb = takip.tekrarBugun ? takip.tekrarBugun() : null;
    if (tb && tb.toplam && !tb.dinlenme) {
      O.push({ baslik: tb.toplam + ' konunun tekrar zamanı geldi', neden: 'Çalıştığın konular unutulmaya başlamadan kısa bir bakış onların kalıcı olmasına yardım eder. Bugün öne çıkan: ' + tb.liste.slice(0, 2).map(function (x) { return x.ad; }).join(', ') + '.',
        eylemler: [['Tekrara git', 'tekrar', function () { CM.ekran.git('tekrar'); }]] });
    }
    var nd = { dikkat: 0, hepsi: 0 }, esik = T.ekle(bugun, -(PENCERE - 1));
    (V.al('yanlislar', []) || []).forEach(function (y) { if (!y || y.neden === 'emin' || gunu(y) < esik) return; var n = y.adet > 0 ? +y.adet : 1; nd.hepsi += n; if (y.neden === 'dikkat' || y.neden === 'sure') nd.dikkat += n; });
    if (nd.hepsi >= 10 && nd.dikkat / nd.hepsi >= 0.5) {
      O.push({ baslik: 'Dikkat ve süre yanlışlarına bak', neden: 'Son 30 günde nedenini işaretlediğin ' + nd.hepsi + ' yanlışın ' + nd.dikkat + ' tanesi dikkat ya da süre kaynaklı. Konu eksiği değil; süre tutarak ve soru kökünü işaretleyerek çözmek işe yarayabilir.',
        eylemler: [['Yanlışlara git', 'not', function () { CM.ekran.git('test', 'yanlis'); }]] });
    }
    if (O.length < 3 && onc.length > 1) {
      var k2 = onc[1];
      O.push({ baslik: k2.ad + ' konusuna bak', neden: k2.dersAd + ' · son 30 günde ' + k2.soru + ' soruda başarın ' + yuz(k2.oran) + '. ' + (ipucuCumle(k2) || 'Önce konuyu gözden geçir, sonra kısa bir testle dene.'),
        eylemler: [['Konuya git', 'kitap', konuyaGit(k2)], ['Test kaydı gir', 'test', testeGit(k2)]] });
    }
    if (O.length < 3) {
      // Son 14 günde hiç kaydı olmayan, sınavdaki payı en büyük ders.
      var sinir = T.ekle(bugun, -13), aday = null;
      S.dersler().forEach(function (d) { var son = S.sonCalisma(d.kod); if ((!son || son < sinir) && (!aday || d.pay > aday.pay)) aday = d; });
      if (aday) O.push({ baslik: aday.ad + ' dersine kısa bir oturum ayır', neden: 'Son 14 günde bu derse süre ya da soru kaydı girilmedi' + (aday.payBilinen ? '; hazırlandığın testlerde payı yaklaşık ' + yuz(Math.max(0.01, aday.pay)) : '') + '. Küçük bir başlangıç yeter.',
        eylemler: [['Konularına git', 'kitap', function () { CM.ekran.git('konu', aday.kod); }], ['Test kaydı gir', 'test', function () { CM.ekran.git('test', { ders: aday.kod, kaynak: 'analiz' }); }]] });
    }
    if (O.length < 3) {
      var az = konular.filter(function (k) { return k.durum === 'veriaz'; }).sort(function (a, b) { return a.eksik - b.eksik; })[0];
      if (az) O.push({ baslik: az.ad + ' için ' + az.eksik + '\u00a0soru daha', neden: az.dersAd + ' · son 30 günde ' + az.soru + '\u00a0soru kaydın var. ' + ESIK + ' soruya ulaşınca bu konuyu değerlendirebiliriz.',
        eylemler: [['Test kaydı gir', 'test', testeGit(az)]] });
    }
    if (O.length < 3) { var ks = karisik(); if (ks) O.push(ks); }
    return O.slice(0, 3);
  }
  function oneriKart(O) {
    var kart = el('section', { class: 'kart vurgu', 'aria-label': 'Bu hafta neye bakmalı' }, ui.baslik('lamba', 'Bu hafta neye bakmalı?'));
    if (!O.length) { kart.appendChild(ui.davet({ simge: 'tik', metin: 'Şu an öne çıkan bir şey yok. Kayıtların arttıkça en çok üç öneri görürsün.' })); return kart; }
    kart.appendChild(el('ol', { class: 'tk-oneri' }, O.map(function (o) {
      return el('li', el('h3', o.baslik), el('p', { class: 'ikincil' }, o.neden),
        el('div', { class: 'dugmeler' }, o.eylemler.map(function (e, i) { return ui.dugme(e[0], { tur: i ? 'sade' : 'ikinci', simge: e[1], tikla: e[2] }); })));
    })));
    return kart;
  }

  /* ---------- konu başarısı ---------- */
  function konuKart(konular) {
    var kart = el('section', { class: 'kart', 'aria-label': 'Konu başarısı' }, ui.baslik('analiz', 'Konu başarısı'));
    kart.appendChild(ui.neden('Son 30 günde en az ' + ESIK + '\u00a0soru çözdüğün konular.', 'Başarı = doğru / (doğru + yanlış + boş). Son 10 günün kayıtları iki kat sayılır. %50 altı öncelikli, %50–70 gelişiyor, %70 ve üstü iyi.', { ad: 'Nasıl hesaplanır?' }));
    if (!konular.length) {
      kart.appendChild(ui.kutu('ipucu', 'Test kaydında konuyu da seç', 'Bir konuda ' + ESIK + '\u00a0soru birikince sonucu burada görünür.'));
      return kart;
    }
    var onc = konular.filter(function (k) { return k.durum === 'oncelikli'; }), gel = konular.filter(function (k) { return k.durum === 'gelisiyor'; }),
      iyi = konular.filter(function (k) { return k.durum === 'iyi'; }), az = konular.filter(function (k) { return k.durum === 'veriaz'; }).sort(function (a, b) { return a.eksik - b.eksik; });
    if (onc.length) {
      kart.appendChild(el('h3', 'Öncelikli'));
      kart.appendChild(el('div', { class: 'tk-tekrar-liste' }, onc.slice(0, 5).map(function (k) {
        return el('div', { class: 'tk-analiz-oge' },
          el('div', { class: 'sira ara' }, el('b', k.ad), ui.rozet(yuz(k.oran), 'sari')),
          el('p', { class: 'ikincil' }, k.dersAd + ' · ' + hesapCumle(k)),
          k.ipucu ? el('p', ipucuCumle(k)) : null,
          el('div', { class: 'dugmeler' }, ui.dugme('Konuya git', { tur: 'ikinci', simge: 'kitap', etiket: k.ad + ': konuya git', tikla: konuyaGit(k) }), ui.dugme('Test kaydı gir', { tur: 'sade', simge: 'test', etiket: k.ad + ': test kaydı gir', tikla: testeGit(k) })));
      })));
      if (onc.length > 5) kart.appendChild(el('p', { class: 'ikincil' }, 'Öncelikli ' + (onc.length - 5) + '\u00a0konu daha var; önce bu beşi yeter.'));
    }
    function grup(ad, L, tur) {
      if (!L.length) return;
      kart.appendChild(el('h3', ad));
      kart.appendChild(el('div', { class: 'liste' }, L.slice(0, 12).map(function (k) {
        return ui.satir({ baslik: k.ad, alt: k.dersAd + ' · ' + k.soru + '\u00a0soru: ' + k.d + '\u00a0D\u00a0·\u00a0' + k.y + '\u00a0Y\u00a0·\u00a0' + k.b + '\u00a0B' + (k.ipucu ? ' · ' + (k.ipucu === 'bos' ? 'boş çok' : k.ipucu === 'dikkat' ? 'dikkat yanlışları' : 'yanlış çok') : ''),
          sag: ui.rozet(yuz(k.oran), tur), etiket: k.ad + ', ' + k.dersAd + ': ' + hesapCumle(k) + ' Konuya git', tikla: konuyaGit(k) });
      })));
      if (L.length > 12) kart.appendChild(el('p', { class: 'ikincil' }, (L.length - 12) + '\u00a0konu daha bu grupta.'));
    }
    grup('Gelişiyor', gel, null); grup('İyi', iyi, 'iyi');
    if (!onc.length && !gel.length && !iyi.length) kart.appendChild(ui.kutu('ipucu', 'Henüz ' + ESIK + ' soruya ulaşan konu yok', 'Hangi konuda kaç soru kaldığı aşağıda.'));
    if (az.length) kart.appendChild(ui.akordeon('Veri az (' + az.length + '\u00a0konu)', [
      el('p', { class: 'ikincil' }, 'Az soruyla yüzde çok oynar; ' + ESIK + ' soruya ulaşmadan bu konulara etiket vermiyoruz.'),
      el('div', { class: 'liste' }, az.slice(0, 40).map(function (k) {
        return ui.satir({ baslik: k.ad, alt: k.dersAd + ' · ' + k.soru + '\u00a0soru · ' + k.eksik + '\u00a0soru daha gerekir', etiket: k.ad + ': ' + k.soru + '\u00a0soru var, ' + k.eksik + '\u00a0soru daha gerekir. Test kaydı gir', tikla: testeGit(k) });
      }))], { acik: !onc.length && !gel.length && !iyi.length }));
    return kart;
  }

  /* ---------- ders dağılımı ---------- */
  function dersKart(hepsiTest) {
    var hicSay = S.dersler().filter(function (d) { return !S.sonCalisma(d.kod); }).length;
    var veri = dersVeri(donem), dersler = S.dersler(), kart = el('section', { class: 'kart', 'aria-label': 'Derslere göre dağılım' },
      el('div', { class: 'kart-ust' }, ui.baslik('analiz', 'Derslere göre')),
      ui.cipSecim({ etiket: 'Dönem', secili: donem, secenekler: [[7, 'Son 7 gün'], [30, 'Son 30 gün']], degisti: function (v) { donem = v; yenile(); odakla('.tk-ders-kart .cip[aria-pressed="true"]'); } }));
    kart.classList.add('tk-ders-kart');
    var L = dersler.map(function (d) { return { kod: d.kod, ad: d.ad, v: veri[d.kod] || null }; });
    if (veri._genel) L.push({ kod: '_genel', ad: 'Ders belirtilmedi', v: veri._genel });
    var dolu = L.filter(function (x) { return x.v && (x.v.sure > 0 || x.v.n > 0); }).sort(function (a, b) { return b.v.sure - a.v.sure || b.v.n - a.v.n; });
    var bos = L.filter(function (x) { return x.kod !== '_genel' && !(x.v && (x.v.sure > 0 || x.v.n > 0)); });
    if (!dolu.length) kart.appendChild(el('p', { class: 'ikincil' }, 'Son ' + donem + ' günde süre ya da soru kaydı yok.'));
    else {
      var enCok = Math.max.apply(null, dolu.map(function (x) { return x.v.sure; }).concat([1])), topSure = dolu.reduce(function (a, x) { return a + x.v.sure; }, 0), topSoru = dolu.reduce(function (a, x) { return a + x.v.n; }, 0);
      kart.appendChild(el('p', { class: 'rakam' }, el('b', 'Toplam ' + T.dkYaz(topSure) + ' · ' + topSoru + '\u00a0soru')));
      /* Deneme sonucu derslere bölünmez (testin tamamı girilir): sayı yukarıdaki "Çözdüğün soru"dan az görünürse nedeni yazar (337). */
      var dBas = T.ekle(T.bugun(), -(donem - 1)), dSoru = 0;
      (V.al('denemeler', []) || []).forEach(function (k) { var g = k && gunu(k); if (!k || !k.sonuc || g < dBas || g > T.bugun()) return; Object.keys(k.sonuc).forEach(function (kod) { var r = k.sonuc[kod] || {}; dSoru += (+r.d || 0) + (+r.y || 0) + (+r.b || 0); }); });
      if (dSoru) kart.appendChild(el('p', { class: 'ikincil' }, 'Burada yalnız test kayıtların var; denemelerde çözdüğün ' + dSoru + '\u00a0soru bu sayıya girmez.'));
      kart.appendChild(el('div', { class: 'tk-ders-dagilim' }, dolu.map(function (x) {
        var v = x.v, alt = v.n ? v.n + '\u00a0soru · ' + (v.n >= ESIK ? 'başarı ' + yuz(v.d / v.n) : 'başarı için veri az') : 'soru kaydı yok';
        return el('div', { class: 'tk-ders-oge' },
          el('div', { class: 'sira ara' }, el('b', x.ad), el('span', { class: 'rakam' }, v.sure ? T.dkYaz(v.sure) : 'süre yok')),
          ui.cubuk(v.sure / enCok, { etiket: x.ad + ': ' + (v.sure ? T.dkYaz(v.sure) : 'süre kaydı yok') }),
          el('span', { class: 'ikincil rakam' }, alt));
      })));
    }
    if (bos.length && !(hicSay && hicSay === bos.length)) kart.appendChild(el('p', { class: 'ikincil' }, 'Bu dönemde kayıt girilmeyen dersler: ' + bos.slice(0, 6).map(function (x) { return x.ad; }).join(', ') + (bos.length > 6 ? ' ve ' + (bos.length - 6) + '\u00a0ders daha' : '') + '.'));
    // en çok vakit verilen / en az dokunulan (son 30 gün)
    var v30 = donem === 30 ? veri : dersVeri(30), enCokDers = null, hic = [], enEski = null;
    dersler.forEach(function (d) {
      var x = v30[d.kod]; if (x && x.sure > 0 && (!enCokDers || x.sure > enCokDers.sure)) enCokDers = { ad: d.ad, sure: x.sure };
      var son = S.sonCalisma(d.kod);
      if (!son) hic.push(d.ad); else if (!enEski || son < enEski.son) enEski = { ad: d.ad, son: son };
    });
    var c = [];
    if (enCokDers) c.push('Son 30 günde en çok vakit verdiğin ders: ' + enCokDers.ad + ' (' + T.dkYaz(enCokDers.sure) + ').');
    if (hic.length && (hepsiTest.length || enCokDers)) c.push('Henüz hiç kayıt girmediğin dersler: ' + hic.slice(0, 4).join(', ') + (hic.length > 4 ? ' ve ' + (hic.length - 4) + '\u00a0ders daha' : '') + '.');
    else if (enEski && dersler.length > 1 && T.gunFark(T.bugun(), enEski.son) >= 3) c.push('En az dokunduğun ders: ' + enEski.ad + ' (son kayıt ' + T.goreli(enEski.son) + ').');
    if (c.length) kart.appendChild(ui.kutu('ipucu', null, el('div', { class: 'yigin sik' }, c.map(function (x) { return el('p', x); }))));
    return kart;
  }

  /* ---------- başarı eğilimi (haftalık) ---------- */
  function egilimKart(hepsi) {
    var bugun = T.bugun(), hb = T.haftaBasi(bugun), dersVar = {}, kart = ui.kart(ui.baslik('grafik', 'Başarı eğilimi'));
    hepsi.forEach(function (t) { if (t.ders) dersVar[t.ders] = 1; });
    if (egilimDers && !dersVar[egilimDers]) egilimDers = '';
    kart.classList.add('tk-egilim');
    kart.appendChild(ui.secim({ etiket: 'Ders', bosAd: 'Bütün dersler', secili: egilimDers,
      secenekler: Object.keys(dersVar).map(function (k) { return [k, S.dersAd(k) || 'Ders']; }).sort(function (a, b) { return a[1].localeCompare(b[1], 'tr'); }),
      degisti: function (v) { egilimDers = v; yenile(); odakla('.tk-egilim select'); } }));
    var veri = [], i;
    for (i = 7; i >= 0; i--) {
      var bas = T.ekle(hb, -7 * i), son = T.ekle(bas, 6), d = 0, n = 0;
      hepsi.forEach(function (t) { var g = gunu(t); if (g < bas || g > son || (egilimDers && t.ders !== egilimDers)) return; d += +t.d || 0; n += (+t.d || 0) + (+t.y || 0) + (+t.b || 0); });
      veri.push({ ad: T.trTarih(bas, { kisa: true }), deger: n >= 10 ? Math.round(d / n * 100) : null, n: n });
    }
    var dolu = veri.filter(function (v) { return v.deger != null; });
    while (veri.length > 2 && veri[0].deger == null) veri.shift();
    if (dolu.length < 2) {
      kart.appendChild(el('p', { class: 'ikincil' }, 'Eğilim çizebilmemiz için en az iki ayrı haftada 10’ar soru kaydı gerekir.' + (dolu.length === 1 ? ' Şimdilik bir hafta var: ' + yuz(dolu[0].deger / 100) + '.' : '')));
      return kart;
    }
    var s1 = dolu[dolu.length - 1], s0 = dolu[dolu.length - 2];
    kart.appendChild(ui.cizgiGrafik({
      baslik: 'Haftalık başarı (%)', birim: '%', enAz: 0, duz: true, veri: veri,
      ozet: 'Kayıtlı son hafta ' + yuz(s1.deger / 100) + ' (' + s1.n + '\u00a0soru), ondan önceki ' + yuz(s0.deger / 100) + ' (' + s0.n + '\u00a0soru). Yalnız kendi haftalarınla kıyas; 10 sorudan az kayıtlı haftalar çizilmez.'
    }));
    return kart;
  }

  /* Denemelerde ders ders işaretlenen nedenler (deneme.js · neden): yalnız okunur, dağılım grafiğine katılmaz (aynı yanlış iki kez sayılmasın). */
  function denemeNeden(esik) {
    var AD = [['bilgi', 'Bilgi eksiği'], ['dikkat', 'Dikkat / okuma'], ['sure', 'Süre yetmedi']], say = {};
    (V.al('denemeler', []) || []).forEach(function (d) {
      if (!d || !d.neden || typeof d.neden !== 'object' || gunu(d) < esik) return;
      Object.keys(d.neden).forEach(function (k) { var n = d.neden[k] && d.neden[k].n; if (n) say[n] = (say[n] || 0) + 1; });
    });
    var L = AD.filter(function (a) { return say[a[0]]; }).map(function (a) { return a[1] + ' ' + say[a[0]] + '\u00a0kez'; });
    return L.length ? 'Son 30 günün denemelerinde: ' + L.join(' · ') + '.' : null;
  }

  function ciz(kap) {
    if (!S.aktif()) {
      kap.appendChild(ui.bos({ simge: 'analiz', baslik: 'Önce sınavını seç', metin: 'Test kaydı girdikçe hangi konuya bakman gerektiği burada görünür.', eylem: CM.ekran.var('ayarlar') ? { ad: 'Sınavını seç', tikla: function () { CM.ekran.git('ayarlar', 'profil'); } } : null }));
      return;
    }
    var hepsi = testler(), bugun = T.bugun(), esik = T.ekle(bugun, -(PENCERE - 1)), gunler = V.al('gunler', {}) || {};
    var sureVar = Object.keys(gunler).some(function (iso) { return iso >= esik && gunler[iso] && gunler[iso].dk > 0; });
    if (!hepsi.length && !sureVar) {
      kap.appendChild(el('section', { class: 'kart' }, ui.bos({ simge: 'analiz', baslik: 'Analiz için kayıt gerekiyor',
        metin: 'Testlerini konusuyla yaz; bir konuda ' + ESIK + '\u00a0soru birikince önceliğin burada görünür.',
        eylem: { ad: 'Test kaydı gir', tikla: function () { CM.ekran.git('test', { kaynak: 'analiz' }); } } })));
      return;
    }
    var konular = takip.konuDegerlendir();
    kap.appendChild(oneriKart(oneriler(konular)));
    function acilir(kod, kart, ozet) { return CM.acilir.kart(kart, { ekran: 'analiz', kod: kod, ilk: true, ozet: ozet }); }
    if (CM.gecmisSen && CM.gecmisSen.gelisimKart) kap.appendChild(acilir('gelisim', CM.gecmisSen.gelisimKart(), 'Önceki döneminle yan yana'));
    var sol = el('div', { class: 'yigin genis' }, acilir('konu', konuKart(konular), konular.length ? konular.length + '\u00a0konu' : 'Henüz yeterli kayıt yok'));
    var sag = el('div', { class: 'yigin genis' }, acilir('ders', dersKart(hepsi), 'Süre ve soru dağılımı'));
    if (hepsi.length) sag.appendChild(egilimKart(hepsi));
    var yl = (V.al('yanlislar', []) || []).filter(function (k) { return k && gunu(k) >= esik; }), dag = takip.nedenDagilim ? takip.nedenDagilim(yl, 'Yanlış nedeni dağılımı') : null;
    var defter = function () { CM.ekran.git('test', 'yanlis'); }, dNeden = denemeNeden(esik);
    sol.appendChild(ui.kart(ui.baslik('not', 'Yanlış nedenleri'),   // sol sütun kısa kalmasın: dağılım konu başarısının altında durur dag ? [dag, el('p', { class: 'ikincil' }, 'Son 30 günde nedenini işaretlediğin yanlışlar.'), el('div', ui.dugme('Yanlışlara git', { tur: 'sade', simge: 'not', tikla: defter }))] :
      ui.davet({ simge: 'not', metin: 'Yanlışının nedenini seç; son 30 günün dağılımı burada görünür.', eylem: { ad: 'Yanlışlara git', tikla: defter } }), dNeden ? el('p', { class: 'ikincil' }, dNeden) : null));
    kap.appendChild(el('div', { class: 'tk-kap' }, el('div', { class: 'tk-iki' }, sol, sag)));
    kap.appendChild(el('p', { class: 'gz-not' }, ui.simge('kilit', { boyut: 18 }), el('span', 'Yalnız senin kayıtlarından hesaplanır; kıyas, sıralama ya da puan tahmini yok.')));
  }

  CM.ekran.kaydet({ kod: 'analiz', ad: 'Analiz', simge: 'analiz', sira: 80, grup: 'daha', ciz: ciz });
})();
