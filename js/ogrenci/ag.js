/* Kahyon Çalışma Masası · veri tasarrufu (madde 12).
   Video oynatıcısı (YouTube'dan yüklenir) ve ilan listesinin güncellenmesi yalnız Wi-Fi'da yapılır.
   Bağlantı türü navigator.connection ile okunur (Chromium tabanlı tarayıcılar; Safari ve Firefox vermez).
   Tür bilinmiyorsa ya da mobil veriyse varsayılan GÜVENLİDİR: kendiliğinden indirme yapılmaz, kullanıcıya sorulur.
   Ayar: ayarlar.veriKip = 'wifi' (varsayılan, "Yalnız Wi-Fi'da") | 'her' ("Her bağlantıda"). Hiçbir şey dışarı gönderilmez. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, V = CM.veri;

  function baglanti() { try { return navigator.connection || navigator.mozConnection || navigator.webkitConnection || null; } catch (e) { return null; } }
  /* 'wifi' | 'mobil' | 'tasarruf' (tarayıcının veri tasarrufu modu açık) | 'bilinmiyor' */
  function tur() {
    var c = baglanti();
    if (!c) return 'bilinmiyor';
    if (c.saveData === true) return 'tasarruf';
    if (c.type === 'wifi' || c.type === 'ethernet') return 'wifi';
    if (c.type === 'cellular') return 'mobil';
    return 'bilinmiyor';
  }
  /* Telefon / tablet mi? Bağlantı türü bilinmediğinde yalnız bunlarda sorulur; bilgisayarda (PC öncelikli) sorulmaz. */
  function mobilAygit() {
    try {
      if (navigator.userAgentData && typeof navigator.userAgentData.mobile === 'boolean') return navigator.userAgentData.mobile;
      var ua = navigator.userAgent || '';
      return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    } catch (e) { return true; }
  }
  function kip() { var a = V.al('ayarlar', {}) || {}; return a.veriKip === 'her' ? 'her' : 'wifi'; }
  /* 'evet' (hemen yapılabilir) | 'hayir' (mobil / tasarruf modu) | 'sor' (tür bilinmiyor) */
  function izin() {
    if (kip() === 'her') return 'evet';
    var t = tur();
    if (t === 'wifi') return 'evet';
    if (t === 'mobil' || t === 'tasarruf') return 'hayir';
    return mobilAygit() ? 'sor' : 'evet';   // tür bilinmiyor: bilgisayarda sorma, telefonda güvenli varsayılan (sor)
  }
  var METIN = {
    mobil: 'Şu an mobil veri kullanıyor görünüyorsun.',
    tasarruf: 'Tarayıcının veri tasarrufu modu açık.',
    bilinmiyor: 'Bu tarayıcı bağlantı türünü (Wi-Fi mı, mobil veri mi) söylemiyor.'
  };
  /* Yapılmak istenen işlem veri harcayacaksa Promise<bool> ile kullanıcıya sorar. ne: 'video' | 'ilan' */
  function onayIste(ne) {
    var i = izin();
    if (i === 'evet') return Promise.resolve(true);
    var ad = ne === 'video' ? 'Video internetten yüklenir ve çok veri harcayabilir.' : 'İlan listesi internetten güncellenir.';
    var hatirla = ui.el('input', { type: 'checkbox', class: 'vd-kutu' });
    var t = tur(), baslik = t === 'bilinmiyor' ? (ne === 'video' ? 'Video internetten yüklensin mi?' : 'Şimdi güncellensin mi?') : (ne === 'video' ? 'Mobil veriyle video açılsın mı?' : 'Şimdi güncellensin mi?');
    return ui.onayla({
      baslik: baslik,
      metin: ui.el('div', { class: 'yigin' },
        ui.el('p', METIN[t] + ' ' + ad + ' Veri tasarrufu açık olduğu için bunu Wi-Fi’da yapmanı öneririz. Wi-Fi’dayım ya da harcamayı kabul ediyorum diyorsan devam et; kararı sen verirsin.'),
        ui.el('label', { class: 'vd-onay' }, hatirla, ui.el('span', 'Bir daha sorma (Ayarlar › Veri tasarrufu’ndan değiştirebilirsin)'))),
      evet: 'Devam et', hayir: 'Vazgeç'
    }).then(function (e) {
      if (e && hatirla.checked) V.degistir('ayarlar', function (a) { a.veriKip = 'her'; }, {});
      return e;
    });
  }
  /* Sürümün önbelleğindeki kayıtlı kopyayı ağa gitmeden okur (servis çalışanını da atlar, arka plan yenilemesi tetiklenmez). */
  function kayitli(yol) {
    if (!window.caches) return Promise.resolve(null);
    var adres; try { adres = new URL(CM.KOK + yol, window.location.href).href; } catch (e) { return Promise.resolve(null); }
    return window.caches.open(CM.SURUM).then(function (c) { return c.match(adres, { ignoreSearch: true }); })
      .then(function (y) { return y ? y.json() : null; }).catch(function () { return null; });
  }

  CM.ag = { mobilAygit: mobilAygit, tur: tur, kip: kip, izin: izin, onayIste: onayIste, kayitli: kayitli, METIN: METIN };

  var c = baglanti();
  if (c && c.addEventListener) { try { c.addEventListener('change', function () { CM.olay.yay('ag', tur()); }); } catch (e) { /* yok say */ } }
})();
