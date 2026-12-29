# Ruche — notes (brique `ruche`, module de Voyages)

Clicker narratif de 2 à 3 h, écran unique sans défilement. Contrat entre le récit et le moteur : `CONTRAT.md` (référence commune, tenue par l'agent récit). Conception : voir le dossier de travail ; les choix du commanditaire priment (CHOIX : porte remplacée par la première danse, ruines humaines, soleil réel en temps du jeu, acte 1 ×1,6 après une première fin, cinq fins, pas de vraie défaite, titre « Ruche », science juste sans le dire).

## Fichiers
| Fichier | Rôle |
|---|---|
| `index.html`, `ru.css` | page unique ; ordre des scripts = source de vérité de `construire.mjs` |
| `ru-recit.js` | données et textes (agent récit), `ru-recit-bouchon.js` : bouchon inerte dès que le récit porte 20 améliorations (retiré de l'autonome) |
| `ru-moteur.js` | état, économie à pas fixe (250 ms), conditions et effets du contrat, saisons, reine, faux-bourdons (multiplicateur secret), essaimages, jalons, choix, événements, pools sans remise, hors ligne (2 h, 50 %), reprise au dernier jalon, sauvegarde (`coffre`), printemps suivant. `window.RU` |
| `ru-sprites.js` | atlas des planches détourées (`ru-images.js`, généré) |
| `ru-vols.js` | vols et danses, butinage, petites bêtes, nuée de la Traversée, fenêtre du rayon ; `ru-scene.js` : paysage peint en direct, lumière du jour, soleil, lune, étoiles, rosette, fleur-bouton (voir « La scène ») |
| `ru-son.js` | Web Audio par `son/sortie.js`, coupable |
| `ru-interface.js` | compteurs, panneau paginé, cartes, journal, feuilles, ouverture et fin en écho |
| `ru-dieu.js` | god mode, un seul bloc `GOD MODE — RETIRER AVANT PRODUCTION`, API publique seulement |
| `ru-simu.mjs` | simulation sans tête, trois profils |
| `construire.mjs` | `ruche-autonome.html` (≈ 3,9 Mo, hors ligne), `--images <dossier>`, `--sans-dieu` |
| `images/` | planches détourées (`planche-*.webp`, `rects.json`, `ru-planches.json`), papiers washi et kraft |

## Planches : index des cases (0 = première, rangée par rangée)
- `dessus` 6×5 : marche 0-3 · frétillement G/D 4,5 · virages 6,7 · arc (danse en rond) 8 · tremblement 9,10 · coup de tête (paire) 11,12 · trophallaxie 13,14 · toilette 15 · cire 16 · ventileuse 17,18 · gardienne 19,20 · tête dans l'alvéole 21 · morte 22 · corps 23 · ailes 24,25 · pollen 26,27 · jeune 28 · usée 29.
- `vol` 6×5 : battement 0-3 · pollen 4-7 · décollage 8,9 · atterrissage 10,11 · stationnaire 12,13 · virages 14,15 · eau 16 · trio 17 · chute 18 · plané 19 · dessus 20-23 · essaim 24,25 · face 26 · dos 27 · graine 28 · posée 29.
- `fb` : faux-bourdon marche 0,1, vol 2-5, repos 6, comète 10, vieux 11 · reine 15-24 · cellule royale 27, 29. `menaces` / `voisins` 10×6 (une espèce par rangée : frelon, guêpe, mésange, pic, souris, sphinx / bourdon, paon, syrphe, osmie, araignée, hirondelle). `fleurs` : 24 du catalogue dans l'ordre. `bouton` 6×5 : rangée = pissenlit, trèfle, lavande, amandier, lierre ; colonne = bouton, demi, ouverte, fanée, givrée, graines. `pulsatille`, `ruche` (2 = toit au carnet, 7 = chambre froide, 11 = serre), `structures` (12 soleil, 13 lune, 14 nuage, 16 flocon, 21-22 apiculteur), `monde` (dioramas), `interface`, `pliage` (0-11 abeille, 12-23 fleur).

## La scène (ru-scene.js, ru-vols.js)
- **Calques** : `#ru-aq` (la feuille de la brique `aquarelle`) · `#ru-aq-ancien` (copie de la feuille précédente qui se délave par-dessus pendant qu'on repeint) · `#ru-sp` (le monde en papier plié) · `#ru-teinte` (lumière du jour en produit, dégradé ciel, horizon, sol, calculé sur l'altitude du soleil du jeu) · `#ru-haut` (halo du soleil, lune à sa phase réelle par `CIEL_REEL`, étoiles, fenêtre du rayon, rosette : ce qui éclaire ou vit à l'intérieur n'est pas assombri). Les trois derniers sont créés par le script.
- **Le peintre** : un lieu tiré de la graine de la partie (`compo()` : nuages réservés, crêtes, deux rangées de champs, haies, grand arbre à gauche, ruche à 79 % × 66,5 %), toujours le même d'une repeinte à l'autre. Chaque passe est un masque de centaines de petites taches à opacité variable posé en lavis sur peu d'eau (la manière d'Aquarêve) ; la prairie s'éclaircit toujours derrière la fleur-bouton.
- **Ce qui déclenche** : une clé (`printemps`, `ete`, `automne`, `hiver`, `traversee-1` à `-4`, `cratere`, `neige`, `serre`, `final`) déduite de la saison, de la scène et de la fin. Printemps → été → automne : **vernis** sur la même feuille (champs mûrs, feuillages qui tournent) ; tout autre changement : **feuille neuve**, l'ancienne se délave par-dessus (à l'hiver tiède et à la serre : désaturée, éclaircie, très lente). Événements (`faux-printemps`, `gel` au sel, `pluie` au vaporisateur, `canicule`, `champ`) : vernis ; au-delà de 7 vernis, on repeint. Les effets rejoués en silence (`horsLigne` : saut, reprise) ne peignent pas ; le saut repeint une fois, d'après l'état final. Une séance complète dure ≈ 40 s ; la feuille sèche 12 s puis se fige (plus aucun calcul).
- **Traversée** : le monde vu du ciel (parcellaire en perspective, horizon haut, rivière réservée) ; les dioramas de la planche `monde` défilent sur les côtés, petits au loin puis plus grands, et s'effacent avant la zone de la fleur. Au loin à la maison, dès l'acte 2 : une maison crevée et un rucher abandonné.
- **Vols** : chaque butineuse a cap, vitesse, errance ; elle visite une à trois fleurs du pré, ou file vers un champ lointain (elle rapetisse avec la profondeur, `S.ech(y)`, disparaît à l'horizon puis revient chargée), hésite devant l'entrée, se pose. Le soir et sous la pluie, tout le monde rentre. Les recrues d'une danse partent en ordre dispersé vers le point désigné. `S.zoneFleur()` : rien ne s'installe sur la fleur-bouton, qui est dessinée en dernier.
- **Fleurs** : le récit numérote `sprite` à partir de 1 dans l'ordre de la planche ; `S.indexFleur` retire 1 (les fleurs secrètes ont une case d'emprunt).

- **L'horloge du ciel** (`RU.soleil()`, `RU.lune()`, `ru-moteur.js`) est découplée du calendrier. Le jour de ruche (10 à 15 s) règle l'économie ; le jour de ciel dure `CIEL_S` = 240 s de jeu, à toute vitesse d'acte. Sa date est celle du calendrier, relevée à minuit (soleil) et à midi (lune) : durée du jour, hauteur et azimut restent ceux de la saison. Rien n'en dépend dans l'économie : `ru-simu.mjs` donne exactement la même sortie qu'avant.
- **Le temps qu'il fait à l'écran** (`S.meteo`) tient 28 s, puis relève le tirage du moteur (`E.meteo`, toutes les 5 à 7 s) : mêmes proportions. Un événement de pluie l'impose (`RUSCENE.imposerMeteo`). La scène, les vols et le son lisent `S.meteo` ; le bouton-fleur et le moteur lisent `E.meteo`.
- **Départs** : plus de sortie quand le soleil du soir descend sous 9° ; la nuit, on danse mais personne ne part, deux ventileuses sèchent le nectar, des vers luisants en juin et juillet.
- **Posé au sol** (`poser`, `porte`, `flou`, `touffe`, `pierre`, `S.pied`) : ombre portée calculée sur le soleil du ciel (emprise au sol + toit, enveloppe convexe), ombre de contact, trois pierres sous les appuis (`APPUIS`, par case de la planche `ruche`), herbes devant ; mêmes règles pour les fleurs du pré, la fleur-bouton, la serre et les deux arbres. Le soleil bas passe derrière les houppiers ; les étoiles ne traversent plus la ruche, l'arbre ni les nuages.
- **Le peintre ne retient pas les abeilles** (`mener`) : la feuille n'avance que lorsque la carte graphique a fini le coup de pinceau précédent (clôture GL, délai d'une seconde), à 60 % du temps au plus. En rendu logiciel, pendant la peinture : 7,7 → 35 images par seconde.
- **La Dernière Fleur** : `versAube()` fait filer le ciel jusqu'à une heure avant le lever ; le soleil se lève pendant l'attente.

## Ce que le moteur ajoute au contrat (écarts et conventions)
- Une amélioration **sans `quand` n'apparaît qu'après `{ debloquer }`** (convention du récit). `ponteMax` est multiplié par 4 (50 par jour au départ, 2 000 au plus : une vraie reine) ; `places` ×26 et `mielMax` ×40 (`RU_EQUILIBRE.global`).
- Les seuils des étapes de la Traversée sont **par étape** : la distance repart de 0 à chaque arrivée ; le vol brûle du miel (0,1 par unité), à sec on avance à 70 % ; chaque arrivée coûte 7 % des abeilles. Le Siège avance au froid (`froid` ≥ seuil de l'étape).
- Les angles de `cache.champs` sont comptés depuis le sud (positif vers l'ouest) et ramenés à 66 % pour tenir dans le panorama (70° à 290°). Danse frétillante : angle à la verticale = azimut de la cible − azimut du soleil du jeu, figé au début de la danse.
- Le jour de ruche dure 12 s (acte 1), 10 s (acte 2), 15 s (acte 3) ; le soleil suit l'horloge du ciel (voir « La scène ») à la latitude 46,6° (`CIEL_REEL.etat`, repli analytique sans astronomie).
- Héritages : les effets de **tous** les héritages gagnés s'appliquent au jour 1 des parties suivantes (§ 6 bis du contrat).

## Équilibrage : temps simulés (`node ru-simu.mjs`, graine fixe)
Profils : actif (3 clics/s, 30 % du temps, achats optimaux toutes les 6 s), mixte (1,5 clic/s 12 %, achats toutes les 25 s), passif (clique 5 min puis laisse tourner, achats toutes les 150 s). Minutes de jeu réelles. Après 90 s sans clic, la Traversée et le Siège avancent plus vite d'eux-mêmes (×1,35 et ×1,4) : seul le passif en profite.
```
== (partir) actif : fin cratere en 145.6 min (effondrements 0, clics 8433)
    24.4 min  jour 122  pop  15008  miel      660  froid  714  a1-essaimage
    36.8 min  jour 185  pop  41622  miel    16029  froid  714  a1-plansocial
    53.1 min  jour 280  pop  44890  miel    61395  froid    0  a2-hivertiede
    74.8 min  jour 410  pop  41127  miel    73133  froid  115  a2-depart
    99.8 min  jour 560  pop  44887  miel    98153  froid  228  a3-traversee
   143.1 min  jour 733  pop  41749  miel        0  froid  702  a3-cratere
   145.6 min  jour 743  pop  42968  miel     9686  froid 1000  a3-revelations
== (partir) mixte : fin cratere en 156.7 min (effondrements 0, clics 2085)
    23.9 min  jour 120  pop  15004  miel     2324  froid  714  a1-essaimage
    36.8 min  jour 185  pop  41622  miel    14948  froid  714  a1-plansocial
    53.1 min  jour 280  pop  44890  miel    97298  froid    0  a2-hivertiede
    74.8 min  jour 410  pop  44889  miel    75540  froid   64  a2-depart
    99.8 min  jour 560  pop  42678  miel    17927  froid  236  a3-traversee
   154.1 min  jour 777  pop  41750  miel     4849  froid  702  a3-cratere
   156.7 min  jour 787  pop  44893  miel    27046  froid 1000  a3-revelations
== (partir) passif : fin cratere en 184.4 min (effondrements 0, clics 886)
    27.9 min  jour 140  pop  15019  miel     4972  froid  714  a1-essaimage
    36.8 min  jour 185  pop  36426  miel    94009  froid  714  a1-plansocial
    53.1 min  jour 280  pop  41024  miel    10970  froid    0  a2-hivertiede
    74.8 min  jour 410  pop  30121  miel    54854  froid   80  a2-depart
    99.8 min  jour 560  pop  28543  miel      643  froid  244  a3-traversee
   181.9 min  jour 888  pop   4698  miel       -9  froid  702  a3-cratere
   184.4 min  jour 898  pop   5363  miel     3060  froid 1000  a3-revelations
== (rester) actif : fin arche en 127.1 min (effondrements 0, clics 7474)
    24.4 min  jour 122  pop  15008  miel      660  froid  714  a1-essaimage
    36.8 min  jour 185  pop  41622  miel    16029  froid  714  a1-plansocial
    53.1 min  jour 280  pop  44890  miel    61395  froid    0  a2-hivertiede
    74.8 min  jour 410  pop  41127  miel    73133  froid  115  a2-depart
    99.8 min  jour 560  pop  44887  miel    98153  froid  228  a3-siege
   126.4 min  jour 666  pop  44891  miel    25669  froid 1000  a3-chambre
   127.1 min  jour 669  pop  44891  miel    23656  froid 1005  a3-revelations
== (rester) mixte : fin arche en 166.8 min (effondrements 0, clics 2196)
    23.9 min  jour 120  pop  15004  miel     2324  froid  714  a1-essaimage
    36.8 min  jour 185  pop  41622  miel    14948  froid  714  a1-plansocial
    53.1 min  jour 280  pop  44890  miel    97298  froid    0  a2-hivertiede
    74.8 min  jour 410  pop  44889  miel    75540  froid   64  a2-depart
    99.8 min  jour 560  pop  42678  miel    17875  froid  236  a3-siege
   166.1 min  jour 825  pop  46193  miel     8782  froid 1000  a3-chambre
   166.8 min  jour 827  pop  46191  miel    10755  froid 1005  a3-revelations
== (rester) passif : fin arche en 175.6 min (effondrements 0, clics 886)
    27.9 min  jour 140  pop  15019  miel     4972  froid  714  a1-essaimage
    36.8 min  jour 185  pop  36426  miel    94009  froid  714  a1-plansocial
    53.1 min  jour 280  pop  41024  miel    10970  froid    0  a2-hivertiede
    74.8 min  jour 410  pop  30121  miel    54854  froid   80  a2-depart
    99.8 min  jour 560  pop  30834  miel    15068  froid  244  a3-siege
     175 min  jour 860  pop  32456  miel    15483  froid 1000  a3-chambre
   175.6 min  jour 863  pop  32480  miel    15642  froid 1007  a3-revelations
```
Cible : 2 h 20 actif, environ 3 h en laissant tourner. Résultat : actif 2 h 07 (Siège) à 2 h 26 (Traversée), mixte 2 h 37 à 2 h 47, passif 2 h 56 (Siège) à 3 h 04 (Traversée). Acte 1 : essaimage à 24 min (actif), plan social à 37 min, premier jalon de l'acte 2 à 40 min ; pas de pénurie en acte 1 (reine ≥ 50 %, population ≥ 5, aucune famine). L'acte 2 reste tendu sans effondrement dans ces profils.

### Densité du journal (`ru-simu.mjs` : messages par tranche de 10 minutes et silences > 2 min)
- Traversée (partir) : actif 50 64 82 69 47 36 40 35 32 29 29 20 11 12 24 messages par tranche de 10 min ; **aucun silence de plus de 2 minutes** (creux de 11 à 12 messages, entre 120 et 140 min).
- **Siège (rester) : le journal se tait.** Le pool `ambiance3s` (12 lignes) s'épuise vers 105 min et ne recommence pas : actif, silences de 109,5 à 126 min (≈ 5 messages dans la tranche 110-120) ; passif, silence presque continu de 109 à 175 min. Il manque des lignes d'ambiance du Siège (une trentaine pour couvrir 20 minutes actives, une soixantaine pour le passif), ou des événements `poids > 0` propres à l'acte 3 `rester`.
- Acte 2 : 32 à 40 messages par tranche, sans silence ; la tranche 100-110 (début de l'acte 3) est à 29.

## Vérifié
- Captures 390×844, 360×640, 1280×800 : ouverture, acte 1, choix de 1 %, danse, acte 2, étape de Traversée, Siège, geste final, fin, carnet ; parcours accéléré complet (autonome) jusqu'à la fin, « printemps suivant » (×1,6, accueil des faux-bourdons) : 0 erreur console, 0 requête réseau, aucun défilement.
- Hors ligne : 3 h d'absence → 2 h appliquées, message d'accueil. Export, import, refus d'un texte étranger (moteur seul). Build sans god mode : même jeu, aucune trace du bloc.
- Champ secret : tap au bon endroit du paysage après la danse qui le désigne → trouvé (test en page). En portrait, un des cinq champs est sous la fleur-bouton : le toucher de la fleur passe aussi par `RUSCENE.viser`. Tolérance : ±15° et ±15 px de haut (la place d'un doigt).
- **Fin secrète** jouée du jour 1 à l'écran de fin, moteur accéléré et vrais touchers, par les deux voies (partir : jour 777, rester : jour 635) : cinq champs, révélations, « La Zone », héritage ; aucune erreur.
- **Danses mesurées à l'écran** (positions dessinées) : angle de la course à 1° près de l'écart cible-soleil sur cinq cibles, durée 1 s par km (0,68 s à 500 m : plancher), 13 Hz.
- **Vols** : en 25 s, 52 butineuses sur 65 atteignent une fleur et rentrent (10 sur 32 avant) ; aller-retour moyen 17 s, soit 26° de course du soleil.

## Fragile ou non vérifié
- Le son n'a jamais été écouté (synthèse vérifiée seulement par l'absence d'exception). Le rendu des danses est jugé à l'œil sur les captures (leur géométrie est mesurée).
- Aquarelle : sous rendu logiciel (SwiftShader) elle est lente (la feuille avance à 6 à 8 images par seconde pendant qu'elle se peint, le reste de l'écran à 35) ; sur appareil réel non essayée. La grille suit `qualite` seulement au démarrage. Après un redimensionnement, la feuille est repeinte en accéléré (450 ms de délai).
- Tablette réelle, retour Android (`SOCLE.retour`) et pause d'onglet non essayés.
- Boutique : aucune évolution du décor (demande du commanditaire). Ruche n'est que dans le catalogue (`modules.json`, `SCENES.json` › modules, note de `notes.json`) : le registre des essais du comptoir la liste et l'ouvre (vérifié sous Playwright en 390×844, sans erreur, retour par la languette). Un patch de l'éveil de la cloche de la serre (calque de six abeilles) existe hors dépôt.

Bouton du son de la barre : `aria-pressed` dit s’il est allumé (le robot d’essai le coupait et le laissait coupé).

Fluidité (28/12) : flou des menus au-dessus de la scène animée retiré (fond un peu plus opaque) ; rendu inchangé, non mesuré sur tablette depuis.

## Menus communs (ru-menu.js)
L’accueil (écran « Éclore ») et les informations de jeu (jour, compteur de froid, monnaies, état, panneau à onglets, journal) restent. La barre du bas et le bouton ☰ sont retirés.

| Ancien | Nouveau |
|---|---|
| Barre : Journal | rangée du bas (et toujours la bande du journal) |
| Barre : Carnet | Carnet (gauche) |
| Barre : Héritages | Héritages (gauche) ; l’onglet reste |
| Barre : Son | son (haut) |
| Barre : Réglages, bouton ☰ : sauvegarde, nouvelle partie | Garder |
| Rosette, onglets | inchangés ; « La ruche » et « Les fleurs » en bas |
| (nouveau) | pause (haut) |
