/* Kahyon Çalışma Masası · Soru panosu ekranı.
   Veri: masa sunucusu (api.kahyonmasa.com.tr/v1/pano). Pano kapalıyken sunucu {acik:false} döner; ekran yalnız açılınca sorar (masa açılışında istek yok).
   Okuma: tarayıcı ETag ile sorar (cache:'no-cache'); liste hiçbir yerde saklanmaz (Cache Storage yok), yalnız ekran durumu bellekte durur.
   Yazma: cihaz kimliği bu cihazda (localStorage 'cm2_pano_cihaz', 22 karakter rastgele); yedeğe, eşitlemeye ve taşımaya girmez.
   Pano yalnız profilinde "18 yaşından küçük değilim" diyene açılır (CM.panoKapali, kabuk.js; LGS'de ve yaşını yeni değiştirende kapalı); 18 altı ya da belirsiz olana menüde/aramada/kılavuzda yoktur, adresle gelene "18 yaş üstü içindir" denir.
   18 yaş onayı bu cihazda (localStorage 'cm2_pano_yas', değer = onaylanan en küçük yaş); onaysız ne okunur ne yazılır. Sunucu yanıtında ek "yas" (18–25) gelirse o sınır uygulanır, yoksa 18.
   Görünen ad hep "Bir öğrenci".
   Kuralları kabul (cm2_pano_kural) ve yaş onayı olmadan ne okunur ne yazılır.
   "Engelle" (26.12): engellenen kişinin bütün yazıları yalnız bu cihazda, yalnız bu profilde gizlenir. Kimin yazdığını masa bilmez; sunucu yalnız gizlenecek gönderi numaralarını verir (cm2_pano_engel).
   Engeli olmayan cihaz bunun için hiçbir istek atmaz.
   Kullanıcı metinleri yalnız textContent ile basılır (innerHTML yok). Soru ayrıntısı adreste: #/pano/<id>.
   Destek kartı (23.12, destekkart.js): Gönder'in ilk adımı cihazdaki denetimdir; eşleşme varsa kart yazma penceresinin üstüne çizilir, yazı formda kalır,
   durum satırı sunucunun gerçek yanıtına göre dolar. Sunucu "destek" nesnesi dönerse (yeni sunucu) kart onun kademesiyle çizilir; bugünkü sunucu dönmez.
   Pencere sonuç gelmeden kapandıysa sonuç kısa bildirimle söylenir; gönderilemeyen yazı "Bize yaz"daki kuralla (sorun.js bellek: yalnız bellekte, en çok 10 dakika,
   arka plana geçince silinir) durur ve pencere yeniden açılınca geri gelir. */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, V = CM.veri;
  var API = 'https://api.kahyonmasa.com.tr/v1/pano';
  var KONULAR = [['kpss', 'KPSS'], ['yks', 'YKS'], ['ales', 'ALES'], ['dgs', 'DGS'], ['yds', 'YDS'], ['ags', 'AGS'], ['msu', 'MSÜ'], ['genel', 'Genel']];   // sunucu PANO_KONULAR ile aynı; LGS yok (eski lgs gönderileri sunucuda "genel"de görünür)
  var HAK_ADRES = 'merhaba@kahyonmasa.com.tr', MSG_KAPALI = 'Soru panosu şu an kapalı.', MSG_YAS = 'Soru panosu 18 yaş üstü içindir.';   // kapalılık nedeni yasMsg() ile yazılır; bu yalnız yaş onayı eksikse
  var KIMLIK_AD = 'cm2_pano_cihaz', YAS_AD = 'cm2_pano_yas', SIK_AD = 'cm2_pano_sik', ENGEL_AD = 'cm2_pano_engel', KURAL_AD = 'cm2_pano_kural';
  var TAZE_MS = 60000, SIK_EN_COK = 300;
  var YAZMA = { baslik: [5, 80], metin: [3, 1000], yanit: [2, 600] };
  var MSG_AG = 'İnternet yok; pano internetle çalışır.', MSG_HATA = 'Pano şu an açılamadı. Biraz sonra yine dene.';

  /* ---------- cihazda küçük kayıt (localStorage; kapalıysa bellekte) ---------- */
  var gecici = {};
  /* Adlar profile ayrıdır (V.panoAd): aynı cihazdaki ikinci kişi birincinin kodunu, onayını, engelini kullanmaz. Bellekteki kopya yalnız cihaza yazılamadıysa geçerlidir: başka sekmede silinen kayıt geri gelmesin. */
  function lsOku(k) { k = V.panoAd(k); var x = null; try { x = window.localStorage.getItem(k); } catch (e) { /* özel gezinme */ } return x == null ? (gecici[k] || null) : x; }
  function lsYaz(k, v) { k = V.panoAd(k); try { window.localStorage.setItem(k, v); delete gecici[k]; } catch (e) { gecici[k] = v; } }
  function lsSil(k) { k = V.panoAd(k); delete gecici[k]; try { window.localStorage.removeItem(k); } catch (e) { /* yok say */ } }

  function cihazKimlik() {
    var k = lsOku(KIMLIK_AD);
    if (k && /^[A-Za-z0-9_-]{22}$/.test(k)) return k;
    var c = window.crypto;
    if (!c || !c.getRandomValues) return null;
    var a = new Uint8Array(16), s = '', i;
    c.getRandomValues(a);
    for (i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    k = window.btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    lsYaz(KIMLIK_AD, k);
    return k;
  }
  /* ---------- yaş: profil + sunucu sınırı + cihaz onayı ---------- */
  var sunucuYas = 18;   // sunucu "yas" göndermezse 18; 18'den küçük ya da 25'ten büyük değer yok sayılır
  function yasAl(j) {
    var y = j && j.yas;
    sunucuYas = (typeof y === 'number' && isFinite(y) && Math.floor(y) >= 18 && Math.floor(y) <= 25) ? Math.floor(y) : 18;
  }
  function yasMsg() { return CM.panoKapali(profil()); }   // 18 altı, belirsiz, LGS ya da yaşını yeni değiştiren → neden; açıksa null (kural kabuk.js'te, tek yerde)
  function yasUygun() { return !yasMsg(); }
  function yasOnayli() {
    var v = parseInt(lsOku(YAS_AD), 10);
    if (v === 1) v = 18;   // eski kayıt: "1" = 18
    return isFinite(v) && v >= sunucuYas;
  }
  function sikOku() { try { var o = JSON.parse(lsOku(SIK_AD) || '[]'); return Array.isArray(o) ? o.filter(function (x) { return typeof x === 'string'; }) : []; } catch (e) { return []; } }
  function sikayetEdildi(a) { return sikOku().indexOf(a) >= 0; }
  function sikayetKaydet(a) { var L = sikOku(); if (L.indexOf(a) < 0) L.push(a); lsYaz(SIK_AD, JSON.stringify(L.slice(-SIK_EN_COK))); }
  function kuralOnayli() { return lsOku(KURAL_AD) === '1'; }
  function profil() { return V.al('profil', null) || {}; }
  function yazamaz() { return !yasUygun(); }

  function varsayilanKonu() {
    var p = String(profil().program || '');
    if (p.indexOf('kpss') === 0) return 'kpss';
    var k = ['yks', 'ales', 'dgs', 'yds', 'ags', 'msu'].filter(function (x) { return p === x || p.indexOf(x + '-') === 0; })[0];
    return k || 'genel';
  }

  /* ---------- ağ ---------- */
  /* Her zaman {ag:true} (ulaşılamadı), {ag:true, zamanAsimi:true} (istek gitti, yanıt 15 saniyede gelmedi: sunucu almış olabilir) ya da {durum, j} döner; reddetmez. Yanıt başlığı gelip gövdesi okunamazsa j boştur: 200 ise istek alınmıştır ama sonucu bilinmez. */
  /* Sunucu gönderi numarasını SAYI yollar (1, 2, 3…); adres, liste ve şikâyet kaydı dizeyle çalışır. Çeviri tek yerde: yanıt gelir gelmez. */
  function kimlikDuzelt(j) {
    if (!j || typeof j !== 'object') return j;
    [j.soru].concat(Array.isArray(j.sorular) ? j.sorular : [], Array.isArray(j.yanitlar) ? j.yanitlar : []).forEach(function (x) {
      if (x && typeof x.id === 'number' && isFinite(x.id) && x.id > 0 && Math.floor(x.id) === x.id) x.id = String(x.id);
    });
    return j;
  }
  function istek(yol, govde) {
    var asildi = false, d = window.AbortController ? new AbortController() : null, z = d ? setTimeout(function () { asildi = true; d.abort(); }, 15000) : 0;
    var oz = { credentials: 'omit', referrerPolicy: 'no-referrer', signal: d ? d.signal : undefined };
    if (govde) { oz.method = 'POST'; oz.headers = { 'Content-Type': 'application/json' }; oz.body = JSON.stringify(govde); oz.cache = 'no-store'; }
    else oz.cache = 'no-cache';
    return fetch(API + yol, oz).then(function (r) {
      return r.text().then(function (t) {
        clearTimeout(z);
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        return { durum: r.status, j: kimlikDuzelt(j) };
      }, function () { clearTimeout(z); return { durum: r.status, j: null }; });
    }, function () { clearTimeout(z); return asildi ? { ag: true, zamanAsimi: true } : { ag: true }; });
  }
  /* "İnternet yok" yalnız cihaz gerçekten çevrimdışıyken söylenir. */
  function agMsg() { return navigator.onLine === false ? MSG_AG : 'Panoya şu an ulaşılamıyor. Biraz sonra yine dene.'; }
  function kapaliMi(r) { return !!(r && r.j && (r.j.acik === false || r.j.hata === 'kapali' || r.j.kip === 'kapali')); }
  /* Çalışan yanıttan yaş sınırı ve kip alınır. kip: 'kapali' | 'onayli' | 'acik' | 'otomatik' (sunucudaki denetçi); alan yoksa ya da tanınmıyorsa bilinmez (bilgi satırı konmaz). */
  var KIPLER = ['kapali', 'onayli', 'acik', 'otomatik'], kip = null;
  function kipAl(j) {
    if (!j || j.acik !== true) return;
    yasAl(j);
    kip = KIPLER.indexOf(j.kip) >= 0 ? j.kip : null;
  }
  function hakBaglanti(gonderiNo) {
    var konu = encodeURIComponent('Soru panosu: hak ihlali bildirimi'), govde = encodeURIComponent(gonderiNo ? 'Gönderi no: ' + gonderiNo + '\n\nBildirmek istediğim durum:\n' : 'Bildirmek istediğim durum:\n');
    return el('a', { class: 'pano-hak', href: 'mailto:' + HAK_ADRES + '?subject=' + konu + '&body=' + govde }, 'Hak ihlali bildir');
  }
  function kuralListesi() {
    return el('ul', el('li', 'Kişisel bilgi, telefon numarası ve bağlantı yazma.'), el('li', 'Küfür, hakaret, tehdit, taciz, nefret sözü ve cinsel içerik yazma.'), el('li', 'Kopya ya da soru satışı yapma.'), el('li', 'Seni rahatsız eden yazıyı şikâyet edebilir, yazanı engelleyebilirsin.'), el('li', 'Gönderiler kontrol edilebilir; kurallara uymayanlar kaldırılır, yazan cihaz bir süre yazamayabilir.'));
  }
  /* Her zaman duran satır: kural bir cümleyi kaçırsa da yardım yolu ekrandadır. */
  function zorSatir() {
    if (!CM.ekran.var('destek')) return null;
    return el('p', { class: 'ikincil dk-zor-satir' }, 'Zor bir gün mü? ', ui.dugme('Zor günler için ›', { tur: 'sade', tikla: function () { CM.ekran.git('destek', 'konus'); } }));
  }
  function altBilgi(gonderiNo) {
    return el('div', { class: 'pano-alt' },
      zorSatir(),
      el('details', { class: 'pano-kurallar' }, el('summary', 'Pano kuralları'), kuralListesi()),
      engelKaldir(),
      el('p', { class: 'ikincil' }, 'Bir gönderi hakkını ihlal ediyorsa: ', hakBaglanti(gonderiNo)));
  }

  /* ---------- biçim ---------- */
  var AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  function zamanAl(iso) {
    var s = String(iso || '');
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(s) && !/(Z|[+-]\d{2}:?\d{2})$/.test(s)) s = s.replace(' ', 'T') + 'Z';
    var t = Date.parse(s);
    return isFinite(t) ? t : NaN;
  }
  function goreli(iso) {
    var t = zamanAl(iso);
    if (!isFinite(t)) return '';
    var dk = Math.floor((Date.now() - t) / 60000);
    if (dk < 1) return 'az önce';
    if (dk < 60) return dk + '\u00a0dakika önce';
    var sa = Math.floor(dk / 60);
    if (sa < 24) return sa + '\u00a0saat önce';
    var gun = Math.floor(sa / 24);
    if (gun < 7) return gun + '\u00a0gün önce';
    var d = new Date(t);
    return d.getDate() + ' ' + AY[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
  }
  function yanitYazi(n) { n = +n || 0; return n > 0 ? n + ' yanıt' : 'Yanıt yok'; }
  /* Yazma yanıtında sunucunun cümlesi gösterilir: nedenler ve sözleri sunucudadır, burada neden listesi yoktur (yeni bir neden eklenince de doğru çalışır). Cümle yoksa ya da biçimi bozuksa buradaki söz. */
  function sunucuSozu(j, yedek) { var m = j && typeof j.mesaj === 'string' ? j.mesaj.trim() : ''; return m && m.length <= 300 ? m : yedek; }
  function destekSozu(j) { var d = j && j.destek; if (d && typeof d === 'object') d = d.metin || d.mesaj; return typeof d === 'string' && d.trim() ? d.trim() : null; }
  /* Bekleme kişinin kendi hakkından da panonun toplam sınırından da gelebilir; yanıt hangisi olduğunu söylemez, bu yüzden "hakkın doldu" denmez. */
  function bekleSozu(sn) { var dk = Math.max(1, Math.ceil((+sn || 60) / 60)); return dk < 120 ? 'Biraz bekle: ' + dk + '\u00a0dakika' : 'Şu an yeni yazı gönderemezsin. Yaklaşık ' + Math.ceil((dk - 5) / 60) + '\u00a0saat sonra yeniden deneyebilirsin.'; }
  function guvenliId(x) { return typeof x === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(x); }
  function sayiMi(x) { return typeof x === 'number' && isFinite(x); }

  /* ---------- durum (yalnız bellek) ---------- */
  var konu = null, konuSecildi = false, liste = {}, oturumIzin = false, listedenGeldi = false, cizSayac = 0;
  var sonKapali = false;
  var taslak = CM.sorun && CM.sorun.bellek ? CM.sorun.bellek() : null;      // {anahtar, konu, baslik, metin, sure}; her yazının yeri ayrıdır (soru, yanit:<soru>)

  function kartTek(simge, metin, eylem) { return ui.kart(null, ui.davet({ simge: simge, metin: metin, eylem: eylem })); }

  /* ---------- engelleme ----------
     Kayıt: {sayi, sorular, yanitlar, bak}. bak: bir engelleme isteği gitti ama sonucu öğrenilemedi; pano açılınca sunucuya sorulur. */
  function engelHam() { var o = null; try { o = JSON.parse(lsOku(ENGEL_AD) || 'null'); } catch (e) { o = null; } return o && typeof o === 'object' && !Array.isArray(o) ? o : null; }
  function engelOku() {
    var o = engelHam(), s = Object.create(null), y = Object.create(null);
    if (!o || !(o.sayi > 0)) return { sayi: 0, sorular: s, yanitlar: y, bak: !!(o && o.bak) };
    (Array.isArray(o.sorular) ? o.sorular : []).forEach(function (x) { s[String(x)] = true; });
    Object.keys(o.yanitlar || {}).forEach(function (k) { if (Array.isArray(o.yanitlar[k])) y[k] = o.yanitlar[k].map(String); });
    return { sayi: Math.floor(o.sayi), sorular: s, yanitlar: y, bak: !!o.bak };
  }
  var engelSira = 0;      // her yazışta artar: geç gelen eski yanıt yeni kaydın üstüne yazılmaz
  function engelYaz(j) {
    if (!j || !sayiMi(j.sayi) || j.sayi < 0 || !Array.isArray(j.sorular) || !j.yanitlar || typeof j.yanitlar !== 'object') return false;
    engelSira++;
    if (j.sayi > 0) lsYaz(ENGEL_AD, JSON.stringify({ sayi: j.sayi, sorular: j.sorular, yanitlar: j.yanitlar })); else lsSil(ENGEL_AD);
    return true;
  }
  function engelBak(b) {
    var o = engelHam() || { sayi: 0, sorular: [], yanitlar: {} }; engelSira++;
    if (b) o.bak = true; else delete o.bak;
    if (b || o.sayi > 0) lsYaz(ENGEL_AD, JSON.stringify(o)); else lsSil(ENGEL_AD);
  }
  function engelGizli(id) { var E = engelOku(); return !!E.sorular[id] || Object.keys(E.yanitlar).some(function (k) { return E.yanitlar[k].indexOf(String(id)) >= 0; }); }
  function engelSor(k) {
    var s = engelSira;
    return istek('/engelli', { cihaz: k }).then(function (r) { return r.durum === 200 && s === engelSira && !!lsOku(ENGEL_AD) && engelYaz(r.j); });
  }
  /* Kişi o an yazı yazıyorsa ekran altından çekilmez; gizlenecekler bir sonraki açılışta uygulanır. */
  function ekranTazele() {
    var e = document.activeElement;
    if (CM.ekran.aktif() !== 'pano' || (ui.pencereAcik && ui.pencereAcik()) || (e && /^(textarea|input)$/i.test(e.tagName || '') && e.value && e.type !== 'checkbox')) return;
    CM.ekran.yenile();
  }
  /* Engellenen kişi sonradan yazmış olabilir: pano her okunduğunda gizlenecekler de sorulur. En çok 4 saniye beklenir; daha geç gelirse son bilinen liste çizilir, yanıt gelince ekran düzelir. */
  function engelTazele() {
    var E = engelOku(), k = lsOku(KIMLIK_AD);
    if (!(E.sayi || E.bak) || !k) return Promise.resolve();
    var once = lsOku(ENGEL_AD), gec = false;
    return Promise.race([engelSor(k).then(function (t) { if (t && gec && lsOku(ENGEL_AD) !== once) ekranTazele(); }), new Promise(function (b) { setTimeout(function () { gec = true; b(); }, 4000); })]);
  }
  /* Liste bellekten çizildiyse: gizlenecekler arkadan sorulur, değiştiyse ekran düzelir. */
  function engelArkada() {
    var E = engelOku(), k = lsOku(KIMLIK_AD), once = lsOku(ENGEL_AD);
    if ((E.sayi || E.bak) && k) engelSor(k).then(function (t) { if (t && lsOku(ENGEL_AD) !== once) ekranTazele(); });
  }
  window.addEventListener('storage', function (e) { if (e.key === null || e.key === V.panoAd(ENGEL_AD)) ekranTazele(); });      // başka sekmede engellendi ya da kaldırıldı
  function istekSuz(yol) { return Promise.all([istek(yol), engelTazele()]).then(function (x) { return x[0]; }); }
  function yanitSay(s, E) { return Math.max(0, (+s.yanit_say || 0) - (E.yanitlar[s.id] || []).length); }

  function engelDugmesi(gonderiId, oldu) {
    var b = ui.dugme('Engelle', { sinif: 'kucuk', tur: 'sade', tikla: function () {
      ui.onayla({ baslik: 'Bu kişi engellensin mi?', metin: 'Yazdıklarını artık görmezsin, ona haber gitmez. Bu yazıya ekibimiz de bakar.', evet: 'Engelle', hayir: 'Vazgeç' }).then(function (ok) {
        if (!ok) return;
        var k = cihazKimlik();
        if (!k) { ui.bildir('Engellenemedi. Biraz sonra yine dene.'); return; }
        if (navigator.onLine === false) { ui.bildir('Engellenemedi. ' + MSG_AG); return; }
        function basari(kisi) {
          ui.bildir(kisi === false ? 'Bu yazı gizlendi. Kişinin kendisi engellenemedi; öteki yazılarını görebilirsin.' : 'Kişi engellendi. Yazdıklarını artık görmeyeceksin.');
          oldu();
        }
        b.disabled = true; engelBak(true);
        istek('/engelle', { cihaz: k, id: gonderiId }).then(function (r) {
          var j = r.j || {};
          if (r.durum === 200 && j.durum === 'tamam' && j.sayi > 0 && engelYaz(j)) { b.disabled = false; basari(j.kisi); return; }
          /* İstek sunucuya varmış olabilir (yanıt yolda koptu, bozuk geldi): "engellenemedi" demeden önce sorulur. */
          if (r.ag || r.durum === 200 || r.durum >= 500) {
            return engelSor(k).then(function (t) {
              b.disabled = false;
              if (t && engelGizli(gonderiId)) basari();
              else ui.bildir(t ? 'Engellenemedi. Biraz sonra yine dene.' : 'Sonucu öğrenemedik. Panoyu biraz sonra yeniden aç; engellendiyse yazıları görünmez.');
            });
          }
          b.disabled = false; engelBak(false);
          if (r.durum === 403 && kapaliMi(r)) { sonKapali = true; if (CM.ekran.aktif() === 'pano') CM.ekran.yenile(); return; }
          ui.bildir(j.hata === 'dolu' ? 'Engelleyebileceğin kişi sayısı doldu. Panonun altındaki “Engellerimi kaldır” ile yer açabilirsin.'
            : r.durum === 429 ? 'Engellenemedi. ' + bekleSozu(j.bekle_sn) : r.durum === 404 ? 'Engellenemedi; yazı kaldırılmış olabilir. Panoyu yenileyip bak.' : 'Engellenemedi. Biraz sonra yine dene.');
        });
      });
    } });
    return b;
  }
  function engelKaldir() {
    var n = engelOku().sayi;
    if (!n) return null;
    var b = ui.dugme('Engellerimi kaldır (' + n + ')', { sinif: 'kucuk', tur: 'sade', tikla: function () {
      ui.onayla({ baslik: 'Engeller kaldırılsın mı?', metin: 'Gizlediğin bütün yazılar yeniden görünür.', evet: 'Kaldır', hayir: 'Vazgeç' }).then(function (ok) {
        if (!ok) return;
        b.disabled = true;
        istek('/engel-kaldir', { cihaz: cihazKimlik() }).then(function (r) {
          b.disabled = false;
          if (r.durum !== 200) { ui.bildir('Engeller kaldırılamadı. ' + (r.ag ? agMsg() : 'Biraz sonra yine dene.')); return; }
          engelSira++; lsSil(ENGEL_AD); ui.bildir('Engeller kaldırıldı.');
          if (CM.ekran.aktif() === 'pano') CM.ekran.yenile();
        });
      });
    } });
    return el('div', { class: 'pano-engel' }, b);
  }

  /* ---------- şikâyet ---------- */
  function sikayetAlani(anahtar, gonderiId) {
    var yer = el('span', { class: 'pano-sik' });
    function alindi() { ui.bosalt(yer); yer.appendChild(el('span', { class: 'pano-alindi', role: 'status' }, 'Şikâyetin alındı')); }
    function dugme() {
      ui.bosalt(yer);
      yer.appendChild(ui.dugme('Şikâyet et', { sinif: 'kucuk', tur: 'sade', tikla: function () {
        ui.onayla({ baslik: 'Şikâyet edilsin mi?', metin: 'Şikâyetin kaydedilir. Gerekirse gönderi gizlenir ve ekibimiz bakar.', evet: 'Şikâyet et', hayir: 'Vazgeç' }).then(function (ok) {
          if (!ok) return;
          var k = cihazKimlik();
          if (!k) { ui.bildir('Şikâyet gönderilemedi. Biraz sonra yine dene.'); return; }
          istek('/sikayet', { cihaz: k, id: gonderiId }).then(function (r) {
            if (r.ag) { ui.bildir(agMsg()); return; }
            if (r.durum === 403 && kapaliMi(r)) { sonKapali = true; if (CM.ekran.aktif() === 'pano') CM.ekran.yenile(); return; }
            if (r.durum === 200) { sikayetKaydet(anahtar); alindi(); return; }
            ui.bildir('Şikâyet gönderilemedi. Biraz sonra yine dene.');
          });
        });
      } }));
    }
    if (sikayetEdildi(anahtar)) alindi(); else dugme();
    return yer;
  }

  /* ---------- yazma penceresi ---------- */
  /* o: {tur:'soru'|'yanit', soruId, konu} → Promise<{durum: 'yayinda'|'inceleme'|'kapali'|'belirsiz'}|undefined>. Pano yazarken kapanırsa pencere ve yazılan durur;
     'kapali' ve 'belirsiz' (sonuç öğrenilemedi) kişi pencereyi kapatınca döner: ekran o zaman yenilenir. */
  function yazAc(o) {
    if (yazamaz() || !yasOnayli()) { ui.bildir(yasMsg() || MSG_YAS); return Promise.resolve(); }
    if (!cihazKimlik()) { ui.bildir('Bu tarayıcıda yazma açılamadı.'); return Promise.resolve(); }
    var soru = o.tur === 'soru', bekliyor = false, kilitli = false, sonHata = false, kalan = '', anahtar = soru ? 'soru' : 'yanit:' + o.soruId;
    var eski = taslak ? taslak.al(anahtar) : null;      // burada silinmez: gönderilince, "Yazımı sil"de, süresi dolunca ya da uygulamadan çıkınca silinir
    var eskiBitis = eski ? taslak.bitis(anahtar) : 0, kapanisCikis;
    var KISA = (CM.sorun && CM.sorun.BELLEK_DK) || 10, sureDk = (eski && eski.sure) || KISA;      // "40 dakika bekle" denince uzar
    var konuSec = soru ? ui.secim({ secenekler: KONULAR, secili: (eski && eski.konu) || o.konu || konu || 'genel', etiket: 'Konu' }) : null;
    var baslik = soru ? ui.girdi({ tur: 'text', en: YAZMA.baslik[1], autocomplete: 'off', 'aria-label': 'Başlık' }) : null;
    var metin = ui.metinAlani({ satir: soru ? 6 : 4, en: soru ? YAZMA.metin[1] : YAZMA.yanit[1] });
    metin.setAttribute('aria-label', soru ? 'Soru' : 'Yanıt');
    var metinSinir = soru ? YAZMA.metin : YAZMA.yanit;
    var hata = el('p', { class: 'pano-hata', role: 'alert', tabindex: '-1', hidden: true }), destekYer = el('div', { hidden: true }), sayaclar = [];      // kalan: pencere açık dururken sunucunun son hâli ('kapali' | 'belirsiz')
    if (eski) {
      if (soru) baslik.value = eski.baslik;
      metin.value = eski.metin;
    }
    var eskiSure = el('span'), eskiSatir = el('p', { class: 'ikincil', hidden: !eski }, 'Gönderilmemiş yazın burada. ', eskiSure, ui.dugme('Yazımı sil', { tur: 'sade', tikla: function () { yaziSil(); try { metin.focus(); } catch (e) { /* yok say */ } } }));
    /* Gönderilemeyen yazı formdan ve bellekten birlikte silinir; kart açıksa yardım düğmeleri yerinde kalır. */
    function yaziSil(neden) {
      [baslik, metin].forEach(function (g) { if (g) g.value = ''; });
      sayaclar.forEach(function (f) { f(); }); notlar.forEach(function (x) { x.kaldir(); });
      eskiSatir.hidden = true; eskiBitis = 0; sonHata = false; kartMetin = null;
      if (taslak) taslak.sil(anahtar); if (sinir) sinir.birak();
      hata.textContent = ''; hata.hidden = true; denetle();
      if (kartAcik()) kart.durum('silindi'); else ui.bildir((neden ? neden + ' ' : '') + 'Yazın silindi.');
    }
    var sinir = CM.sorun && CM.sorun.sureSiniri ? CM.sorun.sureSiniri(function () { if (!bekliyor && pencereVar()) yaziSil('Süre doldu.'); }) : null;
    function sureAdi() { return CM.sorun && CM.sorun.sureYaz ? CM.sorun.sureYaz(sureDk) : sureDk + '\u00a0dakika'; }
    /* Süre uygulamadan çıkınca başlar (sorun.js › sureSiniri); sınır ekranda yazar. */
    function sinirKur() { eskiSatir.hidden = false; if (!sinir) return; sinir.kur(sureDk); eskiSure.textContent = 'Başka bir uygulamaya ya da sekmeye geçersen en çok ' + sureAdi() + ' durur. '; }
    if (eski) sinirKur();
    /* "0 / 1000" bin karakter zorunlu sanılıyordu (24.12): üst sınır sözle yazılır. Eksik alanın nedeni alanın hemen altında durur, yazınca kalkar. */
    var notlar = [];
    function sayac(g, sinirlar, eksikSoz) {
      var s = el('small', { class: 'pano-sayac' }), n = el('p', { class: 'pano-eksik', role: 'alert', hidden: true });
      function dolu() { return g.value.trim().length >= sinirlar[0]; }
      function kaldir() { if (n.hidden) return; n.hidden = true; n.textContent = ''; g.removeAttribute('aria-invalid'); }
      function yazSay() { var u = g.value.length; s.textContent = u ? u + ' karakter · en çok ' + sinirlar[1] : 'En çok ' + sinirlar[1] + ' karakter'; if (dolu()) kaldir(); }
      notlar.push({ g: g, dolu: dolu, kaldir: kaldir, goster: function () { n.textContent = eksikSoz; n.hidden = false; g.setAttribute('aria-invalid', 'true'); } });
      yazSay(); sayaclar.push(yazSay); g.addEventListener('input', yazSay);
      return el('div', { class: 'pano-say' }, n, s);
    }
    /* Gönder soluk durmaz: eksik varsa nedenini söyler ve o alana götürür. → eksik var mı */
    function eksikGoster() {
      var ilk = null;
      notlar.forEach(function (x) { if (x.dolu()) x.kaldir(); else { x.goster(); ilk = ilk || x.g; } });
      if (ilk) { try { ilk.focus({ preventScroll: true }); (ilk.closest('.alan') || ilk).scrollIntoView({ block: 'center' }); } catch (e) { /* yok say */ } }
      return !!ilk;
    }
    var govde = el('div', { class: 'yigin pano-form' },
      el('div', { class: 'pano-kural' },
        el('p', { class: 'pano-kural-baslik' }, 'Yazmadan önce'),
        kuralListesi(),
        kip === 'onayli' ? el('p', { class: 'ikincil' }, 'Gönderin onaydan sonra görünür.') : null),
      eskiSatir,
      soru ? ui.alan('Konu', konuSec) : null,
      soru ? ui.alan('Başlık', el('div', { class: 'pano-alan' }, baslik, sayac(baslik, YAZMA.baslik, 'Başlık en az ' + YAZMA.baslik[0] + ' harf olmalı.'))) : null,
      ui.alan(soru ? 'Sorun' : 'Yanıtın', el('div', { class: 'pano-alan' }, metin, sayac(metin, metinSinir, soru ? 'Sorunu bir cümleyle yaz.' : 'Yanıtını yaz.'))),
      hata, destekYer);
    var p = ui.pencere({
      baslik: soru ? 'Soru sor' : 'Yanıt yaz', icerik: govde,
      eylemler: [{ ad: 'Vazgeç', tur: 'ikinci' }, { ad: 'Gönder', tur: 'ana', tikla: function () { return gonder(); } }]
    });
    var ana = p.alt.lastChild;
    function uygun() {
      if (kilitli || bekliyor) return false;
      if (soru && (baslik.value.trim().length < YAZMA.baslik[0] || baslik.value.trim().length > YAZMA.baslik[1])) return false;
      var n = metin.value.trim().length;
      return n >= metinSinir[0] && n <= metinSinir[1];
    }
    function denetle() { ana.disabled = kilitli || bekliyor; }
    function pencereVar() { return p.dialog.isConnected; }
    /* Sonuç geldiğinde pencere kapanmışsa (geri tuşu, "Zor günler için ›") cümle görünmeyen pencereye değil kısa bildirime yazılır; yazı bellekte kalır. */
    function hataYaz(m) {
      if (m) sonHata = true;
      if (m && !pencereVar()) { sakla(m, { cikis: kapanisCikis }); return; }
      if (m) sinirKur();
      hata.textContent = m || ''; hata.hidden = !m;
      if (m) goster(hata);
    }
    /* Neden, düğmelerin arkasında kalan yerde duruyordu (24.12): yazılınca görünür yere kaydırılır. */
    function goster(x) {
      var git = function () { if (x.hidden || !x.isConnected) return; try { x.scrollIntoView({ block: 'nearest' }); } catch (e) { /* yok say */ } };
      git(); if (window.requestAnimationFrame) window.requestAnimationFrame(git);
    }
    function gorununce(f) { if (CM.sorun && CM.sorun.gorununce) CM.sorun.gorununce(f); else f(); }
    function sakla(once, s) {
      var t = kilitli || sonKapali ? '' : metin.value.trim() || (soru && baslik.value.trim());      // bu cihazdan yeniden gönderilemeyecekse "yeniden dene" denmez
      sonHata = false;
      if (!once && !(taslak && t)) return;
      var oldu = taslak && t ? taslak.koy({ anahtar: anahtar, konu: soru ? konuSec.value : null, baslik: soru ? baslik.value : '', metin: metin.value, sure: sureDk }, Object.assign({ sure: sureDk }, s)) : false;
      gorununce(function () {
        ui.bildir((once || '') + (taslak && t ? (once ? ' ' : '') + (oldu && taslak.al(anahtar) ? 'Yazın en çok ' + sureAdi() + ' burada durur, uygulamadan çıkarsan silinir. ' + (soru ? '“Soru sor”u' : '“Yanıt yaz”ı') + ' açıp yeniden deneyebilir ya da silebilirsin.' : 'Yazın silindi.') : ''), { sure: 12000 });
      });
    }
    [baslik, metin].forEach(function (g) { if (g) { g.addEventListener('input', denetle); g.addEventListener('change', denetle); } });
    denetle();

    function destekKart(d) { return el('section', { class: 'kart pano-destek', 'aria-label': 'Destek' }, el('p', { class: 'pano-metin' }, d)); }
    /* Form açık kalırken gösterilen destek sözü: yazı saklanmadığında kişinin yazdığı yerinde durur. */
    function destekYaz(d) {
      ui.bosalt(destekYer); destekYer.hidden = !d;
      if (!d) return;
      destekYer.appendChild(destekKart(d));
      try { destekYer.scrollIntoView({ block: 'nearest' }); } catch (e) { /* yok say */ }
    }
    function sonucGoster(mesaj, destek) {
      p.dialog.querySelector('h2').textContent = 'Gönderildi';
      ui.bosalt(p.govde);
      p.govde.appendChild(el('div', { class: 'yigin' }, el('p', mesaj), destek ? destekKart(destek) : null));
      ui.bosalt(p.alt);
      p.alt.hidden = false;
      var tamam = ui.dugme('Tamam', { tur: 'ana', tikla: function () { p.kapat('inceleme'); } });
      p.alt.appendChild(tamam);
      try { tamam.focus(); } catch (e) { /* yok say */ }
    }
    /* ---- destek kartı ---- */
    var kart = null, kartMetin = null;
    function DK() { return CM.destekKart && CM.destekKart.ac ? CM.destekKart : null; }
    function kartAcik() { return !!(kart && kart.acik() && pencereVar()); }
    function gonderilen() { return (soru ? baslik.value.trim() + '\n' : '') + metin.value.trim(); }
    function kartAc(b) {
      var K = DK();
      if (!K || !b) return null;
      try {
        kartMetin = gonderilen();
        kart = K.ac({
          kap: p.dialog, kademe: b.kademe, acikDa: b.acikDa, vuran: b.vuran, yakin: K.yakinGecer ? K.yakinGecer(kartMetin) : false, siz: false, yetiskin: true, yer: 'pano',
          zorGunler: CM.ekran.var('destek') ? function () { ui.pencereSonrasi(function () { CM.ekran.git('destek', 'konus'); }); } : null,
          yenidenDene: function () { if (!bekliyor) gonder(); },
          yaziSil: function () { if (!bekliyor) yaziSil(); },
          kapandi: function (teslim, gidiyor) {
            if (teslim === 'pano-yayinda') { p.sonKonu = soru ? konuSec.value : null; p.kapat('yayinda'); return; }
            if (teslim === 'pano-saklandi' || teslim === 'pano-inceleme') { p.kapat('inceleme'); return; }
            if (gidiyor) { if (!bekliyor && teslim !== 'silindi') sonHata = true; p.kapat(undefined); return; }      // gönderilemeyen yazı p.bitti'de belleğe alınır; gönderim sürüyorsa sonucu beklenir
            /* Pencere açık kalıyor: karttaki "Kapat" yok oldu, klavye ve ekran okuyucu yerini kaybetmesin. Aynı yazı yeniden gönderilebiliyorsa Gönder'e, değilse metne; bu cihazdan artık yazılamıyorsa nedenini söyleyen satıra. */
            if (!pencereVar()) return;
            try { (kilitli || sonKapali ? hata : (teslim === 'hata' || teslim === 'pano-bilinmiyor') && !ana.disabled ? ana : metin).focus(); } catch (e) { /* yok say */ }
          }
        });
      } catch (e) { kart = null; }
      return kart;
    }
    function gonder() {
      if (kilitli || bekliyor || eksikGoster() || !uygun()) return false;
      var k = cihazKimlik();
      /* İlk adım cihaz denetimidir. Başkasına yazılmış kışkırtmada kart çıkmaz. */
      var K = DK(), b = null;
      try { b = K ? K.bak(gonderilen()) : null; } catch (e) { b = null; }
      if (b && gonderilen() !== kartMetin) kartAc(b);
      if (b && kartAcik()) kart.durum('gidiyor');
      bekliyor = true; sonHata = false; sureDk = KISA; if (sinir) sinir.birak(); if (taslak) taslak.basla(); denetle(); hataYaz('');
      var yol = soru ? '/yaz' : '/yanit';
      var gov = soru
        ? { cihaz: k, konu: konuSec.value, baslik: baslik.value.trim(), metin: metin.value.trim(), yas_onay: true }
        : { cihaz: k, soru_id: o.soruId, metin: metin.value.trim(), yas_onay: true };
      return istek(yol, gov).then(null, function () { return { ag: true }; }).then(function (r) {
        bekliyor = false; kalan = ''; if (!r.ag) destekYaz(null); if (taslak) taslak.bitti();
        var j = r.j || {}, belirsiz = !!r.zamanAsimi || (r.durum === 200 && !r.j);      // yanıt gelmedi ya da içeriği okunamadı: yazı ulaşmış, hatta yayınlanmış olabilir
        if (belirsiz) kalan = 'belirsiz';
        if (r.durum === 200 && !belirsiz) { eskiBitis = 0; var tv = taslak && taslak.al(anahtar); if (tv && (pencereVar() || tv.metin === metin.value)) taslak.sil(anahtar); }      // pencere kapandıysa aynı yere sonradan konan başka yazıya dokunulmaz
        /* Yeni sunucu: destek: {kademe, metin} + saklandi. Cihaz eşleşmediyse kart sunucunun kademesiyle şimdi çizilir. */
        var sd = j.destek && typeof j.destek === 'object' && /^(acik|zarar|genis)$/.test(String(j.destek.kademe)) ? j.destek : null;
        var gecKart = false;
        if ((r.durum === 200 || r.durum === 422) && sd && !b && DK()) {      // kart dosyası yüklenmediyse aşağıda sunucunun cümlesi yazılır
          b = { kademe: sd.kademe, acikDa: false, vuran: false }; if (pencereVar()) kartAc(b); else gecKart = true; }
        if (b) {
          /* Destek ifadeli gönderi: ret cümlesi ve "incelemeye alındı" gösterilmez; yalnız kart ve gerçek sonucu söyleyen durum satırı. */
          var kod = belirsiz ? 'pano-bilinmiyor' : r.ag ? 'hata' : r.durum === 200 ? (j.saklandi === false ? 'pano-saklanmadi' : j.durum === 'yayinda' ? 'pano-yayinda' : j.saklandi === true || j.durum === 'destek' ? 'pano-saklandi' : j.durum === 'inceleme' ? 'pano-inceleme' : 'hata')
            : r.durum === 422 ? 'pano-saklanmadi' : 'hata';
          if (r.durum === 403 && j.hata === 'yas') { lsSil(YAS_AD); kilitli = true; }
          if (r.durum === 403 && j.hata === 'engelli') kilitli = true;
          if (r.durum === 403 && j.hata === 'kapali') sonKapali = true;
          var yok = r.durum === 404 && !soru; if (yok) kilitli = true;      // soru kaldırılmış: yeniden denemek işe yaramaz
          var MD = K && K.M ? K.M.durum : {}, sm = yok ? 'Bu soru artık yok.' : kod === 'hata' ? MD.hataPano : kod === 'pano-bilinmiyor' ? MD.panoBilinmiyor : kod === 'pano-saklanmadi' ? MD.panoSaklanmadiForm : '';
          hataYaz(sm || ''); denetle();
          if (kartAcik()) { kart.durum(kod, { kilitli: kilitli || sonKapali, kaldir: HAK_ADRES }); return false; }
          /* Kart gönderim bitmeden kapatıldı: sonuç kısa bildirime yazılır; pencere yalnız yazı ulaştıysa kapanır. Kart hiç çizilemediyse (pencere kapalı, sunucu tanıdı) yardım yolu bildirimin içindedir. */
          function sonuc(m) {
            gorununce(function () {
              if (gecKart && K && K.M) ui.bildir(m + ' ' + K.M.A.c1, { sure: 0, eylem: CM.ekran.var('destek') ? { ad: 'Zor günler için', tikla: function () { CM.ekran.git('destek', 'konus'); } } : null });
              else ui.bildir(m, { sure: 12000 });
            });
          }
          if (kod === 'pano-yayinda') { p.sonKonu = soru ? konuSec.value : null; sonuc((MD.panoYayinda || 'Yazın panoda yayınlandı.') + (K && K.M ? ' ' + K.M.kaldir.join(HAK_ADRES) : '')); p.kapat('yayinda'); }
          else if (kod === 'pano-saklandi' || kod === 'pano-inceleme') { sonuc(kod === 'pano-saklandi' ? MD.panoSaklandi : MD.panoInceleme); p.kapat('inceleme'); }
          return false;
        }
        if (r.ag && !belirsiz) { hataYaz(navigator.onLine === false ? MSG_AG : 'Gönderilemedi. Panoya şu an ulaşılamıyor; biraz sonra yine dene.'); denetle(); return false; }
        if (belirsiz) { hataYaz('Sonucu öğrenemedik; ' + (soru ? 'sorun' : 'yanıtın') + ' bize ulaşmış olabilir. Panoya bakıp gerekirse yeniden dene.'); denetle(); return false; }
        if (r.durum === 200 && !pencereVar() && (j.durum === 'yayinda' || j.durum === 'inceleme')) { ui.bildir(j.durum === 'yayinda' ? (soru ? 'Sorun yayınlandı.' : 'Yanıtın yayınlandı.') : 'Gönderin onaydan sonra görünür.'); return false; }
        if (r.durum === 200) {
          if (j.durum === 'yayinda') { p.sonKonu = soru ? konuSec.value : null; return 'yayinda'; }
          if (j.durum === 'inceleme' && j.saklandi !== false) { sonucGoster(sunucuSozu(j, 'Gönderin onaydan sonra görünür.'), destekSozu(j)); return false; }
          /* Saklanmayan yazı ("inceleme" + saklandi:false) ve tanınmayan durum: "Gönderildi" denmez, yazılan formda kalır. */
          hataYaz(sunucuSozu(j, j.saklandi === false ? 'Bu yazı kaydedilmedi ve panoda yayınlanmadı.' : 'Gönderilemedi. Biraz sonra yine dene.')); destekYaz(destekSozu(j)); denetle(); return false;
        }
        /* Denetçi geri çevirdi: nedeni sunucunun cümlesi söyler; yazılan formda kalır, düzeltip yeniden gönderilir. */
        if (r.durum === 422) { hataYaz(sunucuSozu(j, 'Gönderin kabul edilmedi.')); destekYaz(destekSozu(j)); denetle(); return false; }
        if (r.durum === 429) {
          var dk = Math.max(1, Math.ceil((+j.bekle_sn || 60) / 60));
          sureDk = dk + KISA;      // söyleneni yapan kişi yazısını yerinde bulsun
          hataYaz(sunucuSozu(j, bekleSozu(j.bekle_sn))); denetle(); return false;
        }
        if (r.durum === 403) {
          if (j.hata === 'yas') { lsSil(YAS_AD); kilitli = true; hataYaz('Yazmak için ' + sunucuYas + ' yaşından büyük olmalısın.'); denetle(); return false; }
          if (j.hata === 'engelli') { kilitli = true; hataYaz(sunucuSozu(j, 'Şu an bu cihazdan yazamıyorsun.')); denetle(); return false; }
          if (j.hata === 'kapali') { sonKapali = true; if (!pencereVar()) gorununce(function () { ui.bildir(MSG_KAPALI + (soru ? ' Sorun gönderilmedi.' : ' Yanıtın gönderilmedi.'), { sure: 12000 }); }); kalan = 'kapali'; if (pencereVar()) hataYaz('Pano şu an kapalı. Yazdığın burada duruyor; istersen kopyala.'); denetle(); return false; }
          hataYaz('Gönderilemedi. Biraz sonra yine dene.'); denetle(); return false;
        }
        if (r.durum === 404 && !soru) { kilitli = true; hataYaz('Bu soru artık yok.'); denetle(); return false; }
        hataYaz(r.durum === 400 ? 'Gönderilemedi. Metni kontrol edip yeniden dene.' : 'Gönderilemedi. Biraz sonra yine dene.');
        denetle(); return false;
      });
    }
    /* destek: destek ifadeli gönderide listenin olağan "Sorun yayınlandı." bildirimi çıkmaz; sonucu kart (ya da kart kapalıyken kısa bildirim) söyledi. */
    return p.bitti.then(function (v) {
      kapanisCikis = taslak ? taslak.cikis() : undefined; if (sinir) sinir.birak();
      if (v === undefined && !bekliyor) {
        if (sonHata) sakla('');
        else if (eskiBitis) { if (metin.value.trim() || (soru && baslik.value.trim())) sakla('', metin.value === eski.metin && (!soru || baslik.value === eski.baslik) ? { bitis: eskiBitis } : {}); else if (taslak) taslak.sil(anahtar); }      // geri gelen yazı gönderilmeden kapatıldı: değişmediyse kalan süresiyle durur, değiştirildiyse süre baştan başlar
      } else if (v === undefined && taslak) taslak.sil(anahtar);      // gönderim sürüyor: giden yazının eski hâli durmasın; ulaşmazsa giden metin saklanır
      return v === 'yayinda' ? { durum: v, konu: p.sonKonu, destek: !!kart } : v === 'inceleme' ? { durum: v } : kalan ? { durum: kalan } : undefined; });
  }

  /* ---------- liste ---------- */
  function soruKarti(s, E) {
    return el('button', { type: 'button', class: 'pano-soru', onclick: function () { listedenGeldi = true; CM.ekran.git('pano', s.id); } },
      el('span', { class: 'pano-baslik' }, s.baslik),
      s.onizleme ? el('span', { class: 'pano-onizleme' }, s.onizleme) : null,
      el('span', { class: 'pano-meta' }, el('span', yanitYazi(yanitSay(s, E))), el('span', goreli(s.zaman)), el('span', 'Bir öğrenci')));
  }
  function gecerliSoru(s) { return s && guvenliId(s.id) && typeof s.baslik === 'string'; }

  function listeEkrani(kap, canli) {
    var kok = el('div', { class: 'yigin pano-kok' }), iskele = null;
    kap.appendChild(kok);
    function kapaliYap() { sonKapali = true; ui.bosalt(kok); kok.appendChild(kartTek('konus', MSG_KAPALI)); }
    function yasDegisti() { if (!yasOnayli()) { CM.ekran.yenile(); return true; } return false; }   // sunucu yaş sınırını yükseltti: onay yeniden istenir
    function agYap(ag) { ui.bosalt(kok); kok.appendChild(kartTek('uyari', ag ? agMsg() : MSG_HATA, { ad: 'Yeniden dene', simge: 'tekrar', tikla: function () { if (canli()) CM.ekran.yenile(); } })); }
    function yukleniyor() { ui.bosalt(kok); kok.appendChild(el('p', { class: 'ikincil', role: 'status' }, 'Yükleniyor…')); }

    function iskeleKur() {
      var govde = el('div', { class: 'yigin pano-govde' }), sekme, kipYer = el('p', { class: 'ikincil pano-kip', hidden: true });
      sekme = ui.sekmeler({ etiket: 'Konu', secili: konu, sekmeler: KONULAR.map(function (k) { return { kod: k[0], ad: k[1] }; }), degisti: function (k) { konu = k; konuSecildi = true; doldur(false); } });
      ui.bosalt(kok);
      kok.appendChild(el('div', { class: 'pano-ust' },
        el('div', { class: 'pano-konular' }, sekme),
        yazamaz() ? el('p', { class: 'ikincil' }, yasMsg() || MSG_YAS) : ui.dugme('Soru sor', { tur: 'ana', simge: 'kalem', tikla: function () {
          yazAc({ tur: 'soru', konu: konu }).then(function (s) {
            if (!canli() || !s) return;
            if (s.durum === 'kapali') { kapaliYap(); return; }
            if (s.durum === 'belirsiz') { doldur(true); return; }
            if (s.durum === 'yayinda') { if (!s.destek) ui.bildir('Sorun yayınlandı.'); if (s.konu) { konu = s.konu; konuSecildi = true; sekme.sec(konu); } if (liste[konu]) liste[konu].zaman = 0; doldur(true); }
          });
        } }),
        kipYer, govde, altBilgi()));
      iskele = { govde: govde, sekme: sekme, kipYer: kipYer };
      kipGoster();
    }

    function kipGoster() {
      if (!iskele) return;
      iskele.kipYer.textContent = kip === 'onayli' ? 'Gönderiler yayına onaydan sonra çıkar.' : '';
      iskele.kipYer.hidden = kip !== 'onayli';
    }
    function listeyiYaz() {
      var m = liste[konu], g = iskele.govde;
      ui.bosalt(g);
      if (!m) return;
      if (!m.sorular.length) {
        g.appendChild(kartTek('konus', 'Bu konuda henüz soru yok.', yazamaz() ? null : { ad: 'İlk soruyu sen sor', simge: 'kalem', tur: 'ana', tikla: function () {
          yazAc({ tur: 'soru', konu: konu }).then(function (s) { if (!canli() || !s) return; if (s.durum === 'kapali') { kapaliYap(); return; } if (s.durum === 'yayinda' && !s.destek) ui.bildir('Sorun yayınlandı.'); if (s.durum !== 'inceleme') doldur(true); });
        } }));
        return;
      }
      var ul = el('div', { class: 'pano-liste' }), daha = el('div', { class: 'dugmeler pano-daha', hidden: true }), hata = el('p', { class: 'pano-hata', role: 'alert', hidden: true });
      var db = ui.dugme('Daha fazla', { tikla: function () {
        db.disabled = true; hata.hidden = true;
        var k = konu;
        istekSuz('?konu=' + encodeURIComponent(k) + '&sayfa=' + (m.sayfa + 1)).then(function (r) {
          if (!canli() || k !== konu) return;
          db.disabled = false;
          if (kapaliMi(r)) { kapaliYap(); return; }
          kipAl(r.j); if (yasDegisti()) return;
          if (r.ag || !r.j || r.j.acik !== true || !Array.isArray(r.j.sorular)) { hata.textContent = r.ag ? agMsg() : MSG_HATA; hata.hidden = false; return; }
          ekle(r.j.sorular); m.sayfa += 1; m.sonraki = !!r.j.sonraki; if (sayiMi(r.j.toplam)) m.toplam = r.j.toplam; durumGuncelle();
        });
      } });
      daha.appendChild(db);
      var var_ = {}, gizliNot = el('p', { class: 'ikincil', hidden: true }, 'Bu sayfadaki sorular engellediğin kişilerin; o yüzden gizli.');
      function ekle(L) {
        var f = document.createDocumentFragment(), E = engelOku();
        L.forEach(function (s) { if (!gecerliSoru(s) || var_[s.id]) return; var_[s.id] = true; if (m.sorular.indexOf(s) < 0) m.sorular.push(s); if (!E.sorular[s.id]) f.appendChild(soruKarti(s, E)); });
        ul.appendChild(f); gizliNot.hidden = !!ul.firstChild;
      }
      function durumGuncelle() { daha.hidden = !m.sonraki; }
      /* mevcut sorular ilk kez çizilir; yeni sayfa gelince yalnız eklenenler eklenir */
      var ilk = m.sorular.slice(); m.sorular.length = 0; ekle(ilk);
      durumGuncelle();
      g.appendChild(gizliNot); g.appendChild(ul); g.appendChild(hata); g.appendChild(daha);
    }

    function doldur(zorla) {
      var k = konu, m = liste[k];
      if (m && !iskele) iskeleKur();   // bellekteki liste hemen görünür, arkada tazelenir
      if (m && !zorla && Date.now() - m.zaman < TAZE_MS) { listeyiYaz(); engelArkada(); return Promise.resolve(); }
      if (iskele) { if (!m) { ui.bosalt(iskele.govde); iskele.govde.appendChild(el('p', { class: 'ikincil', role: 'status' }, 'Yükleniyor…')); } else listeyiYaz(); }
      else yukleniyor();
      return istekSuz('?konu=' + encodeURIComponent(k) + '&sayfa=1').then(function (r) {
        if (!canli() || k !== konu) return;
        if (kapaliMi(r)) { kapaliYap(); return; }
        if (r.ag || !r.j || r.j.acik !== true || !Array.isArray(r.j.sorular)) {
          if (m && iskele) { listeyiYaz(); return; }   // eski görünür kalır; sessiz
          if (iskele) { ui.bosalt(iskele.govde); iskele.govde.appendChild(kartTek('uyari', r.ag ? agMsg() : MSG_HATA, { ad: 'Yeniden dene', simge: 'tekrar', tikla: function () { if (canli()) doldur(true); } })); return; }
          agYap(!!r.ag); return;
        }
        sonKapali = false;
        kipAl(r.j);
        if (yasDegisti()) return;
        liste[k] = { sorular: r.j.sorular.filter(gecerliSoru), sayfa: 1, sonraki: !!r.j.sonraki, toplam: sayiMi(r.j.toplam) ? r.j.toplam : null, zaman: Date.now() };
        if (!iskele) iskeleKur();
        kipGoster();
        listeyiYaz();
      });
    }
    doldur(false);
  }

  /* ---------- ayrıntı ---------- */
  function ayrintiEkrani(kap, id, canli) {
    var kok = el('div', { class: 'yigin pano-kok' });
    kap.appendChild(kok);
    function geri() { return ui.dugme('Panoya dön', { sinif: 'kucuk', tur: 'sade', simge: 'oksol', tikla: panoyaDon }); }
    function tek(simge, metin, eylem) { ui.bosalt(kok); kok.appendChild(el('div', { class: 'pano-geri' }, geri())); kok.appendChild(kartTek(simge, metin, eylem)); }
    function yukle() {
      ui.bosalt(kok); kok.appendChild(el('p', { class: 'ikincil', role: 'status' }, 'Yükleniyor…'));
      istekSuz('/soru?id=' + encodeURIComponent(id)).then(function (r) {
        if (!canli()) return;
        if (kapaliMi(r)) { sonKapali = true; ui.bosalt(kok); kok.appendChild(kartTek('konus', MSG_KAPALI)); return; }
        if (r.ag) { tek('uyari', agMsg(), { ad: 'Yeniden dene', simge: 'tekrar', tikla: yukle }); return; }
        if (r.durum === 404) { tek('konus', 'Bu soru artık yok.'); return; }
        var j = r.j;
        if (!j || j.acik !== true || !j.soru || typeof j.soru.baslik !== 'string' || typeof j.soru.metin !== 'string') { tek('uyari', MSG_HATA, { ad: 'Yeniden dene', simge: 'tekrar', tikla: yukle }); return; }
        sonKapali = false;
        kipAl(j);
        if (!yasOnayli()) { CM.ekran.yenile(); return; }
        ciz(j.soru, Array.isArray(j.yanitlar) ? j.yanitlar.filter(function (y) { return y && guvenliId(y.id) && typeof y.metin === 'string'; }) : []);
      });
    }
    function panoyaDon() { if (listedenGeldi && window.history.length > 1) window.history.back(); else CM.ekran.git('pano'); }
    function ciz(s, Y) {
      var E = engelOku(), gizliY = E.yanitlar[s.id] || [];
      if (E.sorular[s.id]) { tek('konus', 'Bu soruyu yazan kişiyi engelledin; o yüzden gizli.'); kok.appendChild(altBilgi(s.id)); return; }
      Y = Y.filter(function (y) { return gizliY.indexOf(y.id) < 0; });
      ui.bosalt(kok);
      kok.appendChild(el('div', { class: 'pano-geri' }, geri()));
      kok.appendChild(el('article', { class: 'kart pano-ayrinti' },
        el('h2', { class: 'pano-d-baslik' }, s.baslik),
        el('p', { class: 'pano-meta' }, el('span', 'Bir öğrenci'), el('span', goreli(s.zaman))),
        el('p', { class: 'pano-metin' }, s.metin),
        el('div', { class: 'pano-eylem' }, sikayetAlani('s' + s.id, s.id), engelDugmesi(s.id, function () { if (canli()) panoyaDon(); }))));
      var yb = el('h3', { class: 'pano-yanit-baslik', tabindex: '-1' }, Y.length ? Y.length + ' yanıt' : gizliY.length ? 'Görünen yanıt yok' : 'Henüz yanıt yok');
      kok.appendChild(yb);
      if (Y.length) {
        kok.appendChild(el('div', { class: 'pano-liste' }, Y.map(function (y) {
          return el('article', { class: 'pano-yanit' },
            el('p', { class: 'pano-metin' }, y.metin),
            el('div', { class: 'pano-yanit-alt' }, el('p', { class: 'pano-meta' }, el('span', 'Bir öğrenci'), el('span', goreli(y.zaman))),
              el('div', { class: 'pano-eylem' }, sikayetAlani('y' + y.id, y.id), engelDugmesi(y.id, function () { if (!canli()) return; var yer = window.scrollY; ciz(s, Y); window.scrollTo(0, yer); var h = kok.querySelector('.pano-yanit-baslik'); if (h) h.focus({ preventScroll: true }); }))));
        })));
      }
      kok.appendChild(yazamaz() ? el('p', { class: 'ikincil' }, yasMsg() || MSG_YAS) : el('div', { class: 'dugmeler' }, ui.dugme('Yanıt yaz', { tur: 'ana', simge: 'kalem', tikla: function () {
        yazAc({ tur: 'yanit', soruId: s.id }).then(function (x) {
          if (!canli() || !x) return;
          if (x.durum === 'kapali') { ui.bosalt(kok); kok.appendChild(kartTek('konus', MSG_KAPALI)); return; }
          if (x.durum === 'yayinda') { if (!x.destek) ui.bildir('Yanıtın yayınlandı.'); yukle(); }
          if (x.durum === 'belirsiz') yukle();
        });
      } })));
      kok.appendChild(altBilgi(s.id));
    }
    yukle();
  }

  /* ---------- 18 yaş kapısı: okumadan önce bir kez ---------- */
  function yasKapisi(kap) {
    var kutu = el('input', { type: 'checkbox', class: 'vd-kutu' }), kural = el('input', { type: 'checkbox', class: 'vd-kutu' });
    kutu.checked = yasOnayli();      // yaşını daha önce onaylayan yalnız kuralları kabul eder
    var devam = ui.dugme('Devam et', { tur: 'ana', tikla: function () { if (!kutu.checked || !kural.checked) return; lsYaz(YAS_AD, String(sunucuYas)); lsYaz(KURAL_AD, '1'); CM.ekran.yenile(); } });
    var ipucu = el('p', { class: 'ikincil' }, 'Devam etmek için iki kutuyu da işaretle.');
    function bak() { devam.disabled = !(kutu.checked && kural.checked); ipucu.hidden = !devam.disabled; }
    bak(); kutu.addEventListener('change', bak); kural.addEventListener('change', bak);
    kap.appendChild(el('section', { class: 'kart pano-kapi', 'aria-label': 'Soru panosuna giriş' },
      el('h2', { class: 'pano-d-baslik' }, 'Girmeden önce'),
      el('p', 'Başka öğrencilerin sorularını okuyabilir, soru sorabilir ve yanıt yazabilirsin. Adın görünmez; herkes “Bir öğrenci” olarak görünür.'),
      el('p', el('b', 'Pano ' + sunucuYas + ' yaş üstü içindir; ' + sunucuYas + ' yaşından küçükler giremez.')),
      el('div', { class: 'pano-kural' }, el('p', { class: 'pano-kural-baslik' }, 'Kurallar'), kuralListesi(),
        el('label', { class: 'vd-onay' }, kutu, el('span', sunucuYas + ' yaşından büyüğüm')),
        el('label', { class: 'vd-onay' }, kural, el('span', 'Kuralları okudum, uyacağım')),
        el('p', { class: 'ikincil' }, el('a', { href: (CM.KOK || '') + 'kullanim/' }, 'Kullanım koşulları'))),
      el('p', { class: 'ikincil' }, 'Bu işaretler bu cihazda durur; yazarken yaş onayın da gider.'),
      ipucu, el('div', { class: 'dugmeler' }, devam),
      el('p', { class: 'ikincil' }, 'Bir gönderi hakkını ihlal ediyorsa: ', hakBaglanti())));
  }

  /* ---------- ekran ---------- */
  function ciz(kap, param) {
    kap.classList.add('pano-ekran');
    var benim = ++cizSayac;
    function canli() { return benim === cizSayac && kap.isConnected; }
    if (!konuSecildi) konu = varsayilanKonu();
    var id = typeof param === 'string' && guvenliId(param) ? param : null;
    if (!id) listedenGeldi = false;
    if (!yasUygun()) {
      kap.appendChild(kartTek('bilgi', yasMsg() || MSG_YAS));
    } else if (!yasOnayli() || !kuralOnayli()) {
      yasKapisi(kap);
    } else if (CM.ag && CM.ag.izin() !== 'evet' && !oturumIzin) {
      kap.appendChild(kartTek('bilgi', 'Veri tasarrufu açık. Pano internetten yüklenir.', { ad: 'Yükle', tur: 'ana', tikla: function () { oturumIzin = true; CM.ekran.yenile(); } }));
    } else if (id) ayrintiEkrani(kap, id, canli);
    else listeEkrani(kap, canli);
    return function () { cizSayac++; kap.classList.remove('pano-ekran'); };
  }

  window.addEventListener('online', function () {
    if (CM.ekran && CM.ekran.aktif() === 'pano' && !ui.pencereAcik() && document.querySelector('.pano-ekran .dv') && !sonKapali) CM.ekran.yenile();
  });

  var kayit = { kod: 'pano', ad: 'Soru panosu', kisaAd: 'Pano', simge: 'konus', sira: 140, grup: 'daha', bolum: 'Paylaşım', ciz: ciz, gizli: !yasUygun() };
  CM.ekran.kaydet(kayit);
  /* Menüde, aramada, kılavuzda ve kısayollarda yalnız 18 yaş üstü profilde görünür (profil sonradan değişirse bir sonraki ekran geçişinde). */
  CM.olay.dinle('ekran', function () {
    var gizle = !yasUygun();
    if (kayit.gizli !== gizle) { kayit.gizli = gizle; CM.ekran.kaydet(kayit); }
  });
  CM.pano = { goreli: goreli, cihazKimlik: cihazKimlik };
})();
