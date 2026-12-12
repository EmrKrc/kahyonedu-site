/* Kahyon Çalışma Masası · profiller (madde 13: kardeşler aynı telefonda).
   Veri katmanı CM.veri.kisi (veri.js): her profilin kayıtları, fotoğrafları, yedeği, odak oturumu ve mektupları AYRI DB'dedir.
   Bu dosya: açılışta "Kim çalışıyor?" kapısı, 4 haneli PIN, Ayarlar › "Bu telefondaki profiller" kartı, üst çubukta profil adı.
   PIN şifreleme DEĞİLDİR; yalnız masayı açarken merak ya da yanlışlıkla bakmayı engeller (ekranda da böyle yazılır). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri, K = V.kisi;

  var KILIT_NOT = 'Bu kilit şifreleme değildir. Kayıtların tarayıcının deposunda durur; PIN yalnız masayı açarken kardeşinin ya da bir başkasının yanlışlıkla ya da merakla bakmasını engeller. Tarayıcı verilerine ya da telefonun kendisine erişebilen biri bunu aşabilir. Gerçek gizlilik için telefonun ekran kilidini kullan. PIN’i unutursan geri getirilemez; tek yol profili ve kayıtlarını silmektir, bu yüzden yedek almayı unutma.';

  /* ---------- açılış kapısı ---------- */
  function kapiGerekirse() {
    if (!K.bekliyor()) return Promise.resolve();
    return new Promise(function (coz) {
      var inertler = [document.getElementById('acilis'), document.getElementById('uygulama')].filter(Boolean);
      var kok = el('div', { id: 'kisiKapi', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'kkBaslik' });
      var secili = null, ic = el('div', { class: 'kk-ic' });
      if (CM.sahne) CM.sahne.ekle(kok);
      kok.appendChild(ic);
      function bitir() {
        if (kok.parentNode) kok.parentNode.removeChild(kok);
        inertler.forEach(function (e) { e.removeAttribute('inert'); });
        coz();
      }
      function ciz() {
        ui.bosalt(ic);
        var L = K.liste();
        var kutu = el('div', { class: 'kk-kutu' },
          el('h1', { id: 'kkBaslik', tabindex: '-1' }, 'Kim çalışıyor?'),
          el('p', { class: 'kk-aciklama' }, 'Bu telefonu kardeşinle paylaşıyorsan her biriniz kendi masasını açar. Kayıtlar ayrı durur; profiller birbirini görmez.'));
        if (!secili) {
          var ul = el('ul', { class: 'kk-liste' });
          L.forEach(function (p) {
            ul.appendChild(el('li', el('button', { type: 'button', class: 'dugme ikinci kk-profil', onclick: function () { sec(p); } },
              el('span', { class: 'kk-rozet', 'aria-hidden': 'true' }, String(p.ad || '?').trim().charAt(0).toLocaleUpperCase('tr')), el('span', { class: 'kk-ad' }, p.ad), p.kilitli ? el('small', { class: 'kk-kilit' }, ui.simge('kilit', { boyut: 16 }), 'PIN ile açılır') : null)));
          });
          kutu.appendChild(ul);
          kutu.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Yeni profil', { tur: 'sade', simge: 'arti', tikla: yeniProfil })));
        } else {
          var pin = ui.girdi({ tur: 'password', inputmode: 'numeric', en: 4, autocomplete: 'off', 'aria-label': secili.ad + ' profili için 4 haneli PIN', 'data-ilk-odak': '1' });
          var hata = el('p', { class: 'kk-hata', role: 'alert' });
          var acBtn = ui.dugme('Aç', { tur: 'ana', tikla: dene });
          function dene() {
            if (!K.pinGecerli(pin.value)) { hata.textContent = 'PIN 4 rakamdır.'; pin.focus(); return; }
            K.pinDene(secili.id, pin.value).then(function (r) {
              if (r.tamam) { if (K.sec(secili.id, true)) bitir(); return; }
              pin.value = '';
              hata.textContent = r.bekle ? 'Çok fazla deneme. ' + r.bekle + ' saniye sonra yeniden dene.' : (r.hata || 'PIN yanlış.');
              pin.focus();
            });
          }
          pin.addEventListener('input', function () { pin.value = pin.value.replace(/\D/g, '').slice(0, 4); hata.textContent = ''; if (pin.value.length === 4) dene(); });
          pin.addEventListener('keydown', function (o) { if (o.key === 'Enter') { o.preventDefault(); dene(); } });
          kutu.appendChild(el('p', el('b', secili.ad), ' profili kilitli.'));
          kutu.appendChild(ui.alan('4 haneli PIN', pin));
          kutu.appendChild(hata);
          kutu.appendChild(el('div', { class: 'dugmeler' }, acBtn, ui.dugme('Geri', { tur: 'ikinci', tikla: function () { secili = null; ciz(); } })));
          kutu.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('PIN’imi unuttum', { tur: 'sade', tikla: unuttum })));
        }
        ic.appendChild(kutu);
        var h = kok.querySelector('[data-ilk-odak]') || kok.querySelector('#kkBaslik');
        if (h) { try { h.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      }
      function sec(p) {
        if (!p.kilitli) { if (K.sec(p.id, false)) bitir(); return; }
        secili = p; ciz();
      }
      function unuttum() {
        var p = secili;
        ui.onayla({ baslik: 'PIN’ini unuttun mu?', metin: 'PIN geri getirilemez; tek yol “' + p.ad + '” profilini ve bu profilin bütün kayıtlarını silmektir. Yedek dosyan varsa yeni bir profilde geri yükleyebilirsin. Diğer profillere dokunulmaz.', evet: 'Profili ve kayıtlarını sil', hayir: 'Vazgeç', tehlike: true, yazarak: 'SİL' }).then(function (e) {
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
      function yeniProfil() {
        var ad = ui.girdi({ tur: 'text', en: 20, autocomplete: 'off', yer: 'Örn. Ayşe' }), hata = el('p', { class: 'kk-hata', role: 'alert' });
        ui.pencere({
          baslik: 'Yeni profil', icerik: [ui.alan('Profilin adı', ad, { ipucu: 'Boş başlar; diğer profillerin kayıtları görünmez.' }), hata],
          eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Oluştur', tur: 'ana', tikla: function () {
            var r = K.ekle(ad.value, null);
            if (r.hata) { hata.textContent = r.hata; ad.focus(); return false; }
            if (K.sec(r.id, true)) bitir();
          } }]
        });
      }
      inertler.forEach(function (e) { e.setAttribute('inert', ''); });
      document.body.appendChild(kok);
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
    var yeni = ui.girdi({ tur: 'text', en: 20, autocomplete: 'off', yer: 'Örn. Ayşe' });
    var hata = el('p', { class: 'kk-hata', role: 'alert' });
    ui.pencere({
      baslik: 'Profil ekle',
      icerik: [
        ilk ? ui.bilgi('Şu anki kayıtların ilk profilde olduğu gibi kalır; hiçbiri silinmez ya da taşınmaz. Yeni profil boş başlar ve ikisi birbirini görmez.', 'iyi') : null,
        ilk ? ui.alan('Şu anki kayıtlarının profil adı', ilkAd) : null,
        ui.alan('Yeni profilin adı', yeni), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Profil ekle', tur: 'ana', tikla: function () {
        var r = K.ekle(yeni.value, ilk ? ilkAd.value : null);
        if (r.hata) { hata.textContent = r.hata; return false; }
        ui.bildir('Profil eklendi. Geçmek için “Profil değiştir”e bas.');
        CM.ekran.yenile(); kisiDugmeKur();
      } }]
    });
  }
  function pinPenceresi(baslik, ikisi, tamam, mevcut) {
    var mev = mevcut ? ui.girdi({ tur: 'password', inputmode: 'numeric', en: 4, autocomplete: 'off' }) : null;
    var a = ikisi ? ui.girdi({ tur: 'password', inputmode: 'numeric', en: 4, autocomplete: 'off' }) : null;
    var b = ikisi ? ui.girdi({ tur: 'password', inputmode: 'numeric', en: 4, autocomplete: 'off' }) : null;
    var hata = el('p', { class: 'kk-hata', role: 'alert' });
    [mev, a, b].forEach(function (g) { if (g) g.addEventListener('input', function () { g.value = g.value.replace(/\D/g, '').slice(0, 4); hata.textContent = ''; }); });
    ui.pencere({
      baslik: baslik,
      icerik: [ui.bilgi(KILIT_NOT, 'uyari'), mev ? ui.alan('Şimdiki PIN', mev) : null, a ? ui.alan('Yeni PIN (4 rakam)', a) : null, b ? ui.alan('Yeni PIN’i tekrar yaz', b) : null, hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Tamam', tur: 'ana', tikla: function () {
        var id = K.aktif().id;
        function git() {
          if (ikisi) {
            if (!K.pinGecerli(a.value)) { hata.textContent = 'PIN tam 4 rakam olmalı.'; return false; }
            if (a.value !== b.value) { hata.textContent = 'İki PIN aynı değil.'; return false; }
          }
          return tamam(a ? a.value : null);
        }
        if (!mev) return git();
        if (!K.pinGecerli(mev.value)) { hata.textContent = 'Şimdiki PIN 4 rakamdır.'; return false; }
        return K.pinDene(id, mev.value).then(function (r) {
          if (!r.tamam) { hata.textContent = r.bekle ? r.bekle + ' saniye bekle.' : (r.hata || 'Şimdiki PIN yanlış.'); return false; }
          return git();
        });
      } }]
    });
  }
  function kilit(p) {
    if (!p.kilitli) {
      pinPenceresi('Kilit koy', true, function (pin) {
        return K.kilitKoy(p.id, pin).then(function (r) { if (r.hata) { ui.bildir(r.hata, { tur: 'uyari' }); return false; } ui.bildir('Kilit konuldu. Bu profil artık PIN ile açılır.'); CM.ekran.yenile(); });
      }, false);
      return;
    }
    ui.pencere({
      baslik: 'Kilit', icerik: el('p', '“' + p.ad + '” profili PIN ile kilitli.'),
      eylemler: [{ ad: 'Vazgeç', tur: 'sade' },
        { ad: 'PIN’i değiştir', tur: 'ikinci', tikla: function () { setTimeout(function () { pinPenceresi('PIN’i değiştir', true, function (pin) { return K.kilitKoy(p.id, pin).then(function (r) { if (r.hata) { ui.bildir(r.hata, { tur: 'uyari' }); return false; } ui.bildir('PIN değişti.'); CM.ekran.yenile(); }); }, true); }, 80); } },
        { ad: 'Kilidi kaldır', tur: 'tehlike', tikla: function () { setTimeout(function () { pinPenceresi('Kilidi kaldır', false, function () { var r = K.kilitKaldir(p.id); if (r.hata) { ui.bildir(r.hata, { tur: 'uyari' }); return false; } ui.bildir('Kilit kaldırıldı.'); CM.ekran.yenile(); }, true); }, 80); } }]
    });
  }
  function sil(p) {
    function onay() {
      ui.onayla({ baslik: '“' + p.ad + '” profili silinsin mi?', metin: 'Bu profilin bütün kayıtları (çalışma süreleri, testler, yanlış defteri ve fotoğrafları, notlar, mektuplar, ayarlar) bu telefondan kalıcı olarak silinir. Başka bir yerde kopyası yoksa geri getirilemez. Diğer profillere dokunulmaz.', evet: 'Profili ve kayıtlarını sil', hayir: 'Vazgeç', tehlike: true, yazarak: 'SİL' }).then(function (e) {
        if (!e) return;
        K.sil(p.id).then(function (r) { if (r.hata) ui.bildir(r.hata, { tur: 'uyari' }); else { ui.bildir('Profil silindi.'); CM.ekran.yenile(); } });
      });
    }
    if (!p.kilitli) { onay(); return; }
    var pin = ui.girdi({ tur: 'password', inputmode: 'numeric', en: 4, autocomplete: 'off' }), hata = el('p', { class: 'kk-hata', role: 'alert' });
    pin.addEventListener('input', function () { pin.value = pin.value.replace(/\D/g, '').slice(0, 4); hata.textContent = ''; });
    ui.pencere({ baslik: '“' + p.ad + '” profilinin PIN’i', icerik: [el('p', 'Başka birinin profilini silmeden önce onun PIN’i istenir.'), ui.alan('PIN', pin), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Devam', tur: 'ana', tikla: function () {
        return K.pinDene(p.id, pin.value).then(function (r) { if (!r.tamam) { hata.textContent = r.bekle ? r.bekle + ' saniye bekle.' : 'PIN yanlış.'; return false; } setTimeout(onay, 80); });
      } }] });
  }
  function kart() {
    var L = K.liste();
    var k = el('section', { class: 'kart', id: 'bolum-profiller', 'aria-label': 'Bu telefondaki profiller' }, ui.baslik('kisi', 'Bu telefondaki profiller', { tabindex: '-1' }));
    if (!L.length) {
      k.appendChild(el('p', 'Şu an bu telefonda tek kişi var. Kardeşin de kullanacaksa her biriniz için ayrı profil aç: kayıtlar, plan, yanlış defteri, soru fotoğrafları ve mektuplar birbirinden ayrı durur; profiller birbirini görmez.'));
      k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Profil ekle', { tur: 'ana', simge: 'arti', tikla: ekle })));
      k.appendChild(el('p', { class: 'ikincil' }, 'Profil eklemek şu anki kayıtlarına dokunmaz; onlar “ilk profil” olarak aynen kalır.'));
      return k;
    }
    var ul = el('ul', { class: 'kk-ayar-liste' });
    L.forEach(function (p) {
      var durum = [p.aktif ? 'Şu an bu profildesin' : null, p.kilitli ? 'PIN kilitli' : 'Kilitsiz'].filter(Boolean).join(' · ');
      ul.appendChild(el('li', { class: 'kk-ayar-satir' },
        el('div', { class: 'kk-ayar-ad' }, el('b', p.ad), el('small', durum)),
        el('div', { class: 'dugmeler' }, p.aktif
          ? [ui.dugme('Adı değiştir', { tur: 'sade', sinif: 'kucuk', etiket: p.ad + ' adını değiştir', tikla: function () { adIste('Profilin adı', p.ad, function (ad) { var r = K.adDegistir(p.id, ad); if (!r.hata) { ui.bildir('Ad değişti.'); CM.ekran.yenile(); kisiDugmeKur(true); } return r; }); } }),
            ui.dugme(p.kilitli ? 'Kilidi yönet' : 'Kilit koy', { tur: 'sade', sinif: 'kucuk', simge: 'kilit', etiket: p.ad + ' kilidi', tikla: function () { kilit(p); } })]
          : [ui.dugme('Sil', { tur: 'tehlike', sinif: 'kucuk', etiket: p.ad + ' profilini sil', tikla: function () { sil(p); } })])));
    });
    k.appendChild(ul);
    k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Profil ekle', { tur: 'ikinci', simge: 'arti', tikla: ekle }), ui.dugme('Profil değiştir', { tur: 'ana', simge: 'kisi', tikla: function () { K.degistir(); } })));
    k.appendChild(el('p', { class: 'ikincil' }, 'Yedek al, yedekten geri yükle ve “Tüm verimi sil” yalnız şu an açık profilin kayıtlarını kapsar; her profil kendi yedeğini almalı. Açık profili silmek için önce başka profile geç.'));
    k.appendChild(ui.bilgi(KILIT_NOT, 'uyari'));
    return k;
  }

  /* ---------- üst çubukta kim açık ---------- */
  function kisiDugmeKur(yenile) {
    var ust = document.querySelector('.ust'), var_ = document.getElementById('kisiDugme'), a = K.aktif();
    if (!ust) return;
    if (!a || !K.var()) { if (var_) var_.parentNode.removeChild(var_); return; }
    if (var_ && !yenile) return;
    if (var_) var_.parentNode.removeChild(var_);
    ust.appendChild(el('button', { type: 'button', id: 'kisiDugme', class: 'dugme sade', 'aria-label': 'Açık profil: ' + a.ad + '. Profilleri yönet', title: 'Profilleri yönet',
      onclick: function () { CM.ekran.git('ayarlar', 'profiller'); } }, ui.simge('kisi', { boyut: 20 }), el('span', { class: 'kisi-ad' }, a.ad)));
  }

  CM.kisi = { kapi: kapiGerekirse, kart: kart, KILIT_NOT: KILIT_NOT };
  CM.olay.dinle('ekran', function () { kisiDugmeKur(); });
  CM.olay.dinle('acilis-bitti', function () { kisiDugmeKur(); });
})();
