# En cours — atelier des briques de Voyages

À relire à chaque reprise ; tenir sous 12 Ko : ce qui est fini part dans `archives/`, les décisions dans `decisions.md`. Historiques (par grep seulement) : `archives/en-cours-jusqu-au-23-12.md`, `archives/en-cours-23-12-17h.md`, `archives/en-cours-24-12-2h.md`, `archives/en-cours-24-12-10h.md`, `archives/en-cours-24-12-16h.md`, `archives/en-cours-24-12-18h.md`, `archives/en-cours-25-12-18h.md`.

maj : 26/12/2026 19:19 (Paris)

## 0. EN CE MOMENT (26/12/2026 19:19) — aucun agent en marche ; essais et mesures du commanditaire attendus
**Astéria, système solaire complet et Fabrique** : TERMINÉ et commité. `briques/asteria/CHANTIER-SYSTEME.md` et NOTES (lot 10) font foi. Page à mesurer : scratchpad `systeme/Asteria-systeme-solaire-3.html`. Premier essai du commanditaire (page 1) : « somptueuse », « magnifique » ; ne pas réduire les textures ; 35 à 54 images/s sauf le Soleil (10,7, allégé depuis, à mesurer) ; mesures dans `systeme/mesures-tablette.md`. **Ne pas toucher au grand Voyage** : à reconstruire avec le commanditaire, après d'autres retouches des scènes anciennes qu'il annoncera. À lui proposer alors : la Fabrique à la place de « Les familles stellaires ». Avant toute diffusion : licence de Cérès (DLR, non commerciale), relire Phobos et Callisto.
**Fracas en chapitres** : TERMINÉ dans sa première version, les 80 niveaux (8 chapitres de 10) construits, ouverts un par un sans erreur et commités. `briques/fracas/CHANTIER-CHAPITRES.md`, `chapitres.js` et la tête de `NIVEAUX.md` font foi. Page à essayer : scratchpad `fracas3/Fracas-chapitres-3.html`. À reprendre selon ses retours : solutions pointues (mèche lente, pingouin, court-circuit, sauna, quelques agilités) ; grand final à rendre plus fou que les autres Armageddon ; robot de ménage un peu vide ; `niveaux/ESSAIS.md` pas réécrit pour les nouveaux ; robot d'essai (`briques/journal`) pas adapté aux chapitres ; retirer « Mesurer » (`fc-mesure.js`) après mesure.
**À la reprise** : ne rien lancer de soi-même. Il va essayer Fracas (page 3) et Astéria (page 3) et envoyer des captures du tableau « Mesurer » et des remarques par numéro de niveau (« 7-4 trop pointu »). Regarder d'abord la ligne du Soleil et « Détail prêt en » pour Jupiter et Saturne, à comparer avec `systeme/mesures-tablette.md` (scratchpad). Il annoncera ensuite d'autres retouches des scènes anciennes d'Astéria, puis la reconstruction du grand Voyage ensemble.
**Quota** : 87 % de l'hebdomadaire le 26/12 à 17 h ; Sonnet par défaut, Opus seulement si nécessaire (sa remarque). Codex disponible, `codex logout` du 27/12 à minuit.
**La Terre sous cloche** (`briques/terre/`) : reste une page seule pour une autre application du commanditaire, dernière version `terre/K/La-Terre-sous-cloche-3.html`. Licences à contrôler avant diffusion : climats Köppen-Geiger, relief Mapzen.
**Labo** : mesuré le 26/12 à 11 h 26, bon partout. Trois arrêts de 0,2 s après la prise du givre, vue immobile (`labo/A-REPRENDRE.md`) : on s'arrête là sauf s'il les remarque.

**Paillasse & Compagnie** (`briques/paillasse/`, globale `PC`) : grand labo qui remplace Microcosmes, Laboratoire et Cultures (dossiers gardés : il charge leurs moteurs et leurs images). Tout existe et tout est commité : pièce peinte et en 3D, douze expériences de paillasse, cinq appareils d'optique avec plongée, étuve vivante et treize photographies réelles (CDC, domaine public), cuisine (neuf expériences), repaire du savant fou (neuf débordements, chaudron, échecs), gestes, sons, gags, boutique (trois objets vers `paillasse#microscopes`, `#paillasse`, `#etuve`), robot (parcours 11 et 22). Essayé sur la tablette le 25/12 : ouverture « magnifique », labo complet « vraiment super chouette », 55 à 60 images/s à l'arrêt, 43 à 60 en tournant, 28 aux microscopes (`labo/mesures-tablette.md`). Ses choix : `labo/CHOIX.md` (prime) ; `CONTRAT.md`, `PAPIER.md` dans le module ; ses images : `labo/images/` ; restes : `labo/A-REPRENDRE.md`. Fabriquer : `node construire.mjs --preuve`.
Images `labo-5-ardoise` et `labo-12-cuisine-objets` encore proposées au commanditaire (facultatives, demandes dans `labo/demande/`).

**Corrections de la v10 : six lots terminés et commités** (retours du 25/12 au matin, rapports `journal/recus/noel/`). Encore ouverts : arrêts à l'ouverture de La Note, d'Aquarêve (brique `aquarelle`), de « éclairer » (Résonance), de Temps (Îles, 617 ms), de Saint-Flocon ; chute de Badaboum et chantier à préparer ; terrain de la Fourmilière et visions de Résonance à 30 images/s. Rien de cela n'est mesuré sur la tablette, ni les sons refaits (Résonance, Herbier, La Note, Hérisson, Mycélium, Îles) écoutés.

**REPORTÉ, NE RIEN TRAITER : menus, interfaces, textes, pédagogie, tutoriels** : travail collectif à venir sur tous les modules, à son signal (`REMARQUES-MENUS.md`). Public visé : tous les âges, application gratuite ; relecture scientifique avant diffusion.

**Pas d'APK ni de mise en ligne sans sa demande.** Dernière version livrée : v10 (24/12), site https://fascinations.legeekdesbois.fr et `/telecharger/` servis par Ruth (session_01MS9d5LYojDE5EKb9LL25hk). Marche à suivre pour l'APK, le site et les APK séparés : `archives/en-cours-25-12-18h.md`, section 0, et `outils/app/apk-modules/`. Geste laissé au commanditaire : supprimer la branche `apk-temporaire`.

**Prochaine version de l'application** : le labo, toutes les corrections, le robot refait (questions au bon moment, parcours 11, 21, 22) ; bouton « Recharger » quand un script ne se charge pas ; Lumière étirée au doigt (1,90 au lieu de 1,78).
**Ensuite** : le grenier dans le grenier (sa préférée), le réseau qui vit sans toi, la gare de correspondance (`briques/grenier/IDEES.md`) ; modules restants (section 3). « La Terre sous cloche » (globe en diorama, trafic et météo) : trois prompts écrits pour ses duels sur arena.ai le 25/12, pourra servir ici.

## 1. Les deux derniers modules
- **La Compagnie du Grenier** (`briques/grenier/`, globale `GR`) : TERMINÉ et relu. Lire `CONTRAT.md` (« Ajouts » compris) et `PAPIER.md`. Essais : `essais-moteur`, `-cartes`, `-vie`, `-defis.mjs` (à relancer après toute retouche du moteur : les défis sont réglés finement). Scintillement : `verif-scintille.cjs jeu-grenier:table jeu-grenier:suivre`. Un réseau neuf s'ouvre dans la vraie saison du jour ; sapin et guirlande du 20/12 au 2/1. L'indicatif de la SNCF n'est PAS repris (protégé, dépôt public) : indicatif original, « on garde ».
- **Le Blob** (`briques/blob/`, globale `BL`) : TERMINÉ et relu. Consistance de la gélatine VALIDÉE, ne plus y toucher. L'affiche dessine toujours le monstre à grande gueule, jamais la silhouette de la partie ; aucune forme en colonne nulle part. Pas de vrai blob à Saint-Flocon (écart signalé).
- Codex épuisé jusqu'au 26/12 à 23 h, connexion ouverte jusqu'au dimanche 27/12 à minuit, puis `codex logout`. Il peut faire générer lui-même des images (demandes prêtes à copier).
- Robot : parcours 1 Îles et Herbier, 2 Cristal et Sirop, 3 Auberge Tisserand Lois, 4 Kaléidoscope Eau Ruche, 5 Maladroits, 6 boutique et Refuge, 7 Feu et Artifice, 8 Abysses Astéria Nimbus, 9 Résonance et La Note, 10 bêtes, 11 labo (paillasse, microscope), 12 Mycélium Hérisson Lumière, 13 Lave Sable Graveur Sillage, 14 Orchestre, 15 Fracas, 16 Cherche et trouve, 17 Patatras, 18 Badaboum, 19 Blob, 20 Grenier, 21 martin-pêcheur d'Aquarêve, 22 labo (console, étuve, cuisine, repaire). Rapports reçus : scratchpad `journal/recus/`, puis `texte.py` ; regrouper les corrections par MODULE.

## 2. À corriger (connu)
3. **Attentes longues** : Refuge, villages (4 à 6 s estimées, première fois), Pierres et Jardin du Cristal. Acceptées par le commanditaire si l'écran d'attente est beau.
4. **Fluidité non gagnée** : La Terre et L'île (Îles), Cuves du Sirop, Graveur, Abysses (neige et faune à passer sur la carte), Lave, Mycélium ; L'Eau peu. Suspect commun : le flou des menus.
5. **Îles** : « le trajet dessiné change la route de la plaque » échoue (ancien). **Nimbus**, salles de la foudre : trait nu tracé en carrés. **Sillage** : gel d'une seconde au changement de vue, non reproduit.
6. **Sons** : seuls Artifice et Les maladroits emploient le moteur commun ; le navigateur n'a compté aucune coupure sur le téléphone. Pas de son de fond : Cristal (coupé d'origine).
7. **Téléphone** : languette de retour qui mord une carte dans Résonance ; note de la boutique trop haute pour les microscopes (chantier des interfaces).
9. **Beauté** : Astéria (Soleil au dernier zoom), tube du Kaléidoscope, dessins très fins du Graveur, arbres du Mycélium, passage orange plat d'« Un hiver », pyrite trop lisse, romanesco sombre, plongée de l'Herbier trop rapide au début. Détail : `RESERVES.md`.

## 3. Modules
- **40 modules dans la v10** (38 dans la prochaine : le labo en remplace trois). Les 32 de la v7 : Lave, Feu, Sable, Feux d'artifice, Nimbus, Astéria, Résonance, Abysses, Aquarêve, Arachnofolies, Refuge vivant (Nouk et Lumi), Ruche, L'Eau, Cathédrale de poche (`kaleidoscope`), Herbier de l'infini (Fractales, `herbier`), Graveur, La Note (`cymatique`), Aquarium des lois (`lois`), Tisserand (`chaos`), Auberge, Îles, Sirop, Le Cristal, Mycélium, Hérisson liquide (`ferrofluide`), Fourmilière, Microcosmes, Cultures, Laboratoire, et les versions d'origine Égide, Lumière, Sillage.
- **Les maladroits** (`briques/maladroits/`) : « vraiment génial » ; ouverture lente (1,8 s) étalée le 25/12, à vérifier.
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
