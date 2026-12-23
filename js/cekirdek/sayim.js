/* Kahyon Çalışma Masası · günlük isimsiz sayım, yolculuk adımları ve duyuru şeridi (13.12, yolculuk 23.12).
   1) Sayım: masa her cihazda GÜNDE BİR KEZ sunucuya yalnız "bugün açıldı" (ve ilk kez açılıyorsa "yeni") bilgisi gönderir; yanında masanın sürüm numarası ve
      kişiyi getiren bağlantının türü (instagram, reklam, google, okul; bilinmiyorsa boş) gider.
      Kimlik, IP, cihaz, konum gitmez; sunucu yalnız günlük toplamı tutar. Ayar: ayarlar.sayim (varsayılan açık; "Sessiz kütüphane"yi eskiden kapatmış olanda kapalı kalır).
      Kayıtlar gerçekten okunmadan (şifre kapısı, açılamayan kayıt deposu) ayar bilinmez; o zaman hiçbir şey gitmez (izin()).
   2) Yolculuk: masa bu cihazda ilk kez kurulduysa dört adım en çok BİRER KEZ gider: kur · ilk (ilk çalışma kaydı) · d2 (1–3 gün sonra açtı) · d7 (7–13 gün sonra açtı).
      Dönüş yalnız sayfa gerçekten açılınca olur; gece yarısını geçen açık sayfa dönüş değildir. "Tüm verimi sil"den sonra bu cihaz bir daha adım göndermez.
      Yanında yalnız masanın kurulduğu gün ve bağlantının türü. Zaten masası olan, masası başka cihazdan ya da yedekten gelen ve sayım kapalıyken kurulan cihaz hiç adım göndermez.
      Giden alanların tamamı: y, a, g, k, s. Cihazda duran işaretler: cm2_adim, cm2_adim_kur, cm2_kaynak (profile, yedeğe, eşitlemeye girmez).
   3) Duyuru: masa açılınca yönetimin yayınladığı kısa duyuruyu okur (bakım, yenilik); öğrenci kapatınca aynı duyuru bir daha görünmez. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var API = 'https://api.kahyonmasa.com.tr/v1/';
  var KAYNAK = ['instagram', 'reklam', 'google', 'okul'], CALISMA = ['testler', 'denemeler', 'gunler', 'yanlislar', 'konular'];
  function bugun() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } return null; }
  /* Ayarın kendisi (Ayarlar'daki anahtar bunu gösterir). Göndermeye izin() karar verir. */
  function acikMi() { var a = CM.veri && CM.veri.al ? CM.veri.al('ayarlar', {}) : {}; if (!a) return true; return a.sayim === true || a.sayim === false ? a.sayim : a.kutuphane !== false; }
  /* Göndermenin TEK kapısı (açılış, adımlar, hata bildirimi): kayıtlar okunmuş, ayar açık, internet var. */
  function izin() { return !!CM.veri && CM.veri.kalici === true && acikMi() && navigator.onLine !== false && typeof fetch === 'function'; }
  function iste(yol, govde) { return !izin() ? Promise.reject(new Error('izin yok')) : fetch(API + yol, { method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) }); }
  var eskiCihaz = !!ls('cm2_sayim_ilk');   // say() bu işareti yazmadan önce okunur: bu sürümden önce de açılmış cihaz

  /* ---------- nereden geldi: ?k=instagram|reklam|google|okul, yalnız ilk açılışta okunur ---------- */
  var kaynak = (function () {
    var q = String(window.location.search || ''), m = /[?&]k=([^&]*)/.exec(q), eski = ls('cm2_kaynak'), k = eski, ic = null;
    if (eski === null) { k = m && !eskiCihaz && KAYNAK.indexOf(m[1]) >= 0 ? m[1] : ''; ls('cm2_kaynak', k); }
    try { ic = CM.ortam ? CM.ortam().ic : null; } catch (e) { ic = null; }
    /* Adresten silinir. Uygulama içi pencerede (Instagram vb.) durur: "Tarayıcıda aç" adresi olduğu gibi taşır, tarayıcıdaki masa da kaynağını bilir. */
    if (m && !ic) { try { window.history.replaceState(null, '', window.location.pathname + q.replace(/([?&])k=[^&]*(&|$)/, '$1').replace(/[?&]$/, '') + window.location.hash); } catch (e) { /* adres olduğu gibi kalır */ } }
    return KAYNAK.indexOf(k) >= 0 ? k : '';
  })();
  function tasi(adres) { return kaynak ? adres + (adres.indexOf('?') < 0 ? '?' : '&') + 'k=' + kaynak : adres; }   // başka tarayıcıda açılacak bağlantı kaynağı taşısın (karsilama.js)

  function say() {
    if (!izin()) return;
    var g = bugun(); if (ls('cm2_sayim_gun') === g) return;
    var yeni = ls('cm2_sayim_ilk') ? 0 : 1;
    iste('gun', { y: yeni, k: kaynak, s: CM.SURUM })
      .then(function (r) { if (r.ok) { ls('cm2_sayim_gun', g); ls('cm2_sayim_ilk', g); } }, function () { /* sonra yeniden denenir */ });
  }

  /* ---------- yolculuk ----------
     cm2_adim: 'eski' (hiç göndermez) ya da '0' ve ardından adımlar: '0,kur,ilk?' → kur gönderildi; ilk oldu ama henüz gidemedi ("?"). cm2_adim_kur: kurulum günü.
     Önce olan işaretlenir, sonra yalnız işaretli olan gönderilir: işaret yazılamıyorsa (cihaz dolu) hiç gitmez. */
  var surer = false, dur = '';   // dur: 'sonra' (internet gelince ya da sonraki açılışta) · 'yok' (sunucuda bu uç yok: bu sayfada bir daha denenmez)
  function L() { return String(ls('cm2_adim') || '').split(','); }
  function oldu(a) { var x = L(); return x.indexOf(a) >= 0 || x.indexOf(a + '?') >= 0; }
  function isaretle(a) { var ad = a.replace('?', ''); ls('cm2_adim', L().filter(function (x) { return x.replace('?', '') !== ad; }).concat(a).join(',')); }
  function dolu(ad) { var v = CM.veri.al(ad, null); return Array.isArray(v) ? v.length > 0 : !!v && typeof v === 'object' && Object.keys(v).length > 0; }
  function kurulu() { return CM.veri.masaVar() && (!!(CM.veri.al('profil', null) || {}).kurulum || CALISMA.some(dolu)); }   // ad ve şifre yetmez: ilk kurulum da bitmiş olmalı
  function gecen(g) { var a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(g || ''), b = bugun().split('-'); return a ? Math.round((Date.UTC(+b[0], b[1] - 1, +b[2]) - Date.UTC(+a[1], a[2] - 1, +a[3])) / 864e5) : -1; }

  /* Bir kez, kayıtlar okununca ve say()'dan önce: masası olan cihaz "kurdu" sayılmaz. Kayıt deposu açılamadıysa karar verilmez. */
  function aday() {
    var V = CM.veri;
    if (ls('cm2_adim') !== null || CM.ornekKip || !V || !V.kalici) return;
    ls('cm2_adim', eskiCihaz || V.oncedenVar || V.masaVar() ? 'eski' : '0');
  }
  function izlenir() { var V = CM.veri; return !CM.ornekKip && !!V && V.kalici === true && L()[0] === '0'; }
  /* Bu cihaz bir daha adım göndermez; kurulum günü ve kaynak da silinir. */
  function birak() { ls('cm2_adim', 'eski'); kaynak = ''; ['cm2_adim_kur', 'cm2_kaynak'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { /* yok say */ } }); }
  /* Sayfa açılınca bir kez: dönüş günüyse işaretlenir. Kayıt değişince ya da internet gelince BAKILMAZ. */
  function donus() {
    var n = gecen(ls('cm2_adim_kur')), a = n >= 1 && n <= 3 ? 'd2' : n >= 7 && n <= 13 ? 'd7' : '';
    if (!izlenir() || !oldu('kur')) return;
    if (!CM.veri.masaVar()) return birak();                                        // masanın profili bu cihazdan silinmiş
    if (a && !oldu(a) && kurulu() && acikMi()) isaretle(a + '?');
  }
  function siradaki() {
    var x = L(), n = gecen(ls('cm2_adim_kur'));
    if (x[0] !== '0') return null;
    if (x.indexOf('kur') < 0) return x.indexOf('kur?') >= 0 ? 'kur' : null;
    if (n < 0) return null;
    return x.indexOf('ilk?') >= 0 ? 'ilk' : n <= 4 && x.indexOf('d2?') >= 0 ? 'd2' : n <= 14 && x.indexOf('d7?') >= 0 ? 'd7' : null;   // internetsiz açılan dönüş ertesi gün de gidebilir; sunucu da bir gün pay tanır
  }
  /* İki sekme aynı anda açıksa adım tek kez gider (tarayıcı kilidi; olmayan tarayıcıda işaret yeter). */
  function tekSekme(fn) { var K = navigator.locks; return K && K.request ? K.request('cm-adim', { ifAvailable: true }, function (k) { return k ? fn() : undefined; }) : Promise.resolve().then(fn); }
  function gonder() {
    if (surer || dur || !siradaki() || !izin()) return;
    surer = true;
    tekSekme(function () {
      var a = siradaki(), g = bugun();
      if (!a) return;
      return iste('adim', { a: a, g: a === 'kur' ? g : ls('cm2_adim_kur'), k: kaynak }).then(function (r) {
        if (!r.ok) { dur = r.status === 404 ? 'yok' : 'sonra'; return; }
        if (L()[0] !== '0') return;                                                  // yanıt beklenirken "Tüm verimi sil" denmiş
        if (a === 'kur') ls('cm2_adim_kur', g);
        isaretle(a); if (L().indexOf(a) < 0) { dur = 'yok'; return; }                 // "gitti" yazılamadı (cihaz dolu): bu sayfada yeniden gönderilmez
        return true;
      });
    }).then(function (t) { surer = false; if (t) gonder(); }, function () { surer = false; dur = dur || 'sonra'; });
  }
  /* ad: az önce bu sekmede değişen kayıt (açılışta ve internet gelince boş). Sayım kapalıyken olan sonradan bildirilmez. */
  function adim(ad) {
    if (!izlenir()) return;
    if (!oldu('kur') && kurulu()) { if (!acikMi()) { ls('cm2_adim', 'eski'); return; } isaretle('kur?'); }
    if (CALISMA.indexOf(ad) >= 0 && oldu('kur') && !oldu('ilk') && dolu(ad)) isaretle(acikMi() ? 'ilk?' : 'ilk');
    gonder();
  }
  if (CM.veri && CM.veri.dinle) CM.veri.dinle(function (ad, b) {
    if (b && b.dis) return;                                                        // öbür sekmenin işi; o sekme gönderir
    if (ad !== '*') return adim(ad);
    if (b && b.sil) return birak();                                                 // "Tüm verimi sil" (veri.js ogrenciSil ve hepsiniSil bu işaretle haber verir)
    if (izlenir() && !oldu('kur') && kurulu()) ls('cm2_adim', 'eski');               // masa başka cihazdan ya da yedekten geldi: burada kurulmadı
  });

  function duyuru() {
    if (navigator.onLine === false || typeof fetch !== 'function') return;
    fetch(API + 'duyuru', { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.metin) return;
      var anahtar = String(j.zaman || '') + '|' + String(j.metin).slice(0, 40);
      if (ls('cm2_duyuru_kapat') === anahtar || document.getElementById('masaDuyuru')) return;
      var d = document.createElement('div'); d.id = 'masaDuyuru'; d.className = 'masa-duyuru' + (j.tur === 'uyari' ? ' uyari' : ''); d.setAttribute('role', 'status');
      var p = document.createElement('p'); p.textContent = String(j.metin);
      var b = document.createElement('button'); b.type = 'button'; b.className = 'masa-duyuru-kapat'; b.setAttribute('aria-label', 'Duyuruyu kapat'); b.textContent = '✕';
      b.addEventListener('click', function () { ls('cm2_duyuru_kapat', anahtar); if (d.parentNode) d.parentNode.removeChild(d); });
      d.appendChild(p); d.appendChild(b); document.body.appendChild(d);
    }, function () { });
  }
  function basla() {
    try { aday(); } catch (e) { /* yok say */ }
    setTimeout(function () { try { say(); } catch (e) { /* yok say */ } try { donus(); adim(); } catch (e) { /* yok say */ } try { duyuru(); } catch (e) { /* yok say */ } }, 2500);
  }
  if (CM.veri && CM.veri.hazirla) CM.veri.hazirla().then(basla, basla); else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', basla); else basla();
  window.addEventListener('online', function () { if (dur !== 'yok') dur = ''; try { say(); } catch (e) { /* yok say */ } try { adim(); } catch (e) { /* yok say */ } });
  CM.sayim = { say: say, adim: adim, duyuru: duyuru, acik: acikMi, izin: izin, tasi: tasi, iste: iste };
})();
