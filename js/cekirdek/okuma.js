/* Masadayım · "Okumalar" (24.12): veli ve öğretmen masasında AYNI kod. İki dakikalık okumalar (veri/okumalar.json) ve resmî, ücretsiz kaynakların adları.
   CM.okuma.kur(s) → { bugunKarti() → öğe · ekran(kap, param) }      s: kendim.js'in başındaki ortak seçenekler · dene? {ad, tikla(okuma)} · bizeYaz? işlev
   Kayıt yalnız "Sakla"dır: kendim.yildiz ['V3', …]. Okundu işareti, okunan sayısı, öneri sırası YOKTUR; sıra sabittir, kişi kendi seçer.
   Metinler bağımsız denetimden geçmiştir (KISA_OKUMALAR_23-12.json); burada değiştirilmez, olduğu gibi gösterilir. */
(function () {
  'use strict';
  var w = window, CM = w.CM = w.CM || {};
  var ui = CM.ui, KN = CM.kendim;
  if (!ui || !KN || CM.okuma) return;
  var el = ui.el, T = ui.tarih, O = KN.ortak, S = KN.SINIR;

  var KAYNAK = {
    veli: [['MEB Aile Okulu', 'Millî Eğitim Bakanlığının aileler için hazırladığı videolar.'], ['HEMBA', 'Halk eğitiminin uzaktan eğitim adresi; e-Devlet girişi ister.'], ['Halk Eğitimi Merkezi', 'İlçenizde yüz yüze öğrenme olanağı.'], ['e-Okul Veli Bilgilendirme Sistemi', 'Not, devamsızlık ve yazılı tarihleri okulun kendi kaydından burada görünür.']],
    ogretmen: [['ÖBA', 'Öğretmen Bilişim Ağı; hizmet içi eğitimler.'], ['EBA', 'Eğitim Bilişim Ağı; derste kullanılacak içerikler.'], ['MEB örnek soruları', 'Bakanlığın sınavlar için yayımladığı örnek sorular.'], ['HEMBA', 'Halk eğitiminin uzaktan eğitim adresi; e-Devlet girişi ister.']]
  };

  var veri = null, soz = null, hata = false;
  function temizle(j) {
    var ALAN = ['kod', 'baslik', 'metin', 'ornek', 'adim', 'kaynak_ad', 'kaynak_yil', 'kaynak_url'];
    return O.dizi(j && j.okumalar).filter(function (o) { return O.nesne(o) && ALAN.slice(0, 3).every(function (a) { return typeof o[a] === 'string' && o[a]; }); });
  }
  function yukle() {
    if (!soz) soz = (w.fetch ? w.fetch((CM.KOK || '../') + 'veri/okumalar.json').then(function (r) { if (!r.ok) throw new Error('okumalar'); return r.json(); }) : Promise.reject(new Error('yok')))
      .then(function (j) { veri = temizle(j); hata = !veri.length; return veri; }, function () { hata = true; soz = null; return null; });
    return soz;
  }

  function kur(s) {
    var rol = s.rol === 'ogretmen' ? 'ogretmen' : 'veli', P = O.depo(s), Z = O.duzenek(), suz = 'hepsi', acik = null;
    function git(kod, param) { if (s.git) s.git(kod, param); }
    function liste() { return (veri || []).filter(function (o) { return !o.kitle || o.kitle === rol; }); }
    function bul(kod) { return liste().filter(function (o) { return o.kod === kod; })[0] || null; }
    function sakli(kod) { return P.oku().yildiz.indexOf(kod) >= 0; }
    function sakla(o) {
      return P.yaz(function (k) { var i = k.yildiz.indexOf(o.kod); if (i >= 0) { k.yildiz.splice(i, 1); return 'cikti'; } if (k.yildiz.length >= S.yildiz) return 'dolu'; k.yildiz.push(o.kod); return 'girdi'; })
        .then(function (c) { if (!c.tamam) ui.bildir(O.DEGISMEDI, { tur: 'uyari' }); Z.yenile(); });
    }
    function saklaDugme(o) {
      var b = sakli(o.kod), d = O.dgm('sakla-' + o.kod, b ? 'Saklandı' : 'Sakla', { tur: 'sade', simge: 'yildiz', sinif: 'kn-sakla' + (b ? ' secili' : ''), etiket: '“' + o.baslik + '” ' + (b ? 'saklandı; saklananlardan çıkar' : 'okumasını sakla'), tikla: function () { sakla(o); } });
      d.setAttribute('aria-pressed', b ? 'true' : 'false');
      return d;
    }
    function cek(kok) { if (!veri && !hata) yukle().then(function () { if (kok.isConnected || !veri) Z.yenile(); else setTimeout(function () { Z.yenile(); }, 0); }); }

    /* Bugün'deki kart: gün içinde aynı okuma, ertesi gün sıradaki. Dosya okunamazsa kart hiç görünmez. */
    function bugunKarti() {
      return Z.bagla('kn-bugun', function (kok) {
        var L = liste(); kok.hidden = !L.length; if (!L.length) { cek(kok); return; }
        var o = L[Math.abs(T.gunFark(T.bugun(), '2026-01-01')) % L.length];
        kok.appendChild(O.kart('Bugünün okuması', 'kn-okuma', el('div', { class: 'kart-ust' }, ui.baslik('kitap', 'Bugünün okuması'), ui.rozet('İki dakika')),
          el('p', { class: 'kn-okuma-ad' }, o.baslik), el('p', { class: 'kn-kirp3' }, o.metin),
          O.dugmeler(ui.dugme('Oku', { simge: 'oksag', etiket: 'Oku: ' + o.baslik, tikla: function () { git('okumalar', o.kod); } }), saklaDugme(o))));
      });
    }

    function kaynakSatir(o) {
      var ad = o.kaynak_ad + (o.kaynak_yil ? ' (' + o.kaynak_yil + ')' : '');
      return el('p', { class: 'kn-kaynak' }, ui.simge('kaynak', { boyut: 18 }), el('span', 'Kaynak: ', /^https:\/\//.test(o.kaynak_url || '') ? el('a', { href: o.kaynak_url, target: '_blank', rel: 'noopener noreferrer' }, ad, el('span', { class: 'gizli' }, ' (yeni sekmede açılır)')) : ad));
    }
    function okumaSayfasi(kok, o) {
      var L = liste(), i = L.indexOf(o), once = L[i - 1], sonra = L[i + 1];
      kok.appendChild(el('div', { class: 'yigin' }, el('div', { class: 'kn-geri' }, ui.dugme('Bütün okumalar', { tur: 'sade', simge: 'oksol', tikla: function () { git('okumalar'); } })),
        O.ikiSutun([el('article', { class: 'kart kn-yazi', 'aria-label': o.baslik }, el('div', { class: 'kart-ust' }, O.bas('kitap', o.baslik), saklaDugme(o)),
          el('div', { class: 'kn-yazi-iki' }, el('p', { class: 'kn-yazi-metin' }, o.metin), o.ornek || o.adim ? el('div', { class: 'yigin' },
          o.ornek ? el('div', { class: 'kn-yazi-kutu' }, el('h3', 'Örnek'), el('p', o.ornek)) : null,
          o.adim ? el('div', { class: 'kn-yazi-kutu vurgulu' }, el('h3', 'Küçük bir adım'), el('p', o.adim)) : null) : null),
          kaynakSatir(o),
          O.dugmeler(s.dene && s.dene.tikla ? ui.dugme(s.dene.ad || 'Derste deneyeceğim', { tur: 'ana', simge: 'bayrak', tikla: function () { s.dene.tikla(JSON.parse(JSON.stringify(o))); } }) : null)),
        once || sonra ? O.kart('Sıradaki okumalar', '', ui.baslik('liste', 'Sıradaki okumalar'), el('div', { class: 'liste kn-okuma-iki' }, [sonra, once].filter(Boolean).map(function (x) { return satir(x); }))) : null], [], yanlisKarti())));
    }
    function satir(o, uzun) { var b = sakli(o.kod); return ui.satir({ simge: b ? ui.simge('yildiz', { sinif: 'kn-dolu' }) : 'kitap', baslik: o.baslik, alt: uzun ? el('span', { class: 'kn-iki-satir' }, (b ? 'Sakladınız · ' : '') + o.metin) : b ? 'Sakladınız' : null, tikla: function () { git('okumalar', o.kod); } }); }
    function yanlisKarti() {
      return typeof s.bizeYaz !== 'function' ? null : el('div', { class: 'kn-yanlis' }, el('span', 'Bir okumada yanlış mı var?'), ui.dugme('Bize yazın', { tur: 'sade', simge: 'zarf', tikla: function () { s.bizeYaz(); } }));
    }
    function listeSayfasi(kok) {
      var L = liste(), Y = L.filter(function (o) { return sakli(o.kod); });
      if (!L.length) {
        kok.appendChild(O.kart('Okumalar', '', O.bas('okuma', 'Okumalar'), el('p', { role: 'status' }, hata ? 'Okumalar açılamadı. Bağlantınız varken yeniden deneyin.' : 'Okumalar hazırlanıyor…'), hata ? O.dugmeler(O.dgm('yeniden', 'Yeniden dene', { simge: 'tekrar', tikla: function () { hata = false; Z.yenile(); } })) : null));
        cek(kok); return;
      }
      if (suz === 'sakli' && !Y.length) suz = 'hepsi';
      kok.appendChild(O.ikiSutun([O.kart('İki dakikalık okumalar', '', O.bas('okuma', 'İki dakikalık okumalar'), el('p', 'Her biri bir fikir, bir örnek ve küçük bir adım.'),
          Y.length ? ui.cipSecim({ etiket: 'Hangi okumalar', secili: suz, secenekler: [['hepsi', 'Hepsi'], ['sakli', 'Sakladıklarım']], degisti: function (v) { suz = v; Z.yenile(); } }) : null,
          el('div', { class: 'liste kn-okuma-iki' }, (suz === 'sakli' ? Y : L).map(function (o) { return satir(o, true); }))),
      O.kart('Resmî kaynaklar', '', ui.baslik('bina', 'Resmî, ücretsiz kaynaklar'), el('dl', { class: 'kn-kaynaklar' }, KAYNAK[rol].map(function (x) { return el('div', el('dt', x[0]), el('dd', x[1])); })), el('p', { class: 'ikincil' }, 'Bu kurumların bizimle bir bağı yoktur; adlarını arayarak ulaşabilirsiniz.'))], [], yanlisKarti()));
    }
    function ekran(kap, param) {
      acik = Array.isArray(param) ? param[0] : param; suz = 'hepsi';
      kap.appendChild(Z.bagla('kn-ekran', function (kok) { var o = typeof acik === 'string' ? bul(acik) : null; if (o) okumaSayfasi(kok, o); else listeSayfasi(kok); }));
    }
    return { bugunKarti: bugunKarti, ekran: ekran };
  }
  CM.okuma = { kur: kur, yukle: yukle, _temizle: temizle };
})();
