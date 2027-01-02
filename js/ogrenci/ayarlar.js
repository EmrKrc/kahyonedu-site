/* Kahyon Çalışma Masası · Ayarlar — profil, görünüm, veri (yedek / geri yükle / sil), ana ekrana ekleme, hakkında ve gizlilik.
   Adres: #/ayarlar · #/ayarlar/profil · #/ayarlar/veri · #/ayarlar/kur (ilgili kartı açar ve ona iner).
   Her kart açılır kapanır (js/cekirdek/acilir.js); kapalıyken başlığın altında tek satır özet durur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  /* Ayarlar satırında uzun sınav notu yerine kısa durum: "Henüz açıklanmadı · 2028'de bekleniyor" (ayrıntı Sınav takvimi ekranında). */
  /* Tarayıcının İngilizce/teknik hata iletisi ekrana çıkmasın: yalnız Türkçe iletiler gösterilir. */
  function trIleti(e, yedek) { var m = e && e.message ? String(e.message) : ''; return m && /[çğıöşüÇĞİÖŞÜ]|yedek|dosya|kayıt/i.test(m) && !/quota|error|exception/i.test(m) ? m : yedek; }
  function kisaNot(not) {
    if (!not) return 'Tarih yok';
    var m = /(\d{4})['’]de olması bekleniyor/.exec(not);
    return 'Henüz açıklanmadı' + (m ? ' · ' + m[1] + '’de bekleniyor' : '');
  }
  function durust() { return CM.paylasDurust || ''; }   // uzun açıklama paylas.js'te tek yerde tanımlı

  function profil() { return V.al('profil', {}) || {}; }
  function ayar() { return V.al('ayarlar', {}) || {}; }
  function bugunTumu(a) { return typeof a.bugunTumu === 'boolean' ? a.bugunTumu : !!(V.al('profil', {}) || {}).kurulum; }   // Bugün ekranı: bugun.js · tumGoster ile aynı kural
  function ayarKoy(k, v) { return V.degistir('ayarlar', function (a) { a[k] = v; }, {}); }
  function yenile(odak) {
    CM.ekran.yenile();
    if (odak) { var o = document.querySelector('#ekranKap ' + odak); if (o) { try { o.focus({ preventScroll: true }); } catch (e) { /* yok say */ } } }
  }

  /* ---------- profil ---------- */
  function duzenle(baslik, kur, not, odak) {
    var t = CM.ilkgun.taslak(), ilkProg = t.program || null;
    ui.pencere({
      baslik: baslik, genis: true,
      icerik: [not ? ui.bilgi(typeof not === 'string' ? not : ui.neden(not[0], not[1])) : null, kur(t)],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
        if (t.program !== ilkProg) CM.ilkgun.anaTarih(t);   // sınav burada değiştiyse geri sayım kurulumdaki kuralla başlar (YDS'de kâğıt sınav)
        return CM.ilkgun.kaydet(t).then(function () { ui.bildir('Kaydedildi.'); yenile(odak); });
      } }]
    });
  }
  /* Bugün › "Tarihi kendin gir": pencere olduğu yerde açılır, ekran değişmez */
  CM.sinavTarihiAc = function () { duzenle('Sınav tarihi', function (t) { return CM.ilkgun.tarihSecici(t); }); };
  function profilKart() {
    var p = profil(), prog = S.program(p.program), akt = prog ? S.aktif() : null, st = S.siradakiTarih();
    var sinavAlt = !S.hazir ? 'Sınav bilgileri yüklenemedi.' : prog ? [akt && akt.alan ? akt.alan.ad : null, akt && akt.branslar.length ? akt.branslar.map(function (b) { return b.ad; }).join(', ') : CM.ilkgun.alanAd(p), akt ? akt.dersler.length + '\u00a0ders' : null].filter(Boolean).join(' · ') : 'Henüz seçilmedi';
    return el('section', { class: 'kart', id: 'bolum-profil', 'aria-label': 'Profil' },
      ui.baslik('kisi', 'Profil', { tabindex: '-1' }),
      el('div', { class: 'liste' },
        ui.satir({ simge: 'hedef', baslik: prog ? (prog.kisaAd || prog.ad) : 'Sınav', alt: sinavAlt, etiket: 'Sınavı ve alanı değiştir', tikla: function () {
          duzenle('Sınav ve alan', function (t) { return CM.ilkgun.sinavSecici(t); }, p.program ? ['Sınavını değiştirirsen kayıtların silinmez.', 'Süre, test ve deneme kayıtların yerinde kalır; ders listesi, konu ağacı ve öneriler yeni sınava göre gelir.'] : null, '#bolum-profil .satir');
        } }),
        ui.satir({ simge: 'takvim', baslik: 'Sınav tarihi', alt: st.tarih ? T.trTarih(st.tarih, { yil: true, gun: true }) + (st.elle ? ' · kendi girdiğin' : (p.sinavTarihi ? '' : ' · sıradaki resmî tarih')) : kisaNot(st.not), etiket: 'Sınav tarihini değiştir', tikla: function () {
          duzenle('Sınav tarihi', function (t) { return CM.ilkgun.tarihSecici(t); }, null, '#bolum-profil .satir:nth-child(2)');
        } }),
        ui.satir({ simge: 'saat', baslik: 'Günlük hedef', alt: T.dkYaz(p.gunlukHedefDk >= 15 ? p.gunlukHedefDk : 120) + ' · haftada ' + (p.haftaHedefGun || 5) + '\u00a0gün', etiket: 'Günlük hedefi değiştir', tikla: function () {
          duzenle('Günlük hedef', function (t) { return CM.ilkgun.hedefSecici(t); }, null, '#bolum-profil .satir:nth-child(3)');
        } }),
        ui.satir({ simge: 'kisi', baslik: 'Yaş bilgisi', alt: '18 yaş altı: ' + (p.on8Alti === true ? 'evet' : p.on8Alti === false ? 'hayır' : 'belirtilmedi') + (p.on8Alti === false && p.program !== 'lgs' && CM.panoKapali && CM.panoKapali(p) ? '. ' + CM.panoKapali(p) : ''), etiket: 'Yaş bilgisini değiştir', tikla: function () {
          duzenle('Yaş bilgisi', function (t) { return CM.ilkgun.kimlikSecici(t); }, null, '#bolum-profil .satir:nth-child(4)');
        } })),
      S.hazir && S.veri() && S.veri().kaynakNotu ? el('p', { class: 'ikincil' }, notYaz(S.veri().kaynakNotu, prog)) : null);
  }

  /* ---------- görünüm ---------- */
  function gorunumKart() {
    var a = ayar();
    return el('section', { class: 'kart', id: 'bolum-gorunum', 'aria-label': 'Görünüm' },
      ui.baslik('gunes', 'Görünüm'),
      ui.alan('Tema', ui.cipSecim({ etiket: 'Tema', secili: a.tema || 'oto', secenekler: [{ deger: 'oto', ad: 'Cihaza uy' }, { deger: 'acik', ad: 'Açık' }, { deger: 'koyu', ad: 'Koyu' }, { deger: 'kontrast', ad: 'Yüksek kontrast' }], degisti: function (v) { if (v) ayarKoy('tema', v); } })),
      ui.renkSecim && V.renkKoy ? el('div', { id: 'ayar-renk', class: 'alan' },
        el('span', { class: 'alan-etiket' }, 'Renk'),
        ui.renkSecim({ etiket: 'Renk', secili: V.renkAl(), degisti: function (v) { V.renkKoy(v); } }),
        el('span', { class: 'alan-ipucu' }, a.tema === 'kontrast' ? 'Yüksek kontrast açıkken renk görünmez; başka bir temaya geçince uygulanır.' : 'Açık ve koyu temada geçerlidir. Bağlı cihazlarında da aynı olur.')) : null,
      ui.alan('Yazı boyutu', ui.cipSecim({ etiket: 'Yazı boyutu', secili: a.yazi || 'normal', secenekler: [{ deger: 'normal', ad: 'Normal' }, { deger: 'buyuk', ad: 'Büyük' }], degisti: function (v) { if (v) ayarKoy('yazi', v); } })),
      el('div', { class: 'ayar-satir' },
        el('div', el('span', 'Açılışı kısa göster'), el('small', 'Açıkken masanın kuruluşu kısa geçer. Kapalıyken her açılışta tam oynar.')),
        ui.anahtar({ acik: !!a.acilisKisa, etiket: 'Açılışı kısa göster', degisti: function (v) { ayarKoy('acilisKisa', v); } })),
      el('div', { class: 'ayar-satir' },
        el('div', el('span', 'Bütün ekranlar menümde dursun'), el('small', 'Kapalıyken menüde temel ekranlar ve senin seçtiklerin durur; gerisi “Tüm ekranlar”da.')),
        ui.anahtar({ acik: a.menuTumu === true, etiket: 'Bütün ekranlar menümde dursun', degisti: function (v) { ayarKoy('menuTumu', !!v); } })),
      el('div', { class: 'ayar-satir' },
        el('div', el('span', 'Bugün’de bütün kartları göster'), el('small', 'Kapalıyken Bugün ekranında yalnız gerekenler durur. Açıkken bütün kartlar çıkar.')),
        ui.anahtar({ acik: bugunTumu(a), etiket: 'Bugün’de bütün kartları göster', degisti: function (v) { V.degistir('ayarlar', function (x) { x.bugunKarar = 1; x.bugunSecim = 1; x.bugunTumu = !!v; delete x.bugunEski; }, {}); } })),
      el('div', { class: 'ayar-satir' },
        el('div', el('span', 'Günün hediyesi'), el('small', 'Günde bir kez odan için iki eşyadan birini seçersin.')),
        ui.anahtar({ acik: a.hediye !== false, etiket: 'Günün hediyesi', degisti: function (v) { ayarKoy('hediye', !!v); } })),
      videoOnaySatir(a));
  }
  /* ---------- okuma kolaylığı ---------- */
  function okumaKart() {
    var a = ayar();
    function satir(ad, ac, acik, degisti) {
      return el('div', { class: 'ayar-satir' }, el('div', el('span', ad), el('small', ac)), ui.anahtar({ acik: acik, etiket: ad, degisti: degisti }));
    }
    return el('section', { class: 'kart', id: 'bolum-okuma', 'aria-label': 'Okuma kolaylığı' },
      ui.baslik('kitap', 'Okuma kolaylığı', { tabindex: '-1' }),
      el('p', { class: 'ikincil' }, 'Yazıyı okumayı kolaylaştıran seçenekler. İstediğin an kapatırsın; bağlı cihazların varsa onlarda da aynı olur.'),
      satir('Daha geniş harf aralığı', 'Harfler ve sözcükler arasındaki boşluk artar.', a.harfGenis === true, function (v) { ayarKoy('harfGenis', v); }),
      satir('Daha geniş satır aralığı', 'Satırlar arası boşluk artar.', a.satirGenis === true, function (v) { ayarKoy('satirGenis', v); }),
      satir('Yüksek kontrast', 'Yazı ve zemin arasındaki fark artar. Görünüm › Tema bölümündeki seçimle aynıdır.', a.tema === 'kontrast', function (v) { ayarKoy('tema', v ? 'kontrast' : 'oto').then(function () { yenile(); }); }),
      satir('Büyük yazı', 'Bütün yazılar büyür (Görünüm › Yazı boyutu “Büyük” ile aynıdır).', a.yazi === 'buyuk', function (v) { ayarKoy('yazi', v ? 'buyuk' : 'normal').then(function () { yenile(); }); }));
  }
  /* ---------- ağ durumu: masa neye bağlanıyor? ---------- */
  var agTemizle = null;
  function agKart() {
    var govde = el('div', { class: 'yigin sik' });
    var kart = el('section', { class: 'kart', id: 'bolum-ag', 'aria-label': 'Masa neye bağlanıyor?' }, ui.baslik('kure', 'Masa neye bağlanıyor?', { tabindex: '-1' }), govde);
    if (CM.agDurum) agTemizle = CM.agDurum.ciz(govde);
    else govde.appendChild(el('p', 'Ağ durumu bu sayfada yüklenemedi.'));
    return kart;
  }
  /* ---------- erişilebilirlik (madde 11) ---------- */
  function erisKart() {
    var a = ayar(), durum = el('p', { class: 'ikincil er-durum', 'aria-live': 'polite' });
    var iptal = null;   /* ekran yeniden çizilince eski kartın dinleyicisi kalmasın (yoksa kaldırılmış kart bellekte tutulurdu) */
    function durumYaz() { if (durum.__bagli && !durum.isConnected) { if (iptal) iptal(); return; } if (durum.isConnected) durum.__bagli = 1; if (CM.sesli) durum.textContent = CM.sesli.durumMetin(); else durum.textContent = 'Sesli okuma bu sayfada yüklenemedi.'; }
    durumYaz();
    if (erisKart.onceki) erisKart.onceki();
    iptal = CM.olay.dinle('sesler', durumYaz);
    erisKart.onceki = function () { erisKart.onceki = null; if (iptal) iptal(); };
    setTimeout(durumYaz, 1200);
    var reduce = false; try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduce = false; }
    return el('section', { class: 'kart', id: 'bolum-erisim', 'aria-label': 'Erişilebilirlik' },
      ui.baslik('erisim', 'Erişilebilirlik', { tabindex: '-1' }),
      el('p', { class: 'ikincil' }, 'Yüksek kontrast için Görünüm › Tema › “Yüksek kontrast”ı seç; yazıyı büyütmek için “Yazı boyutu”nu kullan.'),
      el('div', { class: 'ayar-satir' },
        el('div', el('span', 'Sesli okuma'), el('small', 'Üst çubukta “Bu ekranı sesli oku” çıkar. Cihazın kendi sesiyle okur; masa hiçbir şeyi dışarı göndermez.')),
        ui.anahtar({ acik: a.sesli === true, etiket: 'Sesli okuma', degisti: function (v) { ayarKoy('sesli', v); } })),
      durum,
      el('div', { class: 'dugmeler' }, ui.dugme('Sesi dene', { tur: 'ikinci', simge: 'ses', tikla: function () { if (CM.sesli) CM.sesli.oku('Merhaba. Masadayım sesli okuma çalışıyor.'); } })),
      el('p', { class: 'ikincil' }, 'Hareket: cihazının “hareketi azalt” ayarı ' + (reduce ? 'açık; geçiş hareketleri kapalı, sahneler sakin oynuyor.' : 'kapalı. Cihazında açarsan geçiş hareketleri azalır, sahneler sakinleşir.')));
  }
  /* LGS'yi MEB yapar: ÖSYM cümleleri 8. sınıf masasında yazmaz; kontrol günü veri/sinavlar.json'daki cümleden okunur. */
  function notYaz(n, prog) {
    if (!prog || prog.kurum !== 'MEB') return n;
    var g = /(\d{1,2} [^\s\d]+ \d{4}’[a-zçğıöşü]+) yeniden/.exec(n);
    return 'Tarihler MEB 2027 Yılı Sınav Uygulama Takviminden okunmuştur' + (g ? '; ' + g[1] + ' yeniden kontrol edildi' : '') + '. Sınav yapısı 2026 kılavuzundandır; 2027 kılavuzu yayımlanınca güncellenecek.';
  }
  /* Tek cümle + katlanır "Neden?" (ayrıntı gerekçesi) */
  function nedenSatir(metin) {
    return el('details', { class: 'kt-neden' }, el('summary', 'Neden?', ui.simge('okasagi', { boyut: 18 })), el('div', { class: 'kt-neden-ic' }, el('p', metin)));
  }
  /* ---------- veri tasarrufu (madde 12) ---------- */
  function tasarrufKart() {
    var a = ayar(), g = CM.ag ? CM.ag.tur() : 'bilinmiyor', ilanli = !CM.menudeMi || CM.menudeMi('ilan');
    var simdi = { wifi: 'Şu an Wi-Fi (ya da kablolu bağlantı) görünüyor.', mobil: 'Şu an mobil veri görünüyor.', tasarruf: 'Tarayıcının veri tasarrufu modu açık görünüyor.', bilinmiyor: 'Bu tarayıcı bağlantı türünü söylemiyor; telefon ya da tablette ' + (ilanli ? 'video ve ilandan' : 'videodan') + ' önce bir kez sorarız.' }[g];
    return el('section', { class: 'kart', id: 'bolum-tasarruf', 'aria-label': 'Veri tasarrufu' },
      ui.baslik('indir', 'Veri tasarrufu', { tabindex: '-1' }),
      el('p', (ilanli ? 'Video ve kamu ilanı' : 'Video') + ' güncellemesi çok veri harcayabilir; varsayılan olarak yalnız Wi-Fi’da yapılır.'),
      nedenSatir('Mobil veride önce sorulur ya da son kayıtlı kopya gösterilir. Sınav, söz ve konu listeleri gibi küçük dosyalar mobil veride de arka planda güncellenebilir. “Bir daha sorma” dersen seçenek “Her bağlantıda”ya geçer.'),
      ui.alan('Ne zaman?', ui.cipSecim({ etiket: 'Veri tasarrufu', secili: a.veriKip === 'her' ? 'her' : 'wifi', secenekler: [{ deger: 'wifi', ad: 'Yalnız Wi-Fi’da (önerilen)' }, { deger: 'her', ad: 'Her bağlantıda' }], degisti: function (v) { if (v) ayarKoy('veriKip', v); } })),
      el('p', { class: 'ikincil' }, simdi),
      el('p', { class: 'ikincil' }, 'Kayıtların zaten internetsiz tutulur; bu ayar yalnız ' + (ilanli ? 'video ve ilana' : 'videoya') + ' bakar.'));
  }
  /* ---------- sessiz kütüphane ---------- */
  function kutuphaneKart() {
    var a = ayar();
    return el('section', { class: 'kart', id: 'bolum-kutuphane', 'aria-label': 'Sessiz kütüphane' },
      ui.baslik('kaynak', 'Sessiz kütüphane', { tabindex: '-1' }),
      el('p', 'Odak sayacı açıkken masa, kaç kişinin çalıştığını saymak için yalnız “bir masa açık” bilgisi gönderir.'),
      nedenSatir('Adın, cihazın ve konumun gitmez; oturum kodu kaydedilmez, sunucuda yalnız günlük toplam sayı saklanır. 18 yaşından küçüksen ya da yaşını belirtmediysen kapalı başlar.'),
      el('div', { class: 'ayar-satir' },
        el('div', el('span', 'Sessiz kütüphane'), el('small', 'Kapalıyken hiçbir istek gitmez, sayı da görünmez.')),
        ui.anahtar({ acik: CM.kutuphane ? CM.kutuphane.acik() : a.kutuphane !== false, etiket: 'Sessiz kütüphane', degisti: function (v) {
          var s = CM.sayim ? CM.sayim.acik() : null;   // öbür anahtar bu değişince yerinden oynamasın
          V.degistir('ayarlar', function (x) { if (s !== null && x.sayim !== true && x.sayim !== false) x.sayim = s; x.kutuphane = !!v; }, {}).then(function () { if (CM.kutuphane) CM.kutuphane.yenile(); });
        } })),
      CM.sayim ? el('div', { class: 'ayar-satir' },
        el('div', el('span', 'Günlük isimsiz sayım'), el('small', 'Günde bir kez “bugün açıldı” ve masayı kurma, ilk kayıt, geri dönme adımları gider; kim olduğun gitmez.')),
        ui.anahtar({ acik: CM.sayim.acik(), etiket: 'Günlük isimsiz sayım', degisti: function (v) { ayarKoy('sayim', !!v); } })) : null);
  }
  /* Video oynatıcı onayı ("bir daha sorma" denmişse ya da tek tek videolara onay verilmişse): yeniden sorulsun. */
  function videoOnaySatir(a) {
    var videolar = V.al('videolar', []) || [], tekTek = videolar.some(function (v) { return v && v.gomOnay; });
    if (!a.videoGomOnay && !tekTek) return null;
    return el('div', { class: 'ayar-satir' },
      el('div', el('span', 'Video oynatıcı onayı'), el('small', 'Videoları sayfa içinde oynatmayı onaylamıştın. Sıfırlarsan oynatmadan önce yine sorarız.')),
      ui.dugme('Yeniden sor', { tur: 'ikinci', sinif: 'kucuk', etiket: 'Video oynatıcı onayını yeniden sor', tikla: function () {
        var is = V.degistir('ayarlar', function (x) { delete x.videoGomOnay; }, {});
        if (tekTek) is = is.then(function () { return V.degistir('videolar', function (L) { L.forEach(function (v) { if (v) delete v.gomOnay; }); }, []); });
        is.then(function () { ui.bildir('Video oynatıcı onayı sıfırlandı; bir sonraki videoda yeniden sorulur.'); yenile(); });
      } }));
  }

  /* ---------- veri ---------- */
  function yedekAl() {
    /* Kayıtlar açılamadıysa bellekte yalnız bu sayfada yazılanlar vardır: yazılan varsa o indirilir (yenilenince giderdi), yoksa yedek alınmaz. */
    var KK = CM.kayitKoru, eksik = !V.kalici && V.oncedenVar, yenileEylem = { ad: 'Yenile', tikla: function () { if (KK && KK.yenile) KK.yenile(); else window.location.reload(); } };
    if (eksik && !(KK && KK.yalnizSayfada && KK.yalnizSayfada('ogrenci'))) { ui.bildir('Kayıtların şu an açılamadı; alacağın yedek eksik olurdu. Sayfayı yenileyip yeniden dene.', { tur: 'uyari', sure: 0, eylem: yenileEylem }); return; }
    /* "Mektuplarımı yedeğe koyma" açık olsa bile, cihaza saklanamayan kayıt varken dosya eksiksizdir: mektup da yalnız bu sayfada olabilir; dosyaya girmezse yenilenince giderdi. */
    var haric = V.mektupHaric(), tam = haric && !!(KK && KK.saklanamayan && KK.saklanamayan());
    var n = V.disaAktar(tam ? { kapsam: 'ogrenci', haric: [] } : { kapsam: 'ogrenci' });
    var mektuplu = tam && V.MEKTUP_HARIC.some(function (k) { return (n.veri[k] || []).length > 0; });
    if (eksik) {
      ui.dosyaIndir('masadayim-yalniz-bu-sayfa-' + T.bugun() + '.json', JSON.stringify(n));
      KK.yedeklendi();
      ui.bildir('Bu sayfada yazdıkların indirildi; eski kayıtların bu dosyada yok.' + (mektuplu ? ' Bu kez mektupların da içinde.' : '') + ' Dosyayı kimseye gönderme. Sayfayı yenile; kayıtların açılınca bu dosyayı “Yedekten geri yükle” ile ekle.', { tur: 'uyari', sure: 0, eylem: yenileEylem });
      return;
    }
    ui.dosyaIndir('masadayim-yedek-' + T.bugun() + '.json', JSON.stringify(n));   // dosya adında kişi adı yok; hangi profilin yedeği olduğu dosyanın içinde yazar
    V.ic('sonYedek', new Date().toISOString());
    if (CM.ilkgun && !(KK && KK.risk && KK.risk())) CM.ilkgun.isaretle('yedek');      // cihaz doluyken yeni bir yazma denenmez
    if (KK && KK.yedeklendi) KK.yedeklendi();
    ui.bildir(mektuplu ? 'Yedek dosyası indirildi. Cihaza saklanamayan kaydın kaybolmasın diye bu kez mektupların da dosyada. Dosyayı kimseye gönderme; kaybetmeyeceğin bir yere koy.' :
      haric && !tam ? 'Yedek dosyası indirildi; mektupların dosyada yok. Öbür kayıtlarının hepsi var; kimseye gönderme, kaybetmeyeceğin bir yere koy.' : 'Yedek dosyası indirildi. Dosyada bütün kayıtların var; kimseye gönderme, kaybetmeyeceğin bir yere koy.');
    yenile('#yedekAlDugme');
  }
  CM.yedekAl = yedekAl;
  function ozetSatirlari(veri) {
    var L = [], g = veri.gunler, say = function (x) { return Array.isArray(x) ? x.length : 0; };
    if (veri.profil && veri.profil.program) { var p = S.program(veri.profil.program); L.push('Sınav: ' + (p ? (p.kisaAd || p.ad) : veri.profil.program)); }
    if (g && typeof g === 'object') L.push('Çalışma kaydı: ' + Object.keys(g).length + '\u00a0gün');
    if (say(veri.testler)) L.push('Test kaydı: ' + say(veri.testler));
    if (say(veri.denemeler)) L.push('Deneme: ' + say(veri.denemeler));
    if (veri.konular && typeof veri.konular === 'object') L.push('İşaretli konu: ' + Object.keys(veri.konular).length);
    if (say(veri.notlar)) L.push('Not: ' + say(veri.notlar));
    if (say(veri.videolar)) L.push('Video: ' + say(veri.videolar));
    if (say(veri.kitaplar)) L.push('Kaynak kitabı: ' + say(veri.kitaplar));
    if (say(veri.mektuplar)) L.push('Mektup: ' + say(veri.mektuplar));
    return L;
  }
  /* Kayıt bölümleri: [koleksiyon, ad]; sayı > 0 ise bu cihazda çalışma kaydı var sayılır. */
  var KAYIT_ADI = [['gunler', 'gün çalışma'], ['testler', 'test'], ['denemeler', 'deneme'], ['konular', 'konu işareti'], ['notlar', 'not'], ['yanlislar', 'yanlış kaydı'], ['videolar', 'video'], ['kitaplar', 'kaynak'],
    ['odevler', 'ek çalışma'], ['ozelKonular', 'kendi konun'], ['disDersler', 'ders'], ['disDersNot', 'ders notu'], ['hocayaSor', 'soru'], ['kurallar', 'kural'], ['mektuplar', 'mektup'], ['kapsul', 'kapsül'], ['plan', 'günün planı'], ['paylasimlar', 'paylaşım kaydı']];
  function kayitAdet(v) { return Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).filter(function (k) { var x = v[k]; return Array.isArray(x) ? x.length : x !== null && x !== undefined; }).length : 0; }
  function kayitSay(veri) { return KAYIT_ADI.map(function (a) { var n = kayitAdet(veri[a[0]]); return n ? n + ' ' + a[1] : null; }).filter(Boolean); }
  /* Birleşmede iki hâli de saklanan kaydın kopyası "~cXXXXXX" kimliği taşır; "eklendi" sayısına girmez, ayrı söylenir. */
  function kopyaSay(once, sonra) {
    if (!Array.isArray(sonra)) return 0;
    var eski = {}; (Array.isArray(once) ? once : []).forEach(function (x) { if (x) eski[x.id] = 1; });
    return sonra.filter(function (x) { return x && /~c[a-z0-9]{6}$/.test(String(x.id)) && !eski[x.id]; }).length;
  }
  function ikiHal(once, sonra) { return KAYIT_ADI.reduce(function (t, a) { return t + kopyaSay(once[a[0]], sonra[a[0]]); }, 0); }
  function kayitFarki(once, sonra) { return KAYIT_ADI.map(function (a) { var n = kayitAdet(sonra[a[0]]) - kayitAdet(once[a[0]]) - kopyaSay(once[a[0]], sonra[a[0]]); return n > 0 ? n + ' ' + a[1] : null; }).filter(Boolean); }
  function geriYukle() {
    ui.dosyaSec({ kabul: '.json,application/json' }).then(function (d) {
      if (!d) return;
      var nesne, s;
      try { nesne = JSON.parse(d.metin); s = V.dogrula(nesne);
        if (!s.yazilan.some(function (k) { return !V.baskasininMi(k); })) throw new Error('Bu dosyada öğrenci kaydı yok. Veli ya da öğretmen yedeği kendi ekranından yüklenir.'); }
      catch (e) { ui.pencere({ baslik: 'Yedek okunamadı', icerik: el('p', e instanceof SyntaxError ? 'Bu dosya bozuk ya da Masadayım yedeği değil.' : trIleti(e, 'Bu dosya Masadayım yedeği olmayabilir.')), eylemler: [{ ad: 'Tamam', tur: 'ana' }] }); return; }
      var tarih = s.tarih && T.gecerli(T.yerelGun(s.tarih)) ? T.trTarih(T.yerelGun(s.tarih), { yil: true, gun: true }) : 'bilinmiyor';
      var satirlar = ozetSatirlari(nesne.veri), pa = V.kisi.aktif();
      if (Array.isArray(nesne.haric) && nesne.haric.indexOf('mektuplar') >= 0) satirlar.push('Mektuplar bu yedekte yok; bu cihazdakiler yerinde kalır.');
      var profilNot = !pa ? null : (typeof nesne.profilAd === 'string' && nesne.profilAd !== pa.ad
        ? ui.bilgi('Bu yedek “' + nesne.profilAd + '” profilinden alınmış; şu an “' + pa.ad + '” profilindesin. Devam edersen kayıtlar “' + pa.ad + '” profiline yazılır; diğer profillere dokunulmaz.', 'uyari')
        : ui.bilgi('Yedek yalnız şu an açık olan “' + pa.ad + '” profiline yüklenir; diğer profillere dokunulmaz.'));
      var burada = kayitSay(V.disaAktar({ kapsam: 'ogrenci', haric: [] }).veri), dolu = burada.length > 0, bagli = !!(CM.esitle && CM.esitle.durum && CM.esitle.durum().acik);
      ui.pencere({
        baslik: 'Yedekten geri yükle',
        icerik: [
          profilNot,
          el('p', el('b', 'Yedek tarihi: '), tarih),
          satirlar.length ? el('ul', { class: 'madde-liste' }, satirlar.map(function (m) { return el('li', ui.simge('tik', { boyut: 20 }), el('span', m)); })) : null,
          dolu ? ui.bilgi(ui.neden('Birleştirirsen bu cihazdaki kayıtların kalır; yedekte olup burada olmayanlar eklenir.', el('div', el('p', 'Sonradan değiştirdiğin bir not ya da test yedekte eski hâliyle duruyorsa ikisi de kalır; istemediğini silebilirsin. Biten iş bitmiş kalır. Sınav seçimin, ayarların ve aynı konunun işareti bu cihazdaki gibi kalır.'), el('p', 'Soru fotoğraflarının küçük kopyası yedekle gelir; yer sınırına sığmayan fotoğraf yalnız çekildiği cihazda kalır.'), bagli ? el('p', 'Cihazların bağlı olduğu için yedek yalnız birleştirilir. Yalnız yedektekiler kalsın istersen önce Ayarlar › Cihazlarım › Daha fazlası › “Bağlantıyı kapat”.') : null, el('p', 'Aynı tarayıcıda veli ya da öğretmen kaydı varsa onlara dokunulmaz.'))))
            : ui.bilgi(ui.neden('Bu cihazda henüz çalışma kaydı yok; yedekteki masan olduğu gibi gelir.', 'Soru fotoğraflarının küçük kopyası yedekle gelir; yer sınırına sığmayan fotoğraf yalnız çekildiği cihazda kalır. Aynı tarayıcıda veli ya da öğretmen kaydı varsa onlara dokunulmaz.'))],
        eylemler: dolu ? [{ ad: 'Vazgeç', tur: 'ikinci' }].concat(bagli ? [] : [{ ad: 'Yalnız yedek kalsın', tur: 'ikinci', tikla: function () {
          ui.onayla({ baslik: 'Buradaki kayıtlar çıkarılsın mı?', metin: el('div', { class: 'yigin sik' }, el('p', 'Bu cihazda ' + burada.join(', ') + ' var. Yedekte olmayanlar bu cihazdan çıkar.'), el('p', 'Emin değilsen Vazgeç’e bas ve “Birleştir”i seç.')), evet: 'Yalnız yedek kalsın', hayir: 'Vazgeç', tehlike: true }).then(function (evet) { if (evet) yukle(false); });
        } }], [{ ad: 'Birleştir', tur: 'ana', tikla: function (p) { return yukle(true, p); } }])
          : [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Geri yükle', tur: 'ana', tikla: function (p) { return yukle(true, p); } }]
      });
      var VAZGECTI = {};
      function simdiki() { return V.disaAktar({ kapsam: 'ogrenci', haric: [] }); }
      function kilit(fn, tabanSil) { return CM.esitle && CM.esitle.yuklemeIci ? CM.esitle.yuklemeIci(fn, tabanSil) : Promise.resolve().then(fn); }
      function dosya(veri) { return { uygulama: nesne.uygulama, surum: nesne.surum, tarih: nesne.tarih, veri: veri }; }
      /* Yükleme eşitlemenin kilidi içinde ve O ANKİ kayıtlarla hesaplanır: pencere açıkken yazılan (sayaç, başka sekme, öbür cihaz) hiçbir kayıt düşmez.
         birles: cihazda çalışma kaydı varsa bu cihaz öncelikli; yoksa (yeni telefon) yedek öncelikli: eski sınav seçimi ve ayarlar geri gelir. */
      function yukle(birles, p) {
        var basladi = false, vazgecti = false;                    // eşitleme sürerken beklenir; o arada pencere kapatılırsa hiçbir şey yüklenmez
        if (p) {
          p.bitti.then(function () { vazgecti = !basladi; });
          [].forEach.call(p.alt.querySelectorAll('button'), function (b) { if (b.textContent !== 'Vazgeç') b.disabled = true; });
          if (CM.esitle && CM.esitle.mesgul && CM.esitle.mesgul()) p.govde.appendChild(el('p', { role: 'status' }, 'Eşitleme bitince yüklenecek. Vazgeçersen yüklenmez.'));
        }
        var haricOnce = V.mektupHaric(), once = null, sonra = null, metin = 'Yedek geri yüklendi.';      // "Mektuplarımı yedeğe koyma" bu cihazın seçimidir; dosyadaki ayar onu değiştirmesin
        return kilit(function () {
          if (vazgecti) throw VAZGECTI;
          basladi = true; once = simdiki();
          var veri = nesne.veri, r, doluSimdi = kayitSay(once.veri).length > 0;
          if (birles) {
            r = doluSimdi ? CM.esitle.yedekleBirlestir(once.veri, nesne.veri) : CM.esitle.yedekleBirlestir(nesne.veri, once.veri);
            if (r.kayip.length) throw new Error('Birleştirilemedi; hiçbir kaydın değişmedi. Yedek dosyanı sakla, Ayarlar’daki “Bize yaz”a basıp anlat.');
            veri = r.veri;
            var fark = kayitFarki(once.veri, veri), cift = ikiHal(once.veri, veri);
            if (doluSimdi) metin = (fark.length ? 'Birleştirildi; yedekten ' + fark.join(', ') + ' eklendi.' : 'Birleştirildi; yedekteki kayıtlar bu cihazda zaten vardı.') + (cift ? ' ' + cift + ' kaydın yedekteki hâli farklıydı; ikisi de duruyor.' : '');
            if ('sayac' in once.veri) veri.sayac = once.veri.sayac; else delete veri.sayac;      // çalışan sayaç bu cihazındır, yedekten başlamaz
          }
          /* Bağlı cihazlar listesi şu anki bağa aittir: eski dosyadaki liste kopmuş bir cihazı "yeni bağlandı" gösterirdi. */
          if (bagli) { veri = Object.assign({}, veri); if ('cihazlar' in once.veri) veri.cihazlar = once.veri.cihazlar; else delete veri.cihazlar; }
          var is = V.iceAktar(dosya(veri), { ustune: true, birlesik: birles, kapsam: 'ogrenci' });
          sonra = simdiki();                                      // yüklemenin getirdiği tam bu hâl: yazılırken öbür sekmeden gelen kayıt "Geri al"da çıkmasın
          return is;
        }, true).then(function () {
          return V.mektupHaric() !== haricOnce ? ayarKoy('mektupHaric', haricOnce).then(function () { sonra.veri.ayarlar = simdiki().veri.ayarlar; }) : null;
        }).then(function () {
          if (!birles || !dolu) V.ic('sonYedek', s.tarih || new Date().toISOString());
          CM.ekran.yenile();
          ui.bildir(metin + (bagli ? ' 10 dakika içinde geri alabilirsin; sonra öbür cihazlarına da gider.' : ''), { sure: 0, geriAl: geriAl });
        }, function (e) { if (e === VAZGECTI) return; ui.bildir(trIleti(e, 'Geri yüklenemedi; bu cihazdaki kayıtların duruyor.'), { tur: 'uyari', sure: 0 }); });
        /* Geri al: yalnız yüklemenin getirdiği çıkar, çıkardığı döner. Yüklemeden SONRA yapılan çalışma ve öbür cihazdan gelen kayıt yerinde kalır. */
        function geriAl() {
          kilit(function () {
            var veri = CM.esitle.yuklemeyiGeriAl(once.veri, sonra.veri, simdiki().veri);
            V.MEKTUP_HARIC.concat('kitaplar').forEach(function (k) { if (!(k in veri)) veri[k] = []; });
            return V.iceAktar(dosya(veri), { ustune: true, birlesik: true, kapsam: 'ogrenci' });
          }, false).then(function () {
            CM.ekran.yenile(); ui.bildir('Geri alındı; yedekten gelenler çıkarıldı. Yüklemeden sonra yaptıkların duruyor.');
          }, function (e) { ui.bildir(trIleti(e, 'Geri alınamadı.'), { tur: 'uyari', sure: 0 }); });
        }
      }
    }, function (e) { ui.bildir(trIleti(e, 'Dosya okunamadı.'), { tur: 'uyari' }); });
  }
  function hepsiniSil() {
    /* Eşitleme açıksa sunucudaki kilitli kopya kalır ve bu cihazın anahtarı da silinir: bu bilgi "Ayrıntı"nın içinde değil, açıkta durur (profil silmedeki gibi). */
    var ben = V.kisi && V.kisi.aktif ? V.kisi.aktif() : null, esitli = !!(V.kisi && V.kisi.esitliMi && V.kisi.esitliMi(ben ? ben.id : null));
    var p = ui.pencere({
      baslik: 'Tüm verimi sil',
      icerik: [el('p', 'Bütün kayıtların bu cihazdan silinir; yedeğin ya da bağlı cihazın yoksa geri gelmez.'), CM.kayitKoru ? CM.kayitKoru.dosyaUyari() : null, esitli ? el('p', 'Sunucudaki kilitli kopya yerinde kalır. Onu da silmek istersen Vazgeç’e bas ve önce Ayarlar › Cihazlarım › Daha fazlası › “Bağlantıyı kapat”.') : null, ui.neden(null, el('div', el('p', 'Çalışma süreleri, testler, denemeler, konu işaretleri, notlar ve ayarlar silinir.'), esitli ? el('p', 'Eşitleme bu cihazda kapanır; bağlı diğer cihazlarındaki kayıtların yerinde kalır. Kilitli kopya 12 ay kullanılmazsa kendiliğinden silinir.') : null, el('p', 'Silinmeyenler: profil adın, şifren ve aldıysan şifre açma kodun kalır; onları silmek için Profiller kartından profili sil. Soru Panosu’na yazdıkların sunucuda kalır; kaldırılmasını istersen önce panodaki “Hak ihlali bildir”le ya da merhaba@kahyonmasa.com.tr adresinden yaz. Bu tarayıcıda veli ya da öğretmen masası kullanıldıysa oradaki kayıtlar da yerinde kalır; onlar kendi ekranlarından silinir.')), { ad: 'Ayrıntı' })],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Önce yedek al', tur: 'ikinci', tikla: function () { yedekAl(); return false; } }, { ad: 'Silmeye devam et', tur: 'tehlike', deger: 'devam' }]
    });
    p.bitti.then(function (v) {
      if (v !== 'devam') return;
      ui.onayla({ baslik: 'Son onay', metin: 'Öğrenci kayıtlarının hepsi kalıcı olarak silinecek; kendi ses ve video dosyaların da. Dosyalar yedeğe girmediği için geri gelmez.', evet: 'Hepsini sil', hayir: 'Vazgeç', tehlike: true, yazarak: 'SİL' }).then(function (evet) {
        /* Yenilenen kodun eski kasası henüz kapanmadıysa önce o kapatılır: eski sır silinirse bir daha kapatılamaz. */
        if (!evet || !CM.esitle || !CM.esitle.eskiKapat) return evet;
        var soyle = setTimeout(function () { ui.bildir('Eski kodun kapatılıyor…', { sure: 12000 }); }, 600);
        return CM.esitle.eskiKapat().then(function (e) {
          clearTimeout(soyle);
          return e === 'kapandi' || ui.onayla({ baslik: 'Eski kodun henüz kapanmadı', metin: el('div', { class: 'yigin sik' }, el('p', 'Kodunu yenilemiştin ama eski kod daha kapatılamadı. Şimdi silersen bir daha kapatılamaz: eski kodu bilen bir cihaz, öbür cihazlarındaki kayıtlarını görmeyi sürdürebilir.'), el('p', 'İnternetin açıkken biraz sonra yeniden dene.')), evet: 'Yine de sil', hayir: 'Vazgeç', tehlike: true });
        });
      }).then(function (evet) {
        /* Panodaki engelleri sunucudan yalnız bu cihazdaki kod sildirebilir: ulaşılamadıysa silmeden önce söylenir. */
        if (!evet || !V.panoEngelSil) return evet;
        var soyle = setTimeout(function () { ui.bildir('Panodaki engellerin siliniyor…', { sure: 5000 }); }, 600);
        return V.panoEngelSil().then(function (d) {
          clearTimeout(soyle);
          return d !== 'kaldi' || ui.onayla({ baslik: 'Panodaki engellerin silinemedi', metin: 'Sunucuya şu an ulaşılamadı. Şimdi silersen engel kaydın sunucuda en çok 365 gün, kim olduğun belli olmadan durur. İnternetin açıkken yeniden deneyebilirsin.', evet: 'Yine de sil', hayir: 'Vazgeç' });
        });
      }).then(function (evet) {
        if (!evet) return;
        (CM.esitle && CM.esitle.cihazdanKaldir ? CM.esitle.cihazdanKaldir() : Promise.resolve()).then(function () { return V.ogrenciSil(); }).then(function (t) { return CM.zil && CM.zil.izSil ? CM.zil.izSil(V.kisi.baskaBildirimli()).then(function () { return t; }) : t; }).then(function () {
          try { window.history.replaceState(null, '', window.location.pathname + window.location.search + '#/bugun'); } catch (e) { /* yok say */ }
          window.location.reload();
        });
      });
    });
  }
  /* Sağlık özeti: üç satır; her satır ya durum (tik) ya tek eylem düğmesi. Korkutucu dil yok. */
  function saglikSatir(ad, alt, sag) { return el('div', { class: 'ayar-satir' }, el('div', el('span', ad), el('small', alt)), sag); }
  function saglikOzeti(sonGun) {
    var tik = function () { return ui.simge('tik', { boyut: 22 }); };
    var gun = sonGun ? T.gunFark(T.bugun(), sonGun) : null, taze = gun !== null && gun < 14;
    var s1 = saglikSatir('Son yedek', sonGun ? T.goreli(sonGun) : 'Henüz yok',
      taze ? tik() : null);
    var k2 = el('div'), a2 = saglikSatir('Kalıcı koruma', 'Denetleniyor…', k2), alt2 = a2.querySelector('small');
    function koruma(v) {
      ui.bosalt(k2);
      if (!V.kalici) { alt2.textContent = V.oncedenVar ? 'Kayıtların şu an açılamadı; sayfayı yenile' : 'Bu sekmede kayıtlar saklanmaz; yedek al'; return; }
      if (v === true) { alt2.textContent = 'Açık'; k2.appendChild(tik()); }
      else if (v === false) { alt2.textContent = 'Henüz verilmedi'; k2.appendChild(ui.dugme('Koruma iste', { tur: 'ikinci', tikla: function () { V.kaliciIste().then(function () { return V.kaliciDurum(); }).then(koruma); } })); }
      else alt2.textContent = 'Tarayıcı bilgi vermiyor';
    }
    if (V.kalici) V.kaliciDurum().then(koruma, function () { koruma(null); }); else koruma(null);
    var k3 = el('div'), a3 = saglikSatir('Bağlı cihaz', 'Denetleniyor…', k3), alt3 = a3.querySelector('small');
    function cihaz(acik) {
      ui.bosalt(k3);
      if (acik) { var n = CM.cihazlar ? CM.cihazlar.liste().length : 1; alt3.textContent = n + ' cihaz'; k3.appendChild(tik()); return; }
      alt3.textContent = 'Henüz yok';
      if (document.getElementById('bolum-esitle')) k3.appendChild(ui.dugme('Cihaz bağla', { tur: 'ikinci', tikla: function () { CM.acilir.ac(document.getElementById('bolum-esitle')); } }));
    }
    if (CM.esitle && CM.esitle.acikMi) CM.esitle.acikMi().then(cihaz, function () { cihaz(false); }); else cihaz(false);
    return el('div', { class: 'kt-saglik', role: 'group', 'aria-label': 'Yedek sağlığı' }, s1, a2, a3);
  }
  function veriKart() {
    var son = V.ic('sonYedek'), sonGun = typeof son === 'string' && T.gecerli(T.yerelGun(son)) ? T.yerelGun(son) : null;
    var boyut = 0; try { boyut = JSON.stringify(V.disaAktar({ kapsam: 'ogrenci' }).veri).length; } catch (e) { /* yok say */ }
    var sonuc = el('div', { id: 'yedekSonuc', 'aria-live': 'polite' });
    function denetle(dugme) {
      ui.bosalt(sonuc);
      dugme.disabled = true;
      function goster(tamam, cumle) { ui.bosalt(sonuc); sonuc.appendChild(ui.bilgi(cumle, tamam ? 'iyi' : 'uyari')); dugme.disabled = false; }
      ui.dosyaSec({ kabul: '.json,application/json,text/plain,*/*' }).then(function (d) {
        if (!d) { dugme.disabled = false; return; }
        sonuc.appendChild(el('p', { class: 'ikincil' }, 'Denetleniyor…'));
        setTimeout(function () { var r = V.yedekDenetle(d.metin, d.metin.length); goster(r.tamam, r.cumle); }, 30);
      }, function (e) { goster(false, /büyük/.test(e && e.message || '') ? 'Bu dosya çok büyük; bir yedek dosyası olamaz.' : 'Bu dosya okunamadı.'); });
    }
    var denetleDugme = ui.dugme('Yedeğimi denetle', { tur: 'ikinci', simge: 'goz', tikla: function () { denetle(denetleDugme); } });
    return el('section', { class: 'kart', id: 'bolum-veri', 'aria-label': 'Verin' },
      ui.baslik('arsiv', 'Verin', { tabindex: '-1' }),
      el('p', 'Kayıtların bu cihazda durur. Yedek dosyası, onları kendi seçtiğin bir yerde ayrıca saklamanın yoludur.'),
      V.kisi.aktif() ? el('p', { class: 'ikincil' }, 'Şu an “' + V.kisi.aktif().ad + '” profilindesin: yedek, geri yükleme ve silme yalnız bunu kapsar. Her profil kendi yedeğini almalı.') : null,
      saglikOzeti(sonGun),
      el('p', { class: 'ikincil' }, 'Fotoğrafların küçük kopyası yedekte.'),
      el('p', { class: 'ikincil' }, 'Çantadaki kendi ses ve video dosyaların yedeğe girmez; yalnız bu cihazda durur.'),
      nedenSatir('Soru fotoğraflarının ve ders programının küçültülmüş kopyası yedeğe girer (yer sınırına sığanlar); tam boyutlu hâli yalnız çekildiği cihazda kalır.'),
      el('p', { class: 'ikincil' }, 'Kayıtların yaklaşık ' + (boyut < 1024 ? boyut + ' bayt' : Math.round(boyut / 1024) + ' KB') + ' yer tutuyor.'),
      el('div', { class: 'dugmeler' },
        el('button', { type: 'button', class: 'dugme ana', id: 'yedekAlDugme', onclick: yedekAl }, ui.simge('indir', { boyut: 20 }), 'Yedek al'),
        ui.dugme('Yedekten geri yükle', { tur: 'ikinci', simge: 'yukle', tikla: geriYukle }), denetleDugme),
      sonuc,
      el('div', { class: 'ayar-satir', id: 'mektupYedekSatir' },
        el('div', el('span', 'Mektuplarımı da yedekle'), el('small', 'Kapalıysa bu yedekle yeni cihaza geçince mektupların gelmez.')),
        ui.anahtar({ acik: !V.mektupHaric(), etiket: 'Mektuplarımı da yedekle', degisti: function (v) {      // kayıttaki ad (mektupHaric) ve anlamı değişmedi; yalnız ekrandaki cümle düz söylenir
          ayarKoy('mektupHaric', !v).then(function () {
            ui.bildir(v ? 'Mektupların yeniden yedeğe giriyor.' : 'Mektupların yedek dosyasına girmeyecek; masanda duruyor.');
          }, function () { ui.bildir('Ayar kaydedilemedi.', { tur: 'uyari' }); });
        } })),
      nedenSatir('Yedek dosyası mektupları okunabilir metin olarak içerir. Anahtar kapalıyken mektupların dosyaya girmez; masandan silinmez. Tek istisna: cihaza saklanamayan bir kaydın varken aldığın yedeğe, kaybolmasın diye mektupların da girer; masa bunu söyler. Cihazlarını bağladıysan mektupların onların arasında yine kilitli olarak taşınır.'),
      ui.akordeon('Cihaz değiştiriyorum', CM.esitle && CM.esitle.destek ? el('p', el('b', 'En kolayı: '), 'yeni cihazında Masadayım’ı aç, “Başka cihazımda var”a bas ve çıkan karekodu bu cihazla okut. Eski cihazın yanında değilse yedek dosyasıyla:') : null, el('ol', { class: 'adimlar' },
        el('li', el('span', 'Eski cihazında “Yedek al”a bas; inen dosyayı (adı masadayim-yedek- ile başlar) kendine gönder ya da bulut klasörüne koy.')),
        el('li', el('span', 'Yeni cihazında Masadayım’ı aç, “Sınava hazırlanıyorum”a bas; ilk kurulumu “Şimdilik geç” ile atla.')),
        el('li', el('span', 'Ayarlar › Verin › “Yedekten geri yükle”ye bas ve dosyayı seç.')),
        el('li', el('span', 'Kayıtlarını yeni cihazda gördükten sonra eski cihazdakileri silebilirsin.')))),
      CM.kur.ios && !CM.kur.kurulu() ? ui.bilgi(ui.neden('Safari’de kayıtlar silinebilir: App Store’daki uygulamaya geç, ara sıra yedek al.', 'Safari, yedi gün açılmayan sitelerin kayıtlarını silebilir. Uygulama ve düzenli yedek kayıtlarını korur.'), 'uyari') : null,
      el('div', { class: 'ayar-satir' },
        el('div', el('span', 'Tüm verimi sil'), el('small', 'Bu cihazdaki öğrenci kayıtlarını kalıcı olarak siler. Veli ve öğretmen kayıtlarına dokunmaz.')),
        ui.dugme('Sil', { tur: 'tehlike', etiket: 'Tüm verimi sil', tikla: hepsiniSil })));
  }

  /* ---------- ana ekrana ekleme ---------- */
  function eskiMasa() { return !!(CM.kayitKoru && CM.kayitKoru.anaEkranda && CM.kayitKoru.anaEkranda()); }      // iPhone ve iPad'de ana ekrana eklenmiş eski masa (1.1)
  function kurKart() {
    var govde;
    if (CM.kur.kurulu()) govde = [ui.bilgi('Masan ana ekranından açılmış görünüyor. Bir kez açtıktan sonra çoğu bölüm internetsiz çalışır.', 'iyi'),
      el('p', { class: 'ikincil' }, 'Telefonun “uygulama simgesi güncellensin mi?” diye sorarsa onaylayabilirsin; iPhone ve iPad’de eski simge kalabilir. Ana ekrandaki simgeyi silme; kayıtların gidebilir.'),
      CM.kayitKoru && CM.kayitKoru.gecis ? CM.kayitKoru.gecis({ yedekAl: yedekAl }) : null];
    else if (CM.kur.istem) govde = [
      el('p', 'Ana ekrana eklersen uygulama gibi tek dokunuşla açılır, internet olmadan da çalışır.'),
      el('div', ui.dugme('Ana ekrana ekle', { tur: 'ana', simge: 'telefon', tikla: function () { CM.kur.iste().then(function (t) { if (t && CM.ilkgun) CM.ilkgun.isaretle('anaEkran'); yenile('#bolum-kur summary'); }); } }))];
    else if (CM.kur.ios) govde = [
      el('p', 'iPhone ve iPad’de Masadayım App Store’dan indirilir. Ücretsiz ve reklamsız.'),
      el('div', ui.appStore()),
      ui.bilgi(ui.neden('Kayıt girdiysen önce “Yedek al”; uygulamada “Yedekten geri yükle”.', 'Uygulamanın kayıtları Safari’dekiyle ortak değildir.'), 'uyari')];
    else govde = [
      ui.neden('Tarayıcı menüsünden (⋮ ya da ⋯) “Ana ekrana ekle” ya da “Uygulamayı yükle”ye bas.', 'Bilgisayarda adres çubuğundaki yükle simgesi de aynı işi görür.', { ad: 'Bilgisayarda?' }),
      el('p', { class: 'ikincil' }, 'Seçenek görünmüyorsa tarayıcın bu özelliği desteklemiyor olabilir; uygulama sekmede de aynı şekilde çalışır.')];
    var ios = CM.kur.ios && !CM.kur.kurulu(), ad = ios ? 'App Store’dan indir' : eskiMasa() ? 'App Store uygulamasına geç' : 'Ana ekrana ekle';
    return el('section', { class: 'kart', id: 'bolum-kur', 'aria-label': ad },
      ui.baslik('telefon', ad, { tabindex: '-1' }), govde,
      !CM.kur.kurulu() ? el('div', ui.dugme(ios ? 'İndirdim' : 'Ekledim', { tur: 'sade', tikla: function () { if (CM.ilkgun) CM.ilkgun.isaretle('anaEkran'); ui.bildir('Güzel. Listende işaretlendi.'); } })) : null);
  }

  /* ---------- hakkında ve gizlilik ---------- */
  function hakkindaKart() {
    function m(metin, ayrinti) { return el('li', ui.simge('tik', { boyut: 20 }), ayrinti ? ui.neden(metin, ayrinti) : el('span', metin)); }
    return el('section', { class: 'kart', 'data-dengele': 'dip', 'aria-label': 'Hakkında ve gizlilik' },
      ui.baslik('kilit', 'Hakkında ve gizlilik'),
      el('ul', { class: 'madde-liste' },
        m('Ücretsiz ve reklamsız. Hesap yok.'),
        m('Üçüncü taraf izleme yok; öğrenciler birbirine mesaj atamaz.'),
        m('Kayıtların bu cihazda durur. Hesap, okul, telefon, doğum tarihi gerekmez.', 'E-posta yalnız 18 yaşından büyüksen, bize yazarken cevap için sorulur; boş bırakabilirsin.'),
        m('Kayıtların, cihazlarını bağlamadıkça hiçbir yere gitmez. Kendiliğinden yalnız isimsiz bir sayım gider; kapatabilirsin. ' + (CM.ekran.var('pano') && !(CM.panoKapali && CM.panoKapali(V.al('profil', {}) || {})) ? 'Pano, bildirim' : 'Bildirim') + ', Bize yaz ve eşitleme yalnız sen kullanırsan çalışır.', el('div', el('p', 'Masa yalnız kendi sitemizden ve sunucumuzdan bilgi okur: sınav, soru, duyuru, ilan, tanıtım sayıları.'), el('p', 'İsimsiz bir sayım gider: günde bir “bugün açıldı”, masayı kurma, ilk kayıt ve geri dönme adımları, masa hata verirse hatanın adı ve yeri; odak sırasında sessiz kütüphane sayacı. Ayarlar’dan kapatırsın.'), el('p', 'Cihazlarını bağlarsan kayıtların yalnız kilitli olarak gider. Bunun dışında yalnız tıkladığın dış bağlantılar ve onayladığın video oynatıcı vardır.'))),
        m('Bir kez açtıktan sonra çoğu bölüm internetsiz çalışır.'),
        m('Net hesabı sınavın kuralına göre yapılır; puan hesabı yapılmaz.', 'Puanı ÖSYM ve MEB, o sınava girenlerin sonuçlarına göre hesaplar.')),
      ui.neden('Velin ve öğretmenin yalnız senin gönderdiğini görür.', durust(), { ad: 'Nasıl çalışır?' }),
      CM.rol && !CM.ornekKip ? CM.rol.satir() : el('div', { class: 'dugmeler' },
        el('a', { class: 'dugme ikinci', href: 'veli/' }, 'Veli misiniz?'),
        el('a', { class: 'dugme ikinci', href: 'ogretmen/' }, 'Öğretmen misiniz?')),
      el('p', { class: 'ikincil' }, 'Sürüm ' + CM.SURUM_AD + (S.veri() && S.veri().guncelleme ? ' · sınav bilgileri ' + T.trTarih(S.veri().guncelleme, { yil: true }) + ' tarihli' : '')));
  }
  function kucukMu() { return CM.kucukMu ? CM.kucukMu(profil()) : profil().on8Alti !== false; }      // ortak yaş kuralı (veri.js)
  function oneriAc() {
    var p = profil(), kod = CM.ekran.aktif(), e = kod && CM.ekran.var(kod) ? kod : '';
    var eAd = CM.ekran.liste().filter(function (x) { return x.kod === e; }).map(function (x) { return x.ad; })[0], P = null; try { P = S.program(p.program); } catch (x) { P = null; }
    ui.oneriAc({ rol: 'Öğrenci', ekran: eAd || (e ? e : 'Daha'), sinav: P ? P.kisaAd || P.ad : '', kucuk: kucukMu() });
  }
  CM.oneriAc = oneriAc;
  function sorunAc() { var e = CM.ekran.aktif(); CM.sorun.ac({ ekran: e && CM.ekran.var(e) ? e : '', kucuk: kucukMu() }); }
  function oneriKart() {
    return el('section', { class: 'kart', id: 'bolum-oneri', 'aria-label': 'Bize yaz' },
      ui.baslik('konus', 'Bize yaz'),
      el('p', 'Soru, öneri ya da bir sorun: buradan yaz, doğrudan bize gelir. Kayıtların eklenmez.'),
      el('div', { class: 'dugmeler' },
        ui.dugme('Bize yaz', { tur: 'ana', simge: 'konus', tikla: CM.sorun ? sorunAc : oneriAc })),
      el('p', { class: 'ikincil' }, (CM.sorun && (!kucukMu() && !CM.ornekKip ? CM.sorun.SOZ : CM.sorun.SOZ_YOK)) || ''));      // e-posta yalnız 18 yaş üstüne sorulur, örnek masada hiç sorulmaz: söz pencereyle aynı
  }
  /* Şifresiz (profilsiz) masa: "Masanı şifreyle koru" (kisi.js koru). Şifreli profilde görünmez. Eşitleme yalnız şifreli masada açılır. */
  function koruKart() {
    var K = V.kisi, a = K && K.aktif();
    if (!CM.kisi || !CM.kisi.koru || (K.var() && a && a.kilitli)) return null;
    return el('section', { class: 'kart', id: 'bolum-koru', 'aria-label': 'Masanı şifreyle koru' },
      ui.baslik('kilit', 'Masanı şifreyle koru'),
      el('p', '4 haneli bir şifre koyarsan masan her açılışta şifre ister; kayıtların olduğu gibi kalır.'),
      el('div', { class: 'dugmeler' }, ui.dugme('Şifre koy', { tur: 'ana', simge: 'kilit', tikla: function () { CM.kisi.koru({ not: '4 haneli bir şifre koy; masan her açılışta şifre ister, kayıtların olduğu gibi kalır.' }); } })));
  }
  function zorlanmaKart() {
    return el('section', { class: 'kart sakin', 'aria-label': 'Zorlandığında' },
      ui.baslik('kalp', 'Zorlandığında'),
      el('p', 'Kendini çok yorgun ya da bunalmış hissediyorsan ' + ((V.al('profil', {}) || {}).on8Alti === false ? 'güvendiğin biriyle ya da bir uzmanla' : 'okulundaki rehber öğretmenle ya da güvendiğin bir yetişkinle') + ' konuş. Mola vermek geri kalmak değildir. Biri sana zarar veriyorsa ALO 183’ü arayabilirsin; ücretsizdir, gece gündüz açıktır. Acil durumda 112’yi ara.'));
  }

  /* ---------- açılır kartlar: kapalıyken görünen tek satır ---------- */
  var TEMA_AD = { oto: 'Cihaza uyar', acik: 'Açık', koyu: 'Koyu', kontrast: 'Yüksek kontrast' };
  function acikKapali(v) { return v ? 'Açık' : 'Kapalı'; }
  var OZET = {
    profil: function () { var p = profil(), g = S.program(p.program); return g ? (g.kisaAd || g.ad) + ' · günde ' + T.dkYaz(p.gunlukHedefDk >= 15 ? p.gunlukHedefDk : 120) : 'Sınavını seç'; },
    profiller: function () { var n = V.kisi.liste().length, a = V.kisi.aktif(); return n ? n + ' profil' + (a ? ' · şu an ' + a.ad : '') : 'Tek kişi kullanıyor'; },
    gorunum: function () { var a = ayar(), r = CM.renk && V.renkAl ? CM.renk.bul(V.renkAl()) : null; return (TEMA_AD[a.tema] || TEMA_AD.oto) + (r && a.tema !== 'kontrast' ? ' · ' + r.ad : '') + (a.yazi === 'buyuk' ? ' · büyük yazı' : ''); },
    okuma: function () { var a = ayar(), n = [a.harfGenis === true, a.satirGenis === true, a.tema === 'kontrast', a.yazi === 'buyuk'].filter(Boolean).length; return n ? n + ' seçenek açık' : 'Hepsi kapalı'; },
    erisim: function () { return 'Sesli okuma ' + acikKapali(ayar().sesli === true).toLocaleLowerCase('tr'); },
    tasarruf: function () { return ayar().veriKip === 'her' ? 'Her bağlantıda' : 'Yalnız Wi-Fi’da'; },
    bildirim: function () { var a = V.hizli && V.hizli.al('zilAyar', null); return a && a.mod === 'anlik' ? 'Anlık' : a && a.mod === 'gunluk' ? 'Günlük özet' : 'Kapalı'; },
    kutuphane: function () { return acikKapali(CM.kutuphane ? CM.kutuphane.acik() : ayar().kutuphane !== false); },
    ag: 'Bağlandığı adresler',
    veri: function () {
      if (!V.kalici) return { metin: V.oncedenVar ? 'Kayıtların şu an açılamadı; sayfayı yenile' : 'Bu sekmede kayıtlar saklanmaz', uyari: true };
      var son = V.ic('sonYedek'), g = typeof son === 'string' && T.gecerli(T.yerelGun(son)) ? T.yerelGun(son) : null;
      return { metin: 'Son yedek: ' + (g ? T.goreli(g) : 'henüz yok'), uyari: !g || T.gunFark(T.bugun(), g) >= 14 };
    },
    koru: 'Şifre konmadı',
    kur: function () { return CM.kur.kurulu() ? 'Ana ekrandan açıldı' : { metin: CM.kur.ios ? 'Tarayıcıdan açıldı' : 'Henüz eklenmedi', uyari: !!CM.kur.ios }; },
    hakkinda: function () { return 'Sürüm ' + CM.SURUM_AD; },
    oneri: 'Soru, öneri ya da sorun',
    zorlanma: 'Yorgunsan ya da bunaldıysan'
  };
  function acilirKart(kod, kart) { return kart && CM.acilir.kart(kart, { ekran: 'ayarlar', kod: kod, ilk: kod === 'profil', kapali: ['profil', 'gorunum', 'esitle', 'veri'].indexOf(kod) < 0 && !(kod === 'kur' && eskiMasa()), ozet: OZET[kod] }); }      // bilgisayarda da yalnız en çok kullanılan dört bölüm açık gelir; ötekiler özet satırıyla kapalı durur
  /* Cihazlarım kartı kendi içini eşitleme durumu değiştikçe yeniden çizer (esitle.js); özet satırı karttaki sayıdan ve uyarıdan okunur. */
  function cihazKart() {
    var k = CM.esitle && CM.esitle.destek ? CM.esitle.kart() : null;
    if (!k) return null;
    acilirKart('esitle', k);
    var ic = k.querySelector('.ack-ic');
    function oku() {
      var say = ic.querySelector('.cihaz-say'), u = ic.querySelector('.bilgi.uyari'), m = u ? u.textContent.trim() : '', f = /^(\d+) fotoğraf/.exec(m);
      if (u) return { metin: CM.esitle.durum && CM.esitle.durum().kod === 'cevrimdisi' && !f ? 'İnternet yok; gelince eşitlenir' : f ? f[1] + ' fotoğraf yalnız çekildiği cihazda' : m.split(/[.;]/)[0], uyari: true };
      return say ? say.textContent.trim() : ic.querySelector('.dugme') ? 'Henüz bağlı cihaz yok' : 'Denetleniyor…';
    }
    CM.acilir.ozet(k, oku);
    if (window.MutationObserver) new window.MutationObserver(function () { CM.acilir.ozet(k, oku); }).observe(ic, { childList: true, subtree: true });
    return k;
  }

  function ciz(kap, param, yeniden) {
    var sutun = ui.sutunlu([acilirKart('profil', profilKart()), CM.kisi ? acilirKart('profiller', CM.kisi.kart()) : null, acilirKart('gorunum', gorunumKart()), acilirKart('okuma', okumaKart()), acilirKart('erisim', erisKart()), acilirKart('tasarruf', tasarrufKart()),
      CM.zil ? acilirKart('bildirim', CM.zil.ayarKart()) : null, acilirKart('kutuphane', kutuphaneKart()), acilirKart('ag', agKart()), acilirKart('veri', veriKart()), acilirKart('koru', koruKart()), cihazKart(), acilirKart('kur', kurKart()), acilirKart('oneri', oneriKart()), acilirKart('zorlanma', zorlanmaKart()), acilirKart('hakkinda', hakkindaKart())]);
    kap.appendChild(CM.acilir.cubuk(function () { return kap; }));
    kap.appendChild(sutun);
    if (param === 'veri' && CM.ilkgun && profil().kurulum) CM.ilkgun.isaretle('yedek');
    /* #/ayarlar/<kart>: kart kapalıysa açılır, sayfa ona iner. Aynı ekran yeniden çizilince (yeniden) kişinin kapattığı kart açılmaz, sayfa yerinden oynamaz. */
    if (!yeniden && typeof param === 'string' && /^[a-z]+$/.test(param)) CM.acilir.ac(document.getElementById('bolum-' + param));
    return function () { if (agTemizle) { agTemizle(); agTemizle = null; } };
  }

  CM.ekran.kaydet({ kod: 'ayarlar', ad: 'Ayarlar', simge: 'ayar', sira: 990, grup: 'daha', ciz: ciz });
})();
