/* Masadayım · destek kartı (23.12). Zor bir anda yazan kişi doğru yardım yolunu hemen görsün diye.
   Bağımsızdır (sorun.js gibi): ana sayfa, "Nasıl kullanılır?", veli ve öğretmen sayfasında yüklenir; yüklenmezse gönderim yine sürer.
   NE ZAMAN: yalnız kişinin göndermek için bir düğmeye bastığı metinde (Gönder · "E-posta uygulamasında aç" · "Metni kopyala" · panoda Gönder).
   Notlar, hâl kaydı, günlük, plan ve taslak buraya HİÇ verilmez; yazarken çalışmaz. Sonuç hiçbir yerde saklanmaz, sunucuya ayrı bir alanla gitmez.
   Kart onay istemez, soru sormaz; hiçbir şeyi kendiliğinden aramaz ya da göndermez: düğmeler yalnız telefonun kendi arama, mesaj ya da paylaşım ekranını açar.
   Dört metin: A (kendine zarar) · B (biri ona zarar veriyor; "ailen", "velin" geçmez, kayıtlı kişi öne çıkmaz) · C (zor bir gün) · D (veli ve öğretmen sayfası, "siz").
   "Güvendiğim kişiler": en çok üç kişi, YALNIZ bu cihazda ve profil başına, ayrı iç kayıtta (_guven_kisi). Yedeğe, eşitlemeye, taşımaya, özete girmez
   (veri.js ve esitle.js'te kalıcı dışlama); eski sürüm bu kaydı hiç yazmaz, bu yüzden ezemez.
     CM.destekKart.bak(metin)   → null | {kademe:'acik'|'zarar'|'genis', acikDa}
     CM.destekKart.cikar(metin) → {metin, numara, adres}   (telefon ve e-posta cihazda çıkarılır)
     CM.destekKart.ac({kap, kademe, acikDa, siz, sayfa, yetiskin, yer, zorGunler, rehber, yenidenDene, kapandi}) → {durum(kod, ek), acik(), kapat()}
     CM.destekKart.kisiler() · kisiEkle(et, tel) · kisiSil(i) · yazPaneli({kisi, metin, …}) */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var ADR = 'merhaba@kahyonmasa.com.tr';
  var KAYIT = '_guven_kisi', EN_COK = 3, ET_EN = 20;
  /* Açık karttaki 183 satırı ve düğmesi: hattın bu durumda ne yaptığı telefonla teyit edilmedi (tasarım 9/2). Teyit olumsuz çıkarsa false yapılır. */
  var ACIK_KARTTA_183 = true;

  /* Altı yerde aynı cümle (destek.js, ayarlar.js, sinavhaftasi.js, ogretmen.js, veli.js, veri/yardim.json). Hattın adı yazılmaz, işi yazılır. */
  var S183_SEN = 'Biri sana zarar veriyorsa ALO 183’ü arayabilirsin; ücretsizdir, gece gündüz açıktır. Acil durumda 112’yi ara.';
  var S183_SIZ = 'Bir çocuğun zarar gördüğünü düşünüyorsanız ALO 183’ü arayabilirsiniz; ücretsizdir, gece gündüz açıktır. Acil durumda 112’yi arayın.';

  var M = {
    A: {
      baslik: 'Yazdığın iyi oldu.',
      c1: 'Kendine zarar verebileceğini düşünüyorsan ya da biri sana zarar veriyorsa şimdi 112’yi ara.',
      c2: 'Bunu tek başına taşımak zorunda değilsin. Güvendiğin bir yetişkine söyle: şimdi yazabilir ya da arayabilirsin.',
      c2y: 'Bunu tek başına taşımak zorunda değilsin. Güvendiğin birine söyle: şimdi yazabilir ya da arayabilirsin.',
      arkadas: 'Bunu bir arkadaşın için yazdıysan onu yalnız bırakma, bir yetişkine hemen söyle; bu onu ele vermek değildir.',
      s183: 'Konuşacak bir yetişkin bulamıyorsan ALO 183’ü arayabilirsin; ücretsizdir, gece gündüz açıktır.'
    },
    B: {
      baslik: 'Bunu yazman iyi oldu.',
      c1: 'Bu senin suçun değil.',
      c2: 'Şu an tehlikedeysen 112’yi ara.',
      c3: 'Biri sana zarar veriyorsa ALO 183’ü arayabilirsin; ücretsizdir, gece gündüz açıktır. Evin dışından güvendiğin bir yetişkine ya da rehber öğretmenine de söyleyebilirsin.',
      c3y: 'Biri sana zarar veriyorsa ALO 183’ü arayabilirsin; ücretsizdir, gece gündüz açıktır. Evin dışından güvendiğin birine de söyleyebilirsin.',
      gecmis: 'Aramalar ve mesajlar telefonun geçmişinde kalır; istersen okuldaki ya da güvendiğin birinin telefonundan ara.'
    },
    C: {
      baslik: 'Zor bir gün gibi görünüyor.',
      c1: 'Bunu tek başına taşımak zorunda değilsin; güvendiğin birine söylemek iyi gelir.',
      c2a: 'Kendine zarar verebileceğini düşünüyorsan ', c2b: '’yi ara.'
    },
    D: {
      baslik: 'Yazdığınız iyi oldu.',
      c1: 'Çocuk şu an tehlikedeyse yalnız bırakmayın ve 112’yi arayın.',
      c2: 'Önce dinleyin; bugün okulun rehber öğretmeniyle ya da bir ruh sağlığı uzmanıyla görüşün.',
      c2zarar: 'Bir çocuğun zarar gördüğünü düşünüyorsanız ALO 183’ü arayın; ücretsizdir, gece gündüz açıktır.',
      c3: 'Bunu kendiniz için yazdıysanız ve kendinize zarar verebileceğinizi düşünüyorsanız 112’yi arayın.'
    },
    dugme: { d112: '112’yi ara', d183: '183’ü ara', kisi: 'Güvendiğim kişiye yaz', birine: 'Birine yaz', baska: 'Başka birine ›', zor: 'Zor günler için ›', rehber: 'Rehberi aç ›', kapat: 'Kapat', yeniden: 'Yeniden dene' },
    arama: 'Önce telefonun arama ekranı açılır; aramayı sen başlatırsın.',
    aramaSiz: 'Önce telefonun arama ekranı açılır; aramayı siz başlatırsınız.',
    durum: {
      gidiyor: 'Gönderiliyor…',
      ulasti: 'Mesajın bize ulaştı. Okuyacağız ama hemen okuyamayabiliriz ve sana buradan cevap yazamayız; yardım için bizi bekleme.',
      ulastiAdres: ['Mesajın bize ulaştı. Okuyacağız ama hemen okuyamayabiliriz; yardım için bizi bekleme. Cevabımız ', ' adresine gelir.'],
      ulastiSiz: 'Mesajınız bize ulaştı. Okuyacağız ama hemen okuyamayabiliriz ve size buradan cevap yazamayız; yardım için bizi beklemeyin.',
      ulastiAdresSiz: ['Mesajınız bize ulaştı. Okuyacağız ama hemen okuyamayabiliriz; yardım için bizi beklemeyin. Cevabımız ', ' adresine gelir.'],
      panoSaklandi: 'Yazın bize ulaştı; panoda yayınlanmayacak. Okuyacağız ama sana buradan cevap yazamayız. Bu bir ders sorusuysa ifadeyi değiştirip yeniden gönderebilirsin.',
      panoSaklanmadi: 'Bu yazı bize kaydedilmedi ve panoda yayınlanmadı. Yukarıdaki yollar senin için açık.',
      /* Sunucunun bugünkü (eski) hâli: "panoda yayınlanmayacak" sözünü o sunucu tutamaz; bu yüzden yalnız olan söylenir. */
      panoInceleme: 'Yazın bize ulaştı; kontrol edilmeden panoda görünmez. Okuyacağız ama sana buradan cevap yazamayız. Bu bir ders sorusuysa ifadeyi değiştirip yeniden gönderebilirsin.',
      panoYayinda: 'Yazın panoda yayınlandı; panoyu açan herkes görebilir.',
      hata: 'Mesajın bize ulaşmadı.', hataPano: 'Yazın bize ulaşmadı.', hataSiz: 'Mesajınız bize ulaşmadı.',
      eposta: 'Bu yolda mesajın bize e-postayla gider; gelen kutusuna hemen bakamayabiliriz.',
      epostaSiz: 'Bu yolda mesajınız bize e-postayla gider; gelen kutusuna hemen bakamayabiliriz.'
    },
    gizli: 'Kim olduğunu bilmiyoruz; ailene ya da okuluna haber gitmedi.',
    gizliAdres: 'Ailene ya da okuluna haber gitmedi.',
    /* Zarar kartında "ailen" sözcüğü geçmez (sorunun kaynağı ev olabilir): aynı güvence "evine" diye söylenir. */
    gizliZarar: 'Kim olduğunu bilmiyoruz; evine ya da okuluna haber gitmedi.',
    gizliZararAdres: 'Evine ya da okuluna haber gitmedi.',
    istisna: 'Yazında kim ve nerede olduğun açıkça yazıyorsa ve hayatın tehlikedeyse 112’ye, biri sana zarar veriyorsa 183’e haber verebiliriz.',
    numara: 'Numaranı bize göndermedik; seni arayamayız.',
    adres: 'E-posta adresini bize göndermedik.',
    adresYas: 'E-posta adresini göndermedik, çünkü yaşını bilmiyoruz. 18 yaşından büyüksen ve cevap istersen ' + ADR + ' adresine kendi e-postandan yazabilirsin.',
    son: 'İstediğin zaman kapatabilirsin.',
    sonZor: 'İstediğin zaman kapatabilirsin. Bunlar “Zor günler için”de her zaman durur.',
    sonSiz: 'İstediğiniz zaman kapatabilirsiniz.',
    hazir: { agir: 'Çok zor bir gündeyim ve yalnız kalmak istemiyorum. Bunu görünce beni hemen arar mısın ya da yanıma gelir misin?', hafif: 'Bugün zor geçiyor. Müsait olunca beni arar mısın?', haber: 'Seni zor bir günümde yazabileceğim kişi olarak seçtim. Yazarsam beni arar mısın?' },
    yaz: {
      baslik: 'Güvendiğin birine yaz', etiket: 'Mesajın (değiştirebilirsin)',
      not: 'Bu mesajı sen gönderirsin; biz göndermeyiz ve kime yazdığını bilmeyiz.',
      sonra: 'Hemen görmeyebilir. Beklerken başka birini de arayabilirsin; kendine zarar verebileceğini düşünüyorsan 112.',
      ara: 'Ara', mesaj: 'Mesaj yaz', paylas: 'Başka uygulamayla gönder', gonder: 'Gönder', kopyala: 'Metni kopyala', geri: 'Geri', baskaBiri: 'Başka biri',
      kopyalandi: 'Metin kopyalandı; mesaj uygulamana yapıştırabilirsin.', kopyalanamadi: 'Kopyalanamadı; metni yukarıdaki kutudan elle seçebilirsin.',
      secBaslik: 'Kime yazmak istersin?'
    },
    kisi: {
      baslik: 'Güvendiğim kişiler',
      aciklama: 'Zor bir anda tek dokunuşla arayabileceğin ya da yazabileceğin en çok üç kişi. Yalnız bu cihazda durur; bize gelmez, yedeğe girmez. İstediğinde silersin.',
      herkes: 'Bu cihazı kullanan herkes bu listeyi görebilir.',
      genc: 'Yanında kendini güvende hissettiğin bir yetişkin seç. Evden biri olmak zorunda değil: bir yakının ya da rehber öğretmenin de olur.',
      ad: 'Ona ne diyorsun?', adOrnek: 'Teyzem', tel: 'Telefonu (isteğe bağlı)', ekle: 'Ekle', sil: 'Sil', haber: 'Ona haber ver',
      dolu: 'En çok üç kişi ekleyebilirsin; yeni birini eklemek için önce birini sil.'
    },
    /* "Bize yaz" penceresinde ve pano ekranında her zaman duran satırlar (kural bir cümleyi kaçırsa da yardım yolu elle açılır). */
    acilDegil: 'Burası acil yardım yeri değildir; acil durumda 112.',
    zorSatir: ['Zor bir gün mü? ', 'Zor günler için ›']
  };
  /* "Nasıl kullanılır?" (nasil.js) ve gizlilik sayfası (gizlilik/index.html) bu cümleleri HARFİ HARFİNE taşır; deneme üç yeri karşılaştırır. */
  var ANLATIM = [
    'Bize ya da panoya gönderdiğin yazı, kendine zarar ya da zarar görme ifadesi için cihazında denetlenir; amaç sana yardım yollarını hemen göstermektir.',
    'Denetim yalnız gönderme düğmesine bastığın metne bakar: notların, hâl kayıtların, günlüğün ve planın denetlenmez; yazarken de denetlenmez.',
    'Denetimin sonucu cihazında saklanmaz ve bize ayrıca gönderilmez; gönderdiğin yazıyı ekibimiz okur.',
    'Ailene ya da okuluna haber gitmez. Yazında kim ve nerede olduğun açıkça yazıyorsa ve hayatın tehlikedeyse 112’ye, biri sana zarar veriyorsa 183’e haber verebiliriz.',
    '18 yaşından küçüksen ya da yaşını belirtmediysen, böyle bir yazıdaki telefon numarası ve e-posta adresi cihazında çıkarılır; bize gelmez.',
    '“Güvendiğim kişiler”e yazdığın ad ve telefon yalnız bu cihazda durur; bize gelmez, yedeğe, eşitlemeye ve özetlere girmez. Bu cihazı kullanan herkes bu listeyi görebilir.',
    'Karttaki düğmeler hiçbir şeyi kendiliğinden aramaz ya da göndermez; yalnız telefonunun arama, mesaj ya da paylaşım ekranını açar.',
    'Burası acil yardım yeri değildir; sağlık hizmeti vermez. Acil durumda 112.'
  ];

  function el(ad, oz) {
    var e = document.createElement(ad), i;
    if (oz) Object.keys(oz).forEach(function (k) { if (oz[k] !== null && oz[k] !== undefined && oz[k] !== false) e.setAttribute(k, oz[k]); });
    function ekle(c) { if (c === null || c === undefined || c === false) return; if (Array.isArray(c)) { c.forEach(ekle); return; } e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    for (i = 2; i < arguments.length; i++) ekle(arguments[i]);
    return e;
  }
  function dugme(ad, sinif, tikla) { var b = el('button', { type: 'button', class: 'dugme ' + sinif }, ad); if (tikla) b.addEventListener('click', tikla); return b; }
  function telDugme(no, ad, sinif) { return el('a', { class: 'dugme ' + sinif, href: 'tel:' + no }, ad); }
  function pcMi() {
    try { if (CM.ortam) return CM.ortam().cihaz === 'pc'; } catch (e) { /* yok say */ }
    return !(navigator.maxTouchPoints > 0);
  }
  function iosMi() { try { return !!(CM.ortam && CM.ortam().ios); } catch (e) { return false; } }

  /* ---------- kural: yalnız gönderilen metin ---------- */
  function bak(metin) {
    try {
      if (!CM.destekIfade || typeof metin !== 'string' || !metin) return null;
      var a = CM.destekIfade.ayrinti(metin);
      return a && (a.kademe === 'acik' || a.kademe === 'zarar' || a.kademe === 'genis') ? { kademe: a.kademe, acikDa: !!a.acikDa } : null;
    } catch (e) { return null; }
  }

  /* ---------- telefon ve e-posta çıkarma (cihazda; çıkarılan hiçbir yerde tutulmaz) ---------- */
  var KENDI = /[\w.+-]+@kahyon(?:masa)?\.com(?:\.tr)?(?![\w-]|\.\w)/gi;
  var TARIH = /(^|\D)(\d{1,2}[.\/-]\d{1,2}[.\/-](?:20)?\d{2}|20\d{2}[.\/-]\d{1,2}[.\/-]\d{1,2}(?:-\d+)?)(?!\d)/g;
  var EPOSTA = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
  var TELEFON = [
    /(^|\D)((?:(?:(?:\+|00)?90|0)[\s().\/-]{0,3})?5\d{2}[\s().\/-]{0,3}\d{3}[\s().\/-]{0,3}\d{2}[\s().\/-]{0,3}\d{2})(?!\d)/g,
    /(^|\D)((?:(?:\+|00)90|0)[\s().\/-]{0,3}[2-58]\d{2}(?:[\s().\/-]{0,3}\d){7})/g,
    /()(\+\d{1,3}(?:[\s().\/-]{0,3}\d){9,})/g,
    /()(\d{10,})/g
  ];
  var NUM_YER = '[numara çıkarıldı]', ADR_YER = '[adres çıkarıldı]';
  function cikar(metin) {
    var s = String(metin == null ? '' : metin), sakli = [], numara = false, adres = false, i;
    function sakla(x) { sakli.push(x); return '\uE000' + (sakli.length - 1) + '\uE001'; }
    s = s.replace(/[\uE000\uE001]/g, '');
    s = s.replace(KENDI, function (x) { return sakla(x); });
    s = s.replace(EPOSTA, function () { adres = true; return ADR_YER; });
    s = s.replace(TARIH, function (hepsi, once, t) { return once + sakla(t); });
    for (i = 0; i < TELEFON.length; i++) s = s.replace(TELEFON[i], function (hepsi, once) { numara = true; return (once || '') + NUM_YER; });
    s = s.replace(/\[numara çıkarıldı\]\d+/g, NUM_YER);
    s = s.replace(/\uE000(\d+)\uE001/g, function (hepsi, n) { return sakli[+n]; });
    return { metin: s, numara: numara, adres: adres };
  }

  /* ---------- güvendiğim kişiler (yalnız masada, yalnız bu cihazda) ---------- */
  function depo() { var V = CM.veri; return V && V.al && V.koy && CM.ekran && CM.ekran.var && !CM.ornekKip ? V : null; }
  function temizKisi(x) {
    if (!x || typeof x !== 'object' || typeof x.et !== 'string') return null;
    var et = x.et.replace(/\s+/g, ' ').trim().slice(0, ET_EN), tel = typeof x.tel === 'string' ? x.tel.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '').slice(0, 16) : '';
    return et ? { et: et, tel: tel.replace(/\D/g, '').length >= 3 ? tel : '' } : null;
  }
  function kisiler() {
    var V = depo(), o;
    if (!V) return [];
    try { o = V.al(KAYIT, null); } catch (e) { o = null; }
    return (o && Array.isArray(o.kisiler) ? o.kisiler : []).map(temizKisi).filter(Boolean).slice(0, EN_COK);
  }
  function kisiYaz(L) { var V = depo(); if (!V) return Promise.resolve(false); return V.koy(KAYIT, L.length ? { v: 1, kisiler: L } : undefined); }
  function kisiEkle(et, tel) {
    var L = kisiler(), k = temizKisi({ et: String(et || ''), tel: String(tel || '') });
    if (!k || L.length >= EN_COK) return Promise.resolve(false);
    L.push(k);
    return kisiYaz(L);
  }
  function kisiSil(i) { var L = kisiler(); if (!(i >= 0 && i < L.length)) return Promise.resolve(false); L.splice(i, 1); return kisiYaz(L); }
  /* "Teyzem" → "Teyzeme yaz" (yönelme eki ünlü uyumuyla); harfle bitmeyen ya da ünlüsüz yazıda ek konmaz. */
  function kisiyeYaz(et) {
    var s = String(et || '').trim(), u = s.match(/[aeıioöuüAEIİOÖUÜâîû]/g), h = s.charAt(s.length - 1);
    if (!u || !/[a-zçğıöşüâîûA-ZÇĞİÖŞÜ]/.test(h)) return '“' + s + '”: yaz';
    return s + (/[aeıioöuüAEIİOÖUÜâîû]/.test(h) ? 'y' : '') + ('aıouAIOUâû'.indexOf(u[u.length - 1]) >= 0 ? 'a' : 'e') + ' yaz';
  }

  /* ---------- hazır mesaj paneli: mesajı kişi kendi gönderir ----------
     o: {kisi|null, metin, geri: fn|null, gonderildi: fn|null} → eleman. Hiçbir şey kaydedilmez; düzenlenen metin pencereyle birlikte yok olur. */
  function yazPaneli(o) {
    var kisi = o.kisi || null, pc = pcMi(), uid = 'dk' + Math.floor(Math.random() * 1e6);
    var kutu = el('textarea', { class: 'girdi', id: uid, rows: 3, maxlength: 160 });
    kutu.value = String(o.metin || '').slice(0, 160);
    var bilgi = el('p', { class: 'dk-bilgi', role: 'status' });
    function metin() { return String(kutu.value || '').trim().slice(0, 160); }
    function bitti() { if (o.gonderildi) { try { o.gonderildi(); } catch (e) { /* yok say */ } } }
    var L = [], sms = null;
    if (kisi && kisi.tel) {
      L.push(el('a', { class: 'dugme ana', href: 'tel:' + kisi.tel }, M.yaz.ara));
      if (!pc) {
        sms = el('a', { class: 'dugme ikinci', href: 'sms:' + kisi.tel }, M.yaz.mesaj);
        var smsYaz = function () { sms.setAttribute('href', 'sms:' + kisi.tel + (iosMi() ? '&' : '?') + 'body=' + encodeURIComponent(metin())); };
        smsYaz(); kutu.addEventListener('input', smsYaz);
        sms.addEventListener('click', function () { smsYaz(); bitti(); });
        L.push(sms);
      }
    }
    if (!pc && navigator.share) {
      L.push(dugme(kisi ? M.yaz.paylas : M.yaz.gonder, kisi && kisi.tel ? 'ikinci' : 'ana', function () {
        try { var s = navigator.share({ text: metin() }); if (s && s.then) s.then(bitti, function () { /* vazgeçti */ }); else bitti(); } catch (e) { bilgi.textContent = M.yaz.kopyalanamadi; }
      }));
    }
    L.push(dugme(M.yaz.kopyala, L.length ? 'ikinci' : 'ana', function () {
      var s = null;
      try { s = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(metin()) : null; } catch (e) { s = null; }
      if (!s) { bilgi.textContent = M.yaz.kopyalanamadi; try { kutu.focus(); kutu.select(); } catch (e) { /* yok say */ } return; }
      s.then(function () { bilgi.textContent = M.yaz.kopyalandi; bitti(); }, function () { bilgi.textContent = M.yaz.kopyalanamadi; });
    }));
    return el('div', { class: 'dk-adim' },
      el('h3', { class: 'dk-adim-baslik', tabindex: '-1' }, kisi ? kisi.et : M.yaz.baslik),
      kisi && kisi.tel ? el('p', { class: 'dk-tel' }, 'Telefonu: ' + kisi.tel) : null,
      el('label', { class: 'alan-etiket', for: uid }, M.yaz.etiket), kutu,
      el('div', { class: 'dk-ana' }, L),
      bilgi,
      el('p', { class: 'dk-not' }, M.yaz.not),
      o.geri ? el('div', { class: 'dk-yan' }, dugme(M.yaz.geri, 'sade', o.geri)) : null);
  }

  /* ---------- kart ---------- */
  function ac(o) {
    o = o || {};
    var kap = o.kap;
    if (!kap || !kap.appendChild) return null;
    var siz = !!o.siz, kademe = o.kademe === 'zarar' ? 'zarar' : o.kademe === 'acik' ? 'acik' : 'genis';
    var surum = siz ? 'D' : kademe === 'zarar' ? 'B' : kademe === 'acik' ? 'A' : 'C';
    var yetiskin = !!o.yetiskin, pano = o.yer === 'pano';
    var K = siz ? [] : kisiler();
    var uid = 'dkb' + Math.floor(Math.random() * 1e6), acikMi = true, teslim = null;
    var baslik = el('h2', { class: 'dk-baslik', id: uid, tabindex: '-1' }, M[surum].baslik);
    var ust = el('div', { class: 'dk-ust' }), ana = el('div', { class: 'dk-ana' }), yan = el('div', { class: 'dk-yan' }), adim = el('div', { class: 'dk-adim-kap', hidden: '' });
    var alt = el('div', { class: 'dk-alt' });
    var durumSatir = el('p', { class: 'dk-durum', role: 'status' });
    var yeniden = dugme(M.dugme.yeniden, 'ikinci', function () { if (o.yenidenDene) o.yenidenDene(); });
    yeniden.hidden = true;
    var ekSatir = el('div', { class: 'dk-ek' }), sonraSatir = el('p', { hidden: '' }, M.yaz.sonra);
    var kapatD = dugme(M.dugme.kapat, 'sade', function () { kapat(); });
    var hazir = kademe === 'genis' ? M.hazir.hafif : M.hazir.agir;

    function p(m) { return el('p', null, m); }
    function anaGoster(goster) { ust.hidden = !goster; ana.hidden = !goster; yan.hidden = !goster; adim.hidden = goster; }
    function adimAc(icerik) {
      while (adim.firstChild) adim.removeChild(adim.firstChild);
      adim.appendChild(icerik); anaGoster(false);
      var h = adim.querySelector('h3'); if (h) { try { h.focus(); } catch (e) { /* yok say */ } }
    }
    function adimKapat() { anaGoster(true); try { baslik.focus(); } catch (e) { /* yok say */ } }
    function yazAc(kisi) { adimAc(yazPaneli({ kisi: kisi, metin: hazir, geri: adimKapat, gonderildi: function () { sonraSatir.hidden = false; adimKapat(); } })); }
    /* Kime yazılacağını kişi seçer: kayıtlı kişiler ad sırasıyla, hiçbiri öne çıkmadan; sonda "Başka biri". */
    function secAc(L) {
      adimAc(el('div', { class: 'dk-adim' },
        el('h3', { class: 'dk-adim-baslik', tabindex: '-1' }, M.yaz.secBaslik),
        el('div', { class: 'dk-ana' },
          L.map(function (k) { return dugme(k.et, 'ikinci', function () { yazAc(k); }); }),
          dugme(M.yaz.baskaBiri, 'ikinci', function () { yazAc(null); })),
        el('div', { class: 'dk-yan' }, dugme(M.yaz.geri, 'sade', adimKapat))));
    }
    function zorDugme() { return o.zorGunler ? dugme(M.dugme.zor, 'sade', function () { var f = o.zorGunler; kapat(true); f(); }) : null; }
    function yanEkle(x) { if (x) yan.appendChild(x); }

    if (surum === 'A') {
      ust.appendChild(p(M.A.c1)); ust.appendChild(p(yetiskin ? M.A.c2y : M.A.c2));
      ana.appendChild(telDugme('112', M.dugme.d112, 'ana'));
      ana.appendChild(K.length ? dugme(kisiyeYaz(K[0].et), 'ikinci', function () { yazAc(K[0]); }) : dugme(M.dugme.kisi, 'ikinci', function () { yazAc(null); }));
      if (ACIK_KARTTA_183) ana.appendChild(el('p', { class: 'dk-not' }, M.A.s183));
      if (K.length) yanEkle(dugme(M.dugme.baska, 'sade', function () { secAc(K.slice(1)); }));
      if (ACIK_KARTTA_183) yanEkle(telDugme('183', M.dugme.d183, 'sade'));
      yanEkle(zorDugme()); yanEkle(kapatD);
      alt.appendChild(p(M.A.arkadas));
    } else if (surum === 'B') {
      ust.appendChild(p(M.B.c1)); ust.appendChild(p(o.acikDa ? M.A.c1 : M.B.c2)); ust.appendChild(p(yetiskin ? M.B.c3y : M.B.c3));
      ana.appendChild(telDugme('183', M.dugme.d183, 'ana'));
      ana.appendChild(telDugme('112', M.dugme.d112, 'ikinci'));
      ana.appendChild(dugme(M.dugme.birine, 'ikinci', function () { secAc(K); }));
      yanEkle(kapatD);
      alt.appendChild(p(M.B.gecmis));
    } else if (surum === 'C') {
      ust.appendChild(p(M.C.c1));
      ust.appendChild(el('p', null, M.C.c2a, el('a', { href: 'tel:112', class: 'dk-tel-bag' }, '112'), M.C.c2b));
      ana.appendChild(K.length ? dugme(kisiyeYaz(K[0].et), 'ana', function () { yazAc(K[0]); }) : dugme(M.dugme.kisi, 'ana', function () { yazAc(null); }));
      if (K.length) yanEkle(dugme(M.dugme.baska, 'sade', function () { secAc(K.slice(1)); }));
      yanEkle(zorDugme()); yanEkle(kapatD);
    } else {
      ust.appendChild(p(M.D.c1)); ust.appendChild(p(kademe === 'zarar' ? M.D.c2zarar : M.D.c2)); ust.appendChild(p(M.D.c3));
      ana.appendChild(telDugme('112', M.dugme.d112, 'ana'));
      if (kademe === 'zarar') ana.appendChild(telDugme('183', M.dugme.d183, 'ikinci'));
      if (o.rehber) yanEkle(dugme(M.dugme.rehber, 'sade', function () { var f = o.rehber; kapat(true); f(); }));
      yanEkle(kapatD);
    }
    alt.appendChild(p(siz ? M.aramaSiz : M.arama));
    if (!siz) alt.appendChild(sonraSatir);
    alt.appendChild(durumSatir);
    alt.appendChild(el('div', { class: 'dk-yan' }, yeniden));
    alt.appendChild(ekSatir);
    alt.appendChild(p(siz ? M.sonSiz : o.zorGunler ? M.sonZor : M.son));

    var kart = el('section', { class: 'kart sakin dk-kart', role: 'group', 'aria-labelledby': uid }, baslik, ust, ana, yan, adim, alt);

    /* Form silinmez, yalnız kartın arkasında gizlenir: kart açıkken ekranda formun hiçbir cümlesi ("velin" dahil), ön izleme ve "Başka yolla gönder" görünmez. */
    var arka = [];
    [].forEach.call(kap.children, function (c) { arka.push([c, !!c.hidden]); c.hidden = true; if (c.classList) c.classList.add('dk-arka'); });
    kap.appendChild(kart);
    function escTut(ev) { if (!acikMi) return; ev.preventDefault(); if (ev.stopImmediatePropagation) ev.stopImmediatePropagation(); kapat(); }
    function perdeTut(ev) { if (acikMi && ev.target === kap && ev.stopImmediatePropagation) ev.stopImmediatePropagation(); }
    try { kap.addEventListener('cancel', escTut, true); kap.addEventListener('click', perdeTut, true); } catch (e) { /* yok say */ }
    try { baslik.focus(); } catch (e) { /* yok say */ }

    function kapat(sessiz) {
      if (!acikMi) return;
      acikMi = false;
      try { kap.removeEventListener('cancel', escTut, true); kap.removeEventListener('click', perdeTut, true); } catch (e) { /* yok say */ }
      if (kart.parentNode) kart.parentNode.removeChild(kart);
      arka.forEach(function (a) { a[0].hidden = a[1]; if (a[0].classList) a[0].classList.remove('dk-arka'); });
      if (o.kapandi) { try { o.kapandi(teslim, sessiz === true); } catch (e) { /* yok say */ } }
    }
    /* kod: 'gidiyor' | 'ulasti' | 'pano-saklandi' | 'pano-saklanmadi' | 'pano-inceleme' | 'pano-yayinda' | 'hata' | 'eposta'
       ek: {adres: cevap adresi (gönderildiyse), numara: metinden numara çıkarıldı, adresCikti: 'kucuk'|'belirsiz'} */
    function durum(kod, ek) {
      ek = ek || {};
      var D = M.durum, m = '', gitti = false;
      teslim = kod;
      if (kod === 'gidiyor') m = D.gidiyor;
      else if (kod === 'ulasti') { gitti = true; m = ek.adres ? (siz ? D.ulastiAdresSiz : D.ulastiAdres).join(ek.adres) : siz ? D.ulastiSiz : D.ulasti; }
      else if (kod === 'pano-saklandi') { gitti = true; m = D.panoSaklandi; }
      else if (kod === 'pano-inceleme') { gitti = true; m = D.panoInceleme; }
      else if (kod === 'pano-yayinda') { gitti = true; m = D.panoYayinda; }
      else if (kod === 'pano-saklanmadi') m = D.panoSaklanmadi;
      else if (kod === 'eposta') m = siz ? D.epostaSiz : D.eposta;
      else m = siz ? D.hataSiz : pano ? D.hataPano : D.hata;
      durumSatir.textContent = m;
      yeniden.hidden = kod !== 'hata' || !o.yenidenDene;
      while (ekSatir.firstChild) ekSatir.removeChild(ekSatir.firstChild);
      if (siz) return;
      if (gitti || kod === 'pano-saklanmadi') ekSatir.appendChild(p(surum === 'B' ? (ek.adres ? M.gizliZararAdres : M.gizliZarar) : ek.adres ? M.gizliAdres : M.gizli));
      if (gitti && kod !== 'pano-yayinda') ekSatir.appendChild(p(M.istisna));
      if (ek.numara && kod !== 'eposta') ekSatir.appendChild(p(M.numara));
      if (ek.adresCikti && kod !== 'eposta') ekSatir.appendChild(p(ek.adresCikti === 'kucuk' ? M.adres : M.adresYas));
    }
    return { durum: durum, acik: function () { return acikMi; }, kapat: kapat, eleman: kart, teslim: function () { return teslim; } };
  }

  CM.destekKart = {
    bak: bak, cikar: cikar, ac: ac, yazPaneli: yazPaneli,
    kisiler: kisiler, kisiEkle: kisiEkle, kisiSil: kisiSil, kisiyeYaz: kisiyeYaz, kisiVar: function () { return !!depo(); },
    M: M, ANLATIM: ANLATIM, S183_SEN: S183_SEN, S183_SIZ: S183_SIZ, KAYIT: KAYIT, EN_COK: EN_COK, ET_EN: ET_EN
  };
})();
