/* Ruche — BOUCHON de récit (conforme à CONTRAT.md) : sert au moteur, à la simulation et aux captures tant que ru-recit.js n'est pas complet.
   Sans effet dès que ru-recit.js porte au moins 20 améliorations. Textes provisoires, coûts d'après CONCEPTION § 5. */
(function (g) {
  'use strict';
  if (g.RU_RECIT && g.RU_RECIT.ameliorations && g.RU_RECIT.ameliorations.length >= 20) return;
  const gm = (o) => Object.assign({ jour: 1, acte: 1, saison: 'printemps', pop: 0, fb: 0, reine: 1, nectar: 0, miel: 0, cire: 0, froid: 714, etape: 0, achats: {}, drapeaux: {}, vus: [] }, o);
  const A = (id, nom, groupe, miel, effets, o) => Object.assign({ id, nom, groupe, cout: { miel }, effets, desc: 'Provisoire : ' + nom + '.' }, o || {});
  const ameliorations = [
    A('ponte', 'Ponte', 'Été', 10, []),
    A('alveole', 'Alvéole', 'Été', 15, [{ mod: { cle: 'mielMax', add: 60 } }, { mod: { cle: 'places', add: 25 } }], { raison: 1.12, quand: { achat: 'ponte' } }),
    A('receptrices', 'Réceptrices', 'Été', 40, [{ mod: { cle: 'mTrans', mul: 1.5 } }], { raison: 1.25, quand: { pop: ['>=', 40] } }),
    A('tablettes', 'Tablettes de cire', 'Été', 120, [{ mod: { cle: 'mCire', fixe: 1 } }], { quand: { pop: ['>=', 150] } }),
    A('danse', 'Danse de localisation', 'Été', 400, [{ mod: { cle: 'mBut', mul: 2 } }, { catalogue: true }], { quand: { pop: ['>=', 600] } }),
    A('faux-bourdon', 'Faux-bourdon', 'Été', 60, [{ ajouter: { fb: 1 } }], { raison: 1.15, quand: { pop: ['>=', 3000] } }),
    A('nourrisseuse', 'Nourrisseuse de reine', 'Été', 900, [{ mod: { cle: 'mPonte', mul: 4 } }], { quand: { pop: ['>=', 1200] } }),
    A('gardienne', 'Gardienne', 'Été', 300, [{ curseur: 'garde' }], { quand: { pop: ['>=', 6000] } }),
    A('piege', 'Piège à frelon', 'Été', 3000, [{ mod: { cle: 'frelons', mul: 0.4 } }], { cout: { miel: 3000, cire: 100 }, quand: { pop: ['>=', 8000] } }),
    A('orientation', 'Vols d’orientation', 'Été', 1500, [{ mod: { cle: 'orientation', fixe: 1 } }], { quand: { pop: ['>=', 2500] } }),
    A('propolis', 'Propolis', 'Été', 2500, [{ mod: { cle: 'maladies', mul: 0.5 } }], { quand: { pop: ['>=', 4000] } }),
    A('seminaire', 'Séminaire de cohésion', 'Été', 5000, [{ mod: { cle: 'morts', mul: 0.97 } }], { quand: { pop: ['>=', 9000] } }),
    A('meteo', 'Abonnement météo', 'Été', 4000, [{ mod: { cle: 'meteo', fixe: 0.5 } }], { quand: { pop: ['>=', 7000] } }),
    A('satellite', 'Colonie satellite', 'Nuée', 20000, [{ mod: { cle: 'prod', mul: 1.25 } }], { raison: 2.5, max: 3, quand: { achat: 'essaimage-1' } }),
    A('hausse', 'Hausse', 'Nuée', 15000, [{ mod: { cle: 'mMielMax', mul: 3 } }], { cout: { miel: 15000, cire: 1500 }, quand: { vu: 'a1-essaimage' } }),
    A('etancheite', 'Étanchéité', 'Nuée', 60000, [{ mod: { cle: 'pertesHiver', mul: 0.8 } }], { quand: { vu: 'a1-essaimage' } }),
    A('ventilation', 'Ventilation', 'Nuée', 40000, [{ mod: { cle: 'mTrans', mul: 2 } }], { quand: { vu: 'a1-essaimage' } }),
    A('gelee', 'Gelée royale', 'Nuée', 80000, [{ mod: { cle: 'reineSante', mul: 1.3 } }, { mod: { cle: 'reinePlancher', fixe: 0.3 } }], { quand: { vu: 'a1-essaimage' } }),
    A('abeilles-hiver', 'Abeilles d’hiver', 'Hiver', 90000, [{ mod: { cle: 'vieHiver', mul: 2.3 } }], { quand: { acte: 2 } }),
    A('grappe', 'Grappe d’hiver', 'Hiver', 120000, [{ mod: { cle: 'consoHiver', mul: 0.7 } }], { quand: { acte: 2 } }),
    A('memoire', 'Mémoire des fleurs', 'Hiver', 150000, [], { quand: { acte: 2 } }),
    A('routes', 'Mémorisation des routes', 'Hiver', 300000, [{ mod: { cle: 'coutEtape', mul: 0.75 } }], { quand: { drapeau: ['voie', 'partir'] } }),
    A('vent', 'Cartographie du vent', 'Hiver', 450000, [{ mod: { cle: 'pertesVol', mul: 0.7 } }], { quand: { drapeau: ['voie', 'partir'] } }),
    A('chambre', 'Chambre froide', 'Hiver', 400000, [{ mod: { cle: 'froidClic', mul: 1.5 } }], { cout: { miel: 400000, cire: 30000 }, quand: { drapeau: ['voie', 'rester'] } }),
    A('eau', 'Porteuses d’eau', 'Hiver', 250000, [{ mod: { cle: 'froidClic', mul: 2 } }], { quand: { drapeau: ['voie', 'rester'] } }),
    A('etape', 'Étape suivante', 'Traversée', 120000, [{ etape: 1 }], { raison: 1.8, max: 5, quand: { drapeau: ['voie', 'partir'] } }),
    A('plan', 'Plan Ruche 2050', 'Tous', 1000000, [{ mod: { cle: 'chants', add: 10 } }], { quand: { acte: 2 } }),
    A('reclamations', 'Bureau des réclamations', 'Caché', 1e12, [], { cache: true }),
  ];
  const fl = (id, nom, a, b, n, extra) => Object.assign({ id, nom, fenetre: [a, b], nectar: n, pollen: 0, desc: 'Provisoire.', sprite: id }, extra || {});
  const fleurs = [
    fl('saule', 'Saule marsault', -10, 25, 0.6), fl('crocus', 'Crocus', -20, 5, 0.3), fl('amandier', 'Amandier', -25, 5, 1), fl('pissenlit', 'Pissenlit', 10, 70, 0.8), fl('cerisier', 'Cerisier', 25, 45, 1.2),
    fl('colza', 'Colza', 40, 70, 2, { cout: 3000 }), fl('pommier', 'Pommier', 50, 70, 1.2), fl('coquelicot', 'Coquelicot', 80, 110, 0), fl('robinier', 'Robinier', 70, 85, 2.5, { cout: 6000 }),
    fl('trefle', 'Trèfle', 60, 180, 1), fl('bourrache', 'Bourrache', 90, 200, 1.1), fl('phacelie', 'Phacélie', 80, 150, 1.5, { cout: 9000 }), fl('tilleul', 'Tilleul', 100, 120, 3, { cout: 12000 }),
    fl('chataignier', 'Châtaignier', 110, 130, 1.8), fl('ronce', 'Ronce', 100, 160, 1.2), fl('lavande', 'Lavande', 120, 170, 2, { cout: 15000 }), fl('tournesol', 'Tournesol', 130, 175, 0.4),
    fl('sarrasin', 'Sarrasin', 140, 175, 1.6), fl('bruyere', 'Bruyère', 180, 230, 1.4), fl('lierre', 'Lierre', 200, 260, 1.5), fl('mahonia', 'Mahonia', 300, 340, 0.7), fl('hellebore', 'Hellébore', 300, 360, 0.3),
    fl('plastique', 'Fleur en plastique', -25, 335, 0), fl('rond-point', 'Rond-point fleuri', 100, 200, 0.1),
  ];
  const J = (id, acte, pct, titre, quand, effets, gmo, textes) => ({ id, acte, pct, titre, quand, textes: textes || ['Provisoire : ' + titre + '.'], effets: effets || [], gm: gm(gmo) });
  const jalons = [
    J('a1-jour1', 1, 0, 'Acte 1 — Jour 1', { jour: ['>=', 1] }, [{ scene: 'prairie' }, { peindre: 'printemps' }, { clic: 'butiner' }], {}),
    J('a1-danse', 1, 1, 'Acte 1 — La première danse (1 %)', { tout: [{ jour: ['>=', 3] }, { pop: ['>=', 8] }] }, [{ danse: { genre: 'fretillante', champ: 'champ-1' } }, { choix: 'danse' }], { jour: 3, pop: 40, nectar: 30, miel: 12, achats: { ponte: 1 }, vus: ['a1-jour1'] }),
    J('a1-cire', 1, 8, 'Acte 1 — La cire et la danse', { pop: ['>=', 400] }, [{ debloquer: ['tablettes'] }], { jour: 30, pop: 420, miel: 300, achats: { ponte: 1, alveole: 8, receptrices: 3 } }),
    J('a1-fb', 1, 12, 'Acte 1 — Les faux-bourdons', { pop: ['>=', 5000] }, [{ debloquer: ['faux-bourdon'] }], { jour: 80, pop: 5200, miel: 4000, achats: { ponte: 1, alveole: 20, receptrices: 8, tablettes: 1, danse: 1 } }),
    J('a1-frelon', 1, 16, 'Acte 1 — Frelon et humain', { pop: ['>=', 12000] }, [{ son: 'frelon' }], { jour: 105, pop: 12500, fb: 80, miel: 12000, achats: { ponte: 1, alveole: 30, receptrices: 10, tablettes: 1, danse: 1, nourrisseuse: 1, gardienne: 1 } }),
    J('a1-essaimage', 1, 20, 'Acte 1 — Premier essaimage', { pop: ['>=', 30000] }, [{ son: 'chant-reine' }, { essaimage: { abeilles: 0.5, stock: 0.4, bonus: { prod: 1.5 } } }], { jour: 140, pop: 30000, fb: 300, miel: 40000, achats: { ponte: 1, alveole: 40, receptrices: 12, tablettes: 1, danse: 1, nourrisseuse: 1, gardienne: 1 } }),
    J('a2-plan', 1, 25, 'Acte 1 — Le plan social (25 %)', { tout: [{ vu: 'a1-essaimage' }, { jour: ['>=', 185] }] }, [{ choix: 'plan' }], { jour: 185, pop: 40000, fb: 400, miel: 60000, achats: { ponte: 1, alveole: 45, receptrices: 12, danse: 1, nourrisseuse: 1 }, vus: ['a1-essaimage'] }),
    J('a2-automne', 2, 30, 'Acte 2 — L’automne en avance', { tout: [{ vu: 'plan' }, { jour: ['>=', 200] }] }, [{ acte: 2 }, { peindre: 'automne' }, { clic: 'butiner' }], { jour: 205, acte: 2, saison: 'automne', pop: 55000, fb: 300, miel: 90000, achats: { ponte: 1, alveole: 50, receptrices: 12, danse: 1, nourrisseuse: 1 }, vus: ['a1-essaimage', 'plan'] }),
    J('a2-hiver', 2, 40, 'Acte 2 — L’hiver tiède', { jour: ['>=', 285] }, [{ peindre: 'delave' }, { scene: 'hiver-tiede' }, { clic: 'sortie' }], { jour: 285, acte: 2, saison: 'hiver', pop: 35000, fb: 200, miel: 150000, froid: 0, achats: { ponte: 1, alveole: 50, receptrices: 12, danse: 1, nourrisseuse: 1 }, vus: ['a1-essaimage', 'plan', 'a2-automne'] }),
    J('a2-silences', 2, 45, 'Acte 2 — Les silences', { jour: ['>=', 330] }, [{ peindre: 'delave' }], { jour: 330, acte: 2, saison: 'hiver', pop: 28000, fb: 180, miel: 160000, froid: 20, achats: { ponte: 1, alveole: 50, receptrices: 12, danse: 1, nourrisseuse: 1 }, vus: ['a1-essaimage', 'plan', 'a2-automne', 'a2-hiver'] }),
    J('a2-reine', 2, 48, 'Acte 2 — Reine ou nuée', { jour: ['>=', 380] }, [{ peindre: 'faux-printemps' }], { jour: 380, acte: 2, saison: 'hiver', pop: 22000, fb: 150, miel: 180000, froid: 50, achats: { ponte: 1, alveole: 50, receptrices: 12, danse: 1, nourrisseuse: 1 }, vus: ['a1-essaimage', 'plan', 'a2-automne', 'a2-hiver', 'a2-silences'] }),
    J('a2-voie', 2, 50, 'Acte 2 — Partir ou rester (50 %)', { jour: ['>=', 410] }, [{ danse: { genre: 'debat' } }, { choix: 'voie' }], { jour: 410, acte: 2, saison: 'hiver', pop: 20000, fb: 120, miel: 200000, froid: 80, achats: { ponte: 1, alveole: 50, receptrices: 12, danse: 1, nourrisseuse: 1 }, vus: ['a1-essaimage', 'plan', 'a2-automne', 'a2-hiver', 'a2-silences', 'a2-reine'] }),
    J('a3-debut', 3, 60, 'Acte 3 — La Traversée ou le Siège', { tout: [{ vu: 'voie' }] }, [{ acte: 3 }, { peindre: 'ruines' }, { clic: 'voler' }], { jour: 420, acte: 3, saison: 'hiver', pop: 14000, fb: 80, miel: 250000, froid: 0, achats: { ponte: 1, alveole: 50, receptrices: 12, danse: 1, nourrisseuse: 1 }, drapeaux: { voie: 'partir' }, vus: ['a1-essaimage', 'plan', 'a2-automne', 'a2-hiver', 'a2-silences', 'a2-reine', 'a2-voie'] }),
    J('a3-fleur', 3, 99, 'Acte 3 — La Dernière Fleur (99 %)', { froid: ['>=', 950] }, [{ scene: 'cratere' }, { choix: 'geste' }, { clic: 'attente' }], { jour: 560, acte: 3, saison: 'hiver', pop: 10000, fb: 40, miel: 400000, froid: 960, etape: 5, achats: { ponte: 1, alveole: 50, receptrices: 12, danse: 1, nourrisseuse: 1 }, drapeaux: { voie: 'partir' }, vus: ['a1-essaimage', 'plan', 'a2-automne', 'a2-hiver', 'a2-voie', 'a3-debut'] }),
  ];
  const o = (id, libelle, sousTitre, effets, suite) => ({ id, libelle, sousTitre, effets: effets || [], suite: suite || ['Provisoire.'] });
  const choix = [
    { id: 'danse', pct: 1, texte: 'Une danseuse rentre. Tu la suis, ou tu restes au chaud ?', options: [o('suivre', 'Suivre la danse', 'exploratrices', [{ drapeau: { danse: 'suivie' } }]), o('ignorer', 'Rester', 'casanières', [{ drapeau: { danse: 'ignoree' } }])] },
    { id: 'plan', pct: 25, texte: 'Septembre. La tradition veut qu’on mette les faux-bourdons dehors.', options: [o('expulser', 'Les mettre dehors', '+30 % de réserves', [{ drapeau: { fauxBourdons: 'expulses' } }, { ajouter: { fb: -1 } }, { ajouter: { miel: 20000 } }]), o('garder', 'Les garder', 'ils mangent tout l’hiver', [{ drapeau: { fauxBourdons: 'gardes' } }])] },
    { id: 'voie', pct: 50, texte: 'Les éclaireuses dansent pour deux sites.', options: [o('partir', 'Partir', 'la Traversée', [{ drapeau: { voie: 'partir' } }, { essaimage: { abeilles: 0.4, stock: 0.2 } }]), o('rester', 'Rester', 'le Siège', [{ drapeau: { voie: 'rester' } }, { clic: 'ventiler' }])] },
    { id: 'geste', pct: 99, mode: 'attente', attente: 40, texte: 'La reine a faim, la fleur ne demande rien. Pour une fois, personne ne t’oblige à cliquer.', options: [o('cueillir', 'Cueillir', '', [{ drapeau: { fleur: 'cueillie' } }]), o('epargner', 'Épargner', '', [{ drapeau: { fleur: 'epargnee' } }])] },
  ];
  const evenements = [
    { id: 'ev-frelon', actes: [1, 2], poids: 2, quand: { pop: ['>=', 8000] }, textes: ['Un frelon fait du sur-place devant l’entrée.'], effets: [{ son: 'frelon' }, { danse: { genre: 'stop' } }, { tuer: { pop: 0.01 } }] },
    { id: 'ev-humain', actes: [1], poids: 1, quand: { pop: ['>=', 12000] }, unique: true, textes: ['Un humain en combinaison blanche soulève le toit.'], effets: [{ tuer: { pop: 0.02 } }] },
    { id: 'ev-faux-printemps', actes: [2], poids: 3, quand: { acte: 2 }, textes: ['Faux printemps.'], effets: [{ peindre: 'faux-printemps' }, { mod: { cle: 'prod', mul: 3, jours: 4 } }] },
    { id: 'ev-gel', actes: [2], poids: 2, quand: { acte: 2 }, textes: ['Le gel passe ramasser la mise.'], effets: [{ peindre: 'gel' }, { tuer: { pop: 0.05 } }] },
    { id: 'ev-nouvelles', actes: [1, 2], poids: 2, quand: { chants: ['>=', 100] }, textes: ['Nouvelles du Verger.'], effets: [] },
  ];
  const fins = ['cratere', 'couronne', 'arche', 'direction', 'zone'].map((id) => ({
    id, nom: 'Fin ' + id, quand: id === 'cratere' ? { tout: [{ drapeau: ['fleur', 'epargnee'] }, { drapeau: ['voie', 'partir'] }] } : id === 'couronne' ? { tout: [{ drapeau: ['fleur', 'cueillie'] }, { drapeau: ['voie', 'partir'] }] }
      : id === 'arche' ? { tout: [{ drapeau: ['fleur', 'epargnee'] }, { drapeau: ['voie', 'rester'] }] } : id === 'direction' ? { tout: [{ drapeau: ['fleur', 'cueillie'] }, { drapeau: ['voie', 'rester'] }] } : { champs: ['>=', 99] },
    scenes: ['Provisoire.'], epilogue: ['Provisoire : épilogue ' + id + '.'], variantes: { gardes: 'Les faux-bourdons ont été gardés.', expulses: 'Les faux-bourdons ont été expulsés.' },
    heritage: { id: 'h-' + id, nom: 'Héritage ' + id, desc: 'Provisoire.', effets: id === 'couronne' ? [{ mod: { cle: 'mPonte', mul: 1.2 } }] : id === 'direction' ? [{ ajouter: { miel: 500 } }] : [] },
    accueil: { gardes: 'Re-bonjour. Tu nous avais gardés.', expulses: 'Re-bonjour. Tu nous avais mis dehors.' }, carnet: { silhouette: 'Une fin à plier.' },
  }));
  const champs = [1, 2, 3, 4, 5].map((i) => ({ id: 'champ-' + i, angle: 100 + i * 32, distance: 0.6 + i * 0.5, fleur: 'lavande', texte: 'Provisoire : champ ' + i + ' trouvé.' }));
  g.RU_RECIT = {
    version: 1,
    ecrans: { ouverture: { titre: 'RUCHE', accroche: 'Tout commence par une fleur. Le reste est une question de calendrier.', bouton: 'Éclore' }, fin: { accroche: 'Tout recommence par une fleur. Le calendrier, cette fois, est neuf.', bouton: 'Le printemps suivant' }, printemps: { accroche: 'Le printemps suivant.', bouton: 'Éclore' } },
    interface: { compteurs: { nectar: 'Nectar', miel: 'Miel', cire: 'Cire', distance: 'Distance', froid: 'Froid' }, clic: { butiner: 'Butiner', sortie: 'Sortir', frisson: 'Frissonner', voler: 'Voler', ventiler: 'Ventiler', attente: '' } },
    pools: { mort: ['Trois départs ce matin, sans préavis ni pot.'], mortHiver: ['Le froid, qui n’est pas là, a quand même fait des victimes.'], naissance: ['Une nouvelle ouvrière : six semaines de carrière.'], burnout: ['Tu cliques vite, les ouvrières meurent vite.'] },
    sequences: { effondrement: ['Fin. Non : on reprend au jour {j}, les faux-bourdons ont gardé une copie.'] },
    jalons, choix, evenements, ameliorations, fleurs, marges: {}, revelations: [], fins,
    etapes: { traversee: [1, 2, 3, 4, 5].map((i) => ({ id: 'tv-' + i, nom: 'Étape ' + i, cout: 120 * i * i, scene: 'traversee-' + i, peindre: 'ruines', textes: ['Étape ' + i + '.'] })), siege: [1, 2, 3, 4, 5].map((i) => ({ id: 'sg-' + i, nom: 'Seuil ' + i, froid: 190 * i, textes: ['Seuil ' + i + '.'] })) },
    cache: { bug: { 7: 'Ceci est absolument un bug. Ne cherche pas.', 30: 'Tu insistes. C’est touchant.', 100: 'Bon. Garde le chiffre en tête.' }, carnetTouches: 20, carnet: ['14 avril', '9 avril', '2 avril', 'RAS'], reclamations: { 100: 'Réclamation enregistrée.' }, champs },
  };
})(typeof window !== 'undefined' ? window : globalThis);
