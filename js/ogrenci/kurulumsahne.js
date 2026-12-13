/* Kahyon Çalışma Masası · kurulum sahnesi (13.12, 2. sürüm): "Masanı kur" penceresinin ve "Kim çalışıyor?" kapısının arkasındaki gece göğü.
   Üç derinlikte yıldız (fareyle çok hafif kayar); iki boşlukta aynı anda iki takımyıldız: yıldızlar toplanır, ışıklı bir uç şekli çizer, şekil parlar ve söner.
   Ara sıra kayan, nadiren kuyruklu yıldız. Üstte dalgalanan kutup ışığı; ufuk rengi saate göre (sabah pembe, akşam turuncu).
   Göğe dokununca kıvılcım patlar ve oraya yeni bir yıldız yerleşir; kutuya yazarken kıvılcım süzülür, 4 haneli şifre tamamlanınca küçük kutlama. Açılışta yıldızlar yerine oturur; kapanışta ışık dalgasıyla dağılır (en çok 650 ms). Bulut CSS'tedir (.kur-sahne::before/::after).
   Tek <canvas>; ağ, resim, yazı yok. Sekme gizliyken durur. prefers-reduced-motion: tek durağan kare. Yüksek kontrastta kurulmaz.
   CM.kurSahne.ac(kap, kutuAl) → kaldır işlevi. kap: kapsayıcı ("sahneli" sınıfı verilir) ya da null → <body>; kutuAl: öndeki kutuyu veren işlev (şekiller dışındaki boşluğa çizilir). */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var D = Math.PI / 180, YESIL = '112,228,192', AK = '236,248,244';
  /* Şekil parçaları 20×20'lik karede (−10…10): p = köşe dizisi, y = yıldız oturan köşe sıraları. */
  function C(p) { var y = [], i; for (i = 0; i < p.length / 2; i++) y.push(i); return { p: p, y: y }; } // kırık çizgi, her köşe yıldız
  function S(p) { return { p: p, y: [] }; } // yıldızsız çizgi
  function E(cx, cy, rx, ry, don, a0, a1, n, adim) { // elips yayı; adim: kaç köşede bir yıldız
    var p = [], y = [], c = Math.cos(don * D), s = Math.sin(don * D), i, a, u, v;
    for (i = 0; i <= n; i++) {
      a = (a0 + (a1 - a0) * i / n) * D; u = rx * Math.cos(a); v = ry * Math.sin(a);
      p.push(cx + u * c - v * s, cy + u * s + v * c);
      if (adim && i < n && i % adim === 0) y.push(i);
    }
    return { p: p, y: y };
  }
  function dna() {
    var a = [], b = [], L = [], i, y, x, n = 24;
    for (i = 0; i <= n; i++) {
      y = -9 + 18 * i / n; x = 3.8 * Math.sin(i / n * 540 * D); a.push(x, y); b.push(-x, y);
      if (i % 2 === 0 && Math.abs(x) > 1.2) L.push(S([x, y, -x, y]));
    }
    return [{ p: a, y: [0, 4, 12, 20, 24] }, { p: b, y: [0, 4, 12, 20, 24] }].concat(L);
  }
  var SEKIL = [
    [E(0, 0, 9.4, 3.4, 0, 0, 360, 28, 14), E(0, 0, 9.4, 3.4, 60, 0, 360, 28, 14), E(0, 0, 9.4, 3.4, 120, 0, 360, 28, 14), E(0, 0, 1.1, 1.1, 0, 0, 360, 8, 8)], // atom
    [C([0, -9.5, 2.2, -6.5, 3, -3, 3, 3, 6, 7, 3, 5.5, -3, 5.5, -6, 7, -3, 3, -3, -3, -2.2, -6.5, 0, -9.5]), E(0, -2.2, 1.5, 1.5, 0, 0, 360, 10), S([-1.6, 5.5, 0, 9.6, 1.6, 5.5])], // roket
    dna(),
    [C([0, -4, -9, -6, -9, 5, 0, 7, 9, 5, 9, -6, 0, -4, 0, 7]), S([-6.5, -2.6, -2.5, -1.6]), S([-6.5, .6, -2.5, 1.6]), S([2.5, -1.6, 6.5, -2.6]), S([2.5, 1.6, 6.5, .6])], // açık kitap
    [E(0, 0, 5, 5, 0, 0, 360, 24, 6), E(0, 0, 9.6, 2.7, -20, -34, 214, 26, 13)], // halkalı gezegen
    [C([-8, -5, 8, -5]), C([-3, -5, -5, 7]), C([4, -5, 5, 7])], // pi
    [C([0, -6, 9, -2, 0, 2, -9, -2, 0, -6]), C([-5, -.2, -5, 4.5, 0, 6.6, 5, 4.5, 5, -.2]), C([0, -2, 7, -1.2, 7, 5])], // mezuniyet kepi
    [C([-3, 2, 1.8, 2, -3, -4.4, -3, 2]), C([-3, 2, -3, 6.8, 1.8, 6.8, 1.8, 2]), C([-3, -4.4, -9.4, -4.4, -9.4, 2, -3, 2]), C([1.8, 2, 8.2, -2.8, 3.4, -9.2, -3, -4.4])], // Pisagor
    [E(0, -3, 5.6, 5.6, 0, 118, 422, 22, 11), C([-2.6, 2, -2.6, 6, 2.6, 6, 2.6, 2]), S([-1.5, 2, -1.5, -1.2, 0, -3.2, 1.5, -1.2, 1.5, 2]), S([-1.5, 8.2, 1.5, 8.2])], // ampul
    [C([-9, 1, -6, 0, -3, 7, 1, -7, 9, -7]), C([3, -3, 7.4, 3]), C([7.4, -3, 3, 3])], // karekök x
    [C([-2, -9, -2, -3, -7, 7, 7, 7, 2, -3, 2, -9]), S([-3.2, -9, 3.2, -9]), S([-4.6, 2.2, 4.6, 2.2]), E(-1.5, 4.6, .9, .9, 0, 0, 360, 8), E(1.8, 3.9, .6, .6, 0, 0, 360, 8)] // deney şişesi
  ];
  var T1 = 1.4, T2 = 3.2, T3 = 3.4, T4 = 1.4, T5 = .8; // toplan · çiz · bekle · sön · dinlen (sn)
  function yum(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }

  function ac(kap, kutuAl) {
    var bos = function () { };
    if (document.documentElement.getAttribute('data-tema') === 'kontrast') return bos;
    var d = document.createElement('div'), c = document.createElement('canvas'), g = c.getContext && c.getContext('2d');
    if (!g) return bos;
    d.className = 'kur-sahne'; d.setAttribute('aria-hidden', 'true'); d.appendChild(c);
    if (kap) { kap.classList.add('sahneli'); kap.insertBefore(d, kap.firstChild); } else document.body.appendChild(d);

    var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var az = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2; // zayıf cihaz: daha az yıldız, 30 kare/sn
    var W = 0, H = 0, oran = 1, yildiz = [], yuva = [{ f: null, z: 1 }, { f: null, z: 3.4 }], ucan = [];
    var tur = 0, t = 0, son = 0, rid = 0, kayZ = 5, kuyZ = 14 + Math.random() * 10, cikT = -1, bitti = false, sokuldu = false;
    var hx = 0, hy = 0, px = 0, py = 0; // fare kayması (hedef, yumuşatılmış)
    var kiv = [], ekY = 0, saat = new Date().getHours(); // kıvılcımlar (yazınca / dokununca), dokunarak eklenen yıldız sayısı, ufuk rengi için saat
    /* Ufuk: sabah (05–09) gün doğumu pembesi, akşam (17–21) gün batımı turuncusu, gece yalnız serin yeşil. */
    var UFUK = saat >= 5 && saat < 9 ? ['255,170,150', '255,214,170', .3] : saat >= 17 && saat < 21 ? ['255,150,90', '200,110,190', .28] : ['70,200,170', '80,120,230', .14];
    var tohum = 11; function rs() { tohum = (tohum * 9301 + 49297) % 233280; return tohum / 233280; } // sabit tohum: yıldızlar her açılışta aynı yerde

    function olc() {
      var w = d.clientWidth || window.innerWidth, h = d.clientHeight || window.innerHeight, i, z;
      var n = Math.max(40, Math.min(160, Math.round(w * h / 8500))); if (az) n = Math.round(n * .6);
      if (W) yildiz.forEach(function (s) { s.x *= w / W; s.y *= h / H; });
      W = w; H = h; oran = Math.min(window.devicePixelRatio || 1, az ? 1.5 : 2);
      c.width = Math.round(W * oran); c.height = Math.round(H * oran);
      for (i = yildiz.length; i < n; i++) {
        z = i % 5 === 0 ? 1 : i % 5 < 3 ? .3 : .6; // %20 yakın, %40 uzak, %40 orta
        yildiz.push({ x: rs() * W, y: rs() * H, vx: (rs() - .5) * 9 * z, vy: (rs() - .5) * 6 * z, r: .35 + z * (.5 + rs() * .9), f: rs() * 6.3, w: .5 + rs() * 1.6, z: z, k: rs() < .14 ? 1 : rs() < .1 ? 2 : 0, b: null, tx: 0, ty: 0 });
      }
    }
    /* Öndeki kutunun dışında kalan en geniş (en çok iki) boşluk: [x, y, en, boy] */
    function bosluklar() {
      var k = kutuAl && kutuAl(), r = k && k.getBoundingClientRect ? k.getBoundingClientRect() : null;
      if (!r || !r.width) return [[0, 0, W, H]];
      return [[0, 0, r.left, H], [r.right, 0, W - r.right, H], [0, 0, W, r.top], [0, r.bottom, W, H - r.bottom]]
        .sort(function (a, b) { return Math.min(b[2], b[3]) - Math.min(a[2], a[3]); })
        .filter(function (b, i) { return i < 2 && Math.min(b[2], b[3]) >= 64; });
    }
    /* b boşluğuna sıradaki şekli kurar: yıldızlı köşelere en yakın boş (orta/yakın katman) yıldızlar atanır. */
    function kur(b, oyna) {
      var S_ = SEKIL[tur++ % SEKIL.length], olcek = Math.max(30, Math.min(150, Math.min(b[2], b[3]) * .42)) / 10;
      var pay = oyna ? Math.max(0, Math.max(b[2], b[3]) - olcek * 24) * (Math.random() - .5) * .8 : 0;
      var cx = b[0] + b[2] / 2 + (b[2] > b[3] ? pay : 0), cy = b[1] + b[3] / 2 + (b[2] > b[3] ? 0 : pay);
      var f = { c: [], u: 0, n: [], t0: t, e: 0, kal: olcek > 8 ? 1.9 : 1.4 }, gor = {};
      S_.forEach(function (st) {
        var p = [], i;
        for (i = 0; i < st.p.length; i += 2) {
          p.push(cx + st.p[i] * olcek, cy + st.p[i + 1] * olcek);
          if (i) f.u += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        }
        st.y.forEach(function (j) {
          var x = p[j * 2], y = p[j * 2 + 1], a = Math.round(x) + ',' + Math.round(y), en = null, eu = 1e9, u;
          if (gor[a] || f.n.length >= 14) return;
          gor[a] = 1;
          yildiz.forEach(function (s) { if (!s.b && s.z > .5 && (u = Math.hypot(s.x - x, s.y - y)) < eu) { eu = u; en = s; } });
          if (en) { en.b = f; en.tx = x; en.ty = y; f.n.push(en); }
        });
        f.c.push(p);
      });
      return f;
    }
    function birak(y) { if (y.f) y.f.n.forEach(function (s) { s.b = null; }); y.f = null; }
    function iz(x, y, x2, y2, renk, alfa, kalinlik) { // baştan kuyruğa sönen çizgi
      var a = g.createLinearGradient(x, y, x2, y2);
      a.addColorStop(0, 'rgba(' + renk + ',' + alfa + ')'); a.addColorStop(1, 'rgba(' + renk + ',0)');
      g.strokeStyle = a; g.lineWidth = kalinlik; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    }
    function nokta(x, y, r, renk, alfa) { g.fillStyle = 'rgba(' + renk + ',' + alfa + ')'; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }

    function ciz(dt) {
      var i, j, k, s, f, o, x, y, e, a, q, p, kalan, u, par, ux, uy, bx, by;
      var gq = yum(t / 1.1), cq = cikT < 0 ? 0 : Math.min(1, (t - cikT) / .6), mx = W / 2, my = H / 2;
      px += (hx - px) * Math.min(1, dt * 4); py += (hy - py) * Math.min(1, dt * 4);
      g.setTransform(oran, 0, 0, oran, 0, 0);
      g.clearRect(0, 0, W, H);
      g.lineCap = g.lineJoin = 'round';
      ufuk(); aurora();
      /* takımyıldız çizgileri */
      for (j = 0; j < yuva.length; j++) {
        f = yuva[j].f; if (!f) continue;
        q = t - f.t0;
        f.e = q < T1 + T2 + T3 ? yum(q / T1) : 1 - yum((q - T1 - T2 - T3) / T4);
        a = (q < T1 + T2 + T3 ? 1 : Math.max(0, 1 - (q - T1 - T2 - T3) / (T4 * .7))) * (1 - cq);
        e = (q - T1) / T2; kalan = (e > 1 ? 1 : e) * f.u;
        par = q > T1 + T2 ? Math.max(0, 1 - (q - T1 - T2) / .8) : 0; // tamamlanma parıltısı
        if (kalan <= 0 || a <= 0) continue;
        g.beginPath();
        for (i = 0; i < f.c.length && kalan > 0; i++) {
          p = f.c[i]; g.moveTo(p[0], p[1]);
          for (k = 2; k < p.length && kalan > 0; k += 2) {
            u = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]) || .01; s = Math.min(1, kalan / u); kalan -= u;
            ux = p[k - 2] + (p[k] - p[k - 2]) * s; uy = p[k - 1] + (p[k + 1] - p[k - 1]) * s;
            g.lineTo(ux, uy);
          }
        }
        g.strokeStyle = 'rgba(' + YESIL + ',' + ((.15 + .3 * par) * a) + ')'; g.lineWidth = 6 + 9 * par; g.stroke();
        g.strokeStyle = 'rgba(' + YESIL + ',' + ((.8 + .2 * par) * a) + ')'; g.lineWidth = f.kal; g.stroke();
        if (par) { g.strokeStyle = 'rgba(' + AK + ',' + (.7 * par * a) + ')'; g.lineWidth = f.kal * .7; g.stroke(); }
        if (e > 0 && e < 1) { nokta(ux, uy, 10, YESIL, .22 * a); nokta(ux, uy, 5, YESIL, .4 * a); nokta(ux, uy, 2.4, AK, a); } // çizen ışık ucu
      }
      /* yıldızlar */
      for (i = 0; i < yildiz.length; i++) {
        s = yildiz[i];
        if (dt) {
          s.x += s.vx * dt; s.y += s.vy * dt;
          if (s.x < -8) s.x += W + 16; else if (s.x > W + 8) s.x -= W + 16;
          if (s.y < -8) s.y += H + 16; else if (s.y > H + 8) s.y -= H + 16;
        }
        e = s.b ? s.b.e : 0; par = s.b && t - s.b.t0 > T1 + T2 ? Math.max(0, 1 - (t - s.b.t0 - T1 - T2) / .8) : 0;
        bx = s.x + px * s.z * 22 + (s.x - mx) * (1 - gq) * .45; by = s.y + py * s.z * 22 + (s.y - my) * (1 - gq) * .45;
        x = bx + (s.tx - bx) * e; y = by + (s.ty - by) * e;
        a = (.25 + .35 * s.z + .4 * (.5 + .5 * Math.sin(t * s.w + s.f)) * (.5 + .5 * s.z)); if (a > 1) a = 1;
        a = (a + (1 - a) * e) * gq;
        if (cq) { u = Math.hypot(x - mx, y - my) || 1; q = cq * cq * (90 + u * .9) / u; x += (x - mx) * q; y += (y - my) * q; a *= 1 - cq * .7; }
        if (e > .02) nokta(x, y, 7 + 5 * par, YESIL, (.2 + .25 * par) * e * (1 - cq));
        g.globalAlpha = a; g.fillStyle = s.k === 1 ? '#9ff0d8' : s.k === 2 ? '#ffe7bd' : '#ecf8f4';
        u = s.r + e * 1.2 + par;
        if (u < .9) g.fillRect(x - u, y - u, u * 2, u * 2); else { g.beginPath(); g.arc(x, y, u, 0, 6.3); g.fill(); }
        g.globalAlpha = 1;
      }
      /* kapanış ışık dalgası */
      if (cq) {
        u = cq * Math.hypot(W, H) * .62;
        g.strokeStyle = 'rgba(' + YESIL + ',' + (.16 * (1 - cq)) + ')'; g.lineWidth = 10 + cq * 50; g.beginPath(); g.arc(mx, my, u, 0, 6.3); g.stroke();
        g.strokeStyle = 'rgba(' + AK + ',' + (.6 * (1 - cq)) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(mx, my, u, 0, 6.3); g.stroke();
      }
      /* kayan yıldız ve kuyruklu yıldız */
      for (i = ucan.length - 1; i >= 0; i--) {
        o = ucan[i]; q = (t - o.t0) / o.s;
        if (q >= 1) { ucan.splice(i, 1); continue; }
        x = o.x + o.vx * q; y = o.y + o.vy * q; a = Math.min(1, Math.sin(q * 3.14) * (o.k ? 4 : 1.3)) * (1 - cq);
        if (o.k) { iz(x, y, x - o.vx * o.b * 1.5, y - o.vy * o.b * 1.5, YESIL, .16 * a, 12); nokta(x, y, 8, YESIL, .22 * a); }
        iz(x, y, x - o.vx * o.b, y - o.vy * o.b, AK, .9 * a, o.k ? 3 : 1.7);
        nokta(x, y, o.k ? 2.6 : 1.5, AK, a);
      }
      /* kıvılcımlar */
      for (i = kiv.length - 1; i >= 0; i--) {
        o = kiv[i]; q = (t - o.t0) / o.s;
        if (q >= 1) { kiv.splice(i, 1); continue; }
        if (dt) { o.vy += o.g * dt; o.vx *= 1 - dt * 1.6; o.x += o.vx * dt; o.y += o.vy * dt; }
        a = (1 - q) * (1 - cq); u = o.r * (1 - q * .5);
        if (o.halka) { g.strokeStyle = 'rgba(' + o.renk + ',' + (.5 * a) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(o.x, o.y, o.r + q * o.buyu, 0, 6.3); g.stroke(); continue; }
        nokta(o.x, o.y, u * 3.2, o.renk, .18 * a); nokta(o.x, o.y, u, o.renk, a);
        if (u > 1.4) { g.strokeStyle = 'rgba(' + AK + ',' + (.7 * a) + ')'; g.lineWidth = 1; g.beginPath(); g.moveTo(o.x - u * 2.4, o.y); g.lineTo(o.x + u * 2.4, o.y); g.moveTo(o.x, o.y - u * 2.4); g.lineTo(o.x, o.y + u * 2.4); g.stroke(); }
      }
    }
    function ufuk() {
      var a = g.createLinearGradient(0, H * .55, 0, H);
      a.addColorStop(0, 'rgba(' + UFUK[0] + ',0)'); a.addColorStop(.7, 'rgba(' + UFUK[0] + ',' + (UFUK[2] * .55) + ')'); a.addColorStop(1, 'rgba(' + UFUK[1] + ',' + UFUK[2] + ')');
      g.fillStyle = a; g.fillRect(0, H * .55, W, H * .45);
    }
    /* Kutup ışığı: göğün üstünde yavaşça dalgalanan üç ışık perdesi. */
    function aurora() {
      var b, x, y, adim = Math.max(24, W / 28), tepe, renk = ['112,228,192', '90,200,235', '150,140,255'], gq = yum(t / 1.6);
      for (b = 0; b < 3; b++) {
        tepe = H * (.1 + b * .065);
        var a = g.createLinearGradient(0, tepe - H * .05, 0, tepe + H * .2);
        a.addColorStop(0, 'rgba(' + renk[b] + ',0)'); a.addColorStop(.35, 'rgba(' + renk[b] + ',' + ((.12 - b * .025) * gq) + ')'); a.addColorStop(1, 'rgba(' + renk[b] + ',0)');
        g.fillStyle = a; g.beginPath();
        for (x = -adim; x <= W + adim; x += adim) {
          y = tepe + Math.sin(x * .0042 + t * (.22 + b * .07) + b * 2.1) * H * .035 + Math.sin(x * .011 - t * .35 + b) * H * .012;
          if (x === -adim) g.moveTo(x, y); else g.lineTo(x, y);
        }
        for (x = W + adim; x >= -adim; x -= adim) {
          y = tepe + H * .2 + Math.sin(x * .0035 + t * .18 + b) * H * .03;
          g.lineTo(x, y);
        }
        g.closePath(); g.fill();
      }
    }
    /* Kıvılcım saçar. tur: 'yaz' (yazarken yukarı süzülür), 'dokun' (dört yana patlar), 'tamam' (halka + bolca kıvılcım). */
    function sac(x, y, tur) {
      if (bitti || !W || (mq && mq.matches)) return;
      var n = tur === 'yaz' ? 3 : tur === 'dokun' ? 18 : 30, i, aci, hiz, renk;
      for (i = 0; i < n; i++) {
        aci = tur === 'yaz' ? -Math.PI / 2 + (Math.random() - .5) * 1.4 : Math.random() * 6.3;
        hiz = tur === 'yaz' ? 40 + Math.random() * 70 : 90 + Math.random() * (tur === 'tamam' ? 260 : 170);
        renk = Math.random() < .55 ? YESIL : Math.random() < .5 ? '255,231,189' : AK;
        kiv.push({ x: x, y: y, vx: Math.cos(aci) * hiz, vy: Math.sin(aci) * hiz, g: tur === 'yaz' ? -18 : 60, t0: t, s: .7 + Math.random() * (tur === 'yaz' ? .6 : .9), r: (tur === 'yaz' ? 1 : 1.4) + Math.random() * (tur === 'yaz' ? 1.6 : 2.4), renk: renk });
      }
      if (tur !== 'yaz') kiv.push({ x: x, y: y, vx: 0, vy: 0, g: 0, t0: t, s: .7, r: 4, buyu: tur === 'tamam' ? 160 : 70, halka: 1, renk: YESIL });
      if (kiv.length > 260) kiv.splice(0, kiv.length - 260);
      if (!rid && !document.hidden) { son = 0; rid = window.requestAnimationFrame(kare); }
    }
    function kare(z) {
      rid = 0;
      if (sokuldu || !d.isConnected) return;
      rid = window.requestAnimationFrame(kare);
      if (z - son < (az ? 30 : 12)) return; // zayıf cihazda ~30, diğerlerinde ~60 kare/sn
      var dt = Math.min(.1, (z - son) / 1000), b = null, i, y, sag; son = z; t += dt;
      if (cikT < 0) {
        for (i = 0; i < yuva.length; i++) {
          y = yuva[i];
          if (y.f && t - y.f.t0 > T1 + T2 + T3 + T4) { birak(y); y.z = t + T5; }
          if (!y.f && t >= y.z) { b = b || bosluklar(); if (b[i]) y.f = kur(b[i], true); else y.z = t + 2; }
        }
        if (t > kayZ) {
          kayZ = t + 6 + Math.random() * 9; sag = Math.random() < .5 ? 1 : -1;
          ucan.push({ t0: t, s: .9, b: .28, x: W * (.5 - sag * .5 + sag * Math.random() * .6), y: Math.random() * H * .4, vx: sag * (W * .32 + 150), vy: H * .14 + 70 });
        }
        if (t > kuyZ) {
          kuyZ = t + 30 + Math.random() * 30; sag = Math.random() < .5 ? 1 : -1;
          ucan.push({ t0: t, s: 6.5, b: .13, k: 1, x: sag > 0 ? -40 : W + 40, y: H * (.06 + Math.random() * .3), vx: sag * (W + 80), vy: H * .22 });
        }
      }
      ciz(dt);
    }
    /* Azaltılmış hareket: en geniş iki boşlukta birer takımyıldızı, tümüyle çizili tek kare. */
    function duragan() {
      yuva.forEach(birak); ucan.length = 0; tur = 0; t = T1 + T2 + 1; px = py = hx = hy = 0;
      bosluklar().forEach(function (b, i) { if (yuva[i]) { yuva[i].f = kur(b, false); yuva[i].f.t0 = 0; } });
      ciz(0);
    }
    function dur() { if (rid) { window.cancelAnimationFrame(rid); rid = 0; } }
    function basla() {
      dur();
      if (bitti || document.hidden) return;
      if (mq && mq.matches) { window.requestAnimationFrame(function () { if (!bitti) duragan(); }); return; } // yerleşim bittikten sonra ölç
      son = 0; rid = window.requestAnimationFrame(kare);
    }
    function boyut() {
      olc(); yuva.forEach(birak);
      if (t > 1) { yuva[0].z = t + .4; yuva[1].z = t + 2.6; }
      basla();
    }
    function fare(ev) { if (ev.pointerType === 'mouse' && W) { hx = .5 - ev.clientX / W; hy = .5 - ev.clientY / H; } }
    /* Göğe dokununca (öndeki kutunun dışında) kıvılcım patlar ve oraya yeni bir yıldız yerleşir (en çok 40). */
    function dokun(ev) {
      var k = kutuAl && kutuAl(), r = k && k.getBoundingClientRect ? k.getBoundingClientRect() : null, x = ev.clientX, y = ev.clientY;
      if (r && r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return;
      sac(x, y, 'dokun');
      if (ekY < 40) { ekY++; yildiz.push({ x: x - px * 22, y: y - py * 22, vx: 0, vy: 0, r: 1.6 + Math.random() * .8, f: Math.random() * 6.3, w: .8 + Math.random(), z: 1, k: 1, b: null, tx: 0, ty: 0 }); }
    }
    /* Kutuda yazınca imlecin olduğu alandan kıvılcım süzülür; 4 haneli şifre tamamlanınca küçük bir kutlama. */
    function yaz(ev) {
      var el = ev.target, r, v;
      if (!el || !el.getBoundingClientRect || !(el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      r = el.getBoundingClientRect(); v = String(el.value || '');
      if (/^\d{4}$/.test(v) && (el.inputMode === 'numeric' || el.type === 'password')) { sac(r.left + r.width / 2, r.top, 'tamam'); return; }
      sac(r.left + Math.min(r.width - 12, 14 + v.length * 9), r.top + 4, 'yaz');
    }
    function sok() {
      if (sokuldu) return; sokuldu = true; dur();
      if (d.parentNode) d.parentNode.removeChild(d);
      yildiz.length = ucan.length = 0; yuva.forEach(function (y) { y.f = null; });
    }
    /* Sahneyi kaldırır. Hareket açıksa önce kısa kapanış: yıldızlar ışık dalgasıyla dağılır, sahne solar (650 ms), sonra DOM'dan çıkar.
       Kapıda kapsayıcı hemen kaldırıldığı için sahne bu süre boyunca <body>'ye taşınır. */
    function kaldir() {
      if (bitti) return; bitti = true;
      window.removeEventListener('resize', boyut); window.removeEventListener('pointermove', fare);
      window.removeEventListener('pointerdown', dokun); document.removeEventListener('input', yaz, true);
      document.removeEventListener('visibilitychange', basla);
      if (mq && mq.removeEventListener) mq.removeEventListener('change', basla);
      if (kap) kap.classList.remove('sahneli');
      if (!d.isConnected || document.hidden || (mq && mq.matches)) { sok(); return; }
      if (kap) document.body.appendChild(d);
      void d.offsetWidth; // geçiş başlangıcı için yerleşimi kesinleştir
      d.className = 'kur-sahne kur-cikis';
      cikT = t; window.setTimeout(sok, 650);
      if (!rid) rid = window.requestAnimationFrame(kare);
    }
    window.addEventListener('resize', boyut); window.addEventListener('pointermove', fare, { passive: true });
    window.addEventListener('pointerdown', dokun, { passive: true }); document.addEventListener('input', yaz, true);
    document.addEventListener('visibilitychange', basla);
    if (mq && mq.addEventListener) mq.addEventListener('change', basla);
    olc(); basla();
    return function () { kaldir(); };
  }

  CM.kurSahne = { ac: ac };
})();
