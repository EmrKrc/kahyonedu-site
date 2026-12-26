/* Masadayım · "Yanında olsun": öğrencinin KENDİ ses ya da video dosyası (20.12). TEMBEL yüklenir: js/ogrenci/canta.js, Yarının çantası ekranı açılınca ya da Bugün'deki çanta kartı dosya gösterince ister; css/cantadosya.css birlikte gelir.
   Saklama: AYRI IndexedDB (V.dosyaDbAd() → 'cm2_dosyalar', başka profilde 'cm2_dosyalar_<profil>'; 'kahyon-cm' ve 'kahyon-cm-foto' sürümüne ve şemasına dokunulmaz). İki depo: 'meta' (küçük kayıt) · 'blob' (dosyanın kendisi, Blob; data: metnine ÇEVRİLMEZ).
   Bir dosya meta + blob tek işlemle yazılır; yer yetmezse işlem iptal olur, yarım dosya kalmaz.
   YALNIZ BU CİHAZ: eşitlemeye, yedek dosyasına, paylaşıma, veliye, öğretmene ve sunucuya hiç gitmez. Çanta kaydında (destek.canta, eşitlenir) yalnız rastgele kimlik ve genel "Dosya" adı durur; dosya adı ve içeriği orada YOKTUR.
   "Tüm verimi sil" ve profil silme bu veritabanını da siler (veri.js). Sınır: dosya başına 300 MB; toplam = boş yerin yarısı, en çok 1 GB. PDF yok: masada kendi PDF'sini gösteren bir görüntüleyici bulunmadığı için bu sürümde yalnız ses ve video.
   Oynatma: <audio>/<video controls playsinline> + blob: adresi (CSP: yalnız masanın kendi sayfasında media-src 'self' blob:); kapanınca revokeObjectURL. Kaldığın yer saklanır. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih;
  if (!ui || !V) return;
  var D = CM.cantaDosya = {};
  var MB = 1048576, DOSYA_EN_COK = 300 * MB, TOPLAM_EN_COK = 1024 * MB, AD_EN_COK = 80, SIL_BEKLEME = 12000;
  var UZANTI = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', weba: 'audio/webm',
    mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', ogv: 'video/ogg' };
  D.KABUL = 'audio/*,video/*';

  /* ---------- veritabanı ---------- */
  var dbSoz = null;
  function ac() {
    if (dbSoz) return dbSoz;
    dbSoz = new Promise(function (coz, ret) {
      try {
        if (!window.indexedDB) { dbSoz = null; return ret(new Error('yok')); }
        var ist = window.indexedDB.open(V.dosyaDbAd(), 1);
        ist.onupgradeneeded = function () {
          var d = ist.result;
          if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'id' });
          if (!d.objectStoreNames.contains('blob')) d.createObjectStore('blob');
        };
        ist.onsuccess = function () {
          var d = ist.result; d.onversionchange = function () { d.close(); dbSoz = null; }; d.onclose = function () { dbSoz = null; };
          coz(d);
        };
        ist.onerror = ist.onblocked = function () { dbSoz = null; ret(new Error('acilamadi')); };
      } catch (e) { dbSoz = null; ret(e); }
    });
    return dbSoz;
  }
  /* "Tüm verimi sil" / profil silme: açık bağlantı bırakılır, veritabanı silinebilsin (veri.js çağırır). */
  V.dosyaBirak = function () { var s = dbSoz; dbSoz = null; if (s) s.then(function (d) { try { d.close(); } catch (e) { /* yok say */ } }, function () { /* yok say */ }); };
  /* islem(['meta','blob'], 'readwrite', function (depolar, tx) {…; return istek}) → Promise<sonuç> (işlem bitince çözülür; iptalde reddedilir) */
  function islem(adlar, mod, fn) {
    return ac().then(function (d) {
      return new Promise(function (coz, ret) {
        var tx, ist, sonuc;
        try {
          tx = d.transaction(adlar, mod);
          var depolar = {}; adlar.forEach(function (a) { depolar[a] = tx.objectStore(a); });
          ist = fn(depolar, tx);
          if (ist && ist.onsuccess !== undefined) ist.onsuccess = function () { sonuc = ist.result; };
        } catch (e) { return ret(e); }
        tx.oncomplete = function () { coz(sonuc); };
        tx.onerror = function () { ret(tx.error || new Error('hata')); };
        tx.onabort = function () { ret(tx.error || new Error('iptal')); };
      });
    });
  }

  /* ---------- kayıtlar ---------- */
  function ham() { return islem(['meta'], 'readonly', function (d) { return d.meta.getAll(); }).then(function (L) { return Array.isArray(L) ? L : []; }); }
  /* Silinmesi beklenen (geri al süresi geçmiş) kayıtları gerçekten siler. */
  function suprul(L) {
    var simdi = Date.now(), eski = L.filter(function (m) { return m && m.silinme && simdi - m.silinme > SIL_BEKLEME; });
    if (!eski.length) return Promise.resolve();
    return islem(['meta', 'blob'], 'readwrite', function (d) { eski.forEach(function (m) { d.meta.delete(m.id); d.blob.delete(m.id); }); return null; }).then(null, function () { /* sonra yeniden denenir */ });
  }
  /* → Promise<[{id, ad, tur:'ses'|'video', mime, boyut, eklendi, konum}]> (yeni olan önce; silinmeyi bekleyenler yok) */
  D.liste = function () {
    return ham().then(function (L) {
      return suprul(L).then(function () {
        return L.filter(function (m) { return m && typeof m.id === 'string' && !m.silinme; }).sort(function (a, b) { return String(b.eklendi).localeCompare(String(a.eklendi)); });
      });
    });
  };
  D.al = function (id) { return D.liste().then(function (L) { return L.filter(function (m) { return m.id === id; })[0] || null; }); };
  D.oku = function (id) { return islem(['blob'], 'readonly', function (d) { return d.blob.get(id); }).then(function (b) { return b instanceof Blob ? b : null; }); };
  function kullanilan(L) { return L.reduce(function (a, m) { return a + (m && m.boyut > 0 ? m.boyut : 0); }, 0); }

  /* ---------- sınırlar ---------- */
  function bos() {
    try { if (navigator.storage && navigator.storage.estimate) return navigator.storage.estimate().then(function (e) { return e && e.quota > 0 ? Math.max(0, e.quota - (e.usage || 0)) : null; }, function () { return null; }); } catch (e) { /* yok say */ }
    return Promise.resolve(null);
  }
  /* Toplam: cihazdaki boş yerin yarısı, en çok 1 GB (bu profilde şimdiden duranlar dahil). → Promise<{kalan, toplam}> */
  D.sinir = function () {
    return Promise.all([ham().then(function (L) { return kullanilan(L); }, function () { return 0; }), bos()]).then(function (r) {
      var kul = r[0], izin = r[1] === null ? TOPLAM_EN_COK : Math.min(TOPLAM_EN_COK, kul + Math.floor(r[1] / 2));
      return { kullanilan: kul, toplam: izin, kalan: Math.max(0, izin - kul) };
    });
  };
  function mbYaz(b) {
    if (b < MB) return Math.max(1, Math.round(b / 1024)) + ' KB';
    var m = b / MB; if (m >= 1024) { m = m / 1024; return (Math.round(m * 10) / 10).toString().replace('.', ',') + '\u00a0GB'; }
    return (m < 10 ? Math.round(m * 10) / 10 : Math.round(m)).toString().replace('.', ',') + ' MB';
  }
  D.boyutYaz = mbYaz;
  function uzanti(ad) { var m = /\.([a-z0-9]{2,5})$/i.exec(String(ad || '')); return m ? m[1].toLowerCase() : ''; }
  function turBul(f) {
    var t = String(f.type || '').toLowerCase(), u = uzanti(f.name);
    if (/^audio\//.test(t)) return { tur: 'ses', mime: t };
    if (/^video\//.test(t)) return { tur: 'video', mime: t };
    if (UZANTI[u]) return { tur: /^audio/.test(UZANTI[u]) ? 'ses' : 'video', mime: UZANTI[u] };
    return null;
  }
  function adTemizle(ad) {
    var s = String(ad || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
    return (s || 'Adsız dosya').slice(0, AD_EN_COK);
  }
  /* İlk baytlar okunabiliyor mu? */
  function okunur(f) {
    return new Promise(function (coz) {
      try {
        var r = new FileReader();
        r.onload = function () { coz(!!(r.result && r.result.byteLength > 0)); };
        r.onerror = function () { coz(false); };
        r.readAsArrayBuffer(f.slice(0, 16));
      } catch (e) { coz(false); }
    });
  }
  /* Bu cihaz dosyayı oynatabiliyor mu? (üstveri okunur ya da hata verir; 8 sn içinde yanıt yoksa engellenmez) → Promise<bool> */
  function oynar(f, tur, mime) {
    return new Promise(function (coz) {
      var m = document.createElement(tur === 'ses' ? 'audio' : 'video'), adres = null, bitti = false, z;
      function son(v) { if (bitti) return; bitti = true; clearTimeout(z); m.onloadedmetadata = m.onerror = null; try { m.removeAttribute('src'); m.load(); } catch (e) { /* yok say */ } if (adres) { try { URL.revokeObjectURL(adres); } catch (e) { /* yok say */ } } coz(v); }
      try {
        m.preload = 'metadata'; m.muted = true;
        m.onloadedmetadata = function () { son(true); };
        m.onerror = function () { son(false); };
        z = setTimeout(function () { son(true); }, 8000);
        adres = URL.createObjectURL(f.slice(0, f.size, mime));
        m.src = adres;
      } catch (e) { son(false); }
    });
  }
  function persist() {
    try { if (navigator.storage && navigator.storage.persisted && navigator.storage.persist) return navigator.storage.persisted().then(function (v) { return v ? true : navigator.storage.persist(); }).then(function (v) { return !!v; }, function () { return false; }); } catch (e) { /* yok say */ }
    return Promise.resolve(false);
  }
  D.kalici = function () {
    try { if (navigator.storage && navigator.storage.persisted) return navigator.storage.persisted().then(function (v) { return !!v; }, function () { return false; }); } catch (e) { /* yok say */ }
    return Promise.resolve(false);
  };

  /* ---------- ekleme ---------- */
  /* → Promise<{tamam:true, kayit} | {hata:'metin'}> */
  D.ekle = function (f) {
    if (CM.ornekKip) return Promise.resolve({ hata: 'Örnek masada dosya eklenmez.' });
    if (!window.indexedDB) return Promise.resolve({ hata: 'Bu tarayıcı dosya saklamaya izin vermiyor.' });
    if (!f) return Promise.resolve({ hata: 'Dosya seçilmedi.' });
    var boy = f.size;
    if (!(boy > 0)) return Promise.resolve({ hata: 'Bu dosya boş; eklenmedi.' });
    if (boy > DOSYA_EN_COK) return Promise.resolve({ hata: 'Bu dosya ' + (mbYaz(boy) === '300 MB' ? '300 MB’tan büyük' : mbYaz(boy)) + '; en çok 300 MB eklenir.' });
    var t = turBul(f);
    if (!t) return Promise.resolve({ hata: 'Yalnız ses ve video dosyası eklenir.' });
    return okunur(f).then(function (ok) {
      if (!ok) return { hata: 'Bu dosya okunamadı; eklenmedi.' };
      return D.sinir().then(function (s) {
        if (boy > s.kalan) return { hata: 'Yer yetmiyor: bu dosya için yaklaşık ' + mbYaz(boy - s.kalan) + ' daha yer gerekir. Bir dosyanı silersen ya da telefonda yer açarsan eklenir.' };
        return oynar(f, t.tur, t.mime).then(function (calar) {
          if (!calar) return { hata: 'Bu telefon bu dosyayı oynatamıyor; eklenmedi.' };
          var kayit = { id: 'd' + V.kimlik(), ad: adTemizle(f.name), tur: t.tur, mime: t.mime, boyut: boy, eklendi: new Date().toISOString(), konum: 0 };
          return islem(['meta', 'blob'], 'readwrite', function (d) { d.blob.put(f.slice(0, boy, t.mime), kayit.id); d.meta.put(kayit); return null; }).then(function () {
            persist();   // ilk eklemede kalıcı depolama istenir; verilmezse kartta uyarı görünür kalır
            return { tamam: true, kayit: kayit };
          }, function (e) {
            var dolu = e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message)));
            return { hata: dolu ? 'Cihazda yer yetmedi; ' + mbYaz(boy) + ' kadar yer açıp yeniden dene. Yarım dosya saklanmadı.' : 'Dosya saklanamadı; yeniden dene. Yarım dosya saklanmadı.' };
          });
        });
      });
    });
  };
  D.adDegistir = function (id, ad) {
    ad = adTemizle(ad);
    return islem(['meta'], 'readwrite', function (d) {
      var g = d.meta.get(id); g.onsuccess = function () { var m = g.result; if (m) { m.ad = ad; d.meta.put(m); } };
      return null;
    }).then(function () { return ad; });
  };
  D.konumYaz = function (id, sn) {
    return islem(['meta'], 'readwrite', function (d) {
      var g = d.meta.get(id); g.onsuccess = function () { var m = g.result; if (m) { m.konum = Math.max(0, Math.floor(sn) || 0); d.meta.put(m); } };
      return null;
    }).then(null, function () { /* yok say */ });
  };
  /* Silme geri alınabilir: kayıt hemen gizlenir, SIL_BEKLEME sonra (ya da bir sonraki listede) gerçekten silinir. */
  function silIsaret(id, deger) {
    return islem(['meta'], 'readwrite', function (d) {
      var g = d.meta.get(id); g.onsuccess = function () { var m = g.result; if (m) { if (deger) m.silinme = Date.now(); else delete m.silinme; d.meta.put(m); } };
      return null;
    });
  }
  /* Bu cihazdan silinen dosyaların kimliği (yalnız kimlik; ad yok): çantada "eklendiği cihazda" ile "bu cihazdan sildin" karışmasın. V.ic: yedeğe ve eşitlemeye girmez. */
  function silinenler() { var o = V.ic('dosyaSilinen'); return Array.isArray(o) ? o.filter(function (x) { return typeof x === 'string'; }) : []; }
  D.silindiMi = function (id) { return silinenler().indexOf(id) >= 0; };
  function silinenYaz(id, var_) { var L = silinenler().filter(function (x) { return x !== id; }); if (var_) L.push(id); V.ic('dosyaSilinen', L.slice(-100)); }
  D.yokYazi = function (id) { return D.silindiMi(id) ? 'Bu dosyayı bu cihazdan sildin' : 'Bu dosya eklendiği cihazda'; };
  D.sil = function (id) { silinenYaz(id, true); setTimeout(function () { D.liste().then(null, function () { /* yok say */ }); }, SIL_BEKLEME + 500); return silIsaret(id, true); };
  D.geriAl = function (id) { silinenYaz(id, false); return silIsaret(id, false); };
  /* Çanta öğesi bu cihazda var mı ve ilk bayt okunuyor mu? → Promise<'tamam'|'yok'|'bozuk'> */
  D.denetle = function (id) {
    return D.al(id).then(function (m) {
      if (!m) return 'yok';
      return D.oku(id).then(function (b) {
        if (!b || !(b.size > 0)) return 'bozuk';
        return new Promise(function (coz) { try { var r = new FileReader(); r.onload = function () { coz(r.result && r.result.byteLength > 0 ? 'tamam' : 'bozuk'); }; r.onerror = function () { coz('bozuk'); }; r.readAsArrayBuffer(b.slice(0, 1)); } catch (e) { coz('bozuk'); } });
      });
    }).then(null, function () { return 'yok'; });
  };

  /* ---------- oynatma ---------- */
  D.oynat = function (id) {
    return Promise.all([D.al(id), D.oku(id)]).then(function (r) {
      var m = r[0], b = r[1];
      if (!m || !b) { ui.bildir('Bu dosya eklendiği cihazda.', { tur: 'uyari' }); return null; }
      var adres = URL.createObjectURL(b), medya = document.createElement(m.tur === 'ses' ? 'audio' : 'video'), mesaj = el('p', { class: 'uyari-satir', role: 'alert', hidden: true }, 'Bu telefon bu dosyayı oynatamıyor.');
      var sonYazim = 0;
      medya.controls = true; medya.preload = 'metadata'; medya.className = 'cd-medya cd-' + m.tur; medya.setAttribute('playsinline', ''); medya.setAttribute('aria-label', m.ad);
      medya.onerror = function () { mesaj.hidden = false; };
      medya.onloadedmetadata = function () { if (m.konum > 2 && medya.duration && m.konum < medya.duration - 3) { try { medya.currentTime = m.konum; } catch (e) { /* yok say */ } } };
      medya.ontimeupdate = function () { var s = Date.now(); if (s - sonYazim > 5000 && medya.currentTime > 0) { sonYazim = s; D.konumYaz(id, medya.currentTime); } };
      medya.onpause = function () { if (medya.currentTime > 0) D.konumYaz(id, medya.ended ? 0 : medya.currentTime); };
      medya.src = adres;
      var p = ui.pencere({ baslik: m.ad, icerik: el('div', { class: 'yigin' }, medya, mesaj, el('p', { class: 'ikincil' }, 'Kaldığın yer saklanır. Dosya yalnız bu cihazdadır.')), genis: m.tur === 'video' });
      p.bitti.then(function () {
        if (medya.currentTime > 0) D.konumYaz(id, medya.ended ? 0 : medya.currentTime);
        try { medya.pause(); medya.removeAttribute('src'); medya.load(); } catch (e) { /* yok say */ }
        try { URL.revokeObjectURL(adres); } catch (e) { /* yok say */ }
      });
      return p;
    }, function () { ui.bildir('Dosya şu an açılamadı.', { tur: 'uyari' }); return null; });
  };

  /* ---------- kart (Yarının çantası ekranı) ---------- */
  function adPencere(m, bitti) {
    var girdi = ui.girdi({ tur: 'text', deger: m.ad, en: AD_EN_COK });
    ui.pencere({ baslik: 'Adını değiştir', icerik: ui.alan('Yeni ad', girdi), eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
      return D.adDegistir(m.id, girdi.value).then(function () { bitti(); }, function () { ui.bildir('Ad değiştirilemedi.', { tur: 'uyari' }); return false; });
    } }] });
  }
  /* kart({degisti: fn}) → öğe. degisti: liste değişince (ekleme, silme, ad) çanta ekranındaki seçim grubunu yenilemek için. */
  D.kart = function (s) {
    s = s || {};
    var kart = el('section', { class: 'kart cd-kart', 'aria-label': 'Yanında olsun' }, ui.baslik('canta', 'Yanında olsun'),
      el('p', 'Kendi ses ya da video dosyanı ekle; internetsiz açılır.'),
      el('p', { class: 'cd-yerel' }, ui.simge('kilit', { boyut: 18 }), el('span', 'Yalnız bu cihazda durur: eşitlenmez, yedeğe girmez, kimseye gitmez.')));
    var uyari = el('p', { class: 'cd-kalici uyari-satir', hidden: true }, 'Telefon yer açarken bu dosyaları silebilir, aslını sakla.');
    var liste = el('ul', { class: 'liste cd-liste' }), durum = el('p', { class: 'ikincil', role: 'status' });
    var girdi = el('input', { type: 'file', class: 'gizli', accept: D.KABUL, multiple: true, tabindex: '-1', 'aria-hidden': 'true' });
    var ekle = ui.dugme('Dosya ekle', { tur: 'ana', simge: 'arti', tikla: function () {
      if (CM.ornekKip) { durum.textContent = 'Örnek masada dosya eklenmez.'; return; }
      girdi.value = ''; girdi.click();
    } });
    var sinirYazi = el('p', { class: 'ikincil' });
    function ciz() {
      D.liste().then(function (L) {
        ui.bosalt(liste);
        L.forEach(function (m) {
          liste.appendChild(el('li', { class: 'cd-oge' },
            el('div', { class: 'cd-ad' }, el('b', m.ad), el('span', { class: 'ikincil' }, (m.tur === 'ses' ? 'Ses' : 'Video') + ' · ' + mbYaz(m.boyut))),
            el('div', { class: 'dugmeler cd-dugme' },
              ui.dugme(m.tur === 'ses' ? 'Dinle' : 'Oynat', { tur: 'ikinci', sinif: 'kucuk', simge: 'oynat', etiket: m.ad + ': ' + (m.tur === 'ses' ? 'dinle' : 'oynat'), tikla: function () { D.oynat(m.id); } }),
              ui.dugme('Adı', { tur: 'sade', sinif: 'kucuk', simge: 'kalem', etiket: m.ad + ': adını değiştir', tikla: function () { adPencere(m, function () { ciz(); if (s.degisti) s.degisti(); }); } }),
              ui.dugme('Sil', { tur: 'sade', sinif: 'kucuk', simge: 'cop', etiket: m.ad + ': sil', tikla: function () {
                D.sil(m.id).then(function () {
                  ciz(); if (s.degisti) s.degisti();
                  ui.bildir('Dosya silindi.', { geriAl: function () { D.geriAl(m.id).then(function () { ciz(); if (s.degisti) s.degisti(); }); } });
                }, function () { ui.bildir('Dosya silinemedi.', { tur: 'uyari' }); });
              } }))));
        });
        if (!L.length) liste.appendChild(el('li', { class: 'ikincil' }, 'Henüz dosya yok.'));
        D.kalici().then(function (v) { uyari.hidden = v || !L.length; });
        D.sinir().then(function (x) { sinirYazi.textContent = 'Kullanılan ' + mbYaz(x.kullanilan) + ' · en çok ' + mbYaz(x.toplam) + ' (tek dosya en çok 300 MB).'; });
      }, function () {
        ui.bosalt(liste);
        liste.appendChild(el('li', { class: 'ikincil' }, CM.ornekKip ? 'Kendi masanda ses ve video eklersin.' : 'Bu tarayıcı dosya saklamaya izin vermiyor.'));
      });
    }
    girdi.addEventListener('change', function () {
      var F = [].slice.call(girdi.files || []), say = 0, mesaj = [];
      girdi.value = '';
      if (!F.length) return;
      ekle.disabled = true; durum.textContent = 'Ekleniyor…';
      F.reduce(function (zincir, f) {
        return zincir.then(function () { return D.ekle(f).then(function (r) { if (r.tamam) say++; else mesaj.push(r.hata); }); });
      }, Promise.resolve()).then(function () {
        ekle.disabled = false;
        durum.textContent = (say ? say + ' dosya eklendi. ' : '') + mesaj.join(' ');
        ciz(); if (s.degisti) s.degisti();
      });
    });
    kart.appendChild(uyari); kart.appendChild(liste); kart.appendChild(el('div', { class: 'dugmeler' }, ekle)); kart.appendChild(girdi); kart.appendChild(durum); kart.appendChild(sinirYazi);
    kart.appendChild(ui.neden('Yalnız ses ve video eklenir.', 'Toplam, cihazındaki boş yerin yarısını ve 1 GB’ı geçmez. Yer yetmezse ne kadar yer gerektiği söylenir; yarım dosya saklanmaz. Tarayıcı yer açarken bu dosyaları silebilir; önemli olanın aslını başka yerde de sakla.', { ad: 'Sınırlar neler?' }));
    ciz();
    return kart;
  };
})();
