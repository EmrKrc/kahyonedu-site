/* Kahyon Çalışma Masası · Kaynak kitaplarım (soru bankası / kitap).
   Yalnız bu cihazda. Masa kitap satmaz, takas ya da alım-satım eşleştirmesi yapmaz; soru önermez.
   kitaplar[]: {id, ad, ders:kod|null, birim:'test'|'sayfa', toplam:n, elle:n (kayıt dışı yapılan), eklendi:'ISO', bitti:'ISO'|null}
   İlerleme: 'test' biriminde = elle + test kayıtlarından kaynak adı (büyük/küçük harf ve boşluk farkı yok sayılır) bu kitapla aynı olanların sayısı;
   'sayfa' biriminde = elle (öğrencinin yazdığı "kaçıncı sayfadayım"). Sıralama, puan ve kıyas yoktur; biten kaynak sakin bir bildirimle anılır. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  if (!ui || !V || !S || !CM.ekran) return;
  var K = CM.kaynak = CM.kaynak || {};

  var BIRIM = [['test', 'Test sayısı'], ['sayfa', 'Sayfa sayısı']];
  var RESMI = [
    { ad: 'MEB Ölçme, Değerlendirme ve Sınav Hizmetleri (ODS)', adres: 'https://odsgm.meb.gov.tr/', not: 'Kazanım testleri ve örnek sorular için resmî sayfa.' },
    { ad: 'EBA (MEB)', adres: 'https://www.eba.gov.tr/', not: 'Ders içerikleri ve alıştırmalar; MEB hesabıyla girilir.' },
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

  /* {say, toplam, oran, testSay (kayıtlı testten gelen), birim} */
  K.ilerleme = function (k) {
    var ad = norm(k.ad), n = 0;
    if (k.birim !== 'sayfa') testler().forEach(function (t) { if (t && norm(t.kaynak) === ad) n++; });
    var elle = Math.max(0, Math.round(+k.elle || 0)), s = Math.min(k.toplam, elle + n);
    return { say: s, toplam: k.toplam, oran: k.toplam > 0 ? s / k.toplam : 0, testSay: n, elle: elle, birim: k.birim === 'sayfa' ? 'sayfa' : 'test' };
  };
  function birimAd(k) { return k.birim === 'sayfa' ? 'sayfa' : 'test'; }
  function ilerlemeYaz(k) { var p = K.ilerleme(k); return p.say + '/' + p.toplam + ' ' + birimAd(k); }
  K.liste = liste;
  K.acik = function () { return liste().filter(function (k) { return !k.bitti; }); };
  /* Belirli bir haftada biten kaynaklar (haftalık karne) */
  K.biten = function (bas, bit) { return liste().filter(function (k) { return k.bitti && k.bitti >= bas && k.bitti <= bit; }); };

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
    var ad = norm(t && t.kaynak); if (!ad) return Promise.resolve(null);
    var k = liste().filter(function (x) { return norm(x.ad) === ad; })[0];
    if (!k) return Promise.resolve(null);
    var cumle = k.ad + ': ' + ilerlemeYaz(k), bitti = !k.bitti && K.ilerleme(k).say >= k.toplam;
    /* Tek bildirim: ilerleme cümlesine sakin kutlama eklenir (ikinci bir bildirim ilkini ezerdi). */
    return K.denetle(false).then(function () { return cumle + (bitti ? ' · Bu kaynağı bitirdin, emeğine sağlık' : ''); });
  };

  /* ════════ kaynak seçme çipleri (test formu, yanlış defteri "sayfasını yaz") ════════
     input'a yazar. dersAl() o anki ders kodunu verir (o dersin kaynakları öne çıkar). sonEk: yazıdan sonra eklenen (ör. ', sayfa '). */
  K.cipler = function (input, dersAl, sonEk) {
    var kok = el('div', { class: 'cipler', role: 'group', 'aria-label': 'Kaynak kitaplarımdan seç' });
    function ciz() {
      ui.bosalt(kok);
      var ders = dersAl ? dersAl() : null;
      var L = K.acik().sort(function (a, b) { return (b.ders === ders ? 1 : 0) - (a.ders === ders ? 1 : 0); }).slice(0, 5);
      kok.hidden = !L.length;
      L.forEach(function (k) {
        kok.appendChild(el('button', { type: 'button', class: 'cip', 'aria-label': 'Kaynak: ' + k.ad + ', ' + ilerlemeYaz(k), onclick: function () {
          input.value = k.ad + (sonEk || ''); try { input.focus(); input.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { /* yok say */ }
        } }, k.ad + ' · ' + ilerlemeYaz(k)));
      });
    }
    ciz();
    kok.yenile = ciz;
    return kok;
  };

  /* ════════ ekle / düzelt ════════ */
  function yarimNot(haric) {
    var y = K.acik().filter(function (k) { return k.id !== haric; }).map(function (k) { return { k: k, p: K.ilerleme(k) }; })
      .filter(function (x) { return x.p.say > 0 && x.p.say < x.p.toplam; })
      .sort(function (a, b) { return b.p.oran - a.p.oran; });
    if (!y.length) return null;
    var x = y[0], kalan = Math.round((1 - x.p.oran) * 100);
    return 'Elindeki “' + x.k.ad + '” kaynağında henüz yüzde ' + kalan + ' duruyor; önce onu bitirmek ister misin? Karar senin.';
  }
  function pencere(k) {
    var yeni = !k, bugun = T.bugun();
    k = k || { ad: '', ders: '', birim: 'test', toplam: 40, elle: 0 };
    var ad = ui.girdi({ deger: k.ad || '', en: 60, yer: 'Örnek: TYT Matematik soru bankası', autocomplete: 'off', 'aria-label': 'Kaynağın adı' });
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
    var eylemler = [{ ad: 'Vazgeç', tur: 'ikinci' }];
    if (!yeni) eylemler.push({ ad: 'Sil', tur: 'sade', tikla: function () {
      var yedek = kopya(k);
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
      var eskiAd = yeni ? null : k.ad;
      /* Ad değişince ÖNCE eski ada yazılmış test kayıtları yeni adı alır (ilerleme kaybolmasın, biten kaynak yeniden bitmesin), sonra kitap güncellenir. */
      var once = (eskiAd && norm(eskiAd) !== norm(a)) ? V.degistir('testler', function (L) { L.forEach(function (t) { if (t && norm(t.kaynak) === norm(eskiAd)) t.kaynak = a; }); }, []) : Promise.resolve();
      return once.then(function () {
        return V.degistir('kitaplar', function (L) {
          if (yeni) { v.id = V.kimlik(); v.eklendi = bugun; v.bitti = null; L.push(v); return; }
          L.forEach(function (x) { if (x && x.id === k.id) { Object.keys(v).forEach(function (f) { x[f] = v[f]; }); if (x.bitti && K.ilerleme(x).say < x.toplam) x.bitti = null; } });
        }, []);
      }).then(function () { return K.denetle(true); }).then(function () { ui.bildir(yeni ? 'Kaynak eklendi.' : 'Kaynak güncellendi.'); yenile(); });
    } });
    ui.pencere({
      baslik: yeni ? 'Kaynak ekle' : 'Kaynağı düzelt', genis: true,
      icerik: [not ? ui.bilgi(not) : null, ui.alan('Kaynağın adı', ad, { ipucu: 'Test kaydı girerken “Kaynak” alanına aynı adı yazarsan ya da buradan seçersen ilerleme kendiliğinden dolar.' }),
        ui.alan('Ders (isteğe bağlı)', ders), ui.alan('İlerleme neyle sayılır', birim), ui.alan('Toplam', toplam), elleAlan, hata],
      eylemler: eylemler
    });
  }
  K.ekle = function () { pencere(null); };

  /* ════════ ekran ════════ */
  function oge(k) {
    var p = K.ilerleme(k), alt = [];
    if (dersAd(k.ders)) alt.push(dersAd(k.ders));
    if (p.birim === 'test' && p.elle) alt.push(p.testSay + ' kayıtlı test + ' + p.elle + ' önceki');
    if (k.bitti) alt.push('bitti · ' + T.trTarih(k.bitti));
    return el('div', { class: 'kk-oge' },
      ui.satir({ simge: 'kitap', baslik: k.ad, alt: alt.join(' · ') || null, sag: p.say + '/' + p.toplam, etiket: k.ad + ': ' + p.say + '/' + p.toplam + ' ' + birimAd(k) + (k.bitti ? ', bitti' : '') + '. Düzelt', tikla: function () { pencere(k); } }),
      ui.cubuk(p.oran, { etiket: k.ad + ' ilerlemesi: ' + p.say + '/' + p.toplam }));
  }
  function resmiKart() {
    return el('div', { class: 'yigin genis' }, ui.kutu('resmi', 'Ücretsiz resmî kaynaklar',
      el('div', { class: 'liste' }, RESMI.map(function (r) {
        return el('a', { class: 'satir kk-baglanti', href: r.adres, target: '_blank', rel: 'noopener noreferrer' },
          el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, r.ad), el('span', { class: 'satir-alt' }, r.not)), ui.simge('baglanti', { boyut: 20 }));
      })), { neden: 'Bağlantılar resmî sitelere gider; masa soru metnini kopyalamaz ve bu sitelerden bir şey almaz.', nedenAd: 'Bağlantılar nereye gider?' }),
      ui.kutu('ipucu', 'Önce kütüphaneye bak', 'Okulunun ve ilçe halk kütüphanesinin raflarında çoğu soru bankası bulunur.', { neden: 'Masa kitap alım-satımı ya da takas yapmaz; yalnız elindeki kitabın ilerlemesini tutar.' }));
  }
  function ciz(kap) {
    K.denetle(false);
    var L = liste(), acik = L.filter(function (k) { return !k.bitti; }), bitmis = L.filter(function (k) { return k.bitti; });
    var ust = el('section', { class: 'kart', 'aria-label': 'Kaynak kitaplarım' }, ui.baslik('kitap', 'Kaynak kitaplarım'),
      ui.neden('Çalıştığın kitabı ekle; ilerlemen kendiliğinden dolsun.', 'Test kaydı girerken kaynağı seçersen “34/80 test” gibi sayaç kendi ilerler. Liste yalnız bu cihazda durur.', { ad: 'Nasıl dolar?' }));
    if (!L.length) ust.appendChild(ui.davet({ simge: 'kitap', metin: 'Henüz kaynak yok. Örnek: “TYT Matematik soru bankası, 80 test”.', eylem: { ad: 'Kaynak ekle', simge: 'arti', tur: 'ana', tikla: K.ekle } }));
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
