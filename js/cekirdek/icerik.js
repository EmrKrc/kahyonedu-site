/* Masadayım · panelden yayınlanan kısa tanıtım içeriği (duyuru şeridi, ana cümle, görsel bandı). Karşılama sayfası kullanır.
   Sayfanın kendi metni VARSAYILANDIR: sunucu kapalıysa, geç kalırsa (4 sn), yanıt bozuksa ya da içerik boşsa hiçbir şey değişmez.
   Karşılama önce SON KOPYAYI (localStorage) kullanır ve açılır açılmaz sunucuya sorar; yanıt kopyadan farklıysa AYNI AÇILIŞTA görünür (CM.icerik.degisince, karsilama.js).
   Yalnız düz metin, https ve izinli alan adına bağlantı, kendi sunucumuzdaki görsel. Giden istekte kimlik, kayıt ya da çerez yoktur.
   Sayfa yazıları: CM.icerik.m('ana.bolum.n', 'sayfadaki metin') → panelde yazılmış metin YA DA sayfadaki metin. Özel metin yalnız kayıtlı özgün özeti sayfadakiyle aynıysa kullanılır
   (sayfanın kendi metni değişmişse eski özel metin basılmaz). Özet: boşluklar tek boşluk, FNV-1a 32 bit, UTF-16 birimleri (sunucudaki kahyon_site.ozet ile aynı).
   CM.icerik.al() → {serit, alt_cumle, bant} | null · CM.icerik.gorsel(img, dosya) → görseli okuyup resme koyar */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var API = 'https://api.kahyonmasa.com.tr', AD = 'kahyon_masa_tanitim'   /* 'cm_' ile başlamaz: veri.js o ön eki eski kayıt sayıp taşır ve siler */;
  var ALAN = /(^|\.)(kahyon\.com\.tr|kahyonofis\.com\.tr|kahyonmasa\.com\.tr|kahyon\.com|linkedin\.com|instagram\.com|osym\.gov\.tr|meb\.gov\.tr)$/;
  var GORSEL = /^\/v1\/icerik\/gorsel\/[0-9a-f]{40}\.(webp|jpg|png)$/;
  function metin(x, n) { return typeof x === 'string' && x.length <= n && !/[<>]/.test(x) ? x : ''; }
  function bag(x) { try { var u = new URL(x); return u.protocol === 'https:' && !u.username && !u.port && ALAN.test(u.hostname) ? u.href : ''; } catch (e) { return ''; } }
  function ozet(t) {
    t = t.replace(/[ \t\n\r\f\v\u00a0]+/g, ' ').replace(/^ | $/g, ''); var h = 0x811C9DC5, i;
    for (i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('00000000' + (h >>> 0).toString(16)).slice(-8);
  }
  var kopya = { ham: null, m: null }, gelen, KULLANILAN = {};      /* gelen: bu açılışta sunucudan gelen ham yazı (tanımsız: henüz gelmedi; null: içerik yok). Depo kapalıyken de görünsün diye bellekte durur */
  function hamAl() { return gelen !== undefined ? gelen : localStorage.getItem(AD); }
  function m(k, t) {
    KULLANILAN[k] = t;
    try {
      var ham = hamAl();
      if (ham !== kopya.ham) { var d = JSON.parse(ham || 'null'); kopya = { ham: ham, m: d && d.tr && d.tr.m && typeof d.tr.m === 'object' ? d.tr.m : null }; }
      var r = kopya.m && kopya.m[k];
      if (!r || typeof r.t !== 'string' || typeof r.o !== 'string' || !r.t || r.t.length > 600 || /[<>]/.test(r.t) || r.o !== ozet(t)) return t;
      return r.t;
    } catch (e) { return t; }
  }
  /* "Sayılarla masa" (defter m321): yalnız /v1/ozellikler'de sayilar:true ise /v1/sayilar okunur. Kapalı, yanıtsız, yavaş (4 sn), bozuk ya da internetsiz: null (sayfada hiç iz kalmaz).
     Yalnız sunucunun verdiği, yuvarlanmış ve 100 ve üstü tam sayılar alınır; başka alan yok sayılır. */
  var SAYI_ALAN = ['cihaz', 'acilis_30gun', 'calisma_30gun', 'bagli'];
  function getir(yol) {
    var d = window.AbortController ? new AbortController() : null, zm = d ? setTimeout(function () { d.abort(); }, 4000) : 0;
    return fetch(API + yol, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: d ? d.signal : undefined }).then(function (y) { clearTimeout(zm); if (!y.ok) throw 0; return y.json(); }, function (e) { clearTimeout(zm); throw e; });
  }
  function sayilar() {
    if (!window.fetch || navigator.onLine === false) return Promise.resolve(null);
    return getir('/v1/ozellikler').then(function (o) {
      if (!o || o.sayilar !== true) return null;
      return getir('/v1/sayilar').then(function (j) {
        var S = j && j.sayilar, r = {}, n = 0;
        if (!S || typeof S !== 'object') return null;
        SAYI_ALAN.forEach(function (k) { var v = S[k]; if (typeof v === 'number' && v % 1 === 0 && v >= 100 && v <= 1e9) { r[k] = v; n++; } });
        /* hesaplama anı: yalnız SUNUCUNUN verdiği UTC dakika damgası; yoksa ya da bozuksa zaman yok (istemci saatiyle tahmin edilmez) */
        var z = typeof j.guncelleme === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:00Z$/.test(j.guncelleme) ? new Date(j.guncelleme) : null;
        return n ? { sayilar: r, zaman: z && !isNaN(z.getTime()) ? z : null } : null;
      });
    }).catch(function () { return null; });
  }
  function al() {
    var d, r = {}, i, x;
    try { d = JSON.parse(hamAl() || 'null'); d = d && d.tr; } catch (e) { d = null; }
    if (!d || typeof d !== 'object') return null;
    if (metin(d.alt_cumle, 220)) r.alt_cumle = d.alt_cumle;
    if (d.serit && typeof d.serit === 'object' && metin(d.serit.metin, 140)) r.serit = { metin: d.serit.metin, baglanti: bag(d.serit.baglanti), baglanti_metni: metin(d.serit.baglanti_metni, 40) || 'Ayrıntı' };
    if (Array.isArray(d.bant)) {
      r.bant = [];
      for (i = 0; i < d.bant.length && r.bant.length < 3; i++) { x = d.bant[i]; if (x && GORSEL.test(x.dosya) && metin(x.alt, 160)) r.bant.push({ dosya: x.dosya, alt: x.alt, aciklama: metin(x.aciklama, 160), en: +x.en > 0 ? +x.en : 4, boy: +x.boy > 0 ? +x.boy : 3 }); }
      if (!r.bant.length) delete r.bant;
    }
    return r.alt_cumle || r.serit || r.bant ? r : null;
  }
  /* görsel: sayfanın güvenlik kuralı dış adresten resim göstermez; dosya okunur ve resme veri adresi olarak konur */
  function gorsel(img, dosya) {
    if (!GORSEL.test(dosya) || !window.fetch || !window.FileReader) return;
    fetch(API + dosya, { credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (y) { if (!y.ok) throw 0; return y.blob(); }).then(function (b) {
      if (!/^image\/(webp|jpeg|png)$/.test(b.type) || b.size > 450 * 1024) return;
      var o = new FileReader(); o.onload = function () { img.src = o.result; }; o.readAsDataURL(b);
    }).catch(function () { /* görsel gelmezse yeri boş kalır */ });
  }
  /* Yeni yanıt: karşılama açıksa değişen yazılar ona söylenir ([[eski, yeni]], üst: şerit, ana cümle ya da bant değişti mi). Aynıysa hiçbir şey yapılmaz. */
  function geldi(yeni) {
    var once = null, eski = {}, ust, D = [];
    try { once = hamAl(); } catch (e) { /* depo kapalı */ }
    if (yeni === once) return;
    Object.keys(KULLANILAN).forEach(function (k) { eski[k] = m(k, KULLANILAN[k]); });
    try { ust = JSON.stringify(al()); } catch (e) { ust = 'null'; }
    gelen = yeni;
    Object.keys(eski).forEach(function (k) { var y = m(k, KULLANILAN[k]); if (y !== eski[k]) D.push([eski[k], y]); });
    ust = JSON.stringify(al()) !== ust;
    if ((D.length || ust) && typeof CM.icerik.degisince === 'function') { try { CM.icerik.degisince(D, ust); } catch (e) { /* sayfa olduğu gibi kalır */ } }
  }
  var suruyor = false, sonSoru = 0;
  function sor() {
    if (suruyor || !window.fetch || navigator.onLine === false) return;
    suruyor = true; sonSoru = Date.now();
    var d = window.AbortController ? new AbortController() : null, zm = d ? setTimeout(function () { d.abort(); }, 4000) : 0;
    /* 'no-cache': tarayıcının sakladığı eski yanıt kullanılmaz, sunucuya 'değişti mi' diye sorulur */
    fetch(API + '/v1/icerik/masadayim', { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer', signal: d ? d.signal : undefined }).then(function (y) { if (!y.ok) throw 0; return y.text(); }).then(function (t) {
      clearTimeout(zm); suruyor = false;
      var j = JSON.parse(t), ic = j && j.icerik;
      if (!ic || typeof ic !== 'object' || t.length > 120000) return;
      var yeni = Object.keys(ic).length ? JSON.stringify(ic) : null;
      geldi(yeni);
      try { if (yeni) localStorage.setItem(AD, yeni); else localStorage.removeItem(AD); } catch (e) { /* depo kapalı */ }
    }).catch(function () { clearTimeout(zm); suruyor = false; });
  }
  /* karşılama her açılışında sorar (masa günlerce açık kalsa da “Hakkında” panelde yazılanı gösterir); peş peşe açılışta iki saniyede bir */
  function tazele() { if (Date.now() - sonSoru > 2000) sor(); }
  function ilkSor() { if (!sonSoru) sor(); }
  function bosAnda() { if (window.requestIdleCallback) requestIdleCallback(ilkSor, { timeout: 5000 }); else setTimeout(ilkSor, 1500); }
  if (document.readyState === 'complete') bosAnda(); else window.addEventListener('load', bosAnda);
  CM.icerik = { al: al, gorsel: gorsel, m: m, sayilar: sayilar, tazele: tazele, degisince: null };      /* tazele: karşılama açılınca beklemeden sorulur (masanın içinde boş anda) */
})();
