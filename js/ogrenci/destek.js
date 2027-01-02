/* Kahyon Çalışma Masası · "Zor günler için" ekranı ve Bugün ekranına küçük ekler.
   Erteleme (yalnız 5 dakika), zor gün (5 dk · rahat gün · dinlenme), neden başladım (öğrencinin kendi cümlesi),
   gün sonu notu, birlikte çalışma daveti (düz metin), mola ve uyku notları, "biriyle konuşmak" (112, 183 ve "Güvendiğim kişiler" her zaman burada).
   Destek kartından ve "Zor bir gün mü?" satırından geliş (#/destek/konus): "Biriyle konuşmak" en üstte; günlük hedef, hikâye, "neden başladım" ve hâl çizelgesi
   "Diğerlerini göster ›" ile açılır. Güvendiğim kişiler yalnız bu cihazda durur (destekkart.js, iç kayıt _guven_kisi); yedeğe, eşitlemeye, özete girmez.
   Günün türü: Rahat = hafifGunler (eski "hafif gün") · Yoğun = yogunGunler · gunHedef = güne özel hedef.
   Koleksiyonlar:
     destek = {neden:'', nedenSoruldu:'ISO', hafifGunler:['ISO'], yogunGunler:['ISO'], gunHedef:{'ISO':dk}, zorNot:{'ISO':'metin'},
               besDk:[{ilk: ms, tarih:'ISO', ders, sonuc:'devam|yeter'|null}], planSinir:{gün:dk} (plan.js), toparla:{…} (toparla.js), vardiya:{…}, normalGunler:['ISO'] (vardiya.js)}
     haller = {'ISO': {h:1-5, not:''}}
   Buradaki hiçbir şey paylaşım özetine girmez. Sahte sayı, hazır motivasyon cümlesi yoktur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  var ADRES = 'kahyonmasa.com.tr';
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

  /* ---------- günün türü: hedef (özel › rahat yarı › yoğun 1,5 kat), iş tavanı (rahat yarı, yoğun +2) ---------- */
  function yogunMi(iso) { return (destek().yogunGunler || []).indexOf(iso || T.bugun()) >= 0; }
  function yogunHedef(asil) { asil = asil || hedefDk(); return Math.max(asil, Math.min(profil().program === 'lgs' ? 240 : 480, bes(asil * 1.5))); }
  function ozelHedef(iso) { var h = (destek().gunHedef || {})[iso || T.bugun()]; return h >= 5 ? h : null; }
  /* O gün hangi vardiya (tek kaynak; ayrıntı vardiya.js) → {k, s:[saat, saat]|null, hafif: gece çıkışı} | null */
  var VS = { g: [8, 16], a: [16, 24], n: [0, 8] };
  function vardiya(iso, ic) {
    var v = destek().vardiya, n = 0, L, k, s;
    iso = iso || T.bugun();
    while (v && v.acik && iso < (v.ilk || v.bas) && n++ < 9) v = v.onceki;
    L = v && v.acik && Array.isArray(v.sira) && v.sira.length ? v.sira : null;
    if (!L || !T.gecerli(v.bas) || !(iso >= (v.ilk || v.bas)) || (v.son && iso > v.son)) return null;
    k = L[((T.gunFark(iso, v.bas) % L.length) + L.length) % L.length];
    s = VS[k] ? (v.saat && Array.isArray(v.saat[k]) && v.saat[k][0] >= 0 && v.saat[k][1] <= 24 ? v.saat[k] : VS[k]) : null;
    var d = ic ? null : vardiya(T.ekle(iso, -1), 1);
    return { k: s ? k : 'i', s: s, hafif: !!(s && s[0] < 4 && s[1] > s[0] || d && d.s && d.s[1] < d.s[0]) };
  }
  function normalMi(iso) { return (destek().normalGunler || []).indexOf(iso) >= 0; }
  function vardiyaRahat(iso) { return !!(vardiya(iso) || {}).hafif && !normalMi(iso); }
  function gunTuru(iso) { iso = iso || T.bugun(); return S.dinlenmeMi(iso) ? 'dinlenme' : hafifMi(iso) ? 'rahat' : yogunMi(iso) ? 'yogun' : vardiyaRahat(iso) ? 'rahat' : 'normal'; }
  function gunHedefi(iso, asil) {
    asil = asil || hedefDk();
    var t = gunTuru(iso);
    return ozelHedef(iso) || (t === 'rahat' ? hafifHedef(asil) : t === 'yogun' ? yogunHedef(asil) : asil);
  }
  function isTavani(n, iso) { var t = gunTuru(iso); return t === 'rahat' ? Math.max(1, Math.ceil(n / 2)) : t === 'yogun' ? n + 2 : n; }
  function gunTuruKoy(tur) {
    var bugun = T.bugun(), din = S.dinlenmeMi(bugun);
    function isaret(d, ad, ac) {
      var L = Array.isArray(d[ad]) ? d[ad] : null, i = L ? L.indexOf(bugun) : -1;
      if (ac && i < 0) { if (!L) L = d[ad] = []; L.push(bugun); if (L.length > 200) L.splice(0, L.length - 200); }
      if (!ac && i >= 0) L.splice(i, 1);
    }
    var is = degistir(function (d) {
      isaret(d, 'hafifGunler', tur === 'rahat'); isaret(d, 'yogunGunler', tur === 'yogun');
      if (d.vardiya) isaret(d, 'normalGunler', tur === 'normal' && !!(vardiya(bugun) || {}).hafif);     // öğrencinin Normal seçimi vardiya önerisinden üstündür
      if (d.gunHedef && typeof d.gunHedef === 'object') delete d.gunHedef[bugun];
    });
    if (din === 'hafta' || (tur === 'dinlenme') === (din === 'tarih')) return is;
    return is.then(function () {
      return V.degistir('dinlenme', function (x) {
        if (!Array.isArray(x.tarihler)) x.tarihler = [];
        var i = x.tarihler.indexOf(bugun);
        if (tur === 'dinlenme' && i < 0) x.tarihler.push(bugun); if (tur !== 'dinlenme' && i >= 0) x.tarihler.splice(i, 1);
        x.tarihler.sort();
      }, { haftaGunleri: [], tarihler: [], veliOnerileri: [] });
    });
  }

  /* ---------- zor gün ---------- */
  function zorNotSor(mesaj) {
    var bugun = T.bugun(), g = ui.girdi({ en: 140, deger: (destek().zorNot || {})[bugun] || '' });
    ui.pencere({
      baslik: mesaj,
      icerik: [ui.alan('Bugün ne zorladı? (isteğe bağlı)', g, { ipucu: 'Tek satır yeter. Senin cihazlarında kalır; kimseyle paylaşılmaz.' })],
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
      ? secenek('Rahat günü geri al', 'Bugünkü hedefin yeniden ' + T.dkYaz(asil) + ' olur.', function () { p.kapat(); gunTuruKoy('normal').then(function () { ui.bildir('Bugün yeniden olağan gün.'); yenile(); }); })
      : secenek('Rahat gün', 'Bugünkü hedefin bugünlük yarıya iner: ' + T.dkYaz(asil) + ' yerine ' + T.dkYaz(hafifHedef(asil)) + '. Çalıştığın gün yine sayılır.', function () {
        p.kapat(); gunTuruKoy('rahat').then(function () { zorNotSor('Bugün rahat gün'); });
      }));
    if (!din) L.push(secenek('Bugün dinlen', 'Bugün ders önerilmez, hedef beklenmez. Haftalık düzenin bozulmaz.', function () {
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
    ui.cipDuzen(cipler);
    var kok = el('div', { class: 'yigin' }, cipler);
    if (k) {
      var not = el('input', { type: 'text', class: 'girdi gd-hal-not', maxlength: 140, value: k.not || '', placeholder: 'Kısa not', 'aria-label': 'Bugün için tek satır not' });
      function yaz() { var m = not.value.trim(); if (m === (k.not || '')) return Promise.resolve(false); return halKaydet(iso, null, m).then(function () { k.not = m; return true; }); }
      not.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); yaz().then(function (d) { if (d) ui.bildir('Notun kaydedildi.'); }); } });
      kok.appendChild(el('div', { class: 'sira gd-hal-satir' }, el('div', { class: 'esnek' }, not),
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
      ui.baslik('kalp', 'Bugün nasıldı?'),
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
          if (!m && (ilk || !nedenAl())) { g.focus(); return; }      // silinecek cümle yokken "silindi" denmez (337)
          degistir(function (d) { d.neden = m; d.nedenSoruldu = d.nedenSoruldu || T.bugun(); }).then(function () { ui.bildir(m ? 'Cümlen kaydedildi. Zor bir günde sana bunu gösteririz.' : 'Cümlen silindi.'); sonra(); });
        } }),
        ilk ? ui.dugme('Şimdi değil', { tur: 'sade', tikla: function () { degistir(function (d) { d.nedenSoruldu = T.bugun(); }).then(sonra); } }) : null));
  }
  function nedenKart() {
    var p = profil(), d = destek();
    if (!p.kurulum || nedenAl() || d.nedenSoruldu) return null;
    var kur = T.yerelGun(p.kurulum), bugun = T.bugun();
    if (!T.gecerli(kur) || T.gunFark(bugun, kur) > 7) return null;
    if (!Object.keys(V.al('gunler', {}) || {}).length) return null;      // önce bir kayıt olsun
    return el('section', { class: 'kart sakin gd-neden-kart', 'aria-label': 'Neden başladın' },
      ui.baslik('hedef', 'Buna neden başladın?'),
      el('p', { class: 'ikincil' }, 'Kendi cümlenle yaz. Zor bir günde sana yalnız bunu gösteririz; başka kimse görmez.'),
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
      if (pa / a.length >= 0.7 && pb / b.length <= 0.35) son = 'Son dört haftada iyi geçen ' + a.length + ' günde ' + pa + '\u00a0kez ' + AD[f] + '; diğer ' + b.length + ' günde ' + pb + '\u00a0kez. Rastlantı da olabilir; istersen bir hafta dene.';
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
    var kart = el('section', { class: 'kart', 'aria-label': 'Kendine bakış' }, ui.baslik('analiz', 'Kendine bakış · bu hafta'));
    kart.appendChild(el('ul', { class: 'gd-hafta-hal', 'aria-label': 'Bu haftanın günleri' }, G.map(function (x) {
      var gelecek = x.iso > bugun;
      return el('li', { class: x.k && x.k.h ? 'h' + x.k.h : (gelecek ? 'gelecek' : 'yok') },
        el('span', { class: 'gd-hafta-hal-gun' }, T.gunAd(x.iso, true)),
        el('span', { class: 'gd-hafta-hal-deger' }, x.k && x.k.h ? HAL[x.k.h] : (gelecek ? '' : '—')));
    })));
    if (!n) kart.appendChild(el('p', { class: 'ikincil' }, 'Bu hafta henüz not düşmedin. Aşağıdan bugünü işaretle; birkaç gün birikince haftanı burada görürsün.'));
    else {
      var ortH = top / n;
      kart.appendChild(el('p', 'Bu hafta ' + n + '\u00a0gün not düştün.' + (n >= 3 ? ' Ortalaman 5 üzerinden ' + ui.sayi(Math.round(ortH * 10) / 10) + ' (' + HAL[Math.max(1, Math.min(5, Math.round(ortH)))].toLocaleLowerCase('tr') + ' dolayı).' : ' Ortalama için en az üç gün gerekir.')));
      if (en && n >= 2) kart.appendChild(el('p', 'En iyi günün ' + T.gunAd(en.iso) + ' (' + HAL[en.k.h].toLocaleLowerCase('tr') + ')' + (en.k.not ? ': “' + en.k.not + '”' : '.')));
    }
    var oy = ortakYan();
    if (oy) kart.appendChild(ui.bilgi(oy, 'iyi'));
    else if (n) kart.appendChild(el('p', { class: 'ikincil' }, 'İyi günlerinin ortak yanını söyleyebilmek için daha çok güne ihtiyaç var.'));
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
    kart.appendChild(el('p', { class: 'ikincil' }, 'Hâl ve zor gün notların asla paylaşılmaz: veli ve öğretmenle paylaştığın özete girmez; senin cihazlarında kalır, bağlı cihazların varsa kilitli gider, yedeğe girer.'));
    return kart;
  }

  /* ---------- birlikte çalışma daveti ---------- */
  function davetPencere() {
    var n = new Date(); n.setMinutes(n.getMinutes() < 30 ? 30 : 60, 0, 0);
    var saat = ui.girdi({ tur: 'time', deger: T.saat(n) }), dk = 40;
    var sure = ui.cipSecim({ etiket: 'Süre', secili: dk, secenekler: [25, 40, 60, 90].map(function (m) { return { deger: m, ad: m + '\u00a0dk' }; }), degisti: function (v) { if (v) { dk = v; yaz(); } } });
    var metin = ui.metinAlani({ satir: 4, en: 300 });
    metin.setAttribute('aria-label', 'Davet metni');
    function yaz() {
      var s = /^\d{2}:\d{2}$/.test(saat.value) ? saat.value.replace(':', '.') : null;
      metin.value = 'Bugün ' + (s ? 'saat ' + s + ': ' : '') + dk + '\u00a0dakika çalışıyorum. Sen de kendi masanda başla; bitince birbirimize haber verelim. ' + ADRES;
    }
    saat.addEventListener('input', yaz); yaz();
    var eylemler = [{ ad: 'Kapat', tur: 'ikinci' }, { ad: 'Kopyala', tur: navigator.share ? 'ikinci' : 'ana', tikla: function () { ui.kopyala(metin.value).then(function (t) { ui.bildir(t ? 'Davet metni kopyalandı.' : 'Kopyalanamadı; metni elle seçip kopyalayabilirsin.'); }); return false; } }];
    if (navigator.share) eylemler.push({ ad: 'Paylaş', tur: 'ana', tikla: function () { try { navigator.share({ text: metin.value }).catch(function () { }); } catch (e) { /* yok say */ } return false; } });
    ui.pencere({
      baslik: 'Birlikte çalışma daveti',
      icerik: [
        el('p', { class: 'ikincil' }, 'Düz bir metin hazırlanır; içinde adın ya da kayıtların yoktur. Mesajı sen paylaşırsın.'),
        ui.alan('Saat', saat), ui.alan('Süre', sure),
        ui.alan('Davet metni (değiştirebilirsin)', metin)],
      eylemler: eylemler
    });
  }

  /* ---------- ekran ---------- */
  function bugunKarti() {
    var bugun = T.bugun(), din = S.dinlenmeMi(bugun), hafif = hafifMi(bugun), asil = hedefDk(), bd = (destek().besDk || []).filter(function (x) { return x && x.tarih === bugun; });
    var durum = din ? 'Bugün dinlenme günün.' : ozelHedef(bugun) ? 'Bugünlük hedefin ' + T.dkYaz(ozelHedef(bugun)) + '.' : hafif ? 'Bugün rahat gün: hedefin ' + T.dkYaz(hafifHedef(asil)) + '.' : yogunMi(bugun) ? 'Bugün yoğun gün: hedefin ' + T.dkYaz(yogunHedef(asil)) + '.' : 'Bugünkü hedefin ' + T.dkYaz(asil) + '.';
    return el('section', { class: 'kart vurgu', 'aria-label': 'Bugün için' },
      ui.baslik('gunes', 'Bugün için'),
      el('p', durum), el('p', el('b', 'Bugün zor mu? Sorun değil.'), ' 5 dakikayla başla.'),
      bd.length ? el('p', { class: 'ikincil' }, 'Bugün “Yalnız 5 dakika” ile ' + bd.length + '\u00a0kez başladın.') : null,
      el('div', { class: 'dugmeler' },
        ui.dugme('Bugün zor geçiyor', { tur: 'ana', tikla: function () { zorGun(); } }),
        din === 'tarih' || (hafif && !din) ? ui.dugme(din ? 'Dinlenmeyi kaldır' : 'Rahat günü geri al', { tur: 'ikinci', tikla: function () { gunTuruKoy('normal').then(function () { ui.bildir('Bugün yeniden olağan gün.'); yenile(); }); } }) : null));
  }
  function nedenEkranKarti() {
    var n = nedenAl(), acik = !n;
    var kart = el('section', { class: 'kart', 'aria-label': 'Neden başladım' }, ui.baslik('hedef', 'Neden başladım'));
    function ciz() {
      while (kart.childNodes.length > 1) kart.removeChild(kart.lastChild);
      if (acik) {
        kart.appendChild(el('p', { class: 'ikincil' }, 'Bu sınava neden hazırlandığını kendi cümlenle yaz. Zor günde sana hazır bir söz değil, bunu gösteririz.'));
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
      ['goz', 'Gözünü dinlendir', 'Yirmi dakikada bir, yirmi saniye uzağa bak.'],
      ['ayak', 'Kalk, yürü', 'Molada ekran yerine birkaç dakika yürü ya da esne.'],
      ['su', 'Su iç', 'Masanda su bulunsun; molada bir bardak iç.'],
      ['hava', 'Hava al', 'Pencereyi aç, odayı havalandır.'],
      ['alarm', 'Molanın sonunu belirle', 'On dakika dediysen on dakika; sayaç kurmak kolaylaştırır.']
    ];
    var mola60 = CM.odak && CM.odak.mola60Yukle ? el('div', { class: 'yigin sik dk-mola60' }, el('p', 'Bir dakika yeter: nefes, göz ya da esneme.'),
      el('div', { class: 'dugmeler' }, ui.dugme('60 saniye mola', { tur: 'ana', simge: 'nefes', tikla: function () {
        CM.odak.mola60Yukle().then(function () { CM.mola60.ac(); }, function () { ui.bildir('Mola şu an açılamadı. Yeniden dene.', { tur: 'uyari' }); });
      } }))) : null;
    return ui.kart(ui.baslik('nefes', 'Mola'), mola60,
      el('ul', { class: 'madde-liste' }, M.map(function (m) { return el('li', ui.simge(m[0], { boyut: 22 }), el('span', el('b', m[1] + ': '), m[2])); })));
  }
  /* 1.1: uyku ayrı kart; kısa sütunu doldurur, geniş ekranda yarısı boş kalmaz */
  function uykuKarti() {
    var uyku = gencMi() ? 'Gecede 8–10 saat uyku önerilir (13–18 yaş).' : 'Gecede en az 7 saat uyku önerilir (yetişkin).';
    return ui.kart(ui.baslik('ay', 'Uyku'), el('p', uyku + ' Öğrendiğin şey uykuda yerine oturur.'), el('small', { class: 'kt-kaynak' }, 'Kaynak: Amerikan Uyku Tıbbı Akademisi.'));
  }
  function yalnizlikKarti() {
    return ui.kart(ui.baslik('kisi', 'Yalnız çalışmak zor gelirse'),
      el('p', CM.kutuphane && !CM.kutuphane.acik() ? 'Bir arkadaşına çalışma daveti gönder; aynı saatte, herkes kendi masasında çalışın.' : 'Odak sayacını açınca kaç kişinin seninle çalıştığını görürsün; kimse kimseyi görmez.'),
      el('div', ui.dugme('Çalışma daveti hazırla', { tur: 'ikinci', simge: 'paylas', tikla: davetPencere })));
  }
  /* Güvendiğim kişiler: en çok üç kişi, yalnız bu cihazda. Hiçbir şey zorunlu değil; kurulumda sorulmaz, hatırlatma çıkmaz. */
  var silKilit = false;      // bölüm yeniden kurulsa da geçerli kalsın diye dışarıda
  function kisilerBolumu() {
    var K = CM.destekKart;
    if (!K || !K.kisiVar || !K.kisiVar()) return null;
    var M = K.M.kisi, kok = el('div', { class: 'yigin dk-kisiler' });
    /* Çift dokunuş iki kişiyi silmesin: ilk dokunuşta bütün "Sil" düğmeleri kapanır; yeniden çizimden sonra parmağın altına gelen düğme kısa süre dokunuş saymaz. Bu liste yedekte olmadığı için giden kişi başka yerden dönmez. */
    function silBasla() { if (silKilit) return false; silKilit = true; [].forEach.call(kok.querySelectorAll('.dk-kisi-sil'), function (d) { d.disabled = true; }); return true; }
    function silBitti() { cizK('baslik'); setTimeout(function () { silKilit = false; }, 700); }
    /* Pencere kendiliğinden kapanmaz: mesajın gidip gitmediği bilinmez, öbür yollar ekranda kalır. */
    function yazPencere(k, baslik, metin, sonra) { ui.pencere({ baslik: baslik, icerik: K.yazPaneli({ kisi: k, metin: metin, sonra: sonra, uyari: sonra ? gecmisUyari() : null }), eylemler: [{ ad: 'Kapat', tur: 'ikinci' }] }); }
    function haberVer(k) { yazPencere(k, M.haber, K.M.hazir.haber, null); }
    /* Bu ekranda yazanın durumu bilinmez: evde zarar gören çocuk da buradan yazar. Hazır mesaj aramayı ve yanına gelmeyi istemez. */
    function yaz(k) { yazPencere(k, K.M.yaz.mesaj, K.M.hazir.ekran, K.M.yaz.sonraEkran); }
    /* odak: true → ad kutusu · 'baslik' → bölüm başlığı (basılan düğme yeniden çizimde yok olur; klavye ve ekran okuyucu yerini kaybetmesin) */
    function cizK(odak) {
      var L = K.kisiler();
      ui.bosalt(kok);
      var hb = el('h3', { tabindex: '-1' }, M.baslik);
      function basaOdak() { try { hb.focus(); } catch (e) { /* yok say */ } }
      kok.appendChild(hb);
      kok.appendChild(el('p', { class: 'ikincil' }, M.aciklama + ' ', el('b', M.herkes)));
      if (profil().on8Alti !== false) kok.appendChild(el('p', { class: 'ikincil' }, M.genc));
      /* Zor anda asıl yol: önce ara, sonra yaz. "Ona haber ver" (sakin gün mesajı) ve "Sil" ikincildir. */
      if (L.length) kok.appendChild(el('ul', { class: 'dk-kisi-liste' }, L.map(function (k) {
        return el('li', { class: 'dk-kisi' }, el('span', { class: 'dk-kisi-ad' }, k.et, k.tel ? el('small', k.tel) : null),
          el('span', { class: 'dugmeler' },
            k.tel ? el('a', { class: 'dugme ikinci', href: 'tel:' + k.tel, 'aria-label': k.et + ': ara' }, K.M.yaz.ara) : null,
            ui.dugme(K.kisiyeYaz(k.et), { tur: 'ikinci', tikla: function () { yaz(k); } })),
          el('span', { class: 'dugmeler dk-kisi-yan' },
            ui.dugme(M.haber, { tur: 'sade', etiket: k.et + ': ona haber ver', tikla: function () { haberVer(k); } }),
            ui.dugme(M.sil, { tur: 'sade', sinif: 'dk-kisi-sil', etiket: k.et + ': listeden sil', tikla: function () {
              if (!silBasla()) return;
              var sira = K.kisiSira(k);      // o andaki yeri: "Geri al" listeyi silmeden önceki hâline getirir
              K.kisiSil(k).then(function (t) {
                if (!t || t === 'yok') { ui.bildir(t ? M.yok : M.silinemedi, { tur: 'uyari' }); silBitti(); return; }
                ui.bildir('Listeden silindi.', { geriAl: function () { K.kisiEkle(k.et, k.tel, sira).then(function (g) { if (!g) ui.bildir(K.kisiler().length >= K.EN_COK ? M.yerYok : M.olmadi, { tur: 'uyari' }); cizK('baslik'); }); } }); silBitti();
              }, function () { ui.bildir(M.silinemedi, { tur: 'uyari' }); silBitti(); });
            } })));
      })));
      else kok.appendChild(el('div', { class: 'dugmeler' }, ui.dugme(M.birine, { tur: 'ikinci', tikla: function () { yaz(null); } })));
      if (L.length && V.kalici === false) kok.appendChild(el('p', { class: 'ikincil' }, M.gecici));
      if (L.length >= K.EN_COK) { kok.appendChild(el('p', { class: 'ikincil' }, M.dolu)); if (odak) basaOdak(); return; }
      var ad = ui.girdi({ en: K.ET_EN, yer: M.adOrnek, autocomplete: 'off' }), tel = ui.girdi({ tur: 'tel', en: 16, inputmode: 'tel', autocomplete: 'off' });
      var uyari = el('p', { class: 'uyari-satir', role: 'alert', hidden: true });
      tel.addEventListener('input', function () { var t = tel.value.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, ''); if (t !== tel.value) tel.value = t; });
      function ekle() {
        var a = ad.value.replace(/\s+/g, ' ').trim();
        if (!a) { uyari.textContent = 'Önce ona ne dediğini yaz.'; uyari.hidden = false; ad.focus(); return; }
        K.kisiEkle(a, tel.value).then(function (t) { if (!t || t === 'var') { uyari.textContent = t ? M.zaten : M.olmadi; uyari.hidden = false; return; } ui.bildir('Listeye eklendi.'); cizK(true); });
      }
      [ad, tel].forEach(function (g) { g.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ekle(); } }); });
      kok.appendChild(el('div', { class: 'dk-kisi-form' }, ui.alan(M.ad, ad), ui.alan(M.tel, tel), uyari, el('div', { class: 'dugmeler' }, ui.dugme(M.ekle, { tur: 'ikinci', tikla: ekle }))));
      if (odak === true) { try { ad.focus(); } catch (e) { /* yok say */ } } else if (odak) basaOdak();
    }
    cizK();
    return kok;
  }
  function gecmisUyari() { var B = CM.destekKart && CM.destekKart.M ? CM.destekKart.M.B : null; return B ? B.gecmis : null; }
  /* once: karttan ya da "Zor bir gün mü?" satırından geliş. İlk cümle 112'dir; kaygı cümlesi düğmelerin ve kişilerin altına iner.
     İki kısa bölüm: kendine zarar → 112; biri zarar veriyorsa → 183. Her düğme kendi cümlesinin altındadır; geçmiş uyarısı 183 düğmesinden ÖNCE okunur. */
  function konusKarti(once) {
    var kim = gencMi() ? 'Okulundaki rehber öğretmen ya da güvendiğin bir yetişkin, konuşabileceğin ilk kişilerdir.' : 'Güvendiğin bir yakınına, bir uzmana ya da okulunun rehberlik birimine ulaşabilirsin.';
    var kaygi = el('p', 'Kaygı uykunu, iştahını ya da günlük hayatını haftalardır etkiliyorsa tek başına taşımak zorunda değilsin. ' + kim);
    return el('section', { class: 'kart sakin', 'aria-label': 'Biriyle konuşmak' },
      ui.baslik('konus', 'Biriyle konuşmak'),
      once ? null : kaygi,
      el('p', 'Kendine zarar verebileceğini düşünüyorsan şimdi 112’yi ara.'),
      el('div', { class: 'dugmeler' }, el('a', { class: 'dugme ana', href: 'tel:112' }, '112’yi ara')),
      el('h3', 'Biri sana ya da bir yakınına zarar veriyorsa'),
      el('p', 'Bu senin suçun değil. Biri sana zarar veriyorsa ALO 183’ü arayabilirsin; ücretsizdir, gece gündüz açıktır. Acil durumda 112’yi ara.'),
      gecmisUyari() ? el('p', { class: 'ikincil' }, gecmisUyari()) : null,
      el('div', { class: 'dugmeler' }, el('a', { class: 'dugme ikinci', href: 'tel:183' }, '183’ü ara')),
      el('p', { class: 'ikincil' }, 'Önce telefonun arama ekranı açılır; aramayı sen başlatırsın.'),
      kisilerBolumu(),
      once ? kaygi : null,
      el('p', { class: 'ikincil' }, 'Burası acil yardım yeri değildir. Sağlık hizmeti değildir; tanı koymaz, tedavi önermez.'));
  }
  /* ---------- Bu haftanın hikâyesi · KPSS sık sorulan sorular (veri/yardim.json, ekran açılınca tembel yüklenir) ----------
     Hikâyeler uydurma "gerçek olay" değildir: açıkça örnek öğrenci durumudur. Haftalık seçim: ISO hafta numarası + yıla bağlı karışık sıra (yıl içinde tekrarsız, internetsiz çalışır). */
  var yardimSoz = null;
  function yardimYukle() {
    if (yardimSoz) return yardimSoz;
    yardimSoz = fetch(CM.KOK + 'veri/yardim.json', { credentials: 'same-origin' }).then(function (y) {
      if (!y.ok) throw new Error('yardim.json okunamadı');
      return y.json();
    }).then(function (v) {
      if (!v || !Array.isArray(v.hikayeler) || !v.hikayeler.length || !Array.isArray(v.sss)) throw new Error('yardim.json biçimi beklenen gibi değil');
      return v;
    }).catch(function () { yardimSoz = null; return null; });
    return yardimSoz;
  }
  /* ISO 8601 hafta (Pazartesi başlar): { yil, hafta } — 1 Ocak 4. günü içeren hafta 1. haftadır; yıl sonu/başı geçişleri ISO yılına göre. */
  function isoHafta(iso) {
    var p = String(iso).split('-'), t = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])), gun = t.getUTCDay() || 7, yil, ilk;
    t.setUTCDate(t.getUTCDate() + 4 - gun);
    yil = t.getUTCFullYear(); ilk = Date.UTC(yil, 0, 1);
    return { yil: yil, hafta: Math.ceil(((t.getTime() - ilk) / 86400000 + 1) / 7) };
  }
  /* Yıla bağlı sabit tohumla Fisher-Yates karıştırma (mulberry32); aynı yıl herkes için aynı sıra, her yıl farklı sıra; internet gerekmez. */
  function karisikSira(n, yil) {
    var a = [], i, j, x, t = (yil * 2654435761 + 1013904223) >>> 0;
    function rnd() { t = (t + 0x6D2B79F5) >>> 0; var r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }
    for (i = 0; i < n; i++) a.push(i);
    for (i = n - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  /* Bu hafta gösterilecek hikâyenin sırası ve bu yıl şimdiye kadar gösterilenler (en yeni üstte); 53. hafta ilk hikâyeye döner. */
  function hikayeSecimi(iso, n) {
    var w = isoHafta(iso), sira = karisikSira(n, w.yil), onceki = [], k, ix = sira[(w.hafta - 1) % n];
    for (k = w.hafta - 1; k >= 1; k--) { var q = sira[(k - 1) % n]; if (q !== ix && onceki.indexOf(q) < 0) onceki.push(q); }
    return { simdi: ix, onceki: onceki };
  }
  function adimGit(kod) {
    if (kod === 'bes') {
      if (CM.bugun && CM.bugun.besBasla) { CM.ekran.git('bugun'); CM.bugun.besBasla(); } else CM.ekran.git('odak');
    } else if (kod === 'yanlis') CM.ekran.git('test', 'yanlis');
    else CM.ekran.git(kod);
  }
  function adimVar(kod) { return CM.ekran.var(kod === 'bes' ? 'bugun' : kod); }
  function hikayeIc(h, v) {
    var a = h.adim || {};
    return el('div', { class: 'yigin gd-hik' },
      el('p', { class: 'ikincil' }, h.konu),
      el('p', (V.al('profil', {}) || {}).program === 'lgs' ? String(h.hikaye).replace('Örnek: Bir aday', 'Örnek: Bir öğrenci') : h.hikaye),
      el('p', el('b', 'Ders: '), h.ders),
      ui.kutu('ipucu', 'Bugün yapabileceğin küçük adım:', a.metin || ''),
      a.ekran && adimVar(a.ekran) ? el('div', { class: 'dugmeler' }, ui.dugme(a.dugme || 'Aç', { tur: 'ana', tikla: function () { adimGit(a.ekran); } })) : null,
      ui.akordeon('Velin ve öğretmenin okursa', [el('p', el('b', 'Veli için: '), h.veli), el('p', el('b', 'Öğretmen için: '), h.ogretmen)]),
      el('p', { class: 'ikincil gd-guven' }, v.guvenlik));
  }
  function hikayeKarti() {
    var kart = el('section', { class: 'kart', 'aria-label': 'Bu haftanın hikâyesi' }, ui.baslik('kitap', 'Bu haftanın hikâyesi')), ic = el('div', { class: 'yigin' });
    kart.appendChild(ic); CM.acilir.kart(kart, { ekran: 'destek', kod: 'hikaye', ilk: true, ozet: 'Her hafta yeni bir hikâye' });
    yardimYukle().then(function (v) {
      if (!kart.isConnected && !kart.parentNode) return;
      if (!v) { ic.appendChild(el('p', { class: 'ikincil' }, 'Hikâye şu an yüklenemedi. Bağlantını kontrol edip ekranı yeniden aç.')); return; }
      var L = v.hikayeler, n = L.length, sec = hikayeSecimi(T.bugun(), n), i = sec.simdi, onceki = sec.onceki.map(function (x) { return L[x]; });
      CM.acilir.ozet(kart, L[i].baslik);
      ic.appendChild(el('h3', { class: 'gd-hik-baslik' }, L[i].baslik));
      ic.appendChild(hikayeIc(L[i], v));
      /* 1.1: 51 başlık tek sütunda ekranı uzatıyordu: önce sekizi, düğmeyle hepsi (hiçbiri çıkmadı). */
      if (onceki.length) {
        var oL = el('div', { class: 'yigin' }), koyHik = function (A) { A.forEach(function (h) { oL.appendChild(ui.akordeon(h.baslik, hikayeIc(h, v))); }); };
        koyHik(onceki.slice(0, 8));
        if (onceki.length > 8) {
          var hepD = el('div', ui.dugme('Hepsini göster (' + (onceki.length - 8) + ' hikâye daha)', { tur: 'ikinci', tikla: function () {
            var ilkYeni; hepD.parentNode.removeChild(hepD); koyHik(onceki.slice(8)); ilkYeni = oL.children[8] && oL.children[8].querySelector('summary'); if (ilkYeni) { try { ilkYeni.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
          } }));
          oL.appendChild(hepD);
        }
        ic.appendChild(ui.akordeon('Önceki hikâyeler (' + onceki.length + ')', oL));
      }
    });
    return kart;
  }

  function kaynakSatiri(L) {
    var par = [];
    (L || []).forEach(function (k, i) {
      if (i) par.push((L.length > 2 || k.ad.length > 24) ? el('br') : ' · ');      // uzun kaynak adları alt alta: nokta tek başına satırda kalmaz
      par.push(k.url ? el('a', { href: k.url, target: '_blank', rel: 'noopener noreferrer', class: 'gd-kaynak' }, k.ad) : el('span', k.ad));
    });
    return el('small', { class: 'kt-kaynak gd-kaynak-satir' }, 'Kaynak: ', par);
  }
  function kpssYardimCiz(kap) {
    var liste = el('div', { class: 'yigin gd-sss' }, el('p', { class: 'ikincil' }, 'Sorular yükleniyor…'));
    kap.appendChild(el('section', { class: 'kart', 'aria-label': 'KPSS sık sorulan sorular' },
      ui.baslik('soru', 'KPSS sık sorulan sorular'),
      ui.kutu('resmi', 'Resmî kaynak önce gelir', 'Cevaplar ÖSYM’nin 2026 kılavuzlarına dayanır; karar vermeden önce güncel kılavuza bak.'),
      liste));
    yardimYukle().then(function (v) {
      liste.textContent = '';
      if (!v) { liste.appendChild(el('p', 'Sorular şu an yüklenemedi. Bağlantını kontrol edip ekranı yeniden aç.')); return; }
      /* Geniş ekranda sorular iki sütuna yayılır (ilk yarı solda, ikinci yarı sağda; okuma sırası aynı kalır); dar ekranda tek sütun. */
      var yarim = Math.ceil(v.sss.length / 2), k1 = el('div', { class: 'gd-sss-kol' }), k2 = el('div', { class: 'gd-sss-kol' });
      v.sss.forEach(function (x, i) {
        var ic = [el('p', x.c), kaynakSatiri(x.k)];
        if (x.yaz && CM.sorun) ic.push(el('div', CM.sorun.dugme({ sinif: 'dugme ikinci', ad: 'Bize yaz', ekran: 'kpssyardim' })));
        (i < yarim ? k1 : k2).appendChild(ui.akordeon(x.s, ic));
      });
      liste.appendChild(el('div', { class: 'gd-sss-izgara' }, k1, k2));
      liste.appendChild(el('div', { class: 'dugmeler' }, CM.ekran.var('ilan') ? ui.dugme('Kamu ilanlarına git', { tur: 'ikinci', tikla: function () { CM.ekran.git('ilan'); } }) : null));
    });
  }

  function ciz(kap, param) {
    if (param === 'konus') {
      /* Destek kartından ya da "Zor bir gün mü?" satırından geliş: zor bir anda yazana ders hedefi ve çalışma molası öğüdü gösterilmez; hepsi "Diğerlerini göster ›" arkasındadır. */
      kap.appendChild(el('div', { class: 'yigin' }, konusKarti(true),
        el('div', { class: 'dugmeler' }, ui.dugme('Diğerlerini göster ›', { tur: 'ikinci', tikla: function () { CM.ekran.git('destek'); } }))));
      return;
    }
    kap.appendChild(ui.sutunlu([bugunKarti(), konusKarti(), hikayeKarti(), nedenEkranKarti(), bakisKart(), yalnizlikKarti(), molaKarti(), uykuKarti()]));
  }

  CM.destek = {
    hafifMi: hafifMi, hafifHedef: hafifHedef, hafifYap: hafifYap,
    gunTuru: gunTuru, gunTuruKoy: gunTuruKoy, gunHedefi: gunHedefi, isTavani: isTavani, ozelHedef: ozelHedef, yogunHedef: yogunHedef,
    vardiya: vardiya, vardiyaRahat: function (iso) { return vardiyaRahat(iso) && gunTuru(iso) === 'rahat' && !hafifMi(iso); },
    zorGun: zorGun, bugunAlt: bugunAlt, besSayac: besSayac, davet: davetPencere,
    bugunKartlar: function () { return [halKart(), nedenKart()]; },
    neden: nedenAl
  };
  CM.ekran.kaydet({ kod: 'destek', ad: 'Zor günler için', kisaAd: 'Destek', simge: 'kalp', sira: 115, grup: 'daha', ciz: ciz });
  CM.ekran.kaydet({ kod: 'kpssyardim', ad: 'KPSS sık sorulan sorular', kisaAd: 'KPSS SSS', simge: 'sss', sira: 982, grup: 'daha', bolum: 'Yardım', ciz: kpssYardimCiz });
})();
