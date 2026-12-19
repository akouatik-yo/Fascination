/* Microcosmes — mc-droit.js : le microscope droit, en laiton ancien. Revolver à quatre objectifs (rouge ×4, jaune ×10, bleu ×40, blanc ×100 à huile),
   molettes macro et micro (la vis micrométrique : 100 µm par tour), platine, condenseur à la Köhler (diaphragmes d'ouverture et de champ, hauteur),
   tourelle (clair, phase 1-2-3, fond noir, oblique), polarisation, lampe halogène. Optique : champ = 20 mm / objectif ; ON 0,10 / 0,25 / 0,65 / 1,25. */
(function () {
  'use strict';
  const P = window.MCP, PH = MCOPT.physique;
  const OBJ = [
    { id: 'o4', g: 4, etiq: '\u00D74', ON: .10, n: 1, couleur: '#d6453a', ph: 0, wd: 17000, off: 0, long: 28 },
    { id: 'o10', g: 10, etiq: '\u00D710', ON: .25, n: 1, couleur: '#e8c640', ph: 1, wd: 6000, off: 4, long: 30 },
    { id: 'o40', g: 40, etiq: '\u00D740', ON: .65, n: 1, couleur: '#3f7fd6', ph: 2, wd: 500, off: -9, long: 33 },
    { id: 'o100', g: 100, etiq: '\u00D7100', ON: 1.25, n: 1.515, couleur: '#f3f3f0', ph: 3, wd: 200, off: 6, long: 36 },
  ];
  const ZF = 8000, OCULAIRE = 10;     // µm : hauteur de platine où la lame est au foyer (objectifs parfocaux à quelques µm près)

  MC.enregistrer('droit', {
    nom: 'Microscope droit', epoque: 'Laiton, ann\u00E9es 1900', couleurs: ['#6b4a1c', '#241709', '#f5e4b0'],
    monter(poste) {
      const S = { obj: 1, macro: 7600, micro: 30, ouv: .7, ch: 1, condH: .5, lampe: .85, jour: true, mode: 'clair', anneau: 1, huile: false, pol: false, polAng: 0, reticule: false, transit: false, butee: false, ox: 0, oy: 0 };
      const sc = () => poste.scene, ob = () => OBJ[S.obj];
      // -------- pièces --------
      const rev = P.revolver({ objectifs: OBJ.map((o) => ({ id: o.id, etiq: o.etiq, couleur: o.couleur, long: o.long })), valeur: S.obj, matiere: 'laiton', taille: 196,
        surChange(i) { S.obj = i; if (OBJ[i].g !== 100) S.huile = false; maj(); poste.note(OBJ[i].g < 40 && sc() && sc().vivants ? 'Passe \u00E0 \u00D740 pour voir les nageurs de pr\u00E8s.' : 'Objectif ' + OBJ[i].etiq + ' : si l\u2019image est floue, retouche la petite molette.'); },
        surTransit(t) { S.transit = t; poste.sale(); } });
      const macro = P.molette({ taille: 84, valeur: S.macro, min: 0, max: 20000, parTour: 2000, cran: 250, matiere: 'laiton', etiquette: 'Grosse molette', surChange(v) { S.macro = v; limiter(); poste.sale(); } });
      const micro = P.molette({ taille: 72, valeur: S.micro, min: 0, max: 400, parTour: 100, cran: 10, matiere: 'laiton', dents: 36, etiquette: 'Petite molette', texte: (v) => (v | 0) + ' \u00B5m', surChange(v) { S.micro = v; limiter(); poste.sale(); } });
      let ex = 0, ey = 0;
      const bx = P.molette({ taille: 62, valeur: 0, parTour: 1, matiere: 'laiton', dents: 18, etiquette: '\u2194 platine', surChange(v) { poste.deplacer(-(v - ex) * (derChamp() * .6), 0); ex = v; } });
      const by = P.molette({ taille: 62, valeur: 0, parTour: 1, matiere: 'laiton', dents: 18, etiquette: '\u2195 platine', surChange(v) { poste.deplacer(0, -(v - ey) * (derChamp() * .6)); ey = v; } });
      const lampe = P.levier({ valeur: S.lampe / 1.4, longueur: 150, matiere: 'laiton', etiquette: 'Lampe', surChange(v) { S.lampe = v * 1.4; poste.sale(); } });
      const jour = P.touches({ options: [{ id: 'j', etiq: 'Lumi\u00E8re du jour', sous: 'Un filtre bleu corrige le jaune de la lampe halog\u00E8ne' }], valeur: {j:true}, multiple: true, surChange(v) { S.jour = !!v.j; poste.sale(); } });
      const MODES = [{ id: 'clair', etiq: 'Clair' }, { id: 'ph1', etiq: 'Phase 1' }, { id: 'ph2', etiq: 'Phase 2' }, { id: 'ph3', etiq: 'Phase 3' }, { id: 'sombre', etiq: 'Fond noir' }, { id: 'oblique', etiq: 'Oblique' }];
      const tour = P.touches({ options: MODES, valeur: 'clair', etiquette: 'Tourelle du condenseur', surChange(v) { S.mode = v; if (v[0] === 'p') S.anneau = +v[2]; maj(); poste.sale(); } });
      const ouv = P.levier({ valeur: (S.ouv - .15) / .85, longueur: 150, matiere: 'laiton', etiquette: 'Diaphragme d\u2019ouverture', texte: () => '', surChange(v) { S.ouv = .15 + v * .85; poste.sale(); } });
      const chd = P.levier({ valeur: 1, longueur: 150, matiere: 'laiton', etiquette: 'Diaphragme de champ', surChange(v) { S.ch = .1 + v * .9; poste.sale(); } });
      const cond = P.molette({ taille: 66, valeur: S.condH, min: 0, max: 1, parTour: 1.4, matiere: 'laiton', dents: 20, etiquette: 'Condenseur', surChange(v) { S.condH = v; poste.sale(); } });
      const huile = P.touches({ options: [{ id: 'h', etiq: 'Goutte d\u2019huile', sous: 'L\u2019objectif \u00D7100 a besoin d\u2019une goutte d\u2019huile sur la lame' }], valeur: {}, multiple: true, surChange(v) { S.huile = !!v.h; maj(); poste.sale(); if (S.huile) MCSON.clic(.4, 700); } });
      const polT = P.touches({ options: [{ id: 'p', etiq: 'Filtres crois\u00E9s', sous: 'Polariseur et analyseur' }], valeur: {}, multiple: true, surChange(v) { S.pol = !!v.p; S.mode = v.p ? 'pol' : 'clair'; tour.regler(v.p ? '' : 'clair', true); poste.sale(); } });
      const polA = P.molette({ taille: 60, valeur: 0, parTour: 180, matiere: 'laiton', dents: 16, etiquette: 'Tourne', surChange(v) { S.polAng = v; poste.sale(); } });
      const ret = P.touches({ options: [{ id: 'r', etiq: 'Micro-r\u00E8gle' }], valeur: {}, multiple: true, surChange(v) { S.reticule = !!v.r; poste.sale(); } });
      const info = document.createElement('div'); info.className = 'aide';
      const derChamp = () => PH.champ_um(ob().g, 20);
      const derChampDe = (o) => PH.champ_um(o.g, 20);
      function zS() { return ZF + ob().off + (sc() ? sc().z0_um || 0 : 0); }
      function limiter() {
        const o = ob(), max = zS() + o.wd * .6;
        if (S.macro + S.micro > max) { const exc = S.macro + S.micro - max; if (S.micro >= exc) S.micro -= exc; else { S.macro -= exc; } if (!S.butee) { S.butee = true; MCSON.crac(); poste.note('Tac ! La platine est en butée : la lame toucherait l\u2019objectif. Redescends doucement.', 6000); } micro.regler(S.micro, true); macro.regler(S.macro, true); }
        else S.butee = false;
      }
      function maj() {
        const o = ob(), huileBesoin = o.g === 100;
        huile.el.style.display = huileBesoin ? '' : 'none'; huile.regler({ h: S.huile }, true);
        info.textContent = S.mode[0] === 'p' ? 'L\u2019objectif porte la gravure \u00AB Ph' + o.ph + ' \u00BB' + (o.ph ? '' : ' : aucun anneau, la phase ne marchera pas') + '. Prends le m\u00EAme num\u00E9ro.' : '';
        polA.el.style.display = S.pol ? '' : 'none';
      }
      // -------- disposition --------
      const kn = document.createElement('div'); kn.className = 'bloc'; kn.append(Object.assign(document.createElement('div'), { className: 't', textContent: 'Mise au point' }), macro.el, micro.el);
      poste.rangee(poste.bloc('Revolver', rev, poste.aide('Tourne-le du doigt, ou touche un objectif')), kn);
      poste.rangee(poste.bloc('Platine', bx, by), poste.bloc('Lumi\u00E8re', lampe, jour));
      poste.rangee(poste.bloc('Tourelle du condenseur', tour.el, info));
      poste.rangee(poste.bloc('Diaphragmes', ouv, chd), poste.bloc('Hauteur', cond), poste.bloc('Plus loin', huile, ret, polT, polA));
      maj();
      poste.note('Tourne la grosse molette jusqu\u2019\u00E0 voir net, puis ajuste avec la petite.', 12000);

      return {
        S, rond: true, vivants: true,
        anime: () => false,
        pas() { },
        reglages() {
          const o = ob(), mode = S.mode;
          const R = { type: 0, champ: derChamp(), z: S.macro + S.micro, z0: zS(), ON: o.ON, n: o.g === 100 && S.huile ? 1.515 : 1, ouv: S.ouv, ch: S.ch, condH: S.condH, polRot: .2, rond: 1,
            lampe: S.transit ? .03 : S.lampe, teinte: S.jour ? [.93, 1, 1.04] : [1.05, .9, .68], huileManque: (o.g === 100 && !S.huile) ? 1 : 0, poussiere: .55, fond: [.95, .94, .9] };
          R.modeNom = mode === 'oblique' ? 'oblique' : mode === 'sombre' ? 'sombre' : mode[0] === 'p' && mode !== 'pol' ? 'phase' : mode === 'pol' ? 'pol' : 'clair';
          R.mode = { clair: 0, sombre: 1, oblique: 2, phase: 3, pol: 4 }[R.modeNom];
          if (R.modeNom === 'phase') R.phaseOK = o.ph && o.ph === S.anneau ? 1 : o.ph ? .22 : .1;
          if (R.modeNom === 'pol') { R.analyseur = 1; R.polAng = S.polAng * Math.PI / 180; }
          if (o.g === 100 && !S.huile) R.lampe *= .6;
          return R;
        },
        dessiner(c, n, R) {
          if (!S.reticule) return;
          const px = n / R.champ, cx = n / 2, cy = n / 2, pas = PH.ronde(R.champ / 40) * px; c.save(); c.strokeStyle = '#2b1a0a'; c.fillStyle = '#2b1a0a'; c.lineWidth = Math.max(1, n / 500);
          c.beginPath(); c.moveTo(cx - n * .4, cy); c.lineTo(cx + n * .4, cy); c.moveTo(cx, cy - n * .4); c.lineTo(cx, cy + n * .4); c.stroke();
          for (let i = -40; i <= 40; i++) { const x = cx + i * pas; if (Math.abs(x - cx) > n * .4) continue; const L = i % 10 === 0 ? n * .018 : i % 5 === 0 ? n * .012 : n * .007; c.beginPath(); c.moveTo(x, cy - L); c.lineTo(x, cy + L); c.stroke(); }
          c.font = Math.round(n / 40) + 'px ui-monospace,monospace'; c.textAlign = 'center'; c.fillText('1 division = ' + PH.texteLongueur(pas / px), cx, cy - n * .035); c.restore();
        },
        surScene() {
          const s0 = sc(), w = s0 ? s0.niveaux[0].w_um : 1000;
          let i = 1; if (!(s0 && s0.vivants)) { i = OBJ.length - 1; for (let k = 0; k < OBJ.length; k++) if (derChampDe(OBJ[k]) >= w * .9) i = k; }
          S.obj = i; rev.regler(i, true); S.macro = zS() - S.micro - 20; S.huile = false; limiter(); micro.regler(S.micro, true); macro.regler(S.macro, true); maj(); },
        lecture() {
          const o = ob(), res = PH.resolution(o.ON * (1 + S.ouv) / 2), pdc = PH.profondeurChamp(o.ON * (1 + S.ouv) / 2, o.g === 100 ? 1.515 : 1), mag = o.g * OCULAIRE;
          return { titre: o.etiq + ' \u00B7 champ ' + PH.texteLongueur(derChamp()), grands: [
            ['Grossissement', '\u00D7' + mag + ' (objectif \u00D7' + o.g + ' \u00D7 oculaire \u00D7' + OCULAIRE + ')'], ['Champ', PH.texteLongueur(derChamp()) + ' (indice de champ 20 mm)'],
            ['Ouverture num\u00E9rique', o.ON.toString().replace('.', ',')], ['Plus petit d\u00E9tail', PH.texteLongueur(res) + ' (0,61 \u03BB / ON)'], ['Profondeur nette', PH.texteLongueur(pdc)],
            ['Grossissement utile', '\u00D7' + Math.round(500 * o.ON) + ' \u00E0 \u00D7' + Math.round(1000 * o.ON) + (mag > 1000 * o.ON ? ' \u2014 ici : grossissement vide' : '')]] };
        },
        aideAppareil: () => 'La lumi\u00E8re de la lampe traverse la lame, puis l\u2019objectif. Plus l\u2019objectif grossit, plus il est proche de la lame et moins il reste net en profondeur. Le diaphragme d\u2019ouverture r\u00E8gle le compromis entre contraste et finesse.',
        detruire() { MCSON.pompe(false); },
      };
    },
  });
})();
