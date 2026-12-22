# La Lettre dans le sirop : notes

Contrat entre les fichiers : `CONTRAT.md`. Crédits : `LICENCES.txt`.

## Ouvrir, assembler, contrôler
- `banc-<id>.html` : un banc seul ; `index.html` : le tout (`node construire.mjs`, qui écrit aussi `sirop-autonome.html`).
- Les images ne passent pas dans WebGL depuis un fichier local : ouvrir `sirop-autonome.html`, ou servir `voyages/briques/`.
- `node banc.mjs <dossier> [--taille 1280x800] [--autonome]` : parcours de la coquille, de la presse et du livre.

## Coquille, presse, livre, son (agent C)
- `si-noyau.js` globale, encres, lumières, états, `ctx`, banc seul. `si-interface.js` coquille (`SI.demarrer`), bouchons.
- `si-presse.js`, `si-presse-gl.js` : technique choisie avant de poser ; la cuve est lue à l'image suivante puis la page
  s'imprime en 6 bandes pendant que la feuille repose. Une fois retournée : Retoucher (tourner, miroir, image, force),
  Garder, Une autre (et Superposer après être revenu à un instant). Toucher une volute rouvre la cuve ; appui long : loupe.
- `si-essai.js` champ d'essai de la presse (allée de Kármán analytique) : sert sans cuve. Ce n'est pas un solveur.
- `si-livre.js` le petit livre (reliure de toile, pages tournées au doigt, réouverture, différences ou volet ; `coffre`,
  36 planches au plus, état compressé). `si-son.js` le son, muet au départ.

## Reste à faire
Deux vents et passages sur les vraies cuves (quand le solveur est fini), Deux lettres (A), le spectacle.

## Limites
- Essayé seulement en rendu logiciel : aucune mesure sur tablette ; le son n'a jamais été écouté (crêtes mesurées hors ligne).
- La marge d'une planche se règle dans les réglages de la presse (banc seul) : la coquille ne les montre pas.
