/* Kahyon Çalışma Masası · CM.veri — TEK veri katmanı.
   IndexedDB "kahyon-cm" / depo "kv" (anahtar = koleksiyon adı, değer = JSON). Açılışta hepsi belleğe alınır;
   okuma eşzamanlı (CM.veri.al), yazma arkadan (CM.veri.koy → Promise).
   Başka hiçbir dosya indexedDB/localStorage'a doğrudan dokunmaz. Sözleşme: Ogrenci/mimari.md §2. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var DEPO = 'kv';
  var RN = CM.renk || null;   // renk seçenekleri tablosu (js/cekirdek/renkerken.js, <head> içinde yüklenir); yoksa renk hiç değişmez
  /* Aşağıdaki dört ad AKTİF PROFİLE göre belirlenir (bkz. "profiller"). İlk/tek profil ve profil kaydı olmayan eski düzen HEP eski adları kullanır:
     kahyon-cm · kahyon-cm-foto · cm2_hizli · kahyon-cm kanalı. Bu yüzden eski tek kullanıcının verisi hiçbir yere TAŞINMAZ. */
  var DB_AD = 'kahyon-cm', FOTO_DB = 'kahyon-cm-foto', HIZLI = 'cm2_hizli', KANAL = 'kahyon-cm';
  var IC_GUNLUK = '_gunluk', IC = '_ic';
  /* "Üstüne yükle"de yedekte anahtarı olmayan bu koleksiyonlar silinmez (eski yedekte hiç yoktu; geri alınamaz içerik: mektup, kaynak kitabı). */
  var KORU = ['kitaplar', 'mektuplar', 'kapsul'];
  /* "Mektuplarımı yedeğe koyma" (ayarlar.mektupHaric, cihaza özgü): bu iki koleksiyon YALNIZ yedek dosyasına girmez; cihazdan silinmez.
     Eşitleme bundan etkilenmez (20.12: eşitlemeden de çıkarmak, anahtar kapanırken öbür cihazlardaki mektubun silinmesine yol açabiliyordu; bilerek yapılmadı). */
  var MEKTUP_HARIC = ['mektuplar', 'kapsul'];
  /* YALNIZ BU CİHAZDA duran kayıtlar (23.12): "Güvendiğim kişiler" (destekkart.js) başkasının telefon numarasını taşır. Asıl kayıt iç addadır (_guven_kisi):
     iç adlar yedeğe, eşitlemeye, taşımaya ve geri yüklemeye zaten girmez. Bu liste ikinci kattır: seçenek ne olursa olsun (haric: [] verilse de)
     yedek dosyasına yazılmaz, yedekten de alınmaz. Eski sürüm bu adı hiç yazmaz; "Kayıtlarımı sil" ve profil silme kaydı siler. */
  var YALNIZ_CIHAZ = ['_guven_kisi', 'guven_kisi', '_cevap_kutusu', 'cevap_kutusu', '_tanisma', 'tanisma'];      // isimsiz cevap kutusunun kodları (cevapkutusu.js) · öğretmen listesi (js/ogrenci/tanisma.js)

  var YAS_IZ = 'yasIz', YAS_BEKLE = 30;                          // bkz. "yaş kuralı"
  var NESNE = ['profil', 'haller', 'destek', 'takvimIsaret', 'gunler', 'dinlenme', 'konular', 'plan', 'erteleme', 'rozetler', 'ilanProfil', 'ayarlar',
    'sayac', 'ilkGun', 'veli_ayar', 'ilgi', 'kaygi', 'baslangic', 'destekIstek', 'pazar10', 'videoKonum', 'ipucu', 'profilResmi', 'gorunumPaylas', 'fotoPaylas', 'cihazlar'];
  var DIZI = ['ozelKonular', 'yanlislar', 'gizliKonular', 'testler', 'denemeler', 'videolar', 'notlar', 'odevler', 'paylasimlar',
    'veli_ogrenciler', 'ogr_siniflar', 'disDersler', 'disDersNot', 'hocayaSor', 'kurallar', 'kitaplar', 'mektuplar', 'kapsul'];

  /* ---------- eski adresten taşıma (kahyon.com.tr/calisma → kahyonmasa.com.tr) ----------
     Eski adresteki köprü sayfası, o cihazdaki kayıtları sıkıştırıp adresin # kısmında getirir (#tasi=…&geri=…; # kısmı sunucuya gitmez).
     Bu dosya yüklenir yüklenmez # temizlenir ve asıl # (ör. veli özeti #p=…) geri konur; gelen paket ilk profilin deposuna "bekleyen" olarak konur
     (masa açılmayan tanıtım sayfasında ya da başka profilde de kaybolmaz) ve hazirla() içinde SORULUR. "Evet" denince bu cihazdaki kayıtlarla birleşir. */
  var tasiYuk = null;
  (function () {
    var h = window.location.hash || '', m = /^#tasi=([A-Za-z0-9_-]+)(?:&geri=(.*))?$/.exec(h);
    if (!m) return;
    tasiYuk = m[1];
    var geri = ''; try { geri = m[2] ? decodeURIComponent(m[2]) : ''; } catch (e) { geri = ''; }
    try { window.history.replaceState(null, '', window.location.pathname + window.location.search + (geri && geri.charAt(0) === '#' ? geri : '')); } catch (e) { window.location.hash = geri || ''; }
  })();
  function tasiCoz(yuk) {
    var b = yuk.replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '=';
    var ikili = atob(b), u = new Uint8Array(ikili.length), i;
    for (i = 0; i < ikili.length; i++) u[i] = ikili.charCodeAt(i);
    var ak = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    /* Küçücük bir bağlantı açılınca yüzlerce MB olabilir (başkası hazırladıysa): gerçek masanın çok üstünde bir sınırda durulur. */
    var ok = ak.getReader(), par = [], n = 0, en = Math.min(25000000, Math.max(2000000, u.length * 60));      // gerçek kayıt en çok 25 kat sıkışıyor
    return (function oku() {
      return ok.read().then(function (x) {
        if (x.done) return new Blob(par).text();
        n += x.value.length; if (n > en) { ok.cancel().catch(function () { /* yok say */ }); throw new Error('buyuk'); }
        par.push(x.value); return oku();
      });
    })().then(function (t) { return JSON.parse(t); });
  }
  /* 22.12: bağlantıyı başkası da hazırlamış olabilir; kayıtlar SORULMADAN yazılmaz. Eski adres kayıtları kendiliğinden yalnız bir kez gönderir, bu yüzden:
     · paket önce saklanır; yeni gelen paket bekleyenin üstüne yazmaz, her biri ayrı sorulur; soru cevaplanmadan sayfa kapanırsa sonraki açılışta yeniden sorulur
     · her sayfa yalnız kendi bölümünü sorar (veli: veli_*, öğretmen: ogr_*, masa: hepsi); sorulmayan bölüm beklemeye devam eder
     · masada kayıt varken yalnız eski adresten gelen paket sorulur; başka yerden açılan bağlantı dolu masada soru bile açamaz
     · cevaptan sonra depo YENİDEN okunur (soru ekrandayken başka sekmede yazılan silinmesin); paket ancak kayıtlar yazıldıktan sonra kaldırılır */
  var TASI = '_tasiBekleyen', ESKI_ADRES = 'https://kahyon.com.tr/calisma/';
  var TASI_AD = [['gunler', 'çalışma günü'], ['testler', 'test'], ['denemeler', 'deneme'], ['yanlislar', 'yanlış soru'], ['notlar', 'not'], ['odevler', 'ek çalışma'], ['mektuplar', 'mektup'], ['veli_ogrenciler', 'çocuk kartı'], ['ogr_siniflar', 'sınıf']];
  var KIMLIKLI = ['veli_ogrenciler', 'ogr_siniflar', 'ogrenciler', 'ozetler', 'odevler', 'ogrSablonlar'];        // satırları kimliğiyle birleşen diziler; ötekiler (ör. dinlenme önerileri) içeriğiyle
  var ISTEK = 'cm2_tasi_istek';                                                   // "Eski adresten getir"e bu cihazda basıldı (zaman)
  var tasiGeldi = false, tasiHal = null, tasiSozu = Promise.resolve(), tasiAlinan = [];
  /* İşaret ilk açılan sayfada (paket gelse de gelmese de) okunup silinir; sonradan açılan yabancı bağlantı ondan yararlanamaz. */
  var istendi = (function () { try { var g = Date.now() - (+window.localStorage.getItem(ISTEK) || 0); window.localStorage.removeItem(ISTEK); return g >= 0 && g < 600000; } catch (e) { return false; } })();
  function tasiSay(veri) {
    return TASI_AD.map(function (a) { var v = veri[a[0]], n = Array.isArray(v) ? v.length : nesneMi(v) ? Object.keys(v).length : 0; return n ? n + ' ' + a[1] : null; }).filter(Boolean).slice(0, 4).join(', ');
  }
  function uiBekle() {
    return new Promise(function (coz) {
      var n = 0;
      (function bak() { if (CM.ui && CM.ui.pencere && document.body && document.readyState !== 'loading') return coz(CM.ui); if (++n > 100) return coz(null); setTimeout(bak, 100); })();
    });
  }
  function eskiGunVar(p) { return Object.keys(p.ls || {}).some(function (k) { return k.indexOf('cm_') === 0; }); }        // ilk demonun kayıtları (depo boş olsa da taşınır)
  function eskiAdresten() { return /^https:\/\/(www\.)?kahyon\.com\.tr(\/|$)/.test(document.referrer || '') || istendi ? 1 : 0; }
  /* Koleksiyon adı: harfle başlar; nesnelerin kendi adları (constructor, toString…) kayıt adı olamaz. */
  function adUygun(k) { return /^[a-zA-Z][A-Za-z0-9_]{0,40}$/.test(k) && !(k in Object.prototype); }
  /* Paketten alınabilen kayıt bölümleri: AÇIK LİSTE (23.12; D3). Eski adreste (07.12'de kapandı) yazılmış bütün bölümler burada vardır; tanınmayan ad alınmaz.
     Kişiye özel iç kayıtlar (YALNIZ_CIHAZ) hiçbir paketten alınmaz. */
  var TASI_KOL = NESNE.concat(DIZI, ['dersProgrami', 'veli_ek', 'ogr_ek', 'ogr_ayar', 'ogr_sablonlar']);
  /* Paketteki yaş bilgisi alınmaz: belirtilmemiş gelir, bu cihazdaki kalır (dışarıdan gelen bağlantı "18 yaşından küçük" korumasını açamasın). Sınav ve öbür alanlar aynen gelir. */
  function yassiz(p) { var c = Object.assign({}, p); delete c.on8Alti; delete c.yasDegisti; return c; }
  /* Hızlı ayardan yalnız görünüm taşınır; güvenlik ve yaş izleri her cihazın kendisinindir. */
  function hizliTemiz(m) {
    try { var o = JSON.parse(m); if (!nesneMi(o)) return null; ['gorulenCihaz', 'kesilenCihaz', 'guvenIz', YAS_IZ].forEach(function (k) { delete o[k]; }); return JSON.stringify(o); } catch (e) { return null; }
  }
  /* Gelen paketten yalnız tanınan biçimdeki bölümler alınır; hiçbiri yoksa null. */
  function tasiTemizle(n) {
    if (!n || n.uygulama !== 'kahyon-cm-tasi' || !nesneMi(n.veri)) return null;
    var p = { z: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), guven: eskiAdresten(), veri: {}, ls: {} };
    Object.keys(n.veri).forEach(function (k) { var v = n.veri[k]; if (adUygun(k) && TASI_KOL.indexOf(k) >= 0 && v !== null && typeof v === 'object' && !(NESNE.indexOf(k) >= 0 && !nesneMi(v)) && !(DIZI.indexOf(k) >= 0 && !Array.isArray(v))) p.veri[k] = DIZI.indexOf(k) >= 0 ? v.filter(function (x) { return nesneMi(x) || (k === 'gizliKonular' && typeof x === 'string' && x); }) : v; });      // gizliKonular: konu kodlarının listesi (yazı)
    [['veli_ogrenciler', 'kimlik'], ['ogr_siniflar', 'id']].forEach(function (a) { if (p.veri[a[0]]) p.veri[a[0]] = p.veri[a[0]].filter(function (x) { return nesneMi(x) && typeof x[a[1]] === 'string'; }); });
    if (p.veri.profil) p.veri.profil = yassiz(p.veri.profil);
    if (nesneMi(n.veri[IC])) p.ic = n.veri[IC];
    if (nesneMi(n.ls)) Object.keys(n.ls).forEach(function (k) {
      /* Yalnız görünüm seçimleri taşınır: şifre, kilit, profil ve eşitleme anahtarları hiçbir paketten alınmaz (başkasının kilidi konulamasın). */
      if (/^(cm_[A-Za-z0-9_]{1,40}|cm2_(hizli|acikkart|yan_dar|duyuru_kapat|soz_takvim|tur_cihaz|karsilama_cihaz))$/.test(k) && typeof n.ls[k] === 'string' && n.ls[k].length < 400000) {
        var ham = k === 'cm2_hizli' ? hizliTemiz(n.ls[k]) : n.ls[k];
        if (ham !== null) p.ls[k] = ham;
      }
    });
    return Object.keys(p.veri).length || eskiGunVar(p) ? p : null;
  }
  /* İlk profilin deposunda bekleyen paketler. fn verilirse aynı işlemde okunup değiştirilir (iki sekme birbirinin paketini ezmesin). → Promise<liste | null (okunamadı/saklanamadı)> */
  function tasiDepo(fn) {
    return new Promise(function (coz) {
      var bitti = false, sonuc = null; function son(x) { if (!bitti) { bitti = true; coz(x); } }
      try {
        var ist = window.indexedDB.open('kahyon-cm', 1);
        ist.onupgradeneeded = function () { if (!ist.result.objectStoreNames.contains(DEPO)) ist.result.createObjectStore(DEPO); };
        ist.onerror = ist.onblocked = function () { son(null); };
        ist.onsuccess = function () {
          var d = ist.result;
          try {
            var tx = d.transaction(DEPO, fn ? 'readwrite' : 'readonly'), o = tx.objectStore(DEPO), q = o.get(TASI);
            q.onsuccess = function () {
              var L = Array.isArray(q.result) ? q.result.filter(function (p) { return nesneMi(p) && nesneMi(p.veri); }) : [];
              sonuc = fn ? fn(L) : L;
              if (fn && sonuc !== L) { if (sonuc.length) o.put(sonuc, TASI); else o.delete(TASI); }
            };
            tx.oncomplete = function () { d.close(); son(sonuc); };
            tx.onerror = tx.onabort = function () { d.close(); son(null); };
          } catch (e) { d.close(); son(null); }
        };
        setTimeout(function () { son(null); }, 6000);
      } catch (e) { son(null); }
    });
  }
  if (tasiYuk) {
    tasiSozu = (typeof DecompressionStream === 'undefined' ? Promise.reject(new Error('eski')) : Promise.resolve(tasiYuk).then(tasiCoz)).then(function (n) {
      var p = tasiTemizle(n); if (!p) return;
      return tasiDepo(function (L) { return L.some(function (x) { return JSON.stringify([x.veri, x.ls]) === JSON.stringify([p.veri, p.ls]) && !!x.guven >= !!p.guven; }) ? L : L.length < 6 ? L.concat([p]) : (tasiHal = 'hata', L); }).then(function (L) { if (L) tasiGeldi = true; else tasiHal = 'yer'; });
    }).catch(function () { tasiHal = 'hata'; });
    tasiYuk = null;
  }
  function tasiDurum(d, ek) { if (V.tasima && V.tasima.durum === 'tasindi' && d !== 'tasindi') return; V.tasima = Object.assign({ durum: d }, ek || {}); }
  /* Bellek, depodan okunan bütün kayıtlarla (h) tazelenir; bu sekmenin henüz yazılmamış değişikliği korunur (uzlas). */
  function tazele(h) {
    var gor = Object.create(null); h = h || {};
    Object.keys(h).concat(Object.keys(bellek), Object.keys(taban)).forEach(function (k) { if (gor[k]) return; gor[k] = 1; uzlas(k, h[k]); });
  }
  function baskaProfil() { return !!aktifId && aktifId !== TEMEL_ID; }
  /* Paketin bu sayfada sorulacak bölümü: {adlar, eski} */
  function tasiBolum(p) {
    var yol = window.location.pathname || '', on = /\/veli(\/|$)/.test(yol) ? 'veli_' : /\/ogretmen(\/|$)/.test(yol) ? 'ogr_' : '';
    var b = { rol: on, adlar: Object.keys(p.veri).filter(function (k) { return on ? k.indexOf(on) === 0 : !(baskaProfil() && V.baskasininMi(k)); }), eski: !on && eskiGunVar(p) };
    b.var = b.adlar.length > 0 || b.eski;
    return b;
  }
  function tasiUygula() {
    return tasiSozu.then(function () {
      if (tasiHal) tasiDurum(tasiHal);
      if (CM.ornekKip) return;
      if (baskaProfil()) {   // ilk profil duruyorsa kayıtlar onundur: bekler, o açılınca sorulur
        var ilk = kayitOku().liste.filter(function (x) { return x.id === TEMEL_ID; })[0];
        if (ilk) { if (tasiGeldi) tasiDurum('profil', { ad: ilk.ad }); return; }
      } else if (!tasiGeldi && !(TASI in bellek)) return;
      return tasiSirala({});
    }).catch(function () { tasiDurum('bekliyor'); });
  }
  function tasiSirala(soruldu) {
    return tasiDepo().then(function (L) {
      var p = (L || []).filter(function (x) { return !soruldu[x.z] && tasiBolum(x).var; })[0];
      if (!p) return;
      soruldu[p.z] = 1;
      var b = tasiBolum(p);
      if (!p.guven && !(p.erte && p.erte[b.rol || 'masa']) && dokunulmus(b)) return tasiBitir(p, b).then(function () { tasiDurum('atlandi'); return tasiSirala(soruldu); });
      return uiBekle().then(function (ui) { return ui ? tasiSor(ui, p, b).then(function () { return tasiSirala(soruldu); }) : null; });
    });
  }
  function kayitVar(b) { return TASI_AD.some(function (a) { var v = bellek[a[0]]; return (!b.rol || a[0].indexOf(b.rol) === 0) && v && Object.keys(v).length; }); }
  /* Bu bölümde herhangi bir şey var mı (yalnız kurulum da olsa): yabancı bağlantı böyle bir masada soru açamaz. */
  function dokunulmus(b) { return Object.keys(bellek).some(function (k) { return !icMi(k) && (!b.rol || k.indexOf(b.rol) === 0) && bellek[k] && typeof bellek[k] === 'object' && Object.keys(bellek[k]).length; }); }
  function tasiSor(ui, p, b) {
    var siz = !!b.rol, el = ui.el, bolum = {}, f = tasiFark(p, b), dolu;
    b.adlar.forEach(function (k) { bolum[k] = p.veri[k]; });
    if (f && !Object.keys(f).length) return tasiBitir(p, b);                                   // hepsi zaten bu cihazda: sormaya gerek yok
    dolu = kayitVar(b);
    return ui.pencere({
      baslik: siz ? 'Bu kayıtlar sizin mi?' : 'Bu kayıtlar senin mi?',
      icerik: [el('p', 'Eski adresten ', el('b', tasiSay(bolum) || (b.eski ? 'çalışma günleri' : 'ayarlar')), ' geldi. ' + (siz ? 'Sizinse “Evet, benim”e basın; bu cihaza eklenir.' : 'Seninse “Evet, benim”e bas; masana eklenir.') + (dolu ? ' Buradaki kayıtlar da kalır.' : '')),
        ui.bilgi(siz ? 'Bağlantıyı size başkası gönderdiyse “Benim değil”e basın; hiçbir şey eklenmez.' : 'Bağlantıyı sana başkası gönderdiyse “Benim değil”e bas; hiçbir şey eklenmez.', 'uyari')],
      eylemler: [{ ad: 'Benim değil', tur: 'ikinci', deger: 'hayir' }, { ad: 'Evet, benim', tur: 'ana', deger: 'evet' }]
    }).bitti.then(function (c) {
      if (c === 'evet') return tasiYaz(p, b);
      return (c === 'hayir' ? tasiBitir(p, b).then(function () { tasiDurum('istenmedi'); }) : tasiErte(p, b).then(function () { tasiDurum('bekliyor'); })).then(hepsiniOku).then(tazele, function () { /* depo yok: eldeki bellek kalır */ });
    });
  }
  /* Sorulan bölüm paketten çıkar; başka sayfada sorulacak bölüm kalmadıysa paket kalkar. */
  function tasiCikar(x, adlar, eski) {
    var v = {}, n = Object.assign({}, x, { ls: Object.assign({}, x.ls) });
    Object.keys(x.veri).forEach(function (k) { if (adlar.indexOf(k) < 0) v[k] = x.veri[k]; });
    if (eski) Object.keys(n.ls).forEach(function (k) { if (k.indexOf('cm_') === 0) delete n.ls[k]; });
    n.veri = v; return Object.keys(v).length || eskiGunVar(n) ? n : null;
  }
  function tasiBitir(p, b) { return tasiDepo(function (L) { return L.map(function (x) { return x.z === p.z ? tasiCikar(x, b.adlar, b.eski) : x; }).filter(Boolean); }); }
  /* Cevaplanmadan kapatılan soru sonraki açılışta, masada artık kayıt olsa da yeniden sorulur. */
  function tasiErte(p, b) { return tasiDepo(function (L) { return L.map(function (x) { if (x.z !== p.z) return x; var e = Object.assign({}, x.erte); e[b.rol || 'masa'] = 1; return Object.assign({}, x, { erte: e }); }); }); }
  function anahtarOf(x) { return nesneMi(x) ? x.id || (x.zaman ? null : x.kimlik) || x.hb || x.baslik || null : null; }
  function ayni(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  /* Veli ve öğretmen kayıtlarının birleşimi: a (bu cihaz) + b (gelen). Aynı çocuk/sınıf/ek çalışma tek olur, hiçbir hafta ya da not düşmez; tek değerli alanda bu cihazdaki kalır. */
  function kayitBirlestir(a, b, ad) {
    if (a === undefined || a === null || a === '') return kopya(b);
    if (b === undefined || b === null || b === '' || ayni(a, b)) return a;
    if (Array.isArray(a) && Array.isArray(b)) {
      if (KIMLIKLI.indexOf(ad) < 0 || !a.concat(b).every(anahtarOf)) { var gor = a.map(function (x) { return JSON.stringify(x); }); return a.concat(b.filter(function (x) { return gor.indexOf(JSON.stringify(x)) < 0; })); }
      var L = a.slice(), yer = {};
      L.forEach(function (x, i) { [anahtarOf(x)].concat(Array.isArray(x.eski) ? x.eski : []).forEach(function (k) { yer['_' + k] = i; }); });
      b.forEach(function (x) {
        var k = '_' + anahtarOf(x), es;
        if (k in yer) { L[yer[k]] = kayitBirlestir(L[yer[k]], x, ad); return; }
        es = (Array.isArray(x.eski) ? x.eski : []).filter(function (e) { return ('_' + e) in yer; })[0];
        if (es !== undefined) { L[yer['_' + es]] = Object.assign(kayitBirlestir(L[yer['_' + es]], x, ad), { kimlik: x.kimlik }); return; }     // gelen kartın kimliği sonradan yenilenmiş
        yer[k] = L.length; L.push(kopya(x));
      });
      if (L[0] && L[0].hb) L.sort(function (x, z) { return String(x.hb) < String(z.hb) ? -1 : String(x.hb) > String(z.hb) ? 1 : 0; });
      return L;
    }
    if (nesneMi(a) && nesneMi(b)) {
      if (a.hb && b.hb) return String(b.ut || '') > String(a.ut || '') ? kopya(b) : a;              // aynı haftanın özeti: yenisi
      if (ad === 'odevler') return String(b.duzeltme || '') > String(a.duzeltme || '') ? kopya(b) : a;
      var c = Object.assign({}, a); Object.keys(b).forEach(function (k) { c[k] = kayitBirlestir(a[k], b[k], k); });
      if (c.bekliyor && Array.isArray(c.ozetler) && c.ozetler.length) delete c.bekliyor;
      return c;
    }
    if (ad === 'not' && typeof a === 'string' && typeof b === 'string') return a.indexOf(b) >= 0 ? a : b.indexOf(a) >= 0 ? b : a + '\n' + b;
    return a;
  }
  /* Paketin bu bölümü yazılınca değişecek koleksiyonlar {ad: yeni değer}; şu an birleştirilemiyorsa null. */
  function tasiFark(p, b) {
    var E = CM.esitle, f = {}, ogr = {}, bu = {}, say = 0, r, calisma;
    b.adlar.forEach(function (k) { if (V.baskasininMi(k)) f[k] = kayitBirlestir(bellek[k], p.veri[k], k); else ogr[k] = p.veri[k]; });
    if (b.eski) eskiCevir(function (k) { try { return p.ls['cm_' + k] ? JSON.parse(p.ls['cm_' + k]) : undefined; } catch (e) { return undefined; } }, ogr);
    Object.keys(bellek).forEach(function (k) { if (!icMi(k) && !V.baskasininMi(k)) { bu[k] = bellek[k]; say++; } });
    if (Object.keys(ogr).length) {
      if (!say) Object.assign(f, ogr);
      else {
        if (!E || !E.yedekleBirlestir) return null;
        calisma = TASI_AD.some(function (a) { var v = bu[a[0]]; return v && Object.keys(v).length; });       // yalnız kurulumu yapılmış masada eski seçimler (sınav, ayar) öncelikli
        r = calisma ? E.yedekleBirlestir(kopya(bu), ogr) : E.yedekleBirlestir(kopya(ogr), bu);
        if (r.kayip.length) return null;
        Object.keys(r.veri).forEach(function (k) { f[k] = r.veri[k]; });
      }
    }
    if (nesneMi(p.ic)) {
      var gelen = b.rol || baskaProfil() ? (b.rol ? icBaskasinin(p.ic) || {} : {}) : p.ic, ic = Object.assign({}, nesneMi(bellek[IC]) ? bellek[IC] : {});
      Object.keys(gelen).forEach(function (k) { ic[k] = !(k in ic) ? kopya(gelen[k]) : Array.isArray(ic[k]) || nesneMi(ic[k]) ? kayitBirlestir(ic[k], gelen[k], k) : ic[k]; });
      f[IC] = ic;
    }
    Object.keys(f).forEach(function (k) { if (ayni(f[k], bellek[k]) || (bellek[k] === undefined && !Object.keys(f[k] || {}).length)) delete f[k]; });
    return f;
  }
  /* Masada eşitlemenin kilidi içinde (süren tur biter, yenisi başlamaz); veli ve öğretmen sayfasında eşitleme yoktur. */
  function tasiSar(fn, geri) { var E = CM.esitle; return !SABIT_TEMEL && E && E.yuklemeIci ? E.yuklemeIci(fn, !geri) : Promise.resolve().then(fn); }
  /* Öbür sekme, haberi henüz almadan eski belleğiyle yazmışsa gelen kayıt az önce ezilmiştir. Paket silinmeden önce depoya bir kez daha bakılır; eksik varsa yeniden birleştirilir (22.12). */
  function tasiYerinde(p, b, kez) {
    return new Promise(function (coz) { setTimeout(coz, 80); }).then(function () {
      var once = {}, sonra = {}, adlar = [], f;
      return okuYaz(function (h) {
        tazele(h);
        f = tasiFark(p, b); if (!f) return [];
        adlar = Object.keys(f);
        adlar.forEach(function (k) { once[k] = kopya(bellek[k]); bellegeKoy(k, f[k]); sonra[k] = kopya(f[k]); });
        return adlar.map(function (k) { return [k, bellek[k]]; });
      }).then(function (t) {
        if (!f || (adlar.length && !t)) throw new Error('yer');                  // paket durur; sonraki açılışta yeniden sorulur
        if (!adlar.length) return;
        tasiAlinan.push([once, sonra]); yayinla({ tur: 'yukle' });
        return kez > 1 ? tasiYerinde(p, b, kez - 1) : undefined;
      });
    });
  }
  function tasiYaz(p, b) {
    return tasiSar(function () {
      return hepsiniOku().then(function (h) { tazele(h); return tasiDepo(); }).then(function (L) {
        if (!L || !L.some(function (x) { return x.z === p.z; })) return 'yazilmadi';               // başka sekmede cevaplanmış; bellek tazelendi
        var f, adlar = [], once = {}, sonra = {}, taze, masaBos;
        /* Okuma, birleştirme ve yazma TEK işlemdedir: öbür sekmenin tam bu anda kaydettiği şablon, sınıf ya da not ezilmez (22.12). */
        return okuYaz(function (h) {
          tazele(h);
          f = tasiFark(p, b); if (!f) return [];
          adlar = Object.keys(f);
          /* Cihaz ayarları (renk, yazı boyu, bildirim seçimi) öğrencinindir: veli ve öğretmen sayfasından yazılmaz; masada yalnız el değmemişse yazılır. */
          masaBos = !b.rol && !Object.keys(bellek).some(function (k) { return !icMi(k) && !V.baskasininMi(k) && bellek[k] && typeof bellek[k] === 'object' && Object.keys(bellek[k]).length; });
          adlar.forEach(function (k) { once[k] = kopya(bellek[k]); bellegeKoy(k, f[k]); sonra[k] = kopya(f[k]); });
          taze = adlar.every(function (k) { return icMi(k) || once[k] === undefined; });
          return adlar.map(function (k) { return [k, bellek[k]]; });
        }).then(function (t) {
          if (f === null) { tasiDurum('bekliyor'); return 'yazilmadi'; }
          if (!t) { adlar.forEach(function (k) { if (once[k] === undefined) delete bellek[k]; else bellek[k] = once[k]; }); tasiDurum('yerYok'); return 'yazilmadi'; }
          if (!baskaProfil() && !b.rol) Object.keys(p.ls || {}).forEach(function (k) { if (k.indexOf('cm_') === 0) return; try { if (masaBos || window.localStorage.getItem(k) === null) window.localStorage.setItem(k, p.ls[k]); } catch (e) { /* yok say */ } });
          temaUygula(); yayinla({ tur: 'yukle' });
          tasiAlinan.push([once, sonra]);
          return tasiYerinde(p, b, 3).then(function () { return tasiBitir(p, b); }).then(function () { tasiDurum('tasindi', { bos: taze && (tasiAlinan.length < 2 || V.tasima.bos), geriAl: function () { return tasiGeri(tasiAlinan.slice()); } }); });
        });
      });
    }).catch(function () { tasiDurum('bekliyor'); });
  }
  /* "Geri al": yalnız paketin getirdiği çıkar, sonradan yapılan kalır. */
  function tasiGeri(L) {
    return tasiSar(function () {
      var degisen = {}, eskiHal = {};
      return okuYaz(function (h) {
        tazele(h);
        var E = CM.esitle;
        L.reverse().forEach(function (a) {                                                          // son eklenen önce çıkar
          var once = {}, sonra = {}, simdi = {}, ogr = Object.keys(a[1]).filter(function (k) { return !icMi(k) && !V.baskasininMi(k); }), r = null;
          if (ogr.length && E && E.yuklemeyiGeriAl) { ogr.forEach(function (k) { if (a[0][k] !== undefined) once[k] = a[0][k]; sonra[k] = a[1][k]; if (bellek[k] !== undefined) simdi[k] = bellek[k]; }); r = E.yuklemeyiGeriAl(once, sonra, simdi); }
          Object.keys(a[1]).forEach(function (k) {
            var v = r && ogr.indexOf(k) >= 0 ? r[k] : V.farkiCikar(bellek[k], a[1][k], a[0][k]);
            if (v !== undefined && a[0][k] === undefined && typeof v === 'object' && v && !Object.keys(v).length) v = undefined;
            if (!degisen[k]) eskiHal[k] = kopya(bellek[k]);
            bellegeKoy(k, v); degisen[k] = 1;
          });
        });
        return Object.keys(degisen).map(function (k) { return [k, bellek[k]]; });
      }).then(function (t) {
        if (!t) { Object.keys(degisen).forEach(function (k) { bellegeKoy(k, eskiHal[k]); }); throw new Error('Geri alınamadı.'); }      // yer yok: ekrandaki de depodaki gibi kalır
        ayarYansit(); yayinla({ tur: 'yukle' }); haber('*', {}); });
    }, true);
  }
  /* Açılıştan sonra tek bildirim: ne oldu, kayıtlar nerede, ne yapılabilir. */
  function tasiBildir() {
    var t = V.tasima, ui = CM.ui; if (!t || !ui || !ui.bildir) return;
    var yol = window.location.pathname || '', siz = SABIT_TEMEL, rol = /\/veli(\/|$)/.test(yol) ? 'veli/' : /\/ogretmen(\/|$)/.test(yol) ? 'ogretmen/' : '';
    var git = { ad: 'Eski adresten getir', tikla: function () { try { window.localStorage.setItem(ISTEK, String(Date.now())); } catch (e) { /* yok say */ } window.location.href = ESKI_ADRES + rol + '?tasi=yeniden'; } };
    if (t.durum === 'tasindi') {
      ui.bildir(!t.bos ? 'Eski adresteki kayıtlar eklendi. Buradaki kayıtlar da duruyor.' : siz ? 'Kayıtlarınız yeni adrese taşındı: kahyonmasa.com.tr.' : 'Masan yeni adresine taşındı: kahyonmasa.com.tr. Kayıtların da seninle geldi.', { sure: 0, geriAl: function () {
        t.geriAl().then(function () { if (CM.ekran && CM.ekran.yenile) CM.ekran.yenile(); ui.bildir(siz ? 'Geri alındı; gelen kayıtlar çıkarıldı. Sonradan yaptıklarınız duruyor.' : 'Geri alındı; gelen kayıtlar çıkarıldı. Sonradan yaptıkların duruyor.'); if (siz) window.location.reload(); },
          function (e) { ui.bildir((e && e.gec && e.message) || 'Geri alınamadı; hiçbir kayıt değişmedi.', { tur: 'uyari', sure: 0 }); });
      } });
      return;
    }
    var M = {
      hata: 'Eski adresten gelen kayıtlar okunamadı. Kayıtlar eski adreste duruyor, silinmedi.',
      yer: 'Eski adresten gelen kayıtlar bu cihaza yazılamadı; yer kalmamış olabilir. Kayıtlar eski adreste duruyor. ' + (siz ? 'Yer açıp yeniden getirin.' : 'Yer açıp yeniden getir.'),
      yerYok: 'Cihazda yer kalmadı; eski adresten gelen kayıtlar bekliyor. ' + (siz ? 'Yer açıp sayfayı yeniden açınca yine sorarız.' : 'Yer açıp sayfayı yeniden açınca yine sorarız.'),
      bekliyor: 'Eski adresten gelen kayıtlar bekliyor; sayfayı yeniden açınca yine sorarız.',
      istenmedi: 'Hiçbir şey eklenmedi. ' + (siz ? 'Yanlışlıkla bastıysanız kayıtlarınız eski adreste duruyor.' : 'Yanlışlıkla bastıysan kayıtların eski adreste duruyor.'),
      atlandi: siz ? 'Bu cihazda kayıtlarınız var; bağlantıdakiler eklenmedi. Eski adresteki kayıtlarınız gerekiyorsa oradan getirebilirsiniz.' : 'Masanda kayıtların var; bağlantıdakiler eklenmedi. Eski adresteki kayıtların gerekiyorsa oradan getirebilirsin.',
      profil: 'Eski adresten kayıtlar geldi ve bekliyor. ' + (t.ad ? '“' + t.ad + '” profilini' : 'İlk profili') + ' açınca sorulacak.'
    };
    if (M[t.durum]) ui.bildir(M[t.durum], t.durum === 'hata' || t.durum === 'yer' ? { tur: 'uyari', sure: 0, eylem: git } : t.durum === 'yerYok' ? { tur: 'uyari', sure: 0 } : t.durum === 'istenmedi' || t.durum === 'atlandi' ? { sure: 14000, eylem: git } : { sure: 9000 });
  }

  var bellek = {};            // ad → değer
  /* Aynı cihazdaki öbür sekmelerle uyum (bkz. "birleşerek yazma"). taban[ad]: bu sekmenin depoda SON GÖRDÜĞÜ hâlin özel görüntüsü (undefined = kayıt yok); yalnız nesnesi dışarı
     verilen ya da değiştirilen adlar için tutulur, kendisi dışarı verilmez ve değiştirilmez. yolda[ad]: yazması istenmiş, işlemi henüz bitmemiş hâl. sirada[ad]: açılmış ama depoyu henüz okumamış yazma. kor[ad]: bekleyen bütün yazma sayısı.
     eskiler[ad]: tabanın önceki birkaç hâli (silinip geri konan kayıt için, bkz. ortakEkle). */
  var taban = Object.create(null), yolda = Object.create(null), sirada = Object.create(null), kor = Object.create(null), eskiler = Object.create(null);
  var db = null;
  var dinleyenler = [];
  var hazirSoz = null;
  var sekme = Math.random().toString(36).slice(2);
  var kanal = null;
  var persistDenendi = false;

  function kopya(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function nesneMi(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function icMi(ad) { return ad.charAt(0) === '_'; }

  /* ---------- PROFİLLER (madde 13: kardeşler aynı telefonda) ----------
     Her profilin kendi IndexedDB'si, fotoğraf DB'si, hızlı ayar anahtarı ve sekme kanalı vardır; profiller birbirinin verisine hiç dokunmaz.
     Profil kaydı (yalnız ad + isteğe bağlı kilit özeti) localStorage 'cm2_profiller' içindedir: DB açılmadan ÖNCE bilinmesi gerekir.
     "p1" = ilk profil = eski tek kullanıcının kayıtları: eski DB adları, taşıma yok, kayıpsız.
     Kilit: 4 haneli PIN, tuzlu SHA-256 özeti (crypto.subtle yoksa basit özet). ŞİFRELEME DEĞİLDİR; yalnız masayı açarken merak/yanlışlıkla bakmayı engeller.
     veli/ ve ogretmen/ sayfaları HEP ilk profilin DB'sini kullanır (veli_* ve ogr_* kayıtları orada durur).
     bio (isteğe bağlı "Parmak izi / yüzle aç"): {id, pk, alg} = WebAuthn kimliği + açık anahtar (base64url). Yalnız bu cihazda, yalnız bu kayıtta durur;
     yedeğe ve eşitlemeye girmez (cm2_profiller ikisinde de yoktur). Doğrulama js/cekirdek/bio.js'te yereldir. */
  var P_KAYIT = 'cm2_profiller', P_SEC = 'cm2_aktif_profil', P_ACIK = 'cm2_acik_profil', P_HATA = 'cm2_pin_hata', P_BIO_HATA = 'cm2_bio_hata', BIO_SINIR = 5, TEMEL_ID = 'p1';
  var aktifId = null, secimCoz = null, secimSozu = Promise.resolve();
  var SABIT_TEMEL = /\/(veli|ogretmen)(\/|$)/.test(window.location.pathname || '');
  function profilAdlari(id) {
    if (!id || id === TEMEL_ID) return { db: 'kahyon-cm', foto: 'kahyon-cm-foto', hizli: 'cm2_hizli', kanal: 'kahyon-cm', esitle: 'kahyon-cm-esitle', dosya: 'cm2_dosyalar' };
    return { db: 'kahyon-cm-' + id, foto: 'kahyon-cm-foto-' + id, hizli: 'cm2_hizli_' + id, kanal: 'kahyon-cm-' + id, esitle: 'kahyon-cm-esitle-' + id, dosya: 'cm2_dosyalar_' + id };
  }
  function bildirimli(pid) { try { var z = JSON.parse(window.localStorage.getItem(profilAdlari(pid).hizli) || '{}').zilAyar; return !!z && (z.mod === 'anlik' || z.mod === 'gunluk'); } catch (e) { return false; } }
  function kayitOku() {
    try {
      var o = JSON.parse(window.localStorage.getItem(P_KAYIT) || 'null');
      if (!nesneMi(o) || !Array.isArray(o.liste)) return { liste: [], son: null };
      var gor = {};
      var L = o.liste.filter(function (p) { return nesneMi(p) && typeof p.id === 'string' && /^p[a-z0-9]{1,12}$/.test(p.id) && typeof p.ad === 'string' && p.ad.trim() && !gor[p.id] && (gor[p.id] = 1); })
        .map(function (p) {
          var k = nesneMi(p.kilit) && typeof p.kilit.tuz === 'string' && typeof p.kilit.ozet === 'string' ? { tuz: p.kilit.tuz, ozet: p.kilit.ozet, y: p.kilit.y === 'c53' ? 'c53' : (p.kilit.y === 'p600' ? 'p600' : 's256') } : null;
          var bio = k && bioGecerli(p.bio) ? { id: p.bio.id, pk: p.bio.pk, alg: p.bio.alg } : null;     // şifresiz profilde biyometri olmaz
          var cikti = { id: p.id, ad: p.ad.trim().slice(0, 24), kilit: k, olusma: typeof p.olusma === 'string' ? p.olusma.slice(0, 10) : null };
          if (bio) cikti.bio = bio;
          return cikti;
        });
      return { liste: L, son: typeof o.son === 'string' ? o.son : null };
    } catch (e) { return { liste: [], son: null }; }
  }
  function bioGecerli(b) {
    return nesneMi(b) && typeof b.id === 'string' && /^[A-Za-z0-9_-]{8,1400}$/.test(b.id) && typeof b.pk === 'string' && /^[A-Za-z0-9_-]{40,2800}$/.test(b.pk) && (b.alg === -7 || b.alg === -257);
  }
  /* Bu oturumdaki başarısız parmak izi / yüz denemeleri (sessionStorage; şifre yanlış sayacından AYRI). BIO_SINIR'a varınca oturumda yalnız şifre. */
  function bioHatalari() { try { var o = JSON.parse(window.sessionStorage.getItem(P_BIO_HATA) || '{}'); return nesneMi(o) ? o : {}; } catch (e) { return {}; } }
  function bioHataYaz(id, n) { try { var o = bioHatalari(); if (n) o[id] = n; else delete o[id]; window.sessionStorage.setItem(P_BIO_HATA, JSON.stringify(o)); } catch (e) { /* yok say */ } }
  var bioSurer = false, bioBellekHata = {};
  /* Profil resmi (isteğe bağlı): {profilId: {t:'ikon', k:'roket'} | {t:'foto', v:'data:image/jpeg;base64,…'}}. YALNIZ bu cihazda, ayrı anahtarda;
     yedek dosyasına, eşitlemeye, paylaşım özetine ve taşıma bağlantısına girmez. Kapıda (DB açılmadan önce) okunabilsin diye localStorage'dadır. */
  var P_RESIM = 'cm2_profil_resim', RESIM_EN_UZUN = 48000;
  function resimGecerli(r) {
    if (!nesneMi(r)) return false;
    if (r.t === 'ikon') return typeof r.k === 'string' && /^[a-z]{2,16}$/.test(r.k);
    return r.t === 'foto' && typeof r.v === 'string' && r.v.length <= RESIM_EN_UZUN && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(r.v);
  }
  function resimOku() { try { var o = JSON.parse(window.localStorage.getItem(P_RESIM) || '{}'); return nesneMi(o) ? o : {}; } catch (e) { return {}; } }
  function resimYaz(o) {
    try { if (Object.keys(o).length) window.localStorage.setItem(P_RESIM, JSON.stringify(o)); else window.localStorage.removeItem(P_RESIM); return true; } catch (e) { return false; }
  }
  function resimKaldir(id) { var o = resimOku(); if (!(id in o)) return true; delete o[id]; return resimYaz(o); }
  function kayitYaz(k) {
    try { window.localStorage.setItem(P_KAYIT, JSON.stringify({ v: 1, liste: k.liste, son: k.son })); return true; } catch (e) { return false; }
  }
  function profilUygula(id) {
    var a = profilAdlari(id);
    aktifId = id || null; DB_AD = a.db; FOTO_DB = a.foto; HIZLI = a.hizli; KANAL = a.kanal;
  }
  function oturumYaz(id, acik) {
    try { window.sessionStorage.setItem(P_SEC, id); if (acik) window.sessionStorage.setItem(P_ACIK, id); else window.sessionStorage.removeItem(P_ACIK); } catch (e) { /* yok say */ }
  }
  (function () {
    var k = kayitOku();
    if (SABIT_TEMEL || !k.liste.length) { profilUygula(null); return; }
    var sec = null, acik = null;
    try { sec = window.sessionStorage.getItem(P_SEC); acik = window.sessionStorage.getItem(P_ACIK); } catch (e) { /* yok say */ }
    var p = k.liste.filter(function (x) { return x.id === sec; })[0];
    if (p && (!p.kilit || acik === p.id)) { profilUygula(p.id); return; }
    if (k.liste.length === 1 && !k.liste[0].kilit) { profilUygula(k.liste[0].id); oturumYaz(k.liste[0].id, true); return; }
    profilUygula(null);      // seçim bekleniyor: hiçbir DB açılmaz (hazirla() beklemede)
    secimSozu = new Promise(function (c) { secimCoz = c; });
  })();
  function c53(m) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57, i, ch;
    for (i = 0; i < m.length; i++) { ch = m.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }
  /* Şifre özeti. yontem: 'p600' (PBKDF2-SHA256, 600.000 yineleme, tuz = 16 bayt onaltılık) · 's256' / 'c53' (eski; yalnız doğrulama) · 'yeni' (yeni özet: p600, olmazsa s256/c53).
     Çıktı {y, ozet}; kullanılamayan yöntemde null. Şifre hiçbir yerde saklanmaz ya da yazdırılmaz. */
  var PB_YINELEME = 600000;
  function hexBayt(h) { var u = new Uint8Array(Math.floor(h.length / 2)), i; for (i = 0; i < u.length; i++) u[i] = parseInt(h.substr(i * 2, 2), 16); return u; }
  function hexYaz(b) { var u = new Uint8Array(b), s = '', i; for (i = 0; i < u.length; i++) s += ('0' + u[i].toString(16)).slice(-2); return s; }
  /* Sabit zamanlı karşılaştırma: her karakter XOR'lanıp toplanır, erken çıkış yok. */
  function sabitEsit(a, b) {
    a = String(a); b = String(b);
    var f = a.length ^ b.length, i, n = Math.max(a.length, b.length);
    for (i = 0; i < n; i++) f |= (a.charCodeAt(i % (a.length || 1)) || 0) ^ (b.charCodeAt(i % (b.length || 1)) || 0);
    return f === 0;
  }
  function pinOzet(tuz, pin, yontem) {
    var m = tuz + ':' + pin, sb = window.crypto && window.crypto.subtle && window.TextEncoder;
    return new Promise(function (coz) {
      if (yontem === 'p600' || yontem === 'yeni') {
        if (sb) {
          try {
            var enc = new window.TextEncoder();
            window.crypto.subtle.importKey('raw', enc.encode(String(pin)), 'PBKDF2', false, ['deriveBits']).then(function (anahtar) {
              return window.crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: hexBayt(tuz), iterations: PB_YINELEME }, anahtar, 256);
            }).then(function (bits) { coz({ y: 'p600', ozet: hexYaz(bits) }); }, function () { if (yontem === 'p600') coz(null); else eski(null); });
            return;
          } catch (e) { /* yok say */ }
        }
        if (yontem === 'p600') { coz(null); return; }
        eski(null); return;
      }
      eski(yontem);
      function eski(y) {
        if (y !== 'c53') {
          try {
            if (sb) {
              window.crypto.subtle.digest('SHA-256', new window.TextEncoder().encode(m)).then(function (b) { coz({ y: 's256', ozet: hexYaz(b) }); }, function () { coz(y === 's256' ? null : { y: 'c53', ozet: c53(m) }); });
              return;
            }
          } catch (e) { /* yok say */ }
          if (y === 's256') { coz(null); return; }
        }
        coz({ y: 'c53', ozet: c53(m) });
      }
    });
  }
  function rastgeleTuz() { var a = new Uint8Array(16), s = '', i; (window.crypto || window.msCrypto).getRandomValues(a); for (i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2); return s; }
  function pinHatalari() { try { var o = JSON.parse(window.localStorage.getItem(P_HATA) || '{}'); return nesneMi(o) ? o : {}; } catch (e) { return {}; } }
  /* Genel 4 haneli ekran kilidi fabrikası: öğretmen ekranı ('cm2_ogr_kilit') ve veli sayfası ('cm2_veli_kilit') ayrı anahtarlarda aynı kuralı kullanır. */
  function ozelKilitYap(OZEL_KILIT, OZEL_HATA) {
    function ozelKilitOku() {
      try { var o = JSON.parse(window.localStorage.getItem(OZEL_KILIT) || 'null'); return o && typeof o.tuz === 'string' && typeof o.ozet === 'string' && typeof o.y === 'string' ? o : null; } catch (e) { return null; }
    }
    return {
      var: function () { return !!ozelKilitOku(); },
      bekleme: function () { var t = pinHatalari()[OZEL_HATA], su = Date.now(); return t && t.bit && t.bit > su ? Math.ceil((t.bit - su) / 1000) : 0; },
      koy: function (pin) {
        if (!V.kisi.pinGecerli(pin)) return Promise.resolve({ hata: 'Şifre tam 4 rakam olmalı.' });
        if (V.kisi.pinBasit(pin)) return Promise.resolve({ hata: 'Bu şifre kolay tahmin edilir; başka bir şifre seç.' });
        if (!ozelKilitOku()) acmaUnut(OZEL_HATA);      // kilit yokken kalmış eski bir kod yeni kilidi açmasın
        var tuz = rastgeleTuz();
        return pinOzet(tuz, String(pin), 'p600').then(function (o) {
          if (!o) return { hata: 'Bu tarayıcı şifreyi kaydedemiyor.' };
          try { window.localStorage.setItem(OZEL_KILIT, JSON.stringify({ tuz: tuz, ozet: o.ozet, y: o.y })); } catch (e) { return { hata: 'Kaydedilemedi.' }; }
          var h = pinHatalari(); delete h[OZEL_HATA]; pinHataYaz(h);
          return { tamam: true };
        });
      },
      dene: function (pin) {
        var k = ozelKilitOku(), h = pinHatalari(), t = h[OZEL_HATA] || { n: 0, bit: 0, k: 0 }, su = Date.now();
        if (!k) return Promise.resolve({ tamam: true, sifresiz: true });
        if (t.bit && t.bit > su) return Promise.resolve({ tamam: false, bekle: Math.ceil((t.bit - su) / 1000) });
        if (!V.kisi.pinGecerli(pin)) return Promise.resolve({ tamam: false, hata: 'Şifre 4 rakamdır.' });
        return pinOzet(k.tuz, String(pin), k.y).then(function (o) {
          if (!o) return { tamam: false, hata: 'Bu tarayıcı şifreyi doğrulayamıyor.' };
          if (sabitEsit(o.ozet, k.ozet)) { delete h[OZEL_HATA]; pinHataYaz(h); acmaIptal(OZEL_HATA); return { tamam: true }; }
          t.n = (t.n || 0) + 1; var bekle = 0;
          if (t.n >= 5) { bekle = Math.min(3600, 30 * Math.pow(2, t.k || 0)); t.k = (t.k || 0) + 1; t.bit = Date.now() + bekle * 1000; t.n = 0; }
          h[OZEL_HATA] = t; pinHataYaz(h);
          return { tamam: false, bekle: bekle };
        });
      },
      /* Kişinin kendi yeni cihazına (esitlerol.js): kilidin özeti verilir, orada kilit yoksa aynı 4 haneli şifreyle kurulur. Var olan kilidin üstüne yazılmaz. */
      ver: function () { var k = ozelKilitOku(); return k && k.y === 'p600' ? { tuz: k.tuz, ozet: k.ozet, y: k.y } : null; },
      al: function (k) {
        if (ozelKilitOku() || !nesneMi(k) || k.y !== 'p600' || !/^[0-9a-f]{16,64}$/.test(String(k.tuz)) || !/^[0-9a-f]{64}$/.test(String(k.ozet))) return false;
        acmaUnut(OZEL_HATA);
        try { window.localStorage.setItem(OZEL_KILIT, JSON.stringify({ tuz: k.tuz, ozet: k.ozet, y: 'p600' })); return true; } catch (e) { return false; }
      },
      kaldir: function () {
        try { window.localStorage.removeItem(OZEL_KILIT); } catch (e) { /* yok say */ }
        var h = pinHatalari(); delete h[OZEL_HATA]; pinHataYaz(h); acmaUnut(OZEL_HATA);
        return { tamam: true };
      }
    };
  }
  function pinHataYaz(o) { try { window.localStorage.setItem(P_HATA, JSON.stringify(o)); } catch (e) { /* yok say */ } }

  /* ---------- şifresini unutan (22.12, GK-03): kayıt silinmeden yeni şifre ----------
     İki yol: (1) ŞİFRE AÇMA KODU: 12 harf/rakam; kişi kâğıda yazar ya da kendi e-postasına gönderir. Bizde ve cihazda kodun kendisi durmaz, yalnız özeti.
     (2) KODU OLMAYAN: 7 gün bekler. Süre telefonun saatinden değil yayın sunucusunun yanıtındaki tarihten sayılır (saat ileri alınarak düşmez).
         Bu sürede doğru şifreyi (ya da parmak izini) giren olursa bekleme iptal olur; sahibi bunu ekranda görür.
     Kimlik: profil kimliği · '_ogr' (öğretmen ekranı) · '_veli' (veli sayfası). Ayrı anahtarda durur (cm2_profiller'i yazan eski sürüm silmesin);
     yedeğe, eşitlemeye ve taşımaya GİRMEZ: kod yalnız alındığı cihazda çalışır.
     Kayıt: {kod:{tuz, ozet, y, gun}, bekle:{bas}, son:{z, yol}, iptal: ms, sor:{n, t}} */
  var P_ACMA = 'cm2_sifre_acma', ACMA_ABC = 'ABCDEFGHJKMNPRSTUYZ3479', ACMA_BOY = 12, ACMA_SURE = 7 * 24 * 3600 * 1000;
  function acmaOku() { try { var o = JSON.parse(window.localStorage.getItem(P_ACMA) || '{}'); return nesneMi(o) ? o : {}; } catch (e) { return {}; } }
  function acmaKayit(id) { var o = acmaOku()[id]; return nesneMi(o) ? o : {}; }
  /* fn(kayıt) kaydı değiştirir; boş kalan kayıt silinir. → yazıldı mı */
  function acmaDegis(id, fn) {
    var o = acmaOku(), k = nesneMi(o[id]) ? o[id] : {}; fn(k);
    if (Object.keys(k).length) o[id] = k; else delete o[id];
    try { if (Object.keys(o).length) window.localStorage.setItem(P_ACMA, JSON.stringify(o)); else window.localStorage.removeItem(P_ACMA); return true; } catch (e) { return false; }
  }
  function acmaUnut(id) { if (id in acmaOku()) acmaDegis(id, function (k) { Object.keys(k).forEach(function (a) { delete k[a]; }); }); }
  /* Doğru şifre / parmak izi: süren bekleme biter, iz kalır (ekran bir kez söyler). */
  function acmaIptal(id) { if (acmaKayit(id).bekle) acmaDegis(id, function (k) { delete k.bekle; k.iptal = Date.now(); }); }
  function acmaKodGecerli(k) { return nesneMi(k) && typeof k.tuz === 'string' && typeof k.ozet === 'string' && typeof k.y === 'string'; }
  function acmaBas(id) { var b = acmaKayit(id).bekle; return nesneMi(b) && typeof b.bas === 'number' && isFinite(b.bas) && b.bas > 0 ? b.bas : 0; }
  /* El yazısında karışan çiftlerin yalnız biri kodda vardır (S/5, Z/2, B/8, G/6, U/V, 7/1); öbürü yazılırsa kendiliğinden çevrilir. */
  var ACMA_KARISAN = { '5': 'S', '2': 'Z', '8': 'B', '6': 'G', V: 'U', '1': '7' };
  /* Yazılandan kodu çıkarır: küçük harf, boşluk, uzun çizgi ve bütün e-postanın yapıştırılması kabul edilir. Bulunamazsa ''. */
  function acmaAyikla(yazi) {
    var t = String(yazi == null ? '' : yazi).slice(0, 4000).replace(/[‐-―−]/g, '-').replace(/[ıi]/g, 'I').toUpperCase().replace(/[52861V]/g, function (c) { return ACMA_KARISAN[c]; }), h = '[' + ACMA_ABC + ']{4}', m = new RegExp('(?:^|[^A-Z0-9-])(' + h + ')\\s?-\\s?(' + h + ')\\s?-\\s?(' + h + ')(?![A-Z0-9]|\\s?-)').exec(t);
    if (m) return m[1] + m[2] + m[3];
    t = t.replace(/[\s.\-_]/g, '');
    return new RegExp('^[' + ACMA_ABC + ']{' + ACMA_BOY + '}$').test(t) ? t : '';
  }
  /* Yayın sunucusunun saati (ms) ya da null. Sürüm dosyası önbelleksiz istenir; yanıtın "Date" başlığı okunur. Hiçbir kişisel bilgi gitmez. */
  function sunucuSaati() {
    try {
      return window.fetch((CM.KOK || './') + 'js/cekirdek/surum.js', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) {
        var d = Date.parse(r.headers.get('date') || ''); return r.ok && isFinite(d) ? d : null;
      }, function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  /* Hata türü (tur) ekrana bırakılır: cümleyi sen/siz diliyle sifreac.js kurar; buradaki metin kişisiz yedektir. */
  var ACMA_AG = { tur: 'ag', hata: 'Bunun için internet gerekir.' };
  var ACMA = {
    ayikla: acmaAyikla,
    bicim: function (kod) { return String(kod).replace(/(.{4})(?=.)/g, '$1-'); },
    var: function (id) { return acmaKodGecerli(acmaKayit(id).kod); },
    gun: function (id) { var k = acmaKayit(id).kod; return acmaKodGecerli(k) && typeof k.gun === 'string' ? k.gun : null; },
    /* Yeni kod üretir ama YAZMAZ: kişi saklamadan pencereyi kapatırsa eski kodu geçerli kalır. Promise<{kod, kayit}|{hata}> */
    uret: function () {
      var s = '', a = new Uint8Array(1), n = ACMA_ABC.length, tavan = 256 - (256 % n), tuz = rastgeleTuz();
      while (s.length < ACMA_BOY) { (window.crypto || window.msCrypto).getRandomValues(a); if (a[0] < tavan) s += ACMA_ABC.charAt(a[0] % n); }
      return pinOzet(tuz, s, 'yeni').then(function (o) { return o ? { kod: s, kayit: { tuz: tuz, ozet: o.ozet, y: o.y, gun: gunYaz(new Date()) } } : { hata: 'Bu tarayıcı kod üretemiyor.' }; });
    },
    sakla: function (id, kayit) { if (!acmaKodGecerli(kayit)) return false; return acmaDegis(id, function (k) { k.kod = { tuz: kayit.tuz, ozet: kayit.ozet, y: kayit.y, gun: kayit.gun }; delete k.sor; }); },
    /* Promise<{tamam:true}|{tamam:false, hata}> */
    dene: function (id, yazi) {
      var k = acmaKayit(id).kod, t = acmaAyikla(yazi);
      if (!acmaKodGecerli(k)) return Promise.resolve({ tamam: false, tur: 'yok', hata: 'Bu cihazda alınmış bir açma kodu yok.' });
      if (!t) return Promise.resolve({ tamam: false, tur: 'bicim', hata: 'Kod 12 hanedir; dörderli üç öbek hâlinde yazılır.' });
      return pinOzet(k.tuz, t, k.y).then(function (o) { return !o ? { tamam: false, hata: 'Bu tarayıcı kodu doğrulayamıyor.' } : sabitEsit(o.ozet, k.ozet) ? { tamam: true } : { tamam: false, tur: 'tutmadi', hata: 'Kod tutmadı.' }; });
    },
    /* Süren bekleme: null | {bas, biter} (sunucu saatiyle ms) */
    bekleme: function (id) { var b = acmaBas(id); return b ? { bas: b, biter: b + ACMA_SURE } : null; },
    /* Beklemeyi başlatır (sürüyorsa baştan BAŞLATMAZ). Promise<{biter}|{hata}> */
    beklet: function (id) {
      if (acmaBas(id)) return Promise.resolve({ biter: acmaBas(id) + ACMA_SURE });
      return sunucuSaati().then(function (z) {
        if (!z) return { tur: ACMA_AG.tur, hata: ACMA_AG.hata };
        if (!acmaBas(id) && !acmaDegis(id, function (k) { k.bekle = { bas: z }; delete k.iptal; })) return { hata: 'Kaydedilemedi.' };
        return { biter: acmaBas(id) + ACMA_SURE };
      });
    },
    /* Süre doldu mu (yalnız sunucu saatiyle)? Promise<{hazir:true}|{hazir:false, biter, simdi}|{hata}> */
    bekletBak: function (id) {
      if (!acmaBas(id)) return Promise.resolve({ hata: 'Süren bir bekleme yok.' });
      return sunucuSaati().then(function (z) {
        var b = acmaBas(id);
        if (!z) return { tur: ACMA_AG.tur, hata: ACMA_AG.hata };
        if (!b) return { hata: 'Süren bir bekleme yok.' };
        return z - b >= ACMA_SURE ? { hazir: true } : { hazir: false, biter: b + ACMA_SURE, simdi: z };
      });
    },
    iptal: acmaIptal,
    /* "Bekleme iptal edildi" izi: bir kez okunur. */
    iptalAl: function (id) { var z = acmaKayit(id).iptal; if (!z) return 0; acmaDegis(id, function (k) { delete k.iptal; }); return z; },
    son: function (id) { var s = acmaKayit(id).son; return nesneMi(s) && typeof s.z === 'number' && /^(kod|bekleme|bio)$/.test(s.yol) ? { z: s.z, yol: s.yol } : null; },
    /* Kanıt YENİDEN denetlenir, sonra yeni şifre konur; kayıtlara dokunulmaz. kanit: {kod:'…'} | {bekledi:true} | {bio:true} (çağıran bioDene'den tamam aldı).
       Promise<{tamam:true}|{hata}> */
    yenile: function (id, kanit, pin) {
      var ozel = id === '_ogr' ? V.kisi.ozelKilit : id === '_veli' ? V.kisi.veliKilit : null, yol = kanit && kanit.kod ? 'kod' : kanit && kanit.bekledi ? 'bekleme' : kanit && kanit.bio && acmaBio[id] && Date.now() - acmaBio[id] < 300000 ? 'bio' : '';
      if (!yol) return Promise.resolve(kanit && kanit.bio ? { tur: 'sure', hata: 'Doğrulamanın süresi geçti.' } : { hata: 'Önce açma kodu yazılır.' });
      return (yol === 'kod' ? V.acma.dene(id, kanit.kod) : yol === 'bekleme' ? V.acma.bekletBak(id) : Promise.resolve({ tamam: true })).then(function (r) {
        if (!r.tamam && !r.hazir) return { tur: r.tur, hata: r.hata || 'Süre henüz dolmadı.' };
        return (ozel ? ozel.koy(pin) : V.kisi.kilitKoy(id, pin)).then(function (s) {
          if (s.hata) return s;
          delete acmaBio[id];
          acmaDegis(id, function (k) { delete k.bekle; delete k.iptal; });      // önce küçülten yazım: depo ağzına kadar doluyken de bekleme biter
          acmaDegis(id, function (k) { k.son = { z: Date.now(), yol: yol }; });
          return { tamam: true };
        });
      });
    },
    /* "Açma kodunu sakla" kartı: kod yoksa ve ertelenmediyse çıkar; "Sonra" 7 gün susturur, üçüncüden sonra bir daha çıkmaz (Ayarlar'da hep durur). */
    sorulsun: function (id) { var k = acmaKayit(id), s = nesneMi(k.sor) ? k.sor : {}; return !acmaKodGecerli(k.kod) && (+s.n || 0) < 3 && !(typeof s.t === 'string' && s.t > gunYaz(new Date())); },
    sustur: function (id) { acmaDegis(id, function (k) { var d = new Date(); d.setDate(d.getDate() + 7); k.sor = { n: (nesneMi(k.sor) && +k.sor.n || 0) + 1, t: gunYaz(d) }; }); },
    unut: acmaUnut
  };
  var acmaBio = {};      // bu sayfada parmak izi / yüz doğrulandı (id → an); 5 dakika içinde yeni şifre konabilir
  function gunYaz(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dbSilBekle(ad) {
    return new Promise(function (c) {
      var bitti = false; function son() { if (!bitti) { bitti = true; c(); } }
      try { var i = window.indexedDB.deleteDatabase(ad); i.onsuccess = i.onerror = i.onblocked = son; setTimeout(son, 3000); } catch (e) { son(); }
    });
  }
  /* "Kendi dosyaların" (çantadaki ses/video, 20.12): ayrı veritabanı (cm2_dosyalar[_profil]); yalnız bu cihaz. Açık bağlantıyı (V.dosyaBirak, cantadosya.js) önce bırakır. */
  function dosyaDbSil(ad) {
    try { if (V.dosyaBirak) V.dosyaBirak(); } catch (e) { /* yok say */ }
    return dbSilBekle(ad);
  }
  /* İç kayıtta (_ic) veli ve öğretmene ait olanlar: adı veli/ogr ile başlayanlar (şablonlar, son yedek tarihi…), adı _veli/_ogretmen ile bitenler (yarım not, süren sayaç, takvim seçimi) ve iPhone uyarısının onlara ait satırları.
     Öğrencinin silmesi bunlara dokunmaz (22.12: aynı cihazdaki öğretmenin şablonları da gidiyordu). Öğrenciye ait yeni bir iç ad veli/ogr ile BAŞLAMAZ, _veli/_ogretmen ile BİTMEZ. */
  function icBaskasinin(o) {
    var s = {}, u;
    if (!nesneMi(o)) return null;
    Object.keys(o).forEach(function (k) { if (/^(veli|ogr)(?!enci)|_(veli|ogretmen)$/.test(k)) s[k] = o[k]; });
    if (nesneMi(o.iosUyari)) { u = {}; ['veli', 'ogretmen'].forEach(function (k) { if (k in o.iosUyari) u[k] = o.iosUyari[k]; }); if (Object.keys(u).length) s.iosUyari = u; }
    return Object.keys(s).length ? s : null;
  }
  /* Hızlı ayardan öğrenciye ait olanları siler; veli ve öğretmenin satırları (tanıtımı gördü, kurulum kartı…) kalır. */
  function hizliOgrenciSil(ad) {
    try {
      var o = JSON.parse(window.localStorage.getItem(ad) || 'null'), s = {};
      if (nesneMi(o)) Object.keys(o).forEach(function (k) { if (/(Veli|Ogretmen)$/.test(k) || /^(veli|ogr)(?!enci)/.test(k)) s[k] = o[k]; });
      if (Object.keys(s).length) window.localStorage.setItem(ad, JSON.stringify(s)); else window.localStorage.removeItem(ad);
    } catch (e) { try { window.localStorage.removeItem(ad); } catch (x) { /* yok say */ } }
  }
  /* Bekleyen taşıma paketlerinden öğrenci bölümü çıkar, velinin ve öğretmenin bölümü kalır; kalan yoksa null. */
  function tasiRol(L) {
    var K = (Array.isArray(L) ? L : []).filter(function (p) { return nesneMi(p) && nesneMi(p.veri); }).map(function (p) { return Object.assign(tasiCikar(p, Object.keys(p.veri).filter(function (k) { return !V.baskasininMi(k); }), true) || { veri: {} }, { ic: icBaskasinin(p.ic) || {} }); })
      .filter(function (p) { return Object.keys(p.veri).length; });
    return K.length ? K : null;
  }
  /* İlk profil: veli_* ve ogr_* kayıtları AYNI DB'de durduğu için DB silinmez; yalnız öğrenci kayıtları silinir. */
  function temelOgrenciSil() {
    return new Promise(function (c) {
      var bitti = false; function son(x) { if (!bitti) { bitti = true; c(x); } }
      try {
        var ist = window.indexedDB.open('kahyon-cm', 1);
        ist.onupgradeneeded = function () { if (!ist.result.objectStoreNames.contains(DEPO)) ist.result.createObjectStore(DEPO); };
        ist.onerror = ist.onblocked = function () { son(false); };
        ist.onsuccess = function () {
          var d = ist.result;
          try {
            var tx = d.transaction(DEPO, 'readwrite'), o = tx.objectStore(DEPO), q = o.openCursor();
            q.onsuccess = function () { var cur = q.result; if (cur) { var ad = String(cur.key), kal = ad === IC ? icBaskasinin(cur.value) : null; if (ad === TASI) kal = tasiRol(cur.value); if (kal) cur.update(kal); else if (!/^(veli_|ogr_)/.test(ad)) cur.delete(); cur.continue(); } };
            tx.oncomplete = function () { d.close(); son(true); };
            tx.onerror = tx.onabort = function () { d.close(); son(false); };
          } catch (e) { d.close(); son(false); }
        };
        setTimeout(function () { son(false); }, 6000);
      } catch (e) { son(false); }
    });
  }

  /* ---------- hızlı ayar (localStorage, yalnız burada) ---------- */
  var hizli = {
    hepsi: function () {
      try { var x = window.localStorage.getItem(HIZLI); var o = x ? JSON.parse(x) : {}; return nesneMi(o) ? o : {}; }
      catch (e) { return {}; }
    },
    al: function (k, v) { var o = hizli.hepsi(); return k in o ? o[k] : v; },
    koy: function (k, v) {
      try {
        var o = hizli.hepsi();
        // Renk seçeneği (18.12): kayıtta henüz yoksa ilk yazışta damgalanır (renkerken.js · karar: masanın kendi rengi).
        if (RN && k !== 'renk' && !RN.gecerli(o.renk)) o.renk = RN.karar(o);
        o[k] = v; window.localStorage.setItem(HIZLI, JSON.stringify(o));
      } catch (e) { /* özel gezinme */ }
    }
  };
  /* Bu profilin rengi: kayıtlı seçim, yoksa masanın kendi rengi (lavanta). */
  function renkAl() { return RN ? RN.karar(hizli.hepsi()) : 'klasik'; }

  /* Bu sayfada geçerli tema: rolün kendi seçimi varsa o (veli), yoksa masanın genel teması. */
  var ROLG = RN && RN.rol ? RN.rol : {};      // kayıt açılana kadar rolün son görünümü (renkerken.js okur)
  function temaSu() { return (V ? V.temaOnce : ROLG.t) || hizli.al('tema', 'oto'); }

  /* Tema ve yazı boyutu: sayfa boyanmadan uygulanır (bu dosya yüklenir yüklenmez). */
  function temaUygula() {
    var kok = document.documentElement, t = temaSu(), y = (V ? V.yaziOnce : ROLG.y) || hizli.al('yazi', 'normal');
    if (t === 'acik' || t === 'koyu' || t === 'kontrast') kok.setAttribute('data-tema', t); else kok.removeAttribute('data-tema');
    if (y === 'buyuk') kok.setAttribute('data-yazi', 'buyuk'); else kok.removeAttribute('data-yazi');
    // Okuma kolaylığı (Ayarlar): daha geniş harf ve satır aralığı body'ye sınıf olarak uygulanır.
    var gv = document.body;
    if (gv && gv.classList) { gv.classList.toggle('okuma-harf', hizli.al('harf', false) === true); gv.classList.toggle('okuma-satir', hizli.al('satirAralik', false) === true); }
    var koyu = t === 'koyu' || (t !== 'acik' && t !== 'kontrast' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var m = document.querySelector('meta[name="theme-color"]');
    if (RN) RN.uygula((V ? V.renkOnce : ROLG.r) || renkAl(), t);   // data-renk + theme-color (renk seçeneğinin zemini)
    else if (m) m.setAttribute('content', t === 'kontrast' ? '#000000' : (koyu ? '#141B24' : '#F7F5F0'));
    temaDugmeGuncelle();
  }
  temaUygula();
  if (window.matchMedia) {
    try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', temaUygula); } catch (e) { /* eski tarayıcı */ }
  }

  /* Güneş/ay düğmesi (açık ⇄ koyu). Seçim Ayarlar'daki tema ayarına yazılır (aynı anahtar: hızlı 'tema' + profil ayarı);
     varsayılan "Cihaza uy" kalır, düğmeye basılana kadar hiçbir şey kaydedilmez. Düğme [data-tema-dugme] ile işaretlenir. */
  var IK_GUNES = '<svg class="ik" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>';
  var IK_AY = '<svg class="ik" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M20 14.2A8.5 8.5 0 0 1 9.8 4a8.5 8.5 0 1 0 10.2 10.2z"/></svg>';
  function temaKoyuMu() {
    var t = temaSu();
    return t === 'koyu' || t === 'kontrast' || (t !== 'acik' && !!window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }
  function temaDugmeGuncelle() {
    if (!IK_AY) return;   // ilk çağrı simgeler tanımlanmadan önce gelebilir
    var koyu = temaKoyuMu(), l = document.querySelectorAll ? document.querySelectorAll('[data-tema-dugme]') : [], i, d, ad = koyu ? 'Açık temaya geç' : 'Koyu temaya geç';
    for (i = 0; i < l.length; i++) {
      d = l[i];
      d.setAttribute('aria-label', ad); d.setAttribute('title', ad);
      if (d.getAttribute('data-ik') !== (koyu ? 'g' : 'a')) { d.innerHTML = koyu ? IK_GUNES : IK_AY; d.setAttribute('data-ik', koyu ? 'g' : 'a'); }
    }
  }
  /* Güneş/ay düğmesiyle yapılan seçimin izi (1.1). Görünüm paylaşımı (ayarpaylas.js) yalnız masada yüklüdür ve açılışta eşitlenmiş eski görünümü okur; iki yerde kişinin az önceki
     seçimini geri çeviriyor, öbür cihazlara da hiç göndermiyordu: (1) öğretmen sayfasında seçip masayı açınca, (2) masa açılır açılmaz, o okuma bitmeden basınca.
     İz {d: seçim, t: an, p: profil} bu cihazda durur; ayarpaylas.js onu okumadan önce bir kez alır (temaSecAl). Kilitli kapıda ve tanıtımda (açık profil yok) iz yazılmaz:
     orada seçilen tema var olan masanın ayarına dokunmaz. Veli sayfası buraya hiç girmez: velinin teması kendisinindir (V.temaRol). */
  var TEMA_SEC = 'cm2_tema_sec';
  function temaSecYaz(v) {
    var p = SABIT_TEMEL ? TEMEL_ID : aktifId; if (!p) return;
    try { window.localStorage.setItem(TEMA_SEC, JSON.stringify({ d: v, t: Date.now(), p: p })); } catch (e) { /* özel gezinme */ }
  }
  /* → {d, t} | null ; bu profilin izi okununca silinir, başka profilin izine dokunulmaz. */
  function temaSecAl() {
    var o = null;
    if (SABIT_TEMEL) return null;
    try { o = JSON.parse(window.localStorage.getItem(TEMA_SEC) || 'null'); if (nesneMi(o) && o.p !== (aktifId || TEMEL_ID)) return null; if (o) window.localStorage.removeItem(TEMA_SEC); } catch (e) { o = null; }
    return nesneMi(o) && /^(acik|koyu|kontrast)$/.test(o.d) && typeof o.t === 'number' && isFinite(o.t) ? { d: o.d, t: Math.min(o.t, Date.now()) } : null;
  }
  function temaDegistir() {
    var hedef = temaKoyuMu() ? 'acik' : 'koyu';
    if (V.temaRol) { V.temaRol(hedef); return; }      // veli: yalnız kendi sayfası değişir, çocuğun masasına dokunulmaz
    if (V.temaSonra) V.temaOnce = null;      // öğretmen: burada seçilen, öbür cihazdan gelenin önüne geçer
    hizli.koy('tema', hedef); temaUygula(); temaSecYaz(hedef);
    if (V.temaSonra) V.temaSonra(hedef);
    try { var s = V.degistir('ayarlar', function (a) { a.tema = hedef; }, {}); if (s && s.catch) s.catch(function () { /* profil henüz açık değil: hızlı ayar yeter */ }); } catch (e) { /* yok say */ }
  }
  /* Renk seçeneği (lavanta · gok · adacayi · klasik). Tema ile aynı yerde durur: hızlı ayar 'renk' (boyamadan önce okunur) + profil ayarı 'renk'
     (yedeğe girer, ayarpaylas.js ile bağlı cihazlara gider). Seçim hemen uygulanır. */
  function renkKoy(r) {
    if (!RN || !RN.gecerli(r)) return Promise.resolve(false);
    hizli.koy('renkTamam', 1); hizli.koy('renk', r); temaUygula();
    try {
      var s = V.degistir('ayarlar', function (a) { a.renk = r; a.renkKarar = 1; delete a.renkEski; delete a.renkSistem; }, {});
      return s && s.then ? s.then(function () { return true; }, function () { return true; }) : Promise.resolve(true);   // profil henüz açık değilse hızlı ayar yeter
    } catch (e) { return Promise.resolve(true); }
  }
  function temaDugmesi() {
    var d = document.createElement('button');
    d.type = 'button'; d.className = 'tema-dugme'; d.setAttribute('data-tema-dugme', '');
    temaDugmeGuncelle.call(null); d.innerHTML = ''; d.setAttribute('data-ik', '');
    var koyu = temaKoyuMu(); d.innerHTML = koyu ? IK_GUNES : IK_AY; d.setAttribute('data-ik', koyu ? 'g' : 'a');
    var ad = koyu ? 'Açık temaya geç' : 'Koyu temaya geç'; d.setAttribute('aria-label', ad); d.setAttribute('title', ad);
    return d;
  }
  document.addEventListener('click', function (e) {
    var d = e.target && e.target.closest ? e.target.closest('[data-tema-dugme]') : null;
    if (d) temaDegistir();
  });
  temaDugmeGuncelle();
  document.addEventListener('DOMContentLoaded', temaDugmeGuncelle);

  /* ---------- IndexedDB ---------- */
  function dbAc() {
    return new Promise(function (coz, ret) {
      var bitti = false, zaman = setTimeout(function () { if (!bitti) { bitti = true; ret(new Error('zaman aşımı')); } }, 4000);
      function son(fn, x) { if (bitti) return; bitti = true; clearTimeout(zaman); fn(x); }
      try {
        if (!window.indexedDB) return son(ret, new Error('IndexedDB yok'));
        var ist = window.indexedDB.open(DB_AD, 1);
        ist.onupgradeneeded = function () { if (!ist.result.objectStoreNames.contains(DEPO)) ist.result.createObjectStore(DEPO); };
        ist.onsuccess = function () {
          var d = ist.result;
          d.onversionchange = function () { d.close(); };
          son(coz, d);
        };
        ist.onerror = function () { son(ret, ist.error || new Error('açılamadı')); };
        ist.onblocked = function () { son(ret, new Error('engellendi')); };
      } catch (e) { son(ret, e); }
    });
  }
  function hepsiniOku() {
    return new Promise(function (coz, ret) {
      var sonuc = {};
      try {
        var tx = db.transaction(DEPO, 'readonly'), ist = tx.objectStore(DEPO).openCursor();
        ist.onsuccess = function () {
          var c = ist.result;
          if (c) { sonuc[c.key] = c.value; c.continue(); } else coz(sonuc);
        };
        ist.onerror = function () { ret(ist.error); };
      } catch (e) { ret(e); }
    });
  }
  /* Okunamazsa reddeder: "kayıt yok" (undefined) ile "okunamadı" karışmasın. */
  function birOku(ad) {
    return new Promise(function (coz, ret) {
      if (!db) return ret(new Error('depo'));
      try {
        var ist = db.transaction(DEPO, 'readonly').objectStore(DEPO).get(ad);
        ist.onsuccess = function () { coz(ist.result); };
        ist.onerror = function () { ret(ist.error); };
      } catch (e) { ret(e); }
    });
  }
  /* ---------- birleşerek yazma (22.12) ----------
     Her sekme kayıtları kendi belleğinde tutar. Eskiden koleksiyon bellekteki hâliyle BÜTÜN yazılırdı; öbür sekmenin az önce eklediği, haberi gelmeden ezilebiliyordu.
     Şimdi her yazma TEK işlemdir: depodaki okunur; bu sekmenin son gördüğü hâlle (taban) aynıysa bellekteki yazılır, farklıysa taban + bellek + depodaki üç yönlü birleşir, birleşik hâl yazılır.
     Depodakinin bütünü karşılaştırılır (sayaç ya da özet değil): eski sürümlü sekmenin eşitlemesi yazdığına hiçbir iz bırakmaz. */
  /* İçerik aynı mı: alan sırası ve değeri tanımsız alan sayılmaz. Büyük kayıtta JSON yazısı çıkarıp karşılaştırmaktan kat kat hızlıdır. */
  var diziMi = Array.isArray;
  function esit(a, b) {
    var i, k, n = 0, m = 0;
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return a !== a && b !== b;      // NaN kendine eşittir
    if (diziMi(a)) {
      if (!diziMi(b) || a.length !== b.length) return false;
      for (i = 0; i < a.length; i++) if (a[i] !== b[i] && !esit(a[i], b[i])) return false;
      return true;
    }
    if (diziMi(b)) return false;
    for (k in a) if (a[k] !== undefined) { if (a[k] !== b[k] && !esit(a[k], b[k])) return false; n++; }
    for (k in b) if (b[k] !== undefined) m++;
    return n === m;
  }
  /* m'nin özel görüntüsü: t'de aynısı duran parçalar yeniden kopyalanmaz (hepsi aynıysa t'nin kendisi döner), m'nin hiçbir nesnesi görüntüye girmez. t değiştirilmez. */
  function goruntu(t, m) {
    var c = null, yer = null, i, k, v;
    if (!m || typeof m !== 'object') return m;
    if (diziMi(m)) {
      if (!diziMi(t)) c = t = [];
      for (i = 0; i < m.length; i++) {
        v = t[i];
        if ((yer || i < t.length) && (k = kimligi(m[i])) && k !== kimligi(v)) { yer = yer || dizinle(t); v = yer[k]; }      // araya eklenen ya da silinen kayıttan sonrakiler yer değiştirir: yeniden kopyalanmaz
        v = goruntu(v, m[i]);
        if (!c && (i >= t.length || v !== t[i] && (v === v || t[i] === t[i]))) c = t.slice(0, i);      // iki yanda da NaN ise aynıdır
        if (c) c[i] = v;
      }
      return c || (t.length === m.length ? t : t.slice(0, m.length));
    }
    if (esit(t, m)) return t;
    if (!nesneMi(t)) t = {};
    c = {}; for (k in m) if (m[k] !== undefined) c[k] = goruntu(t[k], m[k]);
    return c;
  }
  /* Dışarı verilen nesne yerinde değiştirilebilir: son görülen hâl ondan ÖNCE saklanır. Belleği değiştiren her yol bellegeKoy'dan geçer. */
  function tabanAl(ad) { if (!(ad in taban)) taban[ad] = goruntu(undefined, bellek[ad]); }
  function bellegeKoy(ad, v) { tabanAl(ad); if (v === undefined) delete bellek[ad]; else bellek[ad] = v; }
  /* Son görülen hâl değişti. Önceki hâller değişmeyen kayıtları paylaşır, az yer tutar; günlerde kullanılmaz (bkz. ortakEkle). */
  function tabanKoy(ad, t) {
    var e = taban[ad], G = eskiler[ad] || [];
    taban[ad] = t;
    if (t === undefined) { delete eskiler[ad]; return; }
    if (e === t || !e || typeof e !== 'object' || icMi(ad) || ad === 'gunler') return;
    G.push(e); if (G.length > 12) G.shift();
    eskiler[ad] = G;
  }
  /* Depodan okunan hâl (R) bellekle birleşir; bu sekmenin yazılmamış değişikliği korunur. → ekranda görülebilecek bir şey değişti mi */
  function uzlas(ad, R) {
    var m, y, b, degisti;
    if (kor[ad]) return false;                                                 // bütün yazma sırada: ondan önce okunan hâl zaten geçersiz olacak
    if (ad === IC_GUNLUK || !(ad in taban)) {                                  // bu sekmede kimse görmedi: olduğu gibi alınır
      if (R === undefined) delete bellek[ad]; else bellek[ad] = R;
      if (ad === IC_GUNLUK && Array.isArray(R)) V.degisiklikGunlugu = R;
      return false;
    }
    if (esit(R, taban[ad])) return false;                                      // hızlı yol: bu sekmenin son gördüğü hâl
    if (ad in yolda && esit(R, yolda[ad])) { tabanKoy(ad, yolda[ad]); return false; }      // ya da az önce kendi yazdığı
    m = bellek[ad];
    b = eskiTaban(ad, R);
    y = esit(m, b) ? R : esit(m, R) ? m : ucYonlu(ad, ortakEkle(eskiler[ad], b, m, R, V.baskasininMi(ad)), m, R);
    degisti = !esit(m, y);
    tabanKoy(ad, goruntu(taban[ad], R));                                       // R'nin parçaları belleğe girebilir: görüntü ondan önce alınır
    y = yerlestir(m, y); if (y === undefined) delete bellek[ad]; else bellek[ad] = y;
    return degisti;
  }
  /* e'yi y'ye eşitler ama nesnelerin kendisini korur: açık kartın, pencerenin elindeki kayıt kopuk bir kopyaya dönüşmesin, orada yapılan değişiklik kaybolmasın. */
  function yerlestir(e, y) {
    var yer, L, K;
    if (e === undefined || y === undefined || e === y) return y;
    if (esit(e, y)) return e;
    function iz(x) { var k = kimligi(x); return k ? 'a' + k : x && typeof x === 'object' ? 'i' + JSON.stringify(x) : null; }
    if (Array.isArray(e) && Array.isArray(y)) {
      yer = Object.create(null);
      e.forEach(function (x) { var k = iz(x); if (k) (yer[k] = yer[k] || []).push(x); });
      L = y.map(function (x) { var k = iz(x); return k && yer[k] && yer[k].length ? yerlestir(yer[k].shift(), x) : x; });
      e.length = 0; L.forEach(function (x) { e.push(x); });
      return e;
    }
    if (nesneMi(e) && nesneMi(y)) {
      K = Object.keys(y); L = K.map(function (k) { return yerlestir(e[k], y[k]); });
      if (K.join('\n') !== Object.keys(e).join('\n')) Object.keys(e).forEach(function (k) { delete e[k]; });
      K.forEach(function (k, i) { e[k] = L[i]; });
      return e;
    }
    return y;
  }
  function dizinle(L) { var m = Object.create(null); L.forEach(function (x) { var k = kimligi(x); if (k) m[k] = x; }); return m; }
  function kimligi(x) { return nesneMi(x) ? x.id || (x.zaman ? null : x.kimlik) || x.hb || null : null; }      // {kimlik, tarih, zaman}: kimlik çocuğun, satırın değil
  /* Alan sırasından bağımsız yazı: kimliği olmayan satırın adı. */
  function ozdes(x) {
    if (Array.isArray(x)) return '[' + x.map(ozdes).join() + ']';
    if (nesneMi(x)) return '{' + Object.keys(x).sort().filter(function (k) { return x[k] !== undefined; }).map(function (k) { return JSON.stringify(k) + ':' + ozdes(x[k]); }).join() + '}';
    return x === undefined ? '' : JSON.stringify(x);
  }
  /* Silinip geri konan kayıt: bir sekme siler, öbürü haberi almadan aynı kaydı düzeltir (düzenleme silmeyi yener), burada "Geri al" denir ya da kayıt açık pencereden saklanır. Kayıt iki yanda da durur ama
     son görülen hâlde (b) yoktur; kural ikisini de yeni eklenmiş sanır, eski hâl düzeltmeyi ezer ya da kayıt ikiye bölünürdü. b'ye bu kayıtların ortak hâli eklenir, gerisi kuralın işidir. G: eskiler[ad].
     derin: kaydın içindeki listelere de bakılır (sınıfın öğrencileri) · geriAl: l'deki kayıt eski hâldir, depoya hiç yazılmamış olsa da ortak odur */
  function ortakEkle(G, b, l, r, derin, geriAl) {
    var di = diziMi(l), B, L, R, P, c;
    if (!G && !geriAl || (di ? !diziMi(b) || !diziMi(r) : !nesneMi(b) || !nesneMi(l) || !nesneMi(r))) return b;
    function parca(v) { return di ? diziMi(v) ? dizinle(v) : {} : nesneMi(v) ? v : {}; }
    function listeli(x) { return JSON.stringify(x).indexOf('[') >= 0; }
    B = parca(b); L = parca(l); R = parca(r); c = di ? b.slice() : Object.assign({}, b);
    Object.keys(L).forEach(function (k) {
      var x = L[k], z = R[k], g, y;
      if (k in B && !derin || !nesneMi(x) || !nesneMi(z) || esit(x, z)) return;
      P = P || (G || []).map(parca); g = P.map(function (p) { return p[k]; }).filter(nesneMi);
      if (k in B) {
        y = Object.assign({}, B[k]);
        Object.keys(y).forEach(function (f) { if (diziMi(y[f])) y[f] = ortakEkle(g.map(function (e) { return e[f]; }), y[f], x[f], z[f], true, geriAl); });
        if (di) c[b.indexOf(B[k])] = y; else c[k] = y;
      } else if (di || !listeli(x) && !listeli(z)) {                           // gün, içindeki oturumun ortak hâli değildir: son oturumu silinince düşen güne öbür sekme yenisini eklemiş olabilir
        y = ortakHal(g, x, z, geriAl);
        if (y) { if (di) c.push(y); else c[k] = y; }
      }
    });
    return c;
  }
  /* x: geri konan kayıt, z: depodaki, g: kaydın bu sekmede görülmüş hâlleri (eskiden yeniye). Ortak hâl silinen kayıttır; yalnız depoda ondan ÖNCE görülmüş bir değer duran alanda o değerdir:
     öbür sekme o alana dokunmamış, burada yapılan son düzeltmeyi görmeden yazmıştır. Görülmemiş değer öbür sekmenin düzeltmesidir.
     Kimliği rastgele olmayan kayıt (konu, günün hâli, çocuk, öğrenci) silindikten sonra iki sekmede de sıfırdan eklenmiş olabilir: onda ortak hâle yalnız iki yanda da dolu duran parçalar girer. */
  function ortakHal(g, x, z, geriAl) {
    var son = -1, az = Infinity, yeni = false, ac = [], y = {}, o;
    function alanlar(p, q) { return Object.keys(Object.assign({}, p, q)); }
    g.forEach(function (q, i) { var n = alanlar(q, x).filter(function (f) { return !esit(q[f], x[f]); }).length; if (n <= az) { az = n; son = i; } });
    g = g.slice(0, son + 1); if (geriAl && az) g.push(x);                      // geri konan hâlden sonra görülenler ortak olamaz
    if (!g.length) return null;
    o = g[g.length - 1];
    alanlar(o, z).forEach(function (f) {
      var v = o[f], w = z[f], e;
      if (!esit(w, v)) {
        e = g.map(function (q) { return q[f]; }).filter(function (q) { return !esit(q, v); });
        if (e.some(function (q) { return esit(q, w); })) { if (!w || w === true || w === 1) ac.push(f); v = w; }
        else { yeni = true; if (e.length && w && typeof w === 'object') v = e[e.length - 1]; }      // iki yanda da değişmiş liste: ikisinin eklediği de kalır
      }
      if (v !== undefined) y[f] = v;
    });
    if (!yeni) ac.forEach(function (f) { if (o[f] === undefined) delete y[f]; else y[f] = o[f]; });      // hiç yeni değer yoksa öbür sekme aç/kapa alanını (yıldız) eski değerine çevirmiştir: bu da düzeltmedir
    return x.id ? y : ikisinde(y, x, z);
  }
  /* o'nun iki yanda da dolu duran parçaları: bir yanda olmayan alan ya da satır, silinmiş sayılmaz. */
  function ikisinde(o, x, z) {
    var c = {}, X, Z;
    function adi(q) { return kimligi(q) || ozdes(q); }
    function bos(v) { return v === undefined || v === null || v === ''; }
    if (diziMi(o) && diziMi(x) && diziMi(z)) { X = x.map(adi); Z = z.map(adi); return o.filter(function (q) { q = adi(q); return X.indexOf(q) >= 0 && Z.indexOf(q) >= 0; }); }
    if (!nesneMi(o) || !nesneMi(x) || !nesneMi(z)) return o;
    Object.keys(o).forEach(function (f) { if (!bos(x[f]) && !bos(z[f])) c[f] = ikisinde(o[f], x[f], z[f]); });
    return c;
  }
  /* Bir koleksiyonun üç yönlü birleşimi (b: son ortak hâl, l: bu sekme, r: depodaki): iki yanda eklenen kalır, bir yanda silinen gider, düzenleme silmeyi yener.
     Öğrenci kayıtlarında eşitlemenin kuralları geçerlidir (esitle.js · E.ucYonlu); veli ve öğretmen kayıtları, ayarlar ve iç kayıt aşağıdaki genel kuralla birleşir (o iki sayfada esitle.js yoktur). */
  function ucYonlu(ad, b, l, r) {
    var E = CM.esitle, s = null, d, bos, v;
    if (E && E.ucYonlu && !icMi(ad) && !V.baskasininMi(ad)) {
      d = degisenler(b, l, r); s = d ? E.ucYonlu(ad, d.b, d.l, d.r) : E.ucYonlu(ad, b, l, r);
      if (s) return d ? d.koy(s.v) : s.v;
    }
    v = l === undefined ? r : l;
    if (ad === 'sayac') return (l === undefined || r === undefined) && nesneMi(b) && nesneMi(v) && v.ilk === b.ilk ? undefined : v;      // süren sayaç bölünmez; bir sekmede bitirilip kaydedilen sayaç öbüründen geri gelmez
    if (!v || typeof v !== 'object') return v;
    bos = Array.isArray(v) ? [] : {};
    v = kopya(ad === IC || ad === 'ayarlar' ? ucAlan(b, l || bos, r || bos, ad === IC) : ucDeger(b === undefined ? bos : b, l === undefined ? bos : l, r === undefined ? bos : r, ad));
    return (l === undefined || r === undefined) && v && typeof v === 'object' && !Object.keys(v).length ? undefined : v;
  }
  /* Üç yanda da aynı duran kayıt (dizide kimliğiyle, nesnede adıyla) kurala girmez, sonuçta bu sekmedeki yerinde kalır. Kural kayıtları tek tek ele aldığı için sonuç aynıdır;
     üç yıllık listede birleşme birkaç kat kısa sürer. Kimliksiz ya da kimliği yinelenen satır varsa → null: bütünü birleşir. */
  function degisenler(b, l, r) {
    var di = Array.isArray(l), ayni = Object.create(null), n = 0, B, L, R;
    function dizin(x) {
      var m = Object.create(null), i, y;
      if (!di) { if (!nesneMi(x)) return null; Object.keys(x).forEach(function (k) { m[k] = x[k]; }); return m; }
      if (!Array.isArray(x)) return null;
      for (i = 0; i < x.length; i++) { y = x[i]; if (!nesneMi(y) || typeof y.id !== 'string' || !y.id || y.id in m) return null; m[y.id] = y; }
      return m;
    }
    function suz(x) {
      var c = {};
      if (di) return x.filter(function (y) { return !(y.id in ayni); });
      Object.keys(x).forEach(function (k) { if (!(k in ayni)) c[k] = x[k]; }); return c;
    }
    function koy(v) {
      var son = di ? [] : {}, yer = Object.create(null), kondu = Object.create(null);
      if (!di) {
        Object.keys(l).concat(Object.keys(v)).forEach(function (k) {
          if (k in kondu) return;
          if (k in ayni) son[k] = l[k]; else if (Object.prototype.hasOwnProperty.call(v, k)) son[k] = v[k]; else return;      // kuralın düşürdüğü
          kondu[k] = 1;
        });
        return son;
      }
      v.forEach(function (y, i) { yer[y.id] = i; });
      l.forEach(function (y) {
        var i = yer[y.id];
        if (y.id in ayni) { son.push(y); return; }
        if (i === undefined) return;
        do { son.push(v[i]); kondu[i] = 1; i++; } while (i < v.length && !(v[i].id in L) && !(v[i].id in R));      // çakışmanın kopyası asıl kaydın yanında durur
      });
      v.forEach(function (y, i) { if (!kondu[i] && !(y.id in ayni)) son.push(y); });
      return son;
    }
    if (!(B = dizin(b)) || !(L = dizin(l)) || !(R = dizin(r))) return null;
    Object.keys(L).forEach(function (k) { if (k in B && k in R && esit(B[k], L[k]) && esit(L[k], R[k])) { ayni[k] = 1; n++; } });
    return n ? { b: suz(b), l: suz(l), r: suz(r), koy: koy } : null;
  }
  /* Ayarlar ve iç kayıt: her alan bir bütündür; iki yanda da değiştiyse bu sekmedeki (son yazan) kalır. İç kayıttaki listeler (öğretmenin şablonları) birleşir. */
  function ucAlan(b, l, r, dizili) {
    var c = {}, bb = nesneMi(b) ? b : {};
    Object.keys(Object.assign({}, l, r)).forEach(function (k) {
      var x = l[k], z = r[k], v = esit(x, bb[k]) || x === undefined && !esit(z, bb[k]) ? z : dizili && Array.isArray(x) && Array.isArray(z) && !esit(z, bb[k]) ? ucDizi(Array.isArray(bb[k]) ? bb[k] : [], x, z, k) : x;
      if (v !== undefined) c[k] = v;
    });
    return c;
  }
  function ucDeger(b, l, r, ad) {
    var c = {}, bb, n;
    if (esit(l, r) || esit(r, b)) return l;
    if (esit(l, b)) return r;
    if (l === undefined || l === null) return r;
    if (r === undefined || r === null) return l;
    if (l === '') return r;                                                    // boş alan öbür sekmede yazılanı silmez
    if (Array.isArray(l) && Array.isArray(r)) return ucDizi(Array.isArray(b) ? b : [], l, r, ad);
    if (nesneMi(l) && nesneMi(r)) {
      if ((l.hb && r.hb) || ad === 'odevler') {      // haftanın özeti ve ek çalışma (bağlantısıyla birlikte) bölünmez: yalnız bir yan değiştirdiyse o, ikisi de değiştirdiyse yenisi
        n = ad === 'odevler' ? 'duzeltme' : 'ut';
        return String(r[n] || '') > String(l[n] || '') ? r : l;
      }
      bb = nesneMi(b) ? b : {};
      Object.keys(Object.assign({}, l, r)).forEach(function (k) { var v = ucDeger(bb[k], l[k], r[k], k); if (v !== undefined) c[k] = v; });
      if (c.bekliyor && Array.isArray(c.ozetler) && c.ozetler.length) delete c.bekliyor;
      return c;
    }
    return ad === 'not' && typeof l === 'string' && typeof r === 'string' ? notBirlestir(b, l, r) : l;
  }
  /* İki sekmede de yazılmış not: hiçbir sözcük düşmez, iki sözcük birbirine yapışmaz. Biri öbürünün içinde sözcük sözcük geçiyorsa uzun olan yeter ("5", "15"in içinde geçmiş sayılmaz). */
  function notBirlestir(b, l, r) {
    var ek;
    function harf(c) { return !!c && (c.toLowerCase() !== c.toUpperCase() || c >= '0' && c <= '9'); }
    function sinir(s, i) { return !harf(s.charAt(i - 1)) || !harf(s.charAt(i)); }
    function icinde(x, y) { for (var i = x.indexOf(y); i >= 0; i = x.indexOf(y, i + 1)) if (sinir(x, i) && sinir(x, i + y.length)) return true; return false; }
    if (!r || l && icinde(l, r)) return l;
    if (!l || icinde(r, l)) return r;
    ek = b && typeof b === 'string' && l.indexOf(b) === 0 && r.indexOf(b) === 0 && sinir(r, b.length) ? r.slice(b.length) : '\n' + r;
    return l + (sinir(l + ek, l.length) ? '' : '\n') + ek;
  }
  function ucDizi(b, l, r, ad) {
    var yeni = Object.create(null), sonuc = [], hep = l.concat(r), B, L, R;
    if (!hep.some(nesneMi) && hep.some(function (x) { return typeof x === 'number' || Array.isArray(x); })) return l;      // sayı dizisi (haftanın yedi günü) bölünmez
    b.concat(l, r).forEach(function (x) { if (nesneMi(x) && x.kimlik && Array.isArray(x.eski)) x.eski.forEach(function (e) { if (e !== x.kimlik) yeni[e] = x.kimlik; }); });      // kimliği yenilenen kart aynı karttır
    function dizin(D) {
      var m = Object.create(null), s = [], say = Object.create(null);
      D.forEach(function (x) {
        var k = ad === 'onceki' ? null : kimligi(x), i;      // onceki: aynı haftanın önceki hâlleri (veli); haftası aynı olsa da her biri ayrı satırdır, içeriğiyle birleşir
        for (i = 0; i < 20 && k && yeni[k]; i++) k = yeni[k];
        k = k ? 'a' + k : 'i' + ozdes(x);
        say[k] = (say[k] || 0) + 1; if (say[k] > 1) k += '#' + say[k];
        m[k] = x; s.push(k);
      });
      return { m: m, s: s };
    }
    B = dizin(b); L = dizin(l); R = dizin(r);
    L.s.forEach(function (k) {
      if (k in R.m) sonuc.push(ucDeger(B.m[k], L.m[k], R.m[k], ad));
      else if (!(k in B.m) || !esit(L.m[k], B.m[k])) sonuc.push(L.m[k]);
    });
    R.s.forEach(function (k) { if (!(k in L.m) && (!(k in B.m) || !esit(R.m[k], B.m[k]))) sonuc.push(R.m[k]); });
    if (sonuc[0] && sonuc[0].hb) sonuc.sort(function (x, z) { return String(x.hb) < String(z.hb) ? -1 : String(x.hb) > String(z.hb) ? 1 : 0; });
    return sonuc;
  }
  /* İşlem bitti: yazılan hâl artık depodadır (tamam) ya da hiç yazılmamıştır. */
  function yoldaBitti(y, tamam) { Object.keys(y).forEach(function (a) { if (!(a in yolda) || yolda[a] !== y[a]) return; if (tamam) tabanKoy(a, y[a]); delete yolda[a]; }); }
  /* adlar TEK işlemde okunur, bellekle birleşir ve yazılır. sec.karar(): birleşmeden sonra çağrılır; false dönerse hiçbir şey yazılmaz. sec.okundu(): depo okundu, bundan sonraki değişiklik yeni işlem ister.
     Okunamazsa körlemesine yazılmaz: değişiklik bellekte kalır, sonraki yazmayla gider. → Promise<{tamam, neden, dis: [öbür sekmeden değişiklik gelen adlar], yazilan}> ; reddetmez */
  function birlikteYaz(adlar, sec) {
    var s = { tamam: false, neden: null, dis: [], yazilan: [] };
    sec = sec || {};
    if (!db || !adlar.length) { s.kapali = !db; s.tamam = !!db; return Promise.resolve(s); }
    return new Promise(function (coz) {
      var h = Object.create(null), y = Object.create(null), kalan = adlar.length, bitti = false;
      function son(tamam) { if (sec.okundu) sec.okundu(); yoldaBitti(y, tamam); s.tamam = tamam; coz(s); }
      try {
        var tx = db.transaction(DEPO, 'readwrite'), depo = tx.objectStore(DEPO);
        var isle = function () {
          if (sec.okundu) sec.okundu();
          adlar.forEach(function (a) { tabanAl(a); if (uzlas(a, h[a])) s.dis.push(a); });
          eskiSuz(adlar);
          if (!sec.karar || sec.karar() !== false) adlar.forEach(function (a) {
            var m = goruntu(taban[a], bellek[a]); if (kor[a] || m === taban[a]) return;      // bütün yazma sırada ya da depodaki zaten bu
            y[a] = yolda[a] = m; s.yazilan.push(a);
            if (m === undefined) depo.delete(a); else depo.put(bellek[a], a);
          });
          if (sec.gunluk && s.yazilan.length) depo.put(V.degisiklikGunlugu, IC_GUNLUK);
          bitti = true;
          if (tx.commit) tx.commit();                                          // sayfa o an kapanıyorsa yazma yarım kalmasın
        };
        adlar.forEach(function (a) {
          var q = depo.get(a);
          q.onsuccess = function () { h[a] = q.result; if (--kalan) return; try { isle(); } catch (e) { s.neden = e || new Error('birlikteYaz'); bitti = false; tx.abort(); } };
          q.onerror = function () { s.neden = q.error || new Error('okunamadı'); };
        });
        tx.oncomplete = function () { son(bitti); };
        tx.onabort = function () { s.neden = s.neden || tx.error; son(false); };
      } catch (e) { s.neden = e; son(false); }
    });
  }
  /* Yazma bitti: öbür sekmelere haber gider ya da hata bildirilir; öbür sekmeden belleğe giren varsa ekranlar haber alır. ic: iç kayıtta değişen adlar. → tamam mı */
  function yazSonu(s, ic) {
    if (s.tamam) s.yazilan.forEach(function (a) { yayinla({ tur: 'koy', ad: a }); });
    else if (!s.kapali) (Array.isArray(ic) && ic.length ? ic : [undefined]).forEach(function (k) { hata(s.neden, k); });
    s.dis.forEach(disHaber);
    if (s.tamam && eskiBekler) eskiYaz();                                      // yer açıldı: bekleyen eski günler yeniden denenir
    return s.tamam;
  }
  function disHaber(ad) { if (ad === IC) return; if (ad === 'ayarlar') ayarYansit(); haber(ad, { dis: true }); }      // iç kayıtta ekran çizilmez
  /* Bir koleksiyonu (ya da iç kaydı) yazar. Depoyu henüz okumamış bir yazması varsa değişiklik onunla gider: art arda elli değişiklik elli işlem değildir. ic: iç kayıtta değişen ad (uyarı metni için). */
  function esle(ad, ic) {
    var is = sirada[ad];
    if (!is) {
      is = { ic: [] }; if (db) sirada[ad] = is;
      is.soz = birlikteYaz([ad], { gunluk: !icMi(ad), okundu: function () { if (sirada[ad] === is) delete sirada[ad]; } }).then(function (s) { return yazSonu(s, is.ic); });
    }
    if (ic !== undefined && is.ic.indexOf(ic) < 0) is.ic.push(ic);
    return is.soz;
  }
  /* Bellek depodan tazelenir (tek okuma işlemi; her koleksiyon kendi olayında, uzun iş olmasın). → Promise<[değişen adlar]> ; okunamazsa reddeder, eldeki bellek kalır */
  function tazeleHepsi() {
    return new Promise(function (coz, ret) {
      var gor = Object.create(null), degisen = [];
      function bak(k, v) { gor[k] = 1; if (uzlas(k, v)) degisen.push(k); }
      if (!db) return ret(new Error('depo'));
      try {
        var tx = db.transaction(DEPO, 'readonly'), ist = tx.objectStore(DEPO).openCursor();
        ist.onsuccess = function () {
          var c = ist.result;
          if (c) { bak(c.key, c.value); c.continue(); return; }
          Object.keys(bellek).concat(Object.keys(taban)).forEach(function (k) { if (!gor[k]) bak(k, undefined); });
          eskiSuz(['gunler', 'profil', 'dinlenme']);
          coz(degisen);
        };
        ist.onerror = tx.onabort = function () { ret(ist.error || tx.error || new Error('okunamadı')); };
      } catch (e) { ret(e); }
    });
  }
  /* İlk demodan (localStorage cm_*) belleğe alınan kayıtlar: eskiBekler = {adlar, tarihler, ham, deger, dusen}. Birleşerek yazılır: depoda olan kayda ve güne dokunulmaz, öbür sekmenin
     yazdığı ezilmez, kişinin sildiği gün geri gelmez. Yazma tutmazsa bekler, sonraki ilk başarılı yazmadan sonra yeniden denenir. Eski kopya ancak günlerin depoda olduğu görülünce silinir. */
  var eskiBekler = null, eskiYolda = false;
  function eskiVar() {
    try { for (var i = 0; i < window.localStorage.length; i++) if (String(window.localStorage.key(i)).indexOf('cm_') === 0) return true; } catch (e) { /* yok say */ }
    return false;
  }
  function eskiGunluk() { try { var g = JSON.parse(window.localStorage.getItem('cm_gunluk')); return nesneMi(g) ? g : {}; } catch (e) { return {}; } }
  function eskiGun(dk) { return { dk: dk, oturumlar: [{ ders: null, dk: dk, saat: null, kaynak: 'elle' }] }; }
  /* Eski kopya kişinin yaptığını hemen izler: bekleyen bir gün silinince oradan da çıkar (aynı anda yazan öbür sekme geri getiremez).
     "Geri al" denince geri konur: yalnız bu sekmenin düşürdüğü gün ve yalnız aynı kayıtsa (başka sekmenin sildiği ya da yerine başkası yazılan gün geri gelmez). */
  function eskiGunEsle(yeni) {
    try {
      if (window.localStorage.getItem('cm_gunluk') === null) return;      // eski kopya kalkmış: yeniden kurulmaz
      var g = eskiGunluk(), oldu = false;
      eskiBekler.tarihler.forEach(function (k) {
        var dur = nesneMi(yeni) && yeni[k];
        if (dur && !(k in g) && eskiBekler.dusen[k] && yeni[k].dk === eskiBekler.ham[k]) { g[k] = eskiBekler.ham[k]; oldu = true; }
        else if (!dur && k in g) { delete g[k]; eskiBekler.dusen[k] = true; oldu = true; }
      });
      if (oldu) window.localStorage.setItem('cm_gunluk', JSON.stringify(g));
    } catch (e) { /* yok say */ }
  }
  /* Birleşmenin ortak hâli. Aynı eski kaydı öbür sekme depoya yazdıysa ortak hâl o eski kayıttır: orada sonradan yapılan değişiklik de burada yapılan da yerini bulur. */
  function eskiTaban(ad, R) {
    var E = eskiBekler, T = taban[ad], c = null;
    if (!E || R === undefined) return T;
    if (ad !== 'gunler') return T === undefined && E.deger[ad] ? E.deger[ad] : T;
    if (nesneMi(R) && (T === undefined || nesneMi(T))) E.tarihler.forEach(function (k) { if (R[k] && !(T && T[k])) { c = c || Object.assign({}, T); c[k] = eskiGun(E.ham[k]); } });
    return c || T;
  }
  /* Bellek depoyla yeni birleşti (adlar): eski kopyadan kalkmış ve depoda da olmayan bekleyen kayıt başka sekmede silinmiştir, bu sekme onu yeniden yazmaz.
     Üstüne burada yazılmış gün kişinin kendi kaydıdır, durur. → bellekten bir şey düştü mü */
  function eskiSuz(adlar) {
    var E = eskiBekler, oldu = false, G, T, duran;
    if (!E) return false;
    if (adlar.indexOf('gunler') >= 0) {
      G = bellek.gunler; T = taban.gunler; duran = eskiGunluk();
      E.tarihler = E.tarihler.filter(function (k) {
        if (!nesneMi(G) || !G[k]) return !!E.dusen[k];
        if (nesneMi(T) && T[k] || k in duran || E.dusen[k] || !esit(G[k], eskiGun(E.ham[k]))) return true;
        delete G[k]; oldu = true; return false;
      });
      if (oldu && T === undefined && !Object.keys(G).length) bellegeKoy('gunler', undefined);
    }
    if (!eskiVar()) ['profil', 'dinlenme'].forEach(function (a) {
      if (adlar.indexOf(a) >= 0 && E.deger[a] && taban[a] === undefined && esit(bellek[a], E.deger[a])) { bellegeKoy(a, undefined); oldu = true; }
    });
    return oldu;
  }
  function eskiYaz() {
    var E = eskiBekler, tut = false;
    if (!E || eskiYolda || !db) return;
    eskiYolda = true;
    birlikteYaz(E.adlar, { karar: function () { if (E.adlar.indexOf('gunler') >= 0 && taban.gunler !== undefined && !nesneMi(taban.gunler)) { tut = true; return false; } } }).then(function (s) {      // okunamayan kayda dokunulmaz, eski kopya da durur
      yazSonu(s); eskiYolda = false;
      if (!s.tamam || eskiBekler !== E) return;
      if (tut) { eskiBekler = null; return; }
      if (E.tarihler.every(function (k) { return !!E.dusen[k] || !nesneMi(bellek.gunler) || !bellek.gunler[k] || nesneMi(taban.gunler) && !!taban.gunler[k]; })) eskiSil();
    });
  }
  /* BİLEREK bütün yazma (hepsini sil, yalnız yedek kalsın, önceki hâle dön): birleştirilmez, depodakinin yerine geçer. işlemler: [[ad, deger]] ; deger === undefined → sil.
     ek(depo, y): aynı işlemde ek istek; yazdığını y'ye koyar. */
  function yaz(islemler, ek) {
    var y = Object.create(null), adlar;
    if (!db) return Promise.resolve(false);
    islemler.forEach(function (i) { y[i[0]] = goruntu(taban[i[0]], i[1]); });
    adlar = Object.keys(y);
    adlar.forEach(function (a) { kor[a] = (kor[a] || 0) + 1; delete sirada[a]; });      // bundan sonraki değişiklik, bu yazmadan ÖNCE açılmış işleme eklenmez
    function bitti(tamam) {
      adlar.forEach(function (a) { if (!--kor[a]) delete kor[a]; });
      if (tamam) Object.keys(y).forEach(function (a) { taban[a] = y[a]; delete eskiler[a]; });
    }
    return new Promise(function (coz) {
      try {
        var tx = db.transaction(DEPO, 'readwrite'), depo = tx.objectStore(DEPO);
        islemler.forEach(function (i) { if (i[1] === undefined) depo.delete(i[0]); else depo.put(i[1], i[0]); });
        if (ek) ek(depo, y);
        tx.oncomplete = function () { bitti(true); coz(true); };
        tx.onabort = function () { bitti(false); hata(tx.error); coz(false); };
      } catch (e) { bitti(false); hata(e); coz(false); }
    });
  }
  /* Bütün depoyu okur ve AYNI işlemde yazar; araya başka sekmenin yazması giremez. fn(kayıtlar) → [[ad, deger]] (eşzamanlı çalışır). Depo açılamazsa ya da fn hata verirse reddeder, hiçbir şey yazılmaz. */
  function okuYaz(fn) {
    return new Promise(function (coz, ret) {
      var kayit = {}, neden = null, y = Object.create(null);
      try {
        var tx = db.transaction(DEPO, 'readwrite'), depo = tx.objectStore(DEPO), ist = depo.openCursor();
        ist.onsuccess = function () {
          var c = ist.result, L;
          if (c) { kayit[c.key] = c.value; c.continue(); return; }
          try { L = fn(kayit); } catch (e) { neden = e || new Error('okuYaz'); tx.abort(); return; }
          L.forEach(function (i) { y[i[0]] = yolda[i[0]] = goruntu(taban[i[0]], i[1]); if (i[1] === undefined) depo.delete(i[0]); else depo.put(i[1], i[0]); });
        };
        tx.oncomplete = function () { yoldaBitti(y, true); coz(true); };
        tx.onabort = function () { yoldaBitti(y, false); if (neden) { ret(neden); return; } hata(tx.error); coz(false); };
      } catch (e) { ret(e); }
    });
  }
  /* Eşitlemenin birleştirdiği bölümler: önce öbür sekmenin yazdığı belleğe girer; bellek hâlâ birleştirmenin hesaplandığı hâlse (ayniMi) hepsi aynı işlemde yazılır.
     Değilse (bu sekme ya da öbürü bu arada kayıt ekledi) hiçbir şey yazılmaz, 'yaris' döner: tur baştan hesaplar (22.12). */
  /* Veli ve öğretmen kaydı öbür cihazdan geldiyse öbür sekmeden gelmiş gibi duyurulur: o sayfalar yazı yazılırken ekranı yeniden çizmez. */
  function esitleHaber(adlar, rolMu) { if (!rolMu) haber('*', { esitle: true }); else adlar.forEach(function (a) { haber(a, { esitle: true, dis: true }); }); }
  function esitleKarsilastirYaz(adlar, parcalar, ayniMi, rolMu) {
    var sonuc = true;
    return birlikteYaz(adlar, { karar: function () {
      if (adlar.some(function (a) { return kor[a] || !ayniMi(a, bellek[a]); })) { sonuc = 'yaris'; return false; }
      adlar.forEach(function (a) { var v = parcalar[a]; if (v === undefined) bellegeKoy(a, undefined); else if (v !== null && typeof v === 'object') bellegeKoy(a, yerlestir(bellek[a], kopya(v))); });
    } }).then(function (s) {
      if (!s.tamam) hata(s.neden); else if (sonuc === true) yayinla({ tur: 'yukle' });
      s.dis.forEach(disHaber); esitleHaber(adlar, rolMu);
      return s.tamam ? sonuc : false;
    });
  }
  /* ic: yazılamayan bir iç kayıtsa adı (ör. son yedek tarihi); uyarı "kaydın saklanamadı" demesin (kayitkoru.js). */
  function hata(e, ic) {
    var kota = e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message || '')));
    V.yazilamadi = true;                                                       // eşitleme bu oturumda "ortak hâl"i ilerletmez (esitle.js tabanVeDurum)
    V.sonHata = { zaman: Date.now(), kota: !!kota, ic: ic || null, ileti: kota ? 'Cihazda yer kalmadı; kayıt saklanamadı.' : 'Kayıt saklanamadı.' };
    CM.olay.yay('veri-hata', V.sonHata);
  }

  function haber(ad, bilgi) {
    dinleyenler.slice().forEach(function (fn) { try { fn(ad, bilgi || {}); } catch (e) { console.error(e); } });
  }

  /* ---------- yaş kuralı (23.12; O2) ----------
     CM.kucukMu(profil?) → bu kişiye "18 yaşından küçük" gibi mi davranılır? LGS'de, küçükte, yaşı belirtilmeyende ve "küçüğüm" demekten vazgeçeli 30 gün olmayanda evet.
     Tek kural: paylaşım (paylasim.js), cihaz bağlama (esitle.js), "Takıldım" notu (odev.js), soru panosu (kabuk.js). Yanlış işaretleyen ya da bu arada 18'ini dolduran 30 gün sonra çıkar.
     profil.yasDegisti ('YYYY-AA-GG'): "küçüğüm"den çıkılan gün ("belirtmek istemiyorum"a geçmek de çıkmaktır). Bilgi hangi yoldan değişirse değişsin (Ayarlar, kurulum, yedek yükleme, geri alma,
     eşitleme, eski sürüm) bu cihaz gününü yazar; yazılmış gün silinmez, eskiye çekilemez. Bunun için bu cihazda ne görüldüğü 'yasIz' (cm2_hizli; yedeğe ve eşitlemeye girmez) içinde durur:
     {k: 1 → en son "küçük" görüldü, t: öyle görüldüğü son gün, g: bilinen en geç yasDegisti}. */
  function bugunIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function gunMu(g) { return typeof g === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g) && isoEkle(g, 0) === g; }
  /* Yazılacak gün. Saati geri alınmış cihazda bugün, uygulamanın yayın gününden ve kayıtlı son çalışma gününden eski olamaz (ileri yazılmış tek bir gün süreyi en çok iki ay uzatır). */
  function yasGunu() {
    var g = bugunIso(), m = /^cm-(\d{4})\.(\d{2})\.(\d{2})-/.exec(String(CM.SURUM || '')), s = m ? m[1] + '-' + m[2] + '-' + m[3] : '', son;
    if (!gunMu(s)) return g;
    if (s > g) g = s;
    son = nesneMi(bellek.gunler) ? Object.keys(bellek.gunler).filter(function (x) { return gunMu(x) && x <= isoEkle(s, 60); }).sort().pop() : '';
    return son > g ? son : g;
  }
  CM.kucukMu = function (p) {
    if (p === undefined) p = V.al('profil', {});
    return !nesneMi(p) || p.on8Alti !== false || p.program === 'lgs' || (gunMu(p.yasDegisti) && bugunIso() < isoEkle(p.yasDegisti, YAS_BEKLE));
  };
  /* Veli sorusu yalnız 30 günlük beklemeden mi geliyor (1.1)? → bekleme bitince ilk gün 'YYYY-AA-GG' | null. Koruma aynen durur; ekran hangi güne kadar sorulacağını söyler ve kutu
     “18 yaşından büyüğüm ya da velim biliyor” olur: bu arada 18'ini dolduran ya da yanlış işaretlemiş olan, olmayan bir şeyi işaretlemek zorunda kalmaz. */
  CM.yasBekler = function (p) {
    if (p === undefined) p = V.al('profil', {});
    return nesneMi(p) && p.on8Alti === false && CM.kucukMu(p) && p.program !== 'lgs' ? isoEkle(p.yasDegisti, YAS_BEKLE) : null;
  };
  /* esitlemeden: değişikliği öbür cihaz yapmışsa ve gününü yazmışsa (bilinenden yeni) o gün geçerlidir; süre her cihazda baştan başlamaz. */
  function yasDenetle(esitlemeden) {
    var p = bellek.profil, iz, g, y, hedef = '';
    if (CM.ornekKip || V.kalici !== true || !nesneMi(p)) return;
    iz = hizli.al(YAS_IZ, null); if (!nesneMi(iz)) iz = { k: 0, g: '' };
    var ig = gunMu(iz.g) ? iz.g : ''; g = gunMu(p.yasDegisti) ? p.yasDegisti : '';
    if (p.on8Alti === true) y = { k: 1, t: yasGunu(), g: g > ig ? g : ig };
    else {
      if (iz.k === 1 && !(g && (esitlemeden ? g > ig : g >= (gunMu(iz.t) ? iz.t : g)))) hedef = yasGunu();
      if (ig > (hedef || g)) hedef = ig;
      if (!hedef && !g) { if (!iz.k && !ig) return; }
      y = { k: 0, g: hedef || g };
    }
    if (y.k !== iz.k || y.t !== iz.t || y.g !== iz.g) hizli.koy(YAS_IZ, y);
    if (hedef && hedef !== g) { var s = V.degistir('profil', function (x) { x.yasDegisti = hedef; }, {}); if (s && s.catch) s.catch(function () { /* yazılamadı: sonraki açılışta yeniden denenir (iz duruyor) */ }); }
  }

  /* ---------- eski demodan göç (bir kez) ---------- */
  function eskiOku(k) { try { var x = window.localStorage.getItem('cm_' + k); return x ? JSON.parse(x) : undefined; } catch (e) { return undefined; } }
  function isoEkle(iso, n) {
    var p = iso.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2] + n);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function eskiGoc() {
    if (!eskiVar()) return { adlar: [], tarihler: [], ham: {}, deger: {}, dusen: {}, tut: false };
    ['profil', 'gunler', 'dinlenme'].forEach(tabanAl);
    return eskiCevir(eskiOku, bellek);
  }
  /* oku(ad): cm_<ad> değeri. Hedefte olmayan profil, günler ve dinlenme eklenir → {adlar: yazılacak koleksiyonlar, tarihler: eklenen günler, ham, tut: hedefteki günler okunamıyor} */
  function eskiCevir(eskiOku, bellek) {
    var o = { adlar: [], tarihler: [], ham: {}, deger: {}, dusen: {}, tut: false };
    var PR = { LGS: 'lgs', YKS: 'yks', AGS: 'ags', ALES: 'ales', DGS: 'dgs', YDS: 'yds', 'MSÜ': 'msu' };
    var sinav = eskiOku('sinav'), hedef = eskiOku('hedefDk'), gunluk = eskiOku('gunluk'), dinlen = eskiOku('dinlen'), duzey = eskiOku('kpssDuzey');
    if (hedef == null) hedef = eskiOku('hedef');
    if (!bellek.profil) {
      var pr = {};
      if (typeof sinav === 'string') pr.program = sinav === 'KPSS' ? 'kpss-' + (/^(lisans|onlisans|ortaogretim)$/.test(duzey) ? duzey : 'lisans') : (PR[sinav] || null);
      if (typeof hedef === 'number' && hedef >= 15 && hedef <= 600) pr.gunlukHedefDk = Math.round(hedef);
      if (pr.program || pr.gunlukHedefDk) { bellek.profil = pr; o.adlar.push('profil'); o.deger.profil = kopya(pr); }
    }
    if (nesneMi(gunluk) && bellek.gunler !== undefined && !nesneMi(bellek.gunler)) o.tut = true;      // okunamayan kayda dokunulmaz, eski kopya da silinmez
    else if (nesneMi(gunluk)) {
      var g = {};
      Object.keys(gunluk).forEach(function (k) { if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof gunluk[k] === 'number' && gunluk[k] > 0) g[k] = Math.min(1440, Math.round(gunluk[k])); });
      // Eski demo ilk açılışta son altı güne 60, 95, 0, 120, 45, 80 dakikalık gösterim verisi yazıyordu.
      // Bu diziyi aynen taşıyan altı gün gerçek kayıt değildir; alınmaz.
      if (eskiOku('gunlukOrnek')) {
        var TOHUM = [60, 95, 0, 120, 45, 80];
        Object.keys(g).forEach(function (k) {
          var uyar = true, j;
          for (j = 0; j < 6; j++) if ((g[isoEkle(k, j)] || 0) !== TOHUM[j]) { uyar = false; break; }
          if (uyar) for (j = 0; j < 6; j++) delete g[isoEkle(k, j)];
        });
      }
      var yeni = {};
      Object.keys(g).forEach(function (k) { yeni[k] = eskiGun(g[k]); });
      /* Depoda günler varsa yalnız orada OLMAYAN tarihler eklenir: var olan güne dokunulmaz, hiçbir gün iki kez sayılmaz, hiçbiri atılmaz. */
      var olan = bellek.gunler || {}, eksik = Object.keys(yeni).filter(function (k) { return !olan[k]; });
      if (eksik.length) {
        var hepsi = kopya(olan); eksik.forEach(function (k) { hepsi[k] = yeni[k]; });
        bellek.gunler = hepsi; o.adlar.push('gunler'); o.tarihler = eksik; o.ham = g;
      }
    }
    if (!bellek.dinlenme && nesneMi(dinlen) && nesneMi(dinlen.ben)) {
      var dn = {
        haftaGunleri: (dinlen.ben.gunler || []).filter(function (x) { return x >= 0 && x <= 6; }),
        tarihler: (dinlen.ben.tarihler || []).filter(function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(x); }),
        veliOnerileri: []
      };
      if (dn.haftaGunleri.length || dn.tarihler.length) { bellek.dinlenme = dn; o.adlar.push('dinlenme'); o.deger.dinlenme = kopya(dn); }
    }
    return o;
  }
  /* Soru panosunun bu cihazdaki kayıtları (rastgele kod, 18 yaş onayı, kuralları kabul, şikâyet ettiklerim, engellediklerim) PROFİLE ayrıdır: aynı cihazı kullanan iki kişi birbirinin adsız yazısını, engelini görmesin.
     "Tüm verimi sil"de ve profil silinince gider. Yedeğe, eşitlemeye, taşımaya girmez. Kod varsa sunucudaki engeller de silinir; kod silinince bir daha silinemeyeceği için önce istek gider, en çok 4 saniye beklenir. */
  var PANO_ADLAR = ['cm2_pano_cihaz', 'cm2_pano_yas', 'cm2_pano_sik', 'cm2_pano_engel', 'cm2_pano_kural'], panoSilinen = {};
  function panoAd(k, id) { id = id || aktifId; return !id || id === TEMEL_ID ? k : k + '_' + id; }
  /* → 'yok' (bu profilin engeli yok) | 'silindi' | 'kaldi' (sunucuya ulaşılamadı; ayarlar.js silmeden önce sorar) */
  function panoEngelSil(id) {
    var k = null, engel = false;
    try { k = window.localStorage.getItem(panoAd('cm2_pano_cihaz', id)); engel = !!window.localStorage.getItem(panoAd('cm2_pano_engel', id)); } catch (e) { /* yok say */ }
    if (!k || panoSilinen[k]) return Promise.resolve('yok');
    if (!window.fetch) return Promise.resolve(engel ? 'kaldi' : 'yok');
    var iste;
    try {
      iste = window.fetch('https://api.kahyonmasa.com.tr/v1/pano/engel-kaldir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cihaz: k }), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' })
        .then(function (r) { if (r.status === 200) panoSilinen[k] = true; return r.status === 200; }, function () { return false; });
    } catch (e) { iste = Promise.resolve(false); }
    return Promise.race([iste, new Promise(function (b) { setTimeout(function () { b(false); }, 4000); })]).then(function (t) { return t ? 'silindi' : engel ? 'kaldi' : 'yok'; });
  }
  function panoYerelSil(id) {
    var son = panoEngelSil(id);
    PANO_ADLAR.forEach(function (k) { try { window.localStorage.removeItem(panoAd(k, id)); } catch (e) { /* yok say */ } });
    return son;
  }
  function eskiSil() {
    eskiBekler = null;
    try {
      var sil = [], i;
      for (i = 0; i < window.localStorage.length; i++) { var k = String(window.localStorage.key(i)); if (k.indexOf('cm_') === 0) sil.push(k); }
      sil.forEach(function (k) { window.localStorage.removeItem(k); });
    } catch (e) { /* yok say */ }
  }

  /* ---------- sekmeler arası ---------- */
  function kanalKur() {
    try {
      if (!('BroadcastChannel' in window)) return;
      kanal = new window.BroadcastChannel(KANAL);
      kanal.onmessage = function (o) {
        var m = o.data || {};
        if (m.kimden === sekme) return;
        if (m.tur === 'profilsil') {
          if (!aktifId || SABIT_TEMEL) return;   /* bu profil başka bir sekmeden silindi: yazma durur, sayfa yenilenip kapıya döner */
          try { if (db) db.close(); } catch (e) { /* yok say */ }
          db = null; V.kalici = false; bellek = {}; taban = Object.create(null); eskiler = Object.create(null);
          if (CM.ui && CM.ui.bildir) CM.ui.bildir('Bu profil başka bir sekmede silindi. Sayfa yenileniyor.', { tur: 'uyari', sure: 0 });
          setTimeout(function () { window.location.reload(); }, 1500);
          return;
        }
        if (m.tur === 'sil') { V.bosaltildi = true; V.degisiklikGunlugu = []; }
        /* Başka sekmede bütün kayıtlar silindi, yedek yüklendi ya da eşitleme yazdı: depo baştan okunur (boş kalma). */
        if (m.tur === 'sil' || m.tur === 'yukle') {
          tazeleHepsi().then(function () { if (m.tur === 'yukle') ayarYansit(); haber('*', { dis: true }); }, function () { /* okunamadı: eldeki bellek kalır */ });
          return;
        }
        if (m.tur === 'koy' && typeof m.ad === 'string') {
          birOku(m.ad).then(function (v) { var yeni = !(m.ad in taban), d = uzlas(m.ad, v); if (eskiSuz([m.ad]) || d || yeni) disHaber(m.ad); }, function () { /* okunamadı: eldeki kayıt kalır */ });
        }
      };
    } catch (e) { kanal = null; }
  }
  function yayinla(m) { if (kanal) { try { m.kimden = sekme; kanal.postMessage(m); } catch (e) { /* yok say */ } } }

  function ayarYansit() {
    var a = bellek.ayarlar || {};
    if (RN) {
      if (RN.gecerli(a.renk)) { hizli.koy('renk', a.renk); if (a.renkGecis === 1) hizli.koy('renkTamam', 1); }
    }
    hizli.koy('tema', a.tema || 'oto'); hizli.koy('yazi', a.yazi || 'normal'); hizli.koy('acilisKisa', !!a.acilisKisa);
    hizli.koy('harf', a.harfGenis === true); hizli.koy('satirAralik', a.satirGenis === true);
    temaUygula();
  }

  function kaliciIste() {
    if (persistDenendi) return; persistDenendi = true;
    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(function (v) { V.kaliciIzin = !!v; }, function () { });
    } catch (e) { /* yok say */ }
  }

  /* ---------- açık API ---------- */
  var V = CM.veri = {
    kalici: false,          // IndexedDB çalışıyor mu (false → yalnız bellek; sayfa kapanınca kayıt gider)
    kaliciIzin: null,       // navigator.storage.persist() sonucu (true/false/null=bilinmiyor)
    sonHata: null,
    bagdastirici: null,     // SUNUCU YUVASI: {ad, gonder(degisiklik), cek(), durum()} ; boşsa hiçbir şey olmaz
    degisiklikGunlugu: [],  // [{ad, zaman}] en çok 200
    hizli: hizli,
    temaUygula: temaUygula,
    temaDegistir: temaDegistir,
    temaSecAl: temaSecAl,
    temaDugmesi: temaDugmesi,
    temaKoyuMu: temaKoyuMu,
    renkAl: renkAl,
    renkKoy: renkKoy,
    yaziOnce: ROLG.y || null,      // rolün kendi yazı boyu ('buyuk' | 'normal'); boşsa masanınki
    temaSonra: null,        // function (tema): güneş/ay düğmesinden sonra çağrılır (öğretmen seçimini kendi kaydına da yazar; öbür cihazına gider)
    /* Rol sayfasının kendi görünümü uygulanır ve bir sonraki açılışta ilk boyamada da geçerli olsun diye bu cihazda saklanır. sakla === false: örnek masa, saklanmaz. */
    rolGorunum: function (o, sakla) {
      V.temaOnce = o.tema || null; V.renkOnce = o.renk || null; V.yaziOnce = o.yazi || null; temaUygula();
      if (sakla === false || !ROLG.ad) return;
      try {
        if (V.temaOnce || V.renkOnce || V.yaziOnce) window.localStorage.setItem('cm2_rol_gor_' + ROLG.ad, JSON.stringify({ t: V.temaOnce, r: V.renkOnce, y: V.yaziOnce }));
        else window.localStorage.removeItem('cm2_rol_gor_' + ROLG.ad);
      } catch (e) { /* özel gezinme: yalnız ilk boyama masanın renginde olur */ }
    },
    renkOnce: ROLG.r || null,         // yalnız bu sayfa için geçici renk (veli sayfasının kendi seçimi); boşsa profilin rengi
    temaOnce: ROLG.t || null,         // aynı kural tema için: rolün kendi teması; boşsa masanın genel teması
    temaRol: null,          // function ('acik' | 'koyu'): güneş/ay düğmesi bu sayfada rolün kendi temasını değiştirir (veli.js)

    hazirla: function () {
      if (hazirSoz) return hazirSoz;
      hazirSoz = secimSozu.then(function () {
        /* Bu masa bu tarayıcıda daha önce açıldı mı? (kayıt deposu açılamazsa söylenecek söz buna göre seçilir) */
        try { V.oncedenVar = !!hizli.al('sonAcilis', null) || !!hizli.al('kayitVar', 0) || window.localStorage.getItem('cm2_esitle_acik_' + V.esitleDbAd()) === '1'; if (hizli.al('depoYok', 0)) V.oncedenVar = false; } catch (e) { V.oncedenVar = false; }      // depoYok: bu tarayıcıda depo hiç açılmadı, eski kayıt da yok
        kanalKur();                                                            // kanal okumadan önce: tam o arada başka sekmede yazılan görülsün
        return dbAc();
      }).then(function (d) {
        db = d;
        return hepsiniOku();
      }).then(function (hepsi) {
        tazele(hepsi); V.kalici = true;                                        // ancak kayıtlar gerçekten okununca (eşitleme buna bakar)
        Object.keys(taban).forEach(function (k) { if (!esit(bellek[k], taban[k])) esle(k); });      // depo açılmadan yapılan değişiklik (ör. tema)
        if (hizli.al('depoYok', 0)) hizli.koy('depoYok', 0);
        var dolu = Object.keys(bellek).some(function (k) { return !icMi(k); }) ? 1 : 0; if (hizli.al('kayitVar', 0) !== dolu) hizli.koy('kayitVar', dolu);      // veli ve öğretmen sayfası da "kayıt vardı"yı bilsin
      }).catch(function () {
        if (!V.oncedenVar) hizli.koy('depoYok', 1);
        db = null; V.kalici = false; bellek = {}; taban = Object.create(null);
      }).then(tasiUygula).then(function () {
        /* Eski kopya ancak yeni depoya yazıldığı GÖRÜLÜNCE silinir (22.12): depo açılamadıysa ya da cihaz doluysa günler eski yerinde durur, sonraki açılışta yeniden alınır. */
        if (!aktifId || aktifId === TEMEL_ID) {
          var goc = eskiGoc();
          if (goc.adlar.length && !goc.tut) { eskiBekler = goc; eskiYaz(); }
          else if (V.kalici && !goc.tut) eskiSil();
        }
        if (V.tasima) setTimeout(tasiBildir, 1800);
        try { yasDenetle(); } catch (e) { console.error(e); }
        try {
          if (navigator.storage && navigator.storage.persisted) navigator.storage.persisted().then(function (v) { V.kaliciIzin = !!v; }, function () { });
        } catch (e) { /* yok say */ }
        return V;
      });
      return hazirSoz;
    },

    al: function (ad, varsayilan) { tabanAl(ad); return ad in bellek ? bellek[ad] : varsayilan; },

    /* Öbür sekmenin yazdığıyla birleşerek yazar (bkz. "birleşerek yazma"). deger === undefined: kayıt bütünüyle ve bilerek silinir ("Hepsini sil"); öbür sekmenin az önce eklediği de gider.
       birles: değer yoksa da birleşir (degistir). Süren sayaç da hep birleşir: öbür sekmede yeni başlatılan sayaç, burada biteni silerken gitmesin. */
    koy: function (ad, deger, birles) {
      if (typeof ad !== 'string' || !ad) return Promise.reject(new Error('Koleksiyon adı gerekli.'));
      if (eskiBekler && ad === 'gunler') eskiGunEsle(deger);
      bellegeKoy(ad, deger);
      if (!icMi(ad)) {
        var kayit = { ad: ad, zaman: new Date().toISOString() };
        V.degisiklikGunlugu.push(kayit);
        if (V.degisiklikGunlugu.length > 200) V.degisiklikGunlugu.splice(0, V.degisiklikGunlugu.length - 200);
        bellek[IC_GUNLUK] = V.degisiklikGunlugu;
        kaliciIste();
        if (V.bagdastirici && typeof V.bagdastirici.gonder === 'function') {
          try { V.bagdastirici.gonder(kayit); } catch (e) { console.error(e); }
        }
      }
      if (ad === 'ayarlar') ayarYansit();
      haber(ad, {});
      if (deger !== undefined || birles || ad === 'sayac') return esle(ad);
      return yaz([[ad, undefined]].concat(icMi(ad) ? [] : [[IC_GUNLUK, V.degisiklikGunlugu]])).then(function (tamam) { if (tamam) yayinla({ tur: 'koy', ad: ad }); return tamam; });
    },

    /* al → fn(deger) → koy. fn değeri yerinde değiştirebilir ya da yenisini döndürebilir. */
    degistir: function (ad, fn, varsayilan) {
      var v = V.al(ad, undefined);
      if (v === undefined) v = kopya(varsayilan);
      var r = fn(v);
      return V.koy(ad, r === undefined ? v : r, true);
    },

    /* "Geri al": bundan → buna farkı ŞİMDİKİ kayda uygulanır (ikisi de kopya olmalı). Eski hâl bütünüyle geri yazılırsa, o arada öbür sekmede ya da burada eklenen de giderdi. */
    farkiKoy: function (ad, bundan, buna) {
      tabanAl(ad); var s = bellek[ad];                                         // geri gelecek kayıt zaten duruyorsa (öbür sekmedeki düzenleme silmeyi yenmiştir) duran kalır, ikinci kopyası oluşmaz: ortakEkle
      return V.koy(ad, yerlestir(s, kopya(ucYonlu(ad, ortakEkle(eskiler[ad], bundan, buna, s, V.baskasininMi(ad), true), buna, s))), true);
    },
    /* Açık formdaki alan kaydedilirken: ilk = form açıldığındaki değer, yazilan = formdaki, simdi = kayıttaki (form açıkken öbür sekmede değişmiş olabilir).
       Dokunulmayan alan öbür sekmeninkini ezmez; iki yanda da yazılan notta ('not') hiçbir cümle düşmez. */
    alanBirlestir: function (ad, ilk, yazilan, simdi) { return ucDeger(ilk, yazilan, simdi, ad); },
    /* Pencerede düzeltilen kayıt (k) o sırada öbür sekmede silinmiş olabilir: düzenleme silmeyi yener, kayıt listeye (L) geri konur; yoksa yazılan, haber verilmeden kaybolurdu. */
    yoksaKoy: function (L, k) { if (k && !L.some(function (x) { return x && x.id === k.id; })) L.push(kopya(k)); },
    /* Öbür sekmenin haberi kaçmış olabilir (sekme donmuştu, tarayıcıda kanal yok): bellek depodan tazelenir. Bu sekmenin yazılmamış değişikliği korunur. → Promise<bool: bir şey değişti mi> */
    tazele: function () {
      if (!db) return Promise.resolve(false);
      return tazeleHepsi().then(function (L) {
        L = L.filter(function (a) { return a !== IC; });
        if (!L.length) return false;
        if (L.indexOf('ayarlar') >= 0) ayarYansit();
        haber('*', { dis: true }); return true;
      });
    },

    /* Adı verilen koleksiyonları AYNI işlemde DEPODAN okur, fn ile değiştirir ve yazar. Bellekteki kopya bayat olsa da (başka sekmenin iletisi
       ulaşmadıysa) o sekmenin yazdığı ezilmez; işlem bölünmez: ya hepsi yazılır ya hiçbiri.
       fn(kayit) → [[ad, deger]] (deger undefined: sil; boş dizi: hiçbir şey yazılmaz) · kayit: { ad: depodaki değer } (depoda yoksa ad bulunmaz).
       Bellek ancak yazım tutunca, depodaki hâlle yenilenir. Promise<bool> (false: saklanamadı; bellek değişmez).
       Yalnız eşitlenmeyen veli_ / ogr_ ek kayıtları içindir (js/cekirdek/ortakrol.js `ek`): değişiklik günlüğüne ve eşitlemeye girmez. */
    depodaDegistir: function (adlar, fn) {
      function bellege(L) { L.forEach(function (i) { bellegeKoy(i[0], i[1]); }); }
      function duyur(L) { L.forEach(function (i) { haber(i[0], {}); yayinla({ tur: 'koy', ad: i[0] }); }); }
      if (!db) {   // kayıt deposu yok: yalnız bellek (sayfa kapanınca gider); V.koy gibi false döner
        var k0 = {}, L0;
        adlar.forEach(function (ad) { if (ad in bellek) k0[ad] = bellek[ad]; });
        L0 = fn(k0) || []; bellege(L0); L0.forEach(function (i) { haber(i[0], {}); });
        return Promise.resolve(false);
      }
      return new Promise(function (coz) {
        var kayit = {}, L = null, kalan = adlar.length;
        try {
          var tx = db.transaction(DEPO, 'readwrite'), depo = tx.objectStore(DEPO);
          adlar.forEach(function (ad) {
            var q = depo.get(ad);
            q.onsuccess = function () {
              if (q.result !== undefined) kayit[ad] = q.result;
              if (--kalan > 0) return;
              try { L = fn(kayit) || []; } catch (e) { L = null; console.error(e); tx.abort(); return; }
              L.forEach(function (i) { if (i[1] === undefined) depo.delete(i[0]); else depo.put(i[1], i[0]); });
            };
          });
          tx.oncomplete = function () {
            var son = {}, dis = [];
            adlar.forEach(function (ad) { son[ad] = kayit[ad]; }); (L || []).forEach(function (i) { son[i[0]] = i[1]; });
            /* Depodaki hâl belleğe birleşerek girer: bu sekmenin sıradaki değişikliği düşmez, açık kartın elindeki nesne yerinde kalır. */
            Object.keys(son).forEach(function (ad) { if (uzlas(ad, son[ad]) && !(L || []).some(function (i) { return i[0] === ad; })) dis.push(ad); });
            if (L && L.length) kaliciIste(); duyur(L || []); dis.forEach(disHaber);
            coz(true);
          };
          tx.onerror = tx.onabort = function () { hata(tx.error); coz(false); };
        } catch (e) { hata(e); coz(false); }
      });
    },

    /* fn(ad, {dis:true|undefined}) · dis = değişiklik başka sekmeden geldi. Aboneliği kaldıran işlev döner. */
    dinle: function (fn) {
      dinleyenler.push(fn);
      return function () { var i = dinleyenler.indexOf(fn); if (i >= 0) dinleyenler.splice(i, 1); };
    },

    adlar: function () { return Object.keys(bellek).filter(function (k) { return !icMi(k); }); },

    /* Aynı tarayıcıda veli (veli_*) ve öğretmen (ogr_*) kayıtları da durabilir; kapsam:'ogrenci' bunlara dokunmaz. */
    baskasininMi: function (k) { return /^(veli_|ogr_)/.test(k); },
    /* Bu cihazda öğrenci masası var mı (P7, rol kararı)? Profil listesi dolu YA DA açık depoda, aşağıdaki cihaz/ayar kayıtları dışında, veli_/ogr_ önekli
       olmayan, iç kayıt olmayan herhangi bir koleksiyon dolu. Sayılmayanlar çalışma kaydı değildir; masa hiç kurulmadan da yazılabilir:
       `ayarlar` (tanıtımdaki tema düğmesi; veli ve öğretmen sayfasında da yazılır) · `gorunumPaylas` (ayarların eşitleme kopyası, ayarpaylas.js) ·
       `ilkGun` (uygulama kurulunca) · `cihazlar` · `sayac` · `ipucu`. Yalnız okur. */
    masaVar: function () {
      if (kayitOku().liste.length) return true;
      var SAYILMAZ = { ayarlar: 1, gorunumPaylas: 1, ilkGun: 1, cihazlar: 1, sayac: 1, ipucu: 1 };
      return Object.keys(bellek).some(function (k) {
        if (icMi(k) || V.baskasininMi(k) || SAYILMAZ[k] === 1) return false;
        var v = bellek[k];
        return Array.isArray(v) ? v.length > 0 : nesneMi(v) ? Object.keys(v).length > 0 : v != null && v !== '' && v !== false;
      });
    },
    mektupHaric: function () { var a = bellek.ayarlar; return !!(a && typeof a === 'object' && a.mektupHaric === true); },
    haricAdlar: function () { return V.mektupHaric() ? MEKTUP_HARIC.slice() : []; },
    MEKTUP_HARIC: MEKTUP_HARIC.slice(),
    YALNIZ_CIHAZ: YALNIZ_CIHAZ.slice(),
    /* secenek.haric: dosyaya girmeyecek koleksiyonlar; verilmezse öğrenci kapsamında "mektupları yedeğe koyma" anahtarı uygulanır. Dosyaya yalnız ad listesi (haric) yazılır. */
    disaAktar: function (secenek) {
      var veri = {}, ogr = secenek && secenek.kapsam === 'ogrenci';
      var haric = secenek && Array.isArray(secenek.haric) ? secenek.haric : (ogr ? V.haricAdlar() : []);
      V.adlar().forEach(function (k) { if (ogr && V.baskasininMi(k)) return; if (haric.indexOf(k) >= 0) return; veri[k] = kopya(bellek[k]); });
      YALNIZ_CIHAZ.forEach(function (k) { delete veri[k]; });
      var cikti = { uygulama: 'kahyon-cm', surum: CM.SURUM, tarih: new Date().toISOString(), veri: veri };
      if (haric.length) cikti.haric = haric.slice();
      var pa = V.kisi.aktif(); if (pa && ogr) cikti.profilAd = pa.ad;     // yedek PROFİL BAŞINA; adı yalnız bilgi içindir (geri yüklemede uyarı)
      return cikti;
    },

    /* Doğrular; hata varsa Türkçe iletili Error fırlatır (Promise reddi). Döner: {yazilan:[ad], atlanan:[ad]} */
    dogrula: function (nesne) {
      if (!nesneMi(nesne) || nesne.uygulama !== 'kahyon-cm' || !nesneMi(nesne.veri)) {
        throw new Error('Bu dosya Masadayım yedeği değil.');
      }
      var yazilan = [], atlanan = [];
      Object.keys(nesne.veri).forEach(function (k) {
        var v = nesne.veri[k], uygun = adUygun(k) && YALNIZ_CIHAZ.indexOf(k) < 0 && v !== null && typeof v === 'object';
        if (uygun && NESNE.indexOf(k) >= 0 && !nesneMi(v)) uygun = false;
        if (uygun && DIZI.indexOf(k) >= 0 && !Array.isArray(v)) uygun = false;
        (uygun ? yazilan : atlanan).push(k);
      });
      if (!yazilan.length) throw new Error('Yedek dosyasında okunabilir kayıt yok.');
      return { yazilan: yazilan, atlanan: atlanan, tarih: typeof nesne.tarih === 'string' ? nesne.tarih : null };
    },
    /* "Yedeğimi denetle": HİÇBİR ŞEY yazmaz (ne kayıt, ne ayar, ne "son yedek"). Metni okur, tek cümle döner: {tamam, cumle}. Hiçbir durumda fırlatmaz. */
    yedekDenetle: function (metin, bayt) {
      var no = function (c) { return { tamam: false, cumle: c }; };
      try {
        if (typeof bayt === 'number' && bayt > 25 * 1024 * 1024) return no('Bu dosya çok büyük; bir yedek dosyası olamaz.');
        var s = typeof metin === 'string' ? metin.replace(/^\uFEFF/, '') : '';
        if (!s.trim()) return no('Bu dosya boş.');
        var n;
        try { n = JSON.parse(s); } catch (e) { return no('Bu dosya bozuk ya da bir yedek dosyası değil.'); }
        if (!nesneMi(n)) return no('Bu dosya Masadayım yedeği değil.');
        if (n.uygulama !== 'kahyon-cm') return no(typeof n.uygulama === 'string' && n.uygulama ? 'Bu dosya başka bir uygulamanın yedeği.' : 'Bu dosya Masadayım yedeği değil.');
        if (!nesneMi(n.veri)) return no('Yedek dosyasının içi okunamıyor.');
        var adlar = Object.keys(n.veri), ogr = adlar.filter(function (k) { return !V.baskasininMi(k); });
        if (!ogr.length) return no(adlar.length ? 'Bu dosya veli ya da öğretmen yedeği; kendi ekranından yüklenir.' : 'Dosyada okunabilir kayıt yok.');
        var d; try { d = V.dogrula(n); } catch (e) { return no('Dosyada okunabilir kayıt yok.'); }
        var say = function (x) { return Array.isArray(x) ? x.length : 0; }, v = n.veri, p = [];
        var g = nesneMi(v.gunler) ? Object.keys(v.gunler).length : 0;
        if (g) p.push(g + '\u00a0gün'); if (say(v.testler)) p.push(say(v.testler) + '\u00a0test'); if (say(v.denemeler)) p.push(say(v.denemeler) + '\u00a0deneme');
        if (say(v.notlar)) p.push(say(v.notlar) + '\u00a0not'); if (say(v.mektuplar)) p.push(say(v.mektuplar) + ' mektup');
        var haric = Array.isArray(n.haric) && n.haric.indexOf('mektuplar') >= 0;
        // Sürüm sonunda harf eki olabilir (cm-…-239b); sıralama yalnız sayıyla yapılır.
        var m = /^cm-(\d{4})\.(\d{2})\.(\d{2})-(\d+)[a-z]?$/.exec(String(n.surum || '')), simdi = /^cm-(\d{4})\.(\d{2})\.(\d{2})-(\d+)[a-z]?$/.exec(String(CM.SURUM || ''));
        var sk = function (r) { return r ? +r[1] * 1e9 + +r[2] * 1e7 + +r[3] * 1e5 + +r[4] : 0; };
        if (m && simdi && sk(m) > sk(simdi)) return no('Bu yedek masanın daha yeni bir sürümünden; masayı güncelleyince yüklenir.');
        var eski = !m || (simdi && sk(simdi) - sk(m) > 3e7), yas = '';
        var t = Date.parse(d.tarih || '');
        if (t && t <= Date.now() + 864e5) { var gun = Math.max(0, Math.floor((Date.now() - t) / 864e5)); yas = gun === 0 ? 'bugün alınmış' : gun === 1 ? 'dün alınmış' : gun + '\u00a0gün önce alınmış'; }
        return { tamam: true, cumle: 'Dosya sağlam' + (eski ? ' ve eski bir sürümden' : '') + ': ' + (p.length ? p.join(', ') : ogr.length + '\u00a0kayıt bölümü') + (haric ? '; mektuplar dosyada yok' : '') + (yas ? '; ' + yas : '') + '.' };
      } catch (e) { return no('Bu dosya okunamadı.'); }
    },
    /* secenek.ustune: yedek kayıtların YERİNE geçer · secenek.birlesik: nesne, şimdiki kayıtlarla çoktan birleştirilmiştir; öbür sekmenin bu arada eklediği de kalır. */
    iceAktar: function (nesne, secenek) {
      var s;
      try { s = V.dogrula(nesne); } catch (e) { return Promise.reject(e); }
      var ustune = !secenek || secenek.ustune !== false, islemler = [];
      var ogr = secenek && secenek.kapsam === 'ogrenci';
      if (ogr) {
        s.yazilan = s.yazilan.filter(function (k) { if (V.baskasininMi(k)) { s.atlanan.push(k); return false; } return true; });
        if (!s.yazilan.length) return Promise.reject(new Error('Bu dosyada öğrenci kaydı yok. Veli ya da öğretmen yedeği kendi ekranından yüklenir.'));
      }
      var once = Object.assign({}, bellek);
      if (ustune) V.adlar().forEach(function (k) { if (ogr && V.baskasininMi(k)) return; if (s.yazilan.indexOf(k) < 0 && KORU.indexOf(k) < 0) { bellegeKoy(k, undefined); islemler.push([k, undefined]); } });
      s.yazilan = s.yazilan.filter(function (k) {
        if (!ustune && k in bellek) { s.atlanan.push(k); return false; }
        bellegeKoy(k, kopya(nesne.veri[k])); islemler.push([k, bellek[k]]); return true;
      });
      ayarYansit();
      return (!ustune || secenek && secenek.birlesik ? birlikteYaz(islemler.map(function (i) { return i[0]; })).then(function (x) { if (!x.tamam && !x.kapali) hata(x.neden); return x.tamam; }) : yaz(islemler)).then(function (tamam) {
        if (!tamam && db) {
          /* Yalnız yedeğin getirdiği geri alınır; tam bu arada burada ya da öbür sekmede yapılan değişiklik kalır. */
          islemler.forEach(function (i) { var k = i[0], v = kopya(ucYonlu(k, i[1] === undefined ? undefined : nesne.veri[k], bellek[k], once[k])); bellegeKoy(k, yerlestir(once[k], v)); if (!esit(bellek[k], taban[k])) esle(k); });
          ayarYansit(); haber('*', {});
          throw new Error('Yedek kaydedilemedi: cihazda yer kalmadı. Kayıtların değişmedi; yedek dosyanı silme.');
        }
        yayinla({ tur: 'yukle' });
        haber('*', {});
        return s;
      });
    },

    /* ---------- cihazlar arası eşitleme için küçük, güvenli kapı (js/cekirdek/esitle.js) ----------
       koleksiyonlar: kayıtlı koleksiyon adları (NESNE = ad→değer nesnesi, DIZI = kayıt listesi).
       esitleDbAd: bu profilin eşitleme durumu için IndexedDB adı (sır orada durur; yedek dosyasına ve ana kayda girmez).
       esitleUygula({ad: değer|undefined}, ayniMi?): birleştirilmiş koleksiyonları yazar. Değişiklik günlüğüne YAZMAZ (eşitleme kendi değişikliğini yeniden göndermesin),
       başka sekmeleri depodan yeniden okutur, dinleyicilere haber('*', {esitle:true}) verir. veli_* / ogr_* ve geçersiz adlara dokunmaz. ayniMi(ad, değer) verilirse yazmadan önce depodaki ve bellekteki hâl denetlenir (esitleKarsilastirYaz). Promise<bool | 'yaris'> */
    koleksiyonlar: { nesne: NESNE.slice(), dizi: DIZI.slice() },
    esitleDbAd: function () { return profilAdlari(aktifId).esitle; },
    /* Haftalık plan blokları TEK okuma yolu (20.12): bir günün bu hafta SAYILAN blokları. "Yalnız bu hafta" bloklarında (hafta alanı: Pazartesi ISO)
       haftası geçmiş ya da gelmemiş blok sayılmaz, ama KAYIT silinmez. secenek: 'sabit' (yalnız hafta alanı olmayan şablon blokları) · 'hafta' (yalnız bu haftanın ek blokları) · yok = ikisi. */
    /* Bu cihazdaki kendi ses/video dosyalarının özeti (cantadosya.js'in ayrı veritabanı; modülü yüklemeden okunur, veritabanı yoksa oluşturmaz). id yoksa açık profil. → Promise<{n, boyut}> */
    dosyaOzet: function (id) {
      var bos = { n: 0, boyut: 0 }, ad = profilAdlari(id === undefined ? aktifId : id).dosya;
      return new Promise(function (coz) {
        try {
          if (!window.indexedDB || !window.indexedDB.databases) return coz(bos);
          window.indexedDB.databases().then(function (L) {
            if (!(L || []).some(function (x) { return x && x.name === ad; })) return coz(bos);
            var ist = window.indexedDB.open(ad);
            ist.onerror = ist.onblocked = function () { coz(bos); };
            ist.onsuccess = function () {
              var d = ist.result;
              if (!d.objectStoreNames.contains('meta')) { d.close(); return coz(bos); }
              var g = d.transaction('meta').objectStore('meta').getAll();
              g.onsuccess = function () { var L2 = (g.result || []).filter(function (m) { return m && !m.silinme; }); d.close(); coz({ n: L2.length, boyut: L2.reduce(function (a, m) { return a + (m.boyut > 0 ? m.boyut : 0); }, 0) }); };
              g.onerror = function () { d.close(); coz(bos); };
            };
          }, function () { coz(bos); });
        } catch (e) { coz(bos); }
      });
    },
    planBloklari: function (gunNo, secenek, hb) {
      var p = V.al('plan'), L = p && typeof p === 'object' && Array.isArray(p[gunNo]) ? p[gunNo] : [], T = window.CM && window.CM.ui && window.CM.ui.tarih;
      hb = hb || (T ? T.haftaBasi(T.bugun()) : null);
      return L.filter(function (b) {
        if (!b || !(b.dk > 0)) return false;
        if (!b.hafta) return secenek !== 'hafta';
        return secenek !== 'sabit' && b.hafta === hb;
      });
    },
    dosyaDbAd: function () { return profilAdlari(aktifId).dosya; },   // "Kendi dosyaların": profil başına ayrı veritabanı (başka profil göremez)
    /* on ('veli_' | 'ogr_'): yalnız o rolün kayıtları yazılır (esitlerol.js); verilmezse yalnız öğrencinin kayıtları. Biri öbürünün kaydına yazamaz. */
    esitleUygula: function (parcalar, ayniMi, on) {
      var islemler = [], adlar = Object.keys(parcalar || {}).filter(function (k) { return /^[a-zA-Z][A-Za-z0-9_]{0,40}$/.test(k) && (on === 'veli_' || on === 'ogr_' ? k.indexOf(on) === 0 : !V.baskasininMi(k)); });
      if (ayniMi && db && adlar.length) return esitleKarsilastirYaz(adlar, parcalar, ayniMi, !!on);
      adlar.forEach(function (k) {
        var v = parcalar[k];
        if (v === undefined) { if (k in bellek) { bellegeKoy(k, undefined); islemler.push([k, undefined]); } }
        else if (v !== null && typeof v === 'object') { bellegeKoy(k, kopya(v)); islemler.push([k, bellek[k]]); }
      });
      if (!islemler.length) return Promise.resolve(true);
      return yaz(islemler).then(function (t) { if (t) yayinla({ tur: 'yukle' }); esitleHaber(adlar, !!on); return t; });
    },

    /* İki sekmenin ve (veli, öğretmen kayıtlarında) iki cihazın ortak üç yönlü birleşme kuralı: (ad, son ortak hâl, bu yan, öbür yan) → birleşik hâl. Hiçbir şey yazmaz. */
    ucYonlu: ucYonlu,

    /* Şu ana kadar istenen bütün yazmalar bitti ve hiçbiri başarısız olmadı mı? (aynı depodaki okuma, önceki yazmalar bitmeden başlamaz) → Promise<bool>
       Eşitleme "ortak hâl"i ancak bu cihazın diski ekrandakiyle aynıyken ilerletir (esitle.js · ortakHal). */
    yazildiMi: function () { return birOku(IC).then(function () { return V.kalici !== false && !V.yazilamadi; }, function () { return false; }); },

    /* Yalnız öğrenci kayıtlarını siler; veli_* ve ogr_* koleksiyonları yerinde kalır. */
    panoAd: panoAd, panoEngelSil: panoEngelSil,
    ogrenciSil: function () {
      var silinen = [];
      function onun(k) { return !(V.baskasininMi(k) || k === IC || k === TASI); }
      Object.keys(bellek).forEach(function (k) { if (!onun(k)) return; bellegeKoy(k, undefined); silinen.push(k); });
      var bekleyenSil = baskaProfil() ? null : tasiDepo(function (L) { return L.length ? tasiRol(L) || [] : L; });
      V.degisiklikGunlugu = [];
      if (!aktifId || aktifId === TEMEL_ID) eskiSil();      // ilk demonun günleri ilk profilindir; başka profilde silmek onlara dokunmaz
      hizliOgrenciSil(HIZLI);
      var panoSil = panoYerelSil();
      if (aktifId) V.kisi.bioSil(aktifId);                  // "Tüm verimi sil": parmak izi / yüz kaydı da silinir (şifre ve profil adı kalır)
      if (aktifId) resimKaldir(aktifId);                    // profil resmi de silinir
      if (!kayitOku().liste.some(function (x) { return x.id !== (aktifId || TEMEL_ID); })) { try { window.localStorage.removeItem('cm2_cihaz_kimlik'); } catch (e) { /* yok say */ } }   // cihazlar listesindeki rastgele kimlik
      temaUygula();
      if (V.foto) V.foto.hepsiniSil();
      var dsil = dosyaDbSil(profilAdlari(aktifId).dosya);
      /* İç kaydın veli ve öğretmene ait kısmı bellekten değil aynı işlemde depodan okunur, yerinde kalır; öbür sekmenin yeni açtığı koleksiyon da silinir. */
      if (!db) bellegeKoy(IC, icBaskasinin(bellek[IC]) || undefined);
      var sil = yaz(silinen.map(function (k) { return [k, undefined]; }), function (depo, y) {
        var q = depo.get(IC), hep = depo.getAllKeys ? depo.getAllKeys() : null;
        q.onsuccess = function () { tabanAl(IC); uzlas(IC, q.result); var kal = icBaskasinin(bellek[IC]) || undefined; bellegeKoy(IC, kal); y[IC] = goruntu(taban[IC], kal); if (kal) depo.put(kal, IC); else depo.delete(IC); };
        if (hep) hep.onsuccess = function () { (hep.result || []).forEach(function (k) { k = String(k); if (!onun(k) || k in y) return; tabanAl(k); uzlas(k, undefined); y[k] = undefined; depo.delete(k); }); };
      });
      return Promise.all([sil, dsil, bekleyenSil, panoSil]).then(function (r) { var t = r[0]; yayinla({ tur: 'yukle' }); haber('*', { sil: true }); return t; });
    },

    hepsiniSil: function () {
      var adlar = Object.keys(bellek); adlar.forEach(function (k) { bellegeKoy(k, undefined); }); V.degisiklikGunlugu = [];
      if (!aktifId || aktifId === TEMEL_ID) eskiSil();
      try { window.localStorage.removeItem(HIZLI); } catch (e) { /* yok say */ }
      var panoSil = panoYerelSil();
      temaUygula();
      var is = !db ? Promise.resolve(true) : yaz(adlar.map(function (k) { return [k, undefined]; }), function (depo) { depo.clear(); });
      if (V.foto) V.foto.hepsiniSil();
      var dsil = dosyaDbSil(profilAdlari(aktifId).dosya);
      return Promise.all([is, dsil, panoSil]).then(function (r) { var t = r[0]; yayinla({ tur: 'sil' }); haber('*', { sil: true }); return t; });
    },

    kimlik: function () {
      var a = new Uint8Array(8), s = '', i;
      (window.crypto || window.msCrypto).getRandomValues(a);
      for (i = 0; i < a.length; i++) s += ('0' + a[i].toString(36)).slice(-2);
      return s.slice(0, 12);
    },

    /* İç kayıt (yedeğe girmez): son yedek tarihi gibi cihaza özgü bilgiler. */
    ic: function (k, v) {
      tabanAl(IC);
      var o = nesneMi(bellek[IC]) ? bellek[IC] : {};
      if (arguments.length < 2) return o[k];
      if (v === undefined) delete o[k]; else o[k] = v;
      bellek[IC] = o; esle(IC, k);
      return v;
    },

    /* Depolama kalıcılığı: Promise<true|false|null> */
    kaliciDurum: function () {
      try {
        if (navigator.storage && navigator.storage.persisted) return navigator.storage.persisted().then(function (v) { V.kaliciIzin = !!v; return !!v; }, function () { return null; });
      } catch (e) { /* yok say */ }
      return Promise.resolve(null);
    },
    kaliciIste: function () {
      try {
        if (navigator.storage && navigator.storage.persist) return navigator.storage.persist().then(function (v) { V.kaliciIzin = !!v; return !!v; }, function () { return null; });
      } catch (e) { /* yok say */ }
      return Promise.resolve(null);
    }
  };

  /* Sekme öne gelince (ya da geri tuşuyla bellekten dönünce) kayıtlar depodan tazelenir: donmuş sekmenin kaçırdığı haber, kanalı olmayan tarayıcı. Kanal yoksa pencereye her dönüşte de. */
  function oneGeldi() { V.tazele().catch(function () { /* okunamadı: eldeki bellek kalır */ }); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) oneGeldi(); });
  if (window.addEventListener) {
    window.addEventListener('pageshow', function (e) { if (e && e.persisted) oneGeldi(); });
    window.addEventListener('focus', function () { if (!kanal) oneGeldi(); });
  }

  /* ---------- profil API'si: CM.veri.kisi (öğrencinin sınav "profil" koleksiyonuyla karışmasın diye "kisi") ---------- */
  function adGecerli(ad, haricId) {
    ad = String(ad == null ? '' : ad).replace(/\s+/g, ' ').trim();
    if (!ad) return { hata: 'Bir ad yaz.' };
    if (ad.length > 20) return { hata: 'Ad en çok 20 harf olabilir.' };
    var kucuk = ad.toLocaleLowerCase('tr');
    if (kayitOku().liste.some(function (p) { return p.id !== haricId && p.ad.toLocaleLowerCase('tr') === kucuk; })) return { hata: 'Bu adda bir profil zaten var.' };
    return { ad: ad };
  }
  /* "Geri al" (veli, öğretmen): once → sonra farkı (yedeğin getirdiği) simdi'den çıkarılır; sonradan yapılan değişiklik kalır. Çakışmada şimdiki kazanır. */
  V.farkiCikar = function fark(simdi, sonra, once) {
    function ayni(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
    function anahtar(x) { return nesneMi(x) ? x.id || (x.zaman ? null : x.kimlik) || x.hb || x.baslik || null : null; }      // {kimlik, tarih, zaman}: kimlik çocuğun, satırın değil
    var J = JSON.stringify;
    if (ayni(simdi, sonra)) return once;
    if (ayni(once, sonra)) return simdi;
    if (Array.isArray(simdi) && Array.isArray(sonra) && simdi.concat(sonra).every(anahtar)) {
      var S = {}, O = {}; sonra.forEach(function (x) { S['_' + anahtar(x)] = x; }); (Array.isArray(once) ? once : []).forEach(function (x) { O['_' + anahtar(x)] = x; });
      /* Birleşirken kimliği yenilenen kart (K1 → K2, eski: [K1]) aynı karttır: çıkarılmaz, önceki hâline döner. */
      var eskisi = function (s) { return (Array.isArray(s.eski) ? s.eski : []).filter(function (e) { return ('_' + e) in O && !(('_' + e) in S); })[0]; }, donen = {};
      var c2 = simdi.map(function (x) {
        var k = '_' + anahtar(x), e; if (!S[k]) return x;
        if (O[k]) return fark(x, S[k], O[k]);
        e = eskisi(S[k]); if (e !== undefined) { donen['_' + e] = 1; return fark(x, S[k], O['_' + e]); }
        return ayni(x, S[k]) ? undefined : x;
      }).filter(function (x) { return x !== undefined; });
      /* Önceden var olup ne birleşimde ne şimdide olan satır kaybolmasın. */
      Object.keys(O).forEach(function (k) { if (!(k in S) && !donen[k] && !sonra.some(function (s) { return '_' + eskisi(s) === k; }) && !c2.some(function (x) { return '_' + anahtar(x) === k; })) c2.push(O[k]); });
      return c2;
    }
    /* Haftanın özeti ve sayı dizileri bölünmez: sonradan yenisi geldiyse o durur (alan alan karışırsa yedi günlük dizi bozuluyordu). */
    if ((nesneMi(simdi) && simdi.tip === 'ozet') || (Array.isArray(simdi) && Array.isArray(sonra) && simdi.concat(sonra).some(function (x) { return typeof x === 'number' || Array.isArray(x); }))) return simdi;
    if (Array.isArray(simdi) && Array.isArray(sonra)) {
      var o = (Array.isArray(once) ? once : []).map(function (x) { return J(x); }), g = sonra.map(function (x) { return J(x); });
      return simdi.filter(function (x) { return g.indexOf(J(x)) < 0 || o.indexOf(J(x)) >= 0; });
    }
    if (nesneMi(simdi) && nesneMi(sonra)) {
      if (!nesneMi(once)) once = {};
      var c = {}; Object.keys(simdi).forEach(function (k) { var v = k in sonra ? fark(simdi[k], sonra[k], once[k]) : simdi[k]; if (v !== undefined) c[k] = v; });
      Object.keys(once).forEach(function (k) { if (!(k in simdi) && !(k in sonra)) c[k] = once[k]; });
      return c;
    }
    return simdi;
  };

  V.acma = ACMA;      // şifresini unutan: açma kodu + 7 gün bekleme
  /* Veli ve öğretmen kayıtları topluca silinmeden ÖNCE cihazın bağı kesilir (esitlerolkart.js): yoksa eşitleme silinenleri geri getirir ya da silme öbür cihazlara gider. → true: bağ yok ya da kesildi · false: silinmez. */
  V.rolBagKes = function (rol) {
    if (CM.rolCihaz) return CM.rolCihaz.birak().then(function (t) { return t === true; }, function () { return false; });
    /* Özellik kapatılmışsa (surum.js · ROL_ESITLE) motor hiç çalışmaz ama eski bağ cihazda durabilir: silmeden önce bağın kendisi silinir, yoksa özellik yeniden açılınca kayıtlar geri gelirdi. */
    if (CM.ROL_ESITLE === false) return new Promise(function (coz) {
      var ad = 'kahyon-cm-esitle-rol-' + rol, i;
      function bitti() { try { window.localStorage.removeItem('cm2_esitle_acik_' + ad); } catch (e) { /* yok say */ } coz(true); }
      if (!window.indexedDB) { bitti(); return; }
      try { i = window.indexedDB.deleteDatabase(ad); i.onsuccess = bitti; i.onerror = function () { coz(false); }; setTimeout(function () { coz(false); }, 5000); } catch (e) { coz(false); }
    });
    var bagli = false;      // kart betiği yüklenemediyse: bağ duruyorsa silinmez
    try { bagli = window.localStorage.getItem('cm2_esitle_acik_kahyon-cm-esitle-rol-' + rol) === '1'; } catch (e) { bagli = false; }
    return Promise.resolve(!bagli);
  };
  V.kisi = {
    TEMEL_ID: TEMEL_ID,
    /* Profil kaydı var mı (birden çok kişi düzeni)? false → eski tek kullanıcı düzeni, hiçbir şey değişmemiş. */
    var: function () { return kayitOku().liste.length > 0; },
    bekliyor: function () { return !!secimCoz; },
    aktif: function () {
      if (!aktifId) return null;
      var p = kayitOku().liste.filter(function (x) { return x.id === aktifId; })[0];
      return p ? { id: p.id, ad: p.ad, kilitli: !!p.kilit, temel: p.id === TEMEL_ID, bio: !!p.bio } : null;
    },
    /* Kilit özeti, parmak izi / yüz kaydı (yalnız var/yok) ve DB adları dışarı verilmez. */
    liste: function () {
      var k = kayitOku();
      return k.liste.map(function (p) { return { id: p.id, ad: p.ad, kilitli: !!p.kilit, aktif: p.id === aktifId, son: p.id === k.son, temel: p.id === TEMEL_ID, olusma: p.olusma, bio: !!p.bio }; });
    },
    adGecerli: adGecerli,
    /* Kayıt yokken ilk kez profil eklenirken: şu anki (eski) kayıtlar "p1" olarak adlandırılır; DB'ye dokunulmaz. ilkAd = ilk profilin adı. */
    ekle: function (ad, ilkAd) {
      var k = kayitOku(), g = adGecerli(ad), bugun = new Date().toISOString().slice(0, 10), id, ilkKez = !k.liste.length;
      if (g.hata) return { hata: g.hata };
      if (SABIT_TEMEL) return { hata: 'Bu sayfadan profil eklenemez.' };
      if (!k.liste.length) {
        var g1 = adGecerli(ilkAd);
        if (g1.hata) return { hata: 'İlk profilin adı: ' + g1.hata };
        if (g1.ad.toLocaleLowerCase('tr') === g.ad.toLocaleLowerCase('tr')) return { hata: 'İki profilin adı farklı olmalı.' };
        k.liste.push({ id: TEMEL_ID, ad: g1.ad, kilit: null, olusma: bugun }); acmaUnut(TEMEL_ID);
        if (!aktifId) { aktifId = TEMEL_ID; }
        k.son = TEMEL_ID;
      }
      do { id = 'p' + rastgeleTuz().slice(0, 8); } while (k.liste.some(function (p) { return p.id === id; }));
      k.liste.push({ id: id, ad: g.ad, kilit: null, olusma: bugun });
      if (!kayitYaz(k)) return { hata: 'Bu tarayıcı profil bilgisini saklayamıyor (gizli sekme olabilir).' };
      if (aktifId) oturumYaz(aktifId, true);         // şu an açık olan profil açık kalır; kapıda (açık profil yokken) hiçbir profil şifresiz açılmış sayılmaz (13.12)
      return { id: id, ilkKez: ilkKez };
    },
    adDegistir: function (id, ad) {
      var k = kayitOku(), g = adGecerli(ad, id), p = k.liste.filter(function (x) { return x.id === id; })[0];
      if (!p) return { hata: 'Profil bulunamadı.' };
      if (g.hata) return { hata: g.hata };
      p.ad = g.ad; if (!kayitYaz(k)) return { hata: 'Kaydedilemedi.' };
      return { tamam: true };
    },
    pinGecerli: function (pin) { return /^\d{4}$/.test(String(pin)); },
    /* Kolay tahmin edilen şifreler: aynı dört rakam, ardışık (artan/azalan), yinelenen çift (1212). Promise değil, doğrudan bool. */
    pinBasit: function (pin) {
      var s = String(pin), i, art = true, azal = true;
      if (!/^\d{4}$/.test(s)) return false;
      if (/^(\d)\1{3}$/.test(s)) return true;
      if (/^(\d\d)\1$/.test(s)) return true;
      for (i = 1; i < 4; i++) { if (+s[i] !== +s[i - 1] + 1) art = false; if (+s[i] !== +s[i - 1] - 1) azal = false; }
      return art || azal;
    },
    /* Kalan bekleme saniyesi (0: beklemesi yok) */
    bekleme: function (id) { var t = pinHatalari()[id], su = Date.now(); return t && t.bit && t.bit > su ? Math.ceil((t.bit - su) / 1000) : 0; },
    /* Promise<{tamam:true}|{tamam:false, bekle:saniye}|{tamam:false, hata}> ; 5 yanlıştan sonra 30 sn, sonra her 5 yanlışta iki katı (60, 120 … en çok 1 saat) */
    pinDene: function (id, pin) {
      var k = kayitOku(), p = k.liste.filter(function (x) { return x.id === id; })[0], h = pinHatalari(), t = h[id] || { n: 0, bit: 0, k: 0 }, su = Date.now();
      if (!p) return Promise.resolve({ tamam: false, hata: 'Profil bulunamadı.' });
      if (!p.kilit) return Promise.resolve({ tamam: true, sifresiz: true });
      if (t.bit && t.bit > su) return Promise.resolve({ tamam: false, bekle: Math.ceil((t.bit - su) / 1000) });
      return pinOzet(p.kilit.tuz, String(pin), p.kilit.y).then(function (o) {
        if (!o) return { tamam: false, hata: 'Bu tarayıcı şifreyi doğrulayamıyor.' };
        if (sabitEsit(o.ozet, p.kilit.ozet)) {
          delete h[id]; pinHataYaz(h); acmaIptal(id);
          bioHataYaz(id, 0); delete bioBellekHata[id];       // doğru şifre: parmak izi / yüz yeniden denenebilir
          if (p.kilit.y !== 'p600' && String(pin).length === 4) {     // eski özet: doğru şifre girildi → sessizce PBKDF2'ye yükselt
            var tz = rastgeleTuz(), pn = String(pin);
            return pinOzet(tz, pn, 'yeni').then(function (n) { if (n && n.y === 'p600') { var k2 = kayitOku(), p2 = k2.liste.filter(function (x) { return x.id === id; })[0]; if (p2 && p2.kilit && p2.kilit.ozet === p.kilit.ozet) { p2.kilit = { tuz: tz, ozet: n.ozet, y: 'p600' }; kayitYaz(k2); } } return { tamam: true }; });
          }
          return { tamam: true };
        }
        t.n = (t.n || 0) + 1; var bekle = 0;
        if (t.n >= 5) { bekle = Math.min(3600, 30 * Math.pow(2, t.k || 0)); t.k = (t.k || 0) + 1; t.bit = Date.now() + bekle * 1000; t.n = 0; }
        h[id] = t; pinHataYaz(h);
        return { tamam: false, bekle: bekle };
      });
    },
    /* Genel 4 haneli kilit (öğretmen ekranı, 18.12): profil şifresiyle AYNI kurallar (4 rakam, kolay şifre reddi, PBKDF2 özeti, aynı deneme sınırı),
       ama profil listesinden bağımsız 'cm2_ogr_kilit' anahtarında; yedeğe, eşitlemeye ve taşımaya girmez. Ekranı örter; kayıtları şifrelemez.
       var() · bekleme() → sn · koy(pin) · dene(pin) → {tamam}|{tamam:false, bekle}|{tamam:false, hata} · kaldir() */
    ozelKilit: ozelKilitYap('cm2_ogr_kilit', '_ogr'),
    veliKilit: ozelKilitYap('cm2_veli_kilit', '_veli'),   // 19.12: veli sayfasının kendi kilidi (aynı kurallar, ayrı anahtar)
    /* Şifre koy ya da değiştir. Kolay şifreler reddedilir. */
    kilitKoy: function (id, pin) {
      var k = kayitOku(), p = k.liste.filter(function (x) { return x.id === id; })[0];
      if (!p || !V.kisi.pinGecerli(pin)) return Promise.resolve({ hata: 'Şifre tam 4 rakam olmalı.' });
      if (V.kisi.pinBasit(pin)) return Promise.resolve({ hata: 'Bu şifre kolay tahmin edilir; başka bir şifre seç.' });
      var tuz = rastgeleTuz();
      return pinOzet(tuz, String(pin), 'yeni').then(function (o) {
        if (!o) return { hata: 'Bu tarayıcı şifreyi kaydedemiyor.' };
        /* Liste özetten SONRA yeniden okunur: o arada başka sekme ya da ikinci kayıt yazdıysa ezilmez. */
        k = kayitOku(); p = k.liste.filter(function (x) { return x.id === id; })[0];
        if (!p) return { hata: 'Profil bulunamadı.' };
        p.kilit = { tuz: tuz, ozet: o.ozet, y: o.y };
        var h = pinHatalari(); delete h[id]; pinHataYaz(h);
        return kayitYaz(k) ? { tamam: true } : { hata: 'Kaydedilemedi.' };
      });
    },
    /* YENİ CİHAZA VERME (1.1). kilitVer: açık profilin adı ve şifre özeti; yalnız uçtan uca kilitli, tek kullanımlık geçici kasayla gider (esitle.js · eslesVer), başka yere verilmez.
       Yeni cihaz aynı 4 haneli şifreyle açılır: ad ve şifre orada yeniden sorulmaz. → {ad, kilit} | null (şifresiz ya da eski özetli profil) */
    kilitVer: function () {
      var p = aktifId ? kayitOku().liste.filter(function (x) { return x.id === aktifId; })[0] : null, k = p && p.kilit;
      return k && k.y === 'p600' ? { ad: p.ad, kilit: { tuz: k.tuz, ozet: k.ozet, y: k.y } } : null;
    },
    /* kilitAl: yalnız hiç profil yokken; şu anki kayıtlar "p1" olur (temelKoru ile aynı kalıp, kayıt taşınmaz) ve gelen özet onun kilidi olur. Bu oturum açık kalır. → {tamam, id} | {hata} */
    kilitAl: function (ad, kilit) {
      var k = kayitOku(), g;
      if (SABIT_TEMEL || k.liste.length) return { hata: 'Bu cihazda zaten bir profil var.' };
      if (!nesneMi(kilit) || kilit.y !== 'p600' || !/^[0-9a-f]{16,64}$/.test(String(kilit.tuz)) || !/^[0-9a-f]{64}$/.test(String(kilit.ozet))) return { hata: 'Şifre bilgisi gelmedi.' };
      g = adGecerli(String(ad || '').replace(/\s+/g, ' ').trim().slice(0, 20)); if (g.hata) g = { ad: 'Masam' };
      k.liste.push({ id: TEMEL_ID, ad: g.ad, kilit: { tuz: kilit.tuz, ozet: kilit.ozet, y: 'p600' }, olusma: new Date().toISOString().slice(0, 10) });
      k.son = TEMEL_ID; acmaUnut(TEMEL_ID);
      if (!kayitYaz(k)) return { hata: 'Bu tarayıcı profil bilgisini saklayamıyor (gizli sekme olabilir).' };
      if (!aktifId) aktifId = TEMEL_ID;
      oturumYaz(TEMEL_ID, true);
      return { tamam: true, id: TEMEL_ID };
    },
    /* Profilsiz (tek kişilik) masayı şifreyle korur; eşitleme gibi hassas işlemler yalnız şifreli profilde yapılır.
       Kayıt TAŞINMAZ: ekle()'deki ilk profil kalıbıyla şu anki kayıtlar "p1" (temel) profil olarak listeye yazılır, ardından
       şifresi kilitKoy ile kaydedilir (aynı kurallar: 4 rakam, kolay şifre reddi, PBKDF2). DB adı değişmez; hiçbir şey kopyalanmaz ya da silinmez.
       Liste zaten varsa ve açık profil şifresizse (eski tek profil) yalnız adı ve şifresi yazılır.
       Şifre kaydedilemezse profil listesi eski hâline döner (yarım, şifresiz profil kalmaz). Bu oturum açık kalır; sonraki açılışta kapı şifre sorar.
       Promise<{tamam:true, id}|{hata}> */
    temelKoru: function (ad, pin) {
      if (SABIT_TEMEL) return Promise.resolve({ hata: 'Bu sayfadan profil eklenemez.' });
      var k = kayitOku(), eskiHam = null, id, g, a;
      if (!V.kisi.pinGecerli(pin)) return Promise.resolve({ hata: 'Şifre tam 4 rakam olmalı.' });
      if (V.kisi.pinBasit(pin)) return Promise.resolve({ hata: 'Bu şifre kolay tahmin edilir; başka bir şifre seç.' });
      try { eskiHam = window.localStorage.getItem(P_KAYIT); } catch (e) { /* yok say */ }
      if (!k.liste.length) {
        g = adGecerli(ad); if (g.hata) return Promise.resolve({ hata: g.hata });
        k.liste.push({ id: TEMEL_ID, ad: g.ad, kilit: null, olusma: new Date().toISOString().slice(0, 10) });
        k.son = TEMEL_ID; id = TEMEL_ID; acmaUnut(TEMEL_ID);
      } else {
        a = V.kisi.aktif();
        if (!a) return Promise.resolve({ hata: 'Önce bir profil aç.' });
        if (a.kilitli) return Promise.resolve({ tamam: true, id: a.id });      // zaten şifreli
        g = adGecerli(ad, a.id); if (g.hata) return Promise.resolve({ hata: g.hata });
        k.liste.forEach(function (p) { if (p.id === a.id) p.ad = g.ad; });
        id = a.id;
      }
      if (!kayitYaz(k)) return Promise.resolve({ hata: 'Bu tarayıcı profil bilgisini saklayamıyor (gizli sekme olabilir).' });
      return V.kisi.kilitKoy(id, pin).then(function (r) {
        if (r.hata) {
          try { if (eskiHam === null) window.localStorage.removeItem(P_KAYIT); else window.localStorage.setItem(P_KAYIT, eskiHam); } catch (e) { /* yok say */ }
          return r;
        }
        if (!aktifId) aktifId = id;                     // DB adları aynı (p1 = kahyon-cm); yalnız açık profil kimliği yazılır
        oturumYaz(id, true);                            // şifre az önce girildi: bu oturum açık kalır
        return { tamam: true, id: id };
      });
    },
    /* ---- Profil resmi (isteğe bağlı; yalnız bu cihazda). resim(id) → {t:'ikon', k} | {t:'foto', v} | null ---- */
    resim: function (id) { var r = resimOku()[id]; return resimGecerli(r) ? (r.t === 'ikon' ? { t: 'ikon', k: r.k } : { t: 'foto', v: r.v }) : null; },
    resimKoy: function (id, r) {
      if (!kayitOku().liste.some(function (x) { return x.id === id; })) return { hata: 'Profil bulunamadı.' };
      if (!resimGecerli(r)) return { hata: 'Bu resim kaydedilemedi.' };
      var o = resimOku(), y = {};
      kayitOku().liste.forEach(function (x) { if (resimGecerli(o[x.id])) y[x.id] = o[x.id]; });      // silinmiş profilin resmi kalmasın
      y[id] = r.t === 'ikon' ? { t: 'ikon', k: r.k } : { t: 'foto', v: r.v };
      return resimYaz(y) ? { tamam: true } : { hata: 'Resim kaydedilemedi (cihazda yer kalmamış olabilir).' };
    },
    resimSil: function (id) { return resimKaldir(id) ? { tamam: true } : { hata: 'Kaydedilemedi.' }; },
    /* ---- Parmak izi / yüzle aç (isteğe bağlı; kayıt yalnız bu cihazda, şifre her zaman yedek) ---- */
    /* kayit = CM.bio.kaydet() çıktısı {id, pk, alg}. Yalnız şifreli profile yazılır (çağıran önce şifreyi sorar). */
    bioKoy: function (id, kayit) {
      var k = kayitOku(), p = k.liste.filter(function (x) { return x.id === id; })[0];
      if (!p || !p.kilit || !bioGecerli(kayit)) return { hata: 'Kaydedilemedi.' };
      p.bio = { id: kayit.id, pk: kayit.pk, alg: kayit.alg };
      bioHataYaz(id, 0); delete bioBellekHata[id];
      return kayitYaz(k) ? { tamam: true } : { hata: 'Kaydedilemedi.' };
    },
    bioSil: function (id) {
      var k = kayitOku(), p = k.liste.filter(function (x) { return x.id === id; })[0];
      if (!p) return { tamam: true };
      delete p.bio;
      return kayitYaz(k) ? { tamam: true } : { hata: 'Kaydedilemedi.' };
    },
    /* Bu oturumda parmak izi / yüz kapandı mı (BIO_SINIR başarısız deneme)? Kapandıysa yalnız şifre. */
    bioKapali: function (id) { return Math.max(+bioHatalari()[id] || 0, bioBellekHata[id] || 0) >= BIO_SINIR; },
    /* Cihaz parmak izi / yüz sorar; yanıt yerelde eksiksiz doğrulanır (CM.bio.iste). Promise<{tamam:true}|{tamam:false, kapali:bool}>.
       Başarısızlık ŞİFRE yanlış sayacını artırmaz; kendi oturum sayacını artırır. tamam:true gelirse çağıran sec(id, true) ile açar. */
    bioDene: function (id) {
      var p = kayitOku().liste.filter(function (x) { return x.id === id; })[0], B = window.CM && window.CM.bio;
      if (!p || !p.kilit || !p.bio || !B || !B.var() || bioSurer) return Promise.resolve({ tamam: false, kapali: V.kisi.bioKapali(id) });
      if (V.kisi.bioKapali(id)) return Promise.resolve({ tamam: false, kapali: true });
      bioSurer = true;
      function son(r) {
        bioSurer = false;
        /* Kayıt bu arada silindiyse ya da değiştiyse yanıt geçersizdir. */
        var p2 = kayitOku().liste.filter(function (x) { return x.id === id; })[0];
        if (r && r.tamam === true && p2 && p2.kilit && p2.bio && p2.bio.id === p.bio.id && p2.bio.pk === p.bio.pk) { bioHataYaz(id, 0); delete bioBellekHata[id]; acmaIptal(id); acmaBio[id] = Date.now(); return { tamam: true }; }
        var n = Math.max(+bioHatalari()[id] || 0, bioBellekHata[id] || 0) + 1;
        bioBellekHata[id] = n; bioHataYaz(id, n);
        return { tamam: false, kapali: n >= BIO_SINIR };
      }
      try { return B.iste(p.bio).then(son, function () { return son(null); }); } catch (e) { return Promise.resolve(son(null)); }
    },
    /* Kapıdan sonra çağrılır (PIN UI tarafında doğrulanmıştır). */
    sec: function (id, pinDogrulandi) {
      var k = kayitOku(), p = k.liste.filter(function (x) { return x.id === id; })[0];
      if (!p || !secimCoz) return false;
      if (!p.kilit || !pinDogrulandi) return false;           // şifresiz profil açılmaz: önce şifre belirlenir
      profilUygula(p.id); oturumYaz(p.id, true); k.son = p.id; kayitYaz(k);
      temaUygula();
      var c = secimCoz; secimCoz = null; c();
      return true;
    },
    /* Başka profile geç: oturum seçimi silinir, sayfa yenilenir, kapı açılır. Kayıtlara dokunulmaz. */
    degistir: function () {
      try { window.sessionStorage.removeItem(P_SEC); window.sessionStorage.removeItem(P_ACIK); } catch (e) { /* yok say */ }
      window.location.reload();
    },
    /* Bu profil dışında telefona bildirim alan profil var mı (abonelik cihaz başınadır). */
    baskaBildirimli: function (id) { id = id || aktifId || TEMEL_ID; return kayitOku().liste.some(function (x) { return x.id !== id && bildirimli(x.id); }); },
    /* Profilin eşitlemesi açık mı: silmeden önce "sunucudaki kilitli kopya kalır" denebilsin. */
    esitliMi: function (id) { try { return window.localStorage.getItem('cm2_esitle_acik_' + profilAdlari(id).esitle) === '1'; } catch (e) { return false; } },
    /* Profili ve KAYITLARINI siler. Açık profil silinmez (önce başka profile geçilir). Promise<{tamam}|{hata}> */
    sil: function (id) {
      var k = kayitOku(), p = k.liste.filter(function (x) { return x.id === id; })[0];
      if (!p) return Promise.resolve({ hata: 'Profil bulunamadı.' });
      if (id === aktifId) return Promise.resolve({ hata: 'Açık profil silinmez; önce başka profile geç.' });
      var a = profilAdlari(id);
      try { window.localStorage.removeItem('cm2_esitle_acik_' + a.esitle); } catch (e) { /* yok say */ }
      try { if ('BroadcastChannel' in window) { var bc = new window.BroadcastChannel(a.kanal); bc.postMessage({ tur: 'profilsil', kimden: '-' }); setTimeout(function () { bc.close(); }, 200); } } catch (e) { /* yok say */ }
      /* Eşitleme durumu (kod, son görülen kayıtlar, yedekler) da profille birlikte silinir; sunucudaki kilitli kasa dokunulmadan kalır (12 ay kullanılmazsa kendiliğinden silinir). */
      var is = (CM.esitle && CM.esitle.eskiBirak ? CM.esitle.eskiBirak(a.esitle) : Promise.resolve()).then(function () {      // yenilenip kapatılamamış eski kod varsa sırrı silinmeden kapatılır
        return Promise.all([id === TEMEL_ID ? temelOgrenciSil() : dbSilBekle(a.db), dbSilBekle(a.foto), dbSilBekle(a.esitle), dbSilBekle(a.dosya)]).then(function (r) { return id === TEMEL_ID && r[0] === false ? r : panoYerelSil(id).then(function () { return r; }); });
      });
      return is.then(function (r) {
        if (id === TEMEL_ID && r[0] === false) return { hata: 'Profilin kayıtları silinemedi (başka bir sekmede açık olabilir). Diğer sekmeleri kapatıp yeniden dene.' };
        var kapat = bildirimli(id) && !V.kisi.baskaBildirimli(id);      // telefon bildirimi cihaz başınadır: başka profil kullanıyorsa açık kalır
        if (id === TEMEL_ID) eskiSil();      // ilk demodan kalan kopya da o profilindir: silinen günler geri gelmez
        hizliOgrenciSil(a.hizli);
        if (CM.zil && CM.zil.izSil) CM.zil.izSil(!kapat);      // silinen masanın öğrenim/puan özeti cihazda kalmaz
        var h = pinHatalari(); delete h[id]; pinHataYaz(h); acmaUnut(id);
        resimKaldir(id);
        k = kayitOku();                                       // liste YENİDEN okunur: yukarıdaki bekleme sürerken açılan profil, değişen şifre ya da silinen profil ezilmesin (22.12)
        k.liste = k.liste.filter(function (x) { return x.id !== id; });
        if (k.son === id) k.son = null;
        if (k.liste.length) kayitYaz(k); else { try { window.localStorage.removeItem(P_KAYIT); } catch (e) { /* yok say */ } }
        return { tamam: true };
      });
    }
  };

  /* ---------- fotoğraf deposu (yalnız bu cihaz) ----------
     Ayrı bir IndexedDB ("kahyon-cm-foto" / "foto"): ana kayıtlarla belleğe yüklenmez, yedek dosyasına girmez, hiçbir yere gönderilmez.
     Değer: sıkıştırılmış JPEG "data:" adresi (metin). Ana veri tabanının sürümüne dokunmaz. */
  var FOTO_DEPO = 'foto', fotoSoz = null;
  function fotoAc() {
    if (fotoSoz) return fotoSoz;
    fotoSoz = new Promise(function (coz) {
      try {
        if (!window.indexedDB) return coz(null);
        var ist = window.indexedDB.open(FOTO_DB, 1);
        ist.onupgradeneeded = function () { if (!ist.result.objectStoreNames.contains(FOTO_DEPO)) ist.result.createObjectStore(FOTO_DEPO); };
        ist.onsuccess = function () { var d = ist.result; d.onversionchange = function () { d.close(); fotoSoz = null; }; coz(d); };
        ist.onerror = ist.onblocked = function () { coz(null); };
      } catch (e) { coz(null); }
    });
    return fotoSoz;
  }
  function fotoIslem(mod, fn) {
    return fotoAc().then(function (d) {
      if (!d) return null;
      return new Promise(function (coz) {
        try {
          var tx = d.transaction(FOTO_DEPO, mod), ist = fn(tx.objectStore(FOTO_DEPO));
          tx.oncomplete = function () { coz(ist ? ist.result : true); };
          tx.onerror = tx.onabort = function () { if (mod === 'readwrite') hata(tx.error); coz(null); };
        } catch (e) { coz(null); }
      });
    });
  }
  V.foto = {
    /* Promise<true|null> (null: saklanamadı, ör. yer kalmadı) */
    koy: function (id, veri) { return fotoIslem('readwrite', function (o) { o.put(veri, id); return null; }); },
    al: function (id) { return fotoIslem('readonly', function (o) { return o.get(id); }).then(function (v) { return typeof v === 'string' ? v : null; }); },
    sil: function (id) { return fotoIslem('readwrite', function (o) { o.delete(id); return null; }); },
    adlar: function () { return fotoIslem('readonly', function (o) { return o.getAllKeys(); }).then(function (l) { return Array.isArray(l) ? l : []; }); },
    hepsiniSil: function () { return fotoIslem('readwrite', function (o) { o.clear(); return null; }); }
  };

  /* Yaş bilgisi hangi yoldan değişirse değişsin (bkz. "yaş kuralı"). Başka sekmenin değişikliğini o sekme işler. */
  V.dinle(function (ad, b) { if ((ad === 'profil' || ad === '*') && !(b && b.dis)) yasDenetle(!!(b && b.esitle)); });

})();
