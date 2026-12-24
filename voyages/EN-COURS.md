# En cours — atelier des briques de Voyages

À relire à chaque reprise ; tenir sous 12 Ko : ce qui est fini part dans `archives/`, les décisions dans `decisions.md`. Historiques (par grep seulement) : `archives/en-cours-jusqu-au-23-12.md`, `archives/en-cours-23-12-17h.md`, `archives/en-cours-24-12-2h.md`.

maj : 24/12/2026 02:19 (Paris)

## 1. PROCHAINE ÉTAPE, dès la reprise (demande du 24/12/2026 02:19)
**Le commanditaire va dormir juste après avoir répondu à mes questions : les poser TOUT DE SUITE après le compactage (AskUserQuestion, deux ou trois groupes de quatre, avec recommandation), puis lancer les deux modules pour la nuit, sans autre question.** Dix agents au plus jusqu'au 24/12 à 8 h, sept ensuite.
### A. Module « réactions en chaîne » (nom à trouver)
Son idée d'origine en créant Fracas. Inspirations : les machineries de Wallace dans Wallace et Gromit, et le jeu de société de son enfance où l'on construit un système de réactions en cascade pour attraper une souris (s'inspirer de l'esprit, aucun nom, personnage ni pièce copiés). « Complètement libre de la manière » ; il veut : pouvoir CRÉER SES PROPRES MACHINES ; des machines LIBRES DANS UN DÉCOR, mais aussi des INSTALLATIONS À PLAT, CONTRE UN MUR ou DERRIÈRE UNE PORTE. Spectaculaire et fascinant à regarder.
Réemploi : moteur de Fracas (Rapier, matières, règles universelles, liens corde/charnière/tuyau/fil/glissière/poulie, eau, sable, vapeur, photo/restaurer, `fc-mecanismes.js`), rendu BD (`fc-rendu*`, `fc-objets*`), atelier (`fc-atelier.js`), cinéma ; Rouleuse de billes ; prompts du carnet : scratchpad `duels/prompts/` (chaine-1, chaine-2 ; duels sans rien de bon). Objet de boutique à créer.
### B. Module « démolition d'immeubles », « Fracas 2 »
Même style esthétique que Fracas. Simulateur de démolition : différents types d'EXPLOSIFS à disposer JUDICIEUSEMENT, différents immeubles et structures, avec CONTRAINTES et OBJECTIFS à respecter. « Une des choses que je trouve fascinantes à regarder, et que le petit garçon en moi rêverait de pouvoir faire. » Fascinant à regarder d'abord : poussière, planchers qui s'empilent, bascule, ralenti, plusieurs caméras.
Points à traiter : fracture et charge réelles de grandes structures sur une tablette modeste (nombre de corps), séquence de mise à feu en millisecondes, voisins à épargner, sens de chute, nuage. Jeu cartoon : charges fantaisistes, aucune recette ni quantité réelle. Objet de boutique à créer.
### Questions à poser (préparées)
A : style (BD de Fracas ou bois, laiton et papier peint à la Wallace) ; but des machines (chacune a une tâche absurde : beurrer une tartine, attraper une souris…) ; mode (regarder, réparer une machine à qui il manque des pièces, construire librement) ; à qui sont les machines (un inventeur et sa maison, une pièce par machine). B : rapport avec Fracas (module à part ou second chapitre, tante Odette ?) ; vue (en coupe pour poser les charges, puis en volume pour la chute) ; ton des contraintes ; bâtiments préférés ; ordre et ampleur pour la nuit.
### Méthode qui a marché cette nuit (à refaire)
Questions courtes, images de conception aussitôt (scratchpad `codex/images/duo*/`), CHOIX + CONTRAT + BRIEF, puis agents par rôle (moteur, rendu, commandes, contenus conçus SUR PAPIER d'abord et relus par moi, son), preuve sur une scène, essais automatiques (solutions rejouées, hasard qui doit perdre), relecture de chaque planche, finition par un agent neuf. Règles communes : scratchpad `essai-duo/REGLES.md`. Modèles : `fracas/{CHOIX,BRIEF}.md`, `briques/fracas/{CONTRAT,NIVEAUX}.md`.

## 1 bis. EN COURS (deux agents de finition, ne pas les relancer)
- **F6** (`a8ec5958461d09e7a`), Fracas, rendu vers 5 h : essais au doigt, écran titre, plan de la maison, vignettes, sélecteur de fichier Android, parcours du robot `fracas` et `cherche`. **L9** (`a495ee88110fe4a51`), L'Orchestre impossible (`briques/lutherie/`), rendu vers 4 h : petit concert, parcours complet, fluidité, parcours du robot.
- À leur retour : relire les planches, commiter, **livrer en HTML** `fracas-autonome.html` et `orchestre-impossible.html` (caméra : seulement dans l'APK).
- Livré cette nuit : cherche et trouve (HTML), écrans d'attente dans tous les modules, autorisations expliquées une par une, extraits sonores. Le commanditaire : « tout est vraiment génial ».
- **Avant l'APK v9 (seulement sur demande)** : compléter scratchpad `apk8/faire.sh` (reconstruire `fracas` et `lutherie` dans la copie propre : `fc-images.js` et `lu-images.js` ne sont pas commités), commiter tous les `*-autonome.html` une seule fois, ouvrir chaque page, vérifier `vendor/visage` et la permission caméra.
- Connexion aux images ouverte jusqu'au dimanche 27/12 à minuit, puis `codex logout`.

### Essais de la v8 sur tablette (attendus le 24/12)
**APK v8 livré le 23/12 vers 23 h 20** (versionCode 391, commit 6a0d25b, 152 Mo, même clé que la v7 : s'installe par-dessus), 33 modules dont Les maladroits, paysage forcé, journal et robot v2. Les quatre vagues de corrections sont finies (constats et contenu : `PLAN-TELEPHONE.md` ; comptes rendus et planches : scratchpad `plan-tel/<1A…5>/`). RIEN n'est encore vérifié sur appareil réel.
**Quand les rapports de la tablette arrivent** : ranger dans le scratchpad `journal/recus/tab-v8/`, `texte.py` puis `table.py` (déjà écrits), regarder d'abord dans chaque rapport : « avec ou sans flou » (hypothèse : le `backdrop-filter` des menus coûte cher dans une vingtaine de modules), « ce que le journal coûte », « attente », puis la comparaison au téléphone v7. Parcours : 1 Îles et Herbier, 2 Cristal et Sirop, 3 Auberge Tisserand Lois, 4 Kaléidoscope Eau Ruche, 5 Maladroits, 6 boutique et Refuge, 7 Feu et Artifice, 8 Abysses Astéria Nimbus, 9 Résonance et La Note, 10 bêtes et Aquarêve, 11 Microcosmes Laboratoire Cultures, 12 Mycélium Hérisson Lumière, 13 Lave Sable Graveur Sillage.
**Ensuite** : section 9 (écrans d'attente puis « cherche et trouve »), à lancer avec son accord ou en attendant ses essais.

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
