# L'Aquarium des lois minuscules : contrat

Une page, une seule globale `LO`, des scripts classiques `lo-*.js`, WebGL 2.
En cas de désaccord entre ce fichier et un brief, ce fichier tranche. Un besoin non couvert : ajoute une méthode, ne change pas le sens d'une méthode existante, et dis-le dans ton compte rendu.

## 1. Fichiers et chargement

- La coquille n'affiche qu'au plus trois actions (Couvercle, Copier, Pause). `outils()` n'apparaît qu'avec « Dessiner » : mets en PREMIER l'outil qui ne dessine pas (main, regarder), la coquille y revient avec « Fini ».
- `lo-noyau.js` est chargé en premier : il crée `LO`, `LO.noyau`, `LO.moteurs`, `LO.matieres`, `LO.bancs`, `LO.seul`.
- **Au chargement, un fichier ne dépend que de `lo-noyau.js`** (et du socle). Tout usage d'un autre fichier se fait à l'intérieur d'une fonction (au `creer`). L'assembleur prend tous les `lo-*.js` sans qu'on les lui déclare (dans l'ordre de ta page `banc-<id>.html`, puis les autres), ainsi que les briques `../…js` que cette page charge.
- Chaque fichier s'entoure d'une fonction : `(function (LO) { 'use strict'; … })(window.LO);`
- Page d'un banc seul (`banc-menagerie.html`, `banc-jardin.html`, `banc-damier.html`, `banc-destins.html`) :

```html
<!doctype html><html lang="fr"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="../socle/polices.css"><link rel="stylesheet" href="lois.css">
<body>
<script src="../socle/garde-gl.js"></script><script src="../socle/veille.js"></script>
<script src="lo-noyau.js"></script><!-- puis tes lo-*.js -->
<script>LO.seul('menagerie');</script>
```
`LO.seul(id)` crée l'hôte plein écran, la boucle, un `ctx` complet et une petite barre générique (pause, pas, réglages, préréglages, outils). Elle pose `window.__lo = { instance, ctx }` pour les essais.

## 2. Conventions communes

- **Cellules** : `(x, y)`, x vers la droite, y vers le **bas**, `(0,0)` en haut à gauche. Tableaux ligne par ligne : `v[y*l + x]`. Dans les textures d'état, **la ligne de texels 0 est y = 0** (la matière retourne l'image au dessin).
- **Temps** : une génération = un appel logique à `pas(1)`. Mise à jour synchrone, à pas fixe. La cadence d'affichage ne change jamais le calcul (en accéléré, toutes les générations sont calculées).
- **Déterminisme** : aucun `Math.random` ni horloge dans la simulation ; les tirages viennent de `LO.noyau.alea(graine)`. Deux moteurs de même état, sur le même appareil, restent identiques au bit près après n'importe quel nombre de pas, même si leurs appels sont entrelacés.
- **Aucun effet de rendu n'écrit dans l'état.** Aucune réapparition cachée.
- **Contexte GL partagé** : les destins font vivre deux moteurs et deux matières dans le même contexte. Chaque méthode pose donc tout l'état GL dont elle a besoin (programme, VAO, framebuffer, viewport, textures, mélange) et laisse `BLEND`, `SCISSOR_TEST` et `DEPTH_TEST` désactivés. Rien ne suppose que le contexte n'appartient qu'à soi. `LO.noyau.vgl(gl)` rend l'enveloppe `VGL` de ce contexte si tu veux l'employer (charger `../gl/gl.js`).
- **Bord** : `'tore'` par défaut, `'mort'` en option (réglage `bord`).

## 3. Moteur (la simulation seule, sans dessin ni DOM)

```js
LO.moteurs[type] = { type, creer(gl, options) → m }   // types : 'lenia', 'automate' (B/S et Generations), 'wireworld'
                                                      // options : { l, h, … lois initiales } ; toutes facultatives
m.type  m.l  m.h
m.generation                 // entier ≥ 0
m.dt                         // durée simulée d'une génération (1 pour les automates)
m.pas(n = 1)                 // n générations exactes, synchrone, aucun rendu
m.lire(x = 0, y = 0, l = m.l, h = m.h) → TypedArray   // valeurs d'état : Float32Array 0..1 (lenia), Uint8Array (états discrets)
m.ecrire(x, y, l, h, valeurs)                        // remplace, sans mélange ni arrondi autre que la précision du moteur
m.regler(cle, v)  m.reglages()                       // LES LOIS seulement : mu, sigma, R, dt, regle ('B3/S23/C3'), bord
m.instantane() → i           // { type, l, h, generation, lois:{…}, donnees: TypedArray } : copie indépendante, en mémoire
m.revenir(i)                 // exact ; accepte l'instantané d'un AUTRE moteur du même type : c'est LA copie exacte
m.etat() → objet JSON        // { type, l, h, generation, lois:{…}, donnees: LO.noyau.coder(typedArray) }
m.restaurer(e)               // restaurer(etat()) redonne la même chose, puis la même suite
m.texture() → { tex, echelle }   // texture courante : valeur = texel.r × echelle ; NEAREST ; lisible par sampler2D (pas d'entiers)
m.masse() → nombre           // lenia : somme du champ ; discrets : cellules à l'état 1
m.loi() → objet              // pour le couvercle, voir 6
m.verite(x, y) → objet       // « la vérité d'une cellule », voir 7
m.detruire()
```
`lire(x, y, 1, 1)` doit rester assez rapide pour un toucher. Les états à précision : la précision des textures (16 ou 32 bits) est au choix du moteur, mais `lire → ecrire → lire` rend les mêmes valeurs.

## 4. Matière (le dessin seul, ne fait que lire le moteur)

```js
LO.matieres[type] = { styles: [{ id, nom }], creer(gl) → r }
r.dessiner(m, { cible: framebuffer|null, vue: [x, y, l, h], centre: [cx, cy], zoom, style, t, dt })
r.detruire()
```
`vue` est en pixels du framebuffer (convention `gl.viewport`, origine en bas à gauche) ; rien n'est dessiné hors d'elle. `centre` en cellules (le coin haut gauche de la cellule (0,0) est le point (0,0)), `zoom` en pixels du framebuffer par cellule. Au-delà de la grille : le tore se répète. Une instance de matière par cuve (elle garde ses traînées, son plancton) ; si ses tampons dépendent de la taille, elle les ajuste d'après `vue`.

## 5. Banc (une expérience)

```js
LO.bancs[id] = { id, nom, phrase, moteur: 'lenia', creer(hote, ctx) → instance }
// ids : 'menagerie', 'jardin', 'damier', 'destins'
```
`hote` : `<div>` plein écran, positionné. Le banc y met son canvas et gère ses gestes (pointer events, multitouch, `pointercancel`, `touch-action:none`). Il n'ajoute **ni bouton ni panneau** sur l'hôte : la coquille le fait d'après le contrat.

```js
instance.taille(l, h, dpr)        // px CSS ; appelé avant la première image et à chaque rotation
instance.image(t, dt)             // secondes ; boucle UNIQUE de la coquille (jamais de rAF à soi). Avance la simulation selon 'vitesse', puis dessine
instance.moteur                   // le moteur (section 3) ; lecture, vérité, historique, copie passent par lui
instance.pause(oui)  instance.enPause()  instance.avancer(n = 1)    // avancer marche en pause, et redessine à l'image suivante
instance.regler(cle, v)  instance.reglages()    // TOUT le banc, lois comprises (déléguées au moteur)
instance.prereglages() → [{ id, nom, phrase, vignette? }]           // vignette : data URL ou canvas ; départs calculés
instance.appliquer(id)
instance.etat() → { v: 1, banc: id, moteur: m.etat(), vue: { cx, cy, zoom }, style, vitesse, … }
instance.restaurer(e)             // accepte un état partiel, par exemple { moteur } seul
instance.actif(oui)               // sommeil : plus aucun calcul
instance.photo(largeur) → Promise<canvas>
instance.sonder(px, py) → { x, y } | null     // point de l'hôte (px CSS) → cellule
instance.ecran(x, y) → { px, py, cote }       // coin haut gauche de la cellule à l'écran et son côté en px CSS
instance.outils?() → [{ id, nom, icone: '<svg…>', actif }]   // pinceau, gomme, motif, main… : la coquille les affiche
instance.outil?(id)
instance.couvercle?(ouvert)       // facultatif : le couvercle s'ouvre ou se referme (les destins superposent alors leurs deux cuves)
instance.detruire()
```

**Réglages** : `[{ cle, nom, type:'curseur'|'choix'|'bascule', min, max, pas, valeur, unite, options:[{id,nom}], groupe }]`.
`groupe` : `'temps'` (`vitesse`, en générations par seconde), `'matiere'` (`style`), `'outil'` (`pinceau`, `densite`…), `'loi'` (montrés sous le couvercle : `mu`, `sigma`, `R`, `dt`, `regle`), `'avance'` (le reste).

**Feuilles** : une feuille ouverte par un toucher sur le monde n'est pas refermée par le clic qui suit (la coquille le retient).

**Image noire** : la coquille regarde les toiles (seulement celles qui viennent de dessiner, jamais sous une feuille) ; uniforme alors que `moteur.masse() > 0`, ou `image()` qui lève une erreur à répétition → vue de secours 2D tirée de `moteur.lire()` et `sonder()`.

**Perte de contexte** : le banc pose `SOCLE.gardeGL` sur son canvas et garde lui-même un instantané JS récent (au moins après chaque action) pour se reconstruire.

**Qualité** : la taille de la grille ne change pas toute seule en cours de partie (l'état serait modifié) ; seule la définition du dessin suit `ctx.qualite`.

## 6. `ctx` (fourni au banc par la coquille)

```js
ctx.qualite     // { niveau: 'eco'|'normal'|'beau', echelle: 0.6..1, ecouter(fn) → retirer }
ctx.son         // { jouer(genre, { force: 0..1, pan: -1..1, hauteur: 0..1 }) } : sans effet si le son est coupé
ctx.reduit      // mouvement réduit demandé
ctx.noyau       // LO.noyau
ctx.marges()    // { haut, bas } : px CSS couverts par l'interface ; le monde remplit tout, mais cadre l'essentiel entre les deux
ctx.emettre(type, detail)
    // 'action'   : la personne vient de modifier l'état (fin d'un trait, pose d'un motif) → point de contrôle
    // 'reglages' : la liste des réglages ou des outils a changé → la coquille la relit
    // 'geste'    : un geste commence (à émettre AVANT de modifier l'état, pour que le temps reste exact)
    // 'neuf'     : un autre monde a pris la place (départ, restaurer) → l'historique repart de zéro
ctx.toast(message)          ctx.feuille(titre, noeudDOM) → corps        ctx.fermerFeuille()
```
Une bibliothèque de motifs avec aperçus passe par un outil (`outils()`) qui ouvre `ctx.feuille`.

### Le couvercle : `m.loi()`
```js
{ type: 'lenia', R, dt, noyau: { n /* = 2R+1 */, valeurs: Float32Array(n*n) /* somme 1 */ }, mu, sigma,
  g(u) → -1..1 }                                   // la vraie fonction de croissance employée par le calcul
{ type: 'bs', regle: 'B3/S23', naissance: [3], survie: [2,3], etats: 2 }
{ type: 'wireworld' }
```

## 7. La vérité d'une cellule : `m.verite(x, y)`
```js
{ x, y, generation, valeur, prochain,      // prochain = ce que donnera pas(1) en (x,y) (lenia : à 1e-4 près)
  // automate, wireworld :
  voisins: [NO, N, NE, O, E, SO, S, SE], compte,
  // lenia :
  u, g, dt, contrib: { n, valeurs: Float32Array(n*n) /* poids × état voisin ; somme = u */ } }
```
La coquille ne recalcule rien : elle affiche ce que dit le moteur. Chaque vérification automatique (`verif-*.mjs`) compare `prochain` à `pas(1)`, et le moteur rapide à une référence directe en JS.

## 8. Historique, destins, carnet

- La coquille garde des points de contrôle (`m.instantane()`, mémoire bornée) : à chaque `'action'` et à intervalles réguliers. Remonter = `revenir` au point précédent puis `pas` jusqu'à la génération voulue : exact.
- **Copier l'aquarium** : la coquille passe `{ moteur, style, vue, naissance: true }` au banc `destins`, qui crée deux moteurs `LO.moteurs[e.moteur.type]` et deux matières `LO.matieres[...]` dans son contexte, puis change **un seul** réglage dans la copie. Un moteur et sa matière suffisent donc à entrer dans les destins.
- Le **carnet** enregistre `instance.etat()` (brique `coffre`) et une vignette tirée de `photo(320)`.

## 9. Ouverture et goûts (choix du commanditaire, ils priment)

- La page s'ouvre sur la ménagerie avec **une seule raie** translucide qui nage dans l'eau noire, interface presque absente. La coquille n'appelle rien : à la sortie de `creer`, le banc `menagerie` montre déjà cela (premier préréglage, id `raie`). Aucune autre créature, aucun texte du banc.
- Créatures de Lenia : **verre et gelée vivante**, translucides, relief et lueur douce (esprit des méduses d'Abysses). Style par défaut.
- Jeu de la vie (`jardin`) : **phosphorescence de nuit** avec traînée, accordée à l'eau noire. Style par défaut.
- **Aucun jeu** (ni score, ni défi, ni énigme). Destins, couvercle, greffon, carnet, circuits et spectacle restent.

## 10. `LO.noyau` (fourni)

```js
coder(ta) → { t: 'f32'|'u8'|'u16'|'u32', n, b64 }      decoder(o) → TypedArray
alea(graine) → () => 0..1                        // mulberry32
vgl(gl) → enveloppe VGL du contexte
toile(hote) → { canvas, tailler(l, h, dpr, echelle) → { w, h, k } }   // canvas plein hôte, budget de pixels
historique({ moteur, tous, octets })             // noter(action) geste() suivre() aller(gen, exact) bornes()
```
