# Socle WebGL — notes (brique `gl`, vague 1 du plan croisé)

> Ménage du 28/12/2026 : les bancs, preuves et démonstrations assemblées cités ci-dessous ont été retirés ; `git show 68304dd:voyages/briques/gl/<fichier>` les rend.

Le socle WebGL 2 commun : ce que 21 fichiers refaisaient chacun (programmes, textures, cibles, instances, perte de contexte). Script classique, global `VGL`, aucune dépendance, aucune requête réseau, marche en file://.

D'après `fourmiliere/fo-gl.js` (aucun état global, erreurs de nuanceur nommées avec le source numéroté, repli des cibles flottantes, tampon d'instances qui double), complété : table des uniformes **typée** (une passe se règle par un objet `{ nom: valeur }`), paire de cibles à échanger, formats flottants détectés une fois, budget de pixels, boucle en pause onglet caché, garde de perte de contexte (passe par `SOCLE.gardeGL` de `../socle/garde-gl.js` quand il est chargé avant).

| Fichier | Rôle |
|---|---|
| `gl.js` | la brique (≈ 17 Ko) |
| `gl-banc.html` | banc : réaction-diffusion (cibles flottantes échangées) + 1 800 lucioles en instances ; « Perdre le contexte » simule Android ; `window.__gl` |
| `gl-banc-autonome.html` | le même en un seul fichier |
| `assembler-demo.mjs` | fait la version autonome (un fichier) de chaque page de démonstration des briques : `node voyages/briques/gl/assembler-demo.mjs [page.html…]` |

## API

```js
const C = VGL.creer(canvas, { alpha, antialias, depth, preserve, nom, perdu(C), restaure(C) });   // null sans WebGL 2
C.gl  C.caps   // { cible32, cible16, lineaire32, aniso, maxTexture, unites }
const P = C.programme(vs | null, fs, 'nom', ['aPos', …]);   // vs null : triangle plein écran (VGL.VS_PLEIN, sortie vUv) ; null + console.warn si erreur
const T = C.texture(w, h, { format: 'rgba8' | 'rgba16f' | 'rgba32f' | 'rg16f' | 'r32f' …, filtre: 'proche', repete, mip, aniso, source: image | canevas, donnees, premult, flipY });
C.envoyer(T, imageOuTableau)
const K = C.cible(w, h, { format: 'rgba16f', profondeur: true, filtre, repete });   // repli 32 → 16 → 8 bits ; { t, f, rb, w, h, format }
const D = C.double(w, h, o);  // { lire, ecrire, echanger() } : une passe qui écrit dans D lit D.lire et échange toute seule
C.passe(P, K | D | null, { uTex: K, uVal: 1.5, uVec: [1, 2], uMat: m4 }, { melange: 'alpha' | 'premult' | 'add' | 'ecran', vue: [x, y, w, h], effacer: [0, 0, 0, 1] });
C.utiliser(P, uniformes)  C.versCible(K)  C.melange(m)  C.plein()   // pour dessiner soi-même (maillages, instances)
const I = C.instances(flottantsParInstance, [tailleAttribut0, …], capacite);  I.vider(); const k = I.place(); I.data.set([...], k); I.envoyer(); I.tirer();
C.taille({ budget: 2.2e6, dprMax: 2, echelle: 1 }) → { w, h, k, change }   // redimensionne le canevas
C.lire(K) → Float32Array | Uint8Array    // essais
C.liberer(x)  C.toutLiberer()  C.perdu  C.forcerPerte()  C.forcerRetour()
VGL.boucle((dt, t) => {…}) → { arreter(), pause(p) }    // dt ≤ 0,1 s ; arrêt onglet caché
VGL.GLSL.hash | bruit | rampe | couleur                 // morceaux de GLSL communs (rampe : smoothstep qui accepte a > b)
```

**Perte de contexte** : tout ce qui vit sur le GPU est perdu ; dans `restaure(C)`, le module recrée ses programmes, textures et cibles (les briques `tirage`, `ondes`, `goutte`, `ciel` ont chacune `restaurer()`). Avec le socle chargé, le message discret et le bouton « Relancer » sont ceux de `garde-gl.js`.

## Vérifié (Chromium sans tête, SwiftShader, 390 × 844)
- Banc : 0 erreur, 0 requête réseau ; perte forcée puis retour : `pertes 1, retours 1`, l'image revient (planche `perte-*`). Même essai réussi sur tirage, ondes, goutte, ciel.
- Cibles `rgba32f` disponibles ici ; le repli 16 puis 8 bits n'a pas été forcé sur un vrai appareil.

## Qui l'adoptera
Les modules à venir en WebGL (lucioles, kaléidoscope, cristaux, bulles, murmurations, bassin à vagues, blob…) ; puis, à leur rythme, les modules sans garde de contexte (sable, résonance, aquarêve, cultures, laboratoire, ferrofluide, fourmilière). Les briques `tirage`, `ondes`, `goutte`, `ciel` en dépendent déjà.

## Compilation sans attente (23/12, ajout)
```js
const w = VGL.preparer(gl, [[vs | null, fs, nom, attributs], …], { urgent, calme: () => bool, lot });   // { promesse, presser(), fini }
await w.promesse;            // puis C.programme(vs, fs, nom, attributs), mêmes textes : trouvé tout prêt
await VGL.apres(gl, 1500);   // la carte a fini ce qui lui a été demandé (sans bloquer)
VGL.enTravail()              // une compilation est en cours : ne pas juger la cadence
```
Sans `KHR_parallel_shader_compile` (cas de la WebView de la tablette), une clôture `fenceSync` dit quand le lot est passé. Un programme préparé est
gardé par le contexte (`C.liberer` ne le détruit pas) et resservi à chaque nouvelle demande. Un module qui n'appelle pas `preparer` ne change pas.
