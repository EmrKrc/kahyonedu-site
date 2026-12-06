/* Kahyon Çalışma Masası · "Sınav haftası ve uyku" ekranı + Bugün kartı.
   Sınava ≤ 7 gün kala Bugün'de kart açılır; sayfaya her zaman Daha menüsünden ve Bugün'deki satırdan ulaşılır.
   İçerik genel öneridir (uydurma sınav kuralı yazılmaz): resmî kurallar için programın resmî kılavuz sayfasına bağlanır.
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

  var LISTE = [
    'Giriş belgeni ve kimliğini, resmî duyuruda yazdığı biçimde hazırla.',
    'Sınav yerine nasıl gideceğini ve yolun ne kadar süreceğini bir gün önceden kontrol et.',
    'Sınavda yanında neler olabileceğini resmî kılavuzdan oku; sabah yeni bir şey öğrenmeye çalışma.',
    'Çantanı bir gece önce hazırla; sabah yalnız çıkmak kalsın.',
    'Hafif bir kahvaltı yap, su al ve erken çık.'
  ];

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
    var adres = resmiAdres();
    var kart = ui.kart('Sınav sabahı için kısa liste',
      el('p', { class: 'ikincil' }, 'Genel hatırlatmalardır. Geçerli kurallar için resmî duyuruyu esas al.'),
      el('ul', { class: 'sh-liste' }, LISTE.map(function (m, i) {
        var kutu = el('input', { type: 'checkbox', id: 'shl' + i });
        return el('li', el('label', { for: 'shl' + i }, kutu, el('span', m)));
      })));
    if (adres) kart.appendChild(el('p', el('a', { href: adres, target: '_blank', rel: 'noopener noreferrer' }, 'Resmî sınav kılavuzu ve kuralları (yeni sekmede açılır)')));
    else kart.appendChild(el('p', { class: 'ikincil' }, 'Bu sınav için resmî kılavuz bağlantısı elimizde yok; kurumun resmî duyurusuna bak.'));
    return kart;
  }

  function ciz(kap) {
    var t = siradaki(), gun = kalanGun();
    var ust = el('section', { class: 'kart' + (gun !== null && gun <= 7 ? ' vurgu' : '') }, el('h2', { class: 'kart-baslik' }, 'Sınavına kalan'));
    if (gun === null) ust.appendChild(el('p', 'Sınav tarihin henüz belli değil. Takvim ekranından sınavını seçince burada kalan gün görünür.'));
    else ust.appendChild(el('p', (t.ad ? t.ad + ': ' : '') + (gun === 0 ? 'sınav bugün.' : gun + ' gün kaldı.') + (gun <= 7 ? ' Sınav haftasındasın; yeni bir şeye girmek yerine pekiştirmenin zamanı.' : '')));
    kap.appendChild(el('p', { class: 'gu-giris' }, 'Sınav öncesi için sade öneriler. Hepsi isteğe bağlı; yalnız sana yarayanı al.'));
    kap.appendChild(el('div', { class: 'izgara iki' },
      el('div', { class: 'yigin genis' }, ust, oneriKart(gun), uykuKart()),
      el('div', { class: 'yigin genis' }, kaygiKart(), listeKart(),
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
    return el('div', { class: 'liste b-sinavsatir' }, ui.satir({ simge: 'ay', baslik: 'Sınav kaygısı ve uyku', alt: 'Sınav haftası önerileri, kaygını yazma, sınav sabahı listesi', tikla: function () { CM.ekran.git('sinavhaftasi'); } }));
  }

  CM.sinavHaftasi = { bugunKart: bugunKart, kalan: kalanGun };
  CM.ekran.kaydet({ kod: 'sinavhaftasi', ad: 'Sınav haftası ve uyku', kisaAd: 'Sınav haftası', simge: 'ay', sira: 155, grup: 'daha', ciz: ciz });
})();
