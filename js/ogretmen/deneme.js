/* Masadayım · öğretmen masası · "Derste denediğim" (#/denedigim, 24.12). Öğretmen kendi dersinde deneyeceği TEK küçük şeyi seçer, iki hafta dener, kararı kendisi yazar.
   Denemenin kaydı ve kuralları ogretmen.js'tedir (ogr_ek['.ayar'].denemeler; sınıf ekranındaki kart aynı kaydı gösterir): bu dosya onları B.dnm üzerinden kullanır.
   Burada eklenen: denemenin yanında kısa gerekçe ("Neden?" → Okumalar) ve isteğe bağlı elle sayım (ogr_ek['.ayar'].sayim: {id, g, soru, bekleme}).
   Sayım yalnız öğretmenin kendisi içindir: ortalama, hedef, karşılaştırma ve puan YOKTUR. Yazdırma ve dışa aktarma da yoktur (performans belgesi olmasın).
   CM.ogrDeneme(B) → { ekran(kap), bugunKart() → öğe | null, haftamEk() → [satır], okumadan(okuma) } */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {}, ui = CM.ui, KY = CM.ogrKayit;
  if (!ui || !KY || CM.ogrDeneme) return;
  var el = ui.el, T = ui.tarih, V = CM.veri;
  var NEDEN = { iki: 'O1', bekle: 'O3', cikis: 'O4', konu: 'O2' }, OKUMA_KOD = { O1: 'iki', O3: 'bekle', O4: 'cikis' };
  function ikincil(m) { return el('span', { class: 'ikincil' }, m); }

  CM.ogrDeneme = function (B) {
    var X = B.dnm, hal = { yaz: false, taslak: '', not: '' }, sayimSon = null;      // geçici hâl (kayıt değil)
    function sayimlar() { return KY.temizListe('sayim', B.al('sayim', [])).sort(function (a, b) { return a.g < b.g ? 1 : a.g > b.g ? -1 : 0; }); }
    function ciz(odak) { B.ciz(odak || '[data-dnm-odak]'); }
    function yazdi(soz, ileti) { return soz.then(function (t) { if (t === false) { ui.bildir('Seçiminiz kaydedilemedi. Sayfayı yenileyip yeniden deneyin.', { tur: 'uyari', sure: 0 }); return false; } ciz(); if (ileti) ui.bildir(ileti); return true; }); }
    function basla(alan) { hal.yaz = false; hal.taslak = ''; return yazdi(X.baslat(alan), 'Denemeniz başladı. İki hafta sonra kararınızı burada yazarsınız.'); }
    function nedenDugme(kod) {
      return CM.okuma && NEDEN[kod] ? ui.dugme('Neden?', { tur: 'sade', simge: 'lamba', etiket: 'Neden? Kısa gerekçesini okuyun', tikla: function () { B.git('okumalar', NEDEN[kod]); } }) : null;
    }

    /* ---------- elle sayım ---------- */
    function sayimKart(acik) {
      var L = sayimlar(), bugunku = L.filter(function (x) { return x.g === T.bugun(); })[0] || null;
      var s = ui.sayiAlani({ deger: bugunku ? bugunku.soru : 0, min: 0, max: 200, etiket: 'Sorduğunuz soru', degisti: function (v) { if (b.al() > v) b.koy(v); } });
      var b = ui.sayiAlani({ deger: bugunku ? bugunku.bekleme : 0, min: 0, max: 200, etiket: 'Beklediğiniz soru' });
      var uyari = el('p', { class: 'uyari-satir', role: 'alert' });
      var k = el('div', { class: 'yigin' },
        el('p', 'Tek bir dersi sayın; hepsini saymanız gerekmez. Yalnız siz görürsünüz.'),
        el('div', { class: 'prg-saatler dnm-sayac' }, ui.alan('Bugün bir derste kaç soru sordunuz?', s), ui.alan('Kaçında beklediniz?', b)), uyari,
        el('div', { class: 'dugmeler' }, ui.dugme(bugunku ? 'Bugünkü sayımı güncelle' : 'Sayımı kaydet', { tur: 'ikinci', tikla: function () {
          var so = +s.al() || 0, be = +b.al() || 0;
          if (so < 1) { uyari.textContent = 'Önce kaç soru sorduğunuzu yazın.'; return; }
          if (be > so) { uyari.textContent = 'Beklediğiniz soru sayısı, sorduğunuzdan çok olamaz.'; return; }
          if (!bugunku && L.length >= KY.EN.sayim) { uyari.textContent = 'Sayım listesinde yer kalmadı; eskilerden birkaçını silin.'; return; }
          sayimSon = T.bugun();
          B.kaydet(function (a) {
            if (!Array.isArray(a.sayim)) a.sayim = [];
            var x = a.sayim.filter(function (y) { return y && y.g === T.bugun(); })[0];
            if (x) { x.soru = so; x.bekleme = be; } else a.sayim.push({ id: V.kimlik(), g: T.bugun(), soru: so, bekleme: be });
          }, 'Sayımınız kaydedildi.');
        } })),
        L.length ? el('ul', { class: 'liste' }, L.slice(0, 10).map(function (x) {
          return el('li', { class: 'ogr-satir' }, el('span', { class: 'ogr-satir-ad' }, T.trTarih(x.g, { gun: true }), el('span', { class: 'ikincil ogr-blok' }, x.soru + '\u00a0soru sordunuz, ' + x.bekleme + ' tanesinde beklediniz.')),
            ui.dugme('Sil', { tur: 'sade', etiket: T.trTarih(x.g) + ' sayımını sil', tikla: function () {
              B.kaydet(function (a) { a.sayim = (a.sayim || []).filter(function (y) { return !y || y.id !== x.id; }); }, 'Sayım silindi.', function (a) { if (!Array.isArray(a.sayim)) a.sayim = []; a.sayim.push(x); });
            } }));
        })) : null,
        L.length > 10 ? ikincil('Son 10 sayım görünüyor; toplam ' + L.length + '.') : null);
      if (acik) return el('section', { class: 'kart' }, ui.baslik('kalem', 'Elle sayım (isteğe bağlı)'), k);
      var ak = ui.akordeon('Elle sayım (isteğe bağlı)', k, { acik: sayimSon === T.bugun() }); ak.setAttribute('data-kendi', '');
      return ak;
    }

    /* ---------- süren deneme ---------- */
    function haftaDugmeleri(acik) {
      var bu = T.haftaBasi(), isaret = acik.haftalar.filter(function (h) { return h.hb === bu; })[0] || null, a = X.anahtar(acik);
      function d(ad, v) { var b = ui.dugme(ad, { tur: 'ikinci', tikla: function () { yazdi(X.hafta(a, bu, v)); } }); b.setAttribute('aria-pressed', isaret && isaret.d === v ? 'true' : 'false'); return b; }
      return el('div', { class: 'dugmeler ogr-dnm-hafta' }, d('Denedim', 1), d('Fırsat olmadı', 0));
    }
    function suren(acik) {
      var gun = T.gunFark(T.bugun(), acik.bas), a = X.anahtar(acik), kalan = X.GUN - gun;
      var k = el('section', { class: 'kart vurgu dnm-suren' }, ui.baslik('hedef', 'Süren denemem'),
        el('p', { class: 'ogr-dnm-secili', 'data-dnm-odak': '', tabindex: '-1' }, X.tirnakli(acik)),
        ikincil(T.trTarih(acik.bas) + ' günü seçtiniz. ' + (kalan > 1 ? 'İki haftanın dolmasına ' + kalan + '\u00a0gün var.' : kalan === 1 ? 'İki hafta yarın doluyor.' : 'İki hafta doldu.') + ' Yazdığınız sizde kalır; okula ya da öğrenciye gönderilmez.'));
      if (kalan <= 0) {
        var not = ui.girdi({ en: X.NOT_EN, deger: hal.not, autocomplete: 'off' });
        not.addEventListener('input', function () { hal.not = not.value; });
        var karar = function (kod, soz) { return function () { var n = not.value; hal.not = ''; yazdi(X.karar(a, kod, n), soz); }; };
        k.appendChild(el('h3', 'İki hafta oldu. Ne yapacaksınız?'));
        k.appendChild(ui.alan('İsterseniz bir cümle yazın', not, { ipucu: 'Yalnız siz görürsünüz. Öğrenci adı yazmayın.' }));
        k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Sürdürüyorum', { tur: 'ikinci', tikla: karar('surdur', 'İki hafta daha sürüyor.') }), ui.dugme('Değiştiriyorum', { tur: 'ikinci', tikla: karar('degistir', 'Kararınız yazıldı. Yeni bir deneme seçebilirsiniz.') }), ui.dugme('Bırakıyorum', { tur: 'ikinci', tikla: karar('birak', 'Kararınız yazıldı.') })));
      } else {
        k.appendChild(el('h3', 'Bu hafta denediniz mi?'));
        k.appendChild(haftaDugmeleri(acik));
      }
      k.appendChild(el('div', { class: 'dugmeler' }, acik.kod ? nedenDugme(acik.kod) : null,
        !acik.haftalar.length && kalan > 0 ? ui.dugme('Seçimi geri al', { tur: 'sade', tikla: function () { yazdi(X.geriAl(a), 'Seçiminiz geri alındı.'); } }) : null));
      return k;
    }

    /* ---------- yeni deneme ---------- */
    function secKart() {
      var z = B.ortakKonu(), k = el('section', { class: 'kart vurgu' }, ui.baslik('hedef', 'Bu ay derste tek bir şeyi değiştirmek ister misiniz?'),
        el('p', { 'data-dnm-odak': '', tabindex: '-1' }, 'İki hafta deneyin, kararı siz verin.'));
      var S = X.HAZIR.map(function (a) { return { alan: { kod: a[0] }, metin: a[1] }; }), ul;
      if (z) S.unshift({ alan: { kod: 'konu', konu: z.konu }, metin: X.metni({ kod: 'konu', konu: z.konu }), alt: z.paylasan + ' öğrencinin paylaştığına göre' });
      ul = el('ul', { class: 'dnm-secenekler' }, S.map(function (s) {
        return el('li', { class: 'dnm-secenek' }, el('p', s.metin, s.alt ? ikincil(' ' + s.alt) : null),
          el('div', { class: 'dugmeler' }, ui.dugme('Bunu deneyeceğim', { tur: 'ikinci', etiket: 'Bunu deneyeceğim: ' + s.metin, tikla: function () { basla(s.alan); } }), nedenDugme(s.alan.kod)));
      }));
      k.appendChild(ul);
      if (!hal.yaz) k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Kendim yazayım', { tur: 'sade', simge: 'kalem', tikla: function () { hal.yaz = true; ciz('.dnm-kendim input'); } })));
      else {
        var g = ui.girdi({ en: X.EN, deger: hal.taslak, yer: 'ör. Tahtada bir örnek çözdürmek', autocomplete: 'off' }), hata = el('p', { class: 'uyari-satir', role: 'alert' });
        g.addEventListener('input', function () { hal.taslak = g.value; });
        k.appendChild(el('div', { class: 'yigin sik dnm-kendim' }, ui.alan('Kendi denemeniz', g, { ipucu: 'Derste kendi yapacağınız şeyi yazın. Öğrenci adı yazmayın.' }), hata,
          el('div', { class: 'dugmeler' }, ui.dugme('Kaydet', { tur: 'ana', tikla: function () { var v = KY.kirp(g.value, X.EN); if (!v) { hata.textContent = 'Önce denemenizi yazın.'; g.focus(); return; } basla({ metin: v }); } }),
            ui.dugme('Vazgeç', { tur: 'sade', tikla: function () { hal.yaz = false; hal.taslak = ''; ciz(); } }))));
      }
      return k;
    }
    function oncekiler(L) {
      return el('section', { class: 'kart' }, ui.baslik('saat', 'Önceki denemelerim'),
        el('ul', { class: 'liste' }, L.slice().reverse().map(function (d) {
          return el('li', { class: 'dnm-onceki' }, el('b', X.tirnakli(d)), ikincil(T.trTarih(d.bas, { yil: true }) + ' · ' + (X.KARAR[d.karar] || 'Karar yazılmadı')), d.not ? el('p', 'Notunuz: ' + d.not) : null);
        })));
    }
    function ekran(kap) {
      var L = X.liste(), acik = X.acik(L);
      var eski = L.filter(function (d) { return d !== acik; });
      if (!acik && !eski.length) { kap.appendChild(secKart()); kap.appendChild(sayimKart(false)); return; }      // boş yan sütun ve boş "Önceki denemelerim" kutusu çizilmez
      kap.appendChild(el('div', { class: 'izgara iki dnm-izgara' },
        el('div', { class: 'yigin' }, acik ? suren(acik) : secKart()),
        el('div', { class: 'yigin' }, acik && acik.kod === 'bekle' ? sayimKart(true) : null, eski.length ? oncekiler(eski) : null, acik && acik.kod === 'bekle' ? null : sayimKart(false))));
    }

    /* Bugün: yalnız süren deneme varsa. İşaret bu hafta konmuşsa kart sessizleşir. */
    function bugunKart() {
      var acik = X.acik(X.liste()), bu = T.haftaBasi(), bitti;
      if (!acik) return null;
      bitti = T.gunFark(T.bugun(), acik.bas) >= X.GUN;
      var isaretli = acik.haftalar.some(function (h) { return h.hb === bu; });
      return el('section', { class: 'kart ob-deneme' }, ui.baslik('hedef', 'Derste denediğim'), el('p', X.tirnakli(acik)),
        bitti ? el('div', { class: 'dugmeler' }, ui.dugme('İki hafta oldu: kararımı yazayım', { tur: 'ana', tikla: function () { B.git('denedigim'); } }))
          : isaretli ? el('div', { class: 'dugmeler' }, el('span', { class: 'ikincil', 'data-dnm-odak': '', tabindex: '-1' }, 'Bu haftanın işaretini koydunuz.'), ui.dugme('Aç', { tur: 'sade', etiket: 'Derste denediğim bölümünü aç', tikla: function () { B.git('denedigim'); } }))
            : [el('p', { class: 'ikincil' }, 'Bu hafta denediniz mi?'), haftaDugmeleri(acik)]);
    }
    function haftamEk(hb) {
      var acik = X.acik(X.liste()), h;
      if (!acik || acik.bas > T.ekle(hb, 6)) return [];
      h = acik.haftalar.filter(function (x) { return x.hb === hb; })[0];
      return [{ ad: 'Derste denediğim', simge: 'hedef', git: ['denedigim'], satirlar: [X.metni(acik) + (h ? (h.d ? ' Bu hafta denediniz.' : ' Bu hafta fırsat olmadı.') : '')] }];
    }
    /* Okumalar'daki "Bunu derste deneyeceğim": süren deneme varsa önce o biter. */
    function okumadan(o) {
      var kod = OKUMA_KOD[o && o.kod], acik = X.acik(X.liste());
      if (acik) {
        ui.pencere({ baslik: 'Süren bir denemeniz var', icerik: [el('p', X.tirnakli(acik)), el('p', 'Aynı anda tek deneme açık durur; böylece neyin işe yaradığını siz görürsünüz. İki hafta dolunca ya da seçimi geri alınca yenisini seçebilirsiniz.')],
          eylemler: [{ ad: 'Kapat', tur: 'ikinci' }, { ad: 'Denememi aç', tur: 'ana', tikla: function () { B.sonra(function () { B.git('denedigim'); }); } }] });
        return;
      }
      if (kod) { X.baslat({ kod: kod }).then(function (t) { if (t === false) { ui.bildir('Seçiminiz kaydedilemedi. Sayfayı yenileyip yeniden deneyin.', { tur: 'uyari' }); return; } B.git('denedigim'); ui.bildir('Denemeniz başladı.'); }); return; }
      hal.yaz = true; hal.taslak = KY.kirp(o && o.baslik ? o.baslik : '', X.EN); B.git('denedigim'); B.odak('.dnm-kendim input');
    }
    return { ekran: ekran, bugunKart: bugunKart, haftamEk: haftamEk, okumadan: okumadan, sifirla: function () { hal = { yaz: false, taslak: '', not: '' }; sayimSon = null; } };
  };
})();
