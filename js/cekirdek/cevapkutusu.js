/* Masadayım · isimsiz cevap kutusu (23.12). "Bize yaz"a yazan kişi adını ve iletişim bilgisini vermeden cevabı bu cihazda okuyabilir.
   Kutu panelden açılır (GET /v1/ozellikler → cevap_kutusu === true); kapalıyken, yanıt yokken ya da hata varken ekranda hiçbir iz kalmaz ve ağda "cevap_ozet" alanı hiç gitmez.
   Kod: her gönderimde yeni 16 rastgele bayt (32 onaltılık). Sunucuya yalnız SHA-256 özeti gider; cevabı kodu bilen cihaz okur. Kod, gönderimden ÖNCE saklanır: yanıt yolda koparsa cevap kaybolmaz.
   Kayıt: _cevap_kutusu = {v: 1, L: [{id, z, kod?, no?, metin?, o?}]}; yalnız bu cihazda ve profil başına (veri.js YALNIZ_CIHAZ): yedeğe, eşitlemeye, taşımaya, özete girmez. 60 gün sonra ya da kişi silince gider.
   Cevap yalnız "Bize yaz" açılınca sorulur; ana ekranda, bildirimde, sekme adında iz yoktur. Örnek masada, kilitli masada, tanıtımda ve kayıt tutmayan tarayıcıda kutu çizilmez.
   Sıra: cevap cihaza yazılır → "aldım" gider → kod silinir; "aldım" ulaşmazsa bir dahaki açılışta yeniden gider. */
(function (g) {
  'use strict';
  var CM = g.CM = g.CM || {}, API = 'https://api.kahyonmasa.com.tr', KAYIT = '_cevap_kutusu', GUN = 60, EN_COK = 10;
  var M = {
    sec: 'Cevabı bu cihazda okumak istiyorum. Adımı ve iletişim bilgimi vermem gerekmez.',
    secNot: 'Hemen cevap veremeyebiliriz; acil durumda 112. Bu cihazı kullanan herkes cevabı görebilir.',
    baslik: 'Mesajına cevap yazdık',
    not: 'Bu cihazı kullanan herkes görebilir; okuyunca silebilirsin.',
    sil: 'Cevabı sil', silindi: 'Cevap silindi.', silinmedi: 'Silinemedi. Yeniden dene.',
    acildi: 'Cevap yazarsak bu cihazda, “Bize yaz”ı açınca görürsün; hemen yazamayabiliriz.',
    soz: 'Cevap kutusunu seçersen ve cevap yazarsak bu cihazda görürsün.',
    acilmadi: 'Bu mesaj için cevap kutusu açılamadı.'
  };
  function el(ad, oz) {
    var e = document.createElement(ad), i, k;
    for (k in oz || {}) if (oz[k] !== null && oz[k] !== undefined) e.setAttribute(k, oz[k]);
    for (i = 2; i < arguments.length; i++) if (arguments[i] !== null && arguments[i] !== undefined) e.appendChild(typeof arguments[i] === 'string' ? document.createTextNode(arguments[i]) : arguments[i]);
    return e;
  }
  /* Kutunun çalışabildiği yer: açık (kilitsiz) öğrenci masası, kalıcı kayıt, şifreleme desteği. Değilse null. */
  function depo() {
    var V = CM.veri;
    try {
      return V && V.al && V.degistir && V.kalici !== false && !CM.ornekKip && CM.ekran && CM.ekran.aktif && CM.ekran.aktif() && !document.getElementById('karsilama') &&
        g.fetch && g.crypto && g.crypto.getRandomValues && g.crypto.subtle && g.TextEncoder ? V : null;
    } catch (e) { return null; }
  }
  function temiz(o) {
    var sinir = Date.now() - GUN * 864e5;
    return (o && Array.isArray(o.L) ? o.L : []).filter(function (x) {
      return x && typeof x === 'object' && typeof x.id === 'string' && +x.z > 0 && (/^[0-9a-f]{32}$/.test(x.kod || '') || (typeof x.metin === 'string' && x.metin)) && Math.max(+x.z, +x.o || 0) > sinir;
    });
  }
  /* Süresi dolan kod ve cevap gizlenmez, gerçekten silinir: masa açılınca ve pencere açılınca bakılır. */
  function supur(V) { try { var o = V.al(KAYIT, null); if (o && Array.isArray(o.L) && o.L.length !== temiz(o).length) yaz(V, function () { }); } catch (e) { /* yok say */ } }
  function oku(V) { try { return temiz(V.al(KAYIT, null)); } catch (e) { return []; } }
  /* → Promise<bool>: gerçekten kalıcı yazıldı mı. fn(liste) listeyi yerinde değiştirir. */
  function yaz(V, fn) {
    try {
      return Promise.resolve(V.degistir(KAYIT, function (o) { var L = temiz(o); fn(L); return { v: 1, L: L }; }, { v: 1, L: [] })).then(function (t) { return t === true && V.kalici !== false; }, function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }
  function onalti(b) { return Array.prototype.map.call(b, function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join(''); }
  function rastgele(n) { return onalti(g.crypto.getRandomValues(new Uint8Array(n))); }
  function ozet(kod) { return g.crypto.subtle.digest('SHA-256', new TextEncoder().encode(kod)).then(function (b) { return onalti(new Uint8Array(b)); }); }

  /* Yeni kod üretir ve saklar → Promise<{id, ozet} | null>. null: saklanamadı, gönderim kutusuz sürer. */
  function basla() {
    var V = depo(), k, id;
    if (!V) return Promise.resolve(null);
    k = rastgele(16); id = rastgele(6);
    return ozet(k).then(function (oz) {
      return yaz(V, function (L) { L.push({ id: id, z: Date.now(), kod: k }); while (L.length > EN_COK * 2) L.shift(); }).then(function (t) { return t ? { id: id, ozet: oz } : null; });
    }).catch(function () { return null; });
  }
  /* Mesaj ulaşmadı ya da sunucu kutu açmadı: kod işe yaramaz, silinir. */
  function birak(id) { var V = depo(); return V ? yaz(V, function (L) { for (var i = L.length - 1; i >= 0; i--) if (L[i].id === id) L.splice(i, 1); }) : Promise.resolve(false); }

  function iste(govde) {
    var d = g.AbortController ? new AbortController() : null, zm = d ? setTimeout(function () { d.abort(); }, 6000) : 0;
    return g.fetch(API + '/v1/cevap', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde), credentials: 'omit', referrerPolicy: 'no-referrer', signal: d ? d.signal : undefined })
      .then(function (y) { clearTimeout(zm); if (!y.ok) throw y.status; return y.json(); }, function (e) { clearTimeout(zm); throw e; });
  }
  /* Kayıt hâlâ yerindeyse değiştirir (o arada profil değiştiyse ya da kişi sildiyse hiçbir şey yazılmaz). */
  function degis(V, id, fn) {
    if (depo() !== V || !oku(V).some(function (x) { return x.id === id; })) return Promise.resolve(false);
    return yaz(V, function (L) { L.forEach(function (x) { if (x.id === id) fn(x); }); });
  }
  function aldim(V, id, kod, no) { return iste({ kod: kod, aldim: no }).then(function (j) { if (j && j.durum === 'tamam') return degis(V, id, function (x) { delete x.kod; delete x.no; }); }); }
  /* Bekleyen kodlar sırayla bir kez sorulur. 404 (kutu kapalı), 429 ve ağ hatasında sessizce durulur; kod silinmez. */
  function sor() {
    var V = depo();
    if (!V || navigator.onLine === false) return Promise.resolve();
    return oku(V).filter(function (x) { return x.kod; }).reduce(function (p, x) {
      return p.then(function () {
        return iste({ kod: x.kod }).then(function (j) {
          if (!j || j.durum !== 'var'      /* "bekliyor": cevap yok ya da geri çekildi; kod kalır, yenisi yazılırsa gelir */ || typeof j.metin !== 'string' || !j.metin.trim() || !(j.no > 0) || j.no % 1) return;
          if (x.metin && x.no === j.no) return aldim(V, x.id, x.kod, j.no);      // "aldım" yolda kalmış: yeniden gider
          return degis(V, x.id, function (y) { y.metin = j.metin.trim().slice(0, 4000); y.no = j.no; y.o = Date.now(); }).then(function (t) { if (t) return aldim(V, x.id, x.kod, j.no); });
        }).catch(function (h) { if (h !== 429) throw h; /* bu kodun saatlik sınırı doldu: sıradaki koda geçilir */ });
      });
    }, Promise.resolve()).catch(function () { /* sonraki açılışta yeniden sorulur */ });
  }
  function acikMi() {
    var d, zm;
    if (navigator.onLine === false) return Promise.resolve(false);
    d = g.AbortController ? new AbortController() : null; zm = d ? setTimeout(function () { d.abort(); }, 4000) : 0;
    return g.fetch(API + '/v1/ozellikler', { credentials: 'omit', referrerPolicy: 'no-referrer', signal: d ? d.signal : undefined })
      .then(function (y) { clearTimeout(zm); return y.ok ? y.json() : null; }, function () { clearTimeout(zm); return null; }).then(function (o) { return !!o && o.cevap_kutusu === true; }, function () { return false; });
  }

  /* "Bize yaz" penceresine bağlanır. o: {ust: cevapların çizildiği yer, yer: onay kutusunun yeri, acik: fn → pencere açık mı, cizildi: fn → kutu çizilince} → {secili()} */
  function bagla(o) {
    var V = depo(), kutu = null;
    function cevaplar() {
      if (!o.acik()) return;
      while (o.ust.firstChild) o.ust.removeChild(o.ust.firstChild);
      oku(V).filter(function (x) { return x.metin; }).sort(function (a, b) { return b.o - a.o; }).forEach(function (x) {
        var bilgi = el('p', { class: 'sb-not', role: 'status' }), d = el('button', { type: 'button', class: 'dugme ikinci' }, M.sil);
        var k = el('section', { class: 'sb-cevap', 'aria-label': M.baslik }, el('h3', null, M.baslik), el('p', { class: 'sb-cevap-metin' }, x.metin), el('p', { class: 'sb-not' }, M.not), d, bilgi);
        d.addEventListener('click', function () {
          d.disabled = true;
          birakSil(x).then(function (t) {
            if (!t) { d.disabled = false; bilgi.textContent = M.silinmedi; return; }
            while (k.firstChild) k.removeChild(k.firstChild);
            k.appendChild(bilgi); bilgi.textContent = M.silindi; bilgi.setAttribute('tabindex', '-1'); try { bilgi.focus(); } catch (e) { /* yok say */ }
          });
        });
        o.ust.appendChild(k);
      });
      o.ust.hidden = !o.ust.firstChild;
    }
    /* "Aldım" henüz gitmediyse metin silinir, kod ve numara kalır: sunucudaki kopya da silinsin. */
    function birakSil(x) {
      if (depo() !== V) return Promise.resolve(false);
      return aldimBekliyor(x) ? aldim(V, x.id, x.kod, x.no).catch(function () { /* sunucudaki kopya 30 günde kendiliğinden silinir */ }).then(function () { return birak(x.id); }) : birak(x.id);
    }
    function aldimBekliyor(x) { return oku(V).some(function (y) { return y.id === x.id && y.kod && y.no; }); }
    if (V) {
      supur(V); cevaplar();
      if (oku(V).some(function (x) { return x.kod; })) sor().then(function () { if (depo() === V) cevaplar(); });
      acikMi().then(function (a) {
        if (!a || !o.acik() || depo() !== V || oku(V).filter(function (x) { return x.kod; }).length >= EN_COK) return;
        kutu = el('input', { type: 'checkbox' });
        o.yer.appendChild(el('label', { class: 'sb-satir' }, kutu, el('span', null, M.sec)));
        o.yer.appendChild(el('p', { class: 'sb-not' }, M.secNot));
        o.yer.hidden = false;
        if (o.cizildi) o.cizildi();
      });
    }
    return { secili: function () { return !!(kutu && kutu.checked); } };
  }

  (function () { var n = 0, z = setInterval(function () { var V = depo(); if (V) supur(V); if (V || ++n > 24) clearInterval(z); }, 5000); if (z && z.unref) z.unref(); })();

  CM.cevapKutusu = { bagla: bagla, basla: basla, birak: birak, M: M, KAYIT: KAYIT, _ozet: ozet, _oku: function () { var V = depo(); return V ? oku(V) : []; } };
})(window);
