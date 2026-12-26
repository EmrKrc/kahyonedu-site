/* Masadayım · sınav sayfalarının küçük ortak betiği (23.12, w067). Yalnız sekiz "…-calisma-programi" sayfasında yüklenir; masanın parçası değildir.
   Tek kaynak: veri/sinavlar.json. İki iş yapar:
   1) #geriSayim: "X gün kaldı" + başvuru satırı. Yalnız resmî ve gelecekteki tarihle çizilir; tarihi açıklanmayan ya da geçmiş sınavda sayaç çizilmez.
      Başvuru satırı sayaçtaki sınavın kendi başvurusudur. Sayaca girmeyen oturumların (YDS sayfasında e-YDS) başvurusu ayrı satırdır ve sayaca bağlı değildir.
      Sayfada birden çok sınav varsa (KPSS) sayının başına hangisi olduğu yazılır; resmî tarihi olmayanlar tek satırda söylenir.
      Gün, yerel takvim günüyle sayılır (saat ve saat dilimi karışmaz); gece yarısı ve sayfaya dönüşte yeniden hesaplanır.
   2) #netHesap: doğru ve yanlıştan net. Kural veriden (yanlisGoturur: 3 → 3 yanlış 1 doğruyu siler · 4 → 4 yanlış · 0 → yanlış götürmez). Puan tahmini YOKTUR.
   Betik ya da internet yoksa iki kutu da gizli kalır; sayfadaki düz tarih yazısı aynen durur. Hiçbir şey saklanmaz, hiçbir yere gönderilmez. */
(function (g) {
  'use strict';
  var d = g.document;
  var AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

  /* ---------- gün hesabı (yerel takvim günü) ---------- */
  function iso(t) { function iki(n) { return (n < 10 ? '0' : '') + n; } return t.getFullYear() + '-' + iki(t.getMonth() + 1) + '-' + iki(t.getDate()); }
  function parca(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? [+m[1], +m[2], +m[3]] : null; }
  function gecerli(s) { var p = parca(s); if (!p) return false; var t = new Date(p[0], p[1] - 1, p[2]); return t.getFullYear() === p[0] && t.getMonth() === p[1] - 1 && t.getDate() === p[2]; }
  /* a − b, gün. İki tarih de takvim günüdür: saat dilimi ve yaz saati sonucu değiştirmez. */
  function gunFark(a, b) { var x = parca(a), y = parca(b); return Math.round((Date.UTC(x[0], x[1] - 1, x[2]) - Date.UTC(y[0], y[1] - 1, y[2])) / 86400000); }
  /* Tarihin içindeki boşluklar bölünmezdir (BB): dar ekranda '11 / Şubat 2027' diye iki satıra ayrılmaz; satır tarihten önce ya da sonra kırılır. */
  var BB = '\u00a0';
  function trTarih(s) { var p = parca(s); return p[2] + BB + AY[p[1] - 1] + BB + p[0] + BB + GUN[new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()]; }

  /* ---------- sayfanın sınavı ---------- */
  /* 'kpss' → kpss-lisans, kpss-onlisans, kpss-ortaogretim, kpss-a · öbürleri tek program */
  function programlari(veri, kod) {
    var L = veri && Array.isArray(veri.programlar) ? veri.programlar : [];
    return L.filter(function (p) { return p && typeof p.kod === 'string' && (p.kod === kod || p.kod.indexOf(kod + '-') === 0); });
  }
  function aralik(x) { return Array.isArray(x) && x.length === 2 && gecerli(x[0]) && gecerli(x[1]) && x[0] <= x[1] ? x : null; }
  /* → { sayac: {gun, ad, tarih, prog} | null, basvuru: {tur: 'yakin' | 'suruyor', gun, ad, adlar, bas, son} | null, ek: [basvuru…], acik: [program adı…] }
     sayac: bugün ya da sonraki ilk resmî sınav günü. haric: adı bununla başlayan oturumlar gün sayacına ve ana başvuru satırına girmez (YDS sayfasında e-YDS).
     basvuru: önce sayaçtaki sınavın kendi başvurusu (sürüyorsa ya da yaklaşıyorsa); o bittiyse sayfanın öbür sınavlarından önce süren (son günü en yakın), yoksa en yakın başlayacak olan.
     ek: haric oturumların başvurusu, sayaca BAĞLI DEĞİL, en çok iki satır. İlki adında 'once' geçen (YDS sayfasında İngilizce) süren ya da en yakın başvuru, o yoksa sıradaki;
         ikincisi yalnız o an süren başka bir başvuru varsa.
     acik: resmî ve gelecekte tarihi olmayan programlar (KPSS sayfasında lisans, ön lisans, ortaöğretim). */
  function hesapla(progs, bugun, haric, once) {
    var S = [], B = [], E = [], gordu = {}, acik = [];
    function sira(a, b) { return (a.tur === b.tur ? 0 : a.tur === 'suruyor' ? -1 : 1) || (a.gun - b.gun); }
    (progs || []).forEach(function (p) {
      var resmi = false, pad = String(p.kisaAd || p.ad || '');
      (Array.isArray(p.tarihler) ? p.tarihler : []).forEach(function (t) {
        if (!t || t.durum !== 'resmi' || !gecerli(t.tarih) || t.tarih < bugun) return;
        var ad = String(t.ad || pad), dis = !!(haric && ad.indexOf(haric) === 0), b = aralik(t.basvuru), k, a;
        if (!dis) { resmi = true; S.push({ gun: gunFark(t.tarih, bugun), ad: ad, tarih: t.tarih, prog: pad }); }
        if (!b || b[1] < bugun || b[1] > t.tarih) return;
        a = b[0] + b[1];
        if (!dis && gordu[a]) { gordu[a].adlar.push(ad); return; }   // aynı başvuru birden çok oturumun (TYT, AYT, YDT) ise bir kez
        k = { tur: b[0] <= bugun ? 'suruyor' : 'yakin', gun: b[0] <= bugun ? gunFark(b[1], bugun) : gunFark(b[0], bugun), ad: ad, adlar: [ad], bas: b[0], son: b[1] };
        if (dis) E.push(k); else { gordu[a] = k; B.push(k); }
      });
      if (!resmi && pad) acik.push(pad);
    });
    S.sort(function (a, b) { return a.gun - b.gun; });
    B.sort(sira); E.sort(sira);
    var s = S[0] || null, kendi = s ? B.filter(function (b) { return b.adlar.indexOf(s.ad) >= 0; })[0] : null;
    var ilk = (once ? E.filter(function (e) { return e.ad.indexOf(once) >= 0; })[0] : null) || E[0] || null;
    var iki = ilk ? E.filter(function (e) { return e !== ilk && e.tur === 'suruyor'; })[0] : null;
    return { sayac: s, basvuru: s ? (kendi || B[0] || null) : null, ek: [ilk, iki].filter(function (x) { return !!x; }), acik: acik };
  }
  /* 'A, B ve C' */
  function liste(L) { return L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' ve ' + L[L.length - 1]; }

  /* ---------- net ---------- */
  function sayi(n) { return (Math.round(n * 100) / 100).toFixed(2).replace(/\.?0+$/, '').replace('.', ',').replace(/^-/, '−'); }
  function tamMi(s) { return /^\d+$/.test(s); }
  /* dogru, yanlis: kutuya yazılan metin · soru: testin soru sayısı · kural: kaç yanlış bir doğruyu siler (0: götürmez)
     → { bos: true } (henüz yazılmadı) | { hata: '…', kutu: [doğru kutusu hatalı mı, yanlış kutusu hatalı mı] } | { net, bosSoru }
     kutu: yalnız hatanın olduğu kutu işaretlenir; ikisinin toplamı fazlaysa ikisi, test seçilmemişse hiçbiri. */
  function net(dogru, yanlis, soru, kural) {
    var D = String(dogru == null ? '' : dogru).trim(), Y = String(yanlis == null ? '' : yanlis).trim();
    if (!D && !Y) return { bos: true };
    if (/^[-−]/.test(D) || /^[-−]/.test(Y)) return { hata: 'Eksi sayı olmaz. Doğru ve yanlış sayını 0 ya da daha büyük yaz.', kutu: [/^[-−]/.test(D), /^[-−]/.test(Y)] };
    if ((D && !tamMi(D)) || (Y && !tamMi(Y))) return { hata: 'Yalnız tam sayı yaz (örnek: 28).', kutu: [!!D && !tamMi(D), !!Y && !tamMi(Y)] };
    var a = D ? parseInt(D, 10) : 0, b = Y ? parseInt(Y, 10) : 0;
    if (!(soru > 0)) return { hata: 'Önce testi seç.', kutu: [false, false] };
    if (a > soru || b > soru || a + b > soru) return { hata: 'Bu testte ' + soru + ' soru var. Doğru ile yanlışın toplamı ' + soru + '’' + ekDat(soru) + ' geçemez; şu an ' + (a + b) + '.', kutu: a > soru || b > soru ? [a > soru, b > soru] : [true, true] };
    return { net: kural > 0 ? a - b / kural : a, bosSoru: soru - a - b };
  }
  /* Sayının yönelme eki (40’ı, 50’yi, 80’i, 120’yi, 60’ı): son okunan heceye göre. */
  function ekDat(n) {
    var s = String(n), son = +s.charAt(s.length - 1), on = +s.charAt(s.length - 2) || 0;
    if (son) return ['', 'i', 'yi', 'ü', 'ü', 'i', 'yı', 'yi', 'i', 'u'][son];
    if (on) return ['', 'u', 'yi', 'u', 'ı', 'yi', 'ı', 'i', 'i', 'ı'][on];
    return /000$/.test(s) ? 'i' : 'ü';
  }
  function kuralYazi(kural) {
    return kural > 0 ? kural + ' yanlış 1 doğruyu siler. Net = doğru − yanlış ÷ ' + kural + '.' : 'Yanlış cevap doğruyu götürmez. Net, doğru sayındır.';
  }
  /* Sayfanın testleri: her oturumun her testi ayrı (net test test hesaplanır). Aynı test birden çok programda varsa bir kez.
     ad: testin kendi adı BAŞTA ('Genel Kültür (60 soru)'): telefonda kapalı kutu kesilse de testler birbirinden ayrılır.
     grup: birden çok testi olan oturumun adı; seçim kutusunda grup başlığı olur (tek testli oturumda boş).
     Aynı ad iki oturumda geçiyorsa (YKS'de Fen Bilimleri) oturumun kısa adı ayraç içine eklenir: 'Fen Bilimleri (40 soru · AYT)'. */
  function testleri(progs) {
    var L = [], gordu = {}, say = {};
    (progs || []).forEach(function (p) {
      (Array.isArray(p.oturumlar) ? p.oturumlar : []).forEach(function (o) {
        var T = Array.isArray(o.testler) ? o.testler : [], kisa = String(o.ad || '').split(' · ')[0];
        T.forEach(function (t) {
          if (!t || !(t.soru > 0) || gordu[t.kod]) return;
          gordu[t.kod] = 1;
          say[t.ad] = (say[t.ad] || 0) + 1;
          L.push({ kod: t.kod, soru: t.soru, tad: String(t.ad), kisa: kisa, grup: T.length > 1 && o.ad && o.ad !== t.ad ? String(o.ad) : '' });
        });
      });
    });
    L.forEach(function (x) { x.ad = x.tad + ' (' + x.soru + ' soru' + (say[x.tad] > 1 && x.grup && x.kisa ? ' · ' + x.kisa : '') + ')'; delete x.tad; delete x.kisa; });
    return L;
  }

  var API = { iso: iso, gunFark: gunFark, trTarih: trTarih, programlari: programlari, hesapla: hesapla, liste: liste, net: net, sayi: sayi, kuralYazi: kuralYazi, testleri: testleri, ekDat: ekDat };
  g.MasadayimSinavSayfa = API;
  if (!d || !d.getElementById) return;

  /* Sitenin kökü bu betiğin adresinden okunur (betik çalışırken; sonradan currentScript boştur). */
  var kokAdres = (function () { try { var s = d.currentScript && d.currentScript.src; return s ? s.replace(/js\/disari\/[^\/]*$/, '') : '/'; } catch (e) { return '/'; } })();

  /* ---------- çizim ---------- */
  function el(ad, oz) {
    var e = d.createElement(ad), i, c;
    if (oz) Object.keys(oz).forEach(function (k) { e.setAttribute(k, oz[k]); });
    for (i = 2; i < arguments.length; i++) { c = arguments[i]; if (c == null) continue; e.appendChild(typeof c === 'string' ? d.createTextNode(c) : c); }
    return e;
  }
  function bosalt(e) { while (e.firstChild) e.removeChild(e.firstChild); }

  /* Sayfadaki ek bilgiler kutunun kendi özniteliklerinden: data-sayac-haric (sayaca girmeyen oturum adının başı), data-haric-not (o oturumların kısa açıklaması),
     data-haric-ilk (o oturumlardan öne alınacak olanın adında geçen söz). */
  function sayacCiz(kap, progs) {
    var not = kap.getAttribute('data-haric-not') || '';
    var h = hesapla(progs, iso(new Date()), kap.getAttribute('data-sayac-haric') || '', kap.getAttribute('data-haric-ilk') || ''), s = h.sayac, b = h.basvuru;
    bosalt(kap);
    if (!s && !h.ek.length) { kap.hidden = true; return; }
    if (s) {
      var kimin = progs.length > 1 && s.prog ? s.prog + ': ' : '';   // sayfada birden çok sınav var: sayı hangisinin, başa yazılır
      kap.appendChild(s.gun === 0 ? el('p', { class: 'gs-gun' }, kimin ? kimin + 'sınav bugün' : 'Sınav bugün') : el('p', { class: 'gs-gun' }, kimin || null, el('b', null, String(s.gun)), BB + 'gün kaldı'));
      kap.appendChild(el('p', { class: 'gs-ad' }, s.ad + BB + '· ' + trTarih(s.tarih)));
      if (kimin && h.acik.length) kap.appendChild(el('p', { class: 'gs-ad' }, liste(h.acik) + ' için tarih açıklanmadı.'));
      if (b) {
        var kime = b.adlar.indexOf(s.ad) < 0 ? ' (' + b.ad + ')' : '';
        kap.appendChild(el('p', { class: 'gs-bas' }, b.tur === 'suruyor'
          ? 'Başvuru sürüyor' + kime + ': son gün ' + trTarih(b.son) + (b.gun === 0 ? ' (bugün)' : '')
          : 'Başvuruya ' + b.gun + BB + 'gün' + kime + ': ' + trTarih(b.bas) + BB + '– ' + trTarih(b.son)));
      }
    }
    h.ek.forEach(function (e) {
      kap.appendChild(el('p', { class: 'gs-bas' }, e.ad + (not ? ' (' + not + ')' : '') + BB + '· ' + (e.tur === 'suruyor'
        ? 'başvuru sürüyor: son gün ' + trTarih(e.son) + (e.gun === 0 ? ' (bugün)' : '')
        : 'başvuruya ' + e.gun + BB + 'gün: ' + trTarih(e.bas) + BB + '– ' + trTarih(e.son))));
    });
    kap.hidden = false;
  }

  function netCiz(kap, progs) {
    var T = testleri(progs), kural = progs.length && typeof progs[0].yanlisGoturur === 'number' ? progs[0].yanlisGoturur : null;
    bosalt(kap);
    if (!T.length || kural === null) { kap.hidden = true; return; }
    var sec = el('select', { id: 'netTest' }), dg = el('input', { id: 'netDogru', type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: '4', 'aria-describedby': 'netSonuc' }),
      yn = el('input', { id: 'netYanlis', type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: '4', 'aria-describedby': 'netSonuc' }),
      sonuc = el('p', { id: 'netSonuc', class: 'net-sonuc', role: 'status' });
    var grupEl = null, grupAd = '';
    T.forEach(function (t) {
      if (t.grup !== grupAd) { grupAd = t.grup; grupEl = grupAd ? sec.appendChild(el('optgroup', { label: grupAd })) : null; }
      (grupEl || sec).appendChild(el('option', { value: String(t.soru) }, t.ad));
    });
    function yaz() {
      var r = net(dg.value, yn.value, +sec.value, kural);
      sonuc.className = 'net-sonuc' + (r.hata ? ' uyari' : '');
      sonuc.textContent = r.bos ? '' : r.hata ? r.hata : 'Net: ' + sayi(r.net) + ' · Boş: ' + r.bosSoru;
      [dg, yn].forEach(function (x, i) { if (r.hata && r.kutu[i]) x.setAttribute('aria-invalid', 'true'); else x.removeAttribute('aria-invalid'); });
    }
    [sec, dg, yn].forEach(function (x) { x.addEventListener('input', yaz); x.addEventListener('change', yaz); });
    kap.appendChild(el('h2', null, 'Netini hesapla'));
    kap.appendChild(el('p', null, kuralYazi(kural)));
    kap.appendChild(el('div', { class: 'net-form' },
      /* Tek testli sınavda (YDS) seçilecek bir şey yoktur: uzun test adı kutuda kesilmesin diye düz yazı olarak yazılır, satıra sığmazsa alt satıra iner. */
      T.length === 1 ? el('div', { class: 'net-test' }, 'Test', el('span', { class: 'net-tek' }, T[0].ad)) : el('label', { class: 'net-test', for: 'netTest' }, 'Test', sec),
      el('label', { for: 'netDogru' }, 'Doğru', dg),
      el('label', { for: 'netYanlis' }, 'Yanlış', yn)));
    kap.appendChild(sonuc);
    kap.hidden = false;
  }

  function basla() {
    var gs = d.getElementById('geriSayim'), nh = d.getElementById('netHesap'), kod = gs ? gs.getAttribute('data-sinav') : nh ? nh.getAttribute('data-sinav') : null;
    /* Kutuların yeri sayfada baştan ayrılıdır (görünmeyen .yer satırları): yavaş internette yazı aşağı itilmez. Bilgi gelmezse yer de kapanır. */
    function kapat() { [gs, nh].forEach(function (x) { if (x) x.hidden = true; }); }
    if (!kod || !g.fetch) { kapat(); return; }
    g.fetch(kokAdres + 'veri/sinavlar.json', { credentials: 'same-origin' }).then(function (y) { if (!y.ok) throw new Error('yok'); return y.json(); }).then(function (veri) {
      var progs = programlari(veri, kod), sonGun = iso(new Date()), zaman = null;
      if (!progs.length) { kapat(); return; }
      if (nh) { try { netCiz(nh, progs); } catch (e) { nh.hidden = true; } }
      if (!gs) return;
      function ciz() { try { sayacCiz(gs, progs); } catch (e) { gs.hidden = true; } }
      function gunDenetle() { var b = iso(new Date()); if (b !== sonGun) { sonGun = b; ciz(); } }
      function geceyiKur() {
        var n = new Date(), y = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 2);
        if (zaman) g.clearTimeout(zaman);
        zaman = g.setTimeout(function () { gunDenetle(); geceyiKur(); }, Math.min(y - n, 2147483000));
      }
      ciz(); geceyiKur();
      d.addEventListener('visibilitychange', function () { if (!d.hidden) gunDenetle(); });
      g.addEventListener('pageshow', gunDenetle); g.addEventListener('focus', gunDenetle);
    }).catch(kapat);   // internet ya da dosya yok: kutular gizlenir, sayfadaki düz tarih yazısı durur
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', basla); else basla();
})(typeof window !== 'undefined' ? window : this);
