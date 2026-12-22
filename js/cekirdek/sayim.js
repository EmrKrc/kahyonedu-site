/* Kahyon Çalışma Masası · günlük isimsiz sayım ve duyuru şeridi (13.12).
   1) Sayım: masa her cihazda GÜNDE BİR KEZ sunucuya yalnız "bugün açıldı" (ve ilk kez açılıyorsa "yeni") bilgisi gönderir.
      Kimlik, IP, cihaz, konum gitmez; sunucu yalnız günlük toplamı tutar. Ayar: ayarlar.sayim (varsayılan açık; "Sessiz kütüphane"yi eskiden kapatmış olanda kapalı kalır).
   2) Duyuru: masa açılınca yönetimin yayınladığı kısa duyuruyu okur (bakım, yenilik); öğrenci kapatınca aynı duyuru bir daha görünmez. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var API = 'https://api.kahyonmasa.com.tr/v1/';
  function bugun() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } return null; }
  function acikMi() { var a = CM.veri && CM.veri.al ? CM.veri.al('ayarlar', {}) : {}; if (!a) return true; return a.sayim === true || a.sayim === false ? a.sayim : a.kutuphane !== false; }
  function say() {
    if (!acikMi() || navigator.onLine === false || typeof fetch !== 'function') return;
    var g = bugun(); if (ls('cm2_sayim_gun') === g) return;
    var yeni = ls('cm2_sayim_ilk') ? 0 : 1;
    fetch(API + 'gun', { method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ y: yeni }) })
      .then(function (r) { if (r.ok) { ls('cm2_sayim_gun', g); ls('cm2_sayim_ilk', g); } }, function () { /* sonra yeniden denenir */ });
  }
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
  function basla() { setTimeout(function () { try { say(); } catch (e) { /* yok say */ } try { duyuru(); } catch (e) { /* yok say */ } }, 2500); }
  if (CM.veri && CM.veri.hazirla) CM.veri.hazirla().then(basla, basla); else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', basla); else basla();
  window.addEventListener('online', function () { try { say(); } catch (e) { /* yok say */ } });
  CM.sayim = { say: say, duyuru: duyuru, acik: acikMi };
})();
