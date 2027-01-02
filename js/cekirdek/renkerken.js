/* Masadayım · renk seçeneği, sayfa boyanmadan uygulanır (18.12).
   <head> içinde, stil dosyalarından hemen sonra ve "defer" olmadan yüklenir: yanlış renk parlamasın diye.
   Yalnız bu cihazdaki hızlı ayarı (cm2_hizli ya da açık profilin cm2_hizli_<id> kaydı) okur; ağa bağlanmaz, hiçbir şey yazmaz.
   Seçenekler: lavanta (masanın kendi rengi, varsayılan) · gok · adacayi · klasik (eski renkler; css/renk.css'te kuralı yoktur).
   Kayıtta "renk" yoksa lavanta (19.12: masanın kendi rengi; eskiden dolu kayıt klasik sayılırdı).
   Rengini kendi seçmemiş eski kullanıcı bir kez lavantaya geçer (gecis; kabuk.js çağırır, adnotu.js bir kez duyurur). Bilerek seçilen renge dokunulmaz.
   Diğer dosyalar CM.renk üzerinden aynı tabloyu kullanır (veri.js, ayarlar, ilk kurulum). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var kok = document.documentElement;
  /* zemin: tarayıcı çubuğunun rengi (theme-color) [açık, koyu] */
  var LISTE = [
    { kod: 'lavanta', ad: 'Lavanta', alt: 'Masanın rengi; sıcak ışık', zemin: ['#FAF8F4', '#181824'], simge: null },
    { kod: 'gok', ad: 'Gök ve şeftali', alt: 'Açık mavi, sıcak dokunuş', zemin: ['#F3F8FB', '#13202A'], simge: ['#5A9BD2', '#2D6598'] },
    { kod: 'adacayi', ad: 'Adaçayı ve bal', alt: 'Yumuşak yeşil', zemin: ['#F4F7F1', '#171E19'], simge: ['#6FA37E', '#3A6B4D'] },
    { kod: 'klasik', ad: 'Klasik', alt: 'Lacivert ve yeşil', zemin: ['#F7F5F0', '#141B24'], simge: ['#3F6592', '#1B2E48'] }
  ];
  var VARSAYILAN = 'lavanta', ESKI = 'klasik';
  function bul(k) { for (var i = 0; i < LISTE.length; i++) if (LISTE[i].kod === k) return LISTE[i]; return null; }
  function gecerli(k) { return typeof k === 'string' && !!bul(k); }
  /* o: hızlı ayar nesnesi. Kayıtlı geçerli renk varsa o; yoksa masanın kendi rengi. */
  /* Hızlı kayıttaki "klasik" eskiden kendiliğinden damgalanıyordu; profil açılmadan görünen sayfalar (tanıtım, şifre kapısı, veli, öğretmen) bu yüzden eski renkte
     kalıyordu. Klasik yalnız profil açılıp onaylandıysa (renkTamam = 1; veri.js yazar) geçerlidir, yoksa masanın kendi rengi. */
  function karar(o) { return o && gecerli(o.renk) && (o.renk !== ESKI || o.renkTamam === 1) ? o.renk : VARSAYILAN; }
  /* Tek seferlik geçiş (19.12). a: profilin 'ayarlar' kaydı (yerinde değişir). Rengi kendisi seçmemiş, "klasik"te bırakılmış profil (renkEski = 1)
     masanın kendi rengine geçer ve bir kez duyurulur (renkYeni = 1). Bilerek seçilmiş renk (klasik dahil) olduğu gibi kalır. → renk değişti mi */
  function gecis(a) {
    if (!a || a.renkGecis === 1) return false;
    a.renkGecis = 1;
    if (a.renkEski !== 1 || a.renk !== ESKI) return false;
    a.renk = VARSAYILAN; delete a.renkEski; a.renkYeni = 1; a.renkSistem = 1;   // sistemin verdiği renk: eşitlemeye kişinin seçimi gibi yazılmaz
    return true;
  }
  function nesne(metin) { try { var o = JSON.parse(metin || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  /* Hangi profilin hızlı ayarı: veri.js'teki açılış seçimiyle aynı kural (veli/ ve ogretmen/ hep ilk profil). */
  function anahtar() {
    try {
      if (/\/(veli|ogretmen)\//.test(window.location.pathname || '')) return 'cm2_hizli';
      var k = nesne(window.localStorage.getItem('cm2_profiller')), L = Array.isArray(k.liste) ? k.liste : [];
      if (!L.length) return 'cm2_hizli';
      var sec = null, acik = null, id = null, i, p;
      try { sec = window.sessionStorage.getItem('cm2_aktif_profil'); acik = window.sessionStorage.getItem('cm2_acik_profil'); } catch (e) { /* yok say */ }
      for (i = 0; i < L.length; i++) { p = L[i]; if (p && p.id === sec && (!p.kilit || acik === p.id)) id = p.id; }
      if (!id && L.length === 1 && L[0] && !L[0].kilit) id = L[0].id;
      return id && id !== 'p1' && /^p[a-z0-9]{1,12}$/.test(id) ? 'cm2_hizli_' + id : 'cm2_hizli';
    } catch (e) { return 'cm2_hizli'; }
  }
  function hizli() { try { return nesne(window.localStorage.getItem(anahtar())); } catch (e) { return {}; } }
  function koyuMu(tema) {
    if (tema === 'koyu' || tema === 'kontrast') return true;
    if (tema === 'acik') return false;
    try { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch (e) { return false; }
  }
  /* theme-color: yüksek kontrastta siyah; yoksa seçilen rengin zemini (açık / koyu). */
  function temaRengi(renk, tema) {
    if (tema === 'kontrast') return '#000000';
    var r = bul(renk) || bul(VARSAYILAN);
    return r.zemin[koyuMu(tema) ? 1 : 0];
  }
  /* Sekme ve uygulama penceresi simgesi (20.12): masadayim-m1.svg'nin aynı çizimi, seçilen rengin iki tonuyla bellekte boyanır (data: URL).
     Lavanta (varsayılan) ve yüksek kontrast bugünkü mor dosyada kalır. Ana ekran simgesi (manifest) değişmez. Hata olursa simge olduğu gibi kalır. */
  var SIMGE_ILK = null, SIMGE_SON = null;
  function simge(renk, tema) {
    try {
      var d = document, a = d.querySelector ? d.querySelector('link[rel="icon"][type="image/svg+xml"]') : null;
      if (!a) return;
      if (SIMGE_ILK === null) SIMGE_ILK = a.getAttribute('href') || '';
      var r = bul(renk), t = r && r.simge && tema !== 'kontrast' ? r.simge : null;
      var h = t ? 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><defs><linearGradient id="mz" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="' + t[0] + '"/><stop offset="1" stop-color="' + t[1] + '"/></linearGradient></defs><rect width="512" height="512" rx="128" fill="url(#mz)"/><circle cx="256" cy="167" r="46" fill="#FFC9A6"/><path d="M130 365V203l126 100 126-100v162" fill="none" stroke="#FFFAF4" stroke-width="52" stroke-linecap="round" stroke-linejoin="round"/></svg>') : SIMGE_ILK;
      if (!h || h === SIMGE_SON || (SIMGE_SON === null && h === SIMGE_ILK)) { SIMGE_SON = h; return; }
      SIMGE_SON = h;
      var n = a.cloneNode(false);   // yeni öğe: bazı tarayıcılar yalnız href değişince simgeyi yenilemez
      n.setAttribute('href', h);
      a.parentNode.replaceChild(n, a);
    } catch (e) { /* simge bugünkü kalır */ }
  }
  /* SİTE her zaman Masadayım'ın kendi renginde kalır (22.12): içeride seçilen renk yalnız masayı, veli ve öğretmen ekranını ve oradaki logoyu boyar.
     siteSayfa: kendisi site olan sayfa (kılavuz, gizlilik, yazılar…) · siteUst: tanıtım ekranı açık (karsilama.js açar ve kapatır). */
  var siteSayfa = /\/(nasil|gizlilik|kullanim|yenilikler|yazilar|okul|[a-z]+-calisma-programi)\//.test(window.location.pathname || ''), siteUst = tanitimGelir(), sonRenk = null, sonTema = null;
  /* Masanın adresinde birazdan tanıtım açılacaksa ilk boyama da sitenin renginde olur (kabuk.js ile aynı kural; açılmazsa kabuk.js geri alır). */
  function tanitimGelir() {
    try {
      if (siteSayfa || /^#bagla/.test(window.location.hash || '')) return false;
      var rs = /\/(veli|ogretmen)\//.exec(window.location.pathname || '');
      if (rs) return !hizli()[rs[1] === 'veli' ? 'karsilamaVeli' : 'karsilamaOgretmen'] && !/^#(p=|\/ornek)/.test(window.location.hash || '') && window.sessionStorage.getItem('cm-tanitim-goruldu') !== rs[1];   // karsilama.js sayfaBaslat ile aynı koşul
      if (/[?&](tanitim|karsilama)\b/.test(window.location.search || '')) return true;
      if ((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true) return false;
      return window.sessionStorage.getItem('cm-tanitim-oturum') !== '1';
    } catch (e) { return false; }
  }
  function uygula(renk, tema) {
    renk = gecerli(renk) ? renk : VARSAYILAN; sonRenk = renk; sonTema = tema;
    var gor = siteSayfa || siteUst ? VARSAYILAN : renk;
    if (kok.getAttribute('data-renk') !== gor) kok.setAttribute('data-renk', gor);
    var m = document.querySelector ? document.querySelector('meta[name="theme-color"]') : null;
    if (m) m.setAttribute('content', temaRengi(gor, tema));
    simge(gor, tema);
    return renk;
  }
  /* Tanıtım açıldı (true) / kapandı (false): son renk ve tema yeniden uygulanır. */
  function site(acik) { siteUst = !!acik; if (sonRenk) uygula(sonRenk, sonTema); }
  CM.renk = { LISTE: LISTE, VARSAYILAN: VARSAYILAN, ESKI: ESKI, bul: bul, gecerli: gecerli, karar: karar, gecis: gecis, temaRengi: temaRengi, uygula: uygula, site: site };
  /* Veli ve öğretmen sayfasının kendi görünümü (1.1): kayıt açılana kadar masanınki parlamasın diye son hâli bu cihazda küçük bir satırda durur
     (cm2_rol_gor_<rol>: {t: tema, r: renk, y: yazı}; veri.js V.rolGorunum yazar). Asıl kayıt rolün kendi kaydındadır; bu satır silinse de bir şey kaybolmaz. */
  var rolAd = (/\/(veli|ogretmen)\//.exec(window.location.pathname || '') || [])[1] || null, rg = {};
  if (rolAd) { try { rg = nesne(window.localStorage.getItem('cm2_rol_gor_' + rolAd)); } catch (e) { rg = {}; } }
  CM.renk.rol = { ad: rolAd, t: /^(acik|koyu|oto)$/.test(rg.t) ? rg.t : null, r: gecerli(rg.r) ? rg.r : null, y: /^(buyuk|normal)$/.test(rg.y) ? rg.y : null };
  var o = hizli(), t = CM.renk.rol.t || o.tema;
  if (t === 'acik' || t === 'koyu' || t === 'kontrast') kok.setAttribute('data-tema', t);
  if (CM.renk.rol.y === 'buyuk') kok.setAttribute('data-yazi', 'buyuk');
  uygula(CM.renk.rol.r || karar(o), t);
})();
