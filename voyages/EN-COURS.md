# En cours — atelier des briques de Voyages

À relire à chaque reprise ; tenir sous 12 Ko : ce qui est fini part dans `archives/`, les décisions dans `decisions.md`. Historiques (par grep seulement) : `archives/en-cours-jusqu-au-23-12.md`, `archives/en-cours-23-12-17h.md`.

maj : 23/12/2026 18:31 (Paris)

## 1. PROCHAINE ÉTAPE : le plan de correction global
**23/12/2026 18:08 : les 12 résultats sont reçus et dépouillés. Constats et plan en quatre vagues : `PLAN-TELEPHONE.md`. Plan VALIDÉ le 23/12 à 18 h 30 : les quatre vagues à la suite, PUIS adapter les parcours du robot, intégrer Les maladroits, reconstruire l’APK (demandé) pour des essais sur TABLETTE. **État à 19 h 50 : vague 1 finie et poussée ; vague 2 : 2D finie, 2A et 2B et 2C (boutique) en cours ; vague 3 : 3A (Opus) et 3C en cours, restent 3B (îles, nimbus, cristal, refuge, après 2B) et 3D (fourmilière, sirop, graveur, sable, abysses, après 2A) ; vague 4 : brief à écrire.** Autonomes (`*-autonome.html`) commités une seule fois, à la fin. Briefs : scratchpad `plan-tel/COMMUN.md`, `BRIEF-1.md`…** Mesures : scratchpad `journal/recus/table-tel.txt` (tableau), `tel-v7/` (rapports, captures, planches), `plan-tel/` (profils d'ouverture, `prof8.cjs`). Le reste de cette section est l'ancienne marche à suivre.
Le commanditaire envoie, juste après le compactage, les résultats des **12 parcours du robot joués sur son TÉLÉPHONE** (APK v7, version sans questions). Demande : « réfléchir à un plan de correction global optimisé ».
- **Parcours 1 à 5 joués en PORTRAIT, 6 à 12 en PAYSAGE.** Le portrait est abandonné (décision du 23/12, 17 h 24) : dans les parcours 1 à 5, garder les gels, saccades, erreurs, son et mémoire ; ignorer cadrages, boutons et débordements.
- La **tablette** n'a pas encore joué les parcours de la v7 ; ses seules mesures sont celles du matin (v6 : boutique, Îles, Fractales), dans le scratchpad `tablette/CONSTATS.md`.

**Marche à suivre**
1. Ranger les fichiers reçus dans le scratchpad `journal/recus/` (HORS dépôt), les lire par `lire.py <motif> <module>` ; ne jamais en charger un entier dans le contexte. Un agent Sonnet peut dépouiller les douze et rendre UN tableau : par module et par scène, première image, gels de plus de 0,5 s, médiane et 95e centile, mémoire, erreurs, pertes de contexte, son, étapes introuvables, réponses du commanditaire.
2. Croiser avec le relevé en paysage de téléphone fait ici (scratchpad `paysage-tel/` : `releve.txt`, un `.json` et une image par module ; boutons hors écran, cachés, trop petits) et avec les réserves ouvertes (section 2).
3. Chercher les CAUSES COMMUNES avant les défauts isolés : une correction dans une brique (`qualite`, `son`, `travailleur`, `socle`, coquille) vaut mieux que trente retouches. Causes probables : compilation des nuanceurs à l'ouverture des scènes ; décodage des grandes images ; qualité qui ne remonte pas ; interfaces prévues pour 844 px de haut et non 390.
4. Proposer le plan au commanditaire AVANT de lancer : vagues, modèles, coût estimé, ce qu'on ne fera pas. Puis lots courts, sept agents au plus.
5. APK seulement quand il le demande (il contiendra le paysage forcé et Les maladroits).

**Relevé en paysage de téléphone (844×390, v7, écran d'ouverture seulement ; les autres scènes ne sont pas vues)** : 33 pages ouvertes, aucune inutilisable ; planches `paysage-tel/planche.jpg` et `planche2.jpg`.
- Bien : boutique, Abysses, Artifice, Astéria, Auberge, Nimbus, Résonance, Sillage, Lumière, L'Eau, Cristal, Tisserand, Kaléidoscope, Lave, Lois, Îles, Sable, Refuge, Ruche, maladroits.
- À resserrer : accueils d'Arachnofolies, Fourmilière, Cultures, Microcosmes et Aquarêve (le titre prend la moitié de la hauteur, les cartes sont coupées) ; Hérisson liquide (la barre couvre un quart de l'écran et le bas de la coupelle) ; Mycélium (même barre) ; La Note (plaque petite, boutons par-dessus) ; Sirop (cuve coupée en haut, boutons sur la feuille) ; Graveur (machine trop loin) ; Fractales (motif bas, haut vide).
- Les erreurs `texImage2D` et `getImageData` de ce relevé (Hérisson, Îles, Sirop) viennent très probablement de l'ouverture en `file://` ; à confirmer par le journal du téléphone.

**Déjà fait pour ce chantier** : `android:screenOrientation="sensorLandscape"` dans `outils/app/android/AndroidManifest.xml` (les deux sens du paysage, même appareil tenu en portrait), jamais encore construit ni essayé ; contrôles `outils/commun/` passés en 844×390 et 1200×750. Les HTML ouverts dans un navigateur suivent, eux, l'orientation de l'appareil : à traiter seulement s'il le demande.

## 2. À corriger (état connu avant les résultats du téléphone)
1. **Son** : seuls les moteurs des feux d'artifice et des maladroits emploient `briques/son/moteur-son.js`. Les essais diront si le grésillement a disparu ; si oui, l'étendre à tous les modules sonores, sinon chercher ailleurs. Le bouton du son qui s'éteint au premier appui sur un appareil lent n'est corrigé que dans Artifice. Égide indépendante garde un tampon court (10 ms).
2. **Gels à l'ouverture** : Îles (« Deux plaques » plusieurs secondes, éruption et plongée lourdes), Résonance (régie plein écran, MilkDrop), Astéria (three.js), Kaléidoscope (gain non prouvé), spectacle de l'Aquarium, « Un hiver » (saccade possible avant chaque lieu), boutique (65 blocages de 0,1 à 0,9 s en changeant de pièce, mesurés sur la v6).
3. **Coût** : L'Eau (Croisée, Piano, Goutte), Palais de givre de Nimbus, serpent du Laboratoire, géode, « course entière » du salon des maladroits (350 appels, 400 000 triangles).
4. **Beauté** : Astéria (Soleil au dernier zoom), Kaléidoscope (finesse du tube), Graveur (dessins très fins), Mycélium (arbres de la forêt : images demandées, scratchpad `reserves/L1/DEMANDES-IMAGES.md`), Cristal (passage orange plat d'« Un hiver », lettres peu lisibles sur la vitre givrée, tranche de pyrite trop lisse, intérieur de la géode), romanesco (zones sombres), Fractales (plongée trop rapide par moments, surtout au début, et image très floue avant de s'affiner : constats du commanditaire du 23/12).
Détail des réserves : `RESERVES.md` (◐ et ☐ seulement).

## 3. Modules
- **Dans l'APK v7** (23/12, 14 h 47, versionCode 360, commit d9f8467, 156 Mo), 32 pages : Lave, Feu, Sable, Feux d'artifice, Nimbus, Astéria, Résonance, Abysses, Aquarêve, Arachnofolies, Refuge vivant (Nouk et Lumi), Ruche, L'Eau, Cathédrale de poche (`kaleidoscope`), Herbier de l'infini (Fractales, `herbier`), Graveur, La Note (`cymatique`), Aquarium des lois (`lois`), Tisserand (`chaos`), Auberge, Îles, Sirop, Le Cristal, Mycélium, Hérisson liquide (`ferrofluide`), Fourmilière, Microcosmes, Cultures, Laboratoire, et les versions d'origine Égide, Lumière, Sillage.
- **Les maladroits** (`briques/maladroits/`), 33e : recréé de zéro et livré en HTML le 23/12 à 17 h 20 ; cinq espaces (table, atelier, salon, cousines, cinéma) ; réveillé dans la boutique par le petit mannequin (`futur:marche`), parcours ajouté au robot. PAS encore dans un APK. Essayé en HTML par le commanditaire le 23/12 : « vraiment génial », le module le plus drôle à ses yeux ; rien à corriger de signalé. Non vérifié : fluidité et son réels, vent du salon muet, accordéon en fratrie, apprentissage local d'un obstacle lointain.
- Chaque module a son `NOTES.md`. Boutique : `boutique/`, décor gelé.
- Encore endormis dans la boutique (10) : arcade, instruments, livre, ombres, lucioles, vagues, bulles, blob, cristallisation, murmurations. (Certains ont peut-être déjà leur module ailleurs : `cristallisation` et Le Cristal, `vagues` et L'Eau, à vérifier avant d'y toucher.)

## 4. Construire et contrôler
- APK avec journal et robot, depuis le dernier COMMIT : scratchpad `apk7/faire.sh 0 <sortie.apk>` (17 s ; clé d'essai `/root/.voyages-cle/`, jamais lue ni affichée). Seulement quand le commanditaire le demande.
- Contrôles (`outils/commun/`) : `verif-son.cjs <www> <modules>`, `verif-app.cjs`, `verif-doigt.cjs <fichier autonome>`, `verif-cadence.cjs 33.4 <module>`, `verif-eclair.cjs <module>` ; parcours du robot : `VOYAGES_WWW=<www> SORTIE=<dossier> node briques/journal/verif-essais.mjs blanc 2 3` ou `jouer 6 0.5` (avec `QUESTIONS=1`).
- Navigateurs : agents par scratchpad `decembre/pw.sh` (3 places), mes contrôles par `decembre/pwk.sh` (1 place).

## 5. Attendu du commanditaire
- Résultats des 12 parcours sur téléphone (tout de suite), puis parcours sur tablette avec questions ; retours sur Les maladroits en HTML.
- Prolonger ou non la connexion de génération d'images : `codex logout` prévu le 24/12 vers 18 h 55.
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

## 8. À faire à l'étape « parcours » (après les vagues)
- Hypothèse à MESURER sur la tablette : le flou d'arrière-plan des panneaux (`backdrop-filter`, brique `ecrin` et une vingtaine de feuilles de style) est recalculé à chaque image à la définition de l'écran ; cela expliquerait que baisser la qualité n'aide pas dans L'Eau et les Îles. Ajouter au robot, pour cinq modules, une étape « sans flou » (même scène, `backdrop-filter:none`) comparée à la même scène avec.
- Ajouter le parcours des maladroits à un parcours joué, une mesure de fluidité avant et après par module, et des touchers « Un défaut » par vrai doigt.
- Reconstruire TOUS les autonomes, `verif-limites.cjs` sur l'assemblage, ouvrir chaque page, puis l'APK (demandé).
- Le journal d'essai fausse ses propres mesures : il décodait les grands décors de la boutique sur le fil principal (0,8 à 2 s de gel à chaque nouvelle pièce ; corrigé le 23/12 au soir par des vignettes). Ajouter au robot une étape témoin « analyse suspendue » dans la boutique et deux modules, pour chiffrer ce que le journal coûte encore. À essayer : la rue (`seuil`), tâches de 115 à 250 ms (pluie).

## 9. Écrans d'attente et « cherche et trouve » (décidé le 23/12 à 22 h 05)
- **Écrans d'attente** : un style par module ; image foisonnante, jamais retirée seule : quand c'est prêt, le coureur a franchi l'arrivée et on touche pour entrer. La progression EST dans le décor : un coureur animé avance sur une piste vide de l'image selon l'avancement réel (`window.VOYAGES_PREPARE = { fait, total }`, demandé à l'agent 3B pour ses modules ; à étendre). Aucun délai ajouté ; pas de jeu de recherche pendant l'attente. Pendant la contemplation, le module prêt derrière est en pause (pas de chauffe).
- **Module « cherche et trouve »** dans la salle de jeux : tous ces tableaux et quelques autres, avec la recherche d'objets (positions à relever sur chaque image), zoom au doigt.
- Images : scratchpad `codex/images/attente/` (24 décors avec piste, 3 planches de 8 coureurs × 6 poses), sorties dans `images/attente/`. À relire une par une ; agrandir ×2 comme les décors de la boutique (3344×1882). Connexion jusqu'au 24/12 vers 18 h 55.
- PAS dans l'APK des essais sur tablette du 23/12.
