/* Kahyon Çalışma Masası · Yanlış defteri — "4 durak" (bugün → 1 gün → 1 hafta → 1 ay), fotoğraf, neden, tahmin.
   Kayıt (yanlislar[]): {id, tarih, ders, konu|null, neden, not, cozuldu:'ISO'|null, test?, adet?, tahminTest?, eminTest?,
     durak:{i:0..3|4, sonraki:'ISO'|null, f:{s,z,n,l}|null}   // yoksa eski kayıt: 1. durak, bugün sırada (FSRS-5, fsrs.js)
     foto?:'kimlik' (görüntü yalnız bu cihazda, CM.veri.foto), benzer?:'kaynak, sayfa', tahminSay?}
   neden:'emin' = DOĞRU yapılmış ama emin olunmamış soru: aynı duraklardan geçer; yanlış DEĞİLDİR (neden dağılımı, analiz, karne, rozet, oda kutusu saymaz; net değişmez).
   Masa soruyu çözmez, benzer soru üretmez, fotoğrafı yorumlamaz: öğrenci kendi sorusunu zamanında yeniden çözer. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav, F = CM.fsrs;
  var takip = CM.takip = CM.takip || {};
  if (!ui || !V || !S || !F || !CM.ekran) return;

  var SINIR = 4;           // günde en çok bu kadar yanlış soru öne çıkar

  function kopya(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  function yanlislar() { return V.al('yanlislar', []) || []; }
  function gunu(t) { return String(t && t.tarih || '').slice(0, 10); }
  function dersAd(kod) { return kod ? (S.dersAd(kod) || 'Ders') : 'Ders belirtilmedi'; }
  function konuAd(id) { var k = id ? S.konu(id) : null; return k ? k.ad : null; }
  function nedenAd(k) { return takip.nedenAd ? takip.nedenAd(k) : null; }
  function yenile() { CM.ekran.yenile(); }
  function baglam() { return takip.baglam ? takip.baglam() : { kalan: null, dinlenmeMi: function (iso) { return !!S.dinlenmeMi(iso); } }; }
  function planla(bugun, gun) { return takip.hesap ? takip.hesap.tarih(bugun, gun, baglam()) : F.ekle(bugun, gun); }
  function gunYaz(iso) { return T.trTarih(iso, { gun: true }); }
  function yuvarla(f) { return f ? { s: Math.round(f.s * 1000) / 1000, z: Math.round(f.z * 1000) / 1000, n: f.n, l: f.l, son: f.son } : null; }
  function baslik(y) { return konuAd(y.konu) || dersAd(y.ders); }
  function eminMi(y) { return !!y && y.neden === 'emin'; }
  takip.eminMi = eminMi;

  /* ════════ fotoğraf: yalnız bu cihazda, sıkıştırılmış ════════ */
  var FOTO_SINIR = 200000;      // data: adresi en çok bu kadar karakter (yaklaşık 150 KB)
  /* Seçilen resmi en çok 1100 px'e küçültür, JPEG olarak sıkıştırır → Promise<'data:image/jpeg;base64,…'> */
  function sikistir(dosya) {
    return new Promise(function (coz, ret) {
      if (!dosya || !/^image\//.test(dosya.type || '')) return ret(new Error('tur'));
      if (dosya.size > 30 * 1024 * 1024) return ret(new Error('buyuk'));
      var fr = new FileReader();
      fr.onerror = function () { ret(new Error('okunamadi')); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { ret(new Error('okunamadi')); };
        img.onload = function () {
          try {
            var ust = 1100, d = '';
            for (var tur = 0; tur < 3; tur++, ust = Math.round(ust * 0.75)) {
              var o = Math.min(1, ust / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
              c.width = Math.max(1, Math.round(img.naturalWidth * o)); c.height = Math.max(1, Math.round(img.naturalHeight * o));
              var x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
              for (var q = 0.7; q >= 0.4; q -= 0.1) { d = c.toDataURL('image/jpeg', q); if (d.length <= FOTO_SINIR) return coz(d); }
            }
            coz(d);
          } catch (e) { ret(new Error('okunamadi')); }
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(dosya);
    });
  }
  takip.fotoSikistir = sikistir;

  /* Kayıttaki fotoğrafın küçük görünümü (dokununca büyür). Fotoğraf cihazda yoksa hiçbir şey çizilmez. */
  function fotoKutu(id, ad) {
    var kap = el('div', { class: 'tk-foto-kap' });
    if (!id || !V.foto) return kap;
    V.foto.al(id).then(function (veri) {
      if (!veri) return;
      kap.appendChild(el('button', { type: 'button', class: 'tk-foto', 'aria-label': ad + ': soru fotoğrafını büyüt', onclick: function () {
        ui.pencere({ baslik: 'Soru fotoğrafı', genis: true, icerik: [el('img', { class: 'tk-foto-buyuk', src: veri, alt: ad + ' sorusunun fotoğrafı' }),
          el('p', { class: 'ikincil' }, 'Bu fotoğraf yalnız senin cihazlarında durur; kimseyle paylaşılmaz.')], eylemler: [{ ad: 'Kapat', tur: 'ana' }] });
      } }, el('img', { src: veri, alt: ad + ' sorusunun fotoğrafı' })));
    });
    return kap;
  }
  takip.fotoKutu = fotoKutu;

  /* Kayıtsız kalan fotoğrafları siler (kayıt silinmiş, yedek geri yüklenmiş…). Yalnız sayfa açılışından sonra bir kez; yeni silinenler "Geri al" için korunur. */
  var korunan = {};
  /* Ana veri tabanı açılamadıysa (V.kalici false) ya da kayıt listesi okunmadıysa hiçbir fotoğraf silinmez; kayıtsız fotoğraf en az 7 gün yetim kaldıktan sonra silinir. */
  function fotoSupur() {
    if (!V.foto) return Promise.resolve([]);
    if (V.kalici !== true) return Promise.resolve([]);   // ana veri tabanı açılamadı: kayıtlar okunmadı, hiçbir şey silinmez
    var kullanilan = {};
    yanlislar().forEach(function (y) { if (y && y.foto) kullanilan[y.foto] = 1; });
    if (CM.dersProgrami && CM.dersProgrami.dosyaId) { var dp = CM.dersProgrami.dosyaId(); if (dp) kullanilan[dp] = 1; } // ders programı fotoğrafı da kullanılıyor
    if (CM.kaynak && CM.kaynak.fotolar) CM.kaynak.fotolar().forEach(function (id) { kullanilan[id] = 1; });   // kitap kapak ve içindekiler fotoğrafları da kullanılıyor
    if (CM.canta && CM.canta.sesId) { var ss = CM.canta.sesId(); if (ss) kullanilan[ss] = 1; }   // çantadaki ses özeti de kullanılıyor
    return V.foto.adlar().then(function (L) {
      var k = F.fotoKarar({ saglikli: true, adlar: L, kullanilan: kullanilan, korunan: korunan, yetim: V.ic('fotoYetim') || {}, bugun: T.bugun(), gun: 7 });
      V.ic('fotoYetim', k.yetim);
      k.sil.forEach(function (id) { V.foto.sil(id); });
      return k.sil;
    });
  }
  takip.fotoSupur = fotoSupur;
  setTimeout(function () { V.hazirla().then(function () { fotoSupur(); }); }, 20000);

  /* Yeni yanlış kaydı (bugün durağından başlar). alan: {ders, konu, neden, not, test?, adet?, ...} */
  takip.yeniYanlis = function (alan) {
    var k = { id: V.kimlik(), tarih: T.bugun(), cozuldu: null, durak: F.durakIlk(T.bugun()) };
    Object.keys(alan || {}).forEach(function (a) { k[a] = alan[a]; });
    return k;
  };

  /* Kayıttaki durak; sınav sınırı yüzünden sonraki:null kalmışsa ve artık yarın planlanabiliyorsa (sınav tarihi değişti ya da geçti) bugün sıraya girer. */
  function durakGuncel(y, bugun) {
    var d = F.durakAl(y, bugun);
    if (d.i < 4 && !d.sonraki && planla(bugun, 1)) return { i: d.i, sonraki: bugun, f: d.f };
    return d;
  }

  /* Bugün yeniden bakılacak yanlışlar: {liste (en çok SINIR), sirada, toplam, dinlenme} */
  takip.yanlisBugun = function () {
    var bugun = T.bugun(), c = baglam(), L = [], din = !!(c.dinlenmeMi && c.dinlenmeMi(bugun));
    yanlislar().forEach(function (y) {
      if (!y || y.cozuldu) return;
      var d = durakGuncel(y, bugun);
      if (d.i >= 4 || !d.sonraki || d.sonraki > bugun) return;
      L.push({ y: y, d: d });
    });
    L.sort(function (a, b) { return a.d.sonraki < b.d.sonraki ? -1 : a.d.sonraki > b.d.sonraki ? 1 : a.d.i - b.d.i; });
    var tavan = CM.destek && CM.destek.isTavani ? CM.destek.isTavani(SINIR) : SINIR;     // günün türüne uyar (rahat · yoğun)
    var bas = din ? [] : L.slice(0, tavan);
    return { liste: bas, sirada: din ? L : L.slice(tavan), toplam: L.length, dinlenme: din, emin: bas.filter(function (x) { return eminMi(x.y); }).length };
  };

  /* Kaydı değiştirir, "Geri al" sunar. fn(kayit) kaydı yerinde düzenler. */
  function yaz(y, fn, mesaj) {
    var eski = kopya(y);
    return V.degistir('yanlislar', function (L) { L.forEach(function (x) { if (x && x.id === y.id) fn(x); }); }, []).then(function () {
      if (mesaj) ui.bildir(mesaj, { geriAl: function () {
        V.degistir('yanlislar', function (L) { for (var i = 0; i < L.length; i++) if (L[i] && L[i].id === eski.id) L[i] = eski; }, []).then(yenile);
      } });
      yenile();
    });
  }

  /* Bir durağın sonucu: 'oku' · 1 Yine yanlış · 2 Zorlandım · 3 Çözdüm · 4 Kolaydı · 'tahmin' */
  function isle(y, sonuc, benzer, benzerKitap) {
    var bugun = T.bugun(), d = durakGuncel(y, bugun), yeni = F.durakIsle(d, sonuc, bugun, { tarih: planla }), ad = baslik(y);
    var m;
    if (yeni.bitti) m = ad + ': son kontrol tamam, kayıt kapandı.';
    else if (yeni.basaDon) m = ad + (sonuc === 'tahmin' ? ': tahminle bulunan doğru öğrenilmiş sayılmaz. ' : ': bu sefer olmadı. ') + 'Döngü baştan: bugün doğrusuna bir kez daha bak.';
    else if (yeni.ayni) m = ad + ': zor geçti, aynı durakta kalır' + (yeni.sonraki ? ' (' + gunYaz(yeni.sonraki) + ').' : '.');
    else m = ad + ': ' + (yeni.sonraki ? 'sıradaki durak ' + F.DURAK[yeni.i].ad + ', ' + gunYaz(yeni.sonraki) + '.' : 'sınavdan önce başka durak kalmadı.');
    return yaz(y, function (x) {
      x.durak = { i: yeni.i, sonraki: yeni.sonraki, f: yuvarla(yeni.f) };
      x.cozuldu = yeni.bitti ? bugun : null;
      if (sonuc === 'tahmin') x.tahminSay = (x.tahminSay || 0) + 1;
      if (benzer !== undefined) { if (benzer) x.benzer = benzer; else delete x.benzer; if (benzer && benzerKitap) x.benzerKitap = benzerKitap; else delete x.benzerKitap; }
    }, m);
  }

  function durakIzi(d) {
    return el('ol', { class: 'tk-durak', 'aria-label': 'Dört durak' }, F.DURAK.map(function (x, i) {
      var durum = i < d.i ? 'bitti' : i === d.i ? 'simdi' : '';
      return el('li', { class: durum, 'aria-current': i === d.i ? 'step' : null },
        el('span', { class: 'tk-durak-nokta', 'aria-hidden': 'true' }, i < d.i ? ui.simge('tik', { boyut: 16 }) : String(i + 1)),
        el('span', { class: 'tk-durak-ad' }, x.ad),
        el('span', { class: 'gizli' }, durum === 'bitti' ? ' tamam' : durum === 'simdi' ? ' şimdi' : ' sırada'));
    }));
  }

  function eylemAlani(y, d) {
    var ad = baslik(y), em = eminMi(y);
    if (d.i === 0) {
      var benzer = ui.girdi({ deger: y.benzer || '', en: 80, yer: 'ör. s. 34, soru 12', 'aria-label': 'Kitabından benzer soru: kaynak ve sayfa' });
      var kitapKutu = CM.kaynak ? CM.kaynak.cipler(benzer, function () { return y.ders || null; }, ', sayfa ') : null;
      if (y.benzerKitap) benzer.dataset.kitap = y.benzerKitap;
      return el('div', { class: 'yigin sik' },
        el('p', { class: 'ikincil' }, em ? 'Bugün: çözümüne bir kez daha bak; neden emin olamadığını bul.' : 'Bugün: doğru çözümü öğren, hatanın nedenini seç.'),
        ui.alan('Kitabından bu konuya benzer bir soru bul, sayfasını yaz (isteğe bağlı)', el('div', { class: 'yigin sik' }, benzer, kitapKutu), { ipucu: 'Soruyu sen seçersin; masa önermez. Sayfayı sen yaz; yarın ikisini birlikte çözersin.' }),
        ui.dugme(em ? 'Çözümüne baktım' : 'Öğrendim', { tur: 'ana', simge: 'tik', etiket: ad + (em ? ': çözümüne baktım' : ': doğrusunu öğrendim'), tikla: function () {
          var b = benzer.value.replace(/\s+/g, ' ').trim().slice(0, 80);
          isle(y, 'oku', b, CM.kaynak && CM.kaynak.kimlikOku ? CM.kaynak.kimlikOku(benzer, false) : null);
        } }));
    }
    return el('div', { class: 'yigin sik' },
      el('p', { class: 'ikincil' }, 'Bu soruyu kitaba ya da çözüme bakmadan yeniden çöz, sonra nasıl geçtiğini seç.'),
      el('div', { class: 'tk-derece', role: 'group', 'aria-label': ad + ': yeniden çözme sonucu' },
        ui.dugme(em ? 'Yapamadım' : 'Yine yanlış', { tur: 'ikinci', etiket: ad + (em ? ': bu kez yapamadım' : ': yine yanlış yaptım'), tikla: function () { isle(y, 1); } }),
        ui.dugme('Zorlandım', { tur: 'ikinci', etiket: ad + ': zorlandım', tikla: function () { isle(y, 2); } }),
        ui.dugme('Çözdüm', { tur: 'ikinci', etiket: ad + ': çözdüm', tikla: function () { isle(y, 3); } }),
        ui.dugme('Kolaydı', { tur: 'ikinci', etiket: ad + ': kolaydı', tikla: function () { isle(y, 4); } })),
      el('div', ui.dugme('Tahminle buldum', { tur: 'sade', etiket: ad + ': tahminle buldum, öğrenilmiş sayılmasın', tikla: function () { isle(y, 'tahmin'); } })));
  }

  /* "Hocaya soracağım" (dışarıdan ders varsa ders gününde hazır bekler) */
  function hocayaDugme(y, ad) {
    var D = CM.disders, var_ = D.hocayaVarMi('yanlis', y.id);
    return ui.dugme(var_ ? 'Hocaya sormayacağım' : 'Hocaya soracağım', { tur: 'sade', simge: 'kisi', etiket: ad + ': ' + (var_ ? 'hocaya sormayacağım, listeden çıkar' : 'hocaya soracağım, listeye ekle'), tikla: function () {
      D.hocayaIsaretle({ kaynak: 'yanlis', ref: y.id, ders: y.ders, konu: y.konu, metin: ad }).then(function (s) {
        ui.bildir(s === 'eklendi' ? 'Hocaya soracaklarına eklendi.' : 'Hocaya soracaklarından çıkarıldı.'); yenile();
      });
    } });
  }

  /* Bir yanlış kaydı. secenek: {eylem:true → durak eylemleri görünür} */
  function oge(y, secenek) {
    secenek = secenek || {};
    var bugun = T.bugun(), d = durakGuncel(y, bugun), ad = baslik(y), alt = [];
    if (konuAd(y.konu)) alt.push(dersAd(y.ders));
    alt.push(T.gecerli(gunu(y)) ? T.trTarih(gunu(y), { yil: gunu(y).slice(0, 4) !== bugun.slice(0, 4) }) : '');
    if (y.adet > 1) alt.push(y.adet + (eminMi(y) ? ' doğru' : ' yanlış'));
    var sira = d.sonraki ? (d.sonraki <= bugun ? 'Bugün sırada' : 'Sıradaki: ' + F.DURAK[d.i].ad + ' durağı · ' + gunYaz(d.sonraki)) : 'Sınavdan önce başka durak yok';
    /* 1.1: kartta önce yapılacak iş durur. Çözmeden önce kişinin kendi notu (doğrusu orada yazabilir) kapalıdır; öteki işler "Diğer seçenekler"dedir, hiçbiri kalkmadı. */
    var diger = el('div', { class: 'dugmeler' },
      ui.dugme(y.not ? 'Düzelt' : 'Not ekle', { tur: 'sade', simge: 'kalem', etiket: ad + ': ' + (y.not ? 'düzelt' : 'not ekle'), tikla: function () { takip.yanlisPencere(y); } }),
      CM.disders ? hocayaDugme(y, ad) : null,
      CM.arkadas && CM.arkadas.dugme ? CM.arkadas.dugme({ yanlis: y, ders: y.ders, konu: y.konu }) : null,
      ui.dugme('Artık gerek yok, kapat', { tur: 'sade', simge: 'tik', etiket: ad + ': kaydı kapat', tikla: function () {
        yaz(y, function (x) { x.cozuldu = bugun; }, ad + ' kapatıldı.');
      } }));
    return el('div', { class: 'tk-yanlis', data: { id: y.id } },
      el('div', { class: 'sira ara' }, el('h3', ad), eminMi(y) ? ui.rozet('Doğru · emin değildim', 'iyi') : ui.rozet(nedenAd(y.neden) || 'Neden yok', y.neden === 'bilgi' ? 'mavi' : 'sari')),
      el('p', { class: 'ikincil' }, alt.filter(Boolean).join(' · ')),
      !y.not ? null : secenek.eylem && d.i >= 1 ? ui.neden('', el('p', { class: 'tk-yanlis-not' }, y.not), { ad: 'Kendi notun (çözünce bak)' }) : el('p', { class: 'tk-yanlis-not' }, y.not),
      y.foto ? fotoKutu(y.foto, ad) : null,
      y.benzer && d.i >= 1 ? el('p', { class: 'ikincil' }, 'Kitabında benzer soru: ' + y.benzer) : null,
      durakIzi(d),
      secenek.eylem ? eylemAlani(y, d) : el('p', { class: 'ikincil' }, sira),
      el('div', { class: 'tk-yanlis-alt' },
        y.konu && konuAd(y.konu) && CM.ekran.var('konu') ? ui.dugme('Bu konuya bak', { tur: 'sade', simge: 'kitap', etiket: ad + ': bu konuya bak', tikla: function () { CM.ekran.git('konu', y.konu); } }) : null,
        ui.neden('', diger, { ad: 'Diğer seçenekler' })));
  }

  /* Tekrar ekranı için: bugünkü yanlışlar kartı (yoksa null) */
  takip.yanlisKart = function () {
    var r = takip.yanlisBugun();
    if (!r.toplam) return null;
    var kart = el('section', { class: 'kart', 'aria-label': 'Yanlışlarını yeniden çöz' },
      el('div', { class: 'kart-ust' }, ui.baslik('tekrar', 'Yanlışlarını yeniden çöz'), r.liste.length ? ui.rozet(r.liste.length + '\u00a0soru', 'iyi') : null));
    if (r.dinlenme) { kart.appendChild(ui.kutu('iyi', 'Bugün dinlenme günün', r.toplam + ' sorunun sırası bir sonraki çalışma gününe kaydı.')); return kart; }
    kart.appendChild(el('div', { class: 'tk-tekrar-liste' }, r.liste.map(function (x) { return oge(x.y, { eylem: true }); })));
    if (r.sirada.length) kart.appendChild(el('p', { class: 'ikincil' }, (r.sirada.length) + '\u00a0soru daha sırada; önce bunlar.'));
    return kart;
  };

  /* Pencere içi fotoğraf alanı: seçilen resim sıkıştırılıp kaydedilene kadar bellekte durur.
     → {oge, kaydet() → Promise<{id|null, sil?: eski kimlik}|false>} */
  function fotoAlani(k, hata) {
    var yeniVeri = null, kaldirildi = false, onizleme = el('div', { class: 'tk-foto-kap' });
    var girdi = el('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, tabindex: '-1', 'aria-hidden': 'true' });
    var ekleDugme = ui.dugme(k.foto ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle', { tur: 'ikinci', simge: 'arti', tikla: function () { girdi.click(); } });
    var kaldirDugme = ui.dugme('Fotoğrafı kaldır', { tur: 'sade', simge: 'cop', tikla: function () { yeniVeri = null; kaldirildi = true; ciz(); } });
    var bilgi = el('p', { class: 'ikincil', role: 'status' });
    function ciz() {
      ui.bosalt(onizleme);
      var var_ = !!yeniVeri || (!!k.foto && !kaldirildi);
      if (yeniVeri) onizleme.appendChild(el('div', { class: 'tk-foto static' }, el('img', { src: yeniVeri, alt: 'Seçtiğin soru fotoğrafı' })));
      else if (k.foto && !kaldirildi) onizleme.appendChild(fotoKutu(k.foto, 'Kayıttaki'));
      ekleDugme.lastChild.textContent = var_ ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle';
      kaldirDugme.hidden = !var_;
    }
    girdi.addEventListener('change', function () {
      var d = girdi.files && girdi.files[0]; girdi.value = '';
      if (!d) return;
      bilgi.textContent = 'Fotoğraf küçültülüyor…'; hata.textContent = '';
      sikistir(d).then(function (veri) { yeniVeri = veri; kaldirildi = false; bilgi.textContent = 'Fotoğraf hazır (' + Math.max(1, Math.round(veri.length * 0.75 / 1024)) + ' KB).'; ciz(); }, function (e) {
        bilgi.textContent = ''; hata.textContent = e && e.message === 'tur' ? 'Bu dosya bir resim değil.' : e && e.message === 'buyuk' ? 'Bu resim çok büyük; daha küçük bir fotoğraf seç.' : 'Bu fotoğraf okunamadı; başka bir tane dene.';
      });
    });
    ciz();
    return {
      oge: ui.alan('Soru fotoğrafı (isteğe bağlı)', el('div', { class: 'yigin sik' }, onizleme, el('div', { class: 'dugmeler' }, ekleDugme, kaldirDugme), girdi, bilgi),
        { ipucu: 'Fotoğraf küçültülerek saklanır; yalnız senin cihazlarında durur, kimseyle paylaşılmaz.' }),
      kaydet: function () {
        if (yeniVeri) {
          var id = V.kimlik();
          return V.foto.koy(id, yeniVeri).then(function (ok) {
            if (!ok) { hata.textContent = 'Fotoğraf saklanamadı; yer kalmamış olabilir. Fotoğrafsız kaydet ya da yer açıp yeniden dene.'; return false; }
            return { id: id, sil: k.foto || null };
          });
        }
        if (kaldirildi) return Promise.resolve({ id: null, sil: k.foto || null });
        return Promise.resolve({ id: k.foto || null, sil: null });
      }
    };
  }

  /* ════════ ekle / düzelt penceresi ════════ */
  takip.yanlisPencere = function (k) {
    var bugun = T.bugun(), yeni = !k || k.taslak === true;   // taslak: önceden doldurulmuş yeni kayıt (alıştırma sorusundan gelir)
    k = k || { ders: '', konu: '', neden: 'bilgi', not: '', tarih: bugun };
    var konu = takip.konuSecim(k.ders || '', k.konu || '');
    var ders = takip.dersSecim({ secili: k.ders || '', bosAd: 'Ders seç', degisti: function (v) { konu.dersDegisti(v); } });
    /* Teste bağlı kayıtta (yanlış sayısı / tahmin) tür değişmez; öbürlerinde "doğru ama emin değildim" de seçilebilir. */
    var emOlur = !k.test && !k.tahminTest;
    var adim = el('p', { class: 'ikincil', 'aria-live': 'polite' });   // seçilen nedenin sonraki adımı
    function adimYaz(v) { var c = takip.nedenAdim ? takip.nedenAdim(v) : ''; adim.textContent = c; adim.hidden = !c; }
    var neden = ui.cipSecim({ etiket: 'Neden', secenekler: emOlur ? takip.NEDEN.concat([['emin', 'Doğru ama emin değildim']]) : takip.NEDEN, secili: nedenAd(k.neden) || (emOlur && eminMi(k)) ? k.neden : 'bilgi', degisti: function (v) { adimYaz(v); } });
    adimYaz(neden.al());
    var not = ui.metinAlani({ deger: k.not || '', satir: 3, en: 300, yer: 'Kısa not: nerede takıldın, doğrusu neydi?' });
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    var foto = fotoAlani(k, hata);
    var eylemler = [{ ad: 'Vazgeç', tur: 'ikinci' }];
    if (!yeni) eylemler.push({ ad: 'Sil', tur: 'sade', tikla: function () {
      var yedek = kopya(k);
      if (k.foto) korunan[k.foto] = 1;
      return V.degistir('yanlislar', function (L) { for (var i = L.length - 1; i >= 0; i--) if (L[i] && L[i].id === k.id) L.splice(i, 1); }, []).then(function () {
        ui.bildir('Yanlış defteri kaydı silindi.', { geriAl: function () { V.degistir('yanlislar', function (L) { L.push(yedek); }, []).then(yenile); } });
        yenile();
      });
    } });
    eylemler.push({ ad: yeni ? 'Ekle' : 'Kaydet', tur: 'ana', tikla: function () {
      if (!ders.value) { hata.textContent = 'Önce dersi seç.'; ders.focus(); return false; }
      var v = { ders: ders.value, konu: konu.al(), neden: neden.al() || 'bilgi', not: not.value.trim().slice(0, 300) };
      hata.textContent = '';
      return foto.kaydet().then(function (f) {
        if (f === false) return false;
        v.foto = f.id;
        return V.degistir('yanlislar', function (L) {
          if (yeni) { var n = takip.yeniYanlis({ ders: v.ders, konu: v.konu, neden: v.neden, not: v.not }); if (v.foto) n.foto = v.foto; L.push(n); }
          else { V.yoksaKoy(L, k); L.forEach(function (x) { if (x && x.id === k.id) { x.ders = v.ders; x.konu = v.konu; x.neden = v.neden; x.not = v.not; if (v.foto) x.foto = v.foto; else delete x.foto; } }); }
        }, []).then(function () { if (f.sil) V.foto.sil(f.sil); });
      }).then(function (devam) {
        if (devam === false) return false;
        if (!yeni && k.test) return V.degistir('testler', function (L) { L.forEach(function (x) { if (x && x.id === k.test) x.neden = v.neden; }); }, []);
      }).then(function (devam) { if (devam === false) return false; if (yeni && typeof k.eklendi === 'function') k.eklendi(); ui.bildir(!yeni ? 'Kayıt düzeltildi.' : v.neden === 'emin' ? 'Tekrar listene girdi. Yanlış sayılmaz, netin değişmez.' : 'Yanlış defterine eklendi.'); yenile(); takip.sonra(takip.kuralTeklifi); });
    } });
    ui.pencere({
      baslik: yeni ? 'Yanlış ekle' : 'Yanlış kaydını düzelt',
      icerik: [ui.alan('Ders', ders), ui.alan('Konu (isteğe bağlı)', konu), ui.alan('Neden', neden, emOlur ? { ipucu: 'Doğru yaptın ama emin değildiysen sondakini seç: yanlış sayılmaz, netin değişmez; yalnız yeniden önüne gelir.' } : null), adim, ui.alan('Not (isteğe bağlı)', not), foto.oge, hata],
      eylemler: eylemler
    });
  };

  /* ════════ Kendi kuralın ════════
     Aynı neden aynı konuda (konu yoksa aynı derste) en az 3 kez görülünce masa "Bu üç hatada ortak olan ne?" diye sorar;
     öğrenci tek cümle kural yazar. Kural, o konunun bir sonraki test kaydından önce gösterilir.
     kurallar[]: {id, anahtar, ders, konu|null, neden, metin:'' (henüz yazılmadı) | 'tek cümle', tarih, soruldu:'ISO'} — yalnız bu cihazda. */
  var ESIK = 3;
  function kurallar() { var L = V.al('kurallar', []); return Array.isArray(L) ? L.filter(Boolean) : []; }
  function grupAnahtar(y) { return (y.konu || ('d:' + y.ders)) + '|' + y.neden; }
  function gruplar() {
    var G = {};
    yanlislar().forEach(function (y) {
      if (!y || !y.ders || !nedenAd(y.neden)) return;
      var a = grupAnahtar(y), g = G[a] || (G[a] = { anahtar: a, ders: y.ders, konu: y.konu || null, neden: y.neden, sayi: 0, kayitlar: [] });
      g.sayi += y.adet > 0 ? +y.adet : 1; g.kayitlar.push(y);
    });
    return G;
  }
  /* Kuralı henüz yazılmamış, eşiği geçen gruplar (en çok yanlışı olan önce) */
  takip.kuralAdaylari = function () {
    var K = kurallar(), yazilan = {}, G = gruplar();
    K.forEach(function (k) { if (k.metin) yazilan[k.anahtar] = 1; });
    return Object.keys(G).map(function (a) { return G[a]; }).filter(function (g) { return g.sayi >= ESIK && !yazilan[g.anahtar]; }).sort(function (a, b) { return b.sayi - a.sayi; });
  };
  /* Bir ders/konu için yazılmış kurallar (test formu ve tekrar bunu gösterir) */
  takip.kuralMetni = function (ders, konu) {
    return kurallar().filter(function (k) { return k.metin && ((konu && k.konu === konu) || (!k.konu && ders && k.ders === ders)); });
  };
  function kuralAd(g) { return (g.konu ? konuAd(g.konu) : dersAd(g.ders)) + ' · ' + (nedenAd(g.neden) || '').toLocaleLowerCase('tr'); }
  function kuralPencere(g, mevcut) {
    var metin = ui.metinAlani({ deger: mevcut ? mevcut.metin : '', satir: 3, en: 160, yer: 'Tek cümle. Örnek: İşlem yapmadan önce işaretleri bir kez daha kontrol ederim.' });
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    var L = g.kayitlar.slice().sort(function (a, b) { return gunu(b) < gunu(a) ? -1 : 1; }).slice(0, 5);
    var eylemler = [{ ad: mevcut && mevcut.metin ? 'Vazgeç' : 'Şimdi değil', tur: 'ikinci' }];
    if (mevcut && mevcut.metin) eylemler.push({ ad: 'Kuralı sil', tur: 'sade', tikla: function () {
      var yedek = kopya(mevcut);
      return V.degistir('kurallar', function (A) { for (var i = A.length - 1; i >= 0; i--) if (A[i] && A[i].id === mevcut.id) A.splice(i, 1); }, []).then(function () {
        ui.bildir('Kural silindi.', { geriAl: function () { V.degistir('kurallar', function (A) { A.push(yedek); }, []).then(yenile); } }); yenile();
      });
    } });
    eylemler.push({ ad: 'Kuralı kaydet', tur: 'ana', tikla: function () {
      var m = metin.value.replace(/\s+/g, ' ').trim().slice(0, 160);
      if (m.length < 5) { hata.textContent = 'Kuralı kısa bir cümleyle yaz.'; metin.focus(); return false; }
      return V.degistir('kurallar', function (A) {
        var e = A.filter(function (k) { return k && k.anahtar === g.anahtar; })[0];
        if (e) { e.metin = m; e.tarih = T.bugun(); } else A.push({ id: V.kimlik(), anahtar: g.anahtar, ders: g.ders, konu: g.konu, neden: g.neden, metin: m, tarih: T.bugun(), soruldu: T.bugun() });
      }, []).then(function () { ui.bildir('Kuralın kaydedildi; bu konunun bir sonraki test kaydından önce karşına çıkar.'); yenile(); });
    } });
    ui.pencere({
      baslik: 'Bu üç hatada ortak olan ne?',
      icerik: [el('p', el('b', kuralAd(g)), ' için ' + g.sayi + ' yanlışın var.'),
        el('ul', { class: 'madde-liste' }, L.map(function (y) { return el('li', ui.simge('oksag', { boyut: 18 }), el('span', T.trTarih(gunu(y)) + (y.not ? ' · ' + y.not : ''))); })),
        ui.neden('Hepsinde ortak olan neydi? Tek cümlelik bir kurala çevir.', 'Ders bilgisi değil, kendi çalışma alışkanlığın için bir kural olsun. Örnek: “Soruyu iki kez okurum.”', { ad: 'Nasıl bir kural?' }),
        ui.alan('Kendi kuralın', metin), hata],
      eylemler: eylemler
    });
  }
  /* Eşiği yeni geçen grup varsa bir kez sorar (aynı grup için tekrar açılmaz; sonradan yanlış defterinden yazılabilir). */
  takip.kuralTeklifi = function () {
    var K = kurallar(), var_ = {}; K.forEach(function (k) { var_[k.anahtar] = 1; });
    var g = takip.kuralAdaylari().filter(function (x) { return !var_[x.anahtar]; })[0];
    if (!g || ui.pencereAcik()) return;
    V.degistir('kurallar', function (A) { A.push({ id: V.kimlik(), anahtar: g.anahtar, ders: g.ders, konu: g.konu, neden: g.neden, metin: '', tarih: T.bugun(), soruldu: T.bugun() }); }, []).then(function () { kuralPencere(g, null); });
  };
  function kuralKart() {
    var Y = kurallar().filter(function (k) { return k.metin; }), A = takip.kuralAdaylari(), G = gruplar();
    if (!Y.length && !A.length) return null;
    var kart = ui.kart(ui.baslik('lamba', 'Kendi kuralların'));
    if (A.length) kart.appendChild(el('div', { class: 'liste' }, A.slice(0, 5).map(function (g) {
      return ui.satir({ simge: 'lamba', baslik: kuralAd(g), alt: g.sayi + '\u00a0kez aynı neden · kuralını yaz', etiket: kuralAd(g) + ': ortak nedeni bul, kuralını yaz', tikla: function () { kuralPencere(g, null); } });
    })));
    if (Y.length) kart.appendChild(el('div', { class: 'liste' }, Y.map(function (k) {
      var g = G[k.anahtar] || { anahtar: k.anahtar, ders: k.ders, konu: k.konu, neden: k.neden, sayi: 0, kayitlar: [] };
      return ui.satir({ simge: 'tik', baslik: '“' + k.metin + '”', alt: kuralAd(g), etiket: kuralAd(g) + ': kuralı düzelt ya da sil', tikla: function () { kuralPencere(g, k); } });
    })));
    return kart;
  }
  /* İsteğe bağlı: kaynaklı çalışma ipuçları (Dunlosky ve ark., 2013 derlemesi) */
  function ipucuKart() {
    return ui.akordeon('Çalışma ipuçları ve kaynakları', [
      el('p', 'Dunlosky ve arkadaşları (2013) on çalışma yöntemini incelemiş; yararı en iyi gösterilenler:'),
      el('ul', { class: 'madde-liste' },
        el('li', ui.simge('tik', { boyut: 18 }), el('span', el('b', 'Kendini sınamak '), '(kitaba bakmadan hatırlamaya çalışmak, soru çözmek) · yüksek fayda')),
        el('li', ui.simge('tik', { boyut: 18 }), el('span', el('b', 'Aralıklı çalışmak '), '(tekrarı günlere yaymak) · yüksek fayda')),
        el('li', ui.simge('oksag', { boyut: 18 }), el('span', el('b', 'Nedenini sorgulamak ve kendine açıklamak '), '· orta fayda')),
        el('li', ui.simge('oksag', { boyut: 18 }), el('span', el('b', 'Altını çizmek, yeniden okumak, tek başına özet çıkarmak '), '· düşük fayda'))),
      ui.neden(null, 'Dunlosky, Rawson, Marsh, Nathan, Willingham (2013), Psychological Science in the Public Interest 14(1), 4–58. Bu genel bir değerlendirmedir; her öğrenci için aynı sonucu garanti etmez. Dört durak ve tekrar ekranı bu iki yüksek yararlı fikre dayanır.', { ad: 'Kaynak' })]);
  }

  /* ════════ Yanlış defteri sekmesi ════════ */
  takip.yanlisSekme = function (kap) {
    var bugun = T.bugun(), L = yanlislar().filter(Boolean), acik = L.filter(function (k) { return !k.cozuldu; }), kapali = L.filter(function (k) { return !!k.cozuldu; });
    if (!L.length) {
      kap.appendChild(el('section', { class: 'kart' }, ui.bos({ simge: 'not', baslik: 'Yanlış defterin boş', metin: 'Yanlışını ekle; dört durakta yeniden önüne gelir: bugün, 1 gün, 1 hafta, 1 ay sonra.', eylem: { ad: 'Yanlış ekle', tikla: function () { takip.yanlisPencere(null); } } })));
      return;
    }
    function sirala(A) { return A.slice().sort(function (x, y) { return gunu(x) < gunu(y) ? 1 : gunu(x) > gunu(y) ? -1 : 0; }); }
    var r = takip.yanlisBugun(), bekleyen = acik.filter(function (y) { return !r.liste.some(function (x) { return x.y.id === y.id; }); });
    var sol = el('div', { class: 'yigin genis' }, null), sag = el('div', { class: 'yigin genis' });
    var kart = el('section', { class: 'kart', 'aria-label': 'Bugün yeniden çözülecekler' },
      el('div', { class: 'kart-ust' }, ui.baslik('hedef', 'Bugün sırada'), ui.rozet(r.liste.length + '\u00a0soru', r.liste.length ? 'iyi' : '')));
    if (r.dinlenme) kart.appendChild(ui.kutu('iyi', 'Bugün dinlenme günün', 'Yanlışların sırası bir sonraki çalışma gününe kaydı.'));
    else if (r.liste.length) kart.appendChild(el('div', { class: 'tk-tekrar-liste' }, r.liste.map(function (x) { return oge(x.y, { eylem: true }); })));
    else kart.appendChild(ui.davet({ simge: 'tik', metin: acik.length ? 'Bugün yeniden bakılacak yanlış yok.' : 'Açık kayıt kalmadı. Yeni yanlışlar test kaydından sonra buraya düşer.' }));
    kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Yanlış ekle', { tur: 'ikinci', simge: 'arti', tikla: function () { takip.yanlisPencere(null); } }), CM.arkadas && CM.arkadas.dugme ? CM.arkadas.dugme({}) : null));
    sol.appendChild(kart);
    if (bekleyen.length) sol.appendChild(ui.akordeon('Sıradaki durağı bekleyenler (' + bekleyen.length + ')',
      [el('div', { class: 'tk-tekrar-liste' }, sirala(bekleyen).slice(0, 60).map(function (y) { return oge(y, { eylem: false }); })),
        bekleyen.length > 60 ? el('p', { class: 'ikincil' }, (bekleyen.length - 60) + '\u00a0kayıt daha var; bunlar kapandıkça görünür.') : null]));
    var dag = takip.nedenDagilim(L, 'Yanlış nedeni dağılımı');
    sag.appendChild(ui.kart(ui.baslik('analiz', 'Yanlışların nedeni'), dag || el('p', { class: 'ikincil' }, 'Neden seçilmiş kayıt yok.'),
      ui.neden(null, 'Bilgi eksiği çoksa konuya dön; dikkat ve süre çoksa süre tutarak çözmeyi dene.', { ad: 'Buna göre ne yapmalı?' })));
    var kk = kuralKart(); if (kk) sag.appendChild(kk);
    sag.appendChild(ui.akordeon('Dört durak nasıl çalışır?', [
      ui.neden('Her yanlış dört kez önüne gelir: bugün, 1 gün, 1 hafta, 1 ay sonra.', 'Bir yanlışı bir kez görmek yetmez. Bugün doğrusunu öğrenirsin; sonraki üç durakta kendi sorunu yeniden çözersin.', { ad: 'Ayrıntı' }),
      ui.neden('Rahat çözdüğün geç, zorlandığın erken gelir.', 'Durakların tarihini FSRS adlı zamanlayıcı ayarlar. Yine yanlış yaparsan ya da “tahminle buldum” dersen doğru bile olsa öğrenilmiş sayılmaz; döngü baştan başlar.', { ad: 'Ayrıntı' }),
      ui.neden('Emin olmadığın doğruyu da ekle; netin değişmez.', '“Doğru ama emin değildim” diye eklediğin soru aynı duraklardan geçer; yanlış sayılmaz.', { ad: 'Ayrıntı' }),
      el('p', { class: 'ikincil' }, 'Masa soruyu çözmez, benzer soru üretmez. Dördüncü durağı da geçince kayıt kapanır.')]));
    sag.appendChild(ipucuKart());
    if (kapali.length) sag.appendChild(ui.akordeon('Kapananlar (' + kapali.length + ')', el('div', { class: 'liste' }, sirala(kapali).slice(0, 100).map(function (k) {
      var b = baslik(k);
      return el('div', { class: 'satir' },
        el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, b), el('span', { class: 'satir-alt' }, (eminMi(k) ? 'Doğru · emin değildim' : nedenAd(k.neden) || '') + ' · ' + T.trTarih(String(k.cozuldu).slice(0, 10)) + ' günü kapandı')),
        ui.dugme('Geri aç', { tur: 'sade', etiket: b + ': geri aç', tikla: function () {
          yaz(k, function (x) { x.cozuldu = null; if (x.durak && x.durak.i >= 4) x.durak = { i: 3, sonraki: bugun, f: x.durak.f }; }, b + ' yeniden açıldı.');
        } }));
    }))));
    kap.appendChild(el('div', { class: 'tk-kap' }, el('div', { class: 'tk-iki' }, sol, sag)));
  };
})();
