/* Laboratoire — règles de réaction et aspect d'un contenu.
   Contenu d'un récipient : { T:°C, items:{ id: dose }, gaz:{ id: dose }, pression:0.., marques:{} }
   Contexte (posé par les gestes) : { flamme, agite, secoue, ferme ('bouchon'|'ballon'), courant, uv, choc, long, papier,
                                      sec (chaleur sèche), ordre ('acide_dans_eau'|'eau_dans_acide'), bougie }
   LBCHIMIE.reagir(contenu, ctx) → { contenu, evenements:[{ regle, t, duree, fx:[{type,…}], obs, son, danger }] }
     Les quantités sont des doses relatives. L'intensité des effets est proportionnelle à l'avancement (0..1).
     Chaque effet : { type, … } ; types : bulles, mousse, precipite, fumee, flamme, etincelles, explosion, lueur,
     cristaux, ebullition, chaleur, virage, projection, oscille, gonfle, bouchon, diffusion, texture, etouffe,
     migration, revele, givre, lampe_lave, bulles_attachees, couches. Voir DEMANDES-C.md / CONTRAT-FX.md.
   LBCHIMIE.aspect(contenu) → { couleur:'#rrggbb', trouble, ph, liquide, solides[], gaz[] }
   LBCHIMIE.ph(contenu), LBCHIMIE.couches(contenu, agite), LBCHIMIE.dissiper(contenu, dtS)
   Sécurité : les règles de danger 3 n'existent qu'en simulation et ne donnent ni quantité réelle ni mode opératoire. */
(function (g) {
  'use strict';
  var L = g.LBCHIMIE = g.LBCHIMIE || {};
  var R = L.REACTIFS;
  var REGLES = L.REGLES = [];
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var q = function (c, id) { return (c.items && c.items[id]) || 0; };

  function reg(id, o) { o.id = id; o.danger = o.danger || 0; REGLES.push(o); }
  var F = function (type, p) { var o = { type: type }; for (var k in p) o[k] = p[k]; return o; };

  /* ---------- acide + carbonate : le CO₂ ---------- */
  var gazCO2 = function (obs, extra) { return Object.assign({ gaz: { co2: 1 }, fx: [F('bulles', { gaz: 'co2', debit: .8, duree: 10 })], son: 'petillement', obs: obs }, extra); };
  reg('vinaigre_bicarbonate', Object.assign({ sansCtx: { ferme: 'ballon' }, si: { vinaigre: .1, bicarbonate: .1 }, conso: { vinaigre: 1, bicarbonate: .7 }, prod: { eau: 1.4 }, ref: .6 },
    gazCO2('Ça pétille : le vinaigre (un acide) attaque le bicarbonate et libère du gaz carbonique.')));
  reg('citron_bicarbonate', Object.assign({ si: { citron: .1, bicarbonate: .1 }, conso: { citron: 1, bicarbonate: .7 }, prod: { eau: 1.4 }, ref: .6 },
    gazCO2('Même effervescence qu’avec le vinaigre : l’acide du citron fait mousser le bicarbonate.')));
  reg('hcl_bicarbonate', Object.assign({ si: { hcl: .1, bicarbonate: .1 }, conso: { hcl: .6, bicarbonate: .9 }, prod: { eau: 1.4 }, ref: .6, dT: 4 },
    gazCO2('L’acide fort attaque très vite le carbonate : effervescence vive.')));
  reg('hcl_marbre', Object.assign({ si: { hcl: .1, caco3: .1 }, conso: { hcl: .8, caco3: .4 }, prod: { eau: .8 }, ref: .5, dT: 3, danger: 1 },
    gazCO2('Le marbre est du calcaire : l’acide le ronge en libérant du gaz carbonique.', { fx: [F('bulles', { gaz: 'co2', debit: .55, duree: 20, surface: 'solide' })] })));
  reg('vinaigre_oeuf', { si: { vinaigre: .3, oeuf: .5 }, conso: { vinaigre: .1 }, prod: { oeuf_nu: .5 }, conso_def: { oeuf: .5 }, ref: .3, long: 1,
    fx: [F('bulles', { gaz: 'co2', debit: .15, duree: 25, surface: 'solide' })], obs: 'De petites bulles couvrent la coquille : l’acide dissout peu à peu le calcaire. Après une nuit, il ne reste que la membrane.' });
  reg('vinaigre_cuivre', { si: { vinaigre: .3, cuivre: .2, sel: .1 }, conso: {}, prod: {}, ref: .3, fx: [F('virage', { cible: 'cuivre', vers: '#e08a4c', duree: 6 })], obs: 'Le sel et l’acide décapent le cuivre terni : il retrouve sa couleur rouge.' });
  reg('comprime_eau', Object.assign({ sans: ['huile'], si: { comprime: .1, eau: .3 }, conso: { comprime: 1 }, prod: {}, ref: .3 }, gazCO2('Le comprimé mouillé libère un acide et un carbonate qui réagissent : effervescence.', { fx: [F('bulles', { gaz: 'co2', debit: .7, duree: 14, surface: 'solide' })] })));
  reg('lampe_lave', { si: { comprime: .1, huile: .3, eau: .1 }, conso: { comprime: 1 }, ref: .3,
    fx: [F('lampe_lave', { duree: 40, couleurs: 'contenu' })], gaz: { co2: .3 }, obs: 'Les bulles de gaz s’accrochent à l’eau colorée et la remontent à travers l’huile, puis retombent : une lampe à lave !' });
  reg('raisins_danse', { si: { eau_gazeuse: .5, raisin: .2 }, ref: .3, fx: [F('bulles_attachees', { objet: 'raisin', duree: 40 })], obs: 'Des bulles s’accrochent aux raisins, les font monter ; à la surface elles éclatent et ils redescendent.' });
  reg('ballon_levure', { si: { levure: .1, sucre: .2, eau_chaude: .3 }, cat: [], ref: .3, cond: { ferme: 'ballon' }, conso: { sucre: .2 }, gaz: { co2: .8 },
    fx: [F('gonfle', { volume: .8, duree: 60 }), F('bulles', { gaz: 'co2', debit: .25, duree: 60 })], obs: 'La levure mange le sucre et rejette du gaz carbonique : le ballon se gonfle tout seul.' });
  reg('ballon_acide', { si: { vinaigre: .2, bicarbonate: .2 }, ref: .4, cond: { ferme: 'ballon' }, conso: { vinaigre: 1, bicarbonate: .7 }, prod: { eau: 1.4 }, gaz: { co2: 1 }, priorite: 1,
    fx: [F('gonfle', { volume: .9, duree: 8 }), F('bulles', { gaz: 'co2', debit: .8, duree: 8 })], son: 'petillement', obs: 'Le gaz carbonique produit n’a pas d’autre issue que le ballon : il se gonfle.' });
  reg('bouchon_saute', { si: {}, cond: { ferme: 'bouchon', pressionMin: 1 }, ref: 1, fx: [F('bouchon', { puissance: .6 }), F('projection', { intensite: .5 }), F('explosion', { puissance: .15, gaz: 'froid' })], son: 'pop', danger: 1,
    obs: 'Trop de gaz dans un flacon fermé : la pression fait sauter le bouchon. C’est pour ça qu’on ne ferme jamais un récipient où ça mousse.' });

  /* ---------- neutralisation, indicateurs ---------- */
  var neut = function (id, a, b, ca, cb, obs, dT) {
    var si = {}; si[a] = .1; si[b] = .1; var co = {}; co[a] = ca; co[b] = cb;
    reg(id, { si: si, conso: co, prod: { eau: ca + cb }, ref: .5, dT: dT || 6, fx: [F('chaleur', { dT: dT || 6 })], obs: obs, danger: 1 });
  };
  neut('hcl_naoh', 'hcl', 'naoh', 1, 1, 'Un acide et une base se neutralisent : on obtient de l’eau salée, et ça chauffe un peu.', 8);
  neut('hcl_nh3', 'hcl', 'nh3', 1, 1.8, 'L’ammoniaque neutralise l’acide, plus doucement qu’une base forte.', 4);
  neut('vinaigre_naoh', 'vinaigre', 'naoh', 1, .4, 'La soude neutralise le vinaigre : le pH remonte.', 3);

  /* ---------- précipitations ---------- */
  var prec = function (id, a, b, ca, cb, prod, obs, o) {
    var si = {}; si[a] = .1; si[b] = .1; var co = {}; co[a] = ca; co[b] = cb; var pr = {}; pr[prod] = ca;
    reg(id, Object.assign({ si: si, conso: co, prod: pr, ref: .4, fx: [F('precipite', { produit: prod, naissance: 'nuage', vitesse: .6 })], obs: obs }, o || {}));
  };
  prec('pluie_or', 'pb_no3', 'ki', 1, 2, 'pbi2', 'Deux liquides incolores se mélangent : des paillettes jaune d’or naissent et tombent comme une pluie. C’est de l’iodure de plomb, peu soluble.', { danger: 3, fx: [F('precipite', { produit: 'pbi2', naissance: 'nuage', vitesse: .5, paillettes: true })] });
  prec('cuivre_soude', 'cuso4', 'naoh', 1, 2, 'cuoh2', 'La soude fait naître un nuage bleu clair gélatineux : l’hydroxyde de cuivre.', { danger: 2 });
  prec('fer_soude', 'fecl3', 'naoh', 1, 3, 'fe_oh3', 'Un précipité brun-rouille se forme : c’est de la rouille d’hydroxyde de fer.', { danger: 2 });
  prec('argent_sel', 'agno3', 'hcl', 1, 1, 'agcl', 'Un précipité blanc caillé apparaît : le chlorure d’argent. Sous la lumière, il noircit lentement (c’était le principe de la photo argentique).', { danger: 3, dT: 0 });
  reg('cuivre_ammoniac1', { si: { cuso4: .1, nh3: .2 }, conso: { cuso4: 1, nh3: .8 }, prod: { cuoh2: 1 }, ref: .4, fx: [F('precipite', { produit: 'cuoh2', naissance: 'nuage', vitesse: .5 })], obs: 'Les premières gouttes d’ammoniaque font naître un précipité bleu pâle.', danger: 2 });
  reg('cuivre_ammoniac2', { si: { cuoh2: .1, nh3: .6 }, conso: { cuoh2: 1, nh3: 1.2 }, prod: { cu_nh3: 1 }, ref: .4, fx: [F('virage', { cible: 'contenu', vers: '#1a2fb0', duree: 5 }), F('precipite', { produit: 'cuoh2', dissolution: true })], obs: 'En excès, l’ammoniaque redissout le précipité et donne un bleu très profond.', danger: 2 });
  reg('sang_pharaon', { si: { fecl3: .1, kscn: .1 }, conso: { fecl3: .3, kscn: .3 }, prod: { fe_scn: .6 }, ref: .3, fx: [F('virage', { cible: 'contenu', vers: '#a80c12', duree: 3, sens: 'diffusion' })], obs: 'Du jaune pâle au rouge sang en une seconde, sans rien chauffer : un ion fer et un ion thiocyanate s’associent.', danger: 2 });

  /* ---------- métaux ---------- */
  reg('zinc_hcl', { si: { zinc: .1, hcl: .2 }, conso: { zinc: .5, hcl: 1 }, prod: { zn_so4: .5, eau: .5 }, gaz: { h2: 1 }, ref: .4, dT: 8, fx: [F('bulles', { gaz: 'h2', debit: .75, duree: 18, surface: 'solide' }), F('chaleur', { dT: 8 })], son: 'petillement', danger: 2, obs: 'Le zinc se dissout dans l’acide en dégageant de l’hydrogène : les bulles partent de sa surface.' });
  reg('fer_hcl', { si: { fer: .1, hcl: .3 }, conso: { fer: .3, hcl: .7 }, prod: { eau: .5 }, gaz: { h2: .5 }, ref: .4, fx: [F('bulles', { gaz: 'h2', debit: .3, duree: 30, surface: 'solide' })], danger: 2, obs: 'Le fer réagit lentement avec l’acide : un fin bouillonnement.' });
  reg('magnesium_hcl', { si: { ruban_mg: .1, hcl: .3 }, conso: { ruban_mg: .6, hcl: 1.2 }, prod: { mgcl2: .6 }, gaz: { h2: 1.2 }, ref: .4, dT: 22, fx: [F('bulles', { gaz: 'h2', debit: 1, duree: 10, surface: 'solide' }), F('chaleur', { dT: 22 }), F('fumee', { couleur: '#ffffff', densite: .2, duree: 8, source: 'surface' })], son: 'petillement', danger: 2, obs: 'Le magnésium se dissout avec vigueur : beaucoup de bulles d’hydrogène et le tube devient chaud.' });
  reg('zinc_cuivre', { si: { zinc: .1, cuso4: .2 }, conso: { zinc: .5, cuso4: 1 }, prod: { cu_depot: .5, zn_so4: .5 }, ref: .4, fx: [F('cristaux', { couleur: '#c4713a', ramifie: true, duree: 25 }), F('virage', { cible: 'contenu', vers: 'incolore', duree: 25 })], danger: 1, obs: 'Un dépôt de cuivre rouge se forme sur le zinc tandis que le bleu de la solution pâlit : le zinc a pris la place du cuivre.' });
  reg('fer_cuivre', { si: { fer: .1, cuso4: .2 }, conso: { fer: .3, cuso4: .6 }, prod: { cu_depot: .3, fe_so4: .6 }, ref: .4, fx: [F('cristaux', { couleur: '#c4713a', ramifie: true, duree: 40 }), F('virage', { cible: 'contenu', vers: '#8fd0a0', duree: 40 })], danger: 1, obs: 'Le fer se couvre d’un manteau de cuivre rouge : il a chassé le cuivre de la solution bleue.' });
  reg('arbre_diane', { si: { agno3: .1, cuivre: .1 }, conso: { agno3: 1, cuivre: .5 }, prod: { ag: 1, cuso4: .5 }, ref: .4, fx: [F('cristaux', { couleur: '#e8edf4', ramifie: true, aiguilles: true, duree: 40 }), F('virage', { cible: 'contenu', vers: '#2f8fd6', duree: 40 })], danger: 3, obs: 'Des aiguilles d’argent poussent sur le cuivre comme un arbre givré, pendant que la solution devient bleue.' });
  reg('sodium_eau', { si: { sodium: .1, eau: .3 }, conso: { sodium: 1, eau: 1 }, prod: { naoh_sol: 1 }, gaz: { h2: .8 }, ref: .3, dT: 30, danger: 3,
    fx: [F('flamme', { couleur: '#ffb400', taille: .5, duree: 4, source: 'surface' }), F('etincelles', { couleur: '#ffb400', densite: .6, duree: 3 }), F('bulles', { gaz: 'h2', debit: 1, duree: 5, surface: 'solide' }), F('projection', { intensite: .6 }), F('fumee', { couleur: '#ffffff', densite: .35, duree: 6, source: 'surface' }), F('explosion', { puissance: .35, couleur: '#ffb400', onde: false })],
    son: 'sifflement', obs: 'Le sodium file à la surface en sifflant, s’enflamme en jaune et laisse de la soude. Simulation uniquement : dans la vraie vie, ça projette de la soude caustique.' });
  reg('mg_flash', { sans: ['thermite'], si: { ruban_mg: .1 }, cond: { flamme: true }, conso: { ruban_mg: 1 }, prod: { mgo: 1 }, ref: .3, danger: 2,
    fx: [F('lueur', { couleur: '#f6fbff', intensite: 1, duree: 3, eblouissant: true }), F('etincelles', { couleur: '#ffffff', densite: .8, duree: 3 }), F('fumee', { couleur: '#ffffff', densite: .6, duree: 8, source: 'surface' })],
    son: 'crepitement', obs: 'Le magnésium brûle avec une lumière blanche aveuglante (on ne la regarde jamais en face) et laisse une poudre blanche : l’oxyde de magnésium.' });
  reg('thermite_allumage', { si: { thermite: .2, ruban_mg: .05 }, cond: { flamme: true }, conso: { thermite: 1, ruban_mg: .1 }, prod: { fe_fondu: .6, alu_oxyde: .5 }, ref: .4, dT: 900, danger: 3,
    fx: [F('lueur', { couleur: '#fff0c0', intensite: 1, duree: 6, eblouissant: true }), F('etincelles', { couleur: '#ffd070', densite: 1, duree: 6, vitesse: 1.2, rebonds: true }), F('fumee', { couleur: '#d8d4cc', densite: .7, duree: 14, source: 'surface' }), F('explosion', { puissance: .25, couleur: '#ffd070', onde: false })],
    son: 'crepitement', obs: 'La réaction est si chaude que le fer coule comme de l’eau, incandescent. Simulation uniquement : cette chaleur est mortelle dans la vraie vie.' });
  reg('cuivre_nitrique', { si: { hno3: .2, cuivre: .1 }, conso: { hno3: 1, cuivre: .4 }, prod: { cuso4: .4 }, gaz: { no2: 1 }, ref: .4, dT: 18, danger: 3,
    fx: [F('fumee', { couleur: '#b5501a', densite: .8, duree: 20, source: 'surface', gaz: 'no2' }), F('bulles', { gaz: 'no2', debit: .6, duree: 14, surface: 'solide' }), F('virage', { cible: 'contenu', vers: '#2fb0a0', duree: 12 })],
    obs: 'Le cuivre se dissout en rouge-brun ; la solution vire au bleu-vert et un gaz brun toxique s’échappe. Simulation uniquement : ce gaz est très dangereux.' });

  /* ---------- eau oxygénée, oxydations, mousses ---------- */
  reg('elephant', { si: { h2o2_3: .3, levure: .1 }, conso: { h2o2_3: .8 }, prod: { eau: .8 }, gaz: { o2: 1 }, ref: .5, dT: 8, danger: 1, cat: ['levure'],
    fx: [F('bulles', { gaz: 'o2', debit: .8, duree: 14 }), F('chaleur', { dT: 8 })], son: 'petillement', obs: 'La levure contient une enzyme qui casse l’eau oxygénée en eau et en oxygène, très vite. Ça chauffe un peu : la réaction dégage de la chaleur.' });
  reg('elephant_ki', { si: { h2o2_30: .3, ki: .1 }, conso: { h2o2_30: .9 }, prod: { eau: .9 }, gaz: { o2: 1.5 }, ref: .5, dT: 55, danger: 3, cat: ['ki'],
    fx: [F('bulles', { gaz: 'o2', debit: 1, duree: 8 }), F('chaleur', { dT: 55 }), F('fumee', { couleur: '#ffffff', densite: .5, duree: 12, source: 'bouche', gaz: 'vapeur' })], son: 'sifflement',
    obs: 'L’iodure fait décomposer l’eau oxygénée concentrée en un éclair : la mousse jaillit, brûlante et fumante. Simulation uniquement : cette eau oxygénée est dangereuse.' });
  reg('kmno4_h2o2', { si: { kmno4: .1, h2o2_30: .2 }, conso: { kmno4: .5, h2o2_30: .6 }, prod: { mno2: .5, eau: .6 }, gaz: { o2: 1 }, ref: .4, dT: 40, danger: 3,
    fx: [F('bulles', { gaz: 'o2', debit: 1, duree: 10 }), F('virage', { cible: 'contenu', vers: '#4a2c18', duree: 6 }), F('fumee', { couleur: '#ffffff', densite: .6, duree: 14, source: 'bouche', gaz: 'vapeur' }), F('chaleur', { dT: 40 })], son: 'sifflement',
    obs: 'Le violet vire au brun en mousse et en vapeur : le permanganate est réduit en dioxyde de manganèse. Simulation uniquement.' });
  reg('horloge_iode', { si: { h2o2_3: .2, ki: .1, hcl: .1, amidon: .1 }, conso: { h2o2_3: .3 }, prod: { i2_amidon: .6, eau: .3 }, ref: .3, delai: 9, danger: 2,
    fx: [F('virage', { cible: 'contenu', vers: '#10102c', duree: 2, delai: 9, soudain: true })], obs: 'Rien ne se passe… puis, d’un coup, tout devient bleu-noir. L’iode se forme et se colle à l’amidon : c’est une « horloge » chimique.' });
  reg('bleu_bouteille_rouge', { si: { bleu_methylene: .05, glucose: .1, naoh: .1 }, cond: { secoue: false }, conso: { bleu_methylene: 1 }, prod: { bleu_reduit: 1 }, ref: .3, delai: 12, danger: 1,
    fx: [F('virage', { cible: 'contenu', vers: 'incolore', duree: 12, delai: 12 })], obs: 'Au repos, le sucre prive le bleu de méthylène d’oxygène : la bouteille se décolore.' });
  reg('bleu_bouteille_ox', { si: { bleu_reduit: .05 }, cond: { secoue: true }, conso: { bleu_reduit: 1 }, prod: { bleu_methylene: 1 }, ref: .3, danger: 1,
    fx: [F('virage', { cible: 'contenu', vers: '#1a46c8', duree: 1.5 })], obs: 'On secoue : l’oxygène de l’air se dissout et le bleu revient. On recommence autant qu’on veut, tant qu’il reste du sucre.' });
  reg('bz', { si: { bromate: .1, malonique: .1, ferroine: .05 }, cond: { agite: true }, ref: .3, danger: 3,
    fx: [F('oscille', { couleurA: '#d8301c', couleurB: '#2a6fd8', periode: 22, duree: 300 })], obs: 'La solution passe du rouge au bleu et revient, encore et encore, comme un battement. Cette réaction « oscillante » a étonné les chimistes : on la croyait impossible.' });
  reg('luminol', { si: { luminol: .1, h2o2_3: .1, k3fe: .05 }, ref: .3, danger: 1, conso: { h2o2_3: .2 }, noir: true,
    fx: [F('lueur', { couleur: '#2f6bff', intensite: .9, duree: 25, volume: true })], obs: 'Une lueur bleue apparaît sans aucune chaleur : de l’énergie chimique transformée directement en lumière (chimiluminescence).' });
  reg('fluo_uv', { si: { fluoresceine: .05 }, cond: { uv: true }, ref: .3, noir: true,
    fx: [F('lueur', { couleur: '#b5ff20', intensite: .8, duree: 999, volume: true })], obs: 'Sous la lumière noire, la fluorescéine absorbe l’invisible et le réémet en vert vif : c’est de la fluorescence.' });
  reg('acide_sucre', { si: { h2so4: .2, sucre: .2 }, conso: { sucre: 1, h2so4: .3 }, prod: { carbone: 1.2 }, gaz: { vapeur: 1 }, ref: .4, dT: 80, danger: 3,
    fx: [F('virage', { cible: 'contenu', vers: '#0c0c0e', duree: 8 }), F('mousse', { couleur: '#101012', hauteur: 1, debordement: true, duree: 20, solide: true }), F('fumee', { couleur: '#e8e4dc', densite: .8, duree: 25, source: 'bouche', gaz: 'vapeur' }), F('chaleur', { dT: 80 })],
    obs: 'Le sucre jaunit, brunit, noircit : l’acide lui arrache son eau et ne laisse que du carbone, qui gonfle comme un serpent. Simulation uniquement : l’acide concentré est dangereux.' });
  reg('acide_eau', { si: { h2so4: .2, eau: .3 }, ref: .4, dT: 45, danger: 3,
    fx: [F('chaleur', { dT: 45 }), F('fumee', { couleur: '#f4f4f4', densite: .4, duree: 6, source: 'surface', gaz: 'vapeur' })],
    obs: 'L’acide concentré et l’eau chauffent beaucoup en se mélangeant. D’où la règle d’or : on verse toujours l’acide dans l’eau, jamais l’inverse.' });
  reg('eau_dans_acide', { si: { h2so4: .2, eau: .3 }, cond: { ordre: 'eau_dans_acide' }, ref: .4, danger: 3, priorite: 1,
    fx: [F('projection', { intensite: .8, couleur: 'contenu' }), F('fumee', { couleur: '#f4f4f4', densite: .7, duree: 8, source: 'bouche', gaz: 'vapeur' }), F('ebullition', { intensite: .9, duree: 3 })],
    obs: 'Si on verse l’eau sur l’acide, elle bout instantanément et projette de l’acide. Voilà pourquoi on fait le contraire.' });
  reg('permanganate_glycerol', { si: { kmno4: .2, glycerol: .2 }, conso: { kmno4: .6, glycerol: .4 }, prod: { mno2: .4 }, ref: .4, delai: 7, dT: 300, danger: 3,
    fx: [F('fumee', { couleur: '#e8e4f0', densite: .5, duree: 8, delai: 4, source: 'surface' }), F('flamme', { couleur: '#c07cff', taille: .6, duree: 8, delai: 7, source: 'surface' }), F('etincelles', { couleur: '#c07cff', densite: .5, duree: 6, delai: 7 }), F('lueur', { couleur: '#c07cff', intensite: .5, duree: 8, delai: 7 })],
    son: 'crepitement', obs: 'Rien… puis de la fumée, puis une flamme violette qui jaillit toute seule, sans allumette : la réaction chauffe tellement qu’elle s’enflamme. Simulation uniquement.' });
  reg('volcan_dichromate', { si: { dichromate: .3 }, cond: { flamme: true }, conso: { dichromate: 1 }, prod: { cr2o3: .6 }, gaz: { vapeur: 1 }, ref: .4, dT: 400, danger: 3,
    fx: [F('etincelles', { couleur: '#ff8a20', densite: .9, duree: 12, vitesse: .8 }), F('flamme', { couleur: '#ff6a10', taille: .4, duree: 12, source: 'surface' }), F('fumee', { couleur: '#6a6a60', densite: .6, duree: 18, source: 'surface' }), F('virage', { cible: 'solide', vers: '#3f7a3a', duree: 12 }), F('lueur', { couleur: '#ff8a20', intensite: .6, duree: 12 })],
    obs: 'Un tas orange s’embrase en son milieu, crache des étincelles et gonfle en un volcan de cendres vertes. Simulation uniquement : le produit de départ est cancérogène.' });
  reg('ours_chlorate', { si: { chlorate: .2, ours: .3 }, cond: { Tmin: 150 }, conso: { chlorate: 1, ours: 1 }, prod: { verre_fondu: .5 }, ref: .4, dT: 500, danger: 3,
    fx: [F('flamme', { couleur: '#b070ff', taille: .8, duree: 10, source: 'bouche' }), F('fumee', { couleur: '#f0ecf4', densite: .9, duree: 16, source: 'bouche' }), F('etincelles', { couleur: '#ffd0f0', densite: .4, duree: 6 }), F('lueur', { couleur: '#b070ff', intensite: .8, duree: 10 })],
    son: 'sifflement', obs: 'Le bonbon se met à « hurler » : le sucre brûle d’un coup en présence d’un oxydant, avec une flamme violette et un sifflement. Simulation uniquement.' });
  reg('fantome_blanc', { si: { hcl_conc: .2, nh3: .2 }, ref: .4, danger: 3,
    fx: [F('fumee', { couleur: '#f6f6f6', densite: .85, duree: 30, source: 'entre', gaz: 'fumee_blanche', nappe: true })],
    obs: 'Les vapeurs de deux flacons voisins se rencontrent dans l’air et forment un voile blanc : de minuscules grains de sel d’ammonium. Simulation uniquement : ces vapeurs sont irritantes.' });

  /* ---------- flammes ---------- */
  var SELS = { sodium: 'Na', potassium: 'K', lithium: 'Li', calcium: 'Ca', strontium: 'Sr', baryum: 'Ba', cuivre: 'Cu' };
  var flam = function (id, sel, couleur, nom, obs, o) {
    var si = {}; si[sel] = .1;
    reg(id, Object.assign({ si: si, cond: { flamme: true }, ref: .2, danger: 1, fx: [F('flamme', { couleur: couleur, taille: .5, duree: 5, source: 'spatule', test: nom, sel: SELS[nom] })], obs: obs }, o || {}));
  };
  flam('flamme_sodium', 'sel', '#ffb400', 'sodium', 'Jaune-orangé intense : c’est le sodium. Tellement fort qu’il couvre les autres couleurs.');
  flam('flamme_potassium', 'kcl', '#b78cff', 'potassium', 'Lilas pâle : la couleur du potassium.');
  flam('flamme_lithium', 'licl', '#e0102a', 'lithium', 'Rouge carmin : le lithium, celui des piles.');
  flam('flamme_calcium', 'cacl2', '#ff6a1a', 'calcium', 'Orange brique : le calcium.');
  flam('flamme_strontium', 'srcl2', '#ff1020', 'strontium', 'Rouge vif : le strontium, celui des feux d’artifice rouges.');
  flam('flamme_baryum', 'bacl2', '#9ae626', 'baryum', 'Vert pomme : le baryum, celui des feux d’artifice verts.', { danger: 2 });
  flam('flamme_cuivre', 'cuso4', '#29e0b0', 'cuivre', 'Vert-bleu : le cuivre, celui des feux d’artifice turquoise.');
  reg('flamme_borate', { si: { ethanol: .2, acide_borique: .1 }, cond: { flamme: true }, conso: { ethanol: .3 }, ref: .4, danger: 2, fx: [F('flamme', { couleur: '#4cff6a', taille: .7, duree: 12, source: 'surface', sel: 'B' }), F('lueur', { couleur: '#4cff6a', intensite: .3, duree: 12 })], obs: 'L’alcool brûle en vert dès qu’on lui ajoute du bore.' });
  reg('ethanol_brule', { si: { ethanol: .2 }, cond: { flamme: true }, conso: { ethanol: .3 }, prod: {}, ref: .4, danger: 2, fx: [F('flamme', { couleur: '#7fb0ff', taille: .6, duree: 12, source: 'surface', translucide: true })], obs: 'L’alcool brûle avec une flamme bleue presque invisible en plein jour. Ses vapeurs s’enflamment bien avant le liquide.' });
  reg('hydrogene_pop', { si: {}, cond: { flamme: true, gazMin: { h2: .1 } }, ref: .5, danger: 2,
    fx: [F('explosion', { puissance: .4, couleur: '#ffb070', onde: true }), F('flamme', { couleur: '#ff9a40', taille: .7, duree: 1, source: 'bouche' })], son: 'pop', priorite: 1, consoGaz: { h2: 1 },
    obs: 'Un « pop » sec : l’hydrogène s’est combiné à l’oxygène de l’air en un éclair. C’est la méthode classique pour reconnaître ce gaz.' });
  reg('co2_eteint', { si: {}, cond: { bougie: true, gazMin: { co2: .3 } }, ref: .5, fx: [F('etouffe', { duree: 1 })], obs: 'La flamme s’éteint : le gaz carbonique, plus lourd que l’air, s’écoule comme un liquide invisible et la prive d’oxygène.' });

  /* ---------- eau, froid, cristaux, électrolyse ---------- */
  reg('electrolyse', { si: { eau: .5, na2so4: .1 }, cond: { courant: true }, gaz: { h2: .6, o2: .3 }, ref: .4, danger: 1,
    fx: [F('bulles', { gaz: 'h2', debit: .6, duree: 30, surface: 'electrode-cathode' }), F('bulles', { gaz: 'o2', debit: .3, duree: 30, surface: 'electrode-anode' })], obs: 'Le courant coupe les molécules d’eau : deux fois plus de bulles d’hydrogène d’un côté que de bulles d’oxygène de l’autre (H₂O = 2 H + 1 O).' });
  reg('ebullition_eau', { si: { eau: .3 }, cond: { Tmin: 99 }, ref: .4, danger: 1, fx: [F('ebullition', { intensite: .7, duree: 30 }), F('fumee', { couleur: '#ffffff', densite: .3, duree: 30, source: 'surface', gaz: 'vapeur' })], obs: 'L’eau bout à 100 °C : de grosses bulles de vapeur montent du fond.' });
  reg('acetate_cristal', { si: { acetate_sursat: .3 }, cond: { choc: true }, conso: { acetate_sursat: 1 }, prod: { cristaux: 1 }, ref: .4, dT: 15, fx: [F('cristaux', { couleur: '#f4f8ff', vitesse: .9, duree: 6, front: true }), F('chaleur', { dT: 15 })], obs: 'Un seul choc, et la solution fige en cristaux en quelques secondes en dégageant de la chaleur : c’est la « glace chaude ».' });
  reg('sel_evapore', { si: { sel: .3, eau_chaude: .3 }, cond: { long: true }, conso: { eau_chaude: .6 }, prod: { cristaux: .4 }, ref: .3, fx: [F('cristaux', { couleur: '#fdfdfb', cubes: true, duree: 40 })], obs: 'En s’évaporant, l’eau abandonne le sel, qui se range en petits cubes : ce sont de vrais cristaux.' });
  reg('sucre_evapore', { si: { sucre: .3, eau_chaude: .3 }, cond: { long: true }, conso: { eau_chaude: .6 }, prod: { cristaux: .4 }, ref: .3, fx: [F('cristaux', { couleur: '#fffdf6', duree: 40 })], obs: 'Le sucre cristallise en blocs translucides : c’est du sucre candi.' });
  reg('glace_sel', { si: { glace: .3, sel: .2 }, ref: .4, dT: -20, fx: [F('givre', { intensite: .7, duree: 30 }), F('chaleur', { dT: -20 })], obs: 'Le sel fait fondre la glace en volant de la chaleur : le mélange devient plus froid que de la glace seule, et le dehors du récipient givre.' });

  /* ---------- solutions, textures, diffusion ---------- */
  reg('lait_vinaigre', { si: { lait: .4, vinaigre: .2 }, cond: { Tmin: 45 }, conso: { lait: 1, vinaigre: .3 }, prod: { caseine: .6, eau: .6 }, ref: .4, danger: 1, fx: [F('precipite', { produit: 'caseine', naissance: 'grumeaux', vitesse: .5 }), F('virage', { cible: 'contenu', vers: '#e8f0d8', duree: 8 })], obs: 'Le lait chaud caille : l’acide fait coller les protéines (la caséine) en grumeaux blancs. Une fois égouttés et pressés, ils durcissent en plastique.' });
  reg('oobleck', { si: { maizena: .5, eau: .3 }, conso: { maizena: 1, eau: .6 }, prod: { oobleck: 1.6 }, ref: .4, fx: [F('texture', { fluide: 'non-newtonien', duree: 999 })], obs: 'Une pâte laiteuse qui coule si on la laisse tranquille et durcit sous le poing : les grains d’amidon se bloquent quand on les presse vite.' });
  reg('lait_magique', { si: { lait: .5, liquide_vaisselle: .05 }, ref: .4, fx: [F('diffusion', { couleurs: 'colorants', tourbillon: 1, duree: 30 })], obs: 'Le savon casse la tension du lait et pousse les colorants, qui se tordent en tourbillons jusqu’à ce que tout soit mélangé.' });
  reg('chou_rouge_info', { si: { chou_rouge: .1 }, ref: .3, fx: [], obs: 'Le jus de chou rouge change de couleur selon l’acidité : rose avec un acide, bleu-vert avec une base.' });
  reg('chromato', { si: { feutre: .1, eau: .2 }, cond: { papier: true }, ref: .4, fx: [F('migration', { duree: 40, bandes: ['#f2d21c', '#e0405a', '#2f6fd0'] })], obs: 'L’eau monte dans le papier et emporte les pigments plus ou moins vite : une encre noire cache en fait plusieurs couleurs.' });
  reg('encre_citron', { si: { jus_citron_papier: .1 }, cond: { sec: true }, ref: .4, fx: [F('revele', { couleur: '#a2682a', duree: 12 })], obs: 'Le jus de citron est incolore, mais la chaleur le fait brunir plus vite que le papier : le message apparaît.' });

  /* ---------- mousse : les gaz piégés par le liquide vaisselle ---------- */
  L.moussant = function (c, evts) {
    var s = q(c, 'liquide_vaisselle'); if (s < .05) return;
    evts.forEach(function (e) {
      var b = e.fx.filter(function (f) { return f.type === 'bulles'; })[0]; if (!b) return;
      e.fx.push(F('mousse', { couleur: 'contenu', hauteur: clamp(b.debit * (.5 + s * 2.5), .2, 1), debordement: b.debit * s > .22, duree: b.duree + 15, gaz: b.gaz }));
      e.obs += ' Le liquide vaisselle piège le gaz dans des bulles : ça mousse.';
    });
  };

  /* ---------- moteur ---------- */
  function copie(c) { return { T: c.T == null ? 20 : c.T, items: Object.assign({}, c.items), gaz: Object.assign({}, c.gaz), pression: c.pression || 0, marques: Object.assign({}, c.marques) }; }
  function condOk(r, c, ctx) {
    var k = r.cond || {};
    for (var n in k) {
      var v = k[n];
      if (n === 'Tmin') { if (c.T < v) return false; }
      else if (n === 'Tmax') { if (c.T > v) return false; }
      else if (n === 'pressionMin') { if (c.pression < v) return false; }
      else if (n === 'gazMin') { for (var id in v) if ((c.gaz[id] || 0) < v[id]) return false; }
      else if (v === true) { if (!ctx[n]) return false; }
      else if (v === false) { if (ctx[n]) return false; }
      else if (ctx[n] !== v) return false;
    }
    return true;
  }
  L.reagir = function (contenu, ctx) {
    ctx = ctx || {};
    var c = copie(contenu), evts = [];
    for (var pass = 0; pass < 6; pass++) {
      var fait = false;
      REGLES.slice().sort(function (a, b) { return (b.priorite || 0) - (a.priorite || 0); }).forEach(function (r) {
        var ok = condOk(r, c, ctx);
        for (var id in r.si) if (q(c, id) < r.si[id]) ok = false;
        if (r.id === 'acide_eau' && ctx.ordre === 'eau_dans_acide') ok = false;
        if (r.sans) r.sans.forEach(function (x) { if (q(c, x) > .05) ok = false; });
        if (r.sansCtx) for (var sk in r.sansCtx) if (ctx[sk] === r.sansCtx[sk]) ok = false;
        var consume = r.conso && Object.keys(r.conso).length || r.consoGaz;
        if (!ok) { delete c.marques[r.id]; return; }
        if (!consume) { if (c.marques[r.id]) return; c.marques[r.id] = 1; }
        var xi = 40;
        for (var a in r.conso) xi = Math.min(xi, q(c, a) / r.conso[a]);
        for (var gz in r.consoGaz) xi = Math.min(xi, (c.gaz[gz] || 0) / r.consoGaz[gz]);
        if (!consume) { xi = 1; for (var s in r.si) xi = Math.min(xi, q(c, s) / Math.max(.2, r.si[s] * 3)); }
        if (xi > 40) xi = 40; if (xi <= .01) return;
        for (var a2 in r.conso) c.items[a2] = Math.max(0, q(c, a2) - r.conso[a2] * xi);
        for (var g2 in r.consoGaz) c.gaz[g2] = Math.max(0, (c.gaz[g2] || 0) - r.consoGaz[g2] * xi);
        for (var p in r.prod) c.items[p] = q(c, p) + r.prod[p] * xi;
        for (var gg in r.gaz) { if (ctx.ferme || ctx.captif || gg !== 'vapeur') c.gaz[gg] = (c.gaz[gg] || 0) + r.gaz[gg] * xi * (ctx.ferme ? 1 : .6); if (ctx.ferme === 'bouchon') c.pression += r.gaz[gg] * xi; }
        if (r.dT) c.T += r.dT * xi;
        var f = clamp(xi / (r.ref || .5), .15, 1);
        var ev = { regle: r.id, t: r.delai || 0, xi: xi, danger: r.danger, son: r.son || null, obs: r.obs || '', noir: !!r.noir,
          fx: (r.fx || []).map(function (e) { var o = Object.assign({}, e); ['debit', 'intensite', 'densite', 'puissance', 'taille', 'hauteur', 'volume'].forEach(function (k) { if (typeof o[k] === 'number') o[k] = Math.round(o[k] * f * 1000) / 1000; }); return o; }) };
        if (r.id === 'bouchon_saute') { c.pression = 0; for (var gk in c.gaz) c.gaz[gk] *= .3; }
        evts.push(ev);
        fait = true;
      });
      if (!fait) break;
    }
    L.moussant(c, evts);
    return { contenu: c, evenements: evts };
  };

  /* Les gaz légers s'échappent d'un récipient ouvert ; le gaz carbonique, plus lourd, s'attarde. */
  L.dissiper = function (c, dt, ctx) {
    var k = { h2: .5, o2: .12, vapeur: .4, co2: .015, no2: .05, fumee_blanche: .08 };
    if (ctx && (ctx.ferme)) return c;
    for (var id in c.gaz) c.gaz[id] = Math.max(0, c.gaz[id] * Math.exp(-(k[id] || .1) * dt));
    c.pression = Math.max(0, c.pression - dt * .5);
    c.T += (20 - c.T) * (1 - Math.exp(-dt / 90));
    return c;
  };

  /* ---------- pH, couleurs, couches ---------- */
  var liquides = function (c) { var v = 0; for (var id in c.items) { var r = R[id]; if (r && (r.etat === 'liquide' || r.etat === 'pate')) v += c.items[id]; } return v; };
  L.ph = function (c) {
    var V = Math.max(.001, liquides(c)), net = 0;
    for (var id in c.items) { var r = R[id]; if (r && r.acide && (r.etat === 'liquide' || (r.etat === 'poudre' && q(c, 'eau') + q(c, 'eau_chaude') > .1))) net += r.acide * c.items[id]; }
    var n = net / V * .5, h = (n + Math.sqrt(n * n + 4e-14)) / 2; return clamp(-Math.log(h) / Math.LN10, 0, 14);
  };
  function hex(h) { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
  function toHex(a) { return '#' + a.map(function (v) { v = Math.round(clamp(v, 0, 255)); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function interp(table, x) {
    if (x <= table[0][0]) return hex(table[0][1]); var i = 1;
    while (i < table.length && table[i][0] < x) i++; if (i >= table.length) return hex(table[table.length - 1][1]);
    var a = table[i - 1], b = table[i], t = (x - a[0]) / (b[0] - a[0]), ca = hex(a[1]), cb = hex(b[1]);
    return [0, 1, 2].map(function (k) { return ca[k] + (cb[k] - ca[k]) * t; });
  }
  var INDIC = {
    bbt: [[5.8, '#f2d21c'], [6.4, '#f2d21c'], [7, '#4fae6a'], [7.6, '#2a6fd8'], [14, '#2a6fd8']],
    phenol: [[8, '#f6fbff'], [9, '#ec5a9a'], [13, '#d0207a'], [14.1, '#d0207a']],
    orange_methyle: [[3, '#e0301c'], [3.8, '#f08a22'], [4.5, '#f4c418'], [14, '#f4c418']],
    universel: [[1, '#e0201c'], [3, '#f08a22'], [5, '#f4d418'], [7, '#4fae6a'], [9, '#2a8fd0'], [11, '#4a3aa8'], [13, '#7a2a98']],
    chou_rouge: [[1, '#e0306a'], [3, '#e85a96'], [5, '#a0509e'], [7, '#6a4aa8'], [8.5, '#3a64c0'], [10, '#2f9fa8'], [11.5, '#3aa860'], [13, '#d8d040']]
  };
  L.INDICATEURS = INDIC;
  var SOLUBLE = { cuso4: 1, sel: 1, sucre: 1, kcl: 1, licl: 1, cacl2: 1, srcl2: 1, bacl2: 1, agno3: 1, pb_no3: 1, ki: 1, kmno4: 1, na2co3: 1, bicarbonate: .4, acide_borique: .5, glucose: 1, malonique: 1, bromate: 1, nitrate_amm: 1, na2so4: 1, k3fe: 1, chlorate: .6 };
  L.aspect = function (c, opt) {
    opt = opt || {};
    var ph = L.ph(c), V = Math.max(.001, opt.liquides ? opt.liquides.reduce(function (t, k) { return t + q(c, k); }, 0) : liquides(c)), sol = [1, 1, 1], trouble = 0, solides = [], gaz = [], dissous = 0;
    for (var id in c.items) {
      var qq = c.items[id]; if (qq < .01) continue; var r = R[id]; if (!r) continue;
      if (r.etat === 'liquide' || r.etat === 'pate') {
        if (opt.liquides && opt.liquides.indexOf(id) < 0) continue;
        var w = Math.min(3, (qq / V) * r.teinte * 14), col = INDIC[id] ? interp(INDIC[id], ph) : hex(r.couleur);
        if (INDIC[id]) w = id === 'phenol' ? (ph > 8.2 ? Math.min(1.2, (qq / V) * 40) : 0) : Math.min(1.2, (qq / V) * r.teinte * 14);
        for (var k = 0; k < 3; k++) sol[k] *= Math.pow(Math.max(.02, col[k] / 255), w);
        trouble += r.trouble * qq / V * .6;
      } else if (r.etat === 'poudre' || r.etat === 'solide' || r.etat === 'metal') {
        var diss = 0;
        if (SOLUBLE[id] && V > .1 && !opt.sansSolutes) { diss = Math.min(qq, Math.max(0, V * .4 - dissous) * SOLUBLE[id]); dissous += diss; }
        if (diss > 0 && r.teinte > 0) { var cc = hex(r.couleur), ww = Math.min(3, diss / V * r.teinte * 14); for (var m = 0; m < 3; m++) sol[m] *= Math.pow(Math.max(.02, cc[m] / 255), ww); }
        if (qq - diss > .02) solides.push({ id: id, dose: qq - diss, couleur: r.couleur, trouble: r.trouble, etat: r.etat });
      }
    }
    for (var gid in c.gaz) if (c.gaz[gid] > .02) gaz.push({ id: gid, dose: c.gaz[gid], couleur: R[gid] ? R[gid].couleur : '#ffffff' });
    return { couleur: toHex(sol.map(function (v) { return v * 255; })), trouble: clamp(trouble, 0, 1), ph: Math.round(ph * 10) / 10, liquide: V, solides: solides, gaz: gaz, T: c.T };
  };
  /* Couches : sans agitation, les liquides non miscibles ou très différents se superposent selon leur densité. */
  L.couches = function (c, agite) {
    var out = [];
    for (var id in c.items) { var r = R[id]; if (r && (r.etat === 'liquide' || r.etat === 'pate') && c.items[id] > .02) out.push({ id: id, dose: c.items[id], dens: r.dens, couleur: r.couleur, miscible: id !== 'huile' }); }
    if (agite) {
      var m = [], h = out.filter(function (o) { return !o.miscible; }); var aq = out.filter(function (o) { return o.miscible; });
      if (aq.length) m.push({ id: 'melange', dose: aq.reduce(function (s, o) { return s + o.dose; }, 0), dens: aq.reduce(function (s, o) { return s + o.dens * o.dose; }, 0) / aq.reduce(function (s, o) { return s + o.dose; }, 0) });
      out = m.concat(h);
    }
    return out.sort(function (a, b) { return b.dens - a.dens; });
  };
})(typeof window !== 'undefined' ? window : globalThis);
