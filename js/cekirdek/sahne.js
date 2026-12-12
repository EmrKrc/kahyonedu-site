/* Kahyon Çalışma Masası · canlı arka plan sahnesi (12.12 görsel dil).
   Yalnız "Kim çalışıyor?" kapısında ve açılış ekranında kullanılır; masa içi ekranlarda sahne YOKTUR (dikkati dağıtmasın).
   Günün saatine uyar: sabah / gündüz / akşam / gece. Yavaş süzülen ışık lekeleri, geceleyin seyrek yıldız, ara sıra geçen küçük kâğıt uçak.
   Saf DOM + CSS: ağ isteği yok; animasyon yalnız transform/opacity (css/masa.css "Görsel dil 12.12"). prefers-reduced-motion'da hareket durur, durağan görüntü kalır.
   Kullanım: CM.sahne.yap({donem:'gece'?}) → <div class="sahne-arka" aria-hidden="true">; kapsayıcıya ilk çocuk olarak eklenir, kapsayıcıya "sahneli" sınıfı verilir. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var SVGNS = 'http://www.w3.org/2000/svg';

  function donem(t) {
    var h = (t || new Date()).getHours();
    if (h >= 5 && h < 10) return 'sabah';
    if (h >= 10 && h < 17) return 'gunduz';
    if (h >= 17 && h < 20) return 'aksam';
    return 'gece';
  }
  function div(sinif, stil) { var e = document.createElement('div'); e.className = sinif; if (stil) e.setAttribute('style', stil); return e; }
  function svg(sinif, vb, ic) {
    var s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('class', sinif); s.setAttribute('viewBox', vb); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false'); s.setAttribute('preserveAspectRatio', 'none');
    ic.forEach(function (p) { var y = document.createElementNS(SVGNS, 'path'); Object.keys(p).forEach(function (k) { y.setAttribute(k, p[k]); }); s.appendChild(y); });
    return s;
  }
  function ucak(sinif) {
    var s = svg('sa-ucak ' + sinif, '0 0 24 24', [{ d: 'M2.5 11 21.5 3.5 15.5 20.5 12 13.2z', class: 'sa-u1' }, { d: 'M12 13.2 21.5 3.5 9 12.2 10 17.5z', class: 'sa-u2' }]);
    s.removeAttribute('preserveAspectRatio');
    return s;
  }
  /* Sabit tohumlu "rastgele": her açılışta yıldızlar aynı yerde durur (titremez, hesap yok). */
  function tohum(n) { var x = n * 9301 + 49297; return function () { x = (x * 9301 + 49297) % 233280; return x / 233280; }; }

  function yap(o) {
    o = o || {};
    var dn = o.donem || donem(), kok = div('sahne-arka');
    kok.setAttribute('data-donem', dn); kok.setAttribute('aria-hidden', 'true');
    kok.appendChild(div('sa-cisim'));
    kok.appendChild(div('sa-isik sa-i1')); kok.appendChild(div('sa-isik sa-i2')); kok.appendChild(div('sa-isik sa-i3'));
    var y = div('sa-yildizlar'), r = tohum(7), i;
    for (i = 0; i < 30; i++) {
      var b = r() < .3;
      y.appendChild(div('sa-yildiz' + (b ? ' sa-p' : ''), 'left:' + (r() * 98 + 1).toFixed(1) + '%;top:' + (r() * 62 + 2).toFixed(1) + '%;--b:' + (r() < .25 ? 3 : 2) + 'px;' + (b ? '--g:' + (r() * 6).toFixed(1) + 's;--s:' + (3 + r() * 3).toFixed(1) + 's' : '')));
    }
    kok.appendChild(y);
    kok.appendChild(ucak('sa-u-bir')); kok.appendChild(ucak('sa-u-iki'));
    kok.appendChild(svg('sa-tepe sa-tepe2', '0 0 100 30', [{ d: 'M0 30V14C12 8 24 9 36 13S62 21 78 15 92 8 100 11V30z' }]));
    kok.appendChild(svg('sa-tepe sa-tepe1', '0 0 100 30', [{ d: 'M0 30V19C16 13 30 20 48 22S80 14 100 18V30z' }]));
    kok.appendChild(div('sa-karart'));
    return kok;
  }
  /* kap'a sahneyi ekler (ilk çocuk) ve "sahneli" sınıfını verir; geri verdiği işlev sahneyi kaldırır. */
  function ekle(kap, o) {
    if (!kap) return function () { };
    var s = yap(o);
    kap.classList.add('sahneli');
    kap.insertBefore(s, kap.firstChild);
    return function () { if (s.parentNode) s.parentNode.removeChild(s); kap.classList.remove('sahneli'); };
  }

  CM.sahne = { yap: yap, ekle: ekle, donem: donem };
})();
