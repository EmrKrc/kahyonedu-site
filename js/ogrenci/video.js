/* Kahyon Çalışma Masası · Videolar ekranı — video ve oynatma listesi takibi.
   videolar = [{id, baslik, adres, ders, toplamDk, kalinanDk, izlendi, liste, eklendi:'ISO', gomOnay}]
   Dış istek yalnız tıklamayla: varsayılan dış bağlantıdır (yeni sekme). "Burada oynat" yalnız açık onaydan sonra
   youtube-nocookie.com iframe'i oluşturur; küçük resim çekilmez; oynatıcıdan dakika okunmaz (dış betik gerekir),
   bunun yerine kapatırken "kaç dakikada kaldın?" sorulur. Video adresleri hiçbir paylaşıma girmez. */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, V = CM.veri, S = CM.sinav, T = ui.tarih;
  var suz = { ders: '', gizleIzlenen: false };

  /* ---------- adres ---------- */
  /* → {adres, yt:{id, liste}|null} ya da null (geçersiz) */
  function adresCoz(ham) {
    var s = String(ham || '').trim();
    if (!s) return null;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
    var u;
    try { u = new URL(s); } catch (e) { return null; }
    if (u.protocol !== 'https:' || !u.hostname || u.hostname.indexOf('.') < 0 || u.username || u.password) return null;
    var h = u.hostname.replace(/^(www\.|m\.|music\.)/, ''), yt = null, m;
    var ID = /^[A-Za-z0-9_-]{11}$/, LISTE = /^[A-Za-z0-9_-]{10,64}$/;
    if (h === 'youtu.be') { m = u.pathname.slice(1).split('/')[0]; if (ID.test(m)) yt = { id: m }; }
    else if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
      if (u.pathname === '/watch' && ID.test(u.searchParams.get('v') || '')) yt = { id: u.searchParams.get('v') };
      else if ((m = /^\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})(?:\/|$)/.exec(u.pathname))) yt = { id: m[1] };
      else if (u.pathname === '/playlist') yt = { id: null };
      if (yt) { var l = u.searchParams.get('list') || ''; yt.liste = LISTE.test(l) ? l : null; if (!yt.id && !yt.liste) yt = null; }
    }
    return { adres: u.href, yt: yt };
  }
  /* Kaldığın dakikadan açan dış bağlantı (YouTube'da t=<saniye>). */
  function devamAdresi(v) {
    var c = adresCoz(v.adres); if (!c) return null;
    var sn = Math.max(0, Math.round((+v.kalinanDk || 0) * 60));
    if (!c.yt || !c.yt.id || !sn || v.izlendi) return c.adres;
    var u = new URL(c.adres); u.searchParams.delete('start'); u.searchParams.set('t', sn + 's');
    return u.href;
  }
  function gomAdresi(v) {
    var c = adresCoz(v.adres); if (!c || !c.yt) return null;
    var sn = v.izlendi ? 0 : Math.max(0, Math.round((+v.kalinanDk || 0) * 60));
    var kok = 'https://www.youtube-nocookie.com/embed/';
    if (c.yt.id) return kok + c.yt.id + '?rel=0' + (sn ? '&start=' + sn : '') + (c.yt.liste ? '&list=' + c.yt.liste : '');
    return kok + 'videoseries?rel=0&list=' + c.yt.liste;
  }

  function dersAd(kod) { return kod ? (S.dersAd(kod) || 'Ders') : null; }
  function oran(v) { return v.izlendi ? 1 : (v.toplamDk > 0 ? Math.min(1, (v.kalinanDk || 0) / v.toplamDk) : 0); }
  function guncelle(id, fn) {
    return V.degistir('videolar', function (L) { L.forEach(function (x) { if (x.id === id) fn(x); }); }, []);
  }
  function gomIzinli() { return ((V.al('profil', null) || {}).program || '') !== 'lgs'; }

  /* ---------- ekle / düzelt ---------- */
  function videoPencere(v) {
    var L = V.al('videolar', []);
    var dersler = S.dersler().map(function (d) { return { deger: d.kod, ad: d.ad }; });
    if (v && v.ders && !dersler.some(function (d) { return d.deger === v.ders; })) dersler.push({ deger: v.ders, ad: dersAd(v.ders) });
    var listeler = []; L.forEach(function (x) { if (x.liste && listeler.indexOf(x.liste) < 0) listeler.push(x.liste); });
    var baslik = ui.girdi({ en: 120, deger: v ? v.baslik : '', yer: 'Paragraf · 3. ders' });
    var adres = ui.girdi({ tur: 'url', en: 500, deger: v ? v.adres : '', yer: 'https://…', inputmode: 'url', autocomplete: 'off' });
    var ders = ui.secim({ secenekler: dersler, bosAd: 'Ders belirtmeden', secili: v ? (v.ders || '') : (suz.ders || '') });
    var toplam = ui.girdi({ tur: 'number', inputmode: 'numeric', min: 1, max: 6000, deger: v && v.toplamDk ? v.toplamDk : '', yer: 'ör. 45' });
    var dlId = ui.kimlik('vl');
    var liste = ui.girdi({ en: 60, deger: v ? (v.liste || '') : '', yer: 'ör. Geometri kampı', list: dlId });
    var dl = el('datalist', { id: dlId }, listeler.map(function (x) { return el('option', { value: x }); }));
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    function kaydet() {
      var b = baslik.value.trim(), c = adresCoz(adres.value), td = toplam.value.trim() ? Math.round(+toplam.value) : null;
      if (!b) { hata.textContent = 'Videoya kısa bir başlık yaz.'; baslik.focus(); return false; }
      if (!c) { hata.textContent = 'Bağlantı https ile başlayan geçerli bir adres olmalı (ör. https://www.youtube.com/watch?v=…).'; adres.focus(); return false; }
      if (td != null && (!isFinite(td) || td < 1 || td > 6000)) { hata.textContent = 'Toplam süre 1 ile 6000 dakika arasında olmalı; bilmiyorsan boş bırak.'; toplam.focus(); return false; }
      var is;
      if (v) is = guncelle(v.id, function (x) { x.baslik = b; x.adres = c.adres; x.ders = ders.value || null; x.toplamDk = td; x.liste = liste.value.trim() || null; if (td && x.kalinanDk > td) x.kalinanDk = td; });
      else is = V.degistir('videolar', function (D) { D.push({ id: V.kimlik(), baslik: b, adres: c.adres, ders: ders.value || null, toplamDk: td, kalinanDk: 0, izlendi: false, liste: liste.value.trim() || null, eklendi: T.bugun() }); }, []);
      return is.then(function () { ui.bildir(v ? 'Video düzeltildi.' : 'Video eklendi.'); CM.ekran.yenile(); });
    }
    function sil() {
      var sira = L.indexOf(v), eski = v;
      return V.degistir('videolar', function (D) { var i = D.map(function (x) { return x.id; }).indexOf(eski.id); if (i >= 0) D.splice(i, 1); }, []).then(function () {
        CM.ekran.yenile();
        ui.bildir('Video silindi.', { geriAl: function () { V.degistir('videolar', function (D) { D.splice(Math.min(Math.max(sira, 0), D.length), 0, eski); }, []).then(function () { CM.ekran.yenile(); }); } });
      });
    }
    ui.pencere({
      baslik: v ? 'Videoyu düzelt' : 'Video ekle',
      icerik: el('div', { class: 'yigin' },
        ui.alan('Başlık', baslik),
        ui.alan('Bağlantı', adres, { ipucu: 'YouTube ya da https ile başlayan herhangi bir adres. Adres yalnız bu cihazda durur.' }),
        el('div', { class: 'form-izgara' }, ui.alan('Ders', ders), ui.alan('Toplam süre (dakika)', toplam, { ipucu: 'İsteğe bağlı; yazarsan ilerleme çubuğu çıkar.' })),
        ui.alan('Liste adı', el('div', liste, dl), { ipucu: 'İsteğe bağlı; aynı adı yazdığın videolar bir oynatma listesi gibi gruplanır.' }),
        hata),
      eylemler: (v ? [{ ad: 'Sil', tur: 'sade', tikla: sil }] : []).concat([{ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: kaydet }])
    });
  }

  /* ---------- "Şimdi durdum" / oynatıcı kapanınca ---------- */
  function durduPencere(v, oynaticidan) {
    var enCok = v.toplamDk || 6000, eskiDk = v.kalinanDk || 0;
    var dk = ui.sayiAlani({ deger: eskiDk, min: 0, max: enCok, adim: 1, etiket: 'Kaldığın dakika', birim: 'dakika' });
    var bitti = el('input', { type: 'checkbox', class: 'vd-kutu', checked: !!v.izlendi });
    var sure = el('input', { type: 'checkbox', class: 'vd-kutu' });
    var sureMetin = el('span', 'İzlediğim süreyi bugünkü çalışmama ekle');
    var hizli = v.toplamDk ? el('div', { class: 'cipler', role: 'group', 'aria-label': 'Hızlı seçim' },
      el('button', { type: 'button', class: 'cip', onclick: function () { dk.koy(v.toplamDk); bitti.checked = true; } }, 'Sonuna kadar izledim')) : null;
    function kaydet() {
      var yeni = dk.al(), fark = Math.max(0, yeni - eskiDk), tamam = bitti.checked || (v.toplamDk > 0 && yeni >= v.toplamDk);
      return guncelle(v.id, function (x) { x.kalinanDk = yeni; x.izlendi = tamam; }).then(function () {
        ui.bildir(tamam ? 'Video izlendi olarak işaretlendi.' : yeni + '. dakikada kaldığın yazıldı.');
        CM.ekran.yenile();
        if (sure.checked && fark > 0 && CM.bugun && CM.bugun.sureEkle) {
          setTimeout(function () { CM.bugun.sureEkle({ ders: v.ders || '', dk: Math.min(600, fark), bitince: function () { CM.ekran.yenile(); } }); }, 60);
        } else if (sure.checked && fark <= 0) ui.bildir('Kaldığın dakika ilerlemediği için eklenecek süre çıkmadı.');
      });
    }
    ui.pencere({
      baslik: oynaticidan ? 'Kaç dakikada kaldın?' : 'Şimdi durdum',
      icerik: el('div', { class: 'yigin' },
        el('p', { class: 'ikincil' }, v.baslik + (v.toplamDk ? ' · toplam ' + T.dkYaz(v.toplamDk) : '')),
        ui.alan('Kaldığın dakika', dk, { ipucu: 'Bir dahaki sefere video bu dakikadan açılır.' }),
        hizli,
        el('label', { class: 'vd-onay' }, bitti, el('span', 'Bu videoyu bitirdim')),
        CM.bugun && CM.bugun.sureEkle ? el('label', { class: 'vd-onay' }, sure, sureMetin) : null,
        CM.bugun && CM.bugun.sureEkle ? el('p', { class: 'ikincil' }, 'İşaretlersen kaydettikten sonra süre penceresi açılır; dakikayı orada düzeltebilirsin (hızlı izlediysen ya da ara verdiysen).') : null),
      eylemler: [{ ad: oynaticidan ? 'Değiştirme' : 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: kaydet }]
    });
  }

  /* ---------- gömülü oynatıcı ---------- */
  function oynat(v) {
    var adres = gomAdresi(v); if (!adres) return;
    var cerceve = el('iframe', {
      class: 'vd-cerceve', src: adres, title: v.baslik + ' (YouTube oynatıcısı)', allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
      referrerpolicy: 'strict-origin-when-cross-origin', loading: 'eager'
    });
    var p = ui.pencere({
      baslik: v.baslik, genis: true,
      icerik: el('div', { class: 'yigin' },
        el('div', { class: 'vd-oynatici' }, cerceve),
        el('p', { class: 'ikincil' }, 'Video YouTube’dan oynatılıyor. Kapatınca kaç dakikada kaldığını soracağım.')),
      eylemler: [{ ad: 'Kapat', tur: 'ana' }]
    });
    p.bitti.then(function () {
      cerceve.src = 'about:blank';
      var guncel = V.al('videolar', []).filter(function (x) { return x.id === v.id; })[0];
      if (guncel) setTimeout(function () { durduPencere(guncel, true); }, 60);
    });
  }
  function buradaOynat(v) {
    var ayar = V.al('ayarlar', {}) || {};
    if (ayar.videoGomOnay || v.gomOnay) { oynat(v); return; }
    var sorma = el('input', { type: 'checkbox', class: 'vd-kutu' });
    ui.pencere({
      baslik: 'Video burada oynatılsın mı?',
      icerik: el('div', { class: 'yigin' },
        ui.bilgi('Bu video YouTube’dan yüklenir; YouTube bu sırada cihazınla bağlantı kurar.', 'uyari'),
        el('p', 'Çalışma Masası kendiliğinden hiçbir dış adrese bağlanmaz. Onaylarsan yalnız bu oynatıcı YouTube’a bağlanır; istemezsen videoyu yeni sekmede de açabilirsin.'),
        el('label', { class: 'vd-onay' }, sorma, el('span', 'Öbür videolarda bir daha sorma'))),
      eylemler: [{ ad: 'Vazgeç' }, { ad: 'Burada oynat', tur: 'ana', tikla: function () {
        var is = sorma.checked ? V.degistir('ayarlar', function (a) { a.videoGomOnay = true; }, {}) : guncelle(v.id, function (x) { x.gomOnay = true; });
        return is.then(function () { setTimeout(function () { oynat(v); }, 60); });
      } }]
    });
  }

  /* ---------- video kartı ---------- */
  function videoKart(v) {
    var c = adresCoz(v.adres), yt = c && c.yt, o = oran(v), devam = devamAdresi(v);
    var meta = [dersAd(v.ders), v.toplamDk ? (v.izlendi ? T.dkYaz(v.toplamDk) : (v.kalinanDk || 0) + ' / ' + v.toplamDk + ' dk') : (v.kalinanDk ? v.kalinanDk + '. dakikada kaldın' : null)].filter(Boolean).join(' · ');
    var cubuk = v.toplamDk || v.izlendi ? ui.cubuk(o, { etiket: v.baslik + ' ilerlemesi' }) : null;
    var dkAlan = ui.sayiAlani({
      deger: v.kalinanDk || 0, min: 0, max: v.toplamDk || 6000, adim: 5, etiket: 'Kaldığın dakika', birim: 'dk',
      degisti: function (yeni) {
        guncelle(v.id, function (x) { x.kalinanDk = yeni; if (x.toplamDk && yeni >= x.toplamDk) x.izlendi = true; }).then(function () {
          var g = V.al('videolar', []).filter(function (x) { return x.id === v.id; })[0];
          if (g && g.izlendi !== v.izlendi) { CM.ekran.yenile(); return; }
          v.kalinanDk = yeni;
          if (cubuk) { cubuk.firstChild.style.transform = 'scaleX(' + oran(v) + ')'; cubuk.setAttribute('aria-valuenow', Math.round(oran(v) * 100)); }
          var a = kart.querySelector('.vd-devam'); if (a) a.href = devamAdresi(v) || v.adres;
          var m = kart.querySelector('.vd-meta'); if (m && v.toplamDk) m.textContent = [dersAd(v.ders), yeni + ' / ' + v.toplamDk + ' dk'].filter(Boolean).join(' · ');
        });
      }
    });
    var izle = el('button', {
      type: 'button', class: 'vd-izlendi', role: 'checkbox', 'aria-checked': v.izlendi ? 'true' : 'false', 'aria-label': v.baslik + ': izlendi',
      onclick: function () {
        var yeni = !v.izlendi;
        guncelle(v.id, function (x) { x.izlendi = yeni; }).then(function () { ui.bildir(yeni ? 'İzlendi olarak işaretlendi.' : 'İzlendi işareti kaldırıldı.'); CM.ekran.yenile(); });
      }
    }, v.izlendi ? ui.simge('tik', { boyut: 20 }) : null);
    var kart = el('article', { class: 'vd-kart' + (v.izlendi ? ' vd-bitti' : '') },
      el('div', { class: 'vd-ust' }, izle,
        el('div', { class: 'vd-govde' }, el('h3', { class: 'vd-baslik' }, v.baslik), meta ? el('span', { class: 'ikincil vd-meta rakam' }, meta) : null),
        ui.dugme('', { tur: 'sade', sinif: 'simgeli', simge: 'kalem', etiket: v.baslik + ': düzelt ya da sil', tikla: function () { videoPencere(v); } })),
      cubuk,
      v.izlendi ? null : el('div', { class: 'vd-kalinan' }, el('span', { class: 'ikincil' }, 'Kaldığım dakika'), dkAlan, ui.dugme('Şimdi durdum', { sinif: 'kucuk', simge: 'duraklat', tikla: function () { durduPencere(v, false); } })),
      el('div', { class: 'dugmeler' },
        el('a', { class: 'dugme ' + (v.izlendi ? 'ikinci' : 'ana') + ' kucuk vd-devam', href: devam || v.adres, target: '_blank', rel: 'noopener noreferrer' },
          ui.simge('baglanti', { boyut: 18 }), v.izlendi ? 'Yeniden aç' : (v.kalinanDk ? 'Kaldığım yerden aç' : 'Videoyu aç'), el('span', { class: 'gizli' }, ' (dış bağlantı, yeni sekmede açılır)')),
        yt && gomIzinli() ? ui.dugme('Burada oynat', { sinif: 'kucuk', simge: 'oynat', tikla: function () { buradaOynat(v); } }) : null),
      !yt && !v.izlendi && v.kalinanDk ? el('p', { class: 'ikincil' }, 'Bu site için kaldığın dakika adrese eklenemiyor; videoyu açınca ' + v.kalinanDk + '. dakikaya kendin gel.') : null);
    return kart;
  }

  function ciz(kap) {
    var L = V.al('videolar', []) || [];
    if (!L.length) {
      kap.appendChild(ui.kart(null, ui.bos({ simge: 'video', baslik: 'Henüz video eklemedin', metin: 'İzlediğin ders videolarını ekle; hangisinde, kaçıncı dakikada kaldığını burada tut.', eylem: { ad: 'İlk videonu ekle', tikla: function () { videoPencere(null); } } })));
      kap.appendChild(el('p', { class: 'ikincil' }, 'Video adreslerin yalnız bu cihazda durur; veli ve öğretmen paylaşımına girmez. Videolar, sen açana kadar hiçbir dış adrese bağlanmaz.'));
      return;
    }
    /* özet + süzgeç */
    var dersKodlari = []; L.forEach(function (v) { var k = v.ders || '_'; if (dersKodlari.indexOf(k) < 0) dersKodlari.push(k); });
    if (suz.ders && dersKodlari.indexOf(suz.ders) < 0) suz.ders = '';
    var bitenSay = L.filter(function (v) { return v.izlendi; }).length;
    var ust = el('section', { class: 'kart' },
      el('div', { class: 'kart-ust' },
        el('div', { class: 'yigin sik' }, el('h2', { class: 'kart-baslik' }, 'Videoların'), el('span', { class: 'ikincil rakam' }, L.length + ' video · ' + bitenSay + ' izlendi')),
        ui.dugme('Video ekle', { tur: 'ana', simge: 'arti', tikla: function () { videoPencere(null); } })),
      dersKodlari.length > 1 ? ui.alan('Ders', ui.cipSecim({ etiket: 'Ders süzgeci', secili: suz.ders, secenekler: [{ deger: '', ad: 'Hepsi' }].concat(dersKodlari.map(function (k) { return { deger: k, ad: k === '_' ? 'Ders belirtilmemiş' : dersAd(k) }; })), degisti: function (v) { suz.ders = v || ''; CM.ekran.yenile(); } })) : null,
      bitenSay ? el('div', { class: 'ayar-satir' }, el('div', 'İzlediklerimi gizle'), ui.anahtar({ acik: suz.gizleIzlenen, etiket: 'İzlediklerimi gizle', degisti: function (a) { suz.gizleIzlenen = a; CM.ekran.yenile(); } })) : null);
    kap.appendChild(ust);

    var G = L.filter(function (v) { return (!suz.ders || (v.ders || '_') === suz.ders); });
    /* liste adına göre grupla (adı olmayanlar sonda) */
    var gruplar = {}, sira = [];
    G.forEach(function (v) { var k = v.liste || ''; if (!gruplar[k]) { gruplar[k] = []; sira.push(k); } gruplar[k].push(v); });
    sira.sort(function (a, b) { return a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'tr'); });
    var gosterilen = 0;
    sira.forEach(function (k) {
      var hepsi = gruplar[k], biten = hepsi.filter(function (v) { return v.izlendi; }).length;
      var gor = hepsi.filter(function (v) { return !suz.gizleIzlenen || !v.izlendi; });
      var top = 0, izl = 0, bilinen = hepsi.every(function (v) { return v.toplamDk > 0; });
      hepsi.forEach(function (v) { top += v.toplamDk || 0; izl += v.izlendi ? (v.toplamDk || 0) : Math.min(v.kalinanDk || 0, v.toplamDk || 0); });
      var baslik = k || (sira.length > 1 ? 'Listesiz videolar' : 'Videolar');
      var ozet = biten + ' / ' + hepsi.length + ' video izlendi' + (bilinen && top ? ' · ' + T.dkYaz(izl) + ' / ' + T.dkYaz(top) : '');
      gosterilen += gor.length;
      kap.appendChild(el('section', { class: 'kart vd-grup' },
        el('div', { class: 'kart-ust' }, el('h2', { class: 'kart-baslik' }, baslik), ui.rozet(ozet, biten === hepsi.length ? 'iyi' : '')),
        k ? ui.cubuk(bilinen && top ? izl / top : biten / hepsi.length, { etiket: baslik + ' listesi ilerlemesi' }) : null,
        gor.length ? el('div', { class: 'vd-izgara' }, gor.map(videoKart)) : el('p', { class: 'ikincil' }, 'Bu listedeki videoların hepsi izlendi.')));
    });
    if (!gosterilen && !G.length) kap.appendChild(ui.kart(null, el('p', 'Bu derste video yok.')));
    kap.appendChild(el('p', { class: 'ikincil' }, 'Video adreslerin yalnız bu cihazda durur; veli ve öğretmen paylaşımına girmez. “Aç” düğmeleri dış bağlantıdır, yeni sekmede açılır.' + (gomIzinli() ? ' “Burada oynat” yalnız sen onaylayınca YouTube’a bağlanır.' : '')));
  }

  CM.ekran.kaydet({ kod: 'video', ad: 'Videolar', simge: 'video', sira: 60, grup: 'daha', ciz: ciz });
  CM.video = { adresCoz: adresCoz, devamAdresi: devamAdresi, gomAdresi: gomAdresi };
})();
