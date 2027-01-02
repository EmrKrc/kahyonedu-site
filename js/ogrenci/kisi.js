/* Kahyon Çalışma Masası · profiller (madde 13: kardeşler aynı telefonda).
   Veri katmanı CM.veri.kisi (veri.js): her profilin kayıtları, fotoğrafları, yedeği, odak oturumu ve mektupları AYRI DB'dedir.
   Bu dosya: açılışta "Kim çalışıyor?" kapısı, 4 haneli şifre (kodda PIN), Ayarlar › "Bu cihazdaki profiller" kartı, üst çubukta profil adı.
   13.12: profil sistemi açıkken HER profilin şifresi ZORUNLU; "kilidi kaldır" yok. Şifresiz eski profil kapıda önce şifre belirler.
   Şifre şifreleme DEĞİLDİR; yalnız masayı açarken merak ya da yanlışlıkla bakmayı engeller (ekranda da böyle yazılır). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri, K = V.kisi;

  var KILIT_NOT = 'Şifre yalnız masayı açarken sorulur. Unutursan açma kodunla hemen, kodun yoksa 7 gün bekleyerek yenilersin.';
  var KILIT_AYRINTI = 'Şifre dosyaları şifrelemez; kayıtların bu cihazın tarayıcısında durur. Şifre, kardeşinin ya da bir başkasının yanlışlıkla bakmasını engeller. Gerçek gizlilik için cihazının ekran kilidini de kullan.';
  var BASIT = 'Bu şifre kolay tahmin edilir; başka bir şifre seç.';

  /* Kapı tercihleri (yalnız bu cihazda, profil kayıtlarının dışında):
     SON_ANAHTAR = {profilId: 'YYYY-AA-GG'} profilin son açıldığı gün (kapıda "Son: dün" yazısı için).
     ATLA_ANAHTAR = '1' → "Her açılışta sorma, son profille aç": kapı profil listesini atlar, son profilin ŞİFRE ekranıyla açılır. Şifre her zaman sorulur. */
  var SON_ANAHTAR = 'cm2_kapi_son', ATLA_ANAHTAR = 'cm2_kapi_atla', LISTE_ISTE = 'cm-kapi-liste';
  function sonOku() { try { var o = JSON.parse(window.localStorage.getItem(SON_ANAHTAR) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function sonYaz(id) {
    try {
      var o = sonOku(), var_ = {}, y = {};
      K.liste().forEach(function (p) { var_[p.id] = true; });
      Object.keys(o).forEach(function (k) { if (var_[k] && typeof o[k] === 'string') y[k] = o[k]; });   // silinen profilin kaydı kalmasın
      y[id] = ui.tarih.bugun();
      window.localStorage.setItem(SON_ANAHTAR, JSON.stringify(y));
    } catch (e) { /* yok say */ }
  }
  function sonMetin(p, son) {
    var t = son[p.id], L = [];
    if (typeof t === 'string' && ui.tarih.gecerli(t) && t <= ui.tarih.bugun()) L.push('Son: ' + ui.tarih.goreli(t));
    if (!p.kilitli) L.push('Önce şifre belirlenir');
    if (CM.sifreAc && V.acma.bekleme(p.id)) L.push('Şifre yenileme bekliyor');
    return L.join(' · ') || 'Şifre ile açılır';
  }
  function atlaAcik() { try { return window.localStorage.getItem(ATLA_ANAHTAR) === '1'; } catch (e) { return false; } }
  function atlaYaz(a) { try { if (a) window.localStorage.setItem(ATLA_ANAHTAR, '1'); else window.localStorage.removeItem(ATLA_ANAHTAR); } catch (e) { /* yok say */ } }
  /* "Profil değiştir" ile gelindiyse liste gösterilir (bir kez). */
  function listeIstendi() { try { var v = window.sessionStorage.getItem(LISTE_ISTE) === '1'; window.sessionStorage.removeItem(LISTE_ISTE); return v; } catch (e) { return false; } }

  /* 4 haneli şifre alanı: yalnız rakam, şifre yöneticisi önermesin, ekran okuyucu etiketi. */
  function sifreGirdi(etiket, ilk) {
    var g = ui.girdi({ tur: 'password', inputmode: 'numeric', pattern: '[0-9]*', en: 4, autocomplete: 'off', 'aria-label': etiket });
    if (ilk) g.setAttribute('data-ilk-odak', '1');
    return g;
  }
  function temizle(g, hata) { g.addEventListener('input', function () { g.value = g.value.replace(/\D/g, '').slice(0, 4); if (hata) hata.textContent = ''; }); }
  /* Yeni şifre + tekrar denetimi: hata metni ya da null */
  function yeniSifreHata(a, b) {
    if (!K.pinGecerli(a)) return 'Şifre tam 4 rakam olmalı.';
    if (K.pinBasit(a)) return BASIT;
    if (a !== b) return 'İki şifre aynı değil.';
    return null;
  }
  /* "Parmak izi / yüzle aç" (isteğe bağlı; js/cekirdek/bio.js + K.bioDene). Kayıt yalnız bu cihazda durur; şifre her zaman yedektir. */
  var BIO_AD = 'Parmak izi / yüzle aç', BIO_UYARI = 'Bu cihaza parmak izi ya da yüzü kayıtlı herkes masanı açabilir ve şifreni yenileyebilir. Şifren yedek olarak kalır.';
  function bioKullanilir(p) { return !!(p && p.kilitli && p.bio && CM.bio && CM.bio.var() && !K.bioKapali(p.id)); }
  /* Profil resmi (isteğe bağlı; js/cekirdek/profilresim.js + K.resim): ikon ya da fotoğraf; yoksa baş harf dairesi. Yalnız bu cihazda durur. */
  var RESIM_NOT = 'Fotoğrafın yalnız senin cihazlarında durur; cihazların bağlıysa kilitli taşınır, biz göremeyiz.';
  function rozet(p, sira, sinif) {
    if (CM.profilResim) return CM.profilResim.rozet(p, sira, sinif);
    return el('span', { class: 'kk-rozet kk-r' + ((sira || 0) % 4) + (sinif ? ' ' + sinif : ''), 'aria-hidden': 'true' }, String(p.ad || '?').trim().charAt(0).toLocaleUpperCase('tr'));
  }
  function resimVar(p) { try { return !!(CM.profilResim && K.resim(p.id)); } catch (e) { return false; } }
  function bekleMetni(sn) { return 'Çok fazla yanlış deneme. ' + sn + ' saniye sonra yeniden dene.'; }
  /* Yanlış sonuç metni; bekleme varsa saniye sayar (hata öğesi canlı güncellenir). */
  var sayacZaman = null;
  function sonucYaz(hata, r, id, yanlis) {
    if (sayacZaman) { clearInterval(sayacZaman); sayacZaman = null; }
    if (r.bekle) {
      hata.textContent = bekleMetni(r.bekle);
      sayacZaman = setInterval(function () {
        var kalan = K.bekleme(id);
        if (!document.contains(hata) || !kalan) { clearInterval(sayacZaman); sayacZaman = null; if (document.contains(hata)) hata.textContent = ''; return; }
        hata.textContent = bekleMetni(kalan);
      }, 1000);
    } else hata.textContent = r.hata || yanlis || 'Şifre yanlış.';
  }

  /* Şifre belirleme penceresi (kapı, Ayarlar ve "Masanı şifreyle koru" ortak). o: {baslik, not, mevcut:{id, ad}|null, ad:'varsayılan ad'|undefined, kisa, tamam(sifre, ad)}.
     o.ad verilirse profil adı alanı da çıkar; o.kisa → uzun kilit notu gösterilmez. tamam {hata} dönerse hata satırına yazılır, pencere açık kalır.
     Şifresiz geçilemez; vazgeç = pencereyi kapat (çağıran ne olacağını bilir). */
  function sifreBelirle(o) {
    var mev = o.mevcut ? sifreGirdi('Şimdiki şifre', true) : null;
    var adG = o.ad != null ? ui.girdi({ tur: 'text', en: 20, deger: String(o.ad).slice(0, 20), autocomplete: 'off', autocapitalize: 'words', 'aria-label': 'Adın' }) : null;
    var a = sifreGirdi(o.mevcut ? 'Yeni şifre, 4 rakam' : 'Yeni şifre, 4 rakam', !mev), b = sifreGirdi('Yeni şifreyi tekrar yaz');
    var hata = el('p', { class: 'kk-hata', role: 'alert' });
    [mev, a, b].forEach(function (g) { if (g) temizle(g, hata); });
    if (adG) adG.addEventListener('input', function () { hata.textContent = ''; });
    var pen = ui.pencere({
      baslik: o.baslik, kapatilabilir: !o.zorunlu,
      icerik: [o.not ? (typeof o.not === 'string' ? el('p', o.not) : ui.neden(o.not[0], o.not[1], { ad: o.not[2] })) : null, adG ? ui.alan('Adın', adG, o.zorunlu ? { ipucu: 'Bu cihazda masanın adı olur; paylaştığın özette de görünür.' } : undefined) : null, mev ? ui.alan('Şimdiki şifre', mev) : null, ui.alan(o.mevcut ? 'Yeni şifre (4 rakam)' : 'Şifre (4 rakam)', a), ui.alan('Şifreyi tekrar yaz', b), hata, o.kisa ? null : ui.bilgi(ui.neden(KILIT_NOT, KILIT_AYRINTI), 'uyari'),
        o.ek ? el('div', { class: 'es-ayri' }, el('p', o.ek.metin), el('div', { class: 'dugmeler' }, ui.dugme(o.ek.ad, { tur: 'ikinci', tikla: function () { pen.kapat(o.ek.deger); } }))) : null],
      eylemler: [o.zorunlu ? null : { ad: 'Vazgeç', tur: 'ikinci', deger: false }, o.geri ? { ad: 'Geri', tur: 'ikinci', tikla: function () { o.geri(); return false; } } : null, { ad: o.zorunlu ? 'Masamı aç' : 'Tamam', tur: 'ana', tikla: function () {
        function git() {
          var h = yeniSifreHata(a.value, b.value);
          if (h) { hata.textContent = h; (h === BASIT || h === 'İki şifre aynı değil.' ? a : a).focus(); return false; }
          return Promise.resolve(o.tamam(a.value, adG ? adG.value : undefined)).then(function (r) {
            if (r && r.hata) { hata.textContent = r.hata; return false; }
            return r;
          });
        }
        if (!mev) return git();
        if (!K.pinGecerli(mev.value)) { hata.textContent = 'Şimdiki şifre 4 rakamdır.'; return false; }
        return K.pinDene(o.mevcut.id, mev.value).then(function (r) {
          if (!r.tamam) { sonucYaz(hata, r, o.mevcut.id, 'Şimdiki şifre yanlış.'); return false; }
          return git();
        });
      } }].filter(Boolean)
    });
    /* Zorunlu kurulum: pencerenin arkasında canlı sahne (kurulumsahne.js); pencere kapanınca kaldırılır. */
    if (o.zorunlu && CM.kurSahne) { pen.dialog.classList.add('kur-ustu'); pen.bitti.then(CM.kurSahne.ac(null, function () { return pen.dialog; })); }
    return pen;
  }
  /* Kapıdan ve Ayarlar'dan: şifreyi kaydet; Promise<bool> (false: pencere açık kalsın) */
  function kaydet(id, sifre) {
    return K.kilitKoy(id, sifre).then(function (r) { if (r.hata) { ui.bildir(r.hata, { tur: 'uyari' }); return false; } return true; });
  }

  /* "Masanı şifreyle koru": şifresiz (profilsiz) masa için. Eşitlemenin hassas işlemlerinden önce ve Ayarlar kartından açılır.
     Kayıtlar taşınmaz (K.temelKoru): şu anki kayıtlar temel profil olur, şifresi kaydedilir; bu oturum açık kalır, sonraki açılışta kapı şifre sorar.
     Promise<bool>: true → masa artık şifreli ve şifre az önce girildi (çağıran işlem kaldığı yerden sürer). */
  function koru(op) {
    var a = K.aktif(); op = op || {};
    if (K.var() && a && a.kilitli) return Promise.resolve(true);
    return sifreBelirle({ baslik: op.baslik || 'Masanı şifreyle koru', not: op.not || 'Eşitleme için masana 4 haneli bir şifre koymalısın; kayıtların olduğu gibi kalır.', ad: (a && a.ad) || 'Benim masam', kisa: true,
      tamam: function (s, ad) {
        return K.temelKoru(ad, s).then(function (r) {
          if (r.hata) return r;
          ui.bildir('Masan artık şifreli. Sonraki açılışta şifren sorulur.');
          kisiDugmeKur(true); otoKilitKur();
          if (CM.ekran && CM.ekran.yenile) CM.ekran.yenile();
          return true;
        });
      } }).bitti.then(function (v) { return v === true; });
  }

  /* Profilsiz masa yok (13.12): şifresiz açılan masa (hiç profil yok ya da tek şifresiz profil) ilk açılışta
     ad + 4 haneli şifreyle kurulur. Kapatılamaz; kayıtlar olduğu gibi kalır (K.temelKoru). Veli/öğretmen sayfalarında yok. */
  var kuruldu = 0;
  function zorunluGerek() {
    if (/\/(veli|ogretmen)\//.test(window.location.pathname || '')) return false;
    var a = K.aktif();
    return !K.var() || !!(a && !a.kilitli);
  }
  function tanitimaDon() { try { window.location.assign(window.location.pathname + '?tanitim'); } catch (e) { /* yok say */ } }
  /* "Masan başka bir cihazında mı?" (1.1): ad ve şifre sorulmadan karekod penceresi açılır (esitle.js · E.ilkGetir); vazgeçilirse bu pencereye dönülür. */
  function zorunluKur() {
    var a = K.aktif(), bagla = !!(CM.esitle && CM.esitle.bekleyenVar && CM.esitle.bekleyenVar());
    /* Bağlama bağlantısı ya da karekodu, masası olmayan bir tarayıcıda açıldı (iPhone'da Kamera uygulaması Safari'yi açar; masa ana ekrandaki uygulamadadır).
       Burada boş bir masa kurdurulmaz; ne yapacağı söylenir (esitle.js: bağlantı hiçbir işlem başlatmaz). */
    if (bagla && !K.var()) {
      var an = CM.esitle.gelenAnlat('yok');
      return ui.pencere({ baslik: an.baslik, kapatilabilir: false, icerik: an.icerik, eylemler: [{ ad: 'Tamam', tur: 'ana', tikla: function () { tanitimaDon(); return false; } }] }).bitti;
    }
    /* İlk kurulumda (henüz hiç profil yokken) Geri: tanıtım sayfasına döner; hiçbir şey kaydedilmemiştir. */
    var ilkKurulum = !K.var();
    /* Sitede seçilen tema (kapı 286, üçüncü tur): tanıtımda ya da sınav sayfasında güneş/ay düğmesiyle seçilen tema cihazın hızlı ayarında durur; masa kurulunca
       masanın boş ayarı onun üstüne yazılıyor, kurulum cihazın temasıyla açılıyordu. Masa İLK kez ve BOŞ kurulurken (profil yok, kayıt yok, ayarda tema yok; öbür
       cihazdan getirme değil) seçim masanın ayarına yazılır (ayarlar.tema: Ayarlar › Görünüm ile aynı alan). Var olan masanın ayarına dokunulmaz. */
    var siteTema = null;
    try {
      var ht = V.hizli.al('tema', 'oto');
      if (ilkKurulum && /^(acik|koyu|kontrast)$/.test(ht)) siteTema = ht;
    } catch (e) { siteTema = null; }
    return sifreBelirle({ zorunlu: true, kisa: true, ad: (a && a.ad) || (V.al('profil', {}) || {}).takmaAd || '',
      geri: ilkKurulum ? tanitimaDon : null,
      ek: !ilkKurulum || !(CM.esitle && CM.esitle.ilkGetir && CM.esitle.destek) ? null : { metin: 'Masan başka bir cihazında mı?', ad: 'Başka cihazımda var', deger: 'getir' },
      baslik: 'Masanı kur',
      not: ['Adını ve 4 haneli bir şifre yaz; masan yalnız senin için açılır.', 'Kayıtların silinmez. Masan kurulunca Ayarlar’dan bir şifre açma kodu al: şifreni unutursan o kodla hemen yenisini koyarsın. Kodun yoksa 7 gün beklersin.', 'Şifremi unutursam'],
      tamam: function (s, ad) {
        var temaYaz = null;   // masa şu an boş mu: profil eklenmeden ÖNCE bakılır (kayıtlar bu ana kadar okunmuştur)
        try { if (siteTema && !V.masaVar() && !(V.al('ayarlar', {}) || {}).tema) temaYaz = siteTema; } catch (e) { temaYaz = null; }
        return K.temelKoru(ad, s).then(function (r) {
          if (r.hata) return r;
          kuruldu = Date.now();
          if (temaYaz) { try { var ts = V.degistir('ayarlar', function (x) { if (!x.tema) x.tema = temaYaz; }, {}); if (ts && ts.catch) ts.catch(function () { /* yazılamadı: masa cihazın temasıyla açılır */ }); } catch (e) { /* yok say */ } }
          /* Masa GERÇEKTEN kuruldu: işaret yokken ya da kişi bu oturumda masayı bilerek seçtiyse ('cm-masa-onay') bu cihaz masayla açılır. Başka yolla seçilmiş bir rolü değiştirmez. */
          if (CM.rol && (!CM.rol.al() || CM.rol.masaOnay.var())) CM.rol.yaz('masa');
          return true;
        });
      } }).bitti.then(function (v) {
        /* Cihazda adı konmamış eski bir masa varsa gelen masa onunla birleşir: önce "Bu masa benim" sorulur (ilk ekrandaki yolla aynı; karsilama.js). */
        if (v === 'getir') return (V.masaVar() && CM.rol && CM.rol.adsizSor && !CM.rol.adsizOnay ? CM.rol.adsizSor() : Promise.resolve(true)).then(function (benim) { if (!benim) return false; if (CM.rol && V.masaVar()) CM.rol.adsizOnay = true; return CM.esitle.ilkGetir(); }).then(function (geldi) { return geldi ? new Promise(function () { /* sayfa masayla yeniden açılıyor */ }) : zorunluKur(); });
        if (zorunluGerek()) return zorunluKur();      // kurulmadan geçilemez
        kisiDugmeKur(true); otoKilitKur();
      });
  }
  /* Son koruma (22.12): "Masanı kur" açılmadan önce, HER yoldan (tarayıcı dahil). Cihazda profil yokken veli ya da öğretmen kaydı (ya da rolü) varsa:
     adı konmamış eski masa varsa "Bu masa benim" denmeden, masa yoksa "Masamı aç" denmeden pencere açılmaz. Velinin adı ve şifresi çocuğun kayıtlarına konmaz.
     Aynı soru bu sayfada (ya da "Kendi masanız" için bu oturumda) zaten yanıtlandıysa yeniden sorulmaz. Hiçbir kayıt yazılmaz, yalnız okunur. → Promise<bool> */
  function masaKorumasi() {
    var R = CM.rol, V = CM.veri;
    if (!R || CM.ornekKip || K.var() || !V || !V.hazirla) return Promise.resolve(true);
    var bagla = !!(CM.esitle && CM.esitle.bekleyenVar && CM.esitle.bekleyenVar());
    return V.hazirla().then(function () {
      if (V.kalici === false) return true;
      var r = R.al(), veli = R.kayitVar('veli'), ogretmen = R.kayitVar('ogretmen');
      if (!(r === 'veli' || r === 'ogretmen' || veli || ogretmen)) return true;
      function don() {
        var nere = r === 'veli' || r === 'ogretmen' ? r : (veli && !ogretmen ? 'veli' : ogretmen && !veli ? 'ogretmen' : null);
        try { if (nere) window.location.replace((CM.KOK || './') + nere + '/'); else window.location.assign(window.location.pathname + '?tanitim'); } catch (e) { /* yok say */ }
        return new Promise(function () { /* sayfa değişiyor: pencere açılmaz */ });
      }
      if (V.masaVar()) {
        if (R.adsizOnay) return true;
        return R.adsizSor().then(function (benim) { if (!benim) return don(); R.adsizOnay = true; return true; });
      }
      if (bagla || R.masaOnay.var()) return true;
      return R.kendiMasaSor(true).then(function (evet) { if (!evet) return don(); R.masaOnay.yaz(); return true; });
    }, function () { return true; });
  }
  /* ---------- açılış kapısı ---------- */
  function kapiGerekirse() {
    if (!K.bekliyor()) return zorunluGerek() ? masaKorumasi().then(function () { return zorunluKur(); }) : Promise.resolve();
    return new Promise(function (coz) {
      var inertler = [document.getElementById('acilis'), document.getElementById('uygulama')].filter(Boolean);
      var kok = el('div', { id: 'kisiKapi', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'kkBaslik' });
      var secili = null, ic = el('div', { class: 'kk-ic' }), not = '', bioOto = false;
      var sahneKaldir = CM.kurSahne ? CM.kurSahne.ac(kok, function () { return ic; }) : (CM.sahne ? CM.sahne.ekle(kok) : null);
      kok.appendChild(ic);
      function bitir() {
        if (sayacZaman) { clearInterval(sayacZaman); sayacZaman = null; }
        if (sahneKaldir) sahneKaldir();
        if (kok.parentNode) kok.parentNode.removeChild(kok);
        inertler.forEach(function (e) { e.removeAttribute('inert'); });
        var acilan = K.aktif(); if (acilan) { sonYaz(acilan.id); if (CM.sifreAc) setTimeout(function () { CM.sifreAc.haber(acilan.id); }, 900); }
        coz();
      }
      /* Bekleme satırı tek başına yenilenir: ekran yeniden kurulursa klavye odağı "Şifremi unuttum"dan düşer. */
      var bekliyorSatir = null;
      function bekliyorCiz() { var y = secili && CM.sifreAc ? CM.sifreAc.durum(secili.id) : ''; if (!bekliyorSatir) return; bekliyorSatir.textContent = y ? y + '. Şifreni yazarsan iptal olur.' : ''; bekliyorSatir.hidden = !y; }
      function ciz() {
        ui.bosalt(ic);
        var L = K.liste();
        var kutu = el('div', { class: 'kk-kutu' },
          el('h1', { id: 'kkBaslik', tabindex: '-1' }, 'Kim çalışıyor?'),
          /* Rol değiştir (22.12): masaların üstünde, iki görünümde de (liste ve şifre) başlığın hemen altında; kaydırmadan görünür. */
          CM.rol ? el('div', { class: 'kk-rol', role: 'group', 'aria-labelledby': 'kkRolBaslik' },
            el('h2', { id: 'kkRolBaslik', class: 'kk-rol-baslik' }, 'Rol değiştir'),
            el('div', { class: 'kk-rol-sira' },
              el('button', { type: 'button', class: 'dugme ikinci kk-rol-d', onclick: function () { CM.rol.sec('veli', { kapidan: true }); } }, 'Veli masası'),
              el('button', { type: 'button', class: 'dugme ikinci kk-rol-d', onclick: function () { CM.rol.sec('ogretmen', { kapidan: true }); } }, 'Öğretmen masası'))) : null,
          secili ? null : el('p', { class: 'kk-aciklama' }, 'Bu cihazı başka biriyle paylaşıyorsan her biriniz kendi masasını açar.'));
        if (!secili) {
          var ul = el('ul', { class: 'kk-liste' }), son = sonOku();
          L.forEach(function (p, i) {
            ul.appendChild(el('li', el('button', { type: 'button', class: 'dugme ikinci kk-profil', onclick: function () { sec(p); } },
              rozet(p, i),
              el('span', { class: 'kk-govde' }, el('span', { class: 'kk-ad' }, p.ad), el('small', { class: 'kk-son' }, sonMetin(p, son))),
              el('span', { class: 'kk-kilit', 'aria-hidden': 'true' }, ui.simge('kilit', { boyut: 18 })))));
          });
          kutu.appendChild(ul);
          if (L.some(function (p) { return p.kilitli; })) {
            kutu.appendChild(el('div', { class: 'kk-secenek' },
              el('span', { class: 'kk-secenek-metin' }, el('span', 'Her açılışta sorma, son profille aç'), el('small', 'Şifren yine sorulur.')),
              ui.anahtar({ acik: atlaAcik(), etiket: 'Her açılışta sorma, son profille aç. Şifren yine sorulur.', degisti: atlaYaz })));
          }
          kutu.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Yeni profil', { tur: 'sade', simge: 'arti', tikla: function () { yeniProfil(false); } })));
          if (CM.esitle && CM.esitle.destek) kutu.appendChild(el('p', { class: 'ikincil' }, el('button', { type: 'button', class: 'dugme sade kucuk', onclick: function () { yeniProfil(true); } }, 'Başka cihazımdaki masamı getir')));
        } else {
          var pin = sifreGirdi(secili.ad + ' profili için 4 haneli şifre', true);
          var hata = el('p', { class: 'kk-hata', role: 'alert' }, not); not = '';
          var acBtn = ui.dugme('Aç', { tur: 'ana', tikla: dene });
          var sira = false;
          /* Görsel şifre noktaları (süs): gerçek değer yalnız alandadır; noktalar yalnız kaç hane yazıldığını gösterir. */
          var noktalar = el('div', { class: 'kk-noktalar', 'aria-hidden': 'true' }, [0, 1, 2, 3].map(function () { return el('span', { class: 'kk-nokta' }); }));
          function noktaCiz(n) { Array.prototype.forEach.call(noktalar.children, function (d, i) { d.classList.toggle('dolu', i < n); }); }
          function sars() { noktalar.classList.remove('kk-sars'); void noktalar.offsetWidth; noktalar.classList.add('kk-sars'); }
          function girBasari() {
            var azalt = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            noktalar.classList.add('kk-tamam'); kutu.classList.add('kk-acildi');
            if (azalt) { bitir(); return; }
            setTimeout(bitir, 420);
          }
          function dene() {
            if (sira) return;
            if (!K.pinGecerli(pin.value)) { hata.textContent = 'Şifre 4 rakamdır.'; sars(); pin.focus(); return; }
            sira = true;
            var girilen = pin.value; pin.value = ''; noktaCiz(4);          // şifre doğrulamaya gider gitmez alandan silinir (noktalar dolu kalır)
            var pr = K.pinDene(secili.id, girilen); girilen = null;
            pr.then(function (r) {
              sira = false;
              if (r.tamam && !r.sifresiz) { if (K.sec(secili.id, true)) girBasari(); return; }
              sonucYaz(hata, r.tamam ? { hata: 'Önce şifre belirlenmeli.' } : r, secili.id, CM.sifreAc ? CM.sifreAc.yanlis(secili.id) : 'Şifre yanlış.');
              noktaCiz(0); sars();
              pin.focus();
            });
          }
          pin.addEventListener('input', function () { pin.value = pin.value.replace(/\D/g, '').slice(0, 4); noktaCiz(pin.value.length); if (!K.bekleme(secili.id)) hata.textContent = ''; if (pin.value.length === 4) dene(); });
          pin.addEventListener('keydown', function (o) { if (o.key === 'Enter') { o.preventDefault(); dene(); } });
          kutu.appendChild(el('p', { class: 'kk-kim' }, resimVar(secili) ? rozet(secili, 0) : null, el('span', el('b', secili.ad), ' profilinin şifresini yaz.')));
          kutu.appendChild(noktalar);
          kutu.appendChild(ui.alan('4 haneli şifre', pin));
          kutu.appendChild(hata);
          var kalan = K.bekleme(secili.id);
          if (kalan) sonucYaz(hata, { bekle: kalan }, secili.id);
          bekliyorSatir = el('p', { class: 'ikincil sa-bekliyor' }); kutu.appendChild(bekliyorSatir); bekliyorCiz();
          kutu.appendChild(el('div', { class: 'dugmeler' }, acBtn, ui.dugme('Geri', { tur: 'ikinci', tikla: function () { secili = null; ciz(); } })));
          /* Parmak izi / yüzle aç: yalnız bu profilde kayıt varsa. Doğrulanırsa şifre girilmiş gibi açılır (K.sec); doğrulanmazsa hiçbir şey açılmaz, şifre alanı odakta kalır. */
          if (bioKullanilir(secili)) {
            var bioP = secili, bioKutu = el('div', { class: 'dugmeler kk-bio' }), bioBtn = ui.dugme(BIO_AD, { tur: 'ikinci', simge: 'kilit', tikla: function () { bioIste(); } });
            bioKutu.appendChild(bioBtn); kutu.appendChild(bioKutu);
            var bioIste = function () {
              if (sira || bioBtn.disabled) return;
              bioBtn.disabled = true;
              K.bioDene(bioP.id).then(function (r) {
                if (secili !== bioP || !document.contains(bioBtn)) return;       // bu arada "Geri" denmiş ya da ekran yeniden çizilmiş: hiçbir şey açılmaz
                if (r.tamam) { if (K.sec(bioP.id, true)) girBasari(); return; }
                bioBtn.disabled = false;
                if (r.kapali) { if (bioKutu.parentNode) bioKutu.parentNode.removeChild(bioKutu); if (!K.bekleme(bioP.id)) hata.textContent = 'Parmak izi ya da yüzle açılamadı. Şifreni yaz.'; }
                else if (!K.bekleme(bioP.id)) hata.textContent = 'Açılamadı. Yeniden dene ya da şifreni yaz.';
                try { pin.focus(); } catch (e) { /* yok say */ }
              });
            };
            if (bioOto) { bioOto = false; setTimeout(function () { if (secili === bioP && document.contains(bioBtn)) bioIste(); }, 0); }   // profil seçilince bir kez kendiliğinden sorar
          }
          bioOto = false;
          kutu.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Şifremi unuttum', { tur: 'sade', tikla: unuttum })));
        }
        ic.appendChild(kutu);
        /* Öğrenci olmayan ya da yanlış yere gelen burada takılmasın: ana sayfa, veli ve öğretmen sayfası tek dokunuş. */
        ic.appendChild(el('nav', { class: 'kk-yol', 'aria-label': 'Başka sayfalar' },
          el('a', { href: (CM.KOK || './') + '?tanitim' }, 'Ana sayfa'), CM.rol ? null : el('a', { href: (CM.KOK || './') + 'veli/' }, 'Veli'), CM.rol ? null : el('a', { href: (CM.KOK || './') + 'ogretmen/' }, 'Öğretmen')));
        var h = kok.querySelector('[data-ilk-odak]') || kok.querySelector('#kkBaslik');
        if (h) { try { h.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      }
      function sec(p) {
        if (!p.kilitli) {
          /* Eski şifresiz profil: şifre belirlenmeden masa açılmaz. Vazgeç profil seçimine döner. */
          sifreBelirle({ baslik: 'Profilin için 4 haneli şifre belirle', not: '“' + p.ad + '” profilini artık şifre koruyacak. Şifreyi kimseyle paylaşma.',
            tamam: function (s) { return kaydet(p.id, s).then(function (ok) { if (!ok) return false; if (K.sec(p.id, true)) bitir(); }); } });
          return;
        }
        secili = p; bioOto = true; ciz();
      }
      /* Şifresini unutan (22.12): kayıt silinmeden yenileme yolları sifreac.js'tedir; silmek en son çaredir.
         Başka profilin şifresiyle sıfırlama YOK (13.12): kardeş, diğerinin şifresini yenileyip kayıtlarını görebilirdi. */
      function unuttum() {
        var p = secili;
        if (!CM.sifreAc) { sil(); return; }      // betik gelmediyse eski yol (kendi SİL onayını ister)
        CM.sifreAc.unuttum({ id: p.id, ad: p.ad,
          bio: bioKullanilir(p) ? function () { return K.bioDene(p.id); } : null,
          getir: K.esitliMi && K.esitliMi(p.id) ? function () { yeniProfil(true); } : null,
          degisti: bekliyorCiz, silAd: 'Profili ve kayıtlarını sil', sil: sil,
          silAlt: 'Silmek “' + p.ad + '” profilinin bütün kayıtlarını kaldırır; diğer profillere dokunulmaz. Yedek dosyan varsa sonra Ayarlar’dan geri yükleyebilirsin.',
          acildi: function () { if (K.sec(p.id, true)) bitir(); } });
        function sil() {
          ui.onayla({ baslik: 'Profil silinsin mi?', metin: el('div', { class: 'yigin sik' }, ui.neden('“' + p.ad + '” profili ve kayıtları bu cihazdan kalıcı silinir. Yedeğin yoksa geri gelmez.', 'Yedek dosyan varsa sonra yedekten geri yükleyebilirsin. Kendi ses ve video dosyaların yedeğe girmez, onlar geri gelmez. Diğer profillere dokunulmaz.'), CM.kayitKoru ? CM.kayitKoru.dosyaUyari(p.id) : null, K.esitliMi && K.esitliMi(p.id) ? el('p', 'Sunucudaki kilitli kopya yerinde kalır; 12 ay kullanılmazsa kendiliğinden silinir. Bağlı başka cihazın varsa kayıtların orada durur.') : null), evet: 'Profili ve kayıtlarını sil', hayir: 'Vazgeç', tehlike: true, yazarak: 'SİL' }).then(function (e) {
            if (!e) return;
            K.sil(p.id).then(function (r) {
              if (r.hata) { ui.bildir(r.hata, { tur: 'uyari' }); return; }
              secili = null;
              if (!K.liste().length) { window.location.reload(); return; }
              ciz();
              ui.bildir('Profil silindi.');
            });
          });
        }
      }
      /* getir: "Başka cihazımdaki masamı getir" — önce yeni profil (ad + şifre), profil açılınca eşitleme kodu sorulur (esitle.js). */
      function yeniProfil(getir) {
        var ad = ui.girdi({ tur: 'text', en: 20, autocomplete: 'off', yer: 'ör. takma ad' }), hata = el('p', { class: 'kk-hata', role: 'alert' });
        var a = sifreGirdi('Yeni profilin şifresi, 4 rakam'), b = sifreGirdi('Şifreyi tekrar yaz');
        temizle(a, hata); temizle(b, hata);
        ui.pencere({
          baslik: getir ? 'Başka cihazımdaki masamı getir' : 'Yeni profil', icerik: [getir ? el('p', 'Önce bu cihazda kayıtların için bir profil aç; sonra bir karekod çıkar, onu öbür cihazınla okutursun.') : null, ui.alan('Profilin adı', ad, { ipucu: 'Boş başlar; diğer profillerin kayıtları görünmez.' }), ui.alan('Şifre (4 rakam)', a), ui.alan('Şifreyi tekrar yaz', b), hata],
          eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: getir ? 'Devam' : 'Oluştur', tur: 'ana', tikla: function () {
            var h = yeniSifreHata(a.value, b.value);
            if (h) { hata.textContent = h; a.focus(); return false; }
            var g = K.adGecerli(ad.value);
            if (g.hata) { hata.textContent = g.hata; ad.focus(); return false; }
            var r = K.ekle(ad.value, null);
            if (r.hata) { hata.textContent = r.hata; ad.focus(); return false; }
            return kaydet(r.id, a.value).then(function (ok) {
              if (!ok) return false;
              if (getir) { try { window.sessionStorage.setItem('cm-bagla-iste', '1'); } catch (e) { /* yok say */ } }
              if (K.sec(r.id, true)) bitir();
            });
          } }]
        });
      }
      inertler.forEach(function (e) { e.setAttribute('inert', ''); });
      document.body.appendChild(kok);
      /* "Son profille aç": liste atlanır, son profilin şifre ekranı gelir (şifresiz geçiş yok; "Geri" listeye döner). */
      if (atlaAcik() && !listeIstendi()) { var sonP = K.liste().filter(function (p) { return p.son && p.kilitli; })[0]; if (sonP) secili = sonP; }
      ciz();
    });
  }

  /* ---------- Ayarlar kartı ---------- */
  function adIste(baslik, eski, tamam) {
    var ad = ui.girdi({ tur: 'text', en: 20, deger: eski || '', autocomplete: 'off' }), hata = el('p', { class: 'kk-hata', role: 'alert' });
    ui.pencere({ baslik: baslik, icerik: [ui.alan('Ad', ad), hata], eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Kaydet', tur: 'ana', tikla: function () { var r = tamam(ad.value); if (r && r.hata) { hata.textContent = r.hata; ad.focus(); return false; } } }] });
  }
  function ekle() {
    var ilk = !K.var(), pa = ilk ? ((V.al('profil', {}) || {}).takmaAd || 'Ben') : null;
    var ilkAd = ui.girdi({ tur: 'text', en: 20, deger: String(pa || '').slice(0, 20), autocomplete: 'off' });
    var yeni = ui.girdi({ tur: 'text', en: 20, autocomplete: 'off', yer: 'ör. takma ad' });
    var s1 = ilk ? sifreGirdi('Şu anki kayıtlarının profili için şifre, 4 rakam') : null, s1b = ilk ? sifreGirdi('Bu şifreyi tekrar yaz') : null;
    var s2 = sifreGirdi('Yeni profilin şifresi, 4 rakam'), s2b = sifreGirdi('Yeni profilin şifresini tekrar yaz');
    var hata = el('p', { class: 'kk-hata', role: 'alert' });
    [s1, s1b, s2, s2b].forEach(function (g) { if (g) temizle(g, hata); });
    ui.pencere({
      baslik: 'Profil ekle',
      icerik: [
        ilk ? ui.bilgi(ui.neden('Şu anki kayıtların ilk profilde aynen kalır; hiçbiri silinmez.', 'Yeni profil boş başlar; ikisi birbirini görmez. Her profil şifreyle açılır.', { ad: 'Ayrıntı' }), 'iyi') : null,
        ilk ? ui.alan('Şu anki kayıtlarının profil adı', ilkAd) : null,
        ilk ? ui.alan('Bu profilin şifresi (4 rakam)', s1) : null,
        ilk ? ui.alan('Bu şifreyi tekrar yaz', s1b) : null,
        ui.alan('Yeni profilin adı', yeni),
        ui.alan('Yeni profilin şifresi (4 rakam)', s2),
        ui.alan('Yeni şifreyi tekrar yaz', s2b), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Profil ekle', tur: 'ana', tikla: function () {
        var h = (ilk && yeniSifreHata(s1.value, s1b.value)) || yeniSifreHata(s2.value, s2b.value);
        if (h) { hata.textContent = h; return false; }
        var r = K.ekle(yeni.value, ilk ? ilkAd.value : null);
        if (r.hata) { hata.textContent = r.hata; return false; }
        var is = [kaydet(r.id, s2.value)];
        if (ilk) is.push(kaydet(K.liste().filter(function (x) { return x.temel; })[0].id, s1.value));
        return Promise.all(is).then(function (o) {
          if (o.indexOf(false) >= 0) return false;
          ui.bildir('Profil eklendi. Geçmek için “Profil değiştir”e bas.');
          CM.ekran.yenile(); kisiDugmeKur();
        });
      } }]
    });
  }
  /* Yalnız "Şifreyi değiştir" (eski şifre sorulur); kilidi kaldırma yok. */
  function kilit(p) {
    sifreBelirle({ baslik: 'Şifreyi değiştir', mevcut: { id: p.id, ad: p.ad }, tamam: function (s) {
      return kaydet(p.id, s).then(function (ok) { if (!ok) return false;
        CM.ekran.yenile();
        if (CM.sifreAc && V.acma.var(p.id)) ui.bildir('Şifre değişti. Eski açma kodun hâlâ çalışır; başkası görmüş olabilirse “Yeni kod al”a bas.', { sure: 0 }); else ui.bildir('Şifre değişti.');
      });
    } });
  }
  function sil(p) {
    function onay() {
      ui.onayla({ baslik: '“' + p.ad + '” profili silinsin mi?', metin: el('div', { class: 'yigin sik' }, ui.neden('Bu profilin bütün kayıtları bu cihazdan kalıcı silinir. Başka yerde kopyası yoksa geri gelmez.', 'Çalışma süreleri, testler, yanlış defteri ve fotoğrafları, notlar, mektuplar ve ayarlar silinir. Kendi ses ve video dosyaların da silinir; yedeğe girmedikleri için geri gelmezler. Diğer profillere dokunulmaz.', { ad: 'Neler silinir?' }), CM.kayitKoru ? CM.kayitKoru.dosyaUyari(p.id) : null, K.esitliMi && K.esitliMi(p.id) ? el('p', 'Sunucudaki kilitli kopya yerinde kalır. Onu da silmek istersen Vazgeç’e bas, profili aç ve önce Ayarlar › Cihazlarım › Daha fazlası › “Bağlantıyı kapat”.') : null), evet: 'Profili ve kayıtlarını sil', hayir: 'Vazgeç', tehlike: true, yazarak: 'SİL' }).then(function (e) {
        if (!e) return;
        K.sil(p.id).then(function (r) { if (r.hata) ui.bildir(r.hata, { tur: 'uyari' }); else { ui.bildir('Profil silindi.'); CM.ekran.yenile(); } });
      });
    }
    if (!p.kilitli) { onay(); return; }
    var pin = sifreGirdi('“' + p.ad + '” profilinin şifresi', true), hata = el('p', { class: 'kk-hata', role: 'alert' });
    temizle(pin, hata);
    ui.pencere({ baslik: '“' + p.ad + '” profilinin şifresi', icerik: [el('p', 'Başka birinin profilini silmeden önce onun şifresi istenir.'), ui.alan('Şifre', pin), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Devam', tur: 'ana', tikla: function () {
        return K.pinDene(p.id, pin.value).then(function (r) { if (!r.tamam) { sonucYaz(hata, r, p.id, 'Şifre yanlış.'); return false; } setTimeout(onay, 80); });
      } }] });
  }
  /* Ayarlar › açık profil satırı: "Parmak izi / yüzle aç" anahtarı. Yalnız cihazda parmak izi / yüz hazırsa (ya da kayıt zaten varsa: kapatılabilsin) çıkar.
     Açarken: önce şimdiki şifre, sonra tek cümlelik uyarı + onay, sonra cihaz sorar. Kapatınca kayıt silinir. */
  function bioSatir(p, li) {
    if (!p.kilitli || !CM.bio) return;
    CM.bio.destek().then(function (hazir) {
      if ((!hazir && !p.bio) || !document.contains(li)) return;
      var acik = !!p.bio, mesgul = false;
      var a = ui.anahtar({ acik: acik, etiket: BIO_AD + '. Şifren yedek olarak kalır.', degisti: function (yeni) {
        a.setAttribute('aria-checked', acik ? 'true' : 'false');          // sonuç belli olana dek eski durumda kalır
        if (mesgul || yeni === acik) return;
        if (!yeni) {
          var r = K.bioSil(p.id);
          if (r.hata) { ui.bildir(r.hata, { tur: 'uyari' }); return; }
          acik = false; a.setAttribute('aria-checked', 'false'); ui.bildir('Kapandı. Masan artık yalnız şifreyle açılır.');
          return;
        }
        mesgul = true;
        bioAc(p).then(function (ok) { mesgul = false; if (ok) { acik = true; a.setAttribute('aria-checked', 'true'); } });
      } });
      li.appendChild(el('div', { class: 'kk-secenek kk-bio-ayar' },
        el('span', { class: 'kk-secenek-metin' }, el('span', BIO_AD), el('small', 'Şifren yedek olarak kalır.')), a));
    });
  }
  /* Promise<bool>: true → kayıt yazıldı. */
  function bioAc(p) {
    var pin = sifreGirdi('“' + p.ad + '” profilinin şifresi', true), hata = el('p', { class: 'kk-hata', role: 'alert' });
    temizle(pin, hata);
    return ui.pencere({ baslik: BIO_AD, icerik: [el('p', 'Önce şifreni yaz.'), ui.alan('Şifre', pin), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: false }, { ad: 'Devam', tur: 'ana', tikla: function () {
        if (!K.pinGecerli(pin.value)) { hata.textContent = 'Şifre 4 rakamdır.'; pin.focus(); return false; }
        var girilen = pin.value; pin.value = '';
        return K.pinDene(p.id, girilen).then(function (r) { if (!r.tamam || r.sifresiz) { sonucYaz(hata, r.tamam ? { hata: 'Önce şifre belirlenmeli.' } : r, p.id, 'Şifre yanlış.'); pin.focus(); return false; } return true; });
      } }] }).bitti.then(function (v) {
        if (v !== true) return false;
        return ui.onayla({ baslik: BIO_AD, metin: BIO_UYARI, evet: 'Aç', hayir: 'Vazgeç' }).then(function (e) {
          if (!e) return false;
          return CM.bio.kaydet().then(function (k) {
            var r = k && !k.hata ? K.bioKoy(p.id, k) : { hata: 1 };
            if (r.hata) { ui.bildir('Açılamadı. Masan şifrenle açılmaya devam eder.', { tur: 'uyari' }); return false; }
            ui.bildir('Tamam. Masanı artık parmak izin ya da yüzünle de açabilirsin.');
            return true;
          });
        });
      });
  }
  /* Profil resmi bağlı cihazlarda aynı kalsın: açık profilin resmi 'profilResmi' kaydına da yazılır (eşitlenen, kilitli taşınan kayıt).
     Başka cihazdan yeni resim gelince bu cihazdaki resim onunla değişir. {resim: {t,k}|{t,v}|null, z: ms} */
  function resimPaylas(id) {
    var a = K.aktif(); if (!a || a.id !== id || !CM.veri.koy) return;
    CM.veri.koy('profilResmi', { resim: K.resim(id) || null, z: Date.now() });
  }
  function resimEsle() {
    var a = K.aktif(); if (!a || !CM.veri.al) return;
    var v = CM.veri.al('profilResmi', null), yerel = K.resim(a.id) || null;
    if (!v || typeof v !== 'object' || !('resim' in v)) { if (yerel) CM.veri.koy('profilResmi', { resim: yerel, z: Date.now() }); return; }
    if (JSON.stringify(yerel) === JSON.stringify(v.resim || null)) return;
    var r = v.resim ? K.resimKoy(a.id, v.resim) : K.resimSil(a.id);
    if (r && !r.hata) { kisiDugmeKur(true); if (CM.ekran && CM.ekran.aktif && CM.ekran.aktif() === 'ayarlar') CM.ekran.yenile(); }
  }
  if (CM.veri && CM.veri.dinle) CM.veri.dinle(function (ad) { if (ad === 'profilResmi' || ad === '*') setTimeout(resimEsle, 0); });
  if (CM.veri && CM.veri.hazirla) CM.veri.hazirla().then(function () { setTimeout(resimEsle, 500); }, function () { });
  /* "Resmini seç": 16 ikondan biri ya da kendi fotoğrafın (cihazda 160×160'a küçültülür). Seçim hemen kaydedilir. */
  function resimSec(p) {
    var PR = CM.profilResim, simdiki = K.resim(p.id), pen, hata = el('p', { class: 'kk-hata', role: 'alert' });
    function bitti(r, ileti) {
      if (r.hata) { hata.textContent = r.hata; return; }
      pen.kapat(true); ui.bildir(ileti); resimPaylas(p.id); CM.ekran.yenile(); kisiDugmeKur(true);
    }
    var izgara = el('div', { class: 'pr-izgara', role: 'group', 'aria-label': 'İkon seç' }, PR.IKONLAR.map(function (x, i) {
      var secili = !!(simdiki && simdiki.t === 'ikon' && simdiki.k === x.kod);
      var b = el('button', { type: 'button', class: 'pr-ikon', 'aria-label': x.ad, title: x.ad, 'aria-pressed': secili ? 'true' : 'false',
        onclick: function () { bitti(K.resimKoy(p.id, { t: 'ikon', k: x.kod }), 'Resmin değişti.'); } }, PR.ikon(x.kod));
      if (secili || (!i && !(simdiki && simdiki.t === 'ikon'))) b.setAttribute('data-ilk-odak', '1');
      return b;
    }));
    var dosya = el('input', { type: 'file', accept: 'image/*', 'aria-label': 'Fotoğraf dosyası', tabindex: '-1' }); dosya.hidden = true;
    var yukle = ui.dugme('Fotoğraf seç', { tur: 'ikinci', tikla: function () { dosya.click(); } });
    dosya.addEventListener('change', function () {
      var f = dosya.files && dosya.files[0];
      if (!f) return;
      hata.textContent = ''; yukle.disabled = true;
      PR.kucult(f).then(function (r) {
        yukle.disabled = false; try { dosya.value = ''; } catch (e) { /* yok say */ }
        if (r.hata) { hata.textContent = r.hata; return; }
        bitti(K.resimKoy(p.id, { t: 'foto', v: r.veri }), 'Fotoğrafın eklendi.');
      });
    });
    pen = ui.pencere({ baslik: 'Resmini seç',
      icerik: [el('h3', { class: 'pr-bas' }, 'İkon seç'), izgara, el('h3', { class: 'pr-bas' }, 'Fotoğraf yükle'),
        el('div', { class: 'dugmeler' }, yukle, dosya), el('p', { class: 'ikincil' }, RESIM_NOT), hata],
      eylemler: [simdiki ? { ad: 'Resmi kaldır', tur: 'sade', tikla: function () { var r = K.resimSil(p.id); if (r.hata) { hata.textContent = r.hata; return false; } ui.bildir('Resim kaldırıldı.'); resimPaylas(p.id); CM.ekran.yenile(); kisiDugmeKur(true); } } : null, { ad: 'Kapat', tur: 'ikinci' }].filter(Boolean) });
  }
  function kart() {
    var L = K.liste();
    var k = el('section', { class: 'kart', id: 'bolum-profiller', 'aria-label': 'Bu cihazdaki profiller' }, ui.baslik('kisi', 'Bu cihazdaki profiller', { tabindex: '-1' }));
    if (CM.rol && !CM.ornekKip) k.appendChild(CM.rol.satir('rol-satir-ust'));   // üstteki ad düğmesi buraya getirir: rol değiştir en üstte (22.12)
    if (!L.length) {
      k.appendChild(ui.neden('Bu cihazda tek kişi var; kardeşin de kullanacaksa ona ayrı profil aç.', 'Kayıtlar, plan, yanlış defteri, soru fotoğrafları ve mektuplar profiller arasında ayrı durur; profiller birbirini görmez. Her profil kendi şifresiyle açılır.', { ad: 'Ayrıntı' }));
      k.appendChild(el('p', { class: 'ikincil' }, 'Profil eklemek şu anki kayıtlarına dokunmaz; onlar “ilk profil” olarak aynen kalır.'));
      k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Profil ekle', { tur: 'ana', simge: 'arti', tikla: ekle })));
      return k;
    }
    var ul = el('ul', { class: 'kk-ayar-liste' });
    L.forEach(function (p, sira) {
      var durum = [p.aktif ? 'Şu an bu profildesin' : null, p.kilitli ? 'Şifreli' : 'Şifre yok · açılırken belirlenir'].filter(Boolean).join(' · ');
      var li;
      ul.appendChild(li = el('li', { class: 'kk-ayar-satir' },
        el('div', { class: 'kk-ayar-kim' }, rozet(p, sira), el('div', { class: 'kk-ayar-ad' }, el('b', p.ad), el('small', durum))),
        el('div', { class: 'dugmeler' }, p.aktif
          ? [ui.dugme('Adı değiştir', { tur: 'sade', sinif: 'kucuk', etiket: p.ad + ' adını değiştir', tikla: function () { adIste('Profilin adı', p.ad, function (ad) { var r = K.adDegistir(p.id, ad); if (!r.hata) { ui.bildir('Ad değişti.'); CM.ekran.yenile(); kisiDugmeKur(true); } return r; }); } }),
            ui.dugme('Şifreyi değiştir', { tur: 'sade', sinif: 'kucuk', simge: 'kilit', etiket: p.ad + ' şifresini değiştir', tikla: function () { kilit(p); } }),
            CM.profilResim ? ui.dugme('Resmini seç', { tur: 'sade', sinif: 'kucuk', etiket: p.ad + ' için resim seç', tikla: function () { resimSec(p); } }) : null]
          : [ui.dugme('Sil', { tur: 'tehlike', sinif: 'kucuk', etiket: p.ad + ' profilini sil', tikla: function () { sil(p); } })])));
      if (p.aktif && p.kilitli && CM.sifreAc) li.appendChild(CM.sifreAc.satir({ id: p.id, dogrula: function (x) { return K.pinDene(p.id, x); }, degisti: function () { CM.ekran.yenile(); } }));
      if (p.aktif) bioSatir(p, li);
    });
    k.appendChild(ul);
    k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Profil ekle', { tur: 'ikinci', simge: 'arti', tikla: ekle }), ui.dugme('Profil değiştir', { tur: 'ana', simge: 'kisi', tikla: function () { kilitleSor(function () { try { window.sessionStorage.setItem(LISTE_ISTE, '1'); } catch (e) { /* yok say */ } kilitle(); }); } })));
    k.appendChild(ui.neden('Yedek ve silme yalnız açık profili kapsar.', 'Her profil kendi yedeğini almalı. Açık profili silmek için önce başka profile geç.', { ad: 'Ayrıntı' }));
    k.appendChild(otoKart());
    k.appendChild(ui.bilgi(ui.neden(KILIT_NOT, KILIT_AYRINTI), 'uyari'));
    return k;
  }

  /* ---------- otomatik kilit ----------
     Masa AYAR dk (5/10/30/60, varsayılan 10) hiç dokunulmazsa ya da sekme/uygulama 5 dk arka planda kalırsa profil yeniden kilitlenir:
     oturum seçimi silinip sayfa yenilenir, ekranda yalnız kapı görünür. Odak sayacı ya da Bugün'deki sayaç çalışırken kilitlenmez; sayaç bitince süre yeniden başlar.
     Video oynarken de kilitlenmez (video.js her oynatıcı iletisinde CM.videoOynuyorZaman yazar): son VIDEO_MS içinde oynadıysa kilit ertelenir;
     video durunca hem "dokunmama" hem "arka plan" süresi videonun son oynadığı andan baştan sayılır. Tam ekran oynatıcıda dokunuşlar masaya
     ulaşmaz (iframe) ama bu sinyal ulaşır; sekme gizliyken zamanlayıcı yavaşlasa da geri dönüşte aynı hesap yapılır (zamanlayıcıya güvenilmez).
     Profil sistemi kapalıysa (tek kullanıcı) hiç çalışmaz. */
  var OTO_ANAHTAR = 'cm2_otokilit', ARKA_DK = 5, ARKA_YAZI_DK = 15, VIDEO_MS = 60000, OTO_SECENEK = [5, 10, 30, 60], sonEtki = Date.now(), arkaBas = 0, otoKur = false;
  function otoDk() { try { var n = +window.localStorage.getItem(OTO_ANAHTAR); return n === 5 || n === 30 || n === 60 ? n : 10; } catch (e) { return 10; } }
  function otoAd(n) { return n === 60 ? '1 saat' : n + '\u00a0dk'; }
  function videoZaman() { var v = +CM.videoOynuyorZaman || 0; return v > 0 && v <= Date.now() + 1000 ? v : 0; }
  /* Saf: su = şimdi, etki = son dokunuş, arka = arka plana geçiş anı (0: önde), video = videonun son oynadığı an (0: yok).
     → {video: şu an oynuyor sayılır (kilit yok), bos: dokunmama süresi, arka: arka planda geçen süre}; ikisi de videonun son oynadığı andan önce başlamaz. */
  function otoSure(su, etki, arka, video) {
    video = video > 0 ? video : 0;
    return { video: !!video && su - video < VIDEO_MS, bos: Math.max(0, su - Math.max(etki || 0, video)), arka: arka ? Math.max(0, su - Math.max(arka, video)) : 0 };
  }
  function otoYaz(n) { try { window.localStorage.setItem(OTO_ANAHTAR, String(n)); } catch (e) { /* yok say */ } }
  /* Bugün'deki çalışma sayacı da sayaçtır (337): işlerken masa kilitlenmez. Unutulmuş sayaç kilidi süresiz kapatmasın: 4 saatten sonra sayılmaz (bugun.js de o sürede "Gerçekte kaç dakika?" diye sorar). */
  function odakSuruyor() {
    try {
      if (CM.odak && CM.odak.calisiyor && CM.odak.calisiyor()) return true;
      var s = CM.veri.al('sayac', null), ms = s && s.t0 ? (+s.gecen || 0) + Date.now() - s.t0 : -1;
      return ms >= 0 && ms < 4 * 3600000;
    } catch (e) { return false; }
  }
  /* Kaydedilmemiş yazı varken kilit iki kat bekler: kilit sayfayı yeniler, yarım yazı kaybolur (23.12). Süre yine dolunca kilitlenir; gizlilik önde. */
  function yaziVar() { try { return !!(CM.yarimYazi && CM.yarimYazi()); } catch (e) { return false; } }
  /* Saf karar: bosMs = son dokunuştan beri, arkaMs = arka planda geçen süre. Sayaç çalışıyorsa asla. */
  function otoKilitGerekli(bosMs, arkaMs, odak, yazi) {
    if (odak) return false;
    return bosMs >= otoDk() * (yazi ? 2 : 1) * 60000 || arkaMs >= (yazi ? ARKA_YAZI_DK : ARKA_DK) * 60000;
  }
  function kilitle() { K.degistir(); }
  /* Kilit sayfayı yeniler. Cihaza saklanamamış kayıt yalnız bu sayfadaysa: kendiliğinden kilit yedek alınana kadar bekler, elle çıkışta önce sorulur (22.12). */
  function kayitRiski() { try { return !!(CM.kayitKoru && CM.kayitKoru.risk && CM.kayitKoru.risk()); } catch (e) { return false; } }
  function kilitleSor(fn) { fn = fn || kilitle; if (CM.kayitKoru && CM.kayitKoru.cikisSor) CM.kayitKoru.cikisSor(fn, 'Yedeksiz çık'); else fn(); }
  function otoKontrol() {
    if (!K.var() || !K.aktif() || K.bekliyor() || kayitRiski()) return;
    var su = Date.now();
    if (odakSuruyor()) { sonEtki = su; if (arkaBas) arkaBas = su; return; }
    var s = otoSure(su, sonEtki, arkaBas, videoZaman());
    if (otoKilitGerekli(s.bos, s.arka, s.video, yaziVar())) kilitle();
  }
  function otoKilitKur() {
    if (otoKur || !K.var() || !K.aktif()) return;
    otoKur = true;
    function etki() { sonEtki = Date.now(); }
    ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll'].forEach(function (a) { window.addEventListener(a, etki, { passive: true, capture: true }); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { arkaBas = Date.now(); return; }
      var gec = arkaBas; arkaBas = 0;
      if (!K.var() || !K.aktif()) return;
      var s = otoSure(Date.now(), Date.now(), gec, videoZaman());
      if (!odakSuruyor() && gec && !kayitRiski() && otoKilitGerekli(0, s.arka, s.video, yaziVar())) { kilitle(); return; }
      sonEtki = Date.now();
    });
    window.addEventListener('pageshow', function (o) { if (o.persisted) otoKontrol(); });
    setInterval(otoKontrol, 10000);
  }
  function otoKart() {
    var sel = el('select', { class: 'girdi', id: 'otoKilitSec', 'aria-label': 'Otomatik kilit süresi' }, OTO_SECENEK.map(function (n) { return el('option', { value: String(n), selected: n === otoDk() }, otoAd(n)); }));
    sel.addEventListener('change', function () { otoYaz(+sel.value); sonEtki = Date.now(); ui.bildir('Otomatik kilit ' + (+sel.value === 60 ? '1 saat.' : sel.value + '\u00a0dakika.')); });
    return el('div', { class: 'kk-oto' }, ui.alan('Otomatik kilit', sel, { ipucu: 'Süre dolunca ya da 5 dakika başka uygulamada kalınca şifre sorulur. Sayaç işlerken ve video oynarken, bir de cihaza saklanamayan kaydın varken sorulmaz. Kaydetmediğin yazı varken daha uzun beklenir; yine de kalkmadan kaydet.' }));
  }

  /* ---------- üst çubukta kim açık ---------- */
  function kisiDugmeKur(yenile) {
    var ust = document.querySelector('.ust'), var_ = document.getElementById('kisiDugme'), a = K.aktif();
    if (!ust) return;
    if (!a || !K.var()) { if (var_) var_.parentNode.removeChild(var_); var kd0 = document.getElementById('kilitDugme'); if (kd0) kd0.parentNode.removeChild(kd0); return; }
    if (var_ && !yenile) return;
    if (var_) var_.parentNode.removeChild(var_);
    ust.appendChild(el('button', { type: 'button', id: 'kisiDugme', class: 'dugme sade', 'aria-label': 'Açık profil: ' + a.ad + '. Profiller ve rol değiştir', title: 'Profiller ve rol değiştir',
      onclick: function () { CM.ekran.git('ayarlar', 'profiller'); } }, resimVar(a) ? rozet(a, 0, 'pr-kucuk') : ui.simge('kisi', { boyut: 20 }), el('span', { class: 'kisi-ad' }, a.ad)));
    /* Çıkış: masayı kilitler, şifre ekranına döner (kayıtlar yerinde kalır). */
    var kd = document.getElementById('kilitDugme'); if (kd) kd.parentNode.removeChild(kd);
    if (a.kilitli) ust.appendChild(el('button', { type: 'button', id: 'kilitDugme', class: 'dugme sade', 'aria-label': 'Çıkış: masayı kilitle', title: 'Çıkış (şifre ekranına dön)',
      onclick: function () { kilitleSor(); } }, ui.simge('kilit', { boyut: 20 }), el('span', { class: 'kisi-ad' }, 'Çıkış')));
  }

  CM.kisi = { yeniKuruldu: function () { return kuruldu && Date.now() - kuruldu < 120000; }, kapi: kapiGerekirse, kart: kart, koru: koru, KILIT_NOT: KILIT_NOT, otoKilitGerekli: otoKilitGerekli, otoSure: otoSure, kilitle: kilitle };
  CM.olay.dinle('ekran', function () { kisiDugmeKur(); otoKilitKur(); });
  CM.olay.dinle('acilis-bitti', function () { kisiDugmeKur(); otoKilitKur(); var a = K.var() ? K.aktif() : null; if (a) sonYaz(a.id); });
})();
