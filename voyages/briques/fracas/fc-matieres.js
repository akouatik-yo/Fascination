/* Fracas · les matières et le catalogue des objets. Sans DOM, tourne dans Node.
   FC.matieres[id] : les propriétés d'une matière, valables partout, sans exception par niveau.
   FC.types[type]  : la silhouette physique d'un objet (taille en mètres, y de la base) et ce qu'il sait faire. */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {};

  /* densite     kg/m³ « de dessin animé » (les objets sont creux)
     solidite    choc encaissé avant d'être abîmé, en N·s pour un objet de taille moyenne ; Infinity = incassable
     brule       { a: °C d'allumage, dure: s, chaleur: 0..1 } ; fond { a: °C, en: ce que ça devient } ; gele: devient cassant au froid
     absorbe     part d'eau bue 0..1 ; mou : perd sa tenue mouillé ; conduit / aimante / contient / colle : booléens ou 0..1
     flotte      rapport de poussée (> 1 : flotte) ; casse : 'eclats' | 'planches' | 'miettes' | 'dechire' | 'cabosse' | 'eclabousse' | null */
  FC.matieres = {
    bois:       { nom: 'bois', densite: 60, frottement: .62, rebond: .12, solidite: 44, brule: { a: 230, dure: 14, chaleur: .8 }, fond: null, gele: 0, absorbe: .25, conduit: 0, aimante: 0, flotte: 1.7, contient: 0, colle: 0, casse: 'planches' },
    carton:     { nom: 'carton', densite: 11, frottement: .6, rebond: .05, solidite: 16, brule: { a: 170, dure: 7, chaleur: .7 }, fond: null, gele: 0, absorbe: 1, mou: 1, conduit: 0, aimante: 0, flotte: 1.6, contient: 0, colle: 0, casse: 'dechire' },
    papier:     { nom: 'papier', densite: 7, frottement: .5, rebond: .02, solidite: 5, brule: { a: 150, dure: 3.5, chaleur: .5 }, fond: null, gele: 0, absorbe: 1, mou: 1, conduit: 0, aimante: 0, flotte: 1.5, contient: 0, colle: 0, casse: 'dechire', leger: 1 },
    tissu:      { nom: 'tissu', densite: 14, frottement: .8, rebond: .02, solidite: 60, brule: { a: 200, dure: 7, chaleur: .6 }, fond: null, gele: 0, absorbe: 1, conduit: 0, aimante: 0, flotte: 1.2, contient: 0, colle: 0, casse: 'dechire', amortit: .8 },
    corde:      { nom: 'corde', densite: 20, frottement: .8, rebond: 0, solidite: 14, brule: { a: 180, dure: 2.6, chaleur: .3 }, fond: null, gele: 0, absorbe: .8, conduit: 0, aimante: 0, flotte: 1.2, contient: 0, colle: 0, casse: 'dechire' },
    verre:      { nom: 'verre', densite: 70, frottement: .3, rebond: .1, solidite: 3.2, brule: null, fond: null, gele: 0, absorbe: 0, conduit: 0, aimante: 0, flotte: .6, contient: 1, colle: 0, casse: 'eclats' },
    ceramique:  { nom: 'céramique', densite: 75, frottement: .45, rebond: .08, solidite: 5, brule: null, fond: null, gele: 0, absorbe: 0, conduit: 0, aimante: 0, flotte: .5, contient: 1, colle: 0, casse: 'eclats' },
    metal:      { nom: 'métal', densite: 150, frottement: .45, rebond: .18, solidite: 260, brule: null, fond: null, gele: 1, absorbe: 0, conduit: 1, aimante: 1, flotte: .25, contient: 1, colle: 0, casse: 'cabosse' },
    or:         { nom: 'or', densite: 190, frottement: .42, rebond: .1, solidite: 400, brule: null, fond: null, gele: 0, absorbe: 0, conduit: 1, aimante: 0, flotte: .2, contient: 1, colle: 0, casse: 'cabosse' },
    pierre:     { nom: 'pierre', densite: 170, frottement: .75, rebond: .04, solidite: 120, brule: null, fond: null, gele: 0, absorbe: .05, conduit: 0, aimante: 0, flotte: .2, contient: 0, colle: 0, casse: 'miettes' },
    platre:     { nom: 'plâtre', densite: 90, frottement: .6, rebond: .03, solidite: 11, brule: null, fond: null, gele: 0, absorbe: .5, conduit: 0, aimante: 0, flotte: .7, contient: 0, colle: 0, casse: 'miettes' },
    glace:      { nom: 'glace', densite: 62, frottement: .06, rebond: .05, solidite: 14, brule: null, fond: { a: 4, en: 'eau', dure: 5 }, gele: 0, absorbe: 0, conduit: 0, aimante: 0, flotte: 1.12, contient: 0, colle: 0, casse: 'eclats' },
    neige:      { nom: 'neige', densite: 24, frottement: .5, rebond: 0, solidite: 7, brule: null, fond: { a: 3, en: 'eau', dure: 3 }, gele: 0, absorbe: .6, conduit: 0, aimante: 0, flotte: 1.5, contient: 0, colle: 0, casse: 'miettes', amortit: .6 },
    cire:       { nom: 'cire', densite: 45, frottement: .4, rebond: .05, solidite: 18, brule: null, fond: { a: 62, en: null, dure: 7 }, gele: 1, absorbe: 0, conduit: 0, aimante: 0, flotte: 1.2, contient: 0, colle: 0, casse: 'miettes' },
    caoutchouc: { nom: 'caoutchouc', densite: 38, frottement: .95, rebond: .78, solidite: 400, brule: { a: 320, dure: 10, chaleur: .7 }, fond: null, gele: 1, absorbe: 0, conduit: 0, aimante: 0, flotte: 1.7, contient: 1, colle: 0, casse: 'dechire', amortit: .7 },
    plastique:  { nom: 'plastique', densite: 26, frottement: .4, rebond: .35, solidite: 70, brule: { a: 280, dure: 9, chaleur: .6 }, fond: null, gele: 1, absorbe: 0, conduit: 0, aimante: 0, flotte: 1.9, contient: 1, colle: 0, casse: 'eclats' },
    baudruche:  { nom: 'baudruche', densite: 1.2, frottement: .5, rebond: .5, solidite: 6, brule: { a: 120, dure: .1, chaleur: .1 }, fond: null, gele: 1, absorbe: 0, conduit: 0, aimante: 0, flotte: 3, contient: 1, colle: 0, casse: 'dechire', leger: 1 },
    eponge:     { nom: 'éponge', densite: 9, frottement: .7, rebond: .25, solidite: 200, brule: { a: 260, dure: 6, chaleur: .5 }, fond: null, gele: 0, absorbe: 1, boit: 1, conduit: 0, aimante: 0, flotte: 1.6, contient: 0, colle: 0, casse: 'dechire', amortit: .8 },
    sable:      { nom: 'sable', densite: 95, frottement: .8, rebond: 0, solidite: 3.5, brule: null, fond: null, gele: 0, absorbe: .9, tient: 1, conduit: 0, aimante: 0, flotte: .3, contient: 0, colle: 0, casse: 'coule', amortit: .7 },
    poudre:     { nom: 'poudre', densite: 70, frottement: .6, rebond: .05, solidite: 30, brule: { a: 150, dure: .25, chaleur: 1 }, fond: null, gele: 0, absorbe: .7, explose: 1, conduit: 0, aimante: 0, flotte: 1.3, contient: 0, colle: 0, casse: 'planches' },
    savon:      { nom: 'savon', densite: 48, frottement: .06, rebond: .1, solidite: 60, brule: null, fond: null, gele: 0, absorbe: .3, conduit: 0, aimante: 0, flotte: 1.4, contient: 0, colle: 0, casse: 'miettes' },
    gelee:      { nom: 'gelée', densite: 40, frottement: 1.3, rebond: .3, solidite: 40, brule: null, fond: { a: 80, en: null, dure: 5 }, gele: 1, absorbe: .2, conduit: 0, aimante: 0, flotte: 1.3, contient: 0, colle: 1, casse: 'eclabousse', amortit: .9 },
    mousse:     { nom: 'mousse', densite: 4, frottement: .5, rebond: .02, solidite: 300, brule: null, fond: null, gele: 0, absorbe: .5, conduit: 0, aimante: 0, flotte: 2.5, contient: 0, colle: 0, casse: 'miettes', amortit: 1, etouffe: 1, leger: 1 },
    gateau:     { nom: 'gâteau', densite: 22, frottement: .7, rebond: 0, solidite: 7, brule: { a: 260, dure: 6, chaleur: .4 }, fond: null, gele: 1, absorbe: .9, mou: .8, conduit: 0, aimante: 0, flotte: 1.2, contient: 0, colle: 0, casse: 'eclabousse', amortit: .6 },
    vivant:     { nom: 'bestiole', densite: 32, frottement: .7, rebond: .15, solidite: Infinity, brule: null, fond: null, gele: 0, absorbe: .5, conduit: .5, aimante: 0, flotte: 1.3, contient: 0, colle: 0, casse: null },
    plume:      { nom: 'plume', densite: 5, frottement: .5, rebond: .4, solidite: Infinity, brule: { a: 160, dure: 2.5, chaleur: .3 }, fond: null, gele: 0, absorbe: .7, conduit: 0, aimante: 0, flotte: 2, contient: 0, colle: 0, casse: null, leger: 1 }
  };

  /* Les liquides, poudres et vapeurs libres. `code` : la valeur de m.substances.type. poids : kg par particule. */
  FC.substances = {
    eau:       { code: 0, nom: 'eau', poids: .55, portee: 1 },
    huile:     { code: 1, nom: 'huile', poids: .45, portee: .8 },
    sable:     { code: 2, nom: 'sable', poids: .8, portee: .25 },
    mousse:    { code: 3, nom: 'mousse', poids: .06, portee: .5 },
    vapeur:    { code: 4, nom: 'vapeur', poids: .1, portee: 0 },
    etincelle: { code: 5, nom: 'étincelle', poids: .01, portee: 0 },
    savon:     { code: 6, nom: 'savon', poids: .2, portee: .9 },
    colle:     { code: 7, nom: 'colle', poids: .3, portee: .3 },
    flamme:    { code: 8, nom: 'flamme', poids: .02, portee: 0 },
    neige:     { code: 9, nom: 'neige', poids: .15, portee: .2 },
    grele:     { code: 10, nom: 'éclats', poids: .05, portee: 0 }
  };
  FC.substanceDe = Object.keys(FC.substances);

  /* ───────────── le catalogue ─────────────
     forme : 'boite' [l,h,p] · 'cylindre' [diamètre,h,diamètre] · 'boule' [d,d,d] · 'cone' · 'bac' (ouvert dessus, creux, parois) · 'compose' (parts en fractions de la taille, centre à 0)
     solidite : N·s, remplace la matière ; masse : kg, remplace densité × volume ; fixe : tenu par le décor
     contenu : { substance: niveau 0..1 } ; litres : particules rendues par un bac plein
     role : ce que l'objet fait quand il est mis en marche (courant ou commande)
       'aimant' 'ventilateur' 'moteur' 'ampoule' 'source' 'porte' 'robinet' 'bouton' 'levier' 'foyer' 'bougie' 'coffre' 'explosif' 'fusee' 'ressort' 'tapis' 'cloche' 'chaudiere' 'moulin' 'bobine' 'confettis' 'resistance' 'ballon' 'balance' */
  function T(nom, matiere, forme, taille, plus) { var t = { nom: nom, matiere: matiere, forme: forme, taille: taille }; for (var k in plus || {}) t[k] = plus[k]; return t; }
  function B(x, y, z, l, h, p) { return { f: 'boite', x: x, y: y, z: z, t: [l, h, p] }; }
  function C(x, y, z, d, h) { return { f: 'cylindre', x: x, y: y, z: z, t: [d, h, d] }; }
  var PIEDS4 = [B(0, .44, 0, 1, .12, 1), B(-.42, -.06, -.4, .1, .88, .12), B(.42, -.06, -.4, .1, .88, .12), B(-.42, -.06, .4, .1, .88, .12), B(.42, -.06, .4, .1, .88, .12)];

  FC.types = {
    /* caisses, piles, bois */
    caisse:       T('caisse', 'bois', 'boite', [.8, .8, .8]),
    'petite-caisse': T('petite caisse', 'bois', 'boite', [.5, .5, .5], { solidite: 22 }),
    carton:       T('carton', 'carton', 'boite', [.8, .7, .8]),
    'grand-carton': T('grand carton', 'carton', 'boite', [1.2, 1, 1]),
    planche:      T('planche', 'bois', 'boite', [2.2, .12, .7], { solidite: 26 }),
    poutre:       T('poutre', 'bois', 'boite', [.3, 2, .3], { solidite: 48 }),
    buche:        T('bûche', 'bois', 'cylindre', [.3, 1, .3], { solidite: 60 }),
    tonneau:      T('tonneau', 'bois', 'cylindre', [.8, 1, .8], { solidite: 40, litres: 60 }),
    table:        T('table', 'bois', 'compose', [1.8, 1, 1.1], { parts: PIEDS4, solidite: 46, densite: 34 }),
    tabouret:     T('tabouret', 'bois', 'compose', [.7, .7, .7], { parts: PIEDS4, densite: 34 }),
    chaise:       T('chaise', 'bois', 'compose', [.6, 1.1, .6], { parts: [B(0, -.05, 0, 1, .09, 1), B(0, .27, -.45, 1, .55, .12), B(-.42, -.3, -.4, .13, .42, .13), B(.42, -.3, -.4, .13, .42, .13), B(-.42, -.3, .4, .13, .42, .13), B(.42, -.3, .4, .13, .42, .13)], densite: 40, solidite: 28 }),
    echelle:      T('échelle', 'bois', 'boite', [.6, 2.2, .12], { solidite: 30 }),
    quille:       T('quille', 'bois', 'cylindre', [.26, .75, .26], { solidite: 70 }),
    domino:       T('domino', 'bois', 'boite', [.5, 1, .16], { solidite: 80 }),
    livre:        T('livre', 'papier', 'boite', [.55, .14, .75], { masse: .9, solidite: 40 }),
    journal:      T('pile de journaux', 'papier', 'boite', [.6, .4, .8], { masse: 1.4, solidite: 20 }),
    /* supports fixes */
    etagere:      T('étagère', 'bois', 'boite', [2.8, .16, 1.2], { fixe: true, solidite: 70, consoles: true }),
    socle:        T('socle', 'pierre', 'boite', [1.2, 1, 1.2], { fixe: true, solidite: Infinity }),
    mur:          T('mur', 'pierre', 'boite', [.4, 2, 2], { fixe: true, solidite: Infinity }),
    brique:       T('brique', 'pierre', 'boite', [.6, .3, .35], { solidite: 60 }),
    paroi:        T('paroi de plâtre', 'platre', 'boite', [1.6, 1.8, .14], { solidite: 11 }),
    grille:       T('grille', 'metal', 'boite', [1.6, 1.8, .1], { fixe: true, solidite: 300, laissePasser: true }),
    potence:      T('potence', 'metal', 'boite', [.3, .3, .3], { fixe: true, solidite: Infinity }),
    crochet:      T('crochet', 'metal', 'boite', [.2, .2, .2], { fixe: true, solidite: Infinity }),
    rampe:        T('rampe', 'bois', 'boite', [2.4, .14, 1], { fixe: true, solidite: 80 }),
    piquet:       T('piquet', 'bois', 'cylindre', [.18, 1.4, .18], { fixe: true, solidite: 60 }),
    /* verre et vaisselle */
    aquarium:     T('aquarium', 'verre', 'bac', [2.4, 1.15, 1.05], { paroi: .06, solidite: 9, contenu: { eau: .85 }, litres: 170, masseContenu: 60, densite: 90 }),
    bocal:        T('bocal', 'verre', 'bac', [.62, .62, .62], { paroi: .04, solidite: 3.4, contenu: { eau: .8 }, litres: 34, masseContenu: 6, rond: true }),
    vase:         T('vase', 'ceramique', 'cylindre', [.42, .8, .42], { solidite: 5 }),
    bouteille:    T('bouteille', 'verre', 'cylindre', [.24, .75, .24], { solidite: 3 }),
    coupe:        T('coupe', 'verre', 'cylindre', [.4, .5, .4], { solidite: 1.6, masse: .5 }),
    miroir:       T('miroir', 'verre', 'boite', [1, 1.6, .1], { solidite: 3, masse: 6 }),
    vitre:        T('vitre', 'verre', 'boite', [1.8, 1.6, .08], { solidite: 4, masse: 9 }),
    ampoule:      T('ampoule', 'verre', 'boule', [.34, .34, .34], { solidite: 1.8, role: 'ampoule', conduitQuandMeme: true }),
    /* contenants */
    seau:         T('seau', 'metal', 'bac', [.7, .7, .7], { paroi: .05, contenu: {}, litres: 40, masseContenu: 9, rond: true, masse: 3.2 }),
    bassine:      T('bassine', 'metal', 'bac', [1.6, .5, 1.2], { paroi: .06, contenu: {}, litres: 90, masseContenu: 26, masse: 8 }),
    bassin:       T('bassin', 'pierre', 'bac', [3, .7, 2], { paroi: .14, contenu: { eau: .8 }, litres: 160, masseContenu: 60, fixe: true, solidite: Infinity }),
    marmite:      T('marmite', 'metal', 'bac', [.9, .7, .9], { paroi: .07, contenu: { eau: .7 }, litres: 50, masseContenu: 12, rond: true, masse: 9 }),
    bouilloire:   T('bouilloire', 'metal', 'cylindre', [.7, .7, .7], { role: 'chaudiere', contenu: { eau: 1 }, litres: 90, masse: 5, bec: [.5, .35, 0] }),
    chaudiere:    T('chaudière', 'metal', 'cylindre', [1.2, 1.7, 1.2], { role: 'chaudiere', contenu: { eau: 1 }, litres: 260, masse: 60, bec: [0, .5, 0], solidite: 500 }),
    'bidon-huile': T('bidon d’huile', 'metal', 'cylindre', [.6, .85, .6], { contenu: { huile: 1 }, litres: 50, masse: 9, solidite: 15 }),
    'sac-sable':  T('sac de sable', 'tissu', 'boite', [.9, .4, .55], { contenu: { sable: 1 }, litres: 45, masse: 24, solidite: 12 }),
    silo:         T('trémie de sable', 'verre', 'cylindre', [.9, 1.3, .9], { contenu: { sable: 1 }, litres: 110, masse: 22, solidite: 5, bec: [0, -.5, 0] }),
    'tas-sable':  T('château de sable', 'sable', 'boite', [1.1, .8, .9], { litres: 60 }),
    'bain-mousse': T('bain moussant', 'ceramique', 'bac', [1.8, .7, 1], { paroi: .08, contenu: { savon: .7 }, litres: 70, masseContenu: 20, solidite: 30 }),
    /* feu */
    foyer:        T('feu de camp', 'bois', 'cylindre', [1.1, .34, 1.1], { role: 'foyer', fixe: true, feu: 1, combustible: Infinity, solidite: Infinity }),
    brasero:      T('brasero', 'metal', 'cylindre', [.8, .8, .8], { role: 'foyer', feu: 1, combustible: Infinity, solidite: 300, masse: 14 }),
    bougie:       T('bougie', 'cire', 'cylindre', [.18, .5, .18], { role: 'bougie', feu: 1, combustible: Infinity, masse: .7, solidite: 30 }),
    lampe:        T('lampe à huile', 'verre', 'cylindre', [.34, .55, .34], { role: 'bougie', feu: 1, combustible: Infinity, contenu: { huile: 1 }, litres: 16, masse: 1.2, solidite: 2.4 }),
    baril:        T('baril de poudre', 'poudre', 'cylindre', [.7, .95, .7], { role: 'explosif', explose: { force: 34, rayon: 2.6 }, masse: 14, solidite: 42 }),
    dynamite:     T('dynamite', 'poudre', 'cylindre', [.34, .6, .34], { role: 'explosif', explose: { force: 26, rayon: 2 }, meche: 2.2, masse: 1.6, solidite: 60 }),
    'poudre-trainee': T('traînée de poudre', 'poudre', 'boite', [.5, .05, .3], { role: 'meche', masse: .4, solidite: Infinity }),
    fusee:        T('fusée', 'carton', 'cylindre', [.4, 1.2, .4], { role: 'fusee', masse: 2.4, solidite: 40, poussee: 58, dure: 1.6 }),
    'boite-feux': T('boîte de feux d’artifice', 'carton', 'boite', [.9, .6, .7], { role: 'explosif', explose: { force: 16, rayon: 2.2, artifice: true }, masse: 5, meche: .8 }),
    /* froid */
    'bloc-glace': T('bloc de glace', 'glace', 'boite', [.9, .9, .9]),
    'bonhomme-neige': T('bonhomme de neige', 'neige', 'cylindre', [.8, 1.4, .8], { solidite: 9 }),
    /* électricité */
    pile:         T('grosse pile', 'metal', 'cylindre', [.5, .9, .5], { role: 'source', marche: 1, masse: 9 }),
    bobine:       T('bobine', 'metal', 'cylindre', [1, 2, 1], { role: 'bobine', marche: 0, fixe: true, portee: 2.4 }),
    bouton:       T('gros bouton', 'metal', 'cylindre', [.8, .16, .8], { role: 'bouton', seuil: 14, fixe: true, solidite: Infinity }),
    levier:       T('levier', 'metal', 'boite', [.3, .8, .3], { role: 'levier', fixe: true, solidite: Infinity }),
    cible:        T('cible', 'bois', 'cylindre', [.9, .14, .9], { role: 'cible', fixe: true, solidite: Infinity, debout: true }),
    ventilateur:  T('ventilateur', 'metal', 'boite', [1, 1.2, .5], { role: 'ventilateur', masse: 16, souffle: 15, portee: 5 }),
    'electro-aimant': T('électroaimant', 'metal', 'cylindre', [1, .4, 1], { role: 'aimant', masse: 20, force: 260, portee: 3.2, aimante: 0 }),
    aimant:       T('gros aimant', 'metal', 'boite', [.7, .7, .3], { role: 'aimant', marche: 1, permanent: true, masse: 7, force: 150, portee: 2.6 }),
    moteur:       T('moteur', 'metal', 'cylindre', [.7, .5, .7], { role: 'moteur', fixe: true, vitesse: 3 }),
    resistance:   T('grille-pain', 'metal', 'boite', [.7, .55, .5], { role: 'resistance', masse: 4 }),
    robinet:      T('robinet', 'metal', 'boite', [.4, .4, .4], { role: 'robinet', fixe: true, debit: 40, bec: [0, -.5, .3], solidite: Infinity, substance: 'eau' }),
    prise:        T('prise', 'plastique', 'boite', [.5, .5, .2], { role: 'source', marche: 1, secteur: true, fixe: true, solidite: Infinity, conduitQuandMeme: true }),
    multiprise:   T('multiprise', 'plastique', 'boite', [1.1, .16, .3], { role: 'source', marche: 1, secteur: true, masse: 1, solidite: Infinity, conduitQuandMeme: true }),
    cable:        T('câble dénudé', 'metal', 'boite', [1.4, .06, .1], { masse: 1, solidite: Infinity }),
    /* mécanique */
    porte:        T('porte', 'bois', 'boite', [1.2, 1.8, .12], { role: 'porte', solidite: 44 }),
    'porte-metal': T('porte blindée', 'metal', 'boite', [1.4, 1.8, .14], { role: 'porte', fixe: true, ouvre: [0, 1.7, 0], solidite: 420 }),
    trappe:       T('trappe', 'bois', 'boite', [1.4, .12, 1.2], { role: 'porte', solidite: 60 }),
    bascule:      T('bascule', 'bois', 'boite', [3.4, .12, .8], { role: 'balance', solidite: 90, masse: 9 }),
    pivot:        T('pivot', 'pierre', 'cone', [.6, .5, .8], { fixe: true, solidite: Infinity }),
    moulin:       T('roue à aubes', 'bois', 'compose', [1.6, 1.6, .5], { role: 'moulin', densite: 14, solidite: 90, parts: [B(0, 0, 0, 1, .1, 1), B(0, 0, 0, .1, 1, 1), { f: 'boite', x: 0, y: 0, z: 0, t: [1, .1, 1], rz: 45 }, { f: 'boite', x: 0, y: 0, z: 0, t: [1, .1, 1], rz: -45 }] }),
    engrenage:    T('engrenage', 'metal', 'cylindre', [1, .2, 1], { role: 'engrenage', debout: true, masse: 8 }),
    trampoline:   T('trampoline', 'caoutchouc', 'boite', [1.4, .35, 1.2], { fixe: true, role: 'ressort', ressort: 1.02 }),
    ressort:      T('ressort', 'metal', 'cylindre', [.6, .4, .6], { fixe: true, role: 'ressort', ressort: 1.25 }),
    tapis:        T('tapis roulant', 'caoutchouc', 'boite', [3, .3, 1], { fixe: true, role: 'tapis', vitesse: 1.6, frottement: 1.1, rebond: 0 }),
    chariot:      T('chariot', 'bois', 'compose', [1.4, .6, .9], { roule: true, densite: 26, solidite: 60, parts: [B(0, -.05, 0, 1, .2, 1), B(-.48, .22, 0, .05, .5, 1), B(.48, .22, 0, .05, .5, 1), { f: 'boule', x: -.34, y: -.3, z: -.42, t: [.17, .4, .17] }, { f: 'boule', x: .34, y: -.3, z: -.42, t: [.17, .4, .17] }, { f: 'boule', x: -.34, y: -.3, z: .42, t: [.17, .4, .17] }, { f: 'boule', x: .34, y: -.3, z: .42, t: [.17, .4, .17] }] }),
    ascenseur:    T('monte-charge', 'metal', 'boite', [1.4, .14, 1.2], { role: 'ascenseur', fixe: true, ouvre: [0, 2, 0], solidite: Infinity }),
    cloche:       T('cloche', 'metal', 'cylindre', [.7, .7, .7], { role: 'cloche', masse: 9 }),
    /* lourds et comiques */
    enclume:      T('enclume', 'metal', 'boite', [.9, .55, .45], { masse: 34 }),
    piano:        T('piano', 'bois', 'boite', [1.7, 1.3, 1.2], { masse: 55, solidite: 90, role: 'piano' }),
    boulet:       T('boulet', 'metal', 'boule', [.7, .7, .7], { masse: 26 }),
    bille:        T('grosse bille', 'pierre', 'boule', [.6, .6, .6], { masse: 9, solidite: 300, frottement: .5 }),
    ballon:       T('ballon', 'caoutchouc', 'boule', [.6, .6, .6], { masse: .8 }),
    'ballon-helium': T('ballon gonflé', 'baudruche', 'boule', [.7, .85, .7], { role: 'ballon', portance: 11, masse: .25, solidite: 7 }),
    montgolfiere: T('montgolfière', 'tissu', 'boule', [2, 2.4, 2], { role: 'montgolfiere', ignifuge: true, masse: 3, airChaud: 150, solidite: 30 }),
    coussin:      T('coussin', 'tissu', 'boite', [1.1, .4, 1], { masse: 1.6 }),
    matelas:      T('matelas', 'tissu', 'boite', [2, .35, 1.2], { masse: 5, solidite: Infinity }),
    eponge:       T('éponge', 'eponge', 'boite', [.8, .45, .6]),
    savon:        T('savonnette', 'savon', 'boite', [.6, .28, .4]),
    gateau:       T('gâteau', 'gateau', 'cylindre', [1, .7, 1]),
    chapeau:      T('chapeau', 'tissu', 'cone', [.6, .4, .6], { masse: .4 }),
    parapluie:    T('parapluie', 'tissu', 'cone', [1.2, .5, 1.2], { masse: 1, etanche: true }),
    cactus:       T('cactus', 'gelee', 'cylindre', [.5, 1.2, .5], { solidite: 14, piquant: true, matiereReelle: 'vivant' }),
    /* trésors et cibles */
    coffre:       T('coffre', 'or', 'boite', [1.1, .85, .8], { role: 'coffre', masse: 24, solidite: 90 }),
    cle:          T('clé', 'metal', 'boite', [.6, .12, .25], { masse: .9, solidite: Infinity }),
    couronne:     T('couronne', 'or', 'cylindre', [.5, .35, .5], { masse: 1.6, solidite: Infinity }),
    statue:       T('statue', 'platre', 'cylindre', [.55, 1.5, .55], { solidite: 9, masse: 13 }),
    oeuf:         T('œuf', 'ceramique', 'boule', [.42, .52, .42], { solidite: 2.2, masse: .6 }),
    cage:         T('cage', 'metal', 'compose', [1.1, 1.3, 1.1], { masse: 9, role: 'cage', ajouree: true, solidite: 120, parts: [B(0, .48, 0, 1, .04, 1), B(-.48, 0, 0, .04, 1, 1), B(.48, 0, 0, .04, 1, 1), B(0, 0, -.48, 1, 1, .04), B(0, 0, .48, 1, 1, .04)] }),
    /* témoins (des objets comme les autres, avec une humeur) */
    canard:       T('canard en plastique', 'plastique', 'compose', [.55, .55, .6], { temoin: true, masse: .7, flotte: 2.4, solidite: Infinity, parts: [B(0, -.18, 0, .82, .64, .86), { f: 'boule', x: 0, y: .24, z: .12, t: [.55, .52, .5] }] }),
    nain:         T('nain de jardin', 'platre', 'cylindre', [.6, 1.25, .6], { temoin: true, masse: 12, solidite: 14 }),
    vautour:      T('vautour', 'vivant', 'cylindre', [.6, .95, .6], { temoin: true, fixe: true }),
    poisson:      T('poisson rouge', 'vivant', 'boule', [.42, .32, .3], { temoin: true, nage: true, masse: .5, flotte: 1 }),
    poule:        T('poule', 'vivant', 'cylindre', [.55, .6, .55], { temoin: true, masse: 2 }),
    souris:       T('souris', 'vivant', 'boite', [.32, .28, .4], { temoin: true, masse: .4 }),
    pingouin:     T('pingouin', 'vivant', 'cylindre', [.5, .85, .5], { temoin: true, masse: 4 }),
    chat:         T('chat', 'vivant', 'boite', [.4, .6, .7], { temoin: true, masse: 3 }),
    momie:        T('momie', 'tissu', 'cylindre', [.6, 1.6, .6], { temoin: true, masse: 9, solidite: Infinity }),
    robot:        T('petit robot', 'metal', 'boite', [.6, .8, .5], { temoin: true, masse: 9, role: 'robot' })
  };

  /* Ce qu'un objet de niveau peut changer : tout champ du type (taille, matiere, masse, solidite, fixe, contenu, feu, marche, role, force…). */
  FC.fiche = function (o) {
    var t = FC.types[o.type];
    if (!t) throw new Error('Fracas : type inconnu « ' + o.type + ' » (objet ' + o.id + ')');
    var f = {}; for (var k in t) f[k] = t[k]; for (k in o) if (o[k] !== undefined) f[k] = o[k];
    if (!FC.matieres[f.matiere]) throw new Error('Fracas : matière inconnue « ' + f.matiere + ' » (objet ' + o.id + ')');
    return f;
  };
})();
