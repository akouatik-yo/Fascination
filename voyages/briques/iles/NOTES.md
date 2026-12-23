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

## Coquille et spectacle
- Au repos, l'image seule. La frise de l'archipel est en bas et se replie (repliée d'office en relief).
- Au plus quatre mondes ouverts à la fois ; les autres sont refermés, leur état gardé.
- « Le grand voyage des îles » (il-spectacle.js, environ 12 min) conduit les bancs par appliquer et regler, derrière un
  voile de matière. Essais : `IL.spectacle.lancer(app).porter(t)` place à la seconde t.

## Vieillissement et repères
Les hauts sommets éteints s'usent plus vite (pluie d'altitude, règle réglée pour tenir les repères d'Hawaï écrits dans
`verif-plaque.mjs` : aucun édifice de 4 Ma ou plus au-dessus de 1 600 m). Vers 3 Ma un édifice peut encore atteindre 2 500 m,
plus haut qu'Oahu au même âge : non borné.

## Cadence
dt = temps vrai (IL.noyau.ecoule, 0,5 s au plus) ; calculs à pas fixe rattrapés par plusieurs pas plafonnés ; le voyage
suit la brique voyage (juste dès 2 images par seconde). Un toucher est daté par l'événement (650 ms au plus).

## Ouvrir sans geler (23/12)
- Cause des gels de la tablette : à peu près moitié calcul (archipel : 310 pas de plaque, 2 s ici, 5 s là-bas ; L'île : le mont sous-marin),
  moitié compilation attendue (35 programmes pour L'île et Temps, 28 pour la casserole). La WebView n'a pas `KHR_parallel_shader_compile`.
- `N.travail(metier, donnees)` : travailleur bâti du texte des modules de calcul (`IL.module`, `IL.metiers`). Sans réponse : le banc calcule lui-même.
- Banc : `programmes(niveau)`, `contexte`, `donnees()` (facultatifs) décrivent ce qui se prépare avant `creer`. La toile préparée est `hote.toilePrete`.
- Coquille : `demander(id)` (onglets) garde le monde présent vivant jusqu'à ce que l'autre soit prêt, puis fondu ; `ouvrir(id)` ouvre tout de suite.
  Au repos, les autres mondes se préparent un programme à la fois.
- Un juge de qualité par monde ; ni l'ouverture ni la compilation ne sont jugées. « Normal » : 1,3 million de pixels au plus pour le paysage.

Sans gel (23/12) : le champ de départ de la casserole est étendu dans le travailleur (`IL.champ`, métier `champ`) ; le grand voyage attend que son premier monde et le programme du voile soient prêts avant de commencer.

Allègements (23/12) : la carte de l'archipel se peint en deux passes (relief et ombres dans une cible flottante, refaite quand le champ ou la vue change) ; les sauvegardes de la casserole et des plaques et le relevé de Nusselt se lisent dans un tampon (`etatBientot`, `nusseltBientot`), sans arrêter la carte.

## Reste à faire
Essai sur tablette, son à l'oreille.
