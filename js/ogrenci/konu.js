/* Kahyon Çalışma Masası · Konular ekranı — aktif sınavın konu ağacı, üç basamaklı durum, özel/gizli konular.
   Ayrıca takip kolunun ortak yardımcıları (CM.takip): norm, dersSecim, gecerliKonular, konuBasari, konuOzet.
   Durum: başlanmadı → çalışıldı (aralıklı tekrar başlar; tekrar.js) → pekişti (merdiven bitince ya da "zaten biliyorum"). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  var takip = CM.takip = CM.takip || {};

  var suzgec = 'hepsi';     // ders görünümünde durum süzgeci
  var odakKonu = null;      // çizimden sonra kaydırılıp odaklanacak konu
  var vurguKonu = null;     // başka ekrandan "konuya git" ile gelinen, vurgulanan konu
  var aramaMetni = '';
  var gecerliOnbellek = null, gecerliAlt = -1;
  var acikAlt = {};           // açık "Çalışma alt konuları" satırları (resmî başlık kimliği → true); yenilemede korunur

  /* ════════ ortak yardımcılar ════════ */
  /* Türkçe harfe duyarsız arama anahtarı. */
  function norm(s) {
    return String(s == null ? '' : s).toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's')
      .replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[âà]/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u').replace(/[’‘'`]/g, '').replace(/\s+/g, ' ').trim();
  }
  takip.norm = norm;
  function kisaOturum(ad) { return String(ad || '').split(' · ')[0].split(' – ')[0].trim(); }
  /* Derslerin oturuma göre grupları: [{ad, dersler:[…]}] (tek oturum ya da az ders varsa tek grup, ad:null). */
  function dersGruplari() {
    var dersler = S.dersler(), akt = S.aktif(), ot = akt ? akt.oturumlar : [];
    if (ot.length < 2 || dersler.length <= 8) return [{ ad: null, dersler: dersler }];
    var G = [], kalan = dersler.slice();
    ot.forEach(function (o) {
      var L = dersler.filter(function (d) { return d.oturum === o.kod; });
      if (L.length) { G.push({ ad: kisaOturum(o.ad), dersler: L }); kalan = kalan.filter(function (d) { return L.indexOf(d) < 0; }); }
    });
    if (kalan.length) G.push({ ad: 'Diğer', dersler: kalan });
    return G;
  }
  takip.dersGruplari = dersGruplari;
  /* Ders seçim kutusu: dersSecim({secili, bosAd, etiket, degisti}) → <select class="girdi"> (ders çoksa oturuma göre gruplu) */
  takip.dersSecim = function (s) {
    s = s || {};
    var sel = el('select', { class: 'girdi', 'aria-label': s.etiket || null }), var_ = false;
    function secenek(d) { if (d.kod === s.secili) var_ = true; return el('option', { value: d.kod }, d.ad); }
    if (s.bosAd) sel.appendChild(el('option', { value: '' }, s.bosAd));
    dersGruplari().forEach(function (g) {
      if (g.ad) sel.appendChild(el('optgroup', { label: g.ad }, g.dersler.map(secenek)));
      else g.dersler.forEach(function (d) { sel.appendChild(secenek(d)); });
    });
    if (s.secili && !var_) sel.appendChild(el('option', { value: s.secili }, S.dersAd(s.secili) || 'Önceki sınavından ders'));
    sel.value = s.secili || '';
    if (s.degisti) sel.addEventListener('change', function () { s.degisti(sel.value); });
    return sel;
  };
  /* Aktif derslerin görünen (gizlenmemiş) konuları: {id: {id, ad, ders, dersAd, unite, ozel}} */
  takip.gecerliKonular = function () {
    if (gecerliOnbellek && S.konuHazir && S.hazir && gecerliAlt === S.altSurum()) return gecerliOnbellek;
    var m = {};
    // AGS ÖABT alanı seçiliyken alt konu dosyası henüz inmediyse arkada iner (inmezse hiçbir şey değişmez); inince bir sonraki çizimde alt konular da geçerli sayılır.
    try { var pr = V.al('profil', {}) || {}; if (pr.program === 'ags' && pr.brans && !S.altHazir) S.altYukle(); } catch (e) { /* yok say */ }
    S.tumKonular().forEach(function (k) { m[k.id] = k; });
    S.altTum().forEach(function (k) { if (!m[k.id]) m[k.id] = k; });   // ÖABT çalışma alt konuları (inmediyse boş): işaretlenebilir, tekrar listesine girebilir
    if (S.konuHazir && S.hazir) { gecerliOnbellek = m; gecerliAlt = S.altSurum(); }
    return m;
  };
  if (V && V.dinle) V.dinle(function (ad) { if (ad === 'profil' || ad === 'ozelKonular' || ad === 'gizliKonular' || ad === '*') gecerliOnbellek = null; });

  /* Konu bazında test toplamları (son "gun" gün, varsayılan 30): {konuId: {d, y, b, n}} */
  takip.konuBasari = function (gun) {
    var bugun = T.bugun(), esik = T.ekle(bugun, -((gun || 30) - 1)), m = {};
    (V.al('testler', []) || []).forEach(function (t) {
      var iso = t ? String(t.tarih || '').slice(0, 10) : '';
      if (!t || !t.konu || iso < esik || iso > bugun) return;
      var x = m[t.konu] || (m[t.konu] = { d: 0, y: 0, b: 0, n: 0 });
      x.d += +t.d || 0; x.y += +t.y || 0; x.b += +t.b || 0; x.n = x.d + x.y + x.b;
    });
    return m;
  };

  /* Rozet kolu için konu ilerlemesi.
     → {toplam, baslanmadi, calisildi, pekisti, dersler:[{kod, ad, oturum, toplam, calisildi, pekisti}], son:{id, ad, ders, dersAd, tarih}|null} */
  takip.konuOzet = function () {
    var K = V.al('konular', {}) || {}, o = { toplam: 0, baslanmadi: 0, calisildi: 0, pekisti: 0, dersler: [], son: null };
    S.dersler().forEach(function (d) {
      var a = S.konuAgaci(d.kod), x = { kod: d.kod, ad: d.ad, oturum: d.oturum, toplam: 0, calisildi: 0, pekisti: 0 };
      if (a) a.uniteler.forEach(function (u) {
        u.konular.forEach(function (k) {
          var r = K[k.id], h = r ? +r.d || 0 : 0;
          x.toplam++;
          if (h === 1) x.calisildi++; else if (h >= 2) x.pekisti++;
          if (h > 0 && r.son && (!o.son || r.son > o.son.tarih)) o.son = { id: k.id, ad: k.ad, ders: d.kod, dersAd: d.ad, tarih: r.son };
        });
      });
      o.dersler.push(x); o.toplam += x.toplam; o.calisildi += x.calisildi; o.pekisti += x.pekisti;
    });
    o.baslanmadi = o.toplam - o.calisildi - o.pekisti;
    return o;
  };

  /* ════════ ekran ════════ */
  function yenile() { CM.ekran.yenile(); }
  function durumAd(h) { return h >= 2 ? 'Pekişti' : h === 1 ? 'Çalışıldı' : 'Başlanmadı'; }
  function halSimge(h) { return el('span', { class: 'tk-hal h' + h, 'aria-hidden': 'true' }, h >= 2 ? ui.simge('tik', { boyut: 16 }) : null); }
  function yuzde(x) { return '%' + Math.round(x.d / x.n * 100) + ' (' + x.n + ' soru)'; }
  function tekrarYazi(k, bugun) {
    if (!k || +k.d !== 1) return null;
    if (!k.sonraki) return 'sınavdan önce tekrar yok';
    return k.sonraki <= bugun ? 'tekrar zamanı geldi' : 'tekrar ' + T.goreli(k.sonraki);
  }

  /* ---------- konu penceresi ---------- */
  function konuPencere(konu, ders) {
    var bugun = T.bugun(), k = (V.al('konular', {}) || {})[konu.id], h = k ? Math.min(2, +k.d || 0) : 0, H = takip.hesap;
    var basari = takip.konuBasari()[konu.id], p;
    function yap(fn) { return function () { p.kapat(); takip.sonra(fn); }; }
    var bilgiler = [el('p', { class: 'sira' }, halSimge(h), el('b', durumAd(h)), k && k.el && h === 2 ? el('span', { class: 'ikincil' }, '· kendin işaretledin') : null)];
    if (h === 1) {
      var b = H.basamak(k);
      bilgiler.push(el('p', { class: 'ikincil' }, 'Kalıcılık basamağı: ' + H.SON + ' basamaktan ' + b + ' tanesi tamam. ' +
        (k.sonraki ? (k.sonraki <= bugun ? 'Tekrar zamanı geldi.' : 'Sıradaki tekrar: ' + T.trTarih(k.sonraki, { gun: true }) + '.') : 'Sınavdan önce başka tekrar günü yok.')));
    }
    if (h > 0 && k.son) bilgiler.push(el('p', { class: 'ikincil' }, 'Son çalışma: ' + T.trTarih(k.son, { yil: k.son.slice(0, 4) !== bugun.slice(0, 4) }) + ' (' + T.goreli(k.son) + ').'));
    bilgiler.push(el('p', { class: 'ikincil' }, basari ? 'Son 30 günde bu konuda ' + basari.n + ' soru: ' + basari.d + ' doğru, ' + basari.y + ' yanlış, ' + basari.b + ' boş → %' + Math.round(basari.d / basari.n * 100) + '.' : 'Son 30 günde bu konuda test kaydı yok.'));
    var D = [];
    function dugme(ad, s) { s.sinif = 'tam'; D.push(ui.dugme(ad, s)); }
    /* Konuya bağlı geçişler: video → test → tekrar (video yalnız bu konuya bağlanmış video varsa). */
    var vidSay = (V.al('videolar', []) || []).filter(function (x) { return x && x.konu === konu.id; }).length;
    if (vidSay && CM.ekran.var('video')) dugme('Videosu' + (vidSay > 1 ? ' (' + vidSay + ')' : ''), { tur: 'ikinci', simge: 'video', etiket: konu.ad + ': bu konunun videosu', tikla: yap(function () { CM.ekran.git('video', { konu: konu.id }); }) });
    if (h === 0 && takip.tekrarGir) dugme('Tekrara ekle', { tur: 'ikinci', simge: 'tekrar', etiket: konu.ad + ': tekrar listesine ekle', tikla: yap(function () { takip.tekrarGir(konu.id).then(function () { CM.ekran.yenile(); }); }) });
    else if (h === 1 && CM.ekran.var('tekrar')) dugme('Tekrarda', { tur: 'sade', simge: 'tik', etiket: konu.ad + ': tekrar listesinde, tekrar ekranını aç', tikla: yap(function () { CM.ekran.git('tekrar', konu.id); }) });
    if (h === 0) dugme('Çalıştım', { tur: 'ana', simge: 'tik', tikla: yap(function () { takip.calisildiYap(konu.id); }) });
    if (h === 1 && k.sonraki && k.sonraki <= bugun && CM.ekran.var('tekrar')) dugme('Tekrar et', { tur: 'ana', simge: 'tekrar', tikla: yap(function () { CM.ekran.git('tekrar', konu.id); }) });
    if (CM.ekran.var('test')) dugme('Test çöz', { tur: 'ikinci', simge: 'test', etiket: konu.ad + ': bu konudan test çöz ve kaydet', tikla: yap(function () { CM.ekran.git('test', { ders: ders, konu: konu.id }); }) });
    if (h < 2) dugme('Bu konuyu zaten biliyorum', { tur: 'ikinci', tikla: yap(function () { takip.pekistiYap(konu.id); }) });
    if (h === 2 && k.el) dugme('Pekişti işaretini geri al', { tur: 'ikinci', tikla: yap(function () { takip.pekistiGeriAl(konu.id); }) });
    if (h > 0) dugme('Başlanmadı olarak işaretle', { tur: 'sade', tikla: yap(function () { takip.baslanmadiYap(konu.id); }) });
    if (CM.disders) {
      var hv = CM.disders.hocayaVarMi('konu', konu.id);
      dugme(hv ? 'Hocaya soracaklarımdan çıkar' : 'Hocaya soracaklarıma ekle', { tur: 'sade', simge: 'kisi', tikla: yap(function () {
        CM.disders.hocayaIsaretle({ kaynak: 'konu', ref: konu.id, ders: ders, konu: konu.id, metin: konu.ad }).then(function (s) { ui.bildir(s === 'eklendi' ? 'Hocaya soracaklarına eklendi.' : 'Hocaya soracaklarından çıkarıldı.'); });
      }) });
    }
    if (konu.ozel) {
      dugme('Adını düzelt', { tur: 'sade', simge: 'kalem', tikla: yap(function () { ozelPencere(ders, konu); }) });
      dugme('Bu konuyu sil', { tur: 'sade', simge: 'cop', tikla: yap(function () { ozelSil(konu); }) });
    } else if (!konu.alt) dugme('Bu konuyu gizle', { tur: 'sade', tikla: yap(function () { gizle(konu); }) });
    if (h === 2 && !k.el) bilgiler.push(el('p', { class: 'ikincil' }, 'Tekrar aralığı 60 günü geçti; bu konu pekişti, tekrar listesinden çıktı.'));
    if (h < 2) bilgiler.push(el('p', { class: 'ikincil' }, 'Pekişti durumu tekrarlarla gelir. Konuyu biliyorsan doğrudan işaretle; geri alınabilir.'));
    p = ui.pencere({ baslik: konu.ad, icerik: [el('div', { class: 'yigin sik' }, bilgiler), el('div', { class: 'yigin sik' }, D)], eylemler: [{ ad: 'Kapat', tur: 'ikinci' }] });
  }

  /* ---------- gizle / özel konu ---------- */
  function gizle(konu) {
    V.degistir('gizliKonular', function (L) { if (L.indexOf(konu.id) < 0) L.push(konu.id); }, []).then(function () {
      ui.bildir(konu.ad + ' gizlendi. Dersin altındaki “Gizlenen konular”dan geri getirebilirsin.', { geriAl: function () { goster(konu.id, true); } });
      yenile();
    });
  }
  function goster(id, sessiz) {
    return V.degistir('gizliKonular', function (L) { var i = L.indexOf(id); if (i >= 0) L.splice(i, 1); }, []).then(function () {
      if (!sessiz) ui.bildir('Konu listeye geri geldi.');
      yenile();
    });
  }
  function ozelPencere(ders, konu) {
    var ad = ui.girdi({ en: 80, deger: konu ? konu.ad : '', yer: 'Konu adı' }), hata = el('p', { class: 'uyari-satir', role: 'alert' });
    ui.pencere({
      baslik: konu ? 'Konu adını düzelt' : 'Konu ekle',
      icerik: [el('p', { class: 'ikincil' }, (S.dersAd(ders) || 'Ders') + ' dersine, yalnız senin listende görünen bir konu.'), ui.alan('Konu adı', ad), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: konu ? 'Kaydet' : 'Ekle', tur: 'ana', tikla: function () {
        var v = ad.value.replace(/\s+/g, ' ').trim();
        if (!v) { hata.textContent = 'Konu adını yaz.'; ad.focus(); return false; }
        var a = S.konuAgaci(ders, { gizliDahil: true }), ayni = false;
        if (a) a.uniteler.forEach(function (u) { u.konular.forEach(function (x) { if (norm(x.ad) === norm(v) && (!konu || x.id !== konu.id)) ayni = true; }); });
        if (ayni) { hata.textContent = 'Bu derste aynı adlı bir konu zaten var.'; ad.focus(); return false; }
        var id = konu ? konu.id : 'ozel-' + V.kimlik();
        return V.degistir('ozelKonular', function (L) {
          var e = null; L.forEach(function (x) { if (x.id === id) e = x; });
          if (e) e.ad = v; else L.push({ id: id, ders: ders, ad: v });
        }, []).then(function () { odakKonu = id; ui.bildir(konu ? 'Konu adı düzeltildi.' : v + ' eklendi.'); yenile(); });
      } }]
    });
  }
  function ozelSil(konu) {
    var L0 = JSON.parse(JSON.stringify(V.al('ozelKonular', []) || [])), L1 = L0.filter(function (x) { return x.id !== konu.id; }), k0 = (V.al('konular', {}) || {})[konu.id];
    k0 = k0 ? JSON.parse(JSON.stringify(k0)) : null;
    V.degistir('ozelKonular', function (L) { for (var i = L.length - 1; i >= 0; i--) if (L[i].id === konu.id) L.splice(i, 1); }, [])
      .then(function () { return V.degistir('konular', function (K) { delete K[konu.id]; }, {}); })
      .then(function () {
        ui.bildir(konu.ad + ' silindi.', { geriAl: function () {
          V.farkiKoy('ozelKonular', L1, L0).then(function () { return k0 ? V.degistir('konular', function (K) { K[konu.id] = k0; }, {}) : null; }).then(yenile);
        } });
        yenile();
      });
  }

  /* ---------- ders görünümü ---------- */
  function konuSatir(konu, ders, K, basari, bugun, ek) {
    var k = K[konu.id], h = k ? Math.min(2, +k.d || 0) : 0, alt = [durumAd(h)];
    if (ek) alt.push(ek);
    if (h > 0 && k.son) alt.push('son ' + T.goreli(k.son));
    var ty = tekrarYazi(k, bugun); if (ty) alt.push(ty);
    if (basari[konu.id]) alt.push('testlerde ' + yuzde(basari[konu.id]));
    var zamani = h === 1 && k.sonraki && k.sonraki <= bugun;
    return el('div', { class: 'tk-konu-satir' + (vurguKonu === konu.id ? ' tk-vurgulu' : ''), data: { id: konu.id } },
      el('button', {
        type: 'button', class: 'tk-hal-dugme',
        'aria-label': konu.ad + ': ' + durumAd(h).toLocaleLowerCase('tr') + (h === 0 ? '. Çalıştım olarak işaretle' : '. Seçenekleri aç'),
        onclick: function () { odakKonu = konu.id; if (h === 0) takip.calisildiYap(konu.id); else konuPencere(konu, ders); }
      }, halSimge(h)),
      el('button', { type: 'button', class: 'tk-konu-govde', onclick: function () { odakKonu = konu.id; konuPencere(konu, ders); } },
        el('span', { class: 'satir-baslik' }, konu.ad),
        el('span', { class: 'satir-alt' }, alt.join(' · '))),
      zamani ? ui.rozet('Tekrar', 'sari') : null);
  }
  /* "Çalışma alt konuları": resmî başlığın altında açılır satır. Alt konular işaretlenebilir (aynı durumlar), ama ilerleme yüzdesine girmez. */
  function altBlok(konu, ders, K, basari, bugun) {
    var G = S.altGruplar(ders, konu.id);
    if (!G.length) return null;
    var say = 0, bitti = 0;
    G.forEach(function (g) { g.konular.forEach(function (x) { say++; if (K[x.id] && K[x.id].d > 0) bitti++; }); });
    var det = el('details', { class: 'tk-alt', open: !!acikAlt[konu.id] },
      el('summary', { class: 'tk-alt-ozet' },
        el('span', { class: 'tk-alt-yaz' }, el('span', 'Çalışma alt konuları')),
        el('span', { class: 'ikincil rakam' }, bitti + ' / ' + say), ui.simge('okasagi', { boyut: 18 })));
    det.addEventListener('toggle', function () { if (det.open) acikAlt[konu.id] = true; else delete acikAlt[konu.id]; });
    var ic = el('div', { class: 'tk-alt-ic' });
    G.forEach(function (g) {
      ic.appendChild(el('div', { class: 'tk-alt-grup' },
        el('div', { class: 'tk-alt-baslik' }, G.length > 1 && g.b ? el('b', g.b) : null, g.k === 'kilavuz' ? ui.rozet(g.etiket, 'mavi') : null),
        el('div', { class: 'liste' }, g.konular.map(function (x) { return konuSatir(x, ders, K, basari, bugun); }))));
    });
    det.appendChild(ic);
    return det;
  }
  function dersGorunum(ders, K, basari, bugun) {
    var d = S.dersler().filter(function (x) { return x.kod === ders; })[0], a = S.konuAgaci(ders);
    var kutu = el('div', { class: 'yigin genis tk-agac' });
    kutu.appendChild(el('div', { class: 'tk-geri' }, ui.dugme('Bütün dersler', { tur: 'sade', simge: 'oksol', tikla: function () { CM.ekran.git('konu'); } })));
    var toplam = 0, cal = 0, pek = 0;
    if (a) a.uniteler.forEach(function (u) { u.konular.forEach(function (x) { toplam++; var h = K[x.id] ? +K[x.id].d || 0 : 0; if (h === 1) cal++; else if (h >= 2) pek++; }); });
    var bas = el('section', { class: 'kart' },
      el('div', { class: 'kart-ust' }, el('h2', { class: 'kart-baslik' }, d ? d.ad : (S.dersAd(ders) || 'Ders')), toplam ? ui.rozet((cal + pek) + ' / ' + toplam, cal + pek === toplam ? 'iyi' : null) : null));
    if (toplam) {
      bas.appendChild(ui.cubuk((cal + pek) / toplam, { etiket: 'İlerleme: ' + toplam + ' konudan ' + (cal + pek) + ' tanesi çalışıldı' }));
      bas.appendChild(el('p', { class: 'ikincil' }, (toplam - cal - pek) + ' başlanmadı · ' + cal + ' çalışıldı · ' + pek + ' pekişti'));
    }
    var altVar = S.altTum().some(function (x) { return x.ders === ders; });   // ÖABT çalışma alt konuları indi mi
    if (a && (a.kaynak || a.kaynakNotu)) bas.appendChild(el('p', { class: 'ikincil tk-kaynak' }, el('b', 'Kaynak: '),
      altVar ? [a.kaynak, 'Başlıklar ve yüzdeler kılavuzdaki ÖABT tablosundandır'].filter(Boolean).join('. ') : [a.kaynak, a.kaynakNotu].filter(Boolean).join('. ')));
    if (altVar) bas.appendChild(el('p', { class: 'ikincil tk-alt-not' }, 'Alt konuları hazırlık için biz ekledik; resmî liste ana başlıklardır.'));
    if (!a || !toplam) bas.appendChild(ui.kutu('ipucu', 'Bu derste hazır konu listesi yok', 'Kendi konularını ekleyip aynı şekilde takip edebilirsin.'));
    else if (toplam <= 10) bas.appendChild(ui.kutu('resmi', 'Kılavuzda ' + toplam + ' ana başlık var', altVar ? 'Her başlığın altında çalışma alt konularını bulursun.' : 'Alt konularını “Konu ekle” ile listene katabilirsin.'));
    bas.appendChild(el('div', { class: 'dugmeler' },
      ui.dugme('Konu ekle', { tur: 'ikinci', simge: 'arti', tikla: function () { ozelPencere(ders, null); } }),
      CM.ekran.var('test') ? ui.dugme('Test kaydı gir', { tur: 'sade', simge: 'test', tikla: function () { CM.ekran.git('test', { ders: ders }); } }) : null));
    kutu.appendChild(bas);
    if (!a || !toplam) return kutu;

    if (toplam > 8) kutu.appendChild(ui.cipSecim({
      etiket: 'Duruma göre süz', secili: suzgec,
      secenekler: [['hepsi', 'Hepsi'], ['0', 'Başlanmadı'], ['1', 'Çalışıldı'], ['2', 'Pekişti']],
      degisti: function (v) { suzgec = v; yenile(); var c = document.querySelector('#ekranKap .tk-agac .cip[aria-pressed="true"]'); if (c) { try { c.focus({ preventScroll: true }); } catch (e) { /* yok say */ } } }
    }));
    var gorunen = 0, sz = toplam > 8 ? suzgec : 'hepsi';
    // Odak/vurgu bir alt konuya gidiyorsa onun satırı açık gelir; ÖABT dersinde alt konu dosyası gerektiğinde iner (inmezse ekran eskisi gibi kalır).
    [odakKonu, vurguKonu].forEach(function (id) { var ak = id ? S.altKonu(id) : null; if (ak && ak.ders === ders) acikAlt[ak.ana] = true; });
    if (/^oabt-/.test(ders) && !S.altHazir) S.altYukle().then(function (ok) { if (ok && CM.ekran.aktif && CM.ekran.aktif() === 'konu') yenile(); });
    a.uniteler.forEach(function (u) {
      var L = u.konular.filter(function (x) { var h = K[x.id] ? Math.min(2, +K[x.id].d || 0) : 0; return sz === 'hepsi' || String(h) === sz; });
      if (!L.length) return;
      gorunen += L.length;
      var bitti = u.konular.filter(function (x) { return K[x.id] && K[x.id].d > 0; }).length;
      kutu.appendChild(el('section', { class: 'kart tk-unite' },
        el('div', { class: 'kart-ust' }, el('h3', u.ad),
          el('span', { class: 'sira' }, u.konuKaynagi === 'yaygin' ? ui.rozet('yaygın sınıflandırma') : null, el('span', { class: 'ikincil rakam' }, bitti + ' / ' + u.konular.length))),
        el('div', { class: 'liste' }, L.map(function (x) {
          var a = altBlok(x, ders, K, basari, bugun);
          if (!a) return konuSatir(x, ders, K, basari, bugun);
          return el('div', { class: 'tk-konu-blok' }, konuSatir(x, ders, K, basari, bugun, x.yuzde != null ? 'sınavda yaklaşık %' + x.yuzde : null), a);
        }))));
    });
    if (!gorunen) kutu.appendChild(el('p', { class: 'ikincil' }, 'Bu süzgece uyan konu yok.'));
    // gizlenenler
    var tam = S.konuAgaci(ders, { gizliDahil: true }), gizli = V.al('gizliKonular', []) || [], G = [];
    if (tam) tam.uniteler.forEach(function (u) { u.konular.forEach(function (x) { if (gizli.indexOf(x.id) >= 0) G.push(x); }); });
    if (G.length) kutu.appendChild(ui.akordeon('Gizlenen konular (' + G.length + ')', el('div', { class: 'liste' }, G.map(function (x) {
      return el('div', { class: 'satir' }, el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, x.ad)),
        ui.dugme('Geri getir', { tur: 'sade', etiket: x.ad + ': listeye geri getir', tikla: function () { goster(x.id); } }));
    }))));
    return kutu;
  }

  /* ---------- ders listesi (genel ilerleme) ---------- */
  function dersListe(ozet, secili, kutu) {
    ui.bosalt(kutu);
    var q = norm(aramaMetni), m = {};
    ozet.dersler.forEach(function (x) { m[x.kod] = x; });
    function satir(x) {
      var bitti = x.calisildi + x.pekisti;
      return el('button', { type: 'button', class: 'tk-ders', 'aria-current': x.kod === secili ? 'true' : null, onclick: function () { suzgec = 'hepsi'; CM.ekran.git('konu', x.kod); } },
        el('span', { class: 'tk-ders-ust' }, el('span', { class: 'satir-baslik' }, x.ad), el('span', { class: 'ikincil rakam' }, x.toplam ? bitti + ' / ' + x.toplam : 'liste yok')),
        ui.cubuk(x.toplam ? bitti / x.toplam : 0, { etiket: x.ad + ' ilerlemesi' }));
    }
    if (q.length >= 2) {
      var D = ozet.dersler.filter(function (x) { return norm(x.ad).indexOf(q) >= 0; }), G = takip.gecerliKonular();
      var KL = Object.keys(G).map(function (id) { return G[id]; }).filter(function (k) { return norm(k.ad).indexOf(q) >= 0; });
      if (!D.length && !KL.length) { kutu.appendChild(el('p', { class: 'ikincil' }, 'Bu aramaya uyan ders ya da konu yok.')); return; }
      if (D.length) kutu.appendChild(el('div', { class: 'tk-ders-liste' }, D.map(satir)));
      if (KL.length) {
        kutu.appendChild(el('h3', 'Konular'));
        kutu.appendChild(el('div', { class: 'liste' }, KL.slice(0, 20).map(function (k) {
          return ui.satir({ baslik: k.ad, alt: k.dersAd + ' · ' + k.unite, tikla: function () { suzgec = 'hepsi'; odakKonu = k.id; CM.ekran.git('konu', k.ders); } });
        })));
        if (KL.length > 20) kutu.appendChild(el('p', { class: 'ikincil' }, (KL.length - 20) + ' sonuç daha var; aramayı biraz daralt.'));
      }
      return;
    }
    takip.dersGruplari().forEach(function (g) {
      if (g.ad) kutu.appendChild(el('h3', { class: 'tk-grup' }, g.ad));
      kutu.appendChild(el('div', { class: 'tk-ders-liste' }, g.dersler.map(function (d) { return satir(m[d.kod]); })));
    });
  }

  /* Ücretsiz resmî kaynaklar: yalnız bağlantı. Masa MEBİ'ye bağlanmaz, oradan veri almaz; bağlantılar yeni sekmede açılır.
     MEBİ ve MEB ana sayfaları ile ÖSYM/MEB çıkmış soru sayfaları 12.12.2026'da kontrol edildi (çıkmış soru adresi veri/sinavlar.json "kaynaklar.cikmisSorular"). */
  function resmiKaynakKart() {
    var pr = (V.al('profil', {}) || {}).program || '', P = null, L = [];
    try { P = pr ? S.program(pr) : null; } catch (e) { P = null; }
    var cik = P && P.kaynaklar && typeof P.kaynaklar.cikmisSorular === 'string' && /^https:\/\//.test(P.kaynaklar.cikmisSorular) ? P.kaynaklar.cikmisSorular : null;
    if (pr === 'lgs' || pr === 'yks' || pr === 'msu') L.push({ ad: 'MEBİ (MEB’in ücretsiz platformu)', adres: 'https://mebi.eba.gov.tr/', not: 'Ders ve konu çalışması için Millî Eğitim Bakanlığı’nın kendi sitesi.' });
    if (cik) L.push({ ad: (pr === 'lgs' ? 'MEB' : 'ÖSYM') + ' · çıkmış sorular ve cevap anahtarları', adres: cik, not: 'Geçmiş sınav soruları kurumun kendi sayfasında yayımlanır.' });
    if (!L.length && pr) L.push({ ad: 'ÖSYM ana sayfası', adres: 'https://www.osym.gov.tr/', not: 'Resmî duyurular ve sınav soruları.' });
    if (pr === 'lgs' || pr === 'ags') L.push({ ad: 'Millî Eğitim Bakanlığı', adres: 'https://www.meb.gov.tr/', not: 'Resmî duyurular.' });
    if (!L.length) return null;
    return el('section', { class: 'kart sakin', 'aria-label': 'Ücretsiz resmî kaynak' },
      ui.kutu('resmi', 'Ücretsiz resmî kaynak', el('ul', { class: 'yigin sik' }, L.map(function (x) {
        return el('li', el('a', { href: x.adres, target: '_blank', rel: 'noopener noreferrer' }, x.ad, el('span', { class: 'gizli' }, ' (yeni sekmede açılır)')), el('span', { class: 'ikincil' }, ' · ' + x.not));
      })), { neden: 'Bağlantılar sen tıklayınca kurumun kendi sitesini açar. Masa oraya bilgi göndermez, oradan bilgi almaz.' }));
  }

  function ciz(kap, param) {
    var bugun = T.bugun();
    if (!S.aktif()) {
      kap.appendChild(ui.bos({ simge: 'kitap', baslik: 'Önce sınavını seç', metin: 'Sınavını seçtiğinde o sınavın konuları burada ders ders listelenir.', eylem: CM.ekran.var('ayarlar') ? { ad: 'Sınavını seç', tikla: function () { CM.ekran.git('ayarlar', 'profil'); } } : null }));
      return;
    }
    if (!S.konuHazir) {
      kap.appendChild(ui.bos({ simge: 'uyari', baslik: 'Konu listesi yüklenemedi', metin: 'Bağlantını denetleyip yeniden dene. Kayıtların yerinde duruyor.', eylem: { ad: 'Yeniden dene', tikla: function () { S.yenidenYukle().then(yenile); } } }));
      return;
    }
    var dersler = S.dersler(), K = V.al('konular', {}) || {}, ozet = takip.konuOzet(), basari = takip.konuBasari();
    var secili = typeof param === 'string' && dersler.some(function (d) { return d.kod === param; }) ? param : null;
    /* Başka ekrandan konu kimliğiyle gelinirse: o dersin konu listesi açılır, konu vurgulanır ve görünür yere kaydırılır. */
    vurguKonu = null;
    if (!secili && typeof param === 'string' && param) {
      var kk = null; try { kk = S.konu(param); } catch (e) { kk = null; }
      if (kk && kk.ders && dersler.some(function (d) { return d.kod === kk.ders; })) { secili = kk.ders; vurguKonu = param; odakKonu = param; suzgec = 'hepsi'; }
    }
    var varsayilan = secili || (ozet.son ? ozet.son.ders : (dersler[0] && dersler[0].kod));
    var kok = el('div', { class: 'tk-konu' + (secili ? ' tk-secili' : '') }), sol = el('div', { class: 'yigin genis tk-konu-sol' });

    /* en son nerede kaldım */
    if (ozet.son) {
      var a = S.konuAgaci(ozet.son.ders), sirali = [], siradaki = null, i;
      if (a) a.uniteler.forEach(function (u) { u.konular.forEach(function (x) { sirali.push(x); }); });
      var yer = -1; for (i = 0; i < sirali.length; i++) if (sirali[i].id === ozet.son.id) yer = i;
      for (i = yer + 1; i < sirali.length && !siradaki; i++) if (!K[sirali[i].id] || !(K[sirali[i].id].d > 0)) siradaki = sirali[i];
      for (i = 0; i < yer && !siradaki; i++) if (!K[sirali[i].id] || !(K[sirali[i].id].d > 0)) siradaki = sirali[i];
      sol.appendChild(el('section', { class: 'kart vurgu', 'aria-label': 'En son nerede kaldın' },
        el('span', { class: 'etiket' }, 'En son nerede kaldın'),
        el('p', el('b', ozet.son.dersAd + ' · ' + ozet.son.ad), el('span', { class: 'ikincil' }, ' (' + T.goreli(ozet.son.tarih) + ')')),
        siradaki ? el('p', 'Sıradaki konu: ', el('b', siradaki.ad)) : el('p', { class: 'ikincil' }, 'Bu dersin bütün konularına başladın.'),
        el('div', ui.dugme(siradaki ? 'Devam et' : 'Derse git', { tur: 'ana', simge: 'oksag', tikla: function () { suzgec = 'hepsi'; odakKonu = (siradaki || ozet.son).id; CM.ekran.git('konu', ozet.son.ders); } }))));
    } else {
      sol.appendChild(ui.kutu('ipucu', 'Bitirdiğin konunun halkasına dokun', 'Tekrar günlerini masa hatırlatır.', { neden: 'Aralıklı tekrar unutmayı azaltır; tekrar aralığı 60 günü geçince konu pekişir ve tekrar listesinden çıkar.' }));
    }

    /* genel ilerleme + ders listesi */
    var bitti = ozet.calisildi + ozet.pekisti, listeKutu = el('div', { class: 'yigin' });
    var arama = ui.girdi({ tur: 'search', deger: aramaMetni, yer: 'Ders ya da konu ara', 'aria-label': 'Ders ya da konu ara', autocomplete: 'off' });
    arama.addEventListener('input', function () { aramaMetni = arama.value; dersListe(ozet, secili || varsayilan, listeKutu); });
    sol.appendChild(el('section', { class: 'kart', 'aria-label': 'Genel ilerleme' },
      el('div', { class: 'kart-ust' }, ui.baslik('grafik', 'Genel ilerleme'), ui.rozet(bitti + ' / ' + ozet.toplam + ' konu')),
      ui.cubuk(ozet.toplam ? bitti / ozet.toplam : 0, { etiket: 'Genel ilerleme: ' + ozet.toplam + ' konudan ' + bitti + ' tanesi çalışıldı' }),
      el('p', { class: 'ikincil' }, ozet.baslanmadi + ' başlanmadı · ' + ozet.calisildi + ' çalışıldı · ' + ozet.pekisti + ' pekişti'),
      dersler.length > 8 || ozet.toplam > 60 ? arama : null,
      listeKutu));
    dersListe(ozet, secili || varsayilan, listeKutu);
    /* Sağdaki uzun konu listesinin işaretleri ne anlatır (13.12: sol sütunun altı boş kalmasın, bilgi tamamlansın). */
    sol.appendChild(el('section', { class: 'kart', 'aria-label': 'İşaretler ne anlatır' },
      ui.baslik('bilgi', 'İşaretler ne anlatır?'),
      el('ul', { class: 'madde-liste' },
        el('li', ui.simge('eksi', { boyut: 20 }), el('span', el('b', 'Başlanmadı: '), 'henüz çalışmadığın konu.')),
        el('li', ui.simge('tekrar', { boyut: 20 }), el('span', el('b', 'Çalışıldı: '), 'tekrar günleri başlar; zamanı gelince Bugün ekranında görünür.')),
        el('li', ui.simge('yildiz', { boyut: 20 }), el('span', el('b', 'Pekişti: '), 'tekrarlarını bitirdin; listeden çıkar.')))));
    kok.appendChild(sol);
    if (varsayilan) kok.appendChild(el('div', { class: 'tk-konu-sag' }, dersGorunum(varsayilan, K, basari, bugun)));
    kap.appendChild(el('div', { class: 'tk-kap' }, kok));
    var rk = resmiKaynakKart(); if (rk) kap.appendChild(rk);

    if (odakKonu) {
      var hedef = odakKonu; odakKonu = null;
      setTimeout(function () {
        var o = null;
        [].forEach.call(kap.querySelectorAll('.tk-konu-satir'), function (x) { if (x.getAttribute('data-id') === hedef) o = x; });
        if (!o) return;
        var r = o.getBoundingClientRect();
        if (r.top < 80 || r.bottom > window.innerHeight - 80) { try { o.scrollIntoView({ block: 'center' }); } catch (e) { /* yok say */ } }
        var b = o.querySelector('.tk-hal-dugme'); if (b && !ui.pencereAcik()) { try { b.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      }, 0);
    }
  }

  CM.ekran.kaydet({ kod: 'konu', ad: 'Konular', simge: 'kitap', sira: 20, grup: 'ana', ciz: ciz });
})();
