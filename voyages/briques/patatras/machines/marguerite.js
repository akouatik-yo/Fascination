/* La Maison Patatras · 10. La Marguerite (jardin, libre). Le vent passe de porte en porte, puis tout dépend d'une plume. Seize maillons pour trois gouttes d'eau.
   Écarts avec le papier : les moulins se passent le souffle (la règle se voit mieux) ; la plume suit une trajectoire écrite, mais c'est son contact avec le plateau qui déclenche. */
(function () {
  'use strict';
  globalThis.MP.machines.push({
    id: 'marguerite', nom: 'La Marguerite', piece: 'jardin', montage: 'libre', decor: 'jardin', tache: 'Arroser une fleur.',
    mot: 'Arrosage automatique. Fonctionne par beau temps venteux. Rare.',
    pieces: [
      { id: 'forge', piece: 'forge', x: -5.3, y: 0, z: 1, duree: 7, portee: 1.2 },
      { id: 'm1', piece: 'moulin', x: -4.15, y: 0, z: 1, couleur: '#d8432f' },
      { id: 'm2', piece: 'moulin', x: -3.5, y: 0, z: 1, couleur: '#e8a92e' },
      { id: 'm3', piece: 'moulin', x: -2.85, y: 0, z: 1, couleur: '#3f8f4a' },
      { id: 'm4', piece: 'moulin', x: -2.2, y: 0, z: 1, couleur: '#4f86a6' },
      { id: 'm5', piece: 'moulin', x: -1.55, y: 0, z: 1, couleur: '#d8432f' },
      { id: 'helice', piece: 'helice', x: -5.2, y: 3.5, z: -.5 },
      { id: 'drap', piece: 'drap', x: -2.2, y: 4.75, z: -.3 },
      { id: 'chariot', piece: 'chariot-voile', x: -.65, y: 0, z: -1.3, course: 2.4 },
      { id: 'butoir', piece: 'butoir', x: 2.6, y: 0, z: -1.3 },
      { id: 'cerf', piece: 'cerf-volant', x: 3.3, y: 2.3, z: -1.1, course: 2.7 },
      { id: 'nid', piece: 'nid', x: .05, y: 5.3, z: .2, chute: 4.74, lenteur: 1.9 },
      { id: 'balance', piece: 'balance', x: 1.45, y: 0, z: .35 },
      { id: 'poids', piece: 'poids', x: 6.15, y: 1.9, z: -.2, masse: 10, course: 1.1, douceur: 3 },
      { id: 'epouvantail', piece: 'epouvantail', x: 5.3, y: 0, z: .4, bras: 1.55, hauteur: 2.75 },
      { id: 'fleur', piece: 'marguerite', x: 3.2, y: 0, z: .4 },
      { id: 'riflard', piece: 'pare-pluie', x: 6.75, y: 1.6, z: 1.3 }
    ],
    ficelles: [
      { id: 'pince', de: 'm5.axe', vers: 'drap.pince', par: [[-1.55, 4.95, .9], [-2.75, 5.35, -.2]], treuil: { objet: 'm5.moulin', rayon: .035, sens: -1 }, mou: .3 },
      { id: 'bobine', de: 'butoir.levier', vers: 'cerf.queue', par: [[2.45, 1.65, -1.25]] },
      { id: 'secoue', de: 'cerf.bride', vers: 'nid.nid', par: [[2.6, 1.55, -1.1], [-1.3, 1.55, -1.0], [-1.3, 5.3, -.1]], mou: 1.5 },
      { id: 'aiguille', de: 'balance.droite', vers: 'poids.dessous', par: [[2.5, .12, .1], [6.15, .12, -.2]], mou: .02 },
      { id: 'jupe', de: 'poids.anneau', vers: 'epouvantail.jupe', par: [[6.15, 3.3, -.1], [5.75, 3.3, .2]], mou: .1 }
    ],
    depart: { objet: 'forge.brique', geste: 'presse' },
    etapes: [
      { objet: 'forge.soufflet', evenement: 'souffle', avant: 3, suit: 'forge.brique', nom: 'La brique et le soufflet' },
      { objet: 'm5.moulin', evenement: 'declenche', avant: 6, suit: 'm3.moulin', nom: 'Cinq moulins de papier' },
      { objet: 'drap.drap', evenement: 'declenche', avant: 5, suit: 'm5.moulin', nom: 'La pince à linge' },
      { objet: 'drap.drap', evenement: 'souffle', avant: 3, plan: 'moyen', nom: 'Le drap tombe' },
      { objet: 'butoir.butoir', evenement: 'declenche', avant: 6, suit: 'chariot.chariot', nom: 'Le chariot à voile' },
      { objet: 'cerf.cerf', evenement: 'declenche', avant: 3, nom: 'La bobine' },
      { objet: 'nid.nid', evenement: 'declenche', avant: 4, suit: 'cerf.cerf', nom: 'Le cerf-volant' },
      { objet: 'nid.plume', evenement: 'libere', avant: 3, plan: 'moyen', nom: 'Le nid' },
      { objet: 'balance.fleau', evenement: 'declenche', avant: 13, suit: 'nid.plume', plan: 'moyen', nom: 'La plume' },
      { objet: 'poids.poids', evenement: 'declenche', avant: 3, suit: 'balance.fleau', nom: 'La balance' },
      { objet: 'epouvantail.bras', evenement: 'cran', avant: 6, suit: 'poids.poids', nom: 'L’épouvantail' },
      { objet: 'fleur.fleur', evenement: 'etat', champ: 'arrosee', min: 1, avant: 5, suit: 'epouvantail.arrosoir', plan: 'gros', ralenti: .4, nom: 'La première goutte' },
      { objet: 'fleur.fleur', evenement: 'etat', champ: 'arrosee', min: 3, avant: 4, plan: 'gros', nom: 'Trois gouttes' },
      { objet: 'fleur.fleur', evenement: 'pluie', avant: 4, plan: 'large', nom: 'Il pleut' }
    ],
    but: [{ type: 'mp', objet: 'fleur.fleur', champ: 'arrosee', min: 4, texte: 'La fleur a reçu ses gouttes' }],
    reparer: { manquent: ['m3', 'm4', 'chariot'], reserve: { moulin: 2, 'chariot-voile': 1, forge: 1 }, solutions: [
      { nom: 'À l’identique', poses: [{ id: 'm3', piece: 'moulin', x: -2.85, y: 0, z: 1 }, { id: 'm4', piece: 'moulin', x: -2.2, y: 0, z: 1 }, { id: 'chariot', piece: 'chariot-voile', x: -.65, y: 0, z: -1.3, course: 2.4 }] },
      { nom: 'Un mouchoir en guise de voile', poses: [{ id: 'm3', piece: 'moulin', x: -2.85, y: 0, z: 1 }, { id: 'm4', piece: 'moulin', x: -2.2, y: 0, z: 1 }, { id: 'chariot', piece: 'chariot-voile', x: -.65, y: 0, z: -1.3, course: 2.4, toile: .5 }] },
      { nom: 'Un seul grand moulin, qui souffle loin', poses: [{ id: 'm3', piece: 'moulin', x: -2.8, y: 0, z: 1, portee: 1.4 }, { id: 'chariot', piece: 'chariot-voile', x: -.65, y: 0, z: -1.3, course: 2.4 }] }
    ] },
    saboter: [
      { deplacer: 'chariot', vers: { course: 7.5, z: -2.6 }, promesse: 'Plus de vent, plus loin.' },
      { deplacer: 'helice', vers: { ry: 180, x: -5.2 }, promesse: 'Elle décoiffait tout le monde.' }
    ],
    bravo: 'La fleur a reçu trois gouttes. Le reste du jardin, quarante litres.', ratees: ['La fleur attend. Elle a l’habitude des ingénieurs.']
  });
})();
