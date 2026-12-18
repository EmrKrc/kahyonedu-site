/* Kahyon Çalışma Masası · veli sayfası.
   Sunucu yok: çocuk kendi uygulamasında "Paylaş → Velime" ile bağlantı üretir; veli bu sayfada açar (#p=<kod>).
   Özet çözülür, şema denetiminden geçer (CM.paylasim.coz), veli isterse cihazına kaydeder; # parçası hemen silinir.
   Koleksiyonlar (yalnız bunlar okunur/yazılır; öğrenci koleksiyonları bu sayfada GÖSTERİLMEZ):
     veli_ogrenciler [{kimlik, takmaAd, program, etiket, ozetler:[özet v1 … son 12 hafta], not}]
     veli_ayar       {secili, tema, hatirlatmaSaat, oneriler:[{kimlik, tarih, zaman}]}
   Özetten gelen bütün metinler güvenilmezdir; yalnız metin düğümü olarak yazılır. */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih, P = CM.paylasim, OC = CM.ozetCiz;

  var DURUST = 'Bu sayfa, öğrencinin gönderdiği paylaşım bağlantısıyla özeti gösterir; kendiliğinden güncellenen veli ekranı sonra gelecek.';
  var EN_COK_OZET = 12;
  var kap, baslikEl;
  var gelen = null;         // {ozet, ogretmenIcin} — açılan ama henüz kaydedilmemiş özet
  var gelenHata = null;
  var gosterilen = null;    // seçili çocukta gösterilen özetin ut değeri (null = en yeni)
  var oneriSonuc = null;    // {kimlik, tarih, baglanti}
  var odakIste = null;

  /* ---------- veri ---------- */
  function cocuklar() { var L = V.al('veli_ogrenciler', []); return Array.isArray(L) ? L.filter(function (c) { return c && typeof c.kimlik === 'string'; }) : []; }
  function ayar() { var a = V.al('veli_ayar', {}); return a && typeof a === 'object' && !Array.isArray(a) ? a : {}; }
  function ayarKoy(k, v) { return V.degistir('veli_ayar', function (a) { a[k] = v; }, {}); }
  function cocukAd(c) { return (c && (c.etiket || c.takmaAd)) || 'Çocuğunuz'; }
  function utMs(o) { var t = Date.parse(o && o.ut); return isNaN(t) ? 0 : t; }
  function ozetleri(c) { return (Array.isArray(c.ozetler) ? c.ozetler : []).filter(function (o) { return o && o.tip === 'ozet'; }).slice().sort(function (a, b) { return utMs(a) - utMs(b); }); }
  function secili() {
    var L = cocuklar(), s = ayar().secili, i;
    for (i = 0; i < L.length; i++) if (L[i].kimlik === s) return L[i];
    return L[0] || null;
  }

  /* Özeti listeye işler. Döner: 'yeni' | 'guncel' (aynı haftanın yenisi geldi) | 'ayni' | 'eski' */
  function ozetIsle(L, ozet) {
    var c = null, i, sonuc = 'yeni';
    for (i = 0; i < L.length; i++) if (L[i] && L[i].kimlik === ozet.k) c = L[i];
    if (!c) { c = { kimlik: ozet.k, takmaAd: '', program: null, etiket: '', ozetler: [], not: '' }; L.push(c); }
    if (!Array.isArray(c.ozetler)) c.ozetler = [];
    // Aynı dakikada hazırlanmış ama içeriği değişmiş özet (ör. ek çalışma az önce bitti) 'aynı' sayılmaz.
    if (c.ozetler.some(function (o) { return o && o.ut === ozet.ut && JSON.stringify(o) === JSON.stringify(ozet); })) return 'ayni';
    var ayniHafta = c.ozetler.filter(function (o) { return o && o.hb === ozet.hb; });
    if (ayniHafta.some(function (o) { return utMs(o) > utMs(ozet); })) return 'eski';
    if (ayniHafta.length) { sonuc = 'guncel'; c.ozetler = c.ozetler.filter(function (o) { return !o || o.hb !== ozet.hb; }); }
    c.ozetler.push(ozet);
    c.ozetler.sort(function (a, b) { return utMs(a) - utMs(b); });
    if (c.ozetler.length > EN_COK_OZET) c.ozetler.splice(0, c.ozetler.length - EN_COK_OZET);
    var son = c.ozetler[c.ozetler.length - 1];
    if (son.a) c.takmaAd = son.a;
    if (son.pr) c.program = son.pr;
    return sonuc;
  }

  /* ---------- tema (veliye özgü; öğrencinin ayarına dokunmaz) ---------- */
  function temaUygula() {
    var t = ayar().tema, r = ayar().renk, kok = document.documentElement, R = CM.renk;
    // Renk (18.12): velinin kendi seçimi varsa yalnız bu sayfada geçerlidir; yoksa bu cihazdaki masanın rengi kalır.
    if (R) { V.renkOnce = R.gecerli(r) ? r : null; if (!t) { V.temaUygula(); return; } }
    if (!t) return;
    if (t === 'acik' || t === 'koyu') kok.setAttribute('data-tema', t); else kok.removeAttribute('data-tema');
    var koyu = t === 'koyu' || (t !== 'acik' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var m = document.querySelector('meta[name="theme-color"]');
    if (R) R.uygula(V.renkOnce || V.renkAl(), t === 'acik' || t === 'koyu' ? t : 'oto');
    else if (m) m.setAttribute('content', koyu ? '#141B24' : '#F7F5F0');
  }

  /* ---------- gelen bağlantı ---------- */
  function adresTemizle(hedef) {
    try { window.history.replaceState(null, '', window.location.pathname + window.location.search + (hedef || '#/')); } catch (e) { /* yok say */ }
  }
  /* Yapıştırılan metin bütün bir ileti olabilir ("Bu haftaki özetim: https://…#p=KOD iyi akşamlar"): yalnız kod alınır. */
  function koduAyikla(metin) {
    var m = /#(p|odev|oneri)=([A-Za-z0-9._-]+)/.exec(String(metin || ''));
    return m ? '#' + m[1] + '=' + m[2] : metin;
  }
  function kodAc(metin) {
    return P.coz(koduAyikla(metin), { tip: 'ozet' }).then(function (n) {
      gelen = { ozet: n, ogretmenIcin: n.kime !== 'v' }; gelenHata = null;
    }, function (e) {
      gelen = null;
      gelenHata = e && e.kod === 'tur' ? 'Bu bağlantı bir özet bağlantısı değil; öğrencinin kendi Masadayım uygulamasında açılması gerekir.'
        : ((e && e.mesaj) || 'Bağlantı okunamadı.') + (e && e.kod === 'eksik' ? ' Çocuğunuzdan bağlantıyı yeniden göndermesini isteyebilirsiniz.' : '');
    });
  }
  /* Adreste #p=<kod> varsa okur, # parçasını hemen siler (veri tarayıcı geçmişinde kalmasın). */
  function gelenOku() {
    var a = P.adrestenOku();
    if (!a) return null;
    adresTemizle('#/');
    if (a.tur !== 'p') {
      gelen = null;
      gelenHata = 'Bu bağlantı veli sayfası için değil; öğrencinin kendi Masadayım uygulamasında açılır.';
      return Promise.resolve();
    }
    return kodAc(a.kod);
  }
  function gelenKaydet() {
    var ozet = gelen.ozet, sonuc = 'yeni';
    return V.degistir('veli_ogrenciler', function (L) { sonuc = ozetIsle(L, ozet); }, []).then(function () {
      return ayarKoy('secili', ozet.k);
    }).then(function () {
      gelen = null; gosterilen = sonuc === 'eski' ? gosterilen : null;
      ui.bildir(sonuc === 'ayni' ? 'Bu özet zaten kayıtlıydı.' : sonuc === 'eski' ? 'Bu haftanın daha yeni bir özeti zaten kayıtlı; o gösteriliyor.'
        : sonuc === 'guncel' ? 'Bu haftanın özeti yenisiyle değiştirildi.' : 'Özet bu cihaza kaydedildi.');
      ciz(); window.scrollTo(0, 0);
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
      'DESCRIPTION:' + icsKacis('Çocuğunuzdan bu haftanın özet bağlantısını isteyebilirsiniz. Özet, çocuğunuzun kendi seçip paylaştığı bilgidir.\nVeli sayfası: ' + veliAdresi()),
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
        ekle(t.basvuru[0], null, kisa + ' başvurusu başlıyor', 'PT9H', t.kaynak);
        if (t.basvuru[1] && t.basvuru[1] !== t.basvuru[0]) ekle(t.basvuru[1], null, kisa + ' başvurusunun son günü', 'PT9H', t.kaynak);
      }
      if (Array.isArray(t.gecBasvuru) && t.gecBasvuru[0]) ekle(t.gecBasvuru[0], t.gecBasvuru[1] || null, kisa + ' geç başvuru', 'PT9H', t.kaynak);
      if (t.tarih) ekle(t.tarih, null, t.ad || kisa, '-P6DT15H', t.kaynak);
      if (t.sonuc && t.sonuc !== t.tarih) ekle(t.sonuc, null, kisa + ' sonuçlarının açıklanması', 'PT9H', t.kaynak);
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
        'DESCRIPTION:' + icsKacis('Resmî sınav takviminden alınmıştır; tarih değişirse kurumun duyurusu geçerlidir.' + (o.kaynak ? '\nKaynak: ' + o.kaynak : '') + '\nVeli sayfası: ' + veliAdresi()),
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
  function sohbetSorulari(o) {
    var S = [], top = OC.toplamDk(o), gun = OC.utGun(o);
    var bitti = T.gecerli(gun) && T.gunFark(gun, o.hb) >= 6;
    var sr = o.sr != null ? o.sr : (o.g ? o.g.filter(function (x) { return x > 0; }).length : null);
    if (Array.isArray(o.de) && o.de.length >= 2) {
      var f = o.de[o.de.length - 1][2] - o.de[o.de.length - 2][2];
      if (f <= -3) S.push('Son deneme sence nasıl geçti? Süre mi, sorular mı, yoksa o günün hâli mi belirleyici oldu?');
      else if (f >= 3) S.push('Son denemede sana iyi gelen neydi? Farklı yaptığın bir şey var mıydı?');
    }
    if (top !== null && sr !== null) {
      if (sr >= 7 && Array.isArray(o.dn) && !o.dn.length) S.push('Bu hafta her gün çalışma yazılmış. Dinlenmek için hangi gün sana uygun olur?');
      else if (bitti && sr <= 2) S.push('Bu hafta senin için nasıl geçti? Seni yoran bir şey oldu mu?');
      else if (bitti && o.og > 0 && top < o.og * 0.5) S.push('Bu hafta daha sakin geçmiş gibi. Önümüzdeki hafta için sana ne iyi gelir?');
      else if (sr >= 5) S.push('Bu hafta çoğu gün masaya oturmuşsun. Seni en çok ne yordu, ne iyi geldi?');
    }
    if (Array.isArray(o.ih) && o.ih.length) S.push(o.ih[0][0] ? o.ih[0][0] + ' dersine bu hafta daha az süre yazılmış. Bu ders senin için nasıl gidiyor?' : 'Başlaması sana en zor gelen ders hangisi? Başlamayı kolaylaştırmak için ne yapabiliriz?');
    if (Array.isArray(o.gy) && o.gy.length && P.gyYaz) {
      var gc = P.gyYaz(o.gy[0], false);
      if (gc) S.push('Kayıtlarında “' + gc.c.replace(/\.$/, '') + '” gibi bir güçlü yan görünüyor. Sen bunu nasıl görüyorsun?');
    }
    if (Array.isArray(o.il) && o.il.length && P.ILGI) {
      var ia = P.ILGI.filter(function (x) { return x.kod === o.il[0]; })[0];
      if (ia) S.push('En çok hoşlandığın işlerden biri “' + ia.ad.toLocaleLowerCase('tr') + '” çıkmış. Bunu hayatında nerede kullanmak isterdin?');
    }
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
  /* Kısa güven satırı: ilk bakışta okunur; ayrıntısı Gizlilik kartında. */
  function guvenSatiri() {
    return el('ul', { class: 'vl-guven', 'aria-label': 'Kısaca' }, ['Veli sayfası ücretsiz', 'Hesap gerekmez', 'Kayıtlar yalnız sizin cihazınızda'].map(function (m) {
      return el('li', ui.simge('tik', { boyut: 20 }), el('span', m));
    }));
  }
  function gizlilikKart() {
    return el('section', { class: 'kart sakin' }, ui.baslik('kilit', 'Gizlilik'),
      el('ul', { class: 'madde-liste' },
        el('li', ui.simge('kilit', { boyut: 20 }), el('span', 'Özetler yalnız sizin cihazınızda saklanır; bize ya da başka bir sunucuya gönderilmez.')),
        el('li', ui.simge('kilit', { boyut: 20 }), el('span', 'Hesap, reklam ve izleme yok. Veli sayfası hep ücretsizdir.')),
        el('li', ui.simge('kilit', { boyut: 20 }), el('span', 'Açtığınız bağlantıdaki bilgi adres çubuğundan hemen silinir; yine de bağlantının kendisi mesajlaşma uygulamanızda durur.'))),
      ui.neden(null, DURUST, { ad: 'Bağlantı nasıl çalışır?' }));
  }
  function baglantiEkleKart(baslik) {
    var girdi = ui.metinAlani({ satir: 3, en: 13000, yer: 'Çocuğunuzun gönderdiği bağlantıyı buraya yapıştırın' });
    girdi.setAttribute('data-vl-yapistir', '');
    var hata = el('p', { class: 'uyari-satir', role: 'alert', hidden: true });
    var ac = ui.dugme('Özeti aç', { tur: 'ikinci', tikla: function () {
      var m = girdi.value.trim();
      if (!m) { hata.textContent = 'Önce bağlantıyı yapıştırın.'; hata.hidden = false; girdi.focus(); return; }
      ac.disabled = true;
      kodAc(m).then(function () { odakIste = '[data-vl-odak]'; if (rota() !== 'ana') adresTemizle('#/'); ciz(); window.scrollTo(0, 0); });
    } });
    return el('section', { class: 'kart' }, ui.baslik('baglanti', baslik || 'Yeni özet bağlantısı aç'),
      el('p', { class: 'ikincil' }, 'Bağlantı kendiliğinden açılmadıysa kopyalayıp buraya yapıştırın.'),
      ui.alan('Özet bağlantısı', girdi), hata, el('div', { class: 'dugmeler' }, ac));
  }

  function gelenKart() {
    if (!gelen && !gelenHata) return null;
    var kart = el('section', { class: 'kart vurgu vl-gelen', 'aria-label': 'Açılan özet' });
    if (gelenHata) {
      kart.appendChild(el('h2', { class: 'kart-baslik', tabindex: '-1', 'data-vl-odak': '' }, 'Bağlantı açılamadı'));
      kart.appendChild(ui.bilgi(gelenHata, 'uyari'));
      kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Tamam', { tur: 'ikinci', tikla: function () { gelenHata = null; ciz(); } })));
      return kart;
    }
    var o = gelen.ozet, ad = o.a || 'Çocuğunuz', gun = OC.utGun(o);
    var kayitli = cocuklar().filter(function (c) { return c.kimlik === o.k; })[0];
    kart.appendChild(el('div', { class: 'yigin sik' }, ui.etiket('Yeni özet açıldı'),
      el('h2', { class: 'kart-baslik', tabindex: '-1', 'data-vl-odak': '' }, (kayitli ? cocukAd(kayitli) : ad) + ' · ' + (T.gecerli(gun) ? T.trTarih(gun, { yil: true }) + ' tarihli özet' : 'özet'))));
    if (gelen.ogretmenIcin) kart.appendChild(ui.bilgi('Bu özet öğretmen için hazırlanmış görünüyor. Yine de açabilirsiniz; çocuğunuz size “Paylaş › Velime” ile ayrı bir özet de gönderebilir.', 'uyari'));
    var ayniHafta = kayitli ? ozetleri(kayitli).some(function (x) { return x.hb === o.hb; }) : false;
    if (!kayitli && !cocuklar().length) {
      // İlk kez gelen veli: bu sayfa nedir, güvenli mi — tek bakışta.
      kart.appendChild(el('p', 'Bu, çocuğunuzun kendi seçip sizinle paylaştığı haftalık çalışma özetidir. Aşağıda tamamını görebilirsiniz.'));
      kart.appendChild(guvenSatiri());
    }
    var ayniOzet = kayitli ? ozetleri(kayitli).some(function (x) { return x.ut === o.ut; }) : false;
    kart.appendChild(el('p', ayniOzet ? 'Bu özet bu cihazda zaten kayıtlı; yeniden kaydetmeniz gerekmez.' : ayniHafta
      ? 'Bu haftanın daha önce gelen özeti kayıtlı. Kaydederseniz yenisi eskisinin yerine geçer.'
      : kayitli
        ? 'Kaydederseniz ' + cocukAd(kayitli) + ' için sakladığınız haftalara eklenir ve gidişi görebilirsiniz.'
        : 'Kaydederseniz özet bu cihazda saklanır; sonraki haftaların özetleri de yanına eklenir.'));
    kart.appendChild(el('div', { class: 'dugmeler' },
      ui.dugme('Bu özeti kaydet', { tur: 'ana', simge: 'tik', tikla: function () { this.disabled = true; gelenKaydet(); } }),
      ui.dugme('Kaydetmeden kapat', { tur: 'sade', tikla: function () { gelen = null; ciz(); } })));
    kart.appendChild(el('p', { class: 'ikincil' }, 'Kaydetmezseniz sayfayı kapattığınızda özet bu cihazda kalmaz.'));
    return kart;
  }

  /* ---------- karşılama (henüz kayıtlı çocuk yok) ---------- */
  function karsilama() {
    function madde(sim) { return function (m) { return el('li', ui.simge(sim, { boyut: 20 }), el('span', m)); }; }
    return el('div', { class: 'vl-karsilama' }, ui.sutunlu([
      el('section', { class: 'kart' }, ui.baslik('kalp', 'Hoş geldiniz'),
        el('p', 'Çocuğunuzun kendi seçip sizinle paylaştığı haftalık özeti gösterir; canlı izleme yapmaz.'),
        guvenSatiri(),
        el('h3', 'Nasıl bağlanılır?'),
        el('ol', { class: 'adimlar' },
          el('li', el('span', 'Çocuğunuz masasında “Paylaş › Velime” ile bir bağlantı üretir.')),
          el('li', el('span', 'Bağlantıyı size mesaj, e-posta ya da karekodla gönderir.')),
          el('li', el('span', 'Açarsınız; özet burada görünür. İsterseniz kaydedersiniz.'))),
        ui.neden(null, 'Her bağlantı o haftanın anlık görüntüsüdür ve kendiliğinden güncellenmez; çocuğunuz her hafta yenisini gönderir.', { ad: 'Özet kendiliğinden güncellenir mi?' })),
      baglantiEkleKart('Elinizde bir bağlantı varsa'),
      el('section', { class: 'kart' }, ui.baslik('goz', 'Neyi görürsünüz?'),
        el('ul', { class: 'madde-liste' }, ['Çalışılan günler ve kabaca süre', 'Dinlenme günleri', 'Ders süreleri ve konu ilerlemesi', 'Çocuğunuz açtıysa: deneme gidişi, test toplamı, ek çalışma, dışarıdan ders süresi', 'Çocuğunuz açtıysa: sizden istediği destek ve Pazar 10 dakikası', 'Çocuğunuz isterse: takıldığı ek çalışma ve yazdığı kısa not', '18 yaşından küçükse: güçlü yanları ve ilgi alanları'].map(madde('tik'))),
        el('h3', 'Neyi görmezsiniz?'),
        el('ul', { class: 'madde-liste vl-gorunmez' }, ['Çalışma notlarını ve kişisel ayrıntıları (çocuğunuzun isteğiyle gelen kısa “takıldım” notu hariç)', 'Tek tek yanlışları ve test kayıtlarını', 'Saat saat ne zaman çalıştığını', 'Paylaşmayı seçmediği satırları'].map(madde('kilit'))),
        ui.neden(null, 'Göndermeden önce çocuğunuz, sizin göreceğiniz ekranı aynen görür. 18 yaşından küçükse uygulama, satırlara sizinle birlikte bakmasını ister. Dışarıdan derslerde hoca adı ve ders içeriği gitmez.', { ad: 'Çocuğum neyi gönderdiğini görür mü?' })),
      el('section', { class: 'kart' }, ui.baslik('yildiz', 'Ücretsiz, hesapsız, reklamsız'),
        el('p', 'Hesap açmazsınız, reklam görmezsiniz, ücret ödemezsiniz.'),
        ui.neden(null, 'Kayıtlar sizin cihazınızda saklanır. Masa çocuğunuzun yerine düşünmez ve soru çözmez; kendi başına düzenli çalışma alışkanlığı kazanmasına yardım eder. Sayfa bildirim göndermez; isterseniz özet kaydettikten sonra takviminize haftalık bir hatırlatma ekleyebilirsiniz.', { ad: 'Masa ne yapar, ne yapmaz?' })),
      el('section', { class: 'kart' }, ui.baslik('filiz', 'Çocuğunuz henüz kullanmıyorsa'),
        el('p', 'Masadayım; LGS, YKS, KPSS ve benzeri sınavlara hazırlananlar için bir çalışma takip uygulamasıdır.'),
        el('div', { class: 'dugmeler' }, el('a', { class: 'dugme ikinci', href: '../' }, 'Masadayım’ı aç'))),
      gizlilikKart()]));
  }

  /* ---------- çocuk görünümü ---------- */
  function guncelDegilKart(c, son) {
    var gun = OC.utGun(son);
    if (!T.gecerli(gun) || T.gunFark(T.bugun(), gun) < 7) return null;
    return el('section', { class: 'kart vl-bekleyen' }, ui.baslik('saat', 'Bu haftanın özeti gelmedi'),
      ui.kutu('ipucu', 'Son özet ' + T.trTarih(gun, { yil: true }), 'Çocuğunuzdan yeni özet isteyebilirsiniz.', { neden: 'Özetin gelmemiş olması çalışılmadığı anlamına gelmez; yalnızca yeni bir bağlantı gönderilmemiştir.', nedenAd: 'Bu ne anlama gelir?' }));
  }
  function ozetBolumu(c, L, o) {
    var k = el('div', { class: 'yigin genis' });
    if (L.length > 1) {
      var sec = ui.secim({ etiket: 'Gösterilen hafta', secili: o.ut, secenekler: L.slice().reverse().map(function (x) { return { deger: x.ut, ad: OC.haftaAd(x.hb) + ' haftası' }; }),
        degisti: function (v) { gosterilen = v; odakIste = '[data-vl-hafta]'; ciz(); } });
      sec.setAttribute('data-vl-hafta', '');
      k.appendChild(el('div', { class: 'vl-hafta' }, ui.alan('Gösterilen hafta', sec)));
    }
    var goster = o;
    if (c.etiket) { goster = JSON.parse(JSON.stringify(o)); goster.a = String(c.etiket).slice(0, 30); }
    OC(k, goster, { kim: 'veli' });
    return k;
  }
  /* eski: son özet bir haftadan eskiyse özete göre soru seçilmez (bayat veriye dayanan soru yanlış yere dokunur). */
  function sohbetKart(o, eski) {
    if (eski) o = { v: 1, tip: 'ozet', hb: T.haftaBasi(), ut: new Date().toISOString() };
    return el('section', { class: 'kart vl-sohbet' }, ui.baslik('konus', 'Çocuğunuzla konuşurken'),
      el('p', 'Rakamı sormak yerine bu sorulardan biriyle başlayın.'),
      el('ul', { class: 'vl-sorular' }, sohbetSorulari(o).map(function (s) { return el('li', '“' + s + '”'); })),
      pazarSorulari(o),
      ui.neden(null, 'Amaç sorgulamak değil, dinlemektir; kendi cümlenizle sormanız en iyisidir. Sık sorgulanmak ve başkalarıyla kıyaslanmak çoğu çocukta kaygıyı artırır; ilgi ve güven çalışmayı kolaylaştırır.', { ad: 'Neden rakamı sormuyoruz?' }));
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
    if (L.length < 2) {
      kart.appendChild(el('p', { class: 'ikincil' }, 'Gidiş, ikinci haftanın özeti kaydedilince burada görünür. Şimdilik kayıtlı bir hafta var.'));
      return kart;
    }
    // Son 6 takvim haftası (ilk kayıtlı haftadan önceki haftalar çizilmez); özeti gelmeyen hafta boş bırakılır.
    var sonHb = L[L.length - 1].hb, ilkHb = L[0].hb, haftalar = [], i;
    for (i = 5; i >= 0; i--) { var hb = T.ekle(sonHb, -7 * i); if (hb >= ilkHb) haftalar.push(hb); }
    var harita = {};
    L.forEach(function (o) { harita[o.hb] = o; });
    var veri = haftalar.map(function (hb) {
      var o = harita[hb], d = T.cozumle(hb), ad = d.getDate() + '.' + iki(d.getMonth() + 1), uzun = OC.haftaAd(hb) + ' haftası';
      if (!o) return { ad: ad, uzunAd: uzun + ' (özet gelmedi)', deger: 0, tur: 'bos', not: '–' };
      var top = OC.toplamDk(o);
      if (top === null) return { ad: ad, uzunAd: uzun + ' (süre paylaşılmadı)', deger: 0, tur: 'bos', not: '–' };
      return { ad: ad, uzunAd: uzun + (yarim(o) ? ' (hafta bitmeden hazırlandı)' : ''), deger: Math.round(top / 6) / 10, tur: hb === sonHb ? 'vurgu' : null };
    });
    var yarimlar = L.filter(function (o) { return haftalar.indexOf(o.hb) >= 0 && OC.toplamDk(o) !== null && yarim(o); });
    kart.appendChild(ui.cubukGrafik({ baslik: 'Haftalık toplam çalışma (saat)', birim: 'saat', veri: veri, degerYaz: function (v) { return ui.sayi(v); },
      ozet: 'Altındaki tarih haftanın Pazartesi günüdür.' + (veri.some(function (v) { return v.tur === 'bos'; }) ? ' “–” olan haftada özet gelmemiş ya da süre paylaşılmamıştır; bu, çalışılmadığı anlamına gelmez.' : '')
        + (yarimlar.length ? ' ' + yarimlar.map(function (o) { return OC.haftaAd(o.hb); }).join('; ') + ' haftasının özeti hafta bitmeden hazırlandı; o haftanın toplamı eksik olabilir, öbür haftalarla yan yana okunmaz.' : '') }));
    var t = ui.tablo({ baslik: 'Kayıtlı haftalar', basliklar: ['Hafta', { ad: 'Çalışılan gün', sayi: true }, { ad: 'Toplam süre', sayi: true }],
      satirlar: L.slice().reverse().map(function (o) {
        var top = OC.toplamDk(o);
        return [OC.haftaAd(o.hb) + (top !== null && yarim(o) ? ' (hafta bitmeden)' : ''), top === null ? 'paylaşılmadı' : String(o.sr != null ? o.sr : o.g.filter(function (x) { return x > 0; }).length), top === null ? 'paylaşılmadı' : T.dkYaz(top)];
      }) });
    t.firstChild.classList.add('yigilir');
    kart.appendChild(t);
    kart.appendChild(el('p', { class: 'ikincil' }, 'Bir haftalık iniş çıkış olağandır; birkaç haftanın yönü daha çok şey söyler. Bu cihazda en çok ' + EN_COK_OZET + ' hafta saklanır.'));
    return kart;
  }
  function rehberKart() {
    function madde(m) { return el('li', ui.simge('tik', { boyut: 20 }), el('span', m)); }
    return el('section', { class: 'kart' }, ui.baslik('kitap', 'Özeti okurken'),
      ui.akordeon('Bu özeti nasıl okumalı?', el('ul', { class: 'madde-liste' },
        madde('Buradaki süreler çocuğunuzun uygulamaya kendi girdiği kayıtlardır. Okuldaki ders, etüt ya da kaydetmeyi unuttuğu çalışma burada görünmez; az görünen bir gün, az çalışılmış gün demek değildir.'),
        madde('Süre tek başına başarı göstergesi değildir. Düzen, dinlenme ve konuların ilerlemesi birlikte anlam taşır.'),
        madde('Dinlenme günü planın parçasıdır; boş geçmiş gün gibi okunmaz.'),
        madde('Bir haftalık düşüş alarm değildir. Sınav haftası, hastalık ya da yorgunluk olabilir; birkaç haftanın yönüne bakın.'),
        madde('Karşılaştırma yapmayın: kardeş, arkadaş ya da sınıf ortalaması çocuğunuzun kendi yolunu göstermez.'),
        madde('Paylaşılmayan satırı sorgulamak yerine paylaşılan için teşekkür etmek, bir sonraki özetin gelmesini kolaylaştırır.'))),
      ui.akordeon('Ne zaman destek istemeli?', [
        el('p', 'Birkaç haftadır süren isteksizlik, uyku ya da iştah düzeninde belirgin değişiklik, sürekli gerginlik ya da içe kapanma fark ederseniz okulun rehber öğretmeniyle (rehberlik servisi) görüşmek iyi bir ilk adımdır.'),
        el('p', { class: 'ikincil' }, 'Bu sayfa yalnız çalışma kayıtlarını gösterir; sağlıkla ilgili bir değerlendirme yapmaz.')]));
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
      kart.appendChild(el('div', { class: 'form-izgara' }, ui.alan('Önerdiğiniz gün', tarih, { ipucu: 'Bugün ya da sonraki bir gün' }),
        ui.dugme('Öneri bağlantısı hazırla', { tur: 'ikinci', tikla: function () {
          var v = tarih.value;
          if (!T.gecerli(v) || v < bugun) { hata.textContent = 'Bugün ya da sonraki bir günü seçin.'; hata.hidden = false; tarih.focus(); return; }
          var n;
          try { n = P.oneriUret({ k: c.kimlik, tarih: v }); } catch (e) { hata.textContent = (e && e.mesaj) || 'Öneri hazırlanamadı.'; hata.hidden = false; return; }
          P.kodla(n).then(function (kod) {
            oneriSonuc = { kimlik: c.kimlik, tarih: v, baglanti: P.baglanti('oneri', kod) };
            return V.degistir('veli_ayar', function (a) {
              if (!Array.isArray(a.oneriler)) a.oneriler = [];
              a.oneriler.push({ kimlik: c.kimlik, tarih: v, zaman: new Date().toISOString() });
              if (a.oneriler.length > 30) a.oneriler.splice(0, a.oneriler.length - 30);
            }, {});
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
    V.degistir('veli_ayar', function (a) { a.oneriler = (a.oneriler || []).filter(function (y) { return y !== x; }); }, {}).then(function () {
      ciz();
      ui.bildir('Öneri listeden kaldırıldı.', { geriAl: function () { V.degistir('veli_ayar', function (a) { if (!Array.isArray(a.oneriler)) a.oneriler = []; a.oneriler.push(x); }, {}).then(ciz); } });
    });
  }
  function hatirlatmaKart() {
    var saat = ui.girdi({ tur: 'time', deger: ayar().hatirlatmaSaat || '19:00' });
    return el('section', { class: 'kart' }, ui.baslik('zil', 'Pazar akşamı hatırlatması'),
      el('p', 'Sayfa bildirim gönderemez; takviminize her Pazar tekrar eden bir hatırlatma ekleyebilirsiniz.'),
      el('div', { class: 'form-izgara' }, ui.alan('Hatırlatma saati', saat, { ipucu: 'Her Pazar, cihazınızın saatiyle' }),
        ui.dugme('Takvime haftalık hatırlatma ekle', { tur: 'ikinci', simge: 'takvim', tikla: function () {
          var v = /^([01]\d|2[0-3]):[0-5]\d$/.test(saat.value) ? saat.value : '19:00';
          ayarKoy('hatirlatmaSaat', v);
          ui.dosyaIndir('kahyon-haftalik-ozet.ics', icsHaftalik(v), 'text/calendar');
          ui.bildir('Takvim dosyası indirildi. Dosyayı açıp takviminize ekleyin.');
        } })),
      ui.neden(null, 'İnen dosyayı açtığınızda takvim uygulamanız etkinliği eklemeyi önerir. Hatırlatmayı kaldırmak için etkinliği takviminizden silmeniz yeterlidir.', { ad: 'Nasıl eklenir, nasıl kaldırılır?' }));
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
      return t.tarih ? T.trTarih(t.tarih, { yil: true, gun: true }) + (kalan != null ? ' · ' + (kalan === 0 ? 'bugün' : kalan + ' gün var') : '') : 'açıklanınca eklenecek';
    }
    function tanim(satirlar) { return el('dl', { class: 'vl-tanim' }, satirlar.map(function (s) { return el('div', el('dt', s[0]), el('dd', s[1])); })); }
    function ortakSatirlar(t) {
      var satirlar = [['Başvuru', aralik(t.basvuru) || 'kılavuzda yok; açıklanınca eklenecek']];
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
    if (!liste.length) kart.appendChild(el('p', { class: 'ikincil' }, 'Önümüzdeki dönem için kayıtlı tarih yok; açıklanınca eklenecek.'));
    else {
      kart.appendChild(el('div', { class: 'vl-sinavlar' }, G.slice(0, 3).map(oge)));
      if (G.length > 3) kart.appendChild(ui.akordeon('Sonraki tarihler', el('div', { class: 'vl-sinavlar' }, G.slice(3).map(oge))));
    }
    var olayVar = sinavOlaylari(prog).length > 0;
    var kaynak = liste.map(function (t) { return t.kaynak; }).filter(function (k) { return typeof k === 'string' && /^https:\/\//.test(k); })[0];
    kart.appendChild(el('div', { class: 'dugmeler' },
      olayVar ? ui.dugme('Tarihleri takvime ekle', { tur: 'ikinci', simge: 'takvim', tikla: function () {
        var ics = icsSinav(prog);
        if (!ics) return;
        ui.dosyaIndir('kahyon-sinav-takvimi-' + String(prog.kod).replace(/[^a-z0-9-]/gi, '') + '.ics', ics, 'text/calendar');
        ui.bildir('Takvim dosyası indirildi. Dosyayı açıp takviminize ekleyin.');
      } }) : null,
      kaynak ? el('a', { class: 'dugme sade', href: kaynak, target: '_blank', rel: 'noopener noreferrer' }, 'Resmî takvimi aç') : null));
    kart.appendChild(el('p', { class: 'ikincil' }, 'Tarihler kurumun yayımladığı takvimden alınmıştır; değişirse kurumun duyurusu geçerlidir. Başvuruyu çocuğunuzla birlikte, resmî sayfadan yaparsınız.'));
    return kart;
  }

  function cocukGorunumu() {
    var L0 = cocuklar(), c = secili(), kok = el('div', { class: 'yigin genis' });
    if (L0.length > 1) {
      kok.appendChild(el('div', { class: 'vl-cocuklar' }, ui.alan('Hangi çocuğunuz?', ui.cipSecim({ etiket: 'Çocuk seçimi', secili: c.kimlik,
        secenekler: L0.map(function (x) { return { deger: x.kimlik, ad: cocukAd(x) }; }),
        degisti: function (v) { if (!v) return; gosterilen = null; oneriSonuc = null; ayarKoy('secili', v).then(function () { ciz(); }); } }))));
    }
    var L = ozetleri(c), sol = el('div', { class: 'yigin genis' }), sag = el('div', { class: 'yigin genis' });
    if (!L.length) {
      sol.appendChild(el('section', { class: 'kart' }, ui.davet({ simge: 'paylas', metin: cocukAd(c) + ' için kayıtlı özet yok; yeni bağlantı gelince burada görünür.',
        eylem: { ad: 'Bağlantı yapıştır', simge: 'baglanti', tikla: function () { var y = kap.querySelector('[data-vl-yapistir]'); if (y) { y.focus(); y.scrollIntoView({ block: 'center' }); } } } })));
    } else {
      var son = L[L.length - 1], o = son, i;
      for (i = 0; i < L.length; i++) if (L[i].ut === gosterilen) o = L[i];
      var g = guncelDegilKart(c, son);
      if (g) sol.appendChild(g);
      sol.appendChild(ozetBolumu(c, L, o));
      sol.appendChild(sohbetKart(son, !!g));
      sol.appendChild(gidisKart(L));
      sag.appendChild(rehberKart());
      sag.appendChild(oneriKart(c));
      sag.appendChild(hatirlatmaKart());
      sag.appendChild(sinavKart(c));
    }
    sag.appendChild(baglantiEkleKart());
    sag.appendChild(gizlilikKart());
    kok.appendChild(el('div', { class: 'izgara iki vl-ana' }, sol, sag));
    return kok;
  }

  /* ---------- ayarlar ---------- */
  function cocukKaldir(c) {
    ui.onayla({ siz: true, baslik: cocukAd(c) + ' listeden kaldırılsın mı?', metin: 'Bu cihazda saklanan ' + ozetleri(c).length + ' haftalık özet silinir. Çocuğunuzun kendi kayıtlarına dokunulmaz.', evet: 'Kaldır', hayir: 'Vazgeç', tehlike: true }).then(function (evet) {
      if (!evet) return;
      var sira = cocuklar().indexOf(c);
      V.degistir('veli_ogrenciler', function (L) { var i = L.indexOf(c); if (i >= 0) L.splice(i, 1); }, []).then(function () {
        ciz();
        ui.bildir(cocukAd(c) + ' listeden kaldırıldı.', { geriAl: function () {
          V.degistir('veli_ogrenciler', function (L) { L.splice(Math.max(0, Math.min(sira, L.length)), 0, c); }, []).then(ciz);
        } });
      });
    });
  }
  function adDuzenle(c) {
    var g = ui.girdi({ deger: c.etiket || '', en: 30, yer: c.takmaAd || 'Listede görünecek ad' });
    ui.pencere({ baslik: 'Bu cihazdaki ad', icerik: [ui.alan('Listede görünecek ad', g, { ipucu: 'Yalnız sizin cihazınızda görünür; boş bırakırsanız çocuğunuzun yazdığı takma ad kullanılır.' })],
      eylemler: [{ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
        var v = g.value.replace(/\s+/g, ' ').trim().slice(0, 30);
        return V.degistir('veli_ogrenciler', function (L) { L.forEach(function (x) { if (x && x.kimlik === c.kimlik) x.etiket = v; }); }, []).then(function () { ciz(); });
      } }] });
  }
  function yedekIndir() {
    // Yalnız veli kayıtları: aynı tarayıcıyı kullanan öğrencinin notları ve kayıtları velinin dosyasına girmez.
    var y = V.disaAktar(), veri = {};
    Object.keys(y.veri || {}).forEach(function (ad) { if (ad.indexOf('veli_') === 0) veri[ad] = y.veri[ad]; });
    y.veri = veri;
    ui.dosyaIndir('kahyon-veli-yedek-' + T.bugun() + '.json', JSON.stringify(y), 'application/json');
    ui.bildir('Yedek dosyası indirildi.');
  }
  /* Yedekten yalnız veli kayıtları alınır ve var olanlarla birleştirilir (aynı cihazı kullanan öğrencinin kayıtlarına dokunulmaz). */
  function yedekYukle() {
    ui.dosyaSec({ kabul: '.json,application/json' }).then(function (d) {
      if (!d) return;
      var n, gelenler, eklenen = 0;
      try { n = JSON.parse(d.metin); V.dogrula(n); } catch (e) { ui.bildir((e && e.message && /yedek/i.test(e.message)) ? e.message : 'Bu dosya okunamadı; Masadayım yedeği olmayabilir.', { tur: 'uyari' }); return; }
      gelenler = Array.isArray(n.veri.veli_ogrenciler) ? n.veri.veli_ogrenciler : [];
      return V.degistir('veli_ogrenciler', function (L) {
        gelenler.forEach(function (c) {
          if (!c || !Array.isArray(c.ozetler)) return;
          c.ozetler.forEach(function (ham) {
            var o;
            try { o = P.dogrula(ham); } catch (e) { return; }
            if (o.tip !== 'ozet' || o.k !== c.kimlik) return;
            var r = ozetIsle(L, o);
            if (r === 'yeni' || r === 'guncel') eklenen++;
          });
          if (typeof c.etiket === 'string' && c.etiket) L.forEach(function (x) { if (x.kimlik === c.kimlik && !x.etiket) x.etiket = c.etiket.replace(/\s+/g, ' ').trim().slice(0, 30); });
        });
      }, []).then(function () { ciz(); ui.bildir(eklenen ? 'Yedekten ' + eklenen + ' haftalık özet eklendi.' : 'Yedekte bu cihazda olmayan veli kaydı bulunamadı.'); });
    }, function () { ui.bildir('Dosya okunamadı.', { tur: 'uyari' }); });
  }
  function hepsiniSil() {
    ui.onayla({ siz: true, baslik: 'Bütün veli kayıtları silinsin mi?', metin: 'Bu cihazdaki bütün çocukların kayıtlı özetleri, hazırladığınız öneriler ve veli ayarları silinir. Bu işlem geri alınamaz; önce yedek indirebilirsiniz.', evet: 'Hepsini sil', hayir: 'Vazgeç', tehlike: true, yazarak: 'SİL' }).then(function (evet) {
      if (!evet) return;
      gelen = null; gelenHata = null; gosterilen = null; oneriSonuc = null;
      Promise.all([V.koy('veli_ogrenciler', undefined), V.koy('veli_ayar', undefined)]).then(function () {
        V.temaUygula(); adresTemizle('#/'); ciz(); window.scrollTo(0, 0); ui.bildir('Veli kayıtları silindi.');
      });
    });
  }
  function ayarlarGorunumu() {
    var a = ayar(), L = cocuklar();
    var sol = el('div', { class: 'yigin genis' }), sag = el('div', { class: 'yigin genis' });
    var cocukKart = el('section', { class: 'kart' }, ui.baslik('kisi', 'Kayıtlı çocuklar'));
    if (!L.length) cocukKart.appendChild(ui.davet({ simge: 'paylas', metin: 'Henüz kayıtlı özet yok.', eylem: { ad: 'Özete dön', simge: 'oksol', tikla: function () { window.location.hash = '#/'; } } }));
    else cocukKart.appendChild(el('div', { class: 'liste' }, L.map(function (c) {
      var n = ozetleri(c).length;
      return el('div', { class: 'satir vl-cocuk-satir' },
        el('span', { class: 'satir-simge' }, ui.simge('kisi')),
        el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, cocukAd(c)), el('span', { class: 'satir-alt' }, n + ' haftalık özet kayıtlı' + (c.etiket && c.takmaAd ? ' · takma adı: ' + c.takmaAd : ''))),
        el('span', { class: 'dugmeler' },
          ui.dugme('Adı düzenle', { tur: 'sade', simge: 'kalem', tikla: function () { adDuzenle(c); } }),
          ui.dugme('Kaldır', { tur: 'sade', simge: 'cop', etiket: cocukAd(c) + ' kaydını kaldır', tikla: function () { cocukKaldir(c); } })));
    })));
    if (L.length) cocukKart.appendChild(ui.neden(null, 'Kaldırmak yalnız bu cihazdaki özetleri siler. Çocuğunuz daha önce gönderdiği özetlerin silinmesini isterse bu düğmeyi kullanabilirsiniz.', { ad: '“Kaldır” ne yapar?' }));
    sol.appendChild(cocukKart);
    sol.appendChild(el('section', { class: 'kart' }, ui.baslik('gunes', 'Görünüm'),
      ui.alan('Tema', ui.cipSecim({ etiket: 'Tema', secili: a.tema || V.hizli.al('tema', 'oto'),
        secenekler: [{ deger: 'oto', ad: 'Cihaza uy' }, { deger: 'acik', ad: 'Açık' }, { deger: 'koyu', ad: 'Koyu' }],
        degisti: function (v) { if (v) ayarKoy('tema', v).then(temaUygula); } }), { ipucu: 'Yalnız veli sayfasını değiştirir.' }),
      ui.renkSecim && V.renkAl ? el('div', { class: 'alan' },
        el('span', { class: 'alan-etiket' }, 'Renk'),
        ui.renkSecim({ etiket: 'Renk', secili: a.renk || V.renkAl(), degisti: function (v) { if (v) ayarKoy('renk', v).then(temaUygula); } }),
        el('span', { class: 'alan-ipucu' }, 'Yalnız veli sayfasını değiştirir.')) : null));
    sag.appendChild(el('section', { class: 'kart' }, ui.baslik('indir', 'Yedek'),
      el('p', 'Kayıtlı özetler yalnız bu cihazda durur; kaybolmasın diye yedek indirebilirsiniz.'),
      el('div', { class: 'dugmeler' }, ui.dugme('Yedek dosyası indir', { tur: 'ikinci', simge: 'indir', tikla: yedekIndir }), ui.dugme('Yedekten geri yükle', { tur: 'sade', simge: 'yukle', tikla: yedekYukle })),
      ui.neden(null, 'Yedek dosyası yalnız veli kayıtlarını içerir (kayıtlı özetler ve ayarlarınız). Geri yüklerken var olanlarla birleştirilir; aynı tarayıcıyı kullanan öğrencinin kayıtlarına dokunulmaz.', { ad: 'Yedekte ne var?' })));
    sag.appendChild(el('section', { class: 'kart' }, ui.baslik('cop', 'Kayıtları sil'),
      el('p', 'Bu cihazdaki bütün veli kayıtlarını siler; öğrencinin kendi kayıtlarına dokunulmaz.'),
      el('div', { class: 'dugmeler' }, ui.dugme('Bütün veli kayıtlarını sil', { tur: 'tehlike', simge: 'cop', tikla: hepsiniSil }))));
    sag.appendChild(gizlilikKart());
    return el('div', { class: 'yigin genis' },
      el('div', el('a', { class: 'dugme sade', href: '#/' }, ui.simge('oksol', { boyut: 20 }), 'Özete dön')),
      ui.sutunlu([].slice.call(sol.children).concat([].slice.call(sag.children))));
  }

  /* ---------- sayfa ---------- */
  function rota() { return /^#\/ayarlar/.test(window.location.hash || '') ? 'ayarlar' : 'ana'; }
  function altBilgi() {
    var alt = document.getElementById('vlAlt');
    if (!alt || alt.firstChild) return;
    alt.appendChild(el('div', { class: 'vl-alt-ic' },
      el('p', 'Özet, öğrenci yeni bağlantı paylaştıkça güncellenir. Otomatik güncellemenin Ocak ayında sunucumuzla gelmesini hedefliyoruz.'),
      el('p', 'Mesajlaşma ve kurum paneli bilinçli olarak yok: çocukların güvenliği için iletişim sizin kendi kanallarınızda kalır.'),
      el('nav', { class: 'vl-alt-baglar', 'aria-label': 'Diğer sayfalar' },
        el('a', { href: '../nasil/#veli' }, 'Nasıl kullanılır?'),
        el('a', { href: '../' }, 'Öğrenci misin? Masadayım'),
        el('a', { href: '../ogretmen/' }, 'Öğretmen misiniz?'),
        el('a', { href: '../yenilikler/' }, 'Yenilikler ve bilinen sorunlar'),
        ui.dugme('Hakkında', { tur: 'sade', tikla: function () { if (CM.karsilama) CM.karsilama.ac({ rol: 'veli', son: 'Kapat' }); } }),
        ui.dugme('Bize yaz', { tur: 'sade', tikla: function () { if (CM.sorun) CM.sorun.ac({ ekran: 'veli', kucuk: false }); else ui.oneriAc({ rol: 'Veli', ekran: rota() === 'ayarlar' ? 'Ayarlar' : 'Özet', siz: true }); } })),
      el('p', { class: 'ikincil' }, 'Masadayım · Bir Kahyon projesi · reklamsız · sürüm ' + (CM.SURUM_AD || ''))));
  }
  function ciz() {
    var r = rota(), y = window.scrollY;
    ui.bosalt(kap);
    var ayarDugme = document.getElementById('vlAyarDugme');
    if (ayarDugme) { if (r === 'ayarlar') ayarDugme.setAttribute('aria-current', 'page'); else ayarDugme.removeAttribute('aria-current'); }
    baslikEl.textContent = r === 'ayarlar' ? 'Veli ayarları' : 'Veli sayfası';
    var eskiYardim = document.getElementById('vlYardim'), yeniYardim = ui.yardim ? ui.yardim(r === 'ayarlar' ? 'veliayar' : 'veli') : null;
    if (eskiYardim && eskiYardim.parentNode) eskiYardim.parentNode.removeChild(eskiYardim);
    if (yeniYardim && baslikEl.parentNode) { yeniYardim.id = 'vlYardim'; baslikEl.parentNode.appendChild(yeniYardim); }
    document.title = (r === 'ayarlar' ? 'Ayarlar · ' : '') + 'Veli sayfası · Masadayım (Kahyon)';
    if (r === 'ayarlar') kap.appendChild(ayarlarGorunumu());
    else {
      var g = gelenKart();
      if (g) kap.appendChild(g);
      if (gelen) {
        // Kaydedilmeden önce de özet görülebilir.
        var onizle = el('div', { class: 'vl-gelen-ozet' });
        OC(onizle, gelen.ozet, { kim: 'veli' });
        kap.appendChild(onizle);
        kap.appendChild(sohbetKart(gelen.ozet));
        if (cocuklar().length) kap.appendChild(ui.akordeon('Kayıtlı özetleri göster', cocukGorunumu()));
        else kap.appendChild(gizlilikKart());
      } else if (cocuklar().length) kap.appendChild(cocukGorunumu());
      else kap.appendChild(karsilama());
    }
    altBilgi();
    window.scrollTo(0, y);
    if (odakIste) {
      var hedef = kap.querySelector(odakIste); odakIste = null;
      if (hedef) { try { hedef.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
    }
  }
  function yaziliyor() { var a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); }

  function basla() {
    kap = document.getElementById('vlKap'); baslikEl = document.getElementById('vlBaslik');
    if (!kap || !baslikEl) return;
    var ilk = null;
    Promise.all([V.hazirla(), CM.sinav && CM.sinav.yukle ? CM.sinav.yukle() : null]).then(function () {
      temaUygula();
      ilk = gelenOku();
      return ilk;
    }).then(function () {
      if (ilk) odakIste = '[data-vl-odak]';
      ciz();
      window.addEventListener('hashchange', function () {
        var g = gelenOku();
        if (g) g.then(function () { odakIste = '[data-vl-odak]'; ciz(); window.scrollTo(0, 0); });
        else { ciz(); window.scrollTo(0, 0); try { baslikEl.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      });
      V.dinle(function (ad, b) {
        if (!b || !b.dis) return;
        if (ad === 'veli_ayar' || ad === '*') temaUygula();
        if (ad !== '*' && ad.indexOf('veli_') !== 0) return;
        if (!ui.pencereAcik() && !yaziliyor()) ciz();
      });
      if (window.matchMedia) { try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', temaUygula); } catch (e) { /* eski tarayıcı */ } }
      if (!V.kalici) ui.bildir('Bu tarayıcı kayıtları saklayamıyor (gizli sekme olabilir). Sayfayı kapatınca kaydettiğiniz özetler gider.', { tur: 'uyari', sure: 0 });
    });
  }

  CM.veli = { icsHaftalik: icsHaftalik, icsSinav: icsSinav, icsKatla: icsKatla, sinavOlaylari: sinavOlaylari, sohbetSorulari: sohbetSorulari };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', basla); else basla();
})();
