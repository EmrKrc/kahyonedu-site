/* Masadayım · Çalışma arkadaşı — açılış parçası (küçük). Arkadaş = Odam'daki arkadaş; ikinci bir karakter YOKTUR (K8).
   İki iş: (1) Bugün'de selamın altında tek cümle (kart değil, selamın satırı), (2) "Takıldım" düğmesi: ders ailesine göre 3 basamak (js/ogrenci/takildim.js,
   css/arkadas.css, veri/takildim.json; ilk kullanımda tembel yüklenir).
   DÜRÜSTLÜK  Arkadaş cevap vermez, sohbet etmez, soruyu okumaz; yalnız yolu gösterir. Veli ve öğretmene hiçbir şey gitmez (paylaşım şemasında alan yoktur).
   VERİ  Cümle yalnız gerçek kayıttan kurulur (dünkü süre, sırası gelen yanlış/tekrar, günün dersi). Aynı cümle art arda iki gün yazılmaz.
         destek.arkadas = {kapali:true|false} yalnız öğrenci kapatınca ya da açınca yazılır (Odam › Odayı düzenle).
         Son gösterilen cümle bu cihazda V.ic('arkadasCumle') içinde durur ({gun, t}); hiçbir şeyi eşitlemez, yedeğe girmez.
         "Bildiğini bir cümleyle yaz" metni SAKLANMAZ; saklanan tek şey yanlış kaydındaki takildi:1 işaretidir. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, V = CM.veri, T = ui && ui.tarih;
  if (!ui || !V || !T || !CM.ekran) return;
  var el = ui.el, AK = CM.adKural, yuk = null;

  function dene(fn, yoksa) { try { var r = fn(); return r === undefined ? yoksa : r; } catch (e) { return yoksa; } }
  function ayarlar() { return V.al('ayarlar', {}) || {}; }
  function destek() { var d = V.al('destek', {}); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; }
  /* Öğrenci seçtiyse o geçerlidir. Seçmediyse: masayı bu sürümden önce kullanan profilde (ayarlar.bugunEski) kapalı başlar, ekranı değişmez; yeni profilde açıktır. */
  function kapaliMi() {
    var a = destek().arkadas;
    if (a && typeof a === 'object' && typeof a.kapali === 'boolean') return a.kapali;
    return ayarlar().bugunEski === true;
  }

  /* Odam'daki arkadaş: {ad, hayvan}. Ad, kayıttaki gibi okunur (eski ad 1 harfse de aynen kalır); küfür süzgecinden geçmeyen ad görünmez. */
  function arkadas() {
    var o = ayarlar().oda, k = o && typeof o === 'object' && !Array.isArray(o) ? o : {}, h = k.hayvan === 'kus' || k.hayvan === 'yok' ? k.hayvan : 'kedi', ad = '';
    if (typeof k.hayvanAd === 'string' && AK) { var r = AK.denetle(k.hayvanAd); ad = r.tamam ? r.ad : ''; }
    return { ad: ad, hayvan: h };
  }
  /* Cümlenin başındaki ad: ad varsa o; yoksa hayvan (Kedin/Kuşun); hayvan istemeyen ve adı olmayanda ad yok. */
  function adGoster(a) { return a.ad || (a.hayvan === 'kus' ? 'Kuşun' : a.hayvan === 'kedi' ? 'Kedin' : ''); }

  /* ════════ Bugün cümlesi: saf hesap (DOM'suz) ════════
     d: {dunDk, yanlis, emin, tekrar, dinlenme, ders, sayac}; v: 0|1 (aynı bilginin iki anlatımı) → {kod, metin} | null */
  function sureYaz(dk) {
    dk = Math.max(0, Math.round(+dk || 0));
    if (dk < 60) return dk + '\u00a0dakika';
    var s = Math.floor(dk / 60), k = dk % 60;
    return s + '\u00a0saat' + (k ? ' ' + k + '\u00a0dakika' : '');
  }
  function dunParca(d, v) { return d.dunDk > 0 ? (v ? 'Dün masada ' + sureYaz(d.dunDk) + ' geçirdin.' : 'Dün ' + sureYaz(d.dunDk) + ' çalıştın.') : ''; }
  function bugunParca(d, v) {
    if (d.dinlenme) return v ? 'Bugün dinlenme günü.' : 'Bugün dinlenme günün.';
    if (d.yanlis > 0) return v ? 'Yeniden bakacağın ' + d.yanlis + '\u00a0yanlış sırada.' : 'Bugün sırada ' + d.yanlis + ' yanlışın var.';
    if (d.emin > 0) return v ? 'Yeniden bakacağın ' + d.emin + '\u00a0doğru sırada.' : 'Emin olamadığın ' + d.emin + '\u00a0doğru bugün sırada.';
    if (d.tekrar > 0) return v ? 'Tekrarı gelen ' + d.tekrar + '\u00a0konu sırada.' : 'Bugün tekrar zamanı gelen ' + d.tekrar + ' konun var.';
    if (d.ders) return v ? 'Günün dersi: ' + d.ders + '.' : 'Bugün senin dersin: ' + d.ders + '.';
    return '';
  }
  function cumleKur(d, v) {
    if (d.sayac) return null;          // sayaç açıkken Bugün zaten onu gösterir
    var a = dunParca(d, v), b = bugunParca(d, v), m = [a, b].filter(Boolean).join(' ');
    return m ? { kod: (a ? 'a' : '') + (b ? 'b' : '') + v, metin: m } : null;
  }
  /* Aynı cümle art arda iki gün yazılmaz: dün gösterilen metinle aynıysa öbür anlatım, o da aynıysa cümle yok. */
  function cumleSec(d, gunNo, onceki, bugun, dun) {
    var v = gunNo % 2, c = cumleKur(d, v), c2;
    if (c && onceki && onceki.gun === dun && onceki.t === c.metin) {
      c2 = cumleKur(d, 1 - v);
      c = c2 && c2.metin !== onceki.t ? c2 : null;
    }
    return c;
  }
  function gunNo(iso) { var p = String(iso).slice(0, 10).split('-'); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5); }

  function bugunDurum() {
    var bugun = T.bugun(), S = CM.sinav, takip = CM.takip || {}, d = { dunDk: 0, yanlis: 0, emin: 0, tekrar: 0, dinlenme: false, ders: '', sayac: false };
    var sy = V.al('sayac'); d.sayac = !!(sy && typeof sy.ilk === 'number');
    d.dunDk = dene(function () { return S.gunDk(T.ekle(bugun, -1)); }, 0);
    d.dinlenme = !!dene(function () { return S.dinlenmeMi(bugun); }, false);
    var yb = dene(function () { return takip.yanlisBugun(); }, null);
    d.emin = yb && !yb.dinlenme && yb.emin > 0 ? yb.emin : 0;
    d.yanlis = yb && !yb.dinlenme && yb.liste ? Math.max(0, yb.liste.length - d.emin) : 0;
    var tb = dene(function () { return takip.tekrarBugun(); }, null);
    d.tekrar = tb && !tb.dinlenme && tb.liste ? tb.liste.length : 0;
    var on = d.dinlenme || d.sayac ? null : dene(function () { return CM.bugun.oneri(); }, null);
    d.ders = on && on.ders ? on.ders.ad : '';
    return d;
  }

  /* Bugün'ün selam bölümüne konacak satır (yoksa null). Kapatılmışsa, kurulum bitmemişse ya da cümle yoksa hiçbir şey çizilmez. */
  function cumleKutu() {
    if (kapaliMi() || !(V.al('profil', {}) || {}).kurulum) return null;
    var bugun = T.bugun(), dun = T.ekle(bugun, -1), onceki = V.ic('arkadasCumle');
    onceki = onceki && typeof onceki === 'object' ? onceki : null;
    var c = cumleSec(bugunDurum(), gunNo(bugun), onceki, bugun, dun);
    if (!c) return null;
    if (!onceki || onceki.gun !== bugun || onceki.t !== c.metin) V.ic('arkadasCumle', { gun: bugun, t: c.metin });
    var a = arkadas(), ad = adGoster(a), ilk = !V.ic('arkadasIlkBugun');
    if (ilk) V.ic('arkadasIlkBugun', 1);
    return el('p', { class: 'b-arkadas', 'aria-label': 'Çalışma arkadaşın' },
      ad ? el('b', { class: 'b-ark-ad' }, ad + ' · ') : null,
      el('span', { class: 'b-ark-metin' }, c.metin),
      ilk ? el('span', { class: 'b-ark-not ikincil' }, ' Soruyu çözmez; sıradaki işi gösterir.') : null,
      el('button', { type: 'button', class: 'b-ark-kapat', 'aria-label': 'Arkadaşının cümlesini Bugün ekranından kaldır', title: 'Kapat', onclick: function () {
        V.degistir('destek', function (x) { x.arkadas = x.arkadas && typeof x.arkadas === 'object' ? x.arkadas : {}; x.arkadas.kapali = true; }, {}).then(function () {
          CM.ekran.yenile();
          ui.bildir('Cümle kaldırıldı. Odam › Odayı düzenle’den geri açabilirsin.', { geriAl: function () {
            V.degistir('destek', function (x) { if (x.arkadas) x.arkadas.kapali = false; }, {}).then(CM.ekran.yenile);
          } });
        });
      } }, ui.simge('carpi', { boyut: 18 })));
  }

  /* ════════ Takıldım: tembel yükleme ════════ */
  function ekle(etiket, oz) {
    return new Promise(function (coz, ret) {
      var e = document.createElement(etiket);
      Object.keys(oz).forEach(function (k) { e[k] = oz[k]; });
      e.onload = function () { coz(); };
      e.onerror = function () { if (e.parentNode) e.parentNode.removeChild(e); ret(new Error('yuklenemedi')); };
      document.head.appendChild(e);
    });
  }
  function yukle() {
    if (CM.arkadas && CM.arkadas.takildimAc) return Promise.resolve();
    if (!yuk) {
      yuk = Promise.all([
        ekle('link', { rel: 'stylesheet', href: CM.KOK + 'css/arkadas.css' }),
        ekle('script', { src: CM.KOK + 'js/ogrenci/takildim.js' })
      ]).then(function () { if (!CM.arkadas.takildimAc) throw new Error('eksik'); }).catch(function (e) { yuk = null; throw e; });
    }
    return yuk;
  }
  /* secenek: {ders, konu, yanlis:<yanlış kaydı>} (hepsi isteğe bağlı) */
  function takildim(secenek) {
    yukle().then(function () { CM.arkadas.takildimAc(secenek || {}); }, function () { ui.bildir('Takıldım şu an açılamadı. Yeniden dene.', { tur: 'uyari' }); });
  }
  /* "Takıldım" düğmesi (yanlış defteri ve test ekranı). */
  function dugme(secenek, sinif) {
    return ui.dugme('Takıldım', { tur: 'sade', simge: 'lamba', sinif: sinif || null, etiket: 'Takıldım: soruda takıldıysan yolu gösteririm', tikla: function () { takildim(secenek); } });
  }

  CM.arkadas = CM.arkadas || {};
  CM.arkadas.bilgi = arkadas; CM.arkadas.adGoster = adGoster; CM.arkadas.cumleKutu = cumleKutu; CM.arkadas.takildim = takildim; CM.arkadas.dugme = dugme;
  CM.arkadas.kapaliMi = kapaliMi;
  CM.arkadas.hesap = { cumleKur: cumleKur, cumleSec: cumleSec, sureYaz: sureYaz, gunNo: gunNo };
})();
