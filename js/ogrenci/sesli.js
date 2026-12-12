/* Kahyon Çalışma Masası · sesli okuma (madde 11).
   Tarayıcının kendi konuşma sentezini kullanır (Web Speech API · speechSynthesis): ses cihazda üretilir, internet ve dış hizmet gerekmez
   (cihazın Türkçe sesi "yerel" ise). Türkçe ses yoksa başka dilde ses KULLANILMAZ (Türkçeyi doğru okuyamaz); dürüstçe söylenir.
   Açma/kapama: Ayarlar › Erişilebilirlik (ayarlar.sesli). Açıkken üst çubukta "Bu ekranı sesli oku" düğmesi çıkar; ekran değişince okuma durur.
   Okunan metin yalnız ekranda görünen yazıdır; hiçbir şey kaydedilmez ya da gönderilmez. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri;
  var SS = null;
  try { SS = window.speechSynthesis || null; } catch (e) { SS = null; }
  var okuyor = false, sira = 0;

  if (ui.SIMGE && !ui.SIMGE.ses) ui.SIMGE.ses = 'M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11';

  function sesler() { try { return SS ? (SS.getVoices() || []) : []; } catch (e) { return []; } }
  /* Türkçe ses: yerel olanı öne al (internetsiz çalışır). Dönen: {ses, yerel} ya da null. */
  function trSes() {
    var L = sesler().filter(function (s) { return /^tr([-_]|$)/i.test(String(s.lang || '')); });
    if (!L.length) return null;
    var yerel = L.filter(function (s) { return s.localService; })[0];
    return { ses: yerel || L[0], yerel: !!yerel };
  }
  /* durum: 'yok' (tarayıcı desteklemiyor) | 'sessiz' (Türkçe ses yok) | 'yerel' | 'cevrimici' (ses var ama internet kullanabilir) | 'bekle' (sesler henüz yüklenmedi) */
  function durum() {
    if (!SS || typeof window.SpeechSynthesisUtterance !== 'function') return 'yok';
    var t = trSes();
    if (t) return t.yerel ? 'yerel' : 'cevrimici';
    return sesler().length ? 'sessiz' : 'bekle';
  }
  var DURUM_METIN = {
    yok: 'Bu tarayıcı sesli okumayı desteklemiyor.',
    sessiz: 'Bu cihazda Türkçe ses yok, bu yüzden sesli okuma çalışmaz. Başka dilde bir ses Türkçeyi doğru okuyamaz; o yüzden onu kullanmıyoruz. Cihazının ayarlarından (Erişilebilirlik ya da Metin okuma) Türkçe ses yüklersen çalışır.',
    yerel: 'Cihazının Türkçe sesi bulundu. Ses cihazında üretilir; internet gerekmez.',
    cevrimici: 'Türkçe ses bulundu ama bu ses internet kullanıyor olabilir. İnternetsizken çalışmayabilir.',
    bekle: 'Cihazın sesleri henüz yüklenmedi ya da hiç ses yok. Birkaç saniye sonra yeniden dene.'
  };

  /* Ekranda görünen yazı → okunacak parçalar (≈ 200 karaktere kadar cümle grupları; bazı tarayıcılar uzun metni yarıda keser). */
  function parcalar(metin) {
    var c = String(metin || '').replace(/[ \t]+/g, ' ').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean), out = [];
    c.forEach(function (satir) {
      var cumleler = satir.match(/[^.!?…]+[.!?…]*/g) || [satir], akim = '';
      cumleler.forEach(function (x) {
        if ((akim + ' ' + x).length > 200 && akim) { out.push(akim.trim()); akim = x; } else akim += ' ' + x;
      });
      if (akim.trim()) out.push(akim.trim());
    });
    /* 200 karakteri aşan noktasız parçalar boşlukta zorla bölünür (bazı tarayıcılar uzun metni yarıda keser). */
    var son = [];
    out.forEach(function (p) {
      while (p.length > 200) {
        var k = p.lastIndexOf(' ', 200); if (k < 100) k = 200;
        son.push(p.slice(0, k).trim()); p = p.slice(k).trim();
      }
      if (p) son.push(p);
    });
    return son;
  }
  function ekranMetni() {
    var kap = document.getElementById('ekranKap'); if (!kap) return '';
    var ust = document.getElementById('ekranBaslik');
    return ((ust ? ust.textContent + '.\n' : '') + kap.innerText).trim();
  }

  function dugmeGuncelle() {
    var d = document.getElementById('sesliDugme'); if (!d) return;
    d.setAttribute('aria-pressed', okuyor ? 'true' : 'false');
    d.setAttribute('aria-label', okuyor ? 'Sesli okumayı durdur' : 'Bu ekranı sesli oku');
    d.title = okuyor ? 'Sesli okumayı durdur' : 'Bu ekranı sesli oku';
  }
  function durdur() {
    sira++; okuyor = false;
    try { if (SS) SS.cancel(); } catch (e) { /* yok say */ }
    dugmeGuncelle();
  }
  function oku(metin) {
    var d = durum();
    if (d === 'yok' || d === 'sessiz' || d === 'bekle') { ui.bildir(DURUM_METIN[d], { tur: 'uyari', sure: 9000 }); return false; }
    var t = trSes();
    if (!t.yerel && navigator.onLine === false) { ui.bildir('Bu Türkçe ses internet kullanıyor ve şu an internet yok. Cihaz ayarlarından yerel bir Türkçe ses yüklersen internetsiz de çalışır.', { tur: 'uyari', sure: 9000 }); return false; }
    var P = parcalar(metin == null ? ekranMetni() : metin);
    if (!P.length) { ui.bildir('Okunacak yazı yok.'); return false; }
    try { SS.cancel(); } catch (e) { /* yok say */ }
    var bu = ++sira; okuyor = true; dugmeGuncelle();
    P.forEach(function (p, i) {
      var u = new window.SpeechSynthesisUtterance(p);
      u.lang = t.ses.lang || 'tr-TR'; u.voice = t.ses; u.rate = 0.95;
      u.onend = function () { if (bu === sira && i === P.length - 1) { okuyor = false; dugmeGuncelle(); } };
      u.onerror = function (o) { if (bu === sira && o && o.error !== 'interrupted' && o.error !== 'canceled') { okuyor = false; dugmeGuncelle(); } };
      try { SS.speak(u); } catch (e) { okuyor = false; dugmeGuncelle(); }
    });
    return true;
  }

  function acikMi() { var a = V.al('ayarlar', {}) || {}; return a.sesli === true; }
  function dugmeKur() {
    var ust = document.querySelector('.ust'), var_ = document.getElementById('sesliDugme');
    if (!ust) return;
    if (!acikMi()) { if (var_) { durdur(); var_.parentNode.removeChild(var_); } return; }
    if (var_) return;
    var d = el('button', { type: 'button', id: 'sesliDugme', class: 'dugme sade simgeli', 'aria-pressed': 'false', 'aria-label': 'Bu ekranı sesli oku', title: 'Bu ekranı sesli oku',
      onclick: function () { if (okuyor) durdur(); else oku(); } }, ui.simge('ses', { boyut: 24 }));
    ust.appendChild(d);
    dugmeGuncelle();
  }

  CM.sesli = { durum: durum, durumMetin: function (k) { return DURUM_METIN[k || durum()]; }, oku: oku, durdur: durdur, trSes: trSes, parcalar: parcalar };

  if (SS && SS.addEventListener) { try { SS.addEventListener('voiceschanged', function () { CM.olay.yay('sesler'); }); } catch (e) { /* yok say */ } }
  CM.olay.dinle('ekran', function () { durdur(); dugmeKur(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && okuyor) durdur(); });
  window.addEventListener('pagehide', function () { try { if (SS) SS.cancel(); } catch (e) { /* yok say */ } });
  V.dinle(function (ad) { if (ad === 'ayarlar' || ad === '*') dugmeKur(); });
  CM.olay.dinle('acilis-bitti', dugmeKur);
})();
