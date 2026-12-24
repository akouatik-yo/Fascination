/* Fourmilière — les scènes, en données (coquille). Neuf lieux : six biotopes (le jardin, la prairie, la canopée, le bivouac, le pont, la
   frontière) et trois grands terrains (l'Europe, les tropiques, les rencontres). Le moteur lit FOU.SCENES[id] pour ce qui concerne la
   coquille (nom, fond, vue, ambiance, outils, expériences, réglages) et retombe sur FOU.SCENES_MOTEUR (fo-terrain.js) pour tout ce qui
   décrit le terrain lui-même (nids, ressources, décor, sols). Rien de ce qui est dit ici ne décrit donc le monde : seulement comment le
   montrer, quoi proposer et dans quel ordre le parcourir.
   Champs lus par l'interface : groupe ('biotope' | 'terrain'), imaginaire, accroche, vignette {decors|sols: clé}, vues[], voyage {vue,
   ambiance, maintien (s), titre}, outils[], experiences[], reglages[] (descripteurs de curseurs), especes[] (ids de fiches). */
(function (FOU) {
  'use strict';
  const CURS = {
    taille: { cle: 'taille', nom: 'Taille du terrain', min: 1, max: 6, pas: 0.5, def: 2, bouts: ['petit', 'immense'], recree: true },
    population: { cle: 'population', nom: 'Fourmis', min: 0.25, max: 2, pas: 0.05, def: 1, bouts: ['quelques-unes', 'une foule'] },
    jour: { cle: 'duree-jour', nom: 'Durée d’un jour', min: 4, max: 30, pas: 1, def: 12, bouts: ['4 min', '30 min'], unite: ' min' },
  };
  const TOUS_OUTILS = ['regarder', 'sucre', 'miel', 'graines', 'proie', 'feuille', 'brindille', 'caillou', 'bouchon', 'gomme', 'doigt', 'pluie'];

  const DEFS = {
    jardin: {
      nom: 'Le jardin', latin: 'Lasius niger', groupe: 'biotope', fond: 'rosier', fiche: 'lasius-niger', vue: 'duo', ambiance: 'jour',
      accroche: 'Une fourmi noire, une goutte de sucre, et la suite de bouche en bouche.',
      vignette: { decors: 'rosier' }, vues: ['terrain', 'dessus', 'coupe', 'duo'], especes: ['lasius-niger'],
      outils: ['regarder', 'traceur', 'sucre', 'graines', 'proie', 'brindille', 'caillou', 'bouchon', 'gomme', 'doigt', 'pluie'],
      experiences: ['goutte', 'entree', 'brindille', 'proie', 'averse', 'ma-fourmi'], reglages: [CURS.population, CURS.jour],
      voyage: { vue: 'duo', ambiance: 'jour', maintien: 130 },
    },
    prairie: {
      nom: 'La prairie', latin: 'Lasius flavus', groupe: 'biotope', fond: 'prairie', fiche: 'lasius-flavus', vue: 'duo', ambiance: 'jour',
      accroche: 'Un dôme d’herbe, des pucerons sous terre, et des fourmis qui ne voient presque jamais le jour.',
      vignette: { decors: 'prairie' }, vues: ['terrain', 'dessus', 'coupe', 'duo'], especes: ['lasius-flavus'],
      outils: ['regarder', 'sucre', 'proie', 'caillou', 'gomme', 'doigt', 'pluie'],
      experiences: ['motte', 'averse', 'ma-fourmi'], reglages: [CURS.population, CURS.jour],
      voyage: { vue: 'duo', ambiance: 'jour', maintien: 110 },
    },
    canopee: {
      nom: 'La canopée', latin: 'Atta cephalotes', groupe: 'biotope', fond: 'canopee', fiche: 'atta-cephalotes', vue: 'duo', ambiance: 'jour',
      accroche: 'Des feuilles découpées en voiles, et sous terre, un jardin de champignons qui nourrit des millions de bouches.',
      vignette: { decors: 'canopee' }, vues: ['terrain', 'dessus', 'coupe', 'duo'], especes: ['atta-cephalotes'],
      outils: ['regarder', 'feuille', 'brindille', 'caillou', 'gomme', 'doigt', 'pluie'],
      experiences: ['feuille', 'embouteillage', 'jardin-fongique', 'ma-fourmi'], reglages: [CURS.population, CURS.jour],
      voyage: { vue: 'duo', ambiance: 'jour', maintien: 130 },
    },
    bivouac: {
      nom: 'Le bivouac', latin: 'Eciton burchellii', groupe: 'biotope', fond: 'bivouac', fiche: 'eciton-burchellii', vue: 'terrain', ambiance: 'jour',
      accroche: 'Un front de chasse en éventail, des colonnes à contre-courant, et un nid fait de corps vivants.',
      vignette: { decors: 'bivouac' }, vues: ['terrain', 'dessus'], especes: ['eciton-burchellii'],
      outils: ['regarder', 'proie', 'brindille', 'caillou', 'gomme', 'doigt', 'pluie'],
      experiences: ['raid', 'migration', 'ma-fourmi'], reglages: [CURS.population, CURS.jour],
      voyage: { vue: 'terrain', ambiance: 'jour', maintien: 140 },
    },
    pont: {
      nom: 'Le double pont', latin: 'Linepithema humile', groupe: 'biotope', fond: 'pont', fiche: 'double-pont', vue: 'dessus', ambiance: 'jour',
      accroche: 'Deux chemins, un court et un long : personne ne mesure rien, et pourtant la colonie choisit.',
      vignette: { decors: 'pont' }, vues: ['dessus', 'terrain'], especes: ['linepithema-humile'],
      outils: ['regarder', 'sucre', 'gomme', 'doigt'],
      experiences: ['pont-1989', 'pont-egal', 'pont-retard'], reglages: [CURS.population],
      voyage: { vue: 'dessus', ambiance: 'jour', maintien: 130 },
    },
    frontiere: {
      nom: 'La frontière', latin: 'Lasius niger · deux colonies', groupe: 'biotope', fond: 'prairie', fiche: 'rencontres', vue: 'terrain', ambiance: 'jour',
      accroche: 'Deux nids voisins se partagent un chemin de gravier. Là où leurs pistes se croisent, on s’examine, puis on se bat.',
      vignette: { sols: 'gravier' }, vues: ['terrain', 'dessus'], especes: ['lasius-niger'],
      outils: ['regarder', 'sucre', 'proie', 'caillou', 'gomme', 'doigt'],
      experiences: ['frontiere', 'ma-fourmi'], reglages: [CURS.population, CURS.jour],
      voyage: { vue: 'terrain', ambiance: 'jour', maintien: 110 },
    },
    europe: {
      nom: 'Le grand terrain d’Europe', latin: 'Lasius, Myrmica, Formica', groupe: 'terrain', fond: 'prairie', fiche: 'lasius-niger', vue: 'terrain', ambiance: 'jour',
      accroche: 'Une pelouse entière à l’échelle de la fourmi : des nids voisins, des pistes qui se tressent, des miettes qui repoussent.',
      vignette: { sols: 'prairie' }, vues: ['terrain', 'dessus', 'coupe', 'duo'], especes: ['lasius-niger', 'lasius-flavus', 'myrmica-rubra', 'formica-rufa'],
      outils: TOUS_OUTILS, experiences: ['sucre-loin', 'odeur', 'rencontre', 'averse', 'ma-fourmi'], reglages: [CURS.taille, CURS.population, CURS.jour],
      voyage: { vue: 'terrain', ambiance: 'jour', maintien: 130 },
    },
    tropiques: {
      nom: 'Le grand terrain tropical', latin: 'Atta, Eciton, Camponotus', groupe: 'terrain', fond: 'canopee', fiche: 'atta-cephalotes', vue: 'terrain', ambiance: 'jour',
      accroche: 'Une litière de forêt humide : des routes de coupeuses de feuilles, un raid qui passe, et tout le monde s’écarte.',
      vignette: { sols: 'tropical' }, vues: ['terrain', 'dessus', 'coupe', 'duo'], especes: ['atta-cephalotes', 'eciton-burchellii'],
      outils: TOUS_OUTILS, experiences: ['sucre-loin', 'raid', 'feuille', 'ma-fourmi'], reglages: [CURS.taille, CURS.population, CURS.jour],
      voyage: { vue: 'terrain', ambiance: 'jour', maintien: 120 },
    },
    rencontres: {
      nom: 'Le terrain des rencontres', latin: 'Toutes les espèces', groupe: 'terrain', imaginaire: true, fond: 'rosier', fiche: 'rencontres', vue: 'terrain', ambiance: 'jour',
      accroche: 'Un terrain imaginaire où se croisent des fourmis qui ne se rencontrent jamais : qui fuit, qui s’alarme, qui chasse ?',
      vignette: { sols: 'jardin' }, vues: ['terrain', 'dessus'], especes: ['lasius-niger', 'myrmica-rubra', 'formica-rufa', 'atta-cephalotes', 'eciton-burchellii'],
      outils: TOUS_OUTILS, experiences: ['rencontre', 'raid', 'sucre-loin', 'ma-fourmi'], reglages: [CURS.taille, CURS.population, CURS.jour],
      voyage: { vue: 'terrain', ambiance: 'neon', maintien: 140 },
    },
  };

  // Ordre du voyage : un parcours de 20 à 30 minutes qui alterne terrains et biotopes, jour doré, nuit des phéromones et néon.
  const PARCOURS = [
    { scene: 'europe', vue: 'terrain', ambiance: 'jour', maintien: 120 },
    { scene: 'jardin', vue: 'duo', ambiance: 'jour', maintien: 130 },
    { scene: 'jardin', vue: 'coupe', ambiance: 'jour', maintien: 75, titre: 'Le nid, en coupe' },
    { scene: 'prairie', vue: 'duo', ambiance: 'jour', maintien: 110 },
    { scene: 'frontiere', vue: 'terrain', ambiance: 'jour', maintien: 105 },
    { scene: 'pont', vue: 'dessus', ambiance: 'jour', maintien: 130 },
    { scene: 'europe', vue: 'terrain', ambiance: 'nuit', maintien: 110, titre: 'La nuit des phéromones' },
    { scene: 'canopee', vue: 'duo', ambiance: 'jour', maintien: 130 },
    { scene: 'canopee', vue: 'coupe', ambiance: 'jour', maintien: 75, titre: 'Le jardin de champignons' },
    { scene: 'bivouac', vue: 'terrain', ambiance: 'jour', maintien: 130 },
    { scene: 'tropiques', vue: 'terrain', ambiance: 'jour', maintien: 100 },
    { scene: 'rencontres', vue: 'terrain', ambiance: 'neon', maintien: 130, titre: 'Les rencontres, en néon' },
    { scene: 'jardin', vue: 'duo', ambiance: 'nuit', maintien: 100, titre: 'La nuit au jardin' },
  ];

  FOU.SCENES = FOU.SCENES || {};
  for (const id of Object.keys(DEFS)) FOU.SCENES[id] = Object.assign({}, FOU.SCENES[id] || {}, DEFS[id]);
  FOU.PARCOURS = PARCOURS;
  FOU.ORDRE_SCENES = ['europe', 'jardin', 'prairie', 'frontiere', 'pont', 'tropiques', 'canopee', 'bivouac', 'rencontres'];
})(window.FOU = window.FOU || {});
