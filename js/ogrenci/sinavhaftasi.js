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
        { id: 'belge', b: 'Sınava giriş belgesi', m: 'Sınava Giriş Belgesi: sınavın ilgili oturumuna ait çıktıyı (renkli ya da siyah-beyaz) yanında bulundur; üzerinde fotoğrafın görünmesi zorunlu. ais.osym.gov.tr adresinden, sınavdan yaklaşık 10 gün önce başlayarak T.C. kimlik numarası ve şifrenle edinilir. Çıktıya yazı, resim ya da işaret ekleme; eklenirse sınav geçersiz sayılır.', k: 'madde 3.2' },
        { id: 'kimlik', b: 'Kimlik belgesi', m: 'Fotoğraflı kimlik belgesinin aslı: fotoğraflı nüfus cüzdanı, fotoğraflı T.C. Kimlik Kartı ya da geçerlilik süresi dolmamış fotoğraflı pasaport. Başka hangi belgelerin kabul edildiği kılavuzda yazar. Belgelerden biri eksikse sınava alınmazsın. Yüzün kimlik tespitine uygun, açık olmalı.', k: 'madde 3.2 ve 3.4' },
        { id: 'esya', b: 'Yasak eşyalar', m: 'Yanına eşya alma: sınav binalarında eşya emanete alınmaz. Çanta, cüzdan, cep telefonu, her türlü saat, kulaklık, takı ve elektronik ya da mekanik cihazlar yasaktır; girişte üst arama yapılır. Sade, metal aksesuarsız bir kıyafet önerilir.', k: 'madde 3.3' },
        { id: 'kalem', b: 'Kalem', m: 'Kalem, silgi ve kalemtıraşı ÖSYM verir; kendi kalem, silgi ve kalemtıraşını getirme, yasaktır.', k: 'madde 3.2 ve 3.3' },
        { id: 'su', b: 'Su', m: 'Su: yalnız bandajı çıkarılmış şeffaf pet şişe içinde su getirebilirsin; başka yiyecek ve içecek yasaktır.', k: 'madde 3.2 ve 3.3' },
        { id: 'zaman', b: 'Zaman', m: 'Zaman: sınav binasının kapısında sınav saatinden en az 1 saat önce hazır ol. Sabah oturumunda saat 10.00’dan sonra binaya alınmazsın; cevaplama süresi başladıktan sonra da salona alınmazsın (TYT ve AYT sabahı 10.15’te başlar).', k: 'madde 3.3 ve 3.4' },
        { id: 'cikis', b: 'Çıkış', m: 'Çıkış: sınav evrakı dağıtıldıktan sonra TYT’de ilk 120, AYT’de ilk 135, YDT’de ilk 90 dakika dolmadan ve sınavın son 15 dakikasında salondan çıkamazsın; tuvalet de dâhil. Çıkan aday salona geri alınmaz.', k: 'madde 3.4' },
        { id: 'yer', b: 'Sınav yeri', m: 'Sınava gireceğin binayı ve adresini önceden gidip görmen, sınav günü sana kolaylık sağlar (kılavuzun önerisi). Giriş belgesinde yazan salon dışında bir yerde sınava giremezsin.', k: 'madde 3.2' }
      ]
    },
    lgs: {
      kurum: 'MEB', belge: '2026 LGS Merkezî Sınav Başvuru ve Uygulama Kılavuzu',
      maddeler: [
        { id: 'belge', b: 'Sınava giriş belgesi', m: 'Fotoğraflı, onaylı sınav giriş belgen yanında olsun. Geçerli kimlik belgesiyle birlikte yoksa sınava alınmazsın.', k: 'madde 10.d' },
        { id: 'kimlik', b: 'Kimlik belgesi', m: 'Geçerli kimlik belgesi: süresi dolmamış T.C. kimlik numaralı nüfus cüzdanı, T.C. kimlik kartı ya da pasaport. Nüfus müdürlüğünden alınan fotoğraflı, barkodlu-karekodlu geçici kimlik belgesiyle de sınava girilebilir. Diğer kabul edilen belgeler kılavuzda yazar.', k: 'madde 10.d' },
        { id: 'kalem', b: 'Kalem', m: 'Kalem: kalemtıraş, leke bırakmayan yumuşak bir silgi ve en az iki adet koyu siyah, yumuşak kurşun kalem getir. (YKS gibi ÖSYM sınavlarında kalem verilir; LGS’de öğrenci getirir.)', k: 'madde 10.d' },
        { id: 'zaman', b: 'Zaman', m: 'Zaman: sınava girdiğin binada en geç 09.00’da hazır ol (2026’da birinci oturum 09.30’da, ikinci oturum 11.30’da başladı). Sınavın ilk 15 dakikası içinde gelirsen alınırsın ama ek süre verilmez; 15 dakikadan sonra gelen alınmaz.', k: 'madde 10.a, 10.d ve 10.f' },
        { id: 'esya', b: 'Yasak eşyalar', m: 'Yasak eşyalar: cep telefonu, her türlü saat, çanta, cüzdan, kulaklık ve kablosuz cihaz, takılar, kalemlik, kitap, defter ve ders notu, yiyecek ve içecek. Sınav anında yanında bulunursa sınavın geçersiz sayılır. İzin verilen bazı küçük eşyaların (ulaşım kartı, kâğıt para, anahtarlıksız basit anahtar, şeffaf numaralı gözlük gibi) tam listesi kılavuzda yazar.', k: 'madde 10.e' },
        { id: 'su', b: 'Su', m: 'Su: yalnız bandajı çıkarılmış şeffaf pet şişe içinde su getirebilirsin.', k: 'madde 10.e' },
        { id: 'cikis', b: 'Çıkış', m: 'Çıkış: sınavın ilk 30 ve son 15 dakikasında salondan çıkamazsın.', k: 'madde 10.f' },
        { id: 'yer', b: 'Sınav yeri', m: 'Giriş belgende yazan salonda ve sıra numaranda otur.', k: 'madde 10.g' }
      ]
    }
  };
  function isaretli() { var o = V.ic('sinavListe'); return o && typeof o === 'object' && Array.isArray(o.k) ? o : { p: null, k: [] }; }
  function isaretKoy(prog, id, acik) {
    var o = isaretli(), k = o.p === prog ? o.k.slice() : [], i = k.indexOf(id);
    if (acik && i < 0) k.push(id); else if (!acik && i >= 0) k.splice(i, 1);
    V.ic('sinavListe', { p: prog, k: k });
  }
  var GUN_SIMGE = { belge: 'belge', kimlik: 'kimlik', esya: 'yasak', kalem: 'kalem', su: 'su', zaman: 'alarm', cikis: 'ayak', yer: 'yol' };
  function gunKart() {
    var pr = profil().program, K = KURALLAR[pr], adres = resmiAdres(), P = null;
    try { P = S.program(pr); } catch (e) { P = null; }
    var bas = ui.baslik('belge', 'Sınav günü kontrol listesi');
    var kilavuz = adres ? el('p', el('a', { href: adres, target: '_blank', rel: 'noopener noreferrer' }, 'Resmî sınav kılavuzu (yeni sekmede açılır)')) : null;
    if (!K) {
      return ui.kart(bas,
        el('p', pr && P ? (P.kisaAd || P.ad) + ' için sınav günü kurallarını buraya yazmadık; yalnız resmî kılavuzdan okuyup doğruladığımız kuralları yazıyoruz.' : 'Önce sınavını seçersen, o sınav için kılavuz bağlantısı burada görünür.'),
        ui.kutu('resmi', 'Kılavuzda şunlara bak', 'Giriş belgesi ve kimlik, yanına alabileceğin ve alamayacağın eşyalar (kalemi kurum mu veriyor, sen mi getiriyorsun), binaya giriş ve salondan çıkış saatleri.', { neden: 'Geçerli kural her zaman kılavuzda yazandır; kılavuzu sınavdan önce kontrol et.' }),
        kilavuz || el('p', { class: 'ikincil' }, 'Bu sınav için resmî kılavuz bağlantısı elimizde yok; kurumun resmî duyurusuna bak.'));
    }
    var is = isaretli(), sec = is.p === pr ? is.k : [];
    var kk = ui.kart(bas,
      el('p', 'Hazır olduğunu işaretle; işaretlerin yalnız bu cihazda durur.'),
      ui.liste(K.maddeler.map(function (m) {
        return { anahtar: m.id, simge: GUN_SIMGE[m.id] || 'tik', metin: m.b || m.m,
          ayrinti: { ad: 'Kuralın tamamı', icerik: el('div', el('p', m.m), el('p', { class: 'ikincil' }, 'Kaynak: ' + K.kurum + ', ' + K.belge + ', ' + m.k + ' · son kontrol: ' + SON_KONTROL)) } };
      }), { ilerleme: true, etiket: 'Sınav günü listesi', isaretli: sec, degisti: function (id, acik) { isaretKoy(pr, id, acik); } }),
      ui.kutu('resmi', 'Geçerli olan her zaman kılavuzdur', 'Bu kurallar ' + K.belge + 'ndan okunarak yazıldı (son kontrol: ' + SON_KONTROL + ').', { neden: 'Kılavuz her yıl yenilenir. Burada eksik ya da farklı bir şey olabilir; sınavdan önce kılavuzu sen de oku.' }),
      kilavuz,
      CM.oneriAc ? el('div', { class: 'dugmeler' }, ui.dugme('Yanlış ya da eksik bir bilgi mi var?', { tur: 'sade', simge: 'bilgi', tikla: CM.oneriAc })) : null);
    kk.classList.add('parcali');   // uzun liste iki sütun arasında bölünebilir (sütunlar dengeli kalsın)
    return kk;
  }

  /* ---------- Sınav haftası denge kartı: önceki gece ve sabah için sakin liste ----------
     Resmî kural değil; yalnız hazırlığı hafifleten hatırlatmalar. Kalem, su, eşya gibi kurallar sınavdan sınava değiştiği için "kılavuza bak" der;
     kesin kurallar yukarıdaki resmî liste ve kılavuzdadır. İşaretler yalnız bu cihazda durur. */
  var DENGE = [
    { grup: 'Önceki gece', simge: 'ay', ogeler: [
      { id: 'dg-belge', simge: 'kimlik', m: 'Giriş belgen ve kimliğin tek bir yerde hazır.' },
      { id: 'dg-kalem', simge: 'kalem', m: 'Kalem ve silgi: kılavuza bak. Kurum veriyorsa getirmen gerekmez.' },
      { id: 'dg-yol', simge: 'yol', m: 'Yol planını bir kâğıda yaz: nereden, kaçta çıkacağın. Biraz erken çık.' },
      { id: 'dg-su', simge: 'su', m: 'Su: kılavuz izin veriyorsa şişeni hazırla; vermiyorsa sabah evde iç.' },
      { id: 'dg-uyku', simge: 'ay', m: 'Her zamankinden biraz erken yat. Uyuyamazsan sorun değil; uzanıp dinlenmek de iyi gelir.' }
    ] },
    { grup: 'Sınav sabahı', simge: 'gunes', ogeler: [
      { id: 'dg-kahvalti', simge: 'fincan', m: 'Sakin bir kahvaltı yap; acele etme.' },
      { id: 'dg-kontrol', simge: 'belge', m: 'Belgelerini bir kez daha kontrol et; sonra bir daha bakma.' },
      { id: 'dg-cikis', simge: 'alarm', m: 'Planladığın saatte çık. Yolda yeni bir konuya bakmak zorunda değilsin.' }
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
    var dk = ui.kart(ui.baslik('liste', 'Sınav haftası dengesi'),
      el('p', 'Önceki gece ve sabah için sakin bir liste. Hepsini yapmak zorunda değilsin.'),
      DENGE.map(function (g) {
        return el('div', { class: 'yigin sik' }, el('h3', { class: 'kb' }, el('span', { class: 'kb-simge' }, ui.simge(g.simge, { boyut: 20 })), el('span', g.grup)),
          ui.liste(g.ogeler.map(function (x) { return { anahtar: x.id, simge: x.simge, metin: x.m }; }), { ilerleme: true, etiket: g.grup, isaretli: sec, degisti: dengeKoy }));
      }),
      el('p', { class: 'ikincil' }, 'Resmî kural değil, genel hatırlatmadır; geçerli olan sınav kılavuzudur.'));
    dk.classList.add('parcali');
    return dk;
  }

  function oneriKart(gun) {
    var yakin = gun !== null && gun <= 7;
    function mini(n, sim, b, m) { return el('div', { class: 'mini mini-' + n }, el('span', { class: 'mini-simge' }, ui.simge(sim, { boyut: 22 })), el('b', b), el('p', m)); }
    return ui.kart(ui.baslik('yildiz', yakin ? 'Sınav haftasında' : 'Sınava yaklaşırken'),
      el('div', { class: 'mini-izgara' },
        mini(1, 'tekrar', 'Yeni konu yerine tekrar', 'Bildiklerini pekiştir, test yanlışlarına dön.'),
        mini(2, 'ay', 'Düzenli uyku', 'Her gün yaklaşık aynı saatte yat ve kalk.'),
        mini(3, 'alarm', 'Son gece', 'Kısa bir tekrar yapıp uyumak çoğu kişiye daha iyi gelir.'),
        mini(4, 'hedef', 'Kendi hızın', 'Başkalarına bakma; kendi planına dön.')),
      CM.ekran.var('tekrar') ? el('div', { class: 'dugmeler' }, ui.dugme('Tekrarlara git', { tur: 'ikinci', simge: 'tekrar', tikla: function () { CM.ekran.git('tekrar'); } })) : null);
  }
  function uykuKart() {
    return ui.kart(ui.baslik('ay', 'Uyku'),
      ui.kutu('ipucu', 'Uyku, öğrendiğini yerine oturtur',
        el('div', { class: 'yigin sik' },
          el('p', 'Yetişkinlerde en az 7 saat, gençlerde 8–10 saat önerilir; ihtiyaç kişiden kişiye değişir.'),
          el('small', { class: 'kt-kaynak' }, 'Kaynak: genel sağlık önerileri.')),
        { neden: 'Gece geç saatte çalışırken Masadayım seni bir kez, yargılamadan hatırlatır; karar her zaman senindir.' }));
  }
  function kaygiKart() {
    var k = V.al('kaygi', null), metin = ui.metinAlani({ satir: 5, en: 1500, deger: k && k.metin ? k.metin : '', yer: 'Sınavla ilgili aklını kurcalayanları buraya yazabilirsin…' });
    var kart = ui.kart(ui.baslik('not', 'Kaygını yaz (isteğe bağlı)'),
      el('p', 'İçindekileri yazmak bazı kişilere iyi gelir. Denemek istersen alan senin.'),
      ui.alan('Yazdıkların', metin, { ipucu: 'Senin cihazlarında kalır; bağlı cihazların varsa kilitli gider, yedeğe girer. Kimseyle paylaşılmaz, özete girmez. İstediğin zaman silersin.' }),
      el('div', { class: 'dugmeler' },
        ui.dugme('Kaydet', { tur: 'ana', tikla: function () {
          var m = metin.value.trim();
          if (!m) { return V.koy('kaygi', undefined).then(function () { ui.bildir('Boş olduğu için bir şey saklanmadı.'); }); }
          return V.koy('kaygi', { metin: m.slice(0, 1500), tarih: T.bugun() }).then(function () { ui.bildir('Kaydedildi. Kimseyle paylaşılmaz.'); });
        } }),
        ui.dugme('Sil', { tur: 'sade', simge: 'cop', tikla: function () {
          if (!V.al('kaygi', null) && !metin.value.trim()) return;
          ui.onayla({ baslik: 'Yazdıkların silinsin mi?', metin: 'Bu cihazdaki kaygı notun kalıcı olarak silinir.', evet: 'Sil', hayir: 'Vazgeç', tehlike: true }).then(function (e) {
            if (e) V.koy('kaygi', undefined).then(function () { metin.value = ''; ui.bildir('Silindi.'); });
          });
        } })),
      el('p', { class: 'ikincil' }, genc()
        ? 'Çok bunaldığını hissediyorsan güvendiğin bir yetişkinle ya da okulundaki rehber öğretmenle konuş. Konuşmak istersen ALO 183 Sosyal Destek Hattı ücretsizdir ve 7 gün 24 saat açıktır; acil durumda 112.'
        : 'Çok bunaldığını hissediyorsan güvendiğin biriyle ya da bir uzmanla konuşabilirsin. ALO 183 Sosyal Destek Hattı ücretsizdir ve 7 gün 24 saat açıktır; acil durumda 112.'));
    return kart;
  }
  function listeKart() {
    return ui.kart(ui.baslik('tik', 'Kendi hazırlığın'),
      el('p', { class: 'ikincil' }, 'Resmî kural değil, genel hatırlatmadır.'),
      ui.liste(LISTE.map(function (m, i) { return { anahtar: 'shl' + i, simge: ['yol', 'goz', 'alarm'][i] || 'tik', metin: m }; }), { ilerleme: true, etiket: 'Kendi hazırlığın' }));
  }

  function ciz(kap) {
    var t = siradaki(), gun = kalanGun();
    var ust = el('section', { class: 'kart' + (gun !== null && gun <= 7 ? ' vurgu' : '') }, ui.baslik('takvim', 'Sınavına kalan'));
    if (gun === null) ust.appendChild(el('p', 'Sınav tarihin henüz belli değil. Takvim ekranından sınavını seçince kalan gün burada görünür.'));
    else ust.appendChild(el('p', (t.ad ? t.ad + ': ' : '') + (gun === 0 ? 'sınav bugün.' : gun + ' gün kaldı.') + (gun <= 7 ? ' Yeni şeylere girmek yerine pekiştirme zamanı.' : '')));
    kap.appendChild(el('p', { class: 'gu-giris' }, 'Sınav öncesi için sade öneriler. Yalnız sana yarayanı al.'));
    if (gun !== null && gun >= 8 && gun <= 30 && son30Gizli()) kap.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('“Son 30 gün” kartını Bugün’de göster', { tur: 'sade', tikla: function () { son30Gizle(false); ui.bildir('Kart Bugün’de görünecek.'); CM.ekran.yenile(); } })));
    kap.appendChild(ui.sutunlu([ust, gunKart(), CM.acilir.kart(dengeKart(), { ekran: 'sinavhaftasi', kod: 'denge', ilk: true, ozet: 'Önceki gece ve sabah listesi' }), CM.acilir.kart(oneriKart(gun), { ekran: 'sinavhaftasi', kod: 'oneri', ilk: true, ozet: 'Dört kısa öneri' }), uykuKart(), listeKart(), kaygiKart(),
      CM.ekran.var('destek') ? ui.kart(ui.baslik('kalp', 'Zor bir gün mü?'), el('p', '5 dakikayla başlamak ya da hafif bir gün yapmak için Zor günler ekranına bak.'), el('div', { class: 'dugmeler' }, ui.dugme('Zor günler için', { tur: 'ikinci', simge: 'kalp', tikla: function () { CM.ekran.git('destek'); } }))) : null]));
  }

  /* ---------- Son 30 gün (20.12): sınava 30–8 gün kala Bugün'de tek kart; kodu js/ogrenci/son30.js (tembel) ----------
     7 gün ve altında yukarıdaki sınav haftası kartı yerini alır; ikisi birlikte görünmez. Tarihi belli olmayan sınavda (kalan gün yok) çıkmaz.
     "Bu sınavda gösterme": sınav + tarih anahtarıyla bu cihazda saklanır (V.ic 'son30Gizli'; yedeğe girmez). */
  function son30Anahtar() {
    var t = siradaki(); if (!t || !t.tarih) return null;
    /* Yılda çok tarihi olan sınavda (YDS ve e-YDS: onlarca oturum) anahtar yalnız program: her yeni tarihte kart geri gelmesin. Az tarihlisinde program + tarih. */
    var P = null; try { P = S.program(profil().program); } catch (e) { P = null; }
    return String(profil().program || '') + ':' + (P && Array.isArray(P.tarihler) && P.tarihler.length >= 6 ? '*' : t.tarih);
  }
  function son30Gizli() { var a = son30Anahtar(), o = V.ic('son30Gizli'); return !!(a && o && Array.isArray(o.k) && o.k.indexOf(a) >= 0); }
  function son30Var() { var g = kalanGun(); return g !== null && g >= 8 && g <= 30 && !son30Gizli(); }
  function son30Gizle(gizle) {
    var a = son30Anahtar(); if (!a) return;
    var o = V.ic('son30Gizli'), k = o && Array.isArray(o.k) ? o.k.filter(function (x) { return x !== a; }) : [];
    if (gizle) k.push(a);
    V.ic('son30Gizli', { k: k.slice(-20) });
  }
  var son30Soz = null;
  function son30Yukle() {
    if (CM.son30 && CM.son30.kart) return Promise.resolve();
    if (!son30Soz) {
      son30Soz = new Promise(function (coz, ret) {
        var s = document.createElement('script'); s.src = CM.KOK + 'js/ogrenci/son30.js';
        s.onload = function () { if (CM.son30 && CM.son30.kart) coz(); else { son30Soz = null; ret(new Error('eksik')); } };
        s.onerror = function () { son30Soz = null; if (s.parentNode) s.parentNode.removeChild(s); ret(new Error('inmedi')); };
        document.head.appendChild(s);
      });
    }
    return son30Soz;
  }
  function son30Kart() {
    if (CM.son30 && CM.son30.kart) return CM.son30.kart();
    /* İlk açılışta kodu inene kadar kartın yeri ayrılır; inince aynı yerde asıl kart çizilir. İnmezse eski tek satır kalır. */
    var yer = el('section', { class: 'kart b-son30', 'aria-label': 'Son 30 gün' }, ui.baslik('takvim', 'Son 30 gün'), el('p', { class: 'ikincil', role: 'status' }, 'Açılıyor…'));
    son30Yukle().then(function () {
      if (!yer.isConnected) return;
      var k = CM.son30.kart(); if (k) yer.replaceWith(k); else yer.remove();
    }, function () {
      if (!yer.isConnected) return;
      yer.replaceWith(el('div', { class: 'liste b-sinavsatir' }, ui.satir({ simge: 'ay', baslik: 'Sınav kaygısı ve uyku', alt: 'Sınav günü listesi, uyku ve kaygı notu', tikla: function () { CM.ekran.git('sinavhaftasi'); } })));
    });
    return yer;
  }

  /* Bugün: sınava ≤ 7 gün kala tam kart; 30–8 gün kala "Son 30 gün"; her zaman tek satır erişim. */
  function bugunKart() {
    if (!CM.ekran.var('sinavhaftasi')) return null;
    var gun = kalanGun();
    if (son30Var()) return son30Kart();
    if (gun !== null && gun <= 7) {
      return el('section', { class: 'kart vurgu b-sinavhaftasi', 'aria-label': 'Sınav haftası' },
        el('h2', { class: 'kart-baslik' }, gun === 0 ? 'Sınav günü' : 'Sınav haftası · ' + gun + ' gün kaldı'),
        el('p', 'Yeni konu yerine tekrar, düzenli uyku, sakin bir sabah.'),
        el('div', { class: 'dugmeler' }, ui.dugme('Sınav haftası sayfası', { tur: 'ana', simge: 'ay', tikla: function () { CM.ekran.git('sinavhaftasi'); } })));
    }
    return el('div', { class: 'liste b-sinavsatir' }, ui.satir({ simge: 'ay', baslik: 'Sınav kaygısı ve uyku', alt: 'Sınav günü listesi, uyku ve kaygı notu', tikla: function () { CM.ekran.git('sinavhaftasi'); } }));
  }

  CM.sinavHaftasi = { bugunKart: bugunKart, kalan: kalanGun, son30Var: son30Var, son30Gizle: son30Gizle, son30Gizli: son30Gizli };
  CM.ekran.kaydet({ kod: 'sinavhaftasi', ad: 'Sınav haftası ve uyku', kisaAd: 'Sınav haftası', simge: 'ay', sira: 155, grup: 'daha', ciz: ciz });
})();
