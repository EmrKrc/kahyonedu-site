/* Masadayım · kayıt güvencesi (20.12): öğrenci masası, veli ve öğretmen sayfasında ORTAK küçük yardımcı.
   1) iPhone/iPad erken uyarı kartı: Safari, ana ekrana eklenmemiş sitenin kayıtlarını uzun süre açılmazsa silebilir. Yalnız iOS + ana ekrandan açılmamış + uygulama içi pencere değil
      + ilk gerçek kayıttan sonra (aynı gün) çıkar. "Sonra" 3 gün susturur; kurulana kadar döner. Hiçbir kayıt biçimi değişmez; susturma V.ic'te (yedeğe girmez).
   2) Kalıcı saklama durumu: tek sade yazı (Ayarlar / Yedek kartında). Kalıcı saklama isteği veri.js'te ilk kayıtta zaten yapılır.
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

  /* "Nasıl eklenir?" penceresi; siz: veli/öğretmen dili */
  K.nasil = function (siz, yedekAl) {
    var ad = function (a, b) { return siz ? a : b; };
    return ui.pencere({
      baslik: 'Ana ekrana nasıl eklenir?',
      icerik: [
        el('div', { class: 'yigin sik' },
          el('p', el('b', '1. Önce yedek alın. '.replace('alın', ad('alın', 'al'))), 'iPhone’da ana ekrandaki uygulamanın kayıtları Safari’dekiyle ortak değildir.'),
          el('p', el('b', '2. Paylaş düğmesine ' + ad('dokunun', 'dokun') + '. '), 'Kare içinden yukarı çıkan ok; iPhone’da altta, iPad’de üstte. Görünmüyorsa önce ⋯ düğmesine ' + ad('basın', 'bas') + '.'),
          el('p', el('b', '3. “Ana Ekrana Ekle”yi ' + ad('seçin', 'seç') + '. '), 'Listeyi aşağı kaydırınca çıkar.'),
          el('p', el('b', '4. Sağ üstteki “Ekle”ye ' + ad('basın', 'bas') + '. ')),
          el('p', el('b', '5. Ana ekrandaki simgeden ' + ad('açın', 'aç') + ' ve “Yedekten geri yükle”yi ' + ad('kullanın', 'kullan') + '. '), 'Yedek dosyasını ' + ad('seçersiniz.', 'seçersin; ya da bir cihazdan öbürüne karekodla taşıyabilirsin.'))),
        el('p', { class: 'ikincil' }, 'Yedek almadan eklerseniz eski kayıtlar Safari’de kalır; yedek dosyanız varsa yine geri yüklenir.'.replace('eklerseniz', ad('eklerseniz', 'eklersen')).replace('yedek dosyanız', ad('yedek dosyanız', 'yedek dosyan')))],
      eylemler: [{ ad: 'Kapat', tur: 'ikinci' }].concat(yedekAl ? [{ ad: 'Yedek al', tur: 'ana', tikla: function () { yedekAl(); return false; } }] : [])
    });
  };

  /* kart({rol:'ogrenci'|'veli'|'ogretmen', siz:bool, gercek:fn→bool, yedekAl:fn}) → öğe | null */
  K.kart = function (o) {
    if (!K.uygun() || !o || !o.gercek || !o.gercek() || susuyor(o.rol)) return null;
    var siz = !!o.siz, kart = el('section', { class: 'kart vurgu b-kayitkoru', 'aria-label': 'Kayıtların silinmesin' }, ui.baslik('kilit', siz ? 'iPhone’da kayıtlarınız silinmesin' : 'iPhone’da kayıtların silinmesin'),
      el('p', siz ? 'Masayı ana ekrana ekleyin.' : 'Masayı ana ekrana ekle.'),
      ui.neden ? ui.neden(null, 'Safari, ana ekrana eklenmemiş sitenin kayıtlarını uzun süre açılmazsa silebilir. Ana ekrandaki uygulamanın kayıtları Safari’dekiyle ortak değildir: eklemeden önce “Yedek al”, ekledikten sonra “Yedekten geri yükle”' + (siz ? '' : ' (ya da karekodla taşı)') + ' adımını ' + (siz ? 'uygulayın' : 'uygula') + '.', { ad: 'Neden?' }) : null,
      el('div', { class: 'dugmeler' },
        ui.dugme('Nasıl eklenir?', { tur: 'ana', tikla: function () { K.nasil(siz, o.yedekAl); } }),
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
})();
