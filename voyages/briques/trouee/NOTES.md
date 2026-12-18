# La trouée peinte — notes (Abysses, étape P1)

Brique **générique**, script classique sans dépendance (WebGL 1 ou 2, marche en file://) : un tableau qu'on **traverse**. Sortie d'Abysses, où chaque escale du rail est un tableau creusé en tunnel, à **rendu identique** (vérifié, voir plus bas).

| Fichier | Rôle |
|---|---|
| `trouee.js` | global `TROUEE` : géométrie, nuanceurs, dessin (≈ 11 Ko) |
| `trouee-banc.html` | banc et **éditeur du profil** : la trouée en 3D (avancée, vivacité, phares, couleur de l'eau, lecture) et l'image à plat avec le centre et les huit poignées à glisser ; « Copier le réglage » donne la ligne à coller dans `TROUEES` (Abysses) |

## Principe

Six anneaux de profondeur, chacun découpé en 128 secteurs × 6 bandes, posés le long d'un **profil** : la distance relative du centre de l'ouverture au contour, dans huit directions (sens horaire à partir de la droite, interpolées en douceur), modulée d'une petite variation organique (la `graine`). Chaque sommet garde ses coordonnées dans l'image : l'image est donc « tirée » vers le fond, de l'ouverture (loin, dans la brume) jusqu'aux bords (près de la caméra, élargis en entonnoir). Le nuanceur : ondulation au courant (vivacité), bords d'anneaux découpés selon la clarté de l'image (les parties sombres s'effacent plus tôt), éclairage par deux faisceaux et par les lumières de l'hôte, lueur propre des parties claires, brume. Deux passes : couleur (mélange prémultiplié), puis profondeur seule (ce qui est derrière un pan opaque du tableau est caché, et la brume des faisceaux de l'hôte peut lire cette profondeur). Quelques milliers de triangles par tableau.

## Utilisation

```js
const T = TROUEE.creer(gl, { lumiere, entete, programme });   // tout est facultatif
const m = T.maillage({ centre: [.5, .44], profil: [.5,.42,.5,.4,.48,.46,.62,.6], graine: 2 });
T.dessiner({ vp, t, lamp, scatter, fog, D, L, eye, phase, uniformes }, [
  { maillage: m, texture, crop: TROUEE.caseUV(-1), z: -6.8, drift: 0, vivacite: .55, id: 2, ouvert: false, fade: 1, eclat: 2.4 },
]);
```
- `lumiere` : GLSL qui définit `beamAt(p, source, aim)` et `sparkLight(p)` (Abysses y passe ses lueurs vivantes et l'écho du sonar) ; par défaut deux faisceaux et rien d'autre.
- `ouvert` : le haut du tableau est de l'eau libre au-dessus d'un fond (il s'efface au lieu de former un anneau).
- `fade` : fondu d'ensemble (Abysses : la trouée d'un jardin derrière une créature imaginaire seule s'efface quand on tourne autour).
- `eclat` (ajouté en P1) : les points clairs et saturés de l'image (lueurs vivantes peintes) brillent et scintillent d'eux-mêmes, phares éteints ou non (« Le noir habité »).
- Enchaîner des tableaux : un `z` par tableau (Abysses : `-pathAt(64 × escale)`, soit ≈ 6,8 unités par tableau, la caméra avançant de `pathAt(t)`).

## Vérification du rendu identique

Dans une copie privée d'Abysses, avec et sans `trouee.js` (sans : l'ancien code du décor), empreinte du canvas WebGL sur 6 vues (escales 1, 3, 9, 15, 22, fiche « Arbre-lanterne » devant la trouée de son jardin) : **identiques au bit**. En WebGL 1 avec la brique, 16 escales, 3 sites et 2 fiches donnent la même empreinte que le module d'avant P1.

## Pour nos autres modules

- **Astéria** : entrer dans une nébuleuse peinte au lieu d'un fondu ; voyage entre destinations.
- **Nimbus** : traverser un mur de cumulus, une arche de nuages.
- **sable** : gorges et canyons.
- **future fusion** : passer d'un module à l'autre à travers un tableau.
Une image se prête à la trouée si elle a une **ouverture centrale dégagée et plus sombre**, et des bords détaillés qui se referment vers elle (consigne des images I1, I3 à I5, I7 d'Abysses).
