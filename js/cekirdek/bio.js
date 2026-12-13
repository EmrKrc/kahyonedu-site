/* Kahyon Çalışma Masası · "Parmak izi / yüzle aç" (isteğe bağlı; WebAuthn, cihazın kendi doğrulayıcısı).
   Sunucu yok: kayıt (kimlik + açık anahtar) profil kaydının yanında bu cihazda durur (veri.js → CM.veri.kisi.bioKoy), yedeğe ve eşitlemeye girmez.
   Parmak izi ya da yüz buraya HİÇ gelmez; tanımayı cihaz yapar, bize yalnız imzalı bir yanıt döner. O yanıt burada, yerelde ve eksiksiz doğrulanır:
   tür, soru (challenge), kaynak (origin), rpIdHash, UP + UV bayrakları, kimlik ve imza. Biri tutmazsa masa açılmaz; şifre her zaman yedek olarak kalır.
   Şifre gibi bu da şifreleme DEĞİLDİR; yalnız masayı açan kapıdır.
   CM.bio = { var(), destek() → Promise<bool>, kaydet() → Promise<{id, pk, alg}|{hata}>, iste(kayit) → Promise<{tamam, neden}>, _saf } */
(function () {
  'use strict';
  var g = typeof window !== 'undefined' ? window : globalThis;
  var CM = g.CM = g.CM || {};
  var RP_AD = 'Kahyon Çalışma Masası', SURE = 60000, ES256 = -7, RS256 = -257;

  /* ---------- saf yardımcılar (DOM'suz; denemeleri ayrı çalışır) ---------- */
  function bayt(b) { return b instanceof Uint8Array ? b : (ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : new Uint8Array(b)); }
  function b64uYaz(b) {
    var u = bayt(b), s = '', i;
    for (i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
    return g.btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64uOku(s) {
    s = String(s);
    if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('b64u');
    s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    var h = g.atob(s), u = new Uint8Array(h.length), i;
    for (i = 0; i < h.length; i++) u[i] = h.charCodeAt(i);
    return u;
  }
  function rastgele(n) { var u = new Uint8Array(n); g.crypto.getRandomValues(u); return u; }
  function esitBayt(a, b) {
    if (a.length !== b.length) return false;
    var f = 0, i; for (i = 0; i < a.length; i++) f |= a[i] ^ b[i];
    return f === 0;
  }
  /* ECDSA imzası doğrulayıcıdan DER (SEQUENCE{INTEGER r, INTEGER s}) gelir; WebCrypto ham r||s (2×n bayt) ister. Bozuk yapı → null. */
  function derdenHam(der, n) {
    der = bayt(der); n = n || 32;
    var i = 0, cikti = new Uint8Array(n * 2), k, uz, son;
    function boy() {
      if (i >= der.length) return -1;
      var b = der[i++];
      if (b < 0x80) return b;
      if (b === 0x81 && i < der.length) return der[i++];
      return -1;                                              // P-256 imzasında daha uzun boy olmaz
    }
    if (der[i++] !== 0x30) return null;
    uz = boy(); if (uz < 0 || i + uz !== der.length) return null;
    for (k = 0; k < 2; k++) {
      if (der[i++] !== 0x02) return null;
      uz = boy(); if (uz <= 0 || i + uz > der.length) return null;
      son = i + uz;
      while (i < son - 1 && der[i] === 0) i++;                // baştaki işaret sıfırları
      if (son - i > n) return null;
      cikti.set(der.subarray(i, son), k * n + (n - (son - i)));
      i = son;
    }
    return i === der.length ? cikti : null;
  }
  function kayitGecerli(k) {
    return !!k && typeof k === 'object' && typeof k.id === 'string' && /^[A-Za-z0-9_-]{8,1400}$/.test(k.id) &&
      typeof k.pk === 'string' && /^[A-Za-z0-9_-]{40,2800}$/.test(k.pk) && (k.alg === ES256 || k.alg === RS256);
  }
  function anahtarAl(kayit) {
    var alg = kayit.alg === ES256 ? { name: 'ECDSA', namedCurve: 'P-256' } : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    return g.crypto.subtle.importKey('spki', b64uOku(kayit.pk), alg, false, ['verify']);
  }
  /* Doğrulayıcı yanıtını YERELDE ve EKSİKSİZ doğrular. Hiçbir koşulda hata fırlatmaz.
     kayit: {id, pk, alg} (base64url; alg -7 ES256 | -257 RS256)
     yanit: {rawId, clientDataJSON, authenticatorData, signature} (ArrayBuffer / Uint8Array)
     beklenen: {challenge: base64url, origin, rpId}
     → Promise<{tamam:true} | {tamam:false, neden}> */
  function dogrula(kayit, yanit, beklenen) {
    function yok(n) { return Promise.resolve({ tamam: false, neden: n }); }
    try {
      if (!kayitGecerli(kayit)) return yok('kayit');
      if (!yanit || !beklenen || typeof beklenen.challenge !== 'string' || !beklenen.challenge || !beklenen.origin || !beklenen.rpId) return yok('eksik');
      var cdj = bayt(yanit.clientDataJSON), ad = bayt(yanit.authenticatorData), imza = bayt(yanit.signature);
      if (!esitBayt(bayt(yanit.rawId), b64uOku(kayit.id))) return yok('kimlik');
      var cd = JSON.parse(new g.TextDecoder('utf-8', { fatal: true }).decode(cdj));
      if (!cd || typeof cd !== 'object') return yok('istemci');
      if (cd.type !== 'webauthn.get') return yok('tur');
      if (typeof cd.challenge !== 'string' || cd.challenge !== beklenen.challenge) return yok('soru');
      if (cd.origin !== beklenen.origin) return yok('kaynak');
      if (cd.crossOrigin === true) return yok('kaynak');
      if (ad.length < 37) return yok('veri');
      if (!(ad[32] & 0x01)) return yok('up');
      if (!(ad[32] & 0x04)) return yok('uv');
      var S = g.crypto.subtle;
      return S.digest('SHA-256', new g.TextEncoder().encode(beklenen.rpId)).then(function (h) {
        if (!esitBayt(new Uint8Array(h), ad.subarray(0, 32))) return { tamam: false, neden: 'rp' };
        return Promise.all([anahtarAl(kayit), S.digest('SHA-256', cdj)]).then(function (r) {
          var veri = new Uint8Array(ad.length + 32), ham, alg;
          veri.set(ad, 0); veri.set(new Uint8Array(r[1]), ad.length);
          if (kayit.alg === ES256) { ham = derdenHam(imza, 32); alg = { name: 'ECDSA', hash: 'SHA-256' }; if (!ham) return { tamam: false, neden: 'imza' }; }
          else { ham = imza; alg = { name: 'RSASSA-PKCS1-v1_5' }; }
          return S.verify(alg, r[0], ham, veri).then(function (ok) { return ok === true ? { tamam: true } : { tamam: false, neden: 'imza' }; });
        });
      }).then(null, function () { return { tamam: false, neden: 'hata' }; });
    } catch (e) { return yok('hata'); }
  }

  /* ---------- tarayıcı tarafı ---------- */
  /* Eşzamanlı kaba denetim: kapıdaki düğme için (kayıt zaten varsa). */
  function varMi() {
    try { return !!(g.PublicKeyCredential && g.navigator && g.navigator.credentials && g.navigator.credentials.get && g.crypto && g.crypto.subtle && g.isSecureContext !== false); } catch (e) { return false; }
  }
  /* Ayarlar'daki anahtar için: bu cihazda parmak izi / yüz / Windows Hello hazır mı ve tarayıcı açık anahtarı verebiliyor mu. */
  var destekSoz = null;
  function destek() {
    if (destekSoz) return destekSoz;
    destekSoz = new Promise(function (coz) {
      try {
        if (!varMi() || !g.navigator.credentials.create || typeof g.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') return coz(false);
        var AR = g.AuthenticatorAttestationResponse;
        if (!AR || !AR.prototype || typeof AR.prototype.getPublicKey !== 'function' || typeof AR.prototype.getPublicKeyAlgorithm !== 'function') return coz(false);   // eski tarayıcı: özellik sunulmaz
        g.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().then(function (v) { coz(v === true); }, function () { coz(false); });
      } catch (e) { coz(false); }
    });
    return destekSoz;
  }
  function rpId() { return g.location.hostname; }
  /* Yeni kayıt: cihaz parmak izi / yüz sorar. Kullanıcı kimliği rastgeledir (profil adı ya da kimliği DEĞİL). */
  function kaydet() {
    try {
      return g.navigator.credentials.create({ publicKey: {
        rp: { name: RP_AD, id: rpId() },
        user: { id: rastgele(16), name: 'Kahyon masası', displayName: 'Kahyon masası' },
        challenge: rastgele(32),
        pubKeyCredParams: [{ type: 'public-key', alg: ES256 }, { type: 'public-key', alg: RS256 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
        attestation: 'none', timeout: SURE
      } }).then(function (c) {
        if (!c || !c.response || typeof c.response.getPublicKey !== 'function') return { hata: 'yanit' };
        var pk = c.response.getPublicKey(), alg = c.response.getPublicKeyAlgorithm();
        if (!pk) return { hata: 'anahtar' };
        var kayit = { id: b64uYaz(c.rawId), pk: b64uYaz(pk), alg: alg };
        if (!kayitGecerli(kayit)) return { hata: 'anahtar' };
        return anahtarAl(kayit).then(function () { return kayit; }, function () { return { hata: 'anahtar' }; });   // anahtar burada okunamıyorsa hiç kaydedilmez
      }, function (e) { return { hata: (e && e.name) || 'hata' }; });
    } catch (e) { return Promise.resolve({ hata: 'hata' }); }
  }
  /* Kapıda: cihaz parmak izi / yüz sorar, yanıt yerelde doğrulanır. */
  function iste(kayit) {
    try {
      if (!varMi() || !kayitGecerli(kayit)) return Promise.resolve({ tamam: false, neden: 'destek' });
      var soru = rastgele(32), beklenen = { challenge: b64uYaz(soru), origin: g.location.origin, rpId: rpId() };
      return g.navigator.credentials.get({ publicKey: {
        challenge: soru, allowCredentials: [{ type: 'public-key', id: b64uOku(kayit.id) }],
        userVerification: 'required', rpId: beklenen.rpId, timeout: SURE
      } }).then(function (c) {
        if (!c || !c.response) return { tamam: false, neden: 'yanit' };
        return dogrula(kayit, { rawId: c.rawId, clientDataJSON: c.response.clientDataJSON, authenticatorData: c.response.authenticatorData, signature: c.response.signature }, beklenen);
      }, function (e) { return { tamam: false, neden: (e && e.name) || 'hata' }; });
    } catch (e) { return Promise.resolve({ tamam: false, neden: 'hata' }); }
  }

  CM.bio = { var: varMi, destek: destek, kaydet: kaydet, iste: iste, _saf: { b64uYaz: b64uYaz, b64uOku: b64uOku, derdenHam: derdenHam, kayitGecerli: kayitGecerli, dogrula: dogrula } };
})();
