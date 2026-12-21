/*
 * L'Eau — les lieux (agent D). Global `EAU_LIEUX`. Script classique, aucune dépendance, aucune requête.
 *
 * Données seulement (format LIEU de CONTRAT.md § 4) : la recette du fond est une liste de primitives (CONTRAT § 1),
 * que l'outil `FOND.construire` pose ; rien n'est dessiné ici. Les fonds sont SIMPLIFIÉS et INSPIRÉS de descriptions
 * publiées : aucun n'est un relevé. Chaque fiche le dit (fiche.avertissement).
 *
 * Repère (CONTRAT § 0) : x le long du rivage (vers la droite quand on regarde la mer), y de la terre (0) vers le large,
 * altitudes positives vers le haut, 0 = niveau moyen. Houle `dir` : 0 = droit vers la terre, positif = vers x croissant.
 * Vent `dir` : d'où il vient, 0 = de la terre (vent de terre : lisse la face, arrache les embruns de la crête).
 *
 * Extensions au contrat (journal en tête de CONTRAT.md) : `lat`/`lng` dans `ciel` (arrondis à 0,1°, lieux publics, pour
 * la brique `ciel`) ; `maree.periode` (s, marée accélérée) ; `niveau` (niveau initial, mascaret) ; `evenements` ;
 * `profil1D` (bassin : la coupe, sans primitives) ; `fiche.avertissement`, `fiche.preuve`, `fiche.faits` ;
 * `legende` (voyage) ; `reperes` ; `fond[i].mat` selon CONTRAT.
 *
 * API : EAU_LIEUX.liste(espace?) · .lieu(id) · .ordre · .ouverture · .fond(lieu, FOND?) · .fond1D(lieu) · .faits(lieu)
 *       · .formes (formes prêtes, §« Façonner ») · .verifier() · .MAT
 */
(function (root) {
  'use strict';

  const MAT = { sable: 0, roche: 1, corail: 2, galets: 3, vase: 4, herbier: 5, beton: 6, sableMobile: 7 };
  const D2R = Math.PI / 180;

  // ───────────────────────── outils d'écriture des recettes ─────────────────────────
  // Les profils sont écrits « depuis le large » (x = distance au bord du large), comme dans les descriptions ;
  // le contrat compte y depuis la terre : y = L − x.
  const depuisLarge = (L, pts) => pts.map(([x, z]) => [Math.round((L - x) * 100) / 100, z]).sort((a, b) => a[0] - b[0]);
  const Y = (L, x) => L - x;

  // caméra en fractions de la grille : [fx, fy, hauteur m] → mètres. `focale` : équivalent 24×36 mm.
  function cameras(g, liste) {
    const Lx = g.nx * g.dx, Ly = g.ny * g.dx;
    return liste.map(c => ({
      id: c.id, nom: c.nom, focale: c.focale || 28,
      pos: [Math.round(c.de[0] * Lx), Math.round(c.de[1] * Ly), c.de[2]],
      cible: [Math.round(c.vers[0] * Lx), Math.round(c.vers[1] * Ly), c.vers[2]]
    }));
  }

  // ───────────────────────── les lieux de la plage ─────────────────────────
  const AVERT = 'Fond simplifié, inspiré de descriptions publiées : ce n\'est pas un relevé. Les chiffres sont des ordres de grandeur.';

  function lagon() {
    const L = 380, grille = { nx: 130, ny: 190, dx: 2, origine: { x: 0, y: 0 } };
    return {
      id: 'lagon', nom: 'Le lagon', nomCourt: 'Lagon', pays: 'Polynésie française', espace: 'plage',
      grille,
      fond: [
        { type: 'profil', angle: 4, lisse: false, points: [[0, 1.2], [14, 0.3], [26, 0], [40, -0.4], [70, -1.2], [110, -1.8], [150, -2.0], [172, -1.5], [182, -0.7], [190, -0.5], [204, -0.6], [225, -2], [255, -5], [300, -14], [380, -32]] },
        { type: 'recif', z: -0.55, bord: 6, mat: MAT.corail, points: [[-20, 184], [280, 184], [280, 204], [-20, 204]] },
        { type: 'chenal', largeur: 24, profondeur: 6, mat: MAT.sable, points: [[70, 215], [72, 170], [75, 130]] },
        { type: 'recif', z: 1.2, bord: 8, mat: MAT.sable, points: [[148, 88], [170, 82], [192, 88], [196, 96], [170, 106], [150, 100]] }
      ],
      houle: { Hs: 1.5, Tp: 12, dir: 8, etalement: 18, regularite: 0.45 },
      maree: { marnage: 0.3, phase: 0.25 },
      vent: { vitesse: 4, dir: 0 },
      clarte: 1, eau: { teinte: '#1fbfc4', turbidite: 0 },
      heure: { conseillee: '10:30', doree: false },
      ciel: { nuages: 0.25, lat: -17.5, lng: -149.8 },
      decor: 'eau-decor-lagon-motu',
      cameras: cameras(grille, [
        { id: 'plage', nom: 'Depuis la plage', de: [0.5, 0.02, 1.6], vers: [0.5, 0.9, 0], focale: 28 },
        { id: 'motu', nom: 'Vers le motu', de: [0.15, 0.1, 2.2], vers: [0.65, 0.7, 0], focale: 35 },
        { id: 'drone', nom: 'Vue du ciel', de: [0.5, 0.28, 90], vers: [0.5, 0.75, 0], focale: 24 },
        { id: 'ras', nom: 'Ras de l\'eau', de: [0.4, 0.28, 0.35], vers: [0.55, 0.9, 0.5], focale: 24 }
      ]),
      vie: ['sternes', 'bernard-l-ermite', 'crabes-fantomes'],
      legende: 'Une houle de plusieurs mètres s\'arrête sur le récif. Ici, l\'eau est presque immobile.',
      fiche: {
        texte: 'Le récif-barrière arrête la houle du large : elle déferle sur la crête, loin de la plage, puis s\'éteint dans le lagon. Derrière, l\'eau est calme, peu profonde, et assez claire pour voir le fond partout.\n\nRegarde la passe, cette entaille dans le récif : l\'eau que les vagues ont poussée dans le lagon ressort par là, vers le large.',
        pourLesCurieux: 'Les vagues qui passent sur le récif font monter le niveau du lagon (« setup »), ce qui crée un courant qui ressort par les passes. L\'eau y est transparente parce qu\'elle ne contient presque rien : elle absorbe d\'abord le rouge, puis le vert, d\'où le turquoise (Pope et Fry, 1997).',
        sources: ['Pope, R. M. et Fry, E. S. (1997), Absorption spectrum (380–700 nm) of pure water, Applied Optics 36(33)', 'Dean, R. G. et Dalrymple, R. A. (1991), Water Wave Mechanics for Engineers and Scientists, World Scientific'],
        danger: 'Dans les passes, le courant sort vers le large, même par mer calme : ne nage pas dans une passe.',
        avertissement: AVERT, preuve: 'int'
      }
    };
  }

  function landes() {
    const L = 360, grille = { nx: 150, ny: 180, dx: 2, origine: { x: 0, y: 0 } };
    return {
      id: 'landes', nom: 'La plage à barres (Landes)', nomCourt: 'Landes', pays: 'France', espace: 'plage',
      grille,
      fond: [
        { type: 'profil', lisse: false, points: [[0, 6], [16, 1.4], [28, 0], [48, -0.8], [78, -2.0], [118, -3.2], [170, -5.2], [250, -8.5], [360, -12]] },
        { type: 'barre', y: 165, hauteur: 3.4, largeur: 24, mat: MAT.sable, ondulation: { longueur: 110, amplitude: 11 } },
        { type: 'barre', y: 95, hauteur: 1.7, largeur: 18, mat: MAT.sable, ondulation: { longueur: 90, amplitude: 7 } },
        { type: 'chenal', largeur: 24, profondeur: 3.0, mat: MAT.sable, points: [[150, 30], [150, 110], [158, 190]] }
      ],
      houle: { Hs: 1.7, Tp: 11, dir: 8, etalement: 20, regularite: 0.3 },
      maree: { marnage: 3.6, phase: 0.1 },
      vent: { vitesse: 3, dir: 0 },
      clarte: 0.35, eau: { teinte: '#4f8f86', turbidite: 0.35 },
      heure: { conseillee: '18:00', doree: true },
      ciel: { nuages: 0.4, lat: 44.0, lng: -1.4 },
      decor: 'eau-decor-dunes-landes',
      cameras: cameras(grille, [
        { id: 'plage', nom: 'Depuis la plage', de: [0.5, 0.02, 1.7], vers: [0.5, 0.9, 0], focale: 28 },
        { id: 'dune', nom: 'Depuis la dune', de: [0.3, 0.0, 9], vers: [0.55, 0.8, 0], focale: 30 },
        { id: 'drone', nom: 'Vue du ciel', de: [0.5, 0.3, 120], vers: [0.5, 0.7, 0], focale: 24 },
        { id: 'ras', nom: 'Ras de l\'eau', de: [0.5, 0.2, 0.4], vers: [0.5, 0.9, 0.6], focale: 24 }
      ]),
      vie: ['goelands', 'becasseaux', 'crabes'],
      legende: 'Des barres de sable font casser la houle plusieurs fois avant la plage.',
      fiche: {
        texte: 'Des barres de sable parallèles à la plage font déferler la houle plusieurs fois, de plus en plus près du bord. Entre deux barres, un creux (une baïne) se remplit puis se vide.\n\nLe courant qui en sort vers le large est un courant d\'arrachement. On le repère à une bande plus calme et plus sombre qui traverse les vagues : là où il n\'y a presque pas d\'écume.',
        pourLesCurieux: 'La houle déferle là où la profondeur vaut environ 1,3 fois sa hauteur. Sur une barre, elle casse ; dans la baïne, plus profonde, elle ne casse pas : la hauteur d\'eau poussée vers la plage par les vagues repart par le chenal (courant d\'arrachement). Le type de déferlement dépend du nombre d\'Iribarren (Battjes, 1974).',
        sources: ['Battjes, J. A. (1974), Surf similarity, Proc. 14th Int. Conf. on Coastal Engineering', 'Castelle, B. et al., travaux sur les plages à barres de la côte aquitaine (à confirmer dans CREDITS.md)'],
        danger: 'Les baïnes sont une cause fréquente de noyade sur cette côte : baigne-toi entre les drapeaux, dans une zone surveillée.',
        avertissement: AVERT, preuve: 'int'
      }
    };
  }

  function teahupoo() {
    const L = 520, grille = { nx: 130, ny: 260, dx: 2, origine: { x: 0, y: 0 } };
    return {
      id: 'teahupoo', nom: 'Teahupoʻo', nomCourt: 'Teahupoʻo', pays: 'Polynésie française', espace: 'plage',
      grille,
      fond: [
        { type: 'profil', angle: 8, lisse: false, points: [[0, 2.5], [24, 0], [40, -1.5], [64, -5.0], [130, -5.5], [150, -1.7], [170, -1.3], [250, -1.3], [272, -3], [300, -8], [330, -16], [365, -35], [420, -80], [520, -135]] },
        { type: 'recif', z: -1.25, bord: 6, mat: MAT.corail, points: [[-20, 152], [300, 152], [300, 258], [-20, 258]] },
        { type: 'chenal', largeur: 40, profondeur: 20, mat: MAT.corail, points: [[215, 235], [218, 300], [220, 380]] }
      ],
      houle: { Hs: 5, Tp: 14, dir: 10, etalement: 8, regularite: 0.8 },
      maree: { marnage: 0.3, phase: 0.5 },
      vent: { vitesse: 5, dir: 0 },
      clarte: 1, eau: { teinte: '#0fa9b8', turbidite: 0 },
      heure: { conseillee: '08:30', doree: false },
      ciel: { nuages: 0.2, lat: -17.9, lng: -149.3 },
      decor: 'eau-decor-montagne-tahiti',
      cameras: cameras(grille, [
        { id: 'chenal', nom: 'Depuis le chenal', de: [0.9, 0.62, 3], vers: [0.35, 0.4, 2], focale: 40 },
        { id: 'bateau', nom: 'Ras de l\'eau', de: [0.85, 0.5, 0.6], vers: [0.3, 0.4, 1.5], focale: 35 },
        { id: 'drone', nom: 'Vue du ciel', de: [0.6, 0.45, 110], vers: [0.4, 0.4, 0], focale: 24 },
        { id: 'sous', nom: 'Sous la surface', de: [0.5, 0.5, -3], vers: [0.4, 0.4, -1], focale: 20 }
      ]),
      vie: [],
      reperes: ['regle'],
      legende: 'Teahupoʻo : le récif est à moins de deux mètres sous la vague.',
      fiche: {
        texte: 'Une houle longue venue du sud, née de tempêtes à des milliers de kilomètres, arrive sans rien rencontrer. Puis le fond remonte presque d\'un coup, en un mur de corail. La vague n\'a pas le temps de s\'amincir : sa lèvre est lourde et plonge en un tube large, juste au-dessus du récif.\n\nDerrière le récif, un chenal profond laisse l\'énergie repartir. Essaie de raboter la marche : la vague s\'étale et le tube disparaît.',
        pourLesCurieux: 'Quand la pente du fond est très forte, le nombre d\'Iribarren ξ = tan β / √(H/L₀) est grand : le déferlement est plongeant, voire gonflant. Plus le récif est abrupt et proche de la surface, plus la lèvre est épaisse et la face creuse (Battjes, 1974 ; Peregrine, 1983 ; Scarfe et al., 2003).',
        sources: ['Battjes, J. A. (1974), Surf similarity', 'Peregrine, D. H. (1983), Breaking waves on beaches, Annual Review of Fluid Mechanics 15', 'Scarfe, B. E., Elwany, M. H. S., Mead, S. T. et Black, K. P. (2003), The science of surfing waves and surfing breaks, a review, Scripps Institution of Oceanography', 'Mead, S. T. et Black, K. P. (2001), Functional component combinations controlling surfing wave quality, Journal of Coastal Research SI 29'],
        danger: 'Le récif est à très faible profondeur sous la vague : des blessures graves et des décès y sont documentés.',
        avertissement: AVERT, preuve: 'int'
      }
    };
  }

  function jaws() {
    const L = 1100, grille = { nx: 140, ny: 275, dx: 4, origine: { x: 0, y: 0 } };
    return {
      id: 'jaws', nom: 'Jaws (Peʻahi)', nomCourt: 'Jaws', pays: 'États-Unis (Maui, Hawaï)', espace: 'plage',
      grille,
      fond: [
        { type: 'profil', angle: 14, points: [[0, 35], [60, 10], [140, 0.8], [200, -1], [270, -5], [340, -9], [420, -16], [540, -35], [700, -65], [1100, -100]] },
        { type: 'crete', x1: 150, y1: 740, x2: 210, y2: 470, largeur: 130, hauteur: 26, mat: MAT.roche },
        { type: 'canyon', x1: 370, y1: 420, x2: 350, y2: 720, largeur: 100, profondeur: 25 }
      ],
      houle: { Hs: 9, Tp: 17, dir: 15, etalement: 10, regularite: 0.8 },
      maree: { marnage: 0.6, phase: 0.3 },
      vent: { vitesse: 3, dir: 0 },
      clarte: 0.8, eau: { teinte: '#0d6fa6', turbidite: 0.03 },
      heure: { conseillee: '09:00', doree: false },
      ciel: { nuages: 0.3, lat: 20.9, lng: -156.3 },
      decor: 'eau-decor-cote-maui',
      cameras: cameras(grille, [
        { id: 'falaise', nom: 'Depuis la falaise', de: [0.3, 0.04, 28], vers: [0.55, 0.45, 0], focale: 50 },
        { id: 'chenal', nom: 'Depuis le chenal', de: [0.85, 0.5, 4], vers: [0.4, 0.35, 6], focale: 40 },
        { id: 'drone', nom: 'Vue du ciel', de: [0.5, 0.4, 180], vers: [0.5, 0.45, 0], focale: 24 },
        { id: 'ras', nom: 'Ras de l\'eau', de: [0.8, 0.55, 0.8], vers: [0.4, 0.38, 6], focale: 35 }
      ]),
      vie: [],
      echelle: { type: 'surfeur', x: 290, y: 520 },
      reperes: ['surfeur', 'jet-ski', 'regle'],
      legende: 'Peʻahi : une houle de plusieurs milliers de kilomètres se concentre sur un haut-fond.',
      fiche: {
        texte: 'Une très longue houle du Pacifique nord, partie de tempêtes à plusieurs milliers de kilomètres, rencontre un fond qui remonte sur un récif au pied d\'une falaise. Les crêtes se courbent autour d\'un haut-fond et se rejoignent : l\'énergie se concentre, la vague devient immense.\n\nLes silhouettes grises sont à l\'échelle : un surfeur mesure environ 1,8 m. Active les rayons de houle pour voir où l\'énergie se concentre.',
        pourLesCurieux: 'Une houle ralentit là où l\'eau est moins profonde : ses crêtes tournent vers le haut-fond (réfraction, loi de Snell) et ses rayons se resserrent. Là où ils se resserrent, l\'énergie par mètre de crête augmente : la hauteur croît comme √(b₀/b), avec b l\'écart entre deux rayons voisins (Dean et Dalrymple, 1991).',
        sources: ['Dean, R. G. et Dalrymple, R. A. (1991), Water Wave Mechanics for Engineers and Scientists, World Scientific', 'Scarfe et al. (2003), The science of surfing waves and surfing breaks, a review', 'Mead et Black (2001), Journal of Coastal Research SI 29'],
        danger: 'Des vagues de plus de dix mètres sur un récif : on y accède par remorquage ; des blessures graves y sont documentées.',
        avertissement: AVERT, preuve: 'int'
      }
    };
  }

  function belharra() {
    const L = 2600, grille = { nx: 160, ny: 260, dx: 10, origine: { x: 0, y: 0 } };
    return {
      id: 'belharra', nom: 'Belharra', nomCourt: 'Belharra', pays: 'France (Pays basque)', espace: 'plage',
      grille,
      fond: [
        { type: 'profil', points: [[0, 6], [40, 0], [100, -8], [260, -25], [500, -48], [1000, -65], [2600, -70]] },
        { type: 'gauss', x: 800, y: 1900, rx: 200, ry: 200, hauteur: 62, mat: MAT.roche }
      ],
      houle: { Hs: 7, Tp: 18, dir: -12, etalement: 8, regularite: 0.85 },
      maree: { marnage: 3.2, phase: 0.2 },
      vent: { vitesse: 4, dir: 0 },
      clarte: 0.55, eau: { teinte: '#1c6f86', turbidite: 0.12 },
      heure: { conseillee: '11:00', doree: false },
      ciel: { nuages: 0.5, lat: 43.4, lng: -1.8 },
      decor: 'eau-decor-falaise-basque',
      cameras: cameras(grille, [
        { id: 'bateau', nom: 'Depuis un bateau', de: [0.75, 0.82, 4], vers: [0.5, 0.74, 3], focale: 35 },
        { id: 'falaise', nom: 'Depuis la falaise', de: [0.3, 0.03, 60], vers: [0.5, 0.75, 0], focale: 40 },
        { id: 'drone', nom: 'Vue du ciel', de: [0.5, 0.55, 1600], vers: [0.5, 0.75, 0], focale: 24 },
        { id: 'ras', nom: 'Ras de l\'eau', de: [0.7, 0.8, 0.8], vers: [0.5, 0.74, 5], focale: 35 }
      ]),
      vie: [],
      echelle: { type: 'jet-ski', x: 880, y: 1800 },
      reperes: ['jet-ski', 'regle'],
      legende: 'Belharra : la houle ne casse pas près de la côte, mais sur un banc isolé au large.',
      fiche: {
        texte: 'Près de la côte, la houle ne déferle pas : elle voyage en eau profonde. Mais quelques kilomètres au large, un haut-fond isolé la fait ralentir et se courber. Les rayons se rejoignent au-dessus du banc, la vague grossit et déferle là, loin de tout rivage.\n\nActive les rayons de houle : tu vois la houle se concentrer sur le banc. Aplatis le banc avec le pinceau, et la grosse vague disparaît.',
        pourLesCurieux: 'La profondeur du banc dans ce module est choisie pour que la vague casse à la hauteur indiquée : elle est plus faible que celle du banc réel, dont la forme et la profondeur ne sont pas reprises ici. Le principe est celui d\'une lentille : un monticule sous l\'eau rassemble les rayons comme un verre convexe rassemble la lumière.',
        sources: ['Dean, R. G. et Dalrymple, R. A. (1991), Water Wave Mechanics for Engineers and Scientists', 'Cartes marines du SHOM pour les fonds réels (non utilisées ici ; à confirmer dans CREDITS.md)'],
        danger: 'Houle exceptionnelle, loin de la côte : on ne l\'atteint que par remorquage, avec une équipe de sécurité.',
        avertissement: AVERT, preuve: 'int'
      }
    };
  }

  function nazare() {
    const L = 2200, grille = { nx: 140, ny: 220, dx: 10, origine: { x: 0, y: 0 } };
    return {
      id: 'nazare', nom: 'Nazaré', nomCourt: 'Nazaré', pays: 'Portugal', espace: 'plage',
      grille,
      fond: [
        { type: 'profil', points: [[0, 12], [280, 3], [350, 0], [420, -6], [500, -18], [700, -40], [1000, -65], [1500, -90], [2200, -110]] },
        { type: 'canyon', x1: 700, y1: 2200, x2: 700, y2: 1500, largeur: 560, profondeur: 190 },
        { type: 'canyon', x1: 700, y1: 1500, x2: 690, y2: 800, largeur: 380, profondeur: 75 },
        { type: 'canyon', x1: 690, y1: 800, x2: 670, y2: 380, largeur: 220, profondeur: 30 },
        { type: 'digue', x1: 50, y1: 230, x2: 130, y2: 380, largeur: 100, sommet: 28, mat: MAT.roche }
      ],
      houle: { Hs: 9, Tp: 17, dir: -15, etalement: 12, regularite: 0.75 },
      maree: { marnage: 2.8, phase: 0.4 },
      vent: { vitesse: 4, dir: 0 },
      clarte: 0.55, eau: { teinte: '#1b6f8a', turbidite: 0.1 },
      heure: { conseillee: '10:00', doree: false },
      ciel: { nuages: 0.35, lat: 39.6, lng: -9.1 },
      decor: 'eau-decor-promontoire-nazare',
      cameras: cameras(grille, [
        { id: 'promontoire', nom: 'Depuis le promontoire', de: [0.05, 0.1, 40], vers: [0.55, 0.3, 0], focale: 45 },
        { id: 'bateau', nom: 'Depuis un bateau', de: [0.7, 0.45, 4], vers: [0.4, 0.2, 6], focale: 40 },
        { id: 'drone', nom: 'Vue du ciel', de: [0.5, 0.3, 600], vers: [0.5, 0.35, 0], focale: 24 },
        { id: 'ras', nom: 'Ras de l\'eau', de: [0.75, 0.4, 0.8], vers: [0.4, 0.2, 6], focale: 35 }
      ]),
      vie: [],
      echelle: { type: 'surfeur', x: 630, y: 420 },
      reperes: ['surfeur', 'jet-ski', 'regle'],
      legende: 'Nazaré : un canyon sous-marin amène la houle tout près de la falaise.',
      fiche: {
        texte: 'Un canyon sous-marin de plus de 200 km de long arrive tout près de la côte. Au-dessus du canyon, l\'eau est profonde et la houle va vite ; sur les flancs moins profonds, elle ralentit. Les rayons de houle s\'écartent au-dessus du canyon et se resserrent sur ses flancs, du côté du promontoire.\n\nPuis le fond remonte d\'un coup : la vague, déjà concentrée, devient très haute juste devant la falaise. Active les rayons de houle, puis comble le canyon avec le pinceau : l\'effet change.',
        pourLesCurieux: 'C\'est la réfraction : la célérité de phase dépend de la profondeur, donc une crête se courbe vers l\'eau la moins profonde. Les rayons de ce module montrent cet effet seul. L\'explication complète est plus riche (diffraction, houle réfléchie par la côte) et reste discutée : le noyau en reproduit une part, pas tout.',
        sources: ['Dean, R. G. et Dalrymple, R. A. (1991), Water Wave Mechanics for Engineers and Scientists', 'Scarfe et al. (2003), The science of surfing waves and surfing breaks, a review', 'travaux sur le canyon de Nazaré (à confirmer dans CREDITS.md)'],
        danger: 'Des blessures graves y sont documentées ; des équipes de sauvetage en mer veillent sur la zone.',
        avertissement: AVERT, preuve: 'int'
      }
    };
  }

  function pipeline() {
    const L = 400, grille = { nx: 140, ny: 200, dx: 2, origine: { x: 0, y: 0 } };
    return {
      id: 'pipeline', nom: 'Pipeline', nomCourt: 'Pipeline', pays: 'États-Unis (Oʻahu, Hawaï)', espace: 'plage',
      grille,
      fond: [
        { type: 'profil', angle: 6, lisse: false, points: [[0, 2], [32, 0], [48, -0.6], [66, -2.0], [82, -3.0], [98, -1.8], [112, -3.5], [128, -7.0], [150, -7.5], [166, -3.0], [178, -2.2], [198, -3.2], [225, -8], [260, -18], [330, -42], [400, -52]] },
        { type: 'recif', z: -2.6, bord: 6, mat: MAT.roche, points: [[-10, 178], [300, 178], [300, 200], [-10, 200]] }
      ],
      houle: { Hs: 4.2, Tp: 15, dir: -10, etalement: 10, regularite: 0.8 },
      maree: { marnage: 0.5, phase: 0.6 },
      vent: { vitesse: 5, dir: 0 },
      clarte: 0.9, eau: { teinte: '#0fa1c0', turbidite: 0.01 },
      heure: { conseillee: '08:00', doree: false },
      ciel: { nuages: 0.25, lat: 21.7, lng: -158.1 },
      decor: 'eau-decor-cote-maui',
      cameras: cameras(grille, [
        { id: 'plage', nom: 'Depuis la plage', de: [0.5, 0.02, 2.2], vers: [0.5, 0.6, 1], focale: 40 },
        { id: 'chenal', nom: 'Depuis le chenal', de: [0.9, 0.55, 2.5], vers: [0.35, 0.4, 1.5], focale: 40 },
        { id: 'drone', nom: 'Vue du ciel', de: [0.5, 0.4, 90], vers: [0.5, 0.5, 0], focale: 24 },
        { id: 'ras', nom: 'Ras de l\'eau', de: [0.8, 0.5, 0.5], vers: [0.35, 0.4, 1.5], focale: 28 }
      ]),
      vie: [],
      reperes: ['regle'],
      legende: 'Pipeline : un récif de lave à trois mètres de profondeur creuse la vague.',
      fiche: {
        texte: 'Devant la plage, un récif de lave et de corail est couvert de quelques mètres d\'eau seulement. La houle d\'hiver du Pacifique nord arrive en eau profonde, se creuse brutalement sur le rebord du récif et déferle en un tube creux et épais.\n\nUne seconde barre plus près du bord fait casser les vagues restantes. Creuse un peu le récif : la vague change de forme.',
        pourLesCurieux: 'Une marche suivie d\'une dalle peu profonde donne une vague qui se creuse et déferle d\'un coup. Les tronçons de crête ne cassent pas tous au même endroit ni au même moment : c\'est le point de déferlement qui court le long de la crête (« peel »).',
        sources: ['Scarfe et al. (2003), The science of surfing waves and surfing breaks, a review', 'Peregrine, D. H. (1983), Breaking waves on beaches, Annual Review of Fluid Mechanics 15'],
        danger: 'Récif de lave et de corail à faible profondeur : des blessures graves et des décès y sont documentés.',
        avertissement: AVERT, preuve: 'int'
      }
    };
  }

  function mavericks() {
    const L = 1400, grille = { nx: 117, ny: 233, dx: 6, origine: { x: 0, y: 0 } };
    return {
      id: 'mavericks', nom: 'Mavericks', nomCourt: 'Mavericks', pays: 'États-Unis (Californie)', espace: 'plage',
      grille,
      fond: [
        { type: 'profil', angle: -4, points: [[0, 2.5], [160, 0], [220, -2], [280, -6], [360, -12], [470, -24], [800, -34], [1400, -45]] },
        { type: 'crete', x1: 150, y1: 330, x2: 350, y2: 430, largeur: 90, hauteur: 18, mat: MAT.roche },
        { type: 'crete', x1: 350, y1: 430, x2: 550, y2: 330, largeur: 90, hauteur: 18, mat: MAT.roche }
      ],
      houle: { Hs: 9, Tp: 18, dir: -15, etalement: 12, regularite: 0.8 },
      maree: { marnage: 1.6, phase: 0.2 },
      vent: { vitesse: 4, dir: 0 },
      clarte: 0.45, eau: { teinte: '#2c7a86', turbidite: 0.15 },
      heure: { conseillee: '09:30', doree: false },
      ciel: { nuages: 0.45, lat: 37.5, lng: -122.5 },
      decor: 'eau-decor-cote-californie',
      cameras: cameras(grille, [
        { id: 'falaise', nom: 'Depuis la falaise', de: [0.3, 0.02, 30], vers: [0.5, 0.3, 0], focale: 45 },
        { id: 'bateau', nom: 'Depuis un bateau', de: [0.8, 0.35, 4], vers: [0.45, 0.25, 5], focale: 40 },
        { id: 'drone', nom: 'Vue du ciel', de: [0.5, 0.3, 400], vers: [0.5, 0.3, 0], focale: 24 },
        { id: 'ras', nom: 'Ras de l\'eau', de: [0.75, 0.35, 0.8], vers: [0.45, 0.25, 5], focale: 35 }
      ]),
      vie: [],
      echelle: { type: 'surfeur', x: 350, y: 400 },
      reperes: ['surfeur', 'jet-ski', 'regle'],
      legende: 'Mavericks : le fond monte doucement, puis la vague gonfle et casse d\'un seul coup.',
      fiche: {
        texte: 'Au large d\'une côte froide, le fond remonte très doucement sur plus d\'un kilomètre, puis se relève sur un récif en arc. La houle gonfle longtemps avant de déferler, d\'un seul coup, près du bord.\n\nLa pente douce fait que la vague grossit avant de casser. Compare avec Teahupoʻo, où le fond se relève presque d\'un coup.',
        pourLesCurieux: 'Sur une pente douce, la houle gonfle sans casser (loi de Green : H ∝ h^(−1/4)) jusqu\'à ce que la crête devienne trop haute pour la profondeur. Le profil de ce fond est simplifié : seul le principe (rampe longue puis arc de récif) est conservé.',
        sources: ['Green, G. (1838), On the motion of waves in a variable canal of small depth and width, Trans. Cambridge Phil. Soc.', 'Scarfe et al. (2003), The science of surfing waves and surfing breaks, a review'],
        danger: 'Eau froide, récif et rochers : des décès y sont documentés.',
        avertissement: AVERT, preuve: 'int'
      }
    };
  }

  function mundaka() {
    const L = 560, grille = { nx: 168, ny: 224, dx: 2.5, origine: { x: 0, y: 0 } };
    return {
      id: 'mundaka', nom: 'Mundaka', nomCourt: 'Mundaka', pays: 'Espagne (Pays basque)', espace: 'plage',
      grille,
      fond: [
        { type: 'profil', angle: 0, points: [[0, 3], [10, 0.5], [20, 0], [60, -1], [130, -3], [210, -5], [300, -7.5], [430, -10.5], [560, -13]] },
        { type: 'crete', x1: 50, y1: 170, x2: 330, y2: 300, largeur: 42, hauteur: 4.6, mat: MAT.sableMobile },
        { type: 'chenal', largeur: 48, profondeur: 8, mat: MAT.vase, points: [[385, 0], [360, 70], [345, 160], [325, 260]] },
        { type: 'digue', x1: 410, y1: 30, x2: 410, y2: 150, largeur: 12, sommet: 3 }
      ],
      sedimentsMobiles: true,
      houle: { Hs: 2.6, Tp: 14, dir: 10, etalement: 14, regularite: 0.6 },
      maree: { marnage: 3.8, phase: 0.55 },
      vent: { vitesse: 3, dir: 0 },
      clarte: 0.5, eau: { teinte: '#3f8a80', turbidite: 0.18 },
      heure: { conseillee: '17:30', doree: true },
      ciel: { nuages: 0.45, lat: 43.4, lng: -2.7 },
      decor: 'eau-decor-estuaire',
      cameras: cameras(grille, [
        { id: 'plage', nom: 'Depuis la rive', de: [0.8, 0.03, 4], vers: [0.2, 0.55, 0], focale: 35 },
        { id: 'chenal', nom: 'Depuis le chenal', de: [0.85, 0.45, 2.5], vers: [0.2, 0.5, 1], focale: 40 },
        { id: 'drone', nom: 'Vue du ciel', de: [0.5, 0.35, 140], vers: [0.5, 0.5, 0], focale: 24 },
        { id: 'ras', nom: 'Ras de l\'eau', de: [0.7, 0.4, 0.5], vers: [0.2, 0.5, 1], focale: 28 }
      ]),
      vie: ['goelands'],
      legende: 'Mundaka : une barre de sable oblique fait casser la vague sur plusieurs centaines de mètres.',
      fiche: {
        texte: 'À l\'embouchure d\'une rivière, le courant dépose des bancs de sable qui forment une barre oblique. La vague y casse d\'un bout à l\'autre, très longtemps : le point de déferlement court le long de la barre, et le tube avance avec le surfeur.\n\nCette barre n\'est pas fixe : elle bouge avec les crues, les tempêtes et les travaux. Ici, tu pourras la laisser bouger toi-même.',
        pourLesCurieux: 'Quand la crête arrive de biais sur la barre, le point où elle casse se déplace le long de la crête plus vite que la vague n\'avance : c\'est le « peel ». Plus la barre est oblique, plus il est rapide. Le transport du sable suit une loi simple de type Exner : le fond monte là où le courant ralentit et descend là où il accélère.',
        sources: ['Exner, F. M. (1925), Über die Wechselwirkung zwischen Wasser und Geschiebe in Flüssen', 'Scarfe et al. (2003), The science of surfing waves and surfing breaks, a review', 'la disparition puis le retour de la barre après des dragages dans les années 2000 (à confirmer dans CREDITS.md)'],
        danger: 'Courants forts à l\'embouchure de la ria, surtout à marée descendante ; le fond change d\'une saison à l\'autre.',
        avertissement: AVERT, preuve: 'int'
      }
    };
  }

  function mascaret() {
    const L = 1800, grille = { nx: 84, ny: 360, dx: 5, origine: { x: 0, y: 0 } };
    return {
      id: 'mascaret', nom: 'Le mascaret', nomCourt: 'Mascaret', pays: 'estuaires du monde', espace: 'plage',
      grille,
      fond: [
        { type: 'profil', points: [[0, 3], [1800, 3]] },
        { type: 'chenal', largeur: 70, profondeur: 6.0, mat: MAT.vase, points: [[210, 0], [210, 600]] },
        { type: 'chenal', largeur: 130, profondeur: 7.0, mat: MAT.vase, points: [[210, 600], [210, 1200]] },
        { type: 'chenal', largeur: 240, profondeur: 8.5, mat: MAT.vase, points: [[210, 1200], [210, 1800]] }
      ],
      niveau: -1.4,
      forcage: { type: 'maree-entree', montee: 1.4, duree: 240 },
      houle: { Hs: 2.2, Tp: 90, dir: 0, etalement: 0, regularite: 1 },
      maree: { marnage: 3, phase: 0.75, periode: 900 },
      vent: { vitesse: 2, dir: 0 },
      clarte: 0.12, eau: { teinte: '#8a7a55', turbidite: 1.6 },
      heure: { conseillee: '17:00', doree: true },
      ciel: { nuages: 0.5, lat: 44.9, lng: -0.2 },
      decor: 'eau-decor-estuaire',
      cameras: cameras(grille, [
        { id: 'berge', nom: 'Depuis la berge', de: [0.05, 0.4, 3], vers: [0.5, 0.7, 0], focale: 35 },
        { id: 'pont', nom: 'Depuis le pont', de: [0.5, 0.45, 12], vers: [0.5, 0.9, 0], focale: 40 },
        { id: 'drone', nom: 'Vue du ciel', de: [0.5, 0.35, 380], vers: [0.5, 0.6, 0], focale: 24 },
        { id: 'ras', nom: 'Ras de l\'eau', de: [0.4, 0.4, 0.4], vers: [0.5, 0.8, 0.5], focale: 28 }
      ]),
      vie: ['goelands'],
      legende: 'Le mascaret : un front d\'eau remonte le fleuve à contre-courant.',
      fiche: {
        texte: 'Quand la marée monte dans un estuaire en entonnoir, la mer entre d\'un coup : un front d\'eau, parfois une marche de plus d\'un mètre, remonte le fleuve à contre-courant.\n\nSi le front est faible, il s\'allonge en une suite d\'ondulations. S\'il est fort, il déferle et roule en écume. Ici, la marée est accélérée pour que tu le voies arriver en quelques minutes.',
        pourLesCurieux: 'C\'est un ressaut hydraulique qui se déplace. Son comportement dépend du nombre de Froude : en dessous d\'environ 1,3, des ondulations suivent le front (ressaut ondulé) ; au-dessus, il déferle (Chanson, 2011). L\'entonnoir resserre le chenal et renforce le front (Bonneton et al., 2015).',
        sources: ['Chanson, H. (2011), Tidal Bores, Aegir, Eagre, Mascaret, Pororoca: Theory and Observations, World Scientific', 'Bonneton, P., Bonneton, N., Parisot, J.-P. et Castelle, B. (2015), Tidal bore dynamics in funnel-shaped estuaries, Journal of Geophysical Research: Oceans 120'],
        danger: 'Le mascaret monte vite et rend les berges basses dangereuses ; reste sur la berge haute.',
        avertissement: AVERT, preuve: 'int'
      }
    };
  }

  function baie() {
    const L = 6000, grille = { nx: 80, ny: 120, dx: 50, origine: { x: 0, y: 0 } };
    return {
      id: 'baie', nom: 'La grande baie', nomCourt: 'Baie', pays: 'baie imaginaire', espace: 'baie',
      grille,
      fond: [
        { type: 'profil', points: [[0, 6], [400, 2.5], [500, 0], [700, -1], [1100, -8], [1600, -30], [2200, -90], [3000, -260], [4200, -900], [6000, -1500]] },
        { type: 'digue', x1: 0, y1: 500, x2: 700, y2: 1500, largeur: 600, sommet: 90, mat: MAT.roche },
        { type: 'digue', x1: 4000, y1: 500, x2: 3300, y2: 1300, largeur: 600, sommet: 90, mat: MAT.roche }
      ],
      evenements: [{
        id: 'tsunami', nom: 'Un tsunami',
        appel: { x: 2000, y: 5100, rayon: 1500, soulevement: 14, retrait: true, duree: 20 }
      }],
      houle: { Hs: 0.4, Tp: 8, dir: 0, etalement: 15, regularite: 0.4 },
      maree: { marnage: 1.2, phase: 0.3 },
      vent: { vitesse: 3, dir: 0 },
      clarte: 0.6, eau: { teinte: '#1d7fa0', turbidite: 0.08 },
      heure: { conseillee: '16:00', doree: false },
      ciel: { nuages: 0.4, lat: 38.0, lng: -9.5 },
      decor: 'eau-decor-cote-californie',
      cameras: cameras(grille, [
        { id: 'plage', nom: 'Depuis la plage', de: [0.5, 0.005, 6], vers: [0.5, 0.6, 0], focale: 24 },
        { id: 'cap', nom: 'Depuis le cap', de: [0.04, 0.05, 90], vers: [0.55, 0.7, 0], focale: 28 },
        { id: 'drone', nom: 'Vue du ciel', de: [0.5, 0.4, 5200], vers: [0.5, 0.55, 0], focale: 24 }
      ]),
      vie: ['goelands'],
      reperes: ['regle'],
      legende: 'Un tsunami ne déferle pas : il monte.',
      fiche: {
        texte: 'Un tsunami n\'est pas une grande vague qui déferle : c\'est une montée d\'eau très longue, comme une marée qui arrive en quelques minutes. Au large, on ne le voit presque pas. En approchant de la côte, l\'eau devient moins profonde : il ralentit, se resserre et monte sur la terre.\n\nLance l\'événement : regarde la mer se retirer, puis revenir. La première vague n\'est pas toujours la plus haute.',
        pourLesCurieux: 'En eau profonde, un tsunami va à c = √(g h) : 200 m/s pour 4 000 m de fond, soit environ 700 km/h. Sa longueur d\'onde fait des dizaines de kilomètres, bien plus que la profondeur. La loi de Green explique sa croissance près du bord (H ∝ h^(−1/4)) ; sur une pente, la montée maximale sur terre dépend de la pente et de la hauteur (Synolakis, 1987).',
        sources: ['Synolakis, C. E. (1987), The runup of solitary waves, Journal of Fluid Mechanics 185', 'Hammack, J. L. (1973), A note on tsunamis: their generation and propagation in an ocean of uniform depth, Journal of Fluid Mechanics 60'],
        danger: 'Un tsunami ne s\'annonce pas à l\'œil : si la mer se retire d\'un coup ou si le sol tremble fort, monte à pied en hauteur sans attendre, et suis les consignes locales.',
        avertissement: 'Baie imaginaire, simplifiée. Sur un domaine de 6 km, on ne voit que le front de l\'onde, pas sa longueur réelle.', preuve: 'int'
      }
    };
  }

  // ───────────────────────── les bassins (le long canal de profil) ─────────────────────────
  // ny = 1, i le long du canal, batteur à gauche (x = 0). Pas de primitives : la coupe est donnée directement
  // (`profil1D`, points [x, z], x = distance au batteur) ; `EAU_LIEUX.fond1D` en fait un FOND.
  function bassin(id, nom, nomCourt, profil, extra) {
    const dx = 0.05, nx = 2000;
    return Object.assign({
      id, nom, nomCourt, pays: 'laboratoire', espace: 'bassin',
      grille: { nx, ny: 1, dx, origine: { x: 0, y: 0 } },
      fond: [{ type: 'profil', lisse: false, points: profil, mat: MAT.beton }], profil1D: { points: profil, mat: MAT.beton, mur: false },
      houle: null,
      maree: { marnage: 0, phase: 0 }, vent: { vitesse: 0, dir: 0 },
      clarte: 1, eau: { teinte: '#1a8fb0', turbidite: 0 },
      heure: { conseillee: '14:00', doree: false }, ciel: { nuages: 0 },
      decor: 'eau-decor-hall-canal',
      cameras: [],
      vie: [], reperes: ['regle'], legende: nom
    }, extra);
  }
  const FICHE_B = (texte, curieux, sources) => ({ texte, pourLesCurieux: curieux, sources, danger: 'Aucun : c\'est un canal de laboratoire, à l\'échelle d\'un petit port.', avertissement: 'Canal numérique de 100 m, profondeur de 2,5 m ; les courbes sont celles du modèle, comparées à des lois publiées.', preuve: 'doc' });
  const SRC_LAB = ['Synolakis, C. E. (1987), The runup of solitary waves, Journal of Fluid Mechanics 185', 'Dean et Dalrymple (1991), Water Wave Mechanics for Engineers and Scientists'];

  function bassins() {
    return [
      bassin('bassin-plat', 'Le bassin, fond plat', 'Fond plat',
        [[0, -2.5], [88, -2.5], [100, -1.2]],
        { batteurDefaut: { type: 'solitaire', H: 0.5 }, profondeur: 2.5, legende: 'L\'onde solitaire de Russell avance sans se déformer.',
          fiche: FICHE_B('En 1834, John Scott Russell suit à cheval une onde qui avance sans se déformer dans un canal. Lance l\'onde solitaire : sa forme reste la même sur toute la longueur.', 'Une onde solitaire est un équilibre entre le raidissement (la crête va plus vite que le pied) et la dispersion (les vagues courtes vont moins vite que les longues). Sa forme est η = H sech²(√(3H/4h³)·(x − ct)) avec c = √(g(h + H)).', ['Russell, J. S. (1844), Report on Waves, British Association', 'Boussinesq, J. (1872), Théorie des ondes et des remous qui se propagent le long d\'un canal rectangulaire horizontal, J. Math. Pures Appl.']) }),
      bassin('bassin-plongeante', 'Le bassin, la vague plongeante (1 pour 15)', 'Plongeante',
        [[0, -2.5], [45, -2.5], [82.5, 0], [100, 1.17]],
        { batteurDefaut: { type: 'solitaire', H: 1.1 }, profondeur: 2.5, legende: 'La lèvre se jette en avant et enferme une poche d\'air.',
          fiche: FICHE_B('Une onde haute (1,1 m sur 2,5 m d\'eau) arrive sur une pente de 1 pour 15. Le pied ralentit, la crête continue : la face se redresse, la lèvre se jette, enferme une poche d\'air, retombe en gerbe et laisse des bulles. La caméra passe au ralenti, comme celles des laboratoires.', 'Pour une onde solitaire, le type de déferlement dépend du paramètre S₀ = 1,521·s/√(H/h) (s : pente) : plongeant entre 0,025 et 0,3, déversant en dessous, gonflant au-dessus. Ici S₀ ≈ 0,15. La lèvre est calculée par une fenêtre de particules (méthode FLIP) cousue au canal.', ['Grilli, S. T., Svendsen, I. A. et Subramanya, R. (1997), Breaking criterion and characteristics for solitary waves on slopes, Journal of Waterway, Port, Coastal, and Ocean Engineering 123', 'Zhu, Y. et Bridson, R. (2005), Animating sand as a fluid, ACM SIGGRAPH'].concat(SRC_LAB)) }),
      bassin('bassin-pente-20', 'Le bassin, plage douce (1 pour 20)', 'Plage 1:20',
        [[0, -2.5], [40, -2.5], [90, 0], [100, 0.5]],
        { batteurDefaut: { type: 'solitaire', H: 0.06 }, profondeur: 2.5, legende: 'La vague gonfle sur la pente, puis monte sur la plage.',
          fiche: FICHE_B('Une pente douce : la vague gonfle en approchant, puis monte sur la plage. Regarde la hauteur monter quand l\'eau devient moins profonde.', 'Quand la profondeur h diminue lentement, la hauteur de l\'onde croît comme h^(−1/4) (loi de Green). Pour une onde solitaire qui ne déferle pas, la montée maximale R sur une pente de cotangente cot β vérifie R/d = 2,831·√(cot β)·(H/d)^1,25 (Synolakis, 1987).', SRC_LAB) }),
      bassin('bassin-pente-50', 'Le bassin, plage très douce (1 pour 50)', 'Plage 1:50',
        [[0, -2.0], [20, -2.0], [100, -0.4]],
        { batteurDefaut: { type: 'houle', H: 0.4, T: 6 }, profondeur: 2.0, legende: 'Sur une pente très douce, la vague déferle en s\'éboulant (déversant).',
          fiche: FICHE_B('Une pente très douce : la vague s\'éboule petit à petit en écume, sans enroulement.', 'Le nombre d\'Iribarren ξ = tan β / √(H/L₀) est petit (inférieur à 0,5) : déferlement déversant. Pour 0,5 < ξ < 3,3, il est plongeant ; au-delà, gonflant (Battjes, 1974).', ['Battjes, J. A. (1974), Surf similarity'].concat(SRC_LAB)) }),
      bassin('bassin-pente-5', 'Le bassin, plage raide (1 pour 5)', 'Plage 1:5',
        [[0, -2.5], [60, -2.5], [72.5, 0], [80, 1.5], [100, 5.5]],
        { batteurDefaut: { type: 'houle', H: 0.5, T: 5 }, profondeur: 2.5, legende: 'Sur une pente raide, la vague se soulève et se brise contre la plage.',
          fiche: FICHE_B('Une pente raide : la vague ne déferle presque pas, elle se soulève et se brise contre la plage en gerbe.', 'ξ est grand (supérieur à 3,3) : déferlement gonflant ou frontal. Une grande partie de l\'énergie est réfléchie vers le large.', ['Battjes, J. A. (1974), Surf similarity'].concat(SRC_LAB)) }),
      bassin('bassin-marche', 'Le bassin, récif en marche', 'Récif en marche',
        [[0, -3.5], [50, -3.5], [52, -0.8], [85, -0.8], [87, 2.5], [100, 4]],
        { batteurDefaut: { type: 'houle', H: 0.6, T: 7 }, profondeur: 3.5, legende: 'Une marche brutale : la vague plonge. C\'est Teahupoʻo en coupe.',
          fiche: FICHE_B('Une marche brutale : le fond passe de 3,5 m à moins d\'un mètre sur deux mètres. La vague plonge, avec une lèvre épaisse. C\'est Teahupoʻo vu de côté.', 'Une marche laisse très peu de distance pour que la vague s\'adapte : elle devient trop haute pour la profondeur d\'un coup. Dans l\'onglet Lieux, le même profil est coupé dans le fond de Teahupoʻo.', ['Scarfe et al. (2003), The science of surfing waves and surfing breaks, a review'].concat(SRC_LAB)) }),
      bassin('bassin-barre', 'Le bassin, barre de sable', 'Barre',
        [[0, -3], [45, -3], [60, -1.2], [70, -1.2], [80, -3], [92, -1], [100, 1.5]],
        { batteurDefaut: { type: 'houle', H: 0.5, T: 6 }, profondeur: 3, legende: 'La barre fait casser la vague, puis elle se reforme dans le creux.',
          fiche: FICHE_B('Une barre de sable au large : la vague casse dessus, puis se reforme dans le creux derrière, avant de casser encore plus près du bord.', 'C\'est la forme du fond des plages des Landes. Entre la barre et le rivage, la vague peut se reformer parce que l\'eau y est de nouveau assez profonde.', SRC_LAB) }),
      bassin('bassin-digue', 'Le bassin, mur vertical', 'Mur',
        [[0, -2.5], [85, -2.5], [85.1, 4], [100, 4]],
        { batteurDefaut: { type: 'houle', H: 0.3, T: 5 }, profondeur: 2.5, mur: true, legende: 'Le mur renvoie la vague : on voit un clapotis.',
          fiche: FICHE_B('Un mur vertical renvoie la vague vers le large : le mouvement de l\'eau y est un va-et-vient sur place, un clapotis.', 'La houle réfléchie se superpose à la houle incidente et forme une onde stationnaire, avec des ventres (le plus de mouvement) et des nœuds tous les quarts de longueur d\'onde.', SRC_LAB) })
    ];
  }

  // ───────────────────────── registre ─────────────────────────
  const LIEUX = [lagon(), landes(), teahupoo(), pipeline(), mundaka(), belharra(), jaws(), nazare(), mavericks(), mascaret(), baie()].concat(bassins());
  const PAR_ID = {};
  LIEUX.forEach(l => { PAR_ID[l.id] = l; });

  // Les caméras du bassin dépendent de la grille : repères le long du canal (x en m), l'œil à 1 m devant la vitre.
  LIEUX.filter(l => l.espace === 'bassin').forEach(l => {
    const Lx = l.grille.nx * l.grille.dx;
    l.cameras = [
      { id: 'suivi', nom: 'Suit l\'onde', pos: [0, -9, 0.5], cible: [0, 0, 0.5], focale: 35 },
      { id: 'ensemble', nom: 'Tout le canal', pos: [Lx / 2, -60, 0.8], cible: [Lx / 2, 0, 0.5], focale: 28 },
      { id: 'plage', nom: 'Sur la plage', pos: [Lx * 0.85, -8, 0.5], cible: [Lx * 0.85, 0, 0.5], focale: 40 }
    ];
  });

  // Zone à cadrer en vue du ciel (y, m depuis la terre) : là où ça casse, avec un peu de marge ; calée par banc-lieux.mjs.
  // Facultative : la vue du ciel peut s'en servir pour garder le déferlement à l'écran (sinon elle suit les crêtes cassées).
  const CADRE = { lagon: [90, 330], landes: [20, 260], teahupoo: [200, 400], pipeline: [90, 300], mundaka: [20, 360], belharra: [1400, 2300], jaws: [330, 900], nazare: [200, 950], mavericks: [150, 600], mascaret: [1200, 1800], baie: [0, 3000] };
  LIEUX.forEach(l => { if (CADRE[l.id]) l.cadre = { y: CADRE[l.id] }; });

  const ORDRE_PLAGE = ['lagon', 'landes', 'teahupoo', 'pipeline', 'mundaka', 'belharra', 'jaws', 'nazare', 'mavericks', 'mascaret'];

  function liste(espace) { return LIEUX.filter(l => !espace || l.espace === espace); }
  function lieu(id) { return PAR_ID[id] || null; }

  // La recette → un FOND. Prend `FOND` (houle-fond.js) ; sans lui, rend null (les essais sous Node le fournissent).
  function fond(l, F) {
    F = F || root.FOND;
    if (typeof l === 'string') l = PAR_ID[l];
    if (!l) return null;
    if (l.espace === 'bassin') return fond1D(l);
    if (!F || !F.creer || !F.construire) return null;
    const g = l.grille;
    const f = F.construire(F.creer({ nx: g.nx, ny: g.ny, dx: g.dx, origine: g.origine, z0: -10 }), l.fond);
    if (typeof l.niveau === 'number') f.niveau = l.niveau;
    f.nom = l.nom;
    return f;
  }

  // Le bassin : FOND à ny = 1 pris sur la coupe `profil1D` (interpolation linéaire), mur figé si demandé.
  function fond1D(l) {
    if (typeof l === 'string') l = PAR_ID[l];
    const g = l.grille, pts = l.profil1D.points;
    const z = new Float32Array(g.nx), mat = new Uint8Array(g.nx), fige = new Uint8Array(g.nx);
    let k = 0;
    for (let i = 0; i < g.nx; i++) {
      const x = (i + 0.5) * g.dx;
      while (k < pts.length - 2 && x > pts[k + 1][0]) k++;
      const a = pts[k], b = pts[k + 1], t = Math.min(1, Math.max(0, (x - a[0]) / Math.max(1e-9, b[0] - a[0])));
      z[i] = a[1] + (b[1] - a[1]) * t;
      mat[i] = l.profil1D.mat;
      if (l.profil1D.mur && z[i] > 0.5) fige[i] = 1;
    }
    return { nx: g.nx, ny: 1, dx: g.dx, origine: { x: 0, y: 0 }, z, mat, niveau: 0, fige, nom: l.nom };
  }

  function nombre(x, d) { return String(Math.round(x * Math.pow(10, d || 0)) / Math.pow(10, d || 0)).replace('.', ','); }

  // Les faits chiffrés d'une fiche, tirés des données (aucune valeur écrite deux fois).
  function faits(l) {
    if (typeof l === 'string') l = PAR_ID[l];
    const g = l.grille, out = [];
    out.push(['Domaine', nombre(g.nx * g.dx, 0) + ' m × ' + nombre(g.ny * g.dx, 0) + ' m']);
    if (l.houle) out.push(['Houle', 'creux ' + nombre(l.houle.Hs, 1) + ' m, période ' + nombre(l.houle.Tp, 0) + ' s']);
    if (l.houle) out.push(['Longueur d\'onde au large', nombre(9.81 * l.houle.Tp * l.houle.Tp / (2 * Math.PI), 0) + ' m']);
    if (l.maree && l.maree.marnage) out.push(['Marée', nombre(l.maree.marnage, 1) + ' m (de creux à creux)']);
    if (l.clarte != null) out.push(['Clarté de l\'eau', l.clarte >= 0.9 ? 'cristalline' : l.clarte >= 0.5 ? 'claire' : l.clarte >= 0.3 ? 'verte' : 'trouble']);
    if (l.heure) out.push(['Lumière conseillée', l.heure.conseillee.replace(':', ' h ')]);
    return out;
  }

  // Formes prêtes de « Façonner » : chacune rend une PRIM (CONTRAT § 1) posée là où la personne touche.
  // taille en mètres, `angle` en degrés ; hauteur > 0 vers le haut.
  const formes = {
    banc: (x, y, taille, hauteur) => ({ type: 'gauss', x, y, rx: taille, ry: taille, hauteur: hauteur == null ? 6 : hauteur, op: 'ajouter', mat: MAT.sable }),
    recif: (x, y, taille, z) => ({ type: 'recif', z: z == null ? -1.5 : z, bord: Math.max(3, taille * 0.25), mat: MAT.corail, points: [[x - taille, y - taille * 0.5], [x + taille, y - taille * 0.5], [x + taille, y + taille * 0.5], [x - taille, y + taille * 0.5]] }),
    canyon: (x, y, taille, profondeur, angle) => {
      const a = (angle || 0) * D2R, d = taille * 2;
      return { type: 'canyon', x1: x - Math.sin(a) * d, y1: y - Math.cos(a) * d, x2: x + Math.sin(a) * d, y2: y + Math.cos(a) * d, largeur: taille, profondeur: profondeur == null ? 20 : profondeur };
    },
    chenal: (x, y, taille, profondeur, angle) => {
      const a = (angle || 0) * D2R, d = taille * 2;
      return { type: 'chenal', largeur: taille * 0.5, profondeur: profondeur == null ? 4 : profondeur, mat: MAT.sable, points: [[x - Math.sin(a) * d, y - Math.cos(a) * d], [x + Math.sin(a) * d, y + Math.cos(a) * d]] };
    },
    digue: (x, y, taille, sommet, angle) => {
      const a = (angle || 90) * D2R, d = taille;
      return { type: 'digue', x1: x - Math.cos(a) * d, y1: y - Math.sin(a) * d, x2: x + Math.cos(a) * d, y2: y + Math.sin(a) * d, largeur: Math.max(4, taille * 0.08), sommet: sommet == null ? 2 : sommet };
    }
  };

  // Contrôle des données (essais sous Node et page de démonstration) : rend la liste des défauts, vide si tout va bien.
  function verifier() {
    const defauts = [];
    const TYPES = ['plan', 'profil', 'marche', 'gauss', 'crete', 'barre', 'canyon', 'chenal', 'digue', 'recif', 'bruit'];
    LIEUX.forEach(l => {
      const p = l.id + ' : ';
      ['id', 'nom', 'nomCourt', 'pays', 'espace', 'grille', 'fond', 'maree', 'vent', 'cameras', 'fiche', 'heure', 'decor', 'clarte', 'eau'].forEach(k => { if (l[k] == null) defauts.push(p + 'manque ' + k); });
      const g = l.grille; if (!g) return;
      if (g.nx * g.ny > 60000 && l.espace !== 'bassin') defauts.push(p + 'plus de 60 000 cases (' + g.nx * g.ny + ')');
      if (l.espace === 'bassin' && g.nx > 8000) defauts.push(p + 'bassin de plus de 8 000 cases');
      l.fond.forEach((q, i) => {
        if (TYPES.indexOf(q.type) < 0) defauts.push(p + 'primitive ' + i + ' inconnue : ' + q.type);
        const W = g.nx * g.dx, H = g.ny * g.dx;
        const pts = q.points || (q.x1 != null ? [[q.x1, q.y1], [q.x2, q.y2]] : null) || (q.x != null ? [[q.x, q.y]] : null);
        if (pts && q.type !== 'profil') pts.forEach(pt => { if (pt[0] < -50 || pt[0] > W + 50 || pt[1] < -50 || pt[1] > H + 50) defauts.push(p + 'primitive ' + i + ' hors de la grille : ' + pt); });
        if (q.type === 'profil') {
          for (let k = 1; k < q.points.length; k++) if (!(q.points[k][0] > q.points[k - 1][0])) defauts.push(p + 'profil non croissant en y à ' + k);
          if (q.points[0][0] !== 0 || q.points[q.points.length - 1][0] < H - 1e-6) defauts.push(p + 'le profil ne couvre pas [0, ' + H + ']');
        }
      });
      if (l.espace !== 'bassin') {
        const f = l.fiche;
        if (!f.texte || !f.danger || !f.sources || !f.sources.length || !f.avertissement) defauts.push(p + 'fiche incomplète');
        if (f.danger && f.danger.split('\n').length > 1) defauts.push(p + 'danger sur plusieurs lignes');
        if (!l.houle) defauts.push(p + 'houle absente');
        if (l.echelle && !l.reperes) defauts.push(p + 'échelle sans repères');
      }
      l.cameras.forEach(c => { if (c.pos.length !== 3 || c.cible.length !== 3 || !(c.focale > 0)) defauts.push(p + 'caméra ' + c.id + ' mal formée'); });
    });
    ORDRE_PLAGE.forEach(id => { if (!PAR_ID[id]) defauts.push('ordre : ' + id + ' absent'); });
    return defauts;
  }

  const API = {
    MAT, liste, lieu, fond, fond1D, faits, formes, verifier,
    ordre: ORDRE_PLAGE.concat(['baie']), ouverture: 'lagon',
    bassins: LIEUX.filter(l => l.espace === 'bassin').map(l => l.id),
    lieux: LIEUX
  };
  root.EAU_LIEUX = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
