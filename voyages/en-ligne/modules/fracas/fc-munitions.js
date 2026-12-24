/* Fracas · les munitions et leurs fusions. Sans DOM.
   Une munition est une somme de PROPRIÉTÉS ; une fusion additionne celles des deux boules, puis applique quelques lois
   (la mèche retarde, la grappe multiplie, la fiole répand plus large, le grand froid fige l'eau…). Rien n'est codé paire par paire,
   sauf les noms, les ratés et une poignée d'effets que l'addition seule ne donnerait pas.
   Propriétés (toutes facultatives) :
     doux (le choc de la boule n'abîme presque pas) ; vent { elan N·s dans le sens du tir, force m/s, rayon, portee, dure, chaud, monte, tourne }
     masse kg, rayon m, rebond, frottement, trainee (freinage de l'air), portance (part du poids annulée), alourdit (masse prise au choc)
     explose { force m/s, rayon m }  meche s (l'effet attend)  verse { substance: particules }
     feu 0..1, froid 0..1, elec s de courant, rayonEffet m, colle, savon, aimant { force, portee }, eclats, vent { force, rayon, dure }
     grappe n (se sépare en vol), rebonds n (l'effet se répète à chaque rebond), fragile (l'effet part au premier choc et la boule disparaît), chaleurLongue s, bati (type d'objet posé à l'arrivée) */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {};

  var BASE = {
    boule:    { nom: 'La Boule', caractere: 'toute simple, et fière de l’être', matiere: 'caoutchouc', effet: 'Elle cogne. C’est déjà bien.', masse: 1.6, rayon: .21, rebond: .3, frottement: .6 },
    enclume:  { nom: 'L’Enclume', caractere: 'grognon', matiere: 'metal', effet: 'Très lourde : elle passe, elle ne contourne pas.', masse: 7.5, rayon: .25, rebond: .05, frottement: .8 },
    plume:    { nom: 'La Plume', caractere: 'snob', matiere: 'plume', effet: 'Légère : elle plane et se laisse porter par le vent.', masse: .16, rayon: .2, rebond: .45, frottement: .4, trainee: .55, portance: .55, doux: 1 },
    bombe:    { nom: 'La Bombe', caractere: 'furieuse', matiere: 'metal', effet: 'Explose au premier contact.', masse: 1.6, rayon: .22, rebond: .1, frottement: .6, explose: { force: 9, rayon: 1.8 }, fragile: 1 },
    braise:   { nom: 'La Braise', caractere: 'surexcitée', matiere: 'pierre', effet: 'Met le feu à ce qui brûle, fait fondre le reste.', masse: 1.1, rayon: .2, rebond: .2, frottement: .7, feu: 1, rayonEffet: .7, chaleurLongue: 7 },
    rebond:   { nom: 'Le Ressort', caractere: 'hilare', matiere: 'caoutchouc', effet: 'Rebondit partout, longtemps.', masse: .8, rayon: .2, rebond: .97, frottement: .25, rebonds: 5 },
    grappe:   { nom: 'La Grappe', caractere: 'trois complices', matiere: 'metal', effet: 'Se sépare en trois en plein vol.', masse: 1.8, rayon: .24, rebond: .4, frottement: .5, grappe: 3 },
    neige:    { nom: 'La Boule de neige', caractere: 'frileuse', matiere: 'neige', effet: 'Givre ce qu’elle touche, fige l’eau.', masse: .9, rayon: .23, rebond: .05, frottement: .5, froid: 1, rayonEffet: 1.05, verse: { neige: 10 }, fragile: 1, doux: 1 },
    eau:      { nom: 'Le Ballon d’eau', caractere: 'tremblotant', matiere: 'baudruche', effet: 'Éclate et mouille tout.', masse: 1.5, rayon: .25, rebond: .1, frottement: .4, verse: { eau: 34 }, fragile: 1, doux: 1 },
    colle:    { nom: 'La Gluante', caractere: 'affectueuse', matiere: 'gelee', effet: 'S’attache à la première venue, et attache les voisins.', masse: 1, rayon: .22, rebond: 0, frottement: 1.6, colle: 1, rayonEffet: .75 },
    retard:   { nom: 'Le Réveil', caractere: 'stressé', matiere: 'metal', effet: 'Explose trois secondes après s’être posé.', masse: 1.5, rayon: .22, rebond: .25, frottement: .8, meche: 3, explose: { force: 9.5, rayon: 1.9 } },
    aimant:   { nom: 'L’Aimant', caractere: 'amoureux', matiere: 'metal', effet: 'File vers le métal, s’y colle et l’attire.', masse: 2.2, rayon: .22, rebond: .05, frottement: .7, aimant: { force: 150, portee: 2.6 } },
    foudre:   { nom: 'La Décoiffée', caractere: 'sous tension', matiere: 'metal', effet: 'Décharge du courant dans le métal et l’eau.', masse: .9, rayon: .2, rebond: .3, frottement: .5, elec: 6, rayonEffet: .9, fragile: 1 },
    huile:    { nom: 'Le Bidon', caractere: 'louche', matiere: 'plastique', effet: 'Répand de l’huile : ça glisse, et ça brûle.', masse: 1.3, rayon: .23, rebond: .05, frottement: .3, verse: { huile: 26 }, fragile: 1, doux: 1 },
    mousse:   { nom: 'La Savonnette', caractere: 'béate', matiere: 'savon', effet: 'Mousse, amortit, étouffe le feu, décolle la colle.', masse: .7, rayon: .23, rebond: .15, frottement: .15, savon: 1, verse: { mousse: 48 }, fragile: 1, doux: 1 },
    sable:    { nom: 'La Dormeuse', caractere: 'assoupie', matiere: 'sable', effet: 'Éclate en sable : pèse, étouffe, comble.', masse: 2.8, rayon: .25, rebond: 0, frottement: .9, verse: { sable: 30 }, fragile: 1 },
    verre:    { nom: 'La Panique', caractere: 'elle va casser, elle le sait', matiere: 'verre', effet: 'Se brise en éclats qui coupent les cordes et crèvent les ballons.', masse: .9, rayon: .22, rebond: .1, frottement: .3, eclats: 1, rayonEffet: .9, fragile: 1 },
    souffle:  { nom: 'Le Soufflet', caractere: 'poumons d’acier, zéro tact', matiere: 'tissu', effet: 'Un grand coup de vent, droit devant. Ne casse rien.', masse: .6, rayon: .23, rebond: .05, frottement: .6, vent: { elan: 35, force: 13, rayon: .8, portee: 2.4, dure: .5 }, fragile: 1, doux: 1 }
  };
  var ORDRE = Object.keys(BASE);

  /* ceux qui ne se mélangent pas : les deux boules sont rendues, avec un mot */
  var RATES = {
    'braise+neige': 'Elles se sont regardées, elles ont fondu en larmes. Reprends-les.',
    'eau+huile': 'L’huile est montée dessus, l’eau a boudé dessous. Rien à faire.',
    'verre+verre': 'Elles ont voulu trinquer. On a retrouvé deux boules et une excuse.',
    'aimant+aimant': 'Pôle nord contre pôle nord : elles refusent de se parler.',
    'boule+boule': 'Ça donne une boule. Et une boule. Tu les reprends.',
    'mousse+verre': 'La Savonnette a tout lavé, la Panique a glissé. Personne n’est blessé.',
    'plume+sable': 'Le sable s’est endormi sur la plume. On les a séparés sans bruit.'
  };

  /* noms, caractères et phrases des fusions remarquables ; `plus` ajoute ce que l'addition ne donne pas */
  var NOMMEES = {
    'colle+retard':   { nom: 'La Pot-de-colle', caractere: 'collante, à retardement', effet: 'S’accroche, compte jusqu’à trois, et boum.' },
    'bombe+colle':    { nom: 'La Ventouse', caractere: 'collante et susceptible', effet: 'Se colle, laisse une seconde, explose.', plus: { meche: 1 } },
    'neige+foudre':   { nom: 'Le Blizzard', caractere: 'neige électrique', effet: 'Fige et foudroie du même coup.' },
    'braise+huile':   { nom: 'Le Flambé', caractere: 'huile en feu', effet: 'Un ballon d’huile déjà allumé : une nappe de flammes.' },
    'grappe+neige':   { nom: 'Les Glaçons', caractere: 'trois frileux', effet: 'Trois boules de givre pour trois endroits.' },
    'bombe+aimant':   { nom: 'L’Amour vache', caractere: 'aimant explosif', effet: 'Trouve le métal tout seul, s’y colle, explose.', plus: { meche: .7 } },
    'colle+mousse':   { nom: 'Le Soufflé', caractere: 'mousse qui colle et qui gonfle', effet: 'Une montagne de mousse qui retient tout.', plus: { verse: { mousse: 60 }, colle: 1 } },
    'plume+grappe':   { nom: 'La Tornade', caractere: 'tourbillon de plumes', effet: 'Un tourbillon qui soulève tout ce qui est léger.', plus: { grappe: 0, vent: { force: 13, rayon: 2.6, dure: 4, tourne: 1 }, fragile: 1 } },
    'braise+foudre':  { nom: 'Le Petit Soleil', caractere: 'mégalomane', effet: 'Se pose et rayonne : tout sèche, fond ou s’allume.', plus: { fragile: 0, soleil: 1, chaleurLongue: 7, rayonEffet: 2.4, elec: 4 } },
    'bombe+braise':   { nom: 'Le Dragon', caractere: 'enrhumé', effet: 'Explose en flammes.', plus: { rayonEffet: 1.7 } },
    'braise+eau':     { nom: 'La Cocotte', caractere: 'sous pression', effet: 'Lâche un geyser de vapeur qui pousse et soulève.', plus: { feu: 0, verse: { eau: 0, vapeur: 70 }, vent: { force: 18, rayon: 1.5, dure: .5, monte: 1 }, fragile: 1 } },
    'neige+eau':      { nom: 'Le Gros Glaçon', caractere: 'glissant', effet: 'Un bloc de glace lourd qui glisse, puis fond.', plus: { matiere: 'glace', fragile: 0, froid: 1, masse: 3.4, rayon: .3, frottement: .02, rebond: .15, verse: { eau: 0, neige: 0 } } },
    'eau+foudre':     { nom: 'La Méduse', caractere: 'électrisante', effet: 'Une flaque sous tension.' },
    'eau+sable':      { nom: 'Le Pâté', caractere: 'architecte', effet: 'Là où il tombe, un pâté de sable bien solide.', plus: { verse: { eau: 6, sable: 0 }, bati: 'tas-sable', fragile: 1 } },
    'eau+mousse':     { nom: 'Le Bain moussant', caractere: 'détendu', effet: 'De la mousse partout, jusqu’aux genoux.', plus: { verse: { eau: 8, mousse: 110 } } },
    'eau+colle':      { nom: 'Le Slime', caractere: 'envahissant', effet: 'Une flaque de colle : plus rien ne décolle.', plus: { verse: { eau: 6, colle: 26 }, fragile: 1 } },
    'aimant+foudre':  { nom: 'Le Coup de foudre', caractere: 'électroaimant', effet: 'Attire tout le métal à la ronde pendant six secondes.', plus: { aimant: { force: 210, portee: 4.4 }, fragile: 0 } },
    'enclume+plume':  { nom: 'Le Kilo de plumes', caractere: 'ambigu', effet: 'Vole comme une plume, tombe comme une enclume.', plus: { masse: .2, trainee: .3, portance: .6, alourdit: 9, rebond: .05 } },
    'enclume+rebond': { nom: 'Le Kangourou', caractere: 'poids lourd', effet: 'Lourd ET bondissant. Pardon d’avance.', plus: { rebond: .85, masse: 5.5 } },
    'bombe+rebond':   { nom: 'La Pétarade', caractere: 'boum, boum, boum', effet: 'Une petite explosion à chaque rebond.', plus: { fragile: 0, rebonds: 4, explose: { force: 6, rayon: 1.3 } } },
    'bombe+grappe':   { nom: 'Le Chapelet', caractere: 'trois colères', effet: 'Trois bombes pour le prix de deux.' },
    'braise+grappe':  { nom: 'Les Escarbilles', caractere: 'trois départs de feu', effet: 'Trois braises, trois incendies.' },
    'grappe+eau':     { nom: 'L’Averse', caractere: 'trois gouttes', effet: 'Trois ballons d’eau, bien répartis.' },
    'braise+verre':   { nom: 'La Bouteille vexée', caractere: 'inflammable', effet: 'Se brise et s’étale en flammes.', plus: { verse: { flamme: 26 }, rayonEffet: 1.3, fragile: 1 } },
    'huile+verre':    { nom: 'La Fiole d’huile', caractere: 'sournoise', effet: 'Une énorme flaque d’huile.' },
    'neige+verre':    { nom: 'La Boule à neige', caractere: 'souvenir de vacances', effet: 'Se brise : tout gèle très loin autour.' },
    'eau+verre':      { nom: 'Le Bocal volant', caractere: 'généreux', effet: 'Deux fois plus d’eau, bien plus large.' },
    'braise+sable':   { nom: 'Le Souffleur de verre', caractere: 'en fusion', effet: 'Le sable fondu devient du verre brûlant, et coupant.', plus: { verse: { sable: 0 }, eclats: 1, masse: 2.6, feu: 1, fragile: 1, rayonEffet: 1.1 } },
    'plume+bombe':    { nom: 'Le Duvet piégé', caractere: 'faussement doux', effet: 'Plane très loin, puis explose.' },
    'plume+retard':   { nom: 'L’Oreiller surprise', caractere: 'patient', effet: 'Se pose en douceur, et réveille tout le monde.' },
    'plume+eau':      { nom: 'Le Nuage', caractere: 'mélancolique', effet: 'Flotte, puis pleut.', plus: { pluie: 1 } },
    'plume+braise':   { nom: 'Le Lampion', caractere: 'romantique', effet: 'Une flamme qui plane et se laisse souffler.' },
    'neige+retard':   { nom: 'Le Surgelé', caractere: 'à cuisson lente', effet: 'Trois secondes, puis tout gèle autour.' },
    'neige+bombe':    { nom: 'L’Avalanche', caractere: 'expansive', effet: 'Explose en givre.', plus: { rayonEffet: 2 } },
    'eau+retard':     { nom: 'La Fuite', caractere: 'imprévisible', effet: 'Attend, puis inonde.' },
    'eau+bombe':      { nom: 'La Bombe à eau', caractere: 'estivale', effet: 'Explose en trombes d’eau.', plus: { verse: { eau: 60 } } },
    'huile+foudre':   { nom: 'Le Court-circuit', caractere: 'mauvaise idée', effet: 'L’étincelle tombe dans l’huile. Tu devines.', plus: { feu: 1 } },
    'aimant+colle':   { nom: 'La Fusionnelle', caractere: 'très, très attachée', effet: 'Trouve le métal et ne le lâche plus jamais.' },
    'aimant+retard':  { nom: 'Le Rendez-vous', caractere: 'ponctuel', effet: 'Trouve le métal, attend trois secondes, explose.' },
    'aimant+grappe':  { nom: 'Les Prétendants', caractere: 'trois amoureux', effet: 'Trois aimants qui cherchent chacun leur métal.' },
    'aimant+neige':   { nom: 'Le Briseglace', caractere: 'froid et direct', effet: 'Trouve le métal et le rend cassant comme du verre.' },
    'enclume+bombe':  { nom: 'Le Boulet de démolition', caractere: 'sans discussion', effet: 'Lourd, puis explosif.', plus: { explose: { force: 12, rayon: 2.2 } } },
    'enclume+aimant': { nom: 'Le Lourdaud', caractere: 'collant de la ferraille', effet: 'Très lourd, et le métal vient avec.' },
    'foudre+retard':  { nom: 'Le Minuteur', caractere: 'électricien', effet: 'Attend, puis envoie le courant très longtemps.', plus: { elec: 12 } },
    'foudre+grappe':  { nom: 'Les Trois Décoiffées', caractere: 'triphasées', effet: 'Trois décharges.' },
    'colle+grappe':   { nom: 'Les Inséparables', caractere: 'trois câlins', effet: 'Trois gluantes d’un coup.' },
    'colle+plume':    { nom: 'Le Goudron et les plumes', caractere: 'susceptible', effet: 'Se colle et allège ce qu’elle touche.', plus: { allege: .75 } },
    'colle+sable':    { nom: 'Le Mortier', caractere: 'maçon', effet: 'Se colle et pèse, pèse, pèse.', plus: { verse: { sable: 0 }, alourdit: 14, fragile: 0 } },
    'mousse+huile':   { nom: 'La Patinoire', caractere: 'gracieuse', effet: 'Plus rien ne tient debout.', plus: { verse: { mousse: 0, huile: 22, savon: 24 } } },
    'mousse+bombe':   { nom: 'Le Champagne', caractere: 'festif', effet: 'Explose en mousse : ça pousse, sans rien casser.', plus: { explose: { force: 8, rayon: 2.1, doux: 1 } } },
    'rebond+colle':   { nom: 'L’Indécis', caractere: 'je colle, je colle pas', effet: 'Rebondit deux fois, puis s’attache.', plus: { rebond: .8, colleApres: 2 } },
    'rebond+foudre':  { nom: 'Le Flipper', caractere: 'survolté', effet: 'Une décharge à chaque rebond.' },
    'rebond+braise':  { nom: 'Le Feu follet', caractere: 'espiègle', effet: 'Allume un feu à chaque rebond.' },
    'bombe+retard':   { nom: 'Le Gros Réveil', caractere: 'retentissant', effet: 'Trois secondes, puis une explosion énorme.', plus: { fragile: 0, meche: 3, explose: { force: 14, rayon: 2.8 } } },
    'bombe+sable':    { nom: 'La Tempête', caractere: 'du désert', effet: 'Explose en sable et étouffe tout.' },
    'bombe+verre':    { nom: 'La Coupante', caractere: 'à ne pas embrasser', effet: 'Explose en éclats dans un grand rayon.', plus: { rayonEffet: 2.2 } },
    'bombe+huile':    { nom: 'La Friture', caractere: 'grésillante', effet: 'Explose, arrose d’huile, et l’allume.', plus: { feu: 1 } },
    'braise+souffle': { nom: 'Le Sirocco', caractere: 'haleine de dragon', effet: 'Un vent brûlant : tout fond, sèche et s’envole.', plus: { feu: 0, chaleurLongue: 0, vent: { elan: 30, force: 11, rayon: .95, portee: 3, dure: 4, chaud: 1 } } },
    'neige+souffle':  { nom: 'La Bise', caractere: 'glaciale', effet: 'Un vent givrant : ce qu’elle pousse gèle en chemin.', plus: { rayonEffet: 1.5 } },
    'eau+souffle':    { nom: 'Les Embruns', caractere: 'vivifiants', effet: 'L’eau part loin devant, comme une lance d’incendie.', plus: { verse: { eau: 50 } } },
    'huile+souffle':  { nom: 'Le Postillon', caractere: 'mal élevé', effet: 'Arrose d’huile tout ce qui est devant.' },
    'sable+souffle':  { nom: 'Le Simoun', caractere: 'du désert, lui aussi', effet: 'Une gifle de sable, droit devant.' },
    'mousse+souffle': { nom: 'Le Canon à mousse', caractere: 'fin de soirée', effet: 'Un tapis de mousse, loin devant.', plus: { verse: { mousse: 60 } } },
    'plume+souffle':  { nom: 'Le Courant d’air', caractere: 'sournois', effet: 'Plane, puis pousse très loin.', plus: { vent: { elan: 30, force: 13, rayon: .9, portee: 4.5, dure: 1.2 } } },
    'bombe+souffle':  { nom: 'Le Coup de grisou', caractere: 'explosif, surtout devant', effet: 'Explose, et pousse tout du même côté.', plus: { vent: { elan: 75, force: 20, rayon: 1.2, portee: 3, dure: .3 } } },
    'enclume+souffle': { nom: 'Le Taureau', caractere: 'tête baissée', effet: 'Lourd, et l’air arrive avec.' },
    'colle+souffle':  { nom: 'Le Bec', caractere: 'collé, il souffle encore', effet: 'Se colle, puis souffle là où il regarde.', plus: { vent: { elan: 45, force: 13, rayon: .8, portee: 2.6, dure: 2.5 } } },
    'foudre+souffle': { nom: 'L’Ionisé', caractere: 'air électrique', effet: 'Pousse, et électrise ce qu’il pousse.', plus: { rayonEffet: 1.4 } },
    'souffle+souffle': { nom: 'L’Ouragan', caractere: 'il a pris son souffle', effet: 'Le même coup de vent, en deux fois plus grand.', plus: { vent: { elan: 80, force: 18, rayon: 1.3, portee: 3.6, dure: .6 } } },
    'bombe+foudre':   { nom: 'L’Orage', caractere: 'de mauvaise humeur', effet: 'Explose et foudroie.' }
  };

  var EPITHETE = { boule: ['dodue', 'dodues'], enclume: ['de plomb', 'de plomb'], plume: ['planante', 'planantes'], bombe: ['explosive', 'explosives'], braise: ['brûlante', 'brûlantes'], rebond: ['bondissante', 'bondissantes'], neige: ['givrée', 'givrées'], eau: ['mouillée', 'mouillées'], colle: ['collante', 'collantes'], retard: ['à retardement', 'à retardement'], aimant: ['aimantée', 'aimantées'], foudre: ['électrique', 'électriques'], huile: ['huileuse', 'huileuses'], mousse: ['moussante', 'moussantes'], sable: ['ensablée', 'ensablées'], verre: ['fragile', 'fragiles'], souffle: ['essoufflée', 'essoufflées'] };
  var DOUBLES = { enclume: 'La Double Enclume', plume: 'L’Édredon', bombe: 'La Très Fâchée', braise: 'Le Brasier', rebond: 'Le Super Ressort', grappe: 'La Grappe de grappes', neige: 'Le Père Hiver', eau: 'La Bonbonne', colle: 'La Super Gluante', retard: 'La Grasse Matinée', foudre: 'La Haute Tension', huile: 'La Marée noire', mousse: 'Le Grand Bain', sable: 'La Dune' };

  function cle(a, b) { var i = ORDRE.indexOf(a), j = ORDRE.indexOf(b); if (i < 0 || j < 0) return null; return a + '+' + b; }
  function chercher(table, a, b) { return table[a + '+' + b] || table[b + '+' + a] || null; }

  /* les deux ordres d'écriture d'une fusion désignent la même munition : l'identité canonique suit l'ordre des bases */
  function canon(a, b) { if (ORDRE.indexOf(a) < 0 || ORDRE.indexOf(b) < 0) return null; return ORDRE.indexOf(a) <= ORDRE.indexOf(b) ? a + '+' + b : b + '+' + a; }

  function somme(a, b) {
    var A = BASE[a], B = BASE[b], double = a === b, f = {}, k;
    f.masse = double ? A.masse * 1.9 : (A.masse + B.masse) * .72; f.rayon = Math.min(.34, Math.max(A.rayon, B.rayon) * (double ? 1.28 : 1.12));
    f.rebond = Math.max(A.rebond, B.rebond) * (a === 'rebond' || b === 'rebond' ? .92 : .8); f.frottement = (A.frottement + B.frottement) / 2;
    f.matiere = (A.fragile && !B.fragile) ? B.matiere : A.matiere;
    f.trainee = Math.max(A.trainee || 0, B.trainee || 0) * .8; f.portance = Math.max(A.portance || 0, B.portance || 0) * .85;
    ['feu', 'froid', 'elec', 'colle', 'savon', 'eclats', 'chaleurLongue', 'rayonEffet', 'rebonds', 'grappe', 'meche', 'fragile'].forEach(function (q) { var v = Math.max(A[q] || 0, B[q] || 0); if (double && (q === 'elec' || q === 'meche' || q === 'chaleurLongue')) v *= 2; if (double && q === 'rayonEffet') v *= 1.6; if (double && v && q === 'grappe') v = 6; if (v) f[q] = v; });
    if (A.explose || B.explose) { var x = A.explose || B.explose; f.explose = { force: x.force * (double ? 1.45 : 1), rayon: x.rayon * (double ? 1.4 : 1) }; }
    if (A.vent || B.vent) { var ve = A.vent || B.vent; f.vent = {}; for (k in ve) f.vent[k] = ve[k]; } if (A.doux && B.doux) f.doux = 1;
    if (A.aimant || B.aimant) { var m = A.aimant || B.aimant; f.aimant = { force: m.force, portee: m.portee }; }
    f.verse = {}; [A, B].forEach(function (Q) { for (k in Q.verse || {}) f.verse[k] = (f.verse[k] || 0) + Q.verse[k]; });
    // la mèche retarde l'effet de l'autre ; une explosion à retardement se fait douce quand elle ne sert qu'à répandre
    if (f.meche && !double) { f.fragile = 0; var autre = a === 'retard' ? B : A; if (autre.verse || autre.froid || autre.elec || autre.feu) f.explose = { force: 5, rayon: 1.4 }; }
    if (f.colle && !f.meche && f.fragile) { f.fragile = 0; f.meche = .9; }       // collante : elle s'attache d'abord, l'effet suit
    if (f.aimant && f.fragile) { f.fragile = 0; f.meche = f.meche || .6; }        // aimantée : elle s'accroche d'abord
    if (a === 'rebond' || b === 'rebond') { f.fragile = 0; }                      // bondissante : l'effet se répète, plus petit
    if (a === 'verre' || b === 'verre') { f.fragile = f.meche ? 0 : 1; f.rayonEffet = Math.max(f.rayonEffet || 0, 1) * 1.45; for (k in f.verse) f.verse[k] = Math.round(f.verse[k] * 1.8); }
    if (f.explose && Object.keys(f.verse).length) f.rayonEffet = Math.max(f.rayonEffet || 0, 1.6);
    return f;
  }

  FC.munitions = {}; FC.munitionsBase = ORDRE.slice();
  ORDRE.forEach(function (id) { var m = { id: id }; for (var k in BASE[id]) m[k] = BASE[id][k]; FC.munitions[id] = m; });
  ORDRE.forEach(function (a, i) {
    ORDRE.slice(i).forEach(function (b) {
      var id = canon(a, b); if (chercher(RATES, a, b)) return;
      var m = somme(a, b), n = chercher(NOMMEES, a, b), k, s;
      if (n) { m.nom = n.nom; m.caractere = n.caractere; m.effet = n.effet; for (k in n.plus || {}) { if (k === 'verse') { for (s in n.plus.verse) { m.verse[s] = n.plus.verse[s]; if (!m.verse[s]) delete m.verse[s]; } } else m[k] = n.plus[k]; } }
      else if (a === b) { m.nom = DOUBLES[a] || 'Double ' + BASE[a].nom; m.caractere = BASE[a].caractere + ', en deux fois pire'; m.effet = BASE[a].effet + ' Mais en grand.'; }
      else if (a === 'grappe' || b === 'grappe') { var o = a === 'grappe' ? b : a; m.nom = 'Les Trois ' + EPITHETE[o][1].charAt(0).toUpperCase() + EPITHETE[o][1].slice(1); m.caractere = 'jamais l’une sans les autres'; m.effet = 'Trois petites boules ' + EPITHETE[o][1] + '.'; }
      else if (a === 'verre' || b === 'verre') { var v = a === 'verre' ? b : a; m.nom = 'La Fiole ' + EPITHETE[v][0]; m.caractere = 'à manipuler avec soin'; m.effet = BASE[v].effet + ' En plus large.'; }
      else { m.nom = 'La Boule ' + EPITHETE[a][0] + ' et ' + EPITHETE[b][0]; m.caractere = BASE[a].caractere + ', et ' + BASE[b].caractere; m.effet = BASE[a].effet + ' ' + BASE[b].effet; }
      m.id = id; m.fusion = [a, b]; m.remarquable = !!n; if (!Object.keys(m.verse).length) delete m.verse;
      ['trainee', 'portance', 'fragile', 'feu', 'grappe'].forEach(function (q) { if (!m[q]) delete m[q]; });
      FC.munitions[id] = m;
    });
  });

  /* fusion(a, b) → id de la munition, ou null si c'est un raté (FC.fusionRatee(a, b) dit pourquoi ; les deux boules sont rendues) */
  FC.fusion = function (a, b) { var id = canon(a, b); return id && FC.munitions[id] ? id : null; };
  FC.fusionRatee = function (a, b) { if (FC.fusion(a, b)) return null; return chercher(RATES, a, b) || 'Une fusion de fusion ? Le creuset a dit non, poliment.'; };
  /* accepte 'b+a' comme 'a+b' */
  FC.munition = function (id) { if (FC.munitions[id]) return FC.munitions[id]; var p = String(id).split('+'); return p.length === 2 ? FC.munitions[FC.fusion(p[0], p[1])] || null : null; };
  FC.fusionsRatees = RATES;
})();
