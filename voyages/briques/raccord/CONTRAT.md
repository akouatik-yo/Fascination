# Brique `raccord` — une expérience DANS une pièce du manoir (contrat)

Demande : `../../manoir/SANS-COUTURE.md`. Première preuve : le feu du module dans l'âtre du salon (`salon-feu.js`).
Page autonome : `node construire.mjs <sortie.html> [--remarques]` (`--remarques` : le bouton orange).

## (a) Une expérience dessinée dans une vue (`rc-vue.js`)
`RACCORD.plan({ camera: { pos, az, demi, aspect }, profondeur, cadre, arche, suie })`
- **Même caméra** : la caméra de référence est celle d'une vue du manoir (position, azimut, demi-champ horizontal, forme de l'image des calques). `cadre` = le rectangle de l'image que l'expérience calcule, en fractions ; `profondeur` = la distance du plan où elle vit.
- `.dessiner(C, v, texture, { masque, force })` : dans `o.dessiner(C, v)` de `MANOIR.ouvrir` (mélange `ONE, ONE_MINUS_SRC_ALPHA` déjà posé). Toutes les vues voient le même plan, au même endroit.
- La texture : couleur prémultipliée, valeurs linéaires d'affichage, alpha = part du décor cachée.
- Devant elle : dans la vue de référence le `masque` calculé (image entière recadrée sur `cadre`) ; ailleurs la carte des distances de la vue (`-loin`). Rien ne sort de `arche` (jambages puis demi-ellipse).
- `suie` : assombrit le décor peint derrière l'expérience (une flamme devant une pierre claire ne se voit pas).
- `.image(C, x, y, l, h)` (doigt → plan), `.ecran(C, x, y, l, h)`, `.dans(x, y)`, `.voit(C, l, h)` (largeur à l'écran, 0 = invisible), `RACCORD.matrice(l, h, coins)` (une toile 2D posée sur le plan).

## (b) Préparer, réveiller, endormir (`rc-vie.js`)
`RACCORD.vie({ preparer, reveiller(dormi), endormir, delai })` puis `.preparer()` (la pièce est affichée : on attend un creux) et `.suivre(visible)` à chaque image. Rien n'est calculé endormie ; `dormi` (secondes) sert à faire passer le temps.

## Ce que le manoir offre (options de `MANOIR.ouvrir`, sans effet si absentes)
| option | rôle |
|---|---|
| `avant(dt)` | faire avancer l'expérience avant l'image |
| `lumiere()` → `{ force, teinte: [r, v, b] }` | module la part V des `-parts` (le feu d'un âtre) |
| `dessiner(C, v)` | peindre dans la vue, après le décor éclairé |
| `champs: { vue: demi-champ }` | cadrer une vue de plus près |
| `espaceCercles` | étage les noms des cercles trop proches |

## Attendre sans vide
`.dessiner(C, v, null, { braise, t })` : une braise qui respire, sans le moteur. Les nuanceurs du moteur se compilent un par un (`FEU.preparer(toile)`) avant sa création.

## Ce qu'une expérience doit offrir
Le même contexte WebGL 2 que la pièce (un seul contexte), une sortie en texture, pas de boucle à elle. Modèle : l'option `calque` de `../feu/feu-moteur.js` (`tracer(dt)`, `sortie`, `lueur`, `vieillir(s)`, `leger(oui)`).
