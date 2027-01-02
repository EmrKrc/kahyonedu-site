/* Kahyon Çalışma Masası · Notlar ekranı — sade not defteri.
   notlar = [{id, tarih:'ISO' (yazıldığı gün), guncel:'ISO' (son düzeltme), baslik, metin, ders, sabit:bool}]
   Notlar yalnız bu cihazda durur; veli ve öğretmen paylaşımına girmez (paylaşım şemasında yeri yoktur). */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, V = CM.veri, S = CM.sinav, T = ui.tarih;
  var suz = { ara: '', ders: '' };

  var SABLON = [
    { kod: 'bos', ad: 'Boş', baslik: '', metin: '' },
    { kod: 'formul', ad: 'Formül', baslik: 'Formül: ', metin: 'Formül:\n\nNe zaman kullanılır:\n\nKüçük bir uygulama:\n' },
    { kod: 'karisan', ad: 'Karıştırdığım şey', baslik: 'Karıştırdığım: ', metin: 'Neyi neyle karıştırıyorum:\n\nDoğrusu:\n\nAklımda tutmak için:\n' },
    { kod: 'soru', ad: 'Hocaya soracağım', baslik: 'Sorulacak: ', metin: 'Soru:\n\nNerede takıldım:\n' }
  ];

  function tr(s) { return String(s == null ? '' : s).toLocaleLowerCase('tr'); }
  function dersAd(kod) { return kod ? (S.dersAd(kod) || 'Ders') : null; }
  function baslikYaz(n) {
    if (n.baslik && n.baslik.trim()) return n.baslik.trim();
    var ilk = String(n.metin || '').trim().split('\n')[0];
    return ilk ? (ilk.length > 60 ? ilk.slice(0, 57).trim() + '…' : ilk) : 'Başlıksız not';
  }
  function duzMetin(n) {
    return baslikYaz(n) + '\n' + T.trTarih(n.tarih, { yil: true }) + (n.ders ? ' · ' + dersAd(n.ders) : '') + '\n\n' + String(n.metin || '').trim() + '\n';
  }
  function dosyaAdi(s) { return String(s).toLocaleLowerCase('tr').replace(/[^a-z0-9çğıöşü]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'not'; }
  function indir(n) { ui.dosyaIndir('not-' + dosyaAdi(baslikYaz(n)) + '.txt', duzMetin(n).replace(/\n/g, '\r\n'), 'text/plain'); ui.bildir('Not metin dosyası olarak indi.'); }
  function hepsiniIndir(L) {
    var metin = 'Masadayım · notlarım (' + T.trTarih(T.bugun(), { yil: true }) + ')\n\n' + L.map(duzMetin).join('\n────────────────────\n\n');
    ui.dosyaIndir('notlarim-' + T.bugun() + '.txt', metin.replace(/\n/g, '\r\n'), 'text/plain');
    ui.bildir(L.length + '\u00a0not tek metin dosyası olarak indi.');
  }
  function guncelle(n, fn) { return V.degistir('notlar', function (L) { V.yoksaKoy(L, n); L.forEach(function (x) { if (x.id === n.id) fn(x); }); }, []); }
  function sil(n) {
    var L = V.al('notlar', []), sira = L.map(function (x) { return x.id; }).indexOf(n.id);
    return V.degistir('notlar', function (D) { var i = D.map(function (x) { return x.id; }).indexOf(n.id); if (i >= 0) D.splice(i, 1); }, []).then(function () {
      CM.ekran.yenile();
      ui.bildir('Not silindi.', { geriAl: function () { V.degistir('notlar', function (D) { D.splice(Math.min(Math.max(sira, 0), D.length), 0, n); }, []).then(function () { CM.ekran.yenile(); }); } });
    });
  }

  /* ---------- yaz / düzelt ---------- */
  function notPencere(n) {
    var dersler = S.dersler().map(function (d) { return { deger: d.kod, ad: d.ad }; });
    if (n && n.ders && !dersler.some(function (d) { return d.deger === n.ders; })) dersler.push({ deger: n.ders, ad: dersAd(n.ders) });
    var baslik = ui.girdi({ en: 100, deger: n ? (n.baslik || '') : '', yer: 'İsteğe bağlı' });
    var metin = ui.metinAlani({ deger: n ? n.metin : '', satir: 9, en: 20000, yer: 'Aklında kalsın istediğini yaz…' });
    var ilk = n ? { baslik: n.baslik || '', metin: n.metin || '', ders: n.ders || null } : null;
    metin.classList.add('nt-metin-alani');
    var ders = ui.secim({ secenekler: dersler, bosAd: 'Ders belirtmeden', secili: n ? (n.ders || '') : (suz.ders || '') });
    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    var sablon = n ? null : ui.alan('Hızlı başlangıç', (ui.cipDuzen || Object)(el('div', { class: 'cipler', role: 'group', 'aria-label': 'Not şablonları' }, SABLON.map(function (s) {
      return el('button', { type: 'button', class: 'cip', onclick: function () {
        if (metin.value.trim() && metin.value !== s.metin && !SABLON.some(function (x) { return x.metin === metin.value; })) { hata.textContent = 'Yazdığın metin silinmesin diye şablon uygulanmadı; önce metni boşalt.'; return; }
        hata.textContent = ''; baslik.value = s.baslik; metin.value = s.metin;
        (s.baslik ? baslik : metin).focus();
        if (s.baslik) { try { baslik.setSelectionRange(s.baslik.length, s.baslik.length); } catch (e) { /* yok say */ } }
      } }, s.ad);
    }))));
    function kaydet() {
      var b = baslik.value.trim(), m = metin.value.replace(/\s+$/, '');
      if (!b && !m.trim()) { hata.textContent = 'Not boş; bir şeyler yaz ya da vazgeç.'; metin.focus(); return false; }
      var is;
      if (n) is = guncelle(n, function (x) {      // pencere açıkken öbür sekmede de düzeltilmiş olabilir: orada yazılan ezilmez
        x.baslik = V.alanBirlestir('baslik', ilk.baslik, b, x.baslik || ''); x.metin = V.alanBirlestir('not', ilk.metin, m, x.metin || '');
        x.ders = V.alanBirlestir('ders', ilk.ders, ders.value || null, x.ders || null); x.guncel = T.bugun();
      });
      else is = V.degistir('notlar', function (L) { L.push({ id: V.kimlik(), tarih: T.bugun(), guncel: T.bugun(), baslik: b, metin: m, ders: ders.value || null, sabit: false }); }, []);
      return is.then(function () { ui.bildir(n ? 'Not düzeltildi.' : 'Not kaydedildi.'); CM.ekran.yenile(); });
    }
    var p = ui.pencere({
      baslik: n ? 'Notu düzelt' : 'Yeni not', genis: true,
      icerik: el('div', { class: 'yigin' }, sablon, ui.alan('Başlık', baslik), ui.alan('Not', metin), ui.alan('Ders etiketi', ders), hata),
      eylemler: [{ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: kaydet }]
    });
    if (!n) { try { metin.focus(); } catch (e) { /* yok say */ } }
    return p;
  }

  /* ---------- oku ---------- */
  function okuPencere(n) {
    var p = ui.pencere({
      baslik: baslikYaz(n), genis: true,
      icerik: el('div', { class: 'yigin' },
        el('p', { class: 'ikincil' }, T.trTarih(n.tarih, { yil: true, gun: true }) + (n.guncel && n.guncel !== n.tarih ? ' · düzeltme ' + T.trTarih(n.guncel) : '') + (n.ders ? ' · ' + dersAd(n.ders) : '') + (n.sabit ? ' · sabitlendi' : '')),
        String(n.metin || '').trim() ? el('div', { class: 'nt-oku' }, n.metin) : el('p', { class: 'ikincil' }, 'Bu notun metni yok.'),
        el('div', { class: 'dugmeler' },
          ui.dugme(n.sabit ? 'Sabitlemeyi kaldır' : 'Üste sabitle', { sinif: 'kucuk', simge: 'bayrak', tikla: function () {
            var idi = !!n.sabit;      // n kaydın kendisidir: yazıldıktan sonra okunursa ileti tersine döner
            guncelle(n, function (x) { x.sabit = !idi; }).then(function () { p.kapat(); ui.bildir(idi ? 'Sabitleme kaldırıldı.' : 'Not üste sabitlendi.'); CM.ekran.yenile(); });
          } }),
          ui.dugme('Metin dosyası olarak indir', { sinif: 'kucuk', simge: 'indir', tikla: function () { indir(n); } }),
          ui.dugme('Sil', { tur: 'sade', sinif: 'kucuk', simge: 'cop', tikla: function () { p.kapat(); sil(n); } }))),
      eylemler: [{ ad: 'Kapat' }, { ad: 'Düzelt', tur: 'ana', tikla: function () { setTimeout(function () { notPencere(n); }, 60); } }]
    });
  }

  function notKart(n) {
    var ozet = String(n.metin || '').trim();
    return el('button', { type: 'button', class: 'nt-kart' + (n.sabit ? ' nt-sabit' : ''), onclick: function () { okuPencere(n); } },
      el('span', { class: 'nt-ust' },
        el('span', { class: 'nt-baslik' }, baslikYaz(n)),
        n.sabit ? el('span', { class: 'nt-igne' }, ui.simge('bayrak', { boyut: 18 }), el('span', { class: 'gizli' }, 'Sabitlendi')) : null),
      ozet && (n.baslik || ozet.indexOf('\n') >= 0 || ozet.length > 60) ? el('span', { class: 'nt-ozet' }, ozet.length > 320 ? ozet.slice(0, 320) + '…' : ozet) : null,
      el('span', { class: 'nt-alt ikincil' }, T.trTarih(n.tarih, { yil: n.tarih.slice(0, 4) !== T.bugun().slice(0, 4) }), n.ders ? el('span', { class: 'rozet' }, dersAd(n.ders)) : null));
  }

  function ciz(kap) {
    var L = (V.al('notlar', []) || []).filter(function (n) { return n && n.id; });
    var gizlilik = el('p', { class: 'gz-not' }, ui.simge('kilit', { boyut: 18 }), el('span', 'Buraya yazdığın çalışma notların özete girmez.'));
    if (!L.length) {
      kap.appendChild(ui.kart(null, ui.bos({ simge: 'not', baslik: 'İlk notunla başla', metin: 'Formülü, karıştırdığın şeyi, soracağını yaz; aradığında bul.', eylem: { ad: 'İlk notunu yaz', tikla: function () { notPencere(null); } } })));
      kap.appendChild(gizlilik);
      return;
    }
    var dersKodlari = []; L.forEach(function (n) { if (n.ders && dersKodlari.indexOf(n.ders) < 0) dersKodlari.push(n.ders); });
    if (suz.ders && dersKodlari.indexOf(suz.ders) < 0) suz.ders = '';
    var ara = ui.girdi({ tur: 'search', deger: suz.ara, yer: 'Notlarda ara', en: 60, 'aria-label': 'Notlarda ara' });
    var sayac = el('p', { class: 'ikincil', role: 'status', 'aria-live': 'polite' }), listeKap = el('div');
    var zaman = null;
    ara.addEventListener('input', function () { clearTimeout(zaman); zaman = setTimeout(function () { suz.ara = ara.value; listeCiz(); }, 150); });
    kap.appendChild(el('section', { class: 'kart' },
      el('div', { class: 'nt-arac' }, el('label', { class: 'nt-ara' }, el('span', { class: 'gizli' }, 'Notlarda ara'), ara), ui.dugme('Yeni not', { tur: 'ana', simge: 'arti', tikla: function () { notPencere(null); } })),
      dersKodlari.length ? ui.alan('Ders', ui.cipSecim({ etiket: 'Ders süzgeci', secili: suz.ders, secenekler: [{ deger: '', ad: 'Hepsi' }].concat(dersKodlari.map(function (k) { return { deger: k, ad: dersAd(k) }; })), degisti: function (v) { suz.ders = v || ''; listeCiz(); } })) : null,
      sayac));
    kap.appendChild(listeKap);

    var sira = {}; L.forEach(function (n, i) { sira[n.id] = i; });
    var ILK = 60, goster = ILK;   // çok notta ilk çizim hızlı kalsın: 60'ar kart
    function listeCiz(daha) {
      if (!daha) goster = ILK;
      var q = tr(suz.ara).trim();
      var G = L.filter(function (n) {
        if (suz.ders && n.ders !== suz.ders) return false;
        return !q || tr((n.baslik || '') + '\n' + (n.metin || '')).indexOf(q) >= 0;
      }).sort(function (a, b) {
        if (!!a.sabit !== !!b.sabit) return a.sabit ? -1 : 1;
        var x = a.guncel || a.tarih, y = b.guncel || b.tarih;
        return x === y ? sira[b.id] - sira[a.id] : (x > y ? -1 : 1);
      });
      ui.bosalt(listeKap);
      sayac.textContent = G.length === L.length ? L.length + '\u00a0not' : G.length + '\u00a0not bulundu (' + L.length + ' nottan)';
      if (!G.length) { listeKap.appendChild(ui.kart(null, ui.davet({ simge: 'not', metin: 'Bu aramayla not çıkmadı.', eylem: { ad: 'Aramayı temizle', tikla: function () { suz.ara = ''; suz.ders = ''; CM.ekran.yenile(); } } }))); return; }
      listeKap.appendChild(el('div', { class: 'nt-izgara' }, G.slice(0, goster).map(notKart)));
      if (G.length > goster) {
        listeKap.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Daha fazla göster (' + (G.length - goster) + ')', { tur: 'ikinci', tikla: function () {
          var y = window.scrollY; goster += ILK; listeCiz(true); window.scrollTo(0, y);
        } })));
      }
    }
    listeCiz();
    kap.appendChild(el('div', { class: 'sira ara' }, gizlilik, ui.dugme('Hepsini indir', { sinif: 'kucuk', simge: 'indir', etiket: 'Bütün notları metin dosyası olarak indir', tikla: function () { hepsiniIndir(L); } })));
  }

  CM.ekran.kaydet({ kod: 'notlar', ad: 'Notlar', simge: 'not', sira: 100, grup: 'daha', ciz: ciz });
})();
