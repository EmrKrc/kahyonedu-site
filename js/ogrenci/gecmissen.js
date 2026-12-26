/* Kahyon Çalışma Masası · "Geçmiş sen" (kendinle kıyas) + "Gelecekteki bana not" (zaman kapsülü).
   YALNIZ öğrencinin kendi kayıtlarından hesaplanır; başkasıyla kıyas, sıralama ya da puan yoktur. Yeni ölçüt kaydı tutmaz.
   Karşılaştırma: son W gün ile önceki W gün (W en çok 30; kayıt süresi 14-59 gün ise W = kayıt süresinin yarısı).
   Ölçütler: çalışma süresi (gunler), çözülen soru (test ve denemeler: d+y), doğru oranı (testler), tamamlanan konu (konular: d>0, son tarih pencerede).
   En çok gelişen tek konu: iki pencerede de en az 5 soru çözülmüş konular arasında doğru oranı en az 10 puan artan en büyük artış.
   Düşüşte suçlama, kırmızı ya da sıralama yok. Veri yetersizse (kayıt <14 gün) tek cümle.
   Zaman kapsülü: kapsul[] = {id, metin, yazildi:'ISO', ac:'ISO' (yazıldıktan 30 gün sonra), acildi:'ISO'|null}; tek etkin not (açılmamış en yeni).
   Saklama CM.veri'nin 'kapsul' dizisi: eşitlemeyle diğer cihazlara gider; veli/öğretmen özetine, paylaşıma ve karneye GİTMEZ. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  if (!ui || !V || !S || !CM.ekran) return;
  var G = CM.gecmisSen = CM.gecmisSen || {};
  var MIN_GUN = 14, TAM = 30, MIN_SORU = 5, ESIK = 0.10, DUSUS = 0.8, KAPSUL_GUN = 30;

  function liste(ad) { var L = V.al(ad, []); return Array.isArray(L) ? L : []; }
  function gt(x) { return typeof x === 'string' && T.gecerli(x) ? x : null; }
  function gun10(x) { return String(x || '').slice(0, 10); }
  function yuzde(x) { return Math.round(x * 100); }

  /* ---------- hesap ---------- */
  function ilkKayit() {
    var en = null;
    function al(iso) { iso = gun10(iso); if (T.gecerli(iso) && (!en || iso < en)) en = iso; }
    var g = V.al('gunler', {}) || {};
    Object.keys(g).forEach(function (k) { if (g[k] && g[k].dk > 0) al(k); });
    liste('testler').forEach(function (t) { if (t) al(t.tarih); });
    liste('denemeler').forEach(function (k) { if (denemeSoru(k) > 0) al(k.tarih); });
    var K = V.al('konular', {}) || {};
    Object.keys(K).forEach(function (id) { if (K[id] && K[id].d > 0) al(K[id].son); });
    return en;
  }
  function denemeSoru(k, bossuz) { var n = 0; if (k && k.sonuc) Object.keys(k.sonuc).forEach(function (kod) { var r = k.sonuc[kod] || {}; n += (+r.d || 0) + (+r.y || 0) + (bossuz ? 0 : +r.b || 0); }); return n; }
  function pencereOlc(bas, bit) {
    var o = { dk: 0, soru: 0, tsoru: 0, dogru: 0, yanlis: 0, oran: null, konu: 0, konuOran: {} };
    var g = V.al('gunler', {}) || {};
    Object.keys(g).forEach(function (k) { if (k >= bas && k <= bit && g[k] && g[k].dk > 0) o.dk += g[k].dk; });
    liste('testler').forEach(function (t) {
      var k = t && gun10(t.tarih); if (!k || k < bas || k > bit) return;
      var d = +t.d || 0, y = +t.y || 0, n = d + y + (+t.b || 0); o.dogru += d; o.yanlis += y; o.soru += d + y; o.tsoru += n;
      var anahtar = t.konu ? 'k:' + t.konu : (t.ders ? 'd:' + t.ders : null);
      if (anahtar) { var c = o.konuOran[anahtar] || (o.konuOran[anahtar] = { d: 0, n: 0 }); c.d += d; c.n += n; }
    });
    if (o.tsoru >= MIN_SORU) o.oran = o.dogru / o.tsoru;      // başarı her ekranda aynı: doğru / (doğru + yanlış + boş)
    liste('denemeler').forEach(function (k) { var g = k && gun10(k.tarih); if (g && g >= bas && g <= bit) o.soru += denemeSoru(k, true); });      // bu kartta boşlar sayılmaz; oran testlerden kalır (337)
    var K = V.al('konular', {}) || {};
    Object.keys(K).forEach(function (id) { var k = K[id]; if (k && k.d > 0 && typeof k.son === 'string' && k.son >= bas && k.son <= bit) o.konu++; });
    return o;
  }
  function anahtarAd(a) {
    if (a.indexOf('k:') === 0) { var k = S.konu(a.slice(2)); return k && k.ad ? k.ad : null; }
    return S.dersAd(a.slice(2)) || null;
  }
  /* → null (kayıt yetersiz) ya da {W, son, once, gelisen:{ad,once,son}|null, az:bool} */
  G.hesap = function () {
    var bugun = T.bugun(), ilk = ilkKayit();
    if (!ilk) return null;
    var sure = T.gunFark(bugun, ilk) + 1;
    if (sure < MIN_GUN) return null;
    var W = Math.min(TAM, Math.floor(sure / 2));
    var son = pencereOlc(T.ekle(bugun, -(W - 1)), bugun), once = pencereOlc(T.ekle(bugun, -(2 * W - 1)), T.ekle(bugun, -W));
    if (once.dk <= 0 && once.soru <= 0 && once.konu <= 0) return null;
    var en = null;
    Object.keys(son.konuOran).forEach(function (a) {
      var s = son.konuOran[a], o = once.konuOran[a]; if (!o) return;
      var sn = s.n, on = o.n; if (sn < MIN_SORU || on < MIN_SORU) return;
      var fark = s.d / sn - o.d / on; if (fark < ESIK) return;
      var ad = anahtarAd(a); if (!ad) return;
      if (!en || fark > en.fark) en = { ad: ad, fark: fark, once: o.d / on, son: s.d / sn };
    });
    return { W: W, son: son, once: once, gelisen: en, az: once.dk > 0 && son.dk < once.dk * DUSUS };
  };
  function oncekiAd(W) { return W >= TAM ? 'Bir ay önce' : W >= 14 ? 'Birkaç hafta önce' : 'Bir hafta önce'; }
  function buDonem(W) { return W >= TAM ? 'Bu ay' : 'Son günlerde'; }
  /* Gelişen konunun yüzdesi sayarak artar (yalnız hareket azaltılmamışsa, sayfa oturumunda bir kez; son değer metinde baştan yazılıdır). */
  var sayildi = {};
  function hareketVar() { try { return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return true; } }
  function sayaAnimle(span, bas, son, anahtar) {
    if (!hareketVar() || sayildi[anahtar] || !window.requestAnimationFrame) return;
    sayildi[anahtar] = 1;
    var t0 = null, sure = 900;
    function adim(t) {
      if (!span.isConnected && t0 !== null) return;
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / sure), e = 1 - Math.pow(1 - p, 3);
      span.textContent = '%' + Math.round(bas + (son - bas) * e);
      if (p < 1) window.requestAnimationFrame(adim); else span.textContent = '%' + son;
    }
    span.textContent = '%' + bas; window.requestAnimationFrame(adim);
  }
  function gelisenMetin(h) {
    var e = h.gelisen; if (!e) return null;
    var o = yuzde(e.once), s = yuzde(e.son), sp = el('span', { class: 'gs-yuzde rakam' }, '%' + s);
    sayaAnimle(sp, o, s, e.ad + ':' + o + ':' + s);
    return el('span', null, oncekiAd(h.W) + ' “' + e.ad + '” konusunda doğru oranın %' + o + ' idi; bugün ', sp, '. Zorlandığın şey güçlü yanın oluyor.');
  }
  function azMetin(h) { return buDonem(h.W) + ' biraz daha az çalıştın; olur. Bugün 15 dakikayla başlamak yeter.'; }
  var YETERSIZ = 'Bir ay sonra burada kendi ilerlemeni göreceksin.';
  function oran(o) { return o.oran == null ? '—' : '%' + yuzde(o.oran); }

  /* ---------- Gelişimin: 7 · 30 · 90 gün (Analiz ekranının üstündeki kart) ----------
     Yalnız kendi geçmişi: son W gün, aynı uzunluktaki önceki dönemle yan yana. Yeni kayıt tutulmaz; seçilen dönem yalnız bu cihazda (hızlı ayar).
     Soru sayısı karnedeki ölçütle aynıdır: test ve denemelerdeki doğru + yanlış + boş. Başarı yalnız testlerden: doğru / testteki soru.
     "Tekrar edilen konu" grafiği yoktur: masa her konunun yalnız SON tarihini saklar, eski dönem hep eksik görünürdü. */
  var GEL = { 7: { dilim: 7, gun: 1 }, 30: { dilim: 5, gun: 6 }, 90: { dilim: 6, gun: 15 } }, GEL_AD = 'gelisimGun';
  G.gelisim = function (W) {
    var y = GEL[W] || GEL[7], bugun = T.bugun(), ilk = ilkKayit(), i;
    W = y.dilim * y.gun;
    var o = { W: W, kayit: ilk ? T.gunFark(bugun, ilk) + 1 : 0, dilimler: [], son: null, once: null };
    var bas = T.ekle(bugun, -(W - 1)), oBas = T.ekle(bugun, -(2 * W - 1));
    function bosOlc() { return { dk: 0, gun: 0, soru: 0, tsoru: 0, dogru: 0 }; }
    o.son = bosOlc(); o.once = o.kayit >= 2 * W ? bosOlc() : null;   // önceki dönemin tamamı kayıtlı değilse kıyas yapılmaz
    for (i = 0; i < y.dilim; i++) { var x = bosOlc(); x.bas = T.ekle(bas, i * y.gun); x.bit = T.ekle(x.bas, y.gun - 1); o.dilimler.push(x); }
    function yere(k, fn) {
      if (!T.gecerli(k) || k < oBas || k > bugun) return;
      if (k < bas) { if (o.once) fn(o.once); return; }
      fn(o.son); fn(o.dilimler[Math.min(y.dilim - 1, Math.floor(T.gunFark(k, bas) / y.gun))]);
    }
    var g = V.al('gunler', {}) || {};
    Object.keys(g).forEach(function (k) { var dk = g[k] && +g[k].dk; if (dk > 0) yere(k, function (x) { x.dk += dk; x.gun++; }); });
    liste('testler').forEach(function (t) {
      if (!t) return; var d = +t.d || 0, n = d + (+t.y || 0) + (+t.b || 0);
      if (n > 0) yere(gun10(t.tarih), function (x) { x.dogru += d; x.soru += n; x.tsoru += n; });
    });
    /* Deneme soruları testlere kopyalanmaz; karnedeki gibi burada da soru sayısına girer (337). Başarı yalnız testlerden: denemeye giren haftanın yüzdesi düşmüş görünmesin (Analiz'deki eğilim de testlerden). */
    liste('denemeler').forEach(function (k) { var n = denemeSoru(k); if (n > 0) yere(gun10(k.tarih), function (x) { x.soru += n; }); });
    return o;
  };
  function saat(dk) { return ui.sayi(Math.round(dk / 6) / 10); }
  function basari(x) { return x.tsoru >= MIN_SORU ? x.dogru / x.tsoru : null; }
  G.gelisimKart = function () {
    var W = +V.hizli.al(GEL_AD, 7); if (!GEL[W]) W = 7;
    var o = G.gelisim(W), kart = el('section', { class: 'kart gs-gelisim', 'aria-label': 'Gelişimin' });
    kart.appendChild(el('div', { class: 'kart-ust' }, ui.baslik('filiz', 'Gelişimin'),
      ui.cipSecim({ etiket: 'Gelişim dönemi', secili: W, secenekler: [[7, '7 gün'], [30, '30 gün'], [90, '90 gün']], degisti: function (v) {
        if (!v) return; V.hizli.koy(GEL_AD, v); CM.ekran.yenile();
        var b = document.querySelector('#ekranKap .gs-gelisim .cip[aria-pressed="true"]'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      } })));
    if (W > 7 && o.kayit < W / 2) {   // az veride grafik çizilmez
      var kucuk = W === 90 && o.kayit >= 15 ? 30 : 7;
      kart.appendChild(el('p', null, W + ' günlük görünüm için kaydın henüz az (' + o.kayit + '\u00a0gün). ' + kucuk + ' günlüğe bak.'));
      return kart;
    }
    if (!o.son.dk && !o.son.soru) { kart.appendChild(el('p', null, 'Bu dönemde kayıt yok. Bugün kısa bir çalışmayla başlamak yeter.')); return kart; }
    function ad(x, i) { return W === 7 ? T.gunAd(x.bas, true) : T.trTarih(x.bas, { kisa: true }); }
    function uzun(x) { return W === 7 ? T.trTarih(x.bas, { gun: true }) : T.trTarih(x.bas) + ' – ' + T.trTarih(x.bit); }
    function ozet(simdi, once) { return 'Bu dönem: ' + simdi + (once == null ? '' : ' · önceki ' + W + '\u00a0gün: ' + once); }
    function grafik(baslik, birim, degerler, yaz, oz) {
      return ui.cubukGrafik({ baslik: baslik, birim: birim, degerYaz: yaz, ozet: oz, veri: o.dilimler.map(function (x, i) {
        return { ad: ad(x, i), uzunAd: uzun(x), deger: degerler[i], tur: i === o.dilimler.length - 1 ? 'vurgu' : null };
      }) });
    }
    var D = o.dilimler, kisa = W === 7, s = o.son, p = o.once, cizim = [];
    if (s.dk) {
      cizim.push(grafik(kisa ? 'Çalışma süresi (dakika)' : 'Çalışma süresi (saat)', kisa ? 'dakika' : 'saat', D.map(function (x) { return x.dk; }), kisa ? function (v) { return String(Math.round(v)); } : saat, ozet(T.dkYaz(s.dk), p && T.dkYaz(p.dk))));
      if (!kisa) cizim.push(grafik('Çalıştığın gün', 'gün', D.map(function (x) { return x.gun; }), String, ozet(s.gun + '\u00a0gün', p && p.gun + '\u00a0gün')));
    }
    if (s.soru) {
      cizim.push(grafik('Çözdüğün soru', 'soru', D.map(function (x) { return x.soru; }), String, ozet(ui.sayi(s.soru), p && ui.sayi(p.soru))));
      var bs = basari(s), bp = p ? basari(p) : null;
      if (bs != null) cizim.push(grafik('Test başarın (doğru / testteki bütün sorular)', 'yüzde', D.map(function (x) { var b = basari(x); return b == null ? 0 : yuzde(b); }), function (v) { return v ? '%' + v : 'az kayıt'; }, ozet('%' + yuzde(bs), bp == null ? null : '%' + yuzde(bp))));
    }
    kart.appendChild(el('div', { class: 'gs-grafikler' + (W === 90 ? ' gs-alti' : '') }, cizim));
    if (!p) kart.appendChild(el('p', { class: 'ikincil' }, 'Önceki ' + W + ' günle kıyas, kaydın ' + 2 * W + ' güne ulaşınca görünür.'));
    return kart;
  };

  /* ---------- zaman kapsülü ---------- */
  function kapsullar() { return liste('kapsul').filter(function (k) { return k && typeof k.metin === 'string' && k.id; }); }
  function etkin() {
    var L = kapsullar().filter(function (k) { return !k.acildi; });
    L.sort(function (a, b) { return String(b.yazildi || '').localeCompare(String(a.yazildi || '')); });
    return L[0] || null;
  }
  G.etkinNot = etkin;
  function hazir(k) { return !!k && !k.acildi && gt(k.ac) && k.ac <= T.bugun(); }
  function gunYaz(iso) { return gt(iso) ? T.trTarih(iso, { yil: true, gun: true }) : ''; }
  function yenile() { CM.ekran.yenile(); }

  function notPencere(k) {
    var metin = ui.metinAlani({ satir: 6, en: 600, yer: 'Bir ay sonraki sana birkaç cümle yaz: bugün ne hissediyorsun, neyi başarmak istiyorsun?', deger: k ? k.metin : '' });
    metin.setAttribute('aria-label', 'Gelecekteki bana not');
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    var bugun = T.bugun();
    ui.pencere({
      baslik: k ? 'Notu düzenle' : 'Gelecekteki bana not',
      icerik: [el('p', null, 'Not ' + KAPSUL_GUN + '\u00a0gün sonra Bugün ekranında “Bir ay önceki senden not var” diye açılır. Aynı anda tek not durur.'),
        ui.alan('Notun', metin),
        el('p', { class: 'ikincil' }, 'Yalnız bu cihazda ve kendi bağladığın cihazlarda durur; veliye, öğretmene ya da paylaşıma gitmez.'), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: k ? 'Kaydet' : 'Notu sakla', tur: 'ana', tikla: function () {
        var m = metin.value.trim();
        if (m.length < 3) { hata.textContent = 'Nota birkaç söz yaz.'; metin.focus(); return false; }
        return V.degistir('kapsul', function (L) {
          if (k) { V.yoksaKoy(L, k); L.forEach(function (x) { if (x && x.id === k.id && !x.acildi) x.metin = m.slice(0, 600); }); return; }
          L.forEach(function (x) { if (x && !x.acildi) x.acildi = bugun; });   // tek etkin not: eskisi (varsa) kapanır
          L.push({ id: V.kimlik(), metin: m.slice(0, 600), yazildi: bugun, ac: T.ekle(bugun, KAPSUL_GUN), acildi: null });
        }, []).then(function () { ui.bildir(k ? 'Not güncellendi.' : 'Not saklandı. ' + gunYaz(T.ekle(bugun, KAPSUL_GUN)) + ' günü açılacak.'); yenile(); });
      } }]
    });
  }
  function notAc(k) {
    ui.pencere({
      baslik: 'Bir ay önceki senden not', genis: true,
      icerik: [el('p', { class: 'ikincil' }, gunYaz(k.yazildi) + ' günü yazdın.'), el('div', { class: 'gs-not' }, k.metin)],
      eylemler: [{ ad: 'Kapat', tur: 'ana', tikla: function () {
        return V.degistir('kapsul', function (L) { L.forEach(function (x) { if (x && x.id === k.id && !x.acildi) x.acildi = T.bugun(); }); }, []).then(yenile);
      } }]
    });
  }
  function notSil(k) {
    ui.onayla({ baslik: 'Not silinsin mi?', metin: 'Gelecekteki sana yazdığın not silinir.', evet: 'Sil', tehlike: true }).then(function (e) {
      if (e) V.degistir('kapsul', function (L) { for (var i = L.length - 1; i >= 0; i--) if (L[i] && L[i].id === k.id) L.splice(i, 1); }, []).then(function () { ui.bildir('Not silindi.'); yenile(); });
    });
  }
  /* kapsül satırı: hazırsa açma daveti; bekliyorsa tarih + düzenle/sil; yoksa yazma düğmesi */
  function kapsulSatir(kucuk) {
    var k = etkin();
    if (hazir(k)) return el('div', { class: 'gs-kapsul gs-hazir' }, el('p', null, el('b', null, 'Bir ay önceki senden not var.')),
      el('div', { class: 'dugmeler' }, ui.dugme('Notu aç', { tur: 'ana', simge: 'zarf', tikla: function () { notAc(k); } })));
    if (k) return el('div', { class: 'gs-kapsul' }, el('p', { class: 'ikincil' }, 'Gelecekteki sana bir notun var; ' + gunYaz(k.ac) + ' günü açılacak.'),
      el('div', { class: 'dugmeler' }, ui.dugme('Düzenle', { tur: 'ikinci', tikla: function () { notPencere(k); } }), ui.dugme('Sil', { tur: 'sade', tikla: function () { notSil(k); } })));
    return el('div', { class: 'gs-kapsul' }, el('div', { class: 'dugmeler' }, ui.dugme('Gelecekteki bana not yaz', { tur: kucuk ? 'ikinci' : 'ikinci', simge: 'zarf', tikla: function () { notPencere(null); } })));
  }

  /* ---------- görünüm ---------- */
  function kutu(ad, simdi, once) {
    return el('div', { class: 'tk-ozet-kutu kr-kutu' }, el('span', { class: 'etiket sakin' }, ad), el('b', { class: 'rakam kr-sayi' }, simdi), el('span', { class: 'ikincil' }, 'önce: ' + once));
  }
  function mesajlar(h) {
    var m = [];
    var g = gelisenMetin(h); if (g) m.push(ui.kutu('iyi', 'En çok gelişen konun', g));
    if (h.az) m.push(ui.kutu('ipucu', 'Kendi ritmin', azMetin(h)));
    if (!m.length) m.push(el('p', null, 'Son ' + h.W + ' günü, öncesindeki ' + h.W + ' günle kendi ritminle yan yana koyduk. Düzenli devam etmek yeter.'));
    return m;
  }
  /* Bugün kartı */
  G.bugunKart = function () {
    var h = G.hesap();
    var kart = el('section', { class: 'kart sakin b-gecmis', 'aria-label': 'Geçmiş sen' }, ui.baslik('filiz', 'Geçmiş sen'));
    if (!h) kart.appendChild(el('p', null, YETERSIZ));
    else {
      var g = gelisenMetin(h);
      kart.appendChild(el('p', null, g || (h.az ? azMetin(h) : 'Kendi ritmini koruyorsun; son ' + h.W + ' günün öncekiyle yan yana görünüyor.')));
      var ayrinti = ui.dugme('Ayrıntı', { tur: 'ikinci', simge: 'grafik', tikla: function () { CM.ekran.git('karne'); } }), ks = kapsulSatir(true);
      if (etkin()) kart.appendChild(el('div', { class: 'dugmeler' }, ayrinti));
      else ks.querySelector('.dugmeler').insertBefore(ayrinti, ks.querySelector('.dugmeler').firstChild);   // not yoksa iki düğme aynı satırda
      kart.appendChild(ks); return kart;
    }
    kart.appendChild(kapsulSatir(true));
    return kart;
  };
  /* Haftalık karne ekranındaki ayrıntı */
  G.detay = function () {
    var h = G.hesap();
    var kart = el('section', { class: 'kart gs-kart', 'aria-label': 'Geçmiş sen' }, el('div', { class: 'kart-ust' }, ui.baslik('filiz', 'Geçmiş sen'),
      h ? ui.rozet('son ' + h.W + '\u00a0gün · önceki ' + h.W + '\u00a0gün', 'mavi') : null));
    if (!h) { kart.appendChild(el('p', null, YETERSIZ)); kart.appendChild(kapsulSatir(false)); return kart; }
    kart.appendChild(el('p', { class: 'ikincil' }, 'Yalnız kendi kayıtların: sen, bir önceki dönemindeki seninle.'));
    mesajlar(h).forEach(function (x) { kart.appendChild(x); });
    kart.appendChild(el('div', { class: 'kr-izgara' },
      kutu('Çalışma süresi', T.dkYaz(h.son.dk), T.dkYaz(h.once.dk)),
      kutu('Çözülen soru', String(h.son.soru), String(h.once.soru)),
      kutu('Testlerde doğru oranı', oran(h.son), oran(h.once)),
      kutu('Tamamlanan konu', String(h.son.konu), String(h.once.konu))));
    kart.appendChild(kapsulSatir(false));
    return kart;
  };
})();
