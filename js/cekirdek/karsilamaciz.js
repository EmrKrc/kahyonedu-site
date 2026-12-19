/* Masadayım · tanıtım alt sayfalarının başlık çizimleri (19.12). TEMBEL yüklenir (karsilama.js › cizYukle); açılışta istenmez.
   Hepsi süs (aria-hidden): yazı yok, kişi yok, marka yok. Çizim dili Odam ve ana sahneyle aynı: duvar + zemin, ışık sol üstten (pencere),
   gölgeler sağ alta; koyu temada pencere gecedir, ışık masa lambasından gelir. Renk sınıfları (q* dolgu, w* çizgi) css/karsilama.css'te.
   CM.karsilamaCiz(kod) → SVG metni (360×240). kod: sinav · ogrenci · yetiskin · veli · ogretmen · yonetici · soz */
(function () {
  'use strict';
  var CM = window.CM = window.CM || {};

  /* lx, ly: gece ışığının (lamba) merkezi */
  function tanim(lx, ly) {
    return '<defs><linearGradient id="kcG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7DB5E6"/><stop offset="1" stop-color="#D3E8F8"/></linearGradient>'
      + '<linearGradient id="kcU" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF" stop-opacity=".45"/><stop offset="1" stop-color="#FFF" stop-opacity="0"/></linearGradient>'
      + '<radialGradient id="kcH"><stop offset="0" stop-color="#FFDF9E" stop-opacity=".5"/><stop offset=".45" stop-color="#FFDF9E" stop-opacity=".2"/><stop offset="1" stop-color="#FFDF9E" stop-opacity="0"/></radialGradient>'
      + '<linearGradient id="kcL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE9B0" stop-opacity=".5"/><stop offset="1" stop-color="#FFE9B0" stop-opacity="0"/></linearGradient>'
      + '<radialGradient id="kcN" gradientUnits="userSpaceOnUse" cx="' + lx + '" cy="' + ly + '" r="300"><stop offset="0" stop-color="#0B1026" stop-opacity="0"/><stop offset=".3" stop-color="#0B1026" stop-opacity=".1"/><stop offset="1" stop-color="#0B1026" stop-opacity=".4"/></radialGradient></defs>';
  }
  function oda(y) {
    return '<rect class="qd" width="360" height="' + y + '"/><rect class="qe" y="' + (y - 5) + '" width="360" height="6"/><rect class="qy" y="' + (y + 1) + '" width="360" height="' + (239 - y) + '"/>'
      + '<path class="wz" d="M0 ' + (y + 20) + ' H360 M0 ' + (y + 42) + ' H360 M64 ' + (y + 1) + ' v19 M238 ' + (y + 1) + ' v19 M150 ' + (y + 20) + ' v22 M316 ' + (y + 20) + ' v22"/>';
  }
  function pencere(x, y, w, h) {
    var cx = x + w / 2, cy = y + h / 2, gx = x + w * 0.27, gy = y + h * 0.3;
    return '<path class="qu" d="M' + (x + w + 6) + ' ' + (y - 6) + ' l' + (h * 1.5) + ' ' + (h * 2.2) + ' h-' + (w * 1.7) + ' L' + (x - 6) + ' ' + (y + h + 10) + 'Z" fill="url(#kcU)"/>'
      + '<rect class="qg" x="' + (x - 4) + '" y="' + (y + h + 10) + '" width="' + (w + 16) + '" height="5" rx="2.5"/>'
      + '<rect class="q2" x="' + (x - 6) + '" y="' + (y - 6) + '" width="' + (w + 12) + '" height="' + (h + 12) + '" rx="4"/>'
      + '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="url(#kcG)"/>'
      + '<circle cx="' + gx + '" cy="' + gy + '" r="7" fill="#FFD66B"/>'
      + '<path d="M' + (x + w * 0.56) + ' ' + (y + h * 0.5) + ' a5 5 0 0 1 9 -4 a7 7 0 0 1 12 3 a4.5 4.5 0 0 1 1 8 h-22 a4 4 0 0 1 0 -7z" fill="#FFF" opacity=".9"/>'
      + '<rect class="qw" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"/>'
      + '<g class="ql" fill="#EDE6C8"><circle cx="' + gx + '" cy="' + gy + '" r="6.5"/><circle cx="' + (x + w * 0.7) + '" cy="' + (y + h * 0.22) + '" r="1.2"/><circle cx="' + (x + w * 0.86) + '" cy="' + (y + h * 0.7) + '" r="1"/><circle cx="' + (x + w * 0.14) + '" cy="' + (y + h * 0.78) + '" r="1"/></g>'
      + '<path class="q1" d="M' + (cx - 1.5) + ' ' + y + ' h3 v' + h + ' h-3z M' + x + ' ' + (cy - 1.5) + ' h' + w + ' v3 h-' + w + 'z"/>'
      + '<rect class="q1" x="' + (x - 10) + '" y="' + (y + h + 4) + '" width="' + (w + 20) + '" height="6" rx="2.5"/>';
  }
  /* masa: üst tabla hafif yukarıdan görünür (arka kenar 140, ön kenar 164); ayaklar zemine (234) iner */
  function masa(x, w) {
    return '<ellipse class="qg" cx="' + (x + w / 2 + 6) + '" cy="234" rx="' + (w / 2) + '" ry="4"/>'
      + '<rect class="q3" x="' + (x + 10) + '" y="172" width="8" height="62"/><rect class="q3" x="' + (x + w - 18) + '" y="172" width="8" height="62"/>'
      + '<path class="q1" d="M' + (x + 16) + ' 140 H' + (x + w - 16) + ' L' + (x + w) + ' 164 H' + x + 'Z"/><rect class="q2" x="' + x + '" y="164" width="' + w + '" height="10" rx="2"/>';
  }
  /* masa lambası: (x,y) tabanın ortası; başlık sola bakar. Işığı yalnız koyu temada yanar */
  function lamba(x, y) {
    return '<g class="ql"><circle cx="' + (x - 22) + '" cy="' + (y - 44) + '" r="96" fill="url(#kcH)"/><path d="M' + (x - 33) + ' ' + (y - 55) + ' l20 6 l26 49 h-92z" fill="url(#kcL)"/></g>'
      + '<ellipse class="qg" cx="' + (x + 4) + '" cy="' + (y + 1) + '" rx="14" ry="2.5"/><rect class="qn" x="' + (x - 11) + '" y="' + (y - 5) + '" width="22" height="5" rx="2.5"/>'
      + '<path class="wn" d="M' + x + ' ' + (y - 5) + ' v-38 l-14 -16" stroke-width="3"/><circle class="qk" cx="' + x + '" cy="' + (y - 43) + '" r="2.2"/>'
      + '<path class="qn" d="M' + (x - 29) + ' ' + (y - 70) + ' l24 5 l-6 15 l-23 -6z"/><path d="M' + (x - 33) + ' ' + (y - 55) + ' l20 5.5 q-10 6 -20 -5.5z" fill="#FFE39A"/>';
  }
  /* saksı: (x,y) alt orta, s ölçek */
  function saksi(x, y, s) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path class="qb" d="M0 -30 C-18 -44 -20 -66 -12 -82 C0 -68 4 -48 0 -30Z M0 -30 C2 -54 14 -70 30 -74 C30 -54 18 -38 0 -30Z M0 -30 C-6 -48 -2 -72 6 -88 C14 -70 12 -46 0 -30Z"/><path class="qf" d="M-17 -34 h34 v6 h-3 l-4 28 h-20 l-4 -28 h-3z"/></g>';
  }
  /* ince belli bardakta çay: (x,y) tabağın ortası */
  function cay(x, y) {
    return '<g transform="translate(' + x + ' ' + y + ')"><ellipse class="qk" rx="9" ry="2.2"/><path d="M-4.5 -13 q.5 4 2 5.5 q-2 2 -1 7 h7 q1 -5 -1 -7 q1.5 -1.5 2 -5.5z" fill="#B4532A"/><path class="wk" d="M-5 -17 q0 7 2.5 9.5 q-2 2 -1 7 h7 q1 -5 -1 -7 q2.5 -2.5 2.5 -9.5z" stroke-width="1.3"/></g>';
  }
  function gece() { return '<rect class="qo" width="360" height="240" fill="url(#kcN)"/>'; }
  /* ekran (telefon/tablet): temanın panel renkleriyle; koyu temada kendi ışığıyla okunur */
  var EKRAN = 'style="fill:var(--sh-panel);stroke:var(--sh-ana)" stroke-width="2.5"', YESIL = 'style="fill:var(--sh-yesil)"', SARI = 'style="fill:var(--sh-sari)"';
  var YILDIZ = 'l2.6 6.4 l6.9 .5 l-5.3 4.4 l1.7 6.7 l-5.9 -3.7 l-5.9 3.7 l1.7 -6.7 l-5.3 -4.4 l6.9 -.5z';

  var SAHNE = {
    /* Sınavlar: duvar takviminde sınav günü işaretli; masada optik form, soru kitapçığı, kalem ve saat */
    sinav: function () {
      var g = '', r, c;
      for (r = 0; r < 4; r++) for (c = 0; c < 6; c++) g += '<rect class="' + (r === 0 || (r === 1 && c < 3) ? 'qh' : 'qj') + '" x="' + (161 + c * 11.6) + '" y="' + (52 + r * 15) + '" width="7" height="7" rx="2"/>';
      return tanim(274, 100) + oda(186) + pencere(26, 28, 70, 56)
        + '<rect class="qg" x="154" y="27" width="88" height="96" rx="5"/><rect class="qk" x="150" y="22" width="88" height="96" rx="5"/><path class="qn" d="M150 27 q0 -5 5 -5 h78 q5 0 5 5 v15 h-88z"/><path class="wk" d="M172 17 v10 M216 17 v10" stroke-width="3"/>'
        + g + '<rect class="qf" x="195" y="96" width="8.2" height="8.2" rx="2.5"/><circle class="wf" cx="199.1" cy="100.1" r="9" stroke-width="2"/>'
        + masa(36, 288)
        // masa saati
        + '<ellipse class="qg" cx="78" cy="147" rx="15" ry="2.5"/><path class="w3" d="M66 144 l-3 3 M86 144 l3 3" stroke-width="3"/><circle class="q2" cx="76" cy="130" r="16"/><circle class="qk" cx="76" cy="130" r="12"/><path class="wm" d="M76 130 V121 M76 130 l6 4" stroke-width="2"/><circle class="qf" cx="76" cy="130" r="1.8"/>'
        // optik form: işaretlenen şıklar dolu
        + '<path class="qg" d="M116 147 h62 l6 14 h-72z"/><path class="qk" d="M114 145 h62 l5 14 h-70z"/>'
        + '<g class="qj"><ellipse cx="124" cy="149" rx="2.6" ry="1.5"/><ellipse cx="140" cy="149" rx="2.6" ry="1.5"/><ellipse cx="148" cy="149" rx="2.6" ry="1.5"/><ellipse cx="164" cy="149" rx="2.6" ry="1.5"/><ellipse cx="123" cy="154.5" rx="2.7" ry="1.6"/><ellipse cx="131.5" cy="154.5" rx="2.7" ry="1.6"/><ellipse cx="148.5" cy="154.5" rx="2.7" ry="1.6"/><ellipse cx="165.5" cy="154.5" rx="2.7" ry="1.6"/></g>'
        + '<g class="qn"><ellipse cx="132" cy="149" rx="2.6" ry="1.5"/><ellipse cx="156" cy="149" rx="2.6" ry="1.5"/><ellipse cx="140" cy="154.5" rx="2.7" ry="1.6"/><ellipse cx="157" cy="154.5" rx="2.7" ry="1.6"/></g>'
        // soru kitapçığı + kalem + silgi
        + '<path class="qg" d="M198 146 h46 l6 16 h-54z"/><path class="qh" d="M196 144 h46 l5 16 h-54z"/><path class="qk" d="M199 143 h43 l4.5 14 h-50z"/><path class="wj" d="M204 147 h32 M203 151 h36 M202 155 h28" stroke-width="1.5"/>'
        + '<path class="wv" d="M182 160 L214 163" stroke-width="3.5"/><path class="wm" d="M214 163 l5 .5" stroke-width="2.5"/><rect class="qf" x="254" y="155" width="11" height="6" rx="2"/>'
        + lamba(296, 152) + gece();
    },
    /* Öğrenci: yol küçük basamaklara bölünmüş (duvardaki basamak çizelgesi), masada açık defterde tiklenen işler */
    ogrenci: function () {
      return tanim(274, 100) + oda(186) + pencere(26, 28, 70, 56)
        + '<rect class="qg" x="150" y="29" width="100" height="90" rx="4"/><rect class="qk" x="146" y="24" width="100" height="90" rx="4"/><circle class="qf" cx="196" cy="30" r="3"/>'
        + '<rect class="qh" x="158" y="92" width="17" height="12" rx="2"/><rect class="qh" x="179" y="80" width="17" height="24" rx="2"/><rect class="qn" x="200" y="68" width="17" height="36" rx="2" opacity=".7"/><rect class="qn" x="221" y="56" width="17" height="48" rx="2"/>'
        + '<path class="wf" d="M166 85 L187 73 L208 61 L226 50" stroke-width="2" stroke-dasharray=".1 5.5"/><path ' + SARI + ' d="M229.5 34 ' + YILDIZ + '"/>'
        + masa(36, 288)
        // kalemlik
        + '<ellipse class="qg" cx="84" cy="150" rx="11" ry="2.5"/><path class="wf" d="M76 132 l-3 -13" stroke-width="3"/><path class="wn" d="M81 132 l1 -16" stroke-width="3"/><path class="w3" d="M86 132 l5 -12" stroke-width="3"/><path class="qv" d="M71 130 h20 l-2 19 h-16z"/>'
        // açık defter: solda yazılanlar, sağda tiklenen üç küçük adım
        + '<path class="qg" d="M112 147 h98 l8 16 h-112z"/><path class="qk" d="M112 144 h46 l-1 16 h-51z M160 144 h46 l7 16 h-54z"/><path class="wj" d="M159 144 l-1.5 16 M118 148 h34 M117 152 h30 M116 156 h36 M175 148 h26 M176 152 h22 M177 156 h28" stroke-width="1.5"/>'
        + '<path class="wb" d="M165 147.5 l1.5 1.5 l3 -3 M166 151.5 l1.5 1.5 l3 -3" stroke-width="1.8"/><rect class="wj" x="167" y="154.5" width="4" height="3" rx="1" stroke-width="1.2"/>'
        + '<path class="wf" d="M222 161 L248 151" stroke-width="3.5"/><path class="wm" d="M248 151 l4 -1.5" stroke-width="2.5"/>'
        // kitaplar
        + '<rect class="qn" x="226" y="134" width="40" height="8" rx="2"/><rect class="qk" x="260" y="135.5" width="6" height="5"/><rect class="qf" x="230" y="126" width="34" height="8" rx="2"/><rect class="qk" x="258" y="127.5" width="6" height="5"/>'
        + lamba(298, 152) + gece();
    },
    /* Yetişkin: iş (çanta), ev (çocuğun resmi, çay) ve sınav (açık kitap) aynı masada; duvarda saat */
    yetiskin: function () {
      return tanim(274, 100) + oda(186) + pencere(26, 28, 70, 56)
        + '<circle class="qg" cx="156" cy="66" r="28"/><circle class="q2" cx="152" cy="62" r="28"/><circle class="qk" cx="152" cy="62" r="22.5"/><path class="wj" d="M152 43 v4 M152 77 v4 M133 62 h4 M167 62 h4" stroke-width="2"/><path class="wm" d="M152 62 V47 M152 62 l10 6" stroke-width="2.5"/><circle class="qf" cx="152" cy="62" r="2.5"/>'
        // çocuğun resmi (ev + güneş), raptiyeyle
        + '<g transform="translate(-30 -8) rotate(5 262 62)"><rect class="qg" x="240" y="41" width="50" height="46" rx="2"/><rect class="qk" x="237" y="37" width="50" height="46" rx="2"/><path class="wf" d="M250 74 v-14 l10 -9 l10 9 v14z M258 74 v-7 h5 v7" stroke-width="2"/><circle ' + SARI + ' cx="277" cy="48" r="4"/><path class="wb" d="M240 78 q10 -5 20 0 t22 -1" stroke-width="2"/><circle class="qn" cx="262" cy="40" r="2.5"/></g>'
        + masa(36, 288)
        // açık kitap
        + '<path class="qg" d="M96 148 h104 l8 16 h-118z"/><path class="qh" d="M96 145 h102 l7 17 h-115z"/><path class="qk" d="M100 143.5 h46 l-1 16 h-50z M148 143.5 h46 l6 16 h-54z"/><path class="wj" d="M147 143.5 l-1.5 16 M106 147.5 h34 M105 151.5 h30 M104 155.5 h36 M153 147.5 h36 M154 151.5 h30 M155 155.5 h38" stroke-width="1.5"/><path class="qf" d="M176 143.5 h5 l2 19 l-3.5 -3 l-3 3.5z"/>'
        // ince belli bardakta çay
        + '<ellipse class="qg" cx="238" cy="158" rx="14" ry="3"/><ellipse class="qk" cx="234" cy="156.5" rx="13" ry="3"/><path class="wj" d="M230 128 q-3 -5 0 -9 M237 127 q3 -5 0 -9" stroke-width="1.5"/><path d="M227.5 138 q.5 5 3 7 q-3 3 -1.5 10 h10 q1.5 -7 -1.5 -10 q2.5 -2 3 -7z" fill="#B4532A"/><path class="wk" d="M227 133 q0 9 3.5 12 q-3 3 -1.5 10 h10 q1.5 -7 -1.5 -10 q3.5 -3 3.5 -12z" stroke-width="1.5"/>'
        + lamba(298, 152)
        // iş çantası
        + '<ellipse class="qg" cx="96" cy="234" rx="34" ry="4"/><path class="wm" d="M76 198 v-6 q0 -4 4 -4 h14 q4 0 4 4 v6" stroke-width="3"/><rect class="qf" x="58" y="197" width="60" height="37" rx="5"/><path class="w3" d="M58 211 h60" stroke-width="2"/><rect class="qk" x="84" y="207" width="8" height="8" rx="2"/>'
        + gece();
    },
    /* Veli: oturma odası; sehpada telefonda haftalık özet (çubuklar) ve iki çay: konuşmaya davet */
    veli: function () {
      return tanim(214, 70) + oda(190) + pencere(26, 26, 64, 52)
        // tablo
        + '<rect class="qg" x="113" y="34" width="60" height="44" rx="3"/><rect class="q2" x="110" y="30" width="60" height="44" rx="3"/><rect class="qk" x="115" y="35" width="50" height="34"/><path class="qh" d="M115 69 l14 -18 l10 10 l8 -8 l18 16z"/><circle ' + SARI + ' cx="152" cy="44" r="4"/>'
        // ayaklı lamba (ışığı koyu temada)
        + '<g class="ql"><circle cx="214" cy="84" r="100" fill="url(#kcH)"/><path d="M200 78 h28 l34 112 h-96z" fill="url(#kcL)"/></g><ellipse class="qg" cx="218" cy="207" rx="16" ry="3"/><path class="w3" d="M214 78 V204" stroke-width="3.5"/><rect class="q3" x="202" y="202" width="24" height="5" rx="2.5"/><path class="qf" d="M203 50 h22 l7 28 h-36z"/>'
        // kanepe
        + '<ellipse class="qg" cx="126" cy="213" rx="94" ry="5"/><rect class="q3" x="52" y="200" width="8" height="12" rx="2"/><rect class="q3" x="184" y="200" width="8" height="12" rx="2"/>'
        + '<rect class="qn" x="46" y="106" width="152" height="70" rx="18"/><rect class="qh" x="60" y="148" width="60" height="34" rx="9"/><rect class="qh" x="124" y="148" width="60" height="34" rx="9"/>'
        + '<rect class="qn" x="34" y="136" width="28" height="68" rx="12"/><rect class="qn" x="182" y="136" width="28" height="68" rx="12"/><rect class="qn" x="42" y="178" width="160" height="26" rx="9"/>'
        + '<rect class="qf" x="68" y="122" width="30" height="30" rx="7" transform="rotate(-12 83 137)"/>'
        // sehpa: telefon (haftalık özet) + iki çay
        + '<ellipse class="qg" cx="286" cy="232" rx="50" ry="4"/><rect class="q3" x="246" y="198" width="6" height="34"/><rect class="q3" x="312" y="198" width="6" height="34"/><rect class="q2" x="238" y="192" width="88" height="8" rx="3"/><rect class="q1" x="234" y="188" width="96" height="6" rx="3"/>'
        + '<rect ' + EKRAN + ' x="262" y="112" width="44" height="76" rx="8"/><rect ' + YESIL + ' x="270" y="122" width="18" height="4" rx="2"/>'
        + '<g ' + YESIL + '><rect x="270" y="158" width="4" height="12" rx="1.5"/><rect x="276.5" y="150" width="4" height="20" rx="1.5"/><rect x="283" y="154" width="4" height="16" rx="1.5"/><rect x="289.5" y="144" width="4" height="26" rx="1.5"/><rect x="296" y="149" width="4" height="21" rx="1.5"/></g>'
        + '<path d="M284 131 q-4 -4 -7 0 q-2 4 7 10 q9 -6 7 -10 q-3 -4 -7 0z" ' + SARI + '/><rect ' + YESIL + ' x="270" y="175" width="28" height="3" rx="1.5" opacity=".5"/>'
        + cay(246, 187) + cay(320, 187)
        + gece();
    },
    /* Öğretmen: tahtada sınıfın gidişatı (tebeşir), masada tablette öğrencilerin paylaştığı özetler tek tabloda */
    ogretmen: function () {
      return tanim(270, 100) + oda(190)
        + '<rect class="qg" x="52" y="24" width="210" height="118" rx="4"/><rect class="q2" x="46" y="18" width="210" height="118" rx="4"/><rect class="qm" x="53" y="25" width="196" height="104" rx="2"/>'
        + '<g opacity=".85"><path class="wk" d="M66 42 h50 M66 58 h38 M66 72 h44 M190 112 h52 M196 112 v-20 h10 v20 M211 112 v-34 h10 v34 M226 112 v-48 h10 v48" stroke-width="2.5"/><path class="wk" d="M194 82 L234 48 m-9 0 h9 v9" stroke-width="2" stroke-dasharray="5 4"/></g>'
        + '<rect class="q1" x="46" y="134" width="210" height="6" rx="2"/><rect class="qk" x="60" y="130" width="16" height="4" rx="2"/><rect class="qf" x="82" y="130" width="12" height="4" rx="2"/>'
        + masa(36, 288)
        // fincan
        + '<ellipse class="qg" cx="80" cy="160" rx="12" ry="2.5"/><path class="wk" d="M83 148 q8 1 0 8" stroke-width="2.5"/><path class="qk" d="M66 144 h18 l-2 15 h-14z"/><path class="wj" d="M72 139 q-3 -4 0 -8 M78 139 q3 -4 0 -8" stroke-width="1.5"/>'
        // tablet (ayaklı): her satır bir öğrencinin özeti
        + '<ellipse class="qg" cx="150" cy="159" rx="48" ry="3.5"/><path class="q3" d="M132 158 l8 -14 h10 l-6 14z"/><rect ' + EKRAN + ' x="102" y="92" width="92" height="64" rx="7"/>'
        + '<g ' + YESIL + '><circle cx="115" cy="106" r="4"/><rect x="124" y="103.5" width="52" height="5" rx="2.5"/><circle cx="115" cy="124" r="4" opacity=".6"/><rect x="124" y="121.5" width="34" height="5" rx="2.5" opacity=".6"/><circle cx="115" cy="142" r="4" opacity=".8"/><rect x="124" y="139.5" width="44" height="5" rx="2.5" opacity=".8"/></g>'
        // defter yığını
        + '<path class="qg" d="M208 150 h52 l5 10 h-60z"/><rect class="qn" x="206" y="146" width="52" height="7" rx="2"/><rect class="qf" x="209" y="139" width="48" height="7" rx="2"/><rect class="qh" x="205" y="132" width="50" height="7" rx="2"/><path class="wk" d="M214 149.5 h12 M217 142.5 h12" stroke-width="2"/>'
        + lamba(298, 152) + gece();
    },
    /* Okul: okul binası, bahçe ağacı ve girişteki duyuru panosu (karekodlu tanıtım kâğıdı) */
    yonetici: function () {
      var p = '', i;
      for (i = 0; i < 4; i++) p += '<rect class="qh" x="' + [86, 124, 212, 250][i] + '" y="86" width="24" height="28" rx="2"/><path class="wk" d="M' + ([86, 124, 212, 250][i] + 12) + ' 86 v28 M' + [86, 124, 212, 250][i] + ' 100 h24" stroke-width="1.5"/>';
      return tanim(180, 150) + '<rect width="360" height="190" fill="url(#kcG)"/><circle cx="46" cy="38" r="13" fill="#FFD66B"/>'
        + '<path d="M246 40 a7 7 0 0 1 13 -5 a10 10 0 0 1 18 4 a6.5 6.5 0 0 1 2 12 h-32 a5.5 5.5 0 0 1 -1 -11z M108 30 a5 5 0 0 1 9 -3.5 a7 7 0 0 1 13 3 a4.5 4.5 0 0 1 1 8.5 h-23 a4 4 0 0 1 0 -8z" fill="#FFF" opacity=".9"/>'
        + '<rect class="qw" width="360" height="190"/><g class="ql" fill="#EDE6C8"><circle cx="46" cy="38" r="12"/><circle cx="150" cy="22" r="1.3"/><circle cx="318" cy="70" r="1.2"/><circle cx="206" cy="14" r="1"/></g>'
        + '<rect class="qb" y="186" width="360" height="54"/><path class="q1" d="M160 190 h40 l26 50 h-92z"/>'
        // bina: gölge yan sağda
        + '<path class="qg" d="M290 76 l14 12 v98 h-14z"/><rect class="qk" x="70" y="72" width="220" height="114"/><rect class="qj" x="70" y="72" width="220" height="5"/>'
        + '<path class="qf" d="M62 74 H298 L284 52 H76Z"/><path class="qk" d="M146 74 L180 40 L214 74Z"/><path class="qf" d="M138 76 L180 32 L222 76 h-11 L180 46 L149 76Z"/><circle class="qh" cx="180" cy="62" r="7"/>'
        + p + '<rect class="qh" x="86" y="136" width="24" height="28" rx="2"/><rect class="qh" x="250" y="136" width="24" height="28" rx="2"/><path class="wk" d="M98 136 v28 M86 150 h24 M262 136 v28 M250 150 h24" stroke-width="1.5"/>'
        + '<g class="ql" fill="#FFD98A"><rect x="124" y="86" width="24" height="28" rx="2"/><rect x="250" y="136" width="24" height="28" rx="2"/><circle cx="180" cy="62" r="7"/></g>'
        // kapı ve basamaklar
        + '<rect class="q2" x="150" y="118" width="60" height="8" rx="2"/><path class="qn" d="M158 186 v-44 q0 -10 10 -10 h24 q10 0 10 10 v44z"/><path class="wk" d="M180 132 v54" stroke-width="1.5"/><circle class="qk" cx="175" cy="162" r="2"/><circle class="qk" cx="185" cy="162" r="2"/>'
        + '<rect class="qj" x="150" y="184" width="60" height="5" rx="1"/><rect class="qj" x="144" y="189" width="72" height="5" rx="1"/>'
        // ağaç
        + '<ellipse class="qg" cx="48" cy="198" rx="30" ry="4"/><rect class="q3" x="30" y="140" width="8" height="58" rx="2"/><circle class="qb" cx="20" cy="136" r="17"/><circle class="qb" cx="50" cy="138" r="16"/><circle class="qb" cx="34" cy="116" r="26"/><circle cx="26" cy="108" r="12" fill="#FFF" opacity=".1"/>'
        // duyuru panosu
        + '<ellipse class="qg" cx="326" cy="222" rx="28" ry="3.5"/><path class="w3" d="M306 170 v52 M338 170 v52" stroke-width="4"/><rect class="q2" x="296" y="136" width="52" height="44" rx="3"/><rect class="qk" x="302" y="142" width="40" height="32" rx="1"/>'
        + '<path class="qm" d="M306 146 h5 v5 h-5z M315 146 h3 v3 h-3z M306 155 h3 v3 h-3z M312 152 h6 v6 h-6z M306 160 h5 v3 h-5z"/><path class="wj" d="M323 148 h14 M323 153 h12 M323 158 h14 M306 168 h30" stroke-width="1.8"/>'
        + gece();
    },
    /* Sözümüz: duvarda çerçeveli, imzalı ve mühürlü söz; masada kapalı defter ve anahtarı (kayıtlar öğrencinin) */
    soz: function () {
      return tanim(274, 100) + oda(186) + pencere(26, 28, 70, 56)
        + '<rect class="qg" x="150" y="25" width="92" height="106" rx="3"/><rect class="q2" x="146" y="20" width="92" height="106" rx="3"/><rect class="qk" x="153" y="27" width="78" height="92"/>'
        + '<path class="wn" d="M172 41 h40" stroke-width="3.5"/><path class="wj" d="M163 54 h58 M163 63 h58 M163 72 h58 M163 81 h36" stroke-width="2"/><path class="wm" d="M163 103 q4 -9 8 0 t8 -1 t8 -3" stroke-width="1.8"/>'
        + '<path class="qf" d="M206 108 l-4 16 l6.5 -4 l5.5 5 l-1 -17z"/><circle class="qf" cx="211" cy="101" r="10"/><circle class="wk" cx="211" cy="101" r="6" stroke-width="1.5"/>'
        + masa(36, 288) + saksi(80, 150, 0.42)
        // kapalı defter (lastikli) ve anahtar
        + '<path class="qg" d="M124 147 h66 l8 16 h-78z"/><path class="qn" d="M122 144 h64 l7 16 h-76z"/><path class="qk" d="M117 160 h76 l.5 3 h-77z"/><path class="wf" d="M172 144 l6 16" stroke-width="2.5"/><path class="qk" d="M134 148 h24 l1.5 5 h-27z"/>'
        + '<ellipse class="qg" cx="232" cy="158" rx="16" ry="2.5"/><ellipse class="wf" cx="218" cy="154" rx="6.5" ry="3.5" stroke-width="3"/><path class="wf" d="M224 154.5 l22 1.5 M240 156 v3.5 M245 156.5 v3" stroke-width="3"/>'
        + lamba(298, 152) + gece();
    }
  };
  CM.karsilamaCiz = function (kod) {
    return SAHNE[kod] ? '<svg class="ks-ciz" viewBox="0 0 360 240" focusable="false" aria-hidden="true">' + SAHNE[kod]() + '</svg>' : '';
  };
})();
