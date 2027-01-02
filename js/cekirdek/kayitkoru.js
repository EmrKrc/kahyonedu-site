/* Masadayım · kayıt güvencesi (20.12): öğrenci masası, veli ve öğretmen sayfasında ORTAK küçük yardımcı.
   1) iPhone/iPad erken uyarı kartı: Safari, ana ekrana eklenmemiş sitenin kayıtlarını uzun süre açılmazsa silebilir. Yalnız iOS + ana ekrandan açılmamış + uygulama içi pencere değil
      + ilk gerçek kayıttan sonra (aynı gün) çıkar. "Sonra" 3 gün susturur; kurulana kadar döner. Hiçbir kayıt biçimi değişmez; susturma V.ic'te (yedeğe girmez).
   2) Kalıcı saklama durumu: tek sade yazı (Ayarlar / Yedek kartında). Kalıcı saklama isteği veri.js'te ilk kayıtta zaten yapılır.
   3) Saklanamayan kayıt şeridi: cihaz doluyken ya da kayıt yalnız açık sayfadayken "önce yedek al, sonra yenile" (aşağıda K.uyari).
   iPhone'da ana ekrandaki uygulamanın kaydı Safari'dekiyle ORTAK DEĞİLDİR: eklemeden önce yedek, ekledikten sonra yedekten geri yükleme açıkça yazılır.
   Karekodla taşıma yalnız öğrenci masasında vardır; veli ve öğretmen dilinde anılmaz (23.12). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih;
  if (!ui || !V) return;
  var K = CM.kayitKoru = {};
  var SUS_GUN = 3;

  function ortam() { try { return CM.ortam ? CM.ortam() : {}; } catch (e) { return {}; } }
  K.uygun = function () { var e = ortam(); return !!(e.ios && !e.kurulu && !e.ic); };
  function susuyor(rol) { var o = V.ic('iosUyari'), t = o && typeof o === 'object' ? o[rol] : null; return typeof t === 'string' && T.gecerli(t) && t > T.bugun(); }
  /* Kart o rolde şu an gösterilebilir mi (susturulduysa hayır): şifre kodu kartı onun yerini o zaman alır. */
  K.gorunur = function (rol) { return K.uygun() && !susuyor(rol); };
  function sustur(rol) { var o = V.ic('iosUyari'); o = o && typeof o === 'object' ? JSON.parse(JSON.stringify(o)) : {}; o[rol] = T.ekle(T.bugun(), SUS_GUN); V.ic('iosUyari', o); }

  /* Eskiden ana ekrana eklenmiş masa (1.1): iPhone/iPad'de App Store uygulaması çıkmadan önce eklenen simge. Çalışmayı sürdürür; kayıtları uygulamayla ortak değildir. Uygulamanın kendisinde hiç görünmez. */
  K.anaEkranda = function () { var e = ortam(); return !!(e.ios && e.kurulu && !e.ic && !CM.UYG); };
  /* Ayarlar'daki sakin satır: uyarı vermez, kendiliğinden açılmaz; isteyen kayıtlarını kaybetmeden uygulamaya geçer. */
  K.gecis = function (o) {
    if (!K.anaEkranda() || CM.ornekKip) return null;
    return el('div', { class: 'yigin sik b-gecis' },
      el('p', 'Masadayım artık App Store’da da var. Bu masa çalışmayı sürdürür; uygulamaya ' + (o.siz ? 'geçmek isterseniz kayıtlarınızı yedekle taşırsınız.' : 'geçmek istersen kayıtlarını yedekle taşırsın.')),
      el('div', ui.dugme('Uygulamaya nasıl geçilir?', { tur: 'ikinci', simge: 'telefon', tikla: function () { K.nasil(o.siz, o.yedekAl); } })));
  };

  /* "Nasıl eklenir?" penceresi; siz: veli/öğretmen dili */
  K.nasil = function (siz, yedekAl) {
    var ad = function (a, b) { return siz ? a : b; }, eski = K.anaEkranda();
    return ui.pencere({
      baslik: 'Uygulamaya nasıl geçilir?',
      icerik: [
        el('div', { class: 'yigin sik' },
          el('p', el('b', '1. Önce yedek alın. '.replace('alın', ad('alın', 'al'))), eski ? 'Uygulamanın kayıtları ana ' + ad('ekranınızdaki', 'ekranındaki') + ' eski simgeyle ortak değildir.' : 'Uygulamanın kayıtları Safari’dekiyle ortak değildir.'),
          el('p', el('b', '2. Masadayım’ı App Store’dan ' + ad('indirin', 'indir') + '. '), 'Ücretsiz ve reklamsız.'),
          el('div', ui.appStore()),
          el('p', el('b', '3. Uygulamada “Yedekten geri yükle”yi ' + ad('kullanın', 'kullan') + '. '), ad('“Ayarlar ve yedek” bölümündedir; az önceki yedek dosyasını seçersiniz.', 'Ayarlar’dadır; az önceki yedek dosyasını seçersin.')),
          eski ? el('p', el('b', ad('4. Kayıtlarınızı uygulamada görmeden eski simgeyi silmeyin. ', '4. Kayıtlarını uygulamada görmeden eski simgeyi silme. ')), 'Simge silinirse içindeki kayıtlar da gider.') : null),
        eski ? null : el('p', { class: 'ikincil' }, ad('Yedek almadan geçerseniz kayıtlarınız silinmez, Safari’de kalır; yedeği sonra da alabilirsiniz.', 'Yedek almadan geçersen kayıtların silinmez, Safari’de kalır; yedeği sonra da alabilirsin.'))],
      eylemler: [{ ad: 'Kapat', tur: 'ikinci' }].concat(yedekAl ? [{ ad: 'Yedek al', tur: 'ana', tikla: function () { yedekAl(); return false; } }] : [])
    });
  };

  /* kart({rol:'ogrenci'|'veli'|'ogretmen', siz:bool, gercek:fn→bool, yedekAl:fn}) → öğe | null */
  K.kart = function (o) {
    if (!K.uygun() || !o || !o.gercek || !o.gercek() || susuyor(o.rol)) return null;
    var siz = !!o.siz, kart = el('section', { class: 'kart vurgu b-kayitkoru', 'aria-label': 'Kayıtların silinmesin' }, ui.baslik('kilit', siz ? 'Kayıtlarınız silinmesin' : 'Kayıtların silinmesin'),
      el('p', siz ? 'App Store’daki Masadayım uygulamasına geçin.' : 'App Store’daki Masadayım uygulamasına geç.'),
      ui.neden ? ui.neden(null, 'Safari, uzun süre açılmayan sitenin kayıtlarını silebilir; uygulamada bu silme yapılmaz. Uygulamanın kayıtları Safari’dekiyle ortak değildir: önce burada “Yedek al”, sonra uygulamada “Yedekten geri yükle” adımını ' + (siz ? 'uygulayın' : 'uygula') + '.', { ad: 'Neden?' }) : null,
      el('div', { class: 'dugmeler' },
        ui.dugme('Nasıl geçilir?', { tur: 'ana', tikla: function () { K.nasil(siz, o.yedekAl); } }),
        o.yedekAl ? ui.dugme('Yedek al', { tur: 'ikinci', simge: 'indir', tikla: o.yedekAl }) : null,
        ui.dugme('Sonra', { tur: 'sade', tikla: function () { sustur(o.rol); if (kart.parentNode) kart.parentNode.removeChild(kart); } })));
    return kart;
  };

  /* Silme onaylarında: kendi ses/video dosyaları da silinir (sayı ve boyutla). Dosya yoksa boş kalır. id: profil kimliği (yoksa açık profil). → <p> (içi eşzamansız dolar) */
  K.dosyaUyari = function (id) {
    var p = el('p', { class: 'uyari-satir', role: 'note' });
    V.dosyaOzet(id).then(function (o) {
      if (!o.n) return;
      var mb = o.boyut < 1048576 ? Math.max(1, Math.round(o.boyut / 1024)) + ' KB' : (Math.round(o.boyut / 104857.6) / 10).toString().replace('.', ',') + ' MB';
      p.textContent = 'Bu cihazdaki ' + o.n + ' kendi ses ya da video dosyan (' + mb + ') da silinir. Yedeğe girmedikleri için yedekle geri gelmezler.';
    });
    return p;
  };
  /* Kalıcı saklama durumu: tek sade yazı → Promise<string> */
  K.kaliciYazi = function (siz) {
    return (V.kaliciDurum ? V.kaliciDurum() : Promise.resolve(null)).then(function (v) {
      return v === true ? 'Tarayıcı bu kayıtları kalıcı saklıyor; cihaz yer açarken kendiliğinden silmez.'
        : v === false ? 'Tarayıcı bu kayıtları kalıcı saklamıyor; cihaz yer açarken silebilir. ' + (siz ? 'Ara sıra yedek alın.' : 'Ara sıra yedek al.')
        : 'Bu tarayıcı kalıcı saklama durumunu bildirmiyor. ' + (siz ? 'Ara sıra yedek alın.' : 'Ara sıra yedek al.');
    }, function () { return ''; });
  };

  /* ---------- 3) saklanamayan kayıt (22.12): öğrenci, veli ve öğretmen sayfasında AYNI şerit ----------
     Cihaz doluysa ya da kayıt deposu açılamadıysa son yazılan yalnız açık sayfadadır; sayfa kapanınca gider. Sayfa bu hâlde kendini yenilemez (otoguncel.js),
     bu yüzden yeni sürüm de gelmez: şerit başlığın altında durur, "Önce yedek al, sonra yenile" der. Yedek alınana kadar sayfadan çıkarken tarayıcı da sorar.
     uyari({rol, siz, yedekAl}) sayfa açılıp kayıtlar okununca bir kez çağrılır. Buradan hiçbir kayıt yazılmaz ve silinmez. */
  var U = null, hataVar = false, yedekli = false, gizle = false, cikiyor = false, serit = null, cikisDinliyor = false;
  /* Yalnız "son yedek" tarihi yazılamadıysa kaybolan bir kayıt yoktur. */
  K.kayitDegil = function (h) { return !!h && /^(sonYedek|veliSonYedek|ogrSonYedek)$/.test(h.ic || ''); };
  /* Kayıt deposu açılamamış ve bu rolün bu sayfada yazdığı bir şey var mı? */
  K.yalnizSayfada = function (rol) {
    rol = rol || (U && U.rol);
    if (CM.ornekKip || V.kalici !== false) return false;
    return V.adlar().some(function (k) { return rol === 'veli' ? k.indexOf('veli_') === 0 : rol === 'ogretmen' ? k.indexOf('ogr_') === 0 : !V.baskasininMi(k); }) ||
      (rol === 'ogretmen' && (V.ic('ogrSablonlar') || []).length > 0);
  };
  /* Bu sayfada cihaza saklanamamış kayıt var mı? Yedek alınınca da değişmez: sonraki yedek de eksiksiz olmalı (ayarlar.js, mektuplar). */
  K.saklanamayan = function () { return !!U && !CM.ornekKip && (hataVar || K.yalnizSayfada()); };
  /* Yedeklenmemiş, yalnız bu sayfada duran kayıt var mı? */
  K.risk = function () { return !yedekli && K.saklanamayan(); };
  K.yedeklendi = function () { yedekli = true; gizle = false; K.uyariCiz(); };
  function git() { cikiyor = true; window.location.reload(); }
  /* Sayfa yenilenmeden ya da kilitlenmeden önce: kayıp olacaksa sorar. evetAd: 'Yedeksiz yenile' */
  K.cikisSor = function (fn, evetAd) {
    if (!K.risk()) { fn(); return; }
    var siz = U.siz;
    ui.pencere({ baslik: 'Yedek almadan devam edilsin mi?',
      icerik: el('p', siz ? 'Son değişikliğiniz bu cihaza saklanamadı; bu sayfa kapanınca kaybolabilir.' : 'Son değişikliğin bu cihaza saklanamadı; bu sayfa kapanınca kaybolabilir.'),
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: siz ? 'Önce yedek alın' : 'Önce yedek al', tur: 'ana', deger: 'yedek' }, { ad: evetAd, tur: 'tehlike', deger: 'git' }]
    }).bitti.then(function (v) {
      if (v === 'yedek') U.yedekAl();
      if (v === 'git') setTimeout(function () { cikiyor = true; fn(); }, 80);      // pencerenin geri adımı bitsin
    });
  };
  K.yenile = function () { K.cikisSor(git, 'Yedeksiz yenile'); };
  function cikarken(e) { if (cikiyor || !K.risk()) return; e.preventDefault(); e.returnValue = ''; }
  function yeniSurum() { try { return !!(CM.otoGuncel && CM.otoGuncel.bekliyor()) && (!!V.sonHata || K.yalnizSayfada()); } catch (e) { return false; } }
  /* degisti: depo açılamamışken yeni bir şey yazıldı; alınmış yedek eskidi. */
  K.uyariCiz = function (degisti) {
    if (!U) return;
    if (degisti === true) { yedekli = false; cikiyor = false; }
    var siz = U.siz, risk = K.risk(), yeni = yeniSurum(), metin = '', ad = function (a, b) { return siz ? a : b; }, kota = V.sonHata && V.sonHata.kota;
    if (risk !== cikisDinliyor) { cikisDinliyor = risk; window[risk ? 'addEventListener' : 'removeEventListener']('beforeunload', cikarken); }
    if (yeni) metin = !yedekli ? 'Yeni sürüm hazır. ' + ad('Önce yedek alın, sonra yenileyin.', 'Önce yedek al, sonra yenile.')
      : 'Yeni sürüm hazır. ' + ad('Yedek dosyanız indiyse yenileyin.', 'Yedek dosyan indiyse yenile.');
    else if (risk && !gizle) metin = hataVar ? (kota ? 'Cihazda yer kalmadı; ' + ad('son değişikliğiniz', 'son değişikliğin') : ad('Son değişikliğiniz', 'Son değişikliğin')) + ' saklanamadı. ' + ad('Sayfayı kapatmadan yedek alın.', 'Sayfayı kapatmadan yedek al.')
      : ad('Yazdıklarınız yalnız bu sayfada duruyor; kapatınca gider. Kapatmadan yedek alın.', 'Yazdıkların yalnız bu sayfada duruyor; kapatınca gider. Kapatmadan yedek al.');
    else if (hataVar && yedekli && !gizle) metin = ad('Yedek dosyanız indiyse ', 'Yedek dosyan indiyse ') + (kota ? ad('cihazda yer açın ve sayfayı yenileyin', 'cihazda yer aç ve sayfayı yenile') : ad('sayfayı yenileyin', 'sayfayı yenile')) + '. Eksik kayıt kalırsa “Yedekten geri yükle” ile geri gelir.';
    if (!metin) { if (serit) serit.hidden = true; return; }
    if (!serit) {
      var ana = document.getElementById('icerik'); if (!ana || !ana.parentNode) return;
      serit = el('div', { id: 'kayitSerit', class: 'surum-serit', role: 'status' }); ana.parentNode.insertBefore(serit, ana);
    }
    if (!serit.hidden && serit.getAttribute('data-metin') === metin) return;      // aynı yazı yeniden okunmasın, odak düşmesin
    var odakta = serit.contains(document.activeElement);
    ui.bosalt(serit); serit.setAttribute('data-metin', metin);
    serit.appendChild(el('span', metin));
    if (yeni ? !yedekli : risk) serit.appendChild(ui.dugme('Yedek al', { tur: 'ana', simge: 'indir', tikla: function () { U.yedekAl(); } }));
    if (yeni || (hataVar && yedekli)) serit.appendChild(ui.dugme('Yenile', { tur: yedekli ? 'ana' : 'ikinci', tikla: K.yenile }));
    if (!yeni) serit.appendChild(ui.dugme('Kapat', { tur: 'sade', etiket: 'Uyarıyı kapat', tikla: function () { gizle = true; K.uyariCiz(); } }));
    serit.hidden = false;
    if (odakta) { var ilk = serit.querySelector('button'); if (ilk) { try { ilk.focus({ preventScroll: true }); } catch (e) { /* yok say */ } } }
  };
  K.uyari = function (o) {
    if (U || !o || typeof o.yedekAl !== 'function') return;
    U = { rol: o.rol, siz: !!o.siz, yedekAl: o.yedekAl };
    hataVar = !!V.sonHata && !K.kayitDegil(V.sonHata);
    CM.olay.dinle('veri-hata', function (h) { if (K.kayitDegil(h)) return; hataVar = true; yedekli = false; gizle = false; cikiyor = false; K.uyariCiz(); });
    CM.olay.dinle('surum-bekliyor', function () { K.uyariCiz(); });
    /* Depo hiç açılamadıysa yazma hatası bildirilmez: her yeni değişiklik yedeği eskitir. */
    V.dinle(function (ad, b) { if (V.kalici === false && !(b && b.dis)) K.uyariCiz(true); });
    K.uyariCiz();
  };
})();
