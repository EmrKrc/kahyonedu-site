/* Kahyon Çalışma Masası · CM.veri — TEK veri katmanı.
   IndexedDB "kahyon-cm" / depo "kv" (anahtar = koleksiyon adı, değer = JSON). Açılışta hepsi belleğe alınır;
   okuma eşzamanlı (CM.veri.al), yazma arkadan (CM.veri.koy → Promise).
   Başka hiçbir dosya indexedDB/localStorage'a doğrudan dokunmaz. Sözleşme: Ogrenci/mimari.md §2. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var DB_AD = 'kahyon-cm', DEPO = 'kv', HIZLI = 'cm2_hizli', KANAL = 'kahyon-cm';
  var IC_GUNLUK = '_gunluk', IC = '_ic';
  /* "Üstüne yükle"de yedekte anahtarı olmayan bu koleksiyonlar silinmez (eski yedekte hiç yoktu; geri alınamaz içerik: mektup, kaynak kitabı). */
  var KORU = ['kitaplar', 'mektuplar'];

  var NESNE = ['profil', 'haller', 'destek', 'takvimIsaret', 'gunler', 'dinlenme', 'konular', 'plan', 'erteleme', 'rozetler', 'ilanProfil', 'ayarlar',
    'sayac', 'ilkGun', 'veli_ayar', 'ilgi', 'kaygi', 'baslangic'];
  var DIZI = ['ozelKonular', 'yanlislar', 'gizliKonular', 'testler', 'denemeler', 'videolar', 'notlar', 'odevler', 'paylasimlar',
    'veli_ogrenciler', 'ogr_siniflar', 'disDersler', 'disDersNot', 'hocayaSor', 'kurallar', 'kitaplar', 'mektuplar'];

  /* ---------- eski adresten taşıma (kahyon.com.tr/calisma → kahyonmasa.com.tr) ----------
     Eski adresteki köprü sayfası, o cihazdaki kayıtları sıkıştırıp adresin # kısmında getirir (#tasi=…&geri=…; # kısmı sunucuya gitmez).
     Bu dosya yüklenir yüklenmez # temizlenir ve asıl # (ör. veli özeti #p=…) geri konur; kayıtlar hazirla() içinde,
     yalnız bu cihazda yeni adreste henüz kayıt yoksa yazılır (yeni adresteki kayıtların üstüne asla yazılmaz). */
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
    return new Response(ak).text().then(function (t) { return JSON.parse(t); });
  }
  function tasiUygula() {
    if (!tasiYuk || typeof DecompressionStream === 'undefined') return Promise.resolve();
    var yuk = tasiYuk; tasiYuk = null;
    return tasiCoz(yuk).then(function (n) {
      if (!n || n.uygulama !== 'kahyon-cm-tasi' || !n.veri || typeof n.veri !== 'object') return;
      var dolu = Object.keys(bellek).some(function (k) { return !icMi(k); });
      if (dolu) { V.tasima = { durum: 'atlandi' }; return; }
      var islemler = [];
      Object.keys(n.veri).forEach(function (k) {
        if (!/^_?[a-zA-Z][A-Za-z0-9_]{0,40}$/.test(k)) return;
        var v = n.veri[k]; if (v === null || typeof v !== 'object') return;
        bellek[k] = v; islemler.push([k, v]);
      });
      if (n.ls && typeof n.ls === 'object') Object.keys(n.ls).forEach(function (k) {
        if (/^cm2?_[A-Za-z0-9_]{1,40}$/.test(k) && typeof n.ls[k] === 'string') { try { window.localStorage.setItem(k, n.ls[k]); } catch (e) { /* yok say */ } }
      });
      temaUygula();
      if (Array.isArray(bellek[IC_GUNLUK])) V.degisiklikGunlugu = bellek[IC_GUNLUK];
      V.tasima = { durum: 'tasindi', say: islemler.length };
      return yaz(islemler);
    }).catch(function () { V.tasima = { durum: 'hata' }; });
  }

  var bellek = {};            // ad → değer
  var db = null;
  var dinleyenler = [];
  var hazirSoz = null;
  var sekme = Math.random().toString(36).slice(2);
  var kanal = null;
  var persistDenendi = false;

  function kopya(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function nesneMi(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function icMi(ad) { return ad.charAt(0) === '_'; }

  /* ---------- hızlı ayar (localStorage, yalnız burada) ---------- */
  var hizli = {
    hepsi: function () {
      try { var x = window.localStorage.getItem(HIZLI); var o = x ? JSON.parse(x) : {}; return nesneMi(o) ? o : {}; }
      catch (e) { return {}; }
    },
    al: function (k, v) { var o = hizli.hepsi(); return k in o ? o[k] : v; },
    koy: function (k, v) {
      try { var o = hizli.hepsi(); o[k] = v; window.localStorage.setItem(HIZLI, JSON.stringify(o)); } catch (e) { /* özel gezinme */ }
    }
  };

  /* Tema ve yazı boyutu: sayfa boyanmadan uygulanır (bu dosya yüklenir yüklenmez). */
  function temaUygula() {
    var kok = document.documentElement, t = hizli.al('tema', 'oto'), y = hizli.al('yazi', 'normal');
    if (t === 'acik' || t === 'koyu' || t === 'kontrast') kok.setAttribute('data-tema', t); else kok.removeAttribute('data-tema');
    if (y === 'buyuk') kok.setAttribute('data-yazi', 'buyuk'); else kok.removeAttribute('data-yazi');
    var koyu = t === 'koyu' || (t !== 'acik' && t !== 'kontrast' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'kontrast' ? '#000000' : (koyu ? '#011a21' : '#F2F5F3'));
  }
  temaUygula();
  if (window.matchMedia) {
    try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', temaUygula); } catch (e) { /* eski tarayıcı */ }
  }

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
  function birOku(ad) {
    return new Promise(function (coz) {
      if (!db) return coz(undefined);
      try {
        var ist = db.transaction(DEPO, 'readonly').objectStore(DEPO).get(ad);
        ist.onsuccess = function () { coz(ist.result); };
        ist.onerror = function () { coz(undefined); };
      } catch (e) { coz(undefined); }
    });
  }
  /* işlemler: [[ad, deger]] ; deger === undefined → sil */
  function yaz(islemler) {
    if (!db) return Promise.resolve(false);
    return new Promise(function (coz) {
      try {
        var tx = db.transaction(DEPO, 'readwrite'), depo = tx.objectStore(DEPO);
        islemler.forEach(function (i) { if (i[1] === undefined) depo.delete(i[0]); else depo.put(i[1], i[0]); });
        tx.oncomplete = function () { coz(true); };
        tx.onerror = tx.onabort = function () { hata(tx.error); coz(false); };
      } catch (e) { hata(e); coz(false); }
    });
  }
  function hata(e) {
    var kota = e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message || '')));
    V.sonHata = { zaman: Date.now(), kota: !!kota, ileti: kota ? 'Cihazda yer kalmadı; kayıt saklanamadı.' : 'Kayıt saklanamadı.' };
    CM.olay.yay('veri-hata', V.sonHata);
  }

  function haber(ad, bilgi) {
    dinleyenler.slice().forEach(function (fn) { try { fn(ad, bilgi || {}); } catch (e) { console.error(e); } });
  }

  /* ---------- eski demodan göç (bir kez) ---------- */
  function eskiOku(k) { try { var x = window.localStorage.getItem('cm_' + k); return x ? JSON.parse(x) : undefined; } catch (e) { return undefined; } }
  function isoEkle(iso, n) {
    var p = iso.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2] + n);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function eskiGoc() {
    var islemler = [], varMi = false, i;
    try {
      for (i = 0; i < window.localStorage.length; i++) if (String(window.localStorage.key(i)).indexOf('cm_') === 0) { varMi = true; break; }
    } catch (e) { return islemler; }
    if (!varMi) return islemler;
    var PR = { LGS: 'lgs', YKS: 'yks', AGS: 'ags', ALES: 'ales', DGS: 'dgs', YDS: 'yds', 'MSÜ': 'msu' };
    var sinav = eskiOku('sinav'), hedef = eskiOku('hedefDk'), gunluk = eskiOku('gunluk'), dinlen = eskiOku('dinlen'), duzey = eskiOku('kpssDuzey');
    if (hedef == null) hedef = eskiOku('hedef');
    if (!bellek.profil) {
      var pr = {};
      if (typeof sinav === 'string') pr.program = sinav === 'KPSS' ? 'kpss-' + (/^(lisans|onlisans|ortaogretim)$/.test(duzey) ? duzey : 'lisans') : (PR[sinav] || null);
      if (typeof hedef === 'number' && hedef >= 15 && hedef <= 600) pr.gunlukHedefDk = Math.round(hedef);
      if (pr.program || pr.gunlukHedefDk) { bellek.profil = pr; islemler.push(['profil', pr]); }
    }
    if (!bellek.gunler && nesneMi(gunluk)) {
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
      Object.keys(g).forEach(function (k) { yeni[k] = { dk: g[k], oturumlar: [{ ders: null, dk: g[k], saat: null, kaynak: 'elle' }] }; });
      if (Object.keys(yeni).length) { bellek.gunler = yeni; islemler.push(['gunler', yeni]); }
    }
    if (!bellek.dinlenme && nesneMi(dinlen) && nesneMi(dinlen.ben)) {
      var dn = {
        haftaGunleri: (dinlen.ben.gunler || []).filter(function (x) { return x >= 0 && x <= 6; }),
        tarihler: (dinlen.ben.tarihler || []).filter(function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(x); }),
        veliOnerileri: []
      };
      if (dn.haftaGunleri.length || dn.tarihler.length) { bellek.dinlenme = dn; islemler.push(['dinlenme', dn]); }
    }
    eskiSil();
    return islemler;
  }
  function eskiSil() {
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
        if (m.tur === 'sil') { bellek = {}; V.degisiklikGunlugu = []; haber('*', { dis: true }); return; }
        /* Başka sekmede yedek geri yüklendi: depoyu baştan oku (boş kalma). */
        if (m.tur === 'yukle') {
          if (!db) return;
          hepsiniOku().then(function (hepsi) {
            bellek = hepsi || {};
            if (Array.isArray(bellek[IC_GUNLUK])) V.degisiklikGunlugu = bellek[IC_GUNLUK];
            ayarYansit();
            haber('*', { dis: true });
          }, function () { /* okunamadı: eldeki bellek kalır */ });
          return;
        }
        if (m.tur === 'koy' && typeof m.ad === 'string') {
          birOku(m.ad).then(function (v) {
            if (v === undefined) delete bellek[m.ad]; else bellek[m.ad] = v;
            if (m.ad === 'ayarlar') ayarYansit();
            haber(m.ad, { dis: true });
          });
        }
      };
    } catch (e) { kanal = null; }
  }
  function yayinla(m) { if (kanal) { try { m.kimden = sekme; kanal.postMessage(m); } catch (e) { /* yok say */ } } }

  function ayarYansit() {
    var a = bellek.ayarlar || {};
    hizli.koy('tema', a.tema || 'oto'); hizli.koy('yazi', a.yazi || 'normal'); hizli.koy('acilisKisa', !!a.acilisKisa);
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

    hazirla: function () {
      if (hazirSoz) return hazirSoz;
      hazirSoz = dbAc().then(function (d) {
        db = d; V.kalici = true;
        return hepsiniOku();
      }).then(function (hepsi) {
        bellek = hepsi || {};
        if (Array.isArray(bellek[IC_GUNLUK])) V.degisiklikGunlugu = bellek[IC_GUNLUK];
      }).catch(function () {
        db = null; V.kalici = false; bellek = {};
      }).then(tasiUygula).then(function () {
        var goc = eskiGoc();
        if (goc.length) yaz(goc);
        kanalKur();
        if (V.tasima && V.tasima.durum !== 'hata') setTimeout(function () {
          if (!CM.ui || !CM.ui.bildir) return;
          CM.ui.bildir(V.tasima.durum === 'tasindi'
            ? 'Masan yeni adresine taşındı: kahyonmasa.com.tr. Kayıtların da seninle geldi.'
            : 'Bu cihazda yeni adreste zaten kayıtların var; üstüne yazılmadı. Eski kayıtlar gerekirse eski adreste duruyor.');
        }, 1800);
        try {
          if (navigator.storage && navigator.storage.persisted) navigator.storage.persisted().then(function (v) { V.kaliciIzin = !!v; }, function () { });
        } catch (e) { /* yok say */ }
        return V;
      });
      return hazirSoz;
    },

    al: function (ad, varsayilan) { return ad in bellek ? bellek[ad] : varsayilan; },

    koy: function (ad, deger) {
      if (typeof ad !== 'string' || !ad) return Promise.reject(new Error('Koleksiyon adı gerekli.'));
      if (deger === undefined) delete bellek[ad]; else bellek[ad] = deger;
      var islemler = [[ad, deger]];
      if (!icMi(ad)) {
        var kayit = { ad: ad, zaman: new Date().toISOString() };
        V.degisiklikGunlugu.push(kayit);
        if (V.degisiklikGunlugu.length > 200) V.degisiklikGunlugu.splice(0, V.degisiklikGunlugu.length - 200);
        bellek[IC_GUNLUK] = V.degisiklikGunlugu;
        islemler.push([IC_GUNLUK, V.degisiklikGunlugu]);
        kaliciIste();
        if (V.bagdastirici && typeof V.bagdastirici.gonder === 'function') {
          try { V.bagdastirici.gonder(kayit); } catch (e) { console.error(e); }
        }
      }
      if (ad === 'ayarlar') ayarYansit();
      haber(ad, {});
      return yaz(islemler).then(function (tamam) { if (tamam) yayinla({ tur: 'koy', ad: ad }); return tamam; });
    },

    /* al → fn(deger) → koy. fn değeri yerinde değiştirebilir ya da yenisini döndürebilir. */
    degistir: function (ad, fn, varsayilan) {
      var v = V.al(ad, undefined);
      if (v === undefined) v = kopya(varsayilan);
      var r = fn(v);
      return V.koy(ad, r === undefined ? v : r);
    },

    /* fn(ad, {dis:true|undefined}) · dis = değişiklik başka sekmeden geldi. Aboneliği kaldıran işlev döner. */
    dinle: function (fn) {
      dinleyenler.push(fn);
      return function () { var i = dinleyenler.indexOf(fn); if (i >= 0) dinleyenler.splice(i, 1); };
    },

    adlar: function () { return Object.keys(bellek).filter(function (k) { return !icMi(k); }); },

    /* Aynı tarayıcıda veli (veli_*) ve öğretmen (ogr_*) kayıtları da durabilir; kapsam:'ogrenci' bunlara dokunmaz. */
    baskasininMi: function (k) { return /^(veli_|ogr_)/.test(k); },
    disaAktar: function (secenek) {
      var veri = {}, ogr = secenek && secenek.kapsam === 'ogrenci';
      V.adlar().forEach(function (k) { if (ogr && V.baskasininMi(k)) return; veri[k] = kopya(bellek[k]); });
      return { uygulama: 'kahyon-cm', surum: CM.SURUM, tarih: new Date().toISOString(), veri: veri };
    },

    /* Doğrular; hata varsa Türkçe iletili Error fırlatır (Promise reddi). Döner: {yazilan:[ad], atlanan:[ad]} */
    dogrula: function (nesne) {
      if (!nesneMi(nesne) || nesne.uygulama !== 'kahyon-cm' || !nesneMi(nesne.veri)) {
        throw new Error('Bu dosya Kahyon Çalışma Masası yedeği değil.');
      }
      var yazilan = [], atlanan = [];
      Object.keys(nesne.veri).forEach(function (k) {
        var v = nesne.veri[k], uygun = /^[a-zA-Z][A-Za-z0-9_]{0,40}$/.test(k) && v !== null && typeof v === 'object';
        if (uygun && NESNE.indexOf(k) >= 0 && !nesneMi(v)) uygun = false;
        if (uygun && DIZI.indexOf(k) >= 0 && !Array.isArray(v)) uygun = false;
        (uygun ? yazilan : atlanan).push(k);
      });
      if (!yazilan.length) throw new Error('Yedek dosyasında okunabilir kayıt yok.');
      return { yazilan: yazilan, atlanan: atlanan, tarih: typeof nesne.tarih === 'string' ? nesne.tarih : null };
    },
    iceAktar: function (nesne, secenek) {
      var s;
      try { s = V.dogrula(nesne); } catch (e) { return Promise.reject(e); }
      var ustune = !secenek || secenek.ustune !== false, islemler = [];
      var ogr = secenek && secenek.kapsam === 'ogrenci';
      if (ogr) {
        s.yazilan = s.yazilan.filter(function (k) { if (V.baskasininMi(k)) { s.atlanan.push(k); return false; } return true; });
        if (!s.yazilan.length) return Promise.reject(new Error('Bu dosyada öğrenci kaydı yok. Veli ya da öğretmen yedeği kendi ekranından yüklenir.'));
      }
      if (ustune) V.adlar().forEach(function (k) { if (ogr && V.baskasininMi(k)) return; if (s.yazilan.indexOf(k) < 0 && KORU.indexOf(k) < 0) { delete bellek[k]; islemler.push([k, undefined]); } });
      s.yazilan = s.yazilan.filter(function (k) {
        if (!ustune && k in bellek) { s.atlanan.push(k); return false; }
        bellek[k] = kopya(nesne.veri[k]); islemler.push([k, bellek[k]]); return true;
      });
      ayarYansit();
      return yaz(islemler).then(function () {
        yayinla({ tur: 'yukle' });
        haber('*', {});
        return s;
      });
    },

    /* Yalnız öğrenci kayıtlarını siler; veli_* ve ogr_* koleksiyonları yerinde kalır. */
    ogrenciSil: function () {
      var islemler = [];
      Object.keys(bellek).forEach(function (k) { if (V.baskasininMi(k)) return; delete bellek[k]; islemler.push([k, undefined]); });
      V.degisiklikGunlugu = [];
      eskiSil();
      try { window.localStorage.removeItem(HIZLI); } catch (e) { /* yok say */ }
      temaUygula();
      if (V.foto) V.foto.hepsiniSil();
      return yaz(islemler).then(function (t) { yayinla({ tur: 'yukle' }); haber('*', {}); return t; });
    },

    hepsiniSil: function () {
      bellek = {}; V.degisiklikGunlugu = [];
      eskiSil();
      try { window.localStorage.removeItem(HIZLI); } catch (e) { /* yok say */ }
      temaUygula();
      var is = !db ? Promise.resolve(true) : new Promise(function (coz) {
        try {
          var tx = db.transaction(DEPO, 'readwrite');
          tx.objectStore(DEPO).clear();
          tx.oncomplete = function () { coz(true); };
          tx.onerror = tx.onabort = function () { coz(false); };
        } catch (e) { coz(false); }
      });
      if (V.foto) V.foto.hepsiniSil();
      return is.then(function (t) { yayinla({ tur: 'sil' }); haber('*', {}); return t; });
    },

    kimlik: function () {
      var a = new Uint8Array(8), s = '', i;
      (window.crypto || window.msCrypto).getRandomValues(a);
      for (i = 0; i < a.length; i++) s += ('0' + a[i].toString(36)).slice(-2);
      return s.slice(0, 12);
    },

    /* İç kayıt (yedeğe girmez): son yedek tarihi gibi cihaza özgü bilgiler. */
    ic: function (k, v) {
      var o = nesneMi(bellek[IC]) ? bellek[IC] : {};
      if (arguments.length < 2) return o[k];
      o[k] = v; bellek[IC] = o; yaz([[IC, o]]);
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

  /* ---------- fotoğraf deposu (yalnız bu cihaz) ----------
     Ayrı bir IndexedDB ("kahyon-cm-foto" / "foto"): ana kayıtlarla belleğe yüklenmez, yedek dosyasına girmez, hiçbir yere gönderilmez.
     Değer: sıkıştırılmış JPEG "data:" adresi (metin). Ana veri tabanının sürümüne dokunmaz. */
  var FOTO_DB = 'kahyon-cm-foto', FOTO_DEPO = 'foto', fotoSoz = null;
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

})();
