# Lampe à lave — notes de fusion (lot 1, 07/12/2026)

Ouvrir `index.html` directement (file://) : aucune étape de construction, aucun accès réseau, aucune police ni image externe. Les scripts sont classiques (pas de modules ES, refusés en file://) et se chargent dans cet ordre :

| Fichier | Rôle | Taille |
|---|---|---|
| `lave-noyau.js` | la simulation : cire en particules 3D (SPH), chaleur, cols, fusions, champ 3D pour le rendu ; une seule fonction `LAVE_NOYAU`, lancée dans un worker (sa source) ou dans la page (repli) | 58 Ko |
| `lave-chaud.js` | deux états chauds (lampe déjà en marche) : `fin` 8 000 particules, `leger` 2 527 | 124 Ko |
| `lave-rendu.js` | rendu WebGL2 : cire par lancer de rayons dans le volume, profondeur de champ, lampe et pièce procédurales, halo, film ; géométrie `LAVE_GEO` | ~40 Ko |
| `lave-moteur.js` | pilotage : worker, mélange des champs, cadrage, doigt (filtre One Euro), palettes, baisse de résolution, repli 2D ; API `LAVE.creer(hote, réglages)` | ~25 Ko |
| `lave-page.js` | la page : commandes, immersion, son, mémoire des réglages | ~7 Ko |
| `LICENCE-lava-MIT.txt`, `LICENCE-lueur-MIT.txt` | licences des deux sources MIT réutilisées | |

## Ce qui vient d'où

**De V5 (« Lueur ») et, à travers elle, de `@cesarvenzac/lava` 1.0.0 (MIT, César Venzac)** — c'est le cœur, parce que c'est de loin la meilleure cire :
- la simulation SPH (relaxation de double densité de Clavet et al. 2005, tension de surface d'Akinci et al. 2013, cols qui s'amincissent puis cèdent en perles, gouttes qui se pressent sans fusionner avant ~30 s de contact, courants lents du liquide, liquide stratifié en température, serpentin sous le fond) ; reprise telle quelle depuis le paquet amont (vérifié identique, hors paramètres, à la copie de V5) ;
- le worker fabriqué depuis la source (sans fichier séparé), avec repli dans la page par tranches de 6 ms ;
- l'état chaud compressé (gzip + base64) : la lampe est vivante dès l'ouverture ;
- le champ 3D (40 × 100 × 40) envoyé 20 fois par seconde de temps-lampe, et le mélange des deux derniers champs à l'affichage ;
- le rendu de la cire (lancer de rayons, lumière qui monte à travers la cire, bords minces qui s'allument, plis, peau satinée), la profondeur de champ en une passe, le halo (filtre de Jimenez), le film ACES ;
- la vue « chaleur » (particules colorées par température) ;
- de V5 en propre : l'idée de projeter la cuve dans un verre effilé, le jeu de paramètres « léger » (2 400 particules nominales, chauffe et poussée rééquilibrées) et son état chaud, le repli 2D par ellipses à rythmes différents, l'ambiance sonore (bruit brun + 55 et 82 Hz).

**De V4** :
- le profil de la lampe Astro (socle en sablier, verre effilé avec un léger ventre, chapeau conique) et ses cotes ;
- le filtre One Euro sur le doigt (réécrit ici en quelques lignes) et l'idée d'agir sur la cire « à travers le verre » ;
- les noms et l'esprit de deux palettes (Braise, Fougère) et le choix d'un métal par palette (laiton, cuivre).
Non repris de V4 : sa « physique » (22 sphères pilotées par du bruit et des minuteries : moins juste et moins vivante que le SPH), ses scènes « nappe », « boule » et « psyché », son lancer de rayons de toute la pièce (beaucoup plus coûteux pour un résultat moins riche).

**De Fascinations (`app/js/machines/s-lave.js`, branche `app-unique` 7baeae4)** :
- l'idée du reflet de la lampe dans une table vernie par symétrie, et d'un environnement réduit (pièce sombre, fenêtre à gauche, lampe) pour le métal, que `FS_LAMP_HDR` fait déjà bien ;
- les palettes « orange dans du violet » et « vert dans du bleu » (ici Ambre et Fougère) ;
- les textes de l'observateur (« plus légère que le liquide : monte »).
`s-lave.js` reste meilleur sur deux points que cette brique n'a pas : les **scènes Bénard et Soleil**, et l'intégration à la chaîne commune `FKR.cabine` (développement HDR partagé, repli 2D commun, `FKR.veille`). Sa cire, elle, est un champ de phase 2D (Cahn-Hilliard) : juste, mais plate à côté du volume SPH.

## Ce qui est écrit ici
- **La lampe et la pièce, sans maillage ni image** (passe `LAMPE`) : chaque pixel résout la face avant de trois surfaces de révolution (socle, verre, chapeau) vues d'un œil à mi-hauteur (les bords supérieurs du socle se voient d'au-dessus, ceux du chapeau d'en dessous) ; métal brossé avec reflets de la pièce et lueur de la lampe ; verre avec Fresnel, liseré réfracté, bulle d'air et ménisque sous le chapeau ; mur éclairé par la lampe ; table en bois verni éclairée au pied, avec le reflet de la lampe. Remplace la photo `salon-1973.jpg` de V5, non reprise (générée par IA, droits incertains).
- La cire est vue **à travers** ce verre : la cuve de la simulation est projetée dans le fuseau, avec une loupe douce (centre grossi, bords serrés) commune au rendu, au pointage et à la vue « chaleur ».
- **Le doigt** : remuer (la cire suit le doigt, amortie par la traînée), chauffer, refroidir (quelques °C/s, la poussée d'Archimède fait le reste), lire (température et sens à l'endroit touché, lus dans le dernier champ reçu). Ajouté dans le noyau sans toucher aux équations.
- **L'ampoule** : allumer/éteindre (la lumière s'éteint en douceur, la cire refroidit et se dépose en quelques minutes), puissance (multiplie la chauffe du serpentin).
- Cadrages « lampe entière » et « gros plan » (le verre plein cadre ; à 390 × 844 le fuseau remplit l'écran).
- Palettes recalculées depuis OKLCH en JS (aucune dépendance au moteur CSS, qui ne lit pas `oklch()` sur les vieux Android).
- Corrections : les palettes amont passaient par `getComputedStyle` + un canevas sonde (échoue en silence sans `oklch` CSS) ; V5 limitait l'image de cire à 28 000 pixels (cire floue) : ici jusqu'à 800 000 comme l'amont ; la projection effilée de V5 ignorait la vraie silhouette (ici le même profil sert au verre dessiné et à la projection).

## Choix sur la densité et la résolution
Par défaut : **8 000 particules** (réglage amont, le plus détaillé) et une image de cire jusqu'à 800 000 pixels. « 2 500 particules » reste un choix manuel (Réglages › Particules) pour un appareil qui n'arriverait pas à suivre : c'est une autre lampe, recalibrée par V5, pas une version dégradée en douce. Sur un appareil lent, la lampe **ralentit** au lieu de saccader : le worker fait autant de pas qu'il peut et l'affichage reste fluide en mélangeant les champs. La résolution d'affichage ne baisse que tôt (après ~90 images, si moins de 45 i/s) et au plus deux fois (×0,8), comme dans l'amont ; jamais pendant la contemplation. Désactivée sous automate de test.

## Vérifications faites (Chromium sans tête, rendu GPU logiciel SwiftShader)
- `index.html` en file:// à 390 × 844 et 1280 × 800 : aucune erreur console, aucune requête réseau, worker actif (pas de repli dans la page).
- Images par seconde mesurées (SwiftShader, rendu sur processeur) : 8,6 i/s à 390 × 844, 6,6 i/s à 1280 × 800 ; simulation à 0,73–0,86 × le temps réel avec 8 000 particules, 1,0 × avec 2 527. Ces chiffres classent les réglages entre eux ; ils ne disent rien d'une tablette : **aucune mesure sur Android réel**.
- Convection : dix captures du verre à 10 s d'intervalle (temps-lampe 124 → 217 s) : panaches qui montent du bassin, cols qui cèdent, gouttes rassemblées sous le chapeau, plus sombres, qui redescendent ; aucune boucle.
- Onglet caché : la simulation s'arrête (temps figé) et reprend au retour. Sans WebGL2 : repli 2D animé, simulation 3D arrêtée, aucune erreur.
- Doigt : remuer, chauffer, lire (« Cire 47 °C · repose au fond », « Liquide 43 °C… ») sans erreur ; vues chaleur, gros plan, palettes, sans décor, lampe éteinte, 2 500 particules : capturées et regardées.

## Ce qui reste fragile
- **Performance réelle sur tablette Android non mesurée.** Le noyau à 8 000 particules a tourné à ~0,8 × le temps réel sur le processeur de la machine d'essai ; une tablette moyenne sera plus lente (la lampe ralentit, l'image reste fluide). La passe `LAMPE` est calculée à pleine définition (jusqu'à 2,4 millions de pixels) : à surveiller sur GPU modeste.
- La projection de la cuve dans le verre est une approximation artistique (la simulation tourne dans une cuve droite) : la cire du haut est un peu comprimée en largeur.
- `DecompressionStream` (Chrome 80+) est nécessaire pour l'état chaud ; sans lui, la lampe part froide (plusieurs minutes avant le premier panache).
- Le repli 2D est périodique et simple ; il n'est là que si WebGL2 ou les cibles flottantes manquent.
- Le worker « blob » en file:// fonctionne dans Chromium ; d'autres navigateurs Android peuvent le refuser : le repli dans la page prend alors le relais (plus lent).
- `prefers-reduced-motion` n'arrête pas la lampe (l'amont l'arrêtait) : le mouvement est lent et sans éclair, mais c'est un choix à confirmer.

## Pour l'adapter plus tard à Fascinations (non fait dans ce lot)
`LAVE.creer(hote, { externe: true })` puis `m.image(performance.now(), dt)` à chaque `frame(t, dt)` : le moteur règle alors lui-même la vitesse du worker sur le temps donné et l'arrête quand `dt = 0`. Une machine `s-lave3d.js` ferait : `make(env)` → un `<div>` hors écran de la taille de `env.w × env.h` comme hôte, `frame()` → `m.image()` puis `env.ctx.drawImage(m.canvas, …)` dans la même tâche ; `down/move/up` → `m.pointeur('bas'|'bouge'|'haut', x, y)` avec `env.tool` comme outil ; `ui()` → `m.regler(...)` ; `dispose()` → `m.detruire()` ; respecter `env.view` via `regler({ vue_cadre: {x0, x1, y0, y1} })`. Mieux encore : remplacer les passes halo et film par `FKR.cabine` (chaîne commune), brancher `FKR.veille` pour le repli, et charger les cinq scripts dans `app/index.html` avant la machine.
