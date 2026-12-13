/* Kahyon Çalışma Masası · yönetim paneli (13.12).
   Giriş: ad + şifre (12 saatlik oturum) ya da yönetici anahtarı. Oturum/anahtar yalnız bu sekmede (sessionStorage) tutulur; her istekte Authorization başlığıyla gider.
   Sunucu anahtarın yalnız SHA-256 özetini tutar; roller: kurucu (her şey) · destek (yalnız mesajlar). Her değişiklik sunucuda işlem kaydına yazılır.
   Mesaj metinleri yalnız textContent ile çizilir (kod olarak çalışmaz). */
(function () {
  'use strict';
  var KOK = 'https://api.kahyonmasa.com.tr/v1/';
  /* yalnız yerel denemede (localhost) ?api= ile başka sunucu */
  try { var q = new URLSearchParams(location.search).get('api'); if (q && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^http:\/\/127\.0\.0\.1:\d+$/.test(q)) KOK = q + '/v1/'; } catch (e) { /* yok say */ }
  var API = KOK + 'yonetim/', ANAHTAR = 'km_yonetim', ADR = 'calisma@kahyon.com.tr';
  var TUR = { soru: 'Soru', oneri: 'Öneri', calismiyor: 'Sorun · çalışmıyor', gorunum: 'Sorun · görünüm', kayip: 'Sorun · kayıt kaybı', baska: 'Sorun · başka' };
  var DURUM = { yeni: 'Yeni', okundu: 'Okundu', cevaplandi: 'Cevaplandı' };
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
  var ben = null, mesajKip = 'acik', turSuz = '', sonMesajlar = [];
  function $(id) { return document.getElementById(id); }
  function el(ad, oz, ic) {
    var e = document.createElement(ad);
    if (oz) Object.keys(oz).forEach(function (k) { if (oz[k] != null && oz[k] !== false) e.setAttribute(k, oz[k]); });
    [].slice.call(arguments, 2).forEach(function ekle(c) { if (c == null || c === false) return; if (Array.isArray(c)) { c.forEach(ekle); return; } e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c); });
    return e;
  }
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
  function anahtarGiris() {
    var g = $('ynAnahtar').value.trim();
    if (!/^[A-Za-z0-9]{20,80}$/.test(g)) { durumYaz('ynGirisDurum', 'Anahtar doğru görünmüyor.', true); return; }
    try { sessionStorage.setItem(ANAHTAR, g); } catch (e) { /* yok say */ }
    durumYaz('ynGirisDurum', 'Kontrol ediliyor…');
    istek('ben').then(function (j) { $('ynAnahtar').value = ''; ac(j); }, function (e) {
      try { sessionStorage.removeItem(ANAHTAR); } catch (x) { /* yok say */ }
      durumYaz('ynGirisDurum', e && e.kod === 401 ? 'Anahtar geçersiz ya da kapatılmış.' : hataMetni(e), true);
    });
  }
  function ac(j) {
    ben = j; $('ynGiris').hidden = true; $('ynPanel').hidden = false; $('ynKim').hidden = false;
    document.body.classList.add('yn-icerde');
    $('ynAd').textContent = j.ad + ' · ' + (j.rol === 'kurucu' ? 'kurucu' : 'destek');
    [].forEach.call(document.querySelectorAll('.yn-sekme [data-rol]'), function (b) { b.hidden = b.getAttribute('data-rol') !== ben.rol && ben.rol !== 'kurucu'; });
    sekme('mesaj');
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
    durumYaz('ynSifreDurum', ''); $('ynPanel').parentNode.insertBefore(k, $('ynPanel'));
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

  function sekme(s) {
    [].forEach.call(document.querySelectorAll('.yn-sekme button'), function (b) { if (b.getAttribute('data-s') === s) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('ynMesaj').hidden = s !== 'mesaj'; $('ynSayi').hidden = s !== 'sayi'; $('ynKayit').hidden = s !== 'kayit'; $('ynArac').hidden = s !== 'arac';
    if (s === 'mesaj') mesajlar(); else if (s === 'sayi') sayilar(); else if (s === 'arac') araclar(); else kayit();
  }

  /* ---------- mesajlar ---------- */
  function mesajlar() {
    var k = $('ynMesaj'); k.textContent = ''; k.appendChild(el('p', { class: 'yn-acik' }, 'Yükleniyor…'));
    istek('mesajlar', { durum: mesajKip === 'hepsi' ? 'hepsi' : 'acik' }).then(function (j) {
      sonMesajlar = j.mesajlar || []; $('ynYeniSay').textContent = (j.sayilar && j.sayilar.yeni) ? String(j.sayilar.yeni) : '';
      mesajCiz();
    }, function (e) { k.textContent = ''; k.appendChild(el('p', { class: 'yn-bos' }, hataMetni(e))); });
  }
  function cip(ad, basili, f) { var b = el('button', { type: 'button', class: 'yn-cip', 'aria-pressed': basili ? 'true' : 'false' }, ad); b.addEventListener('click', f); return b; }
  function mesajCiz() {
    var k = $('ynMesaj'); k.textContent = '';
    var arac = el('div', { class: 'yn-arac' },
      cip('Açık olanlar', mesajKip === 'acik', function () { mesajKip = 'acik'; mesajlar(); }),
      cip('Hepsi (son 300)', mesajKip === 'hepsi', function () { mesajKip = 'hepsi'; mesajlar(); }),
      el('span', { class: 'yn-acik' }, '·'),
      cip('Tüm türler', !turSuz, function () { turSuz = ''; mesajCiz(); }),
      cip('Sorular', turSuz === 'soru', function () { turSuz = 'soru'; mesajCiz(); }),
      cip('Öneriler', turSuz === 'oneri', function () { turSuz = 'oneri'; mesajCiz(); }),
      cip('Sorunlar', turSuz === 'sorun', function () { turSuz = 'sorun'; mesajCiz(); }),
      cip('Yenile', false, mesajlar));
    k.appendChild(arac);
    var L = sonMesajlar.filter(function (m) { return !turSuz || (turSuz === 'sorun' ? !/^(soru|oneri)$/.test(m.tur) : m.tur === turSuz); });
    if (!L.length) { k.appendChild(el('p', { class: 'yn-bos' }, mesajKip === 'acik' ? 'Bekleyen mesaj yok.' : 'Mesaj yok.')); return; }
    var liste = el('div', { class: 'yn-liste' });
    L.forEach(function (m) { liste.appendChild(mesajKart(m)); });
    k.appendChild(liste);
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
      var konu = 'Kahyon Çalışma Masası · ' + (m.tur === 'soru' ? 'sorunuzun cevabı' : m.tur === 'oneri' ? 'öneriniz' : 'bildirdiğiniz sorun');
      var a = el('a', { class: 'dugme ana' }, 'E-postayla cevapla');
      sablonSec = el('select', { class: 'girdi', 'aria-label': 'Hazır cevap' });
      Object.keys(SABLON).forEach(function (k) { sablonSec.appendChild(el('option', { value: k }, SABLON[k][0])); });
      function bagla() { var s = SABLON[sablonSec.value] || SABLON.bos; var govde = 'Merhaba,\n\n' + s[1] + '\n\nKahyon Çalışma Masası ekibi\n\n—\nYazdığınız (' + m.zaman + '):\n' + m.metin; a.setAttribute('href', 'mailto:' + m.iletisim + '?subject=' + encodeURIComponent(konu) + '&body=' + encodeURIComponent(govde)); }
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
        m.ilgilenen ? el('span', null, 'ilgilenen: ' + m.ilgilenen) : null),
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
    var k = $('ynSayi'); k.textContent = ''; k.appendChild(el('p', { class: 'yn-acik' }, 'Yükleniyor…'));
    istek('ozet').then(function (j) {
      k.textContent = '';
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
      k.appendChild(el('h2', null, 'Son 30 gün'));
      k.appendChild(grafik(G));
      var su = j.sunucu || {}, vb = su.veri_mb || {};
      k.appendChild(el('h2', null, 'Sunucu'));
      k.appendChild(el('div', { class: 'yn-kartlar' }, sayi(su.bos_disk_gb == null ? null : su.bos_disk_gb + ' GB', 'Boş disk'), sayi(su.calisma_saat == null ? null : su.calisma_saat + ' sa', 'Kesintisiz çalışma'), sayi(Object.keys(vb).reduce(function (s, a) { return s + vb[a]; }, 0).toFixed(1) + ' MB', 'Toplam veri (kilitli kasalar dahil)')));
      k.appendChild(el('p', { class: 'yn-acik' }, 'Sayılar kişi değil cihazdır: aynı öğrenci telefonda ve bilgisayarda açarsa 2 sayılır, tarayıcı verisini silen yeniden "ilk kez" sayılır. Kimlik, IP ya da cihaz bilgisi tutulmaz; yalnız günlük toplamlar.'));
    }, function (e) { k.textContent = ''; k.appendChild(el('p', { class: 'yn-bos' }, hataMetni(e))); });
  }

  /* Son 30 gün grafiği: her zaman 30 gün (veri olmayan gün 0), ölçü seçilebilir, bugün vurgulu, çubuklar sırayla büyür. */
  function grafik(G) {
    var harita = {}; G.forEach(function (x) { if (x && x.gun) harita[x.gun] = x; });
    var gunler = [], d = new Date();
    for (var i = 29; i >= 0; i--) { var z = new Date(d.getFullYear(), d.getMonth(), d.getDate() - i); var iso = z.getFullYear() + '-' + ('0' + (z.getMonth() + 1)).slice(-2) + '-' + ('0' + z.getDate()).slice(-2); gunler.push({ iso: iso, z: z, v: harita[iso] || {} }); }
    var OLCU = [['acilis', 'Masayı açan cihaz'], ['yeni', 'İlk kez açan'], ['odak', 'Odak oturumu']];
    var secili = 'acilis';
    var kap = el('div', { class: 'yn-grafik-kap' });
    var cipler = el('div', { class: 'yn-arac', role: 'group', 'aria-label': 'Grafikte gösterilen' });
    var ozet = el('p', { class: 'yn-grafik-ozet', 'aria-live': 'polite' });
    var alan = el('div', { class: 'yn-grafik2', role: 'img' });
    var ipucu = el('div', { class: 'yn-ipucu', hidden: 'hidden' });
    var AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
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

  /* ---------- araçlar (kurucu): duyuru, ücretsiz kod, yöneticiler ---------- */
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
  function araclar() {
    var k = $('ynArac'); k.textContent = '';
    /* duyuru */
    var dk = el('section', { class: 'kart', style: null }); dk.appendChild(el('h2', null, 'Masaya duyuru'));
    dk.appendChild(el('p', { class: 'yn-acik' }, 'Bütün masaların üstünde kısa bir şerit olarak görünür (bakım, yenilik, ileride ücret duyurusu gibi). Öğrenci kapatabilir. En çok 280 harf.'));
    var dm = el('textarea', { class: 'girdi yn-not', maxlength: '280', 'aria-label': 'Duyuru metni' });
    var tb = el('select', { class: 'girdi', 'aria-label': 'Duyuru türü' }, el('option', { value: 'bilgi' }, 'Bilgi'), el('option', { value: 'uyari' }, 'Uyarı (bakım vb.)'));
    var dd = el('p', { class: 'yn-durum', role: 'status' });
    fetch(KOK + 'duyuru', { cache: 'no-store', credentials: 'omit' }).then(function (y) { return y.json(); }).then(function (j) { if (j && j.metin) { dm.value = j.metin; tb.value = j.tur || 'bilgi'; dd.textContent = 'Yayında (' + j.zaman + ').'; } else dd.textContent = 'Şu an duyuru yok.'; }, function () { });
    var yay = el('button', { type: 'button', class: 'dugme ana' }, 'Yayınla'), kal = el('button', { type: 'button', class: 'dugme sade' }, 'Duyuruyu kaldır');
    yay.addEventListener('click', function () { if (dm.value.trim().length < 3) { dd.textContent = 'Önce metni yaz.'; return; } istek('duyuru', { metin: dm.value.trim(), tur: tb.value }).then(function () { dd.textContent = 'Yayınlandı. Masalar bir sonraki açılışta görür.'; }, function (e) { dd.textContent = hataMetni(e); }); });
    kal.addEventListener('click', function () { istek('duyuru', { metin: '' }).then(function () { dm.value = ''; dd.textContent = 'Duyuru kaldırıldı.'; }, function (e) { dd.textContent = hataMetni(e); }); });
    dk.appendChild(dm); dk.appendChild(tb); dk.appendChild(el('div', { class: 'dugmeler' }, yay, kal)); dk.appendChild(dd); k.appendChild(dk);
    /* ücretsiz kod */
    var kk = el('section', { class: 'kart' }); kk.appendChild(el('h2', null, 'Ücretsiz kod üret'));
    kk.appendChild(el('p', { class: 'yn-acik' }, 'Okul ya da rehber öğretmen için tek kullanımlık kodlar. Kodlar yalnız şimdi gösterilir; sunucuda yalnız özetleri kalır, kimin kullandığı tutulmaz.'));
    var ad = el('input', { class: 'girdi', type: 'number', min: '1', max: '200', value: '10', 'aria-label': 'Kaç kod' }), pk = el('input', { class: 'girdi', type: 'text', maxlength: '40', placeholder: 'Paket adı (ör. ataturk-lisesi-aralik)', 'aria-label': 'Paket adı' });
    var kc = el('div'), ku = el('button', { type: 'button', class: 'dugme ana' }, 'Üret');
    ku.addEventListener('click', function () { ku.disabled = true; istek('kod-uret', { adet: +ad.value || 10, paket: pk.value.trim() }).then(function (j) { ku.disabled = false; kc.textContent = ''; var m = j.kodlar.join('\n'); kc.appendChild(el('pre', { class: 'yn-cihaz' }, m)); kc.appendChild(kopyaDugme(m)); }, function (e) { ku.disabled = false; kc.textContent = hataMetni(e); }); });
    kk.appendChild(ad); kk.appendChild(pk); kk.appendChild(el('div', { class: 'dugmeler' }, ku)); kk.appendChild(kc); k.appendChild(kk);
    /* yöneticiler */
    var yk = el('section', { class: 'kart' }); yk.appendChild(el('h2', null, 'Ekip (yönetici anahtarları)'));
    yk.appendChild(el('p', { class: 'yn-acik' }, 'Destek: yalnız mesajları görür ve cevaplar. Kurucu: her şeyi görür. Anahtar yalnız bir kez gösterilir; kişiye güvenli yoldan ilet. Ayrılan kişinin anahtarını kapat.'));
    var ya = el('input', { class: 'girdi', type: 'text', maxlength: '40', placeholder: 'Ad (ör. ayse)', 'aria-label': 'Ad' });
    var yr = el('select', { class: 'girdi', 'aria-label': 'Rol' }, el('option', { value: 'destek' }, 'Destek'), el('option', { value: 'kurucu' }, 'Kurucu'));
    var yc = el('div'), ye = el('button', { type: 'button', class: 'dugme ana' }, 'Anahtar oluştur'), yi = el('button', { type: 'button', class: 'dugme sade' }, 'Bu adın anahtarını kapat');
    ye.addEventListener('click', function () { var ad = ya.value.trim(); if (!ad) { yc.textContent = 'Önce adı yaz.'; return; } onayla(ad + ' için yeni anahtar', 'Bu ad zaten varsa eski anahtarı ve şifresi hemen geçersiz olur; kişi yeni anahtarla girip şifresini yeniden belirler. Anahtar yalnız bir kez gösterilecek.', 'Anahtarı oluştur', false).then(function (ok) { if (!ok) return; istek('yonetici', { islem: 'ekle', ad: ad, rol: yr.value }).then(function (j) { yc.textContent = ad + ' için anahtar oluşturuldu.'; anahtarGoster(ad, j.anahtar); }, function (e) { yc.textContent = e && e.message === 'ad' ? 'Ad yalnız harf, rakam, - _ . içerebilir.' : hataMetni(e); }); }); });
    yi.addEventListener('click', function () { var ad = ya.value.trim(); if (!ad) { yc.textContent = 'Önce adı yaz.'; return; } onayla(ad + ' kapatılsın mı?', ad + ' adlı yöneticinin anahtarı ve şifresi kapatılır; panele bir daha giremez. Gerekirse sonra yeni anahtar verilebilir.', 'Kapat', true).then(function (ok) { if (!ok) return; istek('yonetici', { islem: 'iptal', ad: ad }).then(function () { yc.textContent = ad + ' kapatıldı.'; }, function (e) { yc.textContent = e && e.message === 'kendini' ? 'Kendi anahtarını buradan kapatamazsın.' : hataMetni(e); }); }); });
    yk.appendChild(ya); yk.appendChild(yr); yk.appendChild(el('div', { class: 'dugmeler' }, ye, yi)); yk.appendChild(yc); k.appendChild(yk);
  }

  /* ---------- işlem kaydı (kurucu) ---------- */
  function kayit() {
    var k = $('ynKayit'); k.textContent = ''; k.appendChild(el('p', { class: 'yn-acik' }, 'Yükleniyor…'));
    istek('islemler').then(function (j) {
      k.textContent = '';
      k.appendChild(el('h2', null, 'Yöneticiler'));
      var t1 = el('table', { class: 'yn-tablo' }, el('thead', null, el('tr', null, el('th', null, 'Ad'), el('th', null, 'Rol'), el('th', null, 'Eklenme'), el('th', null, 'Durum'))));
      var b1 = el('tbody'); (j.yoneticiler || []).forEach(function (y) { b1.appendChild(el('tr', null, el('td', null, y.ad), el('td', null, y.rol), el('td', null, y.olusturma), el('td', null, y.iptal ? 'iptal' : 'etkin'))); });
      t1.appendChild(b1); k.appendChild(t1);
      k.appendChild(el('p', { class: 'yn-acik' }, 'Yeni yönetici eklemek ya da kapatmak için: Araçlar › Ekip.'));
      k.appendChild(el('h2', null, 'Son işlemler'));
      var t2 = el('table', { class: 'yn-tablo' }, el('thead', null, el('tr', null, el('th', null, 'Zaman'), el('th', null, 'Kim'), el('th', null, 'İşlem'))));
      var b2 = el('tbody'); (j.islemler || []).forEach(function (x) { b2.appendChild(el('tr', null, el('td', null, x.zaman), el('td', null, x.ad), el('td', null, x.islem))); });
      t2.appendChild(b2); k.appendChild(t2);
    }, function (e) { k.textContent = ''; k.appendChild(el('p', { class: 'yn-bos' }, hataMetni(e))); });
  }

  /* ---------- başlat ---------- */
  $('ynForm').addEventListener('submit', sifreGiris);
  $('ynAnahtarGir').addEventListener('click', anahtarGiris);
  $('ynAnahtar').addEventListener('keydown', function (e) { if (e.key === 'Enter') anahtarGiris(); });
  $('ynSifreForm').addEventListener('submit', sifreKaydet);
  $('ynYeni').addEventListener('input', gucCiz);
  $('ynSifreAc').addEventListener('click', function () { sifreKartAc(false); });
  $('ynSifreVazgec').addEventListener('click', sifreKartKapat);
  [].forEach.call(document.querySelectorAll('.yn-goster'), function (b) { b.addEventListener('click', function () { var i = $(b.getAttribute('data-hedef')); var acik = i.type === 'password'; i.type = acik ? 'text' : 'password'; b.textContent = acik ? 'Gizle' : 'Göster'; b.setAttribute('aria-label', acik ? 'Şifreyi gizle' : 'Şifreyi göster'); i.focus(); }); });
  $('ynCikis').addEventListener('click', cikis);
  [].forEach.call(document.querySelectorAll('.yn-sekme button'), function (b) { b.addEventListener('click', function () { sekme(b.getAttribute('data-s')); }); });
  if (anahtar()) istek('ben').then(ac, function () { try { sessionStorage.removeItem(ANAHTAR); } catch (e) { /* yok say */ } $('ynKullanici').focus(); });
  else $('ynKullanici').focus();
  void ADR;
})();
