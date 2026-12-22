/* Masadayım · veli sayfası ve öğretmen ekranının ORTAK işlevleri (23.12; kesin tasarım P9, P13, P20). Yalnız bu iki sayfada yüklenir.
   CM.ortakRol:
     iosGerek() → bool                         iPhone/iPad TARAYICISINDA mıyız (ana ekrandan açılmamış)?
     iosSor({rol, baglanti, burada}) → bool    "Bu özeti sakla" / "Sınıfa ekle"den önce: özet uygulamaya nasıl geçer? true: pencere açıldı (çağıran beklemeli);
                                               false: soru gerekmedi (çağıran bugünkü gibi kaydeder). rol: 'veli' | 'ogretmen' · baglanti: özetin tam bağlantısı (metin ya da işlev)
                                               · burada(): "Şimdilik burada sakla" seçilince çağrılır.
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
    var ogr = s.rol === 'ogretmen', o = ortam(), A = akis();
    var DUGME = ogr ? '“Gelen özetleri ekle”ye' : '“Çocuğumun gönderdiği özeti aç”a', ROL = ogr ? '“Öğretmenim”i' : '“Veliyim”i';
    function burada() { A.kapat(); if (s.burada) setTimeout(s.burada, 120); }   // pencere kapanışı geri tuşu geçmişini bir adım geri alır; sıradaki pencere ondan sonra açılır
    /* "Bağlantıyı kopyala": kopyalanamazsa bağlantı elle seçilecek kutuda gösterilir. kopyalandi(): işaret yazmak için. */
    function kopyaAdim(metin, ad, kopyalandi) {
      var durum = el('p', { class: 'ikincil', role: 'status' }), kutu = ui.metinAlani({ satir: 3, en: 13000 });
      kutu.value = bag; kutu.readOnly = true; kutu.hidden = true; kutu.setAttribute('aria-label', 'Özet bağlantısı');
      var d = ui.dugme(ad, { tur: 'ana', simge: 'baglanti', tikla: function () {
        ui.kopyala(bag).then(function (tamam) {
          if (tamam) { durum.textContent = 'Kopyalandı.'; if (kopyalandi) kopyalandi(); return; }
          durum.textContent = 'Kendiliğinden kopyalanamadı; aşağıdaki bağlantıyı elle seçip kopyalayın.'; kutu.hidden = false;
          try { kutu.focus(); kutu.select(); } catch (e) { /* yok say */ }
        });
      } });
      return el('li', el('div', { class: 'yigin sik' }, el('span', metin), el('div', { class: 'dugmeler' }, d), durum, kutu));
    }
    function adim(m) { return el('li', el('span', m)); }
    var UYARI = 'Bu bağlantıyı yalnız kendi Masadayım uygulamanıza yapıştırın. Açan herkes özeti görür.';
    function ikiAdim() {
      A.goster({ baslik: 'Özeti Masadayım’da açın',
        icerik: [
          el('ol', { class: 'adimlar' },
            kopyaAdim('Bu özetin bağlantısını kopyalayın.', 'Bağlantıyı kopyala'),
            adim('Ana ekrandaki Masadayım’ı açın, ' + DUGME + ' dokunun.')),
          el('p', UYARI),
          el('div', { class: 'dugmeler' }, ui.dugme('Uygulamayı kaldırdım', { tur: 'sade', tikla: function () { lsKoy(IOS_ISARET, null); ucAdim(); } }))],
        eylemler: [{ ad: 'Şimdilik burada sakla', tikla: burada }] });
    }
    function ucAdim() {
      A.goster({ baslik: cihazAd() + ' özetler Masadayım uygulamasında saklanır',
        icerik: [
          el('p', 'Tarayıcıda saklanan kayıtlar uzun süre açılmazsa silinebilir.'),
          el('ol', { class: 'adimlar' },
            el('li', el('span', 'Paylaş düğmesine dokunun, “Ana Ekrana Ekle”yi seçin, “Ekle”ye basın. ', el('b', 'Yalnız bir kez ekleyin.'))),
            kopyaAdim('Bu özetin bağlantısını kopyalayın.', 'Bağlantıyı kopyala', function () { lsKoy(IOS_ISARET, '1'); }),   // 2. adıma gelen, 1. adımı tamamlamıştır: sonraki haftalarda soru sorulmaz
            adim('Ana ekrandaki Masadayım’ı açın, ' + ROL + ' seçin, ' + DUGME + ' dokunun.')),
          el('p', UYARI)],
        eylemler: [{ ad: 'Şimdilik burada sakla', tikla: burada }] });
    }
    function soru() {
      A.goster({ baslik: 'Masadayım ana ekranınızda var mı?',
        icerik: [el('p', { class: 'ikincil' }, 'Daha önce “Ana Ekrana Ekle” ile eklediyseniz vardır.')],
        eylemler: [{ ad: 'Hayır', tikla: ucAdim }, { ad: 'Evet, var', tur: 'ana', tikla: function () { lsKoy(IOS_ISARET, '1'); ikiAdim(); } }] });
    }
    /* Bir uygulamanın kendi penceresi (Instagram, Messenger…): "Ana Ekrana Ekle" orada bulunmaz; ilk adım tarayıcıda açmaktır. */
    function icPencere() {
      A.goster({ baslik: 'Önce bu sayfayı tarayıcınızda açın',
        icerik: [
          el('p', (o.ic && o.ic !== 'uygulama' ? o.ic + ' penceresinde' : 'Bu pencerede') + ' “Ana Ekrana Ekle” bulunmaz.'),
          el('ol', { class: 'adimlar' },
            kopyaAdim('Bu özetin adresini kopyalayın.', 'Adresi kopyala'),
            adim('Safari’yi açıp adres çubuğuna yapıştırın. Özet orada açılır; saklama adımları orada gösterilir.')),
          el('p', 'Bu adresi yalnız kendi tarayıcınıza yapıştırın. Açan herkes özeti görür.')],
        eylemler: [{ ad: 'Şimdilik burada sakla', tikla: burada }] });
    }
    if (o.ic) icPencere(); else if (O.iosKurulu()) ikiAdim(); else soru();
    return true;
  };
})();
