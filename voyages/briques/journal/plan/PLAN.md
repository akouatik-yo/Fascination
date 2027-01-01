# Plan des nouveaux essais (rien n'est codé)

Bases : `experiences.json` (1 690 expériences), `MESURES.md` (doublons et manques), `seances.json` (essai complet déjà découpé).

**Règle.** Chaque mesure a un seul propriétaire. L'ouverture n'est chronométrée que dans 1 et 2. La fluidité des scènes lourdes, dans 3 et 4. Le son, à l'oreille, dans 1 et 2. Ailleurs on traverse sans mesurer.

## a. Douze parcours thématiques (10 min au plus)

| n° | parcours | contenu | question précise | qui |
|---|---|---|---|---|
| 1 | Tour des modules A | 22 modules : entrer, 4 s, son 5 s, sortir | Ouvre-t-il vite, sort-il proprement, le son est-il bon ? | robot + oreille |
| 2 | Tour des modules B | les 21 autres, même pas | la même | robot + oreille |
| 3 | Lourds : matières | Eau, Lave, Sable, Îles (Terre, L'île), Sirop (cuves), Graveur, Abysses, Mycélium, Feu (géant) | Tient-on 30 images/s, sans arrêt de plus de 0,5 s ? | robot |
| 4 | Lourds : décors et jeux | Fracas (un niveau, un Armageddon), Astéria, Paillasse, Phare, Lucioles, Rouages (tourbillon, effeuilleuse), Refuge, Badaboum (chute), Auberge, La Note (concert), Kaléidoscope (nef) | la même | robot |
| 5 | Gestes au doigt | un geste propre par famille : peindre, lancer, malaxer, crever, remuer, tourner, deux doigts | Le doigt obtient-il ce qu'il vise ? | toi |
| 6 | Ateliers | Feu, Maladroits, Fracas, Grenier, Patatras, Artifice (composer), Rouages (établi) | Peut-on construire puis essayer sans aide ? | toi |
| 7 | Micro, caméra, capteurs | autoriser, refuser ; bulles, feu, sable, orchestre, Résonance, Aquarêve, Hérisson | La voix et le geste pilotent-ils ? Le refus est-il bien dit ? | toi |
| 8 | Sauvegardes et profils | Garder puis rouvrir, fichiers, carnet, Mes créations, changer de profil | Retrouve-t-on exactement ce qu'on a gardé ? | robot, puis toi |
| 9 | Menus, plan, réglages | la brique commune une fois, réglages généraux, plan d'un module à l'autre | Un bouton fait-il ce qu'il dit, partout pareil ? | robot + œil |
| 10 | Manette | doigt lumineux, boutique, manettes virtuelles (Grenier, Fracas, Maladroits, Rouages, Artifice) | Peut-on tout faire sans toucher l'écran ? | toi |
| 11 | Retour et coupures | retour Android à chaque étage, accueil, écran éteint, appel | Revient-on au bon endroit, sans son fantôme ni noir ? | toi |
| 12 | Durée et chaleur | UNE série : Fracas 10 fois, puis 8 lourds, puis 3 min de rêverie | La fluidité et la mémoire tiennent-elles ? | robot |

Le manoir a son propre tour, en plus, quand il est stable (voir e).

## b. L'essai complet : une courte étape par expérience

- Étape : ouvrir, faire le geste, voir la preuve, photo, note possible, sortir. 5 s de mise en place comprise.
- **Robot : 1 070 étapes, environ 6 h, 43 séances.** Scènes, réglages, actions, fiches, exports, boutons communs.
- **Toi : 620 étapes, environ 6 h 40, 48 séances.** Niveaux (156, dont 80 de Fracas), modes, gestes, ateliers, outils, voix, capteurs.
- Séances de 9 min utiles. Reprise à l'étape exacte (le robot le sait déjà). Les « jamais essayées » passent en premier dans chaque module.
- Les boutons communs, module par module, répondent à « est-il branché ici ? ». Le parcours 9 juge la brique elle-même.
- Une scène déjà mesurée en 3 ou 4 est seulement prouvée, pas remesurée.

## c. Ce que juge qui

- **Le robot seul** : ouverture, images/s, arrêts, noir, panne, scène présente, réglage pris, fichier produit, sauvegarde relue, sortie, son présent (niveau, coupures).
- **Toi** : beauté, son à l'oreille, précision du doigt, plaisir, clarté, chaleur en main, micro, caméra, manette, capteurs.
- Le bouton orange (`remarques`) remplace la pastille : note vocale ou écrite, avec image, à tout moment. Il faut qu'il reçoive le numéro d'étape et l'identifiant de l'expérience.

## d. Crochets manquants, du plus utile au moins utile

1. Scène visible dans la page : `menu.js` écrit `document.body.dataset.scene` après `aller` et `rafraichir`. Une ligne, 440 scènes prouvables. Aujourd'hui `MENU.courant.cfg.scene()` existe, mais le robot ne sait vérifier qu'un sélecteur.
2. Preuve par variable dans le robot (état d'une bascule, d'un choix, d'un outil via `MENU.courant.elements(zone)`).
3. Profil d'essai jetable, où le robot a le droit d'enregistrer, exporter et supprimer (interdit aujourd'hui).
4. Évènement d'export (`nom`, `taille`) dans `socle/exporter.js` et les exports faits à la main.
5. Verdict de jeu commun : `window.VOYAGES_JEU = { niveau, etat }` (Fracas, Badaboum, Patatras, Grenier, Feu, Cherche).
6. `VOYAGES_SON_MESURES` partout (seuls Artifice et Maladroits ont le moteur commun).
7. `VOYAGES_PREPARE` pour toute préparation longue (présent : Astéria, Cristal, Îles, Lucioles, Orchestre, Phare, Refuge).
8. Appels directs aux niveaux et ateliers (comme `FC.ouvrirNiveau`) pour Badaboum, Patatras, Grenier, Feu.
9. `voyagesBack` vérifié module par module.
10. Manoir : lieu et vue courants lisibles, et `DM.aller` pour s'y rendre.

## e. Ordre de construction

1. Crochets 1 à 3. Vérifier `#scene=` et les preuves marquées « à vérifier » (1 489 sur 1 690), par un passage à blanc, quand la machine est libre.
2. Brancher le bouton orange et le numéro d'étape.
3. Un lecteur d'`experiences.json` qui fabrique les étapes (scènes et menus d'abord). Plus de listes écrites à la main.
4. Parcours 1, 2, 3, 4, 9 (robot). Puis 5 à 8 et 10 à 12.
5. Essai complet, module par module.

**Dépend du manoir** : entrées et sorties (1, 2), plan (9), retour Android (11), manette dans les volumes (10), tour du lieu (28 lieux, portes, dix passages secrets, plan, carnet, scènes finies). Les objets de la boutique et leurs points d'entrée ne doivent pas être écrits en dur. Tout ce qui vise un module par son dossier et sa scène est indépendant et peut se construire tout de suite.

## Limites de cet inventaire

Établi par lecture du code et des notes, sans navigateur. Les noms viennent des menus ; un bouton conditionnel peut manquer ou être en trop. Certaines entrées se recoupent (un export au menu et le même geste décrit à la main). Les durées sont des estimations.

## Mes décisions (01/01/2027, 22 h 20)
1. Un module se teste par son dossier et sa scène, sans passer par un lieu ; le manoir a son propre tour.
2. Par vagues : d'abord une expérience de chaque type par module.
3. Profil d'essai jetable : oui, isolé, jamais le profil d'une personne.
4. Seuil : 24 images par seconde tenues (la beauté passe avant la cadence, demande du commanditaire), aucun arrêt de plus de 0,5 s ; orange entre 18 et 24, rouge dessous.
5. **Les 1 690 preuves de fonctionnement se jouent d'abord ICI, sur la machine de l'atelier, sans le commanditaire** (ouvre, réagit, se ferme, rien de noir, aucune erreur), y compris les 80 niveaux de Fracas. Sa tablette ne sert qu'à ce que la machine ne peut pas dire : fluidité, chaleur, son, doigt, micro, caméra, manette, beauté. But : deux heures pour lui au lieu de sept, en courtes séances.
6. Ordre : crochets 1 à 3 et passage à blanc quand les rendus des trois pièces sont finis (la machine est prise).
