/* Fourmilière (Voyages) — espèces : données du moteur (tailles, vitesses, couleurs, morphologie pour la cuisson des
   sprites, rôles, comportements), table des rencontres entre espèces, visiteurs (proies, voisins, prédateurs).
   Les textes pédagogiques sont dans fo-fiches.js (coquille). Ordres de grandeur : AntWiki, Hölldobler et Wilson
   (The Ants, 1990), Seifert (The Ants of Central and North Europe, 2018).
   Dépend de : fo-outils.js. */
(function fabrique(FOU) {
  'use strict';

  // forme : famille de silhouette pour fo-sprites.js
  //   'formicine' (une écaille au pétiole : Lasius, Formica), 'myrmicine' (pétiole + post-pétiole, épines : Myrmica,
  //   Atta), 'doryline' (Eciton : deux nœuds, longues pattes, yeux minuscules), 'dolichoderine' (Linepithema :
  //   pétiole plat, gastre souple).
  // proportions en fraction de la fourmi de référence (corps de ~18 unités) ; tete, gastre, mesosome, pattes,
  // antennes : facteurs d'échelle ; epines : 0 aucune, 1 propodéales, 3 trois paires (Atta) ; poils : densité des soies.
  const ESPECES = {
    'lasius-niger': {
      nom: 'Fourmi noire des jardins', latin: 'Lasius niger', continent: 'europe',
      L_mm: 4, vitesse: 13, couleurs: { tete: '#191512', thorax: '#1d1814', gastre: '#141110', pattes: '#2b221c', lustre: 0.95, reflet: '#cfd6e0' },
      regime: ['miellat', 'sucre', 'insectes morts', 'graines'],
      roles: { fourrageuse: 0.42, eclaireuse: 0.06, nourrice: 0.26, creuseuse: 0.12, eboueuse: 0.06, soldate: 0, gardienne: 0.08 },
      pheromones: ['piste', 'nid', 'alarme'],
      sprites: { forme: 'formicine', tete: 1, gastre: 1, mesosome: 1, pattes: 1, antennes: 1, epines: 0, poils: 0.25, yeux: 1, mandibules: 1 },
      castes: { ouvriere: 1, reine: 2.25, male: 1.05 },
      comportement: { piste: 1, pucerons: 1, recrutement: 1, souterrain: 0, dome: 0, nocturne: 0.4, agressivite: 0.5, solitaire: 0 },
      couvain: 70, ouvrieres: 360
    },
    'lasius-flavus': {
      nom: 'Fourmi jaune des prés', latin: 'Lasius flavus', continent: 'europe',
      L_mm: 3.2, vitesse: 6.5, couleurs: { tete: '#b8863e', thorax: '#c79647', gastre: '#b07b35', pattes: '#d2a660', lustre: 0.35, reflet: '#fff0c8' },
      regime: ['miellat des pucerons des racines', 'petits insectes'],
      roles: { fourrageuse: 0.2, eclaireuse: 0.03, nourrice: 0.35, creuseuse: 0.3, eboueuse: 0.06, soldate: 0, gardienne: 0.06 },
      pheromones: ['piste', 'nid', 'alarme'],
      sprites: { forme: 'formicine', tete: 0.95, gastre: 1.02, mesosome: 0.95, pattes: 0.88, antennes: 0.92, epines: 0, poils: 0.7, yeux: 0.45, mandibules: 0.9 },
      castes: { ouvriere: 1, reine: 2.6, male: 1.1 },
      comportement: { piste: 0.6, pucerons: 1, recrutement: 0.6, souterrain: 0.85, dome: 1, nocturne: 0.5, agressivite: 0.2, solitaire: 0 },
      couvain: 60, ouvrieres: 300
    },
    'myrmica-rubra': {
      nom: 'Fourmi rousse piqueuse', latin: 'Myrmica rubra', continent: 'europe',
      L_mm: 4.6, vitesse: 10, couleurs: { tete: '#7e3a1d', thorax: '#8d4322', gastre: '#6b2f17', pattes: '#a5552c', lustre: 0.7, reflet: '#ffd9b0' },
      regime: ['petits insectes', 'miellat', 'cadavres'],
      roles: { fourrageuse: 0.4, eclaireuse: 0.06, nourrice: 0.26, creuseuse: 0.1, eboueuse: 0.06, soldate: 0, gardienne: 0.12 },
      pheromones: ['piste', 'nid', 'alarme'],
      sprites: { forme: 'myrmicine', tete: 1, gastre: 0.88, mesosome: 1.05, pattes: 1.08, antennes: 1.05, epines: 1, poils: 0.5, yeux: 0.9, mandibules: 1 },
      castes: { ouvriere: 1, reine: 1.35, male: 1.05 },
      comportement: { piste: 0.7, pucerons: 0.6, recrutement: 0.8, souterrain: 0.1, dome: 0, nocturne: 0.3, agressivite: 0.8, solitaire: 0.2 },
      couvain: 50, ouvrieres: 260
    },
    'formica-rufa': {
      nom: 'Fourmi rousse des bois', latin: 'Formica rufa', continent: 'europe',
      L_mm: 7, vitesse: 26, couleurs: { tete: '#7a3820', thorax: '#a24b25', gastre: '#1d1613', pattes: '#4a2a1c', lustre: 0.5, reflet: '#ffe2c4' },
      regime: ['insectes', 'miellat', 'résine'],
      roles: { fourrageuse: 0.48, eclaireuse: 0.08, nourrice: 0.2, creuseuse: 0.1, eboueuse: 0.04, soldate: 0, gardienne: 0.1 },
      pheromones: ['piste', 'nid', 'alarme'],
      sprites: { forme: 'formicine', tete: 1.08, gastre: 0.96, mesosome: 1.05, pattes: 1.15, antennes: 1.1, epines: 0, poils: 0.35, yeux: 1.1, mandibules: 1.1 },
      castes: { ouvriere: 1, reine: 1.45, male: 1.1 },
      comportement: { piste: 0.8, pucerons: 0.8, recrutement: 0.7, souterrain: 0, dome: 1, nocturne: 0.1, agressivite: 0.9, solitaire: 0.35 },
      couvain: 60, ouvrieres: 320
    },
    'atta-cephalotes': {
      nom: 'Fourmi coupeuse de feuilles', latin: 'Atta cephalotes', continent: 'tropiques',
      L_mm: 7, vitesse: 14, couleurs: { tete: '#7c3a1c', thorax: '#86411f', gastre: '#6d3519', pattes: '#93502a', lustre: 0.3, reflet: '#ffcfa0' },
      regime: ['champignon cultivé sur des feuilles coupées'],
      roles: { fourrageuse: 0.5, eclaireuse: 0.04, nourrice: 0.14, creuseuse: 0.06, eboueuse: 0.06, soldate: 0.04, minime: 0.16 },
      pheromones: ['piste', 'nid', 'alarme'],
      sprites: { forme: 'myrmicine', tete: 1.25, gastre: 0.72, mesosome: 1.1, pattes: 1.25, antennes: 1.15, epines: 3, poils: 0.4, yeux: 0.7, mandibules: 1.15 },
      castes: { minime: 0.4, ouvriere: 1, major: 1.55, soldat: 2.1, reine: 3.0 },
      comportement: { piste: 1.3, pucerons: 0, recrutement: 1.2, souterrain: 0, dome: 0, feuilles: 1, nocturne: 0.6, agressivite: 0.4, solitaire: 0 },
      couvain: 50, ouvrieres: 380
    },
    'eciton-burchellii': {
      nom: 'Fourmi légionnaire', latin: 'Eciton burchellii', continent: 'tropiques',
      L_mm: 6, vitesse: 30, couleurs: { tete: '#8a4a22', thorax: '#7d4320', gastre: '#4e2814', pattes: '#a0602e', lustre: 0.55, reflet: '#ffd8a8' },
      regime: ['insectes', 'araignées', 'larves d’autres fourmis'],
      roles: { fourrageuse: 0.82, soldate: 0.06, nourrice: 0.12 },
      pheromones: ['piste', 'alarme'],
      sprites: { forme: 'doryline', tete: 0.95, gastre: 0.8, mesosome: 1.1, pattes: 1.45, antennes: 1, epines: 0, poils: 0.3, yeux: 0.15, mandibules: 1.2 },
      castes: { ouvriere: 1, soldat: 1.7 },
      comportement: { piste: 1.2, pucerons: 0, recrutement: 1.5, souterrain: 0, dome: 0, raid: 1, nocturne: 0, agressivite: 1, solitaire: 0 },
      couvain: 0, ouvrieres: 520
    },
    'linepithema-humile': {
      nom: 'Fourmi d’Argentine', latin: 'Linepithema humile', continent: 'monde',
      L_mm: 2.6, vitesse: 14, couleurs: { tete: '#5e4129', thorax: '#6a4a2f', gastre: '#4b3522', pattes: '#8a6a48', lustre: 0.6, reflet: '#ffeacc' },
      regime: ['miellat', 'sucre', 'insectes'],
      roles: { fourrageuse: 0.55, eclaireuse: 0.08, nourrice: 0.25, creuseuse: 0.05, eboueuse: 0.04, gardienne: 0.03 },
      pheromones: ['piste', 'nid', 'alarme'],
      sprites: { forme: 'dolichoderine', tete: 0.95, gastre: 0.95, mesosome: 0.9, pattes: 1.05, antennes: 1.05, epines: 0, poils: 0.15, yeux: 0.9, mandibules: 0.9 },
      castes: { ouvriere: 1, reine: 1.6 },
      comportement: { piste: 1.4, pucerons: 1, recrutement: 1.2, souterrain: 0, dome: 0, nocturne: 0.3, agressivite: 0.85, solitaire: 0, allerMarque: 1 },
      couvain: 50, ouvrieres: 320
    }
  };
  for (const id in ESPECES) ESPECES[id].id = id;

  // Ce que fait une fourrageuse de A quand elle croise une fourmi de B.
  // ignore : rien ; evite : contourne ; fuit : fait demi-tour en hâte ; alarme : alerte et rameute ;
  // duel : s'arrête, antennes, parfois mord (les deux s'immobilisent) ; chasse : poursuit et capture ; vole : arrache la charge.
  const R = {};
  const ids = Object.keys(ESPECES);
  for (const a of ids) { R[a] = {}; for (const b of ids) R[a][b] = 'ignore'; }
  function pose(a, b, v) { R[a][b] = v; }
  pose('lasius-niger', 'lasius-niger', 'duel');             // une autre colonie : frontière
  pose('lasius-niger', 'lasius-flavus', 'chasse');
  pose('lasius-flavus', 'lasius-niger', 'fuit');
  pose('lasius-niger', 'myrmica-rubra', 'evite');
  pose('myrmica-rubra', 'lasius-niger', 'duel');
  pose('lasius-niger', 'formica-rufa', 'fuit');
  pose('formica-rufa', 'lasius-niger', 'chasse');
  pose('formica-rufa', 'lasius-flavus', 'chasse');
  pose('lasius-flavus', 'formica-rufa', 'fuit');
  pose('myrmica-rubra', 'formica-rufa', 'alarme');
  pose('formica-rufa', 'myrmica-rubra', 'duel');
  pose('myrmica-rubra', 'lasius-flavus', 'duel');
  pose('lasius-flavus', 'myrmica-rubra', 'fuit');
  pose('myrmica-rubra', 'myrmica-rubra', 'duel');
  pose('formica-rufa', 'formica-rufa', 'duel');
  pose('linepithema-humile', 'lasius-niger', 'duel'); pose('lasius-niger', 'linepithema-humile', 'alarme');
  pose('linepithema-humile', 'myrmica-rubra', 'duel'); pose('myrmica-rubra', 'linepithema-humile', 'duel');
  pose('linepithema-humile', 'lasius-flavus', 'chasse'); pose('lasius-flavus', 'linepithema-humile', 'fuit');
  pose('linepithema-humile', 'formica-rufa', 'evite'); pose('formica-rufa', 'linepithema-humile', 'chasse');
  pose('atta-cephalotes', 'atta-cephalotes', 'duel');
  for (const a of ids) {
    if (a === 'eciton-burchellii') continue;
    pose(a, 'eciton-burchellii', 'fuit');                   // tout ce qui vit s'écarte devant le raid
    pose('eciton-burchellii', a, a === 'atta-cephalotes' ? 'evite' : 'chasse');
  }
  pose('atta-cephalotes', 'eciton-burchellii', 'alarme');
  for (const a of ids) if (a !== 'atta-cephalotes' && a !== 'eciton-burchellii') pose('atta-cephalotes', a, 'evite');
  pose('formica-rufa', 'atta-cephalotes', 'evite'); pose('lasius-niger', 'atta-cephalotes', 'evite');

  // Visiteurs : planche et indices d'objets (IMAGES_FO.planches), comportement.
  //   deplacement : 'marche' | 'saute' | 'rampe' | 'immobile' ; proie : les fourrageuses peuvent la ramener ;
  //   danger : fait fuir les fourmis proches.
  const VISITEURS = {
    'puceron':       { nom: 'Puceron', latin: 'Aphidoidea', L_mm: 2.2, vitesse: 0.4, planche: 'petits', objets: [0, 1, 2, 4], deplacement: 'immobile', proie: false, miellat: true, couleur: '#7fa64a' },
    'collembole':    { nom: 'Collembole', latin: 'Collembola', L_mm: 1.8, vitesse: 6, planche: 'petits', objets: [7, 8], deplacement: 'saute', proie: true, couleur: '#8a8a9c' },
    'cloporte':      { nom: 'Cloporte', latin: 'Oniscidea', L_mm: 11, vitesse: 5, planche: 'grands', objets: [2], deplacement: 'marche', proie: false, couleur: '#5d5a58' },
    'carabe':        { nom: 'Carabe', latin: 'Carabidae', L_mm: 22, vitesse: 40, planche: 'grands', objets: [0, 1], deplacement: 'marche', proie: false, danger: 0.6, couleur: '#1c2420' },
    'coccinelle':    { nom: 'Coccinelle', latin: 'Coccinella septempunctata', L_mm: 7, vitesse: 8, planche: 'petits', objets: [15], deplacement: 'marche', proie: false, couleur: '#c8281e' },
    'perce-oreille': { nom: 'Perce-oreille', latin: 'Forficula auricularia', L_mm: 14, vitesse: 18, planche: 'grands', objets: [3], deplacement: 'marche', proie: false, couleur: '#5a2a1a' },
    'escargot':      { nom: 'Escargot', latin: 'Cornu aspersum', L_mm: 30, vitesse: 1.2, planche: 'grands', objets: [4], deplacement: 'rampe', proie: false, bave: true, couleur: '#8a6a4a' },
    'araignee-loup': { nom: 'Araignée-loup', latin: 'Lycosidae', L_mm: 10, vitesse: 45, planche: 'grands', objets: [8], deplacement: 'marche', proie: false, danger: 1, couleur: '#4a3a2e' },
    'ver-de-terre':  { nom: 'Ver de terre', latin: 'Lumbricus terrestris', L_mm: 70, vitesse: 2.5, planche: 'grands', objets: [16], deplacement: 'rampe', proie: true, apresPluie: true, couleur: '#b86a6a' },
    'chenille':      { nom: 'Chenille', latin: 'Lepidoptera', L_mm: 16, vitesse: 2, planche: 'petits', objets: [19], deplacement: 'rampe', proie: true, couleur: '#7aa040' },
    'termite':       { nom: 'Termite', latin: 'Nasutitermes', L_mm: 4, vitesse: 6, planche: 'petits', objets: [21], deplacement: 'marche', proie: true, couleur: '#d8c8a8' },
    'limace':        { nom: 'Limace', latin: 'Arion', L_mm: 40, vitesse: 1, planche: 'grands', objets: [5], deplacement: 'rampe', proie: false, bave: true, couleur: '#7a4a2a' }
  };
  for (const id in VISITEURS) VISITEURS[id].id = id;

  // Noms des rôles et des états, pour l'étiquette de suivi.
  const ROLES = {
    fourrageuse: 'fourrageuse', eclaireuse: 'éclaireuse', nourrice: 'nourrice', creuseuse: 'terrassière',
    eboueuse: 'éboueuse', soldate: 'soldate', gardienne: 'gardienne', minime: 'minime', reine: 'reine', male: 'mâle ailé',
    major: 'grande ouvrière'
  };
  const ETATS = {
    cherche: 'cherche de la nourriture', suit: 'suit une piste', boit: 'boit le sucre', rentre: 'rentre au nid',
    porte: 'rapporte une charge', coupe: 'découpe une feuille', fuit: 's’enfuit', duel: 'affronte une étrangère',
    chasse: 'poursuit une proie', traite: 'trait des pucerons', nid: 'dans le nid', creuse: 'creuse une galerie',
    deblai: 'sort des déblais', soigne: 'soigne le couvain', partage: 'partage sa récolte', repos: 'se repose',
    garde: 'garde l’entrée', vole: 's’envole', raid: 'part en raid', bivouac: 'dans le bivouac', perchee: 'perchée sur une feuille',
    pond: 'pond', mange: 'reçoit à manger', sort: 'sort du nid', entre: 'entre dans le nid', circule: 'circule dans les galeries'
  };

  FOU.ESPECES = ESPECES;
  FOU.RENCONTRES = R;
  FOU.VISITEURS = VISITEURS;
  FOU.ROLES = ROLES;
  FOU.ETATS = ETATS;
  (FOU.fabriques || (FOU.fabriques = {})).especes = fabrique;
})(window.FOU = window.FOU || {});
