/* Kahyon Çalışma Masası · Haftalık karne.
   Pazar akşamı (18.00'den sonra; Pazartesi ve Salı da) Bugün ekranında bir kart çıkar. Hafta Pazartesi-Pazar.
   İçerik: çalışma süresi ve gün sayısı · çözülen soru · çalıştığın/tekrar ettiğin konu · biten kaynak · gelecek haftaya TEK öneri.
   Dil cesaret verir; başka öğrencilerle kıyas yoktur ("Geçmiş sen" bölümü yalnız öğrencinin kendi önceki dönemiyle yan yana koyar: js/ogrenci/gecmissen.js). Yeni veri tutmaz (var olan kayıtlardan hesaplar);
   yalnız "bu haftanın kartını gizle" bilgisi cihazda (hızlı ayar). Veliyle paylaşım: sayılardan oluşan düz metin,
   öğrencinin kendi başlattığı paylaş/kopyala; ad, hoca, kaynak adı, dışarıdan ders bilgisi, hiçbir serbest metin içermez (öneri paylaşımda genel cümledir). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  if (!ui || !V || !S || !CM.ekran) return;
  var R = CM.karne = CM.karne || {};
  var GIZLI = 'karneGizli';

  function liste(ad) { var L = V.al(ad, []); return Array.isArray(L) ? L : []; }
  function dersAd(kod) { return kod && kod !== '_genel' ? (S.dersAd(kod) || 'Ders') : 'Dersi belirtilmeyen'; }
  function say(n) { return String(Math.max(0, Math.round(+n || 0))); }

  /* hb = haftanın Pazartesi'si → hesaplanmış karne */
  R.hesap = function (hb) {
    var bit = T.ekle(hb, 6), h = S.haftaDk(hb), bugun = T.bugun();
    var o = { hb: hb, bit: bit, dk: h.toplam, gun: h.calisilanGun, dersler: [], soru: 0, test: 0, deneme: 0, konu: 0, kapananYanlis: 0, biten: [], oneri: null, simdi: hb === T.haftaBasi(bugun) };
    Object.keys(h.dersler).forEach(function (k) { o.dersler.push({ ders: k, ad: dersAd(k), dk: h.dersler[k] }); });
    o.dersler.sort(function (a, b) { return b.dk - a.dk; });
    liste('testler').forEach(function (t) {
      var g = String(t && t.tarih || '').slice(0, 10);
      if (!t || g < hb || g > bit) return;
      o.test++; o.soru += (+t.d || 0) + (+t.y || 0) + (+t.b || 0);
    });
    /* Deneme soruları testlere kopyalanmaz (deneme.js); Bugün'de günlük soru sayısına eklendiği gibi karnede de sayılır (337). */
    liste('denemeler').forEach(function (k) {
      var g = String(k && k.tarih || '').slice(0, 10), n = 0;
      if (!k || !k.sonuc || g < hb || g > bit) return;
      Object.keys(k.sonuc).forEach(function (kod) { var r = k.sonuc[kod] || {}; n += (+r.d || 0) + (+r.y || 0) + (+r.b || 0); });
      if (n > 0) { o.deneme++; o.soru += n; }
    });
    var K = V.al('konular', {}) || {};
    Object.keys(K).forEach(function (id) { var k = K[id]; if (k && k.d > 0 && typeof k.son === 'string' && k.son >= hb && k.son <= bit) o.konu++; });
    liste('yanlislar').forEach(function (y) { if (y && y.neden !== 'emin' && y.cozuldu && y.cozuldu >= hb && y.cozuldu <= bit) o.kapananYanlis++; });
    o.biten = CM.kaynak ? CM.kaynak.biten(hb, bit) : [];
    var on = oner(o); o.oneri = on[0]; o.oneriGenel = on[1];
    return o;
  };

  /* Gelecek haftaya TEK öneri (kural tabanlı, sırayla ilk uyan). Döner [ekranda gösterilen, paylaşılan GENEL cümle].
     Paylaşılan cümlede kaynak adı ya da başka serbest metin olmaz. */
  function oner(o) {
    var s = oner1(o);
    return typeof s === 'string' ? [s, s] : s;
  }
  function oner1(o) {
    if (o.dk <= 0) return 'Yeni haftaya küçük başla: her gün 10 dakika bile iyi bir başlangıçtır. Başladıktan sonra devamı gelir.';
    var yb = CM.takip && CM.takip.yanlisBugun ? CM.takip.yanlisBugun() : null;
    if (yb && yb.toplam > 0) return 'Yanlış defterinde sırası gelen ' + yb.toplam + '\u00a0soru var. Yeni haftaya onlardan biriyle başla; kısa sürer, hatanın yerini sağlamlaştırır.';
    if (o.simdi && CM.gidisat && CM.gidisat.haftaPlani) {
      var hp = null; try { hp = CM.gidisat.haftaPlani(); } catch (e) { hp = null; }
      var yok = hp && hp.var ? hp.dersler.filter(function (d) { return d.planDk > 0 && !(d.yapilanDk > 0); })[0] : null;
      if (yok) return 'Planındaki ' + yok.ad + ' dersine bu hafta zaman ayıramadın. Yeni haftanın ilk günlerinden birine 30 dakika koymak yeter.';
    }
    var yarim = CM.kaynak ? CM.kaynak.acik().map(function (k) { return { k: k, p: CM.kaynak.ilerleme(k) }; }).filter(function (x) { return x.p.say > 0; }).sort(function (a, b) { return b.p.oran - a.p.oran; })[0] : null;
    if (yarim) return ['“' + yarim.k.ad + '” kaynağında ' + yarim.p.say + '/' + yarim.p.toplam + ' noktasındasın. Yeni hafta için hedefin birkaç test daha olsun.', 'Yarım kalan bir kaynağı bitirmeye bir adım daha yaklaş: yeni hafta için birkaç test daha.'];
    if (o.gun >= 5) return 'Düzenin çok güzel oturmuş. Yeni haftada aynı ritmi sürdürmen yeter; bu kadar süreklilik en büyük güç.';
    return 'Yeni haftada tek hedef koy: çalıştığın gün sayısını bir artır. Gün sayısı, uzun bir günden daha çok işe yarar.';
  }

  /* Haftanın adı seçime göre: Bu hafta · Geçen hafta · "14–20 Aralık haftasında" */
  function haftaAd(hb) {
    var bu = T.haftaBasi(T.bugun());
    if (hb === bu) return 'Bu hafta';
    if (hb === T.ekle(bu, -7)) return 'Geçen hafta';
    var a = T.cozumle(hb), b = T.cozumle(T.ekle(hb, 6));
    return a.getMonth() === b.getMonth() ? a.getDate() + '–' + b.getDate() + ' ' + T.AY[b.getMonth()] + ' haftasında' : a.getDate() + ' ' + T.AY[a.getMonth()] + ' – ' + b.getDate() + ' ' + T.AY[b.getMonth()] + ' haftasında';
  }
  function aralikYaz(o) { return T.trTarih(o.hb) + ' – ' + T.trTarih(o.bit, { yil: true }); }

  function soruNerden(o) { return [o.test ? o.test + '\u00a0test' : '', o.deneme ? o.deneme + '\u00a0deneme' : ''].filter(Boolean).join(' · '); }

  /* Paylaşılacak düz metin (yalnız sayılar ve öneri) */
  R.metin = function (o) {
    var L = ['Haftalık karne · ' + aralikYaz(o), 'Çalışma: ' + T.dkYaz(o.dk) + ', ' + o.gun + '\u00a0gün', 'Çözülen soru: ' + o.soru + (soruNerden(o) ? ' (' + soruNerden(o) + ')' : ''), 'Çalışılan ya da tekrar edilen konu: ' + o.konu];
    if (o.kapananYanlis) L.push('Yanlış defterinde kapanan soru: ' + o.kapananYanlis);
    if (o.biten.length) L.push('Biten kaynak: ' + o.biten.length);
    L.push('Masanın öğrenciye önerisi: ' + (o.oneriGenel || o.oneri), '(Masadayım · kayıtlar öğrencinin kendi cihazında durur)');
    return L.join('\n');
  };
  function paylas(o) {
    var metin = R.metin(o);
    if (navigator.share) {
      navigator.share({ title: 'Haftalık karne', text: metin }).catch(function () { /* vazgeçti */ });
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(metin).then(function () { ui.bildir('Karne metni kopyalandı. Velinle istediğin yere yapıştırabilirsin.'); }, function () { goster(metin); });
      return;
    }
    goster(metin);
  }
  function goster(metin) {
    var alan = ui.metinAlani({ deger: metin, satir: 9, en: 900 });
    alan.readOnly = true;
    ui.pencere({ baslik: 'Karne metni', icerik: [el('p', { class: 'ikincil' }, 'Metni seçip kopyala; velinle istediğin yolla paylaşabilirsin.'), alan], eylemler: [{ ad: 'Kapat', tur: 'ikinci' }, { ad: 'Metni kopyala', tur: 'ana', tikla: function () { ui.kopyala(metin).then(function (t) { ui.bildir(t ? 'Karne metni kopyalandı.' : 'Kopyalanamadı; metni elle seçip kopyala.', t ? null : { tur: 'uyari' }); }); return false; } }] });
  }

  function kutu(ad, deger, alt) {
    return el('div', { class: 'tk-ozet-kutu kr-kutu' }, el('span', { class: 'etiket sakin' }, ad), el('b', { class: 'rakam kr-sayi' }, deger), alt ? el('span', { class: 'ikincil' }, alt) : null);
  }

  /* Karne kartı (ekranda ve Bugün'de açılan aynı içerik) */
  function karneKart(o) {
    var kart = el('section', { class: 'kart kr-kart', 'aria-label': 'Haftalık karne' },
      el('div', { class: 'kart-ust' }, ui.baslik('karne', 'Haftalık karne'), ui.rozet(aralikYaz(o), 'mavi')));
    var bos = o.dk <= 0 && !o.soru && !o.konu && !o.biten.length;
    if (bos) {
      /* Boş hafta: sıfırlarla dolu tablo yerine tek cümle davet + tek düğme */
      kart.appendChild(ui.davet({ simge: 'filiz', metin: haftaAd(o.hb) + '\u00a0kayıt yok. Yeni hafta temiz bir sayfa.', eylem: CM.ekran.var('bugun') ? { ad: 'Bugüne git', simge: 'oksag', tikla: function () { CM.ekran.git('bugun'); } } : null }));
    } else {
      kart.appendChild(el('p', null, haftaAd(o.hb) + ' ' + (o.gun ? o.gun + '\u00a0gün, ' : '') + T.dkYaz(o.dk) + ' çalıştın. Bu emeğin hepsi birikiyor.'));
    }
    if (!bos) kart.appendChild(el('div', { class: 'kr-izgara' },
      kutu('Çalışma süresi', T.dkYaz(o.dk), o.gun + '\u00a0gün'),
      kutu('Çözülen soru', say(o.soru), soruNerden(o) || 'test kaydı yok'),
      kutu('Konu', say(o.konu), 'çalıştığın ya da tekrar ettiğin'),
      kutu('Biten kaynak', say(o.biten.length), o.kapananYanlis ? o.kapananYanlis + '\u00a0yanlış kapandı' : null)));
    if (o.biten.length) kart.appendChild(ui.kutu('iyi', haftaAd(o.hb) + ' bitirdiğin kaynak', o.biten.map(function (k) { return '“' + k.ad + '”'; }).join(', ') + '. Emeğine sağlık.'));
    if (o.dersler.length) {
      var en = o.dersler[0].dk || 1;
      kart.appendChild(el('div', { class: 'yigin sik', role: 'group', 'aria-label': 'Derslere göre süre' }, o.dersler.slice(0, 4).map(function (d) {
        return el('div', { class: 'tk-dagilim' }, el('span', d.ad), ui.cubuk(d.dk / en, { etiket: d.ad + ': ' + T.dkYaz(d.dk) }), el('b', { class: 'rakam' }, T.dkYaz(d.dk)));
      })));
    }
    kart.appendChild(ui.kutu('ipucu', 'Gelecek haftaya tek öneri', o.oneri));
    return kart;
  }

  /* ════════ ekran ════════ */
  var seciliHafta = null;
  function ciz(kap) {
    var hb0 = T.haftaBasi(T.bugun()), sec = seciliHafta && T.gecerli(seciliHafta) ? seciliHafta : hb0;
    var secenekler = [0, 1, 2, 3].map(function (i) { var h = T.ekle(hb0, -7 * i); return [h, i === 0 ? 'Bu hafta' : i === 1 ? 'Geçen hafta' : i + '\u00a0hafta önce']; });
    var o = R.hesap(sec), kucuk = CM.kucukMu ? CM.kucukMu(CM.veri.al('profil', {}) || {}) : true, yasGun = CM.yasBekler ? CM.yasBekler() : null;      // yetişkin aday velisine değil, seçtiği kişiye paylaşır
    var sekme = ui.cipSecim({ etiket: 'Hangi hafta', secenekler: secenekler, secili: sec, degisti: function (v) { if (v) { seciliHafta = v; CM.ekran.yenile(); } } });
    var govde = el('div', { class: 'yigin genis kr-baski' }, el('div', { class: 'yigin sik' }, sekme), karneKart(o), CM.gecmisSen ? CM.gecmisSen.detay() : null,
      /* kr-baski-yok: bu kutu kâğıda çıkmaz (23.12). Kâğıtta bitirilen kaynakların adı da basılır; "yalnız sayılar gider" sözü orada doğru olmaz. */
      el('div', { class: 'kr-baski-yok' }, ui.kutu('ipucu', 'Paylaşım senin elinde', 'Yalnız sayılar ve öneri gider.' + (kucuk ? ((CM.veri.al('profil', {}) || {}).on8Alti === true ? ' Göndermeden önce velinle birlikte bak.' : yasGun ? ' Yaş bilgini yeni değiştirdin; ' + T.trTarih(yasGun, { yil: true }) + ' gününe kadar önce velinle birlikte bak. 18 yaşından büyüksen doğrudan devam edebilirsin.' : ' 18 yaşından küçüksen önce velinle birlikte bak.') : ''), { neden: 'Masa kendiliğinden hiçbir şey göndermez; paylaşımı sen başlatırsın. Karne kimseyle kıyaslanmaz.' })),
      el('div', { class: 'dugmeler' },
        CM.ekran.var('paylas') ? ui.dugme(kucuk ? 'Velime özet gönder' : 'Özetimi paylaş', { tur: 'ana', simge: 'paylas', tikla: function () { CM.ekran.git('paylas', kucuk ? 'veli' : undefined); } }) : null,
        ui.dugme('Karneyi metin olarak paylaş', { tur: 'ikinci', simge: 'not', tikla: function () { paylas(o); } }),
        ui.dugme('Yazdır', { tur: 'ikinci', simge: 'indir', tikla: function () { window.print(); } }),
        CM.ekran.var('analiz') ? ui.dugme('30 ve 90 günlük gelişimin', { tur: 'ikinci', simge: 'grafik', tikla: function () { CM.ekran.git('analiz'); } }) : null));
    kap.appendChild(el('div', { class: 'tk-kap' }, govde));
  }

  /* ════════ Bugün kartı ════════ */
  /* Pazar 18.00'den Salı gecesine kadar; gösterilecek hafta: Pazar → bu hafta, Pazartesi/Salı → geçen hafta */
  R.gosterHafta = function (simdi) {
    var n = simdi || new Date(), g = n.getDay(), s = n.getHours(), bugun = T.iso(n);
    if (g === 0 && s >= 18) return T.haftaBasi(bugun);
    if (g === 1 || g === 2) return T.ekle(T.haftaBasi(bugun), -7);
    return null;
  };
  R.bugunKart = function () {
    var hb = R.gosterHafta(); if (!hb) return null;
    if (V.hizli.al(GIZLI, '') === hb) return null;
    var o = R.hesap(hb);
    if (!(o.dk > 0) && !o.soru) return null;   /* o hafta hiç kayıt yoksa "karnen hazır" deme (yeni profilde yanıltıcı) */
    return el('section', { class: 'kart vurgu b-karne', 'aria-label': 'Haftalık karne' },
      ui.baslik('karne', 'Haftalık karnen hazır'),
      el('p', null, o.dk > 0 ? haftaAd(hb) + ' ' + T.dkYaz(o.dk) + ' çalıştın' + (o.soru ? ', ' + o.soru + '\u00a0soru çözdün' : '') + '. Tamamına bak, gelecek haftaya tek öneriyi gör.' : 'Haftanı tek bakışta görmek için karneni aç.'),
      el('div', { class: 'dugmeler' },
        ui.dugme('Karneyi aç', { tur: 'ana', simge: 'grafik', tikla: function () { seciliHafta = hb; CM.ekran.git('karne'); } }),
        ui.dugme('Şimdi değil', { tur: 'sade', tikla: function () { V.hizli.koy(GIZLI, hb); CM.ekran.yenile(); } })));
  };

  CM.ekran.kaydet({ kod: 'karne', ad: 'Haftalık karne', kisaAd: 'Karne', simge: 'karne', sira: 57, grup: 'daha', bolum: 'Çalışma', ciz: ciz });
})();
