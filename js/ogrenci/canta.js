/* Kahyon Çalışma Masası · Yarının çantası (madde 15, 20.12).
   Evde hazırla, yolda internetsiz çalış: en çok 3 şey (sırası gelen tekrar · yanlış defterinden soru · not · kitap) + isteğe bağlı kendi sesinle özet.
   Kayıt: destek.canta = {gun:'ISO' (hangi günün çantası), ogeler:[{tur:'tekrar'|'yanlis'|'not'|'kitap', ref:kimlik, ad}], bitti:[anahtar], ses:'ses-…'|null}.
   `destek` yedekte ve eşitlemede olduğu için liste öbür cihaza da gelir. SES YALNIZ BU CİHAZDADIR: fotoğraf deposunda durur, eşitlemeye, yedeğe ve
   hiçbir paylaşıma girmez; yeni çanta hazırlanınca silinir.
   "Yanında olsun" (20.12, js/ogrenci/cantadosya.js, tembel): öğrencinin KENDİ ses/video dosyası; çantaya tur:'dosya' olarak girebilir. Çanta kaydında (eşitlenir) yalnız rastgele kimlik ve genel "Dosya" adı durur;
   dosyanın adı ve içeriği yalnız bu cihazdaki ayrı veritabanındadır. Başka cihazda dosya yoksa "Bu dosya eklendiği cihazda" denir.
   "İnternetsiz hazır mı?" yalnız gerçekten bakılanı söyler: masanın dosyaları önbellekte mi, seçilen soruların fotoğrafı bu cihazda mı. Video kapsam dışıdır. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih;
  var EN_COK = 3, SES_SN = 120;
  var C = CM.canta = {};
  var secim = null;        // hazırlanan çantanın taslağı {gun, ogeler, ses (data:)|null, sesEski}
  var kayitci = null;      // süren ses kaydı

  function liste(ad) { var L = V.al(ad, []); return Array.isArray(L) ? L : []; }
  function anahtar(o) { return o.tur + ':' + o.ref; }
  function kisalt(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; }
  function canta() {
    var c = (V.al('destek', {}) || {}).canta;
    return c && typeof c === 'object' && T.gecerli(c.gun) && Array.isArray(c.ogeler) ? c : null;
  }
  C.bugunku = function () { var c = canta(); return c && c.gun === T.bugun() && (c.ogeler.length || c.ses) ? c : null; };
  /* Yetim fotoğraf süpürgesi (yanlis.js) çantadaki sesi silmesin. */
  C.sesId = function () { var c = canta(); return c && c.ses && c.gun >= T.bugun() ? c.ses : null; };
  function yaz(c) { return V.degistir('destek', function (d) { if (c) d.canta = c; else delete d.canta; }, {}); }
  /* Öğleye kadar bugünün, öğleden sonra yarının çantası hazırlanır. */
  function hedefGun() { return new Date().getHours() < 12 ? T.bugun() : T.ekle(T.bugun(), 1); }
  function gunYaz(iso) { return iso === T.bugun() ? 'bugün' : iso === T.ekle(T.bugun(), 1) ? 'yarın' : T.trTarih(iso, { gun: true }); }

  /* ---------- seçilebilecekler ---------- */
  function adaylar() {
    var G = [], tk = CM.takip || {}, r;
    function grup(ad, tur, L) { if (L.length) G.push({ ad: ad, ogeler: L.slice(0, 6).map(function (x) { return { tur: tur, ref: String(x[0]), ad: kisalt(x[1], 70) }; }) }); }
    try { r = tk.tekrarBugun ? tk.tekrarBugun() : null; } catch (e) { r = null; }
    if (r) grup('Sırası gelen tekrarlar', 'tekrar', r.liste.concat(r.sirada || []).map(function (x) { return [x.id, x.ad]; }));
    try { r = tk.yanlisBugun ? tk.yanlisBugun() : null; } catch (e) { r = null; }
    if (r) grup('Yanlış defterinden', 'yanlis', r.liste.concat(r.sirada || []).map(function (x) { return [x.y.id, yanlisAd(x.y)]; }));
    grup('Notların', 'not', liste('notlar').filter(function (n) { return n && n.id; }).sort(function (a, b) { return String(b.guncel || b.tarih).localeCompare(String(a.guncel || a.tarih)); }).map(function (n) { return [n.id, (n.baslik || '').trim() || String(n.metin || '').trim().split('\n')[0] || 'Başlıksız not']; }));
    if (CM.kaynak && CM.kaynak.acik) grup('Kitapların', 'kitap', CM.kaynak.acik().map(function (k) { return [k.id, k.ad]; }));
    return G;
  }
  function yanlisAd(y) {
    var S = CM.sinav, k = y.konu && S.konu(y.konu), d = y.ders && S.dersAd(y.ders);
    return (k && k.ad) || d || kisalt(y.not, 40) || 'Soru';
  }
  var YER = { tekrar: ['tekrar'], yanlis: ['test', 'yanlis'], not: ['notlar'], kitap: ['kaynak'] };
  var TUR_AD = { tekrar: 'Tekrar', yanlis: 'Yanlış', not: 'Not', kitap: 'Kitap', dosya: 'Dosya' };

  /* ---------- kendi dosyaların (tembel) ---------- */
  var dosyaSoz = null;
  function dosyaYukle() {
    if (CM.cantaDosya && CM.cantaDosya.kart) return Promise.resolve();
    if (!dosyaSoz) {
      dosyaSoz = new Promise(function (coz, ret) {
        var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = CM.KOK + 'css/cantadosya.css';
        var s = document.createElement('script'); s.src = CM.KOK + 'js/ogrenci/cantadosya.js';
        var bitti = 0, hata = false;
        function son() { if (++bitti < 2) return; if (hata || !CM.cantaDosya || !CM.cantaDosya.kart) { dosyaSoz = null; ret(new Error('inmedi')); } else coz(); }
        l.onload = s.onload = son;
        l.onerror = s.onerror = function () { hata = true; if (this.parentNode) this.parentNode.removeChild(this); son(); };
        document.head.appendChild(l); document.head.appendChild(s);
      });
    }
    return dosyaSoz;
  }
  /* Çantada dosya varsa internetsiz hazır denetimi onun kodunu da sayar. */
  C.ekDosyalar = function (c) { return c && c.ogeler.some(function (o) { return o.tur === 'dosya'; }) ? ['js/ogrenci/cantadosya.js', 'css/cantadosya.css'] : []; };

  /* ---------- "İnternetsiz hazır mı?" ---------- */
  /* → Promise<{hazir:bool, eksik:[metin], dosya:[adres] (önbellekte olmayanlar)}> */
  C.denetle = function (c) {
    var eksik = [], dosya = [];
    if (!window.caches || !navigator.serviceWorker) return Promise.resolve({ hazir: false, eksik: ['Bu tarayıcı masayı internetsiz açamıyor.'], dosya: [] });
    var L = [].map.call(document.querySelectorAll('script[src],link[rel="stylesheet"][href]'), function (x) { return x.src || x.href; })
      .concat(['veri/sinavlar.json', 'veri/konular.json'].concat(CM.ekran.tembelDosyalar ? CM.ekran.tembelDosyalar() : [], C.ekDosyalar(c)).map(function (x) { return new URL(CM.KOK + x, window.location.href).href; }), [new URL(CM.KOK || './', window.location.href).href])
      .filter(function (a, i, D) { return a.indexOf(window.location.origin) === 0 && D.indexOf(a) === i; });
    return caches.open(CM.SURUM).then(function (kasa) {
      return Promise.all(L.map(function (a) { return kasa.match(a, { ignoreSearch: true }).then(function (y) { if (!y) dosya.push(a); }); }));
    }).then(function () {
      if (!navigator.serviceWorker.controller || dosya.length) eksik.push('Masanın dosyaları bu cihaza henüz tam inmedi.');
      var fotolar = c.ogeler.filter(function (o) { return o.tur === 'yanlis'; }).map(function (o) { return liste('yanlislar').filter(function (y) { return y && y.id === o.ref; })[0]; }).filter(function (y) { return y && y.foto; });
      var dosyalar = c.ogeler.filter(function (o) { return o.tur === 'dosya'; });
      return Promise.all(fotolar.map(function (y) { return V.foto.al(y.foto).then(function (v) { if (!v) eksik.push('“' + yanlisAd(y) + '” sorusunun fotoğrafı bu cihazda yok.'); }); })).then(function () {
        if (!dosyalar.length) return null;
        /* Dosya gerçekten bu cihazda mı ve okunabiliyor mu? (ilk bayt) */
        return dosyaYukle().then(function () {
          return Promise.all(dosyalar.map(function (o) { return CM.cantaDosya.denetle(o.ref).then(function (d) { return d; }); }));
        }, function () { return dosyalar.map(function () { return 'yok'; }); }).then(function (D) {
          D.forEach(function (d, i) { if (d === 'yok') { var y = (CM.cantaDosya && CM.cantaDosya.yokYazi ? CM.cantaDosya.yokYazi(dosyalar[i].ref) : 'Bu dosya eklendiği cihazda') + '.'; if (eksik.indexOf(y) < 0) eksik.push(y); } });
          if (D.some(function (d) { return d === 'bozuk'; })) eksik.push('Çantadaki bir dosya bu cihazda okunamıyor; yeniden ekle.');
        });
      });
    }).then(function () { return { hazir: !eksik.length, eksik: eksik, dosya: dosya }; }, function () { return { hazir: false, eksik: ['Denetlenemedi; internete bağlıyken yeniden dene.'], dosya: [] }; });
  };
  function tamamla(r) {   // eksik dosyaları önbelleğe alır (internet varsa)
    if (!r.dosya.length) return Promise.resolve();
    return caches.open(CM.SURUM).then(function (k) { return Promise.all(r.dosya.map(function (a) { return k.add(a).catch(function () { /* internet yok */ }); })); });
  }
  function hazirSatir(c) {
    var kutu = el('div', { class: 'yigin sik ct-hazir', role: 'status' }, el('p', { class: 'ikincil' }, 'İnternetsiz hazır mı, bakılıyor…'));
    function bak(onar) {
      C.denetle(c).then(function (r) { return onar && r.dosya.length ? tamamla(r).then(function () { return C.denetle(c); }) : r; }).then(function (r) {
        ui.bosalt(kutu);
        if (r.hazir) kutu.appendChild(ui.bilgi('Çantan hazır; internetsiz açılır.', 'iyi'));
        else {
          kutu.appendChild(ui.bilgi(r.eksik.join(' '), 'uyari'));
          if (r.dosya.length) kutu.appendChild(el('div', ui.dugme('Şimdi indir', { tur: 'ikinci', sinif: 'kucuk', tikla: function () { bak(true); } })));
        }
      });
    }
    bak(false);
    return kutu;
  }

  /* ---------- kendi sesinle özet (yalnız bu cihaz) ---------- */
  function sesVar() { return !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && V.foto); }
  function kaydiBirak() { var k = kayitci; kayitci = null; if (!k) return; clearInterval(k.sayac); try { if (k.r.state !== 'inactive') k.r.stop(); } catch (e) { /* yok say */ } k.akis.getTracks().forEach(function (t) { t.stop(); }); }
  CM.olay.dinle('ekran', function (kod) { if (kod !== 'canta') { if (kayitci) { kayitci.iptal = true; kaydiBirak(); } secim = null; } dur(); });
  /* Çalma: ses dosyası sayfanın içinde çözülür (data: adresi ses öğesine verilmez; güvenlik kuralı değişmez). */
  var calan = null;
  function dur() { if (calan) { var x = calan; calan = null; try { x.kaynak.stop(); } catch (e) { /* bitti */ } x.ctx.close(); if (x.bitti) x.bitti(); } }
  function cal(veri, bitti) {
    dur();
    var Ses = window.AudioContext || window.webkitAudioContext; if (!Ses) return Promise.reject(new Error('ses'));
    var ctx = new Ses(), b = atob(String(veri).split(',')[1] || ''), d = new Uint8Array(b.length), i;
    for (i = 0; i < b.length; i++) d[i] = b.charCodeAt(i);
    return new Promise(function (coz, ret) { var p = ctx.decodeAudioData(d.buffer, coz, ret); if (p && p.catch) p.catch(function () { /* geri çağrı bildirir */ }); }).then(function (tampon) {
      var k = ctx.createBufferSource(); k.buffer = tampon; k.connect(ctx.destination);
      calan = { ctx: ctx, kaynak: k, bitti: bitti }; k.onended = function () { if (calan && calan.kaynak === k) dur(); };
      return (ctx.resume ? ctx.resume() : Promise.resolve()).then(function () { k.start(); });
    }, function (e) { ctx.close(); throw e; });
  }
  function dinleDugme(veriAl) {
    var d = ui.dugme('Dinle', { tur: 'ikinci', simge: 'oynat', etiket: 'Ses özetini dinle', tikla: function () {
      if (calan) { dur(); return; }
      veriAl().then(function (v) { if (!v) throw new Error('yok'); return cal(v, function () { d.lastChild.textContent = 'Dinle'; }); }).then(function () { d.lastChild.textContent = 'Durdur'; }, function () { ui.bildir('Ses bu cihazda açılamadı.', { tur: 'uyari' }); });
    } });
    return d;
  }
  function sesKart() {
    if (!sesVar()) return null;
    var durum = el('p', { class: 'ikincil', role: 'status' }), kart = el('section', { class: 'kart' }, ui.baslik('mikrofon', 'Kendi sesinle özet (isteğe bağlı)'),
      ui.neden('Yarın hatırlamak istediğini kendine anlat, yolda dinle.', 'En çok 2 dakika. Ses yalnız bu cihazda durur: eşitlemeye, yedeğe, velinin ya da öğretmeninin özetine girmez. Yeni çanta hazırlayınca silinir.', { ad: 'Ses nerede durur?' }));
    var dugmeler = el('div', { class: 'dugmeler' });
    function ciz() {
      ui.bosalt(dugmeler);
      if (kayitci) { dugmeler.appendChild(ui.dugme('Bitir', { tur: 'ana', tikla: function () { kaydiBirak(); } })); return; }
      var var_ = !!(secim.ses || secim.sesEski);
      if (var_) dugmeler.appendChild(dinleDugme(function () { return secim.ses ? Promise.resolve(secim.ses) : V.foto.al(secim.sesEski); }));
      dugmeler.appendChild(ui.dugme(var_ ? 'Yeniden kaydet' : 'Kaydı başlat', { tur: 'ikinci', tikla: baslat }));
      if (var_) dugmeler.appendChild(ui.dugme('Sesi sil', { tur: 'sade', tikla: function () { secim.ses = null; secim.sesEski = null; durum.textContent = ''; ciz(); } }));
    }
    function baslat() {
      dur(); durum.textContent = '';
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (akis) {
        if (CM.ekran.aktif() !== 'canta' || !secim) { akis.getTracks().forEach(function (t) { t.stop(); }); return; }
        var parca = [], r = new window.MediaRecorder(akis, { audioBitsPerSecond: 32000 }), sn = 0, k = { r: r, akis: akis, iptal: false };
        r.ondataavailable = function (e) { if (e.data && e.data.size) parca.push(e.data); };
        r.onstop = function () {
          if (k.iptal || !parca.length || !secim) { if (!k.iptal) ciz(); return; }
          var o = new FileReader(); o.onload = function () { if (secim) { secim.ses = o.result; durum.textContent = 'Kaydedildi (' + sn + ' sn). Çantayı kaydedince saklanır.'; } ciz(); };
          o.readAsDataURL(new Blob(parca, { type: r.mimeType || 'audio/webm' }));
        };
        k.sayac = setInterval(function () { sn++; durum.textContent = 'Kaydediliyor · ' + sn + ' sn'; if (sn >= SES_SN) kaydiBirak(); }, 1000);
        kayitci = k; r.start(); durum.textContent = 'Kaydediliyor · 0 sn'; ciz();
      }, function () { durum.textContent = 'Mikrofona izin verilmedi; ses olmadan da hazırlayabilirsin.'; });
    }
    ciz();
    kart.appendChild(dugmeler); kart.appendChild(durum);
    return kart;
  }

  /* Kayıt sürerken, ses çalarken ya da hazırlanan çanta henüz kaydedilmemişken masa kendiliğinden yenilenmez (otoguncel.js): ses ve seçim yalnız bellektedir. */
  function kaydedilmemis() {
    if (!secim) return false;
    if (secim.ses) return true;
    var t = taslak(secim.gun), ad = function (L) { return L.map(anahtar).sort().join('|'); };
    return ad(t.ogeler) !== ad(secim.ogeler) || t.sesEski !== secim.sesEski;
  }
  var oncekiEngel = CM.otoEngel;
  CM.otoEngel = function () { return !!kayitci || !!calan || kaydedilmemis() || !!(oncekiEngel && oncekiEngel()); };

  /* ---------- hazırlama ekranı ---------- */
  function taslak(g) {
    var gun = g || hedefGun(), c = canta();
    return c && c.gun === gun ? { gun: gun, ogeler: c.ogeler.slice(), ses: null, sesEski: c.ses || null } : { gun: gun, ogeler: [], ses: null, sesEski: null };
  }
  function kaydet() {
    if (kayitci) { ui.bildir('Önce ses kaydını bitir.', { tur: 'uyari' }); return; }
    var eski = canta(), s = secim;
    if (!s.ogeler.length && !s.ses && !s.sesEski) { ui.bildir('Çantaya en az bir şey koy.', { tur: 'uyari' }); return; }
    var id = s.ses ? 'ses-' + V.kimlik() : s.sesEski, sesYok = false;
    (s.ses ? V.foto.koy(id, s.ses) : Promise.resolve(true)).then(function (ok) {
      if (!ok) { sesYok = true; id = s.sesEski || null; }
      var bitti = eski && eski.gun === s.gun && Array.isArray(eski.bitti) ? eski.bitti.filter(function (a) { return s.ogeler.some(function (o) { return anahtar(o) === a; }); }) : [];
      return yaz({ gun: s.gun, ogeler: s.ogeler.slice(), bitti: bitti, ses: id || null });
    }).then(function (tamam) {
      /* Cihaza yazılamadıysa çanta eski hâline döner, eski ses silinmez, seçim ekranda kalır. */
      if (tamam === false && V.kalici) {
        return yaz(eski).then(function () {
          if (s.ses && id && id !== s.sesEski) V.foto.sil(id);
          ui.bildir('Çanta kaydedilemedi; cihazda yer kalmamış olabilir. Yer açıp yeniden kaydet.', { tur: 'uyari' });
        });
      }
      if (sesYok) ui.bildir('Yeni ses saklanamadı (cihazda yer kalmamış olabilir); çanta ' + (id ? 'eski sesle' : 'sessiz') + ' kaydedildi.', { tur: 'uyari' });
      if (eski && eski.ses && eski.ses !== id) V.foto.sil(eski.ses);
      secim = null; CM.ekran.yenile(); window.scrollTo(0, 0);
    });
  }
  function ciz(kap) {
    if (!secim) secim = taslak();
    var G = adaylar(), kayitli = canta(), say = el('p', { class: 'ikincil', role: 'status' }), cipler = [];
    var hazir = kayitli && kayitli.gun === secim.gun;
    function sayYaz() {
      say.textContent = secim.ogeler.length + ' / ' + EN_COK + ' seçildi';
      cipler.forEach(function (x) { var v = secim.ogeler.some(function (o) { return anahtar(o) === x.a; }); x.d.setAttribute('aria-pressed', v ? 'true' : 'false'); x.d.disabled = !v && secim.ogeler.length >= EN_COK; });
    }
    var sol = el('div', { class: 'yigin genis' }), sag = el('div', { class: 'yigin genis' });
    var kart = el('section', { class: 'kart' }, ui.baslik('canta', (secim.gun === T.bugun() ? 'Bugünün' : 'Yarının') + ' çantası'), el('p', 'En çok 3 şey seç; yolda internetsiz açılır.'));
    if (hazir) { kart.appendChild(hazirSatir(kayitli)); }
    function cipYap(o, etiket) {
      var d = el('button', { type: 'button', class: 'cip', onclick: function () {
        var i = -1; secim.ogeler.forEach(function (x, j) { if (anahtar(x) === anahtar(o)) i = j; });
        if (i >= 0) secim.ogeler.splice(i, 1); else if (secim.ogeler.length < EN_COK) secim.ogeler.push(o);
        sayYaz();
      } }, etiket || o.ad);
      cipler.push({ d: d, a: anahtar(o), dosya: o.tur === 'dosya' }); return d;
    }
    G.forEach(function (g) {
      kart.appendChild(el('div', { class: 'yigin sik', role: 'group', 'aria-label': g.ad }, el('b', g.ad), el('div', { class: 'cipler' }, g.ogeler.map(function (o) { return cipYap(o); }))));
    });
    /* Kendi dosyaların: liste bu cihazdaki ayrı veritabanından gelir; çantaya yalnız kimlik ve genel "Dosya" adı yazılır (dosya adı eşitlenen kayda girmez). */
    var dosyaGrup = el('div', { class: 'yigin sik', role: 'group', 'aria-label': 'Dosyaların', hidden: true });
    kart.appendChild(dosyaGrup);
    function dosyaGrubuYaz() {
      dosyaYukle().then(function () { return CM.cantaDosya.liste(); }).then(function (L) {
        if (!dosyaGrup.isConnected) return;
        var i; for (i = cipler.length - 1; i >= 0; i--) if (cipler[i].dosya) cipler.splice(i, 1);
        ui.bosalt(dosyaGrup);
        var yok = secim.ogeler.filter(function (o) { return o.tur === 'dosya' && !L.some(function (m) { return m.id === o.ref; }); });
        if (!L.length && !yok.length) { dosyaGrup.hidden = true; sayYaz(); return; }
        dosyaGrup.hidden = false; dosyaGrup.appendChild(el('b', 'Dosyaların'));
        dosyaGrup.appendChild(el('div', { class: 'cipler' }, L.map(function (m) { return cipYap({ tur: 'dosya', ref: m.id, ad: 'Dosya' }, m.ad); }).concat(yok.map(function (o) { return cipYap(o, 'Dosya · ' + CM.cantaDosya.yokYazi(o.ref).replace('Bu dosyayı ', '').replace('Bu dosya ', '')); }))));
        sayYaz();
      }, function () { /* dosya kodu inmedi: bölüm gizli kalır */ });
    }
    dosyaGrubuYaz();
    if (!G.length) kart.appendChild(el('p', { class: 'ikincil' }, 'Tekrarın, yanlışın, notun ya da kitabın olunca burada seçersin. Şimdilik kendi sesinle özet ya da dosyanı koyabilirsin.'));
    kart.appendChild(say); sayYaz();
    kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme(hazir ? 'Çantayı güncelle' : 'Çantayı hazırla', { tur: 'ana', tikla: kaydet }),
      hazir ? ui.dugme('Çantayı boşalt', { tur: 'sade', tikla: function () { var e = canta(); yaz(null).then(function () { secim = null; CM.ekran.yenile(); ui.bildir('Çanta boşaltıldı.', { geriAl: function () { yaz(e).then(function () { secim = null; CM.ekran.yenile(); }); } }); }); } }) : null));
    sol.appendChild(kart);
    var sk = sesKart(); if (sk) sag.appendChild(sk);
    var dosyaYer = el('div', { class: 'yigin' });
    sag.appendChild(dosyaYer);
    dosyaYukle().then(function () { if (dosyaYer.isConnected) dosyaYer.appendChild(CM.cantaDosya.kart({ degisti: dosyaGrubuYaz })); }, function () {
      if (dosyaYer.isConnected) dosyaYer.appendChild(el('section', { class: 'kart sakin' }, ui.baslik('canta', 'Yanında olsun'), el('p', 'Bu bölüm şu an açılamadı. İnternete bağlanınca yeniden dene.')));
    });
    sag.appendChild(el('section', { class: 'kart sakin' }, ui.baslik('video', 'Videolar'), el('p', 'Videolar internet ister. Yolda izleyeceksen evde, videonun kendi uygulamasından indir.'), el('p', { class: 'ikincil' }, 'Kendi dosyan varsa yukarıdan ekle.')));
    kap.appendChild(el('div', { class: 'izgara iki gd-ust-hiza' }, sol, sag));
  }

  /* ---------- Bugün: çantan ---------- */
  /* Dosya satırı: gerçek ad bu cihazdaki depodan gelir (çanta kaydında yok). Dosya bu cihazda yoksa "Bu dosya eklendiği cihazda". */
  function dosyaSatiri(o, kutu) {
    var ad = el('span', 'Dosya'), yer = el('span', { class: 'ct-dosya-yer' }), li = el('li', { class: 'ct-oge' }, el('label', { class: 'ct-sec' }, kutu, el('span', el('span', { class: 'ikincil' }, 'Dosya · '), ad)), yer);
    dosyaYukle().then(function () { return CM.cantaDosya.al(o.ref); }).then(function (m) {
      if (!li.isConnected && !li.parentNode) return;
      if (!m) { ad.textContent = CM.cantaDosya.yokYazi(o.ref); return; }
      ad.textContent = m.ad;
      yer.appendChild(ui.dugme(m.tur === 'ses' ? 'Dinle' : 'Oynat', { tur: 'sade', sinif: 'kucuk', etiket: m.ad + ': ' + (m.tur === 'ses' ? 'dinle' : 'oynat'), tikla: function () { CM.cantaDosya.oynat(o.ref); } }));
    }, function () { ad.textContent = 'Bu dosya eklendiği cihazda'; });
    return li;
  }
  C.kart = function () {
    var c = C.bugunku(); if (!c) return null;
    var bitti = Array.isArray(c.bitti) ? c.bitti : [], kart = el('section', { class: 'kart vurgu b-canta', 'aria-label': 'Çantan' }, ui.baslik('canta', 'Çantan'));
    var b = V.al('baslangic', null), dun = T.ekle(T.bugun(), -1), notu = b && b.devam && b.devam[dun];
    if (notu) kart.appendChild(el('p', 'Dün yazdığın: ', el('b', '“' + notu + '”')));
    kart.appendChild(el('ul', { class: 'liste ct-liste' }, c.ogeler.map(function (o) {
      var a = anahtar(o), v = bitti.indexOf(a) >= 0;
      var kutu = el('input', { type: 'checkbox', checked: v, onchange: function () {
        var i = this.checked;
        V.degistir('destek', function (d) { if (!d.canta) return; var L = Array.isArray(d.canta.bitti) ? d.canta.bitti : []; d.canta.bitti = L.filter(function (x) { return x !== a; }).concat(i ? [a] : []); }, {});
      } });
      if (o.tur === 'dosya') return dosyaSatiri(o, kutu);
      return el('li', { class: 'ct-oge' }, el('label', { class: 'ct-sec' }, kutu, el('span', el('span', { class: 'ikincil' }, (TUR_AD[o.tur] || '') + ' · '), o.ad)),
        YER[o.tur] && CM.ekran.var(YER[o.tur][0]) ? ui.dugme('Aç', { tur: 'sade', sinif: 'kucuk', etiket: o.ad + ': aç', tikla: function () { CM.ekran.git.apply(CM.ekran, YER[o.tur]); } }) : null);
    })));
    if (c.ses) kart.appendChild(el('div', { class: 'dugmeler' }, dinleDugme(function () { return V.foto.al(c.ses); })));
    return kart;
  };
  /* Akşam ya da çalıştıktan sonra "Bugün nasıl başlayacaksın?" kartına düşen tek düğme */
  C.dugme = function () {
    var c = canta(), g = hedefGun(); if (g === T.bugun()) return null;
    return ui.dugme(c && c.gun === g ? 'Yarının çantası hazır' : 'Yarının çantasını hazırla', { tur: 'sade', simge: 'canta', tikla: function () { CM.ekran.git('canta'); } });
  };

  CM.ekran.kaydet({ kod: 'canta', ad: 'Yarının çantası', kisaAd: 'Çanta', simge: 'canta', sira: 58, grup: 'daha', bolum: 'Çalışma', ciz: ciz });
})();
