# Abysses → Fascinations : le générateur de méduses (note A3)

Ce que la faune d'Abysses pourrait apporter à la machine `app/js/machines/s-abysses.js` de Fascinations (« Les Abysses · bioluminescence des profondeurs », WebGL2, créatures additives dans une cible HDR, portraits dans le noir, descente de 0 à 4 000 m). Relecture scientifique à faire avant tout portage.

## Ce que Fascinations a déjà
Cloches maillées (profil, pulsation, lobes, canaux) cerclées de lumière par effet de bord, tentacules en chaînes souples, photophores en points, halo et ACES. Tout y est **additif** : une méduse est une lumière, jamais une matière.

## Ce qu'Abysses ajoute (fichiers `abysses-faune-reelle.js`, `abysses-especes.js`)
1. **Une matière, pas seulement une lumière** : gel translucide éclairé des deux faces, lobe de contre-jour, absorption de l'eau sur l'aller-retour du projecteur (le rouge meurt le premier), pigment presque opaque des coronates, estomac sombre vu au travers. C'est ce qui rend la lampe intéressante : sans elle, une Periphylla est noire ; avec elle, elle est pourpre.
2. **Des profils de cloche nommés** (`Gel.prof`) : disque, casque, cône, globe, dé à coudre, sac qui s'ouvre et se referme, orbe, voile, étoile ; plus des traits optionnels : sillon coronal et lappets découpés en pétales, bouton apical, trompe souple, canaux irisés, réseau de mailles, salves de nage. Une espèce = une ligne de données (`JSPEC`).
3. **Des signatures lumineuses fidèles aux observations publiées** (Herring & Widder 2004 pour les coronates) : points du dôme puis onde qui monte au sillon et s'y partage (Nausithoe), V sur les lappets (Paraphyllina), sillon puis scintillement (Periphylla), points puis vague qui s'étale (Periphyllopsis), fronts bleus qui tournent autour de la couronne (Atolla, trois espèces sur une même machine), particules sécrétées qui restent dans le sillage (Atolla parva, Pelagia, calmar vampire, holothurie nageuse).
4. **L'étiquette de la preuve** sur chaque fiche : lumière émise documentée, réfléchie seulement (Halitrephes : son « feu d'artifice » n'existe que dans le faisceau ; il disparaît phares éteints), émission interprétée, espèce imaginaire.
5. **Des animaux qui ne sont pas des méduses** : siphonophore en colonie (cloches nageuses, tige, cormidies, onde qui court de proche en proche), calmar vampire (cape retournée en « ananas », nuage de mucus bleu), ver à lumière jaune (Tomopteris), holothurie nageuse, cinq poissons sur une classe paramétrée, essaim d'amphipodes.
6. **Le sillage lumineux** (`abysses-etat.js`, `sillageUpdate`) : le plancton s'allume dans le remous de la coque, des nageurs et du doigt.

## Proposition pour Fascinations
- Une scène **« Sous la lampe »** dans `s-abysses.js` : la même créature dans le noir (sa seule lumière) puis sous la lampe (sa matière et sa couleur), avec l'étiquette de la preuve. Le gel deux faces et l'absorption par canal demandent un passage non additif (pré-multiplié) pour les tissus, à côté de la passe additive existante.
- Les **signatures** se portent telles quelles : ce sont des points sur la surface de la cloche, calculés au processeur.
- Coût mesuré ici (rendu logiciel, indicatif) : une méduse du générateur ≈ 2 100 sommets de cloche + rubans ; la colonie de Praya ≈ 2 900 sommets ; le tout tient dans l'ancien WebGL 1 d'Abysses sans extension.
- Licences : code écrit pour Voyages (dépôt GPL-3.0) ; motifs psrdnoise (MIT, Gustavson et McEwan) déjà présents dans Fascinations.
