# Cherche et trouve : « Le grand livre des trouvailles »

Module de la salle de jeux. Un livre qu'on feuillette (un tableau par page, un sommaire, les six grands), puis le tableau sous le doigt :
une devinette sur une bande de papier, on touche le coupable, il se découpe, danse et va se ranger dans le bandeau.

## Fichiers
| Fichier | Rôle |
|---|---|
| `ct-noyau.js` | données, géométrie des formes (tolérance du doigt), mémoire (`cherche.v1`) |
| `ct-camera.js` | glisser, pincer, inertie, bords élastiques, vols ; pas fixe 1/120 s |
| `ct-tableau.js` | l'écran d'un tableau : deux toiles (image, calque), bande, bandeau, indice, loupe, trouvailles |
| `ct-livre.js` | le grand livre (pages en éléments ordinaires, une feuille qui tourne) |
| `ct-son.js` | bruits fabriqués d'avance (moteur commun `../son/moteur-son.js`) |
| `ct-demarrage.js` | mise en route, `voyagesBack`, `VOYAGES_PREPARE`, adresses `#t=<id>` et `#reprise` |
| `ct-donnees.js` | **fabriqué** par `construire.mjs` |
| `tableaux/<id>.json` | `{ id, nom, image, devinettes:[{ texte, indice, forme:[[x,y]…] 0..1, geste }] }` ; `gt-…` ou `grand:true` = grand tableau |

## Construire et contrôler
    node construire.mjs        # après tout changement dans tableaux/ ou dans les images
    node essais.mjs            # géométrie, vue à 16/33/120/300 ms, mémoire, sons, données
`--essais` ajoute `essais/*.json` (un faux grand tableau de 15 devinettes) : banc seulement, refaire sans avant de livrer.

## Images
Décors : `../attente/images/at-*.webp` (3344×1882) et `../attente/images/petit/` pour les vignettes, jamais copiés.
Grands : `images/gt-*.webp` (agrandis ×2) et leurs vignettes `images/vig-gt-*.webp`. Timbres du sommaire : `images/mini-*.webp`.
Le fichier unique ramène les images à 1672 px.

## À savoir
- La mémoire désigne une devinette par une clé tirée de son texte : reclasser est sans effet, réécrire un texte la remet à chercher.
- Toucher : dedans, ou à 22 px du contour en vue entière (10 px au plus près), jamais contre une saynète voisine plus proche du doigt.
- Doigt maintenu 0,45 s : une loupe monte au-dessus, on glisse pour viser, on lève pour désigner.
- Zoom borné à 2 points d'écran par point de l'image d'origine (`o`), et au moins 3 fois la vue entière.
- Indice en quatre temps : la phrase d'aide, une large zone tiède, une zone serrée, un cercle sur l'objet. Dès le premier, un toucher à côté dit « froid, tiède, chaud, brûlant ».
- Derrière l'écran d'attente, le livre reste fermé ; il s'ouvre à l'entrée.
- Dans la boutique, la languette de retour doit être au **haut-centre** (les côtés portent les boutons et les flèches du livre).
- Le son n'a pas été écouté. Rien n'a été essayé sur tablette.

## À venir
`a-venir/patatras.json` et `badaboum.json` : image ×2 prête (`../attente/images/at-*.webp`), sans devinettes, pas lus par `construire.mjs`. Une fois les devinettes écrites, les déplacer dans `tableaux/` (vignette et timbre se font tout seuls).

## Menus communs (ct-menu.js) : ancien → nouveau
| Ancien | Nouveau |
|---|---|
| rond « retour au livre » (tableau) | bas : « Le livre » |
| rond « loupe » | bas : « La loupe » |
| rond « son » | son, rangée du haut |
| zoom aux doigts, double toucher | inchangés, plus zoom et recentrage en haut |
| onglets et flèches du livre | inchangés (partie du livre), plus « Sommaire », « Six grands », « Reprendre » en bas |
| devinettes, indice, bandeau des trouvailles | inchangés, à l'écran |
| liste des tableaux | aussi au plan |
