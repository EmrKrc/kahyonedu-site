/* Kahyon Çalışma Masası · açılış sahnesi (css/acilis.css ile birlikte).
   Tam açılış: masa kurulur → öğrenci gelir → lamba ipi → ışık → dünün sözü silinir, bugününki yazılır → masa açılır.
   Kısa açılış: aynı sahne hızlı kurulur, bugünün sözü doğrudan görünür.
   Her açılış tamdır (~5 sn kurulum, dünün sözü ~1,5 sn, silme + harf harf yazma ~2,5 sn, yazı bitince söz uzunluğuna göre 5–7 sn okuma; toplam ~15 sn).
   Kurulumu yapılmış (eski) kullanıcıda görünür "geç" düğmesi yoktur; yalnız ekran okuyucu/klavye için görünmez atlama düğmesi ve Esc kalır.
   Masayı ilk kez açan (kurulumu yapılmamış) kişide sahnenin başından beri görünür bir "Geç" düğmesi durur (19.12): basınca sahne kısa bir
   geçişle kapanır, bütün zamanlayıcılar durur, sıradaki adım (kısa tur ve kurulum) hemen gelir.
   Yalnız Ayarlar'da "Açılışı kısa göster" açıksa kısa. Azaltılmış harekette sahne son hâliyle sakin durur. */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};
  var SVGNS = 'http://www.w3.org/2000/svg';

  function baslat() {
    return new Promise(function (coz) {
      var o = document.getElementById('acilis');
      if (!o) { document.body.classList.remove('acilista'); return coz(); }
      /* Kendiliğinden güncellemeden sonraki yenilemede açılış oynamaz: öğrenci kaldığı ekrana sessizce döner (13.12). */
      var sessiz = false; try { sessiz = window.sessionStorage.getItem('cm-oto-sessiz') === '1'; window.sessionStorage.removeItem('cm-oto-sessiz'); } catch (e) { /* yok say */ }
      if (!sessiz && CM.esitle && CM.esitle.bekleyenVar && CM.esitle.bekleyenVar()) sessiz = true;   // karekodla gelen beklemez
      if (sessiz || CM.ornekKip) { if (o.parentNode) o.parentNode.removeChild(o); document.body.classList.remove('acilista'); return coz(); }
      var hizli = CM.veri.hizli, bugun = CM.ui.tarih.bugun();
      var az = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      var kisa = !!hizli.al('acilisKisa', false);   // yalnız Ayarlar'daki açık tercih kısaltır; aynı gün yeniden açılış da tam oynar (02.12 kararı)
      var kip = az ? 'sakin' : (kisa ? 'kisa' : 'tam');
      var zamanlar = [], bitti = false;
      function sonra(ms, fn) { var z = setTimeout(function () { if (!bitti) fn(); }, ms); zamanlar.push(z); return z; }
      function tus(e) { if (e.key === 'Escape' && !bitti) bitir(); }
      function bitir() {
        if (bitti) return; bitti = true;
        zamanlar.forEach(clearTimeout);   // setInterval kimlikleri de aynı havuzdadır; hepsi durur
        document.removeEventListener('keydown', tus);
        hizli.koy('sonAcilis', bugun);
        if (gec && document.activeElement === gec) { var ic = document.getElementById('icerik'); if (ic) ic.focus({ preventScroll: true }); }   // klavyeyle "Geç": odak sayfa başına düşmez
        o.classList.add('bitti');
        document.body.classList.remove('acilista');
        setTimeout(function () { if (o.parentNode) o.parentNode.removeChild(o); }, az ? 0 : 1000);
        coz();
      }
      document.body.classList.add('acilista');
      if (CM.sahne) CM.sahne.ekle(o);   // tüm ekranı kaplayan, günün saatine uyan sakin arka plan
      // Güvenlik sınırı: ne olursa olsun (söz dosyası gelmedi, bir hata çıktı) açılış en çok 22 sn sürer, masa açılır.
      sonra(22000, bitir);
      if (kip !== 'tam') o.classList.add(kip);
      var gec = document.getElementById('acGec');
      if (gec) gec.addEventListener('click', bitir);
      document.addEventListener('keydown', tus);
      /* İlk kez gelen (kurulum yapılmamış) kişi: görünür "Geç". Kayıtlar okunmadan karar verilmez; okunamazsa düğme görünmez kalır (eski davranış). */
      if (gec && CM.veri.hazirla) {
        Promise.resolve().then(function () { return CM.veri.hazirla(); }).then(function () {
          if (bitti) return;
          var p = CM.veri.al('profil', null);
          if (p && p.kurulum) return;
          gec.textContent = 'Geç'; gec.setAttribute('aria-label', 'Açılışı geç');
          o.classList.add('yeni');
        }).catch(function () { /* düğme görünmez kalır */ });
      }

      var kutu = document.getElementById('acSozKutu'), q = document.getElementById('acSoz'), kay = document.getElementById('acSozKaynak'), et = document.getElementById('acSozEtiket');
      function sozYaz(s, etiket) {
        q.textContent = s.metin; kay.textContent = CM.soz.kaynakYaz(s); et.textContent = etiket;
        kutu.classList.toggle('ataturk', !!s.ataturk);
      }

      // İmleçler masayı, dizüstünü, kitapları, lambayı, öğrenciyi tek tek getirir; işi bitince süzülüp kaybolur.
      if (kip !== 'sakin') {
        var g = document.getElementById('imlecler');
        if (g) [].forEach.call(o.querySelectorAll('.sahne > svg .dus, .sahne > svg .kapak, .sahne > svg .belir'), function (oge) {
          var b; try { b = oge.getBBox(); } catch (e) { return; }
          if (!b || !b.width) return;
          var d = oge.classList.contains('kapak') ? 1.5 : (parseFloat(oge.style.getPropertyValue('--g')) || 0);
          var p = document.createElementNS(SVGNS, 'path');
          p.setAttribute('d', 'M' + (b.x + b.width / 2).toFixed(1) + ' ' + (b.y + Math.min(b.height / 2, 9)).toFixed(1) + ' l0 14 l4 -4 l3 6 l2 -1 l-3 -6 l5 0z');
          var tasi = oge.classList.contains('dus');
          p.setAttribute('class', tasi ? 'tasi' : 'tik');
          p.style.setProperty('--g', String(tasi ? d : Math.max(0, d - 0.2)));
          g.appendChild(p);
        });
      }

      o.classList.add('oyna');   // CSS sahnesi ancak şimdi başlar (karşılama arkasında önceden oynamasın)

      var sozHazir = (CM.soz ? Promise.resolve().then(function () { return CM.soz.yukle(); }) : Promise.resolve(false)).catch(function () { return false; });

      if (kip === 'sakin') {
        sozHazir.then(function () { var s = CM.soz && CM.soz.gunun(0); if (s && !bitti) { sozYaz(s, 'Bugünün sözü · ' + CM.ui.tarih.trTarih(bugun)); kutu.hidden = false; } });
        if (gec) { try { gec.focus(); } catch (e) { /* yok say */ } }
        sonra(4500, bitir);
        return;
      }
      if (kip === 'kisa') {
        sozHazir.then(function () { var s = CM.soz && CM.soz.gunun(0); if (s && !bitti) { sozYaz(s, 'Bugünün sözü · ' + CM.ui.tarih.trTarih(bugun)); kutu.hidden = false; } });
        sonra(4600, bitir);
        return;
      }

      /* ---- tam açılış ---- */
      function okuma(s) { return Math.max(5000, Math.min(7000, 5000 + (s.metin.length - 60) * 20)); }   // okuma süresi: söz uzadıkça 5 → 7 sn
      function imlec() {
        var s = document.createElementNS(SVGNS, 'svg'), p = document.createElementNS(SVGNS, 'path');
        s.setAttribute('viewBox', '0 0 12 16'); s.setAttribute('class', 'acimlec'); s.setAttribute('aria-hidden', 'true');
        p.setAttribute('d', 'M1 1 l0 13 l3.6 -3.6 l2.6 5.2 l1.8 -0.9 l-2.6 -5.2 l4.6 0z'); p.style.fill = 'var(--ac-yesil, #5CCBA4)'; p.style.stroke = 'var(--ac-zemin, #0f171a)';   // imleç temanın ve seçilen rengin vurgusunu taşır
        p.setAttribute('stroke-width', '1');
        s.appendChild(p); kutu.appendChild(s); return s;
      }
      function git(e, x, y) { e.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }
      function cik(e) { e.classList.add('cik'); e.style.transform += ' translateY(-22px) scale(.15)'; e.style.opacity = 0; setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 1200); }
      function nokta(span, son) {
        var r = span.getClientRects(), k = kutu.getBoundingClientRect(), b = son ? r[r.length - 1] : r[0];
        if (!b) return [0, 0];
        return son ? [b.right - k.left, b.top - k.top + b.height * 0.55] : [b.left - k.left, b.top - k.top + b.height * 0.55];
      }
      sozHazir.then(function () {
        if (bitti) return;
        var S = CM.soz ? CM.soz.gunun(0) : null, D = CM.soz ? CM.soz.gunun(-1) : null;
        var bugunEtiket = 'Bugünün sözü · ' + CM.ui.tarih.trTarih(bugun), dunEtiket = 'Dünün sözü · ' + CM.ui.tarih.trTarih(CM.ui.tarih.ekle(bugun, -1));
        if (!S) { sonra(9000, bitir); return; }                      // söz dosyası yok: sahne oynar, söz kutusu gizli kalır
        if (!D || D.metin === S.metin) {                               // tek söz: değişim yok
          sozYaz(S, bugunEtiket); kutu.hidden = false; sonra(5000 + okuma(S), bitir); return;
        }
        // dünün sözü görünür; imleç seçer, siler; bugünün sözü harf harf yazılır
        while (q.firstChild) q.removeChild(q.firstChild);
        var sp = document.createElement('span'); sp.className = 'acsec'; sp.textContent = D.metin; q.appendChild(sp);
        kay.textContent = CM.soz.kaynakYaz(D); et.textContent = dunEtiket; kutu.classList.toggle('ataturk', !!D.ataturk);
        kutu.hidden = false;
        var A = imlec(), B = imlec(), W = kutu.clientWidth, H = kutu.clientHeight, yazi, caret;
        git(A, -60, H + 40); git(B, W + 40, -40);
        sonra(5900, function () { var p = nokta(sp); A.style.opacity = 1; git(A, p[0], p[1]); });                       // A cümlenin başına gelir
        sonra(6400, function () { var p = nokta(sp, 1); git(A, p[0], p[1]); sp.classList.add('dolu'); });              // sürükleyerek seçer
        sonra(7000, function () { q.classList.add('acgit'); kay.classList.add('gizli-an'); et.classList.add('gizli-an'); git(A, W - 30, H * 0.4); }); // seçili söz kayarak silinir
        sonra(7500, function () {
          q.classList.remove('acgit');
          while (q.firstChild) q.removeChild(q.firstChild);
          yazi = document.createElement('span'); yazi.className = 'acyazi'; caret = document.createElement('i'); caret.className = 'accaret';
          q.appendChild(yazi); q.appendChild(caret);
          kay.textContent = CM.soz.kaynakYaz(S); et.textContent = bugunEtiket; et.classList.remove('gizli-an'); kutu.classList.toggle('ataturk', !!S.ataturk);
          cik(A); B.style.opacity = 1; var p = nokta(caret); git(B, p[0] + 4, p[1]);
        });
        sonra(7700, function () {
          var m = S.metin, i = 0, adim = Math.max(1, Math.ceil(m.length / 83));     // uzun söz de en çok ~2,5 sn'de yazılır
          var z = setInterval(function () {
            if (bitti) { clearInterval(z); return; }
            i = Math.min(m.length, i + adim); yazi.textContent = m.slice(0, i);
            var p = nokta(caret); git(B, p[0] + 4, p[1]);
            if (i >= m.length) {
              clearInterval(z);
              sonra(300, function () { if (caret.parentNode) caret.parentNode.removeChild(caret); kay.classList.remove('gizli-an'); cik(B); sonra(okuma(S), bitir); });
            }
          }, 30);
          zamanlar.push(z);
        });
      }).catch(function () { sonra(4000, bitir); });   // söz/imleç hatası: sahne kısa sürede kapanır
    });
  }

  CM.acilis = { baslat: baslat };
})();
