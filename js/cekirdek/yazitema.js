/* Kahyon Çalışma Masası · içerik sayfaları (sınav programları, Masa Bülteni) için tema tercihi.
   Masadaki güneş/ay düğmesiyle aynı 'tema' anahtarını (cm2_hizli) okur ve yazar; seçim yoksa cihazın renk ayarı geçerlidir.
   Renk seçeneği de (18.12; lavanta · gok · adacayi · klasik) aynı kayıttan okunur: 'renk' yoksa dolu kayıt = klasik, boş kayıt = lavanta
   (js/cekirdek/renkerken.js ile aynı kural; bu sayfalar o dosyayı yüklemediği için küçük tablo burada da durur).
   Başka veri okumaz, ağa bağlanmaz. Sayfanın <head> içinde (boyamadan önce) yüklenir. */
(function () {
  'use strict';
  var ANAHTAR = 'cm2_hizli', kok = document.documentElement;
  var GUNES = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>';
  var AY = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.2A8.5 8.5 0 0 1 9.8 4a8.5 8.5 0 1 0 10.2 10.2z"/></svg>';
  function oku() { try { var o = JSON.parse(window.localStorage.getItem(ANAHTAR) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  var ZEMIN = { lavanta: ['#F7F6FC', '#181824'], gok: ['#F3F8FB', '#13202A'], adacayi: ['#F4F7F1', '#171E19'], klasik: ['#F7F5F0', '#141B24'] };
  function renk(o) {
    if (typeof o.renk === 'string' && ZEMIN.hasOwnProperty(o.renk)) return o.renk;
    for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) return 'klasik';
    return 'lavanta';
  }
  function tercih() { var t = oku().tema; return t === 'koyu' || t === 'kontrast' ? 'koyu' : t === 'acik' ? 'acik' : null; }
  function koyuMu() { var t = tercih(); if (t) return t === 'koyu'; try { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch (e) { return false; } }
  function guncelle() {
    var t = tercih(); if (t) kok.setAttribute('data-tema', t); else kok.removeAttribute('data-tema');
    var koyu = koyuMu(), ad = koyu ? 'Açık temaya geç' : 'Koyu temaya geç';
    var r = renk(oku()), z = ZEMIN[r];
    if (kok.getAttribute('data-renk') !== r) kok.setAttribute('data-renk', r);
    var m = document.querySelectorAll ? document.querySelectorAll('meta[name="theme-color"]') : [];
    // Seçim yoksa her etiket kendi ortamının (açık / koyu) zeminini taşır; seçim varsa ikisi de seçilen temanın zeminini.
    for (var i = 0; i < m.length; i++) m[i].setAttribute('content', t ? z[koyu ? 1 : 0] : z[/dark/.test(m[i].getAttribute('media') || '') ? 1 : 0]);
    var d = document.querySelectorAll ? document.querySelectorAll('[data-tema-dugme]') : [];
    for (var j = 0; j < d.length; j++) { d[j].setAttribute('aria-label', ad); d[j].setAttribute('title', ad); d[j].innerHTML = koyu ? GUNES : AY; }
  }
  function degistir() {
    var o = oku(); if (!(typeof o.renk === 'string' && ZEMIN.hasOwnProperty(o.renk))) o.renk = renk(o);   // ilk yazışta renk damgalanır (yeni gelen lavanta kalır)
    o.tema = koyuMu() ? 'acik' : 'koyu';
    try { window.localStorage.setItem(ANAHTAR, JSON.stringify(o)); } catch (e) { /* özel gezinme */ }
    guncelle();
  }
  function gizli() { if (document.hidden) kok.setAttribute('data-gizli', ''); else kok.removeAttribute('data-gizli'); }
  document.addEventListener('visibilitychange', gizli); gizli();   // sekme gizliyken logo animasyonu durur
  guncelle();
  document.addEventListener('DOMContentLoaded', function () {
    guncelle();
    var d = document.querySelectorAll('[data-tema-dugme]');
    for (var i = 0; i < d.length; i++) d[i].addEventListener('click', degistir);
  });
  try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', guncelle); } catch (e) { /* eski tarayıcı */ }
})();
