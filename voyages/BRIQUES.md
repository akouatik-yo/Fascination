# Briques — catalogue des techniques réutilisables

Une ligne par technique : ce que c'est, où c'est. **Le détail** (coût, licence, où la reprendre) est dans `archives/briques-detail.md`, mêmes titres : `grep -n -A6 "<titre>" archives/briques-detail.md`. Les interfaces exactes sont dans le `NOTES.md` ou le `CONTRAT.md` de chaque dossier, qui font foi. À chaque nouveau module : une section de cinq lignes au plus ici, le reste dans son `NOTES.md`.

## Lot 1 — lampe à lave (`briques/lave/`)
- Fluide de particules SPH en 3D, en worker — `lave-noyau.js ; LAVE_NOYAU(wasm).loopOf`
- Lancer de rayons dans un champ 3D (texture 3D 8 bits), éclairé par en dessous — `lave-rendu.js`
- Worker fabriqué depuis la source d'une fonction, avec repli dans la page — `lave-moteur.js`
- État chaud pré-calculé (démarrer « vivant ») — `lave-chaud.js ; lave-noyau.js`
- Mélanger les deux derniers états d'une simulation lente — `lave-moteur.js`
- Surfaces de révolution résolues par pixel (lampe et pièce sans maillage) — `lave-rendu.js`
- Le doigt filtré « One Euro » — `lave-moteur.js`
- Vue « chaleur » : une grandeur invisible en couche désignée — `lave-rendu.js`
- La même cire dans d'autres cuves, sous d'autres forces (scènes Nappe, Boule, Psyché) — `lave-noyau.js ; lave-chaud-scenes.js`
- Sauter les colonnes vides d'un volume (masque 2D envoyé avec le champ) — `lave-noyau.js ; lave-rendu.js`
- Ambiance lente et kaléidoscope d'image (Psyché) — `lave-noyau.js ; lave-rendu.js`

## Lot 2 — feu (`briques/feu/`)
- Halo sans carreaux : pyramide à 13 lectures, moyenne de Karis, remontée en tente — `feu-glsl.js ; FS.down`
- Étincelles en segments doux (au lieu de lignes ou de carrés) — `feu-glsl.js ; feu-moteur.js`
- Sels spectraux : couleur d'une flamme depuis ses raies et bandes — `feu-spectre.js`
- Détecteur de souffle au micro — `feu-son.js ; FEU_SON.Souffle`
- Bruit radial qui coule sans rayons — `feu-glsl.js ; FS.vol`
- Boule de feu en volume — `feu-glsl.js ; FS.vol`
- Front de feu sur toute la largeur — `feu-glsl.js`
- Filtrage B-spline cubique d'un champ agrandi — `feu-glsl.js`
- Décor peint avec sa carte de hauteur, éclairé par les flammes — `feu-moteur.js ; feu-glsl.js`
- Flamme procédurale WebGL1, comme repli — `feu-repli.js`
- Son du feu et du geste — `feu-son.js`

## Lot 3 — sable (`briques/sable/`)
- Passe « relief » à la définition du champ (une seule passe, deux sorties) — `sable-glsl.js ; sable-moteur.js`
- Rayons dans la poussière à partir de la hauteur d'ombre — `sable-glsl.js`
- Grains d'une simulation en worker, filés et « rembobinés » à l'instant affiché — `sable-glsl.js ; sable-moteur.js`
- Tampons rendus au worker (pas de déchets à chaque image) — `sable-noyau.js ; sable-moteur.js`
- Gestes sur un champ de hauteur — `sable-noyau.js ; sable-moteur.js`
- Brume de hauteur analytique et « mer de nuages » — `sable-glsl.js`
- Désert procédural jusqu'à l'horizon — `sable-glsl.js`
- Son du sable — `sable-son.js`
- État chaud d'un champ de hauteur, compressé par différences — `sable-noyau.js ; sable-chaud.js`
- Une variante de nuanceur par scène (rendu logiciel)

## Lot 3 bis — l'Archipel suspendu (`briques/sable/`, scène Archipel refaite)
- Plateau suspendu à loquet : le suspense d'un basculement — `sable-suspendu.js`
- Un champ de hauteur dans un repère qui tourne — `sable-suspendu.js ; sable-suspendu-rendu.js`
- Le sable mouillé : cohésion en cloche, fond lisse, secousse qui brise les ponts — `sable-suspendu.js`
- Ruissellement, ravines et tours en gouttes — `sable-suspendu.js`
- Bassin à strates : automate en coupe, vidange par marche des vides — `sable-suspendu.js ; sable-suspendu-rendu.js`
- Une boucle fermée et gouvernée (rien ne se vide, rien ne déborde) — `sable-suspendu.js`
- Chaîne en maillons, qui frémit — `sable-suspendu-rendu.js`
- Ombres de rectangles inclinés, analytiques — `sable-glsl.js ; sable-suspendu-rendu.js`
- Viser des plateaux inclinés au doigt — `sable-moteur.js`

## Lot 4 — feux d'artifice (`briques/artifice/`)
- Persistance rétinienne par le mélange (deux constantes de temps, dépôt du segment parcouru) — `artifice-moteur.js ; artifice-glsl.js`
- Recettes d'étoiles et sillage semé le long du segment — `artifice-sim.js ; artifice-catalogue.js`
- La lumière des éclats : groupes de particules devenus lumières — `artifice-sim.js ; artifice-glsl.js`
- Fumée éclairée sur le processeur — `artifice-sim.js ; artifice-glsl.js`
- Reflets d'un plan d'eau autour de la ligne d'eau de la profondeur des sources — `artifice-glsl.js`
- Décor cuit à deux sorties, projeté par la caméra des feux — `artifice-glsl.js ; artifice-moteur.js`
- « Devant » sans tampon de profondeur — `artifice-glsl.js ; artifice-sim.js`
- Spectacle sans fin en tableaux tirés — `artifice-spectacle.js`
- Son à la vraie distance — `artifice-son.js`
- Couleurs des sels avec continuum — `artifice-couleurs.js`

## Lot 4 bis — feux d'artifice : modèle de pièce, magasin, bac à sable, photo re-éclairée (`briques/artifice/`)
- Le bac à sable générique : poser, arranger, relier, allumer — `bac-a-sable.js ; BAC_A_SABLE.creer`
- Graphe d'allumage et propagation physique (chaleur, souffle, bascule) — `bac-a-sable.js ; artifice-sim.js`
- Une photo re-éclairée par des lumières mobiles (masques, profondeur déduite, occlusion au dépôt) — `artifice-glsl.js ; artifice-moteur.js`
- Cadrer une photo en portrait et en paysage, et prolonger son ciel — `artifice-moteur.js ; artifice-glsl.js`
- Un modèle de pièce piloté par les données — `artifice-pieces.js ; artifice-magasin.js`
- Des vignettes rendues par un second moteur, pas à pas — `artifice-page.js ; artifice-moteur.js`

## Lot 4 bis, phase B — le compositeur de spectacles (`briques/artifice/`)
- Le compositeur générique : une frise du temps à plusieurs pistes, au doigt d'abord — `compositeur.js ; COMPOSITEUR.creer`
- Caler un temps fort plutôt qu'un départ (l'hôte connaît la latence de l'évènement) — `compositeur.js ; artifice-compo.js`
- Une horloge tenue par la simulation, des départs placés dans le pas — `compositeur.js ; artifice-sim.js`
- Revenir en arrière dans une simulation qu'on ne sait pas rembobiner — `artifice-compo.js`
- Une musique de l'appareil, calée sur l'image ou sur le bruit — `compositeur.js`
- Garnir un décor calculé avec des morceaux d'une photo (la rive d'en face, un objet découpé par son masque) — `artifice-glsl.js`
- La lumière reçue par la fumée : pleine dans la gerbe, au carré de la distance au-delà — `artifice-sim.js`

## Lot 5 — Nimbus, le ciel et la foudre (`briques/nimbus/`)
- LUMIERE : le même éclat pour tout ce qui brille, sans réécrire le dessin — `nimbus-lumiere.js ; LUMIERE.creer`
- Une photo éclairée par ses propres éclats — `nimbus-lumiere.js ; nimbus-foudre.js`
- L'éclair complet, avec sa distance — `nimbus-scene.js`
- Un ciel au vrai lieu et à la vraie heure (SunCalc 2.1.4) — `suncalc.js ; LICENCE-suncalc-BSD2.txt`
- Nuages en volume et atlas de l'OMM (du module reçu) — `nimbus-ciel.js`

## Le refuge vivant (`briques/refuge/`, 18/12/2026)
Simulateur de créatures à fourrure sans organes ni membres, en micro-société, pour enfants. Deux villages en 3D texturée vus en coupe (grès à niches, talus à terriers) et un coin intime (le Refuge).
- **Rendu** (`rf-rendu.js`, `rf-fourrure.js`, `rf-corps.js`) : three.js 0.187, AgX, lumière commune décor + créatures, fourrure en trois niveaux (mèches de près, coquilles instanciées, velours), 12 formes du corps, contacts…
- **Kit de décor générique** (`rf-kit-decor.js`) : matériaux triplanaires, maillage de creux par champs de distance avec coupe, peau dissoluble, bauge, réservoir de fruits, eau, graphe de déplacement, ciel et ambiances…
- **Décors** : `rf-decor-desert.js` (grès, 16 niches, Refuge), `rf-decor-foret.js` (13 terriers, ruisseau, verger).
- **Esprit et société** (`rf-esprit.js`, `rf-societe.js`, `rf-culture.js`, `rf-mouvement.js`) : besoins, relations typées, cycle de vie, voyous, spécialités, règles du village, festin de la bauge, fusion permanente…
- **Langue et son** (`rf-langue.js`, `rf-voix.js`, `rf-son.js`) : langue de couinements, soupirs, ronrons et grognements, 42 mots, grammaire minimale, dérive cumulative par village ; voix à la taille ; ambiances ; branché sur `son/sortie.js`…
- **Interface** (`index.html`, `rf-interface.js`, `rf-carnet.js`, `rf-etat.js`, `rf-outils.js`) : interface enfant à pictogrammes, carnet (chronique, arbre des fusions, coutumes en images, trouvailles), coin des grands, sauvegarde v4 avec migration.
- Assemblage : `node construire.mjs` (et `--images` pour régénérer `rf-images.js`).

## Le Mycélium (`briques/mycelium/`, 19/12/2026)
- `moteur/` : moteur de colonisation réutilisable (`window.MYC` : `creer`, `pas`, `dessiner`, `semer`, `nourrir`, `tracer`, `gratter`, `onde`, `regler`, `etat`, `redimensionner`, `photo`, `exporter`/`importer`, événements)…
- Scènes 2D à interface commune `(env) → {frame, down, move, up, ui}` (ronds de sorcières, forêt souterraine, souche spaltée avec placages, rêverie et son spectacle de 13 min 30) ; `construire.mjs --brancher` produit l'autonome.
- Réutilisable : le moteur pour Cultures (moisissures), la boutique (mur moisi), toute expérience de croissance ; le décor de clairière et son spectacle.

## La Fourmilière (`briques/fourmiliere/`, 20/12/2026)
- Coquille et contenu : `index.html` + `fo.css` (chrome serif, médaillon, dock, tiroirs, feuilles, comme Arachnofolies, en tons de terre et d'ambre), `fo-interface.js` (accueil, dock Regarder / Outils / Expériences / Écouter / Fiche, légende vivante…
- `construire.mjs` : `node construire.mjs --images <dossier des PNG>` convertit (sols, coupes, décors, gravure) et détoure (planches), puis écrit `fo-images.js`…
- `voyages/outils/detourer.py` (réutilisable) : planche d'objets sur fond uni + grille connue, atlas transparent WebP et boîtes serrées ; `images/fo-planches.json` donne les noms et la taille réelle de chacun des 240 objets.
- Contrat avec le moteur : en tête de `fo-outils.js` (`FOU.creer`, `inst.vue/camera/outil/regler/monde…`). Réutilisable : le détourage de planches (toute brique à objets isolés), l'atlas à planches composées, la visite guidée en étapes (`FOU.experiences`).

## Plan croisé — briques communes et adoptions (20/12/2026)
Plan : `git show 805586b:voyages/PLAN-CROISE.md`. Chaque brique a son `NOTES.md` (API, exemple, adoptants) et une page de démonstration.
- **`socle/`** : garde de contexte WebGL (`SOCLE.gardeGL`), veille (Wake Lock, plein écran, interface qui s'efface, pause onglet caché), retour (`window.voyagesBack`), export (`SOCLE.exporter`…
- **Techniques** : `gl/` (socle WebGL d'après la Fourmilière), `tirage/` (halo en pyramide, AgX de Nimbus, épaule d'Abysses, ACES ; essai A/B), `qualite/` (juge qui baisse et remonte ; avec `cible: 30`, toujours donner les `seuils`, voir ses NOTES), bords lissés en une passe au lieu de ×4 (10 à 13 ms de moins par image : copier `eau/eau-lisse.js`, ou `KC.LISSE_GLSL` de `kaleidoscope/kc-noyau.js` quand une passe de tonalité existe déjà), `ciel/` (ciel de Nimbus, Lune réelle, éphémérides uniques)…
- **Expérience** : `ecrin/` (coquille d'interface, trois peaux, cadre peint accepté), `atlas/` (fiches illustrées ; `atlas-feuille` pour une `<dialog>`), `coffre/` (sauvegarde, export/import, mes créations), `voyage/` (barre de voyage…
- **Adoptions réalisées** : insectes → Arachnofolies (proies) ; flamme → Laboratoire (bec Bunsen ; la fumée d'origine est gardée, moitié moins dense, la brique fumée y reste désactivée car moins belle) ; atlas → Microcosmes, Cultures, Laboratoire…
- **Dette** : les `src/` des briques sont des copies ; à l'adoption, supprimer la copie du module et pointer vers la source unique. `regie/regie.js` garde deux textes à 11 px.

## Ruche (`briques/ruche/`, 21/12/2026)
Clicker narratif de 2 à 3 h, écran unique sans défilement. Moteur, récit et vues séparés : `ru-recit.js` (données et textes, contrat dans `CONTRAT.md`), `ru-moteur.js` (état, économie à pas fixe, interpréteur de conditions et d'effets…
- **Briques employées** : `aquarelle` (telle quelle), `ciel` (`CIEL_REEL` : azimut et hauteur du soleil à la date et à l'heure du jeu, latitude du centre de la France), `coffre`, `socle` (retour, exporter, polices), `son/sortie`…
- **À reprendre ailleurs** (apports de Ruche) : l'interpréteur de conditions et d'effets en données (futur module narratif `recit`), les sprites en deux pièces corps + ailes et les danses (futur `vols`…
- Boutique : entrée de catalogue seulement (le registre des essais du comptoir ouvre Ruche) ; le décor de la serre n'est pas modifié.

## houle (21/12/2026)
- `briques/houle/` : noyau de houle générique en C compilé en WebAssembly (`houle.c`, `houle-wasm.js`), repli JS identique au bit (`houle-repli.js`, produit par wasm2js), pilote en travailleur (`houle.js`), fond marin commun (`houle-fond.js`…
- 1D (bassin) : Green-Naghdi à dispersion améliorée, HLL, reconstruction d'Audusse ordre 2, estran, déferlement de Tissier ; batteurs (houle, spectre, groupe focalisé, solitaire, onde en N, impulsion, soulèvement)…
- 2D (plage) : eaux peu profondes ordre 2, houle JONSWAP étalée, suivi des crêtes (LAMES : H, h, pente, âge, peel, famille) ; pas de dispersion en 2D (à faire : Lannes et Marche 2015).
- `houle-recu.js` : accélère le solveur de la côte reçue (écart nul, pas 6× plus rapide).
- Utilisé par : `eau` (côte, plage, bassin). À réutiliser : mer de Nimbus, baie des feux d'artifice, futurs îles de la casserole, phare.

## Le Graveur à deux mains (`briques/graveur/`)
- **Matières d'atelier** (`gv-matieres.js`) : un seul nuanceur pour noyer verni (bois et vernis), laiton poli ou brossé (reflet étiré dans le sens du tour), acier, papier, plancher et mur…
- **Pièces en volume** (`gv-machines.js`) : formes tournées et moulurées, dalles, roues à dents en développante, corps rigides placés par une matrice, ombres douces. `gv-camera.js` : vues nommées, main qui tourne autour, promenade lente.
- **Trait** (`gv-trait.js`, `gv-papier.js`) : encre sans perle ni couture (intégrale exacte du pinceau le long du segment), accumulation aux croisements, cinq rendus (ivoire, lumière sur noir, cuivre, aquarelle, gravure), SVG…
- **Cuivre et presse** (`gv-cuivre.js`, `gv-presse.js`, `gv-cuivre-banc.js`) : sillons dont le reflet file dans les tailles (LEAN), encrage, essuyage au doigt, feuille et lange développables, feuille qu'on soulève…
- **Œuvre recalculable** (`gv-noyau.js`, `gv-cinematique.js`) : une feuille gardée pèse moins d'un kilo-octet (hors vignette) parce que la trajectoire se recalcule de ses réglages.
- **Deux mains rejouées** (`gv-deux.js`, contrat § 9) : enregistrer deux commandes, boucler un passage, improviser avec l'autre ; vaut pour tout module à deux commandes.
- **Comparer à un réglage près** (`gv-comparer.js`) et **spectacle par le contrat des bancs** avec fondu enchaîné, sans noir entre les actes (`gv-bal.js`, sur la brique `voyage`).

## La Note qu'on peut ramasser (`briques/cymatique/`, 22/12/2026)
- **Une note commune à plusieurs expériences** (`cy-noyau.js`, `CONTRAT.md`) : composantes, transposition par octaves exactes dite à l'écran, retard par instrument, banc seul prêt à l'emploi (`CY.seul`)…
- **Molette de note** (`cy-interface.js`) : échelle logarithmique avec courbe de réponse, crans doux aux résonances, élan. Reprise : lutherie, pendules, tout réglage continu à valeurs remarquables.
- **Rideau de feu et laiton poli** (`cy-flammes.js`) : flammes qui fondent entre voisines, métal qui ne montre que ce qu'il reflète, rendu détouré. Reprise : `feu`, `refuge`, appareils de laboratoire.
- **Empreinte qu'on soulève** (`cy-carnet.js`, brique `coffre`) : appui long, feuille qui s'envole vers un carnet, état serré (gzip), planche exportable qui rouvre l'expérience. Reprise : tous les modules à « garder ce que je vois ».
- **Salle commune** (`cy-salle.js`, `cy-concert.js`) : des instruments détourés posés sur une table peinte en 2D, lumière partagée, vague qui court de l'un à l'autre.
- **Écoute** (`cy-ecoute.js`) : micro, fichier ou sons de nature synthétisés, ramenés à quelques composantes suivies d'une image à l'autre.
- **Gestes rejoués** (`cy-console.js`) : événements de pointeur enregistrés en fractions de la scène et renvoyés au banc ; le spectacle s'en sert pour dessiner une plaque sous les yeux.
- **Plaques de forme libre** (`cy-plaque-modes.js`) : modes propres calculés pour un contour tracé au doigt. **Ondes de Faraday** (`cy-cuve-solveur.js`) et **verres à pied en cristal** (`cy-verre-rendu.js`)…

## L'Aquarium des lois minuscules (`briques/lois/`, 22/12/2026)
- **Moteur Lenia sur carte graphique** (`lo-lenia.js`, `lo-verre.js`) : plusieurs canaux et plusieurs lois, anneaux pondérés, relecture et instantanés exacts ; matière « verre et gelée » tirée du champ. Reprise : créatures, matières vivantes.
- **Automates exacts au bit** (`lo-automate.js`, `lo-automate-gl.js`) : 32 cellules par texel en entiers, référence JavaScript jumelle, RLE (`lo-rle.js`). Reprise : tout jeu sur grille.
- **Traces et âge sans toucher au calcul** (`lo-matieres.js`) : la mémoire du dessin vit à part du moteur ; phosphorescence, verre, encre, broderie, microscope.
- **Banc des deux destins** (`lo-destins.js`) : un monde et sa copie, une seule différence, l'écart calculé et montré en lueur. Reprise : tout module déterministe (« et si ? »).
- **Le couvercle** (`lo-interface.js`) : soulever pour voir la règle à l'endroit même où elle agit, avec les vraies valeurs. Reprise : `regie`, tous les modules à une loi simple.
- **Veilleur d'image et vue de secours** (`lo-interface.js`, `lo-noyau.js`) : une image noire alors que le monde vit, ou un nuanceur refusé, donne une vue simple et un avis au lieu d'un écran muet…
- **Historique à rejeu exact** (`lo-noyau.js`) : points de contrôle en mémoire bornée, gestes compris. Reprise : tout calcul déterministe.

## Le Tisserand du chaos (`briques/chaos/`, 22/12/2026)
- Trois familles : les fils (deux fils, volière d'attracteurs, dentelle), la feuille (traversées, couplage), les étoffes (tailleur, deux cuves, carte des règles, jumelles, vase). Spectacle « Le défilé des matières », 12 min.
- Réutilisable : `ch-fils.js` (rubans de milliers de fils, cinq matières), `ch-dentelle.js` (accumulation de millions de points), `ch-tailleur.js` et `ch-etoffes.js` (réaction-diffusion et matières de tissu ou d'émail)…
- Brique `voyage` : l'horloge des spectacles rattrape jusqu'à 0,5 s par image (0,1 s avant), pour ne plus prendre de retard sur un appareil lent.

## L'Auberge des témoins incompatibles (`briques/auberge/`, 23/12/2026)
- Vestibule en 3D qui sert de menu, neuf pièces (six en 3D), 25 tableaux peints, atelier et défi à deux, « Le bal des apparences » (7 à 13 min).
- **Pièces en 3D à lumière cuite** (`au-3d*.js`, `cuire-3d.mjs`) : une carte par groupe de flammes, dosée en direct (le vacillement ne coûte presque rien) ; matières dans une petite texture, donc sans limite d'uniformes sur mobile…
- **Peinture à l'huile en travailleur** (`au-galerie-peinture.js`) : aplats exacts pour l'illusion, décor peint autour. Reprise : cadres, vignettes, livres.
- **Révéler sans toucher à ce qu'on compare**, pipette et règle qui lisent les vrais pixels. Reprise : fiches et démonstrations.

## Les Îles de la casserole (`briques/iles/`, 23/12/2026)
- L'île qui naît, le temps qui l'use, l'archipel, la Terre ouverte, la casserole, Bénard, les orgues ; « Le grand voyage des îles », 12 min.
- **Île volcanique** (`il-rendu*.js`, `il-lave.js`) : terrain, lave qui coule et se fige, panaches, végétation, mer ; roche et canopée cuites en textures, définition réduite pendant un geste puis image fine. Reprise : tout paysage.
- **Érosion et plaque** (`il-plaque.js`, `il-temps-ages.js`) : âges et altitudes calés sur Hawaï.
- **Convection** (`il-convection*.js`) : la même physique pour la casserole, les cellules et le manteau.
- **Passages de matière** (`il-spectacle.js`) : lave, vapeur, écume entre deux scènes, sans coupure. Reprise : spectacles, portes de la boutique.

## La Lettre dans le sirop (`briques/sirop/`, 23/12/2026)
- La lettre qui se défait et revient, deux lettres, quatre cuves (sillage, rivières, champignons, aquarium), presse et petit livre ; « Le grand spectacle des encres », 10 min.
- **Eau en direct** (`si-fluide*.js`) : fluide 2D avec obstacles posés ou dessinés, encres soustractives très fines, nacre ; paliers de qualité, un pas pour deux images. Reprise : toute eau vue à plat, fumées, marbrures.
- **État compressé fidèle** (`si-fluide-codec.js`) : une cuve entière en 0,5 Mo environ, encre à moins de 5 % d'écart. Reprise : carnets et coffre.
- **Écoulement réversible** (`si-taylor.js`, `si-lettre.js`) et **tracés de calligraphie** (`si-plume*.js`).
- **Presse et monotype** (`si-presse*.js`, `si-livre.js`) : l'image devient une feuille qu'on lève et qu'on range. Reprise : photo des autres modules.

## Journal d'essai (`briques/journal/`, 23/12/2026)
- Relevé local par module (fluidité, gels, image figée ou noire, erreurs, contexte perdu, touchers, captures), pastille « Signaler », export en un fichier HTML. Injecté seulement à l'assemblage avec `VOYAGES_JOURNAL=1` ; rien ne quitte l'appareil…

## Le Cristal (`briques/cristal/`, 23/12/2026)
- Une cabane et son rebord de fenêtre : flocon, vitre givrée, eau surfondue et chaufferette, cailloux à ouvrir, bismuth et jardin de cristaux.
- **Croissance du flocon** (`cr-flocon-sim.js`) : forme selon température et humidité. **Givre** (`cr-vitre-sim.js`) : même état de départ, mêmes fougères ; deux vitres jumelles comparables au pixel près. Reprise : vitres de la boutique, hiver de Nimbus.
- **Cristaux en concurrence** (`cr-pierre-croissance.js`) : les germes mal orientés sont étouffés ; coupe libre au doigt. **Quartz** (`cr-quartz-*.js`) : absorption, voiles et dispersion. Reprise : Kaléidoscope, boutique.
- **Bismuth et sels** (`cr-bismuth*.js`, `cr-jardin*.js`) : trémies, irisation par couche mince. Reprise : métaux de Ferrofluide.

## Les maladroits (`briques/maladroits/`, 23/12/2026)
- **Yeux autocollants** (`ml-yeux.js`, utilisable seul) : capsule bombée, pastille libre simulée à pas fixe, paupière de feutre ; donne un regard à n'importe quel objet…
- **Créatures de profil, rendu en relief** (`ml-monde.js`, `ml-figurines.js`) : un même plan JSON pour la physique et l'image ; toute photo détourée devient un volume, tout dessin fermé devient du feutre rembourré et cousu.
- **Apprentissage par générations** (`ml-lignee.js`) : reproductible au bit près entre travailleur et page, archive de diversité, arbre familial, relecture. **Où la réutiliser** : essaims (murmurations), insectes, tout ce qui doit apprendre à bouger.
- **Cadreur** (`ML.cadreur`, dans `ml-arbre.js`) : garde les vedettes entières à l'écran, anticipe leur course, sinon coupe franchement de l'une à l'autre. **Où le réutiliser** : tous les spectacles automatiques.

## Fracas (`briques/fracas/`, 24/12/2026)
- **Encre** (`fc-rendu-encre.js`) : matériau de bande dessinée en volume (contour, trames, vraie lumière), pièces fixes fondues en deux appels de dessin. **Repris par** La Maison Patatras et Badaboum & Fils.
- **Règles de matières** (`fc-regles.js`, `fc-moteur-*.js`, Rapier 3D) : eau, feu, glace, colle, électricité, sable, vapeur ; une seule table valable partout, photo et retour exacts.
- **Décor peint habité** (`fc-rendu-decor.js`) : une image peinte devient un sol et un fond, avec sa lumière.
- **Sélecteur de fichiers Android** (`MainActivity.onShowFileChooser`) : utile à tout module qui importe un fichier.

## L'Orchestre impossible (`briques/lutherie/`, 24/12/2026)
- **Synthèse par modèles physiques** (cordes, cloches, verres, cuivres, voix) en AudioWorklet, et **partition** (`lu-partition.js`) : un concert où le joueur prend la place d'un musicien.
- **Visage** (`vendor/visage`) : mouvements du visage par la caméra, sur l'appareil, sans envoi. **Où le réutiliser** : les maladroits, Refuge, ombres chinoises.

## Cherche et trouve, attente, autorisations (24/12/2026)
- `cherche` : tableaux, devinettes, zoom borné, toucher tolérant. `attente` : coureur sur la piste d'un décor peint. `autorisations` : une carte d'explication par autorisation, à la première utilisation.

## La Maison Patatras (`briques/patatras/`, 24/12/2026)
- **Pièces fiables** (`mp-pieces*.js`) et `MP.eprouver` : seuils francs, butées, sas ; une machine est jouée 200 fois avec de petites perturbations. **Où la réutiliser** : train miniature, pendule aux vrais rouages, Fracas (nouveaux niveaux).
- **Mondes enchaînés** (`MP.enchainer`) : une longue simulation coupée en petits mondes reliés par des passages exacts.
- **Caméra d'action** (`mp-rendu.js`) : anticipe ce qui va être touché, ralentis. **Figures peintes animées** (`mp-betes.js`) : une planche de poses devient un personnage dans la scène.

## Badaboum & Fils (`briques/badaboum/`, 24/12/2026)
- **Film calculé d'avance** (`bf-travail.js`) : un travailleur simule pendant le compte à rebours, l'écran lit le film ; ralenti, retour en arrière et caméras gratuits. **Où le réutiliser** : tsunamis, volcans, feux d'artifice, toute simulation lourde.
- **Effondrement** (`bf-moteur.js`) : graphe de liens qui plient, fatiguent et cassent.
- **Poussière sculptée** (`bf-poussiere.js`) : petit fluide enregistré, volutes encrées, relisible dans les deux sens. **Où la réutiliser** : Les Îles (nuées), Nimbus en version dessinée.

## La Compagnie du Grenier (`briques/grenier/`, 24/12/2026)
- **Solides à couleurs par sommet** (`gr-forme.js`, sans three ni DOM) : marche aussi dans Node ; la boutique s'en sert pour dessiner son petit train (`boutique/conception/train-rendu.js`).
- **Voies au doigt** (`gr-voies.js`) : trait lissé en courbes, raccords aimantés, ponts et tunnels automatiques. **Où les réutiliser** : routes, rivières, circuits de billes.
- **Déraillements** (`gr-crash.js`), **cartes « Quand… alors… »** (`gr-cartes.js`), petit peuple et chat : programmer sans lire une notice.
- **Dessin animé sans moteur** (boutique) : une suite de vues montrées à tour de rôle par les jouets de `bt-vue.js`.

## Le Blob (`briques/blob/`, 24/12/2026)
- **Vivarium** (`bl-vivarium.js`) : une matière vivante à poser dans une scène, simulée en travailleur (`bl-corps.js`). **Où la réutiliser** : mycélium, moisissures, cultures.
- **Gélatine** (`bl-gel.js`, WebAssembly) : masse molle qu'on malaxe au doigt, qui coule et se divise.
- **Bande-annonce tirée de la partie** (`bl-cinema.js`) : 25 secondes montées avec ce que le joueur a fait. **Où la réutiliser** : Badaboum, Fracas, Grenier.

## Paillasse & Compagnie (`briques/paillasse/`, 25/12/2026)
Un labo en 3D dessiné au trait, en un seul contexte WebGL. Il remplace dans la boutique Microcosmes, Laboratoire et Cultures, dont il reprend les moteurs.
- **Verre** (`pc-verres.js`) : vraie verrerie transparente à partir d’un profil `[rayon, hauteur]`, liquides, trait et reflets, sans copie d’écran ; couches immobiles gardées. **Où le réutiliser** : Ruche, sirop, Aquarêve, toute cloche ou bocal.
- **Nappe** (`pc-nappe.js`) : le moteur de réactions 2D du Laboratoire (liquides, mousses, flammes, fumées, arcs) dans un rectangle à fond transparent posé dans une scène 3D ; ne coûte rien quand rien ne vit…
- **Toile prêtée** (`pc-prise.js`) : un moteur écrit pour son propre canevas WebGL dessine dans une texture de la scène, sans le savoir ; compilation sans figer. **Où la réutiliser** : faire entrer n’importe quel ancien module dans un décor 3D.
- **Étuve** (`pc-etuve.js`, `pc-cultures.js`) : portes vitrées, clayettes, temps accéléré, cultures calculées en travailleur et pièces déjà à leur âge dès la première image (`cuire-etuve.mjs`). **Où la réutiliser** : serre, cave d’affinage, couveuse.
- **Commandes au doigt** (`pc-commandes.js`) : prendre un point d’une pièce 3D (molette, manche, boule, tirette) et la tourner, quelle que soit la vue. **Où les réutiliser** : appareils du Graveur, cadrans, tableaux de bord.

## La Murmuration (`briques/murmuration/`)
- **Étourneau en volume** (`mu-etourneau.js`) : peau modelée sur des silhouettes peintes, trois plumages, gestes (marche, picore, chante, vol, atterrit), instancié. **Où le réutiliser** : tout oiseau proche d’une scène de nature.
- **Nuée en grains** (`mu-soie.js`) : quatre accompagnateurs par oiseau simulé, 28 000 points lus comme une soie. **Où la réutiliser** : bancs de poissons, essaims.
- **Voler avec eux et spectacle** (`mu-vol.js`, `mu-journee.js`) : caméra portée par un oiseau (lacet borné, roulis de 12° au plus, escorte), spectacle daté par étapes. **Où le réutiliser** : toute simulation de groupe à visiter de l’intérieur.
- **Imitations d’étourneau** (`mu-sons.js`, sur `briques/son/moteur-son.js`).

## Les lucioles (`briques/lucioles/`)
- **Nuit éclairée par des points** (`lu-nuit.js`) : lumière accumulée par plans de profondeur puis multipliée par une matière peinte à la lumière neutre. **Où la réutiliser** : toute scène de nuit à lanternes, bougies, braises.
- **Chœur synchronisé** (`lu-arbre.js`, `LU.choeur`, testable dans node) : désordre, îlots puis accord ; un toucher trouble une région qui se raccorde de proche en proche. **Où le réutiliser** : grenouilles, applaudissements, guirlandes.
- **Eau noire et reflets en traînées** (`lu-arbre.js`) : miroir brisé par des rides en perspective, ronds sous le doigt. **Où les réutiliser** : ports, lacs, lanternes flottantes.
- **Longue pose** (`lu-pose.js`) : moyenne et maximum des images rendues, quel que soit le dessin ; export PNG. **Où la réutiliser** : tout module aux points mobiles (feux d’artifice, étoiles, essaims).

## Le phare aux trois ombres (`briques/phare/`)
- **Lumière d’une seule lampe avec mémoire** (`ph-lumiere.js`) : faisceau en volume, ombres portées, et une rémanence rangée par direction autour de la lampe, donc accrochée aux surfaces. Réutilisable pour toute scène éclairée par une torche ou une lanterne.
- **Volume à plusieurs silhouettes** (`ph-volume.js`, calcul pur) : des dessins au doigt vers une sculpture dont les ombres les redonnent.
- **Film à l’heure** (`ph-film.js`) : tout l’état se déduit du temps écoulé ; on saute à un instant, un toucher rend la main, on reprend.
- **Carte postale à plusieurs poses** (`ph-carte.js`) : la même vue rendue trois fois et superposée en gardant le plus clair, bord, timbre et cachet dessinés.

## Le Temps des rouages (`briques/rouages/`, 27/12/2026)
Format et partage des fichiers : `briques/rouages/CONTRAT.md`. Globale `RO`, WebGL 2 sans bibliothèque.
- **Moteur de mécanismes** (`ro-moteur.js`, calcul pur, testable dans Node) : arbres, roues, liaisons ; rapports en fractions exactes, blocages, pièces retirées ou changées. **Où le réutiliser** : tout jeu d’engrenages, d’horlogerie ou de machine à manivelle.
- **Métal et lumière de studio** (`ro-metal.js`, avec la géométrie pure de `ro-formes.js`) : laiton, acier bleui, émail, rubis, reflets brossés, ombres, profondeur de champ. **Où les réutiliser** : bijoux, instruments, tout objet montré seul sur fond sombre.
- **Horloge astronomique en données** (`ro-horloge.js`) : l’heure, la lune et le ciel sont le résultat des rouages. **Vue éclatée en marche** (`ro-eclate.js`) et **caméra qui ne traverse pas la matière** (`ro-voyage.js`) : utiles pour visiter toute machine.
- **Automate à cames** (`ro-automate.js`) : un dessin au doigt devient des cames, et la plume ne suit que ce qu’elles lisent. **Où le réutiliser** : boîtes à musique, figurines animées.
- **Serrures au toucher et à l’oreille** (`ro-serrures.js`, calcul pur séparé) : goupilles, cadenas, gorges, coffre. **Où les réutiliser** : énigmes de la boutique, porte aux sept serrures.
- **Bac à sable mécanique** (`ro-etabli.js`) : courroies, bielles, cames, échappement, coincements pour de vrai.
