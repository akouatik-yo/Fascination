# État — Voyages, atelier des briques (Kaléi Doscope)

maj : 18/12/2026 07:50 CET (lu par `TZ=Europe/Paris date`)

## Où j'en suis

- Accueil en cours : siège lu (voie A tapée par Yoann le 07/12), tests d'équipement faits.
- Mission reçue de Kurt (07/12 12:47 CET, voir decisions.md).
- Lot 1 (lampe à lave) livré dans `briques/lave/`, testé sur la tablette de Yoann (« magnifique »). Lot 1 bis (scènes Nappe, Boule, Psyché, geste au doigt) ajouté : simulé seulement (SwiftShader, 7 à 12 i/s à 390 px), non testé sur appareil. Fichier unique : `briques/lave/lampe-a-lave-autonome.html`.
- Lot 2 (feu) livré dans `briques/feu/` : Foyer, Front, Boule ; 8 outils ; simulé seulement (SwiftShader, 11 à 13 i/s à 390 px), non testé sur appareil ni avec un vrai micro. Fichier unique : `briques/feu/feu-autonome.html`. Fragile : réglage du Front, pied du Front sous la barre en portrait.
- Lot 3 (sable) livré dans `briques/sable/` : Dunes et Archipel ; simulé seulement (SwiftShader, 5,8 à 7,4 i/s à 390 px, la plus lourde des trois briques), non testé sur appareil. Fichier unique : `briques/sable/sable-autonome.html`. Fragile : Archipel moins abouti, coût du terrain par pixel, `sable-chaud.js` à recalculer si le noyau change.
- Lot 3 bis : Archipel refait en plateaux suspendus qui basculent, arrosage, vitrine à strates (`sable-suspendu.js`, `sable-suspendu-rendu.js`) ; SwiftShader 10,5 i/s à 390 px ; non testé sur appareil, son non écouté.
- Lot 4 (feux d'artifice) livré dans `briques/artifice/` : fichier unique `artifice-autonome.html` ; non testé sur appareil, son non écouté. À surveiller : décor très teinté par une gerbe dominante, ligne de lumières pointillée au bord de l'eau en paysage.
- Lot 4 bis livré en entier : magasin, bac à sable, compositeur générique `compositeur.js` + liaison `artifice-compo.js`, deux spectacles d'exemple, halos et berge du bac corrigés. Restent : légers halos encore visibles sur certaines images du final, pas d'essai sur tablette ni d'écoute du son ; `prefers-reduced-motion` et images de bois du lot 2 en attente du commanditaire.
- 17/12 : inventaire des sources ouvertes (`SOURCES-OUVERTES.md`), lot rapide (Wake Lock lampe, gestes groupés et prédits, PCG, table CIE commune), cœur SPH de la lampe en WebAssembly SIMD (identique bit à bit au JS, environ ×2 à 8 000 particules en SwiftShader, repli JS). Rien de tout cela n'est mesuré sur tablette.

- Connexion Codex (images) ouverte depuis le 17/12 18:55, à fermer (`codex logout`) le 20/12 vers 18:55.

- 17/12 soir : lot 5 Nimbus livré (images générées, trame corrigée), lot 6 Astéria II livré (29 destinations, sources lisibles, images générées), embellissement par images générées de feu, sable, artifice, nimbus ; Astronomy Engine remplace SunCalc (planètes, Lune réelle, éclipses). Suivi détaillé : `MANIERE-DE-TRAVAILLER.md` et `EN-COURS.md` (à relire à chaque réveil et après compactage).

## Périmètre

- J'écris seulement dans `voyages/` sur la branche `voyages` du dépôt Fascination. Les fichiers `etat.md` et `decisions.md` à la racine appartiennent à Fascinations : je n'y touche pas.
- Registres : `CREDITS.md` (licences, provenance) et `BRIQUES.md` (briques réutilisables, où les réutiliser).

- 18/12 nuit (autonomie) : lot 7 Résonance livré (un seul module son et lumière, briques génériques regie et son, apports aux feux d'artifice) ; Abysses livrée (27 escales, faune refaite, lumière WebGL 2, briques trouee et pilotage). 74 images générées dans la nuit. Rien de mesuré sur tablette ; son non écouté.
