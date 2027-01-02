/* Kahyon Çalışma Masası · Videolar ekranı — video ve oynatma listesi takibi.
   videolar = [{id, baslik, adres, ders, kaynak, toplamDk, kalinanDk, izlendi, liste, eklendi, gomOnay} | {id, tur:"liste", baslik, adres, ders, kaynak, videoSay, izlenenSay, izlendi, eklendi}]
   videoKonum = {<YouTube kimliği>: {sn, sure, z, bitti?}, 'liste:<liste kimliği>': {vid, sira, say?, sn, sure, z}}  (js/ogrenci/videokonum.js)
   Dış istek yalnız tıklamayla: varsayılan dış bağlantıdır (yeni sekme). "Burada oynat" yalnız açık onaydan sonra
   youtube-nocookie.com iframe'i oluşturur; küçük resim çekilmez. Kalınan saniye DIŞ BETİK YÜKLENMEDEN okunur:
   oynatıcı (enablejsapi=1) durumunu postMessage ile bildirir; yalnız o köken ve o çerçeve dinlenir. Konum bellekte tutulur,
   oynarken en çok 10 saniyede bir, duraklatınca, sekme gizlenince ve kapanırken yazılır; oynatıcı bir dahaki sefere oradan başlar.
   Oynatıcı ileti göndermezse eski yol sürer: kapatırken "kaç dakikada kaldın?" sorulur. Video adresleri hiçbir paylaşıma girmez.
   Ekler (kalan süre ve tahmini bitiş, dakikalı not, bitince 3 satır özet): js/ogrenci/videoek.js, ekran ilk açılınca yüklenir; yüklenemezse ekran eksiz çalışır. */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, V = CM.veri, S = CM.sinav, T = ui.tarih, K = CM.videoKonum;
  var suz = { ders: '', kaynak: '', konu: '', gizleIzlenen: false, acikGrup: {} };
  function konuAdi(id) { var k = id && S.konu ? S.konu(id) : null; return k ? k.ad : null; }
  /* Video izlendi olunca, konusu biliniyorsa "şimdi bu konudan test çöz" önerisi (konusu yoksa öneri çıkmaz). */
  function testEylem(v) {
    if (!v || !v.konu || !v.ders || !CM.ekran.var('test') || !konuAdi(v.konu)) return null;
    return { ad: 'Test çöz', tikla: function () { CM.ekran.git('test', { ders: v.ders, konu: v.konu }); } };
  }
  function testCumle(v) { return testEylem(v) ? ' Şimdi bu konudan test çözebilirsin.' : ''; }
  /* Video bitince bildirimdeki tek eylem: konusu varsa "Test çöz"; yoksa isteğe bağlı "3 satır yaz" (kartta da durur). */
  function bitisEylem(v) { return testEylem(v) || (CM.videoEk && CM.videoEk.ozetPencere && !v.ozet ? { ad: '3 satır yaz', tikla: function () { CM.videoEk.ozetPencere(v.id); } } : null); }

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
    var sn = baslaSn(v);
    if (!c.yt || !c.yt.id || !sn || v.izlendi) return c.adres;
    var u = new URL(c.adres); u.searchParams.delete('start'); u.searchParams.set('t', sn + 's');
    return u.href;
  }
  /* bastan: kaldığı yeri yok say. Liste kaydında kalınan video (vid) ve saniyesiyle açılır. */
  function gomAdresi(v, bastan) {
    var c = adresCoz(v.adres); if (!c || !c.yt) return null;
    var koken = window.location.origin;
    if (c.yt.id) return K.gomAdresi(c.yt, { sn: bastan ? 0 : baslaSn(v), koken: koken });
    var k = konumAl(konumAnahtar(v));
    return K.gomAdresi(c.yt, { vid: k ? k.vid : null, sn: k && !bastan ? K.baslangic(k) : 0, koken: koken });
  }

  /* ---------- kalınan yer (videoKonum) ---------- */
  function konumAnahtar(v) {
    var c = adresCoz(v.adres); if (!c || !c.yt) return null;
    return c.yt.id && !listeMi(v) ? c.yt.id : (c.yt.liste ? 'liste:' + c.yt.liste : null);
  }
  function konumAl(a) { return a ? K.oku((V.al('videoKonum', {}) || {})[a]) : null; }
  /* Sürdürme saniyesi: oynatıcının yazdığı konum; yoksa elle yazılan dakika. İzlendi işaretliyse baştan. */
  function baslaSn(v) {
    if (v.izlendi) return 0;
    var k = konumAl(konumAnahtar(v));
    return k ? K.baslangic(k) : Math.max(0, Math.round((+v.kalinanDk || 0) * 60));
  }
  /* Dakikayı elle değiştirince ya da izlendi işaretini oynatınca konum da aynı şeyi söylesin (yalnız tek video). */
  function konumElle(v, dk, bitti) {
    var a = konumAnahtar(v); if (!a || a.indexOf('liste:') === 0) return Promise.resolve();
    var e = konumAl(a); dk = Math.max(0, Math.round(+dk || 0)); bitti = !!bitti;
    if (!e && !dk && !bitti) return Promise.resolve();
    if (e && e.bitti === bitti && Math.floor(e.sn / 60) === dk) return Promise.resolve();
    var sure = e && e.sure ? e.sure : (v.toplamDk ? v.toplamDk * 60 : 0);
    var k = K.kayitYap({ sn: bitti && sure ? sure : dk * 60, sure: sure, bitti: bitti, elle: true });
    return V.degistir('videoKonum', function (o) { o[a] = k; }, {});
  }

  function dersAd(kod) { return kod ? (S.dersAd(kod) || 'Ders') : null; }
  function oran(v) {
    if (v.izlendi) return 1;
    var k = konumAl(konumAnahtar(v));
    if (k && k.sure) return K.oran(k);
    return v.toplamDk > 0 ? Math.min(1, (v.kalinanDk || 0) / v.toplamDk) : 0;
  }
  function guncelle(id, fn, k) {      // k: penceresinde düzeltilen video (öbür sekmede silinmişse geri konur)
    return V.degistir('videolar', function (L) { V.yoksaKoy(L, k); L.forEach(function (x) { if (x.id === id) fn(x); }); }, []);
  }
  function gomIzinli() { return ((V.al('profil', null) || {}).program || '') !== 'lgs'; }

  /* ---------- oynatma listesi ---------- */
  /* Oynatma listesi tek kayıttır: {tur:'liste', baslik (liste adı), adres (YouTube list=…), videoSay|null, izlenenSay}.
     Masa YouTube'a kendiliğinden bağlanmadığı için listenin içindeki videolar çekilmez; öğrenci kaçıncı videoda olduğunu sayaçla tutar. */
  function listeMi(v) { return v && v.tur === 'liste'; }
  function listeAdresi(v) { var c = adresCoz(v.adres); return c && c.yt && c.yt.liste ? 'https://www.youtube.com/playlist?list=' + c.yt.liste : (c ? c.adres : v.adres); }
  function kaynakAd(v) { return v && v.kaynak ? v.kaynak : null; }

  /* Bir metindeki bütün YouTube video bağlantıları (sırası korunur, tekrarlar atılır) + oynatma listesi bağlantıları. */
  function bagCikar(metin) {
    var parcalar = String(metin || '').match(/(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be|youtube-nocookie\.com)\/[^\s<>"'”“]+/gi) || [];
    var videolar = [], listeler = [], gorulen = {};
    parcalar.forEach(function (p) {
      var c = adresCoz(p.replace(/[),.;!?]+$/, ''));
      if (!c || !c.yt) return;
      if (c.yt.id) { if (!gorulen[c.yt.id]) { gorulen[c.yt.id] = true; videolar.push({ id: c.yt.id, adres: 'https://www.youtube.com/watch?v=' + c.yt.id }); } }
      else if (c.yt.liste && listeler.indexOf(c.yt.liste) < 0) listeler.push(c.yt.liste);
    });
    return { videolar: videolar, listeler: listeler };
  }
  function ytKimlik(adres) { var c = adresCoz(adres); return c && c.yt ? (c.yt.id || null) : null; }

  /* ---------- ekle / düzelt ---------- */
  /* Üç yol: tek video · oynatma listesi (tek kayıt, sayaçla) · çok bağlantı (yapıştırılan metindeki bütün videolar, başlıklar kendiliğinden). */
  function videoPencere(v, ilkMod) {
    var L = V.al('videolar', []) || [];
    var dersler = S.dersler().map(function (d) { return { deger: d.kod, ad: d.ad }; });
    if (v && v.ders && !dersler.some(function (d) { return d.deger === v.ders; })) dersler.push({ deger: v.ders, ad: dersAd(v.ders) });
    var listeler = [], kaynaklar = [];
    L.forEach(function (x) {
      if (x.liste && !listeMi(x) && listeler.indexOf(x.liste) < 0) listeler.push(x.liste);
      if (x.kaynak && kaynaklar.indexOf(x.kaynak) < 0) kaynaklar.push(x.kaynak);
    });
    var mod = v ? (listeMi(v) ? 'liste' : 'tek') : (ilkMod || 'tek');

    /* ortak alanlar */
    var ders = ui.secim({ secenekler: dersler, bosAd: 'Ders belirtmeden', secili: v ? (v.ders || '') : (suz.ders || '') });
    var konuSel = CM.takip && CM.takip.konuSecim ? CM.takip.konuSecim(ders.value || '', v && v.konu ? v.konu : '') : null;
    ders.addEventListener('change', function () { if (konuSel) konuSel.dersDegisti(ders.value || ''); });
    var kdl = ui.kimlik('vk');
    var kaynak = ui.girdi({ en: 60, deger: v ? (v.kaynak || '') : '', yer: 'ör. kanal ya da hoca adı', list: kdl });
    var kaynakDl = el('datalist', { id: kdl }, kaynaklar.map(function (x) { return el('option', { value: x }); }));
    var dlId = ui.kimlik('vl');
    var listeDl = el('datalist', { id: dlId }, listeler.map(function (x) { return el('option', { value: x }); }));

    /* tek video */
    var baslik = ui.girdi({ en: 120, deger: v && !listeMi(v) ? v.baslik : '', yer: 'Boş kalabilir' });
    var adres = ui.girdi({ tur: 'url', en: 500, deger: v && !listeMi(v) ? v.adres : '', yer: 'https://…', inputmode: 'url', autocomplete: 'off' });
    var toplam = ui.girdi({ tur: 'number', inputmode: 'numeric', min: 1, max: 6000, deger: v && v.toplamDk ? v.toplamDk : '', yer: 'ör. 45' });
    var liste = ui.girdi({ en: 60, deger: v && !listeMi(v) ? (v.liste || '') : '', yer: 'ör. Geometri kampı', list: dlId });
    var adresNot = el('p', { class: 'ikincil vd-not', hidden: '' });

    /* oynatma listesi */
    var lAdres = ui.girdi({ tur: 'url', en: 500, deger: v && listeMi(v) ? v.adres : '', yer: 'Liste bağlantısı', inputmode: 'url', autocomplete: 'off' });
    var lAd = ui.girdi({ en: 80, deger: v && listeMi(v) ? v.baslik : '', yer: 'ör. ' + S.ornekDers() });
    var lSay = ui.girdi({ tur: 'number', inputmode: 'numeric', min: 1, max: 2000, deger: v && v.videoSay ? v.videoSay : '', yer: 'ör. 100' });
    var lIzl = ui.sayiAlani({ deger: v && listeMi(v) ? (v.izlenenSay || 0) : 0, min: 0, max: 2000, adim: 1, etiket: 'İzlediğin video', birim: 'video' });

    /* çok bağlantı */
    var tAlan = ui.metinAlani({ satir: 6, en: 60000, yer: 'Bağlantıları yapıştır; YouTube bağlantıları metnin içinden ayıklanır.' });
    var tAd = ui.girdi({ en: 60, yer: 'ör. ' + S.ornekDers() + ' kampı', list: dlId });
    var tSonuc = el('p', { class: 'ikincil rakam', role: 'status' });
    var bulunan = { videolar: [], listeler: [] };
    function tSay() {
      bulunan = bagCikar(tAlan.value);
      var var0 = {}; L.forEach(function (x) { var k = ytKimlik(x.adres); if (k) var0[k] = true; });
      var yeni = bulunan.videolar.filter(function (x) { return !var0[x.id]; }).length, eski = bulunan.videolar.length - yeni;
      tSonuc.textContent = !tAlan.value.trim() ? '' : (bulunan.videolar.length ? yeni + ' yeni video bulundu' + (eski ? ' · ' + eski + ' tanesi zaten ekli, atlanacak' : '') : 'YouTube video bağlantısı bulunamadı.')
        + (bulunan.listeler.length ? ' · ' + bulunan.listeler.length + ' oynatma listesi bağlantısı da var; onu “Oynatma listesi” ile ekle.' : '');
    }
    tAlan.addEventListener('input', tSay);

    /* tek video bağlantısı bir oynatma listesiyse yol göster */
    function adresDenetle() {
      var c = adresCoz(adres.value);
      if (c && c.yt && !c.yt.id && c.yt.liste) { adresNot.hidden = false; adresNot.textContent = 'Bu bir liste bağlantısı. Tek seferde eklemek için yukarıdan “Oynatma listesi”ni seç.'; }
      else if (c && c.yt && c.yt.id && c.yt.liste) { adresNot.hidden = false; adresNot.textContent = 'Video bir listenin içinde; yalnız bu videoyu ekliyorsun. Tamamı için “Oynatma listesi”ni seç.'; }
      else adresNot.hidden = true;
    }
    adres.addEventListener('input', adresDenetle); adresDenetle();

    var hata = el('p', { class: 'uyari-satir', role: 'alert' });
    var govde = el('div', { class: 'yigin' });
    var modSec = v ? null : ui.cipSecim({
      etiket: 'Ne ekliyorsun?', secili: mod,
      secenekler: [{ deger: 'tek', ad: 'Tek video' }, { deger: 'liste', ad: 'Oynatma listesi' }, { deger: 'toplu', ad: 'Çok bağlantı' }],
      degisti: function (m) {
        if (m === 'liste' && !lAdres.value.trim() && adresCoz(adres.value) && (adresCoz(adres.value).yt || {}).liste) lAdres.value = adres.value;
        mod = m; hata.textContent = ''; ciz2();
      }
    });
    function ortak() {
      return el('div', { class: 'yigin' }, el('div', { class: 'form-izgara izgara-basta' }, ui.alan('Ders', ders), ui.alan('Kaynak', el('div', kaynak, kaynakDl), { ipucu: 'İsteğe bağlı; yayınevi, hoca ya da kanal. Videolarını kaynağa göre süzebilirsin.' })),
        konuSel ? ui.alan('Konu (isteğe bağlı)', konuSel, { ipucu: 'Önce ders seç. Konuyu yazarsan Konular ekranında bu videoya tek dokunuşla gelirsin.' }) : null);
    }
    function ciz2() {
      while (govde.firstChild) govde.removeChild(govde.firstChild);
      if (mod === 'tek') {
        govde.appendChild(ui.alan('Bağlantı', adres, { ipucu: 'YouTube ya da https ile başlayan herhangi bir adres. Adres yalnız senin cihazlarında durur.' }));
        govde.appendChild(adresNot);
        govde.appendChild(ui.alan('Başlık', baslik));
        govde.appendChild(ortak());
        govde.appendChild(el('div', { class: 'form-izgara' },
          ui.alan('Liste adı', el('div', liste, listeDl), { ipucu: 'İsteğe bağlı; aynı adı yazdığın videolar bir arada durur.' }),
          ui.alan('Toplam süre (dakika)', toplam, { ipucu: 'İsteğe bağlı; yazarsan ilerleme çubuğu çıkar.' })));
      } else if (mod === 'liste') {
        govde.appendChild(ui.alan('Oynatma listesi bağlantısı', lAdres, { ipucu: 'YouTube’da listeyi aç, adres çubuğundaki ya da “Paylaş”taki bağlantıyı kopyala (içinde list= olur).' }));
        govde.appendChild(ui.alan('Liste adı', lAd));
        govde.appendChild(ortak());
        govde.appendChild(el('div', { class: 'form-izgara' },
          ui.alan('Listede kaç video var?', lSay, { ipucu: 'İsteğe bağlı; YouTube’da listenin başında yazar. Yazarsan ilerleme çubuğu çıkar.' }),
          ui.alan('Şimdiye kadar izlediğin', lIzl)));
      } else {
        govde.appendChild(ui.alan('Bağlantılar', tAlan, { ipucu: 'Bir mesajdan, nottan ya da listeden kopyaladığın metni olduğu gibi yapıştırabilirsin.' }));
        govde.appendChild(tSonuc);
        govde.appendChild(ui.alan('Liste adı', el('div', tAd, listeDl), { ipucu: 'Videolar bu adla bir arada durur ve sırayla adlanır: “' + S.ornekDers() + ' kampı · 1”, “· 2”… Sonra istediğini tek tek düzeltebilirsin.' }));
        govde.appendChild(ortak());
        tSay();
      }
      govde.appendChild(hata);
    }
    ciz2();

    function kaydet() {
      var kd = kaynak.value.trim() || null, dr = ders.value || null, kn = dr && konuSel ? konuSel.al() : null;
      if (mod === 'liste') {
        var c = adresCoz(lAdres.value), ad = lAd.value.trim(), sy = lSay.value.trim() ? Math.round(+lSay.value) : null, iz = lIzl.al();
        if (!c || !c.yt || !c.yt.liste) { hata.textContent = 'YouTube oynatma listesi bağlantısı içinde “list=” olmalı (ör. youtube.com/playlist?list=…).'; lAdres.focus(); return false; }
        if (!ad) { hata.textContent = 'Listeye bir ad ver; ör. “' + S.ornekDers() + ' · hoca adı”.'; lAd.focus(); return false; }
        if (sy != null && (!isFinite(sy) || sy < 1 || sy > 2000)) { hata.textContent = 'Video sayısı 1 ile 2000 arasında olmalı; bilmiyorsan boş bırak.'; lSay.focus(); return false; }
        if (sy && iz > sy) iz = sy;
        var isL = v ? guncelle(v.id, function (x) { x.baslik = ad; x.adres = c.adres; x.ders = dr; x.konu = kn; x.kaynak = kd; x.videoSay = sy; x.izlenenSay = iz; x.izlendi = !!(sy && iz >= sy); }, v)
          : V.degistir('videolar', function (D) { D.push({ id: V.kimlik(), tur: 'liste', baslik: ad, adres: c.adres, ders: dr, konu: kn, kaynak: kd, videoSay: sy, izlenenSay: iz, izlendi: !!(sy && iz >= sy), liste: null, eklendi: T.bugun() }); }, []);
        return isL.then(function () { ui.bildir(v ? 'Liste düzeltildi.' : 'Oynatma listesi eklendi.'); CM.ekran.yenile(); });
      }
      if (mod === 'toplu') {
        tSay();
        var lad = tAd.value.trim();
        var var0 = {}; L.forEach(function (x) { var k = ytKimlik(x.adres); if (k) var0[k] = true; });
        var yeni = bulunan.videolar.filter(function (x) { return !var0[x.id]; });
        if (!yeni.length) { hata.textContent = bulunan.videolar.length ? 'Bu videoların hepsi zaten ekli.' : 'Yapıştırdığın metinde YouTube video bağlantısı bulunamadı.'; tAlan.focus(); return false; }
        if (yeni.length > 500) { hata.textContent = 'Bir seferde en çok 500 video eklenir; bağlantıları ikiye böl.'; return false; }
        if (!lad) { hata.textContent = 'Videolar sırayla adlansın diye bir liste adı yaz; ör. “' + S.ornekDers() + ' kampı”.'; tAd.focus(); return false; }
        var bas = L.filter(function (x) { return x.liste === lad && !listeMi(x); }).length;
        return V.degistir('videolar', function (D) {
          yeni.forEach(function (x, i) { D.push({ id: V.kimlik(), baslik: lad + ' · ' + (bas + i + 1), adres: x.adres, ders: dr, konu: kn, kaynak: kd, toplamDk: null, kalinanDk: 0, izlendi: false, liste: lad, eklendi: T.bugun() }); });
        }, []).then(function () { ui.bildir(yeni.length + '\u00a0video “' + lad + '” listesine eklendi.'); CM.ekran.yenile(); });
      }
      var c2 = adresCoz(adres.value), td = toplam.value.trim() ? Math.round(+toplam.value) : null, la = liste.value.trim() || null;
      if (!c2) { hata.textContent = 'Bağlantı https ile başlayan geçerli bir adres olmalı (ör. https://www.youtube.com/watch?v=…).'; adres.focus(); return false; }
      if (td != null && (!isFinite(td) || td < 1 || td > 6000)) { hata.textContent = 'Toplam süre 1 ile 6000 dakika arasında olmalı; bilmiyorsan boş bırak.'; toplam.focus(); return false; }
      /* başlık boşsa kendiliğinden: "Liste adı · sıra" ya da "Ders videosu" */
      var b = baslik.value.trim();
      if (!b) {
        if (la) b = la + ' · ' + (L.filter(function (x) { return x.liste === la && !listeMi(x) && (!v || x.id !== v.id); }).length + 1);
        else b = (dr ? dersAd(dr) + ' videosu' : 'Video') + (kd ? ' · ' + kd : '');
      }
      var is;
      if (v) is = guncelle(v.id, function (x) { x.baslik = b; x.adres = c2.adres; x.ders = dr; x.konu = kn; x.kaynak = kd; x.toplamDk = td; x.liste = la; if (td && x.kalinanDk > td) x.kalinanDk = td; }, v);
      else is = V.degistir('videolar', function (D) { D.push({ id: V.kimlik(), baslik: b, adres: c2.adres, ders: dr, konu: kn, kaynak: kd, toplamDk: td, kalinanDk: 0, izlendi: false, liste: la, eklendi: T.bugun() }); }, []);
      return is.then(function () { ui.bildir(v ? 'Video düzeltildi.' : 'Video eklendi.'); CM.ekran.yenile(); });
    }
    function sil() {
      var sira = L.map(function (x) { return x.id; }).indexOf(v.id), eski = v;
      return V.degistir('videolar', function (D) { var i = D.map(function (x) { return x.id; }).indexOf(eski.id); if (i >= 0) D.splice(i, 1); }, []).then(function () {
        CM.ekran.yenile();
        ui.bildir(listeMi(eski) ? 'Liste silindi.' : 'Video silindi.', { geriAl: function () { V.degistir('videolar', function (D) { D.splice(Math.min(Math.max(sira, 0), D.length), 0, eski); }, []).then(function () { CM.ekran.yenile(); }); } });
      });
    }
    ui.pencere({
      baslik: v ? (listeMi(v) ? 'Listeyi düzelt' : 'Videoyu düzelt') : 'Video ekle',
      icerik: el('div', { class: 'yigin' }, modSec ? ui.alan('Ne ekliyorsun?', modSec) : null, govde),
      eylemler: (v ? [{ ad: 'Sil', tur: 'sade', tikla: sil }] : []).concat([{ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: kaydet }])
    });
  }
  /* Grubun tamamını sil (toplu eklenen listeler için) */
  function grubuSil(ad) {
    var L = V.al('videolar', []) || [], n = L.filter(function (x) { return x.liste === ad && !listeMi(x); }).length;
    ui.pencere({
      baslik: '“' + ad + '” silinsin mi?',
      icerik: el('p', null, 'Bu listedeki ' + n + '\u00a0video silinir. Hemen ardından “Geri al” ile geri getirebilirsin.'),
      eylemler: [{ ad: 'Vazgeç' }, { ad: 'Listeyi sil', tur: 'ana', tikla: function () {
        var eski, sonra;
        return V.degistir('videolar', function (D) { eski = JSON.parse(JSON.stringify(D)); for (var i = D.length - 1; i >= 0; i--) if (D[i].liste === ad && !listeMi(D[i])) D.splice(i, 1); sonra = JSON.parse(JSON.stringify(D)); }, []).then(function () {
          CM.ekran.yenile();
          ui.bildir(n + '\u00a0video silindi.', { geriAl: function () { V.farkiKoy('videolar', sonra, eski).then(function () { CM.ekran.yenile(); }); } });
        });
      } }]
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
      return guncelle(v.id, function (x) { x.kalinanDk = yeni; x.izlendi = tamam; }).then(function () { return konumElle(v, yeni, tamam); }).then(function () {
        var te = tamam ? bitisEylem(v) : null;
        ui.bildir(tamam ? 'Video izlendi olarak işaretlendi.' + testCumle(v) : yeni + '. dakikada kaldığın yazıldı.', te ? { eylem: te } : undefined);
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
        CM.bugun && CM.bugun.sureEkle ? el('p', { class: 'ikincil' }, 'İşaretlersen kayıttan sonra süre penceresi açılır; dakikayı orada düzeltebilirsin.') : null),
      eylemler: [{ ad: oynaticidan ? 'Değiştirme' : 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: kaydet }]
    });
  }

  /* ---------- gömülü oynatıcı ---------- */
  var acikOynatici = false;                                      // aynı anda tek oynatıcı
  function oynat(v) {
    if (acikOynatici) return;
    var c = adresCoz(v.adres), adres = gomAdresi(v); if (!c || !adres) return;
    var lAnahtar = konumAnahtar(v); if (!lAnahtar || lAnahtar.indexOf('liste:') !== 0) lAnahtar = null;
    var ilkSn = lAnahtar ? (function () { var k = konumAl(lAnahtar); return k && k.vid ? K.baslangic(k) : 0; })() : baslaSn(v);
    var cerceve = el('iframe', {
      class: 'vd-cerceve', src: adres, title: v.baslik + ' (YouTube oynatıcısı)', allow: 'autoplay; fullscreen; picture-in-picture; encrypted-media',
      referrerpolicy: 'strict-origin-when-cross-origin', loading: 'eager', allowfullscreen: 'allowfullscreen'
    });
    /* Konum izleyici: tek 'message' dinleyicisi, tek 10 sn'lik zamanlayıcı; ikisi de kapanınca kaldırılır. */
    var d = K.durumYeni(), kimlik = 'cm' + Date.now().toString(36), bekleyen = {}, gecti = false, yazildi = false, canli = false, deneme = 0, dinleZaman = null, kapandi = false;
    function topla() {
      if (!d.vid || d.sn === null || !d.kirli) return;
      d.kirli = false;
      var z = new Date().toISOString(), k = K.kayitYap({ sn: d.sn, sure: d.sure, z: z });
      if (k) bekleyen[d.vid] = k;
      if (lAnahtar && (k || gecti)) bekleyen[lAnahtar] = K.kayitYap({ sn: d.sn, sure: d.sure, z: z, vid: d.vid, sira: d.sira === null ? undefined : d.sira, say: d.say, elle: true });
    }
    function yaz() {
      topla();
      var ks = Object.keys(bekleyen), b = bekleyen;
      if (!ks.length) return Promise.resolve();
      bekleyen = {}; yazildi = true;
      return V.degistir('videoKonum', function (o) { ks.forEach(function (a) { if (b[a]) o[a] = b[a]; }); }, {}).catch(function () { /* yok say: bir sonraki yazım dener */ });
    }
    function ileti(ev) {
      if (ev.origin !== K.KOK || !cerceve.contentWindow || ev.source !== cerceve.contentWindow) return;
      var i = K.iletiCoz(ev.data); if (!i) return;
      canli = true;
      var r = K.ilerlet(d, i, Date.now());
      CM.videoOynuyorZaman = d.oynuyor ? Date.now() : (CM.videoOynuyorZaman || 0);   // eşitleme ve kilit: video oynarken masa etkin sayılır
      if (r.onceki) { var ko = K.kayitYap(r.onceki); if (ko) bekleyen[r.onceki.vid] = ko; gecti = true; }
      if (r.kaydet) yaz();
    }
    function gonder(o) { try { if (cerceve.contentWindow) cerceve.contentWindow.postMessage(JSON.stringify(o), K.KOK); } catch (e) { /* yok say */ } }
    function dinle() { gonder({ event: 'listening', id: kimlik, channel: 'widget' }); }
    function yuklendi() {
      if (kapandi) return;
      canli = false; deneme = 0; clearInterval(dinleZaman); dinle();
      dinleZaman = setInterval(function () { if (canli || ++deneme > 20) { clearInterval(dinleZaman); dinleZaman = null; return; } dinle(); }, 500);
    }
    function gizlendi() { if (document.hidden) yaz(); }
    var zaman = setInterval(function () { if (d.kirli) yaz(); }, K.ARALIK);
    cerceve.addEventListener('load', yuklendi);
    window.addEventListener('message', ileti);
    document.addEventListener('visibilitychange', gizlendi);
    window.addEventListener('pagehide', yaz);
    acikOynatici = true;

    function bastan() {
      bekleyen = {}; d.kirli = false;
      if (canli) { gonder({ event: 'command', func: 'seekTo', args: [0, true], id: kimlik, channel: 'widget' }); gonder({ event: 'command', func: 'playVideo', args: [], id: kimlik, channel: 'widget' }); }
      else cerceve.src = lAnahtar && d.vid ? K.gomAdresi({ id: d.vid, liste: c.yt.liste }, { sn: 0, koken: window.location.origin }) : gomAdresi(v, true);
      bastanDugme.hidden = true;
    }
    var bastanDugme = el('button', { type: 'button', class: 'dugme sade kucuk vd-bastan', hidden: !ilkSn, onclick: bastan }, 'Baştan başlat');
    var p = ui.pencere({
      baslik: v.baslik, genis: true,
      icerik: el('div', { class: 'yigin' },
        el('div', { class: 'vd-oynatici' }, cerceve),
        el('div', { class: 'vd-oyn-alt' },
          el('p', { class: 'ikincil' }, (ilkSn ? K.sureYaz(ilkSn) + '’' + K.ek(ilkSn) + 'n sürüyor. ' : '') + 'Kaldığın yer kendiliğinden yazılır; yazılamazsa kapatınca sorarız.'),
          bastanDugme)),
      eylemler: [{ ad: 'Kapat', tur: 'ana' }]
    });
    p.bitti.then(function () {
      kapandi = true; acikOynatici = false;
      clearInterval(zaman); clearInterval(dinleZaman);
      window.removeEventListener('message', ileti);
      document.removeEventListener('visibilitychange', gizlendi);
      window.removeEventListener('pagehide', yaz);
      cerceve.removeEventListener('load', yuklendi);
      if (d.oynuyor && d.sonMs) d.oynamaMs += Math.min(Math.max(0, Date.now() - d.sonMs), 5000);
      cerceve.src = 'about:blank';
      yaz().then(function () { oynaticiKapandi(v, d, lAnahtar, yazildi); });
    });
  }
  /* Oynatıcı kapandı: konum okunabildiyse kayıt sessizce güncellenir; okunamadıysa eski soru sorulur. */
  function oynaticiKapandi(v, d, lAnahtar, yazildi) {
    var guncel = (V.al('videolar', []) || []).filter(function (x) { return x.id === v.id; })[0];
    if (!guncel) return;
    if (!d.aldi || d.sn === null || !d.vid) {
      setTimeout(function () { if (listeMi(guncel)) listeIlerle(guncel); else durduPencere(guncel, true); }, 60);
      return;
    }
    var k = yazildi ? konumAl(konumAnahtar(guncel)) : null, dk = Math.round(d.oynamaMs / 60000), is = Promise.resolve(), metin = null;
    if (!yazildi) { /* konum değişmedi (ör. açıp hemen kapattı): kayıt aynen kalır */ }
    else if (listeMi(guncel)) {
      is = guncelle(guncel.id, function (x) {
        if (k && k.sira !== null) { var n = k.sira + (k.bitti ? 1 : 0); if (n > (x.izlenenSay || 0)) x.izlenenSay = x.videoSay ? Math.min(n, x.videoSay) : n; }
        if (!x.videoSay && d.say && d.say < 200) x.videoSay = d.say;       // YouTube gömülü listede en çok 200 video bildirir
        x.izlendi = !!(x.videoSay && (x.izlenenSay || 0) >= x.videoSay);
      });
      if (k) metin = K.etiket(k).replace(/ kaldın$/, ' kaldığın yazıldı') + '.';
    } else if (k && !lAnahtar) {
      is = guncelle(guncel.id, function (x) {
        x.kalinanDk = Math.floor(k.sn / 60);
        if (!x.toplamDk && k.sure) x.toplamDk = Math.max(1, Math.ceil(k.sure / 60));
        if (x.toplamDk && x.kalinanDk > x.toplamDk) x.kalinanDk = x.toplamDk;
        if (k.bitti) x.izlendi = true;
      });
      metin = k.bitti ? 'Video izlendi olarak işaretlendi.' : (k.sn >= K.EN_AZ ? K.sureYaz(k.sn) + '’' + K.ek(k.sn) + ' kaldığın yazıldı.' : null);
    } else if (k) metin = K.etiket(k).replace(/ kaldın$/, ' kaldığın yazıldı') + '.';
    is.then(function () {
      CM.ekran.yenile();
      var ekle = dk >= 1 && CM.bugun && CM.bugun.sureEkle;
      if (!metin && !ekle) return;
      var yeniG = (V.al('videolar', []) || []).filter(function (x) { return x.id === guncel.id; })[0] || guncel;
      var bitti = !listeMi(yeniG) && yeniG.izlendi && !guncel.izlendi, te = bitti ? bitisEylem(yeniG) : null;
      ui.bildir((metin || (dk + '\u00a0dakika izledin.')) + (te ? testCumle(yeniG) : ''), te ? { eylem: te, sure: 12000 } : (ekle ? { eylem: { ad: 'Süreyi bugüne ekle', tikla: function () { CM.bugun.sureEkle({ ders: guncel.ders || '', dk: Math.min(600, dk), bitince: function () { CM.ekran.yenile(); } }); } } } : undefined));
    });
  }
  /* Veri tasarrufu (madde 12): mobil veride ya da bağlantı türü bilinmezken oynatıcı açılmadan önce sorulur. */
  function buradaOynat(v) {
    if (CM.ag && CM.ag.izin() !== 'evet') { CM.ag.onayIste('video').then(function (e) { if (e) buradaOynatAsil(v); }); return; }
    buradaOynatAsil(v);
  }
  function buradaOynatAsil(v) {
    var ayar = V.al('ayarlar', {}) || {};
    if (ayar.videoGomOnay || v.gomOnay) { oynat(v); return; }
    var sorma = el('input', { type: 'checkbox', class: 'vd-kutu' });
    ui.pencere({
      baslik: 'Video burada oynatılsın mı?',
      icerik: el('div', { class: 'yigin' },
        ui.bilgi('Bu video YouTube’dan yüklenir; YouTube bu sırada cihazınla bağlantı kurar.', 'uyari'),
        ui.neden('Onaylarsan yalnız bu oynatıcı YouTube’a bağlanır; istemezsen yeni sekmede aç.', 'Masadayım kendiliğinden YouTube’a bağlanmaz.', { ad: 'Neden soruyoruz?' }),
        el('label', { class: 'vd-onay' }, sorma, el('span', 'Öbür videolarda bir daha sorma'))),
      eylemler: [{ ad: 'Vazgeç' }, { ad: 'Burada oynat', tur: 'ana', tikla: function () {
        var is = sorma.checked ? V.degistir('ayarlar', function (a) { a.videoGomOnay = true; }, {}) : guncelle(v.id, function (x) { x.gomOnay = true; });
        return is.then(function () { setTimeout(function () { oynat(v); }, 60); });
      } }]
    });
  }

  /* ---------- oynatma listesi: kaç video izlendi ---------- */
  function izlenenKoy(v, n) {
    var en = v.videoSay || 2000; n = Math.max(0, Math.min(en, Math.round(+n) || 0));
    return guncelle(v.id, function (x) { x.izlenenSay = n; x.izlendi = !!(x.videoSay && n >= x.videoSay); });
  }
  function listeIlerle(v) {
    var say = ui.sayiAlani({ deger: v.izlenenSay || 0, min: 0, max: v.videoSay || 2000, adim: 1, etiket: 'İzlediğin video', birim: v.videoSay ? '/ ' + v.videoSay : 'video' });
    ui.pencere({
      baslik: 'Kaç video izledin?',
      icerik: el('div', { class: 'yigin' },
        el('p', { class: 'ikincil' }, v.baslik),
        ui.alan('Bu listede bitirdiğin video sayısı', say, { ipucu: 'Bir dahaki sefere ' + '“sıradaki video” buna göre gösterilir.' })),
      eylemler: [{ ad: 'Değiştirme' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
        return izlenenKoy(v, say.al()).then(function () { ui.bildir('Kaydedildi.'); CM.ekran.yenile(); });
      } }]
    });
  }
  function listeKart(v) {
    var n = v.izlenenSay || 0, top = v.videoSay || 0, c = adresCoz(v.adres);
    var meta = [dersAd(v.ders), konuAdi(v.konu), kaynakAd(v)].filter(Boolean).join(' · ');
    var durum = top ? (n >= top ? 'Listenin hepsini izledin' : n + ' / ' + top + '\u00a0video izlendi · sıradaki ' + (n + 1) + '. video') : (n ? n + '\u00a0video izlendi · sıradaki ' + (n + 1) + '. video' : 'Henüz başlamadın');
    var cubuk = top ? ui.cubuk(Math.min(1, n / top), { etiket: v.baslik + ' ilerlemesi', sinif: 'vd-ince' }) : null;
    var lk = konumAl(konumAnahtar(v)), lEtiket = lk && !v.izlendi ? K.etiket(lk) : null;
    var say = ui.sayiAlani({
      deger: n, min: 0, max: top || 2000, adim: 1, etiket: 'İzlediğin video', birim: top ? '/ ' + top : 'video',
      degisti: function (yeni) { izlenenKoy(v, yeni).then(function () { CM.ekran.yenile(); }); }
    });
    var kart = el('article', { class: 'vd-kart vd-liste' + (v.izlendi ? ' vd-bitti' : '') },
      el('div', { class: 'vd-ust' },
        el('span', { class: 'vd-liste-simge', 'aria-hidden': 'true' }, ui.simge('video', { boyut: 20 })),
        el('div', { class: 'vd-govde' }, el('h3', { class: 'vd-baslik' }, v.baslik),
          el('span', { class: 'ikincil vd-meta rakam' }, ['Oynatma listesi', meta].filter(Boolean).join(' · '))),
        ui.dugme('', { tur: 'sade', sinif: 'simgeli', simge: 'kalem', etiket: v.baslik + ': düzelt ya da sil', tikla: function () { videoPencere(v); } })),
      cubuk,
      el('p', { class: 'vd-durum rakam' }, durum),
      lEtiket ? el('p', { class: 'vd-konum rakam' }, lEtiket) : null,
      v.izlendi ? null : el('div', { class: 'vd-kalinan' }, el('span', { class: 'ikincil' }, 'İzlediğin video'), say,
        ui.dugme('Bir video bitirdim', { sinif: 'kucuk', simge: 'tik', tikla: function () { izlenenKoy(v, n + 1).then(function () { ui.bildir((n + 1) + '. video bitti.'); CM.ekran.yenile(); }); } })),
      el('div', { class: 'dugmeler' },
        el('a', { class: 'dugme ' + (v.izlendi ? 'ikinci' : 'ana') + ' kucuk vd-devam', href: listeAdresi(v), target: '_blank', rel: 'noopener noreferrer' },
          ui.simge('baglanti', { boyut: 18 }), 'Listeyi aç', el('span', { class: 'gizli' }, ' (dış bağlantı, yeni sekmede açılır)')),
        c && c.yt && gomIzinli() ? ui.dugme('Burada oynat', { sinif: 'kucuk', simge: 'oynat', tikla: function () { buradaOynat(v); } }) : null));
    return kart;
  }

  /* ---------- video kartı ---------- */
  function videoKart(v) {
    var c = adresCoz(v.adres), yt = c && c.yt, o = oran(v), devam = devamAdresi(v), ka = konumAnahtar(v);
    /* Kalınan yer etiketi: oynatıcıdan okunan konum varsa "12:34’te kaldın"; bitmişse sade "İzlendi". */
    function etiketYaz() { if (v.izlendi) return 'İzlendi'; var k = konumAl(ka); return k ? K.etiket(k) : null; }
    function metaYaz() {
      var kal = etiketYaz() && !v.izlendi;                       // etiket varken dakika iki kez yazılmaz
      return [dersAd(v.ders), konuAdi(v.konu), kaynakAd(v), v.toplamDk ? (v.izlendi || kal ? T.dkYaz(v.toplamDk) : (v.kalinanDk || 0) + ' / ' + v.toplamDk + '\u00a0dk') : (v.kalinanDk && !kal ? v.kalinanDk + '. dakikada kaldın' : null)].filter(Boolean).join(' · ');
    }
    var meta = metaYaz(), et = etiketYaz();
    var konumEl = el('p', { class: 'vd-konum rakam', hidden: !et }, et || '');
    var kk = konumAl(ka);
    var cubuk = v.toplamDk || v.izlendi || (kk && kk.sure) ? ui.cubuk(o, { etiket: v.baslik + ' ilerlemesi', sinif: 'vd-ince' }) : null;
    var dkAlan = ui.sayiAlani({
      deger: v.kalinanDk || 0, min: 0, max: v.toplamDk || 6000, adim: 5, etiket: 'Kaldığın dakika', birim: 'dk',
      degisti: function (yeni) {
        var onceki = !!v.izlendi;      // kayıt yerinde değişir (v aynı nesnedir): önceki hâl baştan alınır, yoksa sona gelen video "bitti" görünmez (337)
        guncelle(v.id, function (x) { x.kalinanDk = yeni; if (x.toplamDk && yeni >= x.toplamDk) x.izlendi = true; }).then(function () {
          var g = V.al('videolar', []).filter(function (x) { return x.id === v.id; })[0];
          if (g && !!g.izlendi !== onceki) return konumElle(v, yeni, !!g.izlendi).then(function () { CM.ekran.yenile(); return false; });
          v.kalinanDk = yeni;
          return konumElle(v, yeni, false);
        }).then(function (r) {
          if (r === false) return;
          var yeniEt = etiketYaz(); konumEl.textContent = yeniEt || ''; konumEl.hidden = !yeniEt;
          if (cubuk) { cubuk.firstChild.style.transform = 'scaleX(' + oran(v) + ')'; cubuk.setAttribute('aria-valuenow', Math.round(oran(v) * 100)); }
          var a = kart.querySelector('.vd-devam'); if (a) a.href = devamAdresi(v) || v.adres;
          var m = kart.querySelector('.vd-meta'); if (m) m.textContent = metaYaz();
        });
      }
    });
    var izle = el('button', {
      type: 'button', class: 'vd-izlendi', role: 'checkbox', 'aria-checked': v.izlendi ? 'true' : 'false', 'aria-label': v.baslik + ': izlendi',
      onclick: function () {
        var yeni = !v.izlendi;
        var ek = konumAl(ka);
        guncelle(v.id, function (x) { x.izlendi = yeni; if (!yeni && ek && ek.bitti) x.kalinanDk = 0; }).then(function () {
          /* işaret kalkınca bitmiş konum sıfırlanır (baştan başlar); işaretlenince konum da "bitti" olur */
          return yeni ? konumElle(v, v.kalinanDk || 0, true) : (ek && ek.bitti ? konumElle(v, 0, false) : null);
        }).then(function () { var te = yeni ? bitisEylem(v) : null; ui.bildir(yeni ? 'İzlendi olarak işaretlendi.' + testCumle(v) : 'İzlendi işareti kaldırıldı.', te ? { eylem: te, sure: 12000 } : undefined); CM.ekran.yenile(); });
      }
    }, v.izlendi ? ui.simge('tik', { boyut: 20 }) : null);
    var kart = el('article', { class: 'vd-kart' + (v.izlendi ? ' vd-bitti' : '') },
      el('div', { class: 'vd-ust' }, izle,
        el('div', { class: 'vd-govde' }, el('h3', { class: 'vd-baslik' }, v.baslik), meta ? el('span', { class: 'ikincil vd-meta rakam' }, meta) : null),
        ui.dugme('', { tur: 'sade', sinif: 'simgeli', simge: 'kalem', etiket: v.baslik + ': düzelt ya da sil', tikla: function () { videoPencere(v); } })),
      cubuk,
      konumEl,
      v.izlendi ? null : el('div', { class: 'vd-kalinan' }, el('span', { class: 'ikincil' }, 'Kaldığım dakika'), dkAlan, ui.dugme('Şimdi durdum', { sinif: 'kucuk', simge: 'duraklat', tikla: function () { durduPencere(v, false); } })),
      el('div', { class: 'dugmeler' },
        el('a', { class: 'dugme ' + (v.izlendi ? 'ikinci' : 'ana') + ' kucuk vd-devam', href: devam || v.adres, target: '_blank', rel: 'noopener noreferrer' },
          ui.simge('baglanti', { boyut: 18 }), v.izlendi ? 'Yeniden aç' : (baslaSn(v) ? 'Kaldığım yerden aç' : 'Videoyu aç'), el('span', { class: 'gizli' }, ' (dış bağlantı, yeni sekmede açılır)')),
        yt && gomIzinli() ? ui.dugme('Burada oynat', { sinif: 'kucuk', simge: 'oynat', tikla: function () { buradaOynat(v); } }) : null),
      !yt && !v.izlendi && v.kalinanDk ? el('p', { class: 'ikincil' }, 'Bu site için kaldığın dakika adrese eklenemiyor; videoyu açınca ' + v.kalinanDk + '. dakikaya kendin gel.') : null,
      CM.videoEk && CM.videoEk.kart ? CM.videoEk.kart(v) : null);
    return kart;
  }

  /* Bugün › "Yarım kalan video": en yeni bitmemiş konum kaydı ve ait olduğu video → {v, k, gom} ya da null.
     Önce konum kayıtlarına bakılır; kayıt yoksa video listesi hiç taranmaz. */
  function yarimKalan() {
    var o = V.al('videoKonum', {}) || {}, adaylar = [];
    Object.keys(o).forEach(function (a) {
      var k = K.oku(o[a]);
      if (!k || k.bitti || (k.sira === null && k.sn < K.EN_AZ)) return;
      if (k.sira === null && k.sure && k.sn >= k.sure * .98) return;      // çubuğu dolmuş video yarım kalmış sayılmaz (Videolar ekranında durur)
      adaylar.push({ a: a, k: k });
    });
    if (!adaylar.length) return null;
    adaylar.sort(function (x, y) { return (x.k.z || '') < (y.k.z || '') ? 1 : -1; });
    var harita = {};
    (V.al('videolar', []) || []).forEach(function (v) { if (!v || v.izlendi) return; var a = konumAnahtar(v); if (a && !harita[a]) harita[a] = v; });
    for (var i = 0; i < adaylar.length; i++) {
      var v = harita[adaylar[i].a];
      if (v) { var c = adresCoz(v.adres); return { v: v, k: adaylar[i].k, gom: !!(c && c.yt && gomIzinli()) }; }
    }
    return null;
  }
  /* Bugün'deki "Devam et": Videolar ekranını açar; oynatıcı (veri tasarrufu ve YouTube onayı sorularıyla) kaldığı yerden başlar. */
  function devam(id) { CM.ekran.git('video', { ac: id }); }

  var ekSoz = null;
  function ciz(kap, param, ekDenendi) {
    /* Ekler ilk açılışta yüklenir; ekran yükleme bitince TEK SEFERDE çizilir (sonradan eklenen parça yok). Yüklenemezse eksiz çizilir, bir dahaki açılışta yeniden denenir. */
    if (!(CM.videoEk && CM.videoEk.kart) && !ekDenendi) {
      ekSoz = ekSoz || new Promise(function (coz) {
        var b = document.createElement('script'); b.src = CM.KOK + 'js/ogrenci/videoek.js';
        b.onload = b.onerror = function () { if (!(CM.videoEk && CM.videoEk.kart)) { ekSoz = null; if (b.parentNode) b.parentNode.removeChild(b); } coz(); };
        document.head.appendChild(b);
      });
      ekSoz.then(function () { if (kap.isConnected && CM.ekran.aktif() === 'video') { ui.bosalt(kap); ciz(kap, param, true); } });
      return;
    }
    var L = V.al('videolar', []) || [];
    if (param && typeof param === 'object' && param.konu) { suz.konu = param.konu; suz.ders = ''; suz.kaynak = ''; suz.gizleIzlenen = false; }
    if (suz.konu && !L.some(function (x) { return x && x.konu === suz.konu; })) suz.konu = '';
    if (param && typeof param === 'object' && param.ac) {
      var hedef = L.filter(function (x) { return x && x.id === param.ac; })[0];
      if (hedef) {
        suz.ders = ''; suz.kaynak = ''; if (hedef.liste) suz.acikGrup[hedef.liste] = true;
        if (adresCoz(hedef.adres) && adresCoz(hedef.adres).yt && gomIzinli()) setTimeout(function () { if (CM.ekran.aktif() === 'video' && !ui.pencereAcik()) buradaOynat(hedef); }, 80);
      }
    }
    if (!L.length) {
      kap.appendChild(ui.kart(null, ui.bos({ simge: 'video', baslik: 'İlk videonla başla', metin: 'Ders videolarını ekle; hangisinde, kaçıncı dakikada kaldığın burada dursun.', eylem: { ad: 'İlk videonu ekle', tikla: function () { videoPencere(null); } } })));
      kap.appendChild(el('div', { class: 'dugmeler' },
        ui.dugme('Oynatma listesi ekle', { tur: 'ikinci', simge: 'video', tikla: function () { videoPencere(null, 'liste'); } }),
        ui.dugme('Çok bağlantı ekle', { tur: 'ikinci', simge: 'arti', tikla: function () { videoPencere(null, 'toplu'); } })));
      kap.appendChild(ui.neden('Video adreslerin yalnız senin cihazlarında durur; paylaşıma girmez.', 'Videolar, sen açana kadar hiçbir dış adrese bağlanmaz. Cihazların bağlıysa liste kilitli olarak onlara da gelir.', { ad: 'Ayrıntı' }));
      return;
    }
    /* özet + süzgeç (ders · kaynak) */
    var dersKodlari = [], kaynaklar = [];
    L.forEach(function (v) {
      var k = v.ders || '_'; if (dersKodlari.indexOf(k) < 0) dersKodlari.push(k);
      var q = v.kaynak || '_'; if (kaynaklar.indexOf(q) < 0) kaynaklar.push(q);
    });
    if (suz.ders && dersKodlari.indexOf(suz.ders) < 0) suz.ders = '';
    if (suz.kaynak && kaynaklar.indexOf(suz.kaynak) < 0) suz.kaynak = '';
    kaynaklar.sort(function (a, b) { return a === '_' ? 1 : b === '_' ? -1 : a.localeCompare(b, 'tr'); });
    var listeSay = L.filter(listeMi).length, tekSay = L.length - listeSay;
    var bitenSay = L.filter(function (v) { return v.izlendi; }).length;
    var ust = el('section', { class: 'kart' },
      el('div', { class: 'kart-ust' },
        el('div', { class: 'yigin sik' }, ui.baslik('video', 'Videoların'),
          el('span', { class: 'ikincil rakam' }, [tekSay ? tekSay + '\u00a0video' : null, listeSay ? listeSay + ' oynatma listesi' : null, bitenSay + ' bitti'].filter(Boolean).join(' · '))),
        ui.dugme('Video ekle', { tur: 'ana', simge: 'arti', tikla: function () { videoPencere(null); } })),
      dersKodlari.length > 1 ? ui.alan('Ders', ui.cipSecim({ etiket: 'Ders süzgeci', secili: suz.ders, secenekler: [{ deger: '', ad: 'Hepsi' }].concat(dersKodlari.map(function (k) { return { deger: k, ad: k === '_' ? 'Ders belirtilmemiş' : dersAd(k) }; })), degisti: function (v) { suz.ders = v || ''; CM.ekran.yenile(); } })) : null,
      kaynaklar.length > 1 ? ui.alan('Kaynak', ui.cipSecim({ etiket: 'Kaynak süzgeci', secili: suz.kaynak || '', secenekler: [{ deger: '', ad: 'Hepsi' }].concat(kaynaklar.map(function (k) { return { deger: k, ad: k === '_' ? 'Kaynak belirtilmemiş' : k }; })), degisti: function (v) { suz.kaynak = v || ''; CM.ekran.yenile(); } })) : null,
      bitenSay ? el('div', { class: 'ayar-satir' }, el('div', 'İzlediklerimi gizle'), ui.anahtar({ acik: suz.gizleIzlenen, etiket: 'İzlediklerimi gizle', degisti: function (a) { suz.gizleIzlenen = a; CM.ekran.yenile(); } })) : null);
    if (suz.konu) ust.appendChild(el('div', { class: 'ayar-satir vd-konu-suz' }, el('div', el('span', 'Konu: ' + (konuAdi(suz.konu) || 'seçili konu')), el('small', 'Yalnız bu konunun videoları gösteriliyor.')),
      ui.dugme('Hepsini göster', { tur: 'ikinci', sinif: 'kucuk', tikla: function () { suz.konu = ''; CM.ekran.yenile(); } })));
    kap.appendChild(ust);

    var G = L.filter(function (v) { return (!suz.ders || (v.ders || '_') === suz.ders) && (!suz.kaynak || (v.kaynak || '_') === suz.kaynak) && (!suz.konu || v.konu === suz.konu); });
    var ekOzet = CM.videoEk && CM.videoEk.ozet ? CM.videoEk.ozet(G, G.length < L.length) : null;
    if (ekOzet) ust.appendChild(ekOzet);
    /* oynatma listeleri en üstte */
    var OL = G.filter(listeMi), olGor = OL.filter(function (v) { return !suz.gizleIzlenen || !v.izlendi; });
    if (OL.length) kap.appendChild(el('section', { class: 'kart vd-grup' },
      el('div', { class: 'kart-ust' }, ui.baslik('liste', 'Oynatma listelerin'), ui.rozet(OL.filter(function (v) { return v.izlendi; }).length + ' / ' + OL.length + ' liste bitti')),
      olGor.length ? el('div', { class: 'vd-izgara' }, olGor.map(listeKart)) : el('p', { class: 'ikincil' }, 'Bitirdiğin listeler gizli.')));
    G = G.filter(function (v) { return !listeMi(v); });
    /* liste adına göre grupla (adı olmayanlar sonda) */
    var gruplar = {}, sira = [];
    G.forEach(function (v) { var k = v.liste || ''; if (!gruplar[k]) { gruplar[k] = []; sira.push(k); } gruplar[k].push(v); });
    sira.sort(function (a, b) { return a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'tr'); });
    var gosterilen = OL.length;
    sira.forEach(function (k) {
      var hepsi = gruplar[k], biten = hepsi.filter(function (v) { return v.izlendi; }).length;
      var gor = hepsi.filter(function (v) { return !suz.gizleIzlenen || !v.izlendi; });
      var top = 0, izl = 0, bilinen = hepsi.every(function (v) { return v.toplamDk > 0; });
      hepsi.forEach(function (v) { top += v.toplamDk || 0; izl += v.izlendi ? (v.toplamDk || 0) : Math.min(v.kalinanDk || 0, v.toplamDk || 0); });
      var baslik = k || (sira.length > 1 ? 'Listesiz videolar' : 'Videolar');
      var ozet = biten + ' / ' + hepsi.length + '\u00a0video izlendi' + (bilinen && top ? ' · ' + T.dkYaz(izl) + ' / ' + T.dkYaz(top) : '');
      gosterilen += gor.length;
      /* uzun listede (ör. 100 video) önce sıradaki 12 video; kalanlar "Hepsini göster" ile */
      var ILK = 12, acik = !!suz.acikGrup[k], kirp = !acik && gor.length > ILK;
      var sirada = gor.filter(function (v) { return !v.izlendi; })[0];
      var bas = kirp && sirada ? Math.max(0, Math.min(gor.indexOf(sirada), gor.length - ILK)) : 0;
      var gorunen = kirp ? gor.slice(bas, bas + ILK) : gor;
      var izgara = gor.length ? el('div', { class: 'vd-izgara' }, gorunen.map(videoKart)) : el('p', { class: 'ikincil' }, 'Bu listedeki videoların hepsi izlendi.');
      kap.appendChild(el('section', { class: 'kart vd-grup' },
        el('div', { class: 'kart-ust' }, el('h2', { class: 'kart-baslik' }, baslik), ui.rozet(ozet, biten === hepsi.length ? 'iyi' : '')),
        k ? ui.cubuk(bilinen && top ? izl / top : biten / hepsi.length, { etiket: baslik + ' listesi ilerlemesi' }) : null,
        kirp ? el('p', { class: 'ikincil' }, 'Sıradaki videodan başlayarak ' + ILK + '\u00a0video gösteriliyor (' + (bas + 1) + '–' + (bas + gorunen.length) + ' / ' + gor.length + ').') : null,
        izgara,
        (gor.length > ILK || (k && hepsi.length > 1)) ? el('div', { class: 'dugmeler vd-grup-alt' },
          gor.length > ILK ? ui.dugme(acik ? 'Daha az göster' : 'Hepsini göster (' + gor.length + ')', { tur: 'ikinci', sinif: 'kucuk', tikla: function () { suz.acikGrup[k] = !acik; CM.ekran.yenile(); } }) : null,
          k && hepsi.length > 1 ? ui.dugme('Listeyi sil', { tur: 'sade', sinif: 'kucuk', simge: 'cop', tikla: function () { grubuSil(k); } }) : null) : null));
    });
    if (!gosterilen && !G.length) kap.appendChild(ui.kart(null, el('p', 'Bu süzgeçte video yok.')));
    kap.appendChild(ui.neden('Video adreslerin yalnız senin cihazlarında durur; paylaşıma girmez.', '“Aç” düğmeleri dış bağlantıdır, yeni sekmede açılır. Cihazların bağlıysa liste kilitli olarak onlara da gelir.' + (gomIzinli() ? ' “Burada oynat” yalnız sen onaylayınca YouTube’a bağlanır; orada izlerken kaldığın yer kendiliğinden yazılır.' : ''), { ad: 'Ayrıntı' }));
  }

  /* Konu süzgeci yalnız o gezinti için geçerlidir: başka ekrana geçilince temizlenir. */
  if (CM.olay && CM.olay.dinle) CM.olay.dinle('ekran', function (kod) { if (kod !== 'video') suz.konu = ''; });
  CM.ekran.kaydet({ kod: 'video', ad: 'Videolar', simge: 'video', sira: 60, grup: 'daha', ciz: ciz });
  CM.video = { adresCoz: adresCoz, devamAdresi: devamAdresi, gomAdresi: gomAdresi, yarimKalan: yarimKalan, devam: devam };
})();
