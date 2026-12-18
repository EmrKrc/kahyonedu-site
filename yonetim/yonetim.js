/* Kahyon Çalışma Masası · yönetim paneli (13.12; yeniden tasarım: yan menü + genel bakış + sunucu sahnesi).
   Giriş: ad + şifre (12 saatlik oturum) ya da yönetici anahtarı. Oturum/anahtar yalnız bu sekmede (sessionStorage) tutulur; her istekte Authorization başlığıyla gider.
   Sunucu anahtarın yalnız SHA-256 özetini tutar; roller: kurucu (her şey) · destek (yalnız mesajlar). Her değişiklik sunucuda işlem kaydına yazılır.
   Mesaj ve dışarıdan gelen her metin yalnız textContent ile çizilir (kod olarak çalışmaz). Roller: kurucu · destek (yalnız mesajlar) · içerik (yalnız duyuru ve sınav tarihi).
   14.12 ekleri (güvenlik, içerik, bakım, hazır cevap, kod paketleri, dışa aktarma, sağlık/yedek, merkezi atama kadroları, bildirim aboneleri) sunucu uçlarına dayanır; uç 404 verirse ilgili bölüm hiç görünmez. */
(function () {
  'use strict';
  var KOK = 'https://api.kahyonmasa.com.tr/v1/';
  /* yalnız yerel denemede (localhost) ?api= ile başka sunucu */
  try { var q = new URLSearchParams(location.search).get('api'); if (q && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^http:\/\/127\.0\.0\.1:\d+$/.test(q)) KOK = q + '/v1/'; } catch (e) { /* yok say */ }
  var API = KOK + 'yonetim/', ANAHTAR = 'km_yonetim', ADR = 'calisma@kahyon.com.tr', DAR = 'km_yn_dar';
  var TUR = { soru: 'Soru', oneri: 'Öneri', calismiyor: 'Sorun · çalışmıyor', gorunum: 'Sorun · görünüm', kayip: 'Sorun · kayıt kaybı', baska: 'Sorun · başka' };
  var DURUM = { yeni: 'Yeni', okundu: 'Okundu', cevaplandi: 'Cevaplandı' };
  var AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  var HAFTA = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  var BOLUMLER = ['genel', 'mesaj', 'sayi', 'arac', 'ekip', 'kayit'];
  /* Hazır cevaplar (e-posta gövdesine girer; gönderen düzenleyebilir) */
  var SABLON = {
    bos: ['Boş (kendim yazacağım)', ''],
    tesekkur: ['Öneri için teşekkür', 'Öneriniz için teşekkür ederiz. Ekibimiz değerlendirdi; masaya eklediğimizde Yenilikler sayfasında (kahyonmasa.com.tr/yenilikler/) duyuracağız.'],
    cozuldu: ['Sorun giderildi', 'Bildirdiğiniz sorunu giderdik. Masayı bir kez yenilemeniz yeterli; yeni sürüm kendiliğinden gelir. Sorun sürerse bu e-postaya cevap yazabilirsiniz.'],
    inceliyoruz: ['İnceliyoruz', 'Mesajınızı aldık, inceliyoruz. Çözünce size buradan yazacağız.'],
    yedek: ['Kayıt kaybı: yedekten geri yükleme', 'Kayıtlar yalnız cihazınızda durduğu için biz göremiyoruz. Daha önce “Yedek al” ile bir dosya indirdiyseniz: Ayarlar › Verin › “Yedekten geri yükle” ile o dosyayı seçin. Cihazlarınızı bağladıysanız diğer cihazınızdaki masa kayıtları geri getirir (Ayarlar › Cihazlarım).'],
    bagla: ['Cihaz bağlama adımları', 'Masanızı birden çok cihazda kullanmak için: ilk cihazda Ayarlar › Cihazlarım › “Cihaz bağla” › “Hayır, ilk cihazım bu”. Çıkan karekodu ikinci cihazın kamerasıyla okutun ya da kodu ikinci cihazda “Evet, oradan getir” ile yazın.'],
    veli: ['Veli / öğretmen paylaşımı', 'Öğrenci Paylaş ekranından bağlantı ya da karekod oluşturur; veli ve öğretmen yalnız öğrencinin paylaştığını görür. Veli sayfası: kahyonmasa.com.tr/veli/ · Öğretmen ekranı: kahyonmasa.com.tr/ogretmen/'],
    sifre: ['Şifremi unuttum', 'Güvenlik için profil şifresini biz de açamıyoruz. Cihazlarınız bağlıysa diğer cihazdaki masa açık kalır; profili bu cihazdan silip “Başka cihazımdaki masamı getir” ile geri alabilirsiniz. Yedek dosyanız varsa yeni profile geri yükleyebilirsiniz.']
  };
  var sablonlar = SABLON;
  function sablonlariKur(L) { if (L && L.length) { sablonlar = { bos: SABLON.bos }; L.forEach(function (c) { sablonlar['s' + c.id] = [c.ad, c.metin]; }); } else sablonlar = SABLON; }
  /* Tema: kayıt yoksa cihazın tercihi; düğme seçimi 'kahyon_yonetim_tema' anahtarına (acik|koyu) yazar. Renkler yalnız CSS değişkenlerinde. */
  var TEMA = 'kahyon_yonetim_tema', temaMq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function temaKayitli() { try { var t = localStorage.getItem(TEMA); return t === 'acik' || t === 'koyu' ? t : ''; } catch (e) { return ''; } }
  function temaGecerli() { return temaKayitli() || (temaMq && temaMq.matches ? 'koyu' : 'acik'); }
  function temaUygula() {
    var t = temaGecerli(), d = $('ynTema'), ad = t === 'koyu' ? 'Açık temaya geç' : 'Koyu temaya geç';
    document.documentElement.setAttribute('data-yn-tema', t);
    if (d) { d.setAttribute('aria-label', ad); d.setAttribute('title', ad); }
    try { var z = getComputedStyle(document.body).getPropertyValue('--zemin').trim(); document.querySelectorAll('meta[name="theme-color"]').forEach(function (e) { if (z) e.setAttribute('content', z); }); } catch (e) { /* yok say */ }
  }
  temaUygula();
  if (temaMq) { var temaDegis = function () { if (!temaKayitli()) temaUygula(); }; if (temaMq.addEventListener) temaMq.addEventListener('change', temaDegis); else if (temaMq.addListener) temaMq.addListener(temaDegis); }
  $('ynTema').addEventListener('click', function () { var yeni = temaGecerli() === 'koyu' ? 'acik' : 'koyu'; try { localStorage.setItem(TEMA, yeni); } catch (e) { /* yok say */ } temaUygula(); });
  var ben = null, mesajKip = 'acik', turSuz = '', sonMesajlar = [], aktif = '';
  function $(id) { return document.getElementById(id); }
  function el(ad, oz, ic) {
    var e = document.createElement(ad);
    if (oz) Object.keys(oz).forEach(function (k) { if (oz[k] != null && oz[k] !== false) e.setAttribute(k, oz[k]); });
    [].slice.call(arguments, 2).forEach(function ekle(c) { if (c == null || c === false) return; if (Array.isArray(c)) { c.forEach(ekle); return; } e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c); });
    return e;
  }
  var NS = 'http://www.w3.org/2000/svg';
  function sv(ad, oz) {
    var e = document.createElementNS(NS, ad);
    if (oz) Object.keys(oz).forEach(function (k) { if (oz[k] != null) e.setAttribute(k, oz[k]); });
    [].slice.call(arguments, 2).forEach(function (c) { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  var IKON = {
    cihaz: 'M3 5h18v11H3zM8 20h8M12 16v4',
    hafta: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    mesaj: 'M4 5.5h16v11H9.5L5 20.5v-4H4z',
    kasa: 'M7 18a4 4 0 0 1-.5-7.97A6 6 0 0 1 18 9a4.5 4.5 0 0 1 0 9z',
    para: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM10 7.5v9M10 12.8l4.5-2M10 15l4.5-2',
    kisi: 'M9 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 9 11zM3 20c.6-3.4 3-5 6-5s5.4 1.6 6 5M17 6a3 3 0 0 1 0 5.6M18.5 14.4c1.6.6 2.5 2 2.8 4.6',
    yenile: 'M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3M18 3v4h-4M6 21v-4h4',
    iade: 'M9 6 4 11l5 5M4 11h10a6 6 0 0 1 0 12',
    baglanti: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    arama: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5',
    ev: 'M4 11 12 4l8 7M6 10v10h12V10'
  };
  function ikon(ad) { return sv('svg', { class: 'yn-ik', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, sv('path', { d: IKON[ad] })); }
  function anahtar() { try { return sessionStorage.getItem(ANAHTAR) || ''; } catch (e) { return ''; } }
  function istek(yol, govde) {
    var a = anahtar();
    return fetch(API + yol, { method: 'POST', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + a }, body: JSON.stringify(govde || {}) })
      .then(function (y) { return y.json().catch(function () { return {}; }).then(function (j) { if (!y.ok) { var h = new Error(j.hata || String(y.status)); h.kod = y.status; throw h; } return j; }); });
  }
  function hataMetni(e) {
    if (e && e.kod === 401) return 'Oturumun kapanmış. Yeniden giriş yap.';
    if (e && e.kod === 429) return 'Çok fazla hatalı deneme. 10 dakika sonra yeniden dene.';
    if (e && e.kod === 403) return 'Bu bölüm için yetkin yok.';
    return navigator.onLine === false ? 'İnternet yok.' : 'Sunucuya ulaşılamadı. Biraz sonra yeniden dene.';
  }
  function iki(n) { return ('0' + n).slice(-2); }

  /* ---------- sunucu durumu (üst çubuk noktası) ---------- */
  var sunucuSon = 0, sunucuSure = 0;
  function sunucuYaz(d, m) {
    document.body.setAttribute('data-sunucu', d);
    var s = $('ynSunucu'); s.setAttribute('data-d', d); s.title = m; $('ynSunucuYazi').textContent = m;
    sunucuDurumu = d; sunucuYazisi = m;
    var kart = document.querySelector('[data-sunucu-yazi]'); if (kart) kart.textContent = m;
  }
  var sunucuDurumu = 'bekle', sunucuYazisi = '';
  function sunucuKontrol() {
    if (document.hidden) return;
    sunucuSon = Date.now();
    var d = window.AbortController ? new AbortController() : null, zm = d ? setTimeout(function () { d.abort(); }, 6000) : 0;
    fetch(KOK + 'saglik', { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: d ? d.signal : undefined })
      .then(function (y) { return y.json().catch(function () { return {}; }).then(function (j) { return y.ok && j && j.durum === 'tamam'; }); })
      .then(function (ok) { clearTimeout(zm); var t = new Date(); sunucuYaz(ok ? 'iyi' : 'kotu', (ok ? 'Sunucu çalışıyor' : 'Sunucu yanıt vermiyor') + ' · ' + iki(t.getHours()) + ':' + iki(t.getMinutes())); },
        function () { clearTimeout(zm); var t = new Date(); sunucuYaz('kotu', 'Sunucuya ulaşılamıyor · ' + iki(t.getHours()) + ':' + iki(t.getMinutes())); });
  }
  function sunucuBasla() {
    sunucuKontrol();
    sunucuSure = setInterval(sunucuKontrol, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - sunucuSon > 60000) sunucuKontrol(); });
  }

  /* ---------- giriş ---------- */
  function durumYaz(id, m, hata) { var d = $(id); d.textContent = m; d.className = 'yn-durum' + (hata ? ' hata' : ''); if (hata) { d.classList.remove('salla'); void d.offsetWidth; d.classList.add('salla'); } }
  function sifreGiris(e) {
    if (e) e.preventDefault();
    var ad = $('ynKullanici').value.trim(), s = $('ynSifre').value;
    if (!ad || !s) { durumYaz('ynGirisDurum', 'Adını ve şifreni yaz.', true); return; }
    durumYaz('ynGirisDurum', 'Kontrol ediliyor…'); $('ynGir').disabled = true;
    fetch(API + 'giris', { method: 'POST', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ad: ad, sifre: s }) })
      .then(function (y) { return y.json().catch(function () { return {}; }).then(function (j) { return { y: y, j: j }; }); })
      .then(function (o) {
        $('ynGir').disabled = false;
        if (o.y.ok && o.j.ikinci && o.j.gecici) { ikinciAsama(o.j.gecici); return; }
        if (o.y.ok && o.j.anahtar) {
          try { sessionStorage.setItem(ANAHTAR, o.j.anahtar); } catch (x) { /* yok say */ }
          $('ynSifre').value = '';
          return istek('ben').then(ac);
        }
        if (o.y.status === 423) durumYaz('ynGirisDurum', 'Çok fazla yanlış şifre. Hesap ' + (o.j.dakika || 15) + ' dakika kilitli.', true);
        else if (o.y.status === 429) durumYaz('ynGirisDurum', 'Çok fazla hatalı deneme. 10 dakika sonra yeniden dene.', true);
        else durumYaz('ynGirisDurum', 'Ad ya da şifre yanlış.', true);
        $('ynSifre').value = ''; $('ynSifre').focus();
      }, function () { $('ynGir').disabled = false; durumYaz('ynGirisDurum', navigator.onLine === false ? 'İnternet yok.' : 'Sunucuya ulaşılamadı. Biraz sonra yeniden dene.', true); });
  }
  /* iki adımlı doğrulama açık hesapta: şifreden sonra 6 haneli kod (ya da yedek kod) */
  var geciciKod = '';
  function ikinciAsama(g) {
    geciciKod = g; $('ynSifre').value = '';
    $('ynForm').hidden = true; document.querySelector('.yn-anahtar-yol').hidden = true; $('ynForm2').hidden = false;
    durumYaz('ynGirisDurum', 'Doğrulama kodunu yaz.'); $('ynKod2').value = ''; $('ynKod2').focus();
  }
  function ikinciGeri() { geciciKod = ''; $('ynForm2').hidden = true; $('ynForm').hidden = false; document.querySelector('.yn-anahtar-yol').hidden = false; durumYaz('ynGirisDurum', ''); $('ynSifre').focus(); }
  function kodGiris(e) {
    if (e) e.preventDefault();
    var kod = $('ynKod2').value.trim();
    if (!kod) { durumYaz('ynGirisDurum', 'Kodu yaz.', true); return; }
    durumYaz('ynGirisDurum', 'Kontrol ediliyor…'); $('ynGir2').disabled = true;
    fetch(API + 'giris2', { method: 'POST', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ gecici: geciciKod, kod: kod }) })
      .then(function (y) { return y.json().catch(function () { return {}; }).then(function (j) { return { y: y, j: j }; }); })
      .then(function (o) {
        $('ynGir2').disabled = false;
        if (o.y.ok && o.j.anahtar) {
          try { sessionStorage.setItem(ANAHTAR, o.j.anahtar); } catch (x) { /* yok say */ }
          geciciKod = ''; $('ynKod2').value = '';
          return istek('ben').then(function (b) { ac(b); if (o.j.yedek_kalan != null) bildir('Yedek kod kullanıldı; ' + o.j.yedek_kalan + ' kod kaldı.'); });
        }
        if (o.y.status === 423) durumYaz('ynGirisDurum', 'Çok fazla yanlış deneme. Hesap ' + (o.j.dakika || 15) + ' dakika kilitli.', true);
        else if (o.y.status === 429) durumYaz('ynGirisDurum', 'Çok fazla hatalı deneme. 10 dakika sonra yeniden dene.', true);
        else if (o.j.hata === 'gecici') { ikinciGeri(); durumYaz('ynGirisDurum', 'Süre doldu. Şifrenle yeniden başla.', true); }
        else durumYaz('ynGirisDurum', 'Kod yanlış ya da süresi geçti. Yeni kodu dene.', true);
        $('ynKod2').value = ''; if (!$('ynForm2').hidden) $('ynKod2').focus();
      }, function () { $('ynGir2').disabled = false; durumYaz('ynGirisDurum', navigator.onLine === false ? 'İnternet yok.' : 'Sunucuya ulaşılamadı. Biraz sonra yeniden dene.', true); });
  }
  function anahtarGiris() {
    var g = $('ynAnahtar').value.trim();
    if (!/^[A-Za-z0-9]{20,80}$/.test(g)) { durumYaz('ynGirisDurum', 'Anahtar doğru görünmüyor.', true); return; }
    try { sessionStorage.setItem(ANAHTAR, g); } catch (e) { /* yok say */ }
    durumYaz('ynGirisDurum', 'Kontrol ediliyor…');
    istek('ben').then(function (j) { $('ynAnahtar').value = ''; ac(j); }, function (e) {
      try { sessionStorage.removeItem(ANAHTAR); } catch (x) { /* yok say */ }
      durumYaz('ynGirisDurum', e && e.message === 'ikinci' ? 'Bu hesapta iki adımlı doğrulama açık. Adın ve şifrenle gir.' : e && e.kod === 401 ? 'Anahtar geçersiz ya da kapatılmış.' : hataMetni(e), true);
    });
  }
  function ac(j) {
    ben = j; $('ynGiris').hidden = true; $('ynPanel').hidden = false; $('ynKim').hidden = false;
    document.body.classList.add('yn-icerde');
    var ad = $('ynAd'); ad.textContent = '';
    ad.appendChild(el('span', { class: 'yn-kim-isim' }, j.ad));
    ad.appendChild(el('span', { class: 'yn-gizli' }, ' · '));
    ad.appendChild(el('span', { class: 'yn-rol-rozet' + (j.rol === 'kurucu' ? '' : ' destek') }, j.rol === 'kurucu' ? 'kurucu' : j.rol === 'icerik' ? 'içerik' : 'destek'));
    [].forEach.call(document.querySelectorAll('.yn-sekme [data-rol]'), function (b) { b.hidden = b.getAttribute('data-rol') !== ben.rol && ben.rol !== 'kurucu'; });
    if (ben.rol === 'icerik') [].forEach.call(document.querySelectorAll('.yn-sekme button'), function (b) { b.hidden = b.getAttribute('data-s') !== 'arac'; });
    $('ynMenu').hidden = false;
    if (ben.rol === 'kurucu') { gelirMenuKur(); hashOku(); }
    ekMenuKur();
    sekme(ben.rol === 'kurucu' ? (location.hash.indexOf('#kayit') === 0 ? 'kayit' : 'genel') : ben.rol === 'icerik' ? 'arac' : 'mesaj');
    if (!j.sifre_var) sifreKartAc(true);
  }
  function cikis() {
    var bitir = function () { try { sessionStorage.removeItem(ANAHTAR); } catch (e) { /* yok say */ } location.reload(); };
    if (ben && ben.yol === 'sifre') istek('cikis').then(bitir, bitir); else bitir();
  }

  /* ---------- şifre belirle / değiştir ---------- */
  function sifreKartAc(ilk) {
    var k = $('ynSifreKart'); k.hidden = false;
    $('ynSifreB').textContent = ben && ben.sifre_var ? 'Şifreni değiştir' : 'Şifreni belirle';
    $('ynSifreAcik').textContent = ben && ben.sifre_var ? 'Yeni şifre kaydedilince diğer cihazlardaki açık oturumların kapanır.' : 'Bundan sonra adın (' + (ben ? ben.ad : '') + ') ve şifrenle girersin; uzun anahtara gerek kalmaz.';
    $('ynEskiSatir').hidden = !(ben && ben.sifre_var); $('ynSifreAd').value = ben ? ben.ad : '';
    $('ynSifreVazgec').textContent = ilk ? 'Sonra' : 'Vazgeç';
    durumYaz('ynSifreDurum', '');
    kapat_cekmece();
    try { k.scrollIntoView({ block: 'nearest' }); } catch (e) { /* yok say */ }
    (ben && ben.sifre_var ? $('ynEski') : $('ynYeni')).focus();
  }
  function sifreKartKapat() { $('ynSifreKart').hidden = true; ['ynEski', 'ynYeni', 'ynYeni2'].forEach(function (i) { $(i).value = ''; }); gucCiz(); }
  function guc(s) {
    if (!s) return 0;
    var p = 0; if (s.length >= 6) p++; if (s.length >= 10) p++;
    if (/[a-zçğıöşü]/.test(s) && /[A-ZÇĞİÖŞÜ]/.test(s)) p++; if (/\d/.test(s)) p++; if (/[^\wçğıöşüÇĞİÖŞÜ]/.test(s)) p++;
    if (s.length < 6 || new Set(s).size <= 2 || /^\d+$/.test(s) || /^(123|abc|qwe|sifre|parola|password|kahyon)/i.test(s)) p = Math.min(p, 1);
    return Math.min(4, p);
  }
  function gucCiz() {
    var s = $('ynYeni').value, g = guc(s), ad = ['', 'Zayıf', 'İdare eder', 'İyi', 'Güçlü'];
    $('ynGucDolu').style.width = (g * 25) + '%'; $('ynGuc').setAttribute('data-g', String(g));
    $('ynGucYazi').textContent = s ? ad[g] + (s.length < 6 ? ' · en az 6 karakter' : '') : 'En az 6 karakter; harf, rakam ve işaret karışık olsun.';
  }
  function sifreKaydet(e) {
    e.preventDefault();
    var y1 = $('ynYeni').value, y2 = $('ynYeni2').value;
    if (y1.length < 6) { durumYaz('ynSifreDurum', 'Şifre en az 6 karakter olmalı.', true); return; }
    if (y1 !== y2) { durumYaz('ynSifreDurum', 'İki şifre aynı değil.', true); return; }
    durumYaz('ynSifreDurum', 'Kaydediliyor…');
    istek('sifre', { yeni: y1, eski: $('ynEski').value || undefined }).then(function () {
      ben.sifre_var = true; sifreKartKapat();
      bildir('Şifren kaydedildi. Bundan sonra adın ve şifrenle girebilirsin.');
    }, function (x) {
      var m = x && x.message === 'zayif' ? 'Bu şifre çok kolay tahmin edilir (ör. 123456). Başka bir şifre seç.'
        : x && x.message === 'uzunluk' ? 'Şifre 6 ile 72 karakter arasında olmalı.'
        : x && x.message === 'eski' ? 'Şu anki şifre yanlış.' : hataMetni(x);
      durumYaz('ynSifreDurum', m, true);
    });
  }
  function bildir(m) {
    var b = el('div', { class: 'yn-bildirim', role: 'status' }, m); document.body.appendChild(b);
    setTimeout(function () { b.classList.add('git'); }, 3600); setTimeout(function () { b.remove(); }, 4200);
  }

  /* ---------- yan menü / çekmece ---------- */
  var KUCUK = window.matchMedia ? window.matchMedia('(max-width: 900px)') : { matches: false };
  function cekmeceAcik() { return $('ynYan').classList.contains('acik'); }
  function ac_cekmece() {
    $('ynYan').classList.add('acik'); $('ynCekmecePerde').hidden = false; $('ynMenu').setAttribute('aria-expanded', 'true'); $('ynMenu').setAttribute('aria-label', 'Menüyü kapat');
    var a = document.querySelector('.yn-sekme button[aria-current="page"]'); if (a) a.focus();
  }
  function kapat_cekmece(odak) {
    if (!cekmeceAcik()) return;
    $('ynYan').classList.remove('acik'); $('ynCekmecePerde').hidden = true; $('ynMenu').setAttribute('aria-expanded', 'false'); $('ynMenu').setAttribute('aria-label', 'Menüyü aç');
    if (odak) $('ynMenu').focus();
  }
  function darUygula(dar) {
    $('ynPanel').classList.toggle('yn-dar', dar); $('ynDar').setAttribute('aria-pressed', dar ? 'true' : 'false');
    $('ynDar').title = dar ? 'Menüyü genişlet' : 'Menüyü daralt'; $('ynDar').querySelector('.yn-yazi').textContent = dar ? 'Menüyü genişlet' : 'Menüyü daralt';
  }
  function menuKur() {
    var dar = false; try { dar = localStorage.getItem(DAR) === '1'; } catch (e) { /* yok say */ }
    darUygula(dar);
    $('ynDar').addEventListener('click', function () { var d = !$('ynPanel').classList.contains('yn-dar'); darUygula(d); try { localStorage.setItem(DAR, d ? '1' : '0'); } catch (e) { /* yok say */ } });
    $('ynMenu').addEventListener('click', function () { if (cekmeceAcik()) kapat_cekmece(true); else ac_cekmece(); });
    $('ynCekmecePerde').addEventListener('click', function () { kapat_cekmece(true); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && cekmeceAcik() && !document.querySelector('dialog[open]')) kapat_cekmece(true); });
    var degis = function () { if (!KUCUK.matches) kapat_cekmece(); };
    if (KUCUK.addEventListener) KUCUK.addEventListener('change', degis); else if (KUCUK.addListener) KUCUK.addListener(degis);
  }
  function rozetYaz(n) {
    $('ynYeniSay').textContent = n ? String(n) : '';
    if (n) $('ynMenu').setAttribute('data-yeni', '1'); else $('ynMenu').removeAttribute('data-yeni');
  }

  function sekme(s) {
    if (BOLUMLER.indexOf(s) < 0) s = ben && ben.rol === 'icerik' ? 'arac' : 'mesaj';
    if (ben && ben.rol !== 'kurucu') { var iz = ben.rol === 'icerik' ? ['arac', 'icerik', 'pano', 'guvenlik'] : ['mesaj', 'guvenlik']; if (iz.indexOf(s) < 0) s = iz[0]; }
    aktif = s;
    if (s !== 'kayit' && location.hash.indexOf('#kayit') === 0) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* yok say */ } }
    [].forEach.call(document.querySelectorAll('.yn-sekme button'), function (b) { if (b.getAttribute('data-s') === s) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    BOLUMLER.forEach(function (b) { $('yn' + b.charAt(0).toUpperCase() + b.slice(1)).hidden = b !== s; });
    kapat_cekmece();
    try { window.scrollTo(0, 0); } catch (e) { /* yok say */ }
    if (s === 'genel') genel(); else if (s === 'mesaj') mesajlar(); else if (s === 'sayi') sayilar(); else if (s === 'arac') araclar(); else if (s === 'ekip') ekip(); else if (s === 'gelir') gelir(); else if (s === 'guvenlik') guvenlik(); else if (s === 'icerik') icerik(); else if (s === 'pano') pano(); else kayit();
  }
  function baslik(ad, alt, eylem) {
    return el('div', { class: 'yn-baslik' }, el('div', null, el('h1', null, ad), alt ? el('p', { class: 'yn-acik' }, alt) : null), eylem || null);
  }
  function yukleniyor(k, ad, alt) { k.textContent = ''; k.appendChild(baslik(ad, alt)); k.appendChild(el('p', { class: 'yn-acik' }, 'Yükleniyor…')); }
  function hataGoster(k, e) { var o = k.querySelector('.yn-acik'); if (o && o.textContent === 'Yükleniyor…') o.remove(); k.appendChild(el('p', { class: 'yn-bos' }, hataMetni(e))); }

  /* ---------- gün dizisi (veri olmayan gün 0) ---------- */
  function gunDizisi(G, n) {
    var harita = {}; G.forEach(function (x) { if (x && x.gun) harita[x.gun] = x; });
    var gunler = [], d = new Date();
    for (var i = n - 1; i >= 0; i--) { var z = new Date(d.getFullYear(), d.getMonth(), d.getDate() - i); var iso = z.getFullYear() + '-' + iki(z.getMonth() + 1) + '-' + iki(z.getDate()); gunler.push({ iso: iso, z: z, v: harita[iso] || {} }); }
    return gunler;
  }
  function toplam(a) { return a.reduce(function (s, x) { return s + x; }, 0); }

  /* ---------- genel bakış (kurucu varsayılan) ---------- */
  function genel() {
    var k = $('ynGenel'); yukleniyor(k, 'Genel bakış', 'Masanın bugünkü durumu tek bakışta.');
    function s(p) { return p.then(function (v) { return { v: v }; }, function (e) { return { e: e }; }); }
    Promise.all([s(istek('ozet')), s(istek('mesajlar', { durum: 'hepsi' })), s(istek('islemler'))]).then(function (r) {
      if (aktif !== 'genel') return;
      var oz = r[0], me = r[1], isl = r[2];
      k.textContent = '';
      var yen = el('button', { type: 'button', class: 'dugme ikinci' }, 'Yenile'); yen.addEventListener('click', genel);
      var t = new Date();
      var gb = baslik('Genel bakış', 'Masanın bugünkü durumu tek bakışta · son güncelleme ' + iki(t.getHours()) + ':' + iki(t.getMinutes()), yen);
      k.appendChild(gb); uyariSeridi(gb);
      if (oz.e) { k.appendChild(el('p', { class: 'yn-bos' }, hataMetni(oz.e))); } else { genelOzet(k, oz.v); }
      var alt = el('div', { class: 'yn-g2 yn-g2-esit' });
      alt.appendChild(genelMesajlar(me));
      alt.appendChild(genelIslemler(isl));
      k.appendChild(alt);
    });
  }
  /* "Sunucu sağlığı" kartına kamu ilanı listesinin durumu (GET /v1/ilanlar/durum, herkese açık). 404 ya da ağ hatası: satır hiç görünmez. */
  function ilanSatiri(dl) {
    if (!dl) return;
    fetch(KOK + 'ilanlar/durum', { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (y) { if (!y.ok) throw 0; return y.json(); })
      .then(function (d) {
        if (!d || (d.sonuc !== 'tamam' && d.sonuc !== 'hata')) return;
        var gun = d.sonGuncelleme ? new Date(d.sonGuncelleme) : null, den = d.sonDeneme ? new Date(d.sonDeneme) : null;
        function yaz(t) { return !t || isNaN(t) ? '—' : iki(t.getDate()) + '.' + iki(t.getMonth() + 1) + '.' + t.getFullYear() + ' ' + iki(t.getHours()) + ':' + iki(t.getMinutes()); }
        var eski = den && !isNaN(den) && Date.now() - den.getTime() > 3 * 3600 * 1000;
        var ton = d.sonuc === 'hata' ? 'kotu' : eski ? 'sari' : '';
        var yazi = 'Son güncelleme ' + yaz(gun) + (typeof d.ilanSayisi === 'number' ? ' · ' + d.ilanSayisi + ' ilan' : '') +
          (d.sonuc === 'hata' ? ' · son deneme başarısız, eski liste duruyor' + (d.hata ? ' (' + d.hata + ')' : '') : eski ? ' · son deneme 3 saatten eski' : '');
        dl.appendChild(el('div', null, el('dt', null, 'Kamu ilanları listesi'), el('dd', { class: ton ? 'yn-ton-' + ton : null }, yazi)));
      }, function () { /* uç yok ya da sunucuya ulaşılamadı: satır görünmez */ });
  }
  function bigKart(ik, deger, etiket, alt, eylem) {
    var b = el('b', null, deger == null ? '—' : String(deger)); if (typeof deger === 'number' && isFinite(deger)) say(b, deger);
    return el('div', { class: 'yn-say yn-buyuk' }, el('span', { class: 'yn-say-ik' }, ikon(ik)), b, el('span', { class: 'yn-say-et' }, etiket), alt ? el('span', { class: 'yn-say-alt' }, alt) : null, eylem || null);
  }
  function genelOzet(k, j) {
    var G = (j.gunler || []).slice().reverse(), d14 = gunDizisi(G, 14), son7 = d14.slice(7), onceki = d14.slice(0, 7);
    var bugun = d14[13].v, dun = d14[12].v;
    var s7 = toplam(son7.map(function (g) { return +(g.v.acilis || 0); })), o7 = toplam(onceki.map(function (g) { return +(g.v.acilis || 0); }));
    rozetYaz(j.mesaj_yeni || 0);
    var git = el('button', { type: 'button', class: 'dugme sade yn-say-dugme' }, 'Mesajlara git ›'); git.addEventListener('click', function () { sekme('mesaj'); });
    var trend = o7 ? (s7 >= o7 ? '+' : '−') + Math.abs(Math.round((s7 - o7) / o7 * 100)) + '% önceki 7 güne göre' : 'Önceki 7 gün: ' + o7;
    k.appendChild(el('div', { class: 'yn-g4' },
      bigKart('cihaz', +(bugun.acilis || 0), 'Bugün masayı açan cihaz', 'Dün: ' + (+(dun.acilis || 0))),
      bigKart('hafta', s7, 'Son 7 gün açılış', trend),
      bigKart('mesaj', j.mesaj_yeni || 0, 'Bekleyen mesaj', null, git),
      bigKart('kasa', j.bagli_kasa, 'Cihazlarını bağlamış kullanıcı', 'Son 7 günde eşitleyen: ' + (j.bagli_kasa_7gun == null ? '—' : j.bagli_kasa_7gun))));
    var su = j.sunucu || {}, vb = su.veri_mb || {};
    var veri = Object.keys(vb).reduce(function (a, x) { return a + vb[x]; }, 0);
    var cal = su.calisma_saat == null ? '—' : (su.calisma_saat >= 48 ? Math.floor(su.calisma_saat / 24) + ' gün ' + Math.round(su.calisma_saat % 24) + ' sa' : su.calisma_saat + ' sa');
    var kap = el('div', { class: 'yn-mini' });
    var mini = el('section', { class: 'kart yn-cam' }, el('h2', null, 'Son 7 gün'), el('p', { class: 'yn-acik' }, 'Günlük masayı açan cihaz sayısı'), kap);
    var raf = el('div', { class: 'yn-raf', 'aria-hidden': 'true' });
    for (var i = 0; i < 3; i++) raf.appendChild(el('div', { class: 'yn-raf-satir' }, el('span', { class: 'yn-raf-cizgi' }), el('i', { class: 'yn-led' }), el('i', { class: 'yn-led' })));
    var sg = el('section', { class: 'kart yn-cam yn-sunucu-kart' }, el('h2', null, 'Sunucu sağlığı'), raf,
      el('p', { class: 'yn-durum-satir' }, el('i', { class: 'yn-nokta', 'aria-hidden': 'true' }), el('span', { 'data-sunucu-yazi': '1' }, sunucuYazisi || 'Sunucu kontrol ediliyor')),
      el('dl', { class: 'yn-dl' },
        el('div', null, el('dt', null, 'Boş disk'), el('dd', null, su.bos_disk_gb == null ? '—' : su.bos_disk_gb + ' GB')),
        el('div', null, el('dt', null, 'Kesintisiz çalışma'), el('dd', null, cal)),
        el('div', null, el('dt', null, 'Toplam veri'), el('dd', null, veri.toFixed(1) + ' MB')),
        el('div', null, el('dt', null, 'Şu an odak sayacı çalışan'), el('dd', null, j.acik_simdi == null ? '—' : String(j.acik_simdi)))));
    k.appendChild(el('div', { class: 'yn-g2' }, mini, sg));
    ilanSatiri(sg.querySelector('dl'));
    merkeziSatirlari(sg.querySelector('dl'));
    ekGenel(k, j);
    var ciz = function () { miniGrafik(kap, son7); };
    ciz();
    if (window.ResizeObserver) { var son = 0, sonH = 0, ro = new ResizeObserver(function () { var w = kap.clientWidth, hh = kap.clientHeight; if (w && (Math.abs(w - son) > 2 || Math.abs(hh - sonH) > 2)) { son = w; sonH = hh; ciz(); } }); ro.observe(kap); }
  }
  /* 7 günlük çizgi: gerçek piksel genişliğine göre çizilir (yazılar küçülmez), noktaların üstünde değer, altında gün adı. */
  function miniGrafik(kap, gunler) {
    var w = Math.max(260, kap.clientWidth || 360), h = Math.max(200, Math.min(340, kap.clientHeight || 200)), sol = 34, sag = 30, ust = 26, alt = 34, v = gunler.map(function (g) { return +(g.v.acilis || 0); });
    var en = Math.max.apply(null, v.concat([1])), iw = w - sol - sag, ih = h - ust - alt, n = v.length;
    var X = function (i) { return sol + 18 + (n < 2 ? iw / 2 : i * (iw - 36) / (n - 1)); }, Y = function (x) { return ust + ih - (x / en) * ih; };
    var yol = v.map(function (x, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x).toFixed(1); }).join('');
    var alan = yol + 'L' + X(n - 1).toFixed(1) + ' ' + (ust + ih) + 'L' + X(0).toFixed(1) + ' ' + (ust + ih) + 'Z';
    var svg = sv('svg', { class: 'yn-mini-svg', width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': 'Son 7 günde günlük masayı açan cihaz: ' + v.join(', ') + '. Toplam ' + toplam(v) + '.' });
    var df = sv('defs', null, sv('linearGradient', { id: 'ynMiniD', x1: '0', y1: '0', x2: '0', y2: '1' }, sv('stop', { offset: '0', class: 'yn-mini-dur', 'stop-opacity': '0.38' }), sv('stop', { offset: '1', class: 'yn-mini-dur', 'stop-opacity': '0' })));
    svg.appendChild(df);
    [0, 0.5, 1].forEach(function (f) { var y = ust + ih - f * ih; svg.appendChild(sv('line', { x1: sol, x2: w - sag, y1: y, y2: y, class: 'yn-mini-izgara' })); svg.appendChild(sv('text', { x: sol - 6, y: y + 4, class: 'yn-svg-yazi', 'text-anchor': 'end' }, String(Math.round(en * f)))); });
    svg.appendChild(sv('path', { d: alan, fill: 'url(#ynMiniD)', class: 'yn-mini-alan' }));
    svg.appendChild(sv('path', { d: yol, class: 'yn-cizgi', pathLength: '1', fill: 'none', 'stroke-width': '2.5', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    v.forEach(function (x, i) {
      var bg = i === n - 1;
      svg.appendChild(sv('circle', { cx: X(i), cy: Y(x), r: bg ? 5 : 3.5, class: 'yn-mini-nokta' + (bg ? ' bugun' : '') }));
      svg.appendChild(sv('text', { x: X(i), y: Y(x) - 9, class: 'yn-svg-yazi yn-svg-deger', 'text-anchor': 'middle' }, String(x)));
      svg.appendChild(sv('text', { x: X(i), y: h - 10, class: 'yn-svg-yazi' + (bg ? ' bugun' : ''), 'text-anchor': 'middle' }, bg ? 'Bugün' : HAFTA[gunler[i].z.getDay()]));
    });
    kap.textContent = ''; kap.appendChild(svg);
  }
  function genelMesajlar(r) {
    var k = el('section', { class: 'kart yn-cam' }, el('h2', null, 'Son mesajlar'));
    if (r.e) { k.appendChild(el('p', { class: 'yn-bos' }, hataMetni(r.e))); return k; }
    var L = (r.v.mesajlar || []).slice(0, 5);
    if (r.v.sayilar) rozetYaz(r.v.sayilar.yeni || 0);
    if (!L.length) { k.appendChild(el('p', { class: 'yn-bos' }, 'Henüz mesaj yok.')); return k; }
    var liste = el('div', { class: 'yn-kisa' });
    L.forEach(function (m) {
      var sorun = !/^(soru|oneri)$/.test(m.tur);
      var b = el('button', { type: 'button', class: 'yn-kisa-oge' + (m.durum === 'yeni' ? ' yeni' : '') },
        el('span', { class: 'yn-kisa-ust' }, el('span', { class: 'yn-tur' + (sorun ? ' sorun' : '') }, TUR[m.tur] || m.tur), el('span', null, '#' + m.id + ' · ' + m.zaman), el('span', { class: 'yn-drm' }, DURUM[m.durum] || 'Yeni')),
        el('span', { class: 'yn-kisa-metin' }, m.metin));
      b.addEventListener('click', function () { mesajKip = 'hepsi'; turSuz = ''; sekme('mesaj'); });
      liste.appendChild(b);
    });
    k.appendChild(liste);
    var tumM = el('button', { type: 'button', class: 'dugme sade' }, 'Tüm mesajlar ›'); tumM.addEventListener('click', function () { mesajKip = 'hepsi'; turSuz = ''; sekme('mesaj'); });
    k.appendChild(el('div', { class: 'dugmeler' }, tumM));
    return k;
  }
  function genelIslemler(r) {
    var k = el('section', { class: 'kart yn-cam' }, el('h2', null, 'Son işlemler'));
    if (r.e) { k.appendChild(el('p', { class: 'yn-bos' }, hataMetni(r.e))); return k; }
    var L = (r.v.islemler || []).slice(0, 5);
    if (!L.length) { k.appendChild(el('p', { class: 'yn-bos' }, 'Henüz işlem yok.')); return k; }
    var liste = el('ul', { class: 'yn-islem-liste' });
    L.forEach(function (x) { liste.appendChild(el('li', null, el('span', { class: 'yn-islem-ad' }, x.ad), el('span', { class: 'yn-islem-ne' }, kayitCoz(x).metin), el('span', { class: 'yn-islem-z' }, x.zaman))); });
    k.appendChild(liste);
    var tum = el('button', { type: 'button', class: 'dugme sade' }, 'Tüm işlem kaydı ›'); tum.addEventListener('click', function () { sekme('kayit'); });
    k.appendChild(el('div', { class: 'dugmeler' }, tum));
    return k;
  }

  /* ---------- mesajlar ---------- */
  function mesajlar() {
    var k = $('ynMesaj'); yukleniyor(k, 'Mesajlar', 'Masadan gelen soru, öneri ve sorun bildirimleri.');
    istek('mesajlar', { durum: mesajKip === 'hepsi' ? 'hepsi' : 'acik' }).then(function (j) {
      sonMesajlar = j.mesajlar || []; rozetYaz(j.sayilar && j.sayilar.yeni ? j.sayilar.yeni : 0);
      istek('hazir-cevaplar').then(function (h) { sablonlariKur(h.cevaplar); mesajCiz(); }, function () { sablonlariKur(null); mesajCiz(); });
    }, function (e) { hataGoster(k, e); });
  }
  function cip(ad, basili, f) { var b = el('button', { type: 'button', class: 'yn-cip', 'aria-pressed': basili ? 'true' : 'false' }, ad); b.addEventListener('click', f); return b; }
  function mesajCiz() {
    var k = $('ynMesaj'); k.textContent = '';
    k.appendChild(baslik('Mesajlar', 'Masadan gelen soru, öneri ve sorun bildirimleri.'));
    var arac = el('div', { class: 'yn-arac' },
      cip('Açık olanlar', mesajKip === 'acik', function () { mesajKip = 'acik'; mesajlar(); }),
      cip('Hepsi (son 300)', mesajKip === 'hepsi', function () { mesajKip = 'hepsi'; mesajlar(); }),
      el('span', { class: 'yn-acik' }, '·'),
      cip('Tüm türler', !turSuz, function () { turSuz = ''; mesajCiz(); }),
      cip('Sorular', turSuz === 'soru', function () { turSuz = 'soru'; mesajCiz(); }),
      cip('Öneriler', turSuz === 'oneri', function () { turSuz = 'oneri'; mesajCiz(); }),
      cip('Sorunlar', turSuz === 'sorun', function () { turSuz = 'sorun'; mesajCiz(); }),
      cip('Yenile', false, mesajlar));
    var csvB = el('button', { type: 'button', class: 'yn-cip' }, 'CSV indir'); csvB.addEventListener('click', function () { mesajCsv(sonMesajlar.filter(function (m) { return !turSuz || (turSuz === 'sorun' ? !/^(soru|oneri)$/.test(m.tur) : m.tur === turSuz); })); });
    arac.appendChild(csvB);
    k.appendChild(arac);
    var L = sonMesajlar.filter(function (m) { return !turSuz || (turSuz === 'sorun' ? !/^(soru|oneri)$/.test(m.tur) : m.tur === turSuz); });
    if (!L.length) { k.appendChild(el('p', { class: 'yn-bos' }, mesajKip === 'acik' ? 'Bekleyen mesaj yok.' : 'Mesaj yok.')); return; }
    var liste = el('div', { class: 'yn-liste' });
    L.forEach(function (m) { liste.appendChild(mesajKart(m)); });
    k.appendChild(liste);
  }
  /* Bekleme süresi: açık (yeni/okundu) mesajın geldiğinden beri geçen süre; 24 saati geçen "gecikti" olarak işaretlenir.
     Sunucunun zaman damgası saat dilimi bildirmediği için süre, damga bu cihazın yerel saatiymiş gibi hesaplanır. */
  function beklemeSure(m) {
    if (m.durum === 'cevaplandi') return null;
    var u0 = utcTarih(m.olusturma_utc), p = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(m.zaman || ''); if (!u0 && !p) return null;
    var dk = Math.round((Date.now() - (u0 ? u0.getTime() : new Date(+p[1], +p[2] - 1, +p[3], +p[4], +p[5]).getTime())) / 60000); if (!isFinite(dk) || dk < 0) dk = 0;
    var yazi = dk < 60 ? dk + ' dk' : dk < 1440 ? Math.floor(dk / 60) + ' sa ' + (dk % 60) + ' dk' : Math.floor(dk / 1440) + ' gün ' + Math.floor((dk % 1440) / 60) + ' sa';
    return { dk: dk, yazi: yazi + ' bekliyor', gecikti: dk >= 1440 };
  }
  function mesajCsv(L) {
    var bas = ['No', 'Zaman', 'Tür', 'Durum', 'İlgilenen', 'Ekip notu', 'Mesaj', 'Cevap adresi'];
    function h(v) { v = String(v == null ? '' : v).replace(/\r?\n/g, ' '); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
    var s = [bas.map(h).join(';')];
    L.forEach(function (m) { s.push([m.id, m.zaman, TUR[m.tur] || m.tur, DURUM[m.durum] || 'Yeni', m.ilgilenen || '', m.notu || '', m.metin, m.iletisim || ''].map(h).join(';')); });
    var url = URL.createObjectURL(new Blob(['\ufeff' + s.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
    var d = new Date(), a = el('a', { href: url, download: 'mesajlar-' + d.getFullYear() + iki(d.getMonth() + 1) + iki(d.getDate()) + '.csv', hidden: 'hidden' });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function mesajKart(m) {
    var sorun = !/^(soru|oneri)$/.test(m.tur);
    var not = el('textarea', { class: 'girdi yn-not', maxlength: '500', 'aria-label': 'Ekip notu (yalnız panelde görünür)', placeholder: 'Ekip notu (yalnız panelde görünür)' });
    not.value = m.notu || '';
    var durumYazi = el('p', { class: 'yn-durum', role: 'status' });
    function kaydet(d) {
      durumYazi.textContent = 'Kaydediliyor…';
      istek('mesaj', { id: m.id, durum: d, notu: not.value.trim() }).then(function () { m.durum = d; m.notu = not.value.trim(); m.ilgilenen = ben.ad; durumYazi.textContent = 'Kaydedildi.'; setTimeout(mesajlar, 600); },
        function (e) { durumYazi.textContent = hataMetni(e); });
    }
    var dugmeler = el('div', { class: 'dugmeler' });
    var sablonSec = null;
    if (m.iletisim) {
      var konu = 'Masadayım · ' + (m.tur === 'soru' ? 'sorunuzun cevabı' : m.tur === 'oneri' ? 'öneriniz' : 'bildirdiğiniz sorun');
      var a = el('a', { class: 'dugme ana' }, 'E-postayla cevapla');
      sablonSec = el('select', { class: 'girdi', 'aria-label': 'Hazır cevap' });
      Object.keys(sablonlar).forEach(function (k) { sablonSec.appendChild(el('option', { value: k }, sablonlar[k][0])); });
      function bagla() { var s = sablonlar[sablonSec.value] || sablonlar.bos; var govde = 'Merhaba,\n\n' + s[1] + '\n\nKahyon ekibi\n\n—\nYazdığınız (' + m.zaman + '):\n' + m.metin; a.setAttribute('href', 'mailto:' + m.iletisim + '?subject=' + encodeURIComponent(konu) + '&body=' + encodeURIComponent(govde)); }
      sablonSec.addEventListener('change', bagla); bagla();
      dugmeler.appendChild(a);
    }
    if (m.durum !== 'okundu') { var b1 = el('button', { type: 'button', class: 'dugme ikinci' }, 'Okundu'); b1.addEventListener('click', function () { kaydet('okundu'); }); dugmeler.appendChild(b1); }
    if (m.durum !== 'cevaplandi') { var b2 = el('button', { type: 'button', class: 'dugme ikinci' }, 'Cevaplandı / kapat'); b2.addEventListener('click', function () { kaydet('cevaplandi'); }); dugmeler.appendChild(b2); }
    if (m.durum !== 'yeni') { var b3 = el('button', { type: 'button', class: 'dugme sade' }, 'Yeniden aç'); b3.addEventListener('click', function () { kaydet('yeni'); }); dugmeler.appendChild(b3); }
    var notKaydet = el('button', { type: 'button', class: 'dugme sade' }, 'Notu kaydet'); notKaydet.addEventListener('click', function () { kaydet(m.durum || 'okundu'); }); dugmeler.appendChild(notKaydet);
    if (ben && ben.rol === 'kurucu') { var sil = el('button', { type: 'button', class: 'dugme sade' }, 'Sil'); sil.addEventListener('click', function () { onayla('Mesaj silinsin mi?', 'Mesaj #' + m.id + ' kalıcı olarak silinecek (ör. yazan kişi silinmesini istediyse). Bu geri alınamaz.', 'Kalıcı olarak sil', true).then(function (ok) { if (!ok) return; istek('mesaj-sil', { id: m.id }).then(mesajlar, function (e) { durumYazi.textContent = hataMetni(e); }); }); }); dugmeler.appendChild(sil); }
    return el('article', { class: 'yn-mesaj' + (m.durum === 'yeni' ? ' yeni' : '') },
      el('div', { class: 'yn-mesaj-ust' },
        el('span', { class: 'yn-tur' + (sorun ? ' sorun' : '') }, TUR[m.tur] || m.tur),
        el('span', null, '#' + m.id + ' · ' + m.zaman),
        el('span', { class: 'yn-drm' }, DURUM[m.durum] || 'Yeni'),
        m.ilgilenen ? el('span', null, 'ilgilenen: ' + m.ilgilenen) : null,
        (function () { var a = utcTarih(m.olusturma_utc), b = utcTarih(m.ilk_yanit_utc); return a && b ? el('span', null, 'ilk yanıt: ' + sureYaz(Math.max(0, (b - a) / 60000))) : null; })(),
        (function () { var b = beklemeSure(m); return b ? el('span', { class: 'yn-bekle' + (b.gecikti ? ' gecikti' : '') }, b.gecikti ? b.yazi + ' · 24 saati geçti' : b.yazi) : null; })()),
      el('p', { class: 'yn-metin' }, m.metin),
      m.iletisim ? el('p', { class: 'yn-acik' }, 'Cevap adresi: ' + m.iletisim) : el('p', { class: 'yn-acik' }, 'E-posta bırakılmamış; cevap verilemez.'),
      m.cihaz ? el('details', null, el('summary', null, 'Cihaz bilgisi'), el('p', { class: 'yn-cihaz' }, m.cihaz)) : null,
      sablonSec ? el('label', { class: 'yn-acik' }, 'Hazır cevap: ', sablonSec) : null,
      not, dugmeler, durumYazi);
  }

  /* ---------- sayılar (kurucu) ---------- */
  var AZ_HAREKET = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function say(e, hedef) {
    if (AZ_HAREKET || hedef < 2) { e.textContent = String(hedef); return; }
    var t0 = 0, sure = 700;
    function adim(t) { if (!t0) t0 = t; var o = Math.min(1, (t - t0) / sure); e.textContent = String(Math.round(hedef * (1 - Math.pow(1 - o, 3)))); if (o < 1) requestAnimationFrame(adim); }
    e.textContent = '0'; requestAnimationFrame(adim);
  }
  function sayi(b, a) { var s = el('b', null, b == null ? '—' : String(b)); if (typeof b === 'number' && isFinite(b)) say(s, b); return el('div', { class: 'yn-say' }, s, el('span', null, a)); }
  function sayilar() {
    var k = $('ynSayi'); yukleniyor(k, 'Sayılar', 'Cihaz ve kullanım toplamları.');
    istek('ozet').then(function (j) {
      k.textContent = '';
      k.appendChild(baslik('Sayılar', 'Cihaz ve kullanım toplamları.'));
      var G = (j.gunler || []).slice().reverse(), bugun = G.length ? G[G.length - 1] : null, son7 = G.slice(-7);
      function top(L, a) { return L.reduce(function (s, x) { return s + (x[a] || 0); }, 0); }
      k.appendChild(el('div', { class: 'yn-kartlar' },
        sayi(j.acik_simdi, 'Şu an odak sayacı çalışan masa'),
        sayi(bugun ? bugun.acilis : 0, 'Bugün masayı açan cihaz'),
        sayi(bugun ? bugun.yeni : 0, 'Bugün ilk kez açan cihaz'),
        sayi(top(son7, 'acilis'), 'Son 7 gün açılış (cihaz × gün)'),
        sayi(top(G, 'yeni'), 'Son 30 gün yeni cihaz'),
        sayi(bugun ? bugun.odak : 0, 'Bugün başlatılan odak oturumu'),
        sayi(bugun ? bugun.tepe : 0, 'Bugün aynı anda en çok odak'),
        sayi(j.bagli_kasa, 'Cihazlarını bağlamış kullanıcı'),
        sayi(j.bagli_kasa_7gun, 'Bunlardan son 7 günde eşitleyen'),
        sayi(j.kod_kullanilan || 0, 'Kullanılan ücretsiz kod / ' + (j.kod_toplam || 0)),
        sayi(j.mesaj_yeni, 'Bekleyen yeni mesaj')));
      rozetYaz(j.mesaj_yeni || 0);
      k.appendChild(el('h2', null, 'Son 30 gün'));
      k.appendChild(grafik(G));
      var su = j.sunucu || {}, vb = su.veri_mb || {};
      k.appendChild(el('h2', null, 'Sunucu'));
      k.appendChild(el('div', { class: 'yn-kartlar' }, sayi(su.bos_disk_gb == null ? null : su.bos_disk_gb + ' GB', 'Boş disk'), sayi(su.calisma_saat == null ? null : su.calisma_saat + ' sa', 'Kesintisiz çalışma'), sayi(Object.keys(vb).reduce(function (s, a) { return s + vb[a]; }, 0).toFixed(1) + ' MB', 'Toplam veri (kilitli kasalar dahil)')));
      k.appendChild(el('p', { class: 'yn-acik' }, 'Sayılar kişi değil cihazdır: aynı öğrenci telefonda ve bilgisayarda açarsa 2 sayılır, tarayıcı verisini silen yeniden "ilk kez" sayılır. Kimlik, IP ya da cihaz bilgisi tutulmaz; yalnız günlük toplamlar.'));
    }, function (e) { hataGoster(k, e); });
  }

  /* Son 30 gün grafiği: her zaman 30 gün (veri olmayan gün 0), ölçü seçilebilir, bugün vurgulu, çubuklar sırayla büyür. */
  function grafik(G) {
    var gunler = gunDizisi(G, 30);
    var OLCU = [['acilis', 'Masayı açan cihaz'], ['yeni', 'İlk kez açan'], ['odak', 'Odak oturumu']];
    var secili = 'acilis';
    var kap = el('div', { class: 'yn-grafik-kap' });
    var cipler = el('div', { class: 'yn-arac', role: 'group', 'aria-label': 'Grafikte gösterilen' });
    var ozet = el('p', { class: 'yn-grafik-ozet', 'aria-live': 'polite' });
    var alan = el('div', { class: 'yn-grafik2', role: 'img' });
    var ipucu = el('div', { class: 'yn-ipucu', hidden: 'hidden' });
    function ciz() {
      alan.textContent = '';
      var deger = gunler.map(function (g) { return +(g.v[secili] || 0); });
      var en = Math.max.apply(null, deger.concat([1]));
      var tepe = el('div', { class: 'yn-grafik-y' }, el('span', null, String(en)), el('span', null, String(Math.round(en / 2))), el('span', null, '0'));
      var sutunlar = el('div', { class: 'yn-grafik-sutunlar' });
      gunler.forEach(function (g, i) {
        var v = deger[i], bugun = i === gunler.length - 1;
        var c = el('div', { class: 'yn-sutun' + (bugun ? ' bugun' : '') + (v ? '' : ' bos'), tabindex: '0', 'aria-label': g.z.getDate() + ' ' + AY[g.z.getMonth()] + ': ' + v });
        var cubuk = el('i', { class: 'yn-sutun-cubuk' }); cubuk.style.height = (v ? Math.max(4, Math.round(v / en * 100)) : 2) + '%'; cubuk.style.animationDelay = (i * 18) + 'ms';
        c.appendChild(cubuk);
        c.appendChild(el('span', { class: 'yn-sutun-gun' }, (i % 5 === 4 || bugun) ? (bugun ? 'Bugün' : g.z.getDate() + ' ' + AY[g.z.getMonth()]) : ''));
        function goster() { ipucu.hidden = false; ipucu.textContent = g.z.getDate() + ' ' + AY[g.z.getMonth()] + ' · ' + v + ' ' + OLCU.filter(function (o) { return o[0] === secili; })[0][1].toLowerCase(); var r = c.getBoundingClientRect(), a = alan.getBoundingClientRect(); var w = ipucu.offsetWidth / 2 + 2; ipucu.style.left = Math.min(a.width - w, Math.max(w, r.left - a.left + r.width / 2)) + 'px'; }
        c.addEventListener('mouseenter', goster); c.addEventListener('focus', goster);
        c.addEventListener('mouseleave', function () { ipucu.hidden = true; }); c.addEventListener('blur', function () { ipucu.hidden = true; });
        sutunlar.appendChild(c);
      });
      alan.appendChild(tepe); alan.appendChild(sutunlar); alan.appendChild(ipucu);
      var s7 = deger.slice(-7).reduce(function (a, b) { return a + b; }, 0), o7 = deger.slice(-14, -7).reduce(function (a, b) { return a + b; }, 0);
      var ad = OLCU.filter(function (o) { return o[0] === secili; })[0][1].toLowerCase();
      alan.setAttribute('aria-label', 'Son 30 günde günlük ' + ad + '; son 7 gün toplam ' + s7);
      ozet.textContent = 'Son 7 gün: ' + s7 + ' (günde ort. ' + (Math.round(s7 / 7 * 10) / 10).toString().replace('.', ',') + ')' + (o7 || s7 ? ' · önceki 7 gün: ' + o7 : '') + (o7 ? ' · ' + (s7 >= o7 ? '+' : '−') + Math.abs(Math.round((s7 - o7) / o7 * 100)) + '%' : '');
      [].forEach.call(cipler.children, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-o') === secili ? 'true' : 'false'); });
    }
    OLCU.forEach(function (o) { var b = el('button', { type: 'button', class: 'yn-cip', 'data-o': o[0] }, o[1]); b.addEventListener('click', function () { secili = o[0]; ciz(); }); cipler.appendChild(b); });
    kap.appendChild(cipler); kap.appendChild(ozet); kap.appendChild(alan);
    ciz();
    return kap;
  }

  /* ---------- sayfa içi pencereler ---------- */
  /* Sayfa içi onay penceresi (tarayıcının confirm kutusu bazı tarayıcılarda, ör. uygulama içi tarayıcıda, kendiliğinden "İptal" der). */
  function onayla(baslik, metin, evetAd, tehlike) {
    return new Promise(function (coz) {
      var d = el('dialog', { class: 'yn-pencere', 'aria-labelledby': 'ynOnayB' });
      var evet = el('button', { type: 'button', class: 'dugme ' + (tehlike ? 'tehlike' : 'ana') }, evetAd || 'Evet');
      var hayir = el('button', { type: 'button', class: 'dugme sade' }, 'Vazgeç');
      d.appendChild(el('h2', { id: 'ynOnayB' }, baslik));
      d.appendChild(el('p', null, metin));
      d.appendChild(el('div', { class: 'dugmeler' }, evet, hayir));
      function bit(v) { try { d.close(); } catch (e) { /* yok say */ } d.remove(); coz(v); }
      evet.addEventListener('click', function () { bit(true); });
      hayir.addEventListener('click', function () { bit(false); });
      d.addEventListener('cancel', function (e) { e.preventDefault(); bit(false); });
      document.body.appendChild(d); d.showModal(); hayir.focus();
    });
  }
  /* Yeni anahtar: "Kopyaladım" denmeden kapanmayan pencere. Anahtar bir daha gösterilmez. */
  function anahtarGoster(ad, anahtar) {
    var d = el('dialog', { class: 'yn-pencere yn-anahtar-pencere', 'aria-labelledby': 'ynAnB' });
    var kutu = el('input', { class: 'girdi yn-anahtar-kutu', type: 'text', readonly: 'readonly', spellcheck: 'false', 'aria-label': ad + ' için yeni anahtar' }); kutu.value = anahtar;
    var durum = el('p', { class: 'yn-durum', role: 'status' });
    var tik = el('input', { type: 'checkbox', id: 'ynAnTik' });
    var kapat = el('button', { type: 'button', class: 'dugme ana', disabled: 'disabled' }, 'Kaydettim, kapat');
    var kopya = el('button', { type: 'button', class: 'dugme ikinci' }, 'Kopyala');
    function izin() { kapat.disabled = !tik.checked; }
    kopya.addEventListener('click', function () {
      function oldu() { durum.textContent = 'Kopyalandı. Şimdi güvenli bir yere yapıştırıp kaydet (şifre yöneticisi ya da özel not).'; durum.className = 'yn-durum'; kopya.textContent = 'Yeniden kopyala'; }
      function eski() { try { kutu.select(); if (document.execCommand('copy')) oldu(); else throw 0; } catch (e) { durum.textContent = 'Kopyalanamadı. Kutudaki anahtarı seçip Ctrl+C ile kopyala.'; durum.className = 'yn-durum hata'; } }
      try { navigator.clipboard.writeText(anahtar).then(oldu, eski); } catch (e) { eski(); }
    });
    kutu.addEventListener('focus', function () { kutu.select(); });
    tik.addEventListener('change', izin);
    kapat.addEventListener('click', function () { kutu.value = ''; try { d.close(); } catch (e) { /* yok say */ } d.remove(); });
    d.addEventListener('cancel', function (e) { e.preventDefault(); durum.textContent = 'Önce anahtarı kaydettiğini onayla; bu pencere kapanınca anahtar bir daha gösterilmez.'; durum.className = 'yn-durum hata'; });
    d.appendChild(el('h2', { id: 'ynAnB' }, ad + ' için yeni anahtar'));
    d.appendChild(el('p', { class: 'yn-uyari' }, 'Bu anahtar YALNIZ BİR KEZ gösterilir. Kopyalayıp güvenli bir yere kaydet. Ekran görüntüsüne alma, kimseyle paylaşma.'));
    d.appendChild(kutu);
    d.appendChild(el('div', { class: 'dugmeler' }, kopya));
    d.appendChild(durum);
    d.appendChild(el('label', { class: 'yn-onay-satir', for: 'ynAnTik' }, tik, el('span', null, 'Anahtarı kopyaladım ve güvenli bir yere kaydettim.')));
    d.appendChild(el('p', { class: 'yn-acik' }, 'İlk girişte bu anahtarla "Anahtarla gir" denir; sonra şifre belirlenir.'));
    d.appendChild(el('div', { class: 'dugmeler' }, kapat));
    document.body.appendChild(d); d.showModal(); kopya.focus();
  }
  function kopyaDugme(metin) { var b = el('button', { type: 'button', class: 'dugme ikinci' }, 'Kopyala'); b.addEventListener('click', function () { try { navigator.clipboard.writeText(metin).then(function () { b.textContent = 'Kopyalandı'; }); } catch (e) { b.textContent = 'Kopyalanamadı'; } }); return b; }

  /* ---------- araçlar (kurucu): duyuru, ücretsiz kod ---------- */
  /* Kısayollar (yalnız kurucu): yalnız genel adresler, yeni sekmede; dış istek yapılmaz, hesap/portföy numarası yazılmaz. */
  var KISAYOLLAR = [
    ['para', 'Reklam Yöneticisi', 'Reklamlar ve bakiye', 'https://adsmanager.facebook.com/'],
    ['kisi', 'Meta işletme sayfası', 'Portföy, kişiler, mesajlar', 'https://business.facebook.com/'],
    ['mesaj', 'Instagram', 'kahyon_masa hesabı', 'https://www.instagram.com/kahyon_masa/'],
    ['kisi', 'LinkedIn', 'Kahyon sayfası yönetimi', 'https://www.linkedin.com/company/kahyon/admin/'],
    ['cihaz', 'Google Play Console', 'Uygulama yayını', 'https://play.google.com/console/'],
    ['arama', 'Google arama durumu', 'Search Console', 'https://search.google.com/search-console'],
    ['ev', 'Masanın sitesi', 'kahyonmasa.com.tr', 'https://kahyonmasa.com.tr/'],
    ['ev', 'Kahyon sitesi', 'kahyon.com.tr', 'https://kahyon.com.tr/']
  ];
  var KISAYOL_SUNUCU = [
    ['mesaj', 'Türk Ticaret', 'E-posta kutuları', 'https://www.turkticaret.net/'],
    ['kasa', 'İsim Kayıt', 'Sunucular ve alan adları', 'https://www.isimkayit.com/'],
    ['ev', 'GitHub', 'Site yayını', 'https://github.com/'],
    ['cihaz', 'NetBird', 'Güvenli bağlantı', 'https://app.netbird.io/']
  ];
  function kisayolIzgara(L) {
    return el('div', { class: 'yn-kisayol' }, L.map(function (x) {
      return el('a', { class: 'yn-kisayol-oge', href: x[3], target: '_blank', rel: 'noopener noreferrer' }, ikon(x[0]),
        el('span', null, el('b', null, x[1]), el('small', null, x[2] + ' · yeni sekmede açılır')));
    }));
  }
  function kisayolKart() {
    return el('section', { class: 'kart yn-cam yn-kisayol-kart', 'aria-label': 'Kısayollar' }, el('h2', null, 'Kısayollar'),
      kisayolIzgara(KISAYOLLAR), el('h3', { class: 'yn-kisayol-alt' }, 'Sunucu ve alan adı'), kisayolIzgara(KISAYOL_SUNUCU));
  }
  function araclar() {
    var k = $('ynArac'); k.textContent = '';
    var kurucu = ben.rol === 'kurucu';
    k.appendChild(baslik(kurucu ? 'Araçlar' : 'Duyuru', kurucu ? 'Masaya duyuru, ücretsiz kod, bakım ekranı ve dışa aktarma.' : 'Masaya duyuru.'));
    if (kurucu) k.appendChild(kisayolKart());
    var izg = el('div', { class: 'yn-g2 yn-g2-esit' }); k.appendChild(izg);
    izg.appendChild(duyuruKart());
    if (!kurucu) return;
    /* ücretsiz kod */
    var kk = el('section', { class: 'kart yn-cam' }); kk.appendChild(el('h2', null, 'Ücretsiz kod üret'));
    kk.appendChild(el('p', { class: 'yn-acik' }, 'Okul ya da rehber öğretmen için tek kullanımlık kodlar. Kodlar yalnız şimdi gösterilir; sunucuda yalnız özetleri kalır, kimin kullandığı tutulmaz.'));
    var ad = el('input', { class: 'girdi', type: 'number', min: '1', max: '200', value: '10', 'aria-label': 'Kaç kod' }), pk = el('input', { class: 'girdi', type: 'text', maxlength: '40', placeholder: 'Paket adı (ör. ataturk-lisesi-aralik)', 'aria-label': 'Paket adı' });
    var kc = el('div'), ku = el('button', { type: 'button', class: 'dugme ana' }, 'Üret');
    ku.addEventListener('click', function () { ku.disabled = true; istek('kod-uret', { adet: +ad.value || 10, paket: pk.value.trim() }).then(function (j) { ku.disabled = false; kc.textContent = ''; var m = j.kodlar.join('\n'); kc.appendChild(el('pre', { class: 'yn-cihaz' }, m)); kc.appendChild(kopyaDugme(m)); if (paketTazele) paketTazele(); }, function (e) { ku.disabled = false; kc.textContent = hataMetni(e); }); });
    kk.appendChild(ad); kk.appendChild(pk); kk.appendChild(el('div', { class: 'dugmeler' }, ku)); kk.appendChild(kc);
    bakimKart(izg); izg.appendChild(kk); disaKart(izg); paketKart(izg); hazirKart(izg);
  }

  /* ---------- ekip (kurucu): yöneticiler ve anahtarlar ---------- */
  function tabloKap(t) { return el('div', { class: 'yn-tablo-kap' }, t); }
  function yoneticiTablosu(hedef, L) {
    hedef.textContent = '';
    var ikili = (L || []).some(function (y) { return y.ikinci_adim !== undefined; });
    var t = el('table', { class: 'yn-tablo' }, el('thead', null, el('tr', null, el('th', null, 'Ad'), el('th', null, 'Rol'), el('th', null, 'Eklenme'), el('th', null, 'Durum'), ikili ? el('th', null, 'İki adım') : null)));
    var b = el('tbody');
    (L || []).forEach(function (y) { b.appendChild(el('tr', null, el('td', { 'data-etiket': 'Ad' }, y.ad), el('td', { 'data-etiket': 'Rol' }, y.rol), el('td', { 'data-etiket': 'Eklenme' }, y.olusturma), el('td', { 'data-etiket': 'Durum' }, el('span', { class: 'yn-drm' + (y.iptal ? ' iptal' : ' etkin') }, y.iptal ? 'iptal' : 'etkin')), ikili ? el('td', { 'data-etiket': 'İki adım' }, y.ikinci_adim ? 'Açık' : 'Kapalı') : null)); });
    t.appendChild(b); hedef.appendChild(tabloKap(t));
    if (!(L || []).length) hedef.appendChild(el('p', { class: 'yn-bos' }, 'Henüz yönetici yok.'));
  }
  function ekip() {
    var k = $('ynEkip'); yukleniyor(k, 'Ekip', 'Panele girebilen kişiler ve anahtarları.');
    istek('islemler').then(function (j) {
      k.textContent = '';
      k.appendChild(baslik('Ekip', 'Panele girebilen kişiler ve anahtarları.'));
      var izg = el('div', { class: 'yn-g2 yn-g2-esit' }); k.appendChild(izg);
      var yk0 = el('section', { class: 'kart yn-cam' }); yk0.appendChild(el('h2', null, 'Yöneticiler'));
      var tab = el('div'); yoneticiTablosu(tab, j.yoneticiler); yk0.appendChild(tab); izg.appendChild(yk0);
      function tazele() { istek('islemler').then(function (x) { yoneticiTablosu(tab, x.yoneticiler); }, function () { /* yok say */ }); }
      var yk = el('section', { class: 'kart yn-cam' }); yk.appendChild(el('h2', null, 'Anahtar oluştur ya da kapat'));
      yk.appendChild(el('p', { class: 'yn-acik' }, 'Destek: yalnız mesajları görür ve cevaplar. İçerik: yalnız duyuru ve sınav tarihi. Kurucu: her şeyi görür. Anahtar yalnız bir kez gösterilir; kişiye güvenli yoldan ilet. Ayrılan kişinin anahtarını kapat.'));
      var ya = el('input', { class: 'girdi', type: 'text', maxlength: '40', placeholder: 'Ad (ör. ayse)', 'aria-label': 'Ad' });
      var yr = el('select', { class: 'girdi', 'aria-label': 'Rol' }, el('option', { value: 'destek' }, 'Destek'), el('option', { value: 'icerik' }, 'İçerik'), el('option', { value: 'kurucu' }, 'Kurucu'));
      var yc = el('p', { class: 'yn-durum', role: 'status' }), ye = el('button', { type: 'button', class: 'dugme ana' }, 'Anahtar oluştur'), yi = el('button', { type: 'button', class: 'dugme sade' }, 'Bu adın anahtarını kapat');
      ye.addEventListener('click', function () { var ad = ya.value.trim(); if (!ad) { yc.textContent = 'Önce adı yaz.'; return; } onayla(ad + ' için yeni anahtar', 'Bu ad zaten varsa eski anahtarı ve şifresi hemen geçersiz olur; kişi yeni anahtarla girip şifresini yeniden belirler. Anahtar yalnız bir kez gösterilecek.', 'Anahtarı oluştur', false).then(function (ok) { if (!ok) return; istek('yonetici', { islem: 'ekle', ad: ad, rol: yr.value }).then(function (j2) { yc.textContent = ad + ' için anahtar oluşturuldu.'; anahtarGoster(ad, j2.anahtar); tazele(); }, function (e) { yc.textContent = e && e.message === 'ad' ? 'Ad yalnız harf, rakam, - _ . içerebilir.' : hataMetni(e); }); }); });
      yi.addEventListener('click', function () { var ad = ya.value.trim(); if (!ad) { yc.textContent = 'Önce adı yaz.'; return; } onayla(ad + ' kapatılsın mı?', ad + ' adlı yöneticinin anahtarı ve şifresi kapatılır; panele bir daha giremez. Gerekirse sonra yeni anahtar verilebilir.', 'Kapat', true).then(function (ok) { if (!ok) return; istek('yonetici', { islem: 'iptal', ad: ad }).then(function () { yc.textContent = ad + ' kapatıldı.'; tazele(); }, function (e) { yc.textContent = e && e.message === 'kendini' ? 'Kendi anahtarını buradan kapatamazsın.' : hataMetni(e); }); }); });
      yk.appendChild(ya); yk.appendChild(yr); yk.appendChild(el('div', { class: 'dugmeler' }, ye, yi)); yk.appendChild(yc); izg.appendChild(yk);
      k.appendChild(yetkiKart());
    }, function (e) { hataGoster(k, e); });
  }

  /* ---------- gelir (YALNIZ kurucu; başka rolde bölüm, menü öğesi ve istek hiç oluşturulmaz) ----------
     VERİ SÖZLEŞMESİ (bu sözleşme tek yerde burada tanımlıdır):
       POST yonetim/gelir (gövde yok; diğer yönetim uçları gibi Bearer anahtarı, yalnız rol "kurucu", başkasına 403) →
       { aylar: [{ ay: 'YYYY-AA', tutar_kurus: 123450, abone_yeni: 12, iade_kurus: 0 }, …],   // yalnız geliri/olayı olan aylar yeterli; eksik ay 0 sayılır
         etkin_abone: 140,            // şu an geçerli abonelik sayısı
         yenileme_orani: 0.82,        // 0–1; yenilenmesi gerekenlerden yenilenen oranı (yoksa null)
         beklenen_30g: { adet: 9, tutar_kurus: 89100 },   // önümüzdeki 30 günde yenilenecek abonelikler
         kdv: 'dahil' | 'haric' }     // tutarların KDV durumu (etiket için)
     Tutarlar kuruş TAMSAYI olarak gelir ve öyle tutulur; yalnız gösterirken liraya çevrilir (tr-TR, 1.234,56 ₺).
     Uç 404 dönerse bölüm ve menü öğesi hiç gösterilmez. Hiçbir tutar uydurulmaz. */
  function gelirMenuKur() {
    if ($('ynGelir')) return;
    BOLUMLER.push('gelir');
    $('ynKayit').parentNode.appendChild(el('section', { id: 'ynGelir', class: 'yn-bolum', hidden: 'hidden' }));
    var b = el('button', { type: 'button', 'data-s': 'gelir', 'data-rol': 'kurucu', title: 'Gelir' }, ikon('para'), el('span', { class: 'yn-yazi' }, 'Gelir'));
    b.addEventListener('click', function () { sekme('gelir'); });
    b.hidden = true; document.querySelector('.yn-sekme').appendChild(b);
    /* Bölüm yalnız sunucu gerçekten yanıt veriyorsa görünür; uç yoksa (404) menü öğesi ve bölüm hiç gösterilmez. */
    istek('gelir').then(function () { b.hidden = false; }, function (e) {
      if (e && e.kod === 404) { var s = $('ynGelir'); if (s) s.remove(); b.remove(); var i = BOLUMLER.indexOf('gelir'); if (i >= 0) BOLUMLER.splice(i, 1); } else b.hidden = false;
    });
  }
  function kurusYaz(k) { return new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format((+k || 0) / 100) + ' ₺'; }
  function liraKisa(k) { return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round((+k || 0) / 100)) + ' ₺'; }
  function pozSayi(x) { x = +x; return isFinite(x) && x > 0 ? Math.round(x) : 0; }
  var AY_KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  function gelir() {
    if (!ben || ben.rol !== 'kurucu') return;
    var k = $('ynGelir'); yukleniyor(k, 'Gelir', 'Gelir tutarları.');
    istek('gelir').then(function (j) { if (aktif === 'gelir') gelirCiz(k, j || {}); }, function (e) {
      if (aktif !== 'gelir') return;
      if (e && e.kod === 404) gelirCiz(k, {}); else hataGoster(k, e);
    });
  }
  function gelirCiz(k, j) {
    var harita = {}; (Array.isArray(j.aylar) ? j.aylar : []).forEach(function (a) { if (a && /^\d{4}-\d{2}$/.test(a.ay)) harita[a.ay] = a; });
    var ay12 = [], d = new Date();
    for (var i = 11; i >= 0; i--) { var z = new Date(d.getFullYear(), d.getMonth() - i, 1), an = z.getFullYear() + '-' + iki(z.getMonth() + 1), a = harita[an] || {}; ay12.push({ an: an, z: z, tutar: pozSayi(a.tutar_kurus), yeni: pozSayi(a.abone_yeni), iade: pozSayi(a.iade_kurus) }); }
    var bu = ay12[11], top = 0, iadeTop = 0, yeniTop = 0;
    ay12.forEach(function (a) { top += a.tutar; iadeTop += a.iade; yeniTop += a.yeni; });
    var etkin = pozSayi(j.etkin_abone), oran = j.yenileme_orani == null ? null : Math.max(0, Math.min(1, +j.yenileme_orani || 0));
    var bk = j.beklenen_30g && typeof j.beklenen_30g === 'object' ? j.beklenen_30g : { adet: j.beklenen_30g }, bkAdet = pozSayi(bk.adet), bkTutar = pozSayi(bk.tutar_kurus);
    var bos = !top && !iadeTop && !yeniTop && !etkin && !bkAdet && !bkTutar;
    var ortalama = top && yeniTop ? Math.round(top / yeniTop) : 0;
    var kdv = j.kdv === 'dahil' ? 'KDV dahil' : j.kdv === 'haric' ? 'KDV hariç' : 'KDV dahil/hariç (sunucu bildirmedi)';
    k.textContent = '';
    var yen = el('button', { type: 'button', class: 'dugme ikinci' }, 'Yenile'); yen.addEventListener('click', gelir);
    k.appendChild(baslik('Gelir', 'Gelir tutarları · yalnız kurucu görür.', yen));
    k.appendChild(el('section', { class: 'kart yn-cam' }, el('h2', null, 'Bu bölüm ne için?'),
      el('p', { class: 'yn-gelir-not' }, 'Aylık tutar, abone ve yenileme sayıları.')));
    if (bos) k.appendChild(el('p', { class: 'yn-bos' }, 'Bu dönemde gelir kaydı yok.'));
    k.appendChild(el('div', { class: 'yn-g4 yn-gelir-kart' },
      bigKart('para', kurusYaz(bu.tutar), 'Bu ay gelir', AY_KISA[bu.z.getMonth()] + ' ' + bu.z.getFullYear()),
      bigKart('para', kurusYaz(top), 'Son 12 ay toplamı', 'Aylık ortalama: ' + kurusYaz(Math.round(top / 12))),
      bigKart('kisi', etkin, 'Etkin abone', 'Şu an geçerli abonelik'),
      bigKart('kisi', bu.yeni, 'Bu ay yeni abone', 'Son 12 ay: ' + yeniTop),
      bigKart('yenile', oran == null ? '%0' : '%' + Math.round(oran * 100), 'Yenileme oranı', oran == null ? 'Henüz yenilenen abonelik yok' : 'Yenilenmesi gerekenlerden yenilenen'),
      bigKart('iade', kurusYaz(bu.iade), 'İadeler (bu ay)', 'Son 12 ay: ' + kurusYaz(iadeTop)),
      bigKart('para', kurusYaz(ortalama), 'Abonelik başına ortalama', 'Son 12 ay geliri ÷ yeni abone'),
      bigKart('yenile', bkAdet, 'Beklenen yenilemeler', 'Önümüzdeki 30 gün · ' + kurusYaz(bkTutar))));
    /* grafik: son 12 ay; tablo karşılığı da var */
    var en = Math.max.apply(null, ay12.map(function (a) { return a.tutar; }).concat([0]));
    var sutunlar = el('div', { class: 'yn-grafik-sutunlar' }), ipucu = el('div', { class: 'yn-ipucu', hidden: 'hidden' });
    var alan = el('div', { class: 'yn-grafik2', role: 'img', 'aria-label': 'Son 12 ayın aylık geliri; ' + (top ? 'toplam ' + kurusYaz(top) + ', en yüksek ay ' + liraKisa(en) : 'henüz gelir yok') + '. Ayrıntı için aşağıdaki tabloya bakın.' });
    ay12.forEach(function (a, i) {
      var son = i === 11, c = el('div', { class: 'yn-sutun' + (son ? ' bugun' : '') + (a.tutar ? '' : ' bos'), tabindex: '0', 'aria-label': AY_KISA[a.z.getMonth()] + ' ' + a.z.getFullYear() + ': ' + kurusYaz(a.tutar) });
      var cubuk = el('i', { class: 'yn-sutun-cubuk' }); cubuk.style.height = (a.tutar && en ? Math.max(4, Math.round(a.tutar / en * 100)) : 2) + '%'; cubuk.style.animationDelay = (i * 30) + 'ms';
      c.appendChild(cubuk); c.appendChild(el('span', { class: 'yn-sutun-gun' }, (i % 3 === 2 || son) ? AY_KISA[a.z.getMonth()] + (a.z.getMonth() === 0 || i === 0 ? ' ' + String(a.z.getFullYear()).slice(2) : '') : ''));
      function goster() { ipucu.hidden = false; ipucu.textContent = AY_KISA[a.z.getMonth()] + ' ' + a.z.getFullYear() + ' · ' + kurusYaz(a.tutar); var r = c.getBoundingClientRect(), ar = alan.getBoundingClientRect(), w = ipucu.offsetWidth / 2 + 2; ipucu.style.left = Math.max(w, Math.min(ar.width - w, r.left - ar.left + r.width / 2)) + 'px'; }
      c.addEventListener('mouseenter', goster); c.addEventListener('focus', goster); c.addEventListener('mouseleave', function () { ipucu.hidden = true; }); c.addEventListener('blur', function () { ipucu.hidden = true; });
      sutunlar.appendChild(c);
    });
    alan.appendChild(el('div', { class: 'yn-grafik-y' }, el('span', null, liraKisa(en)), el('span', null, liraKisa(en / 2)), el('span', null, '0 ₺'))); alan.appendChild(sutunlar); alan.appendChild(ipucu);
    var tb = el('tbody'); ay12.slice().reverse().forEach(function (a) { tb.appendChild(el('tr', null, el('td', null, AY_KISA[a.z.getMonth()] + ' ' + a.z.getFullYear()), el('td', null, kurusYaz(a.tutar)), el('td', null, String(a.yeni)), el('td', null, kurusYaz(a.iade)))); });
    var tablo = el('table', { class: 'yn-tablo' }, el('thead', null, el('tr', null, el('th', null, 'Ay'), el('th', null, 'Gelir'), el('th', null, 'Yeni abone'), el('th', null, 'İade'))), tb);
    k.appendChild(el('h2', null, 'Aylık gelir · son 12 ay'));
    k.appendChild(el('div', { class: 'yn-grafik-kap yn-grafik-12' }, el('p', { class: 'yn-grafik-ozet' }, top ? 'Son 12 ay toplam ' + kurusYaz(top) + '.' : 'Son 12 ayda gelir yok.'), alan,
      el('details', { class: 'yn-gelir-tablo' }, el('summary', null, 'Tablo olarak göster'), tabloKap(tablo))));
    k.appendChild(el('p', { class: 'yn-acik' }, 'Tutarlar Türk lirasıdır (₺) ve ' + kdv + ' gösterilir. Tutarlar sunucuda kuruş (tamsayı) olarak tutulur.'));
  }

  /* ---------- işlem kaydı (kurucu) ----------
     Sunucu ucu: POST yonetim/islemler (gövde yok) → { islemler: [{ zaman: 'YYYY-MM-DD HH:MM', ad, islem }] (en yeni önce, şimdilik son 60), yoneticiler }.
     Sayfalama/süzgeç parametresi yok; bu yüzden süzgeç, arama, gruplama ve CSV istemcide, gelen kayıtlar üzerinde yapılır. Çizim parça parça (rAF) ve "Daha fazla yükle" ile. */
  var AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var GUNAD = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  var KTUR = [['giris', 'Giriş'], ['mesaj', 'Mesaj'], ['duyuru', 'Duyuru'], ['kod', 'Kod'], ['ekip', 'Ekip'], ['ayar', 'Ayar'], ['silme', 'Silme'], ['icerik', 'İçerik'], ['diger', 'Diğer']];
  var TURAD = {}; KTUR.forEach(function (t) { TURAD[t[0]] = t[1]; });
  var DURUM_FIIL = { okundu: 'okundu olarak işaretlendi', cevaplandi: 'cevaplandı olarak işaretlendi', yeni: 'yeni olarak işaretlendi (yeniden açıldı)' };
  var ROL_AD = { kurucu: 'kurucu', destek: 'destek' };
  /* TEK SÖZLÜK: sunucunun yazdığı ham işlem kodu → [desen, tür, cümle üreten işlev, dikkat rengi]. Yeni kod için yalnız buraya satır eklenir;
     tanınmayan kod geldiğinde ham hâli aynen gösterilir (tür "Diğer"). */
  var ISLEM_SOZLUGU = [
    [/^sifreyle giris$/, 'giris', function () { return 'Şifreyle giriş yaptı'; }, ''],
    [/^(\d+) yanlis sifre: hesap (\d+) dk kilitlendi$/, 'giris', function (m) { return m[1] + ' yanlış şifre girildi; hesap ' + m[2] + ' dakika kilitlendi'; }, 'sari'],
    [/^sifre belirledi$/, 'ayar', function () { return 'Şifresini belirledi'; }, ''],
    [/^sifre degistirdi$/, 'ayar', function () { return 'Şifresini değiştirdi'; }, ''],
    [/^mesaj (\d+) -> (\S+)$/, 'mesaj', function (m) { return 'Mesaj #' + m[1] + ' ' + (DURUM_FIIL[m[2]] || m[2] + ' durumuna alındı'); }, ''],
    [/^mesaj (\d+) silindi$/, 'silme', function (m) { return 'Mesaj #' + m[1] + ' silindi'; }, 'kirmizi'],
    [/^duyuru kaldirildi$/, 'duyuru', function () { return 'Duyuruyu kaldırdı'; }, ''],
    [/^duyuru yayinlandi: ([\s\S]*)$/, 'duyuru', function (m) { return 'Duyuru yayınladı: “' + m[1] + '”'; }, ''],
    [/^kod-uret (\d+) ([\s\S]*)$/, 'kod', function (m) { return m[1] + ' ücretsiz kod üretti (paket: ' + m[2] + ')'; }, ''],
    [/^yonetici ekledi: (\S+) \((\S+)\)$/, 'ekip', function (m) { return m[1] + ' adlı yöneticiyi ekledi (rol: ' + (ROL_AD[m[2]] || m[2]) + ')'; }, 'sari'],
    [/^yonetici iptal: (\S+)$/, 'ekip', function (m) { return m[1] + ' adlı yöneticinin anahtarını ve şifresini kapattı'; }, 'sari'],
    [/^yonetici-ekle (\S+) (\S+)$/, 'ekip', function (m) { return 'Sunucudan yönetici eklendi: ' + m[1] + ' (rol: ' + (ROL_AD[m[2]] || m[2]) + ')'; }, 'sari'],
    [/^yonetici-iptal (\S+)$/, 'ekip', function (m) { return 'Sunucudan yönetici kapatıldı: ' + m[1]; }, 'sari'],
    [/^yedek kodla giris$/, 'giris', function () { return 'Yedek kodla giriş yaptı'; }, 'sari'],
    [/^iki adimla giris$/, 'giris', function () { return 'İki adımlı doğrulamayla giriş yaptı'; }, ''],
    [/^(\d+) yanlis kod: hesap (\d+) dk kilitlendi$/, 'giris', function (m) { return m[1] + ' yanlış doğrulama kodu girildi; hesap ' + m[2] + ' dakika kilitlendi'; }, 'sari'],
    [/^2fa acildi$/, 'ayar', function () { return 'İki adımlı doğrulamayı açtı'; }, ''],
    [/^2fa kapatildi$/, 'ayar', function () { return 'İki adımlı doğrulamayı kapattı'; }, 'sari'],
    [/^2fa sifirlandi: (\S+)$/, 'ekip', function (m) { return 'Sunucudan iki adım sıfırlandı: ' + m[1]; }, 'sari'],
    [/^oturum kapatildi: (\S+)$/, 'ayar', function () { return 'Bir oturumu kapattı'; }, ''],
    [/^tum cihazlardan cikis$/, 'ayar', function () { return 'Tüm cihazlardan çıkış yaptı'; }, ''],
    [/^bakim (acildi|kapandi)$/, 'ayar', function (m) { return m[1] === 'acildi' ? 'Bakım ekranını açtı' : 'Bakım ekranını kapattı'; }, 'sari'],
    [/^hazir cevap (kaydedildi|silindi): ([\s\S]*)$/, 'ayar', function (m) { return 'Hazır cevap ' + (m[1] === 'silindi' ? 'sildi' : 'kaydetti') + ': ' + m[2]; }, ''],
    [/^kod-iptal (\d+) ([\s\S]*)$/, 'kod', function (m) { return m[2] + ' paketinde ' + m[1] + ' kodu iptal etti'; }, 'sari'],
    [/^tarih duzeltme: (\S+) (\S+) -> (\S+)$/, 'icerik', function (m) { return 'Sınav tarihi düzeltmesi: ' + m[1] + ' · ' + m[2] + ' → ' + m[3]; }, 'sari'],
    [/^tarih geri alindi: (\d+)$/, 'icerik', function (m) { return 'Sınav tarihi düzeltmesini geri aldı (#' + m[1] + ')'; }, ''],
    [/^disa aktarma: (\S+)$/, 'ayar', function (m) { return 'Verileri dışa aktardı: ' + m[1]; }, ''],
    [/^pano (acildi|kapatildi)$/, 'icerik', function (m) { return m[1] === 'acildi' ? 'Soru panosunu açtı' : 'Soru panosunu kapattı'; }, 'sari'],
    [/^pano: gonderi #(\d+) (onaylandi|reddedildi|silindi)$/, 'icerik', function (m) { return 'Pano gönderisi #' + m[1] + (m[2] === 'onaylandi' ? ' yayınlandı' : m[2] === 'reddedildi' ? ' reddedildi' : ' silindi'); }, ''],
    [/^pano suzgec kelime (eklendi|cikarildi) \((red|suphe)\)$/, 'icerik', function (m) { return 'Pano süzgecine (' + (m[2] === 'red' ? 'kesin red' : 'şüpheli') + ') kelime ' + (m[1] === 'eklendi' ? 'ekledi' : 'çıkardı'); }, ''],
    [/^uyari cihazi eklendi: ([\s\S]*)$/, 'ayar', function (m) { return 'Uyarı alacak cihaz ekledi: ' + m[1]; }, ''],
    [/^uyari cihazi kaldirildi$/, 'ayar', function () { return 'Uyarı alan bir cihazı kaldırdı'; }, '']
  ];
  var ks = { kisi: '', tur: '', aralik: '', bas: '', bit: '', ara: '' };   /* süzgeç durumu (sekmeler arasında korunur; adres çubuğunda #kayit?… olarak yazılır) */
  function katla(t) { return String(t).toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/i̇/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u'); }
  function gunAnahtar(d) { return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate()); }
  function gunGeri(n) { var d = new Date(); return gunAnahtar(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n)); }
  function kayitCoz(r) {
    var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(r && r.zaman || ''), ham = String(r && r.islem != null ? r.islem : ''), ad = String(r && r.ad != null ? r.ad : '');
    var tur = 'diger', metin = ham, dik = '';
    for (var i = 0; i < ISLEM_SOZLUGU.length; i++) { var e = ISLEM_SOZLUGU[i][0].exec(ham); if (e) { tur = ISLEM_SOZLUGU[i][1]; metin = ISLEM_SOZLUGU[i][2](e); dik = ISLEM_SOZLUGU[i][3]; break; } }
    return { ip: r && r.ip_ozet || '', oturum: r && r.oturum_kisa || '', t: m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null, gun: m ? m[1] + '-' + m[2] + '-' + m[3] : '', saat: m ? m[4] + ':' + m[5] : '', zaman: String(r && r.zaman || ''), ad: ad, ham: ham, tur: tur, metin: metin, dik: dik, ara: katla(ad + ' ' + metin + ' ' + ham) };
  }
  function gunBaslik(gun) {
    if (!gun) return 'Tarihsiz';
    var p = gun.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]), ad = +p[2] + ' ' + AYLAR[+p[1] - 1] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + p[0] : '');
    return gun === gunGeri(0) ? 'Bugün · ' + ad : gun === gunGeri(1) ? 'Dün · ' + ad : ad + ' · ' + GUNAD[d.getDay()];
  }
  function tamZaman(r) { if (!r.t) return r.zaman || '—'; return GUNAD[r.t.getDay()] + ', ' + r.t.getDate() + ' ' + AYLAR[r.t.getMonth()] + ' ' + r.t.getFullYear() + ' · ' + r.saat; }
  function aralikSinir() {
    if (ks.aralik === 'bugun') return [gunGeri(0), gunGeri(0)];
    if (ks.aralik === '7') return [gunGeri(6), gunGeri(0)];
    if (ks.aralik === '30') return [gunGeri(29), gunGeri(0)];
    if (ks.aralik === 'ozel') return [ks.bas || '', ks.bit || ''];
    return ['', ''];
  }
  function suzgeUyar(r, sn, q) {
    if (ks.kisi && r.ad !== ks.kisi) return false;
    if (ks.tur && r.tur !== ks.tur) return false;
    if (sn[0] && (!r.gun || r.gun < sn[0])) return false;
    if (sn[1] && (!r.gun || r.gun > sn[1])) return false;
    if (q && r.ara.indexOf(q) < 0) return false;
    return true;
  }
  function hashOku() {
    var h = location.hash || ''; if (h.indexOf('#kayit') !== 0) return false;
    var q = new URLSearchParams(h.indexOf('?') > 0 ? h.slice(h.indexOf('?') + 1) : '');
    var a = q.get('aralik') || ''; if (['bugun', '7', '30', 'ozel'].indexOf(a) < 0) a = '';
    var d = /^\d{4}-\d{2}-\d{2}$/;
    ks = { kisi: (q.get('kisi') || '').slice(0, 40), tur: TURAD[q.get('tur')] ? q.get('tur') : '', aralik: a, bas: d.test(q.get('bas') || '') ? q.get('bas') : '', bit: d.test(q.get('bit') || '') ? q.get('bit') : '', ara: (q.get('ara') || '').slice(0, 80) };
    if ((ks.bas || ks.bit) && !a) ks.aralik = 'ozel';
    return true;
  }
  function hashYaz() {
    if (aktif !== 'kayit') return;
    var q = new URLSearchParams(); ['kisi', 'tur', 'aralik', 'bas', 'bit', 'ara'].forEach(function (a) { if (ks[a]) q.set(a, ks[a]); });
    if (ks.aralik !== 'ozel') { q.delete('bas'); q.delete('bit'); }
    var s = q.toString();
    try { history.replaceState(null, '', location.pathname + location.search + '#kayit' + (s ? '?' + s : '')); } catch (e) { /* yok say */ }
  }
  function kayit() {
    var k = $('ynKayit'); yukleniyor(k, 'İşlem kaydı', 'Panelde yapılan her değişiklik burada görünür.');
    istek('islemler', sunucuGovde(1)).then(function (j) { if (aktif !== 'kayit') return; kayitKur(k, j); }, function (e) { hataGoster(k, e); });
  }
  /* Sunucu süzgeci (kişi, tür, tarih aralığı, sayfa): yanıtta sayfa_boyu varsa sunucu süzer ve 50'şerli verir; yoksa (eski sunucu) son 60 kayıt istemcide süzülür. */
  function sunucuGovde(n) { var sn = aralikSinir(), g = { sayfa: n || 1 }; if (ks.kisi) g.ad = ks.kisi; if (ks.tur) g.tur = ks.tur; if (sn[0]) g.bas = sn[0]; if (sn[1]) g.bit = sn[1]; return g; }
  function kayitKur(k, ilk) {
    var sunucu = ilk.sayfa_boyu != null, tum = (ilk.islemler || []).map(kayitCoz), sonraki = !!ilk.sonraki, toplamS = ilk.toplam, sayfaNo = 1, sonImza = JSON.stringify(sunucuGovde(1));
    var SAYFA = 50, gor = [], gosterilen = 0, jeton = 0, gunSay = {}, ayrNo = 0, arama = 0, acikGun = {}, gunler = [];
    tum.sort(function (a, b) { return (b.t ? b.t.getTime() : 0) - (a.t ? a.t.getTime() : 0); });
    var bugun = gunGeri(0), yedi = gunGeri(6), sonGiris = null, silme7 = 0, bugunSay = 0;
    tum.forEach(function (r) { if (r.gun === bugun) bugunSay++; if (!sonGiris && /^sifreyle giris/.test(r.ham)) sonGiris = r; if (r.tur === 'silme' && r.gun >= yedi) silme7++; });
    var sonGirisYazi = sonGiris ? (sonGiris.gun === bugun ? 'Bugün ' : sonGiris.gun === gunGeri(1) ? 'Dün ' : sonGiris.t ? sonGiris.t.getDate() + ' ' + AYLAR[sonGiris.t.getMonth()] + ' ' : '') + sonGiris.saat : '—';
    var kisiler = []; tum.forEach(function (r) { if (r.ad && kisiler.indexOf(r.ad) < 0) kisiler.push(r.ad); }); (ilk.yoneticiler || []).forEach(function (y) { if (y.ad && kisiler.indexOf(y.ad) < 0) kisiler.push(y.ad); }); kisiler.sort();

    var yen = el('button', { type: 'button', class: 'dugme ikinci' }, 'Yenile'); yen.addEventListener('click', kayit);
    var csv = el('button', { type: 'button', class: 'dugme ikinci' }, 'CSV indir'); csv.addEventListener('click', csvIndir);
    k.textContent = '';
    k.appendChild(baslik('İşlem kaydı', 'Panelde yapılan her değişiklik burada görünür.', el('div', { class: 'dugmeler' }, yen, csv)));
    var sg = sayi(sonGirisYazi, 'Son giriş' + (sonGiris ? ' · ' + sonGiris.ad : '')); sg.classList.add('yn-say-metin');
    k.appendChild(el('div', { class: 'yn-kartlar yn-kayit-ozet' }, sayi(bugunSay, 'Bugün yapılan işlem'), sg, sayi(silme7, 'Son 7 günde silme')));

    /* süzgeçler */
    var ara = el('input', { class: 'girdi', type: 'search', id: 'ynKsAra', maxlength: '80', autocomplete: 'off', placeholder: 'Ara: kişi, işlem, mesaj no…', 'aria-label': 'İşlem kaydında ara' });
    var kisi = el('select', { class: 'girdi', id: 'ynKsKisi', 'aria-label': 'Kişi' }, el('option', { value: '' }, 'Tüm kişiler'), kisiler.map(function (a) { return el('option', { value: a }, a); }));
    var tur = el('select', { class: 'girdi', id: 'ynKsTur', 'aria-label': 'İşlem türü' }, el('option', { value: '' }, 'Tüm türler'), KTUR.map(function (t) { return el('option', { value: t[0] }, t[1]); }));
    var bas = el('input', { class: 'girdi', type: 'date', id: 'ynKsBas', 'aria-label': 'Başlangıç tarihi' }), bit = el('input', { class: 'girdi', type: 'date', id: 'ynKsBit', 'aria-label': 'Bitiş tarihi' });
    var ozel = el('div', { class: 'yn-ks-ozel', hidden: 'hidden' }, el('label', { class: 'yn-acik', for: 'ynKsBas' }, 'Başlangıç'), bas, el('label', { class: 'yn-acik', for: 'ynKsBit' }, 'Bitiş'), bit);
    var ARALIK = [['', 'Tümü'], ['bugun', 'Bugün'], ['7', '7 gün'], ['30', '30 gün'], ['ozel', 'Özel']];
    var cipler = el('div', { class: 'yn-arac', role: 'group', 'aria-label': 'Tarih aralığı' });
    var cipD = ARALIK.map(function (a) { var c = cip(a[1], false, function () { ks.aralik = a[0]; uygula(); }); cipler.appendChild(c); return c; });
    var temizle = el('button', { type: 'button', class: 'dugme sade' }, 'Süzgeçleri temizle'); temizle.addEventListener('click', function () { ks = { kisi: '', tur: '', aralik: '', bas: '', bit: '', ara: '' }; acikGun = {}; uygula(); });
    k.appendChild(el('div', { class: 'yn-suz yn-cam kart' }, el('div', { class: 'yn-suz-sira' }, ara, kisi, tur, temizle), cipler, ozel));
    var durum = el('p', { class: 'yn-acik yn-ks-durum', role: 'status', 'aria-live': 'polite' });
    var not = el('p', { class: 'yn-acik' }, sunucu ? 'Süzgeçler sunucuda uygulanır; kayıtlar 50’şerli yüklenir. Arama, yüklenmiş kayıtlar içinde yapılır.' : 'Liste, sunucunun verdiği son ' + tum.length + ' işlemi içerir.');
    var liste = el('div', { class: 'yn-ks-liste' }), daha = el('button', { type: 'button', class: 'dugme ikinci yn-ks-daha', hidden: 'hidden' }, 'Daha fazla yükle');
    var bos = el('div', { class: 'yn-bos', hidden: 'hidden' }, el('p', null, 'Süzgece uyan işlem yok.'));
    var tumDugme = el('button', { type: 'button', class: 'dugme sade yn-ks-tum', hidden: 'hidden' }, 'Tümünü aç');
    tumDugme.addEventListener('click', function () { var ac_ = tumDugme.getAttribute('data-eylem') === 'ac'; gunler.forEach(function (d) { gunDegistir(d, ac_, true); }); tumDugmeGuncelle(); });
    k.appendChild(el('div', { class: 'yn-ks-durumsira' }, durum, tumDugme));
    k.appendChild(liste); k.appendChild(bos); k.appendChild(el('div', { class: 'dugmeler yn-ks-altsira' }, daha)); k.appendChild(not);
    daha.addEventListener('click', function () {
      if (gosterilen < gor.length) { var b = gosterilen; gosterilen = Math.min(gor.length, gosterilen + SAYFA); ciz(b, gosterilen, jeton); durumYaz2(); return; }
      if (sunucu && sonraki) {
        daha.disabled = true; sayfaNo++;
        istek('islemler', sunucuGovde(sayfaNo)).then(function (r) { daha.disabled = false; tum = tum.concat((r.islemler || []).map(kayitCoz)); sonraki = !!r.sonraki; toplamS = r.toplam; yerel(gosterilen + SAYFA); }, function (e) { daha.disabled = false; sayfaNo--; durum.textContent = hataMetni(e); });
      }
    });

    function formuDoldur() {
      ara.value = ks.ara; kisi.value = ks.kisi; tur.value = ks.tur; bas.value = ks.bas; bit.value = ks.bit;
      if (ks.kisi && kisiler.indexOf(ks.kisi) < 0) { kisi.appendChild(el('option', { value: ks.kisi }, ks.kisi)); kisi.value = ks.kisi; }
      ozel.hidden = ks.aralik !== 'ozel';
      cipD.forEach(function (c, i) { c.setAttribute('aria-pressed', ARALIK[i][0] === ks.aralik ? 'true' : 'false'); });
      temizle.hidden = !(ks.kisi || ks.tur || ks.aralik || ks.ara);
    }
    function durumYaz2() {
      if (sunucu) {
        durum.textContent = (toplamS == null ? tum.length : toplamS) + ' işlem süzgece uyuyor' + (ks.ara ? '; aramaya uyan ' + gor.length + ' tanesi yüklü' : '') + '; ' + Math.min(gosterilen, gor.length) + ' tanesi gösteriliyor.';
        var kal2 = gor.length - gosterilen; daha.hidden = kal2 <= 0 && !sonraki; daha.textContent = kal2 > 0 ? 'Daha fazla yükle (' + kal2 + ' kalan)' : 'Daha fazla yükle';
        return;
      }
      durum.textContent = gor.length === tum.length ? tum.length + ' işlemin ' + Math.min(gosterilen, gor.length) + '’i gösteriliyor.' : tum.length + ' işlemden ' + gor.length + ' tanesi süzgece uyuyor; ' + Math.min(gosterilen, gor.length) + ' tanesi gösteriliyor.';
      var kalan = gor.length - gosterilen; daha.hidden = kalan <= 0; daha.textContent = 'Daha fazla yükle (' + kalan + ' kalan)';
    }
    function uygula() {
      if (sunucu) {
        var yg = sunucuGovde(1), imza = JSON.stringify(yg);
        if (imza !== sonImza) {
          var j0 = ++jeton; durum.textContent = 'Yükleniyor…'; formuDoldur(); hashYaz();
          istek('islemler', yg).then(function (r) { if (j0 !== jeton || aktif !== 'kayit') return; sonImza = imza; tum = (r.islemler || []).map(kayitCoz); sonraki = !!r.sonraki; toplamS = r.toplam; sayfaNo = 1; yerel(); }, function (e) { if (j0 === jeton) durum.textContent = hataMetni(e); });
          return;
        }
      }
      yerel();
    }
    function yerel(kadar) {
      var sn = aralikSinir(), q = katla(ks.ara.trim());
      gor = tum.filter(function (r) { return suzgeUyar(r, sn, q); });
      gunSay = {}; gor.forEach(function (r) { gunSay[r.gun] = (gunSay[r.gun] || 0) + 1; });
      jeton++; liste.textContent = ''; gosterilen = Math.min(gor.length, kadar || SAYFA);
      bos.hidden = gor.length > 0; formuDoldur(); durumYaz2(); hashYaz();
      gunleriCiz();
    }
    /* Gün grupları: yalnız başlıklar hemen çizilir; bir günün satırları o gün ilk açıldığında çizilir (binlerce kayıtta hızlı kalır).
       Bugün açık, önceki günler kapalı; aramada eşleşen günler kendiliğinden açık; elle açılıp kapatılan gün durumunu korur. */
    function gunAcikMi(g) { if (acikGun[g] !== undefined) return acikGun[g]; return ks.ara.trim() ? true : g === bugun; }
    function gunleriCiz() {
      var gorunen = gor.slice(0, gosterilen), sira = [], harita = {};
      gorunen.forEach(function (r) { if (!harita[r.gun]) { harita[r.gun] = []; sira.push(r.gun); } });
      gor.forEach(function (r) { if (harita[r.gun]) harita[r.gun].push(r); });
      gunler = [];
      sira.forEach(function (g, i) { var G = gunOge(g, harita[g], i); gunler.push(G); liste.appendChild(G.kok); });
      tumDugmeGuncelle();
    }
    function kritikMi(r) { return r.tur === 'silme' || r.tur === 'ekip' || /^(2fa (acildi|kapatildi)|bakim |\d+ yanlis )/.test(r.ham); }
    function gunOzet(L) {
      var s = {}, sira = [], kritik = [];
      L.forEach(function (r) { if (!s[r.tur]) { s[r.tur] = 0; sira.push(r.tur); } s[r.tur]++; if (kritikMi(r)) kritik.push(r); });
      sira.sort(function (a, b) { return s[b] - s[a]; });
      var yazi = sira.slice(0, 3).map(function (t) { return s[t] + ' ' + String(TURAD[t]).toLocaleLowerCase('tr'); }).join(' · ') + (sira.length > 3 ? ' · +' + (sira.length - 3) : '');
      return { yazi: yazi, kritik: kritik };
    }
    function gunOge(g, L, i) {
      var oz = gunOzet(L), id = 'ynKsG' + (++ayrNo);
      var kritikEt = null;
      if (oz.kritik.length) {
        var tl = []; oz.kritik.forEach(function (r) { var t = r.tur === 'silme' ? 'silme' : r.tur === 'ekip' ? 'ekip değişikliği' : /yanlis/.test(r.ham) ? 'başarısız giriş' : /^bakim/.test(r.ham) ? 'bakım ekranı' : 'iki adımlı doğrulama'; if (tl.indexOf(t) < 0) tl.push(t); });
        kritikEt = el('span', { class: 'yn-ks-kritik', title: 'Dikkat gerektiren: ' + tl.join(', ') }, el('i', { 'aria-hidden': 'true' }), oz.kritik.length + ' önemli işlem');
      }
      var kap = el('div', { class: 'yn-ks-kap', id: id }), ic = el('div', { class: 'yn-ks-ic' }); kap.appendChild(ic);
      var d = { gun: g, kayitlar: L, kap: kap, ic: ic, dolu: false };
      var b = el('button', { type: 'button', class: 'yn-ks-gunbtn', 'aria-controls': id, 'aria-expanded': 'false' },
        el('span', { class: 'yn-ks-ok', 'aria-hidden': 'true' }),
        el('span', { class: 'yn-ks-gunad' }, gunBaslik(g)),
        el('span', { class: 'yn-ks-sayi' }, gunSay[g] + ' işlem'),
        el('span', { class: 'yn-ks-ozet' }, oz.yazi), kritikEt);
      d.btn = b; d.kok = el('section', { class: 'yn-ks-grup' }, el('h3', { class: 'yn-ks-gun' }, b), kap);
      b.addEventListener('click', function () { gunDegistir(d, kap.classList.contains('acik') ? false : true, true); });
      gunDegistir(d, gunAcikMi(g), false);
      return d;
    }
    function gunDegistir(d, ac_, elle) {
      if (elle) acikGun[d.gun] = ac_;
      if (ac_ && !d.dolu) { d.dolu = true; satirlariCiz(d); }
      d.kap.classList.toggle('hizli', d.kayitlar.length > 60);
      d.kap.classList.toggle('acik', ac_); d.btn.setAttribute('aria-expanded', ac_ ? 'true' : 'false');
      if (elle) tumDugmeGuncelle();
    }
    function satirlariCiz(d) {
      var ul = el('ul', { class: 'yn-ks-ul' }), j = jeton, i = 0, L = d.kayitlar;
      d.ic.appendChild(ul);
      (function parca() {
        if (j !== jeton) return;
        var son = Math.min(i + 40, L.length);
        for (; i < son; i++) ul.appendChild(satir(L[i]));
        if (i < L.length) requestAnimationFrame(parca);
      })();
    }
    function tumDugmeGuncelle() {
      var kapali = gunler.filter(function (d) { return !d.kap.classList.contains('acik'); }).length;
      tumDugme.hidden = gunler.length < 2; tumDugme.textContent = kapali ? 'Tümünü aç' : 'Tümünü kapat'; tumDugme.setAttribute('data-eylem', kapali ? 'ac' : 'kapat');
    }
    function vurgula(metin, q) {   /* arama sözcüğünü işaretler (Türkçe harf katlamasıyla; konum eşlemesi karakter karakter) */
      metin = String(metin == null ? '' : metin); if (!q) return document.createTextNode(metin);
      var kat = '', hrt = [], c, f, k2;
      for (c = 0; c < metin.length; c++) { f = katla(metin.charAt(c)); for (k2 = 0; k2 < f.length; k2++) hrt.push(c); kat += f; }
      var fr = document.createDocumentFragment(), son = 0, i = kat.indexOf(q);
      if (i < 0) return document.createTextNode(metin);
      while (i >= 0) {
        var a0 = hrt[i], b0 = hrt[i + q.length - 1] + 1;
        if (a0 >= son) { if (a0 > son) fr.appendChild(document.createTextNode(metin.slice(son, a0))); fr.appendChild(el('mark', { class: 'yn-isaret' }, metin.slice(a0, b0))); son = b0; }
        i = kat.indexOf(q, i + q.length);
      }
      if (son < metin.length) fr.appendChild(document.createTextNode(metin.slice(son)));
      return fr;
    }
    function satir(r) {
      var no = ++ayrNo, ayr = el('div', { class: 'yn-ks-ayr', id: 'ynKsA' + no, hidden: 'hidden' }), q = katla(ks.ara.trim());
      var kim = el('span', { class: 'yn-ks-kim' }), metin = el('span', { class: 'yn-ks-metin' });
      kim.appendChild(vurgula(r.ad || '—', q)); metin.appendChild(vurgula(r.metin, q));
      var b = el('button', { type: 'button', class: 'yn-ks' + (r.dik ? ' dik-' + r.dik : ''), 'aria-expanded': 'false', 'aria-controls': 'ynKsA' + no },
        el('span', { class: 'yn-ks-saat' }, r.saat || '—'), kim, el('span', { class: 'yn-et et-' + r.tur }, TURAD[r.tur]), metin);
      b.addEventListener('click', function () {
        var ac_ = ayr.hidden;
        if (ac_ && !ayr.firstChild) ayr.appendChild(el('dl', { class: 'yn-ks-dl' },
          el('div', null, el('dt', null, 'Zaman'), el('dd', null, tamZaman(r))), el('div', null, el('dt', null, 'Kim'), el('dd', null, r.ad || '—')),
          el('div', null, el('dt', null, 'İşlem'), el('dd', null, r.metin)), el('div', null, el('dt', null, 'Tür'), el('dd', null, TURAD[r.tur])),
          el('div', null, el('dt', null, 'Ham kayıt'), el('dd', null, el('code', { class: 'yn-ks-ham' }, r.ham))),
          r.ip ? el('div', null, el('dt', null, 'IP özeti'), el('dd', null, r.ip)) : null, r.oturum ? el('div', null, el('dt', null, 'Oturum'), el('dd', null, r.oturum)) : null));
        ayr.hidden = !ac_; b.setAttribute('aria-expanded', ac_ ? 'true' : 'false');
      });
      return el('li', { class: 'yn-ks-oge' }, b, ayr);
    }
    function csvIndir() {
      if (sunucu && sonraki) {   /* kalan sayfalar yüklenir (en çok 40 sayfa = 2000 kayıt), sonra dosya yazılır */
        csv.disabled = true; durum.textContent = 'Kayıtların tamamı yükleniyor…';
        (function dongu() {
          if (!sonraki || sayfaNo >= 40) { csv.disabled = false; yerel(gosterilen); csvYaz(); return; }
          sayfaNo++; istek('islemler', sunucuGovde(sayfaNo)).then(function (r) { tum = tum.concat((r.islemler || []).map(kayitCoz)); sonraki = !!r.sonraki; toplamS = r.toplam; dongu(); }, function (e) { csv.disabled = false; durum.textContent = hataMetni(e); });
        })();
        return;
      }
      csvYaz();
    }
    function csvYaz() {   /* görünen süzgece uyan TÜM kayıtlar; noktalı virgül (Türkçe Excel) + UTF-8 BOM */
      function h(v) { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
      var s = [['Tarih', 'Saat', 'Kim', 'Tür', 'İşlem', 'Ham kayıt'].map(h).join(';')];
      gor.forEach(function (r) { s.push([r.gun, r.saat, h(r.ad), h(TURAD[r.tur]), h(r.metin), h(r.ham)].join(';')); });
      var url = URL.createObjectURL(new Blob(['﻿' + s.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
      var d = new Date(), a = el('a', { href: url, download: 'islem-kaydi-' + d.getFullYear() + iki(d.getMonth() + 1) + iki(d.getDate()) + '.csv', hidden: 'hidden' });
      document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      durum.textContent = 'CSV hazırlandı: ' + gor.length + ' satır.';
    }
    ara.addEventListener('input', function () { clearTimeout(arama); arama = setTimeout(function () { if (ks.ara !== ara.value) acikGun = {}; ks.ara = ara.value; uygula(); }, 160); });
    kisi.addEventListener('change', function () { ks.kisi = kisi.value; uygula(); });
    tur.addEventListener('change', function () { ks.tur = tur.value; uygula(); });
    bas.addEventListener('change', function () { ks.bas = bas.value; uygula(); });
    bit.addEventListener('change', function () { ks.bit = bit.value; uygula(); });
    window.__ynKayitUygula = function () { if (aktif === 'kayit' && hashOku()) uygula(); };   /* geri/ileri düğmesi için */
    uygula();
  }
  window.addEventListener('hashchange', function () { if (window.__ynKayitUygula) window.__ynKayitUygula(); });

  /* ---------- panel ekleri (14.12): güvenlik, içerik, bakım, hazır cevap, kod paketleri, dışa aktarma, sağlık ----------
     Her ek bir sunucu ucuna dayanır; uç 404 (ya da bu rol için 403) dönerse ilgili kart/menü hiç görünmez, uydurma veri çizilmez. */
  function buyuk(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function utcTarih(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/.exec(iso || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])) : null; }
  function yerelYaz(iso) { var d = utcTarih(iso); return d ? iki(d.getDate()) + '.' + iki(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + iki(d.getHours()) + ':' + iki(d.getMinutes()) : '—'; }
  function sureYaz(dk) { dk = Math.round(+dk); if (!isFinite(dk)) return '—'; return dk < 60 ? dk + ' dk' : dk < 1440 ? Math.floor(dk / 60) + ' sa ' + (dk % 60) + ' dk' : Math.floor(dk / 1440) + ' gün ' + Math.floor((dk % 1440) / 60) + ' sa'; }
  function ekKart(ad, acik) { var k = el('section', { class: 'kart yn-cam' }, el('h2', null, ad)); if (acik) k.appendChild(el('p', { class: 'yn-acik' }, acik)); return k; }
  function kartKaldir(k) { if (k.parentNode) k.parentNode.removeChild(k); }
  function ekYukle(kart, yol, govde, ciz) {
    kart.hidden = true;
    return istek(yol, govde || {}).then(function (j) { kart.hidden = false; ciz(j); }, function (e) {
      if (e && (e.kod === 404 || e.kod === 403)) { kartKaldir(kart); return; }
      kart.hidden = false; kart.appendChild(el('p', { class: 'yn-bos' }, hataMetni(e)));
    });
  }
  function alanSatiri(id, etiket, girdi) { girdi.id = id; return el('div', { class: 'yn-alan' }, el('label', { class: 'alan-etiket', for: id }, etiket), girdi); }
  function tabloYap(basliklar, satirlar, bosYazi, matris) {
    if (!satirlar.length) return el('p', { class: 'yn-bos' }, bosYazi || 'Kayıt yok.');
    var gb = el('tbody'); satirlar.forEach(function (r) { gb.appendChild(el('tr', null, r.map(function (h, i) { return el('td', { 'data-etiket': basliklar[i] || '' }, h); }))); });
    return tabloKap(el('table', { class: matris ? 'yn-tablo' : 'yn-tablo yn-genis' }, el('thead', null, el('tr', null, basliklar.map(function (b) { return el('th', { scope: 'col' }, b); }))), gb));
  }
  function csvIndirMetin(dosya, csv) {
    var url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    var a = el('a', { href: url, download: dosya, hidden: 'hidden' }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  /* parola isteyen küçük pencere (iki adımı kapatmak için); parola yalnız bu istekte gider */
  function sifreSor(baslikYazi, metin, evetAd) {
    return new Promise(function (coz) {
      var d = el('dialog', { class: 'yn-pencere', 'aria-labelledby': 'ynSifreSorB' });
      var girdi = el('input', { class: 'girdi', type: 'password', autocomplete: 'current-password', maxlength: '72', 'aria-label': 'Şifren' });
      var durum = el('p', { class: 'yn-durum', role: 'status' });
      var evet = el('button', { type: 'button', class: 'dugme tehlike' }, evetAd || 'Tamam'), hayir = el('button', { type: 'button', class: 'dugme sade' }, 'Vazgeç');
      d.appendChild(el('h2', { id: 'ynSifreSorB' }, baslikYazi)); d.appendChild(el('p', null, metin)); d.appendChild(girdi); d.appendChild(durum); d.appendChild(el('div', { class: 'dugmeler' }, evet, hayir));
      function bit(v) { try { d.close(); } catch (e) { /* yok say */ } d.remove(); coz(v); }
      evet.addEventListener('click', function () { if (!girdi.value) { durum.textContent = 'Şifreni yaz.'; return; } bit(girdi.value); });
      hayir.addEventListener('click', function () { bit(null); });
      girdi.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); evet.click(); } });
      d.addEventListener('cancel', function (e) { e.preventDefault(); bit(null); });
      document.body.appendChild(d); d.showModal(); girdi.focus();
    });
  }
  /* yedek kodlar: yalnız bir kez gösterilir; kaydedildiği onaylanmadan pencere kapanmaz */
  function yedekKodGoster(kodlar) {
    return new Promise(function (coz) {
      var d = el('dialog', { class: 'yn-pencere yn-anahtar-pencere', 'aria-labelledby': 'ynYkB' });
      var ul = el('ul', { class: 'yn-yedekler' }); kodlar.forEach(function (c) { ul.appendChild(el('li', null, c)); });
      var tik = el('input', { type: 'checkbox', id: 'ynYkTik' }), kapat = el('button', { type: 'button', class: 'dugme ana', disabled: 'disabled' }, 'Kaydettim, kapat');
      var durum = el('p', { class: 'yn-durum', role: 'status' });
      var kopya = kopyaDugme(kodlar.join('\n'));
      tik.addEventListener('change', function () { kapat.disabled = !tik.checked; });
      kapat.addEventListener('click', function () { try { d.close(); } catch (e) { /* yok say */ } d.remove(); coz(); });
      d.addEventListener('cancel', function (e) { e.preventDefault(); durum.textContent = 'Önce kodları kaydettiğini onayla; bu pencere kapanınca bir daha gösterilmez.'; durum.className = 'yn-durum hata'; });
      d.appendChild(el('h2', { id: 'ynYkB' }, 'Yedek kodların'));
      d.appendChild(el('p', { class: 'yn-uyari' }, 'Bu 10 kod YALNIZ BİR KEZ gösterilir. Telefonuna erişemezsen her kod bir kez giriş yapar. Güvenli bir yere kaydet, kimseyle paylaşma.'));
      d.appendChild(ul); d.appendChild(el('div', { class: 'dugmeler' }, kopya)); d.appendChild(durum);
      d.appendChild(el('label', { class: 'yn-onay-satir', for: 'ynYkTik' }, tik, el('span', null, 'Kodları güvenli bir yere kaydettim.')));
      d.appendChild(el('div', { class: 'dugmeler' }, kapat));
      document.body.appendChild(d); d.showModal(); kopya.focus();
    });
  }
  function svgEkle(hedef, metin) {
    try { var doc = new DOMParser().parseFromString(metin, 'image/svg+xml'), n = doc.documentElement; if (n && n.nodeName === 'svg') { hedef.appendChild(document.importNode(n, true)); return true; } } catch (e) { /* yok say */ }
    return false;
  }

  /* ---- menü: güvenlik (herkes) ve içerik (kurucu + içerik rolü) ---- */
  var IKON_EK = { kilit: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2.5', icerik: 'M5 4.5h14v15H5zM8.5 9h7M8.5 12.5h7M8.5 16h4', pano: 'M4 5h16v11H11l-4 4v-4H4zM8 9h8M8 12h5' };
  function ekMenu(kimlik, ad, ikonAd, yol, govde, roller) {
    if (roller.indexOf(ben.rol) < 0 || $('yn' + buyuk(kimlik))) return;
    BOLUMLER.push(kimlik);
    var sec = el('section', { id: 'yn' + buyuk(kimlik), class: 'yn-bolum', hidden: 'hidden' }); $('ynKayit').parentNode.appendChild(sec);
    var b = el('button', { type: 'button', 'data-s': kimlik, title: ad }, sv('svg', { class: 'yn-ik', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, sv('path', { d: IKON_EK[ikonAd] })), el('span', { class: 'yn-yazi' }, ad));
    b.addEventListener('click', function () { sekme(kimlik); }); b.hidden = true; document.querySelector('.yn-sekme').appendChild(b);
    istek(yol, govde || {}).then(function () { b.hidden = false; }, function (e) {
      if (e && (e.kod === 404 || e.kod === 403)) { kartKaldir(sec); kartKaldir(b); var i = BOLUMLER.indexOf(kimlik); if (i >= 0) BOLUMLER.splice(i, 1); } else b.hidden = false;
    });
  }
  function ekMenuKur() {
    ekMenu('guvenlik', 'Güvenlik', 'kilit', 'oturumlar', {}, ['kurucu', 'destek', 'icerik']);
    ekMenu('icerik', 'İçerik', 'icerik', 'tarih-liste', {}, ['kurucu', 'icerik']);
    ekMenu('pano', 'Pano', 'pano', 'pano-durum', {}, ['kurucu', 'icerik']);
    if (ben.rol === 'kurucu' || ben.rol === 'icerik') istek('pano-durum').then(function (d) { panoRozet(d.kuyruk || 0); }, function () { /* uç yok ya da yetki yok */ });
  }

  /* ---- güvenlik: iki adımlı doğrulama, oturumlar, son girişler ---- */
  function guvenlik() {
    var k = $('ynGuvenlik'); k.textContent = '';
    k.appendChild(baslik('Güvenlik', 'İki adımlı doğrulama, açık oturumlar ve son girişler.'));
    var yigin = el('div', { class: 'yn-yigin' }); k.appendChild(yigin);
    yigin.appendChild(ikinciKart()); if (ben.rol === 'kurucu') yigin.appendChild(uyariCihazKart()); yigin.appendChild(oturumKart()); yigin.appendChild(girisKart());
  }
  function ikinciKart() {
    var kart = ekKart('İki adımlı doğrulama'), icerik = el('div', { class: 'yn-yigin kucuk' }); kart.appendChild(icerik);
    function hataYaz(d, m) { d.textContent = m; d.className = 'yn-durum hata'; }
    function ciz() {
      icerik.textContent = '';
      var acikMi = !!ben.ikinci_adim;
      icerik.appendChild(el('p', { class: 'yn-durum-satir' }, el('span', { class: 'yn-drm ' + (acikMi ? 'etkin' : 'iptal') }, acikMi ? 'Açık' : 'Kapalı')));
      if (acikMi) {
        icerik.appendChild(el('p', { class: 'yn-acik' }, 'Girişte şifrenden sonra doğrulama uygulamasındaki 6 haneli kod istenir. Telefonuna erişemezsen yedek kodlardan birini yaz.'));
        var kapat = el('button', { type: 'button', class: 'dugme ikinci' }, 'İki adımı kapat');
        kapat.addEventListener('click', function () {
          sifreSor('İki adım kapatılsın mı?', 'Hesabın yalnız şifreyle korunur. Onaylamak için şifreni yaz. Diğer cihazlardaki oturumların kapanır.', 'Kapat').then(function (s) {
            if (!s) return;
            istek('2fa/kapat', { sifre: s }).then(function () { ben.ikinci_adim = false; bildir('İki adımlı doğrulama kapatıldı.'); ciz(); }, function (e) { bildir(e && e.kod === 403 ? 'Şifre yanlış.' : hataMetni(e)); });
          });
        });
        icerik.appendChild(el('div', { class: 'dugmeler' }, kapat));
      } else {
        if (ben.rol === 'kurucu') icerik.appendChild(el('p', { class: 'yn-uyari' }, 'Kurucu hesaplar için önerilir: şifren ele geçse bile kodsuz giriş yapılamaz.'));
        icerik.appendChild(el('p', { class: 'yn-acik' }, 'İstersen aç; zorunlu değildir. Telefondaki bir doğrulama uygulamasıyla (ör. Google Authenticator, Microsoft Authenticator, Aegis) çalışır.'));
        var kur = el('button', { type: 'button', class: 'dugme ana' }, 'Kurulumu başlat');
        kur.addEventListener('click', kurulum); icerik.appendChild(el('div', { class: 'dugmeler' }, kur));
      }
    }
    function kurulum() {
      istek('2fa/kur').then(function (j) {
        icerik.textContent = '';
        var qr = el('div', { class: 'yn-qr', role: 'img', 'aria-label': 'Doğrulama uygulaması için karekod' });
        var svg = window.CM && CM.qr ? CM.qr.svg(j.otpauth, { boyut: 220, duzey: 'M', etiket: 'Doğrulama uygulaması için karekod' }) : null;
        if (!svg || !svgEkle(qr, svg)) qr = el('p', { class: 'yn-bos' }, 'Karekod çizilemedi; aşağıdaki anahtarı uygulamaya elle gir.');
        var gizli = j.gizli_base32.replace(/(.{4})/g, '$1 ').trim();
        var kod = el('input', { class: 'girdi yn-kod-girdi', id: 'ynKurKod', type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', pattern: '[0-9]*', spellcheck: 'false' });
        var durum = el('p', { class: 'yn-durum', role: 'status' }), tamam = el('button', { type: 'button', class: 'dugme ana' }, 'Doğrula ve aç'), vazgec = el('button', { type: 'button', class: 'dugme sade' }, 'Vazgeç');
        icerik.appendChild(el('p', null, '1. Telefonuna ücretsiz bir doğrulama uygulaması kur: Google Authenticator ya da Microsoft Authenticator (App Store / Google Play).'));
        icerik.appendChild(el('p', null, '2. Uygulamada “+” ya da “Hesap ekle” › “Karekod tara”ya bas ve telefonu bu karekoda tut.'));
        icerik.appendChild(qr);
        icerik.appendChild(el('p', { class: 'yn-acik' }, 'Karekod okutamıyorsan uygulamada “Anahtarı elle gir”i seç ve şunu boşluksuz yaz:'));
        icerik.appendChild(el('p', { class: 'yn-gizli-kod' }, gizli));
        icerik.appendChild(el('p', { class: 'yn-acik' }, 'Bu karekodu ve anahtarı kimseyle paylaşma, ekran görüntüsünü alma.'));
        icerik.appendChild(el('p', null, '3. Uygulamada “Kahyon Masa” satırının altındaki 6 haneli sayıyı buraya yaz (sayı 30 saniyede bir değişir; değişirse yenisini yaz):'));
        icerik.appendChild(el('label', { class: 'alan-etiket', for: 'ynKurKod' }, '6 haneli kod'));
        icerik.appendChild(kod); icerik.appendChild(el('div', { class: 'dugmeler' }, tamam, vazgec)); icerik.appendChild(durum);
        vazgec.addEventListener('click', ciz);
        function gonder() {
          var c = kod.value.replace(/\s/g, ''); if (!/^\d{6}$/.test(c)) { hataYaz(durum, 'Kod 6 rakam olmalı.'); return; }
          tamam.disabled = true;
          istek('2fa/dogrula', { kod: c }).then(function (r) {
            ben.ikinci_adim = true;
            yedekKodGoster(r.yedek_kodlar || []).then(function () {
              if (ben.yol === 'anahtar') { bildir('İki adım açıldı. Şimdi adın ve şifrenle yeniden gir.'); setTimeout(cikis, 1500); } else { bildir('İki adımlı doğrulama açıldı. Diğer cihazlardaki oturumlar kapandı.'); ciz(); }
            });
          }, function (e) { tamam.disabled = false; hataYaz(durum, e && e.message === 'kod' ? 'Kod yanlış ya da süresi geçti. Uygulamadaki yeni kodu yaz.' : hataMetni(e)); });
        }
        tamam.addEventListener('click', gonder); kod.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); gonder(); } }); kod.focus();
      }, function (e) { bildir(e && e.message === 'sifre' ? 'Önce şifreni belirle (üstteki Şifre düğmesi).' : e && e.message === 'acik' ? 'Zaten açık.' : hataMetni(e)); });
    }
    ciz(); return kart;
  }
  function oturumKart() {
    var kart = ekKart('Açık oturumlar', 'IP adresi saklanmaz; yalnız tek yönlü kısa özeti görünür. Tanımadığın bir oturum görürsen kapat ve şifreni değiştir.');
    var hepsi = false, govde = el('div');
    if (ben.rol === 'kurucu') { var ch = cip('Herkesin oturumları', false, function () { hepsi = !hepsi; ch.setAttribute('aria-pressed', hepsi ? 'true' : 'false'); yukle(); }); kart.appendChild(el('div', { class: 'yn-arac' }, ch)); }
    kart.appendChild(govde);
    var diger = el('button', { type: 'button', class: 'dugme ikinci' }, 'Diğer cihazlardan çıkış yap'), tum = el('button', { type: 'button', class: 'dugme sade' }, 'Her yerden çıkış yap (bu cihaz dahil)');
    kart.appendChild(el('div', { class: 'dugmeler' }, diger, tum));
    diger.addEventListener('click', function () { onayla('Diğer cihazlardan çıkılsın mı?', 'Bu hesapla açık diğer bütün oturumlar kapanır; bu cihazdaki oturum açık kalır.', 'Çıkış yap', false).then(function (ok) { if (!ok) return; istek('tum-cikis', { buHaric: true }).then(function (j) { bildir((j.kapanan || 0) + ' oturum kapatıldı.'); yukle(); }, function (e) { bildir(hataMetni(e)); }); }); });
    tum.addEventListener('click', function () { onayla('Her yerden çıkılsın mı?', 'Bu hesapla açık bütün oturumlar, bu cihaz dahil, kapanır. Yeniden giriş yapman gerekir.', 'Her yerden çık', true).then(function (ok) { if (!ok) return; istek('tum-cikis', { buHaric: false }).then(function () { try { sessionStorage.removeItem(ANAHTAR); } catch (e) { /* yok say */ } location.reload(); }, function (e) { bildir(hataMetni(e)); }); }); });
    function yukle() {
      istek('oturumlar', hepsi ? { hepsi: true } : {}).then(function (j) {
        var L = j.oturumlar || [], bas = (hepsi ? ['Kim'] : []).concat(['Cihaz', 'Başlangıç', 'Son işlem', 'IP özeti', '']);
        var satirlar = L.map(function (o) {
          var dugme = o.bu ? el('span', { class: 'yn-drm etkin' }, 'Bu oturum') : (function () { var b = el('button', { type: 'button', class: 'dugme sade', 'aria-label': 'Oturumu kapat: ' + (o.cihaz || 'bilinmeyen cihaz') }, 'Kapat'); b.addEventListener('click', function () { istek('oturum-kapat', { kisa: o.kisa }).then(yukle, function (e) { bildir(hataMetni(e)); }); }); return b; })();
          return (hepsi ? [o.ad] : []).concat([o.cihaz || '—', yerelYaz(o.olusturma), yerelYaz(o.son), o.ip_ozet || '—', dugme]);
        });
        govde.textContent = ''; govde.appendChild(tabloYap(bas, satirlar, 'Oturum kaydı yok (anahtarla giriş yapılmış olabilir).'));
      }, function (e) { govde.textContent = ''; govde.appendChild(el('p', { class: 'yn-bos' }, hataMetni(e))); });
    }
    yukle(); return kart;
  }
  var GIRIS_SONUC = { ok: ['Başarılı', 'etkin'], hata: ['Hatalı', 'iptal'], kilit: ['Kilitli', 'iptal'] };
  function girisKart() {
    var kart = ekKart('Son girişler', ben.rol === 'kurucu' ? 'Bütün yöneticilerin son 50 giriş denemesi.' : 'Hesabına yapılan son 50 giriş denemesi.'), govde = el('div'); kart.appendChild(govde);
    istek('girisler', { adet: 50 }).then(function (j) {
      var kurucu = ben.rol === 'kurucu';
      var satirlar = (j.girisler || []).map(function (g) { var s = GIRIS_SONUC[g.sonuc] || [g.sonuc, '']; return (kurucu ? [g.ad || '—'] : []).concat([yerelYaz(g.zaman), el('span', { class: 'yn-drm ' + s[1] }, s[0]), g.cihaz || '—', g.ip_ozet || '—']); });
      govde.appendChild(tabloYap((kurucu ? ['Kim'] : []).concat(['Zaman', 'Sonuç', 'Cihaz', 'IP özeti']), satirlar, 'Henüz kayıt yok.'));
    }, function (e) { govde.appendChild(el('p', { class: 'yn-bos' }, hataMetni(e))); });
    return kart;
  }

  /* ---- genel bakış ekleri: giriş uyarısı, iki adım önerisi, yanıt süresi, sunucu + yedek ---- */
  function ekGenel(k, j) {
    var u = j.giris_uyari, kartlar = [];
    if (u && (u.hata_24s > 0 || u.kilitli_hesap > 0 || u.yeni_ip_24s > 0)) {
      var git = el('button', { type: 'button', class: 'dugme ikinci' }, 'Son girişleri gör'); git.addEventListener('click', function () { sekme('guvenlik'); });
      var satirlar = []; if (u.hata_24s > 0) satirlar.push('Son 24 saatte ' + u.hata_24s + ' hatalı giriş denemesi.'); if (u.kilitli_hesap > 0) satirlar.push(u.kilitli_hesap + ' hesap şu an kilitli.'); if (u.yeni_ip_24s > 0) satirlar.push(u.yeni_ip_24s + ' girişte daha önce görülmeyen bir ağ adresi kullanıldı.');
      kartlar.push(el('section', { class: 'kart yn-uyari-kart', role: 'alert' }, el('h2', null, 'Giriş uyarısı'), el('ul', { class: 'yn-uyari-liste' }, satirlar.map(function (s) { return el('li', null, s); })), el('div', { class: 'dugmeler' }, git)));
    }
    if (ben.rol === 'kurucu' && ben.ikinci_adim === false) {
      var gg = el('button', { type: 'button', class: 'dugme ikinci' }, 'İki adımı kur'); gg.addEventListener('click', function () { sekme('guvenlik'); });
      var oner = ekKart('İki adımlı doğrulama önerilir', 'Kurucu hesabına şifrenin yanında telefondaki bir kod da sorulsun. İsteğe bağlıdır, istediğin zaman kapatılır.');
      oner.appendChild(el('div', { class: 'dugmeler' }, gg)); kartlar.push(oner);
    }
    if (j.sla && typeof j.sla === 'object') {
      var s = j.sla;
      kartlar.push(el('section', { class: 'kart yn-cam' }, el('h2', null, 'Mesajlara yanıt süresi'),
        el('dl', { class: 'yn-dl' },
          el('div', null, el('dt', null, 'Açık mesaj'), el('dd', null, String(s.acik))),
          el('div', null, el('dt', null, '24 saati geçen'), el('dd', null, String(s.geciken_24s))),
          el('div', null, el('dt', null, 'İlk yanıt (son 30 gün ort.)'), el('dd', null, s.ilk_yanit_ort_dk == null ? '—' : sureYaz(s.ilk_yanit_ort_dk))))));
    }
    var sh = ekKart('Sunucu ve yedek'); kartlar.push(sh);
    var izg = el('div', { class: 'yn-g2 yn-g2-esit' }); kartlar.forEach(function (c) { izg.appendChild(c); }); k.appendChild(izg);
    ekYukle(sh, 'saglik', {}, function (x) { sagligiCiz(sh, x); });
  }
  function sagligiCiz(kart, s) {
    var gun = s.calisma_saat == null ? '—' : s.calisma_saat >= 48 ? Math.floor(s.calisma_saat / 24) + ' gün ' + Math.round(s.calisma_saat % 24) + ' sa' : s.calisma_saat + ' sa';
    var y = s.yedek, yedekYazi, yedekTon = '';
    if (!y) yedekYazi = 'Yedek bilgisi yok';
    else {
      yedekYazi = (y.sonuc === 'tamam' ? 'Başarılı' : 'Başarısız') + ' · ' + yerelYaz(y.son_zaman) + (y.boyut_mb != null ? ' · ' + String(y.boyut_mb).replace('.', ',') + ' MB' : '');
      if (y.sonuc !== 'tamam') yedekTon = 'kotu'; else if (y.eski || y.ileri_tarih) { yedekTon = 'sari'; yedekYazi += y.ileri_tarih ? ' · tarih ileride görünüyor' : ' · 36 saatten eski'; }
    }
    var veri = Object.keys(s.veri_mb || {}).reduce(function (a, x) { return a + s.veri_mb[x]; }, 0);
    kart.appendChild(el('dl', { class: 'yn-dl yn-dl-iki' },
      el('div', null, el('dt', null, 'Son yedek'), el('dd', { class: yedekTon ? 'yn-ton-' + yedekTon : null }, yedekYazi)),
      el('div', null, el('dt', null, 'Kesintisiz çalışma'), el('dd', null, gun)),
      el('div', null, el('dt', null, 'Boş disk'), el('dd', null, s.bos_disk_gb == null ? '—' : String(s.bos_disk_gb).replace('.', ',') + ' GB')),
      el('div', null, el('dt', null, 'Bellek'), el('dd', null, s.bellek_mb == null ? '—' : s.bellek_mb + (s.bellek_toplam_mb ? ' / ' + s.bellek_toplam_mb : '') + ' MB')),
      el('div', null, el('dt', null, 'Sunucu yükü'), el('dd', null, s.yuk == null ? '—' : String(s.yuk).replace('.', ','))),
      el('div', null, el('dt', null, 'Toplam veri'), el('dd', null, veri.toFixed(1).replace('.', ',') + ' MB')),
      el('div', null, el('dt', null, 'İstek (son ' + Math.max(1, Math.round(s.olcum_saat || 24)) + ' sa)'), el('dd', null, String(s.istek_24s))),
      el('div', null, el('dt', null, 'Sınır aşımı · sunucu hatası'), el('dd', null, s.sinir_429_24s + ' · ' + s.hata_5xx_24s))));
  }

  /* ---- araçlar: bakım, hazır cevaplar, kod paketleri, dışa aktarma ---- */
  function ekAraclar(izg) { bakimKart(izg); hazirKart(izg); paketKart(izg); disaKart(izg); }
  function bakimKart(izg) {
    var kart = ekKart('Bakım ekranı', 'Açıkken bütün masalar tam ekran bakım ekranı gösterir; en geç 1 dakikada yansır. Kapatınca masalar kendiliğinden yenilenir. Bu panelde bakım ekranı çıkmaz.');
    izg.appendChild(kart); kart.hidden = true;
    var bas = el('input', { class: 'girdi', type: 'text', maxlength: '80', placeholder: 'Kısa bir bakım yapılıyor' }), met = el('textarea', { class: 'girdi yn-not', maxlength: '280', placeholder: 'Birazdan kendiliğinden açılacak.' });
    var durum = el('p', { class: 'yn-durum', role: 'status' }), anahtarB = el('button', { type: 'button', class: 'yn-sw', role: 'switch', 'aria-checked': 'false' }, el('span', { class: 'yn-sw-yol', 'aria-hidden': 'true' }, el('i')), el('span', { class: 'yn-sw-yazi' }, 'Kapalı'));
    var guncelle = el('button', { type: 'button', class: 'dugme ikinci', hidden: 'hidden' }, 'Metni güncelle'), acik = false;
    function goster(j) { acik = !!j.acik; anahtarB.setAttribute('aria-checked', acik ? 'true' : 'false'); anahtarB.querySelector('.yn-sw-yazi').textContent = acik ? 'Açık' : 'Kapalı'; guncelle.hidden = !acik; if (j.baslik) bas.value = j.baslik; if (j.metin) met.value = j.metin; durum.textContent = acik ? 'Bakım ekranı şu an AÇIK.' : 'Bakım ekranı kapalı.'; }
    function yaz(yeniAcik) { return istek('bakim', { acik: yeniAcik, baslik: bas.value.trim(), metin: met.value.trim() }).then(goster, function (e) { durum.textContent = hataMetni(e); }); }
    anahtarB.addEventListener('click', function () {
      var yeni = !acik;
      onayla(yeni ? 'Bakım ekranı açılsın mı?' : 'Bakım ekranı kapatılsın mı?', yeni ? 'Bütün masalar tam ekran bakım ekranı gösterecek ve kullanılamayacak. Bitince buradan kapatmayı unutma.' : 'Masalar normal çalışmaya döner (en geç 1 dakikada).', yeni ? 'Bakım ekranını aç' : 'Kapat', yeni).then(function (ok) { if (ok) yaz(yeni); });
    });
    guncelle.addEventListener('click', function () { yaz(true); });
    kart.appendChild(el('div', { class: 'yn-sw-satir' }, anahtarB)); kart.appendChild(alanSatiri('ynBakBas', 'Başlık', bas)); kart.appendChild(alanSatiri('ynBakMet', 'Açıklama', met)); kart.appendChild(el('div', { class: 'dugmeler' }, guncelle)); kart.appendChild(durum);
    fetch(KOK + 'bakim', { cache: 'no-store', credentials: 'omit' }).then(function (y) { if (!y.ok) throw 0; return y.json(); }).then(function (j) { if (typeof j.acik !== 'boolean') throw 0; kart.hidden = false; goster(j); }).catch(function () { kartKaldir(kart); });
  }
  function hazirKart(izg) {
    var kart = ekKart('Hazır cevaplar', 'Mesajlara e-postayla cevap verirken seçilen şablonlar. Sunucuda şablon yoksa gömülü şablonlar kullanılır.'); izg.appendChild(kart);
    var govde = el('div'), ad = el('input', { class: 'girdi', type: 'text', maxlength: '60' }), met = el('textarea', { class: 'girdi yn-not', maxlength: '1200' }), durum = el('p', { class: 'yn-durum', role: 'status' }), secili = null, son = [];
    var kaydet = el('button', { type: 'button', class: 'dugme ana' }, 'Kaydet'), yeni = el('button', { type: 'button', class: 'dugme sade' }, 'Yeni şablon'), sil = el('button', { type: 'button', class: 'dugme sade', hidden: 'hidden' }, 'Sil');
    function liste(L) {
      son = L; govde.textContent = '';
      if (!L.length) {
        govde.appendChild(el('p', { class: 'yn-bos' }, 'Sunucuda şablon yok.'));
        var yukle = el('button', { type: 'button', class: 'dugme ikinci' }, 'Gömülü şablonları sunucuya yükle');
        yukle.addEventListener('click', function () { yukle.disabled = true; var sira = Object.keys(SABLON).filter(function (a) { return a !== 'bos'; }); (function sonraki() { var a = sira.shift(); if (!a) { tazele(); return; } istek('hazir-cevap', { ad: SABLON[a][0], metin: SABLON[a][1] }).then(sonraki, function (e) { durum.textContent = hataMetni(e); yukle.disabled = false; }); })(); });
        govde.appendChild(el('div', { class: 'dugmeler' }, yukle)); return;
      }
      var ul = el('ul', { class: 'yn-hazir-liste' });
      L.forEach(function (c) { var b = el('button', { type: 'button', class: 'yn-cip', 'aria-pressed': secili && secili.id === c.id ? 'true' : 'false' }, c.ad); b.addEventListener('click', function () { sec(c); liste(son); }); ul.appendChild(el('li', null, b)); });
      govde.appendChild(ul);
    }
    function sec(c) { secili = c; ad.value = c ? c.ad : ''; met.value = c ? c.metin : ''; sil.hidden = !c; durum.textContent = ''; }
    function tazele() { return istek('hazir-cevaplar').then(function (j) { var L = j.cevaplar || []; if (secili) { var b = L.filter(function (c) { return c.id === secili.id; })[0]; sec(b || null); } liste(L); }); }
    kaydet.addEventListener('click', function () {
      if (ad.value.trim().length < 2 || met.value.trim().length < 3) { durum.textContent = 'Ad ve metin yaz.'; return; }
      istek('hazir-cevap', { id: secili ? secili.id : undefined, ad: ad.value.trim(), metin: met.value.trim() }).then(function (j) { if (!secili) secili = { id: j.id }; tazele().then(function () { durum.textContent = 'Kaydedildi.'; }); }, function (e) { durum.textContent = e && e.message === 'ad' ? 'Bu adla başka bir şablon var.' : hataMetni(e); });
    });
    yeni.addEventListener('click', function () { sec(null); liste(son); ad.focus(); });
    sil.addEventListener('click', function () { if (!secili) return; onayla('Şablon silinsin mi?', '“' + secili.ad + '” şablonu silinecek.', 'Sil', true).then(function (ok) { if (!ok) return; istek('hazir-cevap', { id: secili.id, metin: '' }).then(function () { sec(null); tazele(); }, function (e) { durum.textContent = hataMetni(e); }); }); });
    kart.classList.add('yn-tam'); kart.appendChild(el('div', { class: 'yn-hc' }, el('div', { class: 'yn-hc-sol' }, govde), el('div', { class: 'yn-hc-sag' }, alanSatiri('ynHcAd', 'Şablon adı', ad), alanSatiri('ynHcMet', 'Metin', met), el('div', { class: 'dugmeler' }, kaydet, yeni, sil), durum)));
    kart.hidden = true; istek('hazir-cevaplar').then(function (j) { kart.hidden = false; liste(j.cevaplar || []); }, function (e) { if (e && (e.kod === 404 || e.kod === 403)) kartKaldir(kart); else { kart.hidden = false; kart.appendChild(el('p', { class: 'yn-bos' }, hataMetni(e))); } });
  }
  var paketTazele = null;
  function paketKart(izg) {
    var kart = ekKart('Kod paketleri', 'Üretilen ücretsiz kod paketleri. Ham kodlar sunucuda tutulmaz; yalnız sayılar görünür.'); kart.classList.add('yn-tam'); izg.appendChild(kart);
    var govde = el('div'); kart.appendChild(govde);
    function ciz(j) {
      var satirlar = (j.paketler || []).map(function (p) {
        var kalan = p.toplam - p.kullanilan - p.iptal, b = el('button', { type: 'button', class: 'dugme sade', 'aria-label': p.paket + ' paketinin kalan kodlarını iptal et' }, 'Kalanları iptal et');
        if (kalan <= 0) b.disabled = true;
        b.addEventListener('click', function () { onayla('Kalan kodlar iptal edilsin mi?', '“' + p.paket + '” paketinde kullanılmamış ' + kalan + ' kod geçersiz olur. Kullanılanlar etkilenmez. Bu geri alınamaz.', 'Kodları iptal et', true).then(function (ok) { if (!ok) return; istek('kod-iptal', { paket: p.paket }).then(function (r) { bildir(r.iptal_edilen + ' kod iptal edildi.'); yenile(); }, function (e) { bildir(hataMetni(e)); }); }); });
        return [p.paket, p.uretildi || '—', String(p.toplam), p.kullanilan + (p.toplam ? ' (%' + Math.round(p.kullanilan / p.toplam * 100) + ')' : ''), String(p.iptal), p.son_kullanim || '—', b];
      });
      govde.textContent = ''; govde.appendChild(tabloYap(['Paket', 'Üretim', 'Toplam', 'Kullanılan', 'İptal', 'Son kullanım', ''], satirlar, 'Henüz paket yok.'));
    }
    function yenile() { istek('kodlar').then(ciz, function (e) { bildir(hataMetni(e)); }); }
    paketTazele = yenile;
    ekYukle(kart, 'kodlar', {}, ciz);
  }
  function disaKart(izg) {
    var kart = ekKart('Dışa aktarma', 'Verileri CSV dosyası olarak indir (Excel’de noktalı virgülle açılır). Mesajlarda cevap e-posta adresleri de bulunur; dosyayı güvenli sakla.'); izg.appendChild(kart);
    var durum = el('p', { class: 'yn-durum', role: 'status' }), dugmeler = el('div', { class: 'dugmeler' });
    [['mesaj', 'Mesajlar'], ['islem', 'İşlem kaydı'], ['sayi', 'Günlük sayılar']].forEach(function (t) {
      var b = el('button', { type: 'button', class: 'dugme ikinci' }, t[1] + ' (CSV)');
      b.addEventListener('click', function () { b.disabled = true; durum.textContent = 'Hazırlanıyor…'; istek('disa-aktar', { tur: t[0] }).then(function (j) { b.disabled = false; csvIndirMetin(j.dosya || (t[0] + '.csv'), j.csv || ''); durum.textContent = (j.satir || 0) + ' satır indirildi.'; }, function (e) { b.disabled = false; durum.textContent = hataMetni(e); }); });
      dugmeler.appendChild(b);
    });
    kart.appendChild(dugmeler); kart.appendChild(durum);
    /* uç var mı: "liste" yoklaması 200 verir; 404 verirse kart hiç görünmez */
    kart.hidden = true; istek('disa-aktar', { tur: 'liste' }).then(function () { kart.hidden = false; }, function (e) { if (e && (e.kod === 404 || e.kod === 403)) kartKaldir(kart); else kart.hidden = false; });
  }

  /* ---- ekip: roller ve yetkiler (salt okunur) ---- */
  var YETKI_AD = { mesaj_oku: 'Mesajları görme', mesaj_yanit: 'Mesajlara cevap verme', duyuru: 'Duyuru yayınlama', kod: 'Ücretsiz kod üretme', ekip: 'Ekip ve anahtarlar', gelir: 'Gelir', sayilar: 'Sayılar ve sunucu', kayit: 'İşlem kaydı', bakim: 'Bakım ekranı', icerik: 'Sınav tarihi düzeltme', pano: 'Soru panosu (kuyruk kararı; açıp kapatma ve süzgeç yalnız kurucu)', uyari: 'Kurucu uyarıları' };
  function yetkiKart() {
    var kart = ekKart('Roller ve yetkiler', 'Yetkiler sunucuda sabittir; panelden değiştirilemez.');
    ekYukle(kart, 'yetkiler', {}, function (j) {
      var roller = j.roller || [], ROLAD = { kurucu: 'Kurucu', destek: 'Destek', icerik: 'İçerik' }, yetkiler = [];
      roller.forEach(function (r) { r.yetkiler.forEach(function (y) { if (yetkiler.indexOf(y) < 0) yetkiler.push(y); }); });
      var sirali = Object.keys(YETKI_AD).filter(function (y) { return yetkiler.indexOf(y) >= 0; }).concat(yetkiler.filter(function (y) { return !YETKI_AD[y]; }));
      var satirlar = sirali.map(function (y) { return [YETKI_AD[y] || y].concat(roller.map(function (r) { var var_ = r.yetkiler.indexOf(y) >= 0; return el('span', { class: var_ ? 'yn-evet' : 'yn-hayir' }, var_ ? 'Evet' : 'Hayır'); })); });
      kart.appendChild(tabloYap(['Yetki'].concat(roller.map(function (r) { return ROLAD[r.rol] || r.rol; })), satirlar, null, true));
      if (j.ben) kart.appendChild(el('p', { class: 'yn-acik' }, 'Senin rolün: ' + (ROLAD[j.ben.rol] || j.ben.rol) + '.'));
    });
    return kart;
  }

  /* ---- içerik: sınav tarihi düzeltme ---- */
  var SINAVLAR = [['lgs', 'LGS'], ['yks', 'YKS'], ['kpss-lisans', 'KPSS Lisans'], ['kpss-onlisans', 'KPSS Önlisans'], ['kpss-ortaogretim', 'KPSS Ortaöğretim'], ['kpss-a', 'KPSS A Grubu'], ['ags', 'AGS'], ['ales', 'ALES'], ['dgs', 'DGS'], ['yds', 'YDS'], ['msu', 'MSÜ']];
  var TARIH_ALAN = [['tarih', 'Sınav tarihi'], ['basvuru', 'Başvuru'], ['gecBasvuru', 'Geç başvuru'], ['sonuc', 'Sonuç açıklanma']];
  var RESMI = /^https:\/\/([a-z0-9-]+\.)*(osym|meb|yok)\.gov\.tr(\/|$)/i;
  function secenekAdi(L, kod) { var b = L.filter(function (s) { return s[0] === kod; })[0]; return b ? b[1] : kod; }
  function icerik() {
    var k = $('ynIcerik'); k.textContent = '';
    k.appendChild(baslik('İçerik', ben.rol === 'kurucu' ? 'Merkezi atama kadroları ve sınav tarihleri.' : 'Sınav tarihlerini resmî kaynağa göre hızlıca düzelt.'));
    if (ben.rol === 'kurucu') k.appendChild(kadroKart());
    var kart = ekKart('Sınav tarihi düzeltmesi', 'Resmî kurum bir tarihi değiştirdiğinde, yeni sürüm yayınlamadan düzeltme gir. Kaynak adresi zorunludur ve yalnız resmî adresler (osym.gov.tr, meb.gov.tr, yok.gov.tr) kabul edilir. Kaynakta düzelince düzeltmeyi geri al.');
    var sinav = el('select', { class: 'girdi' }, SINAVLAR.map(function (s) { return el('option', { value: s[0] }, s[1]); })), alan = el('select', { class: 'girdi' }, TARIH_ALAN.map(function (s) { return el('option', { value: s[0] }, s[1]); }));
    var yeni = el('input', { class: 'girdi', type: 'date' }), saat = el('input', { class: 'girdi', type: 'time' }), url = el('input', { class: 'girdi', type: 'url', maxlength: '300', placeholder: 'https://www.osym.gov.tr/…', autocomplete: 'off', spellcheck: 'false' }), not = el('input', { class: 'girdi', type: 'text', maxlength: '200' });
    var durum = el('p', { class: 'yn-durum', role: 'status' }), kaydet = el('button', { type: 'button', class: 'dugme ana' }, 'Düzeltmeyi yayınla');
    var form = el('div', { class: 'yn-form-izgara' }, alanSatiri('ynTdSinav', 'Sınav', sinav), alanSatiri('ynTdAlan', 'Alan', alan), alanSatiri('ynTdYeni', 'Doğru tarih', yeni), alanSatiri('ynTdSaat', 'Saat (isteğe bağlı)', saat), alanSatiri('ynTdUrl', 'Resmî kaynak adresi', url), alanSatiri('ynTdNot', 'Not (isteğe bağlı)', not));
    var liste = el('div');
    kart.appendChild(form); kart.appendChild(el('div', { class: 'dugmeler' }, kaydet)); kart.appendChild(durum); k.appendChild(kart);
    var gecmis = ekKart('Düzeltmeler'); gecmis.appendChild(liste); k.appendChild(gecmis);
    kaydet.addEventListener('click', function () {
      if (!yeni.value) { durum.textContent = 'Doğru tarihi seç.'; return; }
      if (!RESMI.test(url.value.trim())) { durum.textContent = 'Kaynak adresi https ile başlayan resmî bir adres olmalı (osym.gov.tr, meb.gov.tr, yok.gov.tr).'; return; }
      var tarih = yeni.value + (saat.value ? ' ' + saat.value : '');
      onayla('Düzeltme yayınlansın mı?', secenekAdi(SINAVLAR, sinav.value) + ' · ' + secenekAdi(TARIH_ALAN, alan.value) + ' → ' + tarih + '. Kaynak: ' + url.value.trim(), 'Yayınla', false).then(function (ok) {
        if (!ok) return; kaydet.disabled = true;
        istek('tarih-duzelt', { sinav: sinav.value, alan: alan.value, yeni: tarih, kaynak_url: url.value.trim(), not: not.value.trim() }).then(function () {
          kaydet.disabled = false; durum.textContent = 'Düzeltme kaydedildi.'; yukle();
        }, function (e) { kaydet.disabled = false; durum.textContent = e && e.message === 'kaynak' ? 'Kaynak adresi resmî bir adres değil.' : e && e.message === 'yeni' ? 'Tarih biçimi geçersiz.' : hataMetni(e); });
      });
    });
    function yukle() {
      istek('tarih-liste').then(function (j) {
        var satirlar = (j.duzeltmeler || []).map(function (d) {
          var sn = secenekAdi(SINAVLAR, d.sinav), al = secenekAdi(TARIH_ALAN, d.alan);
          var son = d.aktif ? (function () { var b = el('button', { type: 'button', class: 'dugme sade', 'aria-label': sn + ' ' + al + ' düzeltmesini geri al' }, 'Geri al'); b.addEventListener('click', function () { onayla('Düzeltme geri alınsın mı?', sn + ' · ' + al + ' düzeltmesi kaldırılır; masa yayındaki tarihi gösterir.', 'Geri al', false).then(function (ok) { if (ok) istek('tarih-geri', { id: d.id }).then(yukle, function (e) { durum.textContent = hataMetni(e); }); }); }); return b; })() : el('span', { class: 'yn-acik' }, 'Geri alındı');
          var ku = RESMI.test(d.kaynak_url || '') ? el('a', { href: d.kaynak_url, target: '_blank', rel: 'noopener noreferrer' }, d.kaynak_url.replace(/^https:\/\//, '').slice(0, 40)) : '—';
          return [sn, al, (d.eski ? d.eski + ' → ' : '') + d.yeni, ku, d.ad + ' · ' + yerelYaz(d.zaman), son];
        });
        liste.textContent = ''; liste.appendChild(tabloYap(['Sınav', 'Alan', 'Tarih', 'Kaynak', 'Kim · zaman', ''], satirlar, 'Henüz düzeltme yok.'));
      }, function (e) { liste.textContent = ''; liste.appendChild(el('p', { class: 'yn-bos' }, hataMetni(e))); });
    }
    yukle();
  }

  /* ---- araçlar: duyuru (yayın aralığı + geçmiş) ---- */
  function yerelGirdiyeIso(v) { if (!v) return undefined; var d = new Date(v); return isNaN(d) ? undefined : d.toISOString().replace(/\.\d{3}Z$/, 'Z'); }
  function isoYerelGirdiye(iso) { var d = utcTarih(iso); return d ? d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate()) + 'T' + iki(d.getHours()) + ':' + iki(d.getMinutes()) : ''; }
  function duyuruKart() {
    var dk = ekKart('Masaya duyuru', 'Bütün masaların üstünde kısa bir şerit olarak görünür (bakım, yenilik gibi). Öğrenci kapatabilir. En çok 280 harf. Yayın aralığı boşsa hemen yayınlanır, kaldırılana kadar kalır.');
    var dm = el('textarea', { class: 'girdi yn-not', maxlength: '280', 'aria-label': 'Duyuru metni' });
    var tb = el('select', { class: 'girdi', 'aria-label': 'Duyuru türü' }, el('option', { value: 'bilgi' }, 'Bilgi'), el('option', { value: 'uyari' }, 'Uyarı (bakım vb.)'));
    var bas = el('input', { class: 'girdi', type: 'datetime-local' }), bit = el('input', { class: 'girdi', type: 'datetime-local' });
    var aralik = el('div', { class: 'yn-form-izgara' }, alanSatiri('ynDuBas', 'Yayın başlangıcı (boş: hemen)', bas), alanSatiri('ynDuBit', 'Yayın bitişi (boş: kaldırılana kadar)', bit));
    var dd = el('p', { class: 'yn-durum', role: 'status' }), gecmis = el('details', { hidden: 'hidden' }), yay = el('button', { type: 'button', class: 'dugme ana' }, 'Yayınla'), kal = el('button', { type: 'button', class: 'dugme sade' }, 'Duyuruyu kaldır');
    function durumYazisi(s) {
      if (!s) return 'Şu an duyuru yok.'; var b = s.baslangic ? ' · başlangıç ' + yerelYaz(s.baslangic) : '', e = s.bitis ? ' · bitiş ' + yerelYaz(s.bitis) : '';
      return (s.yayinda ? 'Yayında' : (s.bitis && utcTarih(s.bitis) && utcTarih(s.bitis) < new Date() ? 'Süresi doldu' : 'Planlandı')) + b + e + '.';
    }
    function yukle() {
      istek('duyuru-gecmis').then(function (j) {
        var s = j.simdiki; if (s) { dm.value = s.metin; tb.value = s.tur || 'bilgi'; bas.value = isoYerelGirdiye(s.baslangic); bit.value = isoYerelGirdiye(s.bitis); } dd.textContent = durumYazisi(s);
        var G = j.gecmis || []; gecmis.hidden = !G.length; gecmis.textContent = '';
        if (G.length) { gecmis.appendChild(el('summary', null, 'Son yayınlananlar (' + G.length + ')')); gecmis.appendChild(tabloYap(['Zaman', 'Kim', 'Tür', 'Metin', 'Aralık'], G.map(function (x) { return [yerelYaz(x.zaman), x.ad || '—', x.tur === 'uyari' ? 'Uyarı' : 'Bilgi', x.metin, (x.baslangic ? yerelYaz(x.baslangic) : 'hemen') + ' → ' + (x.bitis ? yerelYaz(x.bitis) : 'süresiz')]; }))); }
      }, function (e) {
        if (e && e.kod === 404) { aralik.hidden = true; fetch(KOK + 'duyuru', { cache: 'no-store', credentials: 'omit' }).then(function (y) { return y.json(); }).then(function (j) { if (j && j.metin) { dm.value = j.metin; tb.value = j.tur || 'bilgi'; dd.textContent = 'Yayında (' + j.zaman + ').'; } else dd.textContent = 'Şu an duyuru yok.'; }, function () { /* yok say */ }); }
        else dd.textContent = hataMetni(e);
      });
    }
    yay.addEventListener('click', function () {
      if (dm.value.trim().length < 3) { dd.textContent = 'Önce metni yaz.'; return; }
      var b = yerelGirdiyeIso(bas.value), s = yerelGirdiyeIso(bit.value);
      if (b && s && s <= b) { dd.textContent = 'Bitiş, başlangıçtan sonra olmalı.'; return; }
      if (s && new Date(s) <= new Date()) { dd.textContent = 'Bitiş zamanı geçmişte.'; return; }
      istek('duyuru', { metin: dm.value.trim(), tur: tb.value, baslangic: b, bitis: s }).then(function () { dd.textContent = 'Kaydedildi.'; yukle(); }, function (e) { dd.textContent = e && e.message === 'aralik' ? 'Yayın aralığı geçersiz.' : hataMetni(e); });
    });
    kal.addEventListener('click', function () { istek('duyuru', { metin: '' }).then(function () { dm.value = ''; bas.value = ''; bit.value = ''; dd.textContent = 'Duyuru kaldırıldı.'; yukle(); }, function (e) { dd.textContent = hataMetni(e); }); });
    dk.appendChild(dm); dk.appendChild(tb); dk.appendChild(aralik); dk.appendChild(el('div', { class: 'dugmeler' }, yay, kal)); dk.appendChild(dd); dk.appendChild(gecmis);
    yukle(); return dk;
  }

  /* ---------- merkezi atama (KPSS kadroları) ve bildirim aboneleri (14.12) ----------
     Sunucu uçları: kadro-durum · kadro-sonuc · kadro-tara · kadro-yukle (ham PDF) · kadro-yayinla · kadro-geri-al · kadro-vazgec (yalnız kurucu).
     Uç 404/403 verirse kart hiç görünmez. PDF ayrıştırma sunucuda yapılır; burada yalnız dosya gönderilir, sonuç okunur. */
  function tarihKisa(z) { var t = z ? new Date(z) : null; return !t || isNaN(t) ? '—' : iki(t.getDate()) + '.' + iki(t.getMonth() + 1) + '.' + t.getFullYear() + ' ' + iki(t.getHours()) + ':' + iki(t.getMinutes()); }
  function sayiYaz(n) { return typeof n === 'number' && isFinite(n) ? new Intl.NumberFormat('tr-TR').format(n) : '—'; }
  function kadroDurumYazisi(d) {
    if (!d) return { yazi: 'Henüz veri yok · ilk tarama bekleniyor', ton: 'sari' };
    var y = (d.donem ? 'Dönem ' + d.donem : 'Dönem yok') + (typeof d.satirSayisi === 'number' ? ' · ' + sayiYaz(d.satirSayisi) + ' kadro' : '') + (d.sonGuncelleme ? ' · güncelleme ' + tarihKisa(d.sonGuncelleme) : ''), ton = '';
    if (d.sonuc === 'hata') { y += ' · son deneme başarısız, eski liste duruyor' + (d.hata ? ' (' + d.hata + ')' : ''); ton = 'kotu'; }
    else if (d.bekleyenDonem) { y += ' · ' + d.bekleyenDonem + ' duyuruldu, tablolar bekleniyor'; ton = 'sari'; }
    else if (d.eski) { y += ' · son deneme 26 saatten eski'; ton = 'sari'; }
    return { yazi: y, ton: ton };
  }
  function bildirimYazisi(b) {
    if (!b) return null;
    if (!b.acik) return { yazi: 'Kapalı (sunucuda bildirim anahtarı yok) · ' + (b.toplam || 0) + ' abone', ton: 'sari' };
    var t = b.tur || {}, m = b.mod || {};
    var y = sayiYaz(b.toplam || 0) + ' abone · Android ' + (t.android || 0) + ' · iPhone ' + (t.ios || 0) + ' · diğer ' + (t.diger || 0) + ' · anlık ' + (m.anlik || 0) + ' · günlük ' + (m.gunluk || 0), ton = '';
    if (b.son) y += ' · son gönderim ' + tarihKisa(b.son.zaman) + ' (' + (b.son.gonderilen || 0) + ' gitti' + (b.son.basarisiz ? ', ' + b.son.basarisiz + ' başarısız' : '') + ')';
    if (b.hata) { y += ' · ' + b.hata; ton = 'kotu'; }
    return { yazi: y, ton: ton };
  }
  /* "Sunucu sağlığı" kartına iki satır (yalnız kurucu): merkezi atama kadroları ve bildirim aboneleri (yalnız toplam sayılar). */
  function merkeziSatirlari(dl) {
    if (!dl || !ben || ben.rol !== 'kurucu') return;
    istek('saglik', {}).then(function (s) {
      if (!s || s.kadro === undefined) return;
      var kd = kadroDurumYazisi(s.kadro);
      dl.appendChild(el('div', { class: 'yn-uzun' }, el('dt', null, 'Merkezi atama kadroları'), el('dd', { class: kd.ton ? 'yn-ton-' + kd.ton : null }, kd.yazi)));
      var bd = bildirimYazisi(s.bildirim);
      if (bd) dl.appendChild(el('div', { class: 'yn-uzun' }, el('dt', null, 'Bildirim aboneleri'), el('dd', { class: bd.ton ? 'yn-ton-' + bd.ton : null }, bd.yazi)));
    }, function () { /* uç yok ya da erişilemedi: satırlar görünmez */ });
  }

  var PARCA_AD = { tablo1: 'Tablo-1 (ortaöğretim)', tablo2: 'Tablo-2 (ön lisans)', tablo3: 'Tablo-3 (lisans)', 'nitelik-ortaogretim': 'Nitelik kodları (ortaöğretim)',
    'nitelik-onlisans': 'Nitelik kodları (ön lisans)', 'nitelik-lisans': 'Nitelik kodları (lisans)', ozel: 'Özel koşullar', kilavuz: 'Genel bilgiler (kılavuz)' };
  var PARCA_ZORUNLU = ['tablo1', 'tablo2', 'tablo3', 'nitelik-ortaogretim', 'nitelik-onlisans', 'nitelik-lisans', 'ozel'];
  var SEVIYE_AD = { ortaogretim: 'Ortaöğretim', onlisans: 'Ön lisans', lisans: 'Lisans' };
  var KADRO_HATA = { mesgul: 'Başka bir işlem sürüyor. Bir dakika sonra yeniden dene.', adres: 'Adres geçersiz: https ile başlayan bir osym.gov.tr adresi olmalı.', pdf: 'Dosya PDF değil ya da yarım yüklendi.',
    buyuk: 'Dosya 20 MB’tan büyük.', tur: 'Dosya PDF olarak gönderilemedi.', onizleme: 'Önizleme değişmiş. Sayfayı yenileyip yeniden kontrol et.', aday: 'Önizleme dosyası bulunamadı. Dosyaları yeniden yükle.',
    eski_donem: 'Yayındaki dönem bundan daha yeni; eski dönem yayınlanmaz.', onceki_yok: 'Dönülecek önceki bir yayın yok.', sha: 'Önizleme kodu geçersiz.', disk: 'Sunucuda dosya yazılamadı.' };
  function kadroHata(e) { return e && KADRO_HATA[e.message] ? KADRO_HATA[e.message] : hataMetni(e); }
  function sonucBekle(iid) {
    return new Promise(function (coz) {
      var n = 0;
      (function tur() {
        istek('kadro-sonuc', { istek: iid }).then(function (s) {
          if (s.durum === 'bitti' || s.durum === 'hata') return coz(s);
          n++;
          if (s.durum === 'yok' && n > 4) return coz({ durum: 'hata', hata: 'İstek işlenemedi. Sunucudaki kadro hizmeti çalışmıyor olabilir.' });
          if (n > 150) return coz({ durum: 'hata', hata: 'Sunucu zamanında yanıt vermedi. Birkaç dakika sonra durumu yenile.' });
          setTimeout(tur, 1500);
        }, function (e) { coz({ durum: 'hata', hata: kadroHata(e) }); });
      })();
    });
  }
  function pdfYukle(dosya) {
    return fetch(API + 'kadro-yukle', { method: 'POST', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/pdf', 'Authorization': 'Bearer ' + anahtar(), 'X-Dosya-Ad': dosya.name.replace(/[^\x20-\x7E]/g, '_').slice(0, 90) }, body: dosya })
      .then(function (y) { return y.json().catch(function () { return {}; }).then(function (j) { if (!y.ok) { var h = new Error(j.hata || String(y.status)); h.kod = y.status; if (y.status === 413) h.message = 'buyuk'; throw h; } return j; }); });
  }
  function kadroKart() {
    var kart = ekKart('Merkezi atama (KPSS kadroları)', 'ÖSYM her tercih döneminde kadro tablolarını yayımlar. Sunucu bunları kendiliğinden alır, denetler ve masadaki “Merkezi atama” ekranına yayınlar. Burada durumu görür, gerekirse elle müdahale edersin.');
    var icerik = el('div', { class: 'yn-yigin kucuk' }); kart.appendChild(icerik);
    kart.hidden = true;
    var calisiyor = false;
    function ciz(j) {
      icerik.textContent = '';
      var d = j.durum || {}, y = j.yayin, oz = j.onizleme;
      /* 1) şu an yayında */
      var b1 = el('div', { class: 'yn-kadro-blok' }); icerik.appendChild(b1);
      b1.appendChild(el('h3', { class: 'yn-alt-baslik' }, 'Şu an yayında'));
      var kd = kadroDurumYazisi(y ? d : null);
      var kaynak = !y ? '—' : d.kaynak === 'elle' ? 'Elle yüklendi' : d.kaynak === 'otomatik' ? 'Otomatik (ÖSYM sayfası)' : '—';
      if (d.geriAlindi) kaynak = 'Önceki döneme dönüldü · ' + tarihKisa(d.geriAlindi.zaman);
      var gd = d.gecenDonem && d.gecenDonem.baglanan ? sayiYaz(d.gecenDonem.baglanan) + ' kadroya bağlandı (' + d.gecenDonem.donem + ' puanları)' : 'Bağlı değil';
      b1.appendChild(el('dl', { class: 'yn-dl yn-dl-iki' },
        el('div', null, el('dt', null, 'Son deneme'), el('dd', { class: kd.ton ? 'yn-ton-' + kd.ton : null }, d.sonDeneme ? tarihKisa(d.sonDeneme) + (d.sonuc === 'hata' ? ' · başarısız' : d.sonuc === 'tamam' ? ' · başarılı' : '') : 'Henüz deneme yok')),
        el('div', null, el('dt', null, 'Dönem'), el('dd', null, y ? y.donem : 'Yayında liste yok')),
        el('div', null, el('dt', null, 'Kadro · kontenjan'), el('dd', null, y ? sayiYaz(y.kadro) + ' · ' + sayiYaz(y.kontenjan) : '—')),
        el('div', null, el('dt', null, 'Son güncelleme'), el('dd', null, y ? tarihKisa(y.sonGuncelleme) : '—')),
        el('div', null, el('dt', null, 'Kaynak'), el('dd', null, kaynak)),
        el('div', null, el('dt', null, 'Tercih tarihleri'), el('dd', null, d.tercih && d.tercih.metin ? d.tercih.metin.replace(/ tarihleri arasında$/, '') : '—')),
        el('div', null, el('dt', null, 'Önceki dönem puanları'), el('dd', null, gd))));
      if (d.sonuc === 'hata' && d.hata) b1.appendChild(el('p', { class: 'yn-kadro-not kotu', role: 'status' }, 'Son deneme başarısız: ' + d.hata + (/[.!?]$/.test(d.hata) ? '' : '.') + ' Eski liste yayında duruyor; kimse boş ya da yarım liste görmez.'));
      if (d.bekleyenDonem) b1.appendChild(el('p', { class: 'yn-kadro-not sari' }, d.bekleyenDonem + ' tercih duyurusu çıktı, ama kadro tabloları henüz yayımlanmamış. Sunucu saatte bir bakıyor.'));
      var rap = d.rapor && d.rapor.hatalar && d.rapor.hatalar.length ? d.rapor.hatalar : null;
      if (rap) b1.appendChild(el('div', { class: 'yn-kadro-not kotu' }, el('b', null, 'Denetimde takılanlar:'), el('ul', { class: 'yn-uyari-liste' }, rap.map(function (h) { return el('li', null, h); }))));
      /* 2) şimdi tara */
      var b2 = el('div', { class: 'yn-kadro-blok' }); icerik.appendChild(b2);
      b2.appendChild(el('h3', { class: 'yn-alt-baslik' }, 'Şimdi tara'));
      b2.appendChild(el('p', { class: 'yn-acik' }, 'Sunucu zaten kendiliğinden bakıyor (tercih döneminde saatte bir, diğer zamanlarda günde birkaç kez). Beklemek istemezsen buradan hemen taratabilirsin.'));
      var adres = el('input', { class: 'girdi', type: 'url', maxlength: '300', placeholder: 'https://www.osym.gov.tr/…tercih-kilavuzu-ve-tablolar', autocomplete: 'off', spellcheck: 'false' });
      var tara = el('button', { type: 'button', class: 'dugme ana' }, 'Şimdi tara'), tDurum = el('p', { class: 'yn-durum', role: 'status' });
      b2.appendChild(alanSatiri('ynKdAdres', 'ÖSYM sayfa adresi (isteğe bağlı)', adres));
      b2.appendChild(el('p', { class: 'yn-acik' }, 'Boş bırakırsan sunucu ÖSYM’nin KPSS sayfasını kendisi bulur. Yeni dönemin “Tercih Kılavuzu ve Tablolar” sayfasının adresini yapıştırırsan doğrudan oradan alır.'));
      b2.appendChild(el('div', { class: 'dugmeler' }, tara)); b2.appendChild(tDurum);
      tara.addEventListener('click', function () {
        var a = adres.value.trim();
        if (a && !/^https:\/\/([a-z0-9-]+\.)*osym\.gov\.tr(\/|$)/i.test(a)) { tDurum.textContent = 'Adres https ile başlayan bir osym.gov.tr adresi olmalı.'; tDurum.className = 'yn-durum hata'; return; }
        onayla('Tarama başlatılsın mı?', a ? 'Verdiğin sayfadaki PDF’ler indirilip denetlenecek. Denetimden geçerse yayınlanır.' : 'Sunucu ÖSYM’nin KPSS sayfasına bakıp en yeni dönemin tablolarını alacak. Birkaç dakika sürebilir. Denetimden geçerse yayınlanır.', 'Başlat', false).then(function (ok) {
          if (!ok || calisiyor) return;
          calisiyor = true; tara.disabled = true; tDurum.className = 'yn-durum'; tDurum.textContent = 'Tarama sürüyor…';
          istek('kadro-tara', a ? { adres: a } : {}).then(function (r) { return sonucBekle(r.istek); }).then(function (s) {
            calisiyor = false; tara.disabled = false;
            if (s.durum === 'hata') { tDurum.className = 'yn-durum hata'; tDurum.textContent = s.hata || 'Tarama başarısız oldu.'; yukle(true); return; }
            bildir('Tarama bitti: ' + (s.ozet || 'tamam')); yukle(true);
          }, function (e) { calisiyor = false; tara.disabled = false; tDurum.className = 'yn-durum hata'; tDurum.textContent = kadroHata(e); });
        });
      });
      /* 3) PDF yükle */
      var b3 = el('div', { class: 'yn-kadro-blok' }); icerik.appendChild(b3);
      b3.appendChild(el('h3', { class: 'yn-alt-baslik' }, 'PDF yükle (elle yedek yol)'));
      b3.appendChild(el('p', { class: 'yn-acik' }, 'Otomatik tarama olmazsa: ÖSYM’nin “Tercih Kılavuzu ve Tablolar” sayfasından şu PDF’leri indir ve hepsini birlikte seç: Tablo-1, Tablo-2, Tablo-3, üç “Nitelik Kodları” dosyası ve “Özel Koşullar”. “Genel Bilgiler” de eklersen tercih tarihleri de okunur. Sunucu dosyaları kontrol eder; yayınlamadan önce önizlemeyi görürsün.'));
      var dosya = el('input', { class: 'girdi yn-dosya', type: 'file', accept: 'application/pdf,.pdf', multiple: 'multiple' });
      var yukleDugme = el('button', { type: 'button', class: 'dugme ikinci' }, 'Yükle ve kontrol et'), yDurum = el('div', { class: 'yn-yukle-liste', role: 'status', 'aria-live': 'polite' });
      b3.appendChild(alanSatiri('ynKdDosya', 'PDF dosyaları', dosya));
      b3.appendChild(el('div', { class: 'dugmeler' }, yukleDugme)); b3.appendChild(yDurum);
      yukleDugme.addEventListener('click', function () {
        var L = [].slice.call(dosya.files || []);
        if (!L.length) { yDurum.textContent = 'Önce PDF dosyalarını seç.'; return; }
        if (calisiyor) return;
        calisiyor = true; yukleDugme.disabled = true; yDurum.textContent = '';
        var satirlar = L.map(function (f) { var s = el('p', { class: 'yn-yukle-satir' }, f.name + ' · bekliyor'); yDurum.appendChild(s); return s; });
        var zincir = Promise.resolve();
        L.forEach(function (f, i) {
          zincir = zincir.then(function () {
            var s = satirlar[i];
            if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { s.textContent = f.name + ' · PDF değil, atlandı'; s.className = 'yn-yukle-satir kotu'; return; }
            if (f.size > 20 * 1024 * 1024) { s.textContent = f.name + ' · 20 MB’tan büyük, atlandı'; s.className = 'yn-yukle-satir kotu'; return; }
            s.textContent = f.name + ' · yükleniyor…';
            return pdfYukle(f).then(function (r) { s.textContent = f.name + ' · sunucu okuyor…'; return sonucBekle(r.istek); }).then(function (r) {
              if (r.durum === 'hata') { s.textContent = f.name + ' · ' + (r.hata || 'okunamadı'); s.className = 'yn-yukle-satir kotu'; }
              else { s.textContent = f.name + ' · tanındı: ' + (PARCA_AD[r.sinif && r.sinif.parca] || 'dosya'); s.className = 'yn-yukle-satir iyi'; }
            }, function (e) { s.textContent = f.name + ' · ' + kadroHata(e); s.className = 'yn-yukle-satir kotu'; });
          });
        });
        zincir.then(function () { calisiyor = false; yukleDugme.disabled = false; bildir('Dosyalar kontrol edildi. Önizlemeye bak.'); yukle(true); });
      });
      if (j.taslak && j.taslak.length || (oz && oz.parcalar)) b3.appendChild(onizlemeCiz(j));
      /* 4) önceki döneme dön */
      if (j.onceki) {
        var b4 = el('div', { class: 'yn-kadro-blok' }); icerik.appendChild(b4);
        b4.appendChild(el('h3', { class: 'yn-alt-baslik' }, 'Önceki döneme dön'));
        b4.appendChild(el('p', { class: 'yn-acik' }, 'Yeni liste hatalıysa bir önceki yayına dönebilirsin. Dönüş de geri alınabilir (iki yayın yer değiştirir). Önceki yayın: dönem ' + (j.onceki.donem || '—') + ' · ' + sayiYaz(j.onceki.kadro) + ' kadro · ' + tarihKisa(j.onceki.sonGuncelleme) + '.'));
        var geri = el('button', { type: 'button', class: 'dugme sade' }, 'Önceki döneme dön'), gDurum = el('p', { class: 'yn-durum', role: 'status' });
        b4.appendChild(el('div', { class: 'dugmeler' }, geri)); b4.appendChild(gDurum);
        geri.addEventListener('click', function () {
          onayla('Önceki yayına dönülsün mü?', 'Şu an yayındaki liste (' + (y ? y.donem + ' · ' + sayiYaz(y.kadro) + ' kadro' : '—') + ') kaldırılır; yerine dönem ' + (j.onceki.donem || '—') + ' (' + sayiYaz(j.onceki.kadro) + ' kadro) yayınlanır. Masa hemen bu listeyi gösterir.', 'Önceki döneme dön', true).then(function (ok) {
            if (!ok) return; geri.disabled = true;
            istek('kadro-geri-al', {}).then(function () { bildir('Önceki döneme dönüldü.'); yukle(true); }, function (e) { geri.disabled = false; gDurum.className = 'yn-durum hata'; gDurum.textContent = kadroHata(e); });
          });
        });
      }
    }
    function onizlemeCiz(j) {
      var oz = j.onizleme || {}, kap = el('div', { class: 'yn-kadro-onizleme' });
      kap.appendChild(el('h4', { class: 'yn-alt-baslik2' }, 'Önizleme (henüz yayınlanmadı)'));
      var var_ = {}; (j.taslak || []).forEach(function (p) { var_[p.anahtar] = p; });
      kap.appendChild(el('ul', { class: 'yn-kadro-liste' }, PARCA_ZORUNLU.concat(var_.kilavuz ? ['kilavuz'] : []).map(function (a) {
        var p = var_[a];
        return el('li', null, el('span', null, PARCA_AD[a]), el('span', { class: 'yn-drm ' + (p ? 'etkin' : 'iptal') }, p ? 'Yüklendi' : 'Eksik'));
      })));
      var tab = oz.tablolar || {}, satirlar = Object.keys(tab).map(function (s) {
        var t = tab[s]; return [SEVIYE_AD[s] || s, sayiYaz(t.satir), sayiYaz(t.kontenjan), t.bagimsizSayim === t.satir && !t.sorunlu ? 'Tuttu' : 'Tutmadı'];
      });
      if (satirlar.length) kap.appendChild(tabloYap(['Tablo', 'Satır', 'Kontenjan', 'Kontrol'], satirlar, '', true));
      if (oz.donem) kap.appendChild(el('p', { class: 'yn-acik' }, 'Dönem ' + oz.donem + (oz.toplamKadro ? ' · toplam ' + sayiYaz(oz.toplamKadro) + ' kadro · ' + sayiYaz(oz.toplamKontenjan) + ' kontenjan' : '') + (oz.yayindaki ? ' · yayındaki: ' + oz.yayindaki.donem + ' (' + sayiYaz(oz.yayindaki.kadro) + ' kadro) yerine geçer' : '')));
      if (oz.hatalar && oz.hatalar.length) kap.appendChild(el('div', { class: 'yn-kadro-not kotu' }, el('b', null, 'Yayınlanamaz, çünkü:'), el('ul', { class: 'yn-uyari-liste' }, oz.hatalar.map(function (h) { return el('li', null, h); }))));
      if (oz.uyarilar && oz.uyarilar.length) kap.appendChild(el('div', { class: 'yn-kadro-not sari' }, el('b', null, 'Dikkat:'), el('ul', { class: 'yn-uyari-liste' }, oz.uyarilar.map(function (h) { return el('li', null, h); }))));
      var yay = el('button', { type: 'button', class: 'dugme ana' }, 'Yayınla'), vaz = el('button', { type: 'button', class: 'dugme sade' }, 'Vazgeç'), d2 = el('p', { class: 'yn-durum', role: 'status' });
      if (!oz.yayinlanabilir) yay.disabled = true;
      kap.appendChild(el('div', { class: 'dugmeler' }, yay, vaz)); kap.appendChild(d2);
      yay.addEventListener('click', function () {
        onayla('Bu liste yayınlansın mı?', 'Dönem ' + oz.donem + ' · ' + sayiYaz(oz.toplamKadro) + ' kadro. Masadaki “Merkezi atama” ekranı hemen bu listeyi gösterir. Yanlış çıkarsa “Önceki döneme dön” ile geri alabilirsin.', 'Yayınla', false).then(function (ok) {
          if (!ok) return; yay.disabled = true; d2.className = 'yn-durum'; d2.textContent = 'Yayınlanıyor…';
          istek('kadro-yayinla', { sha: oz.adaySha256 }).then(function () { bildir('Liste yayınlandı.'); yukle(true); }, function (e) { yay.disabled = false; d2.className = 'yn-durum hata'; d2.textContent = kadroHata(e); });
        });
      });
      vaz.addEventListener('click', function () {
        vaz.disabled = true;
        istek('kadro-vazgec', {}).then(function () { bildir('Yüklenen dosyalar silindi.'); yukle(true); }, function (e) { vaz.disabled = false; d2.className = 'yn-durum hata'; d2.textContent = kadroHata(e); });
      });
      return kap;
    }
    function yukle(sessiz) {
      return istek('kadro-durum', {}).then(function (j) { kart.hidden = false; ciz(j); }, function (e) {
        if (e && (e.kod === 404 || e.kod === 403)) { kartKaldir(kart); return; }
        kart.hidden = false; if (!sessiz) icerik.appendChild(el('p', { class: 'yn-bos' }, hataMetni(e)));
      });
    }
    yukle();
    return kart;
  }

  /* ---- soru panosu (14.12): onay kuyruğu, yayındakiler, süzgeç kelimeleri, aç/kapa ---- */
  var PANO_KONU = { kpss: 'KPSS', yks: 'YKS', lgs: 'LGS', ales: 'ALES', dgs: 'DGS', yds: 'YDS', genel: 'Genel' };
  var PANO_NEDEN = { kriz: 'Kendine zarar ifadesi', argo: 'Hafif argo', satis: 'Satış, reklam ya da kopya', siyaset: 'Siyasi ya da dinî tartışma', baglanti_olasi: 'Bağlantı olabilir', buyuk_harf: 'Tamamı büyük harf', tekrar: 'Aşırı tekrar', anlamsiz: 'Anlamsız metin', kisa: 'Çok kısa metin', benzer: 'Benzer metin', sikayet: '3 şikâyetle gizlendi' };
  function panoNeden(n) { return PANO_NEDEN[n] || n; }
  function panoOge(o, eylemler) {
    var ust = el('div', { class: 'yn-pano-ust' }, el('span', { class: 'yn-drm etkin' }, o.tur === 'yanit' ? 'Yanıt' : 'Soru'), o.konu ? el('span', { class: 'yn-drm' }, PANO_KONU[o.konu] || o.konu) : null);
    (o.neden || []).forEach(function (n) { ust.appendChild(el('span', { class: 'yn-drm ' + (n === 'kriz' || n === 'sikayet' ? 'iptal' : '') }, panoNeden(n))); });
    ust.appendChild(el('span', null, yerelYaz(o.zaman)));
    if (o.sikayet) ust.appendChild(el('span', null, o.sikayet + ' şikâyet'));
    var oge = el('article', { class: 'yn-pano-oge' }, ust);
    if (o.tur === 'yanit') oge.appendChild(el('p', { class: 'yn-pano-soru' }, 'Soru: ' + (o.soru_baslik || '#' + o.soru_id)));
    else oge.appendChild(el('h3', { class: 'yn-pano-baslik' }, o.baslik || ''));
    oge.appendChild(el('p', { class: 'yn-pano-metin' }, o.metin || ''));
    if ((o.neden || []).indexOf('kriz') >= 0) oge.appendChild(el('p', { class: 'yn-uyari' }, 'Gönderen bir destek mesajı gördü (yetişkine ya da rehber öğretmene anlat, acilde 112). Yayınlamadan önce dikkatle oku.'));
    oge.appendChild(el('div', { class: 'yn-pano-eylem' }, eylemler));
    return oge;
  }
  function panoRozet(n) {
    var b = document.querySelector('.yn-sekme [data-s="pano"]'); if (!b) return;
    var r = b.querySelector('.yn-rozet'); if (!r) { r = el('span', { class: 'yn-rozet' }); b.appendChild(r); }
    r.textContent = n ? String(n) : '';
  }
  function pano() {
    var k = $('ynPano'); k.textContent = '';
    var kurucu = ben.rol === 'kurucu';
    var yen = el('button', { type: 'button', class: 'dugme ikinci' }, 'Yenile'); yen.addEventListener('click', pano);
    k.appendChild(baslik('Soru panosu', 'Öğrencilerin hesapsız soru-cevap alanı. Her gönderi önce sunucudaki süzgeçten geçer; şüpheli olanlar burada senin kararını bekler.', yen));
    var izg = el('div', { class: 'yn-g2 yn-g2-esit' }); k.appendChild(izg);
    var durumKart = ekKart('Pano durumu'), sayacKart = ekKart('Sayılar');
    izg.appendChild(durumKart); izg.appendChild(sayacKart);
    var kuyrukKart = ekKart('Onay kuyruğu', 'Yayınlanmayı bekleyen gönderiler. 30 gün içinde karar verilmezse kendiliğinden silinir.'); kuyrukKart.classList.add('yn-tam'); izg.appendChild(kuyrukKart);
    var yayinKart = ekKart('Yayındaki gönderiler', 'Yayındaki her gönderi 365 gün sonra kendiliğinden silinir.'); yayinKart.classList.add('yn-tam'); izg.appendChild(yayinKart);
    var suzKart = kurucu ? ekKart('Süzgeç kelimeleri', 'Sunucudaki yerleşik listenin üstüne kendi kelimelerini ekle. Büyük küçük harf ve Türkçe karakter farkı aranmaz. Kelimenin sonuna * koyarsan o kelimeyle başlayan sözcükler de eşleşir.') : null;
    if (suzKart) { suzKart.classList.add('yn-tam'); izg.appendChild(suzKart); }

    function durumCiz(d) {
      durumKart.textContent = ''; durumKart.appendChild(el('h2', null, 'Pano durumu'));
      var acik = !!d.acik;
      var s = d.sinirlar || {};
      var anahtarB = el('button', { type: 'button', class: 'yn-sw', role: 'switch', 'aria-checked': acik ? 'true' : 'false', 'aria-label': 'Pano' }, el('span', { class: 'yn-sw-yol', 'aria-hidden': 'true' }, el('i')), el('span', { class: 'yn-sw-yazi' }, acik ? 'Pano: Açık' : 'Pano: Kapalı'));
      var durum = el('p', { class: 'yn-durum', role: 'status' });
      if (kurucu) {
        anahtarB.addEventListener('click', function () {
          var yeni = !acik;
          onayla(yeni ? 'Pano açılsın mı?' : 'Pano kapatılsın mı?', yeni ? 'Açınca masalarda pano bölümü görünür ve yeni gönderi alınır. Yazanlar 18 yaşından büyük olduklarını yalnız beyan eder; sunucu bunu doğrulayamaz.' : 'Masalarda pano görünmez ve yeni gönderi alınmaz. Mevcut gönderiler silinmez; yeniden açınca geri gelir.', yeni ? 'Panoyu aç' : 'Panoyu kapat', false).then(function (ok) {
            if (!ok) return;
            istek('pano-ac-kapa', { acik: yeni }).then(function () { bildir(yeni ? 'Pano açıldı.' : 'Pano kapatıldı.'); yukleDurum(); }, function (e) { durum.textContent = hataMetni(e); });
          });
        });
        durumKart.appendChild(el('div', { class: 'yn-sw-satir' }, anahtarB));
      } else {
        durumKart.appendChild(el('p', { class: 'yn-acik' }, 'Pano şu an ' + (acik ? 'açık' : 'kapalı') + '. Panoyu açıp kapatmayı yalnız kurucu yapar.'));
      }
      durumKart.appendChild(durum);
      durumKart.appendChild(el('details', { class: 'yn-pano-kural' }, el('summary', null, 'Panonun kuralları'), el('ul', { class: 'yn-uyari-liste' }, [
        'Hesap yok; yazan cihaz kimliğiyle sayılır. IP adresi kaydedilmez.',
        'Yazanlar 18 yaşından büyük olduğunu yalnız beyan eder; sunucu bunu doğrulayamaz. 18 yaşından küçükler yalnız okur.',
        'Cihaz başına saatte ' + (s.saat || 3) + ', günde ' + (s.gun || 10) + ' soru; yanıtlarda da aynı sınır.',
        'Başlık en çok ' + (s.baslik || 80) + ', soru ' + (s.soru || 1000) + ', yanıt ' + (s.yanit || 600) + ' karakter. Görünen ad hep “Bir öğrenci”.',
        'Telefon, e-posta, kimlik, IBAN, adres, bağlantı, etiket ve ağır küfür yayınlanmaz, kuyruğa da girmez.',
        'Hafif argo, kendine zarar ifadeleri, satış ve reklam, siyasi ya da dinî tartışma, aşırı tekrar ve benzer metin kuyruğa düşer.',
        (s.sikayet_esik || 3) + ' farklı cihaz şikâyet ederse gönderi gizlenir ve kuyruğa düşer.',
        'Reddedilen içerik saklanmaz; yalnız sayısı tutulur.'
      ].map(function (t) { return el('li', null, t); }))));
      var sc = d.sayac || {};
      sayacKart.textContent = ''; sayacKart.appendChild(el('h2', null, 'Sayılar'));
      sayacKart.appendChild(el('dl', { class: 'yn-dl' },
        [['Yayındaki soru', d.yayinda_soru], ['Yayındaki yanıt', d.yayinda_yanit], ['Onay bekleyen', d.kuyruk], ['Doğrudan yayınlanan (toplam)', sc.yayinlanan], ['Kesin reddedilen (toplam)', sc.red_toplam],
          ['  · bağlantı', sc.red_baglanti], ['  · etiket', sc.red_etiket], ['  · kişisel veri', sc.red_kisisel_veri], ['  · küfür', sc.red_kufur], ['Senin reddettiğin', sc.reddedilen_kurucu], ['Şikâyetle gizlenen', sc.sikayetle_gizlenen]]
          .map(function (r) { return el('div', null, el('dt', null, r[0].replace(/^ +/, '')), el('dd', null, sayiYaz(r[1]))); })));
      panoRozet(d.kuyruk || 0);
    }
    function yukleDurum() { return istek('pano-durum').then(function (d) { durumCiz(d); yukleKuyruk(); }, function (e) { durumKart.appendChild(el('p', { class: 'yn-bos' }, hataMetni(e))); }); }

    function yukleKuyruk() {
      istek('pano-kuyruk').then(function (j) {
        var L = j.kuyruk || [], liste = el('div', { class: 'yn-pano-liste' });
        kuyrukKart.textContent = ''; kuyrukKart.appendChild(el('h2', null, 'Onay kuyruğu' + (L.length ? ' · ' + L.length : '')));
        kuyrukKart.appendChild(el('p', { class: 'yn-acik' }, 'Yayınlanmayı bekleyen gönderiler. 30 gün içinde karar verilmezse kendiliğinden silinir.'));
        if (!L.length) { kuyrukKart.appendChild(el('p', { class: 'yn-bos' }, 'Onay bekleyen gönderi yok.')); return; }
        L.forEach(function (o) {
          var onay = el('button', { type: 'button', class: 'dugme ana', 'aria-label': 'Gönderi #' + o.id + ' yayınla' }, 'Yayınla'), red = el('button', { type: 'button', class: 'dugme ikinci', 'aria-label': 'Gönderi #' + o.id + ' reddet' }, 'Reddet');
          function karar(k2) { onay.disabled = red.disabled = true; return istek('pano-karar', { id: o.id, karar: k2 }).then(function () { bildir(k2 === 'onayla' ? 'Gönderi yayınlandı.' : 'Gönderi reddedildi ve silindi.'); yukleDurum(); if (k2 === 'onayla') yukleYayin(true); }, function (e) { onay.disabled = red.disabled = false; bildir(e && e.kod === 409 ? 'Gönderi artık kuyrukta değil.' : hataMetni(e)); if (e && (e.kod === 409 || e.kod === 404)) yukleDurum(); }); }
          onay.addEventListener('click', function () { karar('onayla'); });
          red.addEventListener('click', function () { onayla('Gönderi reddedilsin mi?', 'Gönderi kalıcı silinir ve içeriği saklanmaz; yalnız reddedilen sayısı artar.', 'Reddet', true).then(function (ok) { if (ok) karar('reddet'); }); });
          liste.appendChild(panoOge(o, [onay, red]));
        });
        kuyrukKart.appendChild(liste);
      }, function (e) { kuyrukKart.appendChild(el('p', { class: 'yn-bos' }, hataMetni(e))); });
    }

    var yayinSayfa = 1;
    function yukleYayin(bas) {
      if (bas) yayinSayfa = 1;
      istek('pano-liste', { sayfa: yayinSayfa }).then(function (j) {
        var L = j.gonderiler || [];
        if (yayinSayfa === 1 || !yayinKart.querySelector('.yn-pano-liste')) {
          yayinKart.textContent = ''; yayinKart.appendChild(el('h2', null, 'Yayındaki gönderiler'));
          yayinKart.appendChild(el('p', { class: 'yn-acik' }, 'Yayındaki her gönderi 365 gün sonra kendiliğinden silinir.' + (kurucu ? '' : ' Silmeyi yalnız kurucu yapar.')));
          yayinKart.appendChild(el('div', { class: 'yn-pano-liste' }));
          if (!L.length) { yayinKart.appendChild(el('p', { class: 'yn-bos' }, 'Yayında gönderi yok.')); return; }
        }
        var liste = yayinKart.querySelector('.yn-pano-liste');
        L.forEach(function (o) {
          var eylem = [];
          if (kurucu) {
            var sil = el('button', { type: 'button', class: 'dugme ikinci', 'aria-label': 'Gönderi #' + o.id + ' sil' }, 'Sil');
            sil.addEventListener('click', function () { onayla('Gönderi kalıcı silinsin mi?', (o.tur === 'soru' ? 'Soru ve altındaki bütün yanıtlar' : 'Yanıt') + ' kalıcı silinir; geri alınamaz. İşlem kaydına yalnız “gönderi #' + o.id + ' silindi” yazılır.', 'Kalıcı sil', true).then(function (ok) { if (!ok) return; sil.disabled = true; istek('pano-karar', { id: o.id, karar: 'sil' }).then(function () { bildir('Gönderi silindi.'); yukleDurum(); yukleYayin(true); }, function (e) { sil.disabled = false; bildir(hataMetni(e)); }); }); });
            eylem.push(sil);
          }
          liste.appendChild(panoOge(o, eylem));
        });
        var eski = yayinKart.querySelector('.yn-pano-daha'); if (eski) eski.remove();
        if (j.sonraki) { var daha = el('button', { type: 'button', class: 'dugme ikinci yn-pano-daha' }, 'Daha fazla göster'); daha.addEventListener('click', function () { yayinSayfa += 1; yukleYayin(false); }); yayinKart.appendChild(daha); }
      }, function (e) { yayinKart.appendChild(el('p', { class: 'yn-bos' }, hataMetni(e))); });
    }

    function suzgecCiz(j) {
      suzKart.textContent = ''; suzKart.appendChild(el('h2', null, 'Süzgeç kelimeleri'));
      suzKart.appendChild(el('p', { class: 'yn-acik' }, 'Sunucudaki yerleşik listenin üstüne kendi kelimelerini ekle. Büyük küçük harf ve Türkçe karakter farkı aranmaz. Kelimenin sonuna * koyarsan o kelimeyle başlayan sözcükler de eşleşir.'));
      var yer = j.yerlesik || {};
      suzKart.appendChild(el('p', { class: 'yn-acik' }, 'Yerleşik liste: ' + (yer.red || 0) + ' kesin red, ' + (yer.suphe || 0) + ' şüpheli kalıp. Senin eklediklerin: ' + (j.red || []).length + ' ve ' + (j.suphe || []).length + ' (en çok ' + (j.tavan || 200) + ' kelime).'));
      var kol = el('div', { class: 'yn-g2 yn-g2-esit yn-suz-ikili' });
      [['red', 'Kesin red', 'Gönderi yayınlanmaz, kuyruğa da girmez; gönderen sakin bir uyarı görür.'], ['suphe', 'Şüpheli', 'Gönderi kuyruğa düşer; sen karar verirsin.']].forEach(function (s) {
        var kutu = el('div', { class: 'yn-suz-kutu' }, el('h3', null, s[1]), el('p', { class: 'yn-acik' }, s[2]));
        var L = j[s[0]] || [];
        if (!L.length) kutu.appendChild(el('p', { class: 'yn-acik' }, 'Eklenmiş kelime yok.'));
        else {
          var ul = el('ul', { class: 'yn-kelimeler' });
          L.forEach(function (w) {
            var b = el('button', { type: 'button', class: 'yn-kelime', 'aria-label': 'Kelimeyi çıkar: ' + w }, el('span', null, w), el('span', { 'aria-hidden': 'true', class: 'yn-kelime-x' }, '×'));
            b.addEventListener('click', function () { istek('pano-suzgec', { islem: 'cikar', sinif: s[0], kelime: w }).then(function () { bildir('Kelime çıkarıldı.'); yukleSuzgec(); }, function (e) { bildir(hataMetni(e)); }); });
            ul.appendChild(el('li', null, b));
          });
          kutu.appendChild(ul);
        }
        kol.appendChild(kutu);
      });
      suzKart.appendChild(kol);
      var girdi = el('input', { class: 'girdi', type: 'text', maxlength: '40', autocomplete: 'off', spellcheck: 'false' }), sinif = el('select', { class: 'girdi' }, el('option', { value: 'red' }, 'Kesin red'), el('option', { value: 'suphe' }, 'Şüpheli'));
      var durum = el('p', { class: 'yn-durum', role: 'status' }), ekle = el('button', { type: 'button', class: 'dugme ana' }, 'Ekle');
      function ekleGonder() {
        var w = girdi.value.trim(); if (w.length < 2) { durum.textContent = 'En az 2 karakterlik bir kelime yaz.'; return; }
        ekle.disabled = true;
        istek('pano-suzgec', { islem: 'ekle', sinif: sinif.value, kelime: w }).then(function () { bildir('Kelime eklendi.'); yukleSuzgec(); }, function (e) { ekle.disabled = false; durum.textContent = e && e.message === 'kelime' ? 'Kelime yalnız harf, rakam, boşluk ve sonda * içerebilir (2-40 karakter).' : e && e.message === 'dolu' ? 'Liste dolu; önce bir kelime çıkar.' : hataMetni(e); });
      }
      ekle.addEventListener('click', ekleGonder);
      girdi.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ekleGonder(); } });
      suzKart.appendChild(el('div', { class: 'yn-form-izgara' }, alanSatiri('ynSuzKelime', 'Yeni kelime', girdi), alanSatiri('ynSuzSinif', 'Sınıf', sinif)));
      suzKart.appendChild(el('div', { class: 'dugmeler' }, ekle)); suzKart.appendChild(durum);
    }
    function yukleSuzgec() { if (!suzKart) return; istek('pano-suzgec', { islem: 'liste' }).then(suzgecCiz, function (e) { suzKart.appendChild(el('p', { class: 'yn-bos' }, hataMetni(e))); }); }

    yukleDurum(); yukleYayin(true); yukleSuzgec();
  }

  /* ---- kurucu uyarıları: bekleyen uyarılar şeridi (Genel bakış) + bu cihaza uyarı gönder (Güvenlik) ---- */
  var UYARI_GIT = { pano_kuyruk: ['pano', 'Panoyu aç'], pano_gizli: ['pano', 'Panoyu aç'], kadro_hata: ['icerik', 'İçeriği aç'], mesaj: ['mesaj', 'Mesajları aç'], yedek_hata: ['', 'Sunucu ve yedek'] };
  function uyariSeridi(hedef) {
    istek('uyari-liste').then(function (j) {
      var L = (j.uyarilar || []).filter(function (u) { return !u.okundu; });
      if (!L.length || aktif !== 'genel') return;
      var kart = el('section', { class: 'kart yn-uyari-kart yn-uyari-serit', role: 'region', 'aria-label': 'Bekleyen uyarılar' }, el('h2', null, 'Bekleyen uyarılar · ' + L.length));
      var ul = el('ul', { class: 'yn-uyari-sira' });
      L.forEach(function (u) {
        var git = UYARI_GIT[u.tur] || ['', ''], eylemler = [];
        if (git[0]) { var g = el('button', { type: 'button', class: 'dugme ikinci' }, git[1]); g.addEventListener('click', function () { istek('uyari-okundu', { id: u.id }).then(function () { sekme(git[0]); }, function () { sekme(git[0]); }); }); eylemler.push(g); }
        var ok = el('button', { type: 'button', class: 'dugme sade' }, 'Okundu'); ok.addEventListener('click', function () { ok.disabled = true; istek('uyari-okundu', { id: u.id }).then(function () { var li = ok.closest('li'); if (li) li.remove(); if (!ul.children.length) kart.remove(); }, function (e) { ok.disabled = false; bildir(hataMetni(e)); }); });
        eylemler.push(ok);
        ul.appendChild(el('li', { class: 'yn-uyari-oge' }, el('div', { class: 'yn-uyari-yazi' }, el('strong', null, u.metin + (u.adet > 1 ? ' (' + u.adet + ')' : '')), el('span', { class: 'yn-acik' }, ' · ' + yerelYaz(u.son))), el('div', { class: 'yn-pano-eylem' }, eylemler)));
      });
      kart.appendChild(ul);
      if (L.length > 1) { var hepsi = el('button', { type: 'button', class: 'dugme sade' }, 'Hepsini okundu yap'); hepsi.addEventListener('click', function () { istek('uyari-okundu', { hepsi: true }).then(function () { kart.remove(); }, function (e) { bildir(hataMetni(e)); }); }); kart.appendChild(el('div', { class: 'dugmeler' }, hepsi)); }
      hedef.parentNode.insertBefore(kart, hedef.nextSibling);
    }, function () { /* uç yok ya da yetki yok: şerit çıkmaz */ });
  }
  function b64Dizi(b) { var p = '='.repeat((4 - b.length % 4) % 4), r = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')), a = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a; }
  function cihazTahmin() {
    var u = navigator.userAgent || '';
    var tur = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android telefon' : /Windows/.test(u) ? 'Windows bilgisayar' : /Macintosh/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux bilgisayar' : 'Cihaz';
    var tr = /Edg\//.test(u) ? 'Edge' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : '';
    return tur + (tr ? ' · ' + tr : '');
  }
  function swEtkin(kayit) {
    if (kayit.active) return Promise.resolve(kayit);
    var sw = kayit.installing || kayit.waiting;
    return new Promise(function (coz, red) { if (!sw) { red(new Error('sw')); return; } sw.addEventListener('statechange', function () { if (sw.state === 'activated') coz(kayit); else if (sw.state === 'redundant') red(new Error('sw')); }); });
  }
  function uyariCihazKart() {
    var kart = ekKart('Kurucu uyarıları', 'Önemli bir şey olunca (panoda onay bekleyen gönderi, merkezi atama hatası, yeni mesaj, yedek hatası) bu cihaza anında bildirim gelir. Bildirimde içerik yazmaz; yalnız “panelde bakman gereken bir şey var” der, dokununca panel açılır.');
    var durum = el('p', { class: 'yn-durum', role: 'status', 'aria-live': 'polite' }), liste = el('div');
    var ad = el('input', { class: 'girdi', type: 'text', maxlength: '60', value: cihazTahmin(), 'aria-label': 'Bu cihazın adı' });
    var deneme = el('button', { type: 'button', class: 'dugme ikinci', hidden: 'hidden' }, 'Deneme bildirimi gönder');
    var ac = el('button', { type: 'button', class: 'dugme ana' }, 'Bu cihaza uyarı gönder'), kapat = el('button', { type: 'button', class: 'dugme ikinci', hidden: 'hidden' }, 'Bu cihazda uyarıyı kapat');
    var destek = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    var mevcut = null;
    function sec() { return destek ? navigator.serviceWorker.getRegistration('/yonetim/').then(function (r) { return r && r.pushManager ? r.pushManager.getSubscription() : null; }).catch(function () { return null; }) : Promise.resolve(null); }
    function goster(ozel) {
      sec().then(function (s) {
        mevcut = s; ac.hidden = !!s; kapat.hidden = !s; deneme.hidden = !s; ad.disabled = !!s;
        if (!destek) durum.textContent = /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone ve iPad’de uyarı yalnız ana ekrana eklenmiş panelde çalışır. Chrome’da sağ üstteki Paylaş › Ana Ekrana Ekle (Safari’de alttaki Paylaş › Ana Ekrana Ekle), sonra paneli ana ekrandaki simgeden aç.' : 'Bu tarayıcı uyarı bildirimini desteklemiyor.';
        else if (s) durum.textContent = 'Bu cihazda uyarı açık.';
        else if (window.Notification && Notification.permission === 'denied') durum.textContent = 'Tarayıcıda bu site için bildirim izni kapalı. Adres çubuğundaki kilit simgesinden izin ver.';
        else durum.textContent = 'Bu cihazda uyarı kapalı.';
        if (!destek) ac.disabled = true;
        if (ozel) durum.textContent = ozel;
        durum.className = 'yn-durum' + (ozel ? ' hata' : '');
        listele();
      });
    }
    function listele() {
      istek('uyari-abone', { islem: 'liste', endpoint: mevcut ? mevcut.endpoint : undefined }).then(function (j) {
        var satirlar = (j.aboneler || []).map(function (a) {
          var b = el('button', { type: 'button', class: 'dugme sade', 'aria-label': 'Cihazı kaldır: ' + (a.cihaz_adi || 'adsız') }, 'Kaldır');
          b.addEventListener('click', function () { onayla('Cihaz kaldırılsın mı?', '“' + (a.cihaz_adi || 'Adsız cihaz') + '” artık uyarı almaz.', 'Kaldır', true).then(function (ok) { if (!ok) return; var bu = a.bu && mevcut; (bu ? mevcut.unsubscribe().catch(function () {}) : Promise.resolve()).then(function () { return istek('uyari-abone', { islem: 'kaldir', id: a.id }); }).then(function () { bildir('Cihaz kaldırıldı.'); goster(); }, function (e) { bildir(hataMetni(e)); }); }); });
          return [(a.cihaz_adi || 'Adsız cihaz') + (a.bu ? ' (bu cihaz)' : ''), a.ad, yerelYaz(a.olusturma), a.son_gonderim ? yerelYaz(a.son_gonderim) : '—', b];
        });
        liste.textContent = ''; liste.appendChild(el('h3', null, 'Uyarı alan cihazlar')); liste.appendChild(tabloYap(['Cihaz', 'Hesap', 'Eklendi', 'Son uyarı', ''], satirlar, 'Henüz uyarı alan cihaz yok.'));
      }, function (e) { liste.textContent = ''; if (e && e.kod !== 404) liste.appendChild(el('p', { class: 'yn-bos' }, e && e.message === 'kapali' ? 'Bildirim anahtarı sunucuda kurulu değil.' : hataMetni(e))); });
    }
    ac.addEventListener('click', function () {
      ac.disabled = true; durum.textContent = 'İzin isteniyor…';
      Notification.requestPermission().then(function (izin) {
        if (izin !== 'granted') throw new Error('izin');
        return navigator.serviceWorker.register('/yonetim/sw-uyari.js', { scope: '/yonetim/' });
      }).then(swEtkin).then(function (kayit) {
        return fetch(KOK + 'bildirim/anahtar', { cache: 'no-store', credentials: 'omit' }).then(function (y) { if (!y.ok) throw new Error('anahtar'); return y.json(); }).then(function (a) {
          return kayit.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64Dizi(a.anahtar) });
        });
      }).then(function (s) { return istek('uyari-abone', { islem: 'ekle', endpoint: s.endpoint, cihaz_adi: ad.value.trim() || cihazTahmin() }).catch(function (e) { return s.unsubscribe().catch(function () {}).then(function () { throw e; }); }); })
        .then(function () { bildir('Bu cihaza uyarı açıldı.'); ac.disabled = false; goster(); }, function (e) {
          ac.disabled = false;
          goster(e && e.message === 'izin' ? 'Bildirim izni verilmedi.' : e && (e.message === 'anahtar' || e.message === 'kapali') ? 'Sunucuda bildirim anahtarı kurulu değil.' : e && e.kod ? hataMetni(e) : 'Uyarı açılamadı. Tarayıcı bu cihazda bildirime izin vermiyor olabilir.');
        });
    });
    deneme.addEventListener('click', function () {
      deneme.disabled = true; durum.className = 'yn-durum'; durum.textContent = 'Gönderiliyor…';
      istek('uyari-abone', { islem: 'deneme' }).then(function (j) {
        durum.textContent = 'Deneme gönderildi (' + j.cihaz + ' cihaz). Bir dakika içinde bildirim gelmeli; panel açıksa uygulamadan çık, kilit ekranına bak.';
        setTimeout(function () { deneme.disabled = false; listele(); }, 15000);
      }, function (e) { deneme.disabled = false; durum.className = 'yn-durum hata'; durum.textContent = e && e.message === 'cihaz_yok' ? 'Bu hesapta uyarı alan cihaz yok.' : hataMetni(e); });
    });
    kapat.addEventListener('click', function () {
      if (!mevcut) return; kapat.disabled = true; var ep = mevcut.endpoint;
      mevcut.unsubscribe().catch(function () {}).then(function () { return istek('uyari-abone', { islem: 'kaldir', endpoint: ep }).catch(function (e) { if (!(e && e.kod === 404)) throw e; }); }).then(function () { kapat.disabled = false; bildir('Bu cihazda uyarı kapatıldı.'); goster(); }, function (e) { kapat.disabled = false; durum.textContent = hataMetni(e); });
    });
    kart.appendChild(alanSatiri('ynUyariAd', 'Bu cihazın adı', ad));
    kart.appendChild(el('div', { class: 'dugmeler' }, ac, deneme, kapat)); kart.appendChild(durum); kart.appendChild(liste);
    goster();
    return kart;
  }

  /* ---------- başlat ---------- */
  $('ynForm').addEventListener('submit', sifreGiris);
  $('ynForm2').addEventListener('submit', kodGiris);
  $('ynGeri2').addEventListener('click', ikinciGeri);
  $('ynAnahtarGir').addEventListener('click', anahtarGiris);
  $('ynAnahtar').addEventListener('keydown', function (e) { if (e.key === 'Enter') anahtarGiris(); });
  $('ynSifreForm').addEventListener('submit', sifreKaydet);
  $('ynYeni').addEventListener('input', gucCiz);
  $('ynSifreAc').addEventListener('click', function () { sifreKartAc(false); });
  $('ynSifreVazgec').addEventListener('click', sifreKartKapat);
  [].forEach.call(document.querySelectorAll('.yn-goster'), function (b) { b.addEventListener('click', function () { var i = $(b.getAttribute('data-hedef')); var acik = i.type === 'password'; i.type = acik ? 'text' : 'password'; b.textContent = acik ? 'Gizle' : 'Göster'; b.setAttribute('aria-label', acik ? 'Şifreyi gizle' : 'Şifreyi göster'); i.focus(); }); });
  $('ynCikis').addEventListener('click', cikis);
  [].forEach.call(document.querySelectorAll('.yn-sekme button'), function (b) { b.addEventListener('click', function () { sekme(b.getAttribute('data-s')); }); });
  menuKur();
  sunucuBasla();
  if (anahtar()) istek('ben').then(ac, function () { try { sessionStorage.removeItem(ANAHTAR); } catch (e) { /* yok say */ } $('ynKullanici').focus(); });
  else $('ynKullanici').focus();
  void ADR; void sunucuDurumu;
})();
