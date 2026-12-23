/* Masadayım · Videolar ekranının ekleri (Videolar ilk açılınca yüklenir; js/ogrenci/video.js çağırır).
   1) Kalan süre + "günde X dakikayla tahmini bitiş günü": yalnız öğrencinin yazdığı sürelerden (toplamDk) ve kaldığı yerden hesaplanır.
      Dış siteden veri çekilmez. Günlük dakika ayarlar.videoGunDk içinde durur (yedeğe girer, eşitlenmez; cihaza özel tercih).
   2) Dakikalı kısa not: videolar[].notlar = [{id, dk, m, t:'ISO gün'}] (en çok 30 not, 140 karakter).
   3) Video bitince isteğe bağlı "kendi sözcüğünle 3 satır": videolar[].ozet = 'metin' (en çok 300 karakter).
   Yeni alanlar video kaydının içindedir: yedekte ve eşitlemede kayıtla birlikte gider; eski kayıtta yoktur (boş sayılır).
   Notlar ve özet hiçbir paylaşıma girmez (video kayıtları paylaşılmaz). SAF işlevler CM.videoEk._saf altında (Node denemesi). */
(function () {
  'use strict';
  var g = typeof window !== 'undefined' ? window : globalThis;
  var CM = g.CM = g.CM || {};
  var NOT_SINIR = 30, NOT_EN = 140, OZET_EN = 300;

  /* ---------- saf işlevler ---------- */
  function sayi(x) { x = +x; return isFinite(x) && x > 0 ? x : 0; }
  /* Bir videonun kalan dakikası. konum: videoKonum kaydı ({sn, sure, bitti}) ya da null. → dakika | null (süre yazılı değil) */
  function kalanDk(v, konum) {
    if (!v || v.tur === 'liste') return null;
    if (v.izlendi) return 0;
    if (konum && konum.bitti) return 0;
    if (konum && sayi(konum.sure)) return Math.max(0, Math.ceil((konum.sure - Math.min(sayi(konum.sn), konum.sure)) / 60));
    var top = sayi(v.toplamDk);
    if (!top) return null;
    return Math.max(0, Math.round(top - Math.min(sayi(v.kalinanDk), top)));
  }
  /* Liste toplamı. konumAl(v) → konum|null. → {dk, video (süresi bilinen, bitmemiş), bilinmeyen (süresi yazılmamış, bitmemiş), liste (oynatma listesi, bitmemiş)} */
  function toplam(L, konumAl) {
    var o = { dk: 0, video: 0, bilinmeyen: 0, liste: 0 };
    (L || []).forEach(function (v) {
      if (!v || v.izlendi) return;
      if (v.tur === 'liste') { o.liste++; return; }
      var k = kalanDk(v, konumAl ? konumAl(v) : null);
      if (k === null) o.bilinmeyen++; else if (k > 0) { o.dk += k; o.video++; }
    });
    return o;
  }
  function ekle(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  /* Günde gunDk dakikayla kalan süre kaç çalışma gününde biter; bugün dahil, dinlenme günleri atlanır. → {gun, tarih} | null */
  function bitis(kalan, gunDk, bugun, dinlenmeMi) {
    kalan = sayi(kalan); gunDk = sayi(gunDk);
    if (!kalan || !gunDk) return null;
    var gun = Math.ceil(kalan / gunDk), n = 0, iso = bugun, i;
    for (i = 0; i < 3660; i++) {
      if (!(dinlenmeMi && dinlenmeMi(iso))) { n++; if (n >= gun) return { gun: gun, tarih: iso }; }
      iso = ekle(iso, 1);
    }
    return null;
  }
  function notlar(v) {
    var L = v && Array.isArray(v.notlar) ? v.notlar : [];
    return L.filter(function (n) { return n && typeof n.m === 'string' && n.m; }).slice().sort(function (a, b) { return sayi(a.dk) - sayi(b.dk); });
  }
  function temizMetin(s, en) { return String(s == null ? '' : s).replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim().slice(0, en); }
  /* Not ekler (kaydı yerinde değiştirir). → eklenen not | null (boş metin ya da sınır dolu) */
  function notEkle(v, dk, metin, kimlik, bugun) {
    var m = temizMetin(metin, NOT_EN).replace(/\n/g, ' ');
    if (!m) return null;
    if (!Array.isArray(v.notlar)) v.notlar = [];
    if (v.notlar.length >= NOT_SINIR) return null;
    var n = { id: kimlik, dk: Math.max(0, Math.min(6000, Math.round(sayi(dk)))), m: m, t: bugun };
    v.notlar.push(n);
    return n;
  }
  function notSil(v, id) {
    if (!v || !Array.isArray(v.notlar)) return null;
    for (var i = 0; i < v.notlar.length; i++) if (v.notlar[i] && v.notlar[i].id === id) return v.notlar.splice(i, 1)[0];
    return null;
  }
  var saf = { kalanDk: kalanDk, toplam: toplam, bitis: bitis, notlar: notlar, notEkle: notEkle, notSil: notSil, temizMetin: temizMetin, NOT_SINIR: NOT_SINIR, NOT_EN: NOT_EN, OZET_EN: OZET_EN };
  CM.videoEk = { _saf: saf };
  if (!CM.ui || !CM.veri) return;

  /* ---------- arayüz ---------- */
  var ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih, S = CM.sinav, K = CM.videoKonum;
  function konumAl(v) {
    var c = CM.video && CM.video.adresCoz ? CM.video.adresCoz(v.adres) : null;
    if (!c || !c.yt || !c.yt.id || !K) return null;
    return K.oku((V.al('videoKonum', {}) || {})[c.yt.id]);
  }
  function guncel(id) { return (V.al('videolar', []) || []).filter(function (x) { return x && x.id === id; })[0] || null; }
  function degistir(id, fn, k) { return V.degistir('videolar', function (L) { V.yoksaKoy(L, k); L.forEach(function (x) { if (x && x.id === id) fn(x); }); }, []); }      // k: penceredeki video (silinmişse geri konur)
  function dinMi(iso) { try { return !!S.dinlenmeMi(iso); } catch (e) { return false; } }
  function gunDkAl() { var n = Math.round(+((V.al('ayarlar', {}) || {}).videoGunDk)); return n >= 5 && n <= 600 ? n : 0; }

  /* Üst kart: kalan süre + günde X dakika + tahmini bitiş. L: süzgeçten geçen kayıtlar; suzgec: süzgeç açık mı. Bitmemiş video yoksa null. */
  CM.videoEk.ozet = function (L, suzgec) {
    var o = toplam(L, konumAl);
    if (!o.video && !o.bilinmeyen) return null;
    var eksik = o.bilinmeyen ? o.bilinmeyen + ' videonun süresi yazılı değil; hesaba girmedi. Süreyi videoyu düzeltirken yazabilirsin.' : '';
    if (!o.video) return el('p', { class: 'ikincil' }, eksik);
    var sonuc = el('p', { class: 'rakam', 'aria-live': 'polite' });
    function yaz(dk) {
      var b = bitis(o.dk, dk, T.bugun(), dinMi);
      sonuc.textContent = !dk ? 'Günde izleyeceğin dakikayı yaz; tahmini bitiş günü burada görünür.'
        : !b ? 'Bu sürede bitiş günü hesaplanamadı.'
          : 'Günde ' + dk + ' dakikayla ' + (b.gun === 1 ? 'bugün biter.' : b.gun + ' çalışma gününde biter: ' + T.trTarih(b.tarih, { gun: true, yil: b.tarih.slice(0, 4) !== T.bugun().slice(0, 4) }) + '.');
    }
    var alan = ui.sayiAlani({
      deger: gunDkAl(), min: 0, max: 600, adim: 5, etiket: 'Günde izleyeceğin dakika', birim: 'dk',
      degisti: function (dk) {
        dk = dk >= 5 ? dk : 0; yaz(dk);
        V.degistir('ayarlar', function (a) { if (dk) a.videoGunDk = dk; else delete a.videoGunDk; }, {});
      }
    });
    yaz(gunDkAl());
    return el('div', { class: 'yigin sik vd-plan', role: 'group', 'aria-label': 'Kalan süre ve tahmini bitiş' },
      el('p', el('b', 'Kalan süre: ' + T.dkYaz(o.dk)), ' · ' + o.video + ' video' + (suzgec ? ' (seçili süzgeçte)' : '')),
      el('div', { class: 'vd-kalinan' }, el('span', { class: 'ikincil' }, 'Günde izleyeceğin'), alan),
      sonuc,
      el('p', { class: 'ikincil' }, 'Tahmindir; dinlenme günlerin sayılmaz.' + (eksik ? ' ' + eksik : '') + (o.liste ? ' Oynatma listeleri hesaba girmez.' : '')));
  };

  /* Notun dakikasından açan dış bağlantı (YouTube'da t=<saniye>); başka sitede null. */
  function dakikaAdresi(v, dk) {
    var c = CM.video && CM.video.adresCoz ? CM.video.adresCoz(v.adres) : null;
    if (!c || !c.yt || !c.yt.id) return null;
    var u = new URL(c.adres); u.searchParams.delete('start'); u.searchParams.set('t', (Math.round(dk) * 60) + 's');
    return u.href;
  }
  function notPencere(id) {
    var v = guncel(id); if (!v) return;
    var k = konumAl(v), simdiDk = v.izlendi ? 0 : (k && !k.bitti ? Math.floor(k.sn / 60) : Math.round(sayi(v.kalinanDk)));
    var liste = el('div', { class: 'liste' }), bos = el('p', { class: 'ikincil' }), hata = el('p', { class: 'uyari-satir', role: 'alert' });
    var dk = ui.sayiAlani({ deger: simdiDk, min: 0, max: sayi(v.toplamDk) || 6000, adim: 1, etiket: 'Notun dakikası', birim: 'dk' });
    var metin = ui.girdi({ en: NOT_EN, yer: 'Kısa not: bu dakikada ne anlatılıyor?', 'aria-label': 'Not', autocomplete: 'off' });
    var form = el('form', { class: 'yigin sik', novalidate: '', on: { submit: function (ev) { ev.preventDefault(); ekleNot(); } } },
      ui.alan('Dakika', dk), ui.alan('Not', metin), hata,
      el('div', ui.dugme('Notu ekle', { tur: 'ana', simge: 'arti', tip: 'submit' })));
    function ciz() {
      var N = notlar(guncel(id));
      ui.bosalt(liste);
      N.forEach(function (n) {
        var adres = dakikaAdresi(v, n.dk);
        liste.appendChild(el('div', { class: 'satir' },
          el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik rakam' }, Math.round(sayi(n.dk)) + '. dakika'), el('span', { class: 'satir-alt' }, n.m)),
          adres ? el('a', { class: 'dugme sade simgeli', href: adres, target: '_blank', rel: 'noopener noreferrer', 'aria-label': Math.round(sayi(n.dk)) + '. dakikadan aç (dış bağlantı, yeni sekmede açılır)' }, ui.simge('baglanti')) : null,
          el('button', { type: 'button', class: 'dugme sade simgeli', 'aria-label': Math.round(sayi(n.dk)) + '. dakikadaki notu sil', onclick: function () {
            var eski = null;
            degistir(id, function (x) { eski = notSil(x, n.id); }).then(function () {
              ciz();
              if (eski) ui.bildir('Not silindi.', { geriAl: function () { degistir(id, function (x) { if (!Array.isArray(x.notlar)) x.notlar = []; x.notlar.push(eski); }).then(function () { ciz(); CM.ekran.yenile(); }); } });
            });
          } }, ui.simge('cop'))));
      });
      liste.hidden = !N.length;
      bos.hidden = !!N.length; bos.textContent = 'Henüz not yok. Önemli yerin dakikasını ve tek cümlelik notunu yaz; sonra kolay bulursun.';
      var dolu = N.length >= NOT_SINIR;
      form.hidden = dolu;
      if (dolu) hata.textContent = '';
      sinir.hidden = !dolu;
    }
    var sinir = el('p', { class: 'ikincil' }, 'Bu videoda ' + NOT_SINIR + ' not var; yenisi için birini sil.');
    function ekleNot() {
      var m = temizMetin(metin.value, NOT_EN);
      if (!m) { hata.textContent = 'Önce notunu yaz.'; metin.focus(); return; }
      hata.textContent = '';
      degistir(id, function (x) { notEkle(x, dk.al(), m, V.kimlik(), T.bugun()); }, v).then(function () { metin.value = ''; ciz(); metin.focus(); });
    }
    ciz();
    ui.pencere({
      baslik: 'Dakikalı notlar',
      icerik: el('div', { class: 'yigin' }, el('p', { class: 'ikincil' }, v.baslik), liste, bos, form, sinir,
        el('p', { class: 'ikincil' }, 'Notların yalnız sende durur; hiçbir paylaşıma girmez.')),
      eylemler: [{ ad: 'Kapat', tur: 'ana' }]
    }).bitti.then(function () { CM.ekran.yenile(); });
  }
  function ozetPencere(id) {
    var v = guncel(id); if (!v) return;
    var eski = typeof v.ozet === 'string' ? v.ozet : '';
    var metin = ui.metinAlani({ deger: eski, satir: 3, en: OZET_EN, yer: 'Bu videodan aklında kalanı kendi sözcüklerinle yaz. Üç satır yeter.' });
    ui.pencere({
      baslik: 'Kendi sözcüğünle 3 satır',
      icerik: el('div', { class: 'yigin' }, el('p', { class: 'ikincil' }, v.baslik),
        ui.alan('Aklında ne kaldı?', metin, { ipucu: 'İsteğe bağlı. Videoya bakmadan yazmak, anlatılanın kalıcı olmasına yardım eder. Yalnız sen görürsün.' })),
      eylemler: [{ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
        var m = temizMetin(metin.value, OZET_EN);
        return degistir(id, function (x) { if (m) x.ozet = m; else delete x.ozet; }, v).then(function () {
          ui.bildir(m ? 'Özetin kaydedildi.' : 'Özetin kaldırıldı.', !m && eski ? { geriAl: function () { degistir(id, function (x) { x.ozet = eski; }).then(function () { CM.ekran.yenile(); }); } } : undefined);
          CM.ekran.yenile();
        });
      } }]
    });
  }

  /* Video kartının altına: not düğmesi; video bittiyse "3 satır" düğmesi ya da yazılmış özet. Oynatma listesi kaydında null. */
  CM.videoEk.kart = function (v) {
    if (!v || v.tur === 'liste') return null;
    var n = notlar(v).length, ozet = typeof v.ozet === 'string' && v.ozet ? v.ozet : '';
    return el('div', { class: 'yigin sik vd-ek' },
      ozet ? el('p', { class: 'tk-yanlis-not' }, el('span', { class: 'gizli' }, 'Kendi özetin: '), ozet) : null,
      el('div', { class: 'dugmeler' },
        ui.dugme(n ? 'Notlar (' + n + ')' : 'Not ekle', { tur: 'sade', sinif: 'kucuk', simge: 'not', etiket: v.baslik + ': ' + (n ? n + ' dakikalı not' : 'dakikalı not ekle'), tikla: function () { notPencere(v.id); } }),
        v.izlendi ? ui.dugme(ozet ? 'Özetimi düzelt' : 'Kendi sözcüğünle 3 satır', { tur: 'sade', sinif: 'kucuk', simge: 'kalem', etiket: v.baslik + ': ' + (ozet ? 'özetimi düzelt' : 'kendi sözcüğünle 3 satır yaz (isteğe bağlı)'), tikla: function () { ozetPencere(v.id); } }) : null));
  };
  CM.videoEk.notPencere = notPencere; CM.videoEk.ozetPencere = ozetPencere;
})();
