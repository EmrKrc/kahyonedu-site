/* Masadayım · veli ve öğretmen masasında "Cihazlarım" kartı ve pencereleri (1.1). Eşitlemenin kendisi esitlerol.js'tedir.
   · Motor (esitle.js + esitlerol.js) bu sayfada YALNIZ gerektiğinde yüklenir: cihaz bağlıysa açılışta, değilse karta basılınca. Bağlamayan kişide hiçbir şey değişmez.
   · "Başka cihazımda var" kök sayfadaki ilk ekranda da durur (karsilama.js); rol orada karekoddan anlaşılır.
   CM.rolCihaz: kart(yenile) · getir() · birak() (kayıtlar topluca silinmeden ÖNCE bağ kesilir; silme öbür cihazlara gitmez) · bagliMi() */
(function () {
  'use strict';
  var g = window, CM = g.CM = g.CM || {}, V = CM.veri, rol = CM.rol && CM.rol.burasi;
  if (CM.ROL_ESITLE === false || (rol !== 'veli' && rol !== 'ogretmen') || !V || !CM.ui) return;
  var ui = CM.ui, el = ui.el, BAYRAK = 'cm2_esitle_acik_kahyon-cm-esitle-rol-' + rol, yukSoz = null, sonHal = null, iptal = null, saat = null;
  function bagliMi() { try { return g.localStorage.getItem(BAYRAK) === '1'; } catch (e) { return false; } }
  function betik(ad) {
    return new Promise(function (coz, ret) {
      var s = g.document.createElement('script'); s.src = (CM.KOK || '../') + 'js/cekirdek/' + ad; s.async = false;
      s.onload = function () { coz(); }; s.onerror = function () { s.remove(); ret(new Error('yuklenemedi')); };
      g.document.head.appendChild(s);
    });
  }
  /* → Promise<CM.esitleRol>. Yarıda kalan yükleme sonraki basışta yeniden denenir. */
  function yukle() {
    if (!yukSoz) yukSoz = Promise.all([CM.qr ? null : betik('qr.js'), CM.esitleCekirdek ? null : betik('esitle.js')])
      .then(function () { return CM.esitleRol && CM.esitleRol.ver ? null : betik('esitlerol.js'); })
      .then(function () { if (!CM.esitleRol || !CM.esitleRol.ver) throw new Error('yuklenemedi'); CM.esitleRol.baslat(); return CM.esitleRol; });
    yukSoz.catch(function () { yukSoz = null; });
    return yukSoz;
  }
  function acilamadi() { ui.bildir('Şu an açılamadı. İnternetinizi denetleyip yeniden deneyin.', { tur: 'uyari' }); return false; }
  function dugmeler() { var a = el('div', { class: 'dugmeler' }); [].slice.call(arguments).forEach(function (x) { if (x) a.appendChild(x); }); return a; }
  function goreli(ms) {
    if (!ms) return 'henüz yok';
    var s = Math.max(0, Math.round((Date.now() - ms) / 1000)), t = new Date(ms);
    if (s < 60) return 'az önce'; if (s < 3600) return Math.floor(s / 60) + ' dakika önce'; if (s < 86400) return Math.floor(s / 3600) + ' saat önce';
    return t.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
  }

  var NEDEN = {
    yok: 'Bu kodla kayıt bulunamadı. Bağ kapatılmış ya da kod yanlış yazılmış olabilir.', ag: 'İnternete ulaşılamıyor. Bağlantı gelince yeniden deneyin.', cevrimdisi: 'İnternete ulaşılamıyor. Bağlantı gelince yeniden deneyin.',
    bekliyor: 'Sunucuya şu an ulaşılamadı. Biraz sonra yeniden deneyin.', sunucu: 'Sunucu şu an yanıt vermiyor. Biraz sonra yeniden deneyin.', yogun: 'Kısa sürede çok fazla denendi. Bir dakika sonra yeniden deneyin.',
    kod: 'Kod okunamadı. Harfleri tek tek denetleyin.', okunamadi: 'Kayıt okunamadı; hiçbir şey değiştirilmedi.', okunmadi: 'Kayıtlarınız bu tarayıcıda şu an açılamadı. Sayfayı yenileyip yeniden deneyin.',
    'yeni-surum': 'Kayıtlar Masadayım’ın daha yeni bir sürümüyle yazılmış. Sayfayı yenileyip yeniden deneyin.', zaten: 'Bu cihaz zaten bağlı.', guvenlik: 'Birleştirme güvenlik için durduruldu; kayıtlarınız bu cihazda aynen duruyor.',
    buyuk: 'Kayıtlar eşitlemek için çok büyük. Kayıtlarınız bu cihazda duruyor.', destek: 'Bu tarayıcı cihaz bağlamayı desteklemiyor.', kullanilmis: 'Bu kod kullanılmış ya da süresi dolmuş. Yeni cihazınızda “Yeni kod göster”e basın; yeni kod çıkar.',
    kapali: 'Bu cihaz bağlı değil.', sure: 'Kodun süresi doldu.', dolu: 'En çok 6 cihaz bağlanır. Önce bütün cihazların bağını kapatın, sonra yalnız kullandıklarınızı yeniden bağlayın.', kopuk: 'Bu cihazın bağı kaldırılmış.',
    yer: 'Bu cihazda yer kalmadığı için güncellenemedi. Yer açınca kendiliğinden sürer.', mesgul: 'Güncelleme şu an sürüyor. Biraz sonra yeniden deneyin.', cakisma: 'Şu an öbür cihazınız yazıyor. Biraz sonra yeniden deneyin.',
    'baska-rol': 'Bu karekod başka bir role ait: öğrenci, veli ve öğretmen masasının kayıtları ayrı durur. Hiçbir şey değiştirilmedi.'
  };
  function neden(k) { return NEDEN[k] || 'Bu işlem şu an yapılamadı. Biraz sonra yeniden deneyin.'; }
  /* Kartta yalnız kişinin bilmesi gereken hâl yazılır; kısa kesintiler kendiliğinden geçer. */
  var UYARI = { kopuk: 'Bağ başka bir cihazınızdan kapatılmış. Kayıtlarınız bu cihazda duruyor ama artık eşitlenmiyor.', okunamadi: NEDEN.okunamadi, 'yeni-surum': NEDEN['yeni-surum'], buyuk: NEDEN.buyuk, guvenlik: NEDEN.guvenlik, yer: NEDEN.yer,
    cevrimdisi: 'İnternet yok. Bağlantı gelince kendiliğinden güncellenir.', bekliyor: 'Sunucuya şu an ulaşılamıyor. Kendiliğinden yeniden denenecek.' };

  /* ---------- ekran kilidi varsa: vermeden ve kodu göstermeden önce o 4 rakam sorulur → Promise<bool> ---------- */
  function kilitNesnesi() { return V.kisi && (rol === 'veli' ? V.kisi.veliKilit : V.kisi.ozelKilit); }
  function kilitSor(metin) {
    var K = kilitNesnesi();
    if (!K || !K.var()) return Promise.resolve(true);
    var girdi = ui.girdi({ tur: 'password', inputmode: 'numeric', pattern: '[0-9]*', en: 4, autocomplete: 'off', 'aria-label': 'Ekran kilidi şifresi, 4 rakam' }), hata = el('p', { class: 'kk-hata', role: 'alert' });
    girdi.addEventListener('input', function () { girdi.value = girdi.value.replace(/\D/g, '').slice(0, 4); hata.textContent = ''; });
    girdi.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var b = p.alt.lastChild; if (b) b.click(); } });
    var p = ui.pencere({ baslik: 'Ekran kilidinizin şifresi', icerik: [el('p', metin), ui.alan('Şifre, 4 rakam', girdi), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: false }, { ad: 'Devam', tur: 'ana', tikla: function () {
        return K.dene(girdi.value).then(function (r) {
          if (r.tamam) return { tamam: true };
          girdi.value = ''; hata.textContent = r.bekle ? 'Çok fazla yanlış deneme. ' + r.bekle + ' saniye sonra yeniden deneyin.' : r.hata || 'Şifre yanlış.'; girdi.focus(); return false;
        });
      } }] });
    return p.bitti.then(function (v) { return !!(v && v.tamam); });
  }

  /* ---------- kurtarma kodu ---------- */
  function kodGoster(R, ilk) {
    return R.kod().then(function (kod) {
      if (!kod) return;
      var kodEl = CM.esitleCekirdek.kodYazi(kod, 'Kurtarma kodu'), gizle = el('p', { class: 'ikincil', 'aria-live': 'polite' }, 'Güvenliğiniz için kod 5 dakika sonra kendiliğinden gizlenir.');
      var p = ui.pencere({ baslik: 'Kurtarma kodunu kâğıda yazın', icerik: el('div', { class: 'yigin' },
        el('p', (ilk ? 'Yeni cihazınız bağlandı. ' : '') + 'Bütün cihazlarınızı kaybederseniz kayıtlarınızı bu kodla geri getirirsiniz.'), kodEl,
        ui.bilgi('Yalnız kâğıda yazın; fotoğrafını çekmeyin, kimseye göndermeyin. Kodu alan kişi bütün kayıtlarınızı görür. Bu kodu biz de bilmeyiz.', 'uyari'), gizle), eylemler: [{ ad: 'Tamam', tur: 'ana' }] });
      var bitis = Date.now() + 300000, z = setInterval(function () { if (Date.now() < bitis) return; clearInterval(z); if (!kodEl.isConnected) return; kodEl.textContent = 'Kod gizlendi.'; gizle.textContent = 'Yeniden görmek için: Cihazlarım › Daha fazlası › “Kurtarma kodunu göster”.'; }, 1000);
      return p.bitti.then(function () { clearInterval(z); });
    });
  }

  /* ---------- VEREN: kayıtlar bu cihazda ---------- */
  function kodAl() {
    var C = CM.esitleCekirdek, hata = el('p', { class: 'kk-hata', role: 'alert' }), p = null;
    function devam() { var c = C.kodCoz(girdi.value); if (c.hata) { hata.textContent = c.hata === 'toplam' ? 'Kod hatalı görünüyor. Harfleri tek tek denetleyin.' : 'Kod eksik ya da yanlış. 28 karakter olmalı.'; girdi.focus(); return; } p.kapat({ kod: girdi.value }); }
    var girdi = C.kodAlani(devam); girdi.addEventListener('input', function () { hata.textContent = ''; });
    var elle = el('div', { class: 'yigin sik', hidden: true }, ui.alan('Yeni cihazınızın ekranındaki kod', girdi), dugmeler(ui.dugme('Devam', { tur: 'ana', tikla: devam })));
    var elleSor = el('div', { class: 'yigin sik' }, el('p', 'Kameranız yoksa ya da açılmıyorsa:'), dugmeler(ui.dugme('Kodu elle yazın', { tur: 'ikinci', tikla: function () { kam.kapat(); hata.textContent = ''; elleAc(); } })));
    function elleAc() { elleSor.hidden = true; elle.hidden = false; try { girdi.focus(); } catch (e) { /* yok say */ } }
    var kam = C.kameraEk({ siz: true, tur: 'ana', desen: /#ver=([A-Za-z0-9\-]+)/, hata: hata, olmadi: elleAc, bulundu: function (k) { p.kapat({ kod: k }); },
      yabanci: function () { return 'Bu, yeni cihazınızın karekodu değil. Yeni cihazınızda “Başka cihazımda var”a basın, oradaki karekodu okutun.'; } });
    kam.dugme.setAttribute('data-ilk-odak', '');
    p = ui.pencere({ baslik: 'Yeni cihazınızı bağlayın', icerik: el('div', { class: 'yigin' },
      el('ol', { class: 'es-adim' },
        el('li', 'Yeni cihazınızda Masadayım’ı açın ve ilk ekranda “Başka cihazımda var”a basın.', el('small', rol === 'veli' ? 'Orada veli masası açıksa: Ayarlar ve yedek › Cihazlarım › “Cihaz bağla”.' : 'Orada öğretmen masası açıksa: Ayarlar ve yedek › Cihazlarım › “Cihaz bağla”.')),
        el('li', 'Ekrana gelen karekodu ', el('b', 'bu penceredeki “Kamerayla okut” ile'), ' okutun. Telefonun kendi Kamera uygulamasını kullanmayın. Kod 5 dakika geçerlidir.')),
      dugmeler(kam.dugme), kam.video, hata, elleSor, elle), eylemler: [{ ad: 'Kapat', tur: 'ikinci', deger: null }] });
    return p.bitti.then(function (v) { kam.kapat(); return v && v.kod ? v.kod : null; });
  }
  function onay(kod) {
    var C = CM.esitleCekirdek, hata = el('p', { class: 'kk-hata', role: 'alert' }), kutu = el('input', { type: 'checkbox', id: 'rcVerOnay' });
    kutu.addEventListener('change', function () { hata.textContent = ''; });
    return ui.pencere({ baslik: 'Kayıtlar yeni cihaza verilsin mi?',
      icerik: [el('p', 'Bu kod, yeni cihazınızın ekranındaki kodla aynı mı?'), C.kodYazi(C.kodBicimle(kod), 'Yeni cihazın kodu'),
        el('label', { class: 'es-onay', for: 'rcVerOnay' }, kutu, el('span', 'Bu kod şu an kendi cihazımın ekranında yazıyor.')), hata,
        ui.bilgi(rol === 'veli' ? 'Yalnız kendi cihazınıza verin. Kodu size başkası gönderdiyse vazgeçin; o kişi çocuğunuzun özetlerini ve bütün kayıtlarınızı görür.' : 'Yalnız kendi cihazınıza verin. Kodu size başkası gönderdiyse vazgeçin; o kişi sınıflarınızı ve öğrenci özetlerini görür.', 'uyari')],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: null }, { ad: 'Evet, ver', tur: 'ana', tikla: function () { if (kutu.checked) return { tamam: true }; hata.textContent = 'Vermek için kutuyu işaretleyin.'; kutu.focus(); return false; } }] })
      .bitti.then(function (v) { return !!(v && v.tamam); });
  }
  function olmadi(s, ek) { return ui.pencere({ baslik: 'Bağlanamadı', icerik: [el('p', neden(s.durum)), el('p', { class: 'ikincil' }, ek || 'Kayıtlarınız yerinde duruyor.')], eylemler: [{ ad: 'Tamam', tur: 'ana' }] }).bitti.then(function () { return false; }); }
  function verAkisi() {
    return yukle().then(function (R) {
      return kilitSor('Yeni cihazınıza vermek için ekran kilidinizin şifresini yazın.').then(function (ok) { return ok ? kodAl() : null; }).then(function (kod) {
        if (!kod) return false;
        return onay(kod).then(function (evet) {
          if (!evet) return false;
          ui.bildir('Veriliyor…', { sure: 2000 });
          return R.acikMi().then(function (vardi) {
            return (vardi ? Promise.resolve({ durum: 'tamam' }) : R.ac()).then(function (s) {
              if (s.durum !== 'tamam') return olmadi(s);
              return R.ver(kod).then(function (v) {
                if (v.durum !== 'tamam') { if (!vardi) return R.hepsiniKes().then(function (h) { return h.durum === 'tamam' ? null : R.ayril(); }).then(function () { return olmadi(v); }); return olmadi(v); }      // ilk bağlama yarım kaldıysa iz bırakmaz: sunucudaki kilitli kopya da boşaltılır
                ui.bildir('Verildi. Yeni cihazınızda kayıtlarınız birkaç saniye içinde açılır.');
                return (vardi ? Promise.resolve() : kodGoster(R, true)).then(function () { return true; });
              });
            });
          });
        });
      });
    }, acilamadi);
  }

  /* ---------- ALAN: kayıtlar öbür cihazda ---------- */
  function geldi() { ui.bildir('Kayıtlarınız bu cihaza geldi ve birleşti.'); }
  function getir() {
    return yukle().then(function (R) { return R.acikMi().then(function (a) { if (a) { ui.bildir('Bu cihaz zaten bağlı.'); return false; } return getirPencere(R); }); }, acilamadi);
  }
  function getirPencere(R) {
    return new Promise(function (coz) {
      var BEKLE = 'Öbür cihazınız bekleniyor…', C = CM.esitleCekirdek, durumEl = el('p', { class: 'es-bekle', role: 'status', 'aria-live': 'polite' }, BEKLE), sayac = el('p', { class: 'ikincil es-sayac' }, ''), bitti = false, kapandi = false, z = null, p;
      var h = C.eslesBekle({ rol: rol, bildir: function (k) { if (bitti) return; if (k === 'geliyor') { durumEl.textContent = 'Öbür cihazınız onay verdi. Kayıtlar getiriliyor…'; sayac.textContent = ''; clearInterval(z); } else durumEl.textContent = k === 'ag' ? 'İnternete ulaşılamıyor. Bağlantı gelince kendiliğinden sürer.' : BEKLE; } });
      var qr = el('div', { class: 'es-qr', role: 'img', 'aria-label': 'Bağlama karekodu' }), svg = h.kod && CM.qr && CM.qr.svg ? CM.qr.svg('https://kahyonmasa.com.tr/#ver=' + h.kod, { kenar: 2, boyut: 220, duzey: 'M', etiket: 'Bağlama karekodu' }) : null, kodEl = C.kodYazi(h.kod || '', 'Geçici bağlama kodu');
      if (svg) qr.innerHTML = svg; else qr.hidden = true;
      p = ui.pencere({ baslik: 'Kayıtlarınızı öbür cihazınızdan getirin', genis: true, icerik: el('div', { class: 'yigin' },
        el('div', { class: 'es-getir' },
          el('div', { class: 'yigin sik' }, el('ol', { class: 'es-adim' },
            el('li', 'Öbür cihazınızda Masadayım’da ' + (rol === 'veli' ? 'veli' : 'öğretmen') + ' masanızı açın.'), el('li', 'Ayarlar ve yedek › Cihazlarım › “Cihaz bağla” ya da “Yeni cihazınızı bağlayın”a basın.'), el('li', 'Bu karekodu okutun. Kamerası yoksa kodu elle yazın.')),
            el('p', { class: 'ikincil' }, 'Bu cihazda da kayıt varsa birleşir; hiçbiri silinmez.')),
          el('div', { class: 'yigin sik' }, qr, kodEl, durumEl, sayac)),
        ui.bilgi('Yalnız kendi cihazınızla okutun. Başkası okutursa bütün kayıtlarını görür. Kod 5 dakika geçerlidir ve bir kez kullanılır.', 'uyari'),
        el('div', { class: 'es-ayri' }, el('p', 'Öbür cihazınız yanınızda değilse:'), dugmeler(ui.dugme('Kurtarma kodum var', { tur: 'ikinci', tikla: function () { p.kapat({ kurtarma: true }); } })))),
        eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: null }] });
      function kalan() { var sn = Math.max(0, Math.round((h.bitis - Date.now()) / 1000)); sayac.textContent = 'Kalan süre: ' + Math.floor(sn / 60) + ':' + ('0' + (sn % 60)).slice(-2); }
      kalan(); z = setInterval(function () { if (!kodEl.isConnected) { clearInterval(z); return; } kalan(); }, 1000);
      h.bitti.then(function (s) {
        bitti = true; clearInterval(z);
        if (s.durum === 'tamam') { p.kapat({ tamam: true }); geldi(); return; }
        if (s.durum === 'iptal' || kapandi) return;
        qr.hidden = true; kodEl.hidden = true; sayac.textContent = ''; durumEl.textContent = neden(s.durum) + ' Bu cihazdaki kayıtlarınız silinmedi.';
        if (p.alt.firstChild) p.alt.firstChild.textContent = 'Kapat';
        if (s.durum !== 'zaten' && s.durum !== 'destek') p.alt.appendChild(ui.dugme('Yeni kod göster', { tur: 'ana', tikla: function () { p.kapat({ yeniden: true }); } }));
      });
      p.bitti.then(function (v) {
        kapandi = true; clearInterval(z); h.iptal();
        if (v && v.yeniden) getirPencere(R).then(coz); else if (v && v.kurtarma) kurtarmaYaz(R).then(coz); else coz(!!(v && v.tamam));
      });
    });
  }
  function kurtarmaYaz(R) {
    var C = CM.esitleCekirdek, hata = el('p', { class: 'kk-hata', role: 'alert' }), p, girdi = C.kodAlani(function () { var b = p && p.alt.lastChild; if (b) b.click(); });
    girdi.addEventListener('input', function () { hata.textContent = ''; });
    p = ui.pencere({ baslik: 'Kurtarma kodunu yazın', icerik: [el('p', 'Kâğıda yazdığınız 28 karakterli kodu yazın. Tireleri biz koyarız.'), ui.alan('Kurtarma kodu', girdi), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: false }, { ad: 'Devam', tur: 'ana', tikla: function () {
        return R.kodlaKatil(girdi.value, rol).then(function (s) { if (s.durum === 'tamam') return { tamam: true }; hata.textContent = neden(s.durum); girdi.focus(); return false; });
      } }] });
    return p.bitti.then(function (v) { if (v && v.tamam) { geldi(); return true; } return false; });
  }

  /* ---------- bağ kesme ---------- */
  function birak() {
    return yukle().then(function (R) { return R.ayril().then(function (s) { return !!s && s.durum === 'tamam'; }); }, function () { return !bagliMi(); });      // yüklenemedi ve bağ yoksa silmeye engel yok; bağ varsa silinmez
  }

  /* Bağ kaldırma düğmesi: süren güncelleme bitmediyse (yavaş internet) bağ kalkmaz ve öyle söylenir. */
  function bagKaldir(R) { return R.ayril().catch(function () { return null; }).then(function (s) { if (s && s.durum === 'tamam') return true; ui.bildir('Şu an kaldırılamadı: kayıtlarınız güncelleniyor. Biraz sonra yeniden deneyin.', { tur: 'uyari' }); return false; }); }

  /* ---------- kart ---------- */
  var SIMGE = { telefon: 'telefon', tablet: 'tablet', bilgisayar: 'bilgisayar' }, TUR = { telefon: 'Telefon', tablet: 'Tablet', bilgisayar: 'Bilgisayar' };
  function kart() {
    var govde = el('div', { class: 'yigin sik rc-govde' }), k = el('section', { class: 'kart' }, ui.baslik('telefon', 'Cihazlarım'), govde), acikDaha = false, imza = null, bag0 = bagliMi(), bagSaat = 0;
    function bagsiz() {
      imza = null; ui.bosalt(govde);
      govde.appendChild(el('p', 'Telefonunuz, tabletiniz ve bilgisayarınız aynı kayıtları göstersin. Bir kez bağlayın; sonra kendiliğinden aynı kalır.'));
      govde.appendChild(dugmeler(ui.dugme('Cihaz bağla', { tur: 'ikinci', simge: 'telefon', tikla: sec })));
      govde.appendChild(ui.neden(null, 'Siz bağlamadıkça kayıtlarınız yalnız bu cihazda durur. Bağlayınca kayıtlar bu cihazda kilitlenir, öyle gönderilir; anahtar yalnız sizin cihazlarınızdadır, içini biz okuyamayız.' + (rol === 'ogretmen' ? ' Öğrenci özetleri de aynı kilitle gider.' : ' Çocuğunuzun kendi masasına dokunulmaz.'), { ad: 'Kayıtlarım nasıl korunur?' }));
    }
    function sec() {
      ui.pencere({ baslik: 'Cihaz bağla', icerik: [el('p', 'Kayıtlarınız hangi cihazda?'), el('p', { class: 'ikincil' }, 'İkisinde de varsa birini seçin; kayıtlar birleşir, hiçbiri silinmez.')],
        eylemler: [{ ad: 'Bu cihazda', tur: 'ikinci', deger: 'ver' }, { ad: 'Öbür cihazımda: buraya getir', tur: 'ana', deger: 'getir' }] })
        .bitti.then(function (v) { return v === 'ver' ? verAkisi() : v === 'getir' ? getir() : false; }).then(ciz);
    }
    function bagli(R, b, yedek) {
      var hal = b.kopuk ? 'kopuk' : R.durum().kod, im = JSON.stringify([b.cihazlar.map(function (c) { return c.id; }), b.kopuk, hal, yedek.length]), zaman = k.querySelector('.rc-zaman');
      if (im === imza && zaman) { zaman.textContent = goreli(b.son); return; }
      imza = im; ui.bosalt(govde);
      govde.appendChild(el('p', { 'aria-live': 'polite' }, el('b', b.kopuk ? 'Bağ kapatılmış' : 'Bağlı'), ' · son güncelleme: ', el('span', { class: 'rc-zaman' }, goreli(b.son))));
      if (UYARI[hal]) govde.appendChild(ui.bilgi(UYARI[hal], 'uyari'));
      if (b.kopuk) { govde.appendChild(dugmeler(ui.dugme('Eski bağı kaldır', { tur: 'ana', tikla: function () { bagKaldir(R).then(ciz); } }))); return; }
      govde.appendChild(el('div', { class: 'cihaz-kutu' }, el('p', { class: 'cihaz-say' }, el('b', b.cihazlar.length + ' cihaz bağlı')), el('ul', { class: 'cihaz-liste', 'aria-label': 'Bağlı cihazlar' }, b.cihazlar.map(function (c) {
        return el('li', { class: 'cihaz' + (c.bu ? ' bu' : '') }, ui.simge(SIMGE[c.tur] || 'telefon', { boyut: 22 }), el('span', { class: 'cihaz-yazi' }, el('b', TUR[c.tur] || 'Cihaz'), el('span', { class: 'cihaz-alt' }, c.bu ? 'bu cihaz' : 'son açılış: ' + goreli(c.son)))); }))));
      govde.appendChild(el('p', { class: 'ikincil' }, 'Bütün cihazlarınız kendiliğinden aynı kalır; düğmeye basmanız gerekmez.'));
      govde.appendChild(dugmeler(ui.dugme('Yeni cihazınızı bağlayın', { tur: 'ikinci', simge: 'telefon', tikla: function () { verAkisi().then(ciz); } })));
      var daha = ui.akordeon('Daha fazlası', el('div', { class: 'yigin sik' },
        dugmeler(ui.dugme('Şimdi güncelle', { tur: 'ikinci', simge: 'tekrar', tikla: function () { R.esitle().then(function (s) { ui.bildir(s.durum === 'tamam' ? 'Güncel.' : neden(s.durum), s.durum === 'tamam' ? {} : { tur: 'uyari' }); ciz(); }); } }),
          ui.dugme('Kurtarma kodunu göster', { tur: 'ikinci', simge: 'kilit', tikla: function () { kilitSor('Bu kod yalnız sizin içindir. Ekran kilidinizin şifresini yazın.').then(function (ok) { if (ok) kodGoster(R, false); }); } }),
          yedek.length ? ui.dugme('Önceki hâle dön', { tur: 'ikinci', tikla: function () { geriDon(R, yedek).then(ciz); } }) : null),
        el('p', { class: 'ikincil' }, 'Cihazınızı kaybettiyseniz “Bütün cihazlarda kapat”a basın, sonra kullandıklarınızı yeniden bağlayın; kayıp cihaz yeni kayıtlarınızı alamaz.'),
        dugmeler(ui.dugme('Yalnız bu cihazın bağını kaldır', { tur: 'ikinci', tikla: function () {
          ui.onayla({ siz: true, baslik: 'Bu cihazın bağı kaldırılsın mı?', metin: 'Kayıtlarınız bu cihazda kalır ama artık öbür cihazlarınızla eşitlenmez; bu cihaza yeni kayıt gelmez. Öbür cihazlarınız birbirine bağlı kalır, listelerinde bu cihazın adı durabilir.', evet: 'Bağı kaldır', hayir: 'Vazgeç' }).then(function (e) { if (e) bagKaldir(R).then(function (t) { if (t) ui.bildir('Bu cihazın bağı kaldırıldı.'); ciz(); }); });
        } }), ui.dugme('Bütün cihazlarda kapat', { tur: 'tehlike', tikla: function () {
          ui.onayla({ siz: true, baslik: 'Bütün cihazların bağı kapatılsın mı?', metin: 'Sunucudaki kilitli kopya silinir. Her cihazdaki kayıtlar o cihazda kalır ama artık eşitlenmez.', evet: 'Hepsini kapat', hayir: 'Vazgeç', tehlike: true }).then(function (e) {
            if (!e) return; return kilitSor('Bağı kapatmak için ekran kilidinizin şifresini yazın.').then(function (ok) { if (!ok) return; return R.hepsiniKes().then(function (s) { ui.bildir(s.durum === 'tamam' ? 'Bütün cihazların bağı kapatıldı.' : 'Şu an kapatılamadı. İnternetinizi denetleyip yeniden deneyin.', s.durum === 'tamam' ? {} : { tur: 'uyari' }); ciz(); }); });
          });
        } }))));
      daha.open = acikDaha; daha.addEventListener('toggle', function () { acikDaha = daha.open; }); govde.appendChild(daha);
    }
    /* Bağ kurulunca ya da kalkınca sayfanın öbür kartlarındaki “yalnız bu cihazda” gibi sözler de değişsin: sayfa bir kez yeniden çizilir. Pencere açıksa kapanması beklenir. */
    function bagSoyle() {
      if (bagliMi() === bag0) return;
      function bekle() { clearTimeout(bagSaat); bagSaat = setTimeout(function () { if (k.isConnected) bagSoyle(); }, 400); }
      if (ui.pencereAcik()) { bekle(); return; }
      ui.pencereSonrasi(function () {
        if (!k.isConnected || bagliMi() === bag0) return;
        if (ui.pencereAcik()) { bekle(); return; }      // bir pencere kapanırken ardından “Kurtarma kodu” açılır: onun da kapanması beklenir
        bag0 = !bag0; try { CM.olay.yay('rol-bag', {}); } catch (e) { /* yok say */ }
      });
    }
    function ciz() {
      bagSoyle();
      if (!bagliMi() && !(CM.esitleRol && CM.esitleRol.bilgi)) { bagsiz(); return Promise.resolve(); }
      return yukle().then(function (R) { return Promise.all([R.bilgi(), R.yedekListe()]).then(function (x) { if (x[0]) bagli(R, x[0], x[1]); else bagsiz(); }); })
        .catch(function () { ui.bosalt(govde); imza = null; govde.appendChild(ui.bilgi('Cihaz bilgisi şu an açılamadı. İnternet gelince sayfayı yenileyin.', 'uyari')); });
    }
    if (iptal) iptal(); clearInterval(saat);
    iptal = CM.olay.dinle('esitle-rol', function () { if (!k.isConnected) { if (iptal) iptal(); iptal = null; clearInterval(saat); return; } ciz(); });
    saat = setInterval(function () { if (!k.isConnected) { clearInterval(saat); return; } if (imza) ciz(); }, 30000);
    ciz(); return k;
  }
  function geriDon(R, L) {
    var secili = String(L[L.length - 1].i), ul = el('div', { class: 'yigin sik', role: 'radiogroup', 'aria-label': 'Dönülecek hâl' });
    L.slice().reverse().forEach(function (x, n) {
      var t = new Date(x.z), r = el('input', { type: 'radio', name: 'rcYedek', value: String(x.i), checked: n === 0, class: 'rc-sec' });
      r.addEventListener('change', function () { secili = r.value; });
      ul.appendChild(el('label', { class: 'rc-satir' }, r, el('span', t.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) + ' ' + t.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) + ' · ' + x.ozet)));
    });
    return ui.pencere({ baslik: 'Önceki hâle dön', icerik: [ul, ui.bilgi('Kayıtlarınız seçtiğiniz hâle döner; öbür cihazlarınız da bu hâle gelir. Şu anki hâl de yedeklenir, isterseniz geri alırsınız.', 'uyari')],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci', deger: false }, { ad: 'Bu hâle dön', tur: 'tehlike', deger: true }] }).bitti.then(function (v) {
      if (v !== true) return false;
      return kilitSor('Önceki hâle dönmek için ekran kilidinizin şifresini yazın.').then(function (ok) { return ok ? R.geriDon(+secili) : null; }).then(function (s) { if (s) ui.bildir(s.durum === 'tamam' ? 'Kayıtlarınız seçtiğiniz hâle döndü.' : neden(s.durum), s.durum === 'tamam' ? {} : { tur: 'uyari' }); return !!s; });
    });
  }

  CM.rolCihaz = { kart: kart, getir: getir, ver: verAkisi, birak: birak, bagliMi: bagliMi, ozet: function () { return bagliMi() ? 'Bağlı' : 'Yalnız bu cihaz'; } };
  /* Bağlı cihazda motor sayfa açılıp ekran çizildikten sonra yüklenir; ilk çizimi geciktirmez. */
  /* İlk ekrandan "Başka cihazımda var" ile gelindi (esitle.js · E.ilkGetir): bir kez söylenir. */
  function geldiSoyle() {
    var r = null; try { r = g.sessionStorage.getItem('cm-rol-geldi'); g.sessionStorage.removeItem('cm-rol-geldi'); } catch (e) { /* yok say */ }
    if (r === rol) ui.bildir('Kayıtlarınız geldi. Cihazlarınız artık birlikte güncellenir.');
  }
  if (CM.olay && CM.olay.dinle) CM.olay.dinle('acilis-bitti', function () { setTimeout(geldiSoyle, 400); });
  function basla() { if (bagliMi() && !CM.ornekKip) setTimeout(function () { yukle().catch(function () { setTimeout(basla, 60000); }); }, 300); }
  if (g.document.readyState === 'complete') basla(); else g.addEventListener('load', basla);
})();
