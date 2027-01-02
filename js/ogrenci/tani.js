/* Kahyon Çalışma Masası · "Masayı tanı" ekranı (görsel dil 2. aşama · 3. grup).
   Üç parça: (1) sınav seçici → o sınavda en çok işe yarayan ekranlar ve derslerin nerede durduğu,
             (2) her ekran bir kart: ne işe yarar · neden var · nasıl başlanır (tek kaynak: CM.rehber.EKRAN) + o ekrana git,
             (3) dış bağlantılar ve nedeni (js/cekirdek/agdurum.js'teki gerçek istek listesiyle aynı adresler).
   Kayıt tutmaz; seçilen sınav yalnız bellekte durur. */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, V = CM.veri;

  /* Bölüm sırası menüyle aynıdır (kabuk.js BOLUMLER); "Her gün" alt çubuktaki dört ana ekrandır. */
  var GRUP = [
    { ad: 'Her gün', simge: 'ev', kodlar: ['bugun', 'konu', 'test', 'deneme'] },
    { ad: 'Çalışma', simge: 'kitap', kodlar: ['plan', 'odak', 'tekrar', 'analiz', 'hedef', 'video', 'notlar', 'kaynak', 'disders', 'dersprogrami', 'karne', 'kagit', 'canta'] },
    { ad: 'Sınav', simge: 'takvim', kodlar: ['takvim', 'sinavhaftasi', 'cikmis', 'sonra', 'ilan'] },
    { ad: 'Paylaşım', simge: 'paylas', kodlar: ['paylas', 'odev'] },
    { ad: 'Ben', simge: 'kisi', kodlar: ['odam', 'guclu', 'destek', 'rozet', 'mektup', 'nasil', 'ayarlar'] }
  ];
  /* Sınava göre: tek cümle + en çok işe yarayan dört ekran (ekran kodu, o sınavdaki işi). program = sinavlar.json kodu (ders listesi için). */
  var SINAV = [
    { kod: 'kpss', ad: 'KPSS', program: 'kpss-lisans', cumle: 'Genel yetenek, genel kültür ve ilanlar: puanın kadar başvuru günü de önemli.',
      ekranlar: [['ilan', 'Açık ilanlar, sana göre ayrılmış'], ['konu', 'Genel yetenek ve genel kültür konuları'], ['deneme', 'Netin ve gidişin'], ['takvim', 'Sınav ve tercih günleri']] },
    { kod: 'yks', ad: 'YKS', program: 'yks', cumle: 'TYT ve AYT ayrı ilerler; netini denemeyle, hedefini sayıyla izle.',
      ekranlar: [['konu', 'TYT ve AYT konuları alanına göre'], ['deneme', 'TYT/AYT netlerin ve gidişin'], ['hedef', 'Her test için hedef net'], ['takvim', 'Başvuru ve tercih günleri']] },
    { kod: 'lgs', ad: 'LGS', program: 'lgs', cumle: 'Altı ders var: her gün biraz çalış, düzenli tekrar et.',
      ekranlar: [['bugun', 'Günün dersini söyler'], ['konu', '8. sınıf konuları ders ders'], ['tekrar', 'Unutmadan yeniden önüne getirir'], ['sinavhaftasi', 'Sınav sabahı listesi']] },
    { kod: 'ales', ad: 'ALES', program: 'ales', cumle: 'Sayısal ve sözel hız işi: süreli test ve yanlış defteri.',
      ekranlar: [['test', 'Süreli test kayıtların, yanlış defterin'], ['deneme', 'Sayısal ve sözel netin'], ['odak', 'Süre tutarak çalış'], ['takvim', 'Başvuru ve sınav günleri']] },
    { kod: 'dgs', ad: 'DGS', program: 'dgs', cumle: 'Sayısal ve sözel yetenek: konu eksiğini kapat, denemeyle ölç.',
      ekranlar: [['konu', 'Sayısal ve sözel konular'], ['analiz', 'Hangi konuya dönmelisin'], ['deneme', 'Netin ve gidişin'], ['takvim', 'Başvuru ve tercih günleri']] },
    { kod: 'yds', ad: 'YDS', program: 'yds', cumle: 'Kelime ve okuma: az ama her gün, notlarını tek yerde tut.',
      ekranlar: [['notlar', 'Kelime ve kalıp notların'], ['tekrar', 'Aralıklı tekrar'], ['deneme', 'Netin ve gidişin'], ['takvim', 'Sınav günleri']] },
    { kod: 'ags', ad: 'AGS', program: 'ags', cumle: 'Geniş konu listesi: plan ve aralıklı tekrar işini kolaylaştırır.',
      ekranlar: [['konu', 'AGS ve alan konuları'], ['plan', 'Haftaya ders dağıt'], ['tekrar', 'Unutmadan yeniden önüne getirir'], ['takvim', 'Başvuru ve sınav günleri']] },
    { kod: 'msu', ad: 'MSÜ', program: 'msu', cumle: 'Sınav yalnız ilk adım: konu çalış, tarihleri kaçırma.',
      ekranlar: [['konu', 'Sınav konuları'], ['deneme', 'Netin ve gidişin'], ['sinavhaftasi', 'Sınav sabahı listesi'], ['takvim', 'Başvuru ve sınav günleri']] }
  ];
  /* Dış bağlantılar: [ad, adresler, neden]. Liste kodda gerçekten bulunan adreslerdir (agdurum.js ile aynı). */
  var DIS = [
    { ad: 'ÖSYM', simge: 'bina', adres: 'osym.gov.tr · ais.osym.gov.tr', neden: 'Sınav takvimi, kılavuz ve başvuru sayfaları buradan açılır.' },
    { ad: 'MEB', simge: 'bina', adres: 'meb.gov.tr · eba.gov.tr', neden: 'LGS ve AGS duyuruları, ücretsiz ders içerikleri.' },
    { ad: 'YÖK Atlas', simge: 'bina', adres: 'yokatlas.yok.gov.tr', neden: 'Bölümleri tanımak için; ilgi alanı sonucunda bağlantısı var.' },
    { ad: 'Kamu ilanları', simge: 'ilan', adres: 'kamuilan.sbb.gov.tr', neden: 'Her ilanın resmî aslı buradadır.' },
    { ad: 'YouTube (çerezsiz oynatıcı)', simge: 'video', adres: 'youtube-nocookie.com', neden: 'Yalnız “Burada oynat” deyince video yüklenir.' },
    { ad: 'Masanın kendi sunucusu', simge: 'kilit', adres: 'api.kahyonmasa.com.tr', neden: 'Başlıca işleri: cihazlarını bağlarsan kilitli kopya, odak sırasında sessiz kütüphane sayacı, günlük isimsiz sayım, duyurular, kamu ilanları ve isteğe bağlı panolar. Tam liste: Ayarlar › Masa neye bağlanıyor?' }
  ];

  var secili = null;
  function ilkCumle(s) { s = String(s || ''); var i = s.indexOf('. '); return i > 0 ? s.slice(0, i + 1) : s; }
  function ekranAd(kod) { var L = CM.ekran.liste(), i; for (i = 0; i < L.length; i++) if (L[i].kod === kod) return L[i]; return null; }
  function gitDugme(e, tur) {
    return ui.dugme('Aç', { tur: tur || 'ikinci', sinif: 'kucuk', simge: 'oksag', etiket: e.ad + ' ekranını aç', tikla: function () { CM.ekran.git(e.kod); } });
  }
  function varsayilanSinav() {
    var pr = String((V.al('profil', null) || {}).program || '');
    if (pr.indexOf('kpss') === 0) return 'kpss';
    return SINAV.some(function (s) { return s.kod === pr; }) ? pr : 'lgs';
  }
  /* Seçilen sınavın dersleri (sınav verisinden; okunamazsa boş). KPSS ve YKS'de öğrencinin kendi programı/alanı varsa o kullanılır. */
  function dersAdlari(s) {
    var p = V.al('profil', null) || {}, pr = String(p.program || ''), profil = { program: s.program };
    if (s.kod === 'kpss' && pr.indexOf('kpss') === 0) profil = p;
    else if (pr === s.program) profil = p;
    else { var prog = CM.sinav.program(s.program); if (prog && prog.alanlar && prog.alanlar.length) profil.alan = prog.alanlar[0].kod; }
    try {
      var a = CM.sinav.aktif(profil), gor = {}, L = [];
      (a ? a.dersler : []).forEach(function (d) { if (d && d.ad && !gor[d.ad]) { gor[d.ad] = true; L.push(d.ad); } });
      return { adlar: L, alan: a && a.alan ? a.alan.ad : null, kendi: profil === p, dil: !!(a && a.alan && a.alan.kod === 'dil') };
    } catch (e) { return { adlar: [], alan: null }; }
  }

  function sinavKart(yenile) {
    var s = SINAV.filter(function (x) { return x.kod === secili; })[0] || SINAV[0];
    var d = dersAdlari(s), benim = varsayilanSinav() === s.kod && !!(V.al('profil', null) || {}).program;
    var soz = function (m) { return d.dil ? m.replace(/AYT/g, 'YDT') : m; };      // Dil alanının ikinci oturumu YDT'dir
    var ekranlar = s.ekranlar.map(function (x) { var e = ekranAd(x[0]); return e ? { e: e, is: soz(x[1]) } : null; }).filter(Boolean);
    var govde = el('div', { class: 'yigin', 'aria-live': 'polite' },
      el('p', { class: 'tn-cumle' }, el('b', s.ad + (benim ? ' · senin sınavın' : '')), ' ', soz(s.cumle)),
      el('ul', { class: 'tn-one' }, ekranlar.map(function (x, n) {
        return el('li', el('button', { type: 'button', class: 'tn-one-oge tn-r' + (n % 4 + 1), 'aria-label': x.e.ad + ': ' + x.is + '. Ekranı aç.', onclick: function () { CM.ekran.git(x.e.kod); } },
          el('span', { class: 'tn-one-simge' }, ui.simge(x.e.simge || 'bilgi', { boyut: 22 })),
          el('span', { class: 'tn-one-govde' }, el('b', x.e.ad), el('span', x.is)),
          ui.simge('oksag', { boyut: 20, sinif: 'tn-ok' })));
      })),
      d.adlar.length ? el('div', { class: 'tn-ders' },
        el('p', el('b', 'Derslerin nerede? '), 'Konular ekranında, ders ders' + (d.alan ? ' (' + d.alan + (d.kendi ? ' alanı)' : ' alanı örneği)') : '') + ':'),
        el('ul', { class: 'tn-ders-liste' }, d.adlar.slice(0, d.adlar.length > 18 ? 16 : 18).map(function (a) { return el('li', a); }), d.adlar.length > 18 ? el('li', '+' + (d.adlar.length - 16) + '\u00a0ders') : null),
        el('div', { class: 'dugmeler' }, ui.dugme('Konuları aç', { tur: 'ikinci', sinif: 'kucuk', simge: 'kitap', tikla: function () { CM.ekran.git('konu'); } })))
        : el('p', { class: 'ikincil' }, 'Derslerin Konular ekranında ders ders durur.'));
    return el('section', { class: 'kart vurgu tn-sinav', 'aria-label': 'Sınava göre' },
      ui.baslik('hedef', 'Sınavına göre'),
      (V.al('profil', null) || {}).program ? null : ui.cipSecim({ etiket: 'Sınav', secili: s.kod, secenekler: SINAV.map(function (x) { return { deger: x.kod, ad: x.ad }; }), degisti: function (v) { if (v) { secili = v; yenile(); } } }),
      govde);
  }

  function ekranKart(kod) {
    var e = ekranAd(kod), R = CM.rehber && CM.rehber.EKRAN ? CM.rehber.EKRAN[kod] : null;
    if (!e || !R) return null;
    function sat(simge, ad, metin) { return metin ? el('div', { class: 'tn-sat' }, ui.simge(simge, { boyut: 18 }), el('p', el('b', ad + ' '), metin)) : null; }
    return el('article', { class: 'tn-kart', 'aria-label': e.ad },
      el('div', { class: 'tn-ust' }, el('span', { class: 'tn-simge' }, ui.simge(e.simge || 'bilgi', { boyut: 22 })), el('h3', e.ad), gitDugme(e)),
      sat('lamba', 'Ne?', ilkCumle(R.ne)), sat('soru', 'Neden?', ilkCumle(R.neden)), sat('oynat', 'Nasıl?', R.nasil));
  }

  function disKart() {
    return el('section', { class: 'kart', 'aria-label': 'Dış bağlantılar ve nedeni' },
      ui.baslik('baglanti', 'Dış bağlantılar ve nedeni'),
      el('p', 'Masa kendi sitesinden çalışır. Dışarıya yalnız şu adresler için, sen dokununca çıkar:'),
      el('ul', { class: 'tn-dis' }, DIS.map(function (x) {
        return el('li', el('span', { class: 'tn-dis-simge' }, ui.simge(x.simge, { boyut: 20 })),
          el('div', el('b', x.ad), el('small', x.adres), el('span', x.neden)));
      })),
      ui.neden(null, 'Resmî kurum bağlantıları yeni sekmede açılır; masa o sitelere senin hakkında bilgi göndermez. Ayarlar’daki ağ göstergesi hangi adrese kaç istek gittiğini sayıyla gösterir.', { ad: 'Emin olmak istersen' }),
      el('div', { class: 'dugmeler' }, ui.dugme('Ağ göstergesini aç', { tur: 'ikinci', sinif: 'kucuk', simge: 'ayar', tikla: function () { CM.ekran.git('ayarlar', 'ag'); } })));
  }

  function ciz(kap) {
    if (!secili) secili = varsayilanSinav();
    var sinavYer = el('div');
    function sinavCiz() {
      var odak = document.activeElement && sinavYer.contains(document.activeElement) ? document.activeElement.textContent : null;
      ui.bosalt(sinavYer); sinavYer.appendChild(sinavKart(sinavCiz));
      if (odak) { var b = [].filter.call(sinavYer.querySelectorAll('.cip'), function (c) { return c.textContent === odak; })[0]; if (b) b.focus(); }
    }
    sinavCiz();
    kap.appendChild(el('section', { class: 'kart tn-giris', 'aria-label': 'Kısa tur' },
      ui.davet({ simge: 'oynat', metin: 'Masayı altı adımda gör: bir dakika sürer.', eylem: { ad: 'Kısa turu izle', simge: 'oynat', tur: 'ana', tikla: function () {
        if (CM.ilkgun && CM.ilkgun.tur) CM.ilkgun.tur({ son: 'Kapat', tekrar: true }).then(function () { var b = document.getElementById('ekranBaslik'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) { /* yok say */ } } });
      } } })));
    kap.appendChild(sinavYer);
    GRUP.forEach(function (g) {
      var K = g.kodlar.map(ekranKart).filter(Boolean);
      if (!K.length) return;
      kap.appendChild(el('section', { class: 'tn-grup', 'aria-label': g.ad },
        el('h2', { class: 'tn-grup-ad' }, el('span', { class: 'kb-simge' }, ui.simge(g.simge, { boyut: 20 })), el('span', g.ad), ui.rozet(K.length + ' ekran')),
        el('div', { class: 'tn-izgara' }, K)));
    });
    kap.appendChild(CM.acilir.kart(disKart(), { ekran: 'tani', kod: 'dis', ilk: true, ozet: DIS.length + ' adres' }));
  }

  CM.ekran.kaydet({ kod: 'tani', ad: 'Masayı tanı', kisaAd: 'Tanı', simge: 'pusula', sira: 985, grup: 'daha', bolum: 'Yardım', ciz: ciz });
})();
