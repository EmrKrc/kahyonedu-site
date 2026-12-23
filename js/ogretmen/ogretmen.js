/* Kahyon Çalışma Masası · öğretmen ekranı (ogretmen/index.html)
   Sunucu yok: öğrenci kendi masasından "Paylaş → Öğretmenime" ile özet bağlantısı üretir (…/ogretmen/#p=<kod>);
   öğretmen açar, sınıfına ekler. Veriler yalnız bu cihazda, `ogr_siniflar` koleksiyonunda durur:
   [{id, ad, program, ogretmen, olusturma,
     ogrenciler:[{kimlik, takmaAd, ad (öğretmenin verdiği ad), ozetler:[özet v1; hafta başına bir tane, son 12], not, eklenme, gorusme:{tarih}}],
     odevler:[{id, baslik, ders, dersAd, konu, konuAd, soru, dk, sonTarih, olusturma, duzeltme, kod,
               alicilar?:[öğrenci kimliği] (yoksa sınıfın tümü; eski kayıtlar böyledir)}]}]
   19.12: "Örnekle gez" (#/ornek…) uydurma bir sınıfı aynı ekranlarla çizer; yazmalar bellekte kalır, cihaza hiçbir şey kaydedilmez.
   Hazır şablonlar koddadır; öğretmenin kendi şablonları yalnız bu cihazın iç kaydında (V.ic 'ogrSablonlar') durur.
   22.12: yeni öğretmen alanları `ogr_ayar`a ve `ogr_siniflar`a KONMAZ (eski sürümün açık sekmesi onları bütün olarak yazar, yeni alanı siler);
   ayrı koleksiyonda durur: `ogr_ek` = { _iz: 1, '.ayar': { adGizle: true, ortakSoruldu: 'YYYY-AA-GG',
     denemeler: [{bas: 'YYYY-AA-GG', kod | metin, konu?, haftalar: [{hb, d: 1|0}], karar: '' | 'surdur' | 'degistir' | 'birak', not, kapali?: 1}] } }. '.ayar' öğrenci kimliği olamaz (kimlikte nokta yoktur).
   Yedeğe girer, "hepsini sil" ile silinir. Yazım ortak işlevden geçer (ortakrol.js `ek`; iz koleksiyonu `ogr_siniflar`): eski sürümlü sekme bütün öğretmen
   kayıtlarını silerse (yalnız `ogr_siniflar`ı siler) geride kalan ek kayıt açılışta silinir; silinen geri gelmez.
   Bağlantıdan gelen veri güvenilmezdir: yalnız CM.paylasim.coz() çıktısı kullanılır, ekrana yalnız metin olarak yazılır. */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, V = CM.veri, P = CM.paylasim, S = CM.sinav, T = ui.tarih;
  var KOL = 'ogr_siniflar', EN_COK_OZET = 104, GORUSME_SUS = 21;
  var D_KIMLIK = /^[A-Za-z0-9_-]{1,40}$/, D_KOD = /^[A-Za-z0-9_.-]{1,40}$/;
  var kap = null, sonRota = '', siralama = 'ad', bekleyen = null, bekleBurada = false;   // bekleBurada: iPhone tarayıcısında "Şimdilik burada sakla" dendi (bekleyen özetler için bir kez sorulur)
  var ornekL = null;   // örnek modundaki sınıf listesi (yalnız bellekte)
  var EK = 'ogr_ek', EK_AYAR = '.ayar', gizliOrnek = false;
  var EKK = CM.ortakRol && CM.ortakRol.ek ? CM.ortakRol.ek(EK, KOL, []) : null;   // yoksa (önbellekte eski dosyalar) yalnız "Adları gizle" eski yoldan yazılır; yeni alanlar yazılmaz
  /* Ortak ekran kilidi (kilit.js): öğretmen ekranının kendi anahtarıyla. */
  CM.ogrKilit = CM.ekranKilit ? CM.ekranKilit({ kimlik: '_ogr', K: V.kisi.ozelKilit, yer: 'Öğretmen ekranı',
    kayitlar: 'bütün öğretmen kayıtlarınız (sınıflar, öğrenci özetleri, notlar, ek çalışma listeleri, ders denemeleriniz)', kayitKisa: 'öğretmen kayıtları',
    sil: function () { return tumunuSil(); }, yenile: function () { window.location.hash = '#/'; ciz(); },
    yollar: [['../?masa', 'Çalışma masasına geç'], ['../veli/', 'Veli sayfası'], ['../?tanitim', 'Ana sayfa']] }) : null;

  /* ================= küçük yardımcılar ================= */
  function trIleti(e, yedek) { var m = e && e.message ? String(e.message) : ''; return m && /[çğıöşüÇĞİÖŞÜ]|yedek|dosya|kayıt/i.test(m) && !/quota|error|exception/i.test(m) ? m : yedek; }
  function ornekMi() { return /^#\/ornek(\/|$)/.test(window.location.hash || '') && !!CM.ornek; }
  function liste() {
    if (ornekMi()) { if (!ornekL) { try { ornekL = CM.ornek.sinif(); } catch (e) { ornekL = []; } } return ornekL; }
    ornekL = null;
    var L = V.al(KOL, []); return Array.isArray(L) ? L : [];
  }
  /* Örnek modunda hiçbir şey cihaza yazılmaz: değişiklik bellekteki örnek listede kalır. */
  function yaz() { return ornekMi() ? Promise.resolve() : V.koy(KOL, liste()).then(function (x) { swKur(); return x; }); }
  /* İnternetsiz açılış yalnız bu cihazda sınıf kaydı varsa kurulur (ilk ziyarette paket indirilmez). */
  function swKur() { var L = V.al(KOL, []); if (CM.swKaydet && Array.isArray(L) && L.length) CM.swKaydet(); }
  function ic(k, v) { if (arguments.length > 1) { if (ornekMi()) return undefined; var c = V.ic(k, v); if (k === 'ogrSablonlar' && !V.kalici && CM.kayitKoru && CM.kayitKoru.uyariCiz) CM.kayitKoru.uyariCiz(true); return c; } return V.ic(k); }
  function kopya(x) { return JSON.parse(JSON.stringify(x)); }
  /* "Geri al" düğmesi, bildirim dururken "Örnekle gez"e geçilmiş olsa da GERÇEK kayda uygulanır: önce örnekten çıkılır (liste() ve yaz() adrese bakar). */
  function geri(fn) { var gercek = !ornekMi(); return function () { if (gercek && ornekMi()) window.location.hash = '#/'; else if (!gercek && !ornekMi()) return; fn(); }; }   // örnekteki silmenin geri alınışı, örnekten çıkılmışsa gerçek kayda dokunmaz
  function sinifBul(id) { var L = liste(), i; for (i = 0; i < L.length; i++) if (L[i] && L[i].id === id) return L[i]; return null; }
  function ogrBul(s, k) { var i; for (i = 0; i < s.ogrenciler.length; i++) if (s.ogrenciler[i].kimlik === k) return s.ogrenciler[i]; return null; }
  /* "Adları gizle": açıkken ekranda, kopyada ve yazdırmada ad yerine sınıftaki sırası yazar ("Öğrenci 3"). Kayıt değişmez; yedek dosyası adları taşımayı sürdürür. */
  function ekAyar(k) { var e = V.al(EK, null), a = e && typeof e === 'object' && !Array.isArray(e) ? e[EK_AYAR] : null; return a && typeof a === 'object' ? a[k] : undefined; }
  function ekAyarYaz(k, v) {
    if (EKK) return EKK.koy(EK_AYAR, k, v);
    return V.degistir(EK, function (e) {
      if (!e || typeof e !== 'object' || Array.isArray(e)) e = {};
      if (!e[EK_AYAR] || typeof e[EK_AYAR] !== 'object') e[EK_AYAR] = {};
      if (v === undefined) delete e[EK_AYAR][k]; else e[EK_AYAR][k] = v;
      return e;
    }, {});
  }
  function adGizli() { return ornekMi() ? gizliOrnek : ekAyar('adGizle') === true; }
  /* Yeniden çizim basılan düğmeyi belgeden çıkarır; klavye ve ekran okuyucu yerini yitirmesin diye odak çizimden sonra adı verilen yere konur. */
  var odakIste = null;
  function odakVer(d) { setTimeout(function () { try { if (d && d.focus && document.contains(d)) d.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }, 0); }
  function adGizleYaz(v) { if (ornekMi()) { gizliOrnek = v; odakIste = 'gizle'; ciz(); return; } ekAyarYaz('adGizle', v).then(function () { odakIste = 'gizle'; ciz(); }); }
  function ogrSira(o) { var L = liste(), i, j; for (i = 0; i < L.length; i++) { j = L[i] && Array.isArray(L[i].ogrenciler) ? L[i].ogrenciler.indexOf(o) : -1; if (j >= 0) return j + 1; } return 0; }
  function gorunenAd(o) { if (adGizli()) { var n = ogrSira(o); return n ? 'Öğrenci ' + n : 'Öğrenci'; } return o.ad || o.takmaAd || 'Takma adsız öğrenci'; }
  function gelenAd(s, oz) { if (!adGizli()) return oz.a || 'Takma adsız öğrenci'; var o = s ? ogrBul(s, oz.k) : null; return o ? gorunenAd(o) : 'Yeni öğrenci'; }
  function sonOzet(o) { return o.ozetler.length ? o.ozetler[o.ozetler.length - 1] : null; }
  function topla(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function sure(oz) { return oz && Array.isArray(oz.g) ? topla(oz.g) : null; }
  /* Özeti olmayan öğrenci (ozetler: []) için oz null gelir: bozuk ya da eksik tek kayıt bütün ekranı kapatmasın. */
  function utMs(oz) { var m = oz ? Date.parse(oz.ut) : NaN; return isNaN(m) ? 0 : m; }
  function utGun(oz) { if (!oz) return ''; var m = utMs(oz); return m ? T.iso(new Date(m)) : oz.hb; }
  function sonOzetYazi(oz) { return oz && T.gecerli(utGun(oz)) ? T.trTarih(utGun(oz)) : 'Henüz özet yok'; }
  function ozetSira(a, b) { var x = a.oz ? utMs(a.oz) : Infinity, y = b.oz ? utMs(b.oz) : Infinity; return x === y ? 0 : x < y ? -1 : 1; }   // özeti olmayan sona
  function ozetYeniSira(a, b) { var x = a.oz ? utMs(a.oz) : -Infinity, y = b.oz ? utMs(b.oz) : -Infinity; return x === y ? 0 : x > y ? -1 : 1; }   // tablo: yeniden eskiye; özeti olmayan yine sona
  function guncelMi(oz) { return !!oz && oz.hb >= T.ekle(T.haftaBasi(), -7); }
  function haftaAd(hb) { return T.trTarih(hb, { kisa: true }) + ' haftası'; }
  function ort(a) { return a.length ? topla(a) / a.length : 0; }
  function ortanca(a) {
    if (!a.length) return null;
    var b = a.slice().sort(function (x, y) { return x - y; }), n = b.length;
    return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2;
  }
  function programAd(kod) { var p = kod ? S.program(kod) : null; return p ? (p.kisaAd || p.ad) : (kod || 'Sınav seçilmedi'); }
  function sinifDersleri(s) { var a = S.aktif({ program: s.program }); return a ? a.dersler : []; }
  function kirp(x, n) { x = String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n) : x; }
  function ikincil(m) { return el('span', { class: 'ikincil' }, m); }
  function noktala(x) { return /[.!?…]$/.test(x) ? x : x + '.'; }   // “Mert K.” ile biten cümlede çift nokta olmaz
  /* Uzun açıklama görünürde yer tutmaz: katlanır satırın içinde durur (görsel dil: tek cümle + ayrıntı). */
  function nedenKutu(ad, metin) { return ui.neden(null, metin, { ad: ad }); }
  function paylasilmadi() { return el('span', { class: 'ikincil' }, '–'); }   // satır özette yok: hücre çizgi olur, söz yazılmaz
  // Özet, haftası bitmeden mi hazırlandı? (hafta Pazartesi–Pazar; Pazar günü ve sonrası "tamam" sayılır)
  function yarimHafta(oz) { return !!oz && utGun(oz) < T.ekle(oz.hb, 6); }
  // Süre karşılaştırmasına girecek kadar ilerlemiş mi? (haftanın Cuma günü ya da sonrasında hazırlanmış)
  function olgun(oz) { return !!oz && utGun(oz) >= T.ekle(oz.hb, 4); }
  function yon(simdi, once) {
    if (simdi == null || once == null || !(once > 0)) return null;   // önceki hafta kaydı yoksa (boş ya da 0) yön söylenmez
    var esik = Math.max(Math.abs(once) * 0.1, 0.01);
    if (simdi > once + esik) return 'önceki haftadan fazla';
    if (simdi < once - esik) return 'önceki haftadan az';
    return 'benzer';
  }
  // Pencere kapanırken tarayıcı geçmişi bir adım geri alınır; hemen ardından gezinme ya da yeni pencere bununla yarışmasın.
  function sonra(fn) { setTimeout(fn, 90); }
  function fark(x) { x = Math.round(x * 100) / 100; return (x > 0 ? '+' : x < 0 ? '−' : '') + ui.sayi(Math.abs(x)); }
  function dkTek(dk) { return T.dkYaz(dk).replace(/ /g, '\u00a0'); }   // '4 sa 50 dk' satır sonunda bölünmez
  function saatYaz(dk) { return ui.sayi(Math.round(dk / 6) / 10); }   // 330 dk → '5,5'

  /* ================= özet ekleme ================= */
  // Sınıfa bir özeti işler. Aynı k = aynı öğrenci; hafta başına tek özet tutulur (aynı haftanın yenisi eskisinin yerine geçer).
  // Döner: 'yeni' (yeni öğrenci) | 'hafta' (yeni hafta) | 'guncel' (aynı haftanın yenisi) | 'var' (zaten ekli)
  function ozetIsle(s, oz, yedekten) {
    var o = ogrBul(s, oz.k), i;
    if (!o) {
      s.ogrenciler.push({ kimlik: oz.k, takmaAd: oz.a || '', ad: '', ozetler: [oz], not: '', eklenme: new Date().toISOString() });
      return 'yeni';
    }
    for (i = 0; i < o.ozetler.length; i++) {
      if (o.ozetler[i].hb === oz.hb) {
        // Dakika çözünürlüklü zaman damgası aynı kalsa bile içerik değiştiyse (ör. ek çalışma az önce bitti) yeni özet sayılır.
        if (utMs(oz) > utMs(o.ozetler[i]) || (oz.ut === o.ozetler[i].ut && JSON.stringify(oz) !== JSON.stringify(o.ozetler[i]))) { o.ozetler[i] = oz; adGuncelle(o); return 'guncel'; }
        return 'var';
      }
      if (o.ozetler[i].ut === oz.ut) return 'var';
    }
    o.ozetler.push(oz);
    o.ozetler.sort(function (a, b) { return a.hb < b.hb ? -1 : a.hb > b.hb ? 1 : 0; });
    if (!yedekten && o.ozetler.length > EN_COK_OZET) { ozetIsle.dusen = o.ozetler.shift(); if (ozetIsle.dusen === oz) return 'sigmadi'; }   // iki yıl; yedekten yüklerken sınır işlemez (22.12)
    adGuncelle(o);
    return 'hafta';
  }
  /* Güçlü yanlar ve ilgi alanları: yalnız öğrencinin EN SON özetinden. Öğrenci bölümü kapattıysa eski haftanınki gösterilmez. */
  function sonAlanli(o, alan) { var oz = o.ozetler[o.ozetler.length - 1]; return oz && Array.isArray(oz[alan]) && oz[alan].length ? oz : null; }
  function ilgiAdlari(o) {
    var oz = sonAlanli(o, 'il');
    return oz ? oz.il.map(function (k) { var a = P.ILGI.filter(function (x) { return x.kod === k; })[0]; return a ? a.ad : null; }).filter(Boolean) : [];
  }
  function adGuncelle(o) { var oz = sonOzet(o); if (oz && oz.a) o.takmaAd = oz.a; }

  // Karışık metinden (mesaj yığını) paylaşım kodlarını ayıklar; yinelenenler teke iner.
  function kodlariAyikla(metin) {
    var m = String(metin || '').match(/\d{1,4}\.[dj]\.[A-Za-z0-9_-]{12,}/g) || [], gorulen = {}, cikti = [];
    m.forEach(function (k) { if (!gorulen[k]) { gorulen[k] = true; cikti.push(k); } });
    return cikti;
  }
  function kodlariCoz(kodlar) {
    return Promise.all(kodlar.map(function (kod) {
      return P.coz(kod).then(function (n) {
        if (n.tip !== 'ozet') return { kod: kod, hata: 'Bu bir özet bağlantısı değil (ek çalışma ya da öneri bağlantısı).' };
        return { kod: kod, ozet: n };
      }, function (e) { return { kod: kod, hata: (e && e.mesaj) || 'Bu bağlantı okunamadı.' }; });
    }));
  }

  /* Veli için hazırlanan özet sınıfa eklenmez. Süzgeç yalnız yeni gelen bağlantı ve yapıştırma içindir; önceden eklenmiş özete ve yedekten gelene dokunulmaz. */
  function veliIcinMi(x) { return !!x.ozet && x.ozet.kime === 'v'; }
  function veliIletisi(n) {
    ui.pencere({ baslik: n > 1 ? 'Bu özetler veli için hazırlanmış' : 'Bu özet veli için hazırlanmış',
      icerik: el('p', 'Sınıfa eklenmez. Öğrenci hazır olduğunda “Paylaş › Öğretmenime” ile gönderebilir.'), eylemler: [{ ad: 'Tamam', tur: 'ana' }] });
  }

  var DURUM_AD = { yeni: ['yeni öğrenci', 'iyi'], hafta: ['yeni hafta', 'mavi'], guncel: ['aynı haftanın yenisi', 'mavi'], 'var': ['zaten ekli', ''], sigmadi: ['iki yıldan eski, eklenmez', ''] };

  // Çözülen özetleri sınıfa eklemeden önce gösterir; öğretmen sınıfı ve eklenecekleri seçer.
  function onizleme(ogeler, sinifId) {
    var L = liste();
    if (!L.length) return;
    var veliL = ogeler.filter(veliIcinMi);
    var gecerli = ogeler.filter(function (x) { return x.ozet && !veliIcinMi(x); }).sort(function (a, b) { return utMs(a.ozet) - utMs(b.ozet); });
    var hatali = ogeler.filter(function (x) { return !x.ozet; });
    if (veliL.length && !gecerli.length && !hatali.length) { veliIletisi(veliL.length); return; }
    // Sınıf verilmediyse (bağlantı doğrudan açıldıysa) öğrenciyi daha önce eklediğiniz sınıf öne gelir.
    var bilinen = null;
    if (!sinifBul(sinifId)) L.some(function (s) { return gecerli.some(function (x) { if (ogrBul(s, x.ozet.k)) { bilinen = s; return true; } return false; }); });
    var secili = (sinifBul(sinifId) || bilinen || L[0]).id;
    var govde = el('div', { class: 'yigin' });
    var secim = L.length > 1 ? ui.secim({ secenekler: L.map(function (s) { return [s.id, s.ad]; }), secili: secili, degisti: function (v) { secili = v; doldur(); } }) : null;

    function doldur() {
      var s = sinifBul(secili), deneme = kopya(s), gruplar = [], gm = {}, yeniOgr = 0, yeniHafta = 0, varSay = 0, farkliVar = false;
      ui.bosalt(govde);
      gecerli.forEach(function (x) {
        x.durum = ozetIsle(deneme, x.ozet);
        if (x.sec === undefined) x.sec = true;
        var g = gm[x.ozet.k];
        if (!g) { g = gm[x.ozet.k] = { ogeler: [], yeni: false, ekle: 0, farkli: false, ad: null }; gruplar.push(g); }
        x.adFark = false;
        g.ogeler.push(x);
        if (x.durum === 'yeni') g.yeni = true;
        if (x.durum === 'var') varSay++; else if (x.durum !== 'sigmadi') g.ekle++;
        if (x.ozet.pr && s.program && x.ozet.pr !== s.program) { g.farkli = x.ozet.pr; farkliVar = true; }
      });
      gruplar.forEach(function (g) { if (g.yeni) yeniOgr++; else yeniHafta += g.ekle; });
      /* Ad değişti (P13): aynı kimlikle gelen özetlerde ad, ÖLÇÜ addan farklıysa işaretlenir; "Ekle"de her öğrenci için bir kez sorulur.
         Ölçü: öğrenci kayıtlıysa kayıtlı son adı; kayıtlı değilse (ilk toplu ekleme) gelenlerin en eskisindeki ad. Böylece aynı kimlikle
         "Ada" ve "Bora" ilk kez birlikte gelse de sorulur. "Hayır, başka biri" yalnız adı farklı olan özetleri dışarıda bırakır. */
      if (OR && OR.adFarkli && OR.adSor) gruplar.forEach(function (g) {
        var eskiO = ogrBul(s, g.ogeler[0].ozet.k), olcu = eskiO && eskiO.takmaAd ? eskiO.takmaAd : '', farkli = [];
        g.ogeler.forEach(function (x) {
          if (x.durum === 'var' || x.durum === 'sigmadi') return;
          if (!olcu) { olcu = x.ozet.a || ''; return; }
          if (OR.adFarkli(olcu, x.ozet.a)) { x.adFark = true; farkli.push(x); }
        });
        if (farkli.length) g.ad = { o: eskiO, onceki: olcu, yeni: farkli[0].ozet.a, farkli: farkli };
      });
      var ozetSatir = el('div', { class: 'sira' });
      if (yeniOgr) ozetSatir.appendChild(ui.rozet(yeniOgr + ' yeni öğrenci', 'iyi'));
      if (yeniHafta) ozetSatir.appendChild(ui.rozet(yeniHafta + ' güncelleme', 'mavi'));
      if (varSay) ozetSatir.appendChild(ui.rozet(varSay + ' zaten ekli'));
      if (veliL.length) ozetSatir.appendChild(ui.rozet(veliL.length + ' veli için hazırlanmış'));
      if (hatali.length) ozetSatir.appendChild(ui.rozet(hatali.length + ' okunamadı', 'kirmizi'));
      govde.appendChild(ozetSatir);
      if (gruplar.length) {
        gruplar.sort(function (a, b) { return (a.ogeler[a.ogeler.length - 1].ozet.a || '').localeCompare(b.ogeler[b.ogeler.length - 1].ozet.a || '', 'tr', { numeric: true }); });
        govde.appendChild(el('ul', { class: 'liste ogr-gelen' }, gruplar.map(function (g) {
          var son = g.ogeler[g.ogeler.length - 1].ozet, ilk = g.ogeler[0].ozet, n = g.ogeler.length;
          var kutu = g.ekle ? el('input', { type: 'checkbox', checked: g.ogeler.some(function (x) { return x.sec; }), onchange: function () { g.ogeler.forEach(function (x) { x.sec = kutu.checked; }); dugmeYaz(); } }) : null;
          var durum = g.yeni ? ['yeni öğrenci', 'iyi'] : !g.ekle ? DURUM_AD[g.ogeler.some(function (x) { return x.durum === 'sigmadi'; }) ? 'sigmadi' : 'var'] : n === 1 ? DURUM_AD[g.ogeler[0].durum] : [g.ekle + ' yeni hafta', 'mavi'];
          return el('li', el('label', { class: 'ogr-sec' }, kutu || el('span', { class: 'ogr-sec-bos', 'aria-hidden': 'true' }),
            el('span', { class: 'satir-govde' },
              el('span', { class: 'satir-baslik' }, gelenAd(s, son)),
              el('span', { class: 'satir-alt' }, n === 1 ? haftaAd(son.hb) + ' · gönderim ' + T.trTarih(utGun(son)) : n + ' özet: ' + haftaAd(ilk.hb) + ' ile ' + haftaAd(son.hb) + ' arası'),
              el('span', { class: 'sira' }, ui.rozet(durum[0], durum[1]),
                g.ad ? ui.rozet('ad değişmiş', 'sari') : null,
                n > EN_COK_OZET ? ui.rozet('son iki yıl saklanır') : null,
                g.farkli ? ui.rozet('farklı sınav: ' + programAd(g.farkli), 'sari') : null))));
        })));
      }
      if (veliL.length) {
        govde.appendChild(el('ul', { class: 'liste ogr-gelen ogr-gelen-veli' }, veliL.map(function (x) {
          return el('li', el('div', { class: 'ogr-sec' }, el('span', { class: 'ogr-sec-bos', 'aria-hidden': 'true' }),
            el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, gelenAd(s, x.ozet)), el('span', { class: 'satir-alt' }, haftaAd(x.ozet.hb)),
              el('span', { class: 'sira' }, ui.rozet('veli için hazırlanmış · eklenmez')))));
        })));
        govde.appendChild(ui.bilgi('Veli için hazırlanmış özet sınıfa eklenmez. Öğrenci hazır olduğunda “Paylaş › Öğretmenime” ile gönderebilir.'));
      }
      if (farkliVar)
        govde.appendChild(ui.bilgi('Bazı özetler bu sınıfın sınavından (' + programAd(s.program) + ') farklı bir sınav için hazırlanmış. Eklerseniz ders adları sınıf ortalamalarıyla örtüşmeyebilir; bu öğrencinin netleri deneme ortancasına katılmaz.', 'uyari'));
      if (hatali.length) {
        govde.appendChild(el('div', { class: 'yigin sik' }, el('h3', 'Okunamayan bağlantılar'),
          el('ul', { class: 'ogr-hata' }, hatali.map(function (x) {
            return el('li', el('span', { class: 'rakam ikincil' }, x.kod.slice(0, 18) + '…'), ' ', x.hata);
          })),
          ikincil('Öğrenciden bağlantıyı baştan kopyalayıp yeniden göndermesini isteyebilirsiniz.')));
      }
      if (gruplar.some(function (g) { return g.ad; })) govde.appendChild(ui.bilgi('“Ad değişmiş” yazan özetlerde ad, aynı öğrencinin öbür özetlerindekinden farklı. Eklemeden önce her biri için “Aynı öğrenci mi?” diye sorulur; yanıtlamadığınız özet eklenmez.'));
      govde.appendChild(ikincil('Yalnız size kendi isteğiyle bağlantı gönderen öğrencileri ekleyin; onay vermeyen öğrenci eklenmez.'));
      sonGruplar = gruplar;
      dugmeYaz();
    }
    function secilenler() { return gecerli.filter(function (x) { return x.sec && !x.adRed && x.durum !== 'var' && x.durum !== 'sigmadi'; }); }
    /* Adı değişen ve eklenmek üzere seçili öğrenciler: sırayla sorulur. "Evet, aynı" → hepsi eklenir, ad güncellenir. "Hayır, başka biri" ya da yanıtsız →
       yalnız adı farklı yazılan özetler eklenmez; aynı öğrencinin adı tutan haftaları eklenir. Eklenmeyen tek özetse pencerede okunur kalır (kaydedilmez). */
    function adSorulacak() { return sonGruplar.filter(function (g) { return g.ad && g.ad.farkli.some(function (x) { return x.sec; }); }); }
    function adSirayla(G, i, bitti) {
      if (i >= G.length) { bitti(); return; }
      var a = G[i].ad, F = a.farkli.filter(function (x) { return x.sec; });
      OR.adSor({ rol: 'ogretmen', onceki: a.onceki, yeni: a.yeni, adet: F.length,
        cumle: adGizli() ? (a.o ? '“' + gorunenAd(a.o) + '” için gelen özette ad, önceki özetlerindekinden farklı yazılmış.' : 'Yeni bir öğrenciden gelen özetlerde ad iki ayrı biçimde yazılmış.') : '',
        oku: F.length === 1 && CM.ozetCiz && !adGizli() ? function (kutu) { CM.ozetCiz(kutu, F[0].ozet, { kim: 'ogretmen' }); } : null }).then(function (ayni) {
        if (ayni !== true) F.forEach(function (x) { x.adRed = true; adRed++; });
        setTimeout(function () { adSirayla(G, i + 1, bitti); }, 120);
      });
    }
    function ekleBitir() {
      var s = sinifBul(secili), say = { yeni: 0, hafta: 0, guncel: 0, 'var': 0, sigmadi: 0 }, cikan = 0;
      if (!s) return Promise.resolve();
      secilenler().forEach(function (x) { ozetIsle.dusen = null; var d = ozetIsle(s, x.ozet); say[d]++; if (ozetIsle.dusen && d !== 'sigmadi') cikan++; });
      var n = say.yeni + say.hafta + say.guncel, redSoz = adRed ? ' Adı farklı yazılan ' + adRed + ' özet eklenmedi.' : '';
      if (!n) { if (adRed) sonra(function () { ui.bildir(redSoz.slice(1)); }); return Promise.resolve(); }
      return yaz().then(function (tuttu) {
        var parca = [];
        /* Yazma tutmadıysa "eklendi" denmez, ortak cihaz sorusu da açılmaz. Yer dolduysa bildirimi ortak katman verir; depo hiç açılmadıysa (gizli pencere) nedeni burada yazar. */
        if (tuttu === false) { sonra(function () { git(s.id); if (!V.kalici) ui.bildir('Özetler bu pencerede açık duruyor ama saklanamadı; sayfa kapanınca gider. Saklamak için bağlantıları gizli olmayan bir pencerede açın.', { tur: 'uyari', sure: 0 }); }); return; }
        if (say.yeni) parca.push(say.yeni + ' yeni öğrenci');
        if (say.hafta) parca.push(say.hafta + ' yeni hafta');
        if (say.guncel) parca.push(say.guncel + ' güncelleme');
        sonra(function () {
          var soz = n + ' özet eklendi' + (parca.length ? ': ' + parca.join(', ') : '') + '.' + redSoz + (cikan ? ' İki yıldan eski ' + cikan + ' hafta listeden çıktı; önceden aldığınız yedekte durur.' : '') + (hatali.length ? ' ' + hatali.length + ' bağlantı okunamadı.' : '');
          git(s.id);
          if (!ortakSor(soz)) ui.bildir(soz);
        });
      });
    }
    /* Eklenecek özet kalmadıysa çıkmaz olmaz: zaten ekli özetin öğrencisi (birden çoksa sınıf) açılır. */
    function acilacak() {
      var s = sinifBul(secili), gorulen = {}, L = [];
      gecerli.forEach(function (x) { if ((x.durum === 'var' || x.durum === 'sigmadi') && !gorulen[x.ozet.k] && s && ogrBul(s, x.ozet.k)) { gorulen[x.ozet.k] = 1; L.push(x.ozet.k); } });
      return L;
    }
    function dugmeYaz() {
      var n = secilenler().length, b = p && p.alt.lastChild, a = n ? [] : acilacak();
      if (b) { b.textContent = n ? n + ' özeti ekle' : a.length === 1 ? 'Öğrenciyi aç' : a.length ? 'Sınıfı aç' : 'Eklenecek özet yok'; b.disabled = !n && !a.length; }
      if (tekSinif) {   // düğmeyle birlikte yenilenir: eklenecek özet kalmadıysa "eklenecek" denmez
        ui.bosalt(tekSinif); tekSinif.hidden = !n && !a.length;
        tekSinif.appendChild(el('b', L[0].ad)); tekSinif.appendChild(document.createTextNode(n ? ' sınıfına eklenecek.' : ' sınıfında zaten var.'));
      }
    }
    var tekSinif = gecerli.length && !secim ? el('p') : null, OR = CM.ortakRol, sonGruplar = [], adRed = 0;
    var p = ui.pencere({
      baslik: ogeler.length === 1 ? 'Gelen özet' : 'Gelen özetler', genis: true,
      icerik: [!gecerli.length ? null : secim ? ui.alan('Hangi sınıfa eklensin?', secim) : tekSinif, govde],
      eylemler: [{ ad: 'Vazgeç' }, { ad: 'Ekle', tur: 'ana', tikla: function () {
        var s = sinifBul(secili), acL = secilenler().length ? [] : acilacak(), G = adSorulacak();
        if (acL.length) { sonra(function () { if (acL.length === 1) git(s.id, 'o', acL[0]); else git(s.id); }); return; }
        if (G.length) { setTimeout(function () { adSirayla(G, 0, ekleBitir); }, 120); return; }   // bu pencere kapanır; sorular sırayla gelir, sonra eklenir (yanıtsız kalan eklenmez)
        return ekleBitir();
      } }]
    });
    doldur();
  }

  /* Sınıf yokken gelen özetler (bağlantı ya da boş ekrandaki "Gelen özetleri ekle"): veli için hazırlanan ayıklanır, kalanı sınıf oluşturulana kadar
     yalnız bellekte bekler (`bekleyen`); tek özetse hemen gösterilir (karsilama). İkinci kez gelenler ÖNCEKİLERİN YANINA eklenir (aynı bağlantı bir kez sayılır);
     ekrandaki sayı toplamdır. */
  function bosaGelen(ogeler) {
    var veliN = ogeler.filter(veliIcinMi).length, iyi = ogeler.filter(function (x) { return x.ozet && !veliIcinMi(x); }), bozuk = ogeler.length - veliN - iyi.length, ek = [];
    if (!iyi.length) {
      if (veliN && !bozuk) veliIletisi(veliN);
      else ui.bildir(ogeler.length === 1 ? ogeler[0].hata : 'Bu bağlantılar okunamadı. Öğrenciden bağlantıyı baştan kopyalayıp yeniden göndermesini isteyebilirsiniz.', { tur: 'uyari', sure: 0 });
      ciz(); return;
    }
    var onceki = Array.isArray(bekleyen) ? bekleyen : [], gor = {}, tum = [];
    onceki.concat(iyi).forEach(function (x) { var a = '_' + (x.kod || x.ozet.k + ' ' + x.ozet.hb + ' ' + x.ozet.ut); if (gor[a]) return; gor[a] = 1; tum.push(x); });
    if (onceki.length) ek.push(tum.length > onceki.length ? (tum.length - onceki.length) + ' özet daha alındı; şimdi ' + tum.length + ' özet bekliyor.' : 'Bu özetler zaten bekliyor.');
    bekleyen = tum; ciz(); window.scrollTo(0, 0);
    if (veliN) ek.push(veliN + ' özet veli için hazırlanmış; sınıfa eklenmez.');
    if (bozuk) ek.push(bozuk + ' bağlantı okunamadı.');
    if (ek.length) ui.bildir(ek.join(' '), veliN || bozuk ? { tur: 'uyari', sure: 0 } : undefined);
  }
  function topluEkle(s) {   // s yoksa (boş ekran) özetler sınıf oluşturulana kadar bekler
    var alan = ui.metinAlani({ satir: 8, en: 400000, yer: 'Bağlantıları buraya yapıştırın' });
    alan.setAttribute('spellcheck', 'false');
    var uyari = el('p', { class: 'uyari-satir', role: 'alert' });
    ui.pencere({
      baslik: 'Gelen özetleri ekle', genis: true,
      icerik: [
        el('p', 'Öğrencilerinizin gönderdiği bağlantıları alt alta yapıştırın. Kopyaladığınız karışık metin de olur; bağlantılar içinden ayıklanır.'),
        ui.alan('Bağlantılar', alan, { ipucu: 'Tek bir bağlantıyı tarayıcıda açmanız da yeter; bu alan otuz bağlantıyı bir kerede eklemek içindir.' }),
        uyari
      ],
      eylemler: [{ ad: 'Vazgeç' }, { ad: 'Ayıkla ve göster', tur: 'ana', tikla: function () {
        var kodlar = kodlariAyikla(alan.value);
        if (!kodlar.length) {
          uyari.textContent = alan.value.trim() ? 'Bu metinde özet bağlantısı bulunamadı. Bağlantı eksik kopyalanmış olabilir.' : 'Önce bağlantıları yapıştırın.';
          alan.focus(); return false;
        }
        return kodlariCoz(kodlar).then(function (ogeler) { sonra(function () { if (s) onizleme(ogeler, s.id); else bosaGelen(ogeler); }); });
      } }]
    });
  }

  // Adres çubuğundaki #p=<kod>: çözülür, adres temizlenir (kod tarayıcı geçmişinde kalmasın diye replaceState).
  function gelenOku() {
    var g = P.adrestenOku();
    if (!g) return false;
    try { window.history.replaceState(null, '', window.location.pathname + window.location.search + '#/'); } catch (e) { window.location.hash = '#/'; }
    if (g.tur !== 'p') {
      ui.bildir('Bu bağlantı öğretmen ekranı için değil; öğrencinin kendi Masadayım uygulamasında açılır.', { tur: 'uyari', sure: 0 });
      return false;
    }
    kodlariCoz([g.kod]).then(function (ogeler) {
      if (!liste().length) { bosaGelen(ogeler); return; }   // sınıf yok: özet hemen gösterilir, altında "Sınıfa ekle" (karsilama); veli özeti sınıf beklemez
      onizleme(ogeler, rota().sinif);
    });
    return true;
  }

  /* ================= erken fark etme (kural tabanlı) ================= */
  // Bir öğrencinin bir ek çalışmadaki durumu: özetler yeniden eskiye taranır.
  // {durum:'bitti'|'surer', tarih} | {durum:'yok', neden}
  function aliciMi(od, o) { return !Array.isArray(od.alicilar) || od.alicilar.indexOf(o.kimlik) >= 0; }
  function alicilar(s, od) { return s.ogrenciler.filter(function (o) { return aliciMi(od, o); }); }
  function ogrOdevleri(s, o) { return s.odevler.filter(function (od) { return aliciMi(od, o); }); }
  function odevDurum(o, odev) {
    var i, j, m, oz, r;
    for (i = o.ozetler.length - 1; i >= 0; i--) {
      oz = o.ozetler[i];
      for (j = 0; oz.od && j < oz.od.length; j++) if (oz.od[j][0] === odev.id) {
        r = { durum: oz.od[j][1], tarih: oz.od[j][2] || '', ozet: oz };
        // "Takıldım": aynı özetteki `ot` satırı (eski özette yok = takılma bilgisi yok)
        for (m = 0; r.durum === 'surer' && oz.ot && m < oz.ot.length; m++) if (oz.ot[m][0] === odev.id) { r.takildi = true; r.not = oz.ot[m][1] || ''; }
        return r;
      }
    }
    oz = sonOzet(o);
    var sonra = oz && utMs(oz) > (Date.parse(odev.olusturma) || 0);
    return { durum: 'yok', neden: !oz || !sonra ? 'ek çalışmadan sonra özet gelmedi' : !oz.od ? 'ek çalışma satırı özette yok' : 'ek çalışmayı masasına almamış olabilir' };
  }
  function denemeler(o) {   // bütün özetlerdeki deneme satırlarının birleşimi, tarih sırasıyla
    var m = {}, L = [];
    o.ozetler.forEach(function (oz) { (oz.de || []).forEach(function (d) { m[d[0] + '|' + d[1]] = d; }); });
    Object.keys(m).forEach(function (k) { L.push(m[k]); });
    return L.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
  }
  /* Döner: {durum:'veriAz'|'eski'|'yok'|'bak'|'gorus', nedenler:[metin], kapali:bool}
     Kural (ekranda "Bu işaret nasıl hesaplanır?" bölümünde aynen yazar):
     A süre  : süre satırı olan ve haftasının Cuma günü ya da sonrasında hazırlanmış en az 4 özet; son iki özetin her biri, onlardan önceki en çok 4 özetin ortalamasının yarısından az.
     B ek çalışma  : son günü geçmiş bir ek çalışma son özette "sürüyor".      C deneme: son üç denemede iki kez üst üste düşüş, toplam düşüş ≥ %10.
     A ve (B ya da C) → 'gorus'; yalnız biri → 'bak'. 2'den az özet ya da güncel olmayan özet → işaret yok. */
  function sinyal(s, o) {
    var oz = sonOzet(o), c = { durum: 'yok', nedenler: [], kapali: false, sure: false, odev: false, deneme: false };
    if (o.ozetler.length < 2) { c.durum = 'veriAz'; return c; }
    if (!guncelMi(oz)) { c.durum = 'eski'; return c; }
    var W = o.ozetler.filter(function (x) { return Array.isArray(x.g) && olgun(x); });
    if (W.length >= 4 && W[W.length - 1] === oz) {
      var taban = W.slice(Math.max(0, W.length - 6), W.length - 2).map(sure), a = sure(W[W.length - 2]), b = sure(W[W.length - 1]), tOrt = ort(taban);
      if (taban.length >= 2 && tOrt > 0 && a < tOrt / 2 && b < tOrt / 2) {
        c.sure = true;
        c.nedenler.push(('Süre: önceki ' + taban.length + ' özetin ortalaması ' + dkTek(tOrt) + '; son iki özet ' + dkTek(a) + ' ve ' + dkTek(b) + ' (ortalamanın yarısı ' + dkTek(tOrt / 2) + ').'));
      }
    }
    var gun = utGun(oz);
    ogrOdevleri(s, o).forEach(function (od) {
      if (!od.sonTarih || od.sonTarih >= gun) return;
      var d = odevDurum(o, od);
      if (d.durum === 'surer' && d.ozet === oz) { c.odev = true; c.nedenler.push('Ek çalışma: “' + od.baslik + '” için son gün ' + T.trTarih(od.sonTarih) + ' idi; son özette sürüyor görünüyor.'); }
    });
    if (oz.de && oz.de.length >= 3) {
      var d3 = oz.de.slice(-3).map(function (x) { return x[2]; });
      if (d3[0] > d3[1] && d3[1] > d3[2] && d3[0] > 0 && (d3[0] - d3[2]) >= d3[0] * 0.1) {
        c.deneme = true;
        c.nedenler.push('Deneme: son üç denemede toplam net ' + d3.map(function (x) { return ui.sayi(x); }).join(' → ') + ' (iki kez üst üste düşüş).');
      }
    }
    if (c.sure && (c.odev || c.deneme)) c.durum = 'gorus';
    else if (c.sure || c.odev || c.deneme) c.durum = 'bak';
    if (o.gorusme && o.gorusme.tarih && T.gunFark(T.bugun(), o.gorusme.tarih) < GORUSME_SUS) c.kapali = true;
    return c;
  }
  function gorustum(s, o, sn) {
    var bugun = T.bugun();
    o.gorusme = { tarih: bugun };
    var satir = T.trTarih(bugun, { yil: true }) + ': Görüşüldü. ' + sn.nedenler.join(' ');
    /* Not 4.000 harfle sınırlı. Eskiden dolunca en eski satırlar sessizce kesiliyordu; artık öğretmenin yazdığı hiçbir şey silinmez (22.12). */
    var yeni = (o.not ? o.not + '\n' : '') + satir, dolu = yeni.length > 4000;
    if (!dolu) o.not = yeni;
    return yaz().then(function () {
      ui.bildir(dolu ? 'İşaret kapatıldı. Bu öğrencinin notu dolduğu için görüşme nota eklenemedi; notunuz olduğu gibi duruyor.' : 'İşaret kapatıldı; öğrenci notuna tarihle yazıldı.', dolu ? { tur: 'uyari', sure: 0 } : undefined);
      ciz();
    });
  }

  function kuralAciklama() {
    return ui.akordeon('Bu işaret nasıl hesaplanır?', el('ul', { class: 'ogr-madde' },
      el('li', 'İşaretler yalnız en az 2 özeti bulunan ve son özeti bu haftaya ya da geçen haftaya ait olan öğrenciler için hesaplanır. Daha az veriyle hiçbir işaret üretilmez.'),
      el('li', el('b', 'Süre: '), 'öğrencinin son iki özetindeki haftalık sürenin ikisi de, onlardan önceki en çok dört özetinin ortalamasının yarısından azsa. Karşılaştırma sınıfla değil, öğrencinin kendi düzeniyle yapılır; bunun için süre satırı paylaşılmış en az dört özet gerekir. Haftasının Cuma gününden önce hazırlanmış özet, hafta henüz sürdüğü için bu hesaba hiç girmez.'),
      el('li', el('b', 'Ek çalışma: '), 'son günü geçmiş bir ek çalışma, öğrencinin son özetinde hâlâ sürüyor görünüyorsa. Ek çalışma bilgisi hiç gelmediyse sinyal sayılmaz.'),
      el('li', el('b', 'Deneme: '), 'son üç denemede toplam net iki kez üst üste düştüyse ve toplam düşüş ilk denemenin en az yüzde 10’uysa. Tek denemedeki düşüş sayılmaz.'),
      el('li', el('b', 'Görüşmek iyi olabilir: '), 'süre sinyaliyle birlikte ek çalışma ya da deneme sinyali varsa. ', el('b', 'Göz atın: '), 'bunlardan yalnız biri varsa.'),
      el('li', '“Görüştüm” dediğinizde işaret ' + GORUSME_SUS + ' gün gizlenir ve öğrenci notuna tarihle yazılır.'),
      el('li', el('b', 'İşaret yanlış olabilir: '), 'öğrenci çalıştığı hâlde kaydetmemiş olabilir; okul sınavı haftası, hastalık ya da aile durumu süreyi düşürmüş olabilir; denemeler farklı zorlukta olabilir; öğrenci bir satırı paylaşmamayı seçmiş olabilir (paylaşılmayan satırdan uyarı üretilmez).'),
      el('li', 'Bu bir tahmindir; öğrenciyle konuşmadan sonuç çıkarmayın. Özet gelmemesi, çalışılmadığı anlamına gelmez. İşareti öğrenciye ya da velisine “sistem böyle gösterdi” diye aktarmayın; yalnız size bir hatırlatmadır. Öğrenci çok zorlanıyorsa rehberlik servisine yönlendirin. Bir çocuğun zarar gördüğünü düşünüyorsanız ALO 183’ü arayabilirsiniz; ücretsizdir, gece gündüz açıktır. Acil durumda 112’yi arayın.')));
  }

  /* ================= satır modeli ve sınıf toplamları ================= */
  function model(s, o) {
    var oz = sonOzet(o), m = { o: o, oz: oz, guncel: guncelMi(oz), sure: sure(oz), sinyal: sinyal(s, o) };
    m.gun = oz && oz.sr != null ? oz.sr : (oz && oz.g ? oz.g.filter(function (x) { return x > 0; }).length : null);
    m.onceki = oz && oz.og != null ? oz.og : null;
    var de = oz && oz.de && oz.de.length ? oz.de : null;
    m.net = de ? de[de.length - 1][2] : null;
    m.netOnce = de && de.length > 1 ? de[de.length - 2][2] : null;
    m.denemeVar = !!(oz && oz.de);
    if (oz && oz.ko && oz.ko.length) {
      var b = 0, t = 0; oz.ko.forEach(function (k) { b += k[1]; t += k[2]; });
      m.konu = t ? b / t : null;
    } else m.konu = null;
    m.odev = { bitti: 0, surer: 0, yok: 0 };
    var benimOdevler = ogrOdevleri(s, o);
    m.odevN = benimOdevler.length;
    benimOdevler.forEach(function (od) { m.odev[odevDurum(o, od).durum]++; });
    m.odevSatir = !!(oz && oz.od);
    m.farkli = oz && oz.pr && s.program && oz.pr !== s.program ? oz.pr : null;
    return m;
  }
  function modeller(s) { return s.ogrenciler.map(function (o) { return model(s, o); }); }

  // Hafta hafta sınıf süresi: [{hb, n, toplam, ortanca}] (son 8 hafta)
  function haftaSerisi(s) {
    var m = {};
    s.ogrenciler.forEach(function (o) { o.ozetler.forEach(function (oz) { var d = sure(oz); if (d != null) (m[oz.hb] = m[oz.hb] || []).push(d); }); });
    return Object.keys(m).sort().slice(-8).map(function (hb) { return { hb: hb, n: m[hb].length, toplam: topla(m[hb]), ortanca: ortanca(m[hb]) }; });
  }
  // Güncel özetlerden ad → kaç öğrencide sayımı. al(oz) → ad dizisi
  function siklik(s, al) {
    var m = {}, paylasan = 0;
    s.ogrenciler.forEach(function (o) {
      var oz = sonOzet(o); if (!guncelMi(oz)) return;
      var L = al(oz); if (!L) return;
      paylasan++;
      L.forEach(function (ad) { m[ad] = (m[ad] || 0) + 1; });
    });
    var d = Object.keys(m).map(function (ad) { return { ad: ad, n: m[ad] }; }).sort(function (a, b) { return b.n - a.n || a.ad.localeCompare(b.ad, 'tr'); });
    return { liste: d, paylasan: paylasan };
  }
  function zayifSiklik(s) { return siklik(s, function (oz) { return oz.zk || null; }); }
  function ihmalSiklik(s) { return siklik(s, function (oz) { return oz.ih ? oz.ih.map(function (x) { return x[0]; }) : null; }); }
  function konuOrtalama(s) {
    var m = {}, sira = [];
    s.ogrenciler.forEach(function (o) {
      var oz = sonOzet(o); if (!guncelMi(oz) || !oz.ko || (oz.pr && s.program && oz.pr !== s.program)) return;
      oz.ko.forEach(function (k) { if (!k[2]) return; if (!m[k[0]]) { m[k[0]] = []; sira.push(k[0]); } m[k[0]].push(k[1] / k[2]); });
    });
    return sira.map(function (ad) { return { ad: ad, oran: ort(m[ad]), n: m[ad].length }; });
  }
  function denemeSerisi(s) {
    var m = {};
    s.ogrenciler.forEach(function (o) {
      var oz = sonOzet(o); if (oz && oz.pr && s.program && oz.pr !== s.program) return;
      var kisi = {};
      denemeler(o).forEach(function (d) { kisi[T.haftaBasi(d[0])] = d[2]; });
      Object.keys(kisi).forEach(function (hb) { (m[hb] = m[hb] || []).push(kisi[hb]); });
    });
    return Object.keys(m).sort().filter(function (hb) { return m[hb].length >= 2; }).slice(-8).map(function (hb) { return { hb: hb, n: m[hb].length, ortanca: ortanca(m[hb]) }; });
  }
  function odevOzeti(s, od) {
    var c = { bitti: [], surer: [], yok: [], takildi: [], n: 0 };
    alicilar(s, od).forEach(function (o) { var d = odevDurum(o, od); c[d.durum].push(o); c.n++; if (d.takildi) c.takildi.push(o); });
    return c;
  }

  /* ================= gezinme ================= */
  function rota() {
    var p = window.location.hash.replace(/^#\/?/, '').split('/');
    if (p[0] === 'ornek') p.shift();
    if (p[0] === 's' && p[1]) return { sinif: p[1], bolum: p[2] || 'bakis', param: p[3] ? decodeURIComponent(p[3]) : null };
    return { sinif: null, bolum: 'bakis', param: null };
  }
  function adres(id, bolum, param) { return (ornekMi() ? '#/ornek' : '#') + '/s/' + id + (bolum && bolum !== 'bakis' ? '/' + bolum + (param ? '/' + encodeURIComponent(param) : '') : ''); }
  function git(id, bolum, param) { var h = adres(id, bolum, param); if (window.location.hash === h) ciz(); else window.location.hash = h; }

  /* Parçalı çizim: ekranın üst bölümü hemen çizilir; parca(fn) ile verilen alt bölümler ardışık kısa işlerde eklenir.
     Araya yeni bir çizim girerse eski parçalar atılır. Bu sırada sayfa boyu korunur (alt bilgi zıplamaz, kaydırma yeri kaybolmaz). */
  var cizNo = 0, parcalar = null;
  function parca(fn) { if (parcalar) parcalar.push(fn); else fn(); }
  function ciz() {
    if (!kap) return;
    var no = ++cizNo, hedef;
    kap.style.minHeight = kap.offsetHeight + 'px';
    parcalar = [];
    try { hedef = cizIlk(); } finally { var kalan = parcalar; parcalar = null; }
    window.scrollTo(0, hedef);
    (function adim() {
      if (!kalan.length) { kap.style.minHeight = ''; return; }
      setTimeout(function () { if (no !== cizNo) return; parcalar = kalan; try { kalan.shift()(); } finally { parcalar = null; } adim(); }, 0);   // parça içinden istenen parça da kuyruğa girer
    })();
  }
  function cizIlk() {
    var orn = ornekMi(), L = liste(), r = rota(), anahtar = (orn ? 'ornek/' : '') + (L.length ? r.sinif + '/' + r.bolum + '/' + r.param : 'bos'), ayni = anahtar === sonRota, y = window.scrollY;
    sonRota = anahtar;
    ui.bosalt(kap); kap.removeAttribute('aria-busy');
    if (!V.kalici && V.oncedenVar) kap.appendChild(el('div', ui.bilgi('Kayıtlarınız şu an açılamadı; silinmedi. Yenilemeden yazdıklarınız saklanmaz. Düzelmezse Masadayım’ın öbür sekmelerini kapatıp yeniden deneyin.', 'uyari'), ui.dugme('Sayfayı yenile', { tur: 'ikinci', tikla: sayfaYenile })));
    else if (!V.kalici) kap.appendChild(ui.bilgi('Bu tarayıcı şu an kayıt saklayamıyor (gizli pencere olabilir). Sayfayı kapattığınızda sınıf bilgileri silinir.', 'uyari'));
    if (!S.hazir) kap.appendChild(ui.bilgi('Sınav bilgileri yüklenemedi; ders ve konu listeleri eksik görünebilir. Sayfayı yenilemeyi deneyin.', 'uyari'));
    if (orn) kap.appendChild(el('div', { class: 'ogr-ornek', role: 'status' },
      el('p', el('b', 'Örnek · '), 'Bu sınıf ve öğrenciler uydurmadır; yaptığınız hiçbir şey kaydedilmez.'),
      el('a', { class: 'dugme ana kucuk', href: '#/' }, 'Örnekten çık')));
    if (!L.length) { karsilama(); return 0; }
    if (bekleyen && !orn) { var bk = bekleyen; bekleyen = null; bekleBurada = false; sonra(function () { onizleme(bk, null); }); }   // özet beklerken sınıf geldi (ör. yedekten): özet yine sorulur, kaybolmaz
    var s = sinifBul(r.sinif) || L[0];
    if (!Array.isArray(s.ogrenciler)) s.ogrenciler = [];
    if (!Array.isArray(s.odevler)) s.odevler = [];
    document.title = (orn ? 'Örnek · ' : s.ad + ' · ') + 'Öğretmen ekranı · Masadayım';
    var kkart = !orn && CM.kayitKoru ? CM.kayitKoru.kart({ rol: 'ogretmen', siz: true, yedekAl: yedekAl, gercek: function () { return liste().length > 0; } }) : null;   // iPhone: ana ekrana eklenmemişse kayıtlar silinebilir
    if (kkart) kap.appendChild(kkart);
    if (r.bolum === 'o') {
      var o = ogrBul(s, r.param);
      if (o) { ogrenciEkrani(s, o); return ayni ? y : 0; }
      r.bolum = 'bakis';
    }
    sinifUstu(s, r.bolum);
    if (r.bolum === 'genel') parca(function () { genelEkrani(s); });
    else if (r.bolum === 'odev') parca(function () { odevEkrani(s); });
    else if (r.bolum === 'arac') parca(function () { aracEkrani(s); });
    else bakisEkrani(s);
    return ayni ? y : 0;
  }

  /* ================= ilk açılış ================= */
  function sinifFormu(s, bosAd) {   // bosAd verilirse sınıf adı boş bırakılabilir, o ad kullanılır
    s = s || {};
    var ad = ui.girdi({ en: 40, deger: s.ad || '', yer: bosAd ? 'Boş bırakırsanız “' + bosAd + '” olur' : 'ör. 8-A ya da öğrencinin adı', autocomplete: 'off' });
    var prog = ui.secim({ secenekler: S.siraliProgramlar().map(function (p) { return [p.kod, p.kisaAd || p.ad]; }), secili: s.program || '', bosAd: 'Sınav seçin…' });
    var ogr = ui.girdi({ en: 40, deger: s.ogretmen || '', yer: 'ör. matematik öğretmeni', autocomplete: 'off' });
    var uyari = el('p', { class: 'uyari-satir', role: 'alert' });
    return {
      oge: el('div', { class: 'yigin' },
        ui.alan('Sınıf adı', ad),
        ui.alan('Hazırlanılan sınav', prog, { ipucu: 'Ek çalışma önerirken ders ve konu listesi bu sınava göre gelir.' }),
        ui.alan('Adınız (isteğe bağlı)', ogr, { ipucu: 'Hazırladığınız duyuru metinlerinin sonuna eklenir. Öğrencinin ek çalışma kartında görünmez. Boş bırakabilirsiniz.' }),
        uyari),
      al: function () {
        var a = kirp(ad.value, 40) || bosAd || '';
        if (!a) { uyari.textContent = 'Sınıfa bir ad verin.'; ad.focus(); return null; }
        if (S.hazir && !prog.value) { uyari.textContent = 'Hazırlanılan sınavı seçin.'; prog.focus(); return null; }
        return { ad: a, program: D_KOD.test(prog.value) ? prog.value : '', ogretmen: kirp(ogr.value, 40) };
      }
    };
  }
  function sinifOlustur(d, oz) {   // oz: boş cihaza bağlantıyla gelen özet; sınıfla aynı yazımda eklenir
    if (ornekMi()) return Promise.resolve(null);
    var s = { id: V.kimlik(), ad: d.ad, program: d.program, ogretmen: d.ogretmen, olusturma: new Date().toISOString(), ogrenciler: [], odevler: [] }, b = null;
    if (oz) ozetIsle(s, oz);
    return V.degistir(KOL, function (L) { L.push(s); }, []).then(function (tuttu) {
      b = bekleyen; bekleyen = null; bekleBurada = false;   // bekleyen özet burada alınır: araya giren çizim onu ikinci kez açmasın
      swKur();
      sonra(function () {
        git(s.id);
        /* Yazma tutmadıysa "eklendi, birikir" denmez. Depo hiç açılmadıysa (gizli pencere) nedeni ve çıkış yolu yazar; yer dolduysa bildirimi ortak katman verir. */
        if (tuttu === false) { if (!V.kalici) ui.bildir(oz ? 'Özet bu pencerede açık duruyor ama saklanamadı; sayfa kapanınca gider. Saklamak için bağlantıyı gizli olmayan bir pencerede açın.' : 'Sınıf bu pencerede açık duruyor ama saklanamadı; sayfa kapanınca gider. Gizli olmayan bir pencerede yeniden oluşturun.', { tur: 'uyari', sure: 0 }); }
        else if (oz) { var soz = 'Özet “' + s.ad + '” sınıfına eklendi. Sonraki haftalar aynı öğrencinin altında birikir.'; if (!ortakSor(soz)) ui.bildir(soz); }
        else if (b) onizleme(b, s.id);
        else duyuruPenceresi(s, true).bitti.then(function () { ortakSor(''); });
      });
      return s;
    });
  }
  /* iPhone/iPad TARAYICISINDA açılan sınıf, ana ekrandaki uygulamanın sınıfından kopuk olur (kayıtları ayrıdır). Bu tarafta sınıf yokken "Sınıfa ekle"den önce
     özetin uygulamaya nasıl geçeceği gösterilir (ortakrol.js iosSor: "Masadayım ana ekranınızda var mı?"); "Şimdilik burada sakla" bugünkü yolu açar.
     Özet her durumda önce okunur; soru yalnız "Sınıfa ekle"ye basınca gelir. x: {kod, ozet} */
  /* Ortak cihaz sorusu (P13): ilk gerçek kayıttan sonra, bir kez (var olan kullanıcıya: bir sonraki gerçek kayıtta; ilk açılışta değil). Sorulduğu gün `ogr_ek`te durur.
     Öğretmende yanıt üçtür; "okulun ortak bilgisayarı" yanıtında kilit ÖNERİLMEZ (kilit kayıtları şifrelemez, yedeği de korumaz): yedeği al, kayıtları sil yolu gösterilir.
     Kilit zaten kuruluysa sorulmaz. Soru yalnız ekranda başka pencere yokken açılır; açılamadıysa bir sonraki kayıtta yeniden denenir.
     onay: az önceki kaydın onay cümlesi; soru açılırsa pencerenin ilk satırında, açılamazsa şeritte gösterilir. true dönerse onay cümlesini bu işlev üstlenmiştir. */
  function ortakSor(onay) {
    var OR = CM.ortakRol, K = CM.ogrKilit;
    if (ornekMi() || !EKK || !V.kalici || !K || !K.kur || !OR || !OR.ortakCihazSor || ekAyar('ortakSoruldu') || (V.kisi && V.kisi.ozelKilit && V.kisi.ozelKilit.var())) return false;
    setTimeout(function () {
      if (ornekMi() || !liste().length || ui.pencereAcik() || K.kilitliMi() || ekAyar('ortakSoruldu')) { if (onay) ui.bildir(onay); return; }   // sınıf kalmadıysa (bu arada silindi) ek kayıt yazılmaz
      ekAyarYaz('ortakSoruldu', T.bugun()).then(function (tamam) {
        if (tamam === false) { if (onay) ui.bildir(onay); return; }
        OR.ortakCihazSor({ rol: 'ogretmen', onay: onay, yedekVer: yedekVer, kilitKur: function () { K.kur(function () { ciz(); }); }, okul: { yedek: yedekVer, sil: tumunuSilSor } });
      });
    }, 200);
    return true;
  }
  function ilkEkleSor(x) {
    var OR = CM.ortakRol;
    if (OR && OR.iosSor && x.kod && OR.iosSor({ rol: 'ogretmen', baglanti: function () { return P.baglanti('ogretmen', x.kod); }, burada: function () { ilkEkle(x.ozet); } })) return;
    ilkEkle(x.ozet);
  }
  /* Aynı ayrılık toplu yolda: özetler beklerken "Sınıfı oluştur"a basılınca da önce sorulur; bekleyen bağlantıların HEPSİ birlikte kopyalanır
     (uygulamadaki "Gelen özetleri ekle" karışık metni ayıklar). "Şimdilik burada sakla" → devam(): bugünkü form. true: soru açıldı. */
  function bekleyenSor(devam) {
    var OR = CM.ortakRol, L = (bekleyen || []).filter(function (x) { return x && x.kod; });
    if (bekleBurada || !L.length || !OR || !OR.iosSor) return false;
    return OR.iosSor({ rol: 'ogretmen', adet: L.length, baglanti: function () { return L.map(function (x) { return P.baglanti('ogretmen', x.kod); }).join('\n'); },
      burada: function () { bekleBurada = true; devam(); } });
  }
  function ilkEkle(oz) {
    var f = sinifFormu({ program: oz.pr && S.program(oz.pr) ? oz.pr : '' }, 'Öğrencilerim');
    ui.pencere({ baslik: 'Sınıfa ekle', icerik: [f.oge, ikincil(SORUMLULUK)],
      eylemler: [{ ad: 'Vazgeç' }, { ad: 'Sınıfı oluştur ve ekle', tur: 'ana', tikla: function () { var d = f.al(); if (!d) return false; return sinifOlustur(d, oz); } }] });
  }
  function madde(simge, metin) { return el('li', ui.simge(simge, { boyut: 20 }), el('span', metin)); }

  function ucAdim(durum) {
    // durum: 0 = sınıf yok, 1 = sınıf var/öğrenci yok. Biten adım işaretlenir.
    function adim(n, baslik, metin) { return el('li', { class: durum >= n ? 'ogr-adim-bitti' : null }, el('span', el('b', baslik + ' '), metin, durum >= n ? el('span', { class: 'ikincil' }, ' (tamam)') : null)); }
    return el('ol', { class: 'adimlar ogr-adimlar' },
      adim(1, 'Sınıf oluşturun.', 'Bir ad ve hazırlanılan sınav yeter.'),
      adim(2, 'Masadayım’ı öğrencilere ulaştırın.', 'Okulda karekodu yazdırıp verin; öğrenci evde okutur. Kursta ya da özel derste karekodu gösterebilirsiniz.'),
      adim(3, 'Öğrenciler eklenir.', 'Öğrenci “Paylaş › Öğretmenime” ile bağlantı hazırlar; gelen bağlantıları açarsınız ya da hepsini bir kerede yapıştırırsınız.'));
  }
  /* Sınıf kalmadı ama ders denemeleri duruyor (son sınıf "Sınıfı sil" ile silindi; denemeler sınıfa bağlı değildir): boş ekranda silme yolu gösterilir.
     Ortak bilgisayarda sonra sınıf açan kişi, öncekinin denemesini ve notunu görmesin. */
  function kalanKutu() {
    if (ornekMi() || !dnmListe().length) return null;
    return el('div', { class: 'yigin sik ogr-kalan' }, el('p', 'Bu cihazda ders denemeleriniz duruyor. Sınıf oluşturduğunuzda “Derste denediğim” kartında görünür.'),
      el('div', { class: 'dugmeler' }, ui.dugme('Tüm öğretmen verisini sil', { tur: 'sade', simge: 'cop', tikla: tumunuSilSor })));
  }
  function karsilama() {
    document.title = 'Öğretmen ekranı · Masadayım';
    var f = sinifFormu();
    var form = el('section', { class: 'kart vurgu' },
      ui.baslik('arti', 'İlk sınıfınızı oluşturun'),
      bekleyen ? ui.bilgi(bekleyen.length > 1 ? bekleyen.length + ' özet bekliyor; sınıfı oluşturur oluşturmaz eklenmek üzere karşınıza gelecek.' : 'Açtığınız bağlantıdaki özet, sınıfı oluşturur oluşturmaz eklenmek üzere karşınıza gelecek.', 'iyi') : null,
      f.oge, ikincil(SORUMLULUK),
      el('div', { class: 'dugmeler' }, ui.dugme('Sınıfı oluştur', { tur: 'ana', tikla: function () { function olustur() { var d = f.al(); if (d) sinifOlustur(d); } if (!bekleyenSor(olustur)) olustur(); } }),
        ui.dugme('Yedekten geri yükle', { tur: 'sade', simge: 'yukle', tikla: geriYukle })),
      ikincil('Ücretsiz ve reklamsız. Hesap yok; sınıf bilgileri yalnız bu cihazda durur.'), kalanKutu());
    var anlat = el('div', { class: 'yigin genis' },
      el('div', { class: 'yigin' },
        el('h2', { class: 'ogr-buyuk' }, 'Sınıfınızın haftalık çalışmasını tek ekranda görün'),
        el('p', 'Öğrencileriniz özetlerini kendi istekleriyle paylaşır; bu sayfa onları bir sınıf (ya da tek öğrenci) olarak toplar. Üç adımda başlarsınız:'),
        ucAdim(0),
        el('div', { class: 'dugmeler' }, ui.dugme('Gelen özetleri ekle', { simge: 'arti', tikla: function () { topluEkle(null); } }),
          el('a', { class: 'dugme ikinci', href: '#/ornek' }, ui.simge('goz', { boyut: 20 }), 'Örnekle gez'))),
      null);
    var dahaEl = ui.akordeon('Daha: ne yapar, ne yapmaz?', [
        ui.kart(ui.baslik('tik', 'Ne yapar?'), el('ul', { class: 'madde-liste' },
          madde('tik', 'Bu hafta kaç özet geldiğini ve paylaşılan zorlanılan konuları ilk ekranda gösterir.'),
          madde('tik', 'Her öğrencinin süresini, deneme gidişini ve konu ilerlemesini hafta hafta izlemenizi sağlar.'),
          madde('tik', 'Ek çalışma bağlantısı ve karekodu üretir; durumu öğrencinin sonraki özetiyle döner.'))),
        ui.kart(ui.baslik('yasak', 'Ne yapmaz?'), el('ul', { class: 'madde-liste ogr-yapmaz' },
          madde('carpi', 'Öğrenciyi canlı izlemez; gördüğünüz, gönderildiği andaki özettir.'),
          madde('carpi', 'Çalışma notlarını, tek tek yanlışları ve saat saat dökümü göstermez.'),
          madde('carpi', 'Hesap açmaz; sınıf bilgileri yalnız bu cihazda, bu tarayıcıda durur.'),
          madde('carpi', 'Öğrencileri birbiriyle sıralamaz; mesajlaşma içermez.')),
          nedenKutu('Öğrenci onayı', 'Öğrenci onayı esastır: bağlantı göndermeyen öğrenci eklenmez. Sınıfı oluşturunca karekod ve tahtaya yazılacak hazır yönerge karşınıza gelir.')),
        gizlilikKutusu()]);
    var ilkX = bekleyen && bekleyen.length === 1 && bekleyen[0] && bekleyen[0].ozet && CM.ozetCiz ? bekleyen[0] : null, gelen = ilkX ? ilkX.ozet : null;
    if (gelen) {   // bağlantıyla ilk kez gelen öğretmen: önce özet, altında "Sınıfa ekle"; form doldurmadan görür
      var gk = el('div', { class: 'yigin genis ogr-gelen-ilk' });
      CM.ozetCiz(gk, gelen, { kim: 'ogretmen' });
      gk.appendChild(el('section', { class: 'kart vurgu' }, ui.baslik('arti', 'Bu özeti sınıfınıza ekleyin'),
        el('p', V.kalici ? 'Eklediğinizde özet bu cihazda saklanır; sonraki haftalar aynı öğrencinin altında birikir. Eklemezseniz sayfa kapanınca özet gider.'
          : 'Bu pencere kayıt saklayamıyor: eklediğiniz özet de sayfa kapanınca gider. Saklamak için bağlantıyı gizli olmayan bir pencerede açın.'),
        el('div', { class: 'dugmeler' }, ui.dugme('Sınıfa ekle', { tur: 'ana', simge: 'arti', tikla: function () { ilkEkleSor(ilkX); } }),
          ui.dugme('Yedekten geri yükle', { tur: 'sade', simge: 'yukle', tikla: geriYukle })),
        ikincil('Ücretsiz ve reklamsız. Hesap yok; sınıf bilgileri yalnız bu cihazda durur.'), kalanKutu()));
      kap.appendChild(gk);
      kap.appendChild(el('div', { class: 'ogr-karsilama' }, dahaEl));
      return;
    }
    kap.appendChild(el('div', { class: 'ogr-karsilama' }, anlat, el('div', { class: 'yigin genis' }, form), dahaEl));
  }

  /* ================= duyuru (öğrencilere yönerge) ================= */
  /* Okul öğrencisi özeti evde hazırlar, bağlantıyı okulun kullandığı kanaldan iletir; okulda karekod gösterilmez. Karekod yalnız kurs ve özel ders içindir. */
  var KISA_YONERGE = 'Masadayım’ı aç → Daha › Paylaş › Öğretmenime. Özetini okulunun ya da kursunun kanalından ilet.';
  var SORUMLULUK = 'Bu kayıtlar sizin cihazınızda ve sizin sorumluluğunuzdadır. Dönem bitince silebilirsiniz.';
  var KAREKOD_YOL = 'Okulda karekodu yazdırıp verin; öğrenci evde okutur. Kursta ya da özel derste karekodu gösterebilirsiniz.';
  function yonergeMetni(s) {
    return ['Merhaba,',
      'İstersen haftada bir özetini benimle paylaşabilirsin. En uygun zaman hafta sonu, tercihen Pazar akşamı: özet Pazartesi–Pazar haftasını taşır.',
      '',
      'Nasıl yapılır:',
      '1. Masadayım’ı aç: ' + CM.KOK,
      '2. Daha › Paylaş › Öğretmenime',
      '3. Hangi satırların gideceğini seç, “Bağlantıyı hazırla”ya dokun.',
      '4. “Bağlantıyı kopyala”ya bas; bağlantıyı okulunun ya da kursunun kullandığı resmî kanaldan ilet. Kursta ya da özel derste istersen karekodu da gösterebilirsin.',
      '(Masadayım’ı ilk kez açıyorsan önce kısa kurulumu yap ve birkaç gün çalışmanı kaydet; özet o kayıtlardan oluşur.)',
      '',
      'Bilmen gerekenler:',
      '- Paylaşmak senin kararın; istemediğin satırı kapatabilirsin.',
      '- 18 yaşından küçüksen velinle birlikte karar ver; bağlantıyı velin de iletebilir.',
      '- Özet haftalık toplamları taşır; tek tek yanlışların gitmez.',
      '- Çalışma notların özete girmez; “Takıldım” notu yalnız sen açarsan gider.',
      '- Bağlantıyı elinde bulunduran herkes özeti açabilir; yalnız göndermek istediğin kişiye gönder.',
      '- Okulunun böyle bir kanalı yoksa göndermen gerekmez.',
      '- Uygulama reklamsızdır; ad, okul, telefon sormaz.'].concat(s.ogretmen ? ['', s.ogretmen] : []).join('\n');
  }
  function kopyaDugme(ad, metinAl) {
    return ui.dugme(ad, { simge: 'liste', tikla: function () {
      ui.kopyala(typeof metinAl === 'function' ? metinAl() : metinAl).then(function (t) { ui.bildir(t ? 'Kopyalandı.' : 'Kopyalanamadı; metni seçip elle kopyalayın.'); });
    } });
  }
  function duyuruPenceresi(s, ilk) {
    var uzun = yonergeMetni(s);
    return ui.pencere({
      baslik: ilk ? 'Sınıf hazır: öğrencilere nasıl ulaştıracaksınız?' : 'Karekod ve duyuru', genis: true,
      icerik: [
        el('p', 'Metni okulunuzun ya da kursunuzun kullandığı kanaldan iletin ya da kısa hâlini tahtaya yazın.'),
        ui.bilgi('Öğrenci onayı esastır: paylaşmak istemeyen öğrenci eklenmez, bunun için gerekçe istenmez. 18 yaşından küçük öğrenciler kararı velileriyle birlikte verir.'),
        el('div', { class: 'yigin sik' }, el('h3', 'Karekod'), el('p', KAREKOD_YOL + ' Karekod yalnız Masadayım’ın adresidir.'),
          el('div', { class: 'dugmeler' }, ui.dugme('Karekodu büyük göster', { tur: 'ana', simge: 'telefon', tikla: function () { masaKarekod(); } }))),
        el('div', { class: 'yigin sik' }, el('h3', 'Tahtaya yazılacak kısa hâl'), el('p', { class: 'ogr-tahta' }, KISA_YONERGE), el('div', { class: 'dugmeler' }, kopyaDugme('Kısa hâli kopyala', KISA_YONERGE))),
        el('div', { class: 'yigin sik' }, el('h3', 'Duyuru metni'), el('pre', { class: 'ogr-metin', tabindex: '0' }, uzun), el('div', { class: 'dugmeler' }, kopyaDugme('Duyuru metnini kopyala', uzun)))
      ],
      eylemler: [{ ad: 'Tamam', tur: 'ana' }]
    });
  }

  /* ================= sınıf üst bölümü ================= */
  function sinifUstu(s, bolum) {
    var L = liste();
    var sec = L.length > 1 ? ui.secim({ etiket: 'Sınıf', secenekler: L.map(function (x) { return [x.id, x.ad]; }), secili: s.id, degisti: function (v) { git(v, bolum === 'o' ? 'bakis' : bolum); } }) : null;
    if (sec) sec.classList.add('ogr-sinif-sec');
    kap.appendChild(el('div', { class: 'ogr-bas' },
      el('div', { class: 'ogr-bas-ad' },
        sec || el('h2', { class: 'ogr-buyuk' }, s.ad),
        el('div', { class: 'sira' }, ui.rozet(programAd(s.program), 'mavi'))),   // sınıf mevcudu burada yazmaz: "N özet geldi" ile yan yana durunca göndermeyenler hesaplanır
      el('div', { class: 'dugmeler' },
        ui.dugme('Gelen özetleri ekle', { tur: 'ana', simge: 'arti', tikla: function () { topluEkle(s); } }),
        ui.dugme('Ek çalışma öner', { simge: 'odev', tikla: function () { odevFormu(s); } }),
        ui.dugme('Karekod ve duyuru', { tur: 'sade', simge: 'paylas', tikla: function () { duyuruPenceresi(s); } }))));
    kap.appendChild(ui.sekmeler({
      etiket: 'Sınıf bölümleri', secili: bolum,
      sekmeler: [{ kod: 'bakis', ad: 'Genel bakış' }, { kod: 'genel', ad: 'Sınıf gidişi' }, { kod: 'odev', ad: 'Ek çalışmalar' }, { kod: 'arac', ad: 'Daha' }],
      degisti: function (k) { git(s.id, k); }
    }));
  }
  function ogrDugme(s, o) {
    return el('a', { class: 'ogr-ad', href: adres(s.id, 'o', o.kimlik) }, gorunenAd(o));
  }

  /* 30 günde bir sakin yedek hatırlatması (veli sayfasındaki kartın aynısı). İlk kayıt ve erteleme tarihleri iç kayıtta, 'ogr' ile başlayan adlarla durur. */
  var YEDEK_UYARI = 'Yedek dosyası öğrenci adlarını ve özetlerini taşır; şifreli değildir. Okulun ortak bilgisayarında ya da ortak bir klasörde bırakmayın; kendi belleğinize alın, buradan silin.';
  function yedekHatirlat() {
    if (ornekMi() || !liste().some(function (s) { return s && Array.isArray(s.ogrenciler) && s.ogrenciler.length; })) return null;
    var bugun = T.bugun(), ilk = ic('ogrIlkKayit');
    if (typeof ilk !== 'string' || !T.gecerli(ilk)) {   // ilk değer: en eski sınıfın oluşturulduğu gün (aylardır kullanan öğretmen 30 gün daha beklemez)
      ilk = bugun;
      liste().forEach(function (x) { var g = x && typeof x.olusturma === 'string' ? x.olusturma.slice(0, 10) : ''; if (T.gecerli(g) && g < ilk) ilk = g; });
      ic('ogrIlkKayit', ilk);
    }
    var son = ic('ogrSonYedek'), sonVar = typeof son === 'string' && T.gecerli(son), ertele = ic('ogrYedekErtele');
    if (T.gunFark(bugun, sonVar ? son : ilk) < 30 || (typeof ertele === 'string' && ertele > bugun)) return null;
    return el('section', { class: 'kart sakin ogr-yedek-hatir', 'aria-label': 'Yedek hatırlatması' }, ui.baslik('indir', 'Yedek alın'),
      el('p', (sonVar ? 'Son yedeğiniz ' + T.gunFark(bugun, son) + ' gün önce.' : 'Bu cihazda yedek alınmadı.') + ' Bütün sınıfın kaydı bu cihazda duruyor.'),
      el('div', { class: 'dugmeler' }, ui.dugme('Yedek al', { tur: 'ana', simge: 'indir', tikla: yedekAl }),
        ui.dugme('Kapat', { tur: 'sade', etiket: 'Yedek hatırlatmasını kapat; 30 gün sonra yeniden hatırlatılır', tikla: function () { ic('ogrYedekErtele', T.ekle(bugun, 30)); odakIste = 'acilis'; ciz(); } })),
      ikincil(YEDEK_UYARI));
  }

  /* ================= genel bakış ================= */
  /* Sınıfı silme: önce sorulur, sonra geri alınabilir ("Daha" bölümü ve dönem kartı aynı yolu kullanır). */
  function sinifSilSor(s) {
    ui.onayla({ siz: true, baslik: 'Sınıf silinsin mi?', metin: s.ad + ' sınıfı, ' + s.ogrenciler.length + ' öğrencinin özetleri ve notlarınızla birlikte bu cihazdan silinir.' +
      (dnmListe().length ? ' Ders denemeleriniz sınıfa bağlı değildir, silinmez; onları “Tüm öğretmen verisini sil” siler.' : ''), evet: 'Sınıfı sil', hayir: 'Vazgeç', tehlike: true }).then(function (evet) {
      if (!evet) return;
      var LL = liste(), yer = LL.indexOf(s); if (yer >= 0) LL.splice(yer, 1);
      V.koy(KOL, LL).then(function () { sonra(function () {
        window.location.hash = '#/'; ciz();
        ui.bildir('Sınıf silindi.', { geriAl: geri(function () { var Y = liste(); Y.splice(Math.min(yer, Y.length), 0, s); V.koy(KOL, Y).then(function () { git(s.id, 'arac'); }); }) });
      }); });
    });
  }
  /* Dönemi biten sınıf (23.12): 120 gün özet gelmediyse bir kez sorulur. Kendiliğinden hiçbir şey silinmez; "Sakla" denince yeni özet gelene kadar yeniden sorulmaz. */
  var DONEM_GUN = 120;
  function donemSonu(s) {
    var son = '';
    s.ogrenciler.forEach(function (o) { var g = utGun(sonOzet(o)); if (g && T.gecerli(g) && g > son) son = g; });
    if (!son && s.olusturma && !isNaN(Date.parse(s.olusturma))) son = T.iso(new Date(s.olusturma));
    if (!son) return null;
    var gun = Math.round((Date.parse(T.bugun() + 'T00:00:00Z') - Date.parse(son + 'T00:00:00Z')) / 86400000), sak = ekAyar('donemSakla');
    return gun >= DONEM_GUN && !(sak && typeof sak === 'object' && sak[s.id] === son) ? { son: son, ay: Math.floor(gun / 30) } : null;
  }
  function donemKarti(s) {
    var d = ornekMi() || !V.kalici ? null : donemSonu(s);
    if (!d) return null;
    return el('section', { class: 'kart', id: 'ogrDonem' }, ui.baslik('takvim', 'Bu sınıftan ' + d.ay + ' aydır özet gelmedi'),
      el('p', 'Dönem bittiyse sınıfı silebilirsiniz. Siz silmedikçe hiçbir kayıt silinmez.'),
      el('div', { class: 'dugmeler' },
        ui.dugme('Sakla', { tur: 'ana', tikla: function () {
          var m = ekAyar('donemSakla'), y = {}, k; if (m && typeof m === 'object') for (k in m) if (Object.prototype.hasOwnProperty.call(m, k) && sinifBul(k)) y[k] = m[k];
          y[s.id] = d.son; ekAyarYaz('donemSakla', y).then(function () { ciz(); ui.bildir('Sınıf saklanıyor. Yeni özet gelene kadar sorulmaz.'); });
        } }),
        ui.dugme('Yedek al', { simge: 'indir', tikla: yedekAl }),
        ui.dugme('Sınıfı sil', { tur: 'tehlike', simge: 'cop', tikla: function () { sinifSilSor(s); } })));
  }

  function bakisEkrani(s) {
    if (!s.ogrenciler.length) {
      kap.appendChild(el('section', { class: 'kart vurgu' }, ui.baslik('kisi', 'Sınıf hazır; sıra öğrencilerde'),
        ucAdim(1),
        el('div', { class: 'dugmeler' },
          ui.dugme('Duyuru metni', { tur: 'ana', simge: 'paylas', tikla: function () { duyuruPenceresi(s); } }),
          ui.dugme('Gelen özetleri ekle', { simge: 'arti', tikla: function () { topluEkle(s); } }),
          ui.dugme('Masadayım’ın karekodu', { tur: 'sade', simge: 'telefon', tikla: function () { masaKarekod(); } })),
        ikincil('Karekod: okulda yazdırıp verin; kursta ya da özel derste gösterebilirsiniz.'),
        el('div', { class: 'yigin sik' }, ikincil('Tahtaya yazılacak kısa yönerge:'), el('p', { class: 'ogr-tahta' }, KISA_YONERGE)),
        ikincil('Öğrenci onayı esastır: bağlantı göndermeyen öğrenci eklenmez.')));
      return;
    }
    var M = null, uclu = el('div', { class: 'ogr-uclu' }), yh = yedekHatirlat(), odak = odakIste, dk = donemKarti(s);
    odakIste = null;
    if (dk) kap.appendChild(dk);
    var acBas = el('h2', { class: 'kart-baslik' }, 'Bu hafta', el('span', { class: 'ikincil' }, ' · ' + s.ad));
    var acilis = el('section', { class: 'kart vurgu ogr-acilis' }, acBas);
    kap.appendChild(acilis);
    if (odak === 'acilis') { acBas.setAttribute('tabindex', '-1'); odakVer(acBas); }
    var dnmYer = el('div', { class: 'ogr-dnm-yer' });
    kap.appendChild(dnmYer);
    if (yh) kap.appendChild(yh);
    kap.appendChild(uclu);
    parca(function () { M = modeller(s); acilisDoldur(acilis, s, M, uclu); });
    parca(function () { var dk = denemeKart(s); if (!dk) return; dnmYer.appendChild(dk); if (odak === 'deneme') odakVer(dk.querySelector('[data-dnm-odak]') || dk.querySelector('summary')); });
    parca(function () { uclu.appendChild(konuKart(s)); uclu.appendChild(odevKart(s)); });
    parca(function () { kap.appendChild(uyariKart(s, M)); });
    parca(function () { kap.appendChild(CM.acilir.kart(tabloKart(s, M, odak === 'gizle'), { ekran: 'ogrbakis', kod: 'ogrenciler', ilk: true, ozet: 'Son özet tarihleri' })); });
    parca(function () { kap.appendChild(gelmeyenKutu(s, M)); });
  }

  /* Açılış satırı: yalnız GELEN özet sayısı ve (eşik tutarsa) ortak zorlanılan konu. Göndermeyen sayısı, sınıf mevcudu ve "görüşmek iyi olabilir" sayısı burada yazmaz. */
  function sayiEki(n) {   // 13 → "ü" (13’ü), 6 → "sı", 20 → "si": "N öğrenciden M’i" kalıbı için
    var b = n % 10, o = Math.floor(n / 10) % 10;
    if (b) return ['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][b];
    if (o) return ['', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'][o];
    return n ? 'ü' : 'ı';
  }
  /* Ortak konu eşiği: en az 5 paylaşan ve yarıdan çoğu. Açılış satırı ile konu kartı aynı işlevi okur; tek ya da iki öğrencinin konusu öne çıkmaz. */
  function cogunluk(z) { var ilk = z.liste[0]; return ilk && z.paylasan >= 5 && ilk.n * 2 > z.paylasan ? ilk : null; }
  function cogunlukCumle(z, ilk) { return 'Son iki haftanın özetlerinde zorlandığı konuyu paylaşan ' + z.paylasan + ' öğrenciden ' + ilk.n + '’' + sayiEki(ilk.n) + ' aynı konuyu yazdı: ' + noktala(ilk.ad); }
  function buHaftaGelen(M) { var hb = T.haftaBasi(); return M.filter(function (m) { return m.oz && m.oz.hb >= hb; }).length; }
  function gecenHaftaGelen(M) { var g = T.ekle(T.haftaBasi(), -7); return M.filter(function (m) { return m.o.ozetler.some(function (x) { return x.hb === g; }); }).length; }
  /* Bu hafta özet yoksa (öğrenci Pazar akşamı gönderir; her Pazartesi sabahı böyledir) geçen haftanın sayısı yazar: konu satırı o özetlerden okunur, ikisi çelişmez. */
  function gelenYazi(M) {
    var n = buHaftaGelen(M), g = n ? 0 : gecenHaftaGelen(M);
    return n ? n + ' özet geldi.' : g ? 'Geçen hafta ' + g + ' özet geldi. Bu haftanın özetleri geldikçe burada sayılır.' : 'Bu haftanın ilk özeti gelince burada görünür.';
  }
  function acilisDoldur(k, s, M, hedef) {
    var z = zayifSiklik(s), ilk = cogunluk(z);
    k.appendChild(el('p', { class: 'ogr-acilis-sayi' }, gelenYazi(M)));
    if (!ilk) return;
    k.appendChild(el('p', cogunlukCumle(z, ilk)));
    k.appendChild(el('div', { class: 'dugmeler' },
      ui.dugme('Ek çalışma hazırla', { tur: 'ana', simge: 'odev', etiket: ilk.ad + ' için ek çalışma hazırla', tikla: function () { konudanOdev(s, ilk.ad, null); } }),
      ui.dugme('Ayrıntılar', { tur: 'sade', etiket: 'Ayrıntılar: zorlanılan konular', tikla: function () {
        if (hedef.scrollIntoView) hedef.scrollIntoView({ block: 'start' });
        var h = hedef.querySelector ? hedef.querySelector('h2') : null;
        if (h) { try { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      } })));
  }

  /* ---------- derste denediğim (P22) ----------
     "Sınıf hangi konuda zorlanıyor?" bilgisi yalnız öğrenciye iş çıkarmasın: öğretmen kendi dersinde deneyeceği TEK küçük şeyi seçer, iki hafta dener.
     Kayıt: ogr_ek['.ayar'].denemeler = [{bas, kod | metin, konu?, haftalar: [{hb, d}], karar, not, kapali?}]
       bas: seçildiği gün · yedekle birleşirken anahtar: gün + denemenin kendisi (dnmAnahtar) · kapali: 1 = karar yazılmadan geçmişe indi (yedekten gelen açık
       deneme, bu cihazda başka bir deneme açıkken; aynı anda tek deneme kuralı bozulmasın) · kod: 'konu' (konu adıyla) | hazır denemenin kodu · metin: öğretmenin kendi cümlesi (en çok 120 harf)
       · haftalar: haftada bir "Denedim" (d: 1) / "Fırsat olmadı" (d: 0) · karar: iki hafta sonra '' | 'surdur' | 'degistir' | 'birak' · not: isteğe bağlı bir cümle.
     Öğrenci adı, sınıf adı ve SAYI saklanmaz ("9 öğrencinin paylaştığına göre" yalnız seçim anında ekranda yazar). Aynı anda yalnız bir deneme açıktır.
     Yalnız bu cihazda durur: okula, öğrenciye, özete, tabloya, kopyalanan metne ve yazdırılan sayfaya girmez; yedeğe girer ve tarih anahtarıyla birleşir.
     Ekranda "kanıtlanmış", "artırır" gibi söz yok; "önce 9, şimdi 5 öğrenci" türü karşılaştırma yapılmaz. Yazdırma ve dışa aktarma yoktur (performans belgesi olmasın). */
  var DENEME = [
    ['iki', 'Derse, geçen haftadan iki kısa soruyla başlayacağım.'],
    ['bekle', 'Soruyu sorduktan sonra birkaç saniye bekleyeceğim.'],
    ['cikis', 'Dersin sonunda tek kısa soru soracağım; sonraki derse yanıtlara göre başlayacağım.']
  ];
  var DNM_EN = 120, DNM_NOT_EN = 200, DNM_GUN = 14, DNM_KARAR = { surdur: 'Sürdürdünüz', degistir: 'Değiştirdiniz', birak: 'Bıraktınız' };
  var dnmHal = { acik: false, yaz: false, taslak: '', not: '' }, dnmOrnek = [];   // kartın geçici hâli (kayıt değil); örnek modunda denemeler yalnız bellekte
  function dnmTemiz(x) {
    if (!x || typeof x !== 'object' || typeof x.bas !== 'string' || !T.gecerli(x.bas)) return null;
    var y = { bas: x.bas }, kod = typeof x.kod === 'string' ? x.kod : '', gor = {};
    if (kod === 'konu' && typeof x.konu === 'string' && kirp(x.konu, 80)) { y.kod = 'konu'; y.konu = kirp(x.konu, 80); }
    else if (DENEME.some(function (a) { return a[0] === kod; })) y.kod = kod;
    else if (typeof x.metin === 'string' && kirp(x.metin, DNM_EN)) y.metin = kirp(x.metin, DNM_EN);
    else return null;
    y.haftalar = (Array.isArray(x.haftalar) ? x.haftalar : []).filter(function (h) { if (!h || typeof h.hb !== 'string' || !T.gecerli(h.hb) || gor[h.hb]) return false; gor[h.hb] = 1; return true; })
      .slice(-60).map(function (h) { return { hb: h.hb, d: h.d === 1 ? 1 : 0 }; });
    y.karar = Object.prototype.hasOwnProperty.call(DNM_KARAR, x.karar) ? x.karar : '';
    y.not = typeof x.not === 'string' ? kirp(x.not, DNM_NOT_EN) : '';
    if (!y.karar && x.kapali === 1) y.kapali = 1;
    return y;
  }
  /* Bir denemenin kimliği: başladığı gün + ne olduğu. Aynı gün başlamış iki AYRI deneme (biri cihazda, biri yedekte) birbirinin yerine sayılmaz. */
  function dnmAnahtar(x) { return x && typeof x.bas === 'string' ? x.bas + '|' + (x.metin ? 'm|' + x.metin : (x.kod || '') + '|' + (x.kod === 'konu' ? x.konu || '' : '')) : null; }
  function dnmSira(a, b) { return String(a && a.bas) < String(b && b.bas) ? -1 : String(a && a.bas) > String(b && b.bas) ? 1 : 0; }
  function dnmTemizListe(L) { return (Array.isArray(L) ? L : []).map(dnmTemiz).filter(Boolean).sort(dnmSira); }
  function dnmListe() { return dnmTemizListe(ornekMi() ? dnmOrnek : ekAyar('denemeler')); }
  /* Açık deneme: en son başlayan ve kararı verilmemiş olan; "kapali" işaretliler sayılmaz. (Yedekle birleşince eski tarihli kararsız bir kayıt gelirse o,
     geçmişte "karar yazılmadı" diye durur.) */
  function dnmAcik(L) { var A = L.filter(function (x) { return x && x.kapali !== 1; }), son = A[A.length - 1]; return son && !son.karar ? son : null; }
  /* Türkçe yönelme eki: “Üslü sayılar”a, “Denklemler”e, “Olasılık”a, “Hücre”ye */
  function yonelme(ad) {
    var m = String(ad).toLocaleLowerCase('tr').match(/[aeıioöuü](?=[^aeıioöuü]*$)/), unlu = m ? m[0] : 'e', ek = 'aıou'.indexOf(unlu) >= 0 ? 'a' : 'e';
    return (/[aeıioöuü]$/.test(String(ad).toLocaleLowerCase('tr')) ? 'y' : '') + ek;
  }
  /* Tırnak içinde gösterim: cümlenin kendi tırnağı (konu adı) tek tırnağa döner; iç içe aynı tırnak çıkmaz. */
  function dnmTirnakli(d) { return '“' + dnmMetni(d).replace(/“/g, '‘').replace(/”/g, '’') + '”'; }
  function dnmMetni(d) {
    if (d.metin) return d.metin;
    if (d.kod === 'konu') return 'Dersin ilk beş dakikasında “' + d.konu + '”' + yonelme(d.konu) + ' döneceğim.';
    var h = DENEME.filter(function (a) { return a[0] === d.kod; })[0];
    return h ? h[1] : '';
  }
  /* fn(L): kayıtlı diziyi yerinde değiştirir. Promise<bool> (false: saklanamadı) */
  function dnmYaz(fn) {
    if (ornekMi()) { fn(dnmOrnek); return Promise.resolve(true); }
    if (!EKK) return Promise.resolve(false);
    return EKK.degistir(EK_AYAR, function (a) { if (!Array.isArray(a.denemeler)) a.denemeler = []; fn(a.denemeler); a.denemeler.sort(dnmSira); });
  }
  function dnmYeni(L, alan) {   // tarih seçildiği gündür; yalnız aynı gün AYNI deneme zaten kayıtlıysa (anahtar çakışır) bir gün ileri alınır
    var y = { bas: T.bugun(), haftalar: [], karar: '', not: '' };
    if (alan.metin) y.metin = alan.metin; else { y.kod = alan.kod; if (alan.kod === 'konu') y.konu = alan.konu; }
    while (L.some(function (x) { return dnmAnahtar(x) === dnmAnahtar(y); })) y.bas = T.ekle(y.bas, 1);
    L.push(y);
  }
  /* İkinci deneme, birincisi kapanmadan açılmaz: depodaki hâle bakılır (öbür sekmede az önce seçilmiş olabilir). */
  function dnmBaslat(alan) { return dnmYaz(function (L) { if (dnmAcik(dnmTemizListe(L))) return; dnmYeni(L, alan); }); }
  /* a: açık denemenin anahtarı (dnmAnahtar) */
  function dnmBul(L, a) { var i; for (i = 0; i < L.length; i++) if (L[i] && !L[i].karar && L[i].kapali !== 1 && dnmAnahtar(L[i]) === a) return L[i]; return null; }
  function dnmHafta(a, hb, d) {
    return dnmYaz(function (L) {
      var x = dnmBul(L, a), h = null; if (!x) return;
      if (!Array.isArray(x.haftalar)) x.haftalar = [];
      x.haftalar.forEach(function (y) { if (y && y.hb === hb) h = y; });
      if (h) h.d = d; else x.haftalar.push({ hb: hb, d: d });
    });
  }
  function dnmKarar(a, karar, not) {
    return dnmYaz(function (L) {
      var x = dnmBul(L, a); if (!x) return;
      x.karar = karar; x.not = kirp(not, DNM_NOT_EN);
      if (karar === 'surdur') dnmYeni(L, x.metin ? { metin: x.metin } : { kod: x.kod, konu: x.konu });   // aynı deneme iki hafta daha
    });
  }
  /* Yanlış seçim geri alınır: yalnız hiçbir hafta işaretlenmemişken (işaretlenen deneme geçmiştir, silinmez). */
  function dnmGeriAl(a) { return dnmYaz(function (L) { var x = dnmBul(L, a); if (x && !(Array.isArray(x.haftalar) && x.haftalar.length)) L.splice(L.indexOf(x), 1); }); }
  /* Yedekteki denemeler cihazdakilerle birleşir; cihazda olan hiçbir şey EZİLMEZ. L yerinde değişir; döner: {ek, hafta, karar, indi}
       · cihazda olmayan deneme eklenir (ek). Kararsızsa ve cihazda zaten açık bir deneme varsa "kapali" işaretiyle geçmişe iner (indi): cihazdaki açık kalır.
       · aynı deneme (aynı gün, aynı deneme) iki yerde de varsa: hafta işaretleri hafta başıyla birleşir (cihazdaki işaret kalır, olmayan eklenir: hafta);
         karar ve not yalnız cihazda boşsa alınır (karar). */
  function dnmBirlesim(L, G) {
    var r = { ek: 0, hafta: 0, karar: 0, indi: 0 }, var_ = {}, yeni = [], acikVar;
    L.forEach(function (x) { var a = dnmAnahtar(x); if (a && !var_[a]) var_[a] = x; });
    G.forEach(function (y) {
      var x = var_[dnmAnahtar(y)], hb = {};
      if (!x) { yeni.push(y); return; }
      if (!Array.isArray(x.haftalar)) x.haftalar = [];
      x.haftalar.forEach(function (h) { if (h) hb[h.hb] = 1; });
      y.haftalar.forEach(function (h) { if (hb[h.hb] === 1) return; hb[h.hb] = 1; x.haftalar.push({ hb: h.hb, d: h.d }); r.hafta++; });
      x.haftalar.sort(function (a, b) { return a.hb < b.hb ? -1 : a.hb > b.hb ? 1 : 0; });
      if (!x.karar && y.karar) { x.karar = y.karar; delete x.kapali; r.karar++; if (!x.not && y.not) x.not = y.not; }
      else if (!x.not && y.not && (x.karar || '') === y.karar) { x.not = y.not; r.karar++; }
    });
    acikVar = !!dnmAcik(dnmTemizListe(L));   // birleşmeden SONRAKİ hâle bakılır: yedek cihazdaki denemeyi kapattıysa devamı açık gelir
    yeni.forEach(function (y) {
      y = kopya(y);
      if (!y.karar && y.kapali !== 1 && acikVar) { y.kapali = 1; r.indi++; }
      L.push(y); var_[dnmAnahtar(y)] = y; r.ek++;
    });
    L.sort(dnmSira);
    return r;
  }
  /* Promise<{ek, hafta, karar, indi, hata}> · hata: yazılamadı */
  function dnmBirlestir(G) {
    var bos = { ek: 0, hafta: 0, karar: 0, indi: 0, hata: false }, r = bos;
    if (!EKK || !G.length) return Promise.resolve(bos);
    var on = dnmBirlesim(kopya(Array.isArray(ekAyar('denemeler')) ? ekAyar('denemeler') : []), G);
    if (!on.ek && !on.hafta && !on.karar) return Promise.resolve(bos);
    return EKK.degistir(EK_AYAR, function (a) { if (!Array.isArray(a.denemeler)) a.denemeler = []; r = dnmBirlesim(a.denemeler, G); }).then(function (t) {
      r.hata = t === false && V.kalici; return r;
    });
  }
  /* "Geri al": yedeğin getirdiği çıkar, sonradan yapılan durur. simdi: şimdiki dizi · sonra: yüklemeden hemen sonraki · once: yüklemeden önceki. Yeni dizi döner.
     Yedeğin eklediği deneme dokunulmadıysa çıkar; birleşen denemede yedeğin eklediği hafta işareti ve karar (değişmediyse) geri alınır. Cihazdaki kayıt silinmez. */
  function dnmGeriCikar(simdi, sonra, once) {
    var S = {}, O = {}, J = JSON.stringify;
    sonra.forEach(function (x) { var a = dnmAnahtar(x); if (a) S[a] = x; });
    once.forEach(function (x) { var a = dnmAnahtar(x); if (a) O[a] = x; });
    return simdi.map(function (x) {
      var a = dnmAnahtar(x), s = a ? S[a] : null, o = a ? O[a] : null, oh = {}, sh = {};
      if (!s) return x;
      if (!o) return J(x) === J(s) ? null : x;
      (Array.isArray(o.haftalar) ? o.haftalar : []).forEach(function (h) { if (h) oh[h.hb] = 1; });
      (Array.isArray(s.haftalar) ? s.haftalar : []).forEach(function (h) { if (h) sh[h.hb] = J(h); });
      x = kopya(x);
      x.haftalar = (Array.isArray(x.haftalar) ? x.haftalar : []).filter(function (h) { return !(h && sh[h.hb] && !oh[h.hb] && J(h) === sh[h.hb]); });
      if ((o.karar || '') !== (s.karar || '') && x.karar === s.karar) { x.karar = o.karar || ''; if (o.kapali === 1) x.kapali = 1; }
      if ((o.not || '') !== (s.not || '') && x.not === s.not) x.not = o.not || '';
      return x;
    }).filter(Boolean);
  }
  function denemeKart(s) {
    if (!EKK && !ornekMi()) return null;   // ek kayıt katmanı yüklenmediyse (eski sayfa dosyası önbellekte) kart çizilmez: saklanamayacak seçim yaptırılmaz
    var L = dnmListe(), acik = dnmAcik(L), gecmis = L.filter(function (d) { return d !== acik; }), bugun = T.bugun(), bu = T.haftaBasi(), k = el('div', { class: 'yigin ogr-dnm-ic' });
    function yenile() { dnmHal.acik = true; odakIste = 'deneme'; ciz(); }
    function yazdi(soz) { return soz.then(function (t) { if (t === false) ui.bildir('Seçiminiz kaydedilemedi. Sayfayı yenileyip yeniden deneyin.', { tur: 'uyari', sure: 0 }); yenile(); }); }
    function sec(alan) { return function () { dnmHal.yaz = false; dnmHal.taslak = ''; yazdi(dnmBaslat(alan)); }; }
    if (!acik) {
      var z = zayifSiklik(s), ilk = z.liste[0], liste = el('div', { class: 'ogr-dnm-liste', role: 'group', 'aria-label': 'Hazır denemeler' });
      k.appendChild(el('p', { 'data-dnm-odak': '', tabindex: '-1' }, 'Önümüzdeki iki hafta derste tek küçük şey deneyin. Bu cihazda kalır; okula ya da öğrenciye gönderilmez.'));
      /* Konu satırı: konuyu en az 5 öğrenci paylaştıysa ve aynı konu en az 3 öğrencide görünüyorsa. Sayı yalnız burada yazar, saklanmaz. */
      if (ilk && z.paylasan >= 5 && ilk.n >= 3) liste.appendChild(ui.dugme(dnmMetni({ kod: 'konu', konu: kirp(ilk.ad, 80) }) + ' (' + z.paylasan + ' öğrencinin paylaştığına göre)', { sinif: 'ogr-dnm-sec', tikla: sec({ kod: 'konu', konu: kirp(ilk.ad, 80) }) }));
      DENEME.forEach(function (a) { liste.appendChild(ui.dugme(a[1], { sinif: 'ogr-dnm-sec', tikla: sec({ kod: a[0] }) })); });
      k.appendChild(liste);
      if (!dnmHal.yaz) k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Kendim yazayım', { tur: 'sade', simge: 'kalem', tikla: function () { dnmHal.yaz = true; yenile(); } })));
      else {
        var hata = el('p', { class: 'uyari-satir', role: 'alert', hidden: true }), girdi = ui.girdi({ en: DNM_EN, yer: 'ör. Her derste bir öğrenciye tahtada çözdüreceğim.', autocomplete: 'off' });
        girdi.setAttribute('data-dnm-odak', '');
        if (dnmHal.taslak) girdi.value = dnmHal.taslak;
        girdi.addEventListener('input', function () { dnmHal.taslak = girdi.value; });
        k.appendChild(ui.alan('Kendi denemeniz', girdi, { ipucu: 'Derste kendi yapacağınız şeyi yazın. Öğrenci adı yazmayın.' }));
        k.appendChild(hata);
        k.appendChild(el('div', { class: 'dugmeler' },
          ui.dugme('Kaydet', { tur: 'ikinci', tikla: function () { var v = kirp(girdi.value, DNM_EN); if (!v) { hata.textContent = 'Önce denemenizi yazın.'; hata.hidden = false; girdi.focus(); return; } sec({ metin: v })(); } }),
          ui.dugme('Vazgeç', { tur: 'sade', tikla: function () { dnmHal.yaz = false; dnmHal.taslak = ''; yenile(); } })));
      }
    } else {
      var isaret = acik.haftalar.filter(function (h) { return h.hb === bu; })[0] || null;
      var acikA = dnmAnahtar(acik);
      k.appendChild(el('p', { class: 'ogr-dnm-secili', 'data-dnm-odak': '', tabindex: '-1' }, dnmTirnakli(acik)));
      k.appendChild(ikincil(T.trTarih(acik.bas) + ' günü seçtiniz. Bu cihazda kalır; okula ya da öğrenciye gönderilmez.'));
      if (T.gunFark(bugun, acik.bas) >= DNM_GUN) {
        var notG = ui.girdi({ en: DNM_NOT_EN, autocomplete: 'off' });
        if (dnmHal.not) notG.value = dnmHal.not;
        notG.addEventListener('input', function () { dnmHal.not = notG.value; });
        var karar = function (kod) { return function () { var n = notG.value; dnmHal.not = ''; yazdi(dnmKarar(acikA, kod, n)); }; };
        k.appendChild(el('h3', 'İki hafta oldu. Ne yapacaksınız?'));
        k.appendChild(ui.alan('İsterseniz bir cümle yazın', notG, { ipucu: 'Yalnız siz görürsünüz. Öğrenci adı yazmayın.' }));
        k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Sürdürüyorum', { tur: 'ikinci', tikla: karar('surdur') }), ui.dugme('Değiştiriyorum', { tur: 'ikinci', tikla: karar('degistir') }), ui.dugme('Bırakıyorum', { tur: 'ikinci', tikla: karar('birak') })));
      } else {
        var hafta = function (ad, d) {
          var b = ui.dugme(ad, { tur: 'ikinci', tikla: function () { yazdi(dnmHafta(acikA, bu, d)); } });
          b.setAttribute('aria-pressed', isaret && isaret.d === d ? 'true' : 'false');
          return b;
        };
        k.appendChild(el('h3', 'Bu hafta denediniz mi?'));
        k.appendChild(el('div', { class: 'dugmeler ogr-dnm-hafta' }, hafta('Denedim', 1), hafta('Fırsat olmadı', 0)));
        if (!acik.haftalar.length) k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Seçimi geri al', { tur: 'sade', tikla: function () { yazdi(dnmGeriAl(acikA)); } })));
      }
    }
    if (gecmis.length) {
      k.appendChild(ui.akordeon('Denediklerim', el('ul', { class: 'ogr-dnm-gecmis' }, gecmis.slice().reverse().map(function (d) {
        return el('li', el('span', dnmTirnakli(d)), ikincil(T.trTarih(d.bas, { yil: true }) + ' · ' + (DNM_KARAR[d.karar] || 'Karar yazılmadı') + (d.not ? ' · Notunuz: ' + d.not : '')));
      }))));
    }
    var kart = ui.akordeon('Derste denediğim', k, { acik: dnmHal.acik });
    kart.classList.add('ogr-deneme');
    kart.addEventListener('toggle', function () { dnmHal.acik = !!kart.open; });
    return kart;
  }

  /* "Özeti gelmeyenler": genel bakışın EN SONUNDA, her cihazda ve her açılışta kapalı; başlıkta ad, sayı ve rozet yok. Açık/kapalı seçimi hatırlanmaz. */
  function gelmeyenKutu(s, M) {
    var sessiz = M.filter(function (m) { return !m.guncel; }).sort(ozetSira), k = el('div', { class: 'yigin' });
    if (sessiz.length) {
      k.appendChild(el('ul', { class: 'liste' }, sessiz.slice(0, 6).map(function (m) {
        return el('li', { class: 'ogr-satir' }, ogrDugme(s, m.o), ikincil(m.oz ? 'son özet ' + sonOzetYazi(m.oz) : 'Henüz özet yok'));
      })));
      if (sessiz.length > 6) k.appendChild(ikincil('ve ' + (sessiz.length - 6) + ' öğrenci daha.'));
      k.appendChild(ikincil('Özet gelmemesi, çalışılmadığı anlamına gelmez: ' + (sessiz.length === 1 ? 'bu öğrencinin' : 'bu öğrencilerin') + ' son özeti geçen haftadan önceye ait.'));
    } else k.appendChild(el('p', 'Son iki haftada özeti gelmeyen öğrenci yok.'));
    buHaftaEksik(s, M, k);
    var d = ui.akordeon('Özeti gelmeyenler', k);
    d.classList.add('ogr-gelmeyen');
    return d;
  }
  // Kutunun içi: bu hafta gelen özet sayısı ve adsız hatırlatma metni.
  var HATIRLATMA = 'Hatırlatma: bu haftanın çalışma özetini isteyen hafta sonu gönderebilir. ' + KISA_YONERGE + ' Herkesin gördüğü bir gruba yazma. Paylaşmak senin kararın.';
  /* Hafta bitmeden hiçbir öğrenci için "bu hafta gelmedi" denmez. Geçen hafta göndermeyenler ikinci kez adıyla sayılmaz: üstteki listede son özet tarihleriyle zaten durur. */
  function buHaftaEksik(s, M, k) {
    var gelen = buHaftaGelen(M);
    k.appendChild(el('h3', 'Bu haftanın özeti'));
    k.appendChild(el('p', gelenYazi(M)));
    if (gelen < M.length) {
      k.appendChild(el('div', { class: 'dugmeler' }, kopyaDugme('Hatırlatma metnini kopyala', HATIRLATMA)));
      k.appendChild(ikincil('Hatırlatma metni ad içermez. Göndermek her hafta öğrencinin kendi seçimidir. Hafta Pazartesi başlar, Pazar biter.'));
    }
  }

  /* Adıyla bilinen dersi ve konuyu sınıfın sınav listesinde arar; bulamazsa yazılı ad olarak forma düşer. */
  function konudanOdev(s, konuAd, dersAd) {
    var t = { baslik: konuAd ? kirp(konuAd + ' tekrarı', 80) : kirp(dersAd + ' tekrarı', 80), ders: dersAd || '', dersAd: dersAd || '', konu: konuAd || '', konuAd: konuAd || '' };
    sinifDersleri(s).some(function (d) {
      if (dersAd && d.ad === dersAd) { t.ders = d.kod; if (!konuAd) return true; }
      if (!konuAd) return false;
      var a = S.konuAgaci(d.kod, { gizliDahil: true });
      return !!a && a.uniteler.some(function (u) { return u.konular.some(function (x) { if (String(x.ad).replace(/[’‘'`]/g, '') === String(konuAd).replace(/[’‘'`]/g, '')) { t.ders = d.kod; t.dersAd = d.ad; t.konu = x.id; return true; } return false; }); });
    });
    odevFormu(s, null, t);
  }
  function konudanDugme(s, konuAd, dersAd) { return ui.dugme('Ek çalışma hazırla', { tur: 'sade', sinif: 'kucuk', etiket: (konuAd || dersAd) + ' için ek çalışma hazırla', tikla: function () { konudanOdev(s, konuAd, dersAd); } }); }
  function konuKart(s) {
    var z = zayifSiklik(s), ih = ihmalSiklik(s);
    var k = el('section', { class: 'kart' }, ui.baslik('analiz', 'Sınıf hangi konuda zorlanıyor?'));
    if (z.liste.length) {
      var ilkKonu = cogunluk(z), sayili = z.paylasan >= 5;   // 5 paylaşanın altında sayı yazmaz: az kişide sayı, öğrenciyi ele verir
      if (ilkKonu) k.appendChild(el('p', { class: 'ogr-cogunluk' }, cogunlukCumle(z, ilkKonu)));
      k.appendChild(el('ul', { class: 'liste' }, z.liste.slice(0, 5).map(function (x) {
        return el('li', { class: 'ogr-satir' }, el('span', { class: 'ogr-satir-ad' }, x.ad), sayili ? el('span', { class: 'rozet' + (x.n > 1 ? ' sari' : '') }, x.n + ' / ' + z.paylasan + ' öğrencide') : null, konudanDugme(s, x.ad, null));
      })));
      k.appendChild(ikincil(sayili ? 'Zorlanılan konular satırını paylaşan ' + z.paylasan + ' öğrencinin güncel özetinden. Birden çok öğrencide görünen konuyu sınıfta yeniden ele almak isteyebilirsiniz.' : 'Zorlanılan konular satırını paylaşan öğrencilerin güncel özetinden.'));
    } else {
      k.appendChild(el('p', z.paylasan ? 'Güncel özetlerde zorlanılan konu görünmüyor.' : 'Henüz zorlanılan konu bilgisi gelmedi.'));
      k.appendChild(ikincil('Bir konu, öğrenci son 30 günde o konuda en az 20 soru çözüp yarıdan azını doğru yaptığında burada görünür.'));
    }
    if (ih.liste.length) {
      k.appendChild(el('p', el('b', 'Bir süredir bakılmayan dersler: '), ih.liste.slice(0, 3).map(function (x) { return ih.paylasan >= 5 ? x.ad + ' (' + x.n + '\u00a0/\u00a0' + ih.paylasan + ')' : x.ad; }).join(', ') + '.'));   // aynı kural: 5 paylaşanın altında sayı yok
    }
    return k;
  }

  function odevKart(s) {
    var k = el('section', { class: 'kart' }, ui.baslik('odev', 'Ek çalışmalar'));
    if (!s.odevler.length) {
      k.appendChild(el('p', 'Henüz ek çalışma önermediniz. Ek çalışma bağlantısını ya da karekodunu sınıfla paylaşırsınız; durumu öğrencinin sonraki özetiyle gelir.'));
      k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Ek çalışma öner', { simge: 'odev', tikla: function () { odevFormu(s); } })));
      return k;
    }
    /* Yardım isteyen önde: takıldığını yazan öğrenci sayısı ve notlara giden yol. Bitirmeyenler adıyla yazılmaz; ad ad durum takip tablosundadır.
       Yalnız güncel özetteki (bu hafta ya da geçen hafta) not sayılır: aylar önceki not bu satırı açık tutmaz; eski not takip tablosunda durur. */
    var takilan = {}, tn = 0;
    s.odevler.forEach(function (od) { alicilar(s, od).forEach(function (o) { var d = odevDurum(o, od); if (d.takildi && guncelMi(d.ozet) && !takilan[o.kimlik]) { takilan[o.kimlik] = 1; tn++; } }); });
    if (tn) k.appendChild(el('div', { class: 'sira ara ogr-takilan' }, el('b', tn + ' öğrenci takıldığını yazdı.'), el('a', { class: 'dugme ikinci kucuk', href: adres(s.id, 'odev') }, 'Notları aç')));
    s.odevler.slice(-2).reverse().forEach(function (od) {
      var c = odevOzeti(s, od);
      k.appendChild(el('div', { class: 'yigin sik' },
        el('div', { class: 'sira ara' }, el('b', od.baslik), od.sonTarih ? ikincil('son gün ' + T.trTarih(od.sonTarih)) : null),
        el('span', c.bitti.length + ' bitti · ' + c.surer.length + ' sürüyor')));
    });
    k.appendChild(el('div', { class: 'dugmeler' }, el('a', { class: 'dugme sade kucuk', href: adres(s.id, 'odev') }, 'Takip tablosunu aç')));
    return k;
  }

  function uyariSatiri(s, m, tur) {
    return el('li', { class: 'ogr-uyari' },
      el('div', { class: 'sira ara' }, el('div', { class: 'sira' }, ogrDugme(s, m.o), ui.rozet(tur === 'gorus' ? 'Görüşmek iyi olabilir' : 'Göz atın')),   // ikisi de nötr: hafif işaret güçlüsünden önce göze çarpmaz; sıra ve söz farkı yeter
        ui.dugme('Görüştüm', { tur: 'ikinci', sinif: 'kucuk', simge: 'tik', etiket: gorunenAd(m.o) + ' ile görüştüm, işareti kapat', tikla: function () { gorustum(s, m.o, m.sinyal); } })),
      el('ul', { class: 'ogr-madde' }, m.sinyal.nedenler.map(function (n) { return el('li', n); })));
  }
  function uyariKart(s, M) {
    var acik = M.filter(function (m) { return !m.sinyal.kapali; });
    var gorus = acik.filter(function (m) { return m.sinyal.durum === 'gorus'; }), bak = acik.filter(function (m) { return m.sinyal.durum === 'bak'; });
    var kapali = M.filter(function (m) { return m.sinyal.kapali && (m.sinyal.durum === 'gorus' || m.sinyal.durum === 'bak'); }).length;
    var k = el('section', { class: 'kart' }, el('div', { class: 'kart-ust' }, ui.baslik('goz', 'Erken fark etme'),
      gorus.length + bak.length ? null : ui.rozet('işaret yok', 'iyi')));
    if (gorus.length + bak.length) {
      k.appendChild(el('ul', { class: 'ogr-uyarilar' }, gorus.map(function (m) { return uyariSatiri(s, m, 'gorus'); }), bak.map(function (m) { return uyariSatiri(s, m, 'bak'); })));
      k.appendChild(ikincil('Bu bir tahmindir; öğrenciyi siz tanırsınız. Sayılar öğrencinin kendi paylaştığı özetlerden gelir.'));
    } else {
      k.appendChild(el('p', 'Şu an kurallara göre dikkat çeken bir öğrenci yok.'));
    }
    if (kapali) k.appendChild(ikincil(kapali + ' işaret “görüştüm” denildiği için gizli.'));
    k.appendChild(kuralAciklama());
    return k;
  }

  function durumHucre(m) {
    var c = el('div', { class: 'sira' });
    /* göndermeyen öğrenci rozetle işaretlenmez: "Son özet" sütunu tarihi zaten yazar */
    if (!m.sinyal.kapali && m.sinyal.durum === 'gorus') c.appendChild(ui.rozet('Görüşmek iyi olabilir'));
    if (!m.sinyal.kapali && m.sinyal.durum === 'bak') c.appendChild(ui.rozet('Göz atın'));
    if (m.oz && m.oz.kime === 'v') c.appendChild(ui.rozet('veli özeti'));
    if (m.farkli) c.appendChild(ui.rozet('farklı sınav: ' + programAd(m.farkli), 'sari'));
    if (m.o.not) c.appendChild(ui.rozet('notunuz var', 'mavi'));
    return c.firstChild ? c : ikincil('—');
  }
  function durumBos(m) { return (m.sinyal.kapali || (m.sinyal.durum !== 'gorus' && m.sinyal.durum !== 'bak')) && !(m.oz && m.oz.kime === 'v') && !m.o.not && !m.farkli; }
  function durumSira(m) { return m.sinyal.kapali ? 3 : m.sinyal.durum === 'gorus' ? 0 : m.sinyal.durum === 'bak' ? 1 : 3; }   // göndermeyen ayrı öbek olmaz
  function sirala(M) {
    var L = M.slice();
    if (siralama === 'ozet') L.sort(ozetYeniSira);
    /* süreye göre sıralama kaldırıldı: öğrenciler süreyle dizilmez */
    else L.sort(function (a, b) { return gorunenAd(a.o).localeCompare(gorunenAd(b.o), 'tr', { numeric: true }); });
    if (siralama === 'durum') L.sort(function (a, b) { return durumSira(a) - durumSira(b); });   // kararlı sıralama: eşitler ada göre kalır
    return L;
  }
  // Önceki hafta kaydı yoksa ya da özet hafta bitmeden hazırlandıysa "azaldı/benzer" denmez: eksik veri düşüş değildir.
  function yonHucre(m) {
    if (!(m.onceki > 0)) return ikincil('önceki hafta kaydı yok');
    var y = yon(m.sure, m.onceki);
    if (yarimHafta(m.oz) && y !== 'önceki haftadan fazla') return ikincil('hafta bitmedi');
    return y;
  }
  function td(baslik, icerik, sinif) { return el('td', { 'data-baslik': baslik, class: sinif || null }, icerik); }
  function tabloKart(s, M, odakGizle) {
    var sec = ui.secim({ etiket: 'Sıralama', secili: siralama, secenekler: [['ad', 'Ada göre'], ['ozet', 'Son özete göre (yeniden eskiye)'], ['durum', 'Görüşmek iyi olabilecekler önce']],
      degisti: function (v) { siralama = v; ciz(); } });
    sec.classList.add('ogr-sirala');
    var gz = adGizli(), kilitVar = !ornekMi() && !!(CM.ogrKilit && V.kisi && V.kisi.ozelKilit && V.kisi.ozelKilit.var());
    /* Adları gizle: açmak serbest; kapatmak (adları yeniden göstermek) ekran kilidi kuruluysa şifre ister. */
    var gizle = ui.anahtar({ acik: gz, etiket: 'Adları gizle', degisti: function (yeni) {
      if (yeni || !kilitVar) { adGizleYaz(yeni); return; }
      gizle.setAttribute('aria-checked', 'true');   // şifre doğrulanana kadar adlar gizli kalır
      if (!CM.ogrKilit.sifreSor) { ui.bildir('Adları göstermek için önce sayfayı yenileyin.', { tur: 'uyari' }); return; }
      CM.ogrKilit.sifreSor('Adları göster', function () { adGizleYaz(false); });
    } });
    if (odakGizle) odakVer(gizle);
    var gizleSatir = el('div', { class: 'ayar-satir ogr-gizle' }, el('div', el('b', 'Adları gizle'),
      el('small', 'Açıkken adlar “Öğrenci 1, Öğrenci 2…” diye görünür. Ekranı sınıfa yansıtacaksanız açın. Sınıf adı gizlenmez. ' + (kilitVar ? 'Kapatırken ekran kilidinin şifresi sorulur.' : 'Ekran kilidi kurulu değil; bu anahtarı herkes kapatabilir.'))), gizle);
    var tablo = el('table', { class: 'tablo yigilir ogr-tablo' + (siralama === 'durum' ? ' ogr-isaret-sira' : '') },   // telefonda bu sıralamada işaretli satırın rozeti de görünür el('caption', { class: 'gizli' }, s.ad + ' öğrenci tablosu'),
      el('thead', el('tr', ['Öğrenci', 'Son özet', 'Haftalık süre', 'Gün', 'Önceki haftaya göre', 'Son deneme', 'Konu ilerlemesi', 'Ek çalışma', 'İlgi alanları', 'Durum'].map(function (b, i) {
        return el('th', { scope: 'col', class: (i >= 2 && i <= 3 || i === 6 ? 'r' : '') + (i === 6 ? ' ogr-sar' : '') || null }, b);
      }))),
      el('tbody', sirala(M).map(function (m) {
        var oz = m.oz, o = m.o;
        return el('tr',
          el('th', { scope: 'row' }, ogrDugme(s, o), !gz && o.ad && o.takmaAd ? el('span', { class: 'ikincil ogr-blok' }, o.takmaAd) : null),
          td('Son özet', oz ? [sonOzetYazi(oz), el('span', { class: 'ikincil ogr-blok' }, haftaAd(oz.hb))] : 'Henüz özet yok', 'ogr-tel'),   // telefonda satır: ad · son özet tarihi
          td('Haftalık süre', m.sure == null ? paylasilmadi() : T.dkYaz(m.sure), 'r'),
          td('Gün', m.gun == null ? paylasilmadi() : m.gun + ' / 7', 'r'),
          td('Önceki haftaya göre', m.sure == null ? paylasilmadi() : yonHucre(m)),
          td('Son deneme', !m.denemeVar ? paylasilmadi() : m.net == null ? ikincil('deneme yok') : [ui.sayi(m.net) + ' net', m.netOnce != null ? el('span', { class: 'ikincil ogr-blok' }, 'öncekine göre ' + fark(m.net - m.netOnce)) : null]),
          td('Konu ilerlemesi', m.konu == null ? paylasilmadi() : '%' + Math.round(m.konu * 100), 'r'),
          td('Ek çalışma', !m.odevN ? ikincil('—') : (!m.odev.bitti && !m.odev.surer) ? paylasilmadi() : m.odev.bitti + ' bitti' + (m.odev.surer ? ' · ' + m.odev.surer + ' sürüyor' : ''), m.odevN ? null : 'ogr-bos'),   // "bilgi yok" burada yazmaz: özet göndermeyeni ayırırdı; ad ad durum takip tablosunda
          td('İlgi alanları', ilgiAdlari(o).length ? ilgiAdlari(o).join(', ') : ikincil('—'), 'ogr-ilgi'),
          td('Durum', durumHucre(m), durumBos(m) ? 'ogr-bos' : durumSira(m) < 3 ? 'ogr-isaret' : null));
      })));
    // Arama: satırları yeniden çizmeden gizler (odak ve yazılan metin yerinde kalır). Ok tuşları ad bağlantıları arasında gezer.
    var ara = ui.girdi({ tur: 'search', en: 40, yer: 'Öğrenci ara', 'aria-label': 'Öğrenci ara', autocomplete: 'off' }), araSonuc = el('span', { class: 'ikincil', role: 'status' });
    ara.classList.add('ogr-ara');
    function katla(x) { return String(x || '').toLocaleLowerCase('tr'); }
    ara.addEventListener('input', function () {
      var q = katla(ara.value.trim()), n = 0, satirlar = tablo.querySelectorAll('tbody tr');
      [].forEach.call(satirlar, function (tr) { var uy = !q || katla(tr.firstChild.textContent).indexOf(q) >= 0; tr.hidden = !uy; if (uy) n++; });
      araSonuc.textContent = q ? (n ? n + ' öğrenci gösteriliyor' : 'Bu adla öğrenci yok.') : '';
    });
    tablo.addEventListener('keydown', function (ev) {
      if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
      var a = ev.target && ev.target.closest ? ev.target.closest('a.ogr-ad') : null; if (!a) return;
      var L = [].filter.call(tablo.querySelectorAll('tbody tr:not([hidden]) a.ogr-ad'), function () { return true; }), i = L.indexOf(a) + (ev.key === 'ArrowDown' ? 1 : -1);
      if (L[i]) { ev.preventDefault(); L[i].focus(); }
    });
    return el('section', { class: 'kart' },
      el('div', { class: 'kart-ust' }, ui.baslik('kisi', 'Öğrenciler'),
        el('div', { class: 'sira ogr-tablo-arac' }, ara, el('label', { class: 'sira ogr-sirala-kap' }, ikincil('Sıralama'), sec))),
      araSonuc,
      gizleSatir,
      el('div', { class: 'tablo-kap' }, tablo),
      nedenKutu('Bu bilgiler nasıl okunur?', 'Sayılar her öğrencinin son özetindeki haftaya aittir. “–”: o satır özette yok; hangi satırın gideceğine öğrenci karar verir. “Hafta bitmedi”: özet Pazar gününden önce hazırlandığı için önceki haftanın tamamıyla henüz karşılaştırılmaz. “Konu ilerlemesi”: “çalışıldı” ya da “pekişti” diye işaretlenen konuların oranı. Ad bağlantılarında yukarı ve aşağı ok tuşlarıyla gezebilirsiniz. Öğrenciler birbirleriyle sıralanmaz; sıralama yalnız sizin işinizi kolaylaştırmak içindir.'));
  }

  /* ================= sınıf gidişi ================= */
  function farkliSay(s) { return s.ogrenciler.filter(function (o) { var oz = sonOzet(o); return oz && oz.pr && s.program && oz.pr !== s.program; }).length; }
  function farkliNot(s) { var n = farkliSay(s); return n ? ' Farklı bir sınava hazırlanan ' + n + ' öğrencinin özeti bu hesaba katılmadı (sınıfın sınavı: ' + programAd(s.program) + ').' : ''; }
  function genelEkrani(s) {
    if (!s.ogrenciler.length) { kap.appendChild(ui.kart(null, ui.davet({ simge: 'grafik', metin: 'Özetler eklendikçe sınıfın haftalık gidişi burada görünür.', eylem: { ad: 'Gelen özetleri ekle', simge: 'arti', tur: 'ana', tikla: function () { topluEkle(s); } } }))); return; }
    var H = haftaSerisi(s), sol = el('div', { class: 'yigin genis' }), sag = el('div', { class: 'yigin genis' });
    // süre
    var kSure = ui.kart(ui.baslik('saat', 'Haftalık çalışma süresi'));
    if (H.length) {
      var son = H[H.length - 1];
      kSure.appendChild(ui.cubukGrafik({ baslik: 'Sınıf ortancası (saat)', birim: 'saat', degerYaz: saatYaz,
        veri: H.map(function (h, i) { return { ad: T.trTarih(h.hb, { kisa: true }), uzunAd: haftaAd(h.hb), deger: Math.round(h.ortanca), tur: i === H.length - 1 ? 'vurgu' : null }; }),
        ozet: haftaAd(son.hb) + ': ' + son.n + ' öğrenciden süre bilgisi geldi; ortanca ' + T.dkYaz(son.ortanca).replace(/ /g, '\u00a0') + ', toplam ' + T.dkYaz(son.toplam).replace(/ /g, '\u00a0') + '.' }));
      kSure.appendChild(ui.tablo({ baslik: 'Hafta hafta sınıf süresi', basliklar: ['Hafta', { ad: 'Özet', sayi: true }, { ad: 'Ortanca', sayi: true }, { ad: 'Toplam', sayi: true }],
        satirlar: H.slice().reverse().map(function (h) { return [el('span', { class: 'ogr-tek' }, T.trTarih(h.hb, { kisa: true })), String(h.n), el('span', { class: 'ogr-tek' }, T.dkYaz(h.ortanca)), el('span', { class: 'ogr-tek' }, T.dkYaz(h.toplam))]; }) }));
      kSure.appendChild(nedenKutu('Ortanca nedir?', 'Ortanca: öğrenciler süreye göre dizildiğinde ortadaki değer. Her hafta yalnız o hafta özet gönderen öğrenciler sayılır; toplam, özet gelen öğrenci sayısına bağlıdır.' + (son.hb === T.haftaBasi() ? ' İçinde bulunulan hafta bitmediği için son çubuk düşük görünebilir.' : '')));
    } else kSure.appendChild(el('p', 'Süre satırını paylaşan öğrenci yok.'));
    sol.appendChild(kSure);
    // deneme
    var D = denemeSerisi(s), kDen = ui.kart(ui.baslik('grafik', 'Deneme gidişi'));
    if (D.length >= 2) {
      kDen.appendChild(ui.cizgiGrafik({ baslik: 'Toplam net, sınıf ortancası', birim: 'net', taban: 0, enAz: Math.min(0, Math.min.apply(null, D.map(function (d) { return d.ortanca; }))), duz: true,
        veri: D.map(function (d) { return { ad: T.trTarih(d.hb, { kisa: true }), deger: Math.round(d.ortanca * 100) / 100 }; }),
        ozet: 'Son hafta (' + haftaAd(D[D.length - 1].hb) + ') ' + D[D.length - 1].n + ' öğrencinin denemesinden ortanca ' + ui.sayi(D[D.length - 1].ortanca) + ' net.' }));
      kDen.appendChild(nedenKutu('Bu çizgi nasıl okunur?', 'Yalnız en az iki öğrencinin deneme girdiği haftalar gösterilir. Öğrenciler farklı denemeler çözmüş olabilir; çizgi yön gösterir, kesin karşılaştırma değildir. Netten puan hesaplanmaz.'));
    } else kDen.appendChild(el('p', 'Sınıf ortancası çizmek için en az iki haftada, ikişer öğrencinin deneme sonucu gerekir.' + farkliNot(s)));
    sol.appendChild(kDen);
    // sınıf konu özeti: en az ilerleyen üç ders, tek dokunuşla ek çalışma
    var enAz = konuOrtalama(s).filter(function (k) { return k.oran < 1; }).sort(function (a, b) { return a.oran - b.oran; }).slice(0, 3);
    if (enAz.length) sag.appendChild(ui.kart(ui.baslik('hedef', 'En az ilerleyen dersler'), el('ul', { class: 'liste' }, enAz.map(function (k) {
      return el('li', { class: 'ogr-satir' }, el('span', { class: 'ogr-satir-ad' }, k.ad), el('span', { class: 'rozet' }, '%' + Math.round(k.oran * 100)), konudanDugme(s, null, k.ad));
    }))));
    // konu
    var K = konuOrtalama(s), kKonu = ui.kart(ui.baslik('kitap', 'Konu ilerlemesi (sınıf ortalaması)'));
    if (K.length) {
      kKonu.appendChild(el('ul', { class: 'ogr-konular' }, K.map(function (k) {
        return el('li', el('div', { class: 'sira ara' }, el('span', k.ad), el('span', { class: 'rakam' }, '%' + Math.round(k.oran * 100), ' ', ikincil('· ' + k.n + ' öğrenci'))),
          ui.cubuk(k.oran, { etiket: k.ad + ' konu ilerlemesi' }));
      })));
      kKonu.appendChild(nedenKutu('Bu oran nasıl hesaplanır?', 'Güncel özetlerden: öğrencinin “çalışıldı” ya da “pekişti” diye işaretlediği konuların oranı. Ders adları öğrencinin özetinden gelir; farklı sınava hazırlanan öğrenci ortalamaya katılmaz.'));
    } else kKonu.appendChild(el('p', 'Güncel özetlerde konu ilerlemesi satırı yok.' + farkliNot(s)));
    sag.appendChild(kKonu);
    // zayıf konu sıklığı
    var z = zayifSiklik(s), kZ = ui.kart(ui.baslik('analiz', 'Zorlanılan konular'));
    if (z.liste.length) {
      kZ.appendChild(ui.tablo({ baslik: 'Zorlanılan konular', basliklar: ['Konu', { ad: 'Kaç öğrencide', sayi: true }], satirlar: z.liste.map(function (x) { return [x.ad, x.n + ' / ' + z.paylasan]; }) }));
      kZ.appendChild(ikincil('Bu satırı paylaşan ' + z.paylasan + ' öğrencinin güncel özetinden. Birden çok öğrencide görünen konuyu sınıfta yeniden ele almak isteyebilirsiniz.'));
    } else kZ.appendChild(el('p', z.paylasan ? 'Güncel özetlerde zorlanılan konu görünmüyor.' : 'Bu satırı paylaşan güncel özet yok.'));
    sag.appendChild(kZ);
    // ihmal
    var ih = ihmalSiklik(s), kI = ui.kart(ui.baslik('takvim', 'Bir süredir bakılmayan dersler'));
    if (ih.liste.length) {
      kI.appendChild(ui.tablo({ baslik: 'Bir süredir bakılmayan dersler', basliklar: ['Ders', { ad: 'Kaç öğrencide', sayi: true }], satirlar: ih.liste.map(function (x) { return [x.ad, x.n + ' / ' + ih.paylasan]; }) }));
      kI.appendChild(ikincil('Öğrencinin son 7 günde hiç çalışmadığı dersler; ' + ih.paylasan + ' öğrencinin güncel özetinden.'));
    } else kI.appendChild(el('p', ih.paylasan ? 'Güncel özetlerde bir haftadır bakılmayan ders görünmüyor.' : 'Bu satırı paylaşan güncel özet yok.'));
    sag.appendChild(kI);
    kap.appendChild(el('div', { class: 'ogr-ikili' }, sol, sag));
  }

  /* ================= öğrenci ayrıntısı ================= */
  var SATIR_AD = [['g', 'süre'], ['ds', 'ders süreleri'], ['ih', 'bakılmayan dersler'], ['de', 'deneme gidişi'], ['ko', 'konu ilerlemesi'], ['ts', 'test toplamı'], ['zk', 'zorlanılan konular'], ['od', 'ek çalışma durumu'], ['dn', 'dinlenme günleri']];
  function sorular(s, o, sn) {
    var oz = sonOzet(o), L = [];
    if (sn.sure) L.push('Son iki haftada çalışmaya ayırabildiğin zaman azalmış görünüyor; araya neler girdi?');
    if (sn.deneme) L.push('Son denemelerde seni en çok ne zorladı: süre mi, belirli konular mı, yoksa sınav anındaki his mi?');
    if (sn.odev) L.push('Ek çalışmada nerede takıldın? İstersen o kısma birlikte bakalım.');
    if (oz && oz.zk && oz.zk.length) L.push('“' + oz.zk[0] + '” konusunda hangi soru tipleri zorluyor?');
    if (oz && oz.ih && oz.ih.length) L.push(oz.ih[0][0] + ' dersine başlamak neden zor geliyor olabilir; küçük bir ilk adım ne olurdu?');
    L.push('Bu hafta en iyi giden şey neydi?');
    L.push('Önümüzdeki hafta için tek bir şeyi kolaylaştırabilsem bu ne olurdu?');
    return L.slice(0, 3);
  }
  function ogrenciEkrani(s, o) {
    var oz = sonOzet(o), sn = sinyal(s, o), gun = guncelMi(oz);
    document.title = gorunenAd(o) + ' · ' + s.ad + ' · Öğretmen ekranı';
    if (!oz) {   // özeti olmayan öğrenci: ekran açılır, kayıt silinmez
      kap.appendChild(el('div', { class: 'ogr-bas' }, el('div', { class: 'ogr-bas-ad' },
        el('a', { class: 'dugme sade kucuk ogr-geri', href: adres(s.id) }, ui.simge('oksol', { boyut: 20 }), s.ad), el('h2', { class: 'ogr-buyuk' }, gorunenAd(o)))));
      kap.appendChild(ui.bilgi('Bu öğrenciden henüz özet gelmedi. Özet geldikçe burada görünür.', 'bilgi'));
      return;
    }
    kap.appendChild(el('div', { class: 'ogr-bas' },
      el('div', { class: 'ogr-bas-ad' },
        el('a', { class: 'dugme sade kucuk ogr-geri', href: adres(s.id) }, ui.simge('oksol', { boyut: 20 }), s.ad),
        el('h2', { class: 'ogr-buyuk' }, gorunenAd(o)),
        el('div', { class: 'sira' },
          !adGizli() && o.ad && o.takmaAd ? ikincil('takma adı: ' + o.takmaAd) : null,
          ui.rozet('son özet ' + T.trTarih(utGun(oz)), gun ? 'iyi' : ''),
          ikincil(o.ozetler.length + ' haftalık özet'),
          oz.pr && s.program && oz.pr !== s.program ? ui.rozet('farklı sınav: ' + programAd(oz.pr), 'sari') : null,
          oz.kime === 'v' ? ui.rozet('son özet veli için hazırlanmış') : null))));
    if (!gun) kap.appendChild(ui.bilgi('Bu öğrencinin son özeti ' + haftaAd(oz.hb) + 'na ait. Bu, çalışmadığı anlamına gelmez; aşağıdaki bilgiler o haftanın ve öncesinindir.'));
    if ((sn.durum === 'gorus' || sn.durum === 'bak') && !sn.kapali) {
      kap.appendChild(el('section', { class: 'kart vurgu' },
        el('div', { class: 'kart-ust' }, el('h2', { class: 'kart-baslik' }, sn.durum === 'gorus' ? 'Görüşmek iyi olabilir' : 'Göz atın'),
          ui.dugme('Görüştüm', { simge: 'tik', tikla: function () { gorustum(s, o, sn); } })),
        el('ul', { class: 'ogr-madde' }, sn.nedenler.map(function (n) { return el('li', n); })),
        ikincil('Bu bir tahmindir; öğrenciyle konuşmadan sonuç çıkarmayın.'), kuralAciklama()));
    } else if (sn.durum === 'veriAz') {
      kap.appendChild(ui.bilgi('Tek özetle işaret hesaplanmaz; öğrencinin kendi düzeni birkaç hafta sonra belli olur.'));
    }
    parca(function () {
    var sol = el('div', { class: 'yigin genis' }), sag = el('div', { class: 'yigin genis' });

    // süre gidişi
    var hepsi = o.ozetler.filter(function (x) { return Array.isArray(x.g); }), W = hepsi.slice(-12), kS = ui.kart(ui.baslik('saat', 'Haftalık süre'));
    if (W.length) {
      kS.appendChild(ui.cubukGrafik({ baslik: 'Haftalar (saat)', birim: 'saat', degerYaz: saatYaz,
        veri: W.map(function (x, i) { return { ad: T.trTarih(x.hb, { kisa: true }), uzunAd: haftaAd(x.hb), deger: sure(x), tur: i === W.length - 1 ? 'vurgu' : null }; }),
        ozet: W.length > 1 ? 'Son özet ' + T.dkYaz(sure(W[W.length - 1])) + ', ondan önceki ' + T.dkYaz(sure(W[W.length - 2])) + '.' : 'Tek özet var: ' + T.dkYaz(sure(W[0])) + (W[0].og != null ? '; önceki hafta ' + T.dkYaz(W[0].og) + '.' : '.') }));
      if (hepsi.length > W.length) kS.appendChild(ikincil('Son 12 hafta gösteriliyor; kayıtlı ' + hepsi.length + ' hafta var.'));
      var sonW = W[W.length - 1], dn = sonW.dn || [];
      // Özet hafta bitmeden hazırlandıysa sonraki günler "0 dk" değil, "henüz yok"tur.
      var hazirGun = yarimHafta(sonW) ? Math.max(0, T.gunFark(utGun(sonW), sonW.hb)) : 6;
      kS.appendChild(ui.cubukGrafik({ baslik: haftaAd(sonW.hb) + ', gün gün (dakika)', birim: 'dk', hedef: sonW.hd || 0,
        veri: sonW.g.map(function (dk, i) { var g = (i + 1) % 7, ara = dn.indexOf(g) >= 0 && !dk, yok = i > hazirGun && !dk; return { ad: T.GUN_KISA[g], uzunAd: T.GUN[g] + (yok ? ' (özet hazırlandığında henüz gelmemişti)' : ''), deger: dk, tur: ara || yok ? 'bos' : null, not: yok ? '—' : ara ? 'ara' : null }; }),
        ozet: (sonW.sr != null ? sonW.sr : sonW.g.filter(function (x) { return x > 0; }).length) + ' gün çalışıldı' + (sonW.hd ? '; günlük hedefi ' + T.dkYaz(sonW.hd) + ' (kesikli çizgi)' : '') + (dn.length ? '; “ara” öğrencinin planlı dinlenme günüdür.' : '.') + (hazirGun < 6 ? ' Özet ' + T.GUN[(hazirGun + 1) % 7] + ' günü hazırlandı; sonraki günler henüz yaşanmamıştı (—).' : '') }));
    } else kS.appendChild(el('p', 'Özetlerde süre satırı yok.'));
    // güçlü yanlar ve ilgi alanları (yalnız öğrenci açıp paylaştıysa)
    var gyOz = sonAlanli(o, 'gy'), ilOz = sonAlanli(o, 'il');
    var gyKart = gyOz ? CM.ozetCiz.gucluKart(gyOz, false) : null, ilKart = ilOz ? CM.ozetCiz.ilgiKart(ilOz, false) : null;
    if (gyKart) sol.appendChild(gyKart);
    if (ilKart) sol.appendChild(ilKart);
    if ((gyKart || ilKart) && (gyOz || ilOz) !== oz) sol.appendChild(ikincil('Bu bölümler ' + haftaAd((gyOz || ilOz).hb) + ' özetindendir.'));
    sol.appendChild(kS);

    // deneme
    var D = denemeler(o), kD = ui.kart(ui.baslik('grafik', 'Denemeler'));
    if (D.length >= 2) kD.appendChild(ui.cizgiGrafik({ baslik: 'Toplam net', birim: 'net', taban: 0, enAz: Math.min(0, Math.min.apply(null, D.map(function (d) { return d[2]; }))), duz: true, veri: D.map(function (d) { return { ad: T.trTarih(d[0], { kisa: true }), deger: d[2] }; }),
      ozet: 'Son deneme ' + ui.sayi(D[D.length - 1][2]) + ' net; bir önceki ' + ui.sayi(D[D.length - 2][2]) + ' net.' }));
    if (D.length) kD.appendChild(ui.tablo({ baslik: 'Denemeler', basliklar: ['Tarih', 'Deneme', { ad: 'Toplam net', sayi: true }], satirlar: D.slice().reverse().map(function (d) { return [T.trTarih(d[0]), d[1] || '—', ui.sayi(d[2])]; }) }));
    else kD.appendChild(el('p', o.ozetler.some(function (x) { return x.de; }) ? 'Özetlerde deneme kaydı yok.' : 'Özetlerde deneme satırı yok.'));
    if (D.length) kD.appendChild(ikincil((CM.ozetCiz && CM.ozetCiz.netNotu ? CM.ozetCiz.netNotu(oz && oz.pr) + ' ' : '') + 'Yalnız toplam net gelir; doğru, yanlış ve boş ayrıntısı öğrencide kalır. Netten puan hesaplanmaz.'));
    sol.appendChild(kD);

    // konu ilerlemesi
    var kK = ui.kart(ui.baslik('kitap', 'Konu ilerlemesi')), koOz = null, koOnce = null, i;
    for (i = o.ozetler.length - 1; i >= 0; i--) if (o.ozetler[i].ko) { if (!koOz) koOz = o.ozetler[i]; else { koOnce = o.ozetler[i]; break; } }
    if (koOz && koOz.ko.length) {
      var onceM = {}; if (koOnce) koOnce.ko.forEach(function (k) { onceM[k[0]] = k[1]; });
      kK.appendChild(el('ul', { class: 'ogr-konular' }, koOz.ko.map(function (k) {
        var fark = onceM[k[0]] != null ? k[1] - onceM[k[0]] : null;
        return el('li', el('div', { class: 'sira ara' }, el('span', k[0]), el('span', { class: 'rakam' }, k[1] + ' / ' + k[2] + ' konu', fark > 0 ? ikincil(' · önceki özete göre +' + fark) : null)),
          ui.cubuk(k[2] ? k[1] / k[2] : 0, { etiket: k[0] + ' konu ilerlemesi' }));
      })));
      if (koOz !== oz) kK.appendChild(ikincil(haftaAd(koOz.hb) + ' özetinden; son özette bu satır yok.'));
    } else kK.appendChild(el('p', 'Özetlerde konu ilerlemesi satırı yok.'));
    sag.appendChild(kK);

    // bu hafta ayrıntı
    var kA = ui.kart(ui.baslik('liste', 'Son özetin ayrıntısı'));
    if (oz.ds && oz.ds.length) kA.appendChild(el('div', { class: 'yigin sik' }, el('h3', 'Ders süreleri'), el('ul', { class: 'liste' }, oz.ds.map(function (d) { return el('li', { class: 'ogr-satir' }, el('span', { class: 'ogr-satir-ad' }, d[0]), el('span', { class: 'rakam' }, T.dkYaz(d[1]))); }))));
    if (oz.ts) kA.appendChild(el('div', { class: 'yigin sik' }, el('h3', 'Test toplamı'), el('p', oz.ts[0] ? oz.ts[0] + ' soru: ' + oz.ts[1] + ' doğru, ' + oz.ts[2] + ' yanlış, ' + oz.ts[3] + ' boş.' : 'Bu hafta test kaydı yok.')));
    if (oz.zk) kA.appendChild(el('div', { class: 'yigin sik' }, el('h3', 'Zorlanılan konular'), oz.zk.length ? el('ul', { class: 'ogr-madde' }, oz.zk.map(function (z) { return el('li', z); })) : el('p', 'Ölçüte giren konu yok.'),
      ikincil('Ölçüt: son 30 günde en az 20 soru ve yarıdan az doğru.')));
    if (oz.ih) kA.appendChild(el('div', { class: 'yigin sik' }, el('h3', 'Bir süredir bakılmayan dersler'), oz.ih.length ? el('ul', { class: 'ogr-madde' }, oz.ih.map(function (x) { return el('li', x[0] + (x[1] < 0 ? ': henüz çalışılmadı' : ': ' + x[1] + ' gündür')); })) : el('p', 'Son 7 günde her derse bakılmış.')));
    var eksik = SATIR_AD.filter(function (x) { return oz[x[0]] === undefined && !(x[0] === 'zk' && oz.kime === 'v'); }).map(function (x) { return x[1]; });
    if (eksik.length) kA.appendChild(ikincil('Hangi satırın gideceğine öğrenci karar verir. Eksik satır, o konuda bir şey olmadığı anlamına gelmez.'));
    if (oz.kime === 'v') kA.appendChild(ikincil('Veli için hazırlanmış özet zorlanılan konular satırını taşımaz.'));
    if (!kA.querySelector('h3')) kA.appendChild(el('p', 'Son özette ek satır yok.'));
    sag.appendChild(kA);

    // ek çalışmalar
    if (ogrOdevleri(s, o).length) {
      sag.appendChild(ui.kart(ui.baslik('odev', 'Ek çalışmalar'), el('ul', { class: 'liste' }, ogrOdevleri(s, o).reverse().map(function (od) {
        var d = odevDurum(o, od);
        return el('li', { class: 'ogr-satir' }, el('span', { class: 'ogr-satir-ad' }, od.baslik, od.sonTarih ? el('span', { class: 'ikincil ogr-blok' }, 'son gün ' + T.trTarih(od.sonTarih)) : null), odevRozet(d));
      }))));
    }

    // görüşme soruları
    sol.appendChild(ui.kart(ui.baslik('konus', 'Görüşme için açık uçlu sorular'), el('ul', { class: 'ogr-madde' }, sorular(s, o, sn).map(function (q) { return el('li', q); })),
      ikincil('Öneridir; öğrenciyi sizden iyi tanıyan yok. Sorular yargı içermeyecek biçimde seçildi.')));

    // öğretmenin kendi kayıtları
    var adG = ui.girdi({ en: 40, deger: o.ad || '', yer: 'ör. sınıf listenizdeki adı', autocomplete: 'off' }), notEn = Math.max(4000, (o.not || '').length), notG = ui.metinAlani({ satir: 5, en: notEn, deger: o.not || '', yer: 'ör. Üslü sayılarda örnek istedi' });
    var ilkAd = o.ad || '', ilkNot = o.not || '';
    function kaydetNot() {      // kart açıkken öbür sekmede de yazılmış ya da öğrenci (belki sınıfıyla birlikte) çıkarılmış olabilir: yazılan not kaybolmaz
      var L = liste(), z = sinifBul(s.id) || s, x = ogrBul(z, o.kimlik) || o;
      if (z.ogrenciler.indexOf(x) < 0) z.ogrenciler.push(x);
      if (L.indexOf(z) < 0) { L.push(z); V.koy(KOL, L); }
      x.ad = V.alanBirlestir('ad', ilkAd, kirp(adG.value, 40), x.ad || ''); x.not = V.alanBirlestir('not', ilkNot, String(notG.value || '').slice(0, notEn), x.not || '');
      return yaz().then(function () { ui.bildir('Kaydedildi.'); ciz(); });
    }
    if (adGizli()) sag.appendChild(ui.kart(ui.baslik('not', 'Sizin kayıtlarınız'), el('p', 'Adlar gizliyken verdiğiniz ad ve notunuz gösterilmez. Görmek için genel bakıştaki “Adları gizle”yi kapatın.')));
    else sag.appendChild(ui.kart(ui.baslik('not', 'Sizin kayıtlarınız'),
      ui.alan('Bu öğrenciye verdiğiniz ad (isteğe bağlı)', adG, { ipucu: 'Özet takma adla gelir. Kimin kim olduğunu karıştırmamak için buraya kendi bildiğiniz adı yazabilirsiniz.' }),
      ui.alan('Notunuz', notG),
      el('div', { class: 'dugmeler' }, ui.dugme('Kaydet', { tur: 'ana', tikla: kaydetNot })),
      ikincil('Derse dair kısa hatırlatma yazın; sağlık ya da aile bilgisi yazmayın. Ad ve not öğrenciye gönderilmez; yedek alırsanız dosyaya girer ve dosya şifreli değildir.')));

    kap.appendChild(el('div', { class: 'ogr-ikili' }, sol, sag));
    kap.appendChild(el('section', { class: 'kart sakin' }, ui.baslik('cop', 'Bu öğrenciyi sınıftan çıkar'),
      el('p', 'Öğrencinin bu cihazdaki bütün özetleri, verdiğiniz ad ve notunuz silinir. Öğrencinin kendi masasındaki kayıtlar etkilenmez.'),
      el('div', { class: 'dugmeler' }, ui.dugme('Sınıftan çıkar', { tur: 'tehlike', simge: 'cop', tikla: function () {
        ui.onayla({ siz: true, baslik: 'Öğrenci sınıftan çıkarılsın mı?', metin: gorunenAd(o) + ' için bu cihazda duran özetler ve notunuz silinir.', evet: 'Sınıftan çıkar', hayir: 'Vazgeç', tehlike: true }).then(function (evet) {
          if (!evet) return;
          var yer = s.ogrenciler.indexOf(o);
          if (yer >= 0) s.ogrenciler.splice(yer, 1);      // öbür sekmede çoktan çıkarılmışsa listenin sonundaki öğrenci silinmesin
          yaz().then(function () { sonra(function () {
            git(s.id);
            ui.bildir('Öğrenci sınıftan çıkarıldı.', { geriAl: geri(function () { s.ogrenciler.splice(Math.min(yer, s.ogrenciler.length), 0, o); yaz().then(ciz); }) });
          }); });
        });
      } }))));
    });
  }
  function odevRozet(d, kisa) {
    if (d.durum === 'bitti') return ui.rozet('bitti' + (d.tarih ? ' · ' + T.trTarih(d.tarih, { kisa: true }) : ''), 'iyi');
    if (d.durum === 'surer') {
      if (!d.takildi) return ui.rozet('sürüyor', 'sari');
      return el('span', { class: 'ogr-takildi' }, el('span', { class: 'sira' }, ui.rozet('sürüyor', 'sari'), ui.rozet('takıldı')),
        d.not ? el('span', { class: 'ogr-takildi-not' }, 'Öğrencinin notu: “' + d.not + '”') : el('span', { class: 'ikincil ogr-blok' }, 'Not yazılmadı.'),
        d.not ? el('span', { class: 'ikincil ogr-takildi-yol' }, 'Not sizi kaygılandırırsa okulun rehberlik servisine haber verin; acil durumda 112.') : null);
    }
    return kisa ? ui.rozet('bilgi yok') : el('span', { class: 'ogr-bilgiyok' }, ui.rozet('bilgi yok'), el('span', { class: 'ikincil ogr-blok' }, d.neden));
  }

  /* ================= ek çalışma ================= */
  function odevAciklama(od, ekranda) {
    var p = [];
    if (od.dersAd || od.ders) p.push(od.dersAd || od.ders);
    if (od.konuAd || od.konu) p.push(od.konuAd || od.konu);
    if (od.kitapAd) p.push(od.kitapAd + (od.aralik ? ', ' + (od.birim === 'sayfa' ? 'sayfa ' : 'test ') + od.aralik : ''));
    if (od.soru) p.push(od.soru + ' soru');
    if (od.dk) p.push('yaklaşık ' + T.dkYaz(od.dk));
    return ekranda ? p.map(function (x) { return x.replace(/ /g, '\u00a0'); }).join(' · ') : p.join(' · ');
  }
  function odevBaglanti(od) { return P.baglanti('odev', od.kod); }
  /* Öğrencinin ekranındaki cümle (masa aynı kuralla kurar). Öğretmenin kendi başlığı ve elle yazdığı ders/konu öğrenciye giden hiçbir yerde (duyuru, tahta, paylaşma) geçmez. */
  function ogrenciCumle(s, od) {
    var d = od.ders ? sinifDersleri(s).filter(function (x) { return x.kod === od.ders; })[0] : null, kn = od.konu ? S.konu(od.konu) : null;
    return P.odevCumle({ tur: od.tur || (od.turYok ? null : P.odevEskiTur(od.baslik)), soru: od.soru, dk: od.dk, kitapAd: od.kitapAd }, { ders: d ? d.ad : '', konu: kn ? kn.ad : '' });
  }
  function ogrenciEk(od) {
    var p = [];
    if (od.kitapAd) p.push('Kitap: ' + od.kitapAd + (od.aralik ? ', ' + (od.birim === 'sayfa' ? 'sayfa ' : 'test ') + od.aralik : ''));
    if (od.soru && od.dk) p.push('Yaklaşık ' + T.dkYaz(od.dk));   // soru yoksa süre cümlenin içindedir
    return p.join(' · ');
  }
  function odevDuyuru(s, od) {
    var L = [ogrenciCumle(s, od).replace(/^(?!Ek çalışma)/, 'Ek çalışma: ')], a = ogrenciEk(od);
    if (a) L.push(a);
    if (od.sonTarih) L.push('Son gün: ' + T.trTarih(od.sonTarih, { gun: true }));
    L.push('Bağlantıyı aç; çalışma, Masadayım’daki Ek çalışmalar ekranına eklenir:');
    L.push(odevBaglanti(od));
    L.push('Bitirince “Bitirdim”e bas; bunu bir sonraki haftalık özetinde görürüm. Takılırsan “Takıldım” de. Görmemi istersen özetini hazırlarken “Takıldım” satırını aç.');
    if (s.ogretmen) L.push(s.ogretmen);
    return L.join('\n');
  }
  function qrOge(metin, etiket) {
    var m = CM.qr.matris(metin, { duzey: 'M' }) || CM.qr.matris(metin, { duzey: 'L' });
    if (!m) return null;
    var n = m.length, k = 4, d = '', x, y;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (m[y][x]) d += 'M' + (x + k) + ' ' + (y + k) + 'h1v1h-1z';
    return ui.svgEl('svg', { class: 'ogr-qr', viewBox: '0 0 ' + (n + 2 * k) + ' ' + (n + 2 * k), role: 'img', 'aria-label': etiket, 'shape-rendering': 'crispEdges' },
      ui.svgEl('rect', { width: n + 2 * k, height: n + 2 * k, fill: '#fff' }), ui.svgEl('path', { d: d, fill: '#000' }));
  }
  // Büyük karekod: tam ekran, beyaz zemin.
  function tamEkranQr(o) {
    var qr = qrOge(o.baglanti, o.etiket);
    var dlg = el('dialog', { class: 'ogr-tam', 'aria-label': o.etiket + (o.baslik ? ': ' + o.baslik : '') },
      el('div', { class: 'ogr-tam-ic' },
        el('h2', o.baslik),
        o.ayrinti ? el('p', { class: 'ogr-tam-ayrinti' }, o.ayrinti) : null,
        qr ? el('div', { class: 'ogr-tam-qr' }, qr) : el('p', 'Karekod üretilemedi; bağlantıyı kopyalayıp paylaşın.'),
        el('p', { class: 'ogr-tam-okut' }, o.okut),
        el('div', { class: 'ogr-tam-alt' },
          qr ? el('button', { type: 'button', class: 'ogr-tam-kapat', 'data-yazdir': '1' }, 'Yazdır') : null,
          el('button', { type: 'button', class: 'ogr-tam-kapat', 'data-kapat': '1' }, 'Kapat'))));
    var donus = document.activeElement;
    /* Yazdır: kâğıda yalnız bu pencere (başlık, kısa yönerge, karekod, okutma cümlesi) çıkar; düğmeler basılmaz. */
    function baskiBitti() { document.body.classList.remove('ogr-qr-baskida'); window.removeEventListener('afterprint', baskiBitti); }
    function yazdir() { document.body.classList.add('ogr-qr-baskida'); window.addEventListener('afterprint', baskiBitti); try { window.print(); } catch (e) { baskiBitti(); } setTimeout(baskiBitti, 60000); }
    function kapat() { baskiBitti(); try { dlg.close(); } catch (e) { /* yok say */ } if (dlg.parentNode) dlg.parentNode.removeChild(dlg); if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () { }); if (donus && donus.focus && document.contains(donus)) { try { donus.focus(); } catch (e) { /* yok say */ } } }
    dlg.addEventListener('cancel', function (ev) { ev.preventDefault(); kapat(); });
    dlg.querySelector('[data-kapat]').addEventListener('click', kapat);
    if (qr) dlg.querySelector('[data-yazdir]').addEventListener('click', yazdir);
    document.body.appendChild(dlg);
    dlg.showModal();
    try { var kok = document.documentElement; if (kok.requestFullscreen) kok.requestFullscreen().catch(function () { }); } catch (e) { /* tam ekran izni yoksa pencere yine bütün sayfayı kaplar */ }
  }
  // Büyük karekod: tam ekran, beyaz zemin.
  function buyukKarekod(s, od) {
    tamEkranQr({ baglanti: odevBaglanti(od), etiket: 'Ek çalışma karekodu', baslik: ogrenciCumle(s, od),
      ayrinti: od.sonTarih || ogrenciEk(od) ? [ogrenciEk(od), od.sonTarih ? 'Son gün: ' + T.trTarih(od.sonTarih, { gun: true }) : ''].filter(Boolean).join(' · ') : '',
      okut: 'Masanın olduğu cihazla okut; çalışma, Masadayım’daki Ek çalışmalar ekranına eklenir.' });
  }
  // Öğrencileri masaya çağıran karekod: yalnız Masadayım'ın adresi (kişisel bilgi taşımaz).
  function masaKarekod() {
    tamEkranQr({ baglanti: CM.KOK, etiket: 'Masadayım karekodu', baslik: 'Masadayım’ı aç', ayrinti: KISA_YONERGE,
      okut: 'Masanın olduğu cihazla okut; masanı kur. Özetini istersen “Paylaş › Öğretmenime” ile hazırlarsın.' });
  }
  /* Kâğıt fiş (P21): okulda sınıfta telefon kullanılmadığı için ek çalışma kâğıtla verilir; öğrenci evde, masasının olduğu cihazla okutur.
     Fişin karekodu AYRI üretilir: öğretmen adı ve sınıf adı boştur. Eski sürümde kaydedilmiş adlı kod fişte kullanılmaz; adsız kopya yalnız bellekte
     üretilir, kayıt değişmez (yeni saklanan veri yok). Fişte öğretmenin kendi başlığı da geçmez: yalnız öğrencinin ekranındaki cümle yazar. */
  function fisKodu(od) {
    return P.coz(od.kod).then(function (n) {
      if (!n || n.tip !== 'odev') throw new Error('odev');
      if (!n.og && !n.sn) return od.kod;
      var a = kopya(n); a.og = ''; a.sn = '';
      return P.kodla(a);
    });
  }
  /* Fişin yazısı üç paragraftır: başlık · (kitap, süre, son gün tek satırda) · iki sabit cümle. Küçük fişte yer dardır: paragraf sayısı az tutulur ki
     "Yapmak senin isteğine bağlıdır." her fişte görünsün (kutu sabit yükseklikte değildir, yazı kesilmez: css/ogretmen.css). */
  function fisSatirlari(s, od) {
    var L = [ogrenciEk(od), od.sonTarih ? 'Son gün: ' + T.trTarih(od.sonTarih, { gun: true }) : ''].filter(Boolean);
    return { baslik: ogrenciCumle(s, od).replace(/^(?!Ek çalışma)/, 'Ek çalışma: '), ara: L.join(' · '), okut: 'Evde, masanın olduğu cihazla okut. Masadayım’da açılır.', istek: 'Yapmak senin isteğine bağlıdır.' };
  }
  /* Sıra: başlık (tam genişlik) → karekod → kalan yazı. Küçük fişte karekod sağa yaslanır, yazı yanından akar ve altında tam genişlikte sürer. */
  function fisOge(m, bag) {
    return el('div', { class: 'ogr-fis' },
      el('p', { class: 'ogr-fis-baslik' }, m.baslik),
      el('div', { class: 'ogr-fis-qr' }, qrOge(bag, 'Ek çalışma karekodu')),
      m.ara ? el('p', m.ara) : null, el('p', m.okut + ' ' + m.istek));
  }
  /* bicim: 'kucuk' (A4'e 8 fiş; kesilip dağıtılır) | 'buyuk' (tek sayfa; panoya asılır ya da elden verilir). Kâğıda yalnız fişler çıkar. Promise<bool> */
  function fisYazdir(s, od, bicim) {
    return fisKodu(od).then(function (kod) {
      var bag = P.baglanti('odev', kod), m = fisSatirlari(s, od), i, b;
      if (!qrOge(bag, '')) return false;
      b = el('div', { class: 'ogr-fis-sayfa ' + (bicim === 'buyuk' ? 'ogr-fis-buyuk' : 'ogr-fis-kucuk') });
      for (i = 0; i < (bicim === 'buyuk' ? 1 : 8); i++) b.appendChild(fisOge(m, bag));
      document.body.appendChild(b); document.body.classList.add('ogr-fis-baskida');
      function temizle() { document.body.classList.remove('ogr-fis-baskida'); if (b.parentNode) b.parentNode.removeChild(b); window.removeEventListener('afterprint', temizle); }
      window.addEventListener('afterprint', temizle);
      try { window.print(); } catch (e) { temizle(); return false; }
      setTimeout(temizle, 60000);
      return true;
    }, function () { return false; });
  }
  function fisKutu(s, od) {
    var bicim = 'kucuk', durum = el('p', { class: 'ikincil', role: 'status' });
    var sec = ui.cipSecim({ etiket: 'Fiş boyu', secili: bicim, secenekler: [['kucuk', '8 küçük fiş'], ['buyuk', 'Tek büyük sayfa']], degisti: function (v) { bicim = v; } });
    return el('div', { class: 'yigin sik ogr-fis-kutu' }, el('h3', 'Kâğıtla verin'),
      el('p', 'Fişte çalışma, son gün ve karekod yazar; adınız ve sınıfın adı yazmaz. Öğrenci evde, masasının olduğu cihazla okutur.'),
      sec,
      el('div', { class: 'dugmeler' }, ui.dugme('Fiş olarak yazdır', { simge: 'indir', tikla: function () {
        durum.textContent = '';
        fisYazdir(s, od, bicim).then(function (tamam) { if (!tamam) durum.textContent = 'Fiş hazırlanamadı. Karekodu büyük gösterip “Yazdır”ı deneyin.'; });
      } })),
      durum);
  }
  function odevPaylas(s, od, duzeltildi) {
    var bag = odevBaglanti(od), duyuru = odevDuyuru(s, od), qr = qrOge(bag, 'Ek çalışma bağlantısının karekodu');
    var bagG = ui.girdi({ deger: bag, readOnly: true, 'aria-label': 'Ek çalışma bağlantısı' });
    bagG.addEventListener('focus', function () { bagG.select(); });
    var dugmeler = el('div', { class: 'dugmeler' }, kopyaDugme('Bağlantıyı kopyala', bag),
      navigator.share ? ui.dugme('Paylaş', { simge: 'paylas', tikla: function () { navigator.share({ title: ogrenciCumle(s, od), text: duyuru }).catch(function () { }); } }) : null,
      ui.dugme('Karekodu büyük göster', { simge: 'telefon', tikla: function () { buyukKarekod(s, od); } }));
    ui.pencere({
      baslik: duzeltildi ? 'Ek çalışma düzeltildi: yeni bağlantı' : 'Ek çalışma bağlantısı', genis: true,
      icerik: [
        duzeltildi ? ui.bilgi('Bu yeni bir bağlantıdır. Eski bağlantıyı daha önce açmış öğrencinin masasındaki ek çalışma kendiliğinden değişmez; değişikliği sınıfta ayrıca duyurun.', 'uyari') : null,
        el('p', el('b', od.baslik), odevAciklama(od) ? ' · ' + odevAciklama(od) : '', od.sonTarih ? ' · son gün ' + T.trTarih(od.sonTarih) : ''),
        el('p', 'Öğrenci bunu görür: “' + ogrenciCumle(s, od) + '”.'),
        el('p', { class: 'ikincil' }, od.alicilar ? 'Takipte gösterilecek öğrenciler (' + alicilar(s, od).length + '): ' + noktala(alicilar(s, od).map(gorunenAd).join(', ')) : 'Takipte gösterilecek: sınıfın tümü.'),
        el('div', { class: 'ogr-odev-paylas' },
          el('div', { class: 'yigin' }, ui.alan('Bağlantı', bagG), dugmeler,
            el('div', { class: 'yigin sik' }, el('h3', 'Bu çalışmayı nasıl ulaştıracaksınız?'),
              el('ul', { class: 'ogr-madde' }, el('li', 'Okulda: fiş olarak yazdırıp verin. Öğrenci evde, masasının olduğu cihazla okutur.'), el('li', 'Kursta ya da özel derste: karekod ya da bağlantı.')),
              el('p', 'Masadayım’daki ek çalışma okulun resmî ödevi değildir; yapmak öğrencinin isteğine bağlıdır.')),
            qr ? fisKutu(s, od) : null,
            el('div', { class: 'yigin sik' }, el('h3', 'Duyuru metni'), el('pre', { class: 'ogr-metin', tabindex: '0' }, duyuru), el('div', { class: 'dugmeler' }, kopyaDugme('Duyuru metnini kopyala', duyuru)))),
          qr ? el('div', { class: 'ogr-qr-kutu' }, qr, ikincil('Karekod aynı bağlantıyı taşır.')) : null),
        ikincil('Öğrenci bağlantıyı açınca ek çalışma kendi masasına eklenir. Bitirdiğinde durum, size göndereceği bir sonraki özetle gelir; anında bildirim yoktur.')
      ],
      eylemler: [{ ad: 'Tamam', tur: 'ana' }]
    });
  }

  /* Hazır şablonlar: sınavdan bağımsız, sade; form doldurulur, öğretmen düzenler. */
  var HAZIR_SABLON = [
    { ad: '20 soru: konu tekrarı', tur: 'tekrar', baslik: 'Konu tekrarı: 20 soru', soru: 20, dk: 30 },
    { ad: 'Deneme çöz + yanlışlarının nedenini yaz', tur: 'deneme', baslik: 'Deneme çöz, yanlışlarının nedenini yaz', dk: 90 },
    { ad: 'Bir konuyu 1-3-7. gün tekrar et', tur: 't137', baslik: 'Konuyu 1-3-7. gün tekrar et', dk: 20 },
    { ad: 'Paragraf: 15 soru, süre tutarak', tur: 'paragraf', baslik: 'Paragraf: 15 soru, süre tutarak', soru: 15, dk: 20 },
    { ad: 'Yanlış defterinden 10 soruyu yeniden çöz', tur: 'yanlis', baslik: 'Yanlış defterinden 10 soruyu yeniden çöz', soru: 10, dk: 25 },
    { ad: 'Haftalık konu özeti çıkar', tur: 'ozet', baslik: 'Haftalık konu özeti çıkar', dk: 30 },
    { ad: 'Formül ya da kural kartı hazırla', tur: 'kart', baslik: 'Formül ya da kural kartı hazırla', dk: 20 }
  ];
  var SABLON_KOL = 'ogrSablonlar', EN_COK_SABLON = 20;   // V.ic: eşitlemeye girmez; yedek dosyasına ogr_sablonlar adıyla girer
  function sablonlarim() {
    var L = ic(SABLON_KOL);
    return (Array.isArray(L) ? L : []).filter(function (x) { return x && typeof x === 'object' && kirp(x.baslik, 80); });
  }

  function odevFormu(s, eski, sablon) {
    var k = eski || sablon || {}, dersler = sinifDersleri(s);
    var dersKodlu = k.ders && dersler.some(function (d) { return d.kod === k.ders; });
    var baslik = ui.girdi({ en: 80, deger: k.baslik || '', yer: 'ör. Üslü sayılar tekrar testi', autocomplete: 'off' }), eskiTur = k.turYok ? '' : (k.tur || P.odevEskiTur(k.baslik) || '');
    var dersSec = ui.secim({ bosAd: 'Ders belirtme', secenekler: dersler.map(function (d) { return [d.kod, d.ad]; }).concat([['__s', 'Listede yok, kendim yazacağım']]), secili: dersKodlu ? k.ders : (k.ders ? '__s' : '') });
    var dersYaz = ui.girdi({ en: 40, deger: dersKodlu ? '' : (k.dersAd || k.ders || ''), yer: 'Ders adı', 'aria-label': 'Ders adı' });
    var konuSec = el('select', { class: 'girdi' }), konuYaz = ui.girdi({ en: 80, deger: '', yer: 'Konu adı', 'aria-label': 'Konu adı' });
    var turSec = ui.secim({ bosAd: 'Belirtme', secenekler: Object.keys(P.ODEV_TUR).map(function (a) { return [a, P.ODEV_TUR[a]]; }), secili: eskiTur });
    var gorur = el('p', { class: 'ikincil', 'aria-live': 'polite' });
    var soru = ui.girdi({ tur: 'number', min: 0, max: 2000, step: 1, inputmode: 'numeric', deger: k.soru || '', yer: 'isteğe bağlı' });
    var dk = ui.girdi({ tur: 'number', min: 0, max: 1440, step: 5, inputmode: 'numeric', deger: k.dk || '', yer: 'isteğe bağlı' });
    var son = ui.girdi({ tur: 'date', deger: eski ? (k.sonTarih || '') : '', min: eski ? null : T.bugun() });
    // Kitap ödevi (isteğe bağlı): öğretmenin kendi yazdığı kitap adı; site kitap önermez.
    var kitap = ui.girdi({ en: 60, deger: k.kitapAd || '', yer: 'ör. Sınıftaki soru bankası', autocomplete: 'off' });
    var aralik = ui.girdi({ en: 20, deger: k.aralik || '', yer: 'ör. 34–41 ya da 3, 5, 7', autocomplete: 'off' });
    var birim = ui.secim({ secenekler: [['test', 'Test'], ['sayfa', 'Sayfa']], secili: k.birim === 'sayfa' ? 'sayfa' : 'test' });
    var kitapAk = ui.akordeon('Kitaptan ver (isteğe bağlı)', el('div', { class: 'yigin sik' }, ui.alan('Kitabın adı', kitap), el('div', { class: 'form-izgara' }, ui.alan('Birim', birim), ui.alan('Aralık', aralik))), { acik: !!k.kitapAd });
    var uyari = el('p', { class: 'uyari-satir', role: 'alert' }), yuk = el('div');
    function konuDoldur(ilk, kn) {
      kn = kn || k;
      ui.bosalt(konuSec);
      konuSec.appendChild(el('option', { value: '' }, 'Konu belirtme'));
      var agac = dersSec.value && dersSec.value !== '__s' ? S.konuAgaci(dersSec.value, { gizliDahil: true }) : null, bulundu = false;
      (agac ? agac.uniteler : []).forEach(function (u) {
        if (u.konuKaynagi === 'ozel' || !u.konular.length) return;
        konuSec.appendChild(el('optgroup', { label: u.ad }, u.konular.map(function (x) { if (ilk && kn.konu === x.id) bulundu = true; return el('option', { value: x.id }, x.ad); })));
      });
      konuSec.appendChild(el('option', { value: '__s' }, agac ? 'Listede yok, kendim yazacağım' : 'Konuyu kendim yazacağım'));
      if (ilk && kn.konu) { konuSec.value = bulundu ? kn.konu : '__s'; if (!bulundu) konuYaz.value = kn.konuAd || kn.konu; }
      gorunum();
    }
    // Öğrencinin göreceği cümle: yalnız listeden seçilenlerden kurulur (kendi yazılan ders/konu ve başlık öğrenciye gitmez).
    function cumle() {
      var d = dersSec.value && dersSec.value !== '__s' ? dersler.filter(function (x) { return x.kod === dersSec.value; })[0] : null, kn = konuSec.value && konuSec.value !== '__s' ? S.konu(konuSec.value) : null;
      return P.odevCumle({ tur: turSec.value, soru: Math.round(+soru.value) || 0, dk: Math.round(+dk.value) || 0, kitapAd: kirp(kitap.value, 60) }, { ders: d ? d.ad : '', konu: kn ? kn.ad : '' });
    }
    function gorunum() {
      gorur.textContent = 'Öğrenci bunu görür: “' + cumle() + '”.' + (dersSec.value === '__s' || konuSec.value === '__s' ? ' Kendi yazdığınız ders ya da konu öğrencide görünmez; derste söyleyin.' : '') +
        (kirp(kitap.value, 60) ? ' Kitap adı, öğrenci aynı kitabı kendi kitaplarına eklemediyse onda görünmez; derste söyleyin.' : '');
      dersYaz.hidden = dersSec.value !== '__s';
      konuYaz.hidden = konuSec.value !== '__s';
      ui.bosalt(yuk);
      var d = +dk.value || 0, q = +soru.value || 0;
      if (d > 120 || q > 100) yuk.appendChild(ui.bilgi('Bu ek çalışma uzun görünüyor. Öğrencinin diğer derslerden de işi olabilir; iki küçük ek çalışmaya bölmek tamamlanmasını kolaylaştırabilir.', 'uyari'));
    }
    dersSec.addEventListener('change', function () { konuDoldur(false); });
    konuSec.addEventListener('change', gorunum); turSec.addEventListener('change', gorunum); kitap.addEventListener('input', gorunum); soru.addEventListener('input', gorunum); dk.addEventListener('input', gorunum);
    konuDoldur(true);

    // Şablon ya da önceki ek çalışma formu yerinde doldurur (yazılanlar kaybolmaz: yalnız şablonun taşıdığı alanlar değişir).
    function doldur(t) {
      baslik.value = t.baslik || '';
      soru.value = t.soru || ''; dk.value = t.dk || ''; turSec.value = t.turYok ? '' : (t.tur || P.odevEskiTur(t.baslik) || '');
      kitap.value = t.kitapAd || ''; aralik.value = t.aralik || ''; birim.value = t.birim === 'sayfa' ? 'sayfa' : 'test'; if (t.kitapAd) kitapAk.open = true;
      var kodlu = t.ders && dersler.some(function (d) { return d.kod === t.ders; });
      dersSec.value = kodlu ? t.ders : (t.ders || t.dersAd ? '__s' : '');
      dersYaz.value = kodlu ? '' : (t.dersAd || t.ders || '');
      konuYaz.value = '';
      konuDoldur(true, { konu: t.konu, konuAd: t.konuAd });
      uyari.textContent = '';
    }
    var sablonSec = null, sablonSil = null, secimler = {};
    if (!eski) {
      var onceki = [];
      liste().forEach(function (x) { (x.odevler || []).forEach(function (od) { onceki.push({ s: x, od: od }); }); });
      onceki.sort(function (a, b) { return a.od.olusturma < b.od.olusturma ? 1 : -1; });
      sablonSec = el('select', { class: 'girdi', 'aria-label': 'Hazır şablondan başla' });
      sablonSec.appendChild(el('option', { value: '' }, 'Boş formla başla'));
      function grup(ad, ogeler) {
        if (!ogeler.length) return;
        sablonSec.appendChild(el('optgroup', { label: ad }, ogeler.map(function (g) { secimler[g[0]] = g[2]; return el('option', { value: g[0] }, g[1]); })));
      }
      grup('Hazır şablonlar', HAZIR_SABLON.map(function (t, i) { return ['h' + i, t.ad, t]; }));
      grup('Benim şablonlarım', sablonlarim().map(function (t, i) { return ['b' + i, t.baslik, t]; }));
      grup('Önceki ek çalışmalarım', onceki.slice(0, 8).map(function (x, i) { return ['o' + i, x.od.baslik + ' · ' + x.s.ad, x.od]; }));
      sablonSil = ui.dugme('Bu şablonu sil', { tur: 'sade', sinif: 'kucuk', simge: 'cop', tikla: function () {
        var v = sablonSec.value, t = secimler[v];
        if (!t || v.charAt(0) !== 'b') return;
        var L = sablonlarim().filter(function (x) { return x.baslik !== t.baslik; });
        ic(SABLON_KOL, L);
        var op = sablonSec.querySelector('option[value="' + v + '"]'); if (op && op.parentNode) { var g = op.parentNode; g.removeChild(op); if (!g.children.length && g.parentNode) g.parentNode.removeChild(g); }
        delete secimler[v]; sablonSec.value = ''; sablonSil.hidden = true;
        ui.bildir('Şablon bu cihazdan silindi.');
      } });
      sablonSil.hidden = true;
      sablonSec.addEventListener('change', function () {
        var v = sablonSec.value;
        sablonSil.hidden = v.charAt(0) !== 'b';
        if (v && secimler[v]) doldur(secimler[v]);
      });
    }

    // Kimlere gönderilecek: bağlantı tektir; seçim yalnız takip ekranında kimin durumunun gösterileceğini belirler.
    var secili = {}, kutular = [], tumKutu = null, sayim = el('p', { class: 'ikincil', 'aria-live': 'polite' }), kimeKutu = null;
    s.ogrenciler.forEach(function (o) { secili[o.kimlik] = !(eski && Array.isArray(eski.alicilar)) || eski.alicilar.indexOf(o.kimlik) >= 0; });
    function sayimYaz() {
      var n = s.ogrenciler.filter(function (o) { return secili[o.kimlik]; }).length;
      tumKutu.checked = n === s.ogrenciler.length; tumKutu.indeterminate = n > 0 && n < s.ogrenciler.length;
      sayim.textContent = n === s.ogrenciler.length ? 'Sınıfın tümü seçili (' + n + ' öğrenci).' : n + ' / ' + s.ogrenciler.length + ' öğrenci seçili.';
    }
    if (s.ogrenciler.length) {
      tumKutu = el('input', { type: 'checkbox', checked: true, onchange: function () { kutular.forEach(function (x) { x.k.checked = tumKutu.checked; secili[x.o.kimlik] = tumKutu.checked; }); sayimYaz(); } });
      kutular = s.ogrenciler.map(function (o) {
        var kt = el('input', { type: 'checkbox', checked: !!secili[o.kimlik], onchange: function () { secili[o.kimlik] = kt.checked; sayimYaz(); } });
        return { o: o, k: kt };
      });
      kimeKutu = el('div', { class: 'yigin sik ogr-kime', role: 'group', 'aria-label': 'Kimlere gönderilecek' },
        el('b', 'Kimlere gönderilecek?'),
        el('label', { class: 'ogr-sec' }, tumKutu, el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, 'Sınıfın tümü'))),
        el('div', { class: 'ogr-kime-liste' }, kutular.map(function (x) { return el('label', { class: 'ogr-sec' }, x.k, el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, gorunenAd(x.o)))); })),
        sayim,
        ikincil('Bağlantı ve karekod tektir. Seçim, takip ekranında kimin durumunun ayrı ayrı gösterileceğini belirler.'));
      sayimYaz();
    }

    // Form değerleri; geçersizse uyarı yazar ve null döner. sonGerek=false: şablon kaydı (son gün ve alıcılar yok).
    function oku(sablonKaydi) {
      var b = kirp(baslik.value, 80);
      if (!b) { uyari.textContent = 'Ek çalışmaya bir başlık yazın.'; baslik.focus(); return null; }
      var q = soru.value === '' ? null : Math.round(+soru.value), d = dk.value === '' ? null : Math.round(+dk.value);
      if (q != null && !(q >= 0 && q <= 2000)) { uyari.textContent = 'Soru sayısı 0 ile 2000 arasında olmalı.'; soru.focus(); return null; }
      if (d != null && !(d >= 0 && d <= 1440)) { uyari.textContent = 'Süre 0 ile 1440 dakika arasında olmalı.'; dk.focus(); return null; }
      if (!sablonKaydi && son.value && !T.gecerli(son.value)) { uyari.textContent = 'Son gün geçerli bir tarih olmalı.'; son.focus(); return null; }
      var ders = dersSec.value === '__s' ? kirp(dersYaz.value, 40) : dersSec.value, dersAd = ders;
      dersler.forEach(function (x) { if (x.kod === ders) dersAd = x.ad; });
      var konu = konuSec.value === '__s' ? kirp(konuYaz.value, 80) : konuSec.value, kn = konu && konuSec.value !== '__s' ? S.konu(konu) : null;
      var kt = kirp(kitap.value, 60), ar = kirp(aralik.value, 20);
      if (!kt && ar) { uyari.textContent = 'Aralık yazdınız; kitabın adını da yazın.'; kitapAk.open = true; kitap.focus(); return null; }
      if (ar && !CM.adKural.aralikAd(ar)) { uyari.textContent = 'Aralığı 12, 34–41 ya da 3, 5, 7 biçiminde, küçükten büyüğe yazın. En çok altı bölüm olabilir; bir bölüm 300’ü geçemez.'; kitapAk.open = true; aralik.focus(); return null; }
      ar = ar ? CM.adKural.aralikAd(ar) : '';
      var v = { baslik: b, ders: ders || '', dersAd: ders ? dersAd : '', konu: konu || '', konuAd: kn ? kn.ad : (konu || ''), soru: q || null, dk: d || null };
      if (turSec.value) v.tur = turSec.value; else if (P.odevEskiTur(b)) v.turYok = true;      // hazır başlıkta “Belirtme” seçildi: şablon yeniden açılınca da öyle kalır
      if (kt) { v.kitapAd = kt; v.aralik = ar; v.birim = birim.value === 'sayfa' ? 'sayfa' : 'test'; }
      return v;
    }
    function sablonKaydet() {
      var v = oku(true); if (!v) return false;
      var L = sablonlarim().filter(function (x) { return x.baslik !== v.baslik; });
      if (L.length >= EN_COK_SABLON) { uyari.textContent = L.length + ' şablonunuz var; en çok ' + EN_COK_SABLON + ' şablon saklanır. Yeni şablon için “Hazır şablondan başla” listesinden birini seçip silin.'; return false; }
      L.unshift(v);
      ic(SABLON_KOL, L);
      uyari.textContent = '';
      ui.bildir('“' + v.baslik + '” şablon olarak bu cihaza kaydedildi. Bir sonraki ek çalışmada “Benim şablonlarım” altında görünür.');
      return false;   // pencere açık kalır
    }

    var p = ui.pencere({
      baslik: eski ? 'Ek çalışmayı düzelt' : 'Ek çalışma öner', genis: true,
      icerik: [
        sablonSec ? ui.alan('Hazır şablondan başla (isteğe bağlı)', sablonSec) : null, sablonSil,
        eski ? ui.bilgi('Düzeltme yeni bir bağlantı üretir. Eski bağlantıyı daha önce açmış öğrencinin masasındaki ek çalışma değişmez; takip aynı ek çalışma üzerinden sürer.', 'uyari') : null,
        ui.alan('Başlık (yalnız sizin listenizde görünür)', baslik),
        ui.alan('Ne yapılacak?', turSec),
        el('div', { class: 'form-izgara' }, el('div', { class: 'yigin sik' }, ui.alan('Ders', dersSec), dersYaz), el('div', { class: 'yigin sik' }, ui.alan('Konu', konuSec), konuYaz)),
        el('div', { class: 'form-izgara' }, ui.alan('Soru sayısı', soru), ui.alan('Süre (dakika)', dk), ui.alan('Son gün', son)),
        kitapAk,
        ui.kutu('ipucu', 'Öğrencinin ekranı', gorur),
        yuk,
        kimeKutu || ikincil('Sınıfta henüz öğrenci yok. Bağlantıyı yine de paylaşabilirsiniz; öğrenci özet gönderince takipte görünür.'),
        s.program === 'lgs' ? ikincil('LGS’ye hazırlanan öğrenciler 13–14 yaşında. Kısa, tek konuya odaklı ve son günü belli ek çalışmalar daha kolay tamamlanır; hafta içi günlük toplam yükü gözetmeniz iyi olur.')
          : ikincil('Süreyi gerçekçi yazmanız öğrencinin haftasını planlamasına yardım eder. Öğrencinin başka derslerden de işi olabilir.'),
        uyari
      ],
      eylemler: [{ ad: 'Vazgeç' }, { ad: 'Şablon olarak kaydet', tikla: sablonKaydet }, { ad: eski ? 'Düzelt ve yeni bağlantı üret' : 'Bağlantıyı üret', tur: 'ana', tikla: function () {
        var v = oku(false); if (!v) return false;
        var gorunen = cumle();
        if (gorunen === 'Ek çalışma') { uyari.textContent = 'Öğrenci ne yapacağını görsün: ders, soru sayısı ya da “Ne yapılacak?” seçin.'; turSec.focus(); return false; }
        var secilen = s.ogrenciler.filter(function (o) { return secili[o.kimlik]; });
        if (s.ogrenciler.length && !secilen.length) { uyari.textContent = 'En az bir öğrenci seçin ya da sınıfın tümünü seçin.'; return false; }
        var kayit = { id: eski ? eski.id : V.kimlik(), baslik: v.baslik, ders: v.ders, dersAd: v.dersAd, konu: v.konu, konuAd: v.konuAd,
          soru: v.soru, dk: v.dk, sonTarih: son.value || '', olusturma: eski ? eski.olusturma : new Date().toISOString() };
        if (s.ogrenciler.length && secilen.length < s.ogrenciler.length) kayit.alicilar = secilen.map(function (o) { return o.kimlik; });
        if (v.tur) kayit.tur = v.tur; else if (eskiTur || k.turYok || P.odevEskiTur(v.baslik)) kayit.turYok = true;   // başlık eski bir şablon olsa da tür “Belirtme” seçildi
        if (v.kitapAd) { kayit.kitapAd = v.kitapAd; kayit.aralik = v.aralik; kayit.birim = v.birim; }
        if (eski) kayit.duzeltme = new Date().toISOString();
        var nesne;
        try {
          nesne = P.odevUret({ id: kayit.id, ogretmen: '', sinif: '', baslik: gorunen, cumle: true, tur: v.tur || null, turYok: !!kayit.turYok, elle: dersSec.value === '__s' || konuSec.value === '__s', pr: s.program || null, ders: dersSec.value === '__s' ? '' : kayit.ders, konu: konuSec.value === '__s' ? '' : kayit.konu, soru: kayit.soru, dk: kayit.dk, sonTarih: kayit.sonTarih, kitapAd: kayit.kitapAd, aralik: kayit.aralik, birim: kayit.birim });
        } catch (e) { uyari.textContent = (e && e.mesaj) || 'Ek çalışma hazırlanamadı.'; return false; }
        return P.kodla(nesne).then(function (kod) {
          kayit.kod = kod;
          var yer = eski ? s.odevler.indexOf(eski) : -1; if (yer >= 0) s.odevler[yer] = kayit; else s.odevler.push(kayit);
          return yaz();
        }).then(function () {
          ciz();
          sonra(function () { odevPaylas(s, kayit, !!eski); });
        }, function (e) { uyari.textContent = (e && e.mesaj) || 'Ek çalışma hazırlanamadı.'; return false; });
      } }]
    });
  }

  function odevEkrani(s) {
    if (!s.odevler.length) {
      kap.appendChild(ui.kart(null, ui.davet({ simge: 'odev', metin: 'Henüz ek çalışma önermediniz; bağlantısını ya da karekodunu sınıfla paylaşırsınız.', eylem: { ad: 'Ek çalışma öner', simge: 'arti', tur: 'ana', tikla: function () { odevFormu(s); } } })));
      return;
    }
    var sirali = s.odevler.slice().reverse();
    kap.appendChild(el('section', { class: 'kart' }, el('div', { class: 'kart-ust' }, ui.baslik('odev', 'Önerdiğiniz ek çalışmalar'), ui.dugme('Ek çalışma öner', { tur: 'ana', simge: 'arti', tikla: function () { odevFormu(s); } })),
      el('ul', { class: 'ogr-odevler' }, sirali.map(function (od) {
        var c = odevOzeti(s, od);
        return el('li', { class: 'ogr-odev' },
          el('div', { class: 'yigin sik ogr-odev-ust' },
          el('div', { class: 'yigin sik' }, el('b', od.baslik), odevAciklama(od) ? ikincil(odevAciklama(od, true)) : null,
            el('div', { class: 'sira' }, od.sonTarih ? ui.rozet('son gün ' + T.trTarih(od.sonTarih), od.sonTarih < T.bugun() ? '' : 'mavi') : ui.rozet('son gün yok'),
              ui.rozet(c.bitti.length + ' bitti', 'iyi'), ui.rozet(c.surer.length + ' sürüyor', c.surer.length ? 'sari' : ''), c.takildi.length ? ui.rozet(c.takildi.length + ' takıldı') : null, ui.rozet(c.yok.length + ' bilgi yok'),
              ui.rozet(od.alicilar ? c.n + ' öğrenciye' : 'sınıfın tümüne'),
              od.duzeltme ? ikincil('düzeltildi: ' + T.trTarih(T.yerelGun(od.duzeltme))) : null))),
          alicilar(s, od).length ? el('ul', { class: 'ogr-odev-ogr', 'aria-label': od.baslik + ': öğrenci durumları' }, alicilar(s, od).map(function (o) { return el('li', el('span', { class: 'ogr-odev-ogr-ad' }, gorunenAd(o)), odevRozet(odevDurum(o, od), true)); })) : el('p', { class: 'ikincil ogr-odev-bos' }, 'Bu sınıfta henüz öğrenci yok.'),
          el('div', { class: 'dugmeler' },
            ui.dugme('Bağlantı ve karekod', { simge: 'baglanti', sinif: 'kucuk', tikla: function () { odevPaylas(s, od); } }),
            ui.dugme('Düzelt', { tur: 'sade', simge: 'kalem', sinif: 'kucuk', etiket: od.baslik + ' ek çalışmasını düzelt', tikla: function () { odevFormu(s, od); } }),
            ui.dugme('Çoğalt', { tur: 'sade', sinif: 'kucuk', etiket: od.baslik + ' ek çalışmasını çoğalt', tikla: function () { odevFormu(s, null, od); } }),
            ui.dugme('Sil', { tur: 'sade', simge: 'cop', sinif: 'kucuk', etiket: od.baslik + ' ek çalışmasını sil', tikla: function () {
              var yer = s.odevler.indexOf(od); if (yer >= 0) s.odevler.splice(yer, 1);
              yaz().then(function () { ciz(); ui.bildir('Ek çalışma bu listeden silindi. Bağlantıyı almış öğrencilerin masasındaki ek çalışma durur.', { geriAl: geri(function () { s.odevler.splice(Math.min(yer, s.odevler.length), 0, od); yaz().then(ciz); }) }); });
            } })));
      }))));
    // takip tablosu: öğrenci × ek çalışma
    var k = el('section', { class: 'kart' }, ui.baslik('liste', 'Ek çalışma takibi'));
    if (!s.ogrenciler.length) k.appendChild(el('p', 'Sınıfta öğrenci olunca kimin bitirdiği burada görünür.'));
    else {
      var gost = sirali.slice(0, 6);
      k.appendChild(el('div', { class: 'tablo-kap' }, el('table', { class: 'tablo yigilir ogr-takip' }, el('caption', { class: 'gizli' }, 'Öğrenci ve ek çalışma takip tablosu'),
        el('thead', el('tr', el('th', { scope: 'col' }, 'Öğrenci'), gost.map(function (od) { return el('th', { scope: 'col' }, od.baslik); }))),
        el('tbody', sirala(modeller(s)).map(function (m) {
          return el('tr', el('th', { scope: 'row' }, ogrDugme(s, m.o)), gost.map(function (od) { return td(od.baslik, aliciMi(od, m.o) ? odevRozet(odevDurum(m.o, od)) : ikincil('gönderilmedi')); }));
        })))));
      if (sirali.length > gost.length) k.appendChild(ikincil('Tabloda son ' + gost.length + ' ek çalışma gösterilir.'));
      k.appendChild(nedenKutu('“Bilgi yok” ne demek?', 'Durum, öğrencinin gönderdiği özetlerden okunur. “Bilgi yok”: ek çalışmadan sonra özet gelmedi, ek çalışma satırı özette yoktu ya da öğrenci ek çalışmayı masasına almadı; yapılmadığı anlamına gelmez. “Takıldı” yalnız öğrenci bu notu özetine eklediyse görünür.'));
    }
    kap.appendChild(s.ogrenciler.length ? CM.acilir.kart(k, { ekran: 'ogrodev', kod: 'takip', ilk: true, ozet: s.ogrenciler.length + ' öğrenci' }) : k);
  }

  /* ================= araçlar ve gizlilik ================= */
  function gizlilikKutusu() {
    return el('section', { class: 'kart sakin' }, ui.baslik('kilit', 'Gizlilik ve sorumluluk'),
      el('ul', { class: 'madde-liste' },
        madde('kilit', 'Öğrencinin paylaştığı kadarını görürsünüz.'),
        madde('kilit', 'Veriler yalnız bu tarayıcıda durur; arada yedek alın.'),
        madde('kilit', 'Öğrenci verisini başkasıyla paylaşmayın: ekran görüntüsü, çıktı ve yedek dahil.'),
        madde('kilit', 'Ortak bilgisayarda dikkat: “Daha” bölümünden ekran kilidi koymazsanız tarayıcıyı açan sınıfı görür.'),
        madde('kilit', 'Öğrenci vazgeçerse sınıftan çıkarın; dönem bitince sınıfı silin.')),
      ui.neden(null, el('div', { class: 'yigin sik' },
        el('p', 'Çalışma notları özete girmez; öğrenci isterse “Takıldım” notunu ekleyebilir. Kişisel ayrıntılar ve tek tek yanlışlar gelmez. Veriler Kahyon dahil kimseye gönderilmez; tarayıcı verisini silerseniz sınıf da silinir.'),
        el('p', 'Mümkünse kendi cihazınızı kullanın; ortak bilgisayarda işiniz bitince yedek dosyasını kendi belleğinize alıp “Tüm öğretmen verisini sil” ile temizleyin.'),
        el('p', 'Özetler takma adla gelir; yine de öğrenciye ait bilgidir. Bu bilgiyi tutmanın sizin durumunuzda uygun olup olmadığını bu sayfa söyleyemez: kişisel verilerin korunması kuralları (KVKK) ve okul yönetiminizin kuralları sizi de ilgilendirebilir; 18 yaşından küçük öğrencide velinin bilgisi ve onayı önemlidir. Bu metin hukuki tavsiye değildir; emin değilseniz okul yönetiminize danışın.')), { ad: 'Ayrıntılar ve sorumluluk' }));
  }
  function yazarakOnay(baslik, metin, soz, dugmeAd) {
    var g = ui.girdi({ autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Onay için ' + soz + ' yazın' });
    var p = ui.pencere({ baslik: baslik, icerik: [el('p', metin), ui.alan('Onaylamak için ' + soz + ' yazın', g)],
      eylemler: [{ ad: 'Vazgeç', deger: false }, { ad: dugmeAd, tur: 'tehlike', deger: true, tikla: function () { if (g.value.trim().toLocaleUpperCase('tr') !== soz) { g.focus(); return false; } } }] });
    var b = p.alt.lastChild; b.disabled = true;
    g.addEventListener('input', function () { b.disabled = g.value.trim().toLocaleUpperCase('tr') !== soz; });
    return p.bitti.then(function (v) { return v === true; });
  }
  /* Yalnız bu sayfada duran kayıt varsa yenilemeden önce sorar (kayitkoru.js). */
  function sayfaYenile() { if (CM.kayitKoru && CM.kayitKoru.yenile) CM.kayitKoru.yenile(); else window.location.reload(); }
  /* Yedek dosyasının adı ve metni. sessiz: kayıtlar açılamadıysa bildirim göstermeden null döner (soran pencere nedeni kendi içinde yazar). */
  function yedekMetni(sessiz) {
    /* Kayıtlar açılamadıysa bellekte yalnız bu sayfada yazılanlar vardır: yazılan varsa o indirilir (yenilenince giderdi), yoksa yedek alınmaz. Soran pencere (sessiz) eksik dosyayı yedek saymaz. */
    var KK = CM.kayitKoru, eksik = !V.kalici && V.oncedenVar, yalniz = eksik && !sessiz && !!(KK && KK.yalnizSayfada && KK.yalnizSayfada('ogretmen'));
    if (eksik && !yalniz) { if (!sessiz) ui.bildir('Kayıtlarınız şu an açılamadı; alacağınız yedek eksik olurdu. Sayfayı yenileyip yeniden deneyin.', { tur: 'uyari', sure: 0, eylem: { ad: 'Yenile', tikla: sayfaYenile } }); return null; }
    var y = V.disaAktar();
    y.veri = { ogr_siniflar: kopya(liste()) };     // yalnız öğretmen verisi; aynı cihazdaki öğrenci kayıtları yedeğe girmez
    var sb = sablonlarim(), ay = V.al('ogr_ayar', null);
    if (sb.length) y.veri.ogr_sablonlar = kopya(sb);
    if (ay && typeof ay === 'object' && !Array.isArray(ay)) y.veri.ogr_ayar = kopya(ay);
    var ek = V.al(EK, null);
    if (ek && typeof ek === 'object' && !Array.isArray(ek) && Object.keys(ek).length) y.veri.ogr_ek = kopya(ek);   // ad `ogr_` ile başlar: öğrenci masası bu dosyayı kendi yedeği saymaz
    y.kapsam = 'ogretmen';
    return { ad: (yalniz ? 'kahyon-ogretmen-yalniz-bu-sayfa-' : 'kahyon-ogretmen-yedek-') + T.bugun() + '.json', metin: JSON.stringify(y), yalniz: yalniz };
  }
  /* Ortak cihazda yedek (P13): cihaz destekliyorsa dosya paylaşma penceresiyle verilir (kişi kendi e-postasını, bulut klasörünü ya da belleğini seçer; ortak cihazın
     İndirilenler klasörüne düşmez), desteklemiyorsa iner. Promise<'paylasildi'|'indirildi'|'vazgecildi'|'alinamadi'>; sonucu soran pencere yazar. */
  function yedekVer() {
    var d = yedekMetni(true), OR = CM.ortakRol, soz;
    if (!d) return Promise.resolve('alinamadi');
    if (OR && OR.dosyaVer) soz = OR.dosyaVer(d.ad, d.metin, 'application/json');
    else { ui.dosyaIndir(d.ad, d.metin, 'application/json'); soz = Promise.resolve('indirildi'); }
    return soz.then(function (x) { if (x !== 'vazgecildi') { ic('ogrSonYedek', T.bugun()); if (CM.kayitKoru && CM.kayitKoru.yedeklendi) CM.kayitKoru.yedeklendi(); } return x; });
  }
  function yedekAl() {
    var d = yedekMetni();
    if (!d) return;
    var KK = CM.kayitKoru;
    ui.dosyaIndir(d.ad, d.metin, 'application/json');
    if (d.yalniz) {
      KK.yedeklendi();
      ui.bildir('Bu sayfada yazdıklarınız indirildi; eski kayıtlarınız bu dosyada yok. Sayfayı yenileyin; kayıtlarınız açılınca bu dosyayı “Yedekten geri yükle” ile ekleyin.', { tur: 'uyari', sure: 0, eylem: { ad: 'Yenile', tikla: sayfaYenile } });
      return;
    }
    ic('ogrSonYedek', T.bugun());
    if (KK && KK.yedeklendi) KK.yedeklendi();
    ui.bildir('Yedek dosyası indirildi. İçinde öğrenci özetleri var; güvenli bir yerde saklayın.');
    if (liste().length) ciz();
  }
  // Yedekten gelen sınıf listesini alan alan denetler; tanınmayan her şey atılır.
  function temizSiniflar(L) {
    var cikti = [];
    (Array.isArray(L) ? L : []).forEach(function (s) {
      if (!s || typeof s !== 'object' || !kirp(s.ad, 40)) return;
      var t = { id: D_KIMLIK.test(s.id) ? s.id : V.kimlik(), ad: kirp(s.ad, 40), program: D_KOD.test(s.program) ? s.program : '', ogretmen: kirp(s.ogretmen, 40),
        olusturma: typeof s.olusturma === 'string' ? s.olusturma.slice(0, 30) : new Date().toISOString(), ogrenciler: [], odevler: [] };
      (Array.isArray(s.ogrenciler) ? s.ogrenciler : []).forEach(function (o) {
        if (!o || !D_KIMLIK.test(o.kimlik)) return;
        var y = { kimlik: o.kimlik, takmaAd: kirp(o.takmaAd, 30), ad: kirp(o.ad, 40), ozetler: [], not: typeof o.not === 'string' ? o.not.slice(0, 20000) : '',
          eklenme: typeof o.eklenme === 'string' ? o.eklenme.slice(0, 30) : '' };
        if (o.gorusme && T.gecerli(o.gorusme.tarih)) y.gorusme = { tarih: o.gorusme.tarih };
        var gecici = { ogrenciler: [y] };
        (Array.isArray(o.ozetler) ? o.ozetler : []).forEach(function (oz) {
          try { var n = P.dogrula(oz); if (n.tip === 'ozet' && n.k === o.kimlik) { if (!y.ozetler.length) y.ozetler.push(n); else if (y.ozetler.length < 520 || n.hb > y.ozetler[0].hb) { ozetIsle(gecici, n, true); if (y.ozetler.length > 520) y.ozetler.shift(); } } } catch (e) { /* geçersiz özet atılır */ }
        });
        y.ozetler.sort(function (a, b) { return a.hb < b.hb ? -1 : a.hb > b.hb ? 1 : 0; });
        if (y.ozetler.length) y.takmaAd = y.takmaAd || sonOzet(y).a || '';
        if (y.ozetler.length || y.ad || y.takmaAd || y.not) t.ogrenciler.push(y);   // özeti olmayan öğrencinin adı ve notu da kayıttır, atılmaz
      });
      (Array.isArray(s.odevler) ? s.odevler : []).forEach(function (od) {
        if (!od || !D_KIMLIK.test(od.id) || !kirp(od.baslik, 80) || typeof od.kod !== 'string' || od.kod.length > 12000) return;
        var kt = kirp(od.kitapAd, 60);
        t.odevler.push({ id: od.id, baslik: kirp(od.baslik, 80), ders: kirp(od.ders, 40), dersAd: kirp(od.dersAd, 60), konu: kirp(od.konu, 80), konuAd: kirp(od.konuAd, 80),
          soru: od.soru > 0 && od.soru <= 2000 ? Math.round(od.soru) : null, dk: od.dk > 0 && od.dk <= 1440 ? Math.round(od.dk) : null,
          sonTarih: T.gecerli(od.sonTarih) ? od.sonTarih : '', olusturma: typeof od.olusturma === 'string' ? od.olusturma.slice(0, 30) : '',
          duzeltme: typeof od.duzeltme === 'string' ? od.duzeltme.slice(0, 30) : undefined, kod: od.kod,
          alicilar: Array.isArray(od.alicilar) ? od.alicilar.filter(function (x) { return D_KIMLIK.test(x); }).slice(0, 500) : undefined,
          tur: turTemiz(od.tur), turYok: od.turYok === true && !turTemiz(od.tur) ? true : undefined, kitapAd: kt || undefined, aralik: kt ? kirp(od.aralik, 20) : undefined, birim: kt ? (od.birim === 'sayfa' ? 'sayfa' : 'test') : undefined });
      });
      cikti.push(t);
    });
    return cikti;
  }
  function turTemiz(x) { return typeof x === 'string' && Object.prototype.hasOwnProperty.call(P.ODEV_TUR, x) ? x : undefined; }
  function temizSablonlar(L) {
    var gorulen = {};
    return (Array.isArray(L) ? L : []).slice(0, 200).map(function (x) {
      var b = x && typeof x === 'object' ? kirp(x.baslik, 80) : ''; if (!b || gorulen['_' + b]) return null;
      gorulen['_' + b] = 1;
      var kt = kirp(x.kitapAd, 60), v = { baslik: b, ders: kirp(x.ders, 40), dersAd: kirp(x.dersAd, 60), konu: kirp(x.konu, 80), konuAd: kirp(x.konuAd, 80),
        soru: x.soru > 0 && x.soru <= 2000 ? Math.round(x.soru) : null, dk: x.dk > 0 && x.dk <= 1440 ? Math.round(x.dk) : null };
      if (turTemiz(x.tur)) v.tur = x.tur; else if (x.turYok === true) v.turYok = true;
      if (kt) { v.kitapAd = kt; v.aralik = kirp(x.aralik, 20); v.birim = x.birim === 'sayfa' ? 'sayfa' : 'test'; }
      return v;
    }).filter(Boolean);
  }
  /* Yedek, cihazdaki sınıflarla BİRLEŞTİRİLİR; hiçbir sınıf, öğrenci, özet, not ya da ek çalışma silinmez, üstüne yazılmaz.
     Aynı öğrencinin iki farklı notu varsa cihazdaki üstte kalır, yedekteki altına eklenir. Döner: {siniflar, sinif, ogrenci, ozet, odev, not} (eklenen sayıları). */
  function yedekBirlestir(L, gelen, tarih) {
    var r = { siniflar: L, sinif: 0, ogrenci: 0, ozet: 0, odev: 0, not: 0 };
    gelen.forEach(function (t) {
      var s = L.filter(function (x) { return x && x.id === t.id; })[0];
      if (!s) { L.push(t); r.sinif++; r.ogrenci += t.ogrenciler.length; r.odev += t.odevler.length; return; }
      if (!Array.isArray(s.ogrenciler)) s.ogrenciler = [];
      if (!Array.isArray(s.odevler)) s.odevler = [];
      ['ad', 'program', 'ogretmen'].forEach(function (k) { if (!s[k] && t[k]) s[k] = t[k]; });
      t.ogrenciler.forEach(function (y) {
        var o = ogrBul(s, y.kimlik);
        if (!o) { s.ogrenciler.push(y); r.ogrenci++; return; }
        if (!Array.isArray(o.ozetler)) o.ozetler = [];
        y.ozetler.forEach(function (oz) { if (ozetIsle(s, oz, true) !== 'var') r.ozet++; });
        if (!o.ad && y.ad) o.ad = y.ad;
        if (!o.takmaAd && y.takmaAd) o.takmaAd = y.takmaAd;
        if (y.not && (o.not || '').indexOf(y.not) < 0) { o.not = o.not ? o.not + '\n\nYedekten' + (tarih ? ' (' + tarih + ')' : '') + ':\n' + y.not : y.not; r.not++; }
        if (y.gorusme && (!o.gorusme || !(o.gorusme.tarih >= y.gorusme.tarih))) o.gorusme = y.gorusme;
      });
      t.odevler.forEach(function (od) {
        if (s.odevler.some(function (x) { return x && x.id === od.id; })) return;
        s.odevler.push(od); r.odev++;
      });
      s.odevler.sort(function (a, b) { var x = a.olusturma || '', y = b.olusturma || ''; return x < y ? -1 : x > y ? 1 : 0; });
    });
    return r;
  }
  function geriYukle() {
    ui.dosyaSec({ kabul: '.json,.txt,application/json,text/plain', enCokBayt: 100 * 1024 * 1024 }).then(function (d) {      // 150 öğrencinin iki yılı 14 MB tutar; .txt: paylaşarak verilen yedek bazı tarayıcılarda bu adla çıkar (ortakrol.js dosyaVer)
      if (!d) return;
      var n, temiz;
      try { n = JSON.parse(d.metin); } catch (e) { ui.bildir('Bu dosya okunamadı; yedek dosyası olduğundan emin olun.', { tur: 'uyari', sure: 0 }); return; }
      try { V.dogrula(n); } catch (e) { ui.bildir(trIleti(e, 'Bu dosya bir Masadayım yedeği olmayabilir.'), { tur: 'uyari', sure: 0 }); return; }
      temiz = temizSiniflar(n.veri.ogr_siniflar);
      var sbl = temizSablonlar(n.veri.ogr_sablonlar);
      var gEk = n.veri.ogr_ek && typeof n.veri.ogr_ek === 'object' && !Array.isArray(n.veri.ogr_ek) ? n.veri.ogr_ek[EK_AYAR] : null;
      var gelenDnm = dnmTemizListe(gEk && typeof gEk === 'object' && Array.isArray(gEk.denemeler) ? gEk.denemeler.slice(-200) : []);
      if (!temiz.length && !sbl.length && !gelenDnm.length) { ui.bildir('Bu yedekte sınıf bilgisi yok. Öğrenci masasının ya da velinin yedeği olabilir; o dosya kendi ekranından yüklenir.', { tur: 'uyari', sure: 0 }); return; }
      var ogr = topla(temiz.map(function (s) { return s.ogrenciler.length; })), var_ = liste().length;
      var gun = typeof n.tarih === 'string' && T.gecerli(T.yerelGun(n.tarih)) ? T.trTarih(T.yerelGun(n.tarih), { yil: true }) : '';
      ui.onayla({ siz: true, baslik: 'Yedek geri yüklensin mi?', evet: 'Geri yükle', hayir: 'Vazgeç',
        metin: 'Yedekte ' + temiz.length + ' sınıf ve ' + ogr + ' öğrenci' + (gelenDnm.length ? ', ' + gelenDnm.length + ' ders denemesi' : '') + ' var' + (gun ? ' (' + gun + ' tarihli)' : '') + '.' +
          (var_ ? ' Bu cihazdaki sınıflarla birleştirilir; hiçbir kaydınız silinmez.' : '') }).then(function (evet) {
        if (!evet) return;
        var onceki = kopya(liste()), oncekiSablon = kopya(sablonlarim()), r = null, gelen = null, oncekiEk = V.al(EK, undefined), dnmDegisti = false;      // gelen: yedeğin getirdiği tam hâl; sonradan öbür sekmeden gelen kayıt geri alınırken çıkmasın
        if (oncekiEk !== undefined) oncekiEk = kopya(oncekiEk);
        V.degistir(KOL, function (L) { if (!Array.isArray(L)) L = []; r = yedekBirlestir(L, temiz, gun); gelen = kopya(r.siniflar); return r.siniflar; }, []).then(function (yazildi) {
          if (yazildi === false && V.kalici) { V.farkiKoy(KOL, gelen, onceki.length ? onceki : undefined).then(function () { sonra(function () { ciz(); ui.bildir('Yedek kaydedilemedi: cihazda yer kalmadı. Kayıtlarınız değişmedi; yedek dosyanızı silmeyin.', { tur: 'uyari', sure: 0 }); }); }); return; }
          var eskiAd = {}, S2 = sablonlarim(); S2.forEach(function (x) { eskiAd['_' + x.baslik] = 1; });
          var eklenenSablon = sbl.filter(function (x) { return !eskiAd['_' + x.baslik]; });
          if (eklenenSablon.length) ic(SABLON_KOL, S2.concat(eklenenSablon));      // yedekten yüklerken sınır işlemez
          var ga = n.veri.ogr_ayar, R = CM.renk, buAyar = V.al('ogr_ayar', null);
          if (ga && R && R.gecerli(ga.renk) && !(buAyar && buAyar.renk)) V.degistir('ogr_ayar', function (a) { a.renk = ga.renk; }, {}).then(renkUygula);
          swKur();
          var ge = n.veri.ogr_ek, gAyar = ge && typeof ge === 'object' && !Array.isArray(ge) ? ge[EK_AYAR] : null;
          if (gAyar && typeof gAyar === 'object' && gAyar.adGizle === true && ekAyar('adGizle') === undefined) ekAyarYaz('adGizle', true);   // cihazdaki seçim ezilmez; yalnız boşsa ve gizleme yönünde alınır
          /* Öğretmenin kendi denemeleri: gün ve deneme anahtarıyla birleşir, hafta işaretleri hafta başıyla; cihazdaki ezilmez. Ortak cihaz sorusu cihaza özgüdür; yedekten geri konmaz. */
          return dnmBirlestir(gelenDnm).then(function (dn) {
          dnmDegisti = !dn.hata && !!(dn.ek || dn.hafta || dn.karar);
          var dnmSoz = dn.hata ? ' Ders denemeleri kaydedilemedi; yedek dosyanızı silmeyin.' : dn.indi ? ' Yedekteki açık deneme “Denediklerim”e eklendi; bu cihazdaki denemeniz sürüyor.' : '';
          var p = [], sonraki = gelen, sonrakiSablon = kopya(sablonlarim()), sonrakiEk = V.al(EK, undefined);
          if (sonrakiEk !== undefined) sonrakiEk = kopya(sonrakiEk);
          if (r.sinif) p.push(r.sinif + ' sınıf'); if (r.ogrenci) p.push(r.ogrenci + ' öğrenci'); if (r.ozet) p.push(r.ozet + ' haftalık özet');
          if (r.odev) p.push(r.odev + ' ek çalışma'); if (r.not) p.push(r.not + ' öğrenci notu'); if (eklenenSablon.length) p.push(eklenenSablon.length + ' şablon');
          if (dnmDegisti) {
            if (dn.ek) p.push(dn.ek + ' ders denemesi'); if (dn.hafta) p.push(dn.hafta + ' deneme haftası işareti'); if (dn.karar) p.push(dn.karar + ' deneme kararı');
          }
          function ekDnm(e) { var a = e && typeof e === 'object' && !Array.isArray(e) ? e[EK_AYAR] : null; return a && typeof a === 'object' && Array.isArray(a.denemeler) ? a.denemeler : []; }
          sonra(function () {
            window.location.hash = '#/'; ciz();
            if (!p.length) { ui.bildir(dn.hata ? 'Yedekteki ders denemeleri kaydedilemedi; yedek dosyanızı silmeyin.' : 'Yedekteki her şey bu cihazda zaten var; bir değişiklik olmadı.', dn.hata ? { tur: 'uyari', sure: 0 } : undefined); return; }
            ui.bildir('Yedekten ' + p.join(', ') + ' eklendi.' + dnmSoz, { sure: 0, tur: dn.hata ? 'uyari' : undefined, geriAl: geri(function () {
              V.degistir(KOL, function (L) { return V.farkiCikar(L, sonraki, onceki); }, []).then(function () {
                /* Yedeğin eklediği deneme, hafta işareti ve karar çıkar; sonradan seçilen ya da işaretlenen durur. Depodaki hâle bakılarak yazılır.
                   Yüklemeden önce ek kayıt hiç yoksa ve geriye boş kayıt kaldıysa o da kaldırılır. */
                if (!dnmDegisti || !EKK || V.al(EK, undefined) === undefined) return null;
                return EKK.degistir(EK_AYAR, function (a) { if (!Array.isArray(a.denemeler)) return; a.denemeler = dnmGeriCikar(a.denemeler, ekDnm(sonrakiEk), ekDnm(oncekiEk)); if (!a.denemeler.length && !(oncekiEk && oncekiEk[EK_AYAR] && Array.isArray(oncekiEk[EK_AYAR].denemeler))) delete a.denemeler; }).then(function () {
                  var e = V.al(EK, undefined);
                  if (oncekiEk === undefined && e && Object.keys(e).every(function (k) { return k === '_iz' || (k === EK_AYAR && e[k] && typeof e[k] === 'object' && !Object.keys(e[k]).length); })) return V.koy(EK, undefined);
                  return null;
                });
              }).then(function () { ic(SABLON_KOL, V.farkiCikar(sablonlarim(), sonrakiSablon, oncekiSablon)); window.location.hash = '#/'; ciz(); ui.bildir('Yedekten gelenler çıkarıldı; sonradan yaptıklarınız duruyor.'); });
            }) });
          });
          });
        }, function () { ui.bildir('Yedek geri yüklenemedi; bu cihazdaki kayıtlarınız olduğu gibi duruyor.', { tur: 'uyari', sure: 0 }); });
      });
    }, function (e) { var m = trIleti(e, ''); ui.bildir(m && m !== 'Dosya okunamadı.' ? m : 'Dosya okunamadı. Yedek dosyasını yeniden seçin.', { tur: 'uyari' }); });   // çıkış yolu gösterir
  }
  function duzTablo(s) {
    var M = sirala(modeller(s));
    var bas = ['Öğrenci', 'Son özet', 'Haftalık süre', 'Gün', 'Önceki hafta', 'Son deneme (net)', 'Konu', 'Ek çalışma (biten)'];
    var satirlar = M.map(function (m) {
      return [gorunenAd(m.o), m.oz ? sonOzetYazi(m.oz) : 'Henüz özet yok', m.sure == null ? '–' : T.dkYaz(m.sure), m.gun == null ? '–' : m.gun + ' / 7',
        m.onceki > 0 ? T.dkYaz(m.onceki) : 'kayıt yok', !m.denemeVar ? '–' : m.net == null ? 'deneme yok' : ui.sayi(m.net), m.konu == null ? '–' : '%' + Math.round(m.konu * 100),
        !m.odevN ? '—' : (!m.odev.bitti && !m.odev.surer) ? '–' : String(m.odev.bitti)];
    });
    var baslik = s.ad + ' · sınıf özeti · ' + T.trTarih(T.bugun(), { yil: true });
    function tabloOge() { var t = ui.tablo({ baslik: baslik, basliklar: bas, satirlar: satirlar }); t.firstChild.classList.add('ogr-duz'); return t; }
    ui.pencere({
      baslik: 'Düz tablo', genis: true,
      icerik: [
        ui.bilgi('Bu tablo yalnız sizin kendi kullanımınız içindir. Öğrenci verisi üçüncü kişilere verilmez: veli toplantısında dağıtmayın, panoya asmayın, sınıf grubuna göndermeyin.', 'uyari'),
        el('p', { class: 'ikincil' }, baslik), tabloOge()
      ],
      eylemler: [{ ad: 'Kapat' },
        { ad: 'Kopyala', tikla: function () { ui.kopyala([bas.join('\t')].concat(satirlar.map(function (r) { return r.join('\t'); })).join('\n')).then(function (t) { ui.bildir(t ? 'Tablo kopyalandı; hesap tablosuna yapıştırabilirsiniz.' : 'Kopyalanamadı.'); }); return false; } },
        { ad: 'Yazdır', tur: 'ana', tikla: function () {
          var b = el('div', { class: 'ogr-baski' }, el('h1', baslik), tabloOge(), el('p', 'Yalnız öğretmenin kendi kullanımı içindir; öğrenci verisi üçüncü kişilere verilmez.'));
          document.body.appendChild(b); document.body.classList.add('ogr-baskida');
          function temizle() { document.body.classList.remove('ogr-baskida'); if (b.parentNode) b.parentNode.removeChild(b); window.removeEventListener('afterprint', temizle); }
          window.addEventListener('afterprint', temizle);
          window.print();
          setTimeout(temizle, 60000);
          return false;
        } }]
    });
  }
  function aracSatir(baslik, alt, dugme) { return el('div', { class: 'ayar-satir' }, el('div', el('b', baslik), el('small', alt)), dugme); }
  /* Renk (18.12): öğretmenin kendi seçimi yalnız bu sayfada geçerlidir (ogr_ayar.renk); seçim yoksa bu cihazdaki masanın rengi kalır. */
  function renkUygula() {
    var R = CM.renk, a = V.al('ogr_ayar', null);
    if (!R || !V.temaUygula) return;
    V.renkOnce = a && R.gecerli(a.renk) ? a.renk : null;
    V.temaUygula();
  }
  function aracEkrani(s) {
    if (ornekMi()) {   // örnekte kalıcı işlem yok: yedek, kilit, sınıf silme ve yeni sınıf yalnız anlatılır
      kap.appendChild(el('div', { class: 'ogr-ikili' },
        ui.kart(ui.baslik('liste', 'Kendi sınıfınızda burada neler olur?'), el('ul', { class: 'madde-liste' },
          madde('tik', 'Sınıf bilgilerini düzenler, yeni sınıf açarsınız.'),
          madde('tik', 'Yedek dosyası indirir, yedekten geri yüklersiniz.'),
          madde('tik', 'İsterseniz ekranı 4 haneli şifreyle kilitlersiniz.'),
          madde('tik', 'Sınıfı ya da bütün öğretmen verisini silersiniz.')),
          ikincil('Örnekte bu işlemler kapalıdır; hiçbir şey kaydedilmez.'),
          el('div', { class: 'dugmeler' }, el('a', { class: 'dugme ana', href: '#/' }, 'Örnekten çık, kendi sınıfımı oluştur'))),
        gizlilikKutusu()));
      return;
    }
    kap.appendChild(CM.acilir.cubuk(function () { return kap; }));
    var L = liste(), sonYedek = ic('ogrSonYedek'), kalici = el('p', { class: 'ikincil', role: 'status' });
    if (CM.kayitKoru) CM.kayitKoru.kaliciYazi(true).then(function (t) { kalici.textContent = t; });
    kap.appendChild(ui.sutunlu([
        ui.kart(ui.baslik('kisi', 'Bu sınıf'),
          aracSatir('Sınıf bilgileri', s.ad + ' · ' + programAd(s.program) + (s.ogretmen ? ' · ' + s.ogretmen : ''), ui.dugme('Düzenle', { simge: 'kalem', tikla: function () {
            var f = sinifFormu(s);
            ui.pencere({ baslik: 'Sınıf bilgileri', icerik: [f.oge, ikincil('Ad ya da sınav değişirse daha önce ürettiğiniz ek çalışma bağlantıları eski bilgiyle kalır.')],
              eylemler: [{ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: function () { var d = f.al(); if (!d) return false; s.ad = d.ad; s.program = d.program; s.ogretmen = d.ogretmen; return yaz().then(function () { ui.bildir('Sınıf bilgileri kaydedildi.'); ciz(); }); } }] });
          } })),
          aracSatir('Düz tablo', 'Sınıf özetini kopyalanabilir ve yazdırılabilir sade tablo olarak açar.', ui.dugme('Tabloyu aç', { simge: 'liste', kapali: !s.ogrenciler.length, tikla: function () { duzTablo(s); } })),
          aracSatir('Sınıfı sil', 'Bu sınıfın öğrencileri, özetleri, notlarınız ve ek çalışma listesi bu cihazdan silinir.', ui.dugme('Sınıfı sil', { tur: 'tehlike', simge: 'cop', tikla: function () {
            sinifSilSor(s);
          } }))),
        ui.kart(ui.baslik('liste', 'Sınıflarınız'),
          el('ul', { class: 'liste' }, L.map(function (x) { return el('li', { class: 'ogr-satir' }, el('a', { class: 'ogr-ad', href: adres(x.id) }, x.ad), ikincil(programAd(x.program) + ' · ' + x.ogrenciler.length + ' öğrenci')); })),
          el('div', { class: 'dugmeler' }, ui.dugme('Yeni sınıf', { simge: 'arti', tikla: function () {
            var f = sinifFormu({ ogretmen: s.ogretmen });
            ui.pencere({ baslik: 'Yeni sınıf', icerik: f.oge, eylemler: [{ ad: 'Vazgeç' }, { ad: 'Sınıfı oluştur', tur: 'ana', tikla: function () { var d = f.al(); if (!d) return false; sinifOlustur(d); } }] });
          } }))),
        ui.kart(ui.baslik('indir', 'Yedek'),
          el('p', 'Sınıf bilgileri yalnız bu tarayıcıda durur. Tarayıcı verisi silinirse ya da cihaz değişirse geri gelmesi için ara sıra yedek alın.'),
          ikincil(sonYedek && T.gecerli(sonYedek) ? 'Bu cihazda son yedek: ' + T.trTarih(sonYedek, { yil: true }) + '.' : 'Bu cihazda henüz yedek alınmadı.'),
          kalici,
          el('div', { class: 'dugmeler' }, ui.dugme('Yedek dosyası indir', { tur: 'ana', simge: 'indir', tikla: yedekAl }), ui.dugme('Yedekten geri yükle', { simge: 'yukle', tikla: geriYukle })),
          ikincil('Yedek dosyası bütün sınıflarınızı, öğrenci özetlerini ve notlarınızı içerir; şifreli değildir. Paylaşmayın.')),
        gizlilikKutusu(),
        ui.renkSecim && V.renkAl ? ui.kart(ui.baslik('gunes', 'Görünüm'),
          el('div', { class: 'alan' },
            el('span', { class: 'alan-etiket' }, 'Renk'),
            ui.renkSecim({ etiket: 'Renk', secili: V.renkOnce || V.renkAl(), degisti: function (v) { V.degistir('ogr_ayar', function (a) { a.renk = v; }, {}).then(renkUygula); } }),
            el('span', { class: 'alan-ipucu' }, 'Yalnız öğretmen ekranını değiştirir. Açık ve koyu temada geçerlidir.'))) : null,
        CM.ogrKilit ? CM.ogrKilit.kart(function () { ciz(); }) : null,
        ui.kart(ui.baslik('cop', 'Tüm öğretmen verisini sil'),
          el('p', 'Bütün sınıflarınız, öğrenci özetleri, notlarınız, ek çalışma listeleri ve ders denemeleriniz bu cihazdan silinir. Geri alınamaz; gerekiyorsa önce yedek alın.'),
          ikincil('Bu cihazda öğrenci olarak tutulan çalışma kayıtları varsa onlara dokunulmaz.'),
          el('div', { class: 'dugmeler' }, ui.dugme('Tüm öğretmen verisini sil', { tur: 'tehlike', simge: 'cop', tikla: tumunuSilSor })))].filter(Boolean)));
    /* Bu sekmenin her kartı açılır kapanır (js/cekirdek/acilir.js); kapalıyken başlığın altında tek satır özet durur. */
    var yedekVar = !!(sonYedek && T.gecerli(sonYedek)), O = {
      'Bu sınıf': ['sinif', s.ad + ' · ' + programAd(s.program)], 'Sınıflarınız': ['siniflar', L.length + ' sınıf'],
      'Yedek': ['yedek', { metin: 'Son yedek: ' + (yedekVar ? T.goreli(sonYedek) : 'henüz yok'), uyari: !yedekVar || T.gunFark(T.bugun(), sonYedek) >= 30 }],
      'Gizlilik ve sorumluluk': ['gizlilik', 'Veriler yalnız bu tarayıcıda'], 'Görünüm': ['gorunum', 'Renk'],
      'Ekran kilidi': ['kilit', V.kisi && V.kisi.ozelKilit && V.kisi.ozelKilit.var() ? 'Açık' : 'Kapalı'], 'Tüm öğretmen verisini sil': ['sil', 'Geri alınamaz']
    };
    [].forEach.call(kap.querySelectorAll('.sutunlu > .kart'), function (k) {
      var o = O[k.querySelector('h2').textContent]; if (o) CM.acilir.kart(k, { ekran: 'ograrac', kod: o[0], ilk: o[0] === 'sinif', ozet: o[1] });
    });
  }

  /* ================= başlangıç ================= */
  /* Kişi bir alandaysa ya da yazıp kaydetmediği metin ekrandaysa öbür sekmeden gelen değişiklik ekranı yeniden çizmez (not yarım kalmasın); kayıt bellektedir, ilk çizimde görünür. */
  function yaziliyor() { var a = document.activeElement; return (!!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || !!(CM.yarimYazi && CM.yarimYazi()); }
  function ilkAc(f) { if (CM.ogrKilit) CM.ogrKilit.acilinca(f); else f(); }
  function tumunuSilSor() {
    var dn = dnmListe().length, sn = liste().length;
    yazarakOnay('Tüm öğretmen verisi silinsin mi?', sn ? sn + ' sınıf ve içindeki bütün öğrenci özetleri' + (dn ? ', ders denemelerinizle birlikte' : '') + ' bu cihazdan kalıcı olarak silinir.'
      : 'Ders denemeleriniz ve notları bu cihazdan kalıcı olarak silinir.', 'SİL', 'Hepsini sil').then(function (evet) {
      if (!evet) return;
      tumunuSil().then(function () { sonra(function () { window.location.hash = '#/'; ciz(); ui.bildir('Tüm öğretmen verisi silindi.'); }); });
    });
  }
  function tumunuSil() { return Promise.all([V.koy(KOL, undefined), V.koy('ogr_ayar', undefined), V.koy(EK, undefined)]).then(function () { gizliOrnek = false; dnmHal.acik = false; dnmHal.yaz = false; dnmHal.taslak = ''; dnmHal.not = ''; ic('ogrSonYedek', null); ic('ogrIlkKayit', null); ic('ogrYedekErtele', null); ic(SABLON_KOL, null); renkUygula(); }); }
  CM.otoEngel = function () { return !!bekleyen || !!V.sonHata || CM.ornekKip === true || /^#\/ornek/.test(window.location.hash || ''); };   // sınıf bekleyen özet ya da örnek gezisi varken yenilenmez
  function basla() {
    CM.olay.dinle('veri-hata', function (h) {
      if (CM.kayitKoru && CM.kayitKoru.kayitDegil && CM.kayitKoru.kayitDegil(h)) return;      // yalnız "son yedek" tarihi yazılamadı
      ui.bildir((h.kota ? 'Cihazda yer kalmadı; son değişikliğiniz saklanamadı.' : 'Son değişikliğiniz saklanamadı.') + ' Sayfayı kapatmadan yedek alın' + (h.kota ? ', sonra yer açın.' : '.'), { tur: 'uyari', sure: 0, eylem: { ad: 'Yedek al', tikla: yedekAl } });
    });
    kap = document.getElementById('ogrKap');
    var bEl = document.getElementById('ogrBaslik'), yEl = ui.yardim ? ui.yardim('ogretmen') : null;
    if (bEl && yEl && bEl.parentNode) { var sar = el('div', { class: 'ogr-baslik-kap' }); bEl.parentNode.insertBefore(sar, bEl); sar.appendChild(bEl); sar.appendChild(yEl); }
    var marka = document.querySelector ? document.querySelector('.ogr-ust .marka') : null;
    if (marka) marka.addEventListener('click', function (ev) {   // logo sayfayı yenilemez: açık sınıfın genel bakışına götürür
      ev.preventDefault();
      if (CM.ogrKilit && CM.ogrKilit.kilitliMi()) return;
      var r = rota(), h = r.sinif && sinifBul(r.sinif) ? adres(r.sinif) : (ornekMi() ? '#/ornek' : '#/');
      if (window.location.hash === h) ciz(); else window.location.hash = h;
      window.scrollTo(0, 0);
    });
    var surum = document.getElementById('ogrSurum');
    if (surum && CM.SURUM_AD) surum.textContent = 'Masadayım · Bir Kahyon projesi · reklamsız · sürüm ' + CM.SURUM_AD;
    var oneri = document.getElementById('ogrOneri');
    if (oneri) oneri.addEventListener('click', function () { if (CM.sorun) CM.sorun.ac({ ekran: 'ogretmen', kucuk: false }); else ui.oneriAc({ rol: 'Öğretmen', ekran: /^#\/s\//.test(window.location.hash || '') ? 'Sınıf' : 'Sınıflar', siz: true }); });
    Promise.all([V.hazirla(), S.yukle()]).then(function () {
      renkUygula();
      swKur();
      /* Eski sürümün "Tüm öğretmen verisini sil"i `ogr_ek`i bilmez: sınıf kalmadıysa geride kalan "Adları gizle" seçimi burada temizlenir (kayıt açılamadıysa dokunulmaz). */
      if (V.kalici && !ornekMi() && !liste().length && ekAyar('adGizle') !== undefined) { if (EKK && V.al(KOL, undefined) === undefined) EKK.sil(); else ekAyarYaz('adGizle', undefined); }
      else if (EKK && V.kalici) EKK.temizle();   // `ogr_siniflar` depoda hiç yoksa (eski sürümlü sekme hepsini sildi) ek kaydın tamamı silinir; depoya bakılır, bayat bellekle silinmez
      if (CM.ogrKilit) CM.ogrKilit.baslat();
      ilkAc(function () { gelenOku(); ciz(); });
      if (CM.kayitKoru && CM.kayitKoru.uyari) CM.kayitKoru.uyari({ rol: 'ogretmen', siz: true, yedekAl: yedekAl });
      if (CM.bekci) CM.bekci.tamam();
      if (CM.olay) CM.olay.yay('acilis-bitti');
      window.addEventListener('hashchange', function () {
        if (CM.ogrKilit && CM.ogrKilit.kilitliMi()) {   // kilitliyken yeni özet açılmaz; kilit açılınca okunur
          if (P.adrestenOku()) CM.ogrKilit.acilinca(function () { gelenOku(); ciz(); });
          return;
        }
        if (P.adrestenOku()) { gelenOku(); return; }
        ciz();
        // Odak yeni ekranın kendi başlığına gider (öğrenci adı / sınıf adı); yoksa sayfa başlığına.
        var b = kap.querySelector('h2.ogr-buyuk') || document.getElementById('ogrBaslik');
        if (b && !ui.pencereAcik()) { try { b.setAttribute('tabindex', '-1'); b.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      });
      V.dinle(function (ad, bilgi) {
        if (EKK && V.kalici && bilgi && bilgi.dis && (ad === KOL || ad === '*')) EKK.temizle();   // öbür sekme bütün öğretmen kayıtlarını sildiyse ek kayıt da gider
        if (((ad === KOL || ad === EK) && bilgi && bilgi.dis) || ad === '*') { if (!ui.pencereAcik() && !(bilgi && bilgi.dis && yaziliyor())) ciz(); }
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', basla); else basla();

  // Deneme sayfaları için saf yardımcılar (ekrana bir şey çizmez).
  CM.ogretmen = { _ciz: function () { ciz(); }, tumunuSil: tumunuSil, yenile: function () { window.location.hash = '#/'; ciz(); }, _kodlariAyikla: kodlariAyikla, _ozetIsle: ozetIsle, _sinyal: sinyal, _odevDurum: odevDurum, _temizSiniflar: temizSiniflar, _yedekBirlestir: yedekBirlestir, _geriYukle: geriYukle, _yedekAl: yedekAl, _odevDuyuru: odevDuyuru, _cogunluk: cogunluk, _fisSatirlari: fisSatirlari, _dnmTemiz: dnmTemiz, _dnmMetni: dnmMetni, _dnmTirnakli: dnmTirnakli, _dnmBirlesim: dnmBirlesim, _dnmGeriCikar: dnmGeriCikar, _dnmAcik: dnmAcik, _yonelme: yonelme, _sayiEki: sayiEki, _yonerge: yonergeMetni, _hatirlatma: HATIRLATMA };
})();
