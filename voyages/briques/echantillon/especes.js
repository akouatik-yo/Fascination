/* Voyages — catalogue de référence des espèces et des sujets (brique « echantillon »)
   ESPECES[clé]  : nom, latin, appareil conseillé, canal, w_um (largeur réelle de l'image entière, en micromètres),
                   image (WebP relatif à la page), court (une phrase), action (le mot-clé de l'activité), atlas (index), vivant, croissance.
   ATLAS[i]      : 90 notices (18 par appareil) ; `espece` renseigné = jouable dans l'atelier.
   Tailles et vitesses : ordres de grandeur sourcés (manuels de zoologie et de microscopie). */
(function (g) {
  'use strict';
  var ESPECES = {
 "elodee": {
  "nom": "Élodée",
  "appareil": "droit",
  "canal": "clair",
  "w_um": 120.0,
  "court": "Les chloroplastes verts longent les parois. Suis un grain pour distinguer son déplacement de celui de la lame.",
  "action": "Cyclose",
  "image": "images/lames/la-elodee.webp",
  "croissance": {
   "doublement_min": 0,
   "T_opt": 22,
   "T_min": 5,
   "T_max": 35,
   "Nmax": 0
  }
 },
 "rotifere": {
  "nom": "Rotifère",
  "appareil": "droit",
  "canal": "clair",
  "w_um": 320.0,
  "court": "Suis les grains qui convergent vers la double couronne. Les cils créent le courant qui apporte la nourriture.",
  "action": "Courant",
  "image": null,
  "vivant": {
   "modele": "couronne",
   "taille_um": 200,
   "vitesse_um_s": 150,
   "T_min": 10,
   "T_opt": 20,
   "T_max_confort": 28,
   "T_mort": 32,
   "sprite": "images/vivants/vi-rotifere.webp"
  }
 },
 "oignon": {
  "nom": "Oignon rouge",
  "appareil": "droit",
  "canal": "clair",
  "w_um": 390.0,
  "court": "La couleur vient de la vacuole. Observe le retrait du contenu cellulaire quand l’eau quitte la cellule.",
  "action": "Retrait illustré",
  "image": "images/lames/la-oignon.webp",
  "latin": "Allium cepa",
  "atlas": 0
 },
 "paramecie": {
  "nom": "Paramécie",
  "appareil": "droit",
  "canal": "clair",
  "w_um": 260.0,
  "court": "Les cils propulsent ce protiste. Repère la vacuole claire qui se remplit puis se vide pour évacuer l’excès d’eau.",
  "action": "Nage",
  "image": null,
  "latin": "Paramecium caudatum",
  "atlas": 1,
  "vivant": {
   "modele": "helice",
   "taille_um": 250,
   "vitesse_um_s": 1000,
   "vitesse_ralenti": 250,
   "frequence_Hz": 0,
   "T_min": 15,
   "T_opt": 20,
   "T_max_confort": 28,
   "T_mort": 32,
   "sprite": "images/vivants/vi-paramecie.webp"
  },
  "croissance": {
   "doublement_min": 480,
   "T_opt": 22,
   "T_min": 10,
   "T_max": 30,
   "Nmax": 1000.0
  }
 },
 "stomates": {
  "nom": "Stomates",
  "appareil": "droit",
  "canal": "clair",
  "w_um": 115.0,
  "court": "Deux cellules de garde encadrent chaque pore. Leur turgescence règle les échanges de gaz de la feuille.",
  "action": "Fermeture",
  "image": "images/lames/la-stomates.webp",
  "latin": "Allium porrum",
  "atlas": 2
 },
 "tardigrade": {
  "nom": "Tardigrade",
  "appareil": "droit",
  "canal": "clair",
  "w_um": 530.0,
  "court": "Cherche les quatre paires de pattes et les griffes. La dernière paire pointe vers l’arrière et sert d’ancrage.",
  "action": "Marche",
  "image": null,
  "latin": "Hypsibius dujardini",
  "atlas": 3,
  "vivant": {
   "modele": "marche",
   "taille_um": 350,
   "vitesse_um_s": 25,
   "T_min": 5,
   "T_opt": 18,
   "T_max_confort": 28,
   "T_mort": 35,
   "sprite": "images/vivants/vi-tardigrade.webp"
  }
 },
 "spirogyre": {
  "nom": "Spirogyre",
  "appareil": "droit",
  "canal": "clair",
  "w_um": 180.0,
  "court": "Suis le ruban vert en hélice et retrouve ses petits renflements. Les cloisons séparent les cellules du filament.",
  "action": "Courants",
  "image": "images/lames/la-spirogyre.webp",
  "latin": "Spirogyra porticalis",
  "atlas": 4
 },
 "sang-grenouille": {
  "nom": "Sang de grenouille",
  "appareil": "droit",
  "canal": "clair",
  "w_um": 80.0,
  "court": "Le centre violet est un noyau. Les globules rouges adultes humains, eux, n’en possèdent plus. Le frottis est fixé.",
  "action": "Lame fixe",
  "image": "images/lames/la-sang-grenouille.webp",
  "latin": "Rana temporaria",
  "atlas": 6
 },
 "volvox": {
  "nom": "Volvox",
  "appareil": "droit",
  "canal": "clair",
  "w_um": 480.0,
  "court": "Les petites sphères sont des colonies filles. À la surface, des cellules flagellées coopèrent pour faire tourner la colonie.",
  "action": "Rotation",
  "image": null,
  "latin": "Volvox globator",
  "atlas": 15,
  "vivant": {
   "modele": "roule",
   "taille_um": 500,
   "vitesse_um_s": 250,
   "T_min": 15,
   "T_opt": 22,
   "T_max_confort": 28,
   "T_mort": 32,
   "sprite": "images/vivants/vi-volvox.webp"
  }
 },
 "euglene": {
  "nom": "Euglène",
  "appareil": "droit",
  "canal": "clair",
  "w_um": 75.0,
  "court": "Observe la tache rouge près du flagelle. Elle contribue à la perception de la direction de la lumière.",
  "action": "Nage",
  "image": null,
  "latin": "Euglena viridis",
  "atlas": 9,
  "vivant": {
   "modele": "flagelle",
   "taille_um": 60,
   "vitesse_um_s": 80,
   "frequence_Hz": 1.5,
   "metabolie": true,
   "T_min": 12,
   "T_opt": 20,
   "T_max_confort": 28,
   "T_mort": 32,
   "sprite": "images/vivants/vi-euglene.webp"
  }
 },
 "daphnie": {
  "nom": "Daphnie",
  "appareil": "droit",
  "canal": "clair",
  "w_um": 1700.0,
  "court": "Observe le cœur près du dos, puis compare sa cadence à celle des appendices. Le gros point noir est l’œil composé.",
  "action": "Battements",
  "image": null,
  "latin": "Daphnia pulex",
  "atlas": 11,
  "vivant": {
   "modele": "saute",
   "taille_um": 1500,
   "vitesse_um_s": 2000,
   "coeur_Hz": 4,
   "appendices_Hz": 5,
   "T_min": 6,
   "T_opt": 20,
   "T_max_confort": 26,
   "T_mort": 32,
   "sprite": "images/vivants/vi-daphnie.webp"
  }
 },
 "fibroblastes": {
  "nom": "Fibroblastes",
  "appareil": "inverse",
  "canal": "phase",
  "w_um": 260.0,
  "court": "Les pointes fines ancrent la cellule au support. Cherche les bords qui avancent et ceux qui se rétractent.",
  "action": "Migration",
  "image": "images/lames/la-fibroblastes.webp",
  "croissance": {
   "doublement_min": 1440,
   "T_opt": 37,
   "T_min": 32,
   "T_max": 39,
   "Nmax": 1000000.0
  }
 },
 "yaourt": {
  "nom": "Ferments du yaourt",
  "appareil": "inverse",
  "canal": "clair",
  "w_um": 32.0,
  "court": "Distingue les bâtonnets et les chaînettes de coques. Le frémissement des particules ne traduit pas une nage active.",
  "action": "Agitation",
  "image": "images/lames/la-yaourt.webp",
  "latin": "Lactococcus lactis subsp. cremoris",
  "atlas": 27,
  "croissance": {
   "doublement_min": 40,
   "T_opt": 30,
   "T_min": 10,
   "T_max": 40,
   "Nmax": 1000000000.0
  }
 },
 "neurones": {
  "nom": "Neurones",
  "appareil": "inverse",
  "canal": "phase",
  "w_um": 450.0,
  "court": "D’un corps cellulaire à l’autre, suis les prolongements. Les éclats verts illustrent l’activité, invisible en phase seule.",
  "action": "Signal simulé",
  "image": "images/lames/la-neurones.webp",
  "latin": "Rattus norvegicus (E18)",
  "atlas": 18,
  "croissance": {
   "doublement_min": 0,
   "T_opt": 37,
   "T_min": 33,
   "T_max": 39,
   "Nmax": 0
  }
 },
 "cardiomyocytes": {
  "nom": "Cellules cardiaques",
  "appareil": "inverse",
  "canal": "phase",
  "w_um": 360.0,
  "court": "Regarde le front de contraction se propager dans le tapis. Les cellules reliées coordonnent leurs battements.",
  "action": "Contraction",
  "image": "images/lames/la-cardiaque.webp",
  "latin": "Homo sapiens (hiPSC-CM)",
  "atlas": 19,
  "croissance": {
   "doublement_min": 0,
   "T_opt": 37,
   "T_min": 32,
   "T_max": 39,
   "Nmax": 0
  }
 },
 "levures": {
  "nom": "Levures",
  "appareil": "inverse",
  "canal": "phase",
  "w_um": 38.0,
  "court": "Repère la petite cellule ovale accolée à une grande. Le bourgeon grandit avant de se séparer de la cellule mère.",
  "action": "Bourgeonnement",
  "image": null,
  "latin": "Saccharomyces cerevisiae",
  "atlas": 20,
  "vivant": {
   "modele": "brownien",
   "taille_um": 28,
   "vitesse_um_s": 0,
   "T_min": 5,
   "T_opt": 30,
   "T_max_confort": 38,
   "T_mort": 50,
   "sprite": "images/vivants/vi-levures.webp"
  },
  "croissance": {
   "doublement_min": 90,
   "T_opt": 30,
   "T_min": 5,
   "T_max": 40,
   "Nmax": 100000000.0
  }
 },
 "macrophages": {
  "nom": "Macrophages",
  "appareil": "inverse",
  "canal": "phase",
  "w_um": 130.0,
  "court": "Le bord mobile entoure une particule. Celle-ci entre dans un compartiment interne appelé phagosome.",
  "action": "Englobement",
  "image": "images/lames/la-macrophages.webp",
  "latin": "Lignée RAW 264.7",
  "atlas": 21,
  "croissance": {
   "doublement_min": 1200,
   "T_opt": 37,
   "T_min": 33,
   "T_max": 39,
   "Nmax": 1000000.0
  }
 },
 "cicatrisation": {
  "nom": "Cicatrisation",
  "appareil": "inverse",
  "canal": "phase",
  "w_um": 640.0,
  "court": "Les deux fronts avancent vers la zone libre. Compare la largeur de la trouée au début et à la fin de la séquence.",
  "action": "Progression",
  "image": "images/lames/la-cicatrisation.webp",
  "latin": "Cellules MDCK",
  "atlas": 23,
  "croissance": {
   "doublement_min": 1080,
   "T_opt": 37,
   "T_min": 33,
   "T_max": 39,
   "Nmax": 1000000.0
  }
 },
 "adipocytes": {
  "nom": "Adipocytes",
  "appareil": "inverse",
  "canal": "phase",
  "w_um": 240.0,
  "court": "Les inclusions rondes réfractent la lumière. Change le plan focal pour séparer les gouttelettes lipidiques.",
  "action": "Gouttelettes",
  "image": "images/lames/la-adipocytes.webp",
  "latin": "3T3-L1",
  "atlas": 32,
  "croissance": {
   "doublement_min": 1500,
   "T_opt": 37,
   "T_min": 33,
   "T_max": 39,
   "Nmax": 1000000.0
  }
 },
 "organoide": {
  "nom": "Organoïde",
  "appareil": "inverse",
  "canal": "phase",
  "w_um": 500.0,
  "court": "Les lobes se développent autour d’une cavité. Un organoïde reproduit une partie de l’organisation du tissu intestinal.",
  "action": "Croissance",
  "image": "images/lames/la-organoide.webp",
  "latin": "Mini-intestin murin 3D",
  "atlas": 34,
  "croissance": {
   "doublement_min": 1800,
   "T_opt": 37,
   "T_min": 35,
   "T_max": 39,
   "Nmax": 100000.0
  }
 },
 "mitose": {
  "nom": "Mitose",
  "appareil": "inverse",
  "canal": "phase",
  "w_um": 125.0,
  "court": "Cherche les chromosomes condensés dans la cellule arrondie, puis les deux lots qui se séparent.",
  "action": "Séparation",
  "image": "images/lames/la-mitose.webp",
  "latin": "Lignée HeLa (Henrietta Lacks)",
  "atlas": 26,
  "croissance": {
   "doublement_min": 1200,
   "T_opt": 37,
   "T_min": 33,
   "T_max": 39,
   "Nmax": 1000000.0
  }
 },
 "vaisseaux": {
  "nom": "Réseau vasculaire",
  "appareil": "inverse",
  "canal": "phase",
  "w_um": 680.0,
  "court": "Plusieurs cellules allongées dessinent le pourtour des mailles. Ce réseau en formation évoque de petits vaisseaux.",
  "action": "Extension",
  "image": "images/lames/la-vaisseaux.webp",
  "latin": "HUVEC",
  "atlas": 28,
  "croissance": {
   "doublement_min": 1200,
   "T_opt": 37,
   "T_min": 33,
   "T_max": 39,
   "Nmax": 1000000.0
  }
 },
 "gecko": {
  "nom": "Patte de gecko",
  "appareil": "meb",
  "canal": "meb",
  "w_um": 85.0,
  "court": "Chaque soie se ramifie en extrémités aplaties. Le grand nombre de contacts contribue à l’adhérence.",
  "action": "Soies",
  "image": "images/lames/la-gecko.webp"
 },
 "diatomee": {
  "nom": "Diatomée",
  "appareil": "meb",
  "canal": "sombre",
  "w_um": 70.0,
  "court": "Suis une rangée de pores du centre au bord. La coque ajourée, ou frustule, est faite de silice.",
  "action": "Aréoles",
  "image": "images/lames/la-diatomee.webp"
 },
 "morpho": {
  "nom": "Aile de Morpho",
  "appareil": "meb",
  "canal": "meb",
  "w_um": 225.0,
  "court": "Les écailles se chevauchent comme des tuiles. Leurs lamelles fines sélectionnent certaines longueurs d’onde.",
  "action": "Crêtes",
  "image": "images/lames/la-morpho.webp",
  "latin": "Morpho rhetenor",
  "atlas": 36
 },
 "lotus": {
  "nom": "Feuille de lotus",
  "appareil": "meb",
  "canal": "meb",
  "w_um": 80.0,
  "court": "Les reliefs sont eux-mêmes couverts de cire. Cette double rugosité limite le contact des gouttes avec la feuille.",
  "action": "Papilles",
  "image": "images/lames/la-lotus.webp",
  "latin": "Nelumbo nucifera",
  "atlas": 37
 },
 "pollen": {
  "nom": "Pollen de tournesol",
  "appareil": "meb",
  "canal": "meb",
  "w_um": 38.0,
  "court": "Les épines émergent de l’exine, enveloppe externe du grain. Repère les perforations entre deux pointes.",
  "action": "Exine",
  "image": "images/lames/la-pollen.webp",
  "latin": "Helianthus annuus",
  "atlas": 38
 },
 "requin": {
  "nom": "Peau de requin",
  "appareil": "meb",
  "canal": "meb",
  "w_um": 780.0,
  "court": "Les denticules portent des rainures parallèles. Compare leur direction d’une écaille à l’autre.",
  "action": "Denticules",
  "image": "images/lames/la-requin.webp",
  "latin": "Scyliorhinus canicula",
  "atlas": 39
 },
 "radiolaire": {
  "nom": "Radiolaire",
  "appareil": "meb",
  "canal": "meb",
  "w_um": 190.0,
  "court": "Repère les travées qui relient les épines. Elles forment le squelette minéral d’un organisme unicellulaire.",
  "action": "Spicules",
  "image": "images/lames/la-radiolaire.webp",
  "latin": "Actinomma / Haeckeliana",
  "atlas": 40
 },
 "mouche": {
  "nom": "Œil de mouche",
  "appareil": "meb",
  "canal": "meb",
  "w_um": 280.0,
  "court": "Chaque facette correspond à une unité visuelle, l’ommatidie. Cherche les soies entre les facettes.",
  "action": "Facettes",
  "image": "images/lames/la-mouche.webp",
  "latin": "Drosophila melanogaster",
  "atlas": 41
 },
 "coccolithophore": {
  "nom": "Coccolithophore",
  "appareil": "meb",
  "canal": "meb",
  "w_um": 13.0,
  "court": "Les petites plaques calcaires se recouvrent autour d’une cellule. Observe les éléments radiaux de chaque disque.",
  "action": "Coccolithes",
  "image": "images/lames/la-coccolithophore.webp",
  "latin": "Emiliania huxleyi",
  "atlas": 44
 },
 "bois": {
  "nom": "Bois de conifère",
  "appareil": "meb",
  "canal": "meb",
  "w_um": 42.0,
  "court": "Les ponctuations permettent le passage d’eau entre trachéides. Cherche le disque central et son réseau de fibres.",
  "action": "Ponctuations",
  "image": "images/lames/la-bois.webp",
  "latin": "Pinus sylvestris",
  "atlas": 48
 },
 "nacre": {
  "nom": "Nacre",
  "appareil": "meb",
  "canal": "meb",
  "w_um": 11.0,
  "court": "Les tablettes minérales sont empilées et décalées. Cette architecture complique la progression des fissures.",
  "action": "Tablettes",
  "image": "images/lames/la-nacre.webp",
  "latin": "Haliotis tuberculata",
  "atlas": 46
 },
 "chloroplaste": {
  "nom": "Chloroplaste",
  "appareil": "met",
  "canal": "met",
  "w_um": 3.8,
  "court": "Les piles sombres sont des grana. Suis les membranes qui relient deux piles et ouvre la reconstitution de la photosynthèse.",
  "action": "Coupe",
  "image": "images/lames/la-chloroplaste.webp"
 },
 "muscle": {
  "nom": "Fibre musculaire",
  "appareil": "met",
  "canal": "met",
  "w_um": 5.0,
  "court": "Mesure l’intervalle entre deux stries Z. Lors du raccourcissement, les filaments glissent les uns sur les autres.",
  "action": "Glissement",
  "image": "images/lames/la-muscle.webp"
 },
 "mitochondrie": {
  "nom": "Mitochondrie",
  "appareil": "met",
  "canal": "met",
  "w_um": 1.7,
  "court": "Les crêtes sont des replis de la membrane interne. Elles augmentent la surface disponible pour la production d’ATP.",
  "action": "Coupe",
  "image": "images/lames/la-mitochondrie.webp",
  "latin": "Hépatocyte / Cardiomyocyte",
  "atlas": 54
 },
 "hydrogene": {
  "nom": "Hydrogène",
  "appareil": "modele",
  "canal": "modele",
  "w_um": 0.00055,
  "court": "Un point figure une détection possible. La densité du nuage renseigne sur la probabilité de présence de l’électron.",
  "action": "Probabilité",
  "image": null
 },
 "collision": {
  "nom": "Collision de protons",
  "appareil": "modele",
  "canal": "modele",
  "w_um": 0.0,
  "court": "Les particules chargées laissent des trajectoires courbes dans le champ magnétique. Les segments droits évoquent des particules neutres.",
  "action": "Événement",
  "image": null
 },
 "vorticelle": {
  "nom": "Vorticelle",
  "latin": "Vorticella convallaria",
  "appareil": "droit",
  "canal": "clair",
  "w_um": null,
  "image": null,
  "vivant": {
   "modele": "pedoncule",
   "taille_um": 330,
   "vitesse_um_s": 0,
   "retractation_ms": 10,
   "deploiement_s": 2,
   "T_min": 10,
   "T_opt": 20,
   "T_max_confort": 28,
   "T_mort": 32,
   "sprite": "images/vivants/vi-vorticelle.webp"
  }
 },
 "amibe": {
  "nom": "Amibe protée",
  "latin": "Amoeba proteus",
  "appareil": "droit",
  "canal": "clair",
  "w_um": null,
  "image": null,
  "vivant": {
   "modele": "amiboide",
   "taille_um": 300,
   "vitesse_um_s": 1.5,
   "T_min": 10,
   "T_opt": 20,
   "T_max_confort": 28,
   "T_mort": 32,
   "sprite": "images/vivants/vi-amibe.webp"
  }
 },
 "stentor": {
  "nom": "Stentor bleu",
  "latin": "Stentor coeruleus",
  "appareil": "droit",
  "canal": "clair",
  "w_um": null,
  "image": null,
  "vivant": {
   "modele": "trompette",
   "taille_um": 900,
   "vitesse_um_s": 300,
   "T_min": 8,
   "T_opt": 18,
   "T_max_confort": 25,
   "T_mort": 30,
   "sprite": "images/vivants/vi-stentor.webp"
  }
 },
 "nematode": {
  "nom": "Nématode libre",
  "latin": "Caenorhabditis elegans",
  "appareil": "droit",
  "canal": "clair",
  "w_um": null,
  "image": null,
  "vivant": {
   "modele": "ondule",
   "taille_um": 1000,
   "vitesse_um_s": 200,
   "frequence_Hz": 1.5,
   "T_min": 10,
   "T_opt": 20,
   "T_max_confort": 25,
   "T_mort": 32,
   "sprite": "images/vivants/vi-nematode.webp"
  }
 },
 "tete-mouche": {
  "nom": "Tête de mouche",
  "appareil": "stereo",
  "canal": "stereo",
  "w_um": 20000,
  "image": "images/stereo/st-mouche.webp"
 },
 "aile-papillon": {
  "nom": "Aile de papillon",
  "appareil": "stereo",
  "canal": "stereo",
  "w_um": 20000,
  "image": "images/stereo/st-papillon.webp"
 },
 "etamine": {
  "nom": "Étamine de lys",
  "appareil": "stereo",
  "canal": "stereo",
  "w_um": 20000,
  "image": "images/stereo/st-etamine.webp"
 },
 "sable": {
  "nom": "Grains de sable",
  "appareil": "stereo",
  "canal": "stereo",
  "w_um": 20000,
  "image": "images/stereo/st-sable.webp"
 },
 "sel": {
  "nom": "Cristaux de sel",
  "appareil": "stereo",
  "canal": "stereo",
  "w_um": 20000,
  "image": "images/stereo/st-sel.webp"
 },
 "plume": {
  "nom": "Plume",
  "appareil": "stereo",
  "canal": "stereo",
  "w_um": 20000,
  "image": "images/stereo/st-plume.webp"
 }
};
  var ATLAS = [{"i": 0, "appareil": "droit", "nom": "Épiderme d’oignon rouge", "sujet": "Vacuoles anthocyaniques et plasmolyse saline", "latin": "Allium cepa", "domaine": "Botanique", "echelle": "400 µm → 10 µm", "notice": "Cellules hexagonales allongées dont la vacuole pigmentée en pourpre permet de visualiser le décollement membranaire lors d’un choc osmotique.", "espece": "oignon"}, {"i": 1, "appareil": "droit", "nom": "Paramécie caudée", "sujet": "Ciliature holotriche et vacuoles pulsatiles étoilées", "latin": "Paramecium caudatum", "domaine": "Protistologie", "echelle": "300 µm → 5 µm", "notice": "Protozoaire cilié géant nageant en hélice et régulant sa pression osmotique grâce à deux vésicules contractiles alternées.", "espece": "paramecie"}, {"i": 2, "appareil": "droit", "nom": "Stomates de feuille de poireau", "sujet": "Cellules de garde réniformes et ostiole respiratoire", "latin": "Allium porrum", "domaine": "Botanique", "echelle": "250 µm → 5 µm", "notice": "Observation des pores épidermiques contrôlant les échanges gazeux (CO₂ / O₂) et la transpiration foliaire.", "espece": "stomates"}, {"i": 3, "appareil": "droit", "nom": "Tardigrade des mousses", "sujet": "Ourson d’eau à quatre paires de pattes griffues", "latin": "Hypsibius dujardini", "domaine": "Micro-faune", "echelle": "500 µm → 10 µm", "notice": "Invertébré panarthropode capable d’entrer en cryptobiose complète et doté d’un bulbe pharyngien suceur.", "espece": "tardigrade"}, {"i": 4, "appareil": "droit", "nom": "Algue verte filamenteuse Spirogyre", "sujet": "Chloroplastes en rubans hélicoïdaux et pyrénoïdes", "latin": "Spirogyra porticalis", "domaine": "Phycologie", "echelle": "400 µm → 5 µm", "notice": "Filaments cylindriques renfermant des chloroplastes spiralés ponctués de centres de synthèse d’amidon.", "espece": "spirogyre"}, {"i": 5, "appareil": "droit", "nom": "Vorticelle campanulée", "sujet": "Péritriche colonial à pédoncule contractile en ressort", "latin": "Vorticella convallaria", "domaine": "Protistologie", "echelle": "300 µm → 5 µm", "notice": "Cilié en forme de clochette dont le spasmonème se rétracte en quelques millisecondes à la moindre vibration.", "espece": null}, {"i": 6, "appareil": "droit", "nom": "Frottis sanguin de Grenouille", "sujet": "Érythrocytes nucléés elliptiques et leucocytes", "latin": "Rana temporaria", "domaine": "Hématologie", "echelle": "200 µm → 2 µm", "notice": "Contrairement aux hématies humaines, les globules rouges d’amphibiens conservent un noyau central bien visible.", "espece": "sang-grenouille"}, {"i": 7, "appareil": "droit", "nom": "Amibe protée", "sujet": "Pseudopodes lobés et courant endoplasmique", "latin": "Amoeba proteus", "domaine": "Protistologie", "echelle": "500 µm → 10 µm", "notice": "Cellule géante polymorphe se déplaçant par transition gel-sol du cytoplasme et phagocytose de proies.", "espece": null}, {"i": 8, "appareil": "droit", "nom": "Coupe de tige de Renoncule", "sujet": "Faisceaux criblo-vasculaires (xylème et phloème)", "latin": "Ranunculus acris", "domaine": "Histologie végétale", "echelle": "1 mm → 10 µm", "notice": "Double coloration carmin-vert d’iode mettant en évidence les parois cellulosiques roses et lignifiées vertes.", "espece": null}, {"i": 9, "appareil": "droit", "nom": "Euglène verte flagellée", "sujet": "Stigma photorécepteur rouge et métabolie", "latin": "Euglena viridis", "domaine": "Phycologie", "echelle": "150 µm → 2 µm", "notice": "Organisme mixotrophe orientant sa nage vers la lumière grâce à sa tache oculaire caroténoïde.", "espece": "euglene"}, {"i": 10, "appareil": "droit", "nom": "Méristème racinaire d’Ail", "sujet": "Figures de mitose (prophase, métaphase, anaphase)", "latin": "Allium sativum", "domaine": "Cytogénétique", "echelle": "200 µm → 2 µm", "notice": "Apex racinaire coloré à l’orcéine acétique révélant la condensation et la séparation des chromosomes.", "espece": null}, {"i": 11, "appareil": "droit", "nom": "Daphnie (Puce d’eau)", "sujet": "Battements cardiaques à travers la carapace transparente", "latin": "Daphnia pulex", "domaine": "Micro-faune", "echelle": "2 mm → 50 µm", "notice": "Crustacé cladocère planctonique dont l’œil composé mobile et le cœur dorsal sont directement observables.", "espece": "daphnie"}, {"i": 12, "appareil": "droit", "nom": "Feuille de Mousse (Mnium)", "sujet": "Réseau chlorophyllien monostratifié et nervure", "latin": "Plagiomnium undulatum", "domaine": "Bryologie", "echelle": "400 µm → 5 µm", "notice": "Lame foliaire d’une seule cellule d’épaisseur riche en grands chloroplastes discoïdes.", "espece": null}, {"i": 13, "appareil": "droit", "nom": "Stentor bleu", "sujet": "Cilié géant en trompette et macronoyau en chapelet", "latin": "Stentor coeruleus", "domaine": "Protistologie", "echelle": "1 mm → 20 µm", "notice": "L’un des plus grands unicellulaires connus, teinté par un pigment naturel, la stentorine.", "espece": null}, {"i": 14, "appareil": "droit", "nom": "Chromoplastes de Tomate", "sujet": "Cristaux aiguillés de lycopène dans la pulpe", "latin": "Solanum lycopersicum", "domaine": "Botanique", "echelle": "250 µm → 5 µm", "notice": "Cellules dissociées du péricarpe montrant l’accumulation de caroténoïdes rouges non photosynthétiques.", "espece": null}, {"i": 15, "appareil": "droit", "nom": "Volvox globator", "sujet": "Sphère coloniale mobile et colonies filles internes", "latin": "Volvox globator", "domaine": "Phycologie", "echelle": "500 µm → 10 µm", "notice": "Colonie creuse de milliers de cellules biflagellées coordonnées roulant gracieusement dans l’eau.", "espece": "volvox"}, {"i": 16, "appareil": "droit", "nom": "Amylo-plastes de Pomme de terre", "sujet": "Grains d’amidon à stries d’accroissement concentriques", "latin": "Solanum tuberosum", "domaine": "Botanique", "echelle": "200 µm → 5 µm", "notice": "Réserves glucidiques autour du hile, biréfringentes en lumière polarisée et colorables au Lugol.", "espece": null}, {"i": 17, "appareil": "droit", "nom": "Nématode libre Caenorhabditis", "sujet": "Ondulation sinusoïdale et tube digestif transparent", "latin": "Caenorhabditis elegans", "domaine": "Biologie du développement", "echelle": "1 mm → 10 µm", "notice": "Organisme modèle à lignage cellulaire invariant (959 cellules somatiques chez l’hermaphrodite adulte).", "espece": null}, {"i": 18, "appareil": "inverse", "nom": "Neurones hippocampiques en réseau", "sujet": "Cônes de croissance axonaux et bourgeons synaptiques", "latin": "Rattus norvegicus (E18)", "domaine": "Neurobiologie", "echelle": "200 µm → 2 µm", "notice": "Exploration par le cône de croissance guidé par l’actine et établissement de connexions dendritiques.", "espece": "neurones"}, {"i": 19, "appareil": "inverse", "nom": "Cardiomyocytes battants (iPSC)", "sujet": "Contractions spontanées synchronisées en boîte", "latin": "Homo sapiens (hiPSC-CM)", "domaine": "Ingénierie tissulaire", "echelle": "200 µm → 5 µm", "notice": "Tapis de cellules cardiaques dérivées de cellules souches battant de façon rythmique à 60 bpm à 37°C.", "espece": "cardiomyocytes"}, {"i": 20, "appareil": "inverse", "nom": "Levures de boulanger en bourgeonnement", "sujet": "Division asymétrique et cicatrices de bourgeon", "latin": "Saccharomyces cerevisiae", "domaine": "Mycologie cellulaire", "echelle": "100 µm → 2 µm", "notice": "Eucaryotes unicellulaires ovoïdes de 5 µm se multipliant par émission de bourgeons polaires.", "espece": "levures"}, {"i": 21, "appareil": "inverse", "nom": "Macrophages phagocytant des levures", "sujet": "Chimiotactisme, pseudopodes et phagolysosomes", "latin": "Lignée RAW 264.7", "domaine": "Immunologie", "echelle": "150 µm → 2 µm", "notice": "Cellules immunitaires traquant et englobant des particules étrangères au fond de la boîte de culture.", "espece": "macrophages"}, {"i": 22, "appareil": "inverse", "nom": "Biofilm d’Escherichia coli", "sujet": "Micro-colonies en palissade et quorum sensing", "latin": "Escherichia coli K-12", "domaine": "Microbiologie", "echelle": "100 µm → 1 µm", "notice": "Croissance exponentielle de bacilles à Gram négatif formant des micro-domaines ordonnés.", "espece": null}, {"i": 23, "appareil": "inverse", "nom": "Cicatrisation in vitro (Scratch Assay)", "sujet": "Fermeture collective d’une brèche épithéliale", "latin": "Cellules MDCK", "domaine": "Biologie épithéliale", "echelle": "500 µm → 10 µm", "notice": "Migration coordonnée d’un feuillet cellulaire mené par des cellules « leaders » pour combler une blessure.", "espece": "cicatrisation"}, {"i": 24, "appareil": "inverse", "nom": "Kératinocytes humains en îlots", "sujet": "Jonctions desmosomales et stratification débutante", "latin": "HaCaT / Épiderme humain", "domaine": "Dermatologie cellulaire", "echelle": "200 µm → 5 µm", "notice": "Cellules de la peau formant des îlots serrés, riches en filaments de kératine, reliées par des jonctions solides.", "espece": null}, {"i": 25, "appareil": "inverse", "nom": "Bacillus subtilis en sporulation", "sujet": "Formation d’endospores réfringentes en carence", "latin": "Bacillus subtilis 168", "domaine": "Microbiologie", "echelle": "100 µm → 1 µm", "notice": "Différenciation asymétrique produisant une spore ultra-résistante très brillante en contraste de phase.", "espece": null}, {"i": 26, "appareil": "inverse", "nom": "Cellules HeLa en division mitotique", "sujet": "Fuseau mitotique et anneau contractile d’actomyosine", "latin": "Lignée HeLa (Henrietta Lacks)", "domaine": "Oncologie cellulaire", "echelle": "150 µm → 5 µm", "notice": "Observation accélérée du cycle cellulaire complet et de la division d'une lignée célèbre, issue en 1951 de cellules prélevées sur Henrietta Lacks, une patiente américaine qui n'a jamais su qu'elles serviraient à la science du monde entier ; on lui doit beaucoup, et son histoire a fait évoluer les règles sur le consentement.", "espece": "mitose"}, {"i": 27, "appareil": "inverse", "nom": "Lactococcus lactis (Ferment fromager)", "sujet": "Diplocoques en chaînes courtes et acidification", "latin": "Lactococcus lactis subsp. cremoris", "domaine": "Microbiologie laitière", "echelle": "80 µm → 1 µm", "notice": "Ferment mésophile majeur de la caséification, se divisant à 30°C en paires de coques ovoïdes.", "espece": "yaourt"}, {"i": 28, "appareil": "inverse", "nom": "Cellules endothéliales (Angiogenèse)", "sujet": "Auto-organisation en tubes capillaires sur Matrigel", "latin": "HUVEC", "domaine": "Biologie vasculaire", "echelle": "400 µm → 10 µm", "notice": "Les cellules s'organisent d'elles-mêmes en cordons creux, comme les premiers vaisseaux d'un tissu qui se forme.", "espece": "vaisseaux"}, {"i": 29, "appareil": "inverse", "nom": "Myxobactéries en essaim coopératif", "sujet": "Glissement social et vagues d’ondulation (Rippling)", "latin": "Myxococcus xanthus", "domaine": "Microbiologie", "echelle": "200 µm → 2 µm", "notice": "Bactéries prédatrices se déplaçant en meute coordonnée avant d’édifier des corps fructifères.", "espece": null}, {"i": 30, "appareil": "inverse", "nom": "Ostéoblastes en minéralisation", "sujet": "Sécrétion de matrice collagénique et nodules de calcium", "latin": "MC3T3-E1", "domaine": "Biologie osseuse", "echelle": "200 µm → 5 µm", "notice": "Cellules bâtisseuses de l’os déposant les premiers cristaux d’hydroxyapatite en culture.", "espece": null}, {"i": 31, "appareil": "inverse", "nom": "Bifidobactéries en Y ramifiés", "sujet": "Morphologie pléomorphe caractéristique du microbiote", "latin": "Bifidobacterium longum", "domaine": "Microbiologie intestinale", "echelle": "80 µm → 1 µm", "notice": "Bâtonnets anaérobies présentant des extrémités bifides en forme de Y ou de V.", "espece": null}, {"i": 32, "appareil": "inverse", "nom": "Adipocytes en différenciation", "sujet": "Accumulation et fusion de gouttelettes lipidiques", "latin": "3T3-L1", "domaine": "Métabolisme", "echelle": "200 µm → 5 µm", "notice": "Transition d’un pré-adipocyte fusiforme vers une cellule chargée de vésicules triglycéridiques réfringentes.", "espece": "adipocytes"}, {"i": 33, "appareil": "inverse", "nom": "Pseudomonas aeruginosa (Mobilité Twitching)", "sujet": "Traction saccadée par pili de type IV sur le verre", "latin": "Pseudomonas aeruginosa PAO1", "domaine": "Microbiologie", "echelle": "80 µm → 1 µm", "notice": "Exploration rapide de la surface vitrée grâce à l’extension et la rétraction de filaments protéiques.", "espece": null}, {"i": 34, "appareil": "inverse", "nom": "Organoïde intestinal en bourgeonnement", "sujet": "Cryptes à cellules souches Lgr5+ et lumière centrale", "latin": "Mini-intestin murin 3D", "domaine": "Médecine régénérative", "echelle": "500 µm → 10 µm", "notice": "Structure épithéliale tridimensionnelle auto-organisée reproduisant l’architecture des cryptes de Lieberkühn.", "espece": "organoide"}, {"i": 35, "appareil": "inverse", "nom": "Streptomyces coelicolor (Mycélium bactérien)", "sujet": "Croissance apicale filamenteuse et ramification", "latin": "Streptomyces coelicolor", "domaine": "Biotechnologie", "echelle": "150 µm → 2 µm", "notice": "Actinobactérie filamenteuse du sol productrice d’antibiotiques, croissant comme un micro-champignon.", "espece": null}, {"i": 36, "appareil": "meb", "nom": "Écaille d’aile de Papillon Morpho", "sujet": "Cristal photonique en sapins nanométriques et couleur structurelle", "latin": "Morpho rhetenor", "domaine": "Photonique naturelle", "echelle": "200 µm → 50 nm", "notice": "Stries longitudinales garnies de lamelles périodiques réfléchissant sélectivement le bleu par interférences sans pigment.", "espece": "morpho"}, {"i": 37, "appareil": "meb", "nom": "Feuille superhydrophobe de Lotus", "sujet": "Papilles épidermiques et nanocristaux tubulaires de cire", "latin": "Nelumbo nucifera", "domaine": "Biomimétisme", "echelle": "200 µm → 100 nm", "notice": "Double rugosité micro- et nanométrique piégeant un coussin d’air (état Cassie-Baxter, effet Lotus autonettoyant).", "espece": "lotus"}, {"i": 38, "appareil": "meb", "nom": "Grain de pollen de Tournesol", "sujet": "Exine échinulée à épines coniques et apertures", "latin": "Helianthus annuus", "domaine": "Palynologie", "echelle": "100 µm → 100 nm", "notice": "Coque de sporopollénine hérissée de pointes permettant l’accrochage aux poils des insectes pollinisateurs.", "espece": "pollen"}, {"i": 39, "appareil": "meb", "nom": "Denticules cutanés de Requin", "sujet": "Micro-rainures hydrodynamiques réduisant la traînée turbulente", "latin": "Scyliorhinus canicula", "domaine": "Biomécanique", "echelle": "500 µm → 500 nm", "notice": "Écailles placoïdes profilées canalisant les micro-tourbillons de la couche limite.", "espece": "requin"}, {"i": 40, "appareil": "meb", "nom": "Squelette siliceux de Radiolaire", "sujet": "Coque géodésique ajourée et épines radiales", "latin": "Actinomma / Haeckeliana", "domaine": "Micropaléontologie", "echelle": "200 µm → 200 nm", "notice": "Test minéral sphérique d’une géométrie polyédrique fascinante issu du plancton marin.", "espece": "radiolaire"}, {"i": 41, "appareil": "meb", "nom": "Œil composé de Drosophile", "sujet": "Réseau hexagonal de 750 ommatidies et soies mécanosensorielles", "latin": "Drosophila melanogaster", "domaine": "Entomologie", "echelle": "400 µm → 200 nm", "notice": "Pavage hémisphérique parfait où chaque facette cornéenne est bordée d’une soie inter-ommatidiale.", "espece": "mouche"}, {"i": 42, "appareil": "meb", "nom": "Coquille d’œuf d’oiseau (Coupe)", "sujet": "Colonnes de calcite en palissade et fibres coquillières", "latin": "Gallus gallus", "domaine": "Biominéralisation", "echelle": "300 µm → 200 nm", "notice": "Transition entre le réseau organique fibrillaire interne et les cristaux minéraux poreux respiratoires.", "espece": null}, {"i": 43, "appareil": "meb", "nom": "Radula de Patelle (Dents de Goethite)", "sujet": "Ruban râpeur minéralisé par des nanofibres d’oxyde de fer", "latin": "Patella vulgata", "domaine": "Science des matériaux", "echelle": "300 µm → 50 nm", "notice": "Ruban râpeur minéralisé par des nanofibres d'oxyde de fer : l'un des matériaux biologiques les plus résistants à la traction connus (de l'ordre de 5 GPa).", "espece": null}, {"i": 44, "appareil": "meb", "nom": "Coccolithophore marin (Emiliania)", "sujet": "Bouclier d’écussons calcaires (coccolithes) imbriqués", "latin": "Emiliania huxleyi", "domaine": "Océanographie", "echelle": "20 µm → 50 nm", "notice": "Phytoplancton unicellulaire habillé de rosettes de calcite jouant un rôle majeur dans le cycle mondial du carbone.", "espece": "coccolithophore"}, {"i": 45, "appareil": "meb", "nom": "Soie d’araignée cribellate", "sujet": "Nanofibrilles bouclées en pelote de laine adhésive", "latin": "Uloborus walckenaerius", "domaine": "Biomimétisme", "echelle": "100 µm → 30 nm", "notice": "Capture sèche des proies sans colle chimique grâce à des milliers de nanofils de 20 nm de diamètre.", "espece": null}, {"i": 46, "appareil": "meb", "nom": "Nacre d’Ormeau (Structure brique-mortier)", "sujet": "Tablettes hexagonales d’aragonite de 500 nm empilées", "latin": "Haliotis tuberculata", "domaine": "Biominéralisation", "echelle": "100 µm → 50 nm", "notice": "Composite naturel multipliant par 3 000 la ténacité du carbonate de calcium pur par déviation des fissures.", "espece": "nacre"}, {"i": 47, "appareil": "meb", "nom": "Trichomes glandulaires de Lavande", "sujet": "Poils étoilés protecteurs et glandes à huile essentielle", "latin": "Lavandula angustifolia", "domaine": "Botanique", "echelle": "300 µm → 500 nm", "notice": "Forêt de trichomes ramifiés abritant les réservoirs sécréteurs de terpènes aromatiques.", "espece": null}, {"i": 48, "appareil": "meb", "nom": "Bois de Conifère (Trachéides et Ponctuations)", "sujet": "Ponctuations aréolées à torus-margo filtrant la sève", "latin": "Pinus sylvestris", "domaine": "Anatomie du bois", "echelle": "200 µm → 100 nm", "notice": "Soupapes hydrauliques microscopiques empêchant la propagation des embolies gazeuses dans le xylème.", "espece": "bois"}, {"i": 49, "appareil": "meb", "nom": "Pattes de Gerris (Patineur d’eau)", "sujet": "Soies rainurées hydrophobes supportant la tension superficielle", "latin": "Gerris lacustris", "domaine": "Hydrodynamique", "echelle": "300 µm → 100 nm", "notice": "Aiguilles orientées à 20° portant des nanostries qui repoussent le ménisque d’eau sans le percer.", "espece": null}, {"i": 50, "appareil": "meb", "nom": "Émail dentaire humain mordancé", "sujet": "Prismes d’hydroxyapatite en trou de serrure et nanocristaux", "latin": "Homo sapiens", "domaine": "Odontologie", "echelle": "100 µm → 30 nm", "notice": "Faisceaux cristallins entrelacés formant le tissu le plus minéralisé (96%) du corps humain.", "espece": null}, {"i": 51, "appareil": "meb", "nom": "Aile antibactérienne de Cigale", "sujet": "Tapis de nanopiliers coniques perçant les membranes bactériennes", "latin": "Psaltoda claripennis", "domaine": "Nanotechnologie bio-inspirée", "echelle": "50 µm → 20 nm", "notice": "Effet bactéricide purement mécanique par étirement de la paroi sur des cônes espacés de 170 nm.", "espece": null}, {"i": 52, "appareil": "meb", "nom": "Zéolithe synthétique microporeuse", "sujet": "Cristaux cubiques aluminosilicatés à cages moléculaires", "latin": "Zéolithe LTA (4A)", "domaine": "Chimie des matériaux", "echelle": "50 µm → 20 nm", "notice": "Tamis moléculaire cristallin utilisé en catalyse et purification industrielle.", "espece": null}, {"i": 53, "appareil": "meb", "nom": "Circuit intégré Microprocesseur (Gravure)", "sujet": "Interconnexions cuivre et grilles de transistors nanométriques", "latin": "Puce CMOS Silicium", "domaine": "Microélectronique", "echelle": "100 µm → 10 nm", "notice": "Architecture métallique multicouche révélée après décapage ionique focalisé (FIB).", "espece": null}, {"i": 54, "appareil": "met", "nom": "Mitochondrie et Crêtes respiratoires", "sujet": "Membrane interne plissée et dimères d’ATP synthase", "latin": "Hépatocyte / Cardiomyocyte", "domaine": "Bioénergétique", "echelle": "3 µm → 2 nm", "notice": "Centrale d'énergie de la cellule : la chaîne respiratoire pompe des protons dans les replis de la membrane interne, les crêtes.", "espece": "mitochondrie"}, {"i": 55, "appareil": "met", "nom": "Synapse chimique neuronale", "sujet": "Vésicules synaptiques de 40 nm et fente de 20 nm", "latin": "Cortex cérébral", "domaine": "Neurobiologie", "echelle": "2 µm → 2 nm", "notice": "Bouton présynaptique chargé de vésicules de neurotransmetteurs face à la densité postsynaptique.", "espece": null}, {"i": 56, "appareil": "met", "nom": "Réticulum endoplasmique rugueux (Ergastoplasme)", "sujet": "Citernes tapissées de ribosomes (25 nm) en synthèse protéique", "latin": "Cellule acineuse pancréatique", "domaine": "Biologie moléculaire", "echelle": "3 µm → 5 nm", "notice": "Usine de traduction et de repliement des protéines sécrétées.", "espece": null}, {"i": 57, "appareil": "met", "nom": "Cil vibratile en coupe transversale (Axonème 9+2)", "sujet": "Neuf doublets de microtubules périphériques et bras de dynéine", "latin": "Épithélium trachéal", "domaine": "Cytosquelette", "echelle": "1 µm → 2 nm", "notice": "Moteur nanométrique universel des cils et flagelles eucaryotes.", "espece": null}, {"i": 58, "appareil": "met", "nom": "Appareil de Golgi (Dictyosome)", "sujet": "Empilement polarisé de saccules cis, médians et trans", "latin": "Cellule sécrétrice", "domaine": "Trafic membranaire", "echelle": "3 µm → 5 nm", "notice": "Centre de maturation, glycosylation et tri vésiculaire des protéines.", "espece": null}, {"i": 59, "appareil": "met", "nom": "Complexe du Pore Nucléaire", "sujet": "Octogone protéique de 120 nm traversant l’enveloppe nucléaire", "latin": "Noyau interphase", "domaine": "Transport nucléocytoplasmique", "echelle": "2 µm → 5 nm", "notice": "Porte sélective régulant le passage des ARN messagers et des protéines nucléaires.", "espece": null}, {"i": 60, "appareil": "met", "nom": "Bactériophage T4 infectant E. coli", "sujet": "Capside icosaédrique, gaine contractile et injection d’ADN", "latin": "Tevenvirinae T4", "domaine": "Virologie", "echelle": "500 nm → 1 nm", "notice": "Virus bactérien agissant comme une seringue moléculaire ancrée sur la paroi externe.", "espece": null}, {"i": 61, "appareil": "met", "nom": "Fibre de Collagène de type I", "sujet": "Périodicité axiale caractéristique de 67 nm (Bande D)", "latin": "Tendon / Derme", "domaine": "Matrice extracellulaire", "echelle": "2 µm → 2 nm", "notice": "Assemblage décalé de triples hélices de tropocollagène conférant la résistance mécanique aux tissus.", "espece": null}, {"i": 62, "appareil": "met", "nom": "Desmosome (Macula adherens)", "sujet": "Plaque dense de desmoplakine et filaments de kératine", "latin": "Épiderme", "domaine": "Jonctions cellulaires", "echelle": "1 µm → 2 nm", "notice": "Rivet moléculaire reliant solidement le cytosquelette de deux cellules épithéliales adjacentes.", "espece": null}, {"i": 63, "appareil": "met", "nom": "Polysome (Chapelet de Ribosomes)", "sujet": "Traduction simultanée d’un brin d’ARNm par plusieurs ribosomes", "latin": "Cytoplasme eucaryote", "domaine": "Biologie moléculaire", "echelle": "500 nm → 2 nm", "notice": "File hélicoïdale de sous-unités ribosomales 80S lisant le même message génétique.", "espece": null}, {"i": 64, "appareil": "met", "nom": "Gaine de Myéline (Nerf périphérique)", "sujet": "Enroulement en spirale de 40 bicouches de cellule de Schwann", "latin": "Nerf sciatique", "domaine": "Neurobiologie", "echelle": "5 µm → 2 nm", "notice": "Isolant électrique multicouche permettant la conduction saltatoire rapide de l’influx nerveux.", "espece": null}, {"i": 65, "appareil": "met", "nom": "Photorécepteur Rétinien (Bâtonnet)", "sujet": "Empilement de 1 000 disques membranaires riches en rhodopsine", "latin": "Rétine de vertébré", "domaine": "Neurosciences sensorielles", "echelle": "5 µm → 5 nm", "notice": "Capteur photonique biologique analogue aux thylakoïdes mais dédié à la vision nocturne.", "espece": null}, {"i": 66, "appareil": "met", "nom": "Centriole (Triplets de Microtubules 9×3)", "sujet": "Cylindre de 250 nm en roue de charrette au cœur du centrosome", "latin": "Centrosome animal", "domaine": "Division cellulaire", "echelle": "1 µm → 2 nm", "notice": "Centre organisateur du fuseau mitotique et corps basal des cils.", "espece": null}, {"i": 67, "appareil": "met", "nom": "Paroi Végétale et Plasmodesme", "sujet": "Canal cytoplasmique de 40 nm traversé par le desmotubule", "latin": "Parenchyme foliaire", "domaine": "Biologie végétale", "echelle": "2 µm → 2 nm", "notice": "Pont intercellulaire assurant la continuité symplasmique entre cellules végétales.", "espece": null}, {"i": 68, "appareil": "met", "nom": "Peroxysome à cœur cristalloïde", "sujet": "Inclusion paracristalline d’urate oxydase dans la matrice", "latin": "Hépatocyte de rat", "domaine": "Métabolisme cellulaire", "echelle": "2 µm → 5 nm", "notice": "Organite de détoxification du peroxyde d’hydrogène (catalase) et de β-oxydation.", "espece": null}, {"i": 69, "appareil": "met", "nom": "Capillaire glomérulaire rénal", "sujet": "Podocytes, pédicelles interdigités et membrane basale filtrante", "latin": "Cortex rénal", "domaine": "Physiologie rénale", "echelle": "5 µm → 5 nm", "notice": "Barrière d’ultrafiltration du sang dotée de diaphragmes de fente de 40 nm.", "espece": null}, {"i": 70, "appareil": "met", "nom": "Autophagosome à double membrane", "sujet": "Séquestration et recyclage d’organites sénescents", "latin": "Cellule en jeûne", "domaine": "Autophagie", "echelle": "2 µm → 5 nm", "notice": "Vésicule d'auto-nettoyage de la cellule ; ses mécanismes ont été élucidés par Y. Ohsumi (prix Nobel 2016).", "espece": null}, {"i": 71, "appareil": "met", "nom": "Réseau cristallin de Ferritine", "sujet": "Cages protéiques sphériques de 12 nm stockant 4 500 atomes de fer", "latin": "Rate / Foie", "domaine": "Biophysique structurale", "echelle": "200 nm → 0.5 nm", "notice": "Cages de protéine d'environ 12 nm qui stockent jusqu'à 4 500 atomes de fer ; le cœur minéral arrête les électrons sans coloration.", "espece": null}, {"i": 72, "appareil": "modele", "nom": "Molécule de Dihydrogène (H₂) — Liaison Covalente", "sujet": "Orbitales moléculaires liante σ1s et antiliante σ*1s", "latin": "H₂ (Longueur de liaison 74 pm)", "domaine": "Chimie quantique", "echelle": "400 pm → 10 pm", "notice": "Interférence constructive des fonctions d’onde de deux atomes d’hydrogène accumulant la densité électronique entre les deux protons.", "espece": null}, {"i": 73, "appareil": "modele", "nom": "Atome de Carbone (¹²C) — Hybridation sp³", "sujet": "Géométrie tétraédrique à 109,5° fondatrice de la chimie du vivant", "latin": "Carbone Z = 6 (1s² 2s² 2p²)", "domaine": "Chimie quantique", "echelle": "500 pm → 20 pm", "notice": "Combinaison linéaire d’une orbitale 2s et de trois orbitales 2p pointant vers les sommets d’un tétraèdre.", "espece": null}, {"i": 74, "appareil": "modele", "nom": "Cycle aromatique du Benzène (C₆H₆)", "sujet": "Anneaux délocalisés d’électrons π au-dessus et au-dessous du plan", "latin": "C₆H₆ (Rayon C–C = 139 pm)", "domaine": "Électronique moléculaire", "echelle": "600 pm → 20 pm", "notice": "Courant annulaire quantique stabilisant l’hexagone carboné par résonance.", "espece": null}, {"i": 75, "appareil": "modele", "nom": "Effet Tunnel Quantique à travers une Barrière", "sujet": "Transmission d’un paquet d’ondes à travers un mur de potentiel", "latin": "Équation de Schrödinger dépendante du temps", "domaine": "Mécanique quantique", "echelle": "1 nm → 10 pm", "notice": "Décroissance exponentielle de l’onde dans la zone classiquement interdite et émergence de l’autre côté.", "espece": null}, {"i": 76, "appareil": "modele", "nom": "Désintégration du Boson de Higgs (H⁰ → ZZ* → 4ℓ)", "sujet": "Canal d’or à quatre leptons (deux paires e⁺e⁻ / μ⁺μ⁻)", "latin": "m_H = 125,1 GeV/c²", "domaine": "Physique des hautes énergies", "echelle": "10 m → 10⁻¹⁸ m", "notice": "Reconstitution de l’événement emblématique de juillet 2012 au CERN révélant le champ de Brout-Englert-Higgs.", "espece": null}, {"i": 77, "appareil": "modele", "nom": "Désintégration du Boson H⁰ → γγ (Deux Photons)", "sujet": "Deux dépôts électromagnétiques intenses dos à dos dans l’ECAL", "latin": "Boucle de quark top / boson W", "domaine": "Physique des hautes énergies", "echelle": "10 m → 10⁻¹⁸ m", "notice": "Signature sans trace dans le trajectographe mais produisant deux tours cristallines brillantes dans l’ECAL.", "espece": null}, {"i": 78, "appareil": "modele", "nom": "Plasma de Quarks et de Gluons (Collision Pb–Pb)", "sujet": "Soupe primordiale déconfinée à 5 000 milliards de degrés", "latin": "Ion Lourd Plomb–Plomb (ALICE)", "domaine": "Chromodynamique quantique", "echelle": "15 fm → 0.1 fm", "notice": "Reproduction de l’état de la matière quelques microsecondes après le Big Bang.", "espece": null}, {"i": 79, "appareil": "modele", "nom": "Intrication d’une paire de Photons EPR", "sujet": "Corrélation non-locale de polarisation et violation des inégalités de Bell", "latin": "État singulet |Ψ⁻⟩", "domaine": "Information quantique", "echelle": "Indépendant de l’échelle", "notice": "Deux quanta partageant une fonction d’onde unique quelle que soit leur séparation spatiale.", "espece": null}, {"i": 80, "appareil": "modele", "nom": "Paires de Cooper en Supraconducteur BCS", "sujet": "Couplage électron-électron assisté par les phonons du réseau", "latin": "Condensat superfluide de charge 2e", "domaine": "Matière condensée", "echelle": "100 nm → 1 nm", "notice": "Onde macroscopique cohérente circulant sans aucune résistance électrique.", "espece": null}, {"i": 81, "appareil": "modele", "nom": "Cône de Dirac dans le Graphène", "sujet": "Quasiparticules relativistes sans masse effective sur réseau hexagonal", "latin": "Feuillet monoatomique de carbone", "domaine": "Nanophysique", "echelle": "2 nm → 50 pm", "notice": "Dispersion linéaire E(k) aux points K de la zone de Brillouin.", "espece": null}, {"i": 82, "appareil": "modele", "nom": "Nucléon (Proton uud) — Chromodynamique Quantique", "sujet": "Trois quarks de valence liés par un tube de flux de gluons colorés", "latin": "Proton (r_p ≈ 0,84 fm)", "domaine": "Interaction forte", "echelle": "2 fm → 0.05 fm", "notice": "99% de la masse du proton provient de l’énergie cinétique et des champs de gluons (E = mc²).", "espece": null}, {"i": 83, "appareil": "modele", "nom": "Production d’une paire Quark Top – Antitop (tt̄)", "sujet": "La particule élémentaire la plus lourde connue (172,7 GeV)", "latin": "Désintégration en b-jets et bosons W", "domaine": "Modèle Standard", "echelle": "10 m → 10⁻¹⁸ m", "notice": "Événement spectaculaire à multiples jets hadroniques et vertex secondaires de quarks b.", "espece": null}, {"i": 84, "appareil": "modele", "nom": "Oscillation de Neutrinos (ν_e ↔ ν_μ ↔ ν_τ)", "sujet": "Battement quantique entre états de saveur et états de masse", "latin": "Matrice PMNS", "domaine": "Physique des neutrinos", "echelle": "Échelle de phase quantique", "notice": "Transformation spontanée d’un neutrino en vol prouvant que sa masse n’est pas nulle.", "espece": null}, {"i": 85, "appareil": "modele", "nom": "Variété de Calabi-Yau à 6 Dimensions Compactifiées", "sujet": "Géométrie des dimensions supplémentaires de la théorie des supercordes", "latin": "Quintique dans CP⁴ (Spéculatif)", "domaine": "Théorie des cordes", "echelle": "10⁻³⁵ m (Planck)", "notice": "Topologie interne déterminant les familles de particules et leurs couplages dans les modèles à 10 dimensions.", "espece": null}, {"i": 86, "appareil": "modele", "nom": "Mousse Quantique d’Espace-Temps (Wheeler)", "sujet": "Fluctuations métriques à l’échelle de la longueur de Planck", "latin": "ℓ_P = √(ℏG/c³) ≈ 1,6×10⁻³⁵ m", "domaine": "Gravité quantique", "echelle": "10⁻³⁵ m", "notice": "Turbulence géométrique spéculative où la notion lisse d’espace-temps cède la place à des fluctuations quantiques.", "espece": null}, {"i": 87, "appareil": "modele", "nom": "Réseau de Spin (Gravité Quantique à Boucles)", "sujet": "Quanta élémentaires d’aire et de volume d’espace", "latin": "Graphe de spin SU(2) (Spéculatif)", "domaine": "Gravité quantique", "echelle": "10⁻³⁵ m", "notice": "Représentation discrète de la géométrie spatiale par nœuds de volume et liens de surface quantifiés.", "espece": null}, {"i": 88, "appareil": "modele", "nom": "Condensat de Bose-Einstein (Rubidium-87)", "sujet": "Super-atome macroscopique à 100 nanokelvins", "latin": "⁸⁷Rb (Interférence d’ondes de matière)", "domaine": " Gaz quantiques ultrafroids", "echelle": "100 µm → 100 nm", "notice": "Recouvrement des longueurs d’onde thermiques de de Broglie fusionnant des milliers d’atomes en un seul état quantique.", "espece": null}, {"i": 89, "appareil": "modele", "nom": "Création de paire Électron–Positron (γ → e⁻ + e⁺)", "sujet": "Matérialisation d’un photon gamma en matière et antimatière", "latin": "Seuil 2m_e c² = 1,022 MeV", "domaine": "Électrodynamique quantique", "echelle": "10 cm → 1 pm", "notice": "Deux spirales de sens opposés s’enroulant dans le champ magnétique à partir d’un vertex neutre.", "espece": null}];
  var ESP = { ESPECES: ESPECES, ATLAS: ATLAS, liste: function (appareil) { return Object.keys(ESPECES).filter(function (k) { return !appareil || ESPECES[k].appareil === appareil; }); } };
  g.ESPECES_REF = ESP;
  if (typeof module !== 'undefined') module.exports = ESP;
})(typeof window !== 'undefined' ? window : globalThis);
