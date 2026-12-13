/* Kahyon Çalışma Masası · kurulum sahnesi (13.12): "Masanı kur" penceresinin ve "Kim çalışıyor?" kapısının arkasındaki gece göğü.
   Yıldızlar yavaşça süzülür; birkaç saniyede bir bir kısmı toplanıp ders dünyasından bir takımyıldız çizer
   (üçgen, pi, kitap, karekök, yıldız, kâğıt uçak, ampul, tik, kalem), sonra dağılır. Ara sıra bir yıldız kayar.
   Tek <canvas>; ağ isteği, resim, yazı yok. Saniyede en çok ~30 kare; sekme gizliyken ve sahne kaldırılınca durur.
   prefers-reduced-motion: hareket yok, iki takımyıldızı çizili tek durağan kare. Yüksek kontrast temasında sahne kurulmaz.
   Kullanım: var kaldir = CM.kurSahne.ac(kap, kutuAl)
     kap    : sahnenin ilk çocuk olarak ekleneceği kapsayıcı ("sahneli" sınıfı verilir); null → <body> (pencerenin arkası).
     kutuAl : öndeki kutuyu (pencere / kart) veren işlev; takımyıldızlar onun dışında kalan boşluğa çizilir. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  /* Şekiller: 20×20'lik karede (−10…10) kesik çizgi dizileri; her köşeye bir yıldız oturur. */
  var SEKIL = [
    [[-8, 7, 8, 7, -8, -7, -8, 7]],                                                   // dik üçgen
    [[-8, -5, 8, -5], [-3, -5, -5, 7], [4, -5, 5, 7]],                                // pi
    [[0, -4, -9, -6, -9, 5, 0, 7, 9, 5, 9, -6, 0, -4, 0, 7]],                         // açık kitap
    [[-9, 1, -6, 0, -3, 7, 1, -7, 9, -7]],                                            // karekök
    [[0, -9, 5.3, 7.3, -8.6, -2.8, 8.6, -2.8, -5.3, 7.3, 0, -9]],                     // yıldız
    [[-9, -1, 9, -7, 2, 8, -1, 2, -9, -1], [-1, 2, 9, -7]],                           // kâğıt uçak
    [[-3, 5, -3, 2, -6, -1, -6, -5, -3, -8, 3, -8, 6, -5, 6, -1, 3, 2, 3, 5, -3, 5], [-2, 8, 2, 8]],   // ampul
    [[-8, 0, -3, 6, 8, -6]],                                                          // tik
    [[-8, 8, -7, 4, 4, -7, 8, -3, -3, 8, -8, 8], [-7, 4, -3, 8]]                      // kalem
  ];
  var T1 = 1.6, T2 = 1.9, T3 = 3, T4 = 1.3, T5 = 1.2;   // toplan · çiz · bekle · dağıl · dinlen (sn)
  var YESIL = '112,228,192';
  function yum(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }

  function ac(kap, kutuAl) {
    var bos = function () { };
    if (document.documentElement.getAttribute('data-tema') === 'kontrast') return bos;
    var d = document.createElement('div'), c = document.createElement('canvas'), g = c.getContext && c.getContext('2d');
    if (!g) return bos;
    d.className = 'kur-sahne'; d.setAttribute('aria-hidden', 'true'); d.appendChild(c);
    if (kap) { kap.classList.add('sahneli'); kap.insertBefore(d, kap.firstChild); } else document.body.appendChild(d);

    var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var W = 0, H = 0, oran = 1, yildiz = [], kurulu = [], tur = 0, t = 0, son = 0, rid = 0, kayan = null, kayZaman = 6, bitti = false;
    var tohum = 11; function rs() { tohum = (tohum * 9301 + 49297) % 233280; return tohum / 233280; }   // sabit tohum: yıldızlar her açılışta aynı yerde

    function olc() {
      var w = d.clientWidth || window.innerWidth, h = d.clientHeight || window.innerHeight;
      var az = w * h < 400000 || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2;
      var n = az ? 26 : 46, i;
      if (W) yildiz.forEach(function (s) { s.x *= w / W; s.y *= h / H; });
      W = w; H = h; oran = Math.min(window.devicePixelRatio || 1, az ? 1.5 : 2);
      c.width = Math.round(W * oran); c.height = Math.round(H * oran);
      for (i = yildiz.length; i < n; i++) yildiz.push({ x: rs() * W, y: rs() * H, vx: (rs() - .5) * 7, vy: (rs() - .5) * 5, r: .8 + rs() * 1.2, f: rs() * 6.3, w: .6 + rs() * 1.4, b: null, tx: 0, ty: 0 });
    }
    /* Öndeki kutunun dışında kalan en geniş (en çok iki) boşluk: [x, y, en, boy] */
    function bosluklar() {
      var k = kutuAl && kutuAl(), r = k && k.getBoundingClientRect ? k.getBoundingClientRect() : null;
      if (!r || !r.width) return [[0, 0, W, H]];
      return [[0, 0, r.left, H], [r.right, 0, W - r.right, H], [0, 0, W, r.top], [0, r.bottom, W, H - r.bottom]]
        .sort(function (a, b) { return Math.min(b[2], b[3]) - Math.min(a[2], a[3]); })
        .filter(function (b, i) { return i < 2 && Math.min(b[2], b[3]) >= 64; });
    }
    /* b boşluğuna sıradaki şekli kurar: köşelere en yakın boş yıldızlar atanır. */
    function kur(b, oyna) {
      var S = SEKIL[tur++ % SEKIL.length], olcek = Math.max(30, Math.min(150, Math.min(b[2], b[3]) * .34)) / 10;
      var cx = b[0] + b[2] / 2 + (oyna && b[2] > b[3] ? (Math.random() - .5) * b[2] * .3 : 0);
      var cy = b[1] + b[3] / 2 + (oyna && b[3] >= b[2] ? (Math.random() - .5) * b[3] * .3 : 0);
      var f = { c: [], u: 0, n: [], t0: t }, gor = {};
      S.forEach(function (st) {
        var p = [], i, x, y, a, en, eu, u;
        for (i = 0; i < st.length; i += 2) {
          x = cx + st[i] * olcek; y = cy + st[i + 1] * olcek; p.push(x, y);
          if (i) f.u += Math.hypot(x - p[i - 2], y - p[i - 1]);
          a = st[i] + ',' + st[i + 1];
          if (gor[a]) continue;
          gor[a] = 1; en = null; eu = 1e9;
          yildiz.forEach(function (s) { if (!s.b && (u = Math.hypot(s.x - x, s.y - y)) < eu) { eu = u; en = s; } });
          if (en) { en.b = f; en.tx = x; en.ty = y; f.n.push(en); }
        }
        f.c.push(p);
      });
      return f;
    }
    function birak(f) { f.n.forEach(function (s) { s.b = null; }); }

    function ciz(dt) {
      var i, j, s, f, x, y, e, a, q, p, kalan, u, k;
      g.setTransform(oran, 0, 0, oran, 0, 0);
      g.clearRect(0, 0, W, H);
      g.lineCap = g.lineJoin = 'round';
      for (j = 0; j < kurulu.length; j++) {
        f = kurulu[j]; q = t - f.t0;
        f.e = q < T1 + T2 + T3 ? yum(q / T1) : 1 - yum((q - T1 - T2 - T3) / T4);
        a = q < T1 + T2 + T3 ? 1 : Math.max(0, 1 - (q - T1 - T2 - T3) / (T4 * .6));
        kalan = yum((q - T1) / T2) * f.u;
        if (kalan <= 0 || a <= 0) continue;
        g.beginPath();
        for (i = 0; i < f.c.length && kalan > 0; i++) {
          p = f.c[i]; g.moveTo(p[0], p[1]);
          for (k = 2; k < p.length && kalan > 0; k += 2) {
            u = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); e = Math.min(1, kalan / u); kalan -= u;
            g.lineTo(p[k - 2] + (p[k] - p[k - 2]) * e, p[k - 1] + (p[k + 1] - p[k - 1]) * e);
          }
        }
        g.strokeStyle = 'rgba(' + YESIL + ',' + (.16 * a) + ')'; g.lineWidth = 6; g.stroke();
        g.strokeStyle = 'rgba(' + YESIL + ',' + (.8 * a) + ')'; g.lineWidth = 1.4; g.stroke();
      }
      for (i = 0; i < yildiz.length; i++) {
        s = yildiz[i];
        if (dt) {
          s.x += s.vx * dt; s.y += s.vy * dt;
          if (s.x < -8) s.x += W + 16; else if (s.x > W + 8) s.x -= W + 16;
          if (s.y < -8) s.y += H + 16; else if (s.y > H + 8) s.y -= H + 16;
        }
        e = s.b ? s.b.e : 0; x = s.x + (s.tx - s.x) * e; y = s.y + (s.ty - s.y) * e;
        a = .4 + .5 * (.5 + .5 * Math.sin(t * s.w + s.f));
        if (e > .02) {
          g.fillStyle = 'rgba(' + YESIL + ',' + (.2 * e) + ')';
          g.beginPath(); g.arc(x, y, 7, 0, 6.3); g.fill();
        }
        g.fillStyle = 'rgba(234,246,242,' + (a + (1 - a) * e) + ')';
        g.beginPath(); g.arc(x, y, s.r + e * 1.1, 0, 6.3); g.fill();
      }
      if (kayan) {
        q = (t - kayan.t0) / .9;
        if (q >= 1) kayan = null;
        else {
          x = kayan.x + kayan.vx * q; y = kayan.y + kayan.vy * q;
          a = g.createLinearGradient(x, y, x - kayan.vx * .22, y - kayan.vy * .22);
          a.addColorStop(0, 'rgba(234,246,242,' + (.85 * Math.sin(q * 3.14)) + ')'); a.addColorStop(1, 'rgba(234,246,242,0)');
          g.strokeStyle = a; g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x - kayan.vx * .22, y - kayan.vy * .22); g.stroke();
        }
      }
    }
    function kare(z) {
      rid = 0;
      if (bitti || !d.isConnected) return;
      rid = window.requestAnimationFrame(kare);
      if (z - son < 30) return;                       // en çok ~30 kare/sn
      var dt = Math.min(.1, (z - son) / 1000), f = kurulu[0], b; son = z; t += dt;
      if (f && t - f.t0 > T1 + T2 + T3 + T4 + T5) { birak(f); kurulu.length = 0; f = null; }
      if (!f && t > .5) { b = bosluklar(); if (b.length) kurulu.push(kur(b[tur % b.length], true)); }
      if (!kayan && t > kayZaman) {
        kayZaman = t + 9 + Math.random() * 9;
        kayan = { t0: t, x: Math.random() * W * .8, y: Math.random() * H * .35, vx: W * .3 + 120, vy: H * .12 + 60 };
      }
      ciz(dt);
    }
    /* Azaltılmış hareket: en geniş iki boşlukta birer takımyıldızı, tümüyle çizili tek kare. */
    function duragan() {
      kurulu.forEach(birak); kurulu.length = 0; kayan = null; tur = 1; t = T1 + T2;
      bosluklar().forEach(function (b) { var f = kur(b, false); f.t0 = 0; kurulu.push(f); });
      ciz(0);
    }
    function dur() { if (rid) { window.cancelAnimationFrame(rid); rid = 0; } }
    function basla() {
      dur();
      if (bitti || document.hidden) return;
      if (mq && mq.matches) { window.requestAnimationFrame(function () { if (!bitti) duragan(); }); return; }   // yerleşim bittikten sonra ölç
      kurulu.forEach(birak); kurulu.length = 0; t = 0; son = 0;
      rid = window.requestAnimationFrame(kare);
    }
    function boyut() { olc(); basla(); }
    function kaldir() {
      if (bitti) return; bitti = true; dur();
      window.removeEventListener('resize', boyut); document.removeEventListener('visibilitychange', basla);
      if (mq && mq.removeEventListener) mq.removeEventListener('change', basla);
      if (d.parentNode) d.parentNode.removeChild(d);
      if (kap) kap.classList.remove('sahneli');
      yildiz.length = kurulu.length = 0;
    }
    window.addEventListener('resize', boyut); document.addEventListener('visibilitychange', basla);
    if (mq && mq.addEventListener) mq.addEventListener('change', basla);
    olc(); basla();
    return function () { kaldir(); };
  }

  CM.kurSahne = { ac: ac };
})();
