/* Kahyon Çalışma Masası · Ders programım (13.12): okulun ya da dershanenin ders programı.
   Öğrenci programın fotoğrafını çeker / seçer (kendi kâğıda yazdığı ya da sınıf grubundaki fotoğraf veya PDF) ve isterse günlere kısaca yazar.
   dersProgrami: {gunler: {'1': 'Matematik, Fizik', … '6': …}, dosya: {id, tur:'resim'|'pdf', ad, tarih} | null}
   Dosya cihazda durur (CM.veri.foto); küçültülmüş kopyası fotopaylas.js ile bağlı cihazlara kilitli taşınır ve yedeğe girer.
   Günlere yazılanlar normal kayıttır: yedeğe girer, eşitleme açıksa diğer cihaza da gider.
   El yazısı otomatik okunmaz (yanlış okuma güveni bozar); öğrenci kendisi yazar, fotoğraf hep yanında durur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui && ui.el, T = ui && ui.tarih, V = CM.veri;
  if (!ui || !V || !CM.ekran) return;
  var P = CM.dersProgrami = CM.dersProgrami || {};

  var ANAHTAR = 'dersProgrami', DOSYA_ID = 'dersprogrami';
  var GUNLER = [['1', 'Pazartesi'], ['2', 'Salı'], ['3', 'Çarşamba'], ['4', 'Perşembe'], ['5', 'Cuma'], ['6', 'Cumartesi']];
  var RESIM_SINIR = 1500000, PDF_SINIR = 4 * 1024 * 1024;

  function kayit() { var k = V.al(ANAHTAR, null); return k && typeof k === 'object' ? k : { gunler: {}, dosya: null }; }
  function yaz(k) { V.koy(ANAHTAR, k); }
  function bosMu(k) { return !k.dosya && !GUNLER.some(function (g) { return String((k.gunler || {})[g[0]] || '').trim(); }); }
  function dersler(k, gun) { return String(((k || kayit()).gunler || {})[String(gun)] || '').split(/[,;\n]+/).map(function (s) { return s.trim(); }).filter(Boolean); }
  function yenile() { CM.ekran.yenile(); }
  P.dosyaId = function () { var d = kayit().dosya; return d && d.id ? d.id : null; };

  /* Fotoğrafı okunur kalacak kadar büyük tutar (en çok 2000 px), JPEG'e çevirir → Promise<data:> */
  function resimSikistir(dosya) {
    return new Promise(function (coz, ret) {
      if (dosya.size > 40 * 1024 * 1024) return ret(new Error('buyuk'));
      var fr = new FileReader();
      fr.onerror = function () { ret(new Error('okunamadi')); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { ret(new Error('okunamadi')); };
        img.onload = function () {
          try {
            var ust = 2000, d = '';
            for (var tur = 0; tur < 3; tur++, ust = Math.round(ust * 0.8)) {
              var o = Math.min(1, ust / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
              c.width = Math.max(1, Math.round(img.naturalWidth * o)); c.height = Math.max(1, Math.round(img.naturalHeight * o));
              var x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
              for (var q = 0.85; q >= 0.55; q -= 0.1) { d = c.toDataURL('image/jpeg', q); if (d.length <= RESIM_SINIR) return coz(d); }
            }
            coz(d);
          } catch (e) { ret(new Error('okunamadi')); }
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(dosya);
    });
  }
  function pdfOku(dosya) {
    return new Promise(function (coz, ret) {
      if (dosya.size > PDF_SINIR) return ret(new Error('buyuk'));
      var fr = new FileReader();
      fr.onerror = function () { ret(new Error('okunamadi')); };
      fr.onload = function () {
        var s = String(fr.result || ''), bas = '';
        try { bas = window.atob(s.slice(s.indexOf(',') + 1).slice(0, 1368)); } catch (e) { bas = ''; }
        if (bas.indexOf('%PDF') < 0) return ret(new Error('okunamadi'));      // adı .pdf olan başka dosya ya da boş dosya, duran programın yerine geçmesin (337)
        coz(s.replace(/^data:[^;,]*/, 'data:application/pdf'));
      };
      fr.readAsDataURL(dosya);
    });
  }
  function pdfMi(dosya) { return /pdf$/i.test(dosya.type || '') || /\.pdf$/i.test(dosya.name || ''); }
  /* Kayıtlı veri PDF mi? (Başka cihazdan büyük PDF’nin ilk sayfası resim olarak gelebilir.) */
  function pdfVeri(v) { return /^data:application\/pdf/.test(String(v || '')); }
  /* 4 MB üstü PDF: ilk sayfası resme çevrilir (programlar çoğunlukla tek sayfa). */
  function buyukPdfResim(dosya) {
    if (typeof CM.pdfResim !== 'function' || dosya.size > 40 * 1024 * 1024) return Promise.reject(new Error('buyuk'));
    return dosya.arrayBuffer().then(function (b) { return CM.pdfResim(new Uint8Array(b), 2000); })
      .then(function (r) { return { veri: r, tur: 'resim' }; }, function () { throw new Error('buyuk'); });
  }

  /* Dosya seçtirir ve kaydeder → Promise<bool> */
  function dosyaSec() {
    return new Promise(function (coz) {
      var inp = el('input', { type: 'file', accept: 'image/*,application/pdf,.pdf', style: 'display:none' });
      inp.addEventListener('change', function () {
        var f = inp.files && inp.files[0]; if (inp.parentNode) inp.parentNode.removeChild(inp);
        if (!f) return coz(false);
        var pdf = pdfMi(f);
        if (!pdf && !/^image\//.test(f.type || '')) { ui.bildir('Bu dosya fotoğraf ya da PDF değil.', { tur: 'uyari' }); return coz(false); }
        var hazir = pdf ? pdfOku(f).then(function (v) { return { veri: v, tur: 'pdf' }; }, function (e) {
          if (!(e && e.message === 'buyuk')) throw e;
          ui.bildir('PDF büyük; ilk sayfası resme çevriliyor…');
          return buyukPdfResim(f).then(function (r) { r.cevrildi = true; return r; });
        }) : resimSikistir(f).then(function (v) { return { veri: v, tur: 'resim' }; });
        hazir.then(function (h) {
          return V.foto.koy(DOSYA_ID, h.veri).then(function (ok) {
            if (!ok) { ui.bildir('Program kaydedilemedi: cihazda yer kalmamış olabilir.', { tur: 'uyari' }); return coz(false); }
            var k = kayit(); k.dosya = { id: DOSYA_ID, tur: h.tur, ad: String(f.name || '').slice(0, 80), tarih: T.bugun() }; yaz(k);
            ui.bildir(h.cevrildi ? 'Ders programın eklendi (PDF\'in ilk sayfası).' : 'Ders programın eklendi.'); coz(true);
          });
        }, function (e) {
          ui.bildir(e && e.message === 'buyuk' ? (pdf ? (navigator.onLine === false ? 'Bunun için bir kez internet gerekir. Bağlanınca yeniden dene.' : 'Bu PDF açılamadı. Programın ekran görüntüsünü ya da fotoğrafını ekleyebilirsin.') : 'Fotoğraf çok büyük.') : 'Dosya okunamadı.', { tur: 'uyari' });
          coz(false);
        });
      });
      document.body.appendChild(inp); inp.click();
    });
  }
  function dosyaKaldir() {
    return ui.onayla ? ui.onayla({ baslik: 'Program fotoğrafı kaldırılsın mı?', metin: 'Fotoğraf ya da PDF bu cihazdan silinir. Günlere yazdıkların kalır.', evet: 'Kaldır', tehlike: true }) : Promise.resolve(window.confirm('Program fotoğrafı kaldırılsın mı?'));
  }

  /* Programı tam ekranda gösterir (fotoğraf: yakınlaştırılabilir; PDF: cihazın kendi görüntüleyicisi). */
  P.ac = function () {
    var k = kayit();
    if (!k.dosya) { CM.ekran.git('dersprogrami'); return; }
    V.foto.al(k.dosya.id).then(function (veri) {
      if (!veri) { ui.bildir('Program dosyası bu cihazda yok. Bu cihazdan da ekleyebilirsin.', { tur: 'uyari' }); CM.ekran.git('dersprogrami'); return; }
      if (pdfVeri(veri)) {
        try {
          var b = atob(veri.split(',')[1] || ''), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
          var adres = URL.createObjectURL(new Blob([u], { type: 'application/pdf' }));
          var w = window.open(adres, '_blank'); if (!w) window.location.href = adres;
          setTimeout(function () { URL.revokeObjectURL(adres); }, 60000);
        } catch (e) { ui.bildir('PDF açılamadı.', { tur: 'uyari' }); }
        return;
      }
      var buyuk = false, img = el('img', { class: 'dp-resim', src: veri, alt: k.dosya.tur === 'pdf' ? 'Ders programı PDF\'inin ilk sayfası' : 'Ders programının fotoğrafı' });
      var kap = el('div', { class: 'dp-resim-kap' }, img);
      var p = ui.pencere({ baslik: 'Ders programım', genis: true, icerik: [kap, el('p', { class: 'ikincil' }, 'Yalnız senin cihazlarında durur.')],
        eylemler: [{ ad: 'Büyüt / küçült', tikla: function () { buyuk = !buyuk; kap.classList.toggle('buyuk', buyuk); return false; } }, { ad: 'Kapat', tur: 'ana' }] });
      img.addEventListener('click', function () { buyuk = !buyuk; kap.classList.toggle('buyuk', buyuk); });
      return p;
    });
  };

  /* ════════ Bugün kartı: yalnız program eklendiyse ════════ */
  P.bugunKart = function () {
    var k = kayit(); if (bosMu(k)) return null;
    var simdi = new Date(), gun = simdi.getDay(), aksam = simdi.getHours() >= 16;
    var bugunL = dersler(k, gun), yarin = (gun + 1) % 7, yarinL = dersler(k, yarin);
    var satirlar = [];
    if (bugunL.length) satirlar.push(el('p', el('b', 'Bugün okulda: '), bugunL.join(', ')));
    else if (GUNLER.some(function (g) { return dersler(k, g[0]).length; })) satirlar.push(el('p', { class: 'ikincil' }, gun === 0 ? 'Bugün okul yok. İyi dinlen.' : 'Bugün için programda ders yazılı değil.'));
    if ((aksam || !bugunL.length) && yarinL.length) satirlar.push(el('p', el('b', 'Yarın: '), yarinL.join(', ')));
    if (bugunL.length && aksam) satirlar.push(el('p', { class: 'ikincil' }, 'Bugün gördüğün derslerden birine 15 dakika tekrar, yarın derste her şeyi daha kolay hatırlamana yardım eder.'));
    return ui.kart('Ders programım', satirlar.length ? satirlar : el('p', { class: 'ikincil' }, 'Programın burada; dokununca tam ekran açılır.'),
      el('div', { class: 'dugmeler' },
        k.dosya ? ui.dugme('Programı aç', { tur: 'ana', simge: 'takvim', tikla: P.ac }) : null,
        ui.dugme('Düzenle', { tur: 'ikinci', simge: 'kalem', tikla: function () { CM.ekran.git('dersprogrami'); } })));
  };

  /* ════════ ekran ════════ */
  function dosyaKarti(k) {
    var ic = el('div', { class: 'dp-dosya' });
    if (!k.dosya) {
      ic.appendChild(ui.bos({ simge: 'takvim', baslik: 'Ders programını ekle', metin: 'Kâğıda yazdığın programın fotoğrafını çek ya da sınıf grubundaki fotoğrafı / PDF\'i seç.',
        eylem: { ad: 'Fotoğraf ya da PDF ekle', tikla: function () { dosyaSec().then(function (ok) { if (ok) yenile(); }); } } }));
      return ui.kart('Programın', ic);
    }
    var on = el('div', { class: 'dp-on' });
    V.foto.al(k.dosya.id).then(function (veri) {
      if (veri && pdfVeri(veri)) on.appendChild(ui.satir({ simge: 'not', baslik: k.dosya.ad || 'Ders programı (PDF)', alt: 'PDF · dokununca açılır', tikla: P.ac, etiket: 'Ders programı PDF dosyasını aç' }));
      else if (veri) {
        on.appendChild(el('button', { type: 'button', class: 'dp-kucuk', 'aria-label': 'Ders programını tam ekran aç', onclick: P.ac }, el('img', { src: veri, alt: 'Ders programının fotoğrafı' })));
        if (k.dosya.tur === 'pdf') on.appendChild(el('p', { class: 'ikincil' }, 'PDF\'in ilk sayfası. Tamamı eklendiği cihazda.'));
      } else on.appendChild(ui.bilgi('Program henüz bu cihaza gelmedi. Biraz sonra yeniden bak ya da bu cihazdan ekle.', 'uyari'));
    });
    return ui.kart('Programın', on,
      el('div', { class: 'dugmeler' },
        ui.dugme('Tam ekran aç', { tur: 'ana', simge: 'goz', tikla: P.ac }),
        ui.dugme('Değiştir', { tur: 'ikinci', simge: 'yukle', tikla: function () { dosyaSec().then(function (ok) { if (ok) yenile(); }); } }),
        ui.dugme('Kaldır', { tur: 'sade', simge: 'cop', tikla: function () {
          dosyaKaldir().then(function (evet) { if (!evet) return; V.foto.sil(k.dosya.id); var y = kayit(); y.dosya = null; yaz(y); ui.bildir('Program fotoğrafı kaldırıldı.'); yenile(); });
        } })));
  }
  function gunKarti(k) {
    var alanlar = {};
    var liste = el('div', { class: 'dp-gunler' }, GUNLER.map(function (g) {
      var id = 'dp-gun-' + g[0];
      alanlar[g[0]] = ui.girdi({ id: id, deger: (k.gunler || {})[g[0]] || '', yer: g[0] === '6' ? 'Dershane, etüt' : (V.al('profil', {}) || {}).program === 'lgs' ? 'Matematik, Türkçe' : 'Matematik, Fizik', en: 160, autocomplete: 'off' });
      return el('div', { class: 'dp-gun' }, el('label', { for: id }, g[1]), alanlar[g[0]]);
    }));
    function kaydet() {
      var y = kayit(), vardi = Object.keys(y.gunler || {}).length > 0; y.gunler = {};
      GUNLER.forEach(function (g) { var v = String(alanlar[g[0]].value || '').replace(/\s+/g, ' ').trim().slice(0, 160); if (v) y.gunler[g[0]] = v; });
      var bos = !Object.keys(y.gunler).length;
      if (bos && !vardi) { ui.bildir('Önce en az bir güne ders yaz.', { tur: 'uyari' }); try { alanlar[GUNLER[0][0]].focus(); } catch (e) { /* yok say */ } return; }
      yaz(y); ui.bildir(bos ? 'Günler temizlendi.' : 'Günler kaydedildi. Bugün ekranında görünecek.'); yenile();
    }
    return ui.kart('Günlere yaz (isteğe bağlı)',
      el('p', { class: 'ikincil' }, 'Yazarsan Bugün ekranı “Bugün okulda: …” der; akşam da yarının derslerini gösterir. Dersleri virgülle ayır.'),
      liste,
      el('div', { class: 'dugmeler' }, ui.dugme('Kaydet', { tur: 'ana', simge: 'tik', tikla: kaydet })));
  }
  function gunOzet(k) { var n = Object.keys(k.gunler || {}).length; return n ? n + '\u00a0gün yazılı' : 'Henüz yazılmadı'; }
  function ciz(kap) {
    var k = kayit();
    var sol = el('div', { class: 'dp-kol' }, dosyaKarti(k)), sag = el('div', { class: 'dp-kol' }, CM.acilir.kart(gunKarti(k), { ekran: 'dersprogrami', kod: 'gunler', ilk: true, ozet: gunOzet(k) }));
    var nd = ui.kart('Nerede durur?', ui.bilgi(ui.neden('Yalnız senin cihazlarında durur; biz göremeyiz.', 'Cihazların bağlıysa fotoğraf ya da PDF ve günlere yazdıkların kilitli taşınır. Büyük PDF\'in ilk sayfası resme çevrilip taşınır.'))); nd.classList.add('dp-nerede'); sol.appendChild(nd);      // kısa sütunun altı boş kalmaz; telefonda en sonda durur (css: .dp-nerede)
    kap.appendChild(el('div', { class: 'izgara iki dp' }, sol, sag));
  }

  CM.ekran.kaydet({ kod: 'dersprogrami', ad: 'Ders programım', kisaAd: 'Program', simge: 'program', sira: 54, grup: 'daha', bolum: 'Çalışma', ciz: ciz });
})();
