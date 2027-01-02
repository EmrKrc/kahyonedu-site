/* Masadayım · "Defterim", "Notlarım" ve "Takvim" (24.12): veli ve öğretmen masasında AYNI kod.
   CM.rolNot.kur(s) →      s: kendim.js'in başındaki ortak seçenekler · programlar()? tatiller()? takvimEk()?
     { ekran(kap, param)      Notlarım (öğretmen #/notlar)           param: yok | 'soru' | 'yeni' | 'yeni-soru'
       defter(kap, param)     Defterim (veli #/defterim), iki sekme  param: yok | 'YYYY-AA-GG' | 'notlar' | 'soru' | 'yeni' | 'yeni-soru'
       takvim(kap, param)     Takvim (#/takvim), iki rolde aynı      param: yok | 'yeni'
       satirKarti() · bugunKarti() → öğe | null · sorular() · yaklasan(gun) · ekle(not) · temiz(kisi) · birlestir(kisi) }
   KAYIT: kendim.satir [{id, g, metin ≤280}] · kendim.notlar [{id, g, u, baslik, metin, tur, bitti, kime?}] · kendim.gunler {g:[1..7], s} · tarihler [{id, t, ad}] · hafta (kendim.js yazar)
   Yarım yazılar iç kayıtta durur (V.ic 'rolnot_<rol>'): sayfa kapansa da geri gelir, yedeğe girmez.
   NEREDE DURUR (kod okunarak doğrulandı): kayıt bu cihazdaki kişi nesnesindedir (veli_ek / ogr_ek). Öğrenci eşitlemesi bunları taşımaz; veli ya da öğretmen kendi cihazlarını
   bağladıysa kilitli kopya öbür cihazına gider (esitlerol.js). Yedek DOSYASINA girer. Ekrandaki söz (durur) bu iki hâle göre yazılır. */
(function () {
  'use strict';
  var w = window, CM = w.CM = w.CM || {};
  var ui = CM.ui, V = CM.veri, KN = CM.kendim;
  if (!ui || !V || !KN || CM.rolNot) return;
  var el = ui.el, T = ui.tarih, O = KN.ortak, F = KN.saf, S = KN.SINIR;
  function durur() { return 'Yazdıklarınız ' + (CM.rolCihaz && CM.rolCihaz.bagliMi() ? 'yalnız sizin cihazlarınızda' : 'bu cihazda') + ' durur. Yedek dosyasını yalnız siz alırsınız.'; }      // cihazlar bağlıysa kilitli kopya öbür cihazınıza da gider (esitlerol.js)
  var KIME = { toplanti: 'Veli toplantısında', ogretmen: 'Öğretmenine', cocuk: 'Çocuğuma', idare: 'Okul idaresine', zumre: 'Zümrede', ogrenci: 'Öğrencilere', veli: 'Veliye' };
  var BASLANGIC = ['Bugün fark ettim ki ', 'Bugün ilk kez ', 'Bugün öğrendiğim küçük şey: ', 'Bugün işime yarayan: ', 'Bugün gördüğüm güzel bir şey: ', 'Bugün yarım kalan: ', 'Bugün kendime ayırdığım zaman: '];

  /* ---------- takvim dosyası (.ics · RFC 5545) ---------- */
  function iki(n) { return (n < 10 ? '0' : '') + n; }
  function kacis(s) { return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  function katla(satir) {      // satır en çok 75 sekizli; çok baytlı harf bölünmez
    var c = '', b = 0, i = 0, kp, h, n;
    while (i < satir.length) { kp = satir.codePointAt(i); h = String.fromCodePoint(kp); n = kp < 0x80 ? 1 : kp < 0x800 ? 2 : kp < 0x10000 ? 3 : 4; if (b + n > 75) { c += '\r\n '; b = 1; } c += h; b += n; i += h.length; }
    return c;
  }
  function damga(d) { return d.getUTCFullYear() + iki(d.getUTCMonth() + 1) + iki(d.getUTCDate()) + 'T' + iki(d.getUTCHours()) + iki(d.getUTCMinutes()) + iki(d.getUTCSeconds()) + 'Z'; }
  function gunIcs(iso) { return iso.replace(/-/g, ''); }
  function sarmala(L) { return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kahyon//Masadayim//TR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'].concat(L, ['END:VCALENDAR']).map(katla).join('\r\n') + '\r\n'; }
  function sira(simdi) { return Math.max(0, Math.floor((simdi.getTime() - Date.UTC(2026, 0, 1)) / 60000)); }      // dosya yeniden eklenince takvim ikinci etkinlik açmaz, var olanı günceller
  function icsTarihler(L, simdi) {
    var C = [];
    L.forEach(function (o) {
      C.push('BEGIN:VEVENT', 'UID:' + o.uid + '@kahyon-calisma-masasi', 'DTSTAMP:' + damga(simdi), 'SEQUENCE:' + sira(simdi), 'DTSTART;VALUE=DATE:' + gunIcs(o.t), 'DTEND;VALUE=DATE:' + gunIcs(T.ekle(o.bitis || o.t, 1)), 'SUMMARY:' + kacis(o.ad),
        'DESCRIPTION:' + kacis(o.tur === 'resmi' ? 'Tarih değişebilir, resmî takvimi kontrol edin.' + (o.kaynak ? '\nKaynak: ' + o.kaynak : '') : 'Masadayım’da kendi eklediğiniz tarih.'), 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + kacis(o.ad), 'TRIGGER:' + (o.alarm || '-PT15H'), 'END:VALARM', 'END:VEVENT');
    });
    return C.length ? sarmala(C) : null;
  }
  /* Kendim için günleri: haftalık yinelenir, yerel saatle. Etkinlik adı her zaman aynıdır; yolun adı takvime yazılmaz. */
  function icsGunler(gl, dk, simdi) {
    var KOD = ['', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], b = T.iso(simdi), g = b, i, hg, saat = gl.s.replace(':', '') + '00', ad = 'Masadayım · Kendim için';
    for (i = 0; i < 8; i++) { g = T.ekle(b, i); hg = T.gunFark(g, T.haftaBasi(g)) + 1; if (gl.g.indexOf(hg) >= 0 && !(i === 0 && iki(simdi.getHours()) + iki(simdi.getMinutes()) >= gl.s.replace(':', ''))) break; }
    return sarmala(['BEGIN:VEVENT', 'UID:kendim-icin@kahyon-calisma-masasi', 'DTSTAMP:' + damga(simdi), 'SEQUENCE:' + sira(simdi), 'DTSTART:' + gunIcs(g) + 'T' + saat, 'DURATION:PT' + dk + 'M', 'RRULE:FREQ=WEEKLY;BYDAY=' + gl.g.map(function (n) { return KOD[n]; }).join(','), 'SUMMARY:' + kacis(ad), 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + kacis(ad), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT']);
  }
  /* Programın resmî tarihleri. Kimlikler veli sayfasının sınav dosyasıyla aynı kuraldadır: iki dosya da eklense takvimde ikinci etkinlik açılmaz. */
  function sinavTarihleri(prog, bugun) {
    var L = [], gor = {}, kisa = prog && (prog.kisaAd || prog.ad) || 'Sınav';
    function ekle(t, bitis, ad, alarm, kaynak) {
      if (!t || !T.gecerli(t) || (bitis || t) < bugun) return;
      var a = t + '|' + (bitis || '') + '|' + ad; if (gor[a]) return; gor[a] = 1;
      L.push({ t: t, bitis: bitis && T.gecerli(bitis) && bitis > t ? bitis : null, ad: ad, alarm: alarm, kaynak: typeof kaynak === 'string' && /^https:\/\//.test(kaynak) ? kaynak : null, tur: 'resmi' });
    }
    O.dizi(prog && prog.tarihler).forEach(function (x) {
      if (!x) return;
      if (Array.isArray(x.basvuru) && x.basvuru[0]) { ekle(x.basvuru[0], null, CM.sinav.tarihAdi(prog, x, 'basvuru') + ' başvurusu başlıyor', 'PT9H', x.kaynak); if (x.basvuru[1] && x.basvuru[1] !== x.basvuru[0]) ekle(x.basvuru[1], null, CM.sinav.tarihAdi(prog, x, 'basvuru') + ' başvurusunun son günü', 'PT9H', x.kaynak); }
      if (Array.isArray(x.gecBasvuru) && x.gecBasvuru[0]) ekle(x.gecBasvuru[0], x.gecBasvuru[1] || null, CM.sinav.tarihAdi(prog, x, 'gecBasvuru') + ' geç başvuru', 'PT9H', x.kaynak);
      if (x.tarih) ekle(x.tarih, null, x.ad || kisa, '-P6DT15H', x.kaynak);
      if (x.sonuc && x.sonuc !== x.tarih) ekle(x.sonuc, null, CM.sinav.tarihAdi(prog, x, 'sonuc') + ' sonuçlarının açıklanması', 'PT9H', x.kaynak);
    });
    L.sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; }).forEach(function (o, i) { o.uid = 'sinav-' + String(prog.kod || 'x').replace(/[^A-Za-z0-9-]/g, '') + '-' + gunIcs(o.t) + '-' + i; });
    return L;
  }
  function kalan(t, bugun) { var n = T.gunFark(t, bugun); return n === 0 ? 'bugün' : n === 1 ? 'yarın' : n > 1 ? n + '\u00a0gün\u00a0var' : 'geçti'; }
  /* "Geçen ay bugün": ayın kısa çektiği yerde (31 Mart → 28 Şubat) son gün. */
  function ayGeri(iso, ay) {
    var y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1 - ay, g = +iso.slice(8, 10); y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return y + '-' + iki(m + 1) + '-' + iki(Math.min(g, new Date(y, m + 1, 0).getDate()));
  }

  function temiz(kisi) {
    if (!O.nesne(kisi)) return null;
    var t = { tarihler: F.tekil(kisi.tarihler, F.tarihTemiz, S.tarih), hafta: F.tekil(kisi.hafta, F.haftaTemiz, S.hafta) };
    return t.tarihler.length || t.hafta.length ? t : null;
  }
  /* Cihazdaki satır ezilmez: aynı tarih ve ad ikinci kez eklenmez; aynı haftanın yalnız boş kalmış satırı dolar. */
  function katKisi(x, G) {
    var say = { tarih: 0, hafta: 0, sigmayan: 0 };
    if (G.tarihler.length) {
      if (!Array.isArray(x.tarihler)) x.tarihler = [];
      say.tarih = F.ekle(x.tarihler, G.tarihler.filter(function (y) { return !x.tarihler.some(function (z) { return z && z.id !== y.id && z.t === y.t && z.ad === y.ad; }); }), S.tarih, say);
    }
    if (G.hafta.length) {
      if (!Array.isArray(x.hafta)) x.hafta = [];
      G.hafta.forEach(function (y) {
        var z = O.kimlikle(x.hafta, y.id), dolan = false;
        if (z) { ['tek', 'iyi', 'degis'].forEach(function (a) { if (!(typeof z[a] === 'string' && z[a].trim()) && y[a]) { z[a] = y[a]; dolan = true; } }); if (dolan) say.hafta++; return; }
        if (x.hafta.length >= S.hafta) { say.sigmayan++; return; }
        x.hafta.push(y); say.hafta++;
      });
    }
    return say;
  }

  function kur(s) {
    var rol = s.rol === 'ogretmen' ? 'ogretmen' : 'veli', ogr = rol === 'ogretmen', IC = 'rolnot_' + rol, P = O.depo(s), Z = O.duzenek(), ornekIc = {}, zaman = 0, bekleyen = null;
    var NOT_KOD = ogr ? 'notlar' : 'defterim', KIMLER = ogr ? ['zumre', 'ogrenci', 'veli', 'idare'] : ['toplanti', 'ogretmen', 'cocuk', 'idare'];
    var hal = { ara: '', soruOnce: false, cok: 24, ay: null, gun: null, bas: 0, duz: null, satirAcik: false, tAy: null, tGun: null, tAcik: null, sekme: 'satir', hata: '' };
    function git(kod, param) { if (s.git) s.git(kod, param); }

    /* ---------- yarım yazılar ---------- */
    function hemenTut() { var b = bekleyen; clearTimeout(zaman); bekleyen = null; if (b) taslakKoy(b[0], b[1]()); }      // yazılıp daha kaydedilmemiş son harfler
    function taslak() { hemenTut(); var t = P.ornekMi() ? ornekIc : V.ic(IC); return O.nesne(t) ? t : {}; }
    function taslakKoy(alan, v) { if (bekleyen && bekleyen[0] === alan) { clearTimeout(zaman); bekleyen = null; } var t = JSON.parse(JSON.stringify(taslak())); if (v == null) delete t[alan]; else t[alan] = v; if (P.ornekMi()) ornekIc = t; else V.ic(IC, Object.keys(t).length ? t : undefined); }
    function tut(alan, deger) { if (bekleyen && bekleyen[0] !== alan) hemenTut(); clearTimeout(zaman); bekleyen = [alan, deger]; zaman = setTimeout(hemenTut, 350); }
    w.addEventListener('pagehide', hemenTut); w.document.addEventListener('visibilitychange', function () { if (w.document.hidden) hemenTut(); });
    function gunYaz(g, o) { o = o || {}; o.yil = g.slice(0, 4) !== T.bugun().slice(0, 4); return T.trTarih(g, o); }

    /* ════════ ay görünümü (Defterim ve Takvim) ════════
       o: { ay:'YYYY-AA', bilgi(iso) → {tur:[…], soz} , sec(iso), secili, ayDegis(ay), ileri: bool, ad } */
    function ayIzgara(o) {
      var y = +o.ay.slice(0, 4), m = +o.ay.slice(5, 7) - 1, ilk = o.ay + '-01', bugun = T.bugun(), bosluk = T.gunFark(ilk, T.haftaBasi(ilk)), n = new Date(y, m + 1, 0).getDate(), satirlar = [], hucre = [], i;
      function tasi(k) { var t = new Date(y, m + k, 1); o.ayDegis(t.getFullYear() + '-' + iki(t.getMonth() + 1)); }
      for (i = 0; i < bosluk; i++) hucre.push(el('td'));
      for (i = 1; i <= n; i++) hucre.push(gunHucre(o.ay + '-' + iki(i), i));
      while (hucre.length % 7) hucre.push(el('td'));
      function gunHucre(iso, no) {
        var b = o.bilgi(iso), kapali = !o.ileri && iso > bugun;
        var ic = [el('span', { class: 'kn-ay-no' }, String(no)), el('span', { class: 'kn-ay-iz', 'aria-hidden': 'true' }, b.tur.slice(0, 3).map(function (t) { return el('i', { class: t }); }))];
        return el('td', kapali ? el('span', { class: 'kn-ay-gun kapali' }, ic) : el('button', { type: 'button', class: 'kn-ay-gun' + (iso === bugun ? ' simdi' : ''), 'data-kn': 'g' + iso, 'aria-pressed': o.secili === iso ? 'true' : 'false', 'aria-label': T.trTarih(iso, { gun: true }) + (iso === bugun ? ', bugün' : '') + (b.soz ? ': ' + b.soz : ''), onclick: function () { o.sec(iso); } }, ic));
      }
      while (hucre.length) satirlar.push(el('tr', hucre.splice(0, 7)));
      return el('div', { class: 'kn-ay' }, el('div', { class: 'kn-ay-ust' },
        O.dgm('ay-geri', '', { tur: 'sade', simge: 'oksol', sinif: 'simgeli', etiket: 'Önceki ay', tikla: function () { tasi(-1); } }), el('h2', { class: 'kart-baslik', 'aria-live': 'polite' }, T.AY[m] + ' ' + y),
        O.dgm('ay-ileri', '', { tur: 'sade', simge: 'oksag', sinif: 'simgeli', etiket: 'Sonraki ay', kapali: !o.ileri && o.ay >= bugun.slice(0, 7), tikla: function () { tasi(1); } })),
      el('table', { 'aria-label': o.ad }, el('thead', el('tr', [1, 2, 3, 4, 5, 6, 0].map(function (g) { return el('th', { scope: 'col', abbr: T.GUN[g] }, T.GUN_KISA[g]); }))), el('tbody', satirlar)));
    }

    /* ════════ Defterim · bugünden tek satır ════════ */
    function satirlar(k) { return (k || P.oku()).satir; }
    function satirYaz(g, metin) {
      metin = F.kirp(metin, S.tekSatir); if (!metin) return Promise.resolve('bos');
      return P.yaz(function (k) { if (k.satir.length >= S.satir) return 'dolu'; k.satir.push({ id: V.kimlik(), g: g, metin: metin }); return 'tamam'; }).then(function (c) { return c.tamam ? c.v : 'olmadi'; });
    }
    function satirForm(g, o) {
      o = o || {};
      var t = taslak().satir, bugun = T.bugun(), ilk = O.nesne(t) && t.g === g && typeof t.m === 'string' ? t.m : '', a = ui.metinAlani({ satir: 3, en: S.tekSatir, deger: ilk, yer: BASLANGIC[hal.bas % BASLANGIC.length].trim() + '…' }), sayi = el('span', { class: 'ikincil rakam' }), hata = el('p', { class: 'uyari-satir', role: 'alert' });
      a.setAttribute('data-kn', 'satir'); a.setAttribute('aria-label', g === bugun ? 'Bugünden tek satır' : T.trTarih(g) + ' için tek satır');
      function say() { sayi.textContent = (S.tekSatir - a.value.length) + ' harf kaldı'; } say();
      a.addEventListener('input', function () { say(); hata.textContent = ''; tut('satir', function () { return a.value.trim() ? { g: g, m: a.value } : null; }); });
      function kaydet() {
        if (!F.kirp(a.value, S.tekSatir)) { hata.textContent = 'Önce bir cümle yazın.'; a.focus(); return; }
        clearTimeout(zaman); taslakKoy('satir', { g: g, m: a.value });
        satirYaz(g, a.value).then(function (c) {
          if (c !== 'tamam') { hata.textContent = c === 'dolu' ? 'Defteriniz doldu (' + S.satir + '\u00a0satır). Eskiler silinmedi; yenisi için artık istemediğiniz bir satırı silin.' : O.OLMADI; return; }
          taslakKoy('satir', null); hal.satirAcik = false; hal.bas++; Z.yenile(o.odak || '[data-kn-bas]'); ui.bildir('Satırınız deftere yazıldı.');
        });
      }
      a.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); kaydet(); } });
      return el('div', { class: 'yigin sik' }, a, el('div', { class: 'kn-satir-alt' }, el('span', { class: 'ikincil' }, O.AD_NOT), sayi), hata,
        O.dugmeler(O.dgm('satir-kaydet', 'Kaydet', { tur: 'ana', simge: 'tik', tikla: kaydet }),
          O.dgm('baslangic', 'Başlangıç öner', { tur: 'sade', simge: 'lamba', etiket: 'Kutuya bir başlangıç cümlesi yaz; yeniden dokununca başkası gelir', tikla: function () {      // yazılmış cümlenin üstüne yazmaz
            var bos = !a.value.trim(), hazir = BASLANGIC.some(function (b) { return b.trim() === a.value.trim(); }); if (hazir) hal.bas++;
            if (bos || hazir) a.value = BASLANGIC[hal.bas % BASLANGIC.length];
            a.focus(); a.setSelectionRange(a.value.length, a.value.length); say(); tut('satir', function () { return { g: g, m: a.value }; });
          } }),
          o.vazgec ? ui.dugme('Vazgeç', { tur: 'sade', tikla: o.vazgec }) : null));
    }
    function satirSil(x) {
      P.yaz(function (k) { var i = k.satir.indexOf(O.kimlikle(k.satir, x.id)); return i < 0 ? null : { x: k.satir.splice(i, 1)[0], i: i }; }).then(function (c) {
        if (!c.tamam) { ui.bildir(O.OLMADI, { tur: 'uyari' }); return; } Z.yenile('[data-kn-bas]'); if (!c.v) return;
        ui.bildir('Satır silindi.', { geriAl: function () { P.yaz(function (k) { if (!O.kimlikle(k.satir, c.v.x.id)) k.satir.splice(Math.min(c.v.i, k.satir.length), 0, c.v.x); }).then(function (z) { if (!z.tamam) ui.bildir(O.OLMADI, { tur: 'uyari' }); Z.yenile(); }); } });
      });
    }
    function satirDuzelt(x) {
      var a = ui.metinAlani({ satir: 4, en: S.tekSatir, deger: x.metin }), hata = el('p', { class: 'uyari-satir', role: 'alert' });
      ui.pencere({ baslik: T.trTarih(x.g, { gun: true }), icerik: [ui.alan('Satırınız', a, { ipucu: O.AD_NOT }), hata], eylemler: [{ ad: 'Sil', tur: 'sade', tikla: function () { satirSil(x); } }, { ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
        var m = F.kirp(a.value, S.tekSatir); if (!m) { hata.textContent = 'Satır boş kalamaz; silmek için “Sil”e dokunun.'; return false; }
        return P.yaz(function (k) { var y = O.kimlikle(k.satir, x.id); if (y) y.metin = m; else k.satir.push({ id: x.id, g: x.g, metin: m }); }).then(function (c) { if (!c.tamam) { hata.textContent = O.OLMADI; return false; } Z.yenile(); ui.bildir('Satır düzeltildi.'); });
      } }] });
    }
    function satirOge(x, tarihli) {
      return el('li', { class: 'kn-kayit' }, el('div', { class: 'kn-kayit-ic' }, tarihli ? el('span', { class: 'ikincil' }, gunYaz(x.g, { gun: true })) : null, el('p', { class: 'kn-kayit-ne' }, x.metin)), O.kalem(T.trTarih(x.g) + ' satırını düzelt ya da sil', function () { satirDuzelt(x); }));
    }
    function gecmisteBugun(k) {
      var b = T.bugun(), L = [['Geçen yıl bugün', ayGeri(b, 12)], ['Geçen ay bugün', ayGeri(b, 1)]].map(function (x) { return [x[0], x[1], k.satir.filter(function (y) { return y.g === x[1]; })]; }).filter(function (x) { return x[2].length; });
      if (!L.length) return null;
      return O.kart('Geçmişte bugün', 'kn-hatirla', ui.baslik('tekrar', L.length === 1 ? L[0][0] : 'Geçmişte bugün'), L.map(function (x) {
        return el('div', { class: 'yigin sik' }, el('p', { class: 'ikincil' }, (L.length > 1 ? x[0] + ' · ' : '') + T.trTarih(x[1], { yil: true, gun: true })), x[2].map(function (y) { return el('blockquote', { class: 'kn-cumle' }, y.metin); }));
      }));
    }
    function satirSekmesi(kok) {
      var k = P.oku(), bugun = T.bugun(), g = hal.gun && hal.gun <= bugun ? hal.gun : bugun, ay = hal.ay || g.slice(0, 7), var_ = {}, B = k.satir.filter(function (x) { return x.g === g; }), A = F.yeniden(k.satir.filter(function (x) { return x.g.slice(0, 7) === ay && x.g !== g; }));
      k.satir.forEach(function (x) { var_[x.g] = (var_[x.g] || 0) + 1; });
      var yaz = O.kart('Tek satır', 'vurgu', O.bas('kalem', g === bugun ? 'Bugünden tek satır' : T.trTarih(g, { gun: true })), k.satir.length ? null : el('p', 'İlk satırınızı yazın. Bir cümle yeter.'),
        B.length ? el('ul', { class: 'kn-kayitlar' }, B.map(function (x) { return satirOge(x); })) : null);
      if (!B.length || hal.satirAcik) yaz.appendChild(satirForm(g, { vazgec: hal.satirAcik && B.length ? function () { hal.satirAcik = false; taslakKoy('satir', null); Z.yenile('[data-kn="bir-satir"]'); } : null }));
      else yaz.appendChild(O.dugmeler(O.dgm('bir-satir', 'Bir satır daha', { tur: 'sade', simge: 'arti', tikla: function () { hal.satirAcik = true; Z.yenile('[data-kn="satir"]'); } })));
      if (g !== bugun) yaz.appendChild(O.dugmeler(O.dgm('bugune', 'Bugüne dön', { tur: 'sade', simge: 'oksol', tikla: function () { hal.gun = null; hal.ay = null; Z.yenile('[data-kn-bas]'); } })));
      var ayKart = O.kart('Yazdığınız günler', '', ayIzgara({ ad: 'Yazdığınız günler', ay: ay, secili: g, bilgi: function (iso) { return { tur: var_[iso] ? ['b'] : [], soz: var_[iso] ? 'satır var' : '' }; }, sec: function (iso) { hal.gun = iso; hal.satirAcik = false; Z.yenile('[data-kn="g' + iso + '"]'); }, ayDegis: function (v) { hal.ay = v; Z.yenile(); } }),
        el('p', { class: 'ikincil' }, 'Noktalı günlerde satırınız var; dokununca açılır.'),
        k.satir.length && !P.ornekMi() ? O.dugmeler(ui.dugme('Metin dosyası olarak al', { tur: 'sade', simge: 'indir', etiket: 'Bütün satırlarımı metin dosyası olarak al', tikla: function () {
          var m = 'Masadayım · Defterim (' + T.trTarih(bugun, { yil: true }) + ')\n\n' + F.yeniden(P.oku().satir).reverse().map(function (x) { return T.trTarih(x.g, { yil: true, gun: true }) + '\n' + x.metin; }).join('\n\n') + '\n';
          ui.dosyaIndir('defterim-' + bugun + '.txt', m.replace(/\n/g, '\r\n'), 'text/plain'); ui.bildir('Defteriniz metin dosyası olarak indi.');
        } })) : null);
      var ayAd = T.AY[+ay.slice(5, 7) - 1] + ' ayında yazdıklarınız', liste = A.length ? O.kart(ayAd, '', ui.baslik('not', ayAd), el('ul', { class: 'kn-kayitlar' }, A.map(function (x) { return satirOge(x, true); }))) : null;
      kok.appendChild(O.ikiSutun([yaz, gecmisteBugun(k), liste], [ayKart], O.gizliNot(durur())));
    }
    function satirKarti() {
      return Z.bagla('kn-bugun', function (kok) {
        var k = P.oku(), b = T.bugun(), B = k.satir.filter(function (x) { return x.g === b; }), t = taslak().satir, yarim = O.nesne(t) && t.g === b;
        var kk = O.kart('Bugünden tek satır', 'kn-satirkart', ui.baslik('kalem', 'Bugünden tek satır', { tabindex: '-1' }));
        if (B.length && !hal.satirAcik) { kk.appendChild(el('blockquote', { class: 'kn-cumle' }, B[B.length - 1].metin)); kk.appendChild(O.dugmeler(ui.dugme('Defterimi aç', { tur: 'sade', simge: 'oksag', tikla: function () { git('defterim'); } }))); }
        else if (hal.satirAcik || yarim) kk.appendChild(satirForm(b, { odak: '.kn-satirkart .kart-baslik', vazgec: function () { hal.satirAcik = false; taslakKoy('satir', null); Z.yenile('.kn-satirkart .kart-baslik'); } }));
        else { kk.appendChild(O.dugmeler(O.dgm('satir-ac', 'Yaz', { simge: 'kalem', etiket: 'Bugünden tek satır yaz', tikla: function () { hal.satirAcik = true; Z.yenile('[data-kn="satir"]'); } }), ui.dugme('Defterimi aç', { tur: 'sade', tikla: function () { git('defterim'); } }))); }
        kok.appendChild(kk);
      });
    }

    /* ════════ Notlar ve sorulacaklar ════════ */
    function tr(x) { return String(x || '').toLocaleLowerCase('tr'); }
    function notAd(n) { if (n.baslik) return n.baslik; var i = String(n.metin || '').trim().split('\n')[0]; return i.length > 60 ? F.kirp(i, 57) + '…' : i || 'Not'; }
    function notlar() { return P.oku().notlar.map(F.notTemiz).filter(Boolean); }
    function notSirala(L) { return L.slice().sort(function (a, b) { return a.u === b.u ? 0 : a.u < b.u ? 1 : -1; }); }
    function sorular() { return notlar().filter(function (n) { return n.tur === 'soru' && !n.bitti; }).map(function (n) { return { id: n.id, baslik: n.baslik, metin: n.metin, kime: n.kime || null }; }); }
    function ekleNot(n) {
      n = O.nesne(n) ? n : {}; var b = T.bugun(), y = F.notTemiz({ id: V.kimlik(), g: b, u: b, baslik: n.baslik, metin: n.metin, tur: n.tur, bitti: 0, kime: n.kime });
      if (!y) return Promise.resolve('bos');
      return P.yaz(function (k) { if (k.notlar.length >= S.not) return 'dolu'; k.notlar.unshift(y); return 'tamam'; }).then(function (c) { return c.tamam ? c.v : 'olmadi'; });
    }
    var DOLU = 'Not yeriniz doldu (' + S.not + '\u00a0not). Eskiler silinmedi; yenisi için artık istemediğiniz bir notu silin.';
    function notAlanlari(n, degisti) {
      var o = { tur: n.tur === 'soru' ? 'soru' : 'not', kime: n.kime || null }, b = ui.girdi({ en: S.baslik, deger: n.baslik || '', yer: 'İsteğe bağlı' }), m = ui.metinAlani({ satir: 5, en: S.metin, deger: n.metin || '', yer: o.tur === 'soru' ? 'Sormak istediğiniz…' : 'Aklınızda kalsın istediğiniz…' });
      m.setAttribute('data-kn', 'not-metin');
      var kime = ui.alan('Kime sorulacak?', ui.cipSecim({ etiket: 'Kime sorulacak', secili: o.kime, bosOlabilir: true, secenekler: KIMLER.map(function (x) { return [x, KIME[x]]; }), degisti: function (v) { o.kime = v; if (degisti) degisti(); } })); kime.hidden = o.tur !== 'soru';
      var tur = ui.cipSecim({ etiket: 'Tür', secili: o.tur, secenekler: [['not', 'Not'], ['soru', 'Sorulacak']], degisti: function (v) { o.tur = v; kime.hidden = v !== 'soru'; m.setAttribute('placeholder', v === 'soru' ? 'Sormak istediğiniz…' : 'Aklınızda kalsın istediğiniz…'); if (degisti) degisti(); } });
      if (degisti) { b.addEventListener('input', degisti); m.addEventListener('input', degisti); }
      return { el: [tur, ui.alan('Başlık', b), ui.alan('Metin', m, { ipucu: O.AD_NOT }), kime], metin: m, al: function () { return { tur: o.tur, kime: o.tur === 'soru' ? o.kime : null, baslik: b.value, metin: m.value }; } };
    }
    function yeniForm() {
      var t = taslak().not, A, hata = el('p', { class: 'uyari-satir', role: 'alert' });
      A = notAlanlari(t, function () { tut('not', A.al); });
      function kaydet() {
        var y = A.al(); if (!F.kirp(y.metin, 9) && !F.kirp(y.baslik, 9)) { hata.textContent = 'Önce bir şey yazın.'; A.metin.focus(); return; }
        clearTimeout(zaman); taslakKoy('not', y);
        ekleNot(y).then(function (c) { if (c !== 'tamam') { hata.textContent = c === 'dolu' ? DOLU : O.OLMADI; return; } taslakKoy('not', null); hal.ara = ''; Z.yenile('[data-kn-bas]'); ui.bildir(y.tur === 'soru' ? 'Sorunuz listeye eklendi.' : 'Not kaydedildi.'); });
      }
      return O.kart('Not ya da soru', 'vurgu kn-yeninot', ui.baslik('kalem', 'Not ya da soru'), el('div', { class: 'yigin' }, A.el), hata,
        O.dugmeler(ui.dugme('Kaydet', { tur: 'ana', simge: 'tik', tikla: kaydet }), ui.dugme('Vazgeç', { tur: 'sade', tikla: function () { var y = A.al(); clearTimeout(zaman); function kapat() { taslakKoy('not', null); Z.yenile('[data-kn="yeni-not"]'); } if (F.kirp(y.metin, 40).length < 20) { kapat(); return; } ui.onayla({ siz: true, baslik: 'Yazdığınız not bırakılsın mı?', metin: 'Bu not kaydedilmez.', evet: 'Bırak', hayir: 'Yazmaya dön' }).then(function (e) { if (e) kapat(); }); } })));
    }
    function yeniAc(tur) { if (!taslak().not) taslakKoy('not', { tur: tur, baslik: '', metin: '', kime: null }); Z.yenile('[data-kn="not-metin"]'); }
    function notPencere(n) {
      var A = notAlanlari(n), hata = el('p', { class: 'uyari-satir', role: 'alert' });
      ui.pencere({ baslik: n.tur === 'soru' ? 'Sorulacak' : 'Not', genis: true, icerik: el('div', { class: 'yigin' }, el('p', { class: 'ikincil' }, gunYaz(n.g, { gun: true }) + (n.u !== n.g ? ' · düzeltme ' + gunYaz(n.u) : '')), A.el, hata), eylemler: [{ ad: 'Sil', tur: 'sade', tikla: function () { notSil(n); } }, { ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
        var y = F.notTemiz({ id: n.id, g: n.g, u: T.bugun(), baslik: A.al().baslik, metin: A.al().metin, tur: A.al().tur, kime: A.al().kime, bitti: n.bitti });
        if (!y) { hata.textContent = 'Not boş kalamaz; silmek için “Sil”e dokunun.'; return false; }
        return P.yaz(function (k) { var x = O.kimlikle(k.notlar, n.id); if (!x) { k.notlar.unshift(y); return; } ['baslik', 'metin', 'tur', 'u'].forEach(function (a) { x[a] = y[a]; }); if (y.kime) x.kime = y.kime; else delete x.kime; }).then(function (c) { if (!c.tamam) { hata.textContent = O.OLMADI; return false; } Z.yenile(); ui.bildir('Not düzeltildi.'); });
      } }] });
    }
    function notSil(n) {
      P.yaz(function (k) { var i = k.notlar.indexOf(O.kimlikle(k.notlar, n.id)); return i < 0 ? null : { x: k.notlar.splice(i, 1)[0], i: i }; }).then(function (c) {
        if (!c.tamam) { ui.bildir(O.OLMADI, { tur: 'uyari' }); return; } Z.yenile('[data-kn-bas]'); if (!c.v) return;
        ui.bildir(n.tur === 'soru' ? 'Soru silindi.' : 'Not silindi.', { geriAl: function () { P.yaz(function (k) { if (!O.kimlikle(k.notlar, c.v.x.id)) k.notlar.splice(Math.min(c.v.i, k.notlar.length), 0, c.v.x); }).then(function (z) { if (!z.tamam) ui.bildir(O.OLMADI, { tur: 'uyari' }); Z.yenile(); }); } });
      });
    }
    function soruIsaret(n, bitti) {
      P.yaz(function (k) { var x = O.kimlikle(k.notlar, n.id); if (x) { x.bitti = bitti; x.u = T.bugun(); } }).then(function (c) {
        if (!c.tamam) { ui.bildir(O.DEGISMEDI, { tur: 'uyari' }); return; } Z.yenile('[data-kn-soru-bas]');
        if (bitti) ui.bildir('Soruldu olarak işaretlendi.', { sure: 9000, eylem: { ad: 'Yanıtı yaz', tikla: function () { var x = notlar().filter(function (y) { return y.id === n.id; })[0]; if (x) notPencere(x); } } });
      });
    }
    function notKart(n) {
      return el('li', { class: 'kart kn-notkart' }, el('div', { class: 'kart-ust' }, el('h3', { class: 'kn-okuma-ad' }, notAd(n)), n.tur === 'soru' ? ui.rozet(n.bitti ? 'Soruldu' : 'Sorulacak', n.bitti ? 'iyi' : 'mavi') : null),
        n.metin && n.metin.trim() !== notAd(n) ? el('p', { class: 'kn-kirp6 kn-satirli' }, n.metin) : null, el('p', { class: 'ikincil' }, (n.kime ? KIME[n.kime] + ' · ' : '') + gunYaz(n.u)),
        O.dugmeler(ui.dugme('Aç', { tur: 'ikinci', etiket: 'Aç ve düzelt: ' + notAd(n), tikla: function () { notPencere(n); } })));
    }
    function notlarCiz(kok) {
      var L = notSirala(notlar()), N = L.filter(function (n) { return n.tur !== 'soru'; }), Q = L.filter(function (n) { return n.tur === 'soru' && !n.bitti; }), R = L.filter(function (n) { return n.tur === 'soru' && n.bitti; }), yeni = O.nesne(taslak().not), izgara = el('div'), sol = [], sag = [];
      if (yeni) sol.push(yeniForm());
      function izgaraCiz() {      // arama yazılınca sorulacaklarda da arar; arama yokken ızgarada yalnız notlar durur
        var a = tr(hal.ara).trim(), G = a ? L.filter(function (n) { return tr(n.baslik + ' ' + n.metin + ' ' + (n.kime ? KIME[n.kime] : '')).indexOf(a) >= 0; }) : N;
        ui.bosalt(izgara);
        if (!G.length) { if (a) izgara.appendChild(O.kart('Sonuç', '', el('p', { role: 'status' }, 'Bu aramaya uyan not yok.'))); return; }
        izgara.appendChild(el('ul', { class: 'kn-okuma-izgara' }, G.slice(0, hal.cok).map(notKart)));
        if (G.length > hal.cok) izgara.appendChild(O.dugmeler(O.dgm('cok', 'Daha eskileri göster', { tikla: function () { hal.cok += 24; izgaraCiz(); } })));
      }
      var nk = O.kart('Notlarım', '', el('div', { class: 'kart-ust' }, O.bas('not', 'Notlarım'), O.dgm('yeni-not', 'Yeni not', { tur: 'ana', simge: 'arti', tikla: function () { yeniAc('not'); } })));
      if (!N.length) nk.appendChild(el('p', 'Aklınızda kalsın istediğinizi buraya yazın.'));
      if (L.length > 3 || hal.ara) {
        var ara = ui.girdi({ tur: 'search', deger: hal.ara, yer: 'Notlarda ara', 'aria-label': 'Notlarda ara', 'data-kn': 'ara', autocomplete: 'off' });
        ara.addEventListener('input', function () { hal.ara = ara.value; izgaraCiz(); }); nk.appendChild(ara);
      }
      if (L.length && !P.ornekMi()) nk.appendChild(O.dugmeler(ui.dugme('Metin dosyası olarak al', { tur: 'sade', simge: 'indir', etiket: 'Bütün notlarımı metin dosyası olarak al', tikla: function () {
        var m = 'Masadayım · Notlarım (' + T.trTarih(T.bugun(), { yil: true }) + ')\n\n' + notSirala(notlar()).map(function (n) { return notAd(n) + '\n' + T.trTarih(n.g, { yil: true }) + (n.tur === 'soru' ? ' · ' + (n.bitti ? 'soruldu' : 'sorulacak') + (n.kime ? ' · ' + KIME[n.kime] : '') : '') + '\n\n' + n.metin; }).join('\n\n--------------------\n\n') + '\n';
        ui.dosyaIndir('notlarim-' + T.bugun() + '.txt', m.replace(/\n/g, '\r\n'), 'text/plain'); ui.bildir('Notlarınız metin dosyası olarak indi.');
      } })));
      izgaraCiz(); if (!yeni) sol.push(nk); sol.push(izgara);      // form açıkken boş başlık kartı durmaz
      var sk = O.kart('Sorulacaklar', '', el('div', { class: 'kart-ust' }, ui.baslik('soru', 'Sorulacaklar', { tabindex: '-1', 'data-kn-soru-bas': '1' }), yeni ? null : O.dgm('yeni-soru', 'Soru ekle', { tur: 'ikinci', simge: 'arti', tikla: function () { yeniAc('soru'); } })));
      if (!Q.length) sk.appendChild(el('p', R.length ? 'Bekleyen soru yok.' : ogr ? 'Zümreden ya da veli görüşmesinden önce sorularınızı burada toplayın.' : 'Veli toplantısından önce sorularınızı burada toplayın.'));
      else KIMLER.concat([null]).forEach(function (kime) {
        var G = Q.filter(function (n) { return (KIMLER.indexOf(n.kime) >= 0 ? n.kime : null) === kime; }); if (!G.length) return;
        sk.appendChild(el('div', { class: 'yigin sik' }, el('h3', { class: 'kn-gun-bas' }, kime ? KIME[kime] : 'Kime olduğu yazılmamış'), el('ul', { class: 'kn-soru-liste' }, G.map(function (n) {
          return el('li', el('button', { type: 'button', class: 'kn-soru-ad', 'aria-label': 'Aç ve düzelt: ' + notAd(n), onclick: function () { notPencere(n); } }, el('b', notAd(n)), n.metin && n.metin.trim() !== notAd(n) ? el('span', { class: 'kn-iki-satir ikincil' }, n.metin) : null), ui.dugme('Soruldu', { tur: 'ikinci', simge: 'tik', etiket: 'Soruldu: ' + notAd(n), tikla: function () { soruIsaret(n, 1); } }));
        }))));
      });
      if (R.length) sk.appendChild(ui.akordeon('Sorulmuş olanlar', el('ul', { class: 'kn-soru-liste' }, R.slice(0, 30).map(function (n) { return el('li', el('button', { type: 'button', class: 'kn-soru-ad', 'aria-label': 'Aç: ' + notAd(n), onclick: function () { notPencere(n); } }, el('b', notAd(n)), el('span', { class: 'ikincil' }, gunYaz(n.u))), ui.dugme('Geri koy', { tur: 'sade', etiket: 'Yeniden sorulacaklara koy: ' + notAd(n), tikla: function () { soruIsaret(n, 0); } })); }))));
      sag.push(sk);
      if (hal.soruOnce) {      // Bugün'deki "Sorulacaklar"dan gelindiyse telefonda da önce sorular; bilgisayarda notlar yandaki sütuna geçer (boş sütun kalmaz)
        sag = sol.splice(yeni ? 1 : 0); sol.push(sk);
      }
      kok.appendChild(O.ikiSutun(sol, sag, O.gizliNot(durur())));
    }
    function notParam(p) { hal.ara = ''; hal.cok = 24; hal.soruOnce = p === 'soru'; if ((p === 'yeni' || p === 'yeni-soru') && !taslak().not) taslakKoy('not', { tur: p === 'yeni-soru' ? 'soru' : 'not', baslik: '', metin: '', kime: null }); }
    function ekran(kap, param) { notParam(Array.isArray(param) ? param[0] : param); kap.appendChild(Z.bagla('kn-ekran', notlarCiz)); }
    function defter(kap, param) {
      var p = Array.isArray(param) ? param[0] : param; hal.gun = typeof p === 'string' && T.gecerli(p) && p <= T.bugun() ? p : null; hal.ay = null; hal.satirAcik = false;
      hal.sekme = ['notlar', 'soru', 'yeni', 'yeni-soru'].indexOf(p) >= 0 ? 'notlar' : 'satir'; notParam(p);
      kap.appendChild(Z.bagla('kn-ekran', function (kok) {
        var govde = el('div', { role: 'tabpanel', 'aria-label': hal.sekme === 'notlar' ? 'Notlar ve sorulacaklar' : 'Bugünden tek satır' }), sek = ui.sekmeler({ etiket: 'Defterim', secili: hal.sekme, sekmeler: [{ kod: 'satir', ad: 'Bugünden tek satır' }, { kod: 'notlar', ad: 'Notlar ve sorulacaklar' }], degisti: function (v) { hal.sekme = v; Z.yenile('[role="tab"][aria-selected="true"]'); } });
        kok.appendChild(el('div', { class: 'yigin' }, sek, govde)); if (hal.sekme === 'notlar') notlarCiz(govde); else satirSekmesi(govde);
      }));
    }
    function bugunKarti() {
      if (!sorular().length) return null;
      return Z.bagla('kn-bugun', function (kok) {
        var Q = sorular(); kok.hidden = !Q.length; if (!Q.length) return;
        kok.appendChild(O.kart('Sorulacaklar', '', ui.baslik('soru', 'Sorulacaklar'), el('ul', { class: 'kn-gun-liste' }, Q.slice(0, 3).map(function (n) { return el('li', el('b', notAd(n)), n.kime ? el('span', { class: 'ikincil' }, KIME[n.kime]) : null); })), O.dugmeler(ui.dugme('Hepsini aç', { tur: 'sade', simge: 'oksag', etiket: 'Sorulacakların hepsini aç', tikla: function () { git(NOT_KOD, 'soru'); } }))));
      });
    }

    /* ════════ Takvim ════════ */
    var ORNEKLER = ogr ? ['Yazılı haftası', 'Seminer', 'Zümre günü', 'Veli görüşmesi'] : ['Veli toplantısı', 'Deneme günü', 'Karne günü', 'Okul gezisi'], ornekSinav = [];
    var TUR = { resmi: ['Resmî', 'mavi', 'r'], benim: ['Sizin', 'iyi', 'b'], tatil: ['Tatil', 'sari', 't'] };
    function secilenSinav() { var L = P.ornekMi() ? ornekSinav : V.ic('takvimSinav_' + rol); return O.dizi(L).filter(function (x) { return typeof x === 'string'; }).slice(0, 12); }
    function rolSinav() { try { return O.dizi(s.programlar ? s.programlar() : []).filter(function (x, i, L) { return typeof x === 'string' && x && L.indexOf(x) === i; }); } catch (e) { return []; } }
    function sinavYukle() { var X = CM.sinav; if (X && !X.hazir && !X.hata && X.yukle) X.yukle().then(function () { if (!O.yaziliyor()) Z.yenile(); }); }
    function resmiler(bugun) {
      var X = CM.sinav, L = []; if (!X || !X.hazir) return L;
      rolSinav().concat(secilenSinav()).forEach(function (kod, i, A) { if (A.indexOf(kod) !== i) return; var p = null; try { p = X.program(kod); } catch (e) { p = null; } if (p) L = L.concat(sinavTarihleri(p, bugun)); });
      return L;
    }
    function benim() { return O.dizi(P.al('tarihler')).map(F.tarihTemiz).filter(Boolean).map(function (x) { return { id: x.id, t: x.t, ad: x.ad, tur: 'benim', uid: 'tarih-' + x.id }; }); }
    function tatiller() { try { return O.dizi(s.tatiller ? s.tatiller() : []).filter(function (x) { return O.nesne(x) && T.gecerli(x.t) && x.ad; }).map(function (x) { return { t: x.t, bitis: T.gecerli(x.bitis) && x.bitis > x.t ? x.bitis : null, ad: F.kirp(String(x.ad), S.baslik), tur: 'tatil' }; }); } catch (e) { return []; } }
    /* Günü hiç değişmeyen resmî tatiller (2429 sayılı Kanun). Dinî bayramların günü her yıl değiştiği için burada yazmaz; öğretmen kendi programına ekler. */
    var SABIT_TATIL = [['01-01', 'Yılbaşı'], ['04-23', 'Ulusal Egemenlik ve Çocuk Bayramı'], ['05-01', 'Emek ve Dayanışma Günü'], ['05-19', 'Atatürk’ü Anma, Gençlik ve Spor Bayramı'], ['07-15', 'Demokrasi ve Millî Birlik Günü'], ['08-30', 'Zafer Bayramı'], ['10-29', 'Cumhuriyet Bayramı']];
    function sabitTatiller(bugun, kendi) {
      var y = +bugun.slice(0, 4), L = [];
      [y, y + 1].forEach(function (yil) { SABIT_TATIL.forEach(function (x) { var t = yil + '-' + x[0]; if (!kendi.some(function (k) { return k.t <= t && (k.bitis || k.t) >= t; })) L.push({ t: t, bitis: null, ad: x[1], tur: 'tatil', sabit: true }); }); });
      return L;
    }
    function hepsi(bugun) { var tt = tatiller(); return resmiler(bugun).concat(benim(), tt, sabitTatiller(bugun, tt)).sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; }); }
    function yaklasan(gun) { var b = T.bugun(), son = T.ekle(b, gun || 14); return hepsi(b).filter(function (x) { return (x.bitis || x.t) >= b && x.t <= son; }).map(function (x) { return { t: x.t, ad: x.ad, tur: x.tur }; }); }
    function tarihSil(x) {
      P.yaz(function (k, kisi) { var L = O.dizi(kisi.tarihler), i = L.indexOf(O.kimlikle(L, x.id)); return i < 0 ? null : { x: L.splice(i, 1)[0], i: i }; }).then(function (c) {
        if (!c.tamam) { ui.bildir(O.OLMADI, { tur: 'uyari' }); return; } Z.yenile('[data-kn-bas]'); if (!c.v) return;
        ui.bildir('Tarih silindi.', { geriAl: function () { P.yaz(function (k, kisi) { if (!Array.isArray(kisi.tarihler)) kisi.tarihler = []; if (!O.kimlikle(kisi.tarihler, c.v.x.id)) kisi.tarihler.splice(Math.min(c.v.i, kisi.tarihler.length), 0, c.v.x); }).then(function (z) { if (!z.tamam) ui.bildir(O.OLMADI, { tur: 'uyari' }); Z.yenile(); }); } });
      });
    }
    function tarihForm() {
      var F0 = hal.tAcik, t = ui.girdi({ tur: 'date', deger: F0.t || '', min: '2020-01-01', max: '2099-12-31' }), a = ui.girdi({ en: S.baslik, deger: F0.ad || '', yer: 'ör. ' + ORNEKLER[0], 'data-kn': 'tarih-ad' }), hata = el('p', { class: 'uyari-satir', role: 'alert' });
      t.addEventListener('input', function () { F0.t = t.value; }); a.addEventListener('input', function () { F0.ad = a.value; });
      function kaydet() {
        var ad = F.kirp(a.value, S.baslik), g = t.value;
        if (!T.gecerli(g)) { hata.textContent = 'Bir tarih seçin.'; t.focus(); return; } if (!ad) { hata.textContent = 'Bu tarihte ne olduğunu yazın.'; a.focus(); return; }
        P.yaz(function (k, kisi) {
          if (!Array.isArray(kisi.tarihler)) kisi.tarihler = []; var x = F0.id ? O.kimlikle(kisi.tarihler, F0.id) : null;
          if (x) { x.t = g; x.ad = ad; return 'tamam'; } if (kisi.tarihler.length >= S.tarih) return 'dolu'; kisi.tarihler.push({ id: F0.id || V.kimlik(), t: g, ad: ad }); return 'tamam';
        }).then(function (c) { if (!c.tamam || c.v !== 'tamam') { hata.textContent = c.tamam ? 'Tarih yeriniz doldu (' + S.tarih + '). Eskiler silinmedi; geçmiş bir tarihi silebilirsiniz.' : O.OLMADI; return; } hal.tAcik = null; hal.tAy = g.slice(0, 7); hal.tGun = g; Z.yenile('[data-kn-bas]'); ui.bildir('Tarih kaydedildi.'); });
      }
      a.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); kaydet(); } });
      return O.kart('Tarih ekle', 'vurgu', ui.baslik('arti', F0.id ? 'Tarihi düzelt' : 'Tarih ekle'), ui.alan('Tarih', t), ui.alan('Ne var?', a, { ipucu: O.AD_NOT }),
        ui.cipDuzen(el('div', { class: 'cipler', role: 'group', 'aria-label': 'Hazır adlar' }, ORNEKLER.map(function (m) { return el('button', { type: 'button', class: 'cip', onclick: function () { a.value = m; F0.ad = m; a.focus(); } }, m); }))), hata,
        O.dugmeler(ui.dugme('Kaydet', { tur: 'ana', simge: 'tik', tikla: kaydet }), ui.dugme('Vazgeç', { tur: 'sade', tikla: function () { hal.tAcik = null; Z.yenile('[data-kn="tarih-ekle"]'); } }),
          F0.id ? ui.dugme('Sil', { tur: 'sade', simge: 'cop', etiket: 'Bu tarihi sil', tikla: function () { hal.tAcik = null; tarihSil({ id: F0.id }); } }) : null));
    }
    function tarihOge(x, bugun) {
      var u = TUR[x.tur];
      return el('li', { class: 'kn-tarih' }, el('span', { class: 'kn-tarih-gun', 'aria-hidden': 'true' }, el('b', String(+x.t.slice(8, 10))), el('span', T.AY[+x.t.slice(5, 7) - 1].slice(0, 3))),
        el('div', { class: 'kn-tarih-govde' }, el('b', x.ad), el('span', { class: 'ikincil' }, gunYaz(x.t, { gun: true }) + (x.bitis ? ' – ' + gunYaz(x.bitis) : '') + (x.t >= bugun ? ' · ' + kalan(x.t, bugun) : '')), x.tur === 'benim' ? null : el('span', { class: 'kn-tarih-alt' }, ui.rozet(u[0], u[1]), x.kaynak ? el('a', { class: 'dugme sade', href: x.kaynak, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Resmî kaynağı aç: ' + x.ad + ' (yeni sekme)' }, 'Kaynak') : null)),
        x.tur === 'benim' ? O.kalem(x.ad + ', ' + T.trTarih(x.t) + ': düzelt ya da sil', function () { hal.tAcik = { id: x.id, t: x.t, ad: x.ad }; Z.yenile('[data-kn="tarih-ad"]'); }) : null);
    }
    function dosyaVer(ad, m) { if (P.ornekMi()) { ui.bildir('Örnekte takvim dosyası inmez.'); return; } ui.dosyaIndir(ad, m, 'text/calendar'); ui.bildir('Takvim dosyası indi. Dosyayı açıp takviminize ekleyin.'); }
    function kendimGunKarti() {
      var k = P.oku(), G = k.gunler || { g: { 2: [2, 4], 3: [1, 3, 5], 4: [1, 2, 4, 6], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7] }[k.gun], s: '20:00' }, acik = k.yollar.filter(function (y) { return y.durum === 'acik' || !y.durum; }), hata = el('p', { class: 'uyari-satir', role: 'alert' });
      var gc = ui.cipSecim({ etiket: 'Kendim için günlerim', coklu: true, secili: G.g, secenekler: [1, 2, 3, 4, 5, 6, 7].map(function (n) { return [n, T.GUN_KISA[n % 7], T.GUN[n % 7]]; }) }), st = ui.girdi({ tur: 'time', deger: G.s });
      [].forEach.call(gc.children, function (b, i) { b.setAttribute('aria-label', T.GUN[(i + 1) % 7]); });
      if (!acik.length) return null;
      return O.kart('Kendim için günlerim', '', ui.baslik('filiz', 'Kendim için günlerim'), ui.alan('Hangi günler?', gc), ui.alan('Saat', st), hata, O.dugmeler(O.dgm('gunler-ekle', 'Takvime ekle', { simge: 'takvim', etiket: 'Kendim için günlerimi takvime ekle', tikla: function () {
        var y = F.gunlerTemiz({ g: gc.al().slice().sort(), s: st.value }); if (!y) { hata.textContent = 'En az bir gün seçin.'; return; } hata.textContent = '';
        P.yaz(function (z) { z.gunler = y; }).then(function (c) { if (!c.tamam) ui.bildir(O.DEGISMEDI, { tur: 'uyari' }); dosyaVer('masadayim-kendim-icin.ics', icsGunler(y, acik[0].dk || 15, new Date())); Z.yenile(); });
      } })), el('p', { class: 'ikincil' }, 'Telefonunuzun takviminde yalnız “Masadayım · Kendim için” yazar.'));
    }
    function sinavKarti() {
      var X = CM.sinav, r = rolSinav(), sec = secilenSinav(); if (!X) return null;
      if (!X.hazir) return O.kart('Sınavlar', '', ui.baslik('hedef', 'Hangi sınavlar?'), el('p', { class: 'ikincil', role: 'status' }, X.hata ? 'Sınav tarihleri yüklenemedi. Bağlantınız varken sayfayı yenileyebilirsiniz.' : 'Sınav tarihleri hazırlanıyor…'));
      var L = X.siraliProgramlar ? X.siraliProgramlar() : X.programlar(), rAd = r.map(function (kod) { var p = X.program(kod); return p ? p.kisaAd || p.ad : ''; }).filter(Boolean);
      var c = ui.cipSecim({ etiket: 'Takvimde görünecek sınavlar', coklu: true, secili: sec, secenekler: L.filter(function (p) { return r.indexOf(p.kod) < 0; }).map(function (p) { return [p.kod, p.kisaAd || p.ad]; }), degisti: function (v) { if (P.ornekMi()) ornekSinav = v; else V.ic('takvimSinav_' + rol, v.length ? v : undefined); setTimeout(function () { Z.yenile(); }, 0); } });
      return O.kart('Sınavlar', '', ui.baslik('hedef', 'Hangi sınavlar?'), rAd.length ? el('p', (ogr ? 'Sınıflarınızdan gelen: ' : 'Çocuğunuzun sınavı: ') + rAd.join(', ') + '.') : el('p', 'Tarihlerini görmek istediğiniz sınavları seçin.'), rAd.length ? ui.akordeon('Başka sınav ekle', c, { acik: sec.length > 0 || window.innerWidth >= 1024 }) : c);
    }
    function takvimCiz(kok) {
      var bugun = T.bugun(), H = hepsi(bugun), G = H.filter(function (x) { return (x.bitis || x.t) >= bugun && (!x.sabit || x.t <= T.ekle(bugun, 60)); }), eski = F.yeniden(benim().filter(function (x) { return x.t < bugun; }).map(function (x) { x.g = x.t; return x; })), k = P.oku(), kg = {}, ay = hal.tAy || bugun.slice(0, 7), sec = hal.tGun, sol = [], sag = [];
      sinavYukle();
      k.kayit.forEach(function (r) { if (r.yol) kg[r.g] = 1; });
      function gununki(iso) { return H.filter(function (x) { return x.t <= iso && (x.bitis || x.t) >= iso; }); }
      if (hal.tAcik) sol.push(tarihForm());
      var yk = O.kart('Yaklaşan tarihler', '', el('div', { class: 'kart-ust' }, O.bas('takvim', 'Yaklaşanlar'), hal.tAcik ? null : O.dgm('tarih-ekle', 'Tarih ekle', { tur: 'ana', simge: 'arti', tikla: function () { hal.tAcik = { t: sec && sec >= bugun ? sec : '', ad: '' }; Z.yenile('[data-kn="tarih-ad"]'); } })));
      if (!G.length) yk.appendChild(ui.davet({ simge: 'takvim', metin: ogr ? 'Yaklaşan tarih yok. Yazılı haftanızı ya da seminer tarihinizi ekleyin.' : 'Yaklaşan resmî tarih yok. Kendi tarihinizi ekleyebilirsiniz.' }));
      else {
        yk.appendChild(el('ul', { class: 'kn-tarihler' }, G.slice(0, 8).map(function (x) { return tarihOge(x, bugun); })));
        if (G.length > 8) yk.appendChild(ui.akordeon('Sonraki tarihler', el('ul', { class: 'kn-tarihler' }, G.slice(8).map(function (x) { return tarihOge(x, bugun); }))));
        if (G.some(function (x) { return x.tur === 'resmi'; })) yk.appendChild(el('p', { class: 'ikincil' }, 'Resmî tarihler kurumun yayımladığı takvimden alınmıştır; değişirse kurumun duyurusu geçerlidir.'));
      }
      var dosyalik = G.filter(function (x) { return x.uid && x.t >= bugun; });
      if (dosyalik.length) yk.appendChild(O.dugmeler(ui.dugme('Hepsini takvime ekle', { simge: 'takvim', etiket: 'Yaklaşan tarihlerin hepsini telefonumun takvimine ekle', tikla: function () { dosyaVer('masadayim-tarihler.ics', icsTarihler(dosyalik, new Date())); } })));
      if (eski.length) yk.appendChild(ui.akordeon('Geçmiş tarihlerim', el('ul', { class: 'kn-tarihler' }, eski.slice(0, 60).map(function (x) { return tarihOge(x, bugun); }))));
      var secG = sec ? gununki(sec) : [], ayk = O.kart('Ay görünümü', '', ayIzgara({ ad: 'Ay görünümü', ay: ay, ileri: true, secili: sec, bilgi: function (iso) {
        var L = gununki(iso), t = L.map(function (x) { return TUR[x.tur][2]; }).filter(function (x, i, A) { return A.indexOf(x) === i; }), soz = L.map(function (x) { return x.ad; }); if (kg[iso]) { t.push('k'); soz.push('Kendim için'); } return { tur: t, soz: soz.join(', ') };
      }, sec: function (iso) { hal.tGun = iso; Z.yenile('[data-kn="g' + iso + '"]'); }, ayDegis: function (v) { hal.tAy = v; hal.tGun = null; Z.yenile(); } }),
      el('ul', { class: 'kn-ay-anahtar' }, [['r', 'Resmî tarih'], ['b', 'Sizin tarihiniz'], ['t', 'Tatil'], ['k', 'Kendim için']].map(function (x) { return el('li', el('i', { class: x[0], 'aria-hidden': 'true' }), x[1]); })),
      sec ? el('div', { class: 'kn-gun', role: 'status' }, el('h3', { class: 'kn-gun-bas' }, T.trTarih(sec, { gun: true, yil: true })), secG.length || kg[sec] ? el('ul', { class: 'kn-gun-liste' }, secG.map(function (x) { return el('li', x.ad); }), kg[sec] ? el('li', 'Kendim için adımı attınız.') : null) : el('p', { class: 'ikincil' }, 'Bu günde kayıtlı tarih yok.')) : null,
      sec && sec >= bugun ? O.dugmeler(ui.dugme('Bu güne tarih ekle', { tur: 'sade', simge: 'arti', tikla: function () { hal.tAcik = { t: sec, ad: '' }; Z.yenile('[data-kn="tarih-ad"]'); } })) : null);
      sol.push(ayk, yk);
      var sk = sinavKarti(), gk = kendimGunKarti(), sAd = rolSinav().concat(secilenSinav()).map(function (kod) { var p = null; try { p = CM.sinav.program(kod); } catch (e) { p = null; } return p ? p.kisaAd || p.ad : ''; }).filter(function (x, i, A) { return x && A.indexOf(x) === i; });
      if (sk) sag.push(CM.acilir.kart(sk, { ekran: 'takvim', kod: 'sinavlar', ilk: !sAd.length || window.innerWidth >= 1024, ozet: sAd.length ? sAd.join(' · ') : 'Henüz seçilmedi' }));
      if (gk) sag.push(CM.acilir.kart(gk, { ekran: 'takvim', kod: 'gunler', ilk: false, ozet: k.gunler ? k.gunler.g.map(function (g) { return T.GUN_KISA[g % 7]; }).join(', ') + ' · ' + k.gunler.s : 'Telefonunuzun takvimine eklenir' }));
      try { O.dizi(s.takvimEk ? s.takvimEk() : []).forEach(function (x) { if (x && x.nodeType === 1) sag.push(x); }); } catch (e) { /* yok say */ }
      kok.appendChild(O.ikiSutun(sol, sag));
    }
    function takvim(kap, param) { var p = Array.isArray(param) ? param[0] : param; hal.tAy = null; hal.tGun = null; hal.tAcik = p === 'yeni' ? { t: '', ad: '' } : null; kap.appendChild(Z.bagla('kn-ekran', takvimCiz)); }

    return {
      ekran: ekran, defter: defter, takvim: takvim, satirKarti: satirKarti, bugunKarti: bugunKarti, sorular: sorular, yaklasan: yaklasan, temiz: temiz,
      ekle: function (n) { return ekleNot(n).then(function (c) { if (c === 'tamam' && !O.yaziliyor()) Z.yenile(); return c === 'tamam'; }); },
      birlestir: function (kisi) {
        var bos = { tamam: true, tarih: 0, hafta: 0, sigmayan: 0 }, G = temiz(kisi); if (!G) return Promise.resolve(bos);
        return P.yaz(function (k, x) { return katKisi(x, JSON.parse(JSON.stringify(G))); }).then(function (c) { if (!c.tamam) { bos.tamam = false; return bos; } c.v.tamam = true; if (!O.yaziliyor()) Z.yenile(); return c.v; });
      }
    };
  }
  CM.rolNot = { kur: kur, _saf: { temiz: temiz, katKisi: katKisi, icsTarihler: icsTarihler, icsGunler: icsGunler, sinavTarihleri: sinavTarihleri, ayGeri: ayGeri, kalan: kalan, katla: katla } };
})();
