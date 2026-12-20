# Goutte — notes (brique `goutte`, vague 1 du plan croisé)

Des gouttes d'eau qui réfractent la scène : la rosée d'Arachnofolies (`ar-rosee.js`), sortie de la toile et généralisée. Global `GOUTTE`, dépend de `gl/gl.js`. Arachnofolies n'est pas modifiée (référence à ne pas toucher) ; pour une goutte sphérique, le nuanceur est le sien à l'identique.

| Fichier | Rôle |
|---|---|
| `goutte.js` | la brique : rendu des gouttes (instances) et vitre de pluie (≈ 15 Ko) |
| `goutte-demo.html` | démonstration : « Rosée » (fils de soie qui se balancent, colliers de perles, glisser pour déplacer le soleil), « Vitre de pluie » (gouttes qui grossissent, glissent, fusionnent ; toucher pour en ajouter, glisser pour essuyer), Nuit, Plus d'eau ; `window.__goutte` |

## Rendu (d'`ar-rosee.js`)
Trois régimes selon la taille à l'écran : goutte résolue (lentille boule qui renverse ≈ 100° de la scène, bas plus clair, tache du soleil renversée, bord de Fresnel sombre, reflet du ciel au bord, anneau en contre-jour, point spéculaire qui scintille quand la goutte se balance, caustique) ; perle sous le pixel (point de lumière de couverture ∝ surface, quelques-unes renvoient le soleil) ; hors du plan de netteté (bokeh légèrement hexagonal, énergie conservée).
Ajouts : positions et rayons en pixels (l'hôte projette), **aplatissement** (0 perle de rosée ; ~0,85 goutte posée sur une vitre : champ plus étroit, bord plus large), **teinte**, scène à réfracter donnée par l'hôte (canevas, image, ou texture VGL), **vitre de pluie** (naissance, croissance par la pluie, décrochage au-delà d'une masse qui dépend de l'accroche de chaque goutte, glissement sinueux, traînée de gouttelettes, fusion des volumes r³).

## API

```js
const G = GOUTTE.creer(C, { max: 30000 });
G.fond(canevasOuImage, { reduire: 256 })      // la scène derrière (relue en petite texture) ; ou G.fond(cibleVGL, { origineHaut: false })
G.vider(); G.ajouter(x, y, r, { eclat, graine, balancement, flou, aplati, teinte: [r, g, b], pendant });
G.dessiner(cible | null, { soleil: [u, v], nuit: 0..1, temps, dpr });   // mélange prémultiplié par-dessus la scène
const V = GOUTTE.vitre({ largeur, hauteur, densite: 1, rmin: 1.4, rmax: 15, plafond: 2600 });
V.pas(dt, [gx, gy]);  V.pour((g) => G.ajouter(g.x, g.y, g.r, { aplati: .85, graine: g.graine }));  V.toucher(x, y)  V.essuyer(x, y, rayon)  V.densite(d)
```

## Vérifié
- Démonstration : rosée de jour et de nuit, vitre (557 gouttes vivantes après 5 s) ; 0 erreur, 0 requête, lisible à 390, perte de contexte rattrapée.
- **Pas vérifié** : identité au pixel avec la rosée d'Arachnofolies dans sa scène (même nuanceur, mais la projection et la texture de fond sont fournies autrement) ; tablette.

## Qui l'adoptera
Bulles (lentilles et films minces à ajouter), kaléidoscope (éclat de verre), cristaux ; l'averse de la Fourmilière (gouttes à peine visibles), la pluie de Nimbus, le passage « goutte » de la boutique ; Arachnofolies elle-même seulement à rendu identique.
