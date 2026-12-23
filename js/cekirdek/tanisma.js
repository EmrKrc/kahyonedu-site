/* Masadayım · öğretmen kartı: metni yazar ve okur (23.12). Ekran çizmez, kayıt tutmaz, dışarıya istek yapmaz.
   KART   "MASADAYIM-KART:1:<kimlik>:<yyyymmdd>:<ders kodu>:<ad>" düz metin; içinde adres yoktur, telefonun kendi kamerası bir site açmaz.
   OKUMA  Yalnız uygulamanın içinden: CM.esitle.kamera({ coz: CM.tanisma.kartCoz, hata: …, bulundu: function (kart) { … } }).
          Okuyucu yalnız kartı kabul eder. Masa bağlayan kod (#ver, #bagla, 28 karakterli kod), site adresi, özet ve ek çalışma bağlantısı hiçbir işlem başlatmaz.
   Kart kim olduğunu kanıtlamaz: imzası yoktur, herkes üretebilir. Ekranda "doğrulandı" denmez; adı ve dersi burada süzülür, uymayan ad HİÇ gösterilmez. */
(function () {
  'use strict';
  var g = typeof window !== 'undefined' ? window : globalThis;
  var CM = g.CM = g.CM || {};
  var ON = 'MASADAYIM-KART:', EN = 200, AD_AZ = 3, AD_EN = 30, SOZ_EN = 3;
  var DERS = {
    mat: 'Matematik', geo: 'Geometri', turkce: 'Türkçe', edebiyat: 'Türk Dili ve Edebiyatı', fen: 'Fen Bilimleri', fizik: 'Fizik', kimya: 'Kimya', biyoloji: 'Biyoloji',
    sosyal: 'Sosyal Bilgiler', tarih: 'Tarih', cografya: 'Coğrafya', felsefe: 'Felsefe', din: 'Din Kültürü ve Ahlak Bilgisi', ingilizce: 'İngilizce', almanca: 'Almanca', fransizca: 'Fransızca',
    arapca: 'Arapça', vatandaslik: 'Vatandaşlık', egitim: 'Eğitim Bilimleri', sinif: 'Sınıf Öğretmenliği', bilisim: 'Bilişim Teknolojileri', meslek: 'Meslek dersleri', diger: 'Diğer'
  };
  var AD_ILETI = 'Bu ad kartta kullanılamıyor. Yalnız adınızı ve soyadınızı yazın; soyadınızı kısaltabilirsiniz: Ayşe S.';
  var KART_DEGIL = 'Bu bir öğretmen kartı değil.', EKLENMEZ = 'Bu kart eklenemiyor.';
  var MASA_KODU = 'Bu, masana bağlanmak isteyen bir kod; öğretmen kartı değil. Bunu sana okutan kişiyi velinle konuş.';

  /* Karşılaştırma için sade yazı: küçük harf, şapkasız, ı → i. Yalnız süzgeçte kullanılır; adın kendisi değişmez. */
  var HARF = { 'ş': 's', 'ç': 'c', 'ğ': 'g', 'ö': 'o', 'ü': 'u', 'ı': 'i', 'â': 'a', 'î': 'i', 'û': 'u' };
  function sade(s) { return String(s).replace(/İ/g, 'i').replace(/I/g, 'i').toLowerCase().replace(/[şçğöüıâîû]/g, function (c) { return HARF[c]; }); }
  function kume(s) { var o = Object.create(null); s.split(' ').forEach(function (w) { o[w] = 1; }); return o; }
  /* Tam sözcük yasak: kurum, görev ve çağrı sözleri. Ebanur, Müdürrisoğlu gibi adlar serbest kalsın diye kısa sözcükler içerikte aranmaz.
     Kişinin ÖN ADI olabilen sözcükler (Veli, Devlet, Ödül, Resmi, Hakim, Bilgi, Hediye) listede yoktur: ön ad kısaltılamaz; tehlikeli tamlamanın öbür sözcüğü yasaktır ("Devlet Kurumu", "Resmi Hesap", "Hediye Kazan"). */
  var TAM = kume('meb eba osym yok ogm tubitak tdk bakan bakani okul okulu mudur muduru mudire destek destegi guvenlik polis emniyet jandarma savci asker subay komutan zabita komiser avukat doktor dr psikolog pedagog danisman danismani rehber rehberi ' +
    'ekip ekibi yonetim yonetimi yonetici yoneticisi admin moderator sistem hesap hesabi hukumet vali kaymakam yardimcisi belediye mahkeme saglik yetkili yetkilisi gorevli gorevlisi temsilci temsilcisi uzman uzmani kurucu sahibi sorumlu sorumlusu ' +
    'velin velisi anne annen baba baban abi abla amca teyze dayi hala arkadas arkadasin sevgili sevgilin ogretmen ogretmenin ogretmeni hoca hocan hocasi mudurluk ' +
    'gel gelin bekle bekler ara arayin yaz yazin deme soyleme sus gizli sir bulus bul ver at gonder tikla indir ekle oku okut ac kazan bedava ucretsiz para kod kodu sifre sifren numara telefon tel mesaj adres link site app dogrulandi onayli onaylandi guvenilir ' +
    'milli egitim kurum kurumu kurumsal servis servisi hizmeti hatti masasi merkez merkezi iletisim yardim sinav sonuc');
  /* Sözcüğün içinde geçmesi de yasak: uygulamanın ve kurumların uzun adları (aralarına boşluk konsa da). */
  var ICINDE = ['masadayim', 'masadaym', 'kahyon', 'kahyn', 'bakanlig', 'bakanlik', 'mudurlug', 'mudurluk', 'rehberlig', 'rehberlik', 'universite', 'dershane', 'cumhurbaskan', 'whatsap', 'telegram', 'instagram'];
  /* Gerçek soyadı da olabilen sözcükler reddedilir ama iletisi yol gösterir (AD_ILETI): kişi soyadını kısaltır. */

  /* kartAd(ad) → {tamam: true, ad} | {tamam: false, ileti}. Kart üretilirken de okunurken de çalışır; ad düzeltilmez, uymuyorsa alınmaz. */
  function kartAd(s) {
    var t = typeof s === 'string' ? s : '', red = { tamam: false, ileti: AD_ILETI }, L, k, A = CM.adKural;
    t = t.replace(/ {2,}/g, ' ').replace(/^ | $/g, '');
    try { t = t.normalize('NFC'); } catch (e) { /* eski tarayıcı: birleşik harf aşağıda reddedilir */ }
    if (!A) return red;                                                                            // süzgeç yüklenmemişse ad gösterilmez
    if (t.length < AD_AZ || t.length > AD_EN) return red;
    if (!/^[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû]+(?:[ .'\u2019-]{1,2}[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû]+)*\.?$/.test(t)) return red;      // yalnız Türk alfabesi (q, w, x dahil): benzer görünen yabancı harf, görünmez işaret ve rakam geçmez
    L = t.split(' '); if (L.length > SOZ_EN) return red;
    if (!L.some(function (w) { return w.replace(/[^A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû]/g, '').length >= 2; })) return red;      // "A. B. C."
    k = sade(t);
    if (k.split(/[^a-z]+/).some(function (w) { return !!TAM[w]; })) return red;
    var bitisik = k.replace(/[^a-z]/g, ''), tek = bitisik.replace(/(.)\1+/g, '$1');               // "M a s a d a y ı m", "Kahhyon"
    if (ICINDE.some(function (w) { return bitisik.indexOf(w) >= 0 || tek.indexOf(w.replace(/(.)\1+/g, '$1')) >= 0; })) return red;
    if (TAM[bitisik]) return red;                                                                 // "Po-lis", "M.E.B."
    if (A.kufurMu(t) || A.iletisimVar(t) || A.cagriVar(t) || (A.iletisimBul && A.iletisimBul(t)) || (A.cagriKesin && A.cagriKesin(t))) return red;
    return { tamam: true, ad: t };
  }

  function gunYaz(d) { return String(d.getFullYear()) + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2); }
  function gunFark(yyyymmdd, simdi) {
    var m = /^(\d{4})(\d{2})(\d{2})$/.exec(yyyymmdd); if (!m) return NaN;
    var a = new Date(+m[1], +m[2] - 1, +m[3], 12); if (gunYaz(a) !== yyyymmdd) return NaN;          // 31 Şubat gibi
    return Math.round((a - new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate(), 12)) / 86400000);
  }

  /* kartYaz({id, ders, ad}, simdi?) → metin | null (ad, ders ya da kimlik uymuyorsa). Her gösterimde o günün tarihiyle üretilir. */
  function kartYaz(o, simdi) {
    var a = o && kartAd(o.ad);
    if (!a || !a.tamam || !/^[A-Za-z0-9_-]{8,40}$/.test(String(o.id || '')) || !Object.prototype.hasOwnProperty.call(DERS, o.ders)) return null;
    return ON + '1:' + o.id + ':' + gunYaz(simdi || new Date()) + ':' + o.ders + ':' + a.ad;
  }

  /* kartCoz(metin, simdi?) → {id, tarih, ders, dersAd, ad} | {hata}. simdi verilmezse bu cihazın günü. */
  function kartCoz(metin, simdi) {
    var t = typeof metin === 'string' ? metin.trim() : '', m, f, a;
    if (/[#?&](?:ver|bagla)(?:[=\/]|$)/i.test(t.slice(0, 4000)) || /^(?:[A-Za-z0-9]{4}[-\s]?){7}$/.test(t)) return { hata: MASA_KODU };
    if (!t || t.length > EN || t.indexOf(ON) !== 0) return { hata: KART_DEGIL };
    m = /^MASADAYIM-KART:1:([A-Za-z0-9_-]{8,40}):(\d{8}):([a-z]{2,12}):([^:]+)$/.exec(t);
    if (!m || !Object.prototype.hasOwnProperty.call(DERS, m[3])) return { hata: EKLENMEZ };        // bozuk ya da daha yeni biçim
    f = gunFark(m[2], simdi && typeof simdi.getFullYear === 'function' ? simdi : new Date());
    if (!(f >= -1 && f <= 1)) return { hata: EKLENMEZ };                                          // eski ekran görüntüsü
    a = kartAd(m[4]);
    if (!a.tamam || a.ad !== m[4]) return { hata: EKLENMEZ };
    return { id: m[1], tarih: m[2].slice(0, 4) + '-' + m[2].slice(4, 6) + '-' + m[2].slice(6), ders: m[3], dersAd: DERS[m[3]], ad: a.ad };
  }

  CM.tanisma = { kartYaz: kartYaz, kartCoz: kartCoz, kartAd: kartAd, DERSLER: Object.keys(DERS).map(function (k) { return { kod: k, ad: DERS[k] }; }), AD_ILETI: AD_ILETI };
})();
