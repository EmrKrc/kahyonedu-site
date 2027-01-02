/* Kahyon Çalışma Masası · Kamu ilanları ekranı.
   Veri: önce masa sunucusu (api.kahyonmasa.com.tr/v1/ilanlar, saatte bir kamuilan.sbb.gov.tr'den derlenir), olmazsa veri/ilanlar.json; şema aynıdır (alanlar İLAN düzeyindedir, pozisyon düzeyinde değil).
   Eşleştirme temkinlidir: "uygun" denmez; ilanın `belirsiz` listesindeki alanla eleme yapılmaz; şüphede "ilanı oku".
   Profil: ilanProfil = {ogrenim, bolum, mezunYili, puanlar:{P3,P93,P94,…}, puanYok, iller:[…], dogumYili, ehliyet:[…], ehliyetYok,
                         sertifika:[…], ozel:{engelli, eskiHukumlu, sehitGazi}}   (hiçbir paylaşıma girmez)
   İşaretler: takvimIsaret = {gizli:[id], izlenen:[id], gorulen:{id:'ISO'|'ilk'}, …}
   Son ziyaret: hızlı ayar `ilanZiyaret` = {son:'ISO', onceki:'ISO'} (yalnız bu cihazda).
   Özgeçmişten doldur: dosya (PDF, Word, metin) bu cihazda okunur (CM.belgeOku), metin yalnız bellekte ayrıştırılır (ozgecmisCoz);
   hiçbir yere yazılmaz, hiçbir yere gönderilmez; dış kitaplık yok.
   Hız: süzgeç değişince kartlar yeniden kurulmaz; kart düğümleri bir kez üretilir, liste yalnız sırayı ve görünürlüğü günceller. */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih;
  var KAYNAK = 'https://kamuilan.sbb.gov.tr/';

  var OGRENIM_AD = { ilkogretim: 'ilköğretim', ortaogretim: 'ortaöğretim', onlisans: 'ön lisans', lisans: 'lisans' };
  var OGRENIM_SIRA = { ilkogretim: 0, ortaogretim: 1, onlisans: 2, lisans: 3 };
  var B_PUAN = [['P94', 'ortaöğretim'], ['P93', 'ön lisans'], ['P3', 'lisans']];
  var EHLIYET = ['M', 'A1', 'A2', 'A', 'B1', 'B', 'BE', 'C1', 'C1E', 'C', 'CE', 'D1', 'D1E', 'D', 'DE', 'F', 'G'];
  /* ÖSYM KPSS-2025/2 Tercih Kılavuzu md. 3.7 (istenen sınıf → karşılayan sınıflar). DE: DE ya da CE + D birlikte. */
  var EHLIYET_DENK = { B: ['B', 'BE', 'C1', 'C1E', 'C', 'CE', 'D1', 'D1E', 'D', 'DE'], C: ['C', 'CE'], D: ['D', 'DE'], G: ['G'] };
  var SERTIFIKA_ONERI = ['Bilgisayar işletmenliği (MEB onaylı)', 'Özel güvenlik görevlisi kimlik kartı', 'SRC belgesi', 'Psikoteknik belgesi',
    'Mesleki yeterlilik belgesi (MYK)', 'Yabancı dil belgesi (YDS/YÖKDİL)', 'Kalfalık belgesi', 'Ustalık belgesi', 'İş makinesi operatör belgesi', 'İlk yardım sertifikası'];
  var OZEL = [['engelli', 'engelli', 'Engelli adaylara özel ilanlar'], ['eskiHukumlu', 'eski hükümlü', 'Eski hükümlülere özel ilanlar'], ['sehitGazi', 'şehit/gazi yakını', 'Şehit ve gazi yakınlarına özel ilanlar']];
  var ILLER = ['Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Aksaray', 'Amasya', 'Ankara', 'Antalya', 'Ardahan', 'Artvin', 'Aydın', 'Balıkesir', 'Bartın', 'Batman', 'Bayburt', 'Bilecik', 'Bingöl', 'Bitlis', 'Bolu', 'Burdur', 'Bursa', 'Çanakkale', 'Çankırı', 'Çorum', 'Denizli', 'Diyarbakır', 'Düzce', 'Edirne', 'Elazığ', 'Erzincan', 'Erzurum', 'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkâri', 'Hatay', 'Iğdır', 'Isparta', 'İstanbul', 'İzmir', 'Kahramanmaraş', 'Karabük', 'Karaman', 'Kars', 'Kastamonu', 'Kayseri', 'Kırıkkale', 'Kırklareli', 'Kırşehir', 'Kilis', 'Kocaeli', 'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Mardin', 'Mersin', 'Muğla', 'Muş', 'Nevşehir', 'Niğde', 'Ordu', 'Osmaniye', 'Rize', 'Sakarya', 'Samsun', 'Siirt', 'Sinop', 'Sivas', 'Şanlıurfa', 'Şırnak', 'Tekirdağ', 'Tokat', 'Trabzon', 'Tunceli', 'Uşak', 'Van', 'Yalova', 'Yozgat', 'Zonguldak'];

  /* Sonuç sınıfları (öncelik sırasıyla). */
  var SINIF = {
    aday: { ad: 'Aday olabilirsin', rozet: 'iyi' },
    oku: { ad: 'Kararsız: ilanı oku', rozet: 'sari' },
    kacti: { ad: 'Puan şartı karşılanmıyor', rozet: 'sari' },
    turyok: { ad: 'Başka puan türü isteniyor', rozet: '' },
    eksik: { ad: 'Şart eksik', rozet: 'sari' },
    bilgi: { ad: 'Bilgi eksik', rozet: 'mavi' },
    duzeltme: { ad: 'Düzeltme ilanı', rozet: 'sari' },
    iptal: { ad: 'İptal ilanı', rozet: 'sari' }
  };
  var SINIF_SIRA = ['aday', 'oku', 'kacti', 'turyok', 'eksik', 'bilgi', 'duzeltme', 'iptal'];
  var TUTMUYOR = ['eksik', 'turyok', 'kacti'];

  function tr(s) { return String(s == null ? '' : s).toLocaleLowerCase('tr'); }
  function sayiYaz(n) { return ui.sayi(Math.round(n * 100) / 100); }
  function belirsizMi(ilan, alan) { return Array.isArray(ilan.belirsiz) && ilan.belirsiz.indexOf(alan) >= 0; }
  function liste(L) { return L.join(', '); }
  function buyukBas(s) { s = String(s || ''); return s.charAt(0).toLocaleUpperCase('tr') + s.slice(1); }
  function yaDa(L) { return L.length > 1 ? L.slice(0, -1).join(', ') + ' ya da ' + L[L.length - 1] : (L[0] || ''); }

  /* ---------- profil ---------- */
  function profilAl() {
    var p = V.al('ilanProfil', null) || {};
    var puanlar = {};
    Object.keys(p.puanlar || {}).forEach(function (k) { var v = +p.puanlar[k]; if (/^P\d{1,3}$/.test(k) && isFinite(v) && v > 0 && v <= 100) puanlar[k] = v; });
    var iller = Array.isArray(p.iller) ? p.iller : (typeof p.il === 'string' && p.il ? [p.il] : []);
    var yil = Math.round(+p.dogumYili), buYil = new Date().getFullYear(), mz = Math.round(+p.mezunYili);
    return {
      ogrenim: OGRENIM_AD[p.ogrenim] && p.ogrenim !== 'ilkogretim' ? p.ogrenim : null,
      bolum: typeof p.bolum === 'string' ? p.bolum.trim() : '',
      mezunYili: isFinite(mz) && mz >= 1950 && mz <= buYil ? mz : null,
      puanlar: puanlar, puanYok: !!p.puanYok && !Object.keys(puanlar).length,
      iller: iller.filter(function (x) { return ILLER.indexOf(x) >= 0; }),
      dogumYili: isFinite(yil) && yil >= 1930 && yil <= buYil ? yil : null,
      ehliyet: (Array.isArray(p.ehliyet) ? p.ehliyet : []).filter(function (x) { return EHLIYET.indexOf(x) >= 0; }),
      ehliyetYok: !!p.ehliyetYok,
      sertifika: (Array.isArray(p.sertifika) ? p.sertifika : []).filter(function (x) { return typeof x === 'string' && x.trim(); }),
      ozel: { engelli: !!(p.ozel && p.ozel.engelli), eskiHukumlu: !!(p.ozel && p.ozel.eskiHukumlu), sehitGazi: !!(p.ozel && p.ozel.sehitGazi) }
    };
  }
  /* Eşleştirmeye yarayan bir bilgi girilmiş mi? */
  function profilDolu(p) {
    return !!(p.ogrenim || Object.keys(p.puanlar).length || p.puanYok || p.dogumYili || p.ehliyet.length || p.ehliyetYok);
  }

  function ehliyetKarsilar(istenen, P) {
    if (istenen === 'DE') return P.indexOf('DE') >= 0 || (P.indexOf('CE') >= 0 && P.indexOf('D') >= 0);
    return (EHLIYET_DENK[istenen] || [istenen]).some(function (x) { return P.indexOf(x) >= 0; });
  }

  /* ---------- eşleştirme ----------
     → {sinif, gerekce:[{t:'kotu|oku|iyi|bilgi', m, k}], neden:{t, ad, m}|null, bitti, kalan}
     t: kotu = bilinen şartla çelişki · oku = kesin değil, ilandan bakılmalı · iyi = çelişki yok · bilgi = not
     m = tam cümle (Ayrıntı içinde) · k = kısa cümle (kartta "Neden aday? / Neden değil?" satırı) */
  function degerlendir(ilan, p, bugun) {
    var G = [], kotu = { eksik: false, turyok: false, kacti: false }, oku = false;
    var bit = ilan.basvuru && ilan.basvuru.bit, kalan = bit ? T.gunFark(bit, bugun) : null;
    function ekle(t, m, k) { G.push({ t: t, m: m, k: k || m, p: /^P\d+ /.test(m) ? 0 : 1 }); if (t === 'oku') oku = true; }
    function son(sinif) {
      var sira = { kotu: 0, oku: 1, iyi: 2, bilgi: 3 };
      G.sort(function (a, b) { return sira[a.t] - sira[b.t] || (a.p || 0) - (b.p || 0); });   // aynı türde önce puan cümlesi
      return { sinif: sinif, gerekce: G, neden: nedenBul(sinif, G), bitti: kalan != null && kalan < 0, kalan: kalan };
    }

    if (ilan.tur === 'düzeltme ilanı') { ekle('oku', 'Bu bir düzeltme ilanıdır; asıl ilandaki tarih ya da şartlar değişmiş olabilir. Asıl ilanı da kontrol et.', 'Asıl ilanın tarihi ya da şartı değişmiş olabilir.'); return son('duzeltme'); }
    if (ilan.tur === 'iptal ilanı') { ekle('oku', 'Bu bir iptal ilanıdır; asıl ilan ya da bir bölümü iptal edilmiş olabilir. Asıl ilanı kontrol et.', 'Kurumun asıl ilanı ya da bir bölümü iptal edilmiş olabilir.'); return son('iptal'); }
    if (ilan.ayristirma === 'metin_yok') { ekle('bilgi', 'İlan metni okunamadı (taranmış belge). Şartlar burada değerlendirilemiyor; resmî ilanı aç.', 'İlan metni okunamadı; şartlar resmî ilanda.'); return son(profilDolu(p) ? 'bilgi' : null); }
    if (ilan.ayristirma !== 'metin') { ekle('bilgi', 'Bu tür ilanlar (' + ilan.tur + ') yalnız başlıkla listelenir. Şartlar burada değerlendirilmez; resmî ilanı aç.', 'Şartlar resmî ilanda.'); return son(profilDolu(p) ? 'bilgi' : null); }
    if (!profilDolu(p)) return son(null);

    /* özel grup */
    if (Array.isArray(ilan.ozelGrup) && ilan.ozelGrup.length) {
      var benim = OZEL.filter(function (o) { return p.ozel[o[0]]; }).map(function (o) { return o[1]; });
      if (ilan.ozelGrup.some(function (g) { return benim.indexOf(g) >= 0; })) ekle('iyi', 'Bu ilan ' + liste(ilan.ozelGrup) + ' adaylar içindir; profilinde bu durumu işaretledin.', 'Özel durumun bu ilana uyuyor.');
      else { kotu.eksik = true; ekle('kotu', 'Bu ilan yalnız ' + liste(ilan.ozelGrup) + ' adaylar içindir; profilinde bu durumu işaretlemedin.', 'Yalnız ' + liste(ilan.ozelGrup) + ' adaylar için.'); }
    }

    /* öğrenim */
    if (p.ogrenim) {
      if (!Array.isArray(ilan.ogrenim) || !ilan.ogrenim.length) ekle('oku', 'Öğrenim şartı bu ilanda okunamadı; ilandan bak.', 'Öğrenim şartı okunamadı.');
      else {
        var adlar = ilan.ogrenim.map(function (o) { return OGRENIM_AD[o] || o; }), var_ = ilan.ogrenim.indexOf(p.ogrenim) >= 0;
        var enYuksek = Math.max.apply(null, ilan.ogrenim.map(function (o) { return OGRENIM_SIRA[o] || 0; }));
        var ister = buyukBas(yaDa(adlar)) + ' istiyor, sen ' + OGRENIM_AD[p.ogrenim];
        if (belirsizMi(ilan, 'ogrenim')) ekle(var_ ? 'bilgi' : 'oku', 'Öğrenim düzeyi bu ilanda kesin okunamadı (okunan: ' + liste(adlar) + '); ilandan bak.', 'Öğrenim düzeyi kesin okunamadı.');
        else if (var_) ekle('iyi', 'Öğrenim: ilanda ' + liste(adlar) + ' düzeyi geçiyor; seninki (' + OGRENIM_AD[p.ogrenim] + ') bunların içinde.', 'Öğrenim düzeyin (' + OGRENIM_AD[p.ogrenim] + ') tutuyor.');
        else if (OGRENIM_SIRA[p.ogrenim] > enYuksek) ekle('oku', 'İlanda geçen öğrenim düzeyi: ' + liste(adlar) + '. Sen ' + OGRENIM_AD[p.ogrenim] + ' mezunusun; üst öğrenim mezununun başvurup başvuramayacağı ilana göre değişir, ilanı oku.', ister + ' mezunusun; üst öğrenimle başvuru ilana göre değişir.');
        else { kotu.eksik = true; ekle('kotu', 'Öğrenim düzeyin (' + OGRENIM_AD[p.ogrenim] + ') bu ilanda geçmiyor; ilanda geçen: ' + liste(adlar) + '.', ister + '.'); }
      }
    }

    /* KPSS */
    var k = ilan.kpss || {}, sartlar = Array.isArray(k.sartlar) ? k.sartlar.filter(function (s) { return s && s.tur; }) : [];
    var benimTurler = Object.keys(p.puanlar), kpssBelirsiz = belirsizMi(ilan, 'kpss'), tabanBelirsiz = belirsizMi(ilan, 'kpss.enAz');
    function sartYaz(s) { return s.tur + (s.enAz != null ? ' en az ' + sayiYaz(s.enAz) : ''); }
    if (k.gerekli === false) ekle('bilgi', 'KPSS şartı yok: ilan metninde KPSS geçmiyor.', 'KPSS istemiyor.');
    else if (k.gerekli == null || !sartlar.length) ekle('oku', 'KPSS şartı bu ilanda kesin okunamadı; puan gerekip gerekmediğine ilandan bak.', 'KPSS şartı kesin okunamadı.');
    else if (!benimTurler.length) {
      var istenen = sartlar.slice(0, 6).map(sartYaz).join(' · ') + (sartlar.length > 6 ? ' …' : '');
      if (p.puanYok && !kpssBelirsiz) { kotu.eksik = true; ekle('kotu', 'Bu ilan KPSS puanı istiyor (' + istenen + '); profilinde KPSS puanın yok.', 'KPSS puanı istiyor, sende yok.'); }
      else ekle('oku', 'Bu ilan KPSS puanı istiyor (' + istenen + '). Puanını profiline girersen tabanla karşılaştırırız.', 'KPSS puanı istiyor; puanını girersen karşılaştırırız.');
    } else {
      var eslesen = sartlar.filter(function (s) { return p.puanlar[s.tur] != null; });
      if (!eslesen.length) {
        var gecen = sartlar.slice(0, 8).map(function (s) { return s.tur; }).join(', ') + (sartlar.length > 8 ? ' …' : '');
        /* A grubu puan türü listeleri tablo hücrelerinden eksik okunabiliyor: lisans türü puanı olan adayda eleme yapılmaz. */
        var kariyer = (ilan.tur === 'uzman yardımcısı / kariyer meslek' || sartlar.some(function (s) { return s.tur !== 'P3' && s.tur !== 'P93' && s.tur !== 'P94'; })) && benimTurler.some(function (t) { return t !== 'P93' && t !== 'P94'; });
        /* İlan senin öğrenim düzeyini sayıyor ama o düzeyin puan türü (P94/P93/P3) listede yok: okuma tutarsız, eleme yapılmaz. */
        var benimB = { ortaogretim: 'P94', onlisans: 'P93', lisans: 'P3' }[p.ogrenim];
        var tutarsiz = !!benimB && p.puanlar[benimB] != null && Array.isArray(ilan.ogrenim) && ilan.ogrenim.indexOf(p.ogrenim) >= 0 && !belirsizMi(ilan, 'ogrenim');
        if (kpssBelirsiz || kariyer || tutarsiz) ekle('oku', 'Puan türün (' + liste(benimTurler) + ') okunan listede yok (okunan: ' + gecen + '). Bu ilanda puan türü listesi eksik okunmuş olabilir; ilanı oku.', 'Puan türün okunan listede yok; liste eksik okunmuş olabilir.');
        else { kotu.turyok = true; ekle('kotu', 'Bu ilan ' + gecen + ' puan türünü istiyor; senin puan türün: ' + liste(benimTurler) + '.', sartlar.slice(0, 3).map(function (s) { return s.tur; }).join(', ') + (sartlar.length > 3 ? ' …' : '') + ' istiyor, sende ' + liste(benimTurler) + ' var.'); }
      } else {
        var gecti = false, alti = [], tabansiz = false;
        eslesen.forEach(function (s) {
          var puan = p.puanlar[s.tur];
          if (s.enAz == null) { tabansiz = true; ekle('oku', s.tur + ' bu ilanda geçiyor ama taban puan okunamadı; senin puanın ' + sayiYaz(puan) + '. Tabanı ilandan gör.', s.tur + ' tabanı okunamadı.'); }
          else if (puan >= s.enAz) {
            gecti = true;
            ekle('iyi', s.tur + ' taban ' + sayiYaz(s.enAz) + ', senin puanın ' + sayiYaz(puan) + (puan === s.enAz ? ': tam taban puanındasın.' : ': tabanın üstünde.') + (tabanBelirsiz ? ' İlanda birden çok taban var, bu en düşüğü; bazı kadrolar daha yüksek puan isteyebilir.' : ''),
              s.tur + ' puanın yetiyor (taban ' + sayiYaz(s.enAz) + ', sen ' + sayiYaz(puan) + ').');
          } else alti.push(s);
        });
        if (!gecti && !tabansiz && alti.length) {
          if (tabanBelirsiz) alti.forEach(function (s) { ekle('oku', s.tur + ' için okunan en düşük taban ' + sayiYaz(s.enAz) + ', senin puanın ' + sayiYaz(p.puanlar[s.tur]) + '. İlanda birden çok taban var; ilanı oku.', s.tur + ' en düşük taban ' + sayiYaz(s.enAz) + ', sen ' + sayiYaz(p.puanlar[s.tur]) + '; birden çok taban var.'); });
          else { kotu.kacti = true; alti.forEach(function (s) { ekle('kotu', s.tur + ' taban ' + sayiYaz(s.enAz) + ', senin puanın ' + sayiYaz(p.puanlar[s.tur]) + '.', s.tur + ' tabanı ' + sayiYaz(s.enAz) + ', senin puanın ' + sayiYaz(p.puanlar[s.tur]) + '.'); }); }
        } else alti.forEach(function (s) { ekle('bilgi', s.tur + ' taban ' + sayiYaz(s.enAz) + ', senin puanın ' + sayiYaz(p.puanlar[s.tur]) + ': bu puan türüyle taban tutmuyor.', s.tur + ' ile taban tutmuyor.'); });
      }
    }

    /* yaş: ilanın hangi tarihi esas aldığı bilinmez; yalnız açık farkta kesin konuşulur */
    var y = ilan.yas;
    if (p.dogumYili && y && (y.enCok != null || y.enAz != null)) {
      var yil = bit ? +bit.slice(0, 4) : +bugun.slice(0, 4), X = yil - p.dogumYili;
      var sinir = (y.enAz != null ? 'en az ' + y.enAz : '') + (y.enAz != null && y.enCok != null ? ', ' : '') + (y.enCok != null ? 'en çok ' + y.enCok : '');
      var ben = 'Sen ' + yil + ' içinde ' + X + ' yaşını dolduruyorsun';
      var ustAsar = y.enCok != null && X >= y.enCok + 3, ustSinirda = y.enCok != null && !ustAsar && X >= y.enCok;
      var altAsar = y.enAz != null && X < y.enAz, altSinirda = y.enAz != null && X === y.enAz;
      if (belirsizMi(ilan, 'yas')) ekle(ustAsar || ustSinirda || altAsar ? 'oku' : 'bilgi', 'Yaş sınırı kesin okunamadı (okunan: ' + sinir + '); bu sınır yalnız bazı kadrolar için olabilir. ' + ben + '; ilandan bak.', 'Yaş sınırı kesin okunamadı (' + sinir + ').');
      else if (ustAsar || altAsar) { kotu.eksik = true; ekle('kotu', 'Yaş sınırı: ' + sinir + '. ' + ben + '; sınırın dışında görünüyor.', 'Yaş sınırı ' + sinir + '; bu yıl ' + X + ' oluyorsun.'); }
      else if (ustSinirda || altSinirda) ekle('oku', 'Yaş sınırı: ' + sinir + '. ' + ben + '. İlanın hangi tarihi esas aldığı burada bilinmiyor; sınırdasın, ilanı oku.', 'Yaş sınırındasın (' + sinir + ').');
      else ekle('iyi', 'Yaş sınırı: ' + sinir + '. ' + ben + '; sınırın içinde.', 'Yaşın sınırın içinde.');
    } else if (y && (y.enCok != null || y.enAz != null)) {
      ekle('bilgi', 'Yaş sınırı' + (belirsizMi(ilan, 'yas') ? ' (kesin okunamadı)' : '') + ': ' + (y.enAz != null ? 'en az ' + y.enAz + ' ' : '') + (y.enCok != null ? 'en çok ' + y.enCok : '') + '. Doğum yılını profiline girersen karşılaştırırız.', 'Yaş sınırı var; doğum yılını girersen karşılaştırırız.');
    }

    /* sürücü belgesi: alan ilan düzeyinde; çok kadrolu ilanda her kadro istemeyebilir */
    if (Array.isArray(ilan.ehliyet) && ilan.ehliyet.length) {
      var siniflar = ilan.ehliyet.join(', '), bildirdi = p.ehliyet.length || p.ehliyetYok;
      var birebir = ilan.ehliyet.some(function (s) { return p.ehliyet.indexOf(s) >= 0; });
      var denk = ilan.ehliyet.some(function (s) { return ehliyetKarsilar(s, p.ehliyet); });
      if (belirsizMi(ilan, 'ehliyet')) ekle(denk ? 'bilgi' : 'oku', 'Sürücü belgesi şartı kesin okunamadı (okunan: ' + siniflar + '); ilandan bak.', 'Ehliyet şartı kesin okunamadı.');
      else if (!bildirdi) ekle('bilgi', 'İlanda sürücü belgesi geçiyor (' + siniflar + ' sınıfı). Ehliyet bilgini profiline girersen karşılaştırırız.', 'Ehliyet geçiyor (' + siniflar + '); bilgini girersen karşılaştırırız.');
      else if (birebir) ekle('iyi', 'Sürücü belgesi: ilanda ' + siniflar + ' sınıfı geçiyor; sende ' + ilan.ehliyet.filter(function (s) { return p.ehliyet.indexOf(s) >= 0; }).join(', ') + ' var.' + (ilan.ehliyet.length > 1 ? ' Hangi kadronun hangisini istediğini ilandan gör.' : ''), 'Ehliyetin tutuyor.');
      else if (denk) ekle('bilgi', 'Sürücü belgesi: ilanda ' + siniflar + ' sınıfı geçiyor. ÖSYM tercih kılavuzundaki denkliğe göre senin belgen (' + p.ehliyet.join(', ') + ') bunu karşılar; kurumun kabul ettiğini ilandan gör.', 'Ehliyetin denk sayılıyor.');
      else if (ilan.kontenjan === 1 && !belirsizMi(ilan, 'kontenjan')) { kotu.eksik = true; ekle('kotu', 'İstenen sürücü belgesi (' + siniflar + ' sınıfı) sende yok.', siniflar + ' sınıfı ehliyet istiyor, sende yok.'); }
      else ekle('oku', 'İlandaki kadrolardan en az biri ' + siniflar + ' sınıfı sürücü belgesi istiyor; sende yok. Ehliyet istemeyen kadro olup olmadığını ilandan gör.', 'Bazı kadrolar ' + siniflar + ' sınıfı ehliyet istiyor, sende yok.');
    }

    /* belge / sertifika: yalnız bilgi (hangi kadro için olduğu bilinmez) */
    if (Array.isArray(ilan.sertifika) && ilan.sertifika.length) {
      ekle('bilgi', 'İlanda geçen belgeler: ' + liste(ilan.sertifika) + '. Hangi kadro için istendiği burada bilinmiyor' + (belirsizMi(ilan, 'sertifika') ? ' ve liste kesin değil' : '') + '; ilandan bak.', 'İlanda belge geçiyor: ' + liste(ilan.sertifika) + '.');
    }
    /* il tercihi: şart değil, bilgi */
    if (p.iller.length && Array.isArray(ilan.iller) && ilan.iller.length && !ilan.iller.some(function (i) { return p.iller.indexOf(i) >= 0; })) {
      ekle('bilgi', 'Görev yeri (kurum adından): ' + liste(ilan.iller) + '; tercih ettiğin iller arasında değil.', 'Görev yeri ' + liste(ilan.iller) + '; tercihlerinde yok.');
    }
    /* bölüm şartı veride yok: tek, net cümle + resmî ilan bağlantısı (Ayrıntı içinde çizilir) */
    G.push({ t: 'bilgi', p: 1, bolum: 1, m: 'Bu ilanın bölüm şartını ilan metninden kontrol et' + (p.bolum ? ': bölümünün (' + p.bolum + ') arandığı burada okunamıyor.' : '; bu şart burada okunamıyor.'),
      k: 'Bölüm şartına ilandan bak.',
      bag: typeof ilan.kaynakAdres === 'string' && /^https:\/\//.test(ilan.kaynakAdres) ? ilan.kaynakAdres : KAYNAK });

    var sinif = kotu.eksik ? 'eksik' : kotu.turyok ? 'turyok' : kotu.kacti ? 'kacti' : oku ? 'oku' : 'aday';
    if (sinif === 'aday') G.push({ t: 'iyi', p: -1, genel: 1, m: 'Bilinen şartlarla çelişki yok. Bu kesin uygunluk demek değil; kesin şartlar için resmî ilanı oku.', k: 'Bilinen şartlarla çelişki yok.' });
    return son(sinif);
  }
  /* Kartta tek satır: "Neden aday? / Neden değil? / Neden kararsız?" + en çok iki kısa gerekçe. */
  function nedenBul(sinif, G) {
    function kisa(t) { return G.filter(function (g) { return g.t === t && !g.bolum && !g.genel; }).slice(0, 2).map(function (g) { return g.k; }); }
    var L;
    if (sinif === 'aday') { L = kisa('iyi'); return { t: 'iyi', ad: 'Neden aday?', m: (L.length ? L.join(' ') : 'Bilinen şartlarla çelişki yok.') + ' Bölüm şartına ilandan bak.' }; }
    if (TUTMUYOR.indexOf(sinif) >= 0) { L = kisa('kotu'); return { t: 'kotu', ad: 'Neden değil?', m: L.join(' ') }; }
    if (sinif === 'oku') { L = kisa('oku'); return { t: 'oku', ad: 'Neden kararsız?', m: L.join(' ') }; }
    L = G.filter(function (g) { return !g.bolum; });
    if (!L.length) return null;
    if (sinif !== 'duzeltme' && sinif !== 'iptal') return { t: 'bilgi', ad: '', m: L[0].k };      // aynı uzun başlık her kartta yinelenmesin: nedenin kendisi yeter
    return { t: sinif === 'duzeltme' || sinif === 'iptal' ? 'oku' : 'bilgi', ad: sinif === 'duzeltme' || sinif === 'iptal' ? 'Dikkat' : 'Neden belli değil?', m: L[0].k };
  }

  /* ---------- liste süzgeci (saf işlev; ekran ve denemeler aynısını kullanır) ----------
     s = {ara, sinif:''|sınıf|'tutmuyor', tur, ogrenim, il:''|'tercih'|il adı, sirala:'bit'|'yayin', yeni:bool}
     → {liste:[ilan], ilDisi:n} */
  function suzgec(ilanlar, D, s, p, yeniler) {
    var q = tr(s.ara).trim(), ilDisi = 0;
    var L = ilanlar.filter(function (i) {
      var d = D[i.id];
      if (s.sinif === 'tutmuyor') { if (!d || TUTMUYOR.indexOf(d.sinif) < 0) return false; }
      else if (s.sinif && (!d || d.sinif !== s.sinif)) return false;
      if (s.tur && i.tur !== s.tur) return false;
      if (s.ogrenim && !(Array.isArray(i.ogrenim) && i.ogrenim.indexOf(s.ogrenim) >= 0)) return false;
      if (s.yeni && !(yeniler && yeniler[i.id])) return false;
      if (q && (i._ara || (i._ara = tr(i.kurum + ' ' + i.baslik))).indexOf(q) < 0) return false;
      return true;
    });
    if (s.il) L = L.filter(function (i) {
      if (!Array.isArray(i.iller) || !i.iller.length) return s.il === 'tercih';     // görev yeri bilinmeyen: tercih süzgecinde kalır
      var uyar = s.il === 'tercih' ? i.iller.some(function (x) { return p.iller.indexOf(x) >= 0; }) : i.iller.indexOf(s.il) >= 0;
      if (!uyar) ilDisi++;
      return uyar;
    });
    L.sort(function (a, b) {
      if (s.sirala === 'yayin' && a.yayin !== b.yayin) return (a.yayin || '') > (b.yayin || '') ? -1 : 1;
      if (a.basvuru.bit !== b.basvuru.bit) return a.basvuru.bit < b.basvuru.bit ? -1 : 1;
      return String(a.kurum).localeCompare(String(b.kurum), 'tr');
    });
    return { liste: L, ilDisi: ilDisi };
  }

  /* ---------- veri ---------- */
  var veri = null, yukleme = null, yuklemeHata = false, sonDeneme = 0, kayitliKopya = false, wifiBekliyor = false; var sonYenile = 0;
  function ilanBicim(j) {
    if (!j || !Array.isArray(j.ilanlar)) throw new Error('ilan biçimi');
    j.ilanlar = j.ilanlar.filter(function (i) { return i && i.id && i.kurum && i.basvuru && T.gecerli(i.basvuru.bit); });
    j.ilanlar.forEach(function (i) { if (typeof i.baslik !== 'string') i.baslik = ''; if (typeof i.tur !== 'string') i.tur = 'diğer'; });
    return j;
  }
  /* Kaynak sırası (14.12): 1) masa sunucusunun saatlik güncellenen listesi (API_ILAN; ETag ile, değişmediyse veri indirilmez),
     2) ulaşılamazsa sitedeki veri/ilanlar.json (çevrimdışıyken servis çalışanının kopyası), 3) cihazdaki en son başarılı API kopyası.
     Her durumda "Son güncelleme" gösterilen kopyanın kendi tarihidir; hiçbiri yoksa liste boş gösterilmez, hata ekranı çıkar.
     En son başarılı kopya yalnız bu cihazın hızlı ayarında durur (`ilanSon`); hiçbir yere gönderilmez. */
  var API_ILAN = 'https://api.kahyonmasa.com.tr/v1/ilanlar';
  function damga(j) { var t = j ? Date.parse(j.sonGuncelleme) : NaN; return isFinite(t) ? t : 0; }
  function yenisi(a, b) { return !a ? b : !b ? a : (damga(b) > damga(a) ? b : a); }
  function sonKopya() {
    var k = V.hizli ? V.hizli.al('ilanSon', null) : null;
    try { return k && k.veri && damga(k.veri) ? ilanBicim(k.veri) : null; } catch (e) { return null; }
  }
  function sonKopyaYaz(j) {
    if (!V.hizli) return;
    var k = V.hizli.al('ilanSon', null);
    if (k && k.veri && damga(k.veri) === damga(j)) return;   // aynı liste: her açılışta yeniden yazılmaz
    V.hizli.koy('ilanSon', { veri: j });
  }
  function apiAl() {
    var d = window.AbortController ? new AbortController() : null, z = d ? setTimeout(function () { d.abort(); }, 8000) : 0;
    return fetch(API_ILAN, { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer', signal: d ? d.signal : undefined })
      .then(function (r) { clearTimeout(z); if (!r.ok) throw new Error('ilan api ' + r.status); return r.json(); }, function (e) { clearTimeout(z); throw e; })
      .then(function (j) { j = ilanBicim(j); if (!j.ilanlar.length || !damga(j)) throw new Error('ilan api boş'); return j; });
  }
  function statikAl() {
    return fetch(CM.KOK + 'veri/ilanlar.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('ilan ' + r.status); return r.json(); }).then(ilanBicim);
  }
  /* Veri tasarrufu (madde 12): mobil veride ya da bağlantı türü bilinmezken ağa gitmez; sürümün önbelleğindeki son kayıtlı kopyayı gösterir.
     zorla = kullanıcı "Şimdi güncelle" dedi. */
  function yukle(zorla) {
    if (yukleme) return yukleme;
    var ag = !CM.ag || zorla || CM.ag.izin() === 'evet';
    var is = ag
      ? apiAl().then(function (j) { sonKopyaYaz(j); return j; }, function () {
        return statikAl().then(function (j) { return yenisi(j, sonKopya()); }, function (e) { var s = sonKopya(); if (s) return s; throw e; });
      }).then(function (j) { kayitliKopya = false; wifiBekliyor = false; return j; })
      : CM.ag.kayitli('veri/ilanlar.json').then(function (j) {
        var kopya = yenisi(j ? ilanBicim(j) : null, sonKopya());
        if (!kopya) { wifiBekliyor = true; throw new Error('wifi bekleniyor'); }
        kayitliKopya = true; wifiBekliyor = false; return kopya;
      });
    yukleme = is.then(function (j) {
      veri = j; yuklemeHata = false; sonYenile = Date.now();
    }).catch(function () { veri = null; yuklemeHata = true; yukleme = null; });
    return yukleme;
  }
  function kendiliginden() { return !!CM.ag && CM.ag.tur() !== 'bilinmiyor'; }
  function simdiGuncelle() {
    CM.ag.onayIste('ilan').then(function (e) {
      if (!e) return;
      veri = null; yukleme = null; yuklemeHata = false;
      yukle(true).then(function () {
        if (CM.ekran.aktif() !== 'ilan') return;
        CM.ekran.yenile(); ui.bildir(kayitliKopya || yuklemeHata ? 'Liste güncellenemedi. İnternete bağlanınca yeniden dene.' : 'Liste güncellendi.');
      });
    });
  }
  if (CM.olay) CM.olay.dinle('ag', function () {
    // Wi-Fi'ya geçildi: kayıtlı kopya gösteriliyorsa ya da liste bekliyorsa güncelle.
    if (!(kayitliKopya || wifiBekliyor) || !CM.ag || CM.ag.izin() !== 'evet') return;
    veri = null; yukleme = null; yuklemeHata = false;
    yukle().then(function () { if (CM.ekran.aktif() === 'ilan' && String(CM.ekran.param() || '').indexOf('profil') !== 0 && !ui.pencereAcik()) CM.ekran.yenile(); });
  });
  /* Ekran açıkken liste 15 dakikada bir sessizce yenilenir: yalnız masa sunucusundan (ETag ile, değişmediyse veri inmez); sayfa görünmezken,
     veri tasarrufunda ya da başka ekrandayken yapılmaz; yeni liste geldiyse ve pencere/profil açık değilse ekran tazelenir. Hata sessizdir, eldeki liste kalır. */
  var YENILE_MS = 15 * 60 * 1000;
  function sessizYenile() {
    if (document.hidden || !veri || !CM.ekran || CM.ekran.aktif() !== 'ilan') return;
    if (CM.ag && CM.ag.izin() !== 'evet') return;
    if (Date.now() - sonYenile < YENILE_MS - 5000) return;
    sonYenile = Date.now();
    apiAl().then(function (j) {
      sonKopyaYaz(j);
      if (!veri || damga(j) <= damga(veri)) return;
      veri = j; kayitliKopya = false;
      if (CM.ekran.aktif() === 'ilan' && String(CM.ekran.param() || '').indexOf('profil') !== 0 && !ui.pencereAcik()) CM.ekran.yenile();
    }, function () { /* sessiz */ });
  }
  setInterval(sessizYenile, 60000);   // dakikada bir bakar; asıl yenileme 15 dakikada bir
  /* Bildirim zili için (ekran açık olmasa da): liste bellekte yoksa yükler, varsa 15 dakikada bir sessizce yeniler; yeni liste geldiyse true. */
  function arkaYenile() {
    if (!veri) return yukle().then(function () { return !!veri; });
    if (CM.ag && CM.ag.izin() !== 'evet') return Promise.resolve(false);
    if (Date.now() - sonYenile < YENILE_MS - 5000) return Promise.resolve(false);
    sonYenile = Date.now();
    return apiAl().then(function (j) {
      sonKopyaYaz(j);
      if (!veri || damga(j) <= damga(veri)) return false;
      veri = j; kayitliKopya = false; return true;
    }, function () { return false; });
  }
  function isaretAl() {
    var o = V.al('takvimIsaret', {}) || {};
    return { gizli: Array.isArray(o.gizli) ? o.gizli : [], izlenen: Array.isArray(o.izlenen) ? o.izlenen : [], gorulen: o.gorulen && typeof o.gorulen === 'object' ? o.gorulen : null };
  }
  function isaretDegistir(fn) {
    return V.degistir('takvimIsaret', function (o) {
      if (!Array.isArray(o.gizli)) o.gizli = [];
      if (!Array.isArray(o.izlenen)) o.izlenen = [];
      fn(o);
    }, {});
  }
  /* "Yeni" işareti (saf): ilk açılışta hepsi görülmüş sayılır; sonraki ziyaretlerde ilk kez görülenler o gün boyunca "yeni".
     → {yeniler:{id:true}, gorulen:{…}, degisti} */
  function yeniBul(ilanlar, eskiGorulen, bugun) {
    var ilk = !eskiGorulen, eski = eskiGorulen || {}, yeni = {}, degisti = ilk, yeniler = {};
    ilanlar.forEach(function (i) {
      if (eski[i.id]) { yeni[i.id] = eski[i.id]; if (eski[i.id] === bugun) yeniler[i.id] = true; }
      else { yeni[i.id] = ilk ? 'ilk' : bugun; degisti = true; if (!ilk) yeniler[i.id] = true; }
    });
    if (Object.keys(eski).length !== Object.keys(yeni).length) degisti = true;
    return { yeniler: yeniler, gorulen: yeni, degisti: degisti };
  }
  function goruleniIsle(ilanlar, bugun) {
    var r = yeniBul(ilanlar, isaretAl().gorulen, bugun);
    if (r.degisti) V.degistir('takvimIsaret', function (o) { o.gorulen = r.gorulen; }, {});
    return r.yeniler;
  }
  /* Son ziyaret günü (yalnız bu cihazda): "5 Aralık’tan beri 12 yeni ilan" satırı için. */
  function ziyaretIsle(bugun) {
    var z = V.hizli ? V.hizli.al('ilanZiyaret', null) : null;
    if (!z || typeof z !== 'object') z = {};
    if (z.son !== bugun) {
      z = { son: bugun, onceki: T.gecerli(z.son) ? z.son : null };
      if (V.hizli) V.hizli.koy('ilanZiyaret', z);
    }
    return T.gecerli(z.onceki) ? z.onceki : null;
  }

  function ilanIcs(i) {
    return {
      id: 'cm-ilan-' + i.id, baslik: 'Son başvuru: ' + i.kurum + ' · ' + i.baslik, tarih: i.basvuru.bit, alarmGun: [3, 1],
      aciklama: 'Başvurunun son günü. Şartların tamamı için resmî ilanı oku; tarih değişmiş olabilir. Kaynak: ' + KAYNAK, adres: KAYNAK
    };
  }
  function takvimeEkle(L, ad) {
    if (!CM.ics || !L.length) return;
    CM.ics.indir(ad, L.map(ilanIcs), { ad: 'Kamu ilanları · son başvuru günleri' });
    ui.bildir(L.length === 1 ? 'Son başvuru günü takvim dosyasına yazıldı. Dosyayı açınca takvimin 3 gün ve 1 gün önce hatırlatır.' : L.length + ' son başvuru günü takvim dosyasına yazıldı.');
  }
  function disBag(adres, ad, sinif) {
    return el('a', { href: adres, target: '_blank', rel: 'noopener noreferrer', class: sinif || 'il-bag' }, ad, el('span', { class: 'gizli' }, ' (yeni sekmede açılır)'), ui.simge('baglanti', { boyut: 18 }));
  }
  /* Kalan gün metni: 'Bugün son gün' · 'Yarın son gün' · '5 gün kaldı' · 'Süresi doldu' */
  function kalanYaz(kalan) {
    if (kalan == null) return null;
    if (kalan < 0) return { buyuk: 'Süresi', kucuk: 'doldu', tur: 'bitti' };
    if (kalan === 0) return { buyuk: 'Bugün', kucuk: 'son gün', tur: 'yakin' };
    if (kalan === 1) return { buyuk: 'Yarın', kucuk: 'son gün', tur: 'yakin' };
    return { buyuk: String(kalan), kucuk: 'gün kaldı', tur: kalan <= 3 ? 'yakin' : kalan <= 7 ? 'orta' : '' };
  }
  function gunSayac(d) {
    var k = kalanYaz(d.kalan);
    if (!k) return null;
    return el('span', { class: 'il-gun' + (k.tur ? ' il-gun-' + k.tur : '') }, el('b', { class: 'rakam' }, k.buyuk), ' ', el('small', k.kucuk));
  }

  /* ---------- ilan kartı ---------- */
  var GEREKCE_SIMGE = { kotu: 'carpi', oku: 'uyari', iyi: 'tik', bilgi: 'bilgi' };
  function gerekceOge(g) {
    return el('li', { class: 'il-g il-g-' + g.t }, ui.simge(GEREKCE_SIMGE[g.t], { boyut: 18 }), el('span', g.m, g.bag ? ' ' : null, g.bag ? disBag(g.bag, 'Resmî ilanı aç') : null));
  }
  function alanTablo(i) {
    function sat(ad, deger, alan) { return el('div', { class: 'il-alan' }, el('dt', ad), el('dd', deger, alan && belirsizMi(i, alan) ? el('span', { class: 'ikincil' }, ' · kesin değil') : null)); }
    var yok = 'okunamadı ya da şart yok', k = i.kpss || {};
    var kp = k.gerekli === false ? 'ilan metninde KPSS geçmiyor' : (k.sartlar && k.sartlar.length ? k.sartlar.map(function (s) { return s.tur + (s.enAz != null ? ' en az ' + sayiYaz(s.enAz) : ' (taban okunamadı)'); }).join(' · ') : 'okunamadı');
    return el('dl', { class: 'il-alanlar' },
      sat('Başvuru', i.basvuru.metin ? i.basvuru.metin + ' (' + T.trTarih(i.basvuru.bit, { yil: true }) + ' son gün)' : T.trTarih(i.basvuru.bit, { yil: true })),
      sat('Alınacak kişi', i.kontenjan != null ? String(i.kontenjan) : 'başlıkta sayı yok', 'kontenjan'),
      sat('Öğrenim', i.ogrenim && i.ogrenim.length ? liste(i.ogrenim.map(function (o) { return OGRENIM_AD[o] || o; })) : yok, 'ogrenim'),
      sat('KPSS', kp, 'kpss'),
      sat('Yaş', i.yas && (i.yas.enCok != null || i.yas.enAz != null) ? (i.yas.enAz != null ? 'en az ' + i.yas.enAz + ' ' : '') + (i.yas.enCok != null ? 'en çok ' + i.yas.enCok : '') : yok, 'yas'),
      sat('Sürücü belgesi', i.ehliyet && i.ehliyet.length ? i.ehliyet.join(', ') + ' sınıfı' : yok, 'ehliyet'),
      sat('Belgeler', i.sertifika && i.sertifika.length ? liste(i.sertifika) : yok, 'sertifika'),
      sat('Görev yeri', i.iller && i.iller.length ? liste(i.iller) + ' (kurum adından)' : 'burada bilinmiyor'),
      sat('Bölüm / alan', 'burada okunamıyor; ilandan bak'));
  }
  /* Ayrıntı gövdesi yalnız açılınca kurulur (109 kartta gereksiz düğüm üretmemek için). */
  function ayrintiKur(i, d) {
    var metinli = i.ayristirma === 'metin', L = d.gerekce;
    return el('div', { class: 'yigin' },
      L.length ? el('ul', { class: 'il-gerekce' }, L.map(gerekceOge)) : null,
      metinli ? alanTablo(i) : null,
      metinli ? el('p', { class: 'ikincil' }, 'Bilgiler ilanın tamamı içindir; her şart her kadro için geçerli olmayabilir.') : null);
  }
  function ilanKart(i, d, durum) {
    var izleniyor = durum.izlenen.indexOf(i.id) >= 0, gizli = durum.gizli.indexOf(i.id) >= 0;
    var s = d.sinif ? SINIF[d.sinif] : null, n = d.neden;
    var meta = [i.tur ? buyukBas(i.tur) : null, i.kontenjan != null ? i.kontenjan + '\u00a0kişi' : null, i.iller && i.iller.length ? liste(i.iller) : null].filter(Boolean);
    var ayrinti = null;
    if (d.gerekce.length || i.ayristirma === 'metin') {
      var ic = el('div', { class: 'akordeon-ic' }), kuruldu = false;
      ayrinti = el('details', { class: 'akordeon il-ayrinti' }, el('summary', 'Ayrıntı', ui.simge('okasagi', { boyut: 20 })), ic);
      ayrinti.addEventListener('toggle', function () { if (ayrinti.open && !kuruldu) { kuruldu = true; ic.appendChild(ayrintiKur(i, d)); } });
    }
    var ayniKurum = (d.sinif === 'duzeltme' || d.sinif === 'iptal') ? durum.hepsi.filter(function (x) { return x.kurum === i.kurum && x.id !== i.id && x.tur !== 'düzeltme ilanı' && x.tur !== 'iptal ilanı'; }) : [];
    return el('article', { class: 'il-kart' + (d.sinif ? ' il-s-' + d.sinif : '') + (izleniyor ? ' il-izlenen' : ''), 'data-id': 'ilan-' + i.id, 'aria-label': i.kurum + ', ' + i.baslik },      // data-id: klavye odağı aynı ilanda kalır (kabuk.js · odak izi)
      el('div', { class: 'il-ust' },
        el('div', { class: 'il-rozetler' },
          s ? ui.rozet(s.ad, s.rozet) : null,
          durum.yeniler[i.id] ? ui.rozet('Yeni', 'mavi') : null,
          izleniyor ? ui.rozet('İzliyorsun', 'iyi') : null,
          i.ozelGrup && i.ozelGrup.length ? ui.rozet(liste(i.ozelGrup) + ' adaylar için', '') : null),
        i.tur === 'iptal ilanı' ? null : gunSayac(d)),      // iptal duyurusunda son gün rozeti çıkmaz: başvurulacak ilan değildir
      el('h3', { class: 'il-kurum' }, i.kurum),
      i.baslik ? el('p', { class: 'il-baslik' }, i.baslik) : null,
      el('p', { class: 'ikincil il-meta' }, ui.simge('takvim', { boyut: 18 }), i.tur === 'iptal ilanı' ? el('span', 'İptal duyurusu; başvuru alınmaz.') : el('span', 'Son başvuru: ', el('b', { class: 'rakam' }, T.trTarih(i.basvuru.bit, { yil: true, gun: true })), meta.length ? ' · ' + meta.join(' · ') : '')),
      n && n.m ? el('p', { class: 'il-neden il-n-' + n.t }, ui.simge(GEREKCE_SIMGE[n.t], { boyut: 20 }), el('span', n.ad && i.ayristirma === 'metin' ? el('b', n.ad + ' ') : null, n.m)) : null,      // yalnız başlıkla listelenen ilanda aynı uzun cümle her kartta yinelenmez; açıklaması Ayrıntı'dadır

      ayniKurum.length ? el('p', { class: 'ikincil' }, 'Aynı kurumun listedeki ilanı: ' + ayniKurum.map(function (x) { return x.baslik; }).join(' · ')) : null,
      ayrinti,
      el('div', { class: 'dugmeler il-eylem' },
        disBag(/^https:\/\//.test(i.kaynakAdres || '') ? i.kaynakAdres : KAYNAK, 'Resmî ilanı aç', 'dugme ikinci kucuk'),
        d.bitti || (i.tur === 'iptal ilanı' && !izleniyor) ? null : ui.dugme(izleniyor ? 'İzlemeyi bırak' : 'İzle', { etiket: i.kurum + ' ilanını ' + (izleniyor ? 'izlemeyi bırak' : 'izlemeye al'), sinif: 'kucuk', simge: izleniyor ? 'carpi' : 'bayrak', tikla: function () {
          isaretDegistir(function (o) { var x = o.izlenen.indexOf(i.id); if (x >= 0) o.izlenen.splice(x, 1); else o.izlenen.push(i.id); }).then(function () {
            ui.bildir(izleniyor ? 'İzlemeden çıkarıldı.' : 'İzlemeye alındı. Son başvuru gününü takvimine de ekleyebilirsin.'); CM.ekran.yenile();
          });
        } }),
        izleniyor && !d.bitti && i.tur !== 'iptal ilanı' ? ui.dugme('Takvime ekle', { sinif: 'kucuk', simge: 'takvim', etiket: i.kurum + ' son başvuru gününü takvim dosyası olarak indir', tikla: function () { takvimeEkle([i], 'kahyon-ilan-' + i.id); } }) : null,
        ui.dugme(gizli ? 'Geri getir' : 'Gizle', { tur: 'sade', sinif: 'kucuk', etiket: i.kurum + ' ilanını ' + (gizli ? 'geri getir' : 'gizle'), tikla: function () {
          function cevir() { return isaretDegistir(function (o) { var x = o.gizli.indexOf(i.id); if (x >= 0) o.gizli.splice(x, 1); else o.gizli.push(i.id); }).then(function () { CM.ekran.yenile(); }); }
          cevir().then(function () { ui.bildir(gizli ? 'İlan listeye geri geldi.' : 'İlan gizlendi.', gizli ? null : { geriAl: cevir }); });
        } })));
  }

  /* ---------- liste ekranı ---------- */
  var suz = { ara: '', sinif: '', tur: '', ogrenim: '', il: null, sirala: 'bit', sekme: 'liste', adet: 12, akademik: false, yeni: false };
  var AKADEMIK = 'akademik personel';
  function suzTemizle() { suz.ara = ''; suz.sinif = ''; suz.tur = ''; suz.ogrenim = ''; suz.il = ''; suz.yeni = false; suz.adet = 12; }

  function osymKutu(p) {
    var bana = p.ogrenim === 'ortaogretim' ? 'Ortaöğretim mezunusun: Tablo-1’e ve P94 puanına bakılır.' : p.ogrenim === 'onlisans' ? 'Ön lisans mezunusun: Tablo-2’ye ve P93 puanına bakılır.' : p.ogrenim === 'lisans' ? 'Lisans mezunusun: Tablo-3’e ve P3 puanına bakılır.' : null;
    return ui.akordeon('ÖSYM merkezî yerleştirme bu listede yok', el('div', { class: 'yigin' },
      ui.kutu('resmi', 'Ayrı bir yol', 'Merkezî yerleştirmede tercihini ÖSYM’nin sisteminden yaparsın; yalnız KPSS puanına ve tercih sırasına bakılır.', { neden: el('ul', { class: 'madde-liste' },
        el('li', ui.simge('tik', { boyut: 18 }), el('span', 'Puan türü: ortaöğretim P94, ön lisans P93, lisans P3.')),
        el('li', ui.simge('tik', { boyut: 18 }), el('span', 'Kılavuzda her kadronun yanında nitelik kodları yazar; en çok 30 tercih yapılır.')),
        el('li', ui.simge('tik', { boyut: 18 }), el('span', 'Şartını taşımadığın kadroya yerleşirsen ataman yapılmaz; belgelerin tercihin son günü elinde olmalı.'))), nedenAd: 'Nasıl işler?' }),
      bana ? el('p', el('b', bana)) : null,
      ui.neden('Kaynak: ÖSYM KPSS-2025/2 Tercih Kılavuzu (18 Aralık 2025); taban puan tahmini yapılmaz.', 'Yeni dönemde kurallar değişebilir.', { ad: 'Ayrıntı' }),
      el('div', { class: 'dugmeler' }, disBag('https://www.osym.gov.tr/', 'ÖSYM duyuruları', 'dugme ikinci kucuk'), disBag('https://ais.osym.gov.tr/', 'ÖSYM tercih işlemleri', 'dugme ikinci kucuk'))));
  }

  function listeCiz(kap) {
    var bugun = T.bugun(), p = profilAl(), dolu = profilDolu(p), is = isaretAl();
    var program = (V.al('profil', null) || {}).program || '';
    if (program && program.indexOf('kpss') !== 0) kap.appendChild(el('p', { class: 'ikincil' }, 'Bu bölüm KPSS’ye hazırlananlar ve kamu ilanlarını izleyenler içindir.'));

    if (!veri || !veri.ilanlar.length) {
      var bekliyor = yukleme && !yuklemeHata && !veri;
      kap.appendChild(ui.kart(null, ui.bos({ simge: 'ilan', baslik: bekliyor ? 'İlanlar yükleniyor' : (wifiBekliyor ? 'İlanlar Wi-Fi’da yüklenecek' : 'İlanlar şu an açılamadı'),
        metin: bekliyor ? 'Birazdan burada olacak.' : (wifiBekliyor ? 'Veri tasarrufu açık: liste Wi-Fi’da yüklenir. ' + (kendiliginden() ? 'Wi-Fi’ya bağlanınca kendiliğinden gelir.' : 'Wi-Fi’dayken “Şimdi yükle”ye bas.') : 'Liste şu an açılamadı. Profilini şimdiden doldurabilirsin.'),
        eylem: { ad: dolu ? 'Profilimi düzelt' : 'Profilimi gir', tikla: function () { CM.ekran.git('ilan', 'profil'); } } }),
        wifiBekliyor ? el('div', { class: 'dugmeler' }, ui.dugme('Şimdi yükle', { tur: 'ikinci', simge: 'indir', tikla: simdiGuncelle })) : null,
        el('p', { class: 'ikincil' }, 'En güncel liste: ', disBag(KAYNAK, 'kamuilan.sbb.gov.tr'))));
      kap.appendChild(osymKutu(p));
      return;
    }

    var hepsi = veri.ilanlar, yeniler = goruleniIsle(hepsi, bugun), oncekiZiyaret = ziyaretIsle(bugun);
    var D = {}; hepsi.forEach(function (i) { D[i.id] = degerlendir(i, p, bugun); });
    var acik = hepsi.filter(function (i) { return !D[i.id].bitti; });
    var gorunur = acik.filter(function (i) { return is.gizli.indexOf(i.id) < 0; });
    /* Akademik personel ilanları yalnız başlıkla listelenir (şartları okunamıyor); profil doluyken varsayılan görünümü
       kalabalıklaştırmasın diye kapalı gelir, süzgeçteki çiple açılır. Profil boşken hepsi görünür. */
    var akSay = gorunur.filter(function (i) { return i.tur === AKADEMIK; }).length;
    var akGizli = dolu && !suz.akademik && akSay > 0;
    if (akGizli) gorunur = gorunur.filter(function (i) { return i.tur !== AKADEMIK; });
    var durum = { izlenen: is.izlenen, gizli: is.gizli, yeniler: yeniler, hepsi: hepsi };
    var izlenenler = hepsi.filter(function (i) { return is.izlenen.indexOf(i.id) >= 0; });
    var yeniSay = gorunur.filter(function (i) { return yeniler[i.id]; }).length;
    if (!yeniSay) suz.yeni = false;
    if (suz.il === null) suz.il = p.iller.length ? 'tercih' : '';
    if (suz.il === 'tercih' && !p.iller.length) suz.il = '';

    /* tazelik: tek kutu (resmî kaynak) */
    var gun = new Date(veri.sonGuncelleme), gunIso = isNaN(gun) ? null : T.iso(gun), yas = gunIso ? T.gunFark(bugun, gunIso) : null;
    var saat = isNaN(gun) ? '' : ' ' + ('0' + gun.getHours()).slice(-2) + '.' + ('0' + gun.getMinutes()).slice(-2);
    var eskidi = yas != null && yas > 10;
    var tazeKutu = kap.appendChild(ui.kutu(eskidi || kayitliKopya ? 'dikkat' : 'resmi',
      'Son güncelleme: ' + (gunIso ? T.trTarih(gunIso, { yil: true }) + saat : 'bilinmiyor'),
      el('div', { class: 'il-taze' }, el('p', eskidi ? 'Liste ' + yas + ' gündür güncellenmedi; güncel hâli için resmî kaynağa bak.' : kayitliKopya ? 'Veri tasarrufu açık: cihazdaki son kopya gösteriliyor.' : 'Başvurmadan önce şartları resmî ilandan oku.'), disBag(KAYNAK, 'kamuilan.sbb.gov.tr')),
      { neden: el('div', { class: 'yigin sik' },
        el('p', 'İlanlar resmî kaynaktan yaklaşık 15 dakikada bir alınır; anlık değildir. Başvurusu geçen ilan listeden kendiliğinden düşer.'),
        el('p', 'Bir ilanın bağlantısı açılmazsa kaynak sitede kurum adını ara.'),
        kayitliKopya ? el('div', { class: 'dugmeler' }, ui.dugme('Şimdi güncelle', { tur: 'ikinci', sinif: 'kucuk', simge: 'tekrar', tikla: simdiGuncelle })) : null), nedenAd: 'Liste nasıl güncellenir?' }));

    /* profil özeti / çağrısı */
    if (!dolu) {
      /* 13.12: ekran ne işe yarar + 3 adım, güncelleme kutusunun ÜSTÜNDE. */
      kap.insertBefore(el('section', { class: 'kart vurgu il-giris' },
        ui.baslik('kisi', 'Sana uygun kamu ilanlarını bulalım'),
        el('p', 'Burada kamu kurumlarının şu an açık ' + gorunur.length + ' iş ilanı var. Bilgilerini bir kez gir; her ilanda sana uyup uymadığını ve nedenini yazalım.'),
        el('ol', { class: 'il-adimlar' },
          el('li', el('b', 'Bilgilerini gir: '), 'öğrenim, KPSS puanın, ehliyetin, belgelerin. Özgeçmişin varsa dosyasını seçmen yeter.'),
          el('li', el('b', 'İlanlar ayrılır: '), el('span', { class: 'il-renk iyi' }, 'Aday olabilirsin'), ' · ', el('span', { class: 'il-renk oku' }, 'Kararsız: ilanı oku'), ' · ', el('span', { class: 'il-renk kotu' }, 'Şart eksik')),
          el('li', el('b', 'İzle: '), 'beğendiğin ilanın son başvuru günü Bugün ekranına düşer.')),
        el('div', { class: 'dugmeler' },
          ui.dugme('Profilimi gir', { tur: 'ana', simge: 'kisi', tikla: function () { CM.ekran.git('ilan', 'profil'); } }),
          ui.dugme('Özgeçmişimden doldur', { tur: 'ikinci', simge: 'belge', tikla: function () { CM.ekran.git('ilan', 'profil-ozgecmis'); } })),
        el('p', { class: 'gz-not' }, ui.simge('kilit', { boyut: 18 }), el('span', 'Bilgilerin yalnız senin cihazlarında durur; hiçbir paylaşıma girmez.'))), tazeKutu);
    } else {
      var say = {}; gorunur.forEach(function (i) { var s = D[i.id].sinif; say[s] = (say[s] || 0) + 1; });
      var adaylar = gorunur.filter(function (i) { return D[i.id].sinif === 'aday'; }).sort(function (a, b) { return a.basvuru.bit < b.basvuru.bit ? -1 : 1; });
      var tutmuyor = (say.eksik || 0) + (say.turyok || 0) + (say.kacti || 0);
      var ozet = [p.ogrenim ? OGRENIM_AD[p.ogrenim] : null, Object.keys(p.puanlar).map(function (k) { return k + ' ' + sayiYaz(p.puanlar[k]); }).join(', ') || (p.puanYok ? 'KPSS puanı yok' : null), p.dogumYili ? 'doğum ' + p.dogumYili : null, p.ehliyet.length ? 'ehliyet ' + p.ehliyet.join(', ') : null, p.iller.length ? liste(p.iller) : null].filter(Boolean).join(' · ');
      var kutucuk = function (n, ad, sinif, kod) {
        return el('button', { type: 'button', class: 'il-sayi il-sayi-' + sinif, 'aria-pressed': suz.sinif === kod ? 'true' : 'false', 'aria-label': n + '\u00a0ilan: ' + ad + '. Listeyi buna göre süz.',
          onclick: function () { suz.sinif = suz.sinif === kod ? '' : kod; suz.sekme = 'liste'; suz.adet = 12; CM.ekran.yenile(); } }, el('b', { class: 'rakam' }, String(n)), el('span', ad));
      };
      var enYakin = adaylar[0] ? kalanYaz(D[adaylar[0].id].kalan) : null;
      kap.appendChild(el('section', { class: 'kart vurgu il-ozet' },
        el('div', { class: 'kart-ust' }, ui.baslik('hedef', 'Sana göre'), ui.dugme('Profilimi düzelt', { sinif: 'kucuk', simge: 'kalem', tikla: function () { CM.ekran.git('ilan', 'profil'); } })),
        el('div', { class: 'il-sayilar' },
          kutucuk(adaylar.length, 'aday olabilirsin', 'iyi', 'aday'),
          kutucuk(say.oku || 0, 'kararsız: ilanı oku', 'oku', 'oku'),
          kutucuk(tutmuyor, 'şartı tutmuyor', 'kotu', 'tutmuyor')),
        adaylar.length ? el('p', 'En yakın son başvuru: ', el('b', adaylar[0].kurum), ' · ' + (enYakin ? (enYakin.buyuk + ' ' + enYakin.kucuk).toLocaleLowerCase('tr') : '') + '.')
          : el('p', 'Şu an bilinen şartlarla çelişmeyen açık ilan yok. Liste her güncellemede değişir.'),
        el('p', { class: 'ikincil' }, 'Profilin: ' + ozet),
        ui.neden(null, '“Aday olabilirsin” kesin uygunluk değildir: bölüm ve kadroya özel şartlar burada okunamıyor. Şartı tutmayan ilan senin değerini göstermez; her dönem yeni ilanlar çıkar.', { ad: '“Aday” ne demek?' })));
    }

    /* sekmeler */
    var sekme = ui.sekmeler({ etiket: 'Görünüm', secili: suz.sekme, sekmeler: [{ kod: 'liste', ad: 'Açık ilanlar (' + gorunur.length + ')' }, { kod: 'izlenen', ad: 'İzlediklerim (' + izlenenler.length + ')' }], degisti: function (k) { if (k === suz.sekme) return; suz.sekme = k; suz.adet = 12; CM.ekran.yenile(); } });
    kap.appendChild(sekme);

    if (suz.sekme === 'izlenen') {
      if (!izlenenler.length) kap.appendChild(ui.kart(null, ui.davet({ simge: 'bayrak', metin: 'İzlediğin ilan yok. Bir ilanı izlemeye alınca son başvuru günüyle burada durur.', eylem: { ad: 'Açık ilanlara dön', simge: 'oksag', tikla: function () { suz.sekme = 'liste'; CM.ekran.yenile(); } } })));
      else {
        var acikIz = izlenenler.filter(function (i) { return !D[i.id].bitti; }).sort(function (a, b) { return a.basvuru.bit < b.basvuru.bit ? -1 : 1; });
        var bitenIz = izlenenler.filter(function (i) { return D[i.id].bitti; });
        if (acikIz.length) kap.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Hepsinin son gününü takvime ekle', { simge: 'takvim', tikla: function () { takvimeEkle(acikIz, 'kahyon-izledigim-ilanlar'); } })));
        if (acikIz.length) kap.appendChild(el('div', { class: 'il-izgara' }, acikIz.map(function (i) { return ilanKart(i, D[i.id], durum); })));
        if (bitenIz.length) kap.appendChild(ui.akordeon('Süresi dolanlar (' + bitenIz.length + ')', el('div', { class: 'il-izgara' }, bitenIz.map(function (i) { return ilanKart(i, D[i.id], durum); })), { acik: !acikIz.length }));
        var kayip = is.izlenen.length - izlenenler.length;
        if (kayip > 0) kap.appendChild(el('p', { class: 'ikincil' }, kayip + ' izlediğin ilan kaynaktaki listeden kalktı.'));
      }
      kap.appendChild(osymKutu(p));
      return;
    }

    /* süzgeçler */
    var turler = [], ilSecenek = [];
    gorunur.forEach(function (i) { if (turler.indexOf(i.tur) < 0) turler.push(i.tur); (i.iller || []).forEach(function (x) { if (ilSecenek.indexOf(x) < 0) ilSecenek.push(x); }); });
    turler.sort(function (a, b) { return a.localeCompare(b, 'tr'); }); ilSecenek.sort(function (a, b) { return a.localeCompare(b, 'tr'); });
    var sayac = el('p', { class: 'ikincil', role: 'status', 'aria-live': 'polite' });
    /* Liste kabı kalıcıdır: süzgeç değişince yalnız içindeki sıra/görünürlük güncellenir. */
    var notEl = el('p', { class: 'il-not', hidden: true }), izgara = el('div', { class: 'il-izgara' });
    var bosEl = ui.kart(null, ui.davet({ simge: 'ilan', metin: 'Bu süzgeçle ilan çıkmadı.', eylem: { ad: 'Süzgeçleri temizle', simge: 'tekrar', tikla: function () { suzTemizle(); CM.ekran.yenile(); } } }));
    bosEl.hidden = true;
    var dahaDugme = ui.dugme('', { tikla: function () { suz.adet += 12; listeyiCiz(); } }), dahaEl = el('div', { class: 'dugmeler il-daha', hidden: true }, dahaDugme);
    var listeKap = el('div', { class: 'il-liste-kap' }, notEl, bosEl, izgara, dahaEl);
    var kartlar = {};
    function kartAl(i) { return kartlar[i.id] || (kartlar[i.id] = ilanKart(i, D[i.id], durum)); }

    function sinifCipler() {
      if (!dolu) return null;
      var sy = {}; gorunur.forEach(function (i) { var s = D[i.id].sinif; sy[s] = (sy[s] || 0) + 1; });
      var sec = [{ deger: '', ad: 'Hepsi' }].concat(SINIF_SIRA.filter(function (k) { return sy[k]; }).map(function (k) { return { deger: k, ad: SINIF[k].ad + ' (' + sy[k] + ')' }; }));
      if (suz.sinif === 'tutmuyor') sec.push({ deger: 'tutmuyor', ad: 'Şartı tutmayanlar' });
      return ui.alan('Sonuç', ui.cipSecim({ etiket: 'Sonuç sınıfı', secenekler: sec, secili: suz.sinif, degisti: function (v) { suz.sinif = v || ''; suz.adet = 12; listeyiCiz(); } }));
    }
    var ara = ui.girdi({ tur: 'search', deger: suz.ara, yer: 'Kurum ya da başlık ara', en: 60, 'aria-label': 'Kurum ya da başlık ara' });
    var araZaman = null;
    ara.addEventListener('input', function () { clearTimeout(araZaman); araZaman = setTimeout(function () { suz.ara = ara.value; suz.adet = 12; listeyiCiz(); }, 150); });
    var turSec = ui.secim({ secenekler: turler.map(function (x) { return [x, buyukBas(x)]; }), bosAd: 'Bütün türler', secili: suz.tur, degisti: function (v) { suz.tur = v; suz.adet = 12; listeyiCiz(); } });
    var ogrSec = ui.secim({ secenekler: [['ortaogretim', 'Ortaöğretim geçenler'], ['onlisans', 'Ön lisans geçenler'], ['lisans', 'Lisans geçenler']], bosAd: 'Bütün düzeyler', secili: suz.ogrenim, degisti: function (v) { suz.ogrenim = v; suz.adet = 12; listeyiCiz(); } });
    var ilSec = ui.secim({ secenekler: (p.iller.length ? [['tercih', 'Tercih ettiğim iller']] : []).concat(ilSecenek.map(function (x) { return [x, x]; })), bosAd: 'Bütün iller', secili: suz.il, degisti: function (v) { suz.il = v; suz.adet = 12; listeyiCiz(); } });
    var sirSec = ui.secim({ secenekler: [['bit', 'Son başvurusu yaklaşan önce'], ['yayin', 'Yeni yayımlanan önce']], secili: suz.sirala, degisti: function (v) { suz.sirala = v; listeyiCiz(); } });
    var hizliCipler = el('div', { class: 'cipler' },
      yeniSay ? el('button', { type: 'button', class: 'cip', 'aria-pressed': suz.yeni ? 'true' : 'false',
        onclick: function () { suz.yeni = !suz.yeni; this.setAttribute('aria-pressed', suz.yeni ? 'true' : 'false'); suz.adet = 12; listeyiCiz(); } }, 'Yalnız yeniler (' + yeniSay + ')') : null,
      dolu && akSay ? el('button', { type: 'button', class: 'cip', 'aria-pressed': suz.akademik ? 'true' : 'false', title: 'Bu ilanların şartları buradan okunamıyor; yalnız başlıkla görünür.',
        onclick: function () { suz.akademik = !suz.akademik; if (!suz.akademik && suz.tur === AKADEMIK) suz.tur = ''; suz.adet = 12; CM.ekran.yenile(); } },
        'Akademik personel ilanları (' + akSay + ')') : null);
    var suzAcik = !!(suz.tur || suz.ogrenim || suz.il || suz.sirala !== 'bit' || (suz.sinif && suz.sinif !== 'tutmuyor' && suz.sinif !== 'aday' && suz.sinif !== 'oku'));
    var suzKart = el('section', { class: 'kart il-suzgec', 'aria-label': 'Süzgeçler' },
      ui.alan('Ara', ara),
      hizliCipler.firstChild ? hizliCipler : null,
      yeniSay && oncekiZiyaret ? el('p', { class: 'ikincil' }, T.trTarih(oncekiZiyaret) + ' günkü bakışından beri ' + yeniSay + ' yeni ilan var.') : null,
      ui.akordeon('Süzgeçler ve sıralama', el('div', { class: 'yigin' },
        sinifCipler(),
        el('div', { class: 'form-izgara' }, ui.alan('Tür', turSec), ui.alan('Öğrenim', ogrSec), ui.alan('İl', ilSec), ui.alan('Sıra', sirSec)), el('p', { class: 'ikincil' }, 'İl yalnız kurum adından bilinir; çoğu ilanda görev yeri burada yoktur.')), { acik: suzAcik }),
      sayac);
    kap.appendChild(suzKart);
    kap.appendChild(listeKap);

    var cizSira = 0;
    function listeyiCiz() {
      var no = ++cizSira, r = suzgec(gorunur, D, suz, p, yeniler), L = r.liste, i, n, dugum;
      sayac.textContent = L.length + '\u00a0ilan gösteriliyor' + (L.length !== gorunur.length ? ' (açık ' + gorunur.length + ' ilandan)' : '') + '.' + (suz.il === 'tercih' ? ' Görev yeri bilinmeyenler de listede.' : '');
      if (suz.il === 'tercih' && r.ilDisi) {
        ui.bosalt(notEl);
        notEl.appendChild(document.createTextNode(r.ilDisi + '\u00a0ilan tercih ettiğin iller dışında olduğu için gizli. '));
        notEl.appendChild(el('button', { type: 'button', class: 'dugme sade kucuk', onclick: function () { suz.il = ''; ilSec.value = ''; listeyiCiz(); } }, 'Bütün illeri göster'));
        notEl.hidden = false;
      } else notEl.hidden = true;
      bosEl.hidden = L.length > 0;
      /* Kart düğümleri bir kez üretilir; burada yalnız sıra düzeltilir, fazlası çıkarılır. */
      n = Math.min(L.length, suz.adet);
      function yerlestir(bas, son) {
        for (i = bas; i < son; i++) {
          dugum = kartAl(L[i]);
          if (izgara.children[i] !== dugum) izgara.insertBefore(dugum, izgara.children[i] || null);
        }
      }
      /* Akıcılık: ekranın başındayken ilk kartlar hemen, kalanı küçük parçalarla çizilir; aşağıdayken hepsi bir kerede (kaydırma yeri oynamasın). */
      var hemen = (window.scrollY || 0) > 400 ? n : Math.min(n, 6);
      yerlestir(0, hemen);
      (function sonraki(k) {
        if (k >= n) return;
        setTimeout(function () {
          if (no !== cizSira || !izgara.isConnected) return;
          var u = Math.min(n, k + 4); yerlestir(k, u); sonraki(u);
        }, 16);
      })(hemen);
      while (izgara.children.length > n) izgara.removeChild(izgara.lastChild);
      izgara.hidden = !n;
      if (L.length > suz.adet) { dahaDugme.textContent = 'Daha fazla göster (' + (L.length - suz.adet) + '\u00a0ilan daha)'; dahaEl.hidden = false; } else dahaEl.hidden = true;
    }
    listeyiCiz();

    /* gizlenenler */
    var gizliler = acik.filter(function (i) { return is.gizli.indexOf(i.id) >= 0; });
    if (gizliler.length) {
      var gIc = el('div', { class: 'il-izgara' }), gKuruldu = false;
      var gAk = ui.akordeon('Gizlediklerin (' + gizliler.length + ')', gIc);
      gAk.addEventListener('toggle', function () { if (gAk.open && !gKuruldu) { gKuruldu = true; gizliler.forEach(function (i) { gIc.appendChild(ilanKart(i, D[i.id], durum)); }); } });
      kap.appendChild(gAk);
    }
    kap.appendChild(osymKutu(p));
    return function () { clearTimeout(araZaman); };
  }

  /* ---------- özgeçmişten doldur (yalnız yerel kurallar; metin saklanmaz, gönderilmez) ----------
     ozgecmisCoz(metin, {bolumler:[ilanlardaki bölüm adları], yil:bugünün yılı})
       → {oneriler:[{alan, ad, deger, yaz, kanit}], okunamayan:[ad]}
     alan: ogrenim | bolum | mezunYili | ehliyet | ehliyetYok | sertifika | puan
     Kural: emin olunmayan alan önerilmez (tahmin yok). Her öneri, dayandığı satırı (kanit) taşır. */
  var KAT = { 'ı': 'i', 'ç': 'c', 'ğ': 'g', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u', '’': '\'', '‘': '\'', '–': '-', '—': '-' };
  /* Harf harf katlama: uzunluk değişmez (özgün metinle aynı konumlar). Türkçe harfsiz yazılmış özgeçmişler de okunur. */
  function kat(s) {
    var c = '', i, h;
    for (i = 0; i < s.length; i++) {
      h = s.charAt(i);
      h = h === 'İ' || h === 'I' ? 'i' : h.toLocaleLowerCase('tr');
      if (h.length !== 1) h = h.charAt(0);
      c += KAT[h] || h;
    }
    return c;
  }
  var OZ_AY = '(?:ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)';
  var OZ_YOK = /(^|[^a-z])(yok|yoktur|bulunmuyor|bulunmamaktadir|almadim|sahip degil|degilim|mevcut degil)([^a-z]|$)/;
  var OZ_DEVAM = /(devam|halen|hala |ogrencisi|ogrenciyim|okuyorum|okumaktayim|terk|birakt|dondur|yarida|yarim|tamamlanmadi|tamamlamadim|kayit sil|ayrildim)/;
  var OZ_EGITIM_BASLIK = /^(egitim|ogrenim|egitim bilgileri|ogrenim bilgileri|ogrenim durumu|egitim durumu|egitim gecmisi|akademik gecmis|education)[\s:.-]*$/;
  var OZ_DIGER_BASLIK = /^(is deneyimi|is deneyimleri|deneyim|deneyimler|tecrube|is tecrubesi|calisma gecmisi|sertifika|sertifikalar|kurs|kurslar|kurs ve sertifikalar|beceri|beceriler|yetenek|yetenekler|yetkinlik|yetkinlikler|referans|referanslar|kisisel bilgiler|iletisim|iletisim bilgileri|hobi|hobiler|ilgi alanlari|yabanci dil|yabanci diller|diller|projeler|hakkimda|ozet|bilgisayar|bilgisayar bilgisi|ehliyet|surucu belgesi|askerlik|sinavlar|sinav sonuclari|ek bilgiler|diger|diger bilgiler|experience|skills)[\s:.-]*$/;
  var OZ_BAGLAM = /(mezun|universite|fakulte|bolum|egitim|ogrenim|diploma|derece|program|yuksekokul|yuksek okul|enstitu)/;
  var OZ_KURUM = /(universitesi|universite|fakultesi|yuksekokulu|yuksek okulu|m\.?y\.?o\.?|enstitusu|lisesi|koleji|okulu)/g;
  /* [desen, ad, aynı satırda aranacak belge sözcüğü (yoksa öneri yapılmaz: "özel güvenlik olarak çalıştım" belge demek değildir)] */
  var OZ_BELGE = /sertifika|belge|kimlik kart|diploma|kurs/;
  var OZ_SERT = [
    [/bilgisayar isletmen/, 'Bilgisayar işletmenliği (MEB onaylı)', OZ_BELGE],
    [/ozel guvenlik/, 'Özel güvenlik görevlisi kimlik kartı', OZ_BELGE],
    [/(^|[^a-z])src[ -]?[1-5]?([^a-z0-9]|$)/, 'SRC belgesi', null],
    [/psikoteknik/, 'Psikoteknik belgesi', null],
    [/(^|[^a-z])myk([^a-z]|$)|mesleki yeterlilik/, 'Mesleki yeterlilik belgesi (MYK)', null],
    [/(^|[^a-z])(e-?yds|yds|yokdil|yok-dil)([^a-z]|$)/, 'Yabancı dil belgesi (YDS/YÖKDİL)', /\d|belge|sonuc/],
    [/kalfalik/, 'Kalfalık belgesi', OZ_BELGE],
    [/ustalik/, 'Ustalık belgesi', OZ_BELGE],
    [/is makine(si|leri)? operator|operatorluk belgesi/, 'İş makinesi operatör belgesi', OZ_BELGE],
    [/ilk ?yardim/, 'İlk yardım sertifikası', OZ_BELGE]
  ];
  var OZ_TOK = '(?:c1e|d1e|a1|a2|b1|be|c1|ce|d1|de|a|b|c|d|f|g|m)';
  var OZ_TOKL = '(' + OZ_TOK + '(?:\\s*(?:,|\\/|&|\\+|\\bve\\b)\\s*' + OZ_TOK + ')*)(?![a-z0-9])';
  var OZ_EH_SONRA = new RegExp('(?:ehliyet[a-z]*|surucu belge[a-z]*)(?![a-z])\\s*(?:sinifi|sinif|turu|tipi)?\\s*[:\\-]?\\s*(?:(?:var|mevcut)\\s*[:,\\-]?\\s*)?\\(?\\s*' + OZ_TOKL);
  var OZ_EH_ONCE = new RegExp('(?:^|[^a-z0-9])' + OZ_TOKL + '\\s*(?:sinifi|sinif)?\\s*(?:ehliyet|surucu belge)');

  function ozgecmisCoz(metin, ek) {
    ek = ek || {};
    var buYil = ek.yil || new Date().getFullYear();
    var ham = String(metin == null ? '' : metin).replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').slice(0, 20000);
    var S = ham.split('\n').map(function (s) { return s.replace(/ {2,}/g, ' ').trim(); }).filter(Boolean);
    var F = S.map(kat), O = [], okunamayan = [];
    function oner(alan, ad, deger, yaz, n) { O.push({ alan: alan, ad: ad, deger: deger, yaz: yaz, kanit: S[n] ? S[n].slice(0, 120) : '' }); }

    /* bölüm başlıkları → her satırın bölümü: 'egitim' | 'diger' | null */
    var bolge = [], b = null;
    F.forEach(function (f, n) {
      if (f.length <= 34) { if (OZ_EGITIM_BASLIK.test(f)) b = 'egitim'; else if (OZ_DIGER_BASLIK.test(f)) b = 'diger'; }
      bolge[n] = b;
    });
    function duzeyBul(f) {
      var g = f, d = [];
      if (/yuksek ?lisans|(^|[^a-z])(master|mba|doktora|phd)([^a-z]|$)|tezli|tezsiz/.test(g)) { d.push('yl'); g = g.replace(/yuksek ?lisans/g, ' '); }
      if (/on ?lisans|meslek yuksek ?okulu|(^|[^a-z])m\.?y\.?o\.?([^a-z]|$)/.test(g)) { d.push('onlisans'); g = g.replace(/on ?lisans/g, ' '); }
      if (/(^|[^a-z])lisans([^a-z]|$)|(^|[^a-z])bachelor/.test(g) || (/fakultesi/.test(g) && !/acik ?ogretim|hastane|calis|gorev|staj|kantin|kutuphane/.test(g) && d.indexOf('onlisans') < 0)) d.push('lisans');
      if ((/(^|[^a-z])lise(si|den|yi|de)?([^a-z]|$)|ortaogretim/.test(g)) && !/lise(si)? ogretmen/.test(g)) d.push('lise');
      return d;
    }
    function gecerliSatir(n) {
      var f = F[n];
      if (bolge[n] === 'egitim') return true;
      if (bolge[n] === 'diger') return /mezun|diploma/.test(f);
      return OZ_BAGLAM.test(f) || /(^|[^a-z])lise/.test(f) || /lisans/.test(f) && /[:\-(]|\d{4}/.test(f);
    }
    function araliksonu(f) { var m = /((?:19|20)\d\d)\s*(?:-|\/|→|>|–)\s*((?:19|20)\d\d)(?![0-9])/.exec(f); return m ? +m[2] : null; }
    function acikAralik(f) { return /((?:19|20)\d\d)\s*-\s*(\.{2,}|…|\?)?\s*\)?$/.test(f) && !araliksonu(f); }
    function komsu(n, yon) {   // aynı kaydın devamı sayılabilecek komşu satır: kısa, başlık değil, başka düzey içermiyor
      var k = n + yon;
      if (k < 0 || k >= F.length || bolge[k] !== bolge[n] || F[k].length > 60 || OZ_EGITIM_BASLIK.test(F[k]) || OZ_DIGER_BASLIK.test(F[k]) || duzeyBul(F[k]).length) return -1;
      return k;
    }
    function devamMi(n) {
      var k1 = komsu(n, 1), L = [n, k1 >= 0 && F[k1].length <= 32 ? k1 : -1].filter(function (x) { return x >= 0; });
      return L.some(function (k) { var f = F[k], son = araliksonu(f); return OZ_DEVAM.test(f) || acikAralik(f) || (son != null && son > buYil); });
    }

    /* 1) öğrenim düzeyi: bitirilmiş en yüksek düzey */
    var SIRA = { lise: 1, onlisans: 2, lisans: 3, yl: 4 }, duzeyler = [];   // {d, n, bitti}
    F.forEach(function (f, n) {
      if (!gecerliSatir(n) || OZ_YOK.test(f)) return;
      duzeyBul(f).forEach(function (d) { duzeyler.push({ d: d, n: n, bitti: !devamMi(n) }); });
    });
    var biten = duzeyler.filter(function (x) { return x.bitti; }).sort(function (a, c) { return SIRA[c.d] - SIRA[a.d]; });
    var enUst = biten[0] || null;
    if (enUst) {
      var deger = enUst.d === 'lise' ? 'ortaogretim' : enUst.d === 'yl' ? 'lisans' : enUst.d;
      oner('ogrenim', 'Öğrenim düzeyi', deger, enUst.d === 'yl' ? 'Lisans (yüksek lisansın var; ilanlar en çok lisans arar)' : buyukBas(OGRENIM_AD[deger]), enUst.n);
    } else okunamayan.push('Öğrenim düzeyi');

    /* 2) mezuniyet yılı: önce açık "mezuniyet … 2019"; yoksa en yüksek düzey satırındaki (ve komşusundaki) yıl aralığının sonu */
    var mezun = null;
    (function () {
      var acik = [];
      F.forEach(function (f, n) {
        if (!/mezun/.test(f) || OZ_DEVAM.test(f) || /mezun (ol(acagim|mayi|mak)|degil)/.test(f)) return;
        /* satırdaki yıllar: tek yıl varsa o; yıl aralığı varsa sonu; başka durumda yalnız "mezun" sözcüğüne bitişik yıllar */
        var Y = [], m, re = /(^|[^0-9])((?:19|20)\d\d)(?![0-9])/g, son = araliksonu(f);
        while ((m = re.exec(f))) { if (Y.indexOf(+m[2]) < 0) Y.push(+m[2]); re.lastIndex = m.index + m[0].length - 1; }
        if (Y.length > 1 && son != null && Y.length === 2) Y = [son];
        else if (Y.length > 1) {
          Y = [];
          re = /mezuniyet(?: yili| tarihi)?\s*[:\-]?\s*(?:[a-z.]+\s+){0,2}?((?:19|20)\d\d)(?![0-9])|((?:19|20)\d\d)(?:\s*yili(?:nda)?)?\s*(?:'?\s*(?:de|da|te|ta))?\s*mezun/g;
          while ((m = re.exec(f))) { var y = +(m[1] || m[2]); if (Y.indexOf(y) < 0) Y.push(y); }
        }
        Y.forEach(function (y) { if (y >= 1950 && y <= buYil) acik.push({ y: y, n: n }); });
      });
      function tekYil(L) { var D = []; L.forEach(function (a) { if (D.indexOf(a.y) < 0) D.push(a.y); }); return D.length === 1 ? L[0] : null; }
      if (enUst) {
        var ayni = acik.filter(function (a) { return a.n === enUst.n; });
        if (ayni.length) { mezun = tekYil(ayni); return; }
        var k1 = komsu(enUst.n, 1), k0 = komsu(enUst.n, -1);
        var yakin = acik.filter(function (a) { return a.n === k1 || a.n === k0; });
        if (yakin.length) { mezun = tekYil(yakin); return; }
      }
      if (acik.length) { mezun = tekYil(acik); if (mezun || !enUst) return; }   // birden çok mezuniyet yılı ve düzey satırına bağlanamıyor: belli değil
      if (!enUst) return;
      [enUst.n, komsu(enUst.n, 1), komsu(enUst.n, -1)].some(function (k) {
        if (k < 0) return false;
        var s = araliksonu(F[k]);
        if (s != null && s >= 1950 && s <= buYil) { mezun = { y: s, n: k }; return true; }
        return false;
      });
    })();
    if (mezun) oner('mezunYili', 'Mezuniyet yılı', mezun.y, String(mezun.y), mezun.n); else okunamayan.push('Mezuniyet yılı');

    /* 3) bölüm */
    (function () {
      var aday = [];   // {ad, n, d}
      function temizle(s) {
        s = s.replace(/\s+/g, ' ').replace(/^[\s,;:.\-–—|•·(\/]+|[\s,;:.\-–—|•·)\/]+$/g, '');
        return s.length >= 3 && s.length <= 60 && !/\d/.test(s) ? s : '';
      }
      function ekleAday(ad, n) {
        ad = temizle(ad);
        if (!ad || /^(lisans|on ?lisans|yuksek ?lisans|mezun|egitim|ogrenim|bolum|program)$/.test(kat(ad)) || /universite|fakulte|yuksek ?okul|lisesi|mezun/.test(kat(ad))) return;
        if (aday.some(function (a) { return kat(a.ad) === kat(ad); })) return;
        var d = duzeyBul(F[n]); if (!d.length) [komsu(n, -1), komsu(n, 1)].forEach(function (k) { if (k >= 0 && !d.length) d = duzeyBul(F[k]); });
        aday.push({ ad: ad, n: n, d: d });
      }
      function oncesi(n, konum) {   // anahtar sözcükten önceki ad: son ayırıcıdan / kurum sözcüğünden sonrası
        var f = F[n].slice(0, konum), kes = 0, m;
        OZ_KURUM.lastIndex = 0;
        while ((m = OZ_KURUM.exec(f))) kes = Math.max(kes, m.index + m[0].length);
        var ay = /.*[,;:|•·()\/]/.exec(f); if (ay) kes = Math.max(kes, ay[0].length);
        ay = /.* - /.exec(f); if (ay) kes = Math.max(kes, ay[0].length);
        var ly = /.*(?:^|[^a-z])(?:on ?lisans|yuksek ?lisans|lisans)(?:[^a-z]|$)/.exec(f); if (ly) kes = Math.max(kes, ly[0].length);
        return S[n].slice(kes, konum);
      }
      (ek.bolumler || []).forEach(function (ad) {
        var k = kat(String(ad)); if (k.length < 4) return;
        F.forEach(function (f, n) { if (gecerliSatir(n) && f.indexOf(k) >= 0) ekleAday(String(ad), n); });
      });
      F.forEach(function (f, n) {
        if (!gecerliSatir(n) || OZ_YOK.test(f)) return;
        var m = /(?:^|[^a-z])(?:bolum|bolumu|program|programi|brans|bransi)\s*:\s*/.exec(f);
        if (m) { ekleAday(S[n].slice(m.index + m[0].length).split(/[,;|•·(]| - |\d/)[0], n); return; }
        m = /\s(bolumu|bolumunden|programi|programindan|anabilim dali)(?=[^a-z]|$)/.exec(f);
        if (m) { ekleAday(oncesi(n, m.index), n); return; }
        m = /(muhendisligi|ogretmenligi)(?=[^a-z]|$)/.exec(f);
        if (m && oncesi(n, m.index).trim()) ekleAday(oncesi(n, m.index) + S[n].slice(m.index, m.index + m[1].length), n);
      });
      var sec = enUst ? aday.filter(function (a) { return a.d.indexOf(enUst.d) >= 0; }) : [];
      if (sec.length !== 1 && aday.length === 1) sec = aday;
      if (sec.length === 1) oner('bolum', 'Bölüm', sec[0].ad, sec[0].ad, sec[0].n);
      else if (aday.length > 1) aday.slice(0, 3).forEach(function (a) { oner('bolum', 'Bölüm (hangisi?)', a.ad, a.ad, a.n); });
      else okunamayan.push('Bölüm');
    })();

    /* 4) sürücü belgesi */
    (function () {
      var bulunan = [], kanit = -1, yokSatir = -1, baslikAlti = false;
      F.forEach(function (f, n) {
        /* "EHLİYET" başlığının altındaki satır ("B sınıfı (2016)") başlıkla birlikte okunur */
        if (f.length <= 34 && (OZ_EGITIM_BASLIK.test(f) || OZ_DIGER_BASLIK.test(f))) { baslikAlti = /^(ehliyet|surucu belgesi)[\s:.-]*$/.test(f); return; }
        if (baslikAlti && !/ehliyet|surucu belge/.test(f)) f = 'ehliyet: ' + f;
        if (!/ehliyet|surucu belge/.test(f)) return;
        if (/kursu|alacagim|almak|basvur|sinavina|hedef/.test(f)) return;
        var m = OZ_EH_SONRA.exec(f) || OZ_EH_ONCE.exec(f);
        if (OZ_YOK.test(f)) { if (!m) yokSatir = n; return; }   // hem "yok" hem sınıf geçiyorsa belirsiz: öneri yok
        if (!m) return;
        m[1].split(/\s*(?:,|\/|&|\+|\bve\b)\s*/).forEach(function (t) { t = t.toUpperCase(); if (EHLIYET.indexOf(t) >= 0 && bulunan.indexOf(t) < 0) bulunan.push(t); });
        if (kanit < 0) kanit = n;
      });
      if (bulunan.length) oner('ehliyet', 'Sürücü belgesi', bulunan, bulunan.join(', ') + ' sınıfı', kanit);
      else if (yokSatir >= 0) oner('ehliyetYok', 'Sürücü belgesi', true, 'Yok', yokSatir);
      else okunamayan.push('Sürücü belgesi');
    })();

    /* 5) belgeler */
    (function () {
      var var_ = {};
      F.forEach(function (f, n) {
        if (OZ_YOK.test(f) || /hedef|almak istiyorum|alacagim|basvur|hazirlan/.test(f)) return;
        OZ_SERT.forEach(function (x) { if (!var_[x[1]] && x[0].test(f) && (!x[2] || x[2].test(f))) { var_[x[1]] = true; oner('sertifika', 'Belge', x[1], x[1], n); } });
        if (/meb onayli/.test(f) && !/bilgisayar isletmen/.test(f) && !var_.meb) { var_.meb = true; oner('sertifika', 'Belge', 'MEB onaylı sertifika/belge', 'MEB onaylı sertifika/belge', n); }
      });
      if (!Object.keys(var_).length) okunamayan.push('Belgeler');
    })();

    /* 6) KPSS puan türü ve puanı (tarihler ve yıllar önce silinir; hedef/tahmin satırı sayılmaz) */
    (function () {
      var bulundu = {}, turYok = false;
      F.forEach(function (f, n) {
        if (f.indexOf('kpss') < 0 || /hedef|tahmin|bekle|istiyorum|hazirlan/.test(f) || OZ_YOK.test(f)) return;
        function sil(m) { return new Array(m.length + 1).join(' '); }
        var g = f.replace(/\d{1,2}[.\/]\d{1,2}[.\/]\d{2,4}/g, sil).replace(new RegExp('\\d{1,2}\\s+' + OZ_AY + '(?:\\s+\\d{4})?', 'g'), sil)
          .replace(new RegExp(OZ_AY + '\\s+\\d{4}', 'g'), sil).replace(/(?:19|20)\d\d(?:\s*\/\s*[12])?/g, sil);
        var turler = [], puanlar = [], m, re = /(?:^|[^a-z0-9]|kpss)p\s?-?\s?(\d{1,3})(?![0-9])/g;
        while ((m = re.exec(g))) { if (+m[1] >= 1 && +m[1] <= 130) turler.push({ t: 'P' + (+m[1]), bas: m.index, son: m.index + m[0].length }); }
        re = /(^|[^0-9.,p])(\d{2,3}(?:[.,]\d{1,5})?)(?![0-9]|[.,]\d)/g;
        while ((m = re.exec(g))) {
          var bas = m.index + m[1].length, v = +m[2].replace(',', '.');
          if (v >= 30 && v <= 100 && !turler.some(function (t) { return bas >= t.bas && bas < t.son; })) puanlar.push({ v: v, bas: bas, yaz: m[2] });
        }
        if (!turler.length) { if (puanlar.length) turYok = true; return; }
        turler.forEach(function (t, i) {
          var sinir = turler[i + 1] ? turler[i + 1].bas : g.length;
          var sag = puanlar.filter(function (p) { return p.bas >= t.son && p.bas < sinir && p.bas - t.son <= 30 && !p.alindi; })[0];
          var sol = sag ? null : puanlar.filter(function (p) { return p.bas < t.bas && t.bas - p.bas <= 16 && !p.alindi && (i === 0 || p.bas > turler[i - 1].son); }).pop();
          var p = sag || sol;
          if (!p || bulundu[t.t]) return;
          p.alindi = true; bulundu[t.t] = true;
          oner('puan', 'KPSS ' + t.t + ' puanı', { tur: t.t, puan: Math.round(p.v * 100000) / 100000 }, t.t + ' · ' + String(p.v).replace('.', ','), n);
        });
      });
      if (!Object.keys(bulundu).length) okunamayan.push(turYok ? 'KPSS puanı (puan türü yazmıyor: P3, P93, P94…)' : 'KPSS puanı');
    })();

    return { oneriler: O, okunamayan: okunamayan };
  }

  /* Özgeçmiş penceresi: dosya (PDF, Word, metin) seçilir/sürüklenir ya da metin yapıştırılır → öneriler tek tek kutucukla
     onaylanır → forma yazılır. Dosya CM.belgeOku ile bu cihazda okunur; dosya da metin de yalnız bu pencerenin içinde durur,
     pencere kapanınca gider. */
  function ozgecmisAc(uygula) {
    var BO = CM.belgeOku;
    var metin = ui.metinAlani({ satir: 7, en: 20000, yer: 'Dosyan yoksa özgeçmiş metnini buraya yapıştır' });
    metin.setAttribute('autocomplete', 'off'); metin.setAttribute('spellcheck', 'false');
    var sonuc = el('div', { class: 'yigin', 'aria-live': 'polite' }), hata = el('p', { class: 'uyari-satir', role: 'alert', hidden: true });
    var secimler = [];   // {o, kutu}
    var sira = 0, kapandi = false;   // sira: yalnız son seçilen dosyanın sonucu işlenir
    var dosyaMetni = null;           // kutudaki metin dosyadan geldiyse o metin (yeni dosya/kaldır bunu siler; elle yazılan silinmez)
    function hataYaz(m) { hata.textContent = m; hata.hidden = false; try { hata.scrollIntoView({ block: 'nearest' }); } catch (e) { /* yok say */ } }

    /* adımlar: 1 dosya/metin · 2 öneriler · 3 forma yaz */
    var ADIM = ['Dosyanı seç ya da metni yapıştır', 'Önerileri gör', 'Seçtiklerini forma yaz'];
    var adimOge = ADIM.map(function (a, i) { return el('li', el('span', { class: 'il-oz-no', 'aria-hidden': 'true' }, String(i + 1)), el('span', a)); });
    function adimYaz(n) {
      adimOge.forEach(function (li, i) {
        li.classList.toggle('il-oz-simdi', i === n - 1); li.classList.toggle('il-oz-bitti', i < n - 1);
        if (i === n - 1) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      });
    }

    function cikar(dosyadan) {
      var m = metin.value;
      ui.bosalt(sonuc); secimler = []; hata.hidden = true; adimYaz(1);
      if (m.replace(/\s+/g, '').length < 20) {
        hataYaz(dosyadan === true ? 'Dosyada yeterli metin yok. Metni kutuya elle yapıştırabilirsin.' : 'Önce dosyanı seç ya da özgeçmiş metnini yapıştır.');
        if (dosyadan !== true) metin.focus();
        return;
      }
      var bolumler = [];
      if (veri) veri.ilanlar.forEach(function (i) { (Array.isArray(i.bolumler) ? i.bolumler : []).forEach(function (x) { if (typeof x === 'string' && bolumler.indexOf(x) < 0) bolumler.push(x); }); });
      var r = ozgecmisCoz(m, { bolumler: bolumler });
      if (!r.oneriler.length) {
        sonuc.appendChild(ui.kutu('dikkat', 'Öneri çıkaramadım', 'Metinde öğrenim, ehliyet, belge ya da KPSS puanı net yazmıyor. Alanları elle doldurabilirsin.'));
        try { sonuc.scrollIntoView({ block: 'start' }); } catch (e) { /* yok say */ }
        return;
      }
      adimYaz(2);
      sonuc.appendChild(el('p', el('b', r.oneriler.length + ' öneri buldum.'), ' Doğru olanları işaretle; işaretlemediğin yazılmaz.'));
      var ul = el('ul', { class: 'il-oz-liste' });
      r.oneriler.forEach(function (o) {
        var id = ui.kimlik('oz'), kutu = el('input', { type: 'checkbox', id: id, class: 'il-oz-kutu' });
        kutu.addEventListener('change', function () { hata.hidden = true; adimYaz(secimler.some(function (s) { return s.kutu.checked; }) ? 3 : 2); });
        secimler.push({ o: o, kutu: kutu });
        ul.appendChild(el('li', el('label', { class: 'il-oz-oge', for: id }, kutu,
          el('span', { class: 'il-oz-govde' }, el('span', { class: 'il-oz-ad' }, o.ad), el('b', o.yaz), o.kanit ? el('small', 'Dayanak: “' + o.kanit + '”') : null))));
      });
      sonuc.appendChild(ul);
      if (r.okunamayan.length) sonuc.appendChild(el('p', { class: 'ikincil' }, 'Okuyamadıklarım boş kalır: ' + r.okunamayan.join(', ') + '.'));
      /* öneriler metin kutusunun altında kalır: görünür yere kaydır */
      try { sonuc.scrollIntoView({ block: 'start' }); } catch (e) { /* yok say */ }
    }

    /* dosya alanı: seç ya da sürükle-bırak → cihazda oku → metin kutusuna yaz → önerileri çıkar */
    var girdi = el('input', { type: 'file', class: 'gizli', tabindex: '-1', 'aria-hidden': 'true',
      accept: (BO && BO.KABUL) || '.pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain' });
    var secDugme = ui.dugme('Dosya seç', { tur: 'ikinci', simge: 'yukle', tikla: function () { girdi.value = ''; girdi.click(); } });
    secDugme.setAttribute('data-ilk-odak', '');
    var durum = el('div', { class: 'il-oz-durum', role: 'status' });
    var birak = el('div', { class: 'il-oz-birak' }, ui.simge('belge', { boyut: 28 }),
      el('div', { class: 'il-oz-birak-govde' },
        el('b', 'Özgeçmiş dosyanı seç', el('span', { class: 'il-oz-surukle-not' }, ' ya da buraya sürükle')),
        el('small', 'PDF, Word (.docx) ya da metin (.txt) · en çok 10 MB')),
      secDugme, girdi);
    var TUR_AD = { pdf: 'PDF', docx: 'Word', txt: 'Metin' };
    function durumYaz(ne, ad, r) {
      ui.bosalt(durum); secDugme.disabled = ne === 'okunuyor';
      ad = String(ad || 'Dosya'); if (ad.length > 80) ad = ad.slice(0, 60) + '…' + ad.slice(-16);
      if (ne === 'okunuyor') durum.appendChild(el('div', { class: 'il-oz-okunuyor' }, el('span', { class: 'il-oz-don', 'aria-hidden': 'true' }), el('span', 'Okunuyor… ', el('span', { class: 'il-oz-okunan-ad' }, ad))));
      else if (ne === 'okundu') durum.appendChild(el('div', { class: 'il-oz-dosya' }, ui.simge('tik', { boyut: 22 }),
        el('div', { class: 'il-oz-dosya-govde' }, el('b', ad),
          el('small', (TUR_AD[r.tur] || 'Dosya') + (r.sayfa ? ' · ' + r.sayfa + '\u00a0sayfa' : '') + ' · okundu, metin aşağıda' + (r.uyari ? ' · ' + r.uyari : ''))),
        ui.dugme('Kaldır', { tur: 'sade', etiket: ad + ' dosyasını kaldır', tikla: kaldir })));
    }
    function kaldir() {
      sira++; metin.value = ''; dosyaMetni = null; girdi.value = ''; ui.bosalt(sonuc); secimler = []; hata.hidden = true;
      durumYaz('bos'); adimYaz(1);
      try { secDugme.focus(); } catch (e) { /* yok say */ }
    }
    function dosyaOku(d) {
      if (!d || kapandi) return;
      var benim = ++sira;
      ui.bosalt(sonuc); secimler = []; hata.hidden = true; adimYaz(1);
      if (dosyaMetni !== null && metin.value === dosyaMetni) metin.value = '';   // önceki dosyanın metni kalmasın
      dosyaMetni = null;
      if (!BO) { durumYaz('bos'); hataYaz('Bu tarayıcıda dosya okunamıyor. Dosyanı açıp metni kopyala, kutuya yapıştır.'); return; }
      durumYaz('okunuyor', d.name);
      BO.metin(d).then(function (r) {
        if (benim !== sira || kapandi) return;
        metin.value = r.metin.slice(0, 20000); dosyaMetni = metin.value;
        durumYaz('okundu', d.name, r);
        cikar(true);
      }, function (e) {
        if (benim !== sira || kapandi) return;
        durumYaz('bos'); hataYaz((e && e.kod && e.message) || 'Dosya okunamadı. Metni kopyalayıp kutuya yapıştır.');
      });
    }
    girdi.addEventListener('change', function () { dosyaOku(girdi.files && girdi.files[0]); });
    adimYaz(1);

    var p = ui.pencere({
      baslik: 'Özgeçmişinden doldur', genis: true,
      icerik: [
        el('ol', { class: 'il-oz-adim', 'aria-label': 'Adımlar' }, adimOge),
        ui.kutu('iyi', 'Dosyan ve metnin cihazından çıkmaz', 'Hiçbir yere gönderilmez, saklanmaz; pencere kapanınca silinir.'),
        birak, durum,
        ui.alan('Özgeçmiş metni', metin, { ipucu: 'Dosyadan okunan metin buraya gelir; düzeltebilir ya da metni doğrudan yapıştırabilirsin.' }),
        el('div', { class: 'dugmeler' }, ui.dugme('Önerileri çıkar', { tur: 'ana', simge: 'lamba', tikla: cikar })),
        hata, sonuc],
      eylemler: [
        { ad: 'Vazgeç' },
        { ad: 'Seçtiklerimi forma yaz', tur: 'ana', tikla: function () {
          var L = secimler.filter(function (s) { return s.kutu.checked; }).map(function (s) { return s.o; });
          if (!L.length) { hataYaz(secimler.length ? 'En az bir öneriyi işaretle ya da Vazgeç’e bas.' : 'Önce dosyanı seç ya da metni yapıştırıp “Önerileri çıkar”a bas.'); return false; }
          metin.value = '';
          uygula(L);
        } }]
    });
    /* sürükle-bırak: pencerenin (ve perdesinin) neresine bırakılırsa bırakılsın dosya okunur; tarayıcı dosyayı açmaz */
    var dlg = p.dialog, ustunde = 0;
    function dosyaMi(ev) { var t = ev.dataTransfer && ev.dataTransfer.types; return !!t && Array.prototype.indexOf.call(t, 'Files') >= 0; }
    function vurgu(acik) { birak.classList.toggle('il-oz-ustunde', acik); }
    dlg.addEventListener('dragenter', function (ev) { if (!dosyaMi(ev)) return; ev.preventDefault(); ustunde++; vurgu(true); });
    dlg.addEventListener('dragover', function (ev) { if (!dosyaMi(ev)) return; ev.preventDefault(); try { ev.dataTransfer.dropEffect = 'copy'; } catch (e) { /* yok say */ } });
    dlg.addEventListener('dragleave', function (ev) { if (!dosyaMi(ev)) return; ustunde = Math.max(0, ustunde - 1); if (!ustunde) vurgu(false); });
    dlg.addEventListener('drop', function (ev) {
      if (!dosyaMi(ev)) return;
      ev.preventDefault(); ustunde = 0; vurgu(false);
      if (secDugme.disabled) return;
      dosyaOku(ev.dataTransfer.files && ev.dataTransfer.files[0]);
    });
    p.bitti.then(function () { kapandi = true; sira++; metin.value = ''; girdi.value = ''; });
  }

  /* ---------- profil ekranı ---------- */
  function puanOku(metin) {
    var s = String(metin || '').trim().replace(',', '.');
    if (!s) return null;
    var v = +s;
    return isFinite(v) && v > 0 && v <= 100 ? Math.round(v * 100000) / 100000 : NaN;
  }
  function profilCiz(kap, ozgecmisle) {
    var p = profilAl(), bugunYil = new Date().getFullYear();
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    var ogrenim = ui.cipSecim({ etiket: 'Öğrenim düzeyi', bosOlabilir: true, secili: p.ogrenim, secenekler: [{ deger: 'ortaogretim', ad: 'Ortaöğretim (lise)' }, { deger: 'onlisans', ad: 'Ön lisans' }, { deger: 'lisans', ad: 'Lisans' }] });
    var bolum = ui.girdi({ en: 80, deger: p.bolum, yer: 'Büro yönetimi, işletme…' });
    var mezun = ui.girdi({ tur: 'number', inputmode: 'numeric', min: 1950, max: bugunYil, deger: p.mezunYili || '', yer: 'ör. 2019' });

    /* puanlar */
    var puanGirdi = {};
    function puanAlani(tur, ad) {
      var g = ui.girdi({ tur: 'text', inputmode: 'decimal', en: 9, deger: p.puanlar[tur] != null ? sayiYaz(p.puanlar[tur]) : '', yer: 'yok', autocomplete: 'off' });
      puanGirdi[tur] = g;
      return ui.alan(tur + (ad ? ' · ' + ad : ''), g);
    }
    var ekPuanKap = el('div', { class: 'form-izgara' });
    var ekTurler = Object.keys(p.puanlar).filter(function (k) { return k !== 'P3' && k !== 'P93' && k !== 'P94'; });
    function ekPuanEkle(tur) {
      if (puanGirdi[tur]) { puanGirdi[tur].focus(); return; }
      var alan = puanAlani(tur, 'A grubu');
      alan.appendChild(el('button', { type: 'button', class: 'dugme sade kucuk', onclick: function () { delete puanGirdi[tur]; alan.parentNode.removeChild(alan); } }, 'Bu puan türünü kaldır'));
      ekPuanKap.appendChild(alan);
    }
    var bAlan = el('div', { class: 'form-izgara' }, B_PUAN.map(function (b) { return puanAlani(b[0], b[1]); }));
    ekTurler.forEach(ekPuanEkle);
    var yeniTur = ui.girdi({ tur: 'text', inputmode: 'numeric', en: 3, yer: '48', 'aria-label': 'Puan türü numarası' });
    var yeniTurSatir = el('div', { class: 'il-ekle-satir' }, el('span', { class: 'il-on-ek', 'aria-hidden': 'true' }, 'P'), yeniTur, ui.dugme('Puan türü ekle', { simge: 'arti', sinif: 'kucuk', tikla: function () {
      var n = Math.round(+yeniTur.value);
      if (!isFinite(n) || n < 1 || n > 130) { hata.textContent = 'Puan türü numarası 1 ile 130 arasında olmalı (ör. P48 için 48).'; yeniTur.focus(); return; }
      hata.textContent = ''; ekPuanEkle('P' + n); yeniTur.value = ''; if (puanGirdi['P' + n]) puanGirdi['P' + n].focus();
    } }));
    var puanYok = ui.anahtar({ acik: p.puanYok, etiket: 'KPSS puanım yok' });

    /* iller */
    var iller = p.iller.slice(), ilKap = el('div', { class: 'cipler' });
    var ilSec = ui.secim({ secenekler: ILLER.map(function (x) { return [x, x]; }), bosAd: 'İl ekle…', degisti: function (v) { if (v && iller.indexOf(v) < 0) { iller.push(v); ilCiz(); } ilSec.value = ''; } });
    function ilCiz() {
      ui.bosalt(ilKap);
      if (!iller.length) ilKap.appendChild(el('span', { class: 'ikincil' }, 'Fark etmez: bütün iller gösterilir.'));
      iller.forEach(function (x) { ilKap.appendChild(el('button', { type: 'button', class: 'cip', 'aria-label': x + ' ilini çıkar', onclick: function () { iller.splice(iller.indexOf(x), 1); ilCiz(); ilSec.focus(); } }, x, ui.simge('carpi', { boyut: 16 }))); });
    }
    ilCiz();

    var dogum = ui.girdi({ tur: 'number', inputmode: 'numeric', min: 1930, max: bugunYil - 10, deger: p.dogumYili || '', yer: 'ör. 1998' });
    var ehliyet = ui.cipSecim({ etiket: 'Sürücü belgesi sınıfları', coklu: true, secili: p.ehliyet, secenekler: EHLIYET.map(function (x) { return { deger: x, ad: x }; }) });
    var ehliyetYok = ui.anahtar({ acik: p.ehliyetYok, etiket: 'Sürücü belgem yok' });

    /* sertifikalar */
    var sert = p.sertifika.slice(), sertKap = el('div', { class: 'cipler' }), oneriKap = el('div', { class: 'cipler', role: 'group', 'aria-label': 'Yaygın belgeler' });
    var sertGirdi = ui.girdi({ en: 60, yer: 'Belge adı', 'aria-label': 'Belge ya da sertifika adı' });
    function sertEkle(ad) { ad = String(ad || '').trim(); if (!ad || sert.some(function (x) { return tr(x) === tr(ad); }) || sert.length >= 30) return; sert.push(ad); sertCiz(); }
    function sertCiz() {
      ui.bosalt(sertKap); ui.bosalt(oneriKap);
      if (!sert.length) sertKap.appendChild(el('span', { class: 'ikincil' }, 'Henüz belge eklemedin.'));
      sert.forEach(function (x) { sertKap.appendChild(el('button', { type: 'button', class: 'cip', 'aria-pressed': 'true', 'aria-label': x + ' belgesini çıkar', onclick: function () { sert.splice(sert.indexOf(x), 1); sertCiz(); } }, x, ui.simge('carpi', { boyut: 16 }))); });
      SERTIFIKA_ONERI.filter(function (o) { return !sert.some(function (x) { return tr(x) === tr(o); }); }).forEach(function (o) {
        oneriKap.appendChild(el('button', { type: 'button', class: 'cip', onclick: function () { sertEkle(o); } }, ui.simge('arti', { boyut: 16 }), o));
      });
    }
    sertCiz();
    sertGirdi.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); sertEkle(sertGirdi.value); sertGirdi.value = ''; } });
    var sertSatir = el('div', { class: 'il-ekle-satir' }, sertGirdi, ui.dugme('Ekle', { simge: 'arti', sinif: 'kucuk', tikla: function () { sertEkle(sertGirdi.value); sertGirdi.value = ''; sertGirdi.focus(); } }));

    var ozel = {};
    function ozelSatir(o) { ozel[o[0]] = ui.anahtar({ acik: p.ozel[o[0]], etiket: o[2] }); return el('div', { class: 'ayar-satir' }, el('div', o[2]), ozel[o[0]]); }
    function anahtarKoy(a, acik) { a.setAttribute('aria-checked', acik ? 'true' : 'false'); }

    /* Özgeçmişten onaylanan öneriler forma yazılır; kayıt yine "Kaydet" ile olur. */
    function onerileriUygula(L) {
      var n = 0, bolumYazildi = false;
      L.forEach(function (o) {
        if (o.alan === 'ogrenim') { ogrenim.koy(o.deger); n++; }
        else if (o.alan === 'bolum') { if (!bolumYazildi) { bolum.value = String(o.deger).slice(0, 80); bolumYazildi = true; n++; } }
        else if (o.alan === 'mezunYili') { mezun.value = o.deger; n++; }
        else if (o.alan === 'ehliyet') { var e = ehliyet.al(); o.deger.forEach(function (x) { if (e.indexOf(x) < 0) e.push(x); }); ehliyet.koy(e); anahtarKoy(ehliyetYok, false); n++; }
        else if (o.alan === 'ehliyetYok') { if (!ehliyet.al().length) { anahtarKoy(ehliyetYok, true); n++; } }
        else if (o.alan === 'sertifika') { sertEkle(o.deger); n++; }
        else if (o.alan === 'puan') {
          if (!puanGirdi[o.deger.tur]) ekPuanEkle(o.deger.tur);
          if (puanGirdi[o.deger.tur]) { puanGirdi[o.deger.tur].value = sayiYaz(o.deger.puan); anahtarKoy(puanYok, false); n++; }
        }
      });
      ui.bildir(n + ' alan forma yazıldı. Kontrol et, sonra “Kaydet”e bas.');
    }

    function topla() {
      var puanlar = {}, bozuk = null;
      Object.keys(puanGirdi).forEach(function (t) { var v = puanOku(puanGirdi[t].value); if (v == null) return; if (isNaN(v)) { if (!bozuk) bozuk = t; return; } puanlar[t] = v; });
      if (bozuk) { hata.textContent = bozuk + ' puanı 0 ile 100 arasında bir sayı olmalı (ör. 68,4).'; puanGirdi[bozuk].focus(); return null; }
      var d = dogum.value.trim() ? Math.round(+dogum.value) : null;
      if (d != null && (!isFinite(d) || d < 1930 || d > bugunYil - 10)) { hata.textContent = 'Doğum yılı 1930 ile ' + (bugunYil - 10) + ' arasında olmalı.'; dogum.focus(); return null; }
      var mz = mezun.value.trim() ? Math.round(+mezun.value) : null;
      if (mz != null && (!isFinite(mz) || mz < 1950 || mz > bugunYil)) { hata.textContent = 'Mezuniyet yılı 1950 ile ' + bugunYil + ' arasında olmalı.'; mezun.focus(); return null; }
      var eh = ehliyet.al();
      return {
        ogrenim: ogrenim.al() || null, bolum: bolum.value.trim(), mezunYili: mz, puanlar: puanlar,
        puanYok: puanYok.getAttribute('aria-checked') === 'true' && !Object.keys(puanlar).length,
        iller: iller.slice(), dogumYili: d, ehliyet: eh, ehliyetYok: ehliyetYok.getAttribute('aria-checked') === 'true' && !eh.length,
        sertifika: sert.slice(),
        ozel: { engelli: ozel.engelli.getAttribute('aria-checked') === 'true', eskiHukumlu: ozel.eskiHukumlu.getAttribute('aria-checked') === 'true', sehitGazi: ozel.sehitGazi.getAttribute('aria-checked') === 'true' }
      };
    }
    function kaydet() {
      var y = topla(); if (!y) return;
      var eskiKadro = (V.al('ilanProfil', null) || {}).kadro;   // Merkezî atama taslağı profil kaydıyla silinmez
      if (eskiKadro) y.kadro = eskiKadro;
      V.koy('ilanProfil', y).then(function () { suz.il = null; suz.sinif = ''; ui.bildir('Profilin kaydedildi; ilanlar sana göre ayrıldı.'); CM.ekran.git('ilan'); });
    }
    function temizle() {
      ui.onayla({ baslik: 'Profil temizlensin mi?', metin: 'İlan profilindeki bütün bilgiler silinir; ilanlar süzgeçsiz listelenir.', evet: 'Temizle', hayir: 'Vazgeç', tehlike: true }).then(function (evet) {
        if (!evet) return;
        var eski = V.al('ilanProfil', null), kalan; eski = eski ? JSON.parse(JSON.stringify(eski)) : undefined; kalan = eski && eski.kadro ? { kadro: eski.kadro } : undefined;
        V.koy('ilanProfil', kalan && JSON.parse(JSON.stringify(kalan))).then(function () {
          suz.il = null; suz.sinif = ''; CM.ekran.git('ilan');
          ui.bildir('Profil temizlendi.', { geriAl: function () { V.farkiKoy('ilanProfil', kalan, eski).then(function () { CM.ekran.yenile(); }); } });
        });
      });
    }

    kap.appendChild(el('section', { class: 'kart vurgu' },
      ui.baslik('belge', 'Özgeçmişinden doldur'),
      el('p', 'Özgeçmiş dosyanı seç (PDF, Word, metin) ya da metnini yapıştır; önerileri tek tek onayla.'),
      el('p', { class: 'gz-not' }, ui.simge('kilit', { boyut: 18 }), el('span', 'Dosya ve metin saklanmaz, hiçbir yere gönderilmez. Hiçbir alan kendiliğinden yazılmaz.')),
      el('div', { class: 'dugmeler' }, ui.dugme('Özgeçmişimden doldur', { tur: 'ana', simge: 'belge', tikla: function () { ozgecmisAc(onerileriUygula); } }))));
    kap.appendChild(ui.kutu('iyi', 'Hepsi isteğe bağlı', 'Ne kadarını yazarsan o kadarıyla karşılaştırırız.', { neden: 'Bu bilgiler hiçbir paylaşıma girmez: veli ve öğretmen özetinde yer almaz. Girmediğin alan “yok” sayılmaz, yalnız karşılaştırılmaz.', nedenAd: 'Bilgilerim nerede durur?' }));
    kap.appendChild(ui.sutunlu([
      el('section', { class: 'kart' }, ui.baslik('kitap', 'Öğrenim'),
        ui.alan('Öğrenim düzeyi', ogrenim, { ipucu: 'Başvuruda kullanacağın mezuniyet.' }),
        ui.alan('Mezun olduğun bölüm ya da alan', bolum, { ipucu: 'Bölüm şartı ilanlardan okunamıyor; eşleştirmede kullanılmaz, hatırlatma olarak görünür.' }),
        ui.alan('Mezuniyet yılın', mezun, { ipucu: 'İsteğe bağlı; eşleştirmede kullanılmaz.' })),
      el('section', { class: 'kart' }, ui.baslik('grafik', 'KPSS puanların'),
        el('p', { class: 'ikincil' }, 'Sonuç belgendeki puanı yaz (ör. 68,4).'),
        bAlan, ekPuanKap,
        ui.alan('A grubu puan türü ekle', yeniTurSatir, { ipucu: 'Uzman yardımcılığı gibi ilanlar için (P1–P130).' }),
        el('div', { class: 'ayar-satir' }, el('div', 'KPSS puanım yok', el('small', 'Açarsan KPSS isteyen ilanlar “şart eksik” olarak ayrılır.')), puanYok)),
      el('section', { class: 'kart' }, ui.baslik('yol', 'İl tercihi'),
        ui.alan('Çalışmak istediğin iller', el('div', { class: 'yigin sik' }, ilKap, ilSec), { ipucu: 'Görev yeri bilinmeyen ilanlar her zaman listede kalır.' })),
      el('section', { class: 'kart' }, ui.baslik('kimlik', 'Yaş ve sürücü belgesi'),
        ui.alan('Doğum yılın', dogum, { ipucu: 'Yalnız yaş sınırı olan ilanlar için.' }),
        ui.alan('Sürücü belgesi sınıfların', ehliyet),
        el('div', { class: 'ayar-satir' }, el('div', 'Sürücü belgem yok'), ehliyetYok)),
      el('section', { class: 'kart' }, ui.baslik('belge', 'Belgeler ve sertifikalar'),
        ui.alan('Sende olanlar', el('div', { class: 'yigin sik' }, sertKap, sertSatir)),
        ui.alan('Yaygın belgeler', oneriKap, { ipucu: 'Belgeyle eleme yapılmaz; ilanda geçen belgeler kartta yazılır.' })),
      el('section', { class: 'kart' }, ui.baslik('kalp', 'Özel durum ilanları'), OZEL.map(ozelSatir),
        el('p', { class: 'ikincil' }, 'Kapalıyken bu gruplara özel ilanlar “şart eksik” olarak ayrılır.'))]));
    kap.appendChild(el('div', { class: 'il-profil-alt' }, hata,
      el('div', { class: 'dugmeler' },
        ui.dugme('Kaydet ve ilanlara dön', { tur: 'ana', simge: 'tik', tikla: kaydet }),
        ui.dugme('Vazgeç', { tikla: function () { CM.ekran.git('ilan'); } }),
        V.al('ilanProfil', null) ? ui.dugme('Profili temizle', { tur: 'sade', tikla: temizle }) : null)));
    if (ozgecmisle) setTimeout(function () { if (CM.ekran.aktif() === 'ilan' && !ui.pencereAcik()) ozgecmisAc(onerileriUygula); }, 0);
  }

  function ciz(kap, param) {
    if (param === 'profil' || param === 'profil-ozgecmis') { CM.ekran.baslik('İlan profilim'); profilCiz(kap, param === 'profil-ozgecmis'); return; }
    kap.classList.add('il-ekran');
    if (!veri && !yukleme && Date.now() - sonDeneme > 20000) {
      sonDeneme = Date.now();
      yukle().then(function () { if (CM.ekran.aktif() === 'ilan' && String(CM.ekran.param() || '').indexOf('profil') !== 0) CM.ekran.yenile(); });
    }
    var temizle = listeCiz(kap);
    return function () { kap.classList.remove('il-ekran'); if (temizle) temizle(); };
  }

  /* Bugün ekranındaki "Yaklaşan tarih" kartı için: izlenen ilanlardan son başvurusu `gun` gün içinde olanlar.
     İlan verisi bellekte değilse ve izlenen ilan varsa arkadan yüklenir (aynı kaynaktan), gelince Bugün yeniden çizilir. */
  CM.ilanYaklasan = function (gun) {
    var is = isaretAl(), bugun = T.bugun(), C = [];
    if (!is.izlenen.length) return C;
    gun = gun == null ? 7 : gun;
    if (!veri) {
      if (!yukleme && Date.now() - sonDeneme > 20000) {
        sonDeneme = Date.now();
        yukle().then(function () { if (veri && CM.ekran.aktif() === 'bugun' && !ui.pencereAcik()) CM.ekran.yenile(); });
      }
      return C;
    }
    veri.ilanlar.forEach(function (i) {
      if (is.izlenen.indexOf(i.id) < 0 || i.tur === 'iptal ilanı') return;
      var n = T.gunFark(i.basvuru.bit, bugun);
      if (n < 0 || n > gun) return;
      C.push({ tur: 'ilan', ad: i.kurum, tarih: i.basvuru.bit, gun: n, kaynak: typeof i.kaynakAdres === 'string' && /^https:\/\//.test(i.kaynakAdres) ? i.kaynakAdres : KAYNAK,
        metin: 'İzlediğin ilan: ' + i.kurum + ' başvurusunun son günü ' + (n === 0 ? 'bugün.' : (n === 1 ? 'yarın' : n + '\u00a0gün sonra') + ' (' + T.trTarih(i.basvuru.bit) + ').') });
    });
    return C;
  };

  var kayit = { kod: 'ilan', ad: 'Kamu ilanları', kisaAd: 'İlanlar', simge: 'ilan', sira: 130, grup: 'daha', ciz: ciz, gizli: false };
  CM.ekran.kaydet(kayit);
  /* LGS programında (13–14 yaş) bu bölüm menüde gösterilmez; adresi yazan yine açabilir. */
  CM.olay.dinle('ekran', function () {
    var gizle = ((V.al('profil', null) || {}).program || '') === 'lgs';
    if (kayit.gizli !== gizle) { kayit.gizli = gizle; CM.ekran.kaydet(kayit); }
  });

  CM.ilan = { degerlendir: degerlendir, profil: profilAl, SINIF: SINIF, ehliyetKarsilar: ehliyetKarsilar, yukle: yukle, veri: function () { return veri; },
    suzgec: suzgec, yeniBul: yeniBul, kalanYaz: kalanYaz, ozgecmisCoz: ozgecmisCoz, bicim: ilanBicim, ILLER: ILLER, arkaYenile: arkaYenile };
})();
