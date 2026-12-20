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
    { kod: 'lavanta', ad: 'Lavanta', alt: 'Masanın rengi; sıcak ışık', zemin: ['#FAF8F4', '#181824'] },
    { kod: 'gok', ad: 'Gök ve şeftali', alt: 'Açık mavi, sıcak dokunuş', zemin: ['#F3F8FB', '#13202A'] },
    { kod: 'adacayi', ad: 'Adaçayı ve bal', alt: 'Yumuşak yeşil', zemin: ['#F4F7F1', '#171E19'] },
    { kod: 'klasik', ad: 'Klasik', alt: 'Lacivert ve yeşil', zemin: ['#F7F5F0', '#141B24'] }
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
  function uygula(renk, tema) {
    renk = gecerli(renk) ? renk : VARSAYILAN;
    if (kok.getAttribute('data-renk') !== renk) kok.setAttribute('data-renk', renk);
    var m = document.querySelector ? document.querySelector('meta[name="theme-color"]') : null;
    if (m) m.setAttribute('content', temaRengi(renk, tema));
    return renk;
  }
  CM.renk = { LISTE: LISTE, VARSAYILAN: VARSAYILAN, ESKI: ESKI, bul: bul, gecerli: gecerli, karar: karar, gecis: gecis, temaRengi: temaRengi, uygula: uygula };
  var o = hizli(), t = o.tema;
  if (t === 'acik' || t === 'koyu' || t === 'kontrast') kok.setAttribute('data-tema', t);
  uygula(karar(o), t);
})();
