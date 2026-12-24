/* La Maison Patatras · 6. Une bulle (salle de bains, libre). Deux cents litres d'eau, un canard, une savonnette : une bulle.
   Écarts avec le papier : l'eau est comptée et tombe droit (aucune goutte perdue, donc aucune panne) ; la roue tire la goupille du bouchon au lieu de dérouler sa ficelle ; la bulle traverse toute la pièce pour aller se poser sur le bec de l'oie. */
(function () {
  'use strict';
  var F1 = { id: 'bonde', de: 'roue.axe', vers: 'baignoire.bouchon', par: [[-3.5, 4.75, -.1], [-2.45, 4.75, .1]], treuil: { objet: 'roue.roue', rayon: .08, sens: -1 }, mou: .3 }, F2 = { id: 'plonge', de: 'tasse.dosseret', vers: 'bras.bras', par: [[3.56, 4.3, -.1], [4.3, 4.3, -.1]], mou: .02 };
  globalThis.MP.machines.push({
    id: 'bulle', nom: 'Une bulle', piece: 'bain', montage: 'libre', decor: 'bain', tache: 'Faire une bulle de savon. Une.',
    mot: 'Deux cents litres, une bulle. J’en espérais deux.',
    pieces: [
      { id: 'chasse', piece: 'chasse', x: -4.9, y: 4.7, duree: 11 },
      { id: 'roue', piece: 'roue-chasse', x: -3.95, y: 3.5 },
      { id: 'rigole', piece: 'rigole', x: -3.55, y: 2.65, longueur: 1.3 },
      { id: 'baignoire', piece: 'baignoire', x: -1.7, y: 0 },
      { id: 'siphon', piece: 'siphon-verre', x: -.2, y: 1.7 },
      { id: 'savonnette', piece: 'savonnette', x: -.15, y: 2.42, chute: 1.65 },
      { id: 'bassine', piece: 'bassine', x: .75, y: 0 },
      { id: 'pente', piece: 'gouttiere', x: 1.02, y: 1.8, longueur: 1.9, pente: 9 },
      { id: 'tasse', piece: 'tasse-bascule', x: 3.22, y: 1.0 },
      { id: 'bras', piece: 'bras-bulle', x: 4.75, y: 1.95, longueur: 1, gonfle: 4, vers: [-9.1, .72, 1.3] },
      { id: 'planche', piece: 'etagere', x: 6.0, y: 1.75, longueur: 1.6 },
      { id: 'forge', piece: 'forge', x: 6.0, y: 1.75, ry: 180, duree: 7, portee: 1.6 }
    ],
    ficelles: [F1, F2,
      { id: 'brique', de: 'bras.verrou', vers: 'forge.brique', par: [[4.9, 4.3, .1], [6.1, 4.3, 0]], mou: .02 }
    ],
    depart: { objet: 'chasse.chaine', geste: 'tirer' },
    etapes: [
      { objet: 'chasse.reservoir', evenement: 'verse', avant: 2, suit: 'chasse.chaine', nom: 'La chaîne' },
      { objet: 'roue.roue', evenement: 'declenche', avant: 3, suit: 'chasse.reservoir', nom: 'La roue à aubes' },
      { objet: 'baignoire.cuve', evenement: 'etat', champ: 'bouche', min: 1, avant: 5, suit: 'baignoire.bouchon', fautif: 'baignoire.bouchon', nom: 'Le bouchon' },
      { objet: 'baignoire.cuve', evenement: 'etat', champ: 'niveau', min: .5, avant: 7, suit: 'baignoire.canard', nom: 'Le bain monte' },
      { objet: 'savonnette.planche', evenement: 'declenche', avant: 6, suit: 'baignoire.canard', nom: 'Le canard s’élève' },
      { objet: 'savonnette.savon', evenement: 'eclabousse', avant: 5, suit: 'savonnette.savon', nom: 'La savonnette' },
      { objet: 'siphon.siphon', evenement: 'verse', avant: 7, plan: 'moyen', nom: 'Le siphon se décide' },
      { objet: 'bassine.balle', evenement: 'libere', avant: 9, suit: 'bassine.balle', plan: 'moyen', nom: 'La mousse' },
      { objet: 'tasse.tasse', evenement: 'declenche', avant: 6, suit: 'bassine.balle', nom: 'La balle de celluloïd' },
      { objet: 'forge.brique', evenement: 'declenche', avant: 7, suit: 'bras.bras', plan: 'moyen', nom: 'Le bras à anneau' },
      { objet: 'bras.bulle', evenement: 'bulle', avant: 4, suit: 'forge.brique', nom: 'La brique et le soufflet' },
      { objet: 'bras.bulle', evenement: 'libere', avant: 7, suit: 'bras.bulle', plan: 'gros', nom: 'La bulle' },
      { objet: 'bras.bulle', evenement: 'etat', champ: 'posee', min: .05, avant: 13, suit: 'bras.bulle', plan: 'moyen', nom: 'Elle traverse' },
      { objet: 'bras.bulle', evenement: 'pic', avant: 4, plan: 'gros', ralenti: .3, nom: 'Pic' }
    ],
    but: [{ type: 'mp', objet: 'bras.bulle', champ: 'posee', min: 1, texte: 'Une bulle' }],
    reparer: { manquent: ['roue', 'siphon', 'tasse'], reserve: { 'roue-chasse': 1, 'siphon-verre': 1, 'tasse-bascule': 1, eponge: 1, 'seau-flottant': 1 }, solutions: [
      { nom: 'À l’identique', poses: [{ id: 'roue', piece: 'roue-chasse', x: -3.95, y: 3.5 }, { id: 'siphon', piece: 'siphon-verre', x: -.2, y: 1.7 }, { id: 'tasse', piece: 'tasse-bascule', x: 3.22, y: 1.0 }, { ficelle: F1 }, { ficelle: F2 }] },
      { nom: 'Une éponge à la place de la roue', poses: [{ id: 'eponge', piece: 'eponge', x: -3.55, y: 3.5 }, { id: 'siphon', piece: 'siphon-verre', x: -.2, y: 1.7 }, { id: 'tasse', piece: 'tasse-bascule', x: 3.22, y: 1.0 }, { ficelle: { id: 'bonde', de: 'eponge.dessous', vers: 'baignoire.bouchon', par: [[-3.55, 4.2, 0], [-2.45, 4.2, .1]], mou: .02 } }, { ficelle: F2 }] },
      { nom: 'Un seau qui flotte à la place du siphon', poses: [{ id: 'roue', piece: 'roue-chasse', x: -3.95, y: 3.5 }, { id: 'seau', piece: 'seau-flottant', x: -.2, y: 1.7 }, { id: 'tasse', piece: 'tasse-bascule', x: 3.22, y: 1.0 }, { ficelle: F1 }, { ficelle: F2 }] }
    ] },
    saboter: [
      { deplacer: 'bassine', vers: { dose: 2 }, promesse: 'Plus de savon, plus de bulle.' },
      { deplacer: 'forge', vers: { ry: 0 }, promesse: 'Il soufflera dans l’autre sens.' }
    ],
    bravo: 'Une bulle. Diamètre : un mètre soixante. Durée de vie : neuf secondes. Regrets : aucun.', ratees: ['Pas de bulle. Mais le sol n’a jamais été aussi propre.']
  });
})();
