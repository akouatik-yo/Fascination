/* Microcosmes — mc-met.js : le microscope électronique à transmission, une colonne des années 60-70 (cadrans verts, hublot, écran phosphorescent).
   Les électrons traversent une coupe de 70 nm posée sur une grille de cuivre. Vide, haute tension (80/100/120 kV), faisceau (C2), diaphragme d'objectif
   (plus petit = plus de contraste), défocalisation (franges de Fresnel). Trop de faisceau concentré fait bulle la résine. */
(function () {
  'use strict';
  const P = window.MCP, PH = MCOPT.physique;
  const ECRAN_UM = 100000;
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };
  MC.enregistrer('met', {
    nom: 'Microscope \u00E9lectronique \u00E0 transmission', epoque: 'Colonne, ann\u00E9es 1960', couleurs: ['#8d9890', '#3a403c', '#14201a'],
    monter(poste) {
      const S = { vide: 0, pompe: false, ht: false, kv: 100, mag: 3000, c2: .55, ap: 2, def: 0, joy: [0, 0], phos: true, degats: 0, contr: 1.1 };
      const sc = () => poste.scene, champ = () => ECRAN_UM / S.mag, pression = () => 1e5 * Math.pow(1e-9, S.vide);
      const APS = [{ id: '3', etiq: 'Petit', v: .25 }, { id: '2', etiq: 'Moyen', v: .55 }, { id: '1', etiq: 'Grand', v: .95 }];
      const jauge = P.cadran({ min: 1e-4, max: 1e5, log: true, unite: 'Pa', rouge: [1e-4, 1e-3], graduations: 9, taille: 96, matiere: 'creme', etiquette: 'Vide' });
      const pomper = P.touches({ options: [{ id: 'pompe', etiq: 'Pomper' }], valeur: {}, multiple: true, surChange(v) { S.pompe = !!v.pompe; if (S.pompe) MCSON.pompe(true, S.vide); else MCSON.pompe(false); poste.sale(); } });
      const ht = P.touches({ options: [{ id: 'ht', etiq: 'Haute tension', couleur: '#ff4a2e' }], valeur: {}, multiple: true, surChange(v) {
        if (v.ht && S.vide < .9) { poste.note('Fais le vide d\u2019abord : la colonne doit \u00EAtre vide pour que les \u00E9lectrons passent.', 7000); ht.regler({}, true); MCSON.bip(300, .2); return; }
        S.ht = !!v.ht; MCSON.bourdon(S.ht, S.kv / 120); if (S.ht) poste.note('Un cercle vert appara\u00EEt sur l\u2019\u00E9cran : c\u2019est le faisceau. Agrandis-le avec \u00AB Faisceau \u00BB.', 9000); poste.sale(); } });
      const kv = P.touches({ options: [80, 100, 120].map((k) => ({ id: String(k), etiq: k + ' kV' })), valeur: '100', surChange(v) { S.kv = +v; if (S.ht) MCSON.bourdon(true, S.kv / 120); poste.sale(); } });
      const mag = P.molette({ taille: 96, valeur: Math.log10(S.mag), min: Math.log10(500), max: Math.log10(300000), parTour: 1.5, matiere: 'noir', dents: 22, etiquette: 'Grandissement', texte: (v) => '\u00D7' + (Math.round(Math.pow(10, v) / (Math.pow(10, v) > 5000 ? 100 : 10)) * (Math.pow(10, v) > 5000 ? 100 : 10)).toLocaleString('fr-FR'), surChange(v) { S.mag = Math.pow(10, v); poste.sale(); } });
      const c2 = P.molette({ taille: 80, valeur: S.c2, min: 0, max: 1, parTour: 1.2, matiere: 'vert', dents: 18, etiquette: 'Faisceau', texte: (v) => v > .85 ? 'large, faible' : v < .25 ? 'serr\u00E9, intense' : '', surChange(v) { S.c2 = v; poste.sale(); } });
      const def = P.molette({ taille: 80, valeur: 0, min: -1, max: 1, parTour: 1.6, matiere: 'vert', dents: 18, etiquette: 'Mise au point', surChange(v) { S.def = v; poste.sale(); } });
      const con = P.molette({ taille: 62, valeur: S.contr, min: .6, max: 1.8, parTour: 1.4, matiere: 'noir', dents: 20, etiquette: 'Contraste', surChange(v) { S.contr = v; poste.sale(); } });
      const ap = P.touches({ options: APS, valeur: '2', surChange(v) { S.ap = +v; poste.sale(); } });
      const ec = P.touches({ options: [{ id: 'v', etiq: 'Hublot vert' }, { id: 'c', etiq: 'Cam\u00E9ra' }], valeur: 'v', surChange(v) { S.phos = v === 'v'; poste.sale(); } });
      const joy = P.joystick({ taille: 112, matiere: 'noir', etiquette: 'Boule de commande', surMove(x, y) { S.joy = [x, y]; poste.sale(); } });
      const voy = P.voyant({ etiquette: 'r\u00E9sine en danger', couleur: '#ff5a3c' });
      const ecr = P.ecran({});
      poste.rangee(poste.bloc('1 \u00B7 Le vide', jauge, pomper), poste.bloc('2 \u00B7 Haute tension', ht, kv), poste.bloc('\u00C9cran', ec));
      poste.rangee(poste.bloc('Grandissement', mag), poste.bloc('Faisceau et foyer', c2, def));
      poste.rangee(poste.bloc('Diaphragme d\u2019objectif', ap, poste.aide('Plus petit = plus de contraste')), poste.bloc('Image', con));
      poste.rangee(poste.bloc('Platine', joy, voy));
      poste.note('Pompe, haute tension, puis regarde le cercle vert sur l\u2019\u00E9cran.', 12000);
      const ray = () => .16 + S.c2 * 1.05;                       // rayon du faisceau (fraction du rayon de l'écran)
      const dens = () => 2.8 / Math.max(.18, ray() * ray() * 4) * (S.kv / 100);
      function remise() { S.vide = 0; S.pompe = false; S.ht = false; S.degats = 0; MCSON.pompe(false); MCSON.bourdon(false); pomper.regler({}, true); ht.regler({}, true); }
      return {
        S, rond: false, vivants: false, sansBarre: false, cadreVert: true,
        anime() { return S.ht && S.vide >= .9 || S.pompe; },
        pas(dt) {
          if (S.pompe && S.vide < 1) { S.vide = Math.min(1, S.vide + dt / 10); MCSON.pompe(true, S.vide); if (S.vide >= 1) { S.pompe = false; MCSON.pompe(false); pomper.regler({}, true); poste.note('Vide atteint : haute tension.', 6000); } poste.sale(); }
          jauge.regler(Math.max(1e-4, pression()));
          if (Math.hypot(S.joy[0], S.joy[1]) > .03) poste.deplacer(S.joy[0] * champ() * .4 * dt, S.joy[1] * champ() * .4 * dt);
          const on = S.ht && S.vide >= .9;
          if (on) { const d = dens(); if (d > 3.4) { S.degats = Math.min(1, S.degats + dt * (d - 3.4) * .03); if (S.degats > .35 && S.degats - dt * (d - 3.4) * .03 <= .35) poste.note('Attention : le faisceau est trop concentr\u00E9, la r\u00E9sine commence \u00E0 bulle. \u00C9largis le faisceau.', 8000); poste.sale(); } else S.degats = Math.max(0, S.degats - dt * .01); }
          voy.regler(S.degats > .3);
          const P0 = pression();
          ecr.texte(!on ? (S.vide < .9 ? 'COLONNE A L\u2019AIR\n' + (P0 > 1 ? Math.round(P0) : P0.toExponential(0)) + ' Pa' : 'VIDE OK  HT COUPEE') : S.kv + ' kV\nX' + Math.round(S.mag).toLocaleString('fr-FR') + '\nFAISCEAU ' + Math.round(ray() * 100) + ' %');
        },
        reglages() {
          const on = S.ht && S.vide >= .9, d = dens();
          const R = { type: 5, mode: 0, modeNom: 'met', champ: champ(), faisceau: ray(), lampe: 1, ap: APS.find((a) => +a.id === S.ap).v, defoc: S.def, degats: S.degats, phos: S.phos ? 1 : 0, grille: [83, 33], contr: S.contr * (1.25 - S.kv / 400), fond: [.8, .8, .8], rond: 0, hdir: -1 };
          R.lampe = 2.8 * (S.kv / 100);
          if (!on) { R.faisceau = 0; }
          return R;
        },
        dessiner(c, n) {
          const on = S.ht && S.vide >= .9; if (on) return; c.save(); c.fillStyle = '#7dff9acc'; c.font = '700 ' + Math.round(n / 22) + 'px ui-monospace,monospace'; c.textAlign = 'center'; c.fillText(S.vide < .9 ? 'PAS DE VIDE' : 'PAS DE FAISCEAU', n / 2, n * .52); c.restore();
        },
        surScene(s) { remise(); const w = s ? s.niveaux[0].w_um : 10; S.mag = Math.max(500, Math.min(300000, ECRAN_UM / (w * 1.15))); mag.regler(Math.log10(S.mag), true); S.def = .5 * (hash(s ? s.id : 'x') - .5); def.regler(S.def, true); S.c2 = .42; c2.regler(S.c2, true); poste.note('La grille de cuivre est dans la colonne. Pompe, puis haute tension.', 9000); },
        lecture() { return { titre: '\u00D7' + Math.round(S.mag).toLocaleString('fr-FR') + ' \u00B7 ' + S.kv + ' kV', grands: [['Grandissement', '\u00D7' + Math.round(S.mag).toLocaleString('fr-FR') + ' (\u00E9cran de 100 mm)'], ['Champ', PH.texteLongueur(champ())], ['Tension', S.kv + ' kV'], ['Pression', pression() < 1 ? pression().toExponential(1) + ' Pa' : Math.round(pression()) + ' Pa'], ['\u00C9paisseur de la coupe', '70 nm (1\u00A0000 fois plus fin qu\u2019un cheveu)'], ['Plus petit d\u00E9tail', 'environ 0,3 nm']] }; },
        aideAppareil: () => 'Les \u00E9lectrons traversent une coupe si fine (70 nm) qu\u2019elle est presque invisible : les zones qui arr\u00EAtent plus d\u2019\u00E9lectrons paraissent sombres. L\u2019image se forme sur un \u00E9cran qui brille en vert quand les \u00E9lectrons le touchent. La coupe est fixe et morte : rien ne bouge. La grille de cuivre la soutient : on la voit \u00E0 faible grandissement.',
        detruire() { MCSON.pompe(false); MCSON.bourdon(false); },
      };
    },
  });
})();
