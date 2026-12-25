# Paillasse & Compagnie — le papier (25/12, 2e livraison)
Ce qu'on FAIT et ce qu'on VOIT, rien d'autre. Ni explication, ni formule, ni mode d'emploi, ni menu : chantier collectif plus tard. Les identifiants (`exp:`, `app:`, `suj:`, `obj:`, `gag:`) sont définitifs.

## 0. Règles qui s'appliquent à chaque ligne
- **Le spectacle, sans la recette.** Hors de la cuisine, rien n'est présenté comme refaisable. Pour tout ce qui est marqué ⛔ : ni quantité, ni concentration, ni durée, ni nom de produit à l'écran ; le flacon se reconnaît à son étiquette dessinée ; un seul geste entier (« verser »), jamais une suite d'étapes ; petit pictogramme « ici seulement » gravé sur l'objet. Les ids internes gardent leur nom, ils ne s'affichent pas.
- **Cuisine** : que des denrées, récipients toujours OUVERTS, jamais de flamme ni de four, jamais de produit d'entretien. ✋ = avec un adulte pour les petits (pictogramme de deux mains, une grande et une petite).
- **Rien ne se mange ni ne se respire** dans le labo : aucun geste « goûter » ou « sentir ».
- **Photosensibilité** : deux éclats lumineux par seconde au plus, jamais plein écran, montée en 80 ms au moins. Vaut pour la bobine, le magnésium, les éclairs, le mélangeur.
- **Verre transparent partout**, bocaux du repaire compris.
- **Chaque expérience** est prête en arrivant ; un seul geste la lance ; elle se rejoue d'un coup de torchon. Entre deux gestes, quelque chose bouge toujours un peu.

## 1. L'ouverture (`exp:glace_chaude`, puis `exp:pluie_or`)
Comme sur `labo-1-ouverture.jpg` : le ballon de liquide bleu limpide, le flacon penché dans sa pince de laiton. À son bec, une goutte gonfle, tremble, ne tombe pas. **Un toucher : elle tombe.** Au point d'impact naît une étoile pâle ; les aiguilles filent dans tout le ballon et touchent le verre en deux ou trois secondes ; le liquide est devenu un bloc de givre bleuté, un peu de buée monte. On retourne le ballon : rien ne coule.
Pourquoi celle-ci : c'est la réaction où UNE goutte suffit vraiment à tout faire basculer. Avec la pluie d'or, une goutte ne donnerait qu'une traînée jaune : l'image serait fausse. La pluie d'or attend juste à côté, flacon débouché ; c'est la première qu'on VERSE soi-même.
Sans geste, la goutte tremble plus fort au bout de 4 s ; au bout de 12 s elle tombe toute seule et le jeu continue.

## 2. Les trente expériences
« Moteur » : règle de `LBCHIMIE` ou effet de `LBFX` déjà existants.

### Paillasse (12)
| id | On fait | On voit | Moteur |
|---|---|---|---|
| `exp:glace_chaude` | on laisse tomber la goutte | étoile d'aiguilles qui envahit le ballon, solide en trois secondes | `acetate_cristal`, `cristallisation` |
| `exp:pluie_or` ⛔ | on verse un liquide clair dans un autre, tout aussi clair | nuage jaune vif, puis des milliers de paillettes d'or qui tournent et descendent en scintillant ; si on secoue, il reneige | `pluie_or` |
| `exp:indicateurs_ph` ⛔ | on verse le même jus vert dans une rangée de sept tubes | sept couleurs, du rouge au violet, dans l'ordre de l'arc-en-ciel ; mélanger deux tubes fait glisser la couleur | `universel` |
| `exp:cuivre_ammoniac` ⛔ | on verse peu à peu dans un bleu pâle | trouble laiteux bleu ciel, puis soudain un bleu profond et limpide | `cuivre_ammoniac1`, `2` |
| `exp:sang_pharaon` ⛔ | on laisse tomber quelques gouttes dans un verre clair | volutes rouge sang qui descendent en rubans et finissent par tout teinter | `sang_pharaon` |
| `exp:tests_flamme` ⛔ | on présente au bec, l'une après l'autre, six coupelles | la flamme devient jaune, carmin, orange, rouge, vert bleuté, lilas ; toute la pièce prend sa couleur | `flamme_*`, effet `bec` |
| `exp:arbre_argent` ⛔ | on plonge un petit arbre de fil de cuivre | le métal se couvre d'aiguilles brillantes qui se ramifient comme du givre ; le liquide bleuit | `arbre_diane`, `cristaux` (arbre) |
| `exp:horloge_iode` ⛔ | on verse un verre clair dans un autre, puis… rien | rien, rien, rien ; d'un coup, noir bleuté. Trois béchers en file basculent l'un après l'autre, comme des dominos | `horloge_iode` |
| `exp:bleu_bouteille` ⛔ | on secoue le flacon | il devient bleu ; on le pose, le bleu s'efface ; on recommence à volonté | `bleu_bouteille_ox`, `_rouge` |
| `exp:luminol` ⛔ | on baisse la vitre de la hotte, on verse | un liquide qui luit tout seul, bleu froid, dans un serpentin de verre ; la lueur éclaire les flacons et le mur | `luminol`, `luminescence` |
| `exp:fluorescence` | on promène la lampe de Wood sur une étagère ordinaire | un liquide vert, des coquilles et des cailloux s'allument ; on fait la chasse à ce qui brille | `fluo_uv` |
| `exp:reaction_oscillante` ⛔ | on touche la surface d'une grande coupelle | des cercles et des spirales de couleur naissent sous le doigt, se rencontrent, s'annulent, repartent | `bz`, `oscillation` (ondes, vue de dessus) |

### Cuisine (9) : les seules refaisables chez soi
| id | On fait | On voit | Moteur |
|---|---|---|---|
| `exp:volcan_maison` | on verse le vinaigre sur la poudre blanche, dans une bouteille ouverte posée dans un plat | la mousse colorée monte, déborde et coule dans le plat | `vinaigre_bicarbonate`, `mousse` |
| `exp:chou_rouge` ✋ | on verse le jus violet dans trois verres : vinaigre, eau, bicarbonate | rose vif, violet, bleu-vert ; mêler les deux extrêmes fait mousser et revenir le violet | `chou_rouge_info` |
| `exp:tour_densite` | on verse miel, liquide vaisselle, eau colorée, huile sur le dos d'une cuillère | quatre étages nets ; un raisin, un bouchon, une pièce s'arrêtent chacun à un étage | couches |
| `exp:lait_magique` | on touche le lait taché de couleurs avec un coton-tige savonneux | les couleurs s'enfuient et tournent en marbrures | `lait_magique` |
| `exp:lampe_lave` ✋ | on laisse tomber un morceau de comprimé effervescent dans l'huile et l'eau colorée, bouteille ouverte | des bulles de couleur montent, éclatent, retombent | `lampe_lave` |
| `exp:raisins_danse` ✋ | on jette des raisins secs dans l'eau pétillante | ils coulent, s'habillent de bulles, remontent, se déshabillent, recoulent | `raisins_danse` |
| `exp:ballon_levure` ✋ | on coiffe la bouteille d'un ballon de baudruche ; le temps s'accélère | mousse, puis le ballon se redresse et gonfle tout seul | `ballon_levure` |
| `exp:oeuf_vinaigre` ✋ | on plonge l'œuf cru ; une journée passe en dix secondes | bulles partout, la coquille s'en va, il reste une balle translucide où l'on voit le jaune ; tombée de haut, elle éclate | `vinaigre_oeuf` |
| `exp:fluide_maizena` | on frappe la pâte, puis on y laisse le doigt | elle se craquelle comme un solide, puis avale le doigt et coule | geste propre, à écrire |

Écartées de la cuisine : l'eau oxygénée, l'encre au citron (chaleur), la glace salée (gelure). La levure du ballon n'est jamais dans une bouteille bouchée : le ballon est souple.

### Savant fou (9) : tout déborde, tout ⛔
| id | On fait | On voit | Moteur |
|---|---|---|---|
| `exp:dentifrice_geant` | on verse la fiole dans l'éprouvette torsadée | un serpent de mousse rayée jaillit, touche la voûte, retombe, remplit la pièce jusqu'au bord de l'écran ; on l'essuie du doigt | `elephant_ki`, `mousse` |
| `exp:serpent_carbone` | on verse sur le tas blanc | il jaunit, noircit, et une colonne de charbon fumante se dresse et se tord | `acide_sucre`, `mousse` rigide |
| `exp:sodium_torpille` | on lâche un grain de métal dans le bassin | il file sur l'eau, siffle, s'allume en jaune, zigzague et claque ; un canard de bain s'écarte | `sodium_eau`, `metal_eau` |
| `exp:volcan_cendres` | on approche la flamme du cône orange | le sommet rougeoie, crache des étincelles, une cendre verte et légère gonfle et tapisse l'établi | `volcan_dichromate` |
| `exp:thermite` | on tire la ficelle de loin, derrière la vitre | foyer blanc, pluie d'étincelles, un filet de métal incandescent coule dans le bac de sable | `thermite` |
| `exp:ours_hurleur` | on lâche l'ourson gélifié | hurlement, flamme violette, fumée épaisse ; il reste un petit halo en forme d'ourson | `ours_chlorate` |
| `exp:eclair_magnesium` | on tend le ruban à la flamme | lumière blanche, ombres immenses sur les murs, cendre qui tombe en plume (montée douce, une seule fois) | `mg_flash` |
| `exp:fantome_blanc` | on rapproche deux flacons ouverts | sans se toucher, ils fabriquent un voile blanc, qui descend de l'établi, traverse la pièce et salue | `fantome_blanc`, `fumee` brouillard |
| `exp:bobine_tesla` | on approche un tube, une ampoule, une fourchette | arcs qui suivent l'objet ; le tube s'allume sans fil | `tesla` |

Réserve, déjà dans le moteur : titrage, nuage bleu, clou cuivré, bougie éteinte par un gaz, électrolyse, chromatographie, cristaux de sel, plastique de lait. Exclues : feu sans allumette, brume rousse, bulles d'hydrogène.

## 3. L'étuve à l'arrivée (`#etuve`)
Lueur ambre derrière les deux portes vitrées, un peu de buée au joint. On ouvre : l'air est chaud, la vitre s'embue puis s'éclaircit. **Quinze pièces, toutes vivantes.** Les couvertures sont celles que donne `CUM_SIM` (essai : grille 128, graine 11) ; les cultures de bactéries et de cellules n'ont pas été rejouées.

| Porte, clayette | id | Contenu et âge | Ce qu'on voit |
|---|---|---|---|
| gauche, en haut | `obj:et-fraise` | fraise, 2 jours, Botrytis | premiers poils gris, 7 % : ça commence |
| | `obj:et-citron` | citron, 9 jours | taches bleu-vert à bord blanc, 23 % |
| gauche, milieu | `obj:et-orange` | orange, 7 jours, Penicillium | velours bleu-vert et duvet blanc qui avance, 40 % |
| | `obj:et-tomate` | tomate, 6 jours | long duvet blanc à petites boules noires, 45 % |
| gauche, bas | `obj:et-fromage` | fromage, 10 jours, au plus frais | bleu ras et feutre blanc, 31 % |
| à hauteur des yeux | `obj:et-pain` | pain de mie, 5 jours | Rhizopus qui court, 31 % : LA pièce à regarder pousser, devant, au centre |
| droite, en haut | `obj:et-gelose-orange` | gélose, 4 jours, Neurospora | boîte entière de coton orange vif, prête à soulever son couvercle |
| | `obj:et-serratia` | gélose nutritive, 36 h, Serratia et Micrococcus | colonies rouge sang et jaune citron |
| droite, milieu | `obj:et-stries` | gélose au sang, 24 h, stries | traits qui se défont en colonies isolées, halos clairs |
| | `obj:et-disques` | antibiogramme, 18 h | tapis percé de cercles nets autour des disques |
| | `obj:et-proteus` | gélose, 24 h, Proteus | vagues concentriques, comme un sable ratissé |
| droite, bas | `obj:et-coeur` | flacon plat, cellules cardiaques | à l'œil, rien ; sous l'inversé, ça BAT |
| | `obj:et-cicatrice` | flacon plat, tapis de cellules blessé | la fente se referme quand le temps file |
| | `obj:et-levures` | fiole, levures | mousse, bulles, ballon qui se redresse |
| tout en bas, au fond | `obj:et-oubliee` | **pain complet, 21 jours, oublié** | 75 % couverts, quatre espèces, vert, jaune, blanc, rose, gouttes perlées ; la boîte est de travers, un vieux papier collé dessus |

**Réglages** (trois boutons du bandeau) : thermostat 4 à 45 ° (froid : tout ralentit ; 36 ° : les bactéries galopent, les moisissures calent ; plus haut, presque tout s'arrête) ; humidité sec / humide ; horloge : arrêt, 1 heure, 6 heures, 1 jour par seconde (la dernière si la tablette suit). Toute l'étuve obéit ensemble. Si l'on chauffe trop, c'est perdu ; un coup de chiffon rend l'étuve de l'arrivée.
**La sienne** : trois supports propres attendent sur la caisse, au pied de l'échelle (pain, orange, gélose), jamais dans l'étuve. On prend un coton-tige, on frotte quelque chose de la pièce, puis le support :

| On frotte | Ça sème |
|---|---|
| terre de la fougère | Bacillus, Penicillium, Fusarium |
| poignée de porte | staphylocoque, Micrococcus |
| anse de la tasse | Rhodotorula, Micrococcus |
| rebord de la verrière | Cladosporium, Aspergillus noir |
| raisin de la cuisine | Botrytis, levures |
| rien (on laisse ouvert une minute) | deux ou trois espèces au hasard : l'air suffit |

On pose, on ferme, on tourne l'horloge : première tache en moins de 5 secondes d'attente. La boîte garde sa place entre deux visites.

## 4. Les sujets, par appareil
À l'arrivée chaque appareil a déjà un sujet, net, éclairé. Les autres sont dans la boîte de lames ouverte, reconnaissables à leur petite image.
| Appareil | Posé d'avance | Dans la boîte | Le geste qui étonne |
|---|---|---|---|
| `app:stereo` | tête de mouche | aile de papillon, étamine de lys, sable, sel, plume, daphnie, et **toute pièce de l'étuve** | tourner le bras de lampe : le relief se retourne |
| `app:droit` | élodée (grains verts qui circulent), comme sur l'image de conception, avec la parade du CONTRAT § 2 ; sinon oignon rouge | oignon, stomates, spirogyre, sang de grenouille, paramécie, euglène, volvox, rotifère, tardigrade, vorticelle, amibe, stentor, nématode, daphnie | fond noir : les nageurs deviennent des lucioles |
| `app:inverse` | cellules cardiaques qui battent | fibroblastes, neurones, macrophages, cicatrisation, adipocytes, organoïde, mitose, vaisseaux, levures, ferments du yaourt | cube de fluorescence : le noir, puis des couleurs |
| `app:meb` | pollen de tournesol | gecko, diatomée, Morpho, lotus, requin, radiolaire, œil de mouche, coccolithophore, bois, nacre | du grain entier à la pointe d'une épine, d'un seul tour |
| `app:met` | mitochondrie | chloroplaste, fibre musculaire | le petit diaphragme : l'image sort du brouillard |

**Le prélèvement passe d'un coin à l'autre.** Pointe ou coton sur une moisissure, puis :
- loupe : **possible tout de suite et vrai**, c'est la même culture, rendue de tout près par `CUR_RENDU` à l'endroit touché ;
- droit et MEB : **IL MANQUE LES IMAGES, elles ne sont pas dans `DEMANDE-IMAGES.md`.** Douze photographies RÉALISTES (voir CONTRAT § 0), avec leur champ réel en micromètres : Penicillium 200, Aspergillus 400, Rhizopus 1 000, Botrytis 400, Cladosporium 200, Fusarium 200, bacilles 60, coques 40 ; au balayage Penicillium 60, Aspergillus 100, Rhizopus 300, levures 30. D'ici là, la platine ne s'éclaire pas, la loupe s'éclaire à la place ;
- bactéries en bâtonnets : ferments du yaourt en attendant ; levures : déjà là.
Autres prélèvements : bocal d'eau de mare (paramécie, rotifère, daphnie au hasard), pelure d'oignon de la cuisine, feuille et fleur du rebord (stomates, pollen), sel (loupe), feuille aquatique du bocal (élodée).

## 5. Le lieu : traces et gags
Une présence partout, personne nulle part. Un gag ne se répète pas avant deux minutes, jamais deux à la fois, jamais pendant une réaction.
| id | Trace | Si on la touche |
|---|---|---|
| `gag:blouse` | blouse à la patère, une manche brûlée | la poche rend un bouchon, un bonbon, une clé ; l'autre manche fume un peu |
| `gag:tasse` | tasse encore chaude, vapeur fine | la vapeur dessine un point d'interrogation ; plus tard, la tasse est à une AUTRE place et à moitié bue |
| `gag:radio` | radio de bois sur le pupitre | elle change de poste : musique lointaine, grésillement, puis les bruits du repaire, comme écoutés à travers la cloison |
| `gag:lunettes` | lunettes de cuir et laiton, pendues à la hotte | on les emporte : on les pose sur le crâne au bonnet, au bout du rebord |
| `gag:ardoise` | dessins à la craie | on les efface du doigt ; au retour, ils sont refaits, un peu différents |
| `gag:siege` | siège à roulettes qui tourne encore à l'arrivée | il refait un tour et finit par grincer |
| `gag:bouquets` | bouquets secs pendus à la galerie | ils se balancent l'un après l'autre et lâchent quelques pétales dans le soleil |
| `gag:chaine` | chaîne et crochet de la poulie | on tire : quelque chose monte très haut, on ne voit pas quoi, et retombe ailleurs |
| `gag:planetaire` | planétaire de laiton | on le lance, les planètes tournent ; la plus petite s'échappe et revient |
| `gag:baleine` | squelette suspendu | il ondule comme s'il nageait, une seconde |
| `gag:plantes` | fougère trop arrosée | elle rend une goutte |
| `gag:biblio` | coups sourds, lumière verte sous la bibliothèque | on toque : on toque en réponse, une fois de plus que nous |
| `gag:livre` | un dos de livre qui dépasse et luit par moments | déclic, poussière, **la bibliothèque pivote** |
| `gag:echelle` | échelle de la galerie | un barreau grince, une feuille tombe de là-haut |
| `gag:couloir` | chaussons roussis, alignés près de la porte | ils ont bougé d'un pas à chaque passage |
| `gag:cuisine` | gâteau brûlé, entamé, une fourchette plantée | la fourchette vibre quand la bobine marche |

**Cinq choses bougent toujours toutes seules** : vapeur de la tasse, feuilles, planétaire et chaîne, poussière dans le soleil, tracé vert de la console ; plus la goutte à l'ouverture.
Le savant fou s'entend derrière une porte : marmonnement sans mot, rire étouffé, « oups », vaisselle, éternuement qui éteint une lampe. Il vient TOUJOURS d'une pièce où l'on n'est pas. Si l'on ouvre : porte qui bat, chaise qui tourne, thé qui fume.

## 6. Le repaire du savant fou (`labo-3-repaire.jpg`)
**Machines absurdes**
| id | On fait | On voit |
|---|---|---|
| `obj:levier-geant` | on tire la poignée rouge (long glissement, elle résiste, elle cède) | la lumière baisse, tout gronde ; une fois sur trois, une petite clochette, et c'est tout |
| `obj:cadran` | on pousse l'aiguille du vert (raisonnable) au rouge (déraisonnable) | règle la démesure de TOUT le repaire ; poussée à fond, elle fait un tour de trop |
| `obj:bobine` | on approche des objets | les arcs les choisissent par ordre de préférence ; elle boude les cuillères |
| `obj:alambic` | on le chatouille, on le nourrit d'une fiole | il ronchonne, gonfle les joues, rend une goutte de la mauvaise couleur, éternue |
| `obj:tubes` | on les effleure un par un | une étincelle passe de l'un à l'autre et joue une gamme |
| `obj:tuyaux` | on ferme une vanne | ça gonfle ailleurs, ça siffle, ça ressort par la vanne d'à côté |

**Anciennes expériences** (bocaux de verre, créatures de `labo-11-creatures`) : `obj:bocaux-yeux` suivent le doigt, clignent chacun à leur tour, se ferment si l'on tape trop. `obj:oeil-poisson`, `obj:poulpe`, `obj:cornichon`, `obj:cerveau`, `obj:meduse`, `obj:patate` ont chacune leur manie : l'œil fixe, le poulpe lisse sa moustache, le cornichon arpente son bocal, le cerveau hoche avant nous, la méduse abrite les autres quand il pleut, la patate regarde trois endroits à la fois.
`obj:plante`, douze humeurs : elle dort à l'arrivée ; on s'approche, elle bâille, puis sourit ; on l'effleure, elle sursaute ; on la touche, elle croise les bras ; on insiste, elle tourne le dos (et y reste) ; on l'arrose, elle rit ; on lui donne le raisin de la cuisine, elle mâche, puis tombe amoureuse six secondes ; la fumée la fait éternuer, puis bouder ; un ingrédient du mélangeur tendu : elle fait non ; la bobine en marche : elle montre les dents.
`obj:echecs`, six attitudes : la moisissure joue vraiment (coups légaux, niveau débutant) ; elle réfléchit, avance son pion, triomphe quand elle prend, fume de colère quand on la prend et finit par renverser la tour ; si l'on tarde trente secondes, elle s'endort, et triche au réveil.
**Étiquettes** : chaque flacon porte son dessin, jamais un mot ; l'étiquette au crâne qui rit marque ce qui est « ici seulement ».

## 7. Le mélangeur libre (`exp:melangeur`)
Un chaudron de verre, seize ingrédients, le cadran, le levier. **Il se passe toujours quelque chose.**
La chimie réelle ne peut pas porter ce jeu : essai fait sur nos 80 réactifs, 3 104 paires sur 3 160 ne donnent RIEN, et les autres seraient des recettes. Donc : ingrédients imaginaires, règles à nous, moteur d'images réel (`LBFX`), pour que ce soit beau et que ça n'apprenne rien de dangereux.
**Ingrédients** (inventés, aucun produit d'entretien, aucun vrai nom) : larme de lune, poudre de tonnerre, jus de nuit, écailles de dragon de bain, rire en flacon, sable qui chatouille, gelée d'écho, moustache de comète, sirop de lundi, poivre d'orage, bulle ancienne, encre peureuse, confiture de volcan, plume de fantôme, vis sans fin, chaussette gauche.
**Règles**
1. Chaque ingrédient porte trois traits : matière (mousse, fumée, liquide, cristal, étincelle, son), humeur (monte, tourne, s'étale, poursuit, imite, dort), couleur.
2. Deux à quatre ingrédients. Matière du premier, humeur du second, couleur mêlée des autres : l'ORDRE compte. Même mélange, même résultat : on peut le retrouver et le montrer.
3. Le cadran multiplie l'ampleur par 1 à 8 ; dans le rouge, il ajoute une conséquence sur la pièce (apesanteur, neige, tout devient rayé, buée sur l'écran, objets qui changent de taille, son à l'envers).
4. Premier signe en moins de 0,4 s, point culminant avant 4 s, pièce propre avant 25 s ou d'un coup de chiffon.
5. Si l'humeur est « dort », le chaudron ronfle, puis sursaute : « rien » est toujours un gag, jamais un silence.
6. Une fois sur douze, l'effet arrive ailleurs (dans la cuisine, on l'entend ; la tasse déborde au retour).
7. Rien ne casse ni ne se perd ; 1 400 boules de mousse et 9 000 étincelles au plus (limites actuelles de `LBFX`).

**Douze accords écrits à la main** : lune + nuit = un petit ciel étoilé dans le chaudron, on souffle une étoile ; tonnerre + poivre = orage de poche, la pluie tombe vers le haut ; écho + rire = le chaudron rejoue nos derniers gestes en bruits, de travers ; écailles + bulle = une bulle géante promène un canard ; volcan + sirop = geyser au ralenti ; encre + fantôme = l'encre fuit le doigt ; comète + vis = une boule d'étincelles qui tourne sans fin, qu'on peut lancer ; chaussette + n'importe quoi = une chaussette jaillit, trempée de la couleur du mélange ; sable + rire = tout le repaire se gratte ; bulle + tonnerre = silence total deux secondes, puis BOUM ; lundi + lundi = tout ralentit ; quatre ingrédients « dort » ensemble = le pire désastre du jeu.
**Le carnet des désastres** : à chaque nouveauté, l'image du pire instant se colle toute seule sur une page, tachée de la couleur du mélange, avec les étiquettes dessinées des ingrédients dans l'ordre. Toucher une page rejoue le mélange. Aucun mot.

## 8. À trancher
1. Ouverture sur la « glace chaude » plutôt que sur la pluie d'or (raison au § 1). La conception montre un liquide bleu : il peut rester bleuté, le givre l'est aussi.
2. Élodée posée d'avance au microscope droit : après mesure de la parade sur la tablette.
3. Demander les douze images de moisissures et de bactéries au microscope : sans elles, le prélèvement ne va qu'à la loupe.
