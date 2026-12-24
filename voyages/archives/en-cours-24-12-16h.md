# En cours — atelier des briques de Voyages

À relire à chaque reprise ; tenir sous 12 Ko : ce qui est fini part dans `archives/`, les décisions dans `decisions.md`. Historiques (par grep seulement) : `archives/en-cours-jusqu-au-23-12.md`, `archives/en-cours-23-12-17h.md`, `archives/en-cours-24-12-2h.md`, `archives/en-cours-24-12-10h.md`.

maj : 24/12/2026 15:31 (Paris)

## 0. EN CE MOMENT (24/12, 15 h 20)
Le commanditaire essaie la v9 de son côté. Quota d'images épuisé jusqu'au 26/12 à 23 h : tout se modèle par le code ; il peut faire générer lui-même jusqu'à DIX images (six demandes prêtes : scratchpad `train/images-a-generer.html`, dont les écrans d'attente du train et du Blob ; rien n'en dépend).

**APK v10** : NE PAS la construire tant que le petit train n'est pas en version COMPLÈTE, sauf validation explicite du commanditaire (précision de 15 h 33). Le moment venu : Le Blob, le petit train, Patatras, Badaboum et Fracas corrigés, écrans d'attente, objets dans la boutique, parcours de robot 19 et 20.

### 1. La Compagnie du Grenier (`briques/grenier/`, globale `GR`) : le petit train, PREMIÈRE VERSION JOUABLE CE SOIR
Demande, choix, règles, briefs : scratchpad `train/` (DEMANDE, CHOIX, COMMUN, BRIEF-1). Interfaces : `briques/grenier/CONTRAT.md`. Lancé à 15 h 10 :
- FINIS et validés : papier (`PAPIER.md`), 99 véhicules (`gr-materiel.js`), 172 pièces (`gr-decor-*.js`), réseau d'ouverture, rendu et relief, effets, sons (jugés « parfaits »), annonce de gare (gardée), écran d'attente, six images du commanditaire (`images/`).
- **Première mesure sur sa tablette (16 h 02) : 24 à 38 images/s**, 31 ms à l'ouverture ; « je n'ai plus de mots ». Cible 45. Tableau : scratchpad `journal/recus/tab-grenier/`.
- EN COURS : **A** moteur (Opus, 17 h 20) ; **B** fluidité (Opus, 17 h 10) ; **E** page et outils (18 h 15) ; **Q** cartes « Quand… alors… » ; **P** habitants et chat ; **G** défis, banc d'essai, carnet, cachettes. Identifiants : scratchpad `INDEX.md`.
- À faire ensuite : reprendre `tunnel-botte` (ressemble à un chapeau) ; assemblage, relecteur neuf, livraison HTML de la première version CE SOIR.
- L'indicatif de la SNCF n'est PAS repris (protégé, dépôt public) : indicatif original et « Ton indicatif » (fichier de l'appareil).
- **Après la première version, dans cet ordre (idées acceptées à 15 h 48, scratchpad `train/IDEES.md`)** : LE GRENIER DANS LE GRENIER (zoom sans fin dans une maquette du grenier, sa préférée), le réseau qui vit sans toi, la gare de correspondance vers la boutique.

### 2. Scintillement : RÉGLÉ (commit `ddc770b`)
Essai du commanditaire sur la tablette, HTML corrigés, 15 h 31 (très bref) : plus de scintillement dans Patatras ni Badaboum, beaucoup moins de crénelage, « c'est parfait ». La v9 installée contient toujours l'ancien code : la prochaine version le corrigera. Fracas a reçu la même correction, non réessayé.

### 3. Le Blob : deux agents finissent
- **O (Opus), 16 h 15** : gros monstre au bourg (une masse bombée, pas une crêpe ; un seul contour de découpe par bâtiment). **K (Sonnet), 16 h 30** : bande-annonce, affiche, sons (scratchpad `blob/BRIEF-4.md`).
- J a fini : partie jouable de bout en bout (160 parties automatiques, `essais-jeu.mjs`, à lancer par morceaux : `--profil=`, `--debut=`). Écart signalé au commanditaire : pas de bascule « vrai blob » à Saint-Flocon.

### Le Blob (`briques/blob/`, globale `BL`)
Choix, règles, briefs, défauts : scratchpad `blob/` (CHOIX, COMMUN, BRIEF-1 à 3, DEFAUTS). Interfaces : `briques/blob/CONTRAT.md` ; papier : `SAINT-FLOCON.md` (validé ; missions et séance automatique coupées).
- **Finis et livrés en HTML provisoire à 14 h 15** : à nourrir, labyrinthe, trains, chacun en gélatine ou en vrai blob, avec bascule. Le bourg (maquette 1962) est fini et adoré.
- Consistance de la gélatine VALIDÉE sur la tablette : ne plus y toucher.
- Reste après O et K : `construire.mjs`, relecteur neuf au doigt ; livraison HTML ; écran d'attente ; boutique (`futur:blob` dans `boutique/scenes/notes.json`, puis `empaqueter.mjs`) ; parcours 19 du robot ; `BRIQUES.md`, `CREDITS.md`.
- Non vérifié : labyrinthe, trains et bascule sur la tablette ; tous les sons.

## 1. La v9 (livrée le 24/12 à 10 h 05) : on attend ses essais complets
Premier essai rapide des modules de la nuit (13 h 40) : très enthousiaste (« presque du cel shading ») ; journal rangé dans le scratchpad `journal/recus/tab-v9/journal-1350.html`.
- **APK v9 livré le 24/12 à 10 h 05** (versionCode 445, 251 Mo, même clé que les précédents : s'installe par-dessus). 38 modules, journal et robot. Les 38 pages s'ouvrent sans erreur dans l'application assemblée, la lecture du visage marche avec une caméra factice, parcours 14 à 18 joués à blanc. **RIEN n'est vérifié sur appareil réel, aucun son n'a été écouté par nous.**
- **Nouveaux depuis la v8** (tous finis, aussi livrés en HTML) : **Le grand livre des trouvailles** (`cherche`, 43 tableaux, 386 devinettes) ; **L'Orchestre impossible** (`lutherie`, onze instruments dont la Grimace jouée avec le visage, deux concerts) ; **Fracas** (`fracas`, 15 niveaux, Armageddon, atelier, cinéma) ; **La Maison Patatras** (`patatras`, 13 machines dont deux sans fin et la grande chaîne de onze salles, à 200 essais sur 200 ; réparer, saboter, atelier ; la grande chaîne s'ouvre après trois machines vues) ; **Badaboum & Fils** (`badaboum`, 16 missions ouvertes, 12 charges, chantier libre, constructeur, indices du pigeon). Conceptions : `MACHINES.md`, `MISSIONS.md`, `NIVEAUX.md` ; notes et contrats dans chaque dossier.
- Aussi neufs : écrans d'attente dans tous les modules (on touche pour entrer), autorisations expliquées une par une, sélecteur de fichiers Android, caméra de la boutique qui ne recule plus pendant la lecture d'une note.

### Quand ses retours arrivent
1. Rapports du robot : ranger dans le scratchpad `journal/recus/tab-v9/`, puis `texte.py` et `table.py`. Ils REMPLACENT ceux de la v8. Regarder d'abord : « avec ou sans flou » (hypothèse : le `backdrop-filter` des menus coûte cher), « ce que le journal coûte », « attente », puis la comparaison au téléphone v7. Parcours : 1 Îles et Herbier, 2 Cristal et Sirop, 3 Auberge Tisserand Lois, 4 Kaléidoscope Eau Ruche, 5 Maladroits, 6 boutique et Refuge, 7 Feu et Artifice, 8 Abysses Astéria Nimbus, 9 Résonance et La Note, 10 bêtes et Aquarêve, 11 Microcosmes Laboratoire Cultures, 12 Mycélium Hérisson Lumière, 13 Lave Sable Graveur Sillage, 14 L'Orchestre impossible, 15 Fracas, 16 Cherche et trouve, 17 La Maison Patatras, 18 Badaboum & Fils.
2. À surveiller sur les nouveaux : Patatras, « Debout ! » (293 000 triangles) et la grande chaîne ; Badaboum, la rue (415 000 triangles, 27 Mo de poses) et l'attente avant la chute ; demande de caméra (Grimace) ; sons des cinq.
3. Regrouper les corrections par MODULE, en vagues, comme pour le téléphone (`PLAN-TELEPHONE.md`).
### En réserve
- Images : quota épuisé jusqu'au 26/12 à 23 h ; connexion ouverte jusqu'au dimanche 27/12 à minuit, puis `codex logout`.
- Non faits : dix devinettes pour chacun des deux derniers tableaux (`briques/cherche/a-venir/`) ; planche `temoins-missions` de Badaboum (facultative) ; alléger les écrans d'attente (54 Mo) seulement s'il le demande.

## 2. À corriger (connu)
3. **Attentes longues** : Refuge, villages (4 à 6 s estimées, première fois), Pierres et Jardin du Cristal. Acceptées par le commanditaire si l'écran d'attente est beau.
4. **Fluidité non gagnée** : La Terre et L'île (Îles), Cuves du Sirop, Graveur, Abysses (neige et faune à passer sur la carte), Lave, Mycélium ; L'Eau peu. Suspect commun : le flou des menus.
5. **Îles** : « le trajet dessiné change la route de la plaque » échoue (ancien). **Nimbus**, salles de la foudre : trait nu tracé en carrés. **Sillage** : gel d'une seconde au changement de vue, non reproduit.
6. **Sons** : seuls Artifice et Les maladroits emploient le moteur commun ; le navigateur n'a compté aucune coupure sur le téléphone. Pas de son de fond : Cristal (coupé d'origine), Laboratoire, colonie du Mycélium, accueils de Microcosmes et Cultures.
7. **Téléphone** : languette de retour qui mord une carte dans Cultures, Laboratoire, Microcosmes, Résonance ; Herbier, motif placé bas (choix de composition, son avis attendu).
8. `verif-limites.cjs` ne finit pas sur Microcosmes (navigateur fermé en route) ; brique `gl`, `taille()` : une toile cachée grandit jusqu'au budget de pixels (sans danger, à nettoyer).
9. **Beauté** : Astéria (Soleil au dernier zoom), tube du Kaléidoscope, dessins très fins du Graveur, arbres du Mycélium, passage orange plat d'« Un hiver », pyrite trop lisse, romanesco sombre, plongée de l'Herbier trop rapide au début. Détail : `RESERVES.md`.

## 3. Modules
- **Dans l'APK v7** (23/12, 14 h 47, versionCode 360, commit d9f8467, 156 Mo), 32 pages : Lave, Feu, Sable, Feux d'artifice, Nimbus, Astéria, Résonance, Abysses, Aquarêve, Arachnofolies, Refuge vivant (Nouk et Lumi), Ruche, L'Eau, Cathédrale de poche (`kaleidoscope`), Herbier de l'infini (Fractales, `herbier`), Graveur, La Note (`cymatique`), Aquarium des lois (`lois`), Tisserand (`chaos`), Auberge, Îles, Sirop, Le Cristal, Mycélium, Hérisson liquide (`ferrofluide`), Fourmilière, Microcosmes, Cultures, Laboratoire, et les versions d'origine Égide, Lumière, Sillage.
- **Les maladroits** (`briques/maladroits/`), 33e : recréé de zéro et livré en HTML le 23/12 à 17 h 20 ; cinq espaces (table, atelier, salon, cousines, cinéma) ; réveillé dans la boutique par le petit mannequin (`futur:marche`), parcours ajouté au robot. Dans l’APK v8. Essayé en HTML par le commanditaire le 23/12 : « vraiment génial », le module le plus drôle à ses yeux ; rien à corriger de signalé. Non vérifié : fluidité et son réels, vent du salon muet, accordéon en fratrie, apprentissage local d'un obstacle lointain.
- Chaque module a son `NOTES.md`. Boutique : `boutique/`, décor gelé.
- Encore endormis dans la boutique : forêt (`livre`), Phare aux trois ombres (`ombres`), lucioles, bulles, murmurations ; blob en cours. Prévus sans objet : train miniature, pendule aux vrais rouages ; voir les briques de La Maison Patatras pour leur mécanique. La Machine à réactions en chaîne est faite (La Maison Patatras).

## 4. Construire et contrôler
- APK avec journal et robot, depuis le dernier COMMIT : scratchpad `apk9/faire.sh <versionCode> <sortie.apk>` (1 min ; versionCode = nombre de commits de la branche ; il copie aussi les fichiers d'images non commités ; clé d'essai `/root/.voyages-cle/`, jamais lue ni affichée). Puis `apk9/ouvrir.cjs <modules>` (toutes les pages) et `apk9/coeur.cjs`. Seulement quand le commanditaire le demande.
- Contrôles (`outils/commun/`) : `verif-son.cjs <www> <modules>`, `verif-app.cjs`, `verif-doigt.cjs <fichier autonome>`, `verif-cadence.cjs 33.4 <module>`, `verif-eclair.cjs <module>` ; parcours du robot : `VOYAGES_WWW=<www> SORTIE=<dossier> node briques/journal/verif-essais.mjs blanc 2 3` ou `jouer 6 0.5` (avec `QUESTIONS=1`).
- Navigateurs : agents par scratchpad `decembre/pw.sh` (3 places), mes contrôles par `decembre/pwk.sh` (1 place).

## 5. Attendu du commanditaire
- Parcours 1 à 18 sur la v9 (tablette avec questions, téléphone), avis sur les cinq nouveaux modules et sur les sons.
- Choix sur `prefers-reduced-motion` (posé il y a longtemps ; Astéria et Nimbus le suivent déjà).
- Rangement de ses dépôts publics, après quoi : transmettre le portage WebAssembly à l'auteur de `@cesarvenzac/lava` (sous MIT, à décider).
- Ancienne clé de signature de l'APK présente sur la vieille branche publique `ccr-ba505dc0-e427km` (déclarée compromise et remplacée) : à traiter par lui ou Kurt, pas par l'atelier.
- Prochains modules (il en a « plein »).

## 6. Idées et pistes pour plus tard
- **Chantier d'harmonisation des interfaces (à venir)** : interfaces ÉVOLUTIVES dans tous les modules, simples au départ, plus riches pour qui approfondit (demande du 24/12). Modèle à écrire dans `briques/grenier/PAPIER.md`, section des trois étages.
- **Ruche, retours de premier essai (21/12, à traiter plus tard, après d'autres essais du commanditaire)** : la ruche a l'air de flotter (ancrer au sol ou à une branche, ombre portée) ; le cycle jour/nuit passe trop vite à l'écran : les abeilles n'ont pas le temps d'aller de la ruche à la fleur (découpler l'horloge visuelle du calendrier du jeu, ou rallonger les vols). Le reste lui plaît (« très joli »). Hélios : captures jugées splendides.
- **Deux modules demandés pour plus tard (21/12)** : un **train miniature** et une **pendule dont les rouages fonctionnent réellement** ; deux choses fascinantes à regarder plus de dix minutes.
- **Carnet d'atelier du commanditaire (reçu le 20/12)** : 41 modules souhaités dans l'application, 124 prompts (74 originaux, 50 reconstitués), 668 idées. Index et prompts au scratchpad `duels/` (INDEX.md, prompts/, idees.csv ; l'original reste chez le commanditaire). À chaque module reçu : l'agent d'analyse lit ses prompts pour comparer l'intention aux résultats et compléter. Nouveaux pour l'atelier (absents de la boutique) : Le Soleil vivant, La Machine à réactions en chaîne (abandonnée, prompts gardés), et les huit machines de décembre : La Lettre dans le sirop (écoulements), L'Herbier de l'infini (fractales), L'Auberge des témoins incompatibles (illusions), L'Aquarium des lois minuscules (jeu de la vie, Lenia), Le Graveur à deux mains (harmonographe), Le Tisserand du chaos (attracteurs et motifs de Turing), La Note qu'on peut ramasser (cymatiques), Les Îles de la casserole (convection, points chauds). La boutique devra leur faire une place (porte mystérieuse, objets endormis à ajouter).
- **Hérisson liquide** : le nom est validé et on peut en jouer ; idée du commanditaire : un vrai hérisson de ferrofluide qui se matérialise depuis une flaque, « en mode Terminator », dans l'application (boutique ou module).
- **Astéria, reportées** : apports A4 (transition « en hublot ») pour un futur menu commun de Voyages ; B5 (ciel de Nimbus pour l'éclipse vue du sol) ; C12 (son des pulsars, transit d'une planète, fusion de deux trous noirs) ; élagage d'Astronomy Engine (−116 Ko possibles par brique).
- **Nimbus, reportées** : B8 compositeur d'orage, B9 bac à sable de la foudre, C10 relier les orages d'Égide au ciel, A4–A8 ; autres expériences C11 (rayon vert, gloire, bobine Tesla, orage volcanique lié à la lave).
- **Éclipses de Nimbus** : sobres ; zoomer davantage si le commanditaire le souhaite.
- **Collision d'Astéria** : rose de la fusion peut-être à éteindre plus vite en fin de frise.
- **Sources ouvertes (inventaire)** : advection MacCormack dans le feu, chemin WebGPU pour les briques lourdes, son en AudioWorklet, halo double Kawase à comparer — seulement si les mesures sur tablette le justifient ; chaîne APK vieillissante (affaire de Fascinations).
- **Feu** : images de bois, de pierre et de bûches des archives du lot 2, désormais utilisables (en partie remplacées par des textures générées).
- **Intégration future** : réunir les modules dans une application Voyages commune (menu, transitions, briques partagées : bac à sable, compositeur, lumière commune, éphémérides).

## 7. Fichiers de référence
- `MANIERE-DE-TRAVAILLER.md` (méthode, à relire), `RESERVES.md`, `decisions.md`, `CREDITS.md`, `BRIQUES.md`, `SOURCES-OUVERTES.md`, `IMAGES-GENEREES.md` : par grep, jamais en entier.
- Scratchpad : `INDEX.md` (court).
