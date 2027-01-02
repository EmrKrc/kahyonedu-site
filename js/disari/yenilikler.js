/* Masadayım · Yenilikler sayfası (23.12, w069). Eski sürüm başlıkları <details> içinde kapalı durur; betik olmadan da başlığa dokununca açılır.
   Bu betik yalnız şunu yapar: adresteki # bir kapalı başlığı (ya da içindeki bir yeri) gösteriyorsa o başlığı açar ve oraya kaydırır. Hiçbir şey saklamaz. */
(function (g) {
  'use strict';
  var d = g.document;
  /* → açılan <details> ya da null */
  function ac() {
    var k = '', h, e, acilan = null;
    try { k = decodeURIComponent(String(g.location.hash || '').slice(1)); } catch (x) { k = ''; }
    if (!k) return null;
    h = d.getElementById(k);
    for (e = h; e; e = e.parentNode) { if (e.tagName === 'DETAILS' && !e.open) { e.open = true; acilan = acilan || e; } }
    if (acilan && h.scrollIntoView) { try { h.scrollIntoView(); } catch (x) { /* yok say */ } }
    return acilan;
  }
  g.MasadayimYenilikler = { ac: ac };
  if (!d || !d.getElementById) return;
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', ac); else ac();
  g.addEventListener('hashchange', ac);
})(typeof window !== 'undefined' ? window : this);

/* ---------- Geri gelince kaldığı yer (02.01.2027) ----------
   Başka sayfaya gidip geri dönen kişi sayfayı bıraktığı yerde, açtığı bölümleri açık bulur. Çoğu tarayıcı bunu kendisi yapar; sayfa bellekten atıldıysa burası yapar.
   Yalnız bu sekmenin geçmiş kaydına iki küçük bilgi yazılır: kaydırma yeri ve açık bölümlerin sırası. Sunucuya bir şey gitmez. */
(function (w, d) {
  'use strict';
  var H = w.history, P = w.performance, tur = (P && P.getEntriesByType && P.getEntriesByType('navigation')[0] || {}).type;
  if (!H || !H.replaceState) return;
  function kartlar() { return [].slice.call(d.querySelectorAll('details')); }
  function acik(x) { return x.tagName === 'DETAILS' ? x.open : x.classList.contains('acik'); }
  function yaz() {
    try { H.replaceState(Object.assign({}, H.state, { kaldi: { y: Math.round(w.scrollY), a: kartlar().map(function (x) { return acik(x) ? 1 : 0; }).join('') } }), ''); } catch (e) { /* yok say */ }
  }
  w.addEventListener('pagehide', yaz);
  d.addEventListener('visibilitychange', function () { if (d.visibilityState === 'hidden') yaz(); });
  var k = tur === 'back_forward' && H.state && H.state.kaldi;
  if (!k || typeof k.y !== 'number') return;
  var bas = Date.now(), dur = false, acildi = !/1/.test(k.a || '');
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (o) { w.addEventListener(o, function () { dur = true; }, { passive: true, once: true }); });
  function koy() {
    if (dur) return;
    var L = kartlar();
    if (!acildi && L.length === k.a.length && d.readyState !== 'loading') {
      acildi = true;
      L.forEach(function (x, i) { if (k.a.charAt(i) !== '1' || acik(x)) return; if (x.tagName === 'DETAILS') x.open = true; else { var b = x.querySelector('button[aria-expanded]'); if (b) b.click(); } });
    }
    var en = d.documentElement.scrollHeight - w.innerHeight, y = Math.min(k.y, en);
    if (Math.abs(w.scrollY - y) > 1) w.scrollTo({ top: y, behavior: 'instant' });
    if (Date.now() - bas < (d.readyState === 'complete' ? 700 : 4000)) w.setTimeout(koy, 60);      // geç gelen yazı ve resim sayfayı uzatabilir
  }
  /* defer betik 'interactive' anında koşar: soruları karta çeviren betik daha çalışmamıştır, o yüzden beklenir */
  if (d.readyState === 'complete') koy(); else d.addEventListener('DOMContentLoaded', koy);
})(window, document);
