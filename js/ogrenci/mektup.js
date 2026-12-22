/* Kahyon Çalışma Masası · Geleceğime mektup + aile mektubu.
   YALNIZ bu cihazda. Veli/öğretmen özetine, paylaşım bağlantısına, haftalık karneye ve başka hiçbir yere gitmez (bu dosya CM.paylasim'e dokunmaz).
   mektuplar[]: {id, tur:'gelecek'|'aile', yazan:'' (aile mektubunda yazan kişinin adı ya da yakınlığı), metin, yazildi:'ISO', ac:'ISO'|null, acildi:'ISO'|null}
   ac = açılma günü (öğrencinin seçimi: seçtiği bir gün · sınavdan 7 gün önce · sınav sabahı · ac:null = istediğim zaman).
   Kilit, metni açılma gününe kadar ekranda göstermemektir; şifreleme DEĞİLDİR (yedek dosyasında metin açık durur). Ekranda bu dürüstçe yazılır.
   Aile mektubu iki yönlüdür (yon): 'bana' (varsayılan; ailenden birinin sana yazdığı mektup, telefonu ona uzatırsın, yazar, sen açılma gününü seçersin)
   ve 'aileye' (senin ailene yazdığın mektup; açılış gününü sen seçersin). Her ikisi de yalnız bu cihazda durur, hiçbir özete gitmez. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  if (!ui || !V || !S || !CM.ekran) return;
  var M = CM.mektup = CM.mektup || {};

  /* Bozuk/elle düzenlenmiş kayıtlara dayanıklı: geçersiz tarih boşa çevrilir (kopya döner; yazma kimlikle yapılır). */
  function gt(x) { return typeof x === 'string' && T.gecerli(x) ? x : null; }
  function liste() {
    var L = V.al('mektuplar', []); if (!Array.isArray(L)) return [];
    return L.filter(function (m) { return m && typeof m.metin === 'string' && m.id; }).map(function (m) {
      var c = {}; Object.keys(m).forEach(function (a) { c[a] = m[a]; });
      c.ac = gt(m.ac); c.acildi = gt(m.acildi); c.yazildi = gt(m.yazildi) || ''; c.yazan = typeof m.yazan === 'string' ? m.yazan : '';
      return c;
    });
  }
  function yenile() { CM.ekran.yenile(); }
  function gunYaz(iso) { return gt(iso) ? T.trTarih(iso, { yil: true, gun: true }) : ''; }
  function hazirMi(m) { return !m.acildi && (m.ac == null || m.ac <= T.bugun()); }
  M.hazirSayi = function () { return liste().filter(function (m) { return !m.acildi && m.ac != null && m.ac <= T.bugun(); }).length; };
  function tur(m) { return m.tur === 'aile' ? (m.yon === 'aileye' ? 'Aileme mektup' : 'Aile mektubu') : 'Geleceğime mektup'; }

  /* Kısa, korkutmayan uyarı; teknik ayrıntı katlanır satırda (12.12 görsel dil). */
  function gizlilikKutu() {
    return ui.kutu('ipucu', 'Mektupların yalnız senin cihazlarında', 'Kimseye gitmez; bağlı cihazların varsa kilitli olarak onlara da gelir. Zarf açılış gününe kadar kapalı durur.',
      { nedenAd: 'Ayrıntı', neden: 'Veli ve öğretmen özetine ya da paylaşım bağlantısına girmez. Kilit, mektubu ekranda göstermemektir; dosya şifrelemesi değildir. Yedek dosyanda mektuplar okunabilir durur; o dosyayı kimseyle paylaşma. İstersen Ayarlar › Verin’den mektuplarını yedeğe koymayabilirsin.' });
  }

  /* ════════ yaz ════════ */
  function yazPencere(t) {
    var aileye = t === 'aileye', aile = t === 'aile' || aileye, bugun = T.bugun(), st = S.siradakiTarih ? S.siradakiTarih() : { tarih: null };
    var sinav = st && st.tarih && st.tarih >= bugun ? st.tarih : null;
    var yazan = aile ? ui.girdi({ en: 30, yer: aileye ? 'Örnek: Anneme, Babama, Ablama' : 'Örnek: Annem, Babam, Ablam', autocomplete: 'off', 'aria-label': aileye ? 'Mektubu kime yazdığın' : 'Mektubu yazan kişi' }) : null;
    var metin = ui.metinAlani({ satir: 8, en: 4000, yer: aileye ? 'Ailene söylemek istediklerini yaz…' : aile ? 'Mektubu yazan kişi buraya yazar…' : 'Sınavdan önce, sınav sabahı ya da sonuçlar gelince okuyacak olan sana…' });
    var secenekler = [['tarih', 'Seçtiğim bir gün']];
    if (sinav && T.ekle(sinav, -7) > bugun) secenekler.push(['sinav7', 'Sınavdan 7 gün önce']);
    if (sinav && sinav > bugun) secenekler.push(['sinav1', 'Sınav sabahı']);
    secenekler.push(['istek', 'Ben istediğimde']);
    var secim = ui.cipSecim({ etiket: 'Ne zaman açılsın', secenekler: secenekler, secili: sinav && sinav > bugun ? 'sinav1' : 'tarih', degisti: function () { gor(); } });
    var tarih = ui.girdi({ tur: 'date', deger: T.ekle(bugun, 30), min: T.ekle(bugun, 1), 'aria-label': 'Açılma günü' });
    var tarihAlan = ui.alan('Açılma günü', tarih);
    var not = el('p', { class: 'ikincil' });
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    function gor() {
      var s = secim.al(); tarihAlan.hidden = s !== 'tarih';
      not.textContent = s === 'sinav1' ? gunYaz(sinav) + ' günü açılır. Sınav tarihi sonradan değişirse mektubun açılış günü değişmez.' : s === 'sinav7' ? gunYaz(T.ekle(sinav, -7)) + ' günü açılır. Sınav tarihi sonradan değişirse mektubun açılış günü değişmez.' : s === 'istek' ? 'Açılış günü yok; hazır olduğunda sen açarsın (açmadan önce bir kez sorulur).' : '';
    }
    gor();
    ui.pencere({
      baslik: aileye ? 'Aileme mektup yaz' : aile ? 'Aile mektubu yaz' : 'Geleceğime mektup yaz', genis: true,
      icerik: [el('p', null, aileye ? 'Ailene bir mektup bırak; açılacağı günü sen seç.' : aile ? 'Telefonu ailenden birine uzat; o yazsın, açılacağı günü sen seç.' : 'Sınav günü ya da zor bir hafta için kendine birkaç satır bırak.'),
        aile ? ui.alan(aileye ? 'Kime (isteğe bağlı)' : 'Yazan kişi (isteğe bağlı)', yazan) : null, ui.alan('Mektup', metin), ui.alan('Ne zaman açılsın', secim), tarihAlan, not,
        gizlilikKutu(), hata],
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Zarfı kapat ve sakla', tur: 'ana', tikla: function () {
        var m = metin.value.trim();
        if (m.length < 5) { hata.textContent = 'Mektuba birkaç cümle yaz.'; metin.focus(); return false; }
        var s = secim.al(), ac = null;
        if (s === 'tarih') { if (!T.gecerli(tarih.value) || tarih.value <= bugun) { hata.textContent = 'Açılma günü yarın ya da daha sonrası olmalı.'; tarih.focus(); return false; } ac = tarih.value; }
        else if (s === 'sinav1') ac = sinav; else if (s === 'sinav7') ac = T.ekle(sinav, -7);
        var kayit = { id: V.kimlik(), tur: aile ? 'aile' : 'gelecek', yon: aileye ? 'aileye' : (aile ? 'bana' : undefined), yazan: aile ? yazan.value.replace(/\s+/g, ' ').trim().slice(0, 30) : '', metin: m.slice(0, 4000), yazildi: bugun, ac: ac, acildi: null };
        return V.degistir('mektuplar', function (L) { L.push(kayit); }, []).then(function () { ui.bildir('Mektup kapatıldı ve saklandı.' + (ac ? ' ' + gunYaz(ac) + ' günü açılacak.' : '')); yenile(); });
      } }]
    });
  }
  M.yaz = yazPencere;

  /* ════════ aç / oku ════════ */
  function oku(m) {
    ui.pencere({
      baslik: tur(m), genis: true,
      icerik: [el('p', { class: 'ikincil' }, (m.yazan ? (m.yon === 'aileye' ? m.yazan + ' için yazdın · ' : m.yazan + ' yazdı · ') : '') + (m.yazildi ? gunYaz(m.yazildi) + ' günü yazıldı.' : '')), el('div', { class: 'mk-metin' }, m.metin)],
      eylemler: [{ ad: 'Kapat', tur: 'ana' }]
    });
  }
  function ac(m) {
    var bugun = T.bugun();
    function ac_() {
      V.degistir('mektuplar', function (L) { L.forEach(function (x) { if (x && x.id === m.id && !x.acildi) x.acildi = bugun; }); }, []).then(function () { oku(m); yenile(); });
    }
    if (m.acildi) return oku(m);
    if (m.ac == null || m.ac > bugun) {
      var beklenen = m.ac != null;
      ui.onayla({ baslik: beklenen ? 'Zarf henüz erken' : 'Mektubu şimdi açalım mı?', metin: beklenen ? 'Açılış günü ' + gunYaz(m.ac) + '. Beklemek daha güzel; yine de şimdi açabilirsin.' : 'Açtıktan sonra mektup “açılanlar” arasına geçer ve istediğin zaman yeniden okuyabilirsin.', evet: 'Şimdi aç', hayir: 'Bekleyeyim' }).then(function (e) { if (e) ac_(); });
      return;
    }
    ac_();
  }
  function sil(m) {
    ui.onayla({ baslik: 'Mektup silinsin mi?', metin: 'Bu mektup bu cihazdan silinir. Başka bir yerde kopyası yok; yedek almadıysan geri gelmez.', evet: 'Sil', hayir: 'Vazgeç', tehlike: true }).then(function (e) {
      if (!e) return;
      var yedek = JSON.parse(JSON.stringify(m));
      V.degistir('mektuplar', function (L) { for (var i = L.length - 1; i >= 0; i--) if (L[i] && L[i].id === m.id) L.splice(i, 1); }, []).then(function () {
        ui.bildir('Mektup silindi.', { geriAl: function () { V.degistir('mektuplar', function (L) { L.push(yedek); }, []).then(yenile); } }); yenile();
      });
    });
  }

  function oge(m) {
    var kapali = !m.acildi, hazir = hazirMi(m) && m.ac != null, alt;
    if (m.acildi) alt = gunYaz(m.acildi) + ' günü açıldı';
    else if (m.ac == null) alt = 'Kapalı zarf · ben istediğimde açacağım';
    else if (m.ac <= T.bugun()) alt = 'Açılmaya hazır · ' + gunYaz(m.ac);
    else { var n = T.gunFark(m.ac, T.bugun()); alt = 'Kapalı zarf · ' + gunYaz(m.ac) + ' (' + n + ' gün sonra)'; }
    if (m.acildi) alt = gunYaz(m.acildi) + ' günü açıldı';
    var baslik = tur(m) + (m.yazan ? ' · ' + m.yazan : '');
    return el('div', { class: 'mk-oge' },
      ui.satir({ simge: kapali ? 'zarf' : 'kalp', baslik: baslik, alt: alt, sag: hazir ? 'Aç' : null, etiket: baslik + ': ' + alt + (kapali ? '. Aç' : '. Oku'), tikla: function () { ac(m); } }),
      el('div', { class: 'dugmeler' }, ui.dugme('Sil', { tur: 'sade', simge: 'cop', etiket: baslik + ': mektubu sil', tikla: function () { sil(m); } })));
  }

  /* Bugün kartı: açılmaya hazır mektup */
  M.bugunKart = function () {
    var L = liste().filter(function (m) { return !m.acildi && m.ac != null && m.ac <= T.bugun(); });
    if (!L.length) return null;
    return el('section', { class: 'kart vurgu b-mektup', 'aria-label': 'Mektubun açılmaya hazır' },
      el('h2', { class: 'kart-baslik' }, L.length > 1 ? L.length + ' mektubun açılmaya hazır' : 'Bir mektubun açılmaya hazır'),
      el('p', null, L.some(function (m) { return m.tur === 'aile'; }) ? 'Ailenden ya da kendinden bir mektup bugün açılabilir. Hazır olunca aç.' : 'Kendine bıraktığın mektup bugün açılabilir. Hazır olunca aç.'),
      el('div', { class: 'dugmeler' }, ui.dugme('Mektuplarıma git', { tur: 'ana', simge: 'kalp', tikla: function () { CM.ekran.git('mektup'); } })));
  };

  /* ════════ ekran ════════ */
  function zarfCizim() {
    var s = ui.svgEl;
    return s('svg', { class: 'mk-cizim', viewBox: '0 0 96 72', 'aria-hidden': 'true', focusable: 'false' },
      s('rect', { class: 'mk-c-govde', x: 10, y: 12, width: 76, height: 50, rx: 8 }),
      s('path', { class: 'mk-c-cizgi', d: 'M13 17l35 24 35-24' }),
      s('path', { class: 'mk-c-kalp', d: 'M48 57l-6.6-6.4a4.4 4.4 0 0 1 6.2-6.2l.4.4.4-.4a4.4 4.4 0 0 1 6.2 6.2z' }));
  }
  /* Üç görsel kart: her birinde tek cümle örnek ve ne zaman açılacağı. */
  var TURLER = [
    { t: 'gelecek', simge: 'zarf', ad: 'Geleceğindeki sana', ornek: '“Bugün elinden geleni yaptın.”', zaman: 'Sınav sabahı aç', dugme: 'Kendime yaz' },
    { t: 'aile', simge: 'kalp', ad: 'Ailenden sana', ornek: 'Telefonu ailene uzat; o yazsın.', zaman: 'Açılacağı günü sen seç', dugme: 'Ailem yazsın' },
    { t: 'aileye', simge: 'konus', ad: 'Senden ailene', ornek: '“İyi ki yanımdasınız.”', zaman: 'Açılacağı günü sen seç', dugme: 'Aileme yaz' }
  ];
  function turKart(x, i) {
    return el('article', { class: 'mk-kart mk-kart-' + (i + 1) },
      el('span', { class: 'mk-kart-simge' }, ui.simge(x.simge, { boyut: 24 })),
      el('h3', x.ad),
      el('p', { class: 'mk-ornek' }, x.ornek),
      el('span', { class: 'mk-zaman' }, ui.simge('saat', { boyut: 18 }), x.zaman),
      ui.dugme(x.dugme, { tur: i === 0 ? 'ana' : 'ikinci', simge: 'kalem', etiket: x.ad + ': ' + x.dugme, tikla: function () { yazPencere(x.t); } }));
  }
  function ciz(kap) {
    var L = liste().sort(function (a, b) { return (a.ac || '9999') < (b.ac || '9999') ? -1 : 1; });
    var kapali = L.filter(function (m) { return !m.acildi; }), acik = L.filter(function (m) { return m.acildi; });
    var govde = el('div', { class: 'yigin genis' },
      el('p', { class: 'gu-giris' }, 'Bugün yaz, zamanı gelince aç.'),
      el('div', { class: 'mk-kartlar', role: 'group', 'aria-label': 'Mektup yaz' }, TURLER.map(turKart)));
    if (!L.length) {
      govde.appendChild(ui.kart(null, el('div', { class: 'mk-bos' }, zarfCizim(),
        el('p', 'İlk mektubunu sınav sabahına yaz.'),
        ui.dugme('İlk mektubu yaz', { tur: 'ikinci', simge: 'kalem', tikla: function () { yazPencere('gelecek'); } }))));
    } else {
      govde.appendChild(ui.kart(ui.baslik('zarf', 'Kapalı zarflar (' + kapali.length + ')'),
        kapali.length ? el('div', { class: 'mk-zarflar' }, kapali.map(oge)) : ui.davet({ simge: 'zarf', metin: 'Kapalı zarfın kalmadı.', eylem: { ad: 'Yeni mektup yaz', simge: 'kalem', tikla: function () { yazPencere('gelecek'); } } })));
      if (acik.length) govde.appendChild(ui.akordeon('Açtıklarım (' + acik.length + ')', el('div', { class: 'mk-zarflar' }, acik.map(oge))));
    }
    govde.appendChild(gizlilikKutu());
    kap.appendChild(el('div', { class: 'tk-kap' }, govde));
  }

  CM.ekran.kaydet({ kod: 'mektup', ad: 'Mektuplarım', kisaAd: 'Mektup', simge: 'kalp', sira: 95, grup: 'daha', bolum: 'Ben', ciz: ciz });
})();
