/* Masadayım · öğretmen masası · "Ders programım" (#/program, 24.12). Haftalık ders çizelgesi bir kez kurulur; aynı ders her hafta yinelenir.
   Kayıt: ogr_ek['.ayar'].program ve .tatil (biçim ve sınırlar: js/ogretmen/kayit.js). Okul adı ve öğrenci listesi istenmez.
   CM.ogrProgram(B) → { ekran(kap), liste(), tatiller(), ad(x), baslik(x), saatler(b), form(x | null, {gun}), tatilForm(), kapsam(…) }
   B: js/ogretmen/ogretmen.js köprüsü (al, kaydet, git, ozelMi, siniflar, …). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {}, ui = CM.ui, KY = CM.ogrKayit;
  if (!ui || !KY || CM.ogrProgram) return;
  var el = ui.el, T = ui.tarih, V = CM.veri;
  var GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'], ICS_GUN = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
  function nokta(s) { return String(s).replace(':', '.'); }
  function ikincil(m) { return el('span', { class: 'ikincil' }, m); }

  /* ---------- takvim dosyası (.ics · RFC 5545): saat dilimi yazılmaz, cihazın kendi saati geçerlidir ---------- */
  function icsKacis(s) { return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  function icsKatla(s) {      // satır en çok 75 bayt; Türkçe harfler iki bayttır
    var c = '', n = 0, i, h, b;
    for (i = 0; i < s.length; i++) { h = s.charAt(i); b = h.charCodeAt(0) > 2047 ? 3 : h.charCodeAt(0) > 127 ? 2 : 1; if (n + b > 73) { c += '\r\n '; n = 1; } c += h; n += b; }
    return c;
  }
  function icsGun(iso) { return iso.replace(/-/g, ''); }
  function icsAn(iso, s) { return icsGun(iso) + 'T' + s.replace(':', '') + '00'; }
  /* Ders yılı sonu: bu yılın ya da (Temmuz ve sonrasında) gelecek yılın 30 Haziran'ı */
  function yilSonu(iso) { var y = +iso.slice(0, 4); return (iso.slice(5, 7) >= '07' ? y + 1 : y) + '-06-30'; }
  function ics(P, H, bugun, baslik) {
    var son = yilSonu(bugun), damga = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kahyon//Masadayim Ogretmen//TR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    P.slice().sort(function (a, b) { return a.gun - b.gun || KY.dersSira(a, b); }).forEach(function (x) {
      var ilk = T.ekle(bugun, (x.gun - KY.gunNo(bugun) + 7) % 7), haric = H.filter(function (h) { return KY.gunNo(h.g) === x.gun && h.g >= ilk && h.g <= son; });
      L.push('BEGIN:VEVENT', 'UID:' + x.id + '@kahyonmasa-ogretmen', 'DTSTAMP:' + damga, 'DTSTART:' + icsAn(ilk, x.bas), 'DTEND:' + icsAn(ilk, x.bit),
        'RRULE:FREQ=WEEKLY;BYDAY=' + ICS_GUN[x.gun - 1] + ';UNTIL=' + icsGun(son) + 'T235959');
      if (haric.length) L.push('EXDATE:' + haric.map(function (h) { return icsAn(h.g, x.bas); }).join(','));
      L.push('SUMMARY:' + icsKacis(baslik(x)), 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(icsKatla).join('\r\n') + '\r\n';
  }

  CM.ogrProgram = function (B) {
    function liste() { return KY.temizListe('program', B.al('program', [])); }
    function tatiller() { return KY.temizListe('tatil', B.al('tatil', [])).sort(function (a, b) { return a.g < b.g ? -1 : 1; }); }
    /* Görünen ad: bağlı öğrenci (adlar gizliyse "Öğrenci 2") → bağlı sınıfın bugünkü adı → yazılan kısa ad */
    function ad(x) {
      var s = x.sinif ? B.sinifBul(x.sinif) : null, o = s && x.ogr && Array.isArray(s.ogrenciler) ? B.ogrBul(s, x.ogr) : null;
      return o ? B.gorunenAd(o) : s && !x.ogr ? s.ad : x.etiket;
    }
    function baslik(x) { return ad(x) + (x.ders ? ' · ' + x.ders : ''); }
    function saatler(b) { return nokta(b.bas) + '\u2060–\u2060' + nokta(b.bit); }      // aralık satır sonunda bölünmez

    /* Hangi sınıf ya da öğrenci? (var olan sınıflar + yazılan kısa ad) → {oge, al() → {etiket, sinif, ogr} | null, odak()} */
    function kimSec(x, degisti) {
      var S = [], ozel = B.ozelMi(), L = B.siniflar(), deger = '', sec = null, kisa, kisaAlan;
      L.forEach(function (s) {
        if (ozel) (Array.isArray(s.ogrenciler) ? s.ogrenciler : []).forEach(function (o) { S.push({ d: s.id + '/' + o.kimlik, ad: B.gorunenAd(o), etiket: 'Öğrenci ' + (B.ogrSira(o) || ''), sinif: s.id, ogr: o.kimlik }); });      // saklanan kısa ad kişisel ad taşımaz
        else S.push({ d: s.id, ad: s.ad, etiket: s.ad, sinif: s.id });
      });
      if (x && x.sinif) { deger = x.sinif + (x.ogr ? '/' + x.ogr : ''); if (!S.some(function (y) { return y.d === deger; })) { var sx = B.sinifBul(x.sinif); if (sx) S.push({ d: deger, ad: ad(x), etiket: x.etiket, sinif: x.sinif, ogr: x.ogr }); else deger = ''; } }
      else if (!x && S.length) deger = S[0].d;
      kisa = ui.girdi({ en: KY.BOY.etiket, deger: x && !deger ? x.etiket : '', yer: ozel ? 'ör. Salı 17.00' : 'ör. 11-A', autocomplete: 'off' });
      kisaAlan = ui.alan(ozel ? 'Kısa ad' : 'Sınıfın kısa adı', kisa, { ipucu: ozel ? 'Sizin tanıyacağınız kısa bir ad yeter. ' + B.NOT : 'Okul adı gerekmez.' });
      if (S.length) {
        sec = ui.secim({ secenekler: S.map(function (y) { return [y.d, y.ad]; }).concat([['', ozel ? 'Listede yok, kısa ad yazayım' : 'Listede yok, adını yazayım']]), secili: deger });
        sec.addEventListener('change', function () { kisaAlan.hidden = !!sec.value; if (!sec.value) kisa.focus(); if (degisti) degisti(); });
        kisaAlan.hidden = !!deger;
      }
      return {
        oge: el('div', { class: 'yigin' }, sec ? ui.alan(ozel ? 'Öğrenci' : 'Sınıf', sec) : null, kisaAlan),
        al: function () {
          var d = sec ? sec.value : '', y = S.filter(function (z) { return z.d === d; })[0];
          if (d && y) { var c = { etiket: KY.kirp(y.etiket, KY.BOY.etiket), sinif: y.sinif }; if (y.ogr) c.ogr = y.ogr; return c; }
          var e = KY.kirp(kisa.value, KY.BOY.etiket); return e ? { etiket: e, sinif: null } : null;
        },
        odak: function () { (sec && sec.value ? sec : kisa).focus(); }
      };
    }
    function dersOnerileri() {
      var g = {}, L = [];
      liste().concat(KY.temizListe('defter', B.al('defter', []))).forEach(function (x) { if (x.ders && !g[KY.katla(x.ders)]) { g[KY.katla(x.ders)] = 1; L.push(x.ders); } });
      return L.slice(0, 20);
    }
    function dersGirdi(deger) {
      var id = ui.kimlik('drs'), g = ui.girdi({ en: KY.BOY.ders, deger: deger || '', yer: 'ör. Fizik', autocomplete: 'off', list: id });
      return { girdi: g, oneri: el('datalist', { id: id }, dersOnerileri().map(function (d) { return el('option', { value: d }); })) };
    }

    /* ---------- ders ekle / düzelt ---------- */
    function varsayilanSaat(P, gun) {
      var G = P.filter(function (x) { return x.gun === gun; }).sort(KY.dersSira), son = G[G.length - 1], ornek = son || P[P.length - 1], sure = ornek ? KY.dk(ornek.bit) - KY.dk(ornek.bas) : B.ozelMi() ? 60 : 40;
      var ara = 10, bas = son ? KY.dk(son.bit) + ara : B.ozelMi() ? 17 * 60 : 8 * 60 + 30;
      if (bas + sure > 1439) bas = Math.max(0, 1439 - sure);
      return { bas: KY.saat(bas), bit: KY.saat(bas + sure) };
    }
    /* x: düzenlenecek ders (yoksa yeni) · o: {gun} */
    function form(x, o) {
      o = o || {};
      var P = liste(), gun = x ? x.gun : o.gun || Math.min(KY.gunNo(T.bugun()), 7), vs = x || o.saat || varsayilanSaat(P, gun), uyarilan = '';
      if (!x && P.length >= KY.EN.program) { ui.bildir('Programa en çok ' + KY.EN.program + '\u00a0ders yazılır. Yeni ders için önce birini silin.', { tur: 'uyari' }); return; }
      var gunSec = x ? ui.secim({ secenekler: GUNLER.map(function (g, i) { return [i + 1, g]; }), secili: gun }) :
        ui.cipSecim({ etiket: 'Günler', coklu: true, secili: [gun], secenekler: GUNLER.map(function (g, i) { return [i + 1, T.GUN_KISA[(i + 1) % 7], g]; }) });
      var bas = ui.girdi({ tur: 'time', deger: vs.bas, required: true }), bit = ui.girdi({ tur: 'time', deger: vs.bit, required: true });
      var sure = KY.dk(vs.bit) - KY.dk(vs.bas), bitElle = false;
      bit.addEventListener('input', function () { bitElle = true; });
      bas.addEventListener('change', function () { if (!bitElle && /^\d\d:\d\d$/.test(bas.value)) bit.value = KY.saat(KY.dk(bas.value) + sure); });
      var kim = kimSec(x || o.kim || null), ders = dersGirdi(x ? x.ders : o.ders), uyari = el('p', { class: 'uyari-satir', role: 'alert' });
      function gunler() { return x ? [+gunSec.value] : gunSec.al().map(Number).sort(); }
      function yaz(tekrar) {
        var G = gunler(), k, cakisan, imza;
        if (!G.length) { uyari.textContent = 'En az bir gün seçin.'; return false; }
        if (!/^\d\d:\d\d$/.test(bas.value) || !/^\d\d:\d\d$/.test(bit.value)) { uyari.textContent = 'Başlangıç ve bitiş saatini yazın.'; (bas.value ? bit : bas).focus(); return false; }
        if (bit.value <= bas.value) { uyari.textContent = 'Bitiş saati başlangıçtan sonra olmalı.'; bit.focus(); return false; }
        k = kim.al(); if (!k) { uyari.textContent = B.ozelMi() ? 'Öğrenci için kısa bir ad yazın.' : 'Sınıfın kısa adını yazın.'; kim.odak(); return false; }
        cakisan = P.filter(function (y) { return (!x || y.id !== x.id) && G.indexOf(y.gun) >= 0 && y.bas < bit.value && y.bit > bas.value; })[0];
        imza = G.join() + bas.value + bit.value;
        if (cakisan && uyarilan !== imza) { uyarilan = imza; uyari.textContent = GUNLER[cakisan.gun - 1] + ' ' + saatler(cakisan) + ' saatinde “' + baslik(cakisan) + '” var. Yine de kaydetmek için bir kez daha basın.'; return false; }
        if (!x && P.length + G.length > KY.EN.program) { uyari.textContent = 'Programa en çok ' + KY.EN.program + '\u00a0ders yazılır; ' + (KY.EN.program - P.length) + ' yer kaldı.'; return false; }
        var yeniler = G.map(function (g) {
          var y = { id: x ? x.id : V.kimlik(), gun: g, bas: bas.value, bit: bit.value, etiket: k.etiket, ders: KY.kirp(ders.girdi.value, KY.BOY.ders), sinif: k.sinif };
          if (k.ogr) y.ogr = k.ogr; return y;
        });
        return B.kaydet(function (a) {
          if (!Array.isArray(a.program)) a.program = [];
          yeniler.forEach(function (y) {
            var i = -1; a.program.forEach(function (z, j) { if (z && z.id === y.id) i = j; });
            if (i >= 0) a.program[i] = y; else if (a.program.length < KY.EN.program) a.program.push(y);
          });
        }, x ? 'Ders güncellendi.' : yeniler.length > 1 ? yeniler.length + '\u00a0ders eklendi.' : 'Ders eklendi.').then(function (t) {
          if (!t) { uyari.textContent = 'Kaydedilemedi. Yazdıklarınız burada duruyor; yeniden deneyin.'; return false; }
          if (tekrar) B.sonra(function () { form(null, { gun: G[0], ders: yeniler[0].ders, kim: null }); });
          return true;
        });
      }
      var icerik = [
        x ? ui.alan('Gün', gunSec) : ui.alan('Gün', gunSec, { ipucu: 'Aynı saatte haftada birkaç gün varsa günleri birlikte seçin.' }),
        el('div', { class: 'prg-saatler' }, ui.alan('Başlangıç', bas), ui.alan('Bitiş', bit)),
        kim.oge, ui.alan('Ders (isteğe bağlı)', ders.girdi), ders.oneri, uyari];
      ui.pencere({ baslik: x ? 'Dersi düzelt' : 'Ders ekle', icerik: icerik,
        eylemler: x ? [{ ad: 'Sil', tur: 'sade', etiket: 'Dersi sil', tikla: function () { sil(x); } }, { ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: function () { return yaz(false); } }]
          : [{ ad: 'Vazgeç' }, { ad: 'Kaydet, yeni ders', tur: 'ikinci', tikla: function () { return yaz(true); } }, { ad: 'Kaydet', tur: 'ana', tikla: function () { return yaz(false); } }] });
    }
    function sil(x) {
      B.kaydet(function (a) { a.program = (Array.isArray(a.program) ? a.program : []).filter(function (y) { return !y || y.id !== x.id; }); }, 'Ders programdan silindi. Defterdeki satırları duruyor.', function (a) {
        if (!Array.isArray(a.program)) a.program = [];
        if (!a.program.some(function (y) { return y && y.id === x.id; })) a.program.push(x);
      });
    }
    function gunKopyala() {
      var P = liste(), dolu = GUNLER.map(function (g, i) { return [i + 1, g]; }).filter(function (g) { return P.some(function (x) { return x.gun === g[0]; }); });
      var kaynak = ui.secim({ secenekler: dolu, secili: dolu[0][0] }), hedef = ui.cipSecim({ etiket: 'Hangi günlere?', coklu: true, secili: [], secenekler: GUNLER.map(function (g, i) { return [i + 1, T.GUN_KISA[(i + 1) % 7], g]; }) }), uyari = el('p', { class: 'uyari-satir', role: 'alert' });
      ui.pencere({ baslik: 'Bir günü kopyala', icerik: [ui.alan('Hangi gün?', kaynak), ui.alan('Hangi günlere?', hedef), uyari],
        eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Kopyala', tur: 'ana', tikla: function () {
          var k = +kaynak.value, H = hedef.al().map(Number).filter(function (g) { return g !== k; }), yeni = [];
          if (!H.length) { uyari.textContent = 'Başka bir gün seçin.'; return false; }
          H.forEach(function (g) { P.filter(function (x) { return x.gun === k; }).forEach(function (x) {
            if (P.some(function (y) { return y.gun === g && y.bas === x.bas && KY.ayniGrup(x, y); })) return;
            var y = JSON.parse(JSON.stringify(x)); y.id = V.kimlik(); y.gun = g; yeni.push(y);
          }); });
          if (!yeni.length) { uyari.textContent = 'Bu dersler seçtiğiniz günlerde zaten var.'; return false; }
          if (P.length + yeni.length > KY.EN.program) { uyari.textContent = 'Programa en çok ' + KY.EN.program + '\u00a0ders yazılır; ' + (KY.EN.program - P.length) + ' yer kaldı.'; return false; }
          var idler = {}; yeni.forEach(function (y) { idler[y.id] = 1; });
          return B.kaydet(function (a) { if (!Array.isArray(a.program)) a.program = []; yeni.forEach(function (y) { a.program.push(y); }); }, yeni.length + '\u00a0ders kopyalandı.',
            function (a) { a.program = (Array.isArray(a.program) ? a.program : []).filter(function (y) { return !y || !idler[y.id]; }); });
        } }] });
    }

    /* ---------- tatil ---------- */
    function tatilForm() {
      var ilk = ui.girdi({ tur: 'date', deger: T.bugun() }), son = ui.girdi({ tur: 'date' }), adG = ui.girdi({ en: KY.BOY.tatil, yer: 'ör. Yarıyıl tatili', autocomplete: 'off' }), uyari = el('p', { class: 'uyari-satir', role: 'alert' });
      ui.pencere({ baslik: 'Tatil günü işaretle', icerik: [el('p', 'İşaretlediğiniz günlerde dersler Bugün ekranında görünmez; programınız değişmez.'),
        el('div', { class: 'prg-saatler' }, ui.alan('İlk gün', ilk), ui.alan('Son gün', son)), el('p', { class: 'ikincil' }, 'Tek günse son günü boş bırakın.'), ui.alan('Adı (isteğe bağlı)', adG), uyari],
        eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'İşaretle', tur: 'ana', tikla: function () {
          var a = ilk.value, b = son.value || a, G = [], H = tatiller(), var_ = {}, m = KY.kirp(adG.value, KY.BOY.tatil), i, g;
          if (!T.gecerli(a)) { uyari.textContent = 'İlk günü seçin.'; ilk.focus(); return false; }
          if (!T.gecerli(b) || b < a) { uyari.textContent = 'Son gün, ilk günden önce olamaz.'; son.focus(); return false; }
          if (T.gunFark(b, a) > 120) { uyari.textContent = 'Bir kerede en çok 120 gün işaretlenir.'; return false; }
          H.forEach(function (h) { var_[h.g] = 1; });
          for (i = 0, g = a; g <= b; i++, g = T.ekle(a, i)) if (!var_[g]) G.push(m ? { id: g, g: g, ad: m } : { id: g, g: g });
          if (!G.length) { uyari.textContent = 'Bu günler zaten işaretli.'; return false; }
          if (H.length + G.length > KY.EN.tatil) { uyari.textContent = 'En çok ' + KY.EN.tatil + ' tatil günü saklanır. Yeni gün için geçmiş günlerden silin.'; return false; }
          return B.kaydet(function (k) { if (!Array.isArray(k.tatil)) k.tatil = []; G.forEach(function (x) { k.tatil.push(x); }); }, G.length > 1 ? G.length + '\u00a0gün tatil olarak işaretlendi.' : 'Tatil günü işaretlendi.', function (k) { tatilCikar(k, G); });
        } }] });
    }
    function tatilCikar(k, G) { var s = {}; G.forEach(function (x) { s[x.g] = 1; }); k.tatil = (Array.isArray(k.tatil) ? k.tatil : []).filter(function (x) { return !x || !s[x.g]; }); }
    function tatilSil(G) { return B.kaydet(function (k) { tatilCikar(k, G); }, 'Tatil işareti kaldırıldı.', function (k) { if (!Array.isArray(k.tatil)) k.tatil = []; tatilCikar(k, G); G.forEach(function (x) { k.tatil.push(x); }); }); }
    /* Art arda gelen aynı adlı günler tek satır: "22 Ocak – 6 Şubat · Yarıyıl tatili" */
    function tatilObek(H) {
      var O = [];
      H.forEach(function (x) { var s = O[O.length - 1]; if (s && (s.ad || '') === (x.ad || '') && T.ekle(s.son, 1) === x.g) { s.son = x.g; s.L.push(x); } else O.push({ ilk: x.g, son: x.g, ad: x.ad || '', L: [x] }); });
      return O;
    }
    function tatilKart(H) {
      var bugun = T.bugun(), O = tatilObek(H).filter(function (o) { return o.son >= bugun; }), k = el('section', { class: 'kart' }, ui.baslik('gunes', 'Tatil günleri'));
      if (O.length) k.appendChild(el('ul', { class: 'liste' }, O.map(function (o) {
        return el('li', { class: 'ogr-satir' }, el('span', { class: 'ogr-satir-ad' }, T.trTarih(o.ilk, { gun: o.ilk === o.son }) + (o.son !== o.ilk ? ' – ' + T.trTarih(o.son) : ''), o.ad ? el('span', { class: 'ikincil ogr-blok' }, o.ad) : null),
          ui.dugme('Kaldır', { tur: 'sade', etiket: T.trTarih(o.ilk) + ' tatil işaretini kaldır', tikla: function () { tatilSil(o.L); } }));
      })));
      else k.appendChild(el('p', 'Yaklaşan tatil günü işaretli değil.'));
      k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Tatil günü işaretle', { simge: 'arti', tikla: tatilForm })));
      return k;
    }

    /* ---------- çizelge ---------- */
    function renkNo(P) { var G = KY.gruplar(P, []); return function (x) { var i, n = 0; for (i = 0; i < G.length; i++) if (KY.ayniGrup(G[i], x)) { n = i; break; } return n % 5; }; }
    function cizelge(P, H) {
      var hb = T.haftaBasi(), bugun = T.bugun(), sonGun = P.reduce(function (m, x) { return Math.max(m, x.gun); }, 5), renk = renkNo(P), g, S = {}, saatL;
      P.forEach(function (x) { S[x.bas] = 1; }); saatL = Object.keys(S).sort();
      var k = el('div', { class: 'prg-izgara g' + sonGun });
      k.style.setProperty('--prg-gun', String(sonGun));
      saatL.forEach(function (s, i) { var e = el('span', { class: 'prg-saat', 'aria-hidden': 'true' }, nokta(s)); e.style.gridRow = String(i + 2); k.appendChild(e); });
      for (g = 1; g <= sonGun; g++) k.appendChild(gunCiz(g));
      return k;
      function gunCiz(n) {
        var iso = T.ekle(hb, n - 1), D = P.filter(function (x) { return x.gun === n; }).sort(KY.dersSira), t = KY.tatilde(H, iso), bu = iso === bugun, yuva = {}, h;
        D.forEach(function (x) { (yuva[x.bas] = yuva[x.bas] || []).push(x); });
        h = el('div', { class: 'prg-gun-bas' }, el('h3', GUNLER[n - 1]), ikincil(T.trTarih(iso)), bu ? ui.rozet('Bugün', 'iyi') : null, t ? ui.rozet(t.ad || 'Tatil', 'sari') : null,
          ui.dugme('', { tur: 'sade', simge: 'arti', sinif: 'simgeli prg-ekle', etiket: GUNLER[n - 1] + ' gününe ders ekle', tikla: function () { form(null, { gun: n }); } }));
        h.style.gridColumn = String(n + 1);
        return el('section', { class: 'prg-gun' + (bu ? ' bugun-gun' : '') + (t ? ' tatil-gun' : ''), 'aria-label': GUNLER[n - 1] }, h,
          D.length ? el('ul', { class: 'prg-dersler' }, Object.keys(yuva).sort().map(function (s) {
            var li = el('li', yuva[s].map(function (x) {
              return el('button', { type: 'button', class: 'prg-ders prg-r' + renk(x), 'aria-label': GUNLER[n - 1] + ' ' + saatler(x) + ', ' + baslik(x) + '. Düzelt', onclick: function () { form(x); } },
                el('span', { class: 'prg-ders-saat' }, saatler(x)), el('b', ad(x).replace(/(\S)-(?=\S)/g, '$1\u2060-\u2060')), x.ders ? el('span', x.ders) : null);      // “8-A” dar kutuda ortadan bölünmesin
            }));
            li.style.gridColumn = String(n + 1); li.style.gridRow = String(saatL.indexOf(s) + 2);
            return li;
          })) : el('p', { class: 'prg-bos ikincil' }, 'Ders yok'));
      }
    }
    function ozetKart(P) {
      var G = KY.gruplar(P, []), dk = P.reduce(function (n, x) { return n + KY.dk(x.bit) - KY.dk(x.bas); }, 0);
      return el('section', { class: 'kart' }, ui.baslik('liste', 'Haftanız'),
        el('p', el('b', P.length + '\u00a0ders'), ' · ', T.dkYaz(dk)),
        el('ul', { class: 'liste' }, G.map(function (g) {
          var n = P.filter(function (x) { return KY.ayniGrup(x, g); }).length;
          return el('li', { class: 'ogr-satir' }, el('span', { class: 'ogr-satir-ad' }, baslik(g), el('span', { class: 'ikincil ogr-blok' }, 'haftada ' + n + '\u00a0ders')),
            ui.dugme('Defteri aç', { tur: 'sade', etiket: baslik(g) + ' defterini aç', tikla: function () { B.git('defter', { grup: g }); } }));
        })));
    }

    /* ---------- kopyala, takvim, yazdır ---------- */
    function metin(P) {
      return GUNLER.map(function (g, i) { var D = P.filter(function (x) { return x.gun === i + 1; }).sort(KY.dersSira); return D.length ? g + '\n' + D.map(function (x) { return '  ' + saatler(x) + '  ' + baslik(x); }).join('\n') : null; }).filter(Boolean).join('\n\n');
    }
    function kopyala(P) { ui.kopyala(metin(P)).then(function (t) { ui.bildir(t ? 'Haftanız metin olarak kopyalandı; istediğiniz yere yapıştırabilirsiniz.' : 'Kopyalanamadı.', t ? undefined : { tur: 'uyari' }); }); }
    function takvime(P, H) {
      var son = yilSonu(T.bugun());
      ui.onayla({ siz: true, baslik: 'Takvime ekle', metin: P.length + '\u00a0ders, ' + T.trTarih(son, { yil: true }) + ' gününe kadar her hafta yinelenecek biçimde bir takvim dosyasına yazılır; işaretli tatil günleri atlanır. Dosyayı açınca telefonunuzun ya da bilgisayarınızın takvimi sorar. Program değişirse takviminiz kendiliğinden değişmez.', evet: 'Dosyayı indir', hayir: 'Vazgeç' })
        .then(function (t) { if (t) { ui.dosyaIndir('ders-programim.ics', ics(P, H, T.bugun(), baslik), 'text/calendar'); ui.bildir('Takvim dosyası indirildi.'); } });
    }
    function yazdir(P) {
      var sonGun = P.reduce(function (m, x) { return Math.max(m, x.gun); }, 5), S = {}, saatL;
      P.forEach(function (x) { S[x.bas] = 1; }); saatL = Object.keys(S).sort();
      B.yazdir('Ders programı', el('div', { class: 'tablo-kap' }, el('table', { class: 'tablo ogr-baski-program' }, el('thead', el('tr', el('th', { scope: 'col' }, 'Saat'), GUNLER.slice(0, sonGun).map(function (g) { return el('th', { scope: 'col' }, g); }))),
        el('tbody', saatL.map(function (s) {
          return el('tr', el('th', { scope: 'row' }, nokta(s)), GUNLER.slice(0, sonGun).map(function (g, i) { return el('td', P.filter(function (x) { return x.gun === i + 1 && x.bas === s; }).map(function (x) { return el('div', el('b', baslik(x)), el('br'), saatler(x)); })); }));
        })))));
    }

    /* ---------- ekran ---------- */
    function ekran(kap) {
      var P = liste(), H = tatiller();
      if (!P.length) {
        kap.appendChild(ui.bos({ simge: 'takvim', baslik: 'Programınız boş', metin: 'İlk dersinizi ekleyin; aynı ders her hafta yinelenir.', eylem: { ad: 'Ders ekle', tikla: function () { form(null, { gun: KY.gunNo(T.bugun()) > 5 && !B.ozelMi() ? 1 : KY.gunNo(T.bugun()) }); } } }));
        if (H.length) kap.appendChild(tatilKart(H));
        return;
      }
      kap.appendChild(el('div', { class: 'dugmeler prg-arac' },
        ui.dugme('Ders ekle', { tur: 'ana', simge: 'arti', tikla: function () { form(null); } }),
        ui.dugme('Bir günü kopyala', { simge: 'liste', tikla: gunKopyala })));
      kap.appendChild(el('section', { class: 'kart prg-kart', 'aria-label': 'Haftalık çizelge' }, cizelge(P, H), el('div', { class: 'prg-son' }, ikincil('Bir dersi düzeltmek için üstüne dokunun.'), el('div', { class: 'dugmeler' },
        ui.dugme('Takvime ekle', { tur: 'sade', simge: 'takvim', tikla: function () { takvime(P, H); } }),
        ui.dugme('Yazdır', { tur: 'sade', simge: 'belge', tikla: function () { yazdir(P); } }),
        ui.dugme('Metin olarak kopyala', { tur: 'sade', simge: 'paylas', tikla: function () { kopyala(P); } })))));
      kap.appendChild(el('div', { class: 'izgara iki prg-alt' }, ozetKart(P), tatilKart(H)));
    }

    /* Takvim için: [{t, bitis, ad}] */
    function tatilAraliklari() { return tatilObek(tatiller()).map(function (o) { return { t: o.ilk, bitis: o.son !== o.ilk ? o.son : undefined, ad: o.ad || 'Tatil' }; }); }
    return { ekran: ekran, liste: liste, tatiller: tatiller, tatilAraliklari: tatilAraliklari, ad: ad, baslik: baslik, saatler: saatler, form: form, tatilForm: tatilForm, tatilSil: tatilSil, kimSec: kimSec, dersGirdi: dersGirdi,
      _ics: function () { return ics(liste(), tatiller(), T.bugun(), baslik); }, _metin: function () { return metin(liste()); } };
  };
  CM.ogrProgram.ics = ics; CM.ogrProgram.GUNLER = GUNLER; CM.ogrProgram.nokta = nokta;
})();
