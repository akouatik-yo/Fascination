# La Cathédrale de poche : contrat entre les fichiers

Tout passe par la seule globale `window.KC`. Scripts classiques (pas de `import`), chacun enveloppé dans `(function () { 'use strict'; const KC = window.KC; … })();`.
Aucune autre globale, aucune requête réseau, aucune bibliothèque. Ce fichier ne change qu'avec l'accord de C.

## 1. Fichiers et propriétaires (ordre de chargement)

| Fichier | Pose | Auteur |
|---|---|---|
| `kc-noyau.js` | `KC`, état, bus, montages, palettes, boucle, contexte GL | C |
| `kc-images.js` (produit, facultatif) | `KC.images` | C |
| `kc-pieces.js`, `kc-physique.js`, `kc-cellule.js`, `kc-miroirs.js` | `KC.pieces`, `KC.physique`, `KC.cellule`, `KC.miroirs` | A |
| `kc-vitrail.js`, `kc-lumiere.js`, `kc-nef.js`, `kc-neon.js`, `kc-ecorche.js` | `KC.vitrail`, `KC.nef`, `KC.lumiere`, `KC.neon`, `KC.ecorche` | B |
| `kc-bain.js`, `kc-orgue.js`, `kc-nuit.js` | `KC.bain`, `KC.orgue`, `KC.nuit` | D |
| `kc-bouchons.js` | remplaçants rudimentaires, seulement pour ce qui manque (`if (!KC.x)`) | C |
| `kc-son.js`, `kc-sauvegarde.js`, `kc-interface.js`, `kc-demarrage.js` | `KC.son`, `KC.sauvegarde`, `KC.interface`, lancement | C |

`index.html` déclare déjà tous ces fichiers (`data-facultatif` pour ceux d'A, B, D) : **créer le fichier suffit**, personne ne touche à `index.html`.
CSS propre à A, B ou D : injectée par le fichier (`<style>` créé en JS, classes préfixées `kc-`). Assemblage : `node construire.mjs` (`--souple` pendant le travail en parallèle).

## 2. Repères (y vers le haut partout, comme GL)

- **Cellule** (chambre à objets) : disque de centre (0,0), **rayon 1**. Positions, contours, vitesses : repère du TUBE.
- **Tube** : angle `KC.etat.angle` (radians, sens trigonométrique). Miroirs et cellule tournent avec lui. Gravité vue dans le tube : `KC.gravite()` = `[-sin a, -cos a]` (+ inclinaison éventuelle).
- **Image** (ce qu'on voit à l'oculaire, avant rotation) : le cercle de la lunette a le **rayon 1**. Écran = image tournée de `angle`.
- **Pli** : image → cellule. A choisit où le domaine des miroirs se place dans la cellule.
- **Vue** (argument des `dessiner`) : `{ cx, cy, R, rot, rd }` en **pixels de la cible, origine en bas à gauche** ; `R` = rayon en pixels du cercle image ; `rot` = angle du tube ; `rd` = rayon en pixels de la découpe ronde (hors de lui : noir, alpha 0 ; bord lissé) ; `rd:0` = pas de découpe, les reflets couvrent toute la cible.
- **Cible** : `null` (écran) ou `{ fbo, w, h }`.

## 3. Noyau (`KC`)

```js
KC.etat = {
  espace: 'tube',        // 'tube' | 'nef' | 'lanterne' | 'neon' | 'bain' | 'nuit'
  recul: 0,              // 0 = tube … 1 = nef (animé par le noyau, réversible à tout instant)
  angle: 0, main: false, // main = un doigt tient le tube (pas de promenade)
  zoom: 1,               // grossissement à l'oculaire (1 à 2,5) ; déjà compris dans KC.vueTube().R
  montage: 'd30', charge: 'eclats', palette: 'vitrail', nombre: 46,
  fond: 'noir',          // 'noir' (source chaude limitée à la cellule) | 'jour'
  perte: 0.06, promenade: true, plein: false, ouvert: false /* false | 'chambre' | 'ecorche' */, heure: 12, graine: 20260301,
  vivant: false          // dans la nef : true = la physique continue (sinon gelée dès que recul > 0)
};
KC.regler({ montage: 't60' });             // écrit et émet 'etat' {cles:['montage']} ; préférer à l'affectation
KC.MONTAGES  // [{ id, nom, court, famille:'rosaces'|'pavages'|'raretes', type:'rosace'|'triangle'|'carre'|'cone', n?, angles?, secteurs? }]
             // ids : d60 d45 d30 d22 (2 miroirs, n = 3 4 6 8) · t60 t45 t30 (3 miroirs) · carre · cone (A choisit le pli sous le cône, n=6 conseillé)
KC.montage()                                // l'entrée courante (B : remplage et lancettes d'après type/n/angles)
KC.CHARGES  // ['eclats','perles','huile','doreur','phosphore']   KC.PALETTES[id] = { nom, hex:[...] }  (vitrail ocean automne bonbons aube)
KC.bus.on(nom, fn) → fonction d'arrêt ; KC.bus.emettre(nom, detail)
KC.alea(graine) → () => [0,1[             KC.gravite() → [gx, gy]
KC.gl (WebGL2)   KC.canvas   KC.vue = { w, h (px du canevas), css:{w,h}, dpr (px canevas / px CSS), portrait }
KC.vueTube() → Vue de l'oculaire à l'écran (la même que B doit reprendre à recul = 0)
KC.niveau  // 'eco' | 'normal' | 'beau' (juge : brique qualite) ; événement 'qualite'
KC.recul.viser(v)   // va vers 0 ou 1 en ~9 s     KC.recul.tenir(v) puis KC.recul.lacher()   // au doigt
KC.image(nom) → Promise<HTMLImageElement|null>     // toujours prévoir le cas null (repli procédural)
```

**Cycle** : un module peut avoir `init(gl)` (rappelé après une perte de contexte : tout recréer), `redim()`, et les fonctions ci-dessous. Le noyau appelle à chaque image, dans cet ordre :
`nuit.pas(dt)`, `orgue.pas(dt)`, recul, `physique.pas(dt)` (sauf gel), `cellule.rendre()`, puis **un** dessinateur :
`nuit.dessiner(dt)` si `nuit.actif` ; `neon.dessiner(dt, vue)` si espace neon ; `ecorche`/`cellule.dessiner` si ouvert ; `nef.dessiner(dt)` si `recul > 0` ou espace lanterne ; sinon `miroirs.dessiner(null, KC.vueTube())`.

**État GL** : chaque fonction règle tout ce dont elle a besoin (programme, VAO, viewport, mélange, profondeur, textures) et **repart en laissant** : framebuffer `null`, BLEND, DEPTH_TEST, SCISSOR_TEST, CULL_FACE désactivés, VAO `null`, `UNPACK_FLIP_Y` à false. Canevas créé avec `antialias:false, alpha:false, premultipliedAlpha:false`.

## 4. A : chambre et miroirs

```js
KC.pieces.peupler({ charge, palette, nombre, graine })   // appelé par le noyau au départ ; A réécoute 'etat' pour charge/palette/nombre
KC.pieces.liste      // [{ id, x, y, a, r, couche:0|1, couleur:[r,v,b] LINÉAIRE transmis, epaisseur, matiere:'verre'|'perle'|'huile'|'metal'|'or'|'phosphore', local:Float32Array [x0,y0,…] contour autour de (0,0) (absent = disque de rayon r) }]
KC.pieces.contour(i) // Float32Array des points du contour, repère cellule
KC.pieces.sous(x, y) // la pièce du dessus en ce point de la cellule, ou null
KC.pieces.version    // +1 à chaque changement de composition
KC.pieces.exporter() → objet JSON ; KC.pieces.importer(obj)

KC.physique.pas(dt)        // pas fixe interne ; fait aussi la promenade (modifie KC.etat.angle si promenade && !main), avec attentes après chute
KC.physique.secouer(x, y, force)   // point cellule, force 0..1
KC.physique.agitation()    // 0..1 (0 = tout dort)
// émet : KC.bus.emettre('choc', { force:0..1, matiere, r, x, y, id })

KC.cellule.rendre()        // met à jour la texture de la chambre (peut ne rien faire si rien n'a bougé)
KC.cellule.texture()       // WebGLTexture, couleurs en LINÉAIRE si possible (RGBA16F), domaine [-E,E]² de la cellule
KC.cellule.etendue         // E
KC.cellule.dessiner(cible, vue)    // chambre ouverte vue de face (vue.R = rayon de la cellule)

KC.miroirs.dessiner(cible, vue)    // l'image complète, couleurs d'écran (sRGB). DOIT être identique au pixel près pour une même vue et un même état
KC.miroirs.replier(x, y)           // image → [cx, cy, nbReflets]   (JS)
KC.miroirs.glsl                    // texte GLSL définissant : vec3 kcPlier(vec2 p)  (xy cellule, z reflets), avec ses uniformes
KC.miroirs.uniformes(programme)    // pose les uniformes de ce texte pour le montage courant (programme déjà actif)
KC.miroirs.domaine()               // [[x,y],…] repère cellule : la partie de la cellule vue (tracée dans « Ouvrir »)
```

## 5. B : vitrail, nef, lumière, néon, écorché

```js
KC.nef.dessiner(dt)        // tout ce qu'on voit quand recul > 0 (ou lanterne). Au premier instant : exactement miroirs.dessiner(null, KC.vueTube())
KC.nef.geste(g)            // voir §7 ; renvoie true si consommé (quatre regards, heure au doigt, toucher une tache)
KC.nef.boutons()           // facultatif : [{ id, nom, actif?, faire() }] affichés par l'interface en bas quand recul > 0.95
KC.nef.calque(nom, { actif() → bool, dessiner(dt), geste(g) → bool, boutons() → [...], cadran: false })   // → fonction de retrait
                           // un autre module prend la main sur la nef (D : lanterne, nuit) sans remplacer ses fonctions :
                           // le dernier calque inscrit dont actif() est vrai gagne ; une fonction absente retombe sur la nef ;
                           // même nom = remplacement ; cadran:true garde le cadran des heures (masqué sinon)
KC.nef.dessinerNef(dt)     // le rendu de la nef seule (pour un calque qui veut la dessiner puis ajouter par-dessus)
KC.nef.geo, KC.nef.SC, KC.nef.camera, KC.nef.allerA(id), KC.nef.rayon(x, y)   // maillage, dimensions, caméra, regards, rayon depuis l'écran
KC.nef.marque(), KC.nef.rendezvous, KC.nef.compositionMidi()   // dalle de midi : repère de laiton, écart courant (m), composition dédiée
// émet aussi : 'rendezvous' { heure, ecart } (la bulle cobalt sur la poire de laiton), 'retrouver' { piece, cellule, image } (seconde pression sur une tache : retour au tube, A/C désignent la pièce)
KC.neon.dessiner(dt, vue), KC.neon.geste(g)
// 'retrouver' est écouté par C (kc-interface.js) : halos sur la pièce et ses reflets 6 s, promenade en attente ;
// se sert de KC.miroirs.copies(cx, cy, rmax), KC.miroirs.echelle() et de piece.x/y/a/r (A : garder ces noms)
KC.ecorche.dessiner(dt, vue), KC.ecorche.geste(g)   // onglet « Écorché » de « Ouvrir »
KC.vitrail.exporter()/importer(obj)          // réglages du verrier, s'il y en a
// émet : KC.bus.emettre('vitrail', { etape:'plombs'|'rose'|'nef'|'soleil' })  (le son suit) et 'tache' { piece } (son : tintement)
```
`KC.etat.heure` (0–24, 12 = midi doré) est à B ; l'interface n'y écrit que par `KC.regler`.

## 6. Son (C), pour A, B, D

```js
KC.son.pret                          // false jusqu'au premier toucher (rien à tester : les appels sont ignorés avant)
KC.son.contexte, KC.son.entree       // AudioContext et noeud d'entrée (D y branche ses jeux)
KC.son.reverb                        // noeud d'envoi vers la réverbération de nef
KC.son.celesta(midi, force 0..1, pan -1..1, quand?)
KC.son.cristal(force, pan)           // tintement clair de perle
KC.son.accord([midi…], duree)
```
Les chocs sont sonorisés d'eux-mêmes par l'événement `choc` ; la réverbération suit `KC.etat.recul`.

## 7. Gestes (C capte tout ; personne d'autre n'écoute les pointeurs sur le canevas)

`g = { type:'debut'|'bouge'|'fin'|'tap'|'pincer', x, y (px du canevas, origine bas gauche), dx, dy, echelle (pincer), doigts, id }`.
Tube : glisser = tourner, tap = secouer, pincer = zoom puis recul. Double tape = plein écran (C). Ailleurs : transmis à `geste(g)` du module de l'espace.
Éléments DOM propres à un module (tirettes, anneau) : permis, dans `#kc-couche`, classe `kc-chrome` pour s'effacer avec le reste.

## 8. D : orgue, nuit, lanterne, bain
`KC.bain = { init(gl), dessiner(dt, vue), geste(g) }` (`kc-bain.js`) : l'onglet « Bain » apparaît dès qu'il existe ; `espace:'bain'`, physique gelée, gestes transmis à `geste`, simulation avancée dans `dessiner`. Tout autre point d'accroche : le demander à C.
`KC.orgue = { init, pas(dt), ouvrir(), fermer(), ouvert }` ; `KC.nuit = { init, pas(dt), actif, demarrer(mouvement 0..4), arreter(), MOUVEMENTS:[{nom,duree}], dessiner?(dt) }`. La nuit pilote par `KC.regler`, `KC.recul.viser`, `KC.son.*`. Lanterne : `KC.nef.dessiner` avec `KC.etat.espace === 'lanterne'` (B la dessine, D la joue via `KC.lumiere`).

La lunette de laiton (DOM, C) reste pleine jusqu'à `recul` 0,16 puis fond jusqu'à 0,44 (B : ouverture de la découpe ronde sur la même plage).
Messages courts à l’écran : `KC.interface.toast(texte)`. Le bouton « Orgue » apparaît dès que `KC.orgue` existe, l’onglet « Écorché » dès que `KC.ecorche` existe, « Néon » dès que `KC.neon` existe.

## 9. Images (générées, prêtes ; converties par C en WebP, originaux intacts)
Accès : `KC.image(nom)` → `Promise<HTMLImageElement|null>` (ou l'URL data `KC.images[nom]`, fichier `kc-images.js`). Toujours garder un repli procédural.

| nom | contenu | taille | pour |
|---|---|---|---|
| `kc-planche-artisan` | 24 objets, grille 6×4, **fond détouré (alpha)** ; `KC.planche = [{ nom, x, y, w, h }]` en pixels de l'image | voir `KC.planche` | A (charges du tiroir ; contour de collision tiré de l'alpha) |
| `kc-verre-coule` | verre coulé, niveaux de gris, raccordable | 1024² | A, B (épaisseur, normale) |
| `kc-pierre-calcaire` | pierre blonde, raccordable | 1024² | B |
| `kc-dallage` | dallage usé vu de dessus, raccordable | 1024² | B |
| `kc-fond-choeur` | chœur dans la pénombre | 1536×1024 | B |
| `kc-laiton` , `kc-cuir` | les deux moitiés (laiton gravé, cuir grainé) | 576×768 | C (habillage), B si besoin |

## 10. Règles
Dépôt public : ni nom d'outil ou de modèle d'IA, ni prénom. Textes en français, tutoiement. `node construire.mjs` doit passer sans `--souple` avant de rendre.
Essais : `window.__kc` expose `KC` ; `?nue` dans l'adresse coupe la promenade (captures reproductibles).
