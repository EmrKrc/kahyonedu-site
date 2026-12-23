/* Kahyon Çalışma Masası · "Başlangıç cümlen" (eğer–ise) ve gün sonu "yarın nereden devam edeceğim?" notu. Bugün ekranının başında görünür.
   Kayıt: baslangic = {cumle:'', devam:{'YYYY-AA-GG':'metin'}, gorulen:'YYYY-AA-GG'}; yalnız bu cihazda, paylaşıma girmez. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih;
  var BOS = { cumle: '', devam: {}, gorulen: '' };

  function veri() { var b = V.al('baslangic', null); return b && typeof b === 'object' ? b : BOS; }
  function yaz(fn) { return V.degistir('baslangic', function (b) { if (!b.devam || typeof b.devam !== 'object') b.devam = {}; fn(b); var k = Object.keys(b.devam).sort(); while (k.length > 14) delete b.devam[k.shift()]; }, JSON.parse(JSON.stringify(BOS))); }
  function yenile() { if (CM.ekran.aktif() === 'bugun') CM.ekran.yenile(); }
  function bugunCalisti() { var g = (V.al('gunler', {}) || {})[T.bugun()]; return !!(g && +g.dk > 0); }

  /* Cümle, haftanın çalışma günlerinde yinelenen takvim olayı olur (dinlenme günleri dışında). Saat kaydedilmez; aynı kimlikle inen dosya eskisini günceller. */
  function takvimOlayi(cumle, saat) {
    var KOD = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], din = (V.al('dinlenme', {}) || {}).haftaGunleri || [], simdi = new Date(), b = T.bugun(), i, t, g;
    var G = [1, 2, 3, 4, 5, 6, 0].filter(function (x) { return din.indexOf(x) < 0; }), dk = /(\d{1,3})\s*dk/.exec(cumle);
    if (!G.length) return null;
    for (i = 0; i < 8; i++) {
      t = T.ekle(b, i); g = new Date(t + 'T12:00:00').getDay();
      if (G.indexOf(g) >= 0 && !(i === 0 && simdi.getHours() * 60 + simdi.getMinutes() >= +saat.slice(0, 2) * 60 + +saat.slice(3))) break;
    }
    return { id: 'baslangic-cumlesi', tarih: t, saat: saat, sureDk: Math.min(180, Math.max(5, dk ? +dk[1] : 30)), alarmDk: [0],
      tekrar: 'FREQ=WEEKLY;BYDAY=' + G.map(function (x) { return KOD[x]; }).join(','), baslik: 'Masadayım · çalışma', aciklama: cumle };
  }
  function cumlePenceresi() {
    var g = ui.girdi({ en: 140, deger: veri().cumle || '', yer: 'Akşam yemeğinden sonra, masada, 25 dk matematik' });
    var saat = ui.girdi({ tur: 'time', deger: '19:00' }), durum = el('p', { class: 'ikincil', role: 'status' });
    var takvim = CM.ics && CM.ics.indir ? ui.akordeon('Takvimim hatırlatsın', el('div', { class: 'yigin sik' },
      ui.alan('Saat', saat),
      el('div', { class: 'dugmeler' }, ui.dugme('Takvimime ekle', { tur: 'ikinci', simge: 'takvim', tikla: function () {
        var m = g.value.trim().slice(0, 140), o;
        if (!m) { durum.textContent = 'Önce cümleni yaz.'; g.focus(); return; }
        o = takvimOlayi(m, /^\d{2}:\d{2}$/.test(saat.value) ? saat.value : '19:00');
        if (!o) { durum.textContent = 'Haftanın bütün günleri dinlenme günün; önce birini kaldır.'; return; }
        CM.ics.indir('masadayim-calisma', [o], { ad: 'Masadayım · çalışma' });
        durum.textContent = 'Dosya indi; açınca takvimine eklenir. İstemezsen takvimden silersin.';
      } })), durum)) : null;
    ui.pencere({ baslik: 'Başlangıç cümlen', icerik: [
      ui.neden('Ne zaman, nerede ve ne kadar çalışacağını tek cümleyle yaz.', 'Böyle önceden karar vermek, başlamayı kolaylaştırır.'),
      ui.alan('Cümlen', g, { ipucu: 'Örnek: “Akşam yemeğinden sonra, masada, 25 dk matematik.” İstediğin zaman değiştirirsin.' }), takvim],
      eylemler: [{ ad: 'Vazgeç', tur: 'sade' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
        var m = g.value.trim().slice(0, 140);
        return yaz(function (b) { b.cumle = m; }).then(function () { yenile(); });
      } }] });
    setTimeout(function () { try { g.focus(); } catch (e) { /* yok say */ } }, 60);
  }
  function devamPenceresi() {
    var bugun = T.bugun(), g = ui.girdi({ en: 140, deger: veri().devam[bugun] || '', yer: 'Örnek: Üçgenlerde 12. sorudan devam' });
    ui.pencere({ baslik: 'Yarın nereden devam edeceksin?', icerik: [
      el('p', 'Bugünü bitirirken tek satır yaz. Yarın Bugün ekranının başında bu not seni karşılar; başlamak kolaylaşır.'),
      ui.alan('Yarın devam noktan', g)],
      eylemler: [{ ad: 'Vazgeç', tur: 'sade' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
        var m = g.value.trim().slice(0, 140);
        return yaz(function (b) { if (m) b.devam[bugun] = m; else delete b.devam[bugun]; }).then(function () { yenile(); });
      } }] });
    setTimeout(function () { try { g.focus(); } catch (e) { /* yok say */ } }, 60);
  }

  /* Dünden (ya da son üç günden) kalan "nereden devam" notu: bilgi kutusu ya da null. Kart ve sade Bugün aynı kutuyu çizer.
     Söz "notun" der, "yazmıştın" demez: not çalışma bitince çıkan kutunun önerisi de olabilir (öğrenci yalnız "Tamam" demiştir). */
  function devamKutu() {
    var b = veri(), bugun = T.bugun();
    var gunler = Object.keys(b.devam || {}).filter(function (d) { return d < bugun && T.gunFark(bugun, d) <= 3; }).sort();
    var son = gunler.length ? gunler[gunler.length - 1] : null;
    if (!son || b.gorulen === bugun || (CM.canta && CM.canta.bugunku() && son === T.ekle(bugun, -1))) return null;   // dünkü not çantada yazıyorsa burada yinelenmez
    return ui.bilgi([el('span', (T.gunFark(bugun, son) === 1 ? 'Dünden kalan notun: ' : T.trTarih(son) + ' tarihli notun: ')), el('b', '“' + b.devam[son] + '”'),
      el('div', ui.dugme('Tamam', { tur: 'sade', tikla: function () { yaz(function (x) { x.gorulen = bugun; }).then(yenile); } }))]);
  }
  function kart(sec) {
    var b = veri(), bugun = T.bugun(), kart = el('section', { class: 'kart b-baslangic', 'aria-label': 'Başlangıç cümlen' }, ui.baslik('filiz', 'Bugün nasıl başlayacaksın?'));
    var dunku = sec && sec.notsuz ? null : devamKutu();      // sade Bugün notu dersin üstünde çizer; kartta ikinci kez görünmez
    if (dunku) kart.appendChild(dunku);
    if (b.cumle) {
      kart.appendChild(el('p', el('b', '“' + b.cumle + '”')));
      kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Cümleyi değiştir', { tur: 'sade', simge: 'kalem', tikla: cumlePenceresi })));
    } else {
      kart.appendChild(el('p', 'Ne zaman, nerede, ne kadar? Tek cümleyle karar ver; başlamak kolaylaşır.'));
      kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Başlangıç cümlemi yaz', { tur: 'ikinci', simge: 'kalem', tikla: cumlePenceresi })));
    }
    var cantaDugme = CM.canta ? CM.canta.dugme() : null;
    if (bugunCalisti() || b.devam[bugun]) {
      if (b.devam[bugun]) kart.appendChild(el('p', { class: 'ikincil' }, 'Yarın için notun: “' + b.devam[bugun] + '”'));
      kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme(b.devam[bugun] ? 'Notu düzelt' : 'Yarın nereden devam edeceğim?', { tur: 'sade', simge: 'kalem', tikla: devamPenceresi }), cantaDugme));
    } else if (cantaDugme && new Date().getHours() >= 17) kart.appendChild(el('div', { class: 'dugmeler' }, cantaDugme));
    return kart;
  }

  /* devamOku/devamYaz: çalışma bitince çıkan kutu "Yarının ilk işi"ni aynı nota (devam[gün]) yazar; yeni alan yok. */
  CM.baslangic = { kart: kart, devamKutu: devamKutu,
    devamOku: function (iso) { var m = (veri().devam || {})[iso]; return typeof m === 'string' ? m : ''; },
    devamYaz: function (iso, metin) { var m = String(metin || '').trim().slice(0, 140); return yaz(function (b) { if (m) b.devam[iso] = m; else delete b.devam[iso]; }); } };
})();
