/* Kahyon Çalışma Masası · Odak modu.
   Tam ekran sayaç + mola. Ekranın kararmasını Wake Lock (varsa) engeller; yoksa dürüstçe söylenir.
   Masa bildirim göndermez; telefonun "Rahatsız etme" modunu öğrenci kendisi açar (masa bunu açamaz).
   DENEME KİPİ: mola yok, duraklatma yok; süre sınavın gerçek oturum süresidir (ya da öğrencinin kendi yazdığı süre).
   Süre zaman damgasıyla ölçülür (sekme arkada kalsa, sayfa yenilense de şaşmaz). Devam eden oturum iç kayıtta (V.ic 'odak', yedeğe girmez) durur.
   Çalışma bitince geçen süre günlük kayda 'sayac' kaynağıyla yazılır (Bugün'deki sayaçla aynı: "sayaçla"). Deneme süresi yalnız öğrenci onaylarsa yazılır.
   Çalışma bitince tek kutu (O.bittiKutu): kaç soru, konu seçildiyse yarın tekrar, yarının ilk işi. İç kayıtta buna ait alanlar: konu, turDk, turSon, soruldu. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  if (!ui || !V || !S || !CM.ekran) return;
  var O = CM.odak = CM.odak || {};
  var IC = 'odak';

  var kok = null, tik = null, kilit = null, kilitVar = null, durum = null, bitiyor = false;
  var taslak = { mod: 'odak', ders: '', konu: '', calis: 25, mola: 5, oturum: '', kendi: 60 };

  function dersAd(kod) { return kod ? (S.dersAd(kod) || 'Ders') : null; }
  function iki(n) { return ('0' + n).slice(-2); }
  function sureYaz(ms) {
    var sn = Math.max(0, Math.ceil(ms / 1000)), s = Math.floor(sn / 3600), d = Math.floor((sn % 3600) / 60), k = sn % 60;
    return (s ? s + ':' + iki(d) : String(d)) + ':' + iki(k);
  }
  function kalanMs(d) { return d.duraklat != null ? d.duraklat : Math.max(0, (d.bitis || 0) - Date.now()); }
  function kaydet() { V.ic(IC, durum ? JSON.parse(JSON.stringify(durum)) : null); }
  function gecerli(d) {
    return d && typeof d === 'object' && (d.mod === 'odak' || d.mod === 'deneme') && (d.faz === 'calis' || d.faz === 'mola' || d.faz === 'bekle' || d.faz === 'bitti') && d.toplamMs > 0;
  }
  /* Sayaç şu an işliyor mu (çalışma ya da mola, duraklatılmamış)? Otomatik kilit bu sırada devreye girmez. */
  var molada = false, molaPanel = null;   // 60 saniyelik mola paneli açık (sayaç durmuştur ama masa bu sırada kendiliğinden kilitlenmez)
  O.calisiyor = function () { var d = V.ic(IC); if (molada && !kok) molada = false; return molada || (gecerli(d) && (d.faz === 'calis' || d.faz === 'mola') && d.duraklat == null); };
  O.devamVar = function () { var d = V.ic(IC); return gecerli(d) && d.faz !== 'bitti'; };

  /* ════════ günlük kayıt ════════ */
  /* Bitiş anına (sonMs) biten dk dakikalık çalışmayı yerel günlere böler (gece yarısını geçen süre iki güne bölünür): [{iso, dk}] */
  function parcala(sonMs, dk) {
    var ms = dk * 60000, bas = sonMs - ms, cur = bas, L = [];
    while (cur < sonMs && L.length < 400) {
      var d = new Date(cur), sonraki = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(), bit = Math.min(sonraki, sonMs);
      L.push({ iso: T.iso(d), ms: bit - cur }); cur = bit;
    }
    var top = 0; L.forEach(function (s) { s.dk = Math.round(s.ms / 60000); top += s.dk; });
    if (L.length) L[L.length - 1].dk += dk - top;
    return L.filter(function (s) { return s.dk > 0; });
  }
  function gunToplam(iso) { var g = (V.al('gunler', {}) || {})[iso]; return g && Array.isArray(g.oturumlar) ? g.oturumlar.reduce(function (a, o) { return a + (o && o.dk > 0 ? o.dk : 0); }, 0) : 0; }
  function yazildiMi(anahtar, iso) { var g = (V.al('gunler', {}) || {})[iso]; return !!g && Array.isArray(g.oturumlar) && g.oturumlar.some(function (o) { return o && o.odak === anahtar; }); }
  /* Çalışmayı BİTİŞ GÜNÜNE yazar. Tek seferlik: aynı anahtar (oturum kimliği + tur) aynı güne ikinci kez yazılmaz (kalıcı: kayıtta durur).
     Bitiş bir günden eskiyse ya da bir gün 24 saati (1440 dk) aşacaksa sessizce yazılmaz; öğrenciye sorulur.
     → Promise<{yazilan:dk, tekrar?, sigmadi?, reddedildi?}> */
  function yazSonuc(ders, dk, sonMs, anahtar) {
    var seg = parcala(sonMs, dk);
    if (!seg.length) return Promise.resolve({ yazilan: 0 });
    if (seg.every(function (s) { return yazildiMi(anahtar, s.iso); })) return Promise.resolve({ yazilan: 0, tekrar: true });
    var bugun = T.bugun();
    seg.forEach(function (s) { s.sigar = Math.max(0, Math.min(s.dk, 1440 - gunToplam(s.iso))); });
    var top = seg.reduce(function (a, s) { return a + s.sigar; }, 0);
    if (top <= 0) return Promise.resolve({ yazilan: 0, sigmadi: true });
    var eski = T.gunFark(bugun, seg[seg.length - 1].iso) > 1, kesildi = seg.some(function (s) { return s.sigar < s.dk; });
    function yaz() {
      return V.degistir('gunler', function (G) {
        seg.forEach(function (s) {
          if (s.sigar <= 0) return;
          var x = G[s.iso] || (G[s.iso] = { dk: 0, oturumlar: [] });
          if (!Array.isArray(x.oturumlar)) x.oturumlar = [];
          if (x.oturumlar.some(function (o) { return o && o.odak === anahtar; })) return;
          x.oturumlar.push({ ders: ders || null, dk: s.sigar, saat: null, kaynak: 'sayac', odak: anahtar });
          x.dk = x.oturumlar.reduce(function (a, o) { return a + (o && o.dk > 0 ? o.dk : 0); }, 0);
        });
      }, {}).then(function () { return { yazilan: top }; });
    }
    if (!eski && !kesildi) return yaz();
    var satirlar = seg.filter(function (s) { return s.sigar > 0; }).map(function (s) { return T.trTarih(s.iso, { yil: true }) + ': ' + T.dkYaz(s.sigar); }).join(', ');
    return ui.onayla({ baslik: 'Bu süre hangi güne yazılsın?', metin: (eski ? 'Bu çalışma uygulama kapalıyken bitti. ' : '') + (kesildi ? 'Bir gün 24 saati aşamaz; sığan kısım yazılabilir. ' : '') + 'Şu tarihe şu kadar yazılsın mı: ' + satirlar + '?', evet: 'Yaz', hayir: 'Yazma' })
      .then(function (e) { return e ? yaz() : { yazilan: 0, reddedildi: true }; });
  }
  function yazMesaj(r) {
    if (r.yazilan > 0) ui.bildir(T.dkYaz(r.yazilan) + ' çalışma, günlük kaydına yazıldı.');
    else if (r.sigmadi) ui.bildir('O gün 24 saati dolduğu için bu süre yazılamadı.', { tur: 'uyari' });
    else if (r.reddedildi) ui.bildir('Süre günlük kayda yazılmadı.');
  }

  /* ════════ ekranın açık kalması (Wake Lock) ════════ */
  function kilitAl() {
    if (!navigator.wakeLock || !navigator.wakeLock.request) { kilitVar = 'yok'; durumYaz(); return; }
    if (document.hidden || kilit) return;
    navigator.wakeLock.request('screen').then(function (l) {
      kilit = l; kilitVar = true; durumYaz();
      l.addEventListener('release', function () { kilit = null; });
    }, function () { kilitVar = 'red'; durumYaz(); });
  }
  function kilitBirak() { if (kilit) { try { kilit.release(); } catch (e) { /* yok say */ } kilit = null; } }
  function gorunurluk() { if (kok && !document.hidden) { kilitAl(); } }
  function durumYaz() {
    var n = kok && kok.querySelector('.odak-not');
    if (!n) return;
    if (!kok.querySelector('.odak-sure')) { n.textContent = ''; return; }      // sayaç bitti: ekran sözü de biter
    var uzat = ' ekran kararırsa telefonunun ekran süresini ayarlardan uzatabilirsin. Süre yine doğru işler.';
    n.textContent = kilitVar === 'yok' ? 'Bu cihaz ekranı açık tutmayı desteklemiyor;' + uzat : kilitVar === 'red' ? 'Tarayıcı ekranı açık tutma isteğini kabul etmedi;' + uzat : kilitVar === true ? 'Ekran bu sırada açık kalır.' : '';
  }

  /* Sessiz kütüphane satırı: yanıt yoksa boş ve gizli (aria-live yok; her dakika okunmaz) */
  function kutYaz() {
    var n = kok && kok.querySelector('.odak-kut'); if (!n) return;
    var m = CM.kutuphane ? CM.kutuphane.metin() : ''; n.textContent = m; n.hidden = !m;
  }
  if (CM.kutuphane) CM.kutuphane.dinle(kutYaz);

  /* ════════ tam ekran katmanı ════════ */
  function tamEkran() {
    try { if (kok && kok.requestFullscreen && !document.fullscreenElement) kok.requestFullscreen().catch(function () { /* destek yok ya da reddedildi */ }); } catch (e) { /* yok say */ }
  }
  function tamEkranBirak() {
    try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () { /* yok say */ }); } catch (e) { /* yok say */ }
  }
  function uygulama(ac) {
    var u = document.getElementById('uygulama'); if (!u) return;
    if (ac) { u.setAttribute('inert', ''); u.setAttribute('aria-hidden', 'true'); } else { u.removeAttribute('inert'); u.removeAttribute('aria-hidden'); }
  }
  var acanIz = null;        // katmanı açan düğmenin izi: kapanınca klavye odağı oraya döner (CM.ekran.odakAl / odakVer)
  function katmanAc() {
    if (kok) return;
    try { acanIz = CM.ekran.odakAl ? CM.ekran.odakAl() : null; } catch (e) { acanIz = null; }
    kok = el('div', { class: 'odak-kap', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Odak modu' });
    document.body.appendChild(kok); document.body.classList.add('odak-acik');
    uygulama(true);
    document.addEventListener('visibilitychange', gorunurluk);
    kilitAl(); tamEkran();
  }
  function katmanKapat() {
    molada = false; if (molaPanel) { try { molaPanel.temizle(); } catch (e) { /* yok say */ } molaPanel = null; }   // mola açıkken katman kapanırsa: kilit yeniden çalışır, sayaç duraklatılmış kalır
    if (tik) { clearInterval(tik); tik = null; }
    if (CM.kutuphane) CM.kutuphane.durdur();
    kilitBirak(); tamEkranBirak();
    document.removeEventListener('visibilitychange', gorunurluk);
    if (kok && kok.parentNode) kok.parentNode.removeChild(kok);
    kok = null; document.body.classList.remove('odak-acik'); uygulama(false);
    CM.ekran.yenile();
    // Katman kapanınca odak sayfanın başına düşmesin: açan düğmeye, o yoksa ekran başlığına.
    try { if (CM.ekran.odakVer) CM.ekran.odakVer(acanIz || { kendi: null, sonra: [], once: [] }); } catch (e) { /* yok say */ }
    acanIz = null;
  }

  /* ════════ 60 saniyelik mola (20.12) ════════
     Çalışma sürerken küçük düğme: sayaç var olan duraklatma yoluyla durur (kayıt biçimi değişmez), mola bitince ya da çıkınca sürer.
     Mola süresi çalışma süresine sayılmaz, çünkü sayaç o sürede işlemez. Deneme kipinde yoktur. mola60.js tembel gelir. */
  var molaSoz = null;
  O.mola60Yukle = function () {
    if (CM.mola60 && CM.mola60.panel) return Promise.resolve();
    if (!molaSoz) {
      molaSoz = new Promise(function (coz, ret) {
        var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = CM.KOK + 'css/mola60.css';
        var s = document.createElement('script'); s.src = CM.KOK + 'js/ogrenci/mola60.js';
        var bitti = 0, hata = false;
        function son() { if (++bitti < 2) return; if (hata || !CM.mola60 || !CM.mola60.panel) { molaSoz = null; ret(new Error('inmedi')); } else coz(); }
        l.onload = s.onload = son;
        l.onerror = s.onerror = function () { hata = true; if (this.parentNode) this.parentNode.removeChild(this); son(); };
        document.head.appendChild(l); document.head.appendChild(s);
      });
    }
    return molaSoz;
  };
  function molaSurdur() {
    molada = false;
    if (!durum || durum.duraklat == null) return;
    durum.bitis = Date.now() + durum.duraklat; durum.duraklat = null; kaydet();
    if (kok) ciz();
  }
  function molaAc() {
    if (!durum || !kok || bitiyor || durum.mod === 'deneme' || durum.faz !== 'calis' || durum.duraklat != null || kalanMs(durum) <= 0) return;
    durum.duraklat = kalanMs(durum); durum.bitis = null; kaydet(); molada = true;
    if (CM.kutuphane) CM.kutuphane.durdur();
    O.mola60Yukle().then(function () {
      if (!kok || !durum || durum.duraklat == null) { molada = false; return; }
      ui.bosalt(kok);
      var panel = molaPanel = CM.mola60.panel({ devam: 'Devam et', bitti: function () { panel.temizle(); if (molaPanel === panel) molaPanel = null; molaSurdur(); } });
      kok.appendChild(el('div', { class: 'odak-ic' }, panel));
      panel.odak();
    }, function () { molaSurdur(); ui.bildir('Mola şu an açılamadı. Yeniden dene.', { tur: 'uyari' }); });
  }

  /* ════════ çalışma bitince: tek kutu ════════
     "Bitti. Matematik: 45 dakika çalıştın." (başlık BİTEN dersi söyler; sade Bugün'de kutunun üstünde sıradaki dersin adı durur) · kaç soru (doğru, yanlış; boş bırakılabilir) · konu seçildiyse ve takipte değilse "yarın tekrara gelsin" · "Yarının ilk işi" · Tamam / Atla.
     Odak katmanında (bitti, mola ve "mola bitti" ekranları) ve sade Bugün'de sayaç bitince aynı kutu çizilir.
     Süre, çalışma bittiği anda günlük kayda yazılmıştır: buradaki soru kaydı test kaydına SÜRE EKLEMEDEN girer (aynı süre iki kez sayılmaz).
     Kutulara yazılan, ekran yeniden çizilince (mola bitti, duraklat) silinmesin diye bellekte taslak olarak durur; iç kayda ve depoya yazılmaz.
     sec: {anahtar, ders, konu, dk, iso (sürenin yazıldığı gün), toplam (oturumun toplam dakikası), tamam(), atla()} → öğe */
  var kutuTaslak = {};
  var sonOneri = null;      // {gun, metin}: kutunun kendi önerip öğrencinin değiştirmeden kaydettiği not (yalnız bellekte); aynı gün ikinci çalışmada yerini yeni öneri alır
  function sayiOku(v) { v = Math.round(+v); return isFinite(v) && v > 0 ? Math.min(999, v) : 0; }
  function sonrakiKonu(ders, konu) {
    var a = ders && konu ? S.konuAgaci(ders) : null, L = [], i;
    if (!a) return null;
    (a.uniteler || []).forEach(function (u) { (u.konular || []).forEach(function (k) { L.push(k); }); });
    for (i = 0; i < L.length - 1; i++) if (L[i].id === konu) return L[i + 1];
    return null;
  }
  O.bittiKutu = function (sec) {
    var takip = CM.takip || {}, bugun = T.bugun(), yarin = T.ekle(bugun, 1), mesgul = false;
    var t = kutuTaslak[sec.anahtar];
    if (!t) { kutuTaslak = {}; t = kutuTaslak[sec.anahtar] = { d: '', y: '', tekrar: true, yarin: null, duzen: false }; }
    var konu = sec.konu ? S.konu(sec.konu) : null, kayitli = sec.konu ? (V.al('konular', {}) || {})[sec.konu] : null;
    // Yarın tekrar: yalnız konu seçildiyse ve konu takipte değilse (takip.tekrarGir takipteki konuya dokunmaz); sınavdan önce gün kalmadıysa satır yok.
    var ilkGun = konu && takip.tekrarGir && takip.hesap && takip.baglam && !(kayitli && +kayitli.d >= 1) ? takip.hesap.tarih(bugun, 1, takip.baglam()) : null;
    var yarinVar = !!(CM.baslangic && CM.baslangic.devamYaz) && !S.dinlenmeMi(yarin);
    if (yarinVar && t.yarin == null) {
      /* Öneri yalnız konu seçildiyse yazılır ("Matematik, Köklü sayılar"). Konu yokken yalnız ders adı önerilmez: ertesi gün masanın kendi
         ders önerisiyle çelişirdi ve öğrencinin yazmadığı bir not olurdu; o zaman satırda yalnız "Yarının ilk işini yaz" düğmesi durur.
         Bugün için bir not varsa o gösterilir; ama o not bu oturumda kutunun kendi önerisiyse (öğrenci dokunmadı) yerini bu çalışmanın önerisi alır. */
      var eskiNot = CM.baslangic.devamOku(bugun), sk = sonrakiKonu(sec.ders, sec.konu), da = dersAd(sec.ders);
      var oneri = da && konu ? da + ', ' + (sk ? sk.ad : konu.ad) : '';
      if (eskiNot && oneri && sonOneri && sonOneri.gun === bugun && sonOneri.metin === eskiNot) eskiNot = '';
      t.yarin = eskiNot || oneri; t.oneri = eskiNot ? '' : oneri;
    }
    var dG = ui.girdi({ tur: 'number', min: 0, max: 999, step: 1, inputmode: 'numeric', yer: '0', deger: t.d, 'data-bt': 'd' });
    var yG = ui.girdi({ tur: 'number', min: 0, max: 999, step: 1, inputmode: 'numeric', yer: '0', deger: t.y, 'data-bt': 'y' });
    dG.addEventListener('input', function () { t.d = dG.value; }); yG.addEventListener('input', function () { t.y = yG.value; });
    var tekrarKutu = ilkGun ? el('input', { type: 'checkbox', checked: !!t.tekrar, 'data-bt': 't', onchange: function () { t.tekrar = this.checked; } }) : null;
    var yarinKap = el('div', { class: 'bt-yarin' }), hata = el('p', { class: 'uyari-satir', role: 'alert' });
    function yarinCiz(odakla) {
      ui.bosalt(yarinKap);
      if (t.duzen) {
        var g = ui.girdi({ en: 140, deger: t.yarin || '', yer: 'ör. 12. sorudan devam', 'data-bt': 'yarin' });
        g.addEventListener('input', function () { t.yarin = g.value; });
        yarinKap.appendChild(ui.alan('Yarının ilk işi', g));
        if (odakla) { try { g.focus(); } catch (e) { /* yok say */ } }
      } else if (!t.yarin) {
        yarinKap.appendChild(ui.dugme('Yarının ilk işini yaz', { tur: 'sade', simge: 'kalem', tikla: function () { t.duzen = true; yarinCiz(true); } }));
      } else {
        yarinKap.appendChild(el('span', 'Yarının ilk işi: ', el('b', t.yarin), /[.!?…]$/.test(t.yarin) ? '' : '.'));
        yarinKap.appendChild(ui.dugme('Değiştir', { tur: 'sade', etiket: 'Yarının ilk işini değiştir', tikla: function () { t.duzen = true; yarinCiz(true); } }));
      }
    }
    if (yarinVar) yarinCiz(false);
    function bitir(kaydet) {
      if (mesgul) return; mesgul = true;
      var dS = sayiOku(dG.value), yS = sayiOku(yG.value), is = Promise.resolve(), kayit = null, yarinM = yarinVar ? String(t.yarin || '').trim() : '';
      if (kaydet) {
        if (dS + yS > 0 && takip.testEkle) is = is.then(function () { return takip.testEkle({ tarih: sec.iso, ders: sec.ders || null, konu: konu ? sec.konu : null, d: dS, y: yS, b: 0, dk: null, kaynak: 'Çalışma sonu' }, {}); }).then(function (x) { kayit = x; });
        if (tekrarKutu && tekrarKutu.checked) is = is.then(function () { return takip.tekrarGir(sec.konu); });
        if (yarinM && yarinM !== CM.baslangic.devamOku(bugun)) is = is.then(function () { return CM.baslangic.devamYaz(bugun, yarinM); }).then(function () { sonOneri = t.oneri && yarinM === t.oneri ? { gun: bugun, metin: yarinM } : null; });
      }
      is.then(function () {
        delete kutuTaslak[sec.anahtar];
        if (kayit) ui.bildir((dersAd(sec.ders) ? dersAd(sec.ders) + ' · ' : '') + (dS + yS) + '\u00a0soru kaydedildi.', { geriAl: function () { takip.testSil(kayit.id, { sessiz: true }).then(function () { CM.ekran.yenile(); }); } });
        (kaydet ? sec.tamam : sec.atla)();
      }, function () { mesgul = false; hata.textContent = 'Kaydedilemedi. Yeniden dene; yazdıkların duruyor.'; });
    }
    return el('div', { class: 'bt-kutu', role: 'group', 'aria-label': 'Çalışma bitti' },
      el('p', { class: 'bt-baslik', tabindex: '-1' }, el('b', 'Bitti. ' + (dersAd(sec.ders) ? dersAd(sec.ders) + ': ' : '') + sec.dk + '\u00a0dakika çalıştın.'), sec.toplam > sec.dk ? ' Bu oturumda toplam ' + T.dkYaz(sec.toplam) + '.' : ''),
      el('div', { class: 'bt-soru', role: 'group', 'aria-label': 'Kaç soru çözdün?' },
        el('p', el('b', 'Kaç soru çözdün?'), ' Boş bırakabilirsin.'),
        el('div', { class: 'bt-sayilar' }, ui.alan('Doğru', dG), ui.alan('Yanlış', yG))),
      tekrarKutu ? el('label', { class: 'bt-onay' }, tekrarKutu, el('span', '“' + konu.ad + '” ' + (ilkGun === yarin ? 'yarın' : T.trTarih(ilkGun, { gun: true }) + ' günü') + ' tekrara gelsin')) : null,
      yarinVar ? yarinKap : null,
      hata,
      el('div', { class: 'dugmeler bt-dugme' },
        ui.dugme('Tamam', { tur: 'ana', simge: 'tik', tikla: function () { bitir(true); } }),
        ui.dugme('Atla', { tur: 'sade', etiket: 'Atla: soru kaydı girmeden geç', tikla: function () { bitir(false); } })));
  };
  /* Odak katmanında kutu gerekiyor mu: son tur en az 1 dakika sürdü ve o tur için henüz Tamam ya da Atla denmedi. Eski sürümden kalan oturumda turDk yoktur: kutu çıkmaz. */
  function kutuGerek(d) { return d.mod === 'odak' && d.turDk >= 1 && d.soruldu !== d.tur; }
  function odakKutu(d, kapat) {
    function bitti() { if (!durum) return; durum.soruldu = durum.tur; if (kapat) { durum = null; kaydet(); katmanKapat(); } else { kaydet(); ciz(); } }
    return O.bittiKutu({ anahtar: d.kimlik + ':' + d.tur, ders: d.ders, konu: d.konu || null, dk: d.turDk, iso: T.iso(new Date((d.turSon || Date.now()) - 1)), toplam: d.yazilan || 0, tamam: bitti, atla: bitti });
  }

  /* ════════ akış ════════ */
  function etiket(d) {
    if (d.mod === 'deneme') return 'Deneme · ' + (d.ad || 'süreli çalışma');
    if (d.faz === 'mola') return 'Mola';
    return 'Çalışma' + (dersAd(d.ders) ? ' · ' + dersAd(d.ders) : '') + (d.tur > 1 ? ' · ' + d.tur + '. tur' : '');
  }
  function fazBaslat(faz, dk, basMs) {
    durum.faz = faz; durum.toplamMs = dk * 60000; durum.bitis = (basMs || Date.now()) + durum.toplamMs; durum.duraklat = null; durum.sonDk = -1;
    kaydet(); ciz();
  }
  function titret(kisa) { try { if (navigator.vibrate) navigator.vibrate(kisa ? [120] : [250, 120, 250]); } catch (e) { /* yok say */ } }

  /* Çalışma fazı bitti (sürenin sonunda ya da erken bitirildiğinde). Tek seferlik: bitiyor bayrağı + kalıcı anahtar (kimlik:tur). */
  function calisBitti(erken) {
    if (bitiyor || !durum || durum.faz !== 'calis') return;
    bitiyor = true;
    if (kok) [].forEach.call(kok.querySelectorAll('button'), function (b) { b.disabled = true; });
    var kalan = erken ? kalanMs(durum) : 0, sonMs = (erken || !durum.bitis) ? Date.now() : durum.bitis;
    var dk = Math.round(Math.max(0, durum.toplamMs - kalan) / 60000), anahtar = durum.kimlik + ':' + durum.tur;
    var is = dk < 1 ? Promise.resolve({ yazilan: 0 }) : yazSonuc(durum.ders, dk, sonMs, anahtar);
    is.then(function (r) {
      bitiyor = false;
      if (!durum) return;
      if (r.yazilan) durum.yazilan = (durum.yazilan || 0) + r.yazilan;
      durum.turDk = dk; durum.turSon = sonMs;      // çalışma bitince çıkan kutu için (bu turun süresi ve bittiği an)
      titret(false);
      if (erken || durum.molaDk <= 0) { durum.faz = 'bitti'; durum.bitis = null; kaydet(); ciz(); }
      else fazBaslat('mola', durum.molaDk, sonMs);
      yazMesaj(r);
    }, function () { bitiyor = false; ciz(); });
  }
  function molaBitti() { titret(false); durum.faz = 'bekle'; durum.bitis = null; kaydet(); ciz(); }
  function denemeBitti(erken) {
    titret(false);
    durum.denemeKalan = erken ? kalanMs(durum) : 0; durum.denemeSon = (erken || !durum.bitis) ? Date.now() : durum.bitis; durum.faz = 'bitti'; durum.bitis = null; durum.duraklat = null; kaydet(); ciz();
  }

  function tikla() {
    if (!durum || !kok || bitiyor) return;
    var sol = kalanMs(durum);
    if (durum.duraklat == null && (durum.faz === 'calis' || durum.faz === 'mola') && sol <= 0) {
      if (durum.mod === 'deneme') denemeBitti(false); else if (durum.faz === 'calis') calisBitti(false); else molaBitti();
      return;
    }
    var z = kok.querySelector('.odak-sure'), c = kok.querySelector('.odak-cubuk i');
    if (z) z.textContent = sureYaz(sol);
    if (c) c.style.transform = 'scaleX(' + (durum.toplamMs ? Math.max(0, Math.min(1, 1 - sol / durum.toplamMs)) : 0) + ')';
    var dk = Math.ceil(sol / 60000), canli = kok.querySelector('.odak-canli');
    if (canli && dk !== durum.sonDk && (durum.sonDk === -1 || dk % 5 === 0 || dk <= 1)) { durum.sonDk = dk; canli.textContent = 'Kalan süre ' + (dk <= 1 ? 'bir dakikadan az' : dk + '\u00a0dakika'); }
  }

  function dugmeler(d) {
    var L = [];
    if (d.mod === 'deneme') {
      if (d.faz === 'calis') L.push(ui.dugme('Denemeyi bitir', { tur: 'ikinci', tikla: function () {
        ui.onayla({ baslik: 'Deneme erken bitsin mi?', metin: 'Gerçek sınavda süre yarıda bırakılmaz. Şimdi bitirirsen kalan süre kullanılmaz.', evet: 'Bitir', hayir: 'Devam et', tehlike: true }).then(function (e) { if (e) denemeBitti(true); });
      } }));
      return L;
    }
    if (d.faz === 'calis' || d.faz === 'mola') {
      L.push(d.duraklat == null
        ? ui.dugme('Duraklat', { tur: 'ikinci', simge: 'duraklat', tikla: function () { durum.duraklat = kalanMs(durum); durum.bitis = null; kaydet(); ciz(); } })
        : ui.dugme('Sürdür', { tur: 'ana', simge: 'oynat', tikla: function () { durum.bitis = Date.now() + durum.duraklat; durum.duraklat = null; kaydet(); ciz(); } }));
      if (d.faz === 'mola') L.push(ui.dugme('Molayı bitir', { tur: 'ikinci', tikla: function () { molaBitti(); } }));
      else {
        L.push(ui.dugme('Şimdi bitir', { tur: 'ikinci', tikla: function () { calisBitti(true); } }));
        if (d.duraklat == null) L.push(ui.dugme('60 saniye mola', { tur: 'sade', simge: 'nefes', tikla: molaAc }));
      }
    }
    return L;
  }

  var baslikVerilen = null;      // odağın başlığına bir kez verildiği bitiş kutusu (kimlik:tur)
  function ciz() {
    if (!durum || !kok) return;
    var d = durum, kutulu = kutuGerek(d) && d.faz !== 'calis';
    var odakli = document.activeElement && document.activeElement.getAttribute && kok.contains(document.activeElement) ? document.activeElement.getAttribute('data-bt') : null;   // kutuya yazarken ekran yeniden çizilirse odak aynı kutuda kalır
    ui.bosalt(kok);
    var govde = el('div', { class: 'odak-ic' + (kutulu ? ' odak-kutulu' : '') });
    if (d.faz === 'calis' || d.faz === 'mola') {
      govde.appendChild(el('p', { class: 'odak-faz' }, etiket(d) + (d.duraklat != null ? ' · duraklatıldı' : '')));
      govde.appendChild(el('div', { class: 'odak-sure rakam', 'aria-hidden': 'true' }, sureYaz(kalanMs(d))));
      govde.appendChild(el('div', { class: 'odak-canli gizli', role: 'status', 'aria-live': 'polite' }));
      govde.appendChild(el('div', { class: 'cubuk odak-cubuk', 'aria-hidden': 'true' }, el('i')));
      if (d.mod === 'deneme') govde.appendChild(el('p', { class: 'ikincil' }, 'Gerçek sınav süresi: ' + Math.round(d.toplamMs / 60000) + '\u00a0dakika. Mola ve duraklatma yok.'));
      else if (d.faz === 'mola') {
        // Konu seçilmiş çalışmanın molasında cümlenin başına: kalkmadan önce aklında kalanı söyle (ayrı satır değil, aynı cümle).
        govde.appendChild(el('p', { class: 'ikincil' }, d.konu && S.konu(d.konu) ? 'Kalkmadan önce aklında kalan üç şeyi söyle. Sonra su iç, gözlerini dinlendir. Telefona bakmak mola sayılmaz.' : 'Su iç, ayağa kalk, gözlerini dinlendir. Telefona bakmak mola sayılmaz.'));
        if (kutulu) govde.appendChild(odakKutu(d, false));      // mola sayacı işlerken kutular durur
      }
    } else if (d.faz === 'bekle') {
      govde.appendChild(el('p', { class: 'odak-faz', tabindex: '-1' }, 'Mola bitti'));
      if (kutulu) govde.appendChild(odakKutu(d, false));        // kutular "Tamam" ya da "Atla"ya kadar durur; "Yeni tur" denirse sorulmamış sayılır
      govde.appendChild(el('p', { class: 'odak-mesaj' }, 'Bir tur daha çalışmak ister misin? ' + (d.yazilan ? 'Şimdiye kadar ' + T.dkYaz(d.yazilan) + ' yazıldı.' : '')));
      govde.appendChild(el('div', { class: 'dugmeler odak-dugme' },
        ui.dugme('Yeni tur', { tur: 'ana', simge: 'oynat', tikla: function () { durum.tur = (durum.tur || 1) + 1; fazBaslat('calis', durum.calisDk); } }),
        ui.dugme('Bitir', { tur: 'ikinci', tikla: function () { durum.faz = 'bitti'; kaydet(); ciz(); } })));
    } else {
      /* bitti */
      var den = d.mod === 'deneme';
      if (den || !kutulu) govde.appendChild(el('p', { class: 'odak-faz' }, den ? (d.denemeKalan > 0 ? 'Deneme bitirildi' : 'Süre bitti') : 'Odak oturumu tamam'));
      if (den) {
        var gec = Math.max(0, Math.round((d.toplamMs - (d.denemeKalan || 0)) / 60000));
        govde.appendChild(el('p', { class: 'odak-mesaj' }, (d.denemeKalan > 0 ? '' : 'Kalemleri bırak. ') + (gec > 0 ? gec + '\u00a0dakika çalıştın.' : '')));
        var yazildi = !!d.denemeYazildi;
        var ekle = ui.dugme(yazildi ? 'Süre eklendi' : 'Bu süreyi çalışma süreme ekle', { tur: 'ikinci', kapali: yazildi || gec < 1, tikla: function () {
          if (bitiyor) return; bitiyor = true; ekle.disabled = true;
          yazSonuc(d.ders, gec, d.denemeSon || Date.now(), d.kimlik + ':deneme').then(function (r) { bitiyor = false; if (r.yazilan || r.tekrar) { durum.denemeYazildi = true; kaydet(); } yazMesaj(r); ciz(); });
        } });
        govde.appendChild(el('div', { class: 'dugmeler odak-dugme' }, gec >= 1 ? ekle : null,
          ui.dugme('Kapat', { tur: 'ana', tikla: function () { durum = null; kaydet(); katmanKapat(); } })));
        govde.appendChild(el('p', { class: 'ikincil' }, 'Netlerini Denemeler ekranından girebilirsin.'));
      } else if (kutulu) {
        govde.appendChild(odakKutu(d, true));                     // tek ekran: "Tamam" da "Atla" da oturumu kapatır
      } else {
        govde.appendChild(el('p', { class: 'odak-mesaj' }, (d.yazilan ? T.dkYaz(d.yazilan) + ' çalışma günlük kaydına yazıldı. Güzel iş.' : 'Bir dakika dolmadan bitti; kaydedilecek süre yok.')));
        govde.appendChild(el('div', { class: 'dugmeler odak-dugme' }, ui.dugme('Kapat', { tur: 'ana', tikla: function () { durum = null; kaydet(); katmanKapat(); } })));
      }
    }
    var dg = dugmeler(d);
    if (dg.length) govde.appendChild(el('div', { class: 'dugmeler odak-dugme' }, dg));
    govde.appendChild(el('p', { class: 'odak-kut ikincil' }));
    govde.appendChild(el('p', { class: 'odak-not ikincil', role: 'status' }));
    kok.appendChild(govde);
    durumYaz(); kutYaz();
    if (CM.kutuphane) { if (d.faz === 'calis' && d.duraklat == null) CM.kutuphane.baslat(); else CM.kutuphane.durdur(); }
    if (tik) clearInterval(tik);
    tik = (d.faz === 'calis' || d.faz === 'mola') ? setInterval(tikla, 500) : null;
    tikla();
    /* Bitiş kutusu açıkken odak hiçbir çizimde kendiliğinden "Tamam"a gitmez: o anda basılan Enter ya da boşluk kutuyu okunmadan onaylardı.
       Kutuda yazan yerinde kalır. Kutu ilk çıktığında odak "Bitti…" başlığına (sade Bugün'deki gibi; ekran okuyucu sözü duyar), mola bitince
       "Mola bitti" sözüne gider; molada Duraklat / Sürdür'e basan o düğmede kalır. */
    var kutuAd = kutulu ? d.kimlik + ':' + d.tur : null, yeniKutu = !!kutuAd && kutuAd !== baslikVerilen, baslik = null, ilk = null;
    if (yeniKutu) baslikVerilen = kutuAd;
    if (kutulu) baslik = kok.querySelector(!yeniKutu && d.faz === 'bekle' ? '.odak-faz' : '.bt-baslik');
    if (odakli) ilk = kok.querySelector('[data-bt="' + odakli + '"]');
    if (!ilk && kutulu) ilk = (!yeniKutu && d.faz === 'mola' && kok.querySelector('.odak-dugme .dugme')) || baslik;
    if (!ilk) ilk = kok.querySelector('.dugme.ana') || kok.querySelector('.dugme');
    if (ilk) { try { ilk.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
    if (ilk && ilk === baslik) { try { kok.scrollTop = 0; } catch (e) { /* yok say */ } }
  }

  /* Başlat (kullanıcı hareketi içinde çağrılmalı: tam ekran istemi bunu ister) */
  function basla(ayar) {
    var den = ayar.mod === 'deneme';
    durum = { mod: den ? 'deneme' : 'odak', ders: ayar.ders || null, konu: !den && ayar.ders && ayar.konu ? ayar.konu : null, ad: ayar.ad || null, calisDk: ayar.calis, molaDk: den ? 0 : ayar.mola, kimlik: V.kimlik(), faz: 'calis', toplamMs: ayar.calis * 60000, bitis: Date.now() + ayar.calis * 60000, duraklat: null, tur: 1, yazilan: 0, sonDk: -1 };
    kaydet(); katmanAc(); ciz();
  }
  /* Yenilemeden sonra devam */
  O.devamEt = function () {
    var d = V.ic(IC);
    if (!gecerli(d) || d.faz === 'bitti' || kok) return false;
    durum = JSON.parse(JSON.stringify(d)); if (!durum.kimlik) { durum.kimlik = V.kimlik(); kaydet(); }
    katmanAc(); ciz(); return true;
  };

  /* ════════ kurulum ekranı ════════ */
  function ciz_ekran(kap) {
    var devam = O.devamVar();
    var mod = ui.cipSecim({ etiket: 'Ne için', secenekler: [['odak', 'Odak çalışması'], ['deneme', 'Deneme (gerçek süre)']], secili: taslak.mod, degisti: function (v) { if (v) { taslak.mod = v; CM.ekran.yenile(); } } });
    var govde = el('div', { class: 'yigin' }), yan = el('div', { class: 'yigin' });      // geniş ekranda iki yan: ne çalışılacağı solda, süre ve “Başla” sağda (Başla kaydırmadan görünür)
    var dersler = S.dersler().map(function (x) { return { deger: x.kod, ad: x.ad }; });
    var konu = CM.takip && CM.takip.konuSecim ? CM.takip.konuSecim(taslak.ders, taslak.konu) : null;      // isteğe bağlı: seçilirse çalışma bitince "yarın tekrara gelsin" sorulur
    if (konu) konu.addEventListener('change', function () { taslak.konu = konu.al() || ''; });
    var ders = ui.secim({ secenekler: dersler, bosAd: 'Ders belirtmeden', secili: taslak.ders, etiket: 'Hangi ders', degisti: function (v) { taslak.ders = v; taslak.konu = ''; if (konu) konu.dersDegisti(v); } });
    var baslat;
    if (taslak.mod === 'deneme') {
      var akt = S.aktif(), ot = akt ? akt.oturumlar.filter(function (o) { return o.sure > 0; }) : [];
      var secenek = ot.map(function (o) { return [o.kod, o.ad + ' · ' + o.sure + '\u00a0dk']; }).concat([['kendi', 'Kendi süremi yazacağım']]);
      var sec = taslak.oturum && secenek.some(function (x) { return x[0] === taslak.oturum; }) ? taslak.oturum : secenek[0][0];
      var kendi = ui.sayiAlani({ deger: taslak.kendi, min: 5, max: 360, adim: 5, etiket: 'Süre', birim: 'dakika', degisti: function (v) { taslak.kendi = v; } });
      var kendiAlan = ui.alan('Süre', kendi); kendiAlan.hidden = sec !== 'kendi';
      var cipler = ui.cipSecim({ etiket: 'Hangi oturum', secenekler: secenek, secili: sec, degisti: function (v) { if (v) { taslak.oturum = v; sec = v; kendiAlan.hidden = v !== 'kendi'; } } });
      govde.appendChild(ui.kutu('dikkat', 'Mola ve duraklatma yok', 'Süre, sınavın gerçek oturum süresidir.', { neden: 'Gerçek sınavda da ara verilmez. Başladıktan sonra yalnız “Denemeyi bitir” vardır.' }));
      yan.appendChild(ui.alan('Hangi oturum', cipler)); yan.appendChild(kendiAlan);
      baslat = function () {
        var s = taslak.oturum && secenek.some(function (x) { return x[0] === taslak.oturum; }) ? taslak.oturum : secenek[0][0], o = ot.filter(function (x) { return x.kod === s; })[0];
        basla({ mod: 'deneme', calis: o ? o.sure : Math.max(5, Math.min(360, +taslak.kendi || 60)), ad: o ? o.ad : 'süreli çalışma' });
      };
    } else {
      var calis = ui.cipSecim({ etiket: 'Çalışma süresi', secenekler: [[25, '25 dk'], [45, '45 dk'], [60, '60 dk'], [90, '90 dk']], secili: taslak.calis, degisti: function (v) { if (v) taslak.calis = +v; } });
      var mola = ui.cipSecim({ etiket: 'Mola', secenekler: [[0, 'Mola yok'], [5, '5 dk'], [10, '10 dk']], secili: taslak.mola, degisti: function (v) { taslak.mola = +v || 0; } });
      govde.appendChild(ui.alan('Ders', ders)); if (konu) govde.appendChild(ui.alan('Konu (isteğe bağlı)', konu)); yan.appendChild(ui.alan('Çalışma süresi', calis)); yan.appendChild(ui.alan('Mola', mola));
      baslat = function () { basla({ mod: 'odak', ders: taslak.ders || null, konu: konu ? konu.al() : null, calis: taslak.calis, mola: taslak.mola }); };
    }
    var kart = el('section', { class: 'kart', 'aria-label': 'Odak modu' }, ui.baslik('saat', 'Odak modu'),
      ui.neden('Tam ekran sayaç: süreyi seç, başla.', 'Cihazın destekliyorsa ekran açık tutulur. Masa bildirim göndermez; telefonunun “Rahatsız etme” modunu istersen sen açarsın.', { ad: 'Ekran ve bildirimler' }),
      devam ? ui.kutu('dikkat', 'Yarım kalan bir oturumun var', el('div', ui.dugme('Oturumuma dön', { tur: 'ana', simge: 'oynat', tikla: function () { O.devamEt(); } }))) : null,
      el('div', { class: 'od-kur' }, el('div', { class: 'yigin' }, ui.alan('Ne için', mod), govde), yan));
    yan.appendChild(ui.dugme('Başla', { tur: 'ana', simge: 'oynat', sinif: 'tam', tikla: function () { if (O.devamVar()) { O.devamEt(); return; } baslat(); } }));
    if (CM.destek && CM.destek.davet) yan.appendChild(el('div', ui.dugme('Arkadaşını çalışmaya davet et', { tur: 'sade', simge: 'paylas', tikla: function () { CM.destek.davet(); } })));      // davet yalnız “Zor günler için”deydi, bulunmuyordu (1.1)
    kap.appendChild(el('div', { class: 'tk-kap' }, el('div', { class: 'yigin genis' }, kart,
      CM.acilir.kart(ui.kart(ui.baslik('lamba', 'Nasıl çalışır'), el('ul', { class: 'madde-liste od-nasil' },
        el('li', ui.simge('tik', { boyut: 20 }), el('span', el('b', 'Süre kendiliğinden yazılır. '), 'Bitince günlük kaydına eklenir; kaç soru çözdüğünü aynı ekranda yazabilirsin.')),
        el('li', ui.simge('kilit', { boyut: 20 }), el('span', el('b', 'Telefonu kilitlesen de sayar. '), 'Sayaç saatle ölçülür.')),
        el('li', ui.simge('test', { boyut: 20 }), el('span', el('b', 'Denemede süre gerçektir. '), 'Mola ve duraklatma yok.')),
        el('li', ui.simge('telefon', { boyut: 20 }), el('span', el('b', 'Telefonu uzağa koy. '), 'Küçük bir bildirim bile dikkati dağıtır.')))), { ekran: 'odak', kod: 'nasil', ilk: true, ozet: 'Süre kendiliğinden yazılır' }))));
  }

  CM.ekran.kaydet({ kod: 'odak', ad: 'Odak modu', kisaAd: 'Odak', simge: 'saat', sira: 58, grup: 'daha', bolum: 'Çalışma', ciz: ciz_ekran });
  /* Açılıştan sonra yarım kalan oturum varsa kaldığı yerden */
  CM.olay.dinle('acilis-bitti', function () { if (O.devamVar()) O.devamEt(); });
})();
