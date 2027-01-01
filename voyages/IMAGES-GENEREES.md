# Images générées : mode d'emploi de l'atelier

**Avant de générer, chercher dans la bibliothèque** (2 815 images étiquetées ; adresses : `EN-COURS.md` § 2).

Accès propre à l'atelier des briques (décision du commanditaire, 17/12/2026), par l'outil en ligne de commande d'OpenAI (`@openai/codex` 0.167.1), connexion par compte ChatGPT avec code d'appareil.

## Connexion
1. `codex login --device-auth` (en tâche de fond) : affiche un lien et un code à usage unique valable 15 minutes.
2. Le commanditaire ouvre le lien, se connecte et saisit le code, seulement s'il vient d'être demandé par l'atelier.
3. `codex login status` doit répondre « Logged in using ChatGPT ».
4. Fin de série : `codex logout`, sauf période ouverte par le commanditaire (voir EN-COURS.md). À refaire à chaque nouveau conteneur.

## Génération
Dans un dossier isolé du scratchpad (jamais dans le dépôt ni dans le siège), un dossier par série :
```
codex exec --skip-git-repo-check --sandbox workspace-write -C <dossier> "<consigne> Enregistre-la dans le dossier courant sous le nom <fichier>. Ne lis aucun autre fichier."
```
L'original arrive dans `~/.codex/generated_images/<id>/`, la copie demandée dans le dossier courant. Vérifié le 17/12/2026 (image de test 512×512).

## Règles
- Le jeton (`~/.codex/auth.json`) ne quitte jamais le conteneur : jamais commité, affiché ni transmis.
- Consignes courtes, sans donnée personnelle, sans marque, œuvre, artiste ou personnage protégé ; aucun fichier du projet envoyé.
- Les données d'un compte ChatGPT peuvent servir à l'entraînement si l'option correspondante n'est pas désactivée dans ses paramètres.
- Chaque image intégrée est inscrite dans `CREDITS.md` (outil, date, consigne résumée).

## Constat du 17/12/2026
Avec `--sandbox workspace-write`, l'outil peut lancer des commandes dans le dossier de la série et retouche parfois lui-même l'image déposée (étirement, raccord en miroir), malgré la consigne. Toujours garder l'original (`~/.codex/generated_images/…` ou copie `source-originale.png`) et faire le post-traitement chez nous. Consommation de la série Astéria : 10 générations.

## La Murmuration (26/12/2026)
Outil en ligne de commande d’OpenAI (compte du commanditaire), consignes résumées : `briques/murmuration/images/` — `marais` (marais au couchant), `plage` (estran au couchant), `pre` et `touffes` (pré d’automne, herbes détourables), `verger`, `cerisier`, `branche`, `feuillage`, `flou` (verger de juin), `objets` (cerises, fleurs, panier), `epouvantail`, `chapeau`, `etourneau` (planche des plumages) ; écran d’attente `briques/attente/images/at-murmuration.webp` (auberge des étourneaux dans un grand arbre, au bord de l’eau).

## Les lucioles (27/12/2026)
Outil en ligne de commande d’OpenAI (compte du commanditaire), consignes résumées : `briques/lucioles/images/` — `vallee`, `haie`, `herbes`, `feuille`, `proche`, `ciel`, `luciole` (vallée au crépuscule, haie et herbes détourables, feuille de noisetier, ciel étoilé) ; `arbre` (palétuvier à la lumière neutre, sur fond bleu), `arbre-fond` (rive de mangrove), `chemin` (sentier creux, muret, lanterne), `betes` (lampyres, planche sur fond bleu) ; `briques/attente/images/at-lucioles.webp` (le bal des lucioles). Retouches par le code seulement : détourage, recadrage, mise à l’échelle, calques composés.

## Le phare aux trois ombres (27/12/2026)
Outil en ligne de commande d’OpenAI (compte du commanditaire), consignes résumées : `briques/phare/images/` — `matieres` (douze matières : roche, lichen, herbe, galets, bois, chaux, métaux, toile, algues), `sol` (île vue de haut, raccordée), `mer` (écume, calculée par le code), `ciel` (ciel de nuit), `sprites` (chats en plusieurs poses, objets de port, mouettes, herbes), `f1-chambre` et `table` (chambre de la lanterne) ; écran d’attente `briques/attente/images/at-phare.webp` (phare en coupe habité de chats marins).

## Le Temps des rouages (27/12/2026)
Outil en ligne de commande d’OpenAI (compte du commanditaire), consignes résumées : `briques/rouages/images/` — `matieres` (douze matières : laitons, bronze vert, aciers, perlage, côtes de Genève, or, émaux, noyer, velours), `cadran` (émail ivoire, étoiles et poissons dorés), `lune` (disque à deux lunes), `zodiaque` (anneau de douze figures), `mois` (douze médaillons peints), `marguerite-bleu` (fleur, cœur, pétales et vase sur fond bleu) ; `briques/attente/images/at-rouages` (cherche-et-trouve des animaux horlogers). Sept images de conception restent hors du dépôt.

## Le phare, vingt sculptures (29/12/2026)
Outil en ligne de commande d’OpenAI (compte du commanditaire) : huit planches de six silhouettes noires (renard, corbeau, théière, lapin, dragon, vélo…), découpées et serrées dans `briques/phare/ph-silhouettes.js`. Aucune image livrée telle quelle.

## Le feu et les maladroits (29/12/2026)
Outil en ligne de commande d’OpenAI (compte du commanditaire), planches sur fond uni détourées par l'atelier. `briques/feu/images/` : `objets` (48 objets à lancer), `arbres` (8), `foule`, `matieres` (12 textures), `desert`, `clairiere`, `hangar`. `briques/maladroits/images/` : 48 objets et morceaux d'objets (canard, tasse, ciseaux, poupée russe, voiture, soufflet d'accordéon…).

## Le manoir (01/01/2027)
28 planches concepts et une carte de l'île, images d'intention générées, non employées dans l'application. Consignes et originaux hors dépôt ; versions webp dans l'artefact « Le manoir ».
