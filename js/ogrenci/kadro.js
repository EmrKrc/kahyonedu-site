/* Kahyon Çalışma Masası · Merkezî atama (KPSS tercih kılavuzu kadroları) ekranı.
   Veri: masa sunucusu (api.kahyonmasa.com.tr/v1/kadrolar), tarayıcı ETag ile sorar (cache:'no-cache': değişmediyse veri inmez);
   son başarılı liste Cache Storage'da ("kahyon-kadro") durur, internetsiz son liste gösterilir. Liste yayımlanmadıysa (404) sakin bir durum gösterilir; veri uydurulmaz.
   Eşleştirme temkinlidir: "uygunsun" denmez. Bölüm yalnız nitelik açıklama metninde (Türkçe katlamalı) aranır; emin değilse "Kararsız".
   Profil: ilanProfil'in öğrenim, puan, il ve bölüm alanları (İlanlar ekranıyla ortak). Tercih taslağı: ilanProfil.kadro = {taslak:[kod…], donem}
   (cihazda; eşitleme açıksa ilanProfil ile birlikte taşınır). Hiçbir şey sunucuya gönderilmez. */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih;
  var API = 'https://api.kahyonmasa.com.tr/v1/kadrolar';
  var KAYIT_AD = 'kahyon-kadro';
  var SEVIYE_AD = { ortaogretim: 'ortaöğretim', onlisans: 'ön lisans', lisans: 'lisans' };
  var SEVIYE_SIRA = { ortaogretim: 1, onlisans: 2, lisans: 3 };
  var PUAN_TUR = { ortaogretim: 'P94', onlisans: 'P93', lisans: 'P3' };
  var TUR_SEVIYE = { P94: 'ortaogretim', P93: 'onlisans', P3: 'lisans' };
  var MAX_TERCIH = 30, SAYFA = 50, YENILE_MS = 15 * 60 * 1000;
  var SINIF = {
    aday: { ad: 'Aday', rozet: 'iyi', renk: 'aday' },
    kararsiz: { ad: 'Kararsız', rozet: 'sari', renk: 'oku' },
    eksik: { ad: 'Eksik', rozet: '', renk: 'eksik' }
  };
  var SINIF_SIRA = { aday: 0, kararsiz: 1, eksik: 2 };
  var SIMGE = { kotu: 'carpi', oku: 'uyari', iyi: 'tik', bilgi: 'bilgi' };

  /* ---------- küçük yardımcılar ---------- */
  var KAT = { 'ı': 'i', 'ç': 'c', 'ğ': 'g', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
  function kat(s) {
    return String(s == null ? '' : s).normalize('NFC').toLocaleLowerCase('tr').replace(/̇/g, '').replace(/[ıçğöşüâîû]/g, function (c) { return KAT[c]; })
      .replace(/[’‘`´]/g, '\'').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
  }
  function kacir(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function sayiTr(n) { return (Math.round(n * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function binTr(n) { return Number(n).toLocaleString('tr-TR'); }
  function liste(L) { return L.join(', '); }
  function bos(x) { return x == null || x === ''; }
  function donemAd(d) { d = String(d || '').trim(); return /^\d{4}\/\d$/.test(d) ? 'KPSS-' + d : d; }
  function donemKisa(d) { return String(d || '').replace(/^KPSS-/, ''); }
  function httpsMi(a) { return typeof a === 'string' && /^https:\/\//.test(a); }
  function disBag(adres, metin, sinif) {
    return el('a', { class: sinif || 'il-bag', href: adres, target: '_blank', rel: 'noopener noreferrer' }, metin, ui.simge('baglanti', { boyut: 16 }));
  }
  function yeniAd(a) { return a ? a.toLocaleString('tr') : ''; }

  /* ---------- veri ---------- */
  var veri = null, durum = 'bekliyor', bekleyen = null, yukleme = null, sonYenile = 0, kayitliKopya = false, wifiBekliyor = false, sonDeneme = 0;
  var onbellek = null;   // eşleştirme için hazırlanan satırlar

  function bicim(j) {
    if (!j || !Array.isArray(j.kadrolar)) throw new Error('kadro biçimi');
    j.kadrolar = j.kadrolar.filter(function (k) { return k && k.kod != null && SEVIYE_SIRA[k.seviye]; });
    if (!j.nitelikler || typeof j.nitelikler !== 'object') j.nitelikler = {};
    return j;
  }
  function damga(j) { var t = j ? Date.parse(j.sonGuncelleme) : NaN; return isFinite(t) ? t : 0; }
  function kayitAdres() { try { return new URL('__kadro/son', CM.KOK).href; } catch (e) { return '/__kadro/son'; } }
  function kopyaYaz(j) {
    if (!window.caches) return Promise.resolve();
    var m = V.hizli ? V.hizli.al('kadroMeta', null) : null;
    if (m && m.donem === j.donem && m.son === j.sonGuncelleme && m.surum === j.surum) return Promise.resolve();   // aynı liste: yeniden yazılmaz
    return caches.open(KAYIT_AD).then(function (c) {
      return c.put(kayitAdres(), new Response(JSON.stringify(j), { headers: { 'content-type': 'application/json' } }));
    }).then(function () { if (V.hizli) V.hizli.koy('kadroMeta', { donem: j.donem, son: j.sonGuncelleme, surum: j.surum }); }).catch(function () { });
  }
  function kopyaOku() {
    if (!window.caches) return Promise.resolve(null);
    return caches.open(KAYIT_AD).then(function (c) { return c.match(kayitAdres()); })
      .then(function (r) { return r ? r.json() : null; }).then(function (j) { return j ? bicim(j) : null; }).catch(function () { return null; });
  }
  function apiAl(adres) {
    var d = window.AbortController ? new AbortController() : null, z = d ? setTimeout(function () { d.abort(); }, 12000) : 0;
    return fetch(adres || API, { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer', signal: d ? d.signal : undefined })
      .then(function (r) {
        clearTimeout(z);
        if (r.status === 404) return null;
        if (!r.ok) throw new Error('kadro api ' + r.status);
        return r.json();
      }, function (e) { clearTimeout(z); throw e; });
  }
  function durumAl() {
    return apiAl(API + '/durum').then(function (j) { bekleyen = j && typeof j === 'object' ? j : null; }, function () { bekleyen = null; });
  }
  function ayarla(j) { veri = j; onbellek = null; durum = 'veri'; sonYenile = Date.now(); }
  /* Ağdan al: liste varsa {veri}, yayımlanmadıysa (404) yok; hata olursa cihazdaki son kopya. */
  function yukle(zorla) {
    if (yukleme) return yukleme;
    var ag = !CM.ag || zorla || CM.ag.izin() === 'evet';
    var is;
    if (ag) {
      is = apiAl().then(function (j) {
        if (!j) { kayitliKopya = false; wifiBekliyor = false; return durumAl().then(function () { return { yok: true }; }); }
        j = bicim(j); kopyaYaz(j); kayitliKopya = false; wifiBekliyor = false; return { veri: j };
      }, function () {
        return kopyaOku().then(function (k) { if (k) { kayitliKopya = true; return { veri: k }; } return { hata: true }; });
      });
    } else {
      is = kopyaOku().then(function (k) {
        if (k) { kayitliKopya = true; wifiBekliyor = false; return { veri: k }; }
        wifiBekliyor = true; return { hata: true };
      });
    }
    yukleme = is.then(function (r) {
      if (r.veri) ayarla(r.veri); else if (r.yok) { veri = null; onbellek = null; durum = 'yok'; sonYenile = Date.now(); } else { veri = null; durum = 'hata'; }
    }).catch(function () { veri = null; durum = 'hata'; }).then(function () { yukleme = null; });
    return yukleme;
  }
  /* Ekran açık olmasa da (bildirim zili) ve ekranda 15 dakikada bir sessizce yenilenir; yeni liste geldiyse true döner. */
  function tazele(zorla) {
    if (yukleme) return yukleme.then(function () { return false; });
    if (CM.ag && CM.ag.izin() !== 'evet') return Promise.resolve(false);
    if (!zorla && Date.now() - sonYenile < YENILE_MS - 5000) return Promise.resolve(false);
    sonYenile = Date.now();
    var onceki = veri ? veri.donem + '|' + veri.sonGuncelleme : (durum === 'yok' ? 'yok' : '');
    return apiAl().then(function (j) {
      if (!j) { if (!veri) durum = 'yok'; return false; }
      j = bicim(j); kopyaYaz(j);
      var yeni = j.donem + '|' + j.sonGuncelleme;
      if (yeni === onceki) return false;
      kayitliKopya = false; ayarla(j); return true;
    }, function () { return false; });
  }
  function ekranAcik() { return CM.ekran && CM.ekran.aktif() === 'kadro' && !ui.pencereAcik(); }
  setInterval(function () {
    if (document.hidden || !ekranAcik() || !veri) return;
    tazele(false).then(function (degisti) { if (degisti && ekranAcik()) CM.ekran.yenile(); });
  }, 60000);
  if (CM.olay) CM.olay.dinle('ag', function () {
    if (!(kayitliKopya || wifiBekliyor) || !CM.ag || CM.ag.izin() !== 'evet') return;
    veri = null; yukleme = null; yukle().then(function () { if (ekranAcik()) CM.ekran.yenile(); });
  });

  /* ---------- profil (İlanlar ekranıyla ortak: ilanProfil) ---------- */
  function profilAl() {
    var o = V.al('ilanProfil', null) || {};
    var puanlar = {};
    ['P94', 'P93', 'P3'].forEach(function (t) { var v = +(o.puanlar || {})[t]; if (isFinite(v) && v > 0 && v <= 100) puanlar[t] = v; });
    var iller = Array.isArray(o.iller) ? o.iller.filter(function (x) { return typeof x === 'string' && x; }) : [];
    var bolum = typeof o.bolum === 'string' ? o.bolum.trim() : '';
    var P = {
      seviye: SEVIYE_SIRA[o.ogrenim] ? o.ogrenim : null, puanlar: puanlar, iller: iller, illerK: iller.map(kat), bolum: bolum,
      ehliyetYok: !!o.ehliyetYok,
      ozel: { engelli: !!(o.ozel && o.ozel.engelli), eskiHukumlu: !!(o.ozel && o.ozel.eskiHukumlu), sehitGazi: !!(o.ozel && o.ozel.sehitGazi) }
    };
    P.dolu = !!(P.seviye || Object.keys(puanlar).length);
    return P;
  }
  function taslakAl() {
    var k = (V.al('ilanProfil', null) || {}).kadro;
    return k && Array.isArray(k.taslak) ? k.taslak.filter(function (x) { return typeof x === 'string' || typeof x === 'number'; }).map(String).slice(0, MAX_TERCIH) : [];
  }
  function taslakYaz(L) {
    return V.degistir('ilanProfil', function (o) {
      if (!o.kadro || typeof o.kadro !== 'object') o.kadro = {};
      o.kadro.taslak = L.slice(0, MAX_TERCIH);
      o.kadro.donem = veri ? veri.donem : (o.kadro.donem || null);
    }, {});
  }

  /* ---------- eşleştirme ---------- */
  var STOP = ['bolumu', 'bolum', 'programi', 'program', 'mezunu', 'fakultesi', 'fakulte', 'yuksekokulu', 'yuksekokul', 'meslek', 've', 'veya', 'ile', 'lisans', 'onlisans', 'on'];
  var HARIC = /(haric|disinda|olmayan|olmamak|bulunmayan)/;
  var GENEL = /(herhangi|her bir|tum (lisans|on lisans|onlisans|program|bolum|fakulte|yuksekokul)|butun (program|bolum))/;
  var LISE_GENEL_YOK = /(bolum|alan|program|meslek|teknik|fakulte|yuksekokul|dali|sertifika|kurs|belge|sinif)/;

  /* Nitelik kodu açıklaması: bir kez katlanır. */
  function nitelikHazirla(j) {
    var N = {};
    Object.keys(j.nitelikler || {}).forEach(function (kod) {
      var n = j.nitelikler[kod] || {};
      N[kod] = { kod: kod, t: n.t === 'ozel' ? 'ozel' : 'ogrenim', s: typeof n.s === 'string' ? n.s : '', m: typeof n.m === 'string' ? n.m : '', mk: kat(n.m) };
    });
    return N;
  }
  /* Bölümün bu nitelik metninde geçmesi: tam öbek (kelime başından). 'evet' ya da 'belirsiz'; asla 'hayır'. */
  function bolumUyumu(n, P, seviye) {
    if (!n.mk) return { s: 'belirsiz', m: 'Bu nitelik koduna açıklama gelmemiş; kılavuzdan oku.' };
    if (HARIC.test(n.mk)) return { s: 'belirsiz', m: 'Nitelik metninde “hariç / dışında / olmamak” gibi bir ifade var; bölümünü kılavuzdan kendin karşılaştır.' };
    if (GENEL.test(n.mk) || (seviye === 'ortaogretim' && n.mk.length <= 90 && /(lise|ortaogretim)/.test(n.mk) && !LISE_GENEL_YOK.test(n.mk))) return { s: 'evet', m: 'Nitelik metni belirli bir bölüm istemiyor gibi görünüyor.' };
    if (!P.bolum) return { s: 'belirsiz', m: 'Bölüm ya da program adını girmedin; nitelik metnine kendin bak.' };
    var kelime = kat(P.bolum).replace(/[^a-z0-9' ]/g, ' ').split(' ').filter(function (x) { return x && STOP.indexOf(x) < 0; });
    if (!kelime.length) return { s: 'belirsiz', m: 'Bölüm adından aranacak bir sözcük çıkmadı; nitelik metnine kendin bak.' };
    var son = kelime[kelime.length - 1];
    kelime[kelime.length - 1] = son.length > 7 ? son.slice(0, Math.max(5, son.length - 3)) : son;
    var re = new RegExp('(^|[^a-z0-9])' + kelime.map(kacir).join(' '));
    if (re.test(n.mk)) return { s: 'evet', m: '“' + P.bolum + '” nitelik metninde geçiyor; yine de metindeki bütün şartları oku.' };
    return { s: 'yok', m: 'Kadro belirli bölümleri istiyor; “' + P.bolum + '” bu listede görünmüyor. Bölümün başka adla yazılmış olabilir; emin değilsen aşağıdaki metni oku.' };
  }
  function ozelDegerlendir(n, P) {
    var m = n.mk;
    if (/engelli\s+(olmak|adaylar|kontenjan|kadro|vatandas)/.test(m) && !HARIC.test(m)) {
      return P.ozel.engelli ? { t: 'oku', m: 'Engelli adaylara ayrılmış koşul var; profilinde işaretlemişsin. Koşulların tamamını kılavuzdan oku.' }
        : { t: 'kotu', m: 'Özel koşul engelli adaylara ayrılmış; profilinde engelli durumunu işaretlemedin.' };
    }
    if (/eski hukumlu\s+(olmak|adaylar|kontenjan|kadro)/.test(m) && !HARIC.test(m)) {
      return P.ozel.eskiHukumlu ? { t: 'oku', m: 'Eski hükümlü adaylara ayrılmış koşul var; profilinde işaretlemişsin. Koşulların tamamını kılavuzdan oku.' }
        : { t: 'kotu', m: 'Özel koşul eski hükümlü adaylara ayrılmış; profilinde bu durumu işaretlemedin.' };
    }
    if (/(surucu belgesi|ehliyet)/.test(m) && !HARIC.test(m) && P.ehliyetYok) return { t: 'kotu', m: 'Sürücü belgesi isteniyor; profilinde sürücü belgen olmadığını yazmışsın.' };
    return null;
  }
  function degerlendir(k, P, N) {
    var G = [], eksik = false, oku = false;
    function ekle(t, m) { G.push({ t: t, m: m }); if (t === 'kotu') eksik = true; else if (t === 'oku') oku = true; }
    var tur = k.puanTuru || PUAN_TUR[k.seviye], ad = SEVIYE_AD[k.seviye];
    /* öğrenim düzeyi */
    if (!P.seviye) ekle('oku', 'Öğrenim düzeyini girmedin. Kadro ' + ad + ' mezunları için.');
    else if (P.seviye === k.seviye) ekle('iyi', 'Öğrenim düzeyi tutuyor: kadro ' + ad + ' mezunları için, sen de ' + SEVIYE_AD[P.seviye] + ' mezunusun.');
    else if (SEVIYE_SIRA[P.seviye] < SEVIYE_SIRA[k.seviye]) ekle('kotu', 'Kadro ' + ad + ' mezunu istiyor; sen ' + SEVIYE_AD[P.seviye] + ' mezunusun.');
    else ekle('oku', 'Kadro ' + ad + ' mezunları için; sen ' + SEVIYE_AD[P.seviye] + ' mezunusun. Daha üst öğrenimlilerin başvurup başvuramayacağını kılavuzdan kontrol et.');
    /* puan türü */
    var puan = P.puanlar[tur];
    if (puan == null) {
      if (Object.keys(P.puanlar).length) ekle('kotu', 'Bu kadro ' + tur + ' puanıyla alınır; profilinde ' + tur + ' puanı yok.');
      else ekle('oku', 'Bu kadro ' + tur + ' puanıyla alınır. KPSS puanını girersen buna göre bakarız.');
    } else ekle('iyi', 'Puan türü tutuyor: kadro ' + tur + ' puanıyla alınır, profilinde ' + tur + ' ' + sayiTr(puan) + ' var.');
    /* görev yeri */
    if (P.iller.length) {
      if (P.illerK.indexOf(kat(k.il)) >= 0) ekle('iyi', 'Görev yeri ' + k.il + ', tercih ettiğin illerden.');
      else ekle('kotu', 'Görev yeri ' + k.il + '; tercih ettiğin iller: ' + liste(P.iller) + '.');
    }
    /* nitelik kodları */
    var kodlar = Array.isArray(k.nitelik) ? k.nitelik : [], ogr = [], ozel = [], bilinmeyen = [];
    kodlar.forEach(function (kod) { var n = N[kod]; if (!n) bilinmeyen.push(kod); else if (n.t === 'ozel') ozel.push(n); else ogr.push(n); });
    if (ogr.length) {
      var sonuc = ogr.map(function (n) { return bolumUyumu(n, P, k.seviye); });
      var tuttu = sonuc.filter(function (r) { return r.s === 'evet'; })[0];
      if (tuttu) ekle('iyi', 'Bölüm: ' + tuttu.m);
      else if (sonuc.every(function (r) { return r.s === 'yok'; })) ekle('kotu', 'Bölüm: ' + sonuc[0].m);
      else ekle('oku', 'Bölüm: ' + sonuc.filter(function (r) { return r.s !== 'yok'; })[0].m);
    }
    var ozelOku = [];
    ozel.forEach(function (n) {
      var r = ozelDegerlendir(n, P);
      if (r && r.t === 'kotu') ekle('kotu', r.m);
      else if (r) ekle('oku', r.m);
      else ozelOku.push(n.kod);
    });
    if (ozelOku.length) ekle('bilgi', 'Özel koşul var (kod ' + liste(ozelOku) + '); başvurmadan önce aşağıdaki metni oku.');
    if (bilinmeyen.length) ekle('oku', 'Nitelik kodu ' + liste(bilinmeyen) + ' bu listede açıklanmamış; kılavuzdan oku.');
    /* geçen dönem (bilgi; sonucu değiştirmez) */
    var g = k.gecenDonem;
    if (g && g.enKucuk != null && puan != null) {
      ekle('bilgi', puan < g.enKucuk
        ? 'Puanın (' + sayiTr(puan) + '), geçen dönemin en küçük puanının (' + sayiTr(g.enKucuk) + ') altında. Geçen dönem bu dönem için garanti değildir.'
        : 'Puanın (' + sayiTr(puan) + '), geçen dönemin en küçük puanının (' + sayiTr(g.enKucuk) + ') üstünde. Geçen dönem bu dönem için garanti değildir.');
    }
    var sinif = eksik ? 'eksik' : oku ? 'kararsiz' : 'aday';
    return { sinif: sinif, gerekce: G, ozet: ozetBul(sinif, G) };
  }
  function ozetBul(sinif, G) {
    var tur = sinif === 'eksik' ? 'kotu' : sinif === 'kararsiz' ? 'oku' : 'iyi', bul = G.filter(function (x) { return x.t === tur; });
    if (sinif === 'aday') return G.some(function (x) { return /^Özel koşul var/.test(x.m); })
      ? 'Öğrenim, puan türü ve bölüm tutuyor; başvurmadan önce özel koşulu oku.'
      : 'Öğrenim düzeyi ve puan türü tutuyor; nitelik metni bölümünle uyumlu görünüyor.';
    return bul.length ? bul[0].m : '';
  }

  /* Bütün kadrolar için satır önbelleği: katlanmış arama metni + sonuç. */
  function satirlar(P) {
    if (!veri) return [];
    if (!onbellek || onbellek.veri !== veri) {
      onbellek = { veri: veri, N: nitelikHazirla(veri), satir: veri.kadrolar.map(function (k) {
        return { k: k, ara: kat([k.kod, k.kurum, k.unvan, k.il, k.ilce, k.birim].filter(Boolean).join(' ')), ilK: kat(k.il), sonuc: null };
      }), imza: null };
    }
    var imza = JSON.stringify([P.seviye, P.puanlar, P.iller, P.bolum, P.ehliyetYok, P.ozel]);
    if (onbellek.imza !== imza) {
      onbellek.imza = imza;
      onbellek.satir.forEach(function (s) { s.sonuc = P.dolu ? degerlendir(s.k, P, onbellek.N) : null; });
    }
    return onbellek.satir;
  }

  /* ---------- görünüm durumu ---------- */
  var suz = { ara: '', seviye: '', iller: [], sonuc: '', kontenjan: 0, sirala: 'sonuc', adet: SAYFA, sekme: 'liste' };

  function sirala(L, tur) {
    var f;
    function sonucSira(s) { return s.sonuc ? SINIF_SIRA[s.sonuc.sinif] : 3; }
    function enKucuk(s) { var g = s.k.gecenDonem; return g && g.enKucuk != null ? g.enKucuk : -1; }
    if (tur === 'gecen') f = function (a, b) { return enKucuk(b) - enKucuk(a) || (b.k.kontenjan || 0) - (a.k.kontenjan || 0); };
    else if (tur === 'kontenjan') f = function (a, b) { return (b.k.kontenjan || 0) - (a.k.kontenjan || 0) || sonucSira(a) - sonucSira(b); };
    else if (tur === 'il') f = function (a, b) { return String(a.k.il || '').localeCompare(String(b.k.il || ''), 'tr') || sonucSira(a) - sonucSira(b); };
    else f = function (a, b) { return sonucSira(a) - sonucSira(b) || (b.k.kontenjan || 0) - (a.k.kontenjan || 0); };
    return L.slice().sort(f);   // sort kararlıdır: eşitlikte veri sırası korunur
  }
  function suzgec(S) {
    var jet = kat(suz.ara).split(' ').filter(Boolean), ill = suz.iller.map(kat);
    return S.filter(function (s) {
      if (suz.seviye && s.k.seviye !== suz.seviye) return false;
      if (ill.length && ill.indexOf(s.ilK) < 0) return false;
      if (suz.sonuc && (!s.sonuc || s.sonuc.sinif !== suz.sonuc)) return false;
      if (suz.kontenjan && (s.k.kontenjan || 0) < suz.kontenjan) return false;
      for (var i = 0; i < jet.length; i++) if (s.ara.indexOf(jet[i]) < 0) return false;
      return true;
    });
  }

  /* ---------- kart ---------- */
  function gerekceOge(g) { return el('li', { class: 'il-g il-g-' + g.t }, ui.simge(SIMGE[g.t], { boyut: 18 }), el('span', g.m)); }
  function nedenKur(s, N) {
    var K = Array.isArray(s.k.nitelik) ? s.k.nitelik : [];
    return el('div', { class: 'yigin' },
      s.sonuc ? el('ul', { class: 'il-gerekce' }, s.sonuc.gerekce.map(gerekceOge)) : el('p', 'Sonuç için önce öğrenim düzeyini ve KPSS puanını gir.'),
      K.length ? el('div', { class: 'ka-nit' },
        el('b', 'Nitelik kodları (kılavuzdaki açıklamaları)'),
        el('dl', K.map(function (kod) {
          var n = N[kod];
          return el('div', { class: 'ka-nit-sat' }, el('dt', kod + (n && n.s ? ' · ' + (SEVIYE_AD[n.s] || n.s) : '')), el('dd', n ? (n.m || 'Açıklama yok.') : 'Bu kod için açıklama gelmedi; kılavuza bak.'));
        }))) : el('p', { class: 'ikincil' }, 'Bu kadroda nitelik kodu yok.'),
      el('p', { class: 'ikincil' }, 'Bu bir ön eleme değil, yardımcı bir okumadır. Şartı tutup tutmadığın kılavuzdaki metinle belli olur.'));
  }
  function gecenYaz(g) {
    if (!g || g.enKucuk == null) return null;
    return 'Geçen dönem (' + donemKisa(g.donem) + ') en küçük puan ' + sayiTr(g.enKucuk) + (g.enBuyuk != null ? ' · en büyük ' + sayiTr(g.enBuyuk) : '') + ' — bu dönem için garanti değildir.';
  }
  function kadroKart(s, N, kancalar) {
    var k = s.k, r = s.sonuc, sn = r ? SINIF[r.sinif] : null, kuruldu = false;
    var rozetYer = el('div', { class: 'il-rozetler' });
    var taslakDugme = ui.dugme('', { sinif: 'kucuk' });
    function tazeleKart() {
      var T_ = taslakAl(), var_ = T_.indexOf(String(k.kod)) >= 0;
      ui.bosalt(rozetYer);
      if (sn) rozetYer.appendChild(ui.rozet(sn.ad, sn.rozet));
      if (var_) rozetYer.appendChild(ui.rozet('Taslakta', 'mavi'));
      taslakDugme.textContent = ''; taslakDugme.appendChild(ui.simge(var_ ? 'carpi' : 'arti', { boyut: 20 }));
      taslakDugme.appendChild(document.createTextNode(var_ ? 'Taslaktan çıkar' : 'Taslağa ekle'));
      taslakDugme.setAttribute('aria-label', (k.unvan || 'Kadro') + ' ' + k.kod + (var_ ? ' kodunu taslaktan çıkar' : ' kodunu taslağa ekle'));
    }
    taslakDugme.addEventListener('click', function () {
      var L = taslakAl(), i = L.indexOf(String(k.kod));
      if (i >= 0) L.splice(i, 1);
      else if (L.length >= MAX_TERCIH) { ui.bildir('Taslak en çok ' + MAX_TERCIH + ' tercihten oluşur.'); return; }
      else L.push(String(k.kod));
      taslakYaz(L).then(function () { kancalar.degisti(k.kod); });
    });
    kancalar.liste.push({ kod: String(k.kod), tazele: tazeleKart });
    tazeleKart();
    var meta = [k.il ? k.il + (k.ilce ? ' / ' + k.ilce : '') : null, k.kontenjan != null ? k.kontenjan + '\u00a0kişi' : null, k.istihdam || null, (k.puanTuru || PUAN_TUR[k.seviye]) + ' puanı', SEVIYE_AD[k.seviye]].filter(Boolean);
    var ic = el('div', { class: 'akordeon-ic' });
    var det = el('details', { class: 'akordeon il-ayrinti' }, el('summary', 'Neden?', ui.simge('okasagi', { boyut: 20 })), ic);
    det.addEventListener('toggle', function () { if (det.open && !kuruldu) { kuruldu = true; ic.appendChild(nedenKur(s, N)); } });
    var gecen = gecenYaz(k.gecenDonem);
    return el('article', { class: 'il-kart ka-kart' + (sn ? ' il-s-' + sn.renk : ''), 'aria-label': (k.kurum || '') + ', ' + (k.unvan || '') },
      el('div', { class: 'il-ust' }, rozetYer, el('span', { class: 'ka-kod rakam' }, 'Kod ' + k.kod)),
      el('h3', { class: 'il-kurum' }, k.unvan || 'Unvan belirtilmemiş'),
      el('p', { class: 'il-baslik' }, k.kurum || ''),
      el('p', { class: 'ikincil il-meta' }, ui.simge('bina', { boyut: 18 }), el('span', meta.join(' · '))),
      gecen ? el('p', { class: 'ikincil ka-gecen' }, gecen) : null,
      r && r.ozet ? el('p', { class: 'il-neden il-n-' + (r.sinif === 'aday' ? 'iyi' : r.sinif === 'eksik' ? 'kotu' : 'oku') }, ui.simge(SIMGE[r.sinif === 'aday' ? 'iyi' : r.sinif === 'eksik' ? 'kotu' : 'oku'], { boyut: 20 }), el('span', r.ozet)) : null,
      det,
      el('div', { class: 'dugmeler il-eylem' }, taslakDugme));
  }

  /* ---------- profil formu ---------- */
  function iller81() { return (CM.ilan && CM.ilan.ILLER) ? CM.ilan.ILLER : (veri ? veri.kadrolar.map(function (k) { return k.il; }).filter(function (x, i, L) { return x && L.indexOf(x) === i; }).sort(function (a, b) { return a.localeCompare(b, 'tr'); }) : []); }
  function profilFormu() {
    var P = profilAl(), secilen = P.iller.slice();
    var seviye = ui.secim({ secenekler: [['ortaogretim', 'Ortaöğretim (P94)'], ['onlisans', 'Ön lisans (P93)'], ['lisans', 'Lisans (P3)']], bosAd: 'Seç', secili: P.seviye || '', etiket: 'Öğrenim düzeyi' });
    function pAlan(t) { return ui.girdi({ tur: 'text', inputmode: 'decimal', autocomplete: 'off', deger: P.puanlar[t] != null ? String(P.puanlar[t]).replace('.', ',') : '', yer: 'ör. 82,5', 'aria-label': t + ' puanı' }); }
    var p94 = pAlan('P94'), p93 = pAlan('P93'), p3 = pAlan('P3');
    var bolum = ui.girdi({ tur: 'text', deger: P.bolum, en: 80, yer: 'ör. Bilgisayar Programcılığı', autocomplete: 'off', 'aria-label': 'Bölüm ya da program adı' });
    var hata = el('p', { class: 'form-hata', role: 'alert', hidden: true });
    var chipYer = el('div', { class: 'cipler ka-iller' });
    function cipCiz() {
      ui.bosalt(chipYer);
      if (!secilen.length) chipYer.appendChild(el('span', { class: 'ikincil' }, 'İl seçmezsen bütün iller sayılır.'));
      secilen.forEach(function (x) {
        chipYer.appendChild(el('button', { type: 'button', class: 'cip', 'aria-label': x + ' ilini çıkar', onclick: function () { secilen.splice(secilen.indexOf(x), 1); cipCiz(); } }, x, ui.simge('carpi', { boyut: 16 })));
      });
    }
    cipCiz();
    var ilSec = ui.secim({ secenekler: iller81().map(function (x) { return [x, x]; }), bosAd: 'İl ekle…', etiket: 'Tercih ettiğin il ekle', degisti: function (v) { if (v && secilen.indexOf(v) < 0) { secilen.push(v); secilen.sort(function (a, b) { return a.localeCompare(b, 'tr'); }); cipCiz(); } ilSec.value = ''; } });
    function oku(g) {
      var v = g.value.trim().replace(',', '.'); if (!v) return null;
      var n = +v; return isFinite(n) && n > 0 && n <= 100 ? n : NaN;
    }
    var icerik = el('div', { class: 'yigin' },
      el('p', 'Bilgilerin yalnız senin cihazlarında durur; İlanlar ekranıyla ortaktır, hiçbir paylaşıma girmez.'),
      ui.alan('Öğrenim düzeyi', seviye),
      el('div', { class: 'form-izgara' }, ui.alan('Ortaöğretim puanı (P94)', p94), ui.alan('Ön lisans puanı (P93)', p93), ui.alan('Lisans puanı (P3)', p3)),
      ui.alan('Bölüm ya da program (isteğe bağlı)', bolum, { ipucu: 'Yalnız kadronun nitelik metninde aranır; emin olunamazsa “Kararsız” denir.' }),
      ui.alan('Tercih ettiğin iller', el('div', { class: 'yigin sik' }, ilSec, chipYer)), hata);
    var p = ui.pencere({ baslik: 'Atama bilgilerim', icerik: icerik, eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
      var a = oku(p94), b = oku(p93), c = oku(p3);
      if ([a, b, c].some(function (x) { return x !== x; })) { hata.textContent = 'Puan 0 ile 100 arasında bir sayı olmalı (örn. 82,5).'; hata.hidden = false; return false; }
      return V.degistir('ilanProfil', function (o) {
        o.ogrenim = seviye.value || undefined; if (!o.ogrenim) delete o.ogrenim;
        o.bolum = bolum.value.trim();
        var pu = {}; Object.keys(o.puanlar || {}).forEach(function (t) { pu[t] = o.puanlar[t]; });
        [['P94', a], ['P93', b], ['P3', c]].forEach(function (x) { if (x[1] == null) delete pu[x[0]]; else pu[x[0]] = x[1]; });
        o.puanlar = pu; if (Object.keys(pu).length) delete o.puanYok;
        o.iller = secilen.slice();
      }, {}).then(function () { ui.bildir('Kaydedildi; kadrolar yeniden değerlendirildi.'); if (CM.ekran.aktif() === 'kadro') CM.ekran.yenile(); });
    } }] });
  }

  /* ---------- taslak ---------- */
  function taslakMetni(L, S) {
    var kod = {}; S.forEach(function (s) { kod[String(s.k.kod)] = s.k; });
    var satir = L.map(function (c, i) {
      var k = kod[c];
      return (i + 1) + '. ' + c + (k ? ' · ' + [k.unvan, k.kurum, k.il].filter(Boolean).join(' · ') : '');
    });
    return [(veri ? donemAd(veri.donem) + ' ' : '') + 'tercih taslağım', ''].concat(satir, ['', 'Tercihler yalnız ÖSYM AİS’te yapılır; kılavuzdaki koşulları kontrol et.']).join('\n');
  }
  function taslakCiz(kap, S, N, P, kancalar, sekme) {
    var L = taslakAl(), kod = {}; S.forEach(function (s) { kod[String(s.k.kod)] = s; });
    var kok = el('div', { class: 'yigin' });
    if (!L.length) {
      kok.appendChild(ui.kart(null, ui.davet({ simge: 'liste', metin: 'Taslağın boş. Listeden kadroları “Taslağa ekle” ile buraya al; en çok ' + MAX_TERCIH + ' tercih olur.', eylem: { ad: 'Listeye dön', simge: 'oksag', tikla: function () { suz.sekme = 'liste'; CM.ekran.yenile(); } } })));
      kap.appendChild(kok); return;
    }
    kok.appendChild(el('p', { class: 'ikincil', role: 'status' }, L.length + ' / ' + MAX_TERCIH + ' tercih. Sıra, ÖSYM AİS’te tercih sırandır; baştaki ilk tercihindir.'));
    var ol = el('ol', { class: 'ka-taslak' });
    L.forEach(function (c, i) {
      var s = kod[c], k = s && s.k;
      function yer(d) {
        var Y = taslakAl(), j = Y.indexOf(c), h = j + d; if (j < 0 || h < 0 || h >= Y.length) return;
        Y.splice(j, 1); Y.splice(h, 0, c); taslakYaz(Y).then(function () { CM.ekran.yenile(); });
      }
      ol.appendChild(el('li', { class: 'ka-t-sat' },
        el('div', { class: 'ka-t-ic' },
          el('b', (k ? k.unvan : 'Kod ' + c)), el('span', { class: 'ikincil' }, k ? [k.kurum, k.il].filter(Boolean).join(' · ') + ' · Kod ' + c : 'Bu kod şu anki listede yok; kılavuzdan kontrol et.'),
          s && s.sonuc ? ui.rozet(SINIF[s.sonuc.sinif].ad, SINIF[s.sonuc.sinif].rozet) : null),
        el('div', { class: 'ka-t-dugme' },
          ui.dugme('', { sinif: 'simgeli', tur: 'ikinci', simge: 'okasagi', etiket: (i + 1) + '. tercihi aşağı al', kapali: i === L.length - 1, tikla: function () { yer(1); } }),
          ui.dugme('', { sinif: 'simgeli ka-yukari', tur: 'ikinci', simge: 'okasagi', etiket: (i + 1) + '. tercihi yukarı al', kapali: i === 0, tikla: function () { yer(-1); } }),
          ui.dugme('', { sinif: 'simgeli', tur: 'sade', simge: 'carpi', etiket: (i + 1) + '. tercihi taslaktan çıkar', tikla: function () { var Y = taslakAl().filter(function (x) { return x !== c; }); taslakYaz(Y).then(function () { CM.ekran.yenile(); }); } }))));
    });
    kok.appendChild(ol);
    var metin = taslakMetni(L, S);
    kok.appendChild(el('div', { class: 'dugmeler' },
      ui.dugme('Kodları kopyala', { tur: 'ana', simge: 'liste', tikla: function () {
        ui.kopyala(L.join('\n')).then(function (ok) { ui.bildir(ok ? 'Kodlar kopyalandı.' : 'Kopyalanamadı; kodları elle seç.'); });
      } }),
      ui.dugme('Listeyi kopyala', { tur: 'ikinci', simge: 'liste', tikla: function () {
        ui.kopyala(metin).then(function (ok) { ui.bildir(ok ? 'Liste kopyalandı.' : 'Kopyalanamadı.'); });
      } }),
      navigator.share ? ui.dugme('Paylaş', { tur: 'ikinci', simge: 'paylas', tikla: function () { navigator.share({ text: metin }).catch(function () { }); } }) : null));
    kok.appendChild(el('p', { class: 'ikincil' }, 'Taslak yalnız bu cihazda (eşitleme açıksa eşitlenen cihazlarında) durur; tercihi sen ÖSYM AİS’te yaparsın.'));
    kap.appendChild(kok);
  }

  /* ---------- ekran ---------- */
  function bosDurum(kap) {
    var bekliyor = durum === 'bekliyor' || !!yukleme;
    var donem = bekleyen && bekleyen.bekleyenDonem ? donemAd(bekleyen.bekleyenDonem) : 'KPSS-2026/2';
    var baslik, metin, eylem = null;
    if (CM.ornekKip) {   // örnek masa sunucuya bağlanmaz: internet uyarısı yanıltır (21.12)
      baslik = 'Bu liste kendi masanda açılır';
      metin = 'Örnek masa sunucuya bağlanmaz. Kendi masanda ' + donem + ' kadrolarını öğrenim düzeyine, puanına ve illere göre süzersin.';
      eylem = { ad: 'Kendi masamı kur', tikla: function () { CM.ornekCik(); } };
    } else if (bekliyor) { baslik = 'Liste yükleniyor'; metin = 'Birazdan burada olacak.'; }
    else if (durum === 'yok') { baslik = 'Liste henüz yayımlanmadı'; metin = donem + ' tercih kılavuzu ÖSYM’de yayınlanınca liste burada kendiliğinden görünür.'; }
    else if (wifiBekliyor) { baslik = 'Liste Wi-Fi’da yüklenir'; metin = 'Veri tasarrufu açık. Wi-Fi’ya bağlanınca ya da aşağıdan isteyince yüklenir.'; eylem = { ad: 'Şimdi yükle', tikla: function () { ac(true); } }; }
    else { baslik = 'Liste açılamadı'; metin = 'İnternet bağlantını kontrol edip yeniden dene. Cihazında kayıtlı bir liste de yok.'; eylem = { ad: 'Yeniden dene', tikla: function () { ac(true); } }; }
    kap.appendChild(ui.kart(null, ui.bos({ simge: 'bina', baslik: baslik, metin: metin, eylem: eylem }),
      durum === 'yok' && bekleyen && bekleyen.bekleyenDonem ? el('p', { class: 'ikincil ka-bekleyen' }, 'Beklenen dönem: ' + donemAd(bekleyen.bekleyenDonem) + '.') : null));
    if (!CM.ornekKip) kap.appendChild(el('p', { class: 'ikincil' }, 'Bu arada profilini İlanlar ekranında doldurabilirsin; liste gelince kadrolar sana göre ayrılır.'));
    kap.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Kamu ilanlarına git', { tur: 'ikinci', simge: 'ilan', tikla: function () { CM.ekran.git('ilan'); } })));
  }
  function ac(zorla) {
    veri = null; onbellek = null; durum = 'bekliyor'; yukleme = null;
    var is = yukle(zorla);
    if (CM.ekran.aktif() === 'kadro') CM.ekran.yenile();
    is.then(function () {
      if (ekranAcik()) CM.ekran.yenile();
      if (zorla && CM.ekran.aktif() === 'kadro') ui.bildir(kayitliKopya || durum === 'hata' ? 'Liste güncellenemedi. İnternete bağlanınca yeniden dene.' : 'Liste güncellendi.');
    });
  }
  function gecmisDonem(tercih) {
    if (!tercih || !/^\d{4}-\d{2}-\d{2}$/.test(tercih.bit || '')) return false;
    return T.iso(new Date()) > tercih.bit;
  }
  function uyariKutusu(kap) {
    var tercih = veri.tercih || {}, kaynak = veri.kaynak, adres = httpsMi(kaynak) ? kaynak : (kaynak && httpsMi(kaynak.sayfa) ? kaynak.sayfa : null);
    kap.appendChild(ui.bilgi(el('div', { class: 'ka-uyari' },
      el('p', el('b', 'Tercihler yalnız ÖSYM AİS’te yapılır. '), 'Bu liste resmî kılavuzdan otomatik hazırlanır; tercih etmeden önce kılavuzdaki koşulları mutlaka kontrol et.'),
      gecmisDonem(tercih) ? el('p', el('b', 'Bu liste geçmiş dönemin (' + donemAd(veri.donem) + ') listesidir; tercih süresi bitti. '), 'Yeni dönem ÖSYM’de yayınlanınca liste burada kendiliğinden yenilenir.')
        : tercih.metin ? el('p', 'Tercih tarihleri: ' + tercih.metin) : null,
      adres ? el('p', disBag(adres, 'Resmî kılavuz sayfası')) : null), 'uyari'));
  }
  function taze(kap) {
    var d = new Date(veri.sonGuncelleme), iso = isNaN(d) ? null : T.iso(d);
    var saat = isNaN(d) ? '' : ' ' + ('0' + d.getHours()).slice(-2) + '.' + ('0' + d.getMinutes()).slice(-2);
    var bilgi = [donemAd(veri.donem), veri.ozet && veri.ozet.toplamKadro != null ? binTr(veri.ozet.toplamKadro) + ' kadro' : null, veri.ozet && veri.ozet.toplamKontenjan != null ? binTr(veri.ozet.toplamKontenjan) + ' kontenjan' : null].filter(Boolean).join(' · ');
    kap.appendChild(el('p', { class: 'ikincil ka-taze' }, el('b', bilgi), ' · Son güncelleme: ' + (iso ? T.trTarih(iso, { yil: true }) + saat : 'bilinmiyor') + (kayitliKopya ? ' (cihazdaki son kopya)' : '') + '.',
      kayitliKopya ? ' ' : null, kayitliKopya ? el('button', { type: 'button', class: 'dugme sade kucuk', onclick: function () { ac(true); } }, 'Şimdi güncelle') : null));
  }

  function listeEkrani(kap) {
    var P = profilAl(), S = satirlar(P), N = onbellek.N;
    var kancalar = { liste: [], degisti: null };
    uyariKutusu(kap); taze(kap);
    /* Sana göre özeti */
    var say = { aday: 0, kararsiz: 0, eksik: 0 };
    S.forEach(function (s) { if (s.sonuc) say[s.sonuc.sinif]++; });
    if (!P.dolu) {
      kap.appendChild(el('section', { class: 'kart vurgu il-giris' },
        ui.baslik('kisi', 'Kadroları sana göre ayıralım'),
        el('p', 'Düzeyini, puanını ve illerini bir kez gir; her kadro için uyup uymadığını yazarız.'),
        el('div', { class: 'dugmeler' }, ui.dugme('Bilgilerimi gir', { tur: 'ana', simge: 'kisi', tikla: profilFormu })),
        el('p', { class: 'gz-not' }, ui.simge('kilit', { boyut: 18 }), el('span', 'Bilgilerin yalnız senin cihazlarında durur.'))));
    } else {
      var kutucuk = function (n, ad, kod, renk) {
        return el('button', { type: 'button', class: 'il-sayi il-sayi-' + renk, 'aria-pressed': suz.sonuc === kod ? 'true' : 'false', 'aria-label': n + ' kadro: ' + ad + '. Listeyi buna göre süz.',
          onclick: function () { suz.sonuc = suz.sonuc === kod ? '' : kod; suz.sekme = 'liste'; suz.adet = SAYFA; CM.ekran.yenile(); } }, el('b', { class: 'rakam' }, binTr(n)), el('span', ad));
      };
      var ozet = [P.seviye ? SEVIYE_AD[P.seviye] : null, Object.keys(P.puanlar).map(function (t) { return t + ' ' + sayiTr(P.puanlar[t]); }).join(', ') || null, P.iller.length ? liste(P.iller) : null, P.bolum || null].filter(Boolean).join(' · ');
      kap.appendChild(el('section', { class: 'kart vurgu il-ozet' },
        el('div', { class: 'kart-ust' }, ui.baslik('hedef', 'Sana göre'), ui.dugme('Bilgilerimi düzelt', { sinif: 'kucuk', simge: 'kalem', tikla: profilFormu })),
        el('div', { class: 'il-sayilar' }, kutucuk(say.aday, 'aday', 'aday', 'iyi'), kutucuk(say.kararsiz, 'kararsız', 'kararsiz', 'oku'), kutucuk(say.eksik, 'eksik', 'eksik', 'kotu')),
        el('p', { class: 'ikincil' }, 'Bilgilerin: ' + (ozet || 'eksik')),
        ui.neden(null, el('div', { class: 'yigin sik' },
          el('p', el('b', 'Aday: '), 'öğrenim düzeyi, puan türü ve (girdiysen) il tutuyor; bölümün nitelik metninde geçiyor ve yorum isteyen özel koşul yok.'),
          el('p', el('b', 'Kararsız: '), 'nitelik metni yorum istiyor ya da bölüm eşleşmesi belli değil. Metni sen okuyup karar vermelisin.'),
          el('p', el('b', 'Eksik: '), 'öğrenim düzeyi, puan türü, il ya da özel koşul tutmuyor.'),
          el('p', 'Hiçbir sonuç “uygunsun” anlamına gelmez; son söz kılavuzdaki metindedir.')), { ad: 'Bu sonuçlar ne demek?' })));
    }

    /* sekmeler */
    var kapYer = el('div', { class: 'yigin ka-icerik' });
    function sekmeKur() {
      return ui.sekmeler({ etiket: 'Görünüm', secili: suz.sekme, sekmeler: [{ kod: 'liste', ad: 'Kadrolar' }, { kod: 'taslak', ad: 'Taslağım (' + taslakAl().length + ')' }], degisti: function (k) { suz.sekme = k; suz.adet = SAYFA; CM.ekran.yenile(); } });
    }
    var sekme = sekmeKur();
    kap.appendChild(sekme);
    kap.appendChild(kapYer);
    kancalar.degisti = function (kod) {
      kancalar.liste.forEach(function (x) { if (x.kod === String(kod)) x.tazele(); });
      var y = sekmeKur(); sekme.parentNode.replaceChild(y, sekme); sekme = y;
    };
    if (suz.sekme === 'taslak') { taslakCiz(kapYer, S, N, P, kancalar, sekme); return; }

    /* süzgeçler */
    var sayac = el('p', { class: 'ikincil', role: 'status', 'aria-live': 'polite' });
    var ara = ui.girdi({ tur: 'search', deger: suz.ara, yer: 'Kurum, unvan, il ya da kod ara', en: 60, 'aria-label': 'Kurum, unvan, il ya da kod ara' });
    var araZaman = null;
    ara.addEventListener('input', function () { clearTimeout(araZaman); araZaman = setTimeout(function () { suz.ara = ara.value; suz.adet = SAYFA; listeyiCiz(); }, 200); });
    var sevSec = ui.secim({ secenekler: [['ortaogretim', 'Ortaöğretim'], ['onlisans', 'Ön lisans'], ['lisans', 'Lisans']], bosAd: 'Bütün düzeyler', secili: suz.seviye, etiket: 'Öğrenim düzeyi', degisti: function (v) { suz.seviye = v; suz.adet = SAYFA; listeyiCiz(); } });
    var konSec = ui.secim({ secenekler: [['2', '2 ve üstü'], ['5', '5 ve üstü'], ['10', '10 ve üstü'], ['20', '20 ve üstü']], bosAd: 'Her kontenjan', secili: suz.kontenjan ? String(suz.kontenjan) : '', etiket: 'En az kontenjan', degisti: function (v) { suz.kontenjan = +v || 0; suz.adet = SAYFA; listeyiCiz(); } });
    var sirSec = ui.secim({ secenekler: [['sonuc', 'Sonuca göre'], ['gecen', 'Geçen dönem en küçük puan (yüksek önce)'], ['kontenjan', 'Kontenjan (çok önce)'], ['il', 'İl (A–Z)']], secili: suz.sirala, etiket: 'Sıralama', degisti: function (v) { suz.sirala = v; suz.adet = SAYFA; listeyiCiz(); } });
    var illerVeri = []; S.forEach(function (s) { if (s.k.il && illerVeri.indexOf(s.k.il) < 0) illerVeri.push(s.k.il); }); illerVeri.sort(function (a, b) { return a.localeCompare(b, 'tr'); });
    var ilChip = el('div', { class: 'cipler ka-iller' });
    var ilSec = ui.secim({ secenekler: illerVeri.map(function (x) { return [x, x]; }), bosAd: 'İl ekle…', etiket: 'Süzgece il ekle', degisti: function (v) { if (v && suz.iller.indexOf(v) < 0) { suz.iller.push(v); suz.adet = SAYFA; ilCiz(); listeyiCiz(); } ilSec.value = ''; } });
    function ilCiz() {
      ui.bosalt(ilChip);
      suz.iller.forEach(function (x) {
        ilChip.appendChild(el('button', { type: 'button', class: 'cip', 'aria-label': x + ' ilini süzgeçten çıkar', onclick: function () { suz.iller.splice(suz.iller.indexOf(x), 1); suz.adet = SAYFA; ilCiz(); listeyiCiz(); } }, x, ui.simge('carpi', { boyut: 16 })));
      });
      ilChip.hidden = !suz.iller.length;
    }
    ilCiz();
    var sonucCip = P.dolu ? ui.alan('Sonuç', ui.cipSecim({ etiket: 'Sonuç', secenekler: [{ deger: '', ad: 'Hepsi' }, { deger: 'aday', ad: 'Yalnız aday (' + say.aday + ')' }, { deger: 'kararsiz', ad: 'Kararsız (' + say.kararsiz + ')' }, { deger: 'eksik', ad: 'Eksik (' + say.eksik + ')' }], secili: suz.sonuc, degisti: function (v) { suz.sonuc = v || ''; suz.adet = SAYFA; listeyiCiz(); } })) : null;
    var acik = !!(suz.seviye || suz.iller.length || suz.kontenjan || suz.sirala !== 'sonuc');
    kapYer.appendChild(el('section', { class: 'kart il-suzgec', 'aria-label': 'Süzgeçler' },
      ui.alan('Ara', ara), sonucCip,
      ui.akordeon('Süzgeçler ve sıralama', el('div', { class: 'yigin' },
        el('div', { class: 'form-izgara' }, ui.alan('Öğrenim', sevSec), ui.alan('Kontenjan', konSec), ui.alan('Sıra', sirSec), ui.alan('İl', el('div', { class: 'yigin sik' }, ilSec, ilChip)))), { acik: acik }),
      sayac));
    var izgara = el('div', { class: 'il-izgara ka-izgara' });
    var bosEl = ui.kart(null, ui.davet({ simge: 'bina', metin: 'Bu süzgeçle kadro çıkmadı.', eylem: { ad: 'Süzgeçleri temizle', simge: 'tekrar', tikla: function () { suz.ara = ''; suz.seviye = ''; suz.iller = []; suz.sonuc = ''; suz.kontenjan = 0; suz.adet = SAYFA; CM.ekran.yenile(); } } }));
    bosEl.hidden = true;
    var dahaDugme = ui.dugme('', { tikla: function () { suz.adet += SAYFA; ekleSayfa(); } }), dahaEl = el('div', { class: 'dugmeler il-daha', hidden: true }, dahaDugme);
    kapYer.appendChild(el('div', { class: 'il-liste-kap' }, bosEl, izgara, dahaEl));
    var L = [], gosterilen = 0;
    function dahaGuncelle() {
      if (L.length > gosterilen) { dahaDugme.textContent = 'Daha fazla göster (' + binTr(L.length - gosterilen) + ' kadro daha)'; dahaEl.hidden = false; } else dahaEl.hidden = true;
    }
    function ekleSayfa() {
      var hedef = Math.min(L.length, suz.adet), f = document.createDocumentFragment();
      for (; gosterilen < hedef; gosterilen++) f.appendChild(kadroKart(L[gosterilen], N, kancalar));
      izgara.appendChild(f); dahaGuncelle();
    }
    function listeyiCiz() {
      L = sirala(suzgec(S), suz.sirala);
      kancalar.liste.length = 0; ui.bosalt(izgara); gosterilen = 0;
      sayac.textContent = binTr(L.length) + ' kadro gösteriliyor' + (L.length !== S.length ? ' (' + binTr(S.length) + ' kadrodan)' : '') + '.';
      bosEl.hidden = L.length > 0; izgara.hidden = !L.length;
      ekleSayfa();
    }
    listeyiCiz();
    return function () { clearTimeout(araZaman); };
  }

  function ciz(kap) {
    kap.classList.add('il-ekran', 'ka-ekran');
    var program = (V.al('profil', null) || {}).program || '';
    if (program && program.indexOf('kpss') !== 0) kap.appendChild(el('p', { class: 'ikincil' }, 'Bu bölüm KPSS’ye hazırlananlar içindir.'));
    if (!veri) {
      if (durum === 'bekliyor' && !yukleme && Date.now() - sonDeneme > 20000) {
        sonDeneme = Date.now();
        yukle().then(function () { if (CM.ekran.aktif() === 'kadro') CM.ekran.yenile(); });
      } else if (durum !== 'bekliyor' && !yukleme && Date.now() - sonDeneme > 20000) {
        sonDeneme = Date.now();
        yukle().then(function () { if (veri && CM.ekran.aktif() === 'kadro') CM.ekran.yenile(); });   // sessiz yeniden deneme: gelmişse ekran dolar
      }
      bosDurum(kap);
      return function () { kap.classList.remove('il-ekran', 'ka-ekran'); };
    }
    var temizle = listeEkrani(kap);
    return function () { kap.classList.remove('il-ekran', 'ka-ekran'); if (temizle) temizle(); };
  }

  /* Başka modüller için (bildirim zili): bellekteki liste özeti; ağa gitmez. */
  function ozet() {
    if (!veri) return null;
    var P = profilAl(), S = satirlar(P), say = { aday: 0, kararsiz: 0, eksik: 0 };
    S.forEach(function (s) { if (s.sonuc) say[s.sonuc.sinif]++; });
    return { donem: veri.donem, gecmis: gecmisDonem(veri.tercih), sonGuncelleme: veri.sonGuncelleme, toplam: S.length, aday: say.aday, kararsiz: say.kararsiz, eksik: say.eksik, dolu: P.dolu };
  }

  var kayit = { kod: 'kadro', ad: 'Merkezî atama', kisaAd: 'Atama', simge: 'bina', sira: 131, grup: 'daha', ciz: ciz, gizli: false };
  CM.ekran.kaydet(kayit);
  CM.olay.dinle('ekran', function () {
    var gizle = ((V.al('profil', null) || {}).program || '') === 'lgs';
    if (kayit.gizli !== gizle) { kayit.gizli = gizle; CM.ekran.kaydet(kayit); }
  });

  CM.kadro = { yukle: yukle, tazele: tazele, ozet: ozet, veri: function () { return veri; }, durum: function () { return durum; }, degerlendir: degerlendir, bolumUyumu: bolumUyumu, kat: kat,
    profil: profilAl, taslak: taslakAl, nitelikHazirla: nitelikHazirla, donemAd: donemAd };
})();
