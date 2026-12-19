/* Microcosmes — mc-stereo.js : la loupe binoculaire de naturaliste (laiton et feutre vert). Grossissement ×5 à ×40, champ = 200 mm / grossissement,
   grande profondeur de champ, vrai relief (deux yeux = deux points de vue), lumière du dessus (ombres) ou du dessous (transparence). */
(function () {
  'use strict';
  const P = window.MCP, PH = MCOPT.physique;
  const ZF = 10000;
  MC.enregistrer('stereo', {
    nom: 'Loupe binoculaire', epoque: 'Naturaliste, ann\u00E9es 1930', couleurs: ['#3d5a35', '#18231a', '#f1e7c4'],
    monter(poste) {
      const S = { zoom: .4, z: 9400, ecl: 1, ang: .8, lampe: 1, vue: 0, incl: false };
      const sc = () => poste.scene;
      const M = () => 5 * Math.pow(8, S.zoom);
      const zoom = P.molette({ taille: 92, valeur: S.zoom, min: 0, max: 1, parTour: 1.2, matiere: 'laiton', dents: 30, etiquette: 'Bague de zoom', texte: () => '\u00D7' + Math.round(M()), cran: .125, surChange(v) { S.zoom = v; poste.sale(); } });
      const foc = P.molette({ taille: 92, valeur: S.z, min: 0, max: 20000, parTour: 4000, matiere: 'laiton', dents: 22, etiquette: 'Mise au point', cran: 250, surChange(v) { S.z = v; poste.sale(); } });
      const ecl = P.touches({ options: [{ id: 'bas', etiq: 'Dessous', sous: 'La lumi\u00E8re traverse l\u2019objet' }, { id: 'mix', etiq: 'Les deux' }, { id: 'haut', etiq: 'Dessus', sous: 'La lumi\u00E8re tombe sur l\u2019objet : on voit les ombres et le relief' }], valeur: 'haut', surChange(v) { S.ecl = v === 'haut' ? 1 : v === 'bas' ? 0 : .5; poste.sale(); } });
      const dir = P.molette({ taille: 72, valeur: S.ang, parTour: Math.PI * 2, matiere: 'laiton', dents: 18, boucle: true, etiquette: 'Direction de la lumi\u00E8re', surChange(v) { S.ang = v; poste.sale(); } });
      const lampe = P.levier({ valeur: S.lampe / 1.5, longueur: 140, matiere: 'laiton', etiquette: 'Lampe', surChange(v) { S.lampe = v * 1.5; poste.sale(); } });
      const vue = P.levier({ valeur: .5, longueur: 190, matiere: 'laiton', etiquette: 'Pencher la t\u00EAte (le relief change)', surChange(v) { S.vue = (v - .5) * 2; poste.sale(); } });
      const incl = P.touches({ options: [{ id: 'i', etiq: 'Pencher la tablette' }], valeur: {}, multiple: true, surChange(v) { S.incl = !!v.i; if (S.incl) activerInclinaison(); } });
      let ecoute = false;
      function activerInclinaison() {
        const go = () => { if (ecoute) return; ecoute = true; window.addEventListener('deviceorientation', (e) => { if (!S.incl || e.gamma == null) return; S.vue = Math.max(-1, Math.min(1, e.gamma / 30)); vue.regler(S.vue / 2 + .5, true); poste.sale(); }); };
        try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().then((r) => { if (r === 'granted') go(); }).catch(() => {}); else go(); } catch (e) { /* pas de capteur */ }
      }
      poste.rangee(poste.bloc('Zoom et foyer', zoom, foc), poste.bloc('\u00C9clairage', ecl.el, dir));
      poste.rangee(poste.bloc('Relief', vue, incl), poste.bloc('Lumi\u00E8re', lampe));
      poste.note('Pousse l\u2019objet du doigt. Tourne la mise au point : le dessus de l\u2019objet, puis le dessous.', 11000);
      const champ = () => 200000 / M();
      const zS = () => ZF + (sc() ? sc().z0_um || 0 : 0);
      return {
        S, rond: true, vivants: true,
        anime: () => false, pas() { },
        reglages() {
          const m = M(), ON = m * .0012, s = sc();
          return { type: 7, mode: 0, modeNom: 'clair', champ: champ(), z: S.z, z0: zS(), ON, n: 1, hdir: s && s.hdir != null ? s.hdir : 1, lampe: .55 + .55 * S.lampe, ecl: S.ecl, angLum: S.ang, vue: [S.vue * .22, 0], rond: 1, poussiere: .3,
            fond: [.2 + .7 * (1 - S.ecl), .21 + .69 * (1 - S.ecl), .18 + .67 * (1 - S.ecl)], teinte: [1, .98, .94] };
        },
        surScene() { const s = sc(); const w = s ? s.niveaux[0].w_um : 4000; S.zoom = Math.max(0, Math.min(1, Math.log(Math.max(5, Math.min(40, 200000 / (w * 1.7))) / 5) / Math.log(8))); zoom.regler(S.zoom, true); S.z = zS() - 500; foc.regler(S.z, true); },
        lecture() { const m = M(), ON = m * .0012; return { titre: '\u00D7' + Math.round(m) + ' \u00B7 champ ' + PH.texteLongueur(champ()), grands: [['Grossissement', '\u00D7' + Math.round(m) + ' (oculaires \u00D710, objectif \u00D7' + (m / 10).toFixed(1).replace('.', ',') + ')'], ['Champ', PH.texteLongueur(champ())], ['Plus petit d\u00E9tail', PH.texteLongueur(PH.resolution(ON))], ['Profondeur nette', PH.texteLongueur(PH.profondeurChamp(ON, 1))], ['Deux yeux, deux images', 'les deux tubes sont inclin\u00E9s de 12 degr\u00E9s : le cerveau recr\u00E9e le relief']] }; },
        aideAppareil: () => 'Une loupe binoculaire a deux tubes, un pour chaque \u0153il, inclin\u00E9s l\u2019un par rapport \u00E0 l\u2019autre : chaque \u0153il voit l\u2019objet sous un angle un peu diff\u00E9rent, et ton cerveau en fait du relief. Elle grossit peu mais reste nette sur une grande \u00E9paisseur.',
      };
    },
  });
})();
