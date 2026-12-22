/* js/cekirdek/sifreac.js · Şifresini unutan (22.12): kayıt silinmeden yeni şifre. Öğrenci kapısı, veli ve öğretmen kilidi AYNI ekranı kullanır.
   Kural ve doğrulama CM.veri.acma'dadır (veri.js); burada yalnız ekran var.
     CM.sifreAc.unuttum({id, siz, ad, bio, getir, sil, silAlt, acildi}) → "Şifreni unuttun mu?" penceresi
        id: profil kimliği | '_ogr' | '_veli' · bio: parmak izi kullanılabiliyor mu · getir: bağlı öbür cihazdan getir (yalnız eşitleme açıksa)
        sil: en son çare, kayıtları silen eski yol · acildi(): yeni şifre kondu, ekran açılsın
     CM.sifreAc.kodAl({id, siz, dogrula}) → açma kodu alma penceresi. dogrula(pin) → Promise<{tamam|hata|bekle}>; verilirse önce şimdiki şifre sorulur. Promise<bool> saklandı mı
     CM.sifreAc.satir({id, siz, dogrula, degisti}) → Ayarlar'daki satır · CM.sifreAc.kart({id, siz, dogrula, gercek}) → hatırlatma kartı | null
     CM.sifreAc.durum(id, siz) → "Şifre yenileme bekliyor…" metni | '' · CM.sifreAc.haber(id, siz) → iptal olan bekleme bir kez bildirilir */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, V = CM.veri, A = V && V.acma;
  if (!ui || !A) return;
  var el = ui.el, T = ui.tarih, S = CM.sifreAc = {}, GUN = 864e5;

  function dil(siz) { return function (sizli, senli) { return siz ? sizli : senli; }; }
  function an(ms) { var d = new Date(ms); return T.trTarih(d, { gun: true }) + ', saat ' + T.saat(d); }
  function kalan(ms) {
    var dk = Math.max(1, Math.ceil(ms / 60000)), g = Math.floor(dk / 1440), s = Math.floor((dk % 1440) / 60);
    return g ? g + ' gün' + (s ? ' ' + s + ' saat' : '') : s ? s + ' saat' : dk + ' dakika';
  }
  function hataEl() { return el('p', { class: 'kk-hata', role: 'alert' }); }
  function pinGirdi(etiket, hata, ilk) {
    var g = ui.girdi({ tur: 'password', inputmode: 'numeric', pattern: '[0-9]*', en: 4, autocomplete: 'off', 'aria-label': etiket });
    if (ilk) g.setAttribute('data-ilk-odak', '1');
    g.addEventListener('input', function () { g.value = g.value.replace(/\D/g, '').slice(0, 4); if (hata) hata.textContent = ''; });
    return g;
  }
  function sonra(fn) { setTimeout(fn, 90); }      // önceki pencerenin geçmiş kaydı kapansın, sonra yenisi açılsın

  /* ---------- yeni şifre ---------- */
  function yeniSifre(s, kanit) {
    var d = dil(s.siz), hata = hataEl(), a = pinGirdi('Yeni şifre, 4 rakam', hata, true), b = pinGirdi('Yeni şifre, tekrar', hata);
    ui.pencere({ baslik: 'Yeni şifre', icerik: [el('p', (s.ad ? '“' + s.ad + '” için ' : '') + d('yeni 4 haneli bir şifre yazın. Kayıtlarınız olduğu gibi kalır.', 'yeni 4 haneli bir şifre yaz. Kayıtların olduğu gibi kalır.').replace(/^y/, s.ad ? 'y' : 'Y')), ui.alan('Yeni şifre (4 rakam)', a), ui.alan(d('Şifreyi tekrar yazın', 'Şifreyi tekrar yaz'), b), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Kaydet ve aç', tur: 'ana', tikla: function () {
        if (!V.kisi.pinGecerli(a.value)) { hata.textContent = 'Şifre tam 4 rakam olmalı.'; a.focus(); return false; }
        if (V.kisi.pinBasit(a.value)) { hata.textContent = d('Bu şifre kolay tahmin edilir; başka bir şifre seçin.', 'Bu şifre kolay tahmin edilir; başka bir şifre seç.'); a.focus(); return false; }
        if (a.value !== b.value) { hata.textContent = 'İki şifre aynı değil.'; b.focus(); return false; }
        return A.yenile(s.id, kanit, a.value).then(function (r) {
          if (!r.tamam) { hata.textContent = r.hata || d('Kaydedilemedi. Yeniden deneyin.', 'Kaydedilemedi. Yeniden dene.'); return false; }
          return true;
        });
      } }] }).bitti.then(function (v) {
        if (v !== true) return;
        sonra(function () { if (s.acildi) s.acildi(); ui.bildir('Şifre yenilendi. Kayıtlar yerinde.'); });
      });
  }

  /* ---------- 1) kodum var ---------- */
  function kodSor(s) {
    var d = dil(s.siz), hata = hataEl(), alindi = A.gun(s.id), kod = '';
    var g = ui.girdi({ tur: 'text', class: 'girdi sa-kod-girdi', autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', yer: 'ABCD-EFGH-JKMN', 'aria-label': 'Şifre açma kodu', 'data-ilk-odak': '1' });
    g.addEventListener('input', function () { hata.textContent = ''; });
    /* Tek satırlık alan, yapıştırılan e-postanın satır sonlarını siler ve kodu bozar: kod panodaki metinden önce ayıklanır. */
    g.addEventListener('paste', function (o) {
      var t = ''; try { t = (o.clipboardData || window.clipboardData).getData('text'); } catch (e) { t = ''; }
      var k = A.ayikla(t); if (k) { o.preventDefault(); g.value = A.bicim(k); hata.textContent = ''; }
    });
    ui.pencere({ baslik: d('Açma kodunuzu yazın', 'Açma kodunu yaz'),
      icerik: [el('p', 'Kod 12 harf ve rakamdır; ' + d('kâğıda yazdıysanız kâğıtta, kendinize gönderdiyseniz e-postanızda durur.', 'kâğıda yazdıysan kâğıtta, kendine gönderdiysen e-postanda durur.')), alindi && T.gecerli(alindi) ? el('p', { class: 'ikincil' }, 'Kod ' + T.trTarih(alindi, { yil: true }) + ' günü bu cihazda alındı.') : null, ui.alan('Şifre açma kodu', g, { ipucu: d('E-postanın tamamını da yapıştırabilirsiniz; kodu biz buluruz.', 'E-postanın tamamını da yapıştırabilirsin; kodu biz buluruz.') }), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Devam', tur: 'ana', tikla: function () {
        return A.dene(s.id, g.value).then(function (r) {
          if (!r.tamam) { hata.textContent = r.hata; g.focus(); return false; }
          kod = g.value; g.value = ''; return true;
        });
      } }] }).bitti.then(function (v) { if (v === true) sonra(function () { yeniSifre(s, { kod: kod }); }); });
  }

  /* ---------- 2) kodum yok: 7 gün ---------- */
  var NEDEN = function (d) { return el('div', { class: 'yigin sik' },
    el('p', d('Cihazınızı', 'Cihazını') + ' eline alan biri şifre' + d('nizi', 'ni') + ' hemen değiştiremesin diye. ' + d('Bu sürede şifrenizi hatırlayıp yazarsanız bekleme iptal olur.', 'Bu sürede şifreni hatırlayıp yazarsan bekleme iptal olur.')),
    el('p', 'Süre cihazın saatine göre değil, Masadayım’ın yayın sunucusunun saatine göre sayılır; başlatırken ve bitirirken internet gerekir. Sunucuya hiçbir bilgi' + d('niz', 'n') + ' gönderilmez.')); };
  function bekleyis(s) {
    var d = dil(s.siz), var_ = A.bekleme(s.id), hata = hataEl(), bilgi = el('div', { class: 'yigin sik', 'aria-live': 'polite' });
    function yaz(biter) { ui.bosalt(bilgi); bilgi.appendChild(ui.bilgi(el('div', { class: 'yigin sik' }, el('p', el('b', d('Yeni şifrenizi koyabileceğiniz gün: ', 'Yeni şifreni koyabileceğin gün: ')), an(biter) + '.'), el('p', d('O gün bu ekrana dönüp “Yeni şifremi koy”a basın. Sayfayı kapatabilirsiniz; süre işlemeye devam eder.', 'O gün bu ekrana dönüp “Yeni şifremi koy”a bas. Sayfayı kapatabilirsin; süre işlemeye devam eder.'))), 'iyi')); }
    if (var_) yaz(var_.biter);
    else bilgi.appendChild(el('p', d('Kodunuz yoksa 7 gün sonra yeni şifre koyabilirsiniz. Kayıtlarınız silinmez.', 'Kodun yoksa 7 gün sonra yeni şifre koyabilirsin. Kayıtların silinmez.')));
    var p = ui.pencere({ baslik: var_ ? 'Şifre yenileme bekliyor' : '7 gün bekleyerek yenile', icerik: [bilgi, ui.neden(null, NEDEN(d), { ad: 'Neden 7 gün?' }), hata],
      eylemler: [{ ad: 'Kapat', tur: 'ikinci' }, { ad: var_ ? 'Yeni şifremi koy' : '7 günü başlat', tur: 'ana', tikla: function () {
        hata.textContent = '';
        if (!A.bekleme(s.id)) return A.beklet(s.id).then(function (r) {
          if (r.hata) { hata.textContent = r.hata; return false; }
          yaz(r.biter); p.alt.lastChild.textContent = 'Yeni şifremi koy'; if (s.degisti) s.degisti(); return false;
        });
        return A.bekletBak(s.id).then(function (r) {
          if (r.hazir) return true;
          hata.textContent = r.hata || 'Süre dolmadı; ' + kalan(r.biter - r.simdi) + ' var.'; return false;
        });
      } }] });
    p.bitti.then(function (v) { if (v === true) sonra(function () { yeniSifre(s, { bekledi: true }); }); });
  }

  /* ---------- "Şifreni unuttun mu?" ---------- */
  S.unuttum = function (s) {
    var d = dil(s.siz), bekle = A.bekleme(s.id), p, L = [];
    function git(fn) { return function () { p.kapat(undefined); sonra(function () { fn(s); }); }; }
    if (bekle) L.push(ui.satir({ simge: 'saat', baslik: 'Şifre yenileme bekliyor', alt: an(bekle.biter) + ' ve sonrasında ' + d('yeni şifrenizi koyarsınız.', 'yeni şifreni koyarsın.'), tikla: git(bekleyis) }));
    if (s.bio) L.push(ui.satir({ simge: 'tik', baslik: 'Parmak izim ya da yüzümle yenile', alt: d('Cihaz sizi tanıyınca yeni şifre koyarsınız.', 'Cihaz seni tanıyınca yeni şifre koyarsın.'), tikla: git(function () {
      s.bio().then(function (r) { if (r.tamam) yeniSifre(s, { bio: true }); else ui.bildir('Doğrulanamadı. ' + d('Başka bir yol seçin.', 'Başka bir yol seç.'), { tur: 'uyari' }); });
    }) }));
    if (A.var(s.id)) L.push(ui.satir({ simge: 'kilit', baslik: 'Şifre açma kodum var', alt: d('Kodu yazar, hemen yeni şifre koyarsınız.', 'Kodu yazar, hemen yeni şifre koyarsın.'), tikla: git(kodSor) }));
    if (s.getir) L.push(ui.satir({ simge: 'telefon', baslik: 'Kayıtlarımı öbür cihazımdan getir', alt: 'Bağlı cihazın açıksa: yeni profil açar, kodu ondan alırsın.', tikla: git(function () { s.getir(); }) }));
    if (!bekle) L.push(ui.satir({ simge: 'saat', baslik: A.var(s.id) ? 'Kodum yanımda değil, 7 gün beklerim' : 'Kodum yok, 7 gün beklerim', alt: d('Süre dolunca yeni şifre koyarsınız.', 'Süre dolunca yeni şifre koyarsın.'), tikla: git(bekleyis) }));
    p = ui.pencere({ baslik: d('Şifrenizi mi unuttunuz?', 'Şifreni mi unuttun?'), icerik: [
      el('p', d('Kayıtlarınız duruyor. Yeni şifre koymak için bir yol seçin:', 'Kayıtların duruyor. Yeni şifre koymak için bir yol seç:')),
      el('div', { class: 'liste sa-yollar' }, L),
      el('details', { class: 'kt-neden' }, el('summary', 'Hiçbiri olmazsa', ui.simge('okasagi', { boyut: 18 })), el('div', { class: 'kt-neden-ic yigin sik' },
        el('p', s.silAlt), el('div', { class: 'dugmeler' }, ui.dugme(s.silAd || 'Kayıtları sil', { tur: 'tehlike', sinif: 'kucuk', tikla: git(function () { s.sil(); }) })))),
      el('p', { class: 'ikincil' }, d('Şifrenizi biz bilmeyiz ve yenileyemeyiz. Bizden olduğunu söyleyip kod isteyen birine kodu vermeyin.', 'Şifreni biz bilmeyiz ve yenileyemeyiz. Bizden olduğunu söyleyip kod isteyen birine kodu verme.'))],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }] });
    return p;
  };

  /* ---------- kod al ---------- */
  function posta(siz, kod) {
    var d = dil(siz);
    return 'mailto:?subject=' + encodeURIComponent('Masadayım şifre açma kodum') + '&body=' + encodeURIComponent([
      'Şifre açma kodum: ' + kod + ' ', '', d('Şifremi unutursam bu kodla yeni şifre koyacağım.', 'Şifremi unutursam bu kodla yeni şifre koyacağım.'),
      'Kod yalnız alındığı cihazda çalışır. Kodu bilen masayı açabilir; kimseyle paylaşma.', '', 'https://kahyonmasa.com.tr'].join('\r\n'));
  }
  function kodGoster(s) {
    var d = dil(s.siz), eski = A.var(s.id);
    return A.uret().then(function (u) {
      if (u.hata) { ui.bildir(u.hata, { tur: 'uyari' }); return false; }
      var kod = A.bicim(u.kod), kayitli = false, durum = el('p', { class: 'kk-hata sa-durum', role: 'status' });
      function sakla() {
        if (!kayitli) kayitli = A.sakla(s.id, u.kayit);
        if (!kayitli) durum.textContent = d('Kod bu cihaza kaydedilemedi; bu kodu kullanmayın. Yer açıp yeniden deneyin.', 'Kod bu cihaza kaydedilemedi; bu kodu kullanma. Yer açıp yeniden dene.');
        return kayitli;
      }
      var ep = el('a', { class: 'dugme ikinci', href: posta(s.siz, kod), onclick: function (o) {
        if (!sakla()) { o.preventDefault(); return; }
        durum.classList.add('iyi'); durum.textContent = d('E-posta uygulamanız açılınca kendi adresinizi yazıp gönderin. Açılmadıysa “Kopyala”ya basıp kendinize gönderin.', 'E-posta uygulaman açılınca kendi adresini yazıp gönder. Açılmadıysa “Kopyala”ya basıp kendine gönder.');
      } }, ui.simge('zarf', { boyut: 20 }), 'E-postama gönder');
      var p = ui.pencere({ baslik: d('Şifre açma kodunuz', 'Şifre açma kodun'), icerik: [
        el('p', d('Şifrenizi unutursanız bu kodla yeni şifre koyarsınız; kayıtlarınız olduğu gibi kalır.', 'Şifreni unutursan bu kodla yeni şifre koyarsın; kayıtların olduğu gibi kalır.')),
        el('p', { class: 'sa-kod', 'data-ilk-odak': '1', tabindex: '-1', 'aria-label': 'Kod: ' + u.kod.split('').join(' ') }, kod),
        el('div', { class: 'dugmeler' }, ep, ui.dugme('Kopyala', { tur: 'ikinci', simge: 'belge', tikla: function () {
          if (!sakla()) return;
          ui.kopyala(kod).then(function (ok) { durum.classList.toggle('iyi', ok); durum.textContent = ok ? d('Kopyalandı. Güvendiğiniz bir yere yapıştırın.', 'Kopyalandı. Güvendiğin bir yere yapıştır.') : d('Kopyalanamadı; kodu kâğıda yazın.', 'Kopyalanamadı; kodu kâğıda yaz.'); });
        } })),
        durum,
        el('ul', { class: 'sa-kural' },
          el('li', d('Kodu kimseye vermeyin; bilen kişi bu cihazdaki kayıtlarınızı açabilir.', 'Kodu kimseye verme; bilen kişi bu cihazda masanı, mektuplarını da açabilir.')),
          el('li', 'Kod yalnız bu cihazda çalışır. Kopyası bizde yoktur; ' + d('kaybederseniz Ayarlar’dan yenisini alırsınız.', 'kaybedersen Ayarlar’dan yenisini alırsın.')),
          eski ? el('li', d('Bu kodu saklayınca eski kodunuz çalışmaz.', 'Bu kodu saklayınca eski kodun çalışmaz.')) : null,
          s.siz ? null : el('li', '18 yaşından küçüksen ve kaybetmekten korkuyorsan kodu evde güvendiğin bir yetişkinle birlikte sakla.'))],
        eylemler: [{ ad: 'Sonra', tur: 'sade' }, { ad: 'Kâğıda yazdım', tur: 'ana', tikla: function () { return sakla() ? true : false; } }] });
      return p.bitti.then(function () {
        if (kayitli) { ui.bildir('Şifre açma kodu hazır.'); if (s.degisti) s.degisti(); }
        return kayitli;
      });
    });
  }
  S.kodAl = function (s) {
    if (!s.dogrula) return kodGoster(s);
    var d = dil(s.siz), hata = hataEl(), g = pinGirdi('Şimdiki şifre, 4 rakam', hata, true);
    return ui.pencere({ baslik: 'Şifre açma kodu', icerik: [el('p', d('Kod masanın anahtarıdır; önce şimdiki şifrenizi yazın.', 'Kod masanın anahtarıdır; önce şimdiki şifreni yaz.')), ui.alan('Şimdiki şifre', g), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Devam', tur: 'ana', tikla: function () {
        if (!V.kisi.pinGecerli(g.value)) { hata.textContent = 'Şifre 4 rakamdır.'; g.focus(); return false; }
        var x = g.value; g.value = '';
        return s.dogrula(x).then(function (r) {
          if (r.tamam) return true;
          hata.textContent = r.bekle ? 'Çok fazla yanlış deneme. ' + r.bekle + ' saniye sonra yeniden ' + d('deneyin.', 'dene.') : r.hata || 'Şifre yanlış.'; g.focus(); return false;
        });
      } }] }).bitti.then(function (v) { return v === true ? new Promise(function (c) { sonra(function () { kodGoster(s).then(c); }); }) : false; });
  };

  /* ---------- Ayarlar satırı ---------- */
  S.satir = function (s) {
    var g = A.gun(s.id), v = A.var(s.id), son = A.son(s.id), yol = son && { kod: 'açma koduyla', bekleme: '7 gün beklenerek', bio: 'parmak izi ya da yüzle' }[son.yol];
    return el('div', { class: 'kk-secenek sa-satir' },
      el('span', { class: 'kk-secenek-metin' }, el('span', 'Şifre açma kodu'),
        el('small', v ? (g && T.gecerli(g) ? T.trTarih(g, { yil: true }) + ' günü alındı.' : 'Alındı.') : dil(s.siz)('Şifrenizi unutursanız kayıt silinmeden yenisini koyarsınız.', 'Şifreni unutursan kayıt silinmeden yenisini koyarsın.')),
        son ? el('small', 'Şifre en son ' + T.trTarih(new Date(son.z), { yil: true }) + ' günü ' + yol + ' yenilendi.') : null),
      ui.dugme(v ? 'Yeni kod al' : 'Kod al', { tur: v ? 'sade' : 'ikinci', sinif: 'kucuk', etiket: v ? 'Yeni şifre açma kodu al' : 'Şifre açma kodu al', tikla: function () { S.kodAl(s); } }));
  };
  /* ---------- hatırlatma kartı: en çok üç kez, yedi gün arayla ---------- */
  S.kart = function (s) {
    if (!s.id || !A.sorulsun(s.id) || !s.gercek || !s.gercek()) return null;
    var d = dil(s.siz), k = el('section', { class: 'kart b-sifreac', 'aria-label': 'Şifre açma kodu' }, ui.baslik('kilit', d('Şifrenizi unutursanız', 'Şifreni unutursan')),
      el('p', d('Bir açma kodu alın; kayıtlarınız silinmeden yeni şifre koyarsınız.', 'Bir açma kodu al; kayıtların silinmeden yeni şifre koyarsın.')),
      el('div', { class: 'dugmeler' }, ui.dugme('Kod al', { tur: 'ikinci', etiket: 'Şifre açma kodu al', tikla: function () { S.kodAl(s).then(function (v) { if (v && k.parentNode) k.parentNode.removeChild(k); }); } }),
        ui.dugme('Sonra', { tur: 'sade', etiket: 'Şifre açma kodunu sonra al', tikla: function () { A.sustur(s.id); if (k.parentNode) k.parentNode.removeChild(k); } })));
    return k;
  };
  S.durum = function (id) { var b = A.bekleme(id); return b ? 'Şifre yenileme bekliyor: ' + an(b.biter) : ''; };
  S.haber = function (id, siz) {
    if (!A.iptalAl(id)) return;
    ui.bildir(dil(siz)('Bu cihazda şifre yenileme başlatılmıştı; şifrenizi yazdığınız için iptal oldu. Siz başlatmadıysanız şifrenizi değiştirin.', 'Bu cihazda şifre yenileme başlatılmıştı; şifreni yazdığın için iptal oldu. Sen başlatmadıysan şifreni değiştir.'), { tur: 'uyari', sure: 0 });
  };
})();
