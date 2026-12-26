# Fracas en chapitres (26/12) — plan des 80 niveaux (fait foi : `chapitres.js`)
Ordre d'un chapitre : casse-tête, agilité, casse-tête, casse-tête, agilité, casse-tête, agilité, casse-tête, grande salle, Armageddon. (C casse-tête, A agilité, S salle, X Armageddon ; * = existant.)

| chapitre, décor | apporte | les dix niveaux |
|---|---|---|
| 1 La fête d'Anatole (fete) | boule, Soufflet, mousse ; corde, témoin | C Anniversaire* · A la rangée de flûtes (deux rangées, un tir malin) · C Un accident* · C la piñata (faire pleuvoir les bonbons sans casser le service) · A le pont de chêne (coupes à faire tomber, pieds debout) · C le chat sur le buffet (le descendre sans le brusquer) · A cache-cache (la cible derrière un pilier selon l'angle) · C le bouquet final (rallumer la mèche) · S Banquet · X La pièce montée |
| 2 La cuisine (cuisine) | eau, braise, neige, creuset ; balance, coupelle | C tartine* · A le tabouret (ôter le bloc, garder la coupe) · C aquarium* · C balance* · A le carillon (la lanterne fait le travail) · C la soupe froide (allumer sous la marmite) · A le plateau à étages (deux couches à contretemps) · C trois glaçons, un sirop · S Conserverie · X La réserve |
| 3 La salle de bains (bain) | plume, colle, retard, savon ; flottaison, toboggan | C canard surgelé* · A la cage · C Chut !* · C le grand toboggan · A la cascade (liège et acier) · C le bain aux chandelles · A le lustre (cloches entre quatre lanternes) · C la flottille · S Les docks · X La grande lessive |
| 4 La foire (foire) | rebond, grappe, verre ; trampoline, ballons | C chevalier* · A la table des fragiles · C canard et lune* · C le tir forain · A le grand mobile · C le chamboule-tout · A les butoirs · C marchand de ballons · S Cyclone · X La baraque |
| 5 La banquise (banquise) | neige, bombe ; gel, glissade | C curling* · A premier gel · C pingouin en retard · C le gué (geler l'eau) · A patinoire · C sauna du pingouin · A pont de glace · C avalanche · S Palais des glaces · X Le glacier |
| 6 Le laboratoire (labo) | foudre, aimant ; fils, électroaimant | C piano* · A pendule · C corneille* · C court-circuit · A trois boutons · C robot de ménage · A tournante aimantée · C paratonnerre · S Radio panique · X La centrale |
| 7 Le grenier (grenier) | huile, sable, poudre ; mèches | C 8 h 47* · A banquet en équilibre · C pharaon* · C la mèche lente · A les deux étages · C souris et horloge · A la poudrière (épargner) · C malle aux secrets · S Tours infernales · X Grand débarras |
| 8 Le théâtre (theatre) | tout ; rideaux, trappes | C trou du souffleur · A coussin de liège · C les cintres · C orage en coulisses · A grand dégel · C dragon en carton · A tour finale · C Elle arrive !* · S Grand inventaire · X Tout doit disparaître |

Armes d'Armageddon, dans l'ordre d'arrivée : bazooka, grenades (1) ; mitrailleuse, lance-flammes (2) ; puis une ou deux par chapitre (voir `chapitres.js`). Temps d'or, d'argent et de bronze dans chaque fichier.

**État (26/12, 19 h)** : chapitres 1 à 6 construits (modèles des 5 et 6 : `fc-objets-ch56.js`). Armageddon : trois vagues, 36 à 90 s pour un joueur simulé. Objets neufs : `fc-objets-chapitres.js`.

---

# Fracas : les 15 niveaux (dossier de conception, agent F4)

## Ce qui a changé à la construction (fait foi : `niveaux/*.js`)
Les quinze niveaux sont construits et prouvés (mesures dans `niveaux/ESSAIS.md`). Règle ajoutée : chaque maillon se passe face au joueur ; `niveau.vue` règle la caméra (plongée, léger biais) quand le canon cachait quelque chose.
- **3** : la gouttière est percée, les cartons A et B passent devant et portent l'étagère, le coffre s'ouvre sur une estrade, l'étagère remonte d'elle-même. Un gros coup de boule fait éclater l'aquarium : poisson à sec.
- **4** : au sèche-cheveux, on fond d'abord, on souffle ensuite.
- **6** : deux plateaux distincts (l'oie, les poids), deux enclumes en stock.
- **7** : plus de plume ni de seau. Trois munitions : eau, mousse, boule. L'éponge pendue boit et fait basculer la planche : le réveil glisse dans le linge. Faire tomber le balai seul réveille l'ours : il faut d'abord un matelas de mousse par terre. Mousse sur les oreilles : on peut enfin tirer fort. Au-dessus de 34 % de puissance, le canon réveille l'ours.
- **8** : une bonbonne et une jarre d'huile sur tabourets, piste creuse, vue plongeante.
- **10** : le déménageur se fait à l'enclume ; rail, matelas, cuivre en V ; 90 s à tenir.
- **9** : dans l'ordre, ventilateur, wagon, loco ; le pont-levis tient par une corde que la boule coupe. Trois voies : la vapeur, la voile, le réveil derrière le wagon.
- **10** : une fois le piano calé, l'auge se vide en six secondes : 15 s au lieu de 90.
- **11** : douze boules ramenées à onze ; une enclume fait monter de 12 cm, un réveil de 8, une boule de 5. Il faut 45 cm. L'éponge du bord a disparu.
- **13** : but à 2,74 m ; une marche devant la lampe arrête les boules qui roulent.
- **14** : la nacelle ne bascule jamais, la lune a un filet qui attrape le canard au vol.
- **15** : 90 s, quatre tirs. Un chapeau pend au coin du portrait et le fait pencher : on le décroche. Le rideau tombe devant la porte. Elle entre dès que tout est prêt.
- **12** : tromblon à droite, cage à gauche, et deux tirs seulement (tout tirer dans l'ordre suffisait à gagner).

## Le fil
Tante Odette, collectionneuse de choses fragiles, part pour la journée et te confie sa maison. Et un canon. Chaque niveau est une pièce ou un souvenir de voyage. Au dernier, elle rentre.
Trois témoins, toujours les mêmes caractères : le **canard** subit et trouve ça très bien ; le **nain** se croit responsable ; le **vautour** tient les comptes. Le portrait de tante Odette surveille quand il peut.

## Mes règles de fabrication
1. **On ne gagne jamais en visant le but.** Le tir évident rate toujours, d'une façon qui apprend quelque chose et qui fait rire. Le but s'atteint par une matière, un poids, un délai.
2. **Aucune exception.** Ce qui bloque la solution idiote est un poids, une taille, une matière : jamais une interdiction. Si un joueur trouve mieux que moi, il gagne.
3. **Ce qui a marché resservira ailleurs.** Aveugler le témoin (2) revient au 7 et au 15 ; la colle trop faible (10) revient au 15 ; percer un contrepoids (1) revient au 14.
4. Le tir reste jouable : cible d'au moins 0,6 m de large pour un tir tendu ; ouverture d'au moins 1,1 m avec un dosseret pour un tir en cloche.

**Cotes.** Mètres, table de x −6,5 à 6,5 et z −4 à 3,6, y = hauteur de la base. Dans les plans, vue de face depuis le canon ; la profondeur est écrite `z`. Un tir s'écrit `plateau / inclinaison / puissance` : valeurs calculées avec `O.pointer` et `FC.CANON` (trajectoire seule, sans obstacle), donc un point de départ à régler dans le moteur. Erreur admise à la distance de la table (±1,5°, ±3 %) : ±0,25 à 0,40 m en largeur, ±0,15 à 0,38 m en hauteur (tir tendu), ±0,5 à 0,65 m en longueur (cloche courte, puissance 0,25 à 0,33). Au-delà de 0,35 de puissance, une cloche devient imprécise (±0,8 m) : je l'évite.

**Étoiles.** Une : c'est réussi. Deuxième et troisième : écrites à chaque niveau. `SOLO` = une seule boule suffit.

| n° | niveau | but, en trois mots | boules | temps réel | fusion utile | préparer d'abord |
|---|---|---|---|---|---|---|
| 1 | Joyeux anniversaire, Anatole | éteindre sans abîmer | 3 | | | |
| 2 | Un accident | casser sans toucher | 3 | | | |
| 3 | L'aquarium de tante Odette | éteindre et découvrir | 4 | | | oui |
| 4 | Le canard surgelé | libérer sans choc | 2 | | oui | |
| 5 | La tartine | appuyer puis disparaître | 1 (sur 7) | | oui | |
| 6 | La balance ment | équilibrer | 4 | | | oui |
| 7 | Chut ! | faire taire en silence | 4 | 120 s | | oui |
| 8 | Curling de salon | pousser juste assez | 5 | | | oui |
| 9 | Le 8 h 47 | faire partir un train | 5 | | | oui |
| 10 | Le piano de Damoclès | que rien n'arrive | 6 | 60 s | oui | oui |
| 11 | La corneille et la cruche | faire monter un canard | 12 | | | oui |
| 12 | Le chevalier de mauvaise foi | frapper de dos | 5 | | oui | |
| 13 | La sieste du pharaon | descendre doucement | 6 | | oui | oui |
| 14 | Le canard et la lune | voler | 6 | | oui | oui |
| 15 | Elle arrive ! | cacher les bêtises | 9 | 60 s | oui | oui |

---

## 1. Joyeux anniversaire, Anatole
*« L'oncle Anatole a cent deux ans et plus beaucoup de souffle. Aide-le. »* Salle à manger, guirlandes.

**But** : éteindre les 12 bougies. **Épargner** : le gâteau. **Étoiles** : SOLO ; cloche intacte.
**Boules** : Boule 1, Soufflet 2.
**Matière** : vent et petite flamme ; une mèche qui fume encore se rallume à sa voisine ; sous une cloche, le feu manque d'air ; le sable coule.
```
        poulie o----------------o poulie      y 5,2
               |              __|__
               |             /     \  cloche de verre, 7 kg, Ø 2,8, base y 2,4
               |             |     |
            [ sac  ]           i i i i i      12 bougies en couronne, r 0,95
            [sable ]          (  gâteau  )    Ø 2,2, y 0,6, posé et retenu par un rebord
            [10 kg ]          [table roul.]   panneau de tôle devant, y 0,1 à 0,5
  x −3,2, y 1,5, sur tabouret  o        o     x 0, z 0,5 ; coussin d'arrêt à z −3,4
```
**Au premier regard** : on souffle dessus. Un Soufflet éteint la moitié de la couronne… et les six autres bougies rallument les premières, une à une, fwip, fwip, fwip. Le canard applaudit.
**Solutions**
- *La cloche* (élégante, SOLO) : Boule dans le sac de sable, `−16,8 / 15 / 0,55`. Il se vide ; sous 7 kg, la cloche descend toute seule, sans se presser, et coiffe le gâteau. Les flammes jaunissent, baissent, pouf.
- *Les deux joues* : Soufflet à gauche puis à droite avant que ça ne se rallume (1,5 s) : `−3 / 15,6 / 0,4` et `3 / 15,6 / 0,4`. Un seul réglage à bouger entre les deux.
- *Le gâteau fusée* (idiote) : Boule à fond dans le panneau de la table roulante, `0 / −2,5 / 0,85`. Le gâteau part en arrière à 2,5 m/s, le vent de la course souffle tout, le coussin l'arrête.

**Pourquoi ça tient** : sac 10 kg contre cloche 7 : la cloche est tenue en haut. Le sable part peu à peu, donc l'écart de poids grandit lentement : arrivée vers 1 m/s, sous le seuil du verre. Boule (29 N·s) sur 10 kg de table et gâteau : 2,5 à 2,8 m/s. **Pas de raccourci** : la Boule dans le gâteau l'écrase ; la corde coupée net lâche la cloche, qui casse (perdu si elle tombe dans le gâteau).
**Témoins** : le nain porte un chapeau pointu et retient sa respiration avec Anatole. **Échec** : « Il reste du gâteau. Sur le mur. »

## 2. Un accident
*« Ce vase est affreux. Il faut qu'il tombe. Mais il faut que ça ait l'air d'un accident. »* Salon, cheminée de marbre, et le portrait de tante Odette, dont les yeux suivent la boule.

**But** : casser le vase. **Règle du témoin** : si une boule touche le vase pendant que le portrait regarde, c'est perdu. **Étoiles** : les 4 petits verres intacts ; SOLO.
**Boules** : Boule 2, Savonnette 1.
**Matière** : carton mouillé qui s'affaisse ; ressort ; pente. Et une première idée : un témoin, ça s'aveugle.
```
  y 5                      [serre-livres](globe)==__  étagère, pente 6° vers la droite
                             x 1,4        x 1,9     ==__
  [ portrait ]                                          \    ( carafe )  y 3,4, x 5, z −2
  [ d'Odette ]             _______                       v
  x −3, y 2,4             |coucou |>  u u u u          VASE   x 4,2 (h 1,1)
  z −3,6                  |  o    |                  [carton à chapeau, h 0,3]
                       ===[ cheminée de marbre, dessus y 2,2, x 1,5 à 5,2, z −2 ]===
```
**Au premier regard** : on tire dans le vase. Musique lourde : « Tante Odette a tout vu. » Ou on tire dans le carton dessous : il fait 0,30 m de haut, la Boule 0,42. Elle touche forcément le vase.
**Solutions**
- *Midi pile* (élégante) : Boule sur le coucou, `11 / 25 / 0,6`. L'oiseau jaillit de profil, par-dessus les petits verres, et pousse le vase dans le vide. Coucou.
- *La géographie* : Boule sur le serre-livres, `6 / 32 / 0,7`. Le globe roule le long de l'étagère et tombe sur le vase.
- *L'infiltration* : Boule dans la carafe, `21 / 28,6 / 0,6`. L'eau coule sur le carton à chapeau, qui s'affaisse d'un coin. Le vase penche. Penche. Tout le monde le regarde pencher.
- *Pas vu, pas pris* (idiote, 2 tirs) : Savonnette dans les yeux du portrait, `−11,8 / 27 / 0,6`, puis Boule dans le vase. Il n'y a plus de témoin.

**Pas de raccourci** : la cheminée est fixe ; un choc derrière le vase renvoie la Boule dessus (vu !) ; un verre projeté dans le vase est permis, et coûte une étoile.
**Témoins** : le portrait a les yeux qui bougent, puis la bouche ; le canard sifflote ; le vautour note « affreux : 0 F ». **Échec** : « "Un accident", dit-elle. En te tendant le balai. »

## 3. L'aquarium de tante Odette (le niveau de la preuve)
*« Le coffre est derrière la vaisselle, la vaisselle est sous l'aquarium, l'aquarium est près du feu. Bonne chance. »* Salon-théâtre, rideaux rouges (image `ambiance-aquarium`).

**But** : éteindre le brasero ET ouvrir le coffre. **Épargner** : au moins 2 des 3 piles d'assiettes ; le poisson (perdu s'il reste 15 s au sec : une flaque lui suffit). **Étoiles** : SOLO ; les 3 piles intactes.
**Boules** : Boule 2, Ballon d'eau 1, Boule de neige 1.
**Matière** : verre fêlé qui fuit, carton mouillé, pente, eau contre feu, glace qui glisse.
```
 y 4,3      ┌──────────────┐
            │  ><((°>  eau │ aquarium 2,4 × 1,15, 45 kg, x −2, z 0,3
 y 3,3 ●====└──────────────┘=======____________________   étagère cirée longue de 7, pente 5°
       │ charnière x −4,6                 │ B │ C │     |  y 2,65, bout à x 2,5
       │ (pied de fer)                    │___│___│                 ) ) )
       │                                  │ A │ C │            (  feu  )
       │                                  │___│coffre            [brasero] x 3,9, z 0,3
 y 0 ──┴──────────────────────────────────x 1,6──────────────────x 3,5 à 4,3──
   vue de côté en x 1,6 :  A (z 0,9) et B dessus ; coffre (z −0,2) et C dessus
   A, B, C = cartons « FRAGILE », chacun une pile d'assiettes ; A et B h 1,3, C h 1,75 ; coffre h 0,85
```
Le coffre est à ressort : il s'ouvre dès qu'on l'écrase avec moins de 10 kg. Sec, il porte C et un tiers de l'étagère chargée, environ 20 kg.
**Au premier regard** : le Ballon d'eau sur le feu, puis la Boule dans les cartons. Le feu s'éteint, très bien. Mais la Boule casse la vaisselle : perdu. La force brute marche pour le feu, pas pour la vaisselle.
**Solutions**
- *La petite fuite* (élégante, SOLO) : Boule **molle** dans l'aquarium, `−11,1 / 42 / 0,3`. Il se fêle sans éclater. L'eau suit la pente de l'étagère, trempe les cartons, qui s'affaissent en berçant les assiettes. L'étagère penche, l'aquarium glisse, plonge dans le brasero : PSCHHH. Le coffre s'ouvre.
- *Arroser les cartons* (SOLO, deux étoiles faciles) : Ballon d'eau en haut des cartons, `9,5 / 20 / 0,45`. Même chaîne, sans la fuite. Celui qui gaspille le ballon sur le feu ne l'a plus.
- *Le poisson pané* (idiote) : Boule de neige sur l'aquarium, `−11,1 / 38 / 0,4`. L'eau gèle, le verre éclate, le glaçon de 45 kg (poisson compris, l'œil rond) glisse tout seul sur l'étagère cirée, tombe dans le brasero, fond, l'éteint. La flaque gagne le pied des cartons, l'étagère n'écrase plus rien. Le poisson dégèle et demande une explication.
- *Le bourrin organisé* (2 tirs) : Ballon d'eau sur le feu, `20 / 11 / 0,45` ; Boule **forte** dans l'aquarium, `−11,1 / 28 / 0,8`. Tout se vide d'un coup vers les cartons.

**Pourquoi ça tient** : aquarium sur bois ciré (frottement 0,17) : immobile à 5°, il part au-dessus de 9,7°. Une fois les cartons à plat (C écrasé à 0,45 m sur le coffre de 0,85), l'étagère repose à 1,3 m et penche de 13°. La marge est mince : c'est le premier réglage à faire. Glace (0,06) : part dès 3,4°, donc à 5°. Arrivée au bout à environ 1,3 m/s, chute de 1,9 m en 0,6 s : elle atterrit vers x 3,5 à 4,2, dans le brasero. Brasero ajouré et surélevé : une flaque ne l'éteint pas, il faut verser dessus.
**Chaîne à surveiller** : 1 fuite, 2 cartons luisants, 3 premier coin qui plie, 4 l'étagère gémit, 5 l'aquarium glisse au ralenti, 6 vapeur, 7 coffre. Environ 12 s : le poisson nage à contre-sens tout du long.
**Dans le coffre** : une boîte de nourriture pour poisson.
**Témoins** : le nain, la main tendue sous l'étagère, comme s'il pouvait la retenir ; le canard descend la flaque ; le vautour s'était mis une serviette. **Échec** : « Service de douze. Il en reste un. »

## 4. Le canard surgelé
*« Le canard a voulu essayer le congélateur. Gelé, il casse. Deux boules, zéro choc. »* Salle de bains carrelée, buée.

**But** : sortir le canard de la glace. **Épargner** : le canard (gelé, il éclate comme du verre au-delà d'un petit choc). **Étoiles** : SOLO ; le canard finit dans le bain.
**Boules** : Braise 1, Soufflet 1. C'est tout.
**Matière** : la glace glisse et fond ; l'eau de fonte éteint ; le vent attise ; gelé, donc cassant. **Le creuset est là, les deux berceaux vides brillent** : première fusion naturelle.
```
                 ┌─────┐
                 │(°> )│ bloc 0,9, 16 kg          ~ ~ vapeur ~ ~
 y 1,4   ========└─────┘=======    y 1,0  \~~~~~~~~~~~~~~/  baignoire chaude
        [ plaque de fonte 2,2 ]            \____________/   3 × 1,8
         briques  bûches+journaux          z −1,8 à 0, juste DERRIÈRE la plaque
              z 1,2 (éteints)              (dessinée ici à côté pour la lisibilité)
```
**Au premier regard** : la Braise sur la glace. Elle fait un joli trou… et l'eau de fonte l'éteint. « La braise a eu froid. »
**Solutions**
- *Le bain* (élégante, SOLO) : Soufflet dans le bloc, `0 / 14,6 / 0,5`. La glace glisse, quitte la plaque, plouf dans le bain chaud. Elle fond en 8 s, le canard remonte, la serviette sur la tête.
- *Le barbecue* : Braise dans les journaux, `0 / 2,8 / 0,4` ; la plaque chauffe, la glace fond par-dessous, mais l'eau goutte sur le feu, qui baisse. Soufflet dans les braises : il repart, et finit le travail.
- *Le sèche-cheveux* (fusion) : Braise + Soufflet = **Le Sirocco**, `0 / 17,6 / 0,4`. Un grand vent chaud : la moitié fond, le reste part au bain, le canard est coiffé.

**Pourquoi ça tient** : Soufflet 35 N·s sur 16 kg : 2,2 m/s, l'écart de 0,4 m est franchi en 0,18 s, le bloc baisse de 0,16 m et passe 0,24 m au-dessus du bord. La Braise lancée sur le bloc donne moins de 1 m/s de secousse : sous le seuil du canard.
**Témoins** : le nain, en peignoir, tient un thermomètre ; le vautour a sorti une fourchette, la range à regret. **Échec** : « Canard en 212 pièces. À partir de 3 ans. »

## 5. La tartine
*« Un seul tir. Sept candidates. Le petit déjeuner est à ce prix. »* Cuisine, matin, le grille-pain géant de l'oncle Anatole.

**But** : une tartine dorée (levier baissé entre 3 et 10 s, puis relâché). **Étoiles** : la tartine dans l'assiette ; trouvée sans annuler.
**Boules** : au choix parmi Boule, Plume, Ressort, Boule de neige, Ballon d'eau, Dormeuse, Réveil. **Un seul tir** (`tirs:1`) ; une fusion compte pour un tir.
**Matière** : il faut une boule qui appuie, **puis qui s'en aille toute seule**.
```
          [farine] y 4, x 1,9, z −0,3, sur une console, sac de 12 kg
             ·
             ·          _|  dosseret
   ______________      \_:_/  coupelle percée (passoire), Ø 1,1, y 1,4, x 1,9
  |  grille-pain  |======╝    baisse de 0,5 m dès 1,4 kg, remonte par ressort
  |  2,2 × 1,6    |  \
  |_______________|   toboggan → sous le beurrier → assiette x −4,2 → sonnette
     x −0,3
```
**Au premier regard** : la Boule sur le levier. Ça grille. Ça grille encore. La Boule reste. **Charbon.** Le Ressort ne reste pas assez, la Plume ne pèse rien, le Ballon d'eau file par la passoire en deux secondes : pain tiède.
**Solutions**
- *La Dormeuse* : `9,8 / 62 / 0,25`. Elle s'écroule en sable, qui coule par les trous. Sept secondes, le levier remonte. Un sablier, en somme.
- *Le Gros Glaçon* (fusion Neige + Eau, élégante) : lourd, posé contre la résistance, il fond. Pile le temps d'une tartine.
- *Le sac de farine* : Boule dans le sac au-dessus, `9,5 / 33 / 0,6`. Il tombe dans la coupelle, déchiré, et se vide.
- *Le Réveil* (idiote) : il appuie trois secondes tout juste, puis explose. Tartine blonde, collée au plafond, qui se décolle à la fin du générique. C'est cuit, donc c'est gagné. Une étoile.

**Chaîne préparée** : la tartine saute, glisse, passe sous le beurrier, arrive dans l'assiette, la sonnette tinte, la cafetière verse à côté de la tasse. **Pas de raccourci** : le levier n'a pas d'autre prise ; le grille-pain pèse 60 kg.
**Témoins** : le canard, bavoir noué ; le nain, un œil sur sa montre. **Échec** : « Charbon de bois, confiture d'abricot. »

## 6. La balance ment
*« Le marchand dit que l'oie d'or pèse exactement le reste. Prouve qu'il a raison, quitte à tricher. »* Bazar, tapis, lampes.

**But** : le fléau à l'horizontale, 2 s, l'oie toujours dans son plateau. **Étoiles** : 2 tirs ; le glaçon n'a touché personne.
**Boules** : Enclume 1, Ballon d'eau 1, Braise 1, Ressort 1.
**Matière** : peser. Une éponge pèse son eau ; la glace fondue ne pèse plus, **parce que les plateaux sont des passoires**.
```
              ======================●======================  fléau 4,8, pivot y 3,8
              |                     |                    |
              |                  aiguille                |
          \  oie  [glace] /         |           \ [poids 12][éponge] /
           \_20 kg__16 kg/        socle          \______0,5 kg______/   Ø 1,6, bord 0,1
             x −2,4, y 1,2                          x 2,4, y 1,5
```
Les poids sont peints sur les objets et sur les boules. Gauche 36, droite 12,5. Tolérance : 3 kg.
**Au premier regard** : il manque du poids à droite, donc l'Enclume (7,5) : 20 contre 36. L'aiguille ricane. Le Ballon d'eau dans le plateau : tout passe à travers.
**Solutions** (toutes en 2 tirs, aucune boule seule ne suffit)
- *Alléger* (élégante) : Braise près du glaçon, `−12,3 / 64 / 0,28` : 16 kg s'en vont par les trous. Puis Enclume à droite, `12,3 / 64,5 / 0,28` : 20 contre 20.
- *L'éponge menteuse* : Ballon d'eau **sur l'éponge** : 16 kg bus. Puis Enclume : 36 contre 36.
- *Le croche-pied* (idiote) : Ressort dans le glaçon, `−12,6 / 16 / 0,6` : il passe par-dessus le bord et finit dans les bras du nain. Puis Enclume.

**Pourquoi ça tient** : le centre de gravité du fléau est sous le pivot, l'écart d'angle suit l'écart de poids (environ 1,3° par kg), butées à 14°. L'Enclume atterrit sur l'éponge, qui amortit. **Pas de raccourci** : faire tomber l'oie fait perdre ; coincer le fléau contre une butée donne 14°, pas 0.
**Témoins** : le vautour est le marchand, avec un fez ; à l'équilibre il recompte, vexé. Le nain, congelé jusqu'à la barbe dans la troisième solution. **Échec** : « L'oie d'or est tombée. C'était du chocolat. »

## 7. Chut !
*« L'ours dort. Le réveil sonne à midi. Il est midi moins deux. »* Chambre, nuit bleue, veilleuse. **Temps réel : 120 s.**

**But** : faire taire le réveil avant midi, sans réveiller l'ours. **Étoiles** : bruit total sous la moitié ; rien de cassé. On peut le gagner sans rien casser du tout.
**Boules** : Ballon d'eau 1, Plume 1, Savonnette 1, Boule 1.
**Matière** : le bruit se propage, la mousse et le tissu l'étouffent. **Le canon fait du bruit aussi** : au-delà de 0,35 de puissance, BIM réveille l'ours. En dessous, il fait *bim*.
```
                     réveil                               y 5,0
                    _[o]___________________________       planche cirée 4 m, en équilibre
                   │         ▲ armoire            :
     Z z z         │ balai   │ h 4,6              : corde
   (  ours  )      │ béquille│                   {éponge sèche, y 2,9}
  [   lit    ]     │ x 1,4   │ x 2,6                x 4,6, z −0,6
   x −3,6       (seau d'eau) │              [panier de linge] x 5,2
```
Le réveil (3 kg) pèse plus que l'éponge sèche (0,5) : la planche s'appuie sur le balai.
**Au premier regard** : tirer sur le réveil. Il est à 5 m : hors de portée sous 0,37 de puissance. Trop fort, l'ours ouvre un œil, puis les deux. Seule la Plume y arrive en silence : elle le chatouille (0,16 kg contre 3).
**Solutions**
- *L'éponge* (élégante, SOLO) : Ballon d'eau tout doux sur l'éponge, `21,6 / 60,7 / 0,33`. Elle boit, descend, la planche bascule, le réveil glisse sur la cire et tombe dans le linge. *mmmf mmmf.*
- *Le balai* (SOLO) : Plume dans le balai, `6,9 / 25,6 / 0,30`. Il tombe sans bruit, la planche penche de l'autre côté, le réveil plonge dans le seau : *glouglou-dring-glou*.
- *Les boules Quies* (idiote) : Savonnette sur la tête de l'ours, `−18,4 / 64 / 0,28` ; il n'entend plus rien. Boule à fond dans le réveil, `12,4 / 37 / 0,65`. Vacarme total. L'ours sourit.

**Pas de raccourci** : la Boule qui retombe sur la table fait plus de bruit que le canon ; jeter l'éponge à terre laisse la planche sur son balai.
**Témoins** : tous sur la pointe des pieds ; le nain met un doigt sur la bouche à chaque tir ; un « Z » se fendille quand le bruit monte : c'est la jauge. **Échec** : l'ours, assis, en bonnet : « Il est midi MOINS UNE. »

## 8. Curling de salon
*« Le nain a posé sa pierre au milieu. Il en est insupportable. »* Buanderie, carrelage, lumière froide.

**But** : ta pierre arrêtée dans la maison (r 1), plus près du centre que celle du nain. **Étoiles** : 3 tirs ; la pierre du nain dehors.
**Boules** : Boule 1, Boule de neige 1, Enclume 1, Bidon 1, Bombe 1.
**Matière** : eau, gel, frottement. Ce qui trempe dans l'eau qui gèle y reste pris.
```
 vue de dessus        fond
        z −3,2  ┌───────────┐
                │  ( (●) )  │  maison r 1, centre z −2,2 ; pierre du nain à 0,25 du centre
                │           │
     bonbonne   │  piste    │  creuse de 3 cm, large de 2,4
     20 L  (O)  │  sèche    │
     x −2,1     │           │
     z 1  y 0,8 └───────────┘  z 2,6
                  [ (P) ]      ta pierre, 30 kg, sur un paillasson de même hauteur, z 3
                    canon
```
**Au premier regard** : l'Enclume dans la pierre. À fond, sur le sec : 1,9 m, et il en faut 5,2.
**Solutions**
- *Dans les règles* (élégante) : Boule dans la bonbonne, `−11,9 / 13,5 / 0,5` : la piste se remplit. Boule de neige au milieu, `0 / 70 / 0,3` : le gel court sur toute l'eau. Enclume **douce**, `0 / −1 / 0,22` : la pierre glisse, tape celle du nain, prend sa place.
- *Le salon de coiffure* : Bidon sur la piste, `0 / 2,6 / 0,35`, puis Enclume à mi-puissance : l'huile ne couvre que la moitié, il faut donner plus et viser juste.
- *Le quatrième but* (idiote) : piste gelée ou huilée, Bombe derrière la pierre. L'huile prend feu : curling flambé. Le nain pousse un cri.

**Pourquoi ça tient** : sur la glace, 5,2 m demandent 1,9 m/s, soit une Enclume à 8,3 m/s (0,22). Le fond de la piste est sec après la maison : trop fort, elle sort. La fourchette est d'environ ±12 % de puissance. **Le bon ordre compte** : neige sur piste sèche, rien ; pierre poussée dans l'eau avant le gel, elle y reste prise. **Pas de raccourci** : chasser la pierre du nain ne suffit pas, la tienne doit être dans la maison.
**Témoins** : le nain balaie devant sa pierre, frénétique ; le canard, en juge, lève un carton de 0 à 10. **Échec** : « Le nain fait un tour d'honneur. Il est long, il a de petites jambes. »

## 9. Le 8 h 47
*« Il a trois ans de retard. Il ne manque qu'un feu, de l'eau et un pont. »* Grenier, circuit de train de l'oncle Anatole.

**But** : le canard-voyageur arrive en gare. **Épargner** : le voyageur. **Étoiles** : par la vapeur ; pont baissé avant le départ.
**Boules** : Braise 1, Ballon d'eau 1, Boule 1, Décoiffée 1, Réveil 1.
**Matière** : eau + feu = vapeur = mouvement. Courant dans un moteur. Souffle d'une explosion.
```
                                     | pont-levis levé (corde, taquet de bois x 0,6 y 2,6)
      _\ /_ entonnoir y 2,4          |
  ventil. ┌──┴──┐__(°>_              |              vache            GARE
  [ @ ]   │loco  ││wagon│ parapluie  |              de bois           [⌂] cloche
  =======╧o═══o╧═o══o╧═══════════════┘      ════════════════════════════════
  x −5,6    x −4,3   x −2,9         x 0  trou 1,6 x 1,6       x 3     x 5,4
                      voie sur viaduc y 0,5, z −0,6
```
La porte du foyer s'ouvre vers nous (0,9 × 0,7, y 0,9).
**Au premier regard** : pousser le train à coups de Boule. Il est sur des rails de profil : les coups viennent de face et le font tousser. Et le pont est levé.
**Solutions**
- *Les règles de l'art* (élégante, 3 tirs) : Boule sur le taquet, `3 / 23,6 / 0,5` : le pont tombe. Ballon d'eau dans l'entonnoir, `−20,3 / 63,5 / 0,33`. Braise dans le foyer, `−18,4 / 10,8 / 0,5`. Tchou. La vache est poussée jusqu'en gare, elle n'avait pas de billet.
- *La voile* : pont baissé, Décoiffée sur le ventilateur, `−27 / 15 / 0,5` : il souffle dans le parapluie du wagon. 6 s de courant, il faut avoir tout préparé.
- *Le train fusée* (idiote) : pont baissé, Réveil entre le butoir et la loco, `−26 / 12 / 0,45`. Trois ans de retard rattrapés en deux secondes. Le voyageur arrive avant le train.

**Pas de raccourci** : partir pont levé, c'est plouf (bassine sous le trou, le canard est vexé mais sec). L'eau dans le foyer éteint au lieu d'emplir. Braise et eau dans n'importe quel ordre : la vapeur vient quand les deux y sont.
**Témoins** : le nain, chef de gare, consulte sa montre, siffle, court ; le vautour lit le journal de l'époque. **Échec** : « Suite à un incident voyageur, le voyageur est dans l'eau. »

## 10. Le piano de Damoclès
*« L'aimant tient le piano. La flaque tient le courant. La flaque fuit. »* Laboratoire la nuit (image `ambiance-electrique`). **Temps réel : 60 s.**

**But** : quand la flaque est à sec, 9 coupes sur 10 debout et le piano entier. **Étoiles** : 10 coupes ; SOLO. Tu ne dois rien casser : tu dois empêcher.
**Boules** : Enclume 1, Gluante 1, Aimant 1, Savonnette 2, Boule de neige 1.
**Matière** : l'eau et le métal conduisent, la glace non ; la mousse amortit ; la colle tient 300 N, le piano en pèse 334.
```
                                              ║ grue
   (bobine)                            [ électroaimant ]  y 4,7
     |||                               [  piano 34 kg  ]  y 3,4, x 2,6, z −0,2
     |||
     |||   câble    auge en V   câble          Y
    =====·········\  ~~~~~~  /········         Y Y        10 coupes, 4 étages,
    x −4,5         \__o o___/                 Y Y Y       sommet y 2,3
                    x −1,8, z 0,6            Y Y Y Y
              contacts écartés de 0,45 ; trou de fuite entre les deux
```
**Au premier regard** : geler la flaque pour qu'elle ne fuie plus. La glace ne conduit pas : clac. Silence. Ploing. Perdu, et on a appris.
**Solutions**
- *Le fusible de fonte* (élégante, SOLO) : Enclume dans l'auge, `−9,8 / 6,3 / 0,4`. Elle roule au creux, touche les deux contacts, **et bouche le trou**. L'eau peut bien partir, le courant passe.
- *La Fusionnelle* (fusion Gluante + Aimant) à la jointure, `13 / 36 / 0,6`. La Gluante seule tient six secondes, s'étire, s'excuse, lâche. Avec les 60 N de l'Aimant : 360 contre 334.
- *Le grand bain* (idiote, 3 tirs) : deux Savonnettes, ou leur fusion, sur la pyramide, `13,5 / 24 / 0,4`. Mais la mousse retombe en 40 s et la flaque en dure 60 : il faut couper le courant **exprès**, d'une Boule de neige dans l'auge. Le piège du début devient l'interrupteur. Le piano descend dans la mousse comme dans un lit et joue un accord majeur.

**Pas de raccourci** : ne rien faire perd à coup sûr ; pousser les coupes les casse ; la Boule de métal posée sur les coupes aussi.
**Témoins** : le canard en lunettes de soudeur ; le nain tend un parapluie au-dessus des coupes ; le vautour est assis au piano. **Échec** : « Do. Ré. Mi. Fa. Sol. Au sol, surtout. »

## 11. La corneille et la cruche
*« Le canard est au fond du tube. Il ne sait pas grimper, mais il sait flotter. »* Cabinet de curiosités. Douze boules, aucune inutile, ou presque.

**But** : le canard sort par le bec, en haut, et glisse dans sa bassine. **Épargner** : le tube (musée). **Étoiles** : 2 tirs ; canard sec derrière les oreilles (sans geyser).
**Boules** : Enclume 3, Boule 4, Réveil 2, Dormeuse 1, Savonnette 1, Braise 1.
**Matière** : une chose plongée fait monter l'eau ; deux tubes reliés ont le même niveau ; la vapeur pousse.
```
 tonneau de pluie                \            /
 (OOO)bonde y 3,6                 \ entonnoir/  Ø 2, bord y 3,2      bec y 2,3
 x −4,6  \__ gouttière             \        /                       |  \__ toboggan
            \___ tournée           |  ~~~~  |   Ø 0,7         Ø 0,55|(°>|    \__
         x −3,4  de travers,       |        |   x −1,2         x 0,6|~~~|       \~~~/
                 verse sur le nain |        |                       |   |    bassine x 3
                                   |________|_______________________|___|
                                    réchaud éteint, y 0 à 0,5        niveau de départ 1,75
```
**Au premier regard** : casser le tube. Perdu. Ou tirer droit sur le canard : il est derrière 5 cm de verre.
**Solutions**
- *La corneille* : tout jeter dans l'entonnoir, `−6,2 / 30 / 0,4`. Il faut gagner 0,55 m. Une Enclume donne 10,5 cm ; une Boule flotte à moitié : 3,7 cm ; un Réveil coule : 7 cm (et sa mèche, mouillée, boude). Six à huit tirs, et le canard s'élève à chaque *plouc*, digne.
- *La pluie* (élégante, 2 tirs) : un coup dans le bout de la gouttière, `−14,7 / 24,6 / 0,4`, qui pivote vers l'entonnoir ; Boule dans la bonde du tonneau, `−21,6 / 28 / 0,6`. Dans l'autre ordre, le nain prend une douche.
- *La cafetière* (idiote) : Savonnette dans l'entonnoir pour le boucher, puis Braise dans le réchaud, `−6,8 / 3,5 / 0,45`. La vapeur n'a qu'une sortie : le tube de droite. Geyser. Canard. Plafond. Bassine.

**Pourquoi ça tient** : sections 0,385 + 0,24 = 0,62 m² ; 0,55 m demandent 0,34 m³ ; la réserve en donne 0,44 : on peut rater deux fois. Empilées, elles occupent 1,8 m du tube de gauche, qui en offre 2,3. **Mauvaise idée exprès** : une éponge traîne au bord de l'entonnoir ; un tir trop large la fait tomber dedans, elle boit, le canard redescend.
**Témoins** : le vautour récite la fable de travers ; le nain a un ciré. **Échec** : « Le tube avait trois cents ans. Avait. »

## 12. Le chevalier de mauvaise foi
*« Il ne se bat que de face. Et derrière un bouclier. »* Cour de château, brouillard.

**But** : lui faire perdre son bouclier (tombé ou en morceaux). **Étoiles** : SOLO ; la cage intacte. Derrière le bouclier : une petite cage, et la princesse. C'est le canard.
**Boules** : Boule 1, Braise 1, Enclume 1, Ressort 1, Boule de neige 1.
**Matière** : retour à l'envoyeur ; le rebond ; gelé, donc cassant ; la poudre du canon d'en face.
```
 vue de côté (z)
                       _
          bouclier    (_) chevalier h 2, 120 kg                     mur du fond
 canon →    ▌ 1,8×1,8 /|\      tromblon du nain                     z −3,9, h 4
            ▌         / \        \\__/  pavillon Ø 1,5, ouvert à 35° vers nous
         z 0,5       z 0         /__\   z −2,7, chargé de poudre, sans boulet
```
**Au premier regard** : l'Enclume dans le bouclier. GONG. Il ne bouge pas d'un pouce : pousser dessus le serre contre son bras. C'est **par derrière** qu'il lâche.
**Solutions**
- *Retour à l'envoyeur* (élégante, SOLO, fusion Boule + Braise) : par-dessus le casque, dans le pavillon du tromblon, `0 / 55,6 / 0,3`. La boule rougie allume la poudre, le tromblon la recrache dans le dos du chevalier. Sans fusion : la Boule d'abord, la Braise ensuite, 2 tirs.
- *Le Kangourou* (SOLO, fusion Enclume + Ressort) : au ras du casque, `0 / 21,5 / 0,6`, contre le mur du fond, et retour dans le dos à 1,3 m de haut.
- *Le grand froid* (2 tirs) : Boule de neige sur le bouclier, `0 / 13,8 / 0,5`, puis Enclume : il tombe en mille morceaux d'acier.
- *Le tromblon à vide* (idiote) : la Braise seule dans le pavillon. Coup de poudre à blanc : le nain est soufflé, percute le chevalier, tous deux s'excusent.

**Pourquoi ça tient** : la première cloche passe à 4,3 m au-dessus du casque et arrive à −58° dans un pavillon incliné de 35° : presque en face. Le Kangourou passe à 2,6 m (casque à 2, boule de 0,28), touche le mur à 2,4 m, revient entre 1 et 1,35 m selon le rebond. **Pas de raccourci** : chevalier et bouclier sont dans l'axe du canon, aucun angle ne contourne ; la hanse lâche à 18 N·s vers l'avant, jamais vers l'arrière.
**Témoins** : le nain, en face, a un tricorne et se bouche les oreilles ; le canard, voile sur la tête, bâille. **Échec** : « Il réclame une revanche. De face. »

## 13. La sieste du pharaon
*« Il dort sur son sable depuis quatre mille ans. Descends-le. Sans le réveiller, donc à plat. »* Tombeau, or et torches. Vraie technique : les Égyptiens auraient descendu de lourdes pierres en vidant le sable dessous.

**But** : le sarcophage descendu de 3,3 m à moins de 2,5 m, intact, penché de moins de 15° à tout moment. **Étoiles** : SOLO ; les 4 vases canopes intacts.
**Boules** : Gluante 2, Réveil 2, Ballon d'eau 1, Braise 1.
**Matière** : le sable sec coule, mouillé il tient ; la cire fond ; collante + mèche.
```
              [====== sarcophage 2,4 × 1, 60 kg ======]   y 3,3
         |:::::::::::::::::::::::::::::::::::::::::::::|
         |::::::::::::: sable sec :::::::::::::::::::::|  caisse 3,2 × 2, fond à y 1,4
         |:::(o):::::::::::::::::::::::::::::::(o):::::|  bondes vissées, y 1,7, x −1 et 1
         |:::::::::::\                   /:::::::::::::|
      v  |____________\____[ cire ]_____/______________|  v     bouchon jaune qui sue
      v   pied           ( lampe éteinte )          pied  v     x 0, y 0 à 0,8, z 0,8
```
**Au premier regard** : ouvrir une bonde. Le sable part d'un seul côté, le pharaon penche, glisse, et sort de son lit. Perdu.
**Solutions**
- *La veilleuse* (élégante, SOLO) : Braise dans la lampe sous la caisse, `0 / 1,7 / 0,6`. Le bouchon de cire fond, le sable descend par le milieu, le pharaon aussi, comme dans un ascenseur.
- *Les deux Pots-de-colle* (fusion Gluante + Réveil, deux fois) : une sur chaque bonde, `±5,8 / 15,3 / 0,5`. Six secondes d'écart, c'est 5 à 8° de penché : ça passe, puis ça se redresse. Enchaînées en moins de trois secondes, la première fait sauter la seconde.
- *Le bricolage* (idiote, 3 tirs) : une Pot-de-colle à gauche ; ça penche ; Ballon d'eau sur le sable de gauche : mouillé, il tient, tout s'arrête ; puis l'autre bonde. Il arrive de biais, mais il arrive. Il ronfle.

**Pourquoi ça tient** : 1,9 m de sable, vidé en 30 s ; il en reste les talus (33°), d'où le but à 2,5 m et pas plus bas. **Pas de raccourci** : un Réveil seul roule au pied de la caisse, à 1,7 m des bondes, trop loin pour elles, et souffle les vases ; les bondes ne cèdent qu'à une explosion collée ; faire éclater la caisse couche le sarcophage.
**Témoins** : la momie en bonnet de nuit ouvre un œil à chaque degré ; le nain évente avec une palme ; le canard est peint de profil sur le mur, et c'est bien lui. **Échec** : « Quatre mille ans de sommeil. Il est de mauvais poil. »

## 14. Le canard et la lune
*« Il veut y aller. On ne discute pas avec un canard. »* Petit théâtre de carton, nuit étoilée au bout de ficelles.

**But** : le canard sur la lune, 2 s. **Épargner** : le ballon (papier). **Étoiles** : 3 tirs ; alunissage doux.
**Boules** : Braise 1, Bidon 1, Panique 1, Soufflet 2, Boule 1.
**Matière** : l'air chaud monte ; plus de feu porte plus ; le vent pousse le léger ; un contrepoids se vide.
```
        o~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~o poulie
        |                              |
      ( lune )  y 4,6, x 1,1, z −2   [sac] contrepoids, y 1,7, x 4,4, z −0,6
       \__ filet

           /‾‾‾‾\
          ( ballon ) Ø 2,4, papier, dégonflé à demi
           \    /
       [lest]\(°>/[lest]     nacelle x 0,8, z 0,6 ; brûleur y 1,5, Ø 1
             [__]            lests 4 kg à x 0,1 et 1,5
              ¦ amarre : chaînette de 4,8 m
```
Poids : nacelle, canard et toile 4,7 ; deux lests : 12,7 kg. L'air chaud d'une Braise porte 10,2 kg.
**Au premier regard** : la Braise dans le brûleur. Le ballon se gonfle, se dresse, magnifique… et reste là. Trop lourd.
**Solutions**
- *L'aéronaute* (élégante, 3 tirs) : Braise dans le brûleur, `4,5 / 17,4 / 0,35` ; Boule dans un lest, `0,6 / 6,4 / 0,45`, ou Panique, dont les éclats coupent sa corde (trop haut, ils crèvent le ballon) : il monte doucement jusqu'au bout de l'amarre, à 4,5 m ; Soufflet, `4,4 / 33 / 0,6` : la lune est juste derrière, dans le même axe.
- *Pleins gaz* (fusion Braise + Bidon) : le Flambé porte 14 kg : on décolle avec les lests, le canard et l'orgueil. Puis Soufflet. 2 tirs, sourcils en moins.
- *La lune descend* (idiote) : Boule dans le contrepoids, `20,8 / 17,7 / 0,55`. Le sac se vide et c'est la **lune** qui vient. Soufflet dans la nacelle : le canard culbute dedans. « Un petit pas pour lui. »

**Pas de raccourci** : souffler le ballon au sol le couche sur le brûleur, le papier brûle ; un Soufflet sur un canard posé le pousse sous une lune haute de 4,6 m.
**Témoins** : le nain actionne la machine à étoiles ; le vautour, cosmonaute, espérait y aller. **Échec** : « Le ballon est monté. Le canard regarde. »

## 15. Elle arrive !
*« La clé est dans la serrure. Il y a trois bêtises dans ce salon. Il faut qu'elle n'en voie AUCUNE. »* Le salon du niveau 2, en pire. **Temps réel : 60 s**, la clé tourne trois fois.

**But** : quand la porte s'ouvre, tante Odette ne voit aucune des trois bêtises (réparée, cachée ou dans le noir), ou la porte ne s'ouvre pas. **Étoiles** : tout est vraiment rangé ; 10 s d'avance.
**Bêtises** : un feu dans la corbeille, le portrait de travers, les éclats du vase sur le parquet.
**Boules** : Boule 2, Ballon d'eau 1, Boule de neige 1, Soufflet 1, Plume 1, Savonnette 1, Gluante 1, Aimant 1.
**Matière** : tout ce qu'on a appris. Et le feu brille dans le noir.
```
  taquet     tringle du grand rideau, d'un mur à l'autre (relevé), z 1,5
   [=]~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
  x −5,7           / portrait /        lustre           ┌───────┐
  y 2              x −1,6, y 2,6        \|/             │ porte │  ombre d'Odette
                   z −3,6                               │ vitrée│  derrière le verre
        ) )                                             │   o   │
      [corbeille]    canapé       . ' éclats ' .   (multiprise) x 1,9
       x −3,2, z 0,3  x −0,6       x 0,3, z 1,2          x 4,4, z −3,9
```
**Au premier regard** : tout réparer, une chose après l'autre, dans la panique. C'est possible. Il y a plus malin.
**Solutions**
- *Le rangement* (la vertueuse, 3 tirs, toutes les étoiles) : Ballon d'eau dans la corbeille, `−16,6 / 13,5 / 0,35` ; Plume au coin du portrait, `−6,2 / 17 / 0,6` : il se remet droit ; Soufflet rasant, `1,8 / −0,8 / 0,5` : les éclats filent sous le canapé.
- *Rideau !* (élégante) : le feu d'abord (sinon le rideau y passe), puis Boule sur le taquet, `−25 / 18 / 0,6`. Le grand rideau tombe entre elle et nous. On entend : « Tiens. »
- *Le noir* : Boule de neige sur la corbeille (`−16,6 / 11,5 / 0,4`), puis Ballon d'eau sur la multiprise, `10,5 / 3,5 / 0,4`. Court-circuit. « Encore ces plombs. » Sans éteindre d'abord, le feu éclaire tout comme un théâtre.
- *Porte condamnée* (idiote) : la Gluante seule tient 300 N, Odette pousse à 340. La Fusionnelle (360) sur la ferrure, `16,7 / 19,4 / 0,6` : elle repart prendre le thé. Geler la serrure ? Gelée, elle casse, et la porte s'ouvre.

**Pas de raccourci** : un Soufflet dans la corbeille attise le feu ; la mousse sur les éclats les cache, mais fait une montagne : bêtise de plus.
**Fin** : elle entre, regarde, longuement. « C'est… propre. » Le vase de rechange tombe tout seul. Puis elle voit le canon : « Et ça, c'est quoi ? » Le canard, le nain et le vautour te montrent du doigt.
**Échec** : « Elle n'a rien dit. C'est pire. »

---

# Ce dont j'ai besoin
**A** = sans cela le niveau n'existe pas. **B** = améliore. Le repli évite de bloquer. Déjà fourni par F1 (vu dans `fc-matieres`, `fc-regles`, `fc-munitions`) : tout le reste, dont `poulie`, `charniere`, `glissiere`, `soudure`, `verre-fuit`, `eau-carton`, `eponge-boit`, `pris-dans-la-glace`, `froid-cassant`, `vent-attise`, `mousse-amortit`.

## Pour F1 : munition, réactions
| pri | besoin | niveaux | repli |
|---|---|---|---|
| A | Munition `souffle`, **Le Soufflet** : `vent {force, rayon 0,8, dure 0,5}` au point d'arrivée, dans le sens du tir, environ 35 N·s sur un gros objet, rien d'autre. Éteint les petites flammes de son rayon | 1 4 14 15 | aucun |
| A | `vent` additionné dans les fusions ; **braise + souffle = Le Sirocco** (vent chaud, fait fondre) | 4 | niveau 4 à deux solutions |
| A | Fêlure et bris selon la force du même coup : Boule à 7 m/s fêle l'aquarium, à 15 m/s l'éclate | 3 | `solidite` du niveau |
| A | L'eau coule sur une pente, dans une rigole, et tombe au bout sur l'objet du dessous | 2 3 11 | tuyau caché |
| A | L'eau qui gèle fait éclater son verre et laisse un bloc de glace (avec ce qu'il contient) | 3 | échange d'objet au gel |
| A | Bac et sac de sable qui se vident : poids qui baisse, dessus qui descend **du côté ouvert** ; mouillé, ça s'arrête. Je propose 4 colonnes de hauteur, qui portent l'objet posé dessus et s'égalisent au-delà de 33° | 1 13 14 | glissière pilotée par le niveau |
| A | Le gel se propage dans toute l'eau d'un seul tenant (3 m au plus) | 8 | deux Boules de neige |
| A | Récipient **percé** (`perce: débit`) : laisse passer eau et sable, retient les objets | 5 6 10 | |
| A | Mèche de bougie qui fume 1,5 s et se rallume à une flamme à moins de 0,6 m | 1 | |
| A | Cloche posée à plat sur une flamme : elle s'éteint en 3 s | 1 | |
| A | Volume plongé = niveau qui monte ; `tuyau` à niveaux égaux (vases communicants) | 11 | |
| A | La colle porte une **charge continue** connue, **300 N** : au-delà elle s'étire 6 s puis lâche (la `resistance` actuelle, 60, ne juge que les chocs) ; l'aimant ajoute ses 60 N | 10 15 | |
| A | La glace ne conduit pas ; un métal posé entre deux contacts conduit | 10 | |
| B | Vent de la course : une bougie qui file à plus de 2 m/s s'éteint | 1 | |
| B | Une plaque de métal chauffée par-dessous fait fondre ce qu'elle porte | 4 | |
| B | Pression : chaudière à sortie bouchée, l'eau part par l'autre tuyau | 11 | geyser déclenché |
| B | Eau sur une prise : court-circuit, tout ce qui est branché s'arrête | 15 | |
| B | Explosion près d'un Réveil collé : il part aussi (`chaine`) | 13 | |
| B | Fumerolle : un feu mouillé à demi baisse avant de mourir, et le vent le relance | 4 | |

## Pour F1 : buts et champs de niveau
- **A** `sansToucher {objet, temoin}` : perdu si une boule touche `objet` pendant que `temoin` le **voit**. `voit(oeil, objet)` : rayons non coupés, œil ni couvert de mousse, ni tombé, ni dans le noir (2, 15).
- **A** `cacher {objets, oeil:[x,y,z], quand}` : le même calcul, depuis la porte (15).
- **A** `bruit` : chaque événement a un volume (canon = puissance², choc = force × matière), étouffé par mousse et tissu, à la source ou sur l'oreille ; `seuil`, `m.bruit` 0..1 pour la jauge (7).
- **A** `epargner {objets, faut:2}` (3 : deux piles sur trois ; 10 : neuf coupes sur dix). `epargner {objet, au_sec:15}` pour le poisson.
- **A** `minuteur:s` (7, 10, 15), arrêté par l'annulation, qui rend aussi le temps. `tirs:n`, plafond de tirs quel que soit le stock (5).
- **A** `duree {objet, etat, min, max}` : levier baissé entre 3 et 10 s (5). `tenir` et `min/max` sur un angle : fléau (6), sarcophage (13).
- **A** `plusPres {objet, que, de, r}` (8). `atteindre … dans:'id'` avec une zone qui suit un objet mobile (la lune, 14).
- **A** Tirer sans attendre `calme` (1, 13), et `solutions[].tirs[].attendre` en secondes **ou** jusqu'à un événement (`{evenement:'affaisse', objet:'B'}`).
- **B** Portance réglable en kg d'un `ballon` chauffé, selon la chaleur du brûleur : 10,2 et 14 (14).
- **B** `coffre` à ressort : s'ouvre quand il porte moins de `x` kg (3).

## Pour F1 (corps) et F2 (modèles) : objets à créer
Je les déclarerai dans `niveaux/_types.js` si F1 préfère ; F2 a surtout besoin des noms.
- **Niveau 3, tout de suite (preuve)** : `etagere-cintree` (planche 7 × 0,14 × 1,3 à rebords, charnière et pied de fer), carton « FRAGILE », `pile-assiettes`, brasero ajouré, coffre à ressort qui s'ouvre ; aquarium qui se fêle, éclate, gèle.
- 1 : `table-roulante`, gâteau de 2,2 m, 12 `bougie` courtes, `cloche-verre` Ø 2,8, `poulie`, sac de sable qui fuit.
- 2 : `cheminee`, `coucou` (de profil, oiseau sur ressort), `globe`, `serre-livres`, `carafe`, `carton-chapeau`, `portrait` (yeux et bouche mobiles, peut être couvert, penché, tombé).
- 4 : `plaque-fonte`, `baignoire`, `bloc-glace` transparent avec le canard dedans, le même canard en éclats.
- 5 : `grille-pain-geant` (levier, coupelle percée), `tartine` (pâle, dorée, charbon), `toboggan`, `beurrier`, `assiette`, `sac-farine`.
- 6 : `fleau`, `passoire` suspendue, `oie-or`, `poids-12` ; chiffres peints sur objets et boules.
- 7 : `ours` et `lit` (dort, un œil, deux yeux, assis), `reveil`, `armoire`, `balai`, `panier-linge`.
- 8 : `piste` creuse, `pierre-curling` (deux couleurs), `bonbonne`, `paillasson`, `maison` peinte.
- 9 : `locomotive`, `wagon` à parapluie, `rails` sur viaduc (glissière qui s'interrompt au trou), `pont-levis`, `taquet`, `gare`, `vache-bois`.
- 10 : `auge` en V, `contact`, `grue`, pyramide de `coupe` ; bobine, électroaimant et piano existent.
- 11 : `tube-u` (deux tubes, entonnoir, bec), `gouttiere` pivotante, tonneau à `bonde`, `rechaud`.
- 12 : `chevalier`, `bouclier` (prise qui lâche vers l'avant seulement), `tromblon` (retient ce qui entre, le tire quand sa poudre brûle), petite `cage`.
- 13 : `caisse-sable` transparente devant, `sarcophage`, `bonde-vissee`, `bouchon-cire`, `vase-canope`.
- 14 : `montgolfiere` (molle, pleine), `nacelle`, `lest`, `lune` à filet, étoiles à ficelles.
- 15 : `rideau` qui tombe (peut être une grande planche souple), `multiprise`, `lustre`, `corbeille`, `canape`, `porte-vitree` avec l'ombre d'Odette et la clé.
- **Témoins** : les trois habituels avec un accessoire par niveau (chapeau pointu, peignoir, fez, ciré, tricorne, casque de cosmonaute…), un seul point d'accroche sur la tête suffit.

## Pour F3
Jauge de bruit (les « Z », 7), horloge dans la scène (7, 10, 15), « un seul tir » lisible au râtelier (5), poids en kg sur les boules (6), changement de plateau rapide entre deux tirs (1, 13), les deux berceaux du creuset qui s'allument au niveau 4.

## Essais que je ferai en construisant
Solutions jouées, puis 10 fois avec ±1,5° et ±3 % (7 réussites) ; 150 parties au hasard (moins de 15) ; et trois parties bêtes par niveau : viser le but, tout tirer au centre, ne rien faire. Les trois doivent perdre.

## Écarté, et pourquoi
Pyramides à renverser, dominos, tonneaux explosifs en file, structures à faire tomber sur un occupant : vus partout. Balles à travers des portails, lasers et miroirs : un autre jeu. En réserve pour la suite : trois fusées à faire partir ensemble avec trois mèches inégales, un bateau et son écluse, une loupe et un rayon de soleil.
