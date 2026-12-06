/* Kahyon Çalışma Masası · "Güçlü yanlarım" ekranı (css/ekran-guclu.css ile birlikte).
   1) Güçlü yanlar: öğrencinin KENDİ kayıtlarından, kanıtlı ve hep olumlu cümleler. Yeterli veri yoksa söylenmez.
      Zayıf yan başlığı, sıralama, yüzdelik ve başkasıyla karşılaştırma yoktur. Notlar hiçbir zaman girmez.
   2) Kendini tanı: isteğe bağlı ilgi envanteri (js/ogrenci/ilgi.js). Puan değil; en çok ilgi duyulan 2–3 alan.
   3) Paylaşım: 18 yaşından küçük öğrencide bu bölümler her paylaşımda yer alır (velinin ve öğretmenin yönlendirebilmesi için);
      yaş belirtilmemişse ya da 18 ve üstüyse varsayılan dahildir, Paylaş ekranında çıkarılabilir. Sunucu yok: paylaşım öğrencinin bağlantısıyla gider.
   CM.guclu.hesapla(simdi?) → [[kod, parametreler…]] (CM.paylasim.gyYaz ile metne çevrilir); CM.guclu.bugunKart() → Bugün ekranı için küçük kart | null. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;

  var KENAR = /^\d{4}-\d{2}-\d{2}$/;
  function kes(x, n) { x = String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1).trim() + '…' : x; }
  function sayi(x) { x = Number(x); return isFinite(x) ? x : 0; }

  /* ---------- 1. güçlü yanlar ---------- */
  function hesapla(simdi) {
    var bugun = T.iso(simdi instanceof Date ? simdi : new Date());
    var gunler = V.al('gunler', {}) || {}, testler = V.al('testler', []) || [], profil = V.al('profil', {}) || {};
    var haller = V.al('haller', {}) || {}, destek = V.al('destek', {}) || {}, din = V.al('dinlenme', {}) || {}, konular = V.al('konular', {}) || {};
    var hbBu = T.haftaBasi(bugun), cikti = [], dersler = [];
    try { dersler = S && S.dersler ? S.dersler() : []; } catch (e) { dersler = []; }
    function dersAd(kod) { var a = null; try { a = S && S.dersAd ? S.dersAd(kod) : null; } catch (e) { a = null; } return a ? kes(a, 40) : null; }
    function haftaOnce(iso) { return Math.round(T.gunFark(hbBu, T.haftaBasi(iso)) / 7); }
    function gunOnce(iso) { return T.gunFark(bugun, iso); }

    // gün gün çalışma + ders-hafta etkinliği
    var calisanGun = [0, 0, 0, 0, 0, 0, 0, 0], dersHafta = {}, son14 = 0, son14Hedef = 0, zorGun = 0;
    var hedef = sayi(profil.gunlukHedefDk) >= 15 ? sayi(profil.gunlukHedefDk) : 0;
    var hafif = Array.isArray(destek.hafifGunler) ? destek.hafifGunler : [];
    function dersIsle(kod, iso) {
      if (kod == null) return;
      var w = haftaOnce(iso); if (w < 0 || w > 7) return;
      (dersHafta[kod] = dersHafta[kod] || {})[w] = true;
    }
    Object.keys(gunler).forEach(function (iso) {
      var g = gunler[iso];
      if (!KENAR.test(iso) || iso > bugun || !g) return;
      var o = Array.isArray(g.oturumlar) ? g.oturumlar : [], dk = sayi(g.dk);
      if (!(dk > 0)) o.forEach(function (x) { if (x) dk += sayi(x.dk); });
      if (!(dk > 0)) return;
      var w = haftaOnce(iso), f = gunOnce(iso);
      if (w >= 0 && w <= 7) calisanGun[w]++;
      if (f >= 0 && f < 14) { son14++; if (hedef && dk >= hedef) son14Hedef++; }
      if (f >= 0 && f < 60 && ((haller[iso] && sayi(haller[iso].h) >= 1 && sayi(haller[iso].h) <= 2) || hafif.indexOf(iso) >= 0)) zorGun++;
      o.forEach(function (x) { if (x && sayi(x.dk) > 0) dersIsle(x.ders, iso); });
    });
    var soru30 = 0;
    testler.forEach(function (t) {
      var iso = t ? String(t.tarih || '').slice(0, 10) : '';
      if (!KENAR.test(iso) || iso > bugun) return;
      dersIsle(t.ders, iso);
      if (gunOnce(iso) < 30) soru30 += Math.max(0, sayi(t.d)) + Math.max(0, sayi(t.y)) + Math.max(0, sayi(t.b));
    });

    // istikrarlı ders: son 8 haftanın en az 4'ünde
    var en = null;
    dersler.forEach(function (d) {
      var h = dersHafta[d.kod]; if (!h) return;
      var n = Object.keys(h).length;
      if (n >= 4 && (!en || n > en.n) && dersAd(d.kod)) en = { ad: dersAd(d.kod), n: n };
    });
    if (en) cikti.push(['ist', en.ad, en.n, 8]);

    // düzenli çalışma: üst üste en az 2 hafta, haftada en az 3 gün
    var bas = calisanGun[0] >= 3 ? 0 : 1, seri = 0;
    while (bas + seri < 8 && calisanGun[bas + seri] >= 3) seri++;
    if (seri >= 2) cikti.push(['duz', seri]);

    // en hızlı ilerlenen ders: son 14 günde çalışıldı işaretlenen konu
    var hiz = null;
    dersler.forEach(function (d) {
      var agac = null; try { agac = S.konuAgaci(d.kod); } catch (e) { agac = null; }
      var n = 0;
      ((agac && agac.uniteler) || []).forEach(function (u) {
        (u.konular || []).forEach(function (k) {
          var kayit = konular[k.id];
          if (kayit && sayi(kayit.d) >= 1 && KENAR.test(String(kayit.son || '').slice(0, 10))) { var f = gunOnce(String(kayit.son).slice(0, 10)); if (f >= 0 && f <= 14) n++; }
        });
      });
      if (n >= 3 && (!hiz || n > hiz.n) && dersAd(d.kod)) hiz = { ad: dersAd(d.kod), n: Math.min(n, 999) };
    });
    if (hiz) cikti.push(['hiz', hiz.ad, hiz.n]);

    // tekrarı aksatmama
    var tekrar = 0;
    Object.keys(konular).forEach(function (id) { if (konular[id] && sayi(konular[id].b) >= 2) tekrar++; });
    if (tekrar >= 3) cikti.push(['tek', Math.min(tekrar, 999)]);

    // zor günlerde çalışma
    if (zorGun >= 2) cikti.push(['zor', Math.min(zorGun, 60)]);

    // denemelerde yükselen ders (en az 3 denemede yer alan, ilk ve son net karşılaştırması yalnız kendi içinde)
    try {
      var prog = profil.program ? S.program(profil.program) : null, goturur = prog && typeof prog.yanlisGoturur === 'number' ? prog.yanlisGoturur : null;
      if (goturur !== null) {
        var seriler = {};
        denemeler().forEach(function (x) {
          Object.keys(x.sonuc).forEach(function (kod) {
            var r = x.sonuc[kod] || {}, d = sayi(r.d), y = sayi(r.y);
            (seriler[kod] = seriler[kod] || []).push(Math.round((d - (goturur > 0 ? y / goturur : 0)) * 100) / 100);
          });
        });
        var yuk = null;
        Object.keys(seriler).forEach(function (kod) {
          var L = seriler[kod].slice(-4);
          if (L.length < 3) return;
          var ilk = L[0], son = L[L.length - 1], onceki = L[L.length - 2];
          if (son - ilk >= 1 && son >= onceki && dersAd(kod) && (!yuk || son - ilk > yuk.f)) yuk = { ad: dersAd(kod), a: ilk, b: son, k: L.length, f: son - ilk };
        });
        if (yuk) cikti.push(['den', yuk.ad, yuk.a, yuk.b, yuk.k]);
      }
    } catch (e) { /* sınav verisi yok: bu cümle söylenmez */ }

    // dinlenmeyle denge
    var dinGun = Array.isArray(din.haftaGunleri) ? din.haftaGunleri.filter(function (x) { return typeof x === 'number'; }).length : 0;
    if (dinGun >= 1 && son14 >= 6) cikti.push(['din', dinGun, son14]);

    // hedefe ulaşma, soru çözme
    if (hedef && son14Hedef >= 5) cikti.push(['hdf', son14Hedef]);
    if (soru30 >= 100) cikti.push(['soru', Math.min(Math.round(soru30), 99999)]);
    return cikti.slice(0, 6);
  }
  function denemeler() {
    return (V.al('denemeler', []) || []).filter(function (x) { return x && KENAR.test(String(x.tarih || '').slice(0, 10)) && x.sonuc && typeof x.sonuc === 'object'; })
      .sort(function (a, b) { return String(a.tarih) < String(b.tarih) ? -1 : 1; });
  }

  /* ---------- yaş kuralı ---------- */
  function kilit() { return CM.paylasim && CM.paylasim.kilitli ? CM.paylasim.kilitli(V.al('profil', {}) || {}) : false; }
  /* Başlatmadan önce ve sonuç ekranında gösterilen açık bilgilendirme. */
  function seffaflik() {
    return kilit()
      ? 'Bu sonuçlar velinle ve öğretmeninle paylaşacağın özete girer. Velin ve öğretmenin seni doğru yönlendirebilsin diye bu bölüm her paylaşımda yer alır.'
      : 'Bu sonuçlar velinle ve öğretmeninle paylaşacağın özete girer; istersen Paylaş ekranında çıkarabilirsin.';
  }
  var TEST_DEGIL = 'Bu bir test değil, kendini tanıma aracıdır. Doğru ya da yanlış cevap yoktur.';
  function rehber() {
    var p = V.al('profil', {}) || {}, genc = p.on8Alti === true || (p.on8Alti !== false && (p.program === 'lgs' || p.program === 'yks' || p.program === 'msu'));
    return genc ? 'Kesin yönlendirme için okulunun rehber öğretmeniyle konuş.' : 'Kesin yönlendirme için bir kariyer danışmanıyla konuşabilirsin.';
  }

  /* ---------- ekran ---------- */
  var durum = { mod: 'ana', adim: 0, cev: [] };
  var odak = false;
  function yenile() { odak = true; CM.ekran.yenile(); window.scrollTo(0, 0); }

  function gucluKart() {
    var L = hesapla(), k = el('section', { class: 'kart gu-kart' }, el('h2', { class: 'kart-baslik' }, 'Kayıtlarından çıkan güçlü yanların'));
    var cumleler = L.map(function (x) { return CM.paylasim.gyYaz(x, true); }).filter(Boolean);
    if (!cumleler.length) {
      k.appendChild(el('p', 'Birkaç hafta çalışıp kayıtlarını girdikten sonra burada güçlü yanlarını göreceksin.'));
      k.appendChild(el('p', { class: 'ikincil' }, 'Güçlü yanların yalnız senin kayıtlarından çıkar: çalışma süren, testlerin, denemelerin ve tekrarların. Kayıt girdikçe burada belirir.'));
      if (CM.ekran.var('bugun')) k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Bugün ekranına git', { tur: 'ikinci', tikla: function () { CM.ekran.git('bugun'); } })));
      return k;
    }
    k.appendChild(el('ul', { class: 'gy-liste' }, cumleler.map(function (x) { return el('li', el('b', x.c), el('span', { class: 'ikincil' }, 'Kanıt: ' + x.k)); })));
    k.appendChild(el('p', { class: 'ikincil' }, 'Bu cümleler yalnız senin kayıtlarından çıkar; başkasıyla kıyaslanmaz. Notların hiçbir zaman buraya ya da paylaştığın özete girmez.'));
    return k;
  }

  function alanSatiri(a) {
    var tanim = CM.paylasim.ILGI.filter(function (x) { return x.kod === a; })[0];
    return tanim ? el('li', el('b', tanim.ad), el('span', { class: 'ikincil' }, tanim.s)) : null;
  }

  function tanKart() {
    var r = CM.ilgi.sonuc(), k = el('section', { class: 'kart gu-kart' }, el('h2', { class: 'kart-baslik' }, 'Kendini tanı'));
    if (!r) {
      k.appendChild(el('p', '30 kısa maddeyle hangi işlerden hoşlandığına bakarsın. Yaklaşık 5 dakika sürer; istediğin zaman yeniden yaparsın.'));
      k.appendChild(ui.bilgi(TEST_DEGIL + ' ' + rehber()));
      k.appendChild(ui.bilgi(seffaflik(), 'uyari'));
      k.appendChild(el('div', { class: 'dugmeler' },
        ui.dugme('Başla', { tur: 'ana', simge: 'lamba', tikla: function () { durum = { mod: 'envanter', adim: 0, cev: [] }; yenile(); } })));
      k.appendChild(kaynakAkordeon());
      return k;
    }
    var tarih = KENAR.test(String(r.t || '')) ? ' · ' + T.trTarih(r.t, { yil: true }) : '';
    k.appendChild(el('p', { class: 'ikincil' }, 'Son yaptığın' + tarih + '. Bir puan ya da tanı değildir; ilgi zamanla değişebilir.'));
    if (!r.a.length) {
      k.appendChild(el('p', 'Bu sefer belirgin bir ilgi çıkmadı. Bu da olur: “Emin değilim” dediğin madde çok olabilir. Birkaç hafta sonra yeniden deneyebilirsin.'));
    } else {
      k.appendChild(el('p', 'En çok ilgi duyduğun alanlar:'));
      k.appendChild(el('ul', { class: 'gy-liste' }, r.a.map(alanSatiri).filter(Boolean)));
      var y = CM.ilgi.yonlendirme((V.al('profil', {}) || {}).program, r.a);
      if (y) {
        var ic = [el('ul', { class: 'gy-liste' }, y.satirlar.map(function (s) { return el('li', el('b', s.alan), el('span', { class: 'ikincil' }, s.metin)); })), el('p', y.not)];
        if (y.baglanti) {
          if (y.baglanti.adres) ic.push(el('p', el('a', { href: y.baglanti.adres, target: '_blank', rel: 'noopener noreferrer' }, y.baglanti.ad + ' (yeni sekmede açılır)')));
          else if (y.baglanti.ekran && CM.ekran.var(y.baglanti.ekran)) ic.push(el('div', { class: 'dugmeler' }, ui.dugme(y.baglanti.ad, { tur: 'ikinci', tikla: function () { CM.ekran.git(y.baglanti.ekran); } })));
        }
        k.appendChild(ui.akordeon(y.baslik, el('div', { class: 'yigin sik' }, ic)));
      }
    }
    k.appendChild(ui.bilgi(TEST_DEGIL + ' ' + rehber()));
    k.appendChild(ui.bilgi(seffaflik(), 'uyari'));
    k.appendChild(el('div', { class: 'dugmeler' },
      ui.dugme('Yeniden yap', { tur: 'ikinci', simge: 'tekrar', tikla: function () { durum = { mod: 'envanter', adim: 0, cev: [] }; yenile(); } }),
      ui.dugme('Sonucu sil', { tur: 'sade', simge: 'cop', tikla: function () {
        ui.onayla({ baslik: 'Sonuç silinsin mi?', metin: 'İlgi alanı sonucun bu cihazdan silinir. Daha önce gönderdiğin bağlantılar geri alınmaz.', evet: 'Sil', hayir: 'Vazgeç', tehlike: true }).then(function (evet) {
          if (evet) CM.ilgi.sil().then(function () { CM.ekran.yenile(); ui.bildir('İlgi alanı sonucun silindi.'); });
        });
      } })));
    k.appendChild(kaynakAkordeon());
    return k;
  }
  function kaynakAkordeon() {
    return ui.akordeon('Bu araç nereden geliyor?', [
      el('p', 'Altı ilgi alanı yaklaşımı (RIASEC), ABD Çalışma Bakanlığı’nın kamuya açık O*NET Mini Interest Profiler’ından esinlenir. Maddeler bu uygulama için sade Türkçeyle yeniden yazılmıştır; resmî bir ölçek ya da çeviri değildir.'),
      el('p', { class: 'ikincil' }, 'Sonuç bu cihazda durur. İnternet gerekmez, hiçbir yere gönderilmez; yalnız sen bir özet bağlantısı hazırlarsan o özete girer.')
    ]);
  }

  function paylasKart() {
    var k = el('section', { class: 'kart gu-kart' }, el('h2', { class: 'kart-baslik' }, 'Kimler görür?'));
    k.appendChild(el('p', kilit()
      ? 'Velin ve öğretmenin seni doğru yönlendirebilsin diye güçlü yanların ve ilgi alanların, onlarla paylaştığın her özette yer alır. Okul rehber öğretmenine de “Öğretmenime” bağlantısıyla gönderebilirsin.'
      : 'İstersen velinle, öğretmeninle ya da okul rehber öğretmeninle paylaşabilirsin. Paylaş ekranında bu bölümleri açık ya da kapalı bırakırsın; varsayılan olarak açıktır.'));
    k.appendChild(el('p', { class: 'ikincil' }, 'Özet, senin hazırladığın bağlantıyla gider; sunucuya gitmez. Sen göndermedikçe kimse görmez. Notların hiçbir zaman gitmez.'));
    k.appendChild(el('div', { class: 'dugmeler' },
      ui.dugme('Velime paylaş', { tur: 'ikinci', simge: 'paylas', tikla: function () { CM.ekran.git('paylas', 'veli'); } }),
      ui.dugme('Öğretmenime paylaş', { tur: 'ikinci', simge: 'paylas', tikla: function () { CM.ekran.git('paylas', 'ogretmen'); } })));
    return k;
  }

  /* ---------- envanter adımları ---------- */
  function baslikOdak(h) { if (odak) { odak = false; setTimeout(function () { try { h.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }, 0); } }
  function envanter(kap) {
    var M = CM.ilgi.MADDELER, n = M.length, i = Math.min(durum.adim, n - 1), m = M[i];
    var h = el('h2', { class: 'kart-baslik', tabindex: '-1' }, 'Madde ' + (i + 1) + ' / ' + n);
    baslikOdak(h);
    var k = el('section', { class: 'kart gu-kart gu-soru', 'aria-label': 'Kendini tanı' },
      ui.etiket('Kendini tanı · bir test değil', 'sakin'), h,
      ui.cubuk((i + 1) / n, { etiket: 'İlerleme: ' + (i + 1) + ' / ' + n }),
      el('p', { class: 'gu-soru-ust' }, 'Şunu yapmak hoşuna gider mi?'),
      el('p', { class: 'gu-soru-metin' }, m.metin));
    var secimler = el('div', { class: 'gu-secenekler', role: 'group', 'aria-label': 'Cevabın' });
    CM.ilgi.CEVAP.forEach(function (c) {
      var b = ui.dugme(c.ad, { tur: durum.cev[i] === c.d ? 'ana' : 'ikinci', tikla: function () { cevapla(c.d); } });
      secimler.appendChild(b);
    });
    k.appendChild(secimler);
    k.appendChild(el('div', { class: 'dugmeler' },
      i > 0 ? ui.dugme('Geri', { tur: 'sade', simge: 'oksol', tikla: function () { durum.adim = i - 1; yenile(); } }) : null,
      ui.dugme('Bırak', { tur: 'sade', tikla: function () { durum = { mod: 'ana', adim: 0, cev: [] }; yenile(); } })));
    k.appendChild(el('p', { class: 'ikincil' }, 'Doğru ya da yanlış cevap yok. Cevapların bu cihazda kalır.'));
    kap.appendChild(k);
  }
  function cevapla(d) {
    var M = CM.ilgi.MADDELER;
    durum.cev[durum.adim] = d;
    if (durum.adim < M.length - 1) { durum.adim++; yenile(); return; }
    var cev = durum.cev.slice(0, M.length).map(function (x) { return x === 2 || x === 1 ? x : 0; });
    CM.ilgi.kaydet(cev, T.bugun()).then(function () {
      durum = { mod: 'ana', adim: 0, cev: [] };
      yenile();
      ui.bildir('Sonucun hazır. Aşağıda “Kendini tanı” bölümünde.');
    });
  }

  function ciz(kap) {
    if (durum.mod === 'envanter') { envanter(kap); return; }
    kap.appendChild(el('p', { class: 'gu-giris' }, 'Burada kendi güçlü yanlarını görürsün. Hiçbir şey başkasıyla kıyaslanmaz.'));
    var sol = el('div', { class: 'yigin genis' }), sag = el('div', { class: 'yigin genis' });
    sol.appendChild(gucluKart());
    sag.appendChild(tanKart());
    sag.appendChild(paylasKart());
    kap.appendChild(el('div', { class: 'izgara iki' }, sol, sag));
  }

  /* Bugün ekranı için küçük, sakin kart: yalnız güçlü yan varsa. */
  function bugunKart() {
    var L = hesapla(), x = L.length ? CM.paylasim.gyYaz(L[0], true) : null;
    if (!x || !CM.ekran.var('guclu')) return null;
    return el('section', { class: 'kart b-guclu', 'aria-label': 'Güçlü yanın' },
      el('h2', { class: 'kart-baslik' }, 'Güçlü yanın'),
      el('p', el('b', x.c)), el('p', { class: 'ikincil' }, 'Kanıt: ' + x.k),
      el('div', { class: 'dugmeler' }, ui.dugme('Hepsini gör', { tur: 'sade', tikla: function () { CM.ekran.git('guclu'); } })));
  }

  CM.olay.dinle('ekran', function (kod) { if (kod !== 'guclu') durum = { mod: 'ana', adim: 0, cev: [] }; });
  CM.guclu = { hesapla: hesapla, bugunKart: bugunKart, kilit: kilit };
  CM.ekran.kaydet({ kod: 'guclu', ad: 'Güçlü yanlarım', kisaAd: 'Güçlü yanlar', simge: 'rozet', sira: 112, grup: 'daha', ciz: ciz });
})();
