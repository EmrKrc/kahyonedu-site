/* Kahyon Çalışma Masası · CM.sinav — sınav verisi (veri/sinavlar.json, veri/konular.json) ve çalışma özetleri.
   Sayı uydurulmaz: dosyada null olan alan burada da null kalır. Sözleşme: Ogrenci/mimari.md §3. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var sinavVeri = null, konuVeri = null, yukSoz = null;
  var altVeri = null, altSoz = null, altSurum = 0, altSon = 0;   // veri/oabt-alt.json (ÖABT çalışma alt konuları): yalnız gerektiğinde iner
  var onbellek = { son: null, konu: null, alt: null };

  function T() { return CM.ui.tarih; }
  function bul(L, kod) { var i; if (!L) return null; for (i = 0; i < L.length; i++) if (L[i] && L[i].kod === kod) return L[i]; return null; }
  function sayiMi(x) { return typeof x === 'number' && isFinite(x); }
  function profilAl(p) { return p || CM.veri.al('profil', {}) || {}; }

  function getir(ad) {
    return fetch(CM.KOK + 'veri/' + ad, { credentials: 'same-origin' }).then(function (y) {
      if (!y.ok) throw new Error(ad + ' okunamadı (' + y.status + ')');
      return y.json();
    });
  }

  var S = CM.sinav = {
    hazir: false,       // sinavlar.json yüklendi
    konuHazir: false,   // konular.json yüklendi
    hata: null,         // sinavlar.json yüklenemediyse kısa neden

    /* Promise<{sinav:bool, konu:bool}> — reddetmez; eksik dosyada ilgili bayrak false kalır. */
    yukle: function () {
      if (yukSoz) return yukSoz;
      var a = getir('sinavlar.json').then(function (v) {
        if (!v || !Array.isArray(v.programlar)) throw new Error('sinavlar.json biçimi beklenen gibi değil');
        sinavVeri = v; S.hazir = true; S.hata = null;
      }).catch(function (e) { sinavVeri = null; S.hazir = false; S.hata = String(e && e.message || e); });
      var b = getir('konular.json').then(function (v) {
        if (!v || !v.dersler || typeof v.dersler !== 'object') throw new Error('konular.json biçimi beklenen gibi değil');
        konuVeri = v; S.konuHazir = true;
      }).catch(function () { konuVeri = null; S.konuHazir = false; });
      yukSoz = Promise.all([a, b]).then(function () {
        onbellek.konu = null;
        // AGS'de ÖABT alanı seçiliyse alt konu dosyası arkada (beklenmeden) indirilir; inmezse hiçbir şey değişmez.
        try { var pr = CM.veri && CM.veri.al ? CM.veri.al('profil', {}) : null; if (pr && pr.program === 'ags' && pr.brans) S.altYukle(); } catch (e) { /* yok say */ }
        return { sinav: S.hazir, konu: S.konuHazir };
      });
      return yukSoz;
    },
    /* Yükleme başarısız olduysa yeniden denemek için. */
    yenidenYukle: function () { yukSoz = null; return S.yukle(); },

    veri: function () { return sinavVeri; },
    konuVerisi: function () { return konuVeri; },

    /* ---- ÖABT çalışma alt konuları (veri/oabt-alt.json) ----
       Resmî konu ağacına KARIŞMAZ: konuAgaci / konuOzet / paylaşım özeti yalnız resmî başlıkları sayar; ilerleme yüzdesi buradan etkilenmez.
       Dosya iner (ve service worker'ın çalışma önbelleğine girer) yalnız ÖABT dersi açılınca ya da ÖABT alanı seçiliyken; inemezse false döner. */
    altHazir: false,
    altYukle: function () {
      if (altVeri) return Promise.resolve(true);
      if (altSoz) return altSoz;
      if (altSon && Date.now() - altSon < 30000) return Promise.resolve(false);   // inemediyse 30 sn içinde yeniden denenmez
      altSon = Date.now();
      altSoz = getir('oabt-alt.json').then(function (v) {
        if (!v || !v.dersler || typeof v.dersler !== 'object') throw new Error('oabt-alt.json biçimi beklenen gibi değil');
        altVeri = v; S.altHazir = true; altSurum++; onbellek.alt = null; return true;
      }).catch(function () { return false; }).then(function (ok) { altSoz = null; return ok; });
      return altSoz;
    },
    altSurum: function () { return altSurum; },
    /* Bir resmî başlığın altındaki gruplar: [{b:ad|null, k:'masa'|'kilavuz', etiket, konular:[{id, ad}]}]; yoksa []. */
    altGruplar: function (dersKod, anaId) {
      var d = altVeri && altVeri.dersler[dersKod], L = d && d.ana ? d.ana[anaId] : null, et = altVeri && altVeri.etiketler || {};
      if (!Array.isArray(L)) return [];
      return L.map(function (g) {
        return { b: g.b || null, k: g.k === 'kilavuz' ? 'kilavuz' : 'masa', etiket: et[g.k] || (g.k === 'kilavuz' ? 'Kılavuzda adı geçen' : 'Hazırlık için eklediğimiz'),
          konular: (g.konular || []).map(function (x) { return { id: x[0], ad: x[1], alt: true }; }) };
      });
    },
    /* Alt konu kimliğinden {id, ad, ders, dersAd, unite:'Çalışma alt konuları', ana, alt:true} ya da null. */
    altKonu: function (id) {
      if (!altVeri) return null;
      if (!onbellek.alt) {
        var m = Object.create(null);
        Object.keys(altVeri.dersler).forEach(function (dk) {
          var d = altVeri.dersler[dk], an = d && d.ana || {}, dad = (konuVeri && konuVeri.dersler[dk] && konuVeri.dersler[dk].ad) || dk;
          Object.keys(an).forEach(function (a) { (an[a] || []).forEach(function (g) { (g.konular || []).forEach(function (x) { m[x[0]] = { id: x[0], ad: x[1], ders: dk, dersAd: dad, unite: 'Çalışma alt konuları', ana: a, alt: true }; }); }); });
        });
        onbellek.alt = m;
      }
      return onbellek.alt[id] || null;
    },
    /* Aktif derslerin alt konuları (yalnız ÖABT dersleri; dosya inmediyse boş). */
    altTum: function () {
      var L = [];
      if (!altVeri) return L;
      S.dersler().forEach(function (d) {
        var o = altVeri.dersler[d.kod]; if (!o || !o.ana) return;
        Object.keys(o.ana).forEach(function (a) { (o.ana[a] || []).forEach(function (g) { (g.konular || []).forEach(function (x) { L.push({ id: x[0], ad: x[1], ders: d.kod, dersAd: d.ad, unite: 'Çalışma alt konuları', ozel: false, alt: true }); }); }); });
      });
      return L;
    },
    programlar: function () { return sinavVeri ? sinavVeri.programlar : []; },
    /* Yalnız GÖSTERİM sırası (seçiciler): KPSS · YKS · LGS · ALES · DGS · YDS · AGS · MSÜ. Kayıtlı kod ve veri sırası değişmez. */
    siraliProgramlar: function () {
      var SIRA = ['kpss-lisans', 'kpss-onlisans', 'kpss-ortaogretim', 'kpss-a', 'yks', 'lgs', 'ales', 'dgs', 'yds', 'ags', 'msu'], L = S.programlar().slice();
      function s(p) { var i = SIRA.indexOf(p.kod); return i < 0 ? 99 : i; }
      return L.map(function (p, i) { return { p: p, i: i }; }).sort(function (a, b) { return (s(a.p) - s(b.p)) || (a.i - b.i); }).map(function (x) { return x.p; });
    },
    program: function (kod) { return bul(S.programlar(), kod); },

    /* Profildeki programın alan/branşa göre süzülmüş hâli. Program seçilmemişse ya da veri yoksa null. */
    aktif: function (profil) {
      profil = profilAl(profil);
      var p = S.program(profil.program);
      if (!p) return null;
      var alan = p.alanlar ? bul(p.alanlar, profil.alan) : null;
      // Branş testleri (AGS-ÖABT tek branş: profil.brans · KPSS-A alan testleri çoklu: profil.alanTestleri):
      // oturum listesinde hepsi durur, yalnız öğrencinin seçtikleri geçerlidir.
      var bransTest = {}, seciliBrans = {}, secilenBrans = [];
      (p.branslar || []).forEach(function (b) { if (b && b.kod) bransTest[b.testKod || b.kod] = b; });
      [profil.brans].concat(profil.alanTestleri || []).forEach(function (k) {
        var b = k ? bul(p.branslar, k) : null;
        if (b && !seciliBrans[b.kod]) { seciliBrans[b.kod] = true; secilenBrans.push(b); }
      });
      var oturumlar = (p.oturumlar || []).filter(function (o) {
        return !alan || !Array.isArray(alan.oturumlar) || alan.oturumlar.indexOf(o.kod) >= 0;
      }).map(function (o) {
        var hepsi = (o.testler || []).filter(function (t) { return !bransTest[t.kod] || seciliBrans[bransTest[t.kod].kod]; }), secili = hepsi;
        if (alan && Array.isArray(alan.testler) && alan.testler.length) {
          // Alanın test listesi bu oturumun testlerinden en az birini anıyorsa süz; hiç anmıyorsa oturumun hepsi geçerli.
          var anilan = hepsi.filter(function (t) { return alan.testler.indexOf(t.kod) >= 0; });
          if (anilan.length) secili = anilan;
        }
        return { kod: o.kod, ad: o.ad, sure: sayiMi(o.sure) ? o.sure : null, testler: secili };
      }).filter(function (o) { return o.testler.length > 0; });
      var testler = [], dersler = [], gorulen = {};
      oturumlar.forEach(function (o) {
        o.testler.forEach(function (t) {
          testler.push({ kod: t.kod, ad: t.ad, soru: sayiMi(t.soru) ? t.soru : null, oturum: o.kod, oturumAd: o.ad });
          var L = Array.isArray(t.dersler) && t.dersler.length ? t.dersler : [{ kod: t.kod, ad: t.ad, soru: t.soru }];
          // Soru sayısı kılavuzda ders ders verilmemişse (null), testin kalan sorusu bu derslere eşit bölünerek
          // yalnız "pay" tahmini için kullanılır; d.soru null kalır, d.payBilinen false olur.
          var bilinenTop = 0, bilinmeyen = 0;
          L.forEach(function (d) {
            var x = d ? (sayiMi(d.soru) ? d.soru : (sayiMi(d.yuzde) && sayiMi(t.soru) ? t.soru * d.yuzde / 100 : null)) : null;
            if (x == null) bilinmeyen++; else bilinenTop += x;
          });
          var tahmin = bilinmeyen && sayiMi(t.soru) && t.soru > bilinenTop ? (t.soru - bilinenTop) / bilinmeyen : null;
          L.forEach(function (d) {
            if (!d || !d.kod) return;
            var soru = sayiMi(d.soru) ? d.soru : (sayiMi(d.yuzde) && sayiMi(t.soru) ? t.soru * d.yuzde / 100 : null);
            if (gorulen[d.kod]) { if (soru != null && gorulen[d.kod].soru != null) gorulen[d.kod].soru += soru; return; }
            var k = { kod: d.kod, ad: d.ad || d.kod, test: t.kod, testAd: t.ad, oturum: o.kod, soru: soru, yuzde: sayiMi(d.yuzde) ? d.yuzde : null, brans: !!bransTest[t.kod], _tahmin: soru == null ? tahmin : null };
            gorulen[d.kod] = k; dersler.push(k);
          });
        });
      });
      // Oturum listesinde testi bulunmayan seçili branş da ders olarak eklenir.
      secilenBrans.forEach(function (b) {
        var dk = b.dersKod || b.kod;
        if (gorulen[dk]) return;
        var d = { kod: dk, ad: b.ad, test: b.testKod || b.kod, testAd: b.ad, oturum: b.oturum || null, soru: sayiMi(b.soru) ? b.soru : null, yuzde: null, brans: true, _tahmin: null };
        gorulen[dk] = d; dersler.push(d);
      });
      // Aynı adı taşıyan dersler (TYT Fizik / AYT Fizik, AGS Tarih / ÖABT Tarih) oturumun kısa adıyla ayrılır.
      var adSay = {}, otAd = {};
      oturumlar.forEach(function (o) { otAd[o.kod] = String(o.ad || '').split(' · ')[0].split(' – ')[0].trim(); });
      dersler.forEach(function (d) { adSay[d.ad] = (adSay[d.ad] || 0) + 1; });
      var adlar = dersler.map(function (d) { return d.ad; });      // “Matematik”, listede “Temel Matematik” de varken hangisi olduğunu söylemez: o da oturum adını alır
      dersler.forEach(function (d) { d.yalinAd = d.ad; if ((adSay[d.ad] > 1 || adlar.some(function (a) { return a !== d.yalinAd && a.slice(-d.yalinAd.length - 1) === ' ' + d.yalinAd; })) && otAd[d.oturum] && d.ad.indexOf(otAd[d.oturum]) !== 0) d.ad = otAd[d.oturum] + ' ' + d.ad; });
      // pay: sınavdaki soru payı (0–1). Soru sayısı bilinen derste payBilinen=true; bilinmeyende tahmin (yukarıda) ya da ortalama.
      var bilinen = dersler.filter(function (d) { return d.soru != null && d.soru > 0; });
      var ort = bilinen.length ? bilinen.reduce(function (a, d) { return a + d.soru; }, 0) / bilinen.length : 1;
      var toplam = 0;
      dersler.forEach(function (d) { d._agirlik = d.soru != null && d.soru > 0 ? d.soru : (d._tahmin || ort); toplam += d._agirlik; });
      dersler.forEach(function (d) {
        d.payBilinen = d.soru != null && d.soru > 0;
        d.pay = toplam > 0 ? d._agirlik / toplam : (dersler.length ? 1 / dersler.length : 0);
        delete d._agirlik; delete d._tahmin;
      });
      return {
        program: p, alan: alan, alanGerekli: !!(p.alanlar && p.alanlar.length && !alan),
        oturumlar: oturumlar, testler: testler, dersler: dersler, branslar: secilenBrans,
        kural: sayiMi(p.yanlisGoturur) ? p.yanlisGoturur : null
      };
    },

    /* Aktif ders listesi: [{kod, ad, test, testAd, oturum, soru, yuzde, pay, payBilinen, brans}] */
    dersler: function (profil) { var a = S.aktif(profil); return a ? a.dersler : []; },
    /* Kutulardaki örnek yazılar öğrencinin kendi sınavından ("LGS Matematik"); sınav seçilmemişse sınav adı geçmez ("Matematik"). */
    ornekDers: function () {
      var a = null; try { a = S.aktif(); } catch (e) { a = null; }
      if (!a) return 'Matematik';
      var ad = /^kpss/.test(a.program.kod) ? 'KPSS' : (a.program.kisaAd || a.program.ad), L = a.dersler || [];
      var d = L.filter(function (x) { return /matematik/i.test(x.ad || ''); })[0] || L.filter(function (x) { return String(x.ad || '').length <= 20; })[0];
      return d ? ad + ' ' + (/matematik/i.test(d.ad) ? 'Matematik' : d.ad) : ad;
    },

    /* Ders adı: önce aktif program, sonra konular.json, sonra bütün programlar (eski kayıtlar için). Bulunamazsa null. */
    dersAd: function (kod) {
      if (!kod) return null;
      var d = bul(S.dersler(), kod); if (d) return d.ad;
      if (konuVeri && konuVeri.dersler[kod] && konuVeri.dersler[kod].ad) return konuVeri.dersler[kod].ad;
      var ad = null;
      S.programlar().some(function (p) {
        (p.oturumlar || []).some(function (o) {
          return (o.testler || []).some(function (t) {
            if (t.kod === kod) { ad = t.ad; return true; }
            var x = bul(t.dersler, kod); if (x) { ad = x.ad; return true; }
            return false;
          });
        });
        if (!ad) (p.branslar || []).some(function (b) { if ((b.dersKod || b.kod) === kod) { ad = b.ad; return true; } return false; });
        return !!ad;
      });
      return ad;
    },

    /* Net: kural = kaç yanlış bir doğruyu götürür (3, 4; 0/null → yanlış götürmez). Verilmezse aktif programın kuralı. */
    /* Ücretsiz resmî kaynaklar (tek liste: Konular ve Kaynak kitaplarım aynısını gösterir) → [{ad, adres, not}]. Yalnız bağlantı; masa oradan veri almaz. */
    resmiKaynaklar: function (kod) {
      var P = null, L = []; try { P = kod ? S.program(kod) : null; } catch (e) { P = null; }
      var ks = (P && P.kaynaklar) || {}, cik = typeof ks.cikmisSorular === 'string' && /^https:\/\//.test(ks.cikmisSorular) ? ks.cikmisSorular : null, okul = kod === 'lgs' || kod === 'yks' || kod === 'msu';
      if (okul) {
        L.push({ ad: 'MEBİ (MEB’in ücretsiz platformu)', adres: 'https://mebi.eba.gov.tr/', not: 'Ders ve konu çalışması için Millî Eğitim Bakanlığı’nın kendi sitesi.' });
        L.push({ ad: 'MEB Ölçme, Değerlendirme ve Sınav Hizmetleri', adres: 'https://odsgm.meb.gov.tr/', not: 'Kazanım testleri ve örnek sorular.' });
      }
      if (cik) L.push({ ad: (kod === 'lgs' ? 'MEB' : 'ÖSYM') + ' · çıkmış sorular ve cevap anahtarları', adres: cik, not: 'Geçmiş sınav soruları kurumun kendi sayfasında yayımlanır.' });
      if (!L.length) L.push({ ad: 'ÖSYM ana sayfası', adres: 'https://www.osym.gov.tr/', not: 'Resmî duyurular ve sınav soruları.' });
      if (kod === 'ags') L.push({ ad: 'Millî Eğitim Bakanlığı', adres: 'https://www.meb.gov.tr/', not: 'Resmî duyurular.' });
      return L;
    },
    net: function (d, y, kural) {
      d = +d || 0; y = +y || 0;
      if (kural === undefined) { var a = S.aktif(); kural = a ? a.kural : null; }
      var n = kural ? d - y / kural : d;
      return Math.round(n * 100) / 100;
    },

    /* Sıradaki sınav tarihi.
       {tarih:'ISO'|null, gun:sayı|null, ad, elle:bool, durum:'resmi'|'elle'|'aciklanmadi'|'yok', kaynak, not, digerleri:[{ad,tarih}]} */
    siradakiTarih: function (profil) {
      profil = profilAl(profil);
      var t = T(), bugun = t.bugun(), p = S.program(profil.program);
      var bos = { tarih: null, gun: null, ad: null, elle: false, durum: 'yok', kaynak: null, not: null, digerleri: [] };
      var resmi = p ? (p.tarihler || []).filter(function (x) { return x && typeof x.tarih === 'string'; }).slice().sort(function (a, b) { return a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : 0; }) : [];
      // Alan seçildiyse yalnız o alanın oturumlarına ait tarihler (tarih kaydında "oturumlar" varsa).
      var akt = p ? S.aktif(profil) : null, otKod = akt ? akt.oturumlar.map(function (o) { return o.kod; }) : [];
      if (akt && akt.alan) resmi = resmi.filter(function (x) {
        return !Array.isArray(x.oturumlar) || !x.oturumlar.length || x.oturumlar.some(function (k) { return otKod.indexOf(k) >= 0; });
      });
      var gelecek = resmi.filter(function (x) { return x.tarih >= bugun; });
      var digerleri = gelecek.map(function (x) { return { ad: x.ad, tarih: x.tarih }; });
      var secili = profil.sinavTarihi;
      if (typeof secili === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(secili) && secili >= bugun) {
        var kayit = null;
        resmi.forEach(function (x) { if (!kayit && x.tarih === secili) kayit = x; });
        return { tarih: secili, gun: t.gunFark(secili, bugun), ad: kayit ? kayit.ad : null, elle: !kayit, durum: kayit ? 'resmi' : 'elle', kaynak: kayit ? (kayit.kaynak || null) : null, not: null, digerleri: digerleri };
      }
      if (!p) return bos;
      if (gelecek.length) {
        var ilk = gelecek[0];
        return { tarih: ilk.tarih, gun: t.gunFark(ilk.tarih, bugun), ad: ilk.ad, elle: false, durum: 'resmi', kaynak: ilk.kaynak || null, not: null, digerleri: digerleri };
      }
      bos.durum = 'aciklanmadi';
      bos.not = p.durumNotu || 'Sınav tarihi henüz açıklanmadı; açıklanınca eklenecek.';
      return bos;
    },

    /* Oturum türleri: yalnız tarih kayıtlarında "tur" olan sınavda (YDS: kâğıt sınav 'yds', bilgisayarda yapılan 'e-yds'). Her türün sıradaki İLK tarihi.
       [{tur, ana:bool, sayilan:bool, ad, tarih, gun}] · ana: türün adı sınavın koduyla aynı (kâğıt sınav) · sayilan: geri sayımın (siradakiTarih) o an saydığı tür.
       Türü olmayan sınavda boş dizi. Yalnız okur; profil ve kayıt değişmez. */
    turTarihleri: function (profil) {
      profil = profilAl(profil);
      var t = T(), bugun = t.bugun(), p = S.program(profil.program), L = [], gor = {};
      if (!p) return L;
      var hepsi = (p.tarihler || []).filter(function (x) { return x && typeof x.tarih === 'string' && typeof x.tur === 'string' && x.tur && x.tarih >= bugun; })
        .sort(function (a, b) { return a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : 0; });
      if (!hepsi.length) return L;
      var st = S.siradakiTarih(profil), sayilan = null;
      if (st.tarih && !st.elle) hepsi.forEach(function (x) { if (sayilan === null && x.tarih === st.tarih && x.ad === st.ad) sayilan = x.tur; });
      hepsi.forEach(function (x) {
        if (gor[x.tur]) return; gor[x.tur] = 1;
        L.push({ tur: x.tur, ana: x.tur === p.kod, sayilan: x.tur === sayilan, ad: x.ad, tarih: x.tarih, gun: t.gunFark(x.tarih, bugun) });
      });
      return L.length > 1 ? L : [];
    },

    /* Ders konu ağacı (öğrencinin eklediği konular sonda, gizledikleri çıkarılmış). Yoksa null.
       {ad, kaynak, kaynakNotu, uniteler:[{ad, konuKaynagi, konular:[{id, ad, ozel}]}]} */
    konuAgaci: function (dersKod, secenek) {
      var kaynak = konuVeri && konuVeri.dersler[dersKod];
      var ozel = (CM.veri.al('ozelKonular', []) || []).filter(function (k) { return k && k.ders === dersKod; });
      if (!kaynak && !ozel.length) return null;
      var gizli = secenek && secenek.gizliDahil ? [] : (CM.veri.al('gizliKonular', []) || []);
      var agac = {
        ad: kaynak ? kaynak.ad : S.dersAd(dersKod), kaynak: kaynak ? (kaynak.kaynak || null) : null, kaynakNotu: kaynak ? (kaynak.kaynakNotu || null) : null,
        uniteler: (kaynak ? kaynak.uniteler || [] : []).map(function (u) {
          return {
            ad: u.ad, konuKaynagi: u.konuKaynagi || null,
            konular: (u.konular || []).filter(function (k) { return gizli.indexOf(k.id) < 0; }).map(function (k) { return { id: k.id, ad: k.ad, ozel: false, yuzde: sayiMi(k.yuzde) ? k.yuzde : null }; })
          };
        })
      };
      if (ozel.length) agac.uniteler.push({ ad: 'Kendi eklediklerin', konuKaynagi: 'ozel', konular: ozel.map(function (k) { return { id: k.id, ad: k.ad, ozel: true }; }) });
      return agac;
    },

    /* Aktif derslerin bütün konuları: [{id, ad, ders, dersAd, unite, ozel}] */
    tumKonular: function () {
      var L = [];
      S.dersler().forEach(function (d) {
        var a = S.konuAgaci(d.kod); if (!a) return;
        a.uniteler.forEach(function (u) { u.konular.forEach(function (k) { L.push({ id: k.id, ad: k.ad, ders: d.kod, dersAd: d.ad, unite: u.ad, ozel: k.ozel }); }); });
      });
      return L;
    },

    /* Konu kimliğinden konu: {id, ad, ders, dersAd, unite} ya da null (bütün derslerde aranır). */
    konu: function (id) {
      if (!onbellek.konu) {
        var m = Object.create(null);                      // düz nesne "constructor" gibi adlara da değer döndürür
        if (konuVeri) Object.keys(konuVeri.dersler).forEach(function (dk) {
          var d = konuVeri.dersler[dk];
          (d.uniteler || []).forEach(function (u) { (u.konular || []).forEach(function (k) { m[k.id] = { id: k.id, ad: k.ad, ders: dk, dersAd: d.ad, unite: u.ad }; }); });
        });
        onbellek.konu = m;
      }
      if (onbellek.konu[id]) return onbellek.konu[id];
      var ak = S.altKonu(id); if (ak) return ak;
      var o = null;
      (CM.veri.al('ozelKonular', []) || []).some(function (k) { if (k.id === id) { o = { id: k.id, ad: k.ad, ders: k.ders, dersAd: S.dersAd(k.ders), unite: 'Kendi eklediklerin' }; return true; } return false; });
      return o;
    },

    /* ---------- çalışma özetleri (gunler + testler) ---------- */

    /* Bir günün toplam dakikası. */
    gunDk: function (iso) { var g = (CM.veri.al('gunler', {}) || {})[iso]; return g && g.dk > 0 ? g.dk : 0; },

    /* Dersin son çalışıldığı gün ('ISO') ya da null: çalışma oturumları ve test kayıtlarından. */
    sonCalisma: function (dersKod) {
      if (!onbellek.son) {
        var m = {}, gunler = CM.veri.al('gunler', {}) || {};
        Object.keys(gunler).forEach(function (iso) {
          ((gunler[iso] || {}).oturumlar || []).forEach(function (o) { if (o && o.ders && o.dk > 0 && (!m[o.ders] || m[o.ders] < iso)) m[o.ders] = iso; });
        });
        (CM.veri.al('testler', []) || []).forEach(function (t) {
          var iso = t && typeof t.tarih === 'string' ? t.tarih.slice(0, 10) : null;
          if (iso && t.ders && (!m[t.ders] || m[t.ders] < iso)) m[t.ders] = iso;
        });
        onbellek.son = m;
      }
      return onbellek.son[dersKod] || null;
    },

    /* Bir haftanın özeti (hb = haftanın Pazartesi'si, verilmezse bu hafta).
       {hb, toplam, gunler:[7 sayı Pzt..Paz], dersler:{dersKod:dk}, calisilanGun} */
    haftaDk: function (hb) {
      var t = T(); hb = hb || t.haftaBasi(t.bugun());
      var gunler = CM.veri.al('gunler', {}) || {}, o = { hb: hb, toplam: 0, gunler: [], dersler: {}, calisilanGun: 0 }, i;
      for (i = 0; i < 7; i++) {
        var g = gunler[t.ekle(hb, i)], dk = g && g.dk > 0 ? g.dk : 0;
        o.gunler.push(dk); o.toplam += dk; if (dk > 0) o.calisilanGun++;
        ((g || {}).oturumlar || []).forEach(function (x) { if (x && x.dk > 0) { var k = x.ders || '_genel'; o.dersler[k] = (o.dersler[k] || 0) + x.dk; } });
      }
      return o;
    },

    /* Takvim satırında sınavın adı. Aynı sınavın oturumları tek başvuruyu paylaşır: kısa ad (YKS). Programın ayrı başvurulu birden çok sınavı varsa
       kendi adı (e-YDS 2027/2 İngilizce): dört satır aynı adı taşımaz. alan: 'basvuru' | 'gecBasvuru' | 'sonuc'. */
    tarihAdi: function (prog, x, alan) {
      var kisa = prog && (prog.kisaAd || prog.ad) || 'Sınav', say = {}, n = 0;
      function gun(y) { var v = y && y[alan]; return Array.isArray(v) ? v[0] : v; }
      ((prog && prog.tarihler) || []).forEach(function (y) { var g = gun(y); if (g) { if (!say[g]) { say[g] = 0; n++; } say[g]++; } });
      return n > 1 && x.ad && say[gun(x)] === 1 ? x.ad : kisa;
    },

    /* Bir gün dinlenme günü mü: 'tarih' (tek seferlik) | 'hafta' (her hafta) | '' */
    dinlenmeMi: function (iso) {
      var d = CM.veri.al('dinlenme', {}) || {};
      if ((d.tarihler || []).indexOf(iso) >= 0) return 'tarih';
      if ((d.haftaGunleri || []).indexOf(T().cozumle(iso).getDay()) >= 0) return 'hafta';
      return '';
    }
  };

  // Kayıt değişince özet önbelleğini bırak.
  if (CM.veri && CM.veri.dinle) CM.veri.dinle(function (ad) { if (ad === 'gunler' || ad === 'testler' || ad === '*') onbellek.son = null; });
})();
