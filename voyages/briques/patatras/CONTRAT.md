# La Maison Patatras : contrat
Une page, une globale `MP`, scripts classiques `mp-*.js`, bâtie sur le moteur et le rendu de Fracas (`FC`, `../fracas/fc-*.js`, lecture seule). Unités de Fracas (m, kg, s ; y en haut, x à droite, z vers la caméra). Pas de canon.

## 1. Une machine (JSON, `machines/<id>.js`, `MP.machines.push({...})`)
`{ id, nom, tache, mot, piece, montage:'libre'|'mur'|'porte', decor, objets:[…], liens:[…], depart:{objet, geste:'pousser'|'lacher'|'tourner'|'allumer', dx,dy,dz, force}, but:{…comme FC}, etapes:[{ objet, evenement, avant:s, nom, plan? }], sansFin?:true, reparer:{ manquent:[ids], reserve:{piece:n}, solutions:[[{piece,x,y,z,ry}…]…] }, saboter:[{ deplacer:id, vers:{…}, promesse:'…' }], bravo, ratees:['…'] }`
- `objets` et `liens` au format de Fracas (types de `FC.types` et de `MP.pieces`).
- `etapes` = la suite attendue ; si l'étape suivante n'arrive pas dans son délai et que tout est calme : PANNE à cette étape.
- `montage:'mur'|'porte'` : mécanique plane, z bloqué (Rapier : translation z et rotations x, y verrouillées), profondeur de 0,1 à 0,5 m, caméra de face. `libre` : 3D complète.

## 2. Moteur (mp-moteur.js, mp-pieces.js ; sans DOM, tourne dans Node)
- `MP.pieces[id] = { nom, famille, taille, prix?, reglages:[{id, nom, min, max, pas}], poignees, fabrique → objets/liens Fracas, sens:'d’où ça part, où ça agit' }` : pièces prêtes à poser, FIABLES, avec réglages (longueur, pente, tension…).
- `MP.monter(machine, graine) → m` (monde FC enrichi) : `m.lancer()`, `m.pas()`, `m.etape` (indice), `m.actif` (position et rayon de l'action, pour la caméra), `m.panne` (`{etape, objet, x,y,z, indice}`), `m.pichenette(x,y,z,dx,dy,dz)` (comptée), photos automatiques à chaque étape : `m.revenir(etape)`.
- `MP.eprouver(machine, n) → { reussites, duree, etapes }` : n essais avec de petites perturbations (±2 mm, ±1 %, pas de temps identique). Une machine livrée réussit au moins 19 fois sur 20.

## 3. Rendu (mp-rendu.js, mp-objets.js, mp-decor.js, mp-betes.js)
`MP.scene(canvas) → s` (autour de `FC.scene`) : `s.monde(m, machine)`, `s.dessiner(alpha, dt)`, `s.suivre(m)` (caméra d'action : anticipe la pièce suivante, plans larges et gros plans, ralenti proposé par `s.ralenti` 0,2..1), `s.modele(piece)`. L'oie et la souris : `MP.oie`, `MP.souris` (réagissent aux événements).

## 4. Jeu (mp-jeu.js, mp-atelier.js, mp-maison.js, mp-son.js) — vague 2
La maison en coupe est le menu. Atelier : bac de pièces, poser, tourner, régler, relier par ficelle, essayer, reprise juste avant la panne, sauvegardes `voyages.patatras.*`.

## Ajouts
