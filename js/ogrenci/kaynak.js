/* Kahyon Çalışma Masası · Kaynak kitaplarım (soru bankası / kitap).
   Yalnız bu cihazda. Masa kitap satmaz, takas ya da alım-satım eşleştirmesi yapmaz; soru önermez.
   Kitap içeriği, soru metni ya da kapak görüntüsü sunulmaz: yalnız öğrencinin kendi fotoğrafı, yalnız onun cihazlarında.
   kitaplar[]: {id, ad, ders:kod|null, birim:'test'|'sayfa', toplam:n, elle:n (kayıt dışı yapılan), eklendi:'ISO', bitti:'ISO'|null,
                kapak?:'fotoKimlik', icFoto?:'fotoKimlik' (içindekiler fotoğrafı), icindekiler?:[{ad, sayfa}] (öğrencinin onayladığı)}
   İlerleme ('test' birimi) = elle + test kayıtları. Bağ KİMLİKLE kurulur: testler[].kitap = kitap kimliği; kimliği olan kayıt yalnız o kitaba sayılır
   (ad eşleşmesi ayrıca SAYILMAZ, çift sayım olmaz). Kimliği olmayan eski kayıt, kaynak adı (büyük/küçük harf ve boşluk farkı yok sayılır) kitapla aynıysa sayılmaya devam eder.
   'sayfa' biriminde = elle (öğrencinin yazdığı "kaçıncı sayfadayım"). Sıralama, puan ve kıyas yoktur; biten kaynak sakin bir bildirimle anılır. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  if (!ui || !V || !S || !CM.ekran) return;
  var K = CM.kaynak = CM.kaynak || {};

  var BIRIM = [['test', 'Test sayısı'], ['sayfa', 'Sayfa sayısı']];
  var RESMI = [
    { ad: 'MEB Ölçme, Değerlendirme ve Sınav Hizmetleri (ODS)', adres: 'https://odsgm.meb.gov.tr/', not: 'Kazanım testleri ve örnek sorular için resmî sayfa.', okul: true },
    { ad: 'EBA (MEB)', adres: 'https://www.eba.gov.tr/', not: 'Ders içerikleri ve alıştırmalar; MEB hesabıyla girilir.', okul: true },
    { ad: 'ÖSYM · çıkmış sorular', adres: 'https://www.osym.gov.tr/', not: 'Sitede “Çıkmış Sorular” bölümüne bak; soru metni masaya kopyalanmaz.' }
  ];

  function kopya(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  /* Bozuk/elle düzenlenmiş kayıtlara dayanıklı: sayılar sayıya, geçersiz tarih boşa çevrilir (kopya döner; yazma hep kimlikle yapılır). */
  function liste() {
    var L = V.al('kitaplar', []); if (!Array.isArray(L)) return [];
    return L.filter(function (k) { return k && typeof k.ad === 'string' && k.id && +k.toplam > 0; }).map(function (k) {
      var c = {}; Object.keys(k).forEach(function (a) { c[a] = k[a]; });
      c.toplam = Math.min(3000, Math.round(+k.toplam)); c.elle = Math.max(0, Math.round(+k.elle) || 0);
      c.bitti = typeof k.bitti === 'string' && T.gecerli(k.bitti) ? k.bitti : null;
      return c;
    });
  }
  function testler() { var L = V.al('testler', []); return Array.isArray(L) ? L : []; }
  function norm(s) { return String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim(); }
  function dersAd(kod) { return kod ? (S.dersAd(kod) || 'Ders') : null; }
  function yenile() { CM.ekran.yenile(); }
  function say(n) { return String(Math.max(0, Math.round(+n || 0))); }
  function bul(id) { if (!id) return null; var L = liste(); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }

  /* Bir test kaydı bu kitaba mı sayılır? Kimliği varsa yalnız kimlik; yoksa (eski kayıt) ad eşleşmesi. */
  function kitabin(t, k, ad) {
    if (!t) return false;
    if (t.kitap) return t.kitap === k.id;
    return norm(t.kaynak) === (ad == null ? norm(k.ad) : ad);
  }
  /* {say, toplam, oran, testSay (kayıtlı testten gelen), birim} */
  K.ilerleme = function (k) {
    var ad = norm(k.ad), n = 0;
    if (k.birim !== 'sayfa') testler().forEach(function (t) { if (kitabin(t, k, ad)) n++; });
    var elle = Math.max(0, Math.round(+k.elle || 0)), s = Math.min(k.toplam, elle + n);
    return { say: s, toplam: k.toplam, oran: k.toplam > 0 ? s / k.toplam : 0, testSay: n, elle: elle, birim: k.birim === 'sayfa' ? 'sayfa' : 'test' };
  };
  function birimAd(k) { return k.birim === 'sayfa' ? 'sayfa' : 'test'; }
  function ilerlemeYaz(k) { var p = K.ilerleme(k); return p.say + '/' + p.toplam + ' ' + birimAd(k); }
  K.liste = liste;
  K.acik = function () { return liste().filter(function (k) { return !k.bitti; }); };
  /* Belirli bir haftada biten kaynaklar (haftalık karne) */
  K.biten = function (bas, bit) { return liste().filter(function (k) { return k.bitti && k.bitti >= bas && k.bitti <= bit; }); };
  /* Kitapların fotoğraf kimlikleri (yetim fotoğraf süpürgesi bunları silmez; eşitleme bütçesi en sona alır). */
  K.fotolar = function () {
    var o = [], L = V.al('kitaplar', []); if (!Array.isArray(L)) return o;
    L.forEach(function (k) { if (k) { if (typeof k.kapak === 'string' && k.kapak) o.push(k.kapak); if (typeof k.icFoto === 'string' && k.icFoto) o.push(k.icFoto); } });
    return o;
  };

  /* Tamamlanmış ama işaretlenmemiş kaynakları işaretler. kutla: yeni bitenler için sakin bildirim. Promise<[bitenAd]> */
  K.denetle = function (kutla) {
    var yeni = liste().filter(function (k) { return !k.bitti && K.ilerleme(k).say >= k.toplam; });
    if (!yeni.length) return Promise.resolve([]);
    var bugun = T.bugun(), kimler = yeni.map(function (k) { return k.id; });
    return V.degistir('kitaplar', function (L) { L.forEach(function (k) { if (k && kimler.indexOf(k.id) >= 0 && !k.bitti) k.bitti = bugun; }); }, []).then(function () {
      if (kutla) yeni.forEach(function (k) { ui.bildir('“' + k.ad + '” bitti. Bu kadar düzenli çalışmak kolay değil; emeğine sağlık.', { sure: 9000 }); });
      return yeni.map(function (k) { return k.ad; });
    });
  };
  /* Test kaydı eklendikten sonra: "TYT Mat soru bankası: 34/80 test" cümlesi (kaynak kitaplarımdansa) ya da null; bitmişse sakin kutlama */
  K.testSonrasi = function (t) {
    var ad = norm(t && t.kaynak), k = t && t.kitap ? bul(t.kitap) : null;
    if (!k) { if (!ad || (t && t.kitap)) return Promise.resolve(null); k = liste().filter(function (x) { return norm(x.ad) === ad; })[0]; }
    if (!k) return Promise.resolve(null);
    var cumle = k.ad + ': ' + ilerlemeYaz(k), bitti = !k.bitti && K.ilerleme(k).say >= k.toplam;
    /* Tek bildirim: ilerleme cümlesine sakin kutlama eklenir (ikinci bir bildirim ilkini ezerdi). */
    return K.denetle(false).then(function () { return cumle + (bitti ? ' · Bu kaynağı bitirdin, emeğine sağlık' : ''); });
  };

  /* ════════ kaynak seçme çipleri (test formu, yanlış defteri "sayfasını yaz") ════════
     input'a yazar ve seçilen kitabın kimliğini input.dataset.kitap'a koyar. dersAl() o anki ders kodunu verir (o dersin kaynakları öne çıkar).
     sonEk: yazıdan sonra eklenen (ör. ', sayfa '). */
  K.cipler = function (input, dersAl, sonEk) {
    var kok = el('div', { class: 'cipler', role: 'group', 'aria-label': 'Kaynak kitaplarımdan seç' });
    function ciz() {
      ui.bosalt(kok);
      var ders = dersAl ? dersAl() : null;
      var L = K.acik().sort(function (a, b) { return (b.ders === ders ? 1 : 0) - (a.ders === ders ? 1 : 0); }).slice(0, 5);
      kok.hidden = !L.length;
      L.forEach(function (k) {
        kok.appendChild(el('button', { type: 'button', class: 'cip', 'aria-label': 'Kaynak: ' + k.ad + ', ' + ilerlemeYaz(k), onclick: function () {
          input.value = k.ad + (sonEk || '');
          try { input.focus(); input.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { /* yok say */ }
          input.dataset.kitap = k.id;
        } }, k.ad + ' · ' + ilerlemeYaz(k)));
      });
    }
    ciz();
    kok.yenile = ciz;
    return kok;
  };
  /* input'taki yazı hâlâ seçilen kitaba uyuyorsa kitap kimliği (yoksa null). yalnizAd: yazı tam kitap adı olmalı (test formu);
     değilse yazı kitap adıyla BAŞLAMALI (yanlış defteri: "ad, sayfa 34"). Çipsiz yazılmış ama tek kitapla birebir uyan ad da bulunur. */
  K.kimlikOku = function (input, yalnizAd) {
    if (!input) return null;
    var v = norm(input.value), id = input.dataset && input.dataset.kitap, k = id ? bul(id) : null;
    if (k && (yalnizAd ? v === norm(k.ad) : v.indexOf(norm(k.ad)) === 0)) return k.id;
    if (yalnizAd && v) { var m = liste().filter(function (x) { return norm(x.ad) === v; }); if (m.length === 1) return m[0].id; }
    return null;
  };

  /* ════════ plan bloğu: isteğe bağlı kitap (plan.js blok penceresi çağırır) ════════
     blokKitap(dersSecimi, secili) → null (hiç açık kitap yok) | {oge, al()} ; al() = kitap kimliği ya da null */
  K.blokKitap = function (dersSec, secili) {
    var acik = K.acik(); if (!acik.length) return null;
    var sel = el('select', { class: 'girdi', 'aria-label': 'Bu blokta çalışacağın kitap' });
    function doldur(tut) {
      var ders = dersSec && dersSec.value || '', onceki = tut == null ? sel.value : tut;
      ui.bosalt(sel);
      sel.appendChild(el('option', { value: '' }, 'Kitap seçmeden'));
      liste().filter(function (k) { return (!k.bitti || k.id === secili) && (!ders || !k.ders || k.ders === ders || k.id === secili); }).forEach(function (k) { sel.appendChild(el('option', { value: k.id }, k.ad)); });
      sel.value = onceki || '';
      if (sel.value !== (onceki || '')) sel.value = '';
    }
    doldur(secili || '');
    if (dersSec) dersSec.addEventListener('change', function () { doldur(null); });
    return { oge: ui.alan('Kitap (isteğe bağlı)', sel), al: function () { return sel.value || (secili && !bul(secili) ? secili : null); } };
  };
  /* Plan ekranındaki blokta kitap adı (kitap yoksa null) */
  K.blokEtiket = function (id) { var k = bul(id); return k ? k.ad : null; };
  /* Bugün ekranı, "Bugün senin dersin" kartında tek satır: bugünün plan bloğunda bu ders için kitap seçilmişse. */
  K.bugunSatir = function (dersKod) {
    var p = V.planBloklari(new Date().getDay()); if (!p.length || !dersKod) return null;
    for (var i = 0; i < p.length; i++) {
      var b = p[i], k = b && b.ders === dersKod && b.kitap ? bul(b.kitap) : null;
      if (k && !k.bitti) return el('p', { class: 'ikincil b-kitap' }, 'Kitabın: ' + k.ad + ' · ' + ilerlemeYaz(k));
    }
    return null;
  };

  /* ════════ fotoğraftan okuma (yalnız tarayıcının kendi metin okuyucusu; yeni kitaplık YOK) ════════
     TextDetector yoksa ya da küçük bir deneme yazısını okuyamıyorsa "Fotoğraftan doldurmayı dene" hiç görünmez; elle giriş tek yoldur.
     Okunan hiçbir şey kendiliğinden yazılmaz: öğrenci her satırı kendisi seçer. Fotoğraf hiçbir yere gönderilmez (okuma cihazın içinde olur). */
  var okuyucuSoz = null;
  K.okuyucuHazir = function () {
    if (okuyucuSoz) return okuyucuSoz;
    okuyucuSoz = new Promise(function (coz) {
      if (typeof window.TextDetector !== 'function') return coz(false);
      var zaman = setTimeout(function () { coz(false); }, 5000);
      try {
        var c = document.createElement('canvas'); c.width = 320; c.height = 90;
        var x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 320, 90); x.fillStyle = '#000000'; x.font = 'bold 44px sans-serif'; x.textBaseline = 'middle'; x.fillText('KAHYON 123', 12, 45);
        new window.TextDetector().detect(c).then(function (r) {
          clearTimeout(zaman);
          coz(Array.isArray(r) && r.some(function (b) { return /123/.test(String(b && b.rawValue || '')); }));
        }, function () { clearTimeout(zaman); coz(false); });
      } catch (e) { clearTimeout(zaman); coz(false); }
    });
    return okuyucuSoz;
  };
  /* data: adresindeki fotoğraftan satırlar → Promise<[{m:'yazı', y:yükseklik}]> */
  function fotodanOku(veri) {
    return new Promise(function (coz, ret) {
      var img = new Image(), zaman = setTimeout(function () { ret(new Error('zaman')); }, 12000);
      img.onerror = function () { clearTimeout(zaman); ret(new Error('okunamadi')); };
      img.onload = function () {
        try {
          new window.TextDetector().detect(img).then(function (r) {
            clearTimeout(zaman);
            var o = [];
            (Array.isArray(r) ? r : []).forEach(function (b) {
              String(b && b.rawValue || '').split(/\r?\n/).forEach(function (s) {
                s = s.replace(/\s+/g, ' ').trim();
                if (s) o.push({ m: s.slice(0, 80), y: b.boundingBox && +b.boundingBox.height > 0 ? +b.boundingBox.height : 0 });
              });
            });
            coz(o);
          }, function () { clearTimeout(zaman); ret(new Error('okunamadi')); });
        } catch (e) { clearTimeout(zaman); ret(new Error('okunamadi')); }
      };
      img.src = veri;
    });
  }
  /* Kapaktan ad adayları (en büyük yazı önce, en çok 5); içindekilerden başlık/sayfa satırları ve en büyük sayfa numarası */
  function adAdaylari(L) {
    var gor = {}, o = [];
    L.filter(function (x) { return x.m.length >= 3 && /[A-Za-zÇĞİÖŞÜçğıöşü]{3}/.test(x.m); }).sort(function (a, b) { return b.y - a.y; }).forEach(function (x) {
      var a = norm(x.m); if (!gor[a] && o.length < 5) { gor[a] = 1; o.push(x.m); }
    });
    return o;
  }
  function icindekiAdaylari(L) {
    var o = [], en = 0;
    L.forEach(function (x) {
      var m = /^(.{3,70}?)[\s.·…_\-–]*?(\d{1,4})$/.exec(x.m);
      if (!m || !/[A-Za-zÇĞİÖŞÜçğıöşü]{3}/.test(m[1])) return;
      var s = +m[2]; if (!(s >= 1 && s <= 3000)) return;
      if (o.length < 60) o.push({ ad: m[1].replace(/[\s.·…_\-–]+$/, '').trim().slice(0, 70), sayfa: s });
      if (s > en) en = s;
    });
    return { liste: o, enBuyuk: en };
  }

  /* ════════ ekle / düzelt ════════ */
  function yarimNot(haric) {
    var y = K.acik().filter(function (k) { return k.id !== haric; }).map(function (k) { return { k: k, p: K.ilerleme(k) }; })
      .filter(function (x) { return x.p.say > 0 && x.p.say < x.p.toplam; })
      .sort(function (a, b) { return b.p.oran - a.p.oran; });
    if (!y.length) return null;
    var x = y[0], kalan = Math.round((1 - x.p.oran) * 100);
    return 'Elindeki “' + x.k.ad + '” kaynağının yüzde ' + kalan + ' kadarı duruyor; önce onu bitirmek ister misin? Karar senin.';
  }
  function sikistir() { return CM.takip && CM.takip.fotoSikistir; }
  function hataYaz(e) { return e && e.message === 'tur' ? 'Bu dosya bir resim değil.' : e && e.message === 'buyuk' ? 'Bu resim çok büyük; daha küçük bir fotoğraf seç.' : 'Bu fotoğraf okunamadı; başka bir tane dene.'; }

  /* Pencere içi tek fotoğraf alanı (kapak ya da içindekiler). Seçilen resim kaydedilene kadar bellekte durur.
     → {oge, durum:{yeni, kaldir}, veri() → Promise<'data:…'|null> (görünen fotoğraf)} */
  function fotoKutusu(baslik, mevcut, hata, okuDugmesi) {
    var d = { yeni: null, kaldir: false }, onizle = el('div', { class: 'tk-foto-kap' }), bilgi = el('p', { class: 'ikincil', role: 'status' });
    var girdi = el('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, tabindex: '-1', 'aria-hidden': 'true' });
    var ekle = ui.dugme(mevcut ? 'Değiştir' : 'Fotoğraf ekle', { tur: 'ikinci', sinif: 'kucuk', simge: 'arti', etiket: baslik + ': ' + (mevcut ? 'değiştir' : 'fotoğraf ekle'), tikla: function () { girdi.click(); } });
    var kaldir = ui.dugme('Kaldır', { tur: 'sade', sinif: 'kucuk', simge: 'cop', etiket: baslik + ': kaldır', tikla: function () { d.yeni = null; d.kaldir = true; ciz(); } });
    var okuKap = el('div', { class: 'kk-oku' });
    var gorunen = null;
    function ciz() {
      ui.bosalt(onizle); ui.bosalt(okuKap);
      var var_ = !!d.yeni || (!!mevcut && !d.kaldir);
      if (d.yeni) onizle.appendChild(el('div', { class: 'tk-foto static' }, el('img', { src: d.yeni, alt: baslik })));
      else if (mevcut && !d.kaldir && V.foto) V.foto.al(mevcut).then(function (v) { if (v && !d.yeni && !d.kaldir && !onizle.firstChild) onizle.appendChild(el('div', { class: 'tk-foto static' }, el('img', { src: v, alt: baslik }))); });
      ekle.lastChild.textContent = var_ ? 'Değiştir' : 'Fotoğraf ekle';
      kaldir.hidden = !var_;
      gorunen = d.yeni || null;
      if (d.yeni && okuDugmesi) okuDugmesi(okuKap, function () { return d.yeni; });
    }
    girdi.addEventListener('change', function () {
      var f = girdi.files && girdi.files[0]; girdi.value = '';
      if (!f) return;
      var sk = sikistir(); if (!sk) { hata.textContent = 'Fotoğraf şu an eklenemiyor.'; return; }
      bilgi.textContent = 'Fotoğraf küçültülüyor…'; hata.textContent = '';
      sk(f).then(function (v) { d.yeni = v; d.kaldir = false; bilgi.textContent = 'Fotoğraf hazır (' + Math.max(1, Math.round(v.length * 0.75 / 1024)) + ' KB).'; ciz(); },
        function (e) { bilgi.textContent = ''; hata.textContent = hataYaz(e); });
    });
    ciz();
    return { oge: ui.alan(baslik + ' (isteğe bağlı)', el('div', { class: 'yigin sik' }, onizle, el('div', { class: 'dugmeler' }, ekle, kaldir), girdi, bilgi, okuKap)), durum: d };
  }
  /* Fotoğrafı kaydeder → {kimlik|null (mevcut kalır ya da kalkar), sil: eski kimlik|null} | false */
  function fotoKaydet(f, mevcut, hata) {
    var d = f.durum;
    if (d.yeni) {
      var id = V.kimlik();
      return V.foto.koy(id, d.yeni).then(function (ok) {
        if (!ok) { hata.textContent = 'Fotoğraf saklanamadı; yer kalmamış olabilir. Fotoğrafsız kaydet ya da yer açıp yeniden dene.'; return false; }
        return { kimlik: id, sil: mevcut || null };
      });
    }
    if (d.kaldir) return Promise.resolve({ kimlik: null, sil: mevcut || null });
    return Promise.resolve({ kimlik: mevcut || null, sil: null });
  }

  function pencere(k, on) {   // on: yeni kitap için hazır değerler {ad, ders, birim} (ek çalışmadan gelen kitap)
    var yeni = !k, bugun = T.bugun();
    var son = liste().slice(-1)[0];   // son eklenen kitap: ders, birim ve toplam hazır gelir
    k = k || { ad: '', ders: son && son.ders || '', birim: son && son.birim === 'sayfa' ? 'sayfa' : 'test', toplam: son ? son.toplam : 40, elle: 0 };
    if (yeni && on) { k.ad = on.ad || ''; if (on.ders) k.ders = on.ders; if (on.birim) k.birim = on.birim === 'sayfa' ? 'sayfa' : 'test'; }
    var ad = ui.girdi({ deger: k.ad || '', en: 60, yer: 'ör. ' + S.ornekDers() + ' kitabı', autocomplete: 'off', 'aria-label': 'Kaynağın adı' });
    var dersler = S.dersler().map(function (d) { return { deger: d.kod, ad: d.ad }; });
    if (k.ders && !dersler.some(function (d) { return d.deger === k.ders; })) dersler.push({ deger: k.ders, ad: dersAd(k.ders) });
    var ders = ui.secim({ secenekler: dersler, bosAd: 'Ders belirtmeden', secili: k.ders || '', etiket: 'Hangi ders' });
    var birim = ui.cipSecim({ etiket: 'İlerleme neyle sayılır', secenekler: BIRIM, secili: k.birim === 'sayfa' ? 'sayfa' : 'test', degisti: function () { gor(); } });
    var toplam = ui.sayiAlani({ deger: k.toplam > 0 ? k.toplam : 40, min: 1, max: 3000, adim: 1, etiket: 'Toplam', birim: '' });
    var elle = ui.sayiAlani({ deger: k.elle > 0 ? k.elle : 0, min: 0, max: 3000, adim: 1, etiket: 'Daha önce yaptığın', birim: '' });
    var elleAlan = ui.alan('Daha önce yaptığın', elle, { ipucu: 'Test kaydı girmeden önce çözdüklerin. Boş bırakabilirsin.' });
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    function gor() { elleAlan.querySelector('.alan-etiket') && (elleAlan.querySelector('.alan-etiket').textContent = birim.al() === 'sayfa' ? 'Şu an kaçıncı sayfadasın' : 'Daha önce çözdüğün test sayısı'); }
    gor();
    var not = yeni ? yarimNot(null) : yarimNot(k.id);
    var icindekiler = Array.isArray(k.icindekiler) ? k.icindekiler.slice(0, 80) : [], icKaldir = false;

    /* Fotoğraftan doldurma: yalnız cihaz okuyabiliyorsa görünür; her satır öğrencinin dokunuşuyla yazılır. */
    function adOkuma(kap, veri) { okumaDugmesi(kap, veri, function (L, sonuc) {
      var A = adAdaylari(L);
      if (!A.length) { sonuc.appendChild(el('p', { class: 'ikincil' }, 'Bu fotoğraftan okunabilir bir ad çıkmadı. Adı elle yazabilirsin.')); return; }
      sonuc.appendChild(el('p', { class: 'ikincil' }, 'Okunan yazılar. Doğru olanı seçersen ad alanına yazılır:'));
      sonuc.appendChild(el('div', { class: 'cipler', role: 'group', 'aria-label': 'Kapaktan okunan adlar' }, A.map(function (a) {
        return el('button', { type: 'button', class: 'cip', onclick: function () { ad.value = a.slice(0, 60); ad.focus(); } }, a);
      })));
    }); }
    function icOkuma(kap, veri) { okumaDugmesi(kap, veri, function (L, sonuc) {
      var I = icindekiAdaylari(L);
      if (!I.liste.length) { sonuc.appendChild(el('p', { class: 'ikincil' }, 'Bu fotoğraftan başlık ve sayfa çıkmadı. Toplamı elle yazabilirsin.')); return; }
      sonuc.appendChild(el('p', { class: 'ikincil' }, I.liste.length + ' başlık okundu. Hangisini yazacağına sen karar ver:'));
      sonuc.appendChild(el('div', { class: 'dugmeler' },
        I.enBuyuk ? ui.dugme('Toplamı ' + I.enBuyuk + '\u00a0sayfa yaz', { tur: 'ikinci', sinif: 'kucuk', tikla: function () { toplam.koy(I.enBuyuk); birim.koy('sayfa'); gor(); } }) : null,
        ui.dugme('İçindekiler olarak kaydet', { tur: 'ikinci', sinif: 'kucuk', tikla: function () { icindekiler = I.liste; icKaldir = false; ui.bildir('İçindekiler kayda eklenecek; “' + (yeni ? 'Ekle' : 'Kaydet') + '”e basınca yazılır.'); } })));
    }); }
    function okumaDugmesi(kap, veri, goster) {
      var sira = kap._sira = (kap._sira || 0) + 1;   // art arda çizimde tek düğme
      K.okuyucuHazir().then(function (var_) {
        if (!var_ || !kap.isConnected || kap._sira !== sira) return;
        var sonuc = el('div', { class: 'yigin sik', 'aria-live': 'polite' });
        kap.appendChild(ui.dugme('Fotoğraftan doldurmayı dene', { tur: 'sade', sinif: 'kucuk', tikla: function () {
          ui.bosalt(sonuc); sonuc.appendChild(el('p', { class: 'ikincil' }, 'Okunuyor…'));
          fotodanOku(veri()).then(function (L) { ui.bosalt(sonuc); goster(L, sonuc); },
            function () { ui.bosalt(sonuc); sonuc.appendChild(el('p', { class: 'ikincil' }, 'Bu cihaz yazıyı okuyamadı. Elle doldurabilirsin.')); });
        } }));
        kap.appendChild(sonuc);
      });
    }
    var fKapak = sikistir() && V.foto ? fotoKutusu('Kapak fotoğrafı', k.kapak || null, hata, adOkuma) : null;
    var fIc = sikistir() && V.foto ? fotoKutusu('İçindekiler fotoğrafı', k.icFoto || null, hata, icOkuma) : null;
    var icBilgi = icindekiler.length ? el('div', { class: 'yigin sik' },
      ui.akordeon('İçindekiler (' + icindekiler.length + ' başlık)', el('ul', { class: 'madde-liste' }, icindekiler.slice(0, 40).map(function (x) { return el('li', x.ad + ' · ' + x.sayfa); }))),
      ui.dugme('İçindekileri kaldır', { tur: 'sade', sinif: 'kucuk', tikla: function () { icindekiler = []; icKaldir = true; icBilgi.hidden = true; } })) : null;
    var ekstra = [fKapak && fKapak.oge, fIc && fIc.oge, icBilgi, elleAlan].filter(Boolean);

    var eylemler = [{ ad: 'Vazgeç', tur: 'ikinci' }];
    if (!yeni) eylemler.push({ ad: 'Sil', tur: 'sade', tikla: function () {
      var yedek = kopya(k);   // fotoğraflar hemen silinmez (yetim süpürgesi 7 gün sonra bakar): Geri al kapağı da getirir
      return V.degistir('kitaplar', function (L) { for (var i = L.length - 1; i >= 0; i--) if (L[i] && L[i].id === k.id) L.splice(i, 1); }, []).then(function () {
        ui.bildir('Kaynak silindi. Test kayıtların yerinde duruyor.', { geriAl: function () { V.degistir('kitaplar', function (L) { L.push(yedek); }, []).then(yenile); } });
        yenile();
      });
    } });
    eylemler.push({ ad: yeni ? 'Ekle' : 'Kaydet', tur: 'ana', tikla: function () {
      var a = ad.value.replace(/\s+/g, ' ').trim().slice(0, 60);
      if (!a) { hata.textContent = 'Kaynağın adını yaz.'; ad.focus(); return false; }
      var tp = Math.round(toplam.al()), el_ = Math.round(elle.al());
      if (!(tp >= 1 && tp <= 3000)) { hata.textContent = 'Toplam 1 ile 3000 arasında olmalı.'; return false; }
      if (!(el_ >= 0)) el_ = 0;
      if (el_ > tp) { hata.textContent = 'Yaptığın sayı toplamdan fazla olamaz.'; return false; }
      var ayni = liste().some(function (x) { return x.id !== k.id && norm(x.ad) === norm(a); });
      if (ayni) { hata.textContent = 'Bu adla bir kaynağın zaten var; farklı bir ad yaz.'; ad.focus(); return false; }
      var v = { ad: a, ders: ders.value || null, birim: birim.al() === 'sayfa' ? 'sayfa' : 'test', toplam: tp, elle: el_ };
      var eskiAd = yeni ? null : k.ad, kimlik = yeni ? V.kimlik() : k.id;
      hata.textContent = '';
      var sil = [];
      /* Önce fotoğraflar saklanır; saklanamazsa hiçbir şey yazılmaz. */
      return Promise.all([fKapak ? fotoKaydet(fKapak, k.kapak, hata) : { kimlik: k.kapak || null, sil: null }, fIc ? fotoKaydet(fIc, k.icFoto, hata) : { kimlik: k.icFoto || null, sil: null }]).then(function (r) {
        if (!r[0] || !r[1]) return false;
        if (r[0].kimlik) v.kapak = r[0].kimlik; if (r[1].kimlik) v.icFoto = r[1].kimlik;
        if (r[0].sil) sil.push(r[0].sil); if (r[1].sil) sil.push(r[1].sil);
        if (icindekiler.length) v.icindekiler = icindekiler;
        /* Ad değişince bu kitabın kimlikli kayıtları ve eski ada yazılmış kimliksiz kayıtlar yeni adı alır (eskiden de böyleydi):
           ilerleme kaybolmasın, biten kaynak yeniden bitmesin. Sonra kitap güncellenir. */
        var degisti = eskiAd && norm(eskiAd) !== norm(a);
        var once = degisti ? V.degistir('testler', function (L) { L.forEach(function (t) {
          if (!t) return;
          if (t.kitap ? t.kitap === k.id : norm(t.kaynak) === norm(eskiAd)) t.kaynak = a;
        }); }, []).then(function () {
          return V.degistir('yanlislar', function (L) { L.forEach(function (y) {
            if (y && y.benzerKitap === k.id && typeof y.benzer === 'string' && norm(y.benzer).indexOf(norm(eskiAd)) === 0) y.benzer = (a + y.benzer.slice(eskiAd.length)).slice(0, 80);
          }); }, []);
        }) : Promise.resolve();
        return once.then(function () {
          return V.degistir('kitaplar', function (L) {
            if (yeni) { v.id = kimlik; v.eklendi = bugun; v.bitti = null; L.push(v); return; }
            V.yoksaKoy(L, k);
            L.forEach(function (x) {
              if (!x || x.id !== k.id) return;
              Object.keys(v).forEach(function (f) { x[f] = v[f]; });
              if (!v.kapak) delete x.kapak;
              if (!v.icFoto) delete x.icFoto;
              if (icKaldir && !v.icindekiler) delete x.icindekiler;
              if (x.bitti && K.ilerleme(x).say < x.toplam) x.bitti = null;
            });
          }, []);
        });
      }).then(function (z) {
        if (z === false) return false;
        sil.forEach(function (id) { if (V.foto) V.foto.sil(id); });
        return K.denetle(true).then(function () { ui.bildir(yeni ? 'Kaynak eklendi.' : 'Kaynak güncellendi.'); yenile(); });
      });
    } });
    ui.pencere({
      baslik: yeni ? 'Kaynak ekle' : 'Kaynağı düzelt', genis: true,
      icerik: [not ? ui.bilgi(not) : null, ui.alan('Kaynağın adı', ad, { ipucu: 'Test kaydında bu kaynağı seçersen ilerleme kendiliğinden dolar; adı değişse bağ kopmaz.' }),
        ui.alan('Ders (isteğe bağlı)', ders), ui.alan('İlerleme neyle sayılır', birim), ui.alan('Toplam', toplam),
        ekstra.length ? ui.akordeon('Fotoğraf ve ayrıntılar (isteğe bağlı)', ekstra, { acik: !yeni && !!(k.kapak || k.icFoto || k.elle > 0 || icindekiler.length) }) : null, hata],
      eylemler: eylemler
    });
  }
  K.ekle = function (on) { pencere(null, on && typeof on === 'object' && typeof on.ad === 'string' ? on : null); };
  /* Adı birebir uyan kitabın ilerlemesi (ek çalışma kartı): 'Ad · 34/120 test' ya da null */
  /* Öğrencinin kendi kitabının adı (kendi yazdığı biçimle) ya da null: dışarıdan gelen kitap adı yalnız böyle eşleşirse ekrana çıkar. */
  K.adBul = function (ad) { var a = norm(ad), k = a ? liste().filter(function (x) { return norm(x.ad) === a; })[0] : null; return k ? k.ad : null; };
  K.adIlerleme = function (ad) { var a = norm(ad), k = a ? liste().filter(function (x) { return norm(x.ad) === a; })[0] : null; return k ? k.ad + ' · ' + ilerlemeYaz(k) : null; };

  /* ════════ ekran ════════ */
  function oge(k) {
    var p = K.ilerleme(k), alt = [];
    if (dersAd(k.ders)) alt.push(dersAd(k.ders));
    if (p.birim === 'test' && p.elle) alt.push(p.testSay + ' kayıtlı test + ' + p.elle + ' önceki');
    if (k.bitti) alt.push('bitti · ' + T.trTarih(k.bitti));
    var kutu = el('div', { class: 'kk-oge' },
      ui.satir({ simge: 'kitap', baslik: k.ad, alt: alt.join(' · ') || null, sag: p.say + '/' + p.toplam, etiket: k.ad + ': ' + p.say + '/' + p.toplam + ' ' + birimAd(k) + (k.bitti ? ', bitti' : '') + '. Düzelt', tikla: function () { pencere(k); } }),
      ui.cubuk(p.oran, { etiket: k.ad + ' ilerlemesi: ' + p.say + '/' + p.toplam }));
    if (k.kapak && V.foto) V.foto.al(k.kapak).then(function (v) { if (v) kutu.insertBefore(el('img', { class: 'kk-kapak', src: v, alt: k.ad + ' kapağı (senin fotoğrafın)' }), kutu.lastChild); });
    return kutu;
  }
  function resmiKart() {
    var okullu = ['lgs', 'yks', 'msu'].indexOf((V.al('profil', {}) || {}).program) >= 0;      // okul kaynakları yalnız okul sınavlarında görünür
    return el('div', { class: 'yigin genis' }, ui.kutu('resmi', 'Ücretsiz resmî kaynaklar',
      el('div', { class: 'liste' }, RESMI.filter(function (r) { return okullu || !r.okul; }).map(function (r) {
        return el('a', { class: 'satir kk-baglanti', href: r.adres, target: '_blank', rel: 'noopener noreferrer' },
          el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, r.ad), el('span', { class: 'satir-alt' }, r.not)), ui.simge('baglanti', { boyut: 20 }));
      })), { neden: 'Bağlantılar resmî sitelere gider; masa soru metnini kopyalamaz ve bu sitelerden bir şey almaz.', nedenAd: 'Bağlantılar nereye gider?' }),
      ui.kutu('ipucu', 'Önce kütüphaneye bak', (okullu ? 'Okulunun ve ilçe halk kütüphanesinin' : 'İlçe halk kütüphanesinin') + ' raflarında çoğu soru bankası bulunur.', { neden: 'Masa kitap alım-satımı ya da takas yapmaz; yalnız elindeki kitabın ilerlemesini tutar.' }));
  }
  function ciz(kap) {
    K.denetle(false);
    var L = liste(), acik = L.filter(function (k) { return !k.bitti; }), bitmis = L.filter(function (k) { return k.bitti; });
    var ust = el('section', { class: 'kart', 'aria-label': 'Kaynak kitaplarım' }, ui.baslik('kitap', 'Kaynak kitaplarım'),
      ui.neden('Çalıştığın kitabı ekle; ilerlemen kendiliğinden dolsun.', 'Test kaydı girerken kaynağı seçersen “34/80 test” gibi sayaç kendi ilerler. Liste yalnız senin cihazlarında durur.', { ad: 'Nasıl dolar?' }));
    if (!L.length) ust.appendChild(ui.bos({ simge: 'kitap', baslik: 'Henüz kaynak yok', metin: 'Örnek: “' + S.ornekDers() + '\u00a0soru bankası, 80 test”.', eylem: { ad: 'Kaynak ekle', tikla: K.ekle } }));
    else {
      if (acik.length) ust.appendChild(el('div', { class: 'yigin' }, acik.map(oge)));
      else ust.appendChild(ui.davet({ simge: 'tik', metin: 'Açık kaynağın kalmadı.', eylem: { ad: 'Kaynak ekle', simge: 'arti', tikla: K.ekle } }));
      if (acik.length) ust.appendChild(el('div', ui.dugme('Kaynak ekle', { tur: 'ikinci', simge: 'arti', tikla: K.ekle })));
    }
    var sol = el('div', { class: 'yigin genis' }, ust);
    if (bitmis.length) sol.appendChild(ui.akordeon('Bitirdiğim kaynaklar (' + bitmis.length + ')', el('div', { class: 'yigin' }, bitmis.map(oge))));
    kap.appendChild(el('div', { class: 'tk-kap' }, el('div', { class: 'tk-iki' }, sol, resmiKart())));
  }

  CM.ekran.kaydet({ kod: 'kaynak', ad: 'Kaynak kitaplarım', kisaAd: 'Kaynaklar', simge: 'kitap', sira: 56, grup: 'daha', bolum: 'Çalışma', ciz: ciz });
})();
