/* Voyages — briques/artifice · le magasin : toutes les pièces, en DONNÉES (modèle de artifice-pieces.js)
   ARTIFICE_MAGASIN = { FAMILLES: [{ id, nom, court }], PIECES: [description…], PAR_ID, PALETTE }
   Aucune fonction ici : chaque pièce se sérialise telle quelle en JSON (magasin, bac à sable, compositeur).
   Noms et familles d'après la tradition pyrotechnique et les catalogues des archives du lot 4 ; nombres choisis ici. */
(function () {
  'use strict';
  const FAMILLES = [
    { id: 'pivoines', nom: 'Pivoines et chrysanthèmes', court: 'Pivoines' },
    { id: 'saules', nom: 'Saules, kamuros et palmiers', court: 'Saules' },
    { id: 'figures', nom: 'Anneaux et figures', court: 'Figures' },
    { id: 'effets', nom: 'Strobes, crépitants, poissons, marrons', court: 'Effets' },
    { id: 'etages', nom: 'Bombes à étages et bombes de bombes', court: 'Étages' },
    { id: 'chandelles', nom: 'Chandelles romaines', court: 'Chandelles' },
    { id: 'batteries', nom: 'Compacts et batteries', court: 'Batteries' },
    { id: 'fontaines', nom: 'Fontaines, volcans, cascades', court: 'Fontaines' },
    { id: 'roues', nom: 'Soleils, roues et tourbillons', court: 'Roues' },
    { id: 'mines', nom: 'Mines et mortiers en salves', court: 'Mines' },
    { id: 'fusees', nom: 'Fusées et comètes', court: 'Fusées' },
    { id: 'sol', nom: 'Bengales, cierges, pétards, fumigènes', court: 'Au sol' },
    { id: 'spectacle', nom: 'Feux au sol de spectacle', court: 'Spectacle' },
  ];
  // la palette proposée à l'achat : les sels, puis l'or, l'argent, le blanc (corps noir), puis les mélanges
  const PALETTE = {
    sels: ['rouge', 'carmin', 'orange', 'jaune', 'citron', 'vert', 'turquoise', 'bleu', 'violet', 'pourpre', 'rose', 'lilas'],
    metaux: ['or', 'argent', 'blanc'],
    speciales: ['hasard', 'arcenciel'],
    calibres: { bombe: [50, 75, 100, 125, 150, 200, 300], salve: [50, 75, 100], chandelle: [10, 15, 20, 25, 30, 40], batterie: [20, 25, 30, 40, 50],
      fusee: [25, 40, 50, 75], mine: [30, 50, 75, 100], comete: [30, 50, 75, 100], fontaine: [20, 30, 50, 75], rampe: [30, 50], cascade: [30, 50],
      roue: [30, 50, 75], tourbillon: [20, 30], girandole: [30, 40], bengale: [20, 30, 50], cierge: [8, 10, 12], petard: [10, 15, 20, 30], chapelet: [10, 15],
      fumigene: [30, 40, 60], lance: [20, 30, 40] },
  };
  const P = [];
  const p = (fam, d) => P.push(Object.assign({ famille: fam }, d));

  // ─── Pivoines et chrysanthèmes ───
  p('pivoines', { id: 'pivoine', nom: 'Pivoine', motif: 'sphere', type: 'bombe', calibre: 100, couleurs: ['rouge'], choix: 1, desc: 'Une sphère nette d’étoiles colorées, sans traînée.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 170 }] });
  p('pivoines', { id: 'pivoine-bicolore', nom: 'Pivoine bicolore', motif: 'sphere2', type: 'bombe', calibre: 100, couleurs: ['vert', 'violet'], choix: 2, desc: 'Deux couleurs mêlées dans la même sphère.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 180, couleur: 'melange' }] });
  p('pivoines', { id: 'pivoine-pistil', nom: 'Pivoine à pistil', motif: 'pistil', type: 'bombe', calibre: 100, couleurs: ['bleu', 'citron'], choix: 2, desc: 'Des pétales d’une couleur autour d’un cœur d’une autre.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 150, couleur: 0, vitesse: 1.05 }, { effet: 'sphere', etoile: 'nette', n: 60, couleur: 1, vitesse: 0.45 }] });
  p('pivoines', { id: 'multi-petales', nom: 'Pivoine à trois pétales', motif: 'petales', type: 'bombe', calibre: 125, couleurs: ['rouge', 'blanc', 'bleu'], choix: 2, desc: 'Trois sphères emboîtées, trois couleurs, comme une fleur double.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 160, couleur: 0, vitesse: 1.05 }, { effet: 'sphere', etoile: 'nette', n: 90, couleur: 1, vitesse: 0.7 }, { effet: 'sphere', etoile: 'nette', n: 50, couleur: 2, vitesse: 0.38 }] });
  p('pivoines', { id: 'pivoine-arcenciel', nom: 'Pivoine arc-en-ciel', motif: 'arc', type: 'bombe', calibre: 100, couleurs: ['arcenciel'], choix: 0, desc: 'Toutes les couleurs des sels dans une seule sphère.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 200, couleur: 'arcenciel' }] });
  p('pivoines', { id: 'changeante', nom: 'Pivoine changeante', motif: 'change', type: 'bombe', calibre: 100, couleurs: ['vert', 'rouge'], choix: 2, desc: 'Les étoiles basculent ensemble d’une couleur à l’autre.',
    couches: [{ effet: 'sphere', etoile: 'trainee', n: 150, couleur: 0, couleur2: 1, changement: 0.42 }] });
  p('pivoines', { id: 'chrysantheme', nom: 'Chrysanthème d’or', motif: 'chrys', type: 'bombe', calibre: 100, couleurs: ['or'], choix: 1, queue: 'or', desc: 'Chaque étoile laisse un sillage d’étincelles d’or : des pétales.',
    couches: [{ effet: 'sphere', etoile: 'chrysantheme', n: 120 }] });
  p('pivoines', { id: 'chrysantheme-argent', nom: 'Chrysanthème d’argent', motif: 'chrys', type: 'bombe', calibre: 100, couleurs: ['argent'], choix: 1, queue: 'argent', desc: 'Des sillages blancs et pétillants de titane.',
    couches: [{ effet: 'sphere', etoile: 'chrys-argent', n: 120 }] });
  p('pivoines', { id: 'chrysantheme-couleur', nom: 'Chrysanthème coloré', motif: 'chrys', type: 'bombe', calibre: 100, couleurs: ['turquoise'], choix: 1, desc: 'Les sillages gardent la couleur de leur étoile.',
    couches: [{ effet: 'sphere', etoile: 'chrys-couleur', n: 120 }] });
  p('pivoines', { id: 'chrysantheme-pistil', nom: 'Chrysanthème à pistil', motif: 'pistil', type: 'bombe', calibre: 125, couleurs: ['or', 'vert'], choix: 2, queue: 'or', desc: 'Un chrysanthème d’or autour d’un cœur coloré.',
    couches: [{ effet: 'sphere', etoile: 'chrysantheme', n: 120, couleur: 0 }, { effet: 'sphere', etoile: 'nette', n: 60, couleur: 1, vitesse: 0.42 }] });
  p('pivoines', { id: 'dahlia', nom: 'Dahlia', motif: 'dahlia', type: 'bombe', calibre: 100, couleurs: ['pourpre'], choix: 1, desc: 'Peu d’étoiles, grosses et lentes, aux longues traînées.',
    couches: [{ effet: 'sphere', etoile: 'dahlia', n: 46 }] });
  p('pivoines', { id: 'dahlia-pistil', nom: 'Dahlia à pistil', motif: 'dahlia', type: 'bombe', calibre: 125, couleurs: ['orange', 'blanc'], choix: 2, desc: 'De grosses étoiles et un cœur pâle qui scintille.',
    couches: [{ effet: 'sphere', etoile: 'dahlia', n: 44, couleur: 0 }, { effet: 'sphere', etoile: 'paillettes', n: 50, couleur: 1, vitesse: 0.4 }] });
  p('pivoines', { id: 'paillettes', nom: 'Pivoine à paillettes', motif: 'glitter', type: 'bombe', calibre: 100, couleurs: ['violet'], choix: 1, desc: 'Des étoiles qui sèment des paillettes : elles s’allument un instant après.',
    couches: [{ effet: 'sphere', etoile: 'paillettes', n: 90 }] });
  p('pivoines', { id: 'chrysantheme-crepitant', nom: 'Chrysanthème à pointes crépitantes', motif: 'crackle', type: 'bombe', calibre: 125, couleurs: ['rouge'], choix: 1, queue: 'or', desc: 'Des pétales colorés qui finissent en mille crépitements.',
    couches: [{ effet: 'sphere', etoile: 'chrys-couleur', n: 100 }, { effet: 'sphere', etoile: 'crepitant', n: 120, vitesse: 0.9 }] });
  p('pivoines', { id: 'pivoine-geante', nom: 'Pivoine géante de 300', motif: 'sphere', type: 'bombe', calibre: 300, couleurs: ['rouge', 'argent'], choix: 2, desc: 'Une bombe de 300 mm : la sphère couvre le ciel.',
    couches: [{ effet: 'sphere', etoile: 'trainee', n: 160, couleur: 0 }, { effet: 'sphere', etoile: 'nette', n: 60, couleur: 1, vitesse: 0.5 }] });
  p('pivoines', { id: 'double-changement', nom: 'Double changement', motif: 'change', type: 'bombe', calibre: 125, couleurs: ['bleu', 'blanc'], choix: 2, desc: 'Deux sphères qui changent de couleur l’une après l’autre.',
    couches: [{ effet: 'sphere', etoile: 'trainee', n: 120, couleur: 0, couleur2: 1, changement: 0.3 }, { effet: 'sphere', etoile: 'nette', n: 70, couleur: 1, couleur2: 0, changement: 0.6, vitesse: 0.6 }] });

  // ─── Saules, kamuros, palmiers ───
  p('saules', { id: 'saule', nom: 'Saule d’or', motif: 'saule', type: 'bombe', calibre: 125, couleurs: ['or'], choix: 0, queue: 'or', desc: 'Des branches d’or qui pendent longtemps et retombent jusqu’à l’eau.',
    couches: [{ effet: 'sphere', etoile: 'saule', n: 90, vitesse: 1.05 }] });
  p('saules', { id: 'saule-pointes', nom: 'Saule à pointes colorées', motif: 'saule', type: 'bombe', calibre: 125, couleurs: ['vert'], choix: 1, queue: 'or', desc: 'Un saule d’or dont les branches s’achèvent en étoiles colorées.',
    couches: [{ effet: 'sphere', etoile: 'saule', n: 80, vitesse: 1.05 }, { effet: 'sphere', etoile: 'tardive', n: 80, vitesse: 1.0 }] });
  p('saules', { id: 'kamuro', nom: 'Kamuro', motif: 'kamuro', type: 'bombe', calibre: 125, couleurs: ['or'], choix: 0, queue: 'or', desc: 'Un dôme épais de paillettes dorées qui scintillent en tombant.',
    couches: [{ effet: 'sphere', etoile: 'kamuro', n: 110, vitesse: 1.1 }] });
  p('saules', { id: 'kamuro-argent', nom: 'Kamuro d’argent', motif: 'kamuro', type: 'bombe', calibre: 125, couleurs: ['argent'], choix: 0, queue: 'argent', desc: 'Un voile blanc de titane qui pétille longtemps.',
    couches: [{ effet: 'sphere', etoile: 'kamuro-argent', n: 110, vitesse: 1.1 }] });
  p('saules', { id: 'brocart', nom: 'Couronne de brocart', motif: 'brocart', type: 'bombe', calibre: 100, couleurs: ['or'], choix: 0, queue: 'or', desc: 'Une couronne d’or qui crépite de paillettes en retombant.',
    couches: [{ effet: 'sphere', etoile: 'brocart', n: 100 }] });
  p('saules', { id: 'pluie-or', nom: 'Pluie d’or', motif: 'pluie', type: 'bombe', calibre: 100, couleurs: ['or'], choix: 0, desc: 'Des braises d’or lentes, qui tombent en clignant comme une pluie.',
    couches: [{ effet: 'sphere', etoile: 'pluie', n: 120, vitesse: 0.8 }] });
  p('saules', { id: 'pluie-argent', nom: 'Pluie d’argent', motif: 'pluie', type: 'bombe', calibre: 100, couleurs: ['argent'], choix: 0, desc: 'Une pluie blanche et froide qui scintille.',
    couches: [{ effet: 'sphere', etoile: 'pluie-argent', n: 120, vitesse: 0.8 }] });
  p('saules', { id: 'palmier', nom: 'Palmier d’or', motif: 'palmier', type: 'bombe', calibre: 100, couleurs: ['or'], choix: 0, queue: 'or', desc: 'Un tronc qui monte, puis quelques palmes épaisses qui ploient.',
    couches: [{ effet: 'palmier', n: 9 }] });
  p('saules', { id: 'palmier-coeur', nom: 'Palmier à cœur coloré', motif: 'palmier', type: 'bombe', calibre: 125, couleurs: ['vert'], choix: 1, queue: 'or', desc: 'Des palmes d’or autour d’un cœur de couleur.',
    couches: [{ effet: 'palmier', n: 10, couleur: 'or' }, { effet: 'sphere', etoile: 'nette', n: 45, couleur: 0, vitesse: 0.42 }] });
  p('saules', { id: 'palmier-argent', nom: 'Palmier d’argent', motif: 'palmier', type: 'bombe', calibre: 100, couleurs: ['argent'], choix: 0, queue: 'argent', desc: 'Des palmes blanches de titane.',
    couches: [{ effet: 'palmier', n: 9, couleur: 'argent' }] });
  p('saules', { id: 'queue-cheval', nom: 'Queue de cheval', motif: 'cheval', type: 'bombe', calibre: 100, hauteur: 105, couleurs: ['or'], choix: 0, desc: 'Une gerbe lancée vers le haut qui retombe en un seul panache.',
    couches: [{ effet: 'queue-cheval', n: 110, vitesse: 1.1 }] });
  p('saules', { id: 'saule-geant', nom: 'Saule pleureur de 200', motif: 'saule', type: 'bombe', calibre: 200, couleurs: ['or'], choix: 0, queue: 'or', desc: 'Un saule immense qui tombe jusqu’à l’horizon.',
    couches: [{ effet: 'sphere', etoile: 'saule', n: 100, vitesse: 0.95 }] });
  p('saules', { id: 'kamuro-pistil', nom: 'Kamuro à pistil rouge', motif: 'kamuro', type: 'bombe', calibre: 150, couleurs: ['rouge'], choix: 1, queue: 'or', desc: 'Un kamuro doré autour d’un petit cœur coloré.',
    couches: [{ effet: 'sphere', etoile: 'kamuro', n: 100 }, { effet: 'sphere', etoile: 'nette', n: 50, couleur: 0, vitesse: 0.35 }] });

  // ─── Anneaux et figures ───
  p('figures', { id: 'anneau', nom: 'Anneau', motif: 'anneau', type: 'bombe', calibre: 100, couleurs: ['bleu'], choix: 1, desc: 'Un cercle parfait d’étoiles, incliné dans le ciel.',
    couches: [{ effet: 'anneau', n: 64 }] });
  p('figures', { id: 'double-anneau', nom: 'Double anneau', motif: 'anneaux', type: 'bombe', calibre: 100, couleurs: ['rouge', 'citron'], choix: 2, desc: 'Deux couronnes de deux couleurs, en croix.',
    couches: [{ effet: 'anneau', n: 56, nb: 2, couleur: 'melange' }] });
  p('figures', { id: 'triple-anneau', nom: 'Anneaux croisés', motif: 'anneaux', type: 'bombe', calibre: 125, couleurs: ['vert', 'violet', 'citron'], choix: 2, desc: 'Trois anneaux entrecroisés comme une sphère armillaire.',
    couches: [{ effet: 'anneau', n: 52, nb: 3, couleur: 'melange' }] });
  p('figures', { id: 'anneau-pistil', nom: 'Anneau à pistil', motif: 'saturne', type: 'bombe', calibre: 100, couleurs: ['violet', 'blanc'], choix: 2, desc: 'Un anneau autour d’une petite sphère de paillettes.',
    couches: [{ effet: 'anneau', n: 64, couleur: 0 }, { effet: 'sphere', etoile: 'paillettes', n: 40, couleur: 1, vitesse: 0.35 }] });
  p('figures', { id: 'saturne', nom: 'Saturne', motif: 'saturne', type: 'bombe', calibre: 100, couleurs: ['citron', 'bleu'], choix: 2, desc: 'Une planète d’étoiles et son anneau incliné.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 60, couleur: 0, vitesse: 0.43, jit: 0.02 }, { effet: 'anneau', n: 70, couleur: 1, vitesse: 1.03, incl: 0.95 }] });
  p('figures', { id: 'coeur', nom: 'Cœur', motif: 'coeur', type: 'bombe', calibre: 100, couleurs: ['rouge'], choix: 1, desc: 'Un cœur dessiné dans la nuit, tourné vers toi.',
    couches: [{ effet: 'figure', figure: 'coeur', n: 80 }] });
  p('figures', { id: 'coeur-double', nom: 'Cœur double', motif: 'coeur', type: 'bombe', calibre: 125, couleurs: ['rose', 'rouge'], choix: 2, desc: 'Deux cœurs emboîtés de deux couleurs.',
    couches: [{ effet: 'figure', figure: 'coeur', n: 80, couleur: 0 }, { effet: 'figure', figure: 'coeur', n: 50, couleur: 1, vitesse: 0.55 }] });
  p('figures', { id: 'etoile', nom: 'Étoile', motif: 'etoile', type: 'bombe', calibre: 100, couleurs: ['citron'], choix: 1, desc: 'Une étoile à cinq branches, tournée vers toi.',
    couches: [{ effet: 'figure', figure: 'etoile', n: 90 }] });
  p('figures', { id: 'smiley', nom: 'Visage souriant', motif: 'smiley', type: 'bombe', calibre: 100, couleurs: ['jaune'], choix: 1, desc: 'Un sourire et deux yeux dans le ciel.',
    couches: [{ effet: 'figure', figure: 'smiley', n: 100 }] });
  p('figures', { id: 'papillon', nom: 'Papillon', motif: 'papillon', type: 'bombe', calibre: 125, couleurs: ['turquoise'], choix: 1, desc: 'Deux ailes ouvertes, tracées d’un seul trait.',
    couches: [{ effet: 'figure', figure: 'papillon', n: 120 }] });
  p('figures', { id: 'trefle', nom: 'Trèfle', motif: 'trefle', type: 'bombe', calibre: 100, couleurs: ['vert'], choix: 1, desc: 'Quatre feuilles d’étoiles.',
    couches: [{ effet: 'figure', figure: 'trefle', n: 96 }] });
  p('figures', { id: 'spirale', nom: 'Spirale', motif: 'spirale', type: 'bombe', calibre: 100, couleurs: ['argent', 'bleu'], choix: 2, desc: 'Une spirale qui s’enroule depuis le centre.',
    couches: [{ effet: 'figure', figure: 'spirale', n: 90, couleur: 'melange' }] });
  p('figures', { id: 'cube', nom: 'Carré', motif: 'carre', type: 'bombe', calibre: 100, couleurs: ['orange'], choix: 1, desc: 'Un carré d’étoiles qui tourne doucement.',
    couches: [{ effet: 'figure', figure: 'carre', n: 80 }] });
  p('figures', { id: 'lune', nom: 'Croissant de lune', motif: 'lune', type: 'bombe', calibre: 100, couleurs: ['citron'], choix: 1, desc: 'Un croissant tracé en étoiles.',
    couches: [{ effet: 'figure', figure: 'lune', n: 80 }] });
  // [Lot 7] des figures tirées des dessins laser de Lumière (tracés écrits ici), et le texte en étoiles
  p('figures', { id: 'etoile-8', nom: 'Étoile à huit branches', motif: 'etoile', type: 'bombe', calibre: 125, couleurs: ['argent', 'bleu'], choix: 2, desc: 'Huit branches et un octogone au cœur, comme un dessin laser.',
    couches: [{ effet: 'figure', figure: 'etoile-8', n: 150, couleur: 'melange' }] });
  p('figures', { id: 'rosace', nom: 'Rosace', motif: 'trefle', type: 'bombe', calibre: 125, couleurs: ['rose'], choix: 1, desc: 'Une rose à trois pétales, tracée d’un seul trait.',
    couches: [{ effet: 'figure', figure: 'rosace', n: 130 }] });
  p('figures', { id: 'fleur', nom: 'Fleur', motif: 'trefle', type: 'bombe', calibre: 125, couleurs: ['violet', 'citron'], choix: 2, desc: 'Cinq pétales autour d’un petit cœur.',
    couches: [{ effet: 'figure', figure: 'fleur', n: 140, couleur: 'melange' }] });
  p('figures', { id: 'infini', nom: 'Infini', motif: 'spirale', type: 'bombe', calibre: 125, couleurs: ['turquoise'], choix: 1, desc: 'Le signe de l’infini, en étoiles.',
    couches: [{ effet: 'figure', figure: 'infini', n: 110 }] });
  p('figures', { id: 'lissajous', nom: 'Courbe de Lissajous', motif: 'spirale', type: 'bombe', calibre: 125, couleurs: ['vert'], choix: 1, desc: 'La boucle d’un oscilloscope, le motif laser par excellence.',
    couches: [{ effet: 'figure', figure: 'lissajous', n: 140 }] });
  p('figures', { id: 'atome', nom: 'Atome', motif: 'saturne', type: 'bombe', calibre: 125, couleurs: ['bleu', 'blanc'], choix: 2, desc: 'Trois orbites croisées et leur noyau.',
    couches: [{ effet: 'figure', figure: 'atome', n: 160, couleur: 'melange' }] });
  p('figures', { id: 'soleil-rayons', nom: 'Soleil rayonnant', motif: 'etoile', type: 'bombe', calibre: 125, couleurs: ['or'], choix: 1, desc: 'Un disque et douze rayons.',
    couches: [{ effet: 'figure', figure: 'soleil-rayons', n: 150 }] });
  p('figures', { id: 'note', nom: 'Note de musique', motif: 'smiley', type: 'bombe', calibre: 125, couleurs: ['citron'], choix: 1, desc: 'Une croche dans le ciel, pour un feu en musique.',
    couches: [{ effet: 'figure', figure: 'note', n: 110 }] });
  p('figures', { id: 'texte-etoiles', nom: 'Ton texte en étoiles', motif: 'etoile', type: 'bombe', calibre: 200, couleurs: ['or'], choix: 1, texte: 'VOYAGES', desc: 'Un mot, un prénom (jusqu’à 16 lettres) écrit en étoiles dans le ciel. Écris-le dans la fiche.',
    couches: [{ effet: 'figure', texte: true, n: 220 }] });

  // ─── Effets spéciaux ───
  p('effets', { id: 'strobe', nom: 'Strobes blancs', motif: 'strobe', type: 'bombe', calibre: 100, couleurs: ['blanc'], choix: 0, desc: 'Une grappe d’étoiles blanches qui clignotent sans fin.',
    couches: [{ effet: 'sphere', etoile: 'strobe', n: 110, vitesse: 0.75 }] });
  p('effets', { id: 'strobe-couleur', nom: 'Strobes colorés', motif: 'strobe', type: 'bombe', calibre: 100, couleurs: ['vert'], choix: 1, desc: 'Des strobes de couleur qui battent en désordre.',
    couches: [{ effet: 'sphere', etoile: 'strobe', n: 100, vitesse: 0.75 }] });
  p('effets', { id: 'crepitant', nom: 'Œufs de dragon', motif: 'crackle', type: 'bombe', calibre: 100, couleurs: ['or'], choix: 0, desc: 'Une pluie d’or qui éclate en centaines de crépitements.',
    couches: [{ effet: 'sphere', etoile: 'crepitant', n: 170, vitesse: 0.75 }] });
  p('effets', { id: 'crossette', nom: 'Crossette', motif: 'crossette', type: 'bombe', calibre: 100, couleurs: ['argent', 'vert'], choix: 2, desc: 'Chaque étoile se fend en quatre, en croix, avec un claquement.',
    couches: [{ effet: 'sphere', etoile: 'crossette', n: 26, vitesse: 0.85, couleur: 0, couleur2: 1 }] });
  p('effets', { id: 'crossette-couleur', nom: 'Crossette colorée', motif: 'crossette', type: 'bombe', calibre: 125, couleurs: ['rouge', 'citron'], choix: 2, desc: 'Des croix rouges qui s’ouvrent en citron.',
    couches: [{ effet: 'sphere', etoile: 'crossette', n: 32, vitesse: 0.85, couleur: 0, couleur2: 1 }] });
  p('effets', { id: 'poissons', nom: 'Poissons d’argent', motif: 'poisson', type: 'bombe', calibre: 100, couleurs: ['argent'], choix: 1, desc: 'Des étincelles qui frétillent en tous sens comme un banc de poissons.',
    couches: [{ effet: 'sphere', etoile: 'poisson', n: 55, vitesse: 0.75 }] });
  p('effets', { id: 'abeilles', nom: 'Bombe à abeilles', motif: 'abeille', type: 'bombe', calibre: 100, couleurs: ['argent'], choix: 1, desc: 'Des étincelles qui tournoient en bourdonnant.',
    couches: [{ effet: 'sphere', etoile: 'abeille', n: 36, vitesse: 0.6 }] });
  p('effets', { id: 'marron', nom: 'Marron d’air', motif: 'marron', type: 'bombe', calibre: 100, hauteur: 130, couleurs: ['blanc'], choix: 0, desc: 'Un éclair blanc aveuglant et une détonation qui roule.',
    couches: [{ effet: 'marron' }] });
  p('effets', { id: 'marron-titane', nom: 'Marron au titane', motif: 'marron', type: 'bombe', calibre: 125, couleurs: ['argent'], choix: 0, desc: 'L’éclair et le coup, plus une gerbe d’argent qui pétille.',
    couches: [{ effet: 'marron' }, { effet: 'sphere', etoile: 'chrys-argent', n: 80, vitesse: 0.8 }] });
  p('effets', { id: 'paillettes-retard', nom: 'Pluie de paillettes', motif: 'glitter', type: 'bombe', calibre: 100, couleurs: ['or'], choix: 0, desc: 'Une sphère qui s’éteint, puis se rallume en mille paillettes.',
    couches: [{ effet: 'sphere', etoile: 'brocart', n: 90, vitesse: 0.9 }, { effet: 'sphere', etoile: 'crepitant', n: 80, vitesse: 0.6 }] });
  p('effets', { id: 'pistil-strobe', nom: 'Pivoine à cœur de strobes', motif: 'pistil', type: 'bombe', calibre: 125, couleurs: ['pourpre', 'blanc'], choix: 1, desc: 'Une pivoine pourpre autour d’un cœur qui clignote.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 140, couleur: 0 }, { effet: 'sphere', etoile: 'strobe', n: 50, couleur: 'blanc', vitesse: 0.35 }] });
  p('effets', { id: 'demi-bombe', nom: 'Bombe sur l’eau', motif: 'eau', type: 'mine', calibre: 75, couleurs: ['turquoise'], choix: 1, desc: 'Une bombe qui éclate à la surface : un éventail à ras de l’eau.',
    couches: [{ effet: 'sphere', etoile: 'trainee', n: 130, demi: true, vitesse: 0.42 }] });
  p('effets', { id: 'eclair-colore', nom: 'Éclair coloré', motif: 'marron', type: 'bombe', calibre: 75, couleurs: ['vert'], choix: 1, desc: 'Un flash coloré bref qui éclaire tout le paysage.',
    couches: [{ effet: 'eclair' }, { effet: 'sphere', etoile: 'nette', n: 70, vitesse: 0.55, vie: [1.0, 1.4] }] });

  // ─── Bombes à étages, bombes de bombes ───
  p('etages', { id: 'multi', nom: 'Bombe de bombes', motif: 'multi', type: 'bombe', calibre: 150, couleurs: ['rouge', 'citron', 'bleu'], choix: 2, desc: 'Une bombe qui en lance sept autres, éclatées tout autour.',
    couches: [{ effet: 'bombettes', n: 7, vitesse: 0.5, couleur: 'melange', sous: { calibre: 50, couches: [{ effet: 'sphere', etoile: 'nette', n: 55 }] } }] });
  p('etages', { id: 'bombettes-crepitantes', nom: 'Nid de crépitants', motif: 'multi', type: 'bombe', calibre: 150, couleurs: ['or'], choix: 0, desc: 'Douze petites bombes qui éclatent toutes en crépitant.',
    couches: [{ effet: 'bombettes', n: 12, vitesse: 0.55, sous: { calibre: 40, couches: [{ effet: 'sphere', etoile: 'crepitant', n: 50 }] } }] });
  p('etages', { id: 'bombettes-chrys', nom: 'Bouquet de chrysanthèmes', motif: 'multi', type: 'bombe', calibre: 200, couleurs: ['or', 'argent'], choix: 2, desc: 'Neuf chrysanthèmes qui s’ouvrent en couronne.',
    couches: [{ effet: 'bombettes', n: 9, vitesse: 0.45, couleur: 'melange', sous: { calibre: 60, couches: [{ effet: 'sphere', etoile: 'chrysantheme', n: 50 }] } }] });
  p('etages', { id: 'deux-etages', nom: 'Bombe à deux étages', motif: 'etages', type: 'bombe', calibre: 125, couleurs: ['vert', 'rouge'], choix: 2, desc: 'Une pivoine, puis une seconde, plus haut, d’une autre couleur.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 120, couleur: 0, vitesse: 0.8 }, { effet: 'sphere', etoile: 'trainee', n: 120, couleur: 1, retard: 1.4, monte: 18 }] });
  p('etages', { id: 'trois-etages', nom: 'Bombe à trois étages', motif: 'etages', type: 'bombe', calibre: 150, couleurs: ['bleu', 'blanc', 'rouge'], choix: 2, desc: 'Trois éclats successifs : anneau, sphère, saule.',
    couches: [{ effet: 'anneau', n: 60, couleur: 0, vitesse: 0.8 }, { effet: 'sphere', etoile: 'nette', n: 110, couleur: 1, retard: 1.3, monte: 15 }, { effet: 'sphere', etoile: 'saule', n: 70, retard: 2.7, monte: 18 }] });
  p('etages', { id: 'surprise', nom: 'Bombe surprise', motif: 'multi', type: 'bombe', calibre: 150, couleurs: ['hasard', 'hasard'], choix: 0, desc: 'Une sphère, puis des abeilles, des poissons et des strobes.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 90, couleur: 0, vitesse: 0.85 }, { effet: 'sphere', etoile: 'abeille', n: 20, retard: 1.1, monte: 6 }, { effet: 'sphere', etoile: 'poisson', n: 25, retard: 1.6, monte: 4 }, { effet: 'sphere', etoile: 'strobe', n: 40, couleur: 'blanc', retard: 2.2, monte: 2 }] });
  p('etages', { id: 'bombettes-anneaux', nom: 'Couronne d’anneaux', motif: 'anneaux', type: 'bombe', calibre: 200, couleurs: ['turquoise', 'rose'], choix: 2, desc: 'Six petites bombes qui dessinent chacune un anneau.',
    couches: [{ effet: 'bombettes', n: 6, vitesse: 0.45, couleur: 'melange', sous: { calibre: 60, couches: [{ effet: 'anneau', n: 40 }] } }] });

  // ─── Chandelles romaines ───
  p('chandelles', { id: 'chandelle', nom: 'Chandelle romaine', motif: 'chandelle', type: 'chandelle', calibre: 25, coups: 8, cadence: 0.55, couleurs: ['rouge', 'vert'], choix: 2, desc: 'Huit boules de couleur crachées l’une après l’autre.',
    couches: [{ effet: 'comete', couleur: 'melange' }] });
  p('chandelles', { id: 'chandelle-or', nom: 'Chandelle à comètes d’or', motif: 'chandelle', type: 'chandelle', calibre: 30, coups: 10, cadence: 0.5, couleurs: ['or'], choix: 0, desc: 'Dix comètes d’or qui montent en chevelure.',
    couches: [{ effet: 'comete', couleur: 0 }] });
  p('chandelles', { id: 'chandelle-bombettes', nom: 'Chandelle à bombettes', motif: 'chandelle', type: 'chandelle', calibre: 30, coups: 8, cadence: 0.8, couleurs: ['violet', 'citron'], choix: 2, desc: 'Chaque coup monte et s’ouvre en petite pivoine.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 50, couleur: 'melange' }] });
  p('chandelles', { id: 'chandelle-crepitante', nom: 'Chandelle crépitante', motif: 'chandelle', type: 'chandelle', calibre: 25, coups: 8, cadence: 0.7, couleurs: ['or'], choix: 0, desc: 'Des coups qui éclatent en crépitements.',
    couches: [{ effet: 'sphere', etoile: 'crepitant', n: 40 }] });
  p('chandelles', { id: 'chandelle-strobe', nom: 'Chandelle à strobes', motif: 'chandelle', type: 'chandelle', calibre: 25, coups: 8, cadence: 0.7, couleurs: ['blanc'], choix: 1, desc: 'Des grappes de strobes qui clignotent en l’air.',
    couches: [{ effet: 'sphere', etoile: 'strobe', n: 30, vitesse: 0.6 }] });
  p('chandelles', { id: 'chandelle-geante', nom: 'Chandelle géante', motif: 'chandelle', type: 'chandelle', calibre: 40, coups: 12, cadence: 0.9, couleurs: ['arcenciel'], choix: 0, desc: 'Douze grosses boules de toutes les couleurs.',
    couches: [{ effet: 'comete', couleur: 'arcenciel' }] });

  // ─── Compacts et batteries ───
  p('batteries', { id: 'batterie', nom: 'Batterie de mitraille', motif: 'batterie', type: 'batterie', calibre: 25, coups: 24, cadence: 0.16, eventail: { motif: 'eventail', angle: 22 }, couleurs: ['or'], choix: 1, desc: 'Vingt-quatre coups en rafale, en éventail, qui claquent en l’air.',
    couches: [{ effet: 'sphere', etoile: 'crepitant', n: 30 }] });
  p('batteries', { id: 'batterie-droite', nom: 'Batterie droite', motif: 'batterie', type: 'batterie', calibre: 30, coups: 25, cadence: 0.35, eventail: { motif: 'droit' }, couleurs: ['rouge', 'vert'], choix: 2, desc: 'Vingt-cinq petites pivoines, toutes à la verticale.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 55, couleur: 'melange' }] });
  p('batteries', { id: 'eventail', nom: 'Éventail', motif: 'eventail', type: 'batterie', calibre: 30, coups: 36, cadence: 0.12, eventail: { motif: 'eventail', angle: 35 }, couleurs: ['argent'], choix: 1, desc: 'Trente-six comètes qui balaient le ciel d’un côté à l’autre.',
    couches: [{ effet: 'comete', couleur: 0 }] });
  p('batteries', { id: 'batterie-z', nom: 'Batterie en Z', motif: 'batterie-z', type: 'batterie', calibre: 25, coups: 36, cadence: 0.15, eventail: { motif: 'Z', angle: 30 }, couleurs: ['turquoise', 'or'], choix: 2, desc: 'Des rangées qui partent en zigzag, à gauche puis à droite.',
    couches: [{ effet: 'sphere', etoile: 'chrys-couleur', n: 30, couleur: 'melange' }] });
  p('batteries', { id: 'batterie-w', nom: 'Batterie en W', motif: 'batterie-w', type: 'batterie', calibre: 25, coups: 40, cadence: 0.12, eventail: { motif: 'W', angle: 32 }, couleurs: ['rouge', 'blanc'], choix: 2, desc: 'Les coups dessinent un W dans le ciel.',
    couches: [{ effet: 'comete', couleur: 'melange' }] });
  p('batteries', { id: 'batterie-v', nom: 'Batterie en V', motif: 'batterie-v', type: 'batterie', calibre: 30, coups: 30, cadence: 0.2, eventail: { motif: 'V', angle: 28 }, couleurs: ['vert', 'violet'], choix: 2, desc: 'Deux à deux, à gauche et à droite, en V.',
    couches: [{ effet: 'sphere', etoile: 'trainee', n: 40, couleur: 'melange' }] });
  p('batteries', { id: 'batterie-saule', nom: 'Batterie de saules', motif: 'batterie', type: 'batterie', calibre: 30, coups: 16, cadence: 0.6, eventail: { motif: 'eventail', angle: 18 }, couleurs: ['or'], choix: 0, desc: 'Seize petits saules d’or qui retombent en rideau.',
    couches: [{ effet: 'sphere', etoile: 'saule', n: 40 }] });
  p('batteries', { id: 'batterie-kamuro', nom: 'Batterie de kamuros', motif: 'batterie', type: 'batterie', calibre: 40, coups: 12, cadence: 0.7, eventail: { motif: 'alterne', angle: 14 }, couleurs: ['or'], choix: 0, desc: 'Des kamuros qui se croisent en dôme doré.',
    couches: [{ effet: 'sphere', etoile: 'kamuro', n: 45 }] });
  p('batteries', { id: 'batterie-strobes', nom: 'Batterie de strobes', motif: 'batterie', type: 'batterie', calibre: 25, coups: 20, cadence: 0.25, eventail: { motif: 'eventail', angle: 25 }, couleurs: ['blanc'], choix: 1, desc: 'Un nuage de strobes qui clignotent.',
    couches: [{ effet: 'sphere', etoile: 'strobe', n: 28, vitesse: 0.6 }] });
  p('batteries', { id: 'batterie-crossettes', nom: 'Batterie de crossettes', motif: 'batterie', type: 'batterie', calibre: 30, coups: 20, cadence: 0.3, eventail: { motif: 'croix', angle: 24 }, couleurs: ['argent', 'rouge'], choix: 2, desc: 'Des croix qui s’ouvrent en claquant.',
    couches: [{ effet: 'sphere', etoile: 'crossette', n: 10, couleur: 0, couleur2: 1 }] });
  p('batteries', { id: 'compact-final', nom: 'Compact final de 100 coups', motif: 'batterie', type: 'batterie', calibre: 30, coups: 100, cadence: 0.07, eventail: { motif: 'tournant', angle: 30 }, couleurs: ['hasard', 'hasard'], choix: 2, desc: 'Cent coups en sept secondes : le bouquet tient dans une boîte.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 30, couleur: 'melange' }] });
  p('batteries', { id: 'batterie-palmiers', nom: 'Batterie de palmiers', motif: 'batterie', type: 'batterie', calibre: 40, coups: 9, cadence: 0.8, eventail: { motif: 'eventail', angle: 20 }, couleurs: ['or'], choix: 0, desc: 'Neuf palmiers qui s’ouvrent l’un après l’autre.',
    couches: [{ effet: 'palmier', n: 7 }] });

  // ─── Fontaines, volcans, cascades ───
  p('fontaines', { id: 'fontaine', nom: 'Fontaine d’or', motif: 'fontaine', type: 'fontaine', calibre: 50, duree: 12, couleurs: ['or'], choix: 0, desc: 'Une gerbe d’étincelles qui jaillit du sol.',
    jet: { debit: 520, vitesse: 22, ouverture: 0.42, vie: 2.0, etoile: 'or' } });
  p('fontaines', { id: 'fontaine-argent', nom: 'Fontaine d’argent', motif: 'fontaine', type: 'fontaine', calibre: 50, duree: 12, couleurs: ['argent'], choix: 0, desc: 'Des étincelles blanches de titane, plus hautes.',
    jet: { debit: 560, vitesse: 25, ouverture: 0.32, vie: 2.2, etoile: 'argent' } });
  p('fontaines', { id: 'fontaine-couleur', nom: 'Fontaine colorée', motif: 'fontaine', type: 'fontaine', calibre: 50, duree: 10, couleurs: ['rouge', 'vert'], choix: 2, desc: 'Une gerbe d’étoiles colorées qui retombent en pluie.',
    jet: { debit: 260, vitesse: 20, ouverture: 0.36, vie: 1.6, etoile: 'couleur', couleur: 'melange' } });
  p('fontaines', { id: 'fontaine-crepitante', nom: 'Fontaine crépitante', motif: 'fontaine', type: 'fontaine', calibre: 50, duree: 10, couleurs: ['or'], choix: 0, desc: 'Une gerbe qui grésille et claque en retombant.',
    jet: { debit: 420, vitesse: 18, ouverture: 0.6, vie: 1.5, etoile: 'crepitant' } });
  p('fontaines', { id: 'volcan', nom: 'Volcan d’argent', motif: 'volcan', type: 'fontaine', calibre: 75, duree: 9, couleurs: ['argent'], choix: 0, desc: 'Un cône d’argent qui gronde et monte de plus en plus haut.',
    jet: { debit: 600, vitesse: 26, ouverture: 0.26, vie: 2.2, etoile: 'argent', profil: 'montant' } });
  p('fontaines', { id: 'gerbe', nom: 'Gerbe de scène', motif: 'volcan', type: 'fontaine', calibre: 50, duree: 6, couleurs: ['argent'], choix: 0, desc: 'Un jet étroit et droit, très haut, comme au théâtre.',
    jet: { debit: 700, vitesse: 30, ouverture: 0.08, vie: 1.6, etoile: 'argent' } });
  p('fontaines', { id: 'fontaine-pulsee', nom: 'Fontaine pulsée', motif: 'fontaine', type: 'fontaine', calibre: 50, duree: 12, couleurs: ['or'], choix: 0, desc: 'Une fontaine qui respire, par bouffées.',
    jet: { debit: 640, vitesse: 22, ouverture: 0.38, vie: 1.8, etoile: 'or', profil: 'pulse' } });
  p('fontaines', { id: 'cascade', nom: 'Chute du Niagara', motif: 'cascade', type: 'cascade', calibre: 50, duree: 16, couleurs: ['or'], choix: 0, desc: 'Un rideau d’or suspendu qui ruisselle jusqu’au sol.',
    jet: { largeur: 3, hauteur: 1.8, etoile: 'or' } });
  p('fontaines', { id: 'cascade-argent', nom: 'Cascade d’argent', motif: 'cascade', type: 'cascade', calibre: 50, duree: 14, couleurs: ['argent'], choix: 0, desc: 'La même chute, en titane blanc.',
    jet: { largeur: 3, hauteur: 1.8, etoile: 'argent' } });

  // ─── Soleils, roues, tourbillons ───
  p('roues', { id: 'soleil', nom: 'Soleil tournant', motif: 'soleil', type: 'roue', calibre: 50, duree: 9, couleurs: ['or', 'rouge'], choix: 1, desc: 'Une roue sur son poteau qui tourne de plus en plus vite.',
    jet: { bras: 3, rayon: 0.5, debit: 420, couleur: 1 } });
  p('roues', { id: 'roue-catherine', nom: 'Roue de Catherine', motif: 'soleil', type: 'roue', calibre: 50, duree: 12, couleurs: ['or'], choix: 0, desc: 'Une seule mèche qui fait tourner la roue en spirale d’or.',
    jet: { bras: 1, rayon: 0.35, debit: 300, couleur: 'or', vitesse: 1.2 } });
  p('roues', { id: 'soleil-couleur', nom: 'Grand soleil coloré', motif: 'soleil', type: 'roue', calibre: 75, duree: 12, couleurs: ['or', 'vert'], choix: 1, desc: 'Six bras de feu, l’un coloré, l’autre d’or.',
    jet: { bras: 6, rayon: 0.8, debit: 620, couleur: 1 } });
  p('roues', { id: 'tourbillon', nom: 'Tourbillon au sol', motif: 'tourbillon', type: 'tourbillon', calibre: 30, duree: 6, couleurs: ['or'], choix: 0, desc: 'Une toupie de feu qui file et virevolte au sol.',
    jet: { bras: 2, rayon: 0.12, debit: 360 } });
  p('roues', { id: 'fleur-sol', nom: 'Fleur au sol', motif: 'tourbillon', type: 'tourbillon', calibre: 30, duree: 5, couleurs: ['vert'], choix: 1, siffleFin: true, desc: 'Une fleur qui tourne et s’achève en claquant.',
    jet: { bras: 3, rayon: 0.12, debit: 380, couleur: 0 } });
  p('roues', { id: 'girandole', nom: 'Girandole', motif: 'girandole', type: 'girandole', calibre: 40, duree: 4, couleurs: ['or'], choix: 0, desc: 'Une hélice qui s’envole en tournant, puis éclate.',
    jet: { bras: 2, rayon: 0.2, debit: 380 } });

  // ─── Mines et mortiers en salves ───
  p('mines', { id: 'mine', nom: 'Mine', motif: 'mine', type: 'mine', calibre: 50, couleurs: ['vert'], choix: 1, desc: 'Une gerbe d’étoiles qui jaillit d’un coup du sol, en cône.',
    couches: [{ effet: 'cone', etoile: 'mine', n: 80 }] });
  p('mines', { id: 'mine-comete', nom: 'Mine de comètes', motif: 'mine', type: 'mine', calibre: 50, couleurs: ['or'], choix: 0, desc: 'Des comètes d’or qui partent ensemble en bouquet.',
    couches: [{ effet: 'cone', etoile: 'comete', n: 22, ouverture: 0.4 }] });
  p('mines', { id: 'mine-crepitante', nom: 'Mine crépitante', motif: 'mine', type: 'mine', calibre: 50, couleurs: ['or'], choix: 0, desc: 'Un cône d’or qui éclate en crépitements.',
    couches: [{ effet: 'cone', etoile: 'crepitant', n: 120, vitesse: 0.8 }] });
  p('mines', { id: 'mine-poissons', nom: 'Mine à poissons', motif: 'mine', type: 'mine', calibre: 50, couleurs: ['argent'], choix: 1, desc: 'Un banc de poissons lâché du sol.',
    couches: [{ effet: 'cone', etoile: 'poisson', n: 40, ouverture: 0.45, vitesse: 0.6 }] });
  p('mines', { id: 'salve', nom: 'Salve de mortiers', motif: 'salve', type: 'salve', calibre: 75, coups: 5, cadence: 0.35, eventail: { motif: 'droit' }, couleurs: ['rouge', 'blanc'], choix: 2, desc: 'Cinq bombes tirées coup sur coup.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 120, couleur: 'melange' }] });
  p('mines', { id: 'salve-eventail', nom: 'Salve en éventail', motif: 'salve', type: 'salve', calibre: 75, coups: 7, cadence: 0.25, eventail: { motif: 'eventail', angle: 28 }, couleurs: ['or'], choix: 1, queue: 'or', desc: 'Sept chrysanthèmes en éventail, de gauche à droite.',
    couches: [{ effet: 'sphere', etoile: 'chrysantheme', n: 80 }] });
  p('mines', { id: 'bouquet', nom: 'Bouquet', motif: 'bouquet', type: 'salve', calibre: 50, coups: 16, cadence: 0.035, eventail: { motif: 'eventail', angle: 26 }, couleurs: ['hasard', 'hasard', 'or'], choix: 2, desc: 'Seize petites bombes lancées ensemble, qui s’ouvrent en gerbe.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 55, couleur: 'melange' }] });

  // ─── Fusées et comètes ───
  p('fusees', { id: 'fusee', nom: 'Fusée', motif: 'fusee', type: 'fusee', calibre: 40, couleurs: ['rouge'], choix: 1, queue: 'or', desc: 'Elle part lentement, accélère, et s’ouvre au sommet.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 70 }] });
  p('fusees', { id: 'fusee-sifflante', nom: 'Fusée sifflante', motif: 'sifflet', type: 'fusee', calibre: 40, siffle: true, couleurs: ['argent'], choix: 1, queue: 'discrete', desc: 'Elle monte en sifflant, puis éclate en crépitant.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 50 }, { effet: 'sphere', etoile: 'crepitant', n: 50 }] });
  p('fusees', { id: 'fusee-saule', nom: 'Fusée à saule', motif: 'fusee', type: 'fusee', calibre: 50, couleurs: ['or'], choix: 0, queue: 'or', desc: 'Une fusée qui s’ouvre en petit saule d’or.',
    couches: [{ effet: 'sphere', etoile: 'saule', n: 45 }] });
  p('fusees', { id: 'fusee-hurlante', nom: 'Fusée hurlante', motif: 'sifflet', type: 'fusee', calibre: 25, siffle: true, couleurs: ['blanc'], choix: 0, queue: 'argent', desc: 'Un cri qui monte et se termine en claquement.',
    couches: [{ effet: 'eclair' }, { effet: 'sphere', etoile: 'crepitant', n: 40, vitesse: 0.6 }] });
  p('fusees', { id: 'comete', nom: 'Comète d’or', motif: 'comete', type: 'comete', calibre: 75, couleurs: ['or'], choix: 0, desc: 'Une boule de feu qui monte en laissant une longue chevelure.' });
  p('fusees', { id: 'comete-argent', nom: 'Comète d’argent', motif: 'comete', type: 'comete', calibre: 75, couleurs: ['argent'], choix: 0, desc: 'La même chevelure, en titane blanc.' });
  p('fusees', { id: 'comete-eclat', nom: 'Comète à éclat', motif: 'comete', type: 'comete', calibre: 100, couleurs: ['or', 'rouge'], choix: 1, desc: 'Une comète d’or qui s’ouvre en pivoine au sommet.',
    couleurs2: true, couches: [{ effet: 'sphere', etoile: 'nette', n: 70, couleur: 1 }] });
  p('fusees', { id: 'eventail-cometes', nom: 'Éventail de comètes', motif: 'eventail', type: 'batterie', calibre: 50, coups: 5, cadence: 0.04, eventail: { motif: 'eventail', angle: 25 }, couleurs: ['argent'], choix: 1, desc: 'Cinq comètes lancées en éventail, ensemble.',
    couches: [{ effet: 'comete', couleur: 0 }] });
  p('fusees', { id: 'sifflante', nom: 'Bombe sifflante', motif: 'sifflet', type: 'bombe', calibre: 75, siffle: true, couleurs: ['rouge'], choix: 1, desc: 'Elle monte en sifflant, puis s’ouvre en crépitant.',
    couches: [{ effet: 'sphere', etoile: 'nette', n: 80 }, { effet: 'sphere', etoile: 'crepitant', n: 50, vitesse: 0.7 }] });

  // ─── Au sol ───
  p('sol', { id: 'bengale', nom: 'Feu de Bengale', motif: 'bengale', type: 'bengale', calibre: 30, duree: 16, couleurs: ['rouge'], choix: 1, desc: 'Une flamme colorée qui éclaire la fumée et le paysage.' });
  p('sol', { id: 'bengale-vert', nom: 'Bengale vert', motif: 'bengale', type: 'bengale', calibre: 30, duree: 16, couleurs: ['vert'], choix: 1, desc: 'Le vert du baryum, qui teinte toute la rive.' });
  p('sol', { id: 'cierge', nom: 'Cierge magique', motif: 'cierge', type: 'cierge', calibre: 10, duree: 35, couleurs: ['argent'], choix: 0, desc: 'Une petite étoile qui grésille au bout de sa tige.' });
  p('sol', { id: 'petard', nom: 'Pétard', motif: 'petard', type: 'petard', calibre: 15, couleurs: ['blanc'], choix: 0, puissance: 1, desc: 'Un éclair et un claquement sec.' });
  p('sol', { id: 'petard-gros', nom: 'Gros pétard', motif: 'petard', type: 'petard', calibre: 30, couleurs: ['blanc'], choix: 0, puissance: 2, desc: 'Le coup qui fait sursauter, et qui renverse les voisins.' });
  p('sol', { id: 'chapelet', nom: 'Chapelet de pétards', motif: 'chapelet', type: 'chapelet', calibre: 12, coups: 50, couleurs: ['blanc'], choix: 0, desc: 'Cinquante pétards en rafale qui crépitent au sol.' });
  p('sol', { id: 'fumigene', nom: 'Fumigène coloré', motif: 'fumigene', type: 'fumigene', calibre: 40, duree: 22, couleurs: ['rose'], choix: 1, desc: 'Un panache de fumée colorée qui dérive.' });
  p('sol', { id: 'fumigene-double', nom: 'Fumigène bicolore', motif: 'fumigene', type: 'fumigene', calibre: 60, duree: 24, couleurs: ['bleu', 'orange'], choix: 2, desc: 'Deux couleurs de fumée qui s’enroulent.' });

  // ─── Feux au sol de spectacle ───
  p('spectacle', { id: 'rideau', nom: 'Rideau de gerbes', motif: 'rideau', type: 'rampe', calibre: 50, duree: 12, couleurs: ['argent'], choix: 0, desc: 'Sept gerbes alignées qui montent ensemble.',
    jet: { nb: 7, espace: 1.6, debit: 900, vitesse: 26, ouverture: 0.1, vie: 1.6, etoile: 'argent' } });
  p('spectacle', { id: 'rideau-or', nom: 'Rideau de fontaines d’or', motif: 'rideau', type: 'rampe', calibre: 50, duree: 14, couleurs: ['or'], choix: 0, desc: 'Une haie de fontaines d’or.',
    jet: { nb: 9, espace: 1.4, debit: 1000, vitesse: 20, ouverture: 0.35, vie: 1.8, etoile: 'or' } });
  p('spectacle', { id: 'cascade-facade', nom: 'Cascade de façade', motif: 'cascade', type: 'cascade', calibre: 50, duree: 18, couleurs: ['or'], choix: 0, desc: 'Une large chute d’or, tendue sur un câble.',
    jet: { largeur: 10, hauteur: 5, etoile: 'or' } });
  p('spectacle', { id: 'lance-coeur', nom: 'Figure de lances : cœur', motif: 'coeur', type: 'lance', calibre: 30, duree: 22, couleurs: ['rouge'], choix: 1, desc: 'Des lances qui dessinent un cœur, allumées de proche en proche.',
    jet: { figure: 'coeur', points: 70, taille: 2.4, meche: 2.5 } });
  p('spectacle', { id: 'lance-etoile', nom: 'Figure de lances : étoile', motif: 'etoile', type: 'lance', calibre: 30, duree: 22, couleurs: ['citron', 'blanc'], choix: 2, desc: 'Une étoile de lances qui s’allume en courant.',
    jet: { figure: 'etoile', points: 80, taille: 2.6, meche: 3 } });
  p('spectacle', { id: 'lance-soleil', nom: 'Figure de lances : soleil', motif: 'spirale', type: 'lance', calibre: 30, duree: 22, couleurs: ['orange', 'jaune'], choix: 2, desc: 'Une spirale de lances qui s’enroule.',
    jet: { figure: 'spirale', points: 80, taille: 2.6, meche: 3.5 } });
  p('spectacle', { id: 'lance-sourire', nom: 'Figure de lances : sourire', motif: 'smiley', type: 'lance', calibre: 30, duree: 22, couleurs: ['vert'], choix: 1, desc: 'Un visage souriant en lances vertes.',
    jet: { figure: 'smiley', points: 80, taille: 2.4, meche: 3 } });

  const PAR_ID = {}; for (const q of P) { if (PAR_ID[q.id]) throw new Error('pièce en double : ' + q.id); PAR_ID[q.id] = q; }
  window.ARTIFICE_MAGASIN = { FAMILLES, PIECES: P, PAR_ID, PALETTE };
})();
