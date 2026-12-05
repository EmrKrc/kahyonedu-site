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
      return x && (x.kapandi || x.cozuldu || x.bitti || x.tamam || x.durum === 'kapandi' || x.durum === 'cozuldu' || x.durum === 'tamam');
    }).length;
  }
  function hedefTam() {
    try { var d = CM.gidisat && CM.gidisat.hedefDurum ? CM.gidisat.hedefDurum() : null; return !!(d && d.testler.length && d.testler.every(function (t) { return t.hedef != null; })); } catch (e) { return false; }
  }

  var ROZETLER = [
    { kod: 'ilk-kayit', ad: 'İlk kayıt', simge: 'tik', nasil: 'İlk çalışma süreni ya da ilk test kaydını gir.',
      kosul: function () { return Object.keys(nesne('gunler')).length > 0 || dizi('testler').length > 0; } },
    { kod: 'ilk-plan', ad: 'Haftayı kurdun', simge: 'takvim', nasil: 'Haftalık planında en az üç güne blok yaz.',
      kosul: function () { var p = nesne('plan'), n = 0; [0, 1, 2, 3, 4, 5, 6].forEach(function (g) { if (Array.isArray(p[g]) && p[g].some(function (b) { return b && b.dk > 0 && !b.hafta; })) n++; }); return n >= 3; } },
    { kod: 'hedef-net', ad: 'Hedefini yazdın', simge: 'hedef', nasil: 'Hedef ekranında bütün testlerin için hedef net yaz.', kosul: hedefTam },
    { kod: 'deneme-bakis', ad: 'Denemeye sakin bakış', simge: 'grafik', nasil: 'Bir denemeden sonra üç soruluk değerlendirmeyi yaz.',
      kosul: function () { return dizi('denemeler').some(function (k) { return k && k.bakis && (k.bakis.sure || k.bakis.takildi || k.bakis.degisim); }); } },
    { kod: 'konu-pekisti', ad: 'Bir konu pekişti', simge: 'kitap', nasil: 'Bir konuyu tekrarlarıyla “pekişti” durumuna getir.',
      kosul: function () { var K = nesne('konular'); return Object.keys(K).some(function (id) { return K[id] && K[id].d >= 2; }); } },
    { kod: 'tekrar-10', ad: 'On tekrar', simge: 'tekrar', nasil: 'Tekrar merdiveninde toplam on basamak çık.', kosul: function () { return tekrarSayisi() >= 10; } },
    { kod: 'yanlis-10', ad: 'On yanlış kapandı', simge: 'not', nasil: 'Yanlış defterinden on soruyu yeniden çözüp kapat.', kosul: function () { return kapananYanlis() >= 10; } },
    { kod: 'ilk-yedek', ad: 'İlk yedek', simge: 'indir', nasil: 'Ayarlar’dan bir yedek dosyası indir.', kosul: function () { return typeof V.ic('sonYedek') === 'string'; } },
    { kod: 'dinlenme', ad: 'Dinlenmeyi bildin', simge: 'ay', nasil: 'Çalıştığın bir haftada dinlenme gününü gerçekten dinlenerek geçir.', kosul: dinlenmeUyumu },
    { kod: 'bes-dakika', ad: 'Zor günde başladın', simge: 'oynat', nasil: 'İçinden gelmeyen bir gün “Yalnız 5 dakika” ile başla.',
      kosul: function () { return (nesne('destek').besDk || []).some(function (x) { return x && x.sonuc; }); } },
    { kod: 'dort-hafta', ad: 'Dört hafta düzen', simge: 'duzen', nasil: 'Haftalık gün hedefini dört hafta üst üste tut.', kosul: function () { return enUzunDuzen() >= 4; } }
  ];

  /* ---------- denetim ---------- */
  var bekleyen = null, haberSira = [], haberZaman = null;
  function haberVer(deneme) {
    if (!haberSira.length) return;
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
  function ciz(kap) {
    denetle(true);
    var R = nesne('rozetler');
    var kazanilan = ROZETLER.filter(function (r) { return R[r.kod]; }).sort(function (a, b) { return R[a.kod] < R[b.kod] ? 1 : -1; });
    var kalan = ROZETLER.filter(function (r) { return !R[r.kod]; });
    kap.appendChild(el('section', { class: 'kart sakin', 'aria-label': 'Rozetler hakkında' },
      el('div', { class: 'kart-ust' }, el('h2', { class: 'kart-baslik' }, 'Rozetlerin'), ui.rozet(kazanilan.length + ' / ' + ROZETLER.length, kazanilan.length ? 'iyi' : null)),
      el('p', 'Rozetler süreye ya da kesintisiz güne değil, iyi çalışma alışkanlıklarına verilir. Her biri bir kez kazanılır; puan, sıralama ve sürpriz ödül yoktur.')));
    function kutu(r, tarih) {
      return el('li', { class: 'gd-rozet' + (tarih ? ' kazanildi' : '') },
        el('span', { class: 'gd-rozet-simge', 'aria-hidden': 'true' }, ui.simge(r.simge, { boyut: 26 })),
        el('span', { class: 'gd-rozet-govde' },
          el('b', r.ad),
          tarih ? el('span', { class: 'ikincil' }, (T.gecerli(tarih) ? T.trTarih(tarih, { yil: true }) + ' · ' : '') + 'kazanıldı') : el('span', { class: 'ikincil' }, 'Nasıl kazanılır: ' + r.nasil)));
    }
    if (kazanilan.length) kap.appendChild(ui.kart('Kazandıkların', el('ul', { class: 'gd-rozetler' }, kazanilan.map(function (r) { return kutu(r, R[r.kod]); }))));
    else kap.appendChild(ui.kart(null, ui.bos({ simge: 'rozet', baslik: 'Henüz rozetin yok', metin: 'İlk rozet, ilk çalışma süreni ya da ilk test kaydını girdiğinde gelir.', eylem: { ad: 'Bugün ekranına git', tikla: function () { CM.ekran.git('bugun'); } } })));
    if (kalan.length) kap.appendChild(ui.kart('Sıradakiler', el('ul', { class: 'gd-rozetler' }, kalan.map(function (r) { return kutu(r, null); }))));
  }

  CM.ekran.kaydet({ kod: 'rozet', ad: 'Rozetler', simge: 'rozet', sira: 110, grup: 'daha', ciz: ciz });
})();
