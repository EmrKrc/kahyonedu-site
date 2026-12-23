/* Masadayım · öğretmen tanışması: soru bağlantısı, yanıt kodu ve tek soru ekranı (23.12). Öğrenci masasında ve veli sayfasında aynı ekran çizilir.
   Kayıt tutmaz, dışarıya istek yapmaz. Bağlantıda çocuğun adı, sınavı ya da kimliği YOKTUR; öğretmenin adı ve dersi vardır.
   BAĞLANTI  veli/#tanis=1.<r>.<kart metni ve bitiş işareti |, base64url>   r: rastgele 16 bayt; kart 7 gün geçerlidir.
   YANIT     6 rakam: r + kart + yanıt özetinden. İki cihaz da aynı hesabı yapar; sunucu bilmez.
   Kod velinin yanıtladığını KANITLAMAZ (bağlantıyı çocuk da açabilir): ekranda "onayladı" ya da "doğrulandı" denmez. */
(function () {
  'use strict';
  var g = typeof window !== 'undefined' ? window : globalThis;
  var CM = g.CM = g.CM || {}, TN = CM.tanisma;
  if (!TN) return;
  var YANIT = ['okul', 'kurs', 'ozel', 'hayir'], GUN = 7;
  function b64(b) { var s = '', i; for (i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return g.btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64Coz(s) { var h = g.atob(s.replace(/-/g, '+').replace(/_/g, '/')), b = new Uint8Array(h.length), i; for (i = 0; i < h.length; i++) b[i] = h.charCodeAt(i); return b; }

  /* soruYaz(kart, simdi?) → {r, kod} | null · kart: {id, ders, ad} */
  function soruYaz(kart, simdi) {
    var metin = TN.kartYaz(kart, simdi), r;
    if (!metin || !g.crypto || !g.crypto.getRandomValues) return null;
    r = b64(g.crypto.getRandomValues(new Uint8Array(16)));
    return { r: r, kod: '1.' + r + '.' + b64(new TextEncoder().encode(metin + '|')) };
  }
  /* soruCoz(kod, simdi?) → {r, kart} | {hata}. Kart kendi günüyle çözülür, sonra yaşına bakılır (veli soruyu ertesi gün de açabilir). */
  function soruCoz(kod, simdi) {
    var RED = { hata: 'Bağlantı eksik ya da bir haftadan eski. Çocuğunuz soruyu yeniden yollasın.' };
    var m = /^1\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{20,400})$/.exec(String(kod || '')), metin, t, gun, kart, fark;
    if (!m) return RED;
    try { metin = new TextDecoder('utf-8', { fatal: true }).decode(b64Coz(m[2])); } catch (e) { return RED; }
    if (metin.slice(-1) !== '|') return RED;                  // ileti uygulamasında sonu kesilmiş bağlantı
    metin = metin.slice(0, -1);
    t = /^MASADAYIM-KART:1:[^:]*:(\d{4})(\d{2})(\d{2}):/.exec(metin);
    if (!t) return RED;
    gun = new Date(+t[1], +t[2] - 1, +t[3], 12); kart = TN.kartCoz(metin, gun);
    if (kart.hata) return RED;
    simdi = simdi || new Date();
    fark = Math.round((new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate(), 12) - gun) / 86400000);
    return fark >= -1 && fark <= GUN ? { r: m[1], kart: kart } : RED;
  }
  /* Dört yanıtın kodları birbirinden farklı çıkana kadar sayaç artar; iki cihaz da aynı sırayla ilerler. → Promise<{okul:'482917', …}> */
  function kodlar(r, kart, n) {
    n = n || 0;
    return Promise.all(YANIT.map(function (y) {
      return g.crypto.subtle.digest('SHA-256', new TextEncoder().encode(['MASADAYIM-TANIS:1', r, kart.id, kart.ders, kart.ad, n, y].join('|'))).then(function (h) {
        return ('000000' + new DataView(h).getUint32(0) % 1000000).slice(-6);
      });
    })).then(function (L) {
      if (n < 20 && L.some(function (k, i) { return L.indexOf(k) !== i; })) return kodlar(r, kart, n + 1);
      var c = {}; YANIT.forEach(function (y, i) { c[y] = L[i]; }); return c;
    });
  }
  function yanitKodu(r, kart, yanit) { return kodlar(r, kart).then(function (c) { return c[yanit]; }); }
  function yanitBul(r, kart, yazilan) {
    var k = String(yazilan || '').replace(/\D/g, '');
    return kodlar(r, kart).then(function (c) { return k.length === 6 ? YANIT.filter(function (y) { return c[y] === k; })[0] || null : null; });
  }
  TN.soruYaz = soruYaz; TN.soruCoz = soruCoz; TN.yanitKodu = yanitKodu; TN.yanitBul = yanitBul; TN.SORU_GUN = GUN;

  /* sor({kart, siz, son:'Ekle'|'Tanıyorum', not}) → Promise<'okul'|'kurs'|'ozel'|'hayir'|undefined>. İki dokunuş: nereden, sonra son düğme. */
  TN.sor = function (o) {
    var ui = CM.ui, el = ui.el, siz = o.siz !== false, secim = null, dugme;
    var ipucu = el('p', { class: 'ikincil', role: 'status' });
    var p = ui.pencere({ baslik: siz ? 'Bu öğretmeni tanıyor musunuz?' : 'Bu öğretmeni tanıyor musun?', icerik: [
      el('p', { class: 'tn-ad' }, el('b', o.kart.ad), el('span', o.kart.dersAd)),
      ui.kutu('dikkat', null, 'Bu adı karşıdaki kişi yazdı; Masadayım kimliğini doğrulamadı.'),
      o.not ? el('p', o.not) : null,
      el('p', { class: 'tn-soru' }, siz ? 'Nereden tanıyorsunuz?' : 'Nereden tanıyorsun?'),
      ui.cipSecim({ etiket: siz ? 'Nereden tanıyorsunuz?' : 'Nereden tanıyorsun?', secili: null,
        secenekler: siz ? [['okul', 'Okulundan'], ['kurs', 'Kursundan'], ['ozel', 'Özel ders veriyor']] : [['okul', 'Okulumdan'], ['kurs', 'Kursumdan'], ['ozel', 'Özel ders veriyor']],
        degisti: function (v) { secim = v; dugme.disabled = !v; ipucu.textContent = v === 'okul' ? (siz ? 'Emin değilseniz önce okula sorun.' : 'Emin değilsen önce okulunda sor.') : ''; } }),
      ipucu,
      el('p', { class: 'ikincil' }, siz ? 'Özet kendiliğinden gitmez; her hafta çocuğunuz gönderir. İstediğiniz gün öğretmen listeden kaldırılabilir.' : 'Özet kendiliğinden gitmez; her hafta sen gönderirsin. Öğretmeni listeden istediğin gün kaldırabilirsin.')
    ], eylemler: [{ ad: 'Tanımıyorum', tur: 'ikinci', deger: 'hayir' }, { ad: o.son || 'Ekle', tur: 'ana', kapali: true, tikla: function () { return secim || false; } }] });
    dugme = p.alt.lastChild;
    return p.bitti;
  };
})();
