# Le Tisserand du chaos : contrat

Une page, une seule globale `CH`, des scripts classiques `ch-*.js`, WebGL 2.
En cas de désaccord entre ce fichier et un brief, ce fichier tranche. Un besoin non couvert : ajoute une méthode, ne change pas le sens d'une méthode existante, et dis-le dans ton compte rendu.

## 1. Fichiers et chargement
- `ch-noyau.js` est chargé en premier : `CH`, `CH.noyau`, `CH.systemes`, `CH.matieres`, `CH.bancs`, `CH.seul`.
- Au chargement, un fichier ne dépend que de `ch-noyau.js` (et du socle). Tout usage d'un autre fichier se fait à l'intérieur d'une fonction (au `creer`).
- Chaque fichier : `(function (CH) { 'use strict'; … })(window.CH);`
- Propriétaires. A : `ch-systemes.js`, `ch-fils*.js`, `ch-voliere.js`, `ch-deuxfils.js`, `ch-dentelle.js`, leurs `banc-*.html`, `verif-chaos.mjs`. C : le reste.
- Page d'un banc seul :
```html
<!doctype html><html lang="fr"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="../socle/polices.css"><link rel="stylesheet" href="chaos.css">
<body>
<script src="../socle/garde-gl.js"></script><script src="../socle/veille.js"></script>
<script src="ch-noyau.js"></script><!-- puis tes ch-*.js -->
<script>CH.seul('deux-fils');</script>
```
`CH.seul(id)` : hôte plein écran, boucle, `ctx` complet, petite barre générique ; pose `window.__ch = { instance, ctx }`.

## 2. Ids des bancs
`deux-fils` (OUVERTURE), `voliere`, `traversees`, `dentelle`, `tailleur`, `turing`, `couplage`.

## 3. Banc (une expérience)
```js
CH.bancs[id] = { id, nom, phrase, creer(hote, ctx) → instance }
```
`hote` : `<div>` plein écran, positionné. Le banc y met ses canvas (classe `ch-toile`) et gère ses gestes (pointer events, multitouch, `pointercancel`, `touch-action:none`). Il n'ajoute NI bouton NI panneau : la coquille le fait. Il peut poser des textes non interactifs (`pointer-events:none`) et des tracés (courbe des deux fils, feuille à plat), placés ENTRE `ctx.marges().haut` et `.bas`.

```js
instance.taille(l, h, dpr)        // px CSS ; avant la première image et à chaque rotation
instance.image(t, dt)             // secondes ; boucle UNIQUE de la coquille (jamais de rAF à soi)
instance.pause(oui)  instance.enPause()  instance.recommencer?()
instance.regler(cle, v)  instance.reglages() → [{ cle, nom, type:'curseur'|'choix'|'bascule', min, max, pas, valeur, unite, options:[{id,nom}], groupe }]
instance.prereglages() → [{ id, nom, phrase, vignette? }]     instance.appliquer(id)
instance.etat() → JSON { v: 1, banc: id, … }                  instance.restaurer(e)   // accepte un état partiel
instance.actif(oui)               // sommeil : plus aucun calcul
instance.photo(largeur) → Promise<canvas>                     // sans interface
instance.outils?() → [{ id, nom, icone: '<svg…>', actif }]    instance.outil?(id)    // PREMIER outil = celui qui ne modifie rien
instance.actions?() → [{ id, nom, actif }]   instance.action?(id)   // boutons propres au banc (carte, jumelles…), montrés avec les commandes
instance.legende?() → { titre, texte }     // une ou deux phrases courtes sur ce qu'on voit (la coquille les montre)
instance.detruire()
```
Groupes de réglages : `'temps'` (vitesse), `'matiere'` (clé `matiere`), `'outil'` (pinceau…), `'loi'` (coefficients : panneau « Les règles »), `'avance'`.
Un visiteur arrive d'un autre banc : à la sortie de `creer` (et après `taille`), le banc est DÉJÀ beau (préchauffage calculé, pas un écran vide qui se remplit une minute).

## 4. `ctx` (fourni par la coquille)
```js
ctx.qualite     // { niveau: 'eco'|'normal'|'beau', echelle: 0.6..1, ecouter(fn) → retirer }
ctx.son         // jouer(genre, { force, pan, hauteur }) ; mesure(source, valeurs) : grandeurs calculées (vitesse, écart, traversée, activité) dont le son s'inspire. Sans effet si le son est coupé.
ctx.reduit      // mouvement réduit
ctx.noyau       // CH.noyau
ctx.marges()    // { haut, bas } px CSS couverts par l'interface : le monde remplit tout, l'essentiel est cadré entre les deux
ctx.emettre(type)   // 'action' (l'état a été modifié par la personne), 'reglages' (relire réglages/outils/légende), 'neuf'
ctx.toast(message)  ctx.feuille(titre, noeudDOM) → corps  ctx.fermerFeuille()
```

## 5. Systèmes continus (`ch-systemes.js`, écrit par A)
```js
CH.systemes[id] = {          // ids : lorenz, rossler, aizawa, thomas, halvorsen, dadras, + le septième
  id, nom, phrase,
  params: [{ cle, nom, min, max, pas, defaut }],
  centre: [x, y, z], rayon,  // boîte : l'attracteur tient dans la boule de ce centre et de ce rayon (unités du système)
  dt,                        // pas RK4 validé
  depart: [x, y, z],         // un point déjà SUR l'attracteur de préférence
  defauts() → p,             // { cle: valeur } ou Float64Array : ce que pas() accepte
  derivee(e, p, out) → out,  // e, out : tableaux de 3 nombres
  pas(e, dt = this.dt, p = défauts) → e    // UN pas RK4, en double précision, modifie e et le rend. Interface commune avec C.
}
```
`pas` ne crée aucun objet à chaque appel (C l'appelle des dizaines de milliers de fois par image).

## 6. Repère et caméra (dans `ch-noyau.js`, obligatoires pour tout volume)
`CH.noyau.monde(sys, e, out)` → point monde `((x-cx)/r, (z-cz)/r, -(y-cy)/r)` ; `systemeDe` fait l'inverse.
`CH.noyau.camera({ azimut, elevation, distance, cible, fov, aspect, decalage })` → `{ vp, oeil, droite, haut, avant, … }` ; `projeter(cam, p, l, h)`, `rayon(cam, px, py, l, h)`. `vec.{moins,croix,unit,scal}`.

## 7. Les fils (rendu, écrit par A ; employé par les traversées, le couplage et le défilé)
```js
const F = CH.fils.creer(gl, { fils: 64, points: 1024 })   // N fils indépendants, anneau de `points` sommets chacun
F.taille(w, h)                       // px du canvas
F.ajouter(i, mx, my, mz, v)          // sommet en coordonnées MONDE ; v ∈ 0..1 (vitesse normalisée → couleur)
F.couper(i)                          // le prochain point ne sera pas relié au précédent (réinitialisation)
F.vider()
F.dessiner(camera, { cible: null, matiere: 'soie'|'meduse'|'ecume'|'gravure'|'or', fond: true, exposition: 1, t })
      // peint fond + fils (accumulation HDR et courbe de tons comprises) dans `cible`, puis laisse BLEND et DEPTH_TEST désactivés :
      // l'appelant ajoute ensuite son plan et ses points par-dessus.
F.restaurer()                        // après perte de contexte
F.detruire()
CH.fils.matieres → [{ id, nom }]     // 'soie' d'abord (ouverture)
```
Ajouts de A (rien de ce qui précède ne change de sens) :
- Fichiers à charger dans la page d'un banc qui emploie les fils : `../tirage/tirage.js`, `../qualite/qualite.js`, `ch-systemes.js`, `ch-fils.js`, `ch-fils-matieres.js` (les quatre matières autres que la soie ; sans lui, tout se dessine en soie), `ch-fils-vue.js`.
- `points` est arrondi au multiple de 32 supérieur (`F.points`).
- `F.dessiner` accepte aussi, tous facultatifs : `long` (points montrés), `rayon` (grosseur, unités du monde ; 0.0012), `tolerance` (écart au vrai tracé en pixels, 0.4 ; plus grand = moins de sommets), `part` (0..1 : part des fils montrés), `foyer`, `ouverture` (flou de profondeur, 0 = net), `memoire: true` (caméra immobile : les tronçons déjà posés ne sont pas redessinés), `apparait` (0..1, fondu), `sol` (hauteur du sol de laque de l'or), `rangs` (voisins nés côte à côte ; seulement la volière).
- La matière `gravure` peint sur du papier CLAIR : ce que l'appelant ajoute par-dessus doit rester lisible sur ivoire.
- `F.habiller(i, { couleur, part, eclat, gros })`, `F.palette([4 couleurs])`, `F.tete(i, 0, 0)` → dernier point, `F.viser(camera)` → profondeur de mise au point.
- `systeme.vitesse(e, p)` → 0..1 (pour `v`), `systeme.sain(e)` → faux si l'état a divergé (couper le fil et repartir), `systeme.soie` → palette, `systeme.vue` → premiers cadrages.
- `CH.fils.regard(hote, ctx, systeme.vue)` : gestes, cadrage portrait et paysage mesuré sur la forme (`R.nuage(fn)`), voyages. `R.camera(dt)` rend une caméra du noyau (`projeter` et `rayon` marchent, même vue penchée : champ `roulis`).
- `CH.fils.juge()` : juge de fluidité (brique `qualite`) commun aux bancs de fils ; il ne règle que `part` et `tolerance`.
- `F.tranche(cam, { …, plan: [nx, ny, nz, hauteur], tranche: [bas, haut, éclat], fond, melange })` : les fils compris entre deux hauteurs au-dessus d'un plan, posés sur l'écran (`melange: 'ecran'` par-dessus ce qui est peint). `F.eclairer(feuille, o, cible)` : la lumière que les fils jettent sur une feuille.
- `systeme.glsl` : la dérivée écrite pour la carte graphique (relevé des traversées), vérifiée contre `derivee`.

### Traversées et couplage (`ch-traversees.js`, `ch-couplage.js`, `ch-nappe.js` : propriétaire A depuis le 22/12, 18 h)
- `CH.section` : `feuille` (`sens: 0` compte les deux sens), `sectionDe`, `SECTIONS`, `peintre`, `troupe` (`pas` accepte une liste de feuilles : `surPassage(k, s, t)`), `vueSur(normale, hauteur, tour, autres)` → la vue qui montre une feuille comme une table.
- `CH.nappe(gl)` : une étoffe de `ch-etoffes.js` posée en perspective dans un volume (fenêtre de matière à la finesse de l'écran, relief, lumière des fils, reflet, gouttes).
- Les deux bancs s'ouvrent en plein écran dans le volume ; `actions()` : « À plat », et pour le couplage « Sans le fil », « Respirer ». Pages : charger aussi `ch-fils-vue.js`, `ch-nappe.js`, `qualite.js`.
Contexte GL partagé : chaque méthode pose l'état GL dont elle a besoin. Contexte demandé par le banc : `{ alpha:false, antialias:false, preserveDrawingBuffer:false }`.

## 8. Couleurs et goûts (choix du commanditaire, ils priment)
- Ouverture : `deux-fils`, sans réglage : deux fils de Lorenz partent presque du même point, dessinent le papillon, puis se séparent.
- Soie lumineuse : fils très fins, couleurs selon la vitesse, fond de nuit `#03040a` (bleu-noir, jamais gris). Palette commune conseillée (lent → rapide) : `#2b3f9e` → `#2fb6c9` → `#f4e7c4` → `#ff8a4c`. Les deux fils : ambre `#ffb45a` et glacier `#6fd8ff`.
- Interface presque absente, tutoiement, textes courts sans jargon inexpliqué.
- AUCUN jeu (ni score, ni énigme).

## 9. `CH.noyau` (fourni)
`partage()` → une toile GL unique pour les bancs de C (tailleur, turing, traversées, couplage) : `{ gl, canvas, prendre(hote), tailler(l, h, dpr, echelle), garde({ perdu, restaure }) }`. Les bancs de A gardent leur toile.
`coder(ta)` / `decoder(o)` (f64, f32, u8, u16, u32) · `alea(graine)` (mulberry32) · `vgl(gl)` · `toile(hote, {budget, dprMax}) → { canvas, tailler(l, h, dpr, echelle) → { w, h, k } }` · `el`, `esc`, `nombre`, `panneau`, `departs` · `lumiere(hote)`.
