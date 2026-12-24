/* La Maison Patatras · 9. Debout ! (chambre, contre le mur). Rien ne se touche : les pièces s'entendent. Dix-sept maillons pour réveiller une oie ; c'est le silence qui y parvient.
   Écarts avec le papier : les réveils se passent le mot de droite à gauche (le dernier est à côté du tambour) ; le silence général vient de la même ficelle que l'édredon, mais seulement s'il a bien couvert les réveils. */
(function () {
  'use strict';
  var LONGUE = [[-4.2, 5.75, -.1], [-.62, 5.75, -.1]];
  globalThis.MP.machines.push({
    id: 'debout', nom: 'Debout !', piece: 'chambre', montage: 'mur', decor: 'chambre', tache: 'Réveiller l’oie.',
    mot: 'Trente et un réveils n’ont pas suffi. J’ai donc ajouté un tambour.',
    pieces: [
      { id: 'coucou', piece: 'coucou', x: -5.1, y: 4.0, note: 'verte' },
      { id: 'verte', piece: 'oreille', x: -3.45, y: 4.65, note: 'verte', portee: 5 },
      { id: 'e1', piece: 'etagere', x: -2.1, y: 3.45, longueur: 2.6 },
      { id: 'metronome', piece: 'metronome', x: -2.8, y: 3.45, coups: 4, periode: .9 },
      { id: 'phono', piece: 'phonographe', x: -1.5, y: 3.45 },
      { id: 'e2', piece: 'etagere', x: 1.05, y: 4.3, longueur: 2.6, profondeur: .6 },
      { id: 'v1', piece: 'verre', x: .1, y: 4.3, note: 'jaune', eau: .75 },
      { id: 'v2', piece: 'verre', x: .58, y: 4.3, note: 'orange', eau: .6 },
      { id: 'v3', piece: 'verre', x: 1.06, y: 4.3, note: 'rose', eau: .48 },
      { id: 'v4', piece: 'verre', x: 1.54, y: 4.3, note: 'violette', eau: .36 },
      { id: 'v5', piece: 'verre', x: 2.02, y: 4.3, note: 'bleue', eau: .25, boule: 1 },
      { id: 'carillon', piece: 'carillon', x: 2.36, y: 4.5, marches: 5, haut: .17 },
      { id: 'panier', piece: 'panier', x: 5.0, y: 2.65 },
      { id: 'rouge', piece: 'oreille', x: 5.2, y: 4.55, note: 'rouge', portee: 5 },
      { id: 'e3', piece: 'etagere', x: 1.85, y: 1.95, longueur: 5.2 },
      { id: 'reveils', piece: 'reveils', x: 3.95, y: 1.95, ry: 180, n: 4, duree: 30 },
      { id: 'reveils2', piece: 'reveils', x: 1.45, y: 1.95, ry: 180, n: 4, duree: 30 },
      { id: 'edredon', piece: 'edredon', x: 1.8, y: 2.2, largeur: 5.1, chute: 1.15 },
      { id: 'caisse', piece: 'grosse-caisse', x: -2.0, y: 0, coups: 20, pour: 3 },
      { id: 'corne', piece: 'corne', x: -4.75, y: 0 },
      { id: 'sono', piece: 'sonometre', x: -4.9, y: 2.35, seuil: 2.6 },
      { id: 'lit', piece: 'dormeur', x: 3.3, y: 0 }
    ],
    ficelles: [
      { id: 'f1', de: 'verte.aiguille', vers: 'metronome.tige', par: [[-2.8, 5.35, 0]] },
      { id: 'f2', de: 'metronome.patte', vers: 'phono.bras', par: [[-2.35, 5.1, .1], [-1.7, 5.1, .4]] },
      { id: 'f3', de: 'rouge.aiguille', vers: 'reveils.premier', par: [[5.75, 5.3, .1], [4.4, 5.3, .1], [4.4, 3.2, .1]] },
      { id: 'f4', de: 'reveils.dernier', vers: 'reveils2.premier', par: [[2.2, 1.62, .1]] },
      { id: 'f5', de: 'reveils2.dernier', vers: 'caisse.poids', par: [[-.1, 2.6, .1], [-1.0, 2.6, .1]] },
      { id: 'f6', de: 'caisse.sortie', vers: 'corne.poire', par: [[-3.2, .5, .3]] },
      { id: 'longue', de: 'sono.butee', vers: 'edredon.agrafe', par: LONGUE }
    ],
    depart: { objet: 'coucou.oiseau', geste: 'tirer' },
    etapes: [
      { objet: 'coucou.maison', evenement: 'note', avant: 3, suit: 'coucou.oiseau', nom: 'Le coucou, une fois' },
      { objet: 'verte.oreille', evenement: 'entend', avant: 3, nom: 'L’oreille verte' },
      { objet: 'metronome.tige', evenement: 'declenche', avant: 3, nom: 'Le métronome' },
      { objet: 'phono.bras', evenement: 'declenche', avant: 7, suit: 'metronome.tige', nom: 'Quatre battements' },
      { objet: 'v5.verre', evenement: 'entend', avant: 11, suit: 'phono.caisse', plan: 'large', fautif: 'v5.verre', nom: 'La berceuse' },
      { objet: 'v5.boule', evenement: 'libere', avant: 5, suit: 'v5.boule', plan: 'gros', nom: 'La boule de sureau' },
      { objet: 'carillon.lame5', evenement: 'note', avant: 7, suit: 'v5.boule', nom: 'L’escalier de clochettes' },
      { objet: 'rouge.oreille', evenement: 'entend', avant: 3, nom: 'L’oreille rouge' },
      { objet: 'reveils.r1', evenement: 'sonne', avant: 3, nom: 'Le premier réveil' },
      { objet: 'reveils2.r4', evenement: 'sonne', avant: 9, suit: 'reveils2.r2', nom: 'Les huit réveils' },
      { objet: 'caisse.caisse', evenement: 'came', avant: 4, nom: 'BOUM' },
      { objet: 'corne.corne', evenement: 'sonne', avant: 6, suit: 'caisse.caisse', nom: 'La corne de brume' },
      { objet: 'sono.aiguille', evenement: 'declenche', avant: 7, suit: 'sono.aiguille', plan: 'gros', nom: 'L’aiguille au rouge' },
      { objet: 'edredon.edredon', evenement: 'etouffe', avant: 4, suit: 'edredon.edredon', ralenti: .3, plan: 'large', nom: 'L’édredon' },
      { objet: 'lit.lit', evenement: 'silence', avant: 6, plan: 'moyen', nom: 'Le silence' }
    ],
    but: [{ type: 'mp', objet: 'lit.lit', champ: 'reveille', texte: 'L’oie a ouvert un œil' }],
    reparer: { manquent: ['rouge', 'reveils2'], reserve: { oreille: 1, reveils: 1, cymbale: 1, carillon: 1 }, solutions: [
      { nom: 'À l’identique', poses: [{ id: 'rouge', piece: 'oreille', x: 5.2, y: 4.55, note: 'rouge', portee: 5 }, { ficelle: { id: 'f3', de: 'rouge.aiguille', vers: 'reveils.premier', par: [[5.75, 5.3, .1], [4.4, 5.3, .1], [4.4, 3.2, .1]] } }, { id: 'reveils2', piece: 'reveils', x: 1.45, y: 1.95, ry: 180, n: 4, duree: 30 }, { ficelle: { id: 'f4', de: 'reveils.dernier', vers: 'reveils2.premier', par: [[2.2, 1.62, .1]] } }, { ficelle: { id: 'f5', de: 'reveils2.dernier', vers: 'caisse.poids', par: [[-.1, 2.6, .1], [-1.0, 2.6, .1]] } }] },
      { nom: 'L’autre oreille verte, et la dernière marche repeinte', poses: [{ id: 'rouge', piece: 'oreille', x: 5.2, y: 4.55, note: 'verte', portee: 5 }, { id: 'carillon', piece: 'carillon', x: 2.36, y: 4.5, marches: 5, haut: .17, derniere: 'verte' }, { ficelle: { id: 'f3', de: 'rouge.aiguille', vers: 'reveils.premier', par: [[5.75, 5.3, .1], [4.4, 5.3, .1], [4.4, 3.2, .1]] } }, { id: 'reveils2', piece: 'reveils', x: 1.45, y: 1.95, ry: 180, n: 4, duree: 30 }, { ficelle: { id: 'f4', de: 'reveils.dernier', vers: 'reveils2.premier', par: [[2.2, 1.62, .1]] } }, { ficelle: { id: 'f5', de: 'reveils2.dernier', vers: 'caisse.poids', par: [[-.1, 2.6, .1], [-1.0, 2.6, .1]] } }] },
      { nom: 'Des cymbales à la place des quatre réveils', poses: [{ id: 'rouge', piece: 'oreille', x: 5.2, y: 4.55, note: 'rouge', portee: 5 }, { ficelle: { id: 'f3', de: 'rouge.aiguille', vers: 'reveils.premier', par: [[5.75, 5.3, .1], [4.4, 5.3, .1], [4.4, 3.2, .1]] } }, { id: 'cymbale', piece: 'cymbale', x: .4, y: 1.95, ry: 180 }, { ficelle: { id: 'f4', de: 'reveils.dernier', vers: 'cymbale.ficelle', par: [[2.0, 2.2, .1]] } }, { ficelle: { id: 'f5', de: 'cymbale.sortie', vers: 'caisse.poids', par: [[.6, 1.7, -.2], [-1.0, 2.6, .1]] } }] }
    ] },
    saboter: [
      { deplacer: 'edredon', vers: { largeur: 1.4 }, promesse: 'Il fait trop chaud. Un mouchoir suffira.' },
      { deplacer: 'sono', vers: { seuil: .2 }, promesse: 'Il entendra mieux.' }
    ],
    bravo: 'Réveillée. Humeur : à vérifier.', ratees: ['Elle dort. Même toi, tu commences à bâiller.']
  });
})();
