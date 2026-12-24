/* Fracas · les objets propres aux quinze niveaux (même forme que FC.types de fc-matieres.js). Sans DOM. */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {}, T = FC.types;
  function B(x, y, z, l, h, p) { return { f: 'boite', x: x, y: y, z: z, t: [l, h, p] }; }
  function type(id, nom, matiere, forme, taille, plus) { var t = { nom: nom, matiere: matiere, forme: forme, taille: taille }; for (var k in plus || {}) t[k] = plus[k]; T[id] = t; }
  FC.niveaux = FC.niveaux || [];
  /* 3 · L'aquarium de tante Odette */
  /* une planche cirée (au fond) et sa gouttière (devant) ; la gouttière est percée près du bout droit : l'eau tombe là */
  type('etagere-ciree', 'étagère cirée à gouttière', 'bois', 'compose', [7, .3, 2.2], { frottement: .15, solidite: 400, masse: 5, etanche: true, feutre: true, rappel: 245, gouttiere: { x0: .31, x1: .436 },
    parts: [B(0, -.3, -.25, 1, .4, .5), B(-.095, -.3, .25, .81, .4, .5), B(-.025, .05, .485, .95, .9, .03), B(.443, .05, .25, .014, .9, .5), B(0, 0, -.49, 1, .6, .02), B(-.095, .05, 0, .81, .55, .02)] });
  type('carton-vaisselle', 'carton « FRAGILE »', 'carton', 'boite', [1.1, 1.3, 1.1], { masse: 4, dedans: { type: 'pile-assiettes', vie: 1, solidite: 9 } });
  type('aquarium-odette', 'aquarium', 'verre', 'bac', [2.4, 1.15, .95], { paroi: .06, solidite: 6.8, frottement: .2, contenu: { eau: .8 }, litres: 170, masse: 5, masseContenu: 40 });
  type('coffre-ressort', 'grand coffre à ressort', 'or', 'boite', [1.5, 1.3, 1], { role: 'coffre', masse: 24, solidite: 200, ressort: 9, fixe: true });
  type('estrade', 'estrade', 'bois', 'boite', [1.9, .42, 1.2], { fixe: true, solidite: Infinity });
  type('pare-feu', 'pare-feu', 'metal', 'compose', [2.1, 1.5, 2.3], { fixe: true, solidite: Infinity, laissePasser: false, parts: [B(.48, 0, 0, .04, 1, 1), B(0, 0, -.48, 1, 1, .04), B(0, -.3, .48, 1, .4, .04)] });
  type('pied-fer', 'pied de fer', 'metal', 'boite', [.2, 3.2, .8], { fixe: true, solidite: Infinity });
  type('brasero-haut', 'brasero', 'metal', 'cylindre', [.95, .9, .95], { role: 'foyer', feu: 1, combustible: Infinity, solidite: 300, masse: 26, ardeur: 8 });
  /* 2 · Un accident */
  type('cheminee', 'cheminée de marbre', 'pierre', 'boite', [4, 2.2, 1.5], { fixe: true, solidite: Infinity });
  type('vase-affreux', 'vase affreux', 'ceramique', 'cylindre', [.6, 1.1, .6], { solidite: 10, masse: 2.2 });
  type('carton-chapeau', 'carton à chapeau', 'carton', 'boite', [1, .34, 1], { masse: .8, solidite: 60 });
  type('coucou', 'pendule à coucou', 'bois', 'boite', [.9, 1.5, .8], { role: 'levier', fixe: true, solidite: Infinity });
  type('oiseau-coucou', 'coucou', 'tissu', 'boite', [.55, .34, .34], { role: 'ascenseur', fixe: true, ouvre: [2.4, 0, 0], duree: 1.2, verrou: false, solidite: Infinity });
  type('etagere-rail', 'étagère penchée', 'bois', 'compose', [3.4, .2, .8], { fixe: true, solidite: Infinity, parts: [B(0, -.25, 0, 1, .5, 1), B(0, .2, -.32, 1, .6, .1), B(0, .2, .32, 1, .6, .1)] });
  type('globe', 'globe terrestre', 'pierre', 'boule', [.66, .66, .66], { masse: 5, solidite: Infinity, frottement: .5, rebond: .1 });
  type('serre-livres', 'serre-livres éléphant', 'bois', 'boite', [.55, .8, .95], { masse: 2, solidite: Infinity, frottement: .95 });
  type('carafe', 'carafe', 'verre', 'cylindre', [.75, .95, .75], { solidite: 3, masse: .8, contenu: { eau: 1 }, litres: 60, masseContenu: 3 });
  type('console', 'console', 'bois', 'boite', [.9, .12, .9], { fixe: true, solidite: Infinity, consoles: true });
  type('portrait', 'portrait de tante Odette', 'bois', 'boite', [1.7, 2.1, .14], { temoin: true, masse: 5, solidite: Infinity, oeil: [0, .15, .5] });
  /* 4 · Le canard surgelé */
  type('plaque-fonte', 'plaque de fonte', 'metal', 'boite', [2, .16, 1.15], { masse: 30, solidite: Infinity, etanche: true });
  type('pilier-brique', 'pilier de briques', 'pierre', 'boite', [.3, 1.2, 1.1], { fixe: true, solidite: Infinity });
  type('baignoire', 'baignoire', 'ceramique', 'bac', [3.2, 1, 2], { fixe: true, solidite: Infinity, paroi: .1, contenu: { eau: .75 }, litres: 160, masseContenu: 60, chaude: 45 });
  type('bucher', 'bûches et journaux', 'bois', 'cylindre', [1.5, .5, 1.5], { role: 'foyer', fixe: true, feu: 0, ardeur: 2, combustible: Infinity, solidite: Infinity });
  type('mur-carrele', 'mur carrelé', 'ceramique', 'boite', [4.4, 3, .25], { fixe: true, solidite: Infinity });
  type('canard-glace', 'canard pris dans la glace', 'glace', 'boite', [.95, .95, .95], { masse: 14, solidite: 34, prison: { type: 'canard', id: 'canard', libre: .5 } });
  /* 6 · La balance ment */
  type('fleau', 'fléau', 'bois', 'compose', [5, 1.5, .4], { masse: 5, mesure: 'angle', calmant: 1, solidite: Infinity, parts: [B(0, .42, 0, .1, .16, 1), B(0, 0, 0, .05, .9, .6), B(0, -.44, 0, 1, .12, .7)] });
  type('pied-balance', 'pied de la balance', 'pierre', 'boite', [.5, 4, .5], { fixe: true, solidite: Infinity });
  type('passoire', 'plateau-passoire', 'metal', 'bac', [2, .5, 2], { rond: true, paroi: .06, masse: 4, calmant: 3, solidite: Infinity, perce: 60, litres: 60, masseContenu: .1 });
  /* plateau de gauche : une grille basse, l'oie d'or vissée au fond (24 kg en tout) ; plateau de droite : passoire creuse, un poids de 12 kg accroché dessous (16 kg en tout) */
  type('plateau-oie', 'plateau à l’oie d’or', 'or', 'compose', [2.5, 1.1, 2.5], { masse: 24, calmant: 3, perce: 60, solidite: Infinity, montre: 20, parts: [B(0, -.45, 0, 1, .1, 1), B(.17, 0, 0, .24, .8, .24), B(-.48, -.38, 0, .04, .12, 1), B(.48, -.38, 0, .04, .12, 1), B(0, -.42, -.48, 1, .04, .04), B(0, -.38, .48, 1, .12, .04)] });
  type('plateau-poids', 'plateau au poids de 12 kg', 'metal', 'bac', [2.5, .5, 2.5], { rond: true, paroi: .06, masse: 16, calmant: 3, solidite: Infinity, perce: 60, litres: 60, masseContenu: .1, montre: 12 });
  type('eponge-seche', 'éponge sèche', 'eponge', 'boite', [1.1, .26, 1.1], { masse: .5, boitKg: 12, montre: 1 });
  type('glacon-16', 'glaçon de 16 kg', 'glace', 'boite', [.5, .5, .5], { masse: 16, solidite: 200, montre: 1 });
  /* 10 · Le piano de Damoclès : pile → contact | auge pleine d'eau | contact → électroaimant sur son chariot → piano */
  type('auge', 'auge percée', 'ceramique', 'bac', [1.95, .7, 1.1], { fixe: true, solidite: Infinity, paroi: .08, contenu: { eau: .85 }, litres: 90, masseContenu: 20, conduitPlein: true, vide: 72 });
  type('contact', 'contact de cuivre', 'or', 'boite', [.8, .06, .94], { fixe: true, solidite: Infinity });
  type('tableau-electrique', 'tableau électrique', 'bois', 'boite', [2.5, 2.4, .16], { fixe: true, solidite: Infinity });
  type('chariot-aimant', 'électroaimant sur son rail', 'metal', 'cylindre', [1.3, .45, 1.3], { role: 'aimant', force: 0, branche: true, masse: 10, aimante: 0, solidite: Infinity });
  type('rail-grue', 'rail de grue', 'metal', 'boite', [.3, .25, 5.2], { fixe: true, solidite: Infinity });
  type('piano-queue', 'piano à queue', 'bois', 'boite', [1.9, 1, 1.4], { masse: 34, solidite: 400, role: 'piano', calmant: 3.4 });
  type('matelas-livre', 'matelas à livrer', 'tissu', 'boite', [3, .55, 1.9], { masse: 8, solidite: Infinity });
  type('coupe-cristal', 'coupe de cristal', 'verre', 'cylindre', [.5, .5, .5], { solidite: 2.6, masse: .5 });
  type('plateau-verre', 'plateau de verre', 'verre', 'boite', [1, .05, .5], { solidite: 6, masse: .5 });
  type('petite-table', 'guéridon', 'bois', 'boite', [2.8, .35, .9], { fixe: true, solidite: Infinity });
  /* 12 · Le chevalier de mauvaise foi */
  type('chevalier', 'chevalier', 'metal', 'boite', [1, 2, .7], { fixe: true, solidite: Infinity, role: 'chevalier', aimante: 0 });
  type('bouclier', 'bouclier', 'metal', 'boite', [1.8, 1.7, .12], { masse: 14, solidite: 240 });
  type('tromblon', 'tromblon du nain', 'metal', 'cylindre', [1.1, 1.2, 1.1], { fixe: true, solidite: Infinity, role: 'tromblon', bouche: { r: .8, incl: 35, vitesse: 13 } });
  type('petite-cage', 'petite cage', 'metal', 'compose', [.7, .8, .7], { masse: 3, role: 'cage', ajouree: true, solidite: 60, parts: T.cage.parts });
  /* 1 · Joyeux anniversaire, Anatole */
  type('gateau-anniversaire', 'gâteau d’anniversaire', 'gateau', 'cylindre', [2.2, .6, 2.2], { masse: 5, solidite: 9, bougies: { n: 12, r: .95, h: .42 } });
  type('table-roulante', 'table roulante', 'metal', 'compose', [3, .8, 3], { roule: true, masse: 5, solidite: Infinity, parts: [B(0, .43, 0, 1, .14, 1), B(0, .02, .38, .5, .68, .06), B(-.4, -.05, 0, .05, .8, .7), B(.4, -.05, 0, .05, .8, .7)] });
  type('cloche-verre', 'cloche à gâteau', 'verre', 'bac', [2.9, 1.9, 2.9], { rond: true, paroi: .07, masse: 7, solidite: 40, couvre: true, calmant: 5 });
  type('sac-lest', 'sac de sable', 'tissu', 'cylindre', [1.25, 1.2, 1.25], { masse: 3, contenu: { sable: 1 }, litres: 44, masseContenu: 8, solidite: 12, calmant: 1 });
  type('bourrelet', 'gros coussin', 'tissu', 'boite', [3.4, .9, .5], { masse: 40, solidite: Infinity, frottement: 1.2 });
  /* 5 · La tartine */
  type('grille-pain-geant', 'grille-pain de l’oncle Anatole', 'metal', 'boite', [2.4, 1.7, 1.4], { fixe: true, solidite: Infinity, grille: { min: 1.65, max: 11.5 }, coupelle: 'coupelle', aimante: 0 });
  type('coupelle', 'coupelle percée', 'ceramique', 'bac', [1.5, .55, 1.5], { rond: true, paroi: .06, masse: 1, solidite: Infinity, souleve: 18, tamis: 3.9, litres: 40, masseContenu: 13, contenu: {} });
  type('dosseret', 'dosseret', 'metal', 'boite', [1.7, 1.7, .12], { fixe: true, solidite: Infinity, aimante: 0 });
  type('tartine', 'tartine', 'gateau', 'boite', [.95, .16, .95], { masse: .5, solidite: Infinity });
  type('assiette', 'assiette', 'ceramique', 'bac', [2.3, .3, 2.3], { rond: true, paroi: .06, fixe: true, solidite: Infinity });
  type('sac-farine', 'sac de farine', 'tissu', 'cylindre', [.8, .95, .8], { masse: .7, contenu: { sable: 1 }, litres: 24, masseContenu: 9, solidite: 60 });
  /* 8 · Curling de salon (le creux de la piste et la maison peinte : champ `creux` et `maison` du niveau) */
  type('pierre-curling', 'pierre de curling', 'pierre', 'cylindre', [.95, .5, .95], { masse: 26, solidite: Infinity, frottement: .75 });
  type('rail-piste', 'bord de piste', 'bois', 'boite', [.16, .3, 5.8], { fixe: true, solidite: Infinity, frottement: .05 });
  type('paillasson', 'paillasson', 'tissu', 'boite', [1.5, .05, 1.05], { fixe: true, solidite: Infinity, frottement: .12 });
  type('bonbonne', 'bonbonne d’eau', 'verre', 'cylindre', [.95, 1.3, .95], { solidite: 4, masse: 1.5, contenu: { eau: 1 }, litres: 210, masseContenu: 12 });
  type('jarre-huile', 'jarre d’huile', 'ceramique', 'cylindre', [.9, 1.15, .9], { solidite: 4, masse: 1.5, contenu: { huile: 1 }, litres: 170, masseContenu: 10 });
  /* 7 · Chut ! */
  type('ours', 'ours endormi', 'tissu', 'boite', [2, 1.1, 1.3], { fixe: true, solidite: Infinity, oreille: { seuil: .12 } });
  type('lit', 'lit', 'bois', 'boite', [3.4, .75, 1.7], { fixe: true, solidite: Infinity });
  type('armoire', 'armoire', 'bois', 'boite', [1.7, 4.65, 1.2], { fixe: true, solidite: Infinity });
  type('planche-cire', 'planche en équilibre', 'bois', 'boite', [4.4, .12, .8], { masse: 2, solidite: Infinity, frottement: .1, silence: .92 });
  type('balai', 'balai', 'bois', 'boite', [.16, 4.71, .16], { masse: .5, solidite: Infinity, frottement: .35, silence: .85 });
  type('gros-reveil', 'gros réveil', 'metal', 'cylindre', [.62, .7, .62], { masse: 3, solidite: 60, reveil: true, silence: .3 });
  type('eponge-pendue', 'éponge au bout d’une corde', 'eponge', 'boite', [1.1, .4, .9], { masse: .5, boitKg: 6, calmant: 2.5 });
  type('panier-linge', 'panier à linge', 'tissu', 'bac', [2.3, 1, 1.9], { moelleux: 1, rond: false, paroi: .1, fixe: true, solidite: Infinity, silence: .95 });

  /* 9 · Le 8 h 47 */
  type('viaduc', 'viaduc', 'pierre', 'boite', [6.4, .6, 1.5], { fixe: true, solidite: Infinity, frottement: .3 });
  type('loco', 'locomotive', 'metal', 'boite', [1.7, 1.15, 1], { rails: true, roule: true, masse: 6, solidite: Infinity, aimante: 0, loco: { entonnoir: [-.35, .95, 0], porte: [-.35, -.05, .5], r: .72, force: 36, vitesse: 2.6 } });
  type('wagon', 'wagon au parapluie', 'bois', 'bac', [1.5, .6, 1], { rails: true, roule: true, paroi: .08, masse: 3, solidite: Infinity, etanche: true, voile: { y: 1.1, force: 45 } });
  type('pont-levis', 'pont-levis', 'bois', 'boite', [1.74, .12, 1.3], { masse: 6, calmant: 1.5, solidite: Infinity, frottement: .3 });
  type('vache-bois', 'vache de bois', 'bois', 'boite', [.9, .75, .5], { rails: true, roule: true, masse: 3, solidite: Infinity });
  type('butoir', 'butoir', 'bois', 'boite', [.25, .8, 1.3], { fixe: true, solidite: Infinity });
  type('vieux-ventilateur', 'ventilateur', 'metal', 'boite', [.5, 1.2, 1.1], { role: 'ventilateur', fixe: true, souffle: 15, portee: 6, solidite: Infinity });
  type('pied-ventilo', 'pied', 'bois', 'boite', [.3, 1.3, .3], { fixe: true, solidite: Infinity });
  type('plouf', 'bassine pleine', 'metal', 'bac', [1.6, .36, 1.4], { fixe: true, paroi: .06, solidite: Infinity, contenu: { eau: .8 }, litres: 90, masseContenu: 26 });
  type('bordures', 'bordures du quai', 'pierre', 'compose', [1, .4, 1.5], { fixe: true, ajouree: true, solidite: Infinity, frottement: .9, rebond: 0, parts: [B(0, 0, .46, 1, 1, .08), B(0, 0, -.46, 1, 1, .08)] });

  /* 13 · La sieste du pharaon */
  type('caisse-sable', 'caisse de sable des bâtisseurs', 'pierre', 'compose', [3.4, 2.5, 1.3], { fixe: true, solidite: Infinity, tas: { x0: -1.55, x1: 1.55, fond: .15, haut: 1.9, trous: [] }, parts: [B(0, -.47, 0, 1, .06, 1), B(-.48, 0, 0, .04, 1, 1), B(.48, 0, 0, .04, 1, 1), B(0, -.09, .48, 1, .82, .04), B(0, -.09, -.48, 1, .82, .04)] });
  type('sarcophage', 'sarcophage', 'or', 'boite', [2.4, .9, 1], { fixe: true, ouvre: [0, 0, 0], masse: 60, solidite: 400, aimante: 0 });
  type('pied-pierre', 'pied de pierre', 'pierre', 'boite', [.35, 1.25, 1.1], { fixe: true, solidite: Infinity });
  type('bonde', 'bonde de bois', 'bois', 'cylindre', [.42, .22, .42], { fixe: true, debout: true, solidite: 40, visse: true, ignifuge: true });
  type('bouchon-cire', 'bouchon de cire', 'cire', 'cylindre', [.5, .4, .5], { fixe: true, solidite: Infinity });
  type('lampe-tombeau', 'lampe du veilleur', 'bois', 'cylindre', [.7, .6, .7], { role: 'foyer', fixe: true, feu: 0, ardeur: 1, combustible: Infinity, solidite: Infinity, aimante: 0 });
  type('canope', 'vase canope', 'ceramique', 'cylindre', [.4, .75, .4], { solidite: 5 });
})();
/* réglages de munitions demandés par les niveaux (à reprendre dans fc-munitions.js) */
(function () { var m = globalThis.FC.munitions && globalThis.FC.munitions['braise+souffle']; if (m && m.vent) { m.vent.elan = 50; } })();
