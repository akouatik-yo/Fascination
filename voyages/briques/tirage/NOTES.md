# Tirage — notes (brique `tirage`, vague 1 du plan croisé)

> Ménage du 28/12/2026 : les bancs, preuves et démonstrations assemblées cités ci-dessous ont été retirés ; `git show 68304dd:voyages/briques/tirage/<fichier>` les rend.

La fin d'image commune : halo en pyramide, persistance de l'œil, courbe (AgX, « develop » de Nimbus, épaule d'Abysses, ACES), vignette, grain. Global `TIRAGE`, dépend de `gl/gl.js`. Remplace les 10 copies du halo et les 6 copies d'AgX ; **ne s'adopte qu'en A/B** (page d'essai), jamais d'office sur la lave et le feu (ACES leur donne leurs oranges).

| Fichier | Rôle |
|---|---|
| `tirage.js` | la brique (≈ 12 Ko) |
| `tirage-essai.html` | page d'essai A/B : même image HDR, deux tirages côte à côte, trait à glisser ; scènes Lanternes (néons, lucioles qui laissent une traînée), Mire (8 teintes de −6 à +6 diaphragmes), Crépuscule ; `window.__tirage` |
| `tirage-essai-autonome.html` | le même en un seul fichier |

## Sources (rendu identique, constantes recopiées)
- Halo : réduction 2:1 à 13 lectures (Jimenez 2014), moyenne de Karis au premier palier, remontée en tente 3 × 3 (`feu/feu-glsl.js`, `nimbus/nimbus-lumiere.js`) ; poids par palier et seuil doux d'Abysses (`abysses-gl.js`).
- Persistance : deux tampons τ = 0,085 s et 0,5 s, −0,0015 qui éteint ce qui traîne ; seule la traînée (ce qui dépasse l'image présente) s'ajoute (Artifice, Abysses).
- AgX : approximation adaptée de three.js (MIT) ; `develop` : celui du ciel de Nimbus (AgX de jour, épaule neutre de nuit qui garde les émissions étroites) ; épaule : celle d'Abysses (valeurs d'affichage, le bas de l'image inchangé) ; ACES « fit » (Narkowicz 2015), celui de la Fourmilière, de la lave, du feu.

## API

```js
const T = TIRAGE.creer(C, { niveaux: 6, format: 'rgba16f', tau1: .085, tau2: .5 });
T.taille(w, h);                 // définition de l'image source
const scene = T.scene();        // une cible HDR de cette taille (option { profondeur: true })
// … le module dessine sa scène en lumière linéaire dans `scene` (et, s'il veut des traînées, sa lumière émise seule dans `emis`)
T.persister(emis, dt);          // facultatif
T.composer(scene, null, { courbe: 'agx' | 'develop' | 'epaule' | 'aces' | 'brut', expo: 1, halo: 1, seuil: [a, b], poids: [..],
  nuit: 0, genou: .85, blanc: 0, agx: 0, vignette: .46, grain: 1 / 255, persistance: 0, encoder: true, scissor: [x, y, w, h] });
const h = T.halo(scene, { seuil, poids });   // le halo seul (cible), pour un module qui compose lui-même
T.effacer()  T.restaurer()  T.liberer()
TIRAGE.GLSL.agx | develop | epaule | aces | tente      // à inclure dans le nuanceur de composition d'un module
```
`encoder: false` : pour un module qui travaille déjà en valeurs d'affichage (Abysses, Fourmilière) — pas de gamma ajouté.

## Vérifié
- Page d'essai : 0 erreur, 0 requête, lisible à 390 (aucun texte sous 12 px, cibles ≥ 40 px), perte de contexte rattrapée.
- Les formules sont celles des modules (copie des constantes). **Pas vérifié** : une identité au pixel avec `nimbus-lumiere.js` sur une même image (à faire avant toute adoption dans Nimbus, Abysses, Résonance).

## Qui l'adoptera
Essais A/B d'abord sur la Fourmilière (néon, nuit, « grand terrain un peu plat »), Mycélium, Arachnofolies, Cultures ; modules à venir : lucioles, kaléidoscope (halo des vitraux), cristaux, bulles. Déjà employée par les démonstrations `ondes` (éclats du soleil) et `goutte` (étincelles de la rosée).
