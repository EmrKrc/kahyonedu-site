/* Kahyon Çalışma Masası · Sessiz kütüphane sayacı (CM.kutuphane).
   Odak sayacı çalışırken (duraklatılmamış, bitmemiş) ve sekme görünürken, ayar açıksa, sunucuya yalnız "bir masa açık" bilgisi gider.
   Oturum kodu: sayfa açıkken bellekte üretilen 24 hex karakter; localStorage / IndexedDB / çereze ASLA yazılmaz, sayfa kapanınca yok olur.
   Ad, cihaz, konum gitmez; gönderilen tek şey bu rastgele kod. Ayar: ayarlar.kutuphane (kapalıyken hiç istek yapılmaz). Seçim yapılmamışsa yalnız 18 yaşından küçük olmadığını yazanda açık başlar (22.12). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ADRES = 'https://api.kahyonmasa.com.tr/v1/nabiz', ARALIK = 60000, ZAMAN = 5000;

  var kod = null;            // yalnız bellekte
  var istenen = false;       // odak sayacı şu an çalışıyor mu
  var tik = null, ucus = null, son = null, dinleyen = [];

  function kodUret() {
    if (kod) return kod;
    var c = window.crypto;
    if (!c || !c.getRandomValues) return null;
    var b = new Uint8Array(12); c.getRandomValues(b);
    kod = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    return kod;
  }
  function acikMi() {
    if (!CM.veri || !CM.veri.al) return false;
    var a = CM.veri.al('ayarlar', {}) || {};
    if (a.kutuphane === true || a.kutuphane === false) return a.kutuphane;
    return !(CM.kucukMu ? CM.kucukMu() : (CM.veri.al('profil', {}) || {}).on8Alti !== false);
  }
  function haber() { dinleyen.slice().forEach(function (f) { try { f(); } catch (e) { /* yok say */ } }); }
  function ayarla(y) { son = y; haber(); }

  function gonder() {
    if (ucus || !istenen || !acikMi() || document.hidden) return;
    var k = kodUret(); if (!k || typeof fetch !== 'function') return;
    var ac = typeof AbortController === 'function' ? new AbortController() : null;
    var z = setTimeout(function () { if (ac) ac.abort(); }, ZAMAN);
    ucus = ac || true;
    fetch(ADRES, {
      method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ o: k }), signal: ac ? ac.signal : undefined
    }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      clearTimeout(z); ucus = null;
      if (!istenen || !acikMi()) return;
      if (j && j.az === true) ayarla('az');
      else if (j && typeof j.acik === 'number' && isFinite(j.acik) && j.acik >= 1) ayarla(Math.round(j.acik));
      else ayarla(null);
    }).catch(function () { clearTimeout(z); ucus = null; if (istenen) ayarla(null); });   // sessizce yok say; yeniden deneme yağmuru yok
  }

  /* Nabız yalnız: odak çalışıyor + ayar açık + sekme görünür. Aksi hâlde zamanlayıcı temizlenir. */
  function guncelle() {
    var olmali = istenen && acikMi() && !document.hidden;
    if (olmali && !tik) { gonder(); tik = setInterval(gonder, ARALIK); }
    else if (!olmali && tik) { clearInterval(tik); tik = null; }
    if (!olmali && ucus && ucus.abort) { try { ucus.abort(); } catch (e) { /* yok say */ } }
    if ((!istenen || !acikMi()) && son !== null) ayarla(null);
  }
  document.addEventListener('visibilitychange', guncelle);

  CM.kutuphane = {
    /* Odak çalışma fazı başladı / sürüyor. */
    baslat: function () { istenen = true; guncelle(); },
    /* Odak durdu, duraklatıldı, bitti ya da kapandı. */
    durdur: function () { istenen = false; guncelle(); },
    /* Ayar değişince çağrılır. */
    yenile: function () { guncelle(); },
    acik: acikMi,
    dinle: function (f) { dinleyen.push(f); },
    /* Odak ekranındaki satırın metni; yanıt yoksa ''. */
    metin: function () {
      if (!istenen || !acikMi()) return '';
      if (son === 'az') return 'Şu an seninle birlikte birkaç kişi çalışıyor.';
      if (typeof son === 'number') return 'Şu an seninle birlikte yaklaşık ' + son + '\u00a0kişi çalışıyor.';
      return '';
    }
  };
})();
