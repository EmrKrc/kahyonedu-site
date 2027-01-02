/* Kahyon Çalışma Masası · Bugün ekranı — uygulamanın kalbi.
   Sınav sayacı, günün sözü, "Bugün senin dersin" (+ çalışma sayacı, erteleme), günlük hedef halkası, süre ekleme,
   son 7 gün ve haftalık düzen, bugün tekrar et, dinlenme günü, ek çalışma ve veli önerisi kartları, ilk gün listesi.
   Bütün veri CM.veri üzerinden; sınav bilgisi CM.sinav'dan. Uydurma sayı yoktur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;

  var elleSecim = null;     // {tarih, ders} — "Başka ders seç" ile bugün için seçilen ders
  var sonBiten = null;      // {tarih, ders, dk} — az önce biten sayaç (kısa yol kartı için)
  var seciliSure = null;    // sayaç için seçili süre (dk) ya da 0 = serbest
  var sureDers = null;      // seçili sürenin ait olduğu ders
  var tik = null;

  function profil() { return V.al('profil', {}) || {}; }
  function hedefDk() { var h = profil().gunlukHedefDk; return h >= 15 ? h : 120; }
  function lgsMi() { return profil().program === 'lgs'; }
  function dersAd(kod) { return kod ? (S.dersAd(kod) || 'Ders') : 'Ders belirtilmedi'; }
  function gunKaydi(iso) { return (V.al('gunler', {}) || {})[iso] || { dk: 0, oturumlar: [] }; }
  function yenile(odak) {
    CM.ekran.yenile();
    if (odak) CM.ekran.goster(odak, { yakin: true, serit: true });      // odak verilen öğe ekranın dışındaysa en az kaydırmayla görünür olur; bir ekrandan uzaktaysa oraya gidilmez (kabuk.js · tek kural)
  }

  /* ---------- gün kayıtları ---------- */
  function topla(g) { g.dk = (g.oturumlar || []).reduce(function (a, o) { return a + (o && o.dk > 0 ? o.dk : 0); }, 0); }
  function ertelemeSifirla(ders) {
    if (!ders) return;
    var e = V.al('erteleme'); if (!e || !e.sayac || !e.sayac[ders]) return;
    V.degistir('erteleme', function (x) { x.sayac[ders] = 0; });
  }
  function oturumEkle(iso, o) {
    ertelemeSifirla(o.ders);
    return V.degistir('gunler', function (g) {
      var x = g[iso] || (g[iso] = { dk: 0, oturumlar: [] });
      if (!Array.isArray(x.oturumlar)) x.oturumlar = [];
      x.oturumlar.push(o); topla(x);
    }, {});
  }
  /* Kayıt sıra numarasıyla değil kendisiyle bulunur: pencere açıkken öbür sekmede silinen kayıt sırayı kaydırır, başka bir çalışma silinirdi. */
  function oturumSil(iso, o) {
    return V.degistir('gunler', function (g) {
      var x = g[iso], i = x && x.oturumlar ? x.oturumlar.indexOf(o) : -1; if (i < 0) return;
      x.oturumlar.splice(i, 1); topla(x);
      if (!x.oturumlar.length) delete g[iso];
    }, {});
  }
  function geceMi() {
    var n = new Date(), dk = n.getHours() * 60 + n.getMinutes();
    return dk >= (lgsMi() ? 22 * 60 + 30 : 23 * 60 + 30) || dk < 5 * 60;
  }
  /* 00.00–04.00 arası girilen kayıt: sessizce yeni güne yazılmaz; kullanıcıya sorulur (varsayılan: dün). */
  function geceSaati() { return new Date().getHours() < 4; }
  function geceGunSec(tarih) {
    if (!geceSaati()) return null;
    var bugun = T.bugun(), dun = T.ekle(bugun, -1), bD, bB;
    function sec(iso) { tarih.value = iso; bD.setAttribute('aria-pressed', String(iso === dun)); bB.setAttribute('aria-pressed', String(iso === bugun)); }
    bD = el('button', { type: 'button', class: 'cip', 'aria-pressed': 'true', onclick: function () { sec(dun); } }, 'Dünün · ' + T.trTarih(dun));
    bB = el('button', { type: 'button', class: 'cip', 'aria-pressed': 'false', onclick: function () { sec(bugun); } }, 'Bugünün · ' + T.trTarih(bugun));
    tarih.value = dun;
    return ui.bilgi([el('span', 'Saat gece yarısını geçti. Bu kayıt dünün mü, bugünün mü?'), el('div', { class: 'cipler', role: 'group', 'aria-label': 'Kaydın günü' }, bD, bB)]);
  }
  function geceGunSor() {
    var bugun = T.bugun(), dun = T.ekle(bugun, -1);
    if (!geceSaati()) return Promise.resolve(null);
    var p = ui.pencere({
      baslik: 'Bu kayıt dünün mü, bugünün mü?',
      icerik: [el('p', 'Saat gece yarısını geçti. Çalışmanı hangi güne yazalım?')],
      eylemler: [{ ad: 'Bugüne · ' + T.trTarih(bugun), tur: 'ikinci', deger: bugun }, { ad: 'Düne · ' + T.trTarih(dun), tur: 'ana', deger: dun }]
    });
    return p.bitti.then(function (v) { return v === bugun ? bugun : dun; });
  }
  function geceAnahtar() { var n = new Date(); return n.getHours() < 5 ? T.ekle(T.bugun(), -1) : T.bugun(); }

  /* ---------- süre ekle / düzelt penceresi ---------- */
  function surePencere(s) {
    s = s || {};
    var bugun = T.bugun(), eski = s.indeks != null ? gunKaydi(s.iso).oturumlar[s.indeks] : null, duzenle = !!eski;
    var dersler = S.dersler().map(function (d) { return { deger: d.kod, ad: d.ad }; });
    var seciliDers = eski ? (eski.ders || '') : (s.ders || '');
    if (seciliDers && !dersler.some(function (d) { return d.deger === seciliDers; })) dersler.push({ deger: seciliDers, ad: dersAd(seciliDers) });
    var ders = ui.secim({ secenekler: dersler, bosAd: 'Ders belirtmeden', secili: seciliDers });
    var dk = ui.sayiAlani({ deger: eski ? eski.dk : (s.dk || 30), min: 1, max: 600, adim: 5, etiket: 'Süre', birim: 'dakika' });
    var ham = null;      // kutuya yazılan ilk hâl: alan boşu ve 0'ı 1'e çevirir; kişi yazmadığı bir dakikayı kaydetmesin (337)
    dk.girdi.addEventListener('input', function () { ham = dk.girdi.value; });
    [].forEach.call(dk.querySelectorAll('button'), function (d) { d.addEventListener('click', function () { ham = null; }); });
    var hizli = ui.hazirSure(dk, [15, 30, 45, 60, 90], { once: function () { ham = null; } });
    var tarih = ui.girdi({ tur: 'date', deger: s.iso || bugun, max: bugun, min: T.ekle(bugun, -365) });
    var saat = ui.girdi({ tur: 'time', deger: eski ? (eski.saat || '') : '' });
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    function kaydet() {
      var iso = tarih.value, m = dk.al();
      if (ham !== null && !(+ham >= 1)) { hata.textContent = 'Kaç dakika çalıştığını yaz.'; dk.girdi.focus(); return false; }
      if (!T.gecerli(iso) || iso > bugun) { hata.textContent = 'Tarih bugün ya da geçmiş bir gün olmalı.'; tarih.focus(); return false; }
      var gun = gunKaydi(iso), baska = (gun.dk || 0) - (duzenle && iso === s.iso && eski ? eski.dk : 0);
      if (baska + m > 1440) { hata.textContent = 'Bir güne 24 saatten fazla süre yazılamaz.'; return false; }
      var o = { ders: ders.value || null, dk: m, saat: /^\d{2}:\d{2}$/.test(saat.value) ? saat.value : (eski ? eski.saat || null : (iso === bugun ? T.saat() : null)), kaynak: eski ? (eski.kaynak || 'elle') : 'elle' };
      if (eski) ['kagit', 'test', 'odak'].forEach(function (a) { if (eski[a]) o[a] = eski[a]; });
      var is;
      if (duzenle && iso === s.iso) {      // aynı gün: kayıt yerinde düzeltilir (sıra bozulmaz)
        ertelemeSifirla(o.ders);
        is = V.degistir('gunler', function (g) {
          var x = g[iso] || (g[iso] = { dk: 0, oturumlar: [] }), i;
          if (!Array.isArray(x.oturumlar)) x.oturumlar = [];
          i = x.oturumlar.indexOf(eski); if (i >= 0) x.oturumlar[i] = o; else x.oturumlar.push(o);      // öbür sekmede bu arada silinmiş ya da değişmişse düzeltme kaybolmaz
          topla(x);
        }, {});
      } else is = duzenle ? oturumSil(s.iso, eski).then(function () { return oturumEkle(iso, o); }) : oturumEkle(iso, o);
      return is.then(function () {
        if (!duzenle && iso === bugun && geceMi()) V.ic('geceNot', geceAnahtar());
        ui.bildir(dersAd(o.ders) + ' · ' + T.dkYaz(m) + (duzenle ? ' olarak düzeltildi.' : (iso === bugun ? ' eklendi.' : ' ' + T.trTarih(iso) + ' gününe eklendi.')));
        if (s.bitince) s.bitince(); else yenile();
      });
    }
    var eylemler = [{ ad: 'Vazgeç', tur: 'ikinci' }];
    if (duzenle) eylemler.push({ ad: 'Sil', tur: 'sade', tikla: function () {
      var yedek = JSON.parse(JSON.stringify(eski));
      return oturumSil(s.iso, eski).then(function () {
        ui.bildir('Kayıt silindi.', { geriAl: function () { oturumEkle(s.iso, yedek).then(function () { yenile(); }); } });
        if (s.bitince) s.bitince(); else yenile();
      });
    } });
    eylemler.push({ ad: duzenle ? 'Kaydet' : 'Ekle', tur: 'ana', tikla: kaydet });
    return ui.pencere({
      baslik: duzenle ? 'Kaydı düzelt' : 'Çalıştığın süreyi ekle',
      icerik: [ui.alan('Ders', ders), ui.alan('Süre', el('div', { class: 'yigin' }, dk, hizli)),
        (!duzenle && !s.iso) ? geceGunSec(tarih) : null,
        el('div', { class: 'form-izgara' }, ui.alan('Gün', tarih), ui.alan('Saat (isteğe bağlı)', saat)), hata],
      eylemler: eylemler
    });
  }

  /* Bir günün kayıtları (son 7 gün çubuğuna dokununca) */
  function gunPencere(iso) {
    var g = gunKaydi(iso), din = S.dinlenmeMi(iso), p;
    var liste = el('div', { class: 'liste' }, (g.oturumlar || []).map(function (o, i) {
      return ui.satir({
        baslik: dersAd(o.ders), alt: (o.saat ? T.saatYaz(o.saat) + ' · ' : '') + (o.kaynak === 'sayac' ? 'sayaçla' : 'elle eklendi'), sag: T.dkYaz(o.dk),
        etiket: dersAd(o.ders) + ', ' + T.dkYaz(o.dk) + ': düzelt',
        tikla: function () { p.kapat(); surePencere({ iso: iso, indeks: i }); }
      });
    }));
    p = ui.pencere({
      baslik: T.trTarih(iso, { gun: true }),
      icerik: [
        din ? ui.kutu('iyi', din === 'hafta' ? 'Haftalık dinlenme günün' : 'Dinlenme günü') : null,
        g.oturumlar && g.oturumlar.length ? el('p', el('b', 'Toplam ' + T.dkYaz(g.dk))) : el('p', { class: 'ikincil' }, 'Bu güne yazılmış çalışma yok.'),
        g.oturumlar && g.oturumlar.length ? liste : null
      ],
      eylemler: [{ ad: 'Kapat', tur: 'ikinci' }, { ad: 'Bu güne süre ekle', tur: 'ana', tikla: function () { p.kapat(); surePencere({ iso: iso }); return false; } }]
    });
  }

  /* ---------- öneri: bugün hangi ders? ---------- */
  function bugunDersDk(kod) { return (gunKaydi(T.bugun()).oturumlar || []).reduce(function (a, o) { return a + (o.ders === kod ? o.dk : 0); }, 0); }
  function oneri() {
    var dersler = S.dersler(); if (!dersler.length) return null;
    var bugun = T.bugun(), ert = V.al('erteleme', {}) || {}, sayac = ert.sayac || {};
    var bugunErt = (ert.kayit || []).filter(function (k) { return k.tarih === bugun; }).map(function (k) { return k.ders; });
    function bul(kod) { for (var i = 0; i < dersler.length; i++) if (dersler[i].kod === kod) return dersler[i]; return null; }
    if (elleSecim && elleSecim.tarih === bugun && bul(elleSecim.ders)) return { ders: bul(elleSecim.ders), neden: 'elle', sayac: sayac[elleSecim.ders] || 0 };
    // 1) haftalık planda bugüne yazılmış, henüz tamamlanmamış ders
    var plan = V.planBloklari(new Date().getDay()), i;   // haftası geçmiş "yalnız bu hafta" blokları sayılmaz (kayıt silinmez)
    if (Array.isArray(plan)) for (i = 0; i < plan.length; i++) {
      var pd = plan[i] && bul(plan[i].ders);
      if (pd && bugunErt.indexOf(pd.kod) < 0 && bugunDersDk(pd.kod) < (plan[i].dk > 0 ? plan[i].dk : 1)) return { ders: pd, neden: 'plan', planDk: plan[i].dk > 0 ? plan[i].dk : null, sayac: sayac[pd.kod] || 0 };
    }
    // 2) sınavdaki pay × (son çalışmadan bu yana gün + 1) + erteleme ağırlığı
    var adaylar = dersler.filter(function (d) { return bugunErt.indexOf(d.kod) < 0; });
    if (!adaylar.length) return { hepsiErtelendi: true };
    var kur = profil().kurulum ? T.yerelGun(profil().kurulum) : bugun;
    var hicGun = Math.max(3, Math.min(14, T.gunFark(bugun, T.gecerli(kur) ? kur : bugun) + 3));
    var en = null;
    adaylar.forEach(function (d) {
      var son = S.sonCalisma(d.kod), gun = son ? Math.max(0, T.gunFark(bugun, son)) : hicGun, n = sayac[d.kod] || 0;
      var skor = d.pay * 100 * (gun + 1) + n * 40;
      if (son === bugun) skor *= 0.2;           // bugün çalışılan ders geriye düşer
      if (n >= 3) skor += 100000;               // üç kez ertelenen ders öne çıkar
      if (!en || skor > en.skor) en = { ders: d, skor: skor, son: son, gun: gun, sayac: n, neden: n >= 3 ? 'erteleme' : 'pay' };
    });
    return en;
  }
  function nedenYaz(o) {
    var d = o.ders, son = o.son !== undefined ? o.son : S.sonCalisma(d.kod), bugun = T.bugun(), c = [];
    if (o.neden === 'elle') c.push('Bugün için bu dersi sen seçtin.');
    if (o.neden === 'plan') c.push('Haftalık planında bugün bu ders var' + (o.planDk ? ' (' + T.dkYaz(o.planDk) + ').' : '.'));
    if (o.neden === 'erteleme') c.push('Bu ders ' + o.sayac + '\u00a0kez başka zamana bırakıldı; bu yüzden öne aldık.');
    if (o.neden === 'pay' || o.neden === 'erteleme') {
      if (d.payBilinen) { var y = Math.round(d.pay * 100); c.push('Hazırlandığın testlerdeki payı yaklaşık %' + (y < 1 ? '1’den az' : y) + '.'); }
    }
    if (!son) c.push('Bu derse henüz çalışma kaydın yok.');
    else if (son === bugun) c.push('Bugün bu derse çalıştın.');
    else { var g = T.gunFark(bugun, son); c.push('Son çalışman ' + (g === 1 ? 'dün.' : g + '\u00a0gün önce.')); }
    if (o.neden === 'pay' && o.sayac > 0) c.push(o.sayac + '\u00a0kez başka zamana bırakıldı.');
    return c.join(' ');
  }

  /* ---------- çalışma sayacı ---------- */
  function sayacAl() { var s = V.al('sayac'); return s && typeof s.ilk === 'number' ? s : null; }
  function gecenMs(s) { return (s.gecen || 0) + (s.t0 ? Math.max(0, Date.now() - s.t0) : 0); }
  function saatYaz(ms) {
    var sn = Math.max(0, Math.floor(ms / 1000)), s = Math.floor(sn / 3600), d = Math.floor((sn % 3600) / 60), k = sn % 60;
    return (s ? s + ':' + ('0' + d).slice(-2) : String(d)) + ':' + ('0' + k).slice(-2);
  }
  function sayacBaslat(ders, dk, bes) {      // bes: "Yalnız 5 dakika" başlangıcı (GİDİŞAT · destek.js)
    var n = Date.now(), kayit = { ders: ders || null, ilk: n, t0: n, gecen: 0, hedefDk: dk > 0 ? dk : null };
    if (bes) kayit.bes = true;
    V.koy('sayac', kayit);
    if (!bes) V.degistir('ayarlar', function (a) { a.sonSure = dk > 0 ? dk : 0; }, {});
    sonBiten = null;
    // 00.00–04.00 arası çalışma başlarken, gece başına bir kez, yargılamadan nazik hatırlatma. Gece sonundaki "Geç oldu" notuyla birleşir: çift uyarı çıkmaz.
    if (geceSaati() && V.ic('geceHatir') !== geceAnahtar()) {
      V.ic('geceHatir', geceAnahtar()); V.ic('geceNotKapandi', geceAnahtar());
      ui.bildir('Gece yarısını geçti. Uyku da öğrendiklerini yerine oturtur; dinlenmek istersen sayacı durdur.', { sure: 9000 });
    }
    yenile('.b-ders [data-odak]');
  }
  function sayacYaz(s, dk) {
    var d0 = new Date(s.ilk), iso0 = T.iso(d0), yazilanGun = iso0;
    V.koy('sayac', undefined);
    return geceGunSor().then(function (secilen) {
      var iso = secilen || iso0; yazilanGun = iso;
      return oturumEkle(iso, { ders: s.ders || null, dk: dk, saat: T.saat(d0), kaynak: 'sayac' }).then(function () { if (secilen) ui.bildir('Kayıt ' + T.trTarih(iso) + ' gününe yazıldı.'); });
    }).then(function () {
      if (geceMi()) V.ic('geceNot', geceAnahtar());
      sonBiten = { tarih: T.bugun(), ders: s.ders || null, dk: dk, iso: yazilanGun, z: Date.now() };
      yenile(tumGoster() ? '.b-ders [data-odak]' : '.b-ders .bt-baslik, .b-ders [data-odak]');      // sade: odak kutunun başlığına gider (ekran okuyucu "Bitti…" sözünü duyar); kutu yoksa eskisi gibi
    });
  }
  function sayacBitir() {
    var s = sayacAl(); if (!s) return;
    var ms = gecenMs(s), dk = Math.round(ms / 60000);
    if (dk < 1) {
      V.koy('sayac', undefined);
      ui.bildir('Bir dakikadan kısa sürdü; kaydedilmedi.');
      return yenile('.b-ders [data-odak]');
    }
    if (dk > 240) {     // unutulmuş sayaç: gerçek süreyi sor
      var sayi = ui.sayiAlani({ deger: s.hedefDk || 60, min: 1, max: 600, adim: 5, etiket: 'Çalıştığın süre', birim: 'dakika' });
      ui.pencere({
        baslik: 'Sayaç uzun süredir açık',
        icerik: [el('p', 'Sayaç ' + T.dkYaz(dk) + ' önce başlamış. Gerçekte kaç dakika çalıştın?'), ui.alan('Çalıştığın süre', sayi)],
        eylemler: [{ ad: 'Kaydetme', tur: 'ikinci', tikla: function () { V.koy('sayac', undefined); yenile(); } },
          { ad: 'Kaydet', tur: 'ana', tikla: function () { sayacYaz(s, sayi.al()); } }]
      });
      return;
    }
    sayacYaz(s, dk);
  }
  function sayacKart(s) {
    var zaman = el('div', { class: 'b-zaman', role: 'timer', 'aria-live': 'off' });
    var durum = el('p', { class: 'b-neden' });
    var cubukEl = s.hedefDk ? ui.cubuk(0, { etiket: 'Süre ilerlemesi' }) : null;
    function guncelle() {
      var ms = gecenMs(s), hedefMs = (s.hedefDk || 0) * 60000;
      if (s.hedefDk && ms < hedefMs) {
        zaman.textContent = saatYaz(hedefMs - ms + 999); zaman.classList.remove('doldu');
        durum.textContent = s.t0 ? T.dkYaz(s.hedefDk) + ' için çalışıyorsun.' : 'Duraklatıldı.';
      } else if (s.hedefDk) {
        zaman.textContent = '+' + saatYaz(ms - hedefMs); zaman.classList.add('doldu');
        durum.textContent = 'Süre doldu. Bitirip mola verebilir ya da devam edebilirsin.';
      } else {
        zaman.textContent = saatYaz(ms);
        durum.textContent = s.t0 ? 'Serbest süre; bitirdiğinde kaydedilir.' : 'Duraklatıldı.';
      }
      if (cubukEl) { var o = Math.min(1, ms / hedefMs); cubukEl.firstChild.style.transform = 'scaleX(' + o + ')'; cubukEl.setAttribute('aria-valuenow', Math.round(o * 100)); }
    }
    guncelle();
    if (s.t0) tik = setInterval(guncelle, 1000);
    var ilkGun = T.iso(new Date(s.ilk));
    var kart = el('section', { class: 'kart vurgu b-ders', 'aria-label': 'Çalışma sayacı' },
      el('span', { class: 'etiket' }, s.t0 ? 'Şimdi çalışıyorsun' : 'Sayaç duraklatıldı'),
      el('div', { class: 'b-ders-ad' }, dersAd(s.ders)),
      zaman, cubukEl, durum,
      ilkGun !== T.bugun() ? el('p', { class: 'ikincil' }, 'Sayaç ' + T.trTarih(ilkGun) + ' günü başladı; süre o güne yazılır.') : null,
      el('div', { class: 'dugmeler' },
        ui.dugme('Bitir ve kaydet', { tur: 'ana', simge: 'tik', tikla: sayacBitir }),
        s.t0
          ? el('button', { type: 'button', class: 'dugme ikinci', 'data-odak': '', onclick: function () { V.koy('sayac', { ders: s.ders, ilk: s.ilk, t0: null, gecen: gecenMs(s), hedefDk: s.hedefDk, bes: s.bes || undefined }); yenile('.b-ders [data-odak]'); } }, ui.simge('duraklat', { boyut: 20 }), 'Duraklat')
          : el('button', { type: 'button', class: 'dugme ikinci', 'data-odak': '', onclick: function () { V.koy('sayac', { ders: s.ders, ilk: s.ilk, t0: Date.now(), gecen: s.gecen || 0, hedefDk: s.hedefDk, bes: s.bes || undefined }); yenile('.b-ders [data-odak]'); } }, ui.simge('oynat', { boyut: 20 }), 'Sürdür'),
        ui.dugme('Vazgeç', { tur: 'sade', tikla: function () {
          ui.onayla({ baslik: 'Sayaç silinsin mi?', metin: 'Bu oturumun süresi kaydedilmez.', evet: 'Sil', hayir: 'Sayaca dön', tehlike: true }).then(function (e) { if (e) { V.koy('sayac', undefined); yenile('.b-ders [data-odak]'); } });
        } })));
    // GİDİŞAT · "Yalnız 5 dakika": süre dolunca "Devam et / Bugünlük yeter" seçimi (destek.js çizer)
    if (s.bes && CM.destek && CM.destek.besSayac) {
      CM.destek.besSayac(kart, s, {
        bitir: sayacBitir,
        devam: function () { V.koy('sayac', { ders: s.ders, ilk: s.ilk, t0: s.t0 || Date.now(), gecen: s.gecen || 0, hedefDk: null }); yenile('.b-ders [data-odak]'); }
      });
    }
    return kart;
  }

  /* ---------- "Bugün senin dersin" kartı ---------- */
  function dersSecPencere() {
    var p, bugun = T.bugun();
    p = ui.pencere({
      baslik: 'Başka ders seç',
      icerik: el('div', { class: 'liste' }, S.dersler().map(function (d) {
        var son = S.sonCalisma(d.kod);
        return ui.satir({ baslik: d.ad, alt: son ? 'Son çalışma: ' + T.goreli(son) : 'Henüz çalışma kaydı yok', tikla: function () { elleSecim = { tarih: bugun, ders: d.kod }; p.kapat(); yenile('.b-ders [data-odak]'); } });
      })),
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }]
    });
  }
  function ertele(ders) {
    var bugun = T.bugun();
    if (elleSecim && elleSecim.ders === ders.kod) elleSecim = null;
    V.degistir('erteleme', function (e) {
      if (!e.sayac) e.sayac = {}; if (!Array.isArray(e.kayit)) e.kayit = [];
      e.sayac[ders.kod] = (e.sayac[ders.kod] || 0) + 1;
      e.kayit.push({ tarih: bugun, ders: ders.kod });
      if (e.kayit.length > 400) e.kayit.splice(0, e.kayit.length - 400);
    }, { sayac: {}, kayit: [] }).then(function () {
      ui.bildir(ders.ad + ' başka zamana bırakıldı.', {
        geriAl: function () {
          V.degistir('erteleme', function (e) {
            e.sayac[ders.kod] = Math.max(0, (e.sayac[ders.kod] || 0) - 1);
            for (var i = e.kayit.length - 1; i >= 0; i--) if (e.kayit[i].tarih === bugun && e.kayit[i].ders === ders.kod) { e.kayit.splice(i, 1); break; }
          }).then(function () { yenile('.b-ders [data-odak]'); });
        }
      });
      yenile('.b-ders [data-odak]');
    });
  }
  function bitenNotu() {
    if (!sonBiten || sonBiten.tarih !== T.bugun()) return null;
    var b = sonBiten;
    // Sade görünüm: çalışma bitince tek kutu (odak.js · bittiKutu): kaç soru, yarının ilk işi. Süre yazılmıştır; soru kaydı süre eklemez. Bütün kartlar görünümünde eski not aynen kalır.
    if (!tumGoster() && !b.soruldu && CM.odak && CM.odak.bittiKutu) {
      var kapat = function () { b.soruldu = true; yenile('.b-ders [data-odak]'); };
      return CM.odak.bittiKutu({ anahtar: 'bugun:' + b.z, ders: b.ders, konu: null, dk: b.dk, iso: b.iso || b.tarih, tamam: kapat, atla: kapat });
    }
    // Sade görünümde kutu yanıtlandıysa (Tamam ya da Atla) aynı soru ikinci kez sorulmaz: düğmesiz tek satır kalır.
    if (!tumGoster() && b.soruldu) return ui.kutu('iyi', (dersAd(b.ders) ? dersAd(b.ders) + ' · ' : '') + T.dkYaz(b.dk) + ' kaydedildi');
    return ui.kutu('iyi', dersAd(b.ders) + ' · ' + T.dkYaz(b.dk) + ' kaydedildi', el('div', { class: 'yigin sik' },
      el('p', 'Kısa bir mola iyi gelir.'),
      CM.ekran.var('test') ? el('div', ui.dugme('Test kaydı gir', { tur: 'ikinci', simge: 'test', tikla: function () { CM.ekran.git('test', { ders: b.ders }); } })) : null));
  }
  function dersKart() {
    var s = sayacAl();
    if (s) return sayacKart(s);
    var bugun = T.bugun(), din = S.dinlenmeMi(bugun), biten = bitenNotu();
    if (!S.hazir) {
      var kh = ui.kart('Bugün senin dersin', ui.bilgi([
        el('span', 'Sınav bilgileri yüklenemedi. İnternete bağlıyken yeniden dene. Çalışma süreni yine de ekleyebilirsin.'),
        el('div', ui.dugme('Yeniden dene', { tikla: function () { S.yenidenYukle().then(function () { yenile(); }); } }))], 'uyari'));
      kh.classList.add('b-ders'); return kh;
    }
    if (!S.aktif()) {
      var k0 = ui.kart('Bugün senin dersin', ui.bos({ simge: 'hedef', baslik: 'Önce sınavını seç', metin: 'Hangi sınava hazırlandığını söylersen her gün nereden başlayacağını gösteririz.', eylem: { ad: 'Sınavını seç', tikla: function () { CM.ekran.git('ayarlar', 'profil'); } } }));
      k0.classList.add('b-ders'); return k0;
    }
    if (din) {
      return el('section', { class: 'kart b-ders', 'aria-label': 'Bugün senin dersin' },
        el('span', { class: 'etiket' }, 'Bugün'),
        el('div', { class: 'b-ders-ad' }, 'Dinlenme günü'),
        el('p', { class: 'b-neden' }, 'Bugün ders önerisi yok. Dinlenmek de çalışmanın parçası; masan seni bekliyor.'),
        biten,
        el('div', { class: 'dugmeler' },
          din === 'tarih' ? el('button', { type: 'button', class: 'dugme ikinci', 'data-odak': '', onclick: function () { dinlenmeBugun(false); } }, 'Dinlenmeyi kaldır') : null,
          ui.dugme('Yine de süre ekle', { tur: 'sade', tikla: function () { surePencere({}); } })));
    }
    var o = oneri();
    if (!o || o.hepsiErtelendi) {
      return el('section', { class: 'kart b-ders', 'aria-label': 'Bugün senin dersin' },
        el('h2', { class: 'kart-baslik' }, 'Bugün senin dersin'),
        biten,
        el('p', { class: 'b-neden' }, 'Önerilenlerin hepsini bıraktın. Birini seçebilir ya da bugünü dinlenme günü yapabilirsin.'),
        el('div', { class: 'dugmeler' },
          el('button', { type: 'button', class: 'dugme ana', 'data-odak': '', onclick: dersSecPencere }, 'Ders seç'),
          ui.dugme('Bugün dinlen', { tur: 'ikinci', simge: 'ay', tikla: function () { dinlenmeBugun(true); } })));
    }
    var d = o.ders, ayar = V.al('ayarlar', {}) || {};
    if (seciliSure == null) { var gh = profil().gunlukHedefDk; seciliSure = typeof ayar.sonSure === 'number' ? ayar.sonSure : (gh > 0 && gh < 40 ? 25 : gh > 0 && gh < 45 ? 40 : 45); }   // günlük hedefi 30 dk olana 45 dk önerme
    /* Ders haftalık plandan geldiyse planın süresi seçili gelir (seçeneklerde yoksa eklenir); kişi aynı derste başka süre seçerse o kalır. */
    var planDk = o.neden === 'plan' && o.planDk >= 5 && o.planDk <= 300 ? o.planDk : null, S5 = [25, 40, 45, 60];
    if (planDk && sureDers !== d.kod) seciliSure = planDk;
    sureDers = d.kod;
    if (planDk && S5.indexOf(planDk) < 0) S5 = S5.concat([planDk]).sort(function (x, y) { return x - y; });
    var sure = ui.cipSecim({
      etiket: 'Çalışma süresi', secili: seciliSure,
      secenekler: S5.map(function (x) { return { deger: x, ad: x <= 90 ? x + '\u00a0dk' : T.dkYaz(x) }; }).concat([{ deger: 0, ad: 'Serbest' }]),
      degisti: function (v) { if (v != null) seciliSure = v; }
    });
    return el('section', { class: 'kart vurgu b-ders', 'aria-label': 'Bugün senin dersin' },
      el('span', { class: 'etiket' }, 'Bugün senin dersin'),
      el('div', { class: 'b-ders-ad' }, d.ad),
      el('p', { class: 'b-neden' }, el('b', 'Neden bu ders? '), nedenYaz(o)),
      CM.kaynak && CM.kaynak.bugunSatir ? CM.kaynak.bugunSatir(d.kod) : null,   // plan bloğunda kitap seçilmişse tek satır
      biten,
      ui.alan('Ne kadar çalışacaksın?', sure),
      el('div', { class: 'dugmeler' },
        el('button', { type: 'button', class: 'dugme ana', 'data-odak': '', onclick: function () { sayacBaslat(d.kod, seciliSure); } }, ui.simge('oynat', { boyut: 20 }), 'Başla'),
        ui.dugme('Başka zaman', { tur: 'ikinci', tikla: function () { ertele(d); } }),
        CM.destek ? ui.dugme('Yalnız 5 dakika başla', { tur: 'ikinci', tikla: function () { sayacBaslat(d.kod, 5, true); } }) : null,   // GİDİŞAT
        ui.dugme('Başka ders seç', { tur: 'sade', tikla: dersSecPencere })),
      // GİDİŞAT · küçük bağlantılar: "Bugün zor geçiyor" · "Haftalık planım"
      CM.destek && CM.destek.bugunAlt ? CM.destek.bugunAlt({ besBasla: function () { sayacBaslat(d.kod, 5, true); }, dinlenme: function () { dinlenmeBugun(true); } }) : null);
  }

  /* ---------- sınav sayacı ---------- */
  function sayacSinav() {
    var p = profil(), prog = S.program(p.program);
    if (!S.hazir || !prog) return null;
    var st = S.siradakiTarih(), akt = S.aktif(), ad = (prog.kisaAd || prog.ad) + (akt && akt.alan ? ' · ' + akt.alan.ad : '');
    var kart = el('section', { class: 'kart b-sayac', 'aria-label': 'Sınav sayacı' });
    if (st.tarih) {
      kart.appendChild(el('div', { class: 'b-sayac-sayi' }, el('span', { class: 'buyuk-sayi' }, st.gun === 0 ? 'Bugün' : String(st.gun)), st.gun === 0 ? null : el('span', { class: 'ikincil' }, 'gün kaldı')));
      kart.appendChild(el('div', { class: 'b-sayac-ad' }, st.gun === 0 ? ad + ' sınav günü' : ad));
      kart.appendChild(el('div', { class: 'ikincil' }, (st.elle ? 'Kendi girdiğin tarih' : st.ad) + ' · ' + T.trTarih(st.tarih, { yil: true, gun: true }).replace(/ /g, '\u00a0')));
      var diger = st.digerleri.filter(function (x) { return x.tarih !== st.tarih || x.ad !== st.ad; });
      if (diger.length) {
        var goster = diger.slice(0, 3);
        kart.appendChild(el('ul', { class: 'tam-satir yigin sik ikincil', 'aria-label': 'Diğer tarihler' },
          goster.map(function (x) { return el('li', x.ad + ' · ' + T.trTarih(x.tarih, { yil: true, gun: true }).replace(/ /g, '\u00a0')); }),
          diger.length > goster.length ? el('li', 've ' + (diger.length - goster.length) + ' tarih daha') : null));
      }
      if (st.gun === 0) kart.appendChild(el('p', { class: 'tam-satir' }, 'Bugün sınav günü. Başarılar; elinden geleni yaptın.'));
    } else {
      kart.classList.remove('b-sayac'); kart.classList.add('b-sayac-yok', 'sakin');
      kart.appendChild(el('span', { class: 'etiket sakin' }, ad));
      kart.appendChild(el('p', st.not || 'Sınav tarihi henüz açıklanmadı; açıklanınca eklenecek.'));
      kart.appendChild(el('div', ui.dugme('Tarihi kendin gir', { tur: 'ikinci', tikla: function () { CM.sinavTarihiAc(); } })));
    }
    if (!st.elle && prog.kaynaklar && prog.kaynaklar.takvim) {
      kart.appendChild(el('p', { class: 'tam-satir ikincil' }, st.tarih ? 'Tarih değişebilir; ' : 'Yeni tarih için ',
        el('a', { href: prog.kaynaklar.takvim, target: '_blank', rel: 'noopener noreferrer' }, 'resmî takvimi'), st.tarih ? ' kontrol et.' : ' ara sıra kontrol et.'));
    }
    return kart;
  }

  /* ---------- günlük hedef ---------- */
  function hedefKart() {
    var bugun = T.bugun(), g = gunKaydi(bugun), dk = g.dk || 0, asilHedef = hedefDk(), hedef = asilHedef, din = S.dinlenmeMi(bugun);
    // GİDİŞAT · günün türü ve güne özel hedef (destek.js · gunHedefi)
    var tur = !din && CM.destek && CM.destek.gunTuru ? CM.destek.gunTuru(bugun) : 'normal';
    if (!din && CM.destek && CM.destek.gunHedefi) hedef = CM.destek.gunHedefi(bugun, asilHedef);
    // GİDİŞAT · deneme soruları günlük soru sayısına sayılır (testlere kopyalanmaz)
    var denemeSoru = 0;
    try { denemeSoru = CM.gidisat && CM.gidisat.denemeOzet ? (CM.gidisat.denemeOzet().gunSoru[bugun] || 0) : 0; } catch (e) { denemeSoru = 0; }
    var testler = (V.al('testler', []) || []).filter(function (t) { return t && String(t.tarih).slice(0, 10) === bugun; });
    var durum;
    if (din && !dk) durum = el('p', el('b', 'Bugün dinlenme günü.'), ' Hedef yok.');
    else if (din) durum = el('p', el('b', 'Bugün dinlenme günü.'), ' Hedef yok; ' + T.dkYaz(dk) + ' çalıştın.');
    else if (dk >= hedef) durum = el('p', el('b', 'Bugünkü hedef tamam.'), ' ' + T.dkYaz(dk) + ' çalıştın.');
    else if (!dk) durum = el('p', el('b', 'Hedefin ' + T.dkYaz(hedef) + '.'), ' İlk süreni eklediğinde halka dolmaya başlar.');
    else durum = el('p', el('b', T.dkYaz(hedef - dk) + ' kaldı.'), ' Şimdiye kadar ' + T.dkYaz(dk) + '.');
    var netTop = S.net(testler.reduce(function (a, t) { return a + (+t.d || 0); }, 0), testler.reduce(function (a, t) { return a + (+t.y || 0); }, 0));      // yuvarlanmış netler toplanmaz
    var fren = dk >= (lgsMi() ? 240 : 480) ? ui.kutu('ipucu', 'Bugün çok çalıştın', 'Mola ve yarın için enerji de planın parçası.') : null;
    var gece = (V.ic('geceNot') === geceAnahtar() && geceMi() && V.ic('geceNotKapandi') !== geceAnahtar())
      ? ui.kutu('ipucu', 'Geç oldu', el('div', { class: 'yigin sik' }, el('p', 'Uyku, bugün öğrendiğini yerine oturtur.'), el('div', ui.dugme('Tamam', { tur: 'sade', tikla: function () { V.ic('geceNotKapandi', geceAnahtar()); yenile(); } })))) : null;
    return el('section', { class: 'kart b-hedef', 'aria-label': 'Bugünkü hedefin' },
      ui.baslik('hedef', 'Bugünkü hedefin'),
      el('div', { class: 'b-hedef-govde' },
        ui.halka({
          oran: din ? 0 : dk / hedef, buyuk: din && !dk ? '—' : String(dk), kucuk: din ? (dk ? 'dk' : 'dinlenme') : '/ ' + hedef + '\u00a0dk', tur: din ? 'dinlenme' : null,
          etiket: din ? 'Bugün dinlenme günü' + (dk ? '; ' + dk + '\u00a0dakika çalıştın' : '') : 'Bugün ' + dk + '\u00a0dakika çalıştın; hedefin ' + hedef + '\u00a0dakika'
        }),
        el('div', { class: 'b-hedef-sag' },
          durum,
          testler.length ? el('p', { class: 'ikincil' }, 'Bugün ' + testler.length + '\u00a0test kaydı · toplam net ' + ui.sayi(netTop, 2)) : null,
          denemeSoru ? el('p', { class: 'ikincil' }, 'Bugün denemede ' + denemeSoru + '\u00a0soru çözdün; günlük soru sayına eklendi.') : null,
          hedef !== asilHedef && !din ? el('p', { class: 'ikincil' }, (CM.destek.ozelHedef(bugun) ? 'Bugünlük hedefin ' : tur === 'yogun' ? 'Bugün yoğun gün: hedefin bugünlük ' : 'Bugün rahat gün: hedefin bugünlük ') + T.dkYaz(hedef) + '. ',
            el('button', { type: 'button', class: 'dugme sade kucuk', onclick: function () { CM.destek.gunTuruKoy('normal').then(function () { yenile(); }); } }, 'Geri al')) : null,
          el('div', el('button', { type: 'button', class: 'dugme ana', 'data-sure-ekle': '', onclick: function () { surePencere({}); } }, ui.simge('arti', { boyut: 20 }), 'Süremi ekle')))),
      fren, gece,
      (g.oturumlar || []).length ? el('div', { class: 'yigin sik' },
        el('h3', 'Bugünkü çalışmaların'),
        el('div', { class: 'liste' }, g.oturumlar.map(function (o, i) {
          return ui.satir({
            baslik: dersAd(o.ders), alt: (o.saat ? T.saatYaz(o.saat) + ' · ' : '') + (o.kaynak === 'sayac' ? 'sayaçla' : 'elle eklendi'), sag: T.dkYaz(o.dk),
            etiket: dersAd(o.ders) + ', ' + T.dkYaz(o.dk) + ': düzelt ya da sil',
            tikla: function () { surePencere({ iso: bugun, indeks: i }); }
          });
        }))) : null,
      el('div', { class: 'b-hedef-ayar' },
        el('span', 'Günlük hedef'),
        ui.sayiAlani({
          deger: asilHedef, min: 15, max: 600, adim: 15, etiket: 'Günlük hedef', birim: 'dk',
          degisti: function (v) { V.degistir('profil', function (p) { p.gunlukHedefDk = v; }, {}).then(function () { yenile('.b-hedef-ayar input'); }); }
        })));
  }

  /* ---------- son 7 gün + haftalık düzen ---------- */
  function haftaHedefGun() {
    var h = profil().haftaHedefGun, sabit = ((V.al('dinlenme', {}) || {}).haftaGunleri || []).length;
    h = h >= 1 && h <= 7 ? h : 5;
    return Math.max(1, Math.min(h, 7 - sabit));
  }
  function haftaTamam(hb, hedefGun) {
    var gunler = V.al('gunler', {}) || {}, din = (V.al('dinlenme', {}) || {}).tarihler || [], n = 0, i;
    for (i = 0; i < 7; i++) {
      var iso = T.ekle(hb, i), g = gunler[iso];
      if ((g && g.dk > 0) || din.indexOf(iso) >= 0) n++;
    }
    return n >= hedefGun;
  }
  function haftaKart() {
    var bugun = T.bugun(), hedef = hedefDk(), gunler = [], enCok = hedef, i;
    // Günün türü (GİDİŞAT): o günün kendi hedefi tutturulduysa gün "hedef tamam" çizilir (Bugün kartıyla aynı ölçü).
    function gunHedef(iso) { return CM.destek && CM.destek.gunHedefi && !S.dinlenmeMi(iso) ? CM.destek.gunHedefi(iso, hedef) : hedef; }
    for (i = 6; i >= 0; i--) { var iso = T.ekle(bugun, -i), dk = S.gunDk(iso); gunler.push({ iso: iso, dk: dk, din: S.dinlenmeMi(iso), hedef: gunHedef(iso) }); if (dk > enCok) enCok = dk; }
    var cubuklar = el('div', { class: 'gun7', role: 'group', 'aria-label': 'Son 7 gün' }, gunler.map(function (g) {
      var dinBos = g.din && !g.dk;
      return el('button', {
        type: 'button', class: 'gun7-gun' + (g.dk >= g.hedef ? ' tam' : '') + (dinBos ? ' din' : '') + (g.iso === bugun ? ' simdi' : ''),
        'aria-label': T.trTarih(g.iso, { gun: true }) + ': ' + (dinBos ? 'dinlenme günü' : g.dk + '\u00a0dakika') + '. Ayrıntı için dokun.',
        onclick: function () { gunPencere(g.iso); }
      },
        el('span', g.dk ? String(g.dk) : ''),
        el('span', { class: 'gun7-cubuk' }, el('i', { style: { height: (dinBos ? 0 : Math.max(g.dk ? 6 : 0, Math.round(g.dk / enCok * 100))) + '%' } })),
        el('span', g.iso === bugun ? 'Bugün' : T.gunAd(g.iso, true)));
    }));
    var hb = T.haftaBasi(bugun), hafta = S.haftaDk(hb), hedefGun = haftaHedefGun();
    var noktalar = el('div', { class: 'duzen-noktalar', 'aria-hidden': 'true' });
    for (i = 0; i < 7; i++) { var gi = T.ekle(hb, i); noktalar.appendChild(el('i', { class: hafta.gunler[i] > 0 ? 'dolu' : (S.dinlenmeMi(gi) ? 'din' : null) })); }
    var cumle;
    if (!hafta.calisilanGun) cumle = 'Bu hafta henüz kayıt yok. Hafta Pazartesi başlar; hedefin haftada ' + hedefGun + '\u00a0gün.';
    else cumle = 'Bu hafta ' + hafta.calisilanGun + '\u00a0gün çalıştın, toplam ' + T.dkYaz(hafta.toplam) + '.' + (haftaTamam(hb, hedefGun) ? ' Haftalık hedefin (' + hedefGun + '\u00a0gün) tamam.' : ' Hedefin haftada ' + hedefGun + '\u00a0gün.');
    var disSatir = CM.disders ? CM.disders.haftaSatiri(hb) : null;
    return el('section', { class: 'kart b-hafta', 'aria-label': 'Son 7 gün ve haftalık düzen' },
      ui.baslik('grafik', 'Son 7 gün'),
      cubuklar,
      el('p', { class: 'ikincil' }, 'Güne dokun: kayıtlarını gör, düzelt. Kesik çizgi: dinlenme.'),
      el('div', { class: 'sira' }, noktalar, el('span', { class: 'ikincil' }, 'Pzt – Paz')),
      el('p', cumle),
      disSatir ? el('p', { class: 'ikincil' }, disSatir) : null);
  }

  /* ---------- bugün tekrar et ---------- */
  function tekrarKart() {
    var kart = tekrarKartKonu(), y = null;
    try { y = CM.takip && CM.takip.yanlisBugun ? CM.takip.yanlisBugun() : null; } catch (e) { y = null; }
    if (y && y.liste.length) {
      kart.appendChild(el('div', { class: 'liste' }, ui.satir({ simge: 'not', baslik: 'Yanlış defterinden ' + y.liste.length + '\u00a0soru', alt: 'Kendi sorunu yeniden çöz', tikla: CM.ekran.var('tekrar') ? function () { CM.ekran.git('tekrar'); } : null })));
    }
    return kart;
  }
  function tekrarKartKonu() {
    var bugun = T.bugun(), konular = V.al('konular', {}) || {}, sinir = lgsMi() ? 3 : 5, L, r = null;
    var kart = el('section', { class: 'kart b-tekrar', 'aria-label': 'Bugün tekrar et' }, ui.baslik('tekrar', 'Bugün tekrar et'));
    // Tekrar ekranıyla aynı liste (dinlenme günü, gizli konu, başka programın konuları, günlük tavan): CM.takip.tekrarBugun
    try { r = CM.takip && typeof CM.takip.tekrarBugun === 'function' ? CM.takip.tekrarBugun() : null; } catch (e) { r = null; }
    if (r && Array.isArray(r.liste)) {
      if (r.dinlenme && r.toplam) {
        kart.appendChild(el('p', { class: 'ikincil' }, 'Bugün dinlenme günün. ' + r.toplam + ' konunun tekrarı bir sonraki çalışma gününe kaydı.'));
        return kart;
      }
      sinir = r.liste.length || sinir;
      L = r.liste.concat(r.sirada || []).map(function (x) { return { id: x.id, sonraki: x.sonraki, konu: { ad: x.ad, dersAd: x.dersAd } }; });
    } else {
      L = Object.keys(konular).filter(function (id) { var k = konular[id]; return k && typeof k.sonraki === 'string' && k.sonraki <= bugun; })
        .map(function (id) { return { id: id, sonraki: konular[id].sonraki, konu: S.konu(id) }; }).filter(function (x) { return !!x.konu; })
        .sort(function (a, b) { return a.sonraki < b.sonraki ? -1 : a.sonraki > b.sonraki ? 1 : 0; });
    }
    if (!L.length) {
      var calisilan = Object.keys(konular).some(function (id) { return konular[id] && konular[id].d > 0; });
      kart.appendChild(el('p', { class: 'ikincil' }, calisilan ? 'Bugün tekrar zamanı gelen konu yok.' : 'Bir konuyu çalıştım diye işaretlediğinde, tekrar zamanı gelince burada görünür.'));
      if (!calisilan && CM.ekran.var('konu')) kart.appendChild(el('div', ui.dugme('Konulara git', { tur: 'ikinci', simge: 'kitap', tikla: function () { CM.ekran.git('konu'); } })));
      return kart;
    }
    var tekrarVar = CM.ekran.var('tekrar');
    kart.appendChild(el('div', { class: 'liste' }, L.slice(0, sinir).map(function (x) {
      return ui.satir({ simge: 'tekrar', baslik: x.konu.ad, alt: x.konu.dersAd || '', tikla: tekrarVar ? function () { CM.ekran.git('tekrar', x.id); } : null });
    })));
    if (L.length > sinir) kart.appendChild(el('p', { class: 'ikincil' }, (L.length - sinir) + '\u00a0konu daha sırada; önce bunlar.'));
    return kart;
  }

  /* ---------- dinlenme günü ---------- */
  function dinlenmeBugun(yap) {
    var bugun = T.bugun();
    V.degistir('dinlenme', function (d) {
      if (!Array.isArray(d.tarihler)) d.tarihler = [];
      var i = d.tarihler.indexOf(bugun);
      if (yap && i < 0) d.tarihler.push(bugun); if (!yap && i >= 0) d.tarihler.splice(i, 1);
      d.tarihler.sort();
    }, { haftaGunleri: [], tarihler: [], veliOnerileri: [] }).then(function () { yenile(yap ? '.b-ders [data-odak]' : '.b-dinlenme [data-odak]'); });
  }
  var dinAcik = false;
  function dinlenmeKart() {
    var bugun = T.bugun(), d = V.al('dinlenme', {}) || {}, din = S.dinlenmeMi(bugun);
    var gelecek = (d.tarihler || []).filter(function (t) { return t > bugun; }).sort();
    var gunSec = ui.cipSecim({
      etiket: 'Her hafta dinlenme olan günler', coklu: true, secili: d.haftaGunleri || [],
      secenekler: [1, 2, 3, 4, 5, 6, 0].map(function (g) { return { deger: g, ad: T.GUN_KISA[g] }; }),
      degisti: function (v) { V.degistir('dinlenme', function (x) { x.haftaGunleri = v.slice().sort(); }, { haftaGunleri: [], tarihler: [], veliOnerileri: [] }).then(function () { yenile(); }); }
    });
    var tarih = ui.girdi({ tur: 'date', min: bugun, 'aria-label': 'Dinlenme günü tarihi' });
    var ic = el('div', { class: 'yigin' },
      ui.alan('Her hafta', gunSec, { ipucu: 'Seçtiğin günlerde ders önerilmez, hedef beklenmez.' }),
      ui.alan('Tek seferlik gün', el('div', { class: 'sira' }, el('div', { class: 'esnek', style: { minWidth: '11.5rem' } }, tarih),
        ui.dugme('Ekle', { tikla: function () {
          var v = tarih.value;
          if (!T.gecerli(v) || v < bugun) { tarih.focus(); return; }
          V.degistir('dinlenme', function (x) { if (!Array.isArray(x.tarihler)) x.tarihler = []; if (x.tarihler.indexOf(v) < 0) x.tarihler.push(v); x.tarihler.sort(); }, { haftaGunleri: [], tarihler: [], veliOnerileri: [] }).then(function () { yenile(); });
        } })), { ipucu: 'Bayram, gezi, hastalık gibi günler için.' }),
      gelecek.length ? el('div', { class: 'cipler', role: 'group', 'aria-label': 'Eklenmiş dinlenme günleri' }, gelecek.map(function (t) {
        return el('button', { type: 'button', class: 'cip', 'aria-label': T.trTarih(t, { gun: true }) + ' dinlenme gününü kaldır', onclick: function () {
          V.degistir('dinlenme', function (x) { var i = x.tarihler.indexOf(t); if (i >= 0) x.tarihler.splice(i, 1); }).then(function () { yenile(); });
        } }, T.trTarih(t, { kisa: true }) + ' ' + T.gunAd(t, true), ui.simge('carpi', { boyut: 18 }));
      })) : null);
    /* Ayar kapalı durur (1.1), seçili günler satırda yazar; kişi açtıysa gün seçtikçe açık kalır. */
    var ak = ui.akordeon('Dinlenme günlerini ayarla', ic, { acik: dinAcik }), gunler = [1, 2, 3, 4, 5, 6, 0].filter(function (g) { return (d.haftaGunleri || []).indexOf(g) >= 0; }).map(function (g) { return T.GUN[g]; });
    ak.addEventListener('toggle', function () { dinAcik = ak.open; });
    return el('section', { class: 'kart b-dinlenme', 'aria-label': 'Dinlenme günleri' },
      ui.baslik('fincan', 'Dinlenme günleri'),
      el('p', { class: 'ikincil' }, din === 'hafta' ? 'Bugün haftalık dinlenme günün.' : din === 'tarih' ? 'Bugün dinlenme günü.' : (gunler.length ? 'Her hafta ' + gunler.join(', ') + '. ' : '') + 'Dinlenme günleri haftalık düzenini bozmaz.'),
      din !== 'hafta' ? el('div', el('button', { type: 'button', class: 'dugme ikinci', 'data-odak': '', onclick: function () { dinlenmeBugun(din !== 'tarih'); } }, ui.simge('ay', { boyut: 20 }), din === 'tarih' ? 'Dinlenmeyi kaldır' : 'Bugün dinlen')) : null,
      ak);
  }

  /* ---------- veli dinlenme önerisi ---------- */
  var oneriHata = null;
  function gelenIsle() {
    var g = CM.gelen;
    if (!g || g.tur !== 'oneri') return;
    CM.gelen = null;
    if (!CM.paylasim || !CM.paylasim.coz) { oneriHata = 'Öneri bağlantısı okunamadı.'; return; }
    CM.paylasim.coz(g.kod, { tip: 'oneri' }).then(function (n) {
      if (!n || !T.gecerli(n.tarih)) throw new Error('tarih');
      // Öneri hangi öğrenci için hazırlandıysa ona aittir: kimlik uyuşmuyorsa kart açılmaz, nazik bir not düşülür.
      var benim = profil().paylasimKimligi;
      if (n.k && (!benim || n.k !== benim)) { oneriHata = 'Bu öneri başka bir öğrenci için hazırlanmış görünüyor. Velinden yeni bir öneri bağlantısı iste.'; return; }
      if (n.tarih < T.bugun()) { oneriHata = 'Bu dinlenme önerisinin tarihi geçmiş.'; return; }
      return V.degistir('dinlenme', function (d) {
        if (!Array.isArray(d.veliOnerileri)) d.veliOnerileri = [];
        if (!d.veliOnerileri.some(function (x) { return x.tarih === n.tarih; })) d.veliOnerileri.push({ tarih: n.tarih, durum: 'bekliyor' });
      }, { haftaGunleri: [], tarihler: [], veliOnerileri: [] });
    }).catch(function (e) { oneriHata = (e && e.mesaj) || 'Öneri bağlantısı okunamadı; velinden yeni bir bağlantı iste.'; })
      .then(function () { if (CM.ekran.aktif() === 'bugun') yenile(); });
  }
  function oneriKart() {
    var bugun = T.bugun(), d = V.al('dinlenme', {}) || {};
    var L = (d.veliOnerileri || []).filter(function (x) { return x && x.durum === 'bekliyor' && x.tarih >= bugun; });
    if (!L.length && !oneriHata) return null;
    function karar(tarih, kabul) {
      V.degistir('dinlenme', function (x) {
        (x.veliOnerileri || []).forEach(function (o) { if (o.tarih === tarih && o.durum === 'bekliyor') o.durum = kabul ? 'kabul' : 'ret'; });
        if (kabul) { if (!Array.isArray(x.tarihler)) x.tarihler = []; if (x.tarihler.indexOf(tarih) < 0) x.tarihler.push(tarih); x.tarihler.sort(); }
      }).then(function () { ui.bildir(kabul ? T.trTarih(tarih, { gun: true }) + ' dinlenme günü oldu.' : 'Öneri kapatıldı.'); yenile(); });
    }
    var kart = el('section', { class: 'kart vurgu b-oneri', 'aria-label': 'Veli dinlenme önerisi' }, ui.baslik('fincan', 'Dinlenme günü önerisi'));
    if (oneriHata) {
      var h = oneriHata;
      kart.appendChild(ui.bilgi([el('span', h), el('div', ui.dugme('Tamam', { tur: 'sade', tikla: function () { oneriHata = null; yenile(); } }))], 'uyari'));
    }
    L.forEach(function (o) {
      kart.appendChild(el('div', { class: 'yigin' },
        el('p', 'Velinden geldiği yazan bir öneri: ', el('b', T.trTarih(o.tarih, { yil: true, gun: true })), ' dinlenme günü olsun mu? Karar senin; emin değilsen velinle konuş.'),
        el('div', { class: 'dugmeler' },
          ui.dugme('Kabul et', { tur: 'ana', tikla: function () { karar(o.tarih, true); } }),
          ui.dugme('Şimdi değil', { tur: 'ikinci', tikla: function () { karar(o.tarih, false); } }))));
    });
    return kart;
  }

  /* ---------- ek çalışmalar ---------- */
  function odevKart() {
    var L = (V.al('odevler', []) || []).filter(function (o) { return o && !o.bitti; });
    var gelenOdev = CM.gelen && CM.gelen.tur === 'odev' && !CM.ekran.var('odev');
    if (!L.length && !gelenOdev) return null;
    var kart = el('section', { class: 'kart b-odev', 'aria-label': 'Ek çalışmaların' }, ui.baslik('odev', 'Ek çalışmaların'));
    if (gelenOdev) kart.appendChild(ui.bilgi('Bir ek çalışma bağlantısı açtın ama ek çalışma ekranı yüklenemedi. Sayfayı yenileyip bağlantıyı yeniden aç.', 'uyari'));
    L.sort(function (a, b) { return String(a.sonTarih || '9') < String(b.sonTarih || '9') ? -1 : 1; });
    var git = CM.ekran.var('odev') ? function () { CM.ekran.git('odev'); } : null;
    if (L.length) kart.appendChild(el('div', { class: 'liste' }, L.slice(0, 3).map(function (o) {
      o = CM.odevGoster(o);
      var alt = [o.ders ? S.dersAd(o.ders) || null : null, T.gecerli(o.sonTarih) ? 'son gün ' + T.trTarih(o.sonTarih) : null].filter(Boolean).join(' · ');
      return ui.satir({ simge: 'odev', baslik: o.baslik || 'Ek çalışma', alt: alt, tikla: git });
    })));
    if (L.length > 3) kart.appendChild(el('p', { class: 'ikincil' }, 've ' + (L.length - 3) + ' ek çalışma daha'));
    return kart;
  }

  /* ---------- ilk gün listesi, yedek hatırlatma ---------- */
  function ilkGunKart() {
    if (!CM.ilkgun || !profil().kurulum) return null;
    if (CM.ilkgun.yolVar && CM.ilkgun.yolVar()) return CM.ilkgun.yolKart();      // A2: yeni profilde küçük adım turu listenin yerine tek kart
    var ig = V.al('ilkGun', {}) || {};
    if (ig.kapandi) return null;
    var L = CM.ilkgun.liste();
    if (L.every(function (x) { return x.tamam; })) return null;
    return el('section', { class: 'kart b-ilkgun', 'aria-label': 'İlk gün listesi' },
      el('div', { class: 'kart-ust' }, ui.baslik('liste', 'İlk gün listesi'), ui.rozet(L.filter(function (x) { return x.tamam; }).length + ' / ' + L.length)),
      el('ul', { class: 'yigin sik' }, L.map(function (x) {
        var dugme = null;
        if (!x.tamam && x.eylem) {
          dugme = ui.dugme(x.eylem.ad, { tur: 'sade', etiket: x.metin + ': ' + x.eylem.ad, tikla: function () {
            if (x.eylem.sure) surePencere({}); else CM.ekran.git(x.eylem.git[0], x.eylem.git[1]);
          } });
        }
        return el('li', { class: 'kontrol' + (x.tamam ? ' tamam' : '') },
          el('span', { class: 'kontrol-isaret' }, x.tamam ? ui.simge('tik', { boyut: 16 }) : null),
          el('span', { class: 'kontrol-metin' }, x.metin, x.tamam ? el('span', { class: 'gizli' }, ' (tamam)') : null),
          dugme);
      })),
      el('div', ui.dugme('Listeyi kapat', { tur: 'sade', tikla: function () { V.degistir('ilkGun', function (g) { g.kapandi = true; }, {}).then(function () { yenile(); }); } })));
  }
  function kayitVarMi() {
    return Object.keys(V.al('gunler', {}) || {}).length > 0 || (V.al('testler', []) || []).length > 0 ||
      ['notlar', 'yanlislar', 'denemeler', 'mektuplar', 'kitaplar'].some(function (k) { return (V.al(k, []) || []).length > 0; }) || Object.keys(V.al('konular', {}) || {}).length > 0;
  }
  /* ---------- kayıt satırı (sade görünümün en üstü): kayıtların ne durumda, tek satır ----------
     Beş hâl. "Eşitleme durdu" öbür dördünden önce denetlenir: o durumlarda eşitleme kendiliğinden yenilenmez, "yenilenir" denmez.
     "İnternete bağlanınca yenilenir" yalnız eşitleme gerçekten sırada beklerken yazılır. Kaydı olmayan ve cihaz bağlamamış kişiye satır çıkmaz.
     Bütün kartlar görünümünde bu satır yoktur; oradaki yedek kartı aynen kalır. → {kod, metin, dugme?} | null */
  var ESIT_DURDU = ['kopuk', 'duraklat', 'buyuk', 'okunamadi', 'guvenlik', 'yeni-surum'], ESIT_SIRADA = ['bekliyor', 'cevrimdisi', 'cakisma'];
  /* "esitleniyor" geçici bir durumdur: eşitleme açık ekranda birkaç saniyede bir dener ve her denemenin başında bu kodu yayar.
     Satır o anda değişmez; son kesin kod (sonEsitKod) geçerli sayılır. Yoksa duraklatılmış cihazda satır "durdu" ile "gün önce" arasında gidip gelirdi. */
  var sonEsitKod = null, esitDenendi = false;
  function esitKod(d) {
    if (!d || !d.acik) { sonEsitKod = null; esitDenendi = false; return d ? d.kod : null; }
    /* "bekliyor" iki ayrı anda yayılır. Kayıt değişince: deneme henüz yapılmamıştır; eşitleme durmuşken (ESIT_DURDU) satır o arada
       "İnternete bağlanınca yenilenir" demez. Bir denemenin SONUCU olarak (sunucu yanıt vermedi ya da "bekle" dedi): kesindir, eşitleme durmuş değildir.
       Ayıran şey araya "esitleniyor" girmesi ve denemenin bitmiş olmasıdır (deneme sürerken kayıt değişirse o "bekliyor" sonuç sayılmaz). */
    if (d.kod === 'esitleniyor') esitDenendi = true;
    else if (d.kod !== 'bekliyor' || ESIT_DURDU.indexOf(sonEsitKod) < 0 || (esitDenendi && !d.calisiyor)) { sonEsitKod = d.kod; esitDenendi = false; }
    return sonEsitKod || d.kod;
  }
  if (CM.olay) CM.olay.dinle('esitle-durum', esitKod);      // Bugün kapalıyken de izlenir: "Sürdür"e Ayarlar'da basılır, satır sonra çizilir
  function kayitHal() {
    var d = null, simdi = Date.now(), kod;
    try { d = CM.esitle && CM.esitle.durum ? CM.esitle.durum() : null; } catch (e) { d = null; }
    kod = esitKod(d);
    if (d && d.acik) {
      if (ESIT_DURDU.indexOf(kod) >= 0) return { kod: 'durdu', metin: 'Eşitleme durdu. Ayarlar › Cihazlarım’a bak.', dugme: 'Cihazlarım’ı aç' };
      if (d.son > 0 && d.son <= simdi + 60000) {
        var gun = Math.floor((simdi - d.son) / 864e5);
        if (gun < 1) return { kod: 'esit', metin: 'Son eşitleme bugün.' };
        return { kod: 'eski', metin: 'Son eşitleme ' + gun + '\u00a0gün önce.' + (ESIT_SIRADA.indexOf(kod) >= 0 ? ' İnternete bağlanınca yenilenir.' : '') };
      }
    }
    if (!profil().kurulum || !kayitVarMi()) return null;
    var son = V.ic('sonYedek'), sonGun = typeof son === 'string' && T.gecerli(T.yerelGun(son)) ? T.yerelGun(son) : null;      // yedeğin alındığı YEREL gün (gece alınan yedek "dün" görünmesin)
    if (sonGun) {
      var g = Math.max(0, T.gunFark(T.bugun(), sonGun));
      // 14 gün ve daha eski yedek (Bütün kartlar'daki yedek kartının ve Ayarlar'daki özetin sınırı): yenisi istenir, düğme satırdadır.
      if (g >= 14) return { kod: 'yedek-eski', metin: 'Son yedeğin ' + g + '\u00a0gün önce. Yenisini al.', dugme: 'Yedek al', yedek: true };
      return { kod: 'yedek', metin: 'Son yedeğin ' + (g === 0 ? 'bugün' : g === 1 ? 'dün' : g + '\u00a0gün önce') + '. Dosyayı başka bir yerde de sakla.' };
    }
    return { kod: 'yok', metin: 'Yedeğin yok. 1 dakikada al.', dugme: 'Yedek al', yedek: true };
  }
  function kayitSatiri() {
    var h = kayitHal(); if (!h) return null;
    var dugme = !h.dugme ? null : ui.dugme(h.dugme, { tur: 'sade', tikla: function () {
      if (h.yedek && CM.yedekAl) CM.yedekAl(); else CM.ekran.git('ayarlar', h.yedek ? 'veri' : 'esitle');
    } });
    return el('div', { class: 'b-kayit', role: 'group', 'aria-label': 'Kayıtlarının durumu', 'data-hal': h.kod }, el('p', { class: 'ikincil' }, h.metin), dugme);
  }
  function yedekKart() {
    var p = profil(); if (!p.kurulum) return null;
    var bugun = T.bugun(), kayitVar = kayitVarMi();
    if (!kayitVar) return null;
    var ertele = V.ic('yedekErtele'); if (typeof ertele === 'string' && ertele > bugun) return null;
    var son = V.ic('sonYedek'), sonGun = typeof son === 'string' && T.gecerli(T.yerelGun(son)) ? T.yerelGun(son) : null;
    var kurGun = T.yerelGun(p.kurulum);
    var gerek = sonGun ? T.gunFark(bugun, sonGun) >= 14 : (T.gecerli(kurGun) && T.gunFark(bugun, kurGun) >= 14);
    if (!gerek) return null;
    return el('section', { class: 'kart sakin b-yedek', 'aria-label': 'Yedek hatırlatması' },
      ui.baslik('indir', CM.cihazlar && CM.cihazlar.bagli && CM.cihazlar.bagli() ? 'Yedek alma zamanı' : 'Kayıtların yalnız bu cihazda. Yedek al.'),   // başka cihaz bağlıysa "yalnız bu cihazda" denmez
      el('p', sonGun ? 'Son yedeğin ' + T.trTarih(sonGun, { yil: true }) + ' tarihli. İki haftada bir yedek almak kayıtlarını korur.' : 'Henüz yedek almadın. Bir yedek dosyası indirirsen cihazın değişse de kayıtların kaybolmaz.'),
      el('div', { class: 'dugmeler' },
        ui.dugme('Yedek al', { tur: 'ana', simge: 'indir', tikla: function () { if (CM.yedekAl) CM.yedekAl(); else CM.ekran.git('ayarlar', 'veri'); } }),
        ui.dugme('Kapat', { tur: 'sade', etiket: 'Yedek hatırlatmasını kapat; 14 gün sonra yeniden hatırlatılır', tikla: function () { V.ic('yedekErtele', T.ekle(bugun, 14)); yenile(); } })));
  }

  function selam() {
    var s = new Date().getHours(), ad = ((CM.veri.kisi && CM.veri.kisi.aktif() ? CM.veri.kisi.aktif().ad : '') || profil().takmaAd || '').trim();
    var m = s >= 5 && s < 11 ? 'Günaydın' : s >= 11 && s < 18 ? 'İyi günler' : s >= 18 && s < 23 ? 'İyi akşamlar' : 'İyi geceler';
    return el('div', { class: 'b-selam' }, el('h2', m + (ad ? ', ' + ad : '')), el('p', T.trTarih(T.bugun(), { yil: true, gun: true })),
      CM.arkadas && CM.arkadas.cumleKutu ? CM.arkadas.cumleKutu() : null,
      CM.odam && CM.odam.bag ? CM.odam.bag() : null);
  }

  /* ---------- bu haftanın özeti (son bağlantının üstünden 7 gün geçtiyse) ----------
     "Bu hafta göndermeyeceğim": o alıcının SON paylaşım kaydına atla = hafta başı yazılır (paylas.js · CM.paylasAtla). Yeni kayıt eklenmez:
     "kaç gün önce" sayısı ve bir sonraki paylaşımda açık gelen satırlar değişmez; kart yalnız o hafta susar. */
  function paylasKart() {
    if (!CM.paylasDurum || !CM.ekran.var('paylas')) return null;
    var d; try { d = CM.paylasDurum(); } catch (e) { return null; }
    var hb = T.haftaBasi(T.bugun());
    var L = [['veli', 'Velime gönder', 'velin'], ['ogretmen', 'Öğretmenime gönder', 'öğretmenin']].filter(function (x) { var k = d && d[x[0]]; return k && k.son !== null && k.gun >= 7 && k.atla !== hb; });
    if (!L.length) return null;
    var kim = L.length === 2 ? 'velin ve öğretmenin' : L[0][2], gun = Math.min.apply(null, L.map(function (x) { return d[x[0]].gun; })), kimler = L.map(function (x) { return x[0]; });
    return el('section', { class: 'kart b-paylas', 'aria-label': 'Bu haftanın özeti' },
      ui.baslik('paylas', 'Bu haftanın özeti'),
      el('p', { class: 'ikincil' }, 'Son özetini ' + kim + ' için ' + gun + '\u00a0gün önce hazırladın. İstersen bu haftanınkini de hazırla; neyin gideceğini yine sen seçersin.'),
      el('div', { class: 'dugmeler b-paylas-dugme' }, L.map(function (x) { return ui.dugme(x[1], { tur: 'ikinci', simge: 'paylas', tikla: function () { CM.ekran.git('paylas', x[0]); } }); }),
        CM.paylasAtla ? ui.dugme('Bu hafta göndermeyeceğim', { tur: 'ikinci', tikla: function () {
          CM.paylasAtla(kimler, hb).then(function () {
            ui.bildir('Tamam. Bu hafta bu kart çıkmaz.', { geriAl: function () { CM.paylasAtla(kimler, null).then(function () { yenile(); }); } });
            yenile();
          });
        } }) : null));
  }

  /* ---------- KPSS 2026 sonrası: puanla kamu ilanı takibi (13.12) ----------
     KPSS Lisans/Ön Lisans/Ortaöğretim iki yılda bir; 2026 puanları açıklandı. Bu sınavlardan birini seçen, bir sonraki sınavı beklerken
     puanıyla açılan ilanları İlanlar ekranında izler. Puan yalnız bu cihazda durur (ilanProfil, hiçbir paylaşıma girmez). */
  function kpssIlanKart() {
    var pr = profil().program;
    if (['kpss-lisans', 'kpss-onlisans', 'kpss-ortaogretim'].indexOf(pr) < 0 || !CM.ekran.var('ilan')) return null;
    var ip = V.al('ilanProfil', null) || {}, puanlar = ip.puanlar || {};
    var tur = pr === 'kpss-ortaogretim' ? 'P94' : pr === 'kpss-onlisans' ? 'P93' : 'P3';
    var puan = +puanlar[tur] > 0 ? +puanlar[tur] : null;
    return el('section', { class: 'kart b-kpss-ilan', 'aria-label': 'KPSS puanınla kamu ilanları' },
      ui.baslik('hedef', 'KPSS puanınla ilanlar'),
      el('p', puan ? 'KPSS 2026 ' + tur + ' puanın: ' + String(puan).replace('.', ',') + '. Açılan kamu ilanlarını bu puanla karşılaştırıyoruz.'
        : 'KPSS 2026 puanları açıklandı. Puanını bir kez yaz; açılan kamu ilanlarını puanınla karşılaştıralım.'),
      el('p', { class: 'ikincil' }, 'Puanın senin cihazlarında kalır; hiçbir paylaşıma girmez.'),
      el('div', { class: 'dugmeler' }, ui.dugme(puan ? 'İlanlara bak' : 'Puanımı yaz', { tur: 'ana', simge: 'hedef', tikla: function () { CM.ekran.git('ilan'); } })));
  }

  /* ---------- yaklaşan tarih (başvuru başlıyor / bitiyor, kendi tarihlerin, izlediğin ilanlar) ---------- */
  function yaklasanKart() {
    if (typeof CM.takvimYaklasan !== 'function') return null;
    var L; try { L = CM.takvimYaklasan(7); } catch (e) { return null; }
    if (!L || !L.length) return null;
    var ilanVar = L.some(function (x) { return x.tur === 'ilan'; });
    return el('section', { class: 'kart b-yaklasan', 'aria-label': 'Yaklaşan tarih' },
      ui.baslik('takvim', L.length > 1 ? 'Yaklaşan tarihler' : 'Yaklaşan tarih'),
      el('ul', { class: 'yigin sik' }, L.slice(0, 4).map(function (x) {
        var https = typeof x.kaynak === 'string' && /^https:\/\//.test(x.kaynak);
        return el('li', x.metin, https ? ' ' : null,
          https ? el('a', { href: x.kaynak, target: '_blank', rel: 'noopener noreferrer', 'aria-label': x.ad + ': resmî kaynağı yeni sekmede aç' }, 'Resmî kaynak') : null);
      })),
      L.length > 4 ? el('p', { class: 'ikincil' }, (L.length - 4) + ' tarih daha var.') : null,
      el('div', { class: 'dugmeler' },
        CM.ekran.var('takvim') ? ui.dugme('Sınav takvimi', { tur: 'ikinci', simge: 'takvim', tikla: function () { CM.ekran.git('takvim'); } }) : null,
        ilanVar && CM.ekran.var('ilan') ? ui.dugme('Kamu ilanları', { tur: 'sade', tikla: function () { CM.ekran.git('ilan'); } }) : null));
  }

  /* Yarım kalan video: en yeni bitmemiş konum kaydı (CM.video.yarimKalan); kayıt yoksa kart çıkmaz. */
  function videoKart() {
    if (!CM.video || !CM.video.yarimKalan || !CM.videoKonum || !CM.ekran.var('video')) return null;
    var y = null; try { y = CM.video.yarimKalan(); } catch (e) { y = null; }
    if (!y) return null;
    var et = CM.videoKonum.etiket(y.k), o = CM.videoKonum.oran(y.k);
    return el('section', { class: 'kart b-video', 'aria-label': 'Yarım kalan video' },
      ui.baslik('video', 'Yarım kalan video'),
      el('p', { class: 'b-video-ad' }, el('b', y.v.baslik)),
      et ? el('p', { class: 'rakam' }, et.charAt(0).toLocaleUpperCase('tr') + et.slice(1) + '.') : null,
      y.k.sure ? ui.cubuk(o, { etiket: y.v.baslik + ' ilerlemesi' }) : null,
      el('div', { class: 'dugmeler' }, ui.dugme('Devam et', { tur: 'ana', simge: 'oynat', etiket: y.v.baslik + ': kaldığın yerden devam et', tikla: function () { CM.video.devam(y.v.id); } })));
  }

  /* ---------- kart tablosu (S1 · sade görünüm) ----------
     Bugün'ün bütün kartları tek tabloda: {kod, kol, ciz, ilkHafta, hep}.
       ilkHafta: sade görünümde de çıkar (sade sıranın sabit kartları: ders, sınava kalan gün, bugün ne yaptım; ilk günlerde küçük adımlar)
       hep:      dışarıdan gelen ya da zamanı dar bir iş taşıdığı için sade görünümde de çıkar (bool ya da işlev)
     Sade görünümün sırası (yukarıdan aşağıya): kayıt satırı · ders · tekrar (bugün sırası gelen konu ve yanlış varsa) · sınava kalan gün · bugün ne yaptım ·
     "Diğer kartlar" (kapalı; sade görünümde çizilmeyen her kart oradadır, hiçbiri kaybolmaz). Sırayı stil verir (.bugun.sade).
     Hiçbir kart gün ya da ilerleme şartına bağlı değildir; "Hepsini göster" ilk günden açar. Sıra ve kol eskisiyle aynıdır:
     hepsi açıkken ekran, bu paketten önceki ekranla birebir aynı kartları aynı sırayla çizer. */
  function islevMi(n) { return typeof n === 'function'; }
  function kartlar() {
    function k(kod, kol, ciz, ilkHafta, hep) { return { kod: kod, kol: kol, ciz: ciz, ilkHafta: !!ilkHafta, hep: hep || false }; }
    var sinavYakin = function () { var g = null; try { g = CM.sinavHaftasi ? CM.sinavHaftasi.kalan() : null; } catch (e) { g = null; } return g !== null && g !== undefined && (g <= 7 || (CM.sinavHaftasi.son30Var && CM.sinavHaftasi.son30Var())); };
    var tekrarVar = function () {   // bugün sırası gelen konu ya da yanlış defterinden soru varsa (sayı günlük tavana uyar: tekrar.js · sinir)
      var r = null, y = null;
      try { r = CM.takip && CM.takip.tekrarBugun ? CM.takip.tekrarBugun() : null; y = CM.takip && CM.takip.yanlisBugun ? CM.takip.yanlisBugun() : null; } catch (e) { return false; }
      return !!((r && r.liste && r.liste.length) || (y && y.liste && y.liste.length));
    };
    var T0 = [
      k('cihaz', 'sol', function () { return CM.cihazlar && CM.cihazlar.bugunKart ? CM.cihazlar.bugunKart() : null; }, false,       // "Masana yeni bir cihaz bağlandı" (cihazlar.js); yalnız sorulacak cihaz varken
        function () { return !!(CM.cihazlar && CM.cihazlar.sorulacak && CM.cihazlar.sorulacak()); }),
      k('kayitKoru', 'sol', function () {   // iPhone: ana ekrana eklenmemişse kayıtlar silinebilir (kayitkoru.js); yalnız iOS ve ilk gerçek kayıttan sonra
        return CM.kayitKoru ? CM.kayitKoru.kart({ rol: 'ogrenci', yedekAl: CM.yedekAl, gercek: function () {
          return Object.keys(V.al('gunler', {}) || {}).length > 0 || ['testler', 'notlar', 'yanlislar', 'denemeler', 'mektuplar', 'kitaplar'].some(function (a) { return (V.al(a, []) || []).length > 0; }) || Object.keys(V.al('konular', {}) || {}).length > 0;
        } }) : null;
      }, false, function () { return !!(CM.kayitKoru && CM.kayitKoru.uygun()); }),
      k('sifreAc', 'sol', function () {   // şifresini unutursa kayıt silinmesin: açma kodu hatırlatması (en çok üç kez, yedi gün arayla)
        var a = V.kisi.var() ? V.kisi.aktif() : null;
        return CM.sifreAc && a && a.kilitli && !CM.ornekKip && !(CM.kayitKoru && CM.kayitKoru.gorunur('ogrenci')) ? CM.sifreAc.kart({ id: a.id, dogrula: function (x) { return V.kisi.pinDene(a.id, x); }, degisti: function () { yenile(); }, gercek: function () {
          return Object.keys(V.al('gunler', {}) || {}).length > 1 || ['testler', 'notlar', 'yanlislar', 'denemeler', 'mektuplar'].some(function (x) { return (V.al(x, []) || []).length > 1; });
        } }) : null;
      }, false, true),
      k('karne', 'sol', function () { return CM.karne ? CM.karne.bugunKart() : null; }, false, false),
      k('gecmisSen', 'sol', function () { return CM.gecmisSen ? CM.gecmisSen.bugunKart() : null; }, false, false),
      k('mektup', 'sol', function () { return CM.mektup ? CM.mektup.bugunKart() : null; }, false, true),                 // açılmaya hazır mektup
      k('canta', 'sol', function () { return CM.canta ? CM.canta.kart() : null; }, false, true),                         // öğrencinin dün hazırladığı çanta
      k('baslangic', 'sol', function () { return CM.baslangic ? CM.baslangic.kart({ notsuz: !tumGoster() }) : null; }, false, false),   // sade: dünden kalan not dersin üstündedir, kartta yinelenmez
      k('veliOneri', 'sol', oneriKart, false, true),                                                                     // veli dinlenme önerisi (dışarıdan gelir)
      k('toparla', 'sol', function () { return CM.toparla ? CM.toparla.kart() : null; }, false, false),
      k('vakit', 'sol', function () { return CM.vakit ? CM.vakit.kart() : null; }, false, false),
      k('disders', 'sol', function () { return CM.disders ? CM.disders.bugunKart() : null; }, false, false),
      k('dersProgrami', 'sol', function () { return CM.dersProgrami ? CM.dersProgrami.bugunKart() : null; }, false, false),
      k('ders', 'sol', dersKart, true, false),                                                                           // Bugün senin dersin + çalışma sayacı
      k('video', 'sol', videoKart, false, false),
      k('hedef', 'sol', hedefKart, true, false),                                                                         // hedef halkası + "Süremi ekle"
      k('cikmis', 'sol', function () { return CM.cikmis ? CM.cikmis.bugunKart() : null; }, false, false),
      k('hafta', 'sol', haftaKart, false, false),
      k('pazar', 'sag', function () { return CM.aile ? CM.aile.pazarKart() : null; }, false, false),
      k('sinavSayac', 'sag', sayacSinav, true, false),                                                                   // sınav sayacı
      k('sinavHaftasi', 'sag', function () { return CM.sinavHaftasi ? CM.sinavHaftasi.bugunKart() : null; }, false, sinavYakin),
      k('kpssIlan', 'sag', kpssIlanKart, false, false),
      k('zil', 'sag', function () { return CM.zil ? CM.zil.bugunKart() : null; }, false, false),
      k('yaklasan', 'sag', yaklasanKart, false, true),                                                                   // 7 gün içindeki tarih
      k('soz', 'sag', function () { var s = CM.soz ? CM.soz.serit() : null; if (s) s.classList.add('b-soz'); return s; }, false, false),  // günün sözü (sade görünümde "Diğer kartlar"da)
      k('tekrar', 'sag', tekrarKart, false, tekrarVar),
      k('odev', 'sag', odevKart, false, true),                                                                           // gelen ek çalışma
      k('guclu', 'sag', function () { return CM.guclu ? CM.guclu.bugunKart() : null; }, false, false),
      k('paylas', 'sag', paylasKart, false, false),
      k('dinlenme', 'sag', dinlenmeKart, false, false),
      k('ilkGun', 'sag', ilkGunKart, true, false),                                                                       // bugünün küçük adımları
      k('yedek', 'sag', yedekKart, false, true)                                                                          // yedek hatırlatması
    ];
    // GİDİŞAT · isteğe bağlı küçük kartlar: "Bugün nasıldı?" (akşam, ilk kayıttan sonra) · "Buna neden başladın?" (ilk hafta)
    if (CM.destek && CM.destek.bugunKartlar) T0.push(k('destek', 'sag', function () { return CM.destek.bugunKartlar(); }, false, false));
    /* Öbek (1.1): işi, son günü, uyarısı ya da yeni haberi olan her kart "Şimdi yap"tadır ve hiç kapanmaz; öteki iki öbek açılır kapanır. */
    var DUZEN = { vakit: 1, dersProgrami: 1, kpssIlan: 1, dinlenme: 1, paylas: 1, pazar: 1 }, ILERLEME = { hafta: 1, gecmisSen: 1, karne: 1, guclu: 1 };
    if (!sinavYakin()) DUZEN.sinavHaftasi = 1;
    T0.forEach(function (x) { x.obek = x.kod === 'soz' ? 'son' : DUZEN[x.kod] ? 'duzen' : ILERLEME[x.kod] ? 'ilerleme' : 'simdi'; });
    return T0;
  }

  /* ---------- üç öbek (1.1 · "Hepsi" görünümü): Şimdi yap · Günün düzeni · İlerlemen, en altta günün sözü ----------
     Kartların hepsi durur, yalnız yeri değişir. Açık/kapalı seçimi ayarlar.bugunObek'tedir ({duzen: 0|1, ilerleme: 0|1}); öteki cihazlara da geçer.
     Seçim yoksa bilgisayarda açık, telefon ve tablette kapalıdır (acilir.js); kapalıyken başlıkta içindekiler yazar. */
  var OBEKLER = [['duzen', 'Günün düzeni', 'takvim'], ['ilerleme', 'İlerlemen', 'grafik']];
  function kartAdi(e) { var b = e.querySelector ? e.querySelector('h2,h3') : null; return ((b ? b.textContent : e.getAttribute && e.getAttribute('aria-label')) || '').trim(); }
  function obekOzet(kod, L) {
    var ad = L.map(kartAdi).filter(Boolean), on = '';
    if (kod === 'ilerleme') { var h = S.haftaDk(T.haftaBasi(T.bugun())); ad = ad.filter(function (x) { return x !== 'Son 7 gün'; }); on = h.calisilanGun ? 'Bu hafta ' + h.calisilanGun + '\u00a0gün, ' + T.dkYaz(h.toplam) : 'Bu hafta henüz kayıt yok'; }
    return (on ? [on] : []).concat(ad.slice(0, 3)).join(' · ') + (ad.length > 3 ? ' · +' + (ad.length - 3) : '');
  }
  function obek(x, L) {
    var ayar = ayarlar().bugunObek || {}, s = el('section', { class: 'b-obek', 'aria-label': x[1] }, ui.baslik(x[2], x[1]), el('div', { class: 'bugun b-duz' + (L.length === 1 ? ' b-tek' : '') }, L));
    if (!CM.acilir || !CM.acilir.kart) return s;
    return CM.acilir.kart(s, { ekran: 'bugun', kod: 'obek-' + x[0], ilk: false, acik: ayar[x[0]] === 1 ? true : ayar[x[0]] === 0 ? false : undefined, ozet: obekOzet(x[0], L),
      secildi: function (ac) { V.degistir('ayarlar', function (a) { if (!a.bugunObek || typeof a.bugunObek !== 'object') a.bugunObek = {}; a.bugunObek[x[0]] = ac ? 1 : 0; }, {}); } });
  }

  /* ---------- Bugün'ün görünümü: sade ya da hepsi ----------
     ayarlar.bugunKarar (bir kez, kabuk.js): kayıtlı profilde bugunTumu=true (ekran aynen kalır), yeni profilde sade.
     ayarlar.bugunTumu: true = bütün kartlar. ayarlar.bugunEski: kararı sistem verdi (kayıtlı profil); ekran kendiliğinden değişmez, düğme en alttadır.
     Karar henüz yazılmadıysa (nadir): kurulmuş profil = hepsi, kurulmamış = sade. */
  function ayarlar() { return V.al('ayarlar', {}) || {}; }
  function tumGoster() {
    var a = ayarlar();
    if (typeof a.bugunTumu === 'boolean') return a.bugunTumu;
    return !!profil().kurulum;
  }
  function gorunumKoy(tum) {
    return V.degistir('ayarlar', function (a) { a.bugunKarar = 1; a.bugunSecim = 1; a.bugunTumu = !!tum; delete a.bugunEski; }, {}).then(function () { yenile('.b-gorunum button'); });
  }
  function gorunumSatiri(tum) {      // kayıtlı profilin ekranı kendiliğinden değişmez; düğme her iki görünümde de durur (23.12)
    var duz = tum
      ? el('p', { class: 'ikincil' }, 'Bütün kartlar')
      : el('p', { class: 'ikincil' }, 'Sade görünüm');
    return el('div', { class: 'b-gorunum' + (tum && ayarlar().bugunEski === true ? ' b-gorunum-son' : ''), role: 'group', 'aria-label': 'Bugün görünümü' }, duz,
      ui.dugme(tum ? 'Sade görünüme geç' : 'Hepsini göster', { tur: 'ikinci', etiket: tum ? 'Bugün ekranını sade görünüme döndür' : 'Bugün ekranında bütün kartları göster', tikla: function () { gorunumKoy(!tum); } }));
  }

  /* "Diğer kartlar" (sade görünümün sonu, kapalı): sade sırada çizilmeyen kartlar. Açılınca çizilir; açık kalması oturum boyunca hatırlanır (kayda yazılmaz). */
  var digerAcik = false;
  function digerBolum(L) {
    var ic = el('div', { class: 'bugun b-duz b-diger-ic', id: 'bDigerIc', hidden: !digerAcik }), dg;
    function doldur() {
      ui.bosalt(ic);
      L.forEach(function (x) { var n = x.ciz(); (Array.isArray(n) ? n : [n]).forEach(function (e) { if (e) ic.appendChild(e); }); });
    }
    dg = el('button', { type: 'button', class: 'dugme ikinci b-diger-dugme', 'aria-expanded': String(digerAcik), 'aria-controls': 'bDigerIc', onclick: function () {
      digerAcik = !digerAcik; dg.setAttribute('aria-expanded', String(digerAcik)); ic.hidden = !digerAcik;
      if (digerAcik) doldur(); else ui.bosalt(ic);
    } }, 'Diğer kartlar', ui.simge('okasagi', { boyut: 20 }));
    if (digerAcik) doldur();
    return el('section', { class: 'b-diger', 'aria-label': 'Diğer kartlar' }, dg, ic);
  }

  function ciz(kap) {
    if (tik) { clearInterval(tik); tik = null; }
    gelenIsle();
    var tum = tumGoster();
    var sol = el('div', { class: 'bugun-kol' }), sag = el('div', { class: 'bugun-kol' });
    var gorunum = gorunumSatiri(tum);
    var kayit = tum ? null : kayitSatiri();        // sade görünümde yedek kartının yerini bu satır tutar
    var kok = tum
      ? el('div', { class: 'bugun obekli', 'data-dengele': 'hayir' }, selam(), gorunum, el('section', { class: 'b-obek b-simdi', 'aria-label': 'Şimdi yap' }, ui.baslik('hedef', 'Şimdi yap'), el('div', { class: 'bugun' }, sol, sag)))
      : el('div', { class: 'bugun sade' }, selam(), gorunum, kayit, sol, sag), diger = [], O = { duzen: [], ilerleme: [], son: [] };
    kartlar().forEach(function (x) {
      var goster = tum || x.ilkHafta || (islevMi(x.hep) ? !!x.hep() : x.hep === true);
      if (kayit && x.kod === 'yedek') return;
      if (!goster) { diger.push(x); return; }
      var n = x.ciz();
      var hedef = x.kol === 'sol' ? sol : sag;
      (Array.isArray(n) ? n : [n]).forEach(function (e) { if (!e) return; if (tum && O[x.obek]) O[x.obek].push(e); else hedef.appendChild(e); });
    });
    if (tum) { OBEKLER.forEach(function (x) { if (O[x[0]].length) kok.appendChild(obek(x, O[x[0]])); }); O.son.forEach(function (e) { kok.appendChild(e); }); if (gorunum.classList.contains('b-gorunum-son')) kok.appendChild(gorunum); }
    if (!tum) {
      // Dünden kalan "Yarının ilk işi" notu her zaman dersin hemen üstünde karşılar ("Diğer kartlar" açık da olsa; karttaki kopya sade görünümde çizilmez).
      var dunku = CM.baslangic && CM.baslangic.devamKutu ? CM.baslangic.devamKutu() : null;
      if (dunku) { dunku.classList.add('b-devam'); sol.insertBefore(dunku, sol.firstChild); }
      kok.appendChild(digerBolum(diger));
    }
    kap.appendChild(kok);
    // Eşitleme durumu değişince (bağlandı, durdu, eşitlendi) yalnız kayıt satırı yenilenir; ekranın geri kalanına dokunulmaz.
    var dinle = !tum && CM.olay ? CM.olay.dinle('esitle-durum', function (d) {
      if (d && d.kod === 'esitleniyor') return;          // geçici durum: satıra dokunulmaz (düğme ve üstündeki odak yerinde kalır)
      var eski = kok.querySelector('.b-kayit'), yeni = kayitSatiri();
      if (eski && yeni && eski.getAttribute('data-hal') === yeni.getAttribute('data-hal') && eski.textContent === yeni.textContent) return;
      if (eski && yeni) kok.replaceChild(yeni, eski); else if (eski) kok.removeChild(eski); else if (yeni) kok.insertBefore(yeni, sol);
    }) : null;
    return function () { if (tik) { clearInterval(tik); tik = null; } if (dinle) dinle(); };
  }

  CM.bugun = { geceGunSec: geceGunSec, gorunumKoy: gorunumKoy, tumGoster: tumGoster, sureEkle: surePencere, oneri: oneri, sayacBaslat: function (ders, dk) { sayacBaslat(ders, dk); },
    // GİDİŞAT · "Zor günler için" ekranından 5 dakikalık başlangıç (ders verilmezse günün önerisi)
    besBasla: function (ders) { var o = ders ? null : oneri(); sayacBaslat(ders || (o && o.ders ? o.ders.kod : null), 5, true); } };
  CM.ekran.kaydet({ kod: 'bugun', ad: 'Bugün', simge: 'ev', sira: 10, grup: 'ana', ciz: ciz });
})();
