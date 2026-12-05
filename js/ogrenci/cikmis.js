/* Kahyon Çalışma Masası · Çıkmış sorular ve alıştırma.
   (a) Aktif programın resmî bağlantıları (veri/sinavlar.json → kaynaklar). Soru metni barındırılmaz; yalnız resmî sayfaya yönlendirilir.
   (b) Kahyon alıştırma soruları (veri/sorular.json): {etiket, sorular:[{id, programlar[], ders, konu, soru, secenekler[], dogru, aciklama}]}.
       Seçenekler gösterimde karıştırılır; doğru şık nesnenin kendisiyle izlenir. Oturum yalnız bellekte tutulur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui || {}, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;   // ui yoksa (birim denemesi) yalnız saf işlevler yüklenir
  var takip = CM.takip = CM.takip || {};

  var HARF = ['A', 'B', 'C', 'D', 'E', 'F'];
  var veri = null, yukSoz = null, yukHata = false;
  var oturum = null;        // {program, sorular:[{k (kaynak soru), sec:[{metin, dogru}], yanit:null|sayı|'bos'}], i, bitti, eklendi}
  var seciliDers = '';      // başlangıçta ders süzgeci ('' = hepsi)

  function yukle() {
    if (yukSoz) return yukSoz;
    yukHata = false;
    yukSoz = fetch(CM.KOK + 'veri/sorular.json', { credentials: 'same-origin' }).then(function (y) {
      if (!y.ok) throw new Error('sorular.json okunamadı');
      return y.json();
    }).then(function (v) {
      if (!v || !Array.isArray(v.sorular)) throw new Error('sorular.json biçimi beklenen gibi değil');
      veri = v;
    }).catch(function () { veri = null; yukHata = true; yukSoz = null; });
    return yukSoz;
  }
  function gecerliSoru(s) {
    return s && s.id && typeof s.soru === 'string' && Array.isArray(s.secenekler) && s.secenekler.length >= 2 && s.secenekler.length <= HARF.length &&
      typeof s.dogru === 'number' && s.dogru >= 0 && s.dogru < s.secenekler.length && Array.isArray(s.programlar);
  }
  function uygunSorular(program) { return veri ? veri.sorular.filter(function (s) { return gecerliSoru(s) && s.programlar.indexOf(program) >= 0; }) : []; }
  function karistir(L) {
    var A = L.slice(), i, j, t;
    for (i = A.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = A[i]; A[i] = A[j]; A[j] = t; }
    return A;
  }
  /* Soruyu gösterime hazırlar: seçenek başındaki harf atılır, sıra karıştırılır, doğru şık işaretlenir. */
  function hazirla(s) {
    var harfli = s.secenekler.every(function (m, i) { var x = String(m); return x.charAt(0) === HARF[i] && /^[A-F]\s*[).:]?\s+\S/.test(x); });
    var sec = s.secenekler.map(function (m, i) { return { metin: harfli ? String(m).replace(/^[A-F]\s*[).:]?\s+/, '') : String(m), dogru: i === s.dogru }; });
    return { k: s, sec: karistir(sec), yanit: null };
  }
  takip.soruHazirla = hazirla;   // deneme sayfası için
  function basla(program, L) { oturum = { program: program, sorular: karistir(L).map(hazirla), i: 0, bitti: false, eklendi: false }; }
  function dogruYer(q) { for (var i = 0; i < q.sec.length; i++) if (q.sec[i].dogru) return i; return -1; }
  function sonuc() {
    var o = { d: 0, y: 0, b: 0, n: 0, dersler: {} };
    oturum.sorular.forEach(function (q) {
      if (q.yanit == null) return;
      var x = o.dersler[q.k.ders] || (o.dersler[q.k.ders] = { ad: q.k.ders, d: 0, y: 0, b: 0, konular: {} });
      var tur = q.yanit === 'bos' ? 'b' : q.sec[q.yanit] && q.sec[q.yanit].dogru ? 'd' : 'y';
      o[tur]++; x[tur]++; o.n++; if (q.k.konu) x.konular[q.k.konu] = 1;
    });
    return o;
  }

  /* ---------- (a) resmî bağlantılar ---------- */
  function alanAdi(adres) { try { var u = new URL(adres); return /^https?:$/.test(u.protocol) ? u.hostname.replace(/^www\./, '') : null; } catch (e) { return null; } }
  function baglantiKart(p) {
    var k = p.kaynaklar || {}, satirlar = [], gorulen = {};
    function ekle(ad, adres, yokMetin) {
      var alan = adres ? alanAdi(adres) : null;
      if (alan) {
        if (gorulen[adres]) return; gorulen[adres] = true;
        satirlar.push(el('a', { class: 'satir tk-dis', href: adres, target: '_blank', rel: 'noopener noreferrer', 'aria-label': ad + ' — ' + alan + ', dış bağlantı, yeni sekmede açılır' },
          el('span', { class: 'satir-simge' }, ui.simge('baglanti')),
          el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, ad), el('span', { class: 'satir-alt' }, alan + ' · dış bağlantı, yeni sekmede açılır')),
          ui.simge('oksag', { boyut: 20, sinif: 'satir-ok' })));
      } else if (yokMetin) {
        satirlar.push(el('div', { class: 'satir' }, el('span', { class: 'satir-simge tk-yok' }, ui.simge('bilgi')),
          el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, ad), el('span', { class: 'satir-alt' }, yokMetin))));
      }
    }
    ekle('Çıkmış sorular', k.cikmisSorular, 'Resmî sayfa adresi elimizde yok; yayımlanınca eklenecek.');
    ekle('Örnek sorular', k.ornekSorular, 'Bu sınav için resmî örnek soru sayfası yok; yayımlanırsa eklenecek.');
    ekle('Kılavuz ve başvuru bilgileri', k.kilavuz, 'Kılavuz adresi elimizde yok; açıklanınca eklenecek.');
    ekle('Kılavuz (PDF)', k.kilavuzPdf, null);
    ekle('Sınav takvimi', k.takvim, 'Takvim adresi elimizde yok; açıklanınca eklenecek.');
    (Array.isArray(k.ek) ? k.ek : []).forEach(function (x) { if (x && x.ad && x.adres) ekle(String(x.ad), x.adres, null); });
    return el('section', { class: 'kart', 'aria-label': 'Resmî kaynaklar' },
      el('h2', { class: 'kart-baslik' }, (p.kisaAd || p.ad) + ' · resmî kaynaklar'),
      el('p', { class: 'ikincil' }, 'Aşağıdaki bağlantılar seni Kahyon’un dışına, ' + (p.kurum || 'sınavı yapan kurum') + ' sayfalarına götürür.'),
      el('div', { class: 'liste' }, satirlar),
      ui.bilgi('Çıkmış sorular ÖSYM/MEB’e aittir; burada yalnız resmî sayfaya yönlendiririz.'));
  }

  /* ---------- (b) alıştırma ---------- */
  function dersEsle(ad) {
    var q = takip.norm(ad), D = S.dersler(), i;
    for (i = 0; i < D.length; i++) if (takip.norm(D[i].yalinAd || D[i].ad) === q) return D[i].kod;
    for (i = 0; i < D.length; i++) if (takip.norm(D[i].ad).indexOf(q) >= 0) return D[i].kod;
    return '';
  }
  function kayitPencere(kutu) {
    var r = sonuc(), adlar = Object.keys(r.dersler), secimler = {}, hata = el('p', { class: 'uyari-satir', role: 'alert' });
    var tarih = { value: T.bugun() };   // gece 00.00–04.00: kaydın günü sorulur
    var satirlar = adlar.map(function (ad) {
      var x = r.dersler[ad];
      secimler[ad] = takip.dersSecim({ secili: dersEsle(ad), bosAd: 'Bu dersi ekleme', etiket: ad + ' soruları hangi derse yazılsın' });
      return ui.alan(ad + ' · ' + (x.d + x.y + x.b) + ' soru (' + x.d + ' D · ' + x.y + ' Y · ' + x.b + ' B)', secimler[ad]);
    });
    ui.pencere({
      baslik: 'Test kaydı olarak ekle',
      icerik: [el('p', { class: 'ikincil' }, 'Her ders için bir test kaydı açılır. Soruların hangi dersine yazılacağını denetle.'), satirlar, (CM.bugun && CM.bugun.geceGunSec) ? CM.bugun.geceGunSec(tarih) : null, hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Ekle', tur: 'ana', tikla: function () {
        var secili = adlar.filter(function (ad) { return !!secimler[ad].value; });
        if (!secili.length) { hata.textContent = 'En az bir ders için hedef dersi seç.'; return false; }
        var is = Promise.resolve(), eklenen = [];
        secili.forEach(function (ad) {
          var x = r.dersler[ad];
          is = is.then(function () { return takip.testEkle({ tarih: tarih.value, ders: secimler[ad].value, konu: null, d: x.d, y: x.y, b: x.b, dk: null, kaynak: 'Kahyon alıştırma soruları' }); }).then(function (t) { eklenen.push(t.id); });
        });
        return is.then(function () {
          oturum.eklendi = true;
          ui.bildir(eklenen.length + ' test kaydı eklendi.', { geriAl: function () {
            var g = Promise.resolve();
            eklenen.forEach(function (id) { g = g.then(function () { return takip.testSil(id, { sessiz: true }); }); });
            g.then(function () { if (oturum) oturum.eklendi = false; CM.ekran.yenile(); });
          } });
          alistirmaCiz(kutu);
        });
      } }]
    });
  }
  function soruCiz(kutu, q, no, toplam) {
    var yanitli = q.yanit != null, dy = dogruYer(q), bid = 'tk-geri-' + V.kimlik();
    kutu.appendChild(el('div', { class: 'sira ara' }, el('span', { class: 'rakam' }, el('b', 'Soru ' + no + ' / ' + toplam)), ui.rozet((veri && veri.etiket) || 'Kahyon alıştırma sorusu', 'mavi')));
    kutu.appendChild(el('p', { class: 'ikincil' }, q.k.ders + (q.k.konu ? ' · ' + q.k.konu : '')));
    kutu.appendChild(el('p', { class: 'tk-soru', tabindex: '-1' }, q.k.soru));
    kutu.appendChild(el('div', { class: 'secenekler', role: 'group', 'aria-label': 'Seçenekler' }, q.sec.map(function (s, i) {
      var sinif = 'secenek tk-sik', durum = '';
      if (yanitli) { if (s.dogru) { sinif += ' dogru'; durum = ' (doğru yanıt)'; } else if (q.yanit === i) { sinif += ' yanlis'; durum = ' (senin yanıtın)'; } }
      return el('button', { type: 'button', class: sinif, 'aria-pressed': q.yanit === i ? 'true' : 'false', 'aria-disabled': yanitli ? 'true' : null,
        'aria-label': HARF[i] + ' şıkkı: ' + s.metin + durum,
        onclick: function () { if (q.yanit != null) return; q.yanit = i; alistirmaCiz(kutu, true); }
      }, el('span', { class: 'tk-harf', 'aria-hidden': 'true' }, HARF[i]), el('span', { class: 'secenek-govde' }, s.metin));
    })));
    if (!yanitli) {
      kutu.appendChild(el('div', { class: 'dugmeler' },
        ui.dugme('Boş geç', { tur: 'ikinci', tikla: function () { q.yanit = 'bos'; alistirmaCiz(kutu, true); } }),
        ui.dugme('Oturumu bitir', { tur: 'sade', tikla: function () { oturum.bitti = true; alistirmaCiz(kutu, true); } })));
      return;
    }
    var dogru = q.yanit !== 'bos' && q.sec[q.yanit].dogru;
    kutu.appendChild(el('div', { class: 'bilgi' + (dogru ? ' iyi' : ' uyari'), id: bid, role: 'status' }, ui.simge(dogru ? 'tik' : 'bilgi', { boyut: 20 }),
      el('div', el('b', dogru ? 'Doğru.' : (q.yanit === 'bos' ? 'Boş geçtin. ' : 'Bu kez olmadı. ') + 'Doğru yanıt: ' + HARF[dy] + ') ' + q.sec[dy].metin),
        q.k.aciklama ? el('p', q.k.aciklama) : null)));
    var son = no === toplam;
    kutu.appendChild(el('div', { class: 'dugmeler' },
      el('button', { type: 'button', class: 'dugme ana', 'data-odak': '', 'aria-describedby': bid, onclick: function () { if (son) oturum.bitti = true; else oturum.i++; alistirmaCiz(kutu, true); } }, son ? 'Sonucu gör' : 'Sonraki soru', ui.simge('oksag', { boyut: 20 })),
      son ? null : ui.dugme('Oturumu bitir', { tur: 'sade', tikla: function () { oturum.bitti = true; alistirmaCiz(kutu, true); } })));
  }
  function sonucCiz(kutu, uygun) {
    var r = sonuc();
    if (!r.n) { oturum = null; alistirmaCiz(kutu, true); return; }
    kutu.appendChild(el('h3', { tabindex: '-1', 'data-odak': '' }, 'Oturum bitti'));
    kutu.appendChild(el('p', { class: 'rakam' }, el('b', r.n + ' soru'), ': ' + r.d + ' doğru, ' + r.y + ' yanlış, ' + r.b + ' boş · %' + Math.round(r.d / r.n * 100)));
    var adlar = Object.keys(r.dersler);
    if (adlar.length > 1) kutu.appendChild(el('div', { class: 'liste' }, adlar.map(function (ad) {
      var x = r.dersler[ad];
      return el('div', { class: 'satir' }, el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, ad)), el('span', { class: 'satir-sag' }, x.d + ' D · ' + x.y + ' Y · ' + x.b + ' B'));
    })));
    var bak = oturum.sorular.filter(function (q) { return q.yanit != null && (q.yanit === 'bos' || !q.sec[q.yanit].dogru); });
    if (bak.length) kutu.appendChild(ui.akordeon('Yanlış ve boşlarına yeniden bak (' + bak.length + ')', bak.map(function (q) {
      var dy = dogruYer(q);
      return el('div', { class: 'tk-analiz-oge' }, el('p', { class: 'ikincil' }, q.k.ders + (q.k.konu ? ' · ' + q.k.konu : '')), el('p', { class: 'tk-soru kucuk' }, q.k.soru),
        el('p', el('b', 'Doğru yanıt: ' + q.sec[dy].metin)), q.k.aciklama ? el('p', { class: 'ikincil' }, q.k.aciklama) : null);
    })));
    kutu.appendChild(oturum.eklendi ? ui.bilgi('Bu oturum test kayıtlarına eklendi.', 'iyi') : el('p', { class: 'ikincil' }, 'İstersen bu oturumu test kaydı olarak ekleyebilirsin; istemezsen hiçbir yere yazılmaz.'));
    kutu.appendChild(el('div', { class: 'dugmeler' },
      oturum.eklendi || !takip.testEkle ? null : ui.dugme('Bu oturumu test kaydı olarak ekle', { tur: 'ana', simge: 'arti', tikla: function () { kayitPencere(kutu); } }),
      ui.dugme('Yeni oturum', { tur: 'ikinci', simge: 'tekrar', tikla: function () { oturum = null; alistirmaCiz(kutu, true); } })));
    if (uygun.length <= oturum.sorular.length) kutu.appendChild(el('p', { class: 'ikincil' }, 'Bu sınav için elimizdeki soruların hepsini gördün. Yenileri eklendikçe burada çıkar.'));
  }
  function alistirmaCiz(kutu, odak) {
    ui.bosalt(kutu);
    var akt = S.aktif(), program = akt.program.kod;
    kutu.appendChild(el('h2', { class: 'kart-baslik' }, 'Kahyon alıştırma soruları'));
    if (!veri) {
      if (yukHata) {
        kutu.appendChild(el('p', 'Sorular yüklenemedi. Bağlantını denetleyip yeniden dene.'));
        kutu.appendChild(el('div', ui.dugme('Yeniden dene', { tur: 'ikinci', tikla: function () { yukle().then(function () { alistirmaCiz(kutu, true); }); alistirmaCiz(kutu); } })));
      } else {
        kutu.appendChild(el('p', { class: 'ikincil', role: 'status' }, 'Sorular yükleniyor…'));
        yukle().then(function () { if (document.contains(kutu)) alistirmaCiz(kutu); });
      }
      return;
    }
    var uygun = uygunSorular(program);
    if (oturum && oturum.program !== program) oturum = null;
    if (!uygun.length) {
      kutu.appendChild(ui.bos({ simge: 'kitap', baslik: 'Bu sınav için alıştırma sorusu henüz yok.', metin: 'Hazırlayıp iki kez denetledikçe ekleyeceğiz. O zamana kadar yukarıdaki resmî kaynaklardan çalışabilirsin.' }));
      return;
    }
    if (!oturum) {
      var dersSay = {}, adlar = [];
      uygun.forEach(function (s) { if (!dersSay[s.ders]) { dersSay[s.ders] = 0; adlar.push(s.ders); } dersSay[s.ders]++; });
      if (seciliDers && !dersSay[seciliDers]) seciliDers = '';
      kutu.appendChild(el('p', 'Şimdilik ' + uygun.length + ' soru var; hepsi iki kez denetlendi.'));
      kutu.appendChild(el('p', { class: 'ikincil' }, 'Bunlar çıkmış soru değildir; Kahyon’un hazırladığı kısa alıştırma sorularıdır. Şıkkı seçince doğrusunu ve açıklamasını görürsün.'));
      var cip = adlar.length > 1 ? ui.cipSecim({ etiket: 'Ders', secili: seciliDers, secenekler: [['', 'Hepsi (' + uygun.length + ')']].concat(adlar.map(function (a) { return [a, a + ' (' + dersSay[a] + ')']; })), degisti: function (v) { seciliDers = v || ''; } }) : null;
      if (cip) kutu.appendChild(cip);
      kutu.appendChild(el('div', el('button', { type: 'button', class: 'dugme ana', 'data-odak': '', onclick: function () {
        basla(program, uygun.filter(function (s) { return !seciliDers || s.ders === seciliDers; })); alistirmaCiz(kutu, true);
      } }, ui.simge('oynat', { boyut: 20 }), 'Başla')));
      if (odak) odakVer(kutu);
      return;
    }
    if (oturum.bitti) sonucCiz(kutu, uygun);
    else soruCiz(kutu, oturum.sorular[oturum.i], oturum.i + 1, oturum.sorular.length);
    if (odak) odakVer(kutu);
  }
  function odakVer(kutu) {
    var o = kutu.querySelector('[data-odak]') || kutu.querySelector('.tk-soru');
    if (o) { try { o.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
    var r = kutu.getBoundingClientRect();
    if (r.top < 0) { try { kutu.scrollIntoView({ block: 'start' }); } catch (e) { /* yok say */ } }
  }

  function ciz(kap) {
    var akt = S.aktif();
    if (!akt) {
      kap.appendChild(ui.bos({ simge: 'arsiv', baslik: 'Önce sınavını seç', metin: 'Sınavını seçtiğinde o sınavın resmî çıkmış soru sayfası ve alıştırma soruları burada görünür.', eylem: CM.ekran.var('ayarlar') ? { ad: 'Ayarlara git', tikla: function () { CM.ekran.git('ayarlar'); } } : null }));
      return;
    }
    var kutu = el('section', { class: 'kart tk-alistirma', 'aria-label': 'Kahyon alıştırma soruları' });
    kap.appendChild(el('div', { class: 'tk-kap' }, el('div', { class: 'tk-iki ters' }, el('div', { class: 'yigin genis' }, baglantiKart(akt.program)), el('div', { class: 'yigin genis' }, kutu))));
    alistirmaCiz(kutu);
  }

  if (CM.ekran) CM.ekran.kaydet({ kod: 'cikmis', ad: 'Alıştırma soruları', kisaAd: 'Alıştırma', simge: 'arsiv', sira: 140, grup: 'daha', ciz: ciz });
})();
