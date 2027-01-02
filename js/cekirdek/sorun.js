/* Kahyon Çalışma Masası · "Bize yaz" penceresi (soru, öneri, sorun tek yerde; 13.12).
   Gönder düğmesi mesajı masa sunucusuna iletir (IP kaydedilmez, 180 gün sonra silinir); e-posta uygulamasında açma (mailto) yedek yol olarak durur. Önce masanın içinde ne gideceği gösterilir;
   teknik bilginin tamamı tek kutuyla eklenir ya da çıkarılır. Kayıt, not, sınav sonucu, ad, okul, tam tarayıcı kimliği HİÇ eklenmez.
   Başka dosyaya bağlı değildir (ayrı sayfalarda da çalışır). CM.sorun.ac({ekran, kucuk, rehber}) · CM.sorun.SOZ = yanıt sözü (süre sözü verilmez, 23.12). rehber: veli sayfasının kalıcı rehberini açan işlev.
   Destek kartı (destekkart.js) yüklüyse Gönder'in ilk adımı odur; yüklü değilse pencere eskisi gibi çalışır.
   ekran 'veli' ya da 'ogretmen' ise bütün cümleler "siz" diyedir; öğrencide "sen". Tanıtım ekran:'tanitim' ile birlikte siz:true verebilir (karsilama.js): yaş yine bilinmez sayılır.
   Gönderilemeyen yazı yalnız bellekte durur (ortak telefon): pencere kapandıysa en çok 10 dakika ya da sayfa arka plana geçene kadar; pencere açıkken uygulamadan çıkılırsa çıkıştan sonra en çok 10 dakika. "Bir saat sonra dene" denen yazıda iki süre de beklemeden 10 dakika uzundur.
   Kişi arama, mesaj ya da bağlantı ayarına geçip dönünce yazısını bulsun diye açık pencere hemen silinmez. CM.sorun.bellek() ve CM.sorun.sureSiniri() aynı kuralı panoya da verir. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ADR = 'merhaba@kahyonmasa.com.tr';
  var SOZ = 'Ekibimiz okur; e-posta adresi bırakana döneriz.';
  var SOZ_YOK = 'Ekibimiz okur; bu ekrandan cevap gönderemiyoruz.';          // e-posta sorulmayan kişiye (18 yaşından küçük, yaşı belirsiz)
  var ACIL = ['Burası acil yardım yeri değildir; acil durumda ', '112', '.'];
  /* Gönderilemeden kapanan pencerenin yazısı: yalnız bellekte. Her yazı kendi anahtarıyla ayrı durur; araya giren başka bir gönderim onu silmez. Hiçbir kayda yazılmaz, denetlenmez (içinde ne olduğu bilinmediği için kural her yazıda aynıdır). */
  var BELLEK_DK = 10, bellekler = [];
  function sureYaz(dk) { return dk < 120 ? dk + '\u00a0dakika' : Math.ceil(dk / 60) + '\u00a0saat'; }
  function bellek() {
    var L = [], cikis = 0, suren = 0;      // L: {a, v, bitis, z}; en yeni sonda
    function sil(a) { L = L.filter(function (x) { if (x.a !== a) return true; clearTimeout(x.z); return false; }); }
    function cikti() { cikis++; L.forEach(function (x) { clearTimeout(x.z); }); L = []; }
    /* a verilmezse en son konan yazı */
    function bul(a) {
      L.slice().forEach(function (x) { if (Date.now() >= x.bitis) sil(x.a); });
      for (var i = L.length - 1; i >= 0; i--) if (a === undefined || L[i].a === a) return L[i];
      return null;
    }
    document.addEventListener('visibilitychange', function () { if (document.hidden) cikti(); });
    window.addEventListener('pagehide', cikti);
    var B = {
      /* x.anahtar: yazının kimliği. → tutuldu mu? Sayfa arka plandaysa ya da pencere kapandıktan (o: {cikis}) sonra uygulamadan bir kez çıkıldıysa tutulmaz. o.sure: dakika (yazılmazsa 10). o.bitis: geri gelen yazının kalan süresi (uzatılmaz). */
      koy: function (x, o) {
        o = o || {};
        var a = x.anahtar, son = o.bitis || Date.now() + (o.sure || BELLEK_DK) * 60000;
        sil(a);
        if (document.hidden || (o.cikis !== undefined && o.cikis !== cikis) || son <= Date.now()) return false;
        L.push({ a: a, v: x, bitis: son, z: setTimeout(function () { sil(a); }, son - Date.now()) });
        return true;
      },
      al: function (a) { var x = bul(a); return x ? x.v : null; },
      bitis: function (a) { var x = bul(a); return x ? x.bitis : 0; },
      cikis: function () { return cikis; },
      sil: sil,
      /* Süren gönderim: sayfa kendiliğinden yenilenmesin diye sayılır (CM.sorun.mesgul). */
      basla: function () { suren++; }, bitti: function () { suren = Math.max(0, suren - 1); },
      mesgul: function () { return suren > 0 || !!bul(); }
    };
    bellekler.push(B);
    return B;
  }
  /* Bir gönderim sürüyor ya da gönderilemeyen bir yazı bellekte duruyor mu? (otoguncel.js sorar: yenileme yazıyı ve sonucu yok ederdi.) */
  function mesgul() { return bellekler.some(function (b) { return b.mesgul(); }); }
  /* Pencere açıkken gönderilemeyen yazı: kur(dakika) her başarısız gönderimde, birak() yeni gönderimde ve kapanışta.
     Süre kişinin uygulamadan ÇIKTIĞI anda başlar, süresi dolmadan dönünce durur: ekranda yazmayı sürdüren kişinin yeni yazısı silinmez. */
  function sureSiniri(temizle) {
    var sure = 0, bitis = 0, z = 0;
    function doldu() { birak(); temizle(); }
    function cikti() { if (!sure || bitis) return; bitis = Date.now() + sure; z = setTimeout(function () { if (document.hidden && bitis && Date.now() >= bitis) doldu(); }, sure); }
    function dondu() { if (!bitis) return; if (Date.now() >= bitis) { doldu(); return; } bitis = 0; clearTimeout(z); }
    function bak() { if (document.hidden) cikti(); else dondu(); }
    function birak() { sure = 0; bitis = 0; clearTimeout(z); document.removeEventListener('visibilitychange', bak); window.removeEventListener('pagehide', cikti); window.removeEventListener('pageshow', dondu); }
    return {
      kur: function (dk) {
        birak(); sure = (dk || BELLEK_DK) * 60000;
        document.addEventListener('visibilitychange', bak); window.addEventListener('pagehide', cikti); window.addEventListener('pageshow', dondu);
        if (document.hidden) cikti();
      },
      birak: birak
    };
  }
  /* Sayfa arka plandayken gelen sonuç, kişi dönünce söylenir. */
  function gorununce(is) {
    if (!document.hidden) { is(); return; }
    function f() { if (document.hidden) return; document.removeEventListener('visibilitychange', f); is(); }
    document.addEventListener('visibilitychange', f);
  }
  /* Kısa bildirim. Bildirim şeridi olmayan sayfada ("Nasıl kullanılır?": arayuz.js yüklenmez) aynı görünümde kendi satırı çizilir; kapatılana kadar durur. */
  function bildir(m, s) {
    try { if (CM.ui && CM.ui.bildir) { CM.ui.bildir(m, s); return; } } catch (e) { /* aşağıdaki satır çizilir */ }
    var kap = document.getElementById('sbSerit');
    if (!kap) { kap = el('div', { id: 'sbSerit', class: 'serit-kap sb-serit', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(kap); }
    while (kap.firstChild) kap.removeChild(kap.firstChild);
    var k = el('button', { type: 'button', class: 'dugme sade' }, 'Kapat');
    k.addEventListener('click', function () { while (kap.firstChild) kap.removeChild(kap.firstChild); });
    kap.appendChild(el('div', { class: 'serit' }, el('span', { class: 'serit-metin' }, m), k));
  }
  var taslak = bellek(), yaziNo = 0;
  /* Son gönderilen yazı: {k: tür + metin + cevap adresi, ulasti, canli: süren deneme}. "Yeniden dene" aynı yazının yeni denemesidir; hangisi ulaşırsa yazı ulaşmıştır, sonraki hata bunu değiştirmez. */
  var sonDeneme = null;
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
  function sizMi(o) { return o.siz === true || o.ekran === 'veli' || o.ekran === 'ogretmen'; }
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
    if (CM.ornekKip) return 'belirsiz';      // ilk satır: örnek profil 18 yaş üstü olsa da ziyaretçinin yaşı bilinmez
    if (o.kucuk === false) return 'yetiskin';
    if (o.siz === true) return 'belirsiz';
    var p = null;
    try { p = CM.ekran && CM.ekran.var && CM.veri && CM.veri.al ? CM.veri.al('profil', null) : null; } catch (e) { p = null; }
    if (p && p.on8Alti === true) return 'kucuk';
    if (p && p.on8Alti === false) return CM.kucukMu && CM.kucukMu(p) ? 'kucuk' : 'yetiskin';      // ortak yaş kuralı (veri.js)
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
    /* E-posta alanı olmayanlara. "Velin" denmez: kural bir cümleyi kaçırdıysa sorun evde olabilir; "güvendiğin bir yetişkin" veliyi de kapsar. */
    var CEVAP = siz ? 'Cevap isterseniz ' + ADR + ' adresine e-postayla yazın.' : yas === 'kucuk' ? 'Cevap istersen güvendiğin bir yetişkin ' + ADR + ' adresine yazabilir.' : 'Cevap istersen ' + ADR + ' adresine e-postayla yaz; 18 yaşından küçüksen güvendiğin bir yetişkin yazsın.';
    /* Geri gelen yazı burada silinmez: gönderilince, "Yazımı sil"de, süresi dolunca ya da uygulamadan çıkınca silinir. */
    var eskiYazi = taslak.al(), anahtarim = eskiYazi ? eskiYazi.anahtar : 'm' + (++yaziNo), eskiBitis = eskiYazi ? taslak.bitis(anahtarim) : 0;
    var sureDk = (eskiYazi && eskiYazi.sure) || BELLEK_DK;      // "bir saat sonra dene" denince uzar
    if (eskiYazi && !o.tur) o = Object.assign({}, o, { tur: eskiYazi.tur });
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
    var baskaYol = null;
    var durum = el('p', { class: 'ikincil', role: 'status' });
    /* Uyarı kaydırılan alanın içinde: yazılınca görünür yere gelir (24.12: telefonda "Şu an gönderilemedi" düğmelerin arkasında kalıyordu). */
    if (window.MutationObserver) new MutationObserver(function () { if (durum.textContent && durum.isConnected) { try { durum.scrollIntoView({ block: 'nearest' }); } catch (e) { /* yok say */ } } }).observe(durum, { childList: true, characterData: true, subtree: true });
    var eskiSil = el('button', { type: 'button', class: 'dugme sade' }, 'Yazımı sil');
    eskiSil.addEventListener('click', function () { yaziSil(); try { metin.focus(); } catch (e) { /* yok say */ } });
    var eskiSure = el('span'), eskiSatir = el('p', { class: 'sb-not sb-eski', hidden: eskiYazi ? null : '' }, d('Gönderilmemiş yazınız burada. ', 'Gönderilmemiş yazın burada. '), eskiSure, eskiSil);
    /* Süre sınırı kurulur ve ekranda yazar: çıkıp dönen kişi yazısının neden gittiğini önceden bilsin. */
    function sinirKur() { sinir.kur(sureDk); eskiSure.textContent = d('Başka bir uygulamaya ya da sekmeye geçerseniz en çok ', 'Başka bir uygulamaya ya da sekmeye geçersen en çok ') + sureYaz(sureDk) + ' durur. '; eskiSatir.hidden = false; }
    if (eskiYazi) metin.value = String(eskiYazi.metin || '');
    /* Gönderilemeyen yazı formdan, ön izlemeden ve bellekten birlikte silinir; kart açıksa yardım düğmeleri yerinde kalır. */
    function yaziSil(neden) {
      var s = d('Yazınız silindi.', 'Yazın silindi.');
      metin.value = ''; eskiSatir.hidden = true; eskiBitis = 0; sonHata = false; sonGonderim = null; kartMetin = null;
      if (sonDeneme) sonDeneme.k = null;
      taslak.sil(anahtarim); sinir.birak(); guncelle(); yolla.textContent = 'Gönder';
      durum.textContent = (neden ? neden + ' ' : '') + s;
      if (kartAcik()) kart.durum('silindi');
    }
    var sinir = sureSiniri(function () { if (!gonderiliyor && pencereAcik) yaziSil('Süre doldu.'); });
    if (eskiYazi) sinirKur();

    function turAd() { return TURLER.filter(function (t) { return t[0] === tur; })[0][1]; }
    function konu() { return 'Masadayım · ' + (tur === 'soru' ? 'Soru' : tur === 'oneri' ? 'Öneri' : 'Sorun bildirimi') + (sorunMu() && secili.surum ? ' · ' + (CM.SURUM || '') : ''); }
    function govde(temiz) {
      var L = ['Tür: ' + turAd(), '', (typeof temiz === 'string' ? temiz : metin.value.trim()).slice(0, 800), ''], k = sorunMu() ? S.filter(function (x) { return secili[x.kod]; }) : [];
      if (k.length) { L.push('—', 'Cihaz bilgisi:'); k.forEach(function (x) { L.push(x.et + ': ' + x.deger); }); }
      return L.join('\n');
    }
    function postaYaz(g) { gonder.setAttribute('href', 'mailto:' + ADR + '?subject=' + encodeURIComponent(konu()) + '&body=' + encodeURIComponent(g)); }
    function onizleYaz(g) { onizle.textContent = 'Konu: ' + konu() + '\n\n' + g; postaYaz(g); }
    function guncelle() {
      onizleYaz(govde());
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
      ayarDugme.addEventListener('click', function () { kapat(false); geriSonra(function () { CM.ekran.git('ayarlar', 'veri'); }); });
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
    var kart = null, kartMetin = null, sonGonderim = null, pencereAcik = true, sonHata = false, disYol = null, kapanisCikis = 0;      // disYol: e-posta ya da kopyalama yoluyla kişinin eline geçen metin (bellekte ayrıca tutulmaz)
    function DK() { return CM.destekKart && CM.destekKart.ac ? CM.destekKart : null; }
    /* Kart, gidilecek ekran gerçekten açılabilecekse kapanır: masa başlamadıysa ya da tanıtım ekranın üstündeyse "Zor günler için ›" hiç çizilmez (112, 183 ve kişi düğmeleri kartta durur). */
    function zorVar() {
      try { return !siz && !!(CM.ekran && CM.ekran.var && CM.ekran.git && CM.ekran.var('destek')) && !!CM.ekran.aktif() && !document.getElementById('karsilama'); } catch (e) { return false; }
    }
    function zorGit() { geriSonra(function () { CM.ekran.git('destek', 'konus'); }); }
    /* Pencere kapanırken geçmişte bir adım geri gidilir (arayuz.js pencereKaydi); ekran o adım bitince değişir. Arayüz dosyası olmayan sayfada hemen çalışır. */
    function geriSonra(fn) { if (gecmisBirak && CM.ui && CM.ui.pencereSonrasi) CM.ui.pencereSonrasi(fn); else fn(); }
    function bak(m) { var K = DK(); try { return K ? K.bak(m) : null; } catch (e) { return null; } }
    function yakin(m) { var K = DK(); try { return K ? K.yakinGecer(m) : false; } catch (e) { return false; } }
    /* Gönderilemeyen yazıyı kısa süre bellekte tutar ve bunu söyler (gönderim sürüyorsa sonucu beklenir: hata() kendisi saklar). Kişi bu arada uygulamadan çıktıysa tutmaz, bunu da dönünce söyler. */
    function sakla(yazi, once, o) {
      if (!yazi || !yazi.metin.trim()) return;
      sonHata = false;
      yazi.anahtar = anahtarim; yazi.sure = sureDk;
      var oldu = taslak.koy(yazi, Object.assign({ sure: sureDk }, o));
      gorununce(function () {
        kisaBildir((once ? once + ' ' : '') + (oldu && taslak.al(anahtarim) ? d('Yazınız en çok ' + sureYaz(sureDk) + ' burada durur, uygulamadan çıkarsanız silinir. “Bize yaz”ı açıp yeniden deneyebilir ya da silebilirsiniz.', 'Yazın en çok ' + sureYaz(sureDk) + ' burada durur, uygulamadan çıkarsan silinir. “Bize yaz”ı açıp yeniden deneyebilir ya da silebilirsin.') : d('Yazınız silindi.', 'Yazın silindi.')));
      });
    }
    function kisaBildir(m, s) { gorununce(function () { bildir(m, s || { sure: 12000 }); }); }
    function kartAc(b, yer, m) {
      var K = DK();
      if (!K || !b) return null;
      try {
        kartMetin = m;
        if (baskaYol) baskaYol.open = false;
        kart = K.ac({
          kap: dlg, kademe: b.kademe, acikDa: b.acikDa, vuran: b.vuran, yakin: yakin(m), siz: siz, yetiskin: yas === 'yetiskin' && !siz, yer: yer,
          zorGunler: zorVar() ? zorGit : null, rehber: o.ekran === 'veli' && typeof o.rehber === 'function' ? o.rehber : null,
          yenidenDene: function () { if (sonGonderim && !gonderiliyor) sonGonderim(); },
          yaziSil: function () { if (!gonderiliyor) yaziSil(); },
          kapandi: function (teslim, gidiyor) {
            if (teslim === 'ulasti') { kapat(!gidiyor); return; }
            /* "Zor günler için"e geçiş: gönderilemeyen yazı kısa süre bellekte kalır. E-posta ya da kopyalama yolundan sonra tutulmaz (yazı zaten kişinin elinde). */
            if (gidiyor) { if (teslim === 'eposta' || teslim === 'kopya' || teslim === 'silindi') sonHata = false; else if (!gonderiliyor) sonHata = true; kapat(false); return; }
            if (teslim === 'kopya-yok' && baskaYol) baskaYol.open = true;      // elle seçilecek kutu görünür olsun
            try { (teslim === 'hata' ? yolla : teslim === 'kopya-yok' ? kopyala : metin).focus(); } catch (e) { /* yok say */ }
          }
        });
      } catch (e) { kart = null; }
      return kart;
    }
    function kartAcik() { return !!(kart && kart.acik()); }

    var kopyala = el('button', { type: 'button', class: 'dugme ikinci' }, 'Metni kopyala');
    /* E-posta ve kopyalama yolu: destek ifadesi varsa, 18 yaşından küçükte ve yaşı bilinmeyende numara ve adres bu metinden de çıkarılır. → {b, ek, govde} */
    function baskaYolMetni() {
      var m = metin.value.trim(), b = m.length >= 3 ? bak(m) : null, K = DK(), ek = {}, g = govde(), c;
      if (b && K) {
        c = K.cikar(m);
        if (epostaVar) ek.numaraKaldi = c.numara;
        else { g = govde(c.metin); ek.numara = c.numara; ek.adresCikti = c.adres ? (yas === 'kucuk' ? 'kucuk' : 'belirsiz') : null; }
      }
      return { m: m, b: b, ek: ek, govde: g };
    }
    /* kod: 'eposta' | 'kopya' | 'kopya-yok'. Kart çıktıysa gerçek sonuç kartta, çıkmadıysa ya da kapandıysa formun durum satırında; çıkarılan numara ve adres ikisinde de söylenir. */
    function baskaYolSonuc(y, kod, formda) {
      var K = DK(), e = y.b && K && K.ekMetin ? K.ekMetin(kod, y.ek, siz) : [];
      if (formda) durum.textContent = [formda].concat(e).join(' ');
      if (y.b && kartAcik()) kart.durum(kod, y.ek);
      if (y.b) { sureDk = BELLEK_DK; sinirKur(); }      // yazı ekranda duruyor: süre ve "Yazımı sil" bu yolda da geçerli
      if (kod !== 'kopya-yok') { sonHata = false; disYol = y.m; }
    }
    function baskaYolKart(y) {
      onizleYaz(y.govde);      // ön izleme, gerçekten giden metni gösterir (elle seçen de aynı metni alır)
      if (y.b && y.m !== kartMetin) kartAc(y.b, 'eposta', y.m);
    }
    kopyala.addEventListener('click', function () {
      var y = baskaYolMetni(), t = 'Konu: ' + konu() + '\n\n' + y.govde, ok, OLMADI = 'Kopyalanamadı. ' + d('Metni aşağıdaki kutudan elle seçebilirsiniz.', 'Metni aşağıdaki kutudan elle seçebilirsin.');
      try { ok = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : null; } catch (e) { ok = null; }
      baskaYolKart(y);
      if (!ok) baskaYolSonuc(y, 'kopya-yok', OLMADI);
      else ok.then(function () { baskaYolSonuc(y, 'kopya', 'Metin kopyalandı, henüz gönderilmedi. ' + ADR + d(' adresine kendi e-postanızdan gönderebilirsiniz.', ' adresine kendi e-postandan gönderebilirsin.')); }, function () { baskaYolSonuc(y, 'kopya-yok', OLMADI); });
    });
    gonder.addEventListener('click', function () { var y = baskaYolMetni(); baskaYolKart(y); baskaYolSonuc(y, 'eposta', y.b ? d('E-posta uygulamanızda siz gönderene kadar bize ulaşmaz.', 'E-posta uygulamanda sen gönderene kadar bize ulaşmaz.') : ''); });
    var kapatDugme = el('button', { type: 'button', class: 'dugme ikinci' }, 'Kapat');
    var carpi = el('button', { type: 'button', class: 'dugme sade simgeli', 'aria-label': 'Kapat', onclick: function () { kapat(); } }, CM.ui && CM.ui.simge ? CM.ui.simge('carpi') : '×');      // öteki pencerelerdeki çarpıyla aynı yerde
    /* Doğrudan gönderim (13.12): mesaj masa sunucumuza (Türkiye) gider; e-posta uygulaması gerekmez. IP kaydedilmez, 180 gün sonra silinir. */
    var gonderiliyor = false;
    function tamamGoster(baslik, alt) {
      var g = dlg.querySelector('.pencere-govde'); while (g.firstChild) g.removeChild(g.firstChild);
      g.appendChild(el('div', { class: 'sb-tamam' }, el('p', { class: 'sb-tamam-baslik' }, baslik), alt ? el('p', null, alt) : null));
      /* Kalıcı iki satır gönderimden sonra da ekranda kalır: kural cümleyi kaçırdıysa yardım yolu buradan açılır. */
      g.appendChild(acilSatir); if (zorSatir) g.appendChild(zorSatir);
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
        if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { e = ''; ek.adresHatali = true; }      // gönderim durmaz; adresin gitmediği kartta söylenir
        var c = K ? K.cikar(m) : null;
        if (c && yas === 'yetiskin') ek.numaraKaldi = c.numara;
        else if (c) {
          giden = c.metin; ek.numara = c.numara; ek.adresCikti = c.adres ? (yas === 'kucuk' ? 'kucuk' : 'belirsiz') : null;
          onizleYaz(govde(giden));
        }
        ek.adres = e;
        if (m !== kartMetin) kartAc(b, 'mesaj', m);
      } else {
        if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { durum.textContent = 'E-posta adresi doğru görünmüyor; boş da ' + d('bırakabilirsiniz.', 'bırakabilirsin.'); try { eposta.focus(); } catch (x) { /* yok say */ } return; }
        var bulunan = yas === 'yetiskin' ? '' : iletisimVar(m);
        if (bulunan) { durum.textContent = d('Mesajınızda ', 'Mesajında ') + bulunan + ' var gibi görünüyor. Onu çıkarıp yeniden ' + d('gönderin. ', 'gönder. ') + CEVAP; try { metin.focus(); } catch (x) { /* yok say */ } return; }
      }
      var k = sorunMu() ? S.filter(function (x) { return secili[x.kod]; }).map(function (x) { return x.et + ': ' + x.deger; }).join('\n') : '';
      var turu = tur, kimlik = turu + '\n' + m + '\n' + e;
      sonGonderim = function () {
        /* Aynı yazının yeni denemesi önceki denemelerle aynı kayda bağlanır. */
        var dn = sonDeneme && sonDeneme.k === kimlik && !sonDeneme.ulasti ? sonDeneme : (sonDeneme = { k: kimlik, ulasti: false, canli: null });
        gonderiliyor = true; sonHata = false; sinir.birak(); taslak.basla(); yolla.disabled = true; yolla.textContent = 'Gönderiliyor…'; durum.textContent = '';
        if (b && kartAcik()) kart.durum('gidiyor', ek);
        var CK = !siz && CM.cevapKutusu, kutuIste = !!(CK && cevapK && cevapK.secili()), kutu = null;      // kutu: {id, ozet} · bu denemenin cevap kodu
        ek.kutu = false;
        var bitti = false, ben = { tamamla: function () { if (!bitti) tamam(null); } }, zaman = setTimeout(function () { if (!bitti) hata(0); }, 15000);
        dn.canli = ben;
        function son() { if (bitti) return; bitti = true; clearTimeout(zaman); gonderiliyor = false; taslak.bitti(); if (dn.canli === ben) dn.canli = null; }
        /* Ulaşan yazı bellekten silinir; pencere kapandıysa aynı yerdeki değiştirilmiş yeni yazıya dokunulmaz. */
        function bellektenSil() { var v = taslak.al(anahtarim); if (v && (pencereAcik || v === eskiYazi || v.metin.trim() === m)) taslak.sil(anahtarim); }
        function hata(kod) {
          son(); sonHata = true; yolla.disabled = false;
          sureDk = kod === 429 && !b ? 60 + BELLEK_DK : BELLEK_DK;      // "bir saat sonra dene" denen yazı bir saatten uzun durur; kart çıkaran yazıda bekleme söylenmez, süre kısa kalır
          if (!pencereAcik) { sakla({ tur: turu, metin: m }, d('Mesajınız bize ulaşmadı.', 'Mesajın bize ulaşmadı.'), { cikis: kapanisCikis }); return; }
          sinirKur();
          if (b) {
            /* Destek ifadeli mesaj: yalnız olan söylenir ("ulaştı", "okuyacağız" yok); "Başka yolla gönder" açılmaz. */
            var hm = d('Mesajınız bize ulaşmadı.', 'Mesajın bize ulaşmadı.');
            yolla.textContent = 'Yeniden dene'; durum.textContent = hm;
            if (kartAcik()) kart.durum('hata', ek); else kisaBildir(hm);
            return;
          }
          if (kod === 429) { yolla.textContent = 'Gönder'; durum.textContent = 'Kısa sürede çok mesaj gönderildi. Bir saat sonra yeniden ' + d('deneyin.', 'dene.'); return; }
          yolla.textContent = 'Yeniden dene';
          durum.textContent = (navigator.onLine === false ? 'İnternet yok gibi görünüyor. ' : 'Şu an gönderilemedi. ') + d('Biraz sonra yeniden deneyin ya da aşağıdan e-postayla gönderin.', 'Biraz sonra yeniden dene ya da aşağıdan e-postayla gönder.');
          if (baskaYol) baskaYol.open = true;
        }
        function tamam(j) {
          son(); dn.ulasti = true; dn.k = null; sonHata = false; eskiSatir.hidden = true; eskiBitis = 0; sinir.birak(); bellektenSil();
          /* Sunucu "destek" nesnesi döndürdüyse (kural sürümü cihazdakinden yeni) kart o an, sunucunun bildirdiği kademeyle çizilir. Bugünkü sunucu bu nesneyi döndürmez. */
          var kutuOldu = !!(kutu && j && j.cevap === true), kutuSoz = kutuOldu ? CK.M.acildi : kutuIste && j ? CK.M.acilmadi : '';
          ek.kutu = kutuOldu;
          /* Yazının içindeki numara ya da adres sunucuda saklanmaz; cevap bekleyen kişi bilsin (e-posta alanı olan herkese söylenir). */
          var cikti = j && j.cikti === true && epostaVar ? d(' Yazınızın içindeki numara ya da e-posta adresi saklanmadı; cevap için adresinizi kendi alanına yazın.', ' Yazının içindeki numara ya da e-posta adresi saklanmadı; cevap için adresini kendi alanına yaz.') : '';
          var sd = !b && j && j.destek && typeof j.destek === 'object' && /^(acik|zarar|genis)$/.test(String(j.destek.kademe)) ? j.destek : null;
          if (sd && pencereAcik) { b = { kademe: sd.kademe, acikDa: false, vuran: false }; ek.adres = e; kartAc(b, 'mesaj', m); }
          else if (sd) {
            /* Pencere kapandı, kart çizilemez: yardım yolu bildirimde, kapatılana kadar durur. */
            var MK = K && K.M, yol = MK ? ' ' + (siz ? MK.D.c1zarar : MK.A.c1) : '';
            kisaBildir(d('Mesajınız bize ulaştı.', 'Mesajın bize ulaştı.') + yol, zorVar() ? { sure: 0, eylem: { ad: 'Zor günler için', tikla: zorGit } } : { sure: 0 });
            return;
          }
          if (!b) {
            if (!pencereAcik) { kisaBildir(d('Mesajınız bize ulaştı.', 'Mesajın bize ulaştı.')); return; }
            var istersen = epostaVar ? d('Cevap isterseniz bir dahaki sefere e-posta adresinizi de yazın.', 'Cevap istersen bir dahaki sefere e-posta adresini de yaz.') : CEVAP;
            var alt = e ? 'Ekibimiz okur ve ' + e + ' adresine döner.' + (kutuSoz ? ' ' + kutuSoz : '') : 'Ekibimiz okuyacak. ' + (kutuOldu ? kutuSoz : kutuSoz ? kutuSoz + ' ' + istersen : istersen);
            tamamGoster(d('Mesajınız bize ulaştı.', 'Mesajın bize ulaştı.'), alt + cikti);
            return;
          }
          var D = K && K.M ? K.M.durum : null, um = D ? (e ? (siz ? D.ulastiAdresSiz : D.ulastiAdres).join(e) : siz ? D.ulastiSiz : kutuOldu ? D.ulastiKutu : D.ulasti) : d('Mesajınız bize ulaştı.', 'Mesajın bize ulaştı.');
          if (kutuSoz && (e || !kutuOldu)) um += ' ' + kutuSoz;
          um += cikti;
          if (sd && !D && typeof sd.metin === 'string' && sd.metin.trim()) um += ' ' + sd.metin.trim();      // kart dosyası yüklenmediyse sunucunun cümlesi yazılır
          /* Kart ekranda değilken de numaranın ve adresin gitmediği söylenir: kişi aranmayı beklemesin. */
          if (D && K.ekMetin && !kartAcik()) um = [um].concat(K.ekMetin('ulasti', ek, siz)).join(' ');
          if (kartAcik()) { kart.durum('ulasti', ek); yolla.disabled = true; yolla.textContent = 'Gönderildi'; durum.textContent = um; return; }
          if (!pencereAcik) { kisaBildir(um); return; }
          /* Kart gönderim bitmeden kapatıldı: sonuç pencereye ve kısa bildirime yazılır. */
          var bas = d('Mesajınız bize ulaştı.', 'Mesajın bize ulaştı.');
          tamamGoster(bas, um.indexOf(bas) === 0 ? um.slice(bas.length).trim() : um); kisaBildir(bas);
        }
        /* Zaman aşımından sonra gelen "ulaştı": ekran gerçeği söyler; aynı mesaj ikinci kez gönderilmez. */
        function gecUlasti() {
          if (dn.ulasti) return;
          if (dn.canli) { dn.canli.tamamla(); return; }      // aynı yazının yeni denemesi sürüyor: beklemeye gerek kalmadı
          var ONCEKI = d('Önceki mesajınız bize ulaştı.', 'Önceki mesajın bize ulaştı.');
          if (dn !== sonDeneme) { dn.ulasti = true; if (!pencereAcik) bellektenSil(); kisaBildir(ONCEKI); return; }      // arada başka bir yazı gönderildi
          if (!pencereAcik && acik && acik.ulasti) {      // yazı yeniden açılan pencerede duruyor olabilir
            dn.ulasti = true; dn.k = null;
            if (!acik.ulasti(m)) kisaBildir(ONCEKI);
            bellektenSil();
            return;
          }
          if (pencereAcik && metin.value.trim() !== m) {      // kişi yazısını değiştirmiş: yeni yazıya dokunulmaz
            dn.ulasti = true; dn.k = null;
            sonHata = false; sinir.birak(); eskiSatir.hidden = true; yolla.textContent = 'Gönder'; durum.textContent = ONCEKI;
            if (b && kartAcik()) kart.durum('ulasti', ek);
            return;
          }
          tamam(null);
        }
        function gonder1() { return fetch('https://api.kahyonmasa.com.tr/v1/mesaj', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ tur: turu, metin: giden.slice(0, 2000), iletisim: e || '', cihaz: k }, kutu ? { cevap_ozet: kutu.ozet } : null)), credentials: 'omit', referrerPolicy: 'no-referrer' }); }
        /* Kutu işaretliyse kod önce cihaza yazılır, sonra mesaj gider. Sunucu kutuyu açmadıysa ya da mesajı kabul etmediyse kod silinir; sonuç bilinmiyorsa (ağ koptu, zaman aşımı, 5xx) kalır. */
        function kutuKapat(j) { if (kutu && !(j && j.cevap === true)) CK.birak(kutu.id); }
        (kutuIste ? CK.basla().then(function (x) { kutu = x; return gonder1(); }) : gonder1())
          .then(function (y) {
            if (kutu && !y.ok && y.status < 500) kutuKapat(null);
            if (bitti) { if (y.ok) { gecUlasti(); if (kutu && y.json) y.json().then(kutuKapat, function () { /* sonuç bilinmiyor: kod kalır */ }); } return; }
            if (!y.ok) return hata(y.status);
            clearTimeout(zaman);
            var oku = null;
            try { oku = (!b || kutu) && y.json ? y.json() : null; } catch (x) { oku = null; }
            if (kutu && oku && oku.then) oku.then(kutuKapat, function () { /* sonuç bilinmiyor: kod kalır */ });
            /* Yanıt başlığı geldi: mesaj ulaştı. Gövde takılırsa pencere "Gönderiliyor…"da kalmasın diye en çok 3 saniye beklenir. */
            if (oku && oku.then) { setTimeout(function () { if (!bitti) tamam(null); }, 3000); oku.then(function (j) { if (!bitti) tamam(j); }, function () { if (!bitti) tamam(null); }); } else tamam(null);
          }, function () { if (!bitti) hata(0); });
      };
      sonGonderim();
    });

    /* Her zaman duran iki satır: kural bir cümleyi kaçırsa da yardım yolu ekrandadır (gönderimden sonra da: tamamGoster). */
    var acilSatir = el('p', { class: 'sb-not sb-acil' }, ACIL[0], el('a', { href: 'tel:112' }, ACIL[1]), ACIL[2]), zorSatir = null;
    if (zorVar()) {
      var zorD = el('button', { type: 'button', class: 'dugme sade' }, 'Zor günler için ›');
      zorD.addEventListener('click', function () { var v = metin.value.trim(); if (v && v !== disYol && !gonderiliyor && dlg.contains(metin)) sonHata = true; kapat(false); zorGit(); });
      zorSatir = el('p', { class: 'sb-not sb-zor' }, 'Zor bir gün mü? ', zorD);
    }

    /* İsimsiz cevap kutusu (cevapkutusu.js): yalnız öğrenci masasında ve panelden açıldıysa çizilir; yüklü değilse pencere eskisi gibidir. */
    var cevapUst = el('div', { class: 'sb-cevaplar', hidden: '' }), cevapYer = el('div', { class: 'sb-grup sb-cevap-sec', hidden: '' }), sozYazi = el('span', null, epostaVar ? SOZ : SOZ_YOK), cevapK = null, sormaNot = null;
    var bid = uid + 'b', gecmisBirak = null;
    var dlg = el('dialog', { class: 'pencere genis sb-pencere', 'aria-labelledby': bid },
      el('div', { class: 'pencere-ust' }, el('h2', { id: bid, tabindex: '-1' }, 'Bize yaz'), carpi),
      el('div', { class: 'pencere-govde' },
        cevapUst, turKap, yedekPanel, eskiSatir,
        el('div', { class: 'alan' }, etiket, metin,
          el('small', { class: 'alan-ipucu' }, d('Ad, okul ya da telefon yazmanız gerekmez.', 'Adını, okulunu ya da telefonunu yazman gerekmez.'))),
        epostaVar ? el('div', { class: 'alan' }, el('label', { class: 'alan-etiket', for: uid + 'e' }, d('Cevap almak isterseniz e-postanız (isteğe bağlı)', 'Cevap almak istersen e-postan (isteğe bağlı)')), eposta)
          : sormaNot = el('p', { class: 'sb-not' }, yas === 'kucuk' ? 'Senden e-posta istemiyoruz. Cevap istersen güvendiğin bir yetişkin kendi e-postasından ' + ADR + ' adresine yazabilir.'
            : yas === 'yazilmamis' ? 'Yaşını belirtmediğin için burada e-posta sormuyoruz. 18 yaşından büyüksen bunu Ayarlar’daki “Yaş bilgisi”nde belirt; “Bize yaz”ı yeniden açınca e-posta alanı çıkar. ' + CEVAP
            : 'Burada e-posta sormuyoruz. ' + CEVAP),
        cevapYer,
        tekKap,
        durum,
        (baskaYol = el('details', { class: 'sb-detay' }, el('summary', null, d('Başka yolla gönderin', 'Başka yolla gönder') + ' (e-posta, ekran görüntüsü)'),
          yas === 'kucuk' ? el('p', { class: 'sb-not' }, 'E-postayı güvendiğin bir yetişkinin adresinden gönder.') : null,
          el('p', { class: 'sb-not' }, siz ? 'Ekran görüntüsü eklemek isterseniz e-posta uygulamanızda ekleyin; önce üzerinde ad ya da not görünmediğinden emin olun. E-posta uygulamanız açılmazsa metni kopyalayıp ' + ADR + ' adresine kendi e-postanızdan gönderin.'
            : 'Ekran görüntüsü eklemek istersen e-posta uygulamanda ekle; önce üzerinde adın ya da notların görünmediğinden emin ol. E-posta uygulaman açılmazsa metni kopyalayıp ' + ADR + ' adresine kendi e-postandan gönder.'),
          el('div', { class: 'dugmeler' }, gonder, kopyala), onizle)),
        el('p', { class: 'sb-soz' }, sozYazi, d(' Mesajınız', ' Mesajın') + ' Türkiye’deki sunucumuzda durur; cevaplanınca 180 gün, cevap beklerken en çok 210 gün sonra silinir.'),
        acilSatir, zorSatir),
      el('div', { class: 'pencere-alt' }, kapatDugme, yolla));

    function kapat(odakVer) {
      if (!pencereAcik) return;
      acik = null; pencereAcik = false; kapanisCikis = taslak.cikis(); sinir.birak();
      if (gecmisBirak) gecmisBirak();
      try { if (dlg.open && dlg.close) dlg.close(); } catch (e) { /* yok say */ }
      if (dlg.parentNode) dlg.parentNode.removeChild(dlg);
      if (odakVer !== false && onceki && onceki.focus && document.contains(onceki)) { try { onceki.focus(); } catch (e) { /* yok say */ } }
      if (gonderiliyor) { taslak.sil(anahtarim); return; }      // giden yazının eski hâli durmasın; ulaşmazsa giden metin saklanır
      if (sonHata) sakla({ tur: tur, metin: metin.value });     // pencere kalktıktan sonra: bildirim görünen yerde çıkar
      else if (eskiBitis) {      // geri gelen yazı gönderilmeden kapatıldı: değişmediyse kalan süresiyle durur (uzatılmaz), değiştirildiyse süre baştan başlar; silinip silinmediği söylenir
        if (metin.value.trim() && metin.value.trim() !== disYol) sakla({ tur: tur, metin: metin.value }, '', metin.value === eskiYazi.metin ? { bitis: eskiBitis } : {}); else taslak.sil(anahtarim);
      }
    }
    kapatDugme.addEventListener('click', function () { kapat(); });
    dlg.addEventListener('cancel', function (ev) { ev.preventDefault(); kapat(); });
    /* Tarayıcı, Esc iki kez basılınca pencereyi sormadan kapatabilir (kart ilk Esc'i kendine alır): pencere yarım kalmasın. */
    dlg.addEventListener('close', function () { if (acik && acik.dialog === dlg) kapat(); });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) kapat(); });
    metin.addEventListener('input', function () { guncelle(); durum.textContent = ''; });
    guncelle();
    document.body.appendChild(dlg);
    if (!siz && CM.cevapKutusu) { try { cevapK = CM.cevapKutusu.bagla({ ust: cevapUst, yer: cevapYer, acik: function () { return pencereAcik; }, cizildi: function () { sozYazi.textContent = (epostaVar ? SOZ : 'Ekibimiz okur.') + ' ' + CM.cevapKutusu.M.soz; if (sormaNot) sormaNot.textContent = yas === 'kucuk' ? 'Senden e-posta istemiyoruz. Cevap istersen aşağıdaki seçeneği işaretle ya da güvendiğin bir yetişkin kendi e-postasından ' + ADR + ' adresine yazsın.' : 'Burada e-posta sormuyoruz. Cevap istersen aşağıdaki seçeneği işaretle.'; } }); } catch (x) { cevapK = null; } }
    try { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); } catch (e) { dlg.setAttribute('open', ''); }
    if (CM.ui && CM.ui.pencereKaydi) gecmisBirak = CM.ui.pencereKaydi(dlg, function () { kapat(); });      // Geri tuşu pencereyi kapatır (337)
    try { metin.focus(); } catch (e) { /* yok say */ }
    acik = { kapat: kapat, dialog: dlg, ulasti: function (m) {
      /* Kapanan pencereden gelen geç "ulaştı": aynı yazı burada duruyorsa ikinci kez gönderilmesin. → işlendi mi */
      if (gonderiliyor || metin.value.trim() !== m) return false;
      sonHata = false; eskiSatir.hidden = true; eskiBitis = 0; sinir.birak(); taslak.sil(anahtarim);
      var u = d('Mesajınız bize ulaştı.', 'Mesajın bize ulaştı.');
      if (kartAcik()) { kart.durum('ulasti', {}); yolla.disabled = true; yolla.textContent = 'Gönderildi'; durum.textContent = u; } else tamamGoster(u, '');
      return true;
    } };
    return acik;
  }

  /* Sayfa içi küçük düğme (nasıl kullanılır, karşılama): CM.sorun.dugme({sinif, kucuk}) */
  function dugme(o) {
    o = o || {};
    var d = el('button', { type: 'button', class: o.sinif || 'dugme ikinci' }, o.ad || 'Bize yaz');
    d.addEventListener('click', function () { ac(o); });
    return d;
  }

  CM.sorun = { ac: ac, dugme: dugme, SOZ: SOZ, SOZ_YOK: SOZ_YOK, bellek: bellek, sureSiniri: sureSiniri, sureYaz: sureYaz, mesgul: mesgul, gorununce: gorununce, BELLEK_DK: BELLEK_DK, ADRES: ADR, satirlar: satirlar };
})();
