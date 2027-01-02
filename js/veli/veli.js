/* Kahyon Çalışma Masası · veli sayfası.
   Sunucu yok: çocuk kendi uygulamasında "Paylaş → Velime" ile bağlantı üretir; veli bu sayfada açar (#p=<kod>).
   Özet çözülür, şema denetiminden geçer (CM.paylasim.coz), veli isterse cihazına kaydeder; # parçası hemen silinir.
   Koleksiyonlar (yalnız bunlar okunur/yazılır; öğrenci koleksiyonları bu sayfada GÖSTERİLMEZ):
     veli_ogrenciler [{kimlik, takmaAd, program, etiket, ozetler:[özet v1 … son iki yıl], not, bekliyor?}]
                     bekliyor:true → velinin kendi açtığı, henüz özet bağlanmamış kart (kimlik yerel 'y…'); ilk özet bağlanınca kimlik özetin k değeri olur.
                     eski:[k…] → çocuk masasında "Kimliği yenile" dediyse velinin aynı karta bağladığı önceki kimlikler.
     veli_ayar       {secili, tema, renk, hitap, hatirlatmaSaat, oneriler:[{kimlik, tarih, zaman}]}
     veli_ek         {_iz:1, _veli:{ortakSoruldu:'YYYY-AA-GG', adimlar:[{hb, kod | metin, sonuc}], …}} — 23.12'den sonraki YENİ alanlar buraya yazılır, veli_ayar'a değil (eski sürümlü açık sekme
                     bu koleksiyonu hiç yazmaz; js/cekirdek/ortakrol.js `ek`). Yedeğe girer; “Bütün veli kayıtlarını sil” onu da siler.
                     kendim, tarihler, hafta: js/cekirdek/kendim.js ve rolnot.js · ev, evHafta: js/veli/ev.js · arsiv [{id: çocuk kartının kimliği, g}]: listeden kaldırılan kart (silinmez)
   24.12: tek sayfa, menülü VELİ MASASI oldu (kabuk: js/cekirdek/rolmasa.js). Bölümler: Bugün (#/) · Çocuğum · Kendim için · Defterim · Evin düzeni · Takvim · Okumalar · Bu haftam · Sessiz saat · Ayarlar.
   Eski adresler çalışır: #/ Bugün'dür, #/ayarlar ve #/ornek aynı; #p= ile gelen özet Bugün'ün en üstünde açılır.
   19.12: veli sayfasını kendisi kurar (hitap adı, çocuk kartları, isteğe bağlı kilit); gelen özet karta EŞLEŞTİRİLEREK kaydedilir;
   "Örnekle gez" (#/ornek) uydurma veriyle aynı ekranı çizer ve hiçbir şey kaydetmez (yazmalar bellekteki kopyaya gider).
   Özetten gelen bütün metinler güvenilmezdir; yalnız metin düğümü olarak yazılır. */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih, P = CM.paylasim, OC = CM.ozetCiz;

  var DURUST = 'Bu sayfa, çocuğunuzun gönderdiği paylaşım bağlantısıyla özeti gösterir; yeni haftayı görmek için yeni bir bağlantı gerekir.';
  var EN_COK_OZET = 104;                                                       // iki yıl: 12 haftadan sonra eski hafta sessizce siliniyordu (22.12)
  var kap, baslikEl;
  var gelen = null;         // {ozet, kod} — açılan ama henüz kaydedilmemiş özet (yalnız veli için hazırlanmış olan); kod: “Bağlantıyı kopyala” için, yalnız bellekte, sayfa kapanınca gider
  var gelenHata = null;     // 'metin' ya da {baslik, metin}
  var gosterilen = null;    // seçili çocukta gösterilen özetin ut değeri (null = en yeni)
  var oneriSonuc = null;    // {kimlik, tarih, baglanti}
  var odakIste = null;
  var ornek = null;         // örnek modunda {cocuklar, ayar}: yalnız bellekte
  var gelenHedef = null;    // eşleştirme seçimi: kartın kimliği | '+yeni' | null (seçilmedi)
  var acik = { daha: false, gelen: null }, davetAcik = false;   // gelen: null → ilk hâl (bilgisayarda açık, telefon ve tablette kapalı)
  var odakKaydir = false;   // istenen odak ekranın dışındaysa oraya gidilir (“Kayıtlı özete git”)
  var tasindiGoster = false;   // eski kullanıcıya bir kez: “Çocuğunuzun özetleri artık ‘Çocuğum’ bölümünde.”
  var masa = null, K = null, O = null, N = null, EV = null;   // kabuk (CM.rolMasa) ve bölüm modülleri: Kendim için, Okumalar, Defterim, Evin düzeni
  var soruSira = 0;         // “Başka soru”: yalnız bellekte
  var D_KIMLIK = /^[A-Za-z0-9_-]{1,40}$/;
  var kilit = null;
  var EK_KISI = '_veli', EK = CM.ortakRol && CM.ortakRol.ek ? CM.ortakRol.ek('veli_ek', 'veli_ayar') : null;

  /* ---------- veri ---------- */
  /* Ek kayıt (veli_ek): örnek modunda yalnız bellekteki kopya okunur ve değişir. */
  function ekAl(alan, vars) { if (ornek) return ornek.ek && alan in ornek.ek ? ornek.ek[alan] : vars; return EK ? EK.al(EK_KISI, alan, vars) : vars; }
  function ekDegistir(fn) { if (ornek) { if (!ornek.ek) ornek.ek = {}; fn(ornek.ek); return Promise.resolve(true); } return EK ? EK.degistir(EK_KISI, fn).then(function (t) { swKur(); return t; }) : Promise.resolve(false); }
  /* Velinin kendi kayıtlarından biri var mı (çocuk kartı olmasa da)? İnternetsiz açılış, yedek hatırlatması ve iPhone uyarısı bunu da sayar. Yalnız gerçek kayda bakar. */
  function kendiKayit() {
    if (!EK) return false;
    var k = EK.al(EK_KISI, 'kendim', null);
    function dizi(x) { return Array.isArray(x) && x.length > 0; }
    return (!!k && typeof k === 'object' && ['yollar', 'kayit', 'notlar', 'yildiz', 'satir'].some(function (a) { return dizi(k[a]); }))
      || ['adimlar', 'evHafta', 'tarihler', 'hafta'].some(function (a) { return dizi(EK.al(EK_KISI, a, null)); }) || !!EK.al(EK_KISI, 'ev', null);
  }
  /* Listeden kaldırılan kart silinmez: kimliği `arsiv`de durur, Çocuğum'da ve Bugün'de görünmez, Ayarlar'dan geri alınır. Yeni özeti gelirse kendiliğinden geri döner. */
  function arsivde(c) { var L = ekAl('arsiv', []); return Array.isArray(L) && L.some(function (x) { return x && x.id === c.kimlik; }); }
  function gorunen() { return cocuklar().filter(function (c) { return !arsivde(c); }); }
  function arsivCikar(kimlik) { return ekDegistir(function (e) { if (Array.isArray(e.arsiv)) e.arsiv = e.arsiv.filter(function (x) { return x && x.id !== kimlik; }); }); }
  function cocuklar() { var L = ornek ? ornek.cocuklar : V.al('veli_ogrenciler', []); return Array.isArray(L) ? L.filter(function (c) { return c && typeof c.kimlik === 'string'; }) : []; }
  function gercekAyar() { var a = V.al('veli_ayar', {}); return a && typeof a === 'object' && !Array.isArray(a) ? a : {}; }
  function ayar() { return ornek ? ornek.ayar : gercekAyar(); }
  /* Bütün yazmalar buradan geçer: örnek modunda yalnız bellekteki kopya değişir, cihaza hiçbir şey yazılmaz. */
  function degistir(kol, fn) {
    if (ornek) { fn(kol === 'veli_ogrenciler' ? ornek.cocuklar : ornek.ayar); return Promise.resolve(); }
    return V.degistir(kol, fn, kol === 'veli_ogrenciler' ? [] : {}).then(function (x) { if (kol === 'veli_ogrenciler') swKur(); return x; });
  }
  /* İnternetsiz açılış yalnız bu cihazda veli kaydı varsa kurulur (ilk ziyarette paket indirilmez). Kendi adımını seçmiş veli de kayıtlıdır (çocuk kartı olmasa da). */
  function swKur() { var L = V.al('veli_ogrenciler', []); if (CM.swKaydet && ((Array.isArray(L) && L.length) || kendiKayit())) CM.swKaydet(); }
  /* "Geri al", bildirim dururken "Örnekle gez"e geçilmiş olsa da GERÇEK kayda uygulanır: önce örnekten çıkılır. */
  function geri(fn) {
    var gercek = !ornek;
    return function () { if (gercek && ornek) { ornek = null; gosterilen = null; oneriSonuc = null; window.location.hash = '#/'; temaUygula(); } else if (!gercek && !ornek) return; fn(); };   // örnekteki silmenin geri alınışı, örnekten çıkılmışsa gerçek kayda dokunmaz
  }
  function ayarKoy(k, v) { return degistir('veli_ayar', function (a) { a[k] = v; }); }
  function kirp(x, n) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n); }
  function bekliyorMu(c) { return !!c && c.bekliyor === true && !ozetleri(c).length; }
  function programAd(kod) { var S = CM.sinav, p = null; try { p = kod && S && S.hazir ? S.program(kod) : null; } catch (e) { p = null; } return p ? (p.kisaAd || p.ad) : ''; }
  function cocukAd(c) { return (c && (c.etiket || c.takmaAd)) || 'Çocuğunuz'; }
  function utMs(o) { var t = Date.parse(o && o.ut); return isNaN(t) ? 0 : t; }
  function ozetleri(c) { return (c && Array.isArray(c.ozetler) ? c.ozetler : []).filter(function (o) { return o && o.tip === 'ozet'; }).slice().sort(function (a, b) { return utMs(a) - utMs(b); }); }
  /* Aynı haftanın önceki hâlleri (23.12): yeni özet gelince eskisi silinmez, kartın isteğe bağlı `onceki` listesinde durur (özet imzasızdır; sahte bir özet gerçeğini silemesin).
     Eski sürüm bu alanı okumaz, dokunmaz. Seçimdeki değeri 'onceki:<sıra>'dır. */
  function oncekiler(c) { return ozetleri({ ozetler: c && c.onceki }); }
  function oncekiKoy(c, ozet) {
    var s = JSON.stringify(ozet);
    if (!Array.isArray(c.onceki)) c.onceki = [];
    if (c.onceki.concat(c.ozetler || []).some(function (o) { return JSON.stringify(o) === s; })) return false;
    c.onceki.push(ozet);
    return true;
  }
  function secili() {
    var L = gorunen(), s = ayar().secili, i;
    for (i = 0; i < L.length; i++) if (L[i].kimlik === s) return L[i];
    return L[0] || null;
  }

  /* Özeti listeye işler. Döner: 'yeni' | 'guncel' (aynı haftanın yenisi geldi) | 'ayni' | 'eski' */
  /* Kart, özetin kimliğiyle (ya da karta daha önce bağlanmış eski kimlikle) bulunur. */
  function kartBul(L, k) {
    var i;
    for (i = 0; i < L.length; i++) if (L[i] && (L[i].kimlik === k || (Array.isArray(L[i].eski) && L[i].eski.indexOf(k) >= 0))) return L[i];
    return null;
  }
  /* hedef: velinin eşleştirme sorusunda seçtiği kartın kimliği. Özet bekleyen kart doğrudan bağlanır; dolu kart seçildiyse
     (çocuk masasının kimliğini yenilemiş) kartın kimliği yenisiyle değişir, eskisi `eski` listesinde kalır. Seçim yoksa yeni kart açılır. */
  function ozetIsle(L, ozet, hedef, yedekten) {
    var c = kartBul(L, ozet.k), i, sonuc = 'yeni';
    if (!c && hedef) {
      for (i = 0; i < L.length; i++) if (L[i] && L[i].kimlik === hedef) c = L[i];
      if (c) {
        if (Array.isArray(c.ozetler) && c.ozetler.length) { if (!Array.isArray(c.eski)) c.eski = []; c.eski.push(c.kimlik); if (c.eski.length > 10) c.eski.shift(); }
        c.kimlik = ozet.k;
      }
    }
    if (!c) { c = { kimlik: ozet.k, takmaAd: '', program: null, etiket: '', ozetler: [], not: '' }; L.push(c); }
    if (!Array.isArray(c.ozetler)) c.ozetler = [];
    // Aynı dakikada hazırlanmış ama içeriği değişmiş özet (ör. ek çalışma az önce bitti) 'aynı' sayılmaz.
    if (c.ozetler.some(function (o) { return o && o.ut === ozet.ut && JSON.stringify(o) === JSON.stringify(ozet); })) return 'ayni';
    var ayniHafta = c.ozetler.filter(function (o) { return o && o.hb === ozet.hb; });
    ozetIsle.onceki = false;
    if (ayniHafta.some(function (o) { return utMs(o) > utMs(ozet); })) { ozetIsle.onceki = oncekiKoy(c, ozet); return 'eski'; }
    if (ayniHafta.length) {
      sonuc = 'guncel'; c.ozetler = c.ozetler.filter(function (o) { return !o || o.hb !== ozet.hb; });
      ayniHafta.forEach(function (o) { oncekiKoy(c, o); });
    }
    c.ozetler.push(ozet);
    c.ozetler.sort(function (a, b) { return utMs(a) - utMs(b); });
    ozetIsle.dusen = null;
    if (!yedekten && sonuc === 'yeni' && c.ozetler.length > EN_COK_OZET) { ozetIsle.dusen = c.ozetler.shift(); if (ozetIsle.dusen === ozet) { ozetIsle.dusen = null; return 'sigmadi'; } }   // yalnız YENİ hafta eklenince; yedekte sınır işlemez
    var son = c.ozetler[c.ozetler.length - 1];
    if (son.a) c.takmaAd = son.a;
    if (son.pr) c.program = son.pr;
    delete c.bekliyor;
    return sonuc;
  }

  /* ---------- tema (veliye özgü; öğrencinin ayarına dokunmaz) ---------- */
  function temaUygula() {
    var t = (ornek && ornek.ayar.tema) || gercekAyar().tema, r = gercekAyar().renk, R = CM.renk;
    // Velinin kendi teması ve rengi varsa yalnız bu sayfada geçerlidir; yoksa bu cihazdaki masanın görünümü kalır. Uygulayan tek yer veri.js'tir (düğmenin simgesi de oradan).
    var y = EK ? EK.al(EK_KISI, 'yazi', null) : null;
    V.rolGorunum({ renk: R && R.gecerli(r) ? r : null, tema: t === 'acik' || t === 'koyu' || t === 'oto' ? t : null, yazi: y === 'buyuk' || y === 'normal' ? y : null }, !ornek);
  }
  V.temaRol = function (h) { V.temaOnce = h; V.temaUygula(); return ayarKoy('tema', h).then(temaUygula); };      // önce ekran (beklemeden), sonra kayıt

  /* ---------- gelen bağlantı ---------- */
  function adresTemizle(hedef) {
    try { window.history.replaceState(null, '', window.location.pathname + window.location.search + (hedef || '#/')); } catch (e) { /* yok say */ }
  }
  /* Yapıştırılan metin bütün bir ileti olabilir ("Bu haftaki özetim: https://…#p=KOD iyi akşamlar"): yalnız kod alınır. */
  /* Ayıklayıcı ortaktır (CM.paylasim.metindenOku: yalnız kod, tam adres, ileti metni); öğrenci masası ve öğretmen ekranı aynı işlevi kullanır. */
  function koduAyikla(metin) {
    var o = P.metindenOku ? P.metindenOku(metin) : null, m;
    if (o) return (o.tur ? '#' + o.tur + '=' : '') + o.kod;
    m = /#(p|odev|oneri)=([A-Za-z0-9._-]+)/.exec(String(metin || ''));
    return m ? '#' + m[1] + '=' + m[2] : metin;
  }
  /* Öğretmen için hazırlanan özet bu sayfada açılmaz: çizilmez, kaydedilmez. Süzgeç yalnız yeni gelen bağlantı ve yapıştırma içindir;
     önceden kaydedilmiş özete ve yedekten gelene dokunulmaz. */
  function kodAc(metin) {
    var yalin = koduAyikla(metin), ay = P.metindenOku ? P.metindenOku(yalin) : null;
    return P.coz(yalin, { tip: 'ozet' }).then(function (n) {
      if (n.kime !== 'v') { gelenHata = { baslik: 'Bu özet öğretmen için hazırlanmış', metin: 'Bu sayfada açılmaz. Çocuğunuz size “Paylaş › Velime” ile ayrı bir özet gönderebilir.' }; return; }
      gelen = { ozet: n, kod: ay ? ay.kod : null }; gelenHata = null; gelenHedef = null;
    }, function (e) {
      gelen = null;
      gelenHata = e && e.kod === 'tur' ? 'Bu bağlantı bir özet bağlantısı değil; çocuğunuzun kendi Masadayım uygulamasında açılması gerekir.'
        : ((e && e.mesaj) || 'Bağlantı okunamadı.') + (e && e.kod === 'eksik' ? ' Mesajdaki bağlantının tamamını kopyalayıp yeniden deneyin.' : '');
    });
  }
  /* Adreste #p=<kod> varsa okur, # parçasını hemen siler (veri tarayıcı geçmişinde kalmasın). */
  function gelenOku() {
    var a = P.adrestenOku();
    if (!a) return null;
    adresTemizle('#/');
    if (a.tur !== 'p') {
      gelen = null;
      gelenHata = 'Bu bağlantı veli masası için değil; çocuğunuzun kendi Masadayım uygulamasında açılır.';
      return Promise.resolve();
    }
    return kodAc(a.kod);
  }
  function gelenKaydet() {
    var ozet = gelen.ozet, sonuc = 'yeni', hedef = gelenHedef && gelenHedef !== '+yeni' ? gelenHedef : null;
    var kimlik = ozet.k, onceki = null, cikan = null;   // onceki: dolu karta bağlandıysa kartın bağlamadan önceki hâli (geri al için)
    var yazildi = true, kod = gelen.kod || null;                        // geri alınınca özet koduyla yeniden açılır (iPhone'da uygulamaya geçiş adımları yine gösterilsin)
    return degistir('veli_ogrenciler', function (L) {
      if (hedef && !kartBul(L, ozet.k)) L.forEach(function (x) { if (x && x.kimlik === hedef && Array.isArray(x.ozetler) && x.ozetler.length) onceki = JSON.parse(JSON.stringify(x)); });
      ozetIsle.dusen = null; sonuc = ozetIsle(L, ozet, hedef); cikan = ozetIsle.dusen; var c = kartBul(L, ozet.k); if (c) kimlik = c.kimlik;
    }).then(function (t) {
      yazildi = t !== false;
      if (cocuklar().some(function (c) { return c.kimlik === kimlik && arsivde(c); })) return arsivCikar(kimlik);      // arşivdeki çocuğun yeni özeti geldi: kart listeye döner
    }).then(function () {
      return ayarKoy('secili', kimlik);
    }).then(function () {
      gelen = null; gelenHedef = null; gosterilen = sonuc === 'eski' ? gosterilen : null;
      if (!yazildi) ui.bildir('Özet açıldı ama bu cihaza kaydedilemedi. Bağlantıyı silmeyin; sayfa kapanınca özet buradan gider.', { tur: 'uyari', sure: 0 });
      else if (onceki) {
        // Yanlış kart seçildiyse tek dokunuşla eski hâline döner: kart bağlamadan önceki özetleri ve kimliğiyle geri gelir, özet yeniden açılır.
        // Ortak cihaz sorusu bu kayıtta AÇILMAZ (sonraki saklamaya kalır): pencere “Geri al” şeridini örter, şerit kapanınca iki çocuğun özetleri tek kartta kalırdı.
        ui.bildir('Özet ' + cocukAd(onceki) + ' kartına eklendi.', { sure: 12000, geriAl: geri(function () {
          degistir('veli_ogrenciler', function (L) { for (var i = 0; i < L.length; i++) if (L[i] && L[i].kimlik === kimlik) L[i] = onceki; })
            .then(function () { return ayarKoy('secili', onceki.kimlik); })
            .then(function () { gelen = { ozet: ozet, kod: kod }; gelenHata = null; gelenHedef = null; bugunAc(); });
        }) });
      } else {
        var onay = sonuc === 'sigmadi' ? 'Bu özet, kayıtlı iki yıldan daha eski; eklenmedi.' : sonuc === 'ayni' ? 'Bu özet zaten kayıtlıydı.' : sonuc === 'eski' ? 'Bu haftanın daha yeni bir özeti gösteriliyor; bu özet de “Ayrıntılar”da duruyor.'
          : sonuc === 'guncel' ? 'Bu haftanın yeni özeti saklandı; önceki hâli “Ayrıntılar”da duruyor.' : 'Özet bu cihaza kaydedildi.' + (cikan ? ' İki yıldan eski bir hafta (' + T.trTarih(cikan.hb, { yil: true }) + ') listeden çıktı.' : '');
        // Soru açılacaksa onay cümlesi pencerenin ilk satırında yazar (arkada kalan şerit okunamaz); açılmayacaksa her zamanki şerit.
        if (!((sonuc === 'yeni' || sonuc === 'guncel') && ortakSor(onay))) ui.bildir(onay);
      }
      masa.git('cocugum');      // özet artık “Çocuğum” bölümünde: veli yerini görür
    });
  }

  /* ---------- takvim dosyası (.ics · RFC 5545) ---------- */
  function iki(n) { return (n < 10 ? '0' : '') + n; }
  function icsKacis(s) { return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  /* İçerik satırı en çok 75 sekizli; fazlası CRLF + boşlukla katlanır (çok baytlı harf bölünmez). */
  function icsKatla(satir) {
    var cikti = '', bayt = 0, i = 0;
    while (i < satir.length) {
      var kp = satir.codePointAt(i), harf = String.fromCodePoint(kp);
      var b = kp < 0x80 ? 1 : kp < 0x800 ? 2 : kp < 0x10000 ? 3 : 4;
      if (bayt + b > 75) { cikti += '\r\n '; bayt = 1; }
      cikti += harf; bayt += b; i += harf.length;
    }
    return cikti;
  }
  function icsDamga(d) { return d.getUTCFullYear() + iki(d.getUTCMonth() + 1) + iki(d.getUTCDate()) + 'T' + iki(d.getUTCHours()) + iki(d.getUTCMinutes()) + iki(d.getUTCSeconds()) + 'Z'; }
  function icsGun(iso) { return String(iso).slice(0, 10).replace(/-/g, ''); }
  function icsDosya(olaySatirlari) {
    var s = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kahyon//Calisma Masasi//TR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'].concat(olaySatirlari, ['END:VCALENDAR']);
    return s.map(icsKatla).join('\r\n') + '\r\n';
  }
  function veliAdresi() { return (CM.KOK || '') + 'veli/'; }
  /* Haftalık hatırlatma: Pazar, yerel ("floating") saat; telefon nerede olursa olsun duvar saatiyle çalar. */
  function icsHaftalik(saat, simdi) {
    var m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(saat || '') || ['', '19', '00'];
    simdi = simdi || new Date();
    var d = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate(), +m[1], +m[2], 0);
    var ek = (7 - d.getDay()) % 7;
    if (ek === 0 && d.getTime() <= simdi.getTime()) ek = 7;
    d.setDate(d.getDate() + ek);
    var baslik = 'Masadayım · haftalık özet';
    return icsDosya([
      'BEGIN:VEVENT',
      // Kimlik sabit: dosya yeniden indirilirse (saat değişince) takvim ikinci bir etkinlik açmaz, var olanı günceller.
      'UID:haftalik-ozet@kahyon-calisma-masasi',
      'DTSTAMP:' + icsDamga(simdi),
      'SEQUENCE:' + Math.max(0, Math.floor((simdi.getTime() - Date.UTC(2026, 0, 1)) / 60000)),
      'DTSTART:' + d.getFullYear() + iki(d.getMonth() + 1) + iki(d.getDate()) + 'T' + m[1] + m[2] + '00',
      'DURATION:PT15M',
      'RRULE:FREQ=WEEKLY;BYDAY=SU',
      'SUMMARY:' + icsKacis(baslik),
      'DESCRIPTION:' + icsKacis('Gelen özet varsa birlikte bakabilirsiniz. Özet, çocuğunuzun kendi seçip paylaştığı bilgidir.\nVeli masası: ' + veliAdresi()),
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsKacis(baslik), 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT'
    ]);
  }
  /* Sınav takvimi: programın bugünden sonraki resmî tarihleri (tam gün etkinlikleri). */
  function sinavOlaylari(prog) {
    var bugun = T.bugun(), L = [], gorulen = {};
    function ekle(tarih, bitis, ad, alarm, kaynak) {
      if (!tarih || !T.gecerli(tarih) || (bitis || tarih) < bugun) return;
      var anahtar = tarih + '|' + (bitis || '') + '|' + ad;
      if (gorulen[anahtar]) return; gorulen[anahtar] = true;
      L.push({ tarih: tarih, bitis: bitis && T.gecerli(bitis) && bitis > tarih ? bitis : null, ad: ad, alarm: alarm, kaynak: kaynak });
    }
    ((prog && prog.tarihler) || []).forEach(function (t) {
      if (!t) return;
      var kisa = prog.kisaAd || prog.ad || 'Sınav';
      if (Array.isArray(t.basvuru) && t.basvuru[0]) {
        ekle(t.basvuru[0], null, CM.sinav.tarihAdi(prog, t, 'basvuru') + ' başvurusu başlıyor', 'PT9H', t.kaynak);
        if (t.basvuru[1] && t.basvuru[1] !== t.basvuru[0]) ekle(t.basvuru[1], null, CM.sinav.tarihAdi(prog, t, 'basvuru') + ' başvurusunun son günü', 'PT9H', t.kaynak);
      }
      if (Array.isArray(t.gecBasvuru) && t.gecBasvuru[0]) ekle(t.gecBasvuru[0], t.gecBasvuru[1] || null, CM.sinav.tarihAdi(prog, t, 'gecBasvuru') + ' geç başvuru', 'PT9H', t.kaynak);
      if (t.tarih) ekle(t.tarih, null, t.ad || kisa, '-P6DT15H', t.kaynak);
      if (t.sonuc && t.sonuc !== t.tarih) ekle(t.sonuc, null, CM.sinav.tarihAdi(prog, t, 'sonuc') + ' sonuçlarının açıklanması', 'PT9H', t.kaynak);
    });
    return L.sort(function (a, b) { return a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : 0; });
  }
  function icsSinav(prog, simdi) {
    simdi = simdi || new Date();
    var satirlar = [];
    sinavOlaylari(prog).forEach(function (o, i) {
      var son = T.ekle(o.bitis || o.tarih, 1);
      satirlar.push('BEGIN:VEVENT',
        'UID:sinav-' + String(prog.kod || 'x').replace(/[^A-Za-z0-9-]/g, '') + '-' + icsGun(o.tarih) + '-' + i + '@kahyon-calisma-masasi',
        'DTSTAMP:' + icsDamga(simdi),
        'DTSTART;VALUE=DATE:' + icsGun(o.tarih),
        'DTEND;VALUE=DATE:' + icsGun(son),
        'SUMMARY:' + icsKacis(o.ad),
        'DESCRIPTION:' + icsKacis('Resmî sınav takviminden alınmıştır; tarih değişirse kurumun duyurusu geçerlidir.' + (o.kaynak ? '\nKaynak: ' + o.kaynak : '') + '\nVeli masası: ' + veliAdresi()),
        'TRANSP:TRANSPARENT',
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsKacis(o.ad), 'TRIGGER:' + o.alarm, 'END:VALARM',
        'END:VEVENT');
    });
    return satirlar.length ? icsDosya(satirlar) : null;
  }

  /* ---------- sohbet soruları (kural tabanlı, yazılı küçük havuz) ---------- */
  var GENEL_SORU = [
    'Bu hafta en çok uğraştıran konu hangisiydi? Anlatmak ister misin?',
    'Önümüzdeki hafta benim yapabileceğim bir şey var mı? Yemek saati, sessizlik, ulaşım…',
    'Bu hafta öğrendiklerinden bana anlatmak istediğin bir şey var mı?',
    'Günün hangi saatinde çalışmak sana daha kolay geliyor?',
    'Bu hafta seni en çok ne güldürdü?',
    'Planında değiştirmek istediğin bir şey var mı?',
    'Masanda ya da odanda eksik olan, birlikte halledebileceğimiz bir şey var mı?',
    'Hafta sonu birlikte ne yapsak sana iyi gelir?',
    'Mola verdiğinde sana en iyi gelen şey ne oluyor?',
    'Uykunu alabiliyor musun? Akşam düzeninde değişmesini istediğin bir şey var mı?',
    'Okulda bu aralar işler nasıl gidiyor?'
  ];
  /* 22.12: sorular kaydı geri okumaz (kaç gün çalışıldığı, hangi derse az süre yazıldığı sorulmaz) ve deneme netinin değişimiyle tetiklenmez.
     23.12: güçlü yan ve ilgi sorusu da kayıttan alıntı yapmaz (“kayıtlarında … görünüyor” sözü çocuğa kayıtlarının okunduğunu söylerdi). */
  function sohbetSorulari(o) {
    var S = [], top = OC.toplamDk(o), gun = OC.utGun(o);
    var bitti = T.gecerli(gun) && T.gunFark(gun, o.hb) >= 6;
    var sr = o.sr != null ? o.sr : (o.g ? o.g.filter(function (x) { return x > 0; }).length : null);
    if (top !== null && sr !== null) {
      if (sr >= 7 && Array.isArray(o.dn) && !o.dn.length) S.push('Dinlenmek için hangi gün sana uygun olur?');
      else if (bitti && sr <= 2) S.push('Bu hafta senin için nasıl geçti? Seni yoran bir şey oldu mu?');
      else if (bitti && o.og > 0 && top < o.og * 0.5) S.push('Önümüzdeki hafta için sana ne iyi gelir?');
      else if (sr >= 5) S.push('Bu hafta seni en çok ne yordu, ne iyi geldi?');
    }
    if (Array.isArray(o.ih) && o.ih.length) S.push('Başlaması sana en zor gelen ders hangisi? Başlamayı kolaylaştırmak için ne yapabiliriz?');
    if (veliGy(o).length) S.push('Bu aralar kendinde en çok neyi beğeniyorsun?');
    if (Array.isArray(o.il) && o.il.length) S.push('En çok hangi işle uğraşmaktan hoşlanıyorsun?');
    if (Array.isArray(o.od) && o.od.some(function (x) { return x[1] === 'surer'; })) S.push('Ek çalışmalarında takıldığın bir yer var mı? Benim kolaylaştırabileceğim bir şey olur mu?');
    if (Array.isArray(o.ko) && o.ko.length) S.push('Bu hafta çalıştığın konulardan en çok hangisi hoşuna gitti?');
    var hb = T.gecerli(o.hb) ? T.cozumle(o.hb) : new Date();
    var haftaNo = Math.floor(Date.UTC(hb.getFullYear(), hb.getMonth(), hb.getDate()) / 6048e5);
    // Özetteki veriye göre en çok 3 soru (hafta numarasına göre dönen başlangıçla), ardından genel bir soru: toplam 3–4.
    var c = [], i, n = Math.min(S.length, 3);
    for (i = 0; i < n; i++) c.push(S[(haftaNo + i) % S.length]);
    for (i = 0; c.length < (S.length ? 4 : 3) && i < GENEL_SORU.length; i++) {
      var g = GENEL_SORU[(haftaNo + i) % GENEL_SORU.length];
      if (c.indexOf(g) < 0) c.push(g);
    }
    return c.slice(0, 4);
  }

  /* ---------- ortak kartlar ---------- */
  /* Cihaz bağlıysa (esitlerolkart.js) kayıtlar yalnız bu cihazda değildir: söz her iki hâlde de doğru kalır. */
  function bagli() { return !!(CM.rolCihaz && CM.rolCihaz.bagliMi()); }
  function nerede(tek, cok) { return bagli() ? cok : tek; }
  /* Kısa güven satırı: ilk bakışta okunur; ayrıntısı Gizlilik kartında. */
  function guvenSatiri() {
    return el('ul', { class: 'vl-guven', 'aria-label': 'Kısaca' }, ['Ücretsiz ve reklamsız', 'Hesap yok', nerede('Kayıtlar yalnız bu cihazda', 'Kayıtlar yalnız sizin cihazlarınızda açılır')].map(function (m) {
      return el('li', ui.simge('tik', { boyut: 20 }), el('span', m));
    }));
  }
  function gizlilikKart() {
    return el('section', { class: 'kart sakin', 'data-dengele': 'dip' }, ui.baslik('kilit', 'Gizlilik'),
      el('ul', { class: 'madde-liste' },
        el('li', ui.simge('kilit', { boyut: 20 }), el('span', nerede(CM.ROL_ESITLE === false ? 'Kayıtlarınız yalnız bu cihazda durur; hiçbir sunucuya gönderilmez.' : 'Kayıtlarınız yalnız bu cihazda durur. Siz “Cihazlarım”dan cihaz bağlamadıkça hiçbir sunucuya gönderilmez.', 'Kayıtlarınız bağladığınız cihazlarda durur. Sunucumuzda yalnız kilitli bir kopya bulunur; içini biz de okuyamayız.'))),
        el('li', ui.simge('kilit', { boyut: 20 }), el('span', 'Ücretsiz ve reklamsız. Hesap yok; izleme de yok.')),
        el('li', ui.simge('kilit', { boyut: 20 }), el('span', 'Açtığınız bağlantıdaki bilgi adres çubuğundan hemen silinir; yine de bağlantının kendisi mesajlaşma uygulamanızda durur.')),
        el('li', ui.simge('kilit', { boyut: 20 }), el('span', PANO_SOZ)),
        el('li', ui.simge('kilit', { boyut: 20 }), el('span', '“Bu haftaki adımım” kartına yazdıklarınız ' + nerede('yalnız bu cihazda durur; kimseye gönderilmez.', 'yalnız sizin cihazlarınızda açılır; kimseye gösterilmez.')))),
      ui.neden(null, DURUST, { ad: 'Bağlantı nasıl çalışır?' }));
  }
  /* “Çocuğumun gönderdiği özeti aç”: önce panoya bakılır; izin gelmezse, izin sorusu yanıtsız kalırsa ya da panoda özet yoksa yapıştırma kutusu açılır.
     Panodan okunan metin yalnız özet koduna bakmak için kullanılır; hiçbir yere yazılmaz. Döner: { dugme, kutu, not }; not: panonun neden okunduğunu söyleyen satır (pano okunamayan tarayıcıda null). */
  var PANO_SOZ = '“Çocuğumun gönderdiği özeti aç” düğmesi yalnız kopyaladığınız özet bağlantısını panodan alır; panodaki başka yazı kullanılmaz, saklanmaz.';
  var PANO_BEKLE = 2000;
  function ozetAc() {
    var girdi = ui.metinAlani({ satir: 3, en: 13000, yer: 'Bağlantıyı buraya yapıştırın' });
    girdi.setAttribute('data-yer-yok', '');      // içinde özetin kendisi vardır: yarım yazı diye saklanmaz (yer.js)
    girdi.setAttribute('data-vl-yapistir', '');
    var hata = el('p', { class: 'uyari-satir', role: 'alert', hidden: true }), not = el('p', { role: 'status' });
    function ac(m) { return kodAc(m).then(function () { bugunAc(); }); }
    var kutuAc = ui.dugme('Özeti aç', { tur: 'ikinci', tikla: function () {
      var m = girdi.value.trim();
      if (!m) { hata.textContent = 'Önce bağlantıyı yapıştırın.'; hata.hidden = false; girdi.focus(); return; }
      kutuAc.disabled = true; ac(m);
    } });
    var kutu = el('div', { class: 'yigin sik vl-yapistir', hidden: true }, not, ui.alan('Özet bağlantısı', girdi), hata, el('div', { class: 'dugmeler' }, kutuAc));
    function kutuGoster(m) { not.textContent = m; kutu.hidden = false; try { girdi.focus(); } catch (e) { /* yok say */ } }
    var YAPISTIR = 'Mesajdaki bağlantıyı kopyalayıp buraya yapıştırın.';
    var panoVar = false;
    try { panoVar = !!(navigator.clipboard && navigator.clipboard.readText); } catch (e) { panoVar = false; }
    var dugme = ui.dugme('Çocuğumun gönderdiği özeti aç', { tur: 'ana', simge: 'baglanti', tikla: function () {
      var oku = null, gec = false, sayac = 0;
      try { oku = panoVar ? navigator.clipboard.readText() : null; } catch (e) { oku = null; }
      if (!oku || !oku.then) { kutuGoster(YAPISTIR); return; }
      dugme.disabled = true;
      // İzin sorusu yanıtlanmazsa (ya da okuma hiç sonuçlanmazsa) veli beklemez: kutu açılır, düğme yeniden basılır olur.
      sayac = setTimeout(function () { gec = true; dugme.disabled = false; kutuGoster(YAPISTIR); }, PANO_BEKLE);
      oku.then(function (t) {
        clearTimeout(sayac); dugme.disabled = false;
        if (/#p=[A-Za-z0-9._-]+/.test(String(t || ''))) { if (gec && girdi.value.trim()) return null; return ac(String(t)); }   // geç gelen izin, kutuya yazılmış bağlantının önüne geçmez
        if (!gec) kutuGoster('Panoda özet bağlantısı yok. ' + YAPISTIR);
      }, function () { clearTimeout(sayac); dugme.disabled = false; if (!gec) kutuGoster(YAPISTIR); });
    } });
    return { dugme: dugme, kutu: kutu, not: panoVar ? el('p', { class: 'ikincil vl-pano' }, 'Düğme panodan yalnız özet bağlantısını alır; başka yazı kullanılmaz, saklanmaz.') : null };
  }
  function ozetEkleKart() {
    var a = ozetAc();
    return el('section', { class: 'kart vl-ekle' }, ui.baslik('baglanti', 'Özet ekle'),
      el('p', { class: 'ikincil' }, 'Çocuğunuzun bağlantısına dokunmanız yeter; başka yerde açıldıysa kopyalayıp bu düğmeye basın.'),
      el('div', { class: 'dugmeler' }, a.dugme), a.not, a.kutu);
  }

  /* Eşleştirme: özet kimliği kayıtlı bir karta aitse sorulmaz; değilse veli hangi çocuğun olduğunu seçer.
     Yalnız özet bekleyen (boş) kartlar ve "yeni kart" seçilebilir: dolu karta başka masanın özeti yazılmaz. */
  function eslestirme(o) {
    var L = cocuklar(), bekleyen = L.filter(bekliyorMu), dolu = L.filter(function (c) { return !bekliyorMu(c); });
    if (!L.length) return null;
    var sec = bekleyen.map(function (c) { return { deger: c.kimlik, ad: cocukAd(c) }; })
      .concat(dolu.map(function (c) { return { deger: c.kimlik, ad: cocukAd(c) + ' (yeni cihaz ya da yeni kurulum)' }; }))
      .concat([{ deger: '+yeni', ad: 'Başka bir çocuğum (yeni kart)' }]);
    return el('div', { class: 'yigin sik vl-esles' },
      el('h3', 'Bu özet hangi çocuğunuzun?'),
      el('p', { class: 'ikincil' }, (o.a ? 'Özeti gönderen masadaki ad: ' + o.a + '. ' : '') + 'Bu gönderenden ilk kez özet geliyor. Kartı siz seçersiniz; sonraki özetleri kendiliğinden aynı karta gelir.'),
      ui.cipSecim({ etiket: 'Bu özet hangi çocuğunuzun?', secili: gelenHedef, secenekler: sec, degisti: function (v) { gelenHedef = v || null; var h = kap.querySelector('#vlEslesHata'); if (h) h.hidden = true; } }),
      el('p', { class: 'uyari-satir', role: 'alert', id: 'vlEslesHata', hidden: true }, 'Önce özetin hangi çocuğunuza ait olduğunu seçin.'));
  }
  function gelenKart() {
    if (!gelen && !gelenHata) return null;
    var kart = el('section', { class: 'kart vurgu vl-gelen', 'aria-label': 'Açılan özet' });
    if (gelenHata) {
      kart.setAttribute('aria-label', 'Bağlantı');
      kart.appendChild(el('h2', { class: 'kart-baslik', tabindex: '-1', 'data-vl-odak': '' }, gelenHata.baslik || 'Bağlantı açılamadı'));
      kart.appendChild(gelenHata.baslik ? el('p', gelenHata.metin) : ui.bilgi(gelenHata, 'uyari'));
      kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Tamam', { tur: 'ikinci', tikla: function () { gelenHata = null; ciz(); } })));
      return kart;
    }
    var o = gelen.ozet, ad = o.a || 'Çocuğunuz', gun = OC.utGun(o);
    var kayitli = kartBul(cocuklar(), o.k);
    kart.appendChild(el('div', { class: 'yigin sik' }, ui.etiket('Yeni özet açıldı'),
      el('h2', { class: 'kart-baslik', tabindex: '-1', 'data-vl-odak': '' }, (kayitli ? cocukAd(kayitli) : ad) + ' · ' + (T.gecerli(gun) ? T.trTarih(gun, { yil: true }) + ' tarihli özet' : 'özet'))));
    var ayniHafta = kayitli ? ozetleri(kayitli).some(function (x) { return x.hb === o.hb; }) : false;
    if (!kayitli && !cocuklar().length) {
      // İlk kez gelen veli: bu sayfa nedir, güvenli mi — tek bakışta.
      kart.appendChild(el('p', 'Bu, çocuğunuzun kendi seçip sizinle paylaştığı haftalık çalışma özetidir.'));
      kart.appendChild(guvenSatiri());
    }
    var ayniOzet = kayitli ? ozetleri(kayitli).some(function (x) { return x.ut === o.ut && JSON.stringify(x) === JSON.stringify(o); }) : false;
    if (ayniOzet) {
      kart.appendChild(el('p', 'Bu özet ' + cocukAd(kayitli) + ' kartında zaten kayıtlı; yeniden kaydetmeniz gerekmez.'));
      kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Kayıtlı özete git', { tur: 'ana', tikla: function () {
        // İstenen hafta en yeni özet değilse “Son özet” kartında görünmez: “Ayrıntılar” açılır, “Gösterilen hafta”ya gidilir ve odak oraya verilir.
        var KL = ozetleri(kayitli), eskiHafta = KL.length > 1 && KL[KL.length - 1].ut !== o.ut;
        gelen = null; gosterilen = o.ut;
        if (eskiHafta) { acik.daha = true; masa.odak('[data-vl-hafta]', { kaydir: true }); }
        ayarKoy('secili', kayitli.kimlik).then(function () { masa.git('cocugum'); });
      } })));
      return kart;
    }
    var es = kayitli ? null : eslestirme(o);
    if (es) kart.appendChild(es);
    kart.appendChild(el('p', ayniHafta
      ? 'Bu haftanın bir özeti zaten kayıtlı. Saklarsanız yenisi gösterilir; önceki hâli “Ayrıntılar”da durur.'
      : kayitli
        ? 'Saklarsanız ' + cocukAd(kayitli) + ' kartına eklenir; önceki haftasıyla yan yana görürsünüz.'
        : 'Saklarsanız bu cihazda durur; saklamazsanız sayfayı kapatınca silinir.'));
    return kart;
  }
  /* ---------- “Bu özeti sakla” (23.12, P9) ----------
     Düğmeler altta sabit çubukta durur (özet okunurken de elin altında). Açılışta araya hiçbir şey girmez; iPhone ve iPad TARAYICISINDA
     “Bu özeti sakla”ya basınca önce özetin ana ekrandaki uygulamaya nasıl geçeceği gösterilir (js/cekirdek/ortakrol.js): orada uygulamanın kaydı
     Safari'dekinden ayrıdır. Android ve bilgisayarda düğme doğrudan saklar. */
  function gelenAyni() {
    if (!gelen) return false;
    var o = gelen.ozet, k = kartBul(cocuklar(), o.k);
    return !!k && ozetleri(k).some(function (x) { return x.ut === o.ut && JSON.stringify(x) === JSON.stringify(o); });
  }
  function saklaBurada(dugme) {
    if (!gelen) return;
    var o = gelen.ozet, es = kartBul(cocuklar(), o.k) ? null : kap.querySelector('.vl-esles');
    if (es && !gelenHedef) {
      var h = kap.querySelector('#vlEslesHata'), ilk = es.querySelector('button');
      if (h) h.hidden = false;
      if (ilk) { ilk.focus(); try { es.scrollIntoView({ block: 'center' }); } catch (e) { /* yok say */ } }
      return;
    }
    var dolu = es && gelenHedef !== '+yeni' ? cocuklar().filter(function (c) { return c.kimlik === gelenHedef && !bekliyorMu(c); })[0] : null;
    if (!dolu) { adDenetle(function () { if (dugme) dugme.disabled = true; gelenKaydet(); }); return; }
    // Dolu karta başka masanın özeti: yanlış çocuğa yazılmasın diye bir kez daha sorulur.
    ui.onayla({ siz: true, baslik: 'Bu özet ' + cocukAd(dolu) + ' kartındaki çocuğunuza mı ait?',
      metin: 'Evet derseniz bu özet ve aynı masadan gelecek sonraki özetler ' + cocukAd(dolu) + ' kartına eklenir.' + (o.a ? ' Özeti gönderen masadaki ad: ' + o.a + '.' : '') + ' Başka bir çocuğunuzsa vazgeçip “Başka bir çocuğum (yeni kart)” seçin.',
      evet: 'Evet, ' + cocukAd(dolu), hayir: 'Vazgeç' }).then(function (evet) { if (evet && gelen) { if (dugme) dugme.disabled = true; gelenKaydet(); } });
  }
  /* Ad değişti sorusu (P13): aynı kimlikle gelen özette ad, karttaki son addan farklıysa kaydetmeden önce sorulur (iki çocuğun kaydı karışmasın).
     Biri boşsa ya da fark yalnız harf büyüklüğü ve boşluksa sorulmaz. Yalnız yeni gelen özette çalışır; yedekten yüklemede çalışmaz.
     “Hayır, başka biri”: özet kaydedilmez, ekranda okunur kalır; kart, kimlik ve ad değişmez. */
  function adDenetle(devam) {
    var OR = CM.ortakRol, o = gelen.ozet, k = kartBul(cocuklar(), o.k);
    if (!OR || !OR.adFarkli || !OR.adSor || !k || !OR.adFarkli(k.takmaAd, o.a)) { devam(); return; }
    OR.adSor({ rol: 'veli', onceki: k.takmaAd, yeni: o.a }).then(function (ayni) { if (ayni === true && gelen && gelen.ozet === o) devam(); });
  }
  /* Ortak cihaz sorusu (P13): ilk gerçek kayıttan sonra, bir kez (var olan kullanıcıya: bir sonraki gerçek kayıtta). Sorulduğu gün veli_ek'te durur.
     Kilit zaten kuruluysa sorulmaz. Soru yalnız ekranda başka pencere yokken açılır; açılamadıysa bir sonraki kayıtta yeniden denenir.
     Dolu karta bağlanan özette (“Geri al” şeridi dururken) hiç çağrılmaz. onay: kaydın onay cümlesi; soru açılırsa pencerenin ilk satırında, açılamazsa şeritte
     gösterilir. true dönerse onay cümlesini göstermeyi bu işlev üstlenmiştir. */
  function ortakSor(onay) {
    var OR = CM.ortakRol;
    if (ornek || !EK || !kilit || !kilit.kur || !OR || !OR.ortakCihazSor || ekAl('ortakSoruldu') || V.kisi.veliKilit.var()) return false;
    setTimeout(function () {
      if (ornek || ui.pencereAcik() || kilitliMi() || ekAl('ortakSoruldu')) { ui.bildir(onay); return; }
      ekDegistir(function (e) { e.ortakSoruldu = T.bugun(); }).then(function (tamam) {
        if (tamam === false) { ui.bildir(onay); return; }
        OR.ortakCihazSor({ rol: 'veli', onay: onay, yedekVer: yedekVer, kilitKur: function () { kilit.kur(function () { ciz(); }); } });
      });
    }, 200);
    return true;
  }
  function sakla(dugme) {
    var OR = CM.ortakRol, kod = gelen && gelen.kod;
    if (OR && OR.iosSor && kod && OR.iosSor({ rol: 'veli', baglanti: function () { return P.baglanti('veli', kod); }, burada: function () { saklaBurada(dugme); } })) return;
    saklaBurada(dugme);
  }
  function saklaCubugu() {
    return el('div', { class: 'vl-cubuk', role: 'group', 'aria-label': 'Açılan özet' },
      ui.dugme('Bu özeti sakla', { tur: 'ana', simge: 'tik', tikla: function () { sakla(this); } }),
      ui.dugme('Kaydetmeden kapat', { tur: 'sade', tikla: function () { gelen = null; gelenHedef = null; basaCiz(); } }));
  }

  /* ---------- kurulum: çocuk kartı, hitap, davet ---------- */
  function masaAdresi() { return CM.KOK || '../'; }
  /* Davet: bağlantı yalnız masanın adresidir; içinde kişisel bilgi yoktur. Metin çocuktan özet istemez (22.12). Döner: { dugme, kutu }. */
  function davetKutu(tur) {
    var kutu = el('div', { class: 'vl-davet', hidden: !davetAcik },
      OC.paylasKutu({ baglanti: masaAdresi(), siz: true, ne: 'bu adresi', baslik: 'Masadayım', metin: 'Masadayım: ücretsiz ve reklamsız çalışma masası. İstersen kendi masanı kur; istersen seçtiğin kadarını benimle paylaşabilirsin.' }),
      el('p', { class: 'ikincil' }, 'Bu bağlantı yalnız Masadayım’ın adresidir; içinde size ya da çocuğunuza ait bilgi yoktur.'));
    var AC = 'Daveti ve karekodu göster', KAPA = 'Daveti gizle';
    var dugme = ui.dugme(davetAcik ? KAPA : AC, { tur: tur || 'sade', simge: 'paylas', tikla: function () {
      davetAcik = !davetAcik; kutu.hidden = !davetAcik; dugme.lastChild.nodeValue = davetAcik ? KAPA : AC; dugme.setAttribute('aria-expanded', String(davetAcik));
    } });
    dugme.setAttribute('aria-expanded', String(davetAcik));
    return { dugme: dugme, kutu: kutu };
  }
  /* Çocuk kartı penceresi. c verilirse (özet bekleyen kart) düzenler; verilmezse yeni kart açar. */
  function cocukFormu(c) {
    var S = CM.sinav, ilk = !c && !ornek && !ayar().hitap;   // hitap adı henüz yoksa yeni kartla birlikte sorulur
    var hitap = ilk ? ui.girdi({ en: 30, yer: 'ör. Anne', autocomplete: 'off' }) : null;
    var ad = ui.girdi({ en: 30, deger: c ? c.etiket || '' : '', yer: 'ör. büyük kızım', autocomplete: 'off' });
    var prog = S && S.hazir ? ui.secim({ secenekler: S.siraliProgramlar().map(function (p) { return [p.kod, p.kisaAd || p.ad]; }), bosAd: 'Henüz belli değil' }) : null;
    if (prog && c && c.program) prog.value = c.program;
    var hata = el('p', { class: 'uyari-satir', role: 'alert', hidden: true });
    ui.pencere({ baslik: c ? 'Çocuk kartını düzenle' : 'Çocuk ekle',
      icerik: [
        hitap ? ui.alan('Size nasıl hitap edelim? (isteğe bağlı)', hitap, { ipucu: 'Bugün ekranında “İyi akşamlar, …” diye görünür.' }) : null,
        ui.alan('Çocuğunuzun adı', ad, { ipucu: nerede('Yalnız bu cihazda, bu sayfada görünür.', 'Yalnız kendi cihazlarınızda, bu sayfada görünür.') }),
        prog ? ui.alan('Hazırlandığı sınav (isteğe bağlı)', prog, { ipucu: 'Seçerseniz sınav ve başvuru tarihlerini “Takvim”de görürsünüz.' }) : null,
        hata,
        el('p', { class: 'ikincil' }, nerede('Kart yalnız bu cihazda durur.', 'Kart yalnız sizin cihazlarınızda durur.') + ' Çocuğunuz Masadayım’ı henüz kullanmıyorsa da kartı açabilirsiniz; ilk özeti gelince bu karta bağlarsınız.')],
      eylemler: [{ ad: 'Vazgeç' }, { ad: c ? 'Kaydet' : 'Ekle', tur: 'ana', tikla: function () {
        var a = kirp(ad.value, 30), pr = prog && D_KIMLIK.test(prog.value) ? prog.value : null, h = hitap ? kirp(hitap.value, 30) : '';
        if (!a) { hata.textContent = 'Çocuğunuzun adını yazın; takma ad da olur.'; hata.hidden = false; ad.focus(); return false; }
        var kimlik = c ? c.kimlik : 'y' + V.kimlik();
        return degistir('veli_ogrenciler', function (L) {
          var x = null;
          L.forEach(function (z) { if (z && z.kimlik === kimlik) x = z; });
          if (!x) { x = { kimlik: kimlik, takmaAd: '', program: null, etiket: '', ozetler: [], not: '', bekliyor: true }; L.push(x); }
          x.etiket = a; x.program = pr;
        }).then(function () {
          return degistir('veli_ayar', function (z) { z.secili = kimlik; if (h) z.hitap = h; });
        }).then(function () { gosterilen = null; ui.bildir(c ? 'Kart güncellendi.' : a + ' için kart oluşturuldu.'); ciz(); });
      } }] });
  }

  /* ---------- ilk kurulum (1.1): 3 kısa adım, hepsi geçilebilir; kaydı olana çıkmaz (js/cekirdek/rolilk.js) ---------- */
  function ilkKurulum() {
    if (!CM.rolIlk || ornek || gelen || gelenHata) return;
    function girdi(t, k, s) { var g = ui.girdi(Object.assign({ en: 30, deger: t[k] || '', autocomplete: 'off' }, s)); g.addEventListener('input', function () { t[k] = g.value; }); return g; }
    CM.rolIlk.dene({ rol: 'veli', gerek: ilkMi, adimlar: [
      function (t) {
        return { baslik: 'Hoş geldiniz. Size nasıl seslenelim?', oge: [
          CM.rolIlk.varMi(yedekYukle),
          ui.alan('Hitap (isteğe bağlı)', girdi(t, 'hitap', { yer: 'ör. Anne' }), { ipucu: 'Bugün ekranında “İyi akşamlar, …” diye görünür. Yalnız siz görürsünüz.' })] };
      },
      function (t) {
        var S = CM.sinav, prog = S && S.hazir ? ui.secim({ secenekler: S.siraliProgramlar().map(function (p) { return [p.kod, p.kisaAd || p.ad]; }), bosAd: 'Henüz belli değil', secili: t.program || '' }) : null;
        if (prog) prog.addEventListener('change', function () { t.program = prog.value; });
        return { baslik: 'Çocuğunuz', oge: [
          el('p', 'Özetleri onun adıyla açılan kartta toplanır. Birden çok çocuğunuz varsa ötekileri sonra eklersiniz.'),
          ui.alan('Adı ya da takma adı (isteğe bağlı)', girdi(t, 'ad', { yer: 'ör. büyük kızım' }), { ipucu: 'Yalnız bu sayfada görünür; kimseye gönderilmez.' }),
          prog ? ui.alan('Hazırlandığı sınav (isteğe bağlı)', prog, { ipucu: 'Seçerseniz sınav ve başvuru tarihlerini “Takvim”de görürsünüz.' }) : null] };
      },
      function () {
        return { baslik: 'Çocuğunuza haber verin', oge: [
          el('p', 'Masasından “Paylaş › Velime”ye dokununca haftalık özeti buraya gelir. Ne göstereceğini kendisi seçer.'),
          OC.paylasKutu({ baglanti: masaAdresi(), siz: true, ne: 'bu adresi', baslik: 'Masadayım', metin: 'Masadayım: ücretsiz ve reklamsız çalışma masası. İstersen kendi masanı kur; istersen seçtiğin kadarını benimle paylaşabilirsin.' }),
          el('p', { class: 'ikincil' }, 'Bu bağlantı yalnız Masadayım’ın adresidir; içinde size ya da çocuğunuza ait bilgi yoktur. Şimdi göndermeniz gerekmez.')] };
      }],
      kaydet: function (t) {
        var h = kirp(t.hitap, 30), a = kirp(t.ad, 30), pr = D_KIMLIK.test(t.program || '') ? t.program : null, kimlik = 'y' + V.kimlik();
        if (!a && pr) a = 'Çocuğum';
        return Promise.resolve(a ? degistir('veli_ogrenciler', function (L) { L.push({ kimlik: kimlik, takmaAd: '', program: pr, etiket: a, ozetler: [], not: '', bekliyor: true }); }) : null)
          .then(function () { return a || h ? degistir('veli_ayar', function (z) { if (a) z.secili = kimlik; if (h) z.hitap = h; }) : null; });
      },
      sonra: function () { gosterilen = null; basaCiz(); }
    });
  }

  /* ---------- başlangıç (henüz çocuk kartı yok) ---------- */
  function gorurGormezKart() {
    function madde(sim) { return function (m) { return el('li', ui.simge(sim, { boyut: 20 }), el('span', m)); }; }
    return el('section', { class: 'kart' }, ui.baslik('goz', 'Neyi görürsünüz?'),
      el('ul', { class: 'madde-liste' }, ['Çalışılan günler ve kabaca süre', 'Dinlenme günleri', 'Ders süreleri ve konu ilerlemesi', 'Çocuğunuz açtıysa: deneme gidişi, test toplamı, ek çalışma, dışarıdan ders süresi', 'Çocuğunuz açtıysa: sizden istediği destek ve Pazar 10 dakikası', 'Çocuğunuz isterse: takıldığı ek çalışma ve yazdığı kısa not', 'Çocuğunuz açtıysa: güçlü yanları ve ilgi alanları'].map(madde('tik'))),
      el('h3', 'Neyi görmezsiniz?'),
      el('ul', { class: 'madde-liste vl-gorunmez' }, ['Çalışma notlarını (çocuğunuz isterse kısa bir notunu ya da Pazar cevaplarını özete ekleyebilir)', 'Kişisel ayrıntıları', 'Tek tek yanlışları ve test kayıtlarını', 'Saat saat ne zaman çalıştığını', 'Paylaşmayı seçmediği satırları'].map(madde('kilit'))),
      ui.neden(null, 'Göndermeden önce çocuğunuz, sizin göreceğiniz ekranı aynen görür. 18 yaşından küçükse uygulama, satırlara sizinle birlikte bakmasını ister. Dışarıdan derslerde hoca adı ve ders içeriği gitmez.', { ad: 'Çocuğum neyi gönderdiğini görür mü?' }),
      ui.neden(null, 'Öğretmen de yalnız çocuğunuzun kendi seçip gönderdiğini görür. Çocukların güvenliği için Masadayım’da mesajlaşma ve kurum paneli yoktur.', { ad: 'Öğretmen ne görür?' }),
      ui.neden(null, 'Her bağlantı o haftanın anlık görüntüsüdür ve kendiliğinden güncellenmez; çocuğunuz her hafta yenisini gönderir. Sayfa bildirim göndermez; canlı izleme yapmaz.', { ad: 'Özet kendiliğinden güncellenir mi?' }));
  }
  /* "Ayrıntılar" (24.12'ye kadar adı "Daha"ydı; menüdeki "Daha" ile karışmasın): ikincil kartlar. İçerik ilk açılışta kurulur (kapalıyken her çizimde boşuna üretilmez). */
  /* Kutu ile düğme aynı hizada; açıklama ikisinin altında (açıklama kutunun altına girince düğme aşağı kayıyordu). */
  function alanSatir(etiket, girdi, ipucu, dugme) {
    var id = 'vlIp' + (++alanNo); girdi.setAttribute('aria-describedby', id);
    return el('div', { class: 'vl-satir' }, el('div', { class: 'form-izgara' }, ui.alan(etiket, girdi), dugme), el('small', { class: 'alan-ipucu', id: id }, ipucu));
  }
  var alanNo = 0;
  function elde() { var o = CM.ortam ? CM.ortam() : null; return (o && o.cihaz !== 'pc') || window.innerWidth < 768 || !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
  /* hangi: 'daha' (Çocuğum; kapalı başlar) | 'gelen' (yeni açılan özet; bilgisayarda açık başlar). Seçim sayfa açık kaldıkça hatırlanır. */
  function daha(yap, ad, hangi) {
    hangi = hangi || 'daha';
    if (acik[hangi] === null) acik[hangi] = !elde();
    var dolu = acik[hangi], d = ui.akordeon(ad || 'Ayrıntılar', dolu ? yap() : [], { acik: acik[hangi] });
    d.classList.add('vl-daha'); d.setAttribute('data-kendi', ''); d._hangi = hangi;
    d._doldur = function () { if (dolu) return; dolu = true; var ic = d.querySelector('.akordeon-ic'); yap().forEach(function (k) { if (k) ic.appendChild(k); }); };
    // Açılış hareketi boyu dokunuş anında ölçer (acilir.js); içerik o andan ÖNCE kurulmuş olmalı, yoksa kutu boş boyda açılıp sonra birden uzar.
    var bas = d.querySelector('summary');
    bas.addEventListener('pointerdown', function () { d._doldur(); });
    bas.addEventListener('keydown', function (e) { if (e && (e.key === 'Enter' || e.key === ' ')) d._doldur(); });
    d.addEventListener('toggle', function () {
      acik[hangi] = d.open;
      if (d.open) d._doldur();
    });
    return d;
  }
  /* “Ayrıntıları aç”: kartın yanındaki “Ayrıntılar”ı açar ve oraya götürür (açılan özetin kartı kendi “Ayrıntılar”ını açar). */
  function ayrintiAc(kart) {
    // Kart sütunun içinde, “Ayrıntılar” sütunların altında olabilir: en yakın ortak kaba kadar yukarı çıkılır.
    var kap = kart && kart.parentNode, d = null;
    while (kap && kap.nodeType === 1 && !(d = kap.querySelector('.vl-daha')) && kap.id !== 'vlKap') kap = kap.parentNode;
    if (!d) return;
    acik[d._hangi] = true; d._doldur(); d.open = true;
    try { d.querySelector('summary').focus({ preventScroll: true }); d.scrollIntoView({ block: 'start' }); } catch (e) { /* yok say */ }
  }
  /* Boş sayfa: tek iş “özeti aç”; öbür yollar altındaki sade düğmelerde. Kim neyi görür: menüdeki “Kim neyi görüyor?”; yedek: Ayarlar. */
  function karsilama() {
    var a = ozetAc(), dv = davetKutu();
    return el('div', { class: 'bugun vl-cocuk vl-karsilama' },
      el('div', { class: 'bugun-kol' }, el('section', { class: 'kart vurgu vl-basla' }, ui.baslik('kisi', 'Henüz özet yok'),
        el('p', 'Çocuğunuz masasından “Paylaş › Velime”ye dokununca özeti burada görünür. Paylaşmak çocuğunuzun kararıdır.'),
        el('div', { class: 'dugmeler' }, a.dugme), a.not, a.kutu,
        el('div', { class: 'dugmeler vl-baska' },
          ui.dugme('Çocuk ekle', { tur: 'sade', simge: 'arti', tikla: function () { cocukFormu(null); } }),
          dv.dugme,
          el('a', { class: 'dugme sade', href: '../nasil/#veli' }, ui.simge('soru', { boyut: 20 }), 'Nasıl eklenir?'),
          el('a', { class: 'dugme sade', href: '#/ornek' }, ui.simge('goz', { boyut: 20 }), 'Örneğe bak')),
        dv.kutu)),
      el('div', { class: 'bugun-kol' }, adimKart()));   // çocuk kartı olmayan veli de kendi adımını seçebilir
  }

  /* ---------- çocuk görünümü ---------- */
  /* Son özet bir haftadan eskiyse: özete göre cümle ve soru seçilmez (bayat veriye dayanan söz yanlış haftayı söyler). */
  function kacGunOnce(son) { var gun = OC.utGun(son); return T.gecerli(gun) ? T.gunFark(T.bugun(), gun) : 0; }
  /* Durum satırı: yalnız sayım. Sayılar OC.durum'dan okunur (Ayrıntılar'daki üst kartla aynı kaynak); “0 gün” hiçbir durumda yazılmaz. */
  function durumSatiri(o) {
    var D = OC.durum(o);
    if (D.top > 0 && D.gun > 0) return D.gun + '\u00a0gün masaya oturdu.';
    if (D.top > 0) return 'Toplam ' + T.dkYaz(D.top) + ' çalıştığını paylaştı.';
    if (D.top === null && D.dersTop > 0) return 'Ders sürelerini paylaştı: toplam ' + T.dkYaz(D.dersTop) + '.';   // günlere göre süre kapalı, ders süreleri açık (özet kartı da aynı toplamı yazar)
    return 'Bu özette çalışma kaydı yok. Bu, çalışmadığı anlamına gelmez.';
  }
  /* İstek satırı yalnız çocuk o satırı paylaştıysa çıkar (özet kartındaki “Çocuğunuz bu hafta şunu istiyor” ile aynı alanlar). */
  function istekSatiri(o, ilkKez) {      // ilkKez: kartı olmayan masadan gelen, saklanmamış özet; serbest yazı burada gösterilmez, “Ayrıntılar”da kapalı durur
    if (!o || o.kime !== 'v' || !P.DESTEK) return null;
    var ad = {}; P.DESTEK.forEach(function (x) { ad[x.kod] = x.ad; });
    var L = (Array.isArray(o.bd) ? o.bd : []).filter(function (k) { return ad[k]; }).map(function (k) { return ad[k]; });
    if (o.bn && ilkKez) return el('p', { class: 'vl-son-istek' }, el('b', 'Sizden bir isteği var. '), 'Yazdığı not “Ayrıntılar”da.');
    if (o.bn) L.unshift(String(o.bn));   // çocuğun kendi yazdığı not hazır seçeneklerden önce okunur
    if (!L.length) return null;
    return el('p', { class: 'vl-son-istek' }, el('b', 'Sizden bir isteği var: '), '“' + L[0] + '”' + (L.length > 1 ? ' ' + (L.length - 1) + ' isteği daha “Ayrıntılar”da.' : ''));
  }
  /* “Son özet” kartı (22.12): ilk bakışta okunan tek kart. Önce istek, sonra cümle, sonra sayım; yargı, ok, renk yoktur. */
  /* s.gelen: bağlantıyla açılmış, kaydedilmemiş özet (kaydet kartının altında aynı kart çizilir); s.baslik: 'Son özet' | 'Açılan özet'.
     Gün sayısı özetin HAZIRLANDIĞI günden sayılır (özetin içindeki tarih); velinin ne zaman açtığı bilinmez, “geldi” denmez. */
  function sonOzetKart(son, s) {
    s = s || {};
    var kac = kacGunOnce(son), eski = kac >= 7, ad = s.baslik || 'Son özet';
    var kart = el('section', { class: 'kart vl-son' + (s.gelen ? '' : ' vurgu'), 'aria-label': ad },
      ui.baslik('belge', [ad, el('span', { class: 'vl-son-hafta' }, ' · ' + OC.haftaAd(son.hb))]));
    if (eski) kart.appendChild(el('p', { class: 'ikincil' }, 'Bu özet ' + kac + '\u00a0gün önce hazırlandı.' + (s.gelen ? '' : ' Paylaşmak çocuğunuzun kararıdır.')));
    var istek = istekSatiri(son, !!s.ilkKez);
    if (istek) kart.appendChild(istek);
    if (!eski) {
      var cumle = olumluCumle(son);
      kart.appendChild(el('div', { class: 'vl-olumlu' }, el('h3', 'Söyleyebileceğiniz bir cümle'), el('p', '“' + cumle + '”'),
        el('div', { class: 'dugmeler' }, ui.dugme('Kopyala', { tur: 'sade', etiket: 'Cümleyi kopyala', tikla: function () {
          ui.kopyala(cumle).then(function (t) { ui.bildir(t ? 'Cümle kopyalandı.' : 'Kendiliğinden kopyalanamadı; cümleyi elle seçip kopyalayabilirsiniz.'); });
        } }))));
    }
    kart.appendChild(el('p', { class: 'vl-son-durum' }, durumSatiri(son)));
    if (yarim(son)) kart.appendChild(el('p', { class: 'ikincil' }, 'Özet ' + OC.durum(son).hazirGun + ' günü hazırlandı; hafta sürüyordu.'));
    kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Ayrıntıları aç', { tur: 'ikinci', tikla: function () { ayrintiAc(kart); } })));
    return kart;
  }
  /* ---------- bu haftaki adımım (23.12, P20) ----------
     Veli haftada bir, KENDİ davranışına ait küçük bir adım seçer; çocuk hiç özet göndermese de çalışır. Kayıt: veli_ek._veli.adimlar = [{hb, kod | metin, sonuc}]
       hb: haftanın Pazartesisi · kod: hazır adımın kodu, 'istek:<destek kodu>' (çocuğun paylaştığı istek) ya da 'ara' (o hafta ara verildi)
       · metin: velinin kendi cümlesi (en çok 120 harf) · sonuc: 'yaptim' | 'biraz' | 'olmadi' | '' (işaretlenmedi)
     Yalnız bu cihazda durur: çocuğa, öğretmene, sunucuya, özete ve hiçbir paylaşım bağlantısına girmez; yedeğe girer ve hafta anahtarıyla birleşir.
     İşaretlenmeyen hafta için uyarı, renk, sayı, yüzde, sayaç YOKTUR (veli üstünde baskı kurmasın). Hazır adımlar yalnız “ortam ve düzen” grubudur;
     çocukla konuşmayı yönlendiren cümleler uzman okumasını bekler. Çocuğun kendi yazdığı istek notu adım olarak SAKLANMAZ (yalnız hazır istek kodları). */
  var ADIM = [
    ['ses', 'Bir akşam bir saat sessizlik sağlayacağım.'],
    ['dinlenme', 'Dinlenme gününde ders konusu açmayacağım.'],
    ['yemek', 'Yemek saatini çalışma saatine göre birlikte ayarlayacağız.'],
    ['masa', 'Masasında eksik olanı sorup tamamlayacağım.'],
    ['ulasim', 'Bir gün okula ya da kursa ben bırakacağım.'],
    ['telefon', 'Akşam yemeğinde telefonumu kaldıracağım.']
  ];
  var ADIM_EN = 120, ADIM_SONUC = { yaptim: 'Yaptım', biraz: 'Biraz', olmadi: 'Olmadı' };
  var adimHal = { sec: null, tum: false, yaz: false, olmadi: null, gec: null, taslak: '' };   // kartın geçici hâli (kayıt değil): sec = adım seçilen hafta · taslak = “Kendim yazayım”a yazılan, henüz kaydedilmemiş cümle (kart yeniden çizilince alana geri konur)
  function adimTemiz(x) {
    if (!x || typeof x !== 'object' || typeof x.hb !== 'string' || !T.gecerli(x.hb)) return null;
    var y = { hb: x.hb }, kod = typeof x.kod === 'string' ? x.kod : '';
    if (kod === 'ara' || ADIM.some(function (a) { return a[0] === kod; }) || /^istek:[A-Za-z0-9_-]{1,24}$/.test(kod)) y.kod = kod;
    else if (typeof x.metin === 'string' && kirp(x.metin, ADIM_EN)) y.metin = kirp(x.metin, ADIM_EN);
    else return null;
    y.sonuc = Object.prototype.hasOwnProperty.call(ADIM_SONUC, x.sonuc) ? x.sonuc : '';
    return y;
  }
  function adimlar() {
    var L = ekAl('adimlar', []);
    return (Array.isArray(L) ? L : []).map(adimTemiz).filter(Boolean).sort(function (a, b) { return a.hb < b.hb ? -1 : a.hb > b.hb ? 1 : 0; });
  }
  function adimMetni(a) {
    if (a.metin) return a.metin;
    if (a.kod === 'ara') return 'Ara verildi';
    var h = ADIM.filter(function (x) { return x[0] === a.kod; })[0], d;
    if (h) return h[1];
    d = (P.DESTEK || []).filter(function (x) { return 'istek:' + x.kod === a.kod; })[0];
    return 'Çocuğunuzun isteği' + (d ? ': ' + d.ad : '');
  }
  /* alanlar: {kod} | {metin} (BAŞKA adım seçildi: işaret sıfırlanır; aynı adım yeniden seçildiyse işaret durur) ya da {sonuc}. Aynı haftanın kaydı yerinde güncellenir; başka haftaya dokunulmaz. */
  function adimYaz(hb, alanlar) {
    return ekDegistir(function (e) {
      var L = Array.isArray(e.adimlar) ? e.adimlar : (e.adimlar = []), a = null;
      L.forEach(function (x) { if (x && x.hb === hb) a = x; });
      if (!a) { if (!('kod' in alanlar) && !('metin' in alanlar)) return; a = { hb: hb, sonuc: '' }; L.push(a); }
      if ('kod' in alanlar) { if (a.kod !== alanlar.kod) a.sonuc = ''; a.kod = alanlar.kod; delete a.metin; }
      if ('metin' in alanlar) { if (a.metin !== alanlar.metin) a.sonuc = ''; a.metin = alanlar.metin; delete a.kod; }
      if ('sonuc' in alanlar) a.sonuc = alanlar.sonuc;
      L.sort(function (x, y) { return String(x && x.hb) < String(y && y.hb) ? -1 : 1; });
    }).then(function (t) { if (!ornek) swKur(); return t; });
  }
  /* Çocuğun paylaştığı istek adım seçeneği olur: yalnız seçili çocuğun son özeti bu haftanın ya da geçen haftanınsa ve hazır bir istek kodu taşıyorsa. */
  function adimIstek() {
    var c = secili(), L = c ? ozetleri(c) : [], o = L[L.length - 1], kod = null;
    if (!o || o.kime !== 'v' || !(o.hb >= T.ekle(T.haftaBasi(), -7)) || !Array.isArray(o.bd) || !P.DESTEK) return null;
    o.bd.forEach(function (k) { if (!kod && P.DESTEK.some(function (x) { return x.kod === k; })) kod = k; });
    return kod ? 'istek:' + kod : null;
  }
  /* Yedekteki adımlar hafta anahtarıyla birleşir: cihazda kaydı olan hafta EZİLMEZ, yalnız olmayan hafta eklenir. Eklenen hafta sayısı döner; -1: yazılamadı (hiçbiri eklenmedi). */
  function adimBirlestir(G) {
    var OR = CM.ortakRol, var_ = {}, yeni;
    if (!EK || !OR || !OR.anahtarlaBirlestir || !G.length) return Promise.resolve(0);
    function anahtar(x) { return x && typeof x.hb === 'string' ? x.hb : null; }
    (Array.isArray(ekAl('adimlar', [])) ? ekAl('adimlar', []) : []).forEach(function (x) { var a = anahtar(x); if (a) var_[a] = 1; });
    yeni = G.filter(function (x) { return var_[x.hb] !== 1; });
    if (!yeni.length) return Promise.resolve(0);
    return ekDegistir(function (e) {
      e.adimlar = OR.anahtarlaBirlestir(e.adimlar, G, anahtar).sort(function (x, y) { return String(x && x.hb) < String(y && y.hb) ? -1 : 1; });
    }).then(function (t) { if (t === false && V.kalici) return -1; swKur(); return yeni.length; });
  }
  function adimKart() {
    if (!EK && !ornek) return null;   // ek kayıt katmanı yüklenmediyse (eski sayfa dosyası önbellekte) kart çizilmez: saklanamayacak adım seçtirilmez
    var bu = T.haftaBasi(), L = adimlar(), pazar = T.cozumle(T.bugun()).getDay() === 0;
    function bul(hb) { return L.filter(function (a) { return a.hb === hb; })[0] || null; }
    var buA = bul(bu), gecen = bul(T.ekle(bu, -7)), gelecek = bul(T.ekle(bu, 7));
    var kart = el('section', { class: 'kart vl-adim', 'aria-label': 'Bu haftaki adımım' }, ui.baslik('bayrak', 'Bu haftaki adımım', { tabindex: '-1' }));
    function yenile(odak) { odakIste = odak || '.vl-adim .kart-baslik'; ciz(); }
    function yaz(hb, alanlar) { return adimYaz(hb, alanlar).then(function () { yenile(); }); }
    function sifirla() { adimHal.sec = null; adimHal.tum = false; adimHal.yaz = false; adimHal.taslak = ''; }
    /* “Nasıl gitti?”: Pazar günü bu haftanın adımı için; sonraki ilk açılışta (yeni adım seçilene kadar) en son adım için. Veli iki üç hafta sonra dönerse de
       sorulur: en son adım son dört haftadansa ve işaretsizse. Daha eskisi sorulmaz; hiçbir hafta için uyarı, sayı, renk yok. */
    var soru = null, sonGecmis = L.filter(function (a) { return a.hb < bu; }).pop() || null;
    if (buA && buA.kod !== 'ara' && !buA.sonuc && pazar) soru = buA;
    else if (!buA && sonGecmis && sonGecmis.hb >= T.ekle(bu, -28) && sonGecmis.kod !== 'ara' && !sonGecmis.sonuc && adimHal.gec !== sonGecmis.hb) soru = sonGecmis;
    var olmadi = adimHal.olmadi ? bul(adimHal.olmadi) : null;
    if (olmadi && olmadi.sonuc !== 'olmadi') olmadi = null;
    var hedef = olmadi ? (olmadi.hb === bu ? T.ekle(bu, 7) : bu) : null;   // “Olmadı”dan sonra seçilen adım: Pazar günü gelecek haftaya, sonraki hafta bu haftaya yazılır
    if (olmadi && bul(hedef)) olmadi = null;
    var secHafta = adimHal.sec || (!buA && !soru && !olmadi ? bu : null);

    function secici(hb) {
      var girdi = null, tut = function () { if (girdi) adimHal.taslak = girdi.value; };   // yeniden çizmeden önce yazılan cümle saklanır
      var sec = function (alanlar) { return function () { sifirla(); adimHal.olmadi = null; yaz(hb, alanlar); }; };
      var liste = el('div', { class: 'vl-adim-liste', role: 'group', 'aria-label': 'Hazır adımlar' }), istek = adimIstek();
      if (hb !== bu) kart.appendChild(el('h3', 'Gelecek haftanın adımı'));
      kart.appendChild(el('p', { class: 'ikincil' }, 'Evde sizin yapacağınız küçük bir şey; sizde kalır, çocuğunuza gönderilmez.'));
      if (istek) liste.appendChild(ui.dugme(adimMetni({ kod: istek }), { sinif: 'vl-adim-sec', tikla: sec({ kod: istek }) }));
      (adimHal.tum ? ADIM : ADIM.slice(0, 2)).forEach(function (a) { liste.appendChild(ui.dugme(a[1], { sinif: 'vl-adim-sec', tikla: sec({ kod: a[0] }) })); });
      kart.appendChild(liste);
      kart.appendChild(el('div', { class: 'dugmeler' },
        adimHal.tum ? null : ui.dugme('Başka öneriler', { tur: 'sade', tikla: function () { tut(); adimHal.tum = true; yenile(adimHal.yaz && adimHal.taslak ? '[data-vl-adim-yaz]' : null); } }),
        adimHal.yaz ? null : ui.dugme('Kendim yazayım', { tur: 'sade', simge: 'kalem', tikla: function () { adimHal.yaz = true; yenile('[data-vl-adim-yaz]'); } }),
        adimHal.sec ? ui.dugme('Vazgeç', { tur: 'sade', tikla: function () { sifirla(); yenile(); } }) : null));
      if (adimHal.yaz) {
        var hata = el('p', { class: 'uyari-satir', role: 'alert', hidden: true });
        girdi = ui.girdi({ en: ADIM_EN, yer: 'ör. Akşam yürüyüşüne çıkacağım.', autocomplete: 'off' });
        girdi.setAttribute('data-vl-adim-yaz', '');
        if (adimHal.taslak) girdi.value = adimHal.taslak;
        girdi.addEventListener('input', tut);
        kart.appendChild(alanSatir('Kendi adımınız', girdi, 'Kendi yapacağınız şeyi yazın. Çocuğunuz hakkında not tutmayın; bu telefonu o da kullanıyor olabilir.',
          ui.dugme('Kaydet', { tur: 'ikinci', tikla: function () {
            var v = kirp(girdi.value, ADIM_EN);
            if (!v) { hata.textContent = 'Önce adımınızı yazın.'; hata.hidden = false; girdi.focus(); return; }
            sec({ metin: v })();
          } })));
        kart.appendChild(hata);
      }
    }

    if (olmadi && !adimHal.sec) {
      kart.appendChild(el('p', 'Olabilir. İsterseniz aynı adımla yeniden deneyin.'));
      kart.appendChild(el('div', { class: 'dugmeler' },
        ui.dugme('Aynı adım sürsün', { tur: 'ikinci', tikla: function () { adimHal.olmadi = null; yaz(hedef, olmadi.metin ? { metin: olmadi.metin } : { kod: olmadi.kod }); } }),
        ui.dugme('Başka adım seçeyim', { tur: 'ikinci', tikla: function () { adimHal.sec = hedef; yenile(); } }),
        ui.dugme('Ara vereyim', { tur: 'sade', tikla: function () { adimHal.olmadi = null; yaz(hedef, { kod: 'ara' }); } })));
    } else if (soru && !adimHal.sec) {
      kart.appendChild(el('h3', 'Nasıl gitti?'));
      kart.appendChild(el('p', { class: 'vl-adim-secili' }, (soru === buA ? 'Bu haftaki adımınız: ' : soru === gecen ? 'Geçen haftaki adımınız: ' : OC.haftaAd(soru.hb) + ' haftasındaki adımınız: ') + '“' + adimMetni(soru) + '”'));
      kart.appendChild(el('div', { class: 'dugmeler' },
        ui.dugme('Yaptım', { tur: 'ikinci', tikla: function () { yaz(soru.hb, { sonuc: 'yaptim' }); } }),
        ui.dugme('Biraz', { tur: 'ikinci', tikla: function () { yaz(soru.hb, { sonuc: 'biraz' }); } }),
        ui.dugme('Olmadı', { tur: 'ikinci', tikla: function () { adimHal.olmadi = soru.hb; yaz(soru.hb, { sonuc: 'olmadi' }); } }),
        soru !== buA ? ui.dugme('Bu haftanın adımını seç', { tur: 'sade', tikla: function () { adimHal.gec = soru.hb; yenile(); } }) : null));
    } else if (secHafta) {
      secici(secHafta);
    } else if (buA.kod === 'ara') {
      kart.appendChild(el('p', 'Bu hafta ara verdiniz.'));
      kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Adım seç', { tur: 'ikinci', tikla: function () { adimHal.sec = bu; yenile(); } })));
    } else {
      kart.appendChild(el('p', { class: 'vl-adim-secili' }, '“' + adimMetni(buA) + '”'));
      if (buA.sonuc) kart.appendChild(el('p', { class: 'ikincil' }, 'İşaretiniz: ' + ADIM_SONUC[buA.sonuc] + '.'));
      kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Değiştir', { tur: 'sade', simge: 'kalem', etiket: 'Bu haftaki adımı değiştir', tikla: function () { adimHal.sec = bu; yenile(); } })));
    }
    if (gelecek && !adimHal.sec) kart.appendChild(el('p', { class: 'ikincil' }, gelecek.kod === 'ara' ? 'Gelecek hafta ara vereceksiniz.' : 'Gelecek hafta: “' + adimMetni(gelecek) + '”'));
    var eski = L.filter(function (a) { return a.hb < bu; }).reverse();
    if (eski.length) kart.appendChild(ui.akordeon('Önceki adımlarım', el('ul', { class: 'vl-adim-gecmis' }, eski.map(function (a) {
      return el('li', el('span', { class: 'vl-adim-hafta' }, OC.haftaAd(a.hb)), el('span', adimMetni(a)), a.kod === 'ara' ? null : el('span', { class: 'vl-adim-isaret' }, ADIM_SONUC[a.sonuc] || '–'));
    }))));
    return kart;
  }
  function ozetBolumu(c, L, o) {
    var k = el('div', { class: 'yigin genis' });
    var ESKI = oncekiler(c), sira = ESKI.indexOf(o), secenek = L.slice().reverse().map(function (x) { return { hb: x.hb, e: 0, deger: x.ut, ad: OC.haftaAd(x.hb) + ' haftası' }; })
      .concat(ESKI.map(function (x, i) { return { hb: x.hb, e: 1, deger: 'onceki:' + i, ad: OC.haftaAd(x.hb) + ' haftası · önceki hâli (' + T.trTarih(OC.utGun(x)) + ')' }; }))
      .sort(function (a, b) { return a.hb < b.hb ? 1 : a.hb > b.hb ? -1 : a.e - b.e; });
    if (secenek.length > 1) {
      var sec = ui.secim({ etiket: 'Gösterilen hafta', secili: sira >= 0 ? 'onceki:' + sira : o.ut, secenekler: secenek,
        degisti: function (v) { gosterilen = v; odakIste = '[data-vl-hafta]'; ciz(); } });
      sec.setAttribute('data-vl-hafta', '');
      k.appendChild(el('div', { class: 'vl-hafta' }, ui.alan('Gösterilen hafta', sec)));
    }
    var goster = o;
    if (c.etiket) { goster = JSON.parse(JSON.stringify(o)); goster.a = String(c.etiket).slice(0, 30); }
    OC(k, goster, { kim: 'veli' });
    return k;
  }
  /* Veli cümlesine ve sorusuna kaynak olan güçlü yanlar: deneme neti ('den') ve hedefe ulaşma ('hdf') alınmaz; sıradaki kod kullanılır.
     (Net ve hedef, velinin ağzından çocuğa ölçü gibi ulaşır; özet kartında yine görünür.) */
  function veliGy(o) {
    return (o && Array.isArray(o.gy) && P.gyPaylas ? P.gyPaylas(o.gy) : []).filter(function (x) { return Array.isArray(x) && x[0] !== 'den' && x[0] !== 'hdf'; });
  }
  /* Olumlu sohbet cümlesi: çocuğun kendi güçlü yanını söyler ya da emeğini anar. Velinin duygusu ölçü değildir (sevinci ya da beğenisi cümleye girmez);
     gün sayısı da girmez, izlendiği duygusunu veren söz kullanılmaz. Kıyas, eksik ya da uyarı içeren şablon yoktur. */
  function olumluCumle(o) {
    var sr = o && (o.sr != null ? o.sr : (Array.isArray(o.g) ? o.g.filter(function (x) { return x > 0; }).length : null));
    var L = P.gyYaz ? veliGy(o) : [], i, g;
    for (i = 0; i < L.length; i++) { g = P.gyYaz(L[i], true); if (g) return g.c; }
    if (sr != null && sr >= 1) return 'Bu hafta emek vermişsin; eline sağlık.';
    return 'Özetini benimle paylaştığın için teşekkür ederim.';
  }
  /* Kendi önceki haftasıyla yan yana: yalnız çalışılan gün ve toplam süre. Yorum ve ok yoktur; başka çocukla kıyas hiç yoktur. */
  function yanYanaKart(L, o) {
    var once = null;
    L.forEach(function (x) { if (x.hb < o.hb && (!once || x.hb > once.hb)) once = x; });
    function sutun(baslik, x) {
      var D = x ? OC.durum(x) : null, top = D ? D.top : null, sr = D ? D.gun : null;
      // Kayıt girilmemiş hafta “0 gün · 0 dk” diye yazılmaz (kart “çalışma kaydı yok” der; ikisi aynı şeyi söyler).
      return el('div', { class: 'vl-yy-sutun' },
        el('h3', baslik), el('p', { class: 'ikincil' }, x ? OC.haftaAd(x.hb) : 'özet yok'),
        el('dl', { class: 'vl-yy' },
          el('div', el('dt', 'Çalışılan gün'), el('dd', top === 0 ? 'kayıt yok' : sr === null ? '–' : String(sr))),
          el('div', el('dt', 'Toplam süre'), el('dd', top === 0 ? 'kayıt yok' : top === null ? '–' : T.dkYaz(top)))),
        D && top === null && D.dersTop > 0 ? el('p', { class: 'ikincil' }, 'Ders süreleri toplamı: ' + T.dkYaz(D.dersTop) + '.') : null,
        x && top !== null && yarim(x) ? el('p', { class: 'ikincil' }, 'Hafta bitmeden hazırlandı; toplam eksik olabilir.') : null);
    }
    return el('section', { class: 'kart vl-yanyana' }, ui.baslik('grafik', 'Bu hafta ve önceki hafta'),
      el('div', { class: 'vl-yy-kap' }, sutun(o.hb === T.haftaBasi() ? 'Bu hafta' : 'Seçili hafta', o), sutun('Önceki hafta', once)),
      once ? null : el('p', { class: 'ikincil' }, 'Önceki haftanın özeti kaydedilince yan yana görünür.'));
  }
  /* cumlesiz: çocuk görünümünde cümle “Son özet” kartında durur; burada ikinci kez yazılmaz. */
  function sohbetKart(o, eski, cumlesiz) {
    if (eski) o = { v: 1, tip: 'ozet', hb: T.haftaBasi(), ut: new Date().toISOString() };
    return CM.acilir.kart(el('section', { class: 'kart vl-sohbet' }, ui.baslik('konus', 'Çocuğunuzla konuşurken'),
      cumlesiz ? null : el('div', { class: 'vl-olumlu' }, el('h3', 'Söyleyebileceğiniz bir cümle'), el('p', '“' + olumluCumle(o) + '”')),
      el('p', 'Rakamı sormak yerine bu sorulardan biriyle devam edin.'),
      el('ul', { class: 'vl-sorular' }, sohbetSorulari(o).map(function (s) { return el('li', '“' + s + '”'); })),
      pazarSorulari(o),
      ui.neden(null, 'Amaç sorgulamak değil, dinlemektir; kendi cümlenizle sormanız en iyisidir. Sık sorgulanmak ve başkalarıyla kıyaslanmak kaygıyı artırabilir; ilgi ve güven çalışmayı kolaylaştırabilir.', { ad: 'Neden rakamı sormuyoruz?' })), { ekran: 'veli', kod: 'sohbet', ilk: true, ozet: cumlesiz ? 'Konuşmayı başlatan sorular' : 'Bir cümle ve sorular' });
  }
  /* Pazar 10 dakikası: Pazar günü öğrencinin Bugün ekranındaki üç soruyla aynı sorular. Cevaplar özette paylaşıldıysa ayrı bir kartta görünür; yoksa burada yalnız sorular durur. */
  function pazarSorulari(o) {
    if (new Date().getDay() !== 0 || (o && Array.isArray(o.pz)) || !P.PAZAR_SORU) return null;
    return el('div', { class: 'yigin sik vl-pazar' }, el('h3', 'Pazar 10 dakikası'),
      el('p', { class: 'ikincil' }, 'Bugün Pazar. Çocuğunuz da Masadayım’da aynı üç soruyu görüyor. Puan ve kıyas yok; on dakika yeter.'),
      el('ul', { class: 'vl-sorular' }, P.PAZAR_SORU.map(function (s) { return el('li', '“' + s + '”'); })));
  }
  /* Özet, haftası bitmeden (Pazar'dan önce) hazırlandıysa o haftanın toplamı eksiktir. */
  function yarim(o) { var gun = OC.utGun(o); return T.gecerli(gun) && T.gunFark(gun, o.hb) < 6; }
  function gidisKart(L) {
    var kart = el('section', { class: 'kart' }, ui.baslik('grafik', 'Haftalar arası gidiş'));
    // Son 6 takvim haftası (ilk kayıtlı haftadan önceki haftalar çizilmez); özeti gelmeyen hafta boş bırakılır.
    var sonHb = L[L.length - 1].hb, ilkHb = L[0].hb, haftalar = [], i;
    for (i = 5; i >= 0; i--) { var hb = T.ekle(sonHb, -7 * i); if (hb >= ilkHb) haftalar.push(hb); }
    var harita = {};
    L.forEach(function (o) { harita[o.hb] = o; });
    var veri = haftalar.map(function (hb) {
      var o = harita[hb], d = T.cozumle(hb), ad = d.getDate() + '.' + iki(d.getMonth() + 1), uzun = OC.haftaAd(hb) + ' haftası';
      if (!o) return { ad: ad, uzunAd: uzun + ' (özet gelmedi)', deger: 0, tur: 'bos', not: '–' };
      var top = OC.toplamDk(o);
      if (top === null) return { ad: ad, uzunAd: uzun + ' (özette süre yok)', deger: 0, tur: 'bos', not: '–' };
      if (top === 0) return { ad: ad, uzunAd: uzun + ' (çalışma kaydı girilmemiş)', deger: 0, tur: 'bos', not: '–' };
      return { ad: ad, uzunAd: uzun + (yarim(o) ? ' (hafta bitmeden hazırlandı)' : ''), deger: top, tur: hb === sonHb ? 'vurgu' : null };
    });
    var yarimlar = L.filter(function (o) { return haftalar.indexOf(o.hb) >= 0 && OC.toplamDk(o) !== null && yarim(o); });
    kart.appendChild(ui.cubukGrafik({ baslik: 'Haftalık toplam çalışma (saat:dakika)', birim: 'saat', veri: veri, degerYaz: function (v) { return Math.floor(v / 60) + ':' + ('0' + Math.round(v) % 60).slice(-2); },
      ozet: 'Altındaki tarih haftanın Pazartesi günüdür.' + (veri.some(function (v) { return v.tur === 'bos'; }) ? ' “–” olan haftada özet gelmemiş, özette süre yok ya da çalışma kaydı girilmemiştir; bu, çalışılmadığı anlamına gelmez.' : '')
        + (yarimlar.length ? ' ' + yarimlar.map(function (o) { return OC.haftaAd(o.hb); }).join('; ') + ' haftasının özeti hafta bitmeden hazırlandı; o haftanın toplamı eksik olabilir, öbür haftalarla yan yana okunmaz.' : '') }));
    // Dar kartta (PC yan sütunu, telefon) yana taşmasın: kısa hafta adı (14–20 Ara), kısa başlıklar, bölünmeyen süre.
    function kisaHafta(hb) { var son = T.ekle(hb, 6), a = T.cozumle(hb), b = T.cozumle(son); return a.getMonth() === b.getMonth() ? a.getDate() + '–' + T.trTarih(son, { kisa: true }) : T.trTarih(hb, { kisa: true }) + ' – ' + T.trTarih(son, { kisa: true }); }
    var t = ui.tablo({ baslik: 'Kayıtlı haftalar: çalışılan gün ve toplam süre', basliklar: ['Hafta', { ad: 'Gün', sayi: true }, { ad: 'Süre', sayi: true }],
      satirlar: L.slice(-12).reverse().map(function (o) {
        var top = OC.toplamDk(o);
        return [[el('span', { class: 'vl-tek' }, kisaHafta(o.hb)), top !== null && yarim(o) ? [' ', el('span', { class: 'vl-tek ikincil' }, '(hafta bitmeden)')] : null], top === null || top === 0 ? '–' : String(OC.durum(o).gun), top === null ? '–' : el('span', { class: 'vl-tek' }, top === 0 ? 'kayıt yok' : T.dkYaz(top))];
      }) });
    t.firstChild.classList.add('yigilir');
    kart.appendChild(t);
    kart.appendChild(el('p', { class: 'ikincil' }, 'Bir haftalık iniş çıkış olağandır; birkaç haftanın yönü daha çok şey söyler.' + (L.length > 12 ? ' Tabloda son 12 hafta var; kayıtlı ' + L.length + ' haftanın hepsi bu cihazda ve yedeğinizde durur.' : ' Haftalar bu cihazda iki yıl saklanır.')));
    return kart;
  }
  function rehberKart() {
    function madde(m) { return el('li', ui.simge('tik', { boyut: 20 }), el('span', m)); }
    return el('section', { class: 'kart' }, ui.baslik('kitap', 'Özeti okurken'),
      ui.akordeon('Bu özeti nasıl okumalı?', el('ul', { class: 'madde-liste' },
        madde('Buradaki süreler çocuğunuzun uygulamaya kendi girdiği kayıtlardır. Okuldaki ders, etüt ya da kaydetmeyi unuttuğu çalışma burada görünmez; az görünen bir gün, az çalışılmış gün demek değildir.'),
        madde('Süre tek başına başarı göstergesi değildir. Düzen, dinlenme ve konuların ilerlemesi birlikte anlam taşır.'),
        madde('Net, doğru sayısından yanlışların götürdüğü çıkınca kalan sayıdır. Kaç yanlışın bir doğruyu götürdüğü sınava göre değişir; deneme kartında yazar.'),
        madde('Dinlenme günü planın parçasıdır; boş geçmiş gün gibi okunmaz.'),
        madde('Bir haftalık düşüş alarm değildir. Sınav haftası, hastalık ya da yorgunluk olabilir; birkaç haftanın yönüne bakın.'),
        madde('Karşılaştırma yapmayın: kardeş, arkadaş ya da sınıf ortalaması çocuğunuzun kendi yolunu göstermez.'),
        madde('Paylaşılmayan satırı sorgulamak yerine paylaşılan için teşekkür etmek, bir sonraki özetin gelmesini kolaylaştırır.'))),
      el('p', { class: 'ikincil' }, 'Ne zaman destek istemeli? Sayfanın altındaki “Çocuğunuz zor bir dönemden geçiyorsa” bölümüne bakın.'));
  }
  /* Kalıcı rehber (23.12): herkese aynı, durağan metin. Olaya bağlı değildir; çocuğun yazdığı hiçbir şeyden haber taşımaz, açıldığı da tutulmaz.
     Çocuk kartı varken, yokken, örnek kipte ve ayarlarda aynı yerde durur (sayfanın altı, tek kapalı bölüm). Eski "Ne zaman destek istemeli?" bununla birleşti. */
  function zorDonemRehberi() {
    function m(kalin, metin) { return el('li', el('b', kalin), ' ' + metin); }
    var d = ui.akordeon('Çocuğunuz zor bir dönemden geçiyorsa', [
      el('ol',
        m('Tehlike varsa beklemeyin.', 'Çocuğunuz şu an tehlikedeyse yanından ayrılmayın ve 112’yi arayın.'),
        m('Önce dinleyin.', '“Bunu bana söylemen çok iyi oldu” demeniz yeter. Hemen çözüm ya da öğüt gerekmez.'),
        m('Küçültmeyin, suçlamayın.', '“Abartma”, “bizim zamanımızda…”, “sınav yüzünden mi?” gibi sözler konuşmayı kapatır.'),
        m('Açıkça sorabilirsiniz.', 'Kendine zarar vermeyi düşünüp düşünmediğini sormak bu düşünceyi artırmaz; konuşmanın yolunu açar.'),
        m('“Evet” derse:', 'sakin kalın, yanından ayrılmayın, aynı gün bir ruh sağlığı uzmanına, ulaşamazsanız en yakın acil servise başvurun. Evde ona zarar verebilecek şeyleri ulaşamayacağı yere kaldırın.'),
        m('Destek almayı birlikte kararlaştırın.', 'Okulun rehber öğretmeni, aile hekiminiz ya da bir ruh sağlığı uzmanı ilk adımdır.')),
      el('p', 'Birkaç haftadır süren isteksizlik, uyku ya da iştah düzeninde belirgin değişiklik, sürekli gerginlik ya da içe kapanma fark ederseniz okulun rehber öğretmeniyle görüşmek iyi bir ilk adımdır.'),
      el('p', 'Bir çocuğun zarar gördüğünü düşünüyorsanız ALO 183’ü arayabilirsiniz; ücretsizdir, gece gündüz açıktır. Acil durumda 112’yi arayın.'),
      el('div', { class: 'dugmeler' }, el('a', { class: 'dugme ana', href: 'tel:112' }, '112’yi ara'), el('a', { class: 'dugme ikinci', href: 'tel:183' }, '183’ü ara')),
      el('p', 'Masadayım bir sağlık hizmeti değildir; tanı koymaz. Çocuğunuz kendisi eklemedikçe notlarını size göstermez. Hâl kayıtlarını ve bize yazdıklarını hiçbir biçimde göstermez, bunlar hakkında size haber göndermez. Buradan haber gelmemesi, her şeyin yolunda olduğu anlamına gelmez; en iyi yol ona sormaktır.'),
      el('p', { class: 'ikincil' }, 'Kaynak: UNICEF veli rehberi, ABD Ulusal Ruh Sağlığı Enstitüsü.'),
      el('hr'),
      el('h3', 'Zor bir günde size yazabilsin'),
      el('p', 'Çocuğunuz zor bir anda güvendiği bir yetişkine kolayca yazabilir. Kimi seçeceği onun kararıdır.'),
      el('p', 'Bunu sakin bir günde konuşun: “Kötü bir gün olursa bana yaz, kızmam; önce dinlerim.”'),
      el('p', 'Sizi seçip seçmediğini sormayın; başka bir yetişkini seçmesi size güvenmediği anlamına gelmez.'),
      el('p', 'Size “Zor bir gündeyim” diye bir mesaj gelirse hemen karşılık verin: yazmanızı istediyse önce yazın, aramanızı istediyse hemen arayın ya da yanına gidin. Önce dinleyin.')]);
    d.id = 'vlZorDonem'; d.classList.add('dk-rehber');
    return d;
  }
  CM.veliRehber = zorDonemAc;      // tanıtımdaki "Bize yaz" kartı da rehberi açabilsin (karsilama.js)
  function zorDonemAc() {
    var d = document.getElementById('vlZorDonem'), s;
    if (!d) return;
    if (!d.getClientRects().length && masa && masa.aktif() !== 'cocugum') { masa.git('cocugum'); setTimeout(zorDonemAc, 300); return; }      // rehber bu ekranda görünmüyor: göründüğü ekrana gidilir
    d.open = true; s = d.querySelector('summary');
    try { d.scrollIntoView({ block: 'start' }); if (s) s.focus({ preventScroll: true }); } catch (e) { /* yok say */ }
  }
  function oneriKart(c) {
    var bugun = T.bugun();
    var tarih = ui.girdi({ tur: 'date', min: bugun, max: T.ekle(bugun, 365) });
    var hata = el('p', { class: 'uyari-satir', role: 'alert', hidden: true });
    var kart = el('section', { class: 'kart vl-oneri' }, ui.baslik('ay', 'Dinlenme günü önerisi'),
      el('p', 'Çocuğunuza bir dinlenme günü önerebilirsiniz. Karar onundur; kabul ederse planına girer.'),
      el('ol', { class: 'adimlar' },
        el('li', el('span', 'Günü seçip bağlantıyı hazırlayın.')),
        el('li', el('span', 'Bağlantıyı çocuğunuza kendiniz gönderin (mesaj ya da karekod). Bu sayfa kimseye bir şey göndermez.')),
        el('li', el('span', 'Çocuğunuz bağlantıyı kendi Masadayım uygulamasında açar; kabul eder ya da “şimdi değil” der.'))));
    if (oneriSonuc && oneriSonuc.kimlik === c.kimlik) {
      kart.appendChild(ui.bilgi(T.trTarih(oneriSonuc.tarih, { yil: true, gun: true }) + ' için öneri bağlantısı hazır, ama henüz gönderilmedi. Şimdi aşağıdaki düğmelerle ' + cocukAd(c) + ' için kendiniz gönderin.', 'iyi'));
      kart.appendChild(OC.paylasKutu({ baglanti: oneriSonuc.baglanti, siz: true, ne: 'öneriyi', baslik: 'Dinlenme günü önerisi', metin: T.trTarih(oneriSonuc.tarih, { gun: true }) + ' için bir dinlenme günü önerim var:' }));
      kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Başka bir gün öner', { tur: 'sade', tikla: function () { oneriSonuc = null; ciz(); } })));
    } else {
      kart.appendChild(alanSatir('Önerdiğiniz gün', tarih, 'Bugün ya da sonraki bir gün',
        ui.dugme('Öneri bağlantısı hazırla', { tur: 'ikinci', tikla: function () {
          var v = tarih.value;
          if (!T.gecerli(v) || v < bugun) { hata.textContent = 'Bugün ya da sonraki bir günü seçin.'; hata.hidden = false; tarih.focus(); return; }
          var n;
          try { n = P.oneriUret({ k: c.kimlik, tarih: v }); } catch (e) { hata.textContent = (e && e.mesaj) || 'Öneri hazırlanamadı.'; hata.hidden = false; return; }
          P.kodla(n).then(function (kod) {
            oneriSonuc = { kimlik: c.kimlik, tarih: v, baglanti: P.baglanti('oneri', kod) };
            return degistir('veli_ayar', function (a) {
              if (!Array.isArray(a.oneriler)) a.oneriler = [];
              a.oneriler.push({ kimlik: c.kimlik, tarih: v, zaman: new Date().toISOString() });
              if (a.oneriler.length > 30) a.oneriler.splice(0, a.oneriler.length - 30);
            });
          }).then(function () { odakIste = '.vl-oneri .kart-baslik'; ciz(); }, function (e) { hata.textContent = (e && e.mesaj) || 'Öneri hazırlanamadı.'; hata.hidden = false; });
        } })));
      kart.appendChild(hata);
    }
    var L = (Array.isArray(ayar().oneriler) ? ayar().oneriler : []).filter(function (x) { return x && x.kimlik === c.kimlik && T.gecerli(x.tarih); })
      .slice().sort(function (a, b) { return a.tarih < b.tarih ? 1 : -1; }).slice(0, 6);
    if (L.length) {
      kart.appendChild(el('h3', 'Hazırladığınız öneriler'));
      kart.appendChild(el('div', { class: 'liste' }, L.map(function (x) {
        return el('div', { class: 'satir' },
          el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, T.trTarih(x.tarih, { yil: true, gun: true })), el('span', { class: 'satir-alt' }, x.tarih < bugun ? 'tarihi geçti' : T.goreli(x.tarih))),
          ui.dugme('', { tur: 'sade', simge: 'cop', sinif: 'simgeli', etiket: T.trTarih(x.tarih) + ' önerisini listeden kaldır', tikla: function () { oneriSil(x); } }));
      })));
      kart.appendChild(el('p', { class: 'ikincil' }, 'Bu liste yalnız sizin hazırladıklarınızı gösterir; çocuğunuzun yanıtı bu sayfaya kendiliğinden gelmez. Kabul ettiyse, o günün haftasına ait özette dinlenme günü olarak görünür.'));
    }
    kart.firstChild.setAttribute('tabindex', '-1');
    return kart;
  }
  function oneriSil(x) {
    degistir('veli_ayar', function (a) { a.oneriler = (a.oneriler || []).filter(function (y) { return y !== x; }); }).then(function () {
      ciz();
      ui.bildir('Öneri listeden kaldırıldı.', { geriAl: geri(function () { degistir('veli_ayar', function (a) { if (!Array.isArray(a.oneriler)) a.oneriler = []; a.oneriler.push(x); }).then(ciz); }) });
    });
  }
  function hatirlatmaKart() {
    var saat = ui.girdi({ tur: 'time', deger: ayar().hatirlatmaSaat || '19:00' });
    return el('section', { class: 'kart' }, ui.baslik('zil', 'Pazar akşamı hatırlatması'),
      alanSatir('Hatırlatma saati', saat, 'Takviminize her Pazar için eklenir. Kaldırmak için etkinliği takviminizden silersiniz.',
        ui.dugme('Takvime ekle', { tur: 'ikinci', simge: 'takvim', etiket: 'Haftalık hatırlatmayı takvime ekle', tikla: function () {
          var v = /^([01]\d|2[0-3]):[0-5]\d$/.test(saat.value) ? saat.value : '19:00';
          ayarKoy('hatirlatmaSaat', v);
          ui.dosyaIndir('kahyon-haftalik-ozet.ics', icsHaftalik(v), 'text/calendar');
          ui.bildir('Takvim dosyası indirildi. Dosyayı açıp takviminize ekleyin.');
        } })));
  }
  function sinavKart(c) {
    var kart = el('section', { class: 'kart' }, ui.baslik('takvim', 'Sınav ve başvuru tarihleri'));
    var S = CM.sinav, prog = null;
    if (!c.program) { kart.appendChild(el('p', { class: 'ikincil' }, 'Özet hangi sınava hazırlanıldığını içermiyor; tarihler bu yüzden gösterilemiyor.')); return kart; }
    if (!S || !S.hazir) { kart.appendChild(ui.bilgi('Sınav bilgileri yüklenemedi. Bağlantınız varken sayfayı yenileyebilirsiniz.', 'uyari')); return kart; }
    try { prog = S.program(c.program); } catch (e) { prog = null; }
    if (!prog) { kart.appendChild(el('p', { class: 'ikincil' }, 'Bu sınavın tarihleri bu sürümde kayıtlı değil.')); return kart; }
    kart.appendChild(el('p', el('b', prog.ad || prog.kisaAd)));
    if (prog.durumNotu) kart.appendChild(ui.bilgi(prog.durumNotu));
    var bugun = T.bugun();
    function aralik(a) {
      if (!Array.isArray(a) || !a[0]) return null;
      return a[1] && a[1] !== a[0] ? T.trTarih(a[0]) + ' – ' + T.trTarih(a[1], { yil: true }) : T.trTarih(a[0], { yil: true });
    }
    var liste = (prog.tarihler || []).filter(function (t) { return t && (!t.tarih || t.tarih >= bugun); })
      .sort(function (a, b) { return String(a.tarih || '9999') < String(b.tarih || '9999') ? -1 : 1; });
    function gunYaz(t) {
      var kalan = t.tarih ? T.gunFark(t.tarih, bugun) : null;
      return t.tarih ? T.trTarih(t.tarih, { yil: true, gun: true }) + (kalan != null ? ' (' + (kalan === 0 ? 'bugün' : kalan + '\u00a0gün\u00a0var') + ')' : '') : 'kurum henüz açıklamadı';
    }
    function tanim(satirlar) { return el('dl', { class: 'vl-tanim' }, satirlar.map(function (s) { return el('div', el('dt', s[0]), el('dd', s[1])); })); }
    function ortakSatirlar(t) {
      var satirlar = [['Başvuru', aralik(t.basvuru) || 'kurum henüz açıklamadı']];
      if (aralik(t.gecBasvuru)) satirlar.push(['Geç başvuru', aralik(t.gecBasvuru)]);
      if (t.sonuc) satirlar.push(['Sonuç', T.trTarih(t.sonuc, { yil: true })]);
      return satirlar;
    }
    /* Başvuru, geç başvuru ve sonuç tarihi aynı olan oturumlar (ör. YKS'nin üç oturumu) tek blokta gösterilir. */
    function gruplar(L) {
      var G = [];
      L.forEach(function (t) {
        var a = JSON.stringify([t.basvuru || null, t.gecBasvuru || null, t.sonuc || null]), son = G[G.length - 1];
        if (son && son.anahtar === a && t.basvuru) son.ogeler.push(t); else G.push({ anahtar: a, ogeler: [t] });
      });
      return G;
    }
    function oge(g) {
      var t = g.ogeler[0];
      if (g.ogeler.length === 1) {
        return el('div', { class: 'vl-sinav' }, el('h3', t.ad || prog.kisaAd || 'Sınav'), tanim([['Sınav günü', gunYaz(t)]].concat(ortakSatirlar(t))));
      }
      return el('div', { class: 'vl-sinav' }, el('h3', 'Sınav günleri'),
        tanim(g.ogeler.map(function (x) { return [x.ad || prog.kisaAd || 'Sınav', gunYaz(x)]; })),
        el('h3', 'Başvuru ve sonuç (bütün oturumlar için ortak)'), tanim(ortakSatirlar(t)));
    }
    var G = gruplar(liste);
    if (!liste.length) kart.appendChild(el('p', { class: 'ikincil' }, 'Önümüzdeki dönem için kayıtlı tarih yok; kurum henüz açıklamadı.'));
    else {
      kart.appendChild(el('div', { class: 'vl-sinavlar' }, G.slice(0, 3).map(oge)));
      if (G.length > 3) kart.appendChild(ui.akordeon('Sonraki tarihler', el('div', { class: 'vl-sinavlar' }, G.slice(3).map(oge))));
    }
    var olayVar = sinavOlaylari(prog).length > 0;
    var kaynak = liste.map(function (t) { return t.kaynak; }).filter(function (k) { return typeof k === 'string' && /^https:\/\//.test(k); })[0];
    kart.appendChild(el('div', { class: 'dugmeler' },
      olayVar ? ui.dugme('Takvime ekle', { tur: 'ikinci', simge: 'takvim', etiket: 'Sınav tarihlerini takvime ekle', tikla: function () {
        var ics = icsSinav(prog);
        if (!ics) return;
        ui.dosyaIndir('kahyon-sinav-takvimi-' + String(prog.kod).replace(/[^a-z0-9-]/gi, '') + '.ics', ics, 'text/calendar');
        ui.bildir('Takvim dosyası indirildi. Dosyayı açıp takviminize ekleyin.');
      } }) : null,
      kaynak ? el('a', { class: 'dugme sade', href: kaynak, target: '_blank', rel: 'noopener noreferrer' }, 'Resmî takvimi aç') : null));
    kart.appendChild(el('p', { class: 'ikincil' }, 'Tarihler kurumun yayımladığı takvimden alınmıştır; değişirse kurumun duyurusu geçerlidir. Başvuruyu çocuğunuzla birlikte, resmî sayfadan yaparsınız.'));
    return kart;
  }

  function ornekSerit() {
    return el('div', { class: 'vl-ornek', role: 'status' },
      el('p', el('b', 'Örnek · '), 'Uydurma bilgiler; yazdığınız kaydedilmez.'),
      el('a', { class: 'dugme ana kucuk', href: '#/' }, 'Örnekten çık'));
  }
  function cocukGorunumu() {
    var L0 = gorunen(), c = secili(), kok = el('div', { class: 'yigin genis' }), sol = el('div', { class: 'bugun-kol' }), sag = el('div', { class: 'bugun-kol' });
    var ust = el('div', { class: 'vl-cocuklar' });
    if (L0.length > 1) {
      ust.appendChild(ui.alan('Hangi çocuğunuz?', ui.cipSecim({ etiket: 'Çocuk seçimi', secili: c.kimlik,
        secenekler: L0.map(function (x) { return { deger: x.kimlik, ad: cocukAd(x) }; }),
        degisti: function (v) { if (!v) return; gosterilen = null; oneriSonuc = null; ayarKoy('secili', v).then(function () { ciz(); }); } })));
    } else {
      ust.appendChild(el('h2', { class: 'vl-cocuk-ad' }, el('span', cocukAd(c)), programAd(c.program) ? ui.rozet(programAd(c.program)) : null));
    }
    if (!ornek) ust.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Çocuk ekle', { tur: 'sade', simge: 'arti', tikla: function () { cocukFormu(null); } })));
    kok.appendChild(ust);
    /* Sıra (24.12): son özet › bu hafta sorabileceğiniz › bu haftaki adımım › özet ekle › önceki haftalar; gerisi tek “Ayrıntılar” başlığı altında (kapalı başlar). Bilgisayarda iki sütun.
       Sınav tarihleri ve Pazar hatırlatması “Takvim”de, yedek ve kilit “Ayarlar”da, gizlilik “Kim neyi görüyor?”dadır; burada yinelenmez. */
    kok.appendChild(el('div', { class: 'bugun vl-cocuk' }, sol, sag));
    var L = ozetleri(c), ikincil;
    if (!L.length) {
      // Özet, çocuğun masası yoksa hiç gelmez: davet ilk kartta durur (kapalı “Ayrıntılar”ın içinde aranmaz).
      var dv = ornek ? null : davetKutu('ikinci');
      sol.appendChild(el('section', { class: 'kart vurgu vl-son', 'aria-label': 'Son özet' }, ui.baslik('belge', 'Son özet'),
        el('p', 'Henüz özet yok. Çocuğunuz masasından “Paylaş › Velime”ye dokununca özeti burada görünür. Paylaşmak çocuğunuzun kararıdır.'),
        dv ? el('p', { class: 'ikincil' }, cocukAd(c) + ' Masadayım’ı kullanmıyorsa adresini iletebilirsiniz; hesap ve e-posta gerekmez.') : null,
        dv ? el('div', { class: 'dugmeler' }, dv.dugme, el('a', { class: 'dugme sade', href: '../nasil/#veli' }, 'Nasıl eklenir?'), bekliyorMu(c) ? ui.dugme('Kartı düzenle', { tur: 'sade', simge: 'kalem', tikla: function () { cocukFormu(c); } }) : null) : null,
        dv ? dv.kutu : null));
    } else {
      sol.appendChild(sonOzetKart(L[L.length - 1]));
      sag.appendChild(soruKart(L[L.length - 1]));
      ikincil = function () {
        var son = L[L.length - 1], o = son, i, sl = el('div', { class: 'yigin genis' }), sg = el('div', { class: 'yigin genis' });
        for (i = 0; i < L.length; i++) if (L[i].ut === gosterilen) o = L[i];
        oncekiler(c).forEach(function (x, n) { if ('onceki:' + n === gosterilen) o = x; });
        // Sıra (telefonda tek sütun): iki hafta yan yana › özet kartları › gidiş › konuşurken › okuma rehberi › öneri.
        parca(function () { sl.appendChild(yanYanaKart(L, o)); });
        parca(function () { sl.appendChild(ozetBolumu(c, L, o)); });
        parca(function () { if (L.length > 1) sg.appendChild(gidisKart(L)); sg.appendChild(sohbetKart(son, kacGunOnce(son) >= 7, true)); });
        parca(function () { sg.appendChild(rehberKart()); sg.appendChild(oneriKart(c)); });
        return [el('div', { class: 'izgara iki vl-ana' }, sl, sg)];
      };
    }
    var ak = adimKart(); if (ak) sag.appendChild(ak);
    if (!ornek) sol.appendChild(ozetEkleKart());
    if (L.length > 1) kok.appendChild(oncekiHaftalar(L));
    if (ikincil) kok.appendChild(daha(ikincil));
    if (!ornek) kok.appendChild(el('div', { class: 'dugmeler vl-kaldir' }, ui.dugme('Bu çocuğu kaldır', { tur: 'sade', simge: 'arsiv', etiket: cocukAd(c) + ' kartını listeden kaldır; kayıt silinmez', tikla: function () { arsivle(c); } })));
    return kok;
  }
  /* “Bu hafta sorabileceğiniz”: tek satır; “Başka soru” aynı havuzdan (sohbetSorulari) sıradakini gösterir. Bütün liste Ayrıntılar'daki “Çocuğunuzla konuşurken” kartındadır. */
  function soruKart(son) {
    var o = kacGunOnce(son) >= 7 ? { v: 1, tip: 'ozet', hb: T.haftaBasi(), ut: new Date().toISOString() } : son, S = sohbetSorulari(o);
    var soz = el('p', { class: 'vl-soru', role: 'status' }, '“' + S[soruSira % S.length] + '”');
    return el('section', { class: 'kart vl-soru-kart', 'aria-label': 'Bu hafta sorabileceğiniz' }, ui.baslik('konus', 'Bu hafta sorabileceğiniz'), soz,
      el('div', { class: 'dugmeler' }, ui.dugme('Başka soru', { tur: 'sade', simge: 'tekrar', tikla: function () { soruSira++; soz.textContent = '“' + S[soruSira % S.length] + '”'; } })));
  }
  /* Önceki haftalar: kapalı liste. Haftaya dokununca “Ayrıntılar” o haftayla açılır. */
  function oncekiHaftalar(L) {
    var d = ui.akordeon('Önceki haftalar', el('div', { class: 'liste' }, L.slice(0, -1).reverse().slice(0, 26).map(function (o) {
      return el('button', { type: 'button', class: 'satir', onclick: function () { gosterilen = o.ut; acik.daha = true; odakIste = '[data-vl-hafta]'; odakKaydir = true; ciz(); } },
        el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, OC.haftaAd(o.hb) + ' haftası'), el('span', { class: 'satir-alt' }, durumSatiri(o))), ui.simge('oksag', { boyut: 20 }));
    })));
    d.classList.add('vl-onceki');
    return d;
  }
  /* Listeden kaldırma: kart ve özetleri silinmez, arşive iner (veli_ek `arsiv`); Ayarlar › Çocuk kartları'ndan geri alınır. Kalıcı silme yalnız Ayarlar'dadır. */
  function arsivle(c) {
    ui.onayla({ siz: true, baslik: cocukAd(c) + ' listeden kaldırılsın mı?', metin: 'Kart ve özetleri silinmez; arşivde durur. Ayarlar’daki “Çocuk kartları”ndan geri alabilirsiniz.', evet: 'Listeden kaldır', hayir: 'Vazgeç' }).then(function (evet) {
      if (!evet) return;
      ekDegistir(function (e) { if (!Array.isArray(e.arsiv)) e.arsiv = []; if (!e.arsiv.some(function (x) { return x && x.id === c.kimlik; })) e.arsiv.push({ id: c.kimlik, g: T.bugun() }); }).then(function (t) {
        if (t === false) { ui.bildir('Kaldırılamadı; kayıt değişmedi.', { tur: 'uyari' }); return; }
        gosterilen = null; oneriSonuc = null; basaCiz();
        ui.bildir(cocukAd(c) + ' listeden kaldırıldı; kayıtları arşivde.', { geriAl: geri(function () { arsivCikar(c.kimlik).then(function () { ciz(); }); }) });
      });
    });
  }
  /* Yedek ve ekran kilidi Ayarlar'da durur; “Ayrıntılar”da yalnız yolu gösterilir. */
  function ayarYoluKart() {
    return el('section', { class: 'kart sakin' }, ui.baslik('indir', 'Yedek ve ekran kilidi'),
      el('p', { class: 'ikincil' }, nerede(CM.ROL_ESITLE === false ? 'Kayıtlar yalnız bu cihazda durur. Yedek almak ve ekran kilidi koymak için Ayarlar’ı açın.' : 'Kayıtlar yalnız bu cihazda durur. Başka cihazınızı bağlamak, yedek almak ve ekran kilidi koymak için Ayarlar’ı açın.', 'Cihazlarınız bağlı. Yedek almak ve ekran kilidi koymak için Ayarlar’ı açın.')),
      el('div', { class: 'dugmeler' }, ui.dugme('Yedek dosyası indir', { tur: 'ikinci', simge: 'indir', tikla: yedekIndir }), el('a', { class: 'dugme sade', href: '#/ayarlar' }, 'Ayarlar’ı aç')));
  }

  /* ---------- ayarlar ---------- */
  function cocukKaldir(c) {
    ui.onayla({ siz: true, baslik: cocukAd(c) + ' kartı silinsin mi?', metin: (ozetleri(c).length ? nerede('Bu cihazda saklanan ', 'Saklanan ') + ozetleri(c).length + ' haftalık özet silinir.' : 'Kart silinir.') + nerede('', ' Bağlı cihazlarınızdan da silinir.') + ' Çocuğunuzun kendi kayıtlarına dokunulmaz.', evet: 'Sil', hayir: 'Vazgeç', tehlike: true }).then(function (evet) {
      if (!evet) return;
      var sira = cocuklar().indexOf(c);
      degistir('veli_ogrenciler', function (L) { var i = L.indexOf(c); if (i >= 0) L.splice(i, 1); }).then(function () {
        ciz();
        ui.bildir(cocukAd(c) + ' kartı silindi.', { geriAl: geri(function () {
          degistir('veli_ogrenciler', function (L) { L.splice(Math.max(0, Math.min(sira, L.length)), 0, c); }).then(ciz);
        }) });
      });
    });
  }
  function adDuzenle(c) {
    var g = ui.girdi({ deger: c.etiket || '', en: 30, yer: c.takmaAd || 'Listede görünecek ad' });
    ui.pencere({ baslik: 'Listenizdeki ad', icerik: [ui.alan('Listede görünecek ad', g, { ipucu: 'Yalnız siz görürsünüz; boş bırakırsanız çocuğunuzun yazdığı takma ad kullanılır.' })],
      eylemler: [{ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
        var v = g.value.replace(/\s+/g, ' ').trim().slice(0, 30);
        return degistir('veli_ogrenciler', function (L) { L.forEach(function (x) { if (x && x.kimlik === c.kimlik) x.etiket = v; }); }).then(function () { ciz(); });
      } }] });
  }
  /* Yalnız bu sayfada duran kayıt varsa yenilemeden önce sorar (kayitkoru.js). */
  function sayfaYenile() { if (CM.kayitKoru && CM.kayitKoru.yenile) CM.kayitKoru.yenile(); else window.location.reload(); }
  /* Yedek dosyasının adı ve metni. Yalnız veli kayıtları: aynı tarayıcıyı kullanan öğrencinin notları ve kayıtları velinin dosyasına girmez. */
  function yedekMetni(sessiz) {
    /* Kayıtlar açılamadıysa bellekte yalnız bu sayfada yazılanlar vardır: yazılan varsa o indirilir (yenilenince giderdi), yoksa yedek alınmaz. Soran pencere (sessiz) eksik dosyayı yedek saymaz. */
    var KK = CM.kayitKoru, eksik = !V.kalici && V.oncedenVar, yalniz = eksik && !sessiz && !!(KK && KK.yalnizSayfada && KK.yalnizSayfada('veli'));
    if (eksik && !yalniz) { if (!sessiz) ui.bildir('Kayıtlarınız şu an açılamadı; alacağınız yedek eksik olurdu. Sayfayı yenileyip yeniden deneyin.', { tur: 'uyari', sure: 0, eylem: { ad: 'Yenile', tikla: sayfaYenile } }); return null; }
    var y = V.disaAktar(), veri = {};
    ['veli_ogrenciler', 'veli_ayar', 'veli_ek'].forEach(function (ad) { if (y.veri && y.veri[ad] !== undefined) veri[ad] = y.veri[ad]; });
    y.veri = veri; y.kapsam = 'veli';
    return { ad: (yalniz ? 'kahyon-veli-yalniz-bu-sayfa-' : 'kahyon-veli-yedek-') + T.bugun() + '.json', metin: JSON.stringify(y), yalniz: yalniz };
  }
  /* Ortak cihazda yedek (P13): cihaz destekliyorsa dosya paylaşma penceresiyle verilir (kişi kendi e-postasını, bulut klasörünü ya da belleğini seçer;
     ortak cihazın İndirilenler klasörüne düşmez), desteklemiyorsa iner. Promise<'paylasildi'|'indirildi'|'vazgecildi'|'alinamadi'>
     alinamadi: kayıtlar açılamadı; nedenini soran pencere kendi içinde yazar (arkadaki şerit okunamazdı). */
  function yedekVer() {
    var d = yedekMetni(true), OR = CM.ortakRol, soz;
    if (!d) return Promise.resolve('alinamadi');
    if (OR && OR.dosyaVer) soz = OR.dosyaVer(d.ad, d.metin, 'application/json');
    else { ui.dosyaIndir(d.ad, d.metin, 'application/json'); soz = Promise.resolve('indirildi'); }
    return soz.then(function (s) { if (s !== 'vazgecildi') { V.ic('veliSonYedek', T.bugun()); if (CM.kayitKoru && CM.kayitKoru.yedeklendi) CM.kayitKoru.yedeklendi(); } return s; });
  }
  function yedekIndir() {
    var d = yedekMetni();
    if (!d) return;
    var KK = CM.kayitKoru;
    ui.dosyaIndir(d.ad, d.metin, 'application/json');
    if (d.yalniz) {
      KK.yedeklendi();
      ui.bildir('Bu sayfada yazdıklarınız indirildi; eski kayıtlarınız bu dosyada yok. Sayfayı yenileyin; kayıtlarınız açılınca bu dosyayı “Yedekten geri yükle” ile ekleyin.', { tur: 'uyari', sure: 0, eylem: { ad: 'Yenile', tikla: sayfaYenile } });
      return;
    }
    V.ic('veliSonYedek', T.bugun());
    if (KK && KK.yedeklendi) KK.yedeklendi();
    ui.bildir('Yedek dosyası indirildi. İçinde çocuk özetleri var; güvenli bir yerde saklayın.');
    if (masa.aktif() === 'ayarlar' || masa.aktif() === 'bugun') ciz();
  }
  /* Yedekten yalnız veli kayıtları alınır ve var olanlarla birleştirilir (aynı cihazı kullanan öğrencinin kayıtlarına dokunulmaz). */
  /* Kayıt güvencesi: iPhone uyarısı (kayitkoru.js) ve 30 günde bir sakin yedek hatırlatması. İlk özet kaydedilmeden ikisi de çıkmaz. */
  function veliKayitVar() { return cocuklar().some(function (c) { return ozetleri(c).length > 0; }) || (!ornek && kendiKayit()); }
  function veliKayitKartlari() {
    if (ornek || !veliKayitVar()) return null;
    var bugun = T.bugun(), kutu = el('div', { class: 'yigin' });
    var ios = CM.kayitKoru ? CM.kayitKoru.kart({ rol: 'veli', siz: true, gercek: veliKayitVar, yedekAl: yedekIndir }) : null;
    if (ios) kutu.appendChild(ios);
    var ilk = V.ic('veliIlkOzet'); if (typeof ilk !== 'string' || !T.gecerli(ilk)) { ilk = bugun; V.ic('veliIlkOzet', bugun); }
    var son = V.ic('veliSonYedek'), taban = typeof son === 'string' && T.gecerli(son) ? son : ilk, ertele = V.ic('veliYedekErtele');
    if (T.gunFark(bugun, taban) >= 30 && !(typeof ertele === 'string' && ertele > bugun)) {
      kutu.appendChild(el('section', { class: 'kart sakin b-yedek', 'aria-label': 'Yedek hatırlatması' }, ui.baslik('indir', nerede('Kayıtlarınız yalnız bu cihazda. Yedek alın.', 'Ara sıra yedek de alın.')),
        el('p', typeof son === 'string' && T.gecerli(son) ? 'Son yedeğiniz ' + T.trTarih(son, { yil: true }) + ' tarihli.' : 'Henüz yedek almadınız.'),
        el('div', { class: 'dugmeler' }, ui.dugme('Yedek al', { tur: 'ana', simge: 'indir', tikla: function () { yedekIndir(); ciz(); } }),
          ui.dugme('Kapat', { tur: 'sade', etiket: 'Yedek hatırlatmasını kapat; 30 gün sonra yeniden hatırlatılır', tikla: function () { V.ic('veliYedekErtele', T.ekle(bugun, 30)); ciz(); } }))));
    }
    return kutu.firstChild ? kutu : null;
  }
  /* Yedekteki veli ayarları: cihazda boş olan tamamlanır, gönderilmiş öneriler birleştirilir; cihazdaki seçim değişmez. */
  function ayarBirlestir(a, ga, hitap) {
    if (hitap && !a.hitap) a.hitap = hitap;
    if (typeof ga.hatirlatmaSaat === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(ga.hatirlatmaSaat) && !a.hatirlatmaSaat) a.hatirlatmaSaat = ga.hatirlatmaSaat;
    if ((ga.tema === 'acik' || ga.tema === 'koyu') && !a.tema) a.tema = ga.tema;
    if (CM.renk && CM.renk.gecerli(ga.renk) && !a.renk) a.renk = ga.renk;
    var yeni = (Array.isArray(ga.oneriler) ? ga.oneriler : []).slice(-30).filter(function (x) { return x && typeof x.kimlik === 'string' && D_KIMLIK.test(x.kimlik) && T.gecerli(x.tarih) && typeof x.zaman === 'string' && !isNaN(Date.parse(x.zaman)); });
    if (!yeni.length) return;
    var L = Array.isArray(a.oneriler) ? a.oneriler : [];
    yeni.forEach(function (x) { if (!L.some(function (y) { return y && y.kimlik === x.kimlik && y.tarih === x.tarih && y.zaman === x.zaman; })) L.push({ kimlik: x.kimlik, tarih: x.tarih, zaman: x.zaman.slice(0, 30) }); });
    L.sort(function (x, y) { return String(x.zaman) < String(y.zaman) ? -1 : 1; });
    a.oneriler = L.slice(-30);
  }
  /* Yedekteki kişisel bölümler (Kendim için, Defterim, tarihler, haftalık bakış, evin düzeni). Temizlik ve birleştirme her modülün kendisindedir: id ile birleşir, cihazdaki ezilmez. */
  function kendiOzet(gek) {
    if (!gek || typeof gek !== 'object') return '';
    var a = K && K.temiz ? K.temiz(gek.kendim) : null, b = EV ? EV.temiz(gek) : null, c = N && N.temiz ? N.temiz(gek) : null;
    return a || b || c ? 'kendi kayıtlarınız (yollar, defter, evin düzeni)' : '';
  }
  function kendiBirlestir(gek, oncekiKart) {
    var r = { tamam: true, sozler: [] };
    if (!gek || typeof gek !== 'object') return Promise.resolve(r);
    function al(x) { if (x && x.tamam === false) r.tamam = false; return x && x.tamam !== false ? x : {}; }
    return Promise.resolve(K && K.birlestir && gek.kendim ? K.birlestir(gek.kendim) : null).then(function (x) {
      x = al(x);
      if (x.yol) r.sozler.push(x.yol + ' yol'); if (x.kayit) r.sozler.push(x.kayit + ' günün kaydı'); if (x.satir) r.sozler.push(x.satir + ' defter satırı'); if (x.not) r.sozler.push(x.not + '\u00a0not'); if (x.okuma) r.sozler.push(x.okuma + ' saklanan okuma');
      if (x.sigmayan) r.tamam = false;
      return N && N.birlestir ? N.birlestir(gek) : null;
    }).then(function (x) {
      x = al(x); if (x.tarih) r.sozler.push(x.tarih + ' tarih'); if (x.hafta) r.sozler.push(x.hafta + ' haftalık bakış'); if (x.sigmayan) r.tamam = false;
      return EV ? EV.birlestir(gek) : null;
    }).then(function (x) {
      x = al(x); if (x.satir || x.hafta) r.sozler.push('evin düzeni');
      // Arşiv işareti yalnız yedekle YENİ gelen kart için alınır: cihazda görünen kart gizlenmez.
      var A = (Array.isArray(gek.arsiv) ? gek.arsiv.slice(0, 50) : []).filter(function (y) { return y && typeof y.id === 'string' && D_KIMLIK.test(y.id) && !oncekiKart.some(function (c) { return c && c.kimlik === y.id; }) && cocuklar().some(function (c) { return c.kimlik === y.id; }); });
      return A.length ? ekDegistir(function (e) { if (!Array.isArray(e.arsiv)) e.arsiv = []; A.forEach(function (y) { if (!e.arsiv.some(function (z) { return z && z.id === y.id; })) e.arsiv.push({ id: y.id, g: T.gecerli(y.g) ? y.g : T.bugun() }); }); }) : null;
    }).then(function () { return r; }, function () { r.tamam = false; return r; });
  }
  function yedekYukle() {
    ui.dosyaSec({ kabul: '.json,.txt,application/json,text/plain' }).then(function (d) {   // .txt: paylaşma penceresi .json'u kabul etmeyen tarayıcıda yedek bu adla verilir (ortakrol.js dosyaVer)
      if (!d) return;
      var n, gelenler, eklenen = 0, kart = 0, hitap = '', yerYok = false, adimHata = false;
      if (typeof d.metin !== 'string' || d.metin.length > 20000000) { ui.bildir('Bu dosya çok büyük; bir veli yedeği olmayabilir.', { tur: 'uyari', sure: 0 }); return; }
      try { n = JSON.parse(d.metin); } catch (e) { n = null; }
      if (n && n.veri && typeof n.veri === 'object' && !n.veri.veli_ogrenciler && !n.veri.veli_ek) {   // başka rolün yedeği: anlaşılır söylenir, hiçbir şey alınmaz
        if (Array.isArray(n.veri.ogr_siniflar)) { ui.bildir('Bu bir öğretmen yedeği. Öğretmen masasından yüklenir; veli masasına yüklenmez.', { tur: 'uyari', sure: 0 }); return; }
        if (n.veri.notlar || n.veri.gunler || n.veri.testler || n.veri.konular || n.veri.profil) { ui.bildir('Bu bir öğrenci masası yedeği. Öğrenci masasındaki Ayarlar’dan yüklenir; veli masasına yüklenmez.', { tur: 'uyari', sure: 0 }); return; }
      }
      try { if (!n) throw new Error('x'); V.dogrula(n); } catch (e) { ui.bildir((e && e.message && /yedek/i.test(e.message)) ? e.message : 'Bu dosya okunamadı; Masadayım yedeği olmayabilir.', { tur: 'uyari', sure: 0 }); return; }
      if (!n.veri || typeof n.veri !== 'object') { ui.bildir('Bu dosyada yedek verisi yok.', { tur: 'uyari', sure: 0 }); return; }
      gelenler = Array.isArray(n.veri.veli_ogrenciler) ? n.veri.veli_ogrenciler.slice(0, 50) : [];
      var ga = n.veri.veli_ayar && typeof n.veri.veli_ayar === 'object' && !Array.isArray(n.veri.veli_ayar) ? n.veri.veli_ayar : {};
      if (typeof ga.hitap === 'string') hitap = kirp(ga.hitap, 30);
      var gecerliKart = gelenler.filter(function (c) { return c && typeof c.kimlik === 'string' && D_KIMLIK.test(c.kimlik) && (Array.isArray(c.ozetler) || c.bekliyor === true); }).length;
      // Velinin kendi adımları (veli_ek): çocuk kartı olmayan yedekte de bulunabilir. Ortak cihaz sorusu cihaza özgüdür; yedekten geri konmaz.
      var gek = n.veri.veli_ek && typeof n.veri.veli_ek === 'object' && !Array.isArray(n.veri.veli_ek) ? n.veri.veli_ek[EK_KISI] : null;
      var gelenAdim = (gek && typeof gek === 'object' && Array.isArray(gek.adimlar) ? gek.adimlar.slice(-520) : []).map(adimTemiz).filter(Boolean), adimEk = 0;
      var kendiSoz = kendiOzet(gek), kendiEk = [];      // Kendim için, Defterim, tarihler, evin düzeni: her modül kendi alanını temizler ve id ile birleştirir
      if (!gecerliKart && !gelenAdim.length && !kendiSoz) {
        ui.bildir(Array.isArray(n.veri.ogr_siniflar) ? 'Bu bir öğretmen yedeği. Öğretmen masasından yüklenir; veli masasına yüklenmez.'
          : (n.veri.notlar || n.veri.gunler || n.veri.testler || n.veri.konular) ? 'Bu bir öğrenci masası yedeği. Öğrenci masasındaki Ayarlar’dan yüklenir; veli masasına yüklenmez.'
          : 'Bu yedekte veli kaydı (çocuk kartı) yok.', { tur: 'uyari', sure: 0 });
        return;
      }
      var tarihYazi = typeof n.tarih === 'string' && T.gecerli(T.yerelGun(n.tarih)) ? ' (' + T.trTarih(T.yerelGun(n.tarih), { yil: true }) + ' tarihli)' : '';
      return ui.onayla({ siz: true, baslik: 'Yedek geri yüklensin mi?', evet: 'Geri yükle', hayir: 'Vazgeç',
        metin: 'Yedekte ' + [gecerliKart ? gecerliKart + ' çocuk kartı' : '', gelenAdim.length ? gelenAdim.length + ' haftanın adımı' : '', kendiSoz].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' ve $1') + ' var' + tarihYazi + '. Bu cihazdaki kayıtlarla birleştirilir; hiçbiri silinmez.' }).then(function (evet) {
      if (!evet) return null;
      var gelenKart = null, oncekiKart = JSON.parse(JSON.stringify(V.al('veli_ogrenciler', []) || [])), oncekiAyar = JSON.parse(JSON.stringify(V.al('veli_ayar', {}) || {}));
      var oncekiEk = V.al('veli_ek', undefined); if (oncekiEk !== undefined) oncekiEk = JSON.parse(JSON.stringify(oncekiEk));
      return V.degistir('veli_ogrenciler', function (L) {
        gelenler.forEach(function (c) {
          if (!c || !Array.isArray(c.ozetler) || typeof c.kimlik !== 'string' || !D_KIMLIK.test(c.kimlik)) return;
          var yerelVardi = !!kartBul(L, c.kimlik);
          var eski = (Array.isArray(c.eski) ? c.eski : []).filter(function (k) { return typeof k === 'string' && D_KIMLIK.test(k); }).slice(-10);
          if (eski.length) {   // kimliği yenilenmiş kart: eski kimlikli özetler de aynı karta dönsün
            var kartim = kartBul(L, c.kimlik);
            if (!kartim) { kartim = { kimlik: c.kimlik, takmaAd: '', program: null, etiket: '', ozetler: [], not: '' }; L.push(kartim); }
            if (!Array.isArray(kartim.eski)) kartim.eski = [];
            eski.forEach(function (k) { if (kartim.eski.indexOf(k) < 0 && !kartBul(L, k)) kartim.eski.push(k); });
          }
          c.ozetler.forEach(function (ham) {
            var o;
            try { o = P.dogrula(ham); } catch (e) { return; }
            if (o.tip !== 'ozet' || (o.k !== c.kimlik && eski.indexOf(o.k) < 0)) return;
            var r = ozetIsle(L, o, undefined, true);
            if (r === 'yeni' || r === 'guncel' || (r === 'eski' && ozetIsle.onceki)) eklenen++;
          });
          (Array.isArray(c.onceki) ? c.onceki : []).forEach(function (ham) {      // aynı haftanın önceki hâlleri
            var o, x = kartBul(L, c.kimlik);
            try { o = P.dogrula(ham); } catch (e) { return; }
            if (x && o.tip === 'ozet' && (o.k === c.kimlik || eski.indexOf(o.k) >= 0) && oncekiKoy(x, o)) eklenen++;
          });
          /* Yalnız bu çağrıda geçici açılmış boş kart atılır; bu cihazda zaten var olan kart (notlu, adı değişmiş, bekleyen, özetsiz bile) ASLA silinmez. */
          if (!yerelVardi) for (var bi = L.length - 1; bi >= 0; bi--) if (L[bi] && L[bi].kimlik === c.kimlik && L[bi].bekliyor !== true && !(L[bi].ozetler || []).length) L.splice(bi, 1);
          // Özet bekleyen kart ya da özetleri okunamayan adlı kart: kart kaybolmaz, adı ve sınavıyla özet bekler hâlde gelir.
          if (kirp(c.etiket, 30) && !kartBul(L, c.kimlik)) {
            L.push({ kimlik: c.kimlik, takmaAd: '', program: typeof c.program === 'string' && D_KIMLIK.test(c.program) ? c.program : null, etiket: kirp(c.etiket, 30), ozetler: [], not: '', bekliyor: true });
            kart++;
          }
          L.forEach(function (x) {   // cihazdaki kartta boş olan alan yedekten tamamlanır; dolu alana dokunulmaz
            if (!x || x.kimlik !== c.kimlik) return;
            if (typeof c.etiket === 'string' && c.etiket && !x.etiket) x.etiket = kirp(c.etiket, 30);
            if (typeof c.program === 'string' && D_KIMLIK.test(c.program) && !x.program) x.program = c.program;
            if (typeof c.not === 'string' && c.not && !x.not) x.not = c.not.slice(0, 4000);
          });
        });
        gelenKart = JSON.parse(JSON.stringify(L));      // yedeğin getirdiği tam bu hâl; sonradan öbür sekmeden gelen kayıt geri alınırken çıkmasın
      }, []).then(function (yazildi) {
        if (yazildi === false && V.kalici) return V.farkiKoy('veli_ogrenciler', gelenKart, oncekiKart.length ? oncekiKart : undefined).then(function () { yerYok = true; });
        swKur();
        return V.degistir('veli_ayar', function (a) { ayarBirlestir(a, ga, hitap); }, {}).then(temaUygula).then(function () { return adimBirlestir(gelenAdim); }).then(function (k) { if (k < 0) { adimHata = true; k = 0; } adimEk = k; return kendiBirlestir(gek, oncekiKart); }).then(function (r) { if (!r.tamam) adimHata = true; kendiEk = r.sozler; });
      }).then(function () {
        ciz();
        if (yerYok) { ui.bildir('Yedek kaydedilemedi: cihazda yer kalmadı. Kayıtlarınız değişmedi; yedek dosyanızı silmeyin.', { tur: 'uyari', sure: 0 }); return; }
        // Adımlar yazılamadıysa “eklendi” denmez: veli eklendi sanıp yedek dosyasını silmesin.
        if (!eklenen && !kart && !adimEk && !kendiEk.length) { if (adimHata) ui.bildir('Yedekteki kendi kayıtlarınız saklanamadı; yedek dosyanızı silmeyin.', { tur: 'uyari', sure: 0 }); else ui.bildir('Yedekte bu cihazda olmayan veli kaydı bulunamadı.'); return; }
        var sonraKart = gelenKart, sonraAyar = JSON.parse(JSON.stringify(V.al('veli_ayar', {}) || {}));
        var sonraEk = V.al('veli_ek', undefined); if (sonraEk !== undefined) sonraEk = JSON.parse(JSON.stringify(sonraEk));
        ui.bildir('Yedekten ' + [eklenen ? eklenen + ' haftalık özet' : '', kart ? kart + ' çocuk kartı' : '', adimEk ? adimEk + ' haftanın adımı' : ''].concat(kendiEk).filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' ve $1') + ' eklendi.' + (adimHata ? ' Kendi kayıtlarınızın bir bölümü saklanamadı; yedek dosyanızı silmeyin.' : ''), { sure: 0, tur: adimHata ? 'uyari' : undefined, geriAl: geri(function () {
          V.degistir('veli_ogrenciler', function (L) { return V.farkiCikar(L, sonraKart, oncekiKart); }, []).then(function () { return V.degistir('veli_ayar', function (a) { return V.farkiCikar(a, sonraAyar, oncekiAyar); }, {}); }).then(function () {
            var simdiEk = V.al('veli_ek', undefined);   // yedeğin eklediği adımlar çıkar; sonradan seçilen ya da işaretlenen adım durur
            return (adimEk || kendiEk.length) && simdiEk !== undefined ? V.koy('veli_ek', V.farkiCikar(simdiEk, sonraEk, oncekiEk)) : null;
          }).then(function () { temaUygula(); ciz(); ui.bildir('Yedekten gelenler çıkarıldı; sonradan yaptıklarınız duruyor.'); });
        }) });
      });
      });
    }, function (e) { ui.bildir(e && /büyük/i.test(e.message || '') ? 'Bu dosya çok büyük (en çok 20 MB); bir veli yedeği olamaz.' : 'Dosya okunamadı. Yedek dosyasını yeniden seçin.', { tur: 'uyari' }); });
  }
  function tumunuSil() { ['veliSonYedek', 'veliIlkOzet', 'veliYedekErtele'].forEach(function (k) { V.ic(k, null); }); if (K && K.sifirla) K.sifirla();   // eski yedek tarihi yeni kayıtları yedekli göstermesin
    return Promise.all([V.koy('veli_ogrenciler', undefined), V.koy('veli_ayar', undefined), V.koy('veli_ek', undefined)]); }
  function hepsiniSil() {
    ui.onayla({ siz: true, baslik: 'Bütün veli kayıtları silinsin mi?', metin: 'Bu cihazdaki bütün çocuk kartları, kayıtlı özetler, hazırladığınız öneriler, kendi yollarınız ve adımlarınız, defteriniz, evin düzeni ve veli ayarları silinir.' + nerede('', ' Öbür cihazlarınızdaki kayıtlar durur; bu cihazın bağı kesilir.') + ' Bu işlem geri alınamaz; önce yedek indirebilirsiniz.', evet: 'Hepsini sil', hayir: 'Vazgeç', tehlike: true, yazarak: 'SİL' }).then(function (evet) {
      if (!evet) return;
      /* Cihaz bağlıysa ÖNCE bağ kesilir: bu cihazdaki silme öbür cihazların kayıtlarını silmez. Bağ kesilemediyse hiçbir şey silinmez. */
      V.rolBagKes('veli').then(function (t) {
        if (!t) { ui.bildir('Şu an silinemedi: bu cihazın bağı kesilemedi. İnternetiniz açıkken yeniden deneyin.', { tur: 'uyari' }); return; }
        gelen = null; gelenHata = null; gosterilen = null; oneriSonuc = null;
        return tumunuSil().then(function () {
          temaUygula(); basaDon(); ui.bildir('Veli kayıtları silindi.');
        });
      });
    });
  }
  function ayarlarGorunumu() {
    var a = ayar(), L = cocuklar();
    var sol = el('div', { class: 'yigin genis' }), sag = el('div', { class: 'yigin genis' });
    var cocukKart = el('section', { class: 'kart' }, ui.baslik('kisi', 'Çocuk kartları'));
    if (!L.length) { cocukKart.appendChild(el('p', 'Henüz çocuk kartı yok.')); cocukKart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Çocuk ekle', { tur: 'ikinci', simge: 'arti', tikla: function () { cocukFormu(null); } }))); }
    else cocukKart.appendChild(el('div', { class: 'liste' }, L.map(function (c) {
      var n = ozetleri(c).length;
      return el('div', { class: 'satir vl-cocuk-satir' },
        el('span', { class: 'satir-simge' }, ui.simge('kisi')),
        el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, cocukAd(c)), el('span', { class: 'satir-alt' }, (n ? n + ' haftalık özet kayıtlı' : 'özet bekleniyor') + (programAd(c.program) ? ' · ' + programAd(c.program) : '') + (c.etiket && c.takmaAd ? ' · takma adı: ' + c.takmaAd : '') + (arsivde(c) ? ' · arşivde' : ''))),
        el('span', { class: 'dugmeler' },
          ui.dugme(bekliyorMu(c) ? 'Düzenle' : 'Adı düzenle', { tur: 'sade', simge: 'kalem', etiket: cocukAd(c) + ' kartını düzenle', tikla: function () { if (bekliyorMu(c)) cocukFormu(c); else adDuzenle(c); } }),
          arsivde(c) ? ui.dugme('Listeye geri al', { tur: 'sade', simge: 'arsiv', etiket: cocukAd(c) + ' kartını listeye geri al', tikla: function () { arsivCikar(c.kimlik).then(function () { ciz(); ui.bildir(cocukAd(c) + ' yeniden listede.'); }); } }) : null,
          ui.dugme('Sil', { tur: 'sade', simge: 'cop', etiket: cocukAd(c) + ' kartını ve özetlerini sil', tikla: function () { cocukKaldir(c); } })));
    })));
    if (L.length) cocukKart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Çocuk ekle', { tur: 'ikinci', simge: 'arti', tikla: function () { cocukFormu(null); } })));
    if (L.length) cocukKart.appendChild(ui.neden(null, nerede('Yalnız bu cihazdaki kartı ve özetleri siler.', 'Kartı ve özetleri bu cihazdan, sonra bağlı öbür cihazlarınızdan siler; “Önceki hâle dön” kopyalarında (en çok üç) kalabilir.') + ' Çocuğunuz daha önce gönderdiği özetlerin silinmesini isterse bu düğmeyi kullanabilirsiniz. Yalnız listeden çıkarmak için “Çocuğum”daki “Bu çocuğu kaldır” yeterlidir; kayıt silinmez.', { ad: '“Sil” ne yapar?' }));
    sol.appendChild(cocukKart);
    var kalici = el('p', { class: 'ikincil', role: 'status' });
    if (CM.kayitKoru) CM.kayitKoru.kaliciYazi(true).then(function (t) { kalici.textContent = t; });
    var hitapGirdi = ui.girdi({ en: 30, deger: a.hitap || '', yer: 'ör. Anne', autocomplete: 'off' });
    sol.appendChild(el('section', { class: 'kart' }, ui.baslik('kalp', 'Hitap'),
      alanSatir('Size nasıl hitap edelim?', hitapGirdi, 'Bugün ekranında “İyi akşamlar, …” diye görünür. Boş bırakabilirsiniz.',
        ui.dugme('Kaydet', { tur: 'ikinci', tikla: function () { ayarKoy('hitap', kirp(hitapGirdi.value, 30)).then(function () { ui.bildir('Kaydedildi.'); }); } }))));
    sol.appendChild(el('section', { class: 'kart' }, ui.baslik('gunes', 'Görünüm'),
      ui.alan('Tema', ui.cipSecim({ etiket: 'Tema', secili: a.tema || V.hizli.al('tema', 'oto'),
        secenekler: [{ deger: 'oto', ad: 'Cihaza uy' }, { deger: 'acik', ad: 'Açık' }, { deger: 'koyu', ad: 'Koyu' }],
        degisti: function (v) { if (v) ayarKoy('tema', v).then(temaUygula); } })),
      EK ? ui.alan('Yazı boyutu', ui.cipSecim({ etiket: 'Yazı boyutu', secili: EK.al(EK_KISI, 'yazi', null) || V.hizli.al('yazi', 'normal'), secenekler: [{ deger: 'normal', ad: 'Normal' }, { deger: 'buyuk', ad: 'Büyük' }],
        degisti: function (v) { if (v) EK.koy(EK_KISI, 'yazi', v).then(temaUygula); } })) : null,
      ui.renkSecim && V.renkAl ? el('div', { class: 'alan' },
        el('span', { class: 'alan-etiket' }, 'Renk'),
        ui.renkSecim({ etiket: 'Renk', secili: a.renk || V.renkAl(), degisti: function (v) { if (v) ayarKoy('renk', v).then(temaUygula); } }),
        el('span', { class: 'alan-ipucu' }, 'Buradaki seçimler yalnız veli masasını değiştirir.')) : null));
    sag.appendChild(el('section', { class: 'kart' }, ui.baslik('indir', 'Yedek'),
      el('p', nerede('Çocuk kartları, özetler ve kendi yazdıklarınız yalnız bu cihazda durur; kaybolmasın diye yedek indirebilirsiniz.', 'Kayıtlarınız cihazlarınızda aynı durur. Yine de ara sıra yedek dosyası indirmenizi öneririz.')),
      el('p', { class: 'ikincil' }, V.ic('veliSonYedek') && T.gecerli(V.ic('veliSonYedek')) ? 'Bu cihazda son yedek: ' + T.trTarih(V.ic('veliSonYedek'), { yil: true }) + '.' : 'Bu cihazda henüz yedek alınmadı.'),
      kalici, CM.kayitKoru && CM.kayitKoru.gecis ? CM.kayitKoru.gecis({ siz: true, yedekAl: yedekIndir }) : null,
      el('div', { class: 'dugmeler' }, ui.dugme('Yedek dosyası indir', { tur: 'ikinci', simge: 'indir', tikla: yedekIndir }), ui.dugme('Yedekten geri yükle', { tur: 'sade', simge: 'yukle', tikla: yedekYukle })),
      ui.neden(null, 'Yedek dosyası yalnız veli kayıtlarını içerir (çocuk kartları, kayıtlı özetler, kendi yollarınız, defteriniz, evin düzeni ve ayarlarınız); şifreli değildir. Geri yüklerken var olanlarla birleştirilir; aynı tarayıcıyı kullanan çocuğunuzun kayıtlarına dokunulmaz.', { ad: 'Yedekte ne var?' })));
    if (CM.rolCihaz) sag.insertBefore(CM.rolCihaz.kart(), sag.firstChild);
    if (kilit) sag.appendChild(kilit.kart(function () { ciz(); }));
    sag.appendChild(el('section', { class: 'kart' }, ui.baslik('cop', 'Kayıtları sil'),
      el('p', 'Bu cihazdaki bütün veli kayıtlarını siler; çocuğunuzun kendi kayıtlarına dokunulmaz.' + nerede('', ' Önce bu cihazın bağı kesilir; öbür cihazlarınızdaki kayıtlar durur.')),
      el('div', { class: 'dugmeler' }, ui.dugme('Bütün veli kayıtlarını sil', { tur: 'tehlike', simge: 'cop', tikla: hepsiniSil }))));
    sag.appendChild(gizlilikKart());
    return el('div', { class: 'yigin genis' },
      CM.acilir.cubuk(function () { return kap; }),
      ui.sutunlu([].slice.call(sol.children).concat([].slice.call(sag.children)).map(ayarKart)));
  }
  /* Veli ayarlarının her kartı açılır kapanır (js/cekirdek/acilir.js); kapalıyken başlığın altında tek satır özet durur. */
  function ayarKart(kart, i) {
    var ad = kart.querySelector('h2').textContent, L = cocuklar(), son = V.ic('veliSonYedek'), gecerli = typeof son === 'string' && T.gecerli(son);
    var O = {
      'Çocuk kartları': ['cocuk', L.length ? L.length + ' çocuk' : 'Henüz kart yok'],
      'Hitap': ['hitap', function () { return ayar().hitap || 'Yazılmadı'; }],
      'Görünüm': ['gorunum', 'Tema ve renk'],
      'Cihazlarım': ['cihaz', function () { return CM.rolCihaz.ozet(); }],
      'Yedek': ['yedek', { metin: 'Son yedek: ' + (gecerli ? T.goreli(son) : 'henüz yok'), uyari: (L.length > 0 || kendiKayit()) && (!gecerli || T.gunFark(T.bugun(), son) >= 30) }],
      'Ekran kilidi': ['kilit', V.kisi && V.kisi.veliKilit && V.kisi.veliKilit.var() ? 'Açık' : 'Kapalı'],
      'Kayıtları sil': ['sil', 'Yalnız bu cihazdaki veli kayıtları'],
      'Gizlilik': ['gizlilik', nerede('Kayıtlar yalnız bu cihazda', 'Kayıtlar kilitli eşitlenir')]
    }[ad] || [ad, ''];
    return CM.acilir.kart(kart, { ekran: 'veliayar', kod: O[0], ilk: i === 0, ozet: O[1] });
  }

  /* ---------- masa: yönlendirme kabukta (js/cekirdek/rolmasa.js), çizim burada ---------- */
  function parca(fn) { if (masa) masa.parca(fn); else fn(); }
  function odakAl() { var o = { sec: odakIste, kaydir: odakKaydir }; odakIste = null; odakKaydir = false; return o; }
  function ciz() { var o = odakAl(); if (masa) masa.yenile(o.sec, { kaydir: o.kaydir }); }
  function basaCiz() { var o = odakAl(); if (masa) masa.yenile(o.sec, { kaydir: o.kaydir, basa: true }); }
  /* Kayıtlar silindi: hangi ekrandaysak Bugün'e dönülür (adres ve ekran birlikte değişir). */
  function basaDon() { if (!masa) return; if (masa.aktif() === 'bugun' || !masa.aktif()) { adresTemizle('#/'); basaCiz(); } else masa.git('bugun'); }
  /* Açılan özet (ya da bağlantı hatası) Bugün'ün en üstünde görünür. */
  function bugunAc() { masa.odak('[data-vl-odak]'); masa.git('bugun'); }
  function rota() { var a = masa ? masa.aktif() : null; return ornek ? 'ornek' : a === 'ayarlar' ? 'ayarlar' : 'ana'; }
  function cocukSozu() { return gorunen().length > 1 ? 'Çocuklarım' : 'Çocuğum'; }

  /* ---------- Bugün ----------
     Sıra (araştırma A1): kayıt satırı › Çocuğum › Kendim için › defter satırı › (yalnız Pazar) Bu haftanız hazır; ardından yaklaşan tarihler ve bir kısa okuma.
     Hiçbir metin günlük dönüş istemez; gün sayısı, seri, uyarı rengi yoktur. */
  function selamKart(ilk) {
    if (ilk) return el('div', { class: 'b-selam' }, el('h2', 'Hoş geldiniz'), el('p', 'Burada iki şey yaparsınız.'));
    var s = new Date().getHours(), ad = kirp(ayar().hitap, 30);
    var m = s >= 5 && s < 11 ? 'Günaydın' : s >= 11 && s < 18 ? 'İyi günler' : s >= 18 && s < 23 ? 'İyi akşamlar' : 'İyi geceler';
    return el('div', { class: 'b-selam' }, el('h2', m + (ad ? ', ' + ad : '')), el('p', T.trTarih(T.bugun(), { yil: true, gun: true })));
  }
  function kayitSatiri() {
    if (ornek || !veliKayitVar()) return null;
    var son = V.ic('veliSonYedek'), gecerli = typeof son === 'string' && T.gecerli(son), kac = gecerli ? T.gunFark(T.bugun(), son) : null;
    return el('div', { class: 'b-kayit', role: 'group', 'aria-label': 'Kayıtlarınızın durumu' },
      el('p', { class: 'ikincil' }, nerede('Kayıtlar bu cihazda. ', 'Cihazlarınız bağlı. ') + (!gecerli ? 'Henüz yedek yok.' : kac <= 0 ? 'Son yedek bugün alındı.' : kac === 1 ? 'Son yedek dün alındı.' : 'Son yedek ' + kac + '\u00a0gün önce.')),
      !gecerli || kac >= 30 ? ui.dugme('Yedek al', { tur: 'sade', simge: 'indir', tikla: yedekIndir }) : null);
  }
  /* Görünüm seçimleri (kayıt değildir; yedeğe ve eşitlemeye girmez): localStorage cm2_acikkart → veli.{masa, basla} */
  function gorunumAl(k) { var o = null; try { o = JSON.parse(window.localStorage.getItem('cm2_acikkart') || '{}'); } catch (e) { o = null; } return o && o.veli && typeof o.veli === 'object' ? o.veli[k] : undefined; }
  function gorunumKoy(k, v) {
    var o = null;
    try { o = JSON.parse(window.localStorage.getItem('cm2_acikkart') || '{}'); } catch (e) { o = null; }
    if (!o || typeof o !== 'object' || Array.isArray(o)) o = {};
    if (!o.veli || typeof o.veli !== 'object' || Array.isArray(o.veli)) o.veli = {};
    o.veli[k] = v;
    try { window.localStorage.setItem('cm2_acikkart', JSON.stringify(o)); } catch (e) { /* saklanamazsa yalnız bu açılışta geçerlidir */ }
  }
  /* Hiç kayıt yokken iki kutu. “Şimdilik geç” yalnız bir görünüm seçimidir. */
  var gecildi = false;
  function ilkMi() { return !ornek && !gecildi && !cocuklar().length && !kendiKayit() && gorunumAl('basla') !== 1; }
  function ilkKutular() {
    function kutu(no, sim, baslik, metin, dugmeler) {
      return el('section', { class: 'kart vl-ilk-kutu', 'aria-label': baslik }, el('div', { class: 'vl-ilk-ust' }, el('span', { class: 'daha-simge' }, ui.simge(sim, { boyut: 26 })), el('h3', no + '. ' + baslik)), el('p', metin), el('div', { class: 'dugmeler' }, dugmeler));
    }
    return el('section', { class: 'vl-ilk', 'aria-label': 'Hoş geldiniz' },
      el('div', { class: 'vl-ilk-iki' },
        kutu(1, 'kisi', 'Çocuğunuz', 'Çocuğunuzun size gönderdiği haftalık özeti okursunuz.', [ui.dugme('Çocuk ekle', { tur: 'ana', simge: 'arti', tikla: function () { cocukFormu(null); } }), el('a', { class: 'dugme sade', href: '#/cocugum' }, 'Özet bağlantım var')]),
        K ? kutu(2, 'filiz', 'Kendiniz', 'Kendiniz için küçük adımlar atarsınız.', [ui.dugme('Bir yol seç', { tur: 'ana', simge: 'filiz', tikla: function () { masa.git('kendim', 'yeni'); } })]) : null),
      el('p', { class: 'ikincil' }, 'Çocuğunuz ne göstereceğini kendisi seçer.'),
      el('div', { class: 'dugmeler' },
        el('a', { class: 'dugme ikinci', href: '#/ornek' }, ui.simge('goz', { boyut: 20 }), 'Örneğe bak'),
        ui.dugme('Yedekten geri yükle', { tur: 'sade', simge: 'yukle', tikla: yedekYukle }),
        ui.dugme('Şimdilik geç', { tur: 'sade', tikla: function () { gecildi = true; gorunumKoy('basla', 1); basaCiz(); } })),
      guvenSatiri());
  }
  function cocukKartiBugun() {
    var L = gorunen(), kart = el('section', { class: 'kart vb-cocuk', 'aria-label': cocukSozu() }, ui.baslik('kisi', cocukSozu()));
    if (!L.length) {
      kart.appendChild(el('p', 'Henüz özet yok. Çocuğunuz masasından “Paylaş › Velime”ye dokununca özeti burada görünür.'));
      kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Çocuk ekle', { tur: 'ikinci', simge: 'arti', tikla: function () { cocukFormu(null); } }), el('a', { class: 'dugme sade', href: masa.adres('cocugum') }, 'Özet bağlantım var')));
      return kart;
    }
    kart.appendChild(el('div', { class: 'liste' }, L.map(function (c) {
      var O_ = ozetleri(c), son = O_[O_.length - 1], gun = son ? OC.utGun(son) : null, istek = !!son && !!istekSatiri(son), yeni = !!son && son.hb === T.haftaBasi();
      return el('button', { type: 'button', class: 'satir vb-cocuk-satir', onclick: function () { gosterilen = null; oneriSonuc = null; ayarKoy('secili', c.kimlik).then(function () { masa.git('cocugum'); }); } },
        el('span', { class: 'satir-govde' },
          el('span', { class: 'satir-baslik' }, cocukAd(c), yeni ? [' ', ui.rozet('bu hafta')] : null),
          el('span', { class: 'satir-alt' }, !son ? 'Henüz özet yok' : (T.gecerli(gun) ? T.trTarih(gun) + ' tarihli özet · ' : '') + durumSatiri(son)),
          istek ? el('span', { class: 'vb-istek' }, 'Sizden bir isteği var.') : null),
        ui.simge('oksag', { boyut: 20 }));
    })));
    if (!ornek) kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Özet ekle', { tur: 'sade', simge: 'baglanti', tikla: function () { masa.odak('.vl-ekle .dugme.ana', { kaydir: true }); masa.git('cocugum'); } })));
    return kart;
  }
  function pazarKarti() {
    if (!K || new Date().getDay() !== 0 || (!ornek && !veliKayitVar())) return null;
    return el('section', { class: 'kart vurgu vb-pazar', 'aria-label': 'Bu haftam' }, ui.baslik('grafik', 'Bu haftanız hazır.'),
      el('div', { class: 'dugmeler' }, ui.dugme('Bak', { tur: 'ana', etiket: 'Bu haftama bak', tikla: function () { masa.git('haftam'); } })));
  }
  /* Görünen çocukların sınav kodları (aynı sınav bir kez): Takvim ve “Yaklaşan” bunların resmî tarihlerini gösterir. */
  function programKodlari() { var L = []; gorunen().forEach(function (c) { if (c.program && L.indexOf(c.program) < 0) L.push(c.program); }); return L; }
  function yaklasanKart() {
    var bugun = T.bugun(), L = N && N.yaklasan ? N.yaklasan(60).slice(0, 3) : [];
    if (!L.length) return null;
    return el('section', { class: 'kart vb-yaklasan', 'aria-label': 'Yaklaşan' }, ui.baslik('takvim', 'Yaklaşan'),
      el('ul', { class: 'vb-tarihler' }, L.map(function (x) {
        var kalan = T.gunFark(x.t < bugun ? bugun : x.t, bugun);
        return el('li', el('b', x.ad), el('span', { class: 'ikincil' }, T.trTarih(x.t, { yil: true, gun: true }) + ' · ' + (kalan === 0 ? 'bugün' : kalan === 1 ? 'yarın' : kalan + '\u00a0gün var')));
      })),
      el('div', { class: 'dugmeler' }, el('a', { class: 'dugme sade', href: masa.adres('takvim') }, 'Takvimi aç')));
  }
  function gelenBolumu(kok) {
    var g = gelenKart();
    if (g) kok.appendChild(g);
    if (!gelen || gelenHata) return;
    // Kaydedilmeden önce de özet görülebilir: kaydet kartının altında aynı sade kart, ayrıntılar “Ayrıntılar”da (telefonda kapalı, bilgisayarda açık).
    // Açılan özet bir haftadan eskiyse cümle ve özete göre soru seçilmez; kayıtlı daha yeni bir özet varsa kartın adı “Açılan özet” olur.
    var gelenOzet = gelen.ozet, gKart = kartBul(cocuklar(), gelenOzet.k);
    var yenisiVar = !!gKart && ozetleri(gKart).some(function (x) { return utMs(x) > utMs(gelenOzet); });
    kok.appendChild(sonOzetKart(gelenOzet, { gelen: true, ilkKez: !gKart, baslik: yenisiVar ? 'Açılan özet' : 'Son özet' }));
    kok.appendChild(daha(function () {
      var kutu = el('div', { class: 'yigin genis' }), onizle = el('div', { class: 'vl-gelen-ozet' });
      kutu.appendChild(onizle);
      parca(function () { OC(onizle, gelenOzet, { kim: 'veli', ilkKez: !gKart }); });
      parca(function () { kutu.appendChild(sohbetKart(gelenOzet, kacGunOnce(gelenOzet) >= 7, true)); });
      return [kutu];
    }, 'Ayrıntılar', 'gelen'));
    if (!gelenAyni()) kok.appendChild(saklaCubugu());   // “zaten kayıtlı” özetin kendi düğmesi kartındadır
  }
  function bugunEkrani(k) {
    var gVar = !ornek && (gelen || gelenHata);
    document.body.classList.toggle('vl-okuyor', !!gVar && !!gelen && !gelenHata);      // açılan özetin altında da zor dönem rehberi durur (veli.css .vl-zor)
    if (gVar) { var gk = el('div', { class: 'yigin genis vl-gelen-kap' }); gelenBolumu(gk); k.appendChild(gk); }
    if (gVar && gelen && !gelenHata) return;      // özet okunurken başka kart yoktur; saklanınca ya da kapatılınca Bugün'ün tamamı döner
    if (tasindiGoster && !ornek) k.appendChild(el('div', { class: 'vl-tasindi', role: 'status' }, el('p', 'Veli sayfası artık menülü bir masa. Çocuğunuzun özetleri “' + cocukSozu() + '” bölümünde; kayıtlarınızın hepsi yerinde.'), el('a', { class: 'dugme ikinci', href: '#/cocugum' }, cocukSozu() + ' bölümünü aç')));
    var ilk = ilkMi(), sol = el('div', { class: 'bugun-kol' }), sag = el('div', { class: 'bugun-kol' });
    k.appendChild(el('div', { class: 'bugun vl-bugun' + (ilk ? ' ilk' : '') }, selamKart(ilk), kayitSatiri(), ilk ? ilkKutular() : null, sol, sag));
    function koy(kol, x) { if (x) kol.appendChild(x); }
    var defter = !ilk && N && N.satirKarti ? el('div', { class: 'vb-defter' }, N.satirKarti()) : null;
    if (!ilk) {
      koy(sol, cocukKartiBugun());
      if (K) { var kk = el('div', { class: 'vb-kendim' }); koy(sol, kk); koy(kk, K.bugunKarti()); }
      koy(sag, defter); koy(sag, pazarKarti());
      if (N && N.bugunKarti) { var nk = N.bugunKarti(); if (nk) { nk.classList.add('vb-soru'); koy(sag, nk); } }
      parca(function () { koy(sag, yaklasanKart()); });
    }
    if (O && O.bugunKarti) parca(function () { var ok = el('div', { class: 'vb-okuma' }); koy(ilk ? sol : sag, ok); koy(ok, O.bugunKarti()); });
    if (!ilk) parca(function () { koy(sol, veliKayitKartlari()); });
    if (CM.soz) parca(function () { koy(sol, CM.soz.kap('vb-soz')); });      // günün sözü
  }
  function cocukEkrani(k) {
    tasindiGoster = false;
    if (gelen && !ornek) k.appendChild(el('div', { class: 'vl-tasindi', role: 'status' }, el('p', 'Açtığınız özet henüz saklanmadı.'), el('a', { class: 'dugme ikinci', href: '#/' }, 'Özete dön')));
    if (gorunen().length) { k.appendChild(cocukGorunumu()); return; }
    if (cocuklar().length) k.appendChild(ui.bilgi('Çocuk kartlarınız arşivde. Ayarlar’daki “Çocuk kartları”ndan listeye geri alabilirsiniz.'));
    k.appendChild(karsilama());
  }
  /* Takvim: ortak ekran rolnot.js'tedir (resmî tarihler + velinin kendi tarihleri). O dosya yüklenemezse çocukların sınav kartları burada durur. */
  function takvimEkrani(k, p) {
    if (N && N.takvim) { N.takvim(k, p); return; }
    gorunen().filter(function (c) { return c.program; }).forEach(function (c) { k.appendChild(sinavKart(c)); });
    k.appendChild(hatirlatmaKart());
  }
  /* “Bu haftam”daki velinin öbür satırları: çocuğuyla ilgili adımı ve evin düzeni işareti. */
  function haftaSatirlari(hb) {
    hb = typeof hb === 'string' ? hb : T.haftaBasi();
    var a = adimlar().filter(function (x) { return x.hb === hb; })[0], d = EV ? EV.isaret(hb) : '', L = [];
    if (a) L.push({ ad: 'Çocuğumla ilgili adımım', simge: 'kisi', deger: a.kod === 'ara' ? 'Ara verildi' : ADIM_SONUC[a.sonuc] || 'Sürüyor', satirlar: a.kod === 'ara' ? [] : [adimMetni(a)], git: ['cocugum'] });
    if (d) L.push({ ad: 'Evin düzeni', simge: 'liste', deger: d, git: ['ev'] });
    return L;
  }
  function yokEkrani(k) { k.appendChild(ui.bos({ simge: 'uyari', baslik: 'Bu bölüm yüklenemedi', metin: 'Sayfayı yenilemeyi deneyin. Kayıtlarınız yerinde duruyor.', eylem: { ad: 'Sayfayı yenile', tikla: sayfaYenile } })); }
  function kimNeGorur() { ui.pencere({ baslik: 'Kim neyi görüyor?', genis: true, icerik: [el('div', { class: 'vl-kim' }, gorurGormezKart())], eylemler: [{ ad: 'Kapat', tur: 'ikinci' }] }); }
  function bizeYaz() { if (CM.sorun) CM.sorun.ac({ ekran: 'veli', kucuk: false, rehber: zorDonemAc }); else ui.oneriAc({ rol: 'Veli', ekran: rota() === 'ayarlar' ? 'Ayarlar' : 'Özet', siz: true }); }

  function bolumler() {
    var CIHAZ = nerede('Yazdıklarınız yalnız bu cihazda durur; çocuğunuza, öğretmene ya da bize gönderilmez.', 'Yazdıklarınız yalnız sizin cihazlarınızda açılır; çocuğunuz, öğretmen ya da biz göremeyiz.');
    return [
      { kod: 'bugun', ad: 'Bugün', simge: 'ev', grup: 'ana', sira: 10, ciz: bugunEkrani,
        rehber: { ne: 'Çocuğunuzdan gelen son özeti ve kendiniz için bugünkü tek adımı tek ekranda görürsünüz.' } },
      { kod: 'cocugum', ad: cocukSozu, kisaAd: function () { return gorunen().length > 1 ? 'Çocuklar' : 'Çocuğum'; }, simge: 'kisi', grup: 'ana', sira: 20, yardim: 'veli', ciz: cocukEkrani },
      { kod: 'kendim', ad: 'Kendim için', kisaAd: 'Kendim', simge: 'filiz', grup: 'ana', sira: 30, gizli: function () { return !CM.kendim; }, ciz: function (k, p) { return K ? K.ekran(k, p) : yokEkrani(k); },
        rehber: { ne: 'Kendiniz için seçtiğiniz bir uğraşta haftada birkaç küçük adım atarsınız.', neden: CIHAZ } },
      { kod: 'defterim', ad: 'Defterim', simge: 'not', grup: 'ana', sira: 40, gizli: function () { return !CM.rolNot; }, ciz: function (k, p) { return N && N.defter ? N.defter(k, p) : N ? N.ekran(k, p) : yokEkrani(k); },
        rehber: { ne: 'Bugünden tek satır yazarsınız; eski satırlarınız zamanı gelince yeniden karşınıza çıkar.', neden: CIHAZ } },
      { kod: 'ev', ad: 'Evin düzeni', simge: 'liste', grup: 'daha', bolum: 'Masam', sira: 50, gizli: function () { return !CM.veliEv; }, ciz: function (k) { return EV ? EV.ekran(k) : yokEkrani(k); },
        rehber: { ne: 'Evde çalışma saati, sessizlik ve dinlenme günü gibi ortak kararları tek kâğıtta tutarsınız.' } },
      { kod: 'takvim', ad: 'Takvim', simge: 'takvim', grup: 'daha', bolum: 'Masam', sira: 60, ciz: takvimEkrani,
        rehber: { ne: 'Çocuğunuzun sınavına ve kendi günlerinize ait tarihleri bir arada görürsünüz.', neden: 'Resmî tarihler kurumun yayımladığı takvimden alınmıştır; değişirse kurumun duyurusu geçerlidir.' } },
      { kod: 'okumalar', ad: 'Okumalar', simge: 'okuma', grup: 'daha', bolum: 'Masam', sira: 70, gizli: function () { return !CM.okuma; }, ciz: function (k, p) { return O ? O.ekran(k, p) : yokEkrani(k); },
        rehber: { ne: 'İki dakikalık okumalar ve resmî, ücretsiz kaynakların adları burada durur.' } },
      { kod: 'haftam', ad: 'Bu haftam', simge: 'grafik', grup: 'daha', bolum: 'Masam', sira: 80, gizli: function () { return !CM.kendim; }, ciz: function (k) { return K ? K.haftam(k) : yokEkrani(k); },
        rehber: { ne: 'Haftanın sonunda kendi haftanıza bakarsınız; karşılaştırma ve not yoktur.' } },
      { kod: 'sessiz', ad: 'Sessiz saat', simge: 'ay', grup: 'daha', bolum: 'Masam', sira: 90, gizli: function () { return !CM.kendim; }, ciz: function (k) { return K ? K.sessiz(k) : yokEkrani(k); },
        rehber: { ne: 'Çocuğunuz çalışırken siz de aynı sessizlikte kendi işinizle ilgilenirsiniz.' } },
      { kod: 'ayarlar', ad: 'Ayarlar ve yedek', simge: 'ayar', grup: 'daha', bolum: 'Yardım', sira: 900, yardim: 'veliayar', gizli: function () { return !!ornek; }, ciz: ayarEkrani },
      { kod: 'kimgorur', ad: 'Kim neyi görüyor?', simge: 'goz', grup: 'daha', bolum: 'Yardım', sira: 905, eylem: kimNeGorur },
      { kod: 'nasil', ad: 'Nasıl kullanılır', simge: 'soru', grup: 'daha', bolum: 'Yardım', sira: 910, dis: '../nasil/#veli' }
    ];
  }
  function ayarEkrani(k) {
    if (ornek) { k.appendChild(ui.bos({ simge: 'ayar', baslik: 'Örnekte ayar değişmez', metin: 'Yedek, ekran kilidi ve silme yalnız kendi kayıtlarınız içindir.', eylem: { ad: 'Örnekten çık, Ayarlar’ı aç', tikla: function () { window.location.hash = '#/ayarlar'; } } })); return; }
    k.appendChild(ayarlarGorunumu());
  }
  function altBilgi() {
    var alt = document.getElementById('vlAlt');
    if (!alt || alt.firstChild) return;
    if (alt.parentNode && !document.getElementById('vlZorDonem')) alt.parentNode.insertBefore(el('section', { class: 'vl-zor', 'aria-label': 'Çocuğunuz zor bir dönemden geçiyorsa' }, zorDonemRehberi()), alt);
    alt.appendChild(el('div', { class: 'rm-alt-ic' },
      el('nav', { class: 'rm-alt-baglar', 'aria-label': 'Diğer sayfalar' },
        el('a', { href: '../?tanitim' }, 'Ana sayfa'),
        el('a', { href: '../?masa' }, 'Öğrenci misin? Masadayım'),
        el('a', { href: '../ogretmen/' }, 'Öğretmen misiniz?'),
        el('a', { href: '../yenilikler/' }, 'Yenilikler'),
        el('a', { href: '../gizlilik/' }, 'Gizlilik ve KVKK'),
        CM.kilavuz ? ui.dugme('Kılavuz', { tur: 'sade', tikla: function () { CM.kilavuz.pencereAc({ ekran: rota() === 'ayarlar' ? 'veliayar' : 'veli' }); } }) : null),
      el('p', el('span', { class: 'rm-proje' }, 'Masadayım · Bir ', el('a', { href: 'https://kahyon.com.tr/', target: '_blank', rel: 'noopener' }, 'Kahyon'), ' projesi · '), el('span', { class: 'rm-surum' }, 'sürüm ' + (CM.SURUM_AD || '')))));
  }
  /* Bu sürümden önce özet kaydetmiş veliye bir kez söylenir: özetler artık “Çocuğum” bölümünde (veli.masa). */
  function tasindiBak() {
    var vardi = cocuklar().some(function (c) { return ozetleri(c).length > 0; });
    if (gorunumAl('masa') === 1) return false;
    gorunumKoy('masa', 1);
    return vardi && !bagli();                         // kayıtları öbür cihazından yeni gelen kişi bu masayı zaten biliyor
  }
  function yaziliyor() { var a = document.activeElement; return (!!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || !!(CM.yarimYazi && CM.yarimYazi()); }

  function kilitliMi() { return !!kilit && kilit.kilitliMi(); }
  CM.otoEngel = function () { return !!gelen || !!ornek || !!V.sonHata || !!(K && K.calisiyor && K.calisiyor()); };     // kaydedilmemiş özet, örnek gezisi ya da işleyen süre varken sayfa kendiliğinden yenilenmez
  function modulKur() {
    var s = { rol: 'veli', al: ekAl, degistir: ekDegistir, git: function (kod, param) { masa.git(kod === 'notlar' ? 'defterim' : kod, param); }, ornek: function () { return !!ornek; },
      ekSatirlar: haftaSatirlari, programlar: programKodlari, takvimEk: function () { return [CM.acilir.kart(hatirlatmaKart(), { ekran: 'takvim', kod: 'hatirlatma', ilk: false, ozet: 'Pazar ' + String(ayar().hatirlatmaSaat || '19:00').replace(':', '.') })]; }, bizeYaz: bizeYaz };
    try { K = CM.kendim ? CM.kendim.kur(s) : null; } catch (e) { console.error(e); }
    try { O = CM.okuma ? CM.okuma.kur(s) : null; } catch (e) { console.error(e); }
    try { N = CM.rolNot ? CM.rolNot.kur(s) : null; } catch (e) { console.error(e); }
    try { EV = CM.veliEv ? CM.veliEv.kur(s) : null; } catch (e) { console.error(e); }
    /* Ekran kilitlenince Sessiz saat katmanı kapanır (süre işlemeye devam eder). */
    if (K && K.kapat && window.MutationObserver) new MutationObserver(function () { if (document.body.classList.contains('ek-kilitli')) K.kapat(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  function basla() {
    CM.olay.dinle('veri-hata', function (h) {
      if (CM.kayitKoru && CM.kayitKoru.kayitDegil && CM.kayitKoru.kayitDegil(h)) return;      // yalnız "son yedek" tarihi yazılamadı
      ui.bildir((h.kota ? 'Cihazda yer kalmadı; son değişikliğiniz saklanamadı.' : 'Son değişikliğiniz saklanamadı.') + ' Sayfayı kapatmadan yedek alın' + (h.kota ? ', sonra yer açın.' : '.'), { tur: 'uyari', sure: 0, eylem: { ad: 'Yedek al', tikla: yedekIndir } });
    });
    kap = document.getElementById('vlKap'); baslikEl = document.getElementById('vlBaslik');
    if (!kap || !baslikEl || !CM.rolMasa) return;
    if (CM.ekranKilit && V.kisi && V.kisi.veliKilit) {
      kilit = CM.ekranKilit({ kimlik: '_veli', K: V.kisi.veliKilit, rol: 'veli', yer: 'Veli masası', kayitlar: 'bütün veli kayıtlarınız (çocuk kartları, kayıtlı özetler, hazırladığınız öneriler, kendi yollarınız, defteriniz, evin düzeni)', kayitKisa: 'veli kayıtları',
        sil: tumunuSil, yenile: function () { gelen = null; gelenHata = null; basaDon(); }, yollar: [['../?masa', 'Çalışma masasına geç'], ['../ogretmen/', 'Öğretmen masası'], ['../?tanitim', 'Ana sayfa']] });
    }
    masa = CM.rolMasa.kur({
      rol: 'veli', baslik: 'Veli masası', bolumler: bolumler(),
      gelen: function () { var g = gelenOku(); if (!g) return false; g.then(function () { odakIste = '[data-vl-odak]'; basaCiz(); }); return true; },
      ornek: !CM.ornek ? null : function (acik_) {      // örnek yalnız #/ornek… adresinde yaşar; adres değişince bellekteki kopya atılır
        ornek = null; gosterilen = null; oneriSonuc = null;
        if (acik_) { try { ornek = { cocuklar: CM.ornek.veli(), ayar: {}, ek: CM.veliOrnekEk ? CM.veliOrnekEk() : {} }; } catch (e) { console.error(e); ornek = null; adresTemizle('#/'); } }
        temaUygula();
      },
      ornekSerit: ornekSerit,
      acilinca: function (f) { if (kilit) kilit.acilinca(f); else f(); }, kilitliMi: kilitliMi,
      temaKoy: function (t) { return ayarKoy('tema', t).then(temaUygula); },
      bizeYaz: bizeYaz
    });
    altBilgi();
    Promise.all([V.hazirla(), CM.sinav && CM.sinav.yukle ? CM.sinav.yukle() : null]).then(function () {
      temaUygula();
      swKur();
      if (EK) EK.temizle();   // eski sürümlü sekme bütün veli kayıtlarını sildiyse geride kalan ek kayıt da silinir (silinen geri gelmez)
      modulKur();
      tasindiGoster = tasindiBak();
      if (kilit) kilit.baslat();
      // Kilitliyken gelen #p= bekler; kilit açılınca okunur (özet şifre sorulmadan gösterilmez). Bunu kabuk yapar: `acilinca` ve `gelen`.
      masa.baslat();
      if (!kilitliMi()) ilkKurulum();
      if (CM.bekci) CM.bekci.tamam();
      if (CM.olay) CM.olay.yay('acilis-bitti');
      V.dinle(function (ad, b) {
        if (!b || !b.dis) return;
        if (EK && (ad === 'veli_ayar' || ad === '*')) EK.temizle();
        if (ad === 'veli_ayar' || ad === 'veli_ek' || ad === '*') temaUygula();
        if (ad !== '*' && ad.indexOf('veli_') !== 0) return;
        if (!ui.pencereAcik() && !yaziliyor() && !kilitliMi()) ciz();
      });
      if (CM.olay && CM.rolCihaz) CM.olay.dinle('rol-bag', function () { if (!yaziliyor() && !kilitliMi()) ciz(); });      // cihaz bağlandı ya da bağ kalktı: “yalnız bu cihazda” gibi sözler yeni hâle döner
      if (window.matchMedia) { try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', temaUygula); } catch (e) { /* eski tarayıcı */ } }
      if (!V.kalici && V.oncedenVar) ui.bildir('Kayıtlarınız şu an açılamadı; silinmedi. Yenilemeden yazdıklarınız saklanmaz. Düzelmezse Masadayım’ın öbür sekmelerini kapatıp yeniden deneyin.', { tur: 'uyari', sure: 0, eylem: { ad: 'Yenile', tikla: sayfaYenile } });
      else if (!V.kalici) ui.bildir('Bu tarayıcı kayıtları saklayamıyor (gizli sekme olabilir). Sayfayı kapatınca kaydettiğiniz özetler gider.', { tur: 'uyari', sure: 0 });
      if (CM.kayitKoru && CM.kayitKoru.uyari) CM.kayitKoru.uyari({ rol: 'veli', siz: true, yedekAl: yedekIndir });
    });
  }

  CM.veli = { _ciz: function () { ciz(); }, _ozetIsle: ozetIsle, olumluCumle: olumluCumle, icsHaftalik: icsHaftalik, icsSinav: icsSinav, icsKatla: icsKatla, sinavOlaylari: sinavOlaylari, sohbetSorulari: sohbetSorulari, durumSatiri: durumSatiri, istekSatiri: istekSatiri };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', basla); else basla();
})();
