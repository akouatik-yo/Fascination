/* La Maison Patatras · 1. La Tartine (cuisine, montage libre). Vingt maillons pour beurrer une tartine.
   L'aller, en haut et au fond (z = -0,6), de gauche à droite ; le retour, en bas et devant (z = 1), de droite à gauche. */
(function () {
  'use strict';
  var F = -.6, D = 1;
  globalThis.MP.machines.push({
    id: 'cuisine', nom: 'La Tartine', piece: 'cuisine', montage: 'libre', decor: 'cuisine', tache: 'Beurrer une tartine.',
    mot: 'Pour ne plus me salir les doigts. Prévoir une serpillière. Et une échelle.',
    pieces: [
      { id: 'rayon', piece: 'etagere', x: -4.75, y: 4.4, z: -.1, longueur: 3.2, profondeur: 1.7 },
      { id: 'biscuits', piece: 'dominos', x: -6.30, y: 4.4, z: 0.70, ry: 60, n: 10, courbe: 60, croissance: 1.03 },
      { id: 'bille', piece: 'perchoir', x: -2.85, y: 4.37, z: F, px: -.62, py: .03 },
      { id: 'cuilleres', piece: 'zigzag', x: -3.1, y: 4.39, z: F, etages: 3, largeur: 1.8, pente: 3 },
      { id: 'console', piece: 'etagere', x: -.1, y: 1.75, z: F, longueur: 1.4 },
      { id: 'regle', piece: 'bascule', x: -.07, y: 1.75, z: F, longueur: 2.4, penche: 14 },
      { id: 'robinet', piece: 'robinet', x: 1.55, y: 3.5, z: F, dose: 14, debit: 24 },
      { id: 'seau', piece: 'seau', x: 1.7, y: 2.35, z: F, course: 1.1, seuil: .75, gouttes: 320, douceur: 6 },
      { id: 'fonte', piece: 'poids', x: 2.6, y: 2.3, z: F, masse: 3 },
      { id: 'etagere', piece: 'etagere', x: 3.38, y: 3.2, z: F, longueur: 1.06 },
      { id: 'reveil', piece: 'reveil', x: 3.2, y: 3.2, z: F, duree: 9, allure: .4, hesite: .8 },
      { id: 'estrade', piece: 'cale', x: 5.2, y: 0, z: F, l: 2.4, h: .25, p: .7 },
      { id: 'louche', piece: 'catapulte', x: 5, y: .25, z: F, ry: 180, force: 1.2, arret: 40, px: .5 },
      { id: 'casserole', piece: 'entonnoir', x: 2.5, y: .95, z: F, largeur: 1.3 },
      { id: 'rigole', piece: 'gouttiere', x: 2.56, y: .57, z: F - .12, ry: -122.7, longueur: 1.75, pente: 14 },
      { id: 'botte', piece: 'botte', x: .85, y: 0, z: D, ry: 180, px: -.75, force: 1.1 },
      { id: 'sucre', piece: 'wagonnet', x: .45, y: 0, z: D, ry: 180, longueur: 1.1, douceur: .3 },
      { id: 'grille', piece: 'grille-pain', x: -1.65, y: 0, z: D, ry: 180, duree: 7, py: -.03, portee: 1.5, hauteur: .55 },
      { id: 'banc', piece: 'table', x: -3.5, y: 0, z: .85, longueur: 2.1, hauteur: .45, profondeur: 1.7 },
      { id: 'assiette', piece: 'beurrage', x: -3.15, y: .45, z: D, sens: -1 },
      { id: 'pantoufle', piece: 'cale', x: .6, y: 0, z: 1.75, l: 1, h: .3, p: .35 },
      { id: 'cloche', piece: 'cloche', x: -4.15, y: .45, z: .82 }
    ],
    ficelles: [
      { id: 'tirette', de: 'regle.gauche', vers: 'robinet.manette', par: [[-1.24, 5.1, F], [1.35, 5.1, F]], mou: .12 },
      { id: 'corde', de: 'seau.anse', vers: 'fonte.anneau', par: [[1.7, 4.7, F], [2.6, 4.7, F]], mou: .02 },
      { id: 'fil', de: 'fonte.dessous', vers: 'reveil.cle', par: [[2.6, 2.1, F], [2.95, 2.1, F]], mou: .5 }
    ],
    depart: { objet: 'biscuits.1', geste: 'pousser', dx: .35, dy: 0, dz: -.6, force: 1 },
    etapes: [
      { objet: 'biscuits.10', evenement: 'bouge', avant: 4, nom: 'La file de biscuits' },
      { objet: 'bille.bille', evenement: 'bouge', d: .1, avant: 3, nom: 'La bille s’en va' },
      { objet: 'bille.bille', evenement: 'arrive', zone: { x1: -1.6, y1: 4 }, avant: 7, suit: 'bille.bille', nom: 'Les cuillères' },
      { objet: 'regle.fleau', evenement: 'angle', min: 4, avant: 8, suit: 'bille.bille', nom: 'La règle bascule' },
      { objet: 'robinet.robinet', evenement: 'declenche', avant: 3, nom: 'Le robinet s’ouvre' },
      { objet: 'seau.seau', evenement: 'niveau', min: .3, avant: 9, plan: 'moyen', nom: 'Le seau se remplit' },
      { objet: 'seau.seau', evenement: 'libere', avant: 11, nom: 'Le seau est plein' },
      { objet: 'fonte.poids', evenement: 'bouge', d: .5, avant: 4, suit: 'seau.seau', nom: 'La fonte monte' },
      { objet: 'reveil.reveil', evenement: 'sonne', avant: 4, nom: 'Le réveil sonne' },
      { objet: 'reveil.reveil', evenement: 'arrive', zone: { y1: 2.8 }, avant: 9, suit: 'reveil.reveil', plan: 'gros', nom: 'Le réveil tombe' },
      { objet: 'louche.pedale', evenement: 'declenche', avant: 4, suit: 'reveil.reveil', nom: 'La louche se détend' },
      { objet: 'louche.bille', evenement: 'arrive', zone: { x0: 1.8, x1: 3.3, y1: 1.5 }, avant: 4, suit: 'louche.bille', ralenti: .35, nom: 'La noix dans la casserole' },
      { objet: 'louche.bille', evenement: 'arrive', zone: { z0: .3, y1: .9 }, avant: 5, suit: 'louche.bille', nom: 'La rigole' },
      { objet: 'botte.pedale', evenement: 'declenche', avant: 4, suit: 'louche.bille', nom: 'La pédale' },
      { objet: 'sucre.wagonnet', evenement: 'bouge', d: .2, avant: 3, nom: 'Le coup de pied' },
      { objet: 'grille.plateau', evenement: 'declenche', avant: 5, suit: 'sucre.wagonnet', nom: 'Le grille-pain chauffe' },
      { objet: 'grille.tartine', evenement: 'libere', avant: 10, nom: 'La tartine saute' },
      { objet: 'assiette.assiette', evenement: 'declenche', avant: 4, suit: 'grille.tartine', ralenti: .3, plan: 'moyen', nom: 'Dans l’assiette' },
      { objet: 'grille.tartine', evenement: 'beurre', avant: 5, suit: 'assiette.couteau', nom: 'Le couteau arrive' },
      { objet: 'cloche.cloche', evenement: 'sonne', avant: 6, suit: 'assiette.couteau', plan: 'gros', nom: 'Servi' }
    ],
    but: [{ type: 'etat', objet: 'grille.tartine', champ: 'beurre', min: .7, texte: 'La tartine est beurrée' }, { type: 'declencher', objet: 'cloche.cloche', texte: 'La cloche sonne' }],
    reparer: { manquent: ['fonte', 'rigole'], reserve: { poids: 1, gouttiere: 2, dominos: 1, cale: 2 }, solutions: [
      { nom: 'À l’identique', poses: [{ id: 'fonte', piece: 'poids', x: 2.6, y: 2.3, z: F, masse: 3 }, { id: 'rigole', piece: 'gouttiere', x: 2.56, y: .57, z: F - .12, ry: -122.7, longueur: 1.75, pente: 14 }, { ficelle: { id: 'corde', de: 'seau.anse', vers: 'fonte.anneau', par: [[1.7, 4.7, F], [2.6, 4.7, F]], mou: .02 } }, { ficelle: { id: 'fil', de: 'fonte.dessous', vers: 'reveil.cle', par: [[2.6, 2.1, F], [2.95, 2.1, F]], mou: .5 } }] },
      { nom: 'Sans contrepoids : le seau tire tout seul', poses: [{ ficelle: { id: 'fil', de: 'seau.anse', vers: 'reveil.cle', par: [[1.7, 4.7, F], [2.9, 4.7, F]], mou: .4 } }, { id: 'rigole', piece: 'gouttiere', x: 2.56, y: .57, z: F - .12, ry: -122.7, longueur: 1.75, pente: 14 }] },
      { nom: 'Une rigole en deux morceaux', poses: [{ ficelle: { id: 'fil', de: 'seau.anse', vers: 'reveil.cle', par: [[1.7, 4.7, F], [2.9, 4.7, F]], mou: .4 } }, { piece: 'gouttiere', x: 2.56, y: .57, z: F - .12, ry: -122.7, longueur: .95, pente: 10 }, { piece: 'gouttiere', x: 2.12, y: .32, z: -.04, ry: -122.7, longueur: .95, pente: 12 }] }
    ] },
    saboter: [
      { deplacer: 'grille', vers: { ry: 0, px: .55 }, promesse: 'Elle va sauter de l’autre côté.' },
      { deplacer: 'seau', vers: { x: 1.15 }, promesse: 'Le seau ? Juste à côté.' },
      { deplacer: 'reveil', vers: { ry: 180 }, promesse: 'Et s’il partait de l’autre côté ?' }
    ],
    bravo: 'Une tartine. Moins d’une minute. L’avenir.', ratees: ['Le pain est cru. Le beurre est vexé.', 'Presque. Le petit déjeuner devient un déjeuner.']
  });
})();
