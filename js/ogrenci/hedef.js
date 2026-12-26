/* Kahyon Çalışma Masası · Hedef ekranı.
   Hedef NET olarak tutulur (profil.hedefNet = {testKod: sayı}); puan HESAPLANMAZ.
   "Şu anki durum" = o testi içeren son üç denemenin ortalaması (CM.gidisat.testOrtalama).
   Ağırlık tablosu yalnız veri/sinavlar.json `puanTurleri` alanından, kılavuz yılıyla gösterilir. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ui = CM.ui, el = ui.el, T = ui.tarih, V = CM.veri, S = CM.sinav;
  var G = CM.gidisat = CM.gidisat || {};

  function num(x) { return typeof x === 'number' && isFinite(x); }
  function yuv(x) { return Math.round(x * 100) / 100; }
  function sy(n) { return ui.sayi(yuv(n)); }
  function profil() { return V.al('profil', {}) || {}; }
  function kisaAd(ad) { return String(ad || '').split(' · ')[0].split(' – ')[0].trim(); }

  function puanTuru(a) {
    var L = (a.program.puanTurleri || []).filter(function (p) { return p && p.kod; }), p = profil(), i;
    if (!L.length) return null;
    for (i = 0; i < L.length; i++) if (L[i].kod === p.puanTuru) return L[i];
    var alan = a.alan ? String(a.alan.kod).toLocaleUpperCase('en') : null;
    for (i = 0; alan && i < L.length; i++) if (String(L[i].kod).toLocaleUpperCase('en') === alan) return L[i];
    return L[0];
  }

  /* {program, puanTuru, kalanGun, testler:[{kod, ad, oturum, oturumAd, soru, hedef|null, simdi|null, n, fark|null}],
      oturumlar:[{kod, ad, hedef|null, simdi|null, fark|null, tam}], toplam:{hedef|null, simdi|null, fark|null}, haftalikArtis|null} | null */
  G.hedefDurum = function () {
    if (!S.hazir) return null;
    var a = S.aktif(); if (!a) return null;
    var hn = profil().hedefNet || {}, simdi = G.testOrtalama ? G.testOrtalama() : {}, st = S.siradakiTarih(), pt = puanTuru(a);
    var testler = a.testler.map(function (t) {
      var h = num(hn[t.kod]) ? hn[t.kod] : null, s = simdi[t.kod] ? simdi[t.kod].net : null;
      return { kod: t.kod, ad: t.ad, oturum: t.oturum, oturumAd: t.oturumAd, soru: t.soru, hedef: h, simdi: s, ham: simdi[t.kod] ? simdi[t.kod].ham : null, n: simdi[t.kod] ? simdi[t.kod].n : 0, fark: h != null && s != null ? yuv(h - s) : null };
    });
    function topla(L) {
      var o = { hedef: 0, simdi: 0, tamH: true, tamS: true };
      L.forEach(function (t) { if (t.hedef != null) o.hedef += t.hedef; else o.tamH = false; if (t.simdi != null) o.simdi += t.ham != null ? t.ham : t.simdi; else o.tamS = false; });
      var h = L.length && o.tamH ? yuv(o.hedef) : null, s = L.length && o.tamS ? yuv(o.simdi) : null;
      return { hedef: h, simdi: s, fark: h != null && s != null ? yuv(h - s) : null, tam: h != null };
    }
    var oturumlar = a.oturumlar.map(function (o) {
      var x = topla(testler.filter(function (t) { return t.oturum === o.kod; })); x.kod = o.kod; x.ad = o.ad; return x;
    });
    var top = topla(testler), hafta = null;
    if (top.fark != null && top.fark > 0 && st.gun != null && st.gun >= 14) hafta = yuv(top.fark / (st.gun / 7));
    return { program: a.program.kod, puanTuru: pt ? pt.kod : null, kalanGun: st.gun, testler: testler, oturumlar: oturumlar, toplam: top, haftalikArtis: hafta };
  };

  /* Ağırlık anahtarının soru sayısı: test, ders, oturum ya da ders grubu olabilir; bulunamazsa null. */
  function agirlikSoru(a, kod) {
    var i, j, k, soru = null;
    for (i = 0; i < a.oturumlar.length; i++) if (a.oturumlar[i].kod === kod) {
      var top = 0, tam = true; a.oturumlar[i].testler.forEach(function (t) { if (num(t.soru)) top += t.soru; else tam = false; });
      return tam && top ? top : null;
    }
    (a.program.oturumlar || []).forEach(function (o) {
      (o.testler || []).forEach(function (t) {
        if (soru != null) return;
        if (t.kod === kod && num(t.soru)) { soru = t.soru; return; }
        (t.gruplar || []).forEach(function (g) { if (g && g.kod === kod && num(g.soru)) soru = g.soru; });
        (t.dersler || []).forEach(function (d) { if (d && d.kod === kod) { if (num(d.soru)) soru = d.soru; else if (num(d.yuzde) && num(t.soru)) soru = t.soru * d.yuzde / 100; } });
      });
    });
    return soru;
  }

  function durustKutu(a) {
    var kurum = a.program.kurum || 'ÖSYM', kay = a.program.kaynaklar || {}, adres = kay.kilavuz || kay.kilavuzPdf;
    // Yanlışın doğruyu götürmediği sınavda (YDS) puan standart puanla hesaplanmaz; o cümle orada yanlış olurdu.
    return ui.kutu('resmi', 'Hedefini net olarak tutarız',
      adres ? el('p', el('a', { href: adres, target: '_blank', rel: 'noopener noreferrer' }, kurum + ' ' + (a.program.kilavuzYili || '') + ' kılavuzu', el('span', { class: 'gizli' }, ' (resmî site, yeni sekmede açılır)'))) : null,
      { nedenAd: 'Neden puan değil?', neden: a.program.yanlisGoturur === 0
        ? 'Bu sınavda yanlışlar doğruyu götürmez; netin doğru sayındır. Burada puan hesaplamayız.'
        : kurum + ', puanı o sınava girenlerin sonuçlarına göre standart puanla hesaplar. Bu yüzden netten kesin puan hesaplanamaz.' });
  }

  function hedefKart(a, durum, yenile) {
    var kart = el('section', { class: 'kart', 'aria-label': 'Hedef netlerin' }, ui.baslik('hedef', 'Hedef netlerin'));
    kart.appendChild(ui.neden('Her test için ulaşmak istediğin neti yaz.', '“Şu an” değeri, o testi içeren son üç denemenin ortalamasıdır.', { ad: '“Şu an” nedir?' }));
    var cokOturum = a.oturumlar.length > 1, ozetler = {}, genel = el('p', { class: 'gd-hedef-genel', role: 'status', 'aria-live': 'polite' });
    function durumYaz(hucre, t) {
      ui.bosalt(hucre);
      if (t.simdi == null) { hucre.appendChild(el('span', { class: 'ikincil' }, 'Şu an: deneme kaydı yok')); return; }
      hucre.appendChild(el('span', 'Şu an ' + sy(t.simdi)));
      if (t.hedef != null) hucre.appendChild(t.fark > 0 ? ui.rozet(sy(t.fark) + '\u00a0net var', 'sari') : ui.rozet('hedefte', 'iyi'));
    }
    function ozetYaz() {
      var d = G.hedefDurum();
      d.oturumlar.forEach(function (o) {
        var e = ozetler[o.kod]; if (!e) return;
        e.textContent = o.hedef == null ? 'Bu oturumun bütün testlerine hedef yazınca toplam görünür.'
          : 'Toplam hedef ' + sy(o.hedef) + '\u00a0net' + (o.simdi != null ? ' · şu an ' + sy(o.simdi) + (o.fark > 0 ? ' · fark ' + sy(o.fark) : ' · hedefte') : '') + '.';
      });
      ui.bosalt(genel);
      if (d.toplam.fark != null && d.toplam.fark > 0 && d.kalanGun != null) {
        if (d.haftalikArtis != null) genel.appendChild(el('span', 'Sınava ' + d.kalanGun + '\u00a0gün (yaklaşık ' + Math.round(d.kalanGun / 7) + '\u00a0hafta) var. Hedefinle şu anki ortalaman arasındaki ' + sy(d.toplam.fark) + '\u00a0net, haftada yaklaşık ', el('b', sy(d.haftalikArtis) + '\u00a0net'), ' eder. Bu yalnız bir bölme işlemidir; ilerleme düz bir çizgi izlemez.'));
        else genel.appendChild(el('span', 'Sınava ' + d.kalanGun + '\u00a0gün var. Bu kadar yakınken yeni hedef koymak yerine bildiklerini korumak daha çok işe yarar.'));
      } else if (d.toplam.fark != null && d.toplam.fark > 0) genel.appendChild(el('span', 'Hedefine ' + sy(d.toplam.fark) + '\u00a0net var. Sınav tarihi belli olunca haftada ne kadar artış gerektiği burada görünür.'));
      else if (d.toplam.hedef != null && d.toplam.simdi != null) genel.appendChild(el('span', 'Son denemelerinin ortalaması toplamda hedefinde ya da üstünde.'));
      else if (d.toplam.hedef != null && d.kalanGun == null) genel.appendChild(el('span', { class: 'ikincil' }, 'Sınav tarihi belli olunca haftalık artış bilgisi burada görünür.'));
    }
    a.oturumlar.forEach(function (o) {
      var kutu = el('div', { class: 'gd-hedef-oturum' });
      if (cokOturum) kutu.appendChild(el('h3', o.ad));
      durum.testler.filter(function (t) { return t.oturum === o.kod; }).forEach(function (t) {
        var hucre = el('div', { class: 'gd-hedef-durum' });
        var g = el('input', { type: 'number', class: 'girdi', inputmode: 'decimal', min: 0, max: t.soru != null ? t.soru : 999, step: 0.5, value: t.hedef != null ? String(t.hedef) : '', placeholder: '—', 'aria-label': t.ad + ' hedef net' });
        var uy = el('span', { class: 'uyari-satir', role: 'alert' });
        g.addEventListener('change', function () {
          var ham = g.value.replace(',', '.'), v = ham === '' ? null : Math.round(+ham * 4) / 4;
          uy.textContent = '';
          if (v != null && (!isFinite(v) || v < 0)) { v = null; g.value = ''; }
          if (v != null && t.soru != null && v > t.soru) { v = t.soru; uy.textContent = 'Bu testte ' + t.soru + '\u00a0soru var; hedef ' + t.soru + ' yazıldı.'; }
          if (v != null) g.value = String(v);
          V.degistir('profil', function (p) {
            if (!p.hedefNet || typeof p.hedefNet !== 'object') p.hedefNet = {};
            if (v == null) delete p.hedefNet[t.kod]; else p.hedefNet[t.kod] = v;
          }, {}).then(function () {
            t.hedef = v; t.fark = v != null && t.simdi != null ? yuv(v - t.simdi) : null;
            durumYaz(hucre, t); ozetYaz();
          });
        });
        durumYaz(hucre, t);
        kutu.appendChild(el('div', { class: 'gd-hedef-satir' },
          el('div', { class: 'gd-hedef-ad' }, el('b', t.ad), el('span', { class: 'ikincil' }, t.soru != null ? t.soru + '\u00a0soru' : 'soru sayısı kılavuzda yok')),
          el('label', { class: 'gd-hedef-girdi' }, el('span', { class: 'ikincil' }, 'Hedef net'), g),
          hucre, uy));
      });
      ozetler[o.kod] = el('p', { class: 'ikincil gd-hedef-ozet' });
      kutu.appendChild(ozetler[o.kod]);
      kart.appendChild(kutu);
    });
    kart.appendChild(genel);
    kart.appendChild(el('div', { class: 'dugmeler' },
      CM.ekran.var('deneme') ? ui.dugme('Deneme gir', { tur: 'ikinci', simge: 'arti', tikla: function () { CM.ekran.git('deneme', 'yeni'); } }) : null,
      Object.keys(profil().hedefNet || {}).length ? ui.dugme('Hedefleri temizle', { tur: 'sade', tikla: function () {
        var yedek = JSON.parse(JSON.stringify(profil().hedefNet || {}));
        ui.onayla({ baslik: 'Hedefler temizlensin mi?', metin: 'Yazdığın bütün hedef netler silinir. Deneme kayıtların yerinde kalır.', evet: 'Temizle', hayir: 'Vazgeç', tehlike: true }).then(function (e) {
          if (!e) return;
          V.degistir('profil', function (p) { p.hedefNet = {}; }, {}).then(function () {
            ui.bildir('Hedef netler temizlendi.', { geriAl: function () { V.degistir('profil', function (p) { p.hedefNet = yedek; }, {}).then(yenile); } }); yenile();
          });
        });
      } }) : null));
    ozetYaz();
    return kart;
  }

  function agirlikKart(a, yenile) {
    var L = (a.program.puanTurleri || []).filter(function (p) { return p && p.kod; });
    var kart = el('section', { class: 'kart', 'aria-label': 'Testlerin puandaki payı' }, ui.baslik('duzen', 'Hangi testin payı ne kadar?'));
    if (!L.length) { kart.appendChild(el('p', { class: 'ikincil' }, 'Bu sınav için ağırlık tablosu kılavuzda yok; açıklanınca eklenecek.')); return kart; }
    var pt = puanTuru(a);
    if (L.length > 1) kart.appendChild(ui.alan('Puan türü', ui.secim({ secenekler: L.map(function (p) { return { deger: p.kod, ad: p.ad || p.kod }; }), secili: pt.kod,
      degisti: function (v) { V.degistir('profil', function (p) { p.puanTuru = v; }, {}).then(yenile); } }), { ipucu: 'Hedeflediğin ' + (/^kpss/.test(a.program.kod) ? 'kadronun' : 'bölümün') + ' istediği puan türünü seç.' }));
    else kart.appendChild(el('p', el('b', pt.ad || pt.kod)));
    var ag = pt.agirliklar, adlar = pt.agirlikAdlari || {};
    if (!ag || !Object.keys(ag).length) kart.appendChild(el('p', { class: 'ikincil' }, 'Bu puan türünün ağırlıkları kılavuzda yok; açıklanınca eklenecek.'));
    else {
      var yuzde = pt.birim === 'yuzde', satirlar = Object.keys(ag).map(function (k) {
        return { kod: k, ad: adlar[k] || S.dersAd(k) || k, deger: ag[k], soru: agirlikSoru(a, k) };
      });
      kart.appendChild(ui.tablo({ baslik: 'Ağırlık tablosu', basliklar: ['Test', { ad: yuzde ? 'Pay' : 'Katsayı', sayi: true }],
        satirlar: satirlar.map(function (r) { return [r.ad, yuzde ? '%' + ui.sayi(r.deger) : ui.sayi(r.deger)]; }) }));
      kart.appendChild(el('p', { class: 'ikincil' }, (yuzde ? 'Paylar' : 'Katsayılar') + ' ' + (a.program.kilavuzYili ? a.program.kilavuzYili + ' kılavuzundandır' : 'resmî kılavuzdandır') + '; yeni kılavuz yayımlanınca güncellenir.',
        pt.kaynak ? [' ', el('a', { href: pt.kaynak, target: '_blank', rel: 'noopener noreferrer' }, 'Kaynak: resmî kılavuz')] : null));
      if (!yuzde) kart.appendChild(ui.kutu('ipucu', 'Bunlar yüzde değil, katsayı', null, { neden: 'Katsayılar standart puanlarla çarpılır. Bu yüzden “hangi testte bir net daha çok işe yarar” sıralaması yapılmaz.' }));
      var sirali = satirlar.filter(function (r) { return num(r.soru) && r.soru > 0 && num(r.deger); });
      if (yuzde && sirali.length >= 2) {
        sirali.forEach(function (r) { r.oran = r.deger / r.soru; });
        sirali.sort(function (x, y) { return y.oran - x.oran; });
        kart.appendChild(ui.akordeon('Bir net artışın en çok işe yaradığı testler', [
          el('ol', { class: 'adimlar' }, sirali.map(function (r) { return el('li', el('span', el('b', r.ad), ' · payı %' + ui.sayi(r.deger) + ', ' + ui.sayi(r.soru) + '\u00a0soru')); })),
          ui.neden('Payı yüksek, sorusu az testte bir net puanı daha çok değiştirir. Kesin değildir.', 'Sıralama, payın soru sayısına bölümüne göredir. Standart puan nedeniyle sonuç, o yılki sınava girenlerin sonuçlarına göre değişir.', { ad: 'Neden kesin değil?' })]));
      }
      if (satirlar.some(function (r) { return r.soru == null; }) && yuzde) kart.appendChild(el('p', { class: 'ikincil' }, 'Soru sayısı bu uygulamada tutulmayan satırlar (başka sınav ya da okul başarı puanı gibi) sıralamaya girmez.'));
    }
    if (pt.not) kart.appendChild(ui.akordeon('Kılavuzdaki açıklama', el('p', pt.not)));
    return kart;
  }

  /* AGS: alanını ara/seç (kurulum ve Ayarlar'daki seçiciyle aynı). Seçim yalnız bu alanları profile yazar; puan türü alana göre gelir. */
  function alanKart(a, yenile) {
    var p = profil(), ad = null;
    if (p.bransDurum === 'oabt' || (!p.bransDurum && p.brans)) (a.program.branslar || []).forEach(function (b) { if (b.kod === p.brans) ad = b.ad; });
    else ad = CM.ilkgun && CM.ilkgun.alanAd ? CM.ilkgun.alanAd(p) : null;
    var t = CM.ilkgun.taslak(), kutu = CM.ilkgun.alanSecici(t, function () {
      V.degistir('profil', function (x) { x.brans = t.brans || null; x.bransDurum = t.bransDurum || null; x.dilAlani = t.dilAlani || null; if (t.puanTuru) x.puanTuru = t.puanTuru; }, {}).then(yenile).then(function () {
        CM.ekran.goster('.gd-alan summary', { yakin: true });   // klavye odağı sayfa başına düşmesin
      });
    });
    if (!kutu) return null;
    return el('div', { class: 'gd-alan' }, ui.kart(ui.baslik('hedef', 'Alanın'),
      el('p', { class: 'ikincil' }, ad ? 'Seçtiğin alan: ' + ad : 'Alanını seçersen puan türün ve ders listen ona göre gelir.'),
      ui.akordeon(ad ? 'Alanını değiştir' : 'Alanını seç', kutu, { acik: !ad })));
  }

  function notKart(a) {
    var N = (a.program.notlar || []).filter(function (n) { return typeof n === 'string' && /baraj|taban|en az|ham puan|OBP|ÖBP|başarı sırası/i.test(n); });
    if (!N.length) return null;
    return ui.kart(ui.baslik('bina', a.program.kod === 'lgs' ? 'Net ve puan kuralı' : 'Baraj, taban ve ek puan kuralları'),
      el('ul', { class: 'madde-liste' + (N.length > 1 ? ' ac-iki' : '') }, N.map(function (n) { return el('li', ui.simge('bilgi', { boyut: 20 }), el('span', n)); })),
      el('p', { class: 'ikincil' }, (a.program.kilavuzYili ? a.program.kilavuzYili + ' kılavuzundan' : 'Resmî kılavuzdan') + ' alınmıştır; ' + (a.program.kod === 'lgs' ? 'sınavdan' : 'başvurudan') + ' önce güncel kılavuza bak.'));
  }

  function ciz(kap) {
    function yenile() { CM.ekran.yenile(); }
    if (!S.hazir) {
      kap.appendChild(ui.kutu('dikkat', 'Sınav bilgileri yüklenemedi', el('div', { class: 'yigin sik' }, el('p', 'İnternete bağlıyken yeniden dene.'), el('div', ui.dugme('Yeniden dene', { tikla: function () { S.yenidenYukle().then(yenile); } })))));
      return;
    }
    var a = S.aktif();
    if (!a) {
      kap.appendChild(ui.kart(null, ui.davet({ simge: 'hedef', metin: 'Önce sınavını seç; hedef netini o sınavın testlerine göre yazarsın.', eylem: { ad: 'Sınavını seç', tur: 'ana', tikla: function () { CM.ekran.git('ayarlar', 'profil'); } } })));
      return;
    }
    var durum = G.hedefDurum(), st = S.siradakiTarih();
    var ust = el('section', { class: 'kart sakin', 'aria-label': 'Sınavın' },
      el('div', { class: 'sira ara' },
        el('div', el('b', (a.program.kisaAd || a.program.ad) + (a.alan ? ' · ' + a.alan.ad : '')), el('div', { class: 'ikincil' }, st.tarih ? 'Sınava ' + st.gun + '\u00a0gün · ' + T.trTarih(st.tarih, { yil: true }) : (st.not || 'Sınav tarihi henüz açıklanmadı.'))),
        ui.dugme('Sınavı değiştir', { tur: 'sade', tikla: function () { CM.ekran.git('ayarlar', 'profil'); } })),
      durustKutu(a));
    kap.appendChild(ust);
    if (a.alanGerekli) kap.appendChild(ui.kutu('dikkat', 'Alanını seç', el('div', { class: 'yigin sik' }, el('p', 'Seçersen yalnız senin testlerin listelenir.'), el('div', ui.dugme('Alanını seç', { sinif: 'kucuk', tikla: function () { CM.ekran.git('ayarlar', 'profil'); } })))));
    if (a.program.kod === 'ags' && CM.ilkgun && CM.ilkgun.alanSecici && CM.sinav.program('ags')) { var ak = alanKart(a, yenile); if (ak) kap.appendChild(ak); }
    kap.appendChild(el('div', { class: 'izgara iki gd-ust-hiza' },
      el('div', { class: 'yigin genis' }, hedefKart(a, durum, yenile)),
      el('div', { class: 'yigin genis' }, agirlikKart(a, yenile))));
    var kurallar = notKart(a); if (kurallar) kap.appendChild(kurallar);
  }

  CM.ekran.kaydet({ kod: 'hedef', ad: 'Hedef', simge: 'hedef', sira: 90, grup: 'daha', ciz: ciz });
})();
