# En cours — atelier des briques de Voyages

À relire à chaque reprise ; tenir sous 12 Ko : ce qui est fini se retire (git le garde), les décisions vont dans `decisions.md`.

maj : 02/01/2027 11:53 (Paris)

**Consigne en cours (02/01/2027 11:53)** : LA SALLE DE JEU, seule pièce en chantier (`manoir/SALLE-DE-JEU.md`), tout lancé sauf le voyage en train. Terminés : `lucarnes`, `billard` et `jouer`, `insomnie`, `peche`, cache-cache. En cours : la pièce, `echecs`, `cabine`, `poupee`, `pince` et `timide`, `escargots` (photoréalistes), corrections de la v14 et bouton « Portes ». IL surveille le quota : qualité d'abord, corrections immédiates, aucun rappel. Paysage seulement. Un nouk n'a pas de visage.

## 00. GRAND CHANTIER : LE MANOIR (point du 02/01/2027 08:36)
**Nuit du 02/01** : salon, bibliothèque, verrière et cathédrale finis en vrai (55 vues) ; le feu, le microscope et la rosace se jouent sans quitter la pièce (`briques/raccord`) ; Arbre-Monde, deux logis ; maquette corrigée ; parcours d'essai refaits. Rêves en calcul. Réunion des pièces dans le domaine en cours. La paillasse jouée dans la verrière : après la prochaine version.
**Lire d'abord** : scratchpad `REPRISE.md` (agents en marche, chaîne de rendus, outils, suite). Demande qui fait foi : `manoir/DEMANDE.md` ; plan : `manoir/PLAN.md` ; lieux : `manoir/lieux.json`, `plans.js` ; contrat de la brique : `briques/manoir/CONTRAT.md`. Dossier montré : https://claude.ai/artifact/6h1oGymcWzjap9DBRaXE2W
**ARCHITECTURE SANS COUTURE (02/01 00:16, prime)** : `manoir/SANS-COUTURE.md`. On est dans un lieu où l'on touche à tout, pas dans des modules : l'expérience se joue dans le décor, chargement seulement si indispensable. Première preuve : le feu joué dans le salon.
**Principe** : décor modélisé par programmes Blender, rendu par Cycles depuis chaque point de vue, affiché en une passe plein écran ; sablier, sable, flammes et poussières vivants par-dessus.
**Validé par le commanditaire (01/01)** : le décor du hall (« je ne changerai absolument rien »), les vingt portes, les merveilles, le cochon-dinde, les meubles. Fluidité prouvée sur sa tablette : 26 à 30 images par seconde.
**Priorité (23 h 40)** : créer toutes les pièces au niveau actuel (2048) ; la double finesse est notée pour plus tard. **Le hall a ses quatorze vues, « incroyablement beau »** : https://claude.ai/artifact/U6cVBML7hnxmxXcLT98ETg. **L'Arbre-Monde** : conception `manoir/ARBRE-MONDE.md`, images validées, preuve de trois logis en cours (`briques/arbre/`). **En cours** : salon du feu, grande bibliothèque, cathédrale, grande verrière (reprise du labo), trophées, maquette corrigée. **Règles neuves** : une scène, un lieu ; bornes d'arcade pour Fracas, Badaboum et Patatras.
**Il demande** : au moins dix points de vue dans le hall (quatorze, faits) et plus de quatre dans les grandes pièces ; **le salon du feu** (même cheminée que le module Feu, trophées extraordinaires qui s'animent en rêve, grandes scènes de chasse ou champêtres décalées) ; **la grande bibliothèque** (salle des cartes imaginaires ; futur lieu des fiches pédagogiques).
**Fait** : `briques/manoir/` (brique), `briques/manoir/blender/` (hall, 38 meubles, environ 160 merveilles, cochon-dinde, vingt portes), portes devenues écrans de chargement dans `briques/attente/` (à appliquer aux modules à la prochaine version).
**Maquette entière** (01/01/2027 21:19) : `briques/domaine/` (contrat : `CONTRAT.md`), l'île et les 28 lieux en volumes simples, menu de démarrage, plan, carnet de l'architecte ; chaque pièce finie remplacera ses volumes. Maquette montrée : https://claude.ai/artifact/EVVbeRhj67paZ42AiYdmRy.
**Règles du récit** : jamais de lune (ni croissant), jamais une autre île ni un château par une fenêtre, aucun texte lisible, rien de reconnaissable d'une œuvre existante.
**Plan actuel de l'application réparé** (440 captures, trois états) : pour la prochaine APK. Vignettes faibles à refaire un jour : Sillage, egide/a1-0, fracas/atelier, mycelium/colonisation.

**Salle de jeu (02/01/2027 14:33)** : décor fini (17 vues, hors git, copie dans scratchpad `hors-git/`), tous les jeux finis ; validés par lui : petit monde, échecs et dames. Réunion des jeux dans la pièce en cours (consigne : scratchpad `jeux/U/CONSIGNE.md`). Voyage en train : à sa demande seulement.

**Aventure (02/01/2027 12:47)** : dossier PDF et prompts de trois manches de duels remis au commanditaire ; prompts : `manoir/AVENTURE-DUELS.md`. Il rapportera les gagnants ; ne rien écrire du récit avant.

## 0. VERSION LIVRÉE : v15 (02/01/2027, code 898, 380 Mo ; scratchpad `apk15/`). Salle de jeu réunie avec tous ses jeux, bouton « Portes », feu froid en rêve, coupe de l'arbre corrigée, mises à jour légères. **L'ancienne boutique n'est plus dans l'application** (sa demande : « on y reviendra pas ») : la page hôte `boutique/` ne garde que le catalogue des modules et un lieu vide ; profils, registre et essais s'ouvrent depuis l'accueil de l'île. Images et scènes peintes gardées au dépôt. Jamais essayée sur tablette.
**À PARTIR DE LA 16 : UNIQUEMENT DES MISES À JOUR LÉGÈRES** : `apk15/faire.sh 0 "" 16` (assemble et numérote), puis `node outils/app/faire-maj.mjs maj outils/app/versions/15.txt.gz <www> 16 <sortie.zip>` (clé par variables), garder `outils/app/versions/16.txt.gz`, essais `outils/app/essais-maj.mjs`. Il l'installe par « Mettre à jour » sur l'accueil. Envoi impossible au-delà de 400 Mio par fichier.
Avant : v14 (code 849, commit eae72da). Précédente : v13 (code 772, commit f34f8b6).
**À la reprise, lire seulement** : ce fichier, puis le scratchpad `REPRISE.md`.

**ENSUITE, dans l'ordre**
1. Lire ses exports de la v13 (outils : scratchpad `livrees/texte.py`, `table.py` ; références v11 et v12 : `rapports/`), corriger ce que les mesures accusent.
2. Ses corrections suivantes, une à une : un ou deux agents Sonnet par module, page HTML envoyée dès qu'elle est vérifiée.
3. **Néon EN PAUSE** : il donnera ses consignes module par module. Ni filtre ni teinte : une autre façon d'afficher. `briques/songe` n'est chargée nulle part ; essai du Grenier dans le commit 79eaf41.
4. À son signal : retour en arrière module par module ; architecture de la boutique avec lui (cabinet gris des profils, carte du plan, carnet `bt-carnet.js` en partie en double, vignettes des créations).

**À surveiller dans ses mesures** : géant en flammes ; villages du refuge (15 à 20 % de triangles en plus) ; phare et ses lampes ; Astéria et Paillasse (arrêts à l'ouverture) ; L'île ; chute de Badaboum ; tourbillon et effeuilleuse des rouages ; Auberge, La Note, Nef du Kaléidoscope ; sons de murmuration, lucioles, phare, rouages, feu, maladroits, refuge. Mesures du 28/12 : scratchpad `livrees/mesures-28-12/MESURES.md`.
**Défauts connus des dernières retouches** : refuge en forêt, certains s'enfoncent au pied de la falaise, tremblements pendant festins et veillées, tube et toboggan peu fréquentés ; feu au téléphone, consigne d'épreuve en partie sous le menu du haut ; maladroits au salon, pieds enfoncés dans les objets très fins ; Grenier, deux dessins refusés pendant une image au démarrage ; `verif-limites.cjs` n'ouvre pas les scènes des menus communs ; Badaboum, petites taches de lumière dans les appartements.

**Codex ouvert jusqu'au 05/01/2027**, à sa demande ; ensuite `codex logout`. Lanceur : scratchpad `codex/lancer.py <file.md>`, découpe : `codex/decoupe.py`.
**Toutes les images sont gardées** (sa demande du 28/12) ; originaux dans le scratchpad `bibliotheque/`. Les fichiers reçus sont verrouillés par l'environnement : les laisser.
**Surprise du phare** : écrite seulement dans le scratchpad `phare/CHOIX.md` ; ne pas la dire ni l'écrire dans le dépôt avant qu'il l'ait vue. Jetée du phare « splendide » : ne pas y toucher.
**Astéria** : ne pas réduire les textures, ne pas toucher au grand Voyage, à reconstruire avec lui (`CHANTIER-SYSTEME.md`). La Terre sous cloche (`briques/terre/`) : page seule pour une autre application à lui, licences à contrôler avant diffusion (Köppen-Geiger, Mapzen).
**REPORTÉ à son signal** : textes, pédagogie, tutoriels (`REMARQUES-MENUS.md`). Public : tous les âges, application gratuite ; relecture scientifique avant diffusion.
**Pas d'APK, de mise en ligne ni de branche sans sa demande.** En ligne : v10, https://fascinations.legeekdesbois.fr et `/telecharger/`, servis par Ruth (session_01MS9d5LYojDE5EKb9LL25hk). Geste laissé au commanditaire : supprimer la branche `apk-temporaire`.
**Idées gardées** : `IDEES.md`.

## 1. À corriger (connu)
- **Fluidité à juger sur la v13** : La Terre et L'île (Îles), Cuves du Sirop, Graveur, Abysses, Lave, Mycélium, L'Eau (le 28/12 : flou des menus retiré partout, juges de qualité réparés, méduses des Abysses quatre fois moins chères). Méthode : `MANIERE` § 5.
- **Nimbus**, salles de la foudre : trait nu tracé en carrés. **Sillage** : gel d'une seconde au changement de vue, non reproduit.
- **Sons** : seuls Artifice et Les maladroits emploient le moteur commun `briques/son/`. Cristal coupé d'origine.
- **Téléphone** : languette de retour qui mord une carte dans Résonance ; note de la boutique trop haute pour les microscopes (chantier des interfaces).
- **Beauté** : tube du Kaléidoscope, dessins très fins du Graveur, arbres du Mycélium, passage orange plat d'« Un hiver », pyrite trop lisse, romanesco sombre, plongée de l'Herbier trop rapide au début.
- **Rouages** : stries adoucies et petits éclats au bord des dents sur ce qui tourne vite. **Phare** : si l'eau montre bandes ou points noirs sur sa tablette, retirer les `mediump` de `ph-mer.js`.
- Le reste : `RESERVES.md`.

## 2. Ne plus y toucher, et particularités
- **Blob** : consistance de la gélatine VALIDÉE ; aucune forme en colonne nulle part. **Grenier** : relancer `essais-moteur`, `-cartes`, `-vie`, `-defis.mjs` après toute retouche du moteur ; l'indicatif de gare est original, « on garde ». **Astéria** : `CHANTIER-SYSTEME.md`. **Fracas** : `CHANTIER-CHAPITRES.md`.
- **Paillasse & Compagnie** remplace Microcosmes, Laboratoire et Cultures dans la boutique, mais lit leurs fichiers à la construction : ne pas supprimer ces dossiers.
- **Bibliothèque d'images** : 2 815 images étiquetées, en trois artefacts privés (limite de taille) ; la recherche porte sur tout dans chacun : volume 1 https://claude.ai/artifact/54DRjybRnTQyDPq8mNfaVU , 2 https://claude.ai/artifact/YFLsvvFFvQyP9hK6UjEA83 , 3 https://claude.ai/artifact/4oQ4zVBUVNp99nA3Q2SVwg . Agents : lire `LISEZ-MOI.md` puis `index.tsv` de l'artefact (`read_file`). Webp qualité 90 ; six images du Phare tenues à part. Remplace `BANQUE-IMAGES.md`.

## 3. Modules
Liste et accroches : `boutique/scenes/notes.json` et `modules.json` ; décor gelé. Chaque module a son `NOTES.md`. 43 pages dans la v13, dont Le Temps des rouages (grande salle, horloge lunaire).

## 4. Construire et contrôler
- **APK** (journal et robot compris), depuis le dernier COMMIT : scratchpad `apk13/faire.sh <versionCode> <sortie.apk>` (remplacer `apk13` pour la suivante ; ouverture des pages : `apk13/tout.sh`, robot à blanc : `apk13/blanc.sh 1 2 …`), versionCode = `git rev-list --count HEAD`. Il emploie l'arbre de travail `apk7/wt` et copie les fichiers d'images fabriqués et non suivis.
- Contrôles (`outils/commun/`) : `verif-son.cjs <www> <modules>`, `verif-app.cjs`, `verif-doigt.cjs <page autonome>`, `verif-cadence.cjs 33.4 <module>`, `verif-eclair.cjs <module>`, `verif-limites.cjs`.
- Robot : `VOYAGES_WWW=<www> SORTIE=<dossier> node briques/journal/verif-essais.mjs blanc 2 3` ou `jouer 6 0.5` (avec `QUESTIONS=1`). Parcours : `briques/journal/essais-parcours.js`. Outils de lecture : scratchpad `livrees/texte.py`, `table.py` ; textes de la v11 : `rapports/v11/`.
- Navigateurs : agents par scratchpad `decembre/pw.sh` (3 places), mes contrôles par `decembre/pwk.sh` (1 place).

## 5. Attendu du commanditaire
- Exports de la v13 (vingt parcours), avis sur les sons, la manette virtuelle, le phare, le feu, les maladroits, le refuge ; consignes du néon.
- Choix sur `prefers-reduced-motion` (Astéria et Nimbus le suivent déjà).
- Ancienne clé de signature de l'APK présente sur la vieille branche publique `ccr-ba505dc0-e427km` (déclarée compromise et remplacée) : à traiter par lui ou Kurt, pas par l'atelier.

## 6. Fichiers de référence
`MANIERE-DE-TRAVAILLER.md` (à relire). Par recherche, jamais en entier : `BRIQUES.md` (détail dans `archives/`), `decisions.md`, `CREDITS.md`, `SOURCES-OUVERTES.md`, `IMAGES-GENEREES.md`, `RESERVES.md`, `IDEES.md`. Documents d'avant le ménage : `git show 805586b:voyages/<chemin>`.
