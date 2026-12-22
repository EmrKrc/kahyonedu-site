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
