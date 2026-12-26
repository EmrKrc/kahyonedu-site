/* Kahyon Çalışma Masası · kılavuz motoru (tek içerik kaynağı: veri/kilavuz.json).
   Öğrenci masası, veli sayfası ve öğretmen sayfası aynı motoru kullanır; her sayfa kendi "git" işlevini verir (CM.kilavuz.kur).
   Akış: "Ne yapmak istiyorsun?" → iş seç → 3–4 kısa adım → "Göster": doğru ekranı açar, düğmeye kaydırır, 3 saniye çerçeve çizer.
   Düğme bulunamazsa sessiz kalmaz: ekranı açar, düğmenin adını yazar. Hiçbir ekranı ya da kaydı değiştirmez; hiçbir kayıt tutmaz. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el;
  var host = null, veri = null, vaat = null, serit = null, durum = null, isaretli = null, isaretZaman = null;
  var SURE = 3000;

  /* ---------- Türkçe katlama ve arama ---------- */
  var HARF = { 'ı': 'i', 'ş': 's', 'ğ': 'g', 'ü': 'u', 'ö': 'o', 'ç': 'c', 'â': 'a', 'î': 'i', 'û': 'u' };
  function katla(s) {
    return String(s == null ? '' : s).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().replace(/[ışğüöçâîû]/g, function (c) { return HARF[c]; }).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function kokler(t) { var L = [t], k = t; while (k.length > 4) { k = k.slice(0, -1); L.push(k); } return L; }
  function puan(is, sorgu) {
    var T = katla(sorgu).split(' ').filter(Boolean), top = 0, i, j;
    if (!T.length) return 0;
    var bas = katla(is.baslik), es = katla((is.esAnlam || []).join(' ')), ad = katla((is.adimlar || []).map(function (a) { return a.metin; }).join(' '));
    for (i = 0; i < T.length; i++) {
      var K = kokler(T[i]), s = 0;
      for (j = 0; j < K.length && !s; j++) {
        if (bas.indexOf(K[j]) >= 0) s = 4; else if (es.indexOf(K[j]) >= 0) s = 3; else if (ad.indexOf(K[j]) >= 0) s = 1;
      }
      if (!s) return 0;   // her sözcük bir yerde geçmeli
      top += s;
    }
    return top;
  }

  /* ---------- veri ---------- */
  function yukle() {
    if (veri) return Promise.resolve(veri);
    if (vaat) return vaat;
    var kok = (host && host.kok != null ? host.kok : CM.KOK) || '';
    vaat = fetch(kok + 'veri/kilavuz.json', { credentials: 'same-origin' }).then(function (y) {
      if (!y.ok) throw new Error('kilavuz.json okunamadı');
      return y.json();
    }).then(function (v) {
      if (!v || !Array.isArray(v.isler)) throw new Error('kilavuz.json biçimi beklenen gibi değil');
      veri = v; return v;
    }, function (e) { vaat = null; throw e; });
    return vaat;
  }
  /* "sinav": yalnız o sınavın öğrencisine görünen iş (ör. kamu ilanları yalnız KPSS) */
  function isler(kime) {
    var p = kime === 'ogrenci' && CM.veri && CM.veri.al ? (CM.veri.al('profil', {}) || {}).program : null;
    return (veri ? veri.isler : []).filter(function (x) { return (!x.kime || x.kime.indexOf(kime) >= 0) && (!x.sinav || !p || p.indexOf(x.sinav) === 0); });
  }
  function isBul(kod) { var L = veri ? veri.isler : [], i; for (i = 0; i < L.length; i++) if (L[i].kod === kod) return L[i]; return null; }
  function ekranIsleri(ekran) {
    return isler(host ? host.kime : 'ogrenci').filter(function (is) { return (is.adimlar || []).some(function (a) { return a.ekran === ekran; }); });
  }

  /* ---------- hedef bulma ---------- */
  var ADAY = 'button,a,summary,[role="tab"],[role="switch"],input,select,textarea,label,h2,h3,[data-kilavuz]';
  function gorunur(n) {
    if (!n || !n.getClientRects) return false;
    var s = window.getComputedStyle(n), kapali = n.closest('.ack:not([open])');
    if (!(kapali && !n.closest('[hidden]')) && !n.getClientRects().length) return false;   // kapalı kartın içindeki hedef bulunur sayılır; "Göster" kartı açar
    return s.visibility !== 'hidden' && s.display !== 'none';
  }
  function adiOf(n) { return n.getAttribute('data-kilavuz-ad') || n.getAttribute('aria-label') || n.getAttribute('title') || n.placeholder || n.textContent || ''; }
  /* hedef: "Düğme adı" ya da "ad1|ad2" (bu sayfada hangisi varsa) ya da data-kilavuz="anahtar" işareti. En iyi eşleşme: tam ad › ad ile başlayan › ad içeren. */
  function bul(hedef) {
    if (!hedef) return null;
    if (hedef === '@baslik') {   // "şu ekranı aç" adımı: ekranın kendi başlığı çerçevelenir
      var b = document.getElementById('ekranBaslik') || document.getElementById('vlBaslik') || document.getElementById('ogrBaslik');
      return b && gorunur(b) ? b : null;
    }
    var alt = String(hedef).split('|'), i, n, L, enIyi = null, enPuan = 0;
    for (i = 0; i < alt.length; i++) {
      var h = alt[i].trim(); if (!h) continue;
      try { n = document.querySelector('[data-kilavuz="' + h.replace(/"/g, '') + '"]'); } catch (e) { n = null; }
      if (n && gorunur(n)) return n;
    }
    L = document.querySelectorAll(ADAY);
    for (i = 0; i < L.length; i++) {
      n = L[i];
      if (n.closest('.kl-serit, .kl-pano, .yardim-balon') || !gorunur(n)) continue;
      var ad = katla(adiOf(n)), k;
      if (!ad || ad.length > 140) continue;
      for (k = 0; k < alt.length; k++) {
        var t = katla(alt[k]); if (!t) continue;
        var p = ad === t ? 3 : ad.indexOf(t) === 0 ? 2 : ad.indexOf(t) >= 0 ? 1 : 0;
        if (p > enPuan) { enPuan = p; enIyi = n; }
      }
    }
    if (enIyi && /^(label|h2|h3)$/i.test(enIyi.tagName)) {   // etiket → içindeki ya da bağlı alan
      var f = enIyi.control || enIyi.querySelector('input,select,textarea,button');
      if (f && gorunur(f)) return f;
      var oz = enIyi.closest('.ack > summary'); if (oz) return oz;   // açılır kartın başlığı: çerçeve bütün başlık satırına çizilir
    }
    return enIyi;
  }
  function hareketsiz() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return true; } }
  function isaretiKaldir() {
    clearTimeout(isaretZaman);
    if (isaretli) { isaretli.classList.remove('kl-isaret'); isaretli = null; }
  }
  function isaretle(n) {
    isaretiKaldir();
    if (CM.acilir && CM.acilir.ac && n.closest('.ack')) CM.acilir.ac(n, { kaydir: false, odak: false });
    isaretli = n; n.classList.add('kl-isaret');
    isaretZaman = setTimeout(isaretiKaldir, SURE);
    try { n.scrollIntoView({ block: 'center', inline: 'nearest', behavior: hareketsiz() ? 'auto' : 'smooth' }); } catch (e) { n.scrollIntoView(true); }
    try { n.focus({ preventScroll: true }); } catch (e) { /* yok say */ }
    /* kaydırma sürerken ya da sayfa yeniden yerleşirken kaçarsa bir kez daha */
    setTimeout(function () {
      if (isaretli !== n || !n.isConnected) return;
      var r = n.getBoundingClientRect();
      if (r.top < 56 || r.bottom > (window.innerHeight || 600) - altYuksek() - 8) { try { n.scrollIntoView({ block: 'center', behavior: 'auto' }); } catch (e) { /* yok say */ } }
      seritinUstune(n);
    }, 700);
  }
  /* adım çubuğu çerçevelenen yeri örtüyorsa sayfa, yer çubuğun üstünde kalacak kadar kaydırılır */
  function seritinUstune(n) {
    if (!serit || !n.isConnected) return;
    var r = n.getBoundingClientRect(), s = serit.getBoundingClientRect();
    if (r.bottom > s.top - 8 && r.top < s.bottom) {
      var kay = Math.min(r.bottom - s.top + 16, Math.max(0, r.top - 72));
      if (kay > 0) window.scrollBy(0, kay);
    }
  }

  /* ---------- adım çubuğu (Göster'den sonra ekranda kalır) ---------- */
  function altYuksek() {
    var a = document.querySelector('.alt');
    return a && gorunur(a) ? a.offsetHeight : 0;
  }
  function seritKonum() { if (serit) serit.style.bottom = (altYuksek() + 8) + 'px'; }
  function seritKapat() {
    isaretiKaldir();
    if (serit && serit.parentNode) serit.parentNode.removeChild(serit);
    serit = null; durum = null;
    window.removeEventListener('resize', seritKonum);
  }
  function seritCiz(not) {
    if (!durum) return;
    var is = durum.is, n = is.adimlar.length, a = is.adimlar[durum.i];
    if (!serit) {
      serit = el('section', { class: 'kl-serit', role: 'region', 'aria-label': 'Kılavuz adımı' });
      serit.addEventListener('keydown', function (o) { if (o.key === 'Escape') { seritKapat(); } });
      document.body.appendChild(serit);
      window.addEventListener('resize', seritKonum);
    }
    ui.bosalt(serit);
    serit.appendChild(el('div', { class: 'kl-s-ust' },
      el('b', is.baslik), el('span', { class: 'kl-s-say' }, (durum.i + 1) + '/' + n),
      el('button', { type: 'button', class: 'kl-s-kapat', 'aria-label': 'Kılavuzu kapat', onclick: seritKapat }, ui.simge('carpi', { boyut: 18 }))));
    serit.appendChild(el('p', { class: 'kl-s-metin' }, a.metin));
    serit.appendChild(el('p', { class: 'kl-s-not' + (not && not.charAt(0) === '\u200b' ? ' gizli' : ''), role: 'status', 'aria-live': 'polite' }, not || ''));
    serit.appendChild(el('div', { class: 'kl-s-dugme' },
      ui.dugme('Önceki', { tur: 'sade', sinif: 'kucuk', kapali: durum.i === 0, tikla: function () { adimaGit(durum.i - 1); } }),
      a.ekran ? ui.dugme('Göster', { tur: 'ikinci', sinif: 'kucuk', tikla: function () { goster(is, durum.i); } }) : null,
      durum.i < n - 1 ? ui.dugme('Sonraki', { tur: 'ana', sinif: 'kucuk', tikla: function () { adimaGit(durum.i + 1); } }) : ui.dugme('Bitti', { tur: 'ana', sinif: 'kucuk', tikla: seritKapat })));
    seritKonum();
  }
  function adimaGit(i) { if (!durum) return; if (i < 0 || i >= durum.is.adimlar.length) return; goster(durum.is, i); }

  /* Göster: ekranı aç → düğmeyi bul (ekran çizilirken 3 sn'ye kadar bekler) → kaydır + çerçeve. Bulunamazsa ekran açık kalır, düğmenin adı yazılır. */
  function goster(is, i) {
    var a = is.adimlar[i];
    durum = { is: is, i: i, no: ((durum && durum.no) || 0) + 1 };
    var no = durum.no;
    seritCiz(a.ekran ? 'Ekran açılıyor…' : '');
    if (!a.ekran) return Promise.resolve(null);
    var ilk;
    try { ilk = host.git(a.ekran, a.param); } catch (e) { ilk = null; }
    return Promise.resolve(ilk).then(function () {
      return new Promise(function (coz) {
        var t0 = Date.now(), tH = 0, acildi = !a.ac;
        (function dene() {
          if (!durum || durum.no !== no) return coz(null);
          var simdi = Date.now(), hazir = !host.hazir || host.hazir(a.ekran, a.param);
          if (hazir && !tH) tH = simdi;
          /* ac: hedef bir sekmenin ya da açılır bölümün içindeyse önce o sekme açılır (yalnız sekme ve özet satırı; başka hiçbir düğmeye basılmaz) */
          if (hazir && !acildi && simdi - tH >= 250) {
            var sek = bul(a.ac);
            if (sek && (sek.getAttribute('role') === 'tab' || sek.tagName === 'SUMMARY')) {
              acildi = true; tH = simdi;
              if (sek.getAttribute('aria-selected') !== 'true' && !(sek.parentNode && sek.parentNode.open)) sek.click();
            } else if (simdi - t0 > 1500) acildi = true;
          }
          if (!acildi) { setTimeout(dene, 150); return; }
          /* ekran açıldıktan sonra kısa bir süre beklenir: kabuk açılışta sayfayı başa kaydırır, çizim parça parça gelebilir */
          var n = hazir && simdi - tH >= 250 && a.hedef ? bul(a.hedef) : null;
          if (n || (hazir && !a.hedef && simdi - tH >= 250) || simdi - t0 > 3200) return coz(n);
          setTimeout(dene, 150);
        })();
      });
    }).then(function (n) {
      if (!durum || durum.no !== no) return null;
      if (n) { isaretle(n); seritCiz('\u200bGösterildi: ' + String(a.hedef === '@baslik' ? 'ekran başlığı' : (n.getAttribute('aria-label') || n.textContent || '').trim().slice(0, 40)) + '.'); }
      else if (a.hedef && host.yok && host.yok(a)) seritCiz('\u200b' + host.yok(a));
      else if (a.hedef) seritCiz('Düğme bu ekranda: «' + String(a.hedef).split('|')[0] + '». Ekranı ' + (host.siz ? 'sizin için' : 'senin için') + ' açtım.');
      else seritCiz('');
      return n;
    });
  }

  /* ---------- kılavuz görünümü (ekran ya da pencere içinde) ---------- */
  var SIZ = { baslik: 'Ne yapmak istiyorsunuz?', ara: 'Yazın: ör. şifre, özet, sınıf', bos: 'Bunu bulamadık. Başka bir sözcük deneyin ya da aşağıdaki işlerden birini seçin.' };
  var SEN = { baslik: 'Ne yapmak istiyorsun?', ara: 'Örnek: net, kitap, şifre', bos: 'Bunu bulamadım. Başka bir sözcük dene ya da aşağıdaki işlerden birini seç.' };
  function ciz(kap, o) {
    o = o || {};
    var M = host.siz ? SIZ : SEN, kime = host.kime, tum = isler(kime), kok = el('div', { class: 'kl-kok yigin' });
    var onceki = o.onKapat || null;
    kap.appendChild(kok);
    function gorunumListe(filtre, odakAra) {
      ui.bosalt(kok);
      var giris = el('input', { type: 'search', class: 'kl-ara', 'aria-label': M.baslik, placeholder: M.ara, autocomplete: 'off', enterkeyhint: 'search', value: filtre || '' });
      var liste = el('ul', { class: 'kl-liste' });
      var ek = el('p', { class: 'ikincil kl-ek', role: 'status', 'aria-live': 'polite' });
      kok.appendChild(el('section', { class: 'kart vurgu kl-kart' },
        el('h2', { class: 'kart-baslik' }, M.baslik), giris, ek, liste));
      function doldur() {
        ui.bosalt(liste); ek.textContent = '';
        var q = giris.value, L;
        if (q.trim()) {
          L = tum.map(function (x) { return { x: x, p: puan(x, q) }; }).filter(function (r) { return r.p > 0; }).sort(function (a, b) { return b.p - a.p; }).map(function (r) { return r.x; });
          if (!L.length) { ek.textContent = M.bos; L = tum.filter(function (x) { return x.ana; }); }
        } else if (o.ekran) {
          var E = ekranIsleri(o.ekran);
          L = E.length ? E : tum.filter(function (x) { return x.ana; });
          if (E.length) ek.textContent = host.siz ? 'Bu sayfada yapabilecekleriniz:' : 'Bu ekranda yapabileceklerin:';
        } else L = tum.filter(function (x) { return x.ana; });
        var gorulen = {};
        L.forEach(function (is) { gorulen[is.kod] = true; liste.appendChild(isDugme(is)); });
        var diger = tum.filter(function (x) { return !gorulen[x.kod]; });
        if (!q.trim() && diger.length) {
          var det = el('details', { class: 'kl-diger' }, el('summary', diger.length + ' iş daha'), el('ul', { class: 'kl-liste' }, diger.map(isDugme)));
          liste.appendChild(el('li', det));
        }
      }
      function isDugme(is) {
        return el('li', el('button', { type: 'button', class: 'kl-is', onclick: function () { gorunumIs(is); } },
          el('span', { class: 'kl-is-ad' }, is.baslik), ui.simge('oksag', { boyut: 18 })));
      }
      var zaman = null;
      giris.addEventListener('input', function () { clearTimeout(zaman); zaman = setTimeout(doldur, 120); });
      giris.addEventListener('keydown', function (e) { if (e.key === 'Enter') { clearTimeout(zaman); doldur(); } });
      doldur();
      if (odakAra) { try { giris.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
    }
    /* Pencerede açıldıysa önce pencere kapanır (geri tuşu kaydı oturur), sonra Göster çalışır. */
    function basla(is, i) { Promise.resolve(onceki ? onceki() : null).then(function () { goster(is, i); }); }
    function gorunumIs(is) {
      ui.bosalt(kok);
      var n = is.adimlar.length;
      var geri = ui.dugme('Tüm işler', { tur: 'sade', sinif: 'kucuk', simge: 'oksol', tikla: function () { gorunumListe('', true); } });
      var ol = el('ol', { class: 'kl-adimlar' }, is.adimlar.map(function (a, i) {
        return el('li', { class: 'kl-adim' },
          el('span', { class: 'kl-no', 'aria-hidden': 'true' }, String(i + 1)),
          el('p', { class: 'kl-metin' }, el('span', { class: 'gizli' }, 'Adım ' + (i + 1) + ' / ' + n + '. '), a.metin),
          a.ekran ? ui.dugme('Göster', { tur: 'ikinci', sinif: 'kucuk', etiket: 'Göster: adım ' + (i + 1), tikla: function () { basla(is, i); } }) : null);
      }));
      kok.appendChild(el('section', { class: 'kart vurgu kl-kart' }, geri, el('h2', { class: 'kart-baslik', tabindex: '-1', 'data-ilk-odak': '' }, is.baslik), ol,
        el('div', { class: 'dugmeler' }, ui.dugme('Adım adım götür', { tur: 'ana', tikla: function () { basla(is, 0); } }))));
      var h = kok.querySelector('h2'); if (h) { try { h.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
    }
    var ilk = o.is ? isBul(o.is) : null;
    if (ilk) gorunumIs(ilk); else gorunumListe(o.sorgu || '', false);
  }

  /* Veli ve öğretmen sayfalarında kılavuz bir pencere olarak açılır; "Göster" pencereyi kapatıp adım çubuğunu bırakır. */
  function pencereAc(o) {
    o = o || {};
    return yukle().then(function () {
      var kap = el('div'), p;
      ciz(kap, { ekran: o.ekran, is: o.is, onKapat: function () { if (p) p.kapat(); return new Promise(function (c) { setTimeout(c, 250); }); } });
      p = ui.pencere({ baslik: 'Kılavuz', icerik: kap, genis: true, eylemler: [{ ad: 'Kapat', tur: 'ikinci' }] });
      return p;
    }, function () { ui.bildir('Kılavuz şu an açılamadı. ' + (/\/(veli|ogretmen)(\/|$)/.test(window.location.pathname) ? 'Sayfayı yenileyip yeniden deneyin.' : 'Sayfayı yenileyip yeniden dene.'), { tur: 'uyari' }); });
  }

  /* "?" balonundaki bağlantı: ekran başlığının yanındaki yardımdan o ekranın işlerine gider. */
  function yardimBag(anahtar, kapat) {
    if (!host || anahtar === 'kilavuz') return null;
    var tik = function (o) {
      if (kapat) kapat();
      if (host.ac) { o.preventDefault(); host.ac({ ekran: anahtar }); }
    };
    var a = el('a', { class: 'yb-tani yb-kilavuz', href: host.ekranAdres ? host.ekranAdres(anahtar) : '#', onclick: tik },
      ui.simge('soru', { boyut: 18 }), el('span', host.siz ? 'Bu sayfada ne yapabilirsiniz? Kılavuz' : 'Bu ekranda ne yapabilirsin? Kılavuz'));
    return a;
  }

  CM.kilavuz = {
    kur: function (h) { host = h; },
    yukle: yukle, ciz: ciz, pencereAc: pencereAc, yardimBag: yardimBag,
    goster: goster, bul: bul, katla: katla, puan: puan, ara: function (q, kime) { return isler(kime || (host && host.kime) || 'ogrenci').filter(function (x) { return puan(x, q) > 0; }); },
    isler: function (kime) { return isler(kime || (host && host.kime) || 'ogrenci'); },
    isBul: isBul, ekranIsleri: ekranIsleri, kapat: seritKapat,
    durum: function () { return durum; },
    SURE: SURE
  };
})();
