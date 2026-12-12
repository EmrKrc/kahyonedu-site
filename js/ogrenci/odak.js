/* Kahyon Çalışma Masası · Odak modu.
   Tam ekran sayaç + mola. Ekranın kararmasını Wake Lock (varsa) engeller; yoksa dürüstçe söylenir.
   Masa bildirim göndermez; telefonun "Rahatsız etme" modunu öğrenci kendisi açar (masa bunu açamaz).
   DENEME KİPİ: mola yok, duraklatma yok; süre sınavın gerçek oturum süresidir (ya da öğrencinin kendi yazdığı süre).
   Süre zaman damgasıyla ölçülür (sekme arkada kalsa, sayfa yenilense de şaşmaz). Devam eden oturum iç kayıtta (V.ic 'odak', yedeğe girmez) durur.
   Çalışma bitince geçen süre günlük kayda 'sayac' kaynağıyla yazılır (Bugün'deki sayaçla aynı: "sayaçla"). Deneme süresi yalnız öğrenci onaylarsa yazılır. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  if (!ui || !V || !S || !CM.ekran) return;
  var O = CM.odak = CM.odak || {};
  var IC = 'odak';

  var kok = null, tik = null, kilit = null, kilitVar = null, durum = null;
  var taslak = { mod: 'odak', ders: '', calis: 25, mola: 5, oturum: '', kendi: 60 };

  function dersAd(kod) { return kod ? (S.dersAd(kod) || 'Ders') : null; }
  function iki(n) { return ('0' + n).slice(-2); }
  function sureYaz(ms) {
    var sn = Math.max(0, Math.ceil(ms / 1000)), s = Math.floor(sn / 3600), d = Math.floor((sn % 3600) / 60), k = sn % 60;
    return (s ? s + ':' + iki(d) : String(d)) + ':' + iki(k);
  }
  function kalanMs(d) { return d.duraklat != null ? d.duraklat : Math.max(0, (d.bitis || 0) - Date.now()); }
  function kaydet() { V.ic(IC, durum ? JSON.parse(JSON.stringify(durum)) : null); }
  function gecerli(d) {
    return d && typeof d === 'object' && (d.mod === 'odak' || d.mod === 'deneme') && (d.faz === 'calis' || d.faz === 'mola' || d.faz === 'bekle' || d.faz === 'bitti') && d.toplamMs > 0;
  }
  O.devamVar = function () { var d = V.ic(IC); return gecerli(d) && d.faz !== 'bitti'; };

  /* ════════ günlük kayıt ════════ */
  function oturumYaz(ders, dk) {
    var iso = T.bugun();
    return V.degistir('gunler', function (g) {
      var x = g[iso] || (g[iso] = { dk: 0, oturumlar: [] });
      if (!Array.isArray(x.oturumlar)) x.oturumlar = [];
      var top = x.oturumlar.reduce(function (a, o) { return a + (o && o.dk > 0 ? o.dk : 0); }, 0);
      if (top + dk > 1440) return;
      x.oturumlar.push({ ders: ders || null, dk: dk, saat: T.saat(), kaynak: 'sayac' });
      x.dk = x.oturumlar.reduce(function (a, o) { return a + (o && o.dk > 0 ? o.dk : 0); }, 0);
    }, {});
  }

  /* ════════ ekranın açık kalması (Wake Lock) ════════ */
  function kilitAl() {
    if (!navigator.wakeLock || !navigator.wakeLock.request) { kilitVar = 'yok'; durumYaz(); return; }
    if (document.hidden || kilit) return;
    navigator.wakeLock.request('screen').then(function (l) {
      kilit = l; kilitVar = true; durumYaz();
      l.addEventListener('release', function () { kilit = null; });
    }, function () { kilitVar = 'red'; durumYaz(); });
  }
  function kilitBirak() { if (kilit) { try { kilit.release(); } catch (e) { /* yok say */ } kilit = null; } }
  function gorunurluk() { if (kok && !document.hidden) { kilitAl(); } }
  function durumYaz() {
    var n = kok && kok.querySelector('.odak-not');
    if (!n) return;
    var uzat = ' ekran kararırsa telefonunun ekran süresini ayarlardan uzatabilirsin. Süre yine doğru işler.';
    n.textContent = kilitVar === 'yok' ? 'Bu cihaz ekranı açık tutmayı desteklemiyor;' + uzat : kilitVar === 'red' ? 'Tarayıcı ekranı açık tutma isteğini kabul etmedi;' + uzat : kilitVar === true ? 'Ekran bu sırada açık kalır.' : '';
  }

  /* ════════ tam ekran katmanı ════════ */
  function tamEkran() {
    try { if (kok && kok.requestFullscreen && !document.fullscreenElement) kok.requestFullscreen().catch(function () { /* destek yok ya da reddedildi */ }); } catch (e) { /* yok say */ }
  }
  function tamEkranBirak() {
    try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () { /* yok say */ }); } catch (e) { /* yok say */ }
  }
  function uygulama(ac) {
    var u = document.getElementById('uygulama'); if (!u) return;
    if (ac) { u.setAttribute('inert', ''); u.setAttribute('aria-hidden', 'true'); } else { u.removeAttribute('inert'); u.removeAttribute('aria-hidden'); }
  }
  function katmanAc() {
    if (kok) return;
    kok = el('div', { class: 'odak-kap', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Odak modu' });
    document.body.appendChild(kok); document.body.classList.add('odak-acik');
    uygulama(true);
    document.addEventListener('visibilitychange', gorunurluk);
    kilitAl(); tamEkran();
  }
  function katmanKapat() {
    if (tik) { clearInterval(tik); tik = null; }
    kilitBirak(); tamEkranBirak();
    document.removeEventListener('visibilitychange', gorunurluk);
    if (kok && kok.parentNode) kok.parentNode.removeChild(kok);
    kok = null; document.body.classList.remove('odak-acik'); uygulama(false);
    CM.ekran.yenile();
  }

  /* ════════ akış ════════ */
  function etiket(d) {
    if (d.mod === 'deneme') return 'Deneme · ' + (d.ad || 'süreli çalışma');
    if (d.faz === 'mola') return 'Mola';
    return 'Çalışma' + (dersAd(d.ders) ? ' · ' + dersAd(d.ders) : '') + (d.tur > 1 ? ' · ' + d.tur + '. tur' : '');
  }
  function fazBaslat(faz, dk) {
    durum.faz = faz; durum.toplamMs = dk * 60000; durum.bitis = Date.now() + durum.toplamMs; durum.duraklat = null; durum.sonDk = -1;
    kaydet(); ciz();
  }
  function titret(kisa) { try { if (navigator.vibrate) navigator.vibrate(kisa ? [120] : [250, 120, 250]); } catch (e) { /* yok say */ } }

  /* Çalışma fazı bitti (sürenin sonunda ya da erken bitirildiğinde): yazılacak dakikayı yazar. kalan = bitmeyen ms */
  function calismayiYaz(kalan) {
    var calisilan = Math.max(0, durum.toplamMs - kalan), dk = Math.round(calisilan / 60000);
    if (dk < 1) return Promise.resolve(0);
    durum.yazilan = (durum.yazilan || 0) + dk;
    return oturumYaz(durum.ders, dk).then(function () { return dk; });
  }
  function calisBitti(erken) {
    var kalan = erken ? kalanMs(durum) : 0;
    calismayiYaz(kalan).then(function (dk) {
      titret(false);
      if (erken || durum.molaDk <= 0) { durum.faz = 'bitti'; durum.bitis = null; kaydet(); ciz(); }
      else fazBaslat('mola', durum.molaDk);
      if (dk) ui.bildir(T.dkYaz(dk) + ' çalışma, günlük kaydına yazıldı.');
    });
  }
  function molaBitti() { titret(false); durum.faz = 'bekle'; durum.bitis = null; kaydet(); ciz(); }
  function denemeBitti(erken) {
    titret(false);
    durum.denemeKalan = erken ? kalanMs(durum) : 0; durum.faz = 'bitti'; durum.bitis = null; durum.duraklat = null; kaydet(); ciz();
  }

  function tikla() {
    if (!durum || !kok) return;
    var sol = kalanMs(durum);
    if (durum.duraklat == null && (durum.faz === 'calis' || durum.faz === 'mola') && sol <= 0) {
      if (durum.mod === 'deneme') denemeBitti(false); else if (durum.faz === 'calis') calisBitti(false); else molaBitti();
      return;
    }
    var z = kok.querySelector('.odak-sure'), c = kok.querySelector('.odak-cubuk i');
    if (z) z.textContent = sureYaz(sol);
    if (c) c.style.transform = 'scaleX(' + (durum.toplamMs ? Math.max(0, Math.min(1, 1 - sol / durum.toplamMs)) : 0) + ')';
    var dk = Math.ceil(sol / 60000), canli = kok.querySelector('.odak-canli');
    if (canli && dk !== durum.sonDk && (durum.sonDk === -1 || dk % 5 === 0 || dk <= 1)) { durum.sonDk = dk; canli.textContent = 'Kalan süre ' + (dk <= 1 ? 'bir dakikadan az' : dk + ' dakika'); }
  }

  function dugmeler(d) {
    var L = [];
    if (d.mod === 'deneme') {
      if (d.faz === 'calis') L.push(ui.dugme('Denemeyi bitir', { tur: 'ikinci', tikla: function () {
        ui.onayla({ baslik: 'Deneme erken bitsin mi?', metin: 'Gerçek sınavda süre yarıda bırakılmaz. Şimdi bitirirsen kalan süre kullanılmaz.', evet: 'Bitir', hayir: 'Devam et', tehlike: true }).then(function (e) { if (e) denemeBitti(true); });
      } }));
      return L;
    }
    if (d.faz === 'calis' || d.faz === 'mola') {
      L.push(d.duraklat == null
        ? ui.dugme('Duraklat', { tur: 'ikinci', simge: 'duraklat', tikla: function () { durum.duraklat = kalanMs(durum); durum.bitis = null; kaydet(); ciz(); } })
        : ui.dugme('Sürdür', { tur: 'ana', simge: 'oynat', tikla: function () { durum.bitis = Date.now() + durum.duraklat; durum.duraklat = null; kaydet(); ciz(); } }));
      if (d.faz === 'mola') L.push(ui.dugme('Molayı bitir', { tur: 'ikinci', tikla: function () { molaBitti(); } }));
      else L.push(ui.dugme('Şimdi bitir', { tur: 'ikinci', tikla: function () { calisBitti(true); } }));
    }
    return L;
  }

  function ciz() {
    if (!durum || !kok) return;
    var d = durum;
    ui.bosalt(kok);
    var govde = el('div', { class: 'odak-ic' });
    if (d.faz === 'calis' || d.faz === 'mola') {
      govde.appendChild(el('p', { class: 'odak-faz' }, etiket(d) + (d.duraklat != null ? ' · duraklatıldı' : '')));
      govde.appendChild(el('div', { class: 'odak-sure rakam', 'aria-hidden': 'true' }, sureYaz(kalanMs(d))));
      govde.appendChild(el('div', { class: 'odak-canli gizli', role: 'status', 'aria-live': 'polite' }));
      govde.appendChild(el('div', { class: 'cubuk odak-cubuk', 'aria-hidden': 'true' }, el('i')));
      if (d.mod === 'deneme') govde.appendChild(el('p', { class: 'ikincil' }, 'Gerçek sınav süresi: ' + Math.round(d.toplamMs / 60000) + ' dakika. Mola ve duraklatma yok.'));
      else if (d.faz === 'mola') govde.appendChild(el('p', { class: 'ikincil' }, 'Su iç, ayağa kalk, gözlerini dinlendir. Telefona bakmak mola sayılmaz.'));
    } else if (d.faz === 'bekle') {
      govde.appendChild(el('p', { class: 'odak-faz' }, 'Mola bitti'));
      govde.appendChild(el('p', { class: 'odak-mesaj' }, 'Bir tur daha çalışmak ister misin? ' + (d.yazilan ? 'Şimdiye kadar ' + T.dkYaz(d.yazilan) + ' yazıldı.' : '')));
      govde.appendChild(el('div', { class: 'dugmeler odak-dugme' },
        ui.dugme('Yeni tur', { tur: 'ana', simge: 'oynat', tikla: function () { durum.tur = (durum.tur || 1) + 1; fazBaslat('calis', durum.calisDk); } }),
        ui.dugme('Bitir', { tur: 'ikinci', tikla: function () { durum.faz = 'bitti'; kaydet(); ciz(); } })));
    } else {
      /* bitti */
      var den = d.mod === 'deneme';
      govde.appendChild(el('p', { class: 'odak-faz' }, den ? (d.denemeKalan > 0 ? 'Deneme bitirildi' : 'Süre bitti') : 'Odak oturumu tamam'));
      if (den) {
        var gec = Math.max(0, Math.round((d.toplamMs - (d.denemeKalan || 0)) / 60000));
        govde.appendChild(el('p', { class: 'odak-mesaj' }, (d.denemeKalan > 0 ? '' : 'Kalemleri bırak. ') + (gec > 0 ? gec + ' dakika çalıştın.' : '')));
        var yazildi = !!d.denemeYazildi;
        var ekle = ui.dugme(yazildi ? 'Süre eklendi' : 'Bu süreyi çalışma süreme ekle', { tur: 'ikinci', kapali: yazildi || gec < 1, tikla: function () {
          ekle.disabled = true;
          oturumYaz(d.ders, gec).then(function () { durum.denemeYazildi = true; kaydet(); ui.bildir(T.dkYaz(gec) + ' çalışma sürene eklendi.'); ciz(); });
        } });
        govde.appendChild(el('div', { class: 'dugmeler odak-dugme' }, gec >= 1 ? ekle : null,
          ui.dugme('Kapat', { tur: 'ana', tikla: function () { durum = null; kaydet(); katmanKapat(); } })));
        govde.appendChild(el('p', { class: 'ikincil' }, 'Netlerini Denemeler ekranından girebilirsin.'));
      } else {
        govde.appendChild(el('p', { class: 'odak-mesaj' }, (d.yazilan ? T.dkYaz(d.yazilan) + ' çalışma günlük kaydına yazıldı. ' : 'Kaydedilecek süre oluşmadı. ') + 'Güzel iş.'));
        govde.appendChild(el('div', { class: 'dugmeler odak-dugme' }, ui.dugme('Kapat', { tur: 'ana', tikla: function () { durum = null; kaydet(); katmanKapat(); } })));
      }
    }
    var dg = dugmeler(d);
    if (dg.length) govde.appendChild(el('div', { class: 'dugmeler odak-dugme' }, dg));
    govde.appendChild(el('p', { class: 'odak-not ikincil', role: 'status' }));
    kok.appendChild(govde);
    durumYaz();
    if (tik) clearInterval(tik);
    tik = (d.faz === 'calis' || d.faz === 'mola') ? setInterval(tikla, 500) : null;
    tikla();
    var ilk = kok.querySelector('.dugme.ana') || kok.querySelector('.dugme');
    if (ilk) { try { ilk.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
  }

  /* Başlat (kullanıcı hareketi içinde çağrılmalı: tam ekran istemi bunu ister) */
  function basla(ayar) {
    var den = ayar.mod === 'deneme';
    durum = { mod: den ? 'deneme' : 'odak', ders: ayar.ders || null, ad: ayar.ad || null, calisDk: ayar.calis, molaDk: den ? 0 : ayar.mola, faz: 'calis', toplamMs: ayar.calis * 60000, bitis: Date.now() + ayar.calis * 60000, duraklat: null, tur: 1, yazilan: 0, sonDk: -1 };
    kaydet(); katmanAc(); ciz();
  }
  /* Yenilemeden sonra devam */
  O.devamEt = function () {
    var d = V.ic(IC);
    if (!gecerli(d) || d.faz === 'bitti' || kok) return false;
    durum = JSON.parse(JSON.stringify(d)); katmanAc(); ciz(); return true;
  };

  /* ════════ kurulum ekranı ════════ */
  function ciz_ekran(kap) {
    var devam = O.devamVar();
    var mod = ui.cipSecim({ etiket: 'Ne için', secenekler: [['odak', 'Odak çalışması'], ['deneme', 'Deneme (gerçek süre)']], secili: taslak.mod, degisti: function (v) { if (v) { taslak.mod = v; CM.ekran.yenile(); } } });
    var govde = el('div', { class: 'yigin' });
    var dersler = S.dersler().map(function (x) { return { deger: x.kod, ad: x.ad }; });
    var ders = ui.secim({ secenekler: dersler, bosAd: 'Ders belirtmeden', secili: taslak.ders, etiket: 'Hangi ders', degisti: function (v) { taslak.ders = v; } });
    var baslat;
    if (taslak.mod === 'deneme') {
      var akt = S.aktif(), ot = akt ? akt.oturumlar.filter(function (o) { return o.sure > 0; }) : [];
      var secenek = ot.map(function (o) { return [o.kod, o.ad + ' · ' + o.sure + ' dk']; }).concat([['kendi', 'Kendi süremi yazacağım']]);
      var sec = taslak.oturum && secenek.some(function (x) { return x[0] === taslak.oturum; }) ? taslak.oturum : secenek[0][0];
      var kendi = ui.sayiAlani({ deger: taslak.kendi, min: 5, max: 360, adim: 5, etiket: 'Süre', birim: 'dakika', degisti: function (v) { taslak.kendi = v; } });
      var kendiAlan = ui.alan('Süre', kendi); kendiAlan.hidden = sec !== 'kendi';
      var cipler = ui.cipSecim({ etiket: 'Hangi oturum', secenekler: secenek, secili: sec, degisti: function (v) { if (v) { taslak.oturum = v; sec = v; kendiAlan.hidden = v !== 'kendi'; } } });
      govde.appendChild(ui.bilgi('Deneme kipinde mola ve duraklatma yoktur; süre sınavın gerçek oturum süresidir. Başladıktan sonra yalnız “Denemeyi bitir” vardır.', 'uyari'));
      govde.appendChild(ui.alan('Hangi oturum', cipler)); govde.appendChild(kendiAlan);
      baslat = function () {
        var s = taslak.oturum && secenek.some(function (x) { return x[0] === taslak.oturum; }) ? taslak.oturum : secenek[0][0], o = ot.filter(function (x) { return x.kod === s; })[0];
        basla({ mod: 'deneme', calis: o ? o.sure : Math.max(5, Math.min(360, +taslak.kendi || 60)), ad: o ? o.ad : 'süreli çalışma' });
      };
    } else {
      var calis = ui.cipSecim({ etiket: 'Çalışma süresi', secenekler: [[25, '25 dk'], [45, '45 dk'], [60, '60 dk'], [90, '90 dk']], secili: taslak.calis, degisti: function (v) { if (v) taslak.calis = +v; } });
      var mola = ui.cipSecim({ etiket: 'Mola', secenekler: [[0, 'Mola yok'], [5, '5 dk'], [10, '10 dk']], secili: taslak.mola, degisti: function (v) { taslak.mola = +v || 0; } });
      govde.appendChild(ui.alan('Ders', ders)); govde.appendChild(ui.alan('Çalışma süresi', calis)); govde.appendChild(ui.alan('Mola', mola));
      baslat = function () { basla({ mod: 'odak', ders: taslak.ders || null, calis: taslak.calis, mola: taslak.mola }); };
    }
    var kart = el('section', { class: 'kart', 'aria-label': 'Odak modu' }, el('h2', { class: 'kart-baslik' }, 'Odak modu'),
      el('p', { class: 'ikincil' }, 'Tam ekran sayaç. Ekran açık kalsın diye cihaz destekliyorsa ekran kilidi istenir. Masa bildirim göndermez; telefonunun “Rahatsız etme” modunu istersen sen açarsın.'),
      devam ? ui.bilgi('Yarım kalan bir odak oturumun var.', 'uyari') : null,
      devam ? el('div', ui.dugme('Oturumuma dön', { tur: 'ana', simge: 'oynat', tikla: function () { O.devamEt(); } })) : null,
      el('div', { class: 'yigin' }, ui.alan('Ne için', mod), govde,
        ui.dugme('Başla', { tur: 'ana', simge: 'oynat', sinif: 'tam', tikla: function () { if (O.devamVar()) { O.devamEt(); return; } baslat(); } })));
    kap.appendChild(el('div', { class: 'tk-kap' }, el('div', { class: 'tk-iki' }, el('div', { class: 'yigin genis' }, kart),
      el('div', { class: 'yigin genis' }, ui.kart('Nasıl çalışır', el('ul', { class: 'madde-liste' },
        el('li', ui.simge('oksag', { boyut: 18 }), el('span', 'Çalışma bitince geçen süre günlük kaydına kendiliğinden yazılır.')),
        el('li', ui.simge('oksag', { boyut: 18 }), el('span', 'Sayfayı yenilesen ya da telefonu kilitlesen de süre doğru işler; sayaç saatle ölçülür.')),
        el('li', ui.simge('oksag', { boyut: 18 }), el('span', 'Deneme kipinde süre gerçek sınav süresidir; mola ve duraklatma yoktur.'))))))));
  }

  CM.ekran.kaydet({ kod: 'odak', ad: 'Odak modu', kisaAd: 'Odak', simge: 'saat', sira: 58, grup: 'daha', bolum: 'Çalışma', ciz: ciz_ekran });
  /* Açılıştan sonra yarım kalan oturum varsa kaldığı yerden */
  CM.olay.dinle('acilis-bitti', function () { if (O.devamVar()) O.devamEt(); });
})();
