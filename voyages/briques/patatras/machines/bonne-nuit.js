/* La Maison Patatras · 2. Bonne nuit (entrée, contre le mur). Quinze maillons pour éteindre une bougie : elle brûle elle-même la ficelle de son éteignoir. */
(function () {
  'use strict';
  globalThis.MP.machines.push({
    id: 'bonne-nuit', nom: 'Bonne nuit', piece: 'entree', montage: 'mur', decor: 'mur-papier', tache: 'Éteindre une bougie.',
    mot: 'Souffler dessus ? Et si je suis enrhumé ?',
    pieces: [
      { id: 'entree', piece: 'gouttiere', x: -5.6, y: 5.85, longueur: 2, pente: 7, butee: 1 },
      { id: 'rouge', piece: 'perchoir', x: -5.3, y: 5.82, pedale: false },
      { id: 'godet1', piece: 'godet', x: -2.85, y: 4.9, seuil: 2, billes: 1 },
      { id: 'godet2', piece: 'godet', x: -1.65, y: 4.15, seuil: 3, billes: 1 },
      { id: 'godet3', piece: 'godet', x: -.13, y: 3.35, seuil: 4, billes: 1 },
      { id: 'goulotte', piece: 'gouttiere', x: -.05, y: 3.05, longueur: 1.75, pente: 7 },
      { id: 'roue', piece: 'roue-poches', x: 1.55, y: 1.97 },
      { id: 'retour', piece: 'gouttiere', x: 1.5, y: 1.02, ry: 180, longueur: 4.4, pente: 3 },
      { id: 'plateau', piece: 'plateau', x: -2.93, y: .7, ry: 180 },
      { id: 'equerre', piece: 'equerre', x: -2.84, y: .1 },
      { id: 'wagon', piece: 'chariot', x: 2.6, y: .6, longueur: 1.4, pente: 5, charge: 'bougie', douceur: 2 },
      { id: 'eteignoir', piece: 'eteignoir', x: 4.4, y: 2.6, course: 1.9 }
    ],
    ficelles: [
      { id: 'longue', de: 'equerre.haut', vers: 'wagon.cale', par: [[-2.2, .3, .3], [0, .22, .3], [2.2, .5, .3]], mou: .12 },
      { id: 'meche', de: 'eteignoir.anneau', vers: [4.62, 1.1, 0], par: [[4.4, 4.6, 0], [4.62, 4.6, 0]] }
    ],
    depart: { objet: 'rouge.taquet', geste: 'armer' },
    etapes: [
      { objet: 'rouge.bille', evenement: 'bouge', avant: 3, nom: 'La petite porte verte' },
      { objet: 'godet1.godet', evenement: 'declenche', avant: 6, suit: 'rouge.bille', nom: 'Une bille, deux billes' },
      { objet: 'godet2.godet', evenement: 'declenche', avant: 7, suit: 'godet1.godet', nom: 'Trois billes' },
      { objet: 'godet3.godet', evenement: 'declenche', avant: 7, suit: 'godet2.godet', nom: 'Quatre billes' },
      { objet: 'roue.roue', evenement: 'declenche', avant: 9, suit: 'godet1.bille1', nom: 'La roue prend tout' },
      { objet: 'roue.roue', evenement: 'rearme', avant: 5, plan: 'moyen', nom: 'Le demi-tour' },
      { objet: 'plateau.plateau', evenement: 'declenche', avant: 10, suit: 'rouge.bille', nom: 'Le plateau' },
      { objet: 'equerre.equerre', evenement: 'declenche', avant: 4, nom: 'Le renvoi coudé' },
      { objet: 'wagon.chariot', evenement: 'declenche', avant: 3, nom: 'La longue ficelle' },
      { objet: 'wagon.chariot', evenement: 'bouge', d: 1.3, avant: 7, suit: 'wagon.chariot', nom: 'La bougie va à son destin' },
      { objet: 'meche', evenement: 'coupe', avant: 7, suit: 'wagon.charge', plan: 'gros', nom: 'La ficelle fume' },
      { objet: 'wagon.charge', evenement: 'eteint', avant: 4, suit: 'eteignoir.eteignoir', ralenti: .4, plan: 'moyen', nom: 'Noir' }
    ], but: [{ type: 'eteindre', objet: 'wagon.charge', texte: 'La bougie est éteinte' }],
    reparer: { manquent: ['godet2', 'equerre'], reserve: { godet: 1, gouttiere: 1, equerre: 1, bille: 1 }, solutions: [
      { nom: 'À l’identique', poses: [{ id: 'godet2', piece: 'godet', x: -1.65, y: 4.15, seuil: 3, billes: 1 }, { id: 'equerre', piece: 'equerre', x: -2.84, y: .1 }, { ficelle: { id: 'longue', de: 'equerre.haut', vers: 'wagon.cale', par: [[-2.2, .3, .3], [0, .22, .3], [2.2, .5, .3]], mou: .12 } }] },
      { nom: 'Un rail, et la bille de réserve', poses: [{ piece: 'gouttiere', x: -2.75, y: 4.6, longueur: 1, pente: 5 }, { piece: 'bille', x: -.97, y: 3.4 }, { id: 'equerre', piece: 'equerre', x: -2.84, y: .1 }, { ficelle: { id: 'longue', de: 'equerre.haut', vers: 'wagon.cale', par: [[-2.2, .3, .3], [0, .22, .3], [2.2, .5, .3]], mou: .12 } }] },
      { nom: 'Sans équerre : la ficelle passe par le plafond', poses: [{ id: 'godet2', piece: 'godet', x: -1.65, y: 4.15, seuil: 3, billes: 1 }, { ficelle: { id: 'longue', de: 'plateau.bord', vers: 'wagon.cale', par: [[-4.36, 6.2, -.2], [2.1, 6.2, -.2], [2.1, .75, -.1]], mou: .06 } }] }
    ] },
    saboter: [
      { deplacer: 'eteignoir', vers: { x: 3.7 }, promesse: 'Un peu plus à gauche. Pour voir.' },
      { deplacer: 'goulotte', vers: { longueur: 1.1 }, promesse: 'Elle est un peu longue, cette goulotte.' },
      { deplacer: 'roue', vers: { seuil: 1 }, promesse: 'Une roue plus impatiente.' }
    ],
    bravo: 'Une bougie de moins. Facture d’électricité : inchangée.', ratees: ['Elle brûle toujours. Elle a l’air de sourire.']
  });
})();
