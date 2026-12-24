# En cours — atelier des briques de Voyages

À relire à chaque reprise ; tenir sous 12 Ko : ce qui est fini part dans `archives/`, les décisions dans `decisions.md`. Historiques (par grep seulement) : `archives/en-cours-jusqu-au-23-12.md`, `archives/en-cours-23-12-17h.md`.

maj : 24/12/2026 00:27 (Paris)

## 1. EN COURS (nuit du 23 au 24/12) : trois chantiers, dix agents
**23/12/2026 23:43** : lancés : écrans d'attente et module « cherche et trouve » (`briques/attente/`, `briques/cherche/`), La Lutherie impossible (`briques/lutherie/`), Fracas (`briques/fracas/`). Règles, choix, briefs : scratchpad `essai-duo/REGLES.md`, `fracas/{CHOIX,BRIEF}.md`, `lutherie/{CHOIX,BRIEF}.md`, `cherche/BRIEF.md` ; contrats dans chaque module.
- **Dix agents jusqu'au 24/12 à 8 h**, sept ensuite. **Connexion aux images ouverte jusqu'au dimanche 27/12 à minuit**, puis `codex logout`.
- Fracas : F1 moteur, F2 rendu, F3 machine et jeu, F4 niveaux (d'abord le dossier `NIVEAUX.md`, à RELIRE avant la construction). Première étape : la preuve, « L'aquarium de tante Odette ». Puis 15 niveaux, puis atelier, décors, cinéma, Armageddon.
- Lutherie : L1 son, L2 Arche et Verres, L3 capteurs, coquille, orchestre. Première étape : la preuve sur deux instruments ; puis les huit autres. L'APK aura besoin de la permission caméra.
- **NOM : le module des instruments est « L'Orchestre impossible »** (dossier `lutherie`, globale `LU`).
- **Autorisations** : brique commune `briques/autorisations/` (agent L3) : une demande à la fois, à la première utilisation, avec sa raison. À BRANCHER ENSUITE dans Feu, Sable, Aquarêve, Résonance, Sillage, La Note, `capteurs`. Le micro marche déjà sur appareil réel (il a soufflé sur le Feu après avoir accordé l'accès) : il manque l'explication, pas la demande.
- **La Grimace**, 11e instrument (idée du commanditaire, 24/12) : joué avec le visage ; faisabilité prouvée (scratchpad `lutherie/visage/`, détails en fin de `lutherie/CHOIX.md`). Prioritaire dès qu'une place d'agent se libère : livrée avec Voyages, pas d'APK à part.
- Attente : W1 brique et branchement EN COURS. **Cherche et trouve FINI et livré en HTML** (0 h 35) : `briques/cherche/`, 43 tableaux, 386 devinettes. RESTE : ligne à ajouter dans `outils/app/assembler-app.mjs` (garder `attente/images/at-*.webp`), entrée `cherche` dans `boutique/scenes/modules.json` + `notes.json` + point dans la salle des jouets (`SCENES.json`, zone [0.045,0.775,0.12,0.15]), objet peint en cours (scratchpad `images/objets/livre-instruments.png`), parcours du robot.
- F1 (moteur) FINI ; ensuite Armageddon à porter. L4 = Grimace, L5 = billes et boîte à musique, L6 = cailloux et Grognon ; restent sans agent : Chœur des ombres, Carillon, Manège, Méduses.
- Fichiers fabriqués non commités : `fracas/fc-images*.js`, `lutherie/lu-modeles.js`, `lutherie/vendor/visage` (décider au moment de l'APK : ignorés + refaits par `faire.sh`, ou commités).
- Images : scratchpad `codex/images/duo/` puis `duo2/` (31 images), sorties dans `images/{fracas,lutherie,cherche,attente2}/`.
- Le commanditaire dort : livrer en HTML au matin, pas d'APK sans demande. Il teste la v8 le 24/12.

### Essais de la v8 sur tablette (attendus le 24/12)
**APK v8 livré le 23/12 vers 23 h 20** (versionCode 391, commit 6a0d25b, 152 Mo, même clé que la v7 : s'installe par-dessus), 33 modules dont Les maladroits, paysage forcé, journal et robot v2. Les quatre vagues de corrections sont finies (constats et contenu : `PLAN-TELEPHONE.md` ; comptes rendus et planches : scratchpad `plan-tel/<1A…5>/`). RIEN n'est encore vérifié sur appareil réel.
**Quand les rapports de la tablette arrivent** : ranger dans le scratchpad `journal/recus/tab-v8/`, `texte.py` puis `table.py` (déjà écrits), regarder d'abord dans chaque rapport : « avec ou sans flou » (hypothèse : le `backdrop-filter` des menus coûte cher dans une vingtaine de modules), « ce que le journal coûte », « attente », puis la comparaison au téléphone v7. Parcours : 1 Îles et Herbier, 2 Cristal et Sirop, 3 Auberge Tisserand Lois, 4 Kaléidoscope Eau Ruche, 5 Maladroits, 6 boutique et Refuge, 7 Feu et Artifice, 8 Abysses Astéria Nimbus, 9 Résonance et La Note, 10 bêtes et Aquarêve, 11 Microcosmes Laboratoire Cultures, 12 Mycélium Hérisson Lumière, 13 Lave Sable Graveur Sillage.
**Ensuite** : section 9 (écrans d'attente puis « cherche et trouve »), à lancer avec son accord ou en attendant ses essais.

## 2. À corriger (connu)
1. **Cristal, cabane en téléphone** : toucher le flocon, la chaufferette ou les cailloux n'ouvre pas le bon lieu (le flocon ouvre la cuve).
2. **Sirop** : la liste des cuves reste ouverte par-dessus Presse et Livre (vu par le robot, à confirmer).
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
- Encore endormis dans la boutique (6) : forêt (`livre`), Phare aux trois ombres (`ombres`), lucioles, bulles, blob, murmurations. Prévus sans objet : train miniature, pendule aux vrais rouages ; en suspens : Machine à réactions en chaîne (le moteur de Fracas lui donnerait une base).

## 4. Construire et contrôler
- APK avec journal et robot, depuis le dernier COMMIT : scratchpad `apk8/faire.sh 0 <sortie.apk>` (17 s ; clé d'essai `/root/.voyages-cle/`, jamais lue ni affichée). Seulement quand le commanditaire le demande.
- Contrôles (`outils/commun/`) : `verif-son.cjs <www> <modules>`, `verif-app.cjs`, `verif-doigt.cjs <fichier autonome>`, `verif-cadence.cjs 33.4 <module>`, `verif-eclair.cjs <module>` ; parcours du robot : `VOYAGES_WWW=<www> SORTIE=<dossier> node briques/journal/verif-essais.mjs blanc 2 3` ou `jouer 6 0.5` (avec `QUESTIONS=1`).
- Navigateurs : agents par scratchpad `decembre/pw.sh` (3 places), mes contrôles par `decembre/pwk.sh` (1 place).

## 5. Attendu du commanditaire
- Résultats des 12 parcours sur téléphone (tout de suite), puis parcours sur tablette avec questions ; retours sur Les maladroits en HTML.
- Choix sur `prefers-reduced-motion` (posé il y a longtemps ; Astéria et Nimbus le suivent déjà).
- Rangement de ses dépôts publics, après quoi : transmettre le portage WebAssembly à l'auteur de `@cesarvenzac/lava` (sous MIT, à décider).
- Ancienne clé de signature de l'APK présente sur la vieille branche publique `ccr-ba505dc0-e427km` (déclarée compromise et remplacée) : à traiter par lui ou Kurt, pas par l'atelier.
- Prochains modules (il en a « plein »).

## 6. Idées et pistes pour plus tard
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

## 9. Écrans d'attente et « cherche et trouve » (décidé le 23/12 à 22 h 05)
- **Écrans d'attente** : un style par module ; image foisonnante, jamais retirée seule : quand c'est prêt, le coureur a franchi l'arrivée et on touche pour entrer. La progression EST dans le décor : un coureur animé avance sur une piste vide de l'image selon l'avancement réel (`window.VOYAGES_PREPARE = { fait, total }`, demandé à l'agent 3B pour ses modules ; à étendre). Aucun délai ajouté ; pas de jeu de recherche pendant l'attente. Pendant la contemplation, le module prêt derrière est en pause (pas de chauffe).
- **Module « cherche et trouve »** dans la salle de jeux : tous ces tableaux et quelques autres, avec la recherche d'objets (positions à relever sur chaque image), zoom au doigt.
- Images : scratchpad `codex/images/attente/` (24 décors avec piste, 3 planches de 8 coureurs × 6 poses), sorties dans `images/attente/`. À relire une par une ; agrandir ×2 comme les décors de la boutique (3344×1882). Connexion jusqu'au 24/12 vers 18 h 55.
- Images dans le dépôt : `briques/attente/` (NOTES.md : ordre des coureurs). Pas dans l’APK v8.
