/* Kahyon Çalışma Masası · Paylaş ekranı (öğrenci → veli / öğretmen).
   Sunucu yok: özet, öğrencinin ürettiği bağlantının # parçasında taşınır (CM.paylasim). Akış:
   kime → (18 yaş altıysa: velinle birlikte karar) → satırlar → ön izleme (karşı tarafın göreceği ekranın aynısı) → bağlantı.
   TEK KURAL (22.12): öğrencinin serbest yazısı ("Takıldım" notu, destek notu, Pazar cevapları) yalnız öğrenci o satırı açarsa gider; alıcı öğretmen de olsa,
   geçen hafta açılmış da olsa her paylaşımda kapalı başlar (KENDI).
   Koleksiyonlar: paylasimlar [{id, kime:'veli'|'ogretmen', tarih:'ISO', satirlar:[kod], atla?:'hafta başı'}] (içerik saklanmaz; atla = "Bu hafta göndermeyeceğim"),
   profil.paylasimKimligi / on8Alti, dinlenme.veliOnerileri (yalnız listelenir; karar Bugün ekranındaki kartta).
   Dışa açılan: CM.paylasDurum() → {veli:{son:'ISO'|null, gun:n|null, atla:'hafta başı'|null}, ogretmen:{…}} · CM.paylasAtla(['veli'], haftaBasi|null) */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih;

  var DURUST = 'Veli ve öğretmen özeti yalnız senin gönderdiğin bağlantıyla görür; yeni haftayı görmeleri için yeni bağlantı gönderirsin. Kendi cihazlarını Ayarlar › Cihazlarım’dan bağlayabilirsin.';
  CM.paylasDurust = DURUST;      // ayarlar.js aynı metni buradan okur (tek tanım)
  var KIME = {
    veli: { ad: 'Velime', kisi: 'Velin', kod: 'v', tur: 'veli', varsayilan: { sure: 1, dinlenme: 1, dersSure: 1, konu: 1, odev: 1, guclu: 1, ilgi: 1 } },
    ogretmen: { ad: 'Öğretmenime', kisi: 'Öğretmenin', kod: 'o', tur: 'ogretmen', varsayilan: { sure: 1, dinlenme: 1, dersSure: 1, ihmal: 1, konu: 1, deneme: 1, test: 1, odev: 1, zayif: 1, guclu: 1, ilgi: 1 } }
  };
  var akis = null;      // {kime, adim:'once'|'satir'|'onizleme'|'baglanti', satirlar:{kod:bool}, ozet, baglanti, veliBiliyor}
  var odakBaslik = false;

  /* ---------- ortak çizim dosyası (index.html'e bağlanana kadar buradan yüklenir) ---------- */
  var yukleme = null;
  function cizimYukle() {
    if (CM.ozetCiz) return Promise.resolve(true);
    if (yukleme) return yukleme;
    yukleme = new Promise(function (coz) {
      var s = document.createElement('script');
      s.src = (CM.KOK || './') + 'js/cekirdek/ozetciz.js';
      s.onload = function () { coz(!!CM.ozetCiz); };
      s.onerror = function () { yukleme = null; coz(false); };
      document.head.appendChild(s);
    });
    return yukleme;
  }

  /* "Öğretmenlerim" (tanışma, 23.12): üç küçük dosya sırayla iner; inmezse Paylaş ekranı eskisi gibi çalışır. */
  var tanisInis = null;
  function tanisYukle() {
    if (CM.ogretmenlerim) return Promise.resolve(true);
    if (tanisInis) return tanisInis;
    tanisInis = ['js/cekirdek/tanisma.js', 'js/cekirdek/tanissoru.js', 'js/ogrenci/tanisma.js'].reduce(function (z, d) {
      return z.then(function () { return new Promise(function (coz, ret) {
        var s = document.createElement('script'); s.src = (CM.KOK || './') + d; s.onload = coz; s.onerror = ret; document.head.appendChild(s);
      }); });
    }, Promise.resolve()).then(function () { return !!CM.ogretmenlerim; }, function () { tanisInis = null; return false; });
    return tanisInis;
  }

  /* ---------- veri yardımcıları ---------- */
  function gecmis() { var L = V.al('paylasimlar', []); return Array.isArray(L) ? L : []; }
  function sonPaylasim(kime) {
    var son = null;
    gecmis().forEach(function (p) { if (p && p.kime === kime && typeof p.tarih === 'string' && (!son || p.tarih > son.tarih)) son = p; });
    return son;
  }
  function gunOnce(isoZaman) {
    var d = new Date(isoZaman);
    return isNaN(d.getTime()) ? null : Math.max(0, T.gunFark(T.bugun(), T.iso(d)));
  }
  function paylasDurum() {
    var c = {};
    ['veli', 'ogretmen'].forEach(function (k) {
      var s = sonPaylasim(k);
      c[k] = { son: s ? s.tarih : null, gun: s ? gunOnce(s.tarih) : null, atla: s && typeof s.atla === 'string' ? s.atla : null };
    });
    return c;
  }
  CM.paylasDurum = paylasDurum;
  /* "Bu hafta göndermeyeceğim" (Bugün'deki haftalık kart): alıcının SON paylaşım kaydına atla = hafta başı yazılır; hb null ise işaret kalkar (geri al).
     Yeni kayıt EKLENMEZ: sonPaylasim onu son paylaşım sayar, "kaç gün önce" sıfırlanır ve açık gelen satırlar varsayılana dönerdi. Kayıt yoksa hiçbir şey yazılmaz. */
  CM.paylasAtla = function (kimler, hb) {
    return V.degistir('paylasimlar', function (L) {
      (kimler || []).forEach(function (kime) {
        var son = null;
        L.forEach(function (p) { if (p && p.kime === kime && typeof p.tarih === 'string' && (!son || p.tarih > son.tarih)) son = p; });
        if (!son) return;
        if (T.gecerli(hb)) son.atla = hb; else delete son.atla;
      });
    }, []);
  };

  /* Güçlü yanlar ve ilgi alanları: 18 yaşından küçük ya da yaşı belirtilmemiş öğrencide her paylaşımda kapalı başlar, öğrenci isterse açar
     (kural okunamazsa da kapalı); 18 ve üstünde varsayılan dahildir. İlgi satırı yalnız "Kendini tanı" yapıldıysa listelenir. */
  function kapaliBaslar() { return !(CM.paylasim && CM.paylasim.kapaliBaslar) || CM.paylasim.kapaliBaslar(V.al('profil', {}) || {}); }
  function kucukMu() { var p = V.al('profil', {}) || {}; return CM.kucukMu ? CM.kucukMu(p) : p.on8Alti !== false; }      // ortak yaş kuralı (veri.js): "küçüğüm"den yeni dönen de küçük sayılır
  function ilgiVar() { return !!(CM.ilgi && CM.ilgi.sonuc && CM.ilgi.sonuc()); }
  /* Öğrencinin kendi yazdıkları: yaştan ve önceki paylaşımdan bağımsız, her seferinde kapalı başlar; yalnız kaydı varsa listelenir. */
  var KENDI = ['takildi', 'destek', 'pazar'];
  function kendiMi(kod) { return KENDI.indexOf(kod) >= 0; }
  /* Özete yalnız son 10 ek çalışma girer (paylasim.js · ozetUret); "Takıldım" satırı da yalnız onlarda not varsa çıkar. */
  function takildiVar() {
    var L = V.al('odevler', []);
    return (Array.isArray(L) ? L : []).filter(function (o) { return o && typeof o.id === 'string'; }).slice(-10)
      .some(function (o) { return !o.bitti && o.takildi && typeof o.takildi === 'object'; });
  }
  function satirTanim(kime) {
    return (CM.ozetCiz ? CM.ozetCiz.SATIRLAR : []).filter(function (s) { return (!s.yalniz || s.yalniz === KIME[kime].kod) && (s.kod !== 'ilgi' || ilgiVar()) && (s.kod !== 'takildi' || takildiVar()) && (s.kod !== 'dis' || !!(CM.disders && CM.disders.var())) && (s.kod !== 'destek' || !!(CM.aile && CM.aile.destekVar())) && (s.kod !== 'pazar' || !!(CM.aile && CM.aile.pazarVar())); });
  }
  function satirAd(kod) {
    var L = CM.ozetCiz ? CM.ozetCiz.SATIRLAR : [], i;
    for (i = 0; i < L.length; i++) if (L[i].kod === kod) return L[i].ad;
    return kod;
  }
  function baslangicSatirlari(kime) {
    var son = sonPaylasim(kime), c = {};
    if (son && Array.isArray(son.satirlar) && son.satirlar.length) son.satirlar.forEach(function (k) { c[k] = true; });
    else Object.keys(KIME[kime].varsayilan).forEach(function (k) { c[k] = true; });
    // Önceki bağlantı bu bölümlerden önce hazırlandıysa varsayılan dahildir; öğrenci daha önce bilerek çıkardıysa (g2) o seçim korunur.
    if (!(son && son.g2)) { c.guclu = true; c.ilgi = true; }
    if (kapaliBaslar()) { c.guclu = false; c.ilgi = false; }   // önceki paylaşımda açık olsa da yeniden kapalı başlar
    KENDI.forEach(function (k) { c[k] = false; });             // geçen hafta açılmış olsa da: yeni yazılan not yeni bir seçim olmadan gitmez
    return c;
  }

  function basla(kime) {
    akis = { kime: kime, adim: kucukMu() ? 'once' : 'satir', satirlar: baslangicSatirlari(kime), ozet: null, baglanti: null, veliBiliyor: false };
    adimGit(akis.adim);
  }
  function adimGit(adim) {
    if (akis) akis.adim = adim;
    odakBaslik = true;
    CM.ekran.yenile();
    CM.ekran.basa();
  }
  function bitir() {
    akis = null; odakBaslik = false;
    if (CM.ekran.param()) CM.ekran.git('paylas'); else { CM.ekran.yenile(); CM.ekran.basa(); }
  }
  CM.olay.dinle('ekran', function (kod) { if (kod !== 'paylas') akis = null; });

  /* ---------- akış adımları ---------- */
  function adimBasligi(no, toplam, metin) {
    var k = KIME[akis.kime];
    var h = el('h2', { class: 'kart-baslik', tabindex: '-1' }, metin);
    if (odakBaslik) { odakBaslik = false; CM.ekran.goster(h); }
    return el('div', { class: 'yigin sik' }, ui.etiket((k.tur === 'veli' ? 'Velimle' : 'Öğretmenimle') + ' paylaşım' + (no ? ' · adım ' + no + ' / ' + toplam : ''), 'sakin'), h);
  }

  function onceAdimi(kap) {
    var p = V.al('profil', {}) || {}, k = KIME[akis.kime];
    var kart = el('section', { class: 'kart py-akis' });
    if (p.on8Alti !== true && p.on8Alti !== false) {
      kart.appendChild(adimBasligi(0, 0, '18 yaşından küçük müsün?'));
      kart.appendChild(el('p', 'Küçüksen paylaşmadan önce bir adım daha gösteririz.'));
      kart.appendChild(el('p', { class: 'gz-not' }, ui.simge('kilit', { boyut: 18 }), el('span', 'Yanıtın yalnız senin cihazlarında durur; Ayarlar’dan değiştirebilirsin.')));
      function sec(v) { V.degistir('profil', function (x) { x.on8Alti = v; }, {}).then(function () { akis.satirlar = baslangicSatirlari(akis.kime); adimGit(kucukMu() ? 'once' : 'satir'); }); }
      kart.appendChild(el('div', { class: 'dugmeler' },
        ui.dugme('Evet, küçüğüm', { tur: 'ikinci', tikla: function () { sec(true); } }),
        ui.dugme('Hayır, 18 ya da üstüyüm', { tur: 'ikinci', tikla: function () { sec(false); } }),
        ui.dugme('Vazgeç', { tur: 'sade', tikla: bitir })));
      kap.appendChild(kart);
      return;
    }
    var yasGun = CM.yasBekler ? CM.yasBekler(p) : null;      // "küçüğüm"den yeni dönen: hangi güne kadar sorulacağı yazar (1.1)
    kart.appendChild(adimBasligi(0, 0, yasGun ? 'Paylaşmadan önce' : 'Bu kararı velinle birlikte ver'));
    if (yasGun) kart.appendChild(el('p', { class: 'ikincil' }, 'Yaş bilgini yeni değiştirdin; bu adım ' + T.trTarih(yasGun, { yil: true }) + ' gününe kadar çıkar. 18 yaşından büyüksen doğrudan devam edebilirsin.'));
    if (akis.kime === 'veli') {
      kart.appendChild(el('p', (p.on8Alti === true ? '18 yaşından küçük olduğun için ö' : 'Ö') + 'zetini velinle birlikte hazırla.'));      // LGS ya da yaşını yeni değiştiren: yaşı söylenmez
      kart.appendChild(el('ul', { class: 'madde-liste' },
        el('li', ui.simge('kisi', { boyut: 20 }), el('span', 'Velin yanındaysa: sonraki adımda satırları birlikte seçin.')),
        el('li', ui.simge('kisi', { boyut: 20 }), ui.neden('Yanında değilse: satırları sen seç.', 'Önizleme, velinin göreceği ekranın aynısıdır; istersen göndermeden önce ona gösterebilirsin.', { ad: 'Önizleme' }))));
      kart.appendChild(el('p', { class: 'ikincil' }, 'Velin de kendi masasında neyi görüp neyi göremeyeceğini okuyabilir.'));
    } else {
      kart.appendChild(el('p', 'Öğretmenine özet göndermeden önce velin de bilsin. Neyin gideceğine sonraki adımda birlikte bakabilirsiniz.'));
      var ekli = CM.ogretmenlerim ? CM.ogretmenlerim.liste() : [];
      if (ekli.length) kart.appendChild(ui.bilgi('Listendeki öğretmenlerin: ' + ekli.map(CM.ogretmenlerim.adi).join(', ') + '.'));
      var kutu = el('input', { type: 'checkbox', checked: !!akis.veliBiliyor, onchange: function () { akis.veliBiliyor = this.checked; } });
      kart.appendChild(el('label', { class: 'py-onay' }, kutu, el('span', (yasGun ? '18 yaşından büyüğüm ya da velim' : 'Velim') + ', öğretmenime özet gönderdiğimi biliyor.')));
      kart.appendChild(el('p', { class: 'ikincil' }, 'Bu kutu bir hatırlatmadır; işaretlemeden de devam edebilirsin.'));
    }
    kart.appendChild(el('div', { class: 'dugmeler' },
      ui.dugme('Devam', { tur: 'ana', tikla: function () { adimGit('satir'); } }),
      ui.dugme('Vazgeç', { tur: 'sade', tikla: bitir })));
    kap.appendChild(kart);
  }

  /* Paylaşım sürerken yaş bilgisi değişirse (ör. başka cihazdan gelirse) bölümler yeniden kapanır. */
  function yasDenetle() {
    var k = kapaliBaslar();
    if (k && akis.kapali === false) { akis.satirlar.guclu = false; akis.satirlar.ilgi = false; }
    akis.kapali = k;
  }
  function satirAdimi(kap) {
    yasDenetle();
    var k = KIME[akis.kime], uyari = el('p', { class: 'uyari-satir', role: 'alert', hidden: true }, 'En az bir satır seç.');
    var kart = el('section', { class: 'kart py-akis' }, adimBasligi(1, 3, 'Hangi satırlar gitsin?'),
      el('p', k.kisi + ' yalnız açık bıraktığın satırları görür.'));
    var liste = el('div'), kapali = kapaliBaslar(), son = sonPaylasim(akis.kime), satirlar = satirTanim(akis.kime), ayarlar = {};
    // Eski kuralla (bu bölümler kendiliğinden giderken) paylaşmış öğrenciye, yeni kuralla ilk bağlantısını hazırlayana kadar tek satır bilgi.
    if (kapali && son && !son.g3 && Array.isArray(son.satirlar) && (son.satirlar.indexOf('guclu') >= 0 || son.satirlar.indexOf('ilgi') >= 0)) {
      kart.appendChild(ui.bilgi('Güçlü yanların ve ilgi alanların artık kendiliğinden gitmiyor; istersen açarsın.'));
    }
    function satirEkle(s) {
      var oz = kendiMi(s.kod) || (kapali && (s.kod === 'guclu' || s.kod === 'ilgi'));
      var not = oz ? el('small', { class: 'py-kilit', role: 'status' }) : null;
      function notYaz() { if (not) not.textContent = akis.satirlar[s.kod] ? 'Bu bölüm ' + (akis.kime === 'veli' ? 'velinin' : 'öğretmeninin') + ' özetinde görünür.' : 'Sen açmadıkça gitmez.'; }
      notYaz();
      var dugme = ui.anahtar({ acik: !!akis.satirlar[s.kod], etiket: s.ad, degisti: function (v) {
        akis.satirlar[s.kod] = v; if (v) uyari.hidden = true; notYaz();
        // "Takıldım" notu ek çalışma durumunun içinde görünür: biri açılınca öbürü de açılır, durum kapanınca not da kapanır.
        if (s.kod === 'takildi' && v && !akis.satirlar.odev) ayarlar.odev(true);
        if (s.kod === 'odev' && !v && akis.satirlar.takildi && ayarlar.takildi) ayarlar.takildi(false);
      } });
      ayarlar[s.kod] = function (v) { akis.satirlar[s.kod] = v; dugme.setAttribute('aria-checked', v ? 'true' : 'false'); notYaz(); };
      var isaret = s.kod === 'takildi' && kucukMu();             // 18 yaşından küçükte yalnız işaret gider (paylasim.js · ozetUret)
      liste.appendChild(el('div', { class: 'ayar-satir' }, el('div', el('b', isaret ? '“Takıldım” işaretin' : s.ad), el('small', isaret ? 'Hangi ek çalışmada takıldığın gider; yazdığın not gitmez.' : s.aciklama), not), dugme));
    }
    satirlar.filter(function (s) { return !kendiMi(s.kod); }).forEach(satirEkle);
    var kendi = satirlar.filter(function (s) { return kendiMi(s.kod); });
    if (kendi.length) { liste.appendChild(el('h3', { class: 'py-kendi' }, 'Kendi yazdıkların')); kendi.forEach(satirEkle); }
    kart.appendChild(liste);
    kart.appendChild(uyari);
    kart.appendChild(el('div', { class: 'dugmeler' },
      ui.dugme('Önizlemeye geç', { tur: 'ana', tikla: function () {
        var acik = satirTanim(akis.kime).some(function (s) { return akis.satirlar[s.kod]; });
        if (!acik) { uyari.hidden = false; return; }
        adimGit('onizleme');
      } }),
      ui.dugme('Vazgeç', { tur: 'sade', tikla: bitir })));
    kap.appendChild(kart);
    kap.appendChild(aslaKart());
  }

  function ozetHazirla() {
    var st = {};
    yasDenetle();
    satirTanim(akis.kime).forEach(function (s) { st[s.kod] = akis.satirlar[s.kod] ? 1 : 0; });
    return CM.paylasim.ozetUret({ kime: KIME[akis.kime].kod, satirlar: st });
  }

  function onizlemeAdimi(kap) {
    var k = KIME[akis.kime], ozet = null;
    try { ozet = ozetHazirla(); } catch (e) { ozet = null; }
    akis.ozet = ozet;
    var ust = el('section', { class: 'kart py-akis' }, adimBasligi(2, 3, k.kisi + ' tam olarak bunu görecek'));
    if (!ozet) {
      ust.appendChild(ui.bilgi('Özet hazırlanamadı. Sayfayı yenileyip yeniden dene; kayıtların yerinde duruyor.', 'uyari'));
      ust.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Geri', { tur: 'ikinci', tikla: function () { adimGit('satir'); } })));
      kap.appendChild(ust);
      return;
    }
    ust.appendChild(el('p', 'Çerçevenin içinde olmayan hiçbir şey gitmez.'));
    var hazirla = ui.dugme('Bağlantıyı hazırla', { tur: 'ana', simge: 'baglanti', tikla: function () {
      hazirla.disabled = true;
      CM.paylasim.kodla(akis.ozet).then(function (kod) {
        akis.baglanti = CM.paylasim.baglanti(k.tur, kod);
        var satirlar = satirTanim(akis.kime).filter(function (s) { return akis.satirlar[s.kod]; }).map(function (s) { return s.kod; });
        return V.degistir('paylasimlar', function (L) {
          L.push({ id: V.kimlik(), kime: akis.kime, tarih: new Date().toISOString(), satirlar: satirlar, g2: 1, g3: 1 });
          if (L.length > 60) L.splice(0, L.length - 60);
        }, []);
      }).then(function () { adimGit('baglanti'); }, function (e) {
        hazirla.disabled = false;
        ui.bildir((e && e.mesaj) || 'Bağlantı hazırlanamadı.', { tur: 'uyari' });
      });
    } });
    function dugmeler() {
      return el('div', { class: 'dugmeler' }, hazirla, ui.dugme('Satırları değiştir', { tur: 'ikinci', tikla: function () { adimGit('satir'); } }), ui.dugme('Vazgeç', { tur: 'sade', tikla: bitir }));
    }
    ust.appendChild(dugmeler());
    kap.appendChild(ust);
    var cerceve = el('div', { class: 'py-cerceve', role: 'region', 'aria-label': 'Önizleme: karşı tarafın göreceği özet' });
    CM.ozetCiz(cerceve, ozet, { kim: 'onizleme' });
    kap.appendChild(cerceve);
    kap.appendChild(aslaKart());
    kap.appendChild(el('section', { class: 'kart dar' }, el('div', { class: 'dugmeler' },
      ui.dugme('Bağlantıyı hazırla', { tur: 'ana', simge: 'baglanti', tikla: function () { hazirla.click(); } }),
      ui.dugme('Satırları değiştir', { tur: 'ikinci', tikla: function () { adimGit('satir'); } }))));
  }

  /* Nasıl iletilir: alıcıya göre tek kısa kutu, düğmelerin üstünde. 18 yaşından küçük ya da yaşı belirsiz öğrenci, özetini öğretmenine özel mesajla değil
     okulunun ya da kursunun resmî kanalından iletir (CM.paylasim.KANAL; öğretmenin yönergesi aynı cümleyi kullanır). Yetişkin adaya yasak yazılmaz. */
  function iletimKutu() {
    var veli = akis.kime === 'veli', yol = veli ? 'Velin yanındaysa karekodu göster; değilse bağlantıyı ailenin kullandığı yoldan sen iletirsin.'
      : kapaliBaslar() ? CM.paylasim.KANAL : 'Öğretmeninle konuştuğunuz yoldan ilet. Herkesin gördüğü bir gruba yazma.';
    return ui.kutu('dikkat', veli ? 'Veline nasıl iletirsin?' : 'Öğretmenine nasıl iletirsin?', el('div', { class: 'yigin sik' }, el('p', yol),
      el('p', 'Bağlantıyı elinde bulunduran herkes özeti açabilir; yalnız göndermek istediğin kişiye gönder.')));
  }
  function baglantiAdimi(kap) {
    if (!akis.baglanti) { adimGit('onizleme'); return; }
    var veli = akis.kime === 'veli';
    var kart = el('section', { class: 'kart py-akis' }, adimBasligi(3, 3, 'Bağlantın hazır'),
      el('p', 'Özetin hazır. İstersen gönderebilirsin.'),
      iletimKutu(),
      CM.ozetCiz.paylasKutu({ baglanti: akis.baglanti, siz: false, alici: akis.kime, baslik: 'Masadayım · haftalık özet', metin: 'Bu haftaki çalışma özetim:' }),
      ui.neden('Bu bağlantı şu anki özetindir; kendiliğinden güncellenmez.', (veli ? '' : 'Kursta ya da özel derste karekodu gösterebilirsin. ') +
        'Uygulama kimseye bir şey göndermez; bağlantıyı sen iletirsin. Özet, adresin # işaretinden sonraki parçasında durur ve bizim sunucumuzdan geçmez; bağlantıyı ilettiğin uygulama tamamını taşır. Velin ya da öğretmenin kendi cihazlarını bağladıysa, kaydettiği özetin kilitli bir kopyası sunucumuzda durur; içini okuyamayız. Yeni hafta için yeni bağlantı hazırlarsın.', { ad: 'Bağlantı nereye gider?' }),
      el('div', { class: 'dugmeler' },
        ui.dugme('Bitti', { tur: 'ikinci', tikla: bitir }),
        ui.dugme('Önizlemeye dön', { tur: 'sade', tikla: function () { akis.baglanti = null; adimGit('onizleme'); } })));
    kap.appendChild(kart);
  }

  /* ---------- ana görünüm kartları ---------- */
  function aslaKart() {
    return el('section', { class: 'kart sakin' }, ui.baslik('kilit', 'Asla paylaşılmayanlar'),
      el('ul', { class: 'madde-liste py-asla' }, (CM.ozetCiz ? CM.ozetCiz.ASLA : []).filter(function (m) { return m !== 'İlan profilin' || !CM.menudeMi || CM.menudeMi('ilan'); }).map(function (m) { return el('li', ui.simge('kilit', { boyut: 20 }), el('span', m)); })),
      el('p', { class: 'ikincil' }, 'Hangi satırı açarsan aç bağlantıya girmez.'));
  }

  function kimeKart() {
    var d = paylasDurum(), kucuk = kucukMu();      // paylasim.js · kapaliBaslar ile aynı ölçü
    function alt(kime) {
      var x = d[kime];
      if (x.son === null || x.gun === null) return 'Henüz bağlantı hazırlamadın.';
      if (x.gun >= 7) return 'Son özet ' + x.gun + '\u00a0gün önce hazırlandı; bu haftanınkini gönderebilirsin.';
      return 'Son özet ' + (x.gun === 0 ? 'bugün' : x.gun === 1 ? 'dün' : x.gun + '\u00a0gün önce') + ' hazırlandı.';
    }
    return el('section', { class: 'kart vurgu' }, ui.baslik('paylas', 'Bu haftanın özetini paylaş'),
      el('p', 'Neyin gideceğini sen seçersin; göndermeden önce aynısını görürsün.'),
      el('p', { class: 'ikincil' }, 'Yalnız tanıdığın öğretmenine gönder: okul, kurs ya da özel ders.' + (kucuk ? ' Emin değilsen veline sor.' : '')),
      el('div', { class: 'liste' },
        ui.satir({ simge: 'kisi', baslik: 'Velime', alt: alt('veli'), tikla: function () { basla('veli'); } }),
        ui.satir({ simge: 'kitap', baslik: 'Öğretmenime', alt: alt('ogretmen'), tikla: function () { basla('ogretmen'); } })),
      ui.neden('Kimse seni canlı izleyemez: bağlantı yalnız o anki özetini taşır.', DURUST, { ad: 'Nasıl çalışır?' }));
  }

  function oneriKart() {
    var d = V.al('dinlenme', {}) || {}, L = Array.isArray(d.veliOnerileri) ? d.veliOnerileri.filter(function (x) { return x && T.gecerli(x.tarih); }) : [];
    if (!L.length) return null;
    var bugun = T.bugun(), bekleyen = false;
    L = L.slice().sort(function (a, b) { return a.tarih < b.tarih ? 1 : -1; });
    var kart = el('section', { class: 'kart' }, ui.baslik('ay', 'Velinden gelen dinlenme önerileri'));
    kart.appendChild(el('div', { class: 'liste' }, L.map(function (o) {
      var durum = o.durum === 'kabul' ? ui.rozet('kabul ettin', 'iyi') : o.durum === 'ret' ? ui.rozet('şimdi değil dedin')
        : o.tarih < bugun ? ui.rozet('tarihi geçti') : ui.rozet('kararını bekliyor', 'sari');
      if (o.durum === 'bekliyor' && o.tarih >= bugun) bekleyen = true;
      return el('div', { class: 'satir py-oneri' },
        el('span', { class: 'satir-simge' }, ui.simge('ay')),
        el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, T.trTarih(o.tarih, { yil: true, gun: true })), el('span', { class: 'satir-alt' }, T.goreli(o.tarih))),
        durum,
        ui.dugme('', { tur: 'sade', simge: 'cop', sinif: 'simgeli', etiket: T.trTarih(o.tarih) + ' önerisini listeden kaldır', tikla: function () { oneriSil(o); } }));
    })));
    kart.appendChild(el('p', { class: 'ikincil' }, 'Karar senin; kabul edersen planına dinlenme günü olarak girer.'));
    if (bekleyen) kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Bugün ekranında karar ver', { tur: 'ikinci', tikla: function () { CM.ekran.git('bugun'); } })));
    return kart;
  }
  function oneriSil(o) {
    var yedek = { tarih: o.tarih, durum: o.durum };
    V.degistir('dinlenme', function (d) {
      d.veliOnerileri = (d.veliOnerileri || []).filter(function (x) { return !(x && x.tarih === yedek.tarih && x.durum === yedek.durum); });
    }, { haftaGunleri: [], tarihler: [], veliOnerileri: [] }).then(function () {
      CM.ekran.yenile();
      ui.bildir('Öneri listeden kaldırıldı.', { geriAl: function () {
        V.degistir('dinlenme', function (d) { if (!Array.isArray(d.veliOnerileri)) d.veliOnerileri = []; d.veliOnerileri.push(yedek); }, { haftaGunleri: [], tarihler: [], veliOnerileri: [] }).then(function () { CM.ekran.yenile(); });
      } });
    });
  }

  function gecmisKart() {
    var L = gecmis().filter(function (p) { return p && KIME[p.kime]; }).slice().sort(function (a, b) { return String(a.tarih) < String(b.tarih) ? 1 : -1; });
    var kart = el('section', { class: 'kart' }, ui.baslik('saat', 'Paylaşım geçmişi'));
    if (!L.length) {
      kart.appendChild(ui.davet({ simge: 'paylas', metin: 'Hazırladığın bağlantılar burada listelenir.', eylem: { ad: 'İlk özetimi hazırla', simge: 'oksag', tikla: function () { basla('veli'); } } }));
      return kart;
    }
    kart.appendChild(el('div', { class: 'liste' }, L.slice(0, 12).map(function (p) {
      var d = new Date(p.tarih), gun = isNaN(d.getTime()) ? '' : T.trTarih(T.iso(d), { yil: true }) + ' ' + T.saatYaz(T.saat(d));
      var adlar = (Array.isArray(p.satirlar) ? p.satirlar : []).map(satirAd).join(', ');
      return el('div', { class: 'satir py-gecmis' },
        el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, KIME[p.kime].ad + ' · ' + gun), el('span', { class: 'satir-alt' }, adlar || 'satır bilgisi yok')),
        ui.dugme('', { tur: 'sade', simge: 'cop', sinif: 'simgeli', etiket: gun + ' kaydını sil', tikla: function () { gecmisSil(p); } }));
    })));
    if (L.length > 12) kart.appendChild(el('p', { class: 'ikincil' }, 'Son 12 kayıt gösteriliyor; toplam ' + L.length + '.'));
    kart.appendChild(ui.neden(null, 'Burada yalnız ne zaman, kime ve hangi satırların hazırlandığı durur; özetin içeriği saklanmaz. Kaydı silmek gönderdiğin bağlantıyı geri almaz.', { ad: 'Burada ne saklanır?' }));
    return kart;
  }
  function gecmisSil(p) {
    var sira = gecmis().indexOf(p);
    V.degistir('paylasimlar', function (L) { var i = L.indexOf(p); if (i >= 0) L.splice(i, 1); }, []).then(function () {
      CM.ekran.yenile();
      ui.bildir('Kayıt silindi.', { geriAl: function () {
        V.degistir('paylasimlar', function (L) { L.splice(Math.max(0, Math.min(sira, L.length)), 0, p); }, []).then(function () { CM.ekran.yenile(); });
      } });
    });
  }

  function durdurKart() {
    return el('section', { class: 'kart' }, ui.baslik('yasak', 'Paylaşımı durdurmak'),
      ui.neden('Durdurmak, yeni bağlantı göndermemek demektir.', el('ul', { class: 'madde-liste' },
        el('li', ui.simge('bilgi', { boyut: 20 }), el('span', 'Gönderdiğin bir bağlantı geri çağrılamaz; karşı cihazda kalır.')),
        el('li', ui.simge('bilgi', { boyut: 20 }), el('span', 'Sen göndermedikçe kimse yeni bir şey göremez.')),
        el('li', ui.simge('bilgi', { boyut: 20 }), el('span', 'Karşı taraftan kayıtlı özetlerini silmesini isteyebilirsin; veli masasının ayarlarında bunun düğmesi var.'))), { ad: 'Gönderdiğim bağlantı ne olur?' }),
      ui.akordeon('Paylaşım kimliğimi yenile', [
        ui.neden('Özetlerin rastgele bir kimlik ve masana yazdığın adı taşır. Yenilersen eski kayıtlarla bağı kopar.', 'Kimlik, karşı tarafta aynı öğrencinin haftalarının birleşmesi içindir; adınla ilgisi yoktur. Adın görünmesini istemezsen Ayarlar › Profiller’den takma ad kullan. Yenilersen yeni özetlerin yeni bir öğrenci gibi görünür.', { ad: 'Ayrıntı' }),
        el('p', { class: 'ikincil' }, 'Daha önce gönderdiğin bağlantılar yine açılır; yenilemek onları silmez.'),
        el('div', { class: 'dugmeler' }, ui.dugme('Kimliği yenile', { tur: 'ikinci', simge: 'tekrar', tikla: kimlikYenile }))
      ]));
  }
  function kimlikYenile() {
    ui.onayla({ baslik: 'Paylaşım kimliği yenilensin mi?', metin: 'Bundan sonraki özetlerin karşı tarafta yeni bir öğrenci gibi görünür.', evet: 'Yenile', hayir: 'Vazgeç' }).then(function (evet) {
      if (!evet) return;
      var eski = (V.al('profil', {}) || {}).paylasimKimligi;
      V.degistir('profil', function (p) { p.paylasimKimligi = V.kimlik(); }, {}).then(function () {
        ui.bildir('Paylaşım kimliğin yenilendi.', { geriAl: function () { V.degistir('profil', function (p) { p.paylasimKimligi = eski; }, {}); } });
      });
    });
  }

  /* ---------- ekran ---------- */
  function ciz(kap, param) {
    if (!CM.ozetCiz) {
      kap.appendChild(el('p', { class: 'ikincil', role: 'status' }, 'Paylaşım ekranı hazırlanıyor…'));
      cizimYukle().then(function (tamam) {
        if (CM.ekran.aktif() !== 'paylas') return;
        if (tamam) { CM.ekran.yenile(); return; }
        ui.bosalt(kap);
        kap.appendChild(ui.bos({ simge: 'uyari', baslik: 'Paylaşım ekranı açılamadı', metin: 'Bağlantın kopmuş olabilir. Kayıtların yerinde duruyor.', eylem: { ad: 'Yeniden dene', tikla: function () { CM.ekran.yenile(); } } }));
      });
      return;
    }
    if (!akis && (param === 'veli' || param === 'ogretmen')) {
      akis = { kime: param, adim: kucukMu() ? 'once' : 'satir', satirlar: baslangicSatirlari(param), ozet: null, baglanti: null, veliBiliyor: false };
    }
    if (akis) {
      kap.appendChild(el('div', { class: 'geri-satir' }, el('button', { type: 'button', class: 'dugme sade', onclick: bitir }, ui.simge('oksol', { boyut: 20 }), 'Paylaş ekranına dön')));
      if (akis.adim === 'once') onceAdimi(kap);
      else if (akis.adim === 'satir') satirAdimi(kap);
      else if (akis.adim === 'onizleme') onizlemeAdimi(kap);
      else baglantiAdimi(kap);
      return;
    }
    /* Kartlar iki sütuna yükseklik dengeli akar (boş sütun kalmaz); okuma sırası = bu sıra. */
    if (!CM.ogretmenlerim) tanisYukle().then(function (t) { if (t && !akis && CM.ekran.aktif() === 'paylas' && !ui.pencereAcik()) CM.ekran.yenile(); });
    kap.appendChild(ui.sutunlu([kimeKart(), CM.ogretmenlerim ? CM.ogretmenlerim.kart() : null, CM.aile ? CM.acilir.kart(CM.aile.destekKart(), { ekran: 'paylas', kod: 'destek', ilk: true, ozet: 'İsteğe bağlı' }) : null, oneriKart(), gecmisKart(), durdurKart(), aslaKart()].filter(Boolean)));
  }

  CM.ekran.kaydet({ kod: 'paylas', ad: 'Paylaş', simge: 'paylas', sira: 150, grup: 'daha', ciz: ciz });
})();
