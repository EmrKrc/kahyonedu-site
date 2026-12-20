/* Kahyon Çalışma Masası · takvime tekrarlayan hatırlatma (.ics). Bildirim izni ve sunucu gerekmez: dosya telefonun kendi takvimine eklenir,
   hatırlatmayı takvim uygulaması yapar. Uygulama hiçbir şey kaydetmez ve göndermez. Mevcut CM.ics üreticisini (takvim.js) kullanır; RRULE ile haftalık tekrarlanır.
   CM.hatirlat.kart() → Haftalık plan ekranında gösterilen kart | null */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri, S = CM.sinav, T = ui.tarih;
  var GUN = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

  function sonrakiGun(gunNo) {         // bugün dahil, haftanın gunNo (0=Pazar) gününe düşen ilk tarih
    var d = T.cozumle(T.bugun()), i;
    for (i = 0; i < 7; i++) { if (d.getDay() === gunNo) return T.iso(d); d.setDate(d.getDate() + 1); }
    return T.bugun();
  }
  function dersAd(k) { var a = null; try { a = S.dersAd(k); } catch (e) { a = null; } return a || String(k || 'Ders'); }
  function planOlaylari(saat) {
    var O = [], hb = T.haftaBasi(T.bugun());
    [1, 2, 3, 4, 5, 6, 0].forEach(function (g) {
      /* "Yalnız bu hafta" blokları (Haftayı böl, plana uyarla) haftalık tekrarlı olaya girmez: bu haftaya ait olanlar tek seferlik olay olur, haftası geçenler yok sayılır. */
      var L = V.planBloklari(g, 'sabit'), H = V.planBloklari(g, 'hafta', hb), gun = T.ekle(hb, [1, 2, 3, 4, 5, 6, 0].indexOf(g));
      if (H.length && gun >= T.bugun()) O.push({ id: 'plan-' + g + '-' + hb, tarih: gun, saat: saat, sureDk: Math.max(15, H.reduce(function (t, b) { return t + Math.round(+b.dk || 0); }, 0)), alarmDk: [10],
        baslik: 'Çalışma (bu hafta): ' + H.map(function (b) { return b.tur === 'deneme' ? 'Deneme' : b.ders ? dersAd(b.ders) + (b.tur ? ' ' + ({ konu: 'yeni konu', tekrar: 'tekrar' }[b.tur] || '') : '') : ({ konu: 'Yeni konu', tekrar: 'Tekrar' }[b.tur] || 'Çalışma'); }).slice(0, 3).join(', '),
        aciklama: H.map(function (b) { return (b.tur === 'deneme' ? 'Deneme' : b.ders ? dersAd(b.ders) : ({ konu: 'Yeni konu', tekrar: 'Tekrar' }[b.tur] || 'Çalışma')) + ' · ' + b.dk + ' dk'; }).join('\n') + '\nYalnız bu haftanın bloğu.' });
      if (!L.length) return;
      var toplam = L.reduce(function (t, b) { return t + Math.round(+b.dk || 0); }, 0);
      O.push({
        id: 'plan-' + g, tarih: sonrakiGun(g), saat: saat, sureDk: Math.max(15, toplam), tekrar: 'FREQ=WEEKLY;BYDAY=' + GUN[g], alarmDk: [10],
        baslik: 'Çalışma: ' + L.map(function (b) { return dersAd(b.ders); }).slice(0, 3).join(', '),
        aciklama: L.map(function (b) { return dersAd(b.ders) + ' · ' + b.dk + ' dk'; }).join('\n') + '\nHaftalık planın. Plan bir çerçevedir; tutmayan gün olursa küçültebilirsin.'
      });
    });
    return O;
  }
  function karneOlayi(saat) {
    return [{ id: 'pazar-ozet', tarih: sonrakiGun(0), saat: saat, sureDk: 15, tekrar: 'FREQ=WEEKLY;BYDAY=SU', alarmDk: [0],
      baslik: 'Haftalık özet: bu hafta nasıl geçti?',
      aciklama: 'Masadayım’ı aç ve haftana bak. İstersen özetini velinle ya da öğretmeninle paylaş.',
      adres: CM.KOK && /^https?:/.test(CM.KOK) ? CM.KOK : undefined }];
  }

  function kart() {
    if (!CM.ics || !CM.ics.indir) return null;
    var saatPlan = ui.girdi({ tur: 'time', deger: '19:00' }), saatPazar = ui.girdi({ tur: 'time', deger: '20:00' }), durum = el('p', { class: 'ikincil', role: 'status' });
    function saat(g, yedek) { return /^\d{2}:\d{2}$/.test(g.value) ? g.value : yedek; }
    var plan = planOlaylari('19:00');
    var k = ui.kart(ui.baslik('zil', 'Takvimine hatırlatma ekle'),
      ui.neden('Planını ve Pazar özetini telefonunun takvimine ekle.', 'Hatırlatmayı takvim uygulaman yapar; Masadayım bildirim göndermez, bir şey kaydetmez.', { ad: 'Kim hatırlatır?' }),
      ui.alan('Çalışma saati', saatPlan, { ipucu: 'Plandaki her gün için haftalık tekrarlanan bir olay oluşur (10 dakika önceden hatırlatır).' }),
      el('div', { class: 'dugmeler' }, ui.dugme('Haftalık planı indir (.ics)', { tur: 'ikinci', simge: 'indir', kapali: !plan.length, tikla: function () {
        var O = planOlaylari(saat(saatPlan, '19:00'));
        if (!O.length) { durum.textContent = 'Önce haftalık planına en az bir ders yaz.'; return; }
        CM.ics.indir('kahyon-haftalik-plan', O, { ad: 'Masadayım · haftalık plan' });
        durum.textContent = 'Dosya indirildi. Açınca takvimine eklenir; yeniden indirirsen aynı olaylar güncellenir.';
      } })),
      ui.alan('Pazar özeti saati', saatPazar),
      el('div', { class: 'dugmeler' }, ui.dugme('Pazar hatırlatmasını indir (.ics)', { tur: 'ikinci', simge: 'indir', tikla: function () {
        CM.ics.indir('kahyon-pazar-ozeti', karneOlayi(saat(saatPazar, '20:00')), { ad: 'Masadayım · Pazar özeti' });
        durum.textContent = 'Dosya indirildi. Her Pazar bu saatte takvimin hatırlatır.';
      } })),
      durum,
      ui.akordeon('Dosyayı takvimine nasıl eklerim?', [
        el('p', 'Telefonda: indirilen dosyaya dokun, “Takvime ekle”yi seç.'),
        el('p', 'Bilgisayarda: dosyayı takvim uygulamanda aç ya da Google Takvim’de Ayarlar › İçe aktar’ı kullan.'),
        el('p', { class: 'ikincil' }, 'Planını değiştirirsen dosyayı yeniden ekle; eski olay güncellenir. Kapatmak için olayı takvimden sil.')
      ]));
    return k;
  }

  CM.hatirlat = { kart: kart, planOlaylari: planOlaylari, karneOlayi: karneOlayi };
})();
