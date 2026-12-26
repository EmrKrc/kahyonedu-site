/* Kahyon Çalışma Masası · ağ durumu göstergesi (Gizlilik sayfası ve Ayarlar).
   İki parça:
   1) Kodda gerçekten bulunan ağ isteklerinin listesi (aşağıdaki ISTEKLER; yeni fetch eklenince bu listeye de eklenir).
   2) Bu sayfa açıldığından beri yapılan istekler: PerformanceObserver (resource) ile tarayıcının kendi kaydı sayılır; hangi adrese gittiği gösterilir.
      Bu kayıt yalnız bu sayfanın yüklemelerini görür (Gizlilik sayfası açıkken masadakiler sayılmaz); service worker'ın arka planda yaptığı sürüm denetimi bu sayıda görünmeyebilir.
   Bu dosya CM.ui'ye bağlı değildir (Gizlilik sayfasında da çalışır); yalnız metin düğümü yazar. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};

  var ISTEKLER = [
    { ad: 'Sınav, konu ve takvim bilgisi', dosya: 'veri/sinavlar.json, veri/konular.json', ne: 'Masa açılırken okunur; sınav tarihleri ve konu listeleri buradadır.' },
    { ad: 'ÖABT çalışma alt konuları (yalnız AGS ÖABT dersi açarsan)', dosya: 'veri/oabt-alt.json', ne: 'AGS’de ÖABT alanı seçince ya da bir ÖABT dersinin konularını açınca bir kez okunur ve cihazda saklanır; internetsizken de açılır. Senden bir şey gitmez.' },
    { ad: 'Takıldım basamakları', dosya: 'veri/takildim.json', ne: 'Yanlış defterinde ya da test ekranında “Takıldım” düğmesine ilk bastığında bir kez okunur; yazdığın cümle hiçbir yere gitmez ve kaydedilmez.' },
    { ad: 'Günün sözü', dosya: 'veri/sozler.json', ne: 'Söz listesi okunur. Ekibin elle yazdığı günler varsa sunucumuzdan yılın takvimi iner; yaş grubun ya da veli veya öğretmen olduğun cihazında seçilir, gitmez.' },
    { ad: 'Alıştırma soruları ve ipuçları', dosya: 'veri/sorular.json, veri/ipuclari.json', ne: 'Sorular Bugün ya da soru ekranı açılınca, ipuçları soru ekranı açılınca okunur.' },
    { ad: 'Kamu ilanları', dosya: 'api.kahyonmasa.com.tr, veri/ilanlar.json', ne: 'İlan ekranı açılınca, KPSS’ye hazırlanıyorsan masa açıkken de arada bir (veri tasarrufu ayarına göre) güncel liste masanın sunucusundan okunur; ulaşılamazsa sitedeki dosya ve cihazdaki son kopya kullanılır. Senden bir şey gitmez.' },
    { ad: 'Merkezi atama listesi', dosya: 'api.kahyonmasa.com.tr', ne: 'Merkezi atama ekranı açılınca, KPSS’ye hazırlanıyorsan masa açıkken de arada bir (veri tasarrufu ayarına göre) kadro listesi masanın sunucusundan okunur; senden bir şey gitmez. Son liste cihazında kalır.' },
    { ad: 'Soru panosu (yalnız ekranı açarsan)', dosya: 'api.kahyonmasa.com.tr', ne: 'Pano ekranı açılınca sorular masanın sunucusundan okunur. Yazarsan yazdığın başlık ve metin, seçtiğin konu, “18 yaşından büyüğüm” onayın ve bu cihazda üretilen rastgele bir kod gider; adın, profilin ve kayıtların gitmez. Şikâyet edersen ya da birini engellersen yalnız gönderinin kodu ve bu rastgele kod gider; engelin varsa pano açılınca gizlenecek yazıları sormak için, “Engellerimi kaldır” ya da “Tüm verimi sil” dersen sunucudaki engellerin silinsin diye aynı kod yeniden gider. Gönderiler başkalarına “Bir öğrenci” adıyla görünür.' },
    { ad: 'Telefona bildirim (yalnız açarsan)', dosya: 'api.kahyonmasa.com.tr', ne: 'Açarsan tarayıcının bildirim adresi, cihaz türü (Android, iPhone, diğer), bildirim kipi (anlık ya da günlük) ve sessiz saatlerin gider; öğrenim, puan, il, ad gitmez. Açıkken günde bir kez çalışıp çalışmadığına bakılır; adres değiştiyse yenisi gider. Kapatınca adres silinir.' },
    { ad: 'Yeni sürüm denetimi', dosya: 'js/cekirdek/surum.js', ne: 'Masa açılırken ve açık kaldığı sürede ara sıra yeni sürüm olup olmadığına bakar; yalnız bu dosya okunur. Şifreni 7 gün bekleyerek yenilersen günün tarihi de bu dosyanın yanıtından okunur; senden bir şey gitmez.' },
    { ad: 'Sessiz kütüphane sayacı', dosya: 'api.kahyonmasa.com.tr', ne: 'Yalnız odak sayacı çalışırken ve ayar açıksa, dakikada bir “bir masa açık” bilgisi gider; ad, cihaz, konum gitmez. 18 yaşından küçükte ve yaşını belirtmeyende kapalı başlar.' },
    { ad: 'Günlük isimsiz sayım', dosya: 'api.kahyonmasa.com.tr', ne: 'Günde bir kez “bugün açıldı” ve masayı kurma, ilk kayıt, geri dönme adımları gider; kim olduğun gitmez. Yanında yalnız ilk açılış olup olmadığı, masanın kurulduğu gün, masanın sürüm numarası ve seni buraya getiren bağlantının türü (Instagram, reklam, Google, okul) gider; telefon uygulamasında bunun yerine yalnız “iPhone” ya da “Android” yazar. IP adresini kaydetmeyiz; sunucu yalnız günlük toplamı tutar. Ayarlar’dan kapatılabilir.' },
    { ad: 'Hata bildirimi (yalnız masa hata verirse)', dosya: 'api.kahyonmasa.com.tr', ne: 'Yalnız hatanın adı, hangi ekranda ve hangi dosyanın kaçıncı satırında olduğu ve masanın sürümü gider; yazdıkların, kayıtların ve adın gitmez. “Günlük isimsiz sayım”ı kapatırsan bu da gitmez.' },
    { ad: 'Duyurular', dosya: 'api.kahyonmasa.com.tr', ne: 'Masa açılınca ekibin kısa duyurusu (bakım, yenilik) okunur; senden bir şey gitmez.' },
    { ad: 'Bakım denetimi', dosya: 'api.kahyonmasa.com.tr, bakim.json', ne: 'Bir sayfa açılınca bakım olup olmadığı sunucuya ve sitedeki dosyaya sorulur. Bakım sürerken dakikada bir yeniden bakılır. Senden bir şey gitmez.' },
    { ad: 'Tanıtım yazısı ve sayılar', dosya: 'api.kahyonmasa.com.tr', ne: 'Sayfa açılınca tanıtım yazısı; tanıtım ekranında ayrıca varsa görseller ve yuvarlanmış toplam sayılar okunur. Senden bir şey gitmez.' },
    { ad: 'Kılavuz ve yardım bilgisi', dosya: 'veri/kilavuz.json, veri/yardim.json', ne: 'Kılavuzu ya da yardım bölümlerini açınca sitedeki dosyadan okunur. Senden bir şey gitmez.' },
    { ad: 'Bize yaz (yalnız gönderirsen)', dosya: 'api.kahyonmasa.com.tr', ne: 'Yazdığın mesaj “Gönder”e basınca gider; IP adresini kaydetmeyiz; mesaj en çok 210 gün sonra silinir.' },
    { ad: 'Cihazlar arası eşitleme (yalnız açarsan)', dosya: 'api.kahyonmasa.com.tr', ne: 'Kayıtların cihazında kilitlenip api.kahyonmasa.com.tr’ye gider; anahtar sende kalır, biz okuyamayız. Bağlıyken masa ekranda açık olduğu sürece “yeni kayıt var mı” diye kısa aralıklarla (en sık 5 saniyede bir) sorar; bu soruda kaydın gitmez. Açmazsan hiçbir şey gitmez; Ayarlar’dan kapatınca sunucudaki kayıt içeriği silinir.' },
    { ad: 'Çevrimdışı kopya', dosya: 'masanın kendi dosyaları', ne: 'Masanın dosyaları internetsiz açılsın diye cihaza kaydedilir.' }
  ];
  var DIS = 'Masa, kendi sitesi dışındaki bir adrese yalnız sen istersen bağlanır: “Burada oynat” dediğin videoda YouTube’un çerezsiz oynatıcısı (youtube-nocookie.com) yüklenir, kaldığın yer yalnız cihazında (eşitleme açıksa kilitli olarak diğer cihazlarında) tutulur; dış bağlantıları sen tıklayınca kurumun sitesi yeni sekmede açılır.';

  function metin(tag, s, sinif, id) { var e = document.createElement(tag); e.textContent = s; if (sinif) e.className = sinif; if (id) e.id = id; return e; }

  var sayim = { toplam: 0, sunucular: {}, destek: false };
  var dinleyenler = [], gozlemci = null;

  function kaydet(g) {
    var ad = '';
    try { ad = new URL(g.name, window.location.href).host; } catch (e) { return; }
    if (!ad) return;
    sayim.toplam++; sayim.sunucular[ad] = (sayim.sunucular[ad] || 0) + 1;
  }
  function baslat() {
    if (gozlemci || typeof PerformanceObserver !== 'function') { return; }
    try {
      if (!(PerformanceObserver.supportedEntryTypes || []).some(function (t) { return t === 'resource'; })) return;
      gozlemci = new PerformanceObserver(function (liste) {
        liste.getEntries().forEach(kaydet);
        dinleyenler.forEach(function (f) { try { f(); } catch (e) { /* yok say */ } });
      });
      gozlemci.observe({ type: 'resource', buffered: true });
      sayim.destek = true;
    } catch (e) { gozlemci = null; }
  }
  baslat();

  function benimHost() { return window.location.host; }
  var SAYAC = 'api.kahyonmasa.com.tr';   // masanın kendi sunucusu; “başka adres” sayılmaz
  function digerleri() { var b = benimHost(); return Object.keys(sayim.sunucular).filter(function (h) { return h !== b && h !== SAYAC; }); }

  function canliMetin() {
    if (!sayim.destek) return { tur: 'bilinmiyor', metin: 'Bu tarayıcı istek kaydını göstermiyor; aşağıdaki liste kodda bulunan isteklerin tamamıdır.' };
    var d = digerleri(), b = benimHost();
    var s = sayim.sunucular[SAYAC] || 0;
    if (!d.length && s) return { tur: 'temiz', metin: 'Bu sayfa açıldığından beri ' + sayim.toplam + ' istek yapıldı; ' + (sayim.toplam - s) + ' tanesi ' + b + ' adresine, ' + s + ' tanesi masanın kendi sunucusuna (' + SAYAC + ') gitti.' };
    if (!d.length) return { tur: 'temiz', metin: 'Bu sayfa açıldığından beri ' + sayim.toplam + ' istek yapıldı; hepsi ' + b + ' adresine gitti.' };
    return { tur: 'baska', metin: 'Bu sayfa açıldığından beri ' + sayim.toplam + ' istek yapıldı. ' + (sayim.toplam - (sayim.sunucular[b] || 0) - s) + ' tanesi başka bir adrese gitti: ' + d.join(', ') + '. (Genellikle “Burada oynat” dediğin bir video.)' };
  }

  /* ciz(kap) — kap içine göstergeyi yazar. Ayarlar ve Gizlilik sayfası aynı işlevi kullanır. */
  function esitleAcik() {
    try {
      var i;
      for (i = 0; i < window.localStorage.length; i++) { var k = String(window.localStorage.key(i)); if (k.indexOf('cm2_esitle_acik_') === 0 && window.localStorage.getItem(k) === '1') return true; }
    } catch (e) { /* yok say */ }
    return false;
  }
  function ciz(kap) {
    var baslik = metin('p', esitleAcik() ? 'Masa kayıtlarını yalnız kilitli olarak eşitleme için gönderiyor.' : 'Çalışma kayıtların bu cihazda duruyor; masa onları hiçbir yere göndermiyor.', 'ag-baslik');
    baslik.style.cssText = 'font-weight:700;margin:0 0 6px';
    var canli = metin('p', '', 'ag-canli');
    canli.setAttribute('role', 'status'); canli.setAttribute('aria-live', 'polite');
    function guncelle() { canli.textContent = canliMetin().metin; }
    guncelle();
    dinleyenler.push(guncelle);
    var liste = document.createElement('ul');
    ISTEKLER.forEach(function (x) {
      var li = document.createElement('li');
      var b = document.createElement('b'); b.textContent = x.ad + ': '; li.appendChild(b);
      li.appendChild(document.createTextNode(x.ne + ' (' + x.dosya + ')'));
      liste.appendChild(li);
    });
    /* Görünür yalnız iki satır (başlık + canlı sayım cümlesi); istek listesi "Ayrıntıları göster" içindedir. */
    var ayrinti = document.createElement('details'); ayrinti.className = 'ag-ayrinti';
    var ozet = metin('summary', 'Ayrıntıları göster'); ozet.style.cssText = 'cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:600';
    ayrinti.appendChild(ozet);
    ayrinti.appendChild(metin('p', 'Masanın kendi kodunun yaptığı bağlantılar (sayfa dosyalarının kendisi hariç). Sitenin dosyaları ' + benimHost() + ' adresinden okunur; karşısında ' + SAYAC + ' yazanlar masanın kendi sunucusuna gider. Kodda bulunanların tamamı:'));
    ayrinti.appendChild(liste);
    ayrinti.appendChild(metin('p', DIS));
    ayrinti.appendChild(metin('p', 'Bu bağlantılarda kayıtların, notların ya da adın açık hâlde gönderilmez; eşitlemeyi açtıysan kayıtların yalnız kilitli olarak gider. Sitenin durduğu sunucu (Türkiye’de, Türk Ticaret Net) her istekte teknik erişim kaydı (ör. IP adresi, saat) tutar; bunu masa değiştiremez. Yukarıdaki sayı tarayıcının kendi kaydından gelir.', 'ikincil'));
    kap.appendChild(baslik);
    kap.appendChild(canli);
    kap.appendChild(ayrinti);
    return function () { var i = dinleyenler.indexOf(guncelle); if (i >= 0) dinleyenler.splice(i, 1); };
  }

  /* Gizlilik sayfasında #ag-kap varsa göstergeyi kendiliğinden yazar. */
  function otomatik() { var k = document.getElementById('ag-kap'); if (k) { k.textContent = ''; ciz(k); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', otomatik); else otomatik();

  CM.agDurum = { ciz: ciz, istekler: ISTEKLER, sayim: function () { return JSON.parse(JSON.stringify(sayim)); } };
})();
