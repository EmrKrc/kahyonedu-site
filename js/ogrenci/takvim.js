/* Kahyon Çalışma Masası · Sınav takvimi ekranı + CM.ics (takvim dosyası üretici) + CM.takvimYaklasan().
   Resmî tarihler yalnız veri/sinavlar.json'dan okunur (CM.sinav); null tarih "açıklanınca eklenecek" olur.
   Öğrencinin kendi tarihleri: takvimIsaret.ozel = [{id, tarih, ad}].
   Bu dosya kabuk olmadan da yüklenebilir (veli sayfası CM.ics için): CM.ekran yoksa ekran kaydı yapılmaz. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};

  /* ════════ CM.ics · RFC 5545 takvim dosyası (saf işlevler) ════════
     olay: { id, baslik, tarih:'YYYY-AA-GG', bitis:'YYYY-AA-GG' (son gün, dahil; isteğe bağlı),
             saat:'SS:DD' (verilmezse tüm gün), sureDk (saatliyse; varsayılan 30),
             aciklama, adres (https…), tekrar:'FREQ=WEEKLY;BYDAY=SU',
             alarmGun:[3,1] (tüm günde: o kadar gün önce 09.00; saatlide: o kadar gün önce aynı saat),
             alarmDk:[0,30] (yalnız saatli: o kadar dakika önce) }
     Saatli etkinlikler "yüzen" yerel saatle yazılır (cihazın saat dilimi; VTIMEZONE gerekmez). */
  function iki(n) { return (n < 10 ? '0' : '') + n; }
  function isoGecerli(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var p = s.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return d.getUTCFullYear() === +p[0] && d.getUTCMonth() === +p[1] - 1 && d.getUTCDate() === +p[2];
  }
  function isoEkle(s, gun) {
    var p = s.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + gun));
    return d.getUTCFullYear() + '-' + iki(d.getUTCMonth() + 1) + '-' + iki(d.getUTCDate());
  }
  function icsKacis(s) {
    return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
  }
  function baytSay(kod) { return kod < 0x80 ? 1 : kod < 0x800 ? 2 : kod < 0x10000 ? 3 : 4; }
  /* Satırı 75 bayta (UTF-8) katlar; çok baytlı harf bölünmez. Devam satırı tek boşlukla başlar. */
  function icsKatla(satir) {
    var harfler = Array.from(satir), cikti = [], simdi = '', bayt = 0, sinir = 75;
    harfler.forEach(function (h) {
      var b = baytSay(h.codePointAt(0));
      if (bayt + b > sinir) { cikti.push(simdi); simdi = ' '; bayt = 1; }
      simdi += h; bayt += b;
    });
    cikti.push(simdi);
    return cikti;
  }
  function icsUid(olay) {
    var ham = String(olay.id || (olay.baslik + '-' + olay.tarih)), temiz = '', i, k;
    for (i = 0; i < ham.length; i++) { k = ham.charCodeAt(i); temiz += /[A-Za-z0-9._-]/.test(ham[i]) ? ham[i] : '-' + k.toString(36); }
    return temiz.slice(0, 120) + '@calisma.kahyon';
  }
  function icsUret(olaylar, s) {
    s = s || {};
    var simdi = s.simdi instanceof Date ? s.simdi : new Date();
    var damga = simdi.getUTCFullYear() + iki(simdi.getUTCMonth() + 1) + iki(simdi.getUTCDate()) + 'T' + iki(simdi.getUTCHours()) + iki(simdi.getUTCMinutes()) + iki(simdi.getUTCSeconds()) + 'Z';
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kahyon//Calisma Masasi//TR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    if (s.ad) L.push('X-WR-CALNAME:' + icsKacis(s.ad));
    (olaylar || []).forEach(function (o) {
      if (!o || !isoGecerli(o.tarih) || !String(o.baslik || '').trim()) return;
      var saatli = typeof o.saat === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(o.saat);
      var bitis = isoGecerli(o.bitis) && o.bitis >= o.tarih ? o.bitis : o.tarih;
      L.push('BEGIN:VEVENT', 'UID:' + icsUid(o), 'DTSTAMP:' + damga);
      if (saatli) {
        var p = o.tarih.split('-'), hm = o.saat.split(':'), sure = Math.max(1, Math.round(+o.sureDk || 30));
        var son = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], +hm[0], +hm[1] + sure));
        L.push('DTSTART:' + o.tarih.replace(/-/g, '') + 'T' + hm[0] + hm[1] + '00');
        L.push('DTEND:' + son.getUTCFullYear() + iki(son.getUTCMonth() + 1) + iki(son.getUTCDate()) + 'T' + iki(son.getUTCHours()) + iki(son.getUTCMinutes()) + '00');
      } else {
        L.push('DTSTART;VALUE=DATE:' + o.tarih.replace(/-/g, ''));
        L.push('DTEND;VALUE=DATE:' + isoEkle(bitis, 1).replace(/-/g, ''));
        L.push('TRANSP:TRANSPARENT');
      }
      if (typeof o.tekrar === 'string' && /^[A-Z0-9=;,+-]+$/.test(o.tekrar)) L.push('RRULE:' + o.tekrar);
      L.push('SUMMARY:' + icsKacis(String(o.baslik).trim()));
      if (o.aciklama) L.push('DESCRIPTION:' + icsKacis(o.aciklama));
      if (typeof o.adres === 'string' && /^https?:\/\/[^\s]+$/.test(o.adres)) L.push('URL:' + o.adres);
      var alarmlar = [];
      (Array.isArray(o.alarmGun) ? o.alarmGun : []).forEach(function (n) {
        n = Math.round(+n); if (!isFinite(n) || n < 0 || n > 365) return;
        if (saatli) alarmlar.push(n === 0 ? 'PT0M' : '-P' + n + 'D');
        else alarmlar.push(n === 0 ? 'PT9H' : n === 1 ? '-PT15H' : '-P' + (n - 1) + 'DT15H');   // n gün önce 09.00
      });
      if (saatli) (Array.isArray(o.alarmDk) ? o.alarmDk : []).forEach(function (m) {
        m = Math.round(+m); if (!isFinite(m) || m < 0 || m > 40320) return;
        alarmlar.push(m === 0 ? 'PT0M' : '-PT' + m + 'M');
      });
      alarmlar.forEach(function (t) {
        L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsKacis(String(o.baslik).trim()), 'TRIGGER:' + t, 'END:VALARM');
      });
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    var cikti = [];
    L.forEach(function (x) { icsKatla(x).forEach(function (y) { cikti.push(y); }); });
    return cikti.join('\r\n') + '\r\n';
  }
  function icsIndir(ad, olaylar, s) {
    var dosya = String(ad || 'takvim').replace(/\.ics$/i, '').replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 60) + '.ics';
    var metin = icsUret(olaylar, s);
    if (CM.ui && CM.ui.dosyaIndir) CM.ui.dosyaIndir(dosya, metin, 'text/calendar');
    else {
      var blob = new Blob([metin], { type: 'text/calendar;charset=utf-8' }), u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = dosya; a.style.display = 'none'; document.body.appendChild(a); a.click();
      setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(u); }, 4000);
    }
    return metin;
  }
  CM.ics = { uret: icsUret, indir: icsIndir, katla: icsKatla, kacis: icsKacis };

  /* ════════ resmî tarihler → dönemler ════════ */
  function T() { return CM.ui.tarih; }
  function profilAl() { return (CM.veri && CM.veri.al('profil', null)) || {}; }
  function ozelAl() {
    var o = (CM.veri.al('takvimIsaret', {}) || {}).ozel;
    return (Array.isArray(o) ? o : []).filter(function (x) { return x && isoGecerli(x.tarih) && x.ad; });
  }
  function ucretGecerli(u) { return !!u && typeof u === 'object' && typeof u.tutar === 'number' && isFinite(u.tutar) && u.tutar > 0 && typeof u.yil === 'number' && isFinite(u.yil); }
  function aralik(d) { return Array.isArray(d) && isoGecerli(d[0]) ? [d[0], isoGecerli(d[1]) && d[1] >= d[0] ? d[1] : d[0]] : null; }
  function ortakOnEk(adlar) {
    if (adlar.length < 2) return adlar[0] || '';
    var on = adlar[0], i;
    adlar.forEach(function (a) { i = 0; while (i < on.length && i < a.length && on[i] === a[i]) i++; on = on.slice(0, i); });
    on = on.replace(/[\s(\-–·:,/]+$/, '');
    if (adlar.every(function (a) { return a === on || /[\s\-–(]/.test(a.charAt(on.length)); })) return on;
    return on.replace(/\S+$/, '').replace(/[\s(\-–·:,/]+$/, '');
  }
  /* Aynı başvuru dönemini paylaşan kayıtlar tek "dönem"dir (YKS'nin üç oturumu; ALES/1-2-3 ayrı dönemler). */
  function donemler(profil) {
    var S = CM.sinav, p = S && S.program ? S.program(profil.program) : null;
    if (!p) return [];
    var kayitlar = (p.tarihler || []).filter(Boolean);
    var akt = S.aktif(profil), otKod = akt ? akt.oturumlar.map(function (o) { return o.kod; }) : [];
    if (akt && akt.alan) kayitlar = kayitlar.filter(function (x) {
      return !Array.isArray(x.oturumlar) || !x.oturumlar.length || x.oturumlar.some(function (k) { return otKod.indexOf(k) >= 0; });
    });
    var harita = {}, sira = [];
    kayitlar.forEach(function (k, i) {
      var b = aralik(k.basvuru), an = b ? b.join('|') : 'tek-' + i;
      if (!harita[an]) { harita[an] = { anahtar: an, kayitlar: [], basvuru: b, gec: null, sonuc: null, kaynak: null, ucret: null, belge: null, tercih: null, program: p }; sira.push(harita[an]); }
      var d = harita[an];
      d.kayitlar.push(k);
      if (!d.gec) d.gec = aralik(k.gecBasvuru);
      if (!d.sonuc && isoGecerli(k.sonuc)) d.sonuc = k.sonuc;
      if (!d.kaynak && k.kaynak) d.kaynak = k.kaynak;
      if (!d.ucret && ucretGecerli(k.ucret)) d.ucret = k.ucret;
      if (!d.belge && isoGecerli(k.girisBelgesi)) d.belge = k.girisBelgesi;
      if (!d.tercih) d.tercih = aralik(k.tercih);
    });
    sira.forEach(function (d) {
      var on = ortakOnEk(d.kayitlar.map(function (k) { return String(k.ad || ''); }));
      d.ad = on.length >= 4 ? on : (p.kisaAd || p.ad);
      // "e-YDS 2027/7 Arapça/Rusça" + "e-YDS 2027/8 Almanca/Fransızca" → "e-YDS 2027/7–8" (yalnız "e-YDS" kalıp oturum numarası kaybolmasın)
      var adlar = d.kayitlar.map(function (k) { return String(k.ad || ''); });
      if (adlar.length > 1) {
        var ham = adlar[0], hi;
        adlar.forEach(function (x) { hi = 0; while (hi < ham.length && hi < x.length && ham[hi] === x[hi]) hi++; ham = ham.slice(0, hi); });
        var nolar = adlar.map(function (x) { var m = /^(\d+)(?!\d)/.exec(x.slice(ham.length)); return m ? m[1] : null; });
        if (/\/$/.test(ham) && nolar.every(Boolean)) d.ad = ham + nolar.join('–');
      }
      var gunler = d.kayitlar.map(function (k) { return k.tarih; }).filter(isoGecerli).sort();
      d.ilk = gunler[0] || null; d.son = gunler[gunler.length - 1] || null;
      d.bitti = d.son ? d.son < T().bugun() : false;
    });
    sira.sort(function (a, b) { return (a.ilk || '9999') < (b.ilk || '9999') ? -1 : (a.ilk || '9999') > (b.ilk || '9999') ? 1 : 0; });
    return sira;
  }
  /* Öğrencinin seçtiği dönem (profil.sinavTarihi bir resmî kayda denk geliyorsa); yoksa sıradaki. */
  function seciliDonem(L, profil) {
    var bugun = T().bugun(), sec = profil.sinavTarihi, bulunan = null;
    if (isoGecerli(sec)) L.forEach(function (d) { if (!bulunan && d.kayitlar.some(function (k) { return k.tarih === sec; })) bulunan = d; });
    if (bulunan) return { donem: bulunan, secilmis: true };
    var gelecek = L.filter(function (d) { return d.son && d.son >= bugun; });
    return { donem: gelecek[0] || L[0] || null, secilmis: false };
  }
  /* Öğrencinin kendi işareti: takvimIsaret.adim = {'<program>:<ilk kaydın adı>': {basvuru:1, ucret:1, belge:1, tercih:1}} */
  var TUR_ALAN = { 'basvuru-bas': 'basvuru', 'basvuru-bit': 'basvuru', 'gec-basvuru': 'basvuru', 'giris-belgesi': 'belge', 'tercih': 'tercih' };
  function adimAl() { var o = (CM.veri.al('takvimIsaret', {}) || {}).adim; return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
  function isaretAnahtar(d) { var k = d.kayitlar[0] || {}; return String(k.id || (d.program.kod + ':' + (k.ad || d.anahtar))); }
  function isaretli(d, alan) { var a = adimAl()[isaretAnahtar(d)]; return !!(a && typeof a === 'object' && a[alan] === 1); }
  function olayIsaretli(d, o) { return !!TUR_ALAN[o.tur] && isaretli(d, TUR_ALAN[o.tur]); }
  function donemOlaylari(d) {
    var O = [];
    if (d.basvuru) {
      O.push({ tur: 'basvuru-bas', tarih: d.basvuru[0], ad: d.ad + ' başvurusu başlıyor' });
      O.push({ tur: 'basvuru-bit', tarih: d.basvuru[1], ad: d.ad + ' başvurusunun son günü' });
    }
    if (d.gec) O.push({ tur: 'gec-basvuru', tarih: d.gec[0], bitis: d.gec[1], ad: d.ad + ' geç başvuru' + (d.gec[0] === d.gec[1] ? ' günü' : ' günleri') });
    if (d.belge) O.push({ tur: 'giris-belgesi', tarih: d.belge, ad: d.ad + ' giriş belgesi' });
    d.kayitlar.forEach(function (k) { if (isoGecerli(k.tarih)) O.push({ tur: 'sinav', tarih: k.tarih, ad: k.ad, saat: k.saat || null }); });
    if (d.sonuc) O.push({ tur: 'sonuc', tarih: d.sonuc, ad: d.ad + ' sonuçları (planlanan tarih)' });
    if (d.tercih) O.push({ tur: 'tercih', tarih: d.tercih[0], bitis: d.tercih[1], ad: d.ad + ' tercih dönemi' });
    return O;
  }
  var KAYNAK_NOTU = 'Tarihler ÖSYM/MEB takvimindendir; değişebilir. Resmî duyuruyu izle.';
  function donemIcs(d) {
    var bugun = T().bugun();
    return donemOlaylari(d).filter(function (o) { return (o.bitis || o.tarih) >= bugun; }).map(function (o) {
      return {
        id: 'cm-' + d.program.kod + '-' + o.tur + '-' + o.tarih + (o.tur === 'sinav' ? '-' + o.ad : ''),
        baslik: o.ad, tarih: o.tarih, bitis: o.bitis || null,
        aciklama: KAYNAK_NOTU + (o.tur === 'sinav' && !o.saat ? ' Sınav saati kılavuzda ya da duyuruda açıklanır.' : '') + (o.tur === 'sinav' && o.saat ? ' Saat: ' + String(o.saat).replace(':', '.') + '.' : '') + (d.kaynak ? ' Kaynak: ' + d.kaynak : ''),
        adres: d.kaynak || null,
        alarmGun: o.tur === 'basvuru-bit' ? [3, 1] : o.tur === 'tercih' ? [1] : []
      };
    });
  }
  function ozelIcs(x) { return { id: 'cm-ozel-' + x.id, baslik: x.ad, tarih: x.tarih, aciklama: 'Masadayım’da kendi eklediğin tarih.', alarmGun: [1] }; }

  /* Bugün ekranı için: önümüzdeki `gun` (varsayılan 7) gün içindeki başvuru başlangıcı/bitişi, geç başvuru ve
     öğrencinin kendi tarihleri. → [{tur:'basvuru-bas|basvuru-bit|gec-basvuru|ozel', ad, tarih, gun, metin, kaynak}] (yakından uzağa) */
  CM.takvimYaklasan = function (gun) {
    if (!CM.ui || !CM.veri || !CM.sinav) return [];
    gun = gun == null ? 7 : gun;
    var t = T(), bugun = t.bugun(), profil = profilAl(), L = donemler(profil), sec = seciliDonem(L, profil), C = [];
    function kalan(n) { return n === 0 ? 'bugün' : n === 1 ? 'yarın' : n + '\u00a0gün sonra'; }
    (sec.donem ? [sec.donem] : []).forEach(function (d) {
      donemOlaylari(d).forEach(function (o) {
        if (o.tur === 'sinav' || o.tur === 'sonuc' || olayIsaretli(d, o)) return;
        var n = t.gunFark(o.tarih, bugun), m;
        if ((o.tur === 'gec-basvuru' || o.tur === 'tercih') && n < 0 && o.bitis >= bugun) n = 0;
        if (n < 0 || n > gun) return;
        if (o.tur === 'basvuru-bas') m = d.ad + ' başvurusu ' + kalan(n) + ' başlıyor.';
        else if (o.tur === 'basvuru-bit') m = d.ad + ' başvurusunun son günü ' + (n === 0 ? 'bugün.' : kalan(n) + ' (' + t.trTarih(o.tarih) + ').');
        else if (o.tur === 'giris-belgesi') m = d.ad + ' giriş belgesi ' + (n === 0 ? 'bugün açılıyor.' : kalan(n) + ' açılıyor.');
        else if (o.tur === 'tercih') m = d.ad + ' tercihleri ' + (t.gunFark(o.tarih, bugun) < 0 ? 'açık, son gün ' + t.trTarih(o.bitis) + '.' : kalan(n) + ' başlıyor.');
        else m = d.ad + ' geç başvurusu ' + (n === 0 ? 'bugün yapılabiliyor.' : kalan(n) + '.');
        C.push({ tur: o.tur, ad: o.ad, tarih: o.tarih, gun: n, metin: m, kaynak: d.kaynak || null });
      });
    });
    ozelAl().forEach(function (x) {
      var n = t.gunFark(x.tarih, bugun);
      if (n < 0 || n > gun) return;
      C.push({ tur: 'ozel', ad: x.ad, tarih: x.tarih, gun: n, metin: x.ad + ' ' + kalan(n) + '.', kaynak: null });
    });
    // İzlenen kamu ilanlarının son başvuru günleri (ilan.js yüklüyse)
    if (typeof CM.ilanYaklasan === 'function') { try { C = C.concat(CM.ilanYaklasan(gun)); } catch (e) { /* ilan verisi yoksa yalnız sınav tarihleri */ } }
    C.sort(function (a, b) { return a.gun - b.gun; });
    return C;
  };

  if (!CM.ekran || !CM.ui) return;       // kabuk yoksa (veli sayfası) yalnız CM.ics kullanılır

  /* ════════ ekran ════════ */
  var ui = CM.ui, el = ui.el, V = CM.veri, S = CM.sinav;

  function aralikYaz(a) {
    var t = T();
    if (a[0] === a[1]) return t.trTarih(a[0], { yil: true, gun: true });
    var ayniYil = a[0].slice(0, 4) === a[1].slice(0, 4);
    if (a[0].slice(0, 7) === a[1].slice(0, 7)) return (+a[0].slice(8)) + '–' + t.trTarih(a[1], { yil: true });
    return t.trTarih(a[0], ayniYil ? {} : { yil: true }) + ' – ' + t.trTarih(a[1], { yil: true });
  }
  function gunYaz(n) { return n === 0 ? 'bugün' : n === 1 ? 'yarın' : n + '\u00a0gün sonra'; }
  /* Bir satırın durumu: {metin, tur (rozet sınıfı), gecti} */
  function durumTek(tarih) {
    var n = T().gunFark(tarih, T().bugun());
    if (n < 0) return { metin: 'geçti', tur: '', gecti: true };
    return { metin: gunYaz(n), tur: n <= 7 ? 'sari' : 'iyi', gecti: false };
  }
  function durumAralik(a) {
    var t = T(), bugun = t.bugun(), b = t.gunFark(a[0], bugun), s = t.gunFark(a[1], bugun);
    if (s < 0) return { metin: 'geçti', tur: '', gecti: true };
    if (b > 0) return { metin: 'başlamasına ' + b + '\u00a0gün', tur: b <= 7 ? 'sari' : 'iyi', gecti: false };
    return { metin: s === 0 ? 'açık · bugün son gün' : 'açık · bitmesine ' + s + '\u00a0gün', tur: s <= 7 ? 'sari' : 'iyi', gecti: false };
  }
  function disBag(adres, ad) {
    return el('a', { href: adres, target: '_blank', rel: 'noopener noreferrer', class: 'tk-bag' }, ad, el('span', { class: 'gizli' }, ' (yeni sekmede açılır)'), ui.simge('baglanti', { boyut: 18 }));
  }
  function indirBildir(n) {
    ui.bildir(n + ' tarih takvim dosyasına yazıldı. Dosyayı açınca cihazının takvimi eklemeyi sorar.');
  }

  /* ════════ tek kısa tarih kartı: Başvuru · Geç başvuru · Ücret · Giriş belgesi · Sınav · Sonuç · Tercih ════════
     Bilinmeyen alan = null = "Açıklanınca eklenecek". Ücret geçen yılınsa yılı açıkça yazılır. */
  var BOS = 'Açıklanınca eklenecek';
  function ucretYaz(d) {
    var u = d.ucret, y = d.ilk ? d.ilk.slice(0, 4) : null;
    if (!u) return null;
    var tl = u.tutar.toLocaleString('tr-TR') + ' TL', birim = typeof u.birim === 'string' && u.birim ? u.birim + ' ' : '';
    if (y && String(u.yil) === y) return birim + tl;
    return u.yil + ' ücreti: ' + birim + tl + '; ' + (y || 'yeni yıl') + ' açıklanınca eklenecek.';
  }
  function ucretKaynak(u) {
    try { var h = new URL(u.kaynak).hostname; return h ? 'Kaynak: ' + h : null; } catch (e) { return null; }
  }
  /* Kartın satırları + bilinmeyenlerin tek satırı. Program düzeyinde `adimYok:[…]` o adımın satırını gizler (veri gelirse görünür). */
  function satirlariKur(d) {
    var t = T(), S = [], tek = d.kayitlar.length === 1, yok = Array.isArray(d.program.adimYok) ? d.program.adimYok : [], bilinmeyen = [];
    function gorunur(ad, dolu) { return !!dolu || yok.indexOf(ad) < 0; }
    function durumu(r) {
      var du = r.aralik ? durumAralik(r.aralik) : r.gun ? durumTek(r.gun) : null;
      r.durum = du; r.gecti = !!(du && du.gecti);
    }
    var basvurdu = isaretli(d, 'basvuru');
    if (d.basvuru) S.push({ id: 'basvuru', etiket: 'Başvuru', deger: aralikYaz(d.basvuru), aralik: d.basvuru, isaret: 'basvuru', isaretAd: 'Başvurdum' });
    else bilinmeyen.push('başvuru');
    if (d.gec) S.push({ id: 'gec', etiket: 'Geç başvuru', deger: basvurdu ? 'Gerekmiyor' : aralikYaz(d.gec), aralik: basvurdu ? null : d.gec, gerekmiyor: basvurdu });
    if ((d.basvuru || d.ucret) && gorunur('ucret', d.ucret)) S.push({ id: 'ucret', etiket: 'Ücret', deger: ucretYaz(d), bosGizli: true, isaret: 'ucret', isaretAd: 'Ücreti yatırdım' });
    if (!d.ucret && gorunur('ucret', null)) bilinmeyen.push('ücret');
    if (d.belge) S.push({ id: 'belge', etiket: 'Giriş belgesi', deger: t.trTarih(d.belge, { yil: true, gun: true }), gun: d.belge, isaret: 'belge', isaretAd: 'Belgemi aldım' });
    else bilinmeyen.push('giriş belgesi');
    d.kayitlar.forEach(function (k, i) {
      var var_ = isoGecerli(k.tarih);
      S.push({ id: 'sinav' + i, etiket: tek ? 'Sınav' : k.ad, deger: var_ ? t.trTarih(k.tarih, { yil: true, gun: true }) + (k.saat ? ' · ' + String(k.saat).replace(':', '.') : '') : null, gun: var_ ? k.tarih : null,
        ek: k.aciklama || null, sinav: true, saatYok: var_ && !k.saat });
    });
    if (d.sonuc) S.push({ id: 'sonuc', etiket: 'Sonuç (planlanan)', deger: t.trTarih(d.sonuc, { yil: true, gun: true }), gun: d.sonuc });
    else bilinmeyen.push('sonuç');
    if (d.tercih) S.push({ id: 'tercih', etiket: 'Tercih', deger: aralikYaz(d.tercih), aralik: d.tercih, isaret: 'tercih', isaretAd: 'Tercihimi yaptım' });
    else if (gorunur('tercih', null)) bilinmeyen.push('tercih');
    S.forEach(function (r) {
      durumu(r);
      r.isaretli = !!r.isaret && isaretli(d, r.isaret);
      r.bitti = r.isaretli || r.gecti || !!r.gerekmiyor || (r.id === 'ucret' && d.bitti);
    });
    // Sıradaki adım: tarihi olan ilk bitmemiş satır; ücret, başvurulduktan sonra (sınav geçmediyse) tarihsiz de sıra olabilir.
    var ilk = null;
    S.forEach(function (r) {
      if (ilk || r.bitti) return;
      if (r.aralik || r.gun || (r.id === 'ucret' && basvurdu && !d.bitti)) ilk = r;
    });
    if (ilk) ilk.sirada = true;
    return { satirlar: S, bilinmeyen: bilinmeyen };
  }
  function isaretYaz(anahtar, alan, deger) {
    return V.degistir('takvimIsaret', function (o) {
      if (!o.adim || typeof o.adim !== 'object' || Array.isArray(o.adim)) o.adim = {};
      var a = o.adim[anahtar];
      if (!a || typeof a !== 'object' || Array.isArray(a)) a = o.adim[anahtar] = {};
      if (deger) a[alan] = 1;
      else { delete a[alan]; if (!Object.keys(a).length) delete o.adim[anahtar]; }
    }, {});
  }
  function isaretDegistir(d, r, deger) {
    var anahtar = isaretAnahtar(d), imza = anahtar + '|' + r.isaret;
    return isaretYaz(anahtar, r.isaret, deger).then(function () {
      CM.ekran.yenile();
      var b = document.querySelectorAll('[data-tkk]'), i;
      for (i = 0; i < b.length; i++) if (b[i].getAttribute('data-tkk') === imza) { try { b[i].focus({ preventScroll: true }); } catch (x) { /* yok say */ } break; }
      ui.bildir(deger ? '“' + r.isaretAd + '” olarak işaretlendi.' : 'İşaret kaldırıldı.', { geriAl: function () {
        isaretYaz(anahtar, r.isaret, !deger).then(function () { CM.ekran.yenile(); });
      } });
    });
  }
  function satirCiz(d, r) {
    var durumYazi = r.sirada && r.durum ? ' · ' + r.durum.metin : (r.gecti && !r.isaretli ? ' · geçti' : '');
    var dugme = null;
    if (r.isaret) {
      dugme = ui.dugme(r.isaretAd, {
        tur: 'ikinci', sinif: 'kucuk tkk-isaret', simge: r.isaretli ? 'tik' : null,
        etiket: d.ad + ' · ' + r.etiket + ': ' + r.isaretAd,
        tikla: function () { isaretDegistir(d, r, !r.isaretli); }
      });
      dugme.setAttribute('aria-pressed', r.isaretli ? 'true' : 'false');
      dugme.setAttribute('data-tkk', isaretAnahtar(d) + '|' + r.isaret);
    }
    return el('li', { class: 'tkk-satir' + (dugme ? ' tkk-dugmeli' : ' tkk-duz') + (r.sirada ? ' tkk-sirada' : '') + (r.bitti ? ' tkk-bitti' : '') + (r.deger ? '' : ' tkk-bos') },
      el('div', { class: 'tkk-metin' },
        el('span', { class: 'tkk-etiket' }, r.etiket, r.sirada ? ui.rozet('Sıradaki', 'mavi') : null),
        r.deger || !r.bosGizli ? el('span', { class: 'tkk-deger rakam' }, r.deger || BOS, durumYazi ? el('span', { class: 'tkk-durum' }, durumYazi) : null) : null,
        r.ek ? el('span', { class: 'ikincil tkk-ek' }, r.ek) : null),
      dugme);
  }

  function donemKart(d, secili) {
    var veri = S.hazir && S.veri ? S.veri() : null, ics = donemIcs(d), kur = satirlariKur(d), satirlar = kur.satirlar, bil = kur.bilinmeyen.slice();
    var bilYazi = null;
    if (bil.length) { var sonAd = bil.pop(); bilYazi = (bil.length ? bil.join(', ') + ' ve ' + sonAd : sonAd); bilYazi = bilYazi.charAt(0).toLocaleUpperCase('tr') + bilYazi.slice(1) + ' açıklanınca eklenecek.'; }
    return el('section', { class: 'tk-donem tkk-kart' + (secili ? ' tk-secili' : '') },
      el('div', { class: 'kart-ust' }, el('h3', { class: 'tk-donem-ad' }, d.ad), secili ? ui.rozet(secili, 'mavi') : null),
      el('ol', { class: 'tkk-liste', 'aria-label': d.ad + ' tarihleri' }, satirlar.map(function (r) { return satirCiz(d, r); })),
      bilYazi ? el('p', { class: 'ikincil tkk-bil' }, bilYazi) : null,
      el('small', { class: 'ikincil tkk-kontrol' }, (satirlar.some(function (r) { return r.saatYok; }) ? 'Saat kılavuzda ya da duyuruda açıklanır. ' : '') +
        (d.ucret && ucretKaynak(d.ucret) ? 'Ücret kaynağı: ' + ucretKaynak(d.ucret).replace('Kaynak: ', '') + '. ' : '') +
        (veri && veri.guncelleme ? 'Son kontrol: ' + T().trTarih(veri.guncelleme, { yil: true }) + '. ' : '') + 'Tarihler değişebilir.'),
      el('div', { class: 'dugmeler' },
        ics.length ? ui.dugme('Takvime ekle', { simge: 'takvim', sinif: 'kucuk', etiket: d.ad + ' tarihlerini takvim dosyası olarak indir', tikla: function () { icsIndir('kahyon-' + d.ad, ics, { ad: d.ad }); indirBildir(ics.length); } }) : null,
        d.kaynak ? disBag(d.kaynak, 'Resmî sayfa') : null));
  }

  function ozelPencere(kayit) {
    var t = T(), bugun = t.bugun(), pk = (CM.veri.al('profil', {}) || {}).program || '';
    var ad = ui.girdi({ en: 60, deger: kayit ? kayit.ad : '', yer: 'Okul sınavı, deneme günü…' });
    var tarih = ui.girdi({ tur: 'date', deger: kayit ? kayit.tarih : '', min: t.ekle(bugun, -30), max: t.ekle(bugun, 1100) });
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    var hazir = el('div', { class: 'cipler', role: 'group', 'aria-label': 'Hazır adlar' }, ['Okul sınavı', 'Deneme günü', 'Kurs denemesi', pk === 'lgs' ? 'Sözlü sınav' : pk === 'yks' || pk === 'msu' ? 'Özel yetenek sınavı' : 'Sözlü / mülakat'].map(function (x) {
      return el('button', { type: 'button', class: 'cip', onclick: function () { ad.value = x; tarih.focus(); } }, x);
    }));
    ui.cipDuzen(hazir);
    function kaydet() {
      var a = ad.value.trim();
      if (!a) { hata.textContent = 'Kısa bir ad yaz.'; ad.focus(); return false; }
      if (!isoGecerli(tarih.value)) { hata.textContent = 'Bir tarih seç.'; tarih.focus(); return false; }
      return V.degistir('takvimIsaret', function (o) {
        if (!Array.isArray(o.ozel)) o.ozel = [];
        if (kayit) { V.yoksaKoy(o.ozel, kayit); o.ozel.forEach(function (x) { if (x.id === kayit.id) { x.ad = a; x.tarih = tarih.value; } }); }
        else o.ozel.push({ id: V.kimlik(), tarih: tarih.value, ad: a });
      }, {}).then(function () { ui.bildir(kayit ? 'Tarih düzeltildi.' : 'Tarih eklendi.'); CM.ekran.yenile(); });
    }
    function sil() {
      var eski = kayit;
      return V.degistir('takvimIsaret', function (o) { o.ozel = (o.ozel || []).filter(function (x) { return x.id !== eski.id; }); }, {}).then(function () {
        CM.ekran.yenile();
        ui.bildir('Tarih silindi.', { geriAl: function () {
          V.degistir('takvimIsaret', function (o) { if (!Array.isArray(o.ozel)) o.ozel = []; o.ozel.push(eski); }, {}).then(function () { CM.ekran.yenile(); });
        } });
      });
    }
    ui.pencere({
      baslik: kayit ? 'Tarihi düzelt' : 'Kendi tarihini ekle',
      icerik: el('div', { class: 'yigin' }, ui.alan('Ad', ad), kayit ? null : hazir, ui.alan('Tarih', tarih), hata),
      eylemler: (kayit ? [{ ad: 'Sil', tur: 'sade', tikla: sil }] : []).concat([{ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: kaydet }])
    });
  }

  function ciz(kap) {
    var t = T(), bugun = t.bugun(), profil = profilAl(), lgsMi = profil.program === 'lgs';
    var L = S.hazir ? donemler(profil) : [], sec = seciliDonem(L, profil), ozel = ozelAl().slice().sort(function (a, b) { return a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : 0; });
    var program = S.hazir && profil.program ? S.program(profil.program) : null;
    var veri = S.hazir && S.veri ? S.veri() : null;

    /* --- yaklaşanlar --- */
    var yakin = [];
    (sec.secilmis || L.length < 2 ? (sec.donem ? [sec.donem] : []) : L).forEach(function (d) {
      donemOlaylari(d).forEach(function (o) { if (o.tarih >= bugun && !olayIsaretli(d, o)) yakin.push({ tarih: o.tarih, ad: o.ad }); });
    });
    ozel.forEach(function (x) { if (x.tarih >= bugun) yakin.push({ tarih: x.tarih, ad: x.ad, ozel: true }); });
    yakin.sort(function (a, b) { return a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : 0; });
    var ustKart = null;
    if (yakin.length) {
      var ilk = yakin[0], n = t.gunFark(ilk.tarih, bugun);
      ustKart = el('section', { class: 'kart vurgu tk-ust' },
        ui.baslik('alarm', 'Sıradaki tarih'),
        el('div', { class: 'tk-ust-govde' },
          el('div', { class: 'tk-ust-sayi' }, el('span', { class: 'buyuk-sayi rakam' }, n === 0 ? 'Bugün' : String(n)), n === 0 ? null : el('span', { class: 'ikincil' }, 'gün sonra')),
          el('div', { class: 'yigin sik' }, el('b', ilk.ad), el('span', { class: 'ikincil' }, t.trTarih(ilk.tarih, { yil: true, gun: true })))),
        yakin.length > 1 ? el('ul', { class: 'tk-sonraki' }, yakin.slice(1, 4).map(function (y) {
          return el('li', el('span', y.ad), el('span', { class: 'ikincil rakam' }, t.trTarih(y.tarih, { yil: y.tarih.slice(0, 4) !== bugun.slice(0, 4) }) + ' · ' + gunYaz(t.gunFark(y.tarih, bugun))));
        })) : null);
    }

    /* --- resmî tarihler --- */
    var resmiKart;
    if (!S.hazir) {
      resmiKart = ui.kart(ui.baslik('bina', 'Resmî tarihler'), ui.kutu('dikkat', 'Sınav bilgileri yüklenemedi', 'Bağlantın gelince sayfayı yenile; kendi tarihlerin yerinde duruyor.'));
    } else if (!program) {
      resmiKart = ui.kart(ui.baslik('bina', 'Resmî tarihler'), ui.davet({ simge: 'takvim', metin: 'Sınavını seç; başvuru, sınav ve sonuç tarihleri burada sıralansın.', eylem: { ad: 'Sınavını seç', tur: 'ana', tikla: function () { CM.ekran.git('ayarlar', 'profil'); } } }));
    } else {
      var govde = [];
      if (program.durumNotu) {
        // Aynı bilgi tek kısa cümle + açılır: "Son sınav…" cümlesi görünür, kalanı Ayrıntı içinde.
        var dCum = String(program.durumNotu).split('. '), dIx = 0, dKalan;
        dCum.forEach(function (c, i) { if (!dIx && c.indexOf('Son sınav') === 0) dIx = i; });
        dKalan = dCum.filter(function (c, i) { return i !== dIx; }).map(function (c) { return c.replace(/\.$/, '') + '.'; });
        if (isoGecerli(program.sonUygulama) && !L.some(function (d) { return d.ilk; })) dKalan.push('Bu arada aşağıdan kendi hedef tarihini ekleyebilirsin.');
        govde.push(ui.kutu('dikkat', null, dCum[dIx].replace(/\.$/, '') + '.', { neden: dKalan.join(' '), nedenAd: 'Ayrıntı' }));
      }
      var gelecek = L.filter(function (d) { return !d.bitti; });
      if (L.length > 1) {
        var elleMi = isoGecerli(profil.sinavTarihi) && !sec.secilmis && profil.sinavTarihi >= bugun;
        var secenekler = [['', 'Sıradaki resmî tarihi say']].concat(gelecek.filter(function (d) { return d.ilk; }).map(function (d) { return [d.ilk, d.ad + ' · ' + t.trTarih(d.ilk, { yil: true })]; }));
        if (elleMi) secenekler.push([profil.sinavTarihi, 'Kendi girdiğin tarih · ' + t.trTarih(profil.sinavTarihi, { yil: true })]);
        var secKutu = ui.secim({
          secenekler: secenekler, secili: sec.secilmis ? sec.donem.ilk : (elleMi ? profil.sinavTarihi : ''),
          degisti: function (v) {
            V.degistir('profil', function (p) { p.sinavTarihi = v || null; }, {}).then(function () {
              ui.bildir(v ? 'Oturumun değişti; gün sayacı da bu tarihe göre sayar.' : 'Sıradaki resmî tarih sayılacak.');
              CM.ekran.yenile();
            });
          }
        });
        govde.push(ui.alan('Gireceğin oturum', secKutu, { ipucu: 'Bugün ekranındaki gün sayacı ve yaklaşan başvuru hatırlatması seçtiğin oturuma göre çalışır.' }));
      }
      /* Kontrol üç haftadan eskiyse tarihe güvenilmesin: sakin not, resmî takvim bağlantısı (22.12). */
      var kontrol = S.veri && S.veri() ? S.veri().guncelleme : null;
      if (isoGecerli(kontrol) && t.ekle(kontrol, 21) < bugun) govde.push(ui.kutu('dikkat', null, el('div', { class: 'yigin sik' },
        el('p', 'Bu tarihler ' + t.trTarih(kontrol, { yil: true }) + ' günü kontrol edildi. ' + (lgsMi ? 'Sınavdan' : 'Başvurmadan') + ' önce resmî takvime bak.'),
        program.kaynaklar && program.kaynaklar.takvim ? disBag(program.kaynaklar.takvim, 'Resmî sınav takvimi') : null)));
      if (!L.length && !program.durumNotu) govde.push(el('p', 'Bu sınav için takvimde kayıt yok; açıklanınca eklenecek.'));
      var ana = sec.donem, digerleri = L.filter(function (d) { return d !== ana; });
      if (ana) govde.push(donemKart(ana, L.length > 1 ? (sec.secilmis ? 'Seçtiğin oturum' : 'Sıradaki') : null));
      if (CM.ekran.var('sonra')) govde.push(ui.satir({ simge: 'bayrak', baslik: 'Sınavdan sonra', alt: 'Sonuç tarihi ve resmî kılavuz', tikla: function () { CM.ekran.git('sonra'); } }));
      if (digerleri.length) govde.push(ui.akordeon('Diğer oturumlar (' + digerleri.length + ')', el('div', { class: 'yigin genis' }, digerleri.map(function (d) { return donemKart(d, null); }))));
      resmiKart = ui.kart(el('div', { class: 'kart-ust' }, el('h2', { class: 'kart-baslik' }, (program.kisaAd || program.ad) + ' · resmî tarihler'), ui.rozet(program.kurum || 'Resmî', '')), govde);
    }

    /* --- kendi tarihlerin --- */
    var ozelKart = ui.kart(el('div', { class: 'kart-ust' }, ui.baslik('takvim', 'Kendi tarihlerin'),
      ozel.length ? ui.dugme('Tarih ekle', { simge: 'arti', sinif: 'kucuk', tikla: function () { ozelPencere(null); } }) : null));
    if (!ozel.length) ozelKart.appendChild(ui.davet({ simge: 'bayrak', metin: 'Okul sınavını ya da deneme gününü ekle; resmî tarihlerle aynı sırada görünür.', eylem: { ad: 'Tarih ekle', simge: 'arti', tikla: function () { ozelPencere(null); } } }));
    else ozelKart.appendChild(el('div', { class: 'liste' }, ozel.map(function (x) {
      var d = durumTek(x.tarih);
      return ui.satir({ simge: 'bayrak', baslik: x.ad, alt: t.trTarih(x.tarih, { yil: true, gun: true }), sag: ui.rozet(d.metin, d.tur), etiket: x.ad + ', ' + t.trTarih(x.tarih, { yil: true }) + ', ' + d.metin + '. Düzelt ya da sil', tikla: function () { ozelPencere(x); } });
    })));

    /* --- hepsini indir + notlar --- */
    var hepsi = [];
    (L.length > 1 ? (sec.donem ? [sec.donem] : []) : L).forEach(function (d) { donemIcs(d).forEach(function (o) { hepsi.push(o); }); });
    ozel.forEach(function (x) { if (x.tarih >= bugun) hepsi.push(ozelIcs(x)); });
    var notKart = ui.kart(ui.baslik('zil', 'Takvimine taşı'),
      el('p', 'Tarihleri kendi takvimine ekle; ' + (lgsMi ? 'sınav gününden' : 'başvurunun son gününden') + ' 3 gün ve 1 gün önce hatırlatır.'),
      ui.kutu('resmi', 'Tarihler değişebilir', el('div', { class: 'yigin sik' },
        el('p', (lgsMi ? 'Sınavdan' : 'Başvurmadan') + ' önce resmî duyuruya bak.'),
        program && program.kaynaklar && program.kaynaklar.takvim ? disBag(program.kaynaklar.takvim, 'Resmî sınav takvimi') : null,
        veri && veri.guncelleme ? el('small', 'Buradaki veri en son ' + t.trTarih(veri.guncelleme, { yil: true }) + ' günü kontrol edildi.') : null)),
      hepsi.length ? el('div', { class: 'dugmeler' }, ui.dugme('Hepsini takvime ekle', { tur: 'ana', simge: 'indir', tikla: function () { icsIndir('kahyon-sinav-takvimi', hepsi, { ad: 'Sınav takvimi' }); indirBildir(hepsi.length); } })) : null,
      hepsi.length ? ui.neden(hepsi.length + ' gelecek tarih tek dosyaya (.ics) yazılır.', 'Dosya yalnız cihazına iner. Tarih değişirse dosyayı yeniden indirip eklemen gerekir.' + (L.length > 1 ? ' Öbür oturumları kendi kartlarındaki “Takvime ekle” ile ekleyebilirsin.' : ''), { ad: 'Dosya nereye gider?' }) : el('p', { class: 'ikincil' }, 'Eklenecek gelecek tarih yok.'));

    var disKart = CM.disders ? CM.disders.takvimKart() : null;
    var sol = el('div', { class: 'tk-kol' }, resmiKart, ustKart), sag = el('div', { class: 'tk-kol' }, ozelKart, disKart, notKart);
    kap.appendChild(el('div', { class: 'tk-duzen' }, sol, sag));
  }

  CM.ekran.kaydet({ kod: 'takvim', ad: 'Sınav takvimi', kisaAd: 'Takvim', simge: 'takvim', sira: 95, grup: 'daha', ciz: ciz });
})();
