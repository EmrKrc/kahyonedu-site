/* Kahyon Çalışma Masası · ilk gün rehberi ve "ilk gün" kontrol listesi.
   6 adımlık görsel tur (13.12) artık ilk açılışta kendiliğinden çıkmaz (S1, 20.12): "Masayı tanı" ekranından açılır (CM.ilkgun.tur). Tur hiçbir kayıt yazmaz.
   İlk açılış 2 adım: (1) sınav (+ alan/branş) ve "18 yaşından küçük müsün?" · (2) "Masan hazır": "İlk 5 dakikanı başlat" ya da "Önce etrafa bakayım";
   tarih, günlük hedef, renk, yazı boyutu varsayılanla gelir, küçük "Ayarla" bölümünden değişir. Bugün ekranı "Sade başla" / "Hepsini göster" seçimi de burada.
   Sıra: tanıtım → profil ve şifre kapısı → açılış → kurulum. Her adım atlanabilir; hepsi sonradan Ayarlar'dan değişir.
   Kimlik verisi (okul, telefon, e-posta, doğum tarihi) istenmez.
   Ayarlar ekranı aynı form parçalarını kullanır: CM.ilkgun.sinavSecici / tarihSecici / hedefSecici / kimlikSecici. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih;

  /* Taslak açıldığındaki hâl: form açıkken öbür sekmede değişen alan (ör. günlük hedef) bu formda dokunulmadıysa eskiye dönmez. */
  var ILK = window.WeakMap ? new WeakMap() : null;
  function taslakAl() {
    var p = JSON.parse(JSON.stringify(CM.veri.al('profil', {}) || {}));
    if (!Array.isArray(p.alanTestleri)) p.alanTestleri = [];
    if (typeof p.takmaAd !== 'string') p.takmaAd = '';
    if (!(p.on8Alti === true || p.on8Alti === false)) p.on8Alti = null;
    if (ILK) ILK.set(p, JSON.parse(JSON.stringify(p)));
    return p;
  }
  function varsayilanHedef(program) { return program === 'lgs' ? 90 : 120; }

  function secenek(baslik, alt, secili, tikla) {
    return el('button', { type: 'button', class: 'secenek', 'aria-pressed': secili ? 'true' : 'false', onclick: tikla },
      el('span', { class: 'secenek-isaret' }),
      el('span', { class: 'secenek-govde' }, el('b', baslik), alt ? el('small', alt) : null));
  }

  /* ---------- AGS alan seçici (Madde 6) ----------
     17 ÖABT alanı → AGS + ÖABT (P2) · 11 yabancı dil → AGS + YDS/e-YDS (P3) · "Alanım listede yok" → yalnız AGS (P1).
     Yazılan: profil.brans (ÖABT kodu ya da null) · profil.bransDurum ('oabt' | 'dil' | 'yok' | null) · profil.dilAlani (dil adı ya da null).
     Eski AGS kullanıcısında bransDurum yoktur; brans aynen çalışır. Listede olmayan alana örnek ad VERİLMEZ: kılavuz o alanların adını saymıyor. */
  function kat(s) {
    return String(s == null ? '' : s).toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/\s+/g, ' ').trim();
  }
  function agsDurum(t) { return t.bransDurum === 'dil' || t.bransDurum === 'yok' ? t.bransDurum : (t.brans ? 'oabt' : null); }
  function alanSecici(t, degisti) {
    var p = CM.sinav.program(t.program);
    if (!p || p.kod !== 'ags' || !(p.branslar && p.branslar.length)) return null;
    var disi = p.bransDisi || [], dil = null, yok = null;
    disi.forEach(function (x) { if (x && x.kod === 'dil') dil = x; else if (x && x.kod === 'yok') yok = x; });
    var kok = el('div', { class: 'yigin ig-alan' });
    var ara = ui.girdi({ tur: 'search', yer: 'Alanını yaz', 'aria-label': 'Alanını ara', autocomplete: 'off', en: 40 });
    var liste = el('div', { class: 'ig-alan-liste' }), bilgi = el('div', { class: 'yigin sik', 'aria-live': 'polite' });
    function puanTuruYaz(kod) { if (kod) t.puanTuru = kod; }
    function sec(tur, kod, ad) {
      var su = agsDurum(t), ayni = (tur === 'oabt' && su === 'oabt' && t.brans === kod) || (tur === 'dil' && su === 'dil' && t.dilAlani === ad) || (tur === 'yok' && su === 'yok');
      if (ayni) { t.brans = null; t.bransDurum = null; t.dilAlani = null; }          // aynı seçeneğe yeniden dokunmak seçimi kaldırır
      else if (tur === 'oabt') { t.brans = kod; t.bransDurum = 'oabt'; t.dilAlani = null; puanTuruYaz('MEB-AGS-P2'); }
      else if (tur === 'dil') { t.brans = null; t.bransDurum = 'dil'; t.dilAlani = ad; puanTuruYaz(dil && dil.puanTuru); }
      else { t.brans = null; t.bransDurum = 'yok'; t.dilAlani = null; puanTuruYaz(yok && yok.puanTuru); }
      ciz(); if (degisti) degisti();
      var odakAd = ad || (yok && yok.ad);
      if (bilgi.firstChild) { try { bilgi.scrollIntoView({ block: 'center' }); } catch (e) { /* yok say */ } }
      [].forEach.call(liste.querySelectorAll('button.cip'), function (b) { if (b.textContent === odakAd) { try { b.focus({ preventScroll: true }); } catch (e) { /* yok say */ } } });
    }
    function chip(ad, basili, tikla) {
      return el('button', { type: 'button', class: 'cip', 'aria-pressed': basili ? 'true' : 'false', onclick: tikla }, ad);
    }
    function grup(baslik, ogeler, not) {
      if (!ogeler.length) return null;
      return el('div', { class: 'ig-alan-grup', role: 'group', 'aria-label': baslik }, el('b', { class: 'ig-alan-baslik' }, baslik), not ? el('small', { class: 'ikincil' }, not) : null, ui.cipDuzen(el('div', { class: 'cipler' }, ogeler)));
    }
    function ciz() {
      var q = kat(ara.value), su = agsDurum(t), parca = [];
      var oab = p.branslar.filter(function (b) { return !q || kat(b.ad).indexOf(q) >= 0; }).map(function (b) {
        return chip(b.ad, su === 'oabt' && t.brans === b.kod, function () { sec('oabt', b.kod, b.ad); });
      });
      var dilL = dil ? (dil.diller || []).filter(function (d) { return !q || kat(d).indexOf(q) >= 0; }).map(function (d) {
        return chip(d, su === 'dil' && t.dilAlani === d, function () { sec('dil', null, d); });
      }) : [];
      var yokVar = !!yok;
      parca.push(grup('ÖABT yapılan alanlar', oab));
      if (dil) parca.push(grup('Yabancı dil öğretmenliği', dilL, 'ÖABT yerine YDS ya da e-YDS puanı sayılır.'));
      if (yokVar) parca.push(el('div', { class: 'ig-alan-grup' },
        !oab.length && !dilL.length ? el('p', { class: 'ikincil' }, 'Yazdığın ad 17 ÖABT alanı ve 11 dilde yok; ikisinde de yoksa yalnız AGS puanın esas alınır.') : null,
        el('div', { class: 'cipler' }, chip(yok.ad, su === 'yok', function () { sec('yok'); }))));
      ui.bosalt(liste); parca.forEach(function (x) { if (x) liste.appendChild(x); });
      ui.bosalt(bilgi);
      var secimAd = su === 'oabt' ? (function () { var b = null; p.branslar.forEach(function (x) { if (x.kod === t.brans) b = x; }); return b ? b.ad : null; })() : null;
      if (su === 'oabt' && secimAd) bilgi.appendChild(el('p', { class: 'ikincil' }, 'Alanın: ' + secimAd + '. AGS’ye ek olarak ÖABT (MEB-AGS-P2) puanın sayılır.'));
      else if (su === 'dil' && dil) {
        bilgi.appendChild(ui.neden((t.dilAlani ? t.dilAlani + ': ' : '') + dil.kisa, dil.uzun));
        bilgi.appendChild(el('p', { class: 'ikincil' }, 'Kaynak: ' + dil.kaynak + '. ',
          p.kaynaklar && p.kaynaklar.kilavuz ? el('a', { href: p.kaynaklar.kilavuz, target: '_blank', rel: 'noopener noreferrer' }, 'Resmî kılavuzu aç', el('span', { class: 'gizli' }, ' (yeni sekmede açılır)')) : null));
        bilgi.appendChild(el('div', el('a', { class: 'dugme ikinci kucuk', href: (CM.KOK || '') + 'yds-calisma-programi/', target: '_blank', rel: 'noopener noreferrer' }, 'YDS’ye nasıl hazırlanırım?', el('span', { class: 'gizli' }, ' (yeni sekmede açılır)'))));
      } else if (su === 'yok' && yok) {
        bilgi.appendChild(ui.neden(yok.kisa, yok.uzun));
        bilgi.appendChild(el('p', { class: 'ikincil' }, 'Kaynak: ' + yok.kaynak + '. ',
          p.kaynaklar && p.kaynaklar.kilavuz ? el('a', { href: p.kaynaklar.kilavuz, target: '_blank', rel: 'noopener noreferrer' }, 'Resmî kılavuzu aç', el('span', { class: 'gizli' }, ' (yeni sekmede açılır)')) : null));
      }
      if (!liste.firstChild) liste.appendChild(el('p', { class: 'ikincil' }, 'Bu aramaya uyan alan yok.'));
    }
    ara.addEventListener('input', ciz);
    ciz();
    kok.appendChild(ara);
    kok.appendChild(liste); kok.appendChild(bilgi);
    return kok;
  }
  /* Seçili alanın kısa adı (Ayarlar ve Hedef satırları için); seçim yoksa null. */
  function alanAd(prof) {
    if (!prof) return null;
    if (prof.bransDurum === 'dil') return (prof.dilAlani ? prof.dilAlani + ' · ' : '') + 'YDS/e-YDS';
    if (prof.bransDurum === 'yok') return 'Yalnız AGS';
    return null;
  }

  /* ---------- sınav seçici ---------- */
  /* o.istek (w063): sınav sayfasındaki "… masamı kur" düğmesinden gelen sekiz koddan biri. Yalnız sınavı seçilmemiş taslakta işler: sınav seçili gelir;
     'kpss'te yalnız dört düzey sorulur; düzey seçilince de dört düzey ve KPSS başlığı kalır, bütün listeyi yalnız "Başka bir sınav seç" açar.
     o.kpss(acik): başlık buna göre yazılır. o.hal: adımlar arasında korunan nesne ({genis}: "Başka bir sınav seç" dendi; "Geri"de liste açık kalır ·
     ust: istekle gelen sınavın kodu; o sınav listenin EN ÜSTÜNDE çizilir ki seçili satır ekranın altında kalmasın, kişi başka sınav seçse de sıra değişmez ·
     kpss: yalnız KPSS düzeyleri soruluyor; "Devam" düzey seçilmeden geçirmez). Ayarlar bu seçenekleri vermez. */
  function sinavSecici(t, degisti, o) {
    var kok = el('div', { class: 'yigin genis' }), istek = o && o.istek ? o.istek : null, kpss = false, hal = o && o.hal ? o.hal : {};
    function kpssYaz(v) { kpss = v; hal.kpss = v; if (o && o.kpss) o.kpss(v); }
    function ciz(odakKod) {
      ui.bosalt(kok);
      if (!CM.sinav.hazir) {
        kok.appendChild(ui.bilgi([
          el('span', 'Sınav bilgileri yüklenemedi. İnternete bağlıyken yeniden dene; bu adımı şimdilik geçebilirsin.'),
          el('div', ui.dugme('Yeniden dene', { tikla: function () { CM.sinav.yenidenYukle().then(function () { ciz(); }); } }))
        ], 'uyari'));
        return;
      }
      if (istek) {
        if (istek === 'kpss') { if (!hal.genis && (!t.program || t.program.indexOf('kpss-') === 0)) kpssYaz(true); }
        else if (!t.program && CM.sinav.program(istek)) { t.program = istek; hal.ust = istek; }
        istek = null;
      }
      var liste = el('div', { class: 'secenekler iki', role: 'group', 'aria-label': kpss ? 'KPSS düzeyleri' : 'Sınavlar' });
      var sirali = CM.sinav.siraliProgramlar();
      if (hal.ust) sirali = sirali.filter(function (p) { return p.kod === hal.ust; }).concat(sirali.filter(function (p) { return p.kod !== hal.ust; }));
      sirali.forEach(function (p) {
        if (kpss && p.kod.indexOf('kpss-') !== 0) return;
        var b = secenek(p.kisaAd || p.ad, p.kisaAd && p.ad !== p.kisaAd ? p.ad : null, t.program === p.kod, function () {
          if (t.program !== p.kod) { t.program = p.kod; t.alan = null; t.brans = null; t.bransDurum = null; t.dilAlani = null; t.alanTestleri = []; t.sinavTarihi = null; }
          ciz(p.kod); if (degisti) degisti();
        });
        b.setAttribute('data-kod', p.kod);
        liste.appendChild(b);
      });
      kok.appendChild(liste);
      if (kpss) kok.appendChild(el('div', ui.dugme('Başka bir sınav seç', { tur: 'sade', tikla: function () { kpssYaz(false); hal.genis = true; ciz(); var ilk = kok.querySelector('button[data-kod]'); if (ilk) ilk.focus({ preventScroll: true }); } })));
      var p = CM.sinav.program(t.program);
      if (p) {
        var alt = el('div', { class: 'yigin', 'aria-live': 'polite' });
        if (p.durumNotu) alt.appendChild(ui.bilgi(p.durumNotu, 'uyari'));
        if (p.alanlar && p.alanlar.length) {
          alt.appendChild(ui.alan('Alanın', ui.cipSecim({
            etiket: 'Alanın', secili: t.alan, secenekler: p.alanlar.map(function (a) { return { deger: a.kod, ad: a.ad }; }),
            degisti: function (v) { t.alan = v; t.sinavTarihi = null; if (degisti) degisti(); }
          }), { ipucu: 'Derslerin ve testlerin alanına göre gelir. Sonradan değiştirebilirsin.' }));
        }
        if (p.branslar && p.branslar.length) {
          if (p.kod === 'kpss-a') {
            alt.appendChild(ui.alan('Gireceğin alan bilgisi testleri (isteğe bağlı)', ui.cipSecim({
              etiket: 'Alan bilgisi testleri', coklu: true, secili: t.alanTestleri, secenekler: p.branslar.map(function (b) { return { deger: b.kod, ad: b.ad }; }),
              degisti: function (v) { t.alanTestleri = v; if (degisti) degisti(); }
            }), { ipucu: 'Seçtiklerin ders listene eklenir. Emin değilsen boş bırak.' }));
          } else if (p.kod === 'ags' && p.bransDisi && p.bransDisi.length) {
            alt.appendChild(ui.alan('Alanın (isteğe bağlı)', alanSecici(t, degisti), { ipucu: 'Emin değilsen boş bırak; Ayarlar’dan sonradan değiştirebilirsin.' }));
          } else {
            alt.appendChild(ui.alan(p.kod === 'ags' ? 'ÖABT branşın (isteğe bağlı)' : 'Branşın (isteğe bağlı)', ui.secim({
              bosAd: 'Seçmek istemiyorum', secili: t.brans || '', secenekler: p.branslar.map(function (b) { return { deger: b.kod, ad: b.ad }; }),
              degisti: function (v) { t.brans = v || null; if (degisti) degisti(); }
            }), { ipucu: 'Seçersen alan testin de ders listene eklenir.' }));
          }
        }
        // Alan / branş seçimi ve durum notu seçilen sınavın HEMEN altına gelir: listenin sonunda kalınca telefonda
        // ekranın dışında kalıyor, öğrenci alanını seçmeden "Devam"a basıyordu.
        if (alt.firstChild) {
          alt.classList.add('ig-alt');
          var secB = liste.querySelector('[data-kod="' + p.kod + '"]');
          if (secB) secB.insertAdjacentElement('afterend', alt); else kok.appendChild(alt);
          if (odakKod) setTimeout(function () { try { alt.scrollIntoView({ block: 'nearest' }); } catch (e) { /* yok say */ } }, 0);
        }
      }
      if (odakKod) { var o = kok.querySelector('[data-kod="' + odakKod + '"]'); if (o) o.focus({ preventScroll: true }); }
    }
    ciz();
    return kok;
  }

  /* ---------- sınav tarihi seçici ---------- */
  function tarihSecici(t, degisti) {
    var kok = el('div', { class: 'yigin' });
    var bugun = T.bugun(), p = CM.sinav.program(t.program);
    if (!p) kok.appendChild(ui.bilgi('Sınavını seçtiğinde resmî tarihler burada görünür. İstersen tarihi kendin de girebilirsin.'));
    var akt = p ? CM.sinav.aktif(t) : null, otKod = akt ? akt.oturumlar.map(function (o) { return o.kod; }) : [];
    var hepsi = p ? (p.tarihler || []) : [];
    if (akt && akt.alan) hepsi = hepsi.filter(function (x) { return !Array.isArray(x.oturumlar) || !x.oturumlar.length || x.oturumlar.some(function (k) { return otKod.indexOf(k) >= 0; }); });
    var resmi = hepsi.filter(function (x) { return typeof x.tarih === 'string' && x.tarih >= bugun; }).sort(function (a, b) { return a.tarih < b.tarih ? -1 : 1; });
    var aciklanmayan = hepsi.filter(function (x) { return !x.tarih; });
    var elleMi = !!t.sinavTarihi && !resmi.some(function (x) { return x.tarih === t.sinavTarihi; });
    var liste = el('div', { class: 'secenekler', role: 'group', 'aria-label': 'Sınav tarihi' });
    var elleAlan = el('div');
    function ciz() {
      ui.bosalt(liste); ui.bosalt(elleAlan);
      resmi.forEach(function (x) {
        liste.appendChild(secenek(T.trTarih(x.tarih, { yil: true, gun: true }), x.ad + ' · ' + T.gunFark(x.tarih, bugun) + '\u00a0gün kaldı', !elleMi && t.sinavTarihi === x.tarih, function () { elleMi = false; t.sinavTarihi = x.tarih; ciz(); if (degisti) degisti(); }));
      });
      liste.appendChild(secenek(resmi.length ? 'Sıradaki resmî tarihi say' : 'Şimdilik tarih yok', resmi.length ? 'Bir oturum geçince kendiliğinden sıradakine geçer.' : 'Tarih açıklanınca sayaç kendiliğinden başlar.', !elleMi && !t.sinavTarihi, function () { elleMi = false; t.sinavTarihi = null; ciz(); if (degisti) degisti(); }));
      liste.appendChild(secenek('Tarihi kendim gireceğim', 'Kurum sınavı, deneme ya da başka bir tarih için.', elleMi, function () { elleMi = true; if (!T.gecerli(t.sinavTarihi)) t.sinavTarihi = null; ciz(); var g = elleAlan.querySelector('input'); if (g) g.focus(); }));
      if (elleMi) {
        var g = ui.girdi({ tur: 'date', min: bugun, deger: t.sinavTarihi || '' });
        g.addEventListener('change', function () { t.sinavTarihi = T.gecerli(g.value) && g.value >= bugun ? g.value : null; if (degisti) degisti(); });
        elleAlan.appendChild(ui.alan('Sınav tarihi', g));
      }
    }
    ciz();
    kok.appendChild(liste); kok.appendChild(elleAlan);
    // Takvimde hiç olmayan sınavda (durumNotu) "henüz açıklanmadı" demek o yıl sınav varmış gibi okunur; verideki notu aynen göster.
    if (p && p.durumNotu && !resmi.length) kok.appendChild(ui.bilgi(p.durumNotu + ' Hazırlığını yine burada tutabilirsin; istersen kendi hedef tarihini gir.', 'uyari'));
    else if (aciklanmayan.length) kok.appendChild(ui.bilgi(aciklanmayan.map(function (x) { return x.ad; }).join(', ') + ': tarih henüz açıklanmadı; açıklanınca eklenecek.', 'uyari'));
    if (p && p.kaynaklar && p.kaynaklar.takvim) {
      kok.appendChild(el('p', { class: 'ikincil' }, 'Tarihler resmî takvimden alınmıştır; değişebilir. ',
        el('a', { href: p.kaynaklar.takvim, target: '_blank', rel: 'noopener noreferrer' }, 'Resmî takvimi aç'), ' (yeni sekmede, ' + (p.kurum || 'kurum') + ' sitesi).'));
    }
    return kok;
  }

  /* ---------- günlük hedef ---------- */
  function hedefSecici(t, degisti) {
    var lgs = t.program === 'lgs';
    if (!(t.gunlukHedefDk >= 15)) t.gunlukHedefDk = varsayilanHedef(t.program);
    if (!(t.haftaHedefGun >= 1 && t.haftaHedefGun <= 7)) t.haftaHedefGun = 5;
    var sayi = ui.sayiAlani({ deger: t.gunlukHedefDk, min: 15, max: 600, adim: 15, etiket: 'Günlük hedef', birim: 'dakika', degisti: function (v) { t.gunlukHedefDk = v; hizli.koy(null); ozet(); if (degisti) degisti(); } });
    var hizli = ui.cipSecim({
      etiket: 'Hazır süreler', secili: t.gunlukHedefDk, secenekler: (lgs ? [45, 60, 90, 120] : [30, 60, 90, 120, 180, 240]).map(function (d) { return { deger: d, ad: T.dkYaz(d) }; }),
      degisti: function (v) { if (v == null) return; t.gunlukHedefDk = v; sayi.koy(v); ozet(); if (degisti) degisti(); }
    });
    var ozetEl = el('p', { class: 'ikincil', 'aria-live': 'polite' });
    function ozet() { ozetEl.textContent = 'Günde ' + T.dkYaz(t.gunlukHedefDk) + ', haftada ' + t.haftaHedefGun + '\u00a0gün: haftada yaklaşık ' + T.dkYaz(t.gunlukHedefDk * t.haftaHedefGun) + '.'; }
    ozet();
    return el('div', { class: 'yigin genis' },
      ui.alan('Günde kaç dakika çalışmayı düşünüyorsun?', el('div', { class: 'yigin' }, sayi, hizli), { ipucu: lgs ? 'Okul ve ödev dışında kendi çalışman. Okul günlerinde kısa hedef daha kolay tutulur.' : 'Kendi başına çalıştığın süre. Tutabileceğin bir sayı seç; sonra artırırsın.' }),
      ui.alan('Haftada kaç gün?', ui.cipSecim({
        etiket: 'Haftada kaç gün', secili: t.haftaHedefGun, secenekler: [3, 4, 5, 6, 7].map(function (g) { return { deger: g, ad: g + '\u00a0gün' }; }),
        degisti: function (v) { if (v == null) return; t.haftaHedefGun = v; ozet(); if (degisti) degisti(); }
      }), { ipucu: 'Haftalık düzenin buna göre sayılır. Dinlenme günleri düzeni bozmaz.' }),
      ozetEl);
  }

  /* ---------- takma ad + yaş ---------- */
  function kimlikSecici(t, degisti) {
    var not = el('div', { 'aria-live': 'polite' });
    function notYaz() {
      ui.bosalt(not);
      if (t.on8Alti === true) not.appendChild(ui.bilgi('Paylaşıp paylaşmamaya velinle birlikte karar verirsin; neyi paylaşacağını her seferinde sen seçersin.'));
      else {
        /* "Küçüğüm"den dönüş (1.1): 30 günlük beklemenin ne zaman biteceği, Kaydet'e basmadan önce yazar. */
        var k = CM.veri.al('profil', {}) || {}, gun = k.on8Alti === true && k.program !== 'lgs' && t.on8Alti === false ? ui.tarih.ekle(ui.tarih.bugun(), 30) : CM.yasBekler && t.on8Alti === false ? CM.yasBekler(k) : null;
        if (gun) not.appendChild(ui.bilgi('Yaşını değiştirince velinle ilgili soru 30 gün daha çıkar: ' + ui.tarih.trTarih(gun, { yil: true }) + ' gününe kadar. Bu herkes için aynıdır.'));
      }
    }
    notYaz();
    return el('div', { class: 'yigin genis' },
      ui.alan('18 yaşından küçük müsün?', ui.cipSecim({
        etiket: '18 yaşından küçük müsün', secili: t.on8Alti === true ? 'e' : t.on8Alti === false ? 'h' : 'b',
        secenekler: [{ deger: 'e', ad: 'Evet' }, { deger: 'h', ad: 'Hayır' }, { deger: 'b', ad: 'Söylemek istemiyorum' }],
        degisti: function (v) { t.on8Alti = v === 'e' ? true : v === 'h' ? false : null; notYaz(); if (degisti) degisti(); }
      }), { ipucu: 'Bazı yerler buna göre değişir. Doğum tarihi, okul, telefon sormuyoruz.' }),
      not);
  }

  function kaydet(t) {
    var eski = CM.veri.al('profil', {}) || {}, p = {}, k, ilk = ILK && ILK.get(t);
    for (k in eski) if (Object.prototype.hasOwnProperty.call(eski, k)) p[k] = eski[k];
    for (k in t) if (Object.prototype.hasOwnProperty.call(t, k) && !(ilk && k in eski && JSON.stringify(ilk[k]) === JSON.stringify(t[k]))) p[k] = t[k];
    p.takmaAd = String((CM.veri.kisi && CM.veri.kisi.aktif() ? CM.veri.kisi.aktif().ad : '') || p.takmaAd || '').replace(/\s+/g, ' ').trim().slice(0, 24);   // tek ad: masa kurulurken yazılan ad (13.12)
    if (!(p.gunlukHedefDk >= 15)) p.gunlukHedefDk = varsayilanHedef(p.program);
    if (!(p.haftaHedefGun >= 1)) p.haftaHedefGun = 5;
    if (!p.hedefNet || typeof p.hedefNet !== 'object') p.hedefNet = {};
    if (!p.paylasimKimligi) p.paylasimKimligi = CM.veri.kimlik();
    if (!p.kurulum) p.kurulum = new Date().toISOString();
    return CM.veri.koy('profil', p);
  }

  /* ---------- görsel ilk giriş: 6 adım ---------- */
  var TUR_ANAHTAR = 'cm2_tur_cihaz';
  var TUR = [
    { simge: 'hedef', baslik: 'Sınavını seç', metin: 'Derslerin ve konuların sınavına göre gelir.' },
    { simge: 'ev', baslik: 'Bugün ekranı', metin: 'Günün işi burada: hangi ders, kaç dakika.' },
    { simge: 'takvim', baslik: 'Plan ve takvim', metin: 'Haftanı bir kez kur; sınav ve başvuru günleri takvimde durur.' },
    { simge: 'test', baslik: 'Testler, denemeler, yanlış defteri', metin: 'Sonucunu yaz; yanlışın deftere, gidişin grafiğe düşer.' },
    { simge: 'saat', baslik: 'Odak ve mola', metin: 'Sayacı başlat, çalış; mola zamanını masa söyler.' },
    { simge: 'kilit', baslik: 'Kayıtların cihazında', metin: 'Hesap açmazsın. İstersen telefonunu, tabletini ve bilgisayarını bağlarsın; kayıtlar kilitli gider.' }
  ];
  function turGordu() { try { return window.localStorage.getItem(TUR_ANAHTAR) === '1'; } catch (e) { return true; } }
  function turIsaretle() { try { window.localStorage.setItem(TUR_ANAHTAR, '1'); } catch (e) { /* özel gezinme */ } }
  var turAcik = false;
  /* tur({son:'Masamı kur'}) → Promise (bitince ya da atlanınca çözülür). Kabuğu gizler, bitince geri açar. */
  function tur(o) {
    o = o || {};
    if (turAcik) return Promise.resolve();
    turAcik = true;
    return new Promise(function (coz) {
      var adim = 0, onceki = document.body.classList.contains('rehberde');
      var noktalar = el('ol', { class: 'tur-noktalar', 'aria-hidden': 'true' }, TUR.map(function () { return el('li'); }));
      var sayac = el('p', { class: 'tur-sayac' });
      var simgeKap = el('div', { class: 'tur-simge', 'aria-hidden': 'true' });
      var baslik = el('h2', { class: 'tur-baslik', tabindex: '-1' }), metin = el('p', { class: 'tur-metin' });
      var geri = ui.dugme('Geri', { tur: 'ikinci', simge: 'oksol', tikla: function () { git(adim - 1); } });
      var ileri = ui.dugme('İleri', { tur: 'ana', tikla: function () { if (adim >= TUR.length - 1) bitir(); else git(adim + 1); } });
      var atla = ui.dugme('Atla', { tur: 'sade', tikla: bitir });
      var sahne = el('div', { class: 'tur-sahne' }, simgeKap, sayac, baslik, metin);
      var kok = el('div', { class: 'tur', role: 'region', 'aria-label': 'Masaya kısa bakış, ' + TUR.length + '\u00a0adım' },
        el('div', { class: 'tur-ust' }, noktalar, atla), sahne, el('div', { class: 'tur-alt' }, geri, ileri));
      function git(n) {
        adim = Math.max(0, Math.min(TUR.length - 1, n));
        var a = TUR[adim];
        ui.bosalt(simgeKap); simgeKap.appendChild(ui.simge(a.simge, { boyut: 64 }));
        sahne.className = 'tur-sahne tur-r' + (adim % 4 + 1);
        sayac.textContent = (adim + 1) + ' / ' + TUR.length;
        baslik.textContent = a.baslik; metin.textContent = a.metin;
        [].forEach.call(noktalar.children, function (li, i) { li.className = i === adim ? 'simdi' : i < adim ? 'gecti' : ''; });
        geri.hidden = adim === 0;
        ileri.textContent = adim === TUR.length - 1 ? (o.son || 'Masamı kur') : 'İleri';
        atla.hidden = adim === TUR.length - 1;
        /* giriş canlandırması: sınıf yeniden eklenir (azaltılmış harekette CSS'te kapalı) */
        sahne.classList.remove('tur-gel'); void sahne.offsetWidth; sahne.classList.add('tur-gel');
        try { baslik.focus({ preventScroll: true }); } catch (e) { /* yok say */ }
      }
      function tus(e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); if (adim < TUR.length - 1) git(adim + 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); git(adim - 1); }
        else if (e.key === 'Escape') { e.preventDefault(); bitir(); }
      }
      function bitir() {
        if (!turAcik) return;
        turAcik = false; turIsaretle();
        document.removeEventListener('keydown', tus, true);
        if (!onceki) document.body.classList.remove('rehberde');
        if (kok.parentNode) kok.parentNode.removeChild(kok);
        window.scrollTo(0, 0);
        coz();
      }
      document.addEventListener('keydown', tus, true);
      document.body.classList.add('rehberde');
      document.body.appendChild(kok);
      window.scrollTo(0, 0);
      git(o.basta || 0);
    });
  }

  /* ---------- rehber ---------- */
  var acik = false;
  /* İlk açılış: doğrudan 2 adımlık kurulum. 6 adımlık tur kendiliğinden çıkmaz ("Masayı tanı"dan açılır). */
  function ac() {
    if (acik || turAcik) return;
    kurulumAc(0);
  }
  /* Kişi tarih seçmediyse ve sınavın asıl (kâğıt) oturumu en yakın tarih değilse geri sayım ona kurulur (kurulum ve Ayarlar aynı kural). */
  function anaTarih(t) {
    if (!t || !t.program || t.sinavTarihi || !CM.sinav.turTarihleri) return;
    var ana = CM.sinav.turTarihleri(t).filter(function (x) { return x.ana; })[0];
    if (ana && !ana.sayilan) t.sinavTarihi = ana.tarih;
  }
  function kurulumAc() {
    if (acik) return; acik = true;
    var t = taslakAl(), adim = 0, gorunum = 'sade';
    /* Ana oturum (kapı 286, üçüncü tur). İki türlü sınavda (YDS: kâğıt sınav ve bilgisayarda yapılan e-YDS) en yakın tarih çoğu zaman e-YDS'dir; sınav sayfası ise kâğıt sınavı sayar.
       Bu kurulumda SEÇİLEN sınavda, kişi tarih seçmediyse geri sayım kâğıt sınavın sıradaki tarihine kurulur: bildik alana (profil.sinavTarihi) o tarih yazılır, kişinin
       “Ayarla › Sınav tarihi”nde kendi seçeceği yolun aynısıdır. Yeni alan yok, kayıt biçimi aynı. Sınavı kurulum açılmadan önce seçilmiş masaya (ilkProg) dokunulmaz;
       kişi “Sıradaki resmî tarihi say”ı seçerse bir daha önerilmez (sınav başına bir kez). */
    var ilkProg = t.program || null, onProg = null;
    function anaTarihOner() {
      if (!t.program || onProg === t.program) return;
      onProg = t.program;
      if (t.program !== ilkProg) anaTarih(t);
    }
    /* Kendiliğinden konan hedef kişinin seçimi sayılmaz: öbür sekmede kaydedilmiş hedefin üstüne yazılmaz. */
    function onDeger(k, v) { t[k] = v; var ilk = ILK && ILK.get(t); if (ilk) ilk[k] = v; }
    var govde = el('div', { class: 'rehber-govde' }), noktalar = el('div', { class: 'rehber-adim', 'aria-hidden': 'true' });
    var geri = ui.dugme('Geri', { tur: 'ikinci', tikla: function () { git(adim - 1); } });
    var ileri = ui.dugme('Devam', { tur: 'ana', tikla: function () {
      // Alanı olan sınavda (YKS) alan seçilmeden geçilmez: dersler ve testler alana göre gelir.
      var pp = adim === 0 ? CM.sinav.program(t.program) : null;
      /* KPSS sayfasından gelen kişi düzey seçmeden geçemez (masa sınavsız kurulmasın); "Şimdilik geç" ve "Başka bir sınav seç" açıktır. */
      if (adim === 0 && !pp && sinavHal.kpss) {
        ui.bildir('Önce düzeyini seç. Sonradan değiştirebilirsin.');
        var dz = govde.querySelector('button[data-kod]'); if (dz) { try { dz.scrollIntoView({ block: 'center' }); dz.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
        return;
      }
      if (pp && pp.alanlar && pp.alanlar.length && !t.alan) {
        ui.bildir('Önce alanını seç (' + pp.alanlar.map(function (x) { return x.ad; }).join(', ') + '). Sonradan değiştirebilirsin.');
        var ig = govde.querySelector('.ig-alt'); if (ig) { try { ig.scrollIntoView({ block: 'center' }); var ic = ig.querySelector('button'); if (ic) ic.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
        return;
      }
      git(adim + 1);
    } });
    var gec = ui.dugme('Şimdilik geç', { tur: 'sade', tikla: function () { bitir(); } });
    var sayac = el('span', { class: 'ikincil' });
    var kok = el('div', { class: 'rehber', role: 'region', 'aria-label': 'İlk kurulum' },
      el('div', { class: 'rehber-ust' }, el('div', { class: 'sira' }, noktalar, sayac), gec),
      govde,
      el('div', { class: 'rehber-alt' }, geri, ileri));

    /* Yazı boyutu: Ayarlar › Görünüm ile aynı kayıt (ayarlar.yazi); seçince hemen uygulanır. "Ayarla" bölümünde durur. */
    function yaziSecici() {
      var a = CM.veri.al('ayarlar', {}) || {};
      return ui.alan('Yazı boyutu', ui.cipSecim({
        etiket: 'Yazı boyutu', secili: a.yazi === 'buyuk' ? 'buyuk' : 'normal',
        secenekler: [{ deger: 'normal', ad: 'Normal' }, { deger: 'buyuk', ad: 'Büyük' }],
        degisti: function (v) { if (v) CM.veri.degistir('ayarlar', function (x) { x.yazi = v; }, {}); }
      }), { ipucu: 'İstediğin zaman Ayarlar › Görünüm’den değiştirirsin.' });
    }
    /* Renk seçeneği: küçük canlı örneklerle; seçince hemen uygulanır ve kaydedilir (Ayarlar › Görünüm ile aynı kayıt). Atlanırsa Lavanta kalır. */
    function renkSecici() {
      if (!ui.renkSecim || !CM.veri.renkKoy) return null;
      return el('div', { class: 'alan' },
        el('span', { class: 'alan-etiket' }, 'Masanın rengi'),
        ui.renkSecim({ etiket: 'Masanın rengi', secili: CM.veri.renkAl(), degisti: function (v) { CM.veri.renkKoy(v); } }),
        el('span', { class: 'alan-ipucu' }, 'Seçince hemen değişir. İstediğin zaman Ayarlar › Görünüm’den değiştirirsin.'));
    }
    /* Kurulumdaki yaş sorusu: yalnız Evet / Hayır. Boş geçilirse belirsiz kalır; belirsiz = 18 altı gibi davranılır. */
    function yasSorusu() {
      var not = el('div', { 'aria-live': 'polite' });
      function notYaz() {
        ui.bosalt(not);
        if (t.on8Alti === true) not.appendChild(ui.bilgi('Özeti paylaşıp paylaşmamaya velinle birlikte karar verirsin.'));
      }
      notYaz();
      return el('div', { class: 'yigin genis' },
        ui.alan('18 yaşından küçük müsün?', ui.cipSecim({
          etiket: '18 yaşından küçük müsün', secili: t.on8Alti === true ? 'e' : t.on8Alti === false ? 'h' : null, bosOlabilir: true,
          secenekler: [{ deger: 'e', ad: 'Evet' }, { deger: 'h', ad: 'Hayır' }],
          degisti: function (v) { t.on8Alti = v === 'e' ? true : v === 'h' ? false : null; notYaz(); }
        }), { ipucu: 'İstersen boş bırak; doğum tarihi sormayız.' }),
        not);
    }
    /* Özetteki tarih: günün HANGİ oturuma ait olduğu her zaman yazar (oturumun resmî adı; kendi girilen tarihte “Kendi girdiğin tarih”).
       İki türlü sınavda (YDS) sayılan oturum ile öbür türün sıradaki tarihi yan yana, adları ve günleriyle durur. */
    function kalan(gun) { return gun === 0 ? 'bugün' : gun + '\u00a0gün\u00a0kaldı'; }   // bölünmez boşluk: “87 gün” satır sonunda ikiye ayrılmaz
    function tarihOzeti(st) {
      if (!st.tarih) return el('p', { class: 'ikincil' }, 'Sınav tarihi yok. Tarih açıklanınca sayaç başlar.');
      var ad = st.elle || !st.ad ? 'Kendi girdiğin tarih' : st.ad, gunYazi = T.trTarih(st.tarih, { yil: true, gun: true });
      var diger = CM.sinav.turTarihleri ? CM.sinav.turTarihleri(t).filter(function (x) { return !x.sayilan; }) : [];
      if (!diger.length) return el('p', { class: 'ikincil' }, ad + ' · ' + gunYazi + ' · ' + kalan(st.gun));
      function kutu(et, a, g, k, sayilan) { return el('p', { class: 'ig-tur' + (sayilan ? ' ig-tur-sayilan' : '') }, el('span', { class: 'ig-tur-et' }, et), el('b', a), el('span', g), el('span', k)); }
      return el('div', { class: 'yigin sik' },
        el('div', { class: 'ig-turler', role: 'group', 'aria-label': 'Sınav tarihleri' },
          kutu('Geri sayım', ad, gunYazi, kalan(st.gun), true),
          diger.map(function (x) { return kutu('Diğer tarih', x.ad, T.trTarih(x.tarih, { yil: true, gun: true }), kalan(x.gun), false); })),
        el('p', { class: 'ikincil' }, 'Hangisine göre sayılacağını aşağıdaki “Ayarla”dan seçersin.'));
    }
    function ozetSatirlari(kap) {
      ui.bosalt(kap);
      var p = CM.sinav.program(t.program), akt = p ? CM.sinav.aktif(t) : null, st = CM.sinav.siradakiTarih(t);
      kap.appendChild(el('div', { class: 'yigin sik' },
        el('p', el('b', p ? (p.kisaAd || p.ad) + (akt && akt.alan ? ' · ' + akt.alan.ad : '') : 'Sınav seçilmedi'), p && akt ? ' · ' + akt.dersler.length + '\u00a0ders' : ''),
        tarihOzeti(st),
        el('p', { class: 'ikincil' }, 'Günde ' + T.dkYaz(t.gunlukHedefDk || varsayilanHedef(t.program)) + ', haftada ' + (t.haftaHedefGun || 5) + '\u00a0gün')));
    }
    var sinavHal = {};   // KPSS sayfasından gelen kişi “Başka bir sınav seç” dedi mi? Adımlar arasında (Devam, Geri) korunur
    var ADIM = [
      function () {
        var SORU = 'Hangi sınava hazırlanıyorsun?', bas = el('h2', { tabindex: '-1' }, SORU);
        return [bas,
          el('p', 'Dersler ve konular sınavına göre gelir. Kayıtların senin cihazlarında kalır.'),
          sinavSecici(t, null, { istek: CM.rol && CM.rol.sinavIstek ? CM.rol.sinavIstek.al() : null, hal: sinavHal, kpss: function (acik) { bas.textContent = acik ? 'KPSS’de hangi düzeye hazırlanıyorsun?' : SORU; } }),
          yasSorusu()];
      },
      function () {
        var ad = (CM.veri.kisi && CM.veri.kisi.aktif() ? CM.veri.kisi.aktif().ad : '') || t.takmaAd;
        var ozet = el('div', { class: 'kart' });
        anaTarihOner();
        ozetSatirlari(ozet);
        function degisti() { ozetSatirlari(ozet); }
        if (!(t.gunlukHedefDk >= 15)) onDeger('gunlukHedefDk', varsayilanHedef(t.program));
        if (!(t.haftaHedefGun >= 1 && t.haftaHedefGun <= 7)) onDeger('haftaHedefGun', 5);
        var ayarla = ui.akordeon('Ayarla', el('div', { class: 'yigin genis' },
          ui.alan('Sınav tarihi', tarihSecici(t, degisti)),
          hedefSecici(t, degisti),
          renkSecici(),
          yaziSecici()));
        var bugunSecim = ui.alan('Bugün ekranı', ui.cipSecim({
          etiket: 'Bugün ekranı', secili: gorunum,
          secenekler: [{ deger: 'sade', ad: 'Sade başla' }, { deger: 'tum', ad: 'Hepsini göster' }],
          degisti: function (v) { if (v) gorunum = v; }
        }), { ipucu: 'Sade: yalnız ilk günlerde gerekenler.' });
        return [el('h2', { tabindex: '-1' }, (ad ? ad + ', masan' : 'Masan') + ' hazır'),
          ozet, ayarla, bugunSecim,
          el('div', { class: 'dugmeler rehber-son' },
            el('button', { type: 'button', class: 'dugme ana buyuk', 'data-ilk-bes': '', onclick: function () { bitir(true); } }, 'İlk 5 dakikanı başlat'),
            ui.dugme('Önce etrafa bakayım', { tur: 'ikinci', tikla: function () { bitir(); } }))];
      }
    ];
    function git(n) {
      adim = Math.max(0, Math.min(ADIM.length - 1, n));
      ui.bosalt(govde); ui.bosalt(noktalar);
      ADIM.forEach(function (_, i) { noktalar.appendChild(el('i', { class: i <= adim ? 'gecti' : null })); });
      sayac.textContent = (adim + 1) + ' / ' + ADIM.length;
      ADIM[adim]().forEach(function (x) { if (x) govde.appendChild(x); });
      geri.hidden = adim === 0;
      ileri.hidden = adim === ADIM.length - 1;       // son adımda iki büyük düğme var
      ileri.textContent = 'Devam';
      gec.hidden = adim === ADIM.length - 1;
      window.scrollTo(0, 0);
      var b = govde.querySelector('h2'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
    }
    function bitir(bes) {
      if (CM.rol && CM.rol.sinavIstek) CM.rol.sinavIstek.sil();   // sınav sayfasından gelen seçim bir kez kullanılır (w063)
      anaTarihOner();   // “Şimdilik geç” ile ikinci adım görülmeden biterse de aynı kural
      kaydet(t).then(function () {
        // Bugün ekranının görünümü: bir kez yazılır (seçilmediyse sade); ayarlar.bugunKarar kabuk.js'in kararıyla aynı alan.
        return CM.veri.degistir('ayarlar', function (a) { a.bugunKarar = 1; a.bugunSecim = 1; a.bugunTumu = gorunum === 'tum'; delete a.bugunEski; }, {});
      }).then(function () { return yolBasla(); }).then(function () {
        acik = false;
        document.body.classList.remove('rehberde');
        if (kok.parentNode) kok.parentNode.removeChild(kok);
        if (bes && CM.bugun && CM.bugun.besBasla) { CM.ekran.git('bugun'); CM.ekran.yenile(); CM.bugun.besBasla(); }
        else CM.ekran.yenile();
        window.scrollTo(0, 0);
        var b = document.getElementById('ekranBaslik'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      });
    }
    document.body.classList.add('rehberde');
    document.body.appendChild(kok);
    git(0);
  }

  /* ---------- üç günlük küçük adım turu (A2 · madde 5) ----------
     Anlatan tur yerine yaptıran tur: günde tek küçük adım, en çok üç gün. Yalnız kurulumu bu sürümde yapan yeni profilde başlar
     (kurulum, ilkGun.yol = {basla} yazar); eski kullanıcıda bu kayıt hiç olmadığı için tur hiç çıkmaz.
     ilkGun.yol = { basla, gun, adim, sunulan:[], sonra, ok, kapandi, bitti }  (yeni koleksiyon yok; ilkGun zaten yedekte ve eşitlemede)
     Adım gerçek kayıttan "yapıldı" sayılır (süre, test, plan); yapılmış adım önerilmez. Gün atlanırsa sıradaki adım gelir.
     Seri, sayaç, kayıp, kıyas, puan yok. Bitince tek satır "Her şey kılavuzda" ve bir daha çıkmaz. */
  var YOL_SIRA = ['bes', 'test', 'hafta'];
  function yolTamam(a) {
    var V = CM.veri, i;
    if (a === 'bes') { var g = V.al('gunler', {}) || {}; return Object.keys(g).some(function (k) { return g[k] && g[k].dk > 0; }); }
    if (a === 'test') return (V.al('testler', []) || []).length > 0;
    if (a === 'hafta') { for (i = 0; i < 7; i++) if (V.planBloklari(i).length) return true; return false; }
    return false;
  }
  function yolKayit() { var ig = CM.veri.al('ilkGun', {}) || {}; return ig.yol && typeof ig.yol === 'object' ? ig.yol : null; }
  /* Kurulum bitince bir kez: yalnız hiç kaydı olmayan, listesini kapatmamış profilde. */
  function yolBasla() {
    var V = CM.veri, ig = V.al('ilkGun', {}) || {};
    if (ig.yol || ig.kapandi) return Promise.resolve();
    var bos = !Object.keys(V.al('gunler', {}) || {}).length && !(V.al('testler', []) || []).length && !(V.al('yanlislar', []) || []).length && !YOL_SIRA.some(function (a) { return a !== 'bes' && yolTamam(a); });
    if (!bos) return Promise.resolve();
    return V.degistir('ilkGun', function (g) { if (!g.yol) g.yol = { basla: T.bugun() }; }, {});
  }
  /* Saf karar: { t:'adim'|'tamam'|'bitti', a, yaz } ya da null. Yazma gerekiyorsa çağıran yazar. */
  function yolDurum(bugun) {
    var V = CM.veri, ig = V.al('ilkGun', {}) || {}, y = ig.yol;
    if (!y || typeof y !== 'object' || y.kapandi || ig.kapandi) return null;
    if (!(V.al('profil', {}) || {}).kurulum) return null;
    if (y.bitti) return y.bitti === bugun && !y.kapandi ? { t: 'bitti' } : null;
    var sun = Array.isArray(y.sunulan) ? y.sunulan : [], a, yaz = false;
    if (y.gun === bugun && y.adim) a = y.adim;
    else {
      a = YOL_SIRA.filter(function (x) { return !yolTamam(x) && sun.indexOf(x) < 0; })[0];
      if (!a) return { t: 'bitti', yaz: true };
      yaz = true;
    }
    if (y.gun === bugun && y.sonra === bugun) return null;
    if (yolTamam(a)) return y.ok === bugun && y.gun === bugun ? null : { t: 'tamam', a: a, yaz: yaz };
    if (a === 'bes') { var sy = V.al('sayac'); if (sy && typeof sy.ilk === 'number') return yaz ? { t: 'gizli', a: a, yaz: true } : null; }   // sayaç kartı zaten yol gösteriyor
    return { t: 'adim', a: a, yaz: yaz };
  }
  function yolYaz(fn) { return CM.veri.degistir('ilkGun', function (g) { if (g.yol && typeof g.yol === 'object') fn(g.yol); }, {}); }

  var YOL_METIN = {
    bes: { s: 'Bir ders, yalnız 5 dakika.', bit: 'İlk adım atıldı. İstersen odana bak; günün hediyesi her gün orada.' },
    test: { s: 'Bir test sonucu yaz; yanlışların deftere kendiliğinden düşer.', bit: 'Yazdın. Yanlışların Yanlış defterinde, tekrar için hazır.', bit2: 'Yazdın. Sonucun gidiş grafiğine düştü.' },
    hafta: { s: 'Haftanı bir kez kur; her gün yeniden düşünmezsin.', bit: 'Haftan kuruldu. Bugün ne çalışacağını artık Bugün söyler.' }
  };
  function odamErisim(not) {
    var cevrimdisi = window.navigator && window.navigator.onLine === false;
    function git() { CM.ekran.git('odam'); }
    if (!cevrimdisi || (CM.odam && CM.odam.ciz && CM.odam.hediye)) return git();
    var CK = window.caches;
    var dosyalar = ['css/ekran-oda.css', 'js/ogrenci/odamsahne.js'];
    var sor = CK && CK.match ? Promise.all(dosyalar.map(function (d) { return CK.match(CM.KOK + d).then(function (r) { return !!r; }, function () { return false; }); })).then(function (l) { return l.every(Boolean); }) : Promise.resolve(false);
    sor.then(function (var_) { if (var_) git(); else { not.textContent = 'Odana sonra bakarsın.'; not.hidden = false; } });
  }
  function yolKart() {
    var bugun = T.bugun(), d = yolDurum(bugun);
    if (!d) return null;
    if (d.yaz) Promise.resolve().then(function () {
      return yolYaz(function (y) {
        if (d.t === 'bitti') { if (!y.bitti) y.bitti = bugun; return; }
        if (y.gun === bugun && y.adim) return;
        y.gun = bugun; y.adim = d.a; y.sunulan = (Array.isArray(y.sunulan) ? y.sunulan : []).filter(function (x) { return x !== d.a; }).concat(d.a);
        delete y.sonra; delete y.ok;
      });
    });
    if (d.t === 'gizli') return null;
    var yenile = function () { CM.ekran.yenile(); };
    var kapat = ui.dugme('Turu kapat', { tur: 'sade', etiket: 'Küçük adım turunu kapat', tikla: function () { yolYaz(function (y) { y.kapandi = true; }).then(yenile); } });
    var not = el('p', { class: 'ikincil', role: 'status', hidden: true });
    if (d.t === 'bitti') {
      return el('section', { class: 'kart sakin b-ilkgun b-yol', 'aria-label': 'Kılavuz' },
        el('p', el('a', { href: '#/kilavuz' }, 'Her şey kılavuzda')),
        el('div', ui.dugme('Tamam', { tur: 'sade', tikla: function () { yolYaz(function (y) { y.kapandi = true; }).then(yenile); } })));
    }
    var m = YOL_METIN[d.a], dugmeler = [], satir;
    if (d.t === 'tamam') {
      satir = d.a === 'test' && !(CM.veri.al('yanlislar', []) || []).length ? m.bit2 : m.bit;
      if (d.a === 'bes') dugmeler.push(ui.dugme('Odana bak', { tur: 'ana', simge: 'oda', tikla: function () { odamErisim(not); } }));
      if (d.a === 'test' && (CM.veri.al('yanlislar', []) || []).length) dugmeler.push(ui.dugme('Deftere bak', { tur: 'ana', tikla: function () { CM.ekran.git('test', 'yanlis'); } }));
      dugmeler.push(ui.dugme('Tamam', { tur: d.a === 'hafta' ? 'ana' : 'ikinci', tikla: function () { yolYaz(function (y) { y.ok = bugun; }).then(yenile); } }));
    } else {
      satir = m.s;
      if (d.a === 'bes') dugmeler.push(ui.dugme('İlk 5 dakikanı başlat', { tur: 'ana', tikla: function () { if (CM.bugun && CM.bugun.besBasla) CM.bugun.besBasla(); } }));
      if (d.a === 'test') dugmeler.push(ui.dugme('Test sonucu yaz', { tur: 'ana', tikla: function () { CM.ekran.git('test'); } }));
      if (d.a === 'hafta') dugmeler.push(ui.dugme('Haftanı kur', { tur: 'ana', tikla: function () {
        CM.ekran.git('plan');
        CM.ekran.goster(function () { return [].filter.call(document.querySelectorAll('#ekranKap[data-ekran="plan"] button'), function (x) { return /Planı benim için öner/.test(x.textContent); })[0]; });
      } }));
      dugmeler.push(ui.dugme('Sonra', { tur: 'ikinci', tikla: function () { yolYaz(function (y) { y.sonra = bugun; }).then(yenile); } }));
    }
    dugmeler.push(kapat);
    return el('section', { class: 'kart sakin b-ilkgun b-yol', 'aria-label': 'Bugünün küçük adımı' },
      ui.baslik('lamba', 'Bugünün küçük adımı'),
      el('p', { class: 'b-yol-metin' }, satir),
      not,
      el('div', { class: 'dugmeler' }, dugmeler));
  }
  /* Tur kaydı olan profilde eski ilk gün listesi çıkmaz: aynı anda iki yönlendirme olmaz. */
  function yolVar() { return !!yolKayit(); }

  /* ---------- ilk gün kontrol listesi (Bugün ekranındaki kart bunu kullanır) ---------- */
  function liste() {
    var profil = CM.veri.al('profil', {}) || {}, ig = CM.veri.al('ilkGun', {}) || {}, gunler = CM.veri.al('gunler', {}) || {};
    var sureVar = Object.keys(gunler).some(function (k) { return gunler[k] && gunler[k].dk > 0; });
    return [
      { kod: 'sinav', metin: 'Sınavını seç', tamam: !!profil.program, eylem: { ad: 'Seç', git: ['ayarlar', 'profil'] } },
      { kod: 'sure', metin: 'İlk çalışma süreni ekle', tamam: sureVar, eylem: { ad: 'Ekle', sure: true } },
      { kod: 'test', metin: 'İlk test kaydını gir', tamam: (CM.veri.al('testler', []) || []).length > 0, eylem: CM.ekran.var('test') ? { ad: 'Gir', git: ['test'] } : null },
      { kod: 'konu', metin: 'Konu ağacına göz at', tamam: !!ig.konu, eylem: CM.ekran.var('konu') ? { ad: 'Aç', git: ['konu'] } : null },
      { kod: 'yedek', metin: 'Yedek almayı öğren', tamam: !!ig.yedek, eylem: { ad: 'Göster', git: ['ayarlar', 'veri'] } },
      { kod: 'anaEkran', metin: CM.kur.ios && !CM.kur.kurulu() ? 'App Store’dan indir' : 'Ana ekrana ekle', tamam: !!ig.anaEkran || CM.kur.kurulu(), eylem: { ad: 'Nasıl?', git: ['ayarlar', 'kur'] } }
    ];
  }
  function isaretle(kod) {
    var ig = CM.veri.al('ilkGun', {}) || {};
    if (ig[kod]) return;
    CM.veri.degistir('ilkGun', function (g) { g[kod] = true; }, {});
  }
  CM.olay.dinle('ekran', function (kod) { if (kod === 'konu' && CM.veri.al('profil')) isaretle('konu'); });

  CM.ilkgun = {
    yolKart: yolKart, yolVar: yolVar, yolDurum: yolDurum,
    ac: ac, tur: tur, turGordu: turGordu, liste: liste, isaretle: isaretle, kaydet: kaydet, taslak: taslakAl, anaTarih: anaTarih,
    sinavSecici: sinavSecici, alanSecici: alanSecici, alanAd: alanAd, tarihSecici: tarihSecici, hedefSecici: hedefSecici, kimlikSecici: kimlikSecici
  };
})();
