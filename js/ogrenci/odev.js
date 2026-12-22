/* Kahyon Çalışma Masası · Ek çalışmalar ekranı.
   Ek çalışma, öğretmenin gönderdiği bağlantıyla gelir (#odev=<kod>; kabuk CM.gelen = {tur:'odev', kod} bırakır) ya da
   kod elle yapıştırılır. Çözme ve şema denetimi CM.paylasim.coz(); kayıt biçimi CM.paylasim.odevKaydi().
   Koleksiyon: odevler [{id, ogretmen, sinif, baslik, ders, konu, soru, dk, sonTarih, alindi, bitti:'YYYY-AA-GG'|null,
                         kitapAd?, aralik?, birim?:'test'|'sayfa' (kitap ödevi)}].
   Biten ek çalışma öğretmene, öğrencinin bir sonraki özetindeki "ek çalışma durumu" satırıyla yansır.
   GÜVENLİK (22.12): bağlantıyı kimin hazırladığı bilinemez; herkes "öğretmen" adıyla bağlantı üretebilir. Bu yüzden gönderenin serbest yazısı
   (başlık, listede olmayan ders/konu, sınıf adı) ekrana KONMAZ ve kaydedilmez; cümleyi CM.paylasim.odevCumle kurar. Kitap adı ve gönderenin adı
   öğrencinin cihazındaki süzgeçten (CM.adKural) geçer. Daha önce alınmış ek çalışmalar olduğu gibi durur.
   "Takıldım": kayıtta isteğe bağlı takildi:{not (en çok 200 karakter), tarih}; HİÇBİR özete kendiliğinden girmez (öğretmen dahil);
   yalnız öğrenci Paylaş ekranında “Takıldım” satırını açarsa girer ve önizlemede görünür (paylasim.js `ot`). */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih;

  var bekleyen = null;     // çözülmüş ama henüz alınmamış ek çalışma (v1 nesnesi)
  var gelenHata = null;    // bağlantı okunamadıysa gösterilecek metin
  var odakIste = null;     // yeniden çizimden sonra odaklanacak öğe seçicisi

  function odevler() { var L = V.al('odevler', []); return Array.isArray(L) ? L : []; }
  function yenile(odak) { odakIste = odak || null; if (CM.ekran.aktif() === 'odev') CM.ekran.yenile(); }

  function kodAc(metin) {
    return CM.paylasim.coz(metin, { tip: 'odev' }).then(function (n) { bekleyen = n; gelenHata = null; }, function (e) {
      bekleyen = null;
      gelenHata = e && e.kod === 'tur' ? 'Bu bağlantı bir ek çalışma bağlantısı değil. Öğretmeninden ek çalışma bağlantısını yeniden iste.'
        : ((e && e.mesaj) || 'Ek çalışma bağlantısı okunamadı.') + (e && e.kod === 'eksik' ? ' Öğretmeninden bağlantıyı yeniden göndermesini isteyebilirsin.' : '');
    });
  }
  function gelenIsle() {
    var g = CM.gelen;
    if (!g || g.tur !== 'odev') return;
    CM.gelen = null;
    kodAc(g.kod).then(function () { yenile('[data-od-odak]'); });
  }

  function dersAd(kod) {
    if (!kod) return null;
    var ad = null;
    try { ad = CM.sinav && CM.sinav.dersAd ? CM.sinav.dersAd(kod) : null; } catch (e) { ad = null; }
    return ad || kod;
  }
  /* Ek çalışmadaki ders, ders kodu olabilir ya da öğretmenin serbest yazdığı bir metin. */
  function dersKodMu(kod) { try { return !!(kod && CM.sinav && CM.sinav.dersAd && CM.sinav.dersAd(kod)); } catch (e) { return false; } }
  function konuAd(k) {
    if (!k) return null;
    var x = null;
    try { x = CM.sinav && CM.sinav.konu ? CM.sinav.konu(k) : null; } catch (e) { x = null; }
    return x && x.ad ? x.ad : k;
  }
  function konuKodMu(k) { try { return !!(k && CM.sinav && CM.sinav.konu && CM.sinav.konu(k)); } catch (e) { return false; } }
  /* Bağlantıdan gelen ek çalışma → {k: güvenli kayıt, gizli: gösterilmeyen serbest yazı var mı, kitapGizli} */
  function guvenliKayit(n) {
    var A = CM.adKural, k = CM.paylasim.odevKaydi(n), gizli = false, kitapGizli = false, ad;
    if (k.ders && !dersKodMu(k.ders)) { k.ders = null; gizli = true; }
    if (k.konu && !konuKodMu(k.konu)) { k.konu = null; gizli = true; }
    if (k.kitapAd) {
      ad = A.kitapAd(k.kitapAd);
      if (ad) { k.kitapAd = ad; k.aralik = A.aralikAd(k.aralik); }
      else { delete k.kitapAd; delete k.aralik; delete k.birim; kitapGizli = true; }
    }
    k.ogretmen = A.gonderenAd(k.ogretmen); k.sinif = '';
    k.baslik = CM.paylasim.odevCumle(k, { ders: k.ders ? dersAd(k.ders) : '', konu: k.konu ? konuAd(k.konu) : '' });
    k.beyan = true;                                                          // gönderen doğrulanmadı: adı "kendi yazdığı ad" olarak gösterilir
    return { k: k, gizli: gizli, kitapGizli: kitapGizli };
  }
  function kalan(sonTarih) {
    if (!sonTarih || !T.gecerli(sonTarih)) return null;
    var f = T.gunFark(sonTarih, T.bugun()), gun = T.trTarih(sonTarih, { gun: true });
    if (f > 1) return 'Son gün ' + gun + ' · ' + f + ' gün var';
    if (f === 1) return 'Son gün yarın (' + gun + ')';
    if (f === 0) return 'Son gün bugün';
    return 'Son gün ' + gun + ' idi; bitirdiğinde yine işaretleyebilirsin';
  }
  /* Kitap ödevi: 'Kitap adı · sayfa 34–41' ya da null */
  function kitapYaz(o) { return o.kitapAd ? o.kitapAd + (o.aralik ? ' · ' + (o.birim === 'sayfa' ? 'sayfa ' : 'test ') + o.aralik : '') : null; }
  function ayrinti(o) {       // o: odevler kaydı
    var r = [];
    if (o.ders) r.push(ui.rozet(dersAd(o.ders), 'mavi'));
    if (o.konu) r.push(ui.rozet(konuAd(o.konu)));
    if (o.soru != null) r.push(ui.rozet(o.soru + ' soru'));
    if (o.dk != null) r.push(ui.rozet(T.dkYaz(o.dk)));
    return r.length ? el('div', { class: 'sira od-rozetler' }, r) : null;
  }
  function kimden(o) {
    var p = [];
    if (o.beyan) return o.ogretmen ? 'Gönderen, adını “' + o.ogretmen + '” yazmış' : '';
    if (o.ogretmen) p.push(o.ogretmen);
    if (o.sinif) p.push(o.sinif);
    return p.join(' · ');
  }

  /* ---------- gelen ek çalışmanın ön izlemesi ---------- */
  function gelenKart() {
    if (!bekleyen && !gelenHata) return null;
    var kart = el('section', { class: 'kart vurgu od-gelen', 'aria-label': 'Gelen ek çalışma' });
    if (gelenHata) {
      kart.appendChild(el('h2', { class: 'kart-baslik', tabindex: '-1', 'data-od-odak': '' }, 'Ek çalışma bağlantısı açılamadı'));
      kart.appendChild(ui.kutu('dikkat', null, gelenHata));
      kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Tamam', { tur: 'ikinci', tikla: function () { gelenHata = null; yenile(); } })));
      return kart;
    }
    var G = guvenliKayit(bekleyen), k = G.k, eski = odevler().filter(function (o) { return o && o.id === k.id; })[0] || null, varMi = !!eski;
    // Öğretmen ek çalışmayı düzeltip aynı kimlikle yeniden gönderdiyse: ikinci kayıt açılmaz, eldeki kayıt güncellenir (bitti durumu korunur).
    // Yalnız denetlenebilen alanlar güncellenir; gizlenen alan eldekini silmez. Başlık, masanın kurduğu cümleyse yeniden kurulur; eski başlık korunur.
    var ALANLAR = ['ders', 'konu', 'soru', 'dk', 'sonTarih', 'kitapAd', 'aralik', 'birim', 'tur'].filter(function (a) {
      return !(G.gizli && (a === 'ders' || a === 'konu') && k[a] == null) && !(G.kitapGizli && (a === 'kitapAd' || a === 'aralik' || a === 'birim')) && !(a === 'tur' && !k.tur);
    });
    if (varMi && eski.beyan) {
      // Gelen hâlde olmayan bilgi (ör. ne yapılacağı) elde kalır; cümle de kalan bilgiyle birlikte kurulur ki başlık ile kayıt birbirini tutsun.
      var yeniHal = Object.assign({}, eski); ALANLAR.forEach(function (a) { yeniHal[a] = k[a]; });
      k.baslik = CM.paylasim.odevCumle(yeniHal, { ders: yeniHal.ders ? dersAd(yeniHal.ders) : '', konu: yeniHal.konu ? konuAd(yeniHal.konu) : '' });
      ALANLAR.push('baslik');
    }
    var degisen = varMi && ALANLAR.some(function (a) { return (eski[a] == null ? '' : String(eski[a])) !== (k[a] == null ? '' : String(k[a])); });
    kart.appendChild(el('div', { class: 'yigin sik' }, ui.etiket(degisen ? 'Bu ek çalışmanın yeni hâli geldi' : 'Ek çalışma geldi'), el('h2', { class: 'kart-baslik', tabindex: '-1', 'data-od-odak': '' }, k.baslik)));
    var bilgiler = [];
    function satir(ad, deger) { if (deger != null && deger !== '') bilgiler.push(el('div', { class: 'od-bilgi' }, el('span', { class: 'ikincil' }, ad), el('span', String(deger)))); }
    satir('Ders', dersAd(k.ders)); satir('Konu', konuAd(k.konu));
    satir('Kitap', kitapYaz(k)); satir('Soru sayısı', k.soru); satir('Süre', k.dk != null ? T.dkYaz(k.dk) : null);
    satir('Son gün', k.sonTarih ? T.trTarih(k.sonTarih, { yil: true, gun: true }) : null);
    if (bilgiler.length) kart.appendChild(el('div', { class: 'od-bilgiler' }, bilgiler));
    kart.appendChild(ui.kutu('ipucu', 'Bunu kim gönderdi?', (k.ogretmen ? 'Gönderen, adını “' + k.ogretmen + '” yazmış. Gerçekten o mu, biz bilemeyiz. ' : 'Gönderenin kim olduğunu biz bilemeyiz. ') + 'Karekodu derste öğretmenin gösterdiyse alabilirsin. Tanımadığın biri gönderdiyse “Alma”ya bas ve velinle konuş.'));
    if (G.gizli || G.kitapGizli) kart.appendChild(el('p', { class: 'ikincil' }, G.kitapGizli ? 'Kitap adı güvenliğin için gösterilmedi. Hangi kitap olduğunu öğretmenine derste sor.' : 'Gönderenin kendi yazdığı ders ya da konu, güvenliğin için gösterilmez. Ne çalışacağını öğretmenine derste sorabilirsin.'));
    var profil = V.al('profil', {}) || {};
    if (bekleyen.pr && profil.program && bekleyen.pr !== profil.program) {
      var pr = null;
      try { pr = CM.sinav.program(bekleyen.pr); } catch (e) { pr = null; }
      kart.appendChild(ui.kutu('ipucu', 'Sınavın farklı', 'Bu ek çalışma ' + ((pr && (pr.kisaAd || pr.ad)) || 'başka bir sınav') + ' için hazırlanmış. Yine de alabilirsin.'));
    }
    if (degisen) {
      // Neyin değiştiğini açıkça söyle: öğrenci iki kartı karşılaştırmak zorunda kalmasın.
      var AD = { ogretmen: 'öğretmen', sinif: 'sınıf', baslik: 'başlık', ders: 'ders', konu: 'konu', soru: 'soru sayısı', dk: 'süre', sonTarih: 'son gün', kitapAd: 'kitap', aralik: 'aralık', birim: 'birim', tur: 'yapılacak iş' };
      var yazim = function (a, v) {
        if (v == null || v === '') return 'yok';
        if (a === 'tur') return CM.paylasim.ODEV_TUR[v] || String(v);
        if (a === 'ders') return dersAd(v); if (a === 'konu') return konuAd(v);
        if (a === 'dk') return T.dkYaz(v); if (a === 'sonTarih') return T.gecerli(v) ? T.trTarih(v, { gun: true }) : String(v);
        return String(v);
      };
      var farklar = ALANLAR.filter(function (a) { return (eski[a] == null ? '' : String(eski[a])) !== (k[a] == null ? '' : String(k[a])); });
      kart.appendChild(el('div', { class: 'yigin sik' }, el('p', el('b', 'Değişenler')),
        el('ul', { class: 'madde-liste' }, farklar.map(function (a) { return el('li', el('span', AD[a] + ': ' + yazim(a, eski[a]) + ' → ' + yazim(a, k[a]))); }))));
      kart.appendChild(el('p', { class: 'ikincil' }, 'Bu ek çalışma masanda var; bazı bilgileri değişmiş. Güncellersen yukarıdakiler geçerli olur' + (eski.bitti ? '; “bitti” işaretin yerinde kalır.' : '.')));
      kart.appendChild(el('div', { class: 'dugmeler' },
        ui.dugme('Ek çalışmayı güncelle', { tur: 'ana', simge: 'tik', tikla: function () {
          V.degistir('odevler', function (L) {
            L.forEach(function (o) { if (o && o.id === k.id) { ALANLAR.forEach(function (a) { if (k[a] === undefined) delete o[a]; else o[a] = k[a]; }); o.guncellendi = T.bugun(); } });
          }, []).then(function () { bekleyen = null; ui.bildir('Ek çalışma güncellendi.'); yenile(); });
        } }),
        ui.dugme('Eskisi kalsın', { tur: 'sade', tikla: function () { bekleyen = null; yenile(); } })));
      return kart;
    }
    if (varMi) {
      kart.appendChild(ui.kutu('iyi', 'Zaten masanda', 'İkinci kez eklenmez.'));
      kart.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Tamam', { tur: 'ana', tikla: function () { bekleyen = null; yenile(); } })));
      return kart;
    }
    kart.appendChild(el('p', { class: 'gz-not' }, ui.simge('kilit', { boyut: 18 }), el('span', 'Alırsan yalnız kendi listene eklenir; gönderene haber gitmez.')));
    kart.appendChild(el('div', { class: 'dugmeler' },
      ui.dugme('Ek çalışmayı masama al', { tur: 'ana', simge: 'tik', tikla: function () {
        var kayit = k; kayit.alindi = T.bugun();
        V.degistir('odevler', function (L) { if (!L.some(function (o) { return o && o.id === kayit.id; })) L.push(kayit); }, []).then(function () {
          bekleyen = null; ui.bildir('Ek çalışma masana eklendi.'); yenile();
        });
      } }),
      ui.dugme('Alma', { tur: 'sade', tikla: function () { bekleyen = null; yenile(); } })));
    return kart;
  }

  /* ---------- liste ---------- */
  function isaretle(o, bitti) {
    var eski = o.bitti || null, eskiTakildi = o.takildi || null;
    V.degistir('odevler', function (L) { L.forEach(function (x) { if (x && x.id === o.id) { x.bitti = bitti ? T.bugun() : null; if (bitti) x.takildi = null; } }); }, []).then(function () {
      yenile();
      ui.bildir(bitti ? 'Ek çalışma bitti olarak işaretlendi.' : 'Ek çalışma yeniden bekleyenlere alındı.', { geriAl: function () {
        V.degistir('odevler', function (L) { L.forEach(function (x) { if (x && x.id === o.id) { x.bitti = eski; x.takildi = eskiTakildi; } }); }, []).then(function () { yenile(); });
      } });
    });
  }
  /* ---------- Takıldım ---------- */
  var NOT_EN = 200;
  function notTemizle(m) { return String(m == null ? '' : m).replace(/\s+/g, ' ').trim().slice(0, NOT_EN); }
  function takildiKaydet(o, bilgi) {
    return V.degistir('odevler', function (L) { L.forEach(function (x) { if (x && x.id === o.id) x.takildi = bilgi; }); }, []);
  }
  function takildim(o) {
    var mevcut = o.takildi && typeof o.takildi === 'object' ? notTemizle(o.takildi.not) : '';
    var not = ui.metinAlani({ satir: 3, en: NOT_EN, deger: mevcut, yer: 'ör. 4. soruda hangi formülü kullanacağımı bilemedim' });
    var say = el('p', { class: 'ikincil', 'aria-live': 'polite' }, mevcut.length + ' / ' + NOT_EN), notHata = el('p', { class: 'kk-hata', role: 'alert' });
    not.addEventListener('input', function () { say.textContent = not.value.length + ' / ' + NOT_EN; });
    ui.pencere({
      baslik: 'Takıldım', genis: false,
      icerik: [
        el('p', el('b', o.baslik || 'Ek çalışma'), ' ek çalışmasında nerede takıldığını kendine not et.'),
        ui.alan('Kısa not (isteğe bağlı)', not), say, notHata,
        ui.bilgi(ui.neden('Adını, telefonunu, adresini yazma. Bu not, sen açmadıkça hiçbir özete girmez.', 'Öğretmenin ya da velin görsün istersen özetini hazırlarken “Takıldım” satırını açarsın. Satır her seferinde kapalı başlar.', { ad: 'Kim görür?' }), 'uyari')
      ],
      eylemler: [{ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tikla: function () {
        if (CM.adKural.iletisimVar(not.value)) { notHata.textContent = 'Notta telefon numarasına, hesaba ya da bağlantıya benzer bir şey var. Onu silip yalnız soruyu yaz.'; not.focus(); return false; }
        return takildiKaydet(o, { not: notTemizle(not.value), tarih: T.bugun() }).then(function () { yenile(); ui.bildir('Takıldığın kaydedildi. Öğretmenin görsün istersen özetini hazırlarken “Takıldım” satırını aç.'); });
      } }]
    });
  }
  function takilmadim(o) {
    var eski = o.takildi || null;
    takildiKaydet(o, null).then(function () {
      yenile();
      ui.bildir('Takıldım işareti kaldırıldı.', { geriAl: function () { takildiKaydet(o, eski).then(function () { yenile(); }); } });
    });
  }
  function sil(o) {
    var sira = odevler().indexOf(o);
    V.degistir('odevler', function (L) { var i = L.indexOf(o); if (i >= 0) L.splice(i, 1); }, []).then(function () {
      yenile();
      ui.bildir('Ek çalışma listenden silindi.', { geriAl: function () {
        V.degistir('odevler', function (L) { L.splice(Math.max(0, Math.min(sira, L.length)), 0, o); }, []).then(function () { yenile(); });
      } });
    });
  }
  function oge(o) {
    var biten = !!o.bitti, alt = kimden(o);
    var govde = el('div', { class: 'yigin sik od-govde' },
      el('h3', { class: 'od-baslik' }, o.baslik || 'Ek çalışma'),
      alt ? el('p', { class: 'ikincil' }, alt) : null,
      o.kitapAd ? el('p', { class: 'od-kitap' }, ui.simge('kitap', { boyut: 20 }), el('span', 'Kitap: ' + kitapYaz(o))) : null,
      ayrinti(o));
    var kitabim = o.kitapAd && CM.kaynak && CM.kaynak.adIlerleme ? CM.kaynak.adIlerleme(o.kitapAd) : null;
    if (kitabim) govde.appendChild(el('p', { class: 'ikincil' }, 'Kitaplarında: ' + kitabim));
    var tk = !biten && o.takildi && typeof o.takildi === 'object' ? o.takildi : null;
    if (tk) {
      var tn = notTemizle(tk.not);
      govde.appendChild(el('div', { class: 'yigin sik od-takildi' }, el('div', { class: 'sira' }, ui.rozet('Takıldım', 'sari')),
        tn ? el('p', 'Notun: ' + tn) : el('p', { class: 'ikincil' }, 'Not yazmadın.'),
        el('p', { class: 'ikincil' }, 'Sen açmadıkça hiçbir özete girmez. Öğretmenin görsün istersen özetini hazırlarken “Takıldım” satırını aç.')));
    }
    if (biten) govde.appendChild(el('p', { class: 'ikincil' }, T.gecerli(String(o.bitti).slice(0, 10)) ? T.trTarih(String(o.bitti).slice(0, 10), { gun: true }) + ' günü bitirdin.' : 'Bitirdin.'));
    else { var k = kalan(o.sonTarih); if (k) govde.appendChild(el('p', { class: 'od-kalan' }, ui.simge('takvim', { boyut: 20 }), el('span', k))); }
    var dugmeler = el('div', { class: 'dugmeler' });
    if (!biten) dugmeler.appendChild(ui.dugme('Bitirdim', { tur: 'ana', simge: 'tik', tikla: function () { isaretle(o, true); } }));
    if (!biten) dugmeler.appendChild(ui.dugme(tk ? 'Notu değiştir' : 'Takıldım', { tur: 'ikinci', etiket: (o.baslik || 'Ek çalışma') + (tk ? ': takıldım notunu değiştir' : ': takıldım'), tikla: function () { takildim(o); } }));
    if (tk) dugmeler.appendChild(ui.dugme('Takılmadım artık', { tur: 'sade', tikla: function () { takilmadim(o); } }));
    if (o.ders && dersKodMu(o.ders) && CM.ekran.var('test')) dugmeler.appendChild(ui.dugme('Test sonucunu gir', { tur: 'ikinci', tikla: function () { CM.ekran.git('test', { ders: o.ders, konu: o.konu && CM.sinav.konu(o.konu) ? o.konu : null }); } }));
    if (!biten && o.kitapAd && !kitabim && CM.kaynak && CM.kaynak.ekle) dugmeler.appendChild(ui.dugme('Kitaplarıma ekle', { tur: 'sade', tikla: function () { CM.kaynak.ekle({ ad: o.kitapAd, ders: dersKodMu(o.ders) ? o.ders : '', birim: o.birim }); } }));
    if (biten) dugmeler.appendChild(ui.dugme('Bitmedi yap', { tur: 'sade', tikla: function () { isaretle(o, false); } }));
    dugmeler.appendChild(ui.dugme('', { tur: 'sade', simge: 'cop', sinif: 'simgeli', etiket: (o.baslik || 'Ek çalışma') + ' ek çalışmasını sil', tikla: function () { sil(o); } }));
    return el('article', { class: 'od-oge' + (biten ? ' biten' : '') }, govde, dugmeler);
  }

  function yapistirKart() {
    var girdi = ui.metinAlani({ satir: 3, en: 13000, yer: 'Öğretmeninin gönderdiği bağlantıyı ya da kodu buraya yapıştır' });
    girdi.setAttribute('data-od-yapistir', '');
    var hata = el('p', { class: 'uyari-satir', role: 'alert', hidden: true });
    var ac = ui.dugme('Ek çalışmayı aç', { tur: 'ikinci', tikla: function () {
      var m = girdi.value.trim();
      if (!m) { hata.textContent = 'Önce bağlantıyı yapıştır.'; hata.hidden = false; girdi.focus(); return; }
      ac.disabled = true;
      kodAc(m).then(function () { yenile('[data-od-odak]'); window.scrollTo(0, 0); });
    } });
    return el('section', { class: 'kart' }, ui.baslik('baglanti', 'Ek çalışma bağlantısı ekle'),
      ui.neden('Bağlantı kendiliğinden açılmadıysa buraya yapıştır.', 'Öğretmenin ek çalışmayı bağlantıyla gönderir. Bağlantıya dokunduysan ek çalışma kendiliğinden açılır.', { ad: 'Bağlantı nereden gelir?' }),
      ui.alan('Ek çalışma bağlantısı ya da kodu', girdi), hata, el('div', { class: 'dugmeler' }, ac));
  }
  function ogretmenKart(bitenVar) {
    var k = el('section', { class: 'kart sakin' }, ui.baslik('goz', 'Öğretmenin ne zaman görür?'),
      ui.neden('Sen yeni özet gönderince görür.', '“Bitirdim” bilgisi bir sonraki özetinle gider. “Takıldım” notu yalnız sen açarsan gider; göndermeden önce önizlemede görürsün. Uygulama kendiliğinden bir şey göndermez.', { ad: 'Nasıl ulaşır?' }));
    if (CM.ekran.var('paylas')) k.appendChild(el('div', { class: 'dugmeler' }, ui.dugme('Öğretmenime özet gönder', { tur: bitenVar ? 'ana' : 'ikinci', simge: 'paylas', tikla: function () { CM.ekran.git('paylas', 'ogretmen'); } })));
    return k;
  }

  function ciz(kap) {
    gelenIsle();
    var L = odevler().filter(function (o) { return o && typeof o.id === 'string'; });
    var acik = L.filter(function (o) { return !o.bitti; }).sort(function (a, b) { return String(a.sonTarih || '9999') < String(b.sonTarih || '9999') ? -1 : 1; });
    var biten = L.filter(function (o) { return !!o.bitti; }).sort(function (a, b) { return String(a.bitti) < String(b.bitti) ? 1 : -1; });

    var sol = el('div', { class: 'yigin genis' }), sag = el('div', { class: 'yigin genis' });
    var g = gelenKart();
    if (g) sol.appendChild(g);
    if (!L.length && !g) {
      sol.appendChild(el('section', { class: 'kart' }, ui.bos({ simge: 'odev', baslik: 'Henüz ek çalışman yok', metin: 'Öğretmenin bağlantı gönderince ek çalışmaların burada toplanır.',
        eylem: { ad: 'Bağlantı yapıştır', tikla: function () { var y = kap.querySelector('[data-od-yapistir]'); if (y) { y.focus(); y.scrollIntoView({ block: 'center' }); } } } })));
    }
    if (acik.length) sol.appendChild(el('section', { class: 'kart' }, el('div', { class: 'kart-ust' }, ui.baslik('odev', 'Bekleyen ek çalışmalar'), ui.rozet(String(acik.length), 'sari')), el('div', { class: 'od-liste' }, acik.map(oge))));
    else if (L.length) sol.appendChild(el('section', { class: 'kart' }, ui.baslik('odev', 'Bekleyen ek çalışmalar'), ui.davet({ simge: 'tik', metin: 'Bekleyen ek çalışman yok.' })));
    if (biten.length) sol.appendChild(el('section', { class: 'kart' }, el('div', { class: 'kart-ust' }, ui.baslik('tik', 'Biten ek çalışmalar'), ui.rozet(String(biten.length), 'iyi')), el('div', { class: 'od-liste' }, biten.map(oge))));
    sag.appendChild(yapistirKart());
    sag.appendChild(ogretmenKart(biten.length > 0));
    kap.appendChild(el('div', { class: 'izgara iki od-ana' }, sol, sag));

    if (odakIste) {
      var hedef = kap.querySelector(odakIste); odakIste = null;
      if (hedef) setTimeout(function () { try { hedef.focus({ preventScroll: true }); } catch (e) { /* yok say */ } }, 0);
    }
  }

  CM.ekran.kaydet({ kod: 'odev', ad: 'Ek çalışmalar', simge: 'odev', sira: 120, grup: 'daha', ciz: ciz });
})();
