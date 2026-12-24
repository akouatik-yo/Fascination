# Badaboum & Fils : contrat
Une page, une globale `BF`, scripts classiques `bf-*.js` ; dessin de Fracas (`FC.encre`, `FC.encrer`, effets, décors ; `../fracas/fc-*.js`, lecture seule). Unités RÉELLES en mètres (un étage = 3 m) ; y en haut, x à droite, z vers la caméra.

## 1. Idée centrale : le film calculé d'avance
On prépare (rien ne bouge), puis on tire. Pendant le compte à rebours, un TRAVAILLEUR simule en avance et remplit un « film » (poses de tous les morceaux + événements). L'affichage lit ce film avec interpolation : fluide, ralenti à volonté, retour en arrière, plusieurs caméras, revoir. Le téléphone et la tablette n'ont jamais à simuler et dessiner dans la même image.

## 2. Structure (bf-structures.js ; sans DOM)
`BF.structures[id] = { nom, batir(params) → S }` ; `S = { elements:[{ id, genre:'poteau'|'poutre'|'dalle'|'mur'|'noyau'|'facade'|'cable'|'arche'|…, x,y,z, l,h,p, ry?,rz?, matiere:'beton'|'acier'|'brique'|'bois'|'verre'|'pierre', etage, travee, porteur }], noeuds:[{a, b, aire, resistance}], accroches:[{id, element, x,y,z}] (où une charge se pose) , decor:[…] }`.

## 3. Moteur (bf-moteur.js, bf-charges.js, bf-travail.js ; tourne dans Node et dans un Worker)
- Avant tir : `BF.analyse(S) → { charge par élément 0..1 }` (qui porte quoi : pour colorer la vue en coupe et l'indice).
- `BF.simuler({ structure, charges:[{ accroche, type, t(ms) }], voisins, zone, graine }, surTranche) → film` ; `film = { pas, n, poses: Float32 (x,y,z,qx,qy,qz,qw) par morceau et par image, morceaux:[{ element, forme, matiere, taille, né:t }], evenements:[{ t, type:'charge'|'rompt'|'fissure'|'choc'|'touche-voisin'|'poussiere'|'debris'|'calme', x,y,z, force }], bilan }`.
- `BF.charges[id] = { nom, caractere, role, bruit, poussiere, effet }`.
- `bilan` : part démolie, voisins touchés, hors zone, bruit maximal, poussière, hauteur du tas, durée ; objectifs remplis.

## 4. Mission (JSON, `missions/<nn>-<nom>.js`, `BF.missions.push`)
`{ id, nom, client, phrase, structure:{id, params}, decor, voisins:[{ id, modele, x, fragile }], zone?, stock:{timide:3,…}, bruitMax?, poussiereMax?, objectifs:[…], etoiles:[…], solutions:[{ nom, charges:[…] }], ratees:['…'], bravo }`

## 5. Rendu (bf-rendu*.js, bf-poussiere.js, bf-ville.js)
`BF.scene(canvas) → s` : `s.coupe(S, charges, analyse)` (préparation), `s.film(film)`, `s.a(temps)`, `s.plan('large'|'pied'|'voisin'|'ciel'|'dedans')`.

## 6. Jeu (bf-jeu.js, bf-prepa.js, bf-constructeur.js, bf-bureau.js, bf-son.js) — vague 2

## Ajouts
