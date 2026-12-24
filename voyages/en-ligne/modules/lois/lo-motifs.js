/* L'Aquarium des lois minuscules · les graines du monde : des motifs authentiques, au format RLE.
   Les dessins et leurs histoires viennent des collections du Jeu de la vie (LifeWiki, collection d'exemples de copy.sh/life),
   qui reprennent les découvertes de leurs auteurs ; ceux des cousins sans auteur ont été trouvés par recherche
   automatique (soupes aléatoires, objets isolés puis mesurés). Périodes, vitesses et durées sont RE-MESURÉES par le moteur
   dans verif-automates.mjs : aucune n'est recopiée sans preuve.
   { id, nom, type, regle, auteur, an, periode, vitesse: [dx, dy] par période, c, duree, popFinale, phrase, rle } */
(function (LO) {
  'use strict';
  const L = [
    { id: 'bloc', nom: 'Bloc', type: 'stable', regle: 'B3/S23', auteur: 'John Conway', an: 1969, periode: 1, phrase: 'Quatre cellules qui ne bougent plus : chacune a trois voisines.', rle: '2o$2o!' },
    { id: 'ruche', nom: 'Ruche', type: 'stable', regle: 'B3/S23', auteur: 'John Conway', an: 1969, periode: 1, phrase: 'La forme immobile la plus fréquente après le bloc.', rle: 'b2ob$o2bo$b2o!' },
    { id: 'miche', nom: 'Miche', type: 'stable', regle: 'B3/S23', auteur: 'John Conway', an: 1970, periode: 1, phrase: 'Sept cellules en équilibre parfait.', rle: 'b2ob$o2bo$bobo$2bo!' },
    { id: 'barque', nom: 'Barque', type: 'stable', regle: 'B3/S23', auteur: 'John Conway', an: 1970, periode: 1, phrase: 'La seule forme immobile de cinq cellules.', rle: '2ob$obo$bo!' },
    { id: 'baquet', nom: 'Baquet', type: 'stable', regle: 'B3/S23', auteur: 'John Conway', an: 1970, periode: 1, phrase: 'Quatre cellules autour d’un trou.', rle: 'bob$obo$bo!' },
    { id: 'mare', nom: 'Mare', type: 'stable', regle: 'B3/S23', auteur: 'John Conway', an: 1970, periode: 1, phrase: 'Un anneau de huit cellules.', rle: 'b2ob$o2bo$o2bo$b2o!' },
    { id: 'clignotant', nom: 'Clignotant', type: 'oscillateur', regle: 'B3/S23', auteur: 'John Conway', an: 1969, periode: 2, phrase: 'Trois cellules qui basculent : debout, couché.', rle: '3o!' },
    { id: 'crapaud', nom: 'Crapaud', type: 'oscillateur', regle: 'B3/S23', auteur: 'Simon Norton', an: 1970, periode: 2, phrase: 'Il gonfle et dégonfle.', rle: 'b3o$3o!' },
    { id: 'balise', nom: 'Balise', type: 'oscillateur', regle: 'B3/S23', auteur: 'John Conway', an: 1970, periode: 2, phrase: 'Deux blocs dont les coins clignotent.', rle: '2o2b$o3b$3bo$2b2o!' },
    { id: 'horloge', nom: 'Horloge', type: 'oscillateur', regle: 'B3/S23', auteur: 'Simon Norton', an: 1970, periode: 2, phrase: 'Une petite aiguille qui tourne.', rle: '2bob$obob$bobo$bo!' },
    { id: 'pulsar', nom: 'Pulsar', type: 'oscillateur', regle: 'B3/S23', auteur: 'John Conway', an: 1970, periode: 3, phrase: 'Une fleur à quatre branches qui respire.', rle: '2b3o3b3o2b2$o4bobo4bo$o4bobo4bo$o4bobo4bo$2b3o3b3o2b2$2b3o3b3o2b$o4bobo4bo$o4bobo4bo$o4bobo4bo2$2b3o3b3o!' },
    { id: 'octogone', nom: 'Octogone', type: 'oscillateur', regle: 'B3/S23', auteur: 'Sol Goodman et Arthur Taber', an: 1971, periode: 5, phrase: 'Un anneau qui s’ouvre et se referme en cinq temps.', rle: '3b2o3b$2bo2bo2b$bo4bob$o6bo$o6bo$bo4bob$2bo2bo2b$3b2o!' },
    { id: 'unix', nom: 'Unix', type: 'oscillateur', regle: 'B3/S23', auteur: 'David Buckingham', an: 1976, periode: 6, phrase: 'Deux blocs qui grignotent une barge.', rle: 'b2o5b$b2o5b2$bo6b$obo5b$o2bo2b2o$4bob2o$2b2o!' },
    { id: 'huit', nom: 'Figure en huit', type: 'oscillateur', regle: 'B3/S23', auteur: 'Simon Norton', an: 1970, periode: 8, phrase: 'Deux carrés qui se repoussent.', rle: '2o4b$2obo2b$4bob$bo4b$2bob2o$4b2o!' },
    { id: 'culbuto', nom: 'Culbuto', type: 'oscillateur', regle: 'B3/S23', auteur: 'George Collins', an: 1970, periode: 14, phrase: 'Il se retourne toutes les sept générations.', rle: 'bo5bob$obo3bobo$o2bobo2bo$2bo3bo2b$2b2ob2o!' },
    { id: 'pentadecathlon', nom: 'Pentadécathlon', type: 'oscillateur', regle: 'B3/S23', auteur: 'John Conway', an: 1970, periode: 15, phrase: 'Dix cellules en ligne deviennent cette respiration lente.', rle: '2bo4bo2b$2ob4ob2o$2bo4bo!' },
    { id: 'navette', nom: 'Navette de la reine', type: 'oscillateur', regle: 'B3/S23', auteur: 'Bill Gosper', an: 1970, periode: 30, phrase: 'Une reine fait l’aller-retour entre deux blocs : le cœur du canon.', rle: '9bo12b$7bobo12b$6bobo13b$2o3bo2bo11b2o$2o4bobo11b2o$7bobo12b$9bo!' },
    { id: 'rondpoint', nom: 'Rond-point', type: 'oscillateur', regle: 'B3/S23', periode: 100, phrase: 'Un embouteillage qui tourne en rond pendant cent générations.', rle: '21b2o4b2o19b$21bobo2bobo19b$23bo2bo21b$22b2o2b2o20b$21b3o2b3o19b$23bo2bo21b$31bo16b$30bob2o14b$34bo13b$26bo3bo2bobo12b$26bo5bo2bo12b$26bo6b2o13b$9b2o37b$8bo2bo10b3o3b3o17b$7bobobo36b$6b3obo15bo21b$6b3o17bo21b$26bo21b$12b3o33b$2o2bo16b3o24b$o2b2o5bo5bo31b$b5o4bo5bo2bo5bo17bo2b2o$10bo5bo2bo5bo17b2o2bo$19bo5bo7b3o6b5ob$b5o6b3o33b$o2b2o16b3o7bo5bo10b$2o2bo26bo5bo4b5ob$31bo5bo5b2o2bo$43bo2b2o$33b3o12b$39b2o7b$38b3o7b$37bob2o7b$36bobo9b$20b3o13bo2bo8b$37b2o9b$13b2o4bo2bo25b$12bo2bo32b$12bobobo31b$13bo2bo31b$17bo30b$14bobo31b$21bo2bo23b$19b3o2b3o21b$20b2o2b2o22b$21bo2bo23b$19bobo2bobo21b$19b2o4b2o!' },
    { id: 'planeur', nom: 'Planeur', type: 'vaisseau', regle: 'B3/S23', auteur: 'Richard Guy', an: 1970, periode: 4, vitesse: [1,1], c: 'c/4', phrase: 'Cinq cellules qui glissent en diagonale, pour toujours.', rle: 'bob$2bo$3o!' },
    { id: 'leger', nom: 'Vaisseau léger', type: 'vaisseau', regle: 'B3/S23', auteur: 'John Conway', an: 1970, periode: 4, vitesse: [-2,0], c: 'c/2', phrase: 'Il file tout droit, deux fois plus vite que le planeur.', rle: 'bo2bo$o4b$o3bo$4o!' },
    { id: 'moyen', nom: 'Vaisseau moyen', type: 'vaisseau', regle: 'B3/S23', auteur: 'John Conway', an: 1970, periode: 4, vitesse: [-2,0], c: 'c/2', phrase: 'Le même, avec un ventre plus large.', rle: '3bo2b$bo3bo$o5b$o4bo$5o!' },
    { id: 'lourd', nom: 'Vaisseau lourd', type: 'vaisseau', regle: 'B3/S23', auteur: 'John Conway', an: 1970, periode: 4, vitesse: [-2,0], c: 'c/2', phrase: 'Le plus grand des trois vaisseaux de Conway.', rle: '3b2o2b$bo4bo$o6b$o5bo$6o!' },
    { id: 'tisserand', nom: 'Week-end', type: 'vaisseau', regle: 'B3/S23', auteur: 'David Eppstein', an: 2000, periode: 7, vitesse: [0,-2], c: '2c/7', phrase: 'Deux cases tous les sept temps : une allure rare.', rle: 'bo12bob$bo12bob$obo10bobo$bo12bob$bo12bob$2bo3b4o3bo2b$6b4o6b$2b4o4b4o2b2$4bo6bo4b$5b2o2b2o!' },
    { id: 'cuivre', nom: 'Tête de cuivre', type: 'vaisseau', regle: 'B3/S23', auteur: 'zdr (pseudonyme)', an: 2016, periode: 10, vitesse: [0,-1], c: 'c/10', phrase: 'Découvert en 2016 : lent, petit, et longtemps introuvable.', rle: 'b2o2b2o$3b2o$3b2o$obo2bobo$o6bo2$o6bo$b2o2b2o$2b4o2$3b2o$3b2o!' },
    { id: 'flaneur', nom: 'Flâneur', type: 'vaisseau', regle: 'B3/S23', auteur: 'Josh Ball', an: 2013, periode: 7, vitesse: [-1,0], c: 'c/7', phrase: 'Il avance d’une case tous les sept temps.', rle: 'b2o2bob2o$o2bo2b2o$bobo$2bo$8bo$6b3o$5bo$6bo$7b2o!' },
    { id: 'moteur', nom: 'Moteur de Schick', type: 'vaisseau', regle: 'B3/S23', auteur: 'Paul Schick', an: 1972, periode: 12, vitesse: [-6,0], c: 'c/2', phrase: 'Deux vaisseaux légers remorquent une traîne qui bat.', rle: 'bo2bo15b$o19b$o3bo15b$4o9b2o5b$6b3o5b2o4b$6b2ob2o6b3o$6b3o5b2o4b$4o9b2o5b$o3bo15b$o19b$bo2bo!' },
    { id: 'cerveau', nom: 'Cerveau', type: 'vaisseau', regle: 'B3/S23', auteur: 'David Bell', periode: 3, vitesse: [0,-1], c: 'c/3', phrase: 'Un grand vaisseau symétrique.', rle: 'b3o9b3ob$obob2o5b2obobo$obobo7bobobo$bob2ob2ob2ob2obob$5bobobobo5b$3bobobobobobo3b$2b2obobobobob2o2b$2b3o2bobo2b3o2b$2b2o2bo3bo2b2o2b$bo4b2ob2o4bob$bo13bo!' },
    { id: 'canon', nom: 'Canon de Gosper', type: 'canon', regle: 'B3/S23', auteur: 'Bill Gosper', an: 1970, periode: 30, phrase: 'Il tire un planeur toutes les trente générations, sans fin.', rle: '24bo11b$22bobo11b$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o14b$2o8bo3bob2o4bobo11b$10bo5bo7bo11b$11bo3bo20b$12b2o!' },
    { id: 'canon46', nom: 'Canon de période 46', type: 'canon', regle: 'B3/S23', auteur: 'Bill Gosper', an: 1971, periode: 46, phrase: 'Le deuxième canon connu.', rle: '25b2o5b2o$25b2o5b2o12$27b2ob2o2b$26bo5bob2$25bo7bo$25bo2bobo2bo$25b3o3b3o5$17bo16b$2o15b2o15b$2o16b2o14b$13b2o2b2o15b4$13b2o2b2o15b$2o16b2o7b2o5b$2o15b2o8b2o5b$17bo!' },
    { id: 'aspirateur', nom: 'Canon double', type: 'canon', regle: 'B3/S23', auteur: 'Dieter Leithner', an: 1997, periode: 46, phrase: 'Il tire deux planeurs à la fois, toutes les 46 générations.', rle: 'b2o23b2o21b$b2o23bo22b$24bobo22b$15b2o7b2o23b$2o13bobo31b$2o13bob2o30b$16b2o31b$16bo32b$44b2o3b$16bo27b2o3b$16b2o31b$2o13bob2o13bo3bo12b$2o13bobo13bo5bo7b2o2b$15b2o14bo13b2o2b$31b2o3bo12b$b2o30b3o13b$b2o46b$33b3o13b$31b2o3bo12b$31bo13b2o2b$31bo5bo7b2o2b$32bo3bo12b2$44b2o3b$44b2o3b5$37b2o10b$37bobo7b2o$39bo7b2o$37b3o9b$22bobo24b$21b3o25b$21b3o25b$21bo15b3o9b$25bobo11bo9b$21b2o4bo9bobo9b$16b2o4bo3b2o9b2o10b$15bobo6bo24b$15bo33b$14b2o!' },
    { id: 'simkin', nom: 'Canon de Simkin', type: 'canon', regle: 'B3/S23', auteur: 'Michael Simkin', an: 2015, periode: 120, phrase: 'Quatre blocs et deux petites forges : le plus petit canon connu à ce jour-là.', rle: '2o5b2o$2o5b2o2$4b2o$4b2o5$22b2ob2o$21bo5bo$21bo6bo2b2o$21b3o3bo3b2o$26bo4$20b2o$20bo$21b3o$23bo!' },
    { id: 'mangeur', nom: 'Mangeur', type: 'mangeur', regle: 'B3/S23', auteur: 'Bill Gosper', an: 1971, periode: 1, phrase: 'Il avale un planeur puis se reconstruit.', rle: '2o2b$obob$2bob$2b2o!' },
    { id: 'mangeur2', nom: 'Grand mangeur', type: 'mangeur', regle: 'B3/S23', auteur: 'David Buckingham', periode: 1, phrase: 'Il avale des planeurs venus de quatre chemins.', rle: '3bob2o$b3ob2o$o6b$b3ob2o$3bobob$3bobob$4bo!' },
    { id: 'miroir', nom: 'Miroir de Playle', type: 'mangeur', regle: 'B3/S23', auteur: 'Mike Playle', an: 2013, periode: 1, phrase: 'Il renvoie un planeur à angle droit et reste intact.', rle: '6b2o3b2o$6b2o2bob3o$10bo4bo$6b4ob2o2bo$6bo2bobobob2o$9bobobobo$10b2obobo$14bo2$2o$bo7b2o$bobo5b2o$2b2o7$12b2o$12bo$13b3o$15bo!' },
    { id: 'rpentomino', nom: 'R-pentomino', type: 'mathusalem', regle: 'B3/S23', auteur: 'John Conway', an: 1970, duree: 1103, popFinale: 116, phrase: 'Cinq cellules, et plus de mille générations d’agitation.', rle: 'b2o$2ob$bo!' },
    { id: 'gland', nom: 'Gland', type: 'mathusalem', regle: 'B3/S23', auteur: 'Charles Corderman', duree: 5206, popFinale: 633, phrase: 'Sept cellules qui deviennent une forêt.', rle: 'bo5b$3bo3b$2o2b3o!' },
    { id: 'diehard', nom: 'Dur à cuire', type: 'mathusalem', regle: 'B3/S23', duree: 130, popFinale: 0, phrase: 'Il résiste 130 générations, puis disparaît tout entier.', rle: '6bob$2o6b$bo3b3o!' },
    { id: 'tonnerre', nom: 'Oiseau-tonnerre', type: 'mathusalem', regle: 'B3/S23', duree: 243, popFinale: 46, phrase: 'Une petite croix qui fait grand bruit.', rle: '3o2$bob$bob$bo!' },
    { id: 'b7', nom: 'Heptomino B', type: 'mathusalem', regle: 'B3/S23', duree: 148, popFinale: 28, phrase: 'La brique turbulente de nombreux mécanismes.', rle: 'ob2o$3ob$bo!' },
    { id: 'semeur', nom: 'Semeur', type: 'sillage', regle: 'B3/S23', auteur: 'Bill Gosper', an: 1971, periode: 128, vitesse: [0,64], c: 'c/2', phrase: 'Le premier vaisseau qui laisse des débris derrière lui.', rle: 'b3o6bo5bo6b3ob$o2bo5b3o3b3o5bo2bo$3bo4b2obo3bob2o4bo3b$3bo19bo3b$3bo2bo13bo2bo3b$3bo2b2o11b2o2bo3b$2bo3b2o11b2o3bo!' },
    { id: 'rateau', nom: 'Râteau arrière', type: 'sillage', regle: 'B3/S23', auteur: 'Jason Summers', periode: 8, phrase: 'Il avance et tire des planeurs vers l’arrière.', rle: '5b3o11b3o5b$4bo3bo9bo3bo4b$3b2o4bo7bo4b2o3b$2bobob2ob2o5b2ob2obobo2b$b2obo4bob2ob2obo4bob2ob$o4bo3bo2bobo2bo3bo4bo$12bobo12b$2o7b2obobob2o7b2o$12bobo12b$6b3o9b3o6b$6bo3bo9bo6b$6bobo4b3o11b$12bo2bo4b2o5b$15bo11b$11bo3bo11b$11bo3bo11b$15bo11b$12bobo!' },
    { id: 'rateaugrand', nom: 'Râteau de l’espace', type: 'sillage', regle: 'B3/S23', auteur: 'Bill Gosper', an: 1971, periode: 20, phrase: 'Il lance un planeur vers l’avant toutes les vingt générations.', rle: '11b2o5b4o$9b2ob2o3bo3bo$9b4o8bo$10b2o5bo2bob2$8bo13b$7b2o8b2o3b$6bo9bo2bo2b$7b5o4bo2bo2b$8b4o3b2ob2o2b$11bo4b2o4b4$18b4o$o2bo13bo3bo$4bo16bo$o3bo12bo2bob$b4o!' },
    { id: 'arche', nom: 'Arche de Noé', type: 'sillage', regle: 'B3/S23', auteur: 'Charles Corderman', an: 1971, periode: 1344, phrase: 'Deux moteurs en diagonale sèment tout un monde.', rle: '10bobo2b$9bo5b$10bo2bob$12b3o6$bo13b$obo12b2$o2bo11b$2b2o11b$3bo!' },
    { id: 'envahisseur', nom: 'Envahisseur', type: 'sillage', regle: 'B3/S23', periode: 4, phrase: 'Il remplit le plan de rayures, à la vitesse la plus grande possible.', rle: '20b3o3b3o$19bobbo3bobbo$4o18bo3bo18b4o$o3bo17bo3bo17bo3bo$o8bo12bo3bo12bo8bo$bobbobboobbo25bobboobbobbo$6bo5bo7b3o3b3o7bo5bo$6bo5bo8bo5bo8bo5bo$6bo5bo8b7o8bo5bo$bobbobboobbobboo4bo7bo4boobbobboobbobbo$o8bo3boo4b11o4boo3bo8bo$o3bo9boo17boo9bo3bo$4o11b19o11b4o$16bobo11bobo$19b11o$19bo9bo$20b9o$24bo$20b3o3b3o$22bo3bo$$21b3ob3o$21b3ob3o$20bobooboobo$20b3o3b3o$21bo5bo!' },
    { id: 'repliqueur', nom: 'Réplicateur', type: 'replicateur', regle: 'B36/S23', auteur: 'Nathan Thompson', an: 1994, periode: 12, phrase: 'Douze cellules qui fabriquent des copies d’elles-mêmes.', rle: '2b3o$bo2bo$o3bo$o2bob$3o!' },
    { id: 'repliqueur96', nom: 'Réplicateur captif', type: 'oscillateur', regle: 'B36/S23', periode: 96, phrase: 'Un réplicateur tenu entre deux blocs.', rle: '2o33b$2o10bo22b$11b2o22b$10bobo22b$9b3o23b$35b$15b3o17b$14bobo18b$14b2o19b$14bo20b$35b$35b$35b$35b$35b$35b$35b$33b2o$33b2o!' },
    { id: 'bombardier', nom: 'Futur bombardier', type: 'vaisseau', regle: 'B36/S23', auteur: 'Nathan Thompson', phrase: 'Neuf cellules qui deviennent un vaisseau.', rle: 'b3o6b$o9b$o9b$o8bo$9bo$9bo!' },
    { id: 'dedale', nom: 'Tireur de couloir', type: 'sillage', regle: 'B3/S12345', phrase: 'Il étire un couloir sans jamais s’arrêter.', rle: '2o4b$b3o2b$bob2ob$3b3o$3b2ob$bobo2b$b3o2b$2o!' },
    { id: 'hl-file', nom: 'Nageur à neuf cellules', type: 'vaisseau', regle: 'B36/S23', periode: 4, vitesse: [0,-2], c: 'c/2', phrase: 'Une petite forme qui nage droit devant.', rle: '3o$o2bo$o$o$bobo!' },
    { id: 'hl-p10', nom: 'Cadence à dix', type: 'oscillateur', regle: 'B36/S23', periode: 10, phrase: 'Huit cellules, dix temps.', rle: '3o$2bo2$obo$b2o!' },
    { id: 'hl-p7', nom: 'Cadence à sept', type: 'oscillateur', regle: 'B36/S23', periode: 7, phrase: 'Sept temps avant de revenir.', rle: '3bob2o$5bo$bo$2obo!' },
    { id: 'dn-lent', nom: 'Voyageur lent', type: 'vaisseau', regle: 'B3678/S34678', periode: 14, vitesse: [0,2], c: 'c/7', phrase: 'Il avance de deux cases tous les quatorze temps.', rle: '2bo$b3o$5o$2bo$b3o!' },
    { id: 'dn-fusee', nom: 'Fusée', type: 'vaisseau', regle: 'B3678/S34678', periode: 4, vitesse: [0,-2], c: 'c/2', phrase: 'Une flèche qui file.', rle: '3bo$2b3o$b5o$2b3o$2obob2o2$3bo!' },
    { id: 'dn-p16', nom: 'Cinq en seize temps', type: 'oscillateur', regle: 'B3678/S34678', periode: 16, phrase: 'Cinq cellules seulement, et seize figures.', rle: 'bo$bo$2o$o!' },
    { id: 'se-eclair', nom: 'Éclair', type: 'vaisseau', regle: 'B2/S', periode: 1, vitesse: [-1,0], c: 'c', phrase: 'Il se déplace d’une case à chaque génération : aussi vite qu’il est possible.', rle: '2bo$o$o$2bo!' },
    { id: 'se-nageoire', nom: 'Nageoire', type: 'vaisseau', regle: 'B2/S', periode: 1, vitesse: [0,1], c: 'c', phrase: 'Quatre cellules qui ne survivent pas, et pourtant avancent.', rle: 'o2bo$b2o!' },
    { id: 'se-serpent', nom: 'Serpentin', type: 'vaisseau', regle: 'B2/S', periode: 4, vitesse: [0,4], c: 'c', phrase: 'Quatre pas pour retrouver sa forme.', rle: '3bo$2bo$4bo$3bo$o$b2o!' },
    { id: 'se-flash', nom: 'Clignotant des graines', type: 'oscillateur', regle: 'B2/S', periode: 4, phrase: 'Quatre figures.', rle: 'o$bo2$bo$o!' },
    { id: 'bb-navette', nom: 'Navette', type: 'vaisseau', regle: 'B2/S/C3', periode: 1, vitesse: [1,0], c: 'c', phrase: 'Deux cellules allumées, deux fatiguées : elle file sans jamais s’arrêter.', rle: 'BA$BA!' },
    { id: 'bb-comete', nom: 'Comète oblique', type: 'vaisseau', regle: 'B2/S/C3', periode: 4, vitesse: [-1,-1], c: 'c/4', phrase: 'Un éclair qui glisse en diagonale.', rle: '.ABA$2.B$BA!' },
    { id: 'bb-escadre', nom: 'Escadrille', type: 'vaisseau', regle: 'B2/S/C3', periode: 4, vitesse: [0,-4], c: 'c', phrase: 'Plusieurs éclairs en formation.', rle: '2A$2B$2.A$.ABA$.B.BA$2.A.B3$2.B!' },
    { id: 'bb-aile', nom: 'Aile', type: 'vaisseau', regle: 'B2/S/C3', periode: 1, vitesse: [-1,0], c: 'c', phrase: 'Une aile qui traverse la nuit.', rle: '2.AB$AB$AB$2.AB!' },
    { id: 'sw-chasseur', nom: 'Chasseur', type: 'vaisseau', regle: 'B2/S345/C4', periode: 1, vitesse: [0,-1], c: 'c', phrase: 'Six cellules en colonne de trois couleurs.', rle: '2A$2B$2C!' },
    { id: 'sw-croiseur', nom: 'Croiseur', type: 'vaisseau', regle: 'B2/S345/C4', periode: 4, vitesse: [-4,0], c: 'c', phrase: 'Un vaisseau qui respire en volant.', rle: '.A.A4.C$2AB2AC$2ABA.BACB$2.A.CBA.C!' },
    { id: 'sw-amiral', nom: 'Vaisseau amiral', type: 'vaisseau', regle: 'B2/S345/C4', periode: 12, vitesse: [-12,0], c: 'c', phrase: 'Grand, lent à revenir à sa forme, très rapide à avancer.', rle: '9.C$5.A$4.BAB$.A.C.C.C$4A.AB$2AB3A4.C$.A.A2.BAB$5.A.C.C$6.BC!' },
    { id: 'sw-moulin', nom: 'Moulin', type: 'oscillateur', regle: 'B2/S345/C4', periode: 12, phrase: 'Un tourbillon minuscule à douze temps.', rle: '.A$3AC$.A.B$2.A!' },
    { id: 'sw-rose', nom: 'Rosace', type: 'oscillateur', regle: 'B2/S345/C4', periode: 4, phrase: 'Une fleur qui tourne.', rle: '2.C$2.A$AB.BA$.3A$C.A.C$.B.B$2.A!' },
    { id: 'di-medaillon', nom: 'Médaillon', type: 'oscillateur', regle: 'B35678/S5678', periode: 12, phrase: 'Une amibe en losange qui respire douze temps.', rle: 'bo2b2o2bo$3b4o$10o$2b6o$b8o$3b4o$3b4o!' },
    { id: 'di-coeur', nom: 'Cœur d’amibe', type: 'oscillateur', regle: 'B35678/S5678', periode: 4, phrase: 'Elle se contracte et se dilate.', rle: '6o$b4o$6o$6o$6o$6o$2b2o$2b2o!' },
    { id: 'di-grain', nom: 'Petit grain', type: 'oscillateur', regle: 'B35678/S5678', periode: 2, phrase: 'Cinq cellules en deux temps.', rle: 'bo$2obo2$bo!' },
    { id: 'co-perle', nom: 'Perle', type: 'oscillateur', regle: 'B3/S45678', periode: 5, phrase: 'Huit cellules, cinq figures.', rle: 'b2o$4o$b2o!' },
    { id: 'co-lanterne', nom: 'Lanterne', type: 'oscillateur', regle: 'B3/S45678', periode: 16, phrase: 'Seize temps de lumière changeante.', rle: 'ob2obo$6o$6o$6o$6o$2b2o!' },
    { id: 'co-rameau', nom: 'Rameau', type: 'oscillateur', regle: 'B3/S45678', periode: 8, phrase: 'Un brin de corail qui se balance.', rle: '3o$b3o$2b3o!' },
    { id: 'battements', nom: 'Battements du dédale', type: 'oscillateur', regle: 'B3/S12345', periode: 2, phrase: 'Une petite porte qui s’ouvre et se ferme.', rle: '2bobo$3obo$4b2o$2o$bob3o$bobo!' },
  ];
  const cache = new Map();
  const M = (LO.motifs = {
    liste: L,
    types: [
      { id: 'vaisseau', nom: 'Vaisseaux' }, { id: 'canon', nom: 'Canons' }, { id: 'oscillateur', nom: 'Oscillateurs' },
      { id: 'mathusalem', nom: 'Longues vies' }, { id: 'sillage', nom: 'Sillages' }, { id: 'replicateur', nom: 'Réplicateurs' },
      { id: 'mangeur', nom: 'Mangeurs et miroirs' }, { id: 'stable', nom: 'Immobiles' },
    ],
    pour: (regle) => L.filter((m) => m.regle === regle),
    info: (id) => L.find((m) => m.id === id) || null,
    /* le motif prêt à poser : { id, nom, regle, l, h, cellules } (copie neuve) */
    forme(id, quarts = 0, miroir = false) {
      let m = cache.get(id);
      if (!m) {
        const i = M.info(id);
        if (!i) throw new Error('motif inconnu : ' + id);
        const p = LO.rle.lire('x = 0, y = 0, rule = ' + i.regle + '\n' + i.rle);
        m = { id: i.id, nom: i.nom, regle: i.regle, l: p.l, h: p.h, cellules: p.cellules };
        cache.set(id, m);
      }
      return LO.rle.tourner(m, quarts, miroir);
    },
  });
})(window.LO);
