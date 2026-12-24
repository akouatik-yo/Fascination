# La Compagnie du Grenier : le papier (conception, vague 1)
Les données font foi : `gr-catalogue.js` (172 pièces, matériel, 24 locos, 40 wagons, 20 raretés, cartes, réseau d'ouverture, 20 défis) et `gr-textes.js` (interface, chat, peuple, banc, carnet, bruits). Ce papier dit le POURQUOI et ce qu'elles ne disent pas. Ce que publie `CONTRAT.md` prime.

## 0. La règle d'or
On construit pour ensuite REGARDER. Trois conséquences :
1. **Rien n'est inerte longtemps.** Toute pièce fait quelque chose quand un train passe, quand la nuit tombe ou quand on la touche.
2. **Le premier geste réussit toujours.** Un trait maladroit donne une belle voie ; le train part sans qu'on lui demande.
3. **Rien ne se perd.** Pas de vies, pas de monnaie, pas de reproche. La grue remet, Annuler annule.

**La boucle de plaisir** : tracer, lancer, admirer, avoir une idée, brancher une pièce, admirer plus longtemps. L'horlogerie bien réglée vient des cartes, pas d'un réglage obligatoire.

## 1. Les pièces (`GR.catalogue.pieces`)
`{ id, famille, nom, taille:[long, prof, haut] cm, fait, etage, priorite, quand[], actions[] }`. Familles : voies, gares, ponts, nature, détournés, mécanismes, musique, vies, blagues.
- **Priorité 1 (ce soir, 69)** : les incontournables (gare, aiguillage, passage, boucle, hélice, tremplin, pont-levis, ponts, tunnels, village, cinq lames musicales, chat et peuple de base, deux blagues à fracas).
- **Priorité 2 (demain, 74)** : les mécanismes à cartes et la logistique (charger, trier, musique riche). **Priorité 3 (29)** : les gourmandises.
- Les identifiants `boucle helice tremplin butoir passage pont-levis ascenseur gare depot` sont ceux de `GR.voies.pieces`.
- `etage` = à partir de quel étage d'interface la pièce est proposée dans la caisse. Une pièce déjà posée reste visible et agit à TOUS les étages.
- La caisse montre les familles en gros dessins, les pièces récentes en premier, et un bouton « Surprends-moi » qui pose une pièce au hasard près du doigt.

**Ce qu'une pièce fait, côté code** : `quand` = événements qu'elle émet, `actions` = ce qu'une carte peut lui demander. Une pièce sans `actions` peut tout de même déclencher. Valeurs par défaut (sans aucune carte) : la gare arrête 3 s puis repart, le passage à niveau se baisse seul, les maisons s'allument la nuit, les lames jouent au passage.

## 2. Le matériel
**Assemblage** : châssis, chaudière, moteur, cabine, cheminée, roues, tampons, attelage, 3 couleurs, numéro. `GR.catalogue.calculer(a)` rend masse, force, puissance, vmax, adhérence, hCG, longueur, patine.
**Ce qui rend une loco amusante à conduire** (chacune a un « truc » unique, champ `truc`) :
- **Le démarrage se sent** : la vapeur monte en pression (chevaux à l'arrêt, patinage et gerbe d'étincelles si grandes roues), l'électrique claque, le ressort s'épuise et se remonte au doigt (3 tours), la souris couine, la fusée ne s'arrête plus.
- **La courbe se sent** : plus le centre de gravité est haut, plus ça penche et les passagers s'accrochent. Surbaissé = sérénité, Théière ou Tourelle = frisson.
- **Le son** : un bruit par cheminée, un sifflet par loco (hauteur liée à la taille). Appui long = sifflet tenu.
- **La manette** : glisser à droite fonce, à gauche freine. En mode « N'importe quoi », la manette va jusqu'à 170 % (surchauffe : cheminée rouge, fumée noire cartoon).
- **Le passage en voiture** : vue « monter à bord » avec tremblement doux aux joints (désactivable, jamais de clignotement).

**Wagons** : la charge est visible et CHANGE la conduite (masse, ballottement). Au déraillement, ce qu'ils portent s'envole : bonbons, valises, moutons (qui retombent sur leurs pattes), lettres. Le wagon-ballon a une masse négative : il allège.
**Raretés (20)** : 10 cachées dans le grenier (boîte au fond du lac, valise, sous le lit, carton « ne pas ouvrir », poutre, tiroir, fenêtre par temps de neige…), 10 gagnées aux défis. Une cache se signale par un petit reflet lent (jamais clignotant) quand on zoome près. Découverte : la boîte s'ouvre, fanfare, entrée au carnet.
**Physique ludique** (à A de régler, `GR.G` = 500) : versement dès 45 à 60 cm/s au rayon 14. La boucle demande une vitesse d'entrée bien au-delà des locos normales : le **rail à élan**, le canon et les descentes servent à ça ; à la première pose d'une boucle, poser un rail à élan offert juste avant.

## 3. L'interface en trois étages (modèle pour TOUS nos modules)
Un sélecteur à trois crans toujours visible en haut : **Je joue / Je règle / Je dirige**.

| Étage | On voit | On fait | Ce qui est automatique |
|---|---|---|---|
| 1 Je joue | six gros outils : Main, Voie, Terrain, Pièces, Trains, Gomme ; Annuler ; « N'importe quoi » ; vues | construire, conduire, casser | arrêts en gare, cantons, barrières, lumières, aiguilles qui se touchent |
| 2 Je règle | en plus : toucher une pièce montre ses dessins ; bouton « carte » | cartes **Quand… alors…** (un déclencheur, une ou deux actions), en dessins | tout ce qui précède, sauf ce qu'une carte remplace |
| 3 Je dirige | en plus : « Seulement si », compteurs, horaires, minuteurs, ardoise, plusieurs actions à délai, tableau des trains | cartes à conditions et séquences | rien de neuf : on a plus de leviers |

**Les cinq principes à recopier partout** :
1. **Rien d'invisible n'agit.** Une pièce qui obéit à une carte porte un petit badge à tous les étages ; le toucher ouvre la carte (même à l'étage 1, en lecture et « essayer » / « retirer »).
2. **Monter n'enlève rien, descendre non plus.** L'étage change ce qu'on montre, jamais ce que le monde fait.
3. **On monte par le besoin, pas par un menu** : à l'étage 1, toucher longuement une pièce propose « Tu veux que ça déclenche quelque chose ? » et passe à l'étage 2 sur cette pièce (retour en un geste).
4. **Un défaut pour tout.** Une carte posée sans réglage marche déjà (délai 0, une fois par passage).
5. **Une carte se lit comme une phrase** et se teste d'un bouton « Essayer » qui joue la suite sans attendre le train.

**Poser une carte (étage 2)** : 1. toucher le bouton carte ; 2. toucher l'objet déclencheur (il s'entoure d'un halo doux) ; 3. choisir le « Quand » parmi ses dessins ; 4. toucher la cible ; 5. choisir l'action. Une ficelle dessinée relie les deux quand la carte est ouverte. Deux objets du même type : on les distingue par la ficelle, jamais par un numéro.
**Étage 3, en plus** : « + Seulement si » (13 conditions), « + et alors » (jusqu'à 6 actions, délai réglé en glissant un sablier), compteurs à rouleaux visibles dans le décor, tableau des départs (une ligne par train : heure, gare, attente), aucune valeur tapée au clavier.
**Étage mémorisé** par joueur ; la première visite est à l'étage 1.

## 4. Les cartes
`{ id, nom, quand:{t,ou,v}, si:[{t,v}], alors:[{t,ou,v,delai}], etage, texte }`. `ou` = rôle à brancher (`'pedale'`, `'aiguillage'`…) : poser un exemple prêt à poser demande de toucher ces objets (ou les pose tout seul à côté du doigt). 21 déclencheurs, 40 actions, 13 conditions.
Les 12 exemples : chacun sa voie, passage à niveau, bonsoir le village, le phare salue, arrivée en fanfare, élan de boucle, tournée des pommes, le bateau passe, un wagon de plus, et les trois qui font rire : **la loco s'enrhume**, **la douche du maire**, **le chat chef de gare**.
**Sécurité** : en mode protégé, aucune carte ne peut provoquer de collision (l'action qui le ferait attend que la voie soit libre). Boucles de cartes : au plus 20 actions par seconde, le surplus est ignoré sans message.

## 5. Le réseau d'ouverture (`GR.catalogue.ouverture`, table 240 × 130)
Repère : centre du plateau, x à droite, z vers toi. Deux circuits séparés (rien ne peut se rentrer dedans dès l'arrivée).
```text
 z=-65 ┌──────────────────────────────────────────────────────────┐
       │ sapins  /MONTAGNE\      ~rivière                          │
       │    ╔═══(tunnel)═╦════[pont tréteaux]══════════════╗      │
       │    ║   moulin       ~        saule      ┌──────┐   ║     │
       │    ║ champ de blé   (lac-assiette) mare │village│   ╫ PN  │
       │    ║  botte, souris   ~                 └──────┘   ║     │
       │    ╚══♪♪♪═════════[pont de pierre]═══[== gare ==]═╝      │
 z=+65 └──────────────────── cascade ─────────────────────────────┘
         x=-120                      0                      x=+120
```
- **Grand tour** : la Pipelette, 2 voitures, les bonbons, le fourgon de queue ; traverse le tunnel, les deux ponts, la gare.
- **Tortillard** : la loco-théière, une tasse-wagonnet et le panier à chat ; tourne autour du village.
- **Première seconde** : les deux trains déjà lancés, fumée, rivière qui coule, cascade, un rayon de lucarne. Caméra trois quarts, qui dérive très lentement tant qu'on ne touche rien.
- **À découvrir** : la boîte rouillée du pêcheur (l'Escargot blindé, après 3 tours), le dragon qui dort sous la montagne (toucher le sommet), la gamme DO MI SOL sur la ligne de devant.
- **Au bout d'une minute sans toucher** : le chat entre par la droite, regarde, s'assoit. Au bout de 3 min : le soir tombe doucement, les fenêtres s'allument.

## 6. Le grand réseau de tout le grenier (pour demain)
Un tour de 20 min de construction guidée, à proposer comme « modèle à visiter » (jamais imposé).

| Tronçon | Supports | Pièce vedette |
|---|---|---|
| Le départ | table | le réseau d'ouverture, une aiguille vers le bord |
| La grande descente | table → tapis (76 cm) | hélice autour d'un pied de table, cascade qui l'accompagne |
| La traversée du tapis | tapis | village, champs, un pont suspendu au-dessus d'un coussin |
| Le métro sous le lit | sous le lit | tunnel de 3 m, lanternes, camping des souris |
| La valise-gare | valises 1 à 3 | escalier, rampes, téléphérique vers la commode |
| La ville de la commode | commode | tiroir-dépôt, grande gare à horloge |
| La bibliothèque | biblio 1 à 5 | ascenseur, pont en règle entre deux étagères, tunnel de livres |
| Les poutres | poutre 1, 2 | voie pendue à crémaillère au-dessus de tout, vrille |
| La fenêtre | rebord | terminus devant la neige, puis saut avec parapluie vers la malle |
| Le retour | malle → table | tremplin sur matelas, ou longue rampe en règles |

## 7. Les 20 défis (`GR.catalogue.defis`)
À côté du bac à sable, sur plateau préparé ; chacun a trois solutions au moins et 3 étoiles (but, puis deux raffinements). Aucune solution n'est « la bonne » : le jeu vérifie le résultat, pas la méthode. Rater = le train revient au départ, un mot drôle, on recommence.
01 Le petit-déjeuner, 02 La rivière boudeuse, 03 Le tapis froissé, 04 Sous le lit, 05 Monte là-haut, 06 La file des canards, 07 Le saut de la malle, 08 La boucle parfaite, 09 Tic-tac, 10 La grande livraison, 11 Le concert, 12 Zéro collision, 13 Jusqu'à la lucarne, 14 La fête du village, 15 Le déraillement volontaire, 16 La course, 17 Le peintre, 18 Le sommeil du chat, 19 Le grand poids, 20 La Compagnie.
Ce soir : 01, 07, 08 suffisent (testent voie, saut, boucle).

## 8. Le chat (`GR.textes.chat`)
Un seul, lent, expressif, jamais méchant. Il entre, choisit une cible (train qui siffle, pièce neuve, fil, carton), fait UNE chose, repart. Fréquence : une visite toutes les 2 à 4 min au plus ; jamais pendant un tracé.
- **Gestes physiques** : `R.pousser` sur un wagon (mode « N'importe quoi » seulement : ça déraille ; protégé : le wagon glisse et revient).
- **Distraire** : fil, sardine en carton, lampe de poche, boîte à musique, carton vide ; un triple frottement = ronron, il monte dans le panier et fait un tour.
- **Lisible** : la queue dit l'humeur (basse = dort, battante = guette, droite = joue). Aucun cri fort.

## 9. Le petit peuple (`GR.textes.peuple`)
Figurines de 4 cm, qui montent, descendent, saluent, achètent du pain.
- **Envies** : une bulle avec un dessin ; comblée = un cœur et le village grandit. Non comblée : elle change ou s'oublie. **Jamais de colère ni de rappel.**
- **Croissance** (envies comblées cumulées, jamais de recul) : Hameau, Village (3), Bourg (6), Petite ville (10). Chaque stade ajoute une maison ou une vie, posée à une place libre près de la gare, et on peut la déplacer ou l'enlever.
- **Après un crash** : ils descendent en parachute, se rechapeautent et applaudissent.

## 10. La musique
- Lames **DO RÉ MI SOL LA** (pentatonique : toute suite sonne juste) frappées par le boudin ; la hauteur visible des lames dit la note.
- Le **tempo, c'est la distance** : des lames espacées de 10 à 30 donnent une mélodie, la vitesse du train la joue vite ou lentement. Un chef d'orchestre cale tout le monde sur la même mesure.
- Ambiance : grenier qui craque, horloge lointaine, pluie ou grillons ; une petite valse de boîte à musique la nuit, très discrète. Muet tant que rien n'est touché.
- Le carnet propose 3 airs inventés à reconstituer (défi 11), jamais une mélodie connue sous droits.

## 11. Jour, nuit, saisons
Le soleil de la lucarne fait le tour en 6 min (réglable ou figé). Nuit : fenêtres, lanternes, phare, lune en papier. Saisons : `GR.textes.saisons` ; neige sur la lucarne puis sur les trains avec des gerbes du chasse-neige. Tout change en fondu de 8 s au moins.

## 12. Clins d'œil (`GR.textes.clins`)
Dix petits objets liés à nos modules, à trouver ou poser : ils récompensent le zoom. Aucun ne demande de connaître le module.

## 13. Banc d'essai et carnet
**Banc** (bouton dans Trains) : une piste d'essai sur une planche, on pose une loco assemblée, on choisit une mesure, on voit le résultat en barres comparées à l'essai précédent (deux colonnes, jamais de note). Mesures : vitesse, freinage, pente, wagons tirés, vitesse de versement.
**Carnet** : 28 découvertes vraies (`GR.textes.carnet`), débloquées en jouant, chacune avec un petit dessin animé ; plus les raretés trouvées et les photos. Jamais de compte à rebours ni de « il te reste ».
Note : les découvertes décrivent les vrais trains ; les chiffres du jeu sont à échelle de jouet (pesanteur douce).

## 14. Bruits et onomatopées
Onomatopées en gros, couleurs franches, une à la fois par zone, fondu de 0,8 s, jamais de clignotement. `GR.textes.onomatopees` et `.bruits`. Un déraillement = ralenti d'une seconde optionnel, confettis, roues qui roulent seules jusqu'à s'endormir.

## 15. Ce qu'on regarde pendant des heures
- Trains à cadences différentes (les canons se décalent), aiguilles alternées par carte : le tableau ne se répète presque jamais.
- Vue « Promenade » : la caméra suit un train puis un autre, puis le village, le chat, la fenêtre ; 20 à 40 s par plan, fondus doux, aucun à-coup.
- « Mode horloge » (étage 1) : tout est caché sauf le réseau, le soir tombe, la musique du réseau reste.
