# Menus communs (brique `menu`) — contrat

Une seule navigation dans toute l'application. Globale `MENU`, préfixe `mn-`. Fait foi pour tous les modules et la boutique.

## 1. Au repos : deux boutons ronds, rien d'autre
- **Haut droite** (transversal) et **bas gauche** (propre au module). 46 px, à 12 px des bords (plus les encoches). Légèrement effacés après 6 s sans toucher (opacité 0,35), pleins dès qu'on touche l'écran.
- L'ancienne interface du module est **retirée**, pas seulement cachée, sauf : page de titre des jeux (Fracas, Badaboum, Patatras…), informations de jeu (munitions, score, objectif), et outils qui sont le module lui-même (palette d'Aquarêve, pupitre de Lumière, lecteur de Résonance et Sillage). Ces exceptions sont listées dans le NOTES.md du module.

## 2. Ouverture
- Chaque bouton ouvre et **referme lui-même** son menu : ni la scène touchée, ni l'autre bouton, ni un délai ne referment quoi que ce soit. Les deux menus peuvent être ouverts ensemble et ne se recouvrent jamais. L'état ouvert ou fermé n'est pas gardé entre deux visites (on arrive fermé).
- Une feuille ou une bulle ouverte depuis un menu a sa croix ; le retour d'Android ferme la bulle, puis la feuille, puis rend la main à la boutique.

## 3. Menu du haut : mêmes places partout
**Rangée du haut**, de la droite vers la gauche en partant du bouton. Une fonction qui n'a pas de sens dans le module est absente ; l'ordre ne change jamais.
- Vue : `plein` plein écran · `oeil` cacher l'interface · `zoomplus` · `zoommoins` · `recentrer` · `photo` · `neon`
- Son : `son` (toucher : muet ou non ; maintenir ou flèche : curseur de volume)
- Temps : `suivant` chapitre · `avancer` · `pause` lecture/pause · `reculer` · `precedent` chapitre · `vitesse` · `chrono` (toujours affiché s'il y a du temps : temps écoulé dans la scène, et l'heure du monde si le module en a une)
**Colonne de droite**, de haut en bas : `plan` · `sauver` · `profil` · `reglages` (du module) · `general` (toute l'application) · `boutique` (sortir). La languette de retour de la boutique disparaît pour les modules passés au nouveau menu.
- `reculer` n'apparaît que là où il marche vraiment. `neon` là où un rendu néon existe : `{ natif(oui), regles }` avec la brique `../songe` (son contrat), ou `{ lire, ecrire }` si le module fait tout lui-même.
- `oeil` cache tout, les deux ronds aussi ; toucher l'un des deux coins, ou le retour d'Android, les ramène (dit une fois, en une phrase).

## 4. Menu du bas gauche : propre au module
- **Colonne de gauche** (au-dessus du bouton) : les grandes fonctions, qui ouvrent une feuille ou un mode : `fiches` (planches illustrées, anciens atlas, toujours en premier quand il y en a), `carnet`, `atelier`, `expert`… 6 au plus.
- **Rangée du bas** (à droite du bouton) : les actions et outils **de l'écran en cours** ; elle change avec la scène. 9 au plus, sinon regrouper en bulle. Un seul outil actif à la fois, bien marqué.
- **Expert** : tout ce qui n'est pas utile à une première visite va là, bien rangé. Rien n'est perdu : chaque ancienne commande a sa nouvelle place, listée dans le NOTES.md du module (« ancien → nouveau »).

## 5. Aspect
Même forme, mêmes dessins, mêmes places ; seule la matière suit le module : `peau: { matiere: 'verre'|'laiton'|'encre'|'papier'|'bois', accent, fond, trait }`.
Rangée du haut : dessins seuls (le nom apparaît en maintenant). Colonnes et rangée du bas : dessin et nom court dessous ou à côté, 12,5 px au moins. Cibles de 44 px au moins. Tout tient en 844×390 sans défiler dans le cas courant ; sinon la rangée défile avec un bord fondu. En portrait, la rangée du haut passe à la ligne. Animation de déploiement brève (180 ms, en cascade depuis le bouton), aucune si l'appareil demande moins de mouvement. Aucun coût par image quand rien ne bouge (pas de `backdrop-filter`).
Les dessins sont un seul jeu SVG (`mn-icones.js`), trait de 1,8 sur une grille de 24, compris par un enfant. Un module ajoute les siens avec `MENU.icone(nom, tracé)` dans le même style.

## 6. Programmation
```html
<link rel="stylesheet" href="../menu/menu.css"><script src="../menu/mn-icones.js"></script><script src="../menu/menu.js"></script>
<script src="../menu/mn-plan.js"></script><script src="../menu/plan/murmuration.js"></script>   <!-- puis, dans le module : mu-menu.js -->
```
```js
const N = MENU.creer({
  module: 'murmuration', nom: 'La Murmuration', peau: {…}, hote: document.body,
  vue: { zoom: (f) => …, recentrer, photo: () => canvas|Promise<Blob>, neon: { lire, ecrire }, oeil: (cache) => … },   // plein écran : fait par la brique
  son: { muet: { lire, ecrire }, volume: { lire, ecrire } },
  temps: { pause: { lire, ecrire }, vitesse: { choix: [0.5,1,2], lire, ecrire }, avancer, reculer, suivant, precedent, chrono: () => 'mm:ss'|secondes, heure: () => '18:42' },
  sauver: { liste: () => [{ id, nom, date, vignette }], enregistrer, ouvrir(id), supprimer(id), elements: [ …actions en plus… ] },   // facultatif : sinon la feuille n'offre que le profil à emporter
  reglages: [ …éléments… ],
  gauche: [ …éléments… ], bas: () => [ …éléments selon l'écran… ],
  scene: () => 'marais', aller: (idScene) => …,
  coquille: { aller(module, scene), profil(), emporter() }   // seulement la boutique, qui porte les modules
});
N.rafraichir();            // relit tout (bas(), états) ; appelé par le module quand sa scène ou son outil change
N.feuille({ titre, contenu: HTMLElement|(hote)=>…, cote: 'gauche'|'droite', large });  N.fermerFeuille();
N.actionner('neon');       // même effet qu'un toucher (robot d'essais) ; chaque élément porte data-mn="<id>"
MENU.sur('ouvrir'|'fermer'|'action'|'scene', f);   // écoute, pour les profils et le robot
```
`suivant`, `precedent` : une fonction ou `{ faire, visible, nom }` (« Niveau suivant »). Dessins communs à réutiliser : `annuler`, `refaire`, `recommencer`.
**Élément** : `{ id, nom, icone, type, … }` : `action` (`faire`), `bascule` (`lire`, `ecrire`), `choix` (`choix: [{id, nom, icone?}]`, `lire`, `ecrire` ; bulle), `curseur` (`min, max, pas, lire, ecrire, texte?` ; bulle), `outil` (exclusif : `lire`, `ecrire`), `feuille` (`titre`, `contenu` ou `elements`), `groupe` (`elements` ; bulle). `visible: () => bool`, `actif: () => bool` facultatifs.
Les variables `--mn-haut`, `--mn-droite`, `--mn-bas`, `--mn-gauche` (place prise, 0 menu fermé) sont posées sur `:root` pour qu'un module écarte ses informations de jeu. Un toucher sur un menu n'atteint jamais la scène.

## 7. Le plan (`mn-plan.js`, `plan/<module>.js`)
```js
MENU.plan('murmuration', { nom: 'La Murmuration', famille: 'Le vivant', scenes: [
  { id: 'marais', nom: 'Le marais', genre: 'lieu', groupe: 'Les lieux', indice: 'Le soir, au dortoir', decouverte: 'marais' }, … ] });
```
- `genre` : `lieu`, `experience`, `atelier`, `jeu`, `spectacle`. `decouverte` : la découverte correspondante des profils (`profils/modules/<id>.js`), si elle existe. `ferme: () => bool` : niveaux à gagner.
- **Deux vues** : la **liste** (recherche, par module, module en cours d'abord) et la **carte**. La carte est **volontairement très simple** : fond uni, modules en gros ronds nommés, scènes en petits ronds reliés, glisser et pincer. Elle sera refaite avec l'architecture de la boutique : rien de peint, code séparé et remplaçable.
- **Trois états** : *inconnu* (silhouette, « ? » et l'indice, **jamais le nom**), *découvert* (contour, nom), *pratiqué* (couleur pleine). Pratiqué = au moins une minute passée dans la scène avec de vrais touchers, ou un succès. Garde : `localStorage['voyages:plan:<module>']` (suit le profil).
- `image` : vignette facultative (chemin relatif au dossier du module), montrée seulement quand la scène est connue. Tous les lieux du module sont au plan : pas de seconde liste ailleurs.
- Toucher une scène y emmène, même inconnue, même dans un autre module : `postMessage({ voyages: 'aller', module, scene })` à la boutique, qui change de module sans empiler ; le module arrive avec `#scene=<id>`. Dans une page seule, les autres modules sont montrés mais grisés.
- Les données de tous les modules sont réunies par l'assembleur ; une page seule n'a que les siennes.

## 8. Réglages généraux (`general`)
Volume de toute l'application, beauté/économie (juge commun `qualite`), taille des boutons (normale, grande), main (droitier : disposition ci-dessus ; gaucher : miroir), mouvements réduits, écran toujours allumé. Gardés sur l'appareil, lus par toutes les pages.
