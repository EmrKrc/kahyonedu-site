/* Masadayım · günün sözü (panelden yazılan takvim 20.12; beş kesim: ortaokul, lise, yetişkin, veli, öğretmen 24.12).
   Kaynak sırası: 1) panelden yazılan gün (sunucu takvimi; son kopyası bu cihazda) · 2) o güne ayrılmış söz (ozelGun) · 3) grubun dönen listesi.
   Dosya: veri/sozler.json {sozler:[{metin, kisi, kaynak, ataturk, aciklama?, grup?:['orta','lise','yetiskin','veli','ogretmen'], ozelGun?:'AA-GG'}]}; kodda gömülü söz yoktur.
   grup yoksa söz beş kesimde de döner. Dosya yoksa şerit hiç görünmez.
   BOY (2 Ocak 2027): panelden yazılan sözde yalnız harf ve rakam sayılır (en çok 160); boşluk, nokta ve satır başı sayılmaz. Satırlar korunur (en çok 6 satır, toplam en çok 400 işaret).
   GRUP CİHAZDA seçilir, sunucuya GİTMEZ: LGS → orta · 18 yaşını doldurduğunu söyleyen → yetişkin · YKS, MSÜ ya da 18 altı → lise · öbürleri → yetişkin · belli değilse lise. Veli ve öğretmen masasında kesim sayfanın kendisinden gelir (body data-ks).
   Sunucu yoksa, yanıt bozuksa ya da takvim boşsa dosyadaki sözler aynen sürer. Aynı gün, aynı gruptaki herkes aynı sözü görür. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var API = 'https://api.kahyonmasa.com.tr/v1/soz', AD = 'cm2_soz_takvim', ARA = 54 * 6e4, YOKLA = 5 * 6e4, EN = 160, EN_SATIR = 6, EN_HAM = 400;      // açık masada panelden yazılan söz en geç 1 saatte görünür (54 dk + en çok 5 dk)
  var GRUP = ['orta', 'lise', 'yetiskin', 'veli', 'ogretmen'];      // sıra sunucudaki kahyon_soz.py › GRUPLAR ile AYNI olmalı
  var sozler = null, soz = null, takvim = null, sonIstek = 0, taze = 0;

  function gunu(kaydir) { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate() + (kaydir || 0)); }
  function gunSira(d) { return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
  function ayGun(d) { return ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function metinMi(x, en) { return typeof x === 'string' && !!x.trim() && x.length <= en; }
  /* Panelden yazılan söz: harf sınırı, satırları ayrı ayrı kırpılmış hâli → metin | null. Boyu uymayan sözün yerine hazır söz gösterilir. */
  function panelMetni(x) {
    if (typeof x !== 'string' || x.length > EN_HAM) return null;
    var L = x.replace(/\r\n?/g, '\n').split('\n').map(function (s) { return s.replace(/\s+/g, ' ').trim(); }).filter(Boolean), harf = (L.join('').match(/[A-Za-z0-9\u00c0-\u024f]/g) || []).length;
    return harf && harf <= EN && L.length <= EN_SATIR ? L.join('\n') : null;
  }
  function gecerli(s) { return !!s && typeof s === 'object' && metinMi(s.metin, 400) && metinMi(s.kisi, 120); }

  /* ---------- yaş grubu ---------- */
  function sayfa() { var d = window.document, b = d && d.body, k = b && b.getAttribute ? b.getAttribute('data-ks') : ''; return k === 'veli' || k === 'ogretmen' ? k : ''; }
  function grupBul() {
    if (sayfa()) return sayfa();
    var p = null, h = null;
    try { p = CM.veri && CM.veri.al ? CM.veri.al('profil', null) : null; } catch (e) { p = null; }
    try { h = CM.veri && CM.veri.hizli ? CM.veri.hizli.al('sozGrup', null) : null; } catch (e) { h = null; }
    if (!p || !p.program) return GRUP.indexOf(h) >= 0 ? h : 'lise';            // kayıtlar açılmadan (açılış sahnesi) son bilinen grup
    var g = p.program === 'lgs' ? 'orta' : p.on8Alti === false && !(CM.kucukMu && CM.kucukMu(p)) ? 'yetiskin' : (p.program === 'yks' || p.program === 'msu' || p.on8Alti === true) ? 'lise' : 'yetiskin';
    if (h !== g) { try { CM.veri.hizli.koy('sozGrup', g); } catch (e) { /* yok say */ } }
    return g;
  }

  /* ---------- panelden yazılan takvim ---------- */
  /* {yil:2026, gunler:{'12-20':{orta:{m,k,s}, lise:…, yetiskin:…}}}: yalnız elle yazılmış günler gelir. m metin · k kişi · s kaynak */
  function takvimTemizle(v, yil) {
    if (!v || typeof v !== 'object' || v.yil !== yil || !v.gunler || typeof v.gunler !== 'object') return null;
    var o = { yil: yil, gunler: {} };
    Object.keys(v.gunler).slice(0, 400).forEach(function (g) {
      if (!/^\d{2}-\d{2}$/.test(g)) return;
      var x = v.gunler[g], y = {};
      GRUP.forEach(function (k) {
        var s = x && x[k], m = s ? panelMetni(s.m) : null; if (!m) return;
        y[k] = { metin: m, kisi: metinMi(s.k, 80) ? s.k.trim() : 'Masadayım', kaynak: metinMi(s.s, 160) ? s.s.trim() : '' };
      });
      if (Object.keys(y).length) o.gunler[g] = y;
    });
    return o;
  }
  function kopyaOku() { try { var o = JSON.parse(window.localStorage.getItem(AD) || 'null'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  /* degisti: takvim öncekinden farklıysa bir kez çağrılır (açık ekran yenilensin) */
  function takvimYukle(degisti) {
    var yil = new Date().getFullYear(), k = kopyaOku(), once = JSON.stringify(takvim);
    function bak() { if (degisti && JSON.stringify(takvim) !== once) { once = JSON.stringify(takvim); degisti(); } }
    if (takvim && takvim.yil !== yil) { takvim = null; taze = 0; }
    if (!taze || (+k.zaman || 0) > taze) takvim = takvimTemizle(k.v, yil);      // başka sekme yenilemiş olabilir; cihaza yazılamadıysa bellekteki yeni söz eskisine dönmez
    bak();
    if (CM.ornekKip || !window.fetch || (k.yil === yil && Date.now() - (+k.zaman || 0) < ARA && Date.now() >= (+k.zaman || 0))) return;
    if (sonIstek && Date.now() >= sonIstek && Date.now() - sonIstek < ARA) return;      // cihazda yer yoksa bile sunucuya saatte birden sık sorulmaz
    sonIstek = Date.now();
    function yaz(v) { try { window.localStorage.setItem(AD, JSON.stringify({ yil: yil, zaman: Date.now(), v: v || null })); } catch (e) { /* yer yok: bir sonraki açılışta yeniden */ } }
    fetch(API + '?yil=' + yil, { credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (y) {
      if (y.status === 404) { yaz(k.yil === yil ? k.v : null); return null; }   // sunucuda takvim yok: bir saat sonra yeniden sorulur
      if (!y.ok) throw new Error('yok');
      return y.json().then(function (v) { var t = takvimTemizle(v, yil); if (!t) throw new Error('bicim'); takvim = t; taze = Date.now(); yaz(v); bak(); });
    }).catch(function () { if (navigator.onLine !== false) yaz(k.yil === yil ? k.v : null); else sonIstek = 0; /* internet yoksa son kopya ya da dosya; sunucu yanıtsızsa bir saat sonra yeniden sorulur */ });
  }

  /* Açık ekrandaki söz kutusu yerinde yenilenir: yalnız sözün kendisi değişir, ekran yeniden çizilmez, odak ve kaydırma yerinde kalır. */
  function ekranTazele() {
    [].forEach.call(document.querySelectorAll('section.kart.soz'), function (eski) {
      var y = CM.soz.serit(); if (!y || y.textContent === eski.textContent) return;
      [].slice.call(eski.children).forEach(function (c) { if (/^(Q|CITE)$/.test(c.tagName) || c.classList.contains('soz-sozcuk')) eski.removeChild(c); });
      var ilk = eski.firstChild; [].slice.call(y.childNodes).forEach(function (c) { eski.insertBefore(c, ilk); });
      eski.classList.toggle('ataturk', y.classList.contains('ataturk'));
    });
  }
  /* Masa açık kaldıkça: beş dakikada bir ve ekrana dönünce "zamanı geldi mi" diye bakılır; sunucuya en çok 54 dakikada bir sorulur. Gizli sekme sormaz. */
  var yoklaniyor = false;
  function yoklamaKur() {
    if (yoklaniyor || CM.ornekKip || !window.setInterval) return;
    yoklaniyor = true;
    function bir() { if (document.hidden) return; try { takvimYukle(ekranTazele); } catch (e) { /* yok say */ } }
    window.setInterval(bir, YOKLA); document.addEventListener('visibilitychange', bir);
  }

  CM.soz = {
    hazir: false, GRUPLAR: GRUP, grup: grupBul,
    /* Promise<bool> — reddetmez */
    yukle: function () {
      if (soz) return soz;
      try { takvimYukle(ekranTazele); } catch (e) { takvim = null; }
      yoklamaKur();
      soz = fetch(CM.KOK + 'veri/sozler.json', { credentials: 'same-origin' }).then(function (y) {
        if (!y.ok) throw new Error('yok');
        return y.json();
      }).then(function (v) {
        var L = v && Array.isArray(v.sozler) ? v.sozler.filter(gecerli) : [];
        sozler = L.length ? L : null; CM.soz.hazir = !!sozler;
        return CM.soz.hazir;
      }).catch(function () { sozler = null; CM.soz.hazir = false; return false; });
      return soz;
    },
    /* gunun(0) bugünün, gunun(-1) dünün sözü: {metin, kisi, kaynak, ataturk} | null. grup verilmezse öğrencinin kendi grubu. */
    gunun: function (kaydir, grup) {
      if (!sozler) return null;
      var d = gunu(kaydir), g = GRUP.indexOf(grup) >= 0 ? grup : grupBul(), ag = ayGun(d), t = takvim && takvim.yil === d.getFullYear() && takvim.gunler[ag];
      if (t && t[g]) return t[g];
      var L = sozler.filter(function (s) { return !Array.isArray(s.grup) || !s.grup.length || s.grup.indexOf(g) >= 0; });
      if (!L.length) L = sozler;
      var ozel = L.filter(function (s) { return s.ozelGun === ag; });
      if (ozel.length) return ozel[d.getFullYear() % ozel.length];
      var D = L.filter(function (s) { return !s.ozelGun; }); if (!D.length) D = L;
      return D[(gunSira(d) + GRUP.indexOf(g) * 17) % D.length];
    },
    kaynakYaz: function (s) { return s.kisi + (s.kaynak ? ' · ' + s.kaynak : ''); },
    /* Veli ve öğretmen masasının Bugün ekranı: liste henüz okunmadıysa kutu boş durur (CSS gizler), okununca dolar */
    kap: function (sinif) {
      var k = CM.ui.el('div', { class: sinif || '' });
      function doldur() { var s = CM.soz.serit(); if (s && !k.firstChild) k.appendChild(s); }
      if (sozler) doldur(); else CM.soz.yukle().then(function (ok) { if (ok) doldur(); });
      return k;
    },
    /* Bugün ekranındaki şerit; söz yoksa null */
    serit: function () {
      var s = CM.soz.gunun(0); if (!s) return null;
      var el = CM.ui.el;
      return el('section', { class: 'kart soz' + (s.ataturk ? ' ataturk' : ''), 'aria-label': 'Bugünün sözü' },
        el('q', s.metin),
        el('cite', el('b', s.kisi), s.kaynak ? ' · ' + s.kaynak : null),
        typeof s.aciklama === 'string' && s.aciklama.trim() ? el('p', { class: 'soz-sozcuk' }, el('b', 'Sözcükler: '), s.aciklama) : null);
    }
  };
})();
