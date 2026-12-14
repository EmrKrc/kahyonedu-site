/* Kahyon Çalışma Masası · yönetim paneli arka sahnesi (13.12).
   Tek <canvas>: birkaç düzine düğüm (sunucu), aralarında ince bağlantı çizgileri ve çizgiler boyunca akan küçük veri ışıkları.
   Hafif tutmak için (15.12): en çok ~30 kare/sn; sekme gizliyken, pencere odakta değilken ve sayfa kaydırılırken DURUR; düğüm sayısı ekran alanına göre az; devicePixelRatio en çok 1,5.
   Önceki notlar: kareler tek çizim turunda toplu çizilir (kenarlar tek yol, düğümler tek yol, ışıklar iki yol), düğüm sayısı
   ekran alanına göre (telefonda az), renkler CSS değişkenlerinden (--sahne-a/b/c/k; tema değişince yeniden okunur), devicePixelRatio en çok 1,5, sekme gizliyken ve "hareketi azalt" tercihinde DURUR
   (azaltılmışta tek kare statik çizim). Giriş ekranında belirgin, içeride (body.yn-icerde) soluk. Veri okumaz, ağ kullanmaz. */
(function () {
  'use strict';
  var tuval = document.getElementById('ynTuval');
  if (!tuval || !tuval.getContext) return;
  var c = tuval.getContext('2d');
  if (!c) return;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var AZ = !!(mq && mq.matches);
  var W = 0, H = 0, dpr = 1, dugum = [], kenar = [], komsu = [], paket = [];
  var calisiyor = false, raf = 0, sonT = 0, kareSay = 0, cizimMs = 0, cizimN = 0, zaman = 0;
  var ic = document.body.classList.contains('yn-icerde'), seviye = ic ? 0.5 : 1, telefon = false;
  var RA = '95,201,162', RB = '141,179,221', RC = '200,216,236', RK = 1;   /* yedek; asıl değerler temadan okunur */
  function renkOku() {
    var cs = getComputedStyle(document.body), a = cs.getPropertyValue('--sahne-a').trim(), b = cs.getPropertyValue('--sahne-b').trim(), k = cs.getPropertyValue('--sahne-c').trim(), y = parseFloat(cs.getPropertyValue('--sahne-k'));
    if (a) RA = a; if (b) RB = b; if (k) RC = k; if (y > 0) RK = y;
  }

  function tohum(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function kur() {
    W = window.innerWidth; H = window.innerHeight; telefon = W < 600;
    dpr = Math.min(window.devicePixelRatio || 1, W * H > 600000 ? 1 : 1.5);   /* geniş ekranda yoğunluk 1: arka plan süsü, piksel sayısı (çizim + birleştirme maliyeti) yarıdan fazla azalır */
    tuval.width = Math.round(W * dpr); tuval.height = Math.round(H * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(W * H / 56000); n = Math.max(10, Math.min(telefon ? 12 : 26, n));
    var r = tohum(20261213), sut = Math.max(3, Math.round(Math.sqrt(n * W / H))), sat = Math.ceil(n / sut);
    dugum = [];
    for (var i = 0; i < n; i++) {
      var x = ((i % sut) + 0.15 + r() * 0.7) / sut * W, y = (Math.floor(i / sut) + 0.15 + r() * 0.7) / sat * H;
      dugum.push({ bx: x, by: y, x: x, y: y, ax: 4 + r() * 10, ay: 4 + r() * 10, fx: 0.12 + r() * 0.2, fy: 0.1 + r() * 0.2, fz: r() * 6.28, hub: i % 6 === 0 });
    }
    kenar = []; komsu = dugum.map(function () { return []; });
    var var_ = {};
    dugum.forEach(function (a, i) {
      var sira = dugum.map(function (b, j) { return { j: j, d: (a.bx - b.bx) * (a.bx - b.bx) + (a.by - b.by) * (a.by - b.by) }; }).filter(function (o) { return o.j !== i; }).sort(function (p, q) { return p.d - q.d; });
      for (var k = 0; k < (a.hub ? 3 : 2); k++) {
        var j = sira[k].j, an = i < j ? i + '-' + j : j + '-' + i;
        if (var_[an]) continue; var_[an] = 1;
        var e = { a: i, b: j, len: Math.max(20, Math.sqrt(sira[k].d)) };
        komsu[i].push(kenar.length); komsu[j].push(kenar.length); kenar.push(e);
      }
    });
    paket = [];
    var m = Math.min(kenar.length, Math.round(n * 0.85));
    for (var p = 0; p < m; p++) { var ei = Math.floor(r() * kenar.length); paket.push({ e: ei, yon: r() < 0.5 ? 1 : -1, t: r(), v: 38 + r() * 54 }); }
    konumla(zaman);
  }

  function konumla(t) {
    for (var i = 0; i < dugum.length; i++) { var d = dugum[i]; d.x = d.bx + d.ax * Math.sin(t * d.fx + d.fz); d.y = d.by + d.ay * Math.cos(t * d.fy + d.fz * 1.7); }
  }

  function ilerlet(dt) {
    for (var i = 0; i < paket.length; i++) {
      var p = paket[i], e = kenar[p.e];
      p.t += p.v * dt / e.len;
      if (p.t >= 1) {
        var son = p.yon > 0 ? e.b : e.a, aday = komsu[son], yeni = aday[Math.floor(Math.random() * aday.length)];
        if (aday.length > 1 && yeni === p.e) yeni = aday[(aday.indexOf(yeni) + 1) % aday.length];
        var ye = kenar[yeni];
        p.e = yeni; p.yon = ye.a === son ? 1 : -1; p.t = 0;
      }
    }
  }

  function ciz() {
    var t0 = performance.now(), g = seviye * RK, i, d;
    c.clearRect(0, 0, W, H);
    c.lineWidth = 1; c.strokeStyle = 'rgba(' + RA + ',' + (0.22 * g).toFixed(3) + ')';
    c.beginPath();
    for (i = 0; i < kenar.length; i++) { var e = kenar[i], A = dugum[e.a], B = dugum[e.b]; c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); }
    c.stroke();
    c.fillStyle = 'rgba(' + RA + ',' + (0.6 * g).toFixed(3) + ')';
    c.beginPath();
    for (i = 0; i < dugum.length; i++) { d = dugum[i]; c.moveTo(d.x + (d.hub ? 3.4 : 2), d.y); c.arc(d.x, d.y, d.hub ? 3.4 : 2, 0, 6.2832); }
    c.fill();
    c.strokeStyle = 'rgba(' + RB + ',' + (0.35 * g).toFixed(3) + ')';
    c.beginPath();
    for (i = 0; i < dugum.length; i++) { d = dugum[i]; if (d.hub) { c.moveTo(d.x + 7.5, d.y); c.arc(d.x, d.y, 7.5, 0, 6.2832); } }
    c.stroke();
    var halka = [], cekirdek = [];
    c.fillStyle = 'rgba(' + RA + ',' + (0.22 * g).toFixed(3) + ')';
    c.beginPath();
    for (i = 0; i < paket.length; i++) {
      var p = paket[i], k = kenar[p.e], a = p.yon > 0 ? dugum[k.a] : dugum[k.b], b = p.yon > 0 ? dugum[k.b] : dugum[k.a];
      var x = a.x + (b.x - a.x) * p.t, y = a.y + (b.y - a.y) * p.t;
      halka.push(x, y); c.moveTo(x + 4, y); c.arc(x, y, 4, 0, 6.2832);
    }
    c.fill();
    c.fillStyle = 'rgba(' + RC + ',' + (0.95 * g).toFixed(3) + ')';
    c.beginPath();
    for (i = 0; i < halka.length; i += 2) { c.moveTo(halka[i] + 1.6, halka[i + 1]); c.arc(halka[i], halka[i + 1], 1.6, 0, 6.2832); }
    c.fill();
    void cekirdek;
    cizimMs += performance.now() - t0; cizimN++; kareSay++;
  }

  function kare(ts) {
    raf = 0; if (!calisiyor) return;
    raf = requestAnimationFrame(kare);
    if (ts - sonT < (ic ? 66 : W * H > 600000 ? 40 : 32)) return;   /* içerde süs soluk: ~15 kare/sn yeter */     /* en çok ~30 kare/sn (telefonda da masaüstünde de); yüksek yenileme hızlı ekranlarda boşa harcama olmasın */
    var dt = sonT ? Math.min(0.07, (ts - sonT) / 1000) : 0.033; sonT = ts; zaman += dt;
    var hedef = ic ? 0.5 : 1; seviye += (hedef - seviye) * Math.min(1, dt * 2.2);
    konumla(zaman); ilerlet(dt); ciz();
  }

  function ayarla() {
    var calis = !AZ && !ic && !document.hidden && odakta && !kayiyor;   /* panel içindeyken süs durağan: tek soluk kare, işlemci boşta */
    if (calis && !calisiyor) { calisiyor = true; sonT = 0; if (!raf) raf = requestAnimationFrame(kare); }
    else if (!calis && calisiyor) { calisiyor = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    if (AZ || ic) { seviye = ic ? 0.5 : 1; konumla(AZ ? 0 : zaman); ciz(); }
    else if (!calis && !kareSay) ciz();   /* hiç çizilmediyse (odaksız açılış) tek durağan kare */
  }

  /* odak ve kaydırma: pencere odakta değilken ya da sayfa kaydırılırken çizim durur (kaydırma bitince 220 ms sonra sürer) */
  var odakta = typeof document.hasFocus === 'function' ? document.hasFocus() : true, kayiyor = false, kaydirSure = 0;
  window.addEventListener('focus', function () { odakta = true; ayarla(); });
  window.addEventListener('blur', function () { odakta = false; ayarla(); });
  document.addEventListener('scroll', function () { if (!kayiyor) { kayiyor = true; ayarla(); } clearTimeout(kaydirSure); kaydirSure = setTimeout(function () { kayiyor = false; ayarla(); }, 220); }, { passive: true, capture: true });
  var bekle = 0;
  window.addEventListener('resize', function () {
    clearTimeout(bekle);
    bekle = setTimeout(function () { if (Math.abs(window.innerWidth - W) > 1 || Math.abs(window.innerHeight - H) > 150) { kur(); if (!calisiyor) ciz(); } }, 160);
  });
  document.addEventListener('visibilitychange', ayarla);
  if (mq) { var degis = function () { AZ = mq.matches; ayarla(); }; if (mq.addEventListener) mq.addEventListener('change', degis); else if (mq.addListener) mq.addListener(degis); }
  if (window.MutationObserver) new MutationObserver(function () { var y = document.body.classList.contains('yn-icerde'); if (y !== ic) { ic = y; ayarla(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  /* tema değişince (düğme ya da cihaz tercihi) renkleri yeniden oku; durağan çizimde hemen yeniden çiz */
  function temaDegisti() { renkOku(); if (!calisiyor) ciz(); }
  if (window.MutationObserver) new MutationObserver(function () { setTimeout(temaDegisti, 0); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-yn-tema'] });
  if (window.matchMedia) { var koyuMq = window.matchMedia('(prefers-color-scheme: dark)'); if (koyuMq.addEventListener) koyuMq.addEventListener('change', temaDegisti); else if (koyuMq.addListener) koyuMq.addListener(temaDegisti); }

  renkOku(); kur(); ayarla();
  /* deneme/ölçüm için salt okunur görünüm */
  window.__ynSahne = {
    get calisiyor() { return calisiyor; }, get kare() { return kareSay; }, get dugum() { return dugum.length; }, get kenar() { return kenar.length; },
    get paket() { return paket.length; }, get ortCizimMs() { return cizimN ? cizimMs / cizimN : 0; }, get seviye() { return seviye; }
  };
})();
