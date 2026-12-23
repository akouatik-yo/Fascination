/* La Lettre dans le sirop · le son : discret, muet au départ, fabriqué à la volée et toujours tiré d'une mesure.
   SI.son.creer(app, { contexte? }) → { actif(), basculer(), jouer(genre, o), continu(genre, o) }
   Genres brefs : 'cran' (la manivelle passe un cran ; force = sa vitesse), 'goutte', 'retour' (un motif est revenu,
   calculé sur la matière), 'verre', 'feuille'.
   Genres continus (à appeler à chaque image, ils s'éteignent seuls) : 'manivelle' (frottement feutré, force = vitesse),
   'courant' (souffle), 'sonde' (note d'une sonde : force = |vorticité|, hauteur 0..1 = sens et valeur).
   Sortie par la brique son/sortie.js (limiteur) quand elle est là. */
(function (SI) {
  'use strict';
  const born = (x, a, b) => Math.max(a, Math.min(b, x == null || !isFinite(x) ? a : x));

  function creer(app, opt) {
    opt = opt || {};
    let ctx = null, sortie = null, bruit = null, actif = false;
    const voix = {};
    let dernierCran = 0;
    function ouvrir() {
      if (ctx) return ctx;
      const C = window.AudioContext || window.webkitAudioContext;
      ctx = opt.contexte || (C ? new C({ latencyHint: 0.08 }) : null);
      if (!ctx) return null;
      sortie = ctx.createGain(); sortie.gain.value = .7;
      sortie.connect(window.SORTIE_AUDIO ? window.SORTIE_AUDIO.creer(ctx, { reglages: { ajustement: -.85 } }).entree : ctx.destination);
      bruit = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = bruit.getChannelData(0), r = SI.noyau.alea(77);
      let lisse = 0;
      for (let i = 0; i < d.length; i++) { const b = r() * 2 - 1; lisse = lisse * .6 + b * .4; d[i] = lisse * 1.6; }
      return ctx;
    }
    const souffle = (type, f, q) => {
      const s = ctx.createBufferSource(); s.buffer = bruit; s.loop = true;
      const filtre = ctx.createBiquadFilter(); filtre.type = type; filtre.frequency.value = f; filtre.Q.value = q;
      s.connect(filtre);
      return { s, filtre };
    };
    function enveloppe(noeud, t, crete, attaque, fin) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(crete, t + attaque); g.gain.exponentialRampToValueAtTime(.0005, t + fin);
      noeud.connect(g); g.connect(sortie);
      return g;
    }
    function ton(f, t, crete, fin, type, vers) {
      const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (vers) o.frequency.exponentialRampToValueAtTime(vers, t + fin * .6);
      enveloppe(o, t, crete, .004, fin); o.start(t); o.stop(t + fin + .05);
    }
    function grain(type, f, q, t, crete, attaque, fin) {
      const n = souffle(type, f, q); enveloppe(n.filtre, t, crete, attaque, fin);
      n.s.start(t, (t * 7.31) % 1.5); n.s.stop(t + fin + .05);
    }
    function jouer(genre, o) {
      if (!actif || !ctx) return;
      o = o || {};
      const t = ctx.currentTime + .005, f = born(o.force == null ? .6 : o.force, 0, 1), h = born(o.hauteur == null ? .5 : o.hauteur, 0, 1);
      if (genre === 'cran') {
        if (t - dernierCran < .035) return;
        dernierCran = t;
        grain('bandpass', 2300 + 900 * f, 7, t, .10 + .12 * f, .001, .035); ton(190 + 60 * f, t, .05 + .05 * f, .05, 'triangle');
      } else if (genre === 'goutte') {
        ton(420 + 420 * h, t, .10 + .10 * f, .16, 'sine', 900 + 700 * h); grain('bandpass', 1500, 2, t, .03, .002, .05);
      } else if (genre === 'retour') {
        [[660, .10], [990, .055], [1320.8, .035], [1776, .015]].forEach(([hz, a], i) => ton(hz, t + i * .045, a * (.6 + .4 * f), 2.6 - i * .35));
      } else if (genre === 'verre') {
        [2093, 3349, 4971].forEach((hz, i) => ton(hz, t, [.05, .025, .012][i], .7 - i * .15));
      } else if (genre === 'feuille') {
        for (let i = 0; i < 6; i++) grain('highpass', 2600 + 500 * ((i * 3) % 4), .7, t + i * .055 + (i % 2) * .012, (.008 + .014 * f) * (1 - i * .1), .02, .11);
      }
    }
    function fabriquerVoix(genre) {
      const g = ctx.createGain(); g.gain.value = 0; g.connect(sortie);
      if (genre === 'sonde') { const o = ctx.createOscillator(); o.type = 'sine'; o.connect(g); o.start(); return { g, o, max: .07 }; }
      const n = souffle(genre === 'courant' ? 'lowpass' : 'bandpass', genre === 'courant' ? 340 : 620, genre === 'courant' ? .4 : 1.1);
      n.filtre.connect(g); n.s.start();
      return { g, filtre: n.filtre, max: genre === 'courant' ? .09 : .13 };
    }
    function continu(genre, o) {
      if (!actif || !ctx) return;
      o = o || {};
      const v = voix[genre] || (voix[genre] = fabriquerVoix(genre)), t = ctx.currentTime, f = born(o.force, 0, 1), h = born(o.hauteur == null ? .5 : o.hauteur, 0, 1);
      v.g.gain.cancelScheduledValues(t);
      v.g.gain.setTargetAtTime(v.max * Math.pow(f, .8), t, .06);
      v.g.gain.setTargetAtTime(0, t + .18, .12);                 // sans nouvel appel, elle s'éteint
      if (v.o) v.o.frequency.setTargetAtTime(220 * Math.pow(2, h * 2), t, .08);
      else if (genre === 'manivelle') v.filtre.frequency.setTargetAtTime(380 + 900 * f, t, .1);
      else v.filtre.frequency.setTargetAtTime(220 + 700 * f * (.5 + h), t, .2);
    }
    /* onglet caché ou application en veille : silence, et rien ne reprend de soi-même avec fracas */
    document.addEventListener('visibilitychange', () => { if (!ctx || opt.contexte) return; if (document.hidden) ctx.suspend(); else if (actif) ctx.resume(); });
    return {
      actif: () => actif,
      basculer() {
        actif = !actif;
        if (actif) { if (!ouvrir()) { actif = false; return false; } if (ctx.resume && !opt.contexte) ctx.resume(); jouer('verre'); }
        else if (ctx) for (const k in voix) { voix[k].g.gain.cancelScheduledValues(ctx.currentTime); voix[k].g.gain.setTargetAtTime(0, ctx.currentTime, .03); }
        if (app && app.toast) app.toast(actif ? 'Son discret : la manivelle, le courant, le retour du motif.' : 'Silence.');
        return actif;
      },
      jouer, continu
    };
  }
  SI.son = { creer };
})(window.SI);
