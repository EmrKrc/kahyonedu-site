/* Kahyon Çalışma Masası · bildirim zili ve telefona bildirim (Web Push).
   Masa içi: yeni ilan sayısı (İlanlar listesinin eski/yeni farkı), yeni merkezi atama dönemi, profile uyan sayısı. Hepsi bu cihazda hesaplanır.
   Telefona bildirim (varsayılan KAPALI): izin yalnız kullanıcının dokunuşuyla istenir; sunucuya yalnız abonelik adresi, kip ve sessiz saatler gider
   (profil, puan, il gitmez). Sunucu itmeyi yüksüz gönderir; sw.js listeleri kendisi çekip cihazdaki küçük özetle karşılaştırır.
   Cihaz durumu: hızlı ayar `zil` = {gorulen:{ilan:[id…]|null, kadro:'dönem'|null}}, `zilAyar` = {mod, bas, bit}; sw.js için özet Cache Storage "kahyon-bildirim". */
(function () {
  'use strict';
  var CM = window.CM, ui = CM.ui, el = ui.el, V = CM.veri, T = ui.tarih;
  var API = 'https://api.kahyonmasa.com.tr/v1/bildirim';
  var SW_KASA = 'kahyon-bildirim';
  var YENILE_MS = 15 * 60 * 1000;
  var buton = null, rozetEl = null, sonSay = -1, sonYenile = 0;

  function hz(ad, v) { return V.hizli ? V.hizli.al(ad, v) : v; }
  function hzYaz(ad, v) { if (V.hizli) V.hizli.koy(ad, v); }
  function program() { return ((V.al('profil', null) || {}).program || ''); }
  function ilgili() {
    var pr = program();
    if (pr === 'lgs') return false;
    if (pr.indexOf('kpss') === 0 || hz('zilAktif', false)) return true;
    var ip = V.al('ilanProfil', null);
    return !!(ip && Object.keys(ip).length);
  }
  function isaretle() { if (!hz('zilAktif', false)) hzYaz('zilAktif', true); }

  /* ---------- masa içi bildirimler ---------- */
  function gorulen() { var g = hz('zil', null) || {}; var o = g.gorulen || {}; return { ilan: Array.isArray(o.ilan) ? o.ilan : null, kadro: typeof o.kadro === 'string' ? o.kadro : null }; }
  function gorulenYaz(g) { hzYaz('zil', { gorulen: g }); }
  function ilanlar() { var v = CM.ilan && CM.ilan.veri ? CM.ilan.veri() : null; return v && Array.isArray(v.ilanlar) ? v.ilanlar : null; }

  /* → {liste:[{metin, alt, simge, ekran}], say} ; ilk kez görülen liste sessizce başlangıç sayılır. */
  function hesapla() {
    var L = [], say = 0;
    if (!ilgili()) return { liste: L, say: 0 };
    var g = gorulen(), I = ilanlar(), bugun = T.bugun();
    if (I) {
      if (!g.ilan) { g.ilan = I.map(function (i) { return i.id; }); gorulenYaz(g); }
      else {
        var bilinen = {}; g.ilan.forEach(function (x) { bilinen[x] = true; });
        var yeni = I.filter(function (i) { return !bilinen[i.id] && i.tur !== 'iptal ilanı' && i.tur !== 'düzeltme ilanı'; });
        if (yeni.length) {
          var uyan = 0;
          if (CM.ilan && CM.ilan.degerlendir) {
            var p = CM.ilan.profil();
            yeni.forEach(function (i) { try { var d = CM.ilan.degerlendir(i, p, bugun); if (d.sinif === 'aday' && !d.bitti) uyan++; } catch (e) { /* yok say */ } });
          }
          say += yeni.length;
          L.push({ metin: yeni.length + ' yeni kamu ilanı', alt: uyan ? 'Bilgilerine göre ' + uyan + ' tanesi aday olabilirsin diyor.' : 'Açıp şartlarına bak.', simge: 'ilan', ekran: 'ilan' });
        }
      }
    }
    var o = CM.kadro && CM.kadro.ozet ? CM.kadro.ozet() : null;
    if (o && o.gecmis && g.kadro !== o.donem) { g.kadro = o.donem; }   // geçmiş dönem 'yeni' sayılmaz
    if (o && !o.gecmis && g.kadro !== o.donem) {
      say += 1;
      L.push({ metin: 'Yeni merkezi atama listesi: ' + CM.kadro.donemAd(o.donem), alt: o.dolu ? (o.aday ? 'Bilgilerine göre ' + o.aday + ' kadro aday görünüyor; bunlar kesin uygunluk değildir.' : 'Bilgilerine göre aday görünen kadro yok; kararsız olanlara da bak.') : 'Bilgilerini girersen kadrolar sana göre ayrılır.', simge: 'bina', ekran: 'kadro' });
    }
    return { liste: L, say: say };
  }
  function gordu(tur) {
    var g = gorulen(), degisti = false;
    if ((tur === 'ilan' || tur === 'hepsi') && ilanlar()) { g.ilan = ilanlar().map(function (i) { return i.id; }); degisti = true; }
    var o = CM.kadro && CM.kadro.ozet ? CM.kadro.ozet() : null;
    if ((tur === 'kadro' || tur === 'hepsi') && o) { g.kadro = o.donem; degisti = true; }
    if (degisti) gorulenYaz(g);
    rozetGuncelle();
  }

  /* ---------- zil düğmesi ---------- */
  function rozetGuncelle() {
    if (!buton) return;
    var gizli = program() === 'lgs';
    buton.hidden = gizli;
    var h = gizli ? { say: 0 } : hesapla(), n = h.say;
    rozetEl.hidden = n === 0;
    if (n) { ui.bosalt(rozetEl); rozetEl.appendChild(el('span', { class: 'zil-sayi rakam' }, String(n))); rozetEl.appendChild(el('span', { class: 'zil-yeni' }, 'yeni')); }
    buton.setAttribute('aria-label', n ? 'Bildirimler, ' + n + ' yeni' : 'Bildirimler');
    buton.classList.toggle('zil-var', n > 0);
    if (n !== sonSay) {
      var ilk = sonSay < 0; sonSay = n;
      if (!ilk && CM.ekran && CM.ekran.aktif() === 'bugun' && !ui.pencereAcik()) CM.ekran.yenile();   // Bugün'deki küçük kart
    }
  }
  function kur() {
    var ust = document.querySelector('.ust');
    if (!ust || buton) return;
    rozetEl = el('span', { class: 'zil-rozet', hidden: true });
    buton = el('button', { type: 'button', class: 'zil-dugme', 'aria-label': 'Bildirimler', 'aria-haspopup': 'dialog', onclick: ac }, ui.simge('zil'), rozetEl);
    var tema = ust.querySelector('[data-tema-dugme]');
    if (tema) ust.insertBefore(buton, tema); else ust.appendChild(buton);
    rozetGuncelle();
  }

  /* ---------- panel ---------- */
  function ac() {
    var h = hesapla(), govde = el('div', { class: 'yigin zil-panel' });
    var p;
    if (h.liste.length) {
      govde.appendChild(el('div', { class: 'zil-liste' }, h.liste.map(function (x) {
        return ui.satir({ baslik: x.metin, alt: x.alt, simge: x.simge, etiket: x.metin + '. Aç.', tikla: function () { gordu('hepsi'); p.kapat(); CM.ekran.git(x.ekran); } });
      })));
    } else govde.appendChild(el('p', { class: 'ikincil zil-bos' }, ilgili() ? 'Şimdilik yeni bir şey yok.' : 'Kamu ilanlarına ya da merkezi atamaya bakınca yenilikler burada görünür.'));
    govde.appendChild(pushKutu());
    p = ui.pencere({ baslik: 'Bildirimler', icerik: govde, eylemler: [{ ad: 'Kapat', tur: 'ikinci' }] });
    p.bitti.then(function () { gordu('hepsi'); });
  }

  /* ---------- telefona bildirim (Web Push) ---------- */
  function ayarAl() {
    var a = hz('zilAyar', null) || {};
    return { mod: a.mod === 'anlik' || a.mod === 'gunluk' ? a.mod : 'kapali', bas: /^\d\d:\d\d$/.test(a.bas) ? a.bas : '22:00', bit: /^\d\d:\d\d$/.test(a.bit) ? a.bit : '08:00' };
  }
  function ayarYaz(a) { hzYaz('zilAyar', a); }
  function iosMu() { var u = navigator.userAgent || ''; return /iPad|iPhone|iPod/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function androidMi() { return /Android/i.test(navigator.userAgent || ''); }
  function anaEkranda() { return navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches); }
  function desteklenir() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.isSecureContext !== false; }
  function tur() { return iosMu() ? 'ios' : androidMi() ? 'android' : 'diger'; }
  function b64(s) {
    var b = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '=';
    var ik = atob(b), u = new Uint8Array(ik.length), i; for (i = 0; i < ik.length; i++) u[i] = ik.charCodeAt(i); return u;
  }
  function ayniAnahtar(sub, bayt) {
    try {
      var a = sub.options && sub.options.applicationServerKey; if (!a) return true;
      var x = new Uint8Array(a); if (x.length !== bayt.length) return false;
      for (var i = 0; i < x.length; i++) if (x[i] !== bayt[i]) return false; return true;
    } catch (e) { return true; }
  }
  function postJson(yol, govde, kalsin) {
    return fetch(API + yol, { method: 'POST', keepalive: !!kalsin, mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) });
  }
  function izinIste() {
    if (Notification.permission !== 'default') return Promise.resolve(Notification.permission);
    return new Promise(function (coz) {
      var r; try { r = Notification.requestPermission(coz); } catch (e) { coz('denied'); return; }
      if (r && typeof r.then === 'function') r.then(coz, function () { coz('denied'); });
    });
  }
  function hata(kod) { var e = new Error(kod); e.kod = kod; return e; }

  /* Cihazdaki özet: sw.js bunu okur (profil, bilinen ilan numaraları, kip). Kişisel ayrıntı yok: öğrenim, puan, il. */
  function swDurumYaz() {
    if (!window.caches) return Promise.resolve();
    var a = ayarAl(), I = ilanlar(), P = CM.ilan && CM.ilan.profil ? CM.ilan.profil() : {}, o = CM.kadro && CM.kadro.ozet ? CM.kadro.ozet() : null;
    var d = { surum: 1, tur: tur(), mod: a.mod, sessiz: { bas: a.bas, bit: a.bit }, profil: { ogrenim: P.ogrenim || null, puanlar: P.puanlar || {}, iller: P.iller || [] },
      ilanlar: I ? I.map(function (i) { return i.id; }) : null, kadroDonem: o ? o.donem : (hz('zil', null) && hz('zil', null).gorulen ? hz('zil', null).gorulen.kadro : null) };
    return caches.open(SW_KASA).then(function (c) {
      return c.put(new URL('__bildirim/durum', CM.KOK).href, new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } }));
    }).catch(function () { });
  }
  /* Abonelik adresinin kısa izi: sunucuya kayıtlı adres değişmediyse yeniden gönderilmez. */
  function iz(s) { var h = 5381, i; s = String(s || ''); for (i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + '.' + s.length; }
  /* sakin: günlük denetim. Adres sunucudakiyle aynıysa hiçbir şey gönderilmez. */
  function abonelikKur(mod, a, sakin) {
    var ios = iosMu();
    if (ios) mod = 'gunluk';
    return izinIste().then(function (iz) {
      if (iz !== 'granted') throw hata('izin');
      return fetch(API + '/anahtar', { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) {
        if (r.status === 503 || r.status === 404) throw hata('kapali');
        if (!r.ok) throw hata('ag');
        return r.json();
      }, function () { throw hata('ag'); });
    }).then(function (j) {
      if (!j || typeof j.anahtar !== 'string') throw hata('kapali');
      var bayt = b64(j.anahtar);
      return navigator.serviceWorker.ready.then(function (reg) {
        return reg.pushManager.getSubscription().then(function (s) {
          if (s && !ayniAnahtar(s, bayt)) return s.unsubscribe().then(function () { return null; });
          return s;
        }).then(function (s) { return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bayt }); });
      });
    }).then(function (sub) {
      if (sakin && hz('zilIz', '') === iz(sub.endpoint)) return mod;
      return postJson('/abone', { endpoint: sub.endpoint, tur: tur(), mod: mod, sessiz: { bas: a.bas, bit: a.bit } }).then(function (r) {
        if (!r.ok) throw hata('ag');
        hzYaz('zilIz', iz(sub.endpoint));
        return mod;
      }, function () { throw hata('ag'); });
    });
  }
  /* Ayar "açık" ise gerçekten çalışsın (22.12): tarayıcı aboneliği yenileyebilir, sunucu anahtarı değişebilir, izin geri alınabilir, ayar yedekle yeni telefona gelebilir.
     Masa açılınca günde bir kez bakılır; izin yeniden SORULMAZ. İzin yoksa ayar "Kapalı" görünür ve nedeni yazılır. Ayar kapalıyken hiçbir istek gitmez. */
  function denetle() {
    var a = ayarAl(), gun = T.bugun();
    if (a.mod === 'kapali' || program() === 'lgs' || !desteklenir()) return Promise.resolve('bakilmadi');
    if (Notification.permission !== 'granted') {
      a.mod = 'kapali'; ayarYaz(a); hzYaz('zilNeden', 'izin'); hzYaz('zilIz', '');
      return swDurumYaz().then(function () { return 'izin'; });
    }
    if (hz('zilDenet', '') === gun) return Promise.resolve('bugun');
    return abonelikKur(a.mod, a, true).then(function () {
      hzYaz('zilDenet', gun); hzYaz('zilNeden', ''); return 'tamam';
    }, function (e) {
      var k = e && e.kod; if (k !== 'ag' && k !== 'kapali') hzYaz('zilNeden', 'kurulamadi');      // internet yoksa ya da sunucu bakımdaysa sonraki açılışta yeniden denenir
      return k || 'kurulamadi';
    });
  }
  function abonelikKapat() {
    if (!desteklenir()) return Promise.resolve();
    return navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription().then(function (s) {
        if (!s) return;
        var ep = s.endpoint;
        return s.unsubscribe().then(function () { return postJson('/iptal', { endpoint: ep }, true).catch(function () { }); });
      });
    }).catch(function () { });
  }
  /* Masa silinince: önce kayıtlar silinir, bildirim aboneliği ve cihazdaki özet arkadan, en çok 3 saniye beklenerek kapatılır (silme hiç takılmaz). Sonuç hep çözülür. */
  function izSil(yalnizOzet) {
    var ozet = window.caches ? caches.open(SW_KASA).then(function (c) { return c.delete(new URL('__bildirim/durum', CM.KOK).href); }).catch(function () { }) : Promise.resolve();
    return Promise.race([Promise.all([ozet, yalnizOzet ? null : abonelikKapat()]), new Promise(function (c) { setTimeout(c, 3000); })]).then(function () { return true; }, function () { return false; });
  }
  function hataMetni(e) {
    var k = e && e.kod;
    if (k === 'izin') return 'Tarayıcı bildirime izin vermedi. İzni tarayıcının site ayarlarından açabilirsin.';
    if (k === 'kapali') return 'Telefona bildirim şu an kullanılamıyor. Masa her zamanki gibi çalışır; sonra yeniden dene.';
    return 'Bildirim açılamadı. İnternet bağlantını kontrol edip yeniden dene; masa çalışmaya devam eder.';
  }

  function pushKutu() {
    var kok = el('section', { class: 'zil-push', 'aria-label': 'Telefona bildirim' }), durumEl = el('p', { class: 'ikincil', role: 'status', 'aria-live': 'polite' });
    kok.appendChild(el('h3', { class: 'zil-baslik' }, 'Telefona bildirim'));
    var ios = iosMu();
    if (ios && !anaEkranda()) {
      kok.appendChild(ui.neden('iPhone’da bildirim için önce masayı ana ekrana ekle.', 'Bildirim yalnız ana ekrana eklenmiş masada çalışır. Safari’de Paylaş düğmesine dokun, “Ana Ekrana Ekle”yi seç; sonra masayı ana ekrandaki simgeden aç ve buraya yeniden gel.', { ad: 'Nasıl?' }));
      return kok;
    }
    if (!desteklenir()) {
      kok.appendChild(el('p', 'Bu tarayıcı telefona bildirimi desteklemiyor. Yenilikler masa açıkken burada görünür.'));
      return kok;
    }
    var a = ayarAl();
    if (ios && a.mod === 'anlik') a.mod = 'gunluk';
    kok.appendChild(el('p', { class: 'ikincil' }, 'Varsayılan kapalıdır. Açarsan telefona yalnız “yeni bir şey var” haberi gelir. Adın, puanın ve kayıtların gitmez; yalnız bildirim adresin, cihaz türün, seçimin ve sessiz saatlerin gider.'));
    var secenekler = [{ deger: 'kapali', ad: 'Kapalı' }]; if (!ios) secenekler.push({ deger: 'anlik', ad: 'Anlık' }); secenekler.push({ deger: 'gunluk', ad: 'Günlük özet' });
    var bas = ui.girdi({ tur: 'time', deger: a.bas, 'aria-label': 'Sessiz saatler başlangıcı' }), bit = ui.girdi({ tur: 'time', deger: a.bit, 'aria-label': 'Sessiz saatler bitişi' });
    var mesgul = false;
    function yaz(m, kotu) { durumEl.textContent = m; durumEl.classList.toggle('zil-hata', !!kotu); }
    function uygula(mod) {
      if (mesgul) return; mesgul = true;
      var yeni = ayarAl(); yeni.bas = bas.value || '22:00'; yeni.bit = bit.value || '08:00';
      if (mod === 'kapali') {
        yaz('Kapatılıyor…');
        abonelikKapat().then(function () { yeni.mod = 'kapali'; ayarYaz(yeni); hzYaz('zilIz', ''); hzYaz('zilNeden', ''); swDurumYaz(); yaz('Telefona bildirim kapalı.'); mesgul = false; });
        return;
      }
      yaz('Açılıyor…');
      abonelikKur(mod, yeni).then(function (m) {
        yeni.mod = m; ayarYaz(yeni); hzYaz('zilDenet', T.bugun()); hzYaz('zilNeden', ''); isaretle(); swDurumYaz();
        yaz(m === 'anlik' ? 'Açık: yeni bir şey olunca haber gelir.' : 'Açık: günde bir kez haber gelir.' + (ios ? ' (iPhone’da günlük özet kullanılır.)' : ''));
      }, function (e) {
        var onceki = ayarAl(); sec.koy(onceki.mod === 'anlik' && ios ? 'gunluk' : onceki.mod);
        yaz(hataMetni(e), true);
      }).then(function () { mesgul = false; });
    }
    var sec = ui.cipSecim({ etiket: 'Telefona bildirim kipi', secenekler: secenekler, secili: a.mod, degisti: function (v) { uygula(v || 'kapali'); } });
    kok.appendChild(sec);
    var sessiz = el('div', { class: 'form-izgara zil-sessiz' }, ui.alan('Sessiz saatler: başlangıç', bas), ui.alan('Bitiş', bit));
    function sessizDegisti() { var y = ayarAl(); y.bas = bas.value || '22:00'; y.bit = bit.value || '08:00'; ayarYaz(y); if (y.mod !== 'kapali' && !mesgul) uygula(y.mod); }
    bas.addEventListener('change', sessizDegisti); bit.addEventListener('change', sessizDegisti);
    kok.appendChild(sessiz);
    kok.appendChild(durumEl);
    var neden = hz('zilNeden', '');
    if (neden === 'kurulamadi' && a.mod !== 'kapali') yaz('Bildirim bu cihazda yeniden kurulamadı; haber gelmeyebilir. “Kapalı”yı seçip yeniden aç.', true);
    if (neden === 'izin' && a.mod === 'kapali') yaz('Bu cihazda bildirim izni olmadığı için kapandı. Haber almak istersen yeniden seç.', true);
    if (Notification.permission === 'denied') yaz('Bu site için bildirim tarayıcıda engelli. Açmak için tarayıcının site ayarlarından izin ver.', true);
    return kok;
  }

  /* Ayarlar sayfası için kart */
  function ayarKart() {
    if (program() === 'lgs') return null;
    return el('section', { class: 'kart', id: 'bolum-bildirim', 'aria-label': 'Bildirimler' }, ui.baslik('zil', 'Bildirimler'), pushKutu());
  }
  /* Bugün ekranı için küçük kart: yalnız yeni bir şey varsa */
  function bugunKart() {
    var h = hesapla(); if (!h.say) return null;
    return el('section', { class: 'kart zil-bugun', 'aria-label': 'Yeni olanlar' },
      ui.baslik('zil', h.say + ' yeni'),
      el('ul', { class: 'madde-liste' }, h.liste.map(function (x) { return el('li', x.metin); })),
      el('div', { class: 'dugmeler' }, ui.dugme('Bildirimlere bak', { tur: 'ikinci', simge: 'zil', tikla: ac })));
  }

  /* ---------- arka planda tazeleme ---------- */
  function tazele() {
    if (document.hidden || !ilgili()) return;
    if (Date.now() - sonYenile < YENILE_MS - 5000) return;
    sonYenile = Date.now();
    var is = [];
    if (CM.ilan && CM.ilan.arkaYenile) is.push(CM.ilan.arkaYenile().catch(function () { }));
    if (CM.kadro) is.push((CM.kadro.veri() || CM.kadro.durum() === 'yok' ? CM.kadro.tazele(true) : CM.kadro.yukle()).catch(function () { }));
    Promise.all(is).then(function () { rozetGuncelle(); if (ayarAl().mod !== 'kapali') swDurumYaz(); });
  }

  function baslat() {
    kur();
    if (CM.olay) CM.olay.dinle('ekran', function (kod) {
      if (kod === 'ilan' || kod === 'kadro') { isaretle(); gordu(kod); }
      if (!buton) kur(); else rozetGuncelle();
    });
    setTimeout(tazele, 4000);
    setInterval(tazele, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tazele(); });
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data; if (d && d.tur === 'git' && /^(kadro|ilan|bugun)$/.test(d.ekran) && CM.ekran.var(d.ekran)) CM.ekran.git(d.ekran);
    });
    if (ayarAl().mod !== 'kapali') setTimeout(function () { denetle().then(swDurumYaz, function () { }); }, 6000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', baslat); else baslat();

  CM.zil = { hesapla: hesapla, ac: ac, bugunKart: bugunKart, ayarKart: ayarKart, pushKutu: pushKutu, gordu: gordu, izSil: izSil, denetle: denetle };
})();
