# En cours — atelier des briques de Voyages

À relire à chaque reprise ; tenir sous 12 Ko : ce qui est fini se retire (git le garde), les décisions vont dans `decisions.md`.

maj : 28/12/2026 20:01 (Paris)

## 0 bis. CHANTIERS TRANSVERSAUX 2 ET 3 (29/12/2026 15:20) : MENUS COMMUNS + MANETTES, groupés
Contrats : `briques/menu/CONTRAT.md`, `briques/manette/CONTRAT.md`. Cinq pilotes des menus VALIDÉS par le commanditaire. Consignes d'une vague : scratchpad `menus/VAGUE.md` (budget par module), pièges `menus/VAGUES.md`, essai commun `menus/outil/essai.cjs`. **Ressources à ménager** : demander le pourcentage de quota après chaque vague.
ÉTAT (29/12/2026 16:00) : 26 modules sur 43 faits et commités (abysses arachnofolies blob bulles chaos cherche cymatique egide ferrofluide feu fourmiliere fracas grenier herbier kaleidoscope lave lois lucioles murmuration mycelium nimbus phare refuge ruche sable sirop). Manettes faites et commitées (Le Grenier, Fracas, boutique, pont Android) ; pages d'essai envoyées (`livrees/*-manette.html`).
EN COURS : V2b auberge cristal eau ; V3a patatras badaboum ; V3b maladroits rouages ; V3c paillasse lutherie ; V3d graveur iles artifice ; V4a resonance sillage lumiere. RESTE : asteria, aquareve, puis la boutique (deux ronds, manette), le robot (`journal/essais-parcours.js`, sélecteurs dans les rapports et NOTES), la reconstruction de TOUTES les pages autonomes (le noyau a changé depuis), un essai de l'application assemblée, une passe courte des listes de profils, les découvertes « micro ».
APRÈS : rendu néon dans tous les modules ; retour en arrière module par module.
Essais des profils : V2 fini et commité ; V1 (jeux) et V3 (matières, ciel, interface) finissent, leurs fichiers `briques/profils/` ne sont pas encore commités.

## 0. EN CE MOMENT (29/12/2026 10:37) — chantier transversal 1 : PROFILS (plusieurs utilisateurs)
**À LIRE EN PREMIER à la reprise** : scratchpad `profils/REPRISE.md` ; puis `briques/profils/CONTRAT.md` et `NOTES.md`, scratchpad `profils/V.md`. FAIT et commité (29/12/2026 11:54) : noyau, interface, 43 listes (820 découvertes, 145 médailles), images. EN COURS : passe d'essais aux vrais gestes, trois agents V1 à V3 (`profils/V1…V3/ETAT.md`). Ensuite : page d'essai pour le commanditaire, puis chantier transversal suivant. **Pas d'APK v13 tant qu'il ne la demande pas.** À trancher avec l'architecture de la boutique : le carnet (`bt-carnet.js`) fait en partie double emploi.
**Codex rouvert le 29/12 pour une semaine** (jusqu'au 05/01, à la demande du commanditaire) : ne pas le déconnecter d'ici là ; à refermer ensuite (`codex logout`). Lanceur : scratchpad `codex/lancer.py <file.md>`.
**Avant cela : retouches après la v12, faites et commitées** (scratchpad `v13/`).
**À LIRE EN PREMIER à la reprise** : scratchpad `v13/COMMUN.md`, puis `v13/<A à E>/ETAT.md`. Rien n'est mesuré sur la tablette. Fracas et Badaboum envoyés au commanditaire en pages seules (`livrees/Fracas-net.html`, `livrees/Badaboum-net.html`) : son avis décide. Dernier point ouvert : petites taches pointillées de lumière dans les appartements de Badaboum. Ensuite : APK v13, seulement à sa demande.
**À vérifier sur la tablette** : Astéria (plancher 1100 points), L'île, la fratrie des maladroits, chute de Badaboum (part à 0,60), casse-tête de Fracas, Auberge et flammes de La Note (24 non garantis), Nef du Kaléidoscope, Fourmilière en glissé, arrêt de 1,5 s à l'horloge de l'étuve (non reproduit).
**1. Bibliothèque d'images : FAITE et contrôlée** (28/12) : adresses et mode d'emploi au § 2. TOUTES les images sont gardées (sa demande du 28/12) ; originaux dans le scratchpad `bibliotheque/`. Les fichiers reçus (323 Mo) sont verrouillés par l'environnement : les laisser.
**2. v12 LIVRÉE** (28/12/2026 18:07) : code 700, commit c6ef38c, 43 modules ; scratchpad `apk12/Voyages-v12.apk`. Série à blanc : 18 parcours sur 18, zéro « introuvable » ; 43 pages ouvertes sans erreur. Détail des retouches : scratchpad `v12/REPRISE.md`. Aucun agent en marche.
**Mesures du 28/12** : scratchpad `livrees/mesures-28-12/MESURES.md`. Fracas 32 images/s (atteint, était 15 à 20) ; rouages 24 à 43 (tourbillon 24, effeuilleuse 26) ; phare 27 à 0,7, 32 à 0,6 ; jetée « splendide », ne pas la toucher.
**3. Ensuite** : lire ses exports de la v12 ; à surveiller : rouages (tourbillon, effeuilleuse), phare (film, arrêt de 2 s), L'île, plombs du Kaléidoscope, bords de Patatras, dix niveaux de Fracas à la suite. Lissage lourd restant : La Note et l'Auberge (passe à ajouter dans la brique commune).
**Dépouillement de la v11** : scratchpad `rapports/v11/PLAN.md` ; traité, sauf les arrêts d'ouverture à remesurer (Astéria, Paillasse) et ce qui est reporté (menus, textes).
**À remesurer par le robot de la v12** : Mycélium (délai de 30 s : défaut du journal, corrigé), Astéria et Paillasse (arrêts), sons de murmuration, lucioles, phare et rouages (jamais jugés).
**Surprise du phare** : écrite seulement dans le scratchpad `phare/CHOIX.md` ; ne pas la dire ni l'écrire dans le dépôt avant qu'il l'ait vue.
**Terminés, essais ou avis attendus** : bulles (`BU`), Astéria et Fabrique (`CHANTIER-SYSTEME.md` ; ne pas réduire les textures, ne pas toucher au grand Voyage, à reconstruire avec lui), Fracas en chapitres (`CHANTIER-CHAPITRES.md`), Paillasse & Compagnie. La Terre sous cloche (`briques/terre/`) : page seule pour une autre application à lui, licences à contrôler avant diffusion (Köppen-Geiger, Mapzen).
**REPORTÉ, NE RIEN TRAITER : menus, interfaces, textes, pédagogie, tutoriels** : travail collectif à venir, à son signal (`REMARQUES-MENUS.md`). Public : tous les âges, application gratuite ; relecture scientifique avant diffusion.
**Pas d'APK, de mise en ligne ni de branche sans sa demande.** Livrée : v12 (28/12). En ligne : v10, https://fascinations.legeekdesbois.fr et `/telecharger/`, servis par Ruth (session_01MS9d5LYojDE5EKb9LL25hk). Geste laissé au commanditaire : supprimer la branche `apk-temporaire`. Codex fermé : une connexion demande un code au commanditaire.
**Idées gardées** : `IDEES.md`.

## 1. À corriger (connu)
- **Fluidité à juger sur la v12** : La Terre et L'île (Îles), Cuves du Sirop, Graveur, Abysses, Lave, Mycélium, L'Eau (le 28/12 : flou des menus retiré partout, juges de qualité réparés, méduses des Abysses quatre fois moins chères). Méthode : `MANIERE` § 5.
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
Liste et accroches : `boutique/scenes/notes.json` et `modules.json` ; décor gelé. Chaque module a son `NOTES.md`. 43 pages dans la v12, dont Le Temps des rouages (grande salle, horloge lunaire).

## 4. Construire et contrôler
- **APK** (journal et robot compris), depuis le dernier COMMIT : scratchpad `apk11/faire.sh <versionCode> <sortie.apk>`, versionCode = `git rev-list --count HEAD`. Il emploie l'arbre de travail `apk7/wt` et copie les fichiers d'images fabriqués et non suivis.
- Contrôles (`outils/commun/`) : `verif-son.cjs <www> <modules>`, `verif-app.cjs`, `verif-doigt.cjs <page autonome>`, `verif-cadence.cjs 33.4 <module>`, `verif-eclair.cjs <module>`, `verif-limites.cjs`.
- Robot : `VOYAGES_WWW=<www> SORTIE=<dossier> node briques/journal/verif-essais.mjs blanc 2 3` ou `jouer 6 0.5` (avec `QUESTIONS=1`). Parcours : `briques/journal/essais-parcours.js`. Outils de lecture : scratchpad `livrees/texte.py`, `table.py` ; textes de la v11 : `rapports/v11/`.
- Navigateurs : agents par scratchpad `decembre/pw.sh` (3 places), mes contrôles par `decembre/pwk.sh` (1 place).

## 5. Attendu du commanditaire
- Exports de la v12 (dix-huit parcours), avis sur les sons (rouages, murmuration, lucioles, phare).
- Choix sur `prefers-reduced-motion` (Astéria et Nimbus le suivent déjà).
- Ancienne clé de signature de l'APK présente sur la vieille branche publique `ccr-ba505dc0-e427km` (déclarée compromise et remplacée) : à traiter par lui ou Kurt, pas par l'atelier.

## 6. Fichiers de référence
`MANIERE-DE-TRAVAILLER.md` (à relire). Par recherche, jamais en entier : `BRIQUES.md` (détail dans `archives/`), `decisions.md`, `CREDITS.md`, `SOURCES-OUVERTES.md`, `IMAGES-GENEREES.md`, `RESERVES.md`, `IDEES.md`. Documents d'avant le ménage : `git show 805586b:voyages/<chemin>`.
