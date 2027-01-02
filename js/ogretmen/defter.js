/* Masadayım · öğretmen masası · "Ders defterim" (#/defter, 24.12). Her dersten sonra tek satır: ne işlendi, bir sonraki derse ne kaldı.
   Resmî sınıf defterinin yerine geçmez; öğretmenin kendi hatırlatmasıdır. Öğrenci adı, yoklama, not ve öğrenci hakkında değerlendirme alanı YOKTUR.
   Kayıt: ogr_ek['.ayar'].defter (biçim ve sınırlar: js/ogretmen/kayit.js). Her satır ayrı kayıttır; sınır dolunca eskisi silinmez.
   CM.ogrDefter(B, P) → { ekran(kap, param, b), liste(), form(o), hizli(blok, g, bitti), kaydir(k), kaydirilir(k), sonSatir(grup), haftamEk(hb), konuyaz(k) }
   B: ogretmen.js köprüsü · P: CM.ogrProgram(B) */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {}, ui = CM.ui, KY = CM.ogrKayit;
  if (!ui || !KY || CM.ogrDefter) return;
  var el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav, SAYFA = 30;
  function ikincil(m) { return el('span', { class: 'ikincil' }, m); }
  function gunYaz(g) { var f = T.gunFark(T.bugun(), g); return f === 0 ? 'Bugün' : f === 1 ? 'Dün' : T.trTarih(g, { gun: true, yil: g.slice(0, 4) !== T.bugun().slice(0, 4) }); }

  CM.ogrDefter = function (B, P) {
    var secili = null, ara = '', yalnizYarim = false, gosterilen = SAYFA;      // ekranın geçici hâli (kayıt değil)
    function liste() { return KY.temizListe('defter', B.al('defter', [])); }
    function hazirAd() { return B.ozelMi() ? 'Verilen çalışma' : 'Hazırlanacak'; }
    function durum(k) { return ui.rozet(k.bitti ? 'Bitti' : 'Yarım kaldı', k.bitti ? 'iyi' : 'sari'); }

    /* ---------- yazma ---------- */
    function ekle(k, soz) {
      var dolu = liste().length >= KY.EN.defter;
      if (dolu) { ui.bildir('Defterde yer kalmadı (' + KY.EN.defter + '\u00a0satır). Hiçbir satırınız silinmedi; yeni satır için eskilerden birkaçını silin ya da yedek alıp temizleyin.', { tur: 'uyari', sure: 0 }); return Promise.resolve(false); }
      return B.kaydet(function (a) { if (!Array.isArray(a.defter)) a.defter = []; if (a.defter.length < KY.EN.defter) a.defter.push(k); }, soz || 'Deftere yazıldı.', function (a) { cikar(a, k.id); });
    }
    function cikar(a, id) { a.defter = (Array.isArray(a.defter) ? a.defter : []).filter(function (x) { return !x || x.id !== id; }); }
    function guncelle(id, fn, soz, geri) {
      return B.kaydet(function (a) { (Array.isArray(a.defter) ? a.defter : []).forEach(function (x) { if (x && x.id === id) fn(x); }); }, soz, geri);
    }
    function sil(k) { return B.kaydet(function (a) { cikar(a, k.id); }, 'Defter satırı silindi.', function (a) { if (!Array.isArray(a.defter)) a.defter = []; if (!a.defter.some(function (x) { return x && x.id === k.id; })) a.defter.push(k); }); }
    function yeniKayit(ders, g, alan) {
      var k = { id: V.kimlik(), g: g, etiket: ders.etiket, ders: ders.ders || '', sinif: ders.sinif || null, ne: '', sonra: '', hazirla: '', bitti: 1 };
      if (ders.ogr) k.ogr = ders.ogr; if (ders.id) k.pid = ders.id;
      Object.keys(alan || {}).forEach(function (x) { k[x] = alan[x]; });
      return k;
    }
    /* Tek dokunuş: sıradaki konu işlendi (ya da yarım kaldı). Konu yoksa form açılır. */
    function hizli(blok, g, bitti) {
      var D = liste(), s = KY.siradaki(KY.gruptan(D, blok.ders).filter(function (x) { return x.g < g || (x.g === g && x.pid !== blok.ders.id); })[0]);
      if (!s) { form({ blok: blok, g: g, bitti: bitti }); return; }
      ekle(yeniKayit(blok.ders, g, { ne: KY.kirp(s.metin, KY.BOY.ne), bitti: bitti ? 1 : 0 }), bitti ? 'Deftere yazıldı: “' + kisalt(s.metin) + '” işlendi.' : 'Deftere yazıldı: “' + kisalt(s.metin) + '” yarım kaldı; sonraki derste yeniden karşınıza çıkar.');
    }
    function kisalt(m) { return m.length > 60 ? m.slice(0, 58) + '…' : m; }
    /* Yarım kalan konu, sonraki dersin başına yazılmış mı? */
    function kaydirilir(k) { return !k.bitti && !!k.ne && KY.katla(k.sonra).indexOf(KY.katla(k.ne)) !== 0; }
    function kaydir(k) {
      var once = k.sonra, yeni = KY.kirp(k.ne + (once ? '; ardından ' + once : ''), KY.BOY.sonra), t = KY.sonrakiDers(P.liste(), P.tatiller(), T.bugun(), T.saat(), k);
      guncelle(k.id, function (x) { x.sonra = yeni; }, 'Yarım kalan konu sonraki derse kaydırıldı' + (t ? ': ' + dersZamani(t) : '') + '.', function (a) { (a.defter || []).forEach(function (x) { if (x && x.id === k.id && x.sonra === yeni) x.sonra = once; }); });
    }
    function dersZamani(t) { var f = T.gunFark(t.g, T.bugun()); return (f === 0 ? 'bugün' : f === 1 ? 'yarın' : T.trTarih(t.g, { gun: true })) + ' ' + P.saatler(t.blok); }

    /* ---------- konu listesi (sınıfın sınavına göre) ---------- */
    function konuListesi(sinif, dersAd, hedef) {
      var s = sinif ? B.sinifBul(sinif) : null, D = s && S && S.konuHazir ? B.sinifDersleri(s) : [], kap, d1, k1;
      D = D.filter(function (d) { return !!S.konuAgaci(d.kod); });
      if (!D.length) return null;
      var ilk = D.filter(function (d) { return dersAd && KY.katla(d.ad) === KY.katla(dersAd); })[0];
      k1 = ui.secim({ etiket: 'Konu', bosAd: 'Konu seçin…', secenekler: [], degisti: function () { if (!k1.value) return; hedef.value = k1.options[k1.selectedIndex].text; hedef.dispatchEvent(new Event('input', { bubbles: true })); hedef.focus(); } });
      d1 = ui.secim({ etiket: 'Ders', bosAd: 'Ders seçin…', secenekler: D.map(function (d) { return [d.kod, d.ad]; }), secili: ilk ? ilk.kod : '', degisti: doldur });
      function doldur() {
        while (k1.children.length > 1) k1.removeChild(k1.lastChild);
        var a = d1.value ? S.konuAgaci(d1.value, { gizliDahil: true }) : null;
        if (a) a.uniteler.forEach(function (u) { k1.appendChild(el('optgroup', { label: u.ad }, u.konular.map(function (x) { return el('option', { value: x.id }, x.ad); }))); });
        k1.disabled = !a;
      }
      doldur();
      kap = ui.akordeon('Konu listesinden seçin', el('div', { class: 'prg-saatler' }, ui.alan('Ders', d1), ui.alan('Konu', k1)));
      kap.setAttribute('data-kendi', '');
      return kap;
    }

    /* ---------- defter satırı penceresi ----------
       o: {kayit} düzeltme · {blok, g, bitti} programdaki ders · {grup} seçili ders grubu · {} serbest */
    function form(o) {
      o = o || {};
      var k = o.kayit || null, g0 = k ? k.g : o.g || T.bugun(), D = liste(), PR = P.liste(), G, sabit = k || (o.blok ? o.blok.ders : null), secG = null, yeni = null, yeniDers = null, yeniKap = null, konuYer = el('div');
      if (!k && D.length >= KY.EN.defter) { ekle(null); return; }
      G = KY.gruplar(PR, D);
      B.siniflar().forEach(function (s) { if (!B.ozelMi() && !G.some(function (x) { return x.sinif === s.id; })) G.push({ etiket: s.ad, ders: '', sinif: s.id }); });
      var tarih = ui.girdi({ tur: 'date', deger: g0, max: T.bugun() }), uyari = el('p', { class: 'uyari-satir', role: 'alert' });
      var ne = ui.girdi({ en: KY.BOY.ne, deger: k ? k.ne : '', yer: 'ör. Köklü sayılar: sadeleştirme', autocomplete: 'off' });
      var sonra = ui.girdi({ en: KY.BOY.sonra, deger: k ? k.sonra : '', yer: 'ör. Köklü sayılar', autocomplete: 'off' });
      var hazirla = ui.girdi({ en: KY.BOY.hazirla, deger: k ? k.hazirla : '', yer: B.ozelMi() ? 'ör. Sayfa 42, ilk on soru' : 'ör. Çalışma kâğıdını çoğalt', autocomplete: 'off' });
      var dr = ui.cipSecim({ etiket: 'Durum', secili: k ? k.bitti : o.bitti === false ? 0 : 1, secenekler: [[1, 'Bitti'], [0, 'Yarım kaldı']] });
      function grup() { if (sabit) return sabit; return secG && secG.value !== '' ? G[+secG.value] : null; }
      function konuKur() {
        var x = grup(), L, s;
        ui.bosalt(konuYer);
        if (x) { L = konuListesi(x.sinif, x.ders, ne); if (L) konuYer.appendChild(L); }
        konuYer.hidden = !konuYer.firstChild;      // konu listesi olmayan derste boş aralık kalmaz
        if (!k && x && (!ne.value || ne.value === ne._oneri)) {      // sıradaki konu biliniyorsa hazır gelir; değiştirmek serbesttir
          s = KY.siradaki(KY.gruptan(D, x).filter(function (y) { return y.g < g0 || (y.g === g0 && (!x.id || y.pid !== x.id)); })[0]);
          ne.value = ne._oneri = s ? KY.kirp(s.metin, KY.BOY.ne) : '';
        }
      }
      if (!sabit) {
        secG = ui.secim({ secenekler: G.map(function (x, i) { return [i, P.baslik(x)]; }).concat([['', B.ozelMi() ? 'Başka bir öğrenci' : 'Başka bir sınıf']]), secili: '' });
        var ilk = o.grup ? G.map(function (x, i) { return KY.ayniGrup(x, o.grup) ? i : -1; }).filter(function (i) { return i >= 0; })[0] : undefined;
        if (ilk === undefined) { var bu = KY.blokla(KY.gunDersleri(PR, g0)).filter(function (b) { return !KY.yazilan(D, b, g0); })[0]; if (bu) G.forEach(function (x, i) { if (ilk === undefined && KY.ayniGrup(x, bu.ders)) ilk = i; }); }
        if (ilk === undefined && G.length) ilk = 0;
        secG.value = ilk === undefined ? '' : String(ilk);
        yeni = ui.girdi({ en: KY.BOY.etiket, yer: B.ozelMi() ? 'ör. Salı 17.00' : 'ör. 11-A', autocomplete: 'off' }); yeniDers = P.dersGirdi('');
        yeniKap = el('div', { class: 'prg-saatler' }, ui.alan(B.ozelMi() ? 'Kısa ad' : 'Sınıfın kısa adı', yeni), ui.alan('Ders (isteğe bağlı)', yeniDers.girdi), yeniDers.oneri);
        yeniKap.hidden = secG.value !== '';
        secG.addEventListener('change', function () { yeniKap.hidden = secG.value !== ''; konuKur(); });
      }
      konuKur();
      function yaz() {
        var x = grup(), g = tarih.value, a = { ne: KY.kirp(ne.value, KY.BOY.ne), sonra: KY.kirp(sonra.value, KY.BOY.sonra), hazirla: KY.kirp(hazirla.value, KY.BOY.hazirla), bitti: dr.al() ? 1 : 0 }, e;
        if (!x) { e = KY.kirp(yeni.value, KY.BOY.etiket); if (!e) { uyari.textContent = B.ozelMi() ? 'Öğrenci için kısa bir ad yazın.' : 'Sınıfın kısa adını yazın.'; yeni.focus(); return false; } x = { etiket: e, ders: KY.kirp(yeniDers.girdi.value, KY.BOY.ders), sinif: null }; }
        if (!T.gecerli(g) || g > T.bugun()) { uyari.textContent = 'Bugün ya da geçmiş bir gün seçin.'; tarih.focus(); return false; }
        if (!a.ne && !a.sonra && !a.hazirla) { uyari.textContent = 'İşlenen konuyu ya da sonraki derse kalanı yazın.'; ne.focus(); return false; }
        if (k) return guncelle(k.id, function (y) { y.g = g; Object.keys(a).forEach(function (z) { y[z] = a[z]; }); }, 'Defter satırı güncellendi.', function (n) { (n.defter || []).forEach(function (y) { if (y && y.id === k.id) { y.g = k.g; y.ne = k.ne; y.sonra = k.sonra; y.hazirla = k.hazirla; y.bitti = k.bitti; } }); }).then(son);
        return ekle(yeniKayit(x, g, a)).then(son);
      }
      function son(t) { if (!t) uyari.textContent = 'Kaydedilemedi. Yazdıklarınız burada duruyor; yeniden deneyin.'; return t; }
      ui.pencere({ baslik: k ? 'Defter satırını düzelt' : 'Deftere yaz', icerik: [
        sabit ? el('p', { class: 'dft-ders' }, el('b', P.baslik(sabit)), o.blok ? ikincil(P.saatler(o.blok)) : null) : ui.alan('Hangi ders?', secG), yeniKap,
        ui.alan('Tarih', tarih),
        ui.alan('İşlenen konu', ne), konuYer, ui.alan('Durum', dr),
        ui.alan('Sonraki derse (isteğe bağlı)', sonra), ui.alan(hazirAd() + ' (isteğe bağlı)', hazirla),
        el('p', { class: 'ikincil' }, B.NOT), uyari],
        eylemler: k ? [{ ad: 'Sil', tur: 'sade', etiket: 'Satırı sil', tikla: function () { sil(k); } }, { ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: yaz }] : [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Kaydet', tur: 'ana', tikla: yaz }] });
    }

    /* ---------- parçalar ---------- */
    /* Bir kaydın kısa gösterimi: işlenen · sonraki · hazırlanacak */
    function satirlar(k) {
      return el('dl', { class: 'dft-dl' },
        k.ne ? el('div', el('dt', 'İşlenen konu'), el('dd', k.ne)) : null,
        k.sonra ? el('div', el('dt', 'Sonraki derse'), el('dd', k.sonra)) : null,
        k.hazirla ? el('div', el('dt', hazirAd()), el('dd', k.hazirla)) : null);
    }
    function sonDersKart(D, grup) {
      var L = KY.gruptan(D, grup), k = L[0], t = KY.sonrakiDers(P.liste(), P.tatiller(), T.bugun(), T.saat(), grup), tk = B.takildi(grup);
      var kart = el('section', { class: 'kart vurgu dft-son' }, el('div', { class: 'kart-ust' }, ui.baslik('kitap', P.baslik(grup)), k ? durum(k) : null));
      if (k) { kart.appendChild(ikincil('Son ders: ' + gunYaz(k.g))); kart.appendChild(satirlar(k)); }
      else kart.appendChild(el('p', 'Bu ders için henüz satır yok.'));
      if (t) kart.appendChild(el('p', { class: 'dft-gelecek' }, ui.simge('takvim', { boyut: 20 }), el('span', 'Sıradaki ders: ' + dersZamani(t))));
      if (tk) kart.appendChild(el('p', tk));
      kart.appendChild(el('div', { class: 'dugmeler' },
        ui.dugme('Bugünkü dersi yaz', { tur: 'ana', simge: 'kalem', tikla: function () { form({ grup: grup }); } }),
        k && kaydirilir(k) ? ui.dugme('Sonraki derse kaydır', { simge: 'oksag', etiket: 'Yarım kalanı sonraki derse kaydır', tikla: function () { kaydir(k); } }) : null,
        k ? ui.dugme('Düzelt', { tur: 'sade', etiket: 'Son satırı düzelt', tikla: function () { form({ kayit: k }); } }) : null));
      return kart;
    }
    function kalanKart(D, G) {
      var kart = el('section', { class: 'kart vurgu dft-son' }, ui.baslik('kitap', 'Derslerinizin kaldığı yer'));
      kart.appendChild(el('ul', { class: 'liste' }, G.map(function (g) {
        var k = KY.gruptan(D, g)[0], s = KY.siradaki(k);
        return el('li', { class: 'dft-kalan' },
          el('button', { type: 'button', class: 'dft-kalan-ad', onclick: function () { secili = g; gosterilen = SAYFA; B.ciz(true); } }, el('b', P.baslik(g)), ui.simge('oksag', { boyut: 18 })),
          el('p', s ? (s.yarim && !k.sonra ? 'Yarım kaldı: ' : 'Sıradaki: ') + s.metin : k ? 'Son işlenen: ' + (k.ne || k.sonra) : 'Henüz satır yok.', k ? el('span', { class: 'ikincil ogr-blok' }, gunYaz(k.g)) : null),
          k && kaydirilir(k) ? el('div', { class: 'dugmeler' }, ui.dugme('Sonraki derse kaydır', { simge: 'oksag', etiket: P.baslik(g) + ': yarım kalanı sonraki derse kaydır', tikla: function () { kaydir(k); } })) : null);
      })));
      kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Bugünkü dersi yaz', { tur: 'ana', simge: 'kalem', tikla: function () { form({}); } })));
      return kart;
    }
    function uyar(k, q) { return !q || KY.katla([P.baslik(k), k.ne, k.sonra, k.hazirla, T.trTarih(k.g, { gun: true, yil: true })].join(' ')).indexOf(q) >= 0; }
    function gecmisKart(L, grup) {
      var yer = el('div', { class: 'yigin' }), sonuc = el('p', { class: 'ikincil', role: 'status' });
      var araG = ui.girdi({ tur: 'search', en: 60, deger: ara, yer: 'Konu ya da sınıf ara', 'aria-label': 'Defterde ara', autocomplete: 'off' });
      var sec = ui.anahtar({ acik: yalnizYarim, etiket: 'Yalnız yarım kalanlar', degisti: function (v) { yalnizYarim = v; gosterilen = SAYFA; doldur(); } });
      araG.addEventListener('input', function () { ara = araG.value; gosterilen = SAYFA; doldur(); });
      function doldur() {
        var q = KY.katla(ara), F = L.filter(function (k) { return (!yalnizYarim || !k.bitti) && uyar(k, q); }), sonGun = null, ul = null;
        ui.bosalt(yer);
        sonuc.textContent = q || yalnizYarim ? (F.length ? F.length + '\u00a0satır' : 'Bu aramayla satır bulunamadı.') : L.length + '\u00a0satır';
        F.slice(0, gosterilen).forEach(function (k) {
          if (k.g !== sonGun) { sonGun = k.g; yer.appendChild(el('h3', { class: 'dft-gun' }, gunYaz(k.g))); ul = el('ul', { class: 'dft-liste' }); yer.appendChild(ul); }
          ul.appendChild(el('li', { class: 'dft-satir' },
            el('div', { class: 'sira ara' }, grup ? null : el('b', P.baslik(k)), durum(k)),
            satirlar(k),
            el('div', { class: 'dugmeler' }, kaydirilir(k) && KY.gruptan(L, k)[0] === k ? ui.dugme('Sonraki derse kaydır', { tur: 'sade', tikla: function () { kaydir(k); } }) : null,
              ui.dugme('Düzelt', { tur: 'sade', etiket: gunYaz(k.g) + ', ' + P.baslik(k) + ' satırını düzelt', tikla: function () { form({ kayit: k }); } }))));
        });
        if (F.length > gosterilen) yer.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Daha eski satırlar (' + (F.length - gosterilen) + ')', { tikla: function () { gosterilen += SAYFA * 2; doldur(); } })));
      }
      doldur();
      return el('section', { class: 'kart dft-gecmis' }, el('div', { class: 'kart-ust' }, ui.baslik('saat', 'Geçmiş'), ui.dugme('Yazdır', { tur: 'sade', simge: 'belge', tikla: function () { yazdir(L.filter(function (k) { return (!yalnizYarim || !k.bitti) && uyar(k, KY.katla(ara)); }), grup); } })),
        L.length > 5 ? araG : null, L.length > 5 ? el('div', { class: 'ayar-satir' }, el('div', el('b', 'Yalnız yarım kalanlar')), sec) : null, sonuc, yer);
    }
    function yazdir(L, grup) {
      B.yazdir('Ders defterim' + (grup ? ' · ' + P.baslik(grup) : ''), el('div', { class: 'tablo-kap' }, ui.tablo({ baslik: 'Ders defteri', basliklar: ['Tarih', 'Ders', 'İşlenen konu', 'Durum', 'Sonraki derse', hazirAd()],
        satirlar: L.slice().reverse().map(function (k) { return [T.trTarih(k.g, { yil: true }), P.baslik(k), k.ne, k.bitti ? 'Bitti' : 'Yarım kaldı', k.sonra, k.hazirla]; }) }).firstChild), 'Öğretmenin kendi hatırlatmasıdır; resmî sınıf defterinin yerine geçmez.');
    }

    function ekran(kap, param, b) {
      var D = liste(), G = KY.gruplar(P.liste(), D), L, sec;
      if (param && typeof param === 'object' && param.grup) { secili = param.grup; ara = ''; yalnizYarim = false; gosterilen = SAYFA; }
      else if (!b || !b.yeniden) { ara = ''; yalnizYarim = false; gosterilen = SAYFA; }
      if (secili) secili = G.filter(function (g) { return KY.ayniGrup(g, secili); })[0] || (param && param.grup) || null;
      if (!D.length) {
        kap.appendChild(ui.bos({ simge: 'kitap', baslik: 'İlk ders kaydınızı yazın', metin: 'Dersten çıkınca tek satır yazın: ne işlendi, sıradaki ne?' + (P.liste().length ? '' : ' Ders programınızı kurarsanız bugünkü dersleriniz burada hazır gelir.'), eylem: { ad: 'İlk kaydı yaz', tikla: function () { form(secili ? { grup: secili } : {}); } } }));
        if (!P.liste().length) kap.lastChild.appendChild(ui.dugme('Programımı kur', { tur: 'sade', simge: 'takvim', tikla: function () { B.git('program'); } }));
        return;
      }
      if (G.length > 1) {
        sec = ui.secim({ etiket: B.ozelMi() ? 'Öğrenci seçin' : 'Sınıf seçin', secenekler: [['', B.ozelMi() ? 'Bütün öğrenciler' : 'Bütün sınıflar']].concat(G.map(function (g, i) { return [i, P.baslik(g)]; })), secili: secili ? G.indexOf(secili) : '',
          degisti: function (v) { secili = v === '' ? null : G[+v]; gosterilen = SAYFA; B.ciz(true); } });
        sec.classList.add('dft-sec'); kap.appendChild(sec);
      }
      L = secili ? KY.gruptan(D, secili) : KY.sirali(D);
      sec = secili || G.length === 1 ? sonDersKart(D, secili || G[0]) : kalanKart(D, G);
      if (secili || G.length < 5) sec.classList.add('dft-sabit');      // geniş ekranda geçmiş kaydırılırken yanda kalır (uzun liste kesilmesin diye yalnız kısa kart)
      kap.appendChild(el('div', { class: 'izgara iki dft-izgara' }, sec, gecmisKart(L, secili)));
    }

    /* Sınıf ekranı ve Bugün için: bir sınıfın son defter satırı */
    function sonSatir(sinif) { var D = liste().filter(function (k) { return k.sinif === sinif; }); return KY.sirali(D)[0] || null; }
    /* Haftalık bakışım: bu haftanın sayıları (kendiliğinden hesaplanır) */
    function haftamEk(hb) {
      var son = T.ekle(hb, 6), A = liste(), D = A.filter(function (k) { return k.g >= hb && k.g <= son; }), Y = D.filter(function (k) { return !k.bitti && (KY.gruptan(A, k)[0] || k).id === k.id; });      // sonraki derste biten konu listede kalmaz
      return !D.length ? [] : [{ ad: 'Ders defterim', deger: String(D.length), alt: 'yazılan ders' },
        !Y.length ? null : { ad: 'Yarım kalan konular', simge: 'kitap', git: ['defter'], satirlar: Y.map(function (k) { return P.baslik(k) + ': ' + (k.ne || k.sonra || k.hazirla); }) }].filter(Boolean);
    }
    return { ekran: ekran, liste: liste, form: form, hizli: hizli, kaydir: kaydir, kaydirilir: kaydirilir, sonSatir: sonSatir, haftamEk: haftamEk, durum: durum, dersZamani: dersZamani, gunYaz: gunYaz, sifirla: function () { secili = null; ara = ''; yalnizYarim = false; gosterilen = SAYFA; } };
  };
})();
