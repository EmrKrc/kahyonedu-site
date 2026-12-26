/* Kahyon Çalışma Masası · PDF'nin ilk sayfasını resme çevirir (13.12).
   Okuyucu: Mozilla pdf.js 6.5.438 (Apache-2.0, js/disari/pdfjs/, npm imzası doğrulandı). Masayla birlikte İNMEZ:
   yalnız bir PDF'yi resme çevirmek gerekince (büyük PDF'yi diğer cihaza taşırken, 4 MB üstü PDF seçilince) yüklenir.
   Dosya cihazdan çıkmaz; çeviri cihazın içinde, ayrı bir iş parçacığında yapılır. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var soz = null, SURE = 25000;
  function yukle() {
    if (soz) return soz;
    var taban = new URL('js/disari/pdfjs/', document.baseURI).href;
    soz = import(taban + 'pdf.min.js').then(function (m) {
      m.GlobalWorkerOptions.workerSrc = taban + 'pdf.worker.min.js';
      return m;
    }, function (e) { soz = null; throw e; });
    return soz;
  }
  function bayt(veri) {
    var b = atob(String(veri).split(',')[1] || ''), u = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  }
  function zamanla(p) {
    return Promise.race([p, new Promise(function (c, r) { setTimeout(function () { r(new Error('sure')); }, SURE); })]);
  }
  CM.pdfMi = function (veri) { return /^data:application\/pdf/.test(String(veri || '')); };
  /* veri: data:application/pdf;base64,… ya da Uint8Array → Promise<data:image/jpeg> (uzun kenar en çok ust px) */
  CM.pdfResim = function (veri, ust) {
    ust = ust || 1800;
    return zamanla(yukle().then(function (pdfjs) {
      var gorev = pdfjs.getDocument({ data: veri instanceof Uint8Array ? veri : bayt(veri), isEvalSupported: false, useSystemFonts: true, stopAtErrors: false });
      function kapat() { try { gorev.destroy(); } catch (e) { } }
      return gorev.promise.then(function (doc) {
        return doc.getPage(1).then(function (s) {
          var v1 = s.getViewport({ scale: 1 });
          var vp = s.getViewport({ scale: Math.min(4, ust / Math.max(v1.width, v1.height)) });
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.ceil(vp.width)); c.height = Math.max(1, Math.ceil(vp.height));
          var x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
          return s.render({ canvasContext: x, viewport: vp }).promise.then(function () {
            var d = c.toDataURL('image/jpeg', 0.85); c.width = c.height = 0; return d;
          });
        }).then(function (d) { kapat(); return d; }, function (e) { kapat(); throw e; });
      });
    }));
  };
})();
