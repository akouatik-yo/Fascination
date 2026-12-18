# Le pilotage — notes (Abysses, étape P1, brique A2)

Deux briques **génériques**, sans dépendance, en scripts classiques (marchent en file://), sorties du module Abysses pour servir ailleurs
(Astéria : vol libre et suivi d'un astre ; Nimbus : vol dans les nuages ; les feux : caméra du bac à sable ; la future fusion).

| Fichier | Rôle | Taille |
|---|---|---|
| `manettes.js` | les manettes au pouce (global `MANETTES`) | 6 Ko |
| `suivi.js` | les gestes du doigt et la caméra de suivi (global `SUIVI`) | 9 Ko |
| `pilotage-banc.html` | banc d'essai : douze sphères, vol libre et suivi, les deux manettes | 8 Ko |

## `manettes.js`

```js
const m = MANETTES.creer({
  hote,                                   // élément qui reçoit les disques
  manettes: [{ id: 'pad0', etiquette: 'Dérive · Gaz' }, { id: 'pad1', etiquette: 'Cap · Prof.' }],
  sortie: [[0, 0], [0, 0]],               // remplis en place : sortie[j] = [x, y], −1 à 1, y vers le bas (comme l'écran)
  touches: new Set(),                     // facultatif : touches tenues (minuscules), pour un hôte qui les lit lui-même
  liste: ['w','a','s','d','z','q','r','x','arrowleft','arrowright'],     // touches prises en charge
  classe: 'pad', style: false,            // classe du disque ; style: false : l'hôte met en forme (défaut : feuille « mn- » injectée)
  zoneMorte: 0.065, puissance: 1.32, course: 0.34, surChange(j, x, y)
});
m.actif(on)  m.remettre()  m.touche(evenement, bas) → bool  m.detruire()  MANETTES.courbe(d, rayon, opts)  MANETTES.axesDuClavier(touches)
```

Un disque capture le pointeur (`setPointerCapture`), la pastille suit le doigt dans une course de 34 % du diamètre ; l'amplitude passe par la zone morte (6,5 % du rayon utile) puis la puissance 1,32. Tout revient à zéro quand le doigt se lève, quand la capture est perdue, quand la fenêtre perd le focus (`blur`) ou par `remettre()`. Le clavier : `touche(e, true|false)` ajoute ou retire la touche de l'ensemble `touches` et rend `true` si elle est prise en charge (à l'hôte d'appeler `preventDefault`). `axesDuClavier(touches)` donne la somme clavier prête à l'emploi (gauche : D − Q/A, S − W/Z ; droite : flèches gauche/droite, X − R).

Dans Abysses : `sortie = stick` et `touches = keys` (lus par `camUpdate`), classe `pad` ; la feuille de style reste celle du module (étiquettes à 11 px).

## `suivi.js`

**Les gestes** — `SUIVI.gestes(element, rappels)` :

| Rappel | Quand |
|---|---|
| `toucher(x, y)` | toucher bref (< 450 ms) sans mouvement |
| `appui(x, y)` | appui long (480 ms) sans mouvement |
| `glisser(dx, dy, { x, y, premier })` | glissé, filtré (filtre « 1 € » de Casiez, Roussel et Vogel, 2012 : 1,2 Hz, β 0,012) ; seuil de 9 px |
| `debutPincer()` → état · `pincer(rapport, { depart, debut })` | deux doigts ; rapport = distance de départ / distance actuelle |
| `molette(rapport)` | molette, `exp(deltaY × 0,0012)` |
| `fin()` | plus aucun doigt |

Rend `{ annuler(), detruire(), doigts }`. Le menu contextuel du hublot est supprimé.

**La caméra de suivi** — `SUIVI.camera({ distMin, distMax, distAller, distProche, raideur, amorti })` : `suivre(cible, depuis)`, `relacher()`, `tourner(dx, dy, k)`, `distance(rapport)`, `basculerApproche()` (retoucher la cible : s'en approcher, puis s'en éloigner), `maj(dt, positionDeLaCible)` → `{ position, regard }`. Modèle : la caméra vise `cible − direction × distance` et s'en approche exponentiellement (raideur 1,28, plafonnée à `2·dt / écart` pour ne pas dépasser), la distance suit sa cible avec un amortissement de 0,86 ; le regard va sur la cible. C'est le modèle de `camUpdate` d'Abysses (qui garde son code : ses gestes passent par la brique, sa caméra reste dans `abysses-etat.js`).

## Banc d'essai

`pilotage-banc.html` : douze sphères sur un cercle et une grille au sol (projection faite à la main sur un canevas 2D), vol libre (manettes et clavier) et suivi (toucher une sphère, la retoucher, glisser, pincer, molette, toucher le vide). `window.__banc` donne l'accès aux objets. Vérifié (Chromium sans tête, 390 × 844, souris) : manette gauche tirée vers le haut → −0,84 ; relâchée → 0 ; touche D → présente dans l'ensemble ; toucher d'une sphère → suivie, distance qui converge vers la cible ; zéro erreur console.

**Pas vérifié** : un vrai écran tactile (pointeurs multiples, pincement à deux doigts) ; la sensation de la courbe sur tablette.
