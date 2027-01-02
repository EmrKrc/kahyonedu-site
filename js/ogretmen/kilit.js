/* js/ogretmen/kilit.js · İsteğe bağlı 4 haneli ekran kilidi (18.12 öğretmen ekranı; 19.12'den beri veli sayfası da AYNI kodu kullanır).
   CM.ekranKilit({K, yer, kayitlar, kayitKisa, sil, yenile, yollar}) → {kart, baslat, kilitliMi, acilinca, kilitle, kur}
     kur(yenile): kilit kapalıysa “Ekran kilidi koyun” penceresini açar (23.12: ortak cihaz sorusundan, js/cekirdek/ortakrol.js).
     K: V.kisi.ozelKilit | V.kisi.veliKilit · yer: 'Öğretmen ekranı' · kayitlar: silinecek şeylerin açık adı · sil(): kayıtları siler (Promise)
     yollar: [[adres, ad]…] kilit ekranından çıkış bağlantıları (kimse şifre kapısında tıkanmasın).
   Varsayılan KAPALI. Açıksa: sayfa her açıldığında ve 10 dakika işlem yapılmayınca ekran kilitlenir.
   Şifre özeti ve deneme sınırı profil şifresiyle aynıdır (CM.veri.kisi.ozelKilit: PBKDF2-SHA256, 5 yanlışta bekleme).
   Bu bir ekran kilididir: kayıtları şifrelemez, yedek dosyasını korumaz. Unutulursa: şifre açma kodu ya da 7 gün bekleme (sifreac.js); en son çare o sayfanın kayıtlarını silmektir. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri;
  CM.ekranKilit = function (sec) {
  var KIM = sec.kimlik, K = sec.K, YER = sec.yer, yerKucuk = YER.toLocaleLowerCase('tr');
  var SURE = 10 * 60 * 1000, son = Date.now(), kilitli = false, dlg = null, kuyruk = [], izleniyor = false, onceki = null;

  CM.ekranKilitAcik = function () { return K.var() && !kilitli; };      // kilit kurulu ve ekran açık: kendiliğinden yenileme şifreyi erken sordurmasın (otoguncel.js)
  function hareket() { if (!kilitli) son = Date.now(); }
  function kontrol() { if (!kilitli && K.var() && Date.now() - son >= SURE) kilitle(); }
  function izle() {
    if (izleniyor) return; izleniyor = true;
    ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel', 'scroll'].forEach(function (t) { document.addEventListener(t, hareket, { capture: true, passive: true }); });
    setInterval(kontrol, 10000);
    document.addEventListener('visibilitychange', kontrol); window.addEventListener('pageshow', kontrol); window.addEventListener('focus', kontrol);
  }
  function sifreGirdi(etiket) {
    var g = ui.girdi({ tur: 'password', inputmode: 'numeric', pattern: '[0-9]*', en: 4, autocomplete: 'off', 'aria-label': etiket });
    g.addEventListener('input', function () { g.value = g.value.replace(/\D/g, '').slice(0, 4); });
    return g;
  }
  function bekleYazi(sn) { return 'Çok fazla yanlış deneme. ' + sn + ' saniye sonra yeniden deneyin.'; }

  function ac() {
    kilitli = false; son = Date.now();
    if (dlg) { try { dlg.close(); } catch (e) { /* yok say */ } if (dlg.parentNode) dlg.parentNode.removeChild(dlg); dlg = null; }
    document.body.classList.remove('ek-kilitli');
    if (onceki && onceki.focus) { try { onceki.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
    var q = kuyruk; kuyruk = []; q.forEach(function (f) { try { f(); } catch (e) { /* yok say */ } });
  }
  function kilitle() {
    if (kilitli || !K.var()) return;
    kilitli = true; onceki = document.activeElement; document.body.classList.add('ek-kilitli');
    var bid = ui.kimlik('ok'), g = sifreGirdi('Şifre, 4 rakam'), hata = el('p', { class: 'kk-hata', role: 'alert' }), zaman = 0;
    var ok = ui.dugme('Aç', { tur: 'ana', tikla: dene });
    var unuttum = ui.dugme('Şifremi unuttum', { tur: 'sade', tikla: unuttumAc });
    function bekle() {
      clearInterval(zaman); var n = K.bekleme();
      if (n <= 0) { ok.disabled = false; return; }
      ok.disabled = true; hata.textContent = bekleYazi(n);
      zaman = setInterval(function () { var m = K.bekleme(); if (m <= 0) { clearInterval(zaman); ok.disabled = false; hata.textContent = ''; } else hata.textContent = bekleYazi(m); }, 1000);
    }
    function dene() {
      if (ok.disabled) return;
      if (g.value.length !== 4) { hata.textContent = 'Şifre 4 rakamdır.'; g.focus(); return; }
      K.dene(g.value).then(function (r) {
        g.value = '';
        if (r.tamam) { clearInterval(zaman); ac(); if (CM.sifreAc) setTimeout(function () { CM.sifreAc.haber(KIM, true); }, 400); return; }
        if (r.bekle) { bekle(); } else { hata.textContent = r.hata || (CM.sifreAc ? CM.sifreAc.yanlis(KIM, true) : 'Şifre yanlış.'); }
        g.focus();
      });
    }
    function unuttumAc() {
      if (!CM.sifreAc) { silAc(); return; }      // betik gelmediyse eski yol (kendi SİL onayını ister)
      CM.sifreAc.unuttum({ id: KIM, siz: true, silAd: 'Kayıtları sil, kilidi kaldır', sil: silAc, degisti: bekliyorCiz,
        silAlt: 'Bu cihazdaki ' + sec.kayitlar + ' silinir ve kilit kalkar. Elinizde yedek dosyası varsa sonradan geri yükleyebilirsiniz.',
        acildi: function () { clearInterval(zaman); ac(); } });
    }
    function silAc() {
      ui.onayla({ siz: true, baslik: 'Kilidi kaldırmak için kayıtlar silinsin mi?',
        metin: 'Şifre açma kodunuz varsa ya da 7 gün bekleyebiliyorsanız silmeniz gerekmez. Silerseniz bu cihazdaki ' + sec.kayitlar + ' kalıcı silinir.' + (CM.rolCihaz && CM.rolCihaz.bagliMi() ? ' Bu cihazın bağı da kesilir; öbür cihazlarınızdaki kayıtlar durur.' : '') + ' Elinizde yedek dosyası varsa sonradan geri yükleyebilirsiniz.',
        yazarak: 'SİL', evet: 'Kayıtları sil, kilidi kaldır', hayir: 'Vazgeç', tehlike: true }).then(function (evet) {
        if (!evet) return;
        /* ÖNCE bağ kesilir: yoksa eşitleme silinen kayıtları kilidi kalkmış cihaza geri getirir. Bağ kesilemezse ne kayıt silinir ne kilit kalkar. */
        (V.rolBagKes ? V.rolBagKes(sec.rol) : Promise.resolve(!(CM.rolCihaz && CM.rolCihaz.bagliMi()))).then(function (t) {
          if (!t) { hata.textContent = 'Şu an silinemedi: bu cihazın bağı kesilemedi. İnternetiniz açıkken yeniden deneyin.'; return false; }
          return Promise.resolve(sec.sil ? sec.sil() : null).then(function () { return true; });
        }).then(function (t) { if (!t) return; K.kaldir(); clearInterval(zaman); ac(); if (sec.yenile) sec.yenile(); ui.bildir('Kilit kaldırıldı, ' + sec.kayitKisa + ' silindi.'); }, function () { hata.textContent = 'Şu an silinemedi. Yeniden deneyin.'; });
      });
    }
    g.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); dene(); } });
    var bekliyor = el('p', { class: 'ikincil sa-bekliyor' });
    function bekliyorCiz() { var y = CM.sifreAc ? CM.sifreAc.durum(KIM) : ''; bekliyor.textContent = y ? y + '. Şifrenizi yazarsanız iptal olur.' : ''; bekliyor.hidden = !y; }
    bekliyorCiz();
    dlg = el('dialog', { class: 'ek-kilit', 'aria-labelledby': bid },
      el('div', { class: 'ek-kilit-kutu' },
        el('h2', { id: bid, tabindex: '-1' }, YER + ' kilitli'),
        el('p', 'Devam etmek için 4 haneli şifrenizi yazın.'),
        ui.alan('Şifre', g), hata, bekliyor,
        el('div', { class: 'dugmeler' }, ok, unuttum),
        sec.yollar && sec.yollar.length ? el('nav', { class: 'ek-kilit-yol', 'aria-label': 'Başka sayfalar' }, sec.yollar.map(function (y) { return el('a', { href: y[0] }, y[1]); })) : null));
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); });
    dlg.addEventListener('close', function () { if (kilitli && dlg && dlg.isConnected && !dlg.open) { try { dlg.showModal(); } catch (e) { /* yok say */ } } });
    document.body.appendChild(dlg);
    try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); }
    bekle();
    try { g.focus(); } catch (e) { /* yok say */ }
  }

  function pencereKur(baslik, alanlar, tamam, ad) {
    var hata = el('p', { class: 'kk-hata', role: 'alert' });
    alanlar.forEach(function (a) { a.addEventListener('input', function () { hata.textContent = ''; }); });
    return ui.pencere({ baslik: baslik, icerik: [].concat(alanlar.map(function (a) { return ui.alan(a.getAttribute('aria-label'), a); }), [hata]),
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: false }, { ad: ad, tur: 'ana', tikla: function () { return tamam(hata); } }] });
  }
  function yeniKur(yenile, mevcut) {
    var a = sifreGirdi('Yeni şifre, 4 rakam'), b = sifreGirdi('Yeni şifreyi tekrar yazın');
    pencereKur(mevcut ? 'Şifreyi değiştir' : 'Ekran kilidi koyun', [a, b], function (hata) {
      if (!V.kisi.pinGecerli(a.value)) { hata.textContent = 'Şifre tam 4 rakam olmalı.'; a.focus(); return false; }
      if (V.kisi.pinBasit(a.value)) { hata.textContent = 'Bu şifre kolay tahmin edilir; başka bir şifre seçin.'; a.focus(); return false; }
      if (a.value !== b.value) { hata.textContent = 'İki şifre aynı değil.'; b.focus(); return false; }
      return K.koy(a.value).then(function (r) {
        if (r.hata) { hata.textContent = r.hata; return false; }
        son = Date.now(); yenile();
        if (mevcut && CM.sifreAc && V.acma.var(KIM)) ui.bildir('Şifre değiştirildi. Eski açma kodunuz hâlâ çalışır; başkası görmüş olabilirse “Yeni kod al”a basın.', { sure: 0 });
        else ui.bildir(mevcut ? 'Şifre değiştirildi.' : 'Ekran kilidi kuruldu. Sayfa 10 dakika işlemsiz kalınca kilitlenir.');
        if (!mevcut && CM.sifreAc) setTimeout(function () { CM.sifreAc.kodAl({ id: KIM, siz: true, degisti: yenile }); }, 200);     // kilit yeni kuruldu: şifre az önce yazıldı, yeniden sorulmaz
        return true;
      });
    }, 'Kaydet');
  }
  function mevcutIste(baslik, ad, sonra) {
    var m = sifreGirdi('Şimdiki şifre');
    pencereKur(baslik, [m], function (hata) {
      if (m.value.length !== 4) { hata.textContent = 'Şifre 4 rakamdır.'; m.focus(); return false; }
      return K.dene(m.value).then(function (r) {
        if (r.tamam) { sonra(); return true; }
        hata.textContent = r.bekle ? bekleYazi(r.bekle) : (r.hata || 'Şimdiki şifre yanlış.'); m.value = ''; m.focus(); return false;
      });
    }, ad);
  }
  function kart(yenile) {
    var acik = K.var();
    return ui.kart(ui.baslik('kilit', 'Ekran kilidi'),
      el('p', 'İsterseniz ' + yerKucuk + ' 4 haneli bir şifreyle kilitlenir. Varsayılan olarak kapalıdır. Açıkken sayfa her açıldığında ve 10 dakika işlem yapılmadığında kilitlenir.'),
      el('p', { class: 'ikincil' }, 'Bu kilit ekranı başkalarının gözünden saklar; kayıtları şifrelemez, yedek dosyasını da korumaz.'),
      el('p', { class: 'ikincil' }, 'Şifreyi unutursanız: kilit ekranındaki “Şifremi unuttum”dan açma kodunuzla hemen, kodunuz yoksa 7 gün bekleyerek yeni şifre koyarsınız; ' + sec.kayitKisa + ' silinmez.'),
      el('p', null, el('b', 'Durum: '), acik ? 'Açık' : 'Kapalı'),
      acik && CM.sifreAc ? CM.sifreAc.satir({ id: KIM, siz: true, dogrula: function (x) { return K.dene(x); }, degisti: yenile }) : null,
      el('div', { class: 'dugmeler' },
        acik ? ui.dugme('Şimdi kilitle', { tur: 'ana', simge: 'kilit', tikla: kilitle }) : ui.dugme('Kilit koy', { tur: 'ana', simge: 'kilit', tikla: function () { yeniKur(yenile, false); } }),
        acik ? ui.dugme('Şifreyi değiştir', { tikla: function () { mevcutIste('Şifreyi değiştir', 'Devam', function () { setTimeout(function () { yeniKur(yenile, true); }, 100); }); } }) : null,
        acik ? ui.dugme('Kilidi kaldır', { tur: 'ikinci', tikla: function () { mevcutIste('Kilidi kaldır', 'Kilidi kaldır', function () { K.kaldir(); ui.bildir('Ekran kilidi kaldırıldı.'); yenile(); }); } }) : null));
  }

  return {
    kart: kart,
    baslat: function () { izle(); if (K.var()) kilitle(); },
    kilitliMi: function () { return kilitli; },
    acilinca: function (f) { if (kilitli) kuyruk.push(f); else f(); },
    kilitle: kilitle,
    /* Şimdiki şifreyi sorar; doğruysa sonra() çalışır. Kilit kurulu değilse sormadan çalışır. Yanlış şifrede pencere açık kalır, sonra() çalışmaz. */
    sifreSor: function (baslik, sonra) { if (!K.var()) { sonra(); return; } mevcutIste(baslik, 'Devam', sonra); },
    kur: function (yenile) { if (!K.var()) yeniKur(yenile || function () { }, false); },
    _sure: function (ms) { SURE = ms; }   // yalnız deneme için
  };
  };
})();
