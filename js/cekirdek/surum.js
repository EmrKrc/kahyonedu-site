/* Kahyon Çalışma Masası · sürüm ve kök yol.
   Bu dosyayı sw.js de importScripts ile yükler: yalnız CM.SURUM değişince bütün önbellek yenilenir.
   Yeni yayında SURUM'u değiştirmek yeter. */
(function (g) {
  'use strict';
  var CM = g.CM = g.CM || {};
  CM.SURUM = 'cm-2027.01.02-386';          // önbellek adı
  CM.AG_ONCE = true;                     // açılış yeni sürümü BEKLEMEZ (06-10); 12.12'den beri sw.js önce kayıtlı kopyayı verir, yeni sürüm arkada kurulur ve şeritle bildirilir
  CM.ROL_ESITLE = false;                 // veli ve öğretmen kayıtlarının cihazlar arası taşınması (esitlerol.js). false: kart, düğme ve motor hiç yüklenmez; kayıtlar olduğu gibi cihazda kalır
  /* Gerçek telefon ve tablette denenene kadar herkese kapalıdır. Yalnız ekibin deneme bağlantısı, açıldığı cihazda açar (burada sözün özeti durur); 11 Ocak 2027'de kendiliğinden biter. */
  if (g.document) { try { var dene = /[?&]cihaz-dene=([a-z0-9]{1,40})(&|$)/.exec(g.location.search), oz = function (s) { var a = 0xdeadbeef, b = 0x41c6ce57, i, c; for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507); a ^= Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507); b ^= Math.imul(a ^ (a >>> 13), 3266489909); return String(4294967296 * (2097151 & b) + (a >>> 0)); }; if (dene) g.localStorage.setItem('cm2_cihaz_dene', dene[1]); if (oz(g.localStorage.getItem('cm2_cihaz_dene') || '') === '1887172723124407' && new Date() < new Date(2027, 0, 11)) CM.ROL_ESITLE = true; } catch (e) { /* yok say */ } }
  CM.APPSTORE = 'https://apps.apple.com/tr/app/id6852474680';      // iPhone ve iPad: “Ana ekrana ekle” yerine App Store (2 Ocak 2027). Android'de ana ekrana ekleme sürer
  CM.SURUM_AD = CM.SURUM.replace(/^cm-/, ''); // ekranda görünen sürüm adı
  // Açılışta gerekmeyen ekran stilleri ilk boyamayı bekletmesin (index.html: media="print" data-gec); betik çalışınca hepsi açılır.
  if (g.document) { try { [].forEach.call(g.document.querySelectorAll('link[data-gec]'), function (l) { l.media = 'all'; }); } catch (e) { /* yok say */ } }
  // CM.KOK: calisma/ klasörünün tam adresi (sonu "/"). veli/ ve ogretmen/ sayfalarında da doğru çıkar,
  // çünkü bu betiğin kendi adresinden hesaplanır (…/calisma/js/cekirdek/surum.js → …/calisma/).
  if (g.document && g.document.currentScript && g.document.currentScript.src) {
    try { CM.KOK = new URL('../../', g.document.currentScript.src).href; } catch (e) { CM.KOK = './'; }
  } else if (!CM.KOK) {
    CM.KOK = './';
  }
  /* CM.ortam(): cihaz ve tarayıcı tanısı (tanıtım, "Telefonuna ekle" anlatımı ve kurulum daveti aynı yerden okur).
     cihaz: 'ios' | 'android' | 'pc' · tarayici: 'safari' | 'chrome' | 'samsung' | 'firefox' | 'edge' | 'diger' · kurulu: ana ekrandan açıldı
     ic: sayfa bir uygulamanın kendi penceresinde açıldıysa o uygulamanın adı ('Instagram', 'Facebook', 'LinkedIn', 'TikTok', 'X', …; tanınmayan: 'uygulama'), değilse null.
     O pencerede "Ana ekrana ekle" yoktur ve kayıtlar tarayıcıyla ortak değildir; bu yüzden kişi kayıt girmeden önce tarayıcıya yönlendirilir. */
  CM.ortam = function () {
    var n = g.navigator || {}, ua = String(n.userAgent || ''), o = { ic: null, kurulu: false };
    o.ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && n.maxTouchPoints > 1);
    o.android = !o.ios && /Android/.test(ua);
    o.cihaz = o.ios ? 'ios' : o.android ? 'android' : 'pc';
    try { o.kurulu = !!((g.matchMedia && g.matchMedia('(display-mode: standalone)').matches) || n.standalone === true); } catch (e) { o.kurulu = false; }
    o.tarayici = /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox\/|FxiOS/.test(ua) ? 'firefox' : /Edg(e|A|iOS)?\//.test(ua) ? 'edge' : /Chrome\/|CriOS/.test(ua) ? 'chrome' : /Safari\//.test(ua) ? 'safari' : 'diger';
    if (!o.kurulu) {
      o.ic = /Instagram/.test(ua) ? 'Instagram'
        : /FBAN|FBAV|FB_IAB|FB4A|FBIOS/.test(ua) ? (/Messenger/.test(ua) ? 'Messenger' : 'Facebook')
        : /LinkedInApp/.test(ua) ? 'LinkedIn'
        : /musical_ly|BytedanceWebview|TikTok|trill_/.test(ua) ? 'TikTok'
        : /Twitter for |TwitterAndroid/.test(ua) ? 'X'
        : /Snapchat/.test(ua) ? 'Snapchat'
        : /Pinterest/.test(ua) ? 'Pinterest'
        : (o.android && /; wv\)/.test(ua)) || (o.ios && /AppleWebKit/.test(ua) && !/Safari\//.test(ua)) ? 'uygulama' : null;
    }
    return o;
  };
  // Küçük olay yolu (ekranlar arası haber): CM.olay.dinle('gun', fn) · CM.olay.yay('gun', veri)
  var dinleyen = {};
  CM.olay = {
    dinle: function (ad, fn) {
      (dinleyen[ad] = dinleyen[ad] || []).push(fn);
      return function () { var L = dinleyen[ad] || [], i = L.indexOf(fn); if (i >= 0) L.splice(i, 1); };
    },
    yay: function (ad, veri) {
      (dinleyen[ad] || []).slice().forEach(function (fn) { try { fn(veri); } catch (e) { if (g.console) console.error(e); } });
    }
  };
})(self);
