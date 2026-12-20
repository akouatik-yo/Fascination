/* Voyages — Laboratoire : coquille (accueil, navigation, fiche, sons, images, annulation).
   Espace de noms LB. Les modules s'y enregistrent : LB.decors[mode], LB.TYPES, LB.APPAREILS, LB.gestes… */
(function () {
  'use strict';
  var LB = window.LB = window.LB || {};
  LB.decors = LB.decors || {}; LB.TYPES = LB.TYPES || {}; LB.APPAREILS = LB.APPAREILS || {}; LB.mode = null;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  LB.$ = $;
  LB.clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  LB.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* ---------- images (embarquées en URL data dans le fichier autonome, sinon fichiers à côté) ---------- */
  var cacheImg = {};
  LB.imgSrc = function (nom) { var k = 'images/' + nom + '.webp'; return (window.LB_IMG && window.LB_IMG[k]) || k; };
  LB.img = function (nom, quand) {
    if (nom.indexOf('materiel/') === 0 && LB.DESSIN) { var bn = nom.slice(9); if (LB.DESSIN[bn] && !LB.aPhoto(bn)) return LB.dessin(bn); }
    var e = cacheImg[nom]; if (e) { if (quand && !e.complete) e.addEventListener('load', quand); return e; }
    e = cacheImg[nom] = new Image(); e.decoding = 'async'; if (quand) e.addEventListener('load', quand); e.src = LB.imgSrc(nom); return e;
  };
  LB.pret = function (nom) { var e = cacheImg[nom]; return !!(e && e.complete && e.naturalWidth); };

  /* ---------- toast ---------- */
  var tt = 0;
  LB.toast = function (t, ms) { var e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(function () { e.classList.remove('on'); }, ms || 2600); };

  /* ---------- sons (synthétisés ; passent par la sortie commune si elle est là) ---------- */
  var ctx = null, sortie = null, sonOn = true, bruit = null;
  function audio() {
    if (ctx) return ctx;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      var dest = ctx.destination;
      if (window.SORTIE_AUDIO) { try { sortie = window.SORTIE_AUDIO.creer(ctx); sortie.regler({ salle: 'studio', espace: 0.08 }); dest = sortie.entree; } catch (e) { sortie = null; } }
      LB.son._dest = dest;
      var n = ctx.sampleRate * 1.5, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; bruit = b;
    } catch (e) { ctx = null; }
    return ctx;
  }
  function env(g, t0, a, d, v) { g.gain.cancelScheduledValues(t0); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d); }
  LB.son = {
    activer: function (v) { sonOn = v; }, actif: function () { return sonOn; },
    /* jouer('tic'|'pop'|'verse'|'allume'|'sss'|'boum'|'tink'|'bulle'|'zzz', intensité 0..1) */
    jouer: function (nom, v) {
      if (!sonOn) return; var c = audio(); if (!c) return; if (c.state === 'suspended') c.resume(); v = v == null ? 0.5 : v; var t = c.currentTime, o, g, f, s;
      g = c.createGain(); g.connect(LB.son._dest);
      var bruitF = function (type, fr, q, a, d, vol) { s = c.createBufferSource(); s.buffer = bruit; f = c.createBiquadFilter(); f.type = type; f.frequency.value = fr; f.Q.value = q; s.connect(f); f.connect(g); env(g, t, a, d, vol); s.start(t, Math.random()); s.stop(t + a + d + 0.05); };
      var ton = function (fr, fr2, a, d, vol, type) { o = c.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(fr, t); o.frequency.exponentialRampToValueAtTime(fr2, t + a + d); o.connect(g); env(g, t, a, d, vol); o.start(t); o.stop(t + a + d + 0.05); };
      switch (nom) {
        case 'tic': ton(1800, 900, 0.002, 0.05, 0.25 * v, 'triangle'); break;
        case 'tink': ton(3200, 2800, 0.002, 0.25, 0.18 * v); break;
        case 'pop': ton(420, 110, 0.004, 0.12, 0.5 * v); break;
        case 'bulle': ton(300 + Math.random() * 500, 900 + Math.random() * 700, 0.003, 0.07, 0.25 * v); break;
        case 'verse': bruitF('bandpass', 900 + Math.random() * 500, 1.2, 0.04, 0.22, 0.2 * v); break;
        case 'allume': bruitF('lowpass', 500, 0.7, 0.04, 0.5, 0.5 * v); break;
        case 'sss': bruitF('highpass', 3500, 0.7, 0.08, 0.7, 0.2 * v); break;
        case 'boum': bruitF('lowpass', 220, 0.8, 0.005, 0.9, 1.0 * v); ton(90, 30, 0.003, 0.5, 0.9 * v); break;
        case 'zzz': bruitF('bandpass', 2400, 3, 0.01, 0.18, 0.25 * v); ton(110, 90, 0.01, 0.15, 0.2 * v, 'sawtooth'); break;
      }
    }
  };

  /* ---------- annulation : instantané de l'état des objets avant chaque geste ---------- */
  var pile = [];
  LB.annul = {
    noter: function () { if (!LB.scene || !LB.scene.exporter) return; pile.push(LB.scene.exporter()); if (pile.length > 24) pile.shift(); LB.annul.maj(); },
    defaire: function () { var s = pile.pop(); if (s && LB.scene) { LB.scene.importer(s); LB.son.jouer('tic', 0.4); } LB.annul.maj(); },
    vider: function () { pile.length = 0; LB.annul.maj(); },
    maj: function () { var b = $('#b-annuler'); if (b) b.disabled = !pile.length; }
  };

  /* ---------- accueil ---------- */
  var MODES = [
    { id: 'serieux', cls: 's', nom: 'Le laboratoire', sous: 'Paillasse, hotte, verrerie normalisée. Des expériences sérieuses, pas à pas.', img: 'decor/fond-serieux' },
    { id: 'fou', cls: 'f', nom: 'Le labo du savant fou', sous: 'Bobines, alambics tordus, éclairs. Les réactions sans retenue.', img: 'decor/fond-fou' },
    { id: 'maison', cls: 'm', nom: 'À la maison', sous: 'Des expériences à refaire chez toi avec ce qu\'il y a dans la cuisine.', img: 'decor/fond-maison' }
  ];
  function accueil() {
    var h = $('#accueil'); $('#paillasse').hidden = true; h.hidden = false; LB.mode = null;
    h.innerHTML = '<h1>Laboratoire</h1><p class="sous">Verse, chauffe, mélange, observe. Tout se fait du doigt, sur la paillasse.</p><div class="cartes"></div><p class="sous" style="font-size:13px">Les expériences dangereuses n\'existent que dans l\'écran : ne cherche pas à les refaire. Pour la rubrique « À la maison », lis toujours les consignes de sécurité.</p>';
    var g = $('.cartes', h);
    MODES.forEach(function (m) {
      var b = document.createElement('button'); b.className = 'carte ' + m.cls; b.style.backgroundImage = 'url("' + LB.imgSrc(m.img) + '"), linear-gradient(#e8dcc6,#9a7448)';
      b.innerHTML = '<div class="txt"><b>' + m.nom + '</b><span>' + m.sous + '</span></div>'; b.onclick = function () { LB.ouvrir(m.id); }; g.appendChild(b);
    });
  }
  function ouvrir(mode, exp) {
    var m = MODES.filter(function (x) { return x.id === mode; })[0]; LB.mode = mode;
    $('#accueil').hidden = true; $('#paillasse').hidden = false; $('#paillasse .titre').textContent = m.nom;
    LB.annul.vider(); if (LB.scene) LB.scene.ouvrir(mode); LB.son.jouer('tic', 0.3);
    if (exp) LB.guide.lancer(exp); else if (LB.guide) LB.guide.fermer();
    LB.annul.maj();
  }
  LB.accueil = accueil; LB.ouvrir = ouvrir; LB.MODES = MODES;

  /* ---------- fiche (aide + sécurité) ---------- */
  LB.fiche = function (html) { var d = $('#fiche'); d.innerHTML = html + '<p style="text-align:right;margin:12px 0 0"><button class="lb-btn fort" id="f-ok">Fermer</button></p>'; $('#f-ok', d).onclick = function () { d.close(); }; if (!d.open) d.showModal(); };
  function ficheAide() {
    LB.fiche('<h2>Comment ça marche</h2><h4>Prendre et poser</h4>Glisse un objet du bout du doigt. Il s\'aimante sur la paillasse et sur les appareils.<h4>Verser</h4>Amène un flacon au-dessus d\'un récipient : il se cale. Écarte ensuite le doigt sur le côté pour l\'incliner, plus tu inclines, plus ça coule. Un double appui verse une petite dose d\'un coup.<h4>Pipette</h4>Appuie sur la poire, plonge la pipette, relâche : elle aspire. Appuie sur la poire au-dessus d\'un récipient : une goutte tombe.<h4>Spatule</h4>Plonge-la dans un pot de poudre, amène-la au-dessus du récipient et incline-la comme pour verser.<h4>Appareils</h4>Touche un appareil pour le régler : bec, agitateur, balance, centrifugeuse. Pose un récipient dessus pour le chauffer ou l\'agiter.<h4>Les petits plus</h4>Touche un objet pour voir ce qu\'il contient et ses actions (boucher, secouer, vider). La flèche en haut annule le dernier geste.' +
      '<div class="alerte"><b>Sécurité.</b> Dans l\'écran, tu peux tout faire. Dans la vraie vie, pas question de reproduire une réaction marquée « simulation seulement ». Les fiches « À la maison » donnent les consignes : lunettes, aération, ne rien goûter ; si tu es mineur, fais-les avec un adulte.</div>');
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('#b-retour').onclick = accueil; $('#b-fiche').onclick = function () { if (LB.guide && LB.guide.courante()) LB.guide.fiche(); else ficheAide(); };
    $('#b-annuler').onclick = LB.annul.defaire;
    $('#b-son').onclick = function () { var b = this, v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); b.style.opacity = v ? 1 : .45; LB.son.activer(v); };
    LB.aide = ficheAide;
    // Socle commun : écran gardé allumé, plein écran, retour d'Android.
    if (window.SOCLE) {
      SOCLE.veille.garder(); SOCLE.plein.bouton($('#b-plein'));
      SOCLE.retour.ajouter(function () {
        var d = $('#fiche'); if (d && d.open) { d.close(); return true; }
        if (!$('#tiroir').hidden) { $('#tiroir').hidden = true; return true; }
        if (!$('#paillasse').hidden) { accueil(); return true; }
        return false;
      });
    }
  });
})();
