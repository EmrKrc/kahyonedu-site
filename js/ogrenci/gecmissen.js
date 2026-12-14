/* Kahyon Çalışma Masası · "Geçmiş sen" (kendinle kıyas) + "Gelecekteki bana not" (zaman kapsülü).
   YALNIZ öğrencinin kendi kayıtlarından hesaplanır; başkasıyla kıyas, sıralama ya da puan yoktur. Yeni ölçüt kaydı tutmaz.
   Karşılaştırma: son W gün ile önceki W gün (W en çok 30; kayıt süresi 14-59 gün ise W = kayıt süresinin yarısı).
   Ölçütler: çalışma süresi (gunler), çözülen soru ve doğru oranı (testler: d+y), tamamlanan konu (konular: d>0, son tarih pencerede).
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
    var K = V.al('konular', {}) || {};
    Object.keys(K).forEach(function (id) { if (K[id] && K[id].d > 0) al(K[id].son); });
    return en;
  }
  function pencereOlc(bas, bit) {
    var o = { dk: 0, soru: 0, dogru: 0, yanlis: 0, oran: null, konu: 0, konuOran: {} };
    var g = V.al('gunler', {}) || {};
    Object.keys(g).forEach(function (k) { if (k >= bas && k <= bit && g[k] && g[k].dk > 0) o.dk += g[k].dk; });
    liste('testler').forEach(function (t) {
      var k = t && gun10(t.tarih); if (!k || k < bas || k > bit) return;
      var d = +t.d || 0, y = +t.y || 0; o.dogru += d; o.yanlis += y; o.soru += d + y;
      var anahtar = t.konu ? 'k:' + t.konu : (t.ders ? 'd:' + t.ders : null);
      if (anahtar) { var c = o.konuOran[anahtar] || (o.konuOran[anahtar] = { d: 0, y: 0 }); c.d += d; c.y += y; }
    });
    if (o.soru >= MIN_SORU) o.oran = o.dogru / o.soru;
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
      var sn = s.d + s.y, on = o.d + o.y; if (sn < MIN_SORU || on < MIN_SORU) return;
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
      icerik: [el('p', null, 'Not ' + KAPSUL_GUN + ' gün sonra Bugün ekranında “Bir ay önceki senden not var” diye açılır. Aynı anda tek not durur.'),
        ui.alan('Notun', metin),
        el('p', { class: 'ikincil' }, 'Yalnız bu cihazda ve kendi bağladığın cihazlarda durur; veliye, öğretmene ya da paylaşıma gitmez.'), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: k ? 'Kaydet' : 'Notu sakla', tur: 'ana', tikla: function () {
        var m = metin.value.trim();
        if (m.length < 3) { hata.textContent = 'Nota birkaç söz yaz.'; metin.focus(); return false; }
        return V.degistir('kapsul', function (L) {
          if (k) { L.forEach(function (x) { if (x && x.id === k.id && !x.acildi) x.metin = m.slice(0, 600); }); return; }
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
      kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Ayrıntı', { tur: 'ikinci', simge: 'grafik', tikla: function () { CM.ekran.git('karne'); } })));
    }
    kart.appendChild(kapsulSatir(true));
    return kart;
  };
  /* Haftalık karne ekranındaki ayrıntı */
  G.detay = function () {
    var h = G.hesap();
    var kart = el('section', { class: 'kart gs-kart', 'aria-label': 'Geçmiş sen' }, el('div', { class: 'kart-ust' }, ui.baslik('filiz', 'Geçmiş sen'),
      h ? ui.rozet('son ' + h.W + ' gün · önceki ' + h.W + ' gün', 'mavi') : null));
    if (!h) { kart.appendChild(el('p', null, YETERSIZ)); kart.appendChild(kapsulSatir(false)); return kart; }
    kart.appendChild(el('p', { class: 'ikincil' }, 'Yalnız kendi kayıtların: sen, bir önceki dönemindeki seninle.'));
    mesajlar(h).forEach(function (x) { kart.appendChild(x); });
    kart.appendChild(el('div', { class: 'kr-izgara' },
      kutu('Çalışma süresi', T.dkYaz(h.son.dk), T.dkYaz(h.once.dk)),
      kutu('Çözülen soru', String(h.son.soru), String(h.once.soru)),
      kutu('Doğru oranı', oran(h.son), oran(h.once)),
      kutu('Tamamlanan konu', String(h.son.konu), String(h.once.konu))));
    kart.appendChild(kapsulSatir(false));
    return kart;
  };
})();
