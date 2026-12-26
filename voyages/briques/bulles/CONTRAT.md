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

## 4. Vague 2 (26/12 au soir) : le module entier
**Images** : une seule lumière partout, celle de `images/fenetre.webp` (jardin dans l'ombre bleue, premier rayon d'or). Un fond clair efface les couleurs du film. Fonds sources dans `S/bulles/images/` : `h1-etabli` (accueil des objets), `f3-sculptures`, `f4-givre-ombre`, `f7-bain`. Réduire en webp, 1600 px au plus.

**Les lieux.** Chaque lieu est un fichier `bu-lieu-<id>.js` qui pose `BU.lieux.<id>` :
```js
{ images: { nom: 'images/x.webp' }, programmes(), async preparer(), entrer(), sortir(),
  simuler(dt), dessiner(dt, tVrai),                       // dt fixe ; dessiner pose la dernière image sur le canevas
  doigt(phase, d),                                        // phase 'pose' | 'bouge' | 'leve' | 'annule' ; d = { id, x, y, x0, y0, dx, dy, t, duree, vx, vy } en px CSS, vitesses en px/ms
  pince(k, x, y, dx, dy), outils: [{ id, icone, action, actif() }], mesures: [{ nom, faire() }] }
```
`id` : `bulle`, `ville`, `sculptures`, `gel`, `defouloir`, `geantes`. La coquille possède canevas, taille (`BU.ecran = { l, h, k }`), boucle, évènements, fondu, qualité (`BU.qualite.niveau` 0 bas, 1, 2 beau ; `BU.qualite.echelle`) et préparation. `programmes()` d'un lieu ne compile qu'à la première visite, ancienne image à l'écran.
**Passage** : ouverture sur la bulle (aucun menu avant). Reculer (pincer jusqu'au bout, ou le petit bouton de laiton en bas à gauche) montre l'établi peint `h1-etabli` et ses objets ; toucher un objet s'en approche. Dans l'accueil, la vraie bulle flotte sur l'anneau peint. Aucun onglet, aucun panneau, aucun texte d'explication ; au plus cinq petits boutons ronds de laiton à droite, comme dans la ville.
**Évènements communs** : `BU.dire(nom, donnees)` / `BU.ecouter(nom, f)` (dans `bu-base.js`, posés par A en premier). Sons attendus : `souffle {force}`, `detache {r}`, `eclat {r, x, grande}`, `rebond {r, v}`, `accole`, `trempe`, `percer {aire}`, `cloison`, `papier {quoi}`, `verre`, `givre {avance}`, `brise {r}`, `ficelle {tension}`, `anneaux {tension}`, `goutte`. x de -1 à 1.

| Fichiers | Qui |
|---|---|
| `bu-coquille.js`, `bu-etabli.js`, `bu-lieu-bulle.js`, `bu-lieu-ville.js`, `bu-lumiere-vitrail.js`, `index.html`, `bulles.css`, `construire.mjs`, ajouts à `bu-base.js` ; et `bu-mousse*`, `bu-estampe`, `bu-vitrail`, `bu-film` | A |
| `bu-lieu-sculptures.js`, `bu-sculpt-*.js` | B |
| `bu-bulles.js`, `bu-bulles-rendu.js`, `bu-peau.js`, `bu-eclat.js`, `bu-lieu-gel.js`, `bu-gel.js`, `bu-lieu-geantes.js`, `bu-habitees.js` | C |
| `bu-sons.js`, `bu-souffle.js`, `bu-lieu-defouloir.js` | D |

## 5. La coquille (précisions posées par A)
- L'interface d'un lieu et ses options (`kMax`, `lMax`, `tailler`, `bouton`, pince → `'etabli'`, `mesures[].faire`) : en tête de `bu-coquille.js`.
- `BU.ciel()` : panorama et cubes préparés une fois pour tous. `BU.src(chemin)` : source d'une image (page construite). `BU.ecran` : l, h en px CSS, k = px du canevas par px CSS.
- Essayer : `node construire.mjs <sortie.html>` puis `…html?lieu=<id>` (les `bu-*.js` du dossier sont pris d'office ; un script à la syntaxe fautive est écarté et signalé).
- Lieu bulle : `BU.lieux.bulle.extensions` et `.contexte` (en tête de `bu-lieu-bulle.js`).
