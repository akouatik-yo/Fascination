/* La Maison Patatras · 12. Clair de lune (observatoire, libre). Un rayon, trois miroirs, deux loupes et un ballon noir, pour allumer une bougie au moment où le jour se lève.
   Écarts avec le papier : le second trajet du rayon est à l'horizontale (la lune-miroir pivote d'un quart de tour, le miroir C est au bout) au lieu d'un biais ; l'éclipse est celle des planètes qui coupent le rayon, pas un noir complet. */
(function () {
  'use strict';
  var F2 = { id: 'tirer-b', de: 'coupelle.droite', vers: 'b.levier', par: [[.62, .28, -.2], [1.0, .28, -.3]] }, F3 = { id: 'retient', de: 'ballon.noeud', vers: 'planetaire.goupille', par: [[1.95, 5.7, -.3], [2.5, 5.7, -.4]], mou: .1 };
  globalThis.MP.machines.push({
    id: 'clair-de-lune', nom: 'Clair de lune', piece: 'observatoire', montage: 'libre', decor: 'observatoire', tache: 'Allumer une bougie.',
    mot: 'L’allumette est une invention brutale. Je préfère la Lune, à 384 400 km.',
    pieces: [
      { id: 'manivelle', piece: 'manivelle', x: -5.3, y: 2.1, tours: 2, duree: 3 },
      { id: 'coupole', piece: 'coupole', x: -3.6, y: 5.75 },
      { id: 'a', piece: 'miroir', x: -3.6, y: 1.2, angle: -45 },
      { id: 'loupe1', piece: 'loupe', x: -1.9, y: 1.2 },
      { id: 'glacon', piece: 'glacon', x: -.55, y: 1.2, duree: 6 },
      { id: 'coupelle', piece: 'coupelle', x: -.1, y: .32 },
      { id: 'b', piece: 'miroir', x: 1.6, y: 1.2, angle: 0, cran: 45 },
      { id: 'ballon', piece: 'ballon-noir', x: 1.6, y: 3.1, duree: 4 },
      { id: 'planetaire', piece: 'planetaire', x: 2.6, y: 4.4, rayon: 1, duree: 8 },
      { id: 'telescope', piece: 'telescope', x: -1.1, y: 4.4 },
      { id: 'etoile', piece: 'etoile-filante', x: -4.7, y: 5.55, longueur: 9, pente: 6 },
      { id: 'c', piece: 'miroir', x: 4.8, y: 4.4, angle: -45 },
      { id: 'cache', piece: 'cache', x: 4.8, y: 4.4 },
      { id: 'loupe2', piece: 'loupe', x: 4.8, y: 2.2, debout: 0 },
      { id: 'table', piece: 'table', x: 4.8, y: 0, longueur: 1.4, hauteur: .5, profondeur: 1 },
      { id: 'bougie', piece: 'bougie-eteinte', x: 4.8, y: .5 },
      { id: 'pantoufle', piece: 'chausson', x: -5.5, y: .85 },
      { id: 'planchette', piece: 'etagere', x: -5.5, y: .85, longueur: .8 }
    ],
    ficelles: [
      { id: 'enroule', de: 'manivelle.axe', vers: 'coupole.volet', par: [[-5.3, 5.3, 0], [-4.6, 5.3, 0]], treuil: { objet: 'manivelle.roue', rayon: .08, sens: -1 }, mou: .5 },
      F2, F3,
      { id: 'roussie', de: 'etoile.etoile', vers: [-4.7, 3.3, .3] },
      { id: 'cran', de: 'cache.bas', vers: 'planetaire.cran', par: [[4.0, 3.1, .1], [2.8, 3.1, -.3]] }
    ],
    depart: { objet: 'manivelle.roue', geste: 'tirer' },
    etapes: [
      { objet: 'coupole.volet', evenement: 'declenche', avant: 5, suit: 'manivelle.roue', nom: 'La manivelle' },
      { objet: 'a.miroir', evenement: 'etat', champ: 'expo', min: .02, avant: 5, suit: 'coupole.volet', nom: 'Un rayon tombe' },
      { objet: 'glacon.glacon', evenement: 'etat', champ: 'expo', min: .1, avant: 4, suit: 'loupe1.loupe', nom: 'La première loupe' },
      { objet: 'glacon.etoile', evenement: 'libere', avant: 9, suit: 'glacon.glacon', plan: 'gros', nom: 'Le glaçon pleure' },
      { objet: 'coupelle.bras', evenement: 'declenche', avant: 4, suit: 'glacon.etoile', nom: 'L’étoile de fer' },
      { objet: 'b.miroir', evenement: 'etat', champ: 'expo', min: .02, avant: 5, suit: 'coupelle.bras', nom: 'Le miroir B' },
      { objet: 'ballon.ballon', evenement: 'eclate', avant: 14, suit: 'ballon.ballon', plan: 'moyen', ralenti: .8, nom: 'Le ballon noir' },
      { objet: 'planetaire.moyeu', evenement: 'came', avant: 3, nom: 'Le planétaire' },
      { objet: 'planetaire.moyeu', evenement: 'cran', avant: 10, suit: 'planetaire.lune', plan: 'moyen', nom: 'L’éclipse' },
      { objet: 'telescope.lentille', evenement: 'etat', champ: 'expo', min: .15, avant: 4, suit: 'telescope.telescope', nom: 'Le télescope' },
      { objet: 'roussie', evenement: 'coupe', avant: 6, plan: 'gros', nom: 'La ficelle roussit' },
      { objet: 'cache.cache', evenement: 'declenche', avant: 6, suit: 'etoile.etoile', plan: 'large', nom: 'L’étoile filante' },
      { objet: 'c.miroir', evenement: 'etat', champ: 'expo', min: .02, avant: 5, suit: 'planetaire.lune', plan: 'large', nom: 'Le grand trait' },
      { objet: 'bougie.bougie', evenement: 'feu', avant: 7, suit: 'planetaire.lune', nom: 'La mèche' }
    ],
    but: [{ type: 'mp', objet: 'bougie.bougie', champ: 'allumee', texte: 'La bougie est allumée' }],
    reparer: { manquent: ['b', 'ballon', 'loupe2'], reserve: { miroir: 2, loupe: 1, 'ballon-noir': 1 }, solutions: [
      { nom: 'À l’identique', poses: [{ id: 'b', piece: 'miroir', x: 1.6, y: 1.2, angle: 0, cran: 45 }, { id: 'ballon', piece: 'ballon-noir', x: 1.6, y: 3.1, duree: 4 }, { id: 'loupe2', piece: 'loupe', x: 4.8, y: 2.2, debout: 0 }, { ficelle: F2 }, { ficelle: F3 }] },
      { nom: 'Une cuillère polie et un bocal d’eau', poses: [{ id: 'b', piece: 'miroir', x: 1.6, y: 1.2, angle: 45, cran: 0, cuillere: 1 }, { id: 'ballon', piece: 'ballon-noir', x: 1.6, y: 3.1, duree: 4 }, { id: 'loupe2', piece: 'loupe', x: 4.8, y: 1.9, debout: 0, bocal: 1 }, { ficelle: F3 }] },
      { nom: 'Le ballon rouge, qui prend son temps', poses: [{ id: 'b', piece: 'miroir', x: 1.6, y: 1.2, angle: 0, cran: 45 }, { id: 'ballon', piece: 'ballon-noir', x: 1.6, y: 2.8, duree: 3, noir: 0 }, { id: 'loupe2', piece: 'loupe', x: 4.8, y: 2.2, debout: 0 }, { ficelle: F2 }, { ficelle: { id: 'retient', de: 'ballon.noeud', vers: 'planetaire.goupille', par: [[1.95, 5.7, -.3], [2.5, 5.7, -.4]], mou: .1 } }] }
    ] },
    saboter: [
      { deplacer: 'a', vers: { angle: 45 }, promesse: 'Juste pour voir ce qu’il éclaire.' },
      { deplacer: 'glacon', vers: { duree: 400 }, promesse: 'Il fait chaud ici. Un plus gros tiendra mieux.' }
    ],
    bravo: 'Une bougie. Distance parcourue par la lumière : 384 400 km, plus la largeur de la pièce.', ratees: ['Toujours noir. Essaie de cligner des yeux.']
  });
})();
