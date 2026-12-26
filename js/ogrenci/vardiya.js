/* Masadayım · Vardiya düzeni (Haftalık plan ekranı açılınca yüklenir; js/ogrenci/plan.js çağırır). İsteğe bağlıdır; kapalıyken hiçbir şey değişmez.
   Kayıt: destek.vardiya = {v:1, acik, sira:['g'|'a'|'n'|'i', …] (gün gün dönen sıra), bas:'ISO' (sıranın 1. günü), ilk:'ISO' (geçerlilik başlangıcı), son?:'ISO',
                            saat?:{g:[8,16], a:[16,24], n:[0,8]}, tavan:{v:dk|null, h:dk|null}, duzen:{mod:'h'|'g', haftalar, izin, gunler} (kurulum ekranını yeniden doldurmak için),
                            onceki?: önceki düzen (son = yenisinin başlangıcından bir gün önce) → geçmiş günler eski düzenle okunur}
          destek.normalGunler = ['ISO'] → vardiya "rahat" önerdiği hâlde öğrencinin Normal seçtiği günler (destek.js yazar).
   TEK KAYNAK: CM.destek.vardiya(iso) (destek.js, açılışta) → {k, s:[başlangıç, bitiş saati]|null, hafif}. Buradaki her şey onu okur; ayrı plan motoru yoktur.
   GÜN KURALI: vardiya BAŞLADIĞI güne yazılır. 16–24 o gün başlar, gece yarısı biter. 00–08 gece yarısı başlar; yazıldığı günün sabahı biter
               ("Salı 00–08" = Pazartesi'yi Salı'ya bağlayan gece). Gece yarısını aşan saat (ör. 22–06) başladığı güne yazılır, ertesi sabah biter.
   GECE ÇIKIŞI (hafif gün): o gün 04.00'ten önce başlayan ya da önceki günden gece yarısını aşıp gelen vardiya varsa. O gün "Rahat" ÖNERİLİR
               (günün türü; öğrencinin seçimi üstündür) ve plan önerisi o güne en çok tavan.h dakika yazar. Hiçbir kayıt taşınmaz ya da silinmez.
   UYGUN ARALIK: 08.00–23.00 arasında, vardiyadan 1 saat önce ve 1 saat sonra (gece çıkışında 7 saat sonra) boş bırakılarak kalan en uzun aralık.
               Saat hesabı duvar saatiyledir (yaz/kış saati geçişi günü değiştirmez); gün farkı tarihle sayılır. Sağlık önerisi değildir, yalnız plan içindir. */
(function () {
  'use strict';
  var g0 = typeof window !== 'undefined' ? window : globalThis;
  var CM = g0.CM = g0.CM || {};
  var SAAT = { g: [8, 16], a: [16, 24], n: [0, 8] }, AD = { g: 'Gündüz', a: 'Akşam', n: 'Gece', i: 'İzin' }, KOD = ['g', 'a', 'n'];
  var BANT = [480, 1380], PAY = 60, PAY_GECE = 420, TAVAN = { v: 120, h: 60 }, EN_HAFTA = 8, EN_GUN = 56;

  /* ---------- saf işlevler ---------- */
  function iki(n) { return (n < 10 ? '0' : '') + n; }
  function dkSaat(m) { return iki(Math.floor(m / 60)) + '.' + iki(m % 60); }
  function saatGecerli(s) { return Array.isArray(s) && s.length === 2 && s[0] === Math.round(s[0]) && s[1] === Math.round(s[1]) && s[0] >= 0 && s[0] <= 23 && s[1] >= 1 && s[1] <= 24 && s[0] !== s[1] % 24; }
  function saatAl(saat, k) { return saat && saatGecerli(saat[k]) ? saat[k] : SAAT[k]; }
  function asar(s) { return !!s && s[1] < s[0]; }                                        // gece yarısını aşar
  function etiket(k, s) { return k === 'i' || !s ? AD.i : AD[k] + ' ' + iki(s[0]) + '–' + iki(s[1]); }
  /* Haftalık dönen düzen → gün sırası (Pazartesi'den başlar). haftalar:['g','a','n'], izin:[0..6] (0 = Pazar) */
  function haftadanSira(haftalar, izin) {
    var L = [];
    (haftalar || []).forEach(function (k) { [1, 2, 3, 4, 5, 6, 0].forEach(function (gun) { L.push((izin || []).indexOf(gun) >= 0 ? 'i' : k); }); });
    return L;
  }
  /* Bir günün dolu aralıkları (dakika, 0–1440): o = o günün vardiyası, d = önceki günün vardiyası (ikisi de {k, s} ya da null) */
  function dolu(o, d) {
    var L = [];
    if (d && asar(d.s)) L.push([0, d.s[1] * 60]);
    if (o && o.s) L.push([o.s[0] * 60, asar(o.s) ? 1440 : o.s[1] * 60]);
    return L;
  }
  /* Çalışmaya uygun aralık → null (vardiya bilgisi yok) | {bos:true} (gün boyu serbest) | {yok:true} (aralık kalmıyor) | {bas, bit} dakika */
  function aralik(o, d) {
    if (!o) return null;
    var D = dolu(o, d), bos = [[BANT[0], BANT[1]]];
    if (!D.length) return { bos: true };
    D.forEach(function (x) {
      var gece = x[1] <= 720 && x[0] < 240, a = x[0] - PAY, b = x[1] + (gece ? PAY_GECE : PAY), Y = [];
      bos.forEach(function (f) {
        if (b <= f[0] || a >= f[1]) { Y.push(f); return; }
        if (a > f[0]) Y.push([f[0], a]);
        if (b < f[1]) Y.push([b, f[1]]);
      });
      bos = Y;
    });
    var en = null;
    bos.forEach(function (f) { if (f[1] - f[0] >= 30 && (!en || f[1] - f[0] > en[1] - en[0])) en = f; });
    return en ? { bas: en[0], bit: en[1] } : { yok: true };
  }
  function aralikYaz(a) { return !a ? '' : a.bos ? 'gün boyu serbest' : a.yok ? 'uygun aralık kalmıyor' : dkSaat(a.bas) + '–' + dkSaat(a.bit); }
  /* Kurulum durumundan kayıt üretir. st: {mod, haftalar, izin, simdi, gunler, bugunSira, saat, ilk, son, tavan}; bugun: 'ISO'; ekle(iso, n), haftaBasi(iso) → ISO
     → {kayit} | {hata:'…'} */
  function kayitYap(st, bugun, ekle, haftaBasi) {
    var sira, bas;
    if (st.mod === 'g') {
      sira = (st.gunler || []).filter(function (k) { return AD[k]; });
      if (!sira.length) return { hata: 'Sıraya en az bir gün ekle.' };
      if (sira.length > EN_GUN) return { hata: 'Sıra en çok ' + EN_GUN + '\u00a0gün olabilir.' };
      bas = ekle(bugun, -Math.max(0, Math.min(sira.length - 1, Math.round(+st.bugunSira || 0))));
    } else {
      var H = (st.haftalar || []).filter(function (k) { return SAAT[k]; });
      if (!H.length) return { hata: 'En az bir hafta ekle.' };
      if (H.length > EN_HAFTA) return { hata: 'Sıra en çok ' + EN_HAFTA + '\u00a0hafta olabilir.' };
      var izin = (st.izin || []).filter(function (x, i, L) { return x >= 0 && x <= 6 && L.indexOf(x) === i; });
      if (izin.length > 6) return { hata: 'Haftada en az bir çalışma günü kalsın.' };
      sira = haftadanSira(H, izin);
      bas = ekle(haftaBasi(bugun), -7 * Math.max(0, Math.min(H.length - 1, Math.round(+st.simdi || 0))));
    }
    if (!sira.some(function (k) { return k !== 'i'; })) return { hata: 'Sırada en az bir vardiya günü olsun.' };
    var saat = {}, ozel = false, i;
    for (i = 0; i < KOD.length; i++) {
      var s = st.saat && st.saat[KOD[i]];
      if (s && !saatGecerli(s)) return { hata: AD[KOD[i]] + ' vardiyasının başlangıç ve bitiş saati aynı olamaz.' };
      saat[KOD[i]] = s ? [s[0], s[1]] : SAAT[KOD[i]].slice();
      if (saat[KOD[i]][0] !== SAAT[KOD[i]][0] || saat[KOD[i]][1] !== SAAT[KOD[i]][1]) ozel = true;
    }
    var ilk = /^\d{4}-\d{2}-\d{2}$/.test(st.ilk || '') ? st.ilk : bugun, son = /^\d{4}-\d{2}-\d{2}$/.test(st.son || '') ? st.son : null;
    if (son && son < ilk) return { hata: 'Bitiş günü başlangıçtan önce olamaz.' };
    function tv(x, v) { return x === null ? null : (x >= 15 && x <= 600 ? Math.round(x) : v); }
    var k = { v: 1, acik: true, sira: sira, bas: bas, ilk: ilk, tavan: { v: tv(st.tavan ? st.tavan.v : undefined, TAVAN.v), h: tv(st.tavan ? st.tavan.h : undefined, TAVAN.h) },
      duzen: { mod: st.mod === 'g' ? 'g' : 'h', haftalar: (st.haftalar || []).slice(0, EN_HAFTA), izin: (st.izin || []).slice(0, 7), gunler: (st.gunler || []).slice(0, EN_GUN) } };
    if (son) k.son = son;
    if (ozel) k.saat = saat;
    return { kayit: k };
  }
  /* Yeni düzeni eskisinin üstüne koyar: eski düzen (açıksa ve daha erken başlıyorsa) 'onceki' olur, yeni başlangıçtan bir gün önce biter. En çok 5 halka. */
  function zincirle(yeni, eski, ekle) {
    if (eski && eski.acik && Array.isArray(eski.sira) && (eski.ilk || eski.bas) < yeni.ilk) {
      var e = JSON.parse(JSON.stringify(eski)), dun = ekle(yeni.ilk, -1), n = 1, x = e;
      if (!e.son || e.son > dun) e.son = dun;
      delete e.duzen;
      while (x.onceki) { if (++n > 4) { delete x.onceki; break; } x = x.onceki; }
      yeni.onceki = e;
    } else if (eski && eski.onceki) yeni.onceki = JSON.parse(JSON.stringify(eski.onceki));
    return yeni;
  }
  var saf = { SAAT: SAAT, AD: AD, TAVAN: TAVAN, etiket: etiket, haftadanSira: haftadanSira, dolu: dolu, aralik: aralik, aralikYaz: aralikYaz, kayitYap: kayitYap, zincirle: zincirle, saatGecerli: saatGecerli, asar: asar, dkSaat: dkSaat };
  CM.vardiya = { _saf: saf };
  if (!CM.ui || !CM.veri || !CM.destek || !CM.destek.vardiya) return;

  /* ---------- ekran ---------- */
  var ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih, D = CM.destek;
  var SIRA = [1, 2, 3, 4, 5, 6, 0];
  function kayit() { var v = (V.al('destek', {}) || {}).vardiya; return v && typeof v === 'object' ? v : null; }
  function acik() { var v = kayit(); return !!(v && v.acik); }
  function okulMu() { var p = (V.al('profil', {}) || {}).program || ''; return p === 'lgs' || p === 'yks' || p === 'msu'; }
  function gun(iso) { return D.vardiya(iso); }
  function gunAralik(iso) { var o = gun(iso); return o ? aralik(o, gun(T.ekle(iso, -1))) : null; }
  function tavanAl(iso) {
    var o = gun(iso), v = kayit(), t = v && v.tavan && typeof v.tavan === 'object' ? v.tavan : TAVAN;
    if (!o) return null;
    return o.hafif ? (t.h === null ? null : (t.h >= 15 ? t.h : TAVAN.h)) : o.k !== 'i' ? (t.v === null ? null : (t.v >= 15 ? t.v : TAVAN.v)) : null;
  }
  /* Bir günün tek satırlık açıklaması: "Akşam 16–24 · uygun aralık 08.00–15.00" */
  function gunYaz(iso) {
    var o = gun(iso); if (!o) return '';
    var a = gunAralik(iso), m = etiket(o.k, o.s);
    if (o.k !== 'i' && asar(o.s)) m += ' (ertesi sabah biter)';
    if (a && !(o.k === 'i' && a.bos)) m += ' · ' + (a.bos || a.yok ? aralikYaz(a) : 'uygun aralık ' + aralikYaz(a));
    return m;
  }

  /* plan.js · öneri: haftanın g. günü (0 = Pazar) için bu haftanın vardiyasına göre en çok kaç dakika; sınır yoksa null */
  CM.vardiya.tavan = function (g) { return tavanAl(T.ekle(T.haftaBasi(T.bugun()), SIRA.indexOf(g))); };
  CM.vardiya.oneriNotu = function () {
    var hb = T.haftaBasi(T.bugun()), var_ = false, i;
    for (i = 0; i < 7; i++) if (tavanAl(T.ekle(hb, i)) != null) var_ = true;
    return var_ ? 'Vardiya günlerine daha az süre yazıldı. Plan kendiliğinden değişmez; vardiyan değişirse öneriyi yeniden al.' : '';
  };
  /* plan.js · şablonda gün kutusu: o günün vardiyası, uygun aralık, plan önerilen süreyi aşıyorsa sakin not. g: {iso, planDk} */
  CM.vardiya.gunEk = function (g) {
    var o = g && g.iso ? gun(g.iso) : null; if (!o) return null;
    var t = tavanAl(g.iso), asim = t != null && g.planDk > t;
    return el('div', { class: 'yigin sik vr-gun' },
      el('span', { class: 'ikincil' }, gunYaz(g.iso) + (o.hafif ? ' · gece çıkışı' : '')),
      asim ? el('span', { class: 'ikincil' }, 'Plan ' + g.planDk + '\u00a0dk; bu gün için ' + t + '\u00a0dk önerilir. Dilersen bloğu başka güne al.') : null);
  };

  function kapat() {
    var eski = JSON.parse(JSON.stringify(kayit()));
    return V.degistir('destek', function (d) { if (d.vardiya) d.vardiya.acik = false; }, {}).then(function () {
      ui.bildir('Vardiya düzeni kapatıldı. Plan eskisi gibi çalışır.', { geriAl: function () { V.degistir('destek', function (d) { d.vardiya = eski; }, {}).then(function () { CM.ekran.yenile(); }); } });
      CM.ekran.yenile();
    });
  }
  function girisSatir() {
    return el('div', { class: 'ayar-satir vr-giris' },
      el('div', el('span', 'Vardiyalı çalışıyorum'), el('small', 'Vardiyanı yaz; plan her gün için çalışmaya uygun aralığı göstersin.')),
      ui.dugme('Vardiyamı yaz', { tur: 'ikinci', sinif: 'kucuk', tikla: function () { kurulum(); } }));
  }
  /* plan.js · "Müsait olmadığım günler" bölümünün içindeki giriş: yalnız okul sınavı profilinde ve vardiya kapalıyken (öne çıkmaz). */
  CM.vardiya.giris = function () { return okulMu() && !acik() && !(CM.kucukMu && CM.kucukMu(V.al('profil', {}) || {})) ? girisSatir() : null; };      // 18 yaşından küçükte çıkmaz
  /* plan.js · Haftalık plan ekranındaki kart: açıkken bugünden başlayarak yedi günün vardiyaları; kapalıyken (yetişkin profilinde) tek sakin satır. */
  CM.vardiya.kart = function () {
    if (!acik()) return okulMu() ? null : el('section', { class: 'kart', 'aria-label': 'Vardiya düzeni' }, girisSatir());
    var bugun = T.bugun(), b = gun(bugun), v = kayit(), L = [], i;
    for (i = 0; i < 7; i++) L.push(T.ekle(bugun, i));                                   // bugünden başlayarak yedi gün
    var kart = el('section', { class: 'kart', 'aria-label': 'Vardiya düzenin' },
      el('div', { class: 'kart-ust' }, ui.baslik('saat', 'Vardiya düzenin'), b ? ui.rozet('Bugün: ' + etiket(b.k, b.s), b.k === 'i' ? 'iyi' : 'mavi') : null));
    if (!L.some(function (iso) { return !!gun(iso); })) {
      kart.appendChild(el('p', { class: 'ikincil' }, v.son && bugun > v.son ? 'Vardiya düzenin ' + T.trTarih(v.son, { yil: true }) + ' günü bitti.' : 'Vardiya düzenin ' + T.trTarih(v.ilk || v.bas, { yil: true }) + ' günü başlıyor.'));
    } else {
      kart.appendChild(el('div', { class: 'liste' }, L.map(function (iso) {
        var o = gun(iso), a = gunAralik(iso);
        return el('div', { class: 'satir' + (iso === bugun ? ' vr-bugun' : '') },
          el('span', { class: 'satir-govde' },
            el('span', { class: 'satir-baslik' }, T.gunAd(iso) + (iso === bugun ? ' (bugün)' : ' · ' + T.trTarih(iso, { kisa: true }))),
            el('span', { class: 'satir-alt' }, !o ? 'Vardiya yok' : (a.bos ? 'Gün boyu serbest' : a.yok ? 'Uygun aralık kalmıyor; kısa bir tekrar yeter' : 'Çalışmaya uygun aralık ' + aralikYaz(a)) + (o.hafif ? ' · gece çıkışı: rahat gün önerilir' : ''))),
          el('span', { class: 'satir-sag rakam' }, o ? etiket(o.k, o.s) : '–'));
      })));
    }
    kart.appendChild(ui.neden('Vardiya, başladığı güne yazılır.', el('div', { class: 'yigin sik' },
      el('p', '16–24 o gün başlar, gece yarısı biter. 00–08 gece yarısı başlar, yazıldığı günün sabahı biter (“Salı 00–08”: Pazartesi’yi Salı’ya bağlayan gece). 22–06 gibi vardiya başladığı güne yazılır.'),
      el('p', 'Uygun aralık 08.00–23.00 arasında, vardiyanın öncesi ve sonrası dinlenme payı bırakılarak bulunur. Gece çıkışı günlerinde Bugün “Rahat” önerir. Hepsi öneridir: kendi seçimin üstündür, kaydın silinmez.')), { ad: 'Hangi gün, hangi aralık?' }));
    kart.appendChild(el('div', { class: 'dugmeler' },
      ui.dugme('Düzeni değiştir', { tur: 'ikinci', simge: 'kalem', tikla: function () { kurulum(); } }),
      ui.dugme('Vardiyayı kapat', { tur: 'sade', tikla: kapat })));
    return kart;
  };

  /* ---------- kurulum: üç kısa adım, tek pencere ---------- */
  function kurulum() {
    var bugun = T.bugun(), eski = kayit(), dz = eski && eski.duzen && typeof eski.duzen === 'object' ? eski.duzen : {};
    function dizi(x, v) { return Array.isArray(x) && x.length ? x.slice() : v; }
    var st = {
      mod: dz.mod === 'g' ? 'g' : 'h', haftalar: dizi(dz.haftalar, ['g', 'a', 'n']).filter(function (k) { return SAAT[k]; }), izin: Array.isArray(dz.izin) ? dz.izin.slice() : [0], simdi: 0,
      gunler: dizi(dz.gunler, ['g', 'g', 'a', 'a', 'n', 'n', 'i', 'i']).filter(function (k) { return AD[k]; }), bugunSira: 0,
      saat: { g: saatAl(eski && eski.saat, 'g').slice(), a: saatAl(eski && eski.saat, 'a').slice(), n: saatAl(eski && eski.saat, 'n').slice() },
      ilk: bugun, son: eski && eski.son && eski.son >= bugun ? eski.son : '', tavan: { v: eski && eski.tavan ? eski.tavan.v : TAVAN.v, h: eski && eski.tavan ? eski.tavan.h : TAVAN.h }
    };
    if (st.tavan.v === undefined) st.tavan.v = TAVAN.v; if (st.tavan.h === undefined) st.tavan.h = TAVAN.h;
    /* Var olan düzen sürüyorsa "şimdi neredeyim" ondan okunur. */
    if (eski && eski.acik && Array.isArray(eski.sira) && eski.sira.length && T.gecerli(eski.bas)) {
      var yer = ((T.gunFark(bugun, eski.bas) % eski.sira.length) + eski.sira.length) % eski.sira.length;
      if (st.mod === 'g' && yer < st.gunler.length) st.bugunSira = yer;
      if (st.mod === 'h' && Math.floor(yer / 7) < st.haftalar.length) st.simdi = Math.floor(yer / 7);
    }
    var adim = 1, govde = el('div', { class: 'yigin' }), hata = el('p', { class: 'uyari-satir', role: 'alert' }), p;
    function ad(k) { return etiket(k, st.saat[k]); }
    function ekleDugmeleri(kodlar, fn) {
      return (ui.cipDuzen || Object)(el('div', { class: 'cipler', role: 'group', 'aria-label': 'Sıraya ekle' }, kodlar.map(function (k, i) {
        return el('button', { type: 'button', class: 'cip', 'aria-label': ad(k) + ' ekle', onclick: function () { fn(k); ciz('.vr-ekle .cip', i); } }, ui.simge('arti', { boyut: 18 }), ad(k));
      })));
    }
    function saatSec(k, i) {
      var S = []; for (var h = i ? 1 : 0; h <= (i ? 24 : 23); h++) S.push([String(h), iki(h) + '.00']);
      return ui.secim({ etiket: AD[k] + ' vardiyası ' + (i ? 'bitiş' : 'başlangıç') + ' saati', secenekler: S, secili: String(st.saat[k][i]), degisti: function (v) { st.saat[k][i] = +v; } });
    }
    function adim1() {
      return [
        ui.alan('Vardiyan nasıl dönüyor?', ui.cipSecim({ etiket: 'Dönüş düzeni', secili: st.mod, secenekler: [['h', 'Haftalık'], ['g', 'Gün gün']], degisti: function (v) { if (v) st.mod = v; } }),
          { ipucu: 'Haftalık: bütün hafta aynı vardiya. Gün gün: 2 gündüz, 2 gece, 2 izin gibi. Hep aynı vardiyadaysan “Haftalık”ı seç, sonraki adımda tek hafta bırak.' }),
        ui.akordeon('Vardiya saatleri (08–16 · 16–24 · 00–08)', [
          el('p', { class: 'ikincil' }, 'Saatlerin farklıysa değiştir. Gece yarısını aşan vardiya (örnek: 22.00–06.00) başladığı güne yazılır.'),
          el('div', { class: 'form-izgara' }, [].concat.apply([], KOD.map(function (k) { return [ui.alan(AD[k] + ' başlar', saatSec(k, 0)), ui.alan(AD[k] + ' biter', saatSec(k, 1))]; })))]),
        el('p', { class: 'ikincil' }, '16–24 o gün başlar, gece yarısı biter. 00–08 gece yarısı başlar; yazıldığı günün sabahı biter.')];
    }
    function siraCipleri(L, adlandir) {
      return L.length ? el('ol', { class: 'cipler vr-sira', 'aria-label': 'Sıran', style: 'list-style:none;margin:0;padding:0' }, L.map(function (k, i) { return el('li', { class: 'rozet' + (k === 'i' ? ' iyi' : '') }, adlandir(i) + ad(k)); })) : el('p', { class: 'ikincil' }, 'Sıra boş. Aşağıdan ekle.');
    }
    function adim2() {
      if (st.mod === 'g') {
        if (st.bugunSira >= st.gunler.length) st.bugunSira = 0;
        return [
          ui.alan('Gün sıran (' + st.gunler.length + '\u00a0gün, sonra başa döner)', siraCipleri(st.gunler, function (i) { return (i + 1) + '. gün: '; })),
          el('div', { class: 'vr-ekle' }, ekleDugmeleri(['g', 'a', 'n', 'i'], function (k) { if (st.gunler.length < EN_GUN) st.gunler.push(k); })),
          el('div', { class: 'dugmeler' },
            ui.dugme('Son günü çıkar', { tur: 'sade', sinif: 'kucuk', tikla: function () { st.gunler.pop(); ciz('.vr-ekle .cip'); } }),
            ui.dugme('Sırayı boşalt', { tur: 'sade', sinif: 'kucuk', tikla: function () { st.gunler = []; ciz('.vr-ekle .cip'); } })),
          st.gunler.length ? ui.alan('Bugün sıranın kaçıncı günü?', ui.secim({ etiket: 'Bugün sıranın kaçıncı günü', secili: String(st.bugunSira), secenekler: st.gunler.map(function (k, i) { return [String(i), (i + 1) + '. gün · ' + ad(k)]; }), degisti: function (v) { st.bugunSira = +v; } }),
            { ipucu: 'Sıranın ortasındaysan bugünkü yerini seç; gerisi kendiliğinden hesaplanır.' }) : null];
      }
      if (st.simdi >= st.haftalar.length) st.simdi = 0;
      return [
        ui.alan('Hafta sıran (' + st.haftalar.length + '\u00a0hafta, sonra başa döner)', siraCipleri(st.haftalar, function (i) { return (i + 1) + '. hafta: '; })),
        el('div', { class: 'vr-ekle' }, ekleDugmeleri(KOD, function (k) { if (st.haftalar.length < EN_HAFTA) st.haftalar.push(k); })),
        el('div', { class: 'dugmeler' }, ui.dugme('Son haftayı çıkar', { tur: 'sade', sinif: 'kucuk', tikla: function () { st.haftalar.pop(); ciz('.vr-ekle .cip'); } })),
        ui.alan('İzin günlerin', ui.cipSecim({ etiket: 'İzin günleri', coklu: true, secili: st.izin, secenekler: SIRA.map(function (g) { return [g, T.GUN_KISA[g], T.GUN[g]]; }), degisti: function (v) { st.izin = v; } })),
        st.haftalar.length ? ui.alan('Bu hafta hangisindesin?', ui.cipSecim({ etiket: 'Bu haftaki vardiya', secili: st.simdi, secenekler: st.haftalar.map(function (k, i) { return [i, (st.haftalar.length > 1 ? (i + 1) + '.\u00a0hafta · ' : '') + ad(k).replace(/ /g, '\u00a0').replace('–', '\u2060–\u2060')]; }), degisti: function (v) { if (v != null) st.simdi = v; } })) : null];
    }
    function adim3() {
      var r = kayitYap(st, bugun, T.ekle, T.haftaBasi), on = el('div', { class: 'liste', role: 'group', 'aria-label': 'Önümüzdeki günler' });
      function onizle() {
        ui.bosalt(on);
        var rr = kayitYap(st, bugun, T.ekle, T.haftaBasi); if (!rr.kayit) return;
        var k = rr.kayit, bas = k.ilk, i;
        function al(iso) {
          if (iso < k.ilk || (k.son && iso > k.son)) return null;
          var kod = k.sira[((T.gunFark(iso, k.bas) % k.sira.length) + k.sira.length) % k.sira.length];
          return { k: kod, s: SAAT[kod] ? saatAl(k.saat, kod) : null };
        }
        for (i = 0; i < 10; i++) {
          var iso = T.ekle(bas, i), o = al(iso);
          if (!o) break;
          on.appendChild(el('div', { class: 'satir' }, el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, T.trTarih(iso, { gun: true })), el('span', { class: 'satir-alt' }, aralikYaz(aralik(o, al(T.ekle(iso, -1)))))), el('span', { class: 'satir-sag rakam' }, etiket(o.k, o.s))));
        }
      }
      var ilk = ui.girdi({ tur: 'date', deger: st.ilk, min: T.ekle(bugun, -60), max: T.ekle(bugun, 366) }), son = ui.girdi({ tur: 'date', deger: st.son, min: bugun, max: T.ekle(bugun, 1100) });
      ilk.addEventListener('change', function () { st.ilk = T.gecerli(ilk.value) ? ilk.value : bugun; onizle(); });
      son.addEventListener('change', function () { st.son = T.gecerli(son.value) ? son.value : ''; onizle(); });
      function tavanSec(alan, adi) {
        return ui.secim({ etiket: adi, secili: st.tavan[alan] === null ? '' : String(st.tavan[alan]), secenekler: [['30', '30 dk'], ['45', '45 dk'], ['60', '1 saat'], ['90', '1 sa 30 dk'], ['120', '2 saat'], ['180', '3 saat'], ['', 'Sınır koyma']], degisti: function (v) { st.tavan[alan] = v === '' ? null : +v; } });
      }
      onizle();
      return [
        r.hata ? ui.bilgi(r.hata + ' Geri dönüp düzelt.', 'uyari') : null,
        el('div', { class: 'form-izgara' }, ui.alan('Başlangıç günü', ilk), ui.alan('Bitiş günü (isteğe bağlı)', son)),
        ui.alan('Önümüzdeki günler · çalışmaya uygun aralık', on),
        ui.akordeon('Plan önerisinde günlük en çok süre', [
          el('div', { class: 'form-izgara' }, ui.alan('Vardiya günü', tavanSec('v', 'Vardiya günü en çok')), ui.alan('Gece çıkışı günü', tavanSec('h', 'Gece çıkışı günü en çok'))),
          el('p', { class: 'ikincil' }, 'Yalnız “Planı benim için öner” bu sınırı kullanır; elle yazdığın bloklara dokunulmaz.')]),
        el('p', { class: 'ikincil' }, 'Kaydedince planın değişmez; yalnız öneriler vardiyana uyar. İstediğin zaman kapatabilirsin.')];
    }
    function ciz(odakSec, sira) {
      ui.bosalt(govde); hata.textContent = '';
      govde.appendChild(el('p', { class: 'ikincil rakam', 'aria-live': 'polite' }, 'Adım ' + adim + ' / 3'));
      (adim === 1 ? adim1() : adim === 2 ? adim2() : adim3()).forEach(function (x) { if (x) govde.appendChild(x); });
      govde.appendChild(hata);
      if (p) {
        var B = p.alt.querySelectorAll('button'); B[0].textContent = adim === 1 ? 'Vazgeç' : 'Geri'; B[1].textContent = adim === 3 ? 'Kaydet' : 'Devam';
        var o = odakSec ? govde.querySelectorAll(odakSec)[sira || 0] : p.dialog.querySelector('h2');
        if (o && o.focus) { try { o.focus(); } catch (e) { /* yok say */ } }
      }
    }
    function ileri() {
      if (adim === 1) { for (var i = 0; i < KOD.length; i++) if (!saatGecerli(st.saat[KOD[i]])) { hata.textContent = AD[KOD[i]] + ' vardiyasının başlangıç ve bitiş saati aynı olamaz.'; return false; } adim = 2; ciz(); return false; }
      var r = kayitYap(st, bugun, T.ekle, T.haftaBasi);
      if (adim === 2) { if (r.hata) { hata.textContent = r.hata; return false; } adim = 3; ciz(); return false; }
      if (r.hata) { hata.textContent = r.hata; return false; }
      var yedek = eski ? JSON.parse(JSON.stringify(eski)) : null;
      return V.degistir('destek', function (d) { d.vardiya = zincirle(r.kayit, d.vardiya && typeof d.vardiya === 'object' ? d.vardiya : null, T.ekle); }, {}).then(function () {
        ui.bildir('Vardiya düzenin kaydedildi. Planın değişmedi; öneriler vardiyana uyar.', { geriAl: function () { V.degistir('destek', function (d) { if (yedek) d.vardiya = yedek; else delete d.vardiya; }, {}).then(function () { CM.ekran.yenile(); }); } });
        CM.ekran.yenile();
      });
    }
    ciz();
    p = ui.pencere({
      baslik: 'Vardiya düzenin', icerik: govde,
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', tikla: function () { if (adim === 1) return undefined; adim--; ciz(); return false; } }, { ad: 'Devam', tur: 'ana', tikla: ileri }]
    });
    return p;
  }
  CM.vardiya.kurulum = kurulum;
})();
