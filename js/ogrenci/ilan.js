/* Kahyon Çalışma Masası · Kamu ilanları ekranı.
   Veri: veri/ilanlar.json (kamuilan.sbb.gov.tr'den betikle üretilir; alanlar İLAN düzeyindedir, pozisyon düzeyinde değil).
   Eşleştirme temkinlidir: "uygun" denmez; ilanın `belirsiz` listesindeki alanla eleme yapılmaz; şüphede "ilanı oku".
   Profil: ilanProfil = {ogrenim, bolum, puanlar:{P3,P93,P94,…}, puanYok, iller:[…], dogumYili, ehliyet:[…], ehliyetYok,
                         sertifika:[…], ozel:{engelli, eskiHukumlu, sehitGazi}}   (yalnız bu cihazda; hiçbir paylaşıma girmez)
   İşaretler: takvimIsaret = {gizli:[id], izlenen:[id], gorulen:{id:'ISO'|'ilk'}, …} */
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
    eksik: { ad: 'Şu şart eksik', rozet: 'sari' },
    bilgi: { ad: 'Bilgi eksik', rozet: 'mavi' },
    duzeltme: { ad: 'Düzeltme ilanı', rozet: 'sari' },
    iptal: { ad: 'İptal ilanı', rozet: 'sari' }
  };
  var SINIF_SIRA = ['aday', 'oku', 'kacti', 'turyok', 'eksik', 'bilgi', 'duzeltme', 'iptal'];

  function tr(s) { return String(s == null ? '' : s).toLocaleLowerCase('tr'); }
  function sayiYaz(n) { return ui.sayi(Math.round(n * 100) / 100); }
  function belirsizMi(ilan, alan) { return Array.isArray(ilan.belirsiz) && ilan.belirsiz.indexOf(alan) >= 0; }
  function liste(L) { return L.join(', '); }

  /* ---------- profil ---------- */
  function profilAl() {
    var p = V.al('ilanProfil', null) || {};
    var puanlar = {};
    Object.keys(p.puanlar || {}).forEach(function (k) { var v = +p.puanlar[k]; if (/^P\d{1,3}$/.test(k) && isFinite(v) && v > 0 && v <= 100) puanlar[k] = v; });
    var iller = Array.isArray(p.iller) ? p.iller : (typeof p.il === 'string' && p.il ? [p.il] : []);
    var yil = Math.round(+p.dogumYili);
    return {
      ogrenim: OGRENIM_AD[p.ogrenim] && p.ogrenim !== 'ilkogretim' ? p.ogrenim : null,
      bolum: typeof p.bolum === 'string' ? p.bolum.trim() : '',
      puanlar: puanlar, puanYok: !!p.puanYok && !Object.keys(puanlar).length,
      iller: iller.filter(function (x) { return ILLER.indexOf(x) >= 0; }),
      dogumYili: isFinite(yil) && yil >= 1930 && yil <= new Date().getFullYear() ? yil : null,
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
     → {sinif, gerekce:[{t:'kotu|oku|iyi|bilgi', m}], bitti, kalan}
     t: kotu = bilinen şartla çelişki · oku = kesin değil, ilandan bakılmalı · iyi = çelişki yok · bilgi = not */
  function degerlendir(ilan, p, bugun) {
    var G = [], kotu = { eksik: false, turyok: false, kacti: false }, oku = false;
    var bit = ilan.basvuru && ilan.basvuru.bit, kalan = bit ? T.gunFark(bit, bugun) : null;
    function ekle(t, m) { G.push({ t: t, m: m, p: /^P\d+ /.test(m) ? 0 : 1 }); if (t === 'oku') oku = true; }
    function son(sinif) {
      var sira = { kotu: 0, oku: 1, iyi: 2, bilgi: 3 };
      G.sort(function (a, b) { return sira[a.t] - sira[b.t] || (a.p || 0) - (b.p || 0); });   // aynı türde önce puan cümlesi
      return { sinif: sinif, gerekce: G, bitti: kalan != null && kalan < 0, kalan: kalan };
    }

    if (ilan.tur === 'düzeltme ilanı') { ekle('oku', 'Bu bir düzeltme ilanıdır; asıl ilandaki tarih ya da şartlar değişmiş olabilir. Asıl ilanı da kontrol et.'); return son('duzeltme'); }
    if (ilan.tur === 'iptal ilanı') { ekle('oku', 'Bu bir iptal ilanıdır; aynı kurumun asıl ilanı ya da bir bölümü iptal edilmiş olabilir. Asıl ilanı da kontrol et.'); return son('iptal'); }
    if (ilan.ayristirma === 'metin_yok') { ekle('bilgi', 'İlan metni okunamadı (taranmış belge). Şartlar burada değerlendirilemiyor; resmî ilanı aç.'); return son(profilDolu(p) ? 'bilgi' : null); }
    if (ilan.ayristirma !== 'metin') { ekle('bilgi', 'Bu tür ilanlar (' + ilan.tur + ') yalnız başlıkla listelenir. Şartlar burada değerlendirilmez; resmî ilanı aç.'); return son(profilDolu(p) ? 'bilgi' : null); }
    if (!profilDolu(p)) return son(null);

    /* özel grup */
    if (Array.isArray(ilan.ozelGrup) && ilan.ozelGrup.length) {
      var benim = OZEL.filter(function (o) { return p.ozel[o[0]]; }).map(function (o) { return o[1]; });
      if (ilan.ozelGrup.some(function (g) { return benim.indexOf(g) >= 0; })) ekle('iyi', 'Bu ilan ' + liste(ilan.ozelGrup) + ' adaylar içindir; profilinde bu durumu işaretledin.');
      else { kotu.eksik = true; ekle('kotu', 'Bu ilan yalnız ' + liste(ilan.ozelGrup) + ' adaylar içindir; profilinde bu durumu işaretlemedin.'); }
    }

    /* öğrenim */
    if (p.ogrenim) {
      if (!Array.isArray(ilan.ogrenim) || !ilan.ogrenim.length) ekle('oku', 'Öğrenim şartı bu ilanda okunamadı; ilandan bak.');
      else {
        var adlar = ilan.ogrenim.map(function (o) { return OGRENIM_AD[o] || o; }), var_ = ilan.ogrenim.indexOf(p.ogrenim) >= 0;
        var enYuksek = Math.max.apply(null, ilan.ogrenim.map(function (o) { return OGRENIM_SIRA[o] || 0; }));
        if (belirsizMi(ilan, 'ogrenim')) ekle(var_ ? 'bilgi' : 'oku', 'Öğrenim düzeyi bu ilanda kesin okunamadı (okunan: ' + liste(adlar) + '); ilandan bak.');
        else if (var_) ekle('iyi', 'Öğrenim: ilanda ' + liste(adlar) + ' düzeyi geçiyor; seninki (' + OGRENIM_AD[p.ogrenim] + ') bunların içinde.');
        else if (OGRENIM_SIRA[p.ogrenim] > enYuksek) ekle('oku', 'İlanda geçen öğrenim düzeyi: ' + liste(adlar) + '. Sen ' + OGRENIM_AD[p.ogrenim] + ' mezunusun; üst öğrenim mezununun başvurup başvuramayacağı ilana göre değişir, ilanı oku.');
        else { kotu.eksik = true; ekle('kotu', 'Öğrenim düzeyin (' + OGRENIM_AD[p.ogrenim] + ') bu ilanda geçmiyor; ilanda geçen: ' + liste(adlar) + '.'); }
      }
    }

    /* KPSS */
    var k = ilan.kpss || {}, sartlar = Array.isArray(k.sartlar) ? k.sartlar.filter(function (s) { return s && s.tur; }) : [];
    var benimTurler = Object.keys(p.puanlar), kpssBelirsiz = belirsizMi(ilan, 'kpss'), tabanBelirsiz = belirsizMi(ilan, 'kpss.enAz');
    function sartYaz(s) { return s.tur + (s.enAz != null ? ' en az ' + sayiYaz(s.enAz) : ''); }
    if (k.gerekli === false) ekle('bilgi', 'KPSS şartı yok: ilan metninde KPSS geçmiyor.');
    else if (k.gerekli == null || !sartlar.length) ekle('oku', 'KPSS şartı bu ilanda kesin okunamadı; puan gerekip gerekmediğine ilandan bak.');
    else if (!benimTurler.length) {
      var istenen = sartlar.slice(0, 6).map(sartYaz).join(' · ') + (sartlar.length > 6 ? ' …' : '');
      if (p.puanYok && !kpssBelirsiz) { kotu.eksik = true; ekle('kotu', 'Bu ilan KPSS puanı istiyor (' + istenen + '); profilinde KPSS puanın yok.'); }
      else ekle('oku', 'Bu ilan KPSS puanı istiyor (' + istenen + '). Puanını profiline girersen tabanla karşılaştırırız.');
    } else {
      var eslesen = sartlar.filter(function (s) { return p.puanlar[s.tur] != null; });
      if (!eslesen.length) {
        var gecen = sartlar.slice(0, 8).map(function (s) { return s.tur; }).join(', ') + (sartlar.length > 8 ? ' …' : '');
        /* A grubu puan türü listeleri tablo hücrelerinden eksik okunabiliyor: lisans türü puanı olan adayda eleme yapılmaz. */
        var kariyer = (ilan.tur === 'uzman yardımcısı / kariyer meslek' || sartlar.some(function (s) { return s.tur !== 'P3' && s.tur !== 'P93' && s.tur !== 'P94'; })) && benimTurler.some(function (t) { return t !== 'P93' && t !== 'P94'; });
        if (kpssBelirsiz || kariyer) ekle('oku', 'Puan türün (' + liste(benimTurler) + ') okunan listede yok (okunan: ' + gecen + '). Bu ilanda puan türü listesi eksik okunmuş olabilir; ilanı oku.');
        else { kotu.turyok = true; ekle('kotu', 'Bu ilan ' + gecen + ' puan türünü istiyor; senin puan türün: ' + liste(benimTurler) + '.'); }
      } else {
        var gecti = false, alti = [], tabansiz = false;
        eslesen.forEach(function (s) {
          var puan = p.puanlar[s.tur];
          if (s.enAz == null) { tabansiz = true; ekle('oku', s.tur + ' bu ilanda geçiyor ama taban puan okunamadı; senin puanın ' + sayiYaz(puan) + '. Tabanı ilandan gör.'); }
          else if (puan >= s.enAz) {
            gecti = true;
            ekle('iyi', s.tur + ' taban ' + sayiYaz(s.enAz) + ', senin puanın ' + sayiYaz(puan) + (puan === s.enAz ? ': tam taban puanındasın.' : ': tabanın üstünde.') + (tabanBelirsiz ? ' İlanda birden çok taban var, bu en düşüğü; bazı kadrolar daha yüksek puan isteyebilir.' : ''));
          } else alti.push(s);
        });
        if (!gecti && !tabansiz && alti.length) {
          if (tabanBelirsiz) alti.forEach(function (s) { ekle('oku', s.tur + ' için okunan en düşük taban ' + sayiYaz(s.enAz) + ', senin puanın ' + sayiYaz(p.puanlar[s.tur]) + '. İlanda birden çok taban var; ilanı oku.'); });
          else { kotu.kacti = true; alti.forEach(function (s) { ekle('kotu', s.tur + ' taban ' + sayiYaz(s.enAz) + ', senin puanın ' + sayiYaz(p.puanlar[s.tur]) + '.'); }); }
        } else alti.forEach(function (s) { ekle('bilgi', s.tur + ' taban ' + sayiYaz(s.enAz) + ', senin puanın ' + sayiYaz(p.puanlar[s.tur]) + ': bu puan türüyle taban tutmuyor.'); });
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
      if (belirsizMi(ilan, 'yas')) ekle(ustAsar || ustSinirda || altAsar ? 'oku' : 'bilgi', 'Yaş sınırı kesin okunamadı (okunan: ' + sinir + '); bu sınır yalnız bazı kadrolar için olabilir. ' + ben + '; ilandan bak.');
      else if (ustAsar || altAsar) { kotu.eksik = true; ekle('kotu', 'Yaş sınırı: ' + sinir + '. ' + ben + '; sınırın dışında görünüyor.'); }
      else if (ustSinirda || altSinirda) ekle('oku', 'Yaş sınırı: ' + sinir + '. ' + ben + '. İlanın hangi tarihi esas aldığı burada bilinmiyor; sınırdasın, ilanı oku.');
      else ekle('iyi', 'Yaş sınırı: ' + sinir + '. ' + ben + '; sınırın içinde.');
    } else if (y && (y.enCok != null || y.enAz != null)) {
      ekle('bilgi', 'Yaş sınırı' + (belirsizMi(ilan, 'yas') ? ' (kesin okunamadı)' : '') + ': ' + (y.enAz != null ? 'en az ' + y.enAz + ' ' : '') + (y.enCok != null ? 'en çok ' + y.enCok : '') + '. Doğum yılını profiline girersen karşılaştırırız.');
    }

    /* sürücü belgesi: alan ilan düzeyinde; çok kadrolu ilanda her kadro istemeyebilir */
    if (Array.isArray(ilan.ehliyet) && ilan.ehliyet.length) {
      var siniflar = ilan.ehliyet.join(', '), bildirdi = p.ehliyet.length || p.ehliyetYok;
      var birebir = ilan.ehliyet.some(function (s) { return p.ehliyet.indexOf(s) >= 0; });
      var denk = ilan.ehliyet.some(function (s) { return ehliyetKarsilar(s, p.ehliyet); });
      if (belirsizMi(ilan, 'ehliyet')) ekle(denk ? 'bilgi' : 'oku', 'Sürücü belgesi şartı kesin okunamadı (okunan: ' + siniflar + '); ilandan bak.');
      else if (!bildirdi) ekle('bilgi', 'İlanda sürücü belgesi geçiyor (' + siniflar + ' sınıfı). Ehliyet bilgini profiline girersen karşılaştırırız.');
      else if (birebir) ekle('iyi', 'Sürücü belgesi: ilanda ' + siniflar + ' sınıfı geçiyor; sende ' + ilan.ehliyet.filter(function (s) { return p.ehliyet.indexOf(s) >= 0; }).join(', ') + ' var.' + (ilan.ehliyet.length > 1 ? ' Hangi kadronun hangisini istediğini ilandan gör.' : ''));
      else if (denk) ekle('bilgi', 'Sürücü belgesi: ilanda ' + siniflar + ' sınıfı geçiyor. ÖSYM tercih kılavuzundaki denkliğe göre senin belgen (' + p.ehliyet.join(', ') + ') bunu karşılar; kurumun kabul ettiğini ilandan gör.');
      else if (ilan.kontenjan === 1 && !belirsizMi(ilan, 'kontenjan')) { kotu.eksik = true; ekle('kotu', 'İstenen sürücü belgesi (' + siniflar + ' sınıfı) sende yok.'); }
      else ekle('oku', 'İlandaki kadrolardan en az biri ' + siniflar + ' sınıfı sürücü belgesi istiyor; sende yok. Ehliyet istemeyen kadro olup olmadığını ilandan gör.');
    }

    /* belge / sertifika: yalnız bilgi (hangi kadro için olduğu bilinmez) */
    if (Array.isArray(ilan.sertifika) && ilan.sertifika.length) {
      ekle('bilgi', 'İlanda geçen belgeler: ' + liste(ilan.sertifika) + '. Hangi kadro için istendiği burada bilinmiyor' + (belirsizMi(ilan, 'sertifika') ? ' ve liste kesin değil' : '') + '; ilandan bak.');
    }
    /* il tercihi: şart değil, bilgi */
    if (p.iller.length && Array.isArray(ilan.iller) && ilan.iller.length && !ilan.iller.some(function (i) { return p.iller.indexOf(i) >= 0; })) {
      ekle('bilgi', 'Görev yeri (kurum adından): ' + liste(ilan.iller) + '; tercih ettiğin iller arasında değil.');
    }
    /* bölüm şartı veride yok: tek, net cümle + resmî ilan bağlantısı (kartta gerekçenin yanında çizilir) */
    G.push({ t: 'bilgi', p: 1, bolum: 1, m: 'Bu ilanın bölüm şartını ilan metninden kontrol et' + (p.bolum ? ': bölümünün (' + p.bolum + ') arandığı burada okunamıyor.' : '; bu şart burada okunamıyor.'),
      bag: typeof ilan.kaynakAdres === 'string' && /^https:\/\//.test(ilan.kaynakAdres) ? ilan.kaynakAdres : KAYNAK });

    var sinif = kotu.eksik ? 'eksik' : kotu.turyok ? 'turyok' : kotu.kacti ? 'kacti' : oku ? 'oku' : 'aday';
    if (sinif === 'aday') G.push({ t: 'iyi', p: -1, m: 'Bilinen şartlarla çelişki yok. Bu kesin uygunluk demek değil; kesin şartlar için resmî ilanı oku.' });
    return son(sinif);
  }

  /* ---------- veri ---------- */
  var veri = null, yukleme = null, yuklemeHata = false, sonDeneme = 0, kayitliKopya = false, wifiBekliyor = false;
  function ilanBicim(j) {
    if (!j || !Array.isArray(j.ilanlar)) throw new Error('ilan biçimi');
    j.ilanlar = j.ilanlar.filter(function (i) { return i && i.id && i.kurum && i.basvuru && T.gecerli(i.basvuru.bit); });
    return j;
  }
  /* Veri tasarrufu (madde 12): mobil veride ya da bağlantı türü bilinmezken ağa gitmez; sürümün önbelleğindeki son kayıtlı kopyayı gösterir.
     zorla = kullanıcı "Şimdi güncelle" dedi. */
  function yukle(zorla) {
    if (yukleme) return yukleme;
    var ag = !CM.ag || zorla || CM.ag.izin() === 'evet';
    var is = ag
      ? fetch(CM.KOK + 'veri/ilanlar.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('ilan ' + r.status); return r.json(); }).then(function (j) { kayitliKopya = false; wifiBekliyor = false; return ilanBicim(j); })
      : CM.ag.kayitli('veri/ilanlar.json').then(function (j) { if (!j) { wifiBekliyor = true; throw new Error('wifi bekleniyor'); } kayitliKopya = true; wifiBekliyor = false; return ilanBicim(j); });
    yukleme = is.then(function (j) {
      veri = j; yuklemeHata = false;
    }).catch(function () { veri = null; yuklemeHata = true; yukleme = null; });
    return yukleme;
  }
  function kendiliginden() { return !!CM.ag && CM.ag.tur() !== 'bilinmiyor'; }
  function simdiGuncelle() {
    CM.ag.onayIste('ilan').then(function (e) {
      if (!e) return;
      veri = null; yukleme = null; yuklemeHata = false;
      yukle(true).then(function () { if (CM.ekran.aktif() === 'ilan') CM.ekran.yenile(); });
    });
  }
  if (CM.olay) CM.olay.dinle('ag', function () {
    // Wi-Fi'ya geçildi: kayıtlı kopya gösteriliyorsa ya da liste bekliyorsa güncelle.
    if (!(kayitliKopya || wifiBekliyor) || !CM.ag || CM.ag.izin() !== 'evet') return;
    veri = null; yukleme = null; yuklemeHata = false;
    yukle().then(function () { if (CM.ekran.aktif() === 'ilan' && CM.ekran.param() !== 'profil' && !ui.pencereAcik()) CM.ekran.yenile(); });
  });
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
  /* "Yeni" işareti: ilk açılışta hepsi görülmüş sayılır; sonraki açılışlarda ilk kez görülenler o gün boyunca "yeni". */
  function goruleniIsle(ilanlar, bugun) {
    var is = isaretAl(), ilk = !is.gorulen, eski = is.gorulen || {}, yeni = {}, degisti = ilk, yeniler = {};
    ilanlar.forEach(function (i) {
      if (eski[i.id]) { yeni[i.id] = eski[i.id]; if (eski[i.id] === bugun) yeniler[i.id] = true; }
      else { yeni[i.id] = ilk ? 'ilk' : bugun; degisti = true; if (!ilk) yeniler[i.id] = true; }
    });
    if (Object.keys(eski).length !== Object.keys(yeni).length) degisti = true;
    if (degisti) V.degistir('takvimIsaret', function (o) { o.gorulen = yeni; }, {});
    return yeniler;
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
  function kalanRozet(d) {
    if (d.kalan == null) return null;
    if (d.kalan < 0) return ui.rozet('Başvurusu bitti', '');
    return ui.rozet(d.kalan === 0 ? 'Bugün son gün' : d.kalan === 1 ? 'Yarın son gün' : 'Son başvuruya ' + d.kalan + ' gün', d.kalan <= 3 ? 'kirmizi' : d.kalan <= 7 ? 'sari' : '');
  }

  /* ---------- ilan kartı ---------- */
  var GEREKCE_SIMGE = { kotu: 'carpi', oku: 'uyari', iyi: 'tik', bilgi: 'bilgi' };
  function gerekceOge(g) {
    return el('li', { class: 'il-g il-g-' + g.t }, ui.simge(GEREKCE_SIMGE[g.t], { boyut: 18 }), el('span', g.m, g.bag ? ' ' : null, g.bag ? disBag(g.bag, 'Resmî ilanı aç') : null));
  }
  function alanTablo(i) {
    function sat(ad, deger, alan) { return el('div', { class: 'il-alan' }, el('dt', ad), el('dd', deger, alan && belirsizMi(i, alan) ? el('span', { class: 'ikincil' }, ' · kesin değil') : null)); }
    var yok = 'ilan metninde okunamadı ya da şart yok', k = i.kpss || {};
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
      sat('Bölüm / alan', 'burada okunamıyor; ilan metninden kontrol et'));
  }
  function ilanKart(i, d, durum) {
    var izleniyor = durum.izlenen.indexOf(i.id) >= 0, gizli = durum.gizli.indexOf(i.id) >= 0;
    var s = d.sinif ? SINIF[d.sinif] : null;
    var bolumG = d.gerekce.filter(function (g) { return g.bolum; })[0];
    var gerekceler = d.gerekce.filter(function (g) { return !g.bolum; });
    var one = gerekceler.filter(function (g) { return g.t !== 'bilgi' || d.sinif === 'bilgi' || !d.sinif; }).slice(0, 2);
    if (!one.length && gerekceler.length && d.sinif) one = gerekceler.slice(0, 1);
    var kalanG = gerekceler.filter(function (g) { return one.indexOf(g) < 0; });
    var metinli = i.ayristirma === 'metin';
    var meta = [i.tur, i.kontenjan != null ? i.kontenjan + ' kişi' : null, i.iller && i.iller.length ? liste(i.iller) : null].filter(Boolean).join(' · ');
    var ayrinti = (kalanG.length || metinli) ? ui.akordeon(metinli ? 'Bütün gerekçe ve okunan şartlar' : 'Bütün gerekçe', el('div', { class: 'yigin' },
      kalanG.length ? el('ul', { class: 'il-gerekce' }, kalanG.map(gerekceOge)) : null,
      metinli ? alanTablo(i) : null,
      metinli ? el('p', { class: 'ikincil' }, 'Bu bilgiler ilanın tamamı içindir; ilanda birden çok kadro varsa her şart her kadro için geçerli olmayabilir.') : null)) : null;
    var ayniKurum = (d.sinif === 'duzeltme' || d.sinif === 'iptal') ? durum.hepsi.filter(function (x) { return x.kurum === i.kurum && x.id !== i.id && x.tur !== 'düzeltme ilanı' && x.tur !== 'iptal ilanı'; }) : [];
    return el('article', { class: 'il-kart' + (d.sinif ? ' il-s-' + d.sinif : '') + (izleniyor ? ' il-izlenen' : ''), 'aria-label': i.kurum + ', ' + i.baslik },
      el('div', { class: 'il-rozetler' },
        s ? ui.rozet(s.ad, s.rozet) : null,
        kalanRozet(d),
        durum.yeniler[i.id] ? ui.rozet('Yeni', 'mavi') : null,
        izleniyor ? ui.rozet('İzliyorsun', 'iyi') : null,
        i.ozelGrup && i.ozelGrup.length ? ui.rozet(liste(i.ozelGrup) + ' adaylar için', '') : null),
      el('h3', { class: 'il-kurum' }, i.kurum),
      el('p', { class: 'il-baslik' }, i.baslik),
      el('p', { class: 'ikincil' }, 'Son başvuru: ', el('b', { class: 'rakam' }, T.trTarih(i.basvuru.bit, { yil: true, gun: true })), meta ? ' · ' + meta : ''),
      one.length ? el('ul', { class: 'il-gerekce' }, one.map(gerekceOge)) : null,
      bolumG ? el('p', { class: 'ikincil il-bolum' }, bolumG.m, ' ', disBag(bolumG.bag, 'Resmî ilanı aç')) : null,
      ayniKurum.length ? el('p', { class: 'ikincil' }, 'Aynı kurumun listedeki ilanı: ' + ayniKurum.map(function (x) { return x.baslik; }).join(' · ')) : null,
      ayrinti,
      el('div', { class: 'dugmeler il-eylem' },
        disBag(i.kaynakAdres || KAYNAK, 'Resmî ilanı aç', 'dugme ikinci kucuk'),
        d.bitti ? null : ui.dugme(izleniyor ? 'İzlemeyi bırak' : 'İzle', { etiket: i.kurum + ' ilanını ' + (izleniyor ? 'izlemeyi bırak' : 'izlemeye al'), sinif: 'kucuk', simge: izleniyor ? 'carpi' : 'bayrak', tikla: function () {
          isaretDegistir(function (o) { var n = o.izlenen.indexOf(i.id); if (n >= 0) o.izlenen.splice(n, 1); else o.izlenen.push(i.id); }).then(function () {
            ui.bildir(izleniyor ? 'İzlemeden çıkarıldı.' : 'İzlemeye alındı. Son başvuru gününü takvimine de ekleyebilirsin.'); CM.ekran.yenile();
          });
        } }),
        izleniyor && !d.bitti ? ui.dugme('Takvime ekle', { sinif: 'kucuk', simge: 'takvim', etiket: i.kurum + ' son başvuru gününü takvim dosyası olarak indir', tikla: function () { takvimeEkle([i], 'kahyon-ilan-' + i.id); } }) : null,
        ui.dugme(gizli ? 'Geri getir' : 'Gizle', { tur: 'sade', sinif: 'kucuk', etiket: i.kurum + ' ilanını ' + (gizli ? 'geri getir' : 'gizle'), tikla: function () {
          function cevir() { return isaretDegistir(function (o) { var n = o.gizli.indexOf(i.id); if (n >= 0) o.gizli.splice(n, 1); else o.gizli.push(i.id); }).then(function () { CM.ekran.yenile(); }); }
          cevir().then(function () { ui.bildir(gizli ? 'İlan listeye geri geldi.' : 'İlan gizlendi.', gizli ? null : { geriAl: cevir }); });
        } })),
      el('p', { class: 'ikincil il-uyari' }, 'Şartların tamamı resmî ilandadır; başvurmadan önce oku.'));   // "bağlantı açılmazsa" yolu liste başında bir kez yazar (her kartta yinelenince liste duvar oluyordu)
  }

  /* ---------- liste ekranı ---------- */
  var suz = { ara: '', sinif: '', tur: '', ogrenim: '', il: null, sirala: 'bit', sekme: 'liste', adet: 30, akademik: false };
  var AKADEMIK = 'akademik personel';

  function osymKutu(p) {
    var bana = p.ogrenim === 'ortaogretim' ? 'Ortaöğretim mezunusun: Tablo-1’e ve P94 puanına bakılır.' : p.ogrenim === 'onlisans' ? 'Ön lisans mezunusun: Tablo-2’ye ve P93 puanına bakılır.' : p.ogrenim === 'lisans' ? 'Lisans mezunusun: Tablo-3’e ve P3 puanına bakılır.' : null;
    return ui.akordeon('ÖSYM merkezî yerleştirme (KPSS tercih dönemi) bu listede yok', el('div', { class: 'yigin' },
      el('p', 'Bu liste kurumların kendi ilanlarıdır. ÖSYM’nin merkezî yerleştirmesi ayrı bir yoldur: kurumlar boş kadrolarını ÖSYM’ye bildirir, ÖSYM tercih kılavuzunda yayımlar; sen ÖSYM’nin sistemi üzerinden tercih yaparsın, yerleştirme yalnız KPSS puanına ve tercih sırasına göre yapılır.'),
      el('ul', { class: 'madde-liste' },
        el('li', ui.simge('tik', { boyut: 18 }), el('span', 'Puan türü: ortaöğretim P94, ön lisans P93, lisans P3.')),
        el('li', ui.simge('tik', { boyut: 18 }), el('span', 'Kılavuzdaki tablolarda her kadronun yanında nitelik kodları yazar; en çok 30 tercih yapılır.')),
        el('li', ui.simge('tik', { boyut: 18 }), el('span', 'Şartını taşımadığın kadroyu tercih edip yerleşirsen ataman yapılmaz; belgelerin tercih süresinin son günü elinde olmalı.'))),
      bana ? el('p', el('b', bana)) : null,
      el('p', { class: 'ikincil' }, 'Kaynak: ÖSYM KPSS-2025/2 Tercih Kılavuzu (18 Aralık 2025). Yeni dönemin kılavuzunda kurallar değişebilir; tercih tarihleri ve kılavuz için ÖSYM’nin duyurusunu izle. Burada taban puan tahmini yapılmaz.'),
      el('div', { class: 'dugmeler' }, disBag('https://www.osym.gov.tr/', 'ÖSYM duyuruları', 'dugme ikinci kucuk'), disBag('https://ais.osym.gov.tr/', 'ÖSYM tercih işlemleri', 'dugme ikinci kucuk'))));
  }

  function listeCiz(kap) {
    var bugun = T.bugun(), p = profilAl(), dolu = profilDolu(p), is = isaretAl();
    var program = (V.al('profil', null) || {}).program || '';
    if (program && program.indexOf('kpss') !== 0) kap.appendChild(el('p', { class: 'ikincil' }, 'Bu bölüm KPSS’ye hazırlananlar ve kamu ilanlarını izleyenler içindir.'));

    if (!veri || !veri.ilanlar.length) {
      kap.appendChild(ui.kart(null, ui.bos({ simge: 'ilan', baslik: yukleme && !yuklemeHata && !veri ? 'İlanlar yükleniyor' : 'İlanlar yakında',
        metin: yukleme && !yuklemeHata && !veri ? 'Birazdan burada olacak.' : (wifiBekliyor ? 'Veri tasarrufu açık: ilan listesi Wi-Fi’da yüklenir. ' + (kendiliginden() ? 'Wi-Fi’ya bağlanınca kendiliğinden gelir; istersen şimdi de yükleyebilirsin.' : 'Bu tarayıcı bağlantı türünü söylemiyor; Wi-Fi’dayken “Şimdi yükle”ye bas.') + ' Profilini şimdiden doldurabilirsin.' : 'İlan listesi şu an açılamadı. Profilini şimdiden doldurabilirsin; liste gelince sana göre ayrılır.'),
        eylem: { ad: dolu ? 'Profilimi düzelt' : 'Profilimi gir', tikla: function () { CM.ekran.git('ilan', 'profil'); } } }),
        wifiBekliyor ? el('div', { class: 'dugmeler' }, ui.dugme('Şimdi yükle', { tur: 'ikinci', simge: 'indir', tikla: simdiGuncelle })) : null,
        el('p', { class: 'ikincil' }, 'En güncel liste: ', disBag(KAYNAK, 'kamuilan.sbb.gov.tr'))));
      kap.appendChild(osymKutu(p));
      return;
    }

    /* tazelik */
    var gun = new Date(veri.sonGuncelleme), gunIso = isNaN(gun) ? null : T.iso(gun), yas = gunIso ? T.gunFark(bugun, gunIso) : null;
    var saat = isNaN(gun) ? '' : ' ' + ('0' + gun.getHours()).slice(-2) + '.' + ('0' + gun.getMinutes()).slice(-2);
    kap.appendChild(el('div', { class: 'il-tazelik' },
      el('p', el('b', 'Son güncelleme: ' + (gunIso ? T.trTarih(gunIso, { yil: true }) + saat : 'bilinmiyor')), ' · İlanlar resmî kaynaktan belirli aralıklarla alınır; anlık değildir. En güncel liste: ', disBag(KAYNAK, 'kamuilan.sbb.gov.tr')),
      kayitliKopya ? ui.bilgi('Veri tasarrufu açık: liste internetten güncellenmedi, cihazdaki son kayıtlı kopya gösteriliyor. ' + (kendiliginden() ? 'Wi-Fi’ya bağlanınca kendiliğinden güncellenir.' : 'Wi-Fi’dayken “Şimdi güncelle”ye bas.'), 'uyari') : null,
      kayitliKopya ? el('div', { class: 'dugmeler' }, ui.dugme('Şimdi güncelle', { tur: 'ikinci', simge: 'tekrar', tikla: simdiGuncelle })) : null,
      yas != null && yas > 10 ? ui.bilgi('Bu liste ' + yas + ' gündür güncellenmedi. Arada yeni ilanlar çıkmış, bazı tarihler değişmiş olabilir; başvurusu geçen ilanlar listeden kendiliğinden düştü. Güncel liste için resmî kaynağa bak.', 'uyari') : null));

    var hepsi = veri.ilanlar, yeniler = goruleniIsle(hepsi, bugun);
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
    if (suz.il === null) suz.il = p.iller.length ? 'tercih' : '';
    if (suz.il === 'tercih' && !p.iller.length) suz.il = '';

    /* profil özeti / çağrısı */
    if (!dolu) {
      kap.appendChild(el('section', { class: 'kart vurgu' },
        el('h2', { class: 'kart-baslik' }, 'Profilini gir, sana göre ayıralım'),
        el('p', 'Öğrenim düzeyini ve KPSS puanını yazarsan her ilanın yanında “aday olabilirsin”, “puan şartı karşılanmıyor” gibi bir sonuç ve gerekçesi görünür. Şimdilik ' + gorunur.length + ' açık ilanın hepsi sırayla listeleniyor.'),
        el('div', { class: 'dugmeler' }, ui.dugme('Profilimi gir', { tur: 'ana', simge: 'kisi', tikla: function () { CM.ekran.git('ilan', 'profil'); } })),
        el('p', { class: 'ikincil' }, 'Bu bilgiler yalnız bu cihazda durur, hiçbir paylaşıma girmez.')));
    } else {
      var say = {}; gorunur.forEach(function (i) { var s = D[i.id].sinif; say[s] = (say[s] || 0) + 1; });
      var adaylar = gorunur.filter(function (i) { return D[i.id].sinif === 'aday'; }).sort(function (a, b) { return a.basvuru.bit < b.basvuru.bit ? -1 : 1; });
      var ozet = [p.ogrenim ? OGRENIM_AD[p.ogrenim] : null, Object.keys(p.puanlar).map(function (k) { return k + ' ' + sayiYaz(p.puanlar[k]); }).join(', ') || (p.puanYok ? 'KPSS puanı yok' : null), p.dogumYili ? 'doğum ' + p.dogumYili : null, p.ehliyet.length ? 'ehliyet ' + p.ehliyet.join(', ') : null, p.iller.length ? liste(p.iller) : null].filter(Boolean).join(' · ');
      kap.appendChild(el('section', { class: 'kart vurgu il-ozet' },
        el('div', { class: 'kart-ust' }, el('h2', { class: 'kart-baslik' }, 'Sana göre'), ui.dugme('Profilimi düzelt', { sinif: 'kucuk', simge: 'kalem', tikla: function () { CM.ekran.git('ilan', 'profil'); } })),
        el('div', { class: 'il-ozet-govde' },
          el('div', { class: 'il-ozet-sayi' }, el('span', { class: 'buyuk-sayi rakam' }, String(adaylar.length)), el('span', { class: 'ikincil' }, 'ilanda bilinen şartlarla çelişki yok')),
          el('div', { class: 'yigin sik' },
            adaylar.length ? el('p', 'En yakın son başvuru: ', el('b', T.trTarih(adaylar[0].basvuru.bit, { gun: true })), ' (' + (D[adaylar[0].id].kalan === 0 ? 'bugün' : D[adaylar[0].id].kalan + ' gün') + ') · ' + adaylar[0].kurum) : el('p', 'Şu an bilinen şartlarla çelişmeyen açık ilan görünmüyor. “Kararsız” ve “Bilgi eksik” olanlara da göz at; liste her güncellemede değişir.'),
            say.oku ? el('p', { class: 'ikincil' }, say.oku + ' ilanda kesin konuşamıyoruz; ilanı okuman gerekiyor.') : null,
            el('p', { class: 'ikincil' }, 'Profilin: ' + ozet))),
        el('div', { class: 'dugmeler' },
          adaylar.length ? ui.dugme('Aday olabileceklerimi göster', { tur: 'ana', tikla: function () { suz.sinif = 'aday'; suz.sekme = 'liste'; suz.adet = 30; CM.ekran.yenile(); } }) : null),
        el('p', { class: 'ikincil' }, '“Aday olabilirsin” kesin uygunluk değildir: bölüm şartı ve kadroya özel şartlar burada okunamıyor. Başvurmadan önce resmî ilanı oku. Bir ilanın şartı tutmuyorsa bu senin değerini göstermez; her dönem yeni ilanlar çıkar.')));
    }

    /* sekmeler */
    var sekme = ui.sekmeler({ etiket: 'Görünüm', secili: suz.sekme, sekmeler: [{ kod: 'liste', ad: 'Açık ilanlar (' + gorunur.length + ')' }, { kod: 'izlenen', ad: 'İzlediklerim (' + izlenenler.length + ')' }], degisti: function (k) { suz.sekme = k; suz.adet = 30; CM.ekran.yenile(); } });
    kap.appendChild(sekme);

    if (suz.sekme === 'izlenen') {
      if (!izlenenler.length) kap.appendChild(ui.kart(null, ui.bos({ simge: 'bayrak', baslik: 'İzlediğin ilan yok', metin: 'Bir ilanı izlemeye alınca son başvuru günüyle burada durur; takvimine de ekleyebilirsin.', eylem: { ad: 'Açık ilanlara dön', tikla: function () { suz.sekme = 'liste'; CM.ekran.yenile(); } } })));
      else {
        var acikIz = izlenenler.filter(function (i) { return !D[i.id].bitti; }).sort(function (a, b) { return a.basvuru.bit < b.basvuru.bit ? -1 : 1; });
        var bitenIz = izlenenler.filter(function (i) { return D[i.id].bitti; });
        if (acikIz.length) kap.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Hepsinin son gününü takvime ekle', { simge: 'takvim', tikla: function () { takvimeEkle(acikIz, 'kahyon-izledigim-ilanlar'); } })));
        kap.appendChild(el('div', { class: 'il-izgara' }, acikIz.concat(bitenIz).map(function (i) { return ilanKart(i, D[i.id], durum); })));
        var kayip = is.izlenen.length - izlenenler.length;
        if (kayip > 0) kap.appendChild(el('p', { class: 'ikincil' }, kayip + ' izlediğin ilan kaynaktaki listeden kalktı (başvurusu bitmiş ya da kaldırılmış olabilir).'));
      }
      kap.appendChild(osymKutu(p));
      return;
    }

    /* süzgeçler */
    var turler = [], ilSecenek = [];
    gorunur.forEach(function (i) { if (turler.indexOf(i.tur) < 0) turler.push(i.tur); (i.iller || []).forEach(function (x) { if (ilSecenek.indexOf(x) < 0) ilSecenek.push(x); }); });
    turler.sort(function (a, b) { return a.localeCompare(b, 'tr'); }); ilSecenek.sort(function (a, b) { return a.localeCompare(b, 'tr'); });
    var listeKap = el('div', { class: 'il-liste-kap' }), sayac = el('p', { class: 'ikincil', role: 'status', 'aria-live': 'polite' });
    function sinifCipler() {
      if (!dolu) return null;
      var sy = {}; gorunur.forEach(function (i) { var s = D[i.id].sinif; sy[s] = (sy[s] || 0) + 1; });
      var sec = [{ deger: '', ad: 'Hepsi' }].concat(SINIF_SIRA.filter(function (k) { return sy[k]; }).map(function (k) { return { deger: k, ad: SINIF[k].ad + ' (' + sy[k] + ')' }; }));
      return ui.alan('Sonuç', ui.cipSecim({ etiket: 'Sonuç sınıfı', secenekler: sec, secili: suz.sinif, degisti: function (v) { suz.sinif = v || ''; suz.adet = 30; listeyiCiz(); } }));
    }
    var ara = ui.girdi({ tur: 'search', deger: suz.ara, yer: 'Kurum ya da başlık ara', en: 60, 'aria-label': 'Kurum ya da başlık ara' });
    var araZaman = null;
    ara.addEventListener('input', function () { clearTimeout(araZaman); araZaman = setTimeout(function () { suz.ara = ara.value; suz.adet = 30; listeyiCiz(); }, 180); });
    var turSec = ui.secim({ secenekler: turler.map(function (x) { return [x, x.charAt(0).toLocaleUpperCase('tr') + x.slice(1)]; }), bosAd: 'Bütün türler', secili: suz.tur, degisti: function (v) { suz.tur = v; suz.adet = 30; listeyiCiz(); } });
    var ogrSec = ui.secim({ secenekler: [['ortaogretim', 'Ortaöğretim geçenler'], ['onlisans', 'Ön lisans geçenler'], ['lisans', 'Lisans geçenler']], bosAd: 'Bütün düzeyler', secili: suz.ogrenim, degisti: function (v) { suz.ogrenim = v; suz.adet = 30; listeyiCiz(); } });
    var ilSec = ui.secim({ secenekler: (p.iller.length ? [['tercih', 'Tercih ettiğim iller']] : []).concat(ilSecenek.map(function (x) { return [x, x]; })), bosAd: 'Bütün iller', secili: suz.il, degisti: function (v) { suz.il = v; suz.adet = 30; listeyiCiz(); } });
    var sirSec = ui.secim({ secenekler: [['bit', 'Son başvurusu yaklaşan önce'], ['yayin', 'Yeni yayımlanan önce']], secili: suz.sirala, degisti: function (v) { suz.sirala = v; listeyiCiz(); } });
    var suzKart = el('section', { class: 'kart il-suzgec' },
      ui.alan('Ara', ara),
      sinifCipler(),
      dolu && akSay ? el('div', { class: 'yigin sik' },
        el('div', { class: 'cipler' }, el('button', { type: 'button', class: 'cip', 'aria-pressed': suz.akademik ? 'true' : 'false',
          onclick: function () { suz.akademik = !suz.akademik; if (!suz.akademik && suz.tur === AKADEMIK) suz.tur = ''; suz.adet = 30; CM.ekran.yenile(); } },
          'Akademik personel ilanları (' + akSay + ')')),
        el('p', { class: 'ikincil' }, suz.akademik ? 'Akademik personel ilanları listede. Bu ilanların şartları buradan okunamıyor; yalnız başlıkla görünür.' : 'Akademik personel ilanları şimdilik listede yok; görmek için çipe dokun.')) : null,
      ui.akordeon('Tür, öğrenim, il ve sıralama', el('div', { class: 'form-izgara' }, ui.alan('Tür', turSec), ui.alan('Öğrenim', ogrSec), ui.alan('İl', ilSec), ui.alan('Sıra', sirSec), el('p', { class: 'ikincil il-tam' }, 'İl yalnız kurum adından bilinir; çoğu ilanda görev yeri burada yoktur.')), { acik: !!(suz.tur || suz.ogrenim || suz.il || suz.sirala !== 'bit') || window.innerWidth >= 900 }),
      sayac);
    kap.appendChild(suzKart);
    kap.appendChild(listeKap);

    function listeyiCiz() {
      var q = tr(suz.ara).trim();
      var L = gorunur.filter(function (i) {
        if (suz.sinif && D[i.id].sinif !== suz.sinif) return false;
        if (suz.tur && i.tur !== suz.tur) return false;
        if (suz.ogrenim && !(Array.isArray(i.ogrenim) && i.ogrenim.indexOf(suz.ogrenim) >= 0)) return false;
        if (q && tr(i.kurum + ' ' + i.baslik).indexOf(q) < 0) return false;
        return true;
      });
      var ilDisi = 0;
      if (suz.il) L = L.filter(function (i) {
        if (!Array.isArray(i.iller) || !i.iller.length) return suz.il === 'tercih';     // görev yeri bilinmeyen: tercih süzgecinde kalır
        var uyar = suz.il === 'tercih' ? i.iller.some(function (x) { return p.iller.indexOf(x) >= 0; }) : i.iller.indexOf(suz.il) >= 0;
        if (!uyar) ilDisi++;
        return uyar;
      });
      L.sort(function (a, b) {
        if (suz.sirala === 'yayin' && a.yayin !== b.yayin) return (a.yayin || '') > (b.yayin || '') ? -1 : 1;
        if (a.basvuru.bit !== b.basvuru.bit) return a.basvuru.bit < b.basvuru.bit ? -1 : 1;
        return a.kurum.localeCompare(b.kurum, 'tr');
      });
      ui.bosalt(listeKap);
      sayac.textContent = L.length + ' ilan gösteriliyor' + (L.length !== gorunur.length ? ' (açık ' + gorunur.length + ' ilandan)' : '') + '.' + (suz.il === 'tercih' ? ' Görev yeri bilinmeyen ilanlar da listede.' : '') + (L.length ? ' Bir ilanın bağlantısı açılmazsa kaynak sitede (kamuilan.sbb.gov.tr) kurum adını ara.' : '');
      if (suz.il === 'tercih' && ilDisi) listeKap.appendChild(el('p', { class: 'il-not' }, ilDisi + ' ilan tercih ettiğin iller dışında olduğu için gizli. ', el('button', { type: 'button', class: 'dugme sade kucuk', onclick: function () { suz.il = ''; ilSec.value = ''; listeyiCiz(); } }, 'Bütün illeri göster')));
      if (!L.length) {
        listeKap.appendChild(ui.kart(null, ui.bos({ simge: 'ilan', baslik: 'Bu süzgeçle ilan çıkmadı', metin: 'Süzgeçleri temizleyince açık ilanların hepsi yeniden görünür.', eylem: { ad: 'Süzgeçleri temizle', tikla: function () { suz.ara = ''; suz.sinif = ''; suz.tur = ''; suz.ogrenim = ''; suz.il = ''; suz.adet = 30; CM.ekran.yenile(); } } })));
        return;
      }
      listeKap.appendChild(el('div', { class: 'il-izgara' }, L.slice(0, suz.adet).map(function (i) { return ilanKart(i, D[i.id], durum); })));
      if (L.length > suz.adet) listeKap.appendChild(el('div', { class: 'dugmeler il-daha' }, ui.dugme('Daha fazla göster (' + (L.length - suz.adet) + ' ilan daha)', { tikla: function () { suz.adet += 30; listeyiCiz(); } })));
    }
    listeyiCiz();

    /* gizlenenler */
    var gizliler = acik.filter(function (i) { return is.gizli.indexOf(i.id) >= 0; });
    if (gizliler.length) kap.appendChild(ui.akordeon('Gizlediklerin (' + gizliler.length + ')', el('div', { class: 'il-izgara' }, gizliler.map(function (i) { return ilanKart(i, D[i.id], durum); }))));
    kap.appendChild(osymKutu(p));
  }

  /* ---------- profil ekranı ---------- */
  function puanOku(metin) {
    var s = String(metin || '').trim().replace(',', '.');
    if (!s) return null;
    var v = +s;
    return isFinite(v) && v > 0 && v <= 100 ? Math.round(v * 100000) / 100000 : NaN;
  }
  function profilCiz(kap) {
    var p = profilAl(), bugunYil = new Date().getFullYear();
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    var ogrenim = ui.cipSecim({ etiket: 'Öğrenim düzeyi', bosOlabilir: true, secili: p.ogrenim, secenekler: [{ deger: 'ortaogretim', ad: 'Ortaöğretim (lise)' }, { deger: 'onlisans', ad: 'Ön lisans' }, { deger: 'lisans', ad: 'Lisans' }] });
    var bolum = ui.girdi({ en: 80, deger: p.bolum, yer: 'Büro yönetimi, işletme…' });

    /* puanlar */
    var puanGirdi = {};
    function puanAlani(tur, ad) {
      var g = ui.girdi({ tur: 'text', inputmode: 'decimal', en: 9, deger: p.puanlar[tur] != null ? sayiYaz(p.puanlar[tur]) : '', yer: 'henüz girmedim / yok', autocomplete: 'off' });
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
    var sertGirdi = ui.girdi({ en: 60, yer: 'Belge ya da sertifika adı', 'aria-label': 'Belge ya da sertifika adı' });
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
    function ozelSatir(o) { ozel[o[0]] = ui.anahtar({ acik: p.ozel[o[0]], etiket: o[2] }); return el('div', { class: 'ayar-satir' }, el('div', o[2], el('small', 'Açarsan bu ilanlar sana göre değerlendirilir.')), ozel[o[0]]); }

    function topla() {
      var puanlar = {}, bozuk = null;
      Object.keys(puanGirdi).forEach(function (t) { var v = puanOku(puanGirdi[t].value); if (v == null) return; if (isNaN(v)) { if (!bozuk) bozuk = t; return; } puanlar[t] = v; });
      if (bozuk) { hata.textContent = bozuk + ' puanı 0 ile 100 arasında bir sayı olmalı (ör. 68,4).'; puanGirdi[bozuk].focus(); return null; }
      var d = dogum.value.trim() ? Math.round(+dogum.value) : null;
      if (d != null && (!isFinite(d) || d < 1930 || d > bugunYil - 10)) { hata.textContent = 'Doğum yılı 1930 ile ' + (bugunYil - 10) + ' arasında olmalı.'; dogum.focus(); return null; }
      var eh = ehliyet.al();
      return {
        ogrenim: ogrenim.al() || null, bolum: bolum.value.trim(), puanlar: puanlar,
        puanYok: puanYok.getAttribute('aria-checked') === 'true' && !Object.keys(puanlar).length,
        iller: iller.slice(), dogumYili: d, ehliyet: eh, ehliyetYok: ehliyetYok.getAttribute('aria-checked') === 'true' && !eh.length,
        sertifika: sert.slice(),
        ozel: { engelli: ozel.engelli.getAttribute('aria-checked') === 'true', eskiHukumlu: ozel.eskiHukumlu.getAttribute('aria-checked') === 'true', sehitGazi: ozel.sehitGazi.getAttribute('aria-checked') === 'true' }
      };
    }
    function kaydet() {
      var y = topla(); if (!y) return;
      V.koy('ilanProfil', y).then(function () { suz.il = null; suz.sinif = ''; ui.bildir('Profilin kaydedildi; ilanlar sana göre ayrıldı.'); CM.ekran.git('ilan'); });
    }
    function temizle() {
      var eski = V.al('ilanProfil', null);
      ui.onayla({ baslik: 'Profil temizlensin mi?', metin: 'İlan profilindeki bütün bilgiler silinir; ilanlar süzgeçsiz listelenir.', evet: 'Temizle', hayir: 'Vazgeç', tehlike: true }).then(function (evet) {
        if (!evet) return;
        V.koy('ilanProfil', undefined).then(function () {
          suz.il = null; suz.sinif = ''; CM.ekran.git('ilan');
          ui.bildir('Profil temizlendi.', { geriAl: function () { V.koy('ilanProfil', eski).then(function () { CM.ekran.yenile(); }); } });
        });
      });
    }

    kap.appendChild(ui.bilgi('Bu bilgiler yalnız bu cihazda durur, hiçbir paylaşıma girmez: veli ve öğretmen özetinde yer almaz. Hepsi isteğe bağlı; ne kadarını yazarsan o kadarıyla karşılaştırırız.'));
    kap.appendChild(el('div', { class: 'il-profil' },
      ui.kart('Öğrenim',
        ui.alan('Öğrenim düzeyi', ogrenim, { ipucu: 'Başvuruda kullanacağın mezuniyet.' }),
        ui.alan('Mezun olduğun bölüm ya da alan', bolum, { ipucu: 'Bölüm şartı ilanlardan okunamıyor; bu yüzden eşleştirmede kullanılmaz, ilan kartında hatırlatma olarak görünür.' })),
      ui.kart('KPSS puanların',
        el('p', { class: 'ikincil' }, 'Sonuç belgendeki puanı yaz (ör. 68,4). Girmediğin puan türü “yok” sayılmaz, yalnız karşılaştırılmaz.'),
        bAlan, ekPuanKap,
        ui.alan('A grubu puan türü ekle', yeniTurSatir, { ipucu: 'Uzman yardımcılığı, müfettiş yardımcılığı gibi ilanlar için (P1–P130).' }),
        el('div', { class: 'ayar-satir' }, el('div', 'KPSS puanım yok', el('small', 'Sınava girmediysen ya da geçerli puanın yoksa aç; KPSS isteyen ilanlar “şart eksik” olarak ayrılır.')), puanYok)),
      ui.kart('İl tercihi',
        ui.alan('Çalışmak istediğin iller', el('div', { class: 'yigin sik' }, ilKap, ilSec), { ipucu: 'İlanların çoğunda görev yeri burada bilinmez; o ilanlar her zaman listede kalır.' })),
      ui.kart('Yaş ve sürücü belgesi',
        ui.alan('Doğum yılın', dogum, { ipucu: 'Yalnız yaş sınırı olan ilanlarla karşılaştırmak için; yalnız bu cihazda durur.' }),
        ui.alan('Sürücü belgesi sınıfların', ehliyet),
        el('div', { class: 'ayar-satir' }, el('div', 'Sürücü belgem yok', el('small', 'Açarsan ehliyet isteyen ilanlarda bunu belirtiriz.')), ehliyetYok)),
      ui.kart('Belgeler ve sertifikalar',
        ui.alan('Sende olanlar', el('div', { class: 'yigin sik' }, sertKap, sertSatir)),
        ui.alan('Yaygın belgeler', oneriKap, { ipucu: 'Belgeyle eleme yapılmaz; ilanda geçen belgeler kartta yazılır.' })),
      ui.kart('Özel durum ilanları', OZEL.map(ozelSatir),
        el('p', { class: 'ikincil' }, 'Kapalıyken bu gruplara özel ilanlar “şart eksik” olarak ayrılır.'))));
    kap.appendChild(el('div', { class: 'il-profil-alt' }, hata,
      el('div', { class: 'dugmeler' },
        ui.dugme('Kaydet ve ilanlara dön', { tur: 'ana', simge: 'tik', tikla: kaydet }),
        ui.dugme('Vazgeç', { tikla: function () { CM.ekran.git('ilan'); } }),
        V.al('ilanProfil', null) ? ui.dugme('Profili temizle', { tur: 'sade', tikla: temizle }) : null)));
  }

  function ciz(kap, param) {
    if (param === 'profil') { CM.ekran.baslik('İlan profilim'); profilCiz(kap); return; }
    kap.classList.add('il-ekran');
    if (!veri && !yukleme && Date.now() - sonDeneme > 20000) {
      sonDeneme = Date.now();
      yukle().then(function () { if (CM.ekran.aktif() === 'ilan' && CM.ekran.param() !== 'profil') CM.ekran.yenile(); });
    }
    listeCiz(kap);
    return function () { kap.classList.remove('il-ekran'); };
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
        metin: 'İzlediğin ilan: ' + i.kurum + ' başvurusunun son günü ' + (n === 0 ? 'bugün.' : (n === 1 ? 'yarın' : n + ' gün sonra') + ' (' + T.trTarih(i.basvuru.bit) + ').') });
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

  CM.ilan = { degerlendir: degerlendir, profil: profilAl, SINIF: SINIF, ehliyetKarsilar: ehliyetKarsilar, yukle: yukle, veri: function () { return veri; } };
})();
