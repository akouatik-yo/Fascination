# La Note qu'on peut ramasser — CONTRAT (tranche en cas de désaccord)

Dossier `voyages/briques/cymatique/`, préfixe `cy-`, globale unique `CY`. Scripts classiques en IIFE :
`(function () { 'use strict'; const CY = (window.CY = window.CY || {}); CY.bancs = CY.bancs || {}; … })();`

## 0. Choix qui priment (22/12)
1. Ouverture : **la plaque**, une figure en train de se former, **or sur ardoise**.
2. **Même note partout, transposée par octaves exactes** dans la plage de chaque instrument, et on le dit (« 3 octaves plus bas »). Jamais caché.
3. Son **muet à l'ouverture**, doux et rond au premier toucher d'un instrument, s'éteint seul après quelques secondes sans geste ; la vibration continue.
4. Micro (sur demande, rien d'enregistré, arrêt immédiat) et musique de l'appareil : sources à plusieurs composantes.
5. **Aucun jeu.** L'empreinte ramassée, le carnet, la console et le spectacle restent.

### La transposition (tous les bancs)
```js
instance.plage = { min, max };              // Hz : là où l'instrument répond bien ; max ≥ 2·min. Sans `plage` : la note telle quelle.
                                            // Elle peut être vivante (registre de l'eau) : la relire à chaque usage.
const n = ctx.noyau.pour(instance.plage);   // à lire pour la physique, à la place de CY.note
// n = { freq, origine, octaves, amplitude, phase, phaseVue, active, composantes: [{ id, freq, origine, octaves, amplitude, phase }] }
```
Règle : le plus petit nombre d'octaves qui amène la fréquence dans la plage (`CY.octaves(f, plage)`, `CY.mention(k)` → « 3 octaves plus bas »).
**La mention est affichée par la coquille** (et par `CY.seul`), pas par le banc. `resonances()`, `reponse(f)` et `noteInitiale()` sont en
Hz **de l'instrument** (après transposition) ; la coquille les ramène sur la molette.

## 1. Fichiers et chargement
- Un banc = `cy-<id>.js` (plus des annexes `cy-<id>-*.js`, `cy-grains.js`, `cy-metal.js`) et `banc-<id>.html`.
- **`banc-<id>.html` est la liste de référence** : ses balises `<script src="…">`, dans l'ordre, disent ce que le banc charge.
  `construire.mjs` les reprend dans `index.html` (entre `<!-- bancs -->` et `<!-- /bancs -->`) et dans la version autonome.
  Ne rien écrire d'exécutable dans `banc-<id>.html` hormis le lancement : personne d'autre n'a à toucher `index.html`.
- Styles d'un banc : posés par son script (`style` en ligne ou `<style>` injecté), classes préfixées `cy-<id>-`.
- Images : WebP dans `images/`, embarquées en `data:` dans un fichier `cy-<id>-images.js` (`CY.images['nom']`). Aucune requête réseau, marche en `file://`.
- Briques permises telles quelles : `../socle/*`, `../gl/gl.js`, `../tirage/tirage.js`, etc.

Page d'un banc (à recopier, `cy-noyau.js` fournit tout le lancement) :
```html
<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Banc plaque</title><body>
<script src="../socle/garde-gl.js"></script>
<script src="cy-noyau.js"></script>
<script src="../son/sortie.js"></script>
<script src="cy-son.js"></script>
<!-- ici les scripts du banc -->
<script src="cy-plaque.js"></script>
<script>CY.seul('plaque');</script>
```
`CY.seul(id)` : `<div>` plein écran, boucle unique, molette sommaire (curseur de fréquence logarithmique, amplitude, marche/arrêt,
préréglages et réglages du banc dans un tiroir), son au premier toucher. Essais : `banc-x.html?manuel` ne lance pas de boucle ;
`__cy.avancer(secondes, pas = 1/60)` avance à pas fixes (dessine la dernière image seulement), `__cy.instance`, `__cy.noyau`.
`?f=440&a=0.7` fixe la note de départ.

## 2. Enregistrement d'un banc
```js
CY.bancs.plaque = { id: 'plaque', nom: 'La plaque', phrase: 'Le sable dessine la note.', creer(hote, ctx) { … return instance; } };
```
`creer` est synchrone (un calcul long se fait ensuite, par tranches dans `image` ou dans un Worker en `blob:`).
`hote` : `<div>` positionné, vide ; le banc y met son canvas (un seul contexte WebGL par banc) et ses gestes.

`ctx` :
| champ | contenu |
|---|---|
| `noyau` | voir §4 |
| `son` | voir §6 |
| `qualite` | `{ niveau: 'eco'\|'normal'\|'beau', index: 0..2, echelle }` (objet vivant ; la coquille rappelle `taille` quand il change) |
| `reduit` | `true` si mouvement réduit demandé : ralentir, adoucir |
| `compact` | `true` dans la salle de concert (petite case) : détails et coût réduits, pas de loupe ni d'encarts |
| `marges` | `{ haut, bas, gauche, droite }` en px CSS : zones que l'interface recouvre quand elle est visible. Le fond et la matière vont jusqu'aux bords ; le **sujet** se centre dans la zone libre. Relire à chaque `taille`. |

## 3. Instance
```js
taille(l, h, dpr)     // l, h : px CSS de hote (≥ 160) ; dpr : déjà multiplié par l'échelle de qualité et plafonné à 2.
                      // canvas.width = round(l*dpr). Le banc borne lui-même son nombre de pixels.
image(t, dt)          // t : secondes (horloge du noyau, ne tourne que visible) ; dt ∈ [0, 0.05]. JAMAIS de rAF ni de setInterval à soi.
reglages()            // → [{ cle, nom, type, min, max, pas, valeur, unite, options, groupe, acces }]
                      //    type : 'curseur' | 'choix' (options : [{ id, nom }]) | 'bascule' | 'action' (bouton : regler(cle, true))
                      //    acces: 'direct' → bouton toujours à portée dans la barre du banc (outil, vue, loupe) : 4 au plus ;
                      //    un 'choix' direct s'affiche en pastilles. Le reste va dans le tiroir « Réglages ».
regler(cle, valeur)
prereglages()         // → [{ id, nom, phrase, vignette? }] (vignette : data: ou canvas, facultatif)
appliquer(id)         // transition continue : pas de saut ni de grain téléporté
etat()                // → JSON { v: 1, … } (tableaux typés en base64 : CY.b64(tab) / CY.deB64(txt, Float32Array))
restaurer(e)          // restaurer(etat()) redonne la même chose ; ignorer les champs inconnus, tolérer les manquants
actif(oui)            // false : plus aucun calcul ni minuterie ; true : reprise sans saut
photo(largeur)        // → Promise<canvas> de la scène seule (lire le canvas dans la même tâche que le dessin)
detruire()
```
Facultatifs (l'interface s'en sert s'ils existent) :
```js
noteInitiale()        // Hz : la note sur laquelle ouvrir (une belle figure) ; la coquille ne l'emploie que pour le premier banc affiché
resonances()          // → [{ freq, force /*0..1*/, nom? }] : crans doux de la molette, calculés par le banc.
                      //    Quand la géométrie ou le remplissage change, ou quand un calcul différé des modes se termine :
                      //    noyau.emettre('resonances', { banc: id }) (la coquille ne les relit pas d'elle-même)
reponse(f)            // → 0..1, amplitude de la réponse à un son pur de fréquence f (courbe de résonance)
mesures()             // → [{ nom, valeur, unite }] (2 à 4, lisibles : « mode (3,1) », « 2 nœuds »)
empreinte()           // → { texte } : la matière dite sur la planche (sinon lue dans les réglages 'forme', 'matiere', 'poudre'…)
ramassable(x, y)      // → false là où un doigt immobile sert déjà au banc (bouton à tirer, verseur…) : pas d'appui long
cadre()               // → { x, y, l, h } en px CSS : le cadrage de la planche (sinon la zone libre)
```
Les gestes sont gérés par le banc sur `hote` (pointer events, plusieurs doigts, `pointercancel`, `touch-action:none` déjà posé).
La coquille efface d'elle-même l'interface pendant un glissé ; le banc n'a rien à faire. Aucun texte permanent sur la matière
(une étiquette brève près du doigt est permise, en `pointer-events:none`).

**Anciennes empreintes** : `restaurer(etat)` accepte toutes les formes d'état déjà écrites (grains sur 16 bits comme sur
12 bits). Le carnet ne lit pas l'état : il le serre (gzip) et le rend tel quel.

**Gestes rejoués** (console) : la coquille renvoie au banc des `PointerEvent` de synthèse (`isTrusted === false`), aux mêmes
positions relatives. `setPointerCapture` peut lever une erreur sur ceux-là : l'entourer d'un `try`.

**Appui long** (750 ms sans bouger) sur la matière : la coquille envoie au banc un `pointercancel` pour ce doigt, puis recueille
l'empreinte (`etat()` puis `photo()`, au même instant). `restaurer(etat)` doit redonner la figure, grains compris.

**Concert** : les mêmes instances sont placées dans la salle ; `ctx.compact` et `ctx.marges` changent avant chaque `taille`
(à relire à chaque fois, pas seulement dans `creer`). Seul l'instrument rapproché est en pleine finesse ; les autres reçoivent
`image` à tour de rôle avec un `dt` cumulé (≤ 0,05).

## 3 bis. La salle du concert
Le concert est **une seule pièce** : la coquille peint la table de noyer, le mur, la lumière, la lueur du feu et la vague
qui porte la note ; les instruments y sont **posés, détourés**. Pour chaque banc :

1. **`ctx.detoure === true`** (relu à chaque `taille`, comme `compact`) : **fond transparent**. Ni table ni mur : seulement
   l'instrument, son contenu et son ombre, alpha **prémultiplié** (rouge, vert, bleu ≤ alpha ; la lueur d'un halo
   s'éteint avant les bords du canvas, sinon un rectangle se devine). Le canvas est créé avec `alpha: true` ; hors salle,
   alpha = 1. Un verre garde une alpha faible là où il est transparent.
2. **`ctx.lumiere`** (objet vivant en salle, à lire à chaque image) : `{ couleur: [r, v, b] /* linéaire */, dir: [x, y, z]
   /* vers la source */, force }` : la lampe de la salle teintée par le feu, qui vacille avec lui.
3. **`instance.emprise()`** → le contour visible, en px CSS de `hote`, après le dernier `taille` :
   `[{ forme: 'poly', points: [[x, y], …] } | { forme: 'ellipse', cx, cy, rx, ry }]` (ombres, noms, arrivée de la vague).
Vues en salle : la plaque de côté, la cuve en oblique, les verres de face.

**La note voyage** : en salle, `noyau.pour(plage)` rend à chaque instrument la note avec un léger retard (le temps que la
vague arrive). Lire la note par `noyau.pour`, jamais par `CY.note`, sinon l'instrument répond avant la vague.

## 4. Le noyau et la note commune
`ctx.noyau` (= `CY.noyau`) ; la note est `noyau.note` (= `CY.note`), objet **vivant, en lecture seule** pour les bancs :
```js
CY.note = {
  freq,          // Hz, de la composante dominante (glissée en douceur), 20..2500
  amplitude,     // 0..1, excitation virtuelle de la composante dominante (0 quand tout est arrêté, avec rampe)
  phase,         // radians, 2π∫freq·dt (utile aux basses fréquences seulement)
  phaseVue,      // radians, phase de ralenti visuel commune (≈ 0,8 Hz ; 0,3 Hz si mouvement réduit) : les quatre bancs respirent ensemble
  composantes,   // [{ freq, amplitude, phase, id }] : toutes les sinusoïdes en cours (≥ 1 dès que amplitude > 0), dominante en tête, 8 au plus
  sources,       // [{ id, freq, amplitude, timbre }] : qui joue ('molette', 'verre-2', 'micro'…)
  active         // la molette est-elle en marche
};
```
- Quand une autre source que la molette joue (verre, micro, séquence), **la molette s'efface** puis revient : toutes les scènes reçoivent la même note.
- Réponse **linéaire** (plaque, tube, verre) : sommer sur `composantes`. Faraday (non linéaire) : la dominante, ou deux.
- L'amortissement, l'inertie, la montée et la décroissance de la réponse sont l'affaire de chaque banc (chacun son modèle).
- Le volume audio n'intervient **jamais** ici.
- Pas de transposition cachée : si un banc transpose la note pour sa physique, c'est un réglage nommé et affiché.

API :
```js
noyau.regler({ freq?, amplitude?, active? })       // la molette (l'interface s'en sert ; un banc peut le faire sur un geste explicite)
noyau.source(id, { freq, amplitude, timbre? })     // ajoute / met à jour une source (ex. bord de verre frotté) ; timbre : 'pur' | 'verre' | 'doux'
noyau.retirer(id, tau = 0.4)                       // la source décroît puis disparaît
noyau.sur(nom, fn) → désabonnement ; noyau.emettre(nom, donnees)
```
**Geste signature** : le verre frotté appelle `noyau.source('verre-<n>', { freq: sa hauteur, amplitude, timbre: 'verre' })` à chaque image
tant que ça frotte, puis `retirer('verre-<n>', τ_du_verre)`. La plus forte source devient la dominante : toutes les scènes la reçoivent.

## 5. Événements
| nom | données | émis par |
|---|---|---|
| `note` | `{ freq, active }` (changement notable) | noyau |
| `toucher` | premier geste de la visite | noyau |
| `geste` | doigt sur un instrument ou sur la molette (répété tant qu'il bouge) : le son s'éveille | coquille (rien à faire côté banc) |
| `frappe` | `{ banc, force 0..1, partiels: [{ freq, amplitude 0..1, tau s }] /* ≤ 12, calculés par la plaque au point frappé */ }` | banc |
| `verse` / `balaie` | `{ banc, intensite 0..1 }` à chaque image où ça dure | banc |
| `frottement` | `{ banc, intensite 0..1, freq }` idem | banc |
| `eau` | `{ banc, intensite 0..1 }` (doigt, goutte) | banc |
| `resonances` / `reglages` | `{ banc }` : relire `resonances()` / `reglages()` | banc |
| `message` | `{ texte }` : bulle brève | banc |

## 6. Son
**Les bancs ne synthétisent pas la note** : `cy-son.js` joue `CY.note` (non transposée) et réagit aux événements du §5. Muet à l'ouverture,
doux au premier geste sur un instrument, puis s'éteint seul après environ 7 s sans geste : la vibration simulée, elle, continue.
Pour un son propre à un banc : `ctx.son.quandPret((contexte, entree) => { … brancher sur entree … })`. `ctx.son.muet`.
Sans `cy-son.js`, `ctx.son` est un objet muet : ne rien supposer.

## 7. Règles de vie
- Rien ne calcule quand la scène est cachée. Perte de contexte : `SOCLE.gardeGL` (tout recréer, garder l'état CPU).
- Budgets : un banc seul vise 60 i/s sur tablette moyenne ; en `compact`, moins de 4 ms.
- Ralenti visuel : partir de `note.phaseVue`, jamais de `sin(2π·freq·t)` (repliement).
- Texte : français, tutoiement, court, sans jargon inexpliqué. Aucun prénom, aucun nom d'outil.
