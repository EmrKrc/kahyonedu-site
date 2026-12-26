/* Kahyon Çalışma Masası · Tekrar ekranı — aralıklı tekrar (FSRS-5, js/ogrenci/fsrs.js; 12.12'den önce sabit merdiven 1-3-7-14-30 gün).
   İki parça: (1) CM.takip.hesap = saf işlevler (tarih ve kural hesabı; CM.veri/CM.sinav'a dokunmaz, birim denemesi
   _deneme/takip-tekrar.html), (2) ekran ve kayıt işlemleri.
   Konu kaydı: konular[id] = {d:0|1|2, b:0..5, son:'ISO', sonraki:'ISO'|null, f:{s,z,n,l} (FSRS kartı; eski kayıtta yok), el:1 (elle pekişti), o:{önceki kayıt}}.
   Dört değerlendirme: 1 Unuttum · 2 Zor · 3 İyi · 4 Kolay. b = önerilen aralığın 3/7/14/30/60 gün eşiklerinden kaçını geçtiği; b 5 olunca konu pekişir.
   Eski kayıtlar bozulmaz: f yoksa kart, eski basamaktan türetilir. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var takip = CM.takip = CM.takip || {};

  /* ════════ 1. saf hesap ════════ */
  var MERDIVEN = [1, 3, 7, 14, 30], SON = MERDIVEN.length;
  var BANT = ['aralık 1–2 gün', 'aralık 3–6 gün', 'aralık 7–13 gün', 'aralık 14–29 gün', 'aralık 30–59 gün'];   // FSRS önerisine göre kalıcılık bantları
  function iki(n) { return ('0' + n).slice(-2); }
  function coz(iso) { var p = String(iso).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function isoYaz(d) { return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate()); }
  function ekle(iso, gun) { var d = coz(iso); d.setDate(d.getDate() + gun); return isoYaz(d); }
  function fark(a, b) { var x = coz(a), y = coz(b); return Math.round((Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) - Date.UTC(y.getFullYear(), y.getMonth(), y.getDate())) / 864e5); }
  function sayiMi(x) { return typeof x === 'number' && isFinite(x); }
  function basamak(k) { var b = k ? Math.round(+k.b) : 0; return isFinite(b) ? Math.max(0, Math.min(SON, b)) : 0; }

  var H = takip.hesap = {
    MERDIVEN: MERDIVEN, SON: SON, ekle: ekle, fark: fark, basamak: basamak,

    /* Basamağın aralığı. kalan = sınava kalan gün (bilinmiyorsa null → sınır yok).
       Kural: aralık, sınava kalan günün beşte birini geçmez; sınava 14 günden az kala (sonDonem) uzun aralık açılmaz.
       → {gun, taban, tavan|null, kisildi, sonDonem} */
    aralik: function (b, kalan) {
      var taban = MERDIVEN[Math.max(0, Math.min(SON - 1, Math.round(+b) || 0))], gun = taban, tavan = null, sonDonem = false;
      if (sayiMi(kalan) && kalan >= 0) {
        tavan = Math.max(1, Math.floor(kalan / 5));
        if (kalan < 14) { sonDonem = true; tavan = Math.min(tavan, 3); }
        gun = Math.min(taban, tavan);
      }
      return { gun: gun, taban: taban, tavan: tavan, kisildi: gun < taban, sonDonem: sonDonem };
    },

    /* Dinlenme gününe düşen tarih, dinlenme olmayan ilk güne kayar. dinlenmeMi(iso) → doğruysa dinlenme. */
    kaydir: function (iso, dinlenmeMi) {
      var i = 0;
      if (typeof dinlenmeMi !== 'function') return iso;
      while (i < 30 && dinlenmeMi(iso)) { iso = ekle(iso, 1); i++; }
      return iso;
    },

    /* bugun'den "gun" gün sonrası (dinlenme kayması dahil). Sınav günü ya da sonrasına düşerse null: sınavdan önce başka tekrar yok. */
    tarih: function (bugun, gun, s) {
      s = s || {};
      var iso = H.kaydir(ekle(bugun, gun), s.dinlenmeMi);
      if (sayiMi(s.kalan) && s.kalan >= 0 && fark(iso, bugun) >= s.kalan) return null;
      return iso;
    },
    /* b. basamaktaki konunun sıradaki tekrar günü. s = {kalan, dinlenmeMi} */
    sonraki: function (bugun, b, s) { return H.tarih(bugun, H.aralik(b, s && s.kalan).gun, s); },

    /* ── durum geçişleri: yeni konu kaydı döner, eskisini değiştirmez ── */
    /* Konu "çalışıldı" işaretlendi: kalıcılık 1 gün, ilk tekrar yarın. */
    calisildi: function (bugun, s) { var f = CM.fsrs.konuIlk(); f.son = bugun; return { d: 1, b: 0, son: bugun, sonraki: H.sonraki(bugun, 0, s), f: f }; },
    /* Dört dereceli değerlendirme (FSRS-5): gr 1 Unuttum · 2 Zor · 3 İyi · 4 Kolay.
       Sonraki tarih, önerilen aralığın sınava kalan güne göre kısıtlanmış ve dinlenme gününe kaymış hâlidir. */
    derecele: function (k, gr, bugun, s) {
      var F = CM.fsrs, kart = F.konuKarti(k), yeni = F.isle(kart, gr, bugun), ham = F.aralikHam(yeni.s), b = F.basamakOf(ham);
      var f = { s: Math.round(yeni.s * 1000) / 1000, z: Math.round(yeni.z * 1000) / 1000, n: yeni.n, l: yeni.l };
      if (b >= SON) return { d: 2, b: SON, son: bugun, sonraki: null, f: f };
      var gun = F.sinirliGun(Math.max(1, Math.round(ham)), s && s.kalan).gun;
      return { d: 1, b: b, son: bugun, sonraki: H.tarih(bugun, gun, s), f: f };
    },
    /* Eski adlar: "İyi hatırladım" = 3 · "Zorlandım" (eski anlam: unuttum) = 1 · "Kısmen" = 2 */
    iyi: function (k, bugun, s) { return H.derecele(k, 3, bugun, s); },
    zor: function (k, bugun, s) { return H.derecele(k, 1, bugun, s); },
    ayni: function (k, bugun, s) { return H.derecele(k, 2, bugun, s); },
    /* Kısa test sonucu: %70 ve üstü geçti · %50–70 sınırda · altı kaldı. Soru yoksa null. */
    testSonucu: function (dogru, toplam) {
      dogru = +dogru || 0; toplam = +toplam || 0;
      if (toplam <= 0) return null;
      var o = dogru / toplam;
      return o >= 0.7 ? 'gecti' : o >= 0.5 ? 'sinirda' : 'kaldi';
    },
    /* "Bu konuyu zaten biliyorum": doğrudan pekişti; önceki kayıt "o" alanında saklanır (geri alınabilsin). */
    pekistiElle: function (k, bugun) {
      var o = k && k.d > 0 ? { d: k.d, b: basamak(k), son: k.son || null, sonraki: k.sonraki || null } : null;
      if (o && k.f) o.f = k.f;      // tekrar geçmişi de saklanır; geri alınca aralıklar kaldığı yerden hesaplanır (337)
      return { d: 2, b: SON, son: (k && k.son) || bugun, sonraki: null, el: 1, o: o };
    },
    /* Elle verilen pekiştiyi geri al: önceki kayıt (yoksa null = başlanmadı). */
    pekistiGeri: function (k) {
      if (!k || !k.o) return null;
      var r = { d: k.o.d, b: k.o.b, son: k.o.son, sonraki: k.o.sonraki };
      if (k.o.f) r.f = k.o.f;
      return r;
    },

    /* ── listeler ── */
    /* Tekrar zamanı gelenler. konular = {id:{d,b,son,sonraki}}; s = {sinir (günlük tavan, varsayılan 5), dinlenmeMi, gecerli(id)}
       → {liste:[{id,b,son,sonraki}] (en çok sinir), sirada:[…], toplam, dinlenme:bool}
       Sıra: tekrar günü en eski olan önce, eşitse basamağı düşük olan. Bugün dinlenme günüyse liste boş, hepsi sırada. */
    bugunListe: function (konular, bugun, s) {
      s = s || {};
      var sinir = s.sinir > 0 ? s.sinir : 5, L = [];
      Object.keys(konular || {}).forEach(function (id) {
        var k = konular[id];
        if (!k || +k.d !== 1 || typeof k.sonraki !== 'string' || k.sonraki > bugun) return;
        if (s.gecerli && !s.gecerli(id)) return;
        L.push({ id: id, b: basamak(k), son: k.son || null, sonraki: k.sonraki });
      });
      L.sort(function (x, y) { return x.sonraki < y.sonraki ? -1 : x.sonraki > y.sonraki ? 1 : x.b !== y.b ? x.b - y.b : x.id < y.id ? -1 : 1; });
      var din = !!(s.dinlenmeMi && s.dinlenmeMi(bugun));
      return { liste: din ? [] : L.slice(0, sinir), sirada: din ? L : L.slice(sinir), toplam: L.length, dinlenme: din };
    },

    /* Önümüzdeki günlerin tekrar sayıları (şu an planlı olanlar). Günlük tavanı aşan ve dinlenme gününe düşenler ertesi güne devreder.
       → {gunler:[{iso, sayi, dinlenme}], tasan} */
    takvim: function (konular, bugun, gunSayisi, s) {
      s = s || {};
      var sinir = s.sinir > 0 ? s.sinir : 5, say = {}, gec = 0, i, G = [], bekleyen = 0;
      Object.keys(konular || {}).forEach(function (id) {
        var k = konular[id];
        if (!k || +k.d !== 1 || typeof k.sonraki !== 'string') return;
        if (s.gecerli && !s.gecerli(id)) return;
        if (k.sonraki < bugun) gec++; else say[k.sonraki] = (say[k.sonraki] || 0) + 1;
      });
      for (i = 0; i < gunSayisi; i++) {
        var iso = ekle(bugun, i), gelen = (say[iso] || 0) + (i === 0 ? gec : 0);
        if (s.dinlenmeMi && s.dinlenmeMi(iso)) { bekleyen += gelen; G.push({ iso: iso, sayi: 0, dinlenme: true }); continue; }
        var t = bekleyen + gelen, n = Math.min(t, sinir);
        bekleyen = t - n; G.push({ iso: iso, sayi: n, dinlenme: false });
      }
      return { gunler: G, tasan: bekleyen };
    }
  };

  /* ════════ 2. ekran ve kayıt işlemleri (uygulama içinde) ════════ */
  if (!CM.ekran || !CM.veri || !CM.sinav || !CM.ui) return;
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;

  function kopya(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  /* Günlük tavan, günün türüne uyar (destek.js · isTavani). */
  function sinir() { var n = (V.al('profil', {}) || {}).program === 'lgs' ? 3 : 5; return CM.destek && CM.destek.isTavani ? CM.destek.isTavani(n) : n; }
  /* Hesap bağlamı: sınava kalan gün, dinlenme günleri, günlük tavan, geçerli konu denetimi. */
  function baglam() {
    var st = S.siradakiTarih(), G = takip.gecerliKonular ? takip.gecerliKonular() : null;
    return {
      kalan: st && sayiMi(st.gun) ? st.gun : null, sinavAd: st ? st.ad : null,
      dinlenmeMi: function (iso) { return !!S.dinlenmeMi(iso); }, sinir: sinir(),
      gecerli: G ? function (id) { return !!G[id]; } : function (id) { return !!S.konu(id); }
    };
  }
  takip.baglam = baglam;

  /* Bir konunun kaydını değiştirir (fn(eskiKayit) → yeni kayıt ya da null = başlanmadı), bildirir, "Geri al" sunar. */
  function konuYaz(id, fn, mesaj, s) {
    s = s || {};
    var eski = kopya((V.al('konular', {}) || {})[id]), yeni = null;
    return V.degistir('konular', function (K) { yeni = fn(K[id]); if (yeni) K[id] = yeni; else delete K[id]; }, {}).then(function () {
      var m = typeof mesaj === 'function' ? mesaj(yeni) : mesaj;
      if (m) ui.bildir(m, { geriAl: function () {
        var is = V.degistir('konular', function (K) { if (eski) K[id] = eski; else delete K[id]; }, {});
        if (s.geri) is = is.then(s.geri);
        is.then(function () { CM.ekran.yenile(); });
      } });
      CM.ekran.yenile();
      return yeni;
    });
  }
  function konuAd(id) { var k = S.konu(id); return k ? k.ad : 'Konu'; }
  function gunYaz(iso) { return T.trTarih(iso, { gun: true }); }
  function yakinGun(iso, bugun) { return iso === T.ekle(bugun, 1) ? 'yarın' : gunYaz(iso) + ' günü'; }
  function sonrakiCumle(y) {
    if (!y) return '';
    if (+y.d === 2) return ' Merdiven tamamlandı.';
    return y.sonraki ? ' Sıradaki tekrar: ' + gunYaz(y.sonraki) + '.' : ' Sınavdan önce başka tekrar günü yok.';
  }

  takip.calisildiYap = function (id) {
    var c = baglam(), bugun = T.bugun();
    return konuYaz(id, function () { return H.calisildi(bugun, c); }, function (y) {
      return konuAd(id) + ' çalışıldı olarak işaretlendi.' + (y.sonraki ? ' İlk tekrar: ' + gunYaz(y.sonraki) + '.' : ' Sınavdan önce tekrar günü yok.');
    });
  };
  takip.baslanmadiYap = function (id) { return konuYaz(id, function () { return null; }, konuAd(id) + ' başlanmadı olarak işaretlendi.'); };
  takip.pekistiYap = function (id) { var bugun = T.bugun(); return konuYaz(id, function (k) { return H.pekistiElle(k, bugun); }, konuAd(id) + ' pekişti olarak işaretlendi.'); };
  takip.pekistiGeriAl = function (id) { return konuYaz(id, function (k) { return H.pekistiGeri(k); }, konuAd(id) + ' için pekişti işareti kaldırıldı.'); };
  /* Dört dereceli değerlendirme: 1 Unuttum · 2 Zor · 3 İyi · 4 Kolay (FSRS-5). */
  var DERECE_AD = { 1: 'unuttum', 2: 'zor', 3: 'iyi', 4: 'kolay' };
  takip.tekrarDerece = function (id, gr, s) {
    s = s || {};
    var c = baglam(), bugun = T.bugun();
    return konuYaz(id, function (k) { return H.derecele(k, gr, bugun, c); }, function (y) {
      var ad = konuAd(id);
      if (s.tahmin) return ad + ': tahminle bulunan doğru öğrenilmiş sayılmaz. ' + (y.sonraki ? 'Konu ' + yakinGun(y.sonraki, bugun) + ' yeniden gelir.' : 'Sınavdan önce başka tekrar günü yok.');
      if (+y.d === 2) return ad + ' pekişti.' + sonrakiCumle(y);
      if (gr === 1) return ad + ': ' + (y.sonraki ? yakinGun(y.sonraki, bugun) + ' yeniden bakarız.' : 'not edildi. Sınavdan önce başka tekrar günü yok.');
      return ad + ': ' + DERECE_AD[gr] + (gr === 2 ? ', kısa aralıkla yeniden gelir.' : gr === 4 ? ', aralık açıldı.' : ', bir basamak ilerledi.') + sonrakiCumle(y);
    });
  };
  takip.tekrarIyi = function (id) { return takip.tekrarDerece(id, 3); };
  takip.tekrarZor = function (id) { return takip.tekrarDerece(id, 1); };
  takip.tekrarAyni = function (id) { return takip.tekrarDerece(id, 2); };
  /* "Tahminle buldum": doğru bile olsa öğrenilmedi sayılır, konu yarın yeniden gelir. */
  takip.tekrarTahmin = function (id) { return takip.tekrarDerece(id, 1, { tahmin: true }); };

  /* Denemede "bilmiyordum" işaretli konu: henüz takipte değilse tekrar merdivenine girer (yarın). Takipteyse dokunulmaz. */
  takip.tekrarGir = function (id) {
    var c = baglam(), bugun = T.bugun(), k = (V.al('konular', {}) || {})[id];
    if (k && +k.d >= 1) return Promise.resolve(false);
    return konuYaz(id, function () { return { d: 1, b: 0, son: bugun, sonraki: H.tarih(bugun, 1, c) }; }, konuAd(id) + '\u00a0tekrar listene eklendi.').then(function () { return true; });
  };

  /* "Önce hatırla, sonra bak": kitaba bakmadan aklında kalanı yaz (atlanabilir), sonra kontrol et ve kendini değerlendir. Yazılan metin kaydedilmez. */
  function hatirlaPencere(x) {
    var yaz = ui.metinAlani({ satir: 4, en: 600, yer: 'Kavramlar, kurallar, örnekler…' });
    var govde = el('div', { class: 'yigin' });
    var p;
    function bitir(fn) { return function () { p.kapat(); fn(x.id); }; }
    function ilk() {
      while (govde.firstChild) govde.removeChild(govde.firstChild);
      govde.appendChild(el('p', el('b', x.ad), x.dersAd ? ' · ' + x.dersAd : ''));
      govde.appendChild(el('p', 'Bakmadan, aklında kalanları yaz ya da kendine söyle; hatırlamaya çalışmak öğrendiğinin kalıcı olmasına yardım eder.'));
      govde.appendChild(ui.alan('Aklımda kalanlar (isteğe bağlı)', yaz, { ipucu: 'Yazdıkların kaydedilmez; yalnız bu pencerede durur.' }));
      govde.appendChild(el('div', { class: 'dugmeler' },
        ui.dugme('Şimdi kontrol et', { tur: 'ana', tikla: ikinci }),
        ui.dugme('Bu adımı atla', { tur: 'sade', tikla: ikinci })));
    }
    function ikinci() {
      var yazilan = yaz.value.trim();
      while (govde.firstChild) govde.removeChild(govde.firstChild);
      govde.appendChild(el('p', 'Şimdi kitabına ya da notuna bak. Yazdıklarını kontrol et: neyi hatırladın, neyi unuttun?'));
      if (yazilan) govde.appendChild(el('blockquote', { class: 'tk-hatirla-yazi' }, yazilan));
      govde.appendChild(el('p', { class: 'ikincil' }, 'Dürüstçe seç. “Hatırlamadım” dersen konu yakında yeniden gelir; sorun değil.'));
      govde.appendChild(el('div', { class: 'tk-hatirla-sec' },
        ui.dugme('Hatırlamadım', { tur: 'ikinci', tikla: bitir(takip.tekrarZor) }),
        ui.dugme('Kısmen hatırladım', { tur: 'ikinci', tikla: bitir(takip.tekrarAyni) }),
        ui.dugme('İyi hatırladım', { tur: 'ikinci', tikla: bitir(takip.tekrarIyi) }),
        ui.dugme('Kolaydı', { tur: 'ikinci', tikla: bitir(function (i) { takip.tekrarDerece(i, 4); }) }),
        ui.dugme('Tahminle buldum', { tur: 'sade', tikla: bitir(takip.tekrarTahmin) })));
    }
    ilk();
    p = ui.pencere({ baslik: 'Önce hatırla, sonra bak', icerik: [govde], eylemler: [{ ad: 'Vazgeç' }] });
    setTimeout(function () { try { yaz.focus(); } catch (e) { /* yok say */ } }, 60);
  }

  /* Rozet kolu ve Bugün ekranı için: bugün tekrar zamanı gelen konular.
     → {liste:[{id, ad, ders, dersAd, b, son, sonraki}], sirada:[…aynı biçim], toplam, sinir, dinlenme} */
  takip.tekrarBugun = function () {
    var c = baglam(), r = H.bugunListe(V.al('konular', {}) || {}, T.bugun(), c);
    function zengin(x) { var k = S.konu(x.id) || {}; return { id: x.id, ad: k.ad || 'Konu', ders: k.ders || null, dersAd: (k.ders && S.dersAd(k.ders)) || k.dersAd || '', b: x.b, son: x.son, sonraki: x.sonraki }; }
    return { liste: r.liste.map(zengin), sirada: r.sirada.map(zengin), toplam: r.toplam, sinir: c.sinir, dinlenme: r.dinlenme };
  };

  /* ---------- kısa test sonucu ---------- */
  function testPencere(x) {
    var c = baglam(), bugun = T.bugun(), tarih = { value: bugun };   // gece 00.00–04.00: kaydın günü sorulur
    var dyb = takip.dyb({ degisti: guncelle }), ozet = el('p', { class: 'tk-net', 'aria-live': 'polite' }), hata = el('p', { class: 'uyari-satir', role: 'alert' });
    function guncelle() {
      var v = dyb.al(), n = v.d + v.y + v.b, r = H.testSonucu(v.d, n);
      ozet.textContent = !n ? 'Doğru, yanlış ve boş sayılarını gir.' :
        n + ' soruda ' + v.d + '\u00a0doğru: %' + Math.round(v.d / n * 100) + ' · ' + (r === 'gecti' ? 'İyi' : r === 'sinirda' ? 'Zor' : 'Unuttum; konu yakında yeniden gelir') + (n < 10 ? ' · Soru sayısını 10’a tamamlarsan sonuç daha güvenilir olur' : '');
    }
    guncelle();
    ui.pencere({
      baslik: 'Kısa test sonucu',
      icerik: [el('p', el('b', x.ad), x.dersAd ? ' · ' + x.dersAd : ''),
        ui.neden('Bu konudan yaklaşık 10 soru çöz, sonucu yaz.', '%70 ve üstü geçti sayılır; sonuç test kayıtlarına da eklenir.', { ad: 'Nasıl sayılır?' }),
        dyb, (CM.bugun && CM.bugun.geceGunSec) ? CM.bugun.geceGunSec(tarih) : null, ozet, hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
        var v = dyb.al(), n = v.d + v.y + v.b, r = H.testSonucu(v.d, n), testId = null;
        if (!r) { hata.textContent = 'En az bir soru gir.'; return false; }
        return takip.testEkle({ tarih: tarih.value, ders: x.ders, konu: x.id, d: v.d, y: v.y, b: v.b, dk: null, kaynak: 'Tekrar testi' }, { sessiz: true }).then(function (t) {
          testId = t.id;
          /* Sonraki tekrar günü seçilen kayıt gününden sayılır (gün seçilmediyse bugün); sınava kalan gün de o güne göre. */
          var kg = tarih.value || bugun, ck = c;
          if (kg !== bugun && sayiMi(c.kalan)) { ck = {}; Object.keys(c).forEach(function (a) { ck[a] = c[a]; }); ck.kalan = c.kalan + fark(bugun, kg); }
          return konuYaz(x.id, function (k) { return H.derecele(k, r === 'gecti' ? 3 : r === 'sinirda' ? 2 : 1, kg, ck); }, function (y) {
            return x.ad + ' · %' + Math.round(v.d / n * 100) + ': ' + (r === 'gecti' ? (+y.d === 2 ? 'pekişti.' : 'geçti.') : r === 'sinirda' ? 'sınırda, kısa aralıkla yeniden gelir.' : y.sonraki ? yakinGun(y.sonraki, bugun) + ' yeniden bakarız.' : 'not edildi.') + (r === 'kaldi' ? '' : sonrakiCumle(y));
          }, { geri: function () { return takip.testSil(testId, { sessiz: true }); } });
        });
      } }]
    });
  }

  /* ---------- ekran parçaları ---------- */
  function noktalar(b) {
    return el('span', { class: 'tk-merdiven', role: 'img', 'aria-label': 'Kalıcılık basamağı: ' + b + ' / ' + SON + (b ? ' tamam' : ', henüz başlamadı') },
      MERDIVEN.map(function (g, i) { return el('i', { class: i < b ? 'dolu' : null }); }));
  }
  function ogeAlt(x, bugun) {
    var p = [];
    var da = (x.ders && S.dersAd(x.ders)) || x.dersAd;      // YKS'de aynı adlı iki ders var: “AYT Biyoloji”
    if (da) p.push(da);
    if (x.son) p.push('son çalışma ' + T.goreli(x.son));
    return p.join(' · ');
  }
  function eylemler(x) {
    return el('div', { class: 'tk-tekrar-eylem' },
      ui.dugme('Önce hatırla, sonra bak', { tur: 'ana', simge: 'tekrar', etiket: x.ad + ': önce hatırlamayı dene, sonra kontrol et', tikla: function () { hatirlaPencere(x); } }),
      el('div', { class: 'tk-derece', role: 'group', 'aria-label': x.ad + ': nasıl geçti?' },
        ui.dugme('Unuttum', { tur: 'ikinci', etiket: x.ad + ': unuttum', tikla: function () { takip.tekrarDerece(x.id, 1); } }),
        ui.dugme('Zor', { tur: 'ikinci', etiket: x.ad + ': zor hatırladım', tikla: function () { takip.tekrarDerece(x.id, 2); } }),
        ui.dugme('İyi', { tur: 'ikinci', etiket: x.ad + ': iyi hatırladım', tikla: function () { takip.tekrarDerece(x.id, 3); } }),
        ui.dugme('Kolay', { tur: 'ikinci', etiket: x.ad + ': kolaydı', tikla: function () { takip.tekrarDerece(x.id, 4); } })),
      ui.dugme('Tahminle buldum', { tur: 'sade', etiket: x.ad + ': tahminle buldum, öğrenilmiş sayılmasın', tikla: function () { takip.tekrarTahmin(x.id); } }),
      ui.dugme('Kısa test sonucu gir', { tur: 'sade', simge: 'test', etiket: x.ad + ': kısa test sonucu gir', tikla: function () { testPencere(x); } }),
      CM.ekran.var('konu') ? ui.dugme('Konuya git', { tur: 'sade', simge: 'kitap', etiket: x.ad + ': konu sayfasına git', tikla: function () { CM.ekran.git('konu', x.id); } }) : null);
  }
  function tekrarOge(x, bugun, vurgu) {
    return el('div', { class: 'tk-tekrar-oge' + (vurgu ? ' vurgu' : ''), data: { id: x.id }, tabindex: vurgu ? '-1' : null },
      el('div', { class: 'sira ara' }, el('h3', x.ad), noktalar(x.b)),
      el('p', { class: 'ikincil' }, ogeAlt(x, bugun)),
      (takip.kuralMetni ? takip.kuralMetni(x.ders, x.id) : []).map(function (r) { return el('p', { class: 'tk-kural-satir' }, el('b', 'Kuralın: '), r.metin); }),
      eylemler(x));
  }
  function nasilCalisir(c) {
    var p = [
      ui.neden('Araya zaman koyup yeniden bakmak bilginin kalıcı olmasına yardım eder.', 'Yeni öğrenilen bilgi ilk günlerde daha hızlı unutulur. Zamanı FSRS adlı, açık kaynaklı bir zamanlayıcının kuralı belirler (FSRS-5, hedef: bilgiyi yaklaşık %90 hatırlıyor olman).', { ad: 'Ayrıntı' }),
      ui.neden('İşaretlediğin konu yarın tekrara gelir; iyi hatırladıkça aralık açılır.', 'Tekrardan sonra nasıl geçtiğini söylersin: Unuttum, Zor, İyi ya da Kolay. Unuttuysan konu yakında yeniden gelir. Aralık 60 günü geçince konu pekişir.', { ad: 'Ayrıntı' }),
      el('p', '“Tahminle buldum” dersen doğru bile olsa öğrenilmiş sayılmaz; konu yarın yeniden gelir.'),
      ui.neden('Sınava yaklaştıkça aralıklar kısalır.', 'Tekrar aralığı sınava kalan günün beşte birini geçmez; 14 günden az kala uzun aralık açılmaz, konular kısa aralıklarla döner.', { ad: 'Ayrıntı' }),
      el('p', 'Günde en çok ' + c.sinir + '\u00a0konu öne çıkar; fazlası sırada bekler. Dinlenme gününe düşen tekrar ertesi güne kayar.'),
      ui.neden('Zamanlar tahmindir.', 'FSRS’nin parametreleri genel varsayılanlardır; senin verinle ayarlanmaz (verilerin senin cihazlarında kalır). En iyi tekrar, konuya yeniden bakmak değil kısa bir test çözmektir.', { ad: 'Dürüst not' })
    ];
    return ui.akordeon('Tekrar nasıl çalışır?', p);
  }

  function ciz(kap, param) {
    var bugun = T.bugun(), c = baglam(), K = V.al('konular', {}) || {};
    if (!S.aktif()) {
      kap.appendChild(ui.bos({ simge: 'tekrar', baslik: 'Önce sınavını seç', metin: 'Konuların ve tekrar günlerin burada görünür.', eylem: CM.ekran.var('ayarlar') ? { ad: 'Sınavını seç', tikla: function () { CM.ekran.git('ayarlar', 'profil'); } } : null }));
      return;
    }
    var r = takip.tekrarBugun(), merdivende = 0, pekisen = 0, basamaklar = [0, 0, 0, 0, 0];
    Object.keys(K).forEach(function (id) {
      if (!c.gecerli(id) || !K[id]) return;
      if (+K[id].d === 1) { merdivende++; basamaklar[Math.min(SON - 1, basamak(K[id]))]++; } else if (+K[id].d >= 2) pekisen++;
    });
    var yanlisKart = takip.yanlisKart ? takip.yanlisKart() : null;
    if (!merdivende && !pekisen) {
      if (yanlisKart) kap.appendChild(yanlisKart);
      kap.appendChild(ui.bos({ simge: 'tekrar', baslik: 'Tekrar edilecek konu henüz yok', metin: 'Bir konuyu çalışıldı diye işaretle; unutmadan önce burada hatırlatılır.', eylem: { ad: 'Konulara git', tikla: function () { CM.ekran.git('konu'); } } }));
      kap.appendChild(nasilCalisir(c));
      return;
    }
    var sol = el('div', { class: 'yigin genis' }), sag = el('div', { class: 'yigin genis' });

    /* bugün */
    var kart = el('section', { class: 'kart', 'aria-label': 'Bugün tekrar edilecekler' },
      el('div', { class: 'kart-ust' }, ui.baslik('tekrar', 'Bugün tekrar edilecekler'), r.liste.length ? ui.rozet(r.liste.length + '\u00a0konu', 'iyi') : null));
    var secili = typeof param === 'string' && param ? param : null, hepsi = r.liste.concat(r.sirada);
    var seciliOge = secili ? hepsi.filter(function (x) { return x.id === secili; })[0] : null;
    if (r.dinlenme) {
      kart.appendChild(ui.kutu('iyi', 'Bugün dinlenme günün', r.toplam ? r.toplam + ' konunun tekrarı bir sonraki çalışma gününe kaydı.' : 'Bekleyen tekrar da yok.'));
    } else if (!r.liste.length) {
      var yakin = null;
      Object.keys(K).forEach(function (id) { var k = K[id]; if (k && +k.d === 1 && k.sonraki && c.gecerli(id) && (!yakin || k.sonraki < yakin)) yakin = k.sonraki; });
      kart.appendChild(ui.davet({ simge: 'tik', metin: 'Bugün tekrar zamanı gelen konu yok.' + (yakin ? ' Sıradaki tekrar: ' + gunYaz(yakin) + '.' : '') }));
    } else {
      kart.appendChild(el('p', { class: 'ikincil' }, 'Konuya kısaca bak ya da birkaç soru çöz, sonra nasıl geçtiğini işaretle.'));
      var ust = r.liste.slice();
      if (seciliOge && ust.indexOf(seciliOge) > 0) { ust.splice(ust.indexOf(seciliOge), 1); ust.unshift(seciliOge); }
      kart.appendChild(el('div', { class: 'tk-tekrar-liste' }, ust.map(function (x) { return tekrarOge(x, bugun, seciliOge === x); })));
    }
    if (seciliOge && r.sirada.indexOf(seciliOge) >= 0 && !r.dinlenme) {
      kart.appendChild(el('p', { class: 'ikincil' }, 'Seçtiğin konu sırada bekliyordu; istersen şimdi bak:'));
      kart.appendChild(el('div', { class: 'tk-tekrar-liste' }, tekrarOge(seciliOge, bugun, true)));
    }
    if (secili && !seciliOge && S.konu(secili)) {
      var sk = K[secili], sx = S.konu(secili);
      kart.appendChild(ui.kutu('ipucu', sx.ad, !sk || !(sk.d > 0) ? 'Bu konu henüz merdivende değil; önce Konular ekranında çalışıldı diye işaretle.' : +sk.d === 2 ? 'Bu konu pekişti, tekrar günü yok.' : sk.sonraki ? 'Tekrar günü ' + gunYaz(sk.sonraki) + '.' : 'Sınavdan önce başka tekrar günü yok.'));
    }
    var sirada = r.sirada.filter(function (x) { return x !== seciliOge || r.dinlenme; });
    if (sirada.length) {
      kart.appendChild(ui.akordeon(r.dinlenme ? 'Yine de bakmak istersen (' + sirada.length + '\u00a0konu)' : 'Sırada ' + sirada.length + '\u00a0konu daha',
        [el('p', { class: 'ikincil' }, r.dinlenme ? 'Zorunlu değil; dinlenmek de çalışmanın parçası.' : 'Önce yukarıdakiler. Bunlar sonraki günlere yayılır; vaktin varsa bugün de bakabilirsin.'),
          el('div', { class: 'tk-tekrar-liste' }, sirada.slice(0, 30).map(function (x) { return tekrarOge(x, bugun, r.dinlenme && seciliOge === x); })),
          sirada.length > 30 ? el('p', { class: 'ikincil' }, (sirada.length - 30) + '\u00a0konu daha var; bunlar bittikçe görünür.') : null],
        { acik: !!(r.dinlenme && seciliOge) }));
    }
    if (c.kalan != null) {
      var a = H.aralik(SON - 1, c.kalan);
      if (a.kisildi) kart.appendChild(el('p', { class: 'ikincil' }, 'Sınava ' + c.kalan + '\u00a0gün var: tekrar aralıkları en çok ' + a.tavan + '\u00a0gün olur.' + (a.sonDonem ? ' Son iki haftada uzun aralık açılmaz.' : '')));
    }
    sol.appendChild(kart);
    if (yanlisKart) sol.appendChild(yanlisKart);

    /* yaklaşan tekrarlar */
    var tk = H.takvim(K, bugun, 14, c), top = tk.gunler.reduce(function (t, g) { return t + g.sayi; }, 0);
    var takvimKart = ui.kart(ui.baslik('takvim', 'Yaklaşan tekrarlar'));
    if (!top) takvimKart.appendChild(el('p', { class: 'ikincil' }, 'Önümüzdeki 14 gün için planlı tekrar yok.'));
    else {
      takvimKart.appendChild(ui.cubukGrafik({
        baslik: 'Önümüzdeki 14 gün', birim: 'konu',
        ozet: 'Bu 14 günde ' + top + '\u00a0tekrar var' + (tk.tasan ? '; ' + tk.tasan + '\u00a0konu daha sonraya kalıyor' : '') + '. Tekrar ettikçe yeni günler eklenir.',
        veri: tk.gunler.map(function (g, i) {
          return { ad: String(T.cozumle(g.iso).getDate()), uzunAd: gunYaz(g.iso) + (g.dinlenme ? ' (dinlenme)' : ''), deger: g.sayi, tur: g.dinlenme ? 'bos' : i === 0 ? 'vurgu' : null, not: g.dinlenme ? '–' : null };
        })
      }));
      takvimKart.firstChild.nextSibling.classList.add('tk-takvim');
      takvimKart.appendChild(el('p', { class: 'ikincil' }, 'Kesik çizgili günler dinlenme günlerin; o günlere tekrar konmaz.'));
    }
    sag.appendChild(takvimKart);

    /* merdiven özeti */
    sag.appendChild(ui.kart(ui.baslik('duzen', 'Merdivendeki konular'),
      el('p', merdivende + '\u00a0konu merdivende' + (pekisen ? ', ' + pekisen + '\u00a0konu pekişti' : '') + '.'),
      el('ul', { class: 'tk-basamak' }, MERDIVEN.map(function (g, i) {
        return el('li', el('span', (i + 1) + '. basamak · ' + BANT[i]), el('b', { class: 'rakam' }, basamaklar[i] + '\u00a0konu'));
      })),
      el('div', ui.dugme('Konulara git', { tur: 'ikinci', simge: 'kitap', tikla: function () { CM.ekran.git('konu'); } }))));
    sag.appendChild(nasilCalisir(c));

    kap.appendChild(el('div', { class: 'tk-kap' }, el('div', { class: 'tk-iki' }, sol, sag)));
    if (seciliOge) CM.ekran.goster('.tk-tekrar-oge.vurgu');      // başka ekrandan gelinen konu: görünür yere gelir, odak ona geçer (kabuk.js · tek kural)
  }

  CM.ekran.kaydet({ kod: 'tekrar', ad: 'Tekrar', simge: 'tekrar', sira: 70, grup: 'daha', ciz: ciz });
})();
