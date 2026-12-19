/* Kahyon Çalışma Masası · Çıkmış sorular ve alıştırma.
   (a) Aktif programın resmî bağlantıları (veri/sinavlar.json → kaynaklar). Soru metni barındırılmaz; yalnız resmî sayfaya yönlendirilir.
   (b) Kahyon alıştırma soruları (veri/sorular.json): {etiket, sorular:[{id, programlar[], ders, konu, soru, secenekler[], dogru, aciklama}]}.
       Seçenekler gösterimde karıştırılır; doğru şık nesnenin kendisiyle izlenir. Oturum yalnız bellekte tutulur.
   (c) İpucu merdiveni (veri/ipuclari.json, ekran açılınca tembel yüklenir): 1 Soru ne istiyor? · 2 Hangi bilgi lazım? · 3 İlk adım (öğrenci "Denedim" deyince)
       · cevap ve şık açıklamaları en sonda, öğrenci isterse. Kaç basamakta çözüldüğü 'ipucu' koleksiyonunda durur:
       ipucu[soruId] = {b: açılan basamak 0–3, c: cevap gösterildi 0|1, d: doğru 0|1, t: 'YYYY-AA-GG', g?: günün sorusu olarak çözüldüğü gün}. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui || {}, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;   // ui yoksa (birim denemesi) yalnız saf işlevler yüklenir
  var takip = CM.takip = CM.takip || {};

  var HARF = ['A', 'B', 'C', 'D', 'E', 'F'];
  var veri = null, yukSoz = null, yukHata = false;
  var oturum = null;        // {program, sorular:[{k (kaynak soru), sec:[{metin, dogru, no}], yanit:null|sayı|'bos', ip, cevapGoster, defter}], i, bitti, eklendi, tek}
  var ipVeri = null, ipSoz = null;   // ipucu merdiveni içeriği (tembel)
  var gununBekle = false;            // Bugün kartından gelindi: günün sorusu açılacak
  var BASAMAK = [{ ad: 'Soru ne istiyor?', alan: 'n' }, { ad: 'Hangi bilgi lazım?', alan: 'b' }, { ad: 'İlk adım', alan: 'a' }];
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
  function ipYukle() {
    if (ipSoz) return ipSoz;
    ipSoz = fetch(CM.KOK + 'veri/ipuclari.json', { credentials: 'same-origin' }).then(function (y) {
      if (!y.ok) throw new Error('ipuclari.json okunamadı');
      return y.json();
    }).then(function (v) { ipVeri = v && v.ipuclari && typeof v.ipuclari === 'object' ? v.ipuclari : {}; })
      .catch(function () { ipVeri = null; ipSoz = null; });   // ipucu gelmezse sorular yine çalışır; düğme görünmez
    return ipSoz;
  }
  function ipucuAl(q) {
    var h = ipVeri ? ipVeri[q.k.id] : null;
    return h && typeof h.n === 'string' && typeof h.b === 'string' && typeof h.a === 'string' && Array.isArray(h.s) && h.s.length === q.k.secenekler.length ? h : null;
  }
  function ipKayitlar() { var K = V.al('ipucu', {}); return K && typeof K === 'object' && !Array.isArray(K) ? K : {}; }
  /* Yanıt verilince: kaç basamak açıldığını yazar. Daha önce doğru çözülmüş kayıt, daha zayıf bir sonuçla ezilmez. */
  function ipKaydet(q) {
    if (q.kayit || q.yanit == null) return; q.kayit = true;
    var dogru = q.yanit !== 'bos' && q.sec[q.yanit] && q.sec[q.yanit].dogru, bugun = T.bugun(), tek = !!(oturum && oturum.tek);
    V.degistir('ipucu', function (K) {
      var e = K[q.k.id], yeni = { b: q.ip || 0, c: q.cevapGoster ? 1 : 0, d: dogru ? 1 : 0, t: bugun };
      if (e && e.d === 1 && (!dogru || yeni.b > e.b)) { if (dogru && tek) e.g = bugun; return; }
      if (dogru && tek) yeni.g = bugun;
      K[q.k.id] = yeni;
    }, {});
  }
  function gunNo(iso) { var p = String(iso).split('-'); return Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000); }
  /* Günün sorusu: tarihe göre sabit sıra; doğru çözülmüşse sıradaki çözülmemiş soru. Hepsi çözüldüyse null. */
  function gununSorusu(program) {
    var L = uygunSorular(program).slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
    if (!L.length) return null;
    var K = ipKayitlar(), bas = gunNo(T.bugun()) % L.length, i, s;
    for (i = 0; i < L.length; i++) { s = L[(bas + i) % L.length]; if (!(K[s.id] && K[s.id].d === 1)) return s; }
    return null;
  }
  function gunCozuldu() { var K = ipKayitlar(), b = T.bugun(); return Object.keys(K).some(function (id) { return K[id] && K[id].g === b; }); }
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
    var sec = s.secenekler.map(function (m, i) { return { metin: harfli ? String(m).replace(/^[A-F]\s*[).:]?\s+/, '') : String(m), dogru: i === s.dogru, no: i }; });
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
      ui.baslik('bina', (p.kisaAd || p.ad) + ' · resmî kaynaklar'),
      el('div', { class: 'liste' }, satirlar),
      ui.kutu('resmi', 'Çıkmış sorular resmî sayfada', null, { nedenAd: 'Neden burada değil?', neden: 'Çıkmış sorular ÖSYM/MEB’e aittir; burada yalnız ' + (p.kurum || 'sınavı yapan kurum') + ' sayfalarına yönlendiririz. Bağlantılar yeni sekmede açılır.' }));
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
  /* İpucu merdiveni (yanıttan önce): basamaklar sırayla açılır; 3. basamak "Denedim" denince, cevap en sonda istenirse. */
  function merdivenCiz(kutu, q) {
    var h = ipucuAl(q); if (!h) return;
    var ac = q.ip || 0, kap = el('div', { class: 'im', role: 'group', 'aria-label': 'İpucu merdiveni' });
    function ilerle() {
      q.ip = Math.min(3, (q.ip || 0) + 1); alistirmaCiz(kutu);
      var yeni = kutu.querySelector('.im-b:last-child .im-ic');
      if (yeni) { try { yeni.focus({ preventScroll: true }); yeni.scrollIntoView({ block: 'nearest' }); } catch (e) { /* yok say */ } }
    }
    if (ac) kap.appendChild(el('ol', { class: 'im-liste' }, BASAMAK.slice(0, ac).map(function (b, i) {
      return el('li', { class: 'im-b im-' + (i + 1) }, el('span', { class: 'im-no', 'aria-hidden': 'true' }, String(i + 1)),
        el('div', { class: 'im-ic', tabindex: '-1' }, el('b', b.ad), el('p', h[b.alan])));
    })));
    if (ac === 0) kap.appendChild(el('div', ui.dugme('Bir ipucu', { tur: 'ikinci', simge: 'lamba', tikla: ilerle })));
    else if (ac === 1) kap.appendChild(el('div', ui.dugme('Bir ipucu daha', { tur: 'ikinci', simge: 'lamba', tikla: ilerle })));
    else if (ac === 2) kap.appendChild(el('div', { class: 'im-dene' }, el('p', 'Şimdi kendin dene. Takılırsan ilk adımı açarsın.'),
      ui.dugme('Denedim, ilk adımı göster', { tur: 'ikinci', simge: 'tik', tikla: ilerle })));
    else kap.appendChild(el('div', { class: 'im-dene' }, el('p', 'Devamı sende: bitir ve şıkkını seç.'),
      ui.dugme('Cevabı göster', { tur: 'sade', simge: 'goz', tikla: function () { q.cevapGoster = true; q.yanit = 'bos'; alistirmaCiz(kutu, true); } })));
    kutu.appendChild(kap);
  }
  /* Yanıttan sonra: her şıkkın tek cümlelik açıklaması (isteyen açar). */
  function sikAciklama(q) {
    var h = ipucuAl(q); if (!h) return null;
    return ui.neden(null, el('ul', { class: 'im-siklar' }, q.sec.map(function (s, i) {
      return el('li', { class: s.dogru ? 'dogru' : null }, el('span', { class: 'tk-harf', 'aria-hidden': 'true' }, HARF[i]), el('span', el('span', { class: 'gizli' }, HARF[i] + ' şıkkı: '), String(h.s[s.no] || '')));
    })), { ad: 'Şıkların açıklaması' });
  }
  function deftereEkle(kutu, q, emin) {
    var dy = dogruYer(q), metin = 'Alıştırma sorusu' + (q.k.konu ? ' (' + q.k.konu + ')' : '') + ': ' + q.k.soru + ' Doğrusu: ' + q.sec[dy].metin;
    takip.yanlisPencere({ taslak: true, ders: dersEsle(q.k.ders), konu: '', neden: emin ? 'emin' : 'bilgi', not: metin.slice(0, 300), eklendi: function () { q.defter = true; } });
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
      merdivenCiz(kutu, q);
      kutu.appendChild(el('div', { class: 'dugmeler' },
        ui.dugme('Boş geç', { tur: 'ikinci', tikla: function () { q.yanit = 'bos'; alistirmaCiz(kutu, true); } }),
        ui.dugme('Oturumu bitir', { tur: 'sade', tikla: function () { oturum.bitti = true; alistirmaCiz(kutu, true); } })));
      return;
    }
    var dogru = q.yanit !== 'bos' && q.sec[q.yanit].dogru, ipSay = q.ip || 0, h = ipucuAl(q);
    ipKaydet(q);
    var cozum = h && typeof h.c === 'string' && h.c ? h.c : q.k.aciklama;
    kutu.appendChild(el('div', { class: 'bilgi' + (dogru ? ' iyi' : ' uyari'), id: bid, role: 'status' }, ui.simge(dogru ? 'tik' : 'bilgi', { boyut: 20 }),
      el('div', el('b', dogru ? (h ? (ipSay ? 'Doğru. ' + ipSay + ' ipucuyla kendin çözdün.' : 'Doğru. İpucusuz çözdün.') : 'Doğru.') : (q.cevapGoster ? 'Cevabı açtın; bu soru boş sayıldı. ' : q.yanit === 'bos' ? 'Boş geçtin. ' : 'Bu kez olmadı. ') + 'Doğru yanıt: ' + HARF[dy] + ') ' + q.sec[dy].metin),
        cozum ? el('p', cozum) : null)));
    var sa = sikAciklama(q); if (sa) kutu.appendChild(sa);
    var son = no === toplam, tek = !!oturum.tek;
    kutu.appendChild(el('div', { class: 'dugmeler' },
      el('button', { type: 'button', class: 'dugme ana', 'data-odak': '', 'aria-describedby': bid, onclick: function () { if (tek) oturum = null; else if (son) oturum.bitti = true; else oturum.i++; alistirmaCiz(kutu, true); } }, tek ? 'Alıştırmaya devam et' : son ? 'Sonucu gör' : 'Sonraki soru', ui.simge('oksag', { boyut: 20 })),
      !takip.yanlisPencere ? null : q.defter ? ui.rozet(dogru ? 'Tekrar listende' : 'Yanlış defterinde', 'iyi') : dogru ? ui.dugme('Doğru ama emin değildim', { tur: 'ikinci', simge: 'tekrar', tikla: function () { deftereEkle(kutu, q, true); } })
        : ui.dugme('Yanlış defterine ekle', { tur: 'ikinci', simge: 'not', tikla: function () { deftereEkle(kutu, q); } }),
      son || tek ? null : ui.dugme('Oturumu bitir', { tur: 'sade', tikla: function () { oturum.bitti = true; alistirmaCiz(kutu, true); } })));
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
    kutu.appendChild(ui.baslik('lamba', 'Kahyon alıştırma soruları'));
    if (!veri) {
      if (yukHata) {
        kutu.appendChild(el('p', 'Sorular yüklenemedi. Bağlantını denetleyip yeniden dene.'));
        kutu.appendChild(el('div', ui.dugme('Yeniden dene', { tur: 'ikinci', tikla: function () { yukle().then(function () { alistirmaCiz(kutu, true); }); alistirmaCiz(kutu); } })));
      } else {
        kutu.appendChild(el('p', { class: 'ikincil', role: 'status' }, 'Sorular yükleniyor…'));
        Promise.all([yukle(), ipYukle()]).then(function () { if (document.contains(kutu)) alistirmaCiz(kutu); });
      }
      return;
    }
    var uygun = uygunSorular(program);
    if (oturum && oturum.program !== program) oturum = null;
    if (!uygun.length) {
      gununBekle = false;
      kutu.appendChild(ui.davet({ simge: 'kitap', metin: 'Bu sınav için alıştırma sorusu henüz yok; resmî kaynaklardan çalışabilirsin.' }));
      var iki = kutu.closest('.tk-iki'); if (iki) iki.classList.add('tek');   // tek kısa kart: yan yana boş sütun bırakma
      return;
    }
    if (!ipVeri && !ipSoz) ipYukle().then(function () { if (ipVeri && document.contains(kutu)) alistirmaCiz(kutu); });
    if (gununBekle) {
      gununBekle = false;
      var gs = gununSorusu(program);
      if (gs && !(oturum && !oturum.bitti && oturum.sorular[oturum.i] && oturum.sorular[oturum.i].yanit == null && oturum.sorular[oturum.i].k === gs)) { basla(program, [gs]); oturum.tek = true; odak = true; }
      if (oturum && oturum.tek) setTimeout(function () { if (document.contains(kutu)) { try { kutu.scrollIntoView({ block: 'start' }); } catch (e) { /* yok say */ } } }, 0);   // telefonda soru kartı resmî kaynakların altında kalır
    }
    if (!oturum) {
      var dersSay = {}, adlar = [];
      uygun.forEach(function (s) { if (!dersSay[s.ders]) { dersSay[s.ders] = 0; adlar.push(s.ders); } dersSay[s.ders]++; });
      if (seciliDers && !dersSay[seciliDers]) seciliDers = '';
      kutu.appendChild(ui.neden(uygun.length + ' kısa soru. Takılırsan ipucu al; soruyu yine sen çözersin.', 'Bunlar çıkmış soru değildir; Kahyon’un hazırladığı, iki kez denetlenmiş alıştırma sorularıdır. İpuçları sırayla açılır: soru ne istiyor, hangi bilgi lazım, ilk adım. Cevap en sonda, istersen.', { ad: 'Nasıl çalışır?' }));
      var IK = ipKayitlar(), ipsiz = 0, ipli = 0;
      uygun.forEach(function (s) { var e = IK[s.id]; if (e && e.d === 1) { if (e.b > 0) ipli++; else ipsiz++; } });
      if (ipsiz + ipli) kutu.appendChild(el('div', { class: 'im-ozet', role: 'group', 'aria-label': 'Kendi çözdüklerin' },
        el('div', el('b', { class: 'rakam' }, String(ipsiz)), el('span', 'ipucusuz çözdüğün')),
        el('div', el('b', { class: 'rakam' }, String(ipli)), el('span', 'ipucuyla kendin bulduğun'))));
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
      kap.appendChild(ui.bos({ simge: 'arsiv', baslik: 'Önce sınavını seç', metin: 'Resmî çıkmış soru sayfası ve alıştırma soruları burada görünür.', eylem: CM.ekran.var('ayarlar') ? { ad: 'Ayarlara git', tikla: function () { CM.ekran.git('ayarlar'); } } : null }));
      return;
    }
    var kutu = el('section', { class: 'kart tk-alistirma', 'aria-label': 'Kahyon alıştırma soruları' });
    kap.appendChild(el('div', { class: 'tk-kap' }, el('div', { class: 'tk-iki ters' }, el('div', { class: 'yigin genis' }, baglantiKart(akt.program)), el('div', { class: 'yigin genis' }, kutu))));
    alistirmaCiz(kutu);
  }

  /* Bugün ekranı: "Bugün 1 soru" kartı. Soru verisi arkada yüklenir; kart, soru olduğu anlaşılınca görünür (yoksa hiç çıkmaz). */
  function bugunKart() {
    if (!CM.ekran || !CM.ekran.var('cikmis') || !S || !S.hazir) return null;
    var akt = S.aktif(); if (!akt) return null;
    var program = akt.program.kod, govde = el('div', { class: 'yigin' });
    var kart = el('section', { class: 'kart b-ipucu', 'aria-label': 'Bugün 1 soru', hidden: true }, ui.baslik('lamba', 'Bugün 1 soru'), govde);
    function ac() { gununBekle = true; CM.ekran.git('cikmis'); }
    function doldur() {
      if (!veri) return;
      if (gunCozuldu()) { govde.appendChild(ui.davet({ simge: 'tik', metin: 'Bugünkü soruyu kendin çözdün.', eylem: uygunSorular(program).length ? { ad: 'Alıştırmaya git', tikla: function () { CM.ekran.git('cikmis'); } } : null })); kart.hidden = false; return; }
      var s = gununSorusu(program); if (!s) return;
      govde.appendChild(el('p', 'İpucuyla kendin çöz: ', el('b', s.ders + (s.konu ? ' · ' + s.konu : ''))));
      govde.appendChild(el('div', ui.dugme('Soruyu aç', { tur: 'ikinci', simge: 'oksag', tikla: ac })));
      kart.hidden = false;
    }
    if (veri) doldur(); else setTimeout(function () { yukle().then(doldur); }, 300);
    return kart;
  }
  CM.cikmis = { bugunKart: bugunKart, gununSorusu: gununSorusu };

  if (CM.ekran) CM.ekran.kaydet({ kod: 'cikmis', ad: 'Alıştırma soruları', kisaAd: 'Alıştırma', simge: 'arsiv', sira: 140, grup: 'daha', ciz: ciz });
})();
