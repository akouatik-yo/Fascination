# En cours — atelier des briques de Voyages

À relire à chaque reprise ; tenir sous 12 Ko : ce qui est fini part dans `archives/`, les décisions dans `decisions.md`. Historiques (par grep seulement) : `archives/en-cours-jusqu-au-23-12.md`, `archives/en-cours-23-12-17h.md`, `archives/en-cours-24-12-2h.md`, `archives/en-cours-24-12-10h.md`, `archives/en-cours-24-12-16h.md`, `archives/en-cours-24-12-18h.md`.

maj : 25/12/2026 16:08 (Paris)

## 0. EN CE MOMENT (25/12/2026 16:08)
**1. Corrections de la v10 : les six lots sont TERMINÉS et commités** (Îles, Herbier, La Note, Résonance, Fourmilière, Aquarêve, Hérisson, Mycélium, Grenier, Blob, Fracas, Badaboum, Patatras, Orchestre, Maladroits, Cherche, robot). Rien n'est mesuré sur la tablette. Pas d'APK sans demande. Encore ouverts : arrêts à l'ouverture de La Note, d'Aquarêve (brique `aquarelle`), de « éclairer » (Résonance), de Temps (Îles, 617 ms), de Saint-Flocon ; chute de Badaboum à 20 images/s ; terrain de la Fourmilière à 30 images/s ; visions de Résonance à 30.
**2. Paillasse & Compagnie** (`briques/paillasse/`, globale `PC`), grand labo qui remplace Microcosmes, Laboratoire et Cultures (dossiers gardés : le labo charge leurs moteurs et leurs images). TOUTES les parties existent et sont commitées : pièce, paillasse (douze expériences), cinq appareils d'optique avec plongée, étuve vivante et treize photographies réelles (CDC), cuisine (neuf expériences), repaire du savant fou (neuf débordements, chaudron, échecs), gestes, sons, boutique (trois objets vers `paillasse#microscopes`, `#paillasse`, `#etuve`), robot (parcours 11 et 22). Choix : scratchpad `labo/CHOIX.md` (prime) ; `CONTRAT.md`, `PAPIER.md` ; images du commanditaire `labo/images/`. Ouverture jugée « magnifique » sur la tablette (60 images/s, `labo/mesures-tablette.md`). Page complète d'essai livrée à 15 h 42 (`labo/livr/`). En cours : V fluidité quand la vue bouge (`labo/BRIEF-V.md`), Z reprises (`labo/BRIEF-Z.md`, liste `labo/A-REPRENDRE.md`). Ensuite : relecteur neuf, page complète à mesurer. Fabriquer : `node construire.mjs --preuve`.
**3. Reporté, ne rien traiter** : menus, interfaces, textes, pédagogie, tutoriels (`REMARQUES-MENUS.md`).
Images encore attendues du commanditaire après 17 h 10 : ardoise, objets de cuisine. Prompts « La Terre sous cloche » écrits pour lui (scratchpad `terre/`).
Après chaque `construire.mjs` : `node briques/attente/autonomes.mjs <module>`. Suivi heure par heure : scratchpad `INDEX.md`.

**Livré le 24/12 au soir**
- **APK v10** : 40 modules, versionCode 508, 256 Mo, même signature que la v9 (sources 3c67fa2). Nouveaux : La Compagnie du Grenier, Le Blob ; Patatras, Badaboum et Fracas sans scintillement ; boutique sans bruit de fond ; robot, parcours 19 (Blob) et 20 (Grenier).
- **Site** : https://fascinations.legeekdesbois.fr (public, non indexé), servi par Ruth depuis `voyages/en-ligne/` au commit ace5bab. Utilisable à la souris : molette, clic droit neutralisé, Échap ramène à la boutique.
- **Téléchargements** : /telecharger/ (APK global et 40 APK de modules séparés, avec une page illustrée). Installation des modules séparés jamais essayée sur un vrai appareil.
- HTML du Blob et du Grenier livrés dans la conversation.

**Mettre le site à jour** : `outils/app/apk-modules/assembler.sh` (chemins du scratchpad à adapter ; `www` avec journal pour l'APK, `web` sans), recopier `web` dans `en-ligne/` (`git add -f`), CHANGER LE NOM des images modifiées (cache d'un jour), pousser, puis donner à Ruth (session_01MS9d5LYojDE5EKb9LL25hk, par send_message) le hash COMPLET. Aucun fichier caché, .py, .sh, .php. Contrôle avant envoi : scratchpad `apk10/servir.py` et `csp.cjs` (mêmes règles de sécurité). Ne PAS tester le site en curl d'ici (protection anti-robot de l'hébergeur).
**Refaire les APK de modules** : refaire tous les fichiers autonomes (`construire.mjs` de chacun, puis `node briques/attente/autonomes.mjs`), puis `outils/app/apk-modules/` (`liste.txt`, `un.sh`, `icones.py`, `page.py` ; une seule construction à la fois au premier lancement). Transfert à Ruth par une branche temporaire : demander l'accord du commanditaire à chaque fois ; la suppression d'une branche est refusée depuis cette session (403).

**Un geste reste au commanditaire** : supprimer la branche `apk-temporaire` sur la page des branches du dépôt GitHub (sans urgence).

**À recueillir** : ses essais v10 (tablette, robot 1 à 20) et sur l'ordinateur ; mesure 3 du grenier (`train/livr/grenier-mesure-3.html` ; avant : 59 images/s vue fixe, 40 qui bouge, 32 le soir ; cible 50 en mouvement) ; fluidité du bourg du Blob ; tous les sons à l'oreille.

**À faire dans la prochaine version**
1. Message clair avec un bouton « Recharger » quand un script ne se charge pas (idée de Ruth, écran d'attente commun).
2. Lumière étirée au doigt (1,90 au lieu de 1,78 à 1280×800 ; corrigée à la souris seulement).
3. Grenier : traverses lointaines qui scintillent un peu en suivant un train (0,4 % pour un seuil de 0,3) ; défis tous sur la table ; panneau de conduite haut au téléphone ; les cartes « Quand… alors… » jamais essayées au doigt de bout en bout dans la version finale.

**Ensuite, dans cet ordre** (`briques/grenier/IDEES.md`) : LE GRENIER DANS LE GRENIER (zoom sans fin dans une maquette du grenier, sa préférée), le réseau qui vit sans toi, la gare de correspondance vers la boutique ; puis les modules restants du catalogue (section 3).

## 1. Les deux derniers modules
- **La Compagnie du Grenier** (`briques/grenier/`, globale `GR`) : TERMINÉ et relu. Lire `CONTRAT.md` (« Ajouts » compris) et `PAPIER.md`. Essais : `essais-moteur`, `-cartes`, `-vie`, `-defis.mjs` (à relancer après toute retouche du moteur : les défis sont réglés finement). Scintillement : `verif-scintille.cjs jeu-grenier:table jeu-grenier:suivre`. Un réseau neuf s'ouvre dans la vraie saison du jour ; sapin et guirlande du 20/12 au 2/1. L'indicatif de la SNCF n'est PAS repris (protégé, dépôt public) : indicatif original, « on garde ».
- **Le Blob** (`briques/blob/`, globale `BL`) : TERMINÉ et relu. Consistance de la gélatine VALIDÉE, ne plus y toucher. L'affiche dessine toujours le monstre à grande gueule, jamais la silhouette de la partie ; aucune forme en colonne nulle part. Pas de vrai blob à Saint-Flocon (écart signalé).
- Codex épuisé jusqu'au 26/12 à 23 h, connexion ouverte jusqu'au dimanche 27/12 à minuit, puis `codex logout`. Il peut faire générer lui-même des images (demandes prêtes à copier).
- Robot : parcours 1 Îles et Herbier, 2 Cristal et Sirop, 3 Auberge Tisserand Lois, 4 Kaléidoscope Eau Ruche, 5 Maladroits, 6 boutique et Refuge, 7 Feu et Artifice, 8 Abysses Astéria Nimbus, 9 Résonance et La Note, 10 bêtes et Aquarêve, 11 Microcosmes Laboratoire Cultures, 12 Mycélium Hérisson Lumière, 13 Lave Sable Graveur Sillage, 14 Orchestre, 15 Fracas, 16 Cherche et trouve, 17 Patatras, 18 Badaboum, 19 Blob, 20 Grenier. Rapports reçus : les ranger dans le scratchpad `journal/recus/`, puis `texte.py` et `table.py` ; regrouper les corrections par MODULE.

## 2. À corriger (connu)
3. **Attentes longues** : Refuge, villages (4 à 6 s estimées, première fois), Pierres et Jardin du Cristal. Acceptées par le commanditaire si l'écran d'attente est beau.
4. **Fluidité non gagnée** : La Terre et L'île (Îles), Cuves du Sirop, Graveur, Abysses (neige et faune à passer sur la carte), Lave, Mycélium ; L'Eau peu. Suspect commun : le flou des menus.
5. **Îles** : « le trajet dessiné change la route de la plaque » échoue (ancien). **Nimbus**, salles de la foudre : trait nu tracé en carrés. **Sillage** : gel d'une seconde au changement de vue, non reproduit.
6. **Sons** : seuls Artifice et Les maladroits emploient le moteur commun ; le navigateur n'a compté aucune coupure sur le téléphone. Pas de son de fond : Cristal (coupé d'origine), Laboratoire, colonie du Mycélium, accueils de Microcosmes et Cultures.
7. **Téléphone** : languette de retour qui mord une carte dans Cultures, Laboratoire, Microcosmes, Résonance ; Herbier, motif placé bas (choix de composition, son avis attendu).
8. `verif-limites.cjs` ne finit pas sur Microcosmes (navigateur fermé en route) ; brique `gl`, `taille()` : une toile cachée grandit jusqu'au budget de pixels (sans danger, à nettoyer).
9. **Beauté** : Astéria (Soleil au dernier zoom), tube du Kaléidoscope, dessins très fins du Graveur, arbres du Mycélium, passage orange plat d'« Un hiver », pyrite trop lisse, romanesco sombre, plongée de l'Herbier trop rapide au début. Détail : `RESERVES.md`.

## 3. Modules
- **40 modules dans la v10.** Les 32 de la v7 : Lave, Feu, Sable, Feux d'artifice, Nimbus, Astéria, Résonance, Abysses, Aquarêve, Arachnofolies, Refuge vivant (Nouk et Lumi), Ruche, L'Eau, Cathédrale de poche (`kaleidoscope`), Herbier de l'infini (Fractales, `herbier`), Graveur, La Note (`cymatique`), Aquarium des lois (`lois`), Tisserand (`chaos`), Auberge, Îles, Sirop, Le Cristal, Mycélium, Hérisson liquide (`ferrofluide`), Fourmilière, Microcosmes, Cultures, Laboratoire, et les versions d'origine Égide, Lumière, Sillage.
- **Les maladroits** (`briques/maladroits/`), 33e : recréé de zéro et livré en HTML le 23/12 à 17 h 20 ; cinq espaces (table, atelier, salon, cousines, cinéma) ; réveillé dans la boutique par le petit mannequin (`futur:marche`), parcours ajouté au robot. Dans l’APK v8. Essayé en HTML par le commanditaire le 23/12 : « vraiment génial », le module le plus drôle à ses yeux ; rien à corriger de signalé. Non vérifié : fluidité et son réels, vent du salon muet, accordéon en fratrie, apprentissage local d'un obstacle lointain.
- Chaque module a son `NOTES.md`. Boutique : `boutique/`, décor gelé.
- Ajoutés depuis : Fracas, L'Orchestre impossible, Le grand livre des trouvailles, La Maison Patatras, Badaboum & Fils, Le Blob, La Compagnie du Grenier.
- **Restent à faire** : forêt (`livre`), Phare aux trois ombres (`ombres`), lucioles, bulles, murmurations (objets endormis dans la boutique ; leurs images ont été demandées ailleurs par le commanditaire) ; pendule aux vrais rouages (sans objet, voir la mécanique de Patatras).

## 4. Construire et contrôler
- APK avec journal et robot, depuis le dernier COMMIT : `outils/app/apk-modules/assembler.sh`, puis `construire-apk.mjs` (commande dans le scratchpad `apk9/faire.sh` ; versionCode calculé tout seul ; il copie aussi les fichiers d'images non commités ; clé d'essai `/root/.voyages-cle/`, jamais lue ni affichée). Puis `apk9/ouvrir.cjs <modules>` (toutes les pages) et `apk9/coeur.cjs`. Seulement quand le commanditaire le demande.
- Contrôles (`outils/commun/`) : `verif-son.cjs <www> <modules>`, `verif-app.cjs`, `verif-doigt.cjs <fichier autonome>`, `verif-cadence.cjs 33.4 <module>`, `verif-eclair.cjs <module>` ; parcours du robot : `VOYAGES_WWW=<www> SORTIE=<dossier> node briques/journal/verif-essais.mjs blanc 2 3` ou `jouer 6 0.5` (avec `QUESTIONS=1`).
- Navigateurs : agents par scratchpad `decembre/pw.sh` (3 places), mes contrôles par `decembre/pwk.sh` (1 place).

## 5. Attendu du commanditaire
- Parcours 1 à 20 sur la v10 (tablette, téléphone), avis sur les nouveaux modules, sur le site et sur les sons.
- Choix sur `prefers-reduced-motion` (posé il y a longtemps ; Astéria et Nimbus le suivent déjà).
- Rangement de ses dépôts publics, après quoi : transmettre le portage WebAssembly à l'auteur de `@cesarvenzac/lava` (sous MIT, à décider).
- Ancienne clé de signature de l'APK présente sur la vieille branche publique `ccr-ba505dc0-e427km` (déclarée compromise et remplacée) : à traiter par lui ou Kurt, pas par l'atelier.
- Prochains modules (il en a « plein »).

## 6. Idées et pistes pour plus tard
- **Chantier d'harmonisation des interfaces (à venir)** : interfaces ÉVOLUTIVES dans tous les modules, simples au départ, plus riches pour qui approfondit (demande du 24/12). Modèle à écrire dans `briques/grenier/PAPIER.md`, section des trois étages.
- **Ruche, retours de premier essai (21/12, à traiter plus tard, après d'autres essais du commanditaire)** : la ruche a l'air de flotter (ancrer au sol ou à une branche, ombre portée) ; le cycle jour/nuit passe trop vite à l'écran : les abeilles n'ont pas le temps d'aller de la ruche à la fleur (découpler l'horloge visuelle du calendrier du jeu, ou rallonger les vols). Le reste lui plaît (« très joli »). Hélios : captures jugées splendides.
- **Module demandé (21/12)** : une **pendule dont les rouages fonctionnent réellement**, fascinante à regarder plus de dix minutes.
- **Carnet d'atelier du commanditaire (reçu le 20/12)** : 41 modules souhaités dans l'application, 124 prompts (74 originaux, 50 reconstitués), 668 idées. Index et prompts au scratchpad `duels/` (INDEX.md, prompts/, idees.csv ; l'original reste chez le commanditaire). À chaque module reçu : l'agent d'analyse lit ses prompts pour comparer l'intention aux résultats et compléter. Nouveaux pour l'atelier (absents de la boutique) : Le Soleil vivant, La Machine à réactions en chaîne (abandonnée, prompts gardés), et les huit machines de décembre : La Lettre dans le sirop (écoulements), L'Herbier de l'infini (fractales), L'Auberge des témoins incompatibles (illusions), L'Aquarium des lois minuscules (jeu de la vie, Lenia), Le Graveur à deux mains (harmonographe), Le Tisserand du chaos (attracteurs et motifs de Turing), La Note qu'on peut ramasser (cymatiques), Les Îles de la casserole (convection, points chauds). La boutique devra leur faire une place (porte mystérieuse, objets endormis à ajouter).
- **Hérisson liquide** : le nom est validé et on peut en jouer ; idée du commanditaire : un vrai hérisson de ferrofluide qui se matérialise depuis une flaque, « en mode Terminator », dans l'application (boutique ou module).
- Pistes reportées pour Astéria, Nimbus, les éclipses, la collision, le feu et les sources ouvertes : `archives/en-cours-24-12-18h.md`, section 6.

## 7. Fichiers de référence
- `MANIERE-DE-TRAVAILLER.md` (méthode, à relire), `RESERVES.md`, `decisions.md`, `CREDITS.md`, `BRIQUES.md`, `SOURCES-OUVERTES.md`, `IMAGES-GENEREES.md` : par grep, jamais en entier.
- Scratchpad : `INDEX.md` (court).
