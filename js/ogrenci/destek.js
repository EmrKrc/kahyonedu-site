/* Kahyon Çalışma Masası · "Zor günler için" ekranı ve Bugün ekranına küçük ekler.
   Erteleme (yalnız 5 dakika), zor gün (5 dk · hafif gün · dinlenme), neden başladım (öğrencinin kendi cümlesi),
   gün sonu notu, birlikte çalışma daveti (düz metin), mola ve uyku notları, "biriyle konuşmak".
   Koleksiyonlar:
     destek = {neden:'', nedenSoruldu:'ISO', hafifGunler:['ISO'], zorNot:{'ISO':'metin'},
               besDk:[{ilk: ms, tarih:'ISO', ders, sonuc:'devam|yeter'|null}], planSinir:{gün:dk} (plan.js)}
     haller = {'ISO': {h:1-5, not:''}}
   Buradaki hiçbir şey paylaşım özetine girmez. Sahte sayı, hazır motivasyon cümlesi yoktur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  var ADRES = 'kahyon.com.tr/calisma';
  var HAL = [null, 'Çok zor', 'Zor', 'Orta', 'İyi', 'Çok iyi'];
  var D0 = { neden: '', hafifGunler: [], zorNot: {}, besDk: [] };

  function profil() { return V.al('profil', {}) || {}; }
  function destek() { return V.al('destek', {}) || {}; }
  function haller() { return V.al('haller', {}) || {}; }
  function degistir(fn) { return V.degistir('destek', function (d) { fn(d); }, JSON.parse(JSON.stringify(D0))); }
  function bes(x) { return Math.max(5, Math.round(x / 5) * 5); }
  function hedefDk() { var h = profil().gunlukHedefDk; return h >= 15 ? h : 120; }
  function gencMi() { var p = profil(); return p.on8Alti === true || (p.on8Alti !== false && (p.program === 'lgs' || p.program === 'yks' || p.program === 'msu')); }   // "18 yaşından küçük değilim" diyen mezuna okul/rehber öğretmen dili kullanılmaz
  function yenile() { CM.ekran.yenile(); }
  function nedenAl() { return String(destek().neden || '').trim(); }
  function nedenKutu(baslik) {
    var n = nedenAl(); if (!n) return null;
    return el('blockquote', { class: 'gd-neden' }, el('span', { class: 'ikincil' }, baslik || 'Başlarken kendin yazmıştın:'), el('p', '“' + n + '”'));
  }

  /* ---------- hafif gün ---------- */
  function hafifMi(iso) { return (destek().hafifGunler || []).indexOf(iso || T.bugun()) >= 0; }
  function hafifHedef(asil) { return Math.max(15, bes((asil || hedefDk()) / 2)); }
  function hafifYap(yap) {
    var bugun = T.bugun();
    return degistir(function (d) {
      if (!Array.isArray(d.hafifGunler)) d.hafifGunler = [];
      var i = d.hafifGunler.indexOf(bugun);
      if (yap && i < 0) d.hafifGunler.push(bugun); if (!yap && i >= 0) d.hafifGunler.splice(i, 1);
      if (d.hafifGunler.length > 200) d.hafifGunler.splice(0, d.hafifGunler.length - 200);
    });
  }
  function dinlenmeYap() {
    var bugun = T.bugun();
    return V.degistir('dinlenme', function (d) {
      if (!Array.isArray(d.tarihler)) d.tarihler = [];
      if (d.tarihler.indexOf(bugun) < 0) d.tarihler.push(bugun);
      d.tarihler.sort();
    }, { haftaGunleri: [], tarihler: [], veliOnerileri: [] });
  }

  /* ---------- zor gün ---------- */
  function zorNotSor(mesaj) {
    var bugun = T.bugun(), g = ui.girdi({ en: 140, deger: (destek().zorNot || {})[bugun] || '' });
    ui.pencere({
      baslik: mesaj,
      icerik: [ui.alan('Bugün ne zorladı? (isteğe bağlı)', g, { ipucu: 'Tek satır yeter. Yalnız bu cihazda durur; kimseyle paylaşılmaz.' })],
      eylemler: [{ ad: 'Geç', tur: 'ikinci' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
        var m = g.value.trim();
        return degistir(function (d) {
          if (!d.zorNot || typeof d.zorNot !== 'object') d.zorNot = {};
          if (m) d.zorNot[bugun] = m; else delete d.zorNot[bugun];
        }).then(function () { if (m) ui.bildir('Notun kaydedildi.'); if (CM.ekran.aktif() === 'destek') yenile(); });
      } }]
    }).bitti.then(function () { yenile(); });
  }
  /* o: {besBasla: fn, dinlenme: fn} (Bugün ekranı verir; yoksa burada karşılanır) */
  function zorGun(o) {
    o = o || {};
    var bugun = T.bugun(), p, asil = hedefDk(), hafif = hafifMi(bugun), din = S.dinlenmeMi(bugun), sayacVar = !!V.al('sayac');
    function secenek(baslik, alt, tikla) {
      return el('button', { type: 'button', class: 'secenek', onclick: tikla }, el('span', { class: 'secenek-govde' }, el('b', baslik), el('small', alt)));
    }
    function besBasla() {
      p.kapat();
      if (o.besBasla) return o.besBasla();
      if (CM.bugun && CM.bugun.besBasla) { CM.ekran.git('bugun'); CM.bugun.besBasla(); }
    }
    var L = [];
    if (!sayacVar && !din) L.push(secenek('Yalnız 5 dakika başla', 'Beş dakika sonra bırakmak serbest. Başlamak çoğu zaman işin en zor kısmıdır.', besBasla));
    if (!din) L.push(hafif
      ? secenek('Hafif günü geri al', 'Bugünkü hedefin yeniden ' + T.dkYaz(asil) + ' olur.', function () { p.kapat(); hafifYap(false).then(function () { ui.bildir('Bugün yeniden olağan gün.'); yenile(); }); })
      : secenek('Hafif gün', 'Bugünkü hedefin bugünlük yarıya iner: ' + T.dkYaz(asil) + ' yerine ' + T.dkYaz(hafifHedef(asil)) + '. Çalıştığın gün yine sayılır.', function () {
        p.kapat(); hafifYap(true).then(function () { zorNotSor('Bugün hafif gün'); });
      }));
    if (!din) L.push(secenek('Bugünü dinlenme günü yap', 'Bugün ders önerilmez, hedef beklenmez. Haftalık düzenin bozulmaz.', function () {
      p.kapat();
      (o.dinlenme ? Promise.resolve(o.dinlenme()) : dinlenmeYap()).then(function () { zorNotSor('Bugün dinlenme günü'); });
    }));
    p = ui.pencere({
      baslik: 'Bugün zor geçiyor',
      icerik: [
        el('p', din ? 'Bugün zaten dinlenme günün. Yapman gereken bir şey yok.' : 'Olur böyle günler. Üç yol var; hangisini seçersen seç, yarın masan yerinde.'),
        nedenKutu(),
        L.length ? el('div', { class: 'secenekler', role: 'group', 'aria-label': 'Bugün için seçenekler' }, L) : null,
        el('p', { class: 'ikincil' }, 'Zorluk günlerce sürüyorsa ', el('a', { href: '#/destek', onclick: function () { p.kapat(); } }, 'Zor günler için'), ' sayfasındaki “Biriyle konuşmak” bölümüne bak.')],
      eylemler: [{ ad: 'Kapat', tur: 'ikinci' }]
    });
  }

  /* ---------- Bugün: ders kartının altındaki küçük bağlantılar ---------- */
  function bugunAlt(o) {
    return el('div', { class: 'gd-alt-baglar' },
      el('button', { type: 'button', class: 'dugme sade kucuk', onclick: function () { zorGun(o); } }, 'Bugün zor geçiyor'),
      CM.ekran.var('plan') ? el('button', { type: 'button', class: 'dugme sade kucuk', onclick: function () { CM.ekran.git('plan'); } }, 'Haftalık planım') : null);
  }

  /* ---------- Bugün: 5 dakikalık sayaç ---------- */
  function besKayit(s, sonuc) {
    return degistir(function (d) {
      if (!Array.isArray(d.besDk)) d.besDk = [];
      var k = null; d.besDk.forEach(function (x) { if (x && x.ilk === s.ilk) k = x; });
      if (!k) { k = { ilk: s.ilk, tarih: T.iso(new Date(s.ilk)), ders: s.ders || null, sonuc: null }; d.besDk.push(k); }
      if (sonuc) k.sonuc = sonuc;
      if (d.besDk.length > 60) d.besDk.splice(0, d.besDk.length - 60);
    });
  }
  /* kart: Bugün'ün sayaç kartı · s: sayaç kaydı · araclar: {bitir(), devam()} */
  function besSayac(kart, s, araclar) {
    var etiket = kart.querySelector('.etiket'), dugmeler = kart.querySelector('.dugmeler');
    if (etiket) etiket.textContent = s.t0 ? 'Yalnız 5 dakika' : 'Yalnız 5 dakika · duraklatıldı';
    if (!(destek().besDk || []).some(function (x) { return x && x.ilk === s.ilk; })) besKayit(s, null);
    var bolge = el('div', { class: 'gd-bes yigin', hidden: true, role: 'status', 'aria-live': 'polite' },
      el('p', el('b', 'Beş dakika doldu.'), ' Başladın; gerisi sana kalmış. İkisi de olur.'),
      el('div', { class: 'dugmeler' },
        el('button', { type: 'button', class: 'dugme ana', onclick: function () { besKayit(s, 'devam').then(function () { ui.bildir('Devam. Bitirdiğinde süren kaydedilir.'); araclar.devam(); }); } }, 'Devam et'),
        el('button', { type: 'button', class: 'dugme ikinci', onclick: function () { besKayit(s, 'yeter').then(function () { araclar.bitir(); ui.bildir('Bugünlük yeter. Beş dakikan kayda geçti.'); }); } }, 'Bugünlük yeter')));
    if (dugmeler) kart.insertBefore(bolge, dugmeler); else kart.appendChild(bolge);
    var z = null;
    function bak() {
      if (z && !kart.isConnected) { clearInterval(z); z = null; return; }
      var ms = (s.gecen || 0) + (s.t0 ? Math.max(0, Date.now() - s.t0) : 0);
      if (ms >= (s.hedefDk || 5) * 60000 && bolge.hidden) {
        bolge.hidden = false;
        if (dugmeler) dugmeler.hidden = true;
        if (z) { clearInterval(z); z = null; }
      }
    }
    bak();
    if (bolge.hidden && s.t0) z = setInterval(bak, 1000);
  }

  /* ---------- gün sonu notu ---------- */
  function halKaydet(iso, h, not) {
    return V.degistir('haller', function (H) {
      var k = H[iso] || (H[iso] = { h: h, not: '' });
      if (h) k.h = h; if (not != null) k.not = not;
    }, {});
  }
  function halSil(iso) { return V.degistir('haller', function (H) { delete H[iso]; }, {}); }
  function halGirisi(iso, sonra) {
    var k = haller()[iso] || null;
    var cipler = el('div', { class: 'cipler gd-hal-cipler', role: 'group', 'aria-label': 'Bugün nasıldı' }, [1, 2, 3, 4, 5].map(function (h) {
      return el('button', { type: 'button', class: 'cip', 'aria-pressed': k && k.h === h ? 'true' : 'false', onclick: function () {
        halKaydet(iso, h, null).then(function () { sonra('.gd-hal-not'); });
      } }, HAL[h]);
    }));
    var kok = el('div', { class: 'yigin' }, cipler);
    if (k) {
      var not = el('input', { type: 'text', class: 'girdi gd-hal-not', maxlength: 140, value: k.not || '', placeholder: 'Tek satır not (isteğe bağlı)', 'aria-label': 'Bugün için tek satır not' });
      function yaz() { var m = not.value.trim(); if (m === (k.not || '')) return Promise.resolve(false); return halKaydet(iso, null, m).then(function () { k.not = m; return true; }); }
      not.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); yaz().then(function (d) { if (d) ui.bildir('Notun kaydedildi.'); }); } });
      kok.appendChild(el('div', { class: 'sira' }, el('div', { class: 'esnek' }, not),
        ui.dugme('Notu kaydet', { tur: 'ikinci', tikla: function () { yaz().then(function () { ui.bildir('Notun kaydedildi.'); }); } }),
        ui.dugme('Sil', { tur: 'sade', etiket: 'Bugünün notunu sil', tikla: function () {
          var yedek = JSON.parse(JSON.stringify(k));
          halSil(iso).then(function () { ui.bildir('Bugünün notu silindi.', { geriAl: function () { V.degistir('haller', function (H) { H[iso] = yedek; }, {}).then(function () { sonra(); }); } }); sonra(); });
        } })));
    }
    return kok;
  }
  function halKart() {
    var bugun = T.bugun(), k = haller()[bugun];
    if (!k && !(S.gunDk(bugun) > 0 && new Date().getHours() >= 17)) return null;
    return el('section', { class: 'kart dar gd-hal', 'aria-label': 'Bugün nasıldı' },
      el('h2', { class: 'kart-baslik' }, 'Bugün nasıldı?'),
      halGirisi(bugun, function (odak) { yenile(); if (odak) { var o = document.querySelector('#ekranKap ' + odak); if (o) { try { o.focus({ preventScroll: true }); } catch (e) { /* yok say */ } } } }),
      el('p', { class: 'ikincil' }, 'On saniye sürer, isteğe bağlıdır. Yalnız sen görürsün; paylaşım özetine girmez.'));
  }

  /* ---------- neden başladım ---------- */
  function nedenFormu(sonra, ilk) {
    var g = ui.girdi({ en: 160, deger: nedenAl(), 'aria-label': 'Neden başladın' });
    return el('div', { class: 'yigin' },
      g,
      el('div', { class: 'dugmeler' },
        ui.dugme('Kaydet', { tur: 'ana', tikla: function () {
          var m = g.value.trim();
          if (!m && ilk) { g.focus(); return; }
          degistir(function (d) { d.neden = m; d.nedenSoruldu = d.nedenSoruldu || T.bugun(); }).then(function () { ui.bildir(m ? 'Cümlen kaydedildi. Zor bir günde sana bunu gösteririm.' : 'Cümlen silindi.'); sonra(); });
        } }),
        ilk ? ui.dugme('Şimdi değil', { tur: 'sade', tikla: function () { degistir(function (d) { d.nedenSoruldu = T.bugun(); }).then(sonra); } }) : null));
  }
  function nedenKart() {
    var p = profil(), d = destek();
    if (!p.kurulum || nedenAl() || d.nedenSoruldu) return null;
    var kur = String(p.kurulum).slice(0, 10), bugun = T.bugun();
    if (!T.gecerli(kur) || T.gunFark(bugun, kur) > 7) return null;
    if (!Object.keys(V.al('gunler', {}) || {}).length) return null;      // önce bir kayıt olsun
    return el('section', { class: 'kart sakin gd-neden-kart', 'aria-label': 'Neden başladın' },
      el('h2', { class: 'kart-baslik' }, 'Buna neden başladın?'),
      el('p', { class: 'ikincil' }, 'Kendi cümlenle yaz. Zor bir günde sana yalnız bunu gösteririm; başka kimse görmez.'),
      nedenFormu(yenile, true));
  }

  /* ---------- kendine bakış (haftalık) ---------- */
  function ozellikler(iso) {
    var g = (V.al('gunler', {}) || {})[iso], o = { sabah: null, hedef: null, araSonra: null };
    var saatler = ((g || {}).oturumlar || []).map(function (x) { return x && x.saat; }).filter(function (s) { return /^\d{2}:\d{2}$/.test(s || ''); });
    if (saatler.length) o.sabah = saatler.some(function (s) { return s < '12:00'; });
    if (g && g.dk > 0) o.hedef = g.dk >= hedefDk();
    var dun = T.ekle(iso, -1); o.araSonra = !(S.gunDk(dun) > 0);
    return o;
  }
  function ortakYan() {
    var H = haller(), bugun = T.bugun(), iyi = [], diger = [], i;
    for (i = 0; i < 28; i++) { var iso = T.ekle(bugun, -i), k = H[iso]; if (k && k.h >= 1) (k.h >= 4 ? iyi : diger).push(ozellikler(iso)); }
    if (iyi.length < 3 || diger.length < 3 || iyi.length + diger.length < 8) return null;
    var AD = { sabah: 'öğleden önce çalışmaya başlamışsın', hedef: 'günlük hedefini tamamlamışsın', araSonra: 'bir önceki gün ara vermişsin' }, son = null;
    Object.keys(AD).forEach(function (f) {
      if (son) return;
      var a = iyi.filter(function (x) { return x[f] != null; }), b = diger.filter(function (x) { return x[f] != null; });
      if (a.length < 3 || b.length < 3) return;
      var pa = a.filter(function (x) { return x[f]; }).length, pb = b.filter(function (x) { return x[f]; }).length;
      if (pa / a.length >= 0.7 && pb / b.length <= 0.35) son = 'Son dört haftada iyi geçen ' + a.length + ' günde ' + pa + ' kez ' + AD[f] + '; diğer ' + b.length + ' günde ' + pb + ' kez. Rastlantı da olabilir; istersen bir hafta dene.';
    });
    return son;
  }
  function bakisKart() {
    var H = haller(), bugun = T.bugun(), hb = T.haftaBasi(bugun), G = [], i, top = 0, n = 0, en = null;
    for (i = 0; i < 7; i++) {
      var iso = T.ekle(hb, i), k = H[iso];
      G.push({ iso: iso, k: k });
      if (k && k.h) { top += k.h; n++; if (!en || k.h > en.k.h) en = { iso: iso, k: k }; }
    }
    var kart = el('section', { class: 'kart', 'aria-label': 'Kendine bakış' }, el('h2', { class: 'kart-baslik' }, 'Kendine bakış · bu hafta'));
    kart.appendChild(el('ul', { class: 'gd-hafta-hal', 'aria-label': 'Bu haftanın günleri' }, G.map(function (x) {
      var gelecek = x.iso > bugun;
      return el('li', { class: x.k && x.k.h ? 'h' + x.k.h : (gelecek ? 'gelecek' : 'yok') },
        el('span', { class: 'gd-hafta-hal-gun' }, T.gunAd(x.iso, true)),
        el('span', { class: 'gd-hafta-hal-deger' }, x.k && x.k.h ? HAL[x.k.h] : (gelecek ? '' : '—')));
    })));
    if (!n) kart.appendChild(el('p', { class: 'ikincil' }, 'Bu hafta henüz not düşmedin. Aşağıdan bugünü işaretleyebilirsin; birkaç gün birikince burada haftanı görürsün.'));
    else {
      var ortH = top / n;
      kart.appendChild(el('p', 'Bu hafta ' + n + ' gün not düştün.' + (n >= 3 ? ' Ortalaman 5 üzerinden ' + ui.sayi(Math.round(ortH * 10) / 10) + ' (' + HAL[Math.max(1, Math.min(5, Math.round(ortH)))].toLocaleLowerCase('tr') + ' dolayı).' : ' Ortalama için en az üç gün gerekir.')));
      if (en && n >= 2) kart.appendChild(el('p', 'En iyi günün ' + T.gunAd(en.iso) + ' (' + HAL[en.k.h].toLocaleLowerCase('tr') + ')' + (en.k.not ? ': “' + en.k.not + '”' : '.')));
    }
    var oy = ortakYan();
    if (oy) kart.appendChild(ui.bilgi(oy, 'iyi'));
    else if (n) kart.appendChild(el('p', { class: 'ikincil' }, 'İyi günlerinin ortak yanını söyleyebilmem için daha çok güne ihtiyaç var; veri azken tahmin yürütmem.'));
    kart.appendChild(el('h3', 'Bugün nasıldı?'));
    kart.appendChild(halGirisi(bugun, function () { yenile(); }));
    var notlar = Object.keys(H).filter(function (iso) { return iso < hb && H[iso] && (H[iso].not || H[iso].h); }).sort().reverse().slice(0, 14);
    var zor = destek().zorNot || {};
    if (notlar.length) kart.appendChild(ui.akordeon('Önceki günler (' + notlar.length + ')', el('div', { class: 'liste' }, notlar.map(function (iso) {
      return el('div', { class: 'satir' }, el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, T.trTarih(iso, { gun: true })), H[iso].not ? el('span', { class: 'satir-alt' }, H[iso].not) : null),
        el('span', { class: 'satir-sag' }, H[iso].h ? HAL[H[iso].h] : ''),
        el('button', { type: 'button', class: 'dugme sade simgeli', 'aria-label': T.trTarih(iso) + ' notunu sil', onclick: function () {
          var yedek = JSON.parse(JSON.stringify(H[iso]));
          halSil(iso).then(function () { ui.bildir('Not silindi.', { geriAl: function () { V.degistir('haller', function (X) { X[iso] = yedek; }, {}).then(yenile); } }); yenile(); });
        } }, ui.simge('cop', { boyut: 20 })));
    }))));
    var zorL = Object.keys(zor).sort().reverse().slice(0, 10);
    if (zorL.length) kart.appendChild(ui.akordeon('Zor gün notların (' + zorL.length + ')', el('div', { class: 'liste' }, zorL.map(function (iso) {
      return el('div', { class: 'satir' }, el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, T.trTarih(iso, { gun: true })), el('span', { class: 'satir-alt' }, zor[iso])),
        el('button', { type: 'button', class: 'dugme sade simgeli', 'aria-label': T.trTarih(iso) + ' zor gün notunu sil', onclick: function () {
          var yedek = zor[iso];
          degistir(function (d) { if (d.zorNot) delete d.zorNot[iso]; }).then(function () { ui.bildir('Not silindi.', { geriAl: function () { degistir(function (d) { if (!d.zorNot) d.zorNot = {}; d.zorNot[iso] = yedek; }).then(yenile); } }); yenile(); });
        } }, ui.simge('cop', { boyut: 20 })));
    }))));
    kart.appendChild(el('p', { class: 'ikincil' }, 'Bu notlar asla paylaşılmaz: veli ve öğretmenle paylaştığın özete girmez, yalnız bu cihazda durur.'));
    return kart;
  }

  /* ---------- birlikte çalışma daveti ---------- */
  function davetPencere() {
    var n = new Date(); n.setMinutes(n.getMinutes() < 30 ? 30 : 60, 0, 0);
    var saat = ui.girdi({ tur: 'time', deger: T.saat(n) }), dk = 40;
    var sure = ui.cipSecim({ etiket: 'Süre', secili: dk, secenekler: [25, 40, 60, 90].map(function (m) { return { deger: m, ad: m + ' dk' }; }), degisti: function (v) { if (v) { dk = v; yaz(); } } });
    var metin = ui.metinAlani({ satir: 4, en: 300 });
    metin.setAttribute('aria-label', 'Davet metni');
    function yaz() {
      var s = /^\d{2}:\d{2}$/.test(saat.value) ? saat.value.replace(':', '.') : null;
      metin.value = 'Bugün ' + (s ? 'saat ' + s + ': ' : '') + dk + ' dakika çalışıyorum. Sen de kendi masanda başla; bitince birbirimize haber verelim. ' + ADRES;
    }
    saat.addEventListener('input', yaz); yaz();
    var eylemler = [{ ad: 'Kapat', tur: 'ikinci' }, { ad: 'Kopyala', tur: navigator.share ? 'ikinci' : 'ana', tikla: function () { ui.kopyala(metin.value).then(function (t) { ui.bildir(t ? 'Davet metni kopyalandı.' : 'Kopyalanamadı; metni elle seçip kopyalayabilirsin.'); }); return false; } }];
    if (navigator.share) eylemler.push({ ad: 'Paylaş', tur: 'ana', tikla: function () { try { navigator.share({ text: metin.value }).catch(function () { }); } catch (e) { /* yok say */ } return false; } });
    ui.pencere({
      baslik: 'Birlikte çalışma daveti',
      icerik: [
        el('p', { class: 'ikincil' }, 'Bir arkadaşına göndereceğin düz bir metin hazırlanır. Uygulama mesaj göndermez; metni sen paylaşırsın. İçinde adın ya da kayıtların yoktur.'),
        el('div', { class: 'form-izgara' }, ui.alan('Saat', saat), ui.alan('Süre', sure)),
        ui.alan('Davet metni (değiştirebilirsin)', metin)],
      eylemler: eylemler
    });
  }

  /* ---------- ekran ---------- */
  function bugunKarti() {
    var bugun = T.bugun(), din = S.dinlenmeMi(bugun), hafif = hafifMi(bugun), asil = hedefDk(), bd = (destek().besDk || []).filter(function (x) { return x && x.tarih === bugun; });
    var durum = din ? 'Bugün dinlenme günün.' : hafif ? 'Bugün hafif gün: hedefin ' + T.dkYaz(hafifHedef(asil)) + '.' : 'Bugünkü hedefin ' + T.dkYaz(asil) + '.';
    return el('section', { class: 'kart vurgu', 'aria-label': 'Bugün için' },
      el('span', { class: 'etiket' }, 'Bugün için'),
      el('p', durum + ' Çalışmak içinden gelmiyorsa bu, tembellik demek değildir; yorgunluk, kaygı ya da nereden başlayacağını bilememek olabilir.'),
      bd.length ? el('p', { class: 'ikincil' }, 'Bugün “Yalnız 5 dakika” ile ' + bd.length + ' kez başladın.') : null,
      el('div', { class: 'dugmeler' },
        ui.dugme('Bugün zor geçiyor', { tur: 'ana', tikla: function () { zorGun(); } }),
        hafif ? ui.dugme('Hafif günü geri al', { tur: 'ikinci', tikla: function () { hafifYap(false).then(function () { ui.bildir('Bugün yeniden olağan gün.'); yenile(); }); } }) : null));
  }
  function nedenEkranKarti() {
    var n = nedenAl(), acik = !n;
    var kart = el('section', { class: 'kart', 'aria-label': 'Neden başladım' }, el('h2', { class: 'kart-baslik' }, 'Neden başladım'));
    function ciz() {
      while (kart.childNodes.length > 1) kart.removeChild(kart.lastChild);
      if (acik) {
        kart.appendChild(el('p', { class: 'ikincil' }, 'Bu sınava neden hazırlandığını kendi cümlenle yaz. Zor bir günde ve bir deneme düşük geldiğinde sana hazır bir söz değil, bunu gösteririm.'));
        kart.appendChild(nedenFormu(yenile, false));
      } else {
        kart.appendChild(nedenKutu('Kendi cümlen:'));
        kart.appendChild(el('div', { class: 'dugmeler' },
          ui.dugme('Değiştir', { tur: 'ikinci', simge: 'kalem', tikla: function () { acik = true; ciz(); var g = kart.querySelector('input'); if (g) g.focus(); } }),
          ui.dugme('Sil', { tur: 'sade', simge: 'cop', tikla: function () {
            var yedek = n;
            degistir(function (d) { d.neden = ''; }).then(function () { ui.bildir('Cümlen silindi.', { geriAl: function () { degistir(function (d) { d.neden = yedek; }).then(yenile); } }); yenile(); });
          } })));
      }
    }
    ciz();
    return kart;
  }
  function molaKarti() {
    var M = [
      ['Gözünü dinlendir', 'Yirmi dakikada bir, yirmi saniye boyunca uzak bir yere bak.'],
      ['Kalk, yürü', 'Molada ekrana bakmak yerine kalkıp birkaç dakika yürü ya da esne.'],
      ['Su iç', 'Masanda su bulunsun; molada bir bardak iç.'],
      ['Hava al', 'Pencereyi aç, odayı havalandır.'],
      ['Molanın sonunu önceden belirle', 'On dakika dediysen on dakika. Sayaç kurmak işini kolaylaştırır.']
    ];
    var uyku = gencMi()
      ? '13–18 yaş için önerilen uyku süresi gecede 8–10 saattir (Amerikan Uyku Tıbbı Akademisi).'
      : 'Yetişkinler için önerilen uyku süresi gecede en az 7 saattir (Amerikan Uyku Tıbbı Akademisi).';
    return ui.kart('Mola ve uyku',
      el('ul', { class: 'madde-liste' }, M.map(function (m) { return el('li', ui.simge('tik', { boyut: 18 }), el('span', el('b', m[0] + ': '), m[1])); })),
      ui.bilgi([el('span', el('b', 'Uyku: '), uyku + ' Uyku, gün içinde öğrendiğini yerine oturtur.')]));
  }
  function yalnizlikKarti() {
    return ui.kart('Yalnız çalışmak zor gelirse',
      el('p', 'Burada mesajlaşma ve “şu an kaç kişi çalışıyor” gibi sayılar yok; çünkü kayıtların yalnız senin cihazında. Ama bir arkadaşınla aynı saatte, herkes kendi masasında çalışmak işe yarayabilir.'),
      el('div', ui.dugme('Birlikte çalışma daveti hazırla', { tur: 'ikinci', simge: 'paylas', tikla: davetPencere })));
  }
  function konusKarti() {
    var kim = gencMi() ? 'Okulundaki rehber öğretmen ve ailen, bunu konuşabileceğin ilk kişilerdir.' : 'Güvendiğin bir yakının ya da bir uzman, bunu konuşabileceğin ilk kişilerdir; öğrenciysen okulunun rehberlik birimine de gidebilirsin.';
    return el('section', { class: 'kart sakin', 'aria-label': 'Biriyle konuşmak iyi gelir' },
      el('h2', { class: 'kart-baslik' }, 'Biriyle konuşmak iyi gelir'),
      el('p', 'Sınav kaygısı çoğu öğrencinin yaşadığı bir şeydir. Kaygı uykunu, iştahını ya da günlük hayatını haftalardır etkiliyorsa bunu tek başına taşımak zorunda değilsin. ' + kim),
      el('p', { class: 'ikincil' }, 'Bu uygulama bir sağlık hizmeti değildir; tanı koymaz, tedavi önermez. Acil bir durumda 112 Acil Çağrı Merkezi’ni arayabilirsin.'));
  }
  function ciz(kap) {
    kap.appendChild(el('div', { class: 'izgara iki gd-ust-hiza' },
      el('div', { class: 'yigin genis' }, bugunKarti(), nedenEkranKarti(), bakisKart()),
      el('div', { class: 'yigin genis' }, yalnizlikKarti(), molaKarti(), konusKarti())));
  }

  CM.destek = {
    hafifMi: hafifMi, hafifHedef: hafifHedef, hafifYap: hafifYap,
    zorGun: zorGun, bugunAlt: bugunAlt, besSayac: besSayac,
    bugunKartlar: function () { return [halKart(), nedenKart()]; },
    neden: nedenAl
  };
  CM.ekran.kaydet({ kod: 'destek', ad: 'Zor günler için', kisaAd: 'Destek', simge: 'kalp', sira: 115, grup: 'daha', ciz: ciz });
})();
