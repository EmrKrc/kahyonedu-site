/* Masadayım · öğretmen masası · "Bugün" (#/, 24.12). Öğretmenin günü: dünden kalan ilk iş, bugünkü dersler ve sıradaki konu, dersten çıkınca tek dokunuşla defter satırı,
   yarın ilk iş; yanında sınıflardan gelenler, süren deneme ve kendisi için bugünkü adım.
   Kayıt: ogr_ek['.ayar'].yarin (biçim: js/ogretmen/kayit.js). Bildirim, seri, puan ve öğrenci listesi yoktur; boş günde yalnız gerekli kartlar görünür.
   CM.ogrBugun(B, P, D, X) → { ekran(kap) }   B: ogretmen.js köprüsü · P: ders programı · D: ders defteri · X: derste denediğim */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {}, ui = CM.ui, KY = CM.ogrKayit;
  if (!ui || !KY || CM.ogrBugun) return;
  var el = ui.el, T = ui.tarih, V = CM.veri;
  function ikincil(m) { return el('span', { class: 'ikincil' }, m); }

  CM.ogrBugun = function (B, P, D, X) {
    var yarinDuzen = false;      // "Yarın ilk işim" düzeltme alanı açık mı (kayıt değil)
    function yarinlar() { return KY.temizListe('yarin', B.al('yarin', [])); }

    /* ---------- ilk açılış ---------- */
    function secenek(kod, simge, ad, alt) {
      return el('button', { type: 'button', class: 'ob-tur', onclick: function () { B.turYaz(kod).then(function () { B.ciz('.ob-ilk-ana'); }); } },
        el('span', { class: 'daha-simge' }, ui.simge(simge, { boyut: 28 })), el('b', ad), ikincil(alt));
    }
    function ilkAcilis(kap) {
      var tur = B.tur(), k;
      kap.appendChild(el('div', { class: 'b-selam' }, el('h2', 'Hoş geldiniz'), el('p', 'Ders programınız, defteriniz ve kendiniz için küçük bir köşe.')));
      if (!tur) {
        k = el('section', { class: 'kart vurgu ob-ilk', 'aria-label': 'Nasıl ders veriyorsunuz?' }, el('h2', { class: 'kart-baslik' }, 'Nasıl ders veriyorsunuz?'),
          el('div', { class: 'ob-turler' }, secenek('sinif', 'kisi', 'Sınıfım var', 'Okul ya da kursta bir ya da daha çok sınıf'), secenek('ozel', 'kitap', 'Tek tek ders veriyorum', 'Özel ders; her öğrenciyle ayrı ders')),
          ikincil('Yalnız ekranın düzenini değiştirir. Sonra “Ayarlar ve yedek”ten değiştirebilirsiniz.'));
      } else {
        k = el('section', { class: 'kart vurgu ob-ilk', 'aria-label': 'Hoş geldiniz' }, ui.baslik('takvim', 'Önce haftalık programınızı kurun; 2 dakika sürer.'),
          el('p', 'Her sabah bugünkü derslerinizi ve sıradaki konuyu burada görürsünüz.'),
          el('div', { class: 'dugmeler' }, ui.dugme('Programımı kur', { tur: 'ana', simge: 'takvim', sinif: 'ob-ilk-ana', tikla: function () { B.git('program'); } })),
          CM.kendim ? el('div', { class: 'ob-ayrac' }, el('p', 'Kendiniz için bir yol da seçebilirsiniz.'), el('div', { class: 'dugmeler' }, ui.dugme('Bir yol seç', { simge: 'filiz', tikla: function () { B.git('kendim', 'yeni'); } }))) : null);
      }
      kap.appendChild(k);
      kap.appendChild(el('section', { class: 'kart sakin ob-ilk-yan' }, el('p', el('b', B.ozelMi() ? 'Öğrenciniz Masadayım mı kullanıyor?' : 'Öğrencileriniz Masadayım mı kullanıyor?'), B.ozelMi() ? ' Haftalık özetini kendi isteğiyle gönderir; burada okursunuz.' : ' Haftalık özetlerini kendi istekleriyle gönderirler; sınıf açınca bir arada görürsünüz.'),
        el('div', { class: 'dugmeler' }, ui.dugme(B.ozelMi() ? 'İlk öğrencimi ekle' : 'Sınıf oluştur', { simge: 'arti', tikla: function () { B.git('siniflar'); } }),
          el('a', { class: 'dugme sade', href: '#/ornek' }, ui.simge('goz', { boyut: 20 }), 'Örneğe bak'),
          ui.dugme('Yedekten geri yükle', { tur: 'sade', simge: 'yukle', tikla: B.geriYukle })),
        ikincil('Ücretsiz ve reklamsız. Hesap yok; ' + (CM.ROL_ESITLE === false ? '' : 'siz cihaz bağlamadıkça ') + 'kayıtlarınız yalnız bu cihazda durur.')));
    }

    /* ---------- üst satırlar ---------- */
    function selam() {
      var s = new Date().getHours(), m = s >= 5 && s < 11 ? 'Günaydın' : s >= 11 && s < 18 ? 'İyi günler' : s >= 18 && s < 23 ? 'İyi akşamlar' : 'İyi geceler';
      return el('div', { class: 'b-selam' }, el('h2', m), el('p', T.trTarih(T.bugun(), { yil: true, gun: true })));
    }
    function kayitSatiri() {
      var son = B.sonYedek(), kac;
      if (B.ornekMi()) return null;
      kac = son ? T.gunFark(T.bugun(), son) : null;
      return el('div', { class: 'b-kayit', role: 'group', 'aria-label': 'Kayıtlarınızın durumu' },
        el('p', { class: 'ikincil' }, (CM.rolCihaz && CM.rolCihaz.bagliMi() ? 'Cihazlarınız bağlı. ' : 'Kayıtlar bu cihazda. ') + (kac === null ? 'Henüz yedek yok.' : kac <= 0 ? 'Son yedek bugün alındı.' : kac === 1 ? 'Son yedek dün alındı.' : 'Son yedek ' + kac + '\u00a0gün önce.')),
        kac === null || kac >= 30 ? ui.dugme('Yedek al', { tur: 'sade', simge: 'indir', tikla: B.yedekAl }) : null);
    }
    function ilkIsKart() {
      var y = KY.ilkIs(yarinlar(), T.bugun());
      if (!y) return null;
      return el('section', { class: 'kart vurgu ob-ilkis', 'aria-label': 'Bugün ilk işim' }, el('div', { class: 'ob-ilkis-ic' }, el('span', { class: 'daha-simge' }, ui.simge('bayrak', { boyut: 24 })),
        el('div', { class: 'ob-ilkis-metin' }, el('h2', { class: 'kart-baslik' }, 'Bugün ilk işim'), el('p', y.metin)),
        ui.dugme('Tamam', { tur: 'ikinci', simge: 'tik', etiket: 'İlk işim tamam', tikla: function () {
          B.kaydet(function (a) { (a.yarin || []).forEach(function (x) { if (x && x.id === y.id) x.bitti = 1; }); }, 'Tamamlandı.', function (a) { (a.yarin || []).forEach(function (x) { if (x && x.id === y.id) delete x.bitti; }); });
        } })));
    }

    /* ---------- bugünkü dersler ---------- */
    function siradaSatir(blok, D_, g) {
      var s = KY.siradaki(KY.gruptan(D_, blok.ders).filter(function (x) { return x.g < g || (x.g === g && !blok.L.some(function (p) { return p.id === x.pid; })); })[0]);
      return s;
    }
    function dersSatiri(blok, D_, g, durum) {
      var yz = KY.yazilan(D_, blok, g), s = yz ? null : siradaSatir(blok, D_, g), basladi = blok.bas <= T.saat(), oz = B.ozetSatiri(blok.ders), tk = B.takildi(blok.ders), ad = P.baslik(blok.ders);
      var govde = el('div', { class: 'ob-ders-govde' }, el('div', { class: 'ob-ders-ust' }, el('b', { class: 'ob-ders-ad' }, ad),
        yz ? D.durum(yz) : durum === 'simdi' ? ui.rozet('Şimdi', 'iyi') : durum === 'sirada' ? ui.rozet('Sıradaki', 'mavi') : null));
      if (yz) {
        govde.appendChild(el('p', yz.ne ? 'İşlendi: ' + yz.ne : 'Sonraki derse: ' + yz.sonra));
        if (yz.ne && yz.sonra) govde.appendChild(el('p', { class: 'ikincil' }, 'Sonraki derse: ' + yz.sonra));
      } else if (s) govde.appendChild(el('p', { class: 'ob-konu' }, el('span', { class: 'ikincil' }, s.yarim && !s.kayit.sonra ? 'Yarım kalan konu: ' : 'Sıradaki konu: '), s.metin));
      if (!yz && s && s.kayit.hazirla && !B.ozelMi()) govde.appendChild(el('p', { class: 'ikincil' }, 'Hazırlanacak: ' + s.kayit.hazirla));
      if (!yz && s && s.kayit.hazirla && B.ozelMi()) govde.appendChild(el('p', { class: 'ikincil' }, 'Verilen çalışma: ' + s.kayit.hazirla));
      if (oz) govde.appendChild(el('p', { class: 'ikincil' }, oz + (tk ? ' · ' + tk : '')));
      govde.appendChild(el('div', { class: 'dugmeler' }, yz ? [
        !yz.bitti && D.kaydirilir(yz) ? ui.dugme('Sonraki derse kaydır', { simge: 'oksag', etiket: ad + ': yarım kalanı sonraki derse kaydır', tikla: function () { D.kaydir(yz); } }) : null,
        ui.dugme('Düzelt', { tur: 'sade', simge: 'kalem', etiket: ad + ' defter satırını düzelt', tikla: function () { D.form({ kayit: yz }); } })] : [
        basladi && s ? ui.dugme('İşlendi', { tur: 'ikinci', simge: 'tik', etiket: ad + ': “' + s.metin + '” işlendi, deftere yaz', tikla: function () { D.hizli(blok, g, true); } }) : null,
        basladi && s ? ui.dugme('Yarım kaldı', { tur: 'ikinci', etiket: ad + ': “' + s.metin + '” yarım kaldı, deftere yaz', tikla: function () { D.hizli(blok, g, false); } }) : null,
        !basladi ? null : ui.dugme('Deftere yaz', { tur: !s ? 'ikinci' : 'sade', simge: 'kalem', etiket: ad + ': deftere yaz', tikla: function () { D.form({ blok: blok, g: g }); } })]));
      return el('li', { class: 'ob-ders' + (durum ? ' ' + durum : '') + (yz ? ' yazildi' : '') }, el('div', { class: 'ob-saat' }, el('b', CM.ogrProgram.nokta(blok.bas)), ikincil(CM.ogrProgram.nokta(blok.bit))), govde);
    }
    function sonrakiMetin(PR, H) {
      var t = KY.sonrakiDers(PR, H, T.bugun(), T.saat(), null);
      return t ? el('p', { class: 'dft-gelecek' }, ui.simge('takvim', { boyut: 20 }), el('span', 'Sıradaki ders: ' + D.dersZamani(t) + ' · ' + P.baslik(t.blok.ders))) : null;
    }
    function derslerKart(PR, H, D_) {
      var g = T.bugun(), s = T.saat(), t = KY.tatilde(H, g), L = KY.blokla(KY.gunDersleri(PR, g)), k = el('section', { class: 'kart ob-dersler' }), sirada, kalan;
      if (!PR.length) {
        k.appendChild(ui.baslik('takvim', 'Bugünkü derslerim'));
        k.appendChild(el('p', 'Haftalık programınızı bir kez kurun; dersleriniz her gün burada hazır olsun.'));
        k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Programımı kur', { tur: 'ana', tikla: function () { B.git('program'); } })));
        return k;
      }
      if (t || !L.length) {
        k.classList.add('ob-bosgun');
        k.appendChild(ui.baslik('gunes', t ? 'Bugün tatil' + (t.ad ? ': ' + t.ad : '') : 'Bugün ders yok'));
        if (t && L.length) k.appendChild(el('p', { class: 'ikincil' }, 'İşaretlediğiniz tatil günü olduğu için ' + L.length + '\u00a0ders gösterilmiyor.'));
        k.appendChild(sonrakiMetin(PR, H) || el('p', 'Programınızda yaklaşan ders yok.'));
        k.appendChild(el('div', { class: 'dugmeler' }, t && L.length ? ui.dugme('Bugün ders var, işareti kaldır', { tur: 'sade', tikla: function () { P.tatilSil([t]); } }) : null,
          ui.dugme('Programı aç', { tur: 'sade', simge: 'takvim', tikla: function () { B.git('program'); } })));
        return k;
      }
      kalan = L.filter(function (b) { return b.bit > s; });
      sirada = L.filter(function (b) { return b.bas > s; })[0];
      k.appendChild(el('div', { class: 'kart-ust' }, ui.baslik('takvim', 'Bugünkü derslerim'), ikincil(L.length + '\u00a0ders' + (kalan.length && kalan.length < L.length ? ' · ' + kalan.length + ' kaldı' : ''))));
      if (!D_.length) k.appendChild(el('p', 'Dersten çıkınca tek satır yazın; sonraki derste sıradaki konu burada görünür.'));
      k.appendChild(el('ol', { class: 'ob-liste' }, L.map(function (b) { return dersSatiri(b, D_, g, b.bas <= s && b.bit > s ? 'simdi' : b === sirada ? 'sirada' : b.bit <= s ? 'gecti' : ''); })));
      if (!kalan.length) { var n = sonrakiMetin(PR, H); if (n) k.appendChild(n); }
      return k;
    }
    /* "Şimdi / Sıradaki" işareti dakika geçtikçe doğru kalsın: yalnız işaret değişecekse ve kişi bir şey yazmıyorsa ekran yeniden çizilir. */
    function saatImzasi() { var s = T.saat(); return KY.blokla(KY.gunDersleri(P.liste(), T.bugun())).map(function (b) { return b.bas > s ? 0 : b.bit > s ? 1 : 2; }).join(''); }

    /* ---------- yarın ilk işim ---------- */
    function yarinKart(PR) {
      var L = yarinlar(), bu = L.filter(function (x) { return x.g === T.bugun(); }).pop() || null, s = T.saat();
      if (!bu && !B.ornekMi() && s < '12:00' && KY.gunDersleri(PR, T.bugun()).some(function (x) { return x.bit > s; })) return null;      // sabah ders sırasında yer tutmaz; gün sonunda gelir
      var k = el('section', { class: 'kart ob-yarin' }, ui.baslik('bayrak', 'Yarın ilk işim'));
      if (bu && !yarinDuzen) {
        k.appendChild(el('p', bu.metin)); k.appendChild(ikincil('Yarın bu ekranın en üstünde durur.'));
        k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Düzelt', { tur: 'sade', simge: 'kalem', etiket: 'Yarın ilk işimi düzelt', tikla: function () { yarinDuzen = true; B.ciz('.ob-yarin input'); } }),
          ui.dugme('Sil', { tur: 'sade', etiket: 'Yarın ilk işimi sil', tikla: function () { B.kaydet(function (a) { a.yarin = (a.yarin || []).filter(function (x) { return !x || x.id !== bu.id; }); }, 'Silindi.', function (a) { if (!Array.isArray(a.yarin)) a.yarin = []; a.yarin.push(bu); }); } })));
        return k;
      }
      var g = ui.girdi({ en: KY.BOY.yarin, deger: bu ? bu.metin : '', yer: B.ozelMi() ? 'ör. Test kitabını götür' : 'ör. Kâğıtları çoğalt', autocomplete: 'off', 'aria-label': 'Yarın ilk işim' }), uyari = el('p', { class: 'uyari-satir', role: 'alert' });
      function yaz(e) {
        var m = KY.kirp(g.value, KY.BOY.yarin);
        if (e) e.preventDefault();
        if (!m) { uyari.textContent = 'Önce tek satır yazın.'; g.focus(); return; }
        if (!bu && L.length >= KY.EN.yarin) {      // hiçbir satır kendiliğinden silinmez; öğretmen isterse eskilerini kendisi siler
          ui.onayla({ siz: true, baslik: 'Yer kalmadı', metin: 'En çok ' + KY.EN.yarin + '\u00a0satır saklanır. Bir aydan eski satırlar silinsin mi? Yazdığınız bu satır yerinde duruyor.', evet: 'Eskileri sil', hayir: 'Vazgeç' }).then(function (t) {
            if (t) B.degistir(function (a) { var s = T.ekle(T.bugun(), -30); a.yarin = (a.yarin || []).filter(function (x) { return x && x.g >= s; }); }).then(function () { yaz(); });
          });
          return;
        }
        yarinDuzen = false;
        B.kaydet(function (a) {
          if (!Array.isArray(a.yarin)) a.yarin = [];
          var x = a.yarin.filter(function (y) { return y && y.g === T.bugun(); }).pop();
          if (x) { x.metin = m; delete x.bitti; } else a.yarin.push({ id: V.kimlik(), g: T.bugun(), metin: m });
        }, 'Yazıldı.');
      }
      k.appendChild(el('form', { class: 'ob-yarin-form', onsubmit: yaz }, g, el('button', { type: 'submit', class: 'dugme ikinci' }, 'Kaydet')));
      k.appendChild(uyari);
      return k;
    }

    /* ---------- sağ sütun ---------- */
    function siniflarKart() {
      var L = B.siniflar(), k, z;
      if (!L.length) return el('section', { class: 'kart sakin ob-sinif' }, ui.davet({ simge: 'kisi', metin: B.ozelMi() ? 'Öğrencileriniz isterse haftalık özetini sizinle paylaşır.' : 'Öğrencileriniz isterse haftalık özetlerini sizinle paylaşır.', eylem: { ad: B.ozelMi() ? 'İlk öğrencimi ekle' : 'Sınıf oluştur', tikla: function () { B.git('siniflar'); } } }));
      k = el('section', { class: 'kart ob-sinif' }, el('div', { class: 'kart-ust' }, ui.baslik('kisi', B.sinifSozu()), L.length > 4 ? el('a', { class: 'dugme sade', href: B.adres('siniflar') }, 'Hepsi') : null));
      k.appendChild(el('div', { class: 'liste' }, B.ozelMi() ? ozelSatirlar(L) : L.slice(0, 4).map(function (s) {
        return el('a', { class: 'satir', href: B.sinifAdres(s.id) }, el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, s.ad), el('span', { class: 'satir-alt' }, B.gelenYazi(s))), ui.simge('oksag', { boyut: 20 }));
      })));
      z = B.ozelMi() ? null : B.ortakKonu(true);
      if (z) k.appendChild(el('div', { class: 'ob-ortak' }, el('p', el('b', z.s.ad + ': '), z.cumle), el('div', { class: 'dugmeler' }, ui.dugme('Ek çalışma öner', { simge: 'odev', etiket: z.konu + ' için ek çalışma öner', tikla: function () { B.konudanOdev(z.s, z.konu); } }))));
      return k;
    }
    function ozelSatirlar(L) {
      var O = [];
      L.forEach(function (s) { s.ogrenciler.forEach(function (o) { O.push({ s: s, o: o, z: B.sonOzetZamani(o) }); }); });
      O.sort(function (a, b) { return b.z - a.z; });
      if (!O.length) return el('p', { class: 'ob-bosluk' }, 'Henüz öğrenci yok. Özetini göndermek öğrencinin kararıdır.');
      return O.slice(0, 5).map(function (x) {
        return el('a', { class: 'satir', href: B.sinifAdres(x.s.id, 'o', x.o.kimlik) }, el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, B.gorunenAd(x.o)), el('span', { class: 'satir-alt' }, B.ogrSatiri(x.o))), ui.simge('oksag', { boyut: 20 }));
      });
    }
    function haftaKart() {
      var gun = KY.gunNo(T.bugun()), hb = T.haftaBasi(), H = B.al('hafta', []);
      if (!CM.kendim || gun < 5 || (Array.isArray(H) && H.some(function (x) { return x && x.id === hb && (x.tek || x.iyi || x.degis); }))) return null;
      return el('section', { class: 'kart vurgu ob-hafta', 'aria-label': 'Haftalık bakışım' }, ui.baslik('grafik', 'Haftalık bakışım'), el('p', 'Üç kısa soruyla haftanıza bakın; birkaç dakika sürer.'),
        el('div', { class: 'dugmeler' }, ui.dugme('Haftama bak', { tur: 'ana', tikla: function () { B.git('haftam'); } })));
    }
    function yaklasanKart(N) {
      var L = N && N.yaklasan ? N.yaklasan(21) : [];
      if (!Array.isArray(L) || !L.length) return null;
      return el('section', { class: 'kart ob-yaklasan', 'aria-label': 'Yaklaşan tarihler' }, el('div', { class: 'kart-ust' }, ui.baslik('takvim', 'Yaklaşan'), el('a', { class: 'dugme sade', href: B.adres('takvim') }, 'Takvimi aç')),
        el('ul', { class: 'liste' }, L.slice(0, 3).map(function (x) { var f = T.gunFark(x.t, T.bugun()); return el('li', { class: 'ogr-satir' }, el('span', { class: 'ogr-satir-ad' }, x.ad), ikincil(T.trTarih(x.t, { yil: true, gun: true }) + ' · ' + (f <= 0 ? 'bugün' : f === 1 ? 'yarın' : f + '\u00a0gün var'))); })));
    }

    function ekran(kap, param, b) {
      if (!b || !b.yeniden) yarinDuzen = false;
      if (B.ilkMi()) { var w = el('div', { class: 'ob-karsilama' }); kap.appendChild(w); ilkAcilis(w); return; }
      var PR = P.liste(), H = P.tatiller(), D_ = D.liste(), M = B.moduller(), sol = el('div', { class: 'bugun-kol' }), sag = el('div', { class: 'bugun-kol' }), imza = saatImzasi();
      function koy(kol, x, sinif) { if (x) { if (sinif) x.classList.add(sinif); kol.appendChild(x); } }
      kap.appendChild(el('div', { class: 'bugun ogr-bugun' }, selam(), kayitSatiri(), sol, sag));
      (B.uyariKartlari() || []).forEach(function (x) { koy(sol, x, 'ob-uyari'); });
      koy(sol, ilkIsKart());
      koy(sol, derslerKart(PR, H, D_));
      koy(sol, yarinKart(PR));
      koy(sag, haftaKart());
      koy(sag, siniflarKart());
      B.parca(function () { koy(sag, X ? X.bugunKart() : null); });
      B.parca(function () { if (M.K) { var kk = el('div', { class: 'ob-kendim' }); koy(sol, kk); kk.appendChild(M.K.bugunKarti()); } });
      B.parca(function () { if (M.N && M.N.bugunKarti) koy(sag, M.N.bugunKarti(), 'ob-soru'); koy(sag, yaklasanKart(M.N)); });
      B.parca(function () { if (M.O) { var ok = el('div', { class: 'ob-okuma' }); koy(sag, ok); ok.appendChild(M.O.bugunKarti()); } });
      B.parca(function () { koy(sag, B.yedekHatirlat(), 'ob-yedek'); });
      if (CM.soz) B.parca(function () { koy(sol, CM.soz.kap('ob-soz')); });      // günün sözü
      var z = setInterval(function () { if (!document.hidden && saatImzasi() !== imza && !B.mesgul()) B.ciz(); }, 30000);
      return function () { clearInterval(z); };
    }
    return { ekran: ekran };
  };
})();
