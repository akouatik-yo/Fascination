#!/bin/bash
# Lot 7 (Résonance) : décors, fonds, foule, gobos, pochettes, emblème. 3 à la fois.
B=/tmp/claude-0/s/515063359715/scratchpad/codex/images/lot7; G=$B/_scripts/gen.sh
D="Photographie réaliste, lumière neutre et sombre de salle au repos (aucun faisceau coloré, aucun projecteur allumé), structures et silhouettes nettes, légère brume, aucun texte, aucun logo, aucune marque."
P="format portrait 9:16 (1440 × 2560 pixels si possible)"; L="format paysage 16:9 (2560 × 1440 pixels si possible)"
g(){ mkdir -p $B/$1; $G $B/$1 $2 "$3"; }
g salle-p salle-portrait.png "Génère une image : grande salle de concert vue depuis le public, $P. En haut, un grill de projecteurs éteints ; au tiers inférieur, un plateau avec quatre musiciens en silhouette (guitare, basse, batterie, claviers) ; en bas, le public de dos ; brume au sol ; beaucoup d'air vide et sombre au-dessus du plateau. $D" &
g club-p club-portrait.png "Génère une image : club installé dans un entrepôt en béton, plafond bas à poutres métalliques, un DJ derrière sa table au centre, foule de dos au premier plan, $P. $D" &
g foule foule-calque.png "Génère une image : trois rangées de silhouettes de public de concert vues de dos, certaines bras levés, d'autres tenant un téléphone, quelques têtes, silhouettes noires légèrement détaillées sur fond blanc pur uniforme (#FFFFFF) pour détourage, format panoramique très large (2560 × 700 pixels si possible). Aucun texte." &
wait
g theatre-l theatre-paysage.png "Génère une image : théâtre à l'italienne vu depuis le parterre, scène à cadre doré, rideau rouge ouvert, balcons en fer à cheval, fosse d'orchestre, grand lustre éteint, $L. $D" &
g theatre-p theatre-portrait.png "Génère une image : théâtre à l'italienne vu depuis le parterre, scène à cadre doré, rideau rouge ouvert, balcons en fer à cheval, grand lustre éteint en haut, $P. $D" &
g pleinair-l pleinair-paysage.png "Génère une image : grande scène de concert en plein air au bord d'un lac, la nuit, ciel noir pur uniforme sans étoiles ni nuages, collines sombres à l'horizon, public assis dans l'herbe au premier plan, reflets discrets sur l'eau, $L. $D" &
wait
g pleinair-p pleinair-portrait.png "Génère une image : grande scène de concert en plein air au bord d'un lac, la nuit, ciel noir pur uniforme sans étoiles ni nuages occupant le haut, collines sombres, public dans l'herbe en bas, $P. $D" &
g cathedrale-l cathedrale-paysage.png "Génère une image : nef de cathédrale gothique vue depuis l'entrée, piliers élancés, grande rosace sombre au fond, rangées de chaises, brume d'encens, $L. $D" &
g cathedrale-p cathedrale-portrait.png "Génère une image : nef de cathédrale gothique, piliers élancés et voûtes très hautes, rosace sombre au fond, chaises, brume d'encens, $P. $D" &
wait
g etang-l etang-paysage.png "Génère une image : ponton de bois aménagé en petite scène sur un étang en forêt, la nuit, eau calme et sombre avec reflets, roseaux, lisière de grands arbres, ciel bleu nuit très sombre, $L. $D" &
g etang-p etang-portrait.png "Génère une image : ponton de bois aménagé en petite scène sur un étang en forêt, la nuit, eau calme avec reflets en bas, grands arbres, ciel bleu nuit très sombre en haut, $P. $D" &
g dome-l dome-paysage.png "Génère une image : salle circulaire sous une grande coupole de planétarium, gradins en cercle, plateau rond au centre, coupole lisse et sombre, $L. $D" &
wait
g dome-p dome-portrait.png "Génère une image : salle circulaire sous une grande coupole de planétarium vue d'en bas, gradins, plateau rond, coupole lisse et sombre occupant le haut, $P. $D" &
g nacre fond-nacre.png "Génère une image : texture carrée 2048 × 2048 pixels raccordable sur ses bords, voile de poussière irisée très sombre (presque noir) aux reflets nacrés discrets rose, bleu et or, sans motif répétitif visible, sans objet. Aucun texte." &
g papier fond-papier.png "Génère une image : texture carrée 2048 × 2048 pixels raccordable sur ses bords, papier japonais fibreux sombre (gris anthracite chaud), fibres visibles, éclairage uniforme, sans objet ni tache. Aucun texte." &
wait
g aurore-l aurore-paysage.png "Génère une image : ciel nocturne peint, aurore boréale très discrète vert et violet, étoiles fines, horizon de montagnes sombres en bas, $L, style peinture réaliste douce. Aucun texte." &
g aurore-p aurore-portrait.png "Génère une image : ciel nocturne peint, aurore boréale très discrète vert et violet en rideaux verticaux, étoiles fines, horizon de montagnes sombres en bas, $P, style peinture réaliste douce. Aucun texte." &
g gobos gobos-planche.png "Génère une image : planche carrée 2048 × 2048 pixels de 16 disques de gobos d'éclairage de scène en métal découpé, disposés en grille 4 × 4 régulière, en blanc sur fond noir pur (#000000) : étoile, feuillage, vitrail, nuages, rayons, vagues d'eau, flocons, cercles concentriques, spirale, branches, briques, points, fenêtre, flammes, rosace, éclats. Chaque disque parfaitement rond, net, de même taille. Aucun texte." &
wait
S="illustration abstraite carrée 1024 × 1024, sombre et dorée, élégante, contemplative, aucun texte"
g poch1 pochette-orbites.png "Génère une image : pochette de musique, $S : orbites dorées concentriques autour d'un point lumineux." &
g poch2 pochette-aube.png "Génère une image : pochette de musique, $S : aube minérale, strates de pierre et lumière rasante." &
g poch3 pochette-pluie.png "Génère une image : pochette de musique, $S : pluie sur un toit de zinc, gouttes lumineuses." &
wait
g poch4 pochette-matieres.png "Génère une image : pochette de musique, $S : trois matières, bois, verre et métal en formes simples." &
g poch5 pochette-voix.png "Génère une image : pochette de musique, $S : une onde de voix qui devient un fil d'or." &
g poch6 pochette-vide.png "Génère une image : pochette de musique, $S : une pièce vide, une seule fenêtre de lumière." &
wait
g embleme embleme.png "Génère une image : emblème simple carré 1024 × 1024, une onde sonore dorée traversée par un faisceau de lumière, sur fond presque noir, style épuré, aucun texte." &
wait
ls $B/*/*.png | wc -l; echo FIN
