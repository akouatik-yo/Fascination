/* Microcosmes — mc-meb.js : le microscope électronique à balayage, une console des années 60-70 (cadrans, poussoirs orange, écran vert).
   Il faut faire le vide (pompe), allumer la haute tension, puis régler le foyer et le stigmateur. Un faisceau d'électrons balaie l'objet ligne par ligne ;
   l'image est en gris (les couleurs sont ajoutées). Un objet non métallisé se charge (bandes claires) ; trop longtemps au même endroit, le faisceau laisse un carré sombre. */
(function () {
  'use strict';
  const P = window.MCP, PH = MCOPT.physique;
  const ECRAN_UM = 120000;                 // largeur de l'image à l'écran : 120 mm
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };
  MC.enregistrer('meb', {
    nom: 'Microscope \u00E9lectronique \u00E0 balayage', epoque: 'Console, ann\u00E9es 1970', couleurs: ['#a29c86', '#4a473b', '#1b1a15'],
    monter(poste) {
      const S = { vide: 0, pompe: false, ht: false, kv: 10, mag: 40, foc: .5, fin: 0, foc0: .5, st: [0, 0], st0: [0, 0], bright: 0, contr: 1.15, det: 'SE', vitesse: 'tv', incl: 0, rot: 0, joy: [0, 0], fausse: false, immobile: 0, k: [], scan: 0, dernierCentre: [0, 0] };
      const sc = () => poste.scene;
      const champ = () => ECRAN_UM / S.mag;
      const pression = () => 1e5 * Math.pow(1e-8, S.vide);
      // ---- pièces ----
      const jauge = P.cadran({ min: 1e-3, max: 1e5, log: true, unite: 'Pa', rouge: [1e-3, 1e-2], graduations: 8, taille: 96, matiere: 'creme', etiquette: 'Vide' });
      const pomper = P.touches({ options: [{ id: 'pompe', etiq: 'Pomper' }], valeur: {}, multiple: true, surChange(v) { S.pompe = !!v.pompe; if (S.pompe) { MCSON.pompe(true, S.vide); if (S.ht && S.vide < .9) { S.ht = false; } } else MCSON.pompe(false); poste.sale(); } });
      const ht = P.touches({ options: [{ id: 'ht', etiq: 'Haute tension', couleur: '#ff4a2e' }], valeur: {}, multiple: true, surChange(v) {
        if (v.ht && S.vide < .9) { poste.note('Il faut faire le vide d\u2019abord : sinon les \u00E9lectrons heurtent les mol\u00E9cules d\u2019air.', 7000); ht.regler({}, true); MCSON.bip(300, .2); return; }
        S.ht = !!v.ht; MCSON.bourdon(S.ht, S.kv / 20); if (S.ht) { poste.note('L\u2019image appara\u00EEt : tourne le foyer jusqu\u2019\u00E0 ce qu\u2019elle soit nette.', 8000); } poste.sale(); } });
      const kv = P.touches({ options: [5, 10, 15, 20].map((k) => ({ id: String(k), etiq: k + ' kV' })), valeur: '10', surChange(v) { S.kv = +v; if (S.ht) MCSON.bourdon(true, S.kv / 20); poste.sale(); } });
      const det = P.touches({ options: [{ id: 'SE', etiq: 'SE', sous: '\u00E9lectrons secondaires : le relief' }, { id: 'BSE', etiq: 'BSE', sous: '\u00E9lectrons r\u00E9tro-diffus\u00E9s : la composition' }], valeur: 'SE', surChange(v) { S.det = v; poste.sale(); } });
      const fausse = P.touches({ options: [{ id: 'c', etiq: 'Couleurs ajout\u00E9es', sous: 'Le microscope voit en gris : les couleurs sont invent\u00E9es apr\u00E8s coup' }], valeur: {}, multiple: true, surChange(v) { S.fausse = !!v.c; poste.sale(); } });
      const vit = P.touches({ options: [{ id: 'tv', etiq: 'Rapide' }, { id: 'photo', etiq: 'Lent (photo)' }], valeur: 'tv', surChange(v) { S.vitesse = v; S.scan = 0; if (v === 'photo') poste.note('Balayage lent : l\u2019image se dessine ligne apr\u00E8s ligne, plus propre mais plus longue.', 6000); MCSON.balayage(true, v === 'tv' ? .5 : .15); poste.sale(); } });
      const mag = P.molette({ taille: 96, valeur: Math.log10(S.mag), min: Math.log10(20), max: 5, parTour: 1.6, matiere: 'bakelite', dents: 20, etiquette: 'Grandissement', texte: (v) => '\u00D7' + (Math.pow(10, v) < 1000 ? Math.round(Math.pow(10, v)) : Math.round(Math.pow(10, v) / 100) * 100).toLocaleString('fr-FR'), surChange(v) { S.mag = Math.pow(10, v); S.immobile = 0; poste.sale(); } });
      const foc = P.molette({ taille: 80, valeur: S.foc, min: 0, max: 1, parTour: .9, matiere: 'bakelite', dents: 16, etiquette: 'Foyer', surChange(v) { S.foc = v; poste.sale(); } });
      const fin = P.molette({ taille: 62, valeur: 0, min: -1, max: 1, parTour: .12, matiere: 'noir', dents: 24, etiquette: 'Foyer fin', surChange(v) { S.fin = v * .1; poste.sale(); } });
      const stx = P.molette({ taille: 62, valeur: 0, min: -1, max: 1, parTour: 1.6, matiere: 'bakelite', dents: 14, etiquette: 'Stigmateur X', surChange(v) { S.st[0] = v; poste.sale(); } });
      const sty = P.molette({ taille: 62, valeur: 0, min: -1, max: 1, parTour: 1.6, matiere: 'bakelite', dents: 14, etiquette: 'Stigmateur Y', surChange(v) { S.st[1] = v; poste.sale(); } });
      const lum = P.molette({ taille: 62, valeur: 0, min: -.4, max: .4, parTour: .6, matiere: 'noir', dents: 20, etiquette: 'Luminosit\u00E9', surChange(v) { S.bright = v; poste.sale(); } });
      const con = P.molette({ taille: 62, valeur: S.contr, min: .5, max: 2.2, parTour: 1.4, matiere: 'noir', dents: 20, etiquette: 'Contraste', surChange(v) { S.contr = v; poste.sale(); } });
      const inc = P.levier({ valeur: 0, longueur: 150, matiere: 'noir', etiquette: 'Inclinaison', texte: (v) => Math.round(v * 60) + '\u00B0', surChange(v) { S.incl = v * 60; S.incl_v = v; poste.sale(); } });
      const rot = P.molette({ taille: 62, valeur: 0, parTour: 360, boucle: true, matiere: 'noir', dents: 20, etiquette: 'Rotation', surChange(v) { S.rot = v; poste.sale(); } });
      const joy = P.joystick({ taille: 112, matiere: 'noir', etiquette: 'Platine', surMove(x, y) { S.joy = [x, y]; poste.sale(); } });
      const ecr = P.ecran({ classe: '' });
      S.incl = 0;
      // ---- disposition : comme une console, le haut pour le vide et la tension, le bas pour les molettes ----
      poste.rangee(poste.bloc('1 \u00B7 Le vide', jauge, pomper), poste.bloc('2 \u00B7 Haute tension', ht, kv), poste.bloc('D\u00E9tecteur', det, fausse));
      poste.rangee(poste.bloc('Grandissement et foyer', mag, foc, fin));
      poste.rangee(poste.bloc('Stigmateur', stx, sty), poste.bloc('Image', lum, con), poste.bloc('Balayage', vit));
      poste.rangee(poste.bloc('Platine', joy), poste.bloc('Inclinaison', inc, rot));
      poste.note('Commence par pomper, puis allume la haute tension.', 12000);
      function remise() { S.vide = 0; S.pompe = false; S.ht = false; MCSON.pompe(false); MCSON.bourdon(false); pomper.regler({}, true); ht.regler({}, true); S.k = []; S.immobile = 0; S.scan = 0; }
      return {
        S, rond: false, vivants: false, sansBarre: true, cadreVert: true,
        anime() { return S.ht && S.vide >= .9 || S.pompe; },
        rotation() { return S.rot * Math.PI / 180; },
        pas(dt, t) {
          if (S.pompe && S.vide < 1) { S.vide = Math.min(1, S.vide + dt / 9); MCSON.pompe(true, S.vide); if (S.vide >= 1) { S.pompe = false; MCSON.pompe(false); pomper.regler({}, true); poste.note('Vide atteint. Tu peux allumer la haute tension.', 6000); } poste.sale(); }
          jauge.regler(Math.max(1e-3, pression()));
          if (Math.hypot(S.joy[0], S.joy[1]) > .03) { poste.deplacer(S.joy[0] * champ() * .45 * dt, S.joy[1] * champ() * .45 * dt); S.immobile = 0; }
          const visible = S.ht && S.vide >= .9;
          if (visible) {
            MCSON.balayage(true, S.vitesse === 'tv' ? .6 : .2);
            if (S.vitesse === 'photo') { S.scan = (S.scan + dt / 4.5) % 1.04; }
            // contamination : un long regard à fort grossissement laisse un carré sombre
            const e = poste.etat;
            if (S.mag > 3000 && Math.hypot(e.cx - S.dernierCentre[0], e.cy - S.dernierCentre[1]) < champ() * .05) { S.immobile += dt; if (S.immobile > 6) { const k = S.k[S.k.length - 1]; if (!k || Math.hypot(k[0] - e.cx, k[1] - e.cy) > champ() * .3) { S.k.push([e.cx, e.cy, champ() * .5, 0]); if (S.k.length > 3) S.k.shift(); } const kk = S.k[S.k.length - 1]; kk[3] = Math.min(.8, kk[3] + dt * .05); } } else if (Math.hypot(e.cx - S.dernierCentre[0], e.cy - S.dernierCentre[1]) > champ() * .05) { S.immobile = 0; S.dernierCentre = [e.cx, e.cy]; }
          } else MCSON.balayage(false);
          // l'écran de la console
          const s = sc(), P0 = pression(), txt = !visible ? (S.vide < .9 ? 'CHAMBRE A L\u2019AIR  ' + (P0 > 1 ? Math.round(P0) + ' Pa' : P0.toExponential(0) + ' Pa') + '\nPOMPE ' + (S.pompe ? 'EN MARCHE' : 'ARRETEE') : 'VIDE OK\nHT COUPEE') : S.kv + ' kV   ' + (S.det) + '\nX' + Math.round(S.mag).toLocaleString('fr-FR') + '  ' + (S.vitesse === 'tv' ? 'TV' : 'PHOTO') + '\nINCL ' + Math.round(S.incl) + ' DEG';
          ecr.texte(txt);
        },
        reglages() {
          const s = sc(), visible = S.ht && S.vide >= .9, eff = s && s.effets ? s.effets : {};
          const x = (S.foc + S.fin) - S.foc0, k = [0, 1, 2].map((i) => { const q = S.k[i]; return q ? [q[0], q[1], q[2], q[3]] : [0, 0, 1, 0]; });
          const R = { type: 6, mode: 0, modeNom: 'meb', champ: champ(), kv: S.kv, inclinaison: S.incl * Math.PI / 180, rot: S.rot * Math.PI / 180, det: S.det === 'SE' ? 0 : 1, lum: S.bright, contr: S.contr, fausse: S.fausse ? 1 : 0,
            erreurFoyer: Math.sign(x) * Math.pow(Math.abs(x), 1.25) * .22, stig: [(S.st[0] - S.st0[0]) * .6, (S.st[1] - S.st0[1]) * .6], bruit: S.vitesse === 'tv' ? .34 - S.kv * .006 : .05, charge: eff.charge ? .75 : 0, scan: S.vitesse === 'photo' ? S.scan : 2, k, fond: [.42, .42, .42], rond: 0, hdir: s && s.hdir != null ? s.hdir : 1 };
          if (!visible) { R.contr = 0.0001; R.lum = -.45; R.bruit = .5; R.scan = 2; R.fausse = 0; }
          return R;
        },
        dessiner(c, n) {
          const visible = S.ht && S.vide >= .9; c.save();
          if (!visible) { c.fillStyle = '#7dff9acc'; c.font = '700 ' + Math.round(n / 22) + 'px ui-monospace,monospace'; c.textAlign = 'center'; c.fillText(S.vide < .9 ? 'PAS DE VIDE' : 'PAS DE FAISCEAU', n / 2, n * .52); c.restore(); return; }
          // bandeau de données, comme sur une vraie image : tension, distance de travail, grandissement, détecteur, barre d'échelle
          const um = PH.ronde(champ() * .2), L = um * n / champ(), y = n * .955;
          c.fillStyle = '#000c'; c.fillRect(0, n * .915, n, n * .085);
          c.fillStyle = '#e8ffe8'; c.strokeStyle = '#e8ffe8'; c.lineWidth = Math.max(2, n / 200); c.font = '600 ' + Math.round(n / 38) + 'px ui-monospace,monospace'; c.textAlign = 'left';
          c.fillText(S.kv + ' kV  WD 10 mm  \u00D7' + Math.round(S.mag).toLocaleString('fr-FR') + '  ' + S.det, n * .03, n * .945);
          c.beginPath(); c.moveTo(n * .97 - L, y - 4); c.lineTo(n * .97, y - 4); c.moveTo(n * .97 - L, y - 10); c.lineTo(n * .97 - L, y + 2); c.moveTo(n * .97, y - 10); c.lineTo(n * .97, y + 2); c.stroke();
          c.textAlign = 'right'; c.fillText(PH.texteLongueur(um), n * .97, y + n * .028 - 10);
          if (S.fausse) { c.textAlign = 'left'; c.fillStyle = '#ffd36a'; c.fillText('couleurs ajout\u00E9es', n * .03, n * .1); }
          c.restore();
        },
        surScene(s) {
          remise(); const w = s ? s.niveaux[0].w_um : 1000; S.mag = Math.max(20, Math.min(100000, ECRAN_UM / (w * .9))); mag.regler(Math.log10(S.mag), true);
          const h0 = hash(s ? s.id : 'x'); S.foc0 = .3 + h0 * .4; S.foc = Math.max(0, Math.min(1, S.foc0 + (h0 > .5 ? .22 : -.22))); foc.regler(S.foc, true); fin.regler(0, true); S.fin = 0;
          S.st0 = [(hash((s ? s.id : '') + 'x') - .5) * .7, (hash((s ? s.id : '') + 'y') - .5) * .7]; stx.regler(0, true); sty.regler(0, true); S.st = [0, 0];
          if (s && s.effets && s.effets.detruit) poste.note('Attention : cet objet ne supportera pas le vide.', 8000);
          else poste.note('Le plot est pos\u00E9 dans la chambre. Pompe, puis haute tension.', 9000);
        },
        lecture() { return { titre: '\u00D7' + Math.round(S.mag).toLocaleString('fr-FR') + ' \u00B7 ' + S.kv + ' kV \u00B7 ' + S.det, grands: [['Grandissement', '\u00D7' + Math.round(S.mag).toLocaleString('fr-FR') + ' (image de 120 mm de large)'], ['Champ', PH.texteLongueur(champ())], ['Pression', pression() < 1 ? pression().toExponential(1) + ' Pa' : Math.round(pression()) + ' Pa'], ['Tension', S.kv + ' kV'], ['D\u00E9tecteur', S.det === 'SE' ? '\u00E9lectrons secondaires (relief)' : '\u00E9lectrons r\u00E9tro-diffus\u00E9s (composition)'], ['Plus petit d\u00E9tail', 'environ 5 nm']] }; },
        aideAppareil: () => 'Un faisceau d\u2019\u00E9lectrons balaie l\u2019objet comme un pinceau, ligne par ligne, dans le vide (l\u2019air les arr\u00EAterait). \u00C0 chaque point, des \u00E9lectrons rebondissent ou sont arrach\u00E9s : leur nombre donne la clart\u00E9 du point. L\u2019image est en gris. Un objet vivant ne survit pas au vide : on observe des objets secs et recouverts d\u2019une fine couche d\u2019or, sinon l\u2019\u00E9lectricit\u00E9 s\u2019accumule et l\u2019image se charge de bandes claires.',
        detruire() { MCSON.pompe(false); MCSON.bourdon(false); MCSON.balayage(false); },
      };
    },
  });
})();
