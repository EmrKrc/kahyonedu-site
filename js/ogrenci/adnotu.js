/* Masadayım · ad değişikliği notu: uygulamanın adı değişti; kayıtlara dokunmaz.
   Bir kez görünür, "Anladım" ile kapanır (cihazda CM.veri.hizli 'adNotu' = 1). Kişisel veri yok.
   Renk notu (18.12): önceden kullanan profilin rengi değişmedi (klasik); yeni renk seçenekleri bir kez, sakin bir satırla duyurulur.
   Ad notu görünüyorsa aynı anda çıkmaz (sonraki açılışa kalır). "Kapat" ya da "Renklere bak" ile kapanır (hizli 'renkNotu' = 1). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ANAHTAR = 'adNotu';
  function h() { return CM.veri && CM.veri.hizli; }
  var RENK_ANAHTAR = 'renkNotu';
  function renkGoster() {
    if (!h() || h().al(RENK_ANAHTAR, 0) || !CM.renk || !CM.veri.renkAl) return;
    if (document.getElementById('adNotu') || document.getElementById('renkNotu')) return;
    var a = (CM.veri.al && CM.veri.al('ayarlar', null)) || {};
    if (a.renkEski !== 1 || CM.veri.renkAl() !== CM.renk.ESKI) return;   // yalnız rengi klasik bırakılan eski profil
    var ui = CM.ui, el = ui && ui.el, orta = document.querySelector('.orta'), ic = document.getElementById('icerik');
    if (!el || !orta || !ic) return;
    function kapat() { h().koy(RENK_ANAHTAR, 1); if (kap.parentNode) kap.parentNode.removeChild(kap); }
    var kap = el('div', { id: 'renkNotu', class: 'ad-notu', role: 'note' },
      el('span', 'Yeni renk seçenekleri eklendi. Renklerin aynı kaldı; istersen Ayarlar’dan değiştirebilirsin.'),
      el('button', { type: 'button', class: 'dugme ikinci', onclick: function () { kapat(); if (CM.ekran && CM.ekran.git) CM.ekran.git('ayarlar', 'gorunum'); } }, 'Renklere bak'),
      el('button', { type: 'button', class: 'dugme sade', onclick: kapat }, 'Kapat'));
    orta.insertBefore(kap, ic);
  }
  function goster() {
    if (!h() || h().al(ANAHTAR, 0)) return;
    var p = CM.veri.al && CM.veri.al('profil', null);
    // Yalnız adı eski bilen kullanıcılar: kurulum tarihi ad değişikliğinden önce olanlar (tarihi olmayan çok eski kayıtta sınav seçilmiş olması yeter).
    if (!p || !(p.kurulum ? String(p.kurulum) < '2026-12-19' : !!p.program)) return;
    var ui = CM.ui, el = ui && ui.el, orta = document.querySelector('.orta'), ic = document.getElementById('icerik');
    if (!el || !orta || !ic || document.getElementById('adNotu')) return;
    var kap = el('div', { id: 'adNotu', class: 'ad-notu', role: 'note' },
      el('span', 'Adımız artık Masadayım. Adres, kayıtların ve şifren aynı.'),
      el('button', { type: 'button', class: 'dugme ikinci', onclick: function () { h().koy(ANAHTAR, 1); if (kap.parentNode) kap.parentNode.removeChild(kap); } }, 'Anladım'));
    orta.insertBefore(kap, ic);
  }
  function baslat() { setTimeout(function () { goster(); renkGoster(); }, 1200); }
  if (CM.olay && CM.olay.dinle) CM.olay.dinle('acilis-bitti', function () { setTimeout(function () { goster(); renkGoster(); }, 1500); });   // şifre kapısından sonra: önce ad notu, o kapandıktan sonraki açılışta renk notu
  if (document.readyState === 'complete') baslat(); else window.addEventListener('load', baslat);
})();
