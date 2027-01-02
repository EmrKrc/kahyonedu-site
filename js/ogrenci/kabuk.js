/* Kahyon Çalışma Masası · kabuk — ekran kaydı (CM.ekran), gezinme, açılış sırası, sürüm şeridi, gün değişimi.
   Ekran dosyaları yalnız CM.ekran.kaydet({...}) çağırır; menüler kayda göre kendiliğinden oluşur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el;
  var ekranlar = {}, aktifKod = null, aktifParam = null, temizle = null;
  var bekleyenParam, ileriGidis = false, ilkCizim = true, konum = {}, basladi = false, yerHal = null, tembelGeldi = false;      // yerHal: dönülen ekranın hâli (yer.js)
  var kap, baslikEl, yanEl, altEl, geriEl;
  var ANA_SAYISI = 4;

  /* Menüde ve aramada durmayan, adresi çalışan ekranlar (23.12): Kılavuz'dan ve Sınav takvimi'nden açılır. Öğrenci menüsüne sabitlediyse yerinde kalır. */
  var MENU_DISI = ['nasil', 'tani', 'sonra'];
  function menuDisi(e) { return MENU_DISI.indexOf(e.kod) >= 0 && sabitler().indexOf(e.kod) < 0; }
  /* LGS'de (13–14 yaş) KPSS'ye bağlı üç ekran hiçbir menüde ve aramada durmaz; karar çizim anında verilir (dosyanın inmesi beklenmez). Adresi çalışır. */
  /* YKS ve MSÜ'de de durmaz (26.12); ama kişi bu ekranı daha önce açtıysa ya da ilan profili varsa yerinde kalır: kullandığı ekran elinden alınmaz. */
  function lgsDisi(e) {
    if (KPSS_KUTU.indexOf(e.kod) < 0 || sabitler().indexOf(e.kod) >= 0) return false;
    var pr = String((CM.veri.al('profil', null) || {}).program || '');
    if (pr === 'lgs') return true;
    return (pr === 'yks' || pr === 'msu') && !(dahaSay()[e.kod] > 0) && !(e.kod !== 'kpssyardim' && CM.veri.al('ilanProfil', null));
  }
  CM.menudeMi = function (kod) { return sirali().some(function (e) { return e.kod === kod; }); };
  function sirali(grup) {
    return Object.keys(ekranlar).map(function (k) { return ekranlar[k]; })
      .filter(function (e) { return !e.gizli && !menuDisi(e) && !lgsDisi(e) && (!grup || e.grup === grup); })
      .sort(function (a, b) { return (a.sira || 500) - (b.sira || 500); });
  }
  /* Telefon alt çubuğu: ekran sayısı azsa hepsi; çoksa ilk dört "ana" ekran + Daha. */
  function altListe() {
    var hepsi = sirali();
    if (hepsi.length <= ANA_SAYISI + 1) return { ogeler: hepsi, daha: false };
    return { ogeler: sirali('ana').slice(0, ANA_SAYISI), daha: true };
  }
  function altta(kod) { return altListe().ogeler.some(function (e) { return e.kod === kod; }); }

  /* "Daha" ekranları anlamlı bölümlerde toplanır (telefonda Daha sayfası, PC'de yan menü). Kayıtta e.bolum verilirse o geçerlidir;
     listede olmayan ekran "Diğer" bölümüne düşer. Bölüm içi sıra yine `sira` iledir. */
  var BOLUMLER = [
    { ad: 'Çalışma', kodlar: ['plan', 'disders', 'tekrar', 'analiz', 'hedef', 'video', 'notlar'] },
    { ad: 'Sınav', kodlar: ['takvim', 'sinavhaftasi', 'cikmis', 'sonra', 'ilan', 'kadro'] },
    { ad: 'Paylaşım', kodlar: ['paylas', 'odev'] },
    { ad: 'Ben', kodlar: ['guclu', 'destek', 'rozet', 'mektup', 'ayarlar'] },
    { ad: 'Yardım', kodlar: ['nasil', 'kpssyardim', 'tani'] }
  ];
  /* Yardım bölümünün son satırı: "Hakkında" bir ekran değil, eylemdir (tanıtım penceresini açar). */
  var HAKKINDA = { kod: 'hakkinda', ad: 'Hakkında', simge: 'bilgi', eylem: function () { if (CM.karsilama) CM.karsilama.ac({ rol: 'ogrenci', sayfa: 'ogrenci', son: 'Kapat' }); } };
  function bolumle(L) {
    var C = BOLUMLER.map(function (b) { return { ad: b.ad, ogeler: [] }; }), diger = { ad: 'Diğer', ogeler: [] };
    L.forEach(function (e) {
      var i, hedef = null;
      for (i = 0; i < BOLUMLER.length; i++) if (e.bolum ? e.bolum === BOLUMLER[i].ad : BOLUMLER[i].kodlar.indexOf(e.kod) >= 0) { hedef = C[i]; break; }
      (hedef || diger).ogeler.push(e);
    });
    C[C.length - 1].ogeler.push(HAKKINDA);   // Yardım bölümü BOLUMLER'in sonuncusudur
    C.push(diger);
    return C.filter(function (b) { return b.ogeler.length; });
  }

  function bolumAdi(e) {      // ekranın menüdeki öbeği; renk ailesi buradan gelir, telefonda alt menüde de aynıdır
    if (e.eylem) return 'Yardım';
    if (e.grup === 'ana') return '';
    return e.bolum || (BOLUMLER.filter(function (b) { return b.kodlar.indexOf(e.kod) >= 0; })[0] || {}).ad || '';
  }
  function menuOgesi(e, sinif) {
    sinif += ui.obekRenk(bolumAdi(e));
    if (e.eylem) return el('button', { type: 'button', class: sinif, onclick: e.eylem }, ui.simge(e.simge || 'bilgi'), el('span', e.ad));
    return el('a', { href: '#/' + e.kod, class: sinif, 'aria-current': e.kod === aktifKod ? 'page' : null }, ui.simge(e.simge || 'bilgi'), el('span', e.kisaAd && /^alt-oge/.test(sinif) ? e.kisaAd : e.ad));
  }

  /* ---------- sade menü (13.12) ----------
     Varsayılan: yalnız 6 temel ekran + "Tüm ekranlar". Öğrenci istediği ekranı “Menümü düzenle” penceresinden menüye ekler; Ayarlar'da "Bütün ekranlar menümde dursun" açıksa
     bugünkü uzun menü aynen durur. Ayarlar: menuTumu (bool), menuSabit (kod listesi, bağlı cihazlarda eşitlenir), menuKarar (bir kez verilir). Açık/kapalı: hızlı ayar menuAcik. */
  var TEMEL = ['bugun', 'konu', 'test', 'deneme', 'plan', 'odak'];
  function ayarlar() { return (CM.veri && CM.veri.al ? CM.veri.al('ayarlar', {}) : {}) || {}; }
  function menuTumu() { return ayarlar().menuTumu === true; }
  function sabitler() { var L = ayarlar().menuSabit; return Array.isArray(L) ? L.filter(function (k) { return typeof k === 'string'; }) : []; }
  function tumAcik() { return CM.veri.hizli.al('menuAcik', false) === true; }
  function imza() { return (menuTumu() ? '1' : '0') + '|' + sabitler().join(','); }
  var sonImza = null, menuSon = null;
  /* Menüde görünen her şey bu yazıda: aynıysa aynı ekranın yeniden çiziminde menü yeniden kurulmaz (27.12: her düğmede menünün baştan kurulması yavaş telefonda takıyordu). */
  function menuIz() { return imza() + '|' + aktifKod + '|' + (tumAcik() ? 1 : 0) + '|' + sirali().map(function (e) { return e.kod + ':' + e.grup + ':' + (e.kisaAd || '') + ':' + e.ad; }).join(','); }
  /* Sade menüde üstte görünenler: temel altı + sabitlenenler (sıraya göre) + açık ekran (başka yerdeyse, vurgulu, geçici). */
  function sadeBolum() {
    var hepsi = sirali(), sab = sabitler(), ust = [], kalan = [];
    hepsi.forEach(function (e) { if (TEMEL.indexOf(e.kod) >= 0 || sab.indexOf(e.kod) >= 0) ust.push(e); else kalan.push(e); });
    var gecici = null;
    if (aktifKod && aktifKod !== 'daha' && !ust.some(function (e) { return e.kod === aktifKod; })) {
      kalan = kalan.filter(function (e) { if (e.kod === aktifKod) { gecici = e; return false; } return true; });
      if (gecici) ust.push(gecici);
    }
    return { ust: ust, kalan: kalan, gecici: gecici, sab: sab };
  }
  /* Seçiciye uyan ve EKRANDA GÖRÜNEN ilk öğeye odak verir. Aynı düğmenin bir eşi sol menüde, bir eşi Daha'da durur; dar ekranda sol menü gizlidir
     ve gizli öğe odak alamaz: belgedeki ilk eşe verilen odak kaybolurdu. Seçicideki sıra önceliktir. */
  function gorunenOdak(secici) {
    var i, j, L, P = String(secici).split(',');
    for (i = 0; i < P.length; i++) {
      try { L = document.querySelectorAll(P[i]); } catch (x) { L = []; }
      for (j = 0; j < L.length; j++) if (L[j].getClientRects().length) { try { L[j].focus({ preventScroll: true }); } catch (x) { /* yok say */ } return L[j]; }
    }
    return null;
  }
  /* ---------- "Menümü düzenle" (1.1) ----------
     Menüde duracak ekranlar tek pencerede, aç/kapa anahtarıyla seçilir. Seçerken ne liste ne menü yerinden oynar; "Bitti" deyince menü bir kerede değişir, "Geri al" eskisine döndürür.
     Kayıt eskisiyle aynıdır (ayarlar.menuSabit, ayarlar.menuTumu). Yalnız açılan ve kapatılan kodlar işlenir: listede olup burada görünmeyen kod (başka sınavın ekranı)
     ve bu sırada bağlı cihazdan gelen seçim olduğu gibi kalır. */
  function menuYaz(ac, kapat, tumu) {
    return CM.veri.degistir('ayarlar', function (a) {
      var L = (Array.isArray(a.menuSabit) ? a.menuSabit : []).filter(function (x) { return kapat.indexOf(x) < 0; });
      ac.forEach(function (k) { if (L.indexOf(k) < 0) L.push(k); });
      if (ac.length || kapat.length) a.menuSabit = L;
      if (typeof tumu === 'boolean') a.menuTumu = tumu;
    }, {}).then(function () {
      sonImza = null; menuCiz();
      if (aktifKod === 'daha') ciz(true);
      gorunenOdak('.yan-duzenle, .daha-duzenle');
    });
  }
  function menuDuzenle() {
    var ilkTumu = menuTumu(), tumu = ilkTumu, ilk = sabitler(), sec = ilk.slice();
    var serit = el('ul', { class: 'md-serit', 'aria-label': 'Menünde duranlar', tabindex: '0' }), liste = el('div', { class: 'md-liste' });
    var secilir = sirali().filter(function (e) { return TEMEL.indexOf(e.kod) < 0 && !e.eylem; });
    function seritCiz(son) {
      var onceki = serit.scrollLeft;
      ui.bosalt(serit);
      sirali().filter(function (e) { return TEMEL.indexOf(e.kod) >= 0 || tumu || sec.indexOf(e.kod) >= 0; }).forEach(function (e) {
        var o = el('li', { class: 'md-oge' + ui.obekRenk(bolumAdi(e)) }, ui.simge(e.simge || 'bilgi', { boyut: 20 }), el('span', e.ad));
        serit.appendChild(o);
        if (e.kod === son) onceki = Math.max(0, o.offsetLeft - serit.offsetLeft - 16);
      });
      serit.scrollLeft = onceki;
    }
    function satir(e) {
      var acik = sec.indexOf(e.kod) >= 0;
      return el('div', { class: 'md-satir' + ui.obekRenk(bolumAdi(e)), onclick: function (ev) { if (!ev.target.closest('.anahtar')) this.querySelector('.anahtar').click(); } }, ui.simge(e.simge || 'bilgi', { boyut: 22 }), el('span', e.ad),
        ui.anahtar({ acik: acik, etiket: e.ad + ' menümde dursun', degisti: function (v) {
          sec = sec.filter(function (k) { return k !== e.kod; }); if (v) sec.push(e.kod);
          seritCiz(v ? e.kod : null);
        } }));
    }
    var ilgisiz = secilir.filter(ilgisizMi);
    bolumle(secilir.filter(function (e) { return !ilgisizMi(e); })).concat(ilgisiz.length ? [{ ad: 'Sınavınla ilgisi olmayanlar', ogeler: ilgisiz }] : []).forEach(function (b) {
      var L = b.ogeler.filter(function (e) { return !e.eylem; });
      if (L.length) liste.appendChild(el('section', { class: 'md-obek', 'aria-label': b.ad }, el('h3', { class: 'daha-baslik' }, b.ad), el('div', { class: 'md-izgara' }, L.map(satir))));
    });
    function tumuUygula() { if (tumu) liste.setAttribute('inert', ''); else liste.removeAttribute('inert'); liste.classList.toggle('md-pasif', tumu); seritCiz(); }
    var p = ui.pencere({ baslik: 'Menümü düzenle', genis: true, icerik: [
      el('div', { class: 'md-ust' }, el('p', { class: 'md-etiket' }, 'Menünde duranlar'), serit),
      el('p', { class: 'ikincil' }, 'İlk altı ekran hep durur. Açtıkların menünde, telefonda “Daha”nın en üstünde görünür. Kapattığın ekran silinmez, “Tüm ekranlar”da kalır.'),
      el('div', { class: 'ayar-satir' }, el('div', el('span', 'Bütün ekranlar menümde dursun'), el('small', 'Açıkken seçmen gerekmez.')),
        ui.anahtar({ acik: tumu, etiket: 'Bütün ekranlar menümde dursun', degisti: function (v) { tumu = v; tumuUygula(); } })),
      liste
    ], eylemler: [{ ad: 'Vazgeç', tur: 'sade' }, { ad: 'Bitti', tur: 'ana', deger: 'bitti' }] });
    tumuUygula();
    p.bitti.then(function (d) {
      var ac = sec.filter(function (k) { return ilk.indexOf(k) < 0; }), kapat = ilk.filter(function (k) { return sec.indexOf(k) < 0; }), t = tumu !== ilkTumu;
      if (!ac.length && !kapat.length && !t) return;
      if (d !== 'bitti') { ui.bildir('Menün aynı kaldı. Değiştirmek için “Bitti”ye bas.'); return; }
      menuYaz(ac, kapat, t ? tumu : null).then(function () {
        ui.bildir('Menün değişti.', { geriAl: function () { menuYaz(kapat, ac, t ? ilkTumu : null).then(function () { ui.bildir('Menün eski hâline döndü.'); }); } });
      });
    });
  }
  function duzenleDugme(sinif) { return el('button', { type: 'button', class: sinif, title: 'Menümü düzenle', onclick: menuDuzenle }, ui.simge('kalem', { boyut: 20 }), el('span', 'Menümü düzenle')); }
  function tumDugme(sinif, adet) {
    var acik = tumAcik();
    return el('button', {
      type: 'button', class: sinif, 'aria-expanded': acik ? 'true' : 'false', 'aria-controls': sinif === 'yan-oge yan-tum' ? 'yanTum' : 'dahaTum',
      onclick: function () { CM.veri.hizli.koy('menuAcik', !tumAcik()); sonImza = null; menuCiz(); if (aktifKod === 'daha') ciz(true); gorunenOdak(/daha-tum/.test(sinif) ? '.daha-tum, .yan-tum' : '.yan-tum, .daha-tum'); }      // odak basılan düğmenin kendi eşinde kalır
    }, ui.simge('liste', { boyut: 20 }), el('span', 'Tüm ekranlar' + (adet ? ' (' + adet + ')' : '')));
  }

  function menuCiz() {
    if (!yanEl) return;
    /* Menü yeniden kurulurken kaydırma yeri korunur (13.12: bir yere basınca menü en üste atıyordu); seçilen öğe görünmüyorsa yalnız ona kadar kaydırılır. */
    var kaydir = [yanEl, yanEl.parentNode, yanEl.parentNode && yanEl.parentNode.parentNode].filter(function (x) { return x && x.nodeType === 1; }).map(function (x) { return [x, x.scrollTop]; });
    ui.bosalt(yanEl); ui.bosalt(altEl);
    sonImza = imza(); menuSon = menuIz();
    if (menuTumu()) {
      var ana = sirali('ana'), daha = sirali('daha');
      ana.forEach(function (e) { yanEl.appendChild(menuOgesi(e, 'yan-oge')); });
      bolumle(daha).forEach(function (b) {
        yanEl.appendChild(el('p', { class: 'yan-grup' }, b.ad));
        b.ogeler.forEach(function (e) { yanEl.appendChild(menuOgesi(e, 'yan-oge')); });
      });
    } else {
      var sb = sadeBolum();
      sb.ust.forEach(function (e) { yanEl.appendChild(menuOgesi(e, 'yan-oge')); });
      if (sb.kalan.length) {
        yanEl.appendChild(tumDugme('yan-oge yan-tum', sb.kalan.length));
        if (tumAcik()) {
          var kutu = el('div', { id: 'yanTum', class: 'yan-tum-liste' });
          bolumle(sb.kalan).forEach(function (b) {
            kutu.appendChild(el('p', { class: 'yan-grup' }, b.ad));
            b.ogeler.forEach(function (e) { kutu.appendChild(menuOgesi(e, 'yan-oge')); });
          });
          yanEl.appendChild(kutu);
        }
      }
    }
    yanEl.appendChild(duzenleDugme('yan-oge yan-duzenle'));
    var a = altListe();
    a.ogeler.forEach(function (e) { altEl.appendChild(menuOgesi(e, 'alt-oge')); });
    if (a.daha) altEl.appendChild(el('a', { href: '#/daha', class: 'alt-oge', 'aria-current': (aktifKod === 'daha' || (aktifKod && !altta(aktifKod))) ? 'page' : null }, ui.simge('daha'), el('span', 'Daha')));
    altEl.style.setProperty('--n', String(a.ogeler.length + (a.daha ? 1 : 0)));
    kaydir.forEach(function (k) { if (k[1]) k[0].scrollTop = k[1]; });
    var sec = yanEl.querySelector('[aria-current="page"]');
    if (sec && sec.scrollIntoView) { try { sec.scrollIntoView({ block: 'nearest' }); } catch (e) { /* yok say */ } }
  }

  /* Eski kullanıcı korunur: bu karar daha önce verilmediyse, kayıtlı (veri dolu) profilde uzun menü açık kalır; yeni profilde sade menü gelir. */
  function veriDolu() {
    var p = CM.veri.al('profil', null);
    if (p && (p.kurulum || p.program)) return true;
    return ['testler', 'denemeler', 'konular', 'videolar', 'yanlislar', 'notlar', 'gunler'].some(function (k) {
      var x = CM.veri.al(k, null);
      return x && (Array.isArray(x) ? x.length > 0 : typeof x === 'object' && Object.keys(x).length > 0);
    });
  }
  function menuKarari() {
    if (ayarlar().menuKarar === 1) return Promise.resolve();
    var dolu = veriDolu();
    return CM.veri.degistir('ayarlar', function (a) { if (a.menuKarar !== 1) { a.menuKarar = 1; if (typeof a.menuTumu !== 'boolean') a.menuTumu = dolu; } }, {});
  }

  /* Bugün ekranı kararı (S1, 20.12), menü kararıyla aynı kural: karar bir kez verilir. Kayıtlı (veri dolu) profilde bugunTumu=true (ekran aynen kalır,
     bugunEski=true: ekrana ek satır konmaz, anahtar Ayarlar › Görünüm'dedir); yeni profilde sade. Daha önce bilerek seçilmiş bugunTumu'na dokunulmaz. */
  function bugunKarari() {
    if (ayarlar().bugunKarar === 1) return Promise.resolve();
    var dolu = veriDolu();
    return CM.veri.degistir('ayarlar', function (a) {
      if (a.bugunKarar === 1) return;
      a.bugunKarar = 1;
      if (typeof a.bugunTumu !== 'boolean') { a.bugunTumu = dolu; if (dolu) a.bugunEski = true; }
    }, {});
  }

  /* Renk seçeneği kararı, profil başına bir kez. 19.12: masanın kendi rengi lavanta. Rengini kendi seçmemiş eski profil (18.12'de "klasik"te
     bırakılan ya da o günden beri hiç açılmamış olan) bir kez lavantaya geçer ve küçük bir notla duyurulur (adnotu.js · renkYeni); bilerek seçilmiş
     renge (klasik dahil) dokunulmaz. Yeni profilde ayar yazılmaz: lavanta ile başlar, rengi kurulumda seçer. */
  function renkKarari() {
    var R = CM.renk, a0 = ayarlar();
    if (!R || (a0.renkKarar === 1 && (a0.renkGecis === 1 || !R.gecis))) return Promise.resolve();
    var dolu = veriDolu(), gorunen = CM.veri.hizli.al('renk', null);
    return CM.veri.degistir('ayarlar', function (a) {
      if (a.renkKarar !== 1) {
        a.renkKarar = 1;
        if (!R.gecerli(a.renk) && dolu) { a.renk = R.gecerli(gorunen) ? gorunen : R.VARSAYILAN; a.renkSistem = 1; if (a.renk === R.ESKI) a.renkEski = 1; else if (a.renk === R.VARSAYILAN) a.renkYeni = 1; }   // renkSistem: rengi sistem verdi, kişi seçmedi (ayarpaylas.js bunu başka cihaza yazmaz)
      }
      if (R.gecis) R.gecis(a);
    }, {});
  }

  /* Ekran başlığının yanına "?" yardımı (CM.rehber.EKRAN'da kaydı olan ekranlarda). */
  function yardimKur(kod) {
    var eski = document.getElementById('yardimKap');
    if (eski && eski.parentNode) eski.parentNode.removeChild(eski);
    var y = ui.yardim ? ui.yardim(kod) : null;
    if (!y || !baslikEl.parentNode) return;
    y.id = 'yardimKap';
    baslikEl.parentNode.insertBefore(y, baslikEl.nextSibling);
  }

  /* Telefonda iki satıra düşen başlık kısa adıyla yazılır; ekran okuyucu tam adı okur. */
  function baslikSig(e) {
    baslikEl.removeAttribute('aria-label');
    if (!e.kisaAd || window.innerWidth > 480 || !window.getComputedStyle) return;
    if (baslikEl.offsetHeight < 1.7 * parseFloat(window.getComputedStyle(baslikEl).fontSize)) return;
    baslikEl.textContent = e.kisaAd; baslikEl.setAttribute('aria-label', e.ad);
  }
  /* Telefon yan çevrilip dikleşince ya da yazı boyu değişince başlık yeniden sığdırılır. */
  var basZ = 0;
  window.addEventListener('resize', function () {
    window.clearTimeout(basZ);
    basZ = window.setTimeout(function () {
      var e = aktifKod && ekranlar[aktifKod];
      if (!e || !e.kisaAd || !baslikEl || (baslikEl.textContent !== e.ad && baslikEl.textContent !== e.kisaAd)) return;
      baslikEl.textContent = e.ad; baslikSig(e);
    }, 80);
  });

  function adresCoz() {
    var m = /^#\/([a-z0-9-]+)(?:\/(.*))?$/.exec(window.location.hash || '');
    if (!m) return { kod: 'bugun', param: null };
    var p = null;
    if (m[2]) { try { p = decodeURIComponent(m[2]); } catch (e) { p = m[2]; } }
    return { kod: m[1], param: p };
  }

  function dahaHucre(e) {
    var mg = ui.obekRenk(bolumAdi(e));
    if (e.eylem) return el('button', { type: 'button', class: 'daha-oge' + mg, onclick: e.eylem }, el('span', { class: 'daha-simge' }, ui.simge(e.simge || 'bilgi')), el('span', e.ad));
    return el('a', { href: '#/' + e.kod, class: 'daha-oge' + mg }, el('span', { class: 'daha-simge' }, ui.simge(e.simge || 'bilgi')), el('span', e.ad));
  }
  function dahaHucreTek(e) { return dahaHucre(e); }
  /* Daha · en çok açılanlar ve arama (yalnız sade menüde; "Bütün ekranlar menümde dursun" açıkken Daha aynen kalır). */
  var COK_ESIK = 3, dahaAra = '';
  /* Arama tek harf düzeninde yapılır: "calisma" da "ÇALIŞMA" da "çalışma"yı bulur. */
  var DAHA_HARF = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
  function dahaNorm(m) { return String(m || '').toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, function (h) { return DAHA_HARF[h]; }).replace(/\s+/g, ' ').trim(); }
  /* Ekranın adında geçmeyen ama aranırken yazılan sözler (üstteki "Velimle / Öğretmenimle paylaş" kutusu). */
  var DAHA_EK = { paylas: 'Velime Öğretmenime Velimle Öğretmenimle paylaş veli öğretmen özet',
    /* Günlük sözle arayan da bulsun: aranan şey bir ekranın adı değil, o ekranın içindeki iştir. */
    ayarlar: 'yedek yedekle geri yükle tema karanlık koyu açık renk görünüm yazı boyutu bildirim şifre cihaz cihazlarım eşitleme profil',
    test: 'yanlış yanlış defteri net soru doğru', deneme: 'net', odak: 'sayaç süre kronometre zamanlayıcı mola', bugun: 'sayaç günlük hedef',
    hedef: 'puan net', analiz: 'grafik', tekrar: 'unutma', takvim: 'sınav tarihi başvuru sonuç sınavdan sonra', kilavuz: 'nasıl kullanılır masayı tanı yardım', kaynak: 'kitap soru bankası', notlar: 'not',
    plan: 'program', karne: 'rapor', destek: 'moral stres', rozet: 'ödül', odam: 'oda eşya hediye', video: 'ders videosu' };
  /* Bulunanların sırası (Enter ilkini açar): adı aranan sözün kendisi olan ekran · adında ayrı bir sözcük olarak geçen · adı onunla başlayan · adının içinde geçen ·
     yalnız ek sözlerinde (DAHA_EK) geçen. Eşitlikte, sözü ek sözlerinde tam sözcük olarak taşıyan öne geçer ("oda": Odam, Odak modu'ndan önce); sonra menü sırası. */
  function dahaBul(L, q) {
    function sozcuk(m) { return (' ' + m.replace(/[^a-z0-9]+/g, ' ') + ' ').indexOf(' ' + q + ' ') >= 0; }
    function puan(e) {
      var adlar = [dahaNorm(e.ad), dahaNorm(e.kisaAd)], ek = dahaNorm(DAHA_EK[e.kod]);
      function biri(f) { return adlar.some(f); }
      var p = biri(function (a) { return a === q; }) ? 0 : biri(sozcuk) ? 1 : biri(function (a) { return a.indexOf(q) === 0; }) ? 2 : biri(function (a) { return a.indexOf(q) >= 0; }) ? 3 : ek.indexOf(q) >= 0 ? 4 : 9;
      return p * 2 + (sozcuk(ek) ? 0 : 1);
    }
    return L.map(function (e, i) { return { e: e, p: puan(e), i: i }; }).filter(function (x) { return x.p < 18; }).sort(function (a, b) { return a.p - b.p || a.i - b.i; }).map(function (x) { return x.e; });
  }
  function dahaSay() { var o = CM.veri && CM.veri.hizli ? CM.veri.hizli.al('dahaSay', null) : null; return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
  /* "Zor günler için" kaç kez açıldığıyla öne çıkmaz: telefonu eline alan kişi Daha'yı açınca bu ekranın sık açıldığını görmesin. Kişi kendisi sabitlerse üstte durur. */
  function sayilmaz(kod) { return kod === 'destek' || kod === 'paylas'; }
  function dahaSayEkle(kod) {
    if (kod === 'destek') return;
    try { var o = {}, e = dahaSay(); Object.keys(e).forEach(function (a) { if (typeof e[a] === 'number' && ekranlar[a]) o[a] = e[a]; }); o[kod] = Math.min(9999, (o[kod] || 0) + 1); CM.veri.hizli.koy('dahaSay', o); } catch (x) { /* yok say */ }
  }
  /* Sınavla ilgisi olmayan kutular: KPSS'ye bağlı üç ekran (Kamu ilanları, Merkezî atama, KPSS sık sorulan sorular), başka bir sınava hazırlanan kişide.
     KPSS'de yerlerinde durur. Sınav seçilmediyse hiçbir kutu ayrılmaz. Sabitlenen ya da çok açılan kutu üstte yine görünür. */
  var KPSS_KUTU = ['ilan', 'kadro', 'kpssyardim'];
  function ilgisizMi(e) { var pr = String((CM.veri.al('profil', null) || {}).program || ''); return !!pr && KPSS_KUTU.indexOf(e.kod) >= 0 && pr.indexOf('kpss') !== 0; }
  function dahaCiz(k) {
    var L = sirali().filter(function (e) { return !altta(e.kod); });
    if (menuTumu()) {
      bolumle(L).forEach(function (b) {
        k.appendChild(el('section', { class: 'daha-bolum', 'aria-label': b.ad },
          el('h2', { class: 'daha-baslik' }, b.ad),
          el('div', { class: 'daha-izgara' }, b.ogeler.map(function (e) { return dahaHucre(e); }))));
      });
    } else {
      /* Sade menüde Daha: arama · üstte "Sık kullandıkların" (paylaşım sabit, temel ekranlar, sabitlediklerin, en çok açtıkların) · "Tüm ekranlar".
         En çok açılan ekran üste kısa yol olarak gelir; "Tüm ekranlar"daki yerinden OYNAMAZ. Sınavla ilgisi olmayan kutu "Tüm ekranlar"ın en altında, kapalı durur.
         Hiçbir kutu silinmez. Açılış sayıları ve arama yalnız bu cihazda durur (hızlı ayar dahaSay; yedeğe ve eşitlemeye girmez). */
      var sab = sabitler(), ust = L.filter(function (e) { return TEMEL.indexOf(e.kod) >= 0 || sab.indexOf(e.kod) >= 0; }), kalan = L.filter(function (e) { return ust.indexOf(e) < 0; });
      ust = ust.filter(function (e) { return TEMEL.indexOf(e.kod) >= 0; }).concat(ust.filter(function (e) { return TEMEL.indexOf(e.kod) < 0; }));      // temel ekranlar yan yana, sonra menüye eklenenler
      var say = dahaSay(), cok = kalan.filter(function (e) { return !sayilmaz(e.kod) && say[e.kod] >= COK_ESIK; }).sort(function (a, b) { return say[b.kod] - say[a.kod]; }).slice(0, 4);
      var paylasVar = !!ekranlar.paylas && !ekranlar.paylas.gizli;
      var ara = ui.girdi({ tur: 'search', yer: 'Ekran ara', 'aria-label': 'Ekran ara', autocomplete: 'off', deger: dahaAra }), govde = el('div', { class: 'daha-govde' });
      var bulunan = [];
      var doldur = function () {
        var q = dahaNorm(dahaAra);
        ui.bosalt(govde); bulunan = [];
        if (q) {
          // Bütün görünür ekranlarda aranır: alt çubuktakiler (Bugün, Konular, Testler, Denemeler) de bulunur.
          var B = dahaBul(sirali().filter(function (e) { return e.kod !== 'daha'; }), q);
          bulunan = B;
          govde.appendChild(el('section', { class: 'daha-bolum', 'aria-label': 'Bulunan ekranlar', 'aria-live': 'polite' },
            B.length ? el('div', { class: 'daha-izgara' }, B.map(function (e) { return e.kod === 'paylas' ? dahaHucre({ kod: e.kod, simge: e.simge, ad: 'Velimle / Öğretmenimle paylaş' }) : dahaHucre(e); })) : el('p', { class: 'ikincil' }, 'Bu adla bir ekran yok. Başka bir sözcük dene.')));
          return;
        }
        var ustHucre = (paylasVar ? [el('a', { href: '#/paylas', class: 'daha-oge' + ui.obekRenk('Paylaşım'), 'data-sabit': 'paylas' }, el('span', { class: 'daha-simge' }, ui.simge('paylas')), el('span', 'Velimle / Öğretmenimle paylaş'))] : [])
          .concat(ust.filter(function (e) { return !(paylasVar && e.kod === 'paylas'); }).map(dahaHucreTek))
          .concat(cok.map(dahaHucreTek));
        if (ustHucre.length) govde.appendChild(el('section', { class: 'daha-bolum', 'aria-label': 'Sık kullandıkların' },
          el('h2', { class: 'daha-baslik' }, 'Sık kullandıkların'),
          el('div', { class: 'daha-izgara' }, ustHucre)));
        if (kalan.length) {
          govde.appendChild(el('div', { class: 'daha-bolum' }, tumDugme('daha-tum dugme ikinci', kalan.length)));
          if (tumAcik()) {
            var kutu = el('div', { id: 'dahaTum', class: 'daha-bolum' }), ilgisiz = kalan.filter(ilgisizMi);
            bolumle(kalan.filter(function (e) { return !ilgisizMi(e); })).forEach(function (b) {
              kutu.appendChild(el('section', { class: 'daha-bolum', 'aria-label': b.ad },
                el('h2', { class: 'daha-baslik' }, b.ad),
                el('div', { class: 'daha-izgara' }, b.ogeler.map(dahaHucreTek))));
            });
            if (ilgisiz.length) kutu.appendChild(ui.akordeon('Sınavınla ilgisi olmayanlar (' + ilgisiz.length + ')', el('div', { class: 'daha-izgara' }, ilgisiz.map(dahaHucreTek))));
            govde.appendChild(kutu);
          }
        }
      };
      ara.addEventListener('input', function () { dahaAra = ara.value; doldur(); });
      // Enter: bulunan ilk ekran açılır (tek sonuç için Tab'la kutuya inmek gerekmez).
      ara.addEventListener('keydown', function (ev) { if (ev.key !== 'Enter' || ev.isComposing || !bulunan.length) return; ev.preventDefault(); if (bulunan[0].eylem) bulunan[0].eylem(); else CM.ekran.git(bulunan[0].kod); });
      k.appendChild(el('div', { class: 'daha-bolum daha-ara' }, ara));
      doldur();
      k.appendChild(govde);
    }
    k.appendChild(el('div', { class: 'daha-bolum' }, duzenleDugme('dugme ikinci daha-duzenle')));
    if (!CM.ornekKip && CM.paylasim && CM.paylasim.yapistirCoz) k.appendChild(baglantiYapistir());
    k.appendChild(el('div', { class: 'daha-bolum' },
      CM.sorun ? ui.dugme('Bize yaz', { tur: 'sade', simge: 'konus', tikla: function () { var e = aktifKod; CM.sorun.ac({ ekran: e || '' }); } }) : (CM.oneriAc ? ui.dugme('Bize yaz', { tur: 'sade', simge: 'bilgi', tikla: CM.oneriAc }) : null)));
    if (CM.rol && !CM.ornekKip) k.appendChild(el('div', { class: 'daha-bolum' }, CM.rol.satir()));   // Daha'nın en altı: rol değiştir, her zaman görünür ve açık adlı (22.12)
  }

  /* “Bağlantı yapıştır” (23.12, P9): ek çalışma ya da dinlenme önerisi bağlantısı başka yerde açıldıysa (ör. iPhone'da Safari'de; uygulamadaki masa onu görmez)
     buraya yapıştırılır. Çözülen kod, adresle gelen bağlantıyla AYNI yoldan geçer (gelenOku). Yapıştırılan metin hiçbir yere yazılmaz. */
  var yapistirAcik = false;
  function baglantiYapistir() {
    var girdi = ui.metinAlani({ satir: 3, en: 13000, yer: 'Bağlantıyı buraya yapıştır' });
    girdi.setAttribute('data-yer-yok', '');      // içinde özetin kendisi vardır: yarım yazı diye saklanmaz (yer.js)
    var hata = el('p', { class: 'uyari-satir', role: 'alert', hidden: true });
    function soyle(m) { hata.textContent = m; hata.hidden = false; }
    var ac = ui.dugme('Aç', { tur: 'ikinci', tikla: function () {
      var m = girdi.value.trim();
      if (!m) { soyle('Önce bağlantıyı yapıştır.'); girdi.focus(); return; }
      ac.disabled = true;
      CM.paylasim.yapistirCoz(m).then(function (x) {
        ac.disabled = false;
        if (x.tur === 'p') { soyle('Bu bir özet bağlantısı; veli masasında ya da öğretmen masasında açılır. Buraya ek çalışma ya da dinlenme önerisi bağlantısı yapıştırılır.'); return; }
        yapistirAcik = false;
        if (gelenOku({ tur: x.tur, kod: x.kod })) { CM.olay.yay('gelen', CM.gelen); ciz(false); }
      }, function (e) { ac.disabled = false; soyle(((e && e.mesaj) || 'Bağlantı okunamadı.') + (e && e.kod === 'eksik' ? ' Mesajdaki bağlantının tamamını kopyalayıp yeniden dene.' : '')); });
    } });
    var kutu = el('div', { class: 'yigin sik', hidden: !yapistirAcik }, ui.alan('Bağlantı', girdi), hata, el('div', { class: 'dugmeler' }, ac));
    var dugme = ui.dugme('Bağlantı yapıştır', { tur: 'sade', simge: 'baglanti', tikla: function () {
      yapistirAcik = !yapistirAcik; kutu.hidden = !yapistirAcik; dugme.setAttribute('aria-expanded', String(yapistirAcik));
      if (yapistirAcik) { try { girdi.focus(); } catch (e) { /* yok say */ } }
    } });
    dugme.setAttribute('aria-expanded', String(yapistirAcik));
    return el('div', { class: 'daha-bolum' }, dugme,
      el('p', { class: 'ikincil' }, 'Öğretmeninin ek çalışması ya da velinin dinlenme önerisi başka yerde açıldıysa bağlantısını buraya yapıştır.'), kutu);
  }

  var boyZaman = null;
  function ozetMetni(d) { var s = d.querySelector(':scope > summary'); return s ? s.textContent.trim() : ''; }
  /* .ack (açılır kart) kendi hâlini kendisi hatırlar: js/cekirdek/acilir.js */
  function acikOzetler(kok) { return [].map.call(kok.querySelectorAll('details[open]:not(.ack)'), ozetMetni).filter(Boolean); }
  function acikGeriAc(kok, L) {
    var kalan = L.slice();
    [].forEach.call(kok.querySelectorAll('details:not(.ack)'), function (d) { var i = kalan.indexOf(ozetMetni(d)); if (i >= 0) { d.open = true; kalan.splice(i, 1); } });
  }
  CM.acikBolum = { al: acikOzetler, geriAc: acikGeriAc };
  /* ---------- klavye odağı ve kaydırma: TEK KURAL ----------
     (1) Bir düğmeye basınca sayfa yerinden oynamaz. Tek istisna: odağın verildiği öğe görünmüyorsa (üst çubuk ya da örnek şeridi ile alt menü
         arasında değilse) en az kaydırmayla görünür olur; yeni yer korunanKonum'dur (goster).
     (2) Ekran (bütünü ya da bir parçası) yeniden çizilince odaktaki öğe silinir ve odak sayfanın başına (BODY) düşer. Odak şu sırayla geri verilir (odakSec):
         ekranın açıkça verdiği hedef (kendi focus() çağrısı ya da CM.ekran.goster) · AYNI kaydın aynı düğmesi (iz, kaydın kimliğini taşır: [data-id]) ·
         aynı yerde duran eşi (adı değişen düğme) · sekme sırasında ardından ve önünden gelenler (aynı kart, aynı liste) · ekran başlığı.
         Basılan düğmenin yerinden bir ekran boyundan uzaktaki öğeye asla gidilmez.
     (3) Ekran bilerek bir yere götürüyorsa (Konular "Devam et", testin başı ve sonu) CM.ekran.goster / CM.ekran.basa kullanır; kabuk bunu geri almaz.
     İz, odak ekrana her girdiğinde ve düğmeye her basıldığında alınır (odakIzle). Ekran içeriği değişince tek yerde bakılır (oturt). */
  var korunanKonum = 0, sonIz = null, sonBasis = 0, istek = null, oturtBekliyor = false;
  var ODAK_SEC = 'a[href], button, input, select, textarea, summary, [tabindex]';
  /* Görünür mü? checkVisibility yalnız stile bakar; yer ölçtürmez. (getClientRects her dokunuşta bütün düğmeleri yeniden yerleştiriyordu: uzun listede takılma, 26.12.) */
  function gorunurMu(x) { return x.checkVisibility ? x.checkVisibility() : x.getClientRects().length > 0; }
  function odakListe() {
    return [].filter.call(kap ? kap.querySelectorAll(ODAK_SEC) : [], function (x) { return !x.disabled && x.type !== 'hidden' && gorunurMu(x); });
  }
  function kayitKimlik(x) { var k = x.closest ? x.closest('[data-id]') : null; return k && kap.contains(k) ? k.getAttribute('data-id') : null; }
  function odakImza(x) {
    return x.id ? '#' + x.id : x.tagName + '|' + (x.getAttribute('href') || '') + '|' + (x.getAttribute('data-bt') || '') + '|' + (kayitKimlik(x) || '') + '|' + String(x.getAttribute('aria-label') || x.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  }
  function belgeYeri(x) { var r = x.getBoundingClientRect(); return { x: r.left, y: r.top + window.scrollY }; }
  function odakAl() {
    var a = document.activeElement;
    if (!kap || !a || a === document.body || !kap.contains(a)) return null;
    var L = odakListe(), i = L.indexOf(a), say = {};
    if (i < 0) return { kendi: null, sonra: [], once: [] };
    var izler = L.map(function (x) { var m = odakImza(x), n = say[m] || 0; say[m] = n + 1; return [m, n]; });
    var kayit = kayitKimlik(a), yer = belgeYeri(a);
    return { kendi: izler[i], sonra: izler.slice(i + 1, i + 13), once: izler.slice(Math.max(0, i - 6), i).reverse(), etiket: a.tagName, x: yer.x, y: yer.y,
      kayit: kayit, sira: kayit == null ? 0 : L.filter(function (x) { return kayitKimlik(x) === kayit; }).indexOf(a) };
  }
  /* Görünür aralık: üstte yapışık duranların (üst çubuk, örnek şeridi) altı ile alt menünün üstü. seritli: açık duran bildirim şeridi de sayılır
     (yalnız ekran isterse: bitiş kutusunun başlığı şeridin arkasında kalmasın). */
  function aralik(seritli) {
    var ust = 0, alt = window.innerHeight;
    [baslikEl && baslikEl.parentNode, document.getElementById('ornekSerit')].forEach(function (x) {
      if (!x || !x.getClientRects().length || !/sticky|fixed/.test(window.getComputedStyle(x).position)) return;
      var r = x.getBoundingClientRect(); if (r.top < 4 && r.bottom < window.innerHeight / 2) ust = Math.max(ust, r.bottom);
    });
    [altEl, seritli ? document.querySelector('body > #cmSerit > .serit') : null].forEach(function (x) {
      if (!x || !x.getClientRects().length) return;
      var r = x.getBoundingClientRect(); if (r.top > window.innerHeight / 2 && r.top < alt && /fixed/.test(window.getComputedStyle(x.id === 'altCubuk' ? x : x.parentNode).position)) alt = r.top;
    });
    return { ust: ust, alt: alt };
  }
  var kayBekliyor = false;   // ekran değişiminde kaydırma bir kare sonra yapılır (CM.kay): o karede yeni yer yazılırsa bekleyen kaydırma da ona çevrilir
  function konumKoy(y) {
    window.scrollTo(0, Math.max(0, Math.round(y))); korunanKonum = window.scrollY;
    if (kayBekliyor && CM.kay) CM.kay(korunanKonum, false);
  }
  /* Tek ortak işlev: öğe görünür aralıkta değilse en az kaydırmayla oraya getirilir ve yeni yer korunur. yer:'bas' → öğe aralığın başına alınır. */
  function gosterSimdi(o, s) {
    s = s || {};
    if (!o || !o.getBoundingClientRect || !document.contains(o) || !o.getClientRects().length) return false;
    if (s.odak !== false && document.activeElement !== o && o.focus) { try { o.focus({ preventScroll: true }); } catch (x) { /* yok say */ } }
    if (!kap || !kap.contains(o)) return true;                       // üst çubuk, menü, katman: sayfayla birlikte kaymaz
    var r = o.getBoundingClientRect(), A = aralik(s.serit), pay = 8, dy = 0;
    if (s.yer === 'bas') dy = r.top - A.ust - pay;
    else if (r.height > A.alt - A.ust - 2 * pay) { if (r.top > A.alt - 60 || r.bottom < A.ust + 60) dy = r.top - A.ust - pay; }   // aralıktan büyük öğe: başı görünsün
    else if (r.top < A.ust - 1) dy = r.top - A.ust - pay;
    else if (r.bottom > A.alt + 1) dy = r.bottom - A.alt + pay;
    konumKoy(window.scrollY + (Math.abs(dy) > 1 ? dy : 0));
    return true;
  }
  /* Ekranlar için: CM.ekran.goster(öğe | seçici | işlev, {yer:'bas', odak:false, yakin:true}). Çizim sürerken ya da başka ekrana geçerken de çağrılabilir:
     öğe sayfaya girince uygulanır (en çok 4 sn beklenir). yakin:true → "basılan düğmenin yerine odak ver" isteğidir, bilerek götürme değildir:
     öğe bir ekran boyundan uzaktaysa oraya gidilmez, odak genel kurala göre verilir. */
  function goster(o, s) {
    istek = { o: o, s: s || {}, t: Date.now() };
    oturtIste();
  }
  function uzak(q) { return !!sonIz && sonIz.y != null && Math.abs(belgeYeri(q).y - sonIz.y) > window.innerHeight; }
  function basa() { if (kap) { clearTimeout(boyZaman); kap.style.minHeight = ''; } konumKoy(0); }
  function katmanAcik() { return ui.pencereAcik() || document.body.classList.contains('odak-acik'); }
  function odakSec(iz) {
    var L = odakListe(), harita = {}, h = null, i, x, aday, H = window.innerHeight;
    function yakin(q) { return iz.y == null || Math.abs(belgeYeri(q).y - iz.y) <= H; }
    L.forEach(function (q) { var m = odakImza(q); (harita[m] = harita[m] || []).push(q); });
    if (iz.kendi) h = (harita[iz.kendi[0]] || [])[iz.kendi[1]] || null;                                   // aynı kaydın aynı düğmesi
    if (!h && iz.kayit != null) { x = L.filter(function (q) { return kayitKimlik(q) === iz.kayit; }); h = x[Math.min(iz.sira, x.length - 1)] || null; }   // kayıt duruyor, düğmenin adı değişti
    if (h && !yakin(h)) h = null;
    if (!h && iz.kendi && iz.kayit == null) {                                                              // aynı yerde duran eşi (adı değişen düğme)
      for (i = 0; i < L.length && !h; i++) { x = belgeYeri(L[i]); if (L[i].tagName === iz.etiket && Math.abs(x.y - iz.y) < 4 && Math.abs(x.x - iz.x) < 4) h = L[i]; }
    }
    aday = (iz.sonra || []).concat(iz.once || []);
    for (i = 0; i < aday.length && !h; i++) { x = (harita[aday[i][0]] || [])[aday[i][1]] || null; if (x && yakin(x)) h = x; }   // aynı kartın, aynı listenin sıradaki öğesi
    return h || baslikEl;
  }
  /* Katman, pencere ya da şerit kapanınca: odak ize göre geri verilir (ekran o arada baştan çizilmiş olsa da). Ekran odağı kendisi verdiyse dokunulmaz. */
  function odakVer(iz) {
    if (!iz || !kap) return null;
    if (!odakDustu()) return document.activeElement;
    var h = odakSec(iz);
    gosterSimdi(h, {});
    return h;
  }
  /* Ekran içeriği değiştikten sonra, çizen kodun kendi satırları bitince bir kez çalışır. */
  function oturt() {
    oturtBekliyor = false;
    var is = istek, a = document.activeElement, h = null, basti = Date.now() - sonBasis < 5000; istek = null;
    if (is) {                                                             // ekranın açıkça verdiği hedef
      try { h = typeof is.o === 'function' ? is.o() : typeof is.o === 'string' ? kap.querySelector(is.o) : is.o; } catch (x) { h = null; }
      if (h && !(document.contains(h) && h.getClientRects().length)) h = null;
      if (!h && Date.now() - is.t < 4000) istek = is;                     // öğe henüz sayfada değil (ekran değişiyor, dosya iniyor): içerik gelince yeniden bakılır
      else if (h && !(is.s.yakin && uzak(h)) && gosterSimdi(h, katmanAcik() ? { odak: false, yer: is.s.yer } : is.s)) {
        if (is.s.serit) CM.ekran.seritUstu(h);                            // şerit çizimden sonra çıkar: biraz sonra bir kez daha bakılır
        return;
      }
    }
    if (katmanAcik()) return;
    if (!odakDustu()) {                                                   // ekran odağı kendisi verdi
      if (!basti || !kap.contains(a)) return;
      if (!uzak(a)) { gosterSimdi(a, { odak: false }); return; }
    }
    if (!sonIz) return;
    h = odakSec(sonIz);
    if (basti) gosterSimdi(h, {});                                        // kişi az önce bastı: odak görünür olur
    else { try { h.focus({ preventScroll: true }); } catch (x) { /* yok say */ } }   // kendiliğinden çizim (eşitleme, sayaç): sayfa oynatılmaz
  }
  function oturtIste() { if (oturtBekliyor) return; oturtBekliyor = true; Promise.resolve().then(oturt); }
  /* Odak düştü mü: öğe silindi (BODY) ya da gizlendi (tarayıcı gizlenen öğeden odağı biraz sonra, haber vermeden alır). */
  function odakDustu() { var a = document.activeElement; return !a || a === document.body || !document.contains(a) || (kap.contains(a) && !a.getClientRects().length); }
  function odakIzle() {
    kap.addEventListener('focusin', function () { sonIz = odakAl(); });
    function basildi(e) {
      if (e.type === 'keydown') istek = null;                             // kişi yeni bir tuşa bastı: bekleyen eski istek artık uygulanmaz
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') { if (e.key === 'Tab') sonBasis = 0; return; }
      var iz = odakAl(); if (iz) { sonIz = iz; sonBasis = Date.now(); }
    }
    document.addEventListener('keydown', basildi, true);
    document.addEventListener('click', basildi, true);
    document.addEventListener('pointerdown', function (e) { istek = null; if (!e.target || !e.target.closest || !e.target.closest(ODAK_SEC)) { sonIz = null; sonBasis = 0; } }, true);
    /* Açılır bölüm açılıp kapanınca (içerik yer değiştirir) az önce basılan başlık ekranın dışında kalmasın. */
    kap.addEventListener('toggle', function () {
      setTimeout(function () { var a = document.activeElement; if (a && kap.contains(a) && Date.now() - sonBasis < 2000 && !katmanAcik()) gosterSimdi(a, { odak: false }); }, 0);
    }, true);
    if (window.MutationObserver) new MutationObserver(function () { if (istek || odakDustu()) oturtIste(); }).observe(kap, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  }
  function ciz(yeniden) {
    var a = adresCoz(), e = ekranlar[a.kod];
    if (a.kod === 'daha' && altListe().daha) e = { kod: 'daha', ad: 'Daha', ciz: dahaCiz };
    if (!e) {
      if (a.kod !== 'bugun' && ekranlar.bugun) { window.history.replaceState(null, '', '#/bugun'); return ciz(yeniden); }
      return;
    }
    var param = bekleyenParam !== undefined ? bekleyenParam : a.param;
    bekleyenParam = undefined;
    /* Nereye dönülüyor: geri gelinen ekran kaldığı yerden, menüden ya da bağlantıyla gidilen ekran baştan açılır (yer.js). */
    var eskiKonum;
    if (!yeniden && !tembelGeldi) { if (CM.yer) yerHal = CM.yer.gec(window.scrollY, ileriGidis); else if (aktifKod) konum[aktifKod] = window.scrollY; }
    if (yeniden) eskiKonum = window.scrollY; else if (tembelGeldi) eskiKonum = konum[e.kod] || 0; else if (CM.yer) eskiKonum = yerHal ? yerHal.y : 0; else eskiKonum = ileriGidis ? 0 : (konum[e.kod] || 0);
    tembelGeldi = false; ileriGidis = false; sonKonum = korunanKonum = eskiKonum;
    var odakIz = yeniden && e.kod === aktifKod ? odakAl() : null;      // yeniden çizimde klavye odağı yerinde kalsın (oturt)
    if (odakIz) sonIz = odakIz; else if (!yeniden || e.kod !== aktifKod) sonIz = null;
    if (temizle) { try { temizle(); } catch (x) { console.error(x); } temizle = null; }
    /* Yeniden çizimde (ör. başka cihazdan güncelleme gelince) açık bölümler açık kalsın. */
    var acikBolum = yeniden && e.kod === aktifKod ? acikOzetler(kap) : null;
    /* Yeniden çizimde sayfa boyu bir an kısalıp kaydırma yukarı atmasın: eski boy, içerik oturana kadar korunur. */
    if (yeniden && e.kod === aktifKod) { clearTimeout(boyZaman); kap.style.minHeight = kap.offsetHeight + 'px'; boyZaman = setTimeout(function () { kap.style.minHeight = ''; }, 1500); }
    if (!yeniden && aktifKod !== e.kod && e.grup === 'daha' && e.kod !== 'daha' && !CM.ornekKip) dahaSayEkle(e.kod);   // Daha'nın "Sık kullandıkların" bölümü için (yalnız bu cihazda)
    if (e.kod !== 'daha') dahaAra = '';
    var ayniBaslik = yeniden && e.kod === aktifKod && (baslikEl.textContent === e.ad || (!!e.kisaAd && baslikEl.textContent === e.kisaAd));      // aynı ekranın yeniden çizimi: başlık yerinde kalır, yeniden ölçülmez
    aktifKod = e.kod; aktifParam = param;
    ui.bosalt(kap);
    kap.setAttribute('data-ekran', e.kod);
    if (!ayniBaslik) baslikEl.textContent = e.ad;
    if (baslikEl.parentNode) baslikEl.parentNode.setAttribute('data-ekran', e.kod);   // dar ekranda başlığa yer açmak için (masa.css · .ust[data-ekran])
    yardimKur(e.kod);
    document.title = (e.kod === 'bugun' ? '' : e.ad + ' · ') + 'Masadayım';
    geriEl.hidden = altta(e.kod) || e.kod === 'daha' || !altListe().daha;
    geriEl.setAttribute('aria-label', CM.yer && CM.yer.oncekiVar() ? 'Geri' : 'Daha sayfasına dön');
    if (!ayniBaslik) baslikSig(e);
    if (!yeniden || menuSon !== menuIz()) menuCiz();
    ui.ekranSimge = e.grup === 'ana' ? null : { simge: e.simge, renk: ui.obekRenk(bolumAdi(e)) };
    try {
      var r = e.ciz(kap, param, !!yeniden);
      if (typeof r === 'function') temizle = r;
    } catch (x) {
      console.error(x); if (CM.hataBildir) CM.hataBildir(x);
      ui.bosalt(kap);
      kap.appendChild(ui.bos({ simge: 'uyari', baslik: 'Bu ekran açılamadı', metin: 'Sayfayı yenilemeyi dene. Kayıtların yerinde duruyor.', eylem: { ad: 'Sayfayı yenile', tikla: function () { window.location.reload(); } } }));
    }
    if (acikBolum && acikBolum.length) acikGeriAc(kap, acikBolum);
    if (!yeniden && CM.kay) { window.scrollTo(0, eskiKonum); CM.kay(eskiKonum, false); kayBekliyor = true; requestAnimationFrame(function () { kayBekliyor = false; }); } else window.scrollTo(0, eskiKonum);
    if (yeniden) requestAnimationFrame(function () { if (Math.abs(window.scrollY - korunanKonum) > 2) window.scrollTo(0, korunanKonum); });
    else if (CM.yer) CM.yer.gir(yerHal, konumKoy);
    if (!ilkCizim && !yeniden) { try { baslikEl.focus({ preventScroll: true }); } catch (x) { /* yok say */ } }
    oturtIste();
    ilkCizim = false;
    CM.olay.yay('ekran', e.kod);
  }

  CM.ekran = {
    /* kaydet({kod, ad, kisaAd, simge, sira, grup:'ana|daha', ciz(kap, param), gizli}) */
    kaydet: function (e) {
      if (!e || !e.kod || typeof e.ciz !== 'function') throw new Error('CM.ekran.kaydet: kod ve ciz gerekli.');
      e.grup = e.grup || 'daha';
      ekranlar[e.kod] = e;
      if (basladi) { menuCiz(); if (adresCoz().kod === e.kod && aktifKod !== e.kod) ciz(false); }
    },
    var: function (kod) { return !!ekranlar[kod]; },
    liste: function () { return sirali(); },
    aktif: function () { return aktifKod; },
    param: function () { return aktifParam; },
    /* git('test') · git('konu', 'kpss-tarih') (adrese yazılır) · git('test', {ders:'…'}) (yalnız belleğe) */
    git: function (kod, param) {
      if (!ekranlar[kod] && kod !== 'daha') return false;
      var adres = '#/' + kod + (typeof param === 'string' && param ? '/' + encodeURIComponent(param) : '');
      bekleyenParam = param && typeof param === 'object' ? param : undefined;
      ileriGidis = true;
      if (window.location.hash === adres) ciz(false); else window.location.hash = adres;
      return true;
    },
    /* Açık ekranı baştan çizer (kaydırma konumu korunur). */
    yenile: function () { if (basladi && aktifKod) ciz(true); },
    /* Katman ya da pencere açılırken odağın izini alır, kapanınca geri verir (ekran o arada baştan çizilmiş olsa da). */
    odakAl: odakAl, odakVer: odakVer,
    /* Ekran bilerek bir yere götürüyorsa: goster(öğe | seçici | işlev, {yer:'bas', odak:false}) · basa() sayfayı başa alır. Kabuk bunları geri almaz. */
    goster: goster, basa: basa,
    /* Odak verilen öğe açık duran bildirim şeridinin arkasında kalıyorsa sayfa o kadar kaydırılır (dar ekranda bitiş kutusunun üç satırlık başlığı).
       Az önce bir pencere kapandıysa tarayıcı eski kaydırma yerini biraz sonra geri yükler (gece "Bu kayıt dünün mü?" sorusu): odak hâlâ oradaysa bir kez daha bakılır. */
    seritUstu: function (o, ikinci) {
      if (!o || !kap || !kap.contains(o)) return;
      gosterSimdi(o, { odak: false, serit: true });
      if (!ikinci) setTimeout(function () { if (document.activeElement === o) CM.ekran.seritUstu(o, true); }, 300);
    },
    dahaCiz: dahaCiz,          // Daha sayfasının çizimi (denemeler doğrudan çağırır)
    baslik: function (metin) { if (baslikEl) baslikEl.textContent = metin; }
  };

  /* ---------- sonradan inen ekranlar (hız, madde 18 · 20.12) ----------
     Bu ekranların adı, simgesi ve adresi açılışta bilinir (menü, derin bağlantı, arama eskisi gibi çalışır); kodu ilk açılışta iner.
     Kural: buraya yalnız açılışta başka iş yapmayan (olay dinlemeyen, başka dosyaya işlev vermeyen) ekranlar girer.
     bosta:true → açılış bittikten sonra boş anda kendiliğinden de iner (arka planda yenileme yapan ilan ve atama). sw.js önbellek listesinde dururlar. */
  var sonKonum = 0, TEMBEL = [
    { kod: 'nasil', dosya: 'js/cekirdek/nasil.js', ad: 'Nasıl kullanılır?', kisaAd: 'Nasıl?', simge: 'soru', sira: 980 },
    { kod: 'pano', dosya: 'js/ogrenci/pano.js', ad: 'Soru panosu', kisaAd: 'Pano', simge: 'konus', sira: 140, bolum: 'Paylaşım', yasGizli: true },
    { kod: 'kagit', dosya: 'js/ogrenci/kagit.js', ad: 'Kâğıt masa', kisaAd: 'Kâğıt', simge: 'liste', sira: 59, bolum: 'Çalışma' },
    { kod: 'hedef', dosya: 'js/ogrenci/hedef.js', ad: 'Hedef', simge: 'hedef', sira: 90 },
    { kod: 'odev', dosya: 'js/ogrenci/odev.js', ad: 'Ek çalışmalar', simge: 'odev', sira: 120 },
    { kod: 'tani', dosya: 'js/ogrenci/tani.js', ad: 'Masayı tanı', kisaAd: 'Tanı', simge: 'pusula', sira: 985, bolum: 'Yardım' },
    { kod: 'notlar', dosya: 'js/ogrenci/notlar.js', ad: 'Notlar', simge: 'not', sira: 100 },
    { kod: 'sonra', dosya: 'js/ogrenci/sonra.js', ad: 'Sınavdan sonra', simge: 'bayrak', sira: 128 },
    { kod: 'ilan', dosya: 'js/ogrenci/ilan.js', ad: 'Kamu ilanları', kisaAd: 'İlanlar', simge: 'ilan', sira: 130, bosta: true, lgsGizli: true },
    { kod: 'kadro', dosya: 'js/ogrenci/kadro.js', ad: 'Merkezî atama', kisaAd: 'Atama', simge: 'bina', sira: 131, bosta: true, lgsGizli: true }
  ], inenler = {};
  /* Soru panosu kime açık? (22.12) LGS'de, 18 yaşından küçükte ve yaşını belirtmeyende kapalı. "Küçüğüm" deyip sonradan değiştirene 30 gün sonra açılır:
     yanlış işaretleyen ya da bu arada 18'ini dolduran dışarıda kalmaz, meraktan değiştiren çocuk hemen giremez. → null (açık) | nedeni (ekranda yazar)
     Aynı ölçü paylaşımda ve cihaz bağlamada da geçerlidir (CM.kucukMu, veri.js); günü (yasDegisti) veri.js yazar: yedekten ve eşitlemeden gelen değişikliği de. */
  CM.panoKapali = function (p) {
    p = p || {};
    if (p.program === 'lgs' || p.on8Alti !== false) return 'Soru panosu 18 yaş üstü içindir.';
    var T = ui.tarih, g = p.yasDegisti, a = /^\d{4}-\d{2}-\d{2}$/.test(g || '') ? T.ekle(g, 30) : null;
    return a && T.bugun() < a ? 'Yaş bilgini ' + T.trTarih(g, { yil: true }) + ' günü değiştirdin. Soru panosu ' + T.trTarih(a, { yil: true }) + ' günü açılır.' : null;
  };
  function tembelIndir(t) {
    if (!inenler[t.kod]) inenler[t.kod] = new Promise(function (coz, ret) {
      var s = document.createElement('script'); s.src = CM.KOK + t.dosya;
      s.onload = function () { coz(); };
      s.onerror = function () { delete inenler[t.kod]; if (s.parentNode) s.parentNode.removeChild(s); ret(new Error('inmedi')); };
      document.head.appendChild(s);
    });
    return inenler[t.kod];
  }
  TEMBEL.forEach(function (t) {
    var e = { kod: t.kod, ad: t.ad, kisaAd: t.kisaAd, simge: t.simge, sira: t.sira, grup: 'daha', gizli: !!t.yasGizli, tembel: true };   // yasGizli: 18 yaş üstü olduğu kesin değilse (on8Alti !== false) başta gizli
    if (t.bolum) e.bolum = t.bolum;
    e.ciz = function (k, param) {
      if (!inenler[t.kod] && !(param && typeof param === 'object') && CM.otoGuncel && CM.otoGuncel.simdi && CM.otoGuncel.simdi()) return;   // yeni sürüm bekliyor: bu ekran doğrudan yeni sürümle açılır
      var konumu = sonKonum, bekle = el('p', { class: 'ikincil', role: 'status', hidden: true }, 'Açılıyor…'), z = setTimeout(function () { bekle.hidden = false; }, 300);
      k.appendChild(bekle);
      function tekrar() { if (aktifKod !== t.kod) return; aktifKod = null; konum[t.kod] = konumu; bekleyenParam = param; tembelGeldi = true; ciz(false); }
      tembelIndir(t).then(tekrar, function () {
        if (aktifKod !== t.kod) return;
        ui.bosalt(k);
        k.appendChild(ui.bos({ simge: 'uyari', baslik: 'Bu ekran henüz inmedi', metin: 'İnternete bağlanınca yeniden dene. Kayıtların yerinde duruyor.', eylem: { ad: 'Yeniden dene', tikla: tekrar } }));
      });
      return function () { clearTimeout(z); };
    };
    CM.ekran.kaydet(e);
    /* LGS'de ilan ve atama menüde durmaz (gerçek dosyadaki kuralın aynısı, dosya inene kadar). */
    if (t.lgsGizli || t.yasGizli) CM.olay.dinle('ekran', function () {
      if (ekranlar[t.kod] !== e) return;
      var pr = CM.veri.al('profil', null) || {};
      var gizle = t.yasGizli ? !!CM.panoKapali(pr) : (pr.program || '') === 'lgs';
      if (e.gizli !== gizle) { e.gizli = gizle; CM.ekran.kaydet(e); }
    });
  });
  CM.ekran.tembelDosyalar = function () { return TEMBEL.map(function (t) { return t.dosya; }); };
  CM.olay.dinle('acilis-bitti', function () {
    var isle = function () {
      if (CM.otoGuncel && CM.otoGuncel.bekliyor && CM.otoGuncel.bekliyor()) return;   // yeni sürüm bekliyor: yeni dosya eski sayfaya önden indirilmez
      TEMBEL.filter(function (t) { return t.bosta; }).reduce(function (s, t) { return s.then(function () { return tembelIndir(t); }); }, Promise.resolve()).then(function () {
        var var_ = false; try { var_ = !!(CM.ilanYaklasan && CM.ilanYaklasan(7).length); } catch (x) { /* yok say */ }
        if (var_ && aktifKod === 'bugun' && !ui.pencereAcik() && !yaziliyor()) CM.ekran.yenile();   // izlenen ilanın yaklaşan son günü Bugün'e gelsin
      }, function () { /* internet yok: ekran açılınca yeniden denenir */ });
    };
    if (window.requestIdleCallback) window.requestIdleCallback(isle, { timeout: 4000 }); else setTimeout(isle, 1500);
  });

  /* ---------- gelen bağlantılar: #odev=<kod> · #oneri=<kod> ---------- */
  /* hazir: “Bağlantı yapıştır”dan gelen çözülmüş {tur, kod}; verilmezse adres okunur. İkisi de aynı yerden devam eder. */
  function gelenOku(hazir) {
    // Adres çözümü tek yerde: CM.paylasim.adrestenOku (yüzde kodlamasını ve boşlukları da temizler).
    var g = hazir || (CM.paylasim && CM.paylasim.adrestenOku ? CM.paylasim.adrestenOku(window.location.hash || '') : null), m;
    if (g) m = [null, g.tur, g.kod];
    else if (!CM.paylasim || !CM.paylasim.adrestenOku) m = /^#(odev|oneri)=(.+)$/.exec(window.location.hash || '');
    if (!m || (m[1] !== 'odev' && m[1] !== 'oneri')) return false;
    CM.gelen = { tur: m[1], kod: m[2] };
    var hedef = m[1] === 'odev' && ekranlar.odev ? 'odev' : 'bugun';
    try { window.history.replaceState(null, '', window.location.pathname + window.location.search + '#/' + hedef); } catch (e) { window.location.hash = '#/' + hedef; }
    return true;
  }

  /* ---------- ana ekrana ekleme ---------- */
  var ua = navigator.userAgent || '';
  CM.kur = {
    istem: null,
    tanitim: false,   // bu oturumda tanıtım gösterildi (kurdavet.js: tanıtımın hemen ardından davet çıkmaz)
    ic: (function () { try { return CM.ortam ? CM.ortam().ic : null; } catch (e) { return null; } })(),   // bir uygulamanın kendi penceresi (Instagram vb.): orada "Ana ekrana ekle" yok
    ios: /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1),
    kurulu: function () {
      return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    },
    /* Tarayıcının kurulum penceresini açar (yalnız destekleyen tarayıcılarda). Promise<bool> */
    iste: function () {
      var i = CM.kur.istem; if (!i) return Promise.resolve(false);
      CM.kur.istem = null;
      try { var ps = i.prompt(); if (ps && ps.catch) ps.catch(function () { /* yok say */ }); return i.userChoice.then(function (c) { return c && c.outcome === 'accepted'; }, function () { return false; }); } catch (e) { return Promise.resolve(false); }
    }
  };
  window.addEventListener('beforeinstallprompt', function (o) { o.preventDefault(); CM.kur.istem = o; CM.olay.yay('kur', true); });
  window.addEventListener('appinstalled', function () {
    CM.kur.istem = null;
    if (CM.veri && CM.veri.al) CM.veri.degistir('ilkGun', function (g) { g.anaEkran = true; }, {});
    CM.olay.yay('kur', false);
  });

  /* ---------- service worker: yeni sürüm kendiliğinden etkinleşir ---------- */
  var SW_VAR = ('serviceWorker' in navigator) && /^https?:$/.test(window.location.protocol);
  var OTO_ANAHTAR = 'cm-oto-yenileme';
  /* Açılış sahnesinden ÖNCE: yeni sürüm varsa kurulmasını bekler ve sayfayı bir kez sessizce yeniler.
     Döngü olmaz: yenileme anı sessionStorage'a yazılır, 60 sn içinde ikinci kez yenilenmez; yazılamıyorsa hiç yenilenmez.
     Yalnız sayfa yenilenir; yerel kayıtlara (IndexedDB) dokunulmaz. Söz her zaman çözülür (ağ yoksa en çok 3 sn). */
  function surumDenetle() {
    if (!SW_VAR || !navigator.serviceWorker.controller) return Promise.resolve();
    // 06-10'dan sonra sayfa zaten ağdan, son hâliyle gelir; bekleme ve ek yenileme yok (yalnız eski önbellekli sürümden geçişte gerekir).
    if (CM.AG_ONCE) { navigator.serviceWorker.getRegistration(CM.KOK).then(function (k) { if (k) return k.update(); }).catch(function () { }); return Promise.resolve(); }
    var once = 0;
    try { once = +window.sessionStorage.getItem(OTO_ANAHTAR) || 0; } catch (e) { return Promise.resolve(); }
    if (Date.now() - once < 60000) return Promise.resolve();
    return new Promise(function (coz) {
      var bitti = false, z;
      function son() { if (bitti) return; bitti = true; clearTimeout(z); coz(); }
      function yenile() {
        if (bitti) return;
        try { window.sessionStorage.setItem(OTO_ANAHTAR, String(Date.now())); } catch (e) { son(); return; }
        bitti = true; clearTimeout(z); window.location.reload();
      }
      navigator.serviceWorker.addEventListener('controllerchange', yenile);
      z = setTimeout(son, 3000);
      navigator.serviceWorker.getRegistration(CM.KOK).then(function (kayit) {
        if (!kayit) return son();
        return kayit.update().then(function () {
          if (bitti) return;
          if (kayit.installing || kayit.waiting) { clearTimeout(z); z = setTimeout(son, 12000); return; }   // kuruluyor: controllerchange beklenir
          // Yeni sürüm bu sayfa yüklenirken çoktan etkinleşmiş olabilir: sayfanın sürümüne ait önbellek yoksa sayfa eskidir.
          if (!window.caches) return son();
          return window.caches.has(CM.SURUM).then(function (var_) { if (var_) son(); else yenile(); });
        });
      }).catch(son);
    });
  }
  function swKur() {
    if (!SW_VAR) return;
    var vardi = !!navigator.serviceWorker.controller, serit = document.getElementById('surumSerit');
    navigator.serviceWorker.register(CM.KOK + 'sw.js', { scope: CM.KOK, updateViaCache: 'none' }).then(function (kayit) {
      CM.swKayit = kayit;
      document.addEventListener('visibilitychange', function () { if (!document.hidden) { try { kayit.update().catch(function () { }); } catch (e) { /* yok say */ } } });
    }).catch(function () { /* çevrimdışı desteği kurulamadı; uygulama yine çalışır */ });
    // Uygulama açıkken gelen yeni sürüm: çalışma yarıda kesilmez; şerit çıkar, kullanıcı hazır olunca yeniler.
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!vardi || !serit || !serit.hidden || CM.otoGuncel) return;   // otoguncel.js güvenli anda sessizce yeniler; saklanamayan kayıt yüzünden yenileyemiyorsa şeridi kayitkoru.js gösterir
      // Sayfa zaten yayındaki sürümse (önce ağ ile geldi) şerit gereksiz: yalnız sayfa gerçekten eskiyse göster.
      fetch(CM.KOK + 'js/cekirdek/surum.js', { cache: 'no-cache' }).then(function (y) { return y.text(); }).then(function (t) {
        if (t.indexOf("'" + CM.SURUM + "'") < 0) seritGoster();
      }).catch(function () { });
    });
    function seritGoster() {
      if (!serit.hidden) return;
      ui.bosalt(serit);
      serit.appendChild(el('span', 'Yeni sürüm hazır.'));
      serit.appendChild(el('button', { type: 'button', class: 'dugme ana', onclick: function () { this.disabled = true; window.location.reload(); } }, 'Yenile'));
      serit.hidden = false;
    }
  }

  /* ---------- gün değişimi ---------- */
  var gunAnahtar = null;
  function gunDenetle() {
    var g = ui.tarih.bugun();
    if (gunAnahtar === null) { gunAnahtar = g; return; }
    if (g === gunAnahtar) return;
    gunAnahtar = g;
    CM.olay.yay('gun', g);
    if (!ui.pencereAcik()) CM.ekran.yenile();
  }
  function geceyiKur() {
    var n = new Date(), y = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 2);
    setTimeout(function () { gunDenetle(); geceyiKur(); }, Math.min(y - n, 2147483000));
  }

  function yaziliyor() {
    var a = document.activeElement;
    return (!!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || !!(CM.yarimYazi && CM.yarimYazi());      // odak başka yere geçmiş olsa da yazılıp kaydedilmemiş metin durur
  }

  /* Örnek masa kayıtları: yalnız ?ornek= kipinde iner. İnemezse boş örnek masa yerine normal adrese dönülür. */
  function ornekYukle() {
    return new Promise(function (coz, ret) {
      var s = document.createElement('script'); s.src = CM.KOK + 'js/ogrenci/ornekmasa.js'; s.onload = coz; s.onerror = ret; document.head.appendChild(s);
    }).then(function () { return CM.ornekDoldur(); }).catch(function () { CM.ornekCik(); });
  }
  function basla() {
    kap = document.getElementById('ekranKap'); baslikEl = document.getElementById('ekranBaslik');
    yanEl = document.getElementById('yanMenu'); altEl = document.getElementById('altCubuk'); geriEl = document.getElementById('geriDugme');
    if (!kap || !baslikEl) return;
    odakIzle();
    if (CM.rol && CM.rol.yonleniyor) return;   // ana ekrandaki uygulama veli sayfasına ya da öğretmen ekranına yönleniyor (js/cekirdek/rol.js): masa hiç çizilmez
    geriEl.addEventListener('click', function () { if (CM.yer && CM.yer.oncekiVar()) { window.history.back(); return; } if (!CM.ekran.git('daha')) CM.ekran.git('bugun'); });      // nereden gelindiyse oraya
    document.addEventListener('click', function (o) {      // açık ekranın menü öğesine yeniden basıldı: başa döner
      var a = o.target && o.target.closest ? o.target.closest('a[href^="#/"]') : null;
      if (!a || !basladi || o.defaultPrevented || o.button || o.ctrlKey || o.metaKey || o.shiftKey || a.getAttribute('href') !== (window.location.hash || '#/bugun')) return;
      o.preventDefault(); basa();
    });

    /* Karşılama sayfası, açılış sahnesinden ÖNCE, her cihazda bir kez (06.12: mevcut kullanıcılar da bir kez görür). */
    function karsilama() {
      var h = CM.veri.hizli;
      /* İnceleme kipi: yalnız adreste ?karsilama varken geçerlidir (12.12: kalıcı olmaz; düz /calisma/ açılışında karşılama gelmez). */
      var q = location.search;
      if (h.al('karsilamaInceleme', false)) h.koy('karsilamaInceleme', false);   // eski sürümlerin bıraktığı kalıcı işaret temizlenir
      var inceleme = /[?&]karsilama\b/.test(q) && !/[?&]karsilama=kapat\b/.test(q);   // yalnız bu adreste ?karsilama varken; kalıcı değildir
      /* ?tanitim: şirket sitesindeki düğmelerden gelen kişi, masayı daha önce açmış olsa da bu sefer önce tanıtım ana sayfasını görür.
         Kalıcı değildir; işaret adresten hemen silinir, yenileyince ya da masayı doğrudan açınca masa açılır. */
      /* ?tanitim=veli|ogretmen|ogrenci|yetiskin|yonetici|sinav|soz: tanıtım o sayfasıyla açılır (şirket sitesindeki rol düğmeleri). */
      var tek = /[?&]tanitim\b/.test(q), sm = /[?&]tanitim=([a-z]+)/.exec(q);
      var ilkSayfa = sm && /^(ana|sinav|ogrenci|yetiskin|veli|ogretmen|yonetici|soz)$/.test(sm[1]) ? sm[1] : null;
      if (tek) { try { window.history.replaceState(null, '', window.location.pathname + q.replace(/([?&])tanitim(=[^&]*)?(&|$)/, '$1').replace(/[?&]$/, '') + window.location.hash); } catch (e) { /* yok say */ } }
      /* Tanıtım CİHAZ başına bir kez: hızlı ayarlar profile özel olduğundan ikinci profil (kardeş) ya da yeni profil
         tanıtımı yeniden görmesin diye ayrıca cihaz geneli işaret tutulur (12.12: profil seçince tanıtım açılıyordu). */
      var cihazGordu = false; try { cihazGordu = window.localStorage.getItem('cm2_karsilama_cihaz') === '1' || /"karsilamaOgrenci2"\s*:\s*[^n]/.test(window.localStorage.getItem('cm2_hizli') || ''); } catch (e) { /* özel gezinme */ }
      if (onTanitim) return null;                                                     // tanıtım profil seçiminden önce zaten gösterildi
      if (sinavGel) return null;                                                      // sınav sayfasından gelindi: tanıtım araya girmez (w063)
      if (baglaGeldi) return null;                                                    // karekodla gelen önce onay sorusunu görür
      if (!CM.karsilama || (!inceleme && !tek && (cihazGordu || h.al('karsilamaOgrenci2', null)))) return null;
      return CM.veri.hazirla().then(function () {
        CM.kur.tanitim = true;
        return CM.karsilama.ac({ anahtar: 'karsilamaOgrenci2', rol: 'ogrenci', sayfa: ilkSayfa || undefined }).then(function (s) {
          try { window.localStorage.setItem('cm2_karsilama_cihaz', '1'); } catch (e) { /* özel gezinme */ }
          return s;
        });
      });
    }
    /* Birden çok profil varsa (kardeşler aynı telefonda) önce "Kim çalışıyor?" kapısı; seçilene kadar hiçbir kayıt açılmaz (madde 13). */
    /* Şirket sitesinden ya da paylaşılan bağlantıdan (?tanitim) gelen, cihazda birden çok profil olsa bile ÖNCE tanıtımı görür;
       "Masama geç" deyince profil seçimi gelir (13.12).
       Tanıtım profil verisine dokunmaz (anahtar verilmez); profil seçilene kadar hiçbir kayıt açılmaz kuralı korunur. */
    /* İnternetsiz çalışma parçası (service worker) tanıtım ya da profil seçimi beklenmeden hemen kurulur (13.12: tanıtım kapanmadan kurulmuyordu). */
    swKur();
    if (CM.bekci) CM.bekci.tamam();   // betikler indi: tanıtım ya da şifre ekranı geliyor
    var onTanitim = false, geriBekle = null;   // geriBekle: yalnız geri tuşu koşulunda dolar (aşağıda, kapı 276)
    var baglaGeldi = !!(CM.esitle && CM.esitle.bekleyenVar && CM.esitle.bekleyenVar());   // karekod bağlantısıyla geldi
    var onceki = Promise.resolve();
    /* '?sinav=<kod>' (23.12, w063): sınav sayfasındaki "… masamı kur". Tanıtım ve rol sorusu araya girmez. Masası olan kişide hiçbir şey değişmez, kendi masası açılır;
       masası olmayanda kurulum o sınav seçili açılır (js/cekirdek/rol.js sinavIsle, js/ogrenci/ilkgun.js). ?tanitim ile birlikte gelirse tanıtım açılır, sınav adresi işlenmez. */
    var sinavGel = !!(CM.rol && CM.rol.sinavIstendi) && !CM.ornekKip && !baglaGeldi && !/[?&]tanitim\b/.test(location.search);
    (function () {
      var q = location.search, sm = /[?&]tanitim=([a-z]+)/.exec(q);
      if (sinavGel) { try { window.sessionStorage.setItem('cm-tanitim-oturum', '1'); window.sessionStorage.removeItem('cm-tanitim-sayfa'); } catch (e) { /* yok say */ } return; }   // yenileyince de tanıtım çıkmaz
      /* Tarayıcıdan (ana ekrana eklenmemiş) açan herkes, her yeni oturumda önce tanıtım ana sayfasını görür; ana ekrandaki uygulama doğrudan açılır.
         Aynı oturumda yenileyince tekrar çıkmaz (13.12). */
      var uygulama = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
      /* 'acik': tanıtım açıkken yenilendi → aynı tanıtım sayfası geri gelir (13.12 hata: yenileyince şifre ekranına atıyordu). '1': masaya geçti → masada kalır. */
      var durum = null; try { durum = window.sessionStorage.getItem('cm-tanitim-oturum'); } catch (e) { durum = '1'; }
      var gordu = durum === '1', yarim = durum === 'acik';
      /* Geri tuşu (kapı 276, KESIN.md 4.2). Tanıtım ana sayfasındaki "… masamı kur" bu sayfayı '?sinav=' ile yeniden yükler; yukarıdaki satır oturumu '1' yapar.
         Kişi "Masanı kur" penceresinden tarayıcının geri tuşuyla dönünce tarayıcı sayfayı bellekten getirmeyip yeniden yüklerse tanıtım açılmaz, aynı pencere yeniden gelirdi
         (geri tuşu çalışmamış gibi). TEK KOŞUL: sayfa geri/ileri gezinmesiyle yüklendi, bu geçmiş girdisi "Masanı kur" girdisi DEĞİL (kurIsaretle, aşağıda), profil listesi boş,
         rol işareti yok, oturumda sınav isteği var VE kayıtlar okununca cihazda masa, veli kaydı ya da öğretmen kaydı YOK. O zaman tanıtım yeniden açılır ve sınav isteği silinir.
         Pencere girdisi de "Masanı kur" girdisidir (üçüncü tur): "Masanı kur" bir pencere olarak açılır ve her pencere geçmişe kendi girdisini ekler (arayuz.js, { cmPencere });
         kişi pencere açıkken O girdide durur. Ana sayfanın kendi girdisinde bu iki ad bulunmaz; geri tuşu davranışı değişmez.
         "Masanı kur" girdisinin kendisi (ileri tuşu, tarayıcının bellekten atıp geri yüklediği ya da çoğaltılan sekme; sınav sayfasından gelen kişi) bu koşula girmez: sınavı korunur.
         BİR İSTİSNA (kapı 287, gerçek tarayıcıda görüldü; bilerek böyle bırakıldı): kişi geri tuşuyla tanıtıma döndükten SONRA ileri tuşuna basar ve sayfa bellekten gelmeyip yeniden
         yüklenirse "Masanı kur" değil tanıtım açılır, sınav seçili gelmez. Çünkü o geri dönüş sınav isteğini silmiş, oturumu 'acik' yapmıştır (aşağıda); ileri gidilen girdide silinen
         istek geri gelmez, 'acik' oturum da tanıtımı açar. Kayıt yazılmaz, kayıt kaybolmaz; kişi sınavını yeniden seçer. Sayfa bellekten dönerse betik hiç çalışmaz, "Masanı kur" sınavıyla
         görünür. Ek koşul yazılmadı: geri tuşunun çalışan yolunu bozma riski, kazancından büyük.
         Ana ekrandaki uygulamada da çalışır (Android geri tuşu); orada tanıtım bugünkü kuralla, rol sorusu kipinde açılır (rol seçmeden kapanmaz).
         Koşulun herhangi bir parçası tutmazsa aşağıdaki akış AYNEN çalışır: masası, veli ya da öğretmen kaydı olan cihazda hiçbir şey değişmez. Hiçbir kayıt yazılmaz. */
      var geriGeldi = false;
      try {
        var gR = CM.rol, gN = window.performance && window.performance.getEntriesByType ? window.performance.getEntriesByType('navigation')[0] : null;
        geriGeldi = gordu && !!CM.karsilama && !baglaGeldi && !CM.ornekKip && !/[?&]tanitim\b/.test(q) && !!gN && gN.type === 'back_forward' &&
          !(window.history.state && (window.history.state.masaKur || window.history.state.cmPencere)) && !!gR && !gR.profilVar() && !gR.al() && !!gR.sinavIstek.al();
      } catch (e) { geriGeldi = false; }
      if (geriGeldi) {
        geriBekle = Promise.resolve().then(function () { return CM.veri.hazirla(); }).then(function () {
          var gV = CM.veri, gR2 = CM.rol;
          if (gV.kalici === false || gV.masaVar() || gR2.kayitVar('veli') || gR2.kayitVar('ogretmen')) return false;   // kaydı olan cihaz: bugünkü akış
          gR2.sinavIstek.sil();
          try { window.sessionStorage.setItem('cm-tanitim-oturum', 'acik'); } catch (e) { /* yok say */ }
          gR2.oturum.yaz();
          onTanitim = true; CM.kur.tanitim = true;
          return CM.karsilama.ac(uygulama ? { rol: 'ogrenci', rolSoru: { zorunlu: true } } : { rol: 'ogrenci' }).then(function () {
            try { window.sessionStorage.setItem('cm-tanitim-oturum', '1'); window.sessionStorage.removeItem('cm-tanitim-sayfa'); } catch (e) { /* yok say */ }
            return true;
          });
        }, function () { return false; });
        return;
      }
      /* 'cm-oto-sessiz' burada BAKILMAZ (19.12): yeni sürüme kendiliğinden geçince işaret kalıyor, şirket sitesinden ya da veli/öğretmen düğmesinden
         gelen herkes tanıtım yerine şifre ekranına düşüyordu. Masadayken yenilenen sayfada zaten durum '1' olur, tanıtım çıkmaz. */
      if (!CM.karsilama || baglaGeldi || !(/[?&]tanitim\b/.test(q) || yarim || (!uygulama && !gordu))) return;
      try { window.sessionStorage.setItem('cm-tanitim-oturum', 'acik'); } catch (e) { /* yok say */ }
      if (CM.rol) CM.rol.oturum.yaz();   // kök sayfa bu oturumda yönlenmeden açıldı (tanıtım): buradan masaya geçen kişi geri atılmaz
      onTanitim = true; CM.kur.tanitim = true;
      var gst = null; try { gst = window.history.state && window.history.state.ksSayfa ? window.history.state : null; } catch (e) { gst = null; }   // tanıtımın sekme kaydı (karsilama.js gecmisYaz): yenilemede silinmez, Geri açılış sekmesine döner
      try { window.history.replaceState(gst, '', window.location.pathname + q.replace(/([?&])tanitim(=[^&]*)?(&|$)/, '$1').replace(/[?&]$/, '') + window.location.hash); } catch (e) { /* yok say */ }
      var ilk = sm && /^(ana|sinav|ogrenci|yetiskin|veli|ogretmen|yonetici|soz)$/.test(sm[1]) ? sm[1] : undefined;
      if (!ilk && yarim) { try { var ks = window.sessionStorage.getItem('cm-tanitim-sayfa'); if (/^(ana|sinav|ogrenci|yetiskin|veli|ogretmen|yonetici|soz)$/.test(ks || '')) ilk = ks; } catch (e) { /* yok say */ } }
      try { window.localStorage.setItem('cm2_karsilama_cihaz', '1'); } catch (e) { /* özel gezinme */ }   // bu cihaz tanıtımı gördü: ana ekrandaki uygulamada yeniden çıkmaz
      function bitti(r) { try { window.sessionStorage.setItem('cm-tanitim-oturum', '1'); window.sessionStorage.removeItem('cm-tanitim-sayfa'); } catch (e) { /* yok say */ } return r; }
      /* Ana ekrandaki uygulamada (?tanitim ile ya da tanıtım açıkken yenilenince) cihazda masa yoksa ve rol "masa" seçilmemişse tanıtım rol sorusu kipinde açılır:
         kapatınca "Masanı kur" şifre penceresine düşülmez (22.12). Profil listesi boş olduğu için kayıtlar beklemeden okunur. */
      var R = CM.rol;
      if (uygulama && R && !CM.ornekKip && !R.profilVar() && R.al() !== 'masa') {
        onceki = CM.veri.hazirla().then(function () {
          var zor = CM.veri.kalici !== false && !CM.veri.masaVar();
          return CM.karsilama.ac({ rol: 'ogrenci', sayfa: ilk, rolSoru: zor ? { zorunlu: true } : null });
        }).then(bitti);
        return;
      }
      onceki = CM.karsilama.ac({ rol: 'ogrenci', sayfa: ilk }).then(bitti);
    })();
    /* Rol kararı (22.12, P7): ana ekrandaki uygulama kapıdan ÖNCE kime açılacağına karar verir (js/cekirdek/rol.js: CM.rol.karar).
       Profil listesi doluysa kayıt okunmaz (kapı zaten çizilir); yalnız liste boşken temel depo okunur (seçim beklenmediği için hemen açılır).
       Rol sorusu gerekirse tanıtım ilk ekranıyla açılır; kabuğun "tanıtım gösterildi" işaretleri de yazılır ki kapıdan sonra ikinci bir tanıtım çıkmasın. */
    function rolKarari() {
      var R = CM.rol;
      if (!R || !CM.karsilama) return null;
      var s = R.durum({ bagla: baglaGeldi }), tur = 0;
      function bekle() { return new Promise(function () { /* sayfa değişiyor: kapı çizilmez */ }); }
      function soruAc(ikisi) {
        onTanitim = true; CM.kur.tanitim = true;
        try { window.localStorage.setItem('cm2_karsilama_cihaz', '1'); } catch (e) { /* özel gezinme */ }
        return CM.karsilama.ac({ rol: 'ogrenci', sayfa: 'ana', rolSoru: { zorunlu: true, kayitli: !!ikisi } });
      }
      function geriDon() {
        var r = R.al();
        /* Rol seçilmemişse kaydı olan sayfaya dönülür (yalnız veli kaydı → veli sayfası, yalnız sınıf → öğretmen ekranı); işaret yazılmaz. */
        if (r !== 'veli' && r !== 'ogretmen') r = s.veli && !s.ogretmen ? 'veli' : s.ogretmen && !s.veli ? 'ogretmen' : null;
        if (r === 'veli' || r === 'ogretmen') { try { window.location.replace(r + '/'); return bekle(); } catch (e) { /* aşağıdaki soru açılır */ } }
        return soruAc(false);
      }
      function uygula(k) {
        if (++tur > 4 || k === 'yok') return null;
        if (k === 'oku') return CM.veri.hazirla().then(function () {
          s.kalici = CM.veri.kalici; s.masa = CM.veri.masaVar(); s.veli = R.kayitVar('veli'); s.ogretmen = R.kayitVar('ogretmen');
          return uygula(R.karar(s));
        });
        if (k.indexOf('yaz:') === 0) { R.yaz(k.slice(4)); s.rol = R.al(); return s.rol ? uygula(R.karar(s)) : soruAc(false); }   // eski kullanıcı göçü: yalnız bu rolün kaydı var
        if (k.indexOf('yon:') === 0) { if (R.yonlen(k.slice(4))) return bekle(); s.oturumYazilir = false; return uygula(R.karar(s)); }
        if (k === 'kendi') return R.kendiMasaSor(true).then(function (evet) { if (!evet) return geriDon(); R.masaOnay.yaz(); return null; });   // 'masa' işareti masa kurulunca yazılır (kisi.js)
        if (k === 'adsiz') return R.adsizSor().then(function (benim) { if (!benim) return geriDon(); R.adsizOnay = true; return null; });
        return soruAc(k === 'soru:ikisi');
      }
      return uygula(R.karar(s));
    }
    /* Yeni masa kurulmadan ÖNCE (w063): uygulama içi pencerede (Instagram vb.) tarayıcıya yönlendirme, tanıtımdaki şeridin aynısıyla; orada kurulan masa tarayıcıya geçmez.
       iPhone ve iPad tarayıcısında ana ekrana ekleme, davet kartının aynı anlatımıyla (kurdavet.js): ana ekrandaki uygulamanın kayıt alanı ayrı olabilir.
       Ekleyen kişi masasını ana ekrandaki simgeden kurar (tek cümle); “Burada devam et” davet kartı için bir “Sonra”dır: kart kurulum biter bitmez aynı anlatımla yeniden çıkmaz. */
    function sinavOnce() {
      var o = {}, icerik = null, baslik = '', anlatim = false;
      try { o = CM.ortam ? CM.ortam() : {}; } catch (e) { o = {}; }
      if (o.kurulu) return null;
      if (o.ic) {
        var serit = CM.karsilama && CM.karsilama.icSerit ? CM.karsilama.icSerit(o, window.location.origin + window.location.pathname + '?sinav=' + CM.rol.sinavIstendi, true) : null;
        if (serit) { baslik = 'Önce tarayıcıda aç'; icerik = [serit, el('p', 'Bu pencerede kurduğun masa tarayıcına geçmez.')]; }
      } else if (o.ios && CM.kurDavet && CM.kurDavet.icerik) { baslik = 'Masadayım App Store’da'; anlatim = true; icerik = CM.kurDavet.icerik('ios', false).concat([el('p', 'İndirdiysen Masadayım’ı oradan aç; masanı orada kur.')]); }
      if (!icerik) return null;
      /* gecmissiz: bu iki bilgi penceresinde Geri, kişiyi geldiği sayfaya (sınav sayfası) döndürür; pencere geçmişe girdi eklemez (arayuz.js). */
      return ui.pencere({ baslik: baslik, kapatilabilir: false, gecmissiz: true, icerik: icerik, eylemler: [{ ad: 'Burada devam et', tur: 'ikinci', deger: true }] }).bitti.then(function (v) {
        if (anlatim && CM.kurDavet.anlatildi) CM.kurDavet.anlatildi();
        return v;
      });
    }
    /* Uygulama içi pencerede '?sinav' adreste kalır (23.12): pencerenin önerdiği ilk yol “Tarayıcıda aç” sayfanın o anki adresini açar; sınav seçimi tarayıcıya adresle geçer.
       Ad, kişi “Burada devam et” deyince silinir. */
    /* "Masanı kur" girdisinin işareti (kapı 276): yalnız masası, veli ya da öğretmen kaydı OLMAYAN cihazda, bu geçmiş girdisinin durumuna { masaKur: 1 } konur
       (adres değişmez, hiçbir kayıt yazılmaz). Geri tuşu koşulu (yukarıda) bu işareti taşıyan girdide çalışmaz. sinavAdresSil durumu boşalttığı için ondan sonra yeniden konur. */
    function kurIsaretle() {
      try {
        var iR = CM.rol, iV = CM.veri;
        if (!iR || iR.profilVar() || iR.al() || !iV || iV.kalici === false || iV.masaVar() || iR.kayitVar('veli') || iR.kayitVar('ogretmen')) return;
        window.history.replaceState({ masaKur: 1 }, '');
      } catch (e) { /* işaret konamazsa geri tuşu koşulu bugünkü gibi çalışır */ }
    }
    function sinavKarari() {
      if (!sinavGel) return null;
      var ic = false; try { var o = CM.ortam ? CM.ortam() : {}; ic = !!o.ic && !o.kurulu; } catch (e) { ic = false; }
      return CM.rol.sinavIsle({ bagla: baglaGeldi, adresKalsin: ic }).then(function (s) {
        if (s !== 'yeni') return null;
        kurIsaretle();
        return Promise.resolve(sinavOnce()).then(function () { CM.rol.sinavAdresSil(); kurIsaretle(); });
      });
    }
    if (geriBekle) onceki = geriBekle.then(function (acildi) {   // geri tuşu koşulu (kapı 276): tanıtım açıldıysa bitti; açılmadıysa bugünkü akış aynen
      if (acildi) return null;
      if (CM.renk && CM.renk.site) CM.renk.site(false);
      return Promise.resolve().then(sinavKarari).then(rolKarari);
    });
    else if (!onTanitim) onceki = Promise.resolve().then(sinavKarari).then(rolKarari);
    if (!geriBekle && !onTanitim && CM.renk && CM.renk.site) CM.renk.site(false);   // tanıtım açılmıyor: masa kendi renginde
    /* Oturum işareti KARARDAN SONRA, kapı çizilmeden hemen önce yazılır (22.12): kök sayfa bu oturumda yönlenmeden masaya geçiyor (#odev=, #oneri=, #bagla=, ?tanitim, kapı).
       Rolü veli ya da öğretmen olan cihazda masadaki kişi "Çıkış"ta, yenilemede, otomatik kilitte veli sayfasına atılmaz. Karardan önce yazılsaydı eski kullanıcı göçünün yönlenmesi bozulurdu. */
    onceki = onceki.then(function () { return CM.karsilama && CM.karsilama.kayittanIn ? CM.karsilama.kayittanIn() : null; });   // tanıtım kapalı: sayfa onun sekme kaydında açıldıysa ("Hakkında" açıkken yenileme, başka sayfadan Geri) önce o kayıttan inilir; Geri boşa gitmez
    var kapi = onceki.then(function () { if (CM.rol && !CM.rol.yonleniyor && !CM.ornekKip) CM.rol.oturum.yaz(); return CM.kisi && CM.kisi.kapi && !CM.ornekKip ? CM.kisi.kapi() : null; });   // örnek masada profil ve şifre yoktur
    if (CM.bekci) kapi.then(function () { CM.bekci.bekle(); }, CM.bekci.hata);
    var acilisBitti = kapi.then(surumDenetle).then(karsilama).then(function () { return CM.acilis ? CM.acilis.baslat() : null; });
    var hazir = kapi.then(function () { return Promise.all([CM.veri.hazirla(), CM.sinav.yukle(), CM.soz ? CM.soz.yukle() : null]); });
    if (CM.ornekKip) hazir = hazir.then(ornekYukle);   // örnek masa: uydurma kayıtlar yalnız belleğe (js/cekirdek/ornekkip.js)
    var rehberGerek = false;

    var menuHazir = hazir.then(renkKarari).catch(function () { /* yok say: renk olduğu gibi kalır */ }).then(menuKarari).catch(function () { /* yok say: karar verilemezse sade menü */ }).then(bugunKarari).catch(function () { /* yok say: karar verilemezse kurulmuş profil hepsini, yeni profil sade görür */ });
    menuHazir.then(function () {
      basladi = true; gunDenetle();
      gelenOku();
      var profil = CM.veri.al('profil');
      if (CM.yer) CM.yer.basla(kap);
      rehberGerek = (!profil || !profil.kurulum) && !(CM.veri.oncedenVar && !CM.veri.kalici);   // kayıtları açılamayan eski masa 'yeni masa' sanılıp yeniden kurdurulmaz
      ciz(false);
      if (CM.bekci) CM.bekci.tamam();
      window.addEventListener('hashchange', function () { if (gelenOku()) { CM.olay.yay('gelen', CM.gelen); } ciz(false); });
      CM.veri.dinle(function (ad) {
        if ((ad === 'ayarlar' || ad === '*') && sonImza !== null && imza() !== sonImza) { menuCiz(); if (aktifKod === 'daha') ciz(true); }
      });
      CM.veri.dinle(function (ad, b) {
        if (!b || !b.dis) return;
        if (!ui.pencereAcik() && !yaziliyor()) CM.ekran.yenile();
        else ui.bildir('Başka bir sekmede değişiklik yapıldı.', { eylem: { ad: 'Güncelle', tikla: function () { CM.ekran.yenile(); } }, sure: 0 });
      });
      CM.olay.dinle('veri-hata', function (h) {
        if (CM.kayitKoru && CM.kayitKoru.kayitDegil && CM.kayitKoru.kayitDegil(h)) return;      // yalnız "son yedek" tarihi yazılamadı
        ui.bildir((h.kota ? 'Cihazda yer kalmadı; son değişikliğin saklanamadı.' : 'Son değişikliğin saklanamadı.') + ' Sayfayı kapatmadan yedek al' + (h.kota ? ', sonra yer aç.' : '.'), { tur: 'uyari', sure: 0, eylem: { ad: 'Yedek al', tikla: function () { CM.yedekAl(); } } });
      });
      /* Kayıt deposu açılamadı: bu masa daha önce kullanıldıysa kayıtlar silinmiş değildir (depo o an meşgul/yavaş); boş masayı görüp korkmasın, yeniden kurmasın. */
      if (!CM.veri.kalici && !CM.ornekKip) {
        if (CM.veri.oncedenVar) ui.bildir('Kayıtların şu an açılamadı; silinmedi. Yenilemeden yazdıkların saklanmaz. Düzelmezse Masadayım’ın öbür sekmelerini kapatıp yeniden dene.', { tur: 'uyari', sure: 0, eylem: { ad: 'Yenile', tikla: function () { if (CM.kayitKoru && CM.kayitKoru.yenile) CM.kayitKoru.yenile(); else window.location.reload(); } } });
        else ui.bildir('Bu tarayıcı kayıtları saklayamıyor (gizli sekme olabilir). Sayfayı kapatınca kayıtların gider.', { tur: 'uyari', sure: 0 });
      }
      if (CM.kayitKoru && CM.kayitKoru.uyari) CM.kayitKoru.uyari({ rol: 'ogrenci', yedekAl: function () { CM.yedekAl(); } });
      geceyiKur();
      document.addEventListener('visibilitychange', function () { if (!document.hidden) gunDenetle(); });
      window.addEventListener('focus', gunDenetle); window.addEventListener('pageshow', gunDenetle);
      setInterval(gunDenetle, 60000);
    });
    Promise.all([acilisBitti, menuHazir]).then(function () {
      var getirGeldi = !!(CM.esitle && CM.esitle.getirVar && CM.esitle.getirVar());   // "Başka cihazımdaki masamı getir": sınav sorusu, masa gelmezse sorulur (esitle.js)
      CM.olay.yay('acilis-bitti');
      if (rehberGerek && CM.ilkgun && !baglaGeldi && !getirGeldi) CM.ilkgun.ac();
      /* "Başka cihazımda var" ile az önce gelen masa (esitle.js · ilkGetir): bir kez söylenir. */
      try {
        var geldi = sessionStorage.getItem('cm-masa-geldi'); sessionStorage.removeItem('cm-masa-geldi');
        if (geldi) ui.bildir(geldi === 'sifre' ? 'Masan geldi. Şifren öbür cihazındakiyle aynı.' : 'Masan geldi. Bundan sonra iki cihazın kendiliğinden aynı kalır.', { sure: 6000 });
      } catch (e) { /* yok say */ }
    });
  }

  // Betikler defer ile yüklenir: DOMContentLoaded, bütün ekran dosyaları çalıştıktan sonra gelir.
  if (document.readyState === 'complete') basla(); else document.addEventListener('DOMContentLoaded', basla);
})();
