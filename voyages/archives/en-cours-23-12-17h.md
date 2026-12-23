# En cours — atelier des briques de Voyages

À relire à chaque reprise ; tenir COURT (moins de 12 Ko) : ce qui est fini part dans `archives/`, les décisions dans `decisions.md`. L'historique complet jusqu'au 23/12 : `archives/en-cours-jusqu-au-23-12.md` (à consulter par grep, ne pas relire en entier).

maj : 23/12/2026 17:15 (Paris)

## 1. Où j'en suis
- **Les maladroits** (`briques/maladroits/`) : module recréé de zéro, livré en HTML le 23/12/2026 17:15, réveillé dans la boutique par le petit mannequin (`futur:marche`) et ajouté au robot (parcours à part), PAS encore dans un APK. Reste : essais sur tablette (fluidité, son jamais entendu) ; « course entière » du salon lourde (350 appels, 400 000 triangles) ; le vent sans son ; entraînement local d'un obstacle lointain mal transmis ; accordéon non contrôlé en fratrie paysage. Documents : scratchpad `maladroits/`.
- **APK v7 livré le 23/12 à 14 h 47** (versionCode 360, commit d9f8467, 156 Mo, même signature que la v6). Tout ce lot est commité et poussé.
- **Attendu 1 : les fichiers des parcours automatiques** du commanditaire (12 parcours ; tablette avec questions, téléphone sans), après 16 h 30. À lire en premier dès leur arrivée : ils décident des corrections. Lecture : scratchpad `journal/recus/lire.py <motif> <module>` ; les fichiers restent HORS du dépôt.
- Quota : sept agents au plus, Sonnet effort moyen par défaut, Opus pour les rendus difficiles ; le quota hebdomadaire doit tenir jusqu'au dimanche 27/12 après-midi.
- Connexion de génération d'images : `codex logout` le 24/12 vers 18 h 55, sauf prolongation.

## 2. À corriger ensuite (dans cet ordre, après lecture des parcours)
1. **Son** : seul le moteur des feux d'artifice est refait (`briques/son/moteur-son.js`). Si la tablette confirme qu'il ne grésille plus, l'étendre aux autres modules ; sinon chercher ailleurs. Le bouton du son peut s'éteindre au premier appui sur un appareil lent : corrigé dans Artifice seulement, à vérifier ailleurs. Égide indépendante garde un tampon court (10 ms).
2. **Gels restants** : Îles (« Deux plaques » plusieurs secondes, éruption et plongée lourdes), Résonance (régie plein écran, MilkDrop), Astéria (three.js), Kaléidoscope (gain non prouvé), spectacle de l'Aquarium, « Un hiver » (saccade possible avant chaque lieu).
3. **Coût** : L'Eau (Croisée, Piano, Goutte), Palais de givre de Nimbus, serpent du Laboratoire, géode.
4. **Beauté** : Astéria (Soleil au dernier zoom), Kaléidoscope (finesse du tube), Graveur (dessins très fins), Mycélium (arbres de la forêt : images demandées, scratchpad `reserves/L1/DEMANDES-IMAGES.md`), Cristal (passage orange plat d'« Un hiver », lettres peu lisibles sur la vitre givrée, tranche de pyrite trop lisse), romanesco (zones sombres).
Le détail des réserves, point par point : `RESERVES.md`.

## 3. Modules dans l'application (32 pages dans la v7, plus Les maladroits)
Les maladroits, Lave, Feu, Sable, Feux d'artifice, Nimbus, Astéria, Résonance, Abysses, Aquarêve, Arachnofolies, Refuge vivant (Nouk et Lumi), Ruche, L'Eau, Cathédrale de poche (`kaleidoscope`), Herbier de l'infini (Fractales, `herbier`), Graveur, La Note (`cymatique`), Aquarium des lois (`lois`), Tisserand (`chaos`), Auberge, Îles, Sirop, Le Cristal, Mycélium, Hérisson liquide (`ferrofluide`), Fourmilière, Microcosmes, Cultures, Laboratoire ; et depuis le 23/12 les versions indépendantes d'origine : Égide, Lumière, Sillage. Chaque module a son `NOTES.md`. Boutique : `boutique/`, décor gelé (entrée de catalogue seulement : `scenes/modules.json`, `SCENES.json`, `notes.json`, puis `node boutique/empaqueter.mjs`).

## 4. Construire et contrôler
- APK avec journal et robot, depuis le dernier COMMIT : scratchpad `apk7/faire.sh 0 <sortie.apk>` (17 s ; clé d'essai `/root/.voyages-cle/`, jamais lue ni affichée). Seulement quand le commanditaire le demande.
- Contrôles (`outils/commun/`) : `verif-son.cjs <www> <modules>`, `verif-app.cjs`, `verif-doigt.cjs <fichier autonome>`, `verif-cadence.cjs 33.4 <module>`, `verif-eclair.cjs <module>` ; parcours du robot : `VOYAGES_WWW=<www> SORTIE=<dossier> node briques/journal/verif-essais.mjs blanc 2 3` ou `jouer 6 0.5` (avec `QUESTIONS=1`).
- Navigateurs : agents par scratchpad `decembre/pw.sh` (3 places), mes contrôles par `decembre/pwk.sh` (1 place).

## 5. Attendu du commanditaire
- Essais sur tablette (tous les modules ; Nimbus en priorité) et retours.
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
