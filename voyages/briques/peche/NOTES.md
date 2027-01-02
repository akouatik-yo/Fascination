# La pêche dans le tapis (globale `PE`)
Le grand tapis rond (Ø 4,40 m) est un étang : motifs brodés qui nagent sous la laine, vraies rides, poil qu'on brosse, frange.
## Les gestes
Tirer vers le bas depuis le bas de l'écran (un rond de points d'or montre où ira le pompon), lâcher. Attendre les petits coups, toucher
quand le pompon plonge. Garder le doigt pour ramener, le lever quand le fil rougit (rien ne casse). La prise quitte la laine et prend
corps ; on la tourne du doigt, on la garde (panier) ou on la relâche (elle redevient motif). Carnet en bas à gauche.
La prise a un corps (profil d'épaisseur propre à chaque forme), un envers recousu, des fils qui pendent et des gouttes de laine ; on la
tourne dans tous les sens avant de choisir.
30 prises ; certaines selon l'heure ; la jumelle de la chaussette un autre jour. « La chose trop grande » n'est jamais vue en entier : le
tapis se bombe et passe sous nous, les bougies s'inclinent, un œil brodé s'ouvre une seconde. Pour la voir tout de suite : `?geant`.
## Fichiers
pe-regles.js (sans écran, `node essais.mjs`), pe-motifs.js (broderies au point, tuile de laine), pe-tapis.js (surface, frange),
pe-prises.js (motif gonflé en volume), pe-jeu.js (jeu `JX` nommé `peche`), images/tapis.webp (le tapis peint, le même que dans les vues
d'ensemble), images/carpes.webp (six carpes peintes, détourées par `detourer.py`) ; les autres carpes en dérivent ;
images/prises.webp (planche peinte des autres prises, 5 × 4 ; sans elle, elles sont brodées par le code).
`node construire.mjs` → index.html et peche-autonome.html (`?heure=21` pour choisir l'heure).
## Dans la pièce
Lire la fiche `peche` des objets de jeu de la pièce :
`PE.ouvrir(hote, { pose: { pos: origine, cap: az }, vue: { pos: camera.pos, az, el, champ }, decor: { env, loin, flammes }, image, planche })`.
Vue d'usage par défaut identique à la caméra de la pièce (œil à 1,25 m, assis au bord, site -17°, champ 46). La brique dessine tout le
tapis (opaque), haut de l'image côté joueur, comme la peinture de la pièce. Canapé-barque et table au bord restent dans le décor
(carte `loin`). Sans `seul:true`, ni sol, ni coussins, ni mur. Traces : `jx.peche`. Endormi : aucun calcul.
