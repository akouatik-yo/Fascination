# Ce que les parcours actuels mesurent en double, et ce qui n’est jamais essayé

Source : `essais-parcours.js` (20 parcours, 389 étapes), durées recalculées avec la formule du robot (`essais.js`, `etapes`), fermeture comprise, questions non comptées. Total estimé : 102 min. Ce sont des estimations, pas des chronos.

## 1. Doublons

| famille | passages en trop | temps perdu |
|---|---|---|
| Ouvertures répétées (hors endurance) | 19 | 7 min |
| Scènes et actions | 15 | 5 min |
| Fracas : niveaux et tirs | 10 | 2 min |
| Écoute et coupure du son | 7 | 1 min |
| **total des doublons** | **51** | **15 min** |

À part : les parcours 13 et 14 (endurance) rouvrent exprès les mêmes modules (6 min). Ce n’est pas un doublon de mesure si l’on garde une seule série d’endurance.
Autre perte, non chiffrée ci-dessus : la coupure du son par le menu (« le menu : couper le son », au doigt) est rejouée dans chaque parcours alors que le bouton est commun à tous les modules.

## 2. Tous les doublons, module par module

Format : étape (nombre de passages, parcours), secondes en trop.

- **fracas** (202 s) : ouverture ×5 (P2, P3, P8, P12, P20) 85 s ; tir d’Armageddon 1 ×3 (P2, P3, P8) 23 s ; Armageddon : la pièce montée ×3 (P2, P3, P8) 22 s ; tir au chapitre 5 ×2 (P2, P8) 12 s ; tir au chapitre 1 ×2 (P3, P8) 12 s ; tir au chapitre 2 ×2 (P3, P8) 12 s ; chapitre 5, curling ×2 (P2, P8) 10 s ; chapitre 1, la fête ×2 (P3, P8) 10 s ; chapitre 2, la cuisine ×2 (P3, P8) 10 s ; le menu : couper le son ×2 (P3, P8) 6 s
- **lucioles** (124 s) : ouverture ×3 (P2, P5, P20) 45 s ; l’arbre-phare ×2 (P2, P5) 24 s ; le chemin ×2 (P2, P5) 21 s ; la vallée ×2 (P2, P5) 19 s ; son ×2 (P2, P5) 9 s ; le menu : couper le son ×2 (P2, P2) 6 s
- **phare** (114 s) : ouverture ×3 (P1, P2, P5) 45 s ; la sculpture et ses ombres ×3 (P1, P2, P5) 33 s ; la mer ×2 (P2, P5) 27 s ; son ×2 (P2, P5) 9 s
- **asteria** (98 s) : ouverture ×3 (P2, P7, P12) 45 s ; Soleil de près ×2 (P2, P7) 27 s ; Saturne et ses anneaux ×2 (P2, P7) 25 s
- **rouages** (94 s) : ouverture ×2 (P2, P4) 39 s ; l’éclaté ×2 (P2, P4) 19 s ; la vue en mouvement ×2 (P2, P4) 15 s ; la vue entière ×2 (P2, P4) 12 s ; son ×2 (P2, P4) 9 s
- **murmuration** (65 s) : le marais au couchant ×2 (P2, P6) 31 s ; ouverture ×2 (P2, P6) 25 s ; son ×2 (P2, P6) 9 s
- **paillasse** (52 s) : le microscope ×2 (P2, P9) 27 s ; ouverture ×2 (P2, P9) 25 s
- **feu** (43 s) : le foyer ×2 (P1, P15) 25 s ; ouverture ×2 (P1, P15) 18 s
- **refuge** (39 s) : le choix du village ×2 (P1, P16) 21 s ; ouverture ×2 (P1, P16) 18 s
- **maladroits** (20 s) : ouverture ×2 (P1, P16) 20 s
- **herbier** (20 s) : ouverture ×2 (P1, P10) 20 s
- **grenier** (20 s) : ouverture ×2 (P19, P20) 20 s
- **mycelium** (18 s) : ouverture ×2 (P2, P15) 18 s
- **cymatique** (6 s) : le menu : couper le son ×2 (P10, P10) 6 s

## 3. Jamais essayé

Compté d’après `experiences.json`. « Essayé » = une étape actuelle la joue (avec ou sans preuve). Les gestes lancés à l’aveugle par le robot (glisser, pincer) sur une scène ne valent pas essai du geste propre à la scène.

| famille | trouvées | essayées | en partie | jamais |
|---|---|---|---|---|
| Expériences propres | 1392 | 164 | 5 | 1223 |
| Boutons communs, entrée, sortie | 298 | 110 | 0 | 188 |
| **Total** | 1690 | 274 | 5 | 1411 |

Par type (propres et communs) :

| type | trouvées | jamais |
|---|---|---|
| action | 317 | 308 |
| commun | 212 | 188 |
| scène | 157 | 126 |
| niveau | 156 | 122 |
| mode | 119 | 108 |
| geste | 114 | 95 |
| réglage | 99 | 94 |
| expérience | 93 | 73 |
| atelier | 87 | 59 |
| spectacle | 77 | 68 |
| entrée | 43 | 0 |
| sortie | 43 | 0 |
| export | 41 | 41 |
| outil | 39 | 37 |
| fiche | 36 | 35 |
| panneau | 27 | 27 |
| son | 8 | 8 |
| manette | 8 | 8 |
| capteur | 7 | 7 |
| voix | 4 | 4 |
| voix/caméra | 2 | 2 |
| caméra | 1 | 1 |

## 4. Module par module (expériences propres jamais essayées)

### abysses : 38 jamais sur 40
- scène (14) : La descente ; Le jardin pélagique ; Les peignes de lumière ; La plaine psychédélique ; Le noir habité ; Les grandes profondeurs ; Les tours blanches ; Les fumeurs noirs ; La plaine abyssale ; Le lac sous la mer ; La chute de baleine ; La forêt de verre ; La fosse ; Noir habité : compte à rebours et extinction
- action (7) : Sonar ; Fermer mon voyage ; Fermer la régie ; Reprendre la plongée ; Spectacle ; Poste de bord ; Réglages d’origine
- mode (5) : Phares ; Viser ; Piloter ; Mon voyage (compositeur d'escales) ; Spectacle : régie à 15 pads
- fiche (3) : Qui est-ce ? ; Fiches ; Guide
- réglage (5) : Vue ; Finesse du rendu ; Diffusion et ondulations ; Neige marine ; Halo des organismes
- geste (3) : Toucher un animal pour le suivre ; Appui long et glissé filtré (pilotage) ; Pincer pour s'approcher
- son (1) : Sons de l'hydrophone
- boutons communs jamais essayés : son, pause et reprise, vitesse du temps, avancer, reculer, précédent, suivant, photo, cacher les boutons puis les ramener, grossir, rapetisser, recentrer

### aquareve : 84 jamais sur 85
- atelier (10) : La feuille blanche ; Atelier de lumière ; La rive aux saules ; Les nénuphars ; La lumière en direct ; Le vieux moulin ; Les châtaigniers ; La prairie inondée ; Le guetteur bleu ; Régie : huit éclairages
- expérience (7) : Les chutes de papier ; Le trait bleu ; Trois feuilles de chêne ; La réserve au doigt ; La bande oblique ; L’auréole satinée ; Le baiser de l’eau
- spectacle (16) : L’Isle au petit matin ; Le martin-pêcheur ; Le guetteur blanc ; Le ciel renversé ; Sève des aurores ; Après la pluie ; L’averse ; Le courant ; La fleur de feu ; Le sous-bois ; Le jardin des racines inversées ; L’œil de l’eau ; Le nœud de lumière ; La rivière intérieure ; Le jardin des fréquences ; Contempler en boucle
- panneau (3) : lumiere ; versions ; Expert
- mode (10) : Palette ; Sécher ; Protéger ; Pente ; Décaler la pointe au-dessus du doigt ; Le peintre parle ; Le bruit de la rivière ; Mon tableau : la séance rejouée ; Comparer A / B ; Essais guidés (Guide, onglet Défis)
- action (18) : Annuler ; Au tableau ; Rejouer ; Oublier ; Fermer ; Goutte sur B ; A à gauche ; A à droite ; Garder A ; Garder B ; Quitter ; Spectacle ; Peindre ; Pupitre ; Eau claire ; Mon tableau ; Humecter les douze godets ; Notes, crédits et diagnostic
- réglage (6) : Papier ; Zoom ; Séparateur ; Couleur ; Finesse de la grille ; Dernières pages terminées
- outil (1) : Peindre
- fiche (1) : Guide
- export (6) : Enregistrer le travail (.aqm) ; Rouvrir un travail (.aqm) ; Image PNG de la feuille ; Image avec les effets de lumière ; Enregistrer puis rouvrir un travail .aqm ; Image PNG de la feuille (avec et sans effets)
- geste (3) : Peindre au doigt ; Matières : gomme de réserve, grain, torchon, satiné ; Rincer, mélanges et dosage
- capteur (1) : Pencher la feuille (inclinaison)
- son (2) : Bruit de rivière et peintre qui parle ; Musique de l'appareil, fichier ou micro pour la lumière
- boutons communs jamais essayés : son, pause et reprise, vitesse du temps, précédent, suivant, photo, cacher les boutons puis les ramener, grossir, rapetisser, recentrer, garder

### arachnofolies : 32 jamais sur 33
- scène (12) : L’argiope frelon ; La zygielle ; L’uloboride ; L’hyptiote ; La linyphie ; L’agélène ; L’atype ; Le théridion ; L’argyronète ; L’araignée à bolas ; La deinopis ; Les espèces d'araignées (13 fiches)
- spectacle (1) : Le songe d’Iris
- atelier (1) : La harpe de rosée
- expérience (1) : L’oreille au moyeu
- action (3) : Arrêter le voyage ; Premier fil ; Régie des scènes
- réglage (3) : Rosée ; Vent ; Heure
- mode (3) : Masquer les araignées ; Textes discrets ; Voyage
- fiche (2) : Fiches ; À propos, gestes et clavier
- panneau (1) : Expert
- geste (3) : Jouer de la harpe de soie ; Lancer une proie dans la toile ; Pincer un fil hors harpe, rosée qui glisse
- outil (1) : Perles de rosée (réglage) et chantier
- son (1) : Écouter la toile et nappes par scène
- boutons communs jamais essayés : son, pause et reprise, vitesse du temps, avancer, reculer, précédent, suivant, photo, cacher les boutons puis les ramener, grossir, rapetisser, recentrer

### artifice : 44 jamais sur 46
- spectacle (1) : Le spectacle sur l’étang
- scène (1) : Le magasin
- atelier (6) : Le bac à sable ; Le compositeur ; Composer : frise à quatre pistes, ajouter, glisser, zoomer ; Vue liste, réglages d'une pièce, vue de plan, aperçus ; Régie : 19 pads ; Bac à sable : poser, mécher, ordonner, briquet
- niveau (1) : La régie
- action (18) : Tirer ; Autre programme ; Dupliquer ; En tas ; Miroir ; Palette ; Pivoter ; Incliner ; Supprimer ; Aucune ; Tout choisir ; Tout faire péter ; Remettre en place ; Refaire ; Forme ; Exemples, mèches, vider ; Annuler ; Le ciel en ce moment
- outil (5) : Choisir ; Poser ; Mèche ; Briquet ; Ordre
- mode (2) : Spectacle automatique ; Forme : tracé libre et figures
- réglage (6) : Décor ; La Lune et les planètes ; Nuit ; Traînées ; Halo ; Fumée
- fiche (1) : À propos, crédits
- export (2) : Garder, dupliquer, exporter un programme (copie HTML) ; Importer une musique et la garder (analyse du tempo)
- manette (1) : Manette virtuelle du bac
- boutons communs jamais essayés : pause et reprise, vitesse du temps, photo, grossir, rapetisser, recentrer, garder

### asteria : 47 jamais sur 51
- scène (22) : L’Univers observable ; Andromède ; Le Tourbillon ; Le Sombrero ; Le grand amas d’Hercule ; La fournaise stellaire ; Les galaxies ; La nébuleuse rose ; Orion au télescope ; Les Piliers de la Création ; La Lagune ; Le Papillon ; La Bulle ; La Tarentule ; Les Pléiades ; Barnard 68 ; L’Hélice ; Le Crabe ; Le Berceau ; Nyx, qui n’existe pas ; La comète de Halley ; Les aurores polaires
- expérience (6) : La collision ; Le trou noir ; Le pulsar ; Les familles d’étoiles ; La vitesse de la lumière ; L’éclipse
- spectacle (1) : Le voyage
- panneau (4) : Instruments ; Les escales du voyage ; Créateur de systèmes ; Carnet de bord
- fiche (2) : Les fiches des astres ; Carnet, crédits et liens de sources
- action (3) : Explorer ici ; Vue système ; Au hasard
- mode (5) : Noms ; Sondes ; Cadre de laiton ; Créateur de systèmes (atelier) ; Sondes et noms
- réglage (2) : Luminosité de l’image ; Éclats lumineux
- geste (1) : La Terre et la Lune : jour, nuit, anneaux
- son (1) : Un caractère sonore par destination
- boutons communs jamais essayés : pause et reprise, vitesse du temps, avancer, reculer, précédent, suivant, photo, néon, cacher les boutons puis les ramener, grossir, rapetisser, recentrer, profil

### auberge : 23 jamais sur 24
- scène (2) : Le vestibule ; La galerie
- expérience (6) : Les deux voyageurs ; Le photographe ; L’escalier ; La table aux miroirs ; La galerie qui oublie ; Les silhouettes
- atelier (2) : Mon tour à moi ; Atelier des illusions : cinq familles, défi à deux ou seul
- spectacle (1) : Le bal des apparences
- réglage (1) : Vue
- mode (1) : Révéler
- action (7) : Départs ; Régler ; Recommencer ; Pourquoi ? ; Entrée ; Carnet ; Le bal
- export (1) : Carnet exportable
- geste (2) : Deux doigts pour s'approcher, toucher de découverte ; Les gestes 3D (masque, objets)
- boutons communs jamais essayés : précédent, suivant, photo, cacher les boutons puis les ramener

### badaboum : 32 jamais sur 34
- niveau (16) : La Tour Pluvier ; Grand Hôtel Moderne ; La barre des Acacias ; La noix ; Le champignon ; Le grand oui ; Les trois silos ; Le viaduc aux chèvres ; Le ponton ; Les clés ; Concerto pour pont et grue ; Le canard part ; M. le Maire se montre ; La roue libre ; La rue des Soupirs ; Réussir une mission et son verdict
- atelier (1) : Chantier libre
- action (10) : Annuler ; Refaire ; Tout enlever ; Poser les charges ; Souffle dessus ; Retour ; Revoir ; Accueil ; Missions ; Chantier libre
- réglage (1) : Caméra
- geste (2) : Poser les charges et régler l'heure ; Souffle dessus (chute)
- mode (1) : Le film : six caméras, Revoir
- manette (1) : Manette des ateliers à la pose
- boutons communs jamais essayés : son, pause et reprise, vitesse du temps, avancer, reculer, cacher les boutons puis les ramener, grossir, rapetisser, recentrer

### blob : 12 jamais sur 14
- expérience (2) : Le labyrinthe ; Les chemins de fer
- spectacle (1) : Le cinéma de Saint-Flocon
- action (2) : Vrai appareil ; Carnet
- réglage (1) : Parfum
- geste (4) : Malaxer la gélatine au doigt ; Nourrir le blob (scène nourrir) ; Conduire les chemins de fer ; Labyrinthe : guider
- mode (2) : Vrai appareil / bête de la gelée ; La bande-annonce (au bout d'une partie)
- boutons communs jamais essayés : son, pause et reprise, vitesse du temps, précédent, suivant, photo, cacher les boutons puis les ramener, grossir, rapetisser, recentrer

### bulles : 7 jamais sur 14
- action (3) : Une bulle ; L’établi ; Mesurer
- geste (3) : Souffler au micro ; Créer, crever, pincer une bulle au doigt ; Pincer pour reculer jusqu'à l'établi
- mode (1) : Mesurer (banc)

### chaos : 15 jamais sur 16
- expérience (5) : Les deux fils de l’orage ; Les traversées ; Deux cuves ; Le couplage ; La dentelle des points
- atelier (1) : Le tailleur
- action (6) : Revoir naître ; Recommencer ; Départs ; Régler ; Carnet ; Défilé
- geste (1) : Manipuler chaque banc au doigt (voliere, turing, couplage…)
- mode (2) : Défilé (spectacle des tissages) ; Départs et réglages d'un banc
- boutons communs jamais essayés : pause et reprise, photo

### cherche : 16 jamais sur 16
- niveau (8) : Le grand livre ; Le château, un jour de fête ; Le chantier de la fourmilière ; La gare des grands départs ; La boutique vue en coupe ; La grande ville sous la mer ; Le marché de Noël ; Indice en quatre temps et chaud-froid
- mode (1) : La loupe
- action (4) : Le livre ; Sommaire ; Six grands ; Reprendre
- geste (3) : Deviner : toucher le coupable sur un tableau ; Doigt maintenu : loupe puis lever ; Feuilleter, sommaire, double toucher
- boutons communs jamais essayés : son, grossir, rapetisser, recentrer

### cristal : 20 jamais sur 22
- scène (1) : La cabane
- expérience (3) : Le flocon ; La vitre ; La cuve
- spectacle (1) : La lanterne
- réglage (1) : Outil
- action (8) : En plaque ; Départs ; Régler ; Recommencer ; plaque ; Cabinet ; Un hiver ; Cabane
- fiche (1) : Atlas
- geste (4) : Faire pousser un flocon (doigt, givre, buée) ; Vitre givrée et jumelles ; Lanterne et optique ; Cuve et solutions (pierres)
- mode (1) : Un hiver (spectacle)
- boutons communs jamais essayés : pause et reprise, photo

### cymatique : 18 jamais sur 23
- réglage (1) : Instruments
- action (9) : Arrêter ; Ramasser ; Carnet ; Instrument ; Spectacle ; Console ; Le micro ; Une musique de l’appareil ; Réglages d’origine
- fiche (1) : Comment jouer
- geste (4) : Ramasser une figure (appui long) et son carnet ; Le micro et une musique de l'appareil pilotent la note ; Tirer le bouton de laiton, coucher les flammes, toucher nœud ou ventre ; Balayer, verser, frapper, loupe, doigt invisible
- export (1) : Exporter une figure (image) et tout le carnet
- mode (1) : Enregistrer en direct (courbe, gestes)
- manette (1) : Manette : stick droit = la note
- boutons communs jamais essayés : pause et reprise, photo, cacher les boutons puis les ramener, grossir, rapetisser, recentrer, garder

### eau : 31 jamais sur 32
- scène (4) : La côte ; La longue plage ; La baie et le port ; Le récif
- expérience (12) : La mare ; La cuve à ondes ; La goutte ; La mer croisée ; Le bassin, fond plat ; La vague plongeante ; La barre de sable ; Le mur ; La plage douce ; La plage très douce ; La plage raide ; Le récif en marche
- atelier (1) : Le piano des marées
- spectacle (1) : Le grand voyage de l’eau
- fiche (3) : Atlas ; Fiche d’ici ; Atlas et fiche d'ici
- action (2) : Guidées ; Voyage
- outil (3) : outils ; eau-regle ; son
- geste (3) : Façonner le fond (digues, sable) ; Mesurer à la règle ; Faire des vagues au doigt
- export (1) : Exporter et importer un terrain
- mode (1) : Les cuves du laboratoire (mare, goutte, croisée)
- boutons communs jamais essayés : pause et reprise, photo

### egide : 46 jamais sur 47
- niveau (2) : La nuit des ferrailleurs ; La régie libre
- expérience (1) : Le cabinet des arcs
- atelier (4) : L’iris électrique ; La cour aux éclairs ; Le globe 3D ; La sculpture
- spectacle (7) : Voûte de lumière ; Spectre ; Prisme ; La grande araignée ; La vallée s’éveille ; Nuit d’orage ; Sous la voûte
- scène (16) : Les coulisses ; Spectre originel ; Spectre intermédiaire ; Spectre · variante ; Prisme · variante ; Synthé · variante ; La trouée ; L’écho du lac ; La première cour ; La cour parallèle ; Le globe parallèle ; Le premier croquis ; Orage amélioré ; Le premier globe ; Orage de transition ; Cour de transition
- action (4) : Surcharge ; Recommencer ; Éruption ; Impulsion
- réglage (4) : Gaz ; Pétales ; Énergie ; Éclat des éclairs
- mode (4) : Ralenti ; Oscillo ; Démonstration ; Régie libre : huit touches, verrou, sept combinaisons
- fiche (1) : Notice
- geste (3) : Plasma sous plusieurs doigts ; Écarter deux doigts (iris) ; Appuyer dans le ciel : éclair et tonnerre
- boutons communs jamais essayés : son, pause et reprise, cacher les boutons puis les ramener

### ferrofluide : 29 jamais sur 32
- expérience (5) : Le dipôle ; Le hérisson géant ; Le damier ; La première pointe ; La couronne
- scène (1) : La mer calme
- outil (2) : Aimant ; Tourner
- réglage (11) : Danses ; Force des aimants ; Distance des aimants ; moyenne ; Lumière ; Volume de liquide ; Espacement des pointes ; moyen ; Viscosité ; fluide ; Qualité
- mode (3) : Inverser ; Champ ; Inclinaison (capteur)
- action (2) : Apaiser ; Retirer
- fiche (1) : Notice
- panneau (1) : Expert
- geste (2) : Promener l'aimant au doigt ; Tourner la coupelle
- capteur (1) : Inclinaison par capteur
- boutons communs jamais essayés : photo, cacher les boutons puis les ramener, grossir, rapetisser, recentrer

### feu : 35 jamais sur 40
- scène (2) : Le feu dans l’herbe ; La boule de feu
- outil (9) : Lancer ; Souffler ; Eau ; Essence ; Pétard ; Sels ; Lycopode ; Comète ; Bûches
- voix/caméra (1) : Au micro
- réglage (8) : Quel sel ; Feu ; Tirage ; Gravité ; Oxygène ; Halo ; Humidité ; Calcul
- action (3) : Une bûche de plus ; Revenir aux trois bûches ; Rallumer
- mode (4) : Le feu s’entretient seul ; Vue thermique ; Fumée ; Étincelles
- panneau (3) : Modèles ; Les seize ; Carnet
- fiche (1) : Notice
- geste (1) : Lancer les objets du tiroir (45 objets, 5 familles)
- atelier (1) : Atelier : matériaux et pièces, propagation au contact
- niveau (1) : Réussir une épreuve et étoile
- voix (1) : Souffler sur le feu au micro
- boutons communs jamais essayés : pause et reprise, photo, cacher les boutons puis les ramener

### fourmiliere : 31 jamais sur 32
- scène (5) : Le jardin ; La prairie ; La canopée ; Le bivouac ; Les tropiques
- expérience (3) : Le double pont ; La frontière ; Les rencontres
- action (4) : Arrêter le voyage ; Ma fourmi ; Journal ; Régie des scènes
- outil (1) : Du sucre
- réglage (4) : Outils ; Vue ; Expériences ; Ambiance
- mode (8) : Odeurs ; Écouter ; Journée et nuit en boucle ; Évènements au hasard ; Anneau et étiquette de suivi ; Textes discrets ; Garder ma colonie ; Voyage
- fiche (2) : Fiches ; À propos, gestes et clavier
- panneau (1) : Expert
- niveau (1) : Les quinze expériences guidées (goutte de sucre, bouchon, brindille, averse, raid, migration, double pont…)
- geste (2) : Poser sucre, obstacle, proie ; Suivre ma fourmi
- boutons communs jamais essayés : son, pause et reprise, vitesse du temps, précédent, suivant, photo, néon, grossir, rapetisser, recentrer

### fracas : 87 jamais sur 119
- niveaux (60 sur 80) : aquarium, balance, ag-carillon, soupe, ag-maneges, glacons, arm-conserves, ar-reserve, ag-cage, chut, bonde, ag-cascade, rasoir, ag-lustre, flottille, arm-docks, ar-lavoir, lune, manege, ag-mobile, force, ag-butoirs, ballons, arm-cyclone, ar-foraine, ag-gel, pingouin, banquise-pont, ag-patinoire, igloo, ag-pont-glace, avalanche, arm-glaces, ar-glacier, ag-pendule, corneille, circuit, ag-contacts, robot, ag-aimant, paratonnerre, arm-radio, ar-centrale, ag-banquet, pharaon, meche, ag-etages, souris, ag-poudriere, malle, arm-tours, ar-demenagement, ag-liege, machiniste, orage, ag-degel, dragon, ag-tour, odette, arm-inventaire
- spectacle (1) : Le cinéma
- action (18) : À moi ; Quitter ; Essayer ; Annuler ; Refaire ; But ; Boules ; Décor ; Retour à l’atelier ; Recommencer ; La facture ! ; But ; Niveaux ; Carnet ; Atelier ; Cinéma ; Montages ; Mesurer la fluidité
- mode (2) : Lier ; Tous les chapitres ouverts
- panneau (1) : Expert
- geste (1) : Avance rapide, ralenti tortue, reculer un tir
- atelier (2) : Atelier : poser, lier, but, boules, décor, essayer ; Atelier : manette virtuelle
- export (1) : Garder, exporter, importer un montage
- fiche (1) : La facture et l'écran de fin
- boutons communs jamais essayés : pause et reprise, vitesse du temps, avancer, reculer, précédent, suivant, photo, cacher les boutons puis les ramener, grossir, rapetisser, recentrer

### graveur : 11 jamais sur 13
- atelier (2) : L’harmonographe ; La table aux deux fils
- spectacle (1) : Le bal des machines
- action (3) : dessins ; Carnet ; Machine
- geste (3) : Compas à roues et petit train ; Table aux deux fils (deux doigts) ; Graver le cuivre et passer la presse
- export (1) : Carnet : PNG, SVG, fichier réimportable
- mode (1) : Le bal des machines
- boutons communs jamais essayés : pause et reprise

### grenier : 58 jamais sur 62
- niveau (20) : Le petit-déjeuner ; La rivière boudeuse ; Monte là-haut ; La tête en bas ; La boucle parfaite ; Tic-tac ; La tournée du facteur ; Le sommeil du chat ; Le carambolage interdit ; La tour de tasses ; Le métronome ; La course ; La photo de famille ; La porte trop basse ; Aller et retour ; Pile sur le paillasson ; La soupe ; Le grand train ; Les trois goûters ; La Compagnie
- action (20) : Annuler ; Refaire ; Cartes ; La grue ; Au grenier ; Carnet ; Essayer ; Tout seul ; Atelier ; Ranger ; Quitter ; Partir ! ; Au départ ; Quitter le défi ; Carnet ; Banc ; Le ciel : heure et saison ; La grue remet tout sur les rails ; Repartir du réseau d’ouverture ; Grenier vide
- réglage (2) : Lieux ; Vue
- outil (5) : Main ; Voie ; Terrain ; Pièces ; Gomme
- fiche (1) : Les étoiles
- mode (1) : N’importe quoi !
- export (3) : Exporter ce réseau ; Reprendre un fichier ; Exporter puis reprendre un réseau
- geste (5) : Poser, tourner, gommer des pièces de voie ; Sculpter le terrain ; La grue et la remise sur rails ; Provoquer un déraillement ; Cartes du grenier et carnet (découvertes, raretés, photos)
- manette (1) : Manette virtuelle à la pose
- boutons communs jamais essayés : pause et reprise, vitesse du temps, photo, cacher les boutons puis les ramener, grossir, rapetisser, recentrer, garder

### herbier : 27 jamais sur 31
- scène (1) : Explorer
- expérience (1) : La carte de Julia
- atelier (3) : La papeterie ; La planche bleue ; Le livre
- niveau (1) : Les jeux
- réglage (3) : Lieux ; Ateliers ; Miroirs
- action (9) : Matières ; Voyage ; Surprends-moi ; Julia ; Épingles ; À la planche ; Le livre ; Voyager sur ma musique ; Arrêter la musique
- mode (2) : Diagnostic (relevé) ; Spirale sans fin
- fiche (1) : Aide
- geste (4) : Explorer : glisser, pincer, plonger ; Carte de Julia au doigt ; Épingler, Surprends-moi, À la planche ; Le livre des planches
- son (1) : Voyager sur sa musique
- export (1) : Enregistrer une planche
- boutons communs jamais essayés : pause et reprise, vitesse du temps, avancer, reculer, précédent, suivant, photo, cacher les boutons puis les ramener, grossir, rapetisser, recentrer

### iles : 9 jamais sur 13
- expérience (2) : La casserole ; Les deux plaques
- scène (1) : Le palais des orgues
- action (3) : Départs ; Régler ; Voyage
- geste (1) : Doigt dans la casserole, plaques, orgues, Bénard
- mode (2) : Grand voyage des Îles ; Départs et réglages d'un banc
- boutons communs jamais essayés : pause et reprise, photo

### kaleidoscope : 31 jamais sur 32
- atelier (5) : Les perles ; L’huile ; Le doreur ; Le phosphore ; Le bain marbré
- scène (3) : La nef ; La lanterne ; Le néon
- spectacle (1) : La nuit des verriers
- niveau (1) : L’orgue
- réglage (1) : Lieux
- action (7) : Au tube ; Refermer ; Arrêter ; Ouvrir ; Reculer ; La Nuit ; Orgue
- panneau (3) : Mouvements ; Verrerie ; Miroirs
- mode (2) : Promenade ; Lumière du jour
- export (3) : Exporter ; Importer ; Sauver, Mes compositions, exporter, importer
- fiche (1) : Gestes et crédits
- geste (3) : Tourner le tube, pincer ; Double toucher : plein écran ; Chambre ouverte : poignée de cuivre, verrerie, miroirs
- son (1) : Chocs de verre et nappe
- boutons communs jamais essayés : son, avancer, reculer, photo, néon, cacher les boutons puis les ramener, grossir, rapetisser, recentrer, garder

### lave : 17 jamais sur 18
- scène (3) : La lampe de 1973 ; La nappe ; Psyché : treize gouttes teintes
- spectacle (1) : Psyché
- outil (4) : Remuer ; Chauffer ; Refroidir ; Lire
- réglage (3) : Couleurs ; puissance ; Particules
- mode (3) : Allumée ; Voir la chaleur ; Décor
- action (1) : Recommencer
- panneau (1) : Notice
- geste (1) : Remuer, chauffer, refroidir, lire la cire
- boutons communs jamais essayés : son, pause et reprise, vitesse du temps, photo, cacher les boutons puis les ramener, grossir, rapetisser, recentrer

### lois : 20 jamais sur 21
- expérience (3) : La ménagerie ; Le damier ; Deux destins
- action (11) : Fini ; Couvercle ; Rejumeler ; Superposer ; Copier ; Dessiner ; Greffon ; Départs ; Régler ; Carnet ; La nuit
- geste (4) : Semer une cellule ou une goutte ; Soulever le couvercle (loi de la copie) ; Destins : la copie et la lueur chaude ; Réglette du temps (tirer la pause)
- mode (1) : La nuit (spectacle en cinq actes)
- export (1) : Dessiner et copier un motif
- boutons communs jamais essayés : son, pause et reprise, avancer, reculer, photo

### lucioles : 4 jamais sur 12
- action (3) : Arrêter ; Refermer la haie ; Mesurer
- geste (1) : Approcher la femelle et le mâle

### lumiere : 15 jamais sur 18
- atelier (6) : La conduite ; Atelier : poser un projecteur et régler ; Console : pads, fondu, A/B ; Conduite : tableaux enchaînés ; Atelier laser : tracer ; Catalogue des projecteurs
- scène (1) : Le catalogue des projecteurs
- spectacle (1) : Les spectacles
- panneau (1) : Réglages de la lumière
- export (2) : Exporter ; Exporter et rouvrir une scène
- fiche (1) : Guide
- action (2) : À l’atelier ; Spectacles
- mode (1) : Les spectacles (un par lieu : concert, club, théâtre, plein air, cathédrale, étang, dôme)
- boutons communs jamais essayés : son, cacher les boutons puis les ramener

### lutherie : 17 jamais sur 29
- mode (2) : Notes justes ; Disque
- action (4) : Atelier ; Écoute-le ; Silence ; Cette position = à plat
- capteur (4) : Pencher ; Micro ; Caméra ; Pencher l'appareil (disque à bille en repli)
- réglage (2) : tonique ; Gamme
- geste (1) : Les quatre chaises : enregistrer une boucle, annuler
- voix (1) : Souffler ou chanter au micro (Grognon, Carillon, Cailloux…)
- caméra (1) : La Grimace et l'orchestre au visage (caméra)
- manette (2) : Vraie manette : cinq notes, stick, gâchette souffle ; Manette virtuelle de la Rouleuse de billes
- boutons communs jamais essayés : vitesse du temps, photo, cacher les boutons puis les ramener, grossir, rapetisser, recentrer

### maladroits : 11 jamais sur 15
- expérience (1) : Les cousines
- spectacle (1) : La séance
- action (1) : atelier
- export (3) : Garder mes familles dans un fichier ; Reprendre un fichier gardé ; Garder et reprendre les familles (fichier)
- mode (1) : Les petits naissent différents
- atelier (2) : Le salon ; Atelier : assembler deux objets et pattes, nœud à menu
- niveau (1) : Choisir un parent et faire naître la génération
- geste (1) : Le salon : poser des obstacles, ranger
- boutons communs jamais essayés : pause et reprise, vitesse du temps, avancer, reculer, précédent, suivant, photo

### murmuration : 58 jamais sur 63
- réglage (7) : Lieux ; Instant ; Les deux vols ; Hésitation ; Caméra ; Instant ; Écart
- action (35) : Écart ; Origine ; Enquête ; Réglages ; Quitter ; Mon instant ; Bordure ; Coude ; Piqué ; Surprise ; Calculer ; Témoin ; Direct ; La rive ; De profil ; Plongée ; Travelling ; Œil du vent ; Triptyque ; Reprendre ici ; Arrêter ; Rejouer ; La rive ; La rive ; Approcher ; Reculer ; Taper des mains ; Fin du spectacle ; Rendre la main ; Voler ; Spectacle ; Musée ; La plume ; Carnet ; Expert
- mode (9) : Suivre ; Sous les plumes ; Horizon stable ; Compter les oiseaux ; Traînées de néon ; Horizon stable en vol ; Enquête : qui a remarqué quoi, deux trajectoires ; Le musée : rejouer, −, +, temps ; Compter les oiseaux, horizon stable, traînées néon
- export (2) : Image PNG ; Estampe et image PNG
- outil (3) : Trouée ; Tourner ; Lâcher
- fiche (1) : Guider
- geste (1) : Taper des mains
- boutons communs jamais essayés : pause et reprise, vitesse du temps, avancer, reculer, photo, néon, cacher les boutons puis les ramener, grossir, rapetisser, recentrer, profil

### mycelium : 20 jamais sur 24
- scène (2) : Les ronds de sorcières ; La souche
- outil (3) : Outil ; Coupe ; Souche : prélever un placage, miroir, export PNG
- réglage (4) : Espèce ; Ambiance ; Colonisation complète en ; Qualité graphique
- mode (5) : spectacle ; Vitre d’écran (reflet, poussière) ; Diagnostic (cadence, erreurs) ; Rêverie : spectacle de 13 min 30 en onze chapitres ; Vitre d'écran et diagnostic
- action (1) : Renaissance
- panneau (2) : Ce lieu ; Expert
- fiche (1) : Notice
- geste (1) : Semer, nourrir, tracer, gratter, onde
- son (1) : Jouer la souche (ligne de lecture)
- boutons communs jamais essayés : vitesse du temps, photo, cacher les boutons puis les ramener

### nimbus : 61 jamais sur 63
- scène (22) : Au fil des nuages ; Après la pluie ; Les aurores ; La nuit des Perséides ; Aube claire ; La dernière voile ; Couchant sur la mer ; Crépuscule lenticulaire ; Pleine Lune d’équinoxe ; Les lucioles du Périgord ; La rivière des étoiles ; Enclume et mammatus ; Pluie d’automne ; Averse de neige ; Poudrin de glace ; Le ciel de référence ; Le croissant dans la trouée ; L’averse du dernier rayon ; Coucher sous stratus ; L’heure de la grêle ; La prochaine éclipse de Soleil ; La prochaine éclipse de Lune
- niveau (3) : Le bestiaire du vent ; La nuit des ferrailleurs ; La cour aux éclairs
- expérience (4) : Éclipse de Soleil ; Éclipse de Lune ; La sphère captive ; Le cabinet des arcs
- spectacle (9) : Journée sur l’Aubrac ; Les harpes du Nord ; Le verger des fées ; Naissance d’un géant ; Le palais de givre ; L’orage lointain ; Tout se lève, tout se couche ; Spectre ; Prisme
- atelier (2) : L’iris électrique ; La régie libre
- fiche (1) : Fiches
- action (9) : Nuages ; Pluie ; Expert ; Le ciel ; Palette ; Fin du voyage ; Forme suivante ; Autre ciel ; Rétablir
- réglage (7) : Regarder ; Moments du jour ; Grand voyage ; Correction d’exposition ; Éclats lumineux ; Rendu des couleurs ; Qualité et fluidité
- mode (2) : Automatique ; Grand voyage (matin-nuit, traversée électrique)
- geste (1) : Nuage au doigt, glisser, masquer les commandes
- export (1) : Télécharger le HTML (page autonome seulement)
- boutons communs jamais essayés : son, pause et reprise, vitesse du temps, avancer, reculer, précédent, suivant, photo, cacher les boutons puis les ramener, grossir, rapetisser, recentrer

### paillasse : 11 jamais sur 23
- scène (3) : La hotte ; La bibliothèque ; La galerie
- action (5) : Retour ; La pièce ; La paillasse ; Encore la goutte ; Mesurer la fluidité
- mode (1) : La porte
- panneau (1) : Expert
- geste (1) : Prendre, verser, pastilles, machines au doigt
- boutons communs jamais essayés : photo, cacher les boutons puis les ramener, grossir, rapetisser, recentrer

### patatras : 39 jamais sur 41
- spectacle (12) : Derrière la porte ; La Tartine ; Bonne nuit ; Presque ; Chapitre deux ; Une bulle ; Debout ! ; La Promenade ; Clair de lune ; La Marguerite ; La Chaussette ; La Souris
- atelier (2) : L’atelier ; Atelier : poser des objets, ficelle, lieu et but, essayer
- action (19) : Tout regarder ; Nouvelle ; Retour ; Recommencer ; Suivre ; Corriger ; Encore ; Juste avant ; Continue ; Annuler ; Refaire ; Le lieu ; Le but ; Tout enlever ; Reprendre à zéro ; La maison ; Atelier ; Mes machines ; Retour
- export (3) : Ouvrir un fichier ; Partager en fichier ; Garder, partager en fichier, ouvrir un fichier
- mode (1) : Ficelle
- niveau (1) : Leçon ou réparation réussie
- manette (1) : Manette de l'atelier
- boutons communs jamais essayés : son, pause et reprise, vitesse du temps, avancer, reculer, précédent, suivant, cacher les boutons puis les ramener, grossir, rapetisser, recentrer

### phare : 15 jamais sur 20
- panneau (1) : Sculptures
- action (10) : Précédente ; Suivante ; Dessine tes ombres ; L’original ; Mon dessin ; La lanterne ; Reprendre le film ; Rallumer le tour ; Longue mémoire ; Mesurer
- geste (3) : Tourner autour de la mer, zoom ; Les lampes devant le plateau : ombres à trois angles ; Longue mémoire et rallumer le tour
- atelier (1) : Dessine tes ombres
- boutons communs jamais essayés : précédent, suivant, grossir, rapetisser, recentrer

### refuge : 21 jamais sur 25
- scène (2) : Le refuge ; Le village des terriers
- action (7) : Nuit ; Village ; Bauge ; fruit-bauge ; pluie ; lucioles ; Carnet
- mode (1) : Promenade
- export (4) : Enregistrer un fichier ; Ouvrir un fichier ; Photo en haute définition ; Enregistrer et ouvrir un village (JSON)
- réglage (1) : Habitants d’un nouveau village
- fiche (1) : À propos
- geste (4) : Caresser, faire arriver Lumi ; Menu d'une créature (appui long) ; Rouler, lancer, déposer le fruit ; Pluie et lucioles
- capteur (1) : Inclinaison de l'appareil (si branchée)
- boutons communs jamais essayés : pause et reprise, vitesse du temps, photo, cacher les boutons puis les ramener, garder

### resonance : 22 jamais sur 25
- scène (2) : Écouter ; Jouer
- niveau (2) : La salle t’écoute ; Le clavier
- atelier (2) : L’atelier d’écoute ; Éclairer : studio Lumière monté dans la page (atelier, console, conduite, laser, catalogue)
- expérience (1) : L’observatoire
- mode (5) : Musique ; Visions ; Spectacle ; Mixage ; Écouter : Visions, Fusion, mur LED
- export (2) : Exporter ; Exporter, notice, crédits
- fiche (3) : Guide ; Notice ; Crédits et licences
- panneau (1) : Réglages de la lumière
- action (1) : Quitter l’immersion
- voix (1) : La salle t'écoute (micro)
- geste (2) : Ta musique en spectacle (fichier) ; Le clavier
- boutons communs jamais essayés : cacher les boutons puis les ramener, profil

### rouages : 26 jamais sur 32
- scène (1) : La montre à tourbillon
- expérience (5) : La machine à calculer ; Le calculateur grec ; L’Effeuilleuse ; La goutte de rosée ; La roue qui attend
- atelier (3) : L’automate qui dessine ; L’établi ; Établi : poser et relier des roues
- niveau (3) : Les quatre serrures ; L’atelier de réparation ; Réparer une panne (toutes les pannes)
- action (11) : Tout remettre ; Annuler ; Tout vider ; Recommencer ; La panne ; Suivant ; Exemples ; Les pannes ; L’établi ; Réparer ; Revoir l’ouverture
- geste (2) : Dessiner : l'automate taille des cames ; Serrures et coffre : crocheter, tourner
- manette (1) : Manette établi et réparation
- boutons communs jamais essayés : pause et reprise, vitesse du temps, photo, grossir, rapetisser, recentrer

### ruche : 13 jamais sur 14
- scène (2) : La rosette des fleurs ; Le journal
- action (4) : Sauvegarde en texte, nouvelle partie ; Carnet ; Héritages ; Journal
- panneau (2) : La ruche ; Les fleurs
- niveau (1) : La partie (2 à 3 h) : actes 1 à 3, épilogue, fins secrètes
- geste (2) : Butiner (bouton fleur) et acheter ; Toucher le champ secret après la danse
- export (1) : Sauvegarde en texte, reprise, nouvelle partie
- mode (1) : Absence : 2 h rattrapées au retour
- boutons communs jamais essayés : son, pause et reprise, garder

### sable : 18 jamais sur 19
- scène (1) : L’archipel suspendu
- voix/caméra (1) : Au micro
- action (2) : Avalanche / Basculer ; Nouveau
- réglage (8) : Vent ; Filet ; Pluie ; Lumière ; La Lune et les planètes ; Halo ; Poussière ; Flou du lointain
- mode (2) : Le filet se promène seul ; Éclats du quartz
- fiche (1) : Notice
- geste (2) : Sculpter, digue, brèche, mouiller, souffler, filet ; Plateaux suspendus : pousser, arroser, basculer
- voix (1) : Rafale au micro
- boutons communs jamais essayés : son, pause et reprise, photo, cacher les boutons puis les ramener

### sillage : 19 jamais sur 20
- spectacle (11) : Nacre ; Les planètes ; Le volcan ; L’aurore ; Le vide ; Le lac ; La fresque ; L’éclat ; Le souffle ; Le portrait ; MilkDrop
- expérience (1) : Les aiguilles
- action (2) : Intensité visuelle ; Galerie
- panneau (1) : Sources
- fiche (1) : Notice
- geste (1) : Toucher chaque vision
- mode (2) : Sources : musique de l'appareil, micro, démos ; Galerie et inspecteur
- boutons communs jamais essayés : cacher les boutons puis les ramener, profil

### sirop : 20 jamais sur 21
- expérience (4) : La lettre ; Les deux lettres ; Les deux rivières ; Les champignons d’encre
- atelier (2) : L’aquarium ; La presse
- réglage (2) : Geste ; Lumière
- action (7) : Tirer ; Annuler ; Départs ; Régler ; Recommencer ; Livre ; Spectacle
- geste (4) : Écrire dans le sirop, défaire le geste ; Cuve de Taylor : tourner et détourner ; Presser, aquarium, champignons, rivières ; Deux lettres (deux doigts)
- mode (1) : Spectacle du sirop (actes, légendes)
- boutons communs jamais essayés : son, pause et reprise, photo

### application : 13 jamais sur 18
- geste (2) : Notes mystérieuses, modules endormis, jeu de piste (carte, clé, serrures) ; Retour d'Android : bulle, feuille, module, plan, lieu
- fiche (2) : Carnet de la boutique et plan maison de poupée ; Plan par étage et carnet de l'architecte (noter, déplacer, copier)
- mode (5) : Profils : créer, entrer, renommer, emporter, accueillir, jeter et reprendre ; Mes créations : enregistrer, ouvrir, supprimer, rouvrir depuis le profil ; Coupures : accueil Android, appel, écran éteint, retour ; Micro, caméra, capteurs : autoriser, refuser, repli ; Bouton orange : toucher, maintenir (voix), glisser (viser), fichier à dix
- export (2) : Emporter un profil (fichier) et l'accueillir ; Journal : exporter, vider, arrêter
- scène (2) : Le domaine en volumes : jetée à pied jusqu'aux 28 lieux, portes, passages secrets ; Scènes finies du manoir (hall, salon, bibliothèque)
