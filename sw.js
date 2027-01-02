/* Kahyon Çalışma Masası · service worker
   Önbellek adı sürümden gelir (js/cekirdek/surum.js → CM.SURUM). Yeni yayında yalnız surum.js değişir;
   tarayıcı sw.js'i ve importScripts ile gelen surum.js'i her denetimde bayt bayt karşılaştırır.
   Strateji (12.12): önce kayıtlı kopya (bu sürümün önbelleği), yoksa önce ağ (8 sn içinde yanıt yoksa önbellek). veri/*.json arkada yenilenir.
   Yalnız aynı kaynaktan (same-origin) GET istekleri önbelleğe alınır. Yeni sürüm kurulunca kendiliğinden etkinleşir (skipWaiting + clients.claim); sayfa açılışta bir kez sessizce yenilenir (kabuk.js). */
importScripts('js/cekirdek/surum.js');

var ONBELLEK = self.CM.SURUM;
var ON_EK = 'cm-';

/* calisma/ altındaki bütün dosyalar (göreli yol). Yeni dosya eklenince bu listeye de eklenir.
   Listedeki bir dosya bile gelmezse kurulum durur, eski sürüm çalışmaya devam eder (13.12). */
var DOSYALAR = [
  './',
  'veli/',
  'ogretmen/',
  'nasil/',
  'gizlilik/',
  'kullanim/',
  'yenilikler/',
  'manifest.webmanifest',
  'css/acilis.css',
  'css/arkadas.css',
  'css/cantadosya.css',
  'js/cekirdek/stilkoru.js',
  'js/cekirdek/bakim.js',
  'js/cekirdek/bekci.js',
  'css/ekran-gidisat.css',
  'css/ekran-guclu.css',
  'css/ekran-ilan.css',
  'css/ekran-oda.css',
  'css/ekran-paylas.css',
  'css/ekran-pano.css',
  'css/ekran-takip.css',
  'css/karsilama.css',
  'css/kapi.css',
  'css/masa.css',
  'css/mola60.css',
  'css/renk.css',
  'css/nasil.css',
  'css/kilavuz.css',
  'css/ogretmen.css',
  'css/veli.css',
  'fonts/inter-latin.woff2',
  'fonts/inter-latin-ext.woff2',
  'fonts/sourceserif4-latin.woff2',
  'fonts/sourceserif4-latin-ext.woff2',
  'fonts/OFL.txt',
  'js/cekirdek/arayuz.js',
  'js/cekirdek/acilir.js',
  'js/cekirdek/dengele.js',
  'js/cekirdek/belgeoku.js',
  'js/cekirdek/bio.js',
  'js/cekirdek/icerik.js',
  'js/cekirdek/kayitkoru.js',
  'js/cekirdek/ortakrol.js',
  'js/cekirdek/sifreac.js',
  'js/cekirdek/rol.js',
  'js/cekirdek/kur.js',
  'js/cekirdek/karsilama.js',
  'js/cekirdek/karsilamaciz.js',
  'js/cekirdek/kilavuz.js',
  'js/cekirdek/nasil.js',
  'js/cekirdek/ozetciz.js',
  'js/cekirdek/paylasim.js',
  'js/cekirdek/adkural.js',
  'js/cekirdek/destekifade.js',
  'js/cekirdek/destekkart.js',
  'js/cekirdek/profilresim.js',
  'js/cekirdek/qr.js',
  'js/cekirdek/esitle.js',
  'js/cekirdek/esitlerol.js',
  'js/cekirdek/kaydir.js',
  'js/cekirdek/yer.js',
  'js/cekirdek/sayim.js',
  'js/cekirdek/hatabildir.js',
  'js/cekirdek/ayarpaylas.js',
  'js/cekirdek/cihazlar.js',
  'js/cekirdek/pdfresim.js',
  'js/cekirdek/fotopaylas.js',
  'js/disari/jsQR.js',
  'js/cekirdek/rehber.js',
  'js/cekirdek/sahne.js',
  'js/cekirdek/otoguncel.js',
  'js/cekirdek/sinav.js',
  'js/cekirdek/cevapkutusu.js',
  'js/cekirdek/sorun.js',
  'js/cekirdek/yandar.js',
  'js/cekirdek/kutuphane.js',
  'js/cekirdek/surum.js',
  'js/cekirdek/logoanim.js',
  'js/cekirdek/ornekkip.js',
  'js/ogrenci/ornekmasa.js',
  'js/cekirdek/renkerken.js',
  'js/cekirdek/yazitema.js',
  'js/cekirdek/veri.js',
  'js/ogrenci/kabuk.js',
  'js/ogrenci/kilavuz.js',
  'js/ogrenci/kurdavet.js',
  'js/ogrenci/adnotu.js',
  'js/ogrenci/acilis.js',
  'js/ogrenci/soz.js',
  'js/ogrenci/ilkgun.js',
  'js/ogrenci/bugun.js',
  'js/ogrenci/plan.js',
  'js/ogrenci/konu.js',
  'js/ogrenci/fsrs.js',
  'js/ogrenci/tekrar.js',
  'js/ogrenci/test.js',
  'js/ogrenci/yanlis.js',
  'js/ogrenci/disders.js',
  'js/ogrenci/dersprogrami.js',
  'js/ogrenci/kaynak.js',
  'js/ogrenci/karne.js',
  'js/ogrenci/odak.js',
  'js/ogrenci/mola60.js',
  'js/ogrenci/mektup.js',
  'js/ogrenci/gecmissen.js',
  'js/ogrenci/kagit.js',
  'js/ogrenci/analiz.js',
  'js/ogrenci/deneme.js',
  'js/ogrenci/hedef.js',
  'js/ogrenci/videokonum.js',
  'js/ogrenci/video.js',
  'js/ogrenci/videoek.js',
  'js/ogrenci/vardiya.js',
  'js/ogrenci/notlar.js',
  'js/ogrenci/rozet.js',
  'js/ogrenci/odev.js',
  'js/ogrenci/ilan.js',
  'js/ogrenci/kadro.js',
  'js/ogrenci/pano.js',
  'js/ogrenci/zil.js',
  'js/ogrenci/odam.js',
  'js/ogrenci/odamsahne.js',
  'js/ogrenci/odamhediye.js',
  'js/ogrenci/arkadas.js',
  'js/ogrenci/takildim.js',
  'js/ogrenci/tani.js',
  'js/ogrenci/cikmis.js',
  'js/ogrenci/paylas.js',
  'js/ogrenci/aile.js',
  'js/ogrenci/sonra.js',
  'js/cekirdek/agdurum.js',
  'js/ogrenci/destek.js',
  'js/ogrenci/ilgi.js',
  'js/ogrenci/guclu.js',
  'js/ogrenci/vakit.js',
  'js/ogrenci/toparla.js',
  'js/ogrenci/canta.js',
  'js/ogrenci/cantadosya.js',
  'js/ogrenci/baslangic.js',
  'js/ogrenci/sinavhaftasi.js',
  'js/ogrenci/son30.js',
  'js/ogrenci/takvim.js',
  'js/ogrenci/hatirlat.js',
  'js/ogrenci/sesli.js',
  'js/ogrenci/ag.js',
  'js/ogrenci/kisi.js',
  'js/ogrenci/kurulumsahne.js',
  'js/ogrenci/ayarlar.js',
  'js/veli/kilavuz.js',
  'js/veli/veli.js',
  'js/cekirdek/ornekveri.js',
  'js/ogretmen/kilit.js',
  'js/ogretmen/kilavuz.js',
  'js/ogretmen/ogretmen.js',
  'js/disari/sinavsayfa.js',
  'js/disari/yenilikler.js',
  'veri/ilanlar.json',
  'veri/ipuclari.json',
  'veri/kilavuz.json',
  'veri/konular.json',
  'veri/sinavlar.json',
  'veri/sorular.json',
  'veri/sozler.json',
  'veri/takildim.json',
  'veri/yardim.json',
  'masadayim-m1.svg',
  'masadayim-m1.ico',
  'masadayim-m1-apple-180.png',
  'masadayim-m1-48.png',
  'masadayim-m1-96.png',
  'masadayim-m1-192.png',
  'masadayim-m1-512.png',
  'masadayim-m1-maskable-192.png',
  'masadayim-m1-maskable-512.png',
  'masadayim-m1-tekrenk-192.png',
  'masadayim-m1-tekrenk-512.png',
  'masadayim-m1-rozet-96.png',
  'css/rolmasa.css',
  'css/kendim.css',
  'js/cekirdek/rolmasa.js',
  'js/cekirdek/rolilk.js',
  'js/cekirdek/kendim.js',
  'js/cekirdek/okuma.js',
  'js/cekirdek/rolnot.js',
  'js/cekirdek/esitlerolkart.js',
  'js/cekirdek/tanisma.js',
  'js/cekirdek/tanissoru.js',
  'js/ogrenci/tanisma.js',
  'js/veli/ev.js',
  'js/veli/ornek.js',
  'js/veli/tanis.js',
  'js/ogretmen/kayit.js',
  'js/ogretmen/program.js',
  'js/ogretmen/defter.js',
  'js/ogretmen/bugun.js',
  'js/ogretmen/deneme.js',
  'js/ogretmen/ornek.js',
  'js/ogretmen/kartim.js',
  'veri/yollar.json',
  'veri/okumalar.json'
];

function kendiKaynagi(adres) { return adres.origin === self.location.origin; }
function saklanir(yanit) { return yanit && yanit.ok && yanit.type === 'basic'; }

/* Geçiş: kendiliğinden güncellenmeyen eski sürümden (cm-2026.12.05-6 ve öncesi) gelen açık sayfalar bir kez yenilenir.
   OTO_IZ önbelleği yalnız bir işarettir (içi boş, "cm-" ile başlamadığı için silinmez). Yerel veriye (IndexedDB) dokunulmaz. */
var OTO_IZ = 'kahyon-oto-guncelleme';
var gecis = false;

/* 23.12: etkinleşen sürüm yalnız KENDİNDEN ESKİ depoları siler. Eskiden adı farklı olan her depoyu siliyordu: iki sürüm üst üste geldiğinde
   önceki sürüm etkinleşirken arkada kurulmakta olan yeni sürümün deposunu da siliyor, yeni sürüm yarım depoyla kalıyordu (internetsizken /veli açılmıyordu).
   Sürüm adı: cm-YYYY.AA.GG-SIRA. Tanınmayan ad eski sayılır. */
function surumSirasi(ad) { var m = /^cm-(\d{4})\.(\d{2})\.(\d{2})-(\d+)$/.exec(ad); return m ? [Number(m[1] + m[2] + m[3]), Number(m[4])] : [0, 0]; }
function dahaEski(ad) {
  if (ad === ONBELLEK) return false;
  var a = surumSirasi(ad), b = surumSirasi(ONBELLEK);
  return a[0] !== b[0] ? a[0] < b[0] : a[1] < b[1];
}

/* Depoda eksik dosya varsa arkada tamamlanır (etkinleşince ve bu çalışma parçası her uyandığında ilk sayfada bir kez).
   Sunucuda başka bir sürüm varsa HİÇBİR dosya alınmaz: iki sürümün dosyası aynı depoda karışmaz; yeni sürüm kendi yolundan kurulur. */
function eksikleriTamamla() {
  return caches.open(ONBELLEK).then(function (kasa) {
    return kasa.keys().then(function (L) {
      var elde = {}; L.forEach(function (i) { elde[i.url] = 1; });
      var eksik = DOSYALAR.map(function (yol) { return new URL(yol, self.registration.scope).href; }).filter(function (a) { return !elde[a]; });
      if (!eksik.length) return;
      return fetch(new URL('js/cekirdek/surum.js', self.registration.scope).href, { cache: 'no-store' }).then(function (y) { return y.ok ? y.text() : ''; }).then(function (m) {
        if (m.indexOf("'" + ONBELLEK + "'") < 0) return;
        return Promise.all(eksik.map(function (a) {
          return fetch(new Request(a, { cache: 'reload', credentials: 'same-origin' })).then(function (yanit) { if (saklanir(yanit)) return kasa.put(a, yanit); }).catch(function () { });
        }));
      });
    });
  }).catch(function () { });   // internet yok ya da depo açılmadı: bir sonraki uyanışta yeniden denenir
}
var tamamlandi = false;

self.addEventListener('install', function (olay) {
  olay.waitUntil(caches.keys().then(function (adlar) {
    gecis = adlar.indexOf(OTO_IZ) < 0 && adlar.some(function (ad) { return ad.indexOf(ON_EK) === 0; });
    return caches.open(ONBELLEK);
  }).then(function (kasa) {
    return Promise.all(DOSYALAR.map(function (yol) {
      var adres = new URL(yol, self.registration.scope).href;
      return fetch(new Request(adres, { cache: 'reload', credentials: 'same-origin' })).then(function (yanit) {
        if (saklanir(yanit)) return kasa.put(adres, yanit);
        // 13.12: listedeki her dosya gerçekten gelmeli. Yayın sırasında sunucu bir an 404/eski yanıt verirse yeni sürüm
        // yarım önbellekle etkinleşip sayfayı stilsiz açıyordu; artık kurulum durur, eski sürüm çalışmaya devam eder,
        // bir sonraki denetimde (birkaç dakika sonra) yeniden denenir.
        throw new Error('eksik: ' + yol + ' (' + (yanit && yanit.status) + ')');
      });   // ağ hatası da kurulumu bozar: yarım önbellekle eski sürümün yerine geçilmez
    }));
  }).then(function () { return self.skipWaiting(); }));   // yeni sürüm beklemeden etkinleşir
});

self.addEventListener('activate', function (olay) {
  olay.waitUntil(caches.keys().then(function (adlar) {
    return Promise.all(adlar.map(function (ad) {
      if (ad.indexOf(ON_EK) === 0 && dahaEski(ad)) return caches.delete(ad);
    }));
  }).then(function () { return self.clients.claim(); }).then(eksikleriTamamla).then(function () {
    return caches.open(OTO_IZ);
  }).then(function () {
    if (!gecis) return;
    gecis = false;
    return self.clients.matchAll({ type: 'window' }).then(function (L) {
      /* Yenilenmenin bitmesi BEKLENMEZ (23.12): sayfanın isteği etkinleşmenin bitmesini, etkinleşme de sayfayı bekleyince ikisi birden duruyor, açık sayfa donuyordu. */
      L.forEach(function (c) { try { c.navigate(c.url).catch(function () { }); } catch (e) { /* yok say */ } });
    });
  }).catch(function () { }));
});

self.addEventListener('message', function (olay) {
  if (olay.data && olay.data.tur === 'atla') self.skipWaiting();
});

/* Ağdan alırken tarayıcının HTTP önbelleği atlanır ("no-cache": sunucuya sorulur, değişmediyse 304 ile hızlı döner).
   Bazı sunucular dosyaları dakikalarca önbelleğe aldırır; bu olmadan yeni yayın ilk yenilemede gelmezdi. */
function agdanAlSakla(istek, kasaAnahtari) {
  return fetch(istek, { cache: 'no-cache' }).then(function (yanit) {
    if (saklanir(yanit)) {
      var kopya = yanit.clone();
      caches.open(ONBELLEK).then(function (kasa) { return kasa.put(kasaAnahtari || istek, kopya); }).catch(function () { });
    }
    return yanit;
  });
}

/* Ağ en çok BEKLE ms beklenir; yanıt gelmezse (zayıf bağlantı) önbellekteki kopya verilir, ağdan gelen arkada saklanır. */
var BEKLE = 8000;
function onceAg(olay, istek, anahtar) {
  return caches.open(ONBELLEK).then(function (kasa) {
    var agdan = agdanAlSakla(istek, anahtar);
    olay.waitUntil(agdan.catch(function () { }));
    function yedek() {
      return kasa.match(anahtar, { ignoreSearch: true }).then(function (y) {
        if (y) return y;
        if (istek.mode === 'navigate') return kasa.match(new URL('./', self.registration.scope).href);
        return null;
      });
    }
    return new Promise(function (coz) {
      var bitti = false;
      function ver(y) { if (!bitti && y) { bitti = true; coz(y); } }
      var z = setTimeout(function () { yedek().then(function (y) { ver(y); }); }, BEKLE);
      agdan.then(function (y) {
        /* Yönlendirme (ör. /gizlilik → /gizlilik/) hata değildir: tarayıcı izler. */
        if (y && (y.ok || y.status === 404 || y.type === 'opaqueredirect')) { clearTimeout(z); ver(y); return; }
        return yedek().then(function (k) { clearTimeout(z); ver(k || y); });
      }).catch(function () {
        clearTimeout(z);
        yedek().then(function (k) { if (k) ver(k); else { bitti = true; coz(Response.error()); } });
      });
    });
  });
}

self.addEventListener('fetch', function (olay) {
  var istek = olay.request;
  if (istek.method !== 'GET') return;
  var adres = new URL(istek.url);
  if (!kendiKaynagi(adres)) return;                       // dış kaynak: dokunma, önbelleğe alma
  if (/\/surum\.js$/.test(adres.pathname) && istek.cache === 'no-store') return;   // otomatik güncelleme yayındaki sürümü sorar: önbellekten değil doğrudan ağdan
  if (/\/bakim\.json$/.test(adres.pathname)) return;       // bakım bayrağı: hiç önbelleğe alınmaz, doğrudan ağa (çevrimdışıyken istek düşer, kutu çıkmaz)
  var kapsam = new URL(self.registration.scope).pathname;
  var kapsamda = adres.pathname.indexOf(kapsam) === 0;
  var simge = /\/(kahyon|masadayim)-[a-z0-9-]+\.(png|svg|ico)$/.test(adres.pathname);
  if (!kapsamda && !simge) return;
  // Hepsi önce ağ: yenileyince her zaman yayındaki son hâl gelir. Ağ yoksa ya da yavaşsa önbellek (çevrimdışı çalışır).
  // Gezinmede sorgu dizgesi anahtar dışı (?karsilama gibi).
  var anahtar = istek.mode === 'navigate' ? adres.origin + adres.pathname : istek;
  // 12.12 hız: önce kayıtlı kopya. Bu sürümün önbelleğinde varsa hemen verilir (ağ beklenmez).
  // Sayfa ve betikler sürüme bağlıdır: yenisi sw.js/surum.js değişince kurulur, sayfa "Yeni sürüm hazır" der.
  // Aynı sürümün önbelleğine yeni yayının dosyası karışmasın diye arkada yalnız veri/*.json yenilenir.
  // Önbellekte yoksa (ilk ziyaret, listede olmayan dosya) eskisi gibi önce ağ.
  var veri = /\/veri\/[^/]+\.json$/.test(adres.pathname);
  if (!tamamlandi && istek.mode === 'navigate') { tamamlandi = true; olay.waitUntil(eksikleriTamamla()); }
  olay.respondWith(caches.open(ONBELLEK).then(function (kasa) {
    return kasa.match(anahtar, { ignoreSearch: true }).then(function (kayitli) {
      if (!kayitli && istek.mode === 'navigate' && /\/[^\/.]+$/.test(adres.pathname)) {
        /* Sonunda bölü çizgisi olmayan sayfa adresi (/veli, /ogretmen, /gizlilik…): eskiden yedek olarak masa sayfası veriliyordu; veli sayfası masa deposuyla açılabiliyordu.
           Sayfa önbellekteyse doğru adrese yönlendirilir; #p=… parçasını tarayıcı korur. */
        return kasa.match(anahtar + '/', { ignoreSearch: true }).then(function (sayfa) { return sayfa ? Response.redirect(anahtar + '/' + adres.search, 302) : onceAg(olay, istek, anahtar); });
      }
      if (!kayitli) return onceAg(olay, istek, anahtar);
      if (veri) olay.waitUntil(arkadaYenile(istek, anahtar, kasa));
      return kayitli;
    });
  }).catch(function () { return onceAg(olay, istek, anahtar); }));
});

/* ---------- Web Push (bildirim zili, "Telefona bildirim") ----------
   Sunucu itmeyi YÜKSÜZ gönderir. Burada ilan ve atama listesinin son durumuna bakılır, cihazdaki küçük özetle (js/ogrenci/zil.js yazar:
   Cache Storage "kahyon-bildirim" › __bildirim/durum: kip, öğrenim, puan, il, bilinen ilan numaraları, görülen atama dönemi) karşılaştırılır.
   Bildirim metninde kişisel bilgi yoktur. iOS her itmede görünür bildirim ister: orada hep genel metin gösterilir, hiçbir şey çekilmez.
   Önbellek/güncelleme mantığına dokunulmaz; "kahyon-bildirim" adı "cm-" ile başlamadığı için sürüm temizliğinde silinmez. */
var BILDIRIM_KASA = 'kahyon-bildirim';
var API_OZ = 'https://api.kahyonmasa.com.tr/v1/';
function bildirimDurumAdres() { return new URL('__bildirim/durum', self.registration.scope).href; }
function bildirimDurumOku() {
  return caches.open(BILDIRIM_KASA).then(function (k) { return k.match(bildirimDurumAdres()); })
    .then(function (y) { return y ? y.json() : null; }).catch(function () { return null; });
}
function bildirimDurumYaz(d) {
  return caches.open(BILDIRIM_KASA).then(function (k) {
    return k.put(bildirimDurumAdres(), new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } }));
  }).catch(function () { });
}
function listeAl(yol) {
  var d = typeof AbortController === 'function' ? new AbortController() : null, z = d ? setTimeout(function () { d.abort(); }, 10000) : 0;
  return fetch(API_OZ + yol, { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer', signal: d ? d.signal : undefined })
    .then(function (y) { clearTimeout(z); return y.ok ? y.json() : null; }, function () { clearTimeout(z); return null; }).catch(function () { return null; });
}
function bildirimGoster(govde, ekran) {
  var k = self.registration.scope;
  return self.registration.showNotification('Masadayım', {
    body: govde, tag: 'kahyon-masa', lang: 'tr', icon: new URL('masadayim-m1-192.png', k).href, badge: new URL('masadayim-m1-rozet-96.png', k).href, data: { ekran: ekran }
  });
}
var OGR_SIRA = { ilkogretim: 0, ortaogretim: 1, onlisans: 2, lisans: 3 };
function kat(s) { return String(s == null ? '' : s).toLocaleLowerCase('tr').replace(/[ıçğöşüâîû]/g, function (c) { return { 'ı': 'i', 'ç': 'c', 'ğ': 'g', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' }[c]; }); }
/* Kaba süzgeç: yalnız açıkça çelişen ilanlar elenir; "uyabilir" kesin uygunluk değildir. */
function uyabilir(i, p, bugun) {
  if (!i || i.tur === 'iptal ilanı' || i.tur === 'düzeltme ilanı') return false;
  if (i.basvuru && i.basvuru.bit && i.basvuru.bit < bugun) return false;
  if (p.ogrenim && Array.isArray(i.ogrenim) && i.ogrenim.length && i.ogrenim.indexOf(p.ogrenim) < 0) {
    var enYuksek = Math.max.apply(null, i.ogrenim.map(function (o) { return OGR_SIRA[o] || 0; }));
    if ((OGR_SIRA[p.ogrenim] || 0) <= enYuksek) return false;
  }
  if (p.iller && p.iller.length && Array.isArray(i.iller) && i.iller.length) {
    var benim = p.iller.map(kat);
    if (!i.iller.some(function (x) { return benim.indexOf(kat(x)) >= 0; })) return false;
  }
  var sartlar = i.kpss && Array.isArray(i.kpss.sartlar) ? i.kpss.sartlar.filter(function (s) { return s && s.tur && p.puanlar && p.puanlar[s.tur] != null; }) : [];
  if (sartlar.length && sartlar.every(function (s) { return s.enAz != null && p.puanlar[s.tur] < s.enAz; })) return false;
  return true;
}
function bugunIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

function pushIsle() {
  return bildirimDurumOku().then(function (d) {
    if (d && d.tur === 'ios') return bildirimGoster('İlanlara ve merkezî atama listesine bakma zamanı.', 'ilan');
    return Promise.all([listeAl('ilanlar'), listeAl('kadrolar/durum')]).then(function (S) {
      var il = S[0], kd = S[1];
      if (!d || (!il && !kd)) return bildirimGoster(d ? 'Masada yeni ilanlar olabilir. Açıp bak.' : 'İlanlara ve merkezî atama listesine bakabilirsin.', 'ilan');
      var yeni = 0, uyan = 0, kadroYeni = false, bugun = bugunIso();
      if (il && Array.isArray(il.ilanlar) && Array.isArray(d.ilanlar)) {
        var bilinen = {}; d.ilanlar.forEach(function (x) { bilinen[x] = true; });
        var fark = il.ilanlar.filter(function (i) { return i && i.id && !bilinen[i.id] && i.tur !== 'iptal ilanı' && i.tur !== 'düzeltme ilanı'; });
        yeni = fark.length;
        uyan = fark.filter(function (i) { return uyabilir(i, d.profil || {}, bugun); }).length;
        d.ilanlar = il.ilanlar.map(function (i) { return i.id; });
      }
      if (kd && kd.donem && d.kadroDonem !== kd.donem) { kadroYeni = !(kd.tercih && /^\d{4}-\d{2}-\d{2}$/.test(kd.tercih.bit || '') && bugun > kd.tercih.bit); d.kadroDonem = kd.donem; }
      var parca = [];
      if (yeni) parca.push(yeni + ' yeni kamu ilanı' + (uyan ? ', ' + uyan + ' tanesi sana uyabilir' : ''));
      if (kadroYeni) parca.push('Yeni merkezî atama listesi yayımlandı');
      return bildirimDurumYaz(d).then(function () {
        return bildirimGoster(parca.length ? parca.join(' · ') : 'İlanlara ve merkezî atama listesine bakabilirsin.', kadroYeni ? 'kadro' : 'ilan');
      });
    });
  }).catch(function () { return bildirimGoster('İlanlara ve merkezî atama listesine bakabilirsin.', 'ilan'); });
}
self.addEventListener('push', function (olay) { olay.waitUntil(pushIsle()); });

/* Tarayıcı aboneliği kendisi yenilerse (masa kapalıyken de olur) yeni adres sunucuya yazılır; yoksa ayar "açık" görünür, haber gelmez (22.12). Yalnız ayar açıkken. */
function anahtarBayt(s) {
  s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  var h = atob(s), u = new Uint8Array(h.length), i; for (i = 0; i < h.length; i++) u[i] = h.charCodeAt(i); return u;
}
function abonelikYenile(olay) {
  return bildirimDurumOku().then(function (d) {
    if (!d || (d.mod !== 'anlik' && d.mod !== 'gunluk')) return;
    var yeni = olay.newSubscription ? Promise.resolve(olay.newSubscription) : fetch(API_OZ + 'bildirim/anahtar', { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (y) { return y.ok ? y.json() : null; }).then(function (j) { return j && typeof j.anahtar === 'string' ? self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: anahtarBayt(j.anahtar) }) : null; });
    return yeni.then(function (sub) {
      if (!sub) return;
      return fetch(API_OZ + 'bildirim/abone', { method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: sub.endpoint, tur: d.tur || 'diger', mod: d.mod, sessiz: d.sessiz || { bas: '22:00', bit: '08:00' } }) });
    });
  }).catch(function () { });
}
self.addEventListener('pushsubscriptionchange', function (olay) { olay.waitUntil(abonelikYenile(olay)); });

self.addEventListener('notificationclick', function (olay) {
  olay.notification.close();
  var hedef = olay.notification.data && olay.notification.data.ekran;
  if (!/^(kadro|ilan|bugun)$/.test(hedef || '')) hedef = 'bugun';
  var kok = self.registration.scope;
  olay.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (L) {
    var acik = L.filter(function (c) { try { var u = new URL(c.url); return u.origin + u.pathname.replace(/index\.html$/, '') === kok; } catch (e) { return false; } })[0];   // yalnız masa penceresi; veli/öğretmen sayfası bildirimle değişmez
    if (acik && acik.focus) {
      return acik.focus().then(function () { acik.postMessage({ tur: 'git', ekran: hedef }); }, function () { return self.clients.openWindow(new URL('./?masa#/' + hedef, kok).href); });
    }
    /* '?masa' (22.12): rolü veli ya da öğretmen olan cihazda bildirim, öğrencinin ekranını veli sayfasına düşürmez (js/cekirdek/rol.js). */
    return self.clients.openWindow(new URL('./?masa#/' + hedef, kok).href);
  }));
});

function arkadaYenile(istek, anahtar, kasa) {
  return fetch(istek, { cache: 'no-cache' }).then(function (yanit) {
    if (saklanir(yanit)) return kasa.put(anahtar, yanit);
  }).catch(function () { });
}
