/* Masadayım · rol masası kabuğu (24.12): veli masası ve öğretmen masası için ortak menü, alt çubuk, Daha, yönlendirme, kaydırma ve odak.
   Görünüm öğrenci masasının aynısıdır: stil adları css/masa.css'tedir (.kabuk .yan .yan-menu .yan-oge .yan-grup .orta .ust .alt .alt-oge .daha-*); buradaki küçük ekler
   css/rolmasa.css'tedir. Öğrencinin kabuğu (js/ogrenci/kabuk.js) bu sayfalarda YÜKLENMEZ. Bu dosya hiçbir kayıt okumaz, yazmaz; ağa bağlanmaz.

   KULLANIM
     var masa = CM.rolMasa.kur({
       rol: 'veli' | 'ogretmen', baslik: 'Veli masası',
       bolumler: [{
         kod: 'kendim', ad: 'Kendim için', kisaAd: 'Kendim', simge: 'filiz',   // ad, kisaAd: metin ya da işlev → metin ("Çocuğum" / "Çocuklarım")
         grup: 'ana' | 'daha',                       // 'ana': menünün üstünde; ilk dördü telefonda alt çubukta
         bolum: 'Takip' | 'Kendim için' | 'Araçlar' | 'Yardım',   // 'daha' grubundakilerin başlığı (listede geçiş sırasıyla dizilir)
         sira: 30,
         ciz: function (kap, param, b) {},           // b: { yeniden, ornek, ham, masa }. İşlev dönerse ekran değişirken çağrılır (sayaç durdurma vb.)
         eylem: function () {},                      // ekran değil düğme (Hakkında gibi); ciz yerine
         adres: 'yol' | işlev → 'yol' | null,        // kod dışında bir adres ('s/abc'); '#/' yazılmaz, örnek öneki kendiliğinden gelir. bugun: boş adres
         dis: '../nasil/#veli',                      // başka sayfaya giden bağlantı; ciz yerine
         yardim: 'veli',                             // "?" balonunun anahtarı (CM.rehber.EKRAN) · rehber: {ne, neden, baglanti} → balon metni burada verilir
         gizli: bool | işlev }],                     // menüde durmaz, adresi çalışır
       ciz: function (kap, param, b) {},             // kendi ciz'i olmayan bölüm için (b.kod dolu)
       coz: function (yol) → { kod, param } | null,  // kendi adres biçimi ('s/<id>/odev'); null → kabuğun kuralı (#/<kod>/<param>)
       gelen: function () → bool,                    // '#p=' gibi bağlantı: true dönerse sayfa kendisi işler ve sonra masa.yenile() der
       ornek: function (acik) {},                    // #/ornek… adresine girildi (true) ya da çıkıldı (false); çizimden hemen önce
       ornekSerit: function () → öğe,                // örnek kipinde her ekranın başına konur
       acilinca: function (f) {},                    // ekran kilidi: kilitliyse f kilit açılınca çağrılır (kilit.acilinca)
       kilitliMi: function () → bool,
       temaKoy: function ('acik' | 'koyu') {},       // rolün kendi teması; verilmezse masanın genel teması değişir
       dahaEk: function () → [öğe],                  // Daha ekranının altına ("Bize yaz" vb.)
       hakkinda: true, bizeYaz: işlev, rolDegistir: true   // Yardım bölümünün hazır satırları (varsayılan açık)
     });
     masa.baslat();                                  // KAYITLAR OKUNUNCA bir kez: ilk ekranı çizer, adresi dinlemeye başlar. Öncesinde yalnız menü durur
   DÖNEN
     baslat() · yenile(odakSecici?, {basa, kaydir}) açık ekranı baştan çizer (kaydırma yeri, odak ve açık bölümler korunur; basa:true → sayfanın başından) · git(kod, param) (param: metin, dizi → adrese; nesne → yalnız bellekte)
     aktif() → kod · param() · ornekMi() · adres(kod, param) → '#/…' · parca(fn) ağır bölümü ardışık kısa işte çizer · odak(secici, {kaydir}) çizim bitince odak verir
     basa() sayfayı başa alır · baslikKoy(metin, sayfaBasligi?) · menuYenile() · kap · bolum(kod)
   ADRES  #/ = bugun · #/<kod> · #/<kod>/<param> · #/ornek, #/ornek/<kod> · #/daha. Tanınmayan adres Bugün'e düşer (#/).
   HTML   index.html iskeleti: KAHYON_Belgeler/Ogrenci/kapi_340/KABUK_HAZIR.md. Gereken kimlikler: yanMenu, altCubuk, geriDugme, icerik, <vl|ogr>Kap, <vl|ogr>Baslik. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  if (!CM.ui || CM.rolMasa) return;
  var ui = CM.ui, el = ui.el, D = document;
  var ANA_SAYISI = 4, BUGUN = 'bugun', DAHA = 'daha';
  var ODAK_SEC = 'a[href], button, input, select, textarea, summary, [tabindex]';

  function kur(o) {
    var on = o.rol === 'ogretmen' ? 'ogr' : 'vl';
    var kap = D.getElementById(o.kapId || on + 'Kap'), baslikEl = D.getElementById(o.baslikId || on + 'Baslik');
    var yanEl = D.getElementById('yanMenu'), altEl = D.getElementById('altCubuk'), geriEl = D.getElementById('geriDugme'), temaEl = D.querySelector('[data-rm-tema]');
    if (!kap || !baslikEl || !yanEl || !altEl) return null;
    var bolumler = {}, sira = [], aktif = null, aktifParam = null, aktifYol = null, ornekte = false, basladi = false, ilk = true, temizle = null;
    var konum = {}, hal = null, sonY = 0, ileri = false, bekleyen, odakIste = null, cizNo = 0, parcalar = null;
    var M = {};

    /* ---------- bölümler ---------- */
    (o.bolumler || []).forEach(function (b) { if (b && b.kod) { bolumler[b.kod] = b; sira.push(b); } });
    if (o.hakkinda !== false) ekle({ kod: 'hakkinda', ad: 'Hakkında', simge: 'bilgi', grup: 'daha', bolum: 'Yardım', sira: 980, eylem: function () { if (CM.karsilama) CM.karsilama.ac({ rol: o.rol, son: 'Kapat' }); } });
    if (o.bizeYaz) ekle({ kod: 'bizeyaz', ad: 'Bize yaz', simge: 'konus', grup: 'daha', bolum: 'Yardım', sira: 985, eylem: o.bizeYaz });
    if (o.rolDegistir !== false && CM.rol && CM.rol.pencere) ekle({ kod: 'rol', ad: 'Rol değiştir', simge: 'kisi', grup: 'daha', bolum: 'Yardım', sira: 990, eylem: function () { CM.rol.pencere(); } });
    function ekle(b) { if (!bolumler[b.kod]) { bolumler[b.kod] = b; sira.push(b); } }
    sira.forEach(function (b, i) {
      b._i = i;
      /* Balon metni bölümle birlikte verildiyse rehber tablosuna eklenir (tablodaki hazır kayıt ezilmez). */
      if (b.rehber && !b.yardim) b.yardim = o.rol + '-' + b.kod;
      if (b.rehber && CM.rehber && CM.rehber.EKRAN && !CM.rehber.EKRAN[b.yardim]) CM.rehber.EKRAN[b.yardim] = b.rehber;
    });
    function adi(b, kisa) { var x = kisa && b.kisaAd ? b.kisaAd : b.ad; try { return typeof x === 'function' ? x() : x; } catch (e) { return b.kod; } }
    function gizliMi(b) { try { return typeof b.gizli === 'function' ? !!b.gizli() : !!b.gizli; } catch (e) { return false; } }
    function liste(grup) {
      return sira.filter(function (b) { return !gizliMi(b) && (b.grup === 'ana' ? 'ana' : 'daha') === grup; })
        .sort(function (a, b) { return (a.sira || 500) - (b.sira || 500) || a._i - b._i; });
    }
    function altListe() { return liste('ana').slice(0, ANA_SAYISI); }
    function altta(kod) { return altListe().some(function (b) { return b.kod === kod; }); }
    function bolumle(L) {
      var C = [], H = {};
      L.forEach(function (b) { var a = b.bolum || 'Araçlar'; if (!H[a]) { H[a] = { ad: a, ogeler: [] }; C.push(H[a]); } H[a].ogeler.push(b); });
      return C.sort(function (x, y) { return (x.ad === 'Yardım' ? 1 : 0) - (y.ad === 'Yardım' ? 1 : 0); });      // Yardım her zaman en altta
    }

    /* ---------- adres ---------- */
    function kodla(p) { return Array.isArray(p) ? p.filter(function (x) { return x != null && x !== ''; }).map(encodeURIComponent).join('/') : typeof p === 'string' && p ? encodeURIComponent(p) : ''; }
    function adres(kod, param) {
      var b = bolumler[kod], y = '', p = kodla(param);
      if (b && b.adres !== undefined && b.adres !== null) { try { y = typeof b.adres === 'function' ? b.adres() : b.adres; } catch (e) { y = null; } }
      if (!y) y = kod === BUGUN ? '' : kod;
      return '#/' + [ornekte ? 'ornek' : '', y, p].filter(Boolean).join('/');
    }
    function yolAl() { return String(window.location.hash || '').replace(/^#\/?/, '').replace(/\/+$/, ''); }
    function coz() {
      var yol = yolAl(), orn = false, m = /^ornek(?:\/(.*))?$/.exec(yol), r = null, p;
      if (m && o.ornek) { orn = true; yol = m[1] || ''; }
      if (!yol) return { kod: BUGUN, param: null, ham: '', ornek: orn };
      if (o.coz) { try { r = o.coz(yol); } catch (e) { r = null; } }
      if (r && r.kod) return { kod: r.kod, param: r.param === undefined ? null : r.param, ham: yol, ornek: orn };
      m = /^([a-z0-9-]+)(?:\/(.*))?$/.exec(yol);
      if (!m) return { kod: null, ornek: orn };
      p = m[2] || null;
      if (p) { try { p = decodeURIComponent(p); } catch (e) { /* olduğu gibi */ } }
      return { kod: m[1], param: p, ham: yol, ornek: orn };
    }

    /* ---------- menü ---------- */
    function oge(b, sinif) {
      var sim = ui.simge(b.simge || 'bilgi'), ad = el('span', adi(b, sinif === 'alt-oge'));
      sinif += ui.obekRenk(b.grup === 'ana' ? '' : b.bolum);
      if (b.eylem) return el('button', { type: 'button', class: sinif, onclick: b.eylem }, sim, ad);
      return el('a', { href: b.dis || adres(b.kod), class: sinif, 'aria-current': b.kod === aktif ? 'page' : null }, sim, ad);
    }
    /* Menüde görünen her şey bu yazıda: aynıysa aynı ekranın yeniden çiziminde menü yeniden kurulmaz (27.12: her düğmede menünün baştan kurulması yavaş telefonda takıyordu). */
    var menuSon = null;
    function menuIz() { return [aktif, ornekte ? 1 : 0, D.getElementById('rolDegistir') ? 1 : 0].concat(['ana', 'daha'].map(function (g) { return liste(g).map(function (b) { return [b.kod, adi(b), adi(b, true), b.dis || (b.eylem ? '' : adres(b.kod)), b.bolum || '', b.simge || ''].join('~'); }).join(','); })).join('|'); }
    function menuCiz() {
      menuSon = menuIz();
      var Y = [yanEl, yanEl.parentNode].map(function (x) { return [x, x ? x.scrollTop : 0]; }), D_ = liste('daha'), sec;
      ui.bosalt(yanEl); ui.bosalt(altEl);
      liste('ana').forEach(function (b) { yanEl.appendChild(oge(b, 'yan-oge')); });
      if (D.getElementById('rolDegistir')) D_ = D_.filter(function (b) { return b.kod !== 'rol'; });      // bilgisayarda üst çubukta yazıyla duruyor; menüde yinelenmez (telefonda “Daha”da durur)
      bolumle(D_).forEach(function (g) {
        yanEl.appendChild(el('p', { class: 'yan-grup' }, g.ad));
        g.ogeler.forEach(function (b) { yanEl.appendChild(oge(b, 'yan-oge')); });
      });
      altListe().forEach(function (b) { altEl.appendChild(oge(b, 'alt-oge')); });
      altEl.appendChild(el('a', { href: '#/' + (ornekte ? 'ornek/' : '') + DAHA, class: 'alt-oge', 'aria-current': aktif && !altta(aktif) ? 'page' : null }, ui.simge('daha'), el('span', 'Daha')));
      altEl.style.setProperty('--n', String(altEl.children.length));
      [].forEach.call(D.querySelectorAll('.kabuk .marka'), function (m) { if (/^#/.test(m.getAttribute('href') || '')) m.setAttribute('href', adres(BUGUN)); });
      Y.forEach(function (x) { if (x[0] && x[1]) x[0].scrollTop = x[1]; });
      sec = yanEl.querySelector('[aria-current="page"]');
      if (sec && sec.scrollIntoView && yanEl.getClientRects().length) { try { sec.scrollIntoView({ block: 'nearest' }); } catch (e) { /* yok say */ } }
    }
    function dahaCiz(k) {
      var L = liste('ana').filter(function (b) { return !altta(b.kod); }).concat(liste('daha')), ek;
      bolumle(L).forEach(function (g) {
        k.appendChild(el('section', { class: 'daha-bolum', 'aria-label': g.ad }, el('h2', { class: 'daha-baslik' }, g.ad),
          el('div', { class: 'daha-izgara' }, g.ogeler.map(function (b) {
            var ic = [el('span', { class: 'daha-simge' }, ui.simge(b.simge || 'bilgi')), el('span', adi(b))], mg = 'daha-oge' + ui.obekRenk(b.grup === 'ana' ? '' : b.bolum);
            return b.eylem ? el('button', { type: 'button', class: mg, onclick: b.eylem }, ic) : el('a', { class: mg, href: b.dis || adres(b.kod) }, ic);
          }))));
      });
      ek = o.dahaEk ? o.dahaEk() : null;
      (Array.isArray(ek) ? ek : [ek]).forEach(function (x) { if (x) k.appendChild(x); });
    }

    /* ---------- üst çubuk: "?" ve tema ---------- */
    function yardimKur(b) {
      var eski = D.getElementById('yardimKap'), y = b && b.yardim && ui.yardim ? ui.yardim(b.yardim) : null;
      if (eski && eski.parentNode) eski.parentNode.removeChild(eski);
      if (!y || !baslikEl.parentNode) return;
      y.id = 'yardimKap'; baslikEl.parentNode.insertBefore(y, baslikEl.nextSibling);
    }
    function koyuMu() {
      var t = D.documentElement.getAttribute('data-tema');
      return t === 'koyu' || t === 'kontrast' || (t !== 'acik' && !!window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    function temaCiz() {
      if (!temaEl) return;
      var k = koyuMu(), ad = k ? 'Açık temaya geç' : 'Koyu temaya geç';
      if (temaEl.getAttribute('data-ik') === (k ? 'g' : 'a')) return;
      temaEl.setAttribute('data-ik', k ? 'g' : 'a'); temaEl.setAttribute('aria-label', ad); temaEl.setAttribute('title', ad);
      ui.bosalt(temaEl); temaEl.appendChild(ui.simge(k ? 'gunes' : 'ay', { boyut: 22 }));
    }
    if (temaEl && !o.temaKoy) { temaEl.setAttribute('data-tema-dugme', ''); temaEl = null; if (CM.veri && CM.veri.temaUygula) CM.veri.temaUygula(); }      // rolün kendi teması yok: masanın genel düğmesi (veri.js) çalışır
    if (temaEl) {
      temaEl.addEventListener('click', function () { Promise.resolve(o.temaKoy(koyuMu() ? 'acik' : 'koyu')).then(temaCiz, temaCiz); });
      if (window.MutationObserver) new MutationObserver(temaCiz).observe(D.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
      try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', temaCiz); } catch (e) { /* eski tarayıcı */ }
      temaCiz();
    }

    /* ---------- odak izi: yeniden çizimde basılan düğmenin yenisine döner ---------- */
    function imza(x) { return x.id ? '#' + x.id : x.tagName + '|' + (x.getAttribute('href') || '') + '|' + String(x.getAttribute('aria-label') || x.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80); }
    function odaklar() { return [].filter.call(kap.querySelectorAll(ODAK_SEC), function (x) { return !x.disabled && x.type !== 'hidden' && (x.checkVisibility ? x.checkVisibility() : x.getClientRects().length > 0); }); }
    function izAl() {
      var a = D.activeElement, L, i, say = {}, I;
      if (!a || a === D.body || !kap.contains(a)) return null;
      L = odaklar(); i = L.indexOf(a); if (i < 0) return { sonra: [] };
      I = L.map(function (x) { var m = imza(x), n = say[m] || 0; say[m] = n + 1; return [m, n]; });
      return { kendi: I[i], sonra: I.slice(i + 1, i + 9).concat(I.slice(Math.max(0, i - 4), i).reverse()) };
    }
    function izVer(iz) {
      var a = D.activeElement, H = {}, h = null;
      if (!iz || (a && a !== D.body && D.contains(a)) || ui.pencereAcik()) return;
      odaklar().forEach(function (x) { var m = imza(x); (H[m] = H[m] || []).push(x); });
      [iz.kendi].concat(iz.sonra).forEach(function (x) { if (!h && x) h = (H[x[0]] || [])[x[1]] || null; });
      try { (h || baslikEl).focus({ preventScroll: true }); } catch (e) { /* yok say */ }
    }
    /* Yeniden çizimde açık bölümler açık kalır (.ack kendi hâlini kendisi tutar; data-kendi: hâlini sayfa kodu yönetir). */
    function ozetMetni(d) { var s = d.querySelector(':scope > summary'); return s ? s.textContent.trim() : ''; }
    function aciklar() { return [].map.call(kap.querySelectorAll('details[open]:not(.ack):not([data-kendi])'), ozetMetni).filter(Boolean); }
    function aciklariAc(L) { if (!L || !L.length) return; [].forEach.call(kap.querySelectorAll('details:not(.ack):not([data-kendi]):not([open])'), function (d) { var i = L.indexOf(ozetMetni(d)); if (i >= 0) { d.open = true; L.splice(i, 1); } }); }

    /* ---------- çizim ---------- */
    function parca(fn) { if (parcalar) parcalar.push(fn); else fn(); }
    function anahtar() { return (ornekte ? 'ornek/' : '') + (aktifYol || ''); }
    function baslikYaz(b, metin, sayfa) {
      baslikEl.textContent = metin || adi(b);
      D.title = (ornekte ? 'Örnek · ' : '') + (sayfa !== undefined ? (sayfa ? sayfa + ' · ' : '') : b.kod === BUGUN ? '' : (metin || adi(b)) + ' · ') + o.baslik + ' · Masadayım';
    }
    function hataEkrani(e) {
      console.error(e); if (CM.hataBildir) CM.hataBildir(e);
      kap.appendChild(ui.bos({ simge: 'uyari', baslik: 'Bu ekran açılamadı', metin: 'Sayfayı yenilemeyi deneyin. Kayıtlarınız yerinde duruyor.', eylem: { ad: 'Sayfayı yenile', tikla: function () { window.location.reload(); } } }));
    }
    function ciz(yeniden, basa) {
      var a = coz(), b = bolumler[a.kod], no = ++cizNo, y, iz, acik, kalan, ayni;
      if (a.kod === DAHA) b = { kod: DAHA, ad: 'Daha', ciz: dahaCiz };
      if (!b || b.eylem || b.dis) {      // tanınmayan adres: Bugün
        try { window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + (a.ornek ? '#/ornek' : '#/')); } catch (e) { window.location.hash = '#/'; return; }
        a = { kod: BUGUN, param: null, ham: '', ornek: a.ornek }; b = bolumler[BUGUN]; if (!b) return;
      }
      if (a.ornek !== ornekte) { yeniden = false; ornekte = a.ornek; if (o.ornek) { try { o.ornek(ornekte); } catch (e) { console.error(e); } } }
      if (ornekte && !coz().ornek) ornekte = false;                     // örnek açılamadı, sayfa adresi değiştirdi
      ayni = b.kod === aktif;
      if (yeniden && !ayni) yeniden = false;                            // adres sayfa kodunca değiştirilmiş: bu yeni bir ekrandır
      if (!yeniden) { if (CM.yer) hal = CM.yer.gec(aktif ? sonY : 0, ileri || !!basa); else if (aktif) konum[anahtar()] = sonY; }      // çıkılan ekranın hâli alınır, dönülenin hâli gelir (yer.js)
      aktif = b.kod; aktifParam = bekleyen !== undefined ? bekleyen : a.param; aktifYol = a.ham; bekleyen = undefined;
      y = basa ? 0 : yeniden ? window.scrollY : CM.yer ? (hal ? hal.y : 0) : ilk ? window.scrollY : ileri ? 0 : (konum[anahtar()] || 0); ileri = false;
      iz = yeniden && ayni ? izAl() : null; acik = yeniden && ayni ? aciklar() : null;
      if (temizle) { try { temizle(); } catch (e) { console.error(e); } temizle = null; }
      kap.style.minHeight = yeniden ? kap.offsetHeight + 'px' : '';     // yeniden çizimde sayfa boyu bir an kısalıp yukarı atmasın
      ui.bosalt(kap); kap.removeAttribute('aria-busy');
      kap.setAttribute('data-ekran', b.kod); if (baslikEl.parentNode) baslikEl.parentNode.setAttribute('data-ekran', b.kod);
      D.body.setAttribute('data-rm-ekran', b.kod);
      D.body.classList.toggle('rm-uyg', !!(CM.UYG || (CM.ortam && CM.ortam().kurulu)));      // mağaza uygulaması ya da ana ekrandan açılış: alt bilgi yalnız Ayarlar'da (ve telefonda Daha'da) durur
      baslikYaz(b); yardimKur(b);
      if (geriEl) { geriEl.hidden = b.kod === DAHA || altta(b.kod); geriEl.setAttribute('aria-label', CM.yer && CM.yer.oncekiVar() ? 'Geri' : 'Daha sayfasına dön'); }
      if (!yeniden || menuSon !== menuIz()) menuCiz();
      parcalar = [];
      try {
        var s = ornekte && o.ornekSerit ? o.ornekSerit() : null, r;
        if (s) kap.appendChild(s);
        ui.ekranSimge = b.grup === 'ana' ? null : { simge: b.simge, renk: ui.obekRenk(b.bolum) };
        r = (b.ciz || o.ciz)(kap, aktifParam, { kod: b.kod, yeniden: !!yeniden, ornek: ornekte, ham: a.ham, masa: M });
        if (typeof r === 'function') temizle = r;
      } catch (e) { ui.bosalt(kap); hataEkrani(e); } finally { kalan = parcalar; parcalar = null; }
      aciklariAc(acik);
      yereKoy(y, yeniden);
      if (!yeniden && CM.yer) CM.yer.gir(basa ? null : hal, function (v) { window.scrollTo(0, v); sonY = window.scrollY; });
      if (!ilk && !yeniden && !odakIste) { try { baslikEl.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
      ilk = false;
      (function adim() {
        if (no !== cizNo) return;
        if (!kalan.length) { bitir(); return; }
        setTimeout(function () {
          if (no !== cizNo) return;
          parcalar = kalan;
          try { kalan.shift()(); } catch (e) { console.error(e); if (CM.hataBildir) CM.hataBildir(e); } finally { parcalar = null; }   // parça içinden istenen parça da kuyruğa girer
          adim();
        }, 0);
      })();
      function bitir() {
        var h = null, i = odakIste;
        aciklariAc(acik);
        if (!CM.yer && y && Math.abs(window.scrollY - y) > 2 && !kisiKaydirdi) window.scrollTo(0, y);      // parça parça gelen içerik boyu tamamladı: kaldığı yere
        if (!CM.yer || yeniden || !hal) kap.style.minHeight = '';
        odakIste = null;
        if (i) {
          h = typeof i.sec === 'string' ? kap.querySelector(i.sec) : i.sec;
          if (h) { try { h.focus({ preventScroll: true }); if (i.kaydir) h.scrollIntoView({ block: 'center' }); else gorunur(h); } catch (e) { /* yok say */ } }
        } else izVer(iz);
        if (CM.olay && CM.olay.yay) CM.olay.yay('ekran', b.kod);
      }
    }
    /* Çizimden sonra kaydırma: ekran değişiminde kayma sürüyorsa durdurulur (CM.kay). */
    var kisiKaydirdi = false;
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function (t) { window.addEventListener(t, function () { kisiKaydirdi = true; }, { passive: true, capture: true }); });
    function yereKoy(y, yeniden) { kisiKaydirdi = false; window.scrollTo(0, y); sonY = window.scrollY; if (!yeniden && CM.kay && !ilk) CM.kay(y, false); }
    window.addEventListener('scroll', function () { sonY = window.scrollY; }, { passive: true });
    /* Odak verilen öğe üst çubuk ile alt çubuk arasında değilse en az kaydırmayla görünür olur. */
    function gorunur(h) {
      var r = h.getBoundingClientRect(), u = baslikEl.parentNode, ust = 0, alt = window.innerHeight, x;
      if (u && /sticky|fixed/.test(window.getComputedStyle(u).position)) ust = u.getBoundingClientRect().bottom;
      if (altEl.getClientRects().length) { x = altEl.getBoundingClientRect(); alt = x.top; }
      if (r.top < ust) window.scrollBy(0, r.top - ust - 12); else if (r.bottom > alt) window.scrollBy(0, Math.min(r.bottom - alt + 12, r.top - ust - 12));
    }

    /* ---------- gezinme ---------- */
    function calis(f) { if (o.acilinca) o.acilinca(f); else f(); }
    D.addEventListener('click', function (e) {      // bağlantıyla gidilen ekran başından açılır; Geri ve İleri kaldığı yerden
      var a = e.target && e.target.closest ? e.target.closest('a[href^="#/"]') : null;
      if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
      ileri = true;
      if (a.getAttribute('href') === (window.location.hash || '#/') && basladi) { e.preventDefault(); ileri = false; M.basa(); }      // açık ekranın menü öğesine yeniden basıldı: başa döner
    });
    if (geriEl) geriEl.addEventListener('click', function () { if (CM.yer && CM.yer.oncekiVar()) window.history.back(); else M.git(DAHA); });      // nereden gelindiyse oraya
    window.addEventListener('hashchange', function () {
      if (!basladi) return;
      calis(function () { if (o.gelen && o.gelen()) return; ciz(false); });
    });
    /* Gün değişince (gece yarısı, uyuyan sekme) ekran yeni günle çizilir; yazı yazılırken ya da pencere açıkken beklenir. */
    var gun = ui.tarih.bugun();
    function yaziliyor() { var a = D.activeElement; return (!!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || !!(CM.yarimYazi && CM.yarimYazi()); }
    function gunBak() {
      if (!basladi || D.hidden || gun === ui.tarih.bugun() || ui.pencereAcik() || yaziliyor() || (o.kilitliMi && o.kilitliMi())) return;
      gun = ui.tarih.bugun(); ciz(true);
    }
    setInterval(gunBak, 60000);
    D.addEventListener('visibilitychange', gunBak); window.addEventListener('pageshow', gunBak);

    M.kap = kap;
    M.baslat = function () { if (basladi) return; basladi = true; calis(function () { if (CM.yer) CM.yer.basla(kap); if (o.gelen && o.gelen()) return; ciz(false); }); };
    M.yenile = function (odakSec, s) { if (odakSec) M.odak(odakSec, s); if (basladi) ciz(!!aktif, !!(s && s.basa)); };
    M.git = function (kod, param) {
      if (!bolumler[kod] && kod !== DAHA) return false;
      if (bolumler[kod] && bolumler[kod].eylem) { bolumler[kod].eylem(); return true; }
      /* Pencere kapanırken geçmişte bir adım geri gidilir (arayuz.js): ekran ondan sonra değişir, yoksa geri adım yeni ekranı geri alır. */
      if (window.history.state && window.history.state.cmPencere && ui.pencereSonrasi) { ui.pencereSonrasi(function () { simdiGit(kod, param); }); return true; }
      return simdiGit(kod, param);
    };
    function simdiGit(kod, param) {
      var nesne = param && typeof param === 'object' && !Array.isArray(param), h = kod === DAHA ? '#/' + (ornekte ? 'ornek/' : '') + DAHA : adres(kod, nesne ? undefined : param);
      bekleyen = nesne ? param : undefined; ileri = true;
      if ((window.location.hash || '#/') === h) ciz(false); else window.location.hash = h;
      return true;
    }
    M.aktif = function () { return aktif; };
    M.param = function () { return aktifParam; };
    M.ornekMi = function () { return ornekte; };
    M.adres = adres;
    M.parca = parca;
    M.odak = function (sec, s) { odakIste = sec ? { sec: sec, kaydir: !!(s && s.kaydir) } : null; };
    M.basa = function () { if (CM.kay) CM.kay(0, true); else window.scrollTo(0, 0); };
    M.baslikKoy = function (metin, sayfa) { baslikYaz(bolumler[aktif] || { kod: aktif, ad: metin }, metin, sayfa); };
    M.menuYenile = menuCiz;
    M.bolum = function (kod) { return bolumler[kod] || null; };
    menuCiz();
    CM.rolMasa.masa = M;
    return M;
  }

  CM.rolMasa = { kur: kur, masa: null };
})();
