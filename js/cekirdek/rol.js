/* Masadayım · rol (22.12, P7): tek uygulama, üç rol.
   Cihaz geneli işaret: localStorage 'cm2_rol' = 'masa' | 'veli' | 'ogretmen'. Profil kaydı DEĞİLDİR: yedeğe, eşitlemeye, özete ve taşıma
   bağlantısına girmez; "Tüm verimi sil" ve profil silme ona dokunmaz. Yalnız BİLİNÇLİ seçimle yazılır (rol sorusunun yanıtı, "Rol değiştir");
   kendiliğinden yalnız işaret hiç yokken ve cihazda öğrenci masası yokken yazılır (ilk çocuk kartı → veli, ilk sınıf → ogretmen, masa kurulunca → masa).
   Oturum işareti: sessionStorage 'cm-rol-oturum' = '1'. Ana ekrandaki uygulama, rolü veli ya da öğretmen olan cihazda OTURUMDA BİR KEZ o sayfaya
   yönlenir; işaret varken yönlenmez (masaya geçen kişi yenilemede, güncellemede, otomatik kilitte geri atılmaz). Uygulama kapanınca işaret düşer.
   Kök sayfa bu oturumda yönlenmeden masaya geçiyorsa (iş taşıyan adres, tanıtım, kapı) işareti kabuk da yazar: masadaki kişi "Çıkış"ta, otomatik kilitte geri atılmaz.
   '?masa': iş taşıyan adres. Rol yönlendirmesi çalışmaz, masa açılır; işaret yazılır, ad adresten silinir. cm2_rol değişmez.
   Masa onayı: sessionStorage 'cm-masa-onay' = '1'. Kişi bu oturumda bilerek masayı seçti ("Sınava hazırlanıyorum", "Masamı aç") ama masa henüz kurulmadı.
   'masa' işareti masa GERÇEKTEN kurulunca yazılır (kisi.js): "Masanı kur"u yarıda bırakan, sonraki açılışta yine rol sorusunu (ya da kendi sayfasını) görür.
   Adı konmamış eski masa (profil yok, öğrenci kaydı var) ve cihazda veli ya da öğretmen kaydı/rolü varsa "Masanı kur" HİÇBİR yoldan sorusuz açılmaz (kisi.js kapısı).
   Bu dosya index.html'de <head> içinde, defer'siz yüklenir: yönlenme, masanın bütün dosyaları inmeden yapılır. veli/ ve ogretmen/ sayfalarında defer ile.
   Hiçbir yolda kayıt taşınmaz, silinmez. */
(function () {
  'use strict';
  var w = window, d = document, CM = w.CM = w.CM || {};
  var ANAHTAR = 'cm2_rol', OTURUM = 'cm-rol-oturum', ONAY = 'cm-masa-onay', HABER = 'cm-rol-haber', ROLLER = ['masa', 'veli', 'ogretmen'];
  var alt = /\/(veli|ogretmen)(\/|$)/.exec(String(w.location.pathname || ''));
  var BURASI = alt ? alt[1] : 'masa';
  var AD = { masa: 'Sınava hazırlanıyorum', veli: 'Veliyim', ogretmen: 'Öğretmenim' };
  var ACIKLAMA = { masa: 'Kendi çalışma masanız', veli: 'Çocuğunuzun gönderdiği haftalık özet', ogretmen: 'Öğrencilerinizin gönderdiği özetler' };
  var SAYFA = { veli: 'veli masanızla', ogretmen: 'öğretmen masanızla' };

  function al() { try { var r = w.localStorage.getItem(ANAHTAR); return ROLLER.indexOf(r) >= 0 ? r : null; } catch (e) { return null; } }
  function yaz(r) {
    if (ROLLER.indexOf(r) < 0) return false;
    try { w.localStorage.setItem(ANAHTAR, r); return w.localStorage.getItem(ANAHTAR) === r; } catch (e) { return false; }
  }
  function oturumVar() { try { return w.sessionStorage.getItem(OTURUM) === '1'; } catch (e) { return false; } }
  /* Yazılamıyorsa (özel gezinme) false: o durumda yönlenme YAPILMAZ; döngü riski yerine kapı ya da rol sorusu açılır. */
  function oturumYaz() { try { w.sessionStorage.setItem(OTURUM, '1'); return w.sessionStorage.getItem(OTURUM) === '1'; } catch (e) { return false; } }
  function onayVar() { try { return w.sessionStorage.getItem(ONAY) === '1'; } catch (e) { return false; } }
  function onayYaz() { oturumYaz(); try { w.sessionStorage.setItem(ONAY, '1'); return true; } catch (e) { return false; } }
  function oturumYazilir() {
    if (oturumVar()) return true;
    try { w.sessionStorage.setItem(OTURUM + '-dene', '1'); var t = w.sessionStorage.getItem(OTURUM + '-dene') === '1'; w.sessionStorage.removeItem(OTURUM + '-dene'); return t; } catch (e) { return false; }
  }
  function kurulu() { try { return !!((w.matchMedia && w.matchMedia('(display-mode: standalone)').matches) || w.navigator.standalone === true); } catch (e) { return false; } }
  /* Profil listesi dolu mu (veri.js kayitOku ile aynı ölçü)? Doluysa "öğrenci masası var" kesindir; kayıt okumak gerekmez. */
  function profilVar() {
    try {
      var o = JSON.parse(w.localStorage.getItem('cm2_profiller') || 'null');
      return !!(o && typeof o === 'object' && Array.isArray(o.liste) && o.liste.some(function (p) {
        return !!p && typeof p === 'object' && typeof p.id === 'string' && /^p[a-z0-9]{1,12}$/.test(p.id) && typeof p.ad === 'string' && !!p.ad.trim();
      }));
    } catch (e) { return false; }
  }
  function kok() { return CM.KOK || (alt ? '../' : './'); }

  /* ---------- saf karar (ana ekrandaki uygulamanın kök sayfası) ----------
     d = {ornek, bagla, is, masaIstendi, kurulu, rol, onay, oturum, oturumYazilir, profil, kalici, masa, veli, ogretmen}
       onay: bu oturumda masa bilerek seçildi (masa henüz kurulmadı): rol sorusu ve "Kendi masanız" yeniden sorulmaz, yönlenme yapılmaz
       is: adres iş taşıyor (#p= #odev= #oneri= #bagla= #ver= #tasi= ?tanitim ?karsilama ?ornek ve bilinen bir sınavla ?sinav=) · masaIstendi: adreste ?masa vardı
       masa / veli / ogretmen: temel depodaki kayıtlardan (masa === undefined → henüz okunmadı)
     →  'yok'            hiçbir şey yapma (bugünkü yol: kapı ya da şifre ekranı)
        'yon:veli|ogretmen'   o sayfaya yönlen (oturumda bir kez)
        'oku'            karar için temel depodaki kayıtlar okunmalı (yalnız rol yok/masa belirsiz ve profil listesi boşken)
        'yaz:veli|ogretmen'   eski kullanıcı göçü: işareti yaz, kararı yeniden sor
        'soru' | 'soru:ikisi' rol sorusu (ikisi: veli ve öğretmen düğmesi "Bu cihazda kaydınız var" diye işaretli)
        'kendi'          ?masa geldi, cihazda masa yok: "Kendi masanız" penceresi
        'adsiz'          ?masa geldi, adı konmamış eski masa var, cihazda veli ya da öğretmen rolü ya da kaydı var: uyarı */
  function karar(s) {
    if (s.ornek || s.bagla || s.is || !s.kurulu) return 'yok';
    var vo = s.rol === 'veli' || s.rol === 'ogretmen', masaRol = s.rol === 'masa' || !!s.onay;
    if (!s.masaIstendi && vo && !s.onay && !s.oturum && s.oturumYazilir) return 'yon:' + s.rol;
    if (s.profil) return 'yok';
    if (s.masa === undefined) return 'oku';
    if (s.kalici === false) return 'yok';                       // kayıtlar okunamadı: "masa yok" denmez, işaret yazılmaz
    if (s.masaIstendi) {
      if (s.masa) return (vo || s.veli || s.ogretmen) ? 'adsiz' : 'yok';   // rol seçilmemiş olsa da: velinin adı çocuğun kayıtlarına konmasın
      return masaRol ? 'yok' : 'kendi';
    }
    if (s.masa || masaRol) return 'yok';                         // adı konmamış masada son koruma kapıdadır (kisi.js)
    if (!s.rol) {
      if (s.veli && !s.ogretmen) return 'yaz:veli';
      if (s.ogretmen && !s.veli) return 'yaz:ogretmen';
      return s.veli && s.ogretmen ? 'soru:ikisi' : 'soru';
    }
    return 'soru';                                              // rol veli/öğretmen, bu oturumda yönlenildi (ya da işaret yazılamıyor), masa yok
  }

  /* ---------- adres: sayfa yüklenirken, başka hiçbir kod adresi temizlemeden önce okunur ---------- */
  var q0 = String(w.location.search || ''), h0 = String(w.location.hash || '');
  /* '?sinav=<kod>' (23.12, w063): sınav sayfasındaki "… masamı kur" düğmesi. Yalnız sekiz bilinen kod iş sayılır; başka değer (?sinav=abc) normal açılıştır.
     Seçili gelecek sınav yalnız bu oturumda tutulur (sessionStorage 'cm-sinav-istek'); kayıt değildir, yalnız masası olmayan cihazda yazılır, kurulum bitince silinir. */
  var SINAVLAR = ['kpss', 'yks', 'lgs', 'ales', 'dgs', 'yds', 'ags', 'msu'], ISTEK = 'cm-sinav-istek', istekBellek = null;
  function sinavOku(q) { var m = /[?&]sinav=([^&#]*)/.exec(String(q || '')), k = m ? m[1].toLowerCase() : ''; return SINAVLAR.indexOf(k) >= 0 ? k : null; }
  function istekAl() { var v = istekBellek; if (!v) { try { v = w.sessionStorage.getItem(ISTEK); } catch (e) { v = null; } } return SINAVLAR.indexOf(v) >= 0 ? v : null; }
  function istekYaz(k) { if (SINAVLAR.indexOf(k) < 0) return; istekBellek = k; try { w.sessionStorage.setItem(ISTEK, k); } catch (e) { /* yalnız bellekte kalır */ } }
  function istekSil() { istekBellek = null; try { w.sessionStorage.removeItem(ISTEK); } catch (e) { /* yok say */ } }
  var sinavGeldi = alt ? null : sinavOku(q0);
  var isGeldi = /^#(p|odev|oneri|bagla|ver|tasi)=/.test(h0) || /[?&](tanitim|karsilama|ornek)(?:[=&]|$)/.test(q0) || !!sinavGeldi;
  var masaIstendi = false, yonleniyor = false;
  function durum(ek) {
    var s = { ornek: !!CM.ornekKip, bagla: false, is: isGeldi, masaIstendi: masaIstendi, kurulu: kurulu(), rol: al(), onay: onayVar(), oturum: oturumVar(), oturumYazilir: oturumYazilir(), profil: profilVar() };
    if (ek) Object.keys(ek).forEach(function (k) { s[k] = ek[k]; });
    return s;
  }
  function yonlen(rol) {
    if (!oturumYaz()) return false;
    yonleniyor = true; R.yonleniyor = true;
    try { w.location.replace(kok() + rol + '/'); } catch (e) { yonleniyor = false; R.yonleniyor = false; return false; }
    return true;
  }

  var R = CM.rol = {
    ANAHTAR: ANAHTAR, burasi: BURASI, AD: AD,
    al: al, yaz: yaz, kurulu: kurulu, profilVar: profilVar, karar: karar, durum: durum, yonlen: yonlen,
    oturum: { var: oturumVar, yaz: oturumYaz }, masaOnay: { var: onayVar, yaz: onayYaz }, adsizOnay: false,
    isGeldi: isGeldi, masaIstendi: false, yonleniyor: false,
    sinavIstendi: sinavGeldi, sinavOku: sinavOku, sinavIstek: { al: istekAl, yaz: istekYaz, sil: istekSil }
  };

  if (!alt && !CM.ornekKip) {
    if (/[?&]masa(?:[=&]|$)/.test(q0)) {
      masaIstendi = R.masaIstendi = true; oturumYaz();
      try { w.history.replaceState(null, '', w.location.pathname + q0.replace(/([?&])masa(=[^&]*)?(&|$)/, '$1').replace(/[?&]$/, '') + h0); } catch (e) { /* adres olduğu gibi kalır */ }
    }
    var ilk = karar(durum());
    if (ilk.indexOf('yon:') === 0) yonlen(ilk.slice(4));
  }

  /* ---------- kayıtlar ---------- */
  function masaVar() { var V = CM.veri; try { return profilVar() || !!(V && V.masaVar && V.masaVar()); } catch (e) { return profilVar(); } }
  /* Kayıt: çocuk kartı ya da sınıf; 23.12'den beri kişinin kendi bölümleri de (program, defter, yollar, notlar): sınıfsız öğretmen de kayıtlı kullanıcıdır. */
  function doluMu(x) { return Array.isArray(x) ? x.length > 0 : !!x && typeof x === 'object' && Object.keys(x).some(function (k) { return doluMu(x[k]); }); }
  function kayitVar(rol) {
    var L, e;
    try { L = CM.veri.al(rol === 'veli' ? 'veli_ogrenciler' : 'ogr_siniflar', []); e = CM.veri.al(rol === 'veli' ? 'veli_ek' : 'ogr_ek', null); } catch (h) { L = []; }
    e = e && e[rol === 'veli' ? '_veli' : '.ayar'];
    return (Array.isArray(L) && L.length > 0) || doluMu(e) || !!(e && e.kart && e.kart.id);
  }
  R.masaVar = masaVar; R.kayitVar = kayitVar;

  /* ---------- '?sinav=<kod>' ile gelen kişi (w063) ---------- → Promise<'yok' | 'var' | 'yeni'>
     'var': cihazda profil ya da masa var (ya da kayıtlar okunamadı). HİÇBİR ŞEY yazılmaz: sınav, kayıt, seçili profil, rol olduğu gibi kalır; kişi kendi masasını açar.
     'yeni': cihazda masa yok. Sınav bu oturum için not edilir, kurulum o sınav seçili açılır (ilkgun.js). Veli ya da öğretmen rolü/kaydı olan cihazda masa onayı
             YAZILMAZ: "Kendi masanız" sorusu kapıda aynen sorulur (kisi.js masaKorumasi). 'masa' işareti masa gerçekten kurulunca yazılır (kisi.js).
     Ad adresten iş bitince silinir: yenilemede yeniden işlemez. o.bagla: karekodla gelindi, sınav adresi işlenmez.
     o.adresKalsin (uygulama içi pencere): sonuç 'yeni' ise ad adreste KALIR; “Tarayıcıda aç” sayfanın o anki adresini açar, sınav seçimi tarayıcıya onunla geçer.
       Çağıran, “Önce tarayıcıda aç” penceresi kapanınca sinavAdresSil() ile siler (kabuk.js). Pencere açıkken yenilenirse aynı pencere yeniden gelir. */
  function sinavAdresSil() {
    var q = String(w.location.search || '');
    if (!/[?&]sinav(?:[=&]|$)/.test(q)) return;
    try { w.history.replaceState(null, '', w.location.pathname + q.replace(/([?&])sinav(=[^&]*)?(&|$)/, '$1').replace(/[?&]$/, '') + String(w.location.hash || '')); } catch (e) { /* adres olduğu gibi kalır */ }
  }
  function sinavIsle(o) {
    var kod = sinavGeldi, V = CM.veri; o = o || {};
    if (!kod || alt || CM.ornekKip || o.bagla || R.sinavIslendi) return Promise.resolve('yok');
    R.sinavIslendi = true;
    if (!o.adresKalsin) sinavAdresSil();
    if (profilVar() || !V || !V.hazirla) { sinavAdresSil(); return Promise.resolve('var'); }
    return Promise.resolve(V.hazirla()).then(function () {
      if (V.kalici === false || V.masaVar()) { sinavAdresSil(); return 'var'; }
      istekYaz(kod);
      try { w.localStorage.setItem('cm2_karsilama_cihaz', '1'); } catch (e) { /* özel gezinme */ }   // tanıtım araya girmedi: ana ekrandaki uygulamada da sonradan kendiliğinden açılmaz
      var r = al();
      if (!(r === 'veli' || r === 'ogretmen' || kayitVar('veli') || kayitVar('ogretmen'))) onayYaz();
      return 'yeni';
    }, function () { sinavAdresSil(); return 'var'; });
  }
  R.sinavIsle = sinavIsle; R.sinavAdresSil = sinavAdresSil; R.sinavIslendi = false;

  /* ---------- geçişler ---------- */
  function git(adres, degistir) { try { if (degistir) w.location.replace(adres); else w.location.href = adres; } catch (e) { w.location.href = adres; } }
  function tanitimGecildi() { try { w.sessionStorage.setItem('cm-tanitim-oturum', '1'); } catch (e) { /* yok say */ } }

  function kendiMasaSor(kokte) {
    var ui = CM.ui, el = ui.el;
    return ui.pencere({ baslik: kokte ? 'Yeni masa açılsın mı?' : 'Kendi masanız', kapatilabilir: false,
      icerik: [el('p', kokte
        ? 'Bu cihazda henüz çalışma masası yok. Yeni masanın kendi adı ve şifresi olur; bu cihazdaki veli ve öğretmen kayıtlarına dokunulmaz.'   // okuyan, kayıtların sahibi olmayabilir (velinin telefonunda çocuk)
        : 'Çalışmanızı aynı düzende tutarsınız. Masanızın kendi şifresi olur. Bu sayfadaki kayıtlarınız olduğu gibi kalır.')],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: false }, { ad: 'Masamı aç', tur: 'ana', deger: true }] }).bitti.then(function (v) { return v === true; });
  }
  var ADSIZ = 'Bu cihazda henüz adı konmamış bir masa var. Önce sahibi açıp adını ve şifresini belirlesin; sonra “Yeni profil” ile kendi masanızı açarsınız.';
  /* → Promise<true | 'benim' | undefined>. 'benim': masanın sahibi; kök sayfa adsizSor ile bir kez daha sorar. */
  function adsizUyari() {
    var ui = CM.ui;
    return ui.pencere({ baslik: 'Adı konmamış bir masa var', icerik: [ui.el('p', ADSIZ)], eylemler: [{ ad: 'Bu masa benim', tur: 'ikinci', deger: 'benim' }, { ad: 'Anladım', tur: 'ana', deger: true }] }).bitti;
  }
  /* Kökte, ?masa ile gelindi: masanın sahibi geçer, başkası geri döner. → Promise<bool> (true: masa benim) */
  function adsizSor() {
    var ui = CM.ui;
    return ui.pencere({ baslik: 'Adı konmamış bir masa var', kapatilabilir: false, icerik: [ui.el('p', ADSIZ)],
      eylemler: [{ ad: 'Geri dön', tur: 'ikinci', deger: false }, { ad: 'Bu masa benim', tur: 'ana', deger: true }] }).bitti.then(function (v) { return v === true; });
  }
  R.kendiMasaSor = kendiMasaSor; R.adsizSor = adsizSor;

  /* Veli ya da öğretmen sayfasından "Sınava hazırlanıyorum": masa varsa oraya; yoksa önce sorulur; adı konmamış eski masa varsa açılmaz. */
  function masayaSec(o) {
    var V = CM.veri; o = o || {};
    return Promise.resolve(V && V.hazirla ? V.hazirla() : null).then(function () {
      if (profilVar()) { if (!o.yazma) yaz('masa'); tanitimGecildi(); git(kok() + '?masa'); return 'gidiyor'; }
      if (!V || V.kalici === false) { git(kok() + '?masa'); return 'gidiyor'; }   // kayıtlar okunamıyor: işaret yazılmaz, kararı kök sayfa verir
      if (V.masaVar()) return adsizUyari().then(function (v) {
        if (v !== 'benim') return false;
        onayYaz(); tanitimGecildi(); git(kok() + '?masa'); return 'gidiyor';   // 'masa' işareti ad ve şifre konunca yazılır (kisi.js)
      });
      return kendiMasaSor(false).then(function (evet) {
        if (!evet) return false;
        onayYaz(); tanitimGecildi(); git(kok() + '?masa'); return 'gidiyor';   // 'masa' işareti masa kurulunca yazılır
      });
    });
  }
  /* Bilinçli rol seçimi (rol sorusu, "Rol değiştir"). → Promise<'burada' | 'gidiyor' | false>
     o.kapidan: şifre ekranındaki "Veli sayfası" / "Öğretmen ekranı". Rol hiç seçilmemişse işaret YAZILMAZ, yalnız sayfa açılır (eski "Veli" bağlantısı gibi);
       açılışın değişmesini gidilen sayfadaki şerit bir kez sorar. o.yazma: masaya geçilir, seçilmiş rol değişmez. o.sessiz: gidilen sayfada bildirim çıkmaz (rol sorusunun yanıtı).
     Açılışı değiştiren her seçim gidilen sayfada tek satırla bildirilir. */
  function sec(rol, o) {
    o = o || {};
    if (rol === 'veli' || rol === 'ogretmen') {
      var once = al();
      if (!(o.kapidan && !once)) {
        yaz(rol);
        if (once !== rol && BURASI !== rol && !o.sessiz) { try { w.sessionStorage.setItem(HABER, rol); } catch (e) { /* yok say */ } }
      }
      if (BURASI === rol) return Promise.resolve('burada');
      try { w.sessionStorage.setItem('cm-tanitim-goruldu', rol); } catch (e) { /* yok say */ }   // seçim yapıldı: gidilen sayfada ikinci bir tanıtım açılmaz
      oturumYaz();                                                                                // bu oturumda köke dönen geri atılmaz
      git(kok() + rol + '/', o.degistir);
      return Promise.resolve('gidiyor');
    }
    if (rol !== 'masa') return Promise.resolve(false);
    if (BURASI === 'masa') { yaz('masa'); return Promise.resolve('burada'); }
    return masayaSec(o);
  }
  R.sec = sec;

  /* ---------- "Rol değiştir" ---------- */
  /* Öğrenci masasında tek satır: Rol değiştir: [ Veliyim ] [ Öğretmenim ] */
  R.satir = function (sinif) {
    var el = CM.ui.el;
    function dugme(rol) { var b = el('button', { type: 'button', class: 'dugme ikinci' }, AD[rol]); b.addEventListener('click', function () { sec(rol); }); return b; }
    return el('div', { class: 'rol-satir' + (sinif ? ' ' + sinif : ''), role: 'group', 'aria-label': 'Rol değiştir' },
      el('span', { class: 'rol-satir-ad' }, 'Rol değiştir:'), el('span', { class: 'rol-satir-dugme' }, dugme('veli'), dugme('ogretmen')));
  };
  /* Veli sayfası ve öğretmen ekranı: üç satırlı küçük pencere. */
  R.pencere = function () {
    var ui = CM.ui, el = ui.el, p, kayitli = al();
    function satir(rol) {
      var burada = rol === BURASI, alt2 = burada ? 'Şu an buradasınız' : ACIKLAMA[rol];
      if (kayitli === rol && !burada && kurulu()) alt2 += ' · açılışta bu geliyor';   // tarayıcıda yönlenme yoktur: söz yalnız ana ekrandaki uygulamada doğrudur
      var b = el('button', { type: 'button', class: 'rol-sec' + (burada ? ' rol-burada' : '') }, el('b', AD[rol]), el('small', alt2));
      if (burada) b.setAttribute('aria-current', 'true');
      b.addEventListener('click', function () {
        p.kapat();
        if (!burada) { sec(rol); return; }
        var once = al(); yaz(rol);
        if (once !== rol) ui.bildir('Seçiminiz kaydedildi: ' + AD[rol] + '.');
      });
      return el('li', b);
    }
    p = ui.pencere({ baslik: 'Rol değiştir',
      icerik: [el('p', { class: 'ikincil' }, 'Uygulamada ya da ana ekranınızdaki simgede Masadayım seçtiğiniz rolle açılır. Kayıtlarınız olduğu gibi kalır.'), el('ul', { class: 'rol-liste' }, ROLLER.map(satir))],
      eylemler: [{ ad: 'Kapat', tur: 'ikinci' }] });
    return p;
  };

  /* ---------- veli sayfası ve öğretmen ekranı: üst şerit, kendiliğinden işaret ---------- */
  function ornekte() { return /^#\/ornek/.test(w.location.hash || ''); }
  /* İşaret hiç yokken ve cihazda öğrenci masası yokken: yalnız bu sayfanın kaydı varsa (en az bir çocuk kartı / bir sınıf) işaret kendiliğinden yazılır.
     Cihazda öğrenci masası varken ya da iki rolün de kaydı varken yazılmaz. */
  function kayitIsareti() {
    var V = CM.veri;
    if (!alt || !V || V.kalici === false || al() || ornekte()) return;
    if (masaVar()) return;
    if (kayitVar(BURASI) && !kayitVar(BURASI === 'veli' ? 'ogretmen' : 'veli')) yaz(BURASI);
  }
  function seritKur() {
    var ui = CM.ui, V = CM.veri, eski = d.getElementById('rolSerit'), ana = d.getElementById('icerik');
    if (eski && eski.parentNode) eski.parentNode.removeChild(eski);
    if (!alt || !ui || !V || !ana || !ana.parentNode || V.kalici === false || ornekte()) return;
    var el = ui.el, rol = al(), masa = masaVar(), s = null;
    if (!rol && masa && kurulu() && kayitVar(BURASI)) {
      /* Eski kullanıcı: bu cihazda hem öğrenci masası hem bu sayfanın kaydı var. Bir kez sorulur. */
      s = el('div', { class: 'rol-serit-ic' },
        el('p', 'Masadayım bundan sonra ' + SAYFA[BURASI] + ' açılsın mı?'),
        el('span', { class: 'rol-serit-dugme' },
          ui.dugme('Evet', { tur: 'ana', tikla: function () { yaz(BURASI); seritKur(); ui.bildir('Masadayım artık ' + SAYFA[BURASI] + ' açılır.'); } }),
          ui.dugme('Hayır, masayla açılsın', { tur: 'ikinci', tikla: function () { yaz('masa'); seritKur(); } })));
    } else if ((rol === 'veli' || rol === 'ogretmen') && masa && !V.hizli.al('rolSeritKapali', false)) {
      s = el('div', { class: 'rol-serit-ic' },
        el('p', 'Bu cihazda bir çalışma masası da var.'),
        el('span', { class: 'rol-serit-dugme' },
          el('a', { class: 'dugme ikinci', href: kok() + '?masa' }, 'Masaya geç'),
          el('button', { type: 'button', class: 'dugme sade simgeli', 'aria-label': 'Bu satırı kapat', onclick: function () { V.hizli.koy('rolSeritKapali', true); seritKur(); } }, ui.simge('carpi'))));
    }
    if (!s) return;
    ana.parentNode.insertBefore(el('aside', { id: 'rolSerit', class: 'rol-serit', 'aria-label': 'Rol' }, s), ana);
  }
  R._seritKur = seritKur;
  function sayfaKur() {
    var b = d.getElementById('rolDegistir');
    if (b && !b.getAttribute('data-bagli')) { b.setAttribute('data-bagli', '1'); b.addEventListener('click', function () { R.pencere(); }); }
    kayitIsareti(); seritKur();
    /* Az önce başka bir sayfadan rol değiştirilip buraya gelindi: açılışın değiştiği tek satırla söylenir (ana ekranda değilse yalnız seçim). */
    var haber = null; try { haber = w.sessionStorage.getItem(HABER); w.sessionStorage.removeItem(HABER); } catch (e) { haber = null; }
    if (haber === BURASI && al() === BURASI && CM.ui && !ornekte()) CM.ui.bildir(kurulu() ? 'Masadayım artık ' + SAYFA[BURASI] + ' açılır.' : 'Seçiminiz kaydedildi: ' + AD[BURASI] + '.', { sure: 6000 });
  }
  if (alt) {
    /* Masa bağlantıları (alt satır, kilit ekranı, üst şerit) '?masa' adresine gider. Cihazda profil varsa kök sayfa tarayıcıda tanıtımı yeniden göstermez: tek dokunuşta masa. */
    d.addEventListener('click', function (o) {
      var a = o.target && o.target.closest ? o.target.closest('a[href]') : null;
      if (a && /\?masa(#|$)/.test(a.getAttribute('href') || '') && profilVar()) tanitimGecildi();
    }, true);
    if (CM.olay && CM.olay.dinle) CM.olay.dinle('acilis-bitti', function () {
      sayfaKur();
      w.addEventListener('hashchange', seritKur);
      if (CM.veri && CM.veri.dinle) CM.veri.dinle(function (ad) { if (ad === '*' || ad === 'veli_ogrenciler' || ad === 'ogr_siniflar' || ad === 'veli_ek' || ad === 'ogr_ek') { kayitIsareti(); seritKur(); } });
    });
  }
})();
