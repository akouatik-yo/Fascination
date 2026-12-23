/* Microcosmes — mc-inverse.js : le microscope inversé de laboratoire (noir et chrome). La boîte de culture est posée sur la platine, les objectifs sont dessous.
   Contrastes : champ clair, phase (l'anneau doit correspondre à l'objectif), relief, épifluorescence (cubes DAPI, GFP, RFP, tous). Enceinte d'incubation (37 °C),
   platine motorisée au joystick, film accéléré pour les cultures. */
(function () {
  'use strict';
  const P = window.MCP, PH = MCOPT.physique;
  const OBJ = [
    { id: 'o4', g: 4, etiq: '\u00D74', ON: .10, couleur: '#d6453a', ph: 1, off: 0, long: 28 },
    { id: 'o10', g: 10, etiq: '\u00D710', ON: .25, couleur: '#e8c640', ph: 1, off: 6, long: 30 },
    { id: 'o20', g: 20, etiq: '\u00D720', ON: .40, couleur: '#4fb06a', ph: 1, off: -5, long: 32 },
    { id: 'o40', g: 40, etiq: '\u00D740', ON: .60, couleur: '#3f7fd6', ph: 2, off: 8, long: 34 },
    { id: 'o63', g: 63, etiq: '\u00D763', ON: .75, couleur: '#2f4fae', ph: 2, off: -4, long: 35 },
    { id: 'o100', g: 100, etiq: '\u00D7100', ON: 1.25, n: 1.515, couleur: '#f3f3f0', ph: 3, off: 3, long: 36 },
  ];
  const ZF = 3000;
  MC.enregistrer('inverse', {
    nom: 'Microscope invers\u00E9', epoque: 'Laboratoire, aujourd\u2019hui', couleurs: ['#27323d', '#0b0f13', '#e4f1f8'],
    monter(poste) {
      const S = { obj: 1, z: 2860, fin: 20, mode: 'phase', anneau: 1, lampe: .8, cube: 'aucun', obtur: false, intens: .7, blanch: 0, chauf: true, temp: 37, joy: [0, 0], accel: 60, cam: 1, transit: false };
      const sc = () => poste.scene, ob = () => OBJ[S.obj];
      const champ = () => PH.champ_um(ob().g, 20) / S.cam;      // la caméra peut encore grandir l'image de 1,6
      const rev = P.revolver({ objectifs: OBJ.map((o) => ({ id: o.id, etiq: o.etiq, couleur: o.couleur, long: o.long })), valeur: S.obj, matiere: 'chrome', taille: 176, surChange(i) { S.obj = i; maj(); poste.sale(); }, surTransit(t) { S.transit = t; poste.sale(); } });
      const foc = P.molette({ taille: 84, valeur: S.z, min: 0, max: 6000, parTour: 800, cran: 100, matiere: 'noir', dents: 28, etiquette: 'Mise au point', surChange(v) { S.z = v; poste.sale(); } });
      const fin = P.molette({ taille: 64, valeur: S.fin, min: 0, max: 100, parTour: 25, cran: 2, matiere: 'chrome', dents: 24, etiquette: 'Fine', texte: (v) => (v | 0) + ' \u00B5m', surChange(v) { S.fin = v; poste.sale(); } });
      const joy = P.joystick({ taille: 124, matiere: 'chrome', etiquette: 'Platine motoris\u00E9e', surMove(x, y) { S.joy = [x, y]; poste.sale(); } });
      const lampe = P.levier({ valeur: S.lampe / 1.3, longueur: 140, matiere: 'chrome', etiquette: 'Lampe', surChange(v) { S.lampe = v * 1.3; poste.sale(); } });
      const MODES = [{ id: 'clair', etiq: 'Clair' }, { id: 'phase', etiq: 'Phase' }, { id: 'relief', etiq: 'Relief' }, { id: 'fluo', etiq: 'Fluo', couleur: '#7dff7a' }];
      const mod = P.touches({ options: MODES, valeur: S.mode, surChange(v) { S.mode = v; maj(); poste.sale(); } });
      const ann = P.touches({ options: [{ id: '1', etiq: 'Ph 1' }, { id: '2', etiq: 'Ph 2' }, { id: '3', etiq: 'Ph 3' }], valeur: '1', surChange(v) { S.anneau = +v; maj(); poste.sale(); } });
      const voy = P.voyant({ etiquette: 'anneau \u2260 objectif', couleur: '#ffb02e' });
      const cubes = P.touches({ options: [{ id: 'aucun', etiq: 'Aucun' }, { id: 'dapi', etiq: 'DAPI', couleur: '#5a8bff', sous: 'noyaux en bleu' }, { id: 'gfp', etiq: 'GFP', couleur: '#5cff72', sous: 'prot\u00E9ine verte' }, { id: 'rfp', etiq: 'RFP', couleur: '#ff5a50' }, { id: 'tous', etiq: 'Superposer', couleur: '#ffffff' }], valeur: 'aucun', surChange(v) { S.cube = v; poste.sale(); } });
      const obt = P.interrupteur({ valeur: false, etiquette: 'Obturateur', surChange(v) { S.obtur = v; poste.sale(); if (v) poste.note('Une lumi\u00E8re forte use les couleurs : ferme l\u2019obturateur entre deux regards.', 5000); } });
      const intens = P.levier({ valeur: S.intens, longueur: 130, matiere: 'chrome', etiquette: 'Intensit\u00E9', surChange(v) { S.intens = v; poste.sale(); } });
      const chauf = P.interrupteur({ valeur: true, etiquette: 'Incubateur', surChange(v) { S.chauf = v; MCSON.ventilo(v, .6); } });
      const therm = P.cadran({ min: 15, max: 45, unite: '\u00B0C', rouge: [36, 38], graduations: 6, taille: 84, matiere: 'creme', etiquette: 'Temp\u00E9rature' });
      const film = P.touches({ options: [{ id: '1', etiq: 'Temps r\u00E9el' }, { id: '60', etiq: 'Film \u00D760' }, { id: '600', etiq: 'Film \u00D7600' }, { id: '3600', etiq: '1 h par seconde' }], valeur: '60', surChange(v) { S.accel = +v; poste.sale(); } });
      const cam = P.touches({ options: [{ id: '1', etiq: '\u00D71' }, { id: '1.6', etiq: '\u00D71,6' }], valeur: '1', surChange(v) { S.cam = +v; poste.sale(); } });
      const info = document.createElement('div'); info.className = 'aide';
      function maj() {
        const o = ob(), mal = S.mode === 'phase' && S.anneau !== o.ph;
        voy.regler(mal); voy.el.style.visibility = S.mode === 'phase' ? '' : 'hidden';
        info.textContent = S.mode === 'phase' ? 'Ton objectif porte \u00AB Ph' + o.ph + ' \u00BB : choisis le m\u00EAme anneau.' : S.mode === 'fluo' ? 'Choisis un cube de couleur : seul ce qui est marqu\u00E9 brille.' : '';
        cubes.el.closest('.bloc').style.display = S.mode === 'fluo' ? '' : 'none'; ann.el.closest('.bloc').style.display = S.mode === 'phase' ? '' : 'none';
      }
      poste.rangee(poste.bloc('Objectifs (dessous)', rev), poste.bloc('Foyer', foc, fin));
      poste.rangee(poste.bloc('Contraste', mod, info));
      const bAnn = poste.bloc('Anneau de phase', ann, voy), bCub = poste.bloc('\u00C9pifluorescence', cubes, P.touches ? null : null);
      bCub.append(obt.el, intens.el);
      poste.rangee(bAnn); poste.rangee(bCub);
      poste.rangee(poste.bloc('Platine', joy), poste.bloc('Lumi\u00E8re', lampe), poste.bloc('Cam\u00E9ra', cam), poste.bloc('Culture au chaud', chauf, therm, film));
      maj();
      poste.note('Les cellules vivantes sont presque transparentes : essaie le mode \u00AB Phase \u00BB.', 11000);
      const zS = () => ZF + ob().off + (sc() ? sc().z0_um || 0 : 0);
      return {
        S, rond: false, vivants: true, sansBarre: false,
        anime() { return S.obtur && S.cube !== 'aucun' || Math.hypot(S.joy[0], S.joy[1]) > .02 || (S.chauf && S.temp < 36.9) || (!S.chauf && S.temp > 22.1); },
        pas(dt) {
          const cible = S.chauf ? 37 : 22; S.temp += (cible - S.temp) * (1 - Math.exp(-dt / 6)); therm.regler(S.temp);
          if (Math.hypot(S.joy[0], S.joy[1]) > .02) poste.deplacer(S.joy[0] * champ() * .6 * dt, S.joy[1] * champ() * .6 * dt);
          if (S.obtur && S.cube !== 'aucun') { S.blanch = Math.min(1, S.blanch + dt * .012 * (.4 + S.intens * 1.6)); poste.sale(); }
        },
        reglages() {
          const o = ob();
          const R = { type: 1, champ: champ(), z: S.z + S.fin, z0: zS(), ON: o.ON, n: o.n || 1, ouv: .85, ch: 1.25, condH: .5, rond: 0, lampe: S.transit ? .03 : S.lampe, teinte: [1, 1, 1.02], fond: [.84, .86, .85], poussiere: 0, hdir: -1 };
          const m = S.mode;
          if (m === 'clair') { R.mode = 0; R.modeNom = 'clair'; }
          else if (m === 'phase') { R.mode = 3; R.modeNom = 'phase'; R.phaseOK = S.anneau === o.ph ? 1 : .2; R.fond = [.78, .79, .78]; }
          else if (m === 'relief') { R.mode = 2; R.modeNom = 'oblique'; }
          else { R.mode = 5; R.modeNom = 'fluo'; R.fluo = [{ aucun: 0, dapi: 1, gfp: 2, rfp: 3, tous: 4 }[S.cube], S.obtur ? 1 : 0, S.intens * 1.3, S.blanch]; }
          R.vueExtra = { temperature_C: S.temp, accel: S.accel, fluo: R.mode === 5 ? S.cube : null };
          return R;
        },
        surScene() { const s0 = sc(), w = s0 ? s0.niveaux[0].w_um : 500; let k = 3; if (s0 && s0.vie) { k = OBJ.length - 1; for (let j = OBJ.length - 1; j > 0; j--) if (PH.champ_um(OBJ[j].g, 20) <= w * 1.02) k = j; if (k < OBJ.length - 1 && PH.champ_um(OBJ[k].g, 20) > w * .98) k = Math.min(k, 3); } else { k = OBJ.length - 1; for (let j = 0; j < OBJ.length; j++) if (PH.champ_um(OBJ[j].g, 20) >= w * .9) k = j; }
          // le champ est rempli, l'anneau suit l'objectif et la caméra fait le point : on arrive sur une image nette
          S.cam = s0 && s0.vie && PH.champ_um(OBJ[k].g, 20) > w * 1.02 ? 1.6 : 1; cam.regler(String(S.cam), true); S.obj = k; rev.regler(k, true); S.anneau = OBJ[k].ph; ann.regler(String(S.anneau), true); S.blanch = 0; S.z = zS() - S.fin; foc.regler(S.z, true); fin.regler(S.fin, true); maj(); },
        lecture() { const o = ob(); return { titre: o.etiq + ' \u00B7 ' + ({ clair: 'champ clair', phase: 'phase Ph' + S.anneau, relief: 'relief', fluo: 'fluorescence' }[S.mode]) + ' \u00B7 ' + PH.texteLongueur(champ()), grands: [
          ['Grossissement', '\u00D7' + o.g + ' (cam\u00E9ra : image sur \u00E9cran)'], ['Champ', PH.texteLongueur(champ())], ['Ouverture num\u00E9rique', String(o.ON).replace('.', ',')], ['Plus petit d\u00E9tail', PH.texteLongueur(PH.resolution(o.ON))], ['Profondeur nette', PH.texteLongueur(PH.profondeurChamp(o.ON, o.n || 1))], ['Temp\u00E9rature', S.temp.toFixed(1).replace('.', ',') + ' \u00B0C'], ['Photoblanchiment', Math.round(S.blanch * 100) + ' %']] }; },
        aideAppareil: () => 'Ici, l\u2019objectif regarde la bo\u00EEte par en dessous : on peut observer des cellules vivantes sans les d\u00E9ranger. Elles sont presque transparentes, alors le contraste de phase transforme les retards de la lumi\u00E8re en clair et en sombre. En fluorescence, une lumi\u00E8re bleue fait briller seulement ce qui a \u00E9t\u00E9 marqu\u00E9.',
        detruire() { MCSON.ventilo(false); },
      };
    },
  });
})();
