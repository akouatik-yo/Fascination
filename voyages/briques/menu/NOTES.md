# Menus communs (`MENU`) — mode d'emploi
Contrat : `CONTRAT.md`. Modèle à suivre : `../murmuration/mu-menu.js`. Banc : `menu-banc.html` (`?peau=verre|laiton|encre|papier|bois`).

## Brancher un module
Ordre : `qualite.js`, `socle/exporter.js` (photo dans l'application), `menu/mn-icones.js`, `menu.js`, `mn-plan.js`, `plan/<module>.js`, les scripts du module, puis son `xx-menu.js`. Styles : `menu.css`, `mn-plan.css`.
`menu.js` doit précéder les scripts qui créent du son (volume général) et suivre `qualite.js` (réglage beauté/économie).

```js
const N = MENU.creer({ module, nom, icone /* dessin du rond bas */, peau: { matiere, accent, fond, trait }, vue, son, temps, reglages, sauver, gauche, bas, scene, aller });
```
- `vue.zoom(f)`, `vue.recentrer()`, `vue.photo()` : une fonction, ou `{ faire, visible }`. `vue.plein: false` l'ôte. `vue.neon: { lire, ecrire, visible }`. `vue.oeil(cache)` : cacher aussi les informations du module.
- `temps.avancer`, `reculer`, `suivant`, `precedent` : fonction ou `{ faire, visible }`. `pause`, `vitesse` : `visible` possible.
- Éléments : `{ id, nom, icone, type }` ; `nom` et `icone` peuvent être des fonctions ; `visible()`, `actif()`, `inactif()`, `marque()` facultatifs ; `note` (phrase sous la ligne, dans une feuille). `choix` et `max` peuvent être des fonctions.
- `id` uniques dans le menu. Les options d'un choix portent `data-mn="<id>:<option>"`.
- `bas()`, `gauche` sont relus à chaque `N.rafraichir()` et deux fois par seconde tant qu'un menu est ouvert (rien ne tourne menus fermés).
- Aussi : `N.feuille({ titre, contenu, cote, large, id, fermer })`, `N.lister(elements, hote)`, `N.toast(texte)`, `N.ouvrir('haut'|'bas')`, `N.fermer()`, `N.elements(zone)`, `MENU.courant`, `MENU.general.lire()/ecrire()`, `MENU.sur('general'|'ouvrir'|'fermer'|'action'|'scene', f)`, `MENU.icone(nom, tracé)`.

## Ce qu'un module doit faire lui-même
- Écouteurs en capture sur `window` ou `document` : ignorer `MENU.dansMenu(e.target)`.
- Informations de jeu : les écarter avec `--mn-haut`, `--mn-droite`, `--mn-bas`, `--mn-gauche`.
- Ne pas fermer un panneau quand la scène est touchée.
- Retour d'Android : la brique ferme la bulle puis la feuille (via `SOCLE.retour` s'il est là, sinon en enveloppant `voyagesBack` : un module qui définit le sien le fait avant `MENU.creer`).

## Choix faits (au-delà du contrat)
- Rond du haut : trois traits ; rond du bas : le dessin du module (défaut : outils). Ouverts, les deux montrent une croix.
- Pictogramme de rangée du haut : maintenir montre son nom (le son : son curseur). Un coin marqué d'un triangle ouvre une bulle.
- « Sauver » s'appelle « Garder ». « Profil » et « Boutique » n'existent que dans l'application.
- Écran toujours allumé : oui au départ. Volume général : appliqué à tout `AudioContext` de la page (pas aux balises `audio`/`video`).
- Économie : le juge commun passe à son niveau le plus bas ; un module à un seul niveau doit écouter `MENU.sur('general')`.
- Une feuille prend la place restante entre les colonnes et les rangées ouvertes, jamais sur les deux ronds (`--mn-*`).
- Sous le profil : au toucher de « Profil », et au message `{ voyages: 'dessus', oui }` de la page parente, le module est mis en pause (`temps.pause`) et son son coupé (`son.muet`), puis remis comme avant.
- L'ancre `#scene=` est traitée par `mn-plan.js` (à charger avant `MENU.creer`).

## Modules à coquille écrin
`depuis-ecrin.js` (mode d'emploi en tête du fichier) : modèles `../chaos/ch-menu.js`, `../sirop/si-menu.js`, `../lois/lo-menu.js`.
Qualité, mouvement réduit et taille des fiches viennent des réglages généraux (`texte` : montré seulement aux pages à coquille écrin, `cfg.texte`). Les créations gardées passent par `c.creations` (voir l'en-tête).

## Le plan : un seul défileur
La feuille qui porte le plan ne défile pas (`.mn-pl-hote`) : c'est la liste, bornée, qui défile. Avant, la liste prenait toute sa hauteur et restait un défileur `overscroll-behavior: contain` sans rien à défiler : le doigt ne passait pas à la feuille. Ne jamais remettre deux défileurs `contain` l'un dans l'autre. Les essais de défilement se font avec de vrais touchers (CDP `Input.dispatchTouchEvent` ; `synthesizeScrollGesture` ne produit pas de `touchmove` sans écran).

## Le plan : les vignettes
- `vignettes/<module>/<id>.webp` (384×240) : de vraies captures, faites par `voyages/outils/vignettes.cjs` (réglages : `vignettes-reglages.cjs`). Une scène nouvelle : la lancer avec `node voyages/outils/vignettes.cjs <module>:<id>`, puis la regarder.
- Trois états. **Inconnu** : la capture grise, assombrie, voilée (nom caché, indice affiché). **Vu** (`decouvert` ou `pratique`) : en couleurs. **Complet** : cadre doré.
- **La règle du « complet »** (`MENU.sceneComplete`) : plusieurs découvertes déclarées : toutes faites. Une seule ou aucune : la scène est `pratique` (une minute et un geste, ou un succès) ; la simple visite ne donne jamais le cadre.
- Phare : la vignette de la chambre des ombres ne montre ni les ombres de la sculpture d'origine ni la fin du film.
- L'application emporte les fichiers (`assembler-app.mjs`). Une page d'un seul fichier n'a que les dessins de genre tant qu'on ne lui a pas ajouté ses vignettes : `node voyages/outils/vignettes-pages.mjs <page>` après son `construire.mjs`.
