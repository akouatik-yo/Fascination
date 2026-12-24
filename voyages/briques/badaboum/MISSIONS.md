# Badaboum & Fils : les seize missions (dossier de conception, B3)

**Tout est sur papier.** Les angles, durées et charges portées sont calculés à la main ; aucune solution n'a encore été jouée dans le moteur. Quand le moteur contredit une ligne, c'est le moteur qui a raison, sauf pour les cinq lois ci-dessous : c'est lui qu'on règle pour qu'elles soient vraies.
Tout est imaginaire et cartoon : les charges sont des personnages, les bâtiments sont vides et on le montre.

## 0. Pour lire la suite

**Repères.** Mètres, un niveau = 3 m. Niveaux comptés depuis le rez-de-chaussée : **0, 1, 2…** (« 8 niveaux » = 0 à 7). Axes de poteaux nommés de gauche à droite : **A, B, C…**, une travée = 5 m sauf mention.
- `C0` : la file C au rez. **Une charge posée sur un poteau en coupe vaut pour toute sa file en profondeur** (avant, milieu, arrière) : on joue ce qu'on voit.
- `N0` : noyau d'ascenseur au rez. `BC3` : poutre entre B et C, au plafond du niveau 3. `toit+4` : sur le toit, 4 m à droite du milieu. `sol−6` : par terre, 6 m à gauche du milieu.
- Fûts (cheminée, silo, pile) : `h20d` = à 20 m de haut, côté droit. Une charge n'y ouvre que **son** côté, donc le fût tombe de ce côté-là.
- Solution : `accroche Charge t`, t en secondes. Distance d'un voisin : depuis la façade.

**Cinq lois** (à régler dans le moteur, puis à ne plus toucher : toutes les missions s'appuient dessus)
1. **Un, il tient. Deux voisins, il s'en va.** Une file coupée : ça craque, ça tient. Deux files voisines coupées : la suivante, surchargée, casse seule. (Poteau courant chargé à 0,45 ; une voisine perdue, 0,68 ; deux, 0,90, que la secousse porte au-delà de 1.)
2. **Un plancher rattrape un étage, pas trois.** Un niveau qui tombe d'un niveau s'arrête dessus. Trois niveaux ensemble écrasent tout jusqu'en bas.
3. **Ça tombe du côté qui a perdu ses jambes en premier**, et ça ne bascule pour de bon que si l'entaille est assez haute. Sinon ça se rassoit, penché : *la honte*.
4. **Le milieu d'abord, les murs rentrent. Tout ensemble, ils sortent.** Débord du tas : milieu d'abord, 2 à 2,5 m ; tout ensemble, un quart de la hauteur ; couché, neuf dixièmes de la hauteur, d'un seul côté.
5. **Le bruit ne s'additionne pas, il se double.** Échelle de 0 à 10. Deux bruits égaux dans les mêmes 0,3 s : +1. Quatre : +2. Huit : +3. Séparés, ils ne comptent qu'une fois. (Formule : log2 de la somme des 2^bruit.)

**Repères de bruit** : 1 une souris ; 3 un biscuit ; 5 une tranche (une travée × 5 niveaux) qui se pose ; 6 un aspirateur ; 8 un immeuble entier d'un coup ; 9 un bébé.
**Repères de poussière**, mesurée à la fenêtre du voisin, de 0 à 10 : immeuble droit, 6 partout ; couché, 7 devant, 4 derrière ; entre des murs restés debout, −3 ; −1 tous les 20 m.

**Classe des pièces** : **S** poteau, mur, petit silo, suspente ; **M** noyau, câble porteur, moitié de cheminée, jambe d'acier ; **L** pile de pont, gros fût, cheville de maire. Écrite sur la pièce au survol, jamais ailleurs.

**Étoiles.** Une : le contrat est rempli. Les deux autres se gagnent séparément, en plusieurs fois s'il le faut. « Tombé » : plus rien au-dessus du quart de la hauteur d'origine (sauf mention).

**Règle d'or.** Le premier essai évident rate toujours, d'une façon qui apprend et qui fait rire. Jamais d'interdiction : un poids, un angle, un caractère. Qui trouve mieux que moi gagne.

---

## 1. Les douze charges

| Charge | Rôle, en une ligne | Coupe | Bruit | Pouss. | Prix | Arrive |
|---|---|---|---|---|---|---|
| Timide | coupe net, sans déranger | S | 1 | 0 | 120 F | 1 |
| Diva | soulève tout à 4 m autour | S, rayon 4 m | 8 | +2 | 400 F | 2 |
| Costaude | coupe le gros, pousse d'un côté | L | 7 | +1 | 350 F | 3 |
| Retardataire | forte, pas chère, jamais à l'heure | M | 5 | +1 | 60 F | 3 |
| Grignoteuse | ronge, puis passe au suivant | S 1,5 s, M 3 s | 3 | 0 | 150 F | 4 |
| Ronfleuse | avale le bruit des autres | rien | 1 | 0 | 200 F | 4 |
| Glaciale | rend cassant, ne casse rien | rien | 0 | 0 | 180 F | 5 |
| Moelleuse | amortit, arrête, retient | rien | 0 | 0 | 200 F | 6 |
| Farceuse | change la poussière en confettis | rien | 4 | −3 | 220 F | 7 |
| Gonflable | pousse lentement, très fort | rien | 2 | 0 | 250 F | 8 |
| Jumelle | tire deux points l'un vers l'autre | S à l'arrivée | 3 | 0 | 300 F | 11 |
| Patronne | fait partir les autres quand on la secoue | rien | 2 | 0 | 500 F | 12 |

### La Timide
**Fait** : coupe une file de poteaux S, d'un coup sec, instantané. Pas d'élan donné : la pièce reste en l'air un instant, puis comprend.
**Défaut** : si une charge de bruit 5 ou plus est partie avant elle à moins de 5 m, elle rentre dans son col et ne part plus. **Remède** : la faire passer en premier.
**Quand on la pose** : « Pardon. Je me mets là. Faites comme si je n'étais pas là. » *Quand elle part* : « 'scusez. » *Si elle se cache* : « J'ai entendu quelque chose. »

### La Diva
**Fait** : casse le S dans un rayon de 4 m et soulève ce qui est au-dessus (un étage de deux travées monte de 1 m ; le bord d'un immeuble prend 10° d'élan).
**Défaut** : il lui faut le silence. Si une autre charge est partie dans la seconde d'avant, elle boude : moitié de force. **Remède** : lui laisser une seconde, ou l'ouverture.
**Pose** : « Où est la lumière ? » *Part* : un contre-ut. *Boude* : « On m'a coupée. »

### La Costaude
**Fait** : coupe tout, L compris, et pousse la pièce du côté qu'on choisit (une flèche à la pose, gauche ou droite) : 2 m/s pour un morceau de 40 t.
**Défaut** : elle pèse. Posée sur un plancher ou une poutre, elle passe au travers et part un étage plus bas, sur la pièce la plus proche du côté de sa flèche (3 m au plus). **Remède** : poteau, noyau, pile, mur. (Ou s'en servir.)
**Pose** : « C'est quoi, le plus gros ? » *Passe au travers* : « Il était déjà comme ça. »

### La Retardataire
**Fait** : coupe jusqu'à M. Part entre 0,5 et 3 s après l'heure demandée : une bande grise sur la ligne de temps montre la plage, pas l'instant. **Un choc sur sa pièce la réveille aussitôt.**
**Défaut** : l'heure. **Remède** : la mettre là où l'heure ne compte pas, ou là où quelque chose va lui tomber dessus.
**Pose** : « Oui oui. J'arrive. » *Part* : « C'était maintenant ? »

### La Grignoteuse
**Fait** : ronge béton, bois, acier : la pièce plie avant de casser. Puis elle court à la file voisine non coupée la plus proche (au même niveau ; à égalité, vers la droite) et recommence. Ni pierre ni brique : « Pas assez cuit. »
**Défaut** : elle ne s'arrête pas. Seul un vide de plus de 8 m sans rien pour courir dessus, ou un étage sur la tête, l'arrête. **Remède** : lui donner exactement ce qu'il faut manger.
**Pose** : « Juste un poteau. » *Au troisième* : « Bon. Encore un. »

### La Ronfleuse
**Fait** : pendant 4 s, −3 à tous les bruits dans un rayon de 25 m : elle ronfle exactement à l'envers.
**Défaut** : au bout de 4 s elle se réveille, en criant (bruit 8). **Remède** : qu'elle soit ensevelie avant. Dessous, elle dort très bien.
**Pose** : « Rrrr… (elle dort déjà.) » *Réveil* : « QUI A FAIT DU BRUIT ? »

### La Glaciale
**Fait** : givre une pièce et ses attaches en 4 s, acier et brique compris. La pièce porte toujours autant, mais casse au quart du choc et de la flexion habituels. L'eau gèle. Le sol givré glisse (tout part dès 4° de pente).
**Défaut** : dégèle 10 s plus tard, et tout redevient solide. **Remède** : la lancer 2 à 6 s avant le choc.
**Pose** : « Ne me dites pas bonjour. » *Quand ça casse* : « Je l'avais senti froid. »

### La Moelleuse
**Fait** : gonfle en 2 s un coussin de mousse de 6 × 3 m, au sol ou contre un mur. Arrête les éclats, l'eau, et la chute d'un morceau de 40 t au plus ; −2 au bruit de ce qui s'y pose.
**Défaut** : ce qui est léger rebondit dessus. Vers quelqu'un. **Remède** : la laisser prendre le gros, pas les miettes.
**Pose** : « Viens là. » *Écrasée* : « Ça va. Je… ça va. »

### La Farceuse
**Fait** : pendant 6 s, dans un rayon de 12 m, la poussière sort en confettis (−3 chez le voisin le plus proche).
**Défaut** : dans ce rayon, tout rebondit une fois. Même un étage. **Remède** : la mettre du côté du public, pas dessous.
**Pose** : « Tire-moi le nez. (Ne fais pas ça.) » *Part* : une trompette, un peu fausse.

### La Gonflable
**Fait** : se gonfle de 2 m en 3 s et pousse avec 60 t, à l'horizontale entre deux choses, à la verticale sous une chose.
**Défaut** : elle pousse des deux côtés. C'est le plus faible qui bouge. **Remède** : l'adosser à plus solide que ce qu'on veut pousser. Elle finit en se dégonflant longuement (bruit 3). Personne ne commente.
**Pose** : « J'inspire. »

### La Jumelle
**Fait** : deux têtes, deux accroches, un cordon de 50 m au plus. Elles se jettent dans les bras l'une de l'autre : 15 t de traction pendant 3 s. Si elles se rejoignent, elles cassent les deux pièces S qui les portent. Le cordon passe au-dessus de ce qu'on veut.
**Défaut** : c'est la plus faible des deux accroches qui vient. **Remède** : regarder qui est le plus lourd.
**Pose** : « On se voit d'ici. » « On se voit à peine. » *Jointes* : « Tu n'as pas changé. » « Si. »

### La Patronne
**Fait** : on lui relie jusqu'à huit charges, avec leurs délais, par des cordons de 50 m au plus, chacun partant d'elle. À son heure **ou au premier choc sérieux qu'elle reçoit**, elle crie, et tout part dans l'ordre écrit. Sous ses ordres la Timide n'a plus peur, la Diva ne boude pas, la Retardataire est à l'heure.
**Défaut** : elle prend n'importe quel choc pour un ordre, même une brique perdue. **Remède** : la poser haut, ou à l'abri. Deux Patronnes à moins de 20 m se disputent : la seconde attend 2 s.
**Pose** : « Qui commande, ici ? Bien. »

**Paires qui vont bien** (jamais expliquées, le carnet les note quand elles arrivent) : Glaciale + tout ce qui tombe ; Costaude sur un plancher (« la descente ») ; Retardataire sous un étage qui tombe (« le réveil ») ; Ronfleuse au milieu du tas (« la sieste ») ; Gonflable contre plus fort que soi (« le dos au mur ») ; Farceuse côté public.

---

# Chapitre 1 : Tout doit descendre (immeubles)

## 1. Les Mimosas
*M. Tournevelle : « Je veux me garer. J'ai une trottinette. »*
**Idée neuve** : ce sont les poteaux qui portent, et ceux du bas portent tout.
**Structure** : 4 niveaux (12 m), 3 travées (15 m, axes A à D), 2 en profondeur. Pas de noyau. Papier peint à mimosas à tous les étages. Décor banlieue.
**Voisins** : tante Odette, à droite, à **12 m**. Elle trouve que c'est loin.
**Contrat** : tombé. **Stock** : Timide 4. Pas de budget.
**D'abord** : on commence par le haut, pour ne rien casser. Les quatre Timides au niveau 3 : le toit descend d'un étage, se pose, et s'arrête (loi 2). L'immeuble a l'air d'avoir enfoncé son chapeau. « M. Tournevelle demande si c'est fini. »
**Solutions**
- *Le grand plongeon* : `A0 B0 C0 D0 Timide 0`. Trois niveaux descendent ensemble de 3 m : ils écrasent tout ce qu'ils rencontrent. Débord 3 m.
- *La révérence* (2 charges) : `A0 B0 Timide 0`. C, seul à porter le côté gauche, casse à son tour ; l'immeuble s'assoit à gauche, loin d'Odette.
- *Le livre* (2 charges) : `B0 C0 Timide 0`. Le milieu part, les deux moitiés se referment l'une sur l'autre comme un livre ennuyeux.

**Étoiles** : 2 charges ; rien à plus de 3 m du pied.
**Bravo** : « La trottinette tient. De justesse : il l'a garée en travers. » **Échecs** : « Il en reste. Beaucoup, même. » / « Rien coupé, rien tombé. C'est cohérent. »
**L'image** : le demi-temps de suspens. Le rez a disparu, les trois étages sont encore à leur place, en l'air, et un volet claque.

## 2. La Tour Pluvier
*Mme Pluvier : « J'ai hérité d'une tour et d'un trou. Mettez l'une dans l'autre. »*
**Idée neuve** : l'ordre et la hauteur de l'entaille décident du sens de chute.
**Structure** : 8 niveaux (24 m), 2 travées seulement (10 m, axes A, B, C), 2 en profondeur. Décor ville.
**Voisins** : Odette à gauche, à **5 m**. **Zone** : le trou, à droite, de 3 à 28 m, profond de 2 m.
**Contrat** : tombé, 80 % des morceaux dans le trou, Odette pas touchée. **Stock** : Timide 4, Diva 1.
**D'abord** : on coupe la jambe droite, `C0`. Ça tient (loi 1). On ajoute `B0`. La tour s'incline, s'incline… et se rassoit sur son coin, à 17°. Elle ne bougera plus. *La honte.* Une dame la prend déjà en photo.
**Pourquoi** : entaille d'un niveau sur 10 m, 17° de penché possibles ; il en faut 29 pour que le poids passe le coin.
**Solutions**
- *Le coin du bûcheron* : `C0 C1 Timide 0`, `B0 Timide 0,4`. Entaille de deux niveaux : 37° possibles, 40 nécessaires, l'élan fait les trois derniers. A tient lieu de charnière. Une seule Timide de marge.
- *La courbette* (2 charges) : `C0 Timide 0`, `A0 Diva 1,2`. Elle soulève le bord gauche, et la tour ne pivote plus que sur B, au milieu : 37° possibles, 29 nécessaires. Diva avant 1,0 s : elle boude, et l'on obtient la honte, en musique.
- *Le grand écart* (idiote) : `B0 C0 C1 C2 Timide 0`. Entaille de trois niveaux : la tour part sans attendre et se casse en deux sur le bord du trou. Le haut dedans, le bas aussi, le hall d'entrée dehors.

**Étoiles** : 2 charges ; le trou plein à ras (95 % dedans).
**Bravo** : « Un trou, une tour : il n'y a plus ni l'un ni l'autre. Madame s'ennuie un peu. » **Échecs** : « Elle penche. On va dire que c'était le projet. » / « Le trou va bien, merci. »
**L'image** : vingt-quatre mètres qui basculent d'un seul bloc, vus depuis le fond du trou, avec le ciel qui rétrécit.

## 3. Le Grand Hôtel Moderne *(la structure de la preuve)*
*M. Moderne : « La boulangerie à gauche, la dame à droite. Vous avez le droit à ce qu'il y a entre. »*
**Idée neuve** : tomber droit. Le milieu d'abord, et un noyau qui refuse.
**Structure** : 8 niveaux (24 m), 4 travées × 2 (20 m, axes A à E), noyau d'ascenseur entre C et D (`N`, classe M). Enseigne sur le toit. Décor ville.
**Voisins** : la boulangerie Mie à gauche, à 4 m ; Odette à droite, à **3 m**, avec sa terrasse et son thé.
**Contrat** : tombé, aucun voisin touché. **Stock** : Timide 5, Costaude 1, Retardataire 2.
**D'abord** : les cinq Timides au rez, tout ensemble. Les planchers descendent, mais le noyau reste planté au milieu comme la pique d'une brochette, et le haut, embroché de travers, glisse vers la droite. Vers le thé.
**Solutions**
- *Du cœur vers les bords* (propre) : `C0 D0 Timide 0`, `N0 Costaude 0,3`, `B0 Timide 0,6`, `A0 E0 Timide 1,1`. Le centre s'enfonce, tire les façades vers lui, elles se couchent sur le tas. Débord 2 m. Subtilité : D est à 2,5 m du noyau ; après la Costaude, sa Timide se cacherait. Elle doit passer avant.
- *Le réveil* (360 F) : `C0 D0 Timide 0`, `N0 B0 Retardataire 0,5`. Peu importe laquelle part d'abord : le noyau suffit à porter sans B, et quand il cède, la secousse réveille l'autre. A et E, surchargés, suivent vers l'intérieur. Débord 2,5 m.
- *La descente* (idiote) : `C0 D0 Timide 0`, `BC1 Costaude (gauche) 0,3`, `N0 Retardataire 0,5`. La Costaude passe au travers du plancher et part au rez, où elle emporte B. « Il était déjà comme ça. » Même suite, une excuse de plus.

**Étoiles** : moins de 700 F ; rien à plus de 2 m du pied.
**Bravo** : « Odette n'a pas renversé une goutte. Elle a remis un sucre. » **Échecs** : « Vous avez agrandi la boulangerie. Par le toit. » / « L'ascenseur est toujours là. Il attend quelqu'un. »
**L'image** : c'est `ambiance-chute`. Les étages du milieu qui se plissent, l'enseigne qui descend bien droite, comme un ascenseur, et Odette, à trois mètres, qui ouvre son parapluie.

## 4. La barre des Acacias
*La crèche : « Bébé vient de s'endormir. On ne vous dira pas combien de temps ça a pris. »*
**Idée neuve** : le bruit. On ne fait pas moins de bruit, on le découpe.
**Structure** : barre de 5 niveaux (15 m), 10 travées (50 m, axes A à K), 1 en profondeur. Pas de noyau, joints souples. Décor banlieue.
**Voisins** : la crèche à droite, à 8 m, fenêtre ouverte ; Odette au bout gauche, à **3 m**, un doigt sur la bouche.
**Contrat** : tombé, **bruit 6 au plus**, voisins intacts. **Stock** : Timide 8, Grignoteuse 1, Ronfleuse 1, Diva 1.
**D'abord** : que des Timides, puisqu'elles sont silencieuses, et toutes ensemble. Elles, oui. Les dix travées qui arrivent en même temps, non : bruit 8. Un silence. Puis Bébé : 9.
**Solutions**
- *La fermeture éclair* : `A0 B0 Timide 0`, puis `C0 0,6`, `D0 1,2`, `E0 1,8`, `F0 2,4`, `G0 3`, `H0 3,6`, et `K0 Grignoteuse 3`, qui finit K, J, I. Une tranche à la fois : bruit 5, dix fois, mais 5.
- *La sieste* : `F0 Ronfleuse 0`, `A0 B0 D0 E0 G0 H0 J0 K0 Timide 0,3`. Restent C, F et I, qui portent trois fois trop et cèdent. Tout tombe d'un coup : 8,3 − 3 = 5,3. Elle est au milieu, ensevelie avant 4 s : elle ne crie pas. Posée au bord, elle se réveille.
- *Juste un poteau* (150 F, la belle) : `A0 Grignoteuse 0`. Seule. Un poteau, ça tient ; deux, ça tombe : la barre s'écroule toujours une travée **derrière** elle. Elle mange les onze en seize secondes, poursuivie par l'immeuble. Bruit 5.

**Étoiles** : une seule charge ; bruit 5 au plus (la sieste n'y arrive pas, de peu).
**Bravo** : « Bébé a souri. C'était peut-être un gaz. » **Échecs** : « L'immeuble : 8. Bébé : 9. Bébé gagne. » / « La Diva s'est mise en voix. »
**L'image** : le castor qui court au rez, plein cadre, et cinquante mètres de façade qui se couchent derrière lui comme un rideau.

**Fin du chapitre.** Le terrain est nu. Odette, sur sa terrasse, regarde plus loin que d'habitude, longtemps. Puis elle va chercher un carton.

---

# Chapitre 2 : Tout ce qui dépasse (haut et mince)

Ici il n'y a plus de poteaux : un fût, deux côtés. On ouvre à droite, ça tombe à droite. En théorie.

## 5. La noix
*La Confrérie du Casse-Noix : « Elle fait trois mètres. Nous avons essayé avec les dents. »*
**Idée neuve** : une cheminée se casse en l'air, et on peut choisir où.
**Structure** : cheminée de brique, 40 m, Ø 4 m en bas, 2,5 en haut ; accroches tous les 5 m, à gauche et à droite (classe M par côté). Décor usine.
**Voisins** : la noix à droite, à 17 m, sur un coussin de velours ; Odette à droite, à **27 m** du pied (« J'ai pris de la distance », dit-elle) ; à gauche, à 6 m, la voie ferrée.
**Contrat** : la cheminée tombée, la noix ouverte, Odette et la voie intactes. **Stock** : Costaude 1, Retardataire 1, Glaciale 1, Timide 1.
**D'abord** : `h0d Costaude 0`. Elle s'abat comme un arbre, superbe. Quarante mètres. La noix est à dix-sept, Odette à vingt-sept. On a cassé les deux.
**Solutions**
- *En deux bouchées* : `h20d Costaude (droite) 0`, `h0d Retardataire 5`. Les vingt mètres du haut s'abattent et posent leur pointe sur la noix ; la souche tombe ensuite par-dessus (d'elle-même, ou réveillée par les briques). Portée 22 m.
- *Le pliage* (la belle) : `h20 Glaciale 0`, `h0d Costaude (droite) 2`. Un fût qui tourne plie en son milieu : la pointe traîne. Givré à mi-hauteur, il casse vers 25° de penché, le haut se replie en arrière pendant que le bas continue. Le bas ouvre la noix, le haut arrive après et s'excuse. Portée 24 m.
- *La patience* (idiote) : `h20d Retardataire 0`, `h0d Costaude (droite) 9`. Même idée que la première, sans savoir quand. Le pigeon regarde sa montre.

**Étoiles** : la cheminée cassée en l'air en trois morceaux ou plus ; le velours sans une brique.
**Bravo** : « Elle était vide. La Confrérie l'a très bien pris. Un membre pleure. » **Échecs** : « La noix : ouverte. Odette : aussi. » / « Le train de 8 h 12 passera par la cheminée. »
**L'image** : le pliage, au ralenti, à contre-jour : la cheminée est un genou dans le ciel orange.

## 6. Le champignon
*Mlle Tournesol : « Ils ont soif. Vous avez vingt minutes, ils commencent à se tourner vers la mairie. »*
**Idée neuve** : ce qu'il y a dedans pèse, et change d'avis en partant.
**Structure** : château d'eau, fût 20 m (Ø 5 m, classe M par côté), cuve 8 m de haut et 18 de large, 400 t d'eau en **deux compartiments**, gauche et droit. Accroches : fût `h0, h5, h10, h15`, vannes `cuve-g`, `cuve-d` (S). Décor banlieue.
**Voisins** : à droite, le champ de 6 à 20 m, puis une serre à 22 m ; à gauche, Odette, à **4 m** du bord de la cuve, son linge dehors.
**Contrat** : tombé, 60 % de l'eau dans le champ, serre et linge épargnés. **Stock** : Costaude 1, Retardataire 3, Timide 2, Moelleuse 1, Glaciale 1.
**D'abord** : on ouvre la vanne de droite, côté champ. Très joli jet. Mais le compartiment de droite se vide, celui de gauche pèse 200 t de plus, et le champignon se penche **à gauche**. Le linge était presque sec. (Deuxième idée : l'abattre au pied, à droite. La cuve arrive à 24 m. Dans la serre.)
**Pourquoi** : 200 t à 4 m du centre, 800 t·m ; le fût en supporte 600.
**Solutions**
- *Le demi-arbre* : `h10d Costaude (droite) 0`, `h0d Retardataire 4`. Coupé à mi-fût, le champignon pose sa tête à 15 m, en plein champ, et l'ouvre. La souche suit.
- *L'ascenseur et la digue* : `sol−11 Moelleuse 0`, `h10 Retardataire 2`, `h5 Retardataire (au choc)`, `h0 Retardataire (au choc)`, celles-là posées au centre du fût. Il se télescope : chaque morceau qui tombe réveille la suivante. La cuve descend toute droite, s'assoit, éclate. La mousse arrête la vague à gauche : tout part à droite.
- *L'arrosage lent* (idiote) : `cuve Glaciale 0`, `h10d Costaude (droite) 4,5`, `h0d Retardataire 8`. Un glaçon de 400 t dans un champ. Il fondra jusqu'en septembre. L'eau est au champ : c'est écrit nulle part qu'elle doit être liquide.

**Étoiles** : 90 % de l'eau dans le champ ; le linge sans une goutte ni un grain.
**Bravo** : « Les tournesols se sont tournés vers nous. Tous. C'est un peu gênant. » **Échecs** : « Linge : deuxième rinçage. » / « Tomates : à l'eau. »
**L'image** : la cuve qui s'ouvre à un mètre du sol, et la couronne d'eau, parfaite, avec un tournesol au milieu.

## 7. Le grand oui
*Les mariés : « On a réservé la prairie. Personne ne nous a parlé de la tour. »*
**Idée neuve** : une coque ne s'écroule pas, elle se froisse ; et la poussière compte.
**Structure** : tour de refroidissement, 55 m, Ø 45 m en bas, 26 à la taille ; voile mince (S) sur 7 m de jambes en V, groupées en six files `A` à `F`. Rien à l'intérieur. Décor usine.
**Voisins** : la noce à gauche, à 30 m, en blanc ; Odette au premier rang, à **28 m**, chapeau à cerises.
**Contrat** : tombé (moins de 14 m), **poussière 3 au plus** à la noce. **Stock** : Timide 6, Glaciale 2, Farceuse 1.
**D'abord** : on coupe toutes les jambes d'un coup. La tour descend de sept mètres, bien droite, se pose, et reste là. Entière. Une tour plus courte. L'officiant reprend.
**Solutions**
- *Le mouchoir* : `D0 E0 F0 Timide 0`, `sol−24 Farceuse 0,5`. Plus de jambes à droite : la coque s'affaisse, s'ovalise, se tord sur elle-même et se couche loin de la noce. Poussière à l'arrière 4, moins 1 pour la distance : 3, de justesse. La Farceuse la change en confettis : 0.
- *La poupée russe* : `h20g h20d Glaciale 0`, `A0 B0 C0 D0 E0 F0 Timide 4,5`. La même chute de sept mètres, mais la taille est givrée : elle éclate au choc, et le haut tombe **dans** le bas. Le bas garde la poussière : 6 − 3 − 1 = 2.

**Étoiles** : des confettis sur la mariée ; tombé en moins de 8 s, entre les deux « oui ».
**Bravo** : « Elle a dit oui. On a dû lui faire répéter. » **Échecs** : « La mariée est en beige. Elle dit que c'est voulu. » / « Une tour plus courte. De sept mètres. C'est un début. »
**L'image** : le béton de cinquante-cinq mètres qui ondule comme une nappe qu'on secoue, et la noce, de dos, dont pas un chapeau ne bouge.

## 8. Les trois silos
*M. Picore : « Trois silos, 480 poules. Elles ont payé leur place. »*
**Idée neuve** : un petit peut faire tomber un plus grand que lui.
**Structure** : trois silos en rang, de gauche à droite : **P** 10 m (Ø 3,5, S), **M** 15 m (Ø 5, M), **G** 22 m (Ø 7, L), espacés de 5 puis 7 m. M et G ne s'atteignent que par la gauche : à droite, les tuyaux. Maïs jusqu'à la moitié. Décor banlieue.
**Voisins** : Odette à gauche, à **3 m** de P, derrière son mur de jardin en pierre (4 m, très solide) ; à droite, le gradin des poules, à 26 m de G.
**Contrat** : les trois par terre, vers la droite. **Budget 300 F.** **Stock** : Timide 2, Gonflable 1, Retardataire 2, Glaciale 1.
**D'abord** : on attaque le gros. Une Retardataire ne coupe pas du L : elle tousse. Le moyen, lui, n'a de prise qu'à gauche : il tombe sur le petit, qui tombe sur Odette. Un sans-faute, à l'envers.
**Solutions**
- *Le petit pousse le grand* (120 F) : `P h0d Timide 0`. P bascule à droite, touche M à 8,7 m de haut, plus de la moitié. M bascule, touche G à 13,3 m. Chacun ne doit pencher que de 18° pour ne plus revenir : une taille et demie à chaque fois, et ça passe.
- *Le dos au mur* (250 F) : `mur↔P Gonflable 0`. Elle pousse des deux côtés ; le mur de pierre ne bouge pas, P si. Posée entre P et M, elle envoie P chez Odette.
- *La vidange de travers* (240 F) : `M h3d` est derrière les tuyaux, mais la trappe à grain est là : `M trappe-d Timide 0`, puis `P h0d Timide 3`. Le maïs coule d'un seul côté, la paroi vide se plisse, M s'agenouille à droite sur G. P n'a plus personne à pousser. Il tombe pour le principe.

**Étoiles** : une seule charge à 120 F ; le maïs arrive au premier rang.
**Bravo** : « Les poules ont applaudi. Enfin, elles ont mangé. » **Échecs** : « Il en reste un. Les poules réclament. » / « Odette a du maïs jusqu'au premier. »
**L'image** : trois ombres de plus en plus grandes qui s'allongent sur 480 têtes, toutes tournées du même côté.

**Fin du chapitre.** Le facteur : « Mme Odette ? Elle a déménagé. Oui, encore. Plus près. »

---

# Chapitre 3 : L'un après l'autre (ponts, câbles, grues)

## 9. Le viaduc aux chèvres
*Mme Tomme : « Gardez-moi les trois dernières arches. J'y ai une fromagerie. Et des chèvres. Surtout des chèvres. »*
**Idée neuve** : les arches s'épaulent ; et une chute en chaîne a un sens. On commence par ce qu'on veut garder.
**Structure** : viaduc de pierre, 8 arches de 12 m, 18 m de haut ; piles minces `P1` à `P7` (L), sauf `P5`, deux fois plus épaisse et un peu fêlée. Clés d'arche `c1` à `c8` (S). Décor montagne.
**Voisins** : la fromagerie sous les arches 6 à 8 ; Odette sous la culée de droite, à **4 m**, qui goûte.
**Contrat** : arches 1 à 5 tombées, 6 à 8 debout. **Stock** : Costaude 1, Timide 2, Retardataire 1, Glaciale 1. **Budget 500 F.**
**D'abord** : on commence à l'autre bout, par prudence : `P1 Costaude 0`. Chaque arche qui tombe laisse sa voisine pousser dans le vide : une toutes les 0,6 s, magnifique. La vague prend de l'élan, arrive sur P5… et P5 y passe aussi. Les chèvres étaient déjà parties. Elles avaient vu venir.
**Pourquoi** : P5 supporte la poussée d'une arche seule. Pas la poussée, plus le choc de quatre.
**Solutions**
- *Commencer par la fin* (120 F, la belle) : `c5 Timide 0`. On retire une seule pierre, juste à côté des chèvres. L'arche 5 tombe sans élan ; P5 tient. P4, mince, n'est plus épaulée : elle part vers le vide, puis l'arche 4, P3… La vague s'en va à gauche.
- *Le coupe-feu* : `P1 Costaude (droite) 0`, `c5 Timide 1`. Deux vagues, qui se rencontrent au milieu. P5 a perdu son arche avant que la grosse n'arrive.

**Étoiles** : une seule pierre retirée ; toutes les chèvres encore sur leur toit.
**Bravo** : « Le fromage a pris un petit goût de pierre. Ça se vend plus cher. » **Échecs** : « Fondue. » / « Les chèvres sont saines, sauves et procédurières. »
**L'image** : plan depuis P5 : le viaduc s'en va, arche après arche, vers le fond de la vallée, et une chèvre mâche au premier plan.

## 10. Le ponton
*Le Club des Baigneurs frileux : « Le tablier, entier, à plat, sur l'eau. On y mettra des serviettes. »*
**Idée neuve** : tout est tendu. On ne coupe pas, on relâche.
**Structure** : pont suspendu ; deux pylônes de 45 m (jambes M), travée de 90 m, câble porteur `K` (M) ancré aux deux rives (`ancre-g`, `ancre-d`, boulons S), neuf suspentes `S1` à `S9` (S), tablier creux qui flotte, 12 m au-dessus de l'eau. Décor port.
**Voisins** : Odette sur la rive gauche, à **50 m** derrière le pylône. Il en fait 45. Elle a mesuré.
**Contrat** : au moins 70 m de tablier d'un seul tenant, à flot ; les deux pylônes tombés, aucun dessus. **Stock** : Timide 4, Grignoteuse 1, Costaude 2.
**D'abord** : le câble, en plein milieu, puisque tout y tient. La Grignoteuse le ronge ; il claque ; les pylônes, tirés en arrière, tombent vers les rives, bravo ; mais le tablier, lâché par le centre, se plie en V et coule en deux toboggans. Les Baigneurs demandent si c'est inclus.
**Solutions**
- *Par les bouts* : `S1 S9 Timide 0`, `S2 S8 Timide 0,8`, `K5 Grignoteuse 2`. Le tablier penche ses deux bouts jusqu'à l'eau, les suspentes suivantes lâchent une à une comme une fermeture, le milieu descend en dernier et de moins haut. Il flotte. À 5 s le câble cède : ses haubans tirent les pylônes vers les rives.
- *Lâcher les amarres* : `ancre-g ancre-d Timide 0`, `pylône-g Costaude (gauche) 5`, `pylône-d Costaude (droite) 5`. Le câble file par-dessus les pylônes en grinçant, des deux côtés à la fois : le tablier descend à plat, comme un plateau. Un seul bout lâché, et c'est le toboggan. Il ne reste que deux pylônes seuls, qu'on salue chacun de son côté.

**Étoiles** : les 90 m entiers ; aucune vague sur la terrasse d'Odette (tablier posé à moins de 6 m/s).
**Bravo** : « L'eau est à onze degrés. Ils disent qu'elle est bonne. » **Échecs** : « Deux toboggans. Interdits aux moins de six ans. » / « Il est à plat. Au fond. »
**L'image** : quatre-vingt-dix mètres de route qui descendent tout droit entre deux pylônes, sans un bruit, avec un réverbère encore allumé.

## 11. Les clés
*Le capitaine du port : « Les clés du conteneur sont dans le conteneur. Oui. Je sais. »*
**Idée neuve** : le contrepoids. Une grue ne tient pas, elle hésite.
**Structure** : grue à tour, mât 40 m (jambes M à gauche et à droite), flèche 35 m à droite, contre-flèche 12 m à gauche avec 12 t de béton (`tirant`, S). Décor port, orage au loin.
**Voisins** : le conteneur à droite, à 30 m, sur sa pile de deux ; à côté, à 24 m, un conteneur de théières ; Odette à gauche, à **15 m**, en visite. (Les théières sont pour elle.)
**Contrat** : flèche au sol (ce qui reste du mât servira de porte-manteau), conteneur ouvert sans être aplati, théières intactes. **Stock** : Timide 1, Jumelle 1, Grignoteuse 1, Glaciale 1.
**D'abord** : on ronge le mât à droite : la grue se couche de tout son long. Le mât passe sur les théières, puis sur le conteneur. « Ouvert. Largement. Les clés sont plates. »
**Solutions**
- *Le coup de bec* (120 F) : `tirant Timide 0`. Le contrepoids tombe à pic. D'un côté plus rien, de l'autre 136 t·m : le mât en tient 100. La flèche plonge du bout, par-dessus les théières, et pique le toit du conteneur comme une boîte de sardines. Le mât, plié à mi-hauteur, a l'air de chercher quelque chose par terre.
- *Les retrouvailles* : `flèche-bout↔porte Jumelle 0`. Elles tirent. Le conteneur, 5 t, est le plus léger : il s'envole, la porte s'arrache, les clés tombent. La flèche, tirée en bas à 35 m du mât, emporte la grue à la rencontre du conteneur. « Tu n'as pas changé. »
- *Coupé net* (ratée de peu) : `mât h30 Glaciale 0`, `tirant Timide 5`. La tête casse au lieu de plier et tombe droit, flèche en l'air. Elle ouvre le conteneur d'à côté. Des clés. Pas les bonnes. (Une fois sur deux elle glisse et réussit : à compter comme raté.)

**Étoiles** : une seule charge ; pas une théière fêlée.
**Bravo** : « C'étaient les clés d'un autre conteneur. » **Échecs** : « Quatre mille théières. Zéro théière. » / « Elle hésite encore. »
**L'image** : le demi-temps où la flèche, délivrée, reste horizontale ; puis elle comprend.

## 12. Concerto pour pont et grue
*Le chef d'orchestre du village : « Huit notes, régulières. Et à la fin, un grave. Un très grave. »*
**Idée neuve** : la mesure. Ce qui compte n'est pas quand on tire, mais quand ça arrive.
**Structure** : pont de 225 m sur le fjord : 9 travées de 25 m posées bout à bout sur 8 piles d'acier fines (`P1` à `P8`, S), 25 m au-dessus de l'eau, passerelle de service au pied ; au bout, grue géante de 60 m (pied L). Travées indépendantes : une pile coupée fait tomber ce qu'elle porte, pas plus. Décor fjord, coucher de soleil.
**Voisins** : l'orchestre sur la rive ; Odette au premier rang, à **3 m** de l'eau, en ciré.
**Contrat** : huit ploufs espacés de 1,5 s (à 0,4 s près), puis la grue dans l'eau, une mesure après le dernier. **Stock** : Patronne 2, Retardataire 8, Grignoteuse 1, Costaude 1, Timide 3.
**D'abord** : tout ensemble. « Un accord. Un seul. » Ou huit Retardataires bien espacées : du jazz. Ou bien tout est juste, on lance la grue après la huitième pile, et elle met six secondes à tomber. L'orchestre attend, archets en l'air. Quelqu'un tousse.
**Solutions**
- *Les deux cheffes* : `tablier P2-P3 Patronne 0` reliée à `P1…P4 Retardataire`, `tablier P6-P7 Patronne 6` reliée à `P5…P8 Retardataire`, délais 0, 1,5, 3, 4,5 : sous leurs ordres, elles sont à l'heure. (Un cordon fait 50 m, le pont 225 : il en faut deux, et assez loin l'une de l'autre pour qu'elles ne se disputent pas.) `grue Costaude (gauche) 8,3`. Une travée met 2,3 s à toucher l'eau, la grue 6 : le dernier plouf tombe à 12,8, la grue à 14,3. Il faut lancer la fin **avant** la fin.
- *La soliste* (500 F) : `P1 Grignoteuse 0`, `grue Costaude (gauche) 9,8`. Elle court sur la passerelle et ronge une pile toutes les 1,5 s, exactement. C'est un métronome avec des dents. (Elle finit la première à 1,5 : tout est décalé d'autant.)

**Étoiles** : les huit ploufs à 0,2 s près ; moins de 600 F.
**Bravo** : « Rappel. Il n'y a plus de pont, mais ils insistent. » **Échecs** : « C'était contemporain. » / « Le grave est venu. Le public était parti. »
**L'image** : c'est `ambiance-dominos`. Les gerbes d'or qui montent à intervalles réguliers, comme des touches, et la grue immense, déjà penchée, que personne n'a encore remarquée.

**Fin du chapitre.** Odette repart avec sa chaise pliante. Le pigeon note la direction. C'est toujours la même : vers la mer.

---

# Chapitre 4 : Folies (extravagances)

## 13. Le canard part
*La directrice du casino : « Le casino a fait faillite. Le canard, non. »*
**Idée neuve** : démolir dessous sans abîmer dessus.
**Structure** : casino de 6 niveaux (18 m), 6 travées (30 m, axes A à G), cage d'escalier séparée à gauche (`esc`, très solide, on la garde) ; sur le toit, posé, un canard en plastique de 22 m, creux, 40 t. Décor casino, nuit.
**Voisins** : le bassin aux jets d'eau à droite, de 4 à 50 m, profond de 3 ; Odette en face, à **6 m**, au dernier étage d'un hôtel. Elle joue aux machines à un sou.
**Contrat** : casino tombé (cage exceptée) ; le canard entier, à l'endroit, à flot. **Stock** : Timide 7, Glaciale 1, Gonflable 1, Moelleuse 1, Diva 1.
**D'abord** : on fait tomber le casino bien droit, on sait faire. Le canard descend avec, digne, et se pose sur le tas. Il couve. « Il a l'air content. Pas la directrice. »
**Solutions**
- *Le toboggan* (la belle) : `toit Glaciale 0`, `G0 G1 F0 Timide 4`, `E0 Timide 4,4`. Le côté droit descend de deux niveaux : 14° de pente. Sur du givre, 4° suffisent. Le canard glisse, dix-huit mètres en quatre secondes et demie, entre dans l'eau par le ventre, se redresse. Le reste s'écroule derrière lui sans qu'il se retourne.
- *Le monte-charge* : `C0 D0 E0 Timide 0`, `B0 F0 Timide 0,5`, `A0 G0 Timide 1` ; `esc↔canard Gonflable 6`. Il descend à plat ; puis la Gonflable, adossée à la cage, le pousse du tas à l'eau. Sans la cage derrière elle, c'est elle qui part.
- *Le plongeon* (idiote) : la Glaciale, puis `toit−6 Diva 4,5`, puis les Timides de droite à 5,5. Elle soulève la queue. Il entre la tête la première et reste ainsi deux secondes, les pattes en l'air, avant de se retourner. C'est à l'endroit : ça compte.

**Étoiles** : le canard sans une bosse ; il s'arrête face à Odette.
**Bravo** : « Il a pris vers le large. On n'a rien signé pour le retour. » **Échecs** : « Il flotte à l'envers. On va dire qu'il cherche quelque chose. » / « Il couve. »
**L'image** : un canard de vingt-deux mètres qui s'éloigne sur l'eau noire parmi les reflets de néon, pendant que le casino se couche derrière lui.

## 14. Monsieur le Maire se montre
*La nouvelle maire : « Mon prédécesseur s'est fait faire en béton, trente-cinq mètres, se montrant du doigt. J'aimerais qu'il s'excuse. »*
**Idée neuve** : plier au lieu de casser. On choisit la pose finale.
**Structure** : statue creuse de 35 m, face à droite ; un pied devant l'autre ; deux chevilles (L), tibias `T-av`, `T-ar` de 8 m (M), genoux, taille, ventre plein de 40 000 petites statues de lui-même (`trappe`, S), cou (S). Le ventre l'entraîne en avant. Décor ville.
**Voisins** : la mairie à droite, à 22 m ; Odette à gauche, à **4 m**, dans son dos. « C'était son meilleur côté. »
**Contrat** : à genoux (les genoux au sol, la taille à moins de 25° de la verticale, 5 s de suite), sans toucher la mairie. **Stock** : Retardataire 2, Timide 2, Costaude 1, Moelleuse 1, Grignoteuse 1.
**D'abord** : les chevilles. Il s'abat de tout son long. Trente-cinq mètres, la mairie à vingt-deux. « Il montre toujours quelqu'un du doigt. La nouvelle maire. À quarante centimètres. »
**Solutions**
- *Vider son sac* : `trappe Timide 0`, `T-av T-ar Retardataire 3`. Une avalanche de petits maires ; le ventre allégé, il est d'aplomb. Les tibias partent, il descend de huit mètres et arrive sur les genoux. Reste droit. Une seule Retardataire partie en avance : il s'agenouille en deux temps, c'est encore mieux.
- *L'édredon* : `sol+9 Moelleuse 0`, `T-av T-ar Retardataire 2`. Il tombe à genoux, le ventre part en avant, et s'arrête sur l'édredon. Penché de 20°. Contrit.
- *Et la tête* (pour l'étoile) : ajouter `cou Grignoteuse 1`. Elle ronge pendant qu'il descend : à l'arrivée, le menton tombe sur la poitrine.

**Étoiles** : il baisse la tête ; le doigt montre le sol.
**Bravo** : « Il s'est excusé. Personne ne l'avait jamais vu faire. On le garde comme ça, finalement. » (Le pigeon range son devis.) **Échecs** : « Il est couché. Il fera sa sieste sur le budget. » / « Quarante mille maires. C'est quarante mille de trop. »
**L'image** : le géant qui descend sur les genoux, d'un coup, et la place entière qui saute de dix centimètres.

## 15. La roue libre
*Le directeur du parc : « Le stade est à soixante mètres. La roue est à moi. Le stade aussi. Vous me suivez ? »*
**Idée neuve** : une ruine peut servir d'outil. Le bâtiment devient le projectile.
**Structure** : grande roue Ø 50 m, moyeu à 28 m sur deux appuis en A (`A-g`, `A-d`, M ; `moyeu`, S), 24 nacelles vides ; esplanade en pente de 6° vers la droite ; à 60 m, stade ovale de 80 m, toit suspendu à un anneau de câbles tendu sur 16 portiques. Décor fête, petit matin.
**Voisins** : Odette à gauche, à **3 m** des nacelles. Elle a gardé un ticket.
**Contrat** : roue et stade tombés, rien à gauche. **Stock** : Jumelle 1, Costaude 1, Gonflable 1, Timide 2, Glaciale 1. **Budget 600 F** : rien pour le stade, et c'est tout le sujet.
**D'abord** : on coupe l'appui gauche, `A-g`. La roue descend de travers et roule. À gauche. Odette monte dans une nacelle au passage ; elle avait un ticket.
**Solutions**
- *Démarrage en côte* : `moyeu Timide 0`, `A-g↔roue Gonflable 0`. Le moyeu lâche des deux côtés au même instant : la roue tombe droite, de trois mètres, sur sa jante. La Gonflable, adossée à l'appui gauche, lui donne 3 m/s ; la pente fait le reste. Dix secondes de route, 30 km/h à l'arrivée. Elle enfonce le premier portique, coupe l'anneau. Un toit suspendu n'a qu'un défaut : il est d'accord avec lui-même. Un câble lâche, tous lâchent.
- *Le coup de pied* : `A-d Costaude (droite) 0`. L'appui droit parti, l'appui gauche bascule en portant la roue, et la jette vers la pente. Plus violent, plus rapide ; trois nacelles restent en route.
- *Le verglas* (idiote) : `sol+3 Glaciale 0`, `moyeu Timide 4`. La roue ne roule pas, elle glisse, bien droite, sans tourner. Les nacelles ont l'air de trouver ça normal.

**Étoiles** : la roue traverse le stade et ressort ; toutes les nacelles encore accrochées en arrivant.
**Bravo** : « Match nul. » **Échecs** : « Elle s'est arrêtée devant l'entrée. Elle n'avait pas de billet. » / « Odette demande un deuxième tour. »
**L'image** : dans la brume rose, une roue de cinquante mètres qui descend l'esplanade toute seule, sans hâte, vers un stade qui ne se doute de rien.

## 16. La rue des Soupirs
*Client anonyme : « Toute la rue. Une seule touche. Sauf la petite maison au milieu. Elle est très bien, la petite maison. »* (Écriture penchée, papier à fleurs, une auréole de thé.)
**Idée neuve** : une seule charge a le droit d'avoir une heure. Tout le reste part au choc.
**Structure** : huit constructions, 220 m, la mer au bout. Odette au milieu, `x` de −3 à 3.

```
 1 immeuble   2 cheminée   3 parking      4 grue ______flèche, 45 m______    5 hôtel   6 château d'eau  7 tour       8 pièce montée
   24 m         40 m         15 m           40 m         |                     24 m        28 m           36 m         25 m
   ┌──┐          ▌         ╔══════╗     [cp]─┼───────────┴──────┐              ┌──┐       ╭────╮         ┌────┐         ▄▄▄
   │  │          ▌         ║ @@@@ ║          │                                 │  │       ╰─┬┬─╯         │    │        ▄███▄
   └──┘          ▌         ╚══════╝          ┴              ⌂ Odette           └──┘         ┴┴           └────┘       ▄█████▄    ~ mer
 −112..−102     −88        −66..−46         −40           −3..3               7..17         33           52..67       88..108     140
```
1 immeuble de 8 niveaux, 2 travées (A B C) ; 2 cheminée ; 3 parking en spirale, 5 niveaux ; 4 grue (contre-flèche au-dessus du parking, flèche au-dessus d'Odette) ; 5 hôtel de 8 niveaux, 2 travées ; 6 château d'eau plein ; 7 tour de 12 niveaux, 3 travées (A à D) ; 8 pièce montée en béton de l'hôtel des mariages, 5 étages ronds.
**Contrat** : les huit tombés, Odette pas touchée, **une seule heure sur la ligne de temps**. **Stock** : Patronne 2, Timide 6, Retardataire 5, Costaude 1, Jumelle 1, Glaciale 1.
**D'abord** : on pousse le premier domino. L'immeuble couche la cheminée, la cheminée ouvre le parking, le parking prend la grue par le pied, et la grue, quarante mètres, tombe à droite. Odette est à droite, à quarante mètres. La façade s'abat sur elle ; elle se tenait dans l'encadrement de la fenêtre, avec sa tasse. « Et de l'autre côté de la rue, tout va bien, merci. »
**Le vrai problème** : passer par-dessus la petite maison. Les cordons font 50 m ; du parking à l'hôtel, il y en a 53.
**Solutions**
- *La cheffe est là-haut* (la belle) :
  `1 : A5 Patronne 0` → `C0 C1 Timide 0`, `B0 Timide 0,4` : le coin du bûcheron de la mission 2. L'immeuble touche la cheminée à mi-hauteur ; elle s'abat sur le parking ; `3 : deux Retardataires au choc` au rez achèvent la spirale, qui se dévide. La rampe vient cogner le pied de la grue, qui tremble jusqu'en haut. Et là-haut, au milieu de la flèche, à cinquante mètres de tout : `4 : flèche, x −11, Patronne (au choc)` → `4 : pied Costaude (gauche) 0` ; `5 : C0 C1 Timide 0`, `5 : B0 Timide 0,4`. La grue se couche en arrière, sur le parking ; l'hôtel, en avant. Entre les deux, la petite maison. L'hôtel renverse le château d'eau, 300 t arrivent dans la tour au quatrième, `7 : C0 D0 Retardataire (au choc)` : elle s'agenouille à droite, de tout son long, dans la pièce montée. Puis la mer.
- *Par-dessus le toit* : la seconde Patronne attend au parking (`3 : niveau 4, bord droit, au choc`) et commande `4 : flèche, x −11 ↔ 5 : C0 Jumelle 0` et `4 : pied Costaude (gauche) 2`. La Jumelle passe au-dessus de la maison, entre à l'hôtel par une fenêtre et arrache la jambe droite de l'hôtel ; `5 : C1 B0 Retardataire (au choc)` font le reste. Le linge d'Odette sèche sous le cordon. Elle y ajoute une chaussette. (Il reste une Retardataire pour le parking et deux pour la tour : le compte est juste.)

**Étoiles** : moins de 2 200 F (chaque solution ci-dessus en coûte 2 310 : il y a une charge de trop, à toi de trouver laquelle) ; le linge propre et sec.
**Durée** : 28 s environ : immeuble 4, cheminée 5, parking 3, grue et hôtel 5, château d'eau 4, tour 5, pièce montée 2.
**L'image** : un plan fixe, en travers de la rue, sans une coupe. De gauche à droite, pendant vingt-huit secondes, la ville se couche. La poussière passe. Au milieu, une petite maison. Et derrière elle, pour la première fois, la mer.
**Bravo** : Odette sort. Regarde. S'assoit. « Voilà. » Le pigeon retourne la lettre du client : papier à fleurs, auréole de thé. Il compare avec la tasse. Il ne siffle pas. **Échecs** : « Sept sur huit. Le huitième a demandé ce qui se passait. » / « La petite maison était très bien. »
**Le mot de la fin**, le lendemain matin, sur une palissade, entre la terrasse et la mer : « ICI, BIENTÔT, 40 ÉTAGES. » Odette décroche le téléphone. Ouverture du chantier libre.

---

## Le fil rouge
Tante Odette habite toujours beaucoup trop près. On croit que c'est de la malchance. Elle emménage exprès : **elle suit la vue**. À chaque mission on voit un peu mieux ce qu'il y a derrière ; à la dernière, c'est elle, le client. Indices discrets, jamais commentés avant la fin : le carton (4), « Plus près » (8), la direction de la mer (12), une auréole de thé en bas de certains devis (3, 9, 13).
**Odette n'est jamais blessée ni en danger pour de vrai.** Si sa maison est touchée, elle se trouve pile dans l'encadrement de la fenêtre, à chaque fois, avec sa tasse. Elle regarde la caméra. Puis la facture.

## L'entreprise
- **Badaboum**, prénom Solange, soixante ans, un mètre cinquante, casque compris. N'élève jamais la voix : elle n'entend plus la sienne. « C'est droit. » (Rien n'est jamais droit.) Avant de tirer : « On descend. » Quand c'est réussi, elle ôte son casque une seconde. C'est tout, et c'est beaucoup.
- **Le fils**, Placide. Deux mètres, tremble. A calculé ce qui pourrait arriver. Tout. Dossier de 400 pages, qu'il tient contre lui comme un gilet. « Maman, page 212. » Il se bouche les oreilles **après**. Il a raison une fois sur trois ; c'est lui, l'indice : au troisième échec, il ouvre le dossier et montre une pièce du doigt, sans oser dire laquelle est la bonne charge.
- **Le pigeon inspecteur**, Aplomb. Vérifie que c'est vide : il traverse l'immeuble étage par étage pendant le compte à rebours, éteint la lumière en sortant, siffle trois fois. Sans ses trois coups, le levier ne descend pas. C'est court (2 s), c'est drôle, et ça règle la question. Après la chute, il note. Il ne met jamais trois étoiles sans avoir recompté.
- **Slogan** : « Badaboum & Fils. Tout doit descendre. » Au dos du camion : « Si vous pouvez lire ceci, reculez. »
- **Le camion** démarre au troisième essai. Toujours au troisième.

**Le devis** (il s'affiche avant, se tamponne après) :
```
 BADABOUM & FILS — TOUT DOIT DESCENDRE                 Devis n° 3
 Client : M. Moderne        Objet : un hôtel, en moins
 5 Timides (elles s'excusent du prix) ............... 600 F
 1 Costaude ......................................... 350 F
 Déplacement du camion (deux pannes) ................ offert
 Voisine, 3 m ....................................... on fera attention
 Garantie : ce qui est tombé ne se relèvera pas.
 Total .............................................. 950 F
```
Lignes de réserve : « Balayage : non compris. Vraiment non compris. » / « Émotion du fils : 12 F. » / « Une vitre (la nôtre). » / « Silence : hors taxe. » / « Un volet, retrouvé à 400 m : rendu. »

**Quand ça reste debout, penché.** Pas de message d'erreur. Un silence. Le pigeon penche la tête du même angle. Placide redresse le cadre au mur de la roulotte. Badaboum : « C'est droit. » Puis un car de touristes se gare. Le film peut être rembobiné : l'immeuble remonte, soulagé.

**Après trois échecs** : Placide montre une pièce. Après cinq : la première charge d'une solution se pose toute seule, « Pardon », et l'on garde ses étoiles.

---

## Le constructeur : « On bâtit, puis on regrette »
**Principe** : la même coupe qu'en préparation. On empile à la verticale, on élargit à l'horizontale ; le poids et les couleurs de charge se mettent à jour en direct. Aucun panneau d'erreur : ce qui ne tient pas penche, craque, puis descend, tout de suite, sous tes yeux.

**Pièces** (une case = une travée de 5 m × un niveau de 3 m) :
| Pièce | Ce qu'elle fait |
|---|---|
| Étage | dalle, deux poteaux, façade au choix (bureau, logement, vitrine, papier peint) |
| Étage léger | bois et verre : porte un étage, pas trois ; se froisse |
| Grand hall | deux cases de large, sans poteau au milieu : beau, et déraisonnable |
| Noyau | rigide, classe M ; empêche de tomber droit, empêche de tomber tout court |
| Porte-à-faux | une case dans le vide ; deux si le noyau est à côté |
| Fût | cheminée, silo, tour ronde ; brique ou béton |
| Cuve | pleine d'eau, de maïs ou de petits maires |
| Câble | relie deux points, ne travaille que tendu |
| Coiffe | toit plat, coupole, enseigne, statue, canard |
| Voisin | Odette (gratuite, elle vient de toute façon), serre, crèche, noce |

**Règles**
1. Tout ce qui est posé doit reposer sur quelque chose, ou s'accrocher à un noyau.
2. Un poteau ordinaire porte huit niveaux. Au neuvième il devient jaune ; au dixième, rouge ; au onzième il n'y a pas de onzième.
3. 14 niveaux, 12 travées, 2 en profondeur au plus ; une jauge de « ciment » tient lieu de limite de corps (à caler avec B1).
4. Un bouton : **« Souffle dessus »**. Une bourrasque de 3 s. Si ça tient, Aplomb tamponne « Tient (pour l'instant) » et l'on peut poser les charges.
5. L'enseigne porte le nom qu'on veut : elle arrivera entière en bas, toujours. C'est la seule pièce qui triche.

**Trois exemples fournis**
- **La Raisonnable** : 6 niveaux, 3 travées, noyau au milieu. Rien à dire. Apprend le noyau : sans charge dessus, elle ne tombe pas droit.
- **La Grenouille** : grand hall au rez, 3 étages de bureaux en porte-à-faux des deux côtés, cuve pleine sur le toit. Deux poteaux portent tout. Une Timide suffit ; trouver laquelle, et se faire éclabousser.
- **Le Gâteau de M. Tournevelle** : 13 niveaux qui rétrécissent (5, 5, 5, 4, 4, 4, 3, 3, 3, 2, 2, 1, 1 travées), un étage léger tous les trois, un canard dessus. Quatre endroits où couper, quatre chutes différentes : en pile, en accordéon, en escalier, ou le haut seul, qui se pose sur le bas et s'en contente.

**Chantier libre** : tout le stock, sans compte. Les seize structures, les siennes. Trois jauges s'affichent quand même (bruit, poussière, ciment). Personne ne les regarde. Et un dé : « Pose-les, toi. » Douze charges au hasard : Placide sort de l'écran.

---

## Pour B1 (moteur)
**À confirmer avant tout** : les cinq lois. Essais courts proposés : une file ôtée sur M1, 20 s debout ; deux, au sol en 6 s ; un niveau sur un niveau, arrêté ; trois, tout écrasé ; tour de M2, entaille d'un niveau, penchée entre 12° et 20° et **stable** ; deux niveaux, par terre.
**Écarts avec `bf-charges.js`** (lu à 2 h 45). Le noyau est au même endroit que dans la mission 3 : rien à changer. Pour les charges, les missions ont besoin de ceci :
| Charge | Dans le code | Dans les missions | Dont dépend |
|---|---|---|---|
| échelles | bruit et poussière 0 à 100, prix 25 à 320 | bruit 0 à 10 (diviser par 10 à l'affichage, puis loi 5), prix du § 1 | 3, 4, 7, 8, 9, 12, 15, 16 |
| Timide | bruit 4 (soit 0,4) | bruit 1 ; se cache après un grand bruit proche | 3 |
| Diva | toujours à pleine force | boude si une charge est partie depuis moins d'1 s | 2 |
| Grignoteuse | ronge sa file en 4 s, s'arrête | 1,5 s, **puis passe à la file voisine** | 4, 10, 12 |
| Ronfleuse | fait trembler le bâtiment, bruit 74 | avale le bruit pendant 4 s, puis se réveille | 4 |
| Moelleuse | freine ce qui tombe | idem, plus un coussin qui arrête l'eau et retient 40 t | 6, 14 |
| Gonflable | pousse l'étage dans un sens | pousse des deux côtés, le plus faible bouge | 8, 13, 15 |
| Costaude | coupe | coupe **et pousse** du côté choisi | 5, 6, 10, 12, 15, 16 |
| Retardataire | retard au hasard | idem, **et un choc la réveille** | 3, 6, 16 |
| Jumelle | coupe deux étages superposés | deux accroches, un cordon qui tire | 11, 16 |
| Patronne | coupe trois files, à grand bruit | ne coupe rien, commande huit charges, part au choc | 12, 16 |
| Farceuse | imite une charge au hasard | poussière en confettis, tout rebondit | 7 |

Pour la preuve et les missions 1 à 3, seuls comptent la Timide, la Diva, la Costaude et la Retardataire. Le tremblement de la Ronfleuse et l'imitation de la Farceuse sont jolis : bons pour le chantier libre, en caprice rare, pas dans la campagne (une charge = un rôle que l'on peut apprendre).

**À savoir faire, au-delà de la preuve**, du plus au moins demandé :
1. Une charge = toute la file en profondeur ; accroches nommées comme ici (`C0`, `N0`, `BC3`, `h20d`, `sol+9`).
2. **Départ au choc** (`t:'choc'`) : Retardataire, Patronne. Seuil franc, sinon elles partent toutes au premier craquement. Indispensable en 6 et 16.
3. **Une charge peut en gêner une autre** (Timide, Diva) : contrôle à l'instant du départ sur les départs passés. C'est de la règle, pas de la physique.
4. Une charge mobile (Grignoteuse) : elle avance avec le temps du film ; il me faut sa position dans les événements (`{type:'charge-va', de, vers, t}`) pour que B2 la fasse courir.
5. Fût ouvert d'un seul côté, qui plie, puis casse où il est givré ; télescopage.
6. Efforts poussants et tirants : arches (poussée), câbles (tendu seulement), Gonflable et Jumelle (forces égales et opposées).
7. Contenu qui pèse et s'en va : eau, maïs, petits maires. Un poids par compartiment qui baisse avec le temps suffit ; le jet est l'affaire du rendu.
8. Coque mince (7) : anneaux × secteurs, liens souples qui plient avant de rompre. **Si c'est trop cher, c'est la mission à remplacer**, par le parking en spirale.
9. Corps posé qui glisse (13), roule (15), flotte (13, 10).
10. Bâtiments **endormis** tant que rien ne les touche (8, 12, 16) : sans cela la rue de 28 s ne tient pas dans le budget. Et des vieux tas qui redeviennent immobiles.
11. Bilan en plus : angle final et immobilité (la honte, 14), bruit par fenêtre de 0,3 s (loi 5), poussière chez chaque voisin, part de l'eau dans une zone, heures de contact avec l'eau (12), morceau intact d'au moins n mètres (10), objet intact et à l'endroit (13, 14).

**Durées de film** : 6 à 9 s en général ; 16 s en 4 et 12 ; 14 s en 15 ; 28 s en 16.
**Essais que je demanderais** pour chaque mission : chaque solution, puis dix fois avec ±0,15 s (huit réussites) ; cent poses au hasard dans le stock (moins de quinze réussites) ; et trois parties bêtes, qui doivent perdre : « D'abord », tout au rez à t = 0, rien du tout. Exceptions assumées à « tout au rez » : la 1, où c'est la bonne réponse.

## Pour B2 (rendu)
- Classe S, M, L et charge portée visibles en coupe ; bande grise de la Retardataire ; flèche de la Costaude ; cordons de la Patronne et de la Jumelle, en couleur, au-dessus de tout.
- Anneau de portée quand on tient une charge : Diva 4 m, Timide 5 m (gêne), Farceuse 12 m, Ronfleuse 25 m, Patronne et Jumelle 50 m.
- Trois visages au moins par charge : pose, départ, contrariée (Timide cachée, Diva vexée, Ronfleuse réveillée).
- Odette dans l'encadrement de la fenêtre : un seul gag, une seule animation, partout.
- Deux temps à ne jamais couper au montage : **le suspens** (tout est coupé, rien n'a encore bougé, 0,4 à 0,8 s) et **le silence après** (2 s, une chose minuscule tombe : une tuile, un pot de fleurs, un volet).
- Confettis, eau en couronne, maïs : particules sans physique.

## Progression, d'un coup d'œil
| n° | Mission | Idée neuve | Charge nouvelle | Contrainte | Odette |
|---|---|---|---|---|---|
| 1 | Les Mimosas | les poteaux portent | Timide | aucune | 12 m |
| 2 | La Tour Pluvier | le sens de chute | Diva | zone | 5 m |
| 3 | Le Grand Hôtel Moderne | tomber droit | Costaude, Retardataire | voisins | 3 m |
| 4 | La barre des Acacias | découper le bruit | Grignoteuse, Ronfleuse | bruit | 3 m |
| 5 | La noix | casser en l'air | Glaciale | portée | 27 m |
| 6 | Le champignon | le poids s'en va | Moelleuse | eau, voisins | 4 m |
| 7 | Le grand oui | la coque, la poussière | Farceuse | poussière | 28 m |
| 8 | Les trois silos | le petit pousse le grand | Gonflable | budget | 3 m |
| 9 | Le viaduc aux chèvres | la chaîne a un sens | | épargner une part, budget | 4 m |
| 10 | Le ponton | relâcher | | garder entier | 50 m |
| 11 | Les clés | le contrepoids | Jumelle | voisins | 15 m |
| 12 | Concerto | la mesure | Patronne | rythme | 3 m |
| 13 | Le canard part | démolir dessous | | garder entier, zone | 6 m |
| 14 | Monsieur le Maire | plier | | pose finale | 4 m |
| 15 | La roue libre | la ruine est un outil | | budget | 3 m |
| 16 | La rue des Soupirs | une seule touche | | tout | au milieu |

**Structures en réserve** (images déjà demandées, pas de mission) : parking en spirale seul, phare-théière, pyramide de néons, château gonflable en béton rose, immeuble en construction. Bonnes pour le chantier libre ; le phare-théière est le remplaçant naturel si la 11 ou la 14 résiste.
