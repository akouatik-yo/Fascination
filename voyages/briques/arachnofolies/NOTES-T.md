# Arachnofolies — notes de l'agent T (moteur, toile orbiculaire, rosée)

> Ménage du 28/12/2026 : les bancs, preuves et démonstrations assemblées cités ci-dessous ont été retirés ; `git show 68304dd:voyages/briques/arachnofolies/<fichier>` les rend.

18/12. Contrat pour les autres modules : `CONTRAT.md` (scratchpad de la session, `arachno/p1/T/`), à recopier dans NOTES.md à l'assemblage. Banc : `banc-moteur.html?fondjs=<script data:>&vue=aube|contre-jour|macro|chantier|nuit|vent&espece=epeire|argiope|zygielle|uloboride|nephile&nu=1`.

## Fichiers (ordre de chargement)

| Fichier | Rôle |
|---|---|
| `ar-outils.js` | maths, One Euro, caméra `cam`, projection, soleil à l'écran, état partagé `AR` (réglages lissés) |
| `ar-gl.js` | compilation, fond procédural d'aube (nuit étoilée, songe, kaléidoscope), `BgGL`, repli 2D |
| `ar-physique.js` | types et matériaux de soie, tiges, réseau XPBD-Verlet, ondes (adjacence en cache), huit pattes, vent et rafales, charges (rosée), coupure et réparation, façade `RESEAU` |
| `ar-orbe.js` | espèces orbitèles `ORBE`, plan de la toile, 8 étapes, chantier rembobinable, appuis |
| `ar-soie.js` | rendu des fils (couverture sous le pixel, Kajiya-Kay, irisation, chaînettes en courbes), `SOIE` |
| `ar-rosee.js` | colliers de Plateau-Rayleigh, gouttes sèches, gouttes libres (glissent, fusionnent, tombent), rendu réfractif, `ROSEE` |
| `ar-araignee.js` | araignée articulée, morphologies par espèce, masquage, `ARAIGNEE` |
| `ar-moteur.js` | couches, décor de prairie, caméra et mise au point automatique, gestes, boucle, `MOTEUR` |

## Étape 0 : fusion des trois copies

Base : le moteur de file0 ; de file1 : nuanceur de fond (nuit, songe, kaléidoscope), plan et chantier avec les 4 architectures des songes (`arch` d'une espèce, conservées pour Iris), soie de songe, accents de nuit ; de file2 : coupure, relâchement, réparation, brins coupés ; de la harpe B : dynamique des gouttes (glissement, fusion, chute) reprise dans `ar-rosee.js`. Retirés : `SOURCE_HTML`, copie dans le stockage local, exports HTML/ZIP, compression, `recovery-guard`, son (branché plus tard par `MOTEUR.son`), écoute et décision des pattes (`EightEarMind`, module d'écoute), interface par modes. Le bogue `drawDewdrops` (dégradé non fini) disparaît avec le rendu 2D des gouttes (remplacé par le rendu WebGL ; valeurs non finies filtrées). L'onde sur le graphe parcourait toutes les arêtes à chaque jonction : adjacence en cache (`world.incidentEdges`).

## C1 : toile orbiculaire

Plan (`planOrbWeb`) : 25–35 rayons pour l'épeire (dont 16–24 % de rayons secondaires en Y, qui naissent au cadre et rejoignent un rayon voisin vers mi-longueur), densité angulaire plus forte vers le cadre lointain, moyeu décentré vers le haut (asymétrie bas/haut 1,45), moyeu de 3 à 6 tours irréguliers, zone libre, spirale auxiliaire vers l'extérieur, spirale de capture vers l'intérieur : niveaux « L(d) » dont l'espacement croît vers l'extérieur et diminue un peu vers le bas, 34–46 niveaux sur le rayon le plus profond, retours pendulaires dans chaque lobe trop profond pour un tour complet, puis tours complets ; irrégularités : bruit de l'espacement, anneaux rapprochés, rayon sauté. Zygielle : secteur libre et fil-signal vers la retraite. Argiope : stabilimentum en zigzag. Néphile : soie teintée. Uloboride : soie cribellée (l'inclinaison horizontale est un paramètre, pas encore appliquée à la géométrie).
Chantier : nouvelles actions `lay_secondary`, `lay_stab_seg`, `lay_signal` ; l'auxiliaire est mangée selon l'angle et la distance. Spirale de capture : un brin = deux arêtes autour d'un nœud milieu, rendu en courbe quadratique ; le treuil capillaire garde une tension faible presque constante (sinon toute la toile se contracte vers le moyeu) ; la rosée charge le nœud milieu (chaînettes).
Rendu : rayon optique plus fin que le pixel, opacité ∝ couverture, largeur qui croît comme la racine du grossissement ; lumière : Kajiya-Kay avec œil et soleil réels (arcs centrés sur le soleil, qui glissent quand la toile bouge), diffusion vers l'avant, franges irisées entre 4° et 30° du soleil (`AR.reglages.iridescence`), frisson des fils légers au vent, perles de glu en macro (cachées par la rosée). Mise au point automatique en gros plan (`MOTEUR.autofocus`).

## C2 : rosée

Colliers sur la soie collante : perle tous les ≈ 4,8 rayons (Plateau-Rayleigh), satellites au milieu, gouttes d'eau plus grosses par-dessus ; fils secs : gouttes rares, log-normales, suspendues ; jonctions ; gouttes libres (harpe) ; gouttes qui tombent. Quantité 0 → 1 (`AR.reglages.rosee`), masse portée (`ROSEE.poids`, `ROSEE.chargeMax`). Rendu instancié dans le contexte de la soie : perle sous le pixel = point de lumière (quelques perles orientées scintillent), goutte résolue = lentille boule (scène relue en texture 192 px et renversée, bas plus clair, soleil renversé, bord de Fresnel, point spéculaire, caustique), hors du plan de netteté = disque de bokeh. Plus de disques blancs opaques.

## Fragile, à surveiller

- Cadence en rendu logiciel : 4–11 images/s au banc (≈ 1 800 nœuds, 2 500 arêtes, 17 000 perles) ; non mesurée sur tablette. Leviers : `AR.reglages.qualite`, `ROSEE.max`, nombre de tours.
- Une photo chargée depuis file:// teinte le canevas : la réfraction ne voit alors que le fond procédural (l'assemblage met les images en data:, sans problème).
- Les lobes de retours pendulaires multiples redémarrent le fil (`chainBreak`) : visible au chantier (l'araignée « saute »).
- L'équilibre tension/rosée est réglé à la main (treuil `len * 0.009`, `ROSEE.poids = 0.14`) : une rosée lourde affaisse la toile sans l'effondrer ; à revoir si l'on change les raideurs.
- Inclinaison horizontale de l'uloboride, « Entrer dans la rosée » (plongée continue), lumière commune et son : non faits (lumière et son : autre agent).
- Le banc `vue('chantier')` saute à 55 % : la caméra de contemplation peut encore bouger pendant les captures.

## Retouches (18/12, 13 h)

Rosée en macro plus visible (perles plus grosses, anneau réfracté, bokeh hors plan), trajet à pied entre lobes de la spirale, uloboride horizontale (`orbeBasculer`) à soie cribellée bleutée et stabilimentum linéaire, chaînettes discrètes jusqu'à rosée 0,8. Planches : `arachno/p1/T/planche-avant-apres.jpg`, `planche-macro-rosee.jpg` (avant, 0,3, 0,6, 1), `planche-chainettes.jpg`, `planche-uloboride.jpg`.
