/* Masadayım · "Takıldım" (TEMBEL: js/ogrenci/arkadas.js ilk kullanımda bu dosyayı, css/arkadas.css'i ve veri/takildim.json'u ister).
   Akış: ders + konu seç → "Bildiğini bir cümleyle yaz" (isteğe bağlı) → ders ailesine göre 3 basamak (Soru ne istiyor? · Hangi bilgi lazım? · İlk adım)
   → kendi notun / videon / tekrar kaydın (varsa) → "Başka bir yol" → "Bir daha dene". Cevap vermez, çözüm yazmaz, konu bilgisi iddia etmez:
   basamaklar genel çalışma yöntemi sorularıdır. Fotoğraflı soru yalnız gösterilir; masa onu okumaz.
   SAKLAMA  "Bildiğini yaz" metni bellekte kalır, kaydedilmez. Yanlış defterinden açılınca o kayda yalnız takildi:1 işareti yazılır.
            Veli ve öğretmene hiçbir şey gitmez (paylaşım şemasında alan yok). Ders ailesi: aileOf(kod, konuAdı); eşleşmeyen = "genel".
   İNTERNETSİZ  veri/takildim.json önbellekte durur (sw.js); ilk yüklemeden sonra ağ gerekmez. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, V = CM.veri, S = CM.sinav, T = ui && ui.tarih;
  if (!ui || !V || !S || !T || !CM.ekran) return;
  var el = ui.el, takip = CM.takip || {}, ark = CM.arkadas = CM.arkadas || {}, veri = null, veriSoz = null;

  /* ════════ ders kodu → aile (saf; sıra önemli: ilk eşleşen) ════════
     Kod "-" ile parçalanır (örn. ayt-tarih1 → ayt, tarih1); her parça sırayla bu kurallara bakılır. */
  var KURAL = [
    ['yabancidil', /^(ingilizce|yds|ydt|almanca|fransizca|arapca|rusca|yabanci)$/],
    ['matematik', /^(matematik|geometri|sayisal|istatistik|muhasebe)$/],
    ['fen', /^(fizik|kimya|biyoloji|fen)$/],
    ['cografya', /^cografya\d*$/],
    ['tarih', /^(tarih\d*|inkilap|guncel|sosyal)$/],
    ['paragraf', /^(turkce|sozel|edebiyat|edebiyati)$/],
    ['mevzuat', /^(mevzuat|egitim|egitimi|hukuk|iktisat|isletme|maliye|calisma|kamu|uluslararasi|vatandaslik|felsefe|psikoloji|sosyoloji|mantik|din|rehberlik|sinif|okul|beden|dkab|ihl)$/]
  ];
  var DIL_KONU = /dil bilgisi|ses bilgisi|yazım|yazim|noktalama|ekler|fiil|isim|sıfat|sifat|zarf|zamir|edat|bağlaç|baglac|anlatım bozuk|anlatim bozuk|sözcük türleri|sozcuk turleri|cümlenin öge|cumlenin oge|cümle öge|cumle oge/i;
  function aileOf(kod, konuAd) {
    var k = String(kod == null ? '' : kod).toLowerCase(), p = k.split('-'), a = 'genel', i, j;
    if (/(^|-)dil-bilgisi($|-)/.test(k)) a = 'dilbilgisi';
    else {
      for (i = 0; i < KURAL.length && a === 'genel'; i++) for (j = 0; j < p.length; j++) if (KURAL[i][1].test(p[j])) { a = KURAL[i][0]; break; }
    }
    if (a === 'paragraf' && konuAd && DIL_KONU.test(String(konuAd))) a = 'dilbilgisi';
    return a;
  }

  /* ════════ veri ════════ */
  function yukleVeri() {
    if (veri) return Promise.resolve(veri);
    if (!veriSoz) {
      veriSoz = fetch(CM.KOK + 'veri/takildim.json', { credentials: 'same-origin' }).then(function (y) {
        if (!y.ok) throw new Error('takildim.json okunamadı');
        return y.json();
      }).then(function (j) {
        if (!j || !j.aileler || !j.basamaklar || j.basamaklar.length !== 3) throw new Error('takildim.json bozuk');
        veri = j; return j;
      }).catch(function (e) { veriSoz = null; throw e; });
    }
    return veriSoz;
  }
  ark.takildimHesap = { aileOf: aileOf, veri: yukleVeri };

  function dersAd(kod) { return kod ? (S.dersAd(kod) || 'Ders') : ''; }
  function konuAdi(id) { var k = id && S.konu ? S.konu(id) : null; return k ? k.ad : ''; }
  function tr(s) { return String(s == null ? '' : s).toLocaleLowerCase('tr'); }

  /* Kendi kayıtların: seçilen ders/konu için not, video, tekrar ve yanlış defteri kaydı. → [{simge, baslik, alt, git}] */
  function kayitlar(ders, konu) {
    var L = [], kn = tr(konuAdi(konu));
    var N = (V.al('notlar', []) || []).filter(function (n) { return n && typeof n === 'object' && n.ders === ders; });
    if (kn) N.sort(function (a, b) { return (tr(b.baslik + ' ' + b.metin).indexOf(kn) >= 0 ? 1 : 0) - (tr(a.baslik + ' ' + a.metin).indexOf(kn) >= 0 ? 1 : 0); });
    if (N.length && CM.ekran.var('notlar')) L.push({ simge: 'not', baslik: N.length === 1 ? 'Bu dersten 1 notun var' : 'Bu dersten ' + N.length + ' notun var', alt: String(N[0].baslik || '').trim() ? 'Örneğin: ' + String(N[0].baslik).trim().slice(0, 50) : 'Notlarına bak', git: function () { CM.ekran.git('notlar'); } });
    var Vd = (V.al('videolar', []) || []).filter(function (v) { return v && typeof v === 'object' && v.tur !== 'liste' && (konu ? v.konu === konu : v.ders === ders); });
    if (Vd.length && CM.ekran.var('video')) L.push({ simge: 'video', baslik: Vd.length === 1 ? 'Bu konuda 1 videon var' : 'Bu konuda ' + Vd.length + ' videon var', alt: 'Videolarına bak', git: function () { CM.ekran.git('video', konu ? { konu: konu } : { ders: ders }); } });
    var kr = konu ? (V.al('konular', {}) || {})[konu] : null;
    if (kr && kr.d > 0 && CM.ekran.var('tekrar')) L.push({ simge: 'tekrar', baslik: 'Bu konu tekrar listende', alt: 'Tekrar ekranını aç', git: function () { CM.ekran.git('tekrar', konu); } });
    var Y = (V.al('yanlislar', []) || []).filter(function (y) { return y && !y.cozuldu && y.ders === ders && (!konu || y.konu === konu); });
    if (Y.length && CM.ekran.var('test')) L.push({ simge: 'test', baslik: 'Yanlış defterinde ' + Y.length + ' açık kaydın var', alt: 'Yanlış defterine bak', git: function () { CM.ekran.git('test', 'yanlis'); } });
    return L;
  }
  ark.takildimHesap.kayitlar = kayitlar;

  /* ════════ pencere ════════ */
  function ac(sec) {
    sec = sec || {};
    var yk = sec.yanlis && typeof sec.yanlis === 'object' ? sec.yanlis : null;
    var st = { ders: sec.ders || (yk && yk.ders) || '', konu: sec.konu || (yk && yk.konu) || '', yazi: '', gorunen: 1, yol: 0, deneme: 1 };
    var p = ui.pencere({ baslik: 'Takıldım', icerik: [], eylemler: [{ ad: 'Kapat', tur: 'ikinci' }] });
    /* Ana düğme pencerenin altında, “Kapat”ın yanında durur: kısa bilgisayar ekranında formun sonuna kaydırmak gerekmesin (26.12). */
    var ana = null;
    function anaDugme(d) { if (ana && ana.parentNode) ana.parentNode.removeChild(ana); ana = d; if (d) p.alt.appendChild(d); }
    function bosalt() { ui.bosalt(p.govde); anaDugme(null); }
    function isaretle() {
      if (!yk) return;
      V.degistir('yanlislar', function (L) { L.forEach(function (x) { if (x && x.id === yk.id && x.takildi !== 1) x.takildi = 1; }); }, []);
    }

    /* 1) ders + konu + (isteğe bağlı) bildiğin cümle */
    function secimEkrani(hata) {
      bosalt();
      var ilk = !V.ic('arkadasIlkTakildim'), konu = takip.konuSecim ? takip.konuSecim(st.ders, st.konu) : null;
      var ders = takip.dersSecim({ secili: st.ders, bosAd: 'Ders seç', etiket: 'Ders', degisti: function (v) { st.ders = v; st.konu = ''; if (konu) konu.dersDegisti(v); } });
      var yazi = ui.metinAlani({ deger: st.yazi, satir: 3, en: 200, yer: 'ör. Soruda iki değer verilmiş, birini yazabiliyorum.' });
      var h = el('p', { class: 'uyari-satir', role: 'alert' }, hata || '');
      if (ilk) V.ic('arkadasIlkTakildim', 1);
      p.govde.appendChild(el('div', { class: 'ark-kap' },
        el('p', { class: ilk ? 'ark-ilk' : 'ikincil' }, 'Cevap vermez; yolu gösterir.'),
        yk && yk.foto && takip.fotoKutu ? el('div', { class: 'ark-foto' }, takip.fotoKutu(yk.foto, dersAd(yk.ders) || 'Yanlış'), el('p', { class: 'ikincil' }, 'Fotoğraf yalnız gösterilir; masa onu okumaz.')) : null,
        ui.alan('Ders', ders), konu ? ui.alan('Konu (isteğe bağlı)', konu) : null,
        ui.alan('Bildiğini bir cümleyle yaz (isteğe bağlı)', yazi, { ipucu: 'Bu cümle kaydedilmez; yalnız bu pencerede kalır.' }), h));
      anaDugme(ui.dugme('Basamakları göster', { tur: 'ana', simge: 'lamba', tikla: function () {
          if (!ders.value) { h.textContent = 'Önce dersi seç.'; ders.focus(); return; }
          st.ders = ders.value; st.konu = konu ? (konu.al() || '') : ''; st.yazi = yazi.value.replace(/\s+/g, ' ').trim().slice(0, 200);
          st.gorunen = 1; st.yol = 0; st.deneme = 1; isaretle();
          basamakEkrani(true);
        } }));
      var f = p.govde.querySelector('select, textarea'); if (f && f.focus) { try { f.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }
    }

    /* 2) basamaklar */
    function basamakEkrani(odakla) {
      bosalt();
      yukleVeri().then(function (j) {
        if (!p.dialog.isConnected) return;
        bosalt();
        var a = j.aileler[aileOf(st.ders, konuAdi(st.konu))] || j.aileler.genel, son = st.gorunen >= 3, kn = konuAdi(st.konu);
        var liste = el('ol', { class: 'im-liste', 'aria-label': 'Basamaklar' }, j.basamaklar.slice(0, st.gorunen).map(function (b, i) {
          return el('li', { class: 'im-b im-' + (i + 1) }, el('span', { class: 'im-no', 'aria-hidden': 'true' }, String(i + 1)),
            el('div', { class: 'im-ic', tabindex: '-1' }, el('b', b.ad), el('p', a[b.kod][st.yol] || a[b.kod][0])));
        }));
        var kap = el('div', { class: 'ark-kap' },
          el('p', { class: 'ikincil' }, dersAd(st.ders) + (kn ? ' · ' + kn : '') + (st.deneme > 1 ? ' · deneme ' + st.deneme : '')),
          yk && yk.foto && takip.fotoKutu ? el('div', { class: 'ark-foto' }, takip.fotoKutu(yk.foto, dersAd(yk.ders) || 'Yanlış')) : null,
          st.yazi ? el('blockquote', { class: 'ark-yazi' }, el('span', { class: 'ikincil' }, 'Yazdığın:'), el('p', '“' + st.yazi + '”')) : null,
          el('div', { 'aria-live': 'polite' }, liste));
        var dugmeler = el('div', { class: 'dugmeler' });
        function baskaYol() { return ui.dugme('Başka bir yol', { tur: 'ikinci', simge: 'tekrar', etiket: 'Aynı basamakların başka bir anlatımını göster', tikla: function () { st.yol = 1 - st.yol; basamakEkrani(true); } }); }
        if (!son) {
          dugmeler.appendChild(ui.dugme('Bir sonraki basamak', { tur: 'ana', simge: 'lamba', tikla: function () { st.gorunen++; basamakEkrani(true); } }));
          dugmeler.appendChild(baskaYol());
        } else {
          var K = kayitlar(st.ders, st.konu);
          kap.appendChild(el('p', { class: 'ark-dene' }, 'Şimdi soruya kendin dön ve ilk adımı dene.'));
          kap.appendChild(el('section', { class: 'ark-kayit', 'aria-label': 'Kendi kayıtların' },
            el('h3', 'Kendi kayıtların'),
            K.length ? el('div', { class: 'liste' }, K.map(function (k) { return ui.satir({ simge: k.simge, baslik: k.baslik, alt: k.alt, etiket: k.baslik + ': ' + k.alt, tikla: function () { p.kapat(); setTimeout(k.git, 80); } }); }))
              : el('p', { class: 'ikincil' }, 'Bu konuda kendi kaydın yok. Not ya da video eklersen burada görünür.')));
          dugmeler.appendChild(baskaYol());
          dugmeler.appendChild(ui.dugme('Bir daha dene', { tur: 'ana', simge: 'lamba', etiket: 'Basamaklara baştan başla', tikla: function () { st.gorunen = 1; st.deneme++; basamakEkrani(true); } }));
        }
        dugmeler.appendChild(ui.dugme('Dersi ya da konuyu değiştir', { tur: 'sade', tikla: function () { secimEkrani(); } }));
        kap.appendChild(dugmeler);
        if (son && CM.ekran.var('destek')) kap.appendChild(el('p', { class: 'ikincil ark-zor' }, 'Bugün zor bir gün mü? ', el('a', { href: '#/destek', onclick: function (o) { o.preventDefault(); p.kapat(); setTimeout(function () { CM.ekran.git('destek'); }, 80); } }, 'Zor günler için')));
        p.govde.appendChild(kap);
        if (odakla) { var e = p.govde.querySelector('.im-b:last-child .im-ic'); if (e) { try { e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); } catch (x) { /* yok say */ } } }
      }, function () {
        if (!p.dialog.isConnected) return;
        bosalt();
        p.govde.appendChild(ui.bos({ simge: 'lamba', baslik: 'Basamaklar şu an açılamadı', metin: 'Bir kez yüklenmesi yeterli; sonra internet gerekmez. Yeniden dene.', eylem: { ad: 'Yeniden dene', tikla: function () { basamakEkrani(false); } } }));
      });
    }

    secimEkrani();
  }
  ark.takildimAc = ac;
})();
