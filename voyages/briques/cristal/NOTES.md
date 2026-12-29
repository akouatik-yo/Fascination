# Le Cristal : notes

Voir `CONTRAT.md`. Assemblage : `node construire.mjs` (écrit `cr-images.js`, `index.html`, `cristal-autonome.html`) ;
`node construire.mjs --images` ne refait que les images. Contrôle de la coquille et du rebord, au doigt :
`node banc.mjs [390x844] [dossier]` (par `pw.sh`).

## Coquille (`cr-interface.js`)
Sept lieux en bas, ouverture sur le flocon, `index.html#rebord` ouvre un lieu donné. Au-dessus des onglets : actions du
banc, outil, « En plaque », réglages (tiroir : photo, départs, réglages), pause. Au repos, l'image seule.
Passage d'un lieu à l'autre : l'image quittée est copiée puis s'efface par-dessus la suivante. Retour d'Android : d'un
objet, on revient à la cabane (zoom arrière sur cet objet). Son coupé au départ (`cr-son.js`, synthèse).
Juge de qualité maison : temps de calcul chronométré ; la durée d'image ne compte que sous 22 images par seconde.

## Rebord (`cr-rebord.js`)
Repère de la photo 2048 × 1152 ; une toile WebGL 2 : vue de la vitre (`CR.vitreVignette`, sinon vitre de secours),
neige, boiserie à carreaux détourés, ombres au contact et portées, objets éclairés (froid de la fenêtre, chaud à droite),
flamme, vapeurs, éclats, poussières. Portrait : on fait glisser ; après 14 s, lent va-et-vient (pas en mouvement doux).
Les noms des objets s'effacent au repos. Photos détourées hors du dépôt (planche sur fond gris, alpha des verres tiré de
leur écart au gris ; coffret reteint en velours bleu nuit).

## Cabinet (`cr-plaques.js`)
`CR.plaques`, gardé par la brique `coffre`. Silhouette tirée de la carte (R). Trois pièces d'exemple tant qu'il est vide.

## Reste à faire
Spectacle « Un hiver » (`cr-spectacle.js`, P1). Essais sur appareil réel.

## Le spectacle « Un hiver » (`cr-spectacle.js`)
Treize tableaux, 11 min 16, horloge de la brique `voyage`. La coquille lui prête `aller` et `preparer` (lieu suivant monté
caché 18 s avant la fin du courant). Passages : givre, lumière, buée, peints sur une toile 2D. Toucher : pause et reprise.
Ajouté pour lui : `declencher()` (cuve et chaufferette). Essais : `CR.spectacle.vitesse`, `CR.spectacle.voyage.aller(i)`.
- Pierre, vue « Entrer » (la nef) : réglages dans `NEF` (cr-pierre.js). La pierre est coupée loin devant l'œil et tournée vers la fenêtre ; un cristal est gardé entier ou retiré entier selon sa racine (VS_CRI), la tranche n'est pas dessinée. Lumière propre à cette vue sous `uDedans` (contre-jour suivi dans le cristal, `brume`, `grain` = la lampe) : les autres vues sont identiques au pixel près.

Spectacle en pause : le voile se lève en 0,6 s (il figeait un fondu, écran bleu pâle uni) et revient à la reprise.

Changement de lieu sans gel (23/12) : `apprete(id)` (cr-interface.js) monte le lieu caché, attend `instance.pretes()` et les programmes (`N.differer`, `N.compiles`), joue cinq images à blanc, puis l'ancien lieu s'efface par-dessus.
Un lieu neuf doit donc fournir `pretes()` ; ses longs calculs vont dans `N.travail` (travailleur) ou `N.parTranches` (générateur). `appliquer('chaufferette')` et le premier départ du jardin sont asynchrones.
La part de glace se lit sans attendre la carte (`mesurerBientot`) ; `mesurer()` reste pour les essais.

Attente d'un lieu (23/12, suite) : au repos, les deux onglets voisins puis la cabane se préparent (`voisins`, au calme seulement) ; un lieu demandé passe devant (`sonTour`, `N.presse`), une autre demande le remplace, ce qui est commencé reste acquis.
L'onglet s'allume au toucher ; après 0,4 s une étoile de givre pousse au-dessus (`.cr-givre`). Avancement vrai : `window.VOYAGES_PREPARE = { scene, fait, total }` (aussi dans Îles et Refuge).

## 28/12 : fluidité
- 28/12 : flou d'arrière-plan des commandes retiré (fond un peu plus opaque) : il coûtait jusqu'à 10 images par seconde au-dessus d'une image animée.
- 28/12 : le juge du Cristal descend sous 26 images/s (au lieu de 22).

## Menus communs (cr-menu.js) : ancien → nouveau
| Ancien | Nouveau |
|---|---|
| Onglets des lieux | Plan (« Cabane » reste à gauche) |
| Boutons ronds Atlas et Cabinet des plaques | Colonne de gauche |
| Bouton « Un hiver » | Colonne de gauche |
| Gestes, outil, « En plaque » | Rangée du bas (outils en bulle si la place manque) |
| Tiroir à curseurs : Départs, Réglages, Recommencer | « Départs », « Régler », « Recommencer » en bas |
| Tiroir : Photo ; rond Pause | Photo et pause, en haut |
| Plaques gardées | Aussi dans « Garder » (voir, ouvrir à la lanterne, jeter) |
| Qualité, mouvement doux, taille du texte | Réglages généraux |
| Aide, crédits | Réglages |
