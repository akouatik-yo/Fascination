# La régie — notes (lot 7, étape P0)

Deux briques **génériques**, indépendantes de tout module, en scripts classiques (aucune dépendance, aucune étape de construction, marchent en file://) :

| Fichier | Rôle | Taille |
|---|---|---|
| `etats.js` | états et transitions : mélange de deux états, six styles de fondu, chorégraphies, suite de tableaux (global `ETATS`) | 17 Ko |
| `regie.js` | la régie en direct : pads, fondu, curseur A/B, groupes, niveau général, noir général, Prise, clavier, Web MIDI (global `REGIE`) | 42 Ko |
| `regie-banc.html` | banc d’essai : un hôte factice (douze formes colorées en trois groupes) pour tout essayer | 8 Ko |

Écrites d'après le modèle « scènes + fondus » et la Console de Lumière (`transitions.ts`, `score.ts`, `Console.tsx`), sans rien garder de propre à Lumière. Elles servent à Lumière (Console), aux feux d'artifice (pads qui tirent des pièces ; la Prise devient un programme du compositeur), à Nimbus, à Astéria, et à la future application commune.

## `etats.js`

Un **état** est un dictionnaire sérialisable : nombres, teintes, couleurs `#rrggbb`, textes, booléens, objets imbriqués, **collections** (tableaux d'objets portant un `id`).

```js
ETATS.melanger(a, b, k, regles)            // k = 0 → a, k = 1 → b
ETATS.transition(a, b, k, style, regles)   // style : 'velours' | 'lineaire' | 'accelere' | 'decelere' | 'noir' | 'coupe'
ETATS.assombrir(etat, f, regles)           // multiplie niveaux et opacités par f
ETATS.moduler(nom, t, x, i, vitesse)       // → { niveau (×), teinte (+°), pan (+), tilt (+) }
ETATS.choregraphier(etat, nom, t, { collection, position(obj, i, n), cles: { niveau, teinte, pan, tilt }, vitesse, bouge(obj) })
ETATS.lireSuite(tableaux, t, { regles, transformer(etat, tab, tLocal), depuisNoir })   // → { etat, index, k, local }
ETATS.dureeTableau(tab)  ETATS.dureeSuite(tableaux)  ETATS.courbe(style)(k)  ETATS.copier(etat)  ETATS.lire(o, 'p.dim')  ETATS.ecrire(o, 'p.dim', v)
ETATS.STYLES  ETATS.CHOREGRAPHIES  ETATS.styleDe('smooth') → 'velours'  ETATS.choregraphieDe('tide') → 'maree'
```

**Règles de mélange** (par nom de clé, valables à toute profondeur ; un objet imbriqué hérite des règles de son parent) :
- `'nombre'` interpolé ; `'niveau'` interpolé **et** assombri par le passage au noir ; `'teinte'` (degrés, plus court chemin ; `{ type: 'teinte', periode }`) ; `'couleur'` (mélange en lumière linéaire, gamma 2,2) ; `'bascule'` (au milieu) ; `'fixe'` (toujours b) ; `'garde'` (a jusqu'à la fin) ;
- `{ type: 'collection', id: 'id', nature: ['profil', 'p.gobo'], opacite: 'p.dim', regles }` : les objets de même identifiant et de même nature s'interpolent ; un objet qui **change de nature**, apparaît ou disparaît passe en **fondu croisé d'opacité** (l'ancien s'éteint pendant que le nouveau s'allume ; une opacité absente vaut 1) ;
- `{ type: 'objet', regles }` : un sous-objet avec ses propres règles.
- Sans règle, le type est deviné : nombre, couleur `#…`, tableau de nombres de même longueur (vecteur), tableau d'objets à `id` (collection), objet ; le reste bascule. Règles par défaut : `teinte`, `hue` → teinte ; `niveau`, `opacite`, `level` → niveau.

Exemple (les appareils de Lumière) :
```js
const regles = { rigs: { type: 'collection', nature: ['profileId', 'p.gobo', 'laserMode', 'message', 'p.pattern'], opacite: 'p.dim' }, room: 'bascule', dim: 'niveau' };
const image = ETATS.transition(sceneA, sceneB, 0.4, 'velours', regles);
```

**Les styles** : Velours (sinus entrée-sortie), Linéaire, Accéléré (cubique entrante), Décéléré (cubique sortante), Passage au noir (l'état de départ descend au noir jusqu'au milieu, puis l'état d'arrivée remonte : `assombrir(k < ½ ? a : b, |1 − 2k|)`), Coupe franche. Courbes identiques à celles de d3-ease employées par Lumière.

**Les chorégraphies** (modulateurs indexés par la position `x` de −1 à 1, phase = t·vitesse·1,32 − 3x, comme Lumière) : Original, Respiration (niveau × 0,55 + 0,45 sin), Chenillard (vague de niveau), Prisme (teinte qui tourne, décalée de 18° par objet), Éventail (pan ∝ x), Orbites (pan et tilt en cercle), Croisement (un sur deux), Marée (houle de teinte ±40° et de niveau). `pan` et `tilt` sont des décalages dans l'unité de l'hôte (±1 = toute l'amplitude) ; `bouge(obj)` permet d'exclure ce qui ne se déplace pas (les lasers chez Lumière).

**Une suite de tableaux** (`{ etat, fondu, maintien, style }`) : `lireSuite` rend l'état à l'instant t (fondu depuis le tableau précédent, ou depuis le noir pour le premier). C'est la « conduite » linéaire de Lumière ; pour le compositeur, chaque tableau devient un élément de type état (voir plus bas).

## `regie.js`

```js
const regie = REGIE.creer({
  hote,                                   // l'élément qui reçoit l'interface
  etats() → [{ id, nom, couleur?, etat | etat(), declencher?() }],   // un pad appelle un état… ou déclenche une action
  capturer() → etat,                      // ce que montre l'hôte maintenant (départ du premier fondu)
  appliquer(etat, info),                  // l'hôte montre cet état ; info : { general, noir, groupes: { id: 0..1 }, pad, k, b, ab }
  melanger(a, b, k, style) → etat,        // facultatif ; par défaut ETATS.transition(a, b, k, style, regles)
  regles,                                 // règles passées à etats.js
  groupes() → [{ id, nom, couleur? }],    // facultatif
  memoriser(etat) → pad,                  // facultatif : bouton « Mémoriser » (l'hôte range ce qu'on voit en nouveau pad)
  cle: 'voyages-lumiere',                 // préfixe de la sauvegarde locale
  clavier: true, midi: true,              // clavier physique, boutons MIDI et Apprendre
  horloge: 'propre' | 'hote',             // 'hote' : l'hôte appelle regie.maj(dt) dans sa boucle
  continu: false,                         // true : appliquer() à chaque image (sinon seulement quand quelque chose bouge)
  surPrise(programme), surNoir(on), surAppel(pad, fondu), surChange(),
});
regie.appeler(id, { fondu, style })  .suivant()  .noir(on?)  .general(v?)  .groupe(id, { niveau, coupe })
regie.choisirB(id | null)  .ab(k?)  .fondu(s?)  .style(id?)  .etat()  .actualiser()  .maj(dt)
regie.prise(on?) → programme | null   .prises()   .rejouer(programme)  .arreterLecture()
regie.jouerElement(d, { retard })  .duree(d)
regie.midi() → Promise<bool>  .apprendre(cible | '?' | null)  .liaisons(objet?)
regie.clavier(evenement) → bool  .activer(on)  .detruire()
REGIE.FONDUS = [0, 0.3, 0.75, 1.5, 3, 6, 12]   REGIE.pistes(groupes)   REGIE.toucheDe(rang)   REGIE.simplifier(points, tolerance)   REGIE.valeurCourbe(points, t)
```

**Ce que la brique gère** : l'état affiché (`base`), le fondu en cours (depuis la dernière image affichée, A/B compris, vers l'état du pad), le curseur A/B (mélange linéaire de la sortie avec la scène B ; appeler un pad remet A/B à zéro, comme la Console), les niveaux et coupes de groupes, le niveau général et le noir général. Elle ne dessine rien de l'hôte : elle lui passe l'état à montrer et les niveaux ; **l'hôte applique** les niveaux de groupes, le niveau général et le noir (et gèle son horloge pendant le noir, comme Lumière). Pendant le noir, les pads restent jouables : on prépare ce qui reviendra.

**L'interface** (tactile d'abord, cibles de 40 à 72 px, lisible en 390 px, tutoiement) : Noir général, niveau général, Prise, Mémoriser ; durée du fondu (Coupe, 0,3 … 12 s) et style ; les pads (bandeau de couleur, nom, touche, jauge du fondu ; **appui long = scène B** ; pad d'action en pointillé) ; Scène B, curseur A ↔ B, Suivant ; un curseur et un bouton Couper par groupe ; MIDI, Apprendre, Rejouer la prise ; une ligne d'état ; l'aide du clavier. Styles `rg-…` injectés une fois, qui reprennent les variables CSS de l'hôte (`--accent`, `--encre`, `--doux`, `--bord`, `--sans`).

**Clavier physique** : `1`–`9` puis `A`–`Z` **sans `B`** = les pads (34 au plus) ; espace = suivant ; `B` = noir général ; `←` `→` = durée du fondu ; `↑` `↓` = curseur A/B (par dixièmes). Ignoré dans un champ de saisie ; `regie.activer(false)` le coupe (quand l'espace de l'hôte n'est pas visible).

**Web MIDI** (si l'appareil le propose ; bouton « MIDI », sous `try`) : par défaut, les notes 36 et suivantes appellent les pads dans l'ordre. **Apprentissage** : « Apprendre », toucher une commande de la régie (pad, curseur général, A/B, curseur ou Couper d'un groupe, Noir, Suivant), puis presser une touche ou bouger un potentiomètre du contrôleur. Une note appuie, un potentiomètre règle (0–127 → 0–1) ; un potentiomètre lié à un bouton appuie au-delà de 63. Liaisons gardées (`'note:36'`, `'cc:0:21'` → `'pad:…'`, `'general'`, `'ab'`, `'g:…'`, `'coupe:…'`, `'noir'`, `'suivant'`).

**Sauvegarde locale** (`cle + ':regie'`, sous `try`, 250 ms après un changement) : durée et style du fondu, liaisons MIDI, les six dernières prises, le compteur des prises.

### La Prise → un programme du compositeur

« Prise » enregistre **à leur heure** : les appels de pads (avec le fondu et le style choisis), les actions, **les mouvements des curseurs** (général, A/B avec sa scène B, niveaux de groupes), le noir général et les coupes de groupes. Un mouvement de curseur est un **geste** : il commence au premier mouvement et se termine après 1,5 s d'immobilité ; ses points (au plus 30 par seconde) sont **simplifiés** (Ramer-Douglas-Peucker, tolérance 0,01). Arrêter la prise produit un programme au format du compositeur générique (`briques/artifice/compositeur.js`, NOTES des feux, « B1 ») :

```jsonc
{ "format": "voyages-compositeur", "version": 1, "titre": "Prise 3", "duree": 42.5, "tempo": null, "musique": null,
  "elements": [
    { "id": 1, "t": 0,    "piste": "etats",   "ancre": "debut", "d": { "type": "etat", "pad": "nuit", "nom": "Nuit bleue", "fondu": 0, "style": "coupe", "maintien": 4.2 } },
    { "id": 2, "t": 4.2,  "piste": "etats",   "ancre": "debut", "d": { "type": "etat", "pad": "braise", "nom": "Braise", "fondu": 1.5, "style": "velours", "maintien": 6.1 } },
    { "id": 3, "t": 7.9,  "piste": "general", "ancre": "debut", "d": { "type": "courbe", "cible": "general", "points": [[0, 1], [0.42, 0.35]] } },
    { "id": 4, "t": 9,    "piste": "ab",      "ancre": "debut", "d": { "type": "courbe", "cible": "ab", "b": "prisme", "points": [[0, 0], [0.5, 0.5]] } },
    { "id": 5, "t": 11.2, "piste": "g:carres","ancre": "debut", "d": { "type": "coupe", "groupe": "carres", "duree": 3.4 } },
    { "id": 6, "t": 12,   "piste": "general", "ancre": "debut", "d": { "type": "noir", "duree": 1.1 } },
    { "id": 7, "t": 13.5, "piste": "actions", "ancre": "debut", "d": { "type": "action", "pad": "eclair", "nom": "Éclair" } }
  ],
  "marqueurs": [], "sections": [],
  "hote": { "regie": { "version": 1, "pistes": [{ "id": "etats", "nom": "États" }, …] } } }
```

- Le **maintien** d'un état va jusqu'au prochain appel d'état (le fondu est raccourci s'il est plus long que l'intervalle) ; le premier élément est le pad actif au début de la prise (coupe franche).
- Les pads sont référencés par leur `id` (pas de copie de l'état : modifier le pad modifie le programme, la limite relevée dans Lumière).
- Pour le compositeur : `pistes: REGIE.pistes(groupes)`, `duree: (el) => regie.duree(el.d)`, `jouer: (el, { retard }) => regie.jouerElement(el.d, { retard })`. Les éléments de type `etat` sont ceux que la vue « liste » du compositeur (A3) présentera comme une conduite.
- `regie.rejouer(programme)` rejoue une prise sans compositeur (appels, courbes, noir, coupes, à leur heure) ; c'est le bouton « Rejouer la prise ».

## Banc d'essai (`regie-banc.html`)

Un hôte factice : douze formes (ronds, carrés, losanges) en trois groupes, un fond qui change de couleur, une brume ; sept états (Nuit bleue, Braise, Forêt, Prisme, Aube, Tempête, Le vide ; Forêt et Tempête changent la **nature** de certaines formes : fondu croisé) et une action (Éclair). Sélecteur de chorégraphie (appliquée par l'hôte avec `ETATS.choregraphier`, pan → x, tilt → y). Le programme de la dernière prise s'affiche en JSON sous la régie. `window.__regie` pour les essais.

**Vérifié** (Chromium sans tête, 1280 × 800 et 390 × 844 au doigt, captures dans le bloc-notes `lot7/p0/G/regie-*.png`) : fondu de 1,5 s au clavier (≈ 47 % à 0,7 s, terminé à 1,9 s) ; fondu de 3 s au doigt ; glissé du niveau général ; scène B par appui long, A/B à 50 % par ↑ ; coupe d'un groupe ; noir général (B) ; action ; suivant (espace) ; MIDI simulé (apprentissage d'un potentiomètre → niveau général, note 37 → 2ᵉ pad) ; la prise donne 10 éléments (2 états, 1 courbe du général, 1 courbe A/B, 1 coupe, 1 noir, 1 action, 2 états, 1 courbe) ; rejouer ; après rechargement, fondu, prise et liaison MIDI retrouvés ; zéro erreur console, zéro requête réseau, pas de débordement horizontal. `etats.js` : essais en Node (court chemin des teintes 350° → 10°, fondu croisé à la nature, passage au noir, couleurs, suite de tableaux).

**Pas vérifié** : un vrai contrôleur MIDI (l'API est simulée par `regie._midi(message)`), un vrai clavier Bluetooth sur tablette, la fluidité sur tablette.

## Limites et suites

- Pas de « suivi » partiel (un état fixe tout ce qu'il contient) : un hôte qui veut des états partiels ne met dans le pad que les clés concernées et fusionne lui-même dans `melanger`.
- Les chorégraphies sont appliquées par l'hôte (dans sa boucle) ; la régie ne les choisit pas encore par pad (à ajouter quand Lumière l'intégrera : un champ `choregraphie` dans le pad, transmis dans `info`).
- Les courbes de la prise sont rejouées par la régie (`jouerElement`) ; le compositeur ne les dessine pas encore (A3).

## Corrections (lot 7, second temps, pour les feux d'artifice)

- `compacte: true`, ou des pads qui sont tous des actions : ni fondu, ni style, ni A/B, ni « Suivant » ; le titre « Scènes » devient « Pads ».
- `general: false` : ni « Noir général » ni niveau général (l'hôte n'en a pas l'usage).
- Un pad peut porter `sous` (le petit texte sous son nom, « action » par défaut pour une action) : les feux y mettent « bombe », « au sol », « salve × 5 ».
- Les feux d'artifice (`briques/artifice/artifice-regie.js`) : 19 pads-actions qui tirent des pièces ou des salves ; la prise est convertie en programme du compositeur par l'hôte (il note ce qui part à chaque appel et l'apparie aux éléments `action` de la prise, dans l'ordre).

