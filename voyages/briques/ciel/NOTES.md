# Ciel — notes (brique `ciel`, vague 1 du plan croisé)

Le ciel réel commun : éphémérides uniques, Lune réelle, ciel clair de Nimbus. Trois scripts classiques, aucune requête réseau.

| Fichier | Rôle |
|---|---|
| `ciel-reel.js` | éphémérides (global `CIEL_REEL`) : la version d'Artifice et de Sable, **sorties identiques** (vérifié sur quatre dates), complétée de l'adaptateur EPH de Nimbus |
| `ciel-gl.js` | le ciel clair de Nimbus en brique (global `CIEL`), dépend de `gl/gl.js` |
| `astronomy.min.js` | Astronomy Engine 2.1.19 (MIT, Don Cross), **la même** que dans artifice, sable, nimbus, asteria (même empreinte : l'assembleur la dédoublonne) ; licence : `LICENCE-astronomy-engine-MIT.txt` |
| `lune-carte.js` | carte de la Lune 512 × 256 en niveaux de gris (Solar System Scope, CC BY 4.0), identique à celle d'artifice, sable, nimbus |
| `ciel-demo.html` | démonstration : le ciel à l'heure de l'appareil, curseur des heures, faire tourner, lever, coucher, viser la Lune (champ de 3°, la vraie carte et la libration), prochaine pleine lune, prochaine éclipse ; glisser pour regarder, pincer pour le champ ; `window.__ciel` |

## `ciel-reel.js`
Inchangé pour les modules qui l'ont déjà : `LIEU, etat(date, lieu), prochain(date, leve), heure, instant, NOMS, PLANETES, textureLune(gl, unite, pret)`. Ajouts :
```js
CIEL_REEL.direction(az, alt) → [x, y, z]          // repère du ciel : x est, y zénith, z sud (celui de Nimbus)
CIEL_REEL.sideral(date, lng) → radians            // temps sidéral local (rotation des étoiles)
CIEL_REEL.instants(midi, lieu) → { midi, lever, coucher, aube, crepuscule, aubeNautique, crepusculeNautique, heureDoree, finHeureDoree }
CIEL_REEL.axesLune(date, lieu) → [méridien, est, pôle]   // libration et axe exacts, repère du ciel
CIEL_REEL.ombre(date, lieu) → { off, axe, ru, rp }       // ombre de la Terre sur la Lune (rayons lunaires)
CIEL_REEL.separation(date, lieu) → { sep, rs, rm }       // éclipse de Soleil
CIEL_REEL.eclipses(depuis, lieu) → { lune: { date, genre }, soleil: { date, genre, obscurite } }   // prochaines visibles du lieu
CIEL_REEL.etatCiel(date, lieu) → tout ce qu'attend ciel-gl.js (Soleil, Lune, planètes, axes, ombre, part visible du Soleil)
```

## `ciel-gl.js`
Le code des nuanceurs est celui de `nimbus-ciel.js`, recopié sans changer un calcul (seulement GLSL ES 3.00) : diffusion de Rayleigh, de Mie et ozone avec table de transmittance (processeur, 256 × 64) et table du ciel vu (GPU, 192 × 96, refaite quand le Soleil bouge), lueur de Vénus, champ d'étoiles et Voie lactée tournés par le temps sidéral, planètes, Lune éclairée (vraie carte, libration, lumière cendrée, éclipse cuivrée), disque solaire assombri au bord, éclipse de Soleil, tirage `develop` et grain, exposition automatique de Nimbus. **Pas de nuages ni de météo** : ils restent au module Nimbus.
```js
const S = CIEL.creer(C);
const e = CIEL_REEL.etatCiel(new Date());
S.rendre(null, e, { lacet: 200, tangage: 14, champ: 64, temps: t, sol: [.035, .045, .03], turbidite: 1.15, ev: 0 });   // à l'écran, tiré
S.rendre(cibleHDR, e, { …, hdr: true });     // lumière linéaire exposée, pour la brique `tirage` ou une scène qui pose sa terre devant
S.exposition(e, lacet, tangage, ev)  S.nuit(e)  S.restaurer()  S.liberer()
```

## Vérifié
- `etat()` identique à `artifice/ciel-reel.js` sur quatre dates (JSON égal) ; instants du 20/12/2026 au centre de la France : lever 8 h 32, coucher 17 h 06 (heure de Paris) ; éclipse partielle de Lune du 28/08/2026 vue avec son ombre (`ombre.ru` = 2,72) ; éclipse partielle de Soleil du 12/08/2026 : 18 % du disque visible à 20 h 13, Soleil à 8° (plausible ; non comparé à une source extérieure).
- Démonstration : coucher, nuit, Lune au champ de 3°, éclipse, plein jour (planche `c-planche`) ; 0 erreur, 0 requête, perte de contexte rattrapée.
- **Pas vérifié** : identité au pixel avec le ciel clair de Nimbus (les calculs sont les mêmes, l'assemblage du ciel sans nuages est propre à la brique).

## Qui l'adoptera
Murmurations (couchant), lucioles (nuit, Lune), livre des biotopes (le temps qui passe), ombres chinoises, bassin à vagues (la Lune et les marées) ; Sable, Artifice, Nimbus, Résonance, Astéria pour n'avoir qu'**un** `ciel-reel.js` (remplacement direct : même global, mêmes sorties) ; le fond des Dunes (vague 2, n° 8).
