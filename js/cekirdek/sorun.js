/* Kahyon Çalışma Masası · "Bize yaz" penceresi (soru, öneri, sorun tek yerde; 13.12).
   Gönder düğmesi mesajı masa sunucusuna iletir (IP kaydedilmez, 180 gün sonra silinir); e-posta uygulamasında açma (mailto) yedek yol olarak durur. Önce masanın içinde ne gideceği gösterilir;
   teknik bilginin tamamı tek kutuyla eklenir ya da çıkarılır. Kayıt, not, sınav sonucu, ad, okul, tam tarayıcı kimliği HİÇ eklenmez.
   Başka dosyaya bağlı değildir (ayrı sayfalarda da çalışır). CM.sorun.ac({ekran, kucuk, rehber}) · CM.sorun.SOZ = yanıt sözü (süre sözü verilmez, 23.12). rehber: veli sayfasının kalıcı rehberini açan işlev.
   Destek kartı (destekkart.js) yüklüyse Gönder'in ilk adımı odur; yüklü değilse pencere eskisi gibi çalışır.
   ekran 'veli' ya da 'ogretmen' ise bütün cümleler "siz" diyedir; öğrencide "sen". */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ADR = 'merhaba@kahyonmasa.com.tr';
  var SOZ = 'Ekibimiz okur; e-posta adresi bırakana döneriz.';
  var SOZ_YOK = 'Ekibimiz okur; bu ekrandan cevap gönderemiyoruz.';          // e-posta sorulmayan kişiye (18 yaşından küçük, yaşı belirsiz)
  var ACIL = ['Burası acil yardım yeri değildir; acil durumda ', '112', '.'];
  var taslak = null;                                                         // yalnız bellekte: gönderilemeden kapanan pencerenin yazısı (sayfa kapanınca yok olur; hiçbir yere yazılmaz, denetlenmez)
  var TURLER = [
    ['soru', 'Bir sorum var'],
    ['oneri', 'Masaya bir şey eklensin istiyorum'],
    ['calismiyor', 'Bir şey çalışmıyor'],
    ['gorunum', 'Ekran bozuk ya da yanlış görünüyor'],
    ['kayip', 'Kayıtlarım kayboldu'],
    ['baska', 'Başka bir sorun']
  ];

  function el(ad, oz) {
    var e = document.createElement(ad), i, c;
    if (oz) Object.keys(oz).forEach(function (k) { if (oz[k] !== null && oz[k] !== undefined && oz[k] !== false) e.setAttribute(k, oz[k]); });
    function ekle(c) { if (c === null || c === undefined || c === false) return; if (Array.isArray(c)) { c.forEach(ekle); return; } e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    for (i = 2; i < arguments.length; i++) ekle(arguments[i]);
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
  function sizMi(o) { return o.ekran === 'veli' || o.ekran === 'ogretmen'; }
  function satirlar(o) {
    var sw = false;
    try { sw = !!(navigator.serviceWorker && navigator.serviceWorker.controller); } catch (e) { /* yok say */ }
    return [
      { kod: 'surum', et: 'Masa sürümü', deger: String(CM.SURUM || 'bilinmiyor') },
      { kod: 'cihaz', et: 'Cihaz türü', deger: cihazTuru() },
      { kod: 'isletim', et: 'İşletim sistemi', deger: isletimSistemi() },
      { kod: 'tarayici', et: 'Tarayıcı', deger: tarayici() },
      { kod: 'ekran', et: o && sizMi(o) ? 'Bulunduğunuz ekran' : 'Bulunduğun ekran', deger: ekranKodu(o) },
      { kod: 'ana', et: 'Ana ekrana eklenmiş', deger: anaEkranda() ? 'evet' : 'hayır' },
      { kod: 'cevrimdisi', et: 'Çevrimdışı çalışma parçası', deger: sw ? 'etkin' : 'etkin değil' },
      { kod: 'dil', et: 'Dil', deger: String(navigator.language || 'bilinmiyor').slice(0, 12) }
    ];
  }

  /* 18 yaşından küçükten ve yaşı bilinmeyenden e-posta istenmez (22.12). → 'yetiskin' | 'kucuk' | 'yazilmamis' | 'belirsiz'
     Yaş yalnız masanın içinde okunur. Tanıtımda ve "Nasıl kullanılır?" sayfasında (CM.ekran yok) kimin yazdığı bilinmez → 'belirsiz': orada da e-posta sorulmaz (23.12).
     Örnek masadaki profil ziyaretçinin kendi bilgisi değildir → 'belirsiz'. 'yazilmamis': kendi masasında, yaşını yazmamış (alanın nasıl açılacağı söylenir; LGS'de söylenmez).
     Veli ve öğretmen ekranları kucuk:false verir. */
  function yasHali(o) {
    if (o.kucuk === false) return 'yetiskin';
    if (CM.ornekKip) return 'belirsiz';
    var p = null;
    try { p = CM.ekran && CM.ekran.var && CM.veri && CM.veri.al ? CM.veri.al('profil', null) : null; } catch (e) { p = null; }
    if (p && p.on8Alti === true) return 'kucuk';
    if (p && p.on8Alti === false) return 'yetiskin';
    return p && p.program !== 'lgs' ? 'yazilmamis' : 'belirsiz';
  }
  /* 18 yaşından büyük olduğunu yazmayanın mesajında telefon ya da e-posta var mı? → bulunanın adı | ''
     Kayıt kaybını bildiren kişi tarih, saat ve sürüm adı yazar; bunlar ve bizim adreslerimiz sayılmaz. */
  var KENDI = /[\w.+-]+@kahyon(?:masa)?\.com(?:\.tr)?(?![\w-]|\.\w)/gi;
  var TARIH = /(^|\D)(?:\d{1,2}[.\/-]\d{1,2}[.\/-](?:20)?\d{2}|20\d{2}[.\/-]\d{1,2}[.\/-]\d{1,2}(?:-\d+)?)(?!\d)/g;      // 22.12.2026 · 2026-12-22 · cm-2026.12.22-267
  var TELEFON = [
    /\d{10}/,                                                                                                   // 05551234567 · 5551234567 · 902321234567
    /(?:^|\D)(?:(?:00)?90|0)?[\s().\/-]{0,3}5\d{2}[\s().\/-]{0,3}\d{3}[\s().\/-]{0,3}\d{2}[\s().\/-]{0,3}\d{2}(?!\d)/,      // 0555 123 45 67 · 555-123-45-67
    /(?:^|\D)(?:(?:\+|00)90|0)[\s().\/-]{0,3}[2-58]\d{2}(?:[\s().\/-]{0,3}\d){7}/,                                // 0 (232) 123 45 67 · 0555 12 34 567
    /\+\d{1,3}(?:[\s().\/-]{0,3}\d){9}/                                                                         // +49 151 234 56 789
  ];
  function iletisimVar(m) {
    if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(m.replace(KENDI, ' '))) return 'e-posta adresi';
    var s = m.replace(TARIH, '$1x');
    return TELEFON.some(function (r) { return r.test(s); }) ? 'telefon numarası ya da ona benzeyen uzun bir numara' : '';
  }
  var acik = null;
  function ac(o) {
    o = o || {};
    if (acik) return acik;
    var siz = sizMi(o), d = function (sizli, senli) { return siz ? sizli : senli; };
    var yas = yasHali(o), epostaVar = yas === 'yetiskin';
    var CEVAP = yas === 'kucuk' ? 'Cevap istersen velin ya da güvendiğin bir yetişkin ' + ADR + ' adresine yazabilir.' : 'Cevap istersen ' + ADR + ' adresine e-postayla yaz; 18 yaşından küçüksen velin ya da güvendiğin bir yetişkin yazsın.';   // e-posta alanı olmayanlara
    if (taslak && !o.tur) o = Object.assign({}, o, { tur: taslak.tur });
    var onceki = document.activeElement, tur = o.tur || 'soru', S = satirlar(o), secili = {};
    function sorunMu() { return tur !== 'soru' && tur !== 'oneri'; }
    S.forEach(function (x) { secili[x.kod] = sorunMu(); });
    var uid = 'sb' + Math.floor(Math.random() * 1e6);

    var metin = el('textarea', { class: 'girdi', id: uid + 'm', rows: 5, maxlength: 800, placeholder: '' });
    var etiket = el('label', { class: 'alan-etiket', for: uid + 'm' }, '');
    var yedekPanel = el('div', { class: 'sb-kayip', hidden: '', role: 'group', 'aria-label': d('Kayıtlarınız kaybolduysa', 'Kayıtların kaybolduysa') });
    var onizle = el('pre', { class: 'sb-onizle' });
    var gonder = el('a', { class: 'dugme ikinci', href: 'mailto:' + ADR }, 'E-posta uygulamasında aç');
    var yolla = el('button', { type: 'button', class: 'dugme ana' }, 'Gönder');
    var eposta = el('input', { class: 'girdi', id: uid + 'e', type: 'email', inputmode: 'email', autocomplete: 'email', maxlength: 120, placeholder: 'ornek@eposta.com' });
    var baskaYol = null, velili = [];
    var durum = el('p', { class: 'ikincil', role: 'status' });
    if (taslak) { metin.value = String(taslak.metin || ''); taslak = null; }

    function turAd() { return TURLER.filter(function (t) { return t[0] === tur; })[0][1]; }
    function konu() { return 'Masadayım · ' + (tur === 'soru' ? 'Soru' : tur === 'oneri' ? 'Öneri' : 'Sorun bildirimi') + (sorunMu() && secili.surum ? ' · ' + (CM.SURUM || '') : ''); }
    function govde() {
      var L = ['Konu: ' + turAd(), '', metin.value.trim().slice(0, 800), ''], k = sorunMu() ? S.filter(function (x) { return secili[x.kod]; }) : [];
      if (k.length) { L.push('—', 'Cihaz bilgisi:'); k.forEach(function (x) { L.push(x.et + ': ' + x.deger); }); }
      return L.join('\n');
    }
    function guncelle() {
      var g = govde();
      onizle.textContent = 'Konu: ' + konu() + '\n\n' + g;
      gonder.setAttribute('href', 'mailto:' + ADR + '?subject=' + encodeURIComponent(konu()) + '&body=' + encodeURIComponent(g));
      yedekPanel.hidden = tur !== 'kayip';
      tekKap.hidden = !sorunMu();
      metin.setAttribute('placeholder', tur === 'soru' ? d('Merak ettiğinizi yazın.', 'Merak ettiğini yaz.') : tur === 'oneri' ? d('Ne olsun? Hangi işinizi kolaylaştırır?', 'Ne olsun? Hangi işini kolaylaştırır?') : d('Ne oldu, ne bekliyordunuz? Hangi adımda oldu?', 'Ne oldu, ne bekliyordun? Hangi adımda oldu?'));
      etiket.textContent = tur === 'soru' ? d('Sorunuzu yazın', 'Sorunu yaz') : tur === 'oneri' ? d('Öneriniz', 'Önerin') : d('Ne oldu? Birkaç cümleyle yazın', 'Ne oldu? Birkaç cümleyle yaz');
    }

    /* tür seçimi */
    var turKap = el('fieldset', { class: 'sb-grup' }, el('legend', null, d('Ne yazmak istiyorsunuz?', 'Ne yazmak istiyorsun?')));
    TURLER.forEach(function (t) {
      var r = el('input', { type: 'radio', name: uid + 't', value: t[0], checked: t[0] === tur ? '' : null });
      r.checked = t[0] === tur;
      r.addEventListener('change', function () { if (r.checked) { var once = sorunMu(); tur = t[0]; if (once !== sorunMu()) { S.forEach(function (x) { secili[x.kod] = sorunMu(); }); tekKutu.checked = sorunMu(); } guncelle(); } });
      turKap.appendChild(el('label', { class: 'sb-satir' }, r, el('span', null, t[1])));
    });

    /* kayıt kaybı yardımı: önce geri yükleme adımları */
    var ayarDugme = null;
    if (CM.ekran && CM.ekran.var && CM.ekran.var('ayarlar')) {
      ayarDugme = el('button', { type: 'button', class: 'dugme ikinci' }, 'Ayarlar’ı aç');
      ayarDugme.addEventListener('click', function () { kapat(false); CM.ekran.git('ayarlar', 'veri'); });
    }
    yedekPanel.appendChild(el('h3', null, d('Önce yedekten geri yüklemeyi deneyin', 'Önce yedekten geri yüklemeyi dene')));
    /* Veli ve öğretmenin yedeği öğrencininkinden ayrıdır: dosya adı, düğme adı ve yeri kendi sayfasınınkidir; profil seçici ve bağlı cihaz onlarda yoktur. */
    if (siz) yedekPanel.appendChild(el('ol', { class: 'sb-adim' },
      el('li', null, 'Bu sayfayı kayıtlarınızı girdiğiniz cihazda ve aynı tarayıcıda açın. Başka bir tarayıcıda, gizli sekmede ya da ana ekrana eklenmiş uygulamada kayıtlarınız görünmeyebilir; ana ekrandaki uygulama tarayıcıdan ayrı bir kayıt alanı kullanabilir.'),
      el('li', null, o.ekran === 'veli'
        ? 'Daha önce “Yedek dosyası indir” ile bir dosya indirdiyseniz (adı kahyon-veli-yedek- ile başlar): Ayarlar › Yedek › “Yedekten geri yükle”ye basıp o dosyayı seçin.'
        : 'Daha önce “Yedek dosyası indir” ile bir dosya indirdiyseniz (adı kahyon-ogretmen-yedek- ile başlar): “Yedekten geri yükle”ye basıp o dosyayı seçin. Düğme, hiç sınıfınız görünmüyorsa ilk ekranda, sınıfınız varsa “Daha” sekmesindeki “Yedek” kartındadır.'),
      el('li', null, 'Yedek dosyanız yoksa kayıtları biz de geri getiremeyiz; kayıtlarınız bizde değil, sizin cihazınızda durur.')));
    else yedekPanel.appendChild(el('ol', { class: 'sb-adim' },
      el('li', null, 'Masayı kayıtlarını girdiğin cihazda ve aynı tarayıcıda aç. Başka bir tarayıcıda, gizli sekmede ya da ana ekrana eklenmiş uygulamada kayıtların görünmeyebilir; ana ekrandaki uygulama tarayıcıdan ayrı bir kayıt alanı kullanabilir.'),
      el('li', null, 'Birden çok profil varsa profil seçiciden diğer profillere de bak.'),
      el('li', null, 'Daha önce “Yedek al” ile bir dosya indirdiysen (adı masadayim-yedek- ya da eski adıyla kahyon-calisma-masasi-yedek- ile başlar): Ayarlar › Verin › “Yedekten geri yükle”ye bas ve o dosyayı seç.'),
      el('li', null, 'Yedek dosyan ve bağlı başka cihazın yoksa kayıtları biz de geri getiremeyiz; kayıtların bizde değil, senin cihazında durur.')));
    if (ayarDugme) yedekPanel.appendChild(el('div', { class: 'dugmeler' }, ayarDugme));
    yedekPanel.appendChild(el('p', { class: 'sb-not' }, siz ? 'Yedek dosyası e-postaya kendiliğinden eklenmez. Dosyayı bize göndermek isterseniz yalnız siz karar verirsiniz; çoğu zaman geri yükleme için göndermeniz gerekmez.'
      : 'Yedek dosyası e-postaya kendiliğinden eklenmez. Dosyayı bize göndermek istersen yalnız sen karar verirsin; 18 yaşından küçüksen velinle birlikte karar ver. Çoğu zaman geri yükleme için bize göndermen gerekmez.'));

    /* teknik bilgi: tek seçim; ayrıntısı isteyene açılır */
    var tekKutu = el('input', { type: 'checkbox', checked: '' }); tekKutu.checked = sorunMu();
    tekKutu.addEventListener('change', function () { S.forEach(function (x) { secili[x.kod] = tekKutu.checked; }); guncelle(); });
    var tekKap = el('div', { class: 'sb-grup' },
      el('label', { class: 'sb-satir' }, tekKutu, el('span', null, d('Cihaz bilgisi de eklensin', 'Cihaz bilgisini ekle') + ' (masa sürümü, tarayıcı). Sorunu bulmamıza yardım eder.')),
      el('details', { class: 'kt-neden' }, el('summary', null, 'Neler eklenir?'),
        el('div', { class: 'kt-neden-ic' },
          el('ul', null, S.map(function (x) { return el('li', null, x.et + ': ', el('b', null, x.deger)); })),
          el('p', { class: 'sb-not' }, d('Hiçbir zaman eklenmez: kayıtlarınız, notlarınız, öğrenci özetleri, adınız, okulunuz.', 'Hiçbir zaman eklenmez: kayıtların, notların, sınav sonuçların, adın, okulun.')))));

    /* ---------- destek kartı (destekkart.js; yüklenmediyse gönderim olduğu gibi sürer) ----------
       Yalnız göndermek için bir düğmeye basılan metne bakılır (Gönder · "E-posta uygulamasında aç" · "Metni kopyala"); yazarken bakılmaz.
       Kart formun üstüne çizilir, yazı formda kalır. Aynı gönderimde bir kez çıkar; sonuç kartın durum satırına gerçek yanıta göre yazılır. */
    var kart = null, kartMetin = null, sonGonderim = null, pencereAcik = true;
    function DK() { return CM.destekKart && CM.destekKart.ac ? CM.destekKart : null; }
    function zorVar() { try { return !siz && !!(CM.ekran && CM.ekran.var && CM.ekran.git && CM.ekran.var('destek')); } catch (e) { return false; } }
    function zorGit() { CM.ekran.git('destek', 'konus'); }
    function bak(m) { var K = DK(); try { return K ? K.bak(m) : null; } catch (e) { return null; } }
    function kisaBildir(m) { try { if (CM.ui && CM.ui.bildir) CM.ui.bildir(m); } catch (e) { /* yok say */ } }
    function kartAc(b, yer, m) {
      var K = DK();
      if (!K || !b) return null;
      try {
        kartMetin = m;
        velili.forEach(function (x) { x.hidden = true; });
        if (baskaYol) baskaYol.open = false;
        kart = K.ac({
          kap: dlg, kademe: b.kademe, acikDa: b.acikDa, siz: siz, yetiskin: yas === 'yetiskin' && !siz, yer: yer,
          zorGunler: zorVar() ? zorGit : null, rehber: o.ekran === 'veli' && typeof o.rehber === 'function' ? o.rehber : null,
          yenidenDene: function () { if (sonGonderim && !gonderiliyor) sonGonderim(); },
          kapandi: function (teslim, gidiyor) {
            if (teslim === 'ulasti') { taslak = null; kapat(!gidiyor); return; }
            if (gidiyor) { taslak = { tur: tur, metin: metin.value }; kapat(false); return; }     // "Zor günler için"e geçiş: yazı kaybolmasın, pencere yeniden açılınca yerinde
            try { (teslim === 'hata' ? yolla : metin).focus(); } catch (e) { /* yok say */ }
          }
        });
      } catch (e) { kart = null; }
      return kart;
    }
    function kartAcik() { return !!(kart && kart.acik()); }

    var kopyala = el('button', { type: 'button', class: 'dugme ikinci' }, 'Metni kopyala');
    function baskaYolKart() {
      var m = metin.value.trim(), b = m.length >= 3 && m !== kartMetin ? bak(m) : null;
      if (b && kartAc(b, 'eposta', m)) kart.durum('eposta');
    }
    kopyala.addEventListener('click', function () {
      var t = 'Konu: ' + konu() + '\n\n' + govde(), ok, OLMADI = 'Kopyalanamadı. ' + d('Metni aşağıdaki kutudan elle seçebilirsiniz.', 'Metni aşağıdaki kutudan elle seçebilirsin.');
      try { ok = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : null; } catch (e) { ok = null; }
      if (!ok) durum.textContent = OLMADI;
      else ok.then(function () { durum.textContent = 'Metin kopyalandı. ' + ADR + d(' adresine kendi e-postanızdan gönderebilirsiniz.', ' adresine kendi e-postandan gönderebilirsin.'); }, function () { durum.textContent = OLMADI; });
      baskaYolKart();
    });
    gonder.addEventListener('click', function () { baskaYolKart(); });
    var kapatDugme = el('button', { type: 'button', class: 'dugme ikinci' }, 'Kapat');
    /* Doğrudan gönderim (13.12): mesaj masa sunucumuza (Türkiye) gider; e-posta uygulaması gerekmez. IP kaydedilmez, 180 gün sonra silinir. */
    var gonderiliyor = false;
    function tamamGoster(baslik, alt) {
      var g = dlg.querySelector('.pencere-govde'); while (g.firstChild) g.removeChild(g.firstChild);
      g.appendChild(el('div', { class: 'sb-tamam' }, el('p', { class: 'sb-tamam-baslik' }, baslik), alt ? el('p', null, alt) : null));
      var a = dlg.querySelector('.pencere-alt'); while (a.firstChild) a.removeChild(a.firstChild);
      var tm = el('button', { type: 'button', class: 'dugme ana' }, 'Tamam'); tm.addEventListener('click', function () { kapat(); }); a.appendChild(tm);
      try { tm.focus(); } catch (x) { /* yok say */ }
    }
    yolla.addEventListener('click', function () {
      if (gonderiliyor) return;
      var m = metin.value.trim(), e = epostaVar ? eposta.value.trim() : '';
      if (m.length < 3) { durum.textContent = d('Önce birkaç kelime yazın.', 'Önce birkaç kelime yaz.'); try { metin.focus(); } catch (x) { /* yok say */ } return; }
      /* İlk adım cihaz denetimidir: eşleşme varsa aşağıdaki uyarılar gönderimi DURDURMAZ. */
      var b = bak(m), ek = {}, giden = m, K = DK();
      if (b) {
        if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) e = '';
        if (yas !== 'yetiskin' && K) {
          var c = K.cikar(m);
          giden = c.metin; ek.numara = c.numara; ek.adresCikti = c.adres ? (yas === 'kucuk' ? 'kucuk' : 'belirsiz') : null;
        }
        ek.adres = e;
        if (m !== kartMetin) kartAc(b, 'mesaj', m);
      } else {
        if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { durum.textContent = 'E-posta adresi doğru görünmüyor; boş da ' + d('bırakabilirsiniz.', 'bırakabilirsin.'); try { eposta.focus(); } catch (x) { /* yok say */ } return; }
        var bulunan = yas === 'yetiskin' ? '' : iletisimVar(m);
        if (bulunan) { durum.textContent = 'Mesajında ' + bulunan + ' var gibi görünüyor. Onu çıkarıp yeniden gönder. ' + CEVAP; try { metin.focus(); } catch (x) { /* yok say */ } return; }
      }
      var k = sorunMu() ? S.filter(function (x) { return secili[x.kod]; }).map(function (x) { return x.et + ': ' + x.deger; }).join('\n') : '';
      var turu = tur;
      sonGonderim = function () {
        gonderiliyor = true; yolla.disabled = true; yolla.textContent = 'Gönderiliyor…'; durum.textContent = '';
        if (b && kartAcik()) kart.durum('gidiyor', ek);
        var bitti = false, zaman = setTimeout(function () { if (!bitti) hata(0); }, 15000);
        function hata(kod) {
          bitti = true; gonderiliyor = false; yolla.disabled = false;
          if (b) {
            /* Destek ifadeli mesaj: yalnız olan söylenir ("ulaştı", "okuyacağız" yok); "Başka yolla gönder" açılmaz. */
            var hm = d('Mesajınız bize ulaşmadı.', 'Mesajın bize ulaşmadı.');
            yolla.textContent = 'Yeniden dene'; durum.textContent = hm;
            if (kartAcik()) kart.durum('hata', ek); else if (!pencereAcik) { taslak = { tur: turu, metin: m }; kisaBildir(hm + ' Yazın duruyor: “Bize yaz”ı açıp yeniden deneyebilirsin.'); } else kisaBildir(hm);
            return;
          }
          if (kod === 429) { yolla.textContent = 'Gönder'; durum.textContent = 'Kısa sürede çok mesaj gönderildi. Bir saat sonra yeniden ' + d('deneyin.', 'dene.'); return; }
          yolla.textContent = 'Yeniden dene';
          durum.textContent = (navigator.onLine === false ? 'İnternet yok gibi görünüyor. ' : 'Şu an gönderilemedi. ') + d('Biraz sonra yeniden deneyin ya da aşağıdan e-postayla gönderin.', 'Biraz sonra yeniden dene ya da aşağıdan e-postayla gönder.');
          if (baskaYol) baskaYol.open = true;
        }
        function tamam(j) {
          bitti = true; gonderiliyor = false;
          /* Sunucu "destek" nesnesi döndürdüyse (kural sürümü cihazdakinden yeni) kart o an, sunucunun bildirdiği kademeyle çizilir. Bugünkü sunucu bu nesneyi döndürmez. */
          var sd = !b && j && j.destek && typeof j.destek === 'object' && /^(acik|zarar|genis)$/.test(String(j.destek.kademe)) ? j.destek : null;
          if (sd && pencereAcik) { b = { kademe: sd.kademe, acikDa: false }; ek.adres = e; kartAc(b, 'mesaj', m); }
          if (!b) {
            tamamGoster(d('Mesajınız bize ulaştı.', 'Mesajın bize ulaştı.'), e ? 'Ekibimiz okur ve ' + e + ' adresine döner.' : 'Ekibimiz okuyacak. ' + (epostaVar ? d('Cevap isterseniz bir dahaki sefere e-posta adresinizi de yazın.', 'Cevap istersen bir dahaki sefere e-posta adresini de yaz.') : CEVAP));
            return;
          }
          taslak = null;
          var D = K && K.M ? K.M.durum : null, um = D ? (e ? (siz ? D.ulastiAdresSiz : D.ulastiAdres).join(e) : siz ? D.ulastiSiz : D.ulasti) : d('Mesajınız bize ulaştı.', 'Mesajın bize ulaştı.');
          if (kartAcik()) { kart.durum('ulasti', ek); yolla.disabled = true; yolla.textContent = 'Gönderildi'; durum.textContent = um; return; }
          if (!pencereAcik) { kisaBildir(um); return; }
          /* Kart gönderim bitmeden kapatıldı: sonuç pencereye ve kısa bildirime yazılır. */
          var bas = d('Mesajınız bize ulaştı.', 'Mesajın bize ulaştı.');
          tamamGoster(bas, um.indexOf(bas) === 0 ? um.slice(bas.length).trim() : um); kisaBildir(bas);
        }
        fetch('https://api.kahyonmasa.com.tr/v1/mesaj', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tur: turu, metin: giden.slice(0, 2000), iletisim: e || '', cihaz: k }), credentials: 'omit', referrerPolicy: 'no-referrer' })
          .then(function (y) {
            if (bitti) return; clearTimeout(zaman);
            if (!y.ok) return hata(y.status);
            var oku = null;
            try { oku = !b && y.json ? y.json() : null; } catch (x) { oku = null; }
            if (oku && oku.then) oku.then(function (j) { if (!bitti) tamam(j); }, function () { if (!bitti) tamam(null); }); else tamam(null);
          }, function () { if (!bitti) { clearTimeout(zaman); hata(0); } });
      };
      sonGonderim();
    });

    var bid = uid + 'b';
    var dlg = el('dialog', { class: 'pencere genis sb-pencere', 'aria-labelledby': bid },
      el('div', { class: 'pencere-ust' }, el('h2', { id: bid, tabindex: '-1' }, 'Bize yaz')),
      el('div', { class: 'pencere-govde' },
        turKap, yedekPanel,
        el('div', { class: 'alan' }, etiket, metin,
          el('small', { class: 'alan-ipucu' }, d('Adınızı, okulunuzu ya da telefonunuzu yazmanız gerekmez.', 'Adını, okulunu ya da telefonunu yazman gerekmez.'))),
        epostaVar ? el('div', { class: 'alan' }, el('label', { class: 'alan-etiket', for: uid + 'e' }, d('Cevap almak isterseniz e-postanız (isteğe bağlı)', 'Cevap almak istersen e-postan (isteğe bağlı)')), eposta)
          : (velili[0] = el('p', { class: 'sb-not' }, yas === 'kucuk' ? 'Senden e-posta istemiyoruz. Cevap istersen velin ya da güvendiğin bir yetişkin kendi e-postasından ' + ADR + ' adresine yazabilir.'
            : yas === 'yazilmamis' ? 'Yaşını belirtmediğin için burada e-posta sormuyoruz. 18 yaşından büyüksen bunu Ayarlar’daki “Yaş bilgisi”nde belirt; “Bize yaz”ı yeniden açınca e-posta alanı çıkar. ' + CEVAP
            : 'Burada e-posta sormuyoruz. ' + CEVAP)),
        tekKap,
        durum,
        (baskaYol = el('details', { class: 'sb-detay' }, el('summary', null, d('Başka yolla gönderin', 'Başka yolla gönder') + ' (e-posta, ekran görüntüsü)'),
          yas === 'kucuk' ? el('p', { class: 'sb-not' }, 'E-postayı güvendiğin bir yetişkinin adresinden gönder.') : null,
          el('p', { class: 'sb-not' }, siz ? 'Ekran görüntüsü eklemek isterseniz e-posta uygulamanızda ekleyin; önce üzerinde ad ya da not görünmediğinden emin olun. E-posta uygulamanız açılmazsa metni kopyalayıp ' + ADR + ' adresine kendi e-postanızdan gönderin.'
            : 'Ekran görüntüsü eklemek istersen e-posta uygulamanda ekle; önce üzerinde adın ya da notların görünmediğinden emin ol. E-posta uygulaman açılmazsa metni kopyalayıp ' + ADR + ' adresine kendi e-postandan gönder.'),
          el('div', { class: 'dugmeler' }, gonder, kopyala), onizle)),
        el('p', { class: 'sb-soz' }, (epostaVar ? SOZ : SOZ_YOK) + d(' Mesajınız', ' Mesajın') + ' Türkiye’deki sunucumuzda durur; cevaplanınca 180 gün, cevap beklerken en çok 210 gün sonra silinir.'),
        /* Her zaman duran iki satır: kural bir cümleyi kaçırsa da yardım yolu ekrandadır. */
        el('p', { class: 'sb-not sb-acil' }, ACIL[0], el('a', { href: 'tel:112' }, ACIL[1]), ACIL[2]),
        zorVar() ? el('p', { class: 'sb-not sb-zor' }, 'Zor bir gün mü? ', (function () { var z = el('button', { type: 'button', class: 'dugme sade' }, 'Zor günler için ›'); z.addEventListener('click', function () { if (metin.value.trim() && !gonderiliyor) taslak = { tur: tur, metin: metin.value }; kapat(false); zorGit(); }); return z; })()) : null),
      el('div', { class: 'pencere-alt' }, yolla, kapatDugme));

    function kapat(odakVer) {
      acik = null; pencereAcik = false;
      try { if (dlg.open && dlg.close) dlg.close(); } catch (e) { /* yok say */ }
      if (dlg.parentNode) dlg.parentNode.removeChild(dlg);
      if (odakVer !== false && onceki && onceki.focus && document.contains(onceki)) { try { onceki.focus(); } catch (e) { /* yok say */ } }
    }
    kapatDugme.addEventListener('click', function () { kapat(); });
    dlg.addEventListener('cancel', function (ev) { ev.preventDefault(); kapat(); });
    /* Tarayıcı, Esc iki kez basılınca pencereyi sormadan kapatabilir (kart ilk Esc'i kendine alır): pencere yarım kalmasın. */
    dlg.addEventListener('close', function () { if (acik && acik.dialog === dlg) kapat(); });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) kapat(); });
    metin.addEventListener('input', function () { guncelle(); durum.textContent = ''; });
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
    var d = el('button', { type: 'button', class: o.sinif || 'dugme ikinci' }, o.ad || 'Bize yaz');
    d.addEventListener('click', function () { ac(o); });
    return d;
  }

  CM.sorun = { ac: ac, dugme: dugme, SOZ: SOZ, SOZ_YOK: SOZ_YOK, ADRES: ADR, satirlar: satirlar };
})();
