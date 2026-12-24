# La Maison Patatras : les machines (dossier de conception, P2)
Rien n'est construit : tout est sur papier. Les cotes sont des points de départ calculés, pas mesurés. Ce que P1 publie dans `CONTRAT.md` prime ; la machine 1 est celle qu'il construit en ce moment, la sienne fait foi.

## 0. Les règles de la maison
**Le ton.** L'inventeur n'est jamais là. Il laisse des mots, signés d'une tache de thé. Il ne doute de rien. L'oie doute de tout. La souris sait.

**La règle d'or.** Une machine ne finit jamais comme on l'attend : la tâche est accomplie, exactement, et ça ne sert à rien.

**Échelle.** Celle de Fracas : tout est géant. Une bille fait 0,30 m et 2 kg (`metal`, donc aimantable), un domino 0,28 × 0,60 × 0,09 m, un seau 0,70 m. Cadre d'une machine : 12 m × 6 m, x de −6 à 6, y de 0 à 6. `z` seulement pour les machines libres (troisième nombre des cotes ; absent : 0). Cotes : base des objets posés, pivot de ce qui tourne, départ → arrivée de ce qui roule.

**Schémas.** Une colonne = 0,2 m, une ligne = 0,4 m. `==` rail, `|` `-` `:` ficelle, `o` poulie, `[ ]` récipient ou caisse, `__` support. Le chiffre est le numéro du maillon.

**Durées.** Temps de la physique seule. Ralentis et plans d'arrivée ajoutent 15 à 25 %.

### Neuf recettes contre la panne
Vingt maillons à 95 % : 36 % de réussite. Il en faut vingt à 99,8 %. Chaque maillon doit donc suivre une de ces recettes, citée par sa lettre dans les tableaux.
- **A. Le gros gagne.** Rapport de masses d'au moins 2 entre ce qui pousse et ce qui est poussé.
- **B. Le seuil franc.** Rien ne part « petit à petit ». Un loquet retient jusqu'à un seuil placé AU MILIEU entre « pas assez » et « assez » (2 billes : seuil 1,5), puis lâche tout. C'est la pièce la plus importante du bac.
- **C. La butée.** Tout ce qui tourne ou coulisse finit contre un arrêt : la position suivante est exacte, quelle que soit la vitesse.
- **D. L'entonnoir.** Ce qui vole ou tombe arrive dans une ouverture d'au moins 3 fois sa taille, avec un dosseret.
- **E. La gorge.** Ce qui roule a des bords plus hauts que son rayon.
- **F. Le sas.** Une bille arrêtée dans un creux repart d'une pose connue : l'erreur accumulée est effacée. Un sas tous les 5 ou 6 maillons.
- **G. Le compte exact.** Eau, sable : quantité comptée au départ. Trop tard ne se peut pas, trop tôt non plus.
- **H. Le temps offert.** Ce qui attend une durée (fondre, griller, chauffer) attend un ÉTAT, jamais une seconde précise.
- **I. L'énergie stockée.** Le maillon ne fournit pas la force, il enlève une goupille. Poids et ressorts étaient chargés d'avance.

### Qui fait quoi (aucune vedette ne sert deux fois)
| n° | machine | pièce | montage | tâche | vedette | matière | folie |
|---|---|---|---|---|---|---|---|
| 1 | La Tartine | cuisine | libre | beurrer une tartine | dominos-biscuits et réveil qui trotte | bois, pain | 1 |
| 2 | Bonne nuit | entrée | mur | éteindre une bougie | godets gourmands ; la bougie brûle sa propre ficelle | laiton, feu et ficelle | 1 |
| 3 | Presque | salon | sans fin | donner du fromage à une souris | la tirelire à huit billes | billes, notes de bois | 2 |
| 4 | Chapitre deux | bibliothèque | mur | tourner une page | l'auget à sable et sa roue qui compte | sable | 2 |
| 5 | Le Placard | couloir | porte | refermer la porte | l'escalier de verrous | boules de billard | 3 |
| 6 | Une bulle | salle de bains | libre | faire une bulle | le siphon qui se décide | eau, savon, mousse | 3 |
| 7 | La Souris | atelier | mur | attraper une souris | l'aimant caché derrière le panneau | aimants, ferraille | 3 |
| 8 | La Promenade | grenier | sans fin | promener un chapeau | la montgolfière qui respire | air chaud | 3 |
| 9 | Debout ! | chambre | mur | réveiller l'oie | les oreilles accordées | sons, silence | 4 |
| 10 | La Marguerite | jardin | libre | arroser une fleur | le vent en relais, et une plume | vent, papier | 4 |
| 11 | La Chaussette | cave | armoire | repasser une chaussette | bielle et manivelle | vapeur | 5 |
| 12 | Clair de lune | observatoire | libre | allumer une bougie | un rayon et ses miroirs | lumière, glace | 5 |
| 13 | Le Coup de sonnette | toute la maison | tout | ouvrir la porte d'entrée | la bille rouge | tout | 6 |

Une bille, une ficelle, une bascule reviennent partout : c'est l'alphabet, pas la vedette.

## 1. La Tartine (cuisine, libre)
**La tâche.** Beurrer une tartine. **Le geste.** Pousser le premier biscuit (`pousser`, +x).
**Le mot.** « Pour ne plus me salir les doigts. Prévoir une serpillière. Et une échelle. »
**La fin.** Le couteau étale, avec une délicatesse infinie. L'oie, elle, finit déjà la sienne : elle l'a beurrée toute seule, pendant le remplissage du seau. Ça lui a pris deux secondes.
**Le chemin.** L'aller se fait en haut et au fond (z = −0,6), de gauche à droite. Le retour, en bas et devant (z = +1), de droite à gauche. Rien de haut ne passe devant.

```text
   6 |
 5,6 |                                   -------|
 5,2 |                         6--------o|      |
 4,8 |                         |        ||      |
 4,4 |_1______2_____3 = =      |         |      |
   4 |                  = === =|                |
 3,6 |                 =====   |       [ | ]    |
 3,2 |                4====    |       [ 7 ]    |9 ____10__
 2,8 |                     == =|               [ ]
 2,4 |                         ____5____       [8]
   2 |                                                13
 1,6 |                                              \   /
 1,2 |                21:
 0,8 |                    :   19                ==14==          12
 0,4 |                  __20_  [   17                     _11____
   0 |      (oie)              [ 18]    16    15
     ++----+----+----+----+----+----+----+----+----+----+----+----+
     −6   −5   −4   −3   −2   −1    0    1    2    3    4    5    6
```
3, 4 : zigzag de cuillères ; 7 : seau ; 8 : contrepoids ; 10 : étagère du réveil ; 13 : casserole-entonnoir ; 17 : grille-pain.

| n° | pièce | cotes (m) | cause → effet | fiable parce que | t (s) |
|---|---|---|---|---|---|
| 1 | Premier biscuit | −5,7 ; 4,4 ; −0,6 | le doigt le bascule → il tombe sur le suivant | A : une pichenette suffit, la pointe d'un domino porte 9 fois l'effort | 0 |
| 2 | 14 dominos-biscuits en S | −5,4 ; 4,4 ; −0,6 → −3,4 ; 4,4 ; −0,6 | choc → la file tombe en 14 clics | pas de 0,24 m (0,4 fois la hauteur), virages d'au plus 15° par domino | 0,4 |
| 3 | Le gros biscuit et la bille | −3,2 ; 4,4 ; −0,6 | il tombe → pousse la bille hors de son creux | A : 3 kg contre 2 ; F : la bille part toujours du même creux | 2,8 |
| 4 | Zigzag de cuillères | −2,9 ; 4,3 ; −0,6 → −1,3 ; 3,95 ; −0,6 → −2,8 ; 3,4 ; −0,6 → −1,3 ; 2,7 ; −0,6 | la bille dévale trois cuillères, clac à chaque virage | E ; C : fond de cuillère relevé, la vitesse repart de zéro | 3,4 |
| 5 | Règle-bascule | −0,2 ; 2,3 ; −0,6 | la bille tombe dans le godet de gauche → il descend de 0,5 m | A : 2 kg contre 0,4 ; godet profond, la bille y reste ; butée | 8,4 |
| 6 | Ficelle du robinet | −1 ; 5,2 ; −0,6 | le bras qui descend tire → le levier du robinet se lève | la ficelle a 8 cm de mou, la course en fait 50 ; levier à cran (C) | 9,2 |
| 7 | Robinet et seau | 1 ; 3 ; −0,6 | l'eau tombe → le seau s'alourdit de 3 à 12 kg | G : citerne de 40 gouttes, pas une de plus ; seau de 0,7 m sous un bec de 0,1 | 9,7 |
| 8 | Seau et contrepoids | 2,4 ; 2,4 ; −0,6 | à 10 kg le loquet lâche → le seau descend de 1 m, le contrepoids (7 kg) monte | B : loquet de placard réglé à 9,5 kg d'eau et de seau ; C | 18,7 |
| 9 | Goupille du réveil | 2,7 ; 3,4 ; −0,6 | l'ergot du contrepoids la soulève → le réveil sonne | I ; l'ergot monte de 1 m pour 0,1 m utile | 20,2 |
| 10 | Réveil qui trotte | 3 ; 3,4 ; −0,6 → 4,5 ; 3,4 ; −0,6 | il vibre → il avance par petits bonds, hésite au bord, tombe | rainure, une seule direction ; il avance jusqu'à tomber (H) | 20,6 |
| 11 | Chute du réveil | 4,6 ; 0,6 ; −0,2 | 3 kg tombent de 2,6 m → le bras court de la cuillère s'enfonce | A : réveil 3 kg, noix 0,5 kg ; cible de 0,7 m entre deux joues | 25,1 |
| 12 | Cuillère-catapulte | 5,5 ; 0,7 ; −0,2 | elle bascule jusqu'à la butée à 50° → la noix s'envole vers la gauche | C : c'est la butée qui fixe l'angle ; vitesse plafonnée à 4,5 m/s | 25,9 |
| 13 | Casserole-entonnoir | 3,5 ; 1,6 ; 0,2 | la noix tape le couvercle, tombe au fond, sort par le manche | D : 1 m d'ouverture pour une noix de 0,24 m, couvercle en dosseret | 26,8 |
| 14 | Gouttière en louche | 3,4 ; 1 ; 0,4 → 2,4 ; 0,7 ; 1 | elle roule vers nous, change de plan | E ; F : creux à l'arrivée | 28,2 |
| 15 | Botte à ressort | 2,1 ; 0 ; 1 | la noix pèse sur la languette → la goupille sort → coup de pied | I ; languette de 60 g de seuil sous une noix de 500 g | 29,5 |
| 16 | Chariot à sucre | 1,5 ; 0 ; 1 → 0,2 ; 0 ; 1 | la botte tape son derrière → il file sur ses rails | rails à gorge ; semelle aussi large que le chariot | 30 |
| 17 | Levier du grille-pain | −0,2 ; 0,6 ; 1 | le nez en biseau du chariot l'abaisse → cran | C ; biseau de 45°, chariot de 6 kg, levier de 0,5 kg | 30,8 |
| 18 | Ça grille | −0,6 ; 0 ; 1 | les fils rougissent, un filet de fumée → à point, ça lâche | H : `cuisson` atteint 1, puis le ressort | 31,2 |
| 19 | Saut de la tartine | −0,6 ; 0,8 ; 1 → −1,7 ; 0,7 ; 1 | éjectée à 1,3 m → elle retombe sur la planche inclinée | éjection à vitesse imposée, rotation nulle ; planche de 1 m à rebords | 38,2 |
| 20 | Assiette à ressort | −2 ; 0,5 ; 1 | la tartine glisse dedans, 0,6 kg → l'assiette descend de 0,12 m | elle glisse à 25° sur du bois ciré ; seuil 0,3 kg (B) | 39,5 |
| 21 | Couteau à beurre | −2,9 ; 1,4 ; 1 | l'assiette tire la goupille → le bras descend, se pose, balaie | I ; le bras suit une came : la pression vient d'un poids, pas du hasard | 40,5 |

**Durée : 44 s environ, 21 maillons.**

**Les principes.** Équilibre instable, roulement, levier, poids de l'eau, poulie, ressort, chaleur.

**À regarder.**
- *Suspense* : le réveil, au bord de l'étagère. Il regarde en bas. Il s'arrête. Il repart. (Plan serré, 2 s.)
- *Fausse panne* : le seau est aux trois quarts et rien ne bouge. L'oie regarde sa montre. Le loquet lâche.
- *Surprise* : tout repart dans l'autre sens, juste devant nous.
- *Ralenti* (0,25) : la noix en vol, puis la tartine au sommet de son saut, avec une miette qui se sépare.

**L'oie.** Elle est à table, à gauche. La tartine passe à dix centimètres de son bec : elle recule le bec de dix centimètres. **La souris.** Elle traverse derrière la file au départ, compte les biscuits, en vole un en trop : elle le remplace par un vrai domino.

**RÉPARER.** Il manque la cuillère du milieu du zigzag, le contrepoids, la gouttière en louche. Réserve : 2 cuillères, 1 planche, 1 contrepoids réglable, 1 toboggan, 4 dominos.
- *Solution 1, à l'identique* : cuillère de (−1,3 ; 3,7) à (−2,8 ; 3,4) ; contrepoids 7 kg en 2,4 ; louche en place.
- *Solution 2, par le vide* : pas de cuillère du milieu : la planche en dosseret à (−1,1 ; 3,2) renvoie la bille sur la dernière. Pas de louche : quatre dominos de (3,1 ; 0,5) à (2,3 ; 0), la noix tombe sur le premier, le dernier appuie sur la languette.
- *Solution 3, à l'oreille* : pas de contrepoids : la ficelle du seau est nouée droit sur la goupille du réveil. Le seau tire en descendant. L'inventeur n'y avait pas pensé.

**SABOTER.**
1. *Tourner le grille-pain d'un demi-tour.* Promesse : « Elle va sauter de l'autre côté. » La tartine part vers la droite, retombe sur la languette de la botte réarmée, qui la renvoie. Trois allers-retours, puis elle se colle au carreau, côté pas encore beurré. Le couteau beurre l'assiette, avec soin.
2. *Rapprocher le seau du mur de 0,5 m (x = 0,5).* Promesse : « Juste à côté. » L'eau tombe sur la table ; le carton de farine, qui dormait là, boit, s'affaisse, glisse et bascule sur l'oie. Oie blanche. On ne voit pas la différence. Elle, si.

**Bravo.** « Une tartine. Quarante-quatre secondes. Le progrès. » **Ratées.** « Le pain est cru. Le beurre est vexé. » / « Presque. Le petit déjeuner devient un déjeuner. »

## 2. Bonne nuit (entrée, mur)
**La tâche.** Éteindre une bougie. **Le geste.** Ouvrir la petite porte verte (`tourner`).
**Le mot.** « Souffler dessus ? Et si je suis enrhumé ? »
**La fin.** L'éteignoir tombe. Noir complet, deux secondes. Une allumette craque : c'est l'oie. Elle rallume. Elle lisait.

```text
   6 |                                           [   ]
 5,6 |  [   ]                                    [   ]
 5,2 |  [   ]                                    [   ]
 4,8 |  [ 1 ====2====  ]
 4,4 |              [ 3] [  ]                             o--o
   4 |                   [4 ] [  ]                        |  :
 3,6 |                        [5 ]====6===                | :
 3,2 |                                    ==              | :
 2,8 |                                /   \                 :
 2,4 |                               (  o  ) 7          / \ :
   2 |                                \___/                :
 1,6 |                          = = === =                 14
 1,2 |          [   = = = === 8=                           13
 0,8 |          [ 9 ]                                    *  15
 0,4 |            10--------------11------------L    12
   0 |
     ++----+----+----+----+----+----+----+----+----+----+----+----+
     −6   −5   −4   −3   −2   −1    0    1    2    3    4    5    6
```
3, 4, 5 : godets ; 7 : roue à poches ; 9 : plateau ; `*` : la flamme, à son arrivée ; en haut à droite : la porte du coucou (branche pour rire).

| n° | pièce | cotes (m) | cause → effet | fiable parce que | t (s) |
|---|---|---|---|---|---|
| 1 | La petite porte verte | −5,2 ; 4,8 | le doigt l'ouvre → la bille rouge n'est plus retenue | la porte EST la butée ; F | 0 |
| 2 | Rail d'entrée | −4,7 ; 5 → −3,2 ; 4,75 | la bille roule jusqu'au premier godet | E ; pente de 9° | 0,8 |
| 3 | Premier godet gourmand | −2,9 ; 4,4 | il avait une bille, il en a deux → il bascule à droite | B : seuil à 1,5 bille ; amorti, ergot qui le tient penché (C) | 2,6 |
| 4 | Deuxième godet | −1,9 ; 4 | 1 + 2 = 3 → il bascule | B : seuil à 2,5 ; les billes tombent de 0,2 m, bord contre bord | 4,8 |
| 5 | Troisième godet | −0,9 ; 3,6 | 1 + 3 = 4 → il bascule | B : seuil à 3,5 ; il penche plus lentement, il est lourd | 7,4 |
| 6 | Goulotte | −0,5 ; 3,6 → 1,4 ; 3,35 | quatre billes passent en file indienne | E ; la file se forme toute seule | 10,4 |
| 7 | Roue à poches | 1 ; 2,4 | quatre billes dans la poche de droite → un demi-tour, elle les rend en bas | B : cliquet à 3,5 billes ; volet qui n'ouvre qu'en bas (C) | 12,6 |
| 8 | Rail du retour | 0,7 ; 1,6 → −3,1 ; 1,1 | les quatre billes repartent à gauche | E ; pente de 7,5° ; F à l'arrivée | 16,6 |
| 9 | Plateau | −3,6 ; 1 | il s'enfonce d'un cran par bille ; au quatrième, il touche | B : ressort à 3,5 billes ; glissière verticale | 20,1 |
| 10 | Renvoi coudé | −3,6 ; 0,4 | le plateau l'écrase → il tire la longue ficelle vers la gauche | C ; bras égaux, course de 0,4 m | 23,1 |
| 11 | Longue ficelle | −3,2 ; 0,4 → 2,3 ; 0,4 | six mètres de ficelle se tendent → la cale saute | mou de 5 cm pour 40 de course ; anneaux tous les mètres | 23,5 |
| 12 | Chariot de la bougie | 2,6 ; 0,55 → 4,3 ; 0,4 | plus de cale → la bougie roule vers son destin, à petite vitesse | pente de 5°, tampon de liège ; trop lent pour se souffler toute seule | 24,3 |
| 13 | La flamme et la ficelle | 4,55 ; 1,2 | la flamme s'arrête à 0,2 m de la ficelle de l'éteignoir → elle la brûle | H : règle `feu-corde` de Fracas, 2 s environ ; C : la butée fixe la distance | 26,9 |
| 14 | Éteignoir | 4,3 ; 2,6 → 4,3 ; 1 | plus de ficelle → il tombe droit sur la mèche | deux tringles le guident ; 1,5 kg ; cloche de 0,5 m pour une mèche de 0,03 | 29,5 |
| 15 | Noir | 4,3 ; 0,9 | plus d'air → plus de lumière | règle : flamme sous cloche = éteinte | 30,1 |

**Durée : 32 s environ, 15 maillons.**

**La branche pour rire.** La roue à poches entraîne un pignon : la porte du coucou s'ouvre en (3 ; 5,2). La souris en sort, en bonnet de nuit, souffle dans une minuscule trompette, rentre. Aucun maillon n'en dépend.

**À regarder.**
- *Suspense* : 1 bille, 2, 3, 4. On comprend au deuxième godet, on jubile au troisième.
- *Fausse panne* : la bougie est arrivée, l'éteignoir est au-dessus, et rien. Deux secondes. Puis on voit la ficelle fumer.
- *Surprise* : la bougie s'éteint elle-même.
- *Ralenti* (0,2) : le dernier brin de ficelle se défait, fibre par fibre.

**L'oie.** Dans son cadre, à droite : on la croyait en peinture. Elle tourne une page. **La souris.** Le coucou.

**RÉPARER.** Il manque le deuxième godet, le renvoi coudé, une poulie de l'éteignoir. Réserve : 1 godet, 1 rail court, 1 équerre, 2 poulies, 1 bille.
- *Solution 1* : tout remettre.
- *Solution 2* : un rail court de (−2,5 ; 4,2) à (−1,2 ; 4) à la place du godet. Il manque alors une bille au compte, et le troisième godet boude (échec très lisible : 3 sur 4). On y pose la bille de réserve : 2 + 2 = 4.
- *Solution 3* : sans équerre, la ficelle passe sous une poulie en (−3,6 ; 0,2) et s'attache au plateau.

**SABOTER.**
1. *Reculer la butée de la bougie de 0,5 m (x = 3,8).* Promesse : « Elle s'arrêtera avant. » La flamme lèche une autre ficelle : celle du cadre de l'oie. Le cadre pique du nez. L'oie glisse hors du tableau, livre compris, et va lire ailleurs. La bougie brûle toujours.
2. *Ajouter une bille au premier godet.* Promesse : « Une de plus, qu'est-ce que ça change ? » Les godets basculent trop tôt, les billes arrivent en retard et en désordre, la roue fait trois tours, le coucou sort quatorze fois. La souris finit aphone.

**Bravo.** « Une bougie de moins. Facture d'électricité : inchangée. » **Ratées.** « Elle brûle toujours. Elle a l'air de sourire. »

## 3. Presque (salon, sans fin)
**La tâche.** Donner un morceau de fromage à la souris. **Le geste.** Aucun : elle tourne déjà. Un doigt sur la roue la relance.
**Le mot.** « Mouvement perpétuel. Coût : un fromage. (Le même depuis le début.) »
**L'honnêteté.** Le moteur, c'est la souris. Elle court après le fromage, la roue monte les billes, les billes éloignent le fromage. Rien n'est gratuit, sauf l'espoir.
**Le compteur.** Une plaque de laiton : « Fromages donnés : 0 ».

```text
   6 |
 5,6 |         o--------------------------------------o
 5,2 |         |     ======3=                         |
 4,8 |         |  [ ]        =====4                   |
 4,4 |         |  [ ]                                 |
   4 |         |  [ ]                    6            |
 3,6 |         |  [ ]       5                         |
 3,2 |         |  [ ]                           8     |
 2,8 |         |  [2]  ========7=======  [_____]o     |
 2,4 |         |  [ ]                  =   9          |
   2 |         |  [ ]                            10
 1,6 |         |  [ ]                                 11
 1,2 |   / 1 \ 12 [ ]
 0,8 |  (  o  ----- ]                                 =13=====
 0,4 |   \___/<>  [ ]====================14===========
   0 |
     ++----+----+----+----+----+----+----+----+----+----+----+----+
     −6   −5   −4   −3   −2   −1    0    1    2    3    4    5    6
```
1 : roue de la souris ; 2 : ascenseur à godets ; 5 à 8 : lames de bois qui chantent ; 9 : tirelire ; `<>` : le fromage au bout de sa ficelle ; en bas, le grand plancher en pente.

| n° | pièce | cotes (m) | cause → effet | fiable parce que | t (s) |
|---|---|---|---|---|---|
| 1 | La souris court | −5 ; 0,8 | elle voit le fromage → la roue tourne à 2 rad/s | moteur à couple limité : la roue ne cale jamais et ne s'emballe pas | 0 |
| 2 | Ascenseur à billes | −3,4 ; 0,6 → −3,4 ; 5,2 | la courroie monte huit godets → une bille toutes les 3 s en haut | godet fermé aux trois côtés ; il ne puise qu'une bille à la fois (sas en bas) | 2 |
| 3 | Rail du plafond | −3 ; 5,2 → −0,6 ; 4,9 | la bille roule, à la vue de tous | E ; pente de 7° | 8 |
| 4 | Aiguillage à bascule | −0,3 ; 4,7 | une bille à gauche, la suivante à droite, toujours | C : deux positions stables, et c'est la bille elle-même qui le retourne | 10,4 |
| 5 | Lames qui chantent, côté gauche | −0,7 ; 4,4 → −2,6 ; 3,1 | huit marches de bois, huit notes : la mélodie monte | marches à rebord ; hauteur de chute égale, donc volume égal | 11 |
| 6 | Lames qui chantent, côté droit | 0,1 ; 4,4 → 2 ; 3,6 | la bille suivante répond, quatre notes plus bas | la même pièce, retournée | 14,2 |
| 7 | Rail gauche | −2,6 ; 2,9 → 0,6 ; 2,6 | la voie de gauche rejoint le centre | E ; pente de 5,4° | 16,6 |
| 8 | Rebond du tambour | 2,3 ; 3,2 | un « poum » → la voie de droite revient vers le centre | D : dosseret ; tambour incliné, rebond plafonné | 19,6 |
| 9 | Tirelire à huit | 1,4 ; 2,6 | elle avale les billes une à une | B : seuil à 7,5 billes ; cloison : les suivantes attendent dehors pendant qu'elle verse | 20,5 |
| 10 | Le grand déferlement | 1,8 ; 2,4 → 3,4 ; 1,8 | huit billes d'un coup → grondement, le plateau s'enfonce | A : 16 kg contre 5 de contrepoids | 38,5 |
| 11 | Plateau et ficelle du fromage | 3,6 ; 1,6 | il descend de 1 m → à l'autre bout de la ficelle, le fromage monte de 1 m, vers le nez de la souris | poulies de haut en bas ; course limitée par une butée (C) | 40 |
| 12 | Presque | −4,2 ; 1,4 | le fromage passe à deux moustaches de son nez → elle accélère, tend la patte | jamais atteint : la butée est à 0,15 m de la patte | 41,2 |
| 13 | Le plateau se vide | 3,8 ; 0,8 | il se penche en bas de course, rend ses billes, remonte → le fromage redescend hors de portée | C ; masselotte de rappel de 5 kg | 42,8 |
| 14 | Rail de retour | 5 ; 0,7 → −3,1 ; 0,2 | tout ce qui tombe, ici ou ailleurs, roule jusqu'à l'ascenseur | le sol entier est un entonnoir : une bille perdue revient toute seule | 44,2 |

**Durée : 50 s environ, 14 maillons.**

**La boucle.** L'ascenseur prend une bille toutes les 3 s, la tirelire en compte huit : elle verse toutes les 24 s. C'est la période qu'on ressent. Quatorze billes en tout : huit entre la tirelire et la file d'attente du bas, six en route ; au-dessous de quatorze, il y aurait des trous dans la mélodie. La période se cale d'elle-même : si la souris ralentit, tout ralentit avec elle.
**Pour durer.** Le vrai secret est le dernier maillon. À éprouver une heure entière dans Node : quatorze billes au départ, quatorze à la fin.

**À regarder.**
- *Suspense* : la septième bille tombe dans la tirelire. Il ne se passe rien. Et la huitième lambine sur le rail.
- *Fausse panne* : toutes les cinq boucles, la souris s'arrête, boit, regarde le compteur. Les godets redescendent d'un cran. Elle repart.
- *Surprise*, une fois sur vingt boucles (huit minutes) : elle descend de sa roue, marche jusqu'au fromage, le prend, le mange. La machine s'éteint doucement, note par note. Silence. Elle sort un fromage neuf de sa ceinture, l'accroche, remonte. Le compteur affiche toujours 0 : « à la main, ça ne compte pas ».
- *Ralenti* (0,35) : le déferlement, seulement quand on pose le doigt dessus.

**L'oie.** Endormie dans le fauteuil. Une bille sur huit lui passe sous le bec ; elle ronfle en mesure avec les lames. **La souris.** Vedette. Payée au résultat.

**RÉPARER.** Il manque l'aiguillage, la cloison de la tirelire, une poulie. Réserve : 1 aiguillage, 1 entonnoir, 1 poulie, 2 rails courts.
- *Solution 1* : l'aiguillage. *Solution 2* : pas d'aiguillage, un entonnoir en (−0,3 ; 4,6) et un seul côté qui chante : la période ne bouge pas (c'est l'ascenseur qui la donne), mais la mélodie perd ses réponses. Elle tourne quand même. *Solution 3* : deux rails en V renversé : la bille choisit au hasard, le salon devient du jazz.

**SABOTER.**
1. *Baisser la butée du fromage de 0,2 m.* Promesse : « Allez, une fois. » Elle l'attrape. Elle s'assoit. Elle mange. Toutes les billes redescendent et s'alignent sagement. « Mouvement perpétuel : terminé. »
2. *Doubler la courroie.* Promesse : « Plus vite, donc mieux. » Les billes montent deux fois trop vite, l'aiguillage bégaie, la mélodie devient un galop, la tirelire verse sans arrêt, le fromage fait l'essuie-glace. La souris descend, coupe la courroie, note la date.

## 4. Chapitre deux (bibliothèque, mur)
**La tâche.** Tourner une page. **Le geste.** Tirer le livre rouge (`pousser`, +x).
**Le mot.** « Lire au lit sans sortir la main de la couverture. Brevet refusé, pages collées. »
**La fin.** La page se tourne. On lit : *Suite au tome 2*. Le tome 2, c'était le livre rouge. Celui du départ. Il est sous tous les autres.

```text
   6 |
 5,6 |
 5,2 |                     \ 3 /          |
 4,8 | _1________2_________ \_/           |
 4,4 |                        |           |
   4 |                        4           |
 3,6 |                        5          [P]
 3,2 |                     [_/\_]        :|           H
 2,8 |                             /  \ 7 |      9        12
 2,4 |                            ( o :) 6|      (  ) H    13
   2 |                             \__/   |       10
 1,6 |                                    |   [    ]  H
 1,2 |                                    |   [    ]         14 15
 0,8 |                   [       ]        |   [    ]      _________
 0,4 |                   [       ]        -----  8 ]
   0 |                                                11
     ++----+----+----+----+----+----+----+----+----+----+----+----+
     −6   −5   −4   −3   −2   −1    0    1    2    3    4    5    6
```
3 : trémie ; 5 : auget ; 6 : roue à quatre dents ; 8 : caisse de sable, pleine d'avance (à gauche, le tiroir reçoit celui des augets) ; `[P]` : le plomb ; `(  )` : le globe ; `H` : l'échelle à roulettes ; à droite, le lutrin.

| n° | pièce | cotes (m) | cause → effet | fiable parce que | t (s) |
|---|---|---|---|---|---|
| 1 | Le livre rouge | −5,6 ; 4,8 | le doigt le fait pencher → il pousse son voisin | A ; un livre debout ne demande qu'à tomber | 0 |
| 2 | Neuf livres en dominos | −5,2 ; 4,8 → −2,3 ; 4,8 | la rangée s'abat, du plus mince au dictionnaire | chaque livre 1,2 fois plus lourd que le précédent ; pas de 0,35 m pour 0,9 de haut | 0,5 |
| 3 | Le dictionnaire et la trémie | −1,4 ; 5 | il tombe sur la tige → la trappe de la trémie s'ouvre | I ; 4 kg sur une tige qui en demande 0,5 ; cran d'ouverture (C) | 2,7 |
| 4 | Filet de sable | −1,2 ; 4,4 → −1,2 ; 3,2 | 40 grains, trois par seconde, bruit de pluie (le rendu en fait un filet continu) | G : la trémie contient quatre augets, pas un grain de plus | 3,5 |
| 5 | Auget à bascule | −1,3 ; 3 | plein d'un côté, il verse, présente l'autre côté | B : masselotte ; deux positions stables (C) | 5,5 |
| 6 | Roue qui compte | 0,2 ; 2,4 | chaque bascule pousse une dent : un, deux, trois… | cliquet anti-retour ; course double de celle qu'il faut pour une dent | 9,1 |
| 7 | La dent qui manque | 0,5 ; 2,4 | au quatrième cran, l'encoche passe sous le doigt → le plomb est libre | c'est un compte, pas une durée (H) | 20,1 |
| 8 | La caisse se vide | 2,6 ; 0,6 | le plomb tire la bonde → la caisse perd son sable, et le globe est posé dessus | règle « ascenseur des pharaons » de Fracas (`tas`, `repose`) | 20,6 |
| 9 | Descente du globe | 2,6 ; 2,6 → 2,6 ; 2 | le globe descend sans un bruit, bien droit, comme un roi | vitesse fixée par le trou, pas par le poids | 21,6 |
| 10 | Le globe part | 2,8 ; 1,9 | au ras du rail, plus rien ne le cale → il roule | gorge en biais de 8° ; F avant le départ | 27,6 |
| 11 | Échelle à roulettes | 3,2 ; 0,2 → 4,2 ; 0,2 | 6 kg de monde poussent 2,5 kg d'échelle → elle roule | A ; rail en haut et en bas ; butée | 28,6 |
| 12 | Le doigt qui se lèche | 4,4 ; 2,8 | l'échelle tire la goupille → la main de bois plonge son doigt dans l'éponge | I ; came : une seule trajectoire possible | 30,4 |
| 13 | La main redescend | 4,6 ; 2,2 | le contrepoids finit sa course → le doigt se glisse sous le coin de la page | le coin est corné d'avance, de 0,15 m | 32,6 |
| 14 | La page se lève | 5 ; 1,2 | le doigt la pousse → à la verticale, elle hésite | page = volet à charnière ; la came la pousse jusqu'à 100°, au-delà de l'équilibre | 34,4 |
| 15 | La page tombe | 5,6 ; 1,1 | son propre poids finit le travail | gravité ; frottement de l'air pour la lenteur | 36 |

**Durée : 37 s environ, 15 maillons.**

**À regarder.**
- *Suspense* : clic… (trois secondes de sable)… clic. On compte avec elle.
- *Fausse panne* : la page, debout, parfaitement immobile. Une seconde et demie. L'oie retient son souffle, malgré elle.
- *Surprise* : la main se lèche le doigt.
- *Ralenti* (0,3) : la page à la verticale, la poussière dans la lumière verte.

**L'oie.** Devant le lutrin, elle lisait la page de gauche. Elle n'avait pas fini. **La souris.** Dans l'éponge : elle s'y lavait. Elle ressort, digne, avec une serviette.

**RÉPARER.** Il manque trois livres, l'auget, la cale du globe. Réserve : 4 livres, 1 auget, 1 roue à aubes, 1 seau, 1 poulie.
- *Solution 1* : l'auget. *Solution 2* : la roue à aubes sous le filet de sable, en (−1,2 ; 3) : elle tourne sans cliquet, la roue qui compte va deux fois plus vite, le résultat est le même. *Solution 3* : le seau pendu à une poulie en (−1,2 ; 4,2) : plein de sable, il tire directement le plomb. Plus court. Moins beau. L'oie préfère.

**SABOTER.**
1. *Remonter la trémie d'un tour : double ration de sable* (réglage `sable` à 80). Promesse : « Le sable, c'est comme le sel. » L'auget continue, la roue aussi : le plomb est déjà parti, la main recommence. Elle tourne une page, puis une autre, puis tout le livre, en bourrasque. Elle finit par tourner le lutrin.
2. *Pousser l'échelle de 1 m à droite.* Promesse : « Elle gênait. » Le globe n'a plus rien à pousser. Il roule, prend de l'élan, traverse le lutrin et part au couloir. On entend la maison l'accueillir, pièce après pièce. L'oie : « La Terre est partie. »

**Bravo.** « Page 42. Il en reste 311. » **Ratées.** « La page résiste. C'est un roman russe. »


## 5. Le Placard (couloir, derrière une porte)
**La tâche.** Refermer la porte du placard. **Le geste.** L'ouvrir (`tourner` la poignée).
**Le mot.** « On me reproche de laisser les portes ouvertes. Plus maintenant. »
**La fin.** La porte claque. Noir. On n'a rien rangé, rien pris, on n'a même pas retrouvé le manteau. Par le trou de la serrure : la souris rallume l'ampoule, s'assoit au milieu des boules et reprend sa lecture.

```text
   6 |
 5,6 | |    2                              |     o---o           |
 5,2 | |   \°°======                       |         |    ----   |
 4,8 | |            ======3============[ ] |     |   |   :   |   |
 4,4 | |                               [4] |     |   13 :   [|]  |
   4 | |    [ ] ==========5===========     |     |  <(|):        |
 3,6 | |    [6]=                           |     |     :    [ ]  |
 3,2 | |       ===========7======      [ ] |     |    :          |
 2,8 | |                         ======[8] |     |           14  |
 2,4 | |                  9===========     |17   |             1 |
   2 | |    [ ]===========                 |     |               |
 1,6 | |    [ ========10          11       |     |   16          |
 1,2 | |                =======OOOO        |     |  (gant)  15   |
 0,8 | |                                   |     |               |
 0,4 | |                                 12------|               |
   0 | |                                   |                     |
     ++----+----+----+----+----+----+----+----+----+----+----+----+
     −6   −5   −4   −3   −2   −1    0    1    2    3    4    5    6
```
À gauche, le fond du placard (x < 1,4) ; à droite, le dos de la porte, ouverte à plat (x > 1,4). 3, 5, 7, 9 : les nids ; 12 : la hache (carton doré, on voit l'étiquette) ; 14 : le poids.

| n° | pièce | cotes (m) | cause → effet | fiable parce que | t (s) |
|---|---|---|---|---|---|
| 1 | La porte s'ouvre | 5,4 ; 2,4 | la main l'ouvre à plat contre le mur → la ficelle du gond se tend, l'ampoule s'allume | C : la porte s'arrête contre le mur | 0 |
| 2 | Bocal de boules | −4,8 ; 5,2 | la ficelle tire la languette → la boule 1 (jaune) sort | I ; sas à une boule | 1,5 |
| 3 | Rail jaune | −4,3 ; 5,1 → 0,4 ; 4,7 | elle traverse tout le placard | E ; pente de 5° | 2,2 |
| 4 | Nid jaune | 0,8 ; 4,5 | elle s'y couche et y reste → son poids lève le verrou de la bleue | B : 2 kg pour un verrou qui en demande 1 ; elle ne ressort jamais | 5,9 |
| 5 | Rail bleu | 0,3 ; 4,2 → −4,2 ; 3,8 | la boule 2 repart dans l'autre sens | F : elle attendait dans un creux, pose exacte | 6,5 |
| 6 | Nid bleu | −4,6 ; 3,6 | même geste, deuxième verrou, plus gros | B | 10,1 |
| 7 | Rail rouge | −4,2 ; 3,3 → 0,4 ; 2,9 | la boule 3, avec un grelot dedans | E, F | 10,7 |
| 8 | Nid rouge | 0,8 ; 2,7 | troisième verrou : quatre clés, une chaînette, un cadenas ouvert depuis toujours | B | 14,4 |
| 9 | Rail vert | 0,3 ; 2,4 → −4,2 ; 2 | la boule 4, lente : elle passe dans la doublure d'un manteau | E ; le manteau n'est qu'un rideau, il ne la touche pas | 15,2 |
| 10 | Nid vert et rail orange | −4,5 ; 1,6 → −1,2 ; 1,25 | la 5 part, prend tout l'élan possible | E ; pente de 6° | 19 |
| 11 | La file des quatre | −0,9 ; 1,2 → 0,2 ; 1,1 | elle pousse la file → la blanche tombe au bout | file pleine : pousser une boule de 0,3 m en sort une, sans compter sur l'élan | 21,8 |
| 12 | Grande tringle | 1 ; 0,4 | la blanche tombe dans la cuvette → la tringle glisse vers la porte et tire la ficelle de la hache | A : 2 kg tombés de 0,7 m ; C | 22,6 |
| 13 | La hache | 3,4 ; 4,6 | plus de retenue → elle se balance, siffle, tranche | arc de 90° à travers une ficelle tendue : elle ne peut pas passer à côté | 23,3 |
| 14 | Le poids | 5 ; 4,2 → 5 ; 1,6 | sa ficelle est coupée → il tombe de 2,6 m | I ; deux glissières | 24,7 |
| 15 | Le verrou du bas | 4,8 ; 1,2 | la chaînette du poids le tire → le grand ressort n'est plus retenu | A : 12 kg contre 0,6 | 25,5 |
| 16 | Le gant | 3,4 ; 1,2 | il se détend contre le mur → la porte repart sur ses gonds | I ; ressort armé par l'ouverture elle-même : c'est toi qui as payé | 26 |
| 17 | Clac | 1,6 ; 2,4 | la porte se ferme, le loquet aussi, l'ampoule s'éteint | C ; loquet à biseau ; porte lancée à 70° par seconde, freinée à la fin | 26,6 |

**Durée : 29 s environ, 17 maillons.**

**À regarder.**
- *Suspense* : l'étage par étage. Le rail d'après est toujours plus long d'un souffle.
- *Fausse panne* : la hache a tranché… l'ampoule vacille, la boule blanche roule un peu, rien. Le poids n'a pas bougé : son nœud glisse. Il glisse. Il tombe.
- *Surprise* : le gant ne frappe personne. Il pousse le mur. C'est la porte qui part.
- *Ralenti* (0,2) : la porte se ferme, et la caméra reste DANS le placard. La raie de lumière se réduit à rien.

**L'oie.** Dans le couloir, pile dans la course de la porte. La porte la pousse, à la vitesse d'une porte. Elle sort du cadre sans décroiser les pattes. **La souris.** Elle vit ici.

**RÉPARER.** Il manque le verrou bleu, la hache, la tringle. Réserve : 1 verrou, 1 ciseaux à levier, 1 bougie, 1 planche, 1 ficelle.
- *Solution 1* : la hache. *Solution 2* : les ciseaux en (4,4 ; 5), la ficelle de la tringle tire leur levier. *Solution 3* : la bougie en (4,2 ; 4,3), sous la ficelle ; la tringle retire l'éteignoir. Deux secondes de plus, et ça sent la bougie. Pour la tringle : la ficelle passe à la poulie du haut, attachée à la cuvette.

**SABOTER.**
1. *Desserrer le ressort de la porte à fond* (réglage `force` au maximum). Promesse : « Une porte, ça se ferme. » Elle se ferme. Elle continue. Elle se rouvre de l'autre côté du mur, dans la salle de bains, sur l'oie qui prenait sa douche.
2. *Échanger le bocal et la boule de quilles du dessus.* Promesse : « C'est rond aussi. » Elle descend tout droit, étage par étage, à travers les rails. En bas, elle pousse délicatement la tringle, avec quatre rails sur les épaules. La porte se ferme. Le meilleur temps de la maison : onze secondes.

**Bravo.** « Fermée. Comme avant que tu arrives. » **Ratées.** « Elle reste ouverte. Le courant d'air te remercie. »

## 6. Une bulle (salle de bains, libre)
**La tâche.** Faire une bulle de savon. Une. **Le geste.** Tirer la chaîne de la chasse d'eau (`lacher`).
**Le mot.** « Deux cents litres, une bulle. J'en espérais deux. »
**La fin.** Tout s'est tu. La bulle traverse la pièce, énorme, parfaite, avec toute la salle de bains dedans, à l'envers. Elle se pose sur le bec de l'oie. L'oie louche. *Pic.*

```text
   6 |
 5,6 | [     ]
 5,2 |
 4,8 | [     ]
 4,4 | [| 2  ]   o---------o
   4 |  |      /|\         |
 3,6 |  |      -o-  3      |
 3,2 |  1      \|/ =       |   :o----o7
 2,8 |              =5=    |          [savon]     o--O
 2,4 |                       ::  -8|               |    15 [  ]
   2 |               [           |                 |      16
 1,6 |               [      6    | |   10 = = 11=  | 13    [  17
 1,2 |               [           |               =12        14
 0,8 |               [     4     ] |[    ]         |       <##]
 0,4 |                              [ 9  ]            [   ]
   0 |                              [    ]            [   ]   (oie)
     ++----+----+----+----+----+----+----+----+----+----+----+----+
     −6   −5   −4   −3   −2   −1    0    1    2    3    4    5    6
```
5 : baignoire à pattes de lion ; 8 : le siphon de verre ; 9 : bassine à mousse ; `o--O` : le bras et son anneau ; `<##]` : le soufflet.

| n° | pièce | cotes (m) | cause → effet | fiable parce que | t (s) |
|---|---|---|---|---|---|
| 1 | La chaîne | −5,6 ; 3 | le doigt tire → le réservoir se vide | C : clapet à cran, une chasse n'est jamais à moitié tirée | 0 |
| 2 | Réservoir | −5,2 ; 4,4 | 60 gouttes d'eau partent en trombe dans le tuyau | G : c'est toute l'eau de la machine, elle resservira trois fois | 0,8 |
| 3 | Roue à aubes | −4 ; 3,6 | l'eau la fait tourner → elle déroule la ficelle | l'eau passe entre deux joues : pas une goutte à côté ; quatre tours pour deux utiles | 2,3 |
| 4 | Le bouchon | −1,8 ; 1 | la ficelle se déroule → il descend, *plop* | il pend juste au-dessus de son trou, guidé ; et il est lourd (A) | 4,8 |
| 5 | Gouttière et baignoire | −3,4 ; 3 → −2,8 ; 2,7 | l'eau continue jusqu'à la baignoire → elle monte | E ; bouchon posé AVANT la première goutte : 2 s de tuyau pour ça | 5,8 |
| 6 | Le canard s'élève | −1,6 ; 1,6 | il flotte → il monte de 0,7 m, très satisfait | règle `flotte` ; il coulisse sur la chaîne du bouchon, il ne dérive pas | 13,8 |
| 7 | La savonnette | 0,4 ; 2,8 | son chapeau pousse le levier → elle glisse et tombe dans la bassine | savon sur zinc mouillé : frottement 0,06 ; D : bassine de 1,2 m | 14,3 |
| 8 | Le siphon se décide | −0,4 ; 2,2 | l'eau atteint le coude → *glouglou*, il s'amorce et vide tout | C'EST LE seuil franc (B) : en dessous rien, au-dessus tout ; coude à 85 % de la hauteur | 15,3 |
| 9 | La mousse | 0,5 ; 0,6 | l'eau du siphon bat la savonnette → la mousse gonfle, déborde | H : elle monte tant qu'il y a eau et savon ; colonne guidée par un paravent sur trois côtés | 22,3 |
| 10 | La balle de celluloïd | 0,6 ; 1,8 | posée sur la mousse, elle monte avec elle et passe le bord | elle pèse 30 g ; le seul côté sans paravent est celui de la gouttière | 27,3 |
| 11 | Gouttière | 1,3 ; 1,7 → 2,7 ; 1,4 | la balle roule jusqu'à la tasse | E ; pente de 12° parce qu'elle est légère | 28,5 |
| 12 | La tasse | 2,9 ; 1,2 | le poids d'une balle, presque rien → le loquet de l'anneau s'ouvre | B : seuil à 10 g ; I : le bras est armé d'avance | 29,9 |
| 13 | Le bras à anneau | 3,4 ; 1,6 | il plonge dans l'eau savonneuse, attend, ressort | came unique ; il ressort à 0,3 m/s, le film ne craint rien | 30,5 |
| 14 | La brique et le soufflet | 4,9 ; 1,4 | le bras, en haut, tire une goupille → la brique descend sur le soufflet | I ; valve étroite : elle ne peut pas descendre vite | 33,9 |
| 15 | La bulle | 3,9 ; 2,6 | l'air passe dans l'anneau → le film se bombe, se bombe… | souffle constant : le diamètre est un état qui croît jusqu'à 0,7 m | 35,1 |
| 16 | Elle se détache | 3,6 ; 3 → 5,2 ; 1,2 | elle monte, hésite, dérive vers l'oie | trajectoire guidée avec trois petits tremblements : c'est un ballon qui connaît son texte | 39,1 |
| 17 | Pic | 5,2 ; 1,1 | le bec → plus de bulle | c'est l'état « posée 1 s » qui la crève | 45,1 |

**Durée : 47 s environ, 17 maillons.**

**À regarder.**
- *Suspense* : la bulle. Tout le monde l'a compris : si elle casse, on recommence tout.
- *Fausse panne* : la baignoire est pleine à ras bord. Silence. Une goutte. L'eau tremble. Le siphon avale.
- *Surprise* : le canard, qui descend avec le niveau et s'échoue, l'air trahi.
- *Ralenti* (0,15) : l'éclatement ; la peau se déchire d'un point à l'autre, puis une couronne de gouttes.

**L'oie.** En bonnet de bain, dans le fauteuil du fond, avec sa tasse. **La souris.** Elle surfe sur la mousse et passe la gouttière debout sur la balle.

**RÉPARER.** Il manque la roue à aubes (donc le bouchon ne descend pas), le siphon, la tasse. Réserve : 1 roue, 1 tuyau souple, 1 seau, 1 éponge, 1 poulie, 1 bascule.
- *Solution 1* : roue et siphon. *Solution 2* : pas de roue : l'éponge, posée sur le bouchon tenu par une ficelle fine : la première eau la gorge, elle s'alourdit, le bouchon descend tout seul. *Solution 3* : pas de siphon : le seau flotte dans la baignoire ; au bord, il passe par-dessus et verse d'un coup.

**SABOTER.**
1. *Double savon* (deuxième savonnette sur la planche). Promesse : « Plus de savon, plus de bulle. » La mousse ne s'arrête plus. Elle prend la bassine, la gouttière, le bras, le fauteuil. Il ne reste qu'un bonnet de bain qui dépasse, et une tasse. La bulle part quand même. Elle est minuscule.
2. *Tourner le soufflet de 180°.* Promesse : « Il soufflera dans l'autre sens. » Il aspire l'anneau, le film, la balle, le bonnet. Puis il tousse, et tout ressort en une seule fois : quarante bulles, et une plume.

**Bravo.** « Une bulle. Diamètre : soixante-dix centimètres. Durée de vie : six secondes. Regrets : aucun. »

## 7. La Souris (atelier, mur)
**La tâche.** Attraper la souris. **Le geste.** Lâcher le marteau (`lacher`).
**Le mot.** « Elle est rusée. Je suis ingénieur. »
**La fin.** La cage tombe pile, avec un bruit magnifique, sur l'assiette de fromage. Le fromage est capturé. Vivant. La souris, dehors, fait le tour, évalue la qualité du travail, attache une ficelle à la cage et emporte le tout. Fromage livré, cage comprise.

```text
   6 |
 5,6 |    1
 5,2 |                3 4                    10
 4,8 |    |          |--o---[]       /b\    e e e      11
 4,4 |    |== =2==                  =========9======== <-o-/
   4 |   [M]      =           5 6                           12
 3,6 |                       U--o---[]                      |
 3,2 |                                     13-----          |
 2,8 |                          = =       [EA]   |          |
 2,4 |                            |7=8  [     ]  |          |
   2 |                                  [     ]  |          |
 1,6 |                            |     [  15 ]  |          |
 1,2 |                            |     [  14 ]  |          |
 0,8 |                            ----           |--------[--]
 0,4 |                                             16
   0 |                                  __<>___      °)   [  ]
     ++----+----+----+----+----+----+----+----+----+----+----+----+
     −6   −5   −4   −3   −2   −1    0    1    2    3    4    5    6
```
`U` : aimant au bout d'un fléau ; `b` : la clé à molette ; `e` : les écrous de la parade ; `<-o->` : l'aiguille de boussole ; `[EA]` : l'électroaimant qui tient la cage ; ligne `==` : la fente où court le chariot CACHÉ, derrière le panneau.

| n° | pièce | cotes (m) | cause → effet | fiable parce que | t (s) |
|---|---|---|---|---|---|
| 1 | Le marteau | −5,2 ; 5,4 | le doigt le lâche → il se balance et tape le boulon | A : 5 kg contre 2 ; boulon posé au point bas du balancier | 0 |
| 2 | Rail d'envol | −4,9 ; 4,4 → −3,5 ; 4,2 | le boulon roule et saute dans le vide | E ; la vitesse importe peu, l'aimant fait le reste | 0,8 |
| 3 | L'aimant l'attrape au vol | −2,9 ; 4,8 | il tombait → il remonte, *clong* | aimant de 150 N pour un boulon de 20 N ; portée 0,8 m, vol de 0,4 m (A) | 2,4 |
| 4 | Premier fléau | −2,4 ; 4,8 | 2 kg au bout → le bras descend de 0,9 m, lentement | contrepoids à 1 kg ; amorti ; C | 3,1 |
| 5 | Le voleur | −1,3 ; 3,6 | en bas, un aimant plus fort lui prend le boulon → le premier remonte, vide | rapport de force 2,5 ; écart de 0,15 m, fixé par les deux butées | 4,7 |
| 6 | Second fléau | −0,8 ; 3,6 | il descend à son tour, tout fier → un peigne de bois lui retire le boulon | le peigne passe entre les branches de l'aimant : pas de discussion | 5,3 |
| 7 | Goulotte vers le mur | −0,7 ; 2,7 → 0,2 ; 2,5 | le boulon disparaît dans un trou du panneau | D ; F ; trou de 0,6 m bordé de laiton | 7,1 |
| 8 | Rien | 0,2 ; 2,4 | rien | derrière, il pèse sur un contrepoids : le chariot caché démarre (I) | 8,1 |
| 9 | La clé qui marche | 0,3 ; 4,6 → 3,2 ; 4,6 | une clé à molette se met debout et avance toute seule sur le mur | l'aimant du chariot la tient à travers 4 cm de bois : force 120 N, clé de 12 N ; vitesse de 0,5 m/s | 10,5 |
| 10 | La parade | 1,8 ; 5 | trois écrous se lèvent sur son passage et suivent, dans l'ordre | chacun est attiré à 0,5 m ; s'il en manque un, la suite n'en dépend pas | 16,5 |
| 11 | La boussole | 3,8 ; 4,4 | l'aiguille se tourne vers la parade → sa queue soulève un loquet | seule masse de fer légère du coin ; cran après 40° (B) | 17 |
| 12 | Interrupteur à couteau | 4,8 ; 4,2 | le loquet parti, la lame tombe → le circuit s'ouvre, une étincelle | I ; la lame est à ressort ; un circuit ouvert est ouvert | 18 |
| 13 | Électroaimant | 1,4 ; 2,8 | plus de courant → il lâche tout | règle de Fracas (`tantQue`) ; rien ne tient à moitié | 18,6 |
| 14 | La cage | 1,4 ; 2,6 → 1,4 ; 0,1 | elle tombe de 2,5 m autour de l'assiette | deux guides ; assiette de 0,7 m, cage de 1,2 (D) | 19,1 |
| 15 | Le drapeau « Capturé » | 1,4 ; 1,5 | la cage écrase un ressort → le petit drapeau se dresse | I | 19,9 |
| 16 | Livraison | 1,4 ; 0,1 → 4,6 ; 0,1 | la souris tire, la cage part | la cage est sur roulettes ; pourquoi l'inventeur a-t-il mis des roulettes ? | 21,1 |

**Durée : 26 s environ, 16 maillons.**

**Attention.** Trois aimants, donc trois cercles d'influence qui ne doivent jamais se toucher : fléaux (−2,9 ; 4,8) et (−1,3 ; 3,6), portée 0,8 m ; chariot (0,3 à 3,2 ; 4,6), portée 0,6 m ; électroaimant (1,4 ; 2,8), portée 0,5 m et sensible à la cage seulement.

**À regarder.**
- *Suspense* : la souris entre pendant que la clé marche. Elle s'assied devant le fromage. Elle lève la tête vers la cage. Elle fait un pas de côté.
- *Fausse panne* : le maillon « Rien ». Le boulon est entré dans le mur. On attend. Un outil, là-bas, remue.
- *Surprise* : la clé qui marche. À la première vision, personne ne comprend.
- *Ralenti* (0,2) : le boulon qui tombe, puis change d'avis.

**L'oie.** Perchée sur l'établi, foulard relevé : sa broche en fer se tend toute seule vers le mur à chaque passage. Elle la rabat. **La souris.** Vedette. Elle est l'arrivée, le juge et le transporteur.

**RÉPARER.** Il manque un fléau, l'aimant du chariot, le ressort de la lame. Réserve : 1 aimant fort, 1 aimant faible, 1 poulie, 1 rail, 1 poids, 1 élastique.
- *Solution 1* : remettre fort et faible dans le BON ordre (à l'envers, le premier ne lâche jamais : bon échec, très clair). *Solution 2* : pas de second fléau : le premier, plus long, descend jusqu'au peigne. *Solution 3* : pas d'aimant au chariot : la ficelle du contrepoids tire directement la queue de la boussole. La clé ne marche plus. C'est triste, mais ça marche.

**SABOTER.**
1. *Mettre l'aimant fort à la place de l'aimant caché.* Promesse : « La clé tiendra mieux. » Tout l'atelier se lève : clous, pinces, scies, l'établi. Tout suit la clé, en procession, jusqu'au bout de la fente. Le mur se penche. La cage, elle, est restée en l'air avec les autres.
2. *Décaler l'assiette de 1,5 m.* Promesse : « Il n'est pas au bon endroit. » La cage tombe sur l'oie. Elle tient juste. L'oie regarde à travers les barreaux. « Capturée : une oie. Récompense : aucune. »

**Bravo.** « Capturé : un fromage. Il n'a opposé aucune résistance. »

## 8. La Promenade (grenier, sans fin)
**La tâche.** Faire prendre l'air à un chapeau. **Le geste.** Allumer la lampe (`allumer`). Ensuite, plus rien, jamais.
**Le mot.** « Un chapeau qui ne sort pas se vexe. Voir le melon de l'oncle. »
**L'honnêteté.** Le moteur est une petite flamme. L'air chaud monte, l'air froid descend, et entre les deux un écran de fer-blanc bascule. La montgolfière respire.
**Le manège.** Six têtes : un mannequin de couture, un épouvantail, un buste de plâtre, une horloge, un hibou empaillé, et l'oie.

```text
   6 |
 5,6 |                     o----------|-----------o
 5,2 |                     |          |           |
 4,8 |             |       |          5           |
 4,4 |             |       7         (O)          |
   4 |             |       |                      |
 3,6 |             |       8                    _______
 3,2 |             |   /   3 \
 2,8 |             |  ( toile )                   4
 2,4 |             |   \ ___ /
   2 |             |       2 12
 1,6 |             |    6 11  o-------o    @      @      @
 1,2 |             ------===o         |    |      |      |
 0,8 |                     1          |    |      |      |
 0,4 |                     *          o----10_____9______|____
   0 |                   (lampe)
     ++----+----+----+----+----+----+----+----+----+----+----+----+
     −6   −5   −4   −3   −2   −1    0    1    2    3    4    5    6
```
2 : la toile à carreaux, sur deux fils verticaux ; 5 : l'écran basculant ; `/^^\` : le chapeau ; `@` : trois des six têtes du manège ; `(O)` : la lucarne et son volet.

| n° | pièce | cotes (m) | cause → effet | fiable parce que | t (s) |
|---|---|---|---|---|---|
| 1 | La flamme | −1,8 ; 0,5 | elle chauffe l'air sous la toile | combustible sans fin (lampe) ; aucun vent dans la pièce | 0 |
| 2 | La toile se gonfle | −1,8 ; 2,2 | l'air est chaud → elle s'arrondit, tire sur ses fils | règle `air-chaud` : 150 N à 130 °C pour 40 N à lever (A) | 1 |
| 3 | La montée | −1,8 ; 2,4 → −1,8 ; 4,4 | elle monte de 2 m, sans un bruit | deux fils tendus la guident ; vitesse limitée à 0,5 m/s | 5 |
| 4 | Le chapeau descend | 2,8 ; 3,8 → 2,8 ; 1,9 | à l'autre bout de la ficelle, il se pose sur une tête | la même ficelle : 2 m d'un côté, 2 m de l'autre ; bord large, coiffe en cône (D) | 9,5 |
| 5 | Le volet de la lucarne | 0,4 ; 4,6 | en haut, la ficelle l'entrouvre → un rayon de soleil tombe sur la tête coiffée | mou réglé : il ne s'ouvre qu'aux vingt derniers centimètres | 10 |
| 6 | L'écran bascule | −2,4 ; 1,2 | la toile touche la tringle du haut → *clac*, l'écran cache la flamme | bascule à deux positions stables (B, C) : c'est elle qui empêche la toile de s'arrêter à mi-hauteur | 11,5 |
| 7 | Elle expire | −1,8 ; 4,4 | plus de chaleur → la toile s'affaisse doucement | refroidissement de Fracas : moitié perdue en 2 s ; H | 12,1 |
| 8 | La descente | −1,8 ; 4,4 → −1,8 ; 2,4 | elle redescend → le chapeau s'envole de la tête | contrepoids réglé : 6 kg de toile contre 2 de chapeau (A) | 15,6 |
| 9 | Le manège tourne | 2,8 ; 0,4 | la ficelle du bas entraîne la croix → un sixième de tour, tête suivante | croix à six fentes : entre deux tours, elle est verrouillée | 19,6 |
| 10 | La boîte à musique | 1,4 ; 0,4 | le même axe → six notes, jamais les mêmes d'une tête à l'autre | un cylindre, six portées | 21,1 |
| 11 | L'écran revient | −2,4 ; 1,2 | la toile touche la tringle du bas → *clac*, la flamme respire | la même bascule, dans l'autre sens | 21,6 |
| 12 | Un temps | −1,8 ; 2,2 | l'air tiède hésite | H : elle repart quand elle est chaude, pas quand c'est l'heure | 22,2 |

**Durée : 24 s environ, 12 maillons.**

**La boucle.** Vingt-quatre secondes par tête, deux minutes vingt-quatre pour le tour complet. Le mouvement est lent, large, silencieux : c'est la machine qu'on laisse allumée.
**Pour durer.** Aucune pièce libre : tout est guidé, rien ne roule. C'est la plus sûre des deux.

**À regarder.**
- *Suspense* : la toile, qui frôle la tringle. Va-t-elle toucher ?
- *Fausse panne* : le chapeau se pose de travers sur le buste. Il glisse. Il tient.
- *Surprise* : à la sixième tête, l'oie. Elle ne bouge pas. Elle a l'habitude. Une fois sur trois, elle a changé de place avec le hibou ; le hibou cligne des yeux.
- *Rare* (une fois en dix minutes) : l'oie n'est pas là. La souris grimpe sur trois livres, attend, reçoit le chapeau, et disparaît dessous. Le chapeau descend du manège et s'en va, à petits pas.
- *Pas de ralenti* : elle est déjà lente. Au lever du jour réel (heure de la tablette), la lucarne donne la lumière de l'heure.

**RÉPARER.** Il manque la tringle du haut, la croix, le contrepoids. Réserve : 1 tringle, 1 roue à cliquet, 1 poids réglable, 1 ficelle, 1 seau.
- *Solution 1* : la croix. *Solution 2* : la roue à cliquet, un cran par descente. *Solution 3* : pas de tringle : une ficelle de 2 m entre la nacelle et l'écran ; elle se tend au sommet et tire l'écran elle-même.

**SABOTER.**
1. *Enlever l'écran.* Promesse : « Elle ira plus haut. » La toile monte, soulève la tringle, la poulie, trois tuiles. Le chapeau est parti avec elle. Il prend l'air. Vraiment. Mission accomplie : le compteur affiche « chapeau promené : 1 ».
2. *Mettre une tête de plus sur le manège (un cactus).* Promesse : « Il avait froid. » Le chapeau s'y pique et ne remonte pas. La montgolfière tire. C'est le manège qui monte, avec l'oie, l'horloge et le hibou, qui s'en va à tire-d'aile.


## 9. Debout ! (chambre, mur)
**La tâche.** Réveiller l'oie. **Le geste.** Tirer le coucou (`lacher`).
**Le mot.** « Trente et un réveils n'ont pas suffi. J'ai donc ajouté un tambour. »
**La fin.** Tintamarre complet. L'oie retourne son oreiller. Puis un édredon tombe sur les réveils, et tout s'arrête. Silence. L'oie ouvre un œil. C'est ça qui la réveille : le silence. Sous l'édredon, le dernier réveil fait « dring ». Elle se rendort.
**Le mécanisme.** Rien ne se touche : les pièces s'ENTENDENT. Une *oreille* est un cornet de laiton fermé par une peau, accordé à UNE note, d'une couleur. Quand sa note arrive, la peau vibre et l'aiguille lâche ce qu'elle tenait. Les ondes se voient : des ronds d'encre de la couleur de la note. On comprend tout, son coupé.

```text
   6 |
 5,6 |       o------------------------15-----------------------o
 5,2 |     1 |                                                 |
 4,8 |   (clo|he)  2   |                6                      |
 4,4 |       |    =<|  |            U U U U U 7                |
   4 |       |         |                            8      9   |
 3,6 |       |         3      4              14           >|=
 3,2 |       |        /_|   =@===\^^^^^^^^^^^^^^^^^^^^    ::::::
 2,8 |     13|                               10
 2,4 |    ( /|)         |        o o o o o o o o
   2 |    (___)         |        _________________________
 1,6 |                  11          16
 1,2 |                (###)
 0,8 |        12                                  5   17
 0,4 |      <<|=                           [ lit de l'oie ]
   0 |
     ++----+----+----+----+----+----+----+----+----+----+----+----+
     −6   −5   −4   −3   −2   −1    0    1    2    3    4    5    6
```
`=<|` et `>|=` : les oreilles, verte et rouge ; `U` : les verres ; `o o o` : les huit réveils ; `^^^` : l'édredon plié au-dessus ; 12 : le sonomètre et son aiguille ; `<<|=` : la corne de brume.

| n° | pièce | cotes (m) | cause → effet | fiable parce que | t (s) |
|---|---|---|---|---|---|
| 1 | Coucou et cloche | −5 ; 4,8 | il sort, tape une fois → note verte, un rond vert s'élargit | A ; un seul coup : le marteau reste levé | 0 |
| 2 | Oreille verte | −3,4 ; 4,4 | elle reconnaît sa note → l'aiguille lâche le balancier | accord strict : elle est sourde aux six autres notes | 1 |
| 3 | Métronome | −2,6 ; 3,4 | *tac, tac, tac, tac* : il compte quatre battements avec une roue | un compte, pas une durée ; cliquet | 1,8 |
| 4 | Phonographe | −1,2 ; 3,2 | au quatrième, le bras se pose → une berceuse | C ; le disque tournait déjà | 5,8 |
| 5 | L'oie dort mieux | 2,8 ; 0,6 | elle ronfle en mesure : c'est l'inverse du but | mise en scène, aucun maillon n'en dépend | 10,8 |
| 6 | Les verres chantants | 0,8 ; 4,4 | chaque verre s'allume à sa note, du grave à l'aigu, l'eau y danse | chacun attend sa note, la berceuse les joue dans l'ordre (H) | 11,3 |
| 7 | La boule de sureau | 2 ; 4,6 | sur le dernier verre, elle saute de plus en plus haut, passe le bord | elle ne peut tomber que d'un côté : trois bords hauts, un bas | 14,8 |
| 8 | Escalier de clochettes | 2,2 ; 4,4 → 4,2 ; 3,8 | elle descend cinq marches, chacune plus aiguë | E ; hauteur de marche constante | 16,4 |
| 9 | Oreille rouge | 4,6 ; 3,6 | la dernière note est la sienne → la goupille des réveils saute | accord strict ; elle entend la 5e note, et elle seule | 18,4 |
| 10 | Les huit réveils | −0,4 ; 2,4 → 4 ; 2,4 | le premier sonne, sa vibration réveille le suivant… | ils se touchent ; chacun sonne tant qu'il a du ressort (12 s) | 19,2 |
| 11 | Grosse caisse | −2,4 ; 1,2 | le huitième lâche le poids → *BOUM*, une fois par seconde | I ; poids à échappement, six coups | 25,2 |
| 12 | Corne de brume | −4,4 ; 0,4 | le troisième BOUM écrase la poire → *PÔÔÔ* ; l'aiguille du sonomètre entre dans le rouge | A : poids de 8 kg sur une poire de caoutchouc | 28,2 |
| 13 | Sonomètre | −5 ; 2,4 | au rouge, l'aiguille touche la butée → elle tire la longue ficelle | B : `m.bruit` de Fracas ; il faut tout l'orchestre, sept réveils ne suffisent pas | 30,7 |
| 14 | L'édredon | 1,8 ; 3,4 → 1,8 ; 2,6 | plus de ficelle → il s'ouvre et tombe sur l'étagère | règle « étouffe-bruit » ; il fait 5,6 m pour 4,8 d'étagère (D) | 31,7 |
| 15 | La même ficelle | 0,4 ; 5,6 | elle relève le bras du phonographe, coince le tambour, bouche la corne | une ficelle, quatre nœuds : ce qui fait le silence vient d'un seul geste | 33,1 |
| 16 | Silence | 0 ; 1,6 | plus un rond, plus un son, la poussière descend | état : bruit nul pendant 3 s | 33,7 |
| 17 | Un œil | 3,6 ; 0,8 | l'oie ouvre une paupière. Regarde. Soupire. | c'est l'état « silence » qui la réveille, pas le bruit | 37,2 |

**Durée : 40 s environ, 17 maillons.**

**À regarder.**
- *Suspense* : l'aiguille du sonomètre, qui tremble au bord du rouge.
- *Fausse panne* : la berceuse. La machine est en train d'endormir tout le monde. L'oie sourit.
- *Surprise* : le silence. Couper le son d'un coup, sans écho.
- *Ralenti* (0,25) : l'édredon qui se déplie au-dessus des réveils en furie.

**L'oie.** Vedette, immobile. **La souris.** Dans la pantoufle, avec deux petits bouts de fromage dans les oreilles. À la fin, elle les mange.

**RÉPARER.** Il manque l'oreille rouge, deux réveils, un nœud de la ficelle. Réserve : 1 oreille verte, 1 oreille rouge, 1 rail, 1 cymbale, 1 poids.
- *Solution 1* : l'oreille rouge. *Solution 2* : l'oreille VERTE à sa place, et on déplace les clochettes d'une marche : la dernière note devient verte. *Solution 3* : la cymbale pour remplacer les réveils manquants : le compte de bruit y est.

**SABOTER.**
1. *Échanger les deux oreilles.* Promesse : « Elles se ressemblent. » La cloche du début réveille directement les réveils. Le sonomètre sature, l'édredon tombe en neuf secondes, le silence arrive, puis le métronome démarre, puis la berceuse. L'oie, réveillée puis rendormie, dépose une réclamation.
2. *Enlever l'édredon.* Promesse : « Il fait trop chaud. » Rien n'arrête plus rien. Le bruit monte, les verres éclatent dans l'ordre de la gamme, le papier peint se décolle. L'oie dort. Toute la rue est réveillée.

**Bravo.** « Réveillée. Humeur : à vérifier. » **Ratées.** « Elle dort. Même toi, tu commences à bâiller. »

## 10. La Marguerite (jardin, libre)
**La tâche.** Arroser une fleur. **Le geste.** Poser la brique sur le soufflet de forge (`lacher`).
**Le mot.** « Arrosage automatique. Fonctionne par beau temps venteux. Rare. »
**La fin.** Trois gouttes d'arrosoir tombent sur la marguerite. À la quatrième, il pleut. Partout. L'oie avait ouvert son parapluie depuis dix secondes.
**Le mécanisme.** Le vent ne se voit pas : on montre ce qu'il touche. Une même grande hélice souffle depuis le début ; la machine ne fait que lui OUVRIR le passage, de porte en porte.

```text
   6 |                                   8
 5,6 |                                  \nid/
 5,2 |                                            <>
 4,8 |                                             |
 4,4 |                  ---|--|---                 |
   4 |                    3|  |                    |
 3,6 |                     |4 |                    7
 3,2 | (HÉLICE)            |{}|          9         |
 2,8 |                     |  |                    |       (°)
 2,4 |                     |  |           10       o 14-----13-----
   2 |                        /  T  \             :[ar>     |
 1,6 |              2             |              :          |
 1,2 |        *  *  *  *  *       |   12        :  15       |
 0,8 |        |           |    [  |  ]  11         16       |
 0,4 |   1    |           |         \__^__/     6 \|/       |
   0 | <##]   |           |    [     ]  5                   |  (oie)
     ++----+----+----+----+----+----+----+----+----+----+----+----+
     −6   −5   −4   −3   −2   −1    0    1    2    3    4    5    6
```
1 : soufflet ; `*` : moulins de papier ; `{}` : le drap ; `/ T \` : la voile-parapluie du chariot ; `<>` : le cerf-volant ; `~` : la plume ; 11 : la balance de pharmacien ; `(°)` : l'épouvantail et ses bras ; `[ar>` : l'arrosoir ; `\|/` : la marguerite.

| n° | pièce | cotes (m) | cause → effet | fiable parce que | t (s) |
|---|---|---|---|---|---|
| 1 | La brique et le soufflet | −5,4 ; 0,4 ; 1 | la brique descend → un long souffle | I ; valve étroite : le souffle dure 4 s | 0 |
| 2 | Cinq moulins de papier | −4,4 ; 1,2 ; 1 → −2 ; 1,2 ; 1 | chacun se met à tourner, du premier au dernier | un souffle de 5 m de portée pour 2,4 m utiles ; moulins sans frottement | 1 |
| 3 | La pince à linge | −1,9 ; 4,2 | le dernier moulin enroule sa ficelle → la pince s'ouvre | démultiplié 1:10 (petit effort, longue course) ; il a 4 s pour 2 tours | 3,5 |
| 4 | Le drap tombe | −1,5 ; 3,4 | plus de pince → il glisse du fil : il CACHAIT le vent | le vent de Fracas est arrêté par les obstacles : drap là = rien, drap parti = tout (B) | 5,5 |
| 5 | Chariot à voile | −0,4 ; 0,2 ; 0,8 → 2,2 ; 0,2 ; 0,8 | le parapluie se gonfle → le chariot traverse le jardin | règle `voile` ; rails ; parapluie de 1,4 m dans un souffle de 2 | 6,9 |
| 6 | Le butoir | 2,4 ; 0,4 ; 0,8 | il le heurte → la bobine du cerf-volant est libre | I ; C | 10,1 |
| 7 | Le cerf-volant | 3 ; 2,4 ; −0,8 → 3 ; 5 ; −0,8 | il bondit à 5 m, claque, tire sur sa ficelle | trois brides : il reste face au vent ; guidé par sa ficelle, course bornée (C) | 10,5 |
| 8 | Le nid | 1 ; 5,6 | sa ficelle fait pencher le nid → une plume en glisse | nid garni d'UNE plume, retenue par rien d'autre que la pente | 13,5 |
| 9 | La plume | 1 ; 5,2 → 1 ; 1,2 | elle descend. Lentement. En se balançant. | elle tombe dans un « puits de calme », le drap tombé est loin ; vitesse de chute bornée à 0,5 m/s | 14,5 |
| 10 | Le coup de vent | 1,2 ; 2,4 | elle remonte de 20 cm. Une fois. | mise en scène : bouffée prévue, toujours la même | 23 |
| 11 | Balance de pharmacien | 0,9 ; 0,4 | la plume touche le plateau → il descend d'un cheveu | B : le plateau attendait « quelque chose », sans dire quoi : seuil de contact, pas de poids ; plateau de 1,4 m (D) | 24,5 |
| 12 | L'aiguille | 0,5 ; 0,8 | elle ne tenait qu'une goupille minuscule → un gros poids se lâche, en bas | I : la plume enlève la goupille, 10 kg font le travail | 25,7 |
| 13 | L'épouvantail tourne | 4,8 ; 2,6 | le poids tire sa jupe → il pivote, le bras vient au-dessus de la fleur | C : butée à 90° pile ; amorti | 26,5 |
| 14 | L'arrosoir | 3,4 ; 2 | en fin de course, son bec se penche | C ; 20 gouttes, G | 29 |
| 15 | Trois gouttes | 3,1 ; 1,2 | une, deux, trois | elles tombent d'un mètre sur une fleur de 0,8 (D) | 30,2 |
| 16 | Il pleut | 3,1 ; 0,8 | et alors, il pleut | règle de la maison : il pleut toujours à la quatrième goutte | 32,2 |

**Durée : 35 s environ, 16 maillons.**

**À regarder.**
- *Suspense* : la plume. Huit secondes. Après la course du chariot et le claquement du cerf-volant, tout dépend de trois grammes.
- *Fausse panne* : la plume remonte.
- *Surprise* : le drap tombe, et d'un coup tout le jardin se couche sous le vent.
- *Ralenti* (0,3) : la première goutte sur un pétale. La plume, elle, est au ralenti naturellement.

**L'oie.** Le parapluie. C'est aussi sa plume : quand le nid penche, elle se tâte l'aile. **La souris.** Accrochée à la queue du cerf-volant, ravie, ceinture au vent.

**RÉPARER.** Il manque deux moulins, la voile du chariot, le plateau. Réserve : 2 moulins, 1 chapeau de paille, 1 mouchoir, 1 entonnoir, 1 botte à ressort.
- *Solution 1* : le mouchoir en voile : plus petit, plus lent, il arrive. *Solution 2* : la botte derrière le chariot, armée par la chute du drap. *Solution 3*, pour le plateau : l'entonnoir et le chapeau dessous : la plume finit dedans, le chapeau pèse assez.

**SABOTER.**
1. *Mettre le drap à la place de la voile.* Promesse : « Plus grand, plus loin. » Le chariot part. Le chariot ne revient pas. On voit passer le mur, puis la rue, puis l'oie, qui avait son thé dessus.
2. *Tourner l'hélice vers la cabane.* Promesse : « Elle y sera à l'abri. » La cabane se gonfle, ses planches s'écartent, son toit fait cerf-volant. La marguerite n'a rien reçu. Il pleut quand même.

**Bravo.** « La fleur a reçu trois gouttes. Le reste du jardin, quarante litres. »

## 11. La Chaussette (cave, dans l'armoire)
**La tâche.** Repasser une chaussette. **Le geste.** Lâcher la bûche (`lacher`).
**Le mot.** « Douze chevaux-vapeur. Une chaussette. On ne lésine pas sur l'élégance. »
**La fin.** Elle est impeccable. Pliée. Rangée dans le tiroir *Dépareillées*, avec quarante autres. Elle a surtout rétréci : le soir même, c'est le sac de couchage de la souris.

```text
   6 |
 5,6 |                                   o---------|---------o
 5,2 |           ! ! !          o | o          9
 4,8 |         4---5----|        \|/ 8             |
 4,4 |         |        |          |
   4 |         |                   |
 3,6 | ==   ( /|        6          |
 3,2 |  1==  3 |      -(+)-     /   \
 2,8 |   [     | ]             (  o  )             10
 2,4 |   [       ]              \___/::::::13:     11
   2 |   [       ]                 7          ::<FER]
 1,6 |   [       ]                      14       12     15
 1,2 |   [       ]                            ____________/__
 0,8 |   [   2   ]                                         16
 0,4 |   [  {feu}]                                        [     ]
   0 |                                                    [  17 ]
     ++----+----+----+----+----+----+----+----+----+----+----+----+
     −6   −5   −4   −3   −2   −1    0    1    2    3    4    5    6
```
`{feu}` : foyer ; `(/)` : manomètre ; `! ! !` : les trois sifflets ; `-(+)-` : turbine ; au milieu : le grand volant, et au-dessus le régulateur à boules ; `J` : la chaussette sur son fil ; `<FER]` : le fer ; en bas à droite, le tiroir.

| n° | pièce | cotes (m) | cause → effet | fiable parce que | t (s) |
|---|---|---|---|---|---|
| 1 | La bûche | −5,6 ; 3,4 | le doigt retire la cale → elle roule dans le foyer | E ; la gueule du foyer fait 1 m | 0 |
| 2 | Le feu prend | −4,6 ; 0,9 | braises + bûche → *vrouf*, la cave devient orange | braises toujours vives ; H | 1 |
| 3 | La pression monte | −4,6 ; 3,4 | l'eau bout → l'aiguille grimpe, les rivets suent, tout vibre un peu | H : `pression` de Fracas ; l'eau est comptée (G) | 3,5 |
| 4 | La soupape | −4,2 ; 4,8 | à 8 sur 10 elle se soulève d'un coup | B : soupape à poids, elle s'ouvre en grand ou pas du tout | 11,5 |
| 5 | Les trois sifflets | −3,4 ; 5 | grave, moyen, aigu, dans l'ordre | trois longueurs de tuyau ; le jet passe, rien ne dépend d'eux | 12,1 |
| 6 | La turbine | −2,4 ; 3,4 | le jet tape les ailettes → elle siffle, elle devient floue | jet dans l'axe, joues de cuivre (E) | 13,9 |
| 7 | Le grand volant | −0,2 ; 2,6 | la turbine l'entraîne → un tour, puis deux… il est lourd, il prend son temps | démultiplié 1:8 ; une fois lancé, il ne se laisse plus distraire (inertie) | 15,4 |
| 8 | Régulateur à boules | −0,2 ; 5 | plus il tourne, plus les boules s'écartent et montent → à fond, elles poussent l'embrayage | B : c'est LA vitesse qui déclenche ; il ne peut pas partir trop tôt | 20,4 |
| 9 | La chaussette arrive | 1,4 ; 5,4 → 3 ; 4,8 | le treuil tire le fil → elle glisse, toute molle, une tache de confiture au talon | pince sur poulie ; butée au-dessus de la table | 22,4 |
| 10 | La pince s'ouvre | 3 ; 4,4 → 3 ; 1,4 | la butée l'écarte → la chaussette tombe à plat | plaque aspirante : la table est un tamis, elle la plaque ; objet rigide habillé en mou | 24,9 |
| 11 | *Pschhh* | 3 ; 2 | une bouffée de vapeur la détend | came du volant, 1er quart de tour | 25,9 |
| 12 | Le fer se pose | 2,6 ; 1,6 | la bielle s'abaisse → 30 kg de fonte, avec tendresse | came : la hauteur est imposée | 27,1 |
| 13 | Bielle et manivelle | 1,4 ; 2,2 | le volant tourne, le fer va et vient : quatre fois | mouvement entièrement imposé par le volant (C) : la pièce la plus sûre de la maison | 28,1 |
| 14 | Le compteur | 0,8 ; 1,6 | quatre tours → la came se retire, le fer se relève | un compte, pas une durée | 34,1 |
| 15 | Les volets plieurs | 4 ; 1,2 | un pan, puis l'autre → chaussette pliée en trois | deux planches à charnière, l'une après l'autre (cames) ; C | 34,9 |
| 16 | La palette | 4,4 ; 1,4 → 5 ; 0,6 | une pichenette → elle tombe dans le tiroir | D : tiroir de 1 m pour une chaussette de 0,4 | 37,1 |
| 17 | Le tiroir | 5 ; 0,2 | il se referme → *tuuut* final, la pression tombe | C ; ressort | 37,9 |

**Durée : 40 s environ, 17 maillons.**

**À regarder.**
- *Suspense* : l'aiguille du manomètre entre dans une zone que l'inventeur a coloriée en rouge, avec un petit point d'interrogation.
- *Fausse panne* : le volant fait un demi-tour, ralentit, s'arrête presque… repasse le point mort. *Tchouf.*
- *Surprise* : tout ce fracas, et le fer se pose sans un bruit.
- *Ralenti* : aucun. Un ACCÉLÉRÉ : pendant la mise en route, l'horloge de la cave prend dix minutes.

**L'oie.** Elle chauffe ses pattes contre la chaudière, l'autre chaussette sur la tête. C'était donc elle. **La souris.** Chauffeur : casquette, pelle, mais une cuillère.

**RÉPARER.** Il manque le régulateur, la bielle, un tuyau. Réserve : 1 régulateur, 1 bielle, 2 tuyaux, 1 excentrique, 1 roue à cames, 1 sablier.
- *Solution 1* : tout remettre. *Solution 2* : pas de régulateur : le sablier retient l'embrayage 5 s ; trop court, le volant cale (bon échec), il faut le régler à 8. *Solution 3* : pas de bielle : l'excentrique et un ressort de rappel. Le fer va, et le ressort le ramène.

**SABOTER.**
1. *Coller le régulateur* (réglage à « fermé »). Promesse : « Au moins, il ne bougera plus. » Le volant n'a plus de limite. Le fer fait quarante passages à la seconde. La chaussette devient une photo de chaussette. L'armoire traverse la cave en sautillant et sort par l'escalier.
2. *Boucher les sifflets avec trois bouchons.* Promesse : « Enfin du calme. » La pression cherche une sortie. Elle trouve les tuyaux de la maison. À tous les étages, chaque robinet siffle. La baignoire s'envole d'un mètre et redescend, dignement.

**Bravo.** « Une chaussette. Température de la cave : 41 degrés. »

## 12. Clair de lune (observatoire, libre)
**La tâche.** Allumer une bougie. **Le geste.** Tourner la manivelle de la coupole (`tourner`).
**Le mot.** « L'allumette est une invention brutale. Je préfère la Lune, à 384 400 km. »
**La fin.** La mèche fume, rougit, s'allume. Au même instant, le soleil se lève. Il fait grand jour. La flamme ne sert à rien. L'oie met ses lunettes noires et souffle dessus.
**La vérité.** Ce n'est pas la Lune. C'est le réverbère. L'inventeur ne l'a jamais su.
**Le mécanisme.** Un rayon doré, droit, plein de poussière. Il s'arrête sur ce qu'il touche, il se plie dans les miroirs, il brûle au bout des loupes. Chaque étape lui ouvre un mètre de plus. À la fin, on le voit en entier, d'un seul trait.

```text
   6 |
 5,6 |            |
 5,2 |   |   |::::::
 4,8 |   |   |    | :::::::::::11               9 8
 4,4 |   |   |12----------- <==:::::13::::: 10  o--(O)--.
   4 |   |   |    |                        :7:::::::::
 3,6 |   |   |    |                        (n)        :::::14
 3,2 |   |        |                         |              /C/
 2,8 |   |        |                         |               |
 2,4 |   |        |                         |       15      |
   2 |   |        |                         |               16
 1,6 |   |        2        3      *         6              (=)
 1,2 |   1       \A\ ------(|)--[-  ]------/B/
 0,8 |  (+)                     [ 4 ]                       17
 0,4 |                            5                         i
   0 |                                            (oie)
     ++----+----+----+----+----+----+----+----+----+----+----+----+
     −6   −5   −4   −3   −2   −1    0    1    2    3    4    5    6
```
`\A\`, `/B/`, `/C/` : miroirs à crans ; `(|)`, `(=)` : loupes ; 4 : le glaçon et son étoile de fer `*` ; `(n)` : le ballon noir ; `o--(O)--.` : le planétaire ; `<=====[` : le télescope ; la longue ficelle en biais : le fil de l'étoile filante ; `i` : la bougie.

| n° | pièce | cotes (m) | cause → effet | fiable parce que | t (s) |
|---|---|---|---|---|---|
| 1 | La manivelle | −5,4 ; 1 | la coupole s'ouvre d'une fente → un rayon tombe | C : la fente s'arrête pile au bon cran | 0 |
| 2 | Premier miroir | −3,6 ; 1,2 | le rayon se plie à l'horizontale, la poussière danse | lumière = droites calculées ; miroirs à crans de 45° : jamais « presque » | 2,5 |
| 3 | Première loupe | −1,7 ; 1,2 | il se resserre en un point, sur le glaçon | le point fait 0,2 m, le glaçon 0,6 | 3,5 |
| 4 | Le glaçon | −0,4 ; 0,8 | il pleure → il fond, l'étoile de fer descend avec lui | H ; règle `feu-fond` ; il BOUCHAIT le passage du rayon (B : glace là = rien) | 4,5 |
| 5 | La coupelle | −0,4 ; 0,4 | l'eau du glaçon et l'étoile y tombent → elle penche et tourne le miroir B d'un cran | A : 3 kg d'étoile suffiraient ; l'eau n'est là que pour le bruit | 10,5 |
| 6 | Deuxième miroir | 1,6 ; 1,2 | le rayon passe, tape B et file au plafond | cran à 45° (C) | 11,9 |
| 7 | Le ballon noir | 1,6 ; 3,6 | noir, donc il chauffe → il gonfle, il gonfle, *PAN* | H ; règle `feu-ballon` ; noir pour qu'on comprenne pourquoi lui | 12,7 |
| 8 | Le planétaire | 2,8 ; 4,4 | il tenait le contrepoids → les planètes se mettent en route | I ; mouvement d'horloge, deux tours et demi, comptés | 15,7 |
| 9 | L'éclipse | 2,4 ; 4,6 | une planète passe devant le rayon : tout s'éteint | mise en scène, prévue par la position de départ | 20,7 |
| 10 | La petite lune-miroir | 1,6 ; 4,4 | elle s'arrête contre sa butée, pile dans le rayon → il part à gauche | C : la butée est vissée à l'axe du rayon | 22,2 |
| 11 | Le télescope | −1 ; 4,4 | le rayon entre par le petit bout, ressort gros comme un bras | tube fixe ; pavillon d'entrée de 0,6 m (D) | 23 |
| 12 | La ficelle roussit | −4,5 ; 4,4 | fumée, un fil, deux fils → elle lâche | règle `feu-corde` ; H | 24,5 |
| 13 | L'étoile filante | −4,4 ; 5,2 → 4,4 ; 3,7 | une étoile de laiton traverse toute la pièce sur son fil, en crachant des étincelles | fil tendu, pente de 10°, deux poulies : elle ne peut pas dérailler | 27 |
| 14 | Le cache | 4,6 ; 3,4 | elle le décroche → le miroir C est découvert | A : 2 kg lancés contre un cache de 0,2 | 29,6 |
| 15 | Le grand zigzag | 3,2 ; 2,4 | la petite lune pivote d'un cran → le rayon traverse la pièce vers C, puis plonge | même butée, second cran, tiré par le fil du cache | 30,2 |
| 16 | La dernière loupe | 4,8 ; 1,8 | il se resserre sur la mèche → elle fume, rougit, prend | H ; le point couvre la mèche ; aucun vent dans la pièce | 32,7 |
| 17 | Le jour | 4,8 ; 0,6 | le soleil se lève | il se lève toujours. C'est le maillon le plus fiable du recueil | 36,2 |

**Durée : 40 s environ, 17 maillons.**

**À regarder.**
- *Suspense* : le ballon noir. Tout le monde sait. Tout le monde ferme un œil.
- *Fausse panne* : l'éclipse. Noir complet. On entend l'horlogerie. La lumière revient par l'autre bord de la planète.
- *Surprise* : l'étoile filante.
- *Ralenti* (0,2) : l'explosion du ballon, traversée par le rayon, avec ses lambeaux en ombres chinoises.
- *Le plan* : large, deux secondes et demie, le rayon entier. C'est l'image de la machine.

**L'oie.** Masque de sommeil sur les yeux ; elle le soulève à chaque lueur. **La souris.** En ombre chinoise géante sur la coupole, chaque fois qu'elle passe devant le rayon.

**RÉPARER.** Il manque le miroir B, le ballon, la dernière loupe. Réserve : 2 miroirs, 1 cuillère, 1 bocal d'eau, 1 bougie, 1 ficelle, 1 ballon rouge.
- *Solution 1* : miroir et loupe. *Solution 2* : la cuillère polie fait miroir, le bocal d'eau fait loupe : plus lents, plus beaux. *Solution 3* : pas de ballon noir : le rouge met trois fois plus de temps (8 s), ou la ficelle directement dans le rayon : elle brûle, et le contrepoids part. Piège : placer la bougie dans le premier point. Elle s'allume tout de suite. La tâche est faite. Le mot de l'inventeur se retourne : « Tricheur. »

**SABOTER.**
1. *Tourner le miroir A d'un cran.* Promesse : « Juste pour voir ce qu'il éclaire. » Il éclaire la cage d'escalier. Le rayon descend toute la maison, de miroir en miroir : la salle de bains, la casserole, la cuillère. Il finit sur la pantoufle de l'inventeur. Elle fume.
2. *Remplacer le glaçon par un bloc.* Promesse : « Il fait chaud ici. » Il fond aussi. Deux minutes. L'eau descend. On la suit, étage par étage, jusqu'à la cave, où une chaudière dit *pschhh*.

**Bravo.** « Une bougie. Distance parcourue par la lumière : 384 400 km, plus la largeur de la pièce. »

## 13. Le Coup de sonnette (toute la maison)
**La tâche.** Ouvrir la porte d'entrée. **Le geste.** Tirer la sonnette (`lacher`), pour elle : dehors, sur le paillasson, avec sa valise, la souris est trop petite.
**Le mot.** « Ne pas déranger. La maison ouvrira. »
**La fin.** Deux minutes et demie, ralentis compris. Onze pièces. La porte s'ouvre en grand. La souris entre, s'essuie les pattes, regarde les dégâts. Puis elle ressort chercher sa valise. En passant SOUS la porte.
**Le témoin.** Une BILLE ROUGE, plus grosse que les autres (0,40 m), traverse toute la maison. On ne regarde qu'elle. Quand elle attend, une autre pièce travaille pour elle. Deux fois, on la perd de vue. Une fois, on la croit perdue.
**L'oie.** Elle descend la maison en même temps, sans se presser, sa tasse à la patte. À chaque pièce elle garde quelque chose : le chapeau du grenier, une page de la bibliothèque, un peu de mousse, l'édredon, de la farine, la chaussette. En bas, elle porte toute l'histoire.

```text
  16 |
15,2 |          |_________________|_____________|
14,4 |          |2  GRENIER   5  6|  OBSERVATOIRE
13,6 |          | = ===3====      |             |
12,8 |          |           4     |  7 8    9   |
  12 ||_________|____|____________|_|___________|__|
11,2 ||CHAMBRE       |  BAIN        | BIBLIOTHÈQUE |
10,4 ||              |              |       10     |
 9,6 ||        16    |        14    |              |
 8,8 ||   17      18 |          13  |12    11      |
   8 ||___________|__|_____15_______|______________|
 7,2 ||ENTRÉE     |     CUISINE     |   SALON      |   JARDIN     |
 6,4 ||           |  19             22    23       |  27          |
 5,6 ||36  35     |           21    |              |              |
 4,8 ||1  34      |       20        |        24   25 26    28     |
   4 |37__________|_________________|__________________________29_|
 3,2 |38      CAVE                  |   CHAUDIÈRE  |
 2,4 ||                             31             |
 1,6 ||  33                         |       30     |
 0,8 ||          32                 |              |
   0 ||                             |              |
     ++----+----+----+----+----+----+----+----+----+----+----+----+
     −12  −10  −8   −6   −4   −2    0    2    4    6    8    10   12
```
La maison en coupe, une colonne = 0,4 m, une ligne = 0,8 m. Suivre les numéros : on monte par la sonnette, on descend par les pièces, on sort par le jardin, on rentre par la cave.

| n° | pièce | cotes (m) | cause → effet | fiable parce que | t (s) |
|---|---|---|---|---|---|
| 1 | La sonnette | −11,6 ; 5 | le doigt tire → la ficelle court dans les murs, *ding* à chaque étage | I ; ficelle coupée en quatre brins, un ressort par étage | 0 |
| 2 | Grenier : le nid | −7,4 ; 14 | la ficelle ouvre le bocal → la BILLE ROUGE entre en scène | F | 3 |
| 3 | Rail des combles | −7 ; 13,8 → −3,6 ; 13,4 | elle roule entre les malles, un petit train de bois la double | E ; train sur l'autre voie | 4,5 |
| 4 | La nacelle | −3,2 ; 13 | elle tombe dans le panier de la montgolfière, posée ; elle est trop lourde | D ; C | 9 |
| 5 | Le poids en moins | −2,6 ; 14,2 | un sac de sable percé se vide → la toile monte, bille à bord | A et H ; la vedette de la machine 8, dans l'autre sens | 10 |
| 6 | Le hublot | −1,2 ; 14 | en haut, le panier se penche → la bille passe dans l'observatoire | C ; tuyau de 0,7 m | 17 |
| 7 | Observatoire : la cuvette | 0,4 ; 13,2 | elle tourne en spirale dans la grande cuvette, de plus en plus vite | entonnoir de révolution : elle finit au centre, toujours | 18,5 |
| 8 | Le miroir | 1,2 ; 13 | au centre, son poids tourne un miroir → un rayon file | cran à 45° | 24,5 |
| 9 | Le glaçon et la trappe | 3 ; 12,8 | le rayon fond le glaçon qui tenait la trappe → la bille tombe d'un étage | H | 25,5 |
| 10 | Bibliothèque : la spirale | 3,4 ; 11,4 → 3,4 ; 9,2 | toboggan en colimaçon autour de l'échelle | E ; cinq tours, vitesse limite par frottement | 30,5 |
| 11 | Vingt-six livres | 4,8 ; 8,8 → 0,8 ; 8,8 | elle pousse le A → tout l'alphabet s'abat, sur trois rayons | recette des dominos ; la bille attend dans un creux (F) | 35,5 |
| 12 | Le Z | 0,4 ; 9 | le dictionnaire écrase la plaque → la grille s'ouvre, la bille repart | A | 41,5 |
| 13 | Salle de bains : la baignoire | −1,4 ; 9 | *plouf* : la baignoire est pleine, la bille est en liège verni, elle flotte | matière propre à cette bille : flotte et roule | 42,5 |
| 14 | Le bouchon | −2,6 ; 8,8 | la vague soulève le bouchon → tourbillon, elle tourne, elle tourne… | H ; bonde de 0,6 m | 44,5 |
| 15 | On la perd | −3,4 ; 8,4 | aspirée. Plus rien. Bruits de tuyau, dans le mur, à gauche | F : le tuyau est un sas, elle ressort d'une pose exacte | 50,5 |
| 16 | Chambre : le lit | −7 ; 10,2 → −9,8 ; 9,4 | elle jaillit d'une oreille de phonographe, rebondit sur l'édredon | D : lit de 3 m ; tissu, un seul rebond | 54,5 |
| 17 | Les huit réveils | −10,4 ; 9,2 | elle les pousse → tintamarre ; l'oie, au passage, prend l'édredon | A | 57,5 |
| 18 | Le vide-linge | −7,2 ; 8,6 | la vibration ouvre le clapet → elle disparaît, avec un drap | I ; F | 61 |
| 19 | Cuisine : le hamac de torchons | −6 ; 6,8 | elle atterrit en douceur dans un torchon tendu → deux louches sont tirées | D ; amorti | 63 |
| 20 | Trente biscuits | −5,6 ; 5 → −2,4 ; 5 | la file traverse la table, grimpe un escalier de tasses | pas constant ; marches de 0,1 m | 64,6 |
| 21 | Le saut de la bille | −2,2 ; 5,4 | le dernier biscuit libère la botte → elle shoote la rouge vers le salon | I ; C : 45°, trajectoire au-dessus du mur ouvert | 69,6 |
| 22 | Ralenti | −0,2 ; 6,4 | elle passe la porte, en l'air, avec six tartines | plafond de vitesse ; filet de 1,4 m derrière (D) | 70,8 |
| 23 | Salon : le grand carillon | 0,8 ; 6,6 → 4,4 ; 5,4 | elle descend trente lames de bois, et joue enfin la mélodie ENTIÈRE | marches à rebord ; toute la musique de la maison en trois notes par seconde | 72,3 |
| 24 | Presque | 3,6 ; 4,8 | le fromage de la machine 3 lui passe devant ; personne pour le prendre, il pend | la roue est vide : on comprend qui est dehors | 81,3 |
| 25 | La fenêtre | 5,6 ; 5 | elle pousse le battant et roule dehors | A ; charnière à ressort | 83,3 |
| 26 | Jardin : la brouette | 6,8 ; 4,6 | elle tombe dedans ; elle est vide ; il manque un rien pour qu'elle bascule | B : seuil à 1,2 fois la bille | 84,5 |
| 27 | Une plume | 7 ; 7 → 7 ; 5,2 | une plume descend du ciel. L'oie, là-haut, se tâte l'aile | recette de la machine 10 : contact, pas de poids | 86,5 |
| 28 | Le jardin roule | 7,6 ; 4,6 → 10,6 ; 4,2 | la brouette bascule → la bille fait le tour de l'épouvantail, qui salue | E | 92,5 |
| 29 | Le soupirail | 10,8 ; 4 | la taupinière l'avale. On la croit perdue. Noir. Cinq secondes de noir | F ; c'est ici qu'on change de monde sans se presser | 96,5 |
| 30 | Cave : la chaudière | 3,4 ; 1,6 | elle ressort dans le foyer, rougeoyante → la pression monte | la bille est ignifugée ; H | 101,5 |
| 31 | Les tuyaux de la maison | 0 ; 2,4 | la vapeur part dans tous les murs, chaque pièce siffle sa note | un accord de onze notes, montage de plans d'une demi-seconde | 108,5 |
| 32 | Le monte-charge | −5 ; 0,6 → −10,4 ; 0,6 | la vapeur pousse le piston → la bille traverse la cave à toute allure | glissière ; C | 113,5 |
| 33 | Tout le poids | −10,8 ; 2 | le monte-charge la soulève, s'arrête à un cheveu de l'entrée. Silence | B : loquet à 90 % de la pression finale | 116,5 |
| 34 | L'oie | −10,4 ; 4,4 | elle arrive en bas de l'escalier, tout habillée de la maison, et pose sa tasse sur le palier. *Clic* | I ; état : elle a parcouru son chemin ; elle est toujours à l'heure | 120,5 |
| 35 | Entrée : le godet | −10 ; 5,6 | la bille tombe dans le dernier godet gourmand → il bascule | B : seuil franc | 124,5 |
| 36 | Onze verrous | −11,4 ; 5,4 | un par pièce traversée, de haut en bas, *clac clac clac* | une seule tringle à onze ergots | 126 |
| 37 | La porte | −11,8 ; 4,6 | elle s'ouvre. Le soleil entre. La souris aussi | C | 130 |
| 38 | Sous la porte | −11,9 ; 4,1 | elle ressort chercher sa valise | c'était possible depuis le début | 133 |

**Durée : 139 s environ, 38 maillons.**

**Pourquoi elle peut marcher.** Trente-huit maillons d'affilée à 99,5 %, cela fait 83 % : pas assez. On ne la simule donc pas d'un bloc. Chaque pièce est un petit monde à part, de trois à cinq maillons, et le passage de l'un à l'autre est un SAS (hublot, trappe, tuyau, vide-linge, fenêtre, taupinière, monte-charge) : la bille entre n'importe comment, elle ressort d'une pose exacte. Une erreur ne traverse jamais un mur. Il faut éprouver chaque pièce 200 fois sur 200. Deux mondes vivants au plus, le suivant préparé pendant les tuyaux et les noirs.

**Les temps forts.**
- *Suspense* : la plume (6 s), puis le monte-charge bloqué à deux centimètres.
- *Fausses pannes* : le tourbillon qui l'avale ; la taupinière ; le monte-charge. La troisième est réparée par l'oie, et c'est la seule fois où elle fait quelque chose.
- *Surprise* : l'oie est un maillon. Depuis le début. (À la seconde vision, on la suit, elle.)
- *Ralenti* : la bille en l'air entre la cuisine et le salon (0,2). Un seul.
- *Le grand plan* : pendant l'accord des tuyaux, la maison entière en coupe, toutes les pièces allumées.

**RÉPARER.** Une pièce manque dans chacune des onze pièces de la maison, une seule réserve commune de quatorze pièces : ce qu'on dépense en haut manquera en bas. Au moins deux solutions : *économe* (poids et ficelles en haut, ressorts gardés pour la cuisine) ou *dispendieuse* (deux bottes au grenier, et le vide-linge remplacé par la gravité : trois planches).

**SABOTER.**
1. *Remplacer la bille rouge par une boule de quilles.* Promesse : « Elle est rouge aussi. » Elle ne prend pas l'escalier. Grenier, chambre, cuisine, cave : quatre trous ronds, parfaitement alignés. La maison penche. La porte s'ouvre d'elle-même. Neuf secondes : record absolu.
2. *Enlever la tasse de l'oie.* Promesse : « Elle a assez bu. » Tout marche. Tout. Jusqu'au monte-charge. L'oie arrive en bas, cherche sa tasse, remonte la chercher. On attend. La souris, dehors, s'assoit sur sa valise.

**Bravo.** « Porte ouverte. Merci de ne pas claquer. »


## 14. Le bac de l'atelier : 40 pièces
Chaque pièce dit d'un trait de craie *d'où ça part* et *où ça agit*. Un réglage visible, deux au plus. Dernière colonne : l'identifiant de P1 (`mp-pieces.js`, 2 h 42), `FC` si Fracas l'a déjà, **neuf** s'il faut l'écrire.

| pièce | d'où ça part → où ça agit | réglages | moteur |
|---|---|---|---|
| **Rouler, tomber** | | | |
| Dominos (file tracée au doigt) | un choc au début → un choc à la fin | nombre, courbe | `dominos` |
| Bille | elle roule → elle pousse | — | `bille` |
| Boule de quilles | elle roule → elle écrase | — | `boule` |
| Gouttière | haut → bas | longueur, pente | `gouttiere` |
| Zigzag | haut → bas, sans prendre d'élan | étages | `zigzag` |
| Spirale | haut → bas, sur place | tours | `spirale` |
| Entonnoir | n'importe où → un seul point | largeur | `entonnoir` |
| Trappe (et sas) | ficelle tirée → la bille repart, d'une pose exacte | — | `trappe` |
| Tapis roulant | posé → emporté | vitesse | `tapis` |
| **Peser, lever** | | | |
| Bascule | un bout descend → l'autre monte | longueur, repos | `bascule` |
| Poulie et ficelle | un bout s'éloigne → l'autre tire | mou | `ficelles` |
| Poids de fonte | il descend → il tire | 1 à 12 kg | `poids` |
| Seau | plein → il descend | seuil, course | `seau` |
| Sac de sable percé | débouché → plus tard, un contrepoids tombe | durée | `sablier` |
| Godet gourmand | n + 1 billes → il verse tout | seuil 1 à 6 | **neuf** |
| Balance sensible | un rien se pose → une goupille part | — | **neuf** (détente `touche`) |
| Ascenseur à billes | un axe tourne → les billes montent | hauteur | `ascenseur` |
| **Pousser, frapper** | | | |
| Botte à ressort | pédale → coup de pied | force | `botte` |
| Catapulte | pédale → ça vole | force, arrêt | `catapulte` |
| Marteau | effleuré → il s'abat | — | `marteau` |
| Balancier | lâché → il frappe | longueur, angle | `balancier` |
| Boîte à ressort | couvercle libéré → ça pousse vers le haut | force | `boite-ressort` |
| Tremplin | une chute → un rebond | — | `tremplin` |
| Arbalète à ventouse | ficelle tirée → elle touche de loin | force | `arbalete` |
| Chariot sur rail | cale ôtée → il bute au bout | trajet, pente | `chariot` |
| **Tourner, compter** | | | |
| Engrenages | un axe → un autre | nombre | `engrenages` |
| Roue à aubes et treuil | eau, vent → une ficelle s'enroule | — | `roue-aubes` |
| Roue qui compte | n coups → une goupille | 2 à 8 | **neuf** |
| Bielle | un axe tourne → un va-et-vient | course | **neuf** |
| **Matières** | | | |
| Robinet | manette → n litres, pas plus | dose | `robinet` |
| Cuve à siphon | pleine → vide d'un coup | seuil | `cuve-siphon` |
| Bougie | flamme → brûle une ficelle, fond la glace | — | `bougie` |
| Glaçon | chaleur → il disparaît, et ce qu'il tenait avec | taille | `FC` (`bloc-glace`) |
| Soufflet | écrasé → une bouffée | — | `soufflet` |
| Ventilateur | interrupteur → du vent, longtemps | force | `ventilateur` |
| Ballon | lâché → il monte et tire | course | `ballon` |
| Bouilloire | chauffée → elle siffle et souffle | — | `bouilloire` |
| **Agir de loin, retenir** | | | |
| Aimant au bout d'un bras | une bille d'acier passe → il la prend | longueur | annoncé (`aimant`) |
| Oreille accordée | SA note → une goupille | note parmi 7 | **neuf** |
| Miroir et loupe | un rayon → ailleurs ; un point qui brûle | cran de 15° | **neuf** |

**Les fins** (données au départ, hors compte) : cloche, ampoule, drapeau, tartine, bougie à allumer, bougie à éteindre, assiette, oie à réveiller. Une machine de l'atelier vise l'une d'elles, ou rien du tout.
**Ouverture.** Tout est libre dès le début en chantier libre. Dans la maison, réussir la machine n met sa vedette en tête du bac, avec un petit ruban.
**Ce que le bac refuse d'expliquer.** Rien n'est interdit : une pièce mal posée se pose, s'essaie, et tombe. La panne est la leçon.

## 15. Trois petites machines guidées
Sur le mur de l'atelier, plan bloqué. Chacune : une minute, un seul geste nouveau, et on finit toujours par une question ouverte.

**A. « Ding ».** *On apprend : poser, essayer, corriger.*
Sont donnés : une étagère (−3 ; 3), une bille au bord, une cloche (3 ; 1).
1. Pose une gouttière de (−2,8 ; 2,8) à (0 ; 2,2). Essaie. La bille tombe à côté. La caméra s'arrête là : « Il lui manque un mètre de route. »
2. Ajoute-en une de (0,2 ; 2) à (2,7 ; 1,5). *Ding.*
3. « Et sans la deuxième ? » (Réponse possible : cinq dominos.)

**B. « Le voisin du dessus ».** *On apprend : la ficelle, et que ça peut remonter.*
Sont donnés : la même bille, une bougie sous éteignoir levé (3 ; 0,5), un seau vide.
1. Le seau en (0 ; 3), une poulie en (0 ; 5), une autre en (3 ; 5). Tire la ficelle du seau à l'éteignoir, en passant par les deux.
2. La bille tombe dans le seau. L'éteignoir MONTE. « Raté. Mais dans le bon sens, pour une fois. »
3. Accroche la ficelle à la goupille de l'éteignoir : le seau descend, elle sort, l'éteignoir tombe. On vient d'apprendre la recette I : *ne porte pas, détache*.

**C. « Patience ».** *On apprend : le temps et le seuil.*
Sont donnés : un robinet et sa dose, un seau réglé trop bas, une botte, une tartine, l'oie.
1. Le seau sous le robinet, sa ficelle à la botte. La botte part trop tôt, toute molle : « Elle n'a pas attendu. »
2. Le seau a un réglage, « plein à ». Pousse-le de 30 à 70 %. Le seau se remplit, rien… rien… *CLAC.*
3. L'oie reçoit la tartine. « Maintenant, fais-la attendre dix secondes de plus. » (Sable, glaçon, bougie sous ficelle : tout marche.)

## 16. Ce que le moteur devra avoir en plus
**Déjà là, chez P1** (lu dans ses fichiers à 2 h 42, pas éprouvé par moi) : la goupille universelle (cliquet et détentes : touche, angle, poids, ficelle tirée, feu, temps), donc les recettes B et I ; ficelles à plusieurs renvois ; eau comptée, siphon ; réveil qui sautille ; sac de sable ; treuil ; course à butée. C'était la moitié de ma liste.

**Reste à écrire**, du plus utile au plus particulier :
1. **Godet gourmand** : verse au-dessus de n billes et demie. Machines 2, 3 (tirelire), 13.
2. **Mouvement imposé** : came, bielle, bras à trajectoire : un corps cinématique piloté par l'angle d'un axe. Machines 4, 6, 8, 11. `beurrage` en contient déjà un cas.
3. **Roue qui compte** : un cliquet qui n'avance que d'une dent par coup. La détente `tourne` de P1 fait déjà le compte des tours : il ne manque que la dent. Machines 4, 9, 11.
4. **Éteignoir** : la règle `cloche-etouffe` ne connaît que le gâteau de Fracas. Machine 2 : deuxième à construire, donc pressé.
5. **Sas entre deux mondes** : `piece[i].fin → piece[i+1].depart`, bille recalée, deux mondes vivants au plus. Machine 13.
6. **Écran bistable** devant une flamme, et la montgolfière sur ses deux fils (`airChaud` de Fracas). Machine 8.
7. **Colonne de sable** sous un objet lourd : `tas` et `repose` de Fracas, à emballer en pièce. Machine 4.
8. **Aimants** : un fort et un faible qui se volent une bille ; un aimant caché qui promène du fer sur le mur ; `attire:[ids]` pour que les cercles ne se mélangent pas ; électroaimant et son interrupteur. Machine 7.
9. **Oreille** : écoute les événements `sonne` qui portent une `note`. Machine 9 (et `sonne.note` sur cloches, verres, réveils ; `m.bruit` de Fracas pour le sonomètre).
10. **Rayon de lumière** : segments, miroirs à crans, obstacles, loupe. Le champ `soleil` de Fracas chauffe déjà ce qu'il touche, mais une ficelle n'y brûle que par `feu` : à compléter. Machine 12.
11. **Colonne de mousse** qui soulève un objet léger ; **bulle** (trajectoire guidée, rayon croissant). Machine 6.
12. **Régulateur** : une détente sur la vitesse d'un axe. À défaut, `tourne` après n tours : on dessine les boules qui s'écartent. Machine 11.
13. **Geste `tirer`** dans `depart` (sonnette, chaîne, coucou) : plus parlant que `lacher`.

### Correspondance rapide, pour qui construira
| machine | pièces de P1, dans l'ordre | ce qui manque |
|---|---|---|
| 1 | `dominos`, `bille`, `zigzag`, `bascule`, `robinet`, `seau`, `poids`, `reveil`, `catapulte`, `entonnoir`, `gouttiere`, `botte`, `chariot`, `grille-pain`, `beurrage` | rien |
| 2 | `bille`, `gouttiere`, godets, `gouttiere`, `roue-aubes`, `gouttiere`, `panier`, `chariot`, `bougie`, `cage` (pour guider l'éteignoir) | godet, éteignoir |
| 3 | `ascenseur`, `gouttiere`, `cloche` × 12, `bascule` (aiguillage), `gouttiere`, `poids` | tirelire (godet) |
| 4 | `dominos` (livres), `sablier`, `bascule` (auget), `poids`, `boule`, `chariot` | compteur, colonne de sable, main |
| 5 | `trappe`, `gouttiere` × 5, `panier` × 4, `bille` × 9, `balancier` ou `ciseaux` (hache), `poids`, `botte` (gant) | porte qui se ferme |
| 6 | `robinet`, `roue-aubes`, `cuve-siphon`, `gouttiere`, `panier`, `soufflet` | mousse, bras à anneau, bulle |
| 7 | `balancier`, `bille`, `gouttiere`, `aimant` × 2, `poids`, `cage` | aimant caché, sélectif |
| 8 | `ficelles`, `bougie` | toile, écran, croix |
| 9 | `cloche` × 6, `balancier`, `spirale` ou `gouttiere`, `reveil` × 8, `poids`, `soufflet` | oreille, compteur |
| 10 | `soufflet`, `moulinet` × 5, `ventilateur`, `voilier`, `ficelles`, `bascule`, `poids`, `robinet` (arrosoir) | plume guidée, épouvantail |
| 11 | `boule` (bûche), `bouilloire`, `roue-aubes` (turbine), `engrenages` (volant), `chariot` (fil), `boite-ressort` | bielle, régulateur |
| 12 | `trappe`, `ballon`, `engrenages`, `chariot` (étoile sur son fil), `bougie` | rayon, miroirs, loupes |

### Cotes des réparations de rechange
Pour le champ `solutions`. « À l'identique » = les cotes des tableaux. Le retournement (`ry` 180) est noté R.
| machine | solution | pose |
|---|---|---|
| 1 | 2 | planche (−1,1 ; 3,2) debout ; `dominos` n = 4 en (3,1 ; 0) R |
| 1 | 3 | ficelle seau → réveil, renvois (1 ; 5,6) (2,7 ; 5,6) |
| 2 | 2 | `gouttiere` 1,3 m, 9°, en (−2,5 ; 4,2) ; `bille` dans le troisième godet (−0,9 ; 3,8) |
| 2 | 3 | ficelle plateau → cale, renvoi (−3,6 ; 0,2) |
| 3 | 2 | `entonnoir` (−0,3 ; 4,5) |
| 3 | 3 | `gouttiere` 0,6 m R en (−0,3 ; 4,8) et la même, droite, en (−0,3 ; 4,8) |
| 4 | 2 | `roue-aubes` (−1,2 ; 3), ficelle vers la dent (0,5 ; 2,4) |
| 4 | 3 | `seau` (−1,2 ; 3,2), ficelle par (−1,2 ; 5,6) (1,2 ; 5,6) vers le plomb |
| 5 | 2 | `ciseaux` (4,4 ; 5) |
| 5 | 3 | `bougie` (4,2 ; 4,3), éteignoir relevé par la tringle |
| 6 | 2 | éponge (−1,8 ; 1,1), ficelle de 0,3 m |
| 6 | 3 | `seau` flottant (−1 ; 1,7), qui verse en (0,3 ; 0,8) |
| 7 | 2 | `aimant` longueur 2, axe (−2 ; 4,2) |
| 7 | 3 | ficelle contrepoids → boussole, renvoi (3,8 ; 5,2) |
| 8 | 2 | roue à cliquet, six dents, en (2,8 ; 0,4) |
| 8 | 3 | ficelle nacelle → écran, 2 m |
| 9 | 2 | oreille verte (4,6 ; 3,6), clochettes décalées de 0,4 m à droite |
| 9 | 3 | cymbale (3,4 ; 2,4) |
| 10 | 2 | `botte` (−1,4 ; 0 ; 0,8), pédale sous le drap (−1,5 ; 0,1) |
| 10 | 3 | `entonnoir` (0,9 ; 1), chapeau (0,9 ; 0,4) |
| 11 | 2 | `sablier` 8 s en (−0,2 ; 4,8) |
| 11 | 3 | excentrique (0,2 ; 2,6), ressort de rappel (4 ; 2) |
| 12 | 2 | cuillère (1,6 ; 1,2), bocal (4,8 ; 1,8) |
| 12 | 3 | ballon rouge (1,6 ; 3,6) |

**Budget.** 60 à 120 objets par machine, dont moins de 25 éveillés à la fois ; 80 particules vivantes au plus (Fracas s'arrête à 500) ; dominos endormis à la seconde où ils sont couchés. Les livres et les dominos tombés deviennent fixes hors champ.

**Le risque, machine par machine** (à quel point ça peut rater tel qu'écrit, avant tout essai)
| risque | machines | pourquoi |
|---|---|---|
| faible | 5, 8, 11 | billes dans des gorges, ou mouvements imposés |
| moyen | 1, 2, 3, 4, 7, 9 | un ou deux vols, des seuils à régler, une boucle qui doit durer |
| fort | 6, 10, 12, 13 | matières ou pièces que le moteur n'a pas encore |

**Ordre de construction conseillé.** 1 (en cours), 2, 5, 8, 4, 3, puis 7, 11, 9, puis 12, 10, 6, et 13 en dernier : elle est faite des morceaux des autres.

**Si une pièce coûte trop cher.** 6 : remplacer la mousse par le canard, qui pousse lui-même la balle en montant. 10 : la plume guidée sur une trajectoire écrite, mais qui touche un vrai plateau. 12 : le planétaire peut sauter (le ballon libère directement la petite lune). 13 : retirer d'abord le jardin, puis la chambre ; garder à tout prix le début, la baignoire, l'oie, la fin.

## 17. Ce qu'on lit quand ça rate
Une phrase au hasard, jamais deux fois de suite. Toujours suivie de la pièce fautive, nommée : « *La goulotte. Il lui manque un doigt.* »
- **1** : « Le pain est cru. Le beurre est vexé. » · « Presque. Le petit déjeuner devient un déjeuner. »
- **2** : « Elle brûle toujours. Elle a l'air de sourire. » · « Quatre billes, zéro obscurité. »
- **3** : « La souris réclame une pause. Et un avocat. »
- **4** : « La page résiste. C'est un roman russe. » · « Le sable a perdu le fil. »
- **5** : « Elle reste ouverte. Le courant d'air te remercie. »
- **6** : « Pas de bulle. Mais le sol n'a jamais été aussi propre. »
- **7** : « Capturés : un clou, deux clous. » · « La souris a noté ta machine. Trois sur dix. »
- **8** : « Le chapeau reste à la maison. Il fait la tête. »
- **9** : « Elle dort. Même toi, tu commences à bâiller. »
- **10** : « La fleur attend. Elle a l'habitude des ingénieurs. »
- **11** : « Froissée. La chaussette aussi. »
- **12** : « Toujours noir. Essaie de cligner des yeux. »
- **13** : « La souris a de la patience. Elle n'a pas de clé. »
- **Pichenette** : « Tu as poussé. La machine l'a senti. Elle ne dira rien. » (Le carnet marque un petit doigt à côté du temps.)

## 18. Le fil qui les relie
- **Les bougies.** La 2 en éteint une, la 12 en allume une. L'inventeur a écrit au bas des deux plans : « Voir l'autre. »
- **La chaussette.** Celle de la 11 sert de sac de couchage à la souris dans la 9, si la 11 est réussie d'abord.
- **Le tome 2** de la machine 4 traîne ensuite dans chaque pièce, toujours sous un pied de table.
- **Le globe** parti par le sabotage de la 4 se retrouve dans le jardin de la 10, avec un nid dessus.
- **Les pantoufles** de l'inventeur changent de pièce à chaque visite. Elles sont encore tièdes. Personne n'en parle.
