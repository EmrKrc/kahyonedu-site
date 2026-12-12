/* Kahyon Çalışma Masası · "Sınav haftası ve uyku" ekranı + Bugün kartı.
   Sınava ≤ 7 gün kala Bugün'de kart açılır; sayfaya her zaman Daha menüsünden ve Bugün'deki satırdan ulaşılır.
   Sınav günü kontrol listesi (madde 10) yalnız resmî kılavuzdan okunan kurallarla, kaynak ve son kontrol tarihiyle gelir; kılavuzda doğrulanmamış sınav için kural yazılmaz, kılavuza bağlanır.
   "Kaygını yaz": kaygi = {metin, tarih}; yalnız bu cihazda, paylaşıma girmez, istendiğinde silinir. Sonuç vaat edilmez. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri, S = CM.sinav, T = ui.tarih;

  function profil() { return V.al('profil', {}) || {}; }
  function genc() { var p = profil(); return p.on8Alti === true || (p.on8Alti !== false && (p.program === 'lgs' || p.program === 'yks' || p.program === 'msu')); }
  function siradaki() { try { return S.siradakiTarih(); } catch (e) { return null; } }
  function kalanGun() { var t = siradaki(); return t && typeof t.gun === 'number' ? t.gun : null; }
  function resmiAdres() {
    var p = null; try { p = S.program(profil().program); } catch (e) { p = null; }
    var k = p && p.kaynaklar ? (p.kaynaklar.kilavuz || p.kaynaklar.takvim) : null;
    return typeof k === 'string' && /^https:\/\//.test(k) ? k : null;
  }

  /* Kendi hazırlığın: resmî kural DEĞİL, genel öneri. (Sınav binasına çanta alınmadığı için "çantanı hazırla" yazılmaz.) */
  var LISTE = [
    'Sınav yerine nasıl gideceğini ve yolun ne kadar süreceğini bir gün önceden kontrol et; çıkış saatini yaz.',
    'Sabah yeni bir şey öğrenmeye çalışma; bildiklerini rahatla.',
    'Bir gece önce erkenden yat; sabah sakin çıkmak için alarmını kur.'
  ];

  /* ---------- SINAV GÜNÜ KONTROL LİSTESİ (madde 10) ----------
     Kurallar YALNIZ resmî kılavuzdan, 12.12.2026'da okunarak yazıldı; her kuralın yanında kaynak maddesi vardır.
     Burada olmayan sınavlar için kural uydurulmaz: kılavuza bağlanır. Kılavuz yeni yıl için değişince bu tablo güncellenir
     (veri/sinavlar.json "kilavuzYili" ile birlikte). Emin olunmayan kural bu tabloya girmez. */
  var SON_KONTROL = '12.12.2026';
  var KURALLAR = {
    yks: {
      kurum: 'ÖSYM', belge: '2026 YKS Başvuru Kılavuzu',
      maddeler: [
        { id: 'belge', m: 'Sınava Giriş Belgesi: sınavın ilgili oturumuna ait çıktıyı (renkli ya da siyah-beyaz) yanında bulundur; üzerinde fotoğrafın görünmesi zorunlu. ais.osym.gov.tr adresinden, sınavdan yaklaşık 10 gün önce başlayarak T.C. kimlik numarası ve şifrenle edinilir. Çıktıya yazı, resim ya da işaret ekleme; eklenirse sınav geçersiz sayılır.', k: 'madde 3.2' },
        { id: 'kimlik', m: 'Fotoğraflı kimlik belgesinin aslı: fotoğraflı nüfus cüzdanı, fotoğraflı T.C. Kimlik Kartı ya da geçerlilik süresi dolmamış fotoğraflı pasaport. Başka hangi belgelerin kabul edildiği kılavuzda yazar. Belgelerden biri eksikse sınava alınmazsın. Yüzün kimlik tespitine uygun, açık olmalı.', k: 'madde 3.2 ve 3.4' },
        { id: 'esya', m: 'Yanına eşya alma: sınav binalarında eşya emanete alınmaz. Çanta, cüzdan, cep telefonu, her türlü saat, kulaklık, takı ve elektronik ya da mekanik cihazlar yasaktır; girişte üst arama yapılır. Sade, metal aksesuarsız bir kıyafet önerilir.', k: 'madde 3.3' },
        { id: 'kalem', m: 'Kalem, silgi ve kalemtıraşı ÖSYM verir; kendi kalem, silgi ve kalemtıraşını getirme, yasaktır.', k: 'madde 3.2 ve 3.3' },
        { id: 'su', m: 'Su: yalnız bandajı çıkarılmış şeffaf pet şişe içinde su getirebilirsin; başka yiyecek ve içecek yasaktır.', k: 'madde 3.2 ve 3.3' },
        { id: 'zaman', m: 'Zaman: sınav binasının kapısında sınav saatinden en az 1 saat önce hazır ol. Sabah oturumunda saat 10.00’dan sonra binaya alınmazsın; cevaplama süresi başladıktan sonra da salona alınmazsın (TYT ve AYT sabahı 10.15’te başlar).', k: 'madde 3.3 ve 3.4' },
        { id: 'cikis', m: 'Çıkış: sınav evrakı dağıtıldıktan sonra TYT’de ilk 120, AYT’de ilk 135, YDT’de ilk 90 dakika dolmadan ve sınavın son 15 dakikasında salondan çıkamazsın; tuvalet de dâhil. Çıkan aday salona geri alınmaz.', k: 'madde 3.4' },
        { id: 'yer', m: 'Sınava gireceğin binayı ve adresini önceden gidip görmen, sınav günü sana kolaylık sağlar (kılavuzun önerisi). Giriş belgesinde yazan salon dışında bir yerde sınava giremezsin.', k: 'madde 3.2' }
      ]
    },
    lgs: {
      kurum: 'MEB', belge: '2026 LGS Merkezî Sınav Başvuru ve Uygulama Kılavuzu',
      maddeler: [
        { id: 'belge', m: 'Fotoğraflı, onaylı sınav giriş belgen yanında olsun. Geçerli kimlik belgesiyle birlikte yoksa sınava alınmazsın.', k: 'madde 10.d' },
        { id: 'kimlik', m: 'Geçerli kimlik belgesi: süresi dolmamış T.C. kimlik numaralı nüfus cüzdanı, T.C. kimlik kartı ya da pasaport. Nüfus müdürlüğünden alınan fotoğraflı, barkodlu-karekodlu geçici kimlik belgesiyle de sınava girilebilir. Diğer kabul edilen belgeler kılavuzda yazar.', k: 'madde 10.d' },
        { id: 'kalem', m: 'Kalem: kalemtıraş, leke bırakmayan yumuşak bir silgi ve en az iki adet koyu siyah, yumuşak kurşun kalem getir. (YKS gibi ÖSYM sınavlarında kalem verilir; LGS’de öğrenci getirir.)', k: 'madde 10.d' },
        { id: 'zaman', m: 'Zaman: sınava girdiğin binada en geç 09.00’da hazır ol (2026’da birinci oturum 09.30’da, ikinci oturum 11.30’da başladı). Sınavın ilk 15 dakikası içinde gelirsen alınırsın ama ek süre verilmez; 15 dakikadan sonra gelen alınmaz.', k: 'madde 10.a, 10.d ve 10.f' },
        { id: 'esya', m: 'Yasak eşyalar: cep telefonu, her türlü saat, çanta, cüzdan, kulaklık ve kablosuz cihaz, takılar, kalemlik, kitap, defter ve ders notu, yiyecek ve içecek. Sınav anında yanında bulunursa sınavın geçersiz sayılır. İzin verilen bazı küçük eşyaların (ulaşım kartı, kâğıt para, anahtarlıksız basit anahtar, şeffaf numaralı gözlük gibi) tam listesi kılavuzda yazar.', k: 'madde 10.e' },
        { id: 'su', m: 'Su: yalnız bandajı çıkarılmış şeffaf pet şişe içinde su getirebilirsin.', k: 'madde 10.e' },
        { id: 'cikis', m: 'Çıkış: sınavın ilk 30 ve son 15 dakikasında salondan çıkamazsın.', k: 'madde 10.f' },
        { id: 'yer', m: 'Giriş belgende yazan salonda ve sıra numaranda otur.', k: 'madde 10.g' }
      ]
    }
  };
  function isaretli() { var o = V.ic('sinavListe'); return o && typeof o === 'object' && Array.isArray(o.k) ? o : { p: null, k: [] }; }
  function isaretKoy(prog, id, acik) {
    var o = isaretli(), k = o.p === prog ? o.k.slice() : [], i = k.indexOf(id);
    if (acik && i < 0) k.push(id); else if (!acik && i >= 0) k.splice(i, 1);
    V.ic('sinavListe', { p: prog, k: k });
  }
  function gunKart() {
    var pr = profil().program, K = KURALLAR[pr], adres = resmiAdres(), P = null;
    try { P = S.program(pr); } catch (e) { P = null; }
    if (!K) {
      return ui.kart('Sınav günü kontrol listesi',
        el('p', pr && P ? (P.kisaAd || P.ad) + ' için sınav günü kurallarını buraya yazmadık; çünkü yalnız resmî kılavuzdan okuyup doğruladığımız kuralları yazıyoruz.' : 'Önce sınavını seçersen, o sınav için kılavuz bağlantısı burada görünür.'),
        el('p', 'Kılavuzda şunlara bak: sınava giriş belgesi ve kimlik belgesi, yanına alabileceğin ve alamayacağın eşyalar (kalem ve silgiyi kurum mu veriyor, sen mi getiriyorsun), binaya giriş ve salondan çıkış saatleri.'),
        adres ? el('p', el('a', { href: adres, target: '_blank', rel: 'noopener noreferrer' }, 'Resmî sınav kılavuzu (yeni sekmede açılır)')) : el('p', { class: 'ikincil' }, 'Bu sınav için resmî kılavuz bağlantısı elimizde yok; kurumun resmî duyurusuna bak.'),
        el('p', { class: 'ikincil' }, 'Kılavuzu kontrol et: geçerli kural her zaman kılavuzda yazandır.'));
    }
    var is = isaretli(), sec = is.p === pr ? is.k : [];
    var kart = ui.kart('Sınav günü kontrol listesi',
      el('p', 'Hazır olduğunu işaretle; işaretlerin yalnız bu cihazda durur.'),
      el('ul', { class: 'sh-liste sg-liste' }, K.maddeler.map(function (m) {
        var kutu = el('input', { type: 'checkbox', id: 'sg-' + m.id, checked: sec.indexOf(m.id) >= 0 });
        kutu.addEventListener('change', function () { isaretKoy(pr, m.id, kutu.checked); });
        return el('li', el('label', { for: 'sg-' + m.id }, kutu, el('span', el('span', m.m), el('small', { class: 'sg-kaynak ikincil' }, 'Kaynak: ' + K.kurum + ', ' + K.belge + ', ' + m.k + ' · son kontrol: ' + SON_KONTROL))));
      })),
      ui.bilgi('Bu kurallar ' + K.belge + 'ndan okunarak yazıldı (son kontrol: ' + SON_KONTROL + '). Kılavuz her yıl yenilenir; bu yılın kılavuzu yayımlanınca kuralları yeniden kontrol edeceğiz. Sen de sınavdan önce kılavuzu oku: geçerli olan her zaman kılavuzdur, burada eksik ya da farklı bir şey olabilir.', 'uyari'),
      adres ? el('p', el('a', { href: adres, target: '_blank', rel: 'noopener noreferrer' }, 'Resmî sınav kılavuzu (yeni sekmede açılır)')) : null,
      CM.oneriAc ? el('div', { class: 'dugmeler' }, ui.dugme('Yanlış ya da eksik bir bilgi mi var?', { tur: 'sade', simge: 'bilgi', tikla: CM.oneriAc })) : null);
    return kart;
  }

  /* ---------- Sınav haftası denge kartı: önceki gece ve sabah için sakin liste ----------
     Resmî kural değil; yalnız hazırlığı hafifleten hatırlatmalar. Kalem, su, eşya gibi kurallar sınavdan sınava değiştiği için "kılavuza bak" der;
     kesin kurallar yukarıdaki resmî liste ve kılavuzdadır. İşaretler yalnız bu cihazda durur. */
  var DENGE = [
    { grup: 'Önceki gece', ogeler: [
      { id: 'dg-belge', m: 'Giriş belgen ve kimliğin hazır mı? Kılavuzda yazan belgeleri bir yere, tek bir yere koy.' },
      { id: 'dg-kalem', m: 'Kalem ve silgi: kılavuza bak. Kurum veriyorsa getirmen gerekmez; senin getirmen gerekiyorsa şimdi hazırla.' },
      { id: 'dg-yol', m: 'Yol planı: nereden, kaçta çıkacağını ve yolun ne kadar süreceğini bir kâğıda yaz. Biraz erken çıkmayı planla.' },
      { id: 'dg-su', m: 'Su: kılavuz izin veriyorsa şişeni hazırla; izin vermiyorsa sabah evde için.' },
      { id: 'dg-uyku', m: 'Her zamankinden biraz erken yat. Hemen uyuyamazsan sorun değil; uzanıp dinlenmek de iyi gelir.' }
    ] },
    { grup: 'Sınav sabahı', ogeler: [
      { id: 'dg-kahvalti', m: 'Sakin bir kahvaltı yap ve acele etme.' },
      { id: 'dg-kontrol', m: 'Belgelerini bir kez daha kontrol et; sonra bir daha bakma.' },
      { id: 'dg-cikis', m: 'Planladığın saatte çık. Yolda yeni bir konuya bakmak zorunda değilsin.' }
    ] }
  ];
  function dengeIsaretli() { var o = V.ic('sinavDenge'); return o && typeof o === 'object' && Array.isArray(o.k) ? o.k : []; }
  function dengeKoy(id, acik) {
    var k = dengeIsaretli().slice(), i = k.indexOf(id);
    if (acik && i < 0) k.push(id); else if (!acik && i >= 0) k.splice(i, 1);
    V.ic('sinavDenge', { k: k });
  }
  function dengeKart() {
    var sec = dengeIsaretli();
    return ui.kart('Sınav haftası dengesi',
      el('p', 'Sınavdan önceki gece ve sabah için sakin bir liste. İstediğini işaretle; hepsini yapmak zorunda değilsin.'),
      DENGE.map(function (g) {
        return el('div', { class: 'yigin sik' }, el('h3', g.grup),
          el('ul', { class: 'sh-liste' }, g.ogeler.map(function (x) {
            var kutu = el('input', { type: 'checkbox', id: x.id, checked: sec.indexOf(x.id) >= 0 });
            kutu.addEventListener('change', function () { dengeKoy(x.id, kutu.checked); });
            return el('li', el('label', { for: x.id }, kutu, el('span', x.m)));
          })));
      }),
      el('p', { class: 'ikincil' }, 'Bunlar resmî kural değil, genel hatırlatmalardır; geçerli olan sınav kılavuzudur. İşaretlerin yalnız bu cihazda durur.'));
  }

  function oneriKart(gun) {
    var yakin = gun !== null && gun <= 7;
    return ui.kart(yakin ? 'Sınav haftasında' : 'Sınava yaklaşırken',
      el('ul', { class: 'gy-liste' },
        el('li', el('b', 'Yeni konu yerine tekrar'), el('span', { class: 'ikincil' }, 'Son günlerde yeni konuya girmek yerine bildiklerini pekiştir ve test yanlışlarına dön.')),
        el('li', el('b', 'Düzenli uyku'), el('span', { class: 'ikincil' }, 'Her gün yaklaşık aynı saatte yat ve kalk. Uyku, öğrendiğini yerine oturtur.')),
        el('li', el('b', 'Son gece'), el('span', { class: 'ikincil' }, 'Bütün gece çalışmak yerine kısa bir tekrar yapıp uyumak çoğu kişiye daha iyi gelir.')),
        el('li', el('b', 'Kendi hızın'), el('span', { class: 'ikincil' }, 'Başkalarının ne kadar çalıştığına bakma; kendi planına dön.'))),
      CM.ekran.var('tekrar') ? el('div', { class: 'dugmeler' }, ui.dugme('Tekrarlara git', { tur: 'ikinci', simge: 'tekrar', tikla: function () { CM.ekran.git('tekrar'); } })) : null);
  }
  function uykuKart() {
    return ui.kart('Uyku',
      el('p', 'Genel sağlık önerileri, yetişkinlerde en az 7 saat, gençlerde 8–10 saat uykuyu önerir; ihtiyaç kişiden kişiye değişir.'),
      el('p', { class: 'ikincil' }, 'Gece geç saatte çalışırken Çalışma Masası seni bir kez, yargılamadan hatırlatır; karar her zaman senindir.'));
  }
  function kaygiKart() {
    var k = V.al('kaygi', null), metin = ui.metinAlani({ satir: 5, en: 1500, deger: k && k.metin ? k.metin : '', yer: 'Sınavla ilgili aklını kurcalayanları buraya yazabilirsin…' });
    var kart = ui.kart('Kaygını yaz (isteğe bağlı)',
      el('p', 'Sınavdan önce içindekileri yazmak bazı kişilere iyi gelir. Sonuç vaat etmiyoruz; denemek istersen alan senin.'),
      ui.alan('Yazdıkların', metin, { ipucu: 'Yalnız bu cihazda durur. Kimseyle paylaşılmaz, özete girmez. İstediğin zaman silersin.' }),
      el('div', { class: 'dugmeler' },
        ui.dugme('Kaydet', { tur: 'ana', tikla: function () {
          var m = metin.value.trim();
          if (!m) { return V.koy('kaygi', undefined).then(function () { ui.bildir('Boş olduğu için bir şey saklanmadı.'); }); }
          return V.koy('kaygi', { metin: m.slice(0, 1500), tarih: T.bugun() }).then(function () { ui.bildir('Kaydedildi. Yalnız bu cihazda.'); });
        } }),
        ui.dugme('Sil', { tur: 'sade', simge: 'cop', tikla: function () {
          if (!V.al('kaygi', null) && !metin.value.trim()) return;
          ui.onayla({ baslik: 'Yazdıkların silinsin mi?', metin: 'Bu cihazdaki kaygı notun kalıcı olarak silinir.', evet: 'Sil', hayir: 'Vazgeç', tehlike: true }).then(function (e) {
            if (e) V.koy('kaygi', undefined).then(function () { metin.value = ''; ui.bildir('Silindi.'); });
          });
        } })),
      el('p', { class: 'ikincil' }, genc()
        ? 'Çok bunaldığını hissediyorsan güvendiğin bir yetişkinle ya da okulundaki rehber öğretmenle konuş.'
        : 'Çok bunaldığını hissediyorsan güvendiğin biriyle ya da bir uzmanla konuşabilirsin.'));
    return kart;
  }
  function listeKart() {
    var kart = ui.kart('Kendi hazırlığın',
      el('p', { class: 'ikincil' }, 'Bunlar resmî kural değil, genel hatırlatmalardır.'),
      el('ul', { class: 'sh-liste' }, LISTE.map(function (m, i) {
        var kutu = el('input', { type: 'checkbox', id: 'shl' + i });
        return el('li', el('label', { for: 'shl' + i }, kutu, el('span', m)));
      })));
    return kart;
  }

  function ciz(kap) {
    var t = siradaki(), gun = kalanGun();
    var ust = el('section', { class: 'kart' + (gun !== null && gun <= 7 ? ' vurgu' : '') }, el('h2', { class: 'kart-baslik' }, 'Sınavına kalan'));
    if (gun === null) ust.appendChild(el('p', 'Sınav tarihin henüz belli değil. Takvim ekranından sınavını seçince burada kalan gün görünür.'));
    else ust.appendChild(el('p', (t.ad ? t.ad + ': ' : '') + (gun === 0 ? 'sınav bugün.' : gun + ' gün kaldı.') + (gun <= 7 ? ' Sınav haftasındasın; yeni bir şeye girmek yerine pekiştirmenin zamanı.' : '')));
    kap.appendChild(el('p', { class: 'gu-giris' }, 'Sınav öncesi için sade öneriler. Hepsi isteğe bağlı; yalnız sana yarayanı al.'));
    kap.appendChild(el('div', { class: 'izgara iki' },
      el('div', { class: 'yigin genis' }, ust, dengeKart(), oneriKart(gun), uykuKart()),
      el('div', { class: 'yigin genis' }, gunKart(), listeKart(), kaygiKart(),
        CM.ekran.var('destek') ? ui.kart('Zor bir gün mü?', el('p', 'Yalnız 5 dakika başlamak ya da hafif bir gün yapmak için “Zor günler için” ekranına bak.'), el('div', { class: 'dugmeler' }, ui.dugme('Zor günler için', { tur: 'ikinci', simge: 'kalp', tikla: function () { CM.ekran.git('destek'); } }))) : null)));
  }

  /* Bugün: sınava ≤ 7 gün kala tam kart; her zaman tek satır erişim. */
  function bugunKart() {
    if (!CM.ekran.var('sinavhaftasi')) return null;
    var gun = kalanGun();
    if (gun !== null && gun <= 7) {
      return el('section', { class: 'kart vurgu b-sinavhaftasi', 'aria-label': 'Sınav haftası' },
        el('h2', { class: 'kart-baslik' }, gun === 0 ? 'Sınav günü' : 'Sınav haftası · ' + gun + ' gün kaldı'),
        el('p', 'Yeni konu yerine tekrar, düzenli uyku ve sakin bir sabah. İstersen kaygını da yazabilirsin.'),
        el('div', { class: 'dugmeler' }, ui.dugme('Sınav haftası sayfası', { tur: 'ana', simge: 'ay', tikla: function () { CM.ekran.git('sinavhaftasi'); } })));
    }
    return el('div', { class: 'liste b-sinavsatir' }, ui.satir({ simge: 'ay', baslik: 'Sınav kaygısı ve uyku', alt: 'Sınav günü kontrol listesi (resmî kılavuzdan), kaygını yazma, sınav haftası önerileri', tikla: function () { CM.ekran.git('sinavhaftasi'); } }));
  }

  CM.sinavHaftasi = { bugunKart: bugunKart, kalan: kalanGun };
  CM.ekran.kaydet({ kod: 'sinavhaftasi', ad: 'Sınav haftası ve uyku', kisaAd: 'Sınav haftası', simge: 'ay', sira: 155, grup: 'daha', ciz: ciz });
})();
