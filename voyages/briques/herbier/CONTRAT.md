# L'Herbier de l'infini — contrat entre le moteur (fichiers MV) et l'interface (fichiers C)

Version 1, 22/12/2026. Ce que l'interface, le son et les ateliers peuvent appeler ou écouter. Tout ce qui n'est pas ici est interne et peut changer.

## 1. Espaces de noms et fichiers

- Moteur et voyage : global **`FR`** (posé par chaque fichier `fr-*.js` du moteur, dans n'importe quel ordre, comme `RF` au refuge). Interface et ateliers : global `HERB` (fichiers C). Les deux ne se recouvrent pas.
- Fichiers du moteur (scripts classiques, aucune dépendance obligatoire, marchent en file://) :

| Fichier | Contenu |
|---|---|
| `fr-couleur.js` | `FR.MATIERES` (matières de couleur), GLSL de coloration, mélange de palettes du voyage |
| `fr-orbite.js` | nombres à grande précision (`FR.hp`), orbite de référence en BigInt dans un travailleur (repli dans la page) |
| `fr-gl.js` | calcul d'une image-clé sur le GPU : perturbation, rebasage, exposant séparé, Mandelbrot et Julia |
| `fr-reprojection.js` | affichage à chaque image depuis les images-clés (agrandissement, rotation, fondus, miroirs) |
| `fr-pilote.js` | choix des destinations (bord riche, jamais l'intérieur ni le vide), points de Misiurewicz |
| `chemins/fr-lieux.js`, `chemins/fr-chemins.js` | lieux nommés (galerie) et chemins du voyage calculés d'avance |
| `fr-voyage.js` | le grand voyage : chapitres, raccords, allure, déviation au doigt |
| `fr-moteur.js` | `FR.creerMoteur` : assemble le tout, gestes d'exploration, statistiques |

- Ordre de chargement dans `index.html` (après les briques communes `../socle/*.js` et `../qualite/qualite.js`, avant les fichiers C) :
```html
<script src="fr-couleur.js"></script>
<script src="fr-orbite.js"></script>
<script src="fr-gl.js"></script>
<script src="fr-reprojection.js"></script>
<script src="fr-pilote.js"></script>
<script src="chemins/fr-lieux.js"></script>
<script src="chemins/fr-chemins.js"></script>
<script src="fr-voyage.js"></script>
<script src="fr-moteur.js"></script>
```
`construire.mjs` : les fichiers `chemins/fr-*.js` sont « nos » fichiers (contrôle des noms interdits), la seule globale de premier niveau du moteur est `FR` (affectations `window.FR`, à exclure du contrôle des doublons comme `RF` au refuge).

## 2. Créer le moteur

```js
const M = FR.creerMoteur(canvas, {
  qualite: 'auto',          // 'eco' | 'auto' | 'beau' : finesse des images-clés à venir (jamais l'image à l'écran d'un coup)
  matiere: 'herbier',       // id d'une matière de FR.MATIERES
  voyage: true,             // démarre le voyage dès la première image (choix du commanditaire : il démarre seul)
  surErreur: (msg) => {}    // pas de WebGL 2, etc. (le moteur affiche alors un fond calme, sans planter)
});
await M.pret;               // résolue à la première image affichée
```
- `canvas` : un `<canvas>` plein écran fourni par l'interface (par ex. `#fr-toile`), sous l'interface. Le moteur le dimensionne lui-même (ResizeObserver, densité de pixels plafonnée) et garde le contexte (perte de contexte Android via `SOCLE.gardeGL` si présent).
- Aucune image noire au démarrage : la première image est la graine entière, calculée en moins d'une seconde.

## 3. Le voyage

```js
M.voyage.demarrer({ a: 0 })   // a : position en secondes (0 par défaut) ; boucle à la fin (voir etat.duree)
M.voyage.pause()              // fige l'image (le calcul d'avance continue)
M.voyage.reprendre()
M.voyage.basculer()           // pause ⇄ reprise
M.voyage.arreter()            // quitte le voyage : on reste à l'endroit exact, en exploration
M.voyage.etat                 // { enCours, enPause, t, duree, chapitre: { index, id, titre, sous, type, debut, fin }, profondeur }
M.voyage.CHAPITRES            // [{ id, titre, sous, type: 'fractale' | 'flammes' | 'fougere' | 'chou', debut, fin, matiere }]
M.voyage.moduler(e)           // facultatif, ~30 fois/s : énergie 0..1 de la musique de l'appareil ; l'allure ondule avec elle
```
- Glisser un doigt pendant le voyage **dévie** la trajectoire sans l'arrêter (géré par le moteur). Le bouton pause de l'interface appelle `M.voyage.basculer()` ; « Explorer » appelle `M.voyage.arreter()` (ou `M.explorer()`).
- Chapitres flammes et fougère : rendus par les fichiers C (§ 7). Si `FR.scenes.flammes` ou `FR.scenes.fougere` manque, le voyage reste dans les fractales à ce moment-là.

## 4. Exploration et vues

Une **vue** est un objet sérialisable (épingles, livre, partage) :
```js
{ fam: 'M' | 'J',                 // Mandelbrot ou Julia
  cx: '-0.7436438870371587…',     // centre, chaîne décimale (précision complète, autant de chiffres que la profondeur l'exige)
  cy: '0.1318259042053119…',
  h: 3.2e-31,                     // étendue du PETIT côté de l'écran dans le plan complexe (Number)
  angle: 0,                       // rotation de la vue, radians, sens trigonométrique
  c: ['-0.7269', '0.1889'] | null,// paramètre de Julia (chaînes) ; null en Mandelbrot
  matiere: 'emaux', phase: 0.35 } // couleur au moment de la vue
```
```js
M.mode                          // 'voyage' | 'explorer'
M.explorer()                    // passe en exploration à la vue courante
M.vue()                         // → vue courante (copie)
M.allerA(vue, { duree: 4 })     // vol vers une vue (la cible reste à l'écran pendant tout le trajet) → Promise
M.zoomer(facteur, x, y)         // facteur > 1 : plonger ; x, y en px CSS dans le canevas (centre par défaut)
M.deplacer(dx, dy)              // px CSS
M.tourner(radians)
M.remonter({ duree })           // retour doux à la vue entière de la famille courante
M.surprendre()                  // « Surprends-moi » : le pilote choisit un endroit riche et y plonge → Promise
M.famille('M' | 'J')            // bascule de famille (vue entière)
M.julia([cr, ci])               // fixe c (nombres ou chaînes) et montre Julia ; appelable à chaque image (carte de c)
M.gestes(actif)                 // attache (true, défaut) ou détache les gestes du canevas ; à couper sous un atelier plein écran
```
Gestes du canevas (exploration) : un doigt glisse, deux doigts pincent et tournent, double toucher plonge ×4 au point touché, double toucher à deux doigts remonte ×4. Pendant le voyage : un doigt dévie.

## 5. Réglages

```js
M.regler({
  matiere: 'emaux',             // id de FR.MATIERES
  phase: 0.35,                  // 0..1, décalage de palette
  phaseAnimee: false,           // la palette défile lentement
  couleurs: [[r,g,b],[r,g,b],[r,g,b]],  // palette composée (0..1), remplace celle de la matière ; null pour revenir
  densite: 1,                   // échelle de couleur (0.25..4) : resserre ou étire les bandes
  relief: 0.6,                  // 0..1, éclairage par la distance estimée (0 = aplat)
  filigrane: 0.5,               // 0..1, liserés et décomposition de l'orbite
  qualite: 'auto',              // 'eco' | 'auto' | 'beau'
  vitesse: 1,                   // allure du voyage (0.5..2)
  miroir: 0,                    // 0 (défaut, coupé) | 2 | 3 | 4 | 6 : plis en miroir autour du centre
  drost: false,                 // spirale infinie facultative (défaut : coupée)
  hud: false                    // petit relevé technique du moteur dans un coin (temps par image, profondeur)
});
M.reglages                      // valeurs courantes (lecture)
FR.MATIERES                     // [{ id, nom, sous, apercu: 'linear-gradient(…)', couleurs: [[r,g,b]×3], phase }]
```
Matières prévues : `herbier` (refaite, par défaut), `emaux`, `verre`, `taille-douce`, `encre`, `phospho`, `joyaux`, `psyche`.

### Lieux nommés (galerie)
```js
FR.LIEUX   // [{ id, nom, note, vue }] (chemins/fr-lieux.js) ; FR.lieux est le même tableau
           // vue : objet du § 4 (fam, cx, cy, h, angle, c, matiere, phase) ; M.allerA(lieu.vue) y conduit, M.vignette(lieu.vue, w, h) le montre
```
Six lieux de Mandelbrot et six paramètres de Julia au moins, plus un coup de cœur de chaque famille ; aucun prénom dans les noms.

## 6. Images, statistiques, évènements

```js
M.vignette(vue, largeur, hauteur) → Promise<HTMLCanvasElement>   // miniature réellement calculée (galerie, épingles, livre)
M.photo({ largeur: 3000 })        → Promise<Blob>                // photo HD PNG de la vue courante, recalculée à cette taille
M.instantane(largeur, hauteur)    → HTMLCanvasElement             // copie immédiate de l'image affichée (fondus, cyanotypes)
M.calculerCle({ fam, cx, cy, h, angle, c, largeur, hauteur, maxIt }) → Promise<Cle>
     // Cle : { texture, largeur, hauteur, stats: { nMin, nMed, n995, interieur, vide, ms }, liberer() } — interne, exposé pour essais
M.stats    // { msImage, ips, msCle, clesEnAvance, profondeur (log10 de h), iterations, precision: 'perturbation' | 'directe' }
M.sur(nom, fn) ; M.hors(nom, fn) ; M.detruire()
```
| Évènement | Données | Quand |
|---|---|---|
| `vue` | vue | la vue change (au plus 10 fois/s) |
| `mode` | `{ mode }` | voyage ⇄ exploration |
| `chapitre` | `{ index, id, titre, sous, type, matiere }` | début d'un chapitre du voyage |
| `allure` | `{ vitesse (octaves/s), houle 0..1, intensite 0..1 }` | ~4 fois/s : houle = phase de l'ondulation (le son et le mouvement respirent ensemble) ; intensite = montée vers le psychédélique |
| `note` | `{ midi, force 0..1, duree (s), pan -1..1, source: 'orbite' }` | notes tirées de l'orbite de référence au centre de la vue (période, module, angle), sur la pulsation de l'allure |
| `raccord` | `{ de: 'M', vers: 'J' }` (ou l'inverse) | bascule invisible entre les deux familles (accent sonore discret possible) |
| `transition` | `{ vers: 'flammes' \| 'fougere' \| 'chou' \| 'fractale', duree }` | début d'un fondu vers un chapitre rendu par C |
| `stats` | `M.stats` | 2 fois/s |
| `avis` | `{ texte }` | rare : le moteur a dû employer un repli visible (phrase à montrer telle quelle) |

Le son (`fr-son.js`) n'a besoin que de `note`, `allure`, `chapitre`, `raccord`, `transition`. Muet par défaut au lancement.

## 7. Scènes rendues par l'interface (flammes, fougère, chou)

Le voyage les appelle ; chaque scène a **son propre canevas**, posé par elle au-dessus du canevas fractal (même taille, `pointer-events: none` pendant le voyage).
```js
FR.scenes = FR.scenes || {};
FR.scenes.flammes = {
  canvas,                                          // créé par la scène
  entrer({ image, filaments, palette, duree }),   // image : instantané de la fractale (canevas) ;
                                                   // filaments : Float32Array [x, y, poids, …] en px CSS, points de la frontière
                                                   // (distance estimée < 1 px), pour faire naître la scène le long des filaments ;
                                                   // palette : [[r,g,b] × 3] de la matière courante
  dessiner(dt, { fondu, t, houle, intensite }),   // fondu 0→1 : la scène se forme ; 1→0 : elle s'efface ; t : s depuis entrer
  sortir() → { image?, filaments? },               // fin du chapitre ; ce qu'elle rend sert au raccord retour (facultatif)
  liberer()
};
FR.scenes.fougere = { /* même forme */ };
FR.scenes.chou = {   // romanesco 3D (fr-chou.js), plongée sans fin dans les bourgeons (chapitre « Le romanesco »)
  /* même forme, plus : */ demarrer({ profondeur }), avancer(dt, allure),   // allure 1 = un étage de bourgeons en 14 s
  instantane()                                     // image courante (raccord retour)
  // dessiner(dt, { fondu, houle, intensite, allure }) ; liberer() ou arreter()
};
```
Le moteur règle lui-même l'opacité de son canevas pendant les fondus (`fondu` de la scène = 1 − opacité fractale). La scène gère l'opacité du sien.

## 8. Ce que le moteur garantit
- Image nette à toute profondeur explorée (contrôle au CPU : écart moyen ≤ 1/255 à 1e-10, 1e-30, 1e-45, 1e-60).
- Plongées et voyage jamais dans l'intérieur noir ni dans le vide (pilote + contrôle des chemins à la construction).
- Fluidité : l'affichage ne calcule jamais la fractale ; il agrandit et fond des images-clés calculées d'avance. Si l'appareil traîne, la plongée continue sur une couche plus douce (ébauches) et le détail arrive ensuite ; l'allure ne descend sous 45 % que si plus rien n'est lisible, et ne s'annule jamais.
- Aucune requête réseau ; un seul travailleur (orbites), fabriqué depuis la source (marche en file://), employé une fois prouvé vivant, repli dans la page.

## 9. Changements
Toute évolution de ce contrat est notée ici, datée. L'interface ne lit rien d'autre que ce qui est décrit.
- 22/12 (point 2) : le voyage complet (15 min, boucle exacte). Chapitres : graine (0-116 s), profondeurs (116-268, plongée jusqu'à 1e-40 vers un mini-Mandelbrot), braise (268-380, `FR.scenes.flammes`), jardin (380-480, `fougere`), romanesco (480-590, `chou`), métamorphoses (590-758), retour (758-900). Chaque scène : `entrer` à son début (instantané, filaments, palette), `dessiner(dt, { fondu, t, houle, intensite, allure })` à chaque image, fondu d'entrée de 7 s pendant que la fractale s'efface, fondu de sortie de 7 s enchaîné avec l'entrée suivante, puis `liberer`. Le moteur règle l'opacité de son canevas. `transition` peut valoir `chou`. Le doigt dévie : au lâcher, le chemin restant est recalculé et rejoint la destination (rien à faire côté interface). Chemins produits par `chemins/fabriquer.mjs` (cache `chemins/.cache.json`).
- 22/12 : chapitre « Le romanesco » (type `chou`, scène `FR.scenes.chou`), raccordé par fondu comme flammes et fougère (réalisé au point de contrôle 2).
- 22/12 : ajout de `FR.LIEUX` / `FR.lieux` (§ 5). Confirmé : `M.voyage.demarrer({ a: t })` reprend le voyage à t après une exploration ; un atelier qui s'ouvre appelle `M.voyage.pause()` et `M.gestes(false)`, l'inverse à sa fermeture (le moteur garde la main sur son canevas, rien d'autre à faire).
- 22/12 (soir, plongée figée sur l'appareil) : `M.diagnostic()` → relevé `{ msAffichage, msCalcul, ips, debitM, definition, echelle, voyage: { avance, avanceFine, allure, detail }, replis, carte, ecran… }` ; `hud: true` l'affiche. Évènement `avis`. `M.erreur` (WebGL absent, nuanceur refusé) : l'interface passe en mode ateliers et dit pourquoi. À l'ouverture le voyage part à 5 s (option `depart`), quand la graine commence à grossir. Le temps du voyage suit la montre jusqu'à 500 ms par image. La brique `qualite` est employée si présente (définition seule, jugée sur l'affichage seul). `SOCLE.gardeGL` est branché par le moteur.
- 23/12 (essai réel) : le voyage dure environ 19 min 40 (`M.voyage.etat.duree`, bornes des chapitres dans `CHAPITRES`, calculées au démarrage) ; il part à 0 s, lentement. L'allure ne descend plus « à 45 % au moins » : elle suit l'avance de calcul, sans jamais s'annuler. Le doigt dévie la vue, qui revient à son chemin en quelques secondes (le chemin n'est plus recalculé). `M.vignette`, `M.photo` et `M.calculerCle` se calculent par tranches, sans bloquer la page. `M.julia(c)` : un c éloigné ramène à la vue entière.
