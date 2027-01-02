/* Masadayım · öğrenci · "Öğretmenlerim" (23.12): öğretmen kartını okutma, veliye tek soru, liste. Paylaş ekranı bu dosyayı sonradan indirir (paylas.js).
   Kayıt: _tanisma = {L: [{id, ad, ders, nereden, kim: 'veli'|'ben', yol: 'yaninda'|'kod', tarih}] (en çok 10) · ret: [{id, tarih}] (20) · istek: [{r, id, ad, ders, tarih, deneme}] (3; 7 günde silinir)}
   YALNIZ BU CİHAZDA durur (veri.js · YALNIZ_CIHAZ, esitle.js · DISLA): yedeğe, eşitlemeye, taşımaya, özete girmez; "Tüm verimi sil" siler.
   Bu bir kilit değildir: öğretmen eklenmeden de özet gönderilebilir. "Onaylandı" ya da "doğrulandı" denmez. */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih, TN = CM.tanisma;
  var KAYIT = '_tanisma', EN_COK = 10, DENEME = 5;
  var DERS = {}; TN.DERSLER.forEach(function (d) { DERS[d.kod] = d.ad; });
  function dizi(x) { return Array.isArray(x) ? x : []; }
  function duzelt(o) {
    var sinir = T.ekle(T.bugun(), -TN.SORU_GUN);
    o.L = dizi(o.L).filter(function (x) { return x && x.id && TN.kartAd(x.ad).tamam && DERS[x.ders]; });
    o.ret = dizi(o.ret).filter(function (x) { return x && x.id; }).slice(-20);
    o.istek = dizi(o.istek).filter(function (x) { return x && x.r && x.id && x.tarih >= sinir && TN.kartAd(x.ad).tamam && DERS[x.ders]; }).slice(-3);
    return o;
  }
  function oku() { var o = V.al(KAYIT, null); return duzelt(o && typeof o === 'object' ? JSON.parse(JSON.stringify(o)) : {}); }
  function yaz(fn) { return V.degistir(KAYIT, function (o) { duzelt(o); fn(o); duzelt(o); }, { L: [], ret: [], istek: [] }); }
  function kucukMu() { var p = V.al('profil', {}) || {}; return CM.kucukMu ? CM.kucukMu(p) : p.on8Alti !== false; }
  function adi(x) { return x.ad + ' · ' + (x.dersAd || DERS[x.ders]); }
  function yenile() { if (CM.ekran.aktif() === 'paylas') CM.ekran.yenile(); }
  function kartla(x) { return { id: x.id, ders: x.ders, dersAd: DERS[x.ders], ad: x.ad }; }

  /* ---------- ekleme ---------- */
  function ekle() {
    var hata = el('p', { class: 'uyari-satir', role: 'alert' }), p, kam;
    kam = CM.esitle.kamera({ tur: 'ana', coz: function (m) { return TN.kartCoz(m); }, hata: hata, bulundu: function (kart) { p.kapat(kart); } });
    p = ui.pencere({ baslik: 'Öğretmenimi ekle', icerik: [
      el('p', 'Öğretmenin yanındayken, onun ekranındaki karekodu okut.'),
      el('p', { class: 'ikincil' }, 'Karekodu gösteren kişiyi tanımıyorsan okutma.'),
      el('div', { class: 'dugmeler' }, kam.dugme), kam.video, hata,
      ui.neden('Öğretmeninin karekodu yok mu?', 'Öğretmenin masadaki “Kartım” ekranını açınca çıkar. Eklemeden de özetini gönderebilirsin.', { ad: 'Nereden çıkar?' })
    ] });
    p.bitti.then(function (kart) { kam.kapat(); if (kart && kart.id) geldi(kart); });
  }
  function geldi(kart) {
    var o = oku();
    if (o.L.some(function (x) { return x.id === kart.id; })) { ui.bildir(kart.ad + ' zaten listende.'); return; }
    if (o.L.length >= EN_COK) { ui.bildir('Listende en çok ' + EN_COK + ' öğretmen durur. Önce birini kaldır.', { tur: 'uyari' }); return; }
    if (!kucukMu()) { sor(kart, 'ben'); return; }
    if (!o.ret.some(function (x) { return x.id === kart.id; })) { kimSor(kart); return; }
    ui.onayla({ baslik: 'Velin bu kişiyi tanımadığını söylemişti', metin: 'Yine de eklemek istiyorsan velinle konuş; soru yeniden ona sorulur.', evet: 'Veline yeniden sor', hayir: 'Vazgeç' }).then(function (e) { if (e) kimSor(kart); });
  }
  function kimSor(kart) {
    ui.pencere({ baslik: 'Bunu velin yanıtlayacak', icerik: [el('p', { class: 'tn-ad' }, el('b', kart.ad), el('span', kart.dersAd)), el('p', 'Velin yanındaysa telefonunu ona uzat; değilse soruyu sen yolla.'),
      CM.yasBekler && CM.yasBekler() ? el('p', { class: 'ikincil' }, 'Yaş bilgini yeni değiştirdin; ' + T.trTarih(CM.yasBekler(), { yil: true }) + ' gününden başlayarak bu soruyu kendin yanıtlarsın.') : null],
      eylemler: [{ ad: 'Velim yanımda değil', tur: 'ikinci', deger: 'uzak' }, { ad: 'Velim yanımda', tur: 'ana', deger: 'yakin' }] })
      .bitti.then(function (v) { if (v === 'yakin') sor(kart, 'veli'); else if (v === 'uzak') uzak(kart); });
  }
  function ayniAd(kart, siz) {
    return oku().L.some(function (x) { return x.id !== kart.id && x.ad.toLocaleLowerCase('tr') === kart.ad.toLocaleLowerCase('tr'); })
      ? (siz ? 'Listede bu adla bir öğretmen daha var. Aynı kişi mi, öğretmenine sorun.' : 'Listende bu adla bir öğretmen daha var. Aynı kişi mi, öğretmenine sor.') : null;
  }
  function sor(kart, kim) {
    TN.sor({ kart: kart, siz: kim === 'veli', son: 'Ekle', not: ayniAd(kart, kim === 'veli') }).then(function (y) { if (y) isle(kart, y, kim, 'yaninda'); });
  }
  function isle(kart, yanit, kim, yol) {
    return yaz(function (o) {
      o.istek = o.istek.filter(function (x) { return x.id !== kart.id; });
      o.ret = o.ret.filter(function (x) { return x.id !== kart.id; });
      if (yanit === 'hayir') { o.ret.push({ id: kart.id, tarih: T.bugun() }); return; }
      if (o.L.length < EN_COK && !o.L.some(function (x) { return x.id === kart.id; })) o.L.push({ id: kart.id, ad: kart.ad, ders: kart.ders, nereden: yanit, kim: kim, yol: yol, tarih: T.bugun() });
    }).then(function () {
      yenile();
      if (yanit === 'hayir') ui.bildir(kim === 'veli' && yol === 'yaninda' ? 'Eklenmedi. Çocuğunuza bu kişiyi nereden tanıdığını sorun.' : kim === 'veli' ? 'Eklenmedi. Velin bu kişiyi tanımadığını söyledi.' : 'Eklenmedi.');
      else ui.bildir(adi(kart) + ' listene eklendi. Hiçbir şey gönderilmedi; özeti her hafta sen gönderirsin.', { sure: 9000 });
    });
  }

  /* ---------- veli yanında değilken ---------- */
  function uzak(kart) {
    var s = TN.soruYaz(kart);
    if (!s) { ui.bildir('Soru hazırlanamadı. Velin yanındayken dene.', { tur: 'uyari' }); return; }
    yaz(function (o) { o.istek = o.istek.filter(function (x) { return x.id !== kart.id; }); o.istek.push({ r: s.r, id: kart.id, ad: kart.ad, ders: kart.ders, tarih: T.bugun(), deneme: 0 }); })
      .then(function () { yenile(); bekleyen(s.r, s.kod); });
  }
  function istekBul(r) { return oku().istek.filter(function (x) { return x.r === r; })[0] || null; }
  /* kod verilmediyse (liste satırından açıldı) yalnız rakam sorulur: bağlantı saklanmaz, istenirse yeni soru hazırlanır. */
  function bekleyen(r, kod) {
    var i = istekBul(r); if (!i) return;
    var kart = kartla(i), g = ui.girdi({ en: 7, yer: '000 000', inputmode: 'numeric', autocomplete: 'off' }), hata = el('p', { class: 'uyari-satir', role: 'alert' }), p, adres;
    if (kod) adres = CM.paylasim.baglanti('veli', 'x').replace(/#p=x$/, '#tanis=' + kod);
    p = ui.pencere({ baslik: kod ? 'Soruyu veline yolla' : 'Velinin yanıtı', icerik: [
      el('p', { class: 'tn-ad' }, el('b', kart.ad), el('span', kart.dersAd)),
      kod ? el('p', 'Yanıtlayınca sana 6 rakam söyleyecek.') : null,
      kod ? CM.ozetCiz.paylasKutu({ baglanti: adres, siz: false, alici: 'veli', ne: 'soruyu', baslik: 'Masadayım · öğretmen sorusu', metin: 'Öğretmenimi Masadayım’a eklemek istiyorum. Bu soruyu yanıtlar mısın? Soru açılmazsa sayfayı yenile.' }) : null,
      ui.alan('Velinin söylediği 6 rakam', g), hata,
      kod ? null : el('div', ui.dugme('Soruyu yeniden yolla', { tur: 'sade', simge: 'tekrar', tikla: function () { p.kapat('yeniden'); } }))
    ], eylemler: [{ ad: 'Sonra', tur: 'sade' }, { ad: 'Ekle', tur: 'ana', tikla: function () {
      hata.textContent = '';
      if (g.value.replace(/\D/g, '').length !== 6) { hata.textContent = '6 rakamı yaz.'; g.focus(); return false; }
      return TN.yanitBul(i.r, kart, g.value).then(function (y) {
        if (y) { isle(kart, y, 'veli', 'kod'); return true; }
        var kalan = 0;
        return yaz(function (o) {
          o.istek.forEach(function (x) { if (x.r === i.r) { x.deneme = (+x.deneme || 0) + 1; kalan = DENEME - x.deneme; } });
          o.istek = o.istek.filter(function (x) { return !(+x.deneme >= DENEME); });
        }).then(function () {
          if (kalan > 0) { hata.textContent = 'Bu rakamlar tutmadı. Velinden yeniden iste.'; g.select(); return false; }
          yenile(); ui.bildir('Rakamlar beş kez tutmadı. Karekodu yeniden okutup soruyu baştan yolla.', { tur: 'uyari' }); return true;
        });
      });
    } }] });
    p.bitti.then(function (v) { if (v === 'yeniden') uzak(kart); });
  }

  /* ---------- liste kartı (Paylaş ekranı) ---------- */
  function kaldir(x) {
    yaz(function (o) { o.L = o.L.filter(function (y) { return y.id !== x.id; }); }).then(function () {
      yenile();
      ui.bildir('Listeden kaldırıldı. Daha önce gönderdiğin özetler onda kalabilir.', { geriAl: function () { yaz(function (o) { if (!o.L.some(function (y) { return y.id === x.id; })) o.L.push(x); }).then(yenile); } });
    });
  }
  var NEREDEN = { okul: 'okulundan', kurs: 'kursundan', ozel: 'özel ders' };
  function kart() {
    var o = oku(), k = el('section', { class: 'kart' }, ui.baslik('kitap', 'Öğretmenlerim'));
    if (!o.L.length && !o.istek.length) {
      k.appendChild(ui.davet({ simge: 'kisi', metin: 'Öğretmenin yanındayken karekodunu okut; bir kez yaparsın.', eylem: { ad: 'Öğretmenimi ekle', simge: 'arti', tikla: ekle } }));
      return k;
    }
    k.appendChild(el('div', { class: 'liste' }, o.L.map(function (x) {
      return el('div', { class: 'satir py-gecmis' }, el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, x.ad), el('span', { class: 'satir-alt' }, DERS[x.ders] + (NEREDEN[x.nereden] ? ' · ' + NEREDEN[x.nereden] : ''))),
        ui.dugme('', { tur: 'sade', simge: 'cop', sinif: 'simgeli', etiket: x.ad + ' adlı öğretmeni listeden kaldır', tikla: function () { kaldir(x); } }));
    }), o.istek.map(function (i) {
      return ui.satir({ simge: 'saat', baslik: i.ad, alt: DERS[i.ders] + ' · velinin yanıtı bekleniyor', tikla: function () { bekleyen(i.r); } });
    })));
    if (o.L.length < EN_COK) k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Öğretmen ekle', { tur: 'ikinci', simge: 'arti', tikla: ekle })));
    k.appendChild(ui.neden('Bağlantını alan herkes özetini açabilir; yalnız öğretmenine gönder.', 'Bu liste yalnız bu cihazda durur; yedeğe ve öbür cihazlarına gitmez.', { ad: 'Liste nerede durur?' }));
    return k;
  }
  CM.ogretmenlerim = { kart: kart, liste: function () { return oku().L; }, ekle: ekle, geldi: geldi, adi: adi };
})();
