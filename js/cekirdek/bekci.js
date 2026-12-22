/* Masadayım · açılış bekçisi (22.12). Sayfanın ilk betiğidir, başka hiçbir dosyaya bağlı değildir; eski tarayıcıda da çalışsın diye sade yazılır.
   Masa açılamazsa (bir dosya inmedi ya da tarayıcı hata verdi) ekran boş kalmasın: ne olduğunu, kayıtların durduğunu ve ne yapılacağını yazar.
   Ekranı çizen dosya (kabuk.js, veli.js, ogretmen.js) masa açılınca CM.bekci.tamam() der; yazı çıkmışsa kendiliğinden kalkar.
   Hiçbir yere bilgi göndermez, hiçbir şey kaydetmez. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var SIZ = /\/(veli|ogretmen)(\/|$)/.test(window.location.pathname);
  /* Bekleme: 8 sn'de sakin not. Uyarı: dosya inmediyse sayfa bittikten 4 sn, başka hatada 10 sn, hata yoksa 25 sn sonra; dosyalar hâlâ iniyorsa (yavaş internet) 60 sn. */
  var YAVAS = 8000;
  function sinir() { return !hazir ? 60000 : !hataVar ? 25000 : /^dosya inmedi/.test(hataVar) ? 4000 : 10000; }
  var acildi = false, hataVar = '', hazir = false, kutu = null, hal = '', bas = Date.now(), saat = null;

  function el(ad, oz, metin) { var e = document.createElement(ad), k; for (k in (oz || {})) e.setAttribute(k, oz[k]); if (metin) e.appendChild(document.createTextNode(metin)); return e; }
  function kaldir() { if (kutu && kutu.parentNode) kutu.parentNode.removeChild(kutu); kutu = null; hal = ''; }
  /* Şifre, tanıtım ya da bir soru ekrandaysa masa çalışıyor demektir: uyarı çıkmaz, süre baştan sayılır. */
  function baskaPencere() {
    var L = document.querySelectorAll('dialog[open], [role="dialog"], [data-kahyon-bakim]'), i;
    for (i = 0; i < L.length; i++) if (L[i].getClientRects().length) return true;
    return false;
  }

  function yavasYaz() {
    kaldir(); hal = 'yavas';
    kutu = el('div', { role: 'status', style: 'position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483000;max-width:calc(100% - 32px);box-sizing:border-box;padding:12px 18px;border-radius:14px;background:var(--yuzey,#FFFFFF);color:var(--yazi,#1D2733);border:1px solid var(--cizgi,#CBD2DA);font:16px/1.5 "Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;text-align:center' },
      SIZ ? 'Sayfa açılıyor. İnternet yavaş olabilir.' : 'Masa açılıyor. İnternet yavaş olabilir.');
    document.body.appendChild(kutu);
  }
  function olmadiYaz() {
    kaldir(); hal = 'olmadi';
    kutu = el('div', { role: 'alert', style: 'position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483000;overflow:auto;padding:24px;box-sizing:border-box;background:var(--zemin,#F7F5F0);color:var(--yazi,#1D2733);font:17px/1.55 "Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;display:flex;align-items:center;justify-content:center' });
    var ic = el('div', { style: 'max-width:28em;width:100%' });
    ic.appendChild(el('p', { style: 'margin:0 0 10px;font-size:22px;font-weight:600' }, SIZ ? 'Sayfa açılamadı' : 'Masa açılamadı'));
    ic.appendChild(el('p', { style: 'margin:0 0 10px' }, SIZ ? 'Kayıtlarınız bu cihazda duruyor, silinmedi.' : 'Kayıtların bu cihazda duruyor, silinmedi.'));
    ic.appendChild(el('p', { style: 'margin:0 0 18px' }, SIZ ? 'İnternetinizi kontrol edip sayfayı yenileyin. Tarayıcı verilerini temizlemeyin; kayıtlarınız orada duruyor.' : 'İnternetini kontrol edip sayfayı yenile. Tarayıcı verilerini temizleme; kayıtların orada duruyor.'));
    var D = 'display:inline-block;box-sizing:border-box;min-height:44px;margin:0 10px 10px 0;padding:10px 20px;border-radius:12px;font:inherit;font-weight:600;text-decoration:none;cursor:pointer;';
    var y = el('button', { type: 'button', style: D + 'border:1px solid var(--ana,#5B54A6);background:var(--ana,#5B54A6);color:var(--ana-ustu,#FFFFFF)' }, 'Sayfayı yenile');
    y.onclick = function () { window.location.reload(); };
    var b = el('button', { type: 'button', style: D + 'border:1px solid var(--cizgi,#8A94A0);background:transparent;color:inherit' }, 'Biraz daha bekle');
    b.onclick = function () { kaldir(); hataVar = ''; bas = Date.now(); };
    ic.appendChild(y); ic.appendChild(b);
    var p = el('p', { style: 'margin:8px 0 0' }, SIZ ? 'Yine açılmazsa bize yazın: ' : 'Yine açılmazsa bize yaz: ');
    p.appendChild(el('a', { style: 'color:inherit', href: 'mailto:merhaba@kahyonmasa.com.tr?subject=' + encodeURIComponent('Masadayım açılmadı') + '&body=' + encodeURIComponent('\n\nSorunu bulmamıza yardım eden satır: ' + (hataVar || 'uzun sürdü') + ' · ' + String(CM.SURUM || 'sürüm okunamadı')) }, 'merhaba@kahyonmasa.com.tr'));
    ic.appendChild(p); kutu.appendChild(ic); document.body.appendChild(kutu);
    try { y.focus(); } catch (e) { /* yok say */ }
  }
  function bak() {
    if (acildi || !document.body) return;
    if (baskaPencere()) { if (hal) kaldir(); bas = Date.now(); return; }
    var gecen = Date.now() - bas;
    if (hal !== 'olmadi' && gecen > sinir()) olmadiYaz();
    else if (!hal && gecen > YAVAS) yavasYaz();
  }

  window.addEventListener('error', function (o) {
    if (acildi) return;
    var h = o.target;
    if (h && h !== window && h.tagName) { if (h.tagName === 'SCRIPT') hataVar = hataVar || ('dosya inmedi: ' + String(h.src || '').split('/').pop().split('?')[0]); return; }
    /* Yalnız masanın kendi dosyaları: tarayıcı eklentilerinin hatası sayılmaz. */
    if (o.filename && String(o.filename).indexOf(window.location.origin) === 0) hataVar = hataVar || (String(o.filename).split('/').pop().split('?')[0] + ':' + (o.lineno || 0) + ' ' + String(o.message || '').slice(0, 120));
  }, true);
  document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { hazir = true; bas = Date.now(); }, 0); });

  function kur() { if (!saat) saat = setInterval(function () { if (acildi) { clearInterval(saat); saat = null; return; } bak(); }, 500); }
  CM.bekci = {
    /* Masa açıldı: yazı varsa kalkar, bekçi susar. */
    tamam: function () { acildi = true; kaldir(); if (saat) { clearInterval(saat); saat = null; } },
    /* Şifreden sonra kayıtlar açılırken yeniden bekle (o ana kadarki süre sayılmaz). */
    bekle: function () { acildi = false; hataVar = ''; bas = Date.now(); hazir = true; kur(); },
    hata: function (e) { if (!acildi) hataVar = hataVar || String((e && e.message) || e || 'hata').slice(0, 120); }
  };
  kur();
})();
