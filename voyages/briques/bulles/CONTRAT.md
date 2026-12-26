# La peau du ciel (les bulles) — contrat entre les fichiers (26/12)
Globale unique `BU`, préfixe `bu-`, scripts classiques, hors ligne, WebGL 2 dans UN seul contexte. `construire.mjs` → `bulles-autonome.html`. Unités : centimètres, secondes, radians, nanomètres pour les films ; y vers le haut, z vers le spectateur. Choix du commanditaire : `S/bulles/CHOIX.md` (ils priment). Images de conception : `S/bulles/images/c*.png`, elles FONT FOI pour l'aspect.
**Petit module** (consigne du commanditaire, 26/12) : aucun effort de modélisation hors des bulles. Décor = images peintes plates, une par endroit (quatre au plus), et le panorama pour les reflets ; en volume, seulement ce que touche le savon (anneau, cadre, fil de laiton).
**Hors périmètre** : menus, textes, explications, tutoriels.

## 1. Ce qui doit se voir
- Un film de savon est PRESQUE INVISIBLE : on voit le décor net au travers, ce qui se voit c'est ce qui se REFLÈTE. Couleur = réflectance air-eau-air (déphasage compris) × ce que la carte d'environnement montre dans la direction réfléchie. Jamais de teinte peinte, de voile laiteux ni de contour fluo.
- Deux nappes par bulle : l'avant (convexe, fenêtre droite et petite) et l'arrière (concave, fenêtre renversée), chacune avec ses deux faces de film déjà comprises dans la réflectance. Fresnel : le bord réfléchit plus, il se densifie tout seul.
- Le soleil et la fenêtre de la carte sont en grande dynamique (coefficients relevés à la lecture) : des éclats francs et nets, le reste discret.
- L'épaisseur est une MATIÈRE attachée à la membrane : elle coule vers le bas, s'enroule, garde un sillage quelques secondes. Tourner autour fait glisser les reflets, pas la matière.

## 2. Fichiers et propriétaires
| Fichier | Global | Rôle | Qui |
|---|---|---|---|
| `bu-base.js` | `BU`, `BU.gl`, `BU.images`, `BU.hasard(graine)`, `BU.boucle` | contexte, temps à pas fixe, chargement, caméra douce | P1 |
| `bu-film.js` | `BU.film` | table spectrale (épaisseur 0–1200 nm × cos), `BU.film.GLSL` (fonctions `reflectance(e,c)`, `ciel(dir)`), `BU.film.lier(prog)`, `BU.film.couleur(nm,cos)` côté processeur | P1, **livré en premier, vers 25 min**, P2 s'en sert |
| `bu-peau.js` | `BU.peau` | champ d'épaisseur simulé sur la grande bulle, matière moins chère pour les autres | P1 |
| `bu-bulles.js` | `BU.bulles` | physique : souffle, vent, contacts, bulles accolées à paroi commune, vie | P1 |
| `bu-bulles-rendu.js`, `bu-eclat.js` | | rendu des bulles, rupture et gouttelettes | P1 |
| `bu-mousse.js` | `BU.mousse` | la ville : graphe de cellules, sans dessin, essayable dans Node | P2 |
| `bu-mousse-rendu.js` | `BU.mousseRendu` | dessin de la ville | P2 |
| `bu-estampe.js`, `bu-vitrail.js` | `BU.estampe`, `BU.vitrail` | papier, encre, comparaison ; verre, plombs, `BU.vitrail.texture` que la carte d'environnement relira | P2 |
Suite, après jugement des preuves : décors peints, sculptures, gel, bulles habitées, géantes, entrer dans la bulle, défouloir, sons, coquille.

## 3. Règles
`S/essai-duo/REGLES.md` en entier. Tablette : 30 images/s au pire, bouton « Mesurer » en bas de chaque page de preuve (essais courts, tableau à l'écran gardé dans localStorage). Le décor immobile ne se redessine pas. Dessin additif des bulles borné à leur carré.
