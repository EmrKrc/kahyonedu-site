/* Kahyon Çalışma Masası · günün sözü. Sözler yalnız veri/sozler.json dosyasından gelir
   ({sozler:[{metin, kisi, kaynak, ataturk, aciklama? (eski sözcüklerin kısa anlamı)}]}); kodda gömülü söz yoktur. Dosya yoksa şerit hiç görünmez.
   Seçim tarihe göre sabittir: aynı gün herkes aynı sözü görür. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var sozler = null, soz = null;

  function gunSira(kaydir) {
    var n = new Date(), d = new Date(n.getFullYear(), n.getMonth(), n.getDate() + (kaydir || 0));
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  }

  CM.soz = {
    hazir: false,
    /* Promise<bool> — reddetmez */
    yukle: function () {
      if (soz) return soz;
      soz = fetch(CM.KOK + 'veri/sozler.json', { credentials: 'same-origin' }).then(function (y) {
        if (!y.ok) throw new Error('yok');
        return y.json();
      }).then(function (v) {
        var L = v && Array.isArray(v.sozler) ? v.sozler.filter(function (s) { return s && typeof s.metin === 'string' && s.metin.trim() && typeof s.kisi === 'string' && s.kisi.trim(); }) : [];
        sozler = L.length ? L : null; CM.soz.hazir = !!sozler;
        return CM.soz.hazir;
      }).catch(function () { sozler = null; CM.soz.hazir = false; return false; });
      return soz;
    },
    /* gunun(0) bugünün, gunun(-1) dünün sözü: {metin, kisi, kaynak, ataturk} | null */
    gunun: function (kaydir) {
      if (!sozler) return null;
      var i = gunSira(kaydir) % sozler.length;
      return sozler[i < 0 ? i + sozler.length : i];
    },
    kaynakYaz: function (s) { return s.kisi + (s.kaynak ? ' · ' + s.kaynak : ''); },
    /* Bugün ekranındaki şerit; söz yoksa null */
    serit: function () {
      var s = CM.soz.gunun(0); if (!s) return null;
      var el = CM.ui.el;
      return el('section', { class: 'kart soz' + (s.ataturk ? ' ataturk' : ''), 'aria-label': 'Bugünün sözü' },
        el('q', s.metin),
        el('cite', el('b', s.kisi), s.kaynak ? ' · ' + s.kaynak : null),
        typeof s.aciklama === 'string' && s.aciklama.trim() ? el('p', { class: 'soz-sozcuk' }, el('b', 'Sözcükler: '), s.aciklama) : null);
    }
  };
})();
