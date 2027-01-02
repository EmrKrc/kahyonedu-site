/* Kahyon Çalışma Masası · Rozetler ekranı.
   Az, sade, bir kez kazanılan; yönteme ve düzene dönük rozetler. Süre yarışına, günlük seriye, sürpriz ödüle,
   puana ya da sıralamaya rozet YOKTUR. rozetler = {kod: 'ISO kazanıldığı gün'}.
   Denetim CM.veri.dinle ile yapılır; veri önce CM.takip / CM.gidisat'tan (varsa), yoksa koleksiyonlardan okunur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;

  function dizi(ad) { var L = V.al(ad, []); return Array.isArray(L) ? L : []; }
  function nesne(ad) { var o = V.al(ad, {}); return o && typeof o === 'object' ? o : {}; }

  function haftaHedefGun() {
    var h = nesne('profil').haftaHedefGun, sabit = (nesne('dinlenme').haftaGunleri || []).length;
    h = h >= 1 && h <= 7 ? h : 5;
    return Math.max(1, Math.min(h, 7 - sabit));
  }
  function haftaTamam(hb, hedefGun) {
    var gunler = nesne('gunler'), din = nesne('dinlenme').tarihler || [], n = 0, i;
    for (i = 0; i < 7; i++) { var iso = T.ekle(hb, i), g = gunler[iso]; if ((g && g.dk > 0) || din.indexOf(iso) >= 0) n++; }
    return n >= hedefGun;
  }
  function enUzunDuzen() {
    var gunler = nesne('gunler'), A = Object.keys(gunler).filter(function (k) { return gunler[k] && gunler[k].dk > 0; }).sort();
    if (!A.length) return 0;
    var h = T.haftaBasi(A[0]), son = T.haftaBasi(T.bugun()), hedefGun = haftaHedefGun(), seri = 0, en = 0, sinir = 0;
    while (h <= son && sinir++ < 520) { if (haftaTamam(h, hedefGun)) { seri++; if (seri > en) en = seri; } else seri = 0; h = T.ekle(h, 7); }
    return en;
  }
  function dinlenmeUyumu() {
    var bugun = T.bugun(), i;
    for (i = 1; i <= 90; i++) {
      var iso = T.ekle(bugun, -i);
      if (!S.dinlenmeMi(iso) || S.gunDk(iso) > 0) continue;
      var hb = T.haftaBasi(iso), j, calisilan = false;
      for (j = 0; j < 7; j++) if (S.gunDk(T.ekle(hb, j)) > 0) calisilan = true;
      if (calisilan) return true;
    }
    return false;
  }
  function tekrarSayisi() {
    try { var o = CM.takip && CM.takip.konuOzet ? CM.takip.konuOzet() : null; if (o && typeof o.tekrarSayisi === 'number') return o.tekrarSayisi; } catch (e) { /* koleksiyondan say */ }
    var K = nesne('konular'), n = 0;
    Object.keys(K).forEach(function (id) { var b = K[id] && K[id].b; if (b > 0) n += b; });
    return n;
  }
  function kapananYanlis() {
    return dizi('yanlislar').filter(function (x) {
      return x && x.neden !== 'emin' && (x.kapandi || x.cozuldu || x.bitti || x.tamam || x.durum === 'kapandi' || x.durum === 'cozuldu' || x.durum === 'tamam');
    }).length;
  }
  function hedefTam() {
    try { var d = CM.gidisat && CM.gidisat.hedefDurum ? CM.gidisat.hedefDurum() : null; return !!(d && d.testler.length && d.testler.every(function (t) { return t.hedef != null; })); } catch (e) { return false; }
  }

  function planGunSayisi() { var p = nesne('plan'), n = 0; [0, 1, 2, 3, 4, 5, 6].forEach(function (g) { if (Array.isArray(p[g]) && p[g].some(function (b) { return b && b.dk > 0 && !b.hafta; })) n++; }); return n; }
  function hedefIlerleme() {
    try { var d = CM.gidisat && CM.gidisat.hedefDurum ? CM.gidisat.hedefDurum() : null; if (d && d.testler.length) return [d.testler.filter(function (t) { return t.hedef != null; }).length, d.testler.length]; } catch (e) { /* bilinmiyor */ }
    return null;
  }

  /* g = grup (1 Başlangıç · 2 Düzen · 3 Tekrar · 4 Kendine iyi bak) · eylem = kısa eylem cümlesi · git = [ekran, param, düğme adı]
     ilerle() = [yapılan, gereken] (yalnız kendi ilerlemen; "Sıradaki rozetin" kartı için, yoksa 0/1 sayılır). */
  var GRUPLAR = [null, { ad: 'Başlangıç', simge: 'filiz' }, { ad: 'Düzen', simge: 'takvim' }, { ad: 'Tekrar', simge: 'tekrar' }, { ad: 'Kendine iyi bak', simge: 'kalp' }];
  var ROZETLER = [
    { kod: 'ilk-kayit', g: 1, ad: 'İlk kayıt', simge: 'tik', eylem: 'İlk çalışma süreni, testini ya da yanlışını kaydet.', git: ['bugun', null, 'Bugüne git'],
      kosul: function () { return Object.keys(nesne('gunler')).length > 0 || ['testler', 'yanlislar', 'denemeler'].some(function (a) { return dizi(a).length > 0; }); } },
    { kod: 'ilk-plan', g: 2, ad: 'Haftayı kurdun', simge: 'takvim', eylem: 'Planında en az üç güne blok yaz.', git: ['plan', null, 'Plana git'],
      ilerle: function () { return [planGunSayisi(), 3]; }, kosul: function () { return planGunSayisi() >= 3; } },
    { kod: 'hedef-net', g: 1, ad: 'Hedefini yazdın', simge: 'hedef', eylem: 'Bütün testlerin için hedef net yaz.', git: ['hedef', null, 'Hedefe git'], ilerle: hedefIlerleme, kosul: hedefTam },
    { kod: 'deneme-bakis', g: 2, ad: 'Denemeye sakin bakış', simge: 'grafik', eylem: 'Bir denemeden sonra üç soruluk değerlendirmeyi yaz.', git: ['deneme', null, 'Denemelere git'],
      kosul: function () { return dizi('denemeler').some(function (k) { return k && k.bakis && (k.bakis.sure || k.bakis.takildi || k.bakis.degisim); }); } },
    { kod: 'konu-pekisti', g: 3, ad: 'Bir konu pekişti', simge: 'kitap', eylem: 'Bir konuyu tekrarlarıyla pekiştir.', git: ['konu', null, 'Konulara git'],
      kosul: function () { var K = nesne('konular'); return Object.keys(K).some(function (id) { return K[id] && K[id].d >= 2; }); } },
    { kod: 'tekrar-10', g: 3, ad: 'On tekrar', simge: 'tekrar', eylem: 'Tekrar merdiveninde on basamak çık.', git: ['tekrar', null, 'Tekrara git'],
      ilerle: function () { return [tekrarSayisi(), 10]; }, kosul: function () { return tekrarSayisi() >= 10; } },
    { kod: 'yanlis-10', g: 3, ad: 'On yanlış kapandı', simge: 'not', eylem: 'Yanlış defterinden on soruyu yeniden çöz.', git: ['test', 'yanlis', 'Yanlışlara git'],
      ilerle: function () { return [kapananYanlis(), 10]; }, kosul: function () { return kapananYanlis() >= 10; } },
    { kod: 'ilk-yedek', g: 1, ad: 'İlk yedek', simge: 'indir', eylem: 'Ayarlar’dan bir yedek dosyası indir.', git: ['ayarlar', 'veri', 'Yedek al'], kosul: function () { return typeof V.ic('sonYedek') === 'string'; } },
    { kod: 'dinlenme', g: 4, ad: 'Dinlenmeyi bildin', simge: 'ay', eylem: 'Dinlenme gününde gerçekten dinlen.', git: ['bugun', null, 'Bugüne git'], kosul: dinlenmeUyumu },
    { kod: 'bes-dakika', g: 4, ad: 'Zor günde başladın', simge: 'oynat', eylem: 'İçinden gelmeyen bir gün 5 dakikayla başla.', git: ['destek', null, 'Zor günlere git'],
      kosul: function () { return (nesne('destek').besDk || []).some(function (x) { return x && x.sonuc; }); } },
    { kod: 'dort-hafta', g: 2, ad: 'Dört hafta düzen', simge: 'duzen', eylem: 'Haftalık gün hedefini dört hafta üst üste tut.', git: ['plan', null, 'Plana git'],
      ilerle: function () { return [enUzunDuzen(), 4]; }, kosul: function () { return enUzunDuzen() >= 4; } }
  ];

  /* ---------- denetim ---------- */
  var bekleyen = null, haberSira = [], haberZaman = null;
  /* Çalışma sürerken (Bugün'deki sayaç ya da odak modunun çalışma fazı işlerken) rozet haberi çıkmaz; çalışma bitince verilir.
     Bitiş kutusu ("Bitti. Matematik: 45 dakika çalıştın.") açıkken de beklenir: dar ekranda şerit kutunun başlığını örter; haber kutu kapanınca çıkar. */
  function calisiyorMu() {
    var sy = V.al('sayac', null), od = V.ic ? V.ic('odak') : null;
    return !!(sy && sy.t0) || !!(od && od.faz === 'calis' && od.duraklat == null && od.bitis > Date.now());
  }
  function haberVer(deneme) {
    if (!haberSira.length) return;
    if (CM.ornekKip) { haberSira = []; return; }                              // örnek masanın hazır kayıtları ziyaretçinin başarısı değildir: rozetler ekranında durur, haber çıkmaz
    if (calisiyorMu() || document.querySelector('.bt-kutu')) { clearTimeout(haberZaman); haberZaman = setTimeout(function () { haberVer(deneme); }, 3000); return; }
    // Açık bir bildirim (ör. "Geri al") varsa onu ezme; biraz sonra yeniden dene.
    if (document.querySelector('#cmSerit .serit') && (deneme || 0) < 6) { clearTimeout(haberZaman); haberZaman = setTimeout(function () { haberVer((deneme || 0) + 1); }, 2500); return; }
    var L = haberSira.splice(0), git = { ad: 'Gör', tikla: function () { CM.ekran.git('rozet'); } };
    ui.bildir(L.length === 1 ? 'Yeni rozet: ' + L[0].ad + '.' : L.length + ' yeni rozet: ' + L.map(function (r) { return r.ad; }).join(', ') + '.', CM.ekran.aktif() === 'rozet' ? {} : { eylem: git, sure: 8000 });
    if (CM.ekran.aktif() === 'rozet' && !ui.pencereAcik()) CM.ekran.yenile();
  }
  function denetle(sessiz) {
    if (!S.hazir && !Object.keys(nesne('profil')).length) return;
    var var_ = nesne('rozetler'), yeni = [], bugun = T.bugun();
    ROZETLER.forEach(function (r) {
      if (var_[r.kod]) return;
      var tamam = false; try { tamam = !!r.kosul(); } catch (e) { tamam = false; }
      if (tamam) yeni.push(r);
    });
    if (!yeni.length) return;
    V.degistir('rozetler', function (R) { yeni.forEach(function (r) { if (!R[r.kod]) R[r.kod] = bugun; }); }, {}).then(function () {
      if (sessiz) return;
      haberSira = haberSira.concat(yeni); clearTimeout(haberZaman); haberZaman = setTimeout(function () { haberVer(0); }, 900);
    });
  }
  function planla() { clearTimeout(bekleyen); bekleyen = setTimeout(function () { denetle(false); }, 600); }
  if (V && V.dinle) V.dinle(function (ad, b) { if (ad === 'rozetler' || (b && b.dis)) return; planla(); });
  if (CM.olay) CM.olay.dinle('acilis-bitti', planla);

  /* ---------- ekran ---------- */
  /* Madalya: kilitliyken kesik çizgi + küçük kilit (yazı soluklaşmaz); kazanılınca grubunun rengiyle dolu. */
  function madalya(r, kazanildi) {
    var s = ui.svgEl;
    return s('svg', { class: 'rz-madalya', viewBox: '0 0 56 72', width: 56, height: 72, 'aria-hidden': 'true', focusable: 'false' },
      s('path', { class: 'rz-kurdele', d: 'M17 42l-5 26 9-6 6 8 4-24zM39 42l5 26-9-6-6 8-4-24z' }),
      s('circle', { class: 'rz-daire', cx: 28, cy: 28, r: 24 }),
      s('circle', { class: 'rz-ic', cx: 28, cy: 28, r: 19 }),
      s('path', { class: 'rz-simge', d: ui.SIMGE[r.simge] || ui.SIMGE.rozet, transform: 'translate(16 16)' }),
      kazanildi ? null : s('g', { class: 'rz-kilit', transform: 'translate(36 38)' }, s('circle', { cx: 9, cy: 9, r: 9.5 }), s('path', { d: 'M5.2 8.4h7.6v5.6H5.2zM6.6 8.4V6.8a2.4 2.4 0 0 1 4.8 0v1.6' })));
  }
  function gitDugme(r, tur) {
    if (!r.git || !CM.ekran.var(r.git[0])) return null;
    return ui.dugme(r.git[2], { tur: tur || 'ikinci', sinif: 'kucuk', simge: tur ? 'oksag' : null, etiket: r.ad + ': ' + r.git[2], tikla: function () { CM.ekran.git(r.git[0], r.git[1] || undefined); } });
  }
  function ilerleme(r) {
    var p = null; try { p = r.ilerle ? r.ilerle() : null; } catch (e) { p = null; }
    if (!p || !(p[1] > 0)) return { n: 0, t: 1 };
    return { n: Math.max(0, Math.min(+p[0] || 0, p[1])), t: p[1] };
  }
  var ISIK_MS = 6000, isik = { kod: [], bas: 0 };      // şu anda parlayan rozetler ve başladığı an; hareket bitince liste boşalır, bitiş haberi gelmezse 6 sn sonra
  function ciz(kap) {
    denetle(true);
    var R = nesne('rozetler');
    var kazanilan = ROZETLER.filter(function (r) { return R[r.kod]; }), kalan = ROZETLER.filter(function (r) { return !R[r.kod]; });
    /* Yeni kazanılan rozet, bu ekranda ilk görüldüğünde bir kez kısa parlar. Görülenler yalnız bu cihazda durur (hızlı ayar rozGor);
       liste hiç yoksa yalnız bugün kazanılan yeni sayılır, eskiler birden parlamaz. Ekran o sırada yeniden çizilirse ışıltı baştan başlamaz, kaldığı yerden sürer. */
    var gor = CM.ornekKip ? null : CM.veri.hizli.al('rozGor', null), bugun = T.bugun(), simdi = Date.now();
    if (simdi - isik.bas > ISIK_MS) isik = { kod: [], bas: simdi };
    function yeniMi(r) { return !CM.ornekKip && !!R[r.kod] && (isik.kod.indexOf(r.kod) >= 0 || (Array.isArray(gor) ? gor.indexOf(r.kod) < 0 : R[r.kod] === bugun)); }
    var yeniler = kazanilan.filter(yeniMi).map(function (r) { return r.kod; });
    if (yeniler.length && !isik.kod.length) isik.bas = simdi;
    isik.kod = yeniler;
    function oge(r) {
      var tarih = R[r.kod];
      var yeni = yeniler.indexOf(r.kod) >= 0;
      var li = el('li', { class: 'rz rz-g' + r.g + (tarih ? ' kazanildi' : '') + (yeni ? ' rz-yeni' : '') }, madalya(r, !!tarih),
        el('div', { class: 'rz-govde' }, el('b', { class: 'rz-ad' }, r.ad),
          tarih ? el('span', { class: 'rz-durum' }, ui.simge('tik', { boyut: 18 }), T.gecerli(tarih) ? [T.trTarih(tarih, { yil: true }), el('span', { class: 'gizli' }, ', kazandın')] : 'Kazandın')
            : [el('span', { class: 'gizli' }, 'Kilitli. '), el('span', { class: 'rz-eylem' }, r.eylem), sec && sec.r === r ? el('span', { class: 'rz-durum rz-siradaki' }, ui.simge('yildiz', { boyut: 18 }), 'Sırada') : gitDugme(r)]));
      if (yeni) {
        li.style.setProperty('--rz-gec', (350 - (simdi - isik.bas)) + 'ms');
        li.addEventListener('animationend', function (e) { if (e.animationName === 'rz-parla') isik.kod = isik.kod.filter(function (k) { return k !== r.kod; }); });
      }
      return li;
    }
    var kartlar = [el('section', { class: 'kart sakin', 'aria-label': 'Rozetler hakkında' },
      el('div', { class: 'kart-ust' }, ui.baslik('rozet', 'Rozetlerin'), ui.rozet(kazanilan.length + ' / ' + ROZETLER.length, kazanilan.length ? 'iyi' : null)),
      ui.cubuk(kazanilan.length / ROZETLER.length, { etiket: 'Rozetler: ' + ROZETLER.length + ' rozetten ' + kazanilan.length + ' tanesi kazanıldı' }),
      ui.neden('İyi alışkanlıklara verilir; her biri bir kez kazanılır.', 'Süre yarışı, kesintisiz gün serisi, puan, sıralama ve sürpriz ödül yoktur. Yalnız kendi ilerlemeni görürsün.'))];
    /* Sıradaki rozet: yalnız kendi ilerlemen; en yakın olan, eşitlikte listedeki ilk rozet. */
    var sec = null, enOran = -1;
    if (kalan.length) {
      kalan.forEach(function (r) { var p = ilerleme(r), o = p.n / p.t; if (o > enOran) { enOran = o; sec = { r: r, p: p }; } });
      kartlar.push(el('section', { class: 'kart vurgu', 'aria-label': 'Sıradaki rozet' },
        ui.baslik('yildiz', enOran >= 0.5 ? 'Sıradaki rozetine çok az kaldı' : kazanilan.length ? 'Sıradaki rozetin' : 'İlk rozetin seni bekliyor'),
        el('div', { class: 'rz-sira rz-g' + sec.r.g }, madalya(sec.r, false),
          el('div', { class: 'rz-govde' }, el('b', { class: 'rz-ad' }, sec.r.ad), el('span', { class: 'rz-eylem' }, sec.r.eylem),
            sec.p.t > 1 ? [ui.cubuk(enOran, { etiket: sec.r.ad + ' ilerlemesi' }), el('span', { class: 'rz-sira-say rakam' }, sec.p.n + ' / ' + sec.p.t)] : null)),
        el('div', { class: 'dugmeler' }, gitDugme(sec.r, 'ana'))));
    } else {
      kartlar.push(ui.kart(null, ui.kutu('iyi', 'Bütün rozetleri kazandın', 'Alışkanlıkların yerinde; aynı düzenle devam.')));
    }
    GRUPLAR.forEach(function (g, i) {
      if (!g) return;
      var L = ROZETLER.filter(function (r) { return r.g === i; }), k = L.filter(function (r) { return R[r.kod]; }).length;
      kartlar.push(el('section', { class: 'kart', 'aria-label': g.ad + ' rozetleri' },
        el('div', { class: 'kart-ust' }, ui.baslik(g.simge, g.ad), ui.rozet(k + ' / ' + L.length, k ? 'iyi' : null)),
        el('ul', { class: 'rz-izgara' }, L.map(oge))));
    });
    kap.appendChild(ui.sutunlu(kartlar));
    if (!CM.ornekKip && (!Array.isArray(gor) || yeniler.some(function (k) { return gor.indexOf(k) < 0; }))) CM.veri.hizli.koy('rozGor', kazanilan.map(function (r) { return r.kod; }));
  }

  CM.ekran.kaydet({ kod: 'rozet', ad: 'Rozetler', simge: 'rozet', sira: 110, grup: 'daha', ciz: ciz });
})();
