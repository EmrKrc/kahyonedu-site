/* Kahyon Çalışma Masası · CM.ozetCiz — özet v1 nesnesinin ortak çizimi.
   Öğrencinin ön izlemesi, veli sayfası ve öğretmen sayfası AYNI işlevi kullanır: öğrenci, karşı tarafın
   göreceği ekranı aynen görür. Yalnız css/masa.css sınıflarına ve satır içi stile dayanır (ek CSS gerekmez).
   Gerekenler: surum.js, arayuz.js (CM.ui); karekod için qr.js (yoksa yalnız bağlantı gösterilir).

   CM.ozetCiz(kap, ozet, {kim:'veli'|'ogretmen'|'onizleme', ilkKez: true})  → kap'a eklenen kök öğe
     ilkKez: bu cihazda kartı olmayan masadan gelen, henüz saklanmamış özet; içindeki serbest yazılar ("Takıldım" notu, istek notu, Pazar cevapları) kapalı kutuda durur
   CM.ozetCiz.SATIRLAR        paylaşılabilir satırların adları (kod = CM.paylasim.ozetUret satirlar anahtarı)
   CM.ozetCiz.ASLA            asla paylaşılmayanlar listesi (metin dizisi)
   CM.ozetCiz.utGun(ozet)     özetin üretildiği yerel gün 'YYYY-AA-GG'
   CM.ozetCiz.haftaAd(hb)     '30 Kasım – 6 Aralık'
   CM.ozetCiz.toplamDk(ozet)  haftalık toplam dakika | null (özette süre yoksa)
   CM.ozetCiz.durum(ozet)     {top, gun, dersTop, bitti, idx, hazirGun}: üst kart ile veli sayfasındaki “Son özet” kartının ortak hesabı
   CM.ozetCiz.paylasKutu({baglanti, baslik, metin, siz, alici, eylemde})  → Paylaş / Kopyala / Karekod kutusu
   Özetten gelen metinler güvenilmezdir: yalnız metin düğümü olarak yazılır. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih;

  var SATIRLAR = [
    { kod: 'sure', ad: 'Haftalık süre grafiği', alan: 'g', aciklama: 'Günlere göre çalışma dakikası, günlük hedef, çalışılan gün sayısı.' },
    { kod: 'dinlenme', ad: 'Dinlenme günleri', alan: 'dn', aciklama: 'Bu haftanın planlı dinlenme günleri.' },
    { kod: 'dersSure', ad: 'Ders süreleri', alan: 'ds', aciklama: 'Bu hafta hangi derse kaç dakika ayrıldığı.' },
    { kod: 'ihmal', ad: 'Bir süredir bakılmayan dersler', alan: 'ih', aciklama: 'Son 7 günde kaydı olmayan dersler.' },
    { kod: 'konu', ad: 'Konu ilerlemesi', alan: 'ko', aciklama: 'Ders ders, çalışılan konu sayısı.' },
    { kod: 'deneme', ad: 'Deneme gidişi', alan: 'de', aciklama: 'Son altı denemenin toplam neti (doğru/yanlış ayrıntısı gitmez).' },
    { kod: 'test', ad: 'Haftalık test toplamı', alan: 'ts', aciklama: 'Bu hafta çözülen soru, doğru, yanlış, boş toplamı.' },
    { kod: 'odev', ad: 'Ek çalışma durumu', alan: 'od', aciklama: 'Ek çalışmaların tamamlandı mı, sürüyor mu.' },
    { kod: 'takildi', ad: '“Takıldım” notun', alan: 'ot', aciklama: 'Takıldığın ek çalışma ve yazdığın kısa not. Ek çalışma durumuyla birlikte gider.' },
    { kod: 'dis', ad: 'Dışarıdan ders', alan: 'dd', aciklama: 'Bu hafta dışarıdan aldığın ders süresi ve bekleyen ders ödevi sayısı. Hoca adı, ders içeriği ve ödev metni gitmez.' },
    { kod: 'guclu', ad: 'Güçlü yanların', alan: 'gy', aciklama: 'Kayıtlarından çıkan olumlu cümleler ve kanıtları. Zor gün işaretinden çıkan cümle gitmez. Çalışma notların girmez; sıralama ya da karşılaştırma yoktur.' },
    { kod: 'ilgi', ad: 'İlgi alanların', alan: 'il', aciklama: '“Kendini tanı”da en çok ilgi duyduğun alanlar. Puan değildir, bir test sonucu da değildir.' },
    { kod: 'destek', ad: 'Bu hafta senden isteklerim', alan: 'bd', yalniz: 'v', aciklama: '“Bu hafta bana nasıl destek olabilirsin?” kartında seçtiklerin ve yazdığın kısa not. Seçmediysen bu satır çıkmaz.' },
    { kod: 'pazar', ad: 'Pazar 10 dakikası cevapların', alan: 'pz', yalniz: 'v', aciklama: 'Üç soruya yazdığın cevaplar. Cevap yazmadıysan bu satır çıkmaz; boş bıraktığın soru karşı tarafta boş görünür.' },
    { kod: 'zayif', ad: 'Zorlanılan konular', alan: 'zk', yalniz: 'o', aciklama: 'Son 30 günde en az 20 soru çözülüp doğru oranı yüzde 50’nin altında kalan konular.' }
  ];
  var ASLA = ['Çalışma notların', 'Hâl notların', 'Video adreslerin', 'İlan profilin', 'Tek tek test kayıtların', 'Saat saat çalışma dökümün'];

  function utGun(o) {
    var ut = String((o && o.ut) || '');
    var d = new Date(ut);
    if (ut.length > 10 && !isNaN(d.getTime())) return T.iso(d);
    return ut.slice(0, 10);
  }
  function haftaAd(hb) {
    var son = T.ekle(hb, 6), a = T.cozumle(hb), b = T.cozumle(son);
    return (a.getMonth() === b.getMonth() ? String(a.getDate()) : T.trTarih(hb)) + ' – ' + T.trTarih(son);
  }
  function toplamDk(o) {
    if (!o || !Array.isArray(o.g)) return null;
    return o.g.reduce(function (t, x) { return t + (+x || 0); }, 0);
  }
  function gunIdx(o) {           // özetin üretildiği gün, hafta içinde 0 (Pzt) … 6 (Paz); hafta bittiyse 6
    var f = T.gecerli(utGun(o)) ? T.gunFark(utGun(o), o.hb) : 6;
    return Math.max(0, Math.min(6, f));
  }

  /* Özetin çalışma durumu. Üst kart ve veli sayfasındaki “Son özet” kartı bu tek hesabı okur; sayı ikinci bir yerde hesaplanmaz.
     top: haftalık dakika | null (özette süre yok) · gun: çalışılan gün | null · dersTop: ders sürelerinin toplamı | null
     bitti: özet hafta bittikten sonra mı hazırlandı · idx: hazırlandığı gün (0 Pzt … 6 Paz) · hazirGun: o günün adı */
  function durum(o) {
    var top = toplamDk(o), gun = utGun(o), idx = gunIdx(o);
    return { top: top, gun: top === null ? null : (o.sr != null ? o.sr : o.g.filter(function (x) { return x > 0; }).length),
      dersTop: o && Array.isArray(o.ds) ? o.ds.reduce(function (t, x) { return t + (x && +x[1] || 0); }, 0) : null,
      bitti: T.gecerli(gun) && T.gunFark(gun, o.hb) >= 6, idx: idx, hazirGun: T.GUN[(idx + 1) % 7] };
  }

  function kart(baslik) {
    var k = el('section', { class: 'kart' }, el('h2', { class: 'kart-baslik' }, baslik));
    for (var i = 1; i < arguments.length; i++) if (arguments[i]) k.appendChild(arguments[i]);
    return k;
  }
  function olcu(etiket, deger) {
    return el('div', { style: 'display:grid;gap:2px;min-width:96px' },
      el('span', { class: 'ikincil' }, etiket),
      el('b', { class: 'rakam', style: 'font-size:1.375rem;line-height:1.2' }, deger));
  }
  function cubukSatir(ad, sag, oran, etiket) {
    return el('div', { class: 'yigin sik' },
      el('div', { class: 'sira ara' }, el('span', { style: 'font-weight:600;min-width:0' }, ad), el('span', { class: 'ikincil rakam' }, sag)),
      ui.cubuk(oran, { etiket: etiket }));
  }

  /* ---------- bölümler ---------- */
  function ustKart(o, kim) {
    var ad = o.a || (kim === 'veli' ? 'Çocuğunuz' : 'Öğrenci');
    var gun = utGun(o), k = el('section', { class: 'kart' });
    k.appendChild(el('div', { class: 'kart-ust' },
      el('h2', { class: 'kart-baslik' }, ad + ' · haftalık özet'),
      ui.rozet(T.gecerli(gun) ? T.trTarih(gun, { yil: true }) + ' tarihli' : 'tarihsiz', 'mavi')));
    k.appendChild(el('p', { class: 'ikincil' }, haftaAd(o.hb) + ' haftası (Pazartesi–Pazar)'));

    var D = durum(o), top = D.top;
    if (top === null) {
      // Günlük süre kapalı, ders süreleri açık olabilir (iki ayrı anahtar): veli kartındaki toplamla aynı sayı burada da yazar.
      k.appendChild(el('p', D.dersTop > 0 ? 'Bu özette günlere göre süre yok. Ders süreleri toplamı ' + T.dkYaz(D.dersTop) + '; dersler aşağıda.' : 'Bu özette çalışma süresi yok.'));
    } else {
      var buHafta = T.haftaBasi() === o.hb, idx = D.idx, bitti = D.bitti;
      var calisilan = D.gun;
      var dn = Array.isArray(o.dn) ? o.dn : [];
      k.appendChild(el('p', top > 0
        ? ad + (buHafta ? ' bu hafta ' : ' o hafta ') + calisilan + '\u00a0gün, toplam ' + T.dkYaz(top) + ' çalıştı.'
        : (buHafta ? 'Bu hafta için henüz çalışma kaydı girilmemiş.' : 'O hafta için çalışma kaydı girilmemiş.')));
      // Hiç kayıt yoksa "0 / 7" ve "0 dk" kutuları yazılmaz: kayıt girilmemiş olması, çalışılmadığı anlamına gelmez.
      if (top === 0) k.appendChild(el('p', { class: 'ikincil' }, 'Süreler uygulamaya elle girilir; kayıt olmaması o hafta çalışılmadığını göstermez.'));
      else k.appendChild(el('div', { class: 'sira', style: 'gap:12px 28px' },
        olcu('Çalışılan gün', calisilan + ' / 7'),
        olcu('Toplam süre', T.dkYaz(top)),
        Array.isArray(o.dn) ? olcu('Dinlenme günü', String(dn.length)) : null));
      var veri = o.g.map(function (dk, i) {
        var gunNo = (i + 1) % 7, dinlenme = dn.indexOf(gunNo) >= 0;
        var v = { ad: T.GUN_KISA[gunNo], uzunAd: T.GUN[gunNo], deger: dk };
        if (dk > 0) v.tur = 'vurgu';
        else if (dinlenme) { v.tur = 'bos'; v.not = 'ara'; }
        if (dk === 0 && dinlenme) v.uzunAd += ' (dinlenme günü)';
        else if (dk === 0 && i > idx) { v.uzunAd += ' (özet hazırlandığında henüz gelmemişti)'; v.not = '–'; }
        return v;
      });
      var aciklama = [];
      if (o.hd) aciklama.push('Kesik çizgi günlük hedefi gösterir: ' + T.dkYaz(o.hd) + '.');
      if (dn.length) aciklama.push('“ara” yazan günler planlı dinlenme günüdür.');
      if (!bitti) aciklama.push('Özet ' + T.GUN[(idx + 1) % 7] + ' günü hazırlandı' + (veri.some(function (v) { return v.not === '–'; }) ? '; “–” olan günler o sırada henüz gelmemişti.' : '.'));
      if (top > 0) k.appendChild(ui.cubukGrafik({ baslik: 'Günlere göre çalışma (dakika)', birim: 'dk', hedef: o.hd || 0, veri: veri, ozet: aciklama.join(' ') }));
      else if (!bitti) k.appendChild(el('p', { class: 'ikincil' }, 'Özet ' + T.GUN[(idx + 1) % 7] + ' günü hazırlandı; hafta henüz bitmemişti.'));
      if (o.og != null && top > 0) {
        k.appendChild(el('p', { class: 'ikincil' }, bitti
          ? 'Bir önceki hafta toplam ' + T.dkYaz(o.og) + ', bu özetin haftası ' + T.dkYaz(top) + '.'
          : 'Bir önceki haftanın tamamı ' + T.dkYaz(o.og) + ' idi. Özet hafta bitmeden hazırlandığı için ikisi yan yana okunmaz.'));
      }
    }
    if (Array.isArray(o.dn)) {
      k.appendChild(el('p', { class: 'ikincil' }, o.dn.length
        ? 'Dinlenme günleri: ' + o.dn.slice().sort(function (a, b) { return ((a + 6) % 7) - ((b + 6) % 7); }).map(function (g) { return T.GUN[g]; }).join(', ') + '. Dinlenme, planın parçasıdır.'
        : 'Hafta için planlı dinlenme günü yok.'));
    }
    return k;
  }

  function dersSureKart(o) {
    var enCok = o.ds.reduce(function (m, x) { return Math.max(m, x[1]); }, 0) || 1;
    return kart('Haftanın ders süreleri',
      o.ds.length ? el('div', { class: 'yigin' }, o.ds.map(function (x) {
        return cubukSatir(x[0], T.dkYaz(x[1]), x[1] / enCok, x[0] + ': ' + T.dkYaz(x[1]));
      })) : el('p', { class: 'ikincil' }, 'Hafta içinde ders belirtilerek girilmiş süre yok.'));
  }
  function ihmalKart(o) {
    var gunlu = o.ih.filter(function (x) { return x[1] >= 0; }), hic = o.ih.filter(function (x) { return x[1] < 0; });
    return kart('Bir süredir bakılmayan dersler',
      el('p', { class: 'ikincil' }, 'Son 7 günde çalışma ya da test kaydı olmayan dersler. Her derse her hafta bakılması gerekmez; plan böyle de olabilir.'),
      gunlu.length ? el('div', { class: 'liste' }, gunlu.map(function (x) {
        return ui.satir({ baslik: x[0], sag: 'son kayıt ' + x[1] + '\u00a0gün önce' });
      })) : null,
      hic.length ? el('p', el('span', { class: 'ikincil' }, 'Uygulamada henüz kaydı olmayan dersler: '),
        hic.length > 5 ? hic.slice(0, 3).map(function (x) { return x[0]; }).join(', ') + ' ve ' + (hic.length - 3) + '\u00a0ders daha.'
          : hic.map(function (x) { return x[0]; }).join(', ') + '.') : null,
      hic.length ? el('p', { class: 'ikincil' }, 'Kayıt olmaması o derse hiç çalışılmadığını göstermez: kayıtlar uygulamaya elle girilir ve uygulama yeni kullanılmaya başlanmış olabilir.') : null,
      o.ih.length ? null : el('p', 'Son 7 günde bütün derslere bakılmış.'));
  }
  function konuKart(o) {
    var baslanan = o.ko.filter(function (x) { return x[1] > 0; }), kalan = o.ko.length - baslanan.length;
    return kart('Konu ilerlemesi',
      el('p', { class: 'ikincil' }, '“Çalışıldı” ya da “pekişti” diye işaretlenen konular.'),
      baslanan.length ? el('div', { class: 'yigin' }, baslanan.map(function (x) {
        return cubukSatir(x[0], x[1] + ' / ' + x[2] + '\u00a0konu', x[2] ? x[1] / x[2] : 0, x[0] + ': ' + x[2] + ' konudan ' + x[1] + ' tanesi çalışıldı');
      })) : el('p', 'Henüz işaretlenmiş konu yok.'),
      baslanan.length && kalan ? el('p', { class: 'ikincil' }, 'Diğer ' + kalan + ' derste henüz işaretlenmiş konu yok; sırası gelince başlanır.') : null);
  }
  /* "Net" ne demek? Sınav dilini bilmeyen veli de okuyabilsin (22.12). Özet sınavı yazıyorsa o sınavın kuralı eklenir. */
  function netNotu(kod) {
    var p = null; try { p = kod && CM.sinav && CM.sinav.program ? CM.sinav.program(kod) : null; } catch (e) { p = null; }
    var g = p && typeof p.yanlisGoturur === 'number' ? p.yanlisGoturur : null;
    if (g === 0) return 'Net: bu sınavda yanlış cevap doğruyu götürmez; net, doğru sayısıdır.';
    return 'Net: doğrulardan, yanlışların götürdüğü çıkınca kalan sayı.' + (g > 0 ? ' Bu sınavda ' + g + '\u00a0yanlış 1 doğruyu götürür.' : '');
  }
  function denemeKart(o) {
    var L = o.de, k = kart('Deneme gidişi');
    if (!L.length) { k.appendChild(el('p', 'Henüz deneme kaydı yok.')); return k; }
    if (L.length === 1) {
      k.appendChild(el('p', T.trTarih(L[0][0], { yil: true }) + (L[0][1] ? ' · ' + L[0][1] : '') + ' · toplam net ' + ui.sayi(L[0][2])));
      k.appendChild(el('p', { class: 'ikincil' }, netNotu(o.pr)));
      k.appendChild(el('p', { class: 'ikincil' }, 'Gidiş, ikinci denemeden sonra görünür.'));
      return k;
    }
    var son = L.slice(-3), fark = son[son.length - 1][2] - son[0][2];
    var yon = Math.abs(fark) < 1 ? 'yatay' : fark > 0 ? 'yukarı' : 'aşağı';
    var enKucuk = L.reduce(function (m, x) { return Math.min(m, x[2]); }, 0);
    k.appendChild(ui.cizgiGrafik({
      baslik: 'Son ' + L.length + ' denemenin toplam neti', birim: 'net',
      taban: 0, enAz: enKucuk, duz: true,   // dikey eksen sıfırdan başlar: küçük bir fark büyük bir iniş ya da çıkış gibi görünmesin
      veri: L.map(function (x) { return { ad: T.trTarih(x[0], { kisa: true }), deger: x[2] }; }),
      // İki deneme yön göstermez; yalnız iki sayı yazılır.
      ozet: son.length === 3
        ? 'Son üç denemede yön ' + yon + ' (' + ui.sayi(son[0][2]) + ' → ' + ui.sayi(son[2][2]) + '\u00a0net).'
        : 'İki deneme: ' + ui.sayi(son[0][2]) + ' ve ' + ui.sayi(son[1][2]) + '\u00a0net. İki denemeyle yön söylenmez; denemelerin zorluğu da aynı olmayabilir.'
    }));
    k.appendChild(el('p', { class: 'ikincil' }, netNotu(o.pr)));
    k.appendChild(el('p', { class: 'ikincil' }, 'Tek bir deneme dalgalanabilir; birkaç denemenin yönü daha çok şey söyler. Netten puan hesaplanmaz.'));
    return k;
  }
  function testKart(o) {
    var t = o.ts;
    return kart('Haftanın testleri', t[0] > 0
      ? el('div', { class: 'yigin' },
        el('p', 'Toplam ', el('b', { class: 'rakam' }, String(t[0])), ' soru çözüldü.'),
        el('div', { class: 'sira' }, ui.rozet(t[1] + '\u00a0doğru', 'iyi'), ui.rozet(t[2] + '\u00a0yanlış'), ui.rozet(t[3] + '\u00a0boş')))
      : el('p', 'Hafta içinde test kaydı yok.'));
  }
  /* Serbest yazı kutusu (23.12; O1): özet imzasızdır. İlk kez gelen masanın yazısı uygulamanın sözü gibi okunmasın diye kapalı durur; açmak okuyanın kararıdır. */
  function yazan(kapali, govde) { return kapali ? ui.akordeon('Bu yazıyı gönderen yazdı', govde) : govde; }
  function odevKart(o, kim, kapali) {
    var biten = o.od.filter(function (x) { return x[1] === 'bitti'; }), suren = o.od.length - biten.length;
    var k = kart('Ek çalışma durumu');
    if (!o.od.length) { k.appendChild(el('p', 'Kayıtlı ek çalışma yok.')); return k; }
    k.appendChild(el('div', { class: 'sira', style: 'gap:12px 28px' }, olcu('Tamamlanan', String(biten.length)), olcu('Süren', String(suren))));
    var sonBiten = biten.map(function (x) { return x[2]; }).filter(Boolean).sort().pop();
    if (sonBiten) k.appendChild(el('p', { class: 'ikincil' }, 'Son tamamlanan ek çalışma: ' + T.trTarih(sonBiten) + '.'));
    // "Takıldım" notu: yalnız öğrenci bu satırı açtıysa özette vardır. Veli ekranında ek çalışma adı yoktur (özet yalnız kimliği taşır).
    if (Array.isArray(o.ot) && o.ot.length) {
      var veliGorur = kim === 'veli' || (kim === 'onizleme' && o.kime === 'v'), yerel = [];
      if (kim === 'onizleme' && !veliGorur) { try { yerel = CM.veri.al('odevler', []) || []; } catch (e) { yerel = []; } }
      var notlu = o.ot.some(function (x) { return x[1]; });
      k.appendChild(el('div', { class: 'yigin sik od-takildi-kutu' }, el('p', el('b', 'Takıldığı çalışma')),
        yazan(kapali && notlu, el('ul', { class: 'madde-liste' }, o.ot.map(function (x, i) {
          var ad = null; yerel.forEach(function (y) { if (y && y.id === x[0]) ad = CM.odevGoster(y).baslik; });
          return el('li', el('b', ad || (veliGorur && o.ot.length > 1 ? 'Ek çalışma ' + (i + 1) : 'Bir ek çalışma')), x[1] ? ': “' + x[1] + '”' : null);
        }))),
        el('p', { class: 'ikincil' }, (o.kime === 'v' ? 'Çocuğunuzun' : 'Öğrencinin') + ' kendi isteğiyle gösterilir' + (notlu ? '; yazdığı kısa nottur.' : '.'))));
    }
    return k;
  }
  function disKart(o) {
    var dk = o.dd[0], od = o.dd[1];
    return kart('Dışarıdan ders', el('div', { class: 'sira', style: 'gap:12px 28px' }, olcu('Haftada', dk > 0 ? T.dkYaz(dk) : '–'), olcu('Bekleyen ödev', String(od))),
      el('p', { class: 'ikincil' }, 'Özel ders, kurs ya da etüt süresidir; çalışma süresine katılmaz. Hoca adı, işlenen konu ve ödevin metni paylaşılmaz.'));
  }
  function zayifKart(o) {
    return kart('Zorlanılan konular',
      el('p', { class: 'ikincil' }, 'Son 30 günde en az 20 soru çözülmüş ve doğru oranı yüzde 50’nin altında kalan konular.'),
      o.zk.length ? el('ul', { class: 'madde-liste' }, o.zk.map(function (x) { return el('li', ui.simge('kitap', { boyut: 20 }), el('span', x)); }))
        : el('p', 'Bu ölçüte giren konu yok.'));
  }

  /* ---------- güçlü yanlar ve ilgi alanları ---------- */
  function gucluKart(o, sen) {
    if (!o || !Array.isArray(o.gy) || !o.gy.length || !CM.paylasim || !CM.paylasim.gyYaz) return null;
    var L = CM.paylasim.gyPaylas(o.gy).map(function (x) { return CM.paylasim.gyYaz(x, !!sen); }).filter(Boolean);
    if (!L.length) return null;
    return kart('Güçlü yanlar',
      el('p', { class: 'ikincil' }, (o.kime === 'v' ? 'Çocuğunuzun' : 'Öğrencinin') + ' kendi çalışma kayıtlarından' + ' çıkan olumlu noktalar. Her cümlenin kanıtı altında yazar; sıralama ya da karşılaştırma yoktur.'),
      el('ul', { class: 'gy-liste' }, L.map(function (x) {
        return el('li', el('b', x.c), el('span', { class: 'ikincil' }, 'Kanıt: ' + x.k));
      })));
  }
  function ilgiKart(o, sen) {
    if (!o || !Array.isArray(o.il) || !o.il.length || !CM.paylasim || !CM.paylasim.ILGI) return null;
    var alanlar = o.il.map(function (k) { return CM.paylasim.ILGI.filter(function (a) { return a.kod === k; })[0]; }).filter(Boolean);
    if (!alanlar.length) return null;
    return kart('İlgi alanları',
      el('p', { class: 'ikincil' }, (o.kime === 'v' ? 'Çocuğunuzun' : 'Öğrencinin') + ' “Kendini tanı” bölümünde en çok ilgi duyduğu alanlar' + (T.gecerli(o.it) ? ' (' + T.trTarih(o.it, { yil: true }) + ')' : '') + '. Puan ya da tanı değildir; ilgi zamanla değişebilir.'),
      el('ul', { class: 'gy-liste' }, alanlar.map(function (a) { return el('li', el('b', a.ad), el('span', { class: 'ikincil' }, sen ? a.s : a.o)); })),
      el('p', { class: 'ikincil' }, 'Bu bir test değil, kendini tanıma aracıdır. Kesin yönlendirme için okulun rehber öğretmeniyle görüşülmesi önerilir.'));
  }

  /* ---------- bu hafta destek isteği ve Pazar 10 dakikası (yalnız veli özeti) ---------- */
  function destekKart(o, kapali) {
    if (!o || o.kime !== 'v' || !CM.paylasim || !CM.paylasim.DESTEK) return null;
    var ad = {}; CM.paylasim.DESTEK.forEach(function (x) { ad[x.kod] = x.ad; });
    var L = (Array.isArray(o.bd) ? o.bd : []).filter(function (k) { return ad[k]; });
    if (!L.length && !o.bn) return null;
    return kart('Çocuğunuz bu hafta şunu istiyor',
      el('p', { class: 'ikincil' }, 'Çocuğunuzun kendi seçtiği, bu hafta sizden isteği olan destekler. Hepsi bir rica ve bir sohbet başlangıcıdır; karar ve konuşma sizindir.'),
      L.length ? el('ul', { class: 'madde-liste' }, L.map(function (k) { return el('li', ui.simge('tik', { boyut: 20 }), el('span', ad[k])); })) : null,
      o.bn ? yazan(kapali, el('p', kapali ? null : el('b', 'Çocuğunuzun notu: '), '“' + o.bn + '”')) : null);
  }
  function pazarKart(o, kapali) {
    if (!o || o.kime !== 'v' || !Array.isArray(o.pz) || !CM.paylasim || !CM.paylasim.PAZAR_SORU) return null;
    var S = CM.paylasim.PAZAR_SORU;
    return kart('Pazar 10 dakikası',
      el('p', { class: 'ikincil' }, 'Çocuğunuzun bu üç soruya yazdığı cevaplar. Puan ya da kıyas yoktur; amaç dinlemektir.'),
      yazan(kapali && o.pz.some(Boolean), el('div', { class: 'yigin' }, S.map(function (s, i) {
        return el('div', { class: 'yigin sik' }, el('b', s), o.pz[i] ? el('p', '“' + o.pz[i] + '”') : el('p', { class: 'ikincil' }, 'Bu soru boş bırakıldı.'));
      }))));
  }

  /* ---------- ana işlev ---------- */
  function ozetCiz(kap, o, sec) {
    var kim = (sec && sec.kim) || 'veli', kapali = !!(sec && sec.ilkKez);
    var kok = el('div', { class: 'yigin genis' });
    if (!o || o.tip !== 'ozet') { kok.appendChild(ui.bilgi('Özet okunamadı.', 'uyari')); kap.appendChild(kok); return kok; }
    kok.appendChild(ustKart(o, kim));
    var gk = gucluKart(o, false), ik = ilgiKart(o, false);
    if (gk) kok.appendChild(gk);
    if (ik) kok.appendChild(ik);
    var dk = destekKart(o, kapali), pk = pazarKart(o, kapali);
    if (dk) kok.appendChild(dk);
    if (pk) kok.appendChild(pk);

    /* Özette olmayan satırların listesi çizilmez (22.12): eksik satır varsa tek cümle yazılır. Öğrencinin ön izlemesi de alıcının göreceğiyle aynıdır. */
    var kartlar = [], eksik = 0, ince = [], genis = [], duzen = kim === 'veli' || kim === 'ogretmen';
    function bolum(alan, fn, yer) {
      if (o[alan] !== undefined && o[alan] !== null) (duzen && yer ? yer : kartlar).push(fn(o));
      else eksik++;
    }
    bolum('ds', dersSureKart);
    bolum('ih', ihmalKart);
    bolum('ko', konuKart);
    bolum('de', denemeKart, genis);
    bolum('ts', testKart, ince);
    bolum('od', function (x) { return odevKart(x, kim, kapali); });
    if (o.dd) kartlar.push(disKart(o));
    if (o.kime === 'o' && kim !== 'veli') bolum('zk', zayifKart);
    if (o.g === undefined) eksik++;
    if (o.dn === undefined) eksik++;

    /* İkili ızgarada boyu çok farklı iki kart yan yana gelince kısa olan yarı boş kalır (öğrencinin ön izlemesi eski düzende kalır):
       kısa "testler" kartı tek kalan kartın yanına geçer ya da ince satır olur; grafik kartı ve tek kalan kart tam genişlikte durur. */
    if (duzen) {
      if (kartlar.length % 2 && ince.length) kartlar.push(ince.shift());
      else if (kartlar.length % 2) kartlar[kartlar.length - 1].classList.add('oz-tam');
      ince.concat(genis).forEach(function (k) { k.classList.add('oz-tam'); });
      kartlar = kartlar.concat(ince, genis);
    }
    if (kartlar.length) kok.appendChild(el('div', { class: 'izgara iki' }, kartlar));
    if (eksik) kok.appendChild(el('p', { class: 'ikincil oz-eksik' }, 'Hangi satırın gideceğine ' + (o.kime === 'v' ? 'çocuğunuz' : 'öğrenci') + ' karar verir. Eksik satır, o konuda bir şey olmadığı anlamına gelmez.'));
    kok.appendChild(el('p', { class: 'ikincil' },
      'Bu özet ' + (o.kime === 'v' ? 'çocuğunuzun' : 'öğrencinin') + ' kendi paylaştığı bilgidir. ' + (T.gecerli(utGun(o)) ? T.trTarih(utGun(o), { yil: true }) + ' tarihli a' : 'A') + 'nlık görüntüdür; kendiliğinden güncellenmez.'));
    kap.appendChild(kok);
    return kok;
  }

  /* ---------- Paylaş / Kopyala / Karekod kutusu ---------- */
  function karekod(metin) {
    var m = CM.qr && typeof CM.qr.matris === 'function' ? CM.qr.matris(metin, { duzey: 'L' }) : null;
    if (!m) return null;
    var n = m.length, kenar = 4, t = n + kenar * 2, yol = '', x, y;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      if (!m[y][x]) continue;
      var bas = x;
      while (x + 1 < n && m[y][x + 1]) x++;
      var uz = x - bas + 1;
      yol += 'M' + (bas + kenar) + ' ' + (y + kenar) + 'h' + uz + 'v1h-' + uz + 'z';
    }
    return ui.svgEl('svg', { viewBox: '0 0 ' + t + ' ' + t, 'shape-rendering': 'crispEdges', role: 'img', 'aria-label': 'Paylaşım bağlantısının karekodu', style: 'width:100%;height:auto;display:block' },
      ui.svgEl('rect', { width: t, height: t, fill: '#fff' }), ui.svgEl('path', { fill: '#000', d: yol }));
  }
  /* paylasKutu({baglanti, baslik, metin, siz:true (veli/öğretmen dili), ne:'öneriyi' (karekod uyarısındaki nesne; varsayılan 'özeti'), alici:'ogretmen', eylemde(tur)})
     alici:'ogretmen' (öğrencinin öğretmen özeti): telefonun paylaşma penceresi (kişiler, mesajlaşma uygulamaları) HİÇ açılmaz; ana düğme "Bağlantıyı kopyala"dır. */
  function paylasKutu(s) {
    var siz = !!s.siz, sistemPaylas = !!navigator.share && s.alici !== 'ogretmen', haberVer = function (tur) { if (s.eylemde) { try { s.eylemde(tur); } catch (e) { /* yok say */ } } };
    var girdi = el('input', { type: 'text', class: 'girdi', readOnly: true, value: s.baglanti, 'aria-label': 'Paylaşım bağlantısı', spellcheck: 'false',
      onfocus: function () { try { this.select(); } catch (e) { /* yok say */ } } });
    var durum = el('p', { class: 'ikincil', role: 'status', 'aria-live': 'polite' });
    var qrKap = el('div', { class: 'yigin', hidden: true, style: 'justify-items:center' });
    var qrDugme = ui.dugme('Karekod göster', { tur: 'ikinci', simge: 'telefon', tikla: function () {
      if (!qrKap.hidden) { qrKap.hidden = true; qrDugme.lastChild.nodeValue = 'Karekod göster'; qrDugme.setAttribute('aria-expanded', 'false'); return; }
      if (!qrKap.firstChild) {
        var svg = karekod(s.baglanti);
        if (svg) {
          qrKap.appendChild(el('div', { style: 'width:100%;min-width:min(280px,100%);max-width:360px;padding:8px;background:#fff;border-radius:12px;border:1px solid var(--cizgi)' }, svg));
          qrKap.appendChild(el('p', { class: 'ikincil', style: 'text-align:center' }, 'Karekod okunmazsa bağlantıyı ' + (siz ? 'gönderin.' : 'kopyalayıp yukarıda yazan yoldan ilet.') + ' Ekrandaki karekodu gören herkes ' + (s.ne || 'özeti') + ' okuyabilir.'));
        } else {
          qrKap.appendChild(ui.bilgi('Bu bağlantı karekoda sığmıyor. Bağlantıyı ' + (siz ? 'kopyalayıp gönderebilirsiniz.' : 'kopyalayıp yukarıda yazan yoldan ilet.'), 'uyari'));
        }
      }
      qrKap.hidden = false; qrDugme.lastChild.nodeValue = 'Karekodu gizle'; qrDugme.setAttribute('aria-expanded', 'true');
      haberVer('karekod');
    } });
    qrDugme.setAttribute('aria-expanded', 'false');
    var dugmeler = el('div', { class: 'dugmeler' });
    if (sistemPaylas) {
      dugmeler.appendChild(ui.dugme('Paylaş', { tur: 'ana', simge: 'paylas', tikla: function () {
        try {
          navigator.share({ title: s.baslik || 'Masadayım', text: s.metin || '', url: s.baglanti }).then(function () { haberVer('paylas'); }, function () { /* vazgeçildi */ });
        } catch (e) { durum.textContent = 'Paylaşım penceresi açılamadı; bağlantıyı ' + (siz ? 'kopyalayabilirsiniz.' : 'kopyalayabilirsin.'); }
      } }));
    }
    dugmeler.appendChild(ui.dugme('Bağlantıyı kopyala', { tur: sistemPaylas ? 'ikinci' : 'ana', simge: 'baglanti', tikla: function () {
      ui.kopyala(s.baglanti).then(function (tamam) {
        if (tamam) { durum.textContent = 'Bağlantı kopyalandı.'; haberVer('kopyala'); return; }
        try { girdi.focus(); girdi.select(); } catch (e) { /* yok say */ }
        durum.textContent = 'Kendiliğinden kopyalanamadı. Bağlantı seçildi; elle ' + (siz ? 'kopyalayabilirsiniz.' : 'kopyalayabilirsin.');
      });
    } }));
    dugmeler.appendChild(qrDugme);
    return el('div', { class: 'yigin' }, dugmeler, durum, qrKap, ui.alan('Bağlantı', girdi));
  }

  ozetCiz.SATIRLAR = SATIRLAR;
  ozetCiz.ASLA = ASLA;
  ozetCiz.utGun = utGun;
  ozetCiz.haftaAd = haftaAd;
  ozetCiz.toplamDk = toplamDk;
  ozetCiz.durum = durum;
  ozetCiz.paylasKutu = paylasKutu;
  ozetCiz.gucluKart = gucluKart;
  ozetCiz.ilgiKart = ilgiKart;
  ozetCiz.destekKart = destekKart;
  ozetCiz.pazarKart = pazarKart;
  CM.ozetCiz = ozetCiz;
  CM.ozetCiz.netNotu = netNotu;
})();
