/* Kahyon Çalışma Masası · Kâğıt masa.
   Haftalık plan tek A4, siyah-beyaz, az mürekkep (dolgu yok, ince çizgi). Dışarıdan dersler de kâğıtta görünür (saat · tür · ders; hoca adı basılmaz).
   Sayfadaki karekod #/kagit/<haftanın Pazartesi'si> adresini açar: kâğıtta yaptıklarını telefonda tek dokunuşla masaya yazarsın
   (yalnız bu cihazdaki kayıtlarla çalışır; karekodda kişisel bilgi yoktur, yalnız adres ve hafta).
   Öğretmen için: aynı düzende BOŞ çizelge, 1-30 kopya tek yazdırma işinde (yazdırma penceresinde "PDF olarak kaydet" ile tek PDF).
   İşaretleme: gunler[iso].oturumlar içine {ders, dk, saat:null, kaynak:'elle', kagit:'<iso>|<sıra>|<ders>|<dk>'} yazılır; işareti kaldırınca silinir.
   Yazdırma yalnız A4 düzeni için CSS @media print + adlandırılmış sayfa (page:kagit) kullanır; sayfa içeriği 10 pt altına inmez. Taşarsa günler sayfalara bölünür (her sayfada başlık ve karekod). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  if (!ui || !V || !S || !CM.ekran) return;
  var KG = CM.kagit = CM.kagit || {};
  var SIRA = [1, 2, 3, 4, 5, 6, 0];
  var BLOK_SINIR = 16, DIS_SINIR = 4;
  /* A4 yüksekliği 297 mm; en kötü kenar boşluğu 16 mm alt + 14 mm üst → 267 mm. Başlık 13,6 mm + alt bilgi (karekod) 30,4 mm + ~5 mm boşluk (ölçüldü) + pay düşülünce gün alanı: */
  var PX_MM = 96 / 25.4, GUN_ALANI_MM = 213;
  var seciliHafta = 0;      // 0 bu hafta · 1 gelecek hafta
  var kopyaSay = 30;

  function dersAd(kod) { return kod ? (S.dersAd(kod) || 'Ders') : 'Ders belirtilmeden'; }
  function planAl() { var p = V.al('plan', {}) || {}, o = {}; SIRA.forEach(function (g) { o[g] = Array.isArray(p[g]) ? p[g].filter(function (b) { return b && b.dk > 0; }) : []; }); return o; }
  function adres() { return CM.KOK && /^https?:/.test(CM.KOK) ? CM.KOK : (window.location.origin + window.location.pathname.replace(/(veli|ogretmen|nasil)\/(index\.html)?$/, '')); }
  function hbBu(n) { return T.ekle(T.haftaBasi(T.bugun()), 7 * n); }
  function saatBit(saat, sure) { var m = (+saat.slice(0, 2)) * 60 + (+saat.slice(3, 5)) + sure; m = Math.min(m, 1439); return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function turAd(o) { return CM.disders && CM.disders.turAd ? CM.disders.turAd(o.ders) : 'Dışarıdan ders'; }

  /* hb haftasının 7 günü: {iso, gun, ad, bloklar:[{ders, dk}], dis:[{saat, sure, tur, ders}], dinlenme} */
  KG.hafta = function (hb) {
    var p = planAl();
    return SIRA.map(function (g, i) {
      var iso = T.ekle(hb, i);
      var L = p[g].filter(function (b) { return !b.hafta || b.hafta === hb; }).map(function (b) { return { ders: b.ders || null, dk: b.dk }; });
      var dis = CM.disders ? CM.disders.olaylar(iso, iso).map(function (o) { return { saat: o.saat, sure: o.sure, tur: turAd(o), ders: o.ders.ders || null }; }) : [];
      return { iso: iso, gun: g, ad: T.GUN[g], bloklar: L, dis: dis, dinlenme: !!S.dinlenmeMi(iso) };
    });
  };

  /* ════════ yazdırılacak sayfa ════════ */
  function karekod(metin) {
    var m = CM.qr && typeof CM.qr.matris === 'function' ? CM.qr.matris(metin, { duzey: 'M' }) : null;
    if (!m) return null;
    var n = m.length, kenar = 2, t = n + kenar * 2, yol = '', x, y;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      if (!m[y][x]) continue;
      var bas = x;
      while (x + 1 < n && m[y][x + 1]) x++;
      var uz = x - bas + 1;
      yol += 'M' + (bas + kenar) + ' ' + (y + kenar) + 'h' + uz + 'v1h-' + uz + 'z';
    }
    return ui.svgEl('svg', { viewBox: '0 0 ' + t + ' ' + t, 'shape-rendering': 'crispEdges', role: 'img', 'aria-label': 'Bu haftayı telefonda işaretlemek için karekod', class: 'kg-qr' },
      ui.svgEl('rect', { width: t, height: t, fill: '#fff' }), ui.svgEl('path', { fill: '#000', d: yol }));
  }
  function kutuSatir(metin, bos) {
    return el('li', { class: 'kg-blok' + (bos ? ' kg-bos' : '') }, el('span', { class: 'kg-kutu', 'aria-hidden': 'true' }), el('span', metin));
  }
  /* Bir günün satırı (ölçülüp sayfalara dağıtılır) */
  function gunSatiri(g, i, hb, d) {
    var iso = T.ekle(hb, i), ic = [];
    if (d && d.dinlenme) ic.push(el('p', { class: 'kg-dis' }, 'Dinlenme günü'));
    if (d) d.dis.slice(0, DIS_SINIR).forEach(function (x) { ic.push(el('p', { class: 'kg-dis' }, el('b', 'Dışarıdan ders · '), x.saat + '–' + saatBit(x.saat, x.sure) + ' · ' + x.tur + (x.ders ? ' · ' + dersAd(x.ders) : ''))); });
    var liste = el('ul', { class: 'kg-liste' });
    if (d) {
      d.bloklar.slice(0, BLOK_SINIR).forEach(function (b) { liste.appendChild(kutuSatir(dersAd(b.ders) + ' · ' + b.dk + ' dk')); });
      if (d.bloklar.length > BLOK_SINIR) liste.appendChild(el('li', { class: 'kg-blok' }, '+ ' + (d.bloklar.length - BLOK_SINIR) + ' blok daha (ekranda)'));
      if (!d.bloklar.length && !d.dinlenme) liste.appendChild(el('li', { class: 'kg-blok kg-ince' }, 'Bu gün için planlı blok yok.'));
    }
    var bosSay = !d ? 4 : (d.bloklar.length ? 1 : (d.dinlenme ? 0 : 2));
    for (var k = 0; k < bosSay; k++) liste.appendChild(kutuSatir(el('span', { class: 'kg-cizgi' }), true));
    ic.push(liste);
    return el('div', { class: 'kg-gun' },
      el('div', { class: 'kg-gun-ad' }, el('b', T.GUN[g]), el('span', T.trTarih(iso))),
      el('div', { class: 'kg-gun-ic' }, ic),
      el('div', { class: 'kg-not' }, 'Not:'));
  }
  /* Sayfa kabuğu: başlık + gün satırları + alt bilgi (her sayfada karekod). */
  function sayfaYap(o, satirlar, no, say, tp) {
    var bos = !!o.bos, hb = o.hb, st = S.siradakiTarih ? S.siradakiTarih() : null;
    var url = adres() + '#/kagit/' + hb, qr = bos ? null : karekod(url);
    var alt = bos
      ? el('div', { class: 'kg-alt' }, el('div', { class: 'kg-alt-yazi' }, el('p', null, 'Bu hafta toplam çalıştığım süre: ______ saat ______ dk'), el('p', { class: 'kg-ince' }, 'Masadayım · Bir Kahyon projesi · reklamsız · kayıtlar öğrencinin kendi cihazında durur.')))
      : el('div', { class: 'kg-alt' },
        qr ? el('div', { class: 'kg-qr-kap' }, qr) : null,
        el('div', { class: 'kg-alt-yazi' },
          el('p', null, el('b', 'Planlı çalışma: '), T.dkYaz(tp.toplam) + (tp.dis ? ' · dışarıdan ders: ' + T.dkYaz(tp.dis) : '')),
          el('p', null, 'Kâğıtta yaptıklarını işaretle; sonra karekodu telefonla okut, aynı kutuları masada tek dokunuşla işaretle. Karekod yalnız senin cihazında işe yarar.'),
          el('p', { class: 'kg-ince' }, 'Masadayım · Bir Kahyon projesi · reklamsız · kayıtlar yalnız öğrencinin cihazında durur.')));
    return el('section', { class: 'kg-sayfa', 'aria-label': (bos ? 'Boş haftalık çalışma çizelgesi' : 'Haftalık plan') + (say > 1 ? ', sayfa ' + no + '/' + say : '') },
      el('header', { class: 'kg-ust' },
        el('div', null, el('h2', { class: 'kg-baslik' }, 'Haftalık çalışma planı' + (say > 1 ? ' · sayfa ' + no + '/' + say : '')),
          el('p', { class: 'kg-hafta' }, bos ? 'Hafta: ____ / ____ / ________  –  ____ / ____ / ________' : T.trTarih(hb) + ' – ' + T.trTarih(T.ekle(hb, 6), { yil: true }))),
        el('div', { class: 'kg-kimlik' }, el('p', null, 'Adım: ______________________'),
          !bos && st && st.tarih ? el('p', null, 'Sınava ' + st.gun + ' gün') : el('p', null, bos ? 'Sınıf: ______' : ''))),
      el('div', { class: 'kg-gunler' }, satirlar), alt);
  }
  /* Yazdırılacak sayfalar. Önce sıkı düzen (10 pt); yine sığmıyorsa günler sayfalara bölünür, her sayfada başlık ve karekod bulunur
     (karekod tek başına bir sayfaya düşmez: sayfa en az bir gün satırı içerir). Satır yükseklikleri 182 mm genişlikte (en dar yazdırma alanı) ÖLÇÜLÜR. */
  KG.sayfalar = function (o) {
    var bos = !!o.bos, hb = o.hb, G = bos ? null : KG.hafta(hb);
    var satirlar = SIRA.map(function (g, i) { return gunSatiri(g, i, hb, bos ? null : G[i]); });
    var olc = el('div', { class: 'kg-sayfa kg-olc', 'aria-hidden': 'true' }, el('div', { class: 'kg-gunler' }, satirlar));
    document.body.appendChild(olc);
    var h = satirlar.map(function (e) { return e.getBoundingClientRect().height / PX_MM; });
    document.body.removeChild(olc);
    var sayfalar = [], cur = [], top = 0;
    h.forEach(function (x, i) {
      if (cur.length && top + x > GUN_ALANI_MM) { sayfalar.push(cur); cur = []; top = 0; }
      cur.push(i); top += x;
    });
    if (cur.length) sayfalar.push(cur);
    var tp = { toplam: 0, dis: 0 };
    if (!bos) G.forEach(function (d) { d.bloklar.forEach(function (x) { tp.toplam += x.dk; }); d.dis.forEach(function (x) { tp.dis += x.sure; }); });
    return sayfalar.map(function (idx, pi) { return sayfaYap(o, idx.map(function (i) { return satirlar[i]; }), pi + 1, sayfalar.length, tp); });
  };

  /* ════════ yazdır / önizle ════════ */
  function yazdir(sayfalar) {
    var eski = document.getElementById('kagitYazdir'); if (eski && eski.parentNode) eski.parentNode.removeChild(eski);
    var kap = el('div', { id: 'kagitYazdir', class: 'kg-yazdir', 'aria-hidden': 'true' }, sayfalar);
    document.body.appendChild(kap); document.body.classList.add('kg-basiyor');
    function bitti() { document.body.classList.remove('kg-basiyor'); if (kap.parentNode) kap.parentNode.removeChild(kap); window.removeEventListener('afterprint', bitti); }
    window.addEventListener('afterprint', bitti);
    setTimeout(function () { try { window.print(); } catch (e) { bitti(); ui.bildir('Bu tarayıcı yazdırma penceresini açamadı.', { tur: 'uyari' }); } }, 80);
  }
  function onizle(sayfa, baslik, not) {
    ui.pencere({ baslik: baslik, genis: true, icerik: [not ? el('p', { class: 'ikincil' }, not) : null, el('div', { class: 'kg-onizleme', tabindex: '0', role: 'region', 'aria-label': 'Sayfa önizlemesi (yana kaydırılabilir)' }, sayfa)], eylemler: [{ ad: 'Kapat', tur: 'ikinci' }] });
  }
  KG.kopyalar = function (hb, adet) { var L = [], i; for (i = 0; i < adet; i++) L = L.concat(KG.sayfalar({ hb: hb, bos: true })); return L; };

  /* ════════ ekrandan işaretleme (karekod hedefi) ════════ */
  function anahtar(iso, i, b) { return iso + '|' + i + '|' + (b.ders || '') + '|' + b.dk; }
  function isaretli(iso, key) { var g = (V.al('gunler', {}) || {})[iso]; return !!g && (g.oturumlar || []).some(function (o) { return o && o.kagit === key; }); }
  var yazilamadi = false;
  function isaretle(iso, key, b, ac) {
    yazilamadi = false;
    return V.degistir('gunler', function (G) {
      var x = G[iso] || (G[iso] = { dk: 0, oturumlar: [] });
      if (!Array.isArray(x.oturumlar)) x.oturumlar = [];
      if (ac) {
        if (x.oturumlar.some(function (o) { return o && o.kagit === key; })) return;
        var top = x.oturumlar.reduce(function (a, o) { return a + (o && o.dk > 0 ? o.dk : 0); }, 0);
        if (top + b.dk > 1440) { yazilamadi = true; return; }
        x.oturumlar.push({ ders: b.ders || null, dk: b.dk, saat: null, kaynak: 'elle', kagit: key });
      } else x.oturumlar = x.oturumlar.filter(function (o) { return !(o && o.kagit === key); });
      x.dk = x.oturumlar.reduce(function (a, o) { return a + (o && o.dk > 0 ? o.dk : 0); }, 0);
      if (!x.oturumlar.length) delete G[iso];
    }, {});
  }
  function isaretEkrani(kap, hb) {
    var bugun = T.bugun(), G = KG.hafta(hb), top = 0, yapilan = 0;
    var govde = el('div', { class: 'yigin genis' });
    var ust = ui.kart(ui.baslik('tik', 'Kâğıttaki haftan'), el('p', { class: 'ikincil' }, T.trTarih(hb) + ' – ' + T.trTarih(T.ekle(hb, 6), { yil: true })),
      ui.neden('Kâğıtta yaptıklarına dokun; süren masaya yazılır.', 'İşareti kaldırırsan kayıt da silinir. Gelecek günler işaretlenemez.', { ad: 'Yanlış işaretlersem?' }));
    govde.appendChild(ust);
    G.forEach(function (d) {
      var gelecek = d.iso > bugun;
      var kart = ui.kart(d.ad + ' · ' + T.trTarih(d.iso));
      if (d.dis.length) kart.appendChild(el('div', { class: 'liste' }, d.dis.map(function (x) { return ui.satir({ simge: 'kisi', baslik: x.tur + (x.ders ? ' · ' + dersAd(x.ders) : ''), alt: x.saat + '–' + saatBit(x.saat, x.sure) + ' · çalışma süresine sayılmaz' }); })));
      if (!d.bloklar.length) kart.appendChild(el('p', { class: 'ikincil' }, d.dinlenme ? 'Dinlenme günü.' : 'Bu gün için planlı blok yok.'));
      d.bloklar.forEach(function (b, i) {
        var key = anahtar(d.iso, i, b), acik = isaretli(d.iso, key); top += b.dk; if (acik) yapilan += b.dk;
        kart.appendChild(el('div', { class: 'ayar-satir kg-isaret' }, el('div', el('span', dersAd(b.ders) + ' · ' + b.dk + ' dk'), el('small', acik ? 'Yaptım olarak yazıldı' : gelecek ? 'Henüz o gün gelmedi' : 'Kâğıtta yaptıysan işaretle')),
          ui.anahtar({ acik: acik, etiket: d.ad + ' ' + dersAd(b.ders) + ' ' + b.dk + ' dakika: kâğıtta yaptım', degisti: function (v) {
            if (gelecek && v) { ui.bildir('Gelecek günün bloğu işaretlenemez.'); CM.ekran.yenile(); return; }
            isaretle(d.iso, key, b, v).then(function () { ui.bildir(v ? (yazilamadi ? 'O gün 24 saati dolduğu için bu süre yazılamadı.' : dersAd(b.ders) + ' · ' + b.dk + ' dk çalışma sürene yazıldı.') : 'İşaret kaldırıldı; kayıt silindi.', yazilamadi ? { tur: 'uyari' } : undefined); CM.ekran.yenile(); });
          } })));
      });
      govde.appendChild(kart);
    });
    ust.appendChild(el('p', { class: 'rakam' }, el('b', 'Bu hafta kâğıtta işaretlenen: '), T.dkYaz(yapilan) + ' / ' + T.dkYaz(top)));
    govde.appendChild(el('div', ui.dugme('Kâğıt masa ekranına dön', { tur: 'ikinci', tikla: function () { CM.ekran.git('kagit'); } })));
    kap.appendChild(el('div', { class: 'tk-kap' }, govde));
  }

  /* ════════ ekran ════════ */
  function ciz(kap, param) {
    if (typeof param === 'string' && T.gecerli(param)) return isaretEkrani(kap, T.haftaBasi(param));
    var hb = hbBu(seciliHafta), G = KG.hafta(hb), top = 0, bloklu = 0;
    G.forEach(function (d) { d.bloklar.forEach(function (b) { top += b.dk; bloklu++; }); });
    var cip = ui.cipSecim({ etiket: 'Hangi hafta', secenekler: [[0, 'Bu hafta'], [1, 'Gelecek hafta']], secili: seciliHafta, degisti: function (v) { seciliHafta = +v || 0; CM.ekran.yenile(); } });
    var disVar = G.some(function (d) { return d.dis.length > 0; });
    var kisi = ui.kart(ui.baslik('liste', 'Haftalık planım, kâğıtta'),
      ui.neden('Tek A4 bas, kâğıtta işaretle, karekodla masaya yaz.', 'Siyah-beyaz, az mürekkep. Sayfadaki karekodu okutunca aynı haftayı telefonda tek dokunuşla işaretlersin. Dışarıdan derslerin de kâğıtta görünür (hoca adı basılmaz).', { ad: 'Kâğıtta ne var?' }),
      el('div', { class: 'yigin sik' }, cip),
      el('p', null, T.trTarih(hb) + ' – ' + T.trTarih(T.ekle(hb, 6), { yil: true }) + ' · ' + (bloklu ? bloklu + ' blok, ' + T.dkYaz(top) : 'planında blok yok') + (disVar ? ' · dışarıdan ders var' : '')),
      !bloklu ? ui.davet({ simge: 'takvim', metin: 'Planın boş. Boş da basabilirsin; günlere elle yazarsın.', eylem: CM.ekran.var('plan') ? { ad: 'Plana git', tikla: function () { CM.ekran.git('plan'); } } : null }) : null,
      el('div', { class: 'dugmeler' },
        ui.dugme('Yazdır / PDF kaydet', { tur: 'ana', simge: 'indir', tikla: function () { yazdir(KG.sayfalar({ hb: hb })); } }),
        ui.dugme('Önizle', { tur: 'ikinci', tikla: function () { onizle(KG.sayfalar({ hb: hb }), 'Kâğıt plan önizlemesi'); } }),
        ui.dugme('Telefonda işaretle', { tur: 'sade', simge: 'tik', tikla: function () { CM.ekran.git('kagit', hb); } })));
    var adetGirdi = ui.sayiAlani({ deger: kopyaSay, min: 1, max: 30, adim: 1, etiket: 'Kopya sayısı', birim: 'kopya', degisti: function (v) { kopyaSay = v; } });
    var ogr = ui.kart(ui.baslik('belge', 'Öğretmen için: boş çizelge'),
      ui.neden('Sınıfa dağıtmak için boş haftalık çizelge.', '1–30 kopya tek yazdırma işinde çıkar; yazdırma penceresinde “PDF olarak kaydet”i seçersen hepsi tek PDF olur. Öğrenci bilgisi içermez.', { ad: 'Nasıl basılır?' }),
      ui.alan('Kopya sayısı', adetGirdi),
      el('div', { class: 'dugmeler' },
        ui.dugme('Kopyaları yazdır / tek PDF', { tur: 'ana', simge: 'indir', tikla: function () { var n = Math.max(1, Math.min(30, adetGirdi.al())); kopyaSay = n; yazdir(KG.kopyalar(hb, n)); } }),
        ui.dugme('Önizle', { tur: 'ikinci', tikla: function () { onizle(KG.sayfalar({ hb: hb, bos: true }), 'Boş çizelge önizlemesi', 'Seçtiğin kopya sayısı kadar aynı sayfa basılır.'); } })));
    kap.appendChild(el('div', { class: 'tk-kap' }, el('div', { class: 'tk-iki' }, el('div', { class: 'yigin genis' }, kisi), el('div', { class: 'yigin genis' }, ogr))));
  }

  CM.ekran.kaydet({ kod: 'kagit', ad: 'Kâğıt masa', kisaAd: 'Kâğıt', simge: 'liste', sira: 59, grup: 'daha', bolum: 'Çalışma', ciz: ciz });
})();
