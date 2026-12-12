/* Kahyon Çalışma Masası · "Sorun bildir" penceresi.
   Sunucu yok, ağ isteği yok: e-posta kişinin kendi uygulamasında açılır (mailto). Önce masanın içinde ne gideceği gösterilir;
   her teknik satırı öğrenci tek tek çıkarabilir. Kayıt, not, sınav sonucu, ad, okul, tam tarayıcı kimliği HİÇ eklenmez.
   Başka dosyaya bağlı değildir (ayrı sayfalarda da çalışır). CM.sorun.ac({ekran, kucuk}) · CM.sorun.SOZ = yanıt sözü. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ADR = 'calisma@kahyon.com.tr';
  var SOZ = 'Ekibimiz ilgilenir; en geç 24 saat içinde cevap veririz.';
  var TURLER = [
    ['calismiyor', 'Bir şey çalışmıyor'],
    ['gorunum', 'Ekran bozuk ya da yanlış görünüyor'],
    ['kayip', 'Kayıtlarım kayboldu'],
    ['baska', 'Başka bir sorun']
  ];

  function el(ad, oz) {
    var e = document.createElement(ad), i, c;
    if (oz) Object.keys(oz).forEach(function (k) { if (oz[k] !== null && oz[k] !== undefined && oz[k] !== false) e.setAttribute(k, oz[k]); });
    for (i = 2; i < arguments.length; i++) { c = arguments[i]; if (c === null || c === undefined) continue; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    return e;
  }

  /* ---------- kaba teknik bilgi (tam userAgent metni hiçbir yerde tutulmaz ya da gönderilmez) ---------- */
  function ua() { return String((navigator && navigator.userAgent) || ''); }
  function ana(re, s) { var m = re.exec(s); return m ? m[1] : ''; }
  function cihazTuru() {
    var s = ua(), dokunma = (navigator.maxTouchPoints || 0) > 1;
    if (/iPad|Tablet/i.test(s) || (/Macintosh/.test(s) && dokunma)) return 'tablet';
    if (/Android/i.test(s)) return /Mobile/i.test(s) ? 'telefon' : 'tablet';
    if (/iPhone|iPod|Mobile/i.test(s)) return 'telefon';
    return 'bilgisayar';
  }
  function isletimSistemi() {
    var s = ua();
    if (/Windows/i.test(s)) return 'Windows';
    if (/Android/i.test(s)) return 'Android';
    if (/iPhone|iPad|iPod/i.test(s) || (/Macintosh/.test(s) && (navigator.maxTouchPoints || 0) > 1)) return 'iOS / iPadOS';
    if (/Macintosh|Mac OS X/i.test(s)) return 'macOS';
    if (/CrOS/.test(s)) return 'ChromeOS';
    if (/Linux/i.test(s)) return 'Linux';
    return 'bilinmiyor';
  }
  function tarayici() {
    var s = ua(), v;
    if ((v = ana(/\bEdg(?:e|A|iOS)?\/(\d+)/, s))) return 'Edge ' + v;
    if ((v = ana(/\bOPR\/(\d+)/, s))) return 'Opera ' + v;
    if ((v = ana(/SamsungBrowser\/(\d+)/, s))) return 'Samsung Internet ' + v;
    if ((v = ana(/\b(?:Firefox|FxiOS)\/(\d+)/, s))) return 'Firefox ' + v;
    if ((v = ana(/\b(?:Chrome|CriOS)\/(\d+)/, s))) return 'Chrome ' + v;
    if ((v = ana(/Version\/(\d+)[^ ]* (?:Mobile\/\S+ )?Safari/, s)) || /Safari/.test(s)) return 'Safari' + (v ? ' ' + v : '');
    return 'bilinmiyor';
  }
  function ekranKodu(o) {
    if (o && o.ekran) return String(o.ekran);
    var m = /^#\/([a-z0-9-]+)/.exec(window.location.hash || ''), yol = window.location.pathname || '';
    if (m) return m[1];
    if (/\/veli\//.test(yol)) return 'veli';
    if (/\/ogretmen\//.test(yol)) return 'ogretmen';
    if (/\/nasil\//.test(yol)) return 'nasil';
    if (/\/yenilikler\//.test(yol)) return 'yenilikler';
    return 'ana';
  }
  function anaEkranda() {
    try { if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true; } catch (e) { /* yok say */ }
    return navigator.standalone === true;
  }
  function satirlar(o) {
    var sw = false;
    try { sw = !!(navigator.serviceWorker && navigator.serviceWorker.controller); } catch (e) { /* yok say */ }
    return [
      { kod: 'surum', et: 'Masa sürümü', deger: String(CM.SURUM || 'bilinmiyor') },
      { kod: 'cihaz', et: 'Cihaz türü', deger: cihazTuru() },
      { kod: 'isletim', et: 'İşletim sistemi', deger: isletimSistemi() },
      { kod: 'tarayici', et: 'Tarayıcı', deger: tarayici() },
      { kod: 'ekran', et: 'Bulunduğun ekran', deger: ekranKodu(o) },
      { kod: 'ana', et: 'Ana ekrana eklenmiş', deger: anaEkranda() ? 'evet' : 'hayır' },
      { kod: 'cevrimdisi', et: 'Çevrimdışı çalışma parçası', deger: sw ? 'etkin' : 'etkin değil' },
      { kod: 'dil', et: 'Dil', deger: String(navigator.language || 'bilinmiyor').slice(0, 12) }
    ];
  }

  var acik = null;
  function ac(o) {
    o = o || {};
    if (acik) return acik;
    var onceki = document.activeElement, tur = 'calismiyor', S = satirlar(o), secili = {};
    S.forEach(function (x) { secili[x.kod] = true; });
    var uid = 'sb' + Math.floor(Math.random() * 1e6);

    var metin = el('textarea', { class: 'girdi', id: uid + 'm', rows: 5, maxlength: 800, placeholder: 'Ne oldu, ne bekliyordun? Hangi adımda oldu?' });
    var yedekPanel = el('div', { class: 'sb-kayip', hidden: '', role: 'group', 'aria-label': 'Kayıtların kaybolduysa' });
    var onizle = el('pre', { class: 'sb-onizle' });
    var gonder = el('a', { class: 'dugme ana', href: 'mailto:' + ADR }, 'E-posta uygulamasında aç');
    var durum = el('p', { class: 'ikincil', role: 'status' });

    function turAd() { return TURLER.filter(function (t) { return t[0] === tur; })[0][1]; }
    function konu() { return 'Çalışma Masası · Sorun bildirimi' + (secili.surum ? ' · ' + (CM.SURUM || '') : ''); }
    function govde() {
      var L = ['Sorunun türü: ' + turAd(), '', metin.value.trim().slice(0, 800), ''], k = S.filter(function (x) { return secili[x.kod]; });
      if (k.length) { L.push('—', 'Teknik bilgi (kendi seçtiklerim):'); k.forEach(function (x) { L.push(x.et + ': ' + x.deger); }); }
      else L.push('—', 'Teknik bilgi eklenmedi.');
      return L.join('\n');
    }
    function guncelle() {
      var g = govde();
      onizle.textContent = 'Konu: ' + konu() + '\n\n' + g;
      gonder.setAttribute('href', 'mailto:' + ADR + '?subject=' + encodeURIComponent(konu()) + '&body=' + encodeURIComponent(g));
      yedekPanel.hidden = tur !== 'kayip';
    }

    /* tür seçimi */
    var turKap = el('fieldset', { class: 'sb-grup' }, el('legend', null, 'Ne tür bir sorun?'));
    TURLER.forEach(function (t) {
      var r = el('input', { type: 'radio', name: uid + 't', value: t[0], checked: t[0] === tur ? '' : null });
      r.checked = t[0] === tur;
      r.addEventListener('change', function () { if (r.checked) { tur = t[0]; guncelle(); } });
      turKap.appendChild(el('label', { class: 'sb-satir' }, r, el('span', null, t[1])));
    });

    /* kayıt kaybı yardımı: önce geri yükleme adımları */
    var ayarDugme = null;
    if (CM.ekran && CM.ekran.var && CM.ekran.var('ayarlar')) {
      ayarDugme = el('button', { type: 'button', class: 'dugme ikinci' }, 'Ayarlar’ı aç');
      ayarDugme.addEventListener('click', function () { kapat(false); CM.ekran.git('ayarlar'); });
    }
    yedekPanel.appendChild(el('h3', null, 'Önce yedekten geri yüklemeyi dene'));
    yedekPanel.appendChild(el('ol', { class: 'sb-adim' },
      el('li', null, 'Masayı kayıtlarını girdiğin cihazda ve aynı tarayıcıda aç. Başka bir tarayıcıda, gizli sekmede ya da ana ekrana eklenmiş uygulamada kayıtların görünmeyebilir; ana ekrandaki uygulama tarayıcıdan ayrı bir kayıt alanı kullanabilir.'),
      el('li', null, 'Birden çok profil varsa profil seçiciden diğer profillere de bak.'),
      el('li', null, 'Daha önce “Yedek al” ile bir dosya indirdiysen (adı kahyon-calisma-masasi-yedek-… ile başlar): Ayarlar › Verin › “Yedekten geri yükle”ye bas ve o dosyayı seç.'),
      el('li', null, 'Yedek dosyan yoksa kayıtları biz de geri getiremeyiz; kayıtların bizde değil, yalnız cihazında durur.')));
    if (ayarDugme) yedekPanel.appendChild(el('div', { class: 'dugmeler' }, ayarDugme));
    yedekPanel.appendChild(el('p', { class: 'sb-not' }, 'Yedek dosyası e-postaya kendiliğinden eklenmez. Dosyayı bize göndermek istersen yalnız sen karar verirsin; 18 yaşından küçüksen velinle birlikte karar ver. Çoğu zaman geri yükleme için bize göndermen gerekmez.'));

    /* teknik bilgi satırları */
    var tekKap = el('fieldset', { class: 'sb-grup' },
      el('legend', null, 'E-postaya eklenecek teknik bilgi'),
      el('p', { class: 'sb-not' }, 'Sorunu bulmamıza yarar. İstemediğin satırın işaretini kaldır; o satır gönderilmez.'));
    S.forEach(function (x) {
      var c = el('input', { type: 'checkbox', checked: '' });
      c.checked = true;
      c.addEventListener('change', function () { secili[x.kod] = c.checked; guncelle(); });
      tekKap.appendChild(el('label', { class: 'sb-satir' }, c, el('span', null, x.et + ': ', el('b', null, x.deger))));
    });
    tekKap.appendChild(el('p', { class: 'sb-not' }, 'Hiçbir zaman eklenmez: kayıtların, notların, sınav sonuçların, adın, okulun. Tam tarayıcı kimliği de gönderilmez.'));

    var kopyala = el('button', { type: 'button', class: 'dugme ikinci' }, 'Metni kopyala');
    kopyala.addEventListener('click', function () {
      var t = 'Konu: ' + konu() + '\n\n' + govde(), ok;
      try { ok = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : null; } catch (e) { ok = null; }
      if (!ok) { durum.textContent = 'Kopyalanamadı. “Gidecek metni gör” bölümünden metni elle seçebilirsin.'; return; }
      ok.then(function () { durum.textContent = 'Metin kopyalandı. ' + ADR + ' adresine kendi e-postandan gönderebilirsin.'; }, function () { durum.textContent = 'Kopyalanamadı. “Gidecek metni gör” bölümünden metni elle seçebilirsin.'; });
    });
    var kapatDugme = el('button', { type: 'button', class: 'dugme ikinci' }, 'Kapat');

    var bid = uid + 'b';
    var dlg = el('dialog', { class: 'pencere genis sb-pencere', 'aria-labelledby': bid },
      el('div', { class: 'pencere-ust' }, el('h2', { id: bid, tabindex: '-1' }, 'Sorun bildir')),
      el('div', { class: 'pencere-govde' },
        el('p', null, 'Hiçbir şey kendiliğinden gönderilmez. Aşağıda e-postaya neyin ekleneceğini görür, istemediğini çıkarırsın; sonra e-posta uygulaman açılır ve göndermek senin elindedir.'),
        turKap, yedekPanel,
        el('div', { class: 'alan' }, el('label', { class: 'alan-etiket', for: uid + 'm' }, 'Sorunu birkaç cümleyle yaz'), metin,
          el('small', { class: 'alan-ipucu' }, 'En çok 800 harf. Adını, okulunu ya da telefonunu yazman gerekmez.')),
        tekKap,
        el('p', { class: 'sb-not' }, 'İstersen ekran görüntüsü de ekleyebilirsin (e-posta uygulamanda). Önce üzerinde adın, okulun ya da notların görünmediğinden emin ol.'),
        el('details', { class: 'sb-detay' }, el('summary', null, 'Gidecek metni gör'), onizle),
        el('p', { class: 'sb-soz' }, SOZ),
        o.kucuk === false ? null : el('p', { class: 'sb-not' }, '18 yaşından küçüksen göndermeden önce velinle birlikte bakabilirsin.'),
        durum),
      el('div', { class: 'pencere-alt' }, gonder, kopyala, kapatDugme));

    function kapat(odakVer) {
      acik = null;
      try { if (dlg.open && dlg.close) dlg.close(); } catch (e) { /* yok say */ }
      if (dlg.parentNode) dlg.parentNode.removeChild(dlg);
      if (odakVer !== false && onceki && onceki.focus && document.contains(onceki)) { try { onceki.focus(); } catch (e) { /* yok say */ } }
    }
    kapatDugme.addEventListener('click', function () { kapat(); });
    dlg.addEventListener('cancel', function (ev) { ev.preventDefault(); kapat(); });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) kapat(); });
    metin.addEventListener('input', guncelle);
    guncelle();
    document.body.appendChild(dlg);
    try { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); } catch (e) { dlg.setAttribute('open', ''); }
    try { metin.focus(); } catch (e) { /* yok say */ }
    acik = { kapat: kapat, dialog: dlg };
    return acik;
  }

  /* Sayfa içi küçük düğme (nasıl kullanılır, karşılama): CM.sorun.dugme({sinif, kucuk}) */
  function dugme(o) {
    o = o || {};
    var d = el('button', { type: 'button', class: o.sinif || 'dugme ikinci' }, 'Sorun bildir');
    d.addEventListener('click', function () { ac(o); });
    return d;
  }

  CM.sorun = { ac: ac, dugme: dugme, SOZ: SOZ, ADRES: ADR, satirlar: satirlar };
})();
