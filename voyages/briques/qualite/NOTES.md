# Qualité — notes (brique `qualite`, vague 1 du plan croisé)

Un seul juge pour tous les modules, qui **baisse et remonte**, mesuré sur le temps réel des images. Global `QUALITE`, aucune dépendance. Le module garde ses propres niveaux (ce qu'« éco » ou « beau » veut dire chez lui) : la brique ne change que le juge. Remplace les 12 régulateurs divergents (lave, sable, Mycélium, laboratoire baissent sans jamais remonter ; feu ne juge que 15 s ; Microcosmes n'en a pas ; Aquarêve demande à la personne).

| Fichier | Rôle |
|---|---|
| `qualite.js` | la brique (≈ 7 Ko) |
| `qualite-banc.html` | banc : tunnel de bruit dont le coût suit le niveau, curseur « lenteur ajoutée » (appareil lent simulé), courbe durée / niveau / définition, journal ; `window.__qualite` |

## Le juge
- Fenêtre des durées d'image (horloge du navigateur), médiane et 86ᵉ centile (Refuge) toutes les 4 s.
- Descente dès qu'une fenêtre est lente (médiane > 38 ms ou 86ᵉ centile > 66 ms) ; montée seulement après 2 fenêtres franchement rapides de suite (médiane < 17,8 ms et 86ᵉ < 21,5 ms), jamais dans les 20 s qui suivent une descente (hystérésis de la Fourmilière).
- Tout en bas, la définition baisse encore par paliers (×0,85 jusqu'à 0,6), puis remonte d'abord la définition, ensuite le niveau.
- Départ prudent (tactile + petit écran : niveau du milieu ; peu de mémoire : le plus bas), puis **mémoire par appareil** : le niveau tenu 30 s est repris à la visite suivante (`localStorage`, clé + signature de l'écran et du processeur).
- Onglet caché, longue image du retour d'onglet, deux premières secondes : ignorés. `cible: 30` pour un module qui vise 30 i/s.

## API

```js
const Q = QUALITE.creer({ niveaux: ['eco', 'normal', 'beau'], cle: 'voyages-mon-module', depart: 'auto', mode: 'auto', cible: 60,
  seuils: { med, lent, medHaut, lentHaut }, surChange(niveau, { index, echelle, raison, mode }) {} });
Q.image();                  // à chaque image (ou Q.mesurer(dtSecondes))
Q.niveau  Q.index  Q.echelle  Q.ips  Q.stats()  Q.journal
Q.mode('auto' | 'eco' | …)  Q.baisser()  Q.monter()  Q.oublier()  Q.detruire()
QUALITE.LIBELLES   // { eco: 'Éco', normal: 'Normal', beau: 'Beau', auto: 'Auto' } : le vocabulaire unique proposé par le plan
```
`surChange` n'est pas appelé au départ : lire `Q.niveau` et `Q.echelle` pour la première image.

## Vérifié
- Essai sous Node (durées simulées) : départ « normal » ; 30 s à 20 i/s → « éco » puis définition 0,6 ; 80 s à 83 i/s → définition 1 puis « normal » puis « beau » (montée en ~40 s, prudente) ; un à-coup isolé de 200 ms ne fait rien ; mémoire écrite.
- Banc : 0 erreur ; le curseur fait descendre, le relâcher fait remonter (vu sous SwiftShader, lent par nature). Employée par la démonstration `ondes` (taille de grille et définition).
- **Pas vérifié** sur tablette.

## Qui l'adoptera
D'abord Mycélium, laboratoire, sable, lave, feu (garder leurs niveaux, ne changer que le juge : risque moyen sur l'aspect de lave et feu, avant/après) ; tous les modules à venir (murmurations, livre des biotopes, bassin…). Le réglage commun « Qualité : Éco · Auto · Beau » de la brique `ecrin` s'appuiera dessus.

Option `prudence: true` (23/12) : une montée reperdue en moins de 40 s double l'attente avant la suivante (au lieu d'osciller). Sans l'option, rien ne change.

**`cible: 30` : toujours donner les seuils.** La brique multiplie `med` par 1,9 et `lent` par 1,6 : sans seuils, elle ne descend que sous 14 images par seconde. Descente sous 26, montée au-delà de 44 : `seuils: { med: 0.038 / 1.9, lent: 0.062 / 1.6, medHaut: 0.0225 / 1.9, lentHaut: 0.036 / 1.9 }` (défaut trouvé le 28/12 dans six modules).

## La beauté d'abord (28/12/2026, après les essais de la v12)
Le commanditaire préfère 24 images par seconde à une image moins belle. Sur sa tablette, beaucoup de modules coulaient à 60 en définition réduite : un à-coup de chargement les faisait descendre, et le 86e centile exigé (21,5 ms) empêchait de remonter. Le juge attend maintenant deux fenêtres lentes de suite (une seule si la médiane dépasse 1,6 fois le seuil), ne compte plus la queue lente quand la médiane est bonne, remonte après 10 s, `prudence` d'office (`prudence: false` pour l'ôter). Clé de mémoire renouvelée (`:qualite2:`). Chaque module fixe son plancher (`echelleMin`, niveau du bas) : en dessous de 0,7 de définition l'image devient floue sur la tablette.
Le seuil de descente n'est jamais au-dessus de 24 images par seconde (`strict: true` pour garder ses propres seuils), et la « médiane » est une moyenne sans les extrêmes (10 à 80 %) : une alternance 33 / 50 ms compte pour 41.
`premier: 'eco'` : niveau de la première visite seulement (`depart` s'impose à chaque visite et passe avant la mémoire).
