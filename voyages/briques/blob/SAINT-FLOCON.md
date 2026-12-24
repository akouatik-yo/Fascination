# Panique à Saint-Flocon-sur-Lait : conception (fait foi pour le bourg, le jeu et la bande-annonce)
Une production des Films du Cytoplasme. Maquette de cinéma, 1962, tombée du jour. Personne n'est blessé. Personne n'est digne.

**Relu et validé le 24/12 à 10 h 47.** Coupés d'office : la séance automatique et les trois missions (« Au secours ! » et ses quatre outils restent). Tout le reste est à construire dans l'ordre inverse de la section 10.

## 1. Règles de la maquette
- Unités et axes du contrat (cm ; x droite, z vers le spectateur, y haut). Plateau **120 × 75** : x −60…60, z −37,5…37,5.
- Matériaux : carton peint (tranches visibles), bois, pavés vernis mouillés (reflets), fumée en coton, fils de nylon qu'on devine. Au-delà du plateau : l'atelier sombre, un projecteur de studio, un ciel peint en fond.
- Lumière : couchant bleu-orange, vitrines chaudes (les seules lumières qui traversent vraiment la gelée : 6 sources au plus, les plus proches du blob), réverbères en simple halo peint.
- Caméra : visée (0, 3, 1,5), plongée 58°, champ vertical 30°, distance 178 (1280×800) ou 160 (844×390). Sur téléphone, suivre le blob à ×1,8 tant qu'il est petit (il ferait 20 px) ; bouton « Tout le bourg ».
- Une façade qui cache le blob devient ajourée (silhouette du blob au travers), jamais invisible.

## 2. Le plan (vérifié par script : aucun chevauchement, rues d'au moins 7 cm)
### Sol
| Zone | x | z | Note |
|---|---|---|---|
| Voie ferrée | −60…60 | −37,5…−31 | axe z = −34 ; pont rail sur la rivière |
| Quai de la gare | −60…−29,5 | −31…−28 | caisse en bois à (−40, −29,5) |
| La Lait (rivière de lait) | −29…−19 | tout | 1 cm sous les rues, coule vers +z |
| Pont levant | −29…−19 | −14…−6 | tablier 10 × 8, monte de 9 |
| Rue de la Gare | −60…60 | −14…−6 | 8 cm |
| Grand'Rue | −60…60 | 14…22 | 8 cm |
| Rue de l'Ouest | −44…−37 | −28…34 | 7 cm |
| Rue de la Mairie | −9…−1 | −28…34 | 8 cm |
| Rue des Biscuits | 28…35 | −28…34 | 7 cm |
| Place du Lait | −1…28 | −6…14 | fontaine au milieu |

### Bâtiments (x et z = emprise ; h sans le toit, toit +3 au plus sauf Palace)
| Bâtiment | x | z | h | Étages | Enseigne | Vitrines, détails |
|---|---|---|---|---|---|---|
| Gare | −58…−46 | −27…−16 | 11 | 2 | SAINT-FLOCON s/LAIT | 3 fenêtres, porte à jour de 1 |
| Buffet de la gare | −36…−31 | −26…−16 | 8 | 1 | BUFFET | 1 baie, comptoir |
| Garage | −58…−46 | −4…12 | 8 | 1 | GARAGE MOULIN | rideau à demi levé, 2 vélos |
| Maison Pichon | −35…−31 | −4…12 | 9 | 2 | (aucune) | rideau qui bouge |
| Quincaillerie | −58…−46 | 23…34 | 6 | 1 | QUINCAILLERIE | 1 vitrine, seaux |
| Coiffeur | −35…−31 | 23…34 | 6 | 1 | PERMANENTES | 1 vitrine, casque-séchoir |
| Mairie | −17…−10 | −28…−16 | 14 | 3 | MAIRIE | porche : passage voûté 4 × 3, traversant |
| **Le Palace** | 1…25 | −28…−16 | 17 (fronton 21) | 2 | LE PALACE, ampoules | marquise, affiche, écran derrière la façade ouvrable ; toit plat avec le **projecteur** à (13, −22) |
| Biscuiterie | 37…50 | −28…−16 | 12 | 2 | BISCUITS GRUAU FRÈRES (8 × 2, détachable) | porte sud (rue de la Gare) et porte ouest (rue des Biscuits), jour de 1, volets |
| Silos ×2 | centres (55,5, −25,2) et (55,5, −17,4) | r 3,2 | 22 | | AVOINE | trappe en bas |
| Hôtel | −17…−10 | −4…12 | 9 | 2 | HÔTEL DU LAIT | 4 fenêtres |
| Pompiers | 37…50 | −4…12 | 8 | 1 | POMPIERS (VOLONTAIRES) | porte rouge, lance enroulée |
| Lavoir | 53…59 | −4…12 | 6 | 1 | LAVOIR | ouvert, bassin |
| Pharmacie | −17…−10 | 23…34 | 6 | 1 | PHARMACIE | croix clignotante |
| Épicerie | 0…13 | 23…34 | 6 | 1 | AU BON CORNICHON | grande vitrine, « SEL EN PROMOTION » |
| Mercerie | 15…26 | 23…34 | 6 | 1 | MERCERIE | bobines |
| Laitier | 37…50 | 23…34 | 6 | 1 | LAIT & FROID | camion frigorifique garé devant |
| Modiste | 53…59 | 23…34 | 6 | 1 | CHAPEAUX | chapeaux sur têtes de bois |

Rangée de devant basse (h 6) : elle ne mange pas la Grand'Rue (90 % visible ; place 83 %). Ses enseignes sont sur les toits, face à nous ; ses vitrines éclairent la rue.

### Mobilier
- **Fontaine** : centre (13, 5), rayon 4, h 5. **Horloge sur pied** : (2, −3), cadran 2,5, h 7.
- **Panneau publicitaire** : (−38, −36,5), derrière la voie, 10 × 8 : « GRUAU : L'AVOINE QUI VOUS VEUT DU BIEN ».
- **Bouches d'égout** reliées (tuyau caché, 2 s de trajet) : E1 (−40,5, −10), E2 (13, 18) avec la cuillère, E3 (31,5, −10).
- **Nuage** : coton 11 × 5, à (−24, 30, −20), fil jusqu'à une tringle. Il pleut une seule fois (acte 2), du lait.
- Cageots (2×2×1,5) : 6 de pommes devant l'épicerie, 3 de biscuits sur le trottoir de la biscuiterie. Voitures (6×3×2,8), rondes, sans marque : (−40,5, 6), (22, 11), (43, −10), (−5, 27). Remorque à biscuits (7×4×3) : (31,5, 8). Réverbères : 8 aux coins.

## 3. Le blob
### Tailles (un seul nombre : le volume V, en cm³)
Le nombre de particules reste fixe (≈ 4 000) ; leur rayon grandit avec V^(1/3). Coût constant, et seul le petit passe sous les portes.
| Cran (jauge) | V | Largeur × épaisseur au repos | Ce qu'il fait |
|---|---|---|---|
| **Mignon** | 30–149 | 5 × 1,8 | passe sous les portes (jour 1), plonge dans les égouts, boit le porridge |
| **Inquiétant** | 150–599 | 11 × 2,8 | avale cageots, vélos, l'horloge ; se divise autour de la fontaine ; pousse les voitures |
| **Municipal** | 600–1 799 | 18 × 3,5 | arrache l'enseigne, avale l'autorail, escalade jusqu'à 18, tend un bras par-dessus la Lait |
| **Préfectoral** (bonus) | 1 800 et + | 24 × 4,5 | coiffe le Palace ; le nuage se sauve |

Vitesse : 4 / 3,5 / 3 cm/s. Départ V = 40. Jamais sous 30 : on ne perd pas.

### Gains et pertes
- Flocon +4 ; biscuit +15 ; bol de porridge +60 ; cageot de biscuits +60 ; sac d'avoine +80 ; silo vidé +600. Les objets non comestibles (pommes comprises) ne nourrissent pas : ils flottent dedans.
- Compte : acte 1, 40 + 10 flocons + porridge + 1 biscuit = 155 ; acte 2, sacs, biscuits et flocons restants = 525 de plus ; acte 3, les silos font le reste.
- **Sel** : au contact il recule en frissonnant ; le bout salé se détache, terne (−8 % de V par passage). Une pluie ou la fontaine le rince et on le récupère.
- **Projecteur** : la zone éclairée fuit et s'aplatit ; −2 cm³/s tant qu'on insiste. **Les ombres des voitures, cageots et murs protègent** (calculées depuis la lampe).
- **Froid** (camion frigorifique, rayon 8) : vitesse ×0,35, tremblement lent, teinte givrée. Rien n'est perdu. « Il a pris froid. »
- **Rivière** : petit, il flotte, dérive vers +z et se fait rejeter sur la berge 4 s plus tard. « Il ne sait pas nager. Il flotte. » Grand, il s'étire d'une rive à l'autre.

### Gestes
Un doigt attire un front (la matière vient de l'arrière : ça s'étire). Deux doigts écartés : il se divise. Pincement : il rappelle ses morceaux reliés (pas de zoom au pincement). Toucher un morceau isolé : on le conduit ; sinon il vit sa vie (va au flocon le plus proche, renverse des choses) et revient fusionner au contact. Glisser une voiture : on la pousse, son ombre suit. Monter un mur : tirer le front vers le haut de la façade, il adhère ; lâché, il redescend en coulant.
Boutons : « Au secours ! » ; « Gélatine / Vrai blob » (en « vrai », il devient pellicule jaune à plat, mêmes place et volume) ; son ; pause.

## 4. La partie (8 à 12 minutes)
Une seule ligne d'objectif à l'écran, 28 signes au plus. Aucun chronomètre pour le blob. Si on ne fait rien 20 s, il continue tout seul (vers la nourriture).
**Ouverture (20 s, passable)** : l'autorail entre en gare. La caisse suinte. Une chose minuscule et rose en descend, traverse les rails, contemple le panneau de la biscuiterie. Carton : « IL A FAIM. »

**Acte 1, « La visite » (Mignon, 3 min)**
1. « Mange quelques flocons. » (10 sur le quai et la rue de la Gare)
2. « Passe sous la porte. » (gare : le bol de M. Falot)
3. « Va voir les égouts. » (E1 → E2 : première cuillère)
Fin d'acte à 150 : il ne repasse plus sous la porte. Il essaie. Carton : « IL A GRANDI. »

**Acte 2, « La digestion » (Inquiétant, 4 min)**
4. « Goûte six cageots. » 5. « Il est quelle heure ? » (avaler l'horloge) 6. « Sépare-toi de la fontaine. » (l'entourer des deux côtés et refusionner) 7. « Traverse la Lait. » (pont : le garde le lève ; on passe par le pont rail entre deux autorails, ou par les égouts en petits morceaux)
La mairie déclare l'état de sel. Fin à 600. Carton : « LA MAIRIE S'INQUIÈTE. »

**Acte 3, « La première » (Municipal, 4 min)**
8. « Deux portes à la fois. » (biscuiterie : les deux portes en même temps, les silos à la clé) 9. « Prends l'enseigne. Entière. » (tirer des deux bouts ; d'un seul côté elle penche et se casse : « Presque entière. ») 10. « C'est l'heure du cinéma. » (grimper sur le Palace, coiffer le projecteur, couler dans la salle)
**Fin** : la salle est vide, tout le monde a fui. Il occupe 212 fauteuils, on en voit 12. Le Palace projette la bande-annonce. Il la regarde. Il tremble aux bons endroits.

### Ce qui lui résiste quand on joue le blob (le bourg se défend seul, mollement)
Acte 1 : rien (le balai de Mme Pichon, sans effet). Acte 2 : le garde Anatole éclaire là où il était il y a 2 s ; une ligne de sel devant la rue des Biscuits. Acte 3 : projecteur, volets, camion du laitier.

## 5. « Au secours ! » (l'autre camp)
Le bouton bascule à tout instant sans rien réinitialiser ; « Revenir au monstre » fait l'inverse. Le blob passe alors en conduite locale : nourriture la plus proche, fuit lumière et sel.
| Outil | Geste | Effet | Limite |
|---|---|---|---|
| Projecteur | glisser autour du Palace | faisceau rayon 7 qui le repousse | chauffe : 8 s puis 3 s de repos |
| Volets | toucher un bâtiment | ferme portes et jours 10 s | recharge 20 s |
| Sel | tracer au doigt | barrière, 25 cm au plus | 3 lignes, fondent en 30 s |
| Leurre | glisser la remorque | il la suit ; s'il la gobe, il grossit | 1 remorque par partie |

Trois missions rejouables (2 min chacune, réessai immédiat) : **La réserve** (garder les silos jusqu'au train) ; **Le wagon** (attirer deux morceaux sur le même wagon de marchandises à (−50, −34), puis le faire partir) ; **La séance** (empêcher qu'il avale la boîte électrique à (27, −17) et coupe le Palace).

**Rejouer** : partie libre ; les trois missions ; flocons placés autrement à chaque graine ; trois mentions sur l'affiche (« Gourmet » : tout avalé ; « Poli » : aucune enseigne cassée ; « Municipal » : Préfectoral atteint). Séance automatique : les deux camps jouent, un doigt reprend la main.

## 6. Objets
Poids = résistance à la poussée (1 léger, 5 lourd). Avalé seulement si V atteint le seuil.
| Objet (nb) | Taille | Poids | Seuil | Réaction |
|---|---|---|---|---|
| Flocon (30) | 0,6 | 1 | 30 | succion minuscule, contentement |
| Biscuit (8) | 1,5 | 1 | 30 | craquement colossal |
| Bol de porridge (1) | 2,5 | 2 | 30 | « Slurp. » sous la porte |
| Cuillère (1) | 4 | 1 | 40 | elle reste debout dans le ventre |
| Chapeau (6) | 1,8 | 1 | 60 | le porte sur le dessus, très digne |
| Cageot (9) | 2×2×1,5 | 2 | 150 | se disloque, les pommes flottent |
| Vélo (3) | 4×1×2,5 | 2 | 150 | la roue tourne encore, sonnette |
| Horloge (1) | ø 2,5 | 3 | 150 | **tic-tac continu** dans le ventre ; sonne aux mauvais moments |
| Habitant (8) | 2,8 | 2 | 250 | ressort 6 s plus tard, collant, vexé, sans chapeau |
| Sac d'avoine (2) | 3 | 3 | 150 | gonfle d'un coup |
| Voiture (4) | 6×3×2,8 | 4 | 600 (poussée dès 150) | klaxon noyé, phares qui éclairent de l'intérieur |
| Enseigne Gruau (1) | 8×2×0,5 | 3 | 600 | reste lisible à travers lui |
| Wagonnet de l'autorail (1) | 16×3×4 | 5 | 600 | les passagers lisent toujours le journal |

**L'autorail** passe toutes les 60 s (z = −34, 12 cm/s). Petit sur la voie : collé à l'avant, emporté, il revient à pied au bout de 8 s. Inquiétant : le train freine et klaxonne. Municipal : il l'avale, les roues patinent, il ressort repeint en rose.

## 7. Les gags (textes : bulles de 5 mots au plus)
**La cuillère, en trois temps**
1. Une cuillère dépasse de la bouche E2. Thérémine, gros plan, silence. C'est une cuillère.
2. Mme Pichon, armée de la sienne, attaque le monstre. Elle goûte. « Framboise. » Il garde la cuillère.
3. Après le générique : dans la salle noire, une petite cuillère s'approche de lui. Puis cent. Le public est revenu. Carton : « FIN ? »

**Les témoins qui reviennent** (chacun plus collant à chaque fois)
4. M. Falot, chef de gare, siffle : d'abord sec, puis le sifflet fait des bulles.
5. Falot annonce « Terminus ! » depuis l'intérieur du blob.
6. Le garde Anatole arrive à vélo, puis à pied, puis en trottinette d'enfant. « Procès-verbal. »
7. Le professeur Lachaume affirme : « Il déteste l'escalade. » Le blob est derrière lui, sur le toit. Il se trompe à chaque acte (« Il ne sait pas compter. » ; « Il est parti. »).
8. Mme Pichon ferme son volet. Rouvre. Il est là. Referme. Repeint le volet.

**Au fil du jeu**
9. Au salon, un habitant sous le casque n'a rien entendu. Trois passages ; au quatrième : « Juste les pointes. »
10. Devant l'épicerie, la file s'allonge pour le sel. « Deux par personne. »
11. Les pompiers l'arrosent : il double de brillance. « Merci. »
12. La lance enroulée n'est jamais assez longue (il manque 1 cm).
13. Le panneau des silos : « COMPLET » devient « BIENTÔT VIDE » puis tombe.
14. L'horloge sonne midi en pleine nuit, dans le ventre. Tout le bourg va déjeuner 3 s.
15. Il essaie tous les chapeaux de la modiste. Garde le pire.
16. Le lait du nuage pleut sur lui seul. Il attend les flocons.
17. Une voiture fuit en marche arrière, très lentement, clignotant mis.
18. L'affiche du Palace le montre énorme. Petit, il la regarde, complexé.
19. Deux morceaux se croisent et se saluent avant de refusionner.
20. Le morceau oublié devient maire : écharpe tricolore, derrière le balcon. « Mes chers concitoyens. »
21. Le pont levant se lève avec Anatole dessus. « Qui a fait ça ? »
22. Le fil du nuage : tiré, il fait descendre la tringle, puis une main d'accessoiriste le remonte vite.
23. Au lavoir il ressort propre, deux tons plus clair. Il se trouve bien.
24. Il se regarde dans la vitrine et tremble de peur. « Qui est-ce ? »

Habitants : silhouettes de carton sur socle, qui courent en sautillant. Dignité 1 (le maire, les bras en l'air) à 5 (la dame qui marche, très droite, sans accélérer).

## 8. Les événements à émettre
`{type, t, x, z, v, ids, etat}` ; `etat` = « mignon », « inquiétant »… Liste : `naissance, repas, avale, recrache, habitant_avale, habitant_ressort, cran, division, fusion, porte_dessous, egout, escalade, sur_toit, pont_leve, traversee_riviere, baignade, sel, projecteur, cache_ombre, volets, leurre, froid, train_frein, train_avale, enseigne_entiere, enseigne_cassee, silo, horloge_sonne, cuillere_1, cuillere_2, pluie, maire, fin`.
**Enregistrement** : anneau des 2 dernières secondes (positions des particules en Int16, 15 images/s, et objets). À chaque événement important, on garde 1 s avant et 2 s après : 12 extraits au plus, ≈ 13 Mo. La bande-annonce **rejoue ces positions**, sous un autre angle ; rien n'est re-simulé. Un même type ne garde que son meilleur extrait (le plus gros V, le plus d'objets en cadre).

## 9. La bande-annonce (25 s, automatique, sans montage à la main)
Ossature : caisse (3 s) → carton d'annonce (2 s) → 4 plans tirés de la partie, dans l'ordre chronologique (4 × 3,5 s) → silence et gag (3,5 s) → titre (2,5 s).
On prend les 4 événements au plus haut score (un par type) ; bonus +2 au plus rare. **Un plan n'existe que si l'événement a eu lieu** : pont intact, pas de « LE PONT EST TOMBÉ ».
| Événement (score) | Plan et cadrage | Carton |
|---|---|---|
| train_avale (10) | contre-plongée au ras des rails | « LE TRAIN AVAIT DU RETARD » |
| sur_toit (9) | travelling montant le long du Palace | « IL VISE HAUT » |
| enseigne_entiere (9) | face, lettres lues à travers lui | « IL COLLECTIONNE » |
| enseigne_cassee (7) | chute des lettres, ralenti | « PLUS DE « GRUAU » » |
| habitant_avale (8) | gros plan à travers la gelée | « M. FALOT ÉTAIT LÀ » (nom réel) |
| silo (8) | contre-plongée, gonflement | « 2 000 KILOS D'AVOINE » |
| escalade (6) | travelling contrarié (recule et zoome) | « RIEN NE L'ARRÊTE » |
| division (6) | vue de dessus, fontaine au centre | « ILS SONT DEUX » |
| horloge (6) | macro sur le cadran, tic-tac seul | « L'HEURE EST GRAVE » |
| traversee_riviere (5) | au ras du lait | « PERSONNE NE S'Y ATTENDAIT » |
| sel (5, si recul net) | gros plan du frisson | « UNE ARME : LE SEL » |
| cache_ombre (4) | faisceau qui passe à côté | « IL EST MALIN » |
| baignade (4) | dérive, très calme | « IL NE SAIT PAS NAGER » |
| repas (2, bouche-trou) | macro | « IL A ENCORE FAIM » |

- Carton d'annonce selon le cran final : « UNE PETITE CHOSE… » / « UN VOISIN ENCOMBRANT » / « CETTE FOIS, C'EST MUNICIPAL ».
- **Silence** : 1,2 s sans musique, puis le gag le mieux noté parmi ceux vus : cuillère > « Framboise. » > chapeau > maire > coiffeur.
- Titre : « PANIQUE À SAINT-FLOCON-SUR-LAIT », puis une ligne selon les dégâts : « Aucune vitre. Beaucoup de traces. » / « La biscuiterie ne s'en remettra pas. » / « Il a payé sa place. » (si peu de dégâts).
- Générique peint (hors des 25 s, un toucher passe) : « Le Blob : lui-même » ; « La cuillère : une cuillère » ; « Aucun habitant n'a été digéré » ; « Sel fourni par Au Bon Cornichon ».
- **Dernier plan** : le gag 3 de la cuillère (4 s), « FIN ? ».
- Image : grain, poussières, rayure, saute toutes les 7 s, couleurs passées ; réglage « Pellicule : neuve / usée / très usée ». Musique Web Audio : thérémine, contrebasse, cuivres ; volontairement trop forte, jamais saturée.
- Commandes invisibles pendant la projection ; un toucher : « Passer / Revoir / Affiche ».

**Affiche** (PNG 1080 × 1530, toile) : image prise au moment de plus haut score, recadrée en contre-plongée, liseré peint crème, titre en lettres baveuses, accroche (« Il n'a qu'une cellule. Il s'en sert. » ; « Gardez vos cuillères. » ; « Collant. Très collant. »), « Les Films du Cytoplasme présentent », mention gagnée, « Visa de sel nº 1962 ».

## 10. Si le temps manque, couper dans cet ordre
1. Séance automatique et les trois missions (garder les quatre outils). 2. Nuage, pluie, lavoir, modiste, gags 12, 15, 20, 22, 23. 3. Cran Préfectoral. 4. Égouts (garder la seule cuillère en E2). 5. Escalade réelle : remplacée par une glissade préparée jusqu'au toit. 6. Aspect « vrai » à Saint-Flocon. 7. Affiche à accroches multiples.
**À ne jamais couper** : la taille qui change, l'horloge qui tourne dedans, la cuillère en trois temps, la bande-annonce tirée de la partie.
