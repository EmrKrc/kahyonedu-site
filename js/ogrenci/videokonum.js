/* Kahyon Çalışma Masası · CM.videoKonum — "hangi videoda, hangi dakikada kaldım" (13.12).
   SAF işlevler (DOM'suz, ağsız; Node denemesiyle sınanır) + gömülü oynatıcıyı dinleyen küçük izleyici.
   Kayıt: videoKonum[<YouTube video kimliği>]   = {sn, sure, z, bitti?}
          videoKonum['liste:' + <liste kimliği>] = {vid, sira, say?, sn, sure, z, bitti?}   (sira 0'dan başlar)
   sn = kalınan saniye · sure = videonun süresi (bilinmiyorsa 0) · z = ISO zaman (eşitlemede yeni olan kazanır).
   Konum, DIŞ BETİK YÜKLENMEDEN okunur: youtube-nocookie.com oynatıcısı (enablejsapi=1) kendi durumunu postMessage ile bildirir.
   Yalnız o kökenden ve o çerçeveden gelen iletiler okunur; bozuk ya da bilinmeyen ileti sessizce atlanır.
   Oynatıcı ileti göndermezse özellik kendiliğinden devre dışı kalır, video yine oynar. */
(function () {
  'use strict';
  var g = typeof window !== 'undefined' ? window : globalThis;
  var CM = g.CM = g.CM || {};
  var KOK = 'https://www.youtube-nocookie.com';
  var EN_AZ = 5, BITIS_PAY = 15, ARALIK = 10000;
  var ID = /^[A-Za-z0-9_-]{11}$/, LISTE = /^[A-Za-z0-9_-]{10,64}$/;

  function sayi(x) { return typeof x === 'number' && isFinite(x) && x >= 0 ? x : null; }
  function iki(n) { return (n < 10 ? '0' : '') + n; }

  /* 754 → "12:34" · 3723 → "1:02:03" */
  function sureYaz(sn) {
    sn = Math.max(0, Math.floor(+sn || 0));
    var sa = Math.floor(sn / 3600), dk = Math.floor((sn % 3600) / 60), s = sn % 60;
    return sa ? sa + ':' + iki(dk) + ':' + iki(s) : dk + ':' + iki(s);
  }
  /* Bulunma eki, son okunan sayıya göre: 12:34'te · 12:30'da · 12:40'ta · 12:50'de */
  var BIRLER = ['', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da'];
  var ONLAR = ['da', 'da', 'de', 'da', 'ta', 'de'];              // 00 sıfır · 10 on · 20 yirmi · 30 otuz · 40 kırk · 50 elli
  function ek(sn) {
    var s = Math.max(0, Math.floor(+sn || 0)) % 60;
    return s % 10 ? BIRLER[s % 10] : ONLAR[s / 10];
  }
  function kaldinYaz(sn) { return sureYaz(sn) + '’' + ek(sn) + ' kaldın'; }

  /* Video bitmiş sayılır mı? Süre bilinmiyorsa hayır. Çok kısa videoda pay sürenin onda biridir. */
  function bittiMi(sn, sure) {
    sn = sayi(sn); sure = sayi(sure);
    if (sn === null || !sure) return false;
    return sn >= sure - Math.min(BITIS_PAY, sure / 10);
  }
  /* Kayıt biçimi; saklanmaya değmezse null (5 saniyeden kısa ve bitmemiş). */
  function kayitYap(b) {
    var sn = sayi(b && b.sn), sure = sayi(b && b.sure) || 0;
    if (sn === null) return null;
    sn = Math.floor(sn); sure = Math.floor(sure);
    if (sure && sn > sure) sn = sure;
    var bitti = !!b.bitti || bittiMi(sn, sure);
    if (sn < EN_AZ && !bitti && !b.elle) return null;
    var k = { sn: sn, sure: sure, z: typeof b.z === 'string' && b.z ? b.z : new Date().toISOString() };
    if (bitti) k.bitti = true;
    if (typeof b.vid === 'string' && ID.test(b.vid)) k.vid = b.vid;
    if (sayi(b.sira) !== null) k.sira = Math.floor(b.sira);
    if (sayi(b.say)) k.say = Math.floor(b.say);
    return k;
  }
  /* Saklanan değeri (sayı ya da nesne) güvenle oku → {sn, sure, z, bitti, vid, sira, say} ya da null */
  function oku(x) {
    if (typeof x === 'number') x = { sn: x };
    if (!x || typeof x !== 'object' || sayi(x.sn) === null) return null;
    return {
      sn: Math.floor(x.sn), sure: Math.floor(sayi(x.sure) || 0), z: typeof x.z === 'string' ? x.z : '', bitti: !!x.bitti,
      vid: typeof x.vid === 'string' && ID.test(x.vid) ? x.vid : null, sira: sayi(x.sira) !== null ? Math.floor(x.sira) : null, say: sayi(x.say) ? Math.floor(x.say) : null
    };
  }
  /* Sürdürürken kaçıncı saniyeden: bitmiş video baştan başlar. */
  function baslangic(k) { k = oku(k); return !k || k.bitti || k.sn < EN_AZ ? 0 : k.sn; }
  function oran(k) { k = oku(k); return !k ? 0 : (k.bitti ? 1 : (k.sure ? Math.min(1, k.sn / k.sure) : 0)); }
  /* Kart etiketi: "12:34’te kaldın" · "İzlendi" · liste: "3. videoda, 12:34’te kaldın" · yoksa null */
  function etiket(k) {
    k = oku(k); if (!k) return null;
    if (k.sira !== null) {
      if (k.bitti) return (k.sira + 1) + '. videoyu bitirdin';
      return (k.sira + 1) + '. videoda' + (k.sn >= EN_AZ ? ', ' + kaldinYaz(k.sn) : ' kaldın');
    }
    if (k.bitti) return 'İzlendi';
    return k.sn >= EN_AZ ? kaldinYaz(k.sn) : null;
  }
  /* Eşitleme: iki cihazın konumu çakışırsa yeni yazılan (z) kazanır; z yoksa ya da eşitse büyük saniye. → 'l' | 'r' */
  function sec(l, r) {
    var a = oku(l), c = oku(r);
    if (!a || !c) return a ? 'l' : (c ? 'r' : 'l');
    if (a.z && c.z && a.z !== c.z) return c.z > a.z ? 'r' : 'l';
    return c.sn > a.sn ? 'r' : 'l';
  }

  /* Gömülü oynatıcı adresi. yt = {id, liste}; s = {sn, vid, koken} (vid: listede kalınan video) → adres ya da null */
  function gomAdresi(yt, s) {
    s = s || {};
    if (!yt || (!yt.id && !yt.liste)) return null;
    if (yt.id && !ID.test(yt.id)) return null;
    if (yt.liste && !LISTE.test(yt.liste)) return null;
    var sn = Math.max(0, Math.floor(+s.sn || 0)), vid = yt.id || (s.vid && ID.test(s.vid) ? s.vid : null);
    var p = ['rel=0', 'enablejsapi=1'];
    if (s.koken && /^https?:\/\/[^\/?#]+$/.test(s.koken)) p.push('origin=' + encodeURIComponent(s.koken));
    if (vid) { if (sn) p.push('start=' + sn); if (yt.liste) p.push('list=' + yt.liste); return KOK + '/embed/' + vid + '?' + p.join('&'); }
    p.push('list=' + yt.liste);
    return KOK + '/embed/videoseries?' + p.join('&');
  }

  /* Oynatıcıdan gelen ham ileti → {currentTime?, duration?, playerState?, vid?, sira?, say?} ya da null (tanınmayan). */
  function iletiCoz(ham) {
    var j = ham;
    if (typeof ham === 'string') {
      if (ham.length > 200000 || ham.charAt(0) !== '{') return null;
      try { j = JSON.parse(ham); } catch (e) { return null; }
    }
    if (!j || typeof j !== 'object' || (j.event !== 'infoDelivery' && j.event !== 'initialDelivery')) return null;
    var i = j.info; if (!i || typeof i !== 'object') return null;
    var o = {}, bos = true;
    if (sayi(i.currentTime) !== null) { o.currentTime = i.currentTime; bos = false; }
    if (sayi(i.duration) !== null) { o.duration = i.duration; bos = false; }
    if (typeof i.playerState === 'number' && i.playerState >= -1 && i.playerState <= 5) { o.playerState = i.playerState; bos = false; }
    if (i.videoData && typeof i.videoData === 'object' && typeof i.videoData.video_id === 'string' && ID.test(i.videoData.video_id)) { o.vid = i.videoData.video_id; bos = false; }
    if (typeof i.playlistIndex === 'number' && i.playlistIndex >= 0 && i.playlistIndex < 5000) { o.sira = Math.floor(i.playlistIndex); bos = false; }
    if (Array.isArray(i.playlist) && i.playlist.length) { o.say = i.playlist.length; bos = false; }
    return bos ? null : o;
  }

  /* Oynatıcı durumu (bellekte). ilerlet(durum, ileti, simdiMs) → {onceki: listede önceki videonun son konumu|null, kaydet: hemen yazılsın mı} */
  function durumYeni() { return { vid: null, sn: null, ilk: null, oynadi: false, sure: 0, sira: null, say: null, oynuyor: false, kirli: false, aldi: false, oynamaMs: 0, sonMs: 0 }; }
  function ilerlet(d, i, simdi) {
    var cikti = { onceki: null, kaydet: false };
    if (!i) return cikti;
    d.aldi = true;
    if (d.oynuyor && d.sonMs && simdi > d.sonMs) d.oynamaMs += Math.min(simdi - d.sonMs, 5000);
    d.sonMs = simdi;
    if (i.vid && d.vid && i.vid !== d.vid) {
      /* listede sıradaki videoya geçildi: öncekinin son konumu ayrıca yazılır, sayaç sıfırlanır */
      if (d.kirli && d.sn !== null) cikti.onceki = { vid: d.vid, sn: d.sn, sure: d.sure };
      d.sn = null; d.ilk = null; d.oynadi = false; d.sure = 0; d.kirli = false;
    }
    if (i.vid) d.vid = i.vid;
    if (i.sira !== undefined) d.sira = i.sira;
    if (i.say !== undefined) d.say = i.say;
    if (i.duration !== undefined && i.duration > 0) d.sure = i.duration;
    if (i.currentTime !== undefined && i.currentTime !== d.sn) {
      /* Açılıştaki konum yeniden yazılmaz (başka cihazın daha yeni kaydını ezmesin): konum en az 1 sn oynayınca "değişti" sayılır. */
      if (d.sn === null) d.ilk = i.currentTime;
      else if (!d.oynadi && Math.abs(i.currentTime - d.ilk) >= 1) d.oynadi = true;
      d.sn = i.currentTime;
      if (d.oynadi) d.kirli = true;
    }
    if (i.playerState !== undefined) {
      var once = d.oynuyor;
      d.oynuyor = i.playerState === 1;
      if (i.playerState === 0 && d.sure) { d.sn = d.sure; d.oynadi = true; d.kirli = true; }
      if (once && !d.oynuyor || i.playerState === 0) cikti.kaydet = true;       // duraklatıldı ya da bitti
    }
    return cikti;
  }

  CM.videoKonum = {
    KOK: KOK, EN_AZ: EN_AZ, ARALIK: ARALIK,
    sureYaz: sureYaz, ek: ek, kaldinYaz: kaldinYaz, bittiMi: bittiMi, kayitYap: kayitYap, oku: oku, baslangic: baslangic, oran: oran, etiket: etiket, sec: sec,
    gomAdresi: gomAdresi, iletiCoz: iletiCoz, durumYeni: durumYeni, ilerlet: ilerlet
  };
})();
