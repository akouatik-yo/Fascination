# La Terre sous cloche — notes de l'atelier
Globe en diorama (relief, jour et nuit, météo simulée, Lune et ses missions), né d'un duel en quatre manches, puis réuni à partir des deux versions. S'ouvre seule ou DANS Astéria (contrat plus bas) ; pas d'objet à elle dans la boutique.
- Pile différente des autres briques : React, TypeScript, Vite. `npm ci --ignore-scripts && npx vite build` → `dist/index.html`, autonome et hors ligne (environ 20 Mo). `node_modules` et `dist` ne se commitent pas.
- « Mesurer » : dans Réglages, environ 50 s. Les lignes en retrait rejouent la vue la plus lente en retirant une chose à la fois : celle qui remonte désigne le coupable.
- Licences à surveiller avant une diffusion : climats Köppen-Geiger (citation exigée, sans licence nommée), relief Mapzen (attribution). Détail : `src/ui/credits.ts`, à recontrôler en ligne.
- Jamais vérifiés sur l'appareil : son, plein écran, photo HD, tour du monde entier, import de fichiers, demi-précision des couleurs (`mediump`, sans effet en rendu logiciel).
- 26/12, demandes du commanditaire : plus d'avions ni de navires (application, données, sons, crédits) ; « Nuit des lumières » et « Chasseur d'Aube », qui étaient dans leur panneau, sont dans « Temps ». Sous la cloche : ni petite Lune, ni orbite, ni nom ; cloche levée : elles apparaissent, sur un ciel étoilé décoratif (`stage/Stars.ts`, pas un catalogue).

## Fluidité (la carte graphique est le frein)
- Relief : pente calculée sur la terre seulement ; au cœur d'un encart, les textures du globe ne sont plus lues ; bruits fins lus seulement là où ils se voient ; météo et latitude lues par sommet ; couleurs en `mediump` ; relief dessiné après les arbres.
- Nuages : carte cubique lue par direction (plus de calcul de face) ; un bruit après l'autre, arrêt dès qu'il ne reste rien ; grands coins de ciel clair sautés ; image reprise si la vue a bougé de moins d'un tiers de point (`Engine.airMoved`).
- Image : couleurs finales à la définition du décor, puis une simple pose en pleine définition avec la cloche ; flou en demi-définition.
- Cadence : `Engine.loop`. En pause, une dernière image nette puis plus rien (avant : la définition changeait, ce qui redemandait une image, sans fin). Vue immobile et temps qui passe : environ 10 images par seconde.
- Définition : `Engine.tune`, une finesse par sorte de vue (planète, relief de près, Lune) ; objectifs 40 et 30 images par seconde.

## Préparation
Tout se fait par morceaux (`data/pace.ts` : `pause` rend la main, `drain` attend la carte graphique sans bloquer). Les images quittent le script pour des balises de texte (`vite.config.ts`), sont décodées par des travailleurs, puis versées bande par bande dans des textures réservées vides : aucune copie intermédiaire. Les canevas restent cachés jusqu'à la première image.

## Contrat avec Astéria
Adresse `#asteria&date=<ISO>`, dans une iframe. La page envoie à `parent` `{ voyages: "terre", dire }` : `avance` (`part`), `pret`, `retour` (`date`), `erreur`. Elle reçoit `dormir` et `reveil` (`date` : retour à la vue d'ouverture, cloche levée). `window.voyagesBack()` rend vrai si un niveau a été remonté.
À garder pareils des deux côtés (`vueTerre` dans `asteria-scenes-mondes.js`) : `Engine.openingLon`, latitude 26°, axe 23,44°, distance 5,75 et champ de 30° (rayon de la planète : 0,28 hauteur d'écran, en paysage).
