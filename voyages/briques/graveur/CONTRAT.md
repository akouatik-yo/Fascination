# Le Graveur à deux mains — contrat (tranche en cas de désaccord)

Une seule globale : `GV`. Chaque fichier commence par `const GV = (globalThis.GV = globalThis.GV || {});` dans une IIFE (les fonctions pures tournent aussi sous Node). Scripts classiques, pas de module ES.

## 1. Fichiers et ordre de chargement (noms fixés ; tout fichier en plus : le signaler dans le compte rendu)

| Ordre | Fichier | Lot | Pose |
|---|---|---|---|
| 0 | `../socle/{garde-gl,veille,retour,exporter}.js`, `../ecrin/ecrin.js`, `../coffre/coffre.js`, `../son/sortie.js`, `../qualite/qualite.js`, `../gl/gl.js`, `../tirage/tirage.js`, `../regie/etats.js`, `../voyage/voyage.js` | briques | `SOCLE ECRIN COFFRE SORTIE_AUDIO QUALITE VGL TIRAGE` |
| 1 | `gv-noyau.js` | C | `GV.noyau`, `GV.bancs = {}` |
| 2 | `gv-cinematique.js` | A | `GV.cine` (pur, sans DOM) |
| 3 | `gv-reglages.js` | C | `GV.reglages` (données) |
| 4 | `gv-trait.js`, `gv-papier.js` | B | `GV.trait`, `GV.papier` |
| 5 | `gv-matieres.js`, `gv-camera.js`, `gv-machines.js`, `gv-machines-pendules.js`, `gv-machines-compas.js`, `gv-machines-fils.js` | A | `GV.matieres GV.camera GV.machines`, `GV.bancs.pendules/compas/fils` |
| 6 | `gv-cuivre.js`, `gv-presse.js`, `gv-cuivre-banc.js` | B | `GV.cuivre GV.presse`, `GV.bancs.cuivre` |
| 7 | `gv-son.js`, `gv-carnet.js`, `gv-deux.js`, `gv-comparer.js`, `gv-bal.js`, `gv-interface.js` | C | `GV.son GV.carnet GV.deux GV.comparer GV.bal GV.interface` |

`index.html` (C) les charge tous ; un banc absent est remplacé par un bouchon. `construire.mjs` (C) fabrique la page autonome `graveur.html`. **En `file://`, une image chargée par son adresse « salit » le canvas et WebGL la refuse** : `index.html` doit tenir sans les images (repli calculé) ; la page autonome les porte en `data:`. Images : `images/` (WebP), à charger par `GV.noyau.image('nom.webp')` (la page autonome les embarque : `GV.IMAGES['nom.webp']` et `GV.images['nom']`).

## 2. Repères et unités (ceux de `gv-cinematique.js`, qui fait foi)

- Papier en **millimètres**, origine au **centre de la feuille**, `x` vers la droite, `y` vers le **HAUT** de la feuille (le fond de la table). En 3D : `x → droite`, `y → le fond`, `z → le haut`. Sur un canvas ou en SVG : `py = centre − y·échelle`.
- Feuille : **240 × 240 mm**. Un dessin réussi tient dans **±108 mm**.
- Temps en secondes **simulées**.

## 3. L'œuvre (objet central)

```js
{ id, machine: 'pendules'|'compas'|'train'|'fils', nom, date,
  parametres: {},       // ceux de GV.cine (§4) : ils suffisent à RECALCULER points à l'identique
  depart: {},           // facultatif (état de l'interface du banc, hors cinématique)
  points: Float32Array, // 4 par point : x, y (mm), pression 0..1, t (s). pression 0 = plume levée : le trait ne relie pas ce point au suivant
  couches: [{ i0, couleur, largeur }],  // facultatif : à partir du point i0, un autre outil
  jusqua,               // facultatif : œuvre arrêtée à cet instant (s)
  outil:   { largeur: 0.35 /*mm*/, couleur: '#1d2a5a' },
  support: { rendu: 'ivoire'|'noir'|'filigrane'|'aquarelle'|'gravure', largeur: 240, hauteur: 240 } }
```
Noyau : `GV.noyau.oeuvre(o)` complète les défauts ; `GV.noyau.tracer(machine, parametres, jusqua?)` → `{points, couches}` ; `GV.noyau.recalculer(o)` remplit `o.points` ; `GV.noyau.emballer(o)` → JSON sans les points ; `GV.noyau.deballer(json)` → œuvre avec points ; `GV.noyau.vignette(o, taille)` → canvas ; `GV.noyau.svg(o)`.

## 4. Paramètres (mêmes clés pour la machine, les réglages, le carnet, le spectacle)

`GV.cine.tracer(machine, parametres, {duree, t0})` → points (voir l'en-tête de `gv-cinematique.js`, et `GV.cine.defaut(machine)` pour la liste des clés).

- **pendules** : `{f:[x,y,plateau] /*Hz, 0,55..1,75*/, a:[…] /*mm au sommet*/, p:[…] /*rad*/, d:[…] /*1/s*/, plateau: bool, lie: 'bielles'|'ideal', gestes: []}` + `duree` (s).
- **compas** : `{R, r, dehors, trou, angleTrou, depart /*tours*/, module, train: null|{a,b,inverse}, vitesse}`.
- **train** : `{a, b, c, module, ea, eb, pa, pb, la, lb, centre, vitesse}` (montré par le banc `compas`).
- **fils** : `{G: [[x,y],[x,y]], tambour, rapport: [1,1], depart: [x,y], gestes: [{t, l:[l1,l2], leve}]}`.

Deux clés en plus, lues par le noyau (pas par `GV.cine`) :
- `parametres.duree` : arrêt du tracé (s) ; absent : `GV.cine.duree(machine, parametres)`.
- `parametres.passes: [{…clés remplacées (trou, depart, angleTrou, r…), couleur?, largeur?, machine?, echelle?}]` : plusieurs dessins superposés sur la même feuille ; chaque passe = `{...parametres, ...passe}` ; le noyau les met bout à bout (un point levé entre deux) et remplit `couches`. Le banc qui anime une composition fait de même, passe après passe. Une passe d'une autre `machine` porte tous ses paramètres ; `echelle` = réduction au pantographe.
- `parametres.manivelles` (fils) : geste calculé à deux manivelles ; `GV.noyau.manivelles(parametres)` en fait des `gestes`. `parametres.prise` : un geste rangé en deux courbes (le carnet s'en occupe, `deballer` rend des `gestes`).

Réglages fournis : `GV.reglages.pendules`, `.compas`, `.train`, `.fils` = `[{id, nom, phrase, parametres, outil?, rendu?}]` (`rendu` : le support conseillé ; `outil.couleur` sinon celle du rendu).

Pour `fils`, `parametres` = la table au repos (on joue) et `exemple` = les mêmes avec un geste de démonstration calculé à deux manivelles (`manivelles` et `gestes` remplis, 60 valeurs par seconde).
`GV.reglages.intervalles`, `.lireAccord(parametres)` → `{id, desaccord /*%*/}`, `.accorder(parametres, id, desaccord)` → paramètres neufs ; `.ouverture` = `{banc, id, part}`.

## 5. Le tracé progressif (B fournit, A consomme)

```js
const tr = GV.trait.creer(gl, { taille: 2048|4096, support, outil });  // gl : le contexte WebGL2 du banc
tr.ajouter(points /*Float32Array, 4 par point : la SUITE de ce qui a déjà été ajouté*/, outil? );
tr.texture()      // WebGLTexture carrée : la feuille complète (papier + encre), opaque, couleurs d'affichage (sRGB)
tr.effacer();  tr.regler({ support?, outil? })  // regler(support) peut redessiner tout : tr garde les points
tr.photo(largeur) → Promise<canvas>;  tr.svg() → texte;  tr.detruire()
```
- Coordonnées de texture : `u = x/support.largeur + 0,5`, `v = 0,5 − y/support.hauteur` (v = 0 : haut de la feuille, première ligne de la texture).
- État GL : `creer/ajouter/texture/regler` peuvent changer programme, VAO, FBO, viewport, mélange, unités de texture ; ils ne supposent rien à l'entrée (ils coupent eux-mêmes DEPTH_TEST, CULL_FACE, SCISSOR) et rendent le FBO nul. **L'appelant réinstalle tout son état** avant de dessiner.
- Après perte de contexte, l'appelant recrée `tr` et rejoue ses points.
- En attendant B : `GV.noyau.traitSimple.creer(gl, opts)` a la même API (canvas 2D + envoi de texture). A écrit `(GV.trait || GV.noyau.traitSimple).creer(…)`.

## 6. Les bancs

```js
GV.bancs[id] = { id, nom, phrase, creer(hote, ctx) → instance }     // id : 'pendules' 'compas' 'fils' 'cuivre'
ctx = { qualite: { niveau: 'auto'|'haute'|'moyenne'|'eco', echelle: 1|0.75|0.5 }, reduit: bool,
        son /*§7, peut être null*/, noyau: GV.noyau,
        marges: { haut, bas, gauche, droite },     // px CSS couverts par la coquille : y cadrer la feuille hors marges
        evenement(nom, detail) }
```
Contrat commun : `taille(l, h, dpr)`, `image(t, dt)` (boucle unique de la coquille, jamais de rAF à soi), `regler(cle, v)`, `reglages()`, `prereglages()`, `appliquer(id)`, `etat()`, `restaurer(e)`, `actif(oui)`, `photo(largeur)`, `detruire()`.
En plus (toutes facultatives, la coquille teste leur présence) :
- `oeuvre()` → l'œuvre en cours (points jusqu'ici) ou `null` ; `charger(oeuvre, { fini?, part?, anime? })` : remet la machine dans cet état et (re)dessine (`fini` : dessin complet tout de suite ; `oeuvre.jusqua` : déjà dessiné jusque-là, la suite se dessine). Un banc qui ouvre de lui-même sur un dessin en cours (`oeuvre()` non nul après `creer`) est laissé tel quel. Le banc `cuivre` : `charger` = graver cette œuvre.
- `rendu(id)` ou le réglage `rendu` : change le support du dessin en cours sans le recommencer (les cinq pastilles d'encre de la coquille).
- `vues()` → `[{id, nom}]` (`'feuille' 'machine' 'dessous'`), `vue(id?)` → vue courante.
- `actions()` → `[{id, nom, icone, actif?, principal?}]` : les gestes-boutons à portée de doigt (6 au plus : pause, lancer, plume, bloquer, manivelle, vitesse…), `agir(id)`. `icone` : texte SVG `<svg viewBox="0 0 24 24">…` au trait `currentColor`, ou rien.
- `reglages()` → `[{cle, nom, type:'curseur'|'choix'|'bascule', min, max, pas, valeur, unite, options:[{id, nom}], groupe, aide?}]`. La coquille rappelle `reglages()` après chaque `regler` ou `appliquer`.
- `prereglages()` : tirés de `GV.reglages[id]` (C ; le banc `compas` ajoute ceux de `train`) ; `appliquer(id)` met la machine sur `parametres` (et le support sur `rendu`) puis recommence une feuille.

**Accord (banc `pendules`)** : `reglages()` contient `{cle:'intervalle', type:'choix', options: GV.reglages.intervalles}` et `{cle:'desaccord', type:'curseur', min:-1.5, max:1.5, pas:0.01, unite:'%'}` ; `regler` applique `GV.reglages.accorder` et reprend une feuille. La coquille leur donne une présentation à part (pastilles d'intervalles, molette fine).

**Ouverture** (choix du commanditaire) : la coquille ouvre sur `pendules`, réglage `GV.reglages.ouverture`, puis appelle `charger(oeuvre, {part: 0.3, anime: true})` : la machine est déjà en plein tracé (les `part` premiers sont dessinés d'un coup, la suite se dessine sous les yeux) ; sans doigt, la caméra glisse lentement entre les pendules et la feuille (A) ; un doigt sur un poids, on prend la main. Lumière de fin de jour venue d'une fenêtre ; trait au départ : encre sur ivoire. **Pas de jeux** (ni missions, ni défi, ni devinette de réglage).

Événements (`ctx.evenement`) : `'etat'` (réglages ou actions ont changé : la coquille les relit), `'oeuvre'` (`detail` = œuvre terminée : la coquille propose le carnet), `'dire'` (`detail` = phrase courte à afficher), `'graver'` (`detail` = œuvre : passer au cuivre).

Gestes : pointer events sur `hote`, multitouch (un pointeur = une main), `pointercancel`, `touch-action:none`. Ne pas placer de cible dans les marges.

## 7. Son (C ; le banc n'attend rien)
`ctx.son?.coup(type, force 0..1, {hauteur?, pan?})` : `'dent' 'corde' 'butee' 'poids' 'tampon' 'roue' 'papier'` ; `ctx.son?.frotter(type, force 0..1, pan?)` à appeler à chaque image tant que ça frotte : `'plume' 'balancier' 'essuyage' 'presse' 'manivelle'`.

## 8. Page seule de chaque banc
`banc-<id>.html` = les scripts utiles puis `GV.noyau.seul('<id>')` : hôte plein écran, boucle, rotation, garde, et un petit panneau (actions, vues, préréglages, réglages). `window.__gv` = `{ inst, ctx, boucle }` pour les contrôles.

## 9. Les deux mains (banc `fils`, et tout banc à deux commandes)

```js
instance.mains = {
  noms: ['Main gauche', 'Main droite'],
  lire() → [v0, v1],      // position des deux commandes maintenant (mm de corde, ou angle de manivelle en mm/tours : une grandeur continue)
  poser(k, v),            // mène la commande k vers v comme le ferait un doigt ; appelé à chaque image pendant le rejeu et le bal ; ignoré si un doigt la tient
  tenue(k) → bool,        // un doigt la tient : le rejeu la lui laisse
  arreterDemo?(),         // cesse toute démonstration propre au banc
}
```
La coquille enregistre `lire()` 30 fois par seconde, rejoue en boucle un passage choisi avec `poser`, à la vitesse demandée : le banc n'a rien d'autre à faire. L'œuvre que rend `oeuvre()` contient les `gestes` réellement exécutés. `appliquer(montage)` peut lancer le geste de démonstration (`GV.reglages.trouver('fils', id).exemple.gestes`) ; un doigt sur une poignée le reprend.

## 10. La coquille : ce qu'elle montre
Au repos, l'image seule et un bouton discret ; au premier toucher, une rangée d'au plus trois actions nommées et les onglets ; tout s'efface après 4 s. La rangée prend `pause` et `nouvelle` (ou `neuf`) de `actions()`, plus « Garder » ; **les autres actions, les vues, les encres, les réglages et les dessins sont dans le panneau « Machine »**. Banc `cuivre` : ses trois premières actions (la `principal` d'abord). `marges` : ce que couvre la coquille quand elle est là.
