/* Kahyon Çalışma Masası · Dışarıdan aldığım dersler (özel ders, kurs/dershane, etüt, okulun destek kursu, online canlı ders).
   Kayıtlar yalnız bu cihazda. Ücret, ödeme ve hoca telefonu yazılmaz; hoca/kurum adı isteğe bağlıdır ve hiçbir özete girmez.
   disDersler[]: {id, ders:kod|null, tur:'ozel'|'kurs'|'etut'|'dyk'|'online', hoca?, tekrar:'hafta'|'tek',
                  gun:0-6 (haftalık), tarih:'ISO' (tek seferlik), saat:'SS:DD', sure:dk, bas:'ISO',
                  iptal:['ISO'] (haftalık: bu tarihte ders yok), tasi:{'ISO asıl tarih': {tarih, saat}}}
   hocayaSor[]: {id, kaynak:'yanlis'|'test'|'konu', ref, ders|null, konu|null, metin, tarih, soruldu:'ISO'|null}
   disDersNot[]: {id, dersId, tarih, islendi, odev, teslim:'ISO'|'', sonraki, odevBitti:'ISO'|null}   (ders sonu üç satır + ödev)
   Plana kendiliğinden sabit blok olarak girer (plan.js okur), o saatler çalışma süresinden düşülür; ders süresi çalışma süresine KATILMAZ. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  if (!ui || !V || !S || !CM.ekran) return;
  var takip = CM.takip = CM.takip || {};
  var D = CM.disders = CM.disders || {};

  var TUR = [['ozel', 'Özel ders'], ['kurs', 'Kurs / dershane'], ['etut', 'Etüt'], ['dyk', 'Okulun destek kursu (DYK)'], ['online', 'Online canlı ders']];
  var TUR_AD = {}; TUR.forEach(function (x) { TUR_AD[x[0]] = x[1]; });
  var TUR_BUGUN = { ozel: 'özel dersin', kurs: 'kursun', etut: 'etüdün', dyk: 'destek kursun', online: 'online dersin' };
  var SIRA = [1, 2, 3, 4, 5, 6, 0];

  function kopya(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  function liste() { var L = V.al('disDersler', []); return Array.isArray(L) ? L.filter(Boolean) : []; }
  function notlar() { var L = V.al('disDersNot', []); return Array.isArray(L) ? L.filter(Boolean) : []; }
  function sorular() { var L = V.al('hocayaSor', []); return Array.isArray(L) ? L.filter(Boolean) : []; }
  function dersAd(kod) { return kod ? (S.dersAd(kod) || 'Ders') : null; }
  function yenile() { CM.ekran.yenile(); }
  function gunYaz(iso) { return T.trTarih(iso, { gun: true }); }
  function iki(n) { return ('0' + n).slice(-2); }
  function saatOk(s) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s)); }
  function bitis(saat, sure) { var m = (+saat.slice(0, 2)) * 60 + (+saat.slice(3, 5)) + sure; m = Math.min(m, 24 * 60 - 1); return iki(Math.floor(m / 60)) + ':' + iki(m % 60); }
  function sureYaz(dk) { return T.dkYaz(dk); }
  function baslik(x) { return (TUR_AD[x.tur] || 'Ders') + (dersAd(x.ders) ? ' · ' + dersAd(x.ders) : ''); }
  function kisalt(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; }

  /* ════════ ders saatleri ════════ */
  function olay(x, tarih, saat, asil, tasindi) { return { id: x.id, ders: x, tarih: tarih, saat: saat, sure: x.sure, asil: asil, tasindi: !!tasindi }; }
  /* [bas, bit] aralığındaki (bugün ve sonrası dahil, iptaller ve ertelemeler uygulanmış) ders saatleri */
  D.olaylar = function (bas, bit) {
    var out = [], gunler = [], d = bas, n = 0;
    while (d <= bit && n++ < 400) { gunler.push(d); d = T.ekle(d, 1); }
    liste().forEach(function (x) {
      if (x.tekrar === 'tek') { if (x.tarih >= bas && x.tarih <= bit && saatOk(x.saat)) out.push(olay(x, x.tarih, x.saat, x.tarih)); return; }
      if (!(x.sure > 0) || !saatOk(x.saat)) return;
      var iptal = x.iptal || [], tasi = x.tasi || {};
      gunler.forEach(function (g) {
        if (T.cozumle(g).getDay() !== x.gun || g < (x.bas || '0000-00-00') || iptal.indexOf(g) >= 0 || tasi[g]) return;
        out.push(olay(x, g, x.saat, g));
      });
      Object.keys(tasi).forEach(function (asil) {
        var t = tasi[asil];
        if (t && t.tarih >= bas && t.tarih <= bit && iptal.indexOf(asil) < 0) out.push(olay(x, t.tarih, saatOk(t.saat) ? t.saat : x.saat, asil, true));
      });
    });
    out.sort(function (a, b) { return a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : a.saat < b.saat ? -1 : a.saat > b.saat ? 1 : 0; });
    return out;
  };
  /* Bir tarihteki ders dakikası (plan: "müsait değilim" sayılır) */
  D.dkGun = function (iso) { return D.olaylar(iso, iso).reduce(function (a, o) { return a + (o.sure > 0 ? o.sure : 0); }, 0); };
  /* Haftalık şablonda bir haftanın gününe (0 Pazar … 6) düşen düzenli ders dakikası */
  D.sablonDk = function (gun) { return liste().reduce(function (a, x) { return a + (x.tekrar !== 'tek' && x.gun === gun && x.sure > 0 ? x.sure : 0); }, 0); };
  /* Haftanın (Pazartesi = hb) ders toplamı: {dk, adet} */
  D.haftaOzet = function (hb) { var L = D.olaylar(hb, T.ekle(hb, 6)); return { dk: L.reduce(function (a, o) { return a + o.sure; }, 0), adet: L.length }; };
  D.var = function () { return liste().length > 0; };
  D.turAd = function (x) { return (x && TUR_AD[x.tur]) || 'Dışarıdan ders'; };

  /* ════════ hocaya soracaklarım ════════ */
  D.hocayaVarMi = function (kaynak, ref) { return sorular().some(function (s) { return s.kaynak === kaynak && s.ref === ref && !s.soruldu; }); };
  /* k = {kaynak, ref, ders, konu, metin} → Promise<'eklendi'|'cikarildi'> (zaten açık varsa çıkarır) */
  D.hocayaIsaretle = function (k) {
    var var_ = D.hocayaVarMi(k.kaynak, k.ref), sonuc = var_ ? 'cikarildi' : 'eklendi';
    return V.degistir('hocayaSor', function (L) {
      if (var_) { for (var i = L.length - 1; i >= 0; i--) if (L[i] && L[i].kaynak === k.kaynak && L[i].ref === k.ref && !L[i].soruldu) L.splice(i, 1); }
      else L.push({ id: V.kimlik(), kaynak: k.kaynak, ref: k.ref || null, ders: k.ders || null, konu: k.konu || null, metin: kisalt(k.metin, 120), tarih: T.bugun(), soruldu: null });
    }, []).then(function () { return sonuc; });
  };
  function acikSorular(dersKod) {
    return sorular().filter(function (s) { return !s.soruldu && (!dersKod || !s.ders || s.ders === dersKod); });
  }
  D.acikSoruSayisi = function (dersKod) { return acikSorular(dersKod).length; };

  function soruOge(s, olaySonrasi) {
    var y = s.kaynak === 'yanlis' ? (V.al('yanlislar', []) || []).filter(function (x) { return x && x.id === s.ref; })[0] : null;
    var ad = (y && (S.konu(y.konu) ? S.konu(y.konu).ad : dersAd(y.ders))) || s.metin || 'Soru';
    var kaynakAd = s.kaynak === 'yanlis' ? 'Yanlış defterinden' : s.kaynak === 'test' ? 'Testten' : 'Konudan';
    return el('div', { class: 'tk-yanlis dd-soru' },
      el('div', { class: 'sira ara' }, el('h3', ad), ui.rozet(kaynakAd, '')),
      y && y.not ? el('p', { class: 'tk-yanlis-not' }, y.not) : (s.metin && s.metin !== ad ? el('p', { class: 'ikincil' }, s.metin) : null),
      y && y.foto && takip.fotoKutu ? takip.fotoKutu(y.foto, ad) : null,
      el('div', { class: 'dugmeler' },
        ui.dugme('Sordum', { tur: 'ikinci', simge: 'tik', etiket: ad + ': hocaya sordum', tikla: function () {
          V.degistir('hocayaSor', function (L) { L.forEach(function (x) { if (x && x.id === s.id) x.soruldu = T.bugun(); }); }, []).then(function () { ui.bildir('Sorulmuş olarak işaretlendi.'); if (olaySonrasi) olaySonrasi(); yenile(); });
        } }),
        ui.dugme('Listeden çıkar', { tur: 'sade', simge: 'cop', etiket: ad + ': hocaya soracaklarımdan çıkar', tikla: function () {
          var yedek = kopya(s);
          V.degistir('hocayaSor', function (L) { for (var i = L.length - 1; i >= 0; i--) if (L[i] && L[i].id === s.id) L.splice(i, 1); }, []).then(function () {
            ui.bildir('Listeden çıkarıldı.', { geriAl: function () { V.degistir('hocayaSor', function (L) { L.push(yedek); }, []).then(yenile); } });
            if (olaySonrasi) olaySonrasi(); yenile();
          });
        } })));
  }

  /* ════════ ödev ve ders sonu notu ════════ */
  D.acikOdevler = function () {
    return notlar().filter(function (n) { return n.odev && !n.odevBitti; }).sort(function (a, b) { return (a.teslim || '9999') < (b.teslim || '9999') ? -1 : 1; });
  };
  function odevBitir(n, bitti) {
    return V.degistir('disDersNot', function (L) { L.forEach(function (x) { if (x && x.id === n.id) x.odevBitti = bitti ? T.bugun() : null; }); }, []).then(yenile);
  }
  function odevSatir(n) {
    var bugun = T.bugun(), gec = n.teslim && n.teslim < bugun;
    var x = liste().filter(function (d) { return d.id === n.dersId; })[0];
    return el('div', { class: 'satir dd-odev' },
      el('span', { class: 'satir-govde' }, el('span', { class: 'satir-baslik' }, kisalt(n.odev, 90)),
        el('span', { class: 'satir-alt' }, (x ? baslik(x) + ' · ' : '') + (n.teslim ? (gec ? 'teslim günü geçti: ' : 'teslim ') + gunYaz(n.teslim) : 'teslim günü yazılmadı'))),
      ui.dugme('Yaptım', { tur: 'ikinci', simge: 'tik', etiket: kisalt(n.odev, 40) + ': ödevi yaptım', tikla: function () { odevBitir(n, true).then(function () { ui.bildir('Ödev tamamlandı olarak işaretlendi.'); }); } }));
  }

  function sonrakiDers(x, tarih) {
    var L = D.olaylar(T.ekle(tarih, 1), T.ekle(tarih, 21)).filter(function (o) { return o.id === x.id; });
    return L.length ? L[0].tarih : '';
  }
  /* Ders sonu: üç satır (ne işlendi · ödev ve teslim günü · bir sonraki derse kadar) */
  D.dersSonuPencere = function (o) {
    var x = o.ders, var_ = notlar().filter(function (n) { return n.dersId === x.id && n.tarih === o.tarih; })[0];
    var islendi = ui.metinAlani({ deger: var_ ? var_.islendi : '', satir: 2, en: 200, yer: 'ör. Türev tanımı, 3 örnek soru' });
    var odev = ui.metinAlani({ deger: var_ ? var_.odev : '', satir: 2, en: 200, yer: 'ör. Kitap sayfa 45, 1–10. sorular (yoksa boş bırak)' });
    var teslim = ui.girdi({ tur: 'date', deger: var_ && var_.teslim ? var_.teslim : sonrakiDers(x, o.tarih), min: o.tarih });
    var sonraki = ui.metinAlani({ deger: var_ ? var_.sonraki : '', satir: 2, en: 200, yer: 'ör. Ödevi bitir, yanlış defterindeki 2 soruyu yeniden çöz' });
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    ui.pencere({
      baslik: 'Ders sonu · ' + gunYaz(o.tarih),
      icerik: [el('p', { class: 'ikincil' }, baslik(x) + ' · üç kısa satır yeter. Senin cihazlarında kalır.'),
        ui.alan('1. Bugün ne işlendi?', islendi), ui.alan('2. Verilen ödev', odev), ui.alan('Ödev teslim günü', teslim, { ipucu: 'Ödev yazdıysan Bugün ekranına ve Takvim’e düşer.' }),
        ui.alan('3. Bir sonraki derse kadar ne yapacaksın?', sonraki), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
        var v = { islendi: islendi.value.trim().slice(0, 200), odev: odev.value.trim().slice(0, 200), teslim: teslim.value, sonraki: sonraki.value.trim().slice(0, 200) };
        if (!v.islendi && !v.odev && !v.sonraki) { hata.textContent = 'En az bir satırı doldur.'; islendi.focus(); return false; }
        if (v.odev && v.teslim && !T.gecerli(v.teslim)) { hata.textContent = 'Teslim günü geçerli bir tarih olmalı.'; teslim.focus(); return false; }
        if (!v.odev) v.teslim = '';
        return V.degistir('disDersNot', function (L) {
          var e = L.filter(function (n) { return n && n.dersId === x.id && n.tarih === o.tarih; })[0];
          if (e) { e.islendi = v.islendi; e.odev = v.odev; e.teslim = v.teslim; e.sonraki = v.sonraki; if (!v.odev) e.odevBitti = null; }
          else L.push({ id: V.kimlik(), dersId: x.id, tarih: o.tarih, islendi: v.islendi, odev: v.odev, teslim: v.teslim, sonraki: v.sonraki, odevBitti: null });
        }, []).then(function () { ui.bildir(v.odev ? 'Ders notu kaydedildi; ödev Bugün ekranına düştü.' : 'Ders notu kaydedildi.'); yenile(); });
      } }]
    });
  };

  /* ════════ iptal, erteleme ════════ */
  function degistir(x, fn, mesaj) {
    var eski = kopya(x);
    return V.degistir('disDersler', function (L) { L.forEach(function (d) { if (d && d.id === x.id) fn(d); }); }, []).then(function () {
      ui.bildir(mesaj, { geriAl: function () { V.degistir('disDersler', function (L) { for (var i = 0; i < L.length; i++) if (L[i] && L[i].id === eski.id) L[i] = eski; }, []).then(yenile); } });
      yenile();
    });
  }
  function iptalEt(o) {
    var x = o.ders;
    if (x.tekrar === 'tek') {
      var yedek = kopya(x);
      return V.degistir('disDersler', function (L) { for (var i = L.length - 1; i >= 0; i--) if (L[i] && L[i].id === x.id) L.splice(i, 1); }, []).then(function () {
        ui.bildir(baslik(x) + ' iptal edildi; o günün planı kendini düzeltti.', { geriAl: function () { V.degistir('disDersler', function (L) { L.push(yedek); }, []).then(yenile); } });
        yenile();
      });
    }
    return degistir(x, function (d) { d.iptal = d.iptal || []; if (d.iptal.indexOf(o.asil) < 0) d.iptal.push(o.asil); if (d.tasi) delete d.tasi[o.asil]; }, gunYaz(o.tarih) + ' günkü ders iptal edildi; o haftanın planı kendini düzeltti.');
  }
  function ertelePencere(o) {
    var x = o.ders, tarih = ui.girdi({ tur: 'date', deger: o.tarih, min: T.bugun() }), saat = ui.girdi({ tur: 'time', deger: o.saat });
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    ui.pencere({
      baslik: 'Dersi ertele', icerik: [el('p', { class: 'ikincil' }, baslik(x) + ' · şimdiki: ' + gunYaz(o.tarih) + ', ' + T.saatYaz(o.saat)), ui.alan('Yeni gün', tarih), ui.alan('Yeni saat', saat), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Ertele', tur: 'ana', tikla: function () {
        if (!T.gecerli(tarih.value) || tarih.value < T.bugun()) { hata.textContent = 'Bugün ya da sonraki bir gün seç.'; tarih.focus(); return false; }
        if (!saatOk(saat.value)) { hata.textContent = 'Saati SS:DD biçiminde seç.'; saat.focus(); return false; }
        if (tarih.value === o.tarih && saat.value === o.saat) return undefined;
        var yt = tarih.value, ys = saat.value;
        return degistir(x, function (d) {
          if (d.tekrar === 'tek') { d.tarih = yt; d.saat = ys; return; }
          d.tasi = d.tasi || {};
          if (yt === o.asil && ys === d.saat) delete d.tasi[o.asil]; else d.tasi[o.asil] = { tarih: yt, saat: ys };
        }, 'Ders ' + gunYaz(yt) + ', ' + ys + ' saatine ertelendi; plan kendini düzeltti.');
      } }]
    });
  }

  /* ════════ ders penceresi (soruları göster, not yaz, iptal/ertele) ════════ */
  D.dersPencere = function (o) {
    var x = o.ders, p, soruKap = el('div', { class: 'yigin' });
    function sorulariCiz() {
      ui.bosalt(soruKap);
      var L = acikSorular(x.ders);
      soruKap.appendChild(el('h3', 'Hocaya soracakların (' + L.length + ')'));
      if (!L.length) soruKap.appendChild(el('p', { class: 'ikincil' }, 'Henüz soru yok. Yanlış defterinden, testten ya da konudan “Hocaya soracağım” ile biriktir.'));
      L.forEach(function (s) { soruKap.appendChild(soruOge(s, sorulariCiz)); });
    }
    sorulariCiz();
    var ozel = [el('p', { class: 'sira' }, ui.rozet(gunYaz(o.tarih), ''), el('b', T.saatYaz(o.saat) + '–' + T.saatYaz(bitis(o.saat, o.sure))), el('span', { class: 'ikincil' }, sureYaz(o.sure))),
      x.hoca ? el('p', { class: 'ikincil' }, x.hoca) : null, o.tasindi ? el('p', { class: 'ikincil' }, 'Bu ders ertelendi.') : null,
      soruKap,
      el('div', { class: 'yigin sik' },
        ui.dugme('Ders sonu: 3 satır yaz', { tur: 'ana', simge: 'kalem', sinif: 'tam', tikla: function () { p.kapat(); D.sonra(function () { D.dersSonuPencere(o); }); } }),
        ui.dugme('Bu günkü dersi iptal et', { tur: 'ikinci', sinif: 'tam', tikla: function () { p.kapat(); iptalEt(o); } }),
        ui.dugme('Başka güne / saate ertele', { tur: 'ikinci', sinif: 'tam', tikla: function () { p.kapat(); D.sonra(function () { ertelePencere(o); }); } }),
        ui.dugme('Dersi düzelt ya da sil', { tur: 'sade', sinif: 'tam', tikla: function () { p.kapat(); D.sonra(function () { dersPencere(x); }); } }))];
    p = ui.pencere({ baslik: baslik(x), genis: true, icerik: ozel, eylemler: [{ ad: 'Kapat', tur: 'ikinci' }] });
  };
  D.sonra = function (fn) { if (takip.sonra) takip.sonra(fn); else setTimeout(fn, 320); };

  /* ════════ ders ekle / düzelt ════════ */
  function dersPencere(x) {
    var yeni = !x, bugun = T.bugun();
    x = x || { tur: 'ozel', tekrar: 'hafta', gun: (T.cozumle(bugun).getDay()), saat: '17:00', sure: 60, ders: '', hoca: '' };
    var tur = ui.cipSecim({ etiket: 'Dersin türü', secenekler: TUR, secili: TUR_AD[x.tur] ? x.tur : 'ozel' });
    var dersler = S.dersler().map(function (d) { return { deger: d.kod, ad: d.ad }; });
    if (x.ders && !dersler.some(function (d) { return d.deger === x.ders; })) dersler.push({ deger: x.ders, ad: dersAd(x.ders) });
    var ders = ui.secim({ secenekler: dersler, bosAd: 'Ders belirtmeden', secili: x.ders || '', etiket: 'Hangi ders' });
    var hoca = ui.girdi({ deger: x.hoca || '', en: 40, yer: 'Hoca ya da kurum adı', autocomplete: 'off', 'aria-label': 'Hoca ya da kurum adı' });
    var tekrar = ui.cipSecim({ etiket: 'Ne sıklıkla', secenekler: [['hafta', 'Her hafta'], ['tek', 'Tek seferlik']], secili: x.tekrar === 'tek' ? 'tek' : 'hafta', degisti: gor });
    var gun = ui.secim({ secenekler: SIRA.map(function (g) { return { deger: String(g), ad: T.GUN[g] }; }), secili: String(x.gun != null ? x.gun : 1), etiket: 'Gün' });
    var tarih = ui.girdi({ tur: 'date', deger: x.tarih && x.tarih !== '0000-00-00' ? x.tarih : bugun, min: bugun, 'aria-label': 'Tarih' });
    var saat = ui.girdi({ tur: 'time', deger: saatOk(x.saat) ? x.saat : '17:00', 'aria-label': 'Başlangıç saati' });
    var sure = ui.sayiAlani({ deger: x.sure > 0 ? x.sure : 60, min: 15, max: 480, adim: 15, etiket: 'Ders süresi', birim: 'dakika' });
    var gunAlan = ui.alan('Gün', gun), tarihAlan = ui.alan('Tarih', tarih);
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    function gor() { var h = tekrar.al() === 'hafta'; gunAlan.hidden = !h; tarihAlan.hidden = h; }
    gor();
    var eylemler = [{ ad: 'Vazgeç', tur: 'ikinci' }];
    if (!yeni) eylemler.push({ ad: 'Sil', tur: 'sade', tikla: function () {
      var yedek = kopya(x);
      return V.degistir('disDersler', function (L) { for (var i = L.length - 1; i >= 0; i--) if (L[i] && L[i].id === x.id) L.splice(i, 1); }, []).then(function () {
        ui.bildir('Ders silindi. Ders notların ve ödevlerin yerinde duruyor.', { geriAl: function () { V.degistir('disDersler', function (L) { L.push(yedek); }, []).then(yenile); } });
        yenile();
      });
    } });
    eylemler.push({ ad: yeni ? 'Ekle' : 'Kaydet', tur: 'ana', tikla: function () {
      var h = tekrar.al() === 'hafta';
      if (!saatOk(saat.value)) { hata.textContent = 'Başlangıç saatini seç.'; saat.focus(); return false; }
      if (!h && (!T.gecerli(tarih.value) || tarih.value < bugun)) { hata.textContent = 'Tek seferlik ders için bugün ya da sonraki bir gün seç.'; tarih.focus(); return false; }
      var v = { tur: tur.al() || 'ozel', ders: ders.value || null, hoca: hoca.value.replace(/\s+/g, ' ').trim().slice(0, 40), tekrar: h ? 'hafta' : 'tek', saat: saat.value, sure: sure.al() };
      if (h) v.gun = +gun.value; else v.tarih = tarih.value;
      return V.degistir('disDersler', function (L) {
        if (yeni) { v.id = V.kimlik(); v.bas = bugun; L.push(v); return; }
        L.forEach(function (d) {
          if (!d || d.id !== x.id) return;
          var degisti = h ? (d.tekrar === 'tek' || d.gun !== v.gun || d.saat !== v.saat) : (d.tekrar !== 'tek');
          Object.keys(v).forEach(function (a) { d[a] = v[a]; });
          if (h) { delete d.tarih; if (degisti) { d.iptal = []; d.tasi = {}; } } else { delete d.gun; delete d.iptal; delete d.tasi; }
        });
      }, []).then(function () { ui.bildir(yeni ? 'Ders eklendi; plana sabit blok olarak girdi.' : 'Ders düzeltildi.'); yenile(); });
    } });
    ui.pencere({
      baslik: yeni ? 'Dışarıdan ders ekle' : 'Dersi düzelt', genis: true,
      icerik: [ui.alan('Tür', tur), ui.alan('Ders', ders), ui.alan('Hoca ya da kurum (isteğe bağlı)', hoca, { ipucu: 'Senin cihazlarında kalır; veliye ya da öğretmene gitmez. Ücret, ödeme ve telefon yazılmaz.' }),
        ui.alan('Ne sıklıkla', tekrar), gunAlan, tarihAlan, ui.alan('Başlangıç saati', saat), ui.alan('Süre', sure), hata],
      eylemler: eylemler
    });
  }
  D.dersEkle = function () { dersPencere(null); };

  /* ════════ Bugün kartı ════════ */
  D.bugunKart = function () {
    var bugun = T.bugun(), L = D.olaylar(bugun, bugun), O = D.acikOdevler();
    if (!L.length && !O.length) return null;
    var kart = el('section', { class: 'kart b-disders', 'aria-label': 'Dışarıdan dersin' }, el('h2', { class: 'kart-baslik' }, L.length ? 'Bugün dersin var' : 'Ders ödevin'));
    if (L.length) kart.appendChild(el('div', { class: 'liste' }, L.map(function (o) {
      var n = acikSorular(o.ders.ders).length;
      return ui.satir({ simge: 'kisi', baslik: 'Bugün ' + (TUR_BUGUN[o.ders.tur] || 'dersin') + ' var' + (dersAd(o.ders.ders) ? ' · ' + dersAd(o.ders.ders) : '') + (n ? ' · ' + n + ' sorun hazır' : ''),
        alt: T.saatYaz(o.saat) + '–' + T.saatYaz(bitis(o.saat, o.sure)) + (o.tasindi ? ' · ertelendi' : ''), etiket: baslik(o.ders) + ', bugün ' + T.saatYaz(o.saat) + ': soruları gör, ders sonu notu yaz', tikla: function () { D.dersPencere(o); } });
    })));
    if (O.length) kart.appendChild(el('div', { class: 'liste' }, O.slice(0, 4).map(odevSatir)));
    return kart;
  };
  /* Bugün/Plan: haftalık özet satırı (çalışma süresine katılmaz) */
  D.haftaSatiri = function (hb) {
    var o = D.haftaOzet(hb);
    if (!o.adet) return null;
    return 'Dışarıdan ders: bu hafta ' + o.adet + '\u00a0ders, ' + sureYaz(o.dk) + '. Bu süre çalışma süreni etkilemez, ayrı sayılır.';
  };

  /* Takvim ekranı için: önümüzdeki 14 günün dersleri ve ödev teslimleri (yoksa null) */
  D.takvimKart = function () {
    var bugun = T.bugun(), son = T.ekle(bugun, 13), L = D.olaylar(bugun, son), O = D.acikOdevler();
    if (!L.length && !O.length) return null;
    var kart = ui.kart(ui.baslik('kisi', 'Dışarıdan dersler ve ödevler'));
    if (L.length) kart.appendChild(el('div', { class: 'liste' }, L.slice(0, 12).map(function (o) {
      return ui.satir({ simge: 'kisi', baslik: baslik(o.ders), alt: (o.tarih === bugun ? 'Bugün' : gunYaz(o.tarih)) + ' · ' + T.saatYaz(o.saat) + '–' + T.saatYaz(bitis(o.saat, o.sure)), tikla: function () { D.dersPencere(o); } });
    })));
    if (O.length) { kart.appendChild(el('h3', 'Ödevler')); kart.appendChild(el('div', { class: 'liste' }, O.slice(0, 8).map(odevSatir))); }
    return kart;
  };

  /* Veli/öğretmen özeti için (yalnız süre ve sayı; hoca adı, ders içeriği ve ödev metni gitmez): {dk, od} ya da null */
  D.ozetBilgi = function () {
    var bugun = T.bugun(), hb = T.haftaBasi(bugun), h = D.haftaOzet(hb);
    if (!liste().length) return null;
    return { dk: Math.min(h.dk, 10080), od: Math.min(D.acikOdevler().length, 99) };
  };

  /* ════════ ekran ════════ */
  function ciz(kap) {
    var bugun = T.bugun(), hb = T.haftaBasi(bugun), L = liste(), h = D.haftaOzet(hb), kartlar = [];
    var ust = el('section', { class: 'kart', 'aria-label': 'Dışarıdan derslerim' },
      el('div', { class: 'kart-ust' }, ui.baslik('kisi', 'Derslerim'), h.adet ? ui.rozet('Bu hafta ' + sureYaz(h.dk), 'mavi') : null));
    var gorunen = L.filter(function (x) { return x.tekrar !== 'tek' || x.tarih >= bugun; });
    if (!gorunen.length) {
      /* Boş durum: örnek kart + ne kazandıracağı (3 simgeli madde) + tek düğme */
      ust.appendChild(el('div', { class: 'dd-ornek' }, el('span', { class: 'etiket sakin' }, 'Örnek'), el('b', 'Salı 18.00 · Matematik'), el('span', 'Özel ders · 1 sa')));
      ust.appendChild(el('ul', { class: 'dd-kazanc' },
        el('li', ui.simge('zil', { boyut: 22 }), el('span', 'Ders günü hatırlatılır')),
        el('li', ui.simge('konus', { boyut: 22 }), el('span', 'Hocaya soruların hazır bekler')),
        el('li', ui.simge('odev', { boyut: 22 }), el('span', 'Ödevin Bugün’e düşer'))));
      ust.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Ders ekle', { tur: 'ana', simge: 'arti', tikla: D.dersEkle })));
    } else {
      ust.appendChild(el('div', { class: 'liste' }, gorunen.map(function (x) {
        var alt = x.tekrar === 'tek' ? gunYaz(x.tarih) + ' · tek seferlik' : 'Her ' + T.GUN[x.gun].toLocaleLowerCase('tr');
        return ui.satir({ simge: 'kisi', baslik: baslik(x), alt: alt + ' · ' + T.saatYaz(x.saat) + '–' + T.saatYaz(bitis(x.saat, x.sure)) + (x.hoca ? ' · ' + x.hoca : ''), etiket: baslik(x) + ', ' + alt + ': düzelt ya da sil', tikla: function () { dersPencere(x); } });
      })));
      ust.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Ders ekle', { tur: 'ikinci', simge: 'arti', tikla: D.dersEkle })));
    }
    ust.appendChild(el('p', { class: 'gz-not' }, ui.simge('kilit', { boyut: 18 }), el('span', el('b', 'Gizlilik: '), 'ücret, ödeme ve hoca telefonu yazılmaz.')));
    kartlar.push(ust);

    var yakin = D.olaylar(bugun, T.ekle(bugun, 13));
    if (yakin.length) kartlar.push(ui.kart(ui.baslik('takvim', 'Önümüzdeki 14 gün'), el('div', { class: 'liste' }, yakin.slice(0, 10).map(function (o) {
      return ui.satir({ simge: 'takvim', baslik: baslik(o.ders), alt: (o.tarih === bugun ? 'Bugün' : gunYaz(o.tarih)) + ' · ' + T.saatYaz(o.saat) + '–' + T.saatYaz(bitis(o.saat, o.sure)) + (o.tasindi ? ' · ertelendi' : ''), etiket: baslik(o.ders) + ' ' + gunYaz(o.tarih) + ': soruları gör, not yaz, iptal ya da ertele', tikla: function () { D.dersPencere(o); } });
    })), ui.neden('Bir derse dokun: sorular, ders notu, iptal ve erteleme.', 'İptal ya da erteleyince o haftanın planı kendini düzeltir.')));

    var S0 = acikSorular(null);
    kartlar.push(ui.kart(ui.baslik('konus', 'Hocaya soracaklarım (' + S0.length + ')'), S0.length ? el('div', { class: 'tk-tekrar-liste' }, S0.slice(0, 40).map(function (s) { return soruOge(s); }))
      : ui.davet({ simge: 'soru', metin: 'Takıldığın soruyu yanlış defterinden buraya gönder.', eylem: CM.ekran.var('test') ? { ad: 'Yanlışlara git', simge: 'oksag', tikla: function () { CM.ekran.git('test', 'yanlis'); } } : null })));
    var O = D.acikOdevler();
    kartlar.push(ui.kart(ui.baslik('odev', 'Ders ödevlerim (' + O.length + ')'), O.length ? el('div', { class: 'liste' }, O.map(odevSatir))
      : ui.davet({ simge: 'tik', metin: 'Ders sonu notuna yazdığın ödev burada görünür.', eylem: CM.ekran.var('takvim') ? { ad: 'Takvime git', simge: 'oksag', tikla: function () { CM.ekran.git('takvim'); } } : null })));
    var N = notlar().sort(function (a, b) { return a.tarih < b.tarih ? 1 : -1; }).slice(0, 8);
    if (N.length) kartlar.push(ui.akordeon('Son ders notlarım (' + N.length + ')', el('div', { class: 'yigin' }, N.map(function (n) {
      var x = L.filter(function (d) { return d.id === n.dersId; })[0];
      return el('div', { class: 'tk-yanlis' }, el('h3', (x ? baslik(x) : 'Ders') + ' · ' + gunYaz(n.tarih)),
        n.islendi ? el('p', el('b', 'İşlenen: '), n.islendi) : null, n.odev ? el('p', el('b', 'Ödev: '), n.odev + (n.teslim ? ' (teslim ' + gunYaz(n.teslim) + ')' : '') + (n.odevBitti ? ' · yapıldı' : '')) : null,
        n.sonraki ? el('p', el('b', 'Derse kadar: '), n.sonraki) : null);
    }))));
    kap.appendChild(el('p', { class: 'gu-giris' }, 'Özel ders, kurs ya da etüt aldığın saatleri ekle; plan o saatleri boş bırakır.'));
    kap.appendChild(el('div', { class: 'tk-kap' }, ui.sutunlu(kartlar)));
  }

  CM.ekran.kaydet({ kod: 'disders', ad: 'Dışarıdan dersler', kisaAd: 'Dersler', simge: 'kisi', sira: 55, grup: 'daha', ciz: ciz });
})();
