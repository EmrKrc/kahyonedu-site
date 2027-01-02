/* Masadayım · veli sayfası ve öğretmen ekranının ORTAK işlevleri (23.12; kesin tasarım P9, P13, P20). Yalnız bu iki sayfada yüklenir.
   CM.ortakRol:
     iosGerek() → bool                         iPhone/iPad TARAYICISINDA mıyız (ana ekrandan açılmamış)?
     iosSor({rol, baglanti, burada, adet?}) → bool
                                               "Bu özeti sakla" / "Sınıfa ekle"den önce: özet uygulamaya nasıl geçer? true: pencere açıldı (çağıran beklemeli);
                                               false: soru gerekmedi (çağıran bugünkü gibi kaydeder). rol: 'veli' | 'ogretmen' · baglanti: özetin tam bağlantısı (metin ya da işlev)
                                               · burada(): "Şimdilik burada sakla" seçilince çağrılır. · adet: birden çok özet bekliyorsa sayısı (öğretmenin toplu yolu);
                                               baglanti o zaman alt alta bütün bağlantılardır, metinler çoğul yazılır.
     ek(kol, iz, izBos) → {al, koy, degistir, kisiSil, sil, artik, temizle}
                                               Yeni alanların ayrı koleksiyonu (22.12 kararı): kol 'veli_ek' | 'ogr_ek'; iz 'veli_ayar' | 'ogr_ayar'. Aşağıda.
     dosyaVer(ad, metin, tur) → Promise<'paylasildi'|'indirildi'|'vazgecildi'>
                                               Dosyayı paylaşma penceresiyle verir (kişi kendi e-postasını, bulut klasörünü, belleğini seçer); desteklenmiyorsa indirir.
                                               Tarayıcı .json dosyasını paylaşmıyorsa aynı içerik .txt adıyla (text/plain) paylaşılır: yedek YÜKLEYEN pencere .txt'yi de
                                               kabul etmelidir (kabul: '.json,.txt,application/json,text/plain'). 'indirildi' dönerse dosya BU CİHAZA inmiştir; çağıran söyler.
     ortakCihazSor({rol, onay, yedekVer, kilitKur, okul}) → Promise<'hayir'|'evet'|'okul'|null>
                                               "Bu cihazı başkası da kullanıyor mu?" · önce yedek, sonra kilit. Sorulduğunu ÇAĞIRAN saklar (ek kayıt).
                                               onay: az önceki kaydın onay cümlesi (ör. "Özet bu cihaza kaydedildi."); pencerenin ilk satırında yazılır, çünkü
                                               pencere açılınca arkadaki bildirim şeridi okunamaz. "Geri al" şeridi dururken bu soru AÇILMAZ (çağıran açmaz).
     adFarkli(onceki, yeni) → bool             İki ad da dolu ve gerçekten farklı mı (harf büyüklüğü ve boşluk farkı sayılmaz)?
     adSor({rol, onceki, yeni, cumle?, adet?, oku?}) → Promise<true|false|null>   (cumle: adlar yerine yazılacak cümle; öğretmende "Adları gizle" açıkken)
                                               "Aynı çocuğunuz mu?" true: aynı kişi (kaydet) · false: başka biri (kaydetme; açıklama gösterildi) · null: yanıtsız kapatıldı.
                                               Öğretmende: adet = eklenmeyecek özet sayısı (toplu yapıştırma) · oku(kutu): "Hayır"dan sonra özeti pencerenin içine çizer
                                               (kaydedilmez, kapatana kadar okunur; öğretmenin ekranında özet arkada açık durmaz).
   iPhone'da ana ekrandaki uygulamanın kaydı Safari'dekinden AYRIDIR (kayitkoru.js). Bu yüzden özet Safari'de saklanmadan önce uygulamaya geçirme yolu gösterilir.
   Yanıt cihaz geneli küçük bir işarette durur: localStorage 'cm2_ios_kurulu' = '1'. Kayıt değildir; yedeğe, eşitlemeye ve taşımaya girmez.
   Pano ve bağlantı hiçbir yere yazılmaz. */
(function () {
  'use strict';
  var w = window, CM = w.CM = w.CM || {};
  var ui = CM.ui, V = CM.veri;
  if (!ui || !V) return;
  var el = ui.el, O = CM.ortakRol = {};
  var IOS_ISARET = 'cm2_ios_kurulu';

  function ortam() { try { return CM.ortam ? CM.ortam() : {}; } catch (e) { return {}; } }
  function lsAl(k) { try { return w.localStorage.getItem(k); } catch (e) { return null; } }
  function lsKoy(k, v) { try { if (v === null) w.localStorage.removeItem(k); else w.localStorage.setItem(k, v); } catch (e) { /* saklanamazsa soru bir sonraki sefer yeniden sorulur */ } }

  /* Tek pencere, içeriği adım adım değişir (art arda pencere açıp kapatmak geri tuşu geçmişini karıştırır).
     goster({baslik, icerik:[öğe…], eylemler:[{ad, tur, tikla}]}) · kapat(deger) · bitti: Promise (pencere kapanınca) */
  function akis() {
    var p = ui.pencere({ baslik: '', icerik: [] }), h = p.dialog.querySelector('h2');
    return {
      bitti: p.bitti,
      kapat: function (v) { p.kapat(v); },
      goster: function (a) {
        if (h) h.textContent = a.baslik;
        ui.bosalt(p.govde); (a.icerik || []).forEach(function (x) { if (x) p.govde.appendChild(x); });
        ui.bosalt(p.alt); p.alt.hidden = !(a.eylemler && a.eylemler.length);
        (a.eylemler || []).forEach(function (e) { p.alt.appendChild(ui.dugme(e.ad, { tur: e.tur || 'ikinci', tikla: function () { e.tikla(); } })); });
        try { if (h) h.focus(); } catch (e) { /* yok say */ }
      }
    };
  }
  O._akis = akis;

  /* ---------- iPhone ve iPad: özet uygulamaya nasıl geçer? (P9) ---------- */
  O.iosGerek = function () { var o = ortam(); return !!(o.ios && !o.kurulu); };
  O.iosKurulu = function () { return lsAl(IOS_ISARET) === '1'; };
  function cihazAd() { return /iPhone|iPod/.test(String((w.navigator || {}).userAgent || '')) ? 'iPhone’da' : 'iPad’de'; }
  O.iosSor = function (s) {
    s = s || {};
    if (!O.iosGerek()) return false;
    var bag = typeof s.baglanti === 'function' ? s.baglanti() : s.baglanti;
    if (typeof bag !== 'string' || !bag) return false;
    var ogr = s.rol === 'ogretmen', o = ortam(), A = akis(), cok = s.adet > 1;
    var KOPYA = cok ? 'Bekleyen ' + s.adet + ' özetin bağlantılarını kopyalayın.' : 'Bu özetin bağlantısını kopyalayın.', KOPYA_AD = cok ? 'Bağlantıları kopyala' : 'Bağlantıyı kopyala';
    var DUGME = ogr ? '“Gelen özetleri ekle”ye' : '“Çocuğumun gönderdiği özeti aç”a', ROL = ogr ? '“Öğretmenim”i' : '“Veliyim”i';
    function burada() { A.kapat(); if (s.burada) setTimeout(s.burada, 120); }   // pencere kapanışı geri tuşu geçmişini bir adım geri alır; sıradaki pencere ondan sonra açılır
    /* "Bağlantıyı kopyala": kopyalanamazsa bağlantı elle seçilecek kutuda gösterilir. kopyalandi(): işaret yazmak için. */
    function kopyaAdim(metin, ad, kopyalandi) {
      var durum = el('p', { class: 'ikincil', role: 'status' }), kutu = ui.metinAlani({ satir: 3, en: Math.max(13000, bag.length) });
      kutu.value = bag; kutu.readOnly = true; kutu.hidden = true; kutu.setAttribute('aria-label', cok ? 'Özet bağlantıları' : 'Özet bağlantısı');
      var d = ui.dugme(ad, { tur: 'ana', simge: 'baglanti', tikla: function () {
        ui.kopyala(bag).then(function (tamam) {
          if (tamam) { durum.textContent = 'Kopyalandı.'; if (kopyalandi) kopyalandi(); return; }
          durum.textContent = cok ? 'Kendiliğinden kopyalanamadı; aşağıdaki bağlantıları elle seçip kopyalayın.' : 'Kendiliğinden kopyalanamadı; aşağıdaki bağlantıyı elle seçip kopyalayın.'; kutu.hidden = false;
          try { kutu.focus(); kutu.select(); } catch (e) { /* yok say */ }
        });
      } });
      return el('li', el('div', { class: 'yigin sik' }, el('span', metin), el('div', { class: 'dugmeler' }, d), durum, kutu));
    }
    function adim(m) { return el('li', el('span', m)); }
    var UYARI = cok ? 'Bu bağlantıları yalnız kendi Masadayım uygulamanıza yapıştırın. Açan herkes özetleri görür.' : 'Bu bağlantıyı yalnız kendi Masadayım uygulamanıza yapıştırın. Açan herkes özeti görür.';
    var YAPISTIR = cok ? ' dokunun, bağlantıları yapıştırın.' : ' dokunun.';
    function ikiAdim() {
      A.goster({ baslik: cok ? 'Özetleri Masadayım’da açın' : 'Özeti Masadayım’da açın',
        icerik: [
          el('ol', { class: 'adimlar' },
            kopyaAdim(KOPYA, KOPYA_AD),
            adim('Masadayım uygulamasını açın, ' + DUGME + YAPISTIR)),
          el('p', UYARI),
          el('div', { class: 'dugmeler' }, ui.dugme('Uygulamayı kaldırdım', { tur: 'sade', tikla: function () { lsKoy(IOS_ISARET, null); ucAdim(); } }))],
        eylemler: [{ ad: 'Şimdilik burada sakla', tikla: burada }] });
    }
    function ucAdim() {
      A.goster({ baslik: cihazAd() + ' özetler Masadayım uygulamasında saklanır',
        icerik: [
          el('p', 'Tarayıcıda saklanan kayıtlar uzun süre açılmazsa silinebilir.'),
          el('ol', { class: 'adimlar' },
            el('li', el('div', { class: 'yigin sik' }, el('span', 'Masadayım’ı App Store’dan indirin. ', el('b', 'Yalnız bir kez.')), CM.ui.appStore && CM.APPSTORE ? el('div', CM.ui.appStore()) : null)),
            kopyaAdim(KOPYA, KOPYA_AD, function () { lsKoy(IOS_ISARET, '1'); }),   // 2. adıma gelen, 1. adımı tamamlamıştır: sonraki haftalarda soru sorulmaz
            adim('Masadayım uygulamasını açın, ' + ROL + ' seçin, ' + DUGME + YAPISTIR)),
          el('p', UYARI)],
        eylemler: [{ ad: 'Şimdilik burada sakla', tikla: burada }] });
    }
    function soru() {
      A.goster({ baslik: 'Masadayım uygulaması bu cihazda var mı?',
        icerik: [el('p', { class: 'ikincil' }, 'App Store’dan indirdiyseniz ya da ana ekrana eklediyseniz vardır.')],
        eylemler: [{ ad: 'Hayır', tikla: ucAdim }, { ad: 'Evet, var', tur: 'ana', tikla: function () { lsKoy(IOS_ISARET, '1'); ikiAdim(); } }] });
    }
    /* Bir uygulamanın kendi penceresi (Instagram, Messenger…): "Ana Ekrana Ekle" orada bulunmaz; ilk adım tarayıcıda açmaktır. */
    function icPencere() {
      A.goster({ baslik: 'Önce bu sayfayı tarayıcınızda açın',
        icerik: [
          el('p', (o.ic && o.ic !== 'uygulama' ? o.ic + ' penceresinde' : 'Bu pencerede') + ' kayıtlar saklanmaz.'),
          cok ? el('ol', { class: 'adimlar' },
            kopyaAdim(KOPYA, KOPYA_AD),
            adim('Safari’de Masadayım’ın öğretmen masasını açın, ' + DUGME + ' dokunup yapıştırın. Saklama adımları orada gösterilir.'))
          : el('ol', { class: 'adimlar' },
            kopyaAdim('Bu özetin adresini kopyalayın.', 'Adresi kopyala'),
            adim('Safari’yi açıp adres çubuğuna yapıştırın. Özet orada açılır; saklama adımları orada gösterilir.')),
          el('p', cok ? UYARI.replace('Masadayım uygulamanıza', 'tarayıcınıza') : 'Bu adresi yalnız kendi tarayıcınıza yapıştırın. Açan herkes özeti görür.')],
        eylemler: [{ ad: 'Şimdilik burada sakla', tikla: burada }] });
    }
    if (o.ic) icPencere(); else if (O.iosKurulu()) ikiAdim(); else soru();
    return true;
  };

  /* ---------- ek kayıt: yeni alanların ayrı koleksiyonu (22.12 kararı) ----------
     Veli ve öğretmen için YENİ alan veli_ayar / ogr_ayar / veli_ogrenciler / ogr_siniflar içine konmaz: açık kalmış eski sürümlü sekme o kayıtları bütün olarak
     yazabilir ve yeni alanı siler. Eski sürümün hiç yazmadığı ayrı koleksiyona konur. Biçim: kişi kimliğiyle anahtarlı nesne
        { _iz: 1, <kisi>: { alan: değer, … } }      kisi: '_veli' (velinin kendisi) · '_ogr' (öğretmenin kendisi) · öğrencinin kimliği
     Önek veli_ / ogr_ olduğu için öğrencinin "Tüm verimi sil"i, ilk profil silme ve eşitleme dokunmaz; yedeğe ve "hepsini sil"e sayfa kodu ekler.
     iz: eski sürümün "hepsini sil"de sildiği koleksiyon. Ek kayıt yazılırken iz koleksiyonu yoksa boş değerle açılır (izBos; verilmezse boş nesne.
     Öğretmende iz `ogr_siniflar`dır, boş değeri boş dizidir: eski öğretmen kodu "hepsini sil"de yalnız onu siler). Sonradan ek kayıt durduğu hâlde
     iz koleksiyonu yoksa eski sürümlü bir sekme bütün kayıtları silmiştir: artik() true döner, temizle() ek kaydı da siler (silinen geri gelmez).
     Yazım, bellekteki kopyaya değil DEPODAKİ hâle bakar ve ek kayıt ile iz koleksiyonunu TEK işlemde yazar (V.depodaDegistir): iletisi ulaşmamış
     (bayat) sekme, öbür sekmenin yazdığı ayarı boş nesneyle ezmez, öbür sekmenin ek kaydını da silmez; iz yazılamazsa ek kayıt da yazılmaz.
     BİLİNEN SINIR (karar bekliyor): eski sürümlü sekmede "hepsini sil" dendikten sonra AYNI eski sekmede yeni kayıt yapılırsa iz koleksiyonu yeniden
     açılır; artik() bunu ayırt edemez ve ek kayıt (velinin kendi adımları, sorunun sorulduğu gün) yerinde kalır. Kesin ayırmanın yolu iz koleksiyonuna
     işaret koymaktır; o da bayat eski sekmenin işareti düşürüp sağlam ek kaydı sildirmesi demektir (kayıp daha ağır). Bu yüzden işaret konmadı. */
  function nesneMi(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  /* Kişinin KENDİ bölümünde (adı _ ya da . ile başlar) gerçek kayıt var mı: dolu dizi ya da dolu nesne. Yalın değerler (gün, seçim) ayardır. */
  function kendiDolu(e) {
    return nesneMi(e) && Object.keys(e).some(function (k) {
      var x = e[k];
      return /^[_.]/.test(k) && nesneMi(x) && Object.keys(x).some(function (a) { var y = x[a]; return Array.isArray(y) ? y.length > 0 : nesneMi(y) && Object.keys(y).length > 0; });
    });
  }
  O.ek = function (kol, iz, izBos) {
    function bos() { return izBos === undefined ? {} : JSON.parse(JSON.stringify(izBos)); }
    function hepsi() { var e = V.al(kol, null); return nesneMi(e) ? e : null; }
    function kisi(k) { var e = hepsi(), x = e ? e[k] : null; return nesneMi(x) ? x : null; }
    var depoda = typeof V.depodaDegistir === 'function';   // yoksa (önbellekte eski veri.js) bellekteki kopyayla yazılır
    var E = {
      kol: kol,
      al: function (k, alan, vars) { var x = kisi(k); return x && Object.prototype.hasOwnProperty.call(x, alan) ? x[alan] : vars; },
      /* fn(kisiNesnesi): yerinde değiştirir. Promise<bool> (false: saklanamadı) */
      degistir: function (k, fn) {
        function uygula(e) {
          if (!nesneMi(e)) e = {};
          if (!nesneMi(e[k])) e[k] = {};
          fn(e[k]);
          if (iz) e._iz = 1;
          return e;
        }
        if (depoda) return V.depodaDegistir(iz ? [kol, iz] : [kol], function (D) {
          var L = [[kol, uygula(D[kol])]];
          if (iz && D[iz] === undefined) L.push([iz, bos()]);
          return L;
        });
        var izSoz = iz && V.al(iz, undefined) === undefined ? V.koy(iz, bos()) : Promise.resolve(true);
        return izSoz.then(function (izTamam) {
          if (izTamam === false && V.kalici) return false;   // iz yazılamadı: ek kayıt da yazılmaz (yoksa sonraki açılışta artık sayılıp silinirdi)
          return V.degistir(kol, uygula, {});
        });
      },
      koy: function (k, alan, deger) { return E.degistir(k, function (x) { if (deger === undefined) delete x[alan]; else x[alan] = deger; }); },
      /* Bir kişinin (ör. sınıftan çıkarılan öğrencinin) ek kaydını siler. */
      kisiSil: function (k) {
        if (!kisi(k)) return Promise.resolve(true);
        if (depoda) return V.depodaDegistir([kol], function (D) { if (!nesneMi(D[kol]) || !(k in D[kol])) return []; delete D[kol][k]; return [[kol, D[kol]]]; });
        return V.degistir(kol, function (e) { delete e[k]; }, {});
      },
      sil: function () { return V.koy(kol, undefined); },
      artik: function () { var e = hepsi(); return !!e && !!iz && e._iz === 1 && V.al(iz, undefined) === undefined; },
      /* Silmeden önce depoya bakılır: iz koleksiyonu depoda duruyorsa (bu sekmenin belleği bayat) ek kayıt silinmez. Promise<bool> (true: silindi) */
      temizle: function () {
        var silindi = false;
        if (!E.artik()) return Promise.resolve(false);
        if (!depoda) return kendiDolu(hepsi()) ? V.koy(iz, bos()).then(function () { return false; }) : E.sil().then(function () { return true; });
        return V.depodaDegistir([kol, iz], function (D) {
          if (!nesneMi(D[kol]) || D[kol]._iz !== 1 || D[iz] !== undefined) return [];
          /* İz yokluğu her zaman "hepsini sil" demek değildir: eski sürümlü sekmede yer kalmayınca geri alınan yedek de izi siler (23.12). Kişinin kendi defteri, programı,
             yolları varsa onlar DURUR ve iz geri konur; yalnız silinen öğrenci/çocuklara ait bölümler çıkar. Silmek isteyen, yeni sürümde “hepsini sil” der. */
          if (kendiDolu(D[kol])) { Object.keys(D[kol]).forEach(function (k) { if (!/^[_.]/.test(k)) delete D[kol][k]; }); return [[kol, D[kol]], [iz, bos()]]; }
          silindi = true; return [[kol, undefined]];
        }).then(function (t) { return silindi && (t !== false || !V.kalici); });
      }
    };
    return E;
  };
  /* Yedekten gelen dizi cihazdakiyle anahtarına göre (ör. hafta başı, tarih) birleşir: cihazda olan satır EZİLMEZ, yalnız olmayan eklenir. Yeni dizi döner. */
  O.anahtarlaBirlestir = function (yerel, gelen, anahtar) {
    var L = (Array.isArray(yerel) ? yerel : []).slice(), var_ = {};
    L.forEach(function (x) { var a = anahtar(x); if (a != null) var_['_' + a] = 1; });
    (Array.isArray(gelen) ? gelen : []).forEach(function (x) { var a = anahtar(x); if (a == null || var_['_' + a] === 1) return; var_['_' + a] = 1; L.push(x); });
    return L;
  };

  /* ---------- dosyayı paylaşarak verme (P13) ----------
     Ortak cihazda yedek dosyası İndirilenler klasörüne düşmesin: cihaz dosya paylaşımını destekliyorsa paylaşma penceresi açılır. Dokunuşun içinden çağrılmalıdır. */
  O.dosyaVer = function (ad, metin, tur) {
    var n = w.navigator || {}, dosya = null;
    tur = tur || 'application/json';
    /* Bazı tarayıcılar (Android'de Chrome) .json dosyasını paylaşmaz, düz metni paylaşır: aynı içerik .txt adıyla denenir (gerçek cihazda ölçülmedi). */
    function dene(a, t) { try { var d = new w.File([metin], a, { type: t }); return n.canShare({ files: [d] }) ? d : null; } catch (e) { return null; } }
    if (n.share && n.canShare && typeof w.File === 'function') dosya = dene(ad, tur) || (/\.json$/i.test(ad) ? dene(ad.replace(/\.json$/i, '.txt'), 'text/plain') : null);
    if (!dosya) { ui.dosyaIndir(ad, metin, tur); return Promise.resolve('indirildi'); }
    return n.share({ files: [dosya], title: dosya.name || ad }).then(function () { return 'paylasildi'; }, function (e) {
      if (e && e.name === 'AbortError') return 'vazgecildi';
      ui.dosyaIndir(ad, metin, tur); return 'indirildi';
    });
  };

  /* ---------- ortak cihaz sorusu: önce yedek, sonra kilit (P13) ----------
     s.yedekVer(): yedeği verir → Promise<'paylasildi'|'indirildi'|'vazgecildi'|'alinamadi'> (alinamadi: kayıtlar açılamadı, yedek üretilemedi)
     s.kilitKur(): 4 haneli şifre penceresini açar. "Evet, aldım: kilidi kur" yalnız dosya gerçekten verildiyse ('paylasildi' | 'indirildi') çıkar;
     verilmediyse ana düğme "Yeniden ver"dir ve yedeksiz kilit ancak risk cümlesi görülerek kurulur.
     s.okul: { yedek(), sil() } yalnız öğretmende: okulun ortak bilgisayarında kilit ÖNERİLMEZ (kilit kayıtları şifrelemez, yedeği de korumaz). */
  O.ortakCihazSor = function (s) {
    s = s || {};
    var ogr = s.rol === 'ogretmen', A = akis(), yanit = null;
    function kilit() { A.kapat(); if (s.kilitKur) setTimeout(s.kilitKur, 120); }
    function ver(sonra) { Promise.resolve(s.yedekVer ? s.yedekVer() : 'vazgecildi').then(sonra, function () { sonra('vazgecildi'); }); }
    function aldinizMi(sonuc) {
      if (sonuc === 'alinamadi') {
        A.goster({ baslik: 'Yedek alınamadı',
          icerik: [el('p', { role: 'status' }, 'Kayıtlarınız şu an açılamadı; alınacak yedek eksik olurdu. Sayfayı yenileyip yeniden deneyin.')],
          eylemler: [{ ad: 'Yedeksiz kilit kur', tikla: yedeksiz }, { ad: 'Kapat', tur: 'ana', tikla: function () { A.kapat(); } }] });
        return;
      }
      if (sonuc !== 'paylasildi' && sonuc !== 'indirildi') {   // paylaşma penceresi kapatıldı: "aldım" denemez
        A.goster({ baslik: 'Dosya verilmedi',
          icerik: [el('p', { role: 'status' }, 'Paylaşma penceresi kapandı; yedek dosyası alınmadı.')],
          eylemler: [{ ad: 'Yedeksiz kilit kur', tikla: yedeksiz }, { ad: 'Yeniden ver', tur: 'ana', tikla: function () { ver(aldinizMi); } }] });
        return;
      }
      A.goster({ baslik: 'Dosyayı kendinize aldınız mı?',
        icerik: sonuc === 'indirildi'
          ? [el('p', { role: 'status' }, el('b', 'Dosya bu cihazın İndirilenler klasörüne indi.'), ' Kendi belleğinize, e-postanıza ya da bulut klasörünüze aldıktan sonra oradan silin.')]
          : [el('p', 'Kendi belleğiniz, e-postanız ya da bulut klasörünüz olabilir.'),
            el('p', 'Bu cihazdaki bir klasöre kaydettiyseniz kendinize aldıktan sonra oradan silin.')],
        eylemler: [{ ad: 'Hayır, yeniden ver', tikla: function () { ver(aldinizMi); } }, { ad: 'Evet, aldım: kilidi kur', tur: 'ana', tikla: kilit }] });
    }
    function yedeksiz() {
      A.goster({ baslik: 'Yedeksiz kilit',
        icerik: [el('p', 'Şifreyi unutursanız açma kodunuzla hemen, kodunuz yoksa 7 gün bekleyerek yeni şifre koyarsınız; kayıtlarınız durur. Kayıtları silerek açarsanız yedek olmadan geri gelmez.')],
        eylemler: [{ ad: 'Vazgeç', tikla: onceYedek }, { ad: 'Yine de kur', tur: 'ana', tikla: kilit }] });
    }
    function onceYedek() {
      A.goster({ baslik: 'Önce yedek, sonra kilit',
        icerik: [
          el('p', 'Kilit, sayfayı 4 haneli şifreyle kapatır. Kurunca size bir açma kodu önerilir; şifreyi unutursanız bu kodla hemen, kodunuz yoksa 7 gün bekleyerek yeni şifre koyarsınız. Kayıtları silerseniz yalnız yedek dosyasından döner.'),
          el('p', el('b', 'Yedek dosyası şifreli değildir; bu cihazı kullanan herkes açabilir.'), ' Dosyayı kendi belleğinize ya da kendinize alın, sonra buradan silin.')],
        eylemler: [{ ad: 'Şimdi değil', tur: 'sade', tikla: function () { A.kapat(); } }, { ad: 'Yedeksiz kilit kur', tikla: yedeksiz }, { ad: 'Yedek al ve kilit kur', tur: 'ana', tikla: function () { ver(aldinizMi); } }] });
    }
    /* Okulun ortak bilgisayarı: kilit önerilmez. "Yedeği al"ın sonucu pencerenin içinde yazar (arkadaki bildirim şeridi okunamaz). */
    var OKUL_SONUC = { paylasildi: 'Yedek dosyası verildi. Kendi belleğinizde ya da kendinizde olduğunu görün; sonra buradaki kayıtları silin.',
      indirildi: 'Yedek dosyası bu bilgisayarın İndirilenler klasörüne indi. Kendi belleğinize alın, sonra oradan da silin.',
      vazgecildi: 'Paylaşma penceresi kapandı; yedek dosyası alınmadı.',
      alinamadi: 'Kayıtlarınız şu an açılamadı; alınacak yedek eksik olurdu. Sayfayı yenileyip yeniden deneyin.' };
    function okul(sonuc) {
      A.goster({ baslik: 'Okulun bilgisayarında kayıt bırakmayın',
        icerik: [el('p', 'İşiniz bitince yedeği kendi belleğinize alın ve “Tüm öğretmen verisini sil” ile buradaki kayıtları silin. Kendi cihazınızda yedekten geri yüklersiniz.'),
          typeof sonuc === 'string' && OKUL_SONUC[sonuc] ? el('p', { role: 'status' }, el('b', OKUL_SONUC[sonuc])) : null],
        eylemler: [{ ad: 'Şimdi değil', tur: 'sade', tikla: function () { A.kapat(); } },
          { ad: 'Tüm öğretmen verisini sil', tikla: function () { A.kapat(); if (s.okul && s.okul.sil) setTimeout(s.okul.sil, 120); } },
          { ad: 'Yedeği al', tur: 'ana', tikla: function () { Promise.resolve(s.okul && s.okul.yedek ? s.okul.yedek() : null).then(okul, function () { okul('alinamadi'); }); } }] });
    }
    A.goster({ baslik: 'Bu cihazı başkası da kullanıyor mu?',
      icerik: [typeof s.onay === 'string' && s.onay ? el('p', { role: 'status' }, s.onay) : null, el('p', { class: 'ikincil' }, ogr ? 'Kullanıyorsa öğrencilerinizin özetlerini başkasının görmemesi için ne yapabileceğinizi gösteririz.' : 'Kullanıyorsa sayfayı 4 haneli şifreyle kapatabilirsiniz.')],
      eylemler: ogr
        ? [{ ad: 'Hayır, yalnız ben', tikla: function () { yanit = 'hayir'; A.kapat(); } },
          { ad: 'Evet, kendi cihazım; başkası da kullanıyor', tikla: function () { yanit = 'evet'; onceYedek(); } },
          { ad: 'Evet, okulun ortak bilgisayarı', tikla: function () { yanit = 'okul'; okul(null); } }]
        : [{ ad: 'Hayır, yalnız ben', tikla: function () { yanit = 'hayir'; A.kapat(); } }, { ad: 'Evet', tikla: function () { yanit = 'evet'; onceYedek(); } }] });
    return A.bitti.then(function () { return yanit; });
  };

  /* ---------- ad değişti sorusu (P13) ----------
     Aynı kimlikle farklı ad gelince özet kaydedilmeden önce sorulur. Yalnız YENİ gelen özette; yedekten yüklemede ve birleştirmede sorulmaz (çağıran böyle kullanır). */
  function adKatla(a) { return String(a == null ? '' : a).replace(/\s+/g, ' ').trim().toLocaleLowerCase('tr').replace(/ı/g, 'i'); }
  O.adFarkli = function (onceki, yeni) { var a = adKatla(onceki), b = adKatla(yeni); return !!a && !!b && a !== b; };
  O.adSor = function (s) {
    s = s || {};
    var ogr = s.rol === 'ogretmen', A = akis(), yanit = null;
    A.goster({ baslik: ogr ? 'Aynı öğrenci mi?' : 'Aynı çocuğunuz mu?',
      icerik: [el('p', typeof s.cumle === 'string' && s.cumle ? s.cumle : 'Bu özette ad “' + String(s.yeni) + '” yazıyor; önceki özetlerde “' + String(s.onceki) + '” idi.')],
      eylemler: [{ ad: 'Hayır, başka biri', tikla: function () {
        yanit = false;
        var cok = ogr && s.adet > 1, kutu = null;
        if (ogr && !cok && typeof s.oku === 'function') { kutu = el('div', { class: 'yigin' }); try { s.oku(kutu); } catch (e) { kutu = null; } }
        A.goster({ baslik: cok ? 'Bu özetler eklenmedi' : ogr ? 'Bu özet eklenmedi' : 'Bu özet kaydedilmedi',
          icerik: [el('p', 'Bu masayı iki kişi kullanıyor olabilir. Her biri Masadayım’da kendi profilini açsın; o zaman özeti ayrı bir ' + (ogr ? 'öğrenci' : 'kart') + ' olarak gelir.'),
            el('p', cok ? 'Adı farklı yazılan ' + s.adet + ' özet sınıfa eklenmedi; kayıtlı özetler ve ad olduğu gibi duruyor.'
              : ogr ? (kutu ? 'Bu özet sınıfa eklenmedi; kapatana kadar aşağıda okuyabilirsiniz.' : 'Bu özet sınıfa eklenmedi; kayıtlı özetler ve ad olduğu gibi duruyor.') : 'Bu özet kaydedilmedi; kapatana kadar okuyabilirsiniz.'),
            kutu],
          eylemler: [{ ad: 'Tamam', tur: 'ana', tikla: function () { A.kapat(); } }] });
      } }, { ad: 'Evet, aynı', tur: 'ana', tikla: function () { yanit = true; A.kapat(); } }] });
    return A.bitti.then(function () { return yanit; });
  };
})();
