# Le Blob : contrat
Une page, une globale `BL`, scripts classiques `bl-*.js`. Le monde est un plateau horizontal en CENTIMÈTRES : x vers la droite, z vers le spectateur, y vers le haut ; le plateau de base fait 32 × 20, centre en (0, 0, 0).

## 1. Idée centrale : un seul corps, deux aspects
- **Le corps** (`bl-corps.js`, sans DOM, tourne dans Node, dans la page et dans un travailleur, graine donnée = même histoire) décide de tout ce qui est VIVANT : où est la matière, où elle va, ce qu'elle mange, ce qu'elle oublie. Champ sur grille (1 mm par case) + graphe des veines.
- **Le vrai** (`bl-vrai.js`) dessine ce champ tel quel : éventail, voile troué, veines, courant qui s'inverse.
- **La gélatine** (`bl-gel.js` matière, `bl-gel-rendu.js` dessin) est une masse épaisse de particules qui cherche à occuper la forme du corps, mais garde sa propre physique : on la pousse, on l'étire, elle tremble.
- Bascule : la gélatine s'affaisse en pellicule et le vrai apparaît dessous (1 à 2 s), et l'inverse. La forme générale, les flocons et l'histoire sont conservés.

## 2. Le corps
`c = BL.corps({ monde, graine })` ; `c.pas(dt)` (pas fixe interne) ; `c.photo()` / `c.reprendre(photo)`.
`monde = { l, p, murs:[{x,z,l,p,h}|{ligne:[[x,z]…], e}], flocons:[{id,x,z,r,reste}], sel:champ, lumiere:champ, relief?:champ, interdit?:champ }`
Champs lisibles, `c.nx × c.nz`, Float32Array : `c.masse` (matière), `c.veine` (rayon de la veine en cm, 0 ailleurs), `c.debit` (signé : change de signe à l'inversion), `c.phase`, `c.trace` (mucus). Graphe : `c.graphe() → { noeuds:[{x,z}], aretes:[{a,b,points,rayon,debit,vivante}] }`.
Gestes : `c.nourrir(x,z,r)`, `c.retirer(id)`, `c.saler(ligne)`, `c.gommer(x,z,r)`, `c.eclairer(x,z,r)`, `c.couper(x1,z1,x2,z2)`, `c.fragment(x,z,r)`. Événements : `c.surEvenement({type:'contact'|'enveloppe'|'inversion'|'coupure'|'fusion'|'relie'|…, x, z})`.

## 3. La gélatine
`g = BL.gel({ n, monde })` ; `g.cible(champ, nx, nz, l, p)` (forme cherchée, facultative) ; `g.solides(liste)` (boîtes, cylindres, plans qui la contiennent ou qu'elle contourne) ; `g.objets` (corps légers poussés, collés, avalés : `{id, forme, taille, densite, x,y,z,q, avale:0..1}`) ; `g.doigt(id, {origine, direction}|null)` ; `g.couper(plan)` ; `g.verser(x,y,z,volume)` ; `g.pas(dt)`.
Rendu : `r = BL.gelRendu(gl|renderer, {qualite})` ; `r.dessiner({camera, fond, profondeur, lumieres, couleur})` : la scène derrière et les objets avalés se voient au travers, déformés et teintés.

## 4. Saint-Flocon (papier : `SAINT-FLOCON.md`) — même gélatine, autre échelle, dans un bourg de solides

## Ajouts
- 10:43 D : `SAINT-FLOCON.md` écrit. Pour G (vague 2) : rayon des particules réglable avec le volume (n fixe) ; solides avec jour de 1 cm sous une boîte ; adhérence aux façades sous le doigt ; positions des particules relisibles/rejouables (extraits de 3 s, Int16).
