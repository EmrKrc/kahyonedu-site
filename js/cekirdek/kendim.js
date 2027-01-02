/* Masadayım · "Kendim için" (24.12): veli ve öğretmen masasında AYNI kod. Bugünkü adım, yollar, süre sayacı, "Bu haftam" / "Haftalık bakışım", "Sessiz saat" / "Odak".
   Hiçbir koleksiyon adı bilmez: okuma ve yazma dışarıdan verilen al / degistir ile olur (veli: veli_ek._veli, öğretmen: ogr_ek['.ayar']).

   CM.kendim.kur({ rol:'veli'|'ogretmen', al(alan, vars), degistir(fn) → Promise<bool>, git(kod, param), ornek: bool | işlev, ekSatirlar(hb)? }) →
     { bugunKarti() → öğe · ekran(kap, param) · haftam(kap) · sessiz(kap) · temiz(gelen) · birlestir(gelen) → Promise · varMi() · calisiyor() · kapat() · sifirla() · yenile() }
   CM.kendim.ornekVeri(rol) → { kendim, tarihler, hafta }: "Örnekle gez" için uydurma kayıt · CM.kendim.ortak: okuma.js ve rolnot.js'in de kullandığı parçalar.

   KAYIT (kişi nesnesinin içinde)
     kendim { gun: 2..7, yollar:[{id, kod|null, ad, dk, bas, durum:'acik'|'ara'|'bitti', sira, kendi?, gec?}], kayit:[{id, yol|null, g, dk, ne, sonra, adim|null, tur?}],
              satir:[{id, g, metin}] (Defterim: rolnot.js), yildiz:['V3'] (Okumalar: saklananlar), notlar:[{id, g, u, baslik, metin, tur:'not'|'soru', bitti, kime?}] (rolnot.js),
              gunler?:{g:[1..7], s:'20:00'} (Takvim'e eklenen günler) }
     hafta  [{id: haftanın Pazartesisi, tek, iyi, degis}]
     kendi: kişinin kendi yazdığı adım · gec: geçilen hazır adımların numaraları · tur:'sessiz' → Sessiz saat / Odak kaydı (yol boş olabilir).
     Aynı anda en çok 3 yol açık olur. Sınır dolunca HİÇBİR kayıt silinmez; yenisi yazılmaz ve söylenir. Yazım depodaki hâle göre yapılır, kayıt kimliğiyle bulunur.
   SÜREN SAYAÇ kayıt değildir: iç kayıtta durur (V.ic 'kendim_veli' | 'kendim_ogretmen'; yedeğe girmez). Süre zaman damgasıyla ölçülür: sayfa arkada kalsa, yenilense,
     gece yarısı geçse de doğrudur. Bir oturum tek kayıttır ve BAŞLADIĞI güne yazılır (iki güne bölünmez: bir akşam iki gün sayılmasın).
     Süre bitince kayıt hemen yazılır; "Bugün ne yaptınız?" cümlesi sonra aynı kayda eklenir. Yazılan taslak iç kayıtta durur; sayfa kapansa da geri gelir.
   Seri, puan, can, sıralama, haftalar arası karşılaştırma yoktur; tutmayan hafta için hiçbir söz söylenmez. Yazılan her şey yalnız metin olarak çizilir (textContent). */
(function () {
  'use strict';
  var w = window, CM = w.CM = w.CM || {};
  var ui = CM.ui, V = CM.veri;
  if (!ui || !V || CM.kendim) return;
  var el = ui.el, T = ui.tarih, D = w.document;
  var S = { yol: 12, acik: 3, kayit: 1500, satir: 1500, not: 300, yildiz: 200, hafta: 520, tarih: 200, ad: 40, ne: 200, sonra: 120, kendi: 120, tekSatir: 280, baslik: 80, metin: 4000, haftaSoz: 240, dk: 720, adim: 60 };
  var UNUTULDU = 4 * 3600000;      // ileri sayan sayaç bu süreyi geçtiyse açık unutulmuş olabilir: süre sorulmadan yazılmaz
  var KISA = 30000;                // yarım dakikadan kısa süre yazılmaz
  var KIMLIK = /^[A-Za-z0-9_-]{1,40}$/, OKUMA = /^[A-Z]{1,2}\d{1,3}$/;
  var KIME = ['toplanti', 'ogretmen', 'cocuk', 'veli', 'zumre', 'ogrenci', 'idare'];
  var AD_NOT = 'Buraya kişi adı yazmanız gerekmez.';
  var OLMADI = 'Kaydedilemedi. Yazdıklarınız duruyor; yeniden deneyin.', DEGISMEDI = 'Değişiklik kaydedilemedi; yeniden deneyin.';

  /* Başlıkların kendi simgeleri (24×24, arayuz.js ile aynı çizgi dili) */
  var CIZ = {
    cizim: 'M4 20h16M7 16.2V13l8-8 3.2 3.2-8 8zM13 7l3.2 3.2',
    orgu: 'M11 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM5.6 7.8c4.3.6 8.3 4.7 8.9 10M4.1 12.6c2.6.3 5 2.7 5.3 6.2M9.7 5.1c4 .8 7.2 4 8 7.9M15.5 17.4c1.4 1.5 3 2.3 5 2.3',
    muzik: 'M9 17.5V6l10.5-2v11.5M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19.5 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
    satranc: 'M12 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.5 9.5h7M10.3 9.5c0 3-.9 5.2-2.8 7h9c-1.9-1.8-2.8-4-2.8-7M6.5 20.5h11v-4h-11z',
    mutfak: 'M5 10.5h14V16a3.5 3.5 0 0 1-3.5 3.5h-7A3.5 3.5 0 0 1 5 16zM3 10.5h18M9 7.5c0-1.3 1-1.2 1-2.5M14 7.5c0-1.3 1-1.2 1-2.5',
    fotograf: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6z',
    guzelyazi: 'M4 16c3.5 0 4.5-10 7-10s-1.5 10 1 10c2 0 2-4.500 4-4.500s.8 4 4 4M4 20h16',
    bulmaca: 'M4.5 4.5h15v15h-15zM9.500 4.500v15M14.500 4.500v15M4.500 9.500h15M4.500 14.500h15',
    saksi: 'M7 14.5h10l-1.2 6H8.2zM12 14.5V10M12 10a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6zM12 13c1.1-1.4 2.4-1.8 4-1.6',
    alet: 'M14.500 6.500a4 4 0 0 1 4.800-1.800l-2.500 2.500.7 1.900 1.900.7 2.500-2.500A4 4 0 0 1 16 12l-7.500 7.500a2.100 2.100 0 0 1-3-3L13 9a4 4 0 0 1 1.500-2.500z',
    hatira: 'M4.500 5h15v14h-15zM7.500 16l3-4 2.500 2.500 1.500-1.500 2 3M9 8.800h.01'
  };
  function simgeAd(ad) { return CIZ[ad] || (ui.SIMGE[ad] ? ad : 'filiz'); }
  function simge(ad, boyut) { return ui.simge(simgeAd(ad), { boyut: boyut || 24 }); }

  /* ════════ temizlik ve saf hesaplar (depoya dokunmaz; kendim_dene.js bunları tek tek dener) ════════ */
  function nesne(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function dizi(x) { return Array.isArray(x) ? x : []; }
  function kes(m, n) { m = m.slice(0, n); return /[\uD800-\uDBFF]$/.test(m) ? m.slice(0, -1) : m; }      // yarım kalan emoji bırakılmaz
  function kirp(x, n) { return typeof x === 'string' ? kes(x.replace(/[\u0000-\u001F\u007F\u2028\u2029\s]+/g, ' ').trim(), n) : ''; }
  function kirpCok(x, n) { return typeof x === 'string' ? kes(x.replace(/\r\n?|\u2028|\u2029/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\s+$/, ''), n) : ''; }
  function tam(x, en, cok) { return typeof x === 'number' && isFinite(x) ? Math.max(en, Math.min(cok, Math.round(x))) : null; }
  function kimlikMi(x) { return typeof x === 'string' && KIMLIK.test(x) && !(x in Object.prototype); }
  function gunMu(x) { return typeof x === 'string' && T.gecerli(x); }
  function gunSayi(x) { return typeof x === 'number' && x >= 2 && x <= 7 && x % 1 === 0 ? x : null; }

  function yolTemiz(y) {
    if (!nesne(y) || !kimlikMi(y.id)) return null;
    var ad = kirp(y.ad, S.ad); if (!ad) return null;
    var t = { id: y.id, kod: typeof y.kod === 'string' && /^[a-z0-9-]{1,24}$/.test(y.kod) ? y.kod : null, ad: ad, dk: tam(y.dk, 1, 240) || 15, bas: gunMu(y.bas) ? y.bas : T.bugun(),
      durum: ['acik', 'ara', 'bitti'].indexOf(y.durum) >= 0 ? y.durum : 'acik', sira: tam(y.sira, 0, 9999) || 0 };
    var kendi = kirp(y.kendi, S.kendi), gec = dizi(y.gec).filter(function (n, i, L) { return typeof n === 'number' && n % 1 === 0 && n >= 1 && n <= S.adim && L.indexOf(n) === i; }).slice(0, S.adim);
    if (kendi) t.kendi = kendi; if (gec.length) t.gec = gec;
    return t;
  }
  function kayitTemiz(r) {
    if (!nesne(r) || !kimlikMi(r.id) || !gunMu(r.g)) return null;
    var t = { id: r.id, yol: kimlikMi(r.yol) ? r.yol : null, g: r.g, dk: tam(r.dk, 0, S.dk) || 0, ne: kirp(r.ne, S.ne), sonra: kirp(r.sonra, S.sonra), adim: tam(r.adim, 1, S.adim) };
    if (r.tur === 'sessiz') t.tur = 'sessiz';
    return t;
  }
  function satirTemiz(x) { if (!nesne(x) || !kimlikMi(x.id) || !gunMu(x.g)) return null; var m = kirp(x.metin, S.tekSatir); return m ? { id: x.id, g: x.g, metin: m } : null; }
  function notTemiz(n) {
    if (!nesne(n) || !kimlikMi(n.id)) return null;
    var t = { id: n.id, g: gunMu(n.g) ? n.g : T.bugun(), u: gunMu(n.u) ? n.u : gunMu(n.g) ? n.g : T.bugun(), baslik: kirp(n.baslik, S.baslik), metin: kirpCok(n.metin, S.metin), tur: n.tur === 'soru' ? 'soru' : 'not', bitti: n.bitti === 1 || n.bitti === true ? 1 : 0 };
    if (!t.baslik && !t.metin.trim()) return null;
    if (KIME.indexOf(n.kime) >= 0) t.kime = n.kime;
    return t;
  }
  function tarihTemiz(x) { if (!nesne(x) || !kimlikMi(x.id) || !gunMu(x.t)) return null; var a = kirp(x.ad, S.baslik); return a ? { id: x.id, t: x.t, ad: a } : null; }
  function haftaTemiz(x) {
    if (!nesne(x) || !gunMu(x.id) || T.haftaBasi(x.id) !== x.id) return null;
    var t = { id: x.id, tek: kirp(x.tek, S.haftaSoz), iyi: kirpCok(x.iyi, S.haftaSoz), degis: kirp(x.degis, S.haftaSoz) };
    return t.tek || t.iyi.trim() || t.degis ? t : null;
  }
  function gunlerTemiz(x) {
    if (!nesne(x)) return null;
    var g = dizi(x.g).filter(function (n, i, L) { return typeof n === 'number' && n % 1 === 0 && n >= 1 && n <= 7 && L.indexOf(n) === i; }).sort();
    return g.length ? { g: g, s: typeof x.s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.s) ? x.s : '20:00' } : null;
  }
  function tekil(L, temizle, cok) {
    var var_ = {}, C = [];
    dizi(L).slice(0, 20000).forEach(function (x) { var t = temizle(x); if (!t || var_['_' + t.id] === 1 || C.length >= cok) return; var_['_' + t.id] = 1; C.push(t); });
    return C;
  }
  /* Yedekten gelen (ya da bozuk) kendim → temiz kopya; işe yarar hiçbir şey yoksa null. */
  function temiz(g) {
    if (!nesne(g)) return null;
    var k = { yollar: tekil(g.yollar, yolTemiz, S.yol * 4), kayit: tekil(g.kayit, kayitTemiz, S.kayit), satir: tekil(g.satir, satirTemiz, S.satir), yildiz: [], notlar: tekil(g.notlar, notTemiz, S.not) }, gl = gunlerTemiz(g.gunler);
    if (gunSayi(g.gun)) k.gun = g.gun;
    if (gl) k.gunler = gl;
    dizi(g.yildiz).slice(0, 500).forEach(function (a) { if (typeof a === 'string' && OKUMA.test(a) && k.yildiz.indexOf(a) < 0 && k.yildiz.length < S.yildiz) k.yildiz.push(a); });
    return k.gun || k.gunler || k.yollar.length || k.kayit.length || k.satir.length || k.notlar.length || k.yildiz.length ? k : null;
  }
  function katla(a) { return String(a || '').replace(/\s+/g, ' ').trim().toLocaleLowerCase('tr'); }
  function kimlikle(L, id) { for (var i = 0; i < L.length; i++) if (L[i] && L[i].id === id) return L[i]; return null; }
  function acikSay(L) { return L.filter(function (y) { return y && (y.durum === 'acik' || !y.durum); }).length; }
  function hazirla(k) { ['yollar', 'kayit', 'satir', 'yildiz', 'notlar'].forEach(function (a) { if (!Array.isArray(k[a])) k[a] = []; }); return k; }
  /* Kimliği cihazda olan satır EZİLMEZ, yalnız olmayan eklenir; sınıra sığmayan sayılır, cihazdaki hiçbir satır düşmez. → eklenen sayısı */
  function ekle(L, G, sinir, say, once) {
    var var_ = {}, n = 0; L.forEach(function (x) { if (x) var_['_' + x.id] = 1; });
    G.forEach(function (x) { if (var_['_' + x.id] === 1) return; if (L.length >= sinir) { say.sigmayan++; return; } if (once) once(x); L.push(x); n++; });
    return n;
  }
  /* Temiz geleni (G) cihazdakine (k) katar. Aynı hazır başlık (kod) ya da aynı adla yazılmış yol cihazda başka kimlikle duruyorsa ikinci kopyası açılmaz;
     gelen kayıtları cihazdaki yola bağlanır. Dördüncü açık yol "ara verildi" olarak gelir (kaybolmaz). */
  function kat(k, G) {
    var say = { yol: 0, kayit: 0, satir: 0, not: 0, okuma: 0, sigmayan: 0 }, es = {};
    hazirla(k);
    if (!gunSayi(k.gun) && G.gun) k.gun = G.gun;
    if (!gunlerTemiz(k.gunler) && G.gunler) k.gunler = G.gunler;
    G.yollar.forEach(function (y) {
      if (kimlikle(k.yollar, y.id)) return;
      var ayni = k.yollar.filter(function (x) { return x && (y.kod ? x.kod === y.kod : !x.kod && katla(x.ad) === katla(y.ad)); })[0];
      if (ayni) { es['_' + y.id] = ayni.id; return; }
      if (k.yollar.length >= S.yol) { say.sigmayan++; return; }
      if (y.durum === 'acik' && acikSay(k.yollar) >= S.acik) y.durum = 'ara';
      k.yollar.push(y); say.yol++;
    });
    say.kayit = ekle(k.kayit, G.kayit, S.kayit, say, function (r) { if (r.yol && es['_' + r.yol]) r.yol = es['_' + r.yol]; });
    say.satir = ekle(k.satir, G.satir, S.satir, say);
    say.not = ekle(k.notlar, G.notlar, S.not, say);
    G.yildiz.forEach(function (a) { if (k.yildiz.indexOf(a) < 0) { if (k.yildiz.length >= S.yildiz) { say.sigmayan++; return; } k.yildiz.push(a); say.okuma++; } });
    return say;
  }
  /* Ekranın okuduğu hâl: bozuk satır çizimi düşürmez, kayda dokunulmaz. */
  function goster(k) {
    k = nesne(k) ? k : {};
    function gunlu(L) { return dizi(L).filter(function (r) { return nesne(r) && typeof r.id === 'string' && gunMu(r.g); }); }
    return {
      gun: gunSayi(k.gun) || 3, gunVar: !!gunSayi(k.gun), gunler: gunlerTemiz(k.gunler),
      yollar: dizi(k.yollar).filter(function (y) { return nesne(y) && typeof y.id === 'string' && typeof y.ad === 'string' && y.ad; }).slice().sort(function (a, b) { return (+a.sira || 0) - (+b.sira || 0); }),
      kayit: gunlu(k.kayit), satir: gunlu(k.satir).filter(function (x) { return typeof x.metin === 'string' && x.metin; }), yildiz: dizi(k.yildiz),
      notlar: dizi(k.notlar).filter(function (n) { return nesne(n) && typeof n.id === 'string'; })
    };
  }
  /* Haftanın özeti (Pazartesi–Pazar). gun: yalnız bir yola bağlı kayıtların günleri sayılır; başlıksız Sessiz saat süreye girer, "3 günden 2'si"ne girmez. */
  function hafta(k, hb) {
    var o = { hb: hb, bit: T.ekle(hb, 6), gunler: [], gun: 0, dk: 0, cumle: 0, liste: [], yollar: {} }, i;
    for (i = 0; i < 7; i++) o.gunler.push({ iso: T.ekle(hb, i), dk: 0, n: 0, kendim: 0 });
    k.kayit.forEach(function (r) {
      if (r.g < hb || r.g > o.bit) return;
      var g = o.gunler[T.gunFark(r.g, hb)], dk = +r.dk > 0 ? +r.dk : 0; if (!g) return;
      g.dk += dk; g.n++; o.dk += dk; if (r.yol) g.kendim++; if (r.ne) o.cumle++;
      var a = r.yol || '_sessiz'; o.yollar[a] = (o.yollar[a] || 0) + dk; o.liste.push(r);
    });
    o.gun = o.gunler.filter(function (g) { return g.kendim > 0; }).length;
    return o;
  }
  var EK = { 1: '’i', 2: '’si', 3: '’ü', 4: '’ü', 5: '’i', 6: '’sı', 7: '’si' };
  /* "Bu hafta 3 günden 2'si." · seçilen gün sayısı geçildiyse yalnız gün sayısı · hiç yoksa yargısız tek cümle */
  function haftaSoz(k, h) {
    if (!h.gun) return k.kayit.length ? 'Kaldığınız yer burada.' : 'İlk adımınız burada.';
    return h.gun <= k.gun ? 'Bu hafta ' + k.gun + ' günden ' + h.gun + EK[h.gun] + '.' : 'Bu hafta ' + h.gun + '\u00a0gün.';
  }
  function yolKayit(k, id) { return k.kayit.filter(function (r) { return r.yol === id; }); }
  /* Dizideki sıra değil gün belirler (yedekten dönen eski kayıtlar sona eklenir); aynı günde sonra yazılan yenidir. */
  function yeniden(L) { return L.map(function (r, i) { return [r, i]; }).sort(function (a, b) { return a[0].g === b[0].g ? b[1] - a[1] : a[0].g < b[0].g ? 1 : -1; }).map(function (x) { return x[0]; }); }
  function sonKayit(k, id) { return yeniden(yolKayit(k, id))[0] || null; }
  /* Bugünün adımı: kişinin kendi yazdığı › sıradaki hazır adım › geçen sefer kendine bıraktığı not › yalnız başlık. H: hazır adımların metinleri (dizi) */
  function adimBul(k, y, H) {
    var bitti = {}, i, son = sonKayit(k, y.id), kalan = null;
    yolKayit(k, y.id).forEach(function (r) { if (r.adim) bitti[r.adim] = 1; });
    H = dizi(H);
    for (i = 1; i <= H.length; i++) if (!bitti[i] && dizi(y.gec).indexOf(i) < 0) { kalan = i; break; }
    if (y.kendi) return { tur: 'kendi', metin: y.kendi, kalan: kalan, not: son && son.sonra || '' };
    if (kalan) return { tur: 'hazir', no: kalan, toplam: H.length, metin: H[kalan - 1], not: son && son.sonra || '' };
    if (son && son.sonra) return { tur: 'sonra', metin: son.sonra, not: '', hazirBitti: H.length > 0 };
    return { tur: 'serbest', metin: '', not: '', hazirBitti: H.length > 0 };
  }
  /* "Hatırlıyor musunuz?": en az 7 gün önce yazılmış bir cümle. Hafta boyunca aynı cümledir (haftada en çok bir yenisi çıkar). */
  function hatirla(k, bugun, id) {
    var L = k.kayit.filter(function (r) { return r.ne && (!id || r.yol === id) && T.gunFark(bugun, r.g) >= 7; });
    if (!L.length) return null;
    return L[Math.abs(Math.round(T.gunFark(T.haftaBasi(bugun), '2026-01-05') / 7)) % L.length];
  }
  /* Sayaç: geçen süre (ms). Saat geri alınsa da eksiye düşmez; geri sayan sayaç kendi süresini aşmaz. */
  function gecen(d, simdi) {
    var g = (+d.birikim || 0) + (d.duraklat ? 0 : Math.max(0, simdi - d.bas));
    return d.tip === 'geri' ? Math.min(d.sure, g) : g;
  }
  function sayacGecerli(d) {
    return nesne(d) && kimlikMi(d.id) && (d.tip === 'say' || d.tip === 'geri') && (d.faz === 'calis' || d.faz === 'yaz') && typeof d.bas === 'number' && isFinite(d.bas) && gunMu(d.g) && (d.tip !== 'geri' || d.sure > 0);
  }
  function iki(n) { return ('0' + n).slice(-2); }
  function sureYaz(ms, yukari) {
    var sn = Math.max(0, yukari ? Math.ceil(ms / 1000) : Math.floor(ms / 1000)), s = Math.floor(sn / 3600), d = Math.floor((sn % 3600) / 60), k = sn % 60;
    return (s ? s + ':' + iki(d) : String(d)) + ':' + iki(k);
  }

  /* ════════ okuma / yazma ve çizim düzeneği (okuma.js ve rolnot.js de kullanır) ════════ */
  function depo(s) {
    function ornekMi() { try { return typeof s.ornek === 'function' ? !!s.ornek() : !!s.ornek; } catch (e) { return false; } }
    function al(alan) { try { return s.al(alan, null); } catch (e) { return null; } }
    return {
      ornekMi: ornekMi, al: al,
      oku: function () { return goster(al('kendim')); },
      /* fn(kendim, kisi): yerinde değiştirir, dönüş değeri v olur. Promise<{tamam, v}>; tamam:false → saklanamadı (kayıt eski hâlinde).
         Deposu açılamayan tarayıcıda (V.kalici === false) kayıt bellekte durur; sayfa bunu ayrıca söyler, burada hata sayılmaz. */
      yaz: function (fn) {
        var v, p;
        try { p = s.degistir(function (x) { var yok = !nesne(x.kendim), k = hazirla(yok ? {} : x.kendim); v = fn(k, x); if (!yok || k.gun || k.gunler || k.yollar.length || k.kayit.length || k.satir.length || k.notlar.length || k.yildiz.length) x.kendim = k; }); } catch (e) { p = Promise.reject(e); }
        return Promise.resolve(p).then(function (r) { return { tamam: r !== false || (!ornekMi() && V.kalici === false), v: v }; }, function (e) { try { console.warn('kendim', e); } catch (x) { /* yok say */ } return { tamam: false, v: v }; });
      }
    };
  }
  function yaziliyor() { var a = D.activeElement; return !!a && /^(INPUT|TEXTAREA)$/.test(a.tagName || ''); }
  /* Her ekran kendi kökünde yenilenir; odak, düğmenin data-kn adıyla yerinde kalır. o.cizince: her çizimden sonra. */
  function duzenek(o) {
    var kokler = [], sonGun = '', gunTik = 0, Z;
    o = o || {};
    function canli(r) { if (r.kok.isConnected) { r.gorundu = true; return true; } return !r.gorundu && Date.now() - r.z < 60000; }
    function gunBak() {      // sayfa gece yarısını açık geçtiyse "bugün" değişir; yazı yazılıyorken ekrana dokunulmaz
      kokler = kokler.filter(canli);
      if (!kokler.length) { clearInterval(gunTik); gunTik = 0; return; }
      if (sonGun !== T.bugun() && !yaziliyor()) { sonGun = T.bugun(); Z.yenile(); }
    }
    D.addEventListener('visibilitychange', function () { if (!D.hidden) gunBak(); });
    function imza(x) { return x.tagName + '|' + String(x.getAttribute('aria-label') || x.textContent || '').replace(/\s+/g, ' ').trim(); }
    function basilir(kok) { return [].filter.call(kok.querySelectorAll('button,a[href],summary'), function (x) { return !x.disabled; }); }
    function ayniAd(kok, im) { return basilir(kok).filter(function (x) { return imza(x) === im; }); }
    Z = {
      bagla: function (sinif, ciz) {
        var r = { kok: el('div', { class: 'kn-kok ' + sinif }), z: Date.now(), gorundu: false, ciz: function () { ui.bosalt(r.kok); ciz(r.kok); } };
        kokler = kokler.filter(canli); kokler.push(r); sonGun = T.bugun(); r.ciz();
        if (!gunTik) gunTik = setInterval(gunBak, 30000);
        if (o.cizince) o.cizince();
        return r.kok;
      },
      yenile: function (odak) {
        var a = D.activeElement, iz = null, h = null, ev = null, im = '', sira = -1, yer = -1, tur = '', kac = 0, L; kokler = kokler.filter(canli);
        if (!odak && a && a.getAttribute && kokler.some(function (r) { if (r.kok.contains(a)) ev = r; return r.kok.contains(a); })) {
          iz = a.getAttribute('data-kn');
          if (!iz) { im = imza(a); sira = ayniAd(ev.kok, im).indexOf(a); L = basilir(ev.kok); yer = L.indexOf(a); kac = L.length; tur = a.className; }      // işaretsiz düğme (seçenek düğmeleri): adından ve sırasından bulunur
        }
        kokler.forEach(function (r) { r.ciz(); });
        if (o.cizince) o.cizince();
        if (odak || iz) (ev ? [ev].concat(kokler) : kokler).forEach(function (r) { if (r.kok.isConnected) h = h || r.kok.querySelector(odak || '[data-kn="' + iz + '"]'); });      // ekrandan çıkıp hemen dönünce eski kart listede kalabilir: odak ona gitmez
        else if (im) {
          L = basilir(ev.kok); h = ayniAd(ev.kok, im)[Math.max(0, sira)] || null;
          if (!h && L.length === kac && L[yer] && L[yer].className === tur) h = L[yer];      // basınca adı değişen düğme (sakla · saklamayı bırak)
          if (!h) h = ev.kok.querySelector('[data-kn-bas],h2[tabindex],h3[tabindex]');          // düğme kalktıysa kartın başlığı
        }
        if (h) { try { h.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      },
      kokler: function () { kokler = kokler.filter(canli); return kokler; }
    };
    return Z;
  }
  function dugmeler() { return el('div', { class: 'dugmeler' }, [].slice.call(arguments)); }
  function dgm(kn, ad, o) { var b = ui.dugme(ad, o); b.setAttribute('data-kn', kn); return b; }
  function bas(sim, metin) { return ui.baslik(simgeAd(sim), metin, { tabindex: '-1', 'data-kn-bas': '1' }); }
  function kart(ad, sinif) { var k = el('section', { class: 'kart' + (sinif ? ' ' + sinif : ''), 'aria-label': ad }); [].slice.call(arguments, 2).forEach(function (c) { [].concat(c).forEach(function (x) { if (x) k.appendChild(x); }); }); return k; }
  /* alt: iki sütunun altında tam satır duran sakin not (kilit notu). Yalnız bir sütunda dursaydı öbürünün altı boş kalırdı. */
  function ikiSutun(sol, sag, alt) { sol = [].concat(sol).filter(Boolean); sag = [].concat(sag).filter(Boolean); return el('div', { class: 'kn-kap' }, !sol.length || !sag.length ? el('div', { class: 'kn-kol' }, sol, sag) : el('div', { class: 'kn-iki' }, el('div', { class: 'kn-kol' }, sol), el('div', { class: 'kn-kol' }, sag)), alt ? el('div', { class: 'kn-tam' }, alt) : null); }
  function sayiKutu(ad, deger, alt) { return el('div', { class: 'kn-sayi-kutu' }, el('span', { class: 'kn-sayi-ad' }, ad), el('span', { class: 'kn-sayi-ic' }, el('b', { class: 'rakam kn-sayi' }, deger), alt ? el('span', { class: 'ikincil' }, alt) : null)); }
  /* Satırın sağındaki tek küçük düğme (kalem): düzeltme penceresini açar; silmek de o penceredendir. */
  function kalem(etiket, tikla) { return ui.dugme('', { tur: 'sade', simge: 'kalem', sinif: 'simgeli kn-kalem', etiket: etiket, tikla: tikla }); }
  function acilirKart(k, o) { return CM.acilir && CM.acilir.kart ? CM.acilir.kart(k, o) : k; }
  function gizliNot(metin) { return el('p', { class: 'gz-not' }, ui.simge('kilit', { boyut: 18 }), el('span', metin)); }

  /* ════════ hazır başlıklar (veri/yollar.json) ════════ */
  var icerik = null, icerikSoz = null, icerikHata = false;
  function icerikTemiz(j) {
    var L = nesne(j) ? dizi(j.yollar).filter(function (y) { return nesne(y) && typeof y.kod === 'string' && typeof y.ad === 'string' && Array.isArray(y.adimlar); }) : [];
    return L.length ? { yollar: L, sira: nesne(j.sira) ? j.sira : {} } : null;
  }
  function yukle() {
    if (!icerikSoz) {
      icerikSoz = (w.fetch ? w.fetch((CM.KOK || '../') + 'veri/yollar.json').then(function (r) { if (!r.ok) throw new Error('yollar'); return r.json(); }) : Promise.reject(new Error('yok')))
        .then(function (j) { icerik = icerikTemiz(j); icerikHata = !icerik; return icerik; }, function () { icerikHata = true; icerikSoz = null; return null; });
    }
    return icerikSoz;
  }
  function baslikBul(kod) { return kod && icerik ? icerik.yollar.filter(function (y) { return y.kod === kod; })[0] || null : null; }
  function hazirAdim(y) { var b = baslikBul(y.kod); return b ? b.adimlar : []; }
  function basliklar(rol) {
    if (!icerik) return [];
    var sira = dizi(icerik.sira[rol]);
    function yer(y) { var i = sira.indexOf(y.kod); return i < 0 ? 999 : i; }
    return icerik.yollar.map(function (y, i) { return [y, i]; }).sort(function (a, b) { return yer(a[0]) - yer(b[0]) || a[1] - b[1]; }).map(function (x) { return x[0]; });
  }
  function baslikSimge(y) { var b = y ? baslikBul(y.kod) : null; return b ? b.simge : 'filiz'; }

  /* ════════ kurulum ════════ */
  function kur(s) {
    var rol = s.rol === 'ogretmen' ? 'ogretmen' : 'veli', ogr = rol === 'ogretmen', IC = 'kendim_' + rol;
    var P = depo(s), ornekSayac = null, mesgul = false, tik = 0, katman = null, katmanSar = [], acan = null, ekranKilidi = null, taslakZaman = 0;
    var SESSIZ = ogr ? 'Odak' : 'Sessiz saat', HAFTAM = ogr ? 'Haftalık bakışım' : 'Bu haftam';
    var hal = { yol: null, baslik: null, kendiAd: false, adTaslak: '', secimde: false, hatir: null, hafta: null, duzenAcik: false, gecmis: 8, adimYaz: null, adimTaslak: '', hata: '', sureDk: 25, sureYol: '', birDaha: {}, olmadi: {}, haftaT: null };
    var Z = duzenek({ cizince: function () { tikKur(); acilisBak(); } });

    function git(kod, param) { if (s.git) s.git(kod, param); }
    function yolBul(k, id) { return kimlikle(k.yollar, id); }
    function yolAd(k, id) { if (!id) return SESSIZ; var y = yolBul(k, id); return y ? y.ad : 'Eski bir yol'; }
    function gunYaz(g, o) { o = o || {}; o.yil = g.slice(0, 4) !== T.bugun().slice(0, 4); return T.trTarih(g, o); }
    function yenile(odak) { if (katman) { katmanCiz(odak); tikKur(); return; } Z.yenile(odak); }

    /* ---------- süren sayaç ---------- */
    function sayac() { if (!P.ornekMi()) ornekSayac = null; var d = P.ornekMi() ? ornekSayac : V.ic(IC); return sayacGecerli(d) ? d : null; }
    function sayacKoy(d) {
      if (P.ornekMi()) { ornekSayac = d; return; }
      if (d) V.ic(IC, JSON.parse(JSON.stringify(d))); else V.ic(IC, undefined);
    }
    function calisiyor() { var d = sayac(); return !!d && d.faz === 'calis' && !d.duraklat; }

    /* ---------- kayıt yazma ---------- */
    function kayitKoy(r) {
      return P.yaz(function (k) {
        var x = kimlikle(k.kayit, r.id);
        if (x) { x.dk = r.dk; x.ne = r.ne; x.sonra = r.sonra; return 'tamam'; }
        if (k.kayit.length >= S.kayit) return 'dolu';
        k.kayit.push(r); return 'tamam';
      }).then(function (c) { return !c.tamam ? 'olmadi' : c.v; });
    }
    var DOLU = 'Kayıt yeriniz doldu (' + S.kayit + '\u00a0kayıt). Eskiler silinmedi; yenisini yazmak için “Yazdıklarım”dan artık istemediğiniz bir kaydı silin.';
    function kayitSil(r) {
      return P.yaz(function (k) { var i = k.kayit.indexOf(kimlikle(k.kayit, r.id)); return i < 0 ? null : { r: k.kayit.splice(i, 1)[0], i: i }; }).then(function (c) {
        if (!c.tamam || !c.v) { if (!c.tamam) ui.bildir(OLMADI, { tur: 'uyari' }); yenile(); return; }
        yenile('[data-kn-gecmis]');
        ui.bildir('Kayıt silindi.', { geriAl: function () {
          P.yaz(function (k) { if (!kimlikle(k.kayit, c.v.r.id)) k.kayit.splice(Math.min(c.v.i, k.kayit.length), 0, c.v.r); }).then(function (z) { if (!z.tamam) ui.bildir(OLMADI, { tur: 'uyari' }); yenile(); });
        } });
      });
    }

    /* ---------- sayaç akışı ---------- */
    function baslat(a) {      // a: {tip, yol, adim, metin, dk (geri sayanda süre), etiket}
      if (sayac()) return;
      var simdi = Date.now();
      sayacKoy({ id: V.kimlik(), tip: a.tip, faz: 'calis', yol: a.yol || null, adim: a.adim || null, metin: a.metin || '', g: T.iso(new Date(simdi)), bas: simdi, birikim: 0, duraklat: false, sure: a.tip === 'geri' ? a.dk * 60000 : 0, hedef: a.dk || 0, etiket: a.etiket || '', t: { ne: a.etiket || '', sonra: '' }, dk: 0, yazildi: false });
      katmanAc();
    }
    function duraklat() { var d = sayac(); if (!d || d.faz !== 'calis' || d.duraklat) return; d.birikim = gecen(d, Date.now()); d.duraklat = true; sayacKoy(d); yenile('[data-kn="surdur"]'); }
    function surdur() {
      var d = sayac(); if (!d || d.faz !== 'calis' || !d.duraklat) return;
      var g = T.bugun(); if (T.gunFark(g, d.g) > 1) d.g = g;      // günler önce duraklatılmış sayaç bugün sürüyorsa kayıt bugüne yazılır
      d.bas = Date.now(); d.duraklat = false; sayacKoy(d); yenile('[data-kn="duraklat"]');
    }
    function kaydaCevir(d) {
      var r = { id: d.id, yol: d.yol || null, g: d.g, dk: d.dk, ne: kirp(d.t && d.t.ne, S.ne), sonra: kirp(d.t && d.t.sonra, S.sonra), adim: d.adim || null };
      if (d.tip === 'geri') r.tur = 'sessiz';
      return r;
    }
    /* Süre bitti: önce kayıt (süre hiç kaybolmasın), sonra "Bugün ne yaptınız?" kutusu. Açık unutulmuş sayaçta süre önce sorulur. */
    function bitir(kendiliginden) {
      var d = sayac(); if (!d || d.faz !== 'calis' || mesgul) return Promise.resolve();
      var ms = gecen(d, Date.now()), y = d.yol ? yolBul(P.oku(), d.yol) : null;
      if (ms < KISA) { sayacKoy(null); katmanKapat(); yenile('[data-kn-bas]'); ui.bildir('Sayaç kapandı; süre çok kısa olduğu için yazılmadı.'); return Promise.resolve(); }
      d.birikim = ms; d.duraklat = true; d.faz = 'yaz';
      if (d.tip === 'say' && ms >= UNUTULDU) { d.acik = ms; d.dk = y ? y.dk : 15; d.yazildi = false; sayacKoy(d); yenile('[data-kn-bas]'); return Promise.resolve(); }
      d.dk = Math.max(1, Math.min(S.dk, Math.round(ms / 60000)));
      return hemenYaz(d, kendiliginden);
    }
    function hemenYaz(d, kendiliginden) {
      mesgul = true; sayacKoy(d);
      return kayitKoy(kaydaCevir(d)).then(function (c) {
        mesgul = false;
        var e = sayac(); if (!e || e.id !== d.id) { yenile(); return; }
        e.yazildi = c === 'tamam'; hal.hata = c === 'dolu' ? DOLU : c === 'olmadi' ? OLMADI : ''; sayacKoy(e);
        hal.birDaha = {};
        if (kendiliginden) {
          try { if (w.navigator.vibrate) w.navigator.vibrate([200, 120, 200]); } catch (x) { /* yok say */ }
          if (!katman) ui.bildir(SESSIZ + ' doldu.' + (e.yazildi ? ' ' + T.dkYaz(d.dk) + ' yazıldı.' : ''), { sure: 9000, eylem: { ad: 'Cümle yaz', tikla: function () { git('sessiz'); } } });
        }
        yenile(yaziliyor() ? null : '[data-kn-bas]');
      });
    }
    function yaptim(y, a) {
      if (mesgul || sayac()) return;
      hemenYaz({ id: V.kimlik(), tip: 'say', faz: 'yaz', yol: y.id, adim: a.tur === 'hazir' ? a.no : null, metin: '', g: T.bugun(), bas: Date.now(), birikim: 0, duraklat: true, sure: 0, hedef: y.dk, etiket: '', t: { ne: '', sonra: '' }, dk: y.dk, yazildi: false, sayacsiz: true });
    }
    function sayacVazgec() {
      var d = sayac(); if (!d) return;
      function kapat() { sayacKoy(null); katmanKapat(); yenile('[data-kn-bas]'); }
      if (gecen(d, Date.now()) < 60000) { kapat(); return; }
      ui.onayla({ siz: true, baslik: 'Bu süre yazılmasın mı?', metin: 'Sayaç kapanır ve geçen süre kayda girmez.', evet: 'Yazma, kapat', hayir: 'Vazgeç' }).then(function (e) { if (e) kapat(); });
    }
    /* Her saniye: yalnız sayı ve çubuk değişir. Ekran kapalıyken tarayıcı seyrek çağırır; hesap zaman damgasıyla olduğundan şaşmaz. */
    function vur() {
      var d = sayac(); if (!d || d.faz !== 'calis') { tikDurdur(); return; }
      var ms = gecen(d, Date.now());
      if (d.tip === 'geri' && ms >= d.sure && !d.duraklat && !mesgul) { bitir(true); return; }
      sayacYaz(d, ms);
    }
    function hepsine(sec, fn) { [].forEach.call(D.querySelectorAll(sec), fn); }
    function sayacYaz(d, ms) {
      hepsine('[data-kn-sure]', function (e) { var m = d.tip === 'geri' ? sureYaz(d.sure - ms, true) : sureYaz(ms); if (e.textContent !== m) e.textContent = m; });
      var oran = d.tip === 'geri' ? ms / d.sure : d.hedef ? ms / (d.hedef * 60000) : 0;
      hepsine('[data-kn-cubuk] i', function (e) { e.style.transform = 'scaleX(' + Math.max(0, Math.min(1, oran)) + ')'; });
      hepsine('[data-kn-durum]', function (e) { var m = sayacDurum(d, ms); if (e.textContent !== m) e.textContent = m; });
    }
    function sayacDurum(d, ms) {
      if (d.duraklat) return 'Duraklatıldı.';
      if (d.tip === 'say' && ms >= UNUTULDU) return 'Sayaç uzun süredir açık. “Bitir”e dokununca kaç dakika yazılacağını siz seçersiniz.';
      if (d.tip === 'say' && d.hedef && ms >= d.hedef * 60000) return d.hedef + '\u00a0dakika oldu. İstediğiniz yerde bitirebilirsiniz.';
      return 'Ekran kapansa da süre doğru işler.';
    }
    function tikKur() { if (calisiyor()) { if (!tik) tik = setInterval(vur, 1000); } else tikDurdur(); }
    function tikDurdur() { if (tik) { clearInterval(tik); tik = 0; } }
    /* Geri sayan sayaç sayfa kapalıyken dolmuş olabilir: ilk çizimde kayda geçer. */
    function acilisBak() { var d = sayac(); if (d && d.faz === 'calis' && !d.duraklat && d.tip === 'geri' && gecen(d, Date.now()) >= d.sure && !mesgul) setTimeout(function () { bitir(false); }, 0); }
    D.addEventListener('visibilitychange', function () { if (D.hidden) { taslakYaz(); return; } vur(); if (katman) kilitAl(); });
    w.addEventListener('pagehide', function () { taslakYaz(); });

    function sahip(ciz) { return function (kok) { ciz(kok); if (!icerik && !icerikHata) yukle().then(function () { if (!yaziliyor()) yenile(); }); }; }

    /* ---------- ortak kartlar ---------- */
    function gunNokta(h) {
      var bugun = T.bugun();
      return el('ul', { class: 'kn-hafta', 'aria-label': 'Haftanın günleri' }, h.gunler.map(function (g) {
        var var_ = g.n > 0, gel = g.iso > bugun;
        return el('li', { class: (var_ ? 'var' : '') + (g.iso === bugun ? ' simdi' : '') + (gel ? ' gelecek' : '') },
          el('span', { class: 'kn-gun-ad', 'aria-hidden': 'true' }, T.gunAd(g.iso, true)),
          el('span', { class: 'kn-nokta', 'aria-hidden': 'true' }, var_ ? ui.simge('tik', { boyut: 18 }) : null),
          el('span', { class: 'gizli' }, T.gunAd(g.iso) + (g.iso === bugun ? ', bugün' : '') + ': ' + (var_ ? T.dkYaz(g.dk) : gel ? 'henüz gelmedi' : 'kayıt yok') + '. '));
      }));
    }
    function haftaKarti() {
      var k = P.oku(), h = hafta(k, T.haftaBasi());
      return kart('Bu hafta', '', ui.baslik('takvim', 'Bu hafta'), gunNokta(h), el('p', { class: 'kn-soz' }, h.dk ? haftaSoz(k, h).replace(/\.$/, '') + ' · ' + T.dkYaz(h.dk) : haftaSoz(k, h)),
        el('div', { class: 'dugmeler kn-ikincil' }, ui.dugme(HAFTAM, { tur: 'sade', tikla: function () { git('haftam'); } }), ui.dugme('Takvime ekle', { tur: 'sade', etiket: 'Kendim için günlerimi takvime ekle', tikla: function () { git('takvim'); } })),
        ui.akordeon('Haftada kaç gün?', [ui.cipSecim({ etiket: 'Haftada kaç gün', secili: k.gun, secenekler: [2, 3, 4, 5, 6, 7].map(function (n) { return [n, String(n)]; }), degisti: function (v) { hal.duzenAcik = true; P.yaz(function (x) { x.gun = v; }).then(function (c) { if (!c.tamam) ui.bildir(DEGISMEDI, { tur: 'uyari' }); yenile(); }); } }),
          el('p', { class: 'ikincil' }, 'Haftanız tutmazsa bir şey olmaz; kaldığınız yerden sürdürürsünüz.')], { acik: hal.duzenAcik }));
    }
    function hatirlaKarti(id) {
      var k = P.oku(), r = hatirla(k, T.bugun(), id); if (!r) return null;
      return kart('Hatırlıyor musunuz?', 'kn-hatirla', ui.baslik('tekrar', 'Hatırlıyor musunuz?', { tabindex: '-1' }),
        el('p', gunYaz(r.g) + ' günü “' + yolAd(k, r.yol) + '” için bir cümle yazmıştınız.'),
        hal.hatir === r.id ? el('blockquote', { class: 'kn-cumle' }, r.ne) : dugmeler(dgm('hatirla', 'Cümlemi göster', { simge: 'goz', tikla: function () { hal.hatir = r.id; yenile('.kn-hatirla .kart-baslik'); } })));
    }
    function kayitSatir(k, r, yolGoster) {
      return el('li', { class: 'kn-kayit' }, el('div', { class: 'kn-kayit-ic' }, el('b', gunYaz(r.g, { gun: true })), el('span', { class: 'ikincil' }, (yolGoster ? yolAd(k, r.yol) + ' · ' : '') + T.dkYaz(r.dk)),
        r.ne ? el('p', { class: 'kn-kayit-ne' }, r.ne) : null), kalem(T.trTarih(r.g) + ' kaydını düzelt ya da sil', function () { kayitPencere(r); }));
    }
    function gecmisKarti(id) {
      var k = P.oku(), L = yeniden(id ? yolKayit(k, id) : k.kayit), kk = kart('Yazdıklarım', '', ui.baslik('not', 'Yazdıklarım', { tabindex: '-1', 'data-kn-gecmis': '1' }));
      if (!L.length) { kk.appendChild(ui.davet({ simge: 'kalem', metin: 'Yaptığınız her adım, yazdığınız cümleyle burada birikir.' })); return kk; }
      kk.appendChild(el('ul', { class: 'kn-kayitlar' }, L.slice(0, hal.gecmis).map(function (r) { return kayitSatir(k, r, !id); })));
      kk.appendChild(dugmeler(
        L.length > hal.gecmis ? dgm('daha', 'Daha eskileri göster', { tur: 'ikinci', tikla: function () { hal.gecmis += 20; yenile('[data-kn-gecmis]'); } }) : null,
        P.ornekMi() ? null : ui.dugme('Metin dosyası olarak al', { tur: 'sade', simge: 'indir', tikla: function () {
          var m = 'Masadayım · Kendim için (' + T.trTarih(T.bugun(), { yil: true }) + ')\n\n' + L.map(function (r) { return T.trTarih(r.g, { yil: true }) + ' · ' + yolAd(k, r.yol) + ' · ' + T.dkYaz(r.dk) + (r.ne ? '\n' + r.ne : '') + (r.sonra ? '\nBir dahaki sefere: ' + r.sonra : ''); }).join('\n\n') + '\n';
          ui.dosyaIndir('kendim-icin-' + T.bugun() + '.txt', m.replace(/\n/g, '\r\n'), 'text/plain'); ui.bildir('Yazdıklarınız metin dosyası olarak indi.');
        } })));
      return kk;
    }
    function kayitPencere(r) {
      var ne = ui.girdi({ en: S.ne, deger: r.ne || '' }), son = ui.girdi({ en: S.sonra, deger: r.sonra || '' }), dk = ui.sayiAlani({ deger: r.dk, min: 0, max: S.dk, adim: 5, etiket: 'Süre', birim: 'dakika' }), hata = el('p', { class: 'uyari-satir', role: 'alert' });
      ui.pencere({ baslik: T.trTarih(r.g, { gun: true }), icerik: el('div', { class: 'yigin' }, ui.alan('Ne yaptınız?', ne, { ipucu: AD_NOT }), ui.alan('Bir dahaki sefere', son), ui.alan('Süre', dk), hata),
        eylemler: [{ ad: 'Sil', tur: 'sade', tikla: function () { kayitSil(r); } }, { ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
          return P.yaz(function (k) {
            var x = kimlikle(k.kayit, r.id); if (!x) { x = kayitTemiz(r); if (!x) return; k.kayit.push(x); }      // o sırada öbür sekmede silindiyse yazılan kaybolmaz
            x.ne = kirp(ne.value, S.ne); x.sonra = kirp(son.value, S.sonra); x.dk = dk.al();
          }).then(function (c) { if (!c.tamam) { hata.textContent = OLMADI; return false; } yenile(); ui.bildir('Kayıt düzeltildi.'); });
        } }] });
    }

    /* ════════ başlık seçimi: iki dokunuş (başlık → haftada kaç gün) ════════ */
    function acikYollar(k) { return k.yollar.filter(function (y) { return y.durum === 'acik' || !y.durum; }); }
    var UC = 'Aynı anda en çok ' + S.acik + ' yol açık olur. Yenisi için önce birine ara verin; kaydınız durur.';
    function yolAc(b, gun) {      // b: {kod, ad}
      if (mesgul) return; mesgul = true;
      P.yaz(function (k) {
        var y = k.yollar.filter(function (x) { return x && (b.kod ? x.kod === b.kod : !x.kod && katla(x.ad) === katla(b.ad)); })[0];
        if ((!y || (y.durum && y.durum !== 'acik')) && acikSay(k.yollar) >= S.acik) return 'uc';
        if (!y && k.yollar.length >= S.yol) return 'dolu';
        if (gun) k.gun = gun;
        if (y) { y.durum = 'acik'; return y.id; }
        y = { id: V.kimlik(), kod: b.kod || null, ad: kirp(b.ad, S.ad), dk: 15, bas: T.bugun(), durum: 'acik', sira: k.yollar.reduce(function (a, x) { return Math.max(a, +(x && x.sira) || 0); }, 0) + 1 };
        k.yollar.push(y); return y.id;
      }).then(function (c) {
        mesgul = false;
        hal.hata = !c.tamam ? 'Yolunuz kaydedilemedi; yeniden deneyin.' : c.v === 'uc' ? UC : c.v === 'dolu' ? 'En çok ' + S.yol + ' yol saklanır. Yenisi için kapattığınız bir yolu silebilirsiniz; hiçbir yol kendiliğinden silinmez.' : '';
        if (hal.hata) { hal.baslik = null; yenile('[data-kn-bas]'); return; }
        var ekranda = hal.secimde; hal.baslik = null; hal.kendiAd = false; hal.adTaslak = ''; hal.yol = c.v; hal.secimde = false;
        if (ekranda) git('kendim', c.v);
        yenile('[data-kn-bas]');
      });
    }
    function baslikSec(b) {
      if (P.oku().gunVar) { yolAc(b, null); return; }      // ikinci yolda haftalık düzen zaten seçilidir: tek dokunuş
      hal.baslik = b; hal.hata = ''; yenile('[data-kn-soru]');
    }
    function gunSoru() {
      var b = hal.baslik;
      return el('div', { class: 'yigin' },
        el('p', { class: 'kn-soru', tabindex: '-1', 'data-kn-soru': '1' }, el('b', '“' + b.ad + '” '), 'için haftada kaç gün ayırmak istersiniz?'),
        el('div', { class: 'cipler kn-gunler', role: 'group', 'aria-label': 'Haftada kaç gün' }, [2, 3, 4, 5, 6, 7].map(function (n) { return el('button', { type: 'button', class: 'cip', 'aria-label': 'Haftada ' + n + '\u00a0gün', onclick: function () { yolAc(b, n); } }, String(n)); })),
        el('p', { class: 'ikincil' }, 'Adımlar 15 dakikayla başlar; ikisini de sonra değiştirebilirsiniz.'),
        dugmeler(dgm('baslik-geri', 'Başka başlık seç', { tur: 'sade', simge: 'oksol', tikla: function () { hal.baslik = null; yenile('[data-kn-bas]'); } })));
    }
    function kendiAdFormu() {
      var g = ui.girdi({ en: S.ad, deger: hal.adTaslak, yer: 'ör. Ahşap boyama', 'data-kn': 'ad' });
      g.addEventListener('input', function () { hal.adTaslak = g.value; });
      function ileri() { var ad = kirp(g.value, S.ad); if (!ad) { g.focus(); return; } hal.adTaslak = ad; baslikSec({ kod: null, ad: ad }); }
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ileri(); } });
      return el('div', { class: 'yigin sik' }, ui.alan('Neyle uğraşmak istersiniz?', g, { ipucu: AD_NOT }), dugmeler(ui.dugme('Devam', { tur: 'ana', tikla: ileri }), ui.dugme('Vazgeç', { tur: 'sade', tikla: function () { hal.kendiAd = false; hal.adTaslak = ''; yenile('[data-kn="kendi-ad"]'); } })));
    }
    /* kisa: Bugün kartında üç başlık ve "Hepsini gör"; ekranda hepsi */
    var OBEKLER = [['Okumak ve yazmak', ['kitap', 'yazi', 'guzelyazi', 'hatira']], ['Ev ve bahçe', ['saksi', 'mutfak', 'evtamir']], ['El işi ve sanat', ['cizim', 'orgu', 'muzik', 'fotograf']], ['Zihin ve merak', ['bulmaca', 'satranc', 'gokyuzu', 'ingilizce', 'bilgisayar', 'meslek']]];
    function secim(kisa) {
      var L = basliklar(rol), k = P.oku(), acik = {}, kutu = el('div', { class: 'yigin' });
      acikYollar(k).forEach(function (y) { if (y.kod) acik[y.kod] = 1; });
      L = L.filter(function (b) { return !acik[b.kod]; });
      if (hal.hata) kutu.appendChild(el('p', { class: 'uyari-satir', role: 'alert' }, hal.hata));
      if (hal.baslik) { kutu.appendChild(gunSoru()); return kutu; }
      if (acikYollar(k).length >= S.acik) {
        if (!hal.hata) kutu.appendChild(el('p', UC));
        kutu.appendChild(el('div', { class: 'liste' }, acikYollar(k).map(function (y) { return el('div', { class: 'satir' }, el('span', { class: 'satir-simge' }, simge(baslikSimge(y))), el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, y.ad)), ui.dugme('Ara ver', { tur: 'ikinci', etiket: y.ad + ': ara ver', tikla: function () { hal.hata = ''; yolDegis(y.id, function (x) { x.durum = 'ara'; }); } })); })));
        return kutu;
      }
      function karolar(D, sinif, ad) {
        return el('div', { class: 'kn-karo-kap' }, el('div', { class: 'kn-karolar ' + sinif, role: 'group', 'aria-label': ad }, D.map(function (b) {
          return el('button', { type: 'button', class: 'kn-karo', onclick: function () { baslikSec({ kod: b.kod, ad: b.ad }); } }, el('span', { class: 'kn-karo-simge' }, simge(b.simge, 26)), el('span', { class: 'kn-karo-ad' }, b.ad));
        })));
      }
      if (L.length) {
        kutu.appendChild(karolar(L.slice(0, 3), 'az', 'Önerilen başlıklar'));
        if (!kisa) {      // bütün başlıklar ayrı kartta, dört öbekte, açılır kapanır; hiçbiri çıkmaz (listede öbeği yazmayan başlık son öbekte durur)
          var ilk = true, O_ = {}; OBEKLER.forEach(function (o) { o[1].forEach(function (k) { O_[k] = o[0]; }); });
          kutu.tum = kart('Bütün başlıklar', '', ui.baslik('liste', 'Bütün başlıklar'));
          OBEKLER.forEach(function (o, i) {
            var D = L.filter(function (b) { return O_[b.kod] === o[0] || (!O_[b.kod] && i === OBEKLER.length - 1); }); if (!D.length) return;
            kutu.tum.appendChild(ui.akordeon(o[0] + ' · ' + D.length, karolar(D, D.length % 4 ? 'obek' : 'obek dort', o[0]), { acik: ilk })); ilk = false;
          });
        }
      }
      else kutu.appendChild(el('p', { class: 'ikincil', role: 'status' }, icerikHata ? 'Hazır başlıklar açılamadı. Kendi başlığınızı yazarak başlayabilirsiniz.' : 'Başlıklar hazırlanıyor…'));
      if (hal.kendiAd) kutu.appendChild(kendiAdFormu());
      kutu.appendChild(dugmeler(
        kisa && L.length > 3 ? dgm('tum', 'Hepsini gör', { tur: 'ikinci', simge: 'liste', tikla: function () { git('kendim', 'yeni'); } }) : null,
        hal.kendiAd ? null : dgm('kendi-ad', 'Başka: kendim yazacağım', { tur: 'sade', simge: 'kalem', tikla: function () { hal.kendiAd = true; yenile('[data-kn="ad"]'); } }),
        icerikHata ? dgm('yeniden', 'Yeniden dene', { tur: 'sade', simge: 'tekrar', tikla: function () { icerikHata = false; yenile(); } }) : null));
      return kutu;
    }

    /* ════════ bugünkü adım ════════ */
    function sayacKarti(d) {
      var k = P.oku(), y = d.yol ? yolBul(k, d.yol) : null, ms = gecen(d, Date.now()), metin = d.metin || d.etiket || '';
      setTimeout(function () { var x = sayac(); if (x && x.faz === 'calis') sayacYaz(x, gecen(x, Date.now())); }, 0);
      return kart('Süre sayacı', 'vurgu kn-sayac',
        el('div', { class: 'kart-ust' }, bas(d.tip === 'geri' ? 'ay' : baslikSimge(y), d.yol ? yolAd(k, d.yol) : SESSIZ), ui.rozet(d.duraklat ? 'Duraklatıldı' : d.tip === 'geri' ? SESSIZ : 'Süre işliyor', d.duraklat ? null : 'iyi')),
        metin ? el('p', { class: 'kn-adim-metin' }, metin) : null,
        el('div', { class: 'kn-saat rakam', role: 'timer', 'aria-label': d.tip === 'geri' ? 'Kalan süre' : 'Geçen süre', 'data-kn-sure': '1' }, d.tip === 'geri' ? sureYaz(d.sure - ms, true) : sureYaz(ms)),
        el('div', { class: 'cubuk', 'aria-hidden': 'true', 'data-kn-cubuk': '1' }, el('i')),
        el('p', { class: 'ikincil', 'data-kn-durum': '1' }, sayacDurum(d, ms)),
        dugmeler(dgm('bitir', 'Bitir', { tur: 'ana', simge: 'tik', tikla: function () { bitir(false); } }),
          d.duraklat ? dgm('surdur', 'Sürdür', { simge: 'oynat', tikla: surdur }) : dgm('duraklat', 'Duraklat', { simge: 'duraklat', tikla: duraklat }),
          dgm('tamekran', 'Tam ekran', { tur: 'sade', simge: 'goz', tikla: katmanAc }),
          ui.dugme('Yazmadan kapat', { tur: 'sade', tikla: sayacVazgec })));
    }
    function taslakYaz() {
      clearTimeout(taslakZaman); taslakZaman = 0;
      var f = (katman || D).querySelector('.kn-bitis'), d = sayac(); if (!f || !d || d.faz !== 'yaz' || f.getAttribute('data-id') !== d.id) return;
      var a = f.querySelector('[data-kn="ne"]'), b = f.querySelector('[data-kn="sonra"]'), c = f.querySelector('.sayi .girdi');
      d.t = { ne: a ? a.value : '', sonra: b ? b.value : '' }; if (c && +c.value > 0) d.dk = Math.max(1, Math.min(S.dk, Math.round(+c.value))); sayacKoy(d);
    }
    /* Süre bittikten (ya da "Yaptım"dan) sonra: tek cümle, bir sonraki seferin notu, süre. Hepsi isteğe bağlı. */
    function bitisKarti(d) {
      var k = P.oku(), t = d.t || {}, eskiGun = d.g !== T.bugun();
      if (d.yazildi && !kirp(t.ne, 9) && !kirp(t.sonra, 9) && T.gunFark(T.bugun(), d.g) > 1) { sayacKoy(null); return null; }      // süresi yazılmış, cümlesi hiç yazılmamış eski kutu kapanır
      var ne = ui.girdi({ en: S.ne, deger: t.ne || '', yer: 'ör. On sayfa okudum.', 'data-kn': 'ne' });
      var son = ui.girdi({ en: S.sonra, deger: t.sonra || '', yer: 'ör. 24. sayfadan devam', 'data-kn': 'sonra' });
      var dk = ui.sayiAlani({ deger: d.dk || 15, min: 1, max: S.dk, adim: 5, etiket: 'Süre', birim: 'dakika', degisti: function () { taslakYaz(); } });
      var hata = el('p', { class: 'uyari-satir', role: 'alert' }, hal.hata || ''), bekle = false;
      function tut() { clearTimeout(taslakZaman); taslakZaman = setTimeout(taslakYaz, 350); }
      ne.addEventListener('input', tut); son.addEventListener('input', tut); dk.girdi.addEventListener('input', tut);
      function soyle(m) { hal.hata = m; hata.textContent = m; }
      function kaydet() {
        if (bekle || mesgul) return;
        var x = sayac(); if (!x || x.id !== d.id) { yenile(); return; }
        bekle = true; x.dk = dk.al(); x.t = { ne: ne.value, sonra: son.value }; sayacKoy(x);
        kayitKoy(kaydaCevir(x)).then(function (c) { bekle = false; if (c !== 'tamam') { soyle(c === 'dolu' ? DOLU : OLMADI); return; } kapat(); ui.bildir('Kaydedildi.'); });
      }
      function kapat() { hal.hata = ''; clearTimeout(taslakZaman); sayacKoy(null); katmanKapat(); yenile('[data-kn-bas]'); }
      function enter(e) { if (e.key === 'Enter') { e.preventDefault(); kaydet(); } }
      ne.addEventListener('keydown', enter); son.addEventListener('keydown', enter);
      var kk = kart('Adım bitti', 'vurgu kn-bitis', bas('tik', d.acik ? 'Kaç dakika yazalım?' : eskiGun ? T.trTarih(d.g, { gun: true }) : 'Bugünlük bu kadar.'),
        el('p', d.acik ? 'Sayaç ' + T.dkYaz(Math.round(d.acik / 60000)) + ' açık kalmış; süreyi siz yazın.' : (d.yol ? yolAd(k, d.yol) : d.etiket || SESSIZ) + ' · ' + T.dkYaz(d.dk) + (d.yazildi ? ' yazıldı.' : '.')),
        ui.alan(eskiGun ? 'O gün ne yaptınız?' : 'Bugün ne yaptınız?', ne, { ipucu: 'İsteğe bağlı. ' + AD_NOT }),
        ui.alan('Bir dahaki sefere', son),
        ui.alan('Süre', dk), hata,
        dugmeler(ui.dugme('Kaydet', { tur: 'ana', simge: 'tik', tikla: kaydet }), ui.dugme(d.yazildi ? 'Boş geç' : 'Yazma', { tur: 'sade', tikla: kapat }),
          d.yazildi && d.sayacsiz ? ui.dugme('Geri al', { tur: 'sade', etiket: 'Yaptım işaretini geri al', tikla: function () { P.yaz(function (z) { var i = z.kayit.indexOf(kimlikle(z.kayit, d.id)); if (i >= 0) z.kayit.splice(i, 1); }).then(function (c) { if (c.tamam) kapat(); else soyle(OLMADI); }); } }) : null));
      kk.setAttribute('data-id', d.id);
      return kk;
    }
    function kendiAdimFormu(y) {
      var g = ui.girdi({ en: S.kendi, deger: hal.adimTaslak || y.kendi || '', yer: 'ör. Beş sayfa daha', 'data-kn': 'adim-yaz' });
      g.addEventListener('input', function () { hal.adimTaslak = g.value; });
      function koy() { var m = kirp(g.value, S.kendi); if (!m) { g.focus(); return; } yolDegis(y.id, function (x) { x.kendi = m; }, function () { hal.adimYaz = null; hal.adimTaslak = ''; }); }
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); koy(); } });
      return el('div', { class: 'yigin sik' }, ui.alan('Sıradaki küçük adımım', g, { ipucu: '5–20 dakikalık tek bir iş. ' + AD_NOT }), dugmeler(ui.dugme('Bu adımı koy', { tur: 'ana', tikla: koy }), ui.dugme('Vazgeç', { tur: 'sade', tikla: function () { hal.adimYaz = null; hal.adimTaslak = ''; yenile('[data-kn="kendi-adim"]'); } })));
    }
    /* fn 'uc' döndürürse (dördüncü açık yol) değişiklik yapılmamıştır; söylenir. */
    function yolDegis(id, fn, sonra, odak) {
      return P.yaz(function (k) { var y = kimlikle(k.yollar, id); return y ? fn(y, k) : null; }).then(function (c) {
        if (!c.tamam) { ui.bildir(DEGISMEDI, { tur: 'uyari' }); return; }
        if (c.v === 'uc') { ui.bildir(UC, { tur: 'uyari', sure: 9000 }); return; }
        if (sonra) sonra(); yenile(odak || '[data-kn-bas]');
      });
    }
    function surdurYol(id) { return yolDegis(id, function (x, k) { if (x.durum !== 'acik' && acikSay(k.yollar) >= S.acik) return 'uc'; x.durum = 'acik'; }, function () { hal.yol = id; }); }
    function adimKarti(o) {
      var d = sayac(), bk;
      if (d && d.faz === 'calis') return sayacKarti(d);
      if (d) { bk = bitisKarti(d); if (bk) return bk; }
      var k = P.oku(), acik = acikYollar(k);
      if (!acik.length && !o.yol) {
        if (k.yollar.length) return kart('Kendim için', 'kn-adim', bas('filiz', 'Kendim için'), el('p', 'Kaldığınız yer burada. Bir yolu sürdürün ya da yenisini seçin.'),
          el('div', { class: 'liste' }, k.yollar.slice(0, 4).map(function (y) { return ui.satir({ simge: simge(baslikSimge(y)), baslik: y.ad, alt: 'Sürdürmek için dokunun', tikla: function () { surdurYol(y.id); } }); })),
          dugmeler(ui.dugme('Yeni yol seç', { simge: 'arti', tikla: function () { git('kendim', 'yeni'); } })));
        return kart('Kendim için', 'kn-adim', bas('filiz', 'Kendim için'), hal.baslik ? null : el('p', 'Burası sizin. Bir başlık seçin; ilk adım 5–20 dakika sürer.'), secim(true));
      }
      var y = o.yol || acik.filter(function (x) { return x.id === hal.yol; })[0] || acik[0], bugun = T.bugun(), a = adimBul(k, y, hazirAdim(y)), h = hafta(k, T.haftaBasi());
      var B = yeniden(yolKayit(k, y.id)).filter(function (r) { return r.g === bugun; }), dolu = B.length > 0 && hal.birDaha[y.id] !== bugun, olmadi = !B.length && hal.olmadi[y.id] === bugun;
      var kk = kart('Kendim için: bugünkü adım', 'vurgu kn-adim', el('div', { class: 'kart-ust' }, bas(o.yol ? baslikSimge(y) : 'filiz', o.bugun ? 'Kendim için' : 'Bugünkü adım')));
      if (!o.yol && acik.length > 1) kk.appendChild(ui.cipSecim({ etiket: 'Hangi yol', secili: y.id, secenekler: acik.map(function (x) { return [x.id, x.ad]; }), degisti: function (v) { hal.yol = v; hal.adimYaz = null; hal.adimTaslak = ''; yenile(); } }));
      function govde(ust, metin, alt) { return el('div', { class: 'kn-adim-ic' }, el('span', { class: 'kn-adim-simge' }, simge(baslikSimge(y), 30)), el('div', { class: 'kn-adim-govde' }, el('span', { class: 'kn-adim-ust' }, ust), el('p', { class: 'kn-adim-metin' }, metin), alt)); }
      if (dolu) {      // günde bir adım yeter; sıradaki yalnız istenirse gösterilir
        kk.appendChild(govde(y.ad + ' · ' + T.dkYaz(B.reduce(function (t, r) { return t + (+r.dk || 0); }, 0)), 'Bugünlük bu kadar.', B[0].ne ? el('blockquote', { class: 'kn-cumle' }, B[0].ne) : null));
        kk.appendChild(dugmeler(dgm('birdaha', 'Bir adım daha', { tur: 'ikinci', simge: 'arti', tikla: function () { hal.birDaha[y.id] = bugun; yenile('[data-kn="basla"]'); } }),
          B[0].ne ? null : ui.dugme('Cümle ekle', { tur: 'sade', simge: 'kalem', tikla: function () { kayitPencere(B[0]); } })));
      } else if (olmadi) {
        kk.appendChild(govde(y.ad, 'Olur. Adımınız burada duruyor.', null));
        kk.appendChild(dugmeler(dgm('yine', 'Adımı göster', { tur: 'ikinci', tikla: function () { delete hal.olmadi[y.id]; yenile('[data-kn="basla"]'); } })));
      } else {
        kk.appendChild(govde(y.ad + (a.tur === 'hazir' ? ' · ' + a.no + '. adım' : '') + ' · ' + y.dk + '\u00a0dakika', a.metin || (a.hazirBitti ? 'Hazır adımlar bitti. Sıradaki adımı siz yazın.' : 'Ne yapacağınız size kalmış.'), a.not ? el('p', { class: 'ikincil' }, 'Geçen sefer kendinize not: ' + a.not) : null));
        if (a.hazirBitti && !a.metin) kk.appendChild(el('p', { class: 'ikincil' }, 'Daha fazlası için HEMBA’ya ya da yakınınızdaki Halk Eğitimi Merkezi’ne bakabilirsiniz.'));
        if (hal.adimYaz === y.id) kk.appendChild(kendiAdimFormu(y));
        else {
          var bitti = a.hazirBitti && !a.metin;
          kk.appendChild(dugmeler(
            bitti ? dgm('kendi-adim', 'Adımımı yaz', { tur: 'ana', simge: 'kalem', tikla: adimYaz }) : null,
            dgm('basla', 'Başla', { tur: bitti ? 'ikinci' : 'ana', simge: 'oynat', etiket: 'Başla: ' + y.ad + ', ' + y.dk + '\u00a0dakika', tikla: function () { baslat({ tip: 'say', yol: y.id, adim: a.tur === 'hazir' ? a.no : null, metin: a.metin, dk: y.dk }); } }),
            dgm('yaptim', 'Yaptım', { simge: 'tik', tikla: function () { yaptim(y, a); } })));
          kk.appendChild(el('div', { class: 'dugmeler kn-ikincil' },
            a.tur === 'hazir' ? dgm('baska', 'Başka adım', { tur: 'sade', tikla: function () { yolDegis(y.id, function (x) { if (!Array.isArray(x.gec)) x.gec = []; if (x.gec.indexOf(a.no) < 0) x.gec.push(a.no); }, null, '[data-kn="baska"],[data-kn-bas]'); } }) : null,
            B.length || !o.bugun ? null : dgm('olmadi', 'Bugün olmadı', { tur: 'sade', tikla: function () { hal.olmadi[y.id] = bugun; yenile('[data-kn="yine"]'); } }),
            bitti || o.bugun ? null : dgm('kendi-adim', a.tur === 'kendi' ? 'Adımı değiştir' : 'Kendi adımımı yaz', { tur: 'sade', tikla: adimYaz }),
            a.tur === 'kendi' && a.kalan ? ui.dugme('Hazır adımlara dön', { tur: 'sade', tikla: function () { yolDegis(y.id, function (x) { delete x.kendi; }); } }) : null));
        }
      }
      function adimYaz() { hal.adimYaz = y.id; yenile('[data-kn="adim-yaz"]'); }
      if (o.bugun) kk.appendChild(el('div', { class: 'kn-adim-alt' }, gunNokta(h), el('div', { class: 'kart-ust' }, h.gun ? el('span', { class: 'ikincil' }, haftaSoz(k, h)) : null, ui.dugme('Yolumu aç', { tur: 'sade', simge: 'oksag', tikla: function () { git('kendim', y.id); } }))));
      return kk;
    }

    /* ════════ Kendim için ekranı ════════ */
    function geri(ad, kod, param) { return el('div', { class: 'kn-geri' }, ui.dugme(ad, { tur: 'sade', simge: 'oksol', tikla: function () { git(kod, param); } })); }
    function yollarimKarti(k) {
      var h = hafta(k, T.haftaBasi()), acik = acikYollar(k), oteki = k.yollar.filter(function (y) { return acik.indexOf(y) < 0; });
      function satir(y) {
        var hg = {}, son = yeniden(yolKayit(k, y.id)).filter(function (r) { return r.ne; })[0]; h.liste.forEach(function (r) { if (r.yol === y.id) hg[r.g] = 1; });
        var n = Object.keys(hg).length, alt = y.durum === 'ara' ? 'Ara verildi' : y.durum === 'bitti' ? 'Kapatıldı' : n ? 'Bu hafta ' + n + '\u00a0gün' : 'Kaldığınız yer burada';
        return ui.satir({ simge: simge(baslikSimge(y)), baslik: y.ad, alt: el('span', { class: 'kn-iki-satir' }, alt + (son ? ' · Son yazdığınız: ' + son.ne : '')), tikla: function () { git('kendim', y.id); } });
      }
      return kart('Yollarım', '', el('div', { class: 'kart-ust' }, ui.baslik('yol', 'Yollarım'), ui.rozet(acik.length + ' açık yol')),
        el('div', { class: 'liste' }, acik.map(satir)), oteki.length ? ui.akordeon('Ara verdikleriniz ve kapattıklarınız', el('div', { class: 'liste' }, oteki.map(satir)), { acik: !acik.length }) : null,
        dugmeler(ui.dugme('Yeni yol seç', { simge: 'arti', tikla: function () { git('kendim', 'yeni'); } })));
    }
    function sessizDavet() {
      return kart(SESSIZ, 'sakin', ui.baslik('ay', SESSIZ), el('p', ogr ? '25, 45 ya da 60 dakika; kâğıtlar, hazırlık ya da kendi yolunuz için.' : '25, 45 ya da 60 dakika; evde herkes kendi işinde.'),
        dugmeler(ui.dugme(ogr ? 'Odağı aç' : 'Sessiz saati aç', { simge: 'oksag', tikla: function () { git('sessiz'); } })));
    }
    function benimNot() { return gizliNot(ogr ? 'Bu bölüm yalnız sizindir; öğrencilerinize gönderdiğiniz hiçbir şeye karışmaz.' : 'Bu bölüm yalnız sizindir; çocuğunuza da öğretmenine de gitmez.'); }
    function genel(kok) {
      var k = P.oku();
      if (!k.yollar.length && !sayac()) { ilkEkran(kok); return; }
      kok.appendChild(ikiSutun([adimKarti({}), yollarimKarti(k), sessizDavet()], [haftaKarti(), hatirlaKarti(null), gecmisKarti(null)], benimNot()));
    }
    function ilkEkran(kok) {
      hal.secimde = true;
      var yeni = P.oku().yollar.length > 0, sc = secim(false), sec = kart('Başlık seçin', '', bas(yeni ? 'arti' : 'liste', hal.baslik ? 'Haftada kaç gün?' : yeni ? 'Yeni yol' : 'Bir başlık seçin'), hal.baslik || yeni ? null : el('p', 'Burası sizin. İlk adım 5–20 dakika sürer.'), sc);
      if (yeni) { kok.appendChild(ikiSutun([sec], [sc.tum])); return; }      // nasıl işlediğini zaten biliyor: yalnız başlıklar
      kok.appendChild(ikiSutun([sec], [sc.tum, acilirKart(kart('Nasıl işler?', '', ui.baslik('lamba', 'Nasıl işler?'), el('ol', { class: 'adimlar' }, el('li', el('span', el('b', 'Günde bir küçük adım gelir. '), 'İstemediğinizi geçersiniz.')), el('li', el('span', el('b', '“Başla” ya da “Yaptım”. '), 'Süre tutar ya da yalnız işaretlersiniz.')), el('li', el('span', el('b', 'Tek cümle bırakırsınız. '), 'Haftalar sonra yeniden karşınıza çıkar.')))), { ekran: 'kendim', kod: 'nasil', ilk: true, ozet: 'Günde bir küçük adım; süre ya da tek işaret' })], benimNot()));
    }
    function yolEkrani(kok, y) {
      var k = P.oku(), H = hazirAdim(y), bitti = {}, gunler = {}, L = yolKayit(k, y.id);
      L.forEach(function (r) { gunler[r.g] = 1; if (r.adim) bitti[r.adim] = r.g; });
      var ozet = kart(y.ad, '', el('div', { class: 'kart-ust' }, bas(baslikSimge(y), y.ad), y.durum !== 'acik' && y.durum ? ui.rozet(y.durum === 'ara' ? 'Ara verildi' : 'Kapatıldı') : null),
        L.length ? el('div', { class: 'kn-sayilar' }, sayiKutu('Gün', String(Object.keys(gunler).length)), sayiKutu('Süre', T.dkYaz(L.reduce(function (t, r) { return t + (+r.dk || 0); }, 0))), sayiKutu('Cümle', String(L.filter(function (r) { return r.ne; }).length))) : el('p', 'İlk adımınız burada. ' + T.trTarih(y.bas, { yil: true }) + ' günü seçtiniz.'),
        y.durum !== 'acik' && y.durum ? el('div', { class: 'yigin sik' }, el('p', 'Kaydınız durur. İstediğiniz zaman kaldığınız yerden sürdürürsünüz.'), dugmeler(dgm('yol-surdur', 'Sürdür', { tur: 'ana', simge: 'oynat', tikla: function () { surdurYol(y.id); } }))) : null);
      var sol = y.durum === 'acik' || !y.durum ? [adimKarti({ yol: y }), ozet, gecmisKarti(y.id)] : [ozet, gecmisKarti(y.id)], sag = [hatirlaKarti(y.id)];
      if (H.length) sag.push(ui.akordeon('Bu yoldaki adımlar', el('ol', { class: 'kn-adimlar' }, H.map(function (m, i) {
        var n = i + 1, gecti = dizi(y.gec).indexOf(n) >= 0 && !bitti[n];
        return el('li', { class: bitti[n] ? 'bitti' : '' }, el('span', { class: 'kn-adim-no', 'aria-hidden': 'true' }, bitti[n] ? ui.simge('tik', { boyut: 16 }) : String(n)),
          el('span', { class: 'kn-adim-yaz' }, m, bitti[n] ? el('small', { class: 'ikincil' }, T.trTarih(bitti[n]) + ' günü yaptınız') : null, gecti ? ui.dugme('Geçtiniz · geri getir', { tur: 'sade', etiket: n + '. adımı geri getir', tikla: function () { yolDegis(y.id, function (x) { x.gec = dizi(x.gec).filter(function (z) { return z !== n; }); }); } }) : null));
      })), { acik: w.innerWidth >= 768 }));
      sag.push(yolAyar(y));
      kok.appendChild(el('div', { class: 'yigin' }, geri('Bütün yollarım', 'kendim'), ikiSutun(sol, sag)));
    }
    function yolAyar(y) {
      var dkL = [10, 15, 20, 30, 45, 60], acik = acikYollar(P.oku()), a = y.durum === 'acik' || !y.durum; if (dkL.indexOf(y.dk) < 0) dkL = dkL.concat([y.dk]).sort(function (p, q) { return p - q; });
      return ui.akordeon('Yol ayarları', [ui.alan('Bir adım kaç dakika?', ui.cipSecim({ etiket: 'Bir adım kaç dakika', secili: y.dk, secenekler: dkL.map(function (n) { return [n, n + '\u00a0dk']; }), degisti: function (v) { yolDegis(y.id, function (x) { x.dk = v; }); } })),
        dugmeler(
          a && acik.length > 1 && acik[0].id !== y.id ? ui.dugme('Bugün’de önce bu çıksın', { tikla: function () { yolDegis(y.id, function (x, k) { k.yollar.forEach(function (z) { if (z !== x) z.sira = (+z.sira || 0) + 1; }); x.sira = 0; }, function () { hal.yol = y.id; }); } }) : null,
          a ? ui.dugme('Ara ver', { simge: 'duraklat', tikla: function () { yolDegis(y.id, function (x) { x.durum = 'ara'; }); } }) : null,
          y.durum !== 'bitti' ? ui.dugme('Bu yolu kapat', { tur: 'sade', tikla: function () { yolDegis(y.id, function (x) { x.durum = 'bitti'; }); } }) : null,
          ui.dugme('Yolu sil', { tur: 'sade', simge: 'cop', tikla: function () { yolSil(y); } })),
        el('p', { class: 'ikincil' }, 'Ara verince ve kapatınca kaydınız durur.')]);
    }
    function yolSil(y) {
      var n = yolKayit(P.oku(), y.id).length;
      function sil() {
        P.yaz(function (k) { var x = kimlikle(k.yollar, y.id), L = k.kayit.filter(function (r) { return r && r.yol === y.id; }); if (!x) return null; k.yollar.splice(k.yollar.indexOf(x), 1); k.kayit = k.kayit.filter(function (r) { return !r || r.yol !== y.id; }); return { y: x, L: L }; }).then(function (c) {
          if (!c.tamam || !c.v) { ui.bildir('Yol silinemedi; yeniden deneyin.', { tur: 'uyari' }); return; }
          git('kendim'); yenile();
          ui.bildir('“' + y.ad + '” silindi.', { geriAl: function () { P.yaz(function (k) { if (!kimlikle(k.yollar, c.v.y.id)) { if (c.v.y.durum === 'acik' && acikSay(k.yollar) >= S.acik) c.v.y.durum = 'ara'; k.yollar.push(c.v.y); } c.v.L.forEach(function (r) { if (!kimlikle(k.kayit, r.id)) k.kayit.push(r); }); }).then(function (z) { if (!z.tamam) ui.bildir(OLMADI, { tur: 'uyari' }); yenile(); }); } });
        });
      }
      if (!n) { sil(); return; }
      ui.onayla({ siz: true, baslik: '“' + y.ad + '” silinsin mi?', metin: 'Bu yolun ' + n + ' kaydı da silinir. Yalnız ara vermek isterseniz “Ara ver”i seçin; kaydınız durur.', evet: 'Yolu ve kayıtlarını sil', hayir: 'Vazgeç', tehlike: true }).then(function (e) { if (e) sil(); });
    }
    function ekran(kap, param) {
      var id = Array.isArray(param) ? param[0] : param; hal.gecmis = 5; hal.duzenAcik = false; hal.hata = ''; hal.secimde = false; hal.adimYaz = null; hal.adimTaslak = '';
      if (!hal.adTaslak) { hal.baslik = null; hal.kendiAd = false; }
      kap.appendChild(Z.bagla('kn-ekran', sahip(function (kok) {
        var k = P.oku(), y = typeof id === 'string' ? yolBul(k, id) : null;
        if (id === 'yeni') { if (k.yollar.length) kok.appendChild(geri('Bütün yollarım', 'kendim')); ilkEkran(kok); } else if (y) yolEkrani(kok, y); else genel(kok);
      })));
    }

    /* ════════ Bu haftam / Haftalık bakışım ════════ */
    function haftaKaydi(hb) { return haftaTemiz(kimlikle(dizi(P.al('hafta')), hb)) || null; }
    function haftaAd(hb) { var bu = T.haftaBasi(); return hb === bu ? 'Bu hafta' : hb === T.ekle(bu, -7) ? 'Geçen hafta' : T.trTarih(hb) + ' – ' + T.trTarih(T.ekle(hb, 6)); }
    var SORU = ogr ? [['iyi', 'Bu hafta derste iyi giden iki şey', true], ['degis', 'Yeniden yapsam değiştireceğim tek şey'], ['tek', 'Gelecek hafta deneyeceğim tek şey']] : [['tek', 'Gelecek hafta için tek şey']];
    function haftaYaz(hb, y) {
      return P.yaz(function (k, kisi) {
        if (!Array.isArray(kisi.hafta)) kisi.hafta = [];
        var x = kimlikle(kisi.hafta, hb);
        if (!x) { if (kisi.hafta.length >= S.hafta) return 'dolu'; x = { id: hb, tek: '', iyi: '', degis: '' }; kisi.hafta.push(x); }
        SORU.forEach(function (q) { x[q[0]] = y[q[0]]; }); return 'tamam';
      });
    }
    /* Haftanın soruları: veli tek satır, öğretmen üç satır. Yazılan taslak, ekran yenilense de durur. */
    function haftaForm(sec) {
      var bu = T.haftaBasi(), x = haftaKaydi(sec), F = hal.haftaT && hal.haftaT.hb === sec ? hal.haftaT : null, gun = (T.gunFark(T.bugun(), bu) + 7) % 7;
      var ad = ogr ? 'Üç kısa soru' : 'Gelecek hafta için tek şey', kk = kart(ad, 'kn-haftaform', ui.baslik(ogr ? 'soru' : 'hedef', ad, { tabindex: '-1' }));
      var acik = !!F || (!x && sec === bu && (!ogr || gun >= 4));      // öğretmende cuma, cumartesi, pazar kendiliğinden açılır
      if (!acik) {
        if (x) {
          kk.appendChild(el('dl', { class: 'kn-cevaplar' }, SORU.filter(function (q) { return x[q[0]]; }).map(function (q) { return el('div', ogr ? el('dt', q[1]) : null, el('dd', x[q[0]])); })));
          kk.appendChild(dugmeler(dgm('hafta-duzelt', 'Düzelt', { tur: 'sade', simge: 'kalem', tikla: function () { hal.haftaT = { hb: sec, tek: x.tek, iyi: x.iyi, degis: x.degis }; yenile('.kn-haftaform .girdi'); } })));
        } else if (sec === bu) kk.appendChild(ui.davet({ simge: 'kalem', metin: 'Cuma günü üç kısa soru burada olur. İsterseniz şimdi yazın.', eylem: { ad: 'Yaz', tikla: function () { hal.haftaT = { hb: sec, tek: '', iyi: '', degis: '' }; yenile('.kn-haftaform .girdi'); } } }));
        else return null;
        return kk;
      }
      if (!F) F = { hb: sec, tek: '', iyi: '', degis: '' };
      var G = {}, hata = el('p', { class: 'uyari-satir', role: 'alert' });
      SORU.forEach(function (q, i) {
        var g = q[2] ? ui.metinAlani({ deger: F[q[0]], satir: 2, en: S.haftaSoz }) : ui.girdi({ en: S.haftaSoz, deger: F[q[0]] });
        G[q[0]] = g; g.addEventListener('input', function () { F[q[0]] = g.value; hal.haftaT = F; });
        if (ogr) kk.appendChild(ui.alan(q[1], g, i === SORU.length - 1 ? { ipucu: 'İsteğe bağlı. ' + AD_NOT } : null));
        else { g.setAttribute('aria-label', q[1]); kk.appendChild(el('div', { class: 'yigin sik' }, g, el('span', { class: 'ikincil' }, 'İsteğe bağlı. ' + AD_NOT))); }
      });
      kk.appendChild(hata);
      kk.appendChild(dugmeler(dgm('hafta-kaydet', 'Kaydet', { tur: 'ana', simge: 'tik', tikla: function () {
        var y = {}; SORU.forEach(function (q) { y[q[0]] = q[2] ? kirpCok(G[q[0]].value, S.haftaSoz) : kirp(G[q[0]].value, S.haftaSoz); });
        if (!x && !SORU.some(function (q) { return y[q[0]].trim(); })) { hata.textContent = 'Önce bir satır yazın.'; G[SORU[0][0]].focus(); return; }
        haftaYaz(sec, y).then(function (c) { if (!c.tamam || c.v === 'dolu') { hata.textContent = c.tamam ? 'Haftalık kayıt yeriniz doldu; eskiler silinmedi.' : OLMADI; return; } hal.haftaT = null; yenile('.kn-haftaform .kart-baslik'); ui.bildir('Kaydedildi.'); });
      } }), x || hal.haftaT ? ui.dugme('Vazgeç', { tur: 'sade', tikla: function () { hal.haftaT = null; yenile('.kn-haftaform .kart-baslik'); } }) : null));
      return kk;
    }
    function gecenAyKarti(sec) {
      var hb = T.ekle(sec, -28), x = haftaKaydi(hb); if (!x) return null;
      return kart('Dört hafta önce', '', ui.baslik('tekrar', 'Dört hafta önce'), ogr ? el('dl', { class: 'kn-cevaplar' }, SORU.filter(function (q) { return x[q[0]]; }).map(function (q) { return el('div', el('dt', q[1].replace('Bu hafta derste', 'Derste').replace('Gelecek hafta', 'Sonraki hafta')), el('dd', x[q[0]])); })) : el('p', 'Sonraki hafta için şunu yazmıştınız: “' + (x.tek || x.degis || x.iyi) + '”.'));
    }
    function haftamCiz(kok) {
      var k = P.oku(), bu = T.haftaBasi(), sec = hal.hafta && T.gecerli(hal.hafta) && hal.hafta <= bu ? T.haftaBasi(hal.hafta) : bu, h = hafta(k, sec), bugun = T.bugun(), ek = [];
      try { ek = dizi((s.ekSatirlar || s.haftamEk || function () { return []; })(sec)).filter(nesne); } catch (e) { ek = []; }
      var defter = yeniden(k.satir.filter(function (x) { return x.g >= sec && x.g <= h.bit; })).reverse(), notSay = k.notlar.filter(function (n) { return n.g >= sec && n.g <= h.bit; }).length, gunlu = h.gunler.filter(function (g) { return g.dk > 0; }).length;
      function secHafta(v, odak) { hal.hafta = v; yenile(odak || '[data-kn-bas]'); }
      var kutuMu = function (x) { return x.deger != null && x.deger !== '' && (/^\d/.test(String(x.deger)) || !dizi(x.satirlar).length); };      // sayı kutuya; sözcük ("Sürüyor") kendi kartının köşesine
      var kutular = ek.filter(kutuMu), kartlar = ek.filter(function (x) { return dizi(x.satirlar).length > 0; }), var_ = h.liste.length || defter.length || notSay || ek.length || haftaKaydi(sec);
      var ad = haftaAd(sec), aralik = T.trTarih(sec) + ' – ' + T.trTarih(h.bit);
      var ust = kart(HAFTAM, '', el('div', { class: 'kn-ay-ust' }, dgm('hafta-geri', '', { tur: 'sade', simge: 'oksol', sinif: 'simgeli', etiket: 'Önceki hafta', tikla: function () { secHafta(T.ekle(sec, -7), '[data-kn="hafta-geri"]'); } }),
        el('div', { class: 'kn-hafta-ad' }, el('h2', { class: 'kart-baslik', tabindex: '-1', 'data-kn-bas': '1' }, ad), ad === aralik ? null : el('span', { class: 'ikincil' }, aralik)),
        dgm('hafta-ileri', '', { tur: 'sade', simge: 'oksag', sinif: 'simgeli', etiket: 'Sonraki hafta', kapali: sec >= bu, tikla: function () { secHafta(T.ekle(sec, 7), '[data-kn="hafta-ileri"]:not([disabled]),[data-kn="hafta-geri"]'); } })), gunlu > 1 ? null : gunNokta(h));
      if (!var_) ust.appendChild(ui.davet({ simge: 'filiz', metin: sec === bu ? 'Bu hafta kayıt yok.' : 'Bu haftaya ait kayıt yok.', eylem: sec === bu ? { ad: 'Kendim için’e git', simge: 'oksag', tikla: function () { git('kendim'); } } : null }));
      if (h.liste.length || kutular.length || notSay) ust.appendChild(el('div', { class: 'kn-sayilar' },
        h.liste.length ? [sayiKutu('Kendim', String(h.gun), 'gün'), sayiKutu('Süre', T.dkYaz(h.dk))] : null,
        kutular.map(function (x) { return sayiKutu(String(x.ad || ''), String(x.deger), x.alt ? String(x.alt) : null); }),
        notSay ? sayiKutu('Not ve soru', String(notSay)) : null));
      if (gunlu > 1) ust.appendChild(ui.cubukGrafik({ baslik: 'Günlere göre süre (dakika)', birim: 'dakika', veri: h.gunler.map(function (g) { return { ad: T.gunAd(g.iso, true), uzunAd: T.gunAd(g.iso), deger: g.dk, tur: g.iso === bugun ? 'vurgu' : null }; }) }));
      var sol = [], sag = [], form = haftaForm(sec);
      kok.appendChild(ust);      // haftanın şeridi üstte tam satır durur, kartlar altında iki sütun
      if (form) (ogr ? sol : sag)[ogr ? 'unshift' : 'push'](form);
      if (h.liste.length) sol.push(kart('Gün gün', '', ui.baslik('not', 'Kendim için, gün gün'), el('div', { class: 'kn-gunler-liste' }, h.gunler.filter(function (g) { return g.n > 0; }).map(function (g) {
        return el('div', { class: 'kn-gun' }, el('h3', { class: 'kn-gun-bas' }, T.trTarih(g.iso, { gun: true })), el('ul', { class: 'kn-gun-liste' }, h.liste.filter(function (r) { return r.g === g.iso; }).map(function (r) {
          return el('li', el('span', { class: 'kn-gun-yol' }, el('b', yolAd(k, r.yol)), el('span', { class: 'ikincil' }, T.dkYaz(r.dk))), r.ne ? el('span', { class: 'kn-kayit-ne' }, r.ne) : null);
        })));
      }))));
      if (defter.length) sol.push(kart('Defterim', '', ui.baslik('kitap', 'Defterim'), el('ul', { class: 'kn-gun-liste' }, defter.map(function (x) { return el('li', el('span', { class: 'ikincil' }, T.trTarih(x.g, { gun: true })), el('span', { class: 'kn-kayit-ne' }, x.metin)); })), dugmeler(ui.dugme('Defterimi aç', { tur: 'sade', simge: 'oksag', tikla: function () { git('defterim'); } }))));
      kartlar.forEach(function (x) { sol.push(kart(String(x.ad || ''), '', el('div', { class: 'kart-ust' }, ui.baslik(simgeAd(x.simge || 'liste'), String(x.ad || '')), x.deger != null && x.deger !== '' && !kutuMu(x) ? ui.rozet(String(x.deger)) : null), el('ul', { class: 'kn-gun-liste' }, x.satirlar.slice(0, 20).map(function (m) { return el('li', String(m)); })), Array.isArray(x.git) ? dugmeler(ui.dugme('Aç', { tur: 'sade', simge: 'oksag', etiket: 'Aç: ' + x.ad, tikla: function () { git(x.git[0], x.git[1]); } })) : null)); });
      sag.push(gecenAyKarti(sec));
      var once = [], i, x, y; for (i = 1; i <= 26 && once.length < 8; i++) { x = hafta(k, T.ekle(bu, -7 * i)); y = haftaKaydi(x.hb); if (x.liste.length || y) once.push([x, y]); }
      if (once.length) sag.push(kart('Önceki haftalarım', '', ui.baslik('arsiv', 'Önceki haftalarım'), el('div', { class: 'liste' }, once.map(function (o) {
        var gn = o[0].gunler.filter(function (g) { return g.n; }).length, a = [gn ? gn + '\u00a0gün' : '', o[0].dk ? T.dkYaz(o[0].dk) : '', o[1] ? o[1].tek || o[1].degis || o[1].iyi : ''].filter(Boolean).join(' · ');
        return el('button', { type: 'button', class: 'satir', 'aria-current': o[0].hb === sec ? 'true' : null, onclick: function () { secHafta(o[0].hb); } },
          el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, haftaAd(o[0].hb)), el('span', { class: 'satir-alt kn-iki-satir' }, a)),
          el('span', { class: 'kn-mini', 'aria-hidden': 'true' }, o[0].gunler.map(function (g) { return el('i', { class: g.n ? 'var' : '' }); })));
      }))));
      if (!sag.some(Boolean) && sol.length > 1) sag = sol.splice(1);      // sağda kart yoksa ilk karttan sonrası sağa geçer; telefonda sıra aynı kalır
      sag = sag.filter(Boolean); while (sol.length > sag.length && sol.length > 1) sag.unshift(sol.pop());      // uzun sütunun sonu yandaki sütunun başına geçer: sütunlar dengelenir, telefonda sıra değişmez
      kok.appendChild(ikiSutun(sol, sag, gizliNot('Bu sayfa yalnız sizin içindir; karşılaştırma ve not yoktur.')));
    }
    function haftam(kap) { hal.hafta = null; kap.appendChild(Z.bagla('kn-ekran', haftamCiz)); }

    /* ════════ Sessiz saat / Odak ════════ */
    /* Sakin gece masası: lambanın ışığı ağır ağır soluk alır (yalnız opacity/transform). Süs öğesidir. */
    function sahne() {
      var g = ui.svgEl;
      return el('div', { class: 'kn-sahne', 'aria-hidden': 'true' }, g('svg', { viewBox: '0 0 320 150', focusable: 'false' },
        g('path', { class: 'kn-s-ay', d: 'M272 44a16 16 0 1 1-14-24 13 13 0 0 0 14 24z' }),
        g('g', { class: 'kn-s-yildiz' }, g('circle', { cx: 210, cy: 26, r: 1.8 }), g('circle', { cx: 232, cy: 62, r: 1.5 }), g('circle', { cx: 58, cy: 30, r: 1.6 }), g('circle', { cx: 30, cy: 62, r: 1.4 }), g('circle', { cx: 296, cy: 76, r: 1.6 })),
        g('path', { class: 'kn-s-isik', d: 'M118 60 74 126h136l-64-66z' }),
        g('path', { class: 'kn-s-cizgi', d: 'M20 126h280' }),
        g('path', { class: 'kn-s-cizgi', d: 'M62 126c0-5 5-7 13-7s13 2 13 7M75 119 88 34l36 10' }), g('path', { class: 'kn-s-lamba', d: 'M112 60l14-22 16 4 8 18z' }),
        g('path', { class: 'kn-s-kitap', d: 'M122 124c9-6 20-6 29 0 9-6 20-6 29 0v-13c-9-6-20-6-29 0-9-6-20-6-29 0z' }), g('path', { class: 'kn-s-cizgi', d: 'M151 111v13' }),
        g('path', { class: 'kn-s-fincan', d: 'M220 108h22v10a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8z' }), g('path', { class: 'kn-s-cizgi', d: 'M242 111h4a4 4 0 0 1 0 8h-4' }),
        g('path', { class: 'kn-s-buhar', d: 'M227 102c0-5 4-5 4-10M235 102c0-5 4-5 4-10' })));
    }
    var IS = ogr ? ['Ders hazırlığı', 'Kâğıt okuma', 'Kendi işim'] : ['Kendi işim'];
    function sessizCiz(kok) {
      var k = P.oku(), d = sayac(), sol = [], x = d ? (d.faz === 'calis' ? sayacKarti(d) : bitisKarti(d)) : null;
      if (x) sol.push(x); else {
        var sec = acikYollar(k).map(function (y) { return ['y:' + y.id, y.ad]; }).concat(IS.map(function (m) { return ['i:' + m, m]; }));
        if (!sec.some(function (a) { return a[0] === hal.sureYol; })) hal.sureYol = sec[0][0];
        sol.push(kart(SESSIZ, 'vurgu kn-sz', sahne(), el('div', { class: 'yigin' }, bas('ay', ogr ? 'Kapıyı kapatır gibi' : 'Evde herkes kendi işinde'), el('p', 'Süre bitince kendiliğinden kaydedilir; masa bildirim göndermez.'),
          ui.alan('Süre', ui.cipSecim({ etiket: 'Süre', secili: hal.sureDk, secenekler: [[25, '25 dk'], [45, '45 dk'], [60, '60 dk']], degisti: function (v) { hal.sureDk = v; } })),
          sec.length < 2 ? null : ui.alan('Bu süre ne için?', ui.cipSecim({ etiket: 'Bu süre ne için', secili: hal.sureYol, secenekler: sec, degisti: function (v) { hal.sureYol = v; } })),
          dgm('sessiz-basla', 'Başla', { tur: 'ana', simge: 'oynat', sinif: 'tam', tikla: function () { var yolMu = hal.sureYol.indexOf('y:') === 0, m = hal.sureYol.slice(2); baslat({ tip: 'geri', dk: hal.sureDk, yol: yolMu ? m : null, etiket: yolMu || m === 'Kendi işim' ? '' : m }); } }))));
      }
      var L = yeniden(k.kayit.filter(function (r) { return r.tur === 'sessiz'; })).slice(0, 5);
      var sag = [kart('Son kayıtlar', '', ui.baslik('arsiv', ogr ? 'Son odaklarım' : 'Son sessiz saatler'), L.length ? el('ul', { class: 'kn-gun-liste' }, L.map(function (r) {
        return el('li', el('span', { class: 'kn-gun-yol' }, el('b', T.trTarih(r.g, { gun: true })), el('span', { class: 'ikincil' }, T.dkYaz(r.dk))), el('span', { class: 'kn-kayit-ne' }, (r.yol ? yolAd(k, r.yol) : '') + (r.yol && r.ne ? ': ' : '') + (r.ne || (r.yol ? '' : 'Kendi işim'))));
      })) : el('p', { class: 'ikincil' }, 'İlk kaydınız burada görünür.'))];
      kok.appendChild(x && L.length ? ikiSutun(sol, sag) : ikiSutun(sol.concat(sag), []));      // masa çizimi geniş ekranda kendi içinde iki yana bölünür; yarısı boş satır kalmaz
    }
    function sessiz(kap) { kap.appendChild(Z.bagla('kn-ekran', sahip(sessizCiz))); }

    /* Tam ekran katman: öğrencinin odak ekranıyla aynı görünüm (.odak-kap). Küçültünce ya da başka ekrana geçince sayaç işlemeyi sürdürür. */
    function kilitAl() {
      var d = sayac(); if (!d || d.tip !== 'geri') return;      // kitap ya da örgü sırasında ekranın açık kalması gerekmez
      try { if (!w.navigator.wakeLock || !w.navigator.wakeLock.request || D.hidden || ekranKilidi) return; w.navigator.wakeLock.request('screen').then(function (l) { if (!katman) { l.release(); return; } ekranKilidi = l; l.addEventListener('release', function () { ekranKilidi = null; }); }, function () { /* izin yok: süre yine doğru işler */ }); } catch (e) { /* yok say */ }
    }
    function katmanAc() {
      if (katman || !sayac()) return;
      acan = D.activeElement && D.activeElement.getAttribute ? D.activeElement.getAttribute('data-kn') : null;
      katman = el('div', { class: 'odak-kap kn-katman', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Süre sayacı' });
      katmanSar = [].filter.call(D.body.children, function (e) { return e.id !== 'cmSerit' && !/^(SCRIPT|STYLE|DIALOG|NOSCRIPT)$/.test(e.tagName) && !e.hasAttribute('inert'); });
      katmanSar.forEach(function (e) { e.setAttribute('inert', ''); });
      D.body.appendChild(katman); D.body.classList.add('odak-acik');
      w.addEventListener('hashchange', katmanKapat); D.addEventListener('keydown', katmanTus);
      kilitAl(); katmanCiz('[data-kn-bas]'); tikKur();
    }
    function katmanTus(e) { if (e.key === 'Escape' && !ui.pencereAcik()) katmanKapat(); }
    function katmanCiz(odak) {
      var d = sayac(), k, ms, b, a = D.activeElement, iz = katman && a && katman.contains(a) ? a.getAttribute('data-kn') : null; if (!katman) return; if (!d) { katmanKapat(); return; }
      ui.bosalt(katman);
      if (d.faz === 'yaz') { b = bitisKarti(d); if (!b) { katmanKapat(); return; } katman.appendChild(el('div', { class: 'odak-ic kn-katman-form' }, b)); }
      else {
        k = P.oku(); ms = gecen(d, Date.now());
        katman.appendChild(el('div', { class: 'odak-ic' }, d.tip === 'geri' ? sahne() : null, el('p', { class: 'odak-faz', tabindex: '-1', 'data-kn-bas': '1' }, d.tip === 'geri' ? SESSIZ + (d.yol ? ' · ' + yolAd(k, d.yol) : d.etiket ? ' · ' + d.etiket : '') : yolAd(k, d.yol)),
          d.metin ? el('p', { class: 'kn-katman-adim' }, d.metin) : null,
          el('div', { class: 'odak-sure rakam', role: 'timer', 'aria-label': d.tip === 'geri' ? 'Kalan süre' : 'Geçen süre', 'data-kn-sure': '1' }, ''), el('div', { class: 'cubuk odak-cubuk', 'aria-hidden': 'true', 'data-kn-cubuk': '1' }, el('i')),
          el('p', { class: 'ikincil', 'data-kn-durum': '1' }, ''),
          el('div', { class: 'dugmeler odak-dugme' }, dgm('bitir', 'Bitir', { tur: 'ana', simge: 'tik', tikla: function () { bitir(false); } }), d.duraklat ? dgm('surdur', 'Sürdür', { simge: 'oynat', tikla: surdur }) : dgm('duraklat', 'Duraklat', { simge: 'duraklat', tikla: duraklat }), dgm('kucult', 'Küçült', { tur: 'sade', etiket: 'Küçült: sayaç işlemeyi sürdürür', tikla: katmanKapat }))));
        sayacYaz(d, ms);
      }
      b = katman.querySelector(odak || (iz ? '[data-kn="' + iz + '"]' : '[data-kn-bas]')) || katman.querySelector('[data-kn-bas]');
      if (b) { try { b.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
    }
    function katmanKapat() {
      if (!katman) return;
      taslakYaz();
      var k = katman; katman = null; if (k.parentNode) k.parentNode.removeChild(k);
      katmanSar.forEach(function (e) { e.removeAttribute('inert'); }); katmanSar = [];
      D.body.classList.remove('odak-acik'); w.removeEventListener('hashchange', katmanKapat); D.removeEventListener('keydown', katmanTus);
      if (ekranKilidi) { try { ekranKilidi.release(); } catch (e) { /* yok say */ } ekranKilidi = null; }
      Z.yenile('[data-kn="tamekran"]' + (acan ? ',[data-kn="' + acan + '"]' : '') + ',[data-kn-bas]');
    }

    /* ════════ dışarıya ════════ */
    return {
      bugunKarti: function () { hal.secimde = false; return Z.bagla('kn-bugun', sahip(function (kok) { kok.appendChild(adimKarti({ bugun: true })); })); },
      ekran: ekran, haftam: haftam, sessiz: sessiz, temiz: temiz,
      birlestir: function (gelen) {
        var bos = { tamam: true, yol: 0, kayit: 0, satir: 0, not: 0, okuma: 0, sigmayan: 0 }, G = temiz(gelen);
        if (!G) return Promise.resolve(bos);
        return P.yaz(function (k) { return kat(k, JSON.parse(JSON.stringify(G))); }).then(function (c) { if (!c.tamam) { bos.tamam = false; return bos; } c.v.tamam = true; if (!yaziliyor()) yenile(); return c.v; });
      },
      varMi: function () { var k = P.oku(); return !!(k.yollar.length || k.kayit.length || k.satir.length || k.notlar.length || k.yildiz.length); },
      calisiyor: calisiyor, kapat: katmanKapat,
      sifirla: function () { ornekSayac = null; V.ic(IC, undefined); V.ic('rolnot_' + rol, undefined); V.ic('takvimSinav_' + rol, undefined); hal.haftaT = null; katmanKapat(); tikDurdur(); },
      yenile: function () { if (!yaziliyor()) yenile(); }
    };
  }

  /* "Örnekle gez" için uydurma kayıt: ad, okul, kişi yok; bugüne göre tarihlenir. */
  function ornekVeri(rol) {
    var b = T.bugun(), hb = T.haftaBasi(b), g = T.gunFark(b, hb), n = 0, ogr = rol === 'ogretmen', y1 = 'ornekyol1', y2 = 'ornekyol2', K = [], st = [], m = 0;
    function r(gunOnce, yol, dk, ne, sonra, adim, tur) { n++; var x = { id: 'ornekkayit' + n, yol: yol, g: T.ekle(b, -gunOnce), dk: dk, ne: ne, sonra: sonra || '', adim: adim || null }; if (tur) x.tur = tur; K.push(x); }
    function isGunu(n) { var t = T.ekle(b, n); while (T.gunFark(t, T.haftaBasi(t)) > 4 || /-(01-01|04-23|05-01|05-19|07-15|08-30|10-2[89])$/.test(t)) t = T.ekle(t, 1); return t; }      // örnekteki toplantı hafta sonuna ve resmî tatile denk gelmesin
    function d(gunOnce, metin) { m++; st.push({ id: 'orneksatir' + m, g: T.ekle(b, -gunOnce), metin: metin }); }
    r(16, y1, 15, 'Rafta duran romanın ilk on sayfasını okudum.', '11. sayfadan devam', 1); r(14, y2, 20, 'Bardağı üç kez çizdim; ağzının ovalini zor buldum.', '', 1);
    r(12, y1, 15, 'Beğendiğim cümleyi defterime geçirdim.', '', 2); r(9, y1, 20, 'Yirmi dakika hiç bölünmeden okudum.', 'Üçüncü bölüm', 3); r(8, null, 45, ogr ? 'Kâğıt okuma' : '', '', null, 'sessiz');
    if (g >= 1) r(g, y1, 15, 'Yarım kalan kitabıma döndüm, beş sayfa okudum.', 'Kaldığım yere ayraç koydum', 4);
    if (g >= 3) r(g - 2, y2, 15, 'Elimi çizdim; parmak araları güç.', 'Aynı el, başka duruş', 2);
    d(31, 'Bugün fark ettim ki sabah erken kalkınca gün uzuyor.'); d(10, 'Balkondaki sardunya yeniden tomurcuklandı.'); d(4, 'Yıllardır ertelediğim çekmeceyi düzenledim.'); d(1, 'Eski bir şarkıyı baştan sona dinledim.');
    var kendim = { gun: 3, yollar: [{ id: y1, kod: 'kitap', ad: 'Kitap okumak', dk: 15, bas: T.ekle(b, -16), durum: 'acik', sira: 1 }, { id: y2, kod: 'cizim', ad: 'Çizim', dk: 15, bas: T.ekle(b, -14), durum: 'acik', sira: 2 }], kayit: K,
      satir: ogr ? [] : st, yildiz: ogr ? ['O3'] : ['V4'], notlar: ogr
        ? [{ id: 'orneknot1', g: T.ekle(b, -3), u: T.ekle(b, -3), baslik: 'Zümrede konuşulacak', metin: 'Ortak yazılının tarihi. Tekrar haftası hangi hafta olsun?', tur: 'soru', bitti: 0, kime: 'zumre' }, { id: 'orneknot2', g: T.ekle(b, -6), u: T.ekle(b, -6), baslik: 'İşe yarayan örnek', metin: 'Kesirleri ekmek dilimiyle anlatınca daha kolay anlaşıldı.', tur: 'not', bitti: 0 }]
        : [{ id: 'orneknot1', g: T.ekle(b, -3), u: T.ekle(b, -3), baslik: 'Deneme sınavları', metin: 'Hangi günlerde yapılıyor?', tur: 'soru', bitti: 0, kime: 'toplanti' }, { id: 'orneknot2', g: T.ekle(b, -6), u: T.ekle(b, -6), baslik: 'Hafta sonu', metin: 'Pazar kahvaltısından sonra herkes kendi kitabıyla yarım saat oturdu.', tur: 'not', bitti: 0 }] };
    return { kendim: kendim,
      tarihler: [{ id: 'ornektarih1', t: isGunu(9), ad: ogr ? 'Yazılı haftası başlıyor' : 'Veli toplantısı' }, { id: 'ornektarih2', t: isGunu(20), ad: ogr ? 'Zümre günü' : 'Okulda deneme günü' }],
      hafta: [{ id: T.ekle(hb, -28), tek: ogr ? 'Derse hatırlatma sorusuyla başlamak' : 'Akşam telefonu rafa koymak', iyi: ogr ? 'Çıkış sorusu işe yaradı.' : '', degis: ogr ? 'Örneği daha kısa tutardım.' : '' }, { id: T.ekle(hb, -7), tek: ogr ? 'Sorudan sonra üçe kadar saymak' : 'Bir akşam erken başlamak', iyi: ogr ? 'Grup çalışması sakindi.\nTahtadaki üç basamak tuttu.' : '', degis: ogr ? 'Son on dakikayı tekrara ayırırdım.' : '' }] };
  }

  CM.kendim = { kur: kur, ornekVeri: ornekVeri, SINIR: S, KIME: KIME, yukle: yukle,
    ortak: { depo: depo, duzenek: duzenek, yaziliyor: yaziliyor, simge: simge, simgeAd: simgeAd, dugmeler: dugmeler, dgm: dgm, bas: bas, kart: kart, ikiSutun: ikiSutun, sayiKutu: sayiKutu, kalem: kalem, gizliNot: gizliNot, kimlikle: kimlikle, nesne: nesne, dizi: dizi, AD_NOT: AD_NOT, OLMADI: OLMADI, DEGISMEDI: DEGISMEDI },
    saf: { temiz: temiz, kat: kat, ekle: ekle, tekil: tekil, goster: goster, hafta: hafta, haftaSoz: haftaSoz, adimBul: adimBul, hatirla: hatirla, gecen: gecen, sureYaz: sureYaz, kirp: kirp, kirpCok: kirpCok, sonKayit: sonKayit, yeniden: yeniden, notTemiz: notTemiz, satirTemiz: satirTemiz, tarihTemiz: tarihTemiz, haftaTemiz: haftaTemiz, gunlerTemiz: gunlerTemiz, sayacGecerli: sayacGecerli } };
})();
