# Ondes — notes (brique `ondes`, vague 1 du plan croisé)

Le solveur d'ondes dans l'eau sur le GPU, à fonds modifiables au doigt, et son rendu d'eau éclairée. Préparé pour le futur module « Ondes dans l'eau, bassin à vagues, tsunamis ». Dépend de `gl/gl.js` ; la démonstration emploie aussi `tirage`, `qualite` et le socle.

| Fichier | Rôle |
|---|---|
| `ondes.js` | le solveur et les six scènes (global `ONDES`) |
| `ondes-rendu.js` | le rendu (`ONDES.rendu`) : bassin en perspective, eau, fond, au-delà jusqu'à l'horizon |
| `ondes-demo.html` | démonstration : scènes Bassin, Plage, Lagon, Port, Deux fentes, Baie ; outils Goutte, Pousser, Relever, Creuser, Lisser, Verser ; Lancer une vague, Batteur, Pluie, Lumière (soir, nuit, jour), Vue (oblique, dessus, rasante), Qualité ; pincer pour approcher ; `window.__ondes` |

## La physique
Équations de Saint-Venant (eau peu profonde), forme « inertielle » de **Bates, Horritt et Fewtrell (2010)** avec la diffusion de **de Almeida et al. (2012)** :
- grille décalée : hauteur d'eau `d` et fond `b` au centre des cases, débits `qx`, `qy` sur les faces ; deux passes par pas (débits, puis hauteurs) ;
- débit : `q ← [θ q + (1−θ)(q₋ + q₊)/2 − g h_f Δt ∂H/∂x] / [1 + g Δt n² |q| / h_f^(7/3)]`, frottement de Manning semi-implicite, profondeur d'écoulement `h_f = max(H) − max(b)` : la côte se mouille et s'assèche seule (le tsunami monte sur la plage, la vague se retire) ;
- débits bornés à ce que la case peut donner (aucune hauteur négative) ; pas de temps réglé sur la vitesse √(g h) (nombre de Courant 0,42), jusqu'à 12 sous-pas par image (au-delà, le phénomène ralentit au lieu d'exploser) ;
- batteur : bande au large où l'eau est ajoutée puis retirée au rythme de la houle (source de masse de moyenne nulle, **Wei et Kirby 1999**), large d'un quart de longueur d'onde ; bande absorbante d'au moins une demi-longueur d'onde sur les bords ouverts ;
- écume : produite par les vagues raides et les écoulements rapides en eau mince (nombre de Froude), transportée par le courant, oubliée en ~3 s ;
- gestes : goutte (creux entouré d'un bourrelet, volume nul), relever ou creuser le fond (l'eau posée dessus monte ou descend avec lui : soulever le fond lève un tsunami, comme dans la réalité), lisser, verser, pousser l'eau, vague sur toute la largeur (avec son débit √(g h) vers le rivage).
**Ce que le modèle ne fait pas** : la dispersion des vagues courtes (toutes vont à √(g h)) et le déferlement (l'écume le figure).

## Le rendu (lumière linéaire, puis brique `tirage`)
Fond : sable, sable mouillé (mémoire du mouillé), roche, herbe selon hauteur et pente, galets, dallage autour du bassin ; sous l'eau, soleil affaibli (Beer-Lambert) et concentré en **caustiques** (1 / aire du faisceau réfracté, calculées sur la grille). Eau : maillage qui suit la surface, réfraction du fond, absorption par l'épaisseur traversée, crête qui s'éclaircit, reflet du ciel (Fresnel de Schlick), éclats du soleil (deux lobes GGX, rides du vent en deux octaves), écume en dentelle (réseau de Voronoï déformé), bord de l'eau adouci. Le maillage déborde du bassin d'un anneau de sommets en progression géométrique : la mer ou la terre continue jusqu'à l'horizon, sans bord visible.

## API

```js
const O = ONDES.creer(C, { nx: 224, ny: 340, scene: 'plage' });
O.pas(dt)                             // sous-pas automatiques ; O.vitesse multiplie le temps
O.toucher({ outil: 'goutte' | 'pousser' | 'relever' | 'creuser' | 'lisser' | 'eau' | 'vague', u, v, rayon, force, du, dv, dt, amplitude })
                                      // u en travers (0..1), v du rivage vers le large (0..ny/nx), rayon en fraction de la largeur
O.scene(nom)  O.batteur({ amplitude, periode } | null)  O.pluie(intensite)  O.niveauMer(h)  O.amortir(k)  O.redimensionner(nx, ny)
O.S (d, b, écume, mouillé)  O.Q (débits)  O.N (pentes, caustique, écume)   O.mesure() → { volume, surfaceMin, surfaceMax, mouille, ecume, sousPas, dt }
const R = ONDES.rendu(C, O);
R.vue({ tangage: 52, zoom: 1, lumiere: 'soir' | 'jour' | 'nuit' });  R.dessiner(cibleHDR, t);  R.rayon(x, y, w, h) → { u, v, dedans }
R.exposition  R.nuit  O.restaurer()  R.restaurer()
ONDES.SCENES   // longueur, profondeur max, vitesse, exagération du relief, profondeur de référence de la couleur, Manning, θ, bords ouverts, batteur, vague
```

## Vérifié (Chromium sans tête, SwiftShader) — essai `ondes-justesse` (scratchpad)
- **Vitesse** : rond de goutte sur 0,98 m d'eau : 3,00 m/s mesurés pour √(g h) = 3,10 m/s (−3 %).
- **Masse** : bassin fermé, 30 gouttes et 85 poussées en 10 s : volume 15,304 m³ avant et après (écart < 0,01 %).
- **Stabilité** : tsunami de la baie, 390 s simulées : valeurs finies, plus de NaN.
- **Côte** : une vague de 0,8 m mouille le sable sec (part mouillée 73,7 % → 83,4 %).
- Démonstration : six scènes (planche `o-planche`), 0 erreur, 0 requête, lisible à 390, perte de contexte rattrapée (la scène repart de zéro).
- **Pas vérifié** : tablette (temps d'image réel), son, l'aspect en mouvement (seulement des images fixes).

## Qui l'adoptera
Le module à venir « bassin à vagues, tsunamis » (avec `sable-noyau.js` pour sculpter, `ciel/` pour la Lune et les marées, `capteurs/` pour secouer et pencher le bassin) ; la mer de Nimbus et les bulles plus tard. Coût : 2 passes par sous-pas sur la grille + 2 maillages de nx × ny sommets.
