# Les Îles de la casserole : notes

Contrat : `CONTRAT.md`. Assembler : `node construire.mjs` (`--essai` pendant le travail à plusieurs).
Contrôles : `node verif-plaque.mjs` ; `node banc.mjs 390x844 <dossier>` après assemblage.

## Archipel (il-plaque.js, il-carte.js, il-archipel.js)
- Point chaud fixe en (0, 0) ; tout dépôt est gardé dans le repère de la plaque (transport exact). Grille 768² à 1,5 km,
  recentrée quand la source s'en écarte de 180 km (les monts sortis de la grille sont oubliés).
- Simplifications annoncées : un volcan actif à la fois, qui lâche son conduit à 112-126 km de la source ; bouclier à profil
  imposé (bras de rift et coulées en bruit), volume exact ; enfoncement local proportionnel à l'épaisseur (pas de vraie
  flexion de plaque) ; bombement fixe autour de la source ; érosion proportionnelle à l'altitude, ravinée par un bruit ;
  corail à vitesse fixe sur les hauts-fonds, plus vite face au large. Tous les départs sont synthétiques.
- La carte dessine un grain fin (ravines, houle, écume, nuages, filets de lave) qui n'est pas dans le champ calculé ;
  les ombres utilisent une exagération verticale.
- Sauvegarde : graine et journal des consignes, rejoués (quelques centaines d'octets ; la reprise d'une longue histoire
  peut prendre quelques secondes).

- La pluie creuse en deux temps : des vallées rayonnant du sommet de chaque volcan, et des rivières (loi en puissance du
  débit et de la pente, d'après A. Howard, 1994) qui portent les sédiments à la mer. Au-delà de 3 600 m, la plaque plie
  davantage sous le poids.
- Relief 3D (il-archipel3d.js) : le rendu du paysage employé sur une maquette au 1/40, hauteurs exagérées 2,2 fois (annoncé),
  brume d'horizon peinte sur la toile 2D, nuages posés aux sommets (dessinés, pas calculés).
- Vignettes des départs : `node vignettes-archipel.mjs` après toute retouche du modèle ou de la carte.
- Avec l'âge, la roche s'affaisse en plus (520 m par Ma après 1,2 Ma, 2 900 m au plus) : règle choisie pour aller du bouclier
  à l'île découpée puis aux récifs en quelques Ma, bien plus vite que dans la nature.
- L'état contient un point de contrôle du modèle (0,6 à 1 Mo) : reprise immédiate et exacte.

## Reste à faire
Spectacle « Le grand voyage des îles » (après l'assemblage), relais `ctx.partage` entre `ile` et `temps`, essai du son à l'oreille.
