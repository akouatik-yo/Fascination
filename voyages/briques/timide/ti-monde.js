/* Le diable trop timide — ti-monde.js : la manivelle, le courage, le jeu d'acteur (sans dessin, se joue sous node).
   v = vitesse de la manivelle (tours par seconde). Doux : il s'enhardit. Vite : il a peur. Brutal : il claque.
   La chanson finie tout doucement, s'il ose assez : le bond. Il se souvient (bonds) et ose un peu plus tôt à chaque fois. */
(function (r) {
  'use strict';
  const TI = r.TI = r.TI || {};
  /* notre petite chanson (hauteurs en demi-tons au-dessus de do 5), écrite pour la boîte */
  TI.AIR = [4, 7, 9, 7, 12, 11, 7, 4, 5, 9, 14, 12, 9, 7, 4, 2, 4, 7, 12, 14, 16, 14, 11, 7, 9, 5, 2, 4, -1, 0];
  TI.PAR_NOTE = 1 / 9;                        /* tours de manivelle par note */
  const borne = (v, a, b) => v < a ? a : v > b ? b : v;

  TI.monde = function (souvenir = {}) {
    const bonds = souvenir.bonds || 0, f = Math.min(1, bonds / 6);
    const M = { bonds, f, ev: [], t: 0, v: 0, tours: 0, note: 0, courage: .34 * f, silence: 0, etat: 'cache', te: 0, angle: 0, attend: bonds >= 6 };
    const dit = (k, x) => M.ev.push({ k, x });
    const aller = (e) => { M.etat = e; M.te = 0; dit('etat', e); };
    if (M.attend) { M.etat = 'attend'; M.courage = 1; }
    const LIBRE = (e) => e === 'cache' || e === 'yeux' || e === 'nez' || e === 'tete';
    const palier = () => M.courage > .72 ? 'tete' : M.courage > .45 ? 'nez' : M.courage > .18 ? 'yeux' : 'cache';

    /* d : tours faits depuis le pas précédent */
    M.tourner = (d) => { M.angle += d; M.fait = (M.fait || 0) + Math.abs(d); };
    M.toc = (fort) => {
      if (M.etat === 'attend' || M.etat === 'fier') { dit('rire'); M.te = Math.min(M.te, .3); return; }
      if (M.etat === 'claque' || M.etat === 'bond' || M.etat === 'recule') return;
      if (fort || M.courage > .18) { M.courage = Math.max(.04 * f, M.courage - .3 + .15 * f); aller('claque'); }
      else { dit('couine'); M.courage = Math.max(0, M.courage - .03); }
    };
    M.pas = (dt) => {
      M.t += dt; M.te += dt;
      const d = M.fait || 0; M.fait = 0;
      M.v += (d / dt - M.v) * Math.min(1, dt * 7); if (M.v < .02 && !d) M.v = 0;
      M.silence = M.v > .05 ? 0 : M.silence + dt;
      /* les notes : une à chaque neuvième de tour, au rythme exact du geste */
      M.tours += d; let finie = false;
      while (M.tours >= TI.PAR_NOTE) { M.tours -= TI.PAR_NOTE; dit('note', M.note); M.note++; if (M.note >= TI.AIR.length) { M.note = 0; finie = true; } }
      const peur = .85 + .35 * f, brutal = 1.4 + .5 * f;
      if (LIBRE(M.etat)) {
        if (M.v > brutal && M.courage > .1) { M.courage = .25 * f; aller('claque'); }
        else if (M.v > peur) { M.courage = Math.max(0, M.courage - dt * .5); M.tremble = .5; }
        else if (d > 0 && M.v < .7) M.courage = Math.min(.9, M.courage + d * (.1 + .07 * f));
        /* on s'arrête : il vient voir pourquoi */
        else if (M.silence > .8 && M.silence < 5 && M.courage > .1) M.courage = Math.min(.9, M.courage + dt * .035);
        else if (M.silence > 14) M.courage = Math.max(.34 * f, M.courage - dt * .02);
        if (finie && M.etat !== 'claque') {
          if (M.courage >= .74 - .3 * f && M.v < .55 + .2 * f) aller('elan');
          else if (M.courage >= .5) dit('presque');
        }
        if (LIBRE(M.etat)) { const p = palier(); if (p !== M.etat && M.te > .45) aller(p); }
      } else if (M.etat === 'claque') { if (M.te > 2.2 - f) aller(palier()); }
      else if (M.etat === 'elan') { if (M.te > .7) { M.bonds++; dit('bond'); aller('bond'); } }
      else if (M.etat === 'bond') { if (M.te > 1.1) aller('fier'); }
      else if (M.etat === 'fier') { if (M.te > 3.6) aller('recule'); }
      else if (M.etat === 'recule') { if (M.te > 2.8) { M.courage = .34 * Math.min(1, M.bonds / 6); M.note = 0; aller('cache'); } }
      else if (M.etat === 'attend') {
        /* il nous attendait : la chanson, il la connaît ; vite, il rit au lieu d'avoir peur */
        if (finie) { dit('bond'); aller('bond'); } else if (M.v > 1.4 && M.te > 1.5) { dit('rire'); M.te = 0; }
      }
      M.tremble = Math.max(0, (M.tremble || 0) - dt);
    };
    return M;
  };
})(typeof window !== 'undefined' ? window : globalThis);
